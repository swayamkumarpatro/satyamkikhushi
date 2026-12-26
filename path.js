/* The walk as pure numbers: scroll position in, camera and scene state out.
   Distances are in metres-ish units; scroll is measured in screen heights. */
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

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const span = (v, a, b) => clamp((v - a) / (b - a));
  const smooth = (t) => t * t * (3 - 2 * t);
  const gateZ = (k) => -(k * STEP + COURT);

  /** @param {{eye:number, two:boolean}[]} doors */
  function plan(doors) {
    let at = OPEN_LEN;
    const legs = doors.map((d, k) => {
      const hold = d.two ? EXTRA_HOLD : 0;
      const leg = { ...d, k, from: at, hold, length: DOOR_LEN + hold, gate: gateZ(k) };
      at += leg.length;
      return leg;
    });
    return { legs, corridorFrom: at, total: at + CORRIDOR_LEN, corridorZ: gateZ(doors.length - 1) - BEHIND };
  }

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

  /** Scroll positions worth stopping at: the picture behind each door, then the corridor's end. */
  function stops(p) {
    return [...p.legs.map((l) => l.from + 1.78), p.total - CORRIDOR_LEN * 0.12];
  }

  return { plan, state, stops, gateZ, COURT, BEHIND, STEP, OPEN_LEN, OUTSIDE, START_PITCH, START_EYE, CORRIDOR_EYE, clamp, lerp, span, smooth };
});
