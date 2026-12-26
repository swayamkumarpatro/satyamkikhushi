/* Pure helpers for the invitation: dates, sides, calendar, RSVP.
   No DOM access here, so everything is testable with `node --test`. */
(function (root, factory) {
  const lib = factory();
  if (typeof module === 'object' && module.exports) module.exports = lib;
  else root.InviteLib = lib;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const SIDES = ['bride', 'groom', 'both'];
  const MINUTE = 6e4;
  const HOUR = 36e5;
  const DAY = 24 * HOUR;
  const DEFAULT_LENGTH = 2 * HOUR;
  const ICS_LIMIT = 75;
  const MAX_GUESTS = 20;

  const pad = (n) => String(n).padStart(2, '0');

  /** @param {string} date YYYY-MM-DD */
  function parts(date) {
    const [y, m, d] = String(date).split('-').map(Number);
    return { y, m, d };
  }

  /** Weekday from the calendar date alone, so no time zone can shift it. */
  function weekday(date) {
    const { y, m, d } = parts(date);
    return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  }

  /** @returns {string} e.g. "Friday, 12 February" */
  function formatDay(date) {
    const { m, d } = parts(date);
    return `${DAYS[weekday(date)]}, ${d} ${MONTHS[m - 1]}`;
  }

  /** @returns {string} e.g. "Fri 12 Feb" */
  function formatDayShort(date) {
    const { m, d } = parts(date);
    return `${DAYS[weekday(date)].slice(0, 3)} ${d} ${MONTHS[m - 1].slice(0, 3)}`;
  }

  /** @returns {string} e.g. "12–14 February 2027" */
  function formatRange(first, last) {
    const a = parts(first);
    const b = parts(last);
    if (first === last) return `${a.d} ${MONTHS[a.m - 1]} ${a.y}`;
    if (a.y === b.y && a.m === b.m) return `${a.d}–${b.d} ${MONTHS[a.m - 1]} ${a.y}`;
    return `${a.d} ${MONTHS[a.m - 1]} – ${b.d} ${MONTHS[b.m - 1]} ${b.y}`;
  }

  /** @param {string} time HH:MM (24-hour) @returns {string} e.g. "7:30 PM" */
  function formatTime(time) {
    const [h, mi] = String(time).split(':').map(Number);
    const suffix = h < 12 ? 'AM' : 'PM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${pad(mi)} ${suffix}`;
  }

  /** The absolute moment for a venue-local date and time. @returns {Date} */
  function instant(date, time, offset) {
    return new Date(`${date}T${time}:00${offset}`);
  }

  /** @returns {{start: Date, end: Date}} end rolls past midnight when needed */
  function eventRange(ev, offset) {
    const start = instant(ev.date, ev.start, offset);
    let end = ev.end ? instant(ev.date, ev.end, offset) : new Date(start.getTime() + DEFAULT_LENGTH);
    if (end <= start) end = new Date(end.getTime() + DAY);
    return { start, end };
  }

  /** @returns {Object<string, 'past'|'now'|'next'|'later'>} */
  function statuses(events, offset, now) {
    const sorted = [...events].sort((a, b) => eventRange(a, offset).start - eventRange(b, offset).start);
    let nextGiven = false;
    return sorted.reduce((acc, ev) => {
      const { start, end } = eventRange(ev, offset);
      let s = 'later';
      if (now >= end) s = 'past';
      else if (now >= start) s = 'now';
      else if (!nextGiven) { s = 'next'; nextGiven = true; }
      return { ...acc, [ev.id]: s };
    }, {});
  }

  /** 'before' with parts until start, 'today' while it runs, 'after' once it ends. */
  function countdown(start, end, now) {
    const diff = start - now;
    if (diff > 0) {
      return {
        state: 'before',
        days: Math.floor(diff / DAY),
        hours: Math.floor((diff % DAY) / HOUR),
        minutes: Math.floor((diff % HOUR) / MINUTE),
      };
    }
    return { state: now < end ? 'today' : 'after' };
  }

  /** Query (?side= or ?team=) beats the hash, which beats the saved choice. */
  function resolveSide(search, hash, stored) {
    const valid = (v) => (SIDES.includes(v) ? v : null);
    const q = new URLSearchParams(search || '');
    const fromQuery = valid(q.get('side')) || valid(q.get('team'));
    const fromHash = valid(String(hash || '').replace(/^#/, ''));
    return fromQuery || fromHash || valid(stored) || 'both';
  }

  const isSideMap = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
    && SIDES.some((s) => s in v);

  /** A value may be plain, or {bride, groom, both}. */
  function forSide(value, side) {
    if (value === undefined || value === null) return '';
    if (!isSideMap(value)) return value;
    return value[side] ?? value.both ?? '';
  }

  /** Events this side is invited to, with that side's overrides and side-aware text applied. */
  function eventsForSide(events, side) {
    return events
      .filter((ev) => !ev.sides || ev.sides.includes(side))
      .map((ev) => {
        const { forSide: overrides, ...rest } = ev;
        const merged = { ...rest, ...((overrides && overrides[side]) || {}) };
        return Object.fromEntries(Object.entries(merged)
          .map(([k, v]) => [k, isSideMap(v) ? forSide(v, side) : v]));
      });
  }

  function icsStamp(d) {
    return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T`
      + `${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
  }

  function icsEscape(s) {
    return String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;')
      .replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }

  const utf8Length = (cp) => (cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4);

  /** Folds a line at 75 octets, counting UTF-8 bytes, per RFC 5545. */
  function foldLine(line) {
    const out = [];
    let cur = '';
    let bytes = 0;
    for (const ch of line) {
      const len = utf8Length(ch.codePointAt(0));
      const limit = out.length === 0 ? ICS_LIMIT : ICS_LIMIT - 1;
      if (bytes + len > limit) {
        out.push(cur);
        cur = '';
        bytes = 0;
      }
      cur += ch;
      bytes += len;
    }
    out.push(cur);
    return out.join('\r\n ');
  }

  /**
   * @param {{uid:string,title:string,start:Date,end:Date,location?:string,description?:string,url?:string}[]} entries
   * @param {{name:string, stamp:Date}} meta
   */
  function buildICS(entries, meta) {
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Wedding invitation//EN',
      'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${icsEscape(meta.name)}`];
    for (const e of entries) {
      lines.push('BEGIN:VEVENT', `UID:${icsEscape(e.uid)}`, `DTSTAMP:${icsStamp(meta.stamp)}`,
        `DTSTART:${icsStamp(e.start)}`, `DTEND:${icsStamp(e.end)}`,
        `SUMMARY:${icsEscape(e.title)}`);
      if (e.location) lines.push(`LOCATION:${icsEscape(e.location)}`);
      if (e.description) lines.push(`DESCRIPTION:${icsEscape(e.description)}`);
      if (e.url) lines.push(`URL:${e.url}`);
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEscape(e.title)}`,
        'TRIGGER:-PT2H', 'END:VALARM', 'END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    return lines.map(foldLine).join('\r\n') + '\r\n';
  }

  function googleCalendarUrl(e) {
    const enc = encodeURIComponent;
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE'
      + `&text=${enc(e.title)}&dates=${icsStamp(e.start)}/${icsStamp(e.end)}`
      + `&location=${enc(e.location || '')}&details=${enc(e.description || '')}`;
  }

  function whatsappUrl(number, text) {
    return `https://wa.me/${String(number).replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
  }

  function mapsUrl(venue) {
    if (venue.mapUrl) return venue.mapUrl;
    const q = [venue.name, venue.address].filter(Boolean).join(', ');
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
  }

  /** @returns {Object<string,string>} field id → message; empty when valid */
  function validateRsvp(d) {
    const errors = {};
    const name = String(d.name || '').trim();
    if (!name) errors.name = 'Please tell us your name.';
    else if (name.length > 80) errors.name = 'Please keep your name under 80 characters.';
    if (d.coming !== 'yes' && d.coming !== 'no') errors.coming = 'Let us know if you can make it.';
    if (d.coming === 'yes') {
      const n = Number(d.count);
      if (!Number.isInteger(n) || n < 1 || n > MAX_GUESTS) {
        errors.count = `Choose how many of you are coming (1 to ${MAX_GUESTS}).`;
      }
      if (!Array.isArray(d.events) || d.events.length === 0) errors.events = 'Pick at least one event.';
    }
    return errors;
  }

  function rsvpMessage(d, ctx) {
    const lines = [`RSVP for ${ctx.couple}'s wedding`, `Name: ${String(d.name).trim()}`];
    if (d.coming === 'yes') {
      const n = Number(d.count);
      lines.push(`Coming: Yes, ${n} ${n === 1 ? 'guest' : 'guests'}`);
      lines.push(`Events: ${d.events.map((id) => ctx.eventNames[id] || id).join(', ')}`);
      if (d.food) lines.push(`Food: ${d.food}`);
      if (d.arrival && d.arrival.trim()) lines.push(`Arriving: ${d.arrival.trim()}`);
      if (d.phone && d.phone.trim()) lines.push(`Phone: ${d.phone.trim()}`);
    } else {
      lines.push('Coming: Sadly, no');
    }
    if (d.note && d.note.trim()) lines.push('', `Note: ${d.note.trim()}`);
    return lines.join('\n');
  }

  /** Small seeded random generator (mulberry32), so drawings look the same on every visit. */
  function rng(seed) {
    let a = seed >>> 0;
    return function next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Point on an ellipse at fraction t (0..1) of a full turn, starting at the bottom. */
  function ellipsePoint(cx, cy, rx, ry, t) {
    const a = Math.PI / 2 + t * 2 * Math.PI;
    return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
  }

  /** Share of cells set in a boolean grid, 0..1. */
  function coverage(cells) {
    if (!cells.length) return 0;
    return cells.filter(Boolean).length / cells.length;
  }

  function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
  }

  return {
    formatDay, formatDayShort, formatRange, formatTime, instant, eventRange, statuses,
    countdown, resolveSide, forSide, eventsForSide, buildICS, googleCalendarUrl,
    whatsappUrl, mapsUrl, validateRsvp, rsvpMessage, escapeHtml, MAX_GUESTS,
    rng, ellipsePoint, coverage,
  };
});
