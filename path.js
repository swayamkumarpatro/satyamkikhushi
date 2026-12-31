/* The walk as pure numbers: a place in the story in, camera and scene state out.
   Distances are in metres-ish units.
   The story runs by itself from one stop to the next (steps.js moves it along). It is cut into
   stretches: walking ones, and ones with words to read, which take the time those words need. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WalkPath = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const COURT = 6.4;        // courtyard depth before a gate
  const BEHIND = 2.4;       // from a gate to the picture behind it
  const SWAY = 0.12;        // how far the guest strays from the middle of a courtyard
  const TURN = 0.24;        // and turns, first to the photo on the left, then to the one on the right
  const UNHURRIED = 0.35;   // less of both where no photos hang
  const STEP = COURT + BEHIND;
  const OUTSIDE = 12.5;      // where the guest starts, in front of the haveli
  const START_PITCH = 0.27; // looking up at the domes, with sky for the names
  const START_EYE = 1.9;
  const OPEN_LEN = 1.6;     // story units for the opening
  const DOOR_LEN = 2.6;     // and for each door
  const EXTRA_HOLD = 0.6;   // more time inside a door that shows two clips
  const CORRIDOR_LEN = 2.4;
  const CORRIDOR_WALK = 10.5;
  const CORRIDOR_EYE = 1.7;

  /* When words are on screen, in story units (from the start of the opening, a door or the corridor). */
  const INSIDE_STOP = 1.78;  // where a guest rests inside a door
  const WORDS = { beat: [0.4, 1.28], knock: [0.02, 0.9], inside: [1.42, INSIDE_STOP + 0.24], hallFirst: [0.1, 1.32], hallLast: [1.73, CORRIDOR_LEN] };
  const HALL_STOP = CORRIDOR_LEN * 0.96;
  const WALK_PACE = 0.74;    // story units a second between the words
  const WRITING_S = 1.2;     // time the lettering takes to write itself
  const PER_WORD_S = 0.28;
  const LEAST_S = 3.4;
  const SETTLE_SHARE = 0.32; // the words behind a door stay up at the stop, so the way there takes only part of their time
  const TWO_CLIPS_SHARE = 0.7; // unless there is a first clip to see on the way

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const span = (v, a, b) => clamp((v - a) / (b - a));
  const smooth = (t) => t * t * (3 - 2 * t);
  const gateZ = (k) => -(k * STEP + COURT);

  /** Seconds a guest needs to see `count` words written and read them. */
  const readingTime = (count) => Math.max(LEAST_S, WRITING_S + count * PER_WORD_S);

  /** @param {{eye:number, two:boolean, looks?:boolean, knock?:number, inside?:number}[]} doors knock and inside are word counts;
   *    looks: photos hang in this courtyard, so the guest turns to see them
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
    /* Places the walk stops at: the front, inside each door (on its second picture, if it has one), the corridor's end. */
    const stops = [0, ...legs.map((l) => l.from + INSIDE_STOP + l.hold), at + HALL_STOP];
    return { ...p, stops, stretches: stretches(p, counts) };
  }

  /** The story cut into stretches. `seconds` is how long each takes to pass, `read` how long its words need. */
  function stretches(p, counts) {
    const reading = (from, [a, b], words, share = 1) => {
      const read = readingTime(words || 0);
      return { from: from + a, to: from + b, reading: true, read, seconds: read * share };
    };
    const words = [
      reading(0, WORDS.beat, counts.beat),
      ...p.legs.flatMap((l) => [
        reading(l.from, WORDS.knock, l.knock),
        reading(l.from, [WORDS.inside[0], INSIDE_STOP + l.hold], l.inside, l.two ? TWO_CLIPS_SHARE : SETTLE_SHARE),
      ]),
      reading(p.corridorFrom, WORDS.hallFirst, counts.hallFirst),
      reading(p.corridorFrom, [WORDS.hallLast[0], HALL_STOP], counts.hallLast, SETTLE_SHARE),
    ];
    return words.reduce((all, r) => {
      const from = all.length ? all[all.length - 1].to : 0;
      return [...all, { from, to: r.from, reading: false, read: 0, seconds: (r.from - from) / WALK_PACE }, r];
    }, []);
  }
  /** The stretch being walked. A stop belongs to the stretch that leads to it. */
  const stretchAt = (p, story) => p.stretches.find((c) => story <= c.to + 1e-9) || p.stretches[p.stretches.length - 1];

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
    const eager = leg.looks ? 1 : UNHURRIED;
    return {
      place: 'door', k: leg.k, local, z,
      y: lerp(prevEye, leg.eye, smooth(span(local, 0.1, 1))),
      x: Math.sin(sway * Math.PI * 2) * SWAY * eager,
      yaw: Math.sin(sway * Math.PI * 2) * TURN * eager,
      open: smooth(span(local, 0.72, 1.32)),
      powder: span(local, 0.8, 1.75),
      mix: leg.two ? smooth(span(local, 1.95, 2.3)) : 0,
      dissolve: span(local, 2.12 + h, DOOR_LEN + h - 0.06),
    };
  }

  function state(p, story) {
    const u = clamp(story, 0, p.total);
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

  /* The two photos in a courtyard. Each hangs where both faces can be seen, and glides aside on its garlands
     as the guest comes near. A phone sees one at a time, so there the second waits out of sight for its turn. */
  const HANG = { z: [2.9, 1.3], leaves: [1.75, 1], comes: [3.9, 3], aside: 1.1, asideWide: 0.2, drop: 0.05 };
  /**
   * @param {number} i 0 = left, 1 = right
   * @param {number} away how far in front of the guest it hangs
   * @param {number} aspect the screen's width over its height
   * @returns {{x: number, shown: boolean}} x is measured outwards from the middle
   */
  function hang(i, away, aspect) {
    const phone = aspect < 1;
    const waiting = phone && i ? smooth(span(away, HANG.comes[1], HANG.comes[0])) : 0;
    const leaving = smooth(span(-away, -HANG.leaves[0], -HANG.leaves[1]));
    return {
      x: clamp(0.2 + 0.53 * aspect, 0.45, 1.25) + Math.max(waiting, leaving) * (phone ? HANG.aside : HANG.asideWide),
      shown: away > 0.02 && waiting < 1,
    };
  }

  return { plan, state, hang, HANG, stretchAt, readingTime, WORDS, gateZ, COURT, BEHIND, STEP, OPEN_LEN, OUTSIDE, START_PITCH, START_EYE, CORRIDOR_EYE, clamp, lerp, span, smooth };
});
