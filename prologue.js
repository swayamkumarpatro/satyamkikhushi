/* The opening, as one unbroken gesture: gold dust becomes the crest, the crest lets go,
   the view comes down from the stars to the palace, and the dust settles as the names.
   One timeline drives it all; a tap, key or scroll hurries it along. If the song is still
   waiting for a touch, the finished crest pauses and asks for one. Needs gsap. */
(function (root) {
  'use strict';
  const HURRY = 5;
  const ASK_MS = 3500; // then it opens by itself
  const LONG_ENOUGH_MS = 12000 + ASK_MS; // on a slow phone, don't keep guests waiting

  /**
   * @param act the scene's numbers to move
   * @param {() => void} done when the page's own words may appear
   * @param {() => boolean} needsTap true while the song still waits for a touch
   * @param {() => Promise} prepare the heavy work, done while the finished crest holds the view
   */
  function play(act, done, needsTap, prepare) {
    const { gsap } = root;
    const end = { lift: 0, crest: 1, crestLeave: 1, names: 1 };
    const late = root.scrollY > 40 || (root.location.hash && root.location.hash !== '#walk');
    if (!gsap || late) { Object.assign(act, end); prepare().then(done, done); return; }
    Object.assign(act, { lift: 1, crest: 0, crestLeave: 0, crestShine: -0.4, names: 0 });
    const asking = root.document.body.classList;
    let prepared = false;
    let hurried = false; // asked for speed before the crest was whole
    let tapped = false; // asked to go on while the crest was waiting
    const open = () => { asking.remove('asking'); tl.play(); };
    const ask = () => {
      tl.pause();
      if (!hurried && needsTap()) asking.add('asking');
      const ready = () => {
        prepared = true;
        if (hurried || tapped || !needsTap()) open(); else setTimeout(open, ASK_MS);
      };
      prepare().then(ready, ready);
    };
    const tl = gsap.timeline({ delay: 0.2 })
      .to(act, { crest: 1, duration: 2.3, ease: 'sine.inOut' })
      .to(act, { crestShine: 1.4, duration: 1.4, ease: 'sine.inOut' }, '-=0.5')
      .add(ask, '-=0.3')
      .to(act, { crestLeave: 1, duration: 1.7, ease: 'power1.in' }, '-=0.25')
      .to(act, { lift: 0, duration: 2.7, ease: 'expo.inOut' }, '<0.1')
      .to(act, { names: 1, duration: 2.4, ease: 'sine.inOut' }, '-=1.4')
      .add(done, '-=1.2');
    const hurry = () => {
      if (tl.paused()) { tapped = true; asking.remove('asking'); if (prepared) open(); return; }
      hurried = true;
      tl.timeScale(HURRY);
    };
    setTimeout(hurry, LONG_ENOUGH_MS);
    ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach((e) => root.addEventListener(e, hurry, { once: true, passive: true }));
  }
  root.Prologue = { play };
})(typeof self !== 'undefined' ? self : this);
