// The team's reservation page in one file, for reviewing: node scripts/desk-preview.mjs → desk-preview.html
// The real page and rules with made-up guests, seats and hours in memory. Nothing is sent or kept.
import { readFileSync, writeFileSync } from 'node:fs';
import { bundle } from './bundle.mjs';
import { deskView } from '../src/desk-page.js';
const src = f => readFileSync('src/' + f, 'utf8'), font = s => s.replace(/url\((\w+\.woff2)\)/g, (_, f) => `url(data:font/woff2;base64,${readFileSync('public/' + f).toString('base64')})`);
const c = JSON.parse(readFileSync('content/site.json')), b = JSON.parse(readFileSync('content/booking.json'));
const sample = `
const base = ${JSON.stringify({ c, b })}, D = '2027-02-05', t0 = Date.now(), first = M['content'].firstContent(base.c, base.b);
const week = z => ({ mo: z, di: z, mi: z, do: z, fr: z, sa: z, so: [] });
const saved = { rules: { version: 1, menu: { ...first.rules, ogSeats: 60, egSeats: 40 } }, hours: { version: 1, menu: { og: week([['17:00', '23:00']]), eg: week([['17:00', '23:00']]), closed: [], special: [] } } };
const list = []; let n = 0; const add = (floor, day, zeit, guests, name, o = {}) => { const [h, m] = zeit.split(':').map(Number), start = h * 60 + m, k = ++n;
  list.push({ id: crypto.randomUUID(), floor, day, start, end: start + 120, guests, name, phone: '052 000 10 ' + String(k).padStart(2, '0'), email: k % 3 ? name.toLowerCase().replace(/[^a-z]+/g, '.') + '@example.ch' : '', wish: '', note: '', source: k % 3 ? 'online' : 'team', lang: 'de', tokenHash: crypto.randomUUID(), rev: 1, links: [], at: new Date(t0 - 864e5 * 2).toISOString(), status: 'bestaetigt', ...o }); };
add('og', D, '17:30', 4, 'Sara Frei'); add('og', D, '18:00', 6, 'Familie Graf', { note: 'Geburtstag, Dessert mit Kerze' }); add('og', D, '18:30', 2, 'Nina Baumann'); add('og', D, '19:00', 4, 'Lea Keller', { wish: 'Kinderstuhl, bitte' }); add('og', D, '19:15', 2, 'Elena Huber', { lang: 'en' }); add('og', D, '19:30', 14, 'Turnverein Beispiel', { source: 'team' }); add('og', D, '20:00', 4, 'Daniel Roth'); add('og', D, '20:30', 2, 'Mia Brunner'); add('og', D, '18:00', 2, 'Anna Vogel', { status: 'storniert' });
add('eg', D, '18:00', 4, 'Julia Kunz'); add('eg', D, '19:00', 6, 'David Schmid'); add('eg', D, '19:30', 2, 'Laura Fischer'); add('eg', D, '20:00', 8, 'Team Muster AG', { source: 'team' }); add('eg', D, '20:15', 3, 'Nico Weber');
const plus = (d, k) => new Date(Date.parse(d + 'T00:00:00Z') + k * 864e5).toISOString().slice(0, 10), later = ['Simon Bach', 'Eva Lutz', 'Reto Wyss', 'Carla Senn', 'Tim Egli', 'Ruth Benz', 'Urs Kern', 'Lara Suter', 'Max Hess'];
for (const [k, many] of [[-1, 6], [1, 9], [3, 3], [4, 4], [5, 5], [6, 4], [7, 8]]) for (let i = 0; i < many; i++) add(i % 3 ? 'og' : 'eg', plus(D, k), ['18:00', '19:00', '19:30'][i % 3], i % 2 ? 4 : 2, later[i]);
const store = M['store-memory'].memoryStore({ list, saved, groups: [{ id: crypto.randomUUID(), day: plus(D, 21), guests: 24, floor: 'og', time: '18:30', name: 'Karin Beispiel', company: 'Beispiel AG', email: 'karin@example.ch', phone: '052 000 20 20', message: 'Teamessen, 3 Personen vegetarisch.', lang: 'de' }] });
const handle = M['booking-app'].createApp({ base: base.b, first, store, mail: async () => false, siteUrl: 'https://preview.invalid/', team: { login: () => 'x', logout: () => 'x', allowed: () => true }, clock: () => ({ day: D, min: 1147 + Math.floor((Date.now() - t0) / 6e4) }) });
window.deskApi = (method, path, body) => handle(new Request('https://preview.invalid' + path, { method, ...(body && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) }));
const names = ['Rahel Gut', 'Fabian Koch', 'Ines Marti', 'Yves Amsler', 'Petra Jost']; let turn = 0;
document.getElementById('demo-book').onclick = async () => { await window.deskApi('POST', '/api/reservieren', { etage: turn % 2 ? 'eg' : 'og', datum: D, zeit: ['21:00', '20:45', '20:30'][turn % 3], personen: 2, name: names[turn % 5], email: 'gast@example.ch', telefon: '052 000 30 3' + turn % 10 }); turn++; window.deskReload(); };
`;
const page = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Hyakai reservation system</title><meta name="claude:search" content="Preview of a simple restaurant reservation list for staff, with made-up guests. Each day shows time, name and number of guests for two floors. Black, red, cream and gold. German and English."><meta name="viewport" content="width=device-width,initial-scale=1">
<style>${src('staff-nav.css')}${font(src('desk.css'))}
#demo{display:flex;flex-wrap:wrap;align-items:center;gap:4px 20px;padding:6px 16px;background:var(--gold);font-size:15px;font-weight:600}</style></head><body>
<div id="demo"><span>Preview with made-up guests and hours. It is Friday, 5 February 2027, shortly after 19:00. Nothing is sent or saved.</span><button type="button" class="plain" id="demo-book">Let a guest book online</button></div>
${deskView}
<script>${bundle(['booking-core.js', 'words.js', 'menu.js', 'hours.js', 'rules.js', 'texts.js', 'content.js', 'booking-help.js', 'desk.js', 'news-mail.js', 'news.js', 'booking-app.js', 'news-memory.js', 'store-memory.js'], sample).replaceAll('</script', '<\\/script')}</script>
<script>${src('desk-client.js')}</script></body></html>`;
writeFileSync('desk-preview.html', page);
