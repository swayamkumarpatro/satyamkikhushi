/* Ties the scroll to the walk, and shows the right words at the right moment. */
(function (root) {
  'use strict';
  const C = root.INVITE;
  const P = root.WalkPath;
  const L = root.InviteLib;
  const esc = L.escapeHtml;
  const $ = (id) => document.getElementById(id);
  const calm = root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LOAD_PATIENCE_MS = 9000;
  const GLIDE_PER_SCREEN_MS = 1500;
  const SONG_CHANGES_AT = 0.45; // just before the doors swing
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
    const ink = root.Live.words;
    $('chapters').innerHTML = C.doors.map((d) => {
      const pic = d.behind[0].poster || d.behind[0].src;
      const when = d.done || root.Details.when(d);
      return `<div class="say knock"><p class="live rise">${ink(d.knock)}</p><h2 class="live ink">${ink(d.khushi)}</h2><p class="tease live rise" style="--wait:.7s">${ink(d.tease)}</p></div>
        <article class="say inside" style="--pic:url('${esc(pic)}')">
          <p class="hindi live rise" lang="hi">${ink(d.hindi)}</p><h3 class="live ink">${ink(d.name)}</h3><p class="line live rise" style="--wait:.5s">${ink(d.line)}</p><p class="when live rise" style="--wait:1s">${ink(when)}</p>
        </article>`;
    }).join('');
  }

  /* ── No 3D (old phone, or motion turned off): a plain picture story ── */
  function flat() {
    document.documentElement.dataset.mode = 'flat';
    document.body.classList.remove('intro');
    $('names').classList.add('script');
    document.querySelectorAll('.walk .live').forEach((el) => root.Live.play(el, true));
    const mark = () => root.Gilt.mark($('mark'), [C.groom[0], C.bride[0]]);
    if (document.fonts) document.fonts.load('200px "Imperial Script"').then(mark, mark); else mark();
    const b = $('enter');
    b.disabled = false;
    b.textContent = C.opening.button;
    b.addEventListener('click', () => { root.Sound.start(); $('chapters').scrollIntoView(); });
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
    return (s, scroll) => {
      set($('opening'), s.place === 'outside' ? 1 - P.span(scroll, 0.08, 0.3) : 0);
      set($('beat'), s.place === 'outside' ? during(scroll, 0.4, 1.28, 0.16) : 0);
      C.doors.forEach((d, k) => {
        const here = s.place === 'door' && s.k === k;
        const hold = d.behind.length > 1 ? 0.6 : 0;
        set(knocks[k], here ? during(s.local, k ? 0.02 : 0.1, 0.9, 0.14) : 0);
        set(insides[k], here ? during(s.local, 1.42, 2.3 + hold, 0.18) : 0);
      });
      const t = s.place === 'corridor' ? s.t : 0;
      set($('hallFirst'), t ? during(t, 0.04, 0.55, 0.08) : 0);
      set($('hallLast'), t ? P.span(t, 0.72, 0.86) : 0);
      const sun = s.place === 'outside' ? Math.sin(P.span(scroll, P.OPEN_LEN - 0.55, P.OPEN_LEN) * Math.PI) * 0.55 : 0;
      set($('veil'), Math.max(sun, s.light || 0));
    };
  }

  /* ── "Next door": glide there; any touch, key or wheel takes over ── */
  function glider(toY) {
    let raf = 0;
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((e) => root.addEventListener(e, stop, { passive: true }));
    return (screens, now) => {
      stop();
      const from = root.scrollY;
      const to = toY(screens);
      const ms = Math.max(1200, (Math.abs(to - from) / stage.clientHeight) * GLIDE_PER_SCREEN_MS);
      const t0 = now;
      const step = (t) => {
        const k = P.clamp((t - t0) / ms);
        root.scrollTo(0, from + (to - from) * (k < 0.5 ? 2 * k * k : 1 - ((-2 * k + 2) ** 2) / 2));
        raf = k < 1 ? requestAnimationFrame(step) : 0;
      };
      raf = requestAnimationFrame(step);
    };
  }

  function startWalk(scene) {
    const { plan } = scene;
    walk.style.setProperty('--screens', plan.total + 1);
    const stops = P.stops(plan);
    const top = () => walk.getBoundingClientRect().top + root.scrollY;
    const glide = glider((screens) => top() + screens * stage.clientHeight);
    const setWords = fader();
    const next = $('next');
    let last = performance.now();
    let doorSounded = -1;
    let entered = false;
    let label = '';

    function nextButton(scroll) {
      const i = stops.findIndex((x) => x > scroll + 0.12);
      const show = scroll > 0.45 && i >= 0;
      $('nextBox').hidden = !show;
      const text = !show ? '' : (i < C.doors.length ? `Next: ${C.doors[i].name}` : 'The last khushi');
      if (text !== label) { label = text; next.textContent = text; }
      next.dataset.to = i >= 0 ? stops[i] : '';
    }
    function sounds(s) {
      if (s.place !== 'door') { root.Sound.scene(''); return; }
      if (s.local > SONG_CHANGES_AT) root.Sound.scene(C.doors[s.k].song);
      if (s.open > 0.06 && s.open < 0.9 && doorSounded !== s.k) { doorSounded = s.k; root.Sound.door(); if (s.k === 0) root.Sound.chime(); }
      if (s.open === 0 && doorSounded === s.k) doorSounded = -1;
    }
    function tick(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const box = walk.getBoundingClientRect();
      if (box.bottom > 0 && !document.hidden) {
        const scroll = -box.top / stage.clientHeight;
        const s = scene.frame(Math.max(0, scroll), dt, now / 1000);
        setWords(s, Math.max(0, scroll));
        nextButton(scroll);
        sounds(s);
        document.body.classList.toggle('in-walk', box.bottom > stage.clientHeight * 0.5);
      } else {
        scene.sleep();
        root.Sound.scene('');
        document.body.classList.remove('in-walk');
      }
      requestAnimationFrame(tick);
    }
    next.addEventListener('click', (e) => { if (next.dataset.to) glide(Number(next.dataset.to), e.timeStamp || performance.now()); });
    const aim = (e) => {
      const r = stage.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1];
    };
    stage.addEventListener('pointermove', (e) => { scene.lookAt(...aim(e)); }, { passive: true });
    stage.addEventListener('click', (e) => { if (e.target.closest('a,button')) return; const [x, y] = aim(e); scene.toss(x, -y); });

    const b = $('enter');
    const open = () => { b.disabled = false; b.textContent = C.opening.button; };
    Promise.race([scene.ready, new Promise((r) => { setTimeout(r, LOAD_PATIENCE_MS); })]).then(open);
    b.addEventListener('click', (e) => {
      root.Sound.start();
      if (!entered) { entered = true; scene.toss(0, 0); }
      glide(stops[0], e.timeStamp || performance.now());
    });
    const curtainUp = () => { scene.relabel(); root.Gilt.mark($('mark'), [C.groom[0], C.bride[0]]); root.Prologue.play(scene.act, () => document.body.classList.remove('intro'), () => root.Sound.available && !root.Sound.on, scene.prepare); };
    if (document.fonts && document.fonts.load) Promise.all(['200px "Imperial Script"', '40px "Rozha One"'].map((f) => document.fonts.load(f))).catch(() => { /* a fallback script is used */ }).then(curtainUp);
    else curtainUp();
    requestAnimationFrame(tick);
  }

  function musicButton() {
    const b = $('music');
    root.Sound.setup(C.songs, (on) => { b.textContent = `Music: ${on ? 'on' : 'off'}`; b.setAttribute('aria-pressed', on); });
    b.hidden = !root.Sound.available;
    const touches = ['touchend', 'click', 'keydown'];
    const settle = () => touches.forEach((t) => document.removeEventListener(t, tryAgain, true));
    const begin = () => root.Sound.start().then((playing) => { if (playing) settle(); });
    /* The song is on by default. If the browser refuses, the guest's next touch starts it. */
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
