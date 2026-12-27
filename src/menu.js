// Turns a menu into HTML. Used by the build, by the server for menus saved by the team, and by the preview.
import { isDay } from './booking-core.js';
import { speak } from './words.js';
export const esc = s => String(s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
export function menuHtml(menu, lang, edit, say = speak({}, lang)) {
  const mark = p => edit ? ` data-edit="${edit}.${p}"` : '';
  const en = lang === 'en', pick = (o, key) => (en && o[key + 'En']) || o[key];
  const blank = { name: say('dishName'), text: say('dishText') };
  const item = (i, p) => `<li${mark(p)}><b>${esc(pick(i, 'name'))}</b><i>${esc(say('chf', { preis: i.price || '–' }))}</i>${pick(i, 'text') ? `<span>${esc(pick(i, 'text'))}</span>` : ''}${i.info ? `<small>${esc(pick(i, 'info'))}</small>` : ''}</li>`;
  // Hidden dishes (off) are left out; a section with nothing else to show disappears too.
  const shown = s => s.items.map((i, k) => [i, k]).filter(([i]) => !i.off);
  return menu.map((s, n) => s.items.length && !shown(s).length ? '' : `<div><h2${mark(n)}>${esc(pick(s, 'title'))}</h2>${s.items.length ? '' : `<p${edit ? ' data-edit="words.menuSoon"' : ''}>${esc(say('menuSoon'))}</p>`}<ul>${(s.items.length ? shown(s) : [blank, blank, blank].map(i => [i, '+'])).map(([i, k]) => item(i, `${n}.${k}`)).join('')}</ul>${edit ? `<button type="button" class="ed-add"${mark(n + '.+')}>Gericht hinzufügen</button>` : ''}</div>`).join('') + (edit ? `<div><button type="button" class="ed-add"${mark('+')}>Abschnitt hinzufügen</button></div>` : '');
}
// Checks a menu sent by the team page. Returns the cleaned menu, or a text that says what is wrong.
export function cleanMenu(menu) {
  const text = (v, max) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '';
  if (!Array.isArray(menu) || !menu.length || menu.length > 20) return 'Die Karte braucht 1 bis 20 Abschnitte.';
  const out = [];
  for (const s of menu) {
    const title = text(s?.title, 80); if (!title) return 'Bitte geben Sie jedem Abschnitt einen Titel.';
    if (!Array.isArray(s.items) || s.items.length > 150) return `«${title}» hat zu viele Gerichte.`;
    const items = [];
    for (const i of s.items) {
      const name = text(i?.name, 120); if (!name) return `In «${title}» fehlt bei einem Gericht der Name.`;
      const price = text(i.price, 12).replace(',', '.');
      if (price && !/^\d{1,4}(\.\d{1,2})?$/.test(price)) return `Bitte prüfen Sie den Preis von «${name}». Beispiel: 18.50`;
      items.push({ name, nameEn: text(i.nameEn, 120), price: price ? Number(price).toFixed(2) : null, text: text(i.text, 300), textEn: text(i.textEn, 300), info: text(i.info, 200), infoEn: text(i.infoEn, 200), ...(i.off === true && { off: true }) });
    }
    out.push({ title, titleEn: text(s.titleEn, 80), items });
  }
  return out;
}
// The buffet as a counter: one covered dish per place, all in one row. src/buffet.js lifts the lids.
const BLANK_DISHES = 28; // Hyakai plans 28 to 30. Shown as "folgt" until the team enters the real ones.
const POTS = [ // [dish, lid] drawn on a 150 x 120 field; the lid closes at y = 74
  ['<path d="M27 74h96v26q0 14-14 14H41q-14 0-14-14z" fill="#2a2422"/><path d="M27 74h96v6H27z" fill="#d4a154"/><path d="M27 84H14v12h13M123 84h13v12h-13" fill="none" stroke="#d4a154" stroke-width="5"/>', '<path d="M27 74q4-34 48-34t48 34z" fill="#3a3230"/><path d="M39 66q6-18 30-20" fill="none" stroke="#6d5f58" stroke-width="3" stroke-linecap="round"/><circle cx="75" cy="35" r="7" fill="#d4a154"/>'],
  ['<path d="M18 74h114v10q0 6-6 6H24q-6 0-6-6z" fill="#d4a154"/><path d="M26 90h98v8H26z" fill="#a87a35"/><path d="M34 98v16M116 98v16" stroke="#d4a154" stroke-width="5"/><path d="M66 114v-6h18v6z" fill="#c51620"/>', '<path d="M22 74q0-42 53-42t53 42z" fill="#c9963f"/><path d="M36 64q6-20 32-24" fill="none" stroke="#f0d199" stroke-width="3" stroke-linecap="round"/><path d="M62 30h26v5H62z" fill="#f8f5eb"/>'],
  ['<path d="M25 74h100v18H25z" fill="#c9a26a"/><path d="M25 95h100v19H25z" fill="#b98f55"/><path d="M25 78h100M25 99h100" stroke="#7d5a2c" stroke-width="3"/>', '<path d="M25 74V62q0-8 10-9l40-5 40 5q10 1 10 9v12z" fill="#d9b680"/><path d="M29 64h92M36 56h78" stroke="#8d6836" stroke-width="2.5"/><path d="M66 48q9-14 18 0" fill="none" stroke="#7d5a2c" stroke-width="4"/>'],
  ['<path d="M24 74h102q-4 34-34 36H58Q28 108 24 74z" fill="#c51620"/><path d="M56 108h38v6H56z" fill="#8f0f17"/><path d="M29 84h92" stroke="#d4a154" stroke-width="3"/>', '<path d="M24 74q8-30 51-30t51 30z" fill="#a8111a"/><path d="M38 66q8-13 26-15" fill="none" stroke="#e0565d" stroke-width="3" stroke-linecap="round"/><path d="M62 44v-8h26v8z" fill="#d4a154"/>'],
];
export function buffetHtml(menu, lang, edit, say = speak({}, lang)) {
  const w = (k, vars) => esc(say(k, vars)), pick = (o, key) => (lang === 'en' && o[key + 'En']) || o[key] || '';
  const real = menu.flatMap((s, n) => s.items.flatMap((i, k) => i.off ? [] : ({ at: `${n}.${k}`, name: pick(i, 'name'), text: pick(i, 'text'), info: pick(i, 'info') })));
  const all = real.length ? real : Array.from({ length: BLANK_DISHES }, (_, n) => ({ at: '0.+', name: say('dishBlank', { nummer: n + 1 }), text: say('dishSoon'), info: '' }));
  const pot = (d, n) => `<li${edit ? ` data-edit="buffet.${d.at}"` : ''}><button type="button" class="pot" aria-pressed="${!n}" data-text="${esc(d.text)}" data-info="${esc(d.info)}"><svg viewBox="0 0 150 120" aria-hidden="true"><path class="warm" d="M57 66q-9-12 0-23t0-23M75 66q-9-12 0-23t0-23M93 66q-9-12 0-23t0-23"/>${POTS[n % POTS.length][0]}<g class="lid">${POTS[n % POTS.length][1]}</g></svg><b>${esc(d.name)}</b></button></li>`;
  return `<ol class="dishes" aria-label="${w('dishes')}">${all.map(pot).join('')}</ol>
<div class="served"><div class="in"><button type="button" data-dish="-1" aria-label="${w('dishBefore')}">←</button><div class="card" aria-live="polite"${edit ? ` data-edit="buffet.${all[0].at}"` : ''}><small${edit ? ' data-edit="words.dishCount"' : ''}>${w('dishCount', { nummer: '#', anzahl: all.length }).replace('#', '<span>1</span>')}</small><h3>${esc(all[0].name)}</h3><p>${esc(all[0].text)}</p><p class="info">${esc(all[0].info)}</p></div><button type="button" data-dish="1" aria-label="${w('dishNext')}">→</button></div>${edit ? '<div class="in"><button type="button" class="ed-add" data-edit="buffet.0.+">Gericht hinzufügen</button><button type="button" class="ed-add" data-edit="buffet">Alle Gerichte</button></div>' : ''}</div>`;
}
// Upcoming events, soonest first. Past days are left out; with nothing to show there is no section at all.
// blanks: empty sample rows, only for the preview until the first real event is saved.
export function eventsHtml(events, lang, today, { floors, blanks = 0, title, edit, say = speak({}, lang) }) {
  const T = (de, english) => lang === 'en' ? english : de, pick = (o, key) => (lang === 'en' && o[key + 'En']) || o[key];
  const part = (day, o) => new Intl.DateTimeFormat(T('de-CH', 'en-GB'), { timeZone: 'UTC', ...o }).format(new Date(day + 'T00:00:00Z'));
  const clock = t => say('clock', { zeit: T(t.replace(/^0/, '').replace(':00', ''), t) });
  const row = (when, title, facts, text, n = '+') => `<li${edit ? ` data-edit="events.${n}"` : ''}>${when}<div><h3>${title}</h3>${text ? `<p>${text}</p>` : ''}</div><p class="where">${facts.filter(Boolean).join('<br>')}</p></li>`;
  const tbc = `<em class="tbc">${T('folgt', 'to follow')}</em>`;
  const next = events.map((e, n) => ({ ...e, n })).filter(e => e.date >= today).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  const rows = next.map(e => row(`<time datetime="${esc(e.date)}"><b>${part(e.date, { day: 'numeric' }).replace(/\D/g, '')}</b>${part(e.date, { month: 'long', year: 'numeric' })}</time>`,
    esc(pick(e, 'title')), [part(e.date, { weekday: 'long' }), e.time && clock(esc(e.time)), esc(floors[e.floor] ?? '')], esc(pick(e, 'text') || ''), e.n));
  for (let n = 0; n < blanks; n++) rows.push(row(`<time><b>–</b>${T('Datum', 'Date')}: ${tbc}</time>`, T('Name des Events', 'Name of the event'), [`${T('Zeit und Etage', 'Time and floor')}: ${tbc}`], T('Kurze Beschreibung', 'Short description')));
  return rows.length || edit ? `<section class="events"><div class="in"><h2>${title ?? T('Nächste Events', 'Upcoming events')}</h2><ul>${rows.join('')}</ul>${edit ? '<button type="button" class="ed-add" data-edit="events.+">Event hinzufügen</button>' : ''}</div></section>` : '';
}
// Checks the events sent by the team page, like cleanMenu.
export function cleanEvents(events) {
  const text = (v, max) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '';
  if (!Array.isArray(events) || events.length > 100) return 'Es sind höchstens 100 Events möglich.';
  const out = [];
  for (const e of events) {
    const title = text(e?.title, 120); if (!title) return 'Bitte geben Sie jedem Event einen Namen.';
    if (!isDay(e.date)) return `Bitte wählen Sie ein Datum für «${title}».`;
    const time = text(e.time, 5); if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return `Bitte prüfen Sie die Zeit von «${title}».`;
    out.push({ title, titleEn: text(e.titleEn, 120), date: e.date, time, floor: ['og', 'eg'].includes(e.floor) ? e.floor : '', text: text(e.text, 400), textEn: text(e.textEn, 400) });
  }
  return out.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}
