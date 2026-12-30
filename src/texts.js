// Page texts, contact details and photos that the team can change.
import { esc } from './menu.js';
import { speak } from './words.js';
// max: longest length · need: must not be empty · en: has an English version · long: several lines · hint: shown to the team
// Empty ones show "folgt"; those marked quiet are simply left out.
export const TEXTS = {
  ogName: { max: 40, need: true, name: 'Name der oberen Etage', hint: 'Gilt überall: Gebäude, Menü, Reservationen und E-Mails. Der Link zur Seite bleibt gleich.' }, egName: { max: 40, need: true, name: 'Name der unteren Etage', hint: 'Gilt überall: Gebäude, Menü, Reservationen und E-Mails. Der Link zur Seite bleibt gleich.' },
  ogKitchen: { max: 40, quiet: true, en: true, name: 'Küche der oberen Etage', hint: 'Steht beim Namen der Etage.' }, egKitchen: { max: 40, quiet: true, en: true, name: 'Küche der unteren Etage', hint: 'Steht beim Namen der Etage.' },
  ogWhere: { max: 40, need: true, en: true, name: 'Lage der oberen Etage' }, egWhere: { max: 40, need: true, en: true, name: 'Lage der unteren Etage' },
  ogShort: { max: 4, need: true, en: true, name: 'Liftknopf der oberen Etage' }, egShort: { max: 4, need: true, en: true, name: 'Liftknopf der unteren Etage' },
  ogAlt: { max: 200, need: true, en: true, name: 'Beschreibung des Bildes oben', hint: 'Für blinde Gäste und Google. Gilt für das Bild aus dem Gebäude.' }, egAlt: { max: 200, need: true, en: true, name: 'Beschreibung des Bildes unten', hint: 'Für blinde Gäste und Google. Gilt für das Bild aus dem Gebäude.' },
  brand: { max: 60, need: true, name: 'Name des Restaurants', hint: 'Gilt für Adresse, E-Mails und Google. Das Logo bleibt gleich.' }, place: { max: 80, need: true, name: 'Gebäude' }, street: { max: 80, need: true, name: 'Strasse und Nummer', hint: 'Der Link zur Karte ändert sich mit.' }, city: { max: 80, need: true, name: 'Postleitzahl und Ort' },
  phone: { max: 40, name: 'Telefon' }, email: { max: 200, name: 'E-Mail' },
  instagram: { max: 300, quiet: true, name: 'Instagram-Link' }, facebook: { max: 300, quiet: true, name: 'Facebook-Link' },
  hint: { max: 60, need: true, en: true, name: 'Hinweis über dem Gebäude' },
  introTitle: { max: 80, need: true, en: true, name: 'Titel auf der Startseite' }, introText: { max: 600, need: true, en: true, long: true, name: 'Text auf der Startseite' },
  ogAbout: { max: 600, need: true, en: true, long: true, name: 'Text für die obere Etage' }, egAbout: { max: 600, need: true, en: true, long: true, name: 'Text für die untere Etage' },
  buffetTitle: { max: 80, need: true, en: true, name: 'Titel der Buffet-Seite' }, buffetText: { max: 600, need: true, en: true, long: true, name: 'Text zum Buffet' },
  buffetDays: { max: 80, need: true, en: true, name: 'Tage des Buffets' }, buffetHours: { max: 80, need: true, en: true, name: 'Zeit des Buffets' },
  buffetPrice: { max: 80, en: true, name: 'Preis des Buffets' }, buffetReserve: { max: 300, en: true, long: true, name: 'Reservation fürs Buffet' },
  origin: { max: 600, en: true, long: true, name: 'Herkunft von Fleisch, Fisch und Brot' }, allergens: { max: 600, en: true, long: true, name: 'Allergene' },
  eventsTitle: { max: 80, need: true, en: true, name: 'Titel über den Events' }, partnersTitle: { max: 80, need: true, en: true, name: 'Titel über den Partnern' },
  groupsTitle: { max: 80, need: true, en: true, name: 'Titel der Gruppen-Seite' }, groupsText: { max: 600, need: true, en: true, long: true, name: 'Text auf der Gruppen-Seite' },
  reserveNote: { max: 600, quiet: true, en: true, long: true, name: 'Hinweis auf der Reservationsseite' }, mailNote: { max: 600, quiet: true, en: true, long: true, name: 'Zusatz in der Bestätigung per E-Mail', hint: 'Zum Beispiel Hinweise zu Parkplätzen. Steht in jeder Bestätigung.' },
  contactText: { max: 600, need: true, en: true, long: true, name: 'Text auf der Kontaktseite' },
};
// What the site shows until the team saves its own texts.
export function firstTexts(c) {
  const { og, eg } = c.floors, b = og.buffet;
  const t = { ogName: og.name, egName: eg.name, ogKitchen: og.kitchen, egKitchen: eg.kitchen, ogWhere: og.where, ogWhereEn: og.whereEn, egWhere: eg.where, egWhereEn: eg.whereEn, ogShort: '1', egShort: 'EG', ogAlt: og.alt, ogAltEn: og.altEn, egAlt: eg.alt, egAltEn: eg.altEn, brand: 'Hyakai', ...c.address, phone: c.phone, email: c.email, instagram: c.instagram, hint: 'Drücken Sie auf eine Etage', hintEn: 'Press a floor', introTitle: 'Zwei Etagen, zwei Küchen', introTitleEn: 'Two floors, two kitchens',
    introText: `Restaurant in den Archhöfen Winterthur: im DINING ROOM oben moderne asiatische Küche, in der BOTTEGA unten Kaffee, Pizzette und italienische Küche. Ab ${c.opening}.`,
    introTextEn: `Restaurant at the Archhöfe in Winterthur: modern Asian cooking upstairs in the DINING ROOM, coffee, pizzette and Italian cooking downstairs in the BOTTEGA. From ${c.openingEn}.`,
    ogAbout: og.about, ogAboutEn: og.aboutEn, egAbout: eg.about, egAboutEn: eg.aboutEn,
    buffetTitle: 'Mittagsbuffet', buffetTitleEn: 'Lunch buffet', buffetText: '28 bis 30 Gerichte, oben im 1. OG. Heben Sie einen Deckel und entdecken Sie unsere Gerichte.', buffetTextEn: '28 to 30 dishes, upstairs on the 1st floor. Lift a lid and discover our dishes.',
    buffetDays: b.days, buffetDaysEn: b.daysEn, buffetHours: b.hours, buffetHoursEn: b.hoursEn, buffetPrice: b.price, buffetReserve: b.reserve, origin: c.originNote, allergens: c.allergenNote,
    eventsTitle: 'Nächste Events', eventsTitleEn: 'Upcoming events', partnersTitle: 'Unsere Partner', partnersTitleEn: 'Our partners',
    groupsTitle: 'Gruppen und Firmenessen', groupsTitleEn: 'Groups and company meals', groupsText: 'Schreiben Sie uns, was Sie planen. Wir melden uns mit einem Vorschlag.', groupsTextEn: 'Tell us what you are planning and we will get back to you with a suggestion.',
    contactText: 'Sie finden uns in den Archhöfen in Winterthur, im Erdgeschoss und im 1. Obergeschoss.', contactTextEn: 'You will find us at the Archhöfe in Winterthur, on the ground floor and the first floor.' };
  for (const [k, f] of Object.entries(TEXTS)) { t[k] ??= ''; if (f.en) t[k + 'En'] ??= ''; }
  return t;
}
export function textHtml(texts, key, lang, say = speak({}, lang)) {
  const v = (lang === 'en' && texts[key + 'En']) || texts[key];
  return v ? esc(v).replace(/\n/g, '<br>') : `<em class="tbc">${esc(say('tbc'))}</em>`;
}
const text = (v, max) => typeof v === 'string' ? v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max) : '';
export function cleanTexts(texts) {
  const out = {};
  for (const [k, f] of Object.entries(TEXTS)) {
    out[k] = text(texts?.[k], f.max); if (f.en) out[k + 'En'] = text(texts?.[k + 'En'], f.max);
    if (f.need && !out[k]) return `Bitte füllen Sie das Feld «${f.name}» aus.`;
  }
  if (!/^\d{4,5} \S/.test(out.city)) return 'Bitte geben Sie Postleitzahl und Ort an. Beispiel: 8400 Winterthur';
  if (out.email && !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(out.email)) return 'Bitte prüfen Sie die E-Mail-Adresse.';
  if (out.phone && (out.phone.replace(/\D/g, '').length < 7 || /[^\d\s+()/.-]/.test(out.phone))) return 'Bitte prüfen Sie die Telefonnummer.';
  for (const [k, host] of [['instagram', 'instagram.com'], ['facebook', 'facebook.com']]) if (out[k]) {
    if (!/^[a-z]+:/i.test(out[k])) out[k] = 'https://' + out[k];
    let u; try { u = new URL(out[k]); } catch { /* checked below */ }
    if (u?.protocol !== 'https:' || !(u.hostname === host || u.hostname.endsWith('.' + host))) return `Bitte geben Sie die ganze Adresse ein, zum Beispiel https://www.${host}/name`;
    out[k] = u.href;
  }
  return out;
}

