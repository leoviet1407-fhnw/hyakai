// Opening hours and partners: how they look, and the checks for what the team saves.
// Hours: { og: { mo: [['11:30','14:00'], …], …, so: [] }, eg: …, closed: ['2027-12-24'], special: [{ day, og: [[…]], eg: [] }] }. A floor without any times is not confirmed yet.
import { DAYS, isDay, toMin, starts } from './booking-core.js';
import { esc } from './menu.js';
import { speak } from './words.js';
const WEEK = [...DAYS.slice(1), DAYS[0]];
const NAMES = { de: ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'], en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] };
export const known = week => !!week && WEEK.some(d => week[d]?.length);
// What applies until the team saves its own hours: the confirmed ones from booking.json, or nothing.
export const firstHours = cfg => ({ og: cfg.placeholder && !cfg.hoursConfirmed ? {} : cfg.floors.og.hours, eg: cfg.placeholder && !cfg.hoursConfirmed ? {} : cfg.floors.eg.hours, closed: cfg.closedDays, special: [] });
// Does a booking no longer fit the hours?
export const outside = (cfg, r) => !starts({ ...cfg, lastStartBeforeClose: 0 }, r.floor, r.day).some(s => s.start === r.start);

const niceDate = (d, lang) => new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'de-CH', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'));
// kind 'today': one short line for the top of a floor page, leading to all hours. kind 'week': all days, equal neighbours together.
export function hoursHtml(h, floor, kind, lang, { today, from, contact, say = speak({}, lang) }) {
  const w = (k, vars) => esc(say(k, vars)), week = h[floor], title = w('openingHours');
  if (!known(week)) return `${title}: <em class="tbc">${w('tbc')}</em>`;
  const times = day => day?.length ? day.map(([a, b]) => `${esc(a)} ${w('to')} ${esc(b)}`).join(', ') : w('closed');
  const other = h.special ?? [];
  if (kind === 'today') {
    const text = today < from ? w('openFrom', { datum: niceDate(from, lang) })
      : say('today', { zeiten: times(h.closed.includes(today) ? [] : other.find(s => s.day === today)?.[floor] ?? week[DAYS[new Date(today + 'T00:00:00Z').getUTCDay()]]) });
    return `<a href="${contact}" title="${w('allHours')}">${text}</a>`;
  }
  const rows = [];
  WEEK.forEach((d, n) => { const t = times(week[d]), last = rows.at(-1); if (last?.t === t) last.to = n; else rows.push({ from: n, to: n, t }); });
  const N = NAMES[lang === 'en' ? 'en' : 'de'], shut = [], changed = other.filter(s => s.day >= today && !h.closed.includes(s.day));
  // Closed days in a row, such as holidays, are written as one period.
  for (const d of h.closed.filter(d => d >= today).sort()) { const l = shut.at(-1); if (l && Date.parse(d) - Date.parse(l[1]) === 864e5) l[1] = d; else shut.push([d, d]); }
  return `<ul class="week" aria-label="${title}">${rows.map(r => `<li><span>${N[r.from]}${r.to > r.from ? ` ${w(r.to === r.from + 1 ? 'and' : 'to')} ${N[r.to]}` : ''}</span><span>${r.t}</span></li>`).join('')}</ul>${shut.length ? `<p>${w('closedOn', { daten: shut.map(([a, b]) => niceDate(a, lang) + (b > a ? ` ${say('to')} ${niceDate(b, lang)}` : '')).join(', ') })}</p>` : ''}${changed.map(s => `<p>${niceDate(s.day, lang)}: ${times(s[floor])}</p>`).join('')}`;
}
// Hours for search engines: the time in which at least one floor is open.
export function openingSpec(h) {
  return WEEK.flatMap((d, n) => {
    const spans = [];
    for (const [a, b] of ['og', 'eg'].flatMap(k => h[k]?.[d] ?? []).map(([a, b]) => [toMin(a), closing(a, b)]).sort((x, y) => x[0] - y[0])) {
      const last = spans.at(-1); if (last && a <= last[1]) last[1] = Math.max(last[1], b); else spans.push([a, b]);
    }
    const t = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    return spans.map(([a, b]) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: NAMES.en[n], opens: t(a), closes: t(b) }));
  });
}
const closing = (a, b) => toMin(b) <= toMin(a) ? toMin(b) + 1440 : toMin(b);
// Checks the hours sent by the team page. Returns them cleaned, or a text that says what is wrong.
export function cleanHours(h) {
  const out = { og: {}, eg: {} };
  // Up to two times on one day; returns them sorted, or what is wrong.
  const day = (list, name) => {
    const spans = [];
    if (list !== undefined && !Array.isArray(list)) return `Bitte prüfen Sie die Zeiten am ${name}.`;
    for (const span of list ?? []) {
      const [a, b] = Array.isArray(span) ? span : [];
      if (!a && !b) continue;
      if (![a, b].every(t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t ?? ''))) return `Am ${name} fehlt eine Zeit. Bitte geben Sie Beginn und Ende an.`;
      if (toMin(a) % 15 || toMin(b) % 15) return `Bitte verwenden Sie am ${name} Viertelstunden, zum Beispiel 11:30 oder 11:45.`;
      if (a === b || closing(a, b) > 1440 + 300) return `Am ${name} liegt das Ende vor dem Beginn.`;
      spans.push([a, b]);
    }
    spans.sort((x, y) => toMin(x[0]) - toMin(y[0]));
    if (spans.length > 2) return `Am ${name} sind höchstens zwei Zeiten möglich.`;
    if (spans[1] && closing(...spans[0]) >= toMin(spans[1][0])) return `Am ${name} überschneiden sich die Zeiten.`;
    return spans;
  };
  for (const k of ['og', 'eg']) for (const [n, d] of WEEK.entries()) {
    out[k][d] = day(h?.[k]?.[d], NAMES.de[n]); if (typeof out[k][d] === 'string') return out[k][d];
  }
  if (!Array.isArray(h?.closed ?? []) || (h?.closed?.length ?? 0) > 100) return 'Es sind höchstens 100 geschlossene Tage möglich.';
  const closed = (h?.closed ?? []).filter(Boolean);
  if (!closed.every(isDay)) return 'Bitte prüfen Sie die geschlossenen Tage.';
  if (!Array.isArray(h?.special ?? []) || (h?.special?.length ?? 0) > 100) return 'Es sind höchstens 100 Tage mit anderen Zeiten möglich.';
  const special = [];
  for (const s of h?.special ?? []) {
    if (!isDay(s?.day)) return 'Bitte wählen Sie bei jedem Tag mit anderen Zeiten ein Datum.';
    if (special.some(x => x.day === s.day)) return `Der ${niceDate(s.day)} steht zweimal bei den Tagen mit anderen Zeiten.`;
    const one = { day: s.day, og: day(s.og, niceDate(s.day)), eg: day(s.eg, niceDate(s.day)) }, wrong = [one.og, one.eg].find(x => typeof x === 'string'); if (wrong) return wrong;
    special.push(one);
  }
  return { ...out, closed: [...new Set(closed)].sort(), special: special.sort((a, b) => a.day.localeCompare(b.day)) };
}

