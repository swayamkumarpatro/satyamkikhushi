/* Ties the scroll to the walk, and shows the right words at the right moment. */
(function (root) {
  'use strict';
  const C = root.INVITE;
  const P = root.WalkPath;
  const Steps = root.WalkSteps;
  const L = root.InviteLib;
  const esc = L.escapeHtml;
  const $ = (id) => document.getElementById(id);
  const calm = root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LOAD_PATIENCE_MS = 9000;
  const SWIPE_PX = 24; // less than this is a trembling finger, not a swipe
  const SETTLE_MS = 160; // after this long without scrolling, the page is put back in step with the walk
  const SPARE = 9; // screens of room below the walk, so that no swipe is strong enough to run past a door
  const SCROLL_KEYS = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'];
  const FADE = 0.09; // story units for words to come or go
  const NUDGE_MS = 900;
  const initials = [C.groom[0], C.bride[0]];
  const inOpening = () => document.body.classList.contains('intro');
  const walk = $('walk');
  const stage = $('stage');

  function words() {
    $('tag').setAttribute('aria-label', `${C.groom} & ${C.bride}, back to the start`);
    $('names').textContent = `${C.groom} & ${C.bride}`;
    root.Live.dress($('openLine'), 'ink', C.opening.line);
    $('openMeans').textContent = C.opening.meaning;
    $('fondly').textContent = C.fondly;
    $('openDate').textContent = [C.dateLine, C.city].filter(Boolean).join(', ') || 'Date and city coming soon';
    [['hallFirst', C.corridor.first], ['hallLast', C.corridor.last]].forEach(([id, w]) => {
      root.Live.dress($(id).querySelector('h2'), 'ink', w.title);
      root.Live.dress($(id).querySelector('p'), 'rise', w.text);
    });
    $('hallLast').querySelector('h2').classList.add('dark-ink');
    Object.assign($('hallPic'), C.corridor.last.photo);
    const ink = root.Live.words;
    $('chapters').innerHTML = C.doors.map((d) => {
      const pic = d.behind[0].poster || d.behind[0].src;
      const when = d.done || root.Details.when(d);
      return `<div class="say knock"><p class="live rise">${ink(d.knock)}</p><h2 class="live ink">${ink(d.khushi)}</h2><p class="tease live rise" style="--wait:.45s">${ink(d.tease)}</p></div>
        <article class="say inside" style="--pic:url('${esc(pic)}')">
          <p class="hindi live rise" lang="hi">${ink(d.hindi)}</p><h3 class="live ink">${ink(d.name)}</h3><p class="line live rise" style="--wait:.35s">${ink(d.line)}</p><p class="when live rise" style="--wait:.7s">${ink(when)}</p>
        </article>`;
    }).join('');
  }

  /** The gold initials in the top bar and the crest that opens the haveli. */
  function gild() {
    root.Gilt.mark($('mark'), initials);
    root.Gilt.stamp($('crest'), initials, C.crestRim);
  }
  function withFonts(then) {
    if (!document.fonts || !document.fonts.load) { then(); return; }
    Promise.all(['200px "Imperial Script"', '40px "Rozha One"'].map((f) => document.fonts.load(f))).catch(() => { /* a fallback script is used */ }).then(then);
  }

  /* ── No 3D (old phone, or motion turned off): a plain picture story ── */
  function flat() {
    document.documentElement.dataset.mode = 'flat';
    document.body.classList.remove('intro');
    $('names').classList.add('script');
    document.querySelectorAll('.walk .live').forEach((el) => root.Live.play(el, true));
    withFonts(gild);
    $('cue').textContent = C.opening.cue;
    $('open').addEventListener('click', () => $('beat').scrollIntoView()); // the tap itself starts the song
  }

  /* ── Fading the words in and out ───────────────────────── */
  function fader() {
    const knocks = [...document.querySelectorAll('.knock')];
    const insides = [...document.querySelectorAll('.inside')];
    const set = (el, v) => {
      const o = P.clamp(v);
      if (el.fade === o) return;
      el.fade = o;
      el.style.opacity = o;
      el.style.visibility = o > 0.01 ? 'visible' : 'hidden';
      (el.lives || (el.lives = [...el.querySelectorAll('.live')])).forEach((w) => root.Live.play(w, o > 0.12));
    };
    const during = (v, a, b, ease) => Math.min(P.span(v, a, a + ease), 1 - P.span(v, b - ease, b));
    return (s, story) => {
      set($('opening'), s.place === 'outside' ? 1 - P.span(story, 0.08, 0.3) : 0);
      set($('beat'), s.place === 'outside' ? during(story, ...P.WORDS.beat, FADE) : 0);
      C.doors.forEach((d, k) => {
        const here = s.place === 'door' && s.k === k;
        const hold = d.behind.length > 1 ? 0.6 : 0;
        set(knocks[k], here ? during(s.local, ...P.WORDS.knock, FADE) : 0);
        set(insides[k], here ? during(s.local, P.WORDS.inside[0], P.WORDS.inside[1] + hold, FADE) : 0);
      });
      const t = s.place === 'corridor' ? s.t : 0;
      set($('hallFirst'), t ? during(t, 0.04, 0.55, 0.08) : 0);
      set($('hallLast'), t ? P.span(t, 0.72, 0.77) : 0);
      const sun = s.place === 'outside' ? Math.sin(P.span(story, P.OPEN_LEN - 0.55, P.OPEN_LEN) * Math.PI) * 0.55 : 0;
      set($('veil'), Math.max(sun, s.light || 0));
    };
  }

  /* ── One swipe, one door ───────────────────────────────────
     The stage is pinned while the guest is on the walk, so the page may be moved underneath it
     unseen: once a swipe has died down, the page is put back level with the stop being walked to.
     However strong a swipe is, the next one always starts from there. */
  function footsteps(walker, gate) {
    const swipes = Steps.swipes();
    let touching = false;
    let awake = false; // the guest has touched something, so scrolling is theirs and not the browser restoring a page
    let height = 0;
    let inside = true;
    let holding = false; // while true, a finger on the stage moves the walk and not the page
    let finger = null;
    const hold = (v) => { if (v !== holding) { holding = v; stage.style.touchAction = v ? 'pinch-zoom' : ''; } };
    const setHeight = (v) => { if (v !== height) { height = v; walk.style.setProperty('--screens', v); } };
    setHeight(walker.last + 1);
    hold(true);
    const wake = () => { awake = true; };
    ['wheel', 'keydown', 'pointerdown', 'click'].forEach((e) => root.addEventListener(e, wake, { passive: true })); // a screen reader only clicks
    root.addEventListener('touchstart', () => { wake(); touching = true; swipes.begin(); }, { passive: true });
    ['touchend', 'touchcancel'].forEach((e) => root.addEventListener(e, (t) => { touching = t.touches.length > 0; }, { passive: true }));
    root.addEventListener('keydown', (e) => { if (!e.repeat && SCROLL_KEYS.includes(e.key)) swipes.begin(); });
    /* On a touch screen the walk reads the finger itself. A browser doesn't count scrolling as touching
       the page, but it does count this, so the music can start with the very first swipe. */
    stage.addEventListener('pointerdown', (e) => { finger = holding && e.isPrimary && e.pointerType !== 'mouse' ? { id: e.pointerId, y: e.clientY } : null; });
    stage.addEventListener('pointermove', (e) => {
      const way = finger && e.pointerId === finger.id ? finger.y - e.clientY : 0;
      if (Math.abs(way) < SWIPE_PX) return;
      finger = null; // one swipe, one step
      if (way < 0) walker.back(walker.target - 1);
      else if (!inOpening()) gate.swipe(); // until the opening is over, a swipe only hurries it along
    });
    stage.addEventListener('touchend', () => gate.lifted());
    let resizedAt = -1e9;
    root.addEventListener('resize', () => { resizedAt = performance.now(); });

    /** Puts the page level with the stop being walked to. */
    function settle(box, screen, now) {
      root.scrollTo({ top: root.scrollY + box.top + walker.target * screen, behavior: 'instant' });
      swipes.placed(walker.target, now);
    }
    /** Call every frame, before the walk moves. */
    return (now) => {
      const box = walk.getBoundingClientRect();
      const screen = stage.getBoundingClientRect().height;
      const at = Math.max(0, -box.top / screen);
      if (box.bottom < screen - 1) { // the page below has begun
        if (!walker.done) walker.jump(walker.last);
        inside = false;
        hold(false);
        swipes.placed(at, now, true);
        return;
      }
      if (!inside) { inside = true; swipes.placed(at, now, true); }
      if (!awake && at > 0.02) { walker.jump(Math.round(at)); swipes.placed(at, now); awake = true; }
      if (now - resizedAt < SETTLE_MS * 2) { settle(box, screen, now); return; }
      hold(!walker.done);
      const way = swipes.moved(now, at, touching, SWIPE_PX / screen);
      if (way > 0 && !inOpening()) gate.scroll();
      if (way < 0) walker.back(walker.target - 1);
      if (swipes.way < 0 && at < walker.target - 1) walker.back(Math.ceil(at)); // a long way back is fine in one go
      const quiet = !touching && swipes.quietFor(now) > SETTLE_MS;
      if (quiet && Math.abs(at - walker.target) * screen > 2) settle(box, screen, now);
      if (walker.done) setHeight(Math.max(walker.last, quiet ? 0 : at) + 1); // the way out is open
      else if (awake) setHeight(walker.last + 1 + SPARE);
    };
  }

  /* ── One tap opens the haveli, and the song starts with it ── */
  function frontDoor(walker) {
    let nudged = -NUDGE_MS;
    /** The guest is scrolling at a door that needs a tap: the crest swells once. */
    const nudge = () => {
      const now = performance.now();
      if (now - nudged < NUDGE_MS || !$('open').animate) return;
      nudged = now;
      $('open').animate([{ scale: 1 }, { scale: 1.12, offset: 0.35 }, { scale: 1 }], { duration: NUDGE_MS, easing: 'cubic-bezier(.3,0,.2,1)' });
    };
    const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
    const gate = root.WalkGate.gate({ walker, sound: root.Sound, opening: inOpening, nudge, wait });
    document.addEventListener('click', () => gate.touched(), true);
    document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') gate.touched(); }, true);
    /* A mouse wheel stays at the front too, so nobody walks in without the song. */
    const wheel = (e) => {
      if (!gate.shut) { root.removeEventListener('wheel', wheel); return; }
      if (e.ctrlKey || walk.getBoundingClientRect().top < -1) return;
      e.preventDefault();
      if (e.deltaY > 0 && !inOpening()) gate.scroll();
    };
    root.addEventListener('wheel', wheel, { passive: false });
    return gate;
  }

  function startWalk(scene) {
    root.Place.keep();
    const walker = Steps.walker(scene.plan);
    const gate = frontDoor(walker);
    const step = footsteps(walker, gate);
    const setWords = fader();
    const next = $('next');
    let last = performance.now();
    let doorSounded = -1;
    let entered = false;
    let label = '';

    function nextButton() {
      const onTheWay = walker.shown < scene.plan.stops[walker.target] && !walker.resting();
      const i = walker.target + (onTheWay ? 0 : 1);
      const show = walker.shown > 0.45 && i <= walker.last;
      $('nextBox').hidden = !show;
      const text = !show ? '' : (i < walker.last ? `Next: ${C.doors[i - 1].name}` : 'The last khushi');
      if (text !== label) { label = text; next.textContent = text; }
    }
    function sounds(s) {
      const goingTo = C.doors[walker.target - 1]; // none at the front, nor in the corridor at the end
      root.Sound.scene(goingTo ? goingTo.song : ''); // so the old song fades the moment the guest moves on
      if (s.place !== 'door') return;
      if (s.open > 0.06 && s.open < 0.9 && doorSounded !== s.k) { doorSounded = s.k; root.Sound.door(); if (s.k === 0) root.Sound.chime(); }
      if (s.open === 0 && doorSounded === s.k) doorSounded = -1;
    }
    function tick(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!document.hidden) step(now);
      document.body.classList.toggle('at-door', gate.shut);
      const box = walk.getBoundingClientRect();
      if (box.bottom > 0 && !document.hidden) {
        const story = walker.walk(dt);
        const s = scene.frame(story, dt, now / 1000);
        setWords(s, story);
        nextButton();
        sounds(s);
        if (!entered && walker.target > 0) { entered = true; scene.toss(0, 0); }
        document.body.classList.toggle('in-walk', box.bottom > stage.clientHeight * 0.5);
      } else {
        scene.sleep();
        root.Sound.scene('');
        document.body.classList.remove('in-walk');
      }
      requestAnimationFrame(tick);
    }
    next.addEventListener('click', () => walker.forward(true));
    $('tag').addEventListener('click', () => walker.jump(0));
    const aim = (e) => {
      const r = stage.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1];
    };
    stage.addEventListener('pointermove', (e) => { scene.lookAt(...aim(e)); }, { passive: true });
    stage.addEventListener('click', (e) => { if (e.target.closest('a,button')) return; const [x, y] = aim(e); scene.toss(x, -y); if (walker.target === 0) gate.tap(); });
    $('open').addEventListener('click', () => gate.tap());

    Promise.race([scene.ready, new Promise((r) => { setTimeout(r, LOAD_PATIENCE_MS); })]).then(() => { $('cue').textContent = C.opening.cue; });
    withFonts(() => {
      scene.relabel();
      gild();
      root.Prologue.play(scene.act, () => { document.body.classList.remove('intro'); gate.raised(); }, scene.prepare);
    });
    requestAnimationFrame(tick);
  }

  function musicButton() {
    const b = $('music');
    const say = (text, calling) => { b.textContent = text; b.classList.toggle('calling', calling); };
    root.Sound.setup(C.songs, (on) => { say(`Music: ${on ? 'on' : 'off'}`, false); b.setAttribute('aria-pressed', on); });
    b.hidden = !root.Sound.available;
    const touches = ['pointerup', 'touchend', 'click', 'keydown'];
    const settle = () => touches.forEach((t) => document.removeEventListener(t, tryAgain, true));
    const begin = () => root.Sound.start().then((playing) => { if (playing) settle(); else say('Play music', true); });
    /* The song is on by default. If the browser refuses, the tap that opens the haveli starts it. */
    function tryAgain(e) { if (!b.contains(e.target)) begin(); }
    b.addEventListener('click', () => { settle(); if (root.Sound.on) root.Sound.stop(); else root.Sound.start(); });
    if (!root.Sound.available) return;
    touches.forEach((t) => document.addEventListener(t, tryAgain, true));
    begin();
  }

  words();
  musicButton();
  root.Details.setup();
  root.Live.setup();
  const scene = !calm && root.THREE && root.HaveliScene ? root.HaveliScene.create($('view'), C) : null;
  if (scene) startWalk(scene); else flat();
})(typeof self !== 'undefined' ? self : this);