// Photos: { og: [{ id, alt, altEn }], eg: [], ogHero: null or one photo, egHero, … }. buildingHero and buildingPhoneHero replace the building, shareHero the picture of shared links. src turns an id into an address. Without photos there is no section.
// edit: marks for the editor, as in all the drawing functions.
export function photosHtml(list, lang, src, edit, say = speak({}, lang)) {
  const mark = p => edit ? ` data-edit="photos.${edit}.${p}"` : '';
  if (!list.length) return edit ? `<section class="photos"><button type="button" class="ed-add"${mark('+')}>Fotos hinzufügen</button></section>` : '';
  return `<section class="photos"><h2 class="skip">${esc(say('photos'))}</h2><ul>${list.map((p, n) => `<li${mark(n)}><img src="${esc(src(p.id))}" alt="${esc((lang === 'en' && p.altEn) || p.alt)}" loading="lazy"></li>`).join('')}</ul>${edit ? `<button type="button" class="ed-add"${mark('+')}>Fotos hinzufügen</button>` : ''}</section>`;
}
export function cleanPhotos(photos) {
  const one = p => {
    if (!/^[0-9a-f-]{36}$/.test(p?.id ?? '')) return 'Ein Foto fehlt. Bitte laden Sie es noch einmal hoch.';
    const alt = text(p.alt, 200).replace(/\n/g, ' '); if (!alt) return 'Bitte beschreiben Sie jedes Foto kurz. Der Text hilft blinden Gästen und Google.';
    return { id: p.id, alt, altEn: text(p.altEn, 200).replace(/\n/g, ' ') };
  }, out = {};
  for (const k of ['og', 'eg']) {
    const list = photos?.[k] ?? [];
    if (!Array.isArray(list) || list.length > 12) return 'Pro Etage sind höchstens 12 Fotos möglich.';
    out[k] = list.map(one);
  }
  for (const k of ['og', 'eg', 'building', 'buildingPhone', 'share']) out[k + 'Hero'] = photos?.[k + 'Hero'] ? one(photos[k + 'Hero']) : null;
  const wrong = Object.values(out).flat().find(x => typeof x === 'string'); if (wrong) return wrong;
  return out;
}

