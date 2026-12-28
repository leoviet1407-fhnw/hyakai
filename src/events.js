// Events: the lists, the page of one event, what Google reads, and the check of what the team saves.
// An event: { id, title, titleEn, date, time, end, floor, price, priceEn, text, textEn, photo, book }. Only title and date are needed.
// id is part of the address and never changes. photo: { id, alt, altEn } or null. book: 'none' hides the button to reserve.
import { isDay } from './booking-core.js';
import { esc } from './menu.js';
import { speak } from './words.js';

const pick = (o, key, lang) => (lang === 'en' && o[key + 'En']) || o[key] || '';
const part = (day, lang, o) => new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'de-CH', { timeZone: 'UTC', ...o }).format(new Date(day + 'T00:00:00Z'));
const order = (a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''));
const lines = s => esc(s).replace(/\n/g, '<br>');
const plain = s => String(s).toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50).replace(/-$/, '');
// Events saved before there were pages have no id yet; they get the same one every time.
export const eventId = e => e.id || `${plain(e.title) || 'event'}-${e.date}`;
export const whenText = (e, lang) => part(e.date, lang, { day: 'numeric', month: 'long', year: 'numeric' });
export const comingEvents = (events, today) => events.filter(e => e.date >= today).sort(order).map(e => ({ ...e, n: events.indexOf(e) }));

