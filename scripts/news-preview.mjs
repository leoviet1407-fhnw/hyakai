// The newsletter in one file, for reviewing: node scripts/news-preview.mjs → news-preview.html
// The real pages and rules with made-up contacts. Nothing is sent: every e-mail lands in the mailbox of this preview.
import { readFileSync, writeFileSync } from 'node:fs';
import { bundle } from './bundle.mjs';
import { newsPage } from '../src/news-page.js';
import { site } from '../src/templates.mjs';
import { firstContent, liveContent } from '../src/content.js';
const src = f => readFileSync('src/' + f, 'utf8'), data = (f, t) => `data:${t};base64,${readFileSync('public/' + f).toString('base64')}`, css = f => src(f).replace(/url\((\w+\.woff2)\)/g, (_, x) => `url(${data(x, 'font/woff2')})`).replace(/url\((?!data)[^)]*\)/g, 'none');
const c = JSON.parse(readFileSync('content/site.json')), b = JSON.parse(readFileSync('content/booking.json')), first = firstContent(c, b), logo = data('mail-logo.png', 'image/png');
const PHOTOS = { '00000000-0000-4000-8000-000000000001': data('room-og.webp', 'image/webp'), '00000000-0000-4000-8000-000000000002': data('room-eg.webp', 'image/webp') };
// Each page runs in a frame of its own and asks the frame around it instead of the server.
const talk = `const wait=new Map();let k=0;addEventListener('message',e=>{const w=wait.get(e.data?.k);if(w){wait.delete(e.data.k);w({ok:e.data.status<400,status:e.data.status,json:async()=>e.data.body})}});const ask=(m,p,b)=>new Promise(r=>{wait.set(++k,r);parent.postMessage({k,m,p,b},'*')});`;
const inline = (html, extra) => html.replace(/<link rel="stylesheet" href="(?:\.\.\/)?([\w-]+\.css)">/g, (_, f) => `<style>${css(f)}</style>`).replace(/<link rel="icon"[^>]*>/g, '').replace(/<script src="(?:\.\.\/)?([\w-]+\.js)"><\/script>/g, (_, f) => `<script>${src(f)}</script>`).replace(/<head>/, `<head><script>${extra}</script>`);
const team = inline(newsPage, `{${talk}const photos=${JSON.stringify(PHOTOS)};window.newsLogo='${logo}';window.newsPhoto=id=>photos[id]??'';window.newsApi=async(m,p,b)=>{const r=await ask(m,p,b);if(p.endsWith('/foto')&&r.ok)photos[(await r.json()).id]='data:image/jpeg;base64,'+b.bild;return r}}`).replace(/href="(team|karte|gaeste)\.html"|href="\.\/"/g, 'href="#"');
const guest = inline(site({ c, d: liveContent(first, {}, b), lang: 'de', news: true, siteUrl: '', logo: src('logo.svg').trim() }).full('newsletter'), `{${talk}window.hyakaiApi=ask;addEventListener('message',e=>{if(e.data?.hash)location.hash=e.data.hash})}`).replace(/<p class="note"[^]*?<\/p>/, '').replace(/href="(?!#)[^"]*"/g, 'href="#"');
const demo = `
const base = ${JSON.stringify({ c, b })}, first = M['content'].firstContent(base.c, base.b), store = M['store-memory'].memoryStore(), SITE = 'https://hyakai.ch/', mails = [], $ = id => document.getElementById(id); let live = false;
const handle = M['booking-app'].createApp({ base: base.b, first, store, mail: async () => false, newsMail: async m => { mails.unshift(m); if (live) box(); guess(m); }, newsPace: { get pause() { return live ? 120 : 0; }, page: 2500, job: 60000 }, siteUrl: SITE, team: { login: () => 'x', logout: () => 'x', allowed: () => true } });
const ask = (m, p, b, agent) => handle(new Request('https://preview.invalid' + p, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, ...(b && { body: JSON.stringify(b) }) }), { ip: String(Math.random()), agent });
// Made-up guests open some of the e-mails, a few through Apple Mail, and click here and there.
let turn = 0; function guess(m) { const s = /bild\\?s=([0-9a-f-]+)/.exec(m.html ?? '')?.[1], k = turn++; if (!s) return; const links = (m.html.match(/link\\?s=/g) ?? []).length; const act = async () => { if (k % 20 > 9) return; await ask('GET', '/api/newsletter/bild?s=' + s, null, k % 3 ? 'Mozilla/5.0 (Windows NT 10.0)' : 'Mozilla/5.0'); if (links && k % 10 === 1) await ask('GET', '/api/newsletter/link?s=' + s + '&n=' + k % links); }; live ? setTimeout(act, 400 + k % 7 * 300) : queue.push(act); }
const queue = [], team = $('team'), guest = $('guest'), mail = $('mail'), tabs = [...document.querySelectorAll('#demo button')];
const open = id => { for (const x of document.querySelectorAll('.pane')) x.hidden = x.id !== 'p-' + id; tabs.forEach(x => x.setAttribute('aria-pressed', String(x.dataset.p === id))); if (id === 'box') box(); };
tabs.forEach(x => { x.onclick = () => open(x.dataset.p); });
let chosen; function box() {
  $('count').textContent = mails.length ? ' (' + mails.length + ')' : ''; const list = $('mails'); list.replaceChildren(...mails.slice(0, 60).map(m => { const x = document.createElement('button'); x.type = 'button'; const a = document.createElement('b'), z = document.createElement('span'); a.textContent = m.subject; z.textContent = 'an ' + m.to; x.append(a, z); x.setAttribute('aria-pressed', String(m === chosen)); x.onclick = () => { chosen = m; box(); read(m); }; return x; }));
  $('none').hidden = !!mails.length;
}
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function read(m) { const page = m.html ? m.html.replace(/https:\\/\\/hyakai\\.ch\\/api\\/foto\\?id=([0-9a-f-]+)/g, (_, id) => photos[id] ?? '').replace(SITE + 'mail-logo.png', LOGO).replace(/<img src="[^"]*bild\\?s=[^>]*>/, '') : '<body style="font:16px/1.6 sans-serif;padding:24px;white-space:pre-wrap;color:#0b0b0b;background:#fff">' + esc(m.text).replace(/https:\\/\\/\\S+/g, u => '<a href="' + u + '">' + u + '</a>'); mail.srcdoc = page + '<scr' + 'ipt>addEventListener("click",e=>{const a=e.target.closest("a");if(a){e.preventDefault();parent.postMessage({link:a.href},"*")}})</scr' + 'ipt>'; }
const photos = ${JSON.stringify(PHOTOS)}, LOGO = '${logo}';
addEventListener('message', async e => {
  const { k, m, p, b, link } = e.data ?? {};
  if (link && e.source === mail.contentWindow) { const h = /newsletter\\.html(#(?:ja|nein)=[0-9a-f]+)/.exec(link)?.[1]; if (h) { open('guest'); guest.contentWindow.postMessage({ hash: h }, '*'); } else if (link.includes('/link?')) await ask('GET', new URL(link).pathname + new URL(link).search); return; }
  if (!k || (e.source !== team.contentWindow && e.source !== guest.contentWindow)) return;
  if (p === '/api/team/foto') { const r = await ask(m, p, b), d = await r.json(); photos[d.id] = 'data:image/jpeg;base64,' + b.bild; e.source.postMessage({ k, status: r.status, body: d }, '*'); return; }
  const r = await ask(m, p, b); e.source.postMessage({ k, status: r.status, body: await r.json() }, '*');
});
(async () => {
  const A = ['Anna', 'Beat', 'Carla', 'Daniel', 'Eva', 'Fabian', 'Gina', 'Hugo', 'Ines', 'Jan'], Z = ['Muster', 'Beispiel', 'Frei', 'Graf', 'Huber', 'Keller', 'Kunz', 'Meier', 'Roth', 'Weber', 'Wyss', 'Lutz'], T = '/api/team/newsletter/', post = async (w, x) => (await ask('POST', T + w, x)).json();
  const all = Z.flatMap(z => A.map(a => ({ name: a + ' ' + z, email: (a + '.' + z).toLowerCase() + '@example.ch' })));
  await post('import', { gruppe: 'Winterthur', zugestimmt: true, kontakte: all.slice(0, 70) }); await post('import', { gruppe: 'Zürich', zugestimmt: true, kontakte: all.slice(66, 112) });
  const og = '00000000-0000-4000-8000-000000000001', letter = { betreff: 'Beispiel: Hyakai eröffnet am 1. Februar', vorschau: 'Zwei Etagen, zwei Küchen in den Archhöfen', gruss: true, gruppen: [], sprache: '', bloecke: [{ art: 'bild', foto: og, alt: 'Die obere Etage', link: SITE }, { art: 'titel', text: 'Zwei Etagen, zwei Küchen' }, { art: 'text', text: 'Am Montag, 1. Februar 2027, eröffnet Hyakai in den Archhöfen in Winterthur. Oben gibt es thailändische und vietnamesische Küche, unten Tapas und Streetfood.\\n\\nWir freuen uns auf Sie.' }, { art: 'knopf', text: 'Tisch reservieren', link: SITE + 'reservieren.html' }] };
  const n = await post('speichern', letter); await post('senden', { id: n.id, rev: n.rev }); await post('weiter', { id: n.id }); for (const f of queue) await f(); mails.length = 0;
  await post('speichern', { ...letter, betreff: 'Beispiel: Mittagsbuffet', vorschau: '', bloecke: [{ art: 'titel', text: 'Mittagsbuffet im 1. OG' }, { art: 'text', text: 'Montag bis Freitag, 11:30 bis 14:30 Uhr.' }, { art: 'knopf', text: 'Zum Mittagsbuffet', link: SITE + 'mittagsbuffet.html' }] });
  live = true; team.srcdoc = TEAM; guest.srcdoc = GUEST; box();
})();
`;
const safe = s => JSON.stringify(s).replaceAll('</', '<\\/').replaceAll('<!--', '<\\!--');
writeFileSync('news-preview.html', `<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8"><title>Hyakai Newsletter</title><meta name="claude:search" content="Preview of a restaurant newsletter system in German with made-up contacts: an email builder with blocks, sending to groups, results with opens and clicks, a sign-up page for guests and a test mailbox. Black, red, cream and gold."><meta name="viewport" content="width=device-width,initial-scale=1">
<style>*{box-sizing:border-box}[hidden]{display:none!important}html,body{height:100%;margin:0}body{display:flex;flex-direction:column;background:#f8f5eb;color:#0b0b0b;font:600 16px/1.4 'Helvetica Neue',Arial,sans-serif}
#demo{display:flex;flex-wrap:wrap;align-items:center;gap:4px 22px;padding:4px 20px;background:#d4a154}#demo span{font-weight:500;margin-left:auto}#demo button{min-height:44px;padding:0;border:0;border-block:3px solid transparent;background:none;font:inherit;color:inherit;cursor:pointer}#demo button[aria-pressed=true]{border-bottom-color:#0b0b0b}:focus-visible{outline:3px solid #c51620;outline-offset:2px}
.pane{flex:1;min-height:0;display:flex}.pane iframe{flex:1;width:100%;border:0;background:#fff}#mails{width:min(320px,38%);overflow:auto;border-right:1px solid #857458}#mails button{display:block;width:100%;min-height:60px;padding:10px 16px;text-align:left;border:0;border-bottom:1px solid rgb(11 11 11/.18);background:none;font:inherit;color:inherit;cursor:pointer}#mails button[aria-pressed=true]{background:#fff}#mails span{display:block;font-weight:500;font-size:14px;overflow-wrap:anywhere}#none{padding:24px;font-weight:500}</style></head><body>
<div id="demo"><button type="button" data-p="team" aria-pressed="true">Team</button><button type="button" data-p="guest" aria-pressed="false">Gäste</button><button type="button" data-p="box" aria-pressed="false">Postfach<i id="count" style="font-style:normal"></i></button><span>Vorschau mit erfundenen Gästen. Es wird nichts verschickt.</span></div>
<div class="pane" id="p-team"><iframe id="team" title="Seite für das Team"></iframe></div><div class="pane" id="p-guest" hidden><iframe id="guest" title="Seite für Gäste"></iframe></div><div class="pane" id="p-box" hidden><div id="mails"></div><p id="none">Noch keine E-Mails. Schicken Sie im Team einen Newsletter oder melden Sie sich bei den Gästen an.</p><iframe id="mail" title="E-Mail"></iframe></div>
<script>const TEAM=${safe(team)},GUEST=${safe(guest)};</script>
<script>${bundle(['booking-core.js', 'words.js', 'menu.js', 'events.js', 'hours.js', 'rules.js', 'texts.js', 'content.js', 'booking-help.js', 'desk.js', 'news-mail.js', 'news.js', 'booking-app.js', 'news-memory.js', 'store-memory.js'], demo).replaceAll('</script', '<\\/script')}</script></body></html>`);
