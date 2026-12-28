// What differs between the website and the draft, in words the team understands: "Beispiel: 18.50 wird 19.50".
// Each change: { part, path, what, was, now }. path is the place in the editor, in the form of data-edit.
import { same } from './content.js';
import { TEXTS, COMPANY } from './texts.js';
import { WORDS } from './words.js';
import { RULES } from './rules.js';
import { eventId } from './events.js';
const WEEK = [['mo', 'Montag'], ['di', 'Dienstag'], ['mi', 'Mittwoch'], ['do', 'Donnerstag'], ['fr', 'Freitag'], ['sa', 'Samstag'], ['so', 'Sonntag']];
export const spansText = list => list?.length ? list.map(([a, b]) => `${a} bis ${b}`).join(' und ') : 'geschlossen';
export const dayText = d => new Intl.DateTimeFormat('de-CH', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'));
const DISH = { name: 'Name', price: 'Preis', text: 'Beschreibung', info: 'Allergene und Herkunft', off: 'Sichtbar' }, EVENT = { title: 'Name', date: 'Datum', time: 'Beginn', end: 'Ende', floor: 'Etage', price: 'Preis', text: 'Beschreibung', book: 'Knopf zum Reservieren', photo: 'Foto' }, PARTNER = { name: 'Name', text: 'Text', url: 'Website' };

export function changes(live, now) {
  const out = [], name = k => now.texts[k + 'Name'], add = (part, path, what, was, is) => out.push({ part, path, what, was, now: is });
  const show = v => v === '' || v == null ? 'leer' : String(v);
  // Fields of one entry, German and English.
  const fields = (part, path, title, a, b, names, value = (k, v) => show(v)) => {
    for (const [k, label] of Object.entries(names)) for (const [key, text] of [[k, label], [k + 'En', label + ' auf Englisch']])
      if (!same(a[key] || '', b[key] || '')) add(part, path, `${title}: ${text}`, value(k, a[key]), value(k, b[key]));
  };
  // Lists. Entries belong together when the key is the same, or else when the same number is left over on both sides.
  // id: entries with an address of their own belong together only by that, and their order comes from the date.
  const list = (part, was, is, key, path, kind, names, value, id) => {
    const left = was.map((x, n) => [x, n]), pairs = [], fresh = [];
    is.forEach((x, n) => { let i = left.findIndex(([y]) => same(x, y)); if (i < 0) i = left.findIndex(([y]) => id ? id(y) === id(x) : y[key] === x[key]); if (i < 0) fresh.push([x, n]); else pairs.push([...left.splice(i, 1)[0], x, n]); });
    // Renamed: the same place in the list, or the only ones left on both sides.
    if (!id) for (const f of [...fresh]) { const i = left.findIndex(l => l[1] === f[1]); if (i >= 0) pairs.push([...left.splice(i, 1)[0], ...fresh.splice(fresh.indexOf(f), 1)[0]]); }
    if (!id && left.length === fresh.length) while (fresh.length) pairs.push([...left.shift(), ...fresh.shift()]);
    for (const [y, , x, n] of pairs) fields(part, `${path}${n}`, y[key] || x[key], y, x, names, value);
    for (const [x, n] of fresh) add(part, `${path}${n}`, `${kind} neu`, null, x[key] + (x.price ? `, ${id ? '' : 'CHF '}${x.price}` : ''));
    for (const [y] of left) add(part, path.replace(/\.$/, ''), `${kind} gelöscht`, y[key], null);
    const order = pairs.sort((a, b) => a[1] - b[1]).map(p => p[3]); if (!id && order.some((n, i) => i && n < order[i - 1])) add(part, path.replace(/\.$/, ''), `${kind}: Reihenfolge`, null, 'neu geordnet');
  };
  for (const part of ['og', 'eg', 'buffet']) if (!same(live[part], now[part])) {
    const dish = (k, v) => k === 'off' ? (v ? 'ausgeblendet' : 'sichtbar') : k === 'price' && v ? 'CHF ' + v : show(v), from = out.length;
    const flat = m => m.flatMap(s => s.items), whole = live[part].length === now[part].length && live[part].every((s, n) => s.title === now[part][n].title || !now[part].some(x => x.title === s.title));
    if (whole) live[part].forEach((s, n) => { const x = now[part][n]; fields(part, `${part}.${n}`, `Abschnitt ${s.title}`, s, x, { title: 'Titel' }); list(part, s.items, x.items, 'name', `${part}.${n}.`, 'Gericht', DISH, dish); });
    else { list(part, live[part], now[part], 'title', part + '.', 'Abschnitt', { title: 'Titel' }); if (flat(live[part]).length !== flat(now[part]).length || !same(flat(live[part]), flat(now[part]))) list(part, flat(live[part]), flat(now[part]), 'name', part + '.', 'Gericht', DISH, dish); for (const c of out.slice(from)) c.path = part; }
  }
  // A photo counts by its picture, not by the description that follows the event's name.
  const pictures = (l, old = []) => l.map(e => { const p = old.find(o => eventId(o) === eventId(e))?.photo; return { ...e, photo: e.photo && (p && p.id !== e.photo.id ? 'ein anderes eigenes Foto' : 'eigenes Foto') }; });
  if (!same(live.events, now.events)) list('events', pictures(live.events), pictures(now.events, live.events), 'title', 'events.', 'Event', EVENT, (k, v) => k === 'floor' ? (v ? name(v) : 'beide Etagen') : k === 'date' && v ? dayText(v) : k === 'photo' ? v || 'Bild der Etage' : k === 'book' ? (v ? 'ausgeblendet' : 'sichtbar') : show(v), eventId);
  if (!same(live.partners, now.partners)) list('partners', live.partners, now.partners, 'name', 'partners.', 'Partner', PARTNER);
  for (const [k, f] of Object.entries(TEXTS)) for (const [key, more] of [[k, ''], [k + 'En', ' auf Englisch']]) if ((live.texts[key] ?? '') !== (now.texts[key] ?? '')) add('texts', 'texts.' + k, f.name + more, show(live.texts[key]), show(now.texts[key]));
  for (const [k, w] of Object.entries(WORDS)) for (const [key, first, more] of [[k, w.de, ''], [k + 'En', w.en, ' auf Englisch']]) { const a = live.words[key] || first, b = now.words[key] || first; if (a !== b) add('words', 'words.' + k, (w.name ?? 'Beschriftung') + more, a, b); }
  if (!same(live.hours, now.hours)) {
    for (const k of ['og', 'eg']) for (const [d, day] of WEEK) { const a = live.hours[k]?.[d] ?? [], b = now.hours[k]?.[d] ?? []; if (!same(a, b)) add('hours', 'hours.' + k, `${name(k)}, ${day}`, spansText(a), spansText(b)); }
    const days = h => { const m = new Map((h.special ?? []).map(s => [s.day, `${name('og')} ${spansText(s.og)}, ${name('eg')} ${spansText(s.eg)}`])); for (const d of h.closed ?? []) m.set(d, 'ganz geschlossen'); return m; };
    const a = days(live.hours), b = days(now.hours);
    // Days in a row with the same change, such as holidays, are one line.
    const runs = []; for (const d of [...new Set([...a.keys(), ...b.keys()])].sort()) { const was = a.get(d) ?? 'normale Zeiten', is = b.get(d) ?? 'normale Zeiten', l = runs.at(-1); if (was === is) continue; if (l && l.was === was && l.is === is && Date.parse(d) - Date.parse(l.to) === 864e5) l.to = d; else runs.push({ from: d, to: d, was, is }); }
    for (const r of runs) add('hours', 'hours.' + r.from, dayText(r.from) + (r.to > r.from ? ` bis ${dayText(r.to)}` : ''), r.was, r.is);
  }
  if (!same(live.rules, now.rules)) {
    for (const [k, [, , , label]] of Object.entries(RULES)) if (live.rules[k] !== now.rules[k]) { const text = v => v === 0 && k.endsWith('Seats') ? 'keine Grenze' : v === 0 && k === 'cancelHours' ? 'jederzeit' : show(v); add('rules', 'rules', label, text(live.rules[k]), text(now.rules[k])); }
    if (live.rules.from !== now.rules.from) add('rules', 'rules', 'Erster Tag für Reservationen', dayText(live.rules.from), dayText(now.rules.from));
  }
  if (!same(live.photos, now.photos)) {
    const HERO = { og: `Grosses Bild ${name('og')}`, eg: `Grosses Bild ${name('eg')}`, building: 'Gebäude am Computer', buildingPhone: 'Gebäude auf dem Handy', share: 'Bild für geteilte Links' };
    for (const k of ['og', 'eg']) if (!same(live.photos[k], now.photos[k])) { const n = l => l.length === 1 ? '1 Foto' : `${l.length} Fotos`; add('photos', 'photos.' + k, `Fotos ${name(k)}`, n(live.photos[k]), live.photos[k].length === now.photos[k].length ? `${n(now.photos[k])}, geändert` : n(now.photos[k])); }
    for (const [k, title] of Object.entries(HERO)) if (!same(live.photos[k + 'Hero'] ?? null, now.photos[k + 'Hero'] ?? null)) add('photos', `photos.${k}.hero`, title, live.photos[k + 'Hero'] ? 'eigenes Bild' : 'ursprüngliches Bild', now.photos[k + 'Hero'] ? 'neues eigenes Bild' : 'ursprüngliches Bild');
  }
  if (!same(live.legal, now.legal)) {
    fields('legal', 'legal.company', 'Firma', live.legal, now.legal, COMPANY);
    if (live.legal.checked !== now.legal.checked) add('legal', 'legal.checked', 'Datenschutz', live.legal.checked ? 'geprüft' : 'Entwurf', now.legal.checked ? 'geprüft' : 'Entwurf');
    list('legal', live.legal.sections, now.legal.sections, 'title', 'legal.s.', 'Abschnitt im Datenschutz', { title: 'Titel', text: 'Text' });
  }
  for (const k of new Set([...Object.keys(live.google), ...Object.keys(now.google)])) fields('google', 'google.' + k, `Google-Text ${now.texts[k + 'Name'] ?? k}`, live.google[k] ?? {}, now.google[k] ?? {}, { title: 'Titel', text: 'Beschreibung' });
  return out;
}
