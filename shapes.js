/* The cusped palace arch, used everywhere: frames in the 3D walk, and (through
   shapes.css, made by `node haveli/make-shapes.js`) panels and buttons on the page. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Shapes = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const ARC_STEPS = 9;

  /** Left half of the arch: scalloped lobes, then an onion point. x 0→.5, y cap→0 (down is +). */
  function half(cap, lobes) {
    const end = 1.16; // radians climbed by the scallops before the point begins
    const at = (t) => [0.5 - 0.5 * Math.cos(t), cap * (1 - Math.sin(t) * 0.86)];
    const pts = [[0, cap]];
    for (let i = 0; i < lobes; i += 1) {
      const a = at((i / lobes) * end); const b = at(((i + 1) / lobes) * end);
      const mx = (a[0] + b[0]) / 2; const my = (a[1] + b[1]) / 2;
      const dx = b[0] - a[0]; const dy = b[1] - a[1];
      for (let k = 1; k <= ARC_STEPS; k += 1) {
        const s = (k / ARC_STEPS) * Math.PI;
        const along = -Math.cos(s) / 2; const out = Math.sin(s) * 0.34;
        pts.push([mx + dx * along + dy * out, my + dy * along - dx * out]);
      }
    }
    const [x0, y0] = pts[pts.length - 1];
    for (let k = 1; k <= 12; k += 1) {
      const t = k / 12; const u = 1 - t;
      const c1 = [x0 + (0.5 - x0) * 0.42, y0 - y0 * 0.62]; const c2 = [0.488, y0 * 0.4];
      pts.push([
        u ** 3 * x0 + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t ** 3 * 0.5,
        u ** 3 * y0 + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1],
      ]);
    }
    return pts;
  }
  /** Whole top edge, left to right. */
  function crown(cap, lobes = 4) {
    const l = half(cap, lobes);
    return [...l, ...l.slice(0, -1).reverse().map(([x, y]) => [1 - x, y])];
  }
  /** A closed frame outline centred on x, hanging from y = 0 down to -h. */
  function outline(w, h, { cap = 0.26, lobes = 4, foot = false } = {}) {
    const top = crown(cap, lobes).map(([x, y]) => [(x - 0.5) * w, -y * w]);
    const bottom = foot ? crown(cap, lobes).reverse().map(([x, y]) => [(x - 0.5) * w, -h + y * w]) : [[w / 2, -h], [-w / 2, -h]];
    return [...top, ...bottom];
  }
  return { crown, outline };
});
