/* The front door. A browser keeps every page silent until the guest taps, clicks or presses a key,
   and scrolling doesn't count. So one tap opens the haveli, and the song starts with it.
   Scrolling works here too, but only once the page is allowed to play. No page in here, only the rule. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WalkGate = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const REFUSAL_MS = 400;     // a browser says no at once; silence for this long means the song is only loading
  const READ_NAMES_MS = 1500; // after an early tap, the names stay up this long before the doors open

  /**
   * @param walker the walk, from WalkSteps
   * @param sound the songs: { on, available, start() → Promise<boolean> }
   * @param {() => boolean} opening is the opening animation still running?
   * @param {() => void} nudge draws the eye to the crest
   * @param {(ms: number) => Promise} wait
   */
  function gate({ walker, sound, opening, nudge, wait }) {
    let touched = false; // the guest has tapped, clicked or pressed a key, so the page may play
    let early = false;   // tapped before the opening had finished
    let swiped = false;
    const shut = () => walker.target === 0 && !touched && !sound.on && sound.available;
    const open = () => { if (walker.target === 0) walker.forward(true); };
    return {
      get shut() { return shut(); },
      touched() { touched = true; },
      tap() {
        touched = true;
        if (opening()) early = true;
        else open();
      },
      scroll() { if (shut()) nudge(); else walker.forward(); },
      /** Whether a swipe may start the song is only known once the finger lifts. */
      swipe() { if (shut()) swiped = true; else walker.forward(); },
      lifted() {
        if (!swiped) return Promise.resolve();
        swiped = false;
        return Promise.race([sound.start(), wait(REFUSAL_MS).then(() => true)]).then((plays) => (plays ? open() : nudge()));
      },
      /** The opening animation has finished. */
      raised() {
        if (!early) return;
        early = false;
        wait(READ_NAMES_MS).then(open);
      },
    };
  }
  return { gate };
});
