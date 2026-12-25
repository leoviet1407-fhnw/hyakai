// Page texts, contact details and photos that the team can change.
import { esc } from './menu.js';
// Longest length, whether it may be empty, and whether there is an English version. Empty ones show "folgt".
export const TEXTS = {
  phone: { max: 40, name: 'Telefon' }, email: { max: 200, name: 'E-Mail' },
  introTitle: { max: 80, need: true, en: true, name: 'Titel auf der Startseite' }, introText: { max: 600, need: true, en: true, name: 'Text auf der Startseite' },
  ogAbout: { max: 600, need: true, en: true, name: 'Text für die obere Etage' }, egAbout: { max: 600, need: true, en: true, name: 'Text für die untere Etage' },
  buffetDays: { max: 80, need: true, en: true, name: 'Tage des Buffets' }, buffetHours: { max: 80, need: true, en: true, name: 'Zeit des Buffets' },
  buffetPrice: { max: 80, en: true, name: 'Preis des Buffets' }, buffetReserve: { max: 300, en: true, name: 'Reservation fürs Buffet' },
  origin: { max: 600, en: true, name: 'Herkunft' }, allergens: { max: 600, en: true, name: 'Allergene' },
};
// What the site shows until the team saves its own texts.
export function firstTexts(c) {
  const { og, eg } = c.floors, b = og.buffet;
  const t = { phone: c.phone, email: c.email, introTitle: 'Zwei Etagen, zwei Küchen', introTitleEn: 'Two floors, two kitchens',
    introText: `Restaurant in den Archhöfen Winterthur: oben thailändische und vietnamesische Küche, unten internationale Tapas und Streetfood in ungezwungener Atmosphäre. Ab ${c.opening}.`,
    introTextEn: `Restaurant at the Archhöfe in Winterthur: Thai and Vietnamese cooking upstairs, casual international tapas and street food downstairs. From ${c.openingEn}.`,
    ogAbout: og.about, ogAboutEn: og.aboutEn, egAbout: eg.about, egAboutEn: eg.aboutEn,
    buffetDays: b.days, buffetDaysEn: b.daysEn, buffetHours: b.hours, buffetHoursEn: b.hoursEn, buffetPrice: b.price, buffetReserve: b.reserve, origin: c.originNote, allergens: c.allergenNote };
  return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v ?? '']));
}
export function textHtml(texts, key, lang) {
  const v = (lang === 'en' && texts[key + 'En']) || texts[key];
  return v ? esc(v).replace(/\n/g, '<br>') : `<em class="tbc">${lang === 'en' ? 'to follow' : 'folgt'}</em>`;
}
export function cleanTexts(texts) {
  const text = (v, max) => typeof v === 'string' ? v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max) : '';
  const out = {};
  for (const [k, f] of Object.entries(TEXTS)) {
    out[k] = text(texts?.[k], f.max); if (f.en) out[k + 'En'] = text(texts?.[k + 'En'], f.max);
    if (f.need && !out[k]) return `Bitte füllen Sie das Feld «${f.name}» aus.`;
  }
  if (out.email && !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(out.email)) return 'Bitte prüfen Sie die E-Mail-Adresse.';
  if (out.phone && (out.phone.replace(/\D/g, '').length < 7 || /[^\d\s+()/.-]/.test(out.phone))) return 'Bitte prüfen Sie die Telefonnummer.';
  return out;
}

// Photos: { og: [{ id, alt, altEn }], eg: [] }. src turns an id into an address. Without photos there is no section.
export function photosHtml(list, lang, src) {
  return list.length ? `<section class="photos"><h2 class="skip">${lang === 'en' ? 'Photos' : 'Fotos'}</h2><ul>${list.map(p => `<li><img src="${esc(src(p.id))}" alt="${esc((lang === 'en' && p.altEn) || p.alt)}" loading="lazy"></li>`).join('')}</ul></section>` : '';
}
export function cleanPhotos(photos) {
  const text = v => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 200) : '', out = {};
  for (const k of ['og', 'eg']) {
    const list = photos?.[k] ?? [];
    if (!Array.isArray(list) || list.length > 12) return 'Pro Etage sind höchstens 12 Fotos möglich.';
    out[k] = [];
    for (const p of list) {
      if (!/^[0-9a-f-]{36}$/.test(p?.id ?? '')) return 'Ein Foto fehlt. Bitte laden Sie es noch einmal hoch.';
      const alt = text(p.alt); if (!alt) return 'Bitte beschreiben Sie jedes Foto kurz. Der Text hilft blinden Gästen und Google.';
      out[k].push({ id: p.id, alt, altEn: text(p.altEn) });
    }
  }
  return out;
}
