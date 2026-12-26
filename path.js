/* The walk as pure numbers: scroll position in, camera and scene state out.
   Distances are in metres-ish units.
   The walk is told in "story" units. How far a guest scrolls (in screen heights) is mapped onto
   the story by pages(): wherever there are words to read, the page is longer and the camera
   takes at least the time the words need, however fast the guest scrolls. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WalkPath = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const COURT = 6.4;        // courtyard depth before a gate
  const BEHIND = 2.4;       // from a gate to the picture behind it
  const STEP = COURT + BEHIND;
  const OUTSIDE = 12.5;      // where the guest starts, in front of the haveli
  const START_PITCH = 0.27; // looking up at the domes, with sky for the names
  const START_EYE = 1.9;
  const OPEN_LEN = 1.6;     // screens of scroll for the opening
  const DOOR_LEN = 2.6;     // screens of scroll per door
  const EXTRA_HOLD = 0.6;   // more time inside a door that shows two clips
  const CORRIDOR_LEN = 2.4;
  const CORRIDOR_WALK = 10.5;
  const CORRIDOR_EYE = 1.7;

  /* When words are on screen, in story units (from the start of the opening, a door or the corridor). */
  const WORDS = { beat: [0.4, 1.28], knock: [0.02, 0.9], inside: [1.42, 2.3], hallFirst: [0.1, 1.32], hallLast: [1.73, CORRIDOR_LEN] };
  const STRETCH = 1.6;       // words get this much more scroll than plain walking
  const WALK_PACE = 0.95;    // story units a second, at most, between the words
  const WRITING_S = 1.5;     // time the lettering takes to write itself
  const PER_WORD_S = 0.36;   // an unhurried 165 words a minute
  const LEAST_S = 3.6;

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const span = (v, a, b) => clamp((v - a) / (b - a));
  const smooth = (t) => t * t * (3 - 2 * t);
  const gateZ = (k) => -(k * STEP + COURT);

  /** Seconds a guest needs to see `count` words written and read them. */
  const readingTime = (count) => Math.max(LEAST_S, WRITING_S + count * PER_WORD_S);

  /** @param {{eye:number, two:boolean, knock?:number, inside?:number}[]} doors knock and inside are word counts
   *  @param {{beat?:number, hallFirst?:number, hallLast?:number}} counts words in the opening and corridor */
  function plan(doors, counts = {}) {
    let at = OPEN_LEN;
    const legs = doors.map((d, k) => {
      const hold = d.two ? EXTRA_HOLD : 0;
      const leg = { ...d, k, from: at, hold, length: DOOR_LEN + hold, gate: gateZ(k) };
      at += leg.length;
      return leg;
    });
    const p = { legs, corridorFrom: at, total: at + CORRIDOR_LEN, corridorZ: gateZ(doors.length - 1) - BEHIND };
    return { ...p, ...pages(p, counts) };
  }

  /** The story cut into stretches, each with its share of scroll and the least time it may take. */
  function pages(p, counts) {
    const read = [
      { at: WORDS.beat, from: 0, words: counts.beat || 0 },
      ...p.legs.flatMap((l) => [
        { at: WORDS.knock, from: l.from, words: l.knock || 0 },
        { at: [WORDS.inside[0], WORDS.inside[1] + l.hold], from: l.from, words: l.inside || 0 },
      ]),
      { at: WORDS.hallFirst, from: p.corridorFrom, words: counts.hallFirst || 0 },
      { at: WORDS.hallLast, from: p.corridorFrom, words: counts.hallLast || 0 },
    ].map((r) => ({ from: r.from + r.at[0], to: r.from + r.at[1], seconds: readingTime(r.words), reading: true }));
    const cuts = read.reduce((all, r) => {
      const before = all.length ? all[all.length - 1].to : 0;
      const walk = { from: before, to: r.from, seconds: (r.from - before) / WALK_PACE, reading: false };
      return walk.to - walk.from > 1e-6 ? [...all, walk, r] : [...all, r];
    }, []);
    let page = 0;
    const stretches = cuts.map((c) => {
      const length = (c.to - c.from) * (c.reading ? STRETCH : 1);
      const done = { ...c, page, length };
      page += length;
      return done;
    });
    return { stretches, screens: page };
  }
  const stretchAt = (p, page) => p.stretches.find((c) => page < c.page + c.length) || p.stretches[p.stretches.length - 1];
  /** Screens scrolled -> story units */
  function toStory(p, page) {
    const c = stretchAt(p, page);
    return c.from + (c.to - c.from) * clamp((page - c.page) / c.length);
  }
  /** Story units -> screens scrolled */
  function toPage(p, story) {
    const c = p.stretches.find((x) => story < x.to) || p.stretches[p.stretches.length - 1];
    return c.page + c.length * clamp((story - c.from) / (c.to - c.from));
  }
  /** The fastest the camera may go here, in screens a second. `haste` speeds up the walking, never the reading. */
  function pace(p, page, haste = 1) { const c = stretchAt(p, page); return c.length / c.seconds * (c.reading ? 1 : haste); }

  function outside(u) {
    const t = smooth(span(u, 0.1, OPEN_LEN));
    return {
      place: 'outside', z: lerp(OUTSIDE, 0, t), y: lerp(START_EYE, 0.95, smooth(span(u, 0.1, 1.1))),
      pitch: lerp(START_PITCH, 0, smooth(span(u, 0.1, 1.2))), facade: 1 - smooth(span(u, OPEN_LEN - 0.42, OPEN_LEN - 0.06)),
    };
  }

  /** One door: walk up, doors swing, pass through, stay, dissolve into the next courtyard. */
  function throughDoor(leg, local, prevEye) {
    const h = leg.hold;
    const near = leg.gate + 1.7;
    const start = leg.gate + COURT;
    let z;
    if (local < 1.2) z = lerp(start, near, local / 1.2);
    else if (local < 1.55) z = lerp(near, leg.gate - 0.02, smooth(span(local, 1.2, 1.55)));
    else if (local < 2.15 + h) z = lerp(leg.gate - 0.02, leg.gate - 0.5, span(local, 1.55, 2.15 + h));
    else z = lerp(leg.gate - 0.5, leg.gate - BEHIND, smooth(span(local, 2.15 + h, DOOR_LEN + h)));
    const sway = span(local, 0.1, 1.05);
    return {
      place: 'door', k: leg.k, local, z,
      y: lerp(prevEye, leg.eye, smooth(span(local, 0.1, 1))),
      x: Math.sin(sway * Math.PI * 2) * 0.24,
      yaw: Math.sin(sway * Math.PI * 2) * 0.16,
      open: smooth(span(local, 0.72, 1.32)),
      powder: span(local, 0.8, 1.75),
      mix: leg.two ? smooth(span(local, 1.95, 2.3)) : 0,
      dissolve: span(local, 2.12 + h, DOOR_LEN + h - 0.06),
    };
  }

  function state(p, scroll) {
    const u = clamp(scroll, 0, p.total);
    if (u < OPEN_LEN) return outside(u);
    if (u >= p.corridorFrom) {
      const t = span(u, p.corridorFrom, p.total);
      return {
        place: 'corridor', t, z: p.corridorZ - CORRIDOR_WALK * smooth(clamp(t / 0.96)),
        y: CORRIDOR_EYE, light: smooth(span(t, 0.62, 0.97)),
      };
    }
    const leg = p.legs.find((l) => u < l.from + l.length) || p.legs[p.legs.length - 1];
    const prevEye = leg.k ? p.legs[leg.k - 1].eye : 0.95;
    const s = throughDoor(leg, u - leg.from, prevEye);
    const last = leg === p.legs[p.legs.length - 1];
    return last ? { ...s, y: lerp(s.y, CORRIDOR_EYE, smooth(s.dissolve)) } : s; // rise to the corridor's eye level
  }

  /** Places worth stopping at, in screens scrolled: inside each door (its second picture, if it has one), then the corridor's end. */
  function stops(p) {
    return [...p.legs.map((l) => l.from + (l.two ? 2.4 : 1.78)), p.total - CORRIDOR_LEN * 0.04].map((s) => toPage(p, s));
  }

  return { plan, state, stops, toStory, toPage, pace, readingTime, WORDS, gateZ, COURT, BEHIND, STEP, OPEN_LEN, OUTSIDE, START_PITCH, START_EYE, CORRIDOR_EYE, clamp, lerp, span, smooth };
});
