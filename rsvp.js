/* The reply, as a baraati pass: every answer appears on a golden pass as the guest gives it,
   then the couple's seal is stamped on and the pass goes to the family over WhatsApp. */
(function (root) {
  'use strict';
  const C = root.INVITE;
  const L = root.InviteLib;
  const esc = L.escapeHtml;
  const $ = (id) => document.getElementById(id);
  const DRAFT = 'haveli-rsvp-draft';
  const FIELDS = ['name', 'count', 'note'];
  const AT = { name: 'r-name', coming: 'r-yes', count: 'r-count', events: 'r-events' };
  const couple = `${C.groom} & ${C.bride}`;
  const events = C.doors.filter((d) => !d.done);
  const store = {
    get() { try { return JSON.parse(localStorage.getItem(DRAFT) || 'null'); } catch (e) { return null; } },
    set(v) { try { localStorage.setItem(DRAFT, v ? JSON.stringify(v) : ''); } catch (e) { /* private mode: nothing to keep */ } },
  };

  const read = () => ({
    ...Object.fromEntries(FIELDS.map((f) => [f, $(`r-${f}`).value])),
    coming: ($('form').querySelector('[name=coming]:checked') || {}).value || '',
    events: [...$('r-events').querySelectorAll(':checked')].map((i) => i.value),
  });
  const guests = (d) => Math.min(L.MAX_GUESTS, Math.max(1, parseInt(d.count, 10) || 1));
  const partyFor = (n) => C.rsvp.parties.find((p) => n <= p.upTo) || C.rsvp.parties[C.rsvp.parties.length - 1];

  function showErrors(e, focus) {
    Object.keys(AT).forEach((k) => {
      $(`e-${k}`).textContent = e[k] || '';
      if (k === 'name' || k === 'count') $(AT[k]).setAttribute('aria-invalid', !!e[k]);
    });
    const bad = Object.keys(AT).find((k) => e[k]);
    if (!focus || !bad) return;
    const el = $(AT[bad]);
    (el.matches('input') ? el : el.querySelector('input')).focus();
  }

  /* ── The parts guests play with ────────────────────────── */
  function doors() {
    $('r-events').innerHTML = events.map((d, i) => {
      const pic = d.behind[d.behind.length - 1];
      const time = d.start ? `${L.formatTime(d.start)}${d.onwards ? ' onwards' : ''}` : '';
      return `<div class="mini" style="--n:${i}"><input type="checkbox" id="r-ev-${esc(d.id)}" value="${esc(d.id)}" checked>
        <label for="r-ev-${esc(d.id)}"><span class="frame"><span class="leaves" style="--in-pic:url('${esc(pic.poster || pic.src)}');--leaf:url('img/door-${esc(d.gate)}.webp')"><i></i><i></i></span></span>
        <b>${esc(d.name)}</b><small>${esc(time)}</small></label></div>`;
    }).join('');
    const box = $('r-events');
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) { seen.disconnect(); box.classList.remove('shut'); } }, { threshold: 0.35 });
    seen.observe(box);
  }
  function blessings() {
    $('r-blessings').innerHTML = C.rsvp.blessings.map((b) => `<button type="button" class="wish">${esc(b)}</button>`).join('');
    $('r-blessings').addEventListener('click', (e) => {
      const b = e.target.closest('.wish');
      if (!b) return;
      $('r-note').value = b.textContent;
      $('r-note').dispatchEvent(new Event('input', { bubbles: true }));
    });
  }
  function lamps(n) {
    const row = $('r-lamps');
    while (row.children.length > n) row.lastChild.remove();
    while (row.children.length < n) row.append(document.createElement('i'));
  }
  /** The M & S, cut into gold wax. */
  function wax() {
    const canvas = $('passMark');
    root.Gilt.mark(canvas, [C.groom[0], C.bride[0]]);
    const g = canvas.getContext('2d');
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#5a3208';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.globalCompositeOperation = 'source-over';
  }

  /* ── The pass, kept in step with the answers ───────────── */
  function fillPass(d) {
    const n = guests(d);
    const no = d.coming === 'no';
    const party = partyFor(n);
    const names = events.filter((e) => d.events.includes(e.id)).map((e) => e.name);
    lamps(n);
    $('r-party').textContent = party.line;
    $('yesOnly').hidden = no;
    $('pass').classList.toggle('away', no);
    $('passKind').textContent = no ? C.rsvp.awayTitle : party.title;
    $('passName').textContent = d.name.trim() || 'Aapka naam';
    $('passName').classList.toggle('blank', !d.name.trim());
    $('passCount').textContent = no ? C.rsvp.awayLine : `${n} ${n === 1 ? 'guest' : 'guests'}`;
    $('passDoors').textContent = no ? '' : names.join(', ');
    $('passNote').textContent = d.note.trim() ? `“${d.note.trim()}”` : '';
  }

  function finish(d) {
    const msg = L.rsvpMessage(d, { couple, eventNames: Object.fromEntries(events.map((x) => [x.id, x.name])) });
    const yes = d.coming === 'yes';
    root.Live.dress($('doneH'), 'ink', yes ? `Ab haveli poori hui, ${d.name.trim().split(/\s+/)[0]}!` : 'Aapki kami khalegi');
    $('doneH').classList.add('dark-ink');
    root.Live.play($('doneH'), true);
    if (yes) root.Live.toss();
    $('doneP').textContent = `${yes ? 'Now the haveli is full. Your pass is stamped.' : 'We’ll miss you.'} One last step: send it to the family. It reaches them once you press send in WhatsApp${C.rsvpPhone ? '' : ' (choose who to send it to)'}.`;
    $('doneMsg').textContent = msg;
    $('doneWa').href = L.whatsappUrl(C.rsvpPhone, msg);
    $('done').hidden = false;
    $('pass').classList.add('stamped');
    $('done').focus({ preventScroll: true });
    $('pass').scrollIntoView({ block: 'center', behavior: root.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    store.set(null);
    root.Sound.chime();
  }

  function restore() {
    const saved = store.get();
    if (!saved || typeof saved !== 'object') return;
    FIELDS.forEach((f) => { if (typeof saved[f] === 'string' && saved[f]) $(`r-${f}`).value = saved[f]; });
    if (saved.coming === 'yes' || saved.coming === 'no') $(`r-${saved.coming}`).checked = true;
    if (Array.isArray(saved.events)) $('r-events').querySelectorAll('input').forEach((i) => { i.checked = saved.events.includes(i.value); });
  }

  function setup(copy) {
    let tried = false;
    doors();
    blessings();
    if (document.fonts) document.fonts.load('200px "Imperial Script"').then(wax, wax); else wax();
    $('rsvpBy').textContent = C.rsvpBy ? `Please reply by ${L.formatDay(C.rsvpBy)}.` : '';
    $('passWhen').textContent = C.dateLine;
    $('passWhere').textContent = [C.venue.name, C.city].filter(Boolean).join(', ');
    $('passTag').textContent = C.hashtag;
    $('contacts').innerHTML = C.contacts.map((p) => `<p>Questions? Call ${esc(p.name)} in ${esc(p.role)}.</p><p class="calls">${p.phones.map((n) => `<a class="plaque" href="tel:${esc(n.replace(/[^\d+]/g, ''))}" aria-label="Call ${esc(n)}">${esc(n)}</a>`).join('')}</p>`).join('');
    restore();
    fillPass(read());
    const edited = () => {
      const d = read();
      fillPass(d);
      $('done').hidden = true;
      $('pass').classList.remove('stamped');
      if (tried) showErrors(L.validateRsvp(d), false);
      store.set(d);
    };
    $('form').addEventListener('input', edited);
    $('r-yes').addEventListener('change', () => root.Live.toss());
    const bump = (by) => { $('r-count').value = Math.min(L.MAX_GUESTS, Math.max(1, guests(read()) + by)); edited(); };
    $('less').addEventListener('click', () => bump(-1));
    $('more').addEventListener('click', () => bump(1));
    $('form').addEventListener('submit', (e) => {
      e.preventDefault();
      tried = true;
      const d = read();
      const bad = L.validateRsvp(d);
      showErrors(bad, true);
      if (!Object.keys(bad).length) finish(d);
    });
    $('doneCopy').addEventListener('click', () => copy($('doneMsg').textContent, 'Copied. Paste it into any chat.'));
  }

  root.Rsvp = { setup };
})(typeof self !== 'undefined' ? self : this);
