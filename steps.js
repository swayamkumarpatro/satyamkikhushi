/* One swipe, one step. Turns scrolling into "go on" or "go back" (swipes), and walks the story
   by itself from stop to stop (walker), giving every line the time it needs.
   No page or camera in here, only numbers. Needs WalkPath. */
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('./path.js') : root.WalkPath);
  if (node) module.exports = api;
  else root.WalkSteps = api;
})(typeof self !== 'undefined' ? self : this, function (P) {
  'use strict';
  const QUIET_MS = 260;    // a pause this long ends a swipe
  const ENDLESS_MS = 2600; // rolling on and on counts as a new swipe this often
  const HURRY_PACE = 1.5;  // story units a second once a swipe says "I've read that"
  const SEEN = 0.3;        // but not before this share of the reading time
  const AS_GOOD_AS_THERE = 0.37; // this close to a stop, its picture and words are up already
  const LEAST_LEFT_S = 0.25;
  const EASE_PACE = 4;     // how gently the pace changes
  const EASE_STOP = 4.5;   // how gently the walk comes to rest
  const BACK_PACE = 2.4;   // story units a second for each unit still to go back
  const BACK_LEAST = 0.5;
  const BACK_MOST = 6;
  const NEAR = 0.004;

  /** Reads swipes from the scroll position alone, so touch, wheel, trackpad and keys all behave alike. */
  function swipes() {
    let y = 0; let from = 0; let way = 0;
    let movedAt = -1e9; let countedAt = 0; let counted = false;
    const begin = () => { from = y; counted = false; };
    return {
      /** A new touch or key press is always a new swipe. */
      begin,
      /** @returns {-1|0|1} once per swipe, as soon as it has gone further than `least` */
      moved(now, to, touching, least) {
        const d = to - y;
        if (!d) return 0;
        const paused = now - movedAt > QUIET_MS && !touching;
        if (paused || Math.sign(d) !== way || (counted && now - countedAt > ENDLESS_MS)) begin();
        way = Math.sign(d); y = to; movedAt = now;
        if (counted || Math.abs(y - from) < least) return 0;
        counted = true; countedAt = now;
        return way;
      },
      /** The page was put somewhere by us, or the guest arrived from outside: not a swipe. */
      placed(to, now, busy) { y = to; from = to; way = 0; counted = Boolean(busy); countedAt = now; },
      quietFor: (now) => now - movedAt,
      get way() { return way; },
    };
  }

  /** Walks the story. `target` is the stop it is heading for, or resting at. */
  function walker(plan) {
    const { stops } = plan;
    const last = stops.length - 1;
    let shown = 0; let target = 0; let pace = 0;
    let here = P.stretchAt(plan, 0); let upFor = Infinity; // how long the words here have been up
    let asked = false; let hurried = false;
    const resting = () => Math.abs(stops[target] - shown) < NEAR;
    const seen = () => upFor >= here.read * SEEN;
    const notice = () => {
      const now = P.stretchAt(plan, shown);
      if (now === here) return;
      here = now; upFor = 0; asked = false; hurried = false;
    };
    /** The pace that uses up exactly the time these words are given. */
    const pacing = () => {
      const c = P.stretchAt(plan, shown + 1e-6);
      if (hurried) return HURRY_PACE;
      if (!c.reading) return (c.to - c.from) / c.seconds;
      return (c.to - shown) / Math.max(LEAST_LEFT_S, c.seconds - (c === here ? upFor : 0));
    };
    const goOn = () => {
      asked = false;
      hurried = !resting();
      if (target < last && stops[target] - shown < AS_GOOD_AS_THERE) target += 1;
    };
    return {
      last, resting,
      /** Swiped on: leave this stop, or finish with the words being shown. `sure` doesn't wait until they've been seen. */
      forward(sure) {
        if (stops[target] < shown - NEAR) { target = Math.min(last, target + 1); return; } // was on the way back
        if (sure || seen()) goOn(); else asked = true; // between the words nothing needs to be seen, so this only quickens the step
      },
      back(to) { target = P.clamp(to, 0, last); asked = false; hurried = false; },
      jump(to) { target = P.clamp(to, 0, last); shown = stops[target]; pace = 0; here = P.stretchAt(plan, shown); upFor = Infinity; asked = false; hurried = false; },
      /** @param {number} dt seconds @returns the place in the story */
      walk(dt) {
        upFor += dt;
        if (asked && seen()) goOn();
        const gap = stops[target] - shown;
        if (Math.abs(gap) < NEAR) { shown = stops[target]; pace = 0; return shown; }
        if (gap < 0) {
          pace = 0;
          shown += Math.max(gap, -P.clamp(-gap * BACK_PACE, BACK_LEAST, BACK_MOST) * dt);
        } else {
          pace += (pacing() - pace) * (1 - Math.exp(-dt * EASE_PACE));
          shown += Math.min(pace * dt, gap * (1 - Math.exp(-dt * EASE_STOP)));
        }
        notice();
        return shown;
      },
      get target() { return target; },
      get shown() { return shown; },
      /** At the very end, with the last words seen: the page may scroll on. */
      get done() { return target === last && resting() && seen(); },
    };
  }

  return { swipes, walker };
});
