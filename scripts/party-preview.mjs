// The invitation and the guest list in one file, for reviewing: node scripts/party-preview.mjs → party-preview.html
// Uses the real pages and rules with sample guests in memory. Nothing is sent or kept.
import { readFileSync, writeFileSync } from 'node:fs';
import { guestView, listView } from '../src/party-pages.js';
const src = f => readFileSync('src/' + f, 'utf8'), data = (f, type) => `data:${type};base64,${readFileSync('public/' + f).toString('base64')}`;
const inline = s => s.replaceAll('party.webp', data('party.webp', 'image/webp')).replaceAll('party-logo.svg', data('party-logo.svg', 'image/svg+xml')).replaceAll('raleway.woff2', data('raleway.woff2', 'font/woff2')).replaceAll('manrope.woff2', data('manrope.woff2', 'font/woff2'));
const plain = (f, names) => `${src(f).replace(/^import .*$/gm, '').replace(/^export /gm, '')}\nreturn { ${names} };`;
const day = process.argv[2] ?? '2027-03-06', until = process.argv[3] ?? '2027-03-03'; // sample dates
const page = `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>Hyakai party RSVP</title><meta name="claude:search" content="Preview of an RSVP for a restaurant opening party. An invitation email with yes and no buttons opens a personal page in cream and red with a lantern picture, where guests confirm and say how many are coming. A second view is the team's guest list with totals, search and party settings."><meta name="viewport" content="width=device-width,initial-scale=1">
<style>${inline(src('party.css'))}
#demo{position:relative;z-index:2;display:flex;flex-wrap:wrap;gap:0 26px;align-items:center;background:#0b0b0b;color:#f8f5eb;padding:4px 20px;font-size:15px}#demo button{min-height:44px;border:0;background:none;font-weight:600;padding:0;border-bottom:3px solid transparent;cursor:pointer}#demo [aria-current]{border-color:#c51620}#demo p{margin-left:auto;padding:6px 0}#demo :focus-visible{outline-color:#d4a154}
#mail{max-width:640px;margin:0 auto;padding:40px 20px 72px;display:grid;gap:18px}#mail h1{font-size:clamp(32px,5vw,44px);font-weight:300}#mail .choice{margin-top:8px}#mail .choice button{min-height:56px}#mail .no{background:none;color:#0b0b0b;border:1px solid #0b0b0b}#mail .no:hover{background:#fff}#list nav,#l-csv,#l-mail{display:none}</style></head><body>
<div id="demo"><button type="button" data-go="mail" aria-current="true">1. Email</button><button type="button" data-go="invite">2. Guest page</button><button type="button" data-go="list">3. Your list</button><p>Preview. Date, time and guests are samples, nothing is sent or saved.</p></div>
<main id="mail"><img class="logo" src="${data('party-logo.svg', 'image/svg+xml')}" alt="Hyakai Dining &amp; Co." width="168" height="50"><h1>Einladung zur Eröffnungsfeier</h1><p>Guten Tag Anna Muster</p><p>Das Asiaway Restaurant Winterthur wird zu Hyakai. Diesen Neuanfang möchten wir mit Ihnen feiern.</p><p><strong>Kommen Sie?</strong></p><div class="choice"><button type="button" class="btn" data-link="ja">Ja, ich komme</button><button type="button" class="btn no" data-link="nein">Nein, leider nicht</button></div><p class="small">Only the buttons matter here. The real emails are being designed separately.</p><hr><p><strong>Two days before the party: the reminder</strong></p><p>Kommt etwas dazwischen?</p><div><button type="button" class="btn dark" id="demo-cancel">Absagen oder ändern</button></div><p class="small" id="demo-note" hidden>Say yes in the first email before you try this one.</p></main>
${inline(guestView)}${inline(listView)}
<script>{
const core = (() => {${plain('booking-core.js', 'isDay, zurichNow')}})();
const { createParty } = (({ isDay, zurichNow }) => {${plain('party.js', 'createParty')}})(core);
const { memoryStore } = (() => {${plain('store-memory.js', 'memoryStore')}})();
const guest = (name, coming, guests, at, slot = '', diet = '') => ({ slot, diet, came: false, token: crypto.randomUUID(), name: name + ' (Beispiel)', email: name.toLowerCase().replace(' ', '.') + '@example.ch', coming, guests, day: '${day}', start: '17:00', lang: 'de', at });
const store = memoryStore({ party: { open: true, day: '${day}', from: '17:00', to: '23:00', until: '${until}', perGuest: 6, places: 0, slots: [{ time: '17:00', places: 4 }, { time: '18:30', places: 120 }, { time: '20:00', places: 120 }] }, partyGuests: [guest('Lea Keller', true, 2, '2027-01-25T11:20:00Z', '18:30', '1 Person ohne Erdnüsse'), guest('Marco Rossi', true, 4, '2027-01-25T12:05:00Z', '17:00'), guest('Sara Frei', false, 0, '2027-01-25T17:42:00Z'), guest('Jonas Graf', true, 1, '2027-01-26T07:15:00Z', '20:00')] });
window.annaToken = async () => (await store.partyList()).find(r => r.email === 'anna.muster@example.ch')?.token;
const handle = createParty({ store, team: { allowed: () => true } });
window.partyApi = (method, path, body) => handle(new Request('https://preview.invalid' + path, { method, ...(body && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) }));
}</script><script>${src('party-guest.js')}</script><script>${src('party-list.js')}</script>
<script>{
const go = id => { for (const v of ['mail', 'invite', 'list']) document.getElementById(v).style.display = v === id ? '' : 'none'; document.querySelectorAll('#demo button').forEach(b => b.dataset.go === id ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')); if (id === 'list') dispatchEvent(new Event('party:list')); scrollTo(0, 0); };
document.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => go(b.dataset.go); });
document.querySelectorAll('[data-link]').forEach(b => { b.onclick = () => { go('invite'); window.partyShow(b.dataset.link + '&name=Anna%20Muster&email=anna.muster%40example.ch'); }; });
document.getElementById('demo-cancel').onclick = async () => { const k = await window.annaToken(); document.getElementById('demo-note').hidden = !!k; if (k) { go('invite'); window.partyShow('antwort=' + k); } };
go('mail');
}</script></body></html>`;
writeFileSync('party-preview.html', page);