// Company details and the privacy text.
export const COMPANY = { company: 'Firma', person: 'Verantwortliche Person', address: 'Adresse der Firma', uid: 'UID' };
export const firstLegal = c => ({ company: c.operator.company ?? '', person: c.operator.person ?? '', address: c.operator.address ?? '', uid: c.operator.uid ?? '', checked: false, sections: [
  { title: 'Reservationen', titleEn: 'Reservations', text: 'Wenn Sie reservieren, bearbeiten wir Etage, Datum, Zeit, Personenzahl, Name, E-Mail, Telefon und Ihre Wünsche. Wir brauchen diese Angaben, um den Tisch für Sie bereitzuhalten.', textEn: 'When you reserve, we process the floor, date, time, number of guests, name, email, phone and your requests. We need these details to keep the table for you.' },
  { title: 'Gruppenanfragen', titleEn: 'Group requests', text: 'Wenn Sie uns eine Gruppenanfrage schicken, bearbeiten wir Datum, Zeit, Personenzahl, Etage, Name, Firma, E-Mail, Telefon und Ihre Nachricht. Wir brauchen diese Angaben, um Ihnen zu antworten.', textEn: 'When you send a group request, we process the date, time, number of guests, floor, name, company, email, phone and your message. We need these details to answer you.' },
  { title: 'Newsletter', titleEn: 'Newsletter', text: 'Wenn Sie den Newsletter abonnieren, speichern wir Ihre E-Mail-Adresse, die Sprache und den Zeitpunkt Ihrer Anmeldung und Bestätigung. Wir verwenden die Adresse nur für den Newsletter. Ein kleines Bild und die Links im Newsletter zeigen uns, ob Sie ihn öffnen und welche Links Sie anklicken. So sehen wir, was unsere Gäste interessiert. Wenn Sie sich abmelden, löschen wir Ihre Adresse. Wir behalten nur eine Prüfsumme davon, damit wir Ihnen nicht aus Versehen wieder schreiben.', textEn: 'When you sign up for the newsletter, we store your email address, the language and the time of your sign-up and confirmation. We only use the address for the newsletter. A small picture and the links in the newsletter show us whether you open it and which links you click, so we can see what interests our guests. When you unsubscribe, we delete your address. We only keep a checksum of it, so that we do not write to you again by mistake.' },
  { title: 'Hosting-Anbieter und Aufbewahrungsdauer', titleEn: 'Hosting provider and storage period', text: '', textEn: '' },
] });
export function cleanLegal(l) {
  const out = { checked: l?.checked === true };
  for (const k in COMPANY) out[k] = text(l?.[k], 300);
  if (out.uid && !/^CHE[- ]?\d{3}\.?\d{3}\.?\d{3}( (MWST|TVA|IVA))?$/i.test(out.uid)) return 'Bitte prüfen Sie die UID. Beispiel: CHE-123.456.789';
  if (!Array.isArray(l?.sections) || l.sections.length > 30) return 'Es sind höchstens 30 Abschnitte möglich.';
  out.sections = l.sections.map(s => ({ title: text(s?.title, 120), titleEn: text(s?.titleEn, 120), text: text(s?.text, 5000), textEn: text(s?.textEn, 5000) }));
  if (out.sections.some(s => !s.title)) return 'Bitte geben Sie jedem Abschnitt einen Titel.';
  if (out.checked && out.sections.some(s => !s.text)) return 'Ein Abschnitt im Datenschutz hat noch keinen Text.';
  return out;
}
// Title and description for Google, per page. Empty ones are written by the site itself.
export const GOOGLE = ['home', 'og', 'eg', 'mittagsbuffet', 'events', 'gruppen', 'reservieren', 'kontakt', 'reservation', 'impressum', 'datenschutz', '404'];
export function cleanGoogle(g) {
  const out = {};
  for (const k of GOOGLE) out[k] = Object.fromEntries([['title', 90], ['titleEn', 90], ['text', 300], ['textEn', 300]].map(([f, max]) => [f, text(g?.[k]?.[f], max).replace(/\n/g, ' ')]));
  return out;
}