// Partners. Without any there is no section; blanks are empty sample entries, only for the preview.
export function partnersHtml(partners, lang, { blanks = 0, title, edit, say = speak({}, lang) } = {}) {
  const T = (de, en) => lang === 'en' ? en : de, mark = n => edit ? ` data-edit="partners.${n}"` : '';
  const items = partners.map((p, n) => `<li${mark(n)}><h3>${esc(p.name)}</h3>${p.text ? `<p>${esc((lang === 'en' && p.textEn) || p.text)}</p>` : ''}${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(say('toWebsite'))}<span class="skip"> ${esc(p.name)}</span></a>` : ''}</li>`);
  for (let n = 0; n < blanks; n++) items.push(`<li${mark('+')}><h3>${T('Name des Partners', 'Name of the partner')}</h3><p><em class="tbc">${T('folgt', 'to follow')}</em></p></li>`);
  return items.length || edit ? `<section class="partners"><div class="in"><h2>${title ?? T('Unsere Partner', 'Our partners')}</h2><ul>${items.join('')}</ul>${edit ? `<button type="button" class="ed-add"${mark('+')}>Partner hinzufügen</button>` : ''}</div></section>` : '';
}
export function cleanPartners(list) {
  const text = (v, max) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '';
  if (!Array.isArray(list) || list.length > 40) return 'Es sind höchstens 40 Partner möglich.';
  const out = [];
  for (const p of list) {
    const name = text(p?.name, 120); if (!name) return 'Bitte geben Sie jedem Partner einen Namen.';
    let url = text(p.url, 300);
    if (url) { if (!/^[a-z]+:/i.test(url)) url = 'https://' + url; try { const u = new URL(url); if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) throw 0; url = u.href; } catch { return `Bitte prüfen Sie die Webadresse von «${name}».`; } }
    out.push({ name, text: text(p.text, 300), textEn: text(p.textEn, 300), url });
  }
  return out;
}
