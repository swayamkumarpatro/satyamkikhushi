/* Living lettering: gold words that write themselves with a spark at the pen and catch the
   light. Also the falling petals
   that carry on after the walk. */
(function (root) {
  'use strict';
  const calm = root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (s) => root.InviteLib.escapeHtml(s);

  /** Words stay ordinary text for screen readers and copying; only the wrapping changes. */
  function words(text) {
    return String(text).split(/\s+/).filter(Boolean).map((w, i) => `<span class="w" style="--i:${i}"><span class="ink">${esc(w)}</span></span>`).join(' ');
  }
  /** kind "ink" = gold calligraphy being written, "rise" = words arriving one after another */
  function dress(el, kind, text = el.textContent) {
    el.classList.add('live', kind);
    el.innerHTML = words(text);
  }
  function play(el, on) {
    if (el.classList.contains('on') !== on) el.classList.toggle('on', on);
  }

  /* ── Petals over the page once the walk is behind you ── */
  const DRIFTING = 8;
  const TOSSED = 90;
  function petals() {
    const canvas = document.getElementById('petals');
    const g = canvas.getContext('2d');
    const art = new Image();
    art.src = 'img/petal.webp';
    const inks = ['#f0a63a', '#f7d59a', '#fff1d8', '#d9c0f0', '#fff1d8'];
    let stamps = [];
    art.onload = () => {
      const half = art.width / 2;
      stamps = inks.map((ink, i) => {
        const c = document.createElement('canvas');
        c.width = c.height = 64;
        const x = c.getContext('2d');
        x.drawImage(art, (i % 2) * half, 0, half, art.height, 0, 0, 64, 64);
        x.globalCompositeOperation = 'multiply'; x.fillStyle = ink; x.fillRect(0, 0, 64, 64);
        x.globalCompositeOperation = 'destination-in'; x.drawImage(art, (i % 2) * half, 0, half, art.height, 0, 0, 64, 64);
        return c;
      });
    };
    const born = (anyY) => ({ x: Math.random(), y: anyY ? Math.random() : -0.06, v: 0.05 + Math.random() * 0.06, s: 10 + Math.random() * 11, a: Math.random() * 6.3, w: 0.7 + Math.random() * 1.6, k: Math.floor(Math.random() * inks.length), vx: 0, vy: 0, once: false });
    let list = Array.from({ length: DRIFTING }, () => born(true));
    let last = 0;
    let w = 0; let h = 0;
    function frame(now) {
      requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const away = document.body.classList.contains('in-walk') || document.hidden;
      canvas.hidden = away;
      if (away || !stamps.length) return;
      if (w !== root.innerWidth || h !== root.innerHeight) { w = root.innerWidth; h = root.innerHeight; const d = Math.min(2, root.devicePixelRatio || 1); canvas.width = w * d; canvas.height = h * d; g.scale(d, d); }
      g.clearRect(0, 0, w, h);
      list = list.map((p) => {
        const t = now / 1000;
        const vy = p.vy + (p.once ? 1.5 * dt : 0);
        const n = { ...p, vy, vx: p.vx * (1 - dt), x: p.x + (p.vx + Math.sin(t * p.w + p.a) * 0.03) * dt, y: p.y + (p.v + p.vy) * dt };
        g.save();
        g.translate(n.x * w, n.y * h);
        g.rotate(p.a + t * p.w * 0.6);
        g.scale(1, 0.25 + 0.75 * Math.abs(Math.cos(t * p.w + p.a)));
        g.drawImage(stamps[p.k], -p.s / 2, -p.s / 2, p.s, p.s);
        g.restore();
        return n.y > 1.06 ? (p.once ? null : born(false)) : n;
      }).filter(Boolean);
    }
    if (!calm) requestAnimationFrame(frame);
    return () => { list = [...list, ...Array.from({ length: TOSSED }, () => ({ ...born(false), x: 0.5, y: 1, once: true, vx: (Math.random() - 0.5) * 1.1, vy: -1.1 - Math.random() * 0.7 }))]; };
  }

  function setup() {
    document.querySelectorAll('[data-live]').forEach((el) => dress(el, el.dataset.live));
    const seen = new IntersectionObserver((all) => all.forEach((e) => play(e.target, e.isIntersecting)), { rootMargin: '0px 0px -12% 0px' });
    document.querySelectorAll('section:not(.walk) .live, .finale .live').forEach((el) => seen.observe(el));
    root.Live.toss = petals();
  }
  root.Live = { words, dress, play, setup, toss() {} };
})(typeof self !== 'undefined' ? self : this);
