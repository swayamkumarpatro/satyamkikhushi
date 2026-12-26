/* The songs, plus a few small sounds made in the browser. Browsers keep a page silent until
   the guest touches it, so start() may be refused and can simply be called again.
   One song plays at a time: the old one fades out before the next fades in, which also
   behaves on iPhones, where a page can't change the volume. */
(function (root) {
  'use strict';
  const LEVEL = 0.6;
  const FADE_MS = 700;
  const MAIN = 'khushi';
  let tracks = {};
  let current = MAIN;
  let ctx = null;
  let wanted = false;
  let playing = false;
  let attempt = 0; // one tap can ask several times: only the latest answer counts
  let fader = 0;
  let onChange = () => {};

  function fade(track, v, then) {
    cancelAnimationFrame(fader);
    const from = track.volume;
    const t0 = performance.now();
    const tick = (now) => {
      const t = Math.min(1, Math.max(0, (now - t0) / FADE_MS));
      track.volume = Math.min(1, Math.max(0, from + (v - from) * t));
      if (t < 1) fader = requestAnimationFrame(tick);
      else if (then) then();
    };
    fader = requestAnimationFrame(tick);
  }
  const refused = () => { wanted = false; playing = false; onChange(false); return false; };
  function play(name) {
    const track = tracks[name];
    if (!track) return Promise.resolve(false);
    attempt += 1;
    const mine = attempt;
    track.volume = 0.02;
    return track.play().then(() => {
      if (!wanted || current !== name) { track.pause(); return false; }
      fade(track, LEVEL);
      playing = true;
      onChange(true);
      return true;
    }).catch(() => (current === name && mine === attempt ? refused() : false));
  }
  /** Phones only let a song start later if it was first started by a tap. */
  function unlockOthers() {
    Object.entries(tracks).filter(([name]) => name !== current).forEach(([name, t]) => {
      t.muted = true;
      t.play().then(() => { if (name !== current) { t.pause(); t.currentTime = 0; } t.muted = false; })
        .catch(() => { t.muted = false; });
    });
  }
  function audio() {
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!ctx && AC) ctx = new AC();
    if (ctx && ctx.state !== 'running') ctx.resume().catch(() => { /* still locked: stay silent */ });
    return wanted ? ctx : null;
  }
  function noise(c, dur) {
    const b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource();
    s.buffer = b;
    return s;
  }
  const make = (fn) => () => { const c = audio(); if (c && c.state === 'running') fn(c, c.currentTime + 0.01); };

  root.Sound = {
    setup(songs, changed) {
      onChange = changed;
      tracks = Object.fromEntries(Object.entries(songs || {}).map(([name, src]) => {
        const el = new Audio(src);
        el.loop = true;
        el.preload = name === MAIN ? 'auto' : 'none'; // the first song is ready for the first touch
        return [name, el];
      }));
      document.addEventListener('visibilitychange', () => {
        const track = tracks[current];
        if (!track) return;
        if (document.hidden) track.pause();
        else if (wanted) track.play().catch(refused);
      });
    },
    get available() { return Object.keys(tracks).length > 0; },
    get on() { return playing; },
    get song() { return current; },
    start() {
      if (playing) return Promise.resolve(true);
      wanted = true;
      if (!navigator.userActivation || navigator.userActivation.hasBeenActive) audio();
      unlockOthers();
      return play(current);
    },
    stop() {
      wanted = false;
      playing = false;
      onChange(false);
      const track = tracks[current];
      if (track) fade(track, 0, () => track.pause());
    },
    /** Switch to the song for this part of the walk; an unknown name means the main one. */
    scene(name) {
      const next = tracks[name] ? name : MAIN;
      if (next === current) return;
      const old = tracks[current];
      current = next;
      if (!wanted || !old) return;
      fade(old, 0, () => {
        Object.entries(tracks).forEach(([n, t]) => { if (n !== current) t.pause(); });
        if (wanted) play(current);
      });
    },
    /** Heavy wood on iron: a low groan, then a soft thud. */
    door: make((c, t) => {
      const s = noise(c, 1.5);
      const f = c.createBiquadFilter();
      f.type = 'bandpass'; f.Q.value = 14;
      f.frequency.setValueAtTime(190, t);
      f.frequency.linearRampToValueAtTime(310, t + 0.5);
      f.frequency.linearRampToValueAtTime(150, t + 1.3);
      const g = c.createGain();
      g.gain.setValueAtTime(0, t);
      for (let i = 0; i < 13; i += 1) g.gain.linearRampToValueAtTime(i % 2 ? 0.05 : 0.3 * (1 - i / 14), t + 0.06 + i * 0.1);
      g.gain.linearRampToValueAtTime(0, t + 1.45);
      s.connect(f).connect(g).connect(c.destination);
      s.start(t);
      const o = c.createOscillator();
      const og = c.createGain();
      o.frequency.setValueAtTime(92, t + 1.15);
      o.frequency.exponentialRampToValueAtTime(42, t + 1.4);
      og.gain.setValueAtTime(0.0001, t + 1.15);
      og.gain.exponentialRampToValueAtTime(0.32, t + 1.17);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 1.55);
      o.connect(og).connect(c.destination);
      o.start(t + 1.15); o.stop(t + 1.6);
    }),
    chime: make((c, t) => [1, 2.01, 2.99, 4.2].forEach((k, i) => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.frequency.value = 880 * k;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.09 / (i + 1), t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2 / (i + 1));
      o.connect(g).connect(c.destination);
      o.start(t); o.stop(t + 2.3);
    })),
  };
})(typeof self !== 'undefined' ? self : this);