function hours(e, lang, say) {
  const clock = t => lang === 'en' ? t : t.replace(/^0/, '').replace(':00', '');
  return e.time ? say('clock', { zeit: clock(e.time) + (e.end ? ` ${say('to')} ${clock(e.end)}` : '') }) : '';
}
// The list, on the homepage and on its own page. blanks: empty sample rows, only for the preview until the first real event is saved.
export function eventsHtml(events, lang, { floors, blanks = 0, title, all = '', page, edit, say = speak({}, lang), w = k => esc(say(k)), href, photo, book }) {
  const T = (de, english) => lang === 'en' ? english : de, h = page ? 'h1' : 'h2';
  const row = (when, name, facts, text, more = '', picture = '', n = '+') => `<li${edit ? ` data-edit="events.${n}"` : ''}>${when}<div><h3>${name}</h3><p class="where">${facts.filter(Boolean).join(', ')}</p>${text ? `<p class="what">${text}</p>` : ''}${more}</div>${picture}</li>`;
  const rows = events.map(e => { const at = href?.(e), name = lines(pick(e, 'title', lang)); return row(`<time datetime="${esc(e.date)}"><b>${part(e.date, lang, { day: 'numeric' }).replace(/\D/g, '')}</b><span>${part(e.date, lang, { month: 'long', year: 'numeric' })}</span></time>`,
    at ? `<a href="${at}">${name}</a>` : name, [part(e.date, lang, { weekday: 'long' }), esc(hours(e, lang, say)), esc(floors[e.floor] ?? '')], lines(pick(e, 'text', lang)),
    page && pick(e, 'price', lang) ? `<p class="cost">${lines(pick(e, 'price', lang))}</p>` : '', photo ? `<div class="pic">${photo(e, 'loading="lazy"')}</div>` : '', e.n); });
  const tbc = `<em class="tbc">${w('tbc')}</em>`;
  for (let n = 0; n < blanks; n++) rows.push(row(`<time><b>–</b>${T('Datum', 'Date')}: ${tbc}</time>`, T('Name des Events', 'Name of the event'), [`${T('Zeit und Etage', 'Time and floor')}: ${tbc}`], T('Kurze Beschreibung', 'Short description')));
  if (!rows.length && !edit && !page) return '';
  return `<section class="events"><div class="in"><${h}>${title ?? T('Nächste Events', 'Upcoming events')}</${h}>${rows.length ? `<ul>${rows.join('')}</ul>` : page && !edit ? `<p class="none">${w('noEvents')}</p>` : ''}${edit ? '<button type="button" class="ed-add" data-edit="events.+">Event hinzufügen</button>' : ''}${all ? `<p class="all">${all}</p>` : ''}</div></section>`;
}
// The page of one event.
export function eventHtml(e, lang, { floors, n, over, place, all, edit, say = speak({}, lang), w, photo, book }) {
  const mark = edit ? ` data-edit="events.${n}"` : '', time = hours(e, lang, say), price = pick(e, 'price', lang), text = pick(e, 'text', lang);
  const line = (k, v) => v ? `<dt>${w(k)}</dt><dd${mark}>${v}</dd>` : '';
  return `<article class="event"><div class="in"><div class="pic"${mark}>${photo(e, 'fetchpriority="high"')}</div><div class="about"><h1${mark}>${lines(pick(e, 'title', lang))}</h1>${over ? `<p class="over">${w('eventOver')}</p>` : ''}
<dl>${line('eventDate', part(e.date, lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}${line('eventTime', esc(time))}${line('eventPlace', (floors[e.floor] ? esc(floors[e.floor]) + '<br>' : '') + place)}${line('price', lines(price))}</dl>
${text ? `<p class="what"${mark}>${lines(text)}</p>` : ''}${over || e.book === 'none' ? '' : `<p class="go">${book(e)}</p>`}<p class="all">${all}</p></div></div></article>`;
}
// The same facts for search engines (schema.org), with the Winterthur time zone of that day.
export function eventData(e, lang, { place, url, image }) {
  const zone = day => new Intl.DateTimeFormat('en', { timeZone: 'Europe/Zurich', timeZoneName: 'longOffset' }).formatToParts(new Date(day + 'T12:00:00Z')).find(p => p.type === 'timeZoneName').value.slice(3);
  const at = (day, t) => t ? `${day}T${t}:00${zone(day)}` : day, next = new Date(Date.parse(e.date) + 864e5).toISOString().slice(0, 10), text = pick(e, 'text', lang), { '@context': _, ...venue } = place;
  return { '@context': 'https://schema.org', '@type': 'Event', name: pick(e, 'title', lang), startDate: at(e.date, e.time), ...(e.time && e.end && { endDate: at(e.end <= e.time ? next : e.date, e.end) }), eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    url, image, ...(text && { description: text }), location: venue, organizer: { '@type': 'Organization', name: venue.name, url: venue.url } };
}
// Checks the events sent by the editor, like cleanMenu.
export function cleanEvents(events) {
  const text = (v, max) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '';
  const long = v => typeof v === 'string' ? v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, 800) : '';
  if (!Array.isArray(events) || events.length > 100) return 'Es sind höchstens 100 Events möglich.';
  const out = [], used = new Set();
  for (const e of events) {
    const title = text(e?.title, 120); if (!title) return 'Bitte geben Sie jedem Event einen Namen.';
    if (!isDay(e.date)) return `Bitte wählen Sie ein Datum für «${title}».`;
    const time = text(e.time, 5), end = text(e.end, 5); for (const t of [time, end]) if (t && !/^([01]\d|2[0-3]):[0-5]\d$/.test(t)) return `Bitte prüfen Sie die Zeit von «${title}».`;
    if (end && !time) return `Bitte geben Sie bei «${title}» auch an, wann der Event beginnt.`;
    let photo = null;
    if (e.photo) {
      if (!/^[0-9a-f-]{36}$/.test(e.photo.id ?? '')) return `Das Foto von «${title}» fehlt. Bitte laden Sie es noch einmal hoch.`;
      photo = { id: e.photo.id, alt: text(e.photo.alt, 200) || title, altEn: text(e.photo.altEn, 200) };
    }
    const wish = /^[a-z0-9-]{1,80}$/.test(e.id ?? '') ? e.id : eventId({ title, date: e.date }); let id = wish; for (let k = 2; used.has(id); k++) id = `${wish}-${k}`; used.add(id);
    out.push({ id, title, titleEn: text(e.titleEn, 120), date: e.date, time, end, floor: ['og', 'eg'].includes(e.floor) ? e.floor : '', price: text(e.price, 60), priceEn: text(e.priceEn, 60), text: long(e.text), textEn: long(e.textEn), photo, book: e.book === 'none' ? 'none' : '' });
  }
  return out.sort(order);
}
