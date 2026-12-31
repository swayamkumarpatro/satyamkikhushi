/* What a refresh does. Inside the haveli it begins again at the front door, where the tap starts the song.
   Further down, guests come back to the section they were in. The browser can't do this by itself:
   it remembers pixels, and the haveli's share of the page changes length. */
(function (root) {
  'use strict';
  const KEY = 'haveli-place';
  const read = () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch (e) { return null; } };
  const write = (v) => { try { sessionStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* storage is off: a refresh starts at the front */ } };

  function keep() {
    if (!('scrollRestoration' in history)) return;
    const sections = [...document.querySelectorAll('main > section[id]')];
    const top = (el) => el.getBoundingClientRect().top;
    const note = () => {
      history.scrollRestoration = 'manual';
      const here = document.body.classList.contains('in-walk') ? null : sections.filter((el) => top(el) <= 1).pop();
      write(here ? { id: here.id, by: Math.round(-top(here)) } : null);
    };
    root.addEventListener('pagehide', note);
    document.addEventListener('visibilitychange', () => { if (document.hidden) note(); });
    comeBack();
  }
  function comeBack() {
    const [visit] = performance.getEntriesByType('navigation');
    const place = visit && visit.type !== 'navigate' ? read() : null;
    const el = place && document.getElementById(place.id);
    if (!el) return;
    const go = () => root.scrollTo({ top: root.scrollY + el.getBoundingClientRect().top + place.by, behavior: 'instant' });
    go();
    let moved = false; // once the guest scrolls, the page is theirs
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((e) => root.addEventListener(e, () => { moved = true; }, { once: true, passive: true }));
    root.addEventListener('load', () => { if (!moved) go(); }, { once: true }); // the pictures above have found their size
  }
  root.Place = { keep };
})(typeof self !== 'undefined' ? self : this);
