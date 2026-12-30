/* After the walk: photo wall, programme, venue and sharing. */
(function (root) {
  'use strict';
  const C = root.INVITE;
  const L = root.InviteLib;
  const esc = L.escapeHtml;
  const $ = (id) => document.getElementById(id);
  const TOAST_MS = 4000;
  const couple = `${C.groom} & ${C.bride}`;

  function toast(text) {
    $('toast').textContent = text;
    $('toast').classList.add('up');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => $('toast').classList.remove('up'), TOAST_MS);
  }
  async function copy(text, said) {
    try { await navigator.clipboard.writeText(text); toast(said); } catch (e) { toast('Couldn’t copy. Press and hold the text instead.'); }
  }

  /** "Friday, 12 February, 10:30 AM", or an honest "coming soon". */
  function when(d) {
    if (!d.date) return 'Date coming soon';
    const time = d.start && `${L.formatTime(d.start)}${d.onwards ? ' onwards' : ''}`;
    return [L.formatDay(d.date), time].filter(Boolean).join(', ');
  }

  /** The month of the wedding, Monday first as on the card, with a rose on the day. */
  function calendar() {
    const [year, month, day] = C.weddingStart.slice(0, 10).split('-').map(Number);
    const blanks = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
    const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const name = new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    const cells = [...'MTWTFSS'].map((d) => `<b>${d}</b>`)
      .concat(Array(blanks).fill('<i></i>'), Array.from({ length: days }, (_, i) => `<span${i + 1 === day ? ' class="the-day"' : ''}>${i + 1}</span>`));
    return `<p class="script month">${esc(name)}</p><div class="cal" role="img" aria-label="Calendar for ${esc(name)} with ${day} marked">${cells.join('')}</div>`;
  }

  function letter() {
    const l = C.letter;
    $('letterIn').innerHTML = `<div class="words"><img class="deity" src="${esc(l.photo.src)}" alt="${esc(l.photo.alt)}" width="800" height="1067" loading="lazy">
      <p class="bless" lang="hi">${esc(l.blessings[0])}</p><p>${esc(l.blessings[1])}</p>
      <p class="ask">${esc(l.ask)}</p>
      <div class="pair">${l.portraits.map((p) => `<span class="frame"><img src="${esc(p.src)}" alt="${esc(p.alt)}" width="600" height="750" loading="lazy"></span>`).join('')}</div>
      <h2 id="letterH" class="live ink dark-ink">${root.Live.words(C.groomFull)}</h2><p>${esc(C.groomParents)}</p>
      <p class="weds script">${esc(l.weds)}</p>
      <h2 class="live ink dark-ink">${root.Live.words(C.brideFull)}</h2><p>${esc(C.brideParents)}</p>
      <p class="onday">${esc(C.dateLine)}<br>${esc([C.venue.name, C.venue.address].filter(Boolean).join(', '))}</p>
      <p class="ask">${esc(l.saveDate)}</p>${calendar()}
      <p>${esc(l.grace)}</p>
      <div class="hosts"><p>${esc(l.hostsTitle)}<b>${l.hosts.map(esc).join('<br>')}</b></p><p>${esc(l.complimentsTitle)}<b>${esc(l.compliments)}</b></p></div></div>`;
  }

  function album() {
    $('wall').innerHTML = C.album.map((p) => `<figure style="--r:${(p.w / p.h).toFixed(3)}" class="${p.w > p.h * 1.1 ? 'wide' : ''}">
      <div class="print"><img src="${esc(p.src)}" width="${p.w}" height="${p.h}" alt="${esc(p.alt)}" loading="lazy" decoding="async"></div>
      <figcaption>${esc(p.caption)}</figcaption></figure>`).join('');
    const wall = $('wall');
    const step = (dir) => {
      const mid = wall.scrollLeft + wall.clientWidth / 2;
      const items = [...wall.children];
      const at = items.reduce((best, f, i) => (Math.abs(f.offsetLeft + f.offsetWidth / 2 - mid) < Math.abs(items[best].offsetLeft + items[best].offsetWidth / 2 - mid) ? i : best), 0);
      const to = items[Math.min(items.length - 1, Math.max(0, at + dir))];
      wall.scrollTo({ left: to.offsetLeft + to.offsetWidth / 2 - wall.clientWidth / 2, behavior: 'smooth' });
    };
    wall.addEventListener('scroll', () => { $('album').style.setProperty('--walk', `${-Math.round(wall.scrollLeft * 0.45)}px`); }, { passive: true });
    $('wallPrev').addEventListener('click', () => step(-1));
    $('wallNext').addEventListener('click', () => step(1));
    wall.addEventListener('keydown', (e) => {
      const dir = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (dir) { e.preventDefault(); step(dir); }
    });
  }

  function calendarLink(d) {
    if (!d.date || !d.start) return '';
    const { start, end } = L.eventRange(d, C.utcOffset);
    const url = L.googleCalendarUrl({ title: `${d.name} · ${couple}`, start, end, location: [C.venue.name, C.venue.address].filter(Boolean).join(', '), description: d.line });
    return `<a class="plain" href="${esc(url)}" target="_blank" rel="noopener">Add to Google Calendar</a>`;
  }
  function programme() {
    const upcoming = C.doors.some((d) => d.date);
    $('progNote').textContent = upcoming ? `One ring already on. The other doors open on ${C.dateLine}. Tap a door to see what happens inside.` : 'Dates and times are on their way. Tap a door to see what happens inside.';
    $('doors').innerHTML = C.doors.map((d) => {
      const pic = d.behind[d.behind.length - 1];
      return `<details class="door"><summary>
          <span class="frame"><span class="leaves" style="--in-pic:url('${esc(pic.poster || pic.src)}');--leaf:url('img/door-${esc(d.gate)}.webp')"><i></i><i></i></span></span>
          <span class="title"><b>${esc(d.name)}</b><span lang="hi">${esc(d.hindi)}</span><em>${esc(d.done || when(d))}</em></span></summary>
        <div class="more"><p>${esc(d.explain || d.line)}</p>${d.dress ? `<p><b>Wear:</b> ${esc(d.dress)}</p>` : ''}${calendarLink(d)}</div></details>`;
    }).join('');
    const v = C.venue;
    $('place').innerHTML = v.name
      ? `<h3 class="live ink dark-ink">${root.Live.words(v.name)}</h3><p>${esc(v.address)}</p><p><a class="plaque rani" href="${esc(L.mapsUrl(v))}" target="_blank" rel="noopener">Directions</a></p>`
      : '<h3 class="script">Where is the haveli?</h3><p>The venue and directions will appear here soon.</p>';
  }

  function countdown() {
    if (!C.weddingStart) return;
    const at = new Date(C.weddingStart);
    if (Number.isNaN(at.getTime())) return;
    const box = $('count');
    const names = ['days', 'hours', 'minutes', 'seconds'];
    box.innerHTML = names.map((n) => `<div><b data-n="${n}"></b><span>${n}</span></div>`).join('');
    $('countTo').textContent = C.countdownTo;
    const cells = names.map((n) => box.querySelector(`[data-n=${n}]`));
    const draw = () => {
      const left = at - Date.now();
      box.hidden = left <= 0;
      $('countTo').hidden = left <= 0;
      if (left <= 0) { clearInterval(timer); return; }
      const s = Math.floor(left / 1000);
      [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].forEach((v, i) => {
        const text = String(v).padStart(i ? 2 : 1, '0');
        if (cells[i].textContent === text) return;
        const first = !cells[i].textContent;
        cells[i].textContent = text;
        if (first) return;
        cells[i].classList.remove('tick');
        void cells[i].offsetWidth; // restart the little drop
        cells[i].classList.add('tick');
      });
    };
    const timer = setInterval(draw, 1000);
    draw();
  }

  function ending() {
    Object.assign($('finaleImg'), { src: C.finale.src, alt: C.finale.alt });
    $('sign').textContent = C.signoff;
    $('footNames').textContent = couple;
    $('footTag').textContent = C.hashtag;
    const crest = () => root.Gilt.seal($('seal'), [C.groom[0], C.bride[0]], C.crestRim, root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); document.fonts.ready.then(crest); } }, { rootMargin: '600px' });
    near.observe($('seal'));
    $('share').addEventListener('click', () => copy(`${C.share} ${location.href.split('#')[0]}`, 'Copied. Paste it into WhatsApp.'));
  }

  root.Details = { when, setup() { letter(); album(); programme(); countdown(); root.Rsvp.setup(copy); ending(); } };
})(typeof self !== 'undefined' ? self : this);
