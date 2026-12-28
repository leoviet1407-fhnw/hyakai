// Everything the team can change, in one place: the first content, the checks, and how saved parts replace the first ones.
import { cleanMenu } from './menu.js';
import { cleanEvents } from './events.js';
import { cleanHours, cleanPartners, firstHours, known } from './hours.js';
import { firstTexts, cleanTexts, cleanPhotos, firstLegal, cleanLegal, cleanGoogle } from './texts.js';
import { cleanRules, oldRules } from './rules.js';
import { cleanWords, firstWords } from './words.js';

export const PARTS = { og: cleanMenu, eg: cleanMenu, buffet: cleanMenu, events: cleanEvents, hours: cleanHours, rules: cleanRules, partners: cleanPartners, texts: cleanTexts, words: cleanWords, photos: cleanPhotos, legal: cleanLegal, google: cleanGoogle };
// c = content/site.json, b = content/booking.json
export function firstContent(c, b) {
  const { from = c.openingDate, maxGuests, cancelHours, leadMinutes, daysAhead, stayMinutes, lastStartBeforeClose, remindDays = 1, keepMonths = 12 } = b;
  return {
    og: c.floors.og.menu, eg: c.floors.eg.menu, buffet: c.floors.og.buffet.dishes, events: c.events, hours: firstHours(b), partners: c.partners ?? [],
    rules: { from, maxGuests, cancelHours, leadMinutes, daysAhead, stayMinutes, lastStartBeforeClose, remindDays, keepMonths, ogSeats: b.floors.og.seats, egSeats: b.floors.eg.seats },
    texts: firstTexts(c), words: firstWords(), photos: { og: [], eg: [], ogHero: null, egHero: null, buildingHero: null, buildingPhoneHero: null, shareHero: null }, legal: firstLegal(c), google: {},
  };
}
// saved: { og: …, texts: … }, only the parts the team has published. New fields that an older save does not know keep their first value.
export function liveContent(first, saved = {}, b = {}) {
  const d = {};
  for (const k in PARTS) d[k] = saved[k] === undefined ? first[k] : Array.isArray(first[k]) ? saved[k] : { ...first[k], ...saved[k] };
  if (saved.rules) d.rules = { ...first.rules, ...oldRules(saved.rules), ...saved.rules };
  // Until hours and rules are confirmed, the reservation pages say that they are samples.
  d.sample = !!b.placeholder && !(saved.rules && known(d.hours.og) && known(d.hours.eg));
  d.untouched = { events: !saved.events, partners: !saved.partners };
  return d;
}
// The booking rules in the form booking-core.js reads. 0 seats means no limit.
export function rulesOf(b, d) {
  const { ogSeats, egSeats, ...rules } = d.rules, floor = (k, seats) => ({ seats: seats || Infinity, hours: known(d.hours[k]) ? d.hours[k] : b.floors[k].hours });
  return { ...b, ...rules, floors: { og: floor('og', ogSeats), eg: floor('eg', egSeats) }, closedDays: d.hours.closed ?? [], special: d.hours.special ?? [] };
}
// What guests still see as "folgt": [text, where to change it].
export function openItems(d) {
  const t = d.texts, empty = menu => !menu.some(s => s.items.length);
  return [
    [!t.phone, 'Telefon', 'texts.phone'], [!t.email, 'E-Mail', 'texts.email'],
    [!known(d.hours.og), `Öffnungszeiten ${t.ogName}`, 'hours'], [!known(d.hours.eg), `Öffnungszeiten ${t.egName}`, 'hours'], [d.sample, 'Plätze und Regeln für Reservationen', 'rules'],
    [empty(d.og), `Karte ${t.ogName}`, 'og'], [empty(d.eg), `Karte ${t.egName}`, 'eg'], [empty(d.buffet), 'Gerichte am Buffet', 'buffet'],
    [!t.buffetPrice, 'Preis des Buffets', 'texts.buffetPrice'], [!t.buffetReserve, 'Reservation fürs Buffet', 'texts.buffetReserve'], [!t.origin, 'Herkunft von Fleisch, Fisch und Brot', 'texts.origin'], [!t.allergens, 'Allergene', 'texts.allergens'],
    [!d.legal.company || !d.legal.person || !d.legal.address || !d.legal.uid, 'Angaben zur Firma', 'legal.company'], [d.legal.sections.some(s => !s.text) || !d.legal.checked, 'Datenschutztext', 'legal.checked'],
  ].filter(x => x[0]).map(([, name, path]) => [name, path]);
}
// Same content? The database does not keep the order of names, so they are sorted first.
export const same = (a, b) => { const flat = v => JSON.stringify(v, (_, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => p < q ? -1 : 1)) : x); return flat(a) === flat(b); };
