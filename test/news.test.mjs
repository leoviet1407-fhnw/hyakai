import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { createServer } from 'node:net';
import { createApp } from '../src/booking-app.js';
import { memoryStore } from '../src/store-memory.js';
import { postgresStore } from '../server/store-postgres.mjs';
import { newsMailer, kindOf } from '../server/smtp.mjs';
import { firstContent, liveContent } from '../src/content.js';
import { site } from '../src/templates.mjs';
import { linksOf, newsHtml } from '../src/news-mail.js';
import { speak } from '../src/words.js';
import { readFileSync } from 'node:fs';

let url = process.env.TEST_DATABASE_URL;
if (url) { const db = new pg.Client(url); await db.connect(); await db.query('create schema if not exists news'); await db.end(); url += (url.includes('?') ? '&' : '?') + 'options=' + encodeURIComponent('-c search_path=news'); }
const read = f => JSON.parse(readFileSync(new URL('../content/' + f, import.meta.url))), c = read('site.json'), b = read('booking.json'), first = firstContent(c, b);
const LETTER = { betreff: 'Neue Karte', vorschau: 'Kurz', gruppen: [], sprache: '', bloecke: [{ art: 'titel', text: 'Hallo <b>' }, { art: 'gruss' }, { art: 'text', text: 'Mehr auf https://hyakai.ch/x.\n\nBis bald' }, { art: 'knopf', text: 'Reservieren', link: 'hyakai.ch/reservieren.html' }] };

for (const kind of ['memory', ...(url ? ['postgres'] : [])]) test('newsletter, ' + kind, async t => {
  const store = kind === 'memory' ? memoryStore() : await postgresStore(url), mails = []; let act = () => {}, open = true, pace = { pause: 0, page: 60000, job: 60000 };
  const make = o => createApp({ base: b, first, store, mail: async () => false, newsMail: async m => { act(m); mails.push(m); }, newsPace: pace, siteUrl: 'https://x.test/', team: { allowed: () => open, login: () => null, logout: () => '' }, ...o }), app = make();
  const raw = (method, path, body, o = {}, h = app) => h(new Request('https://x.test' + path, { method, ...(body && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), ...o }), { ip: String(Math.random()) });
  const call = async (...a) => { const r = await raw(...a); return { http: r.status, ...(await r.json()) }; }, team = (p, body) => call(body ? 'POST' : 'GET', '/api/team/newsletter' + p, body);
  const token = m => /#(?:ja|nein)=([0-9a-f]{48})/.exec(m.text)[1], join = async (email, lang = 'de') => { await call('POST', '/api/newsletter?lang=' + lang, { email }); assert.equal((await call('POST', '/api/newsletter/bestaetigen', { token: token(mails.at(-1)) })).http, 200); };
  const start = async (o = {}) => { const n = await team('/speichern', { ...LETTER, ...o }); assert.equal(n.http, 200); return team('/senden', { id: n.id, rev: n.rev }); };

  await t.test('the staff part needs the login', async () => { open = false; for (const p of ['', '/eins', '/leser', '/kontakte', '/anzahl']) assert.equal((await team(p)).http, 401); for (const p of ['/import', '/speichern', '/senden', '/weiter', '/test', '/entfernen']) assert.equal((await team(p, {})).http, 401); open = true; });
  await t.test('signing up counts only after the link, and tells nobody who is on the list', async () => {
    assert.equal((await call('POST', '/api/newsletter', { email: 'x' })).code, 'email'); assert.equal((await call('POST', '/api/newsletter', { email: 'a@x.ch', website: 'bot' })).http, 400);
    const one = await call('POST', '/api/newsletter', { email: 'Anna@Gast.ch' }); assert.equal(mails.length, 1); assert.equal(mails[0].to, 'anna@gast.ch'); assert.match(mails[0].text, /https:\/\/x\.test\/newsletter\.html#ja=/); assert.equal((await team('')).angemeldet, 0);
    assert.equal((await call('POST', '/api/newsletter/bestaetigen', { token: 'f'.repeat(48) })).code, 'token'); await call('POST', '/api/newsletter/bestaetigen', { token: token(mails[0]) }); assert.equal((await team('')).angemeldet, 1);
    const again = await call('POST', '/api/newsletter', { email: 'anna@gast.ch' }); assert.deepEqual(again, one); assert.equal(mails.length, 1, 'no second e-mail');
    await call('POST', '/api/newsletter', { email: 'neu@gast.ch' }); await call('POST', '/api/newsletter', { email: 'neu@gast.ch' }); await call('POST', '/api/newsletter', { email: 'neu@gast.ch' }); assert.equal((await call('POST', '/api/newsletter', { email: 'neu@gast.ch' })).http, 429, 'nobody can be flooded');
    await join('bob@gast.ch', 'en'); assert.match(mails.at(-1).text, /en\/newsletter\.html/);
  });
  await t.test('import: groups, twice the same, who left stays out', async () => {
    const list = [{ email: 'c1@gast.ch', name: 'Carla Gut' }, { email: 'C1@gast.ch' }, { email: 'c2@gast.ch' }, { email: 'falsch' }, { email: 'anna@gast.ch', name: 'Anna Muster' }];
    assert.equal((await team('/import', { gruppe: 'Winterthur', kontakte: list })).code, 'zugestimmt'); assert.equal((await team('/import', { kontakte: list, zugestimmt: true })).code, 'gruppe');
    const r = await team('/import', { gruppe: 'Winterthur', kontakte: list, zugestimmt: true }); assert.deepEqual([r.neu, r.bekannt, r.ungueltig], [2, 2, 1]);
    assert.deepEqual((await team('')).gruppen, [{ name: 'Website', anzahl: 2 }, { name: 'Winterthur', anzahl: 3 }]); assert.equal((await team('')).angemeldet, 4);
    const who = (await team('/kontakte?q=c2')).kontakte; assert.equal(who.length, 1); await team('/entfernen', { id: who[0].id });
    const z = await team('/import', { gruppe: 'Winterthur', kontakte: list, zugestimmt: true }); assert.equal(z.abgemeldet, 1); assert.equal((await team('')).angemeldet, 3);
    assert.equal((await team('/anzahl?gruppen=Winterthur')).anzahl, 2); assert.equal((await team('/anzahl?sprache=en')).anzahl, 1); assert.equal((await team('/kontakte?q=muster')).kontakte[0].email, 'anna@gast.ch');
  });
  await t.test('drafts: checked, saved, two people at once', async () => {
    const n = await team('/speichern', { ...LETTER, bloecke: [...LETTER.bloecke, { art: 'bild' }, { art: 'x' }] }); assert.equal(n.bloecke.length, 5); assert.equal(n.bloecke[3].link, 'https://hyakai.ch/reservieren.html');
    assert.equal((await team('/senden', { id: n.id, rev: n.rev })).block, 4, 'the photo is missing'); const m = await team('/speichern', { ...n, bloecke: [{ art: 'knopf', text: 'X', link: 'javascript:alert(1)' }] }); assert.equal(m.rev, 2); assert.equal((await team('/senden', { id: n.id, rev: 2 })).code, 'block');
    assert.equal((await team('/speichern', { ...n, betreff: 'alt' })).code, 'version'); await team('/loeschen', { id: n.id }); assert.equal((await team('')).briefe.length, 0);
    const html = (await team('/ansicht', LETTER)).html; assert.match(html, /Hallo &lt;b&gt;/); assert.ok(!html.includes('api/newsletter/bild'));
  });
  await t.test('a test goes only to the team and counts nothing', async () => {
    mails.length = 0; assert.equal((await team('/test', { ...LETTER, an: 'nix' })).code, 'an'); assert.equal((await team('/test', { ...LETTER, an: 'a@hy.ch, b@hy.ch' })).anzahl, 2); assert.deepEqual(mails.map(m => [m.to, m.subject]), [['a@hy.ch', 'Test: Neue Karte'], ['b@hy.ch', 'Test: Neue Karte']]); assert.ok(!mails[0].html.includes('/bild?'));
  });
  let sent;
  await t.test('sends once to everybody, with name, picture and links', async () => {
    mails.length = 0; const n = await start(); assert.equal(n.status, 'sendet'); assert.equal(n.offen, 3); const all = await Promise.all([1, 2, 3].map(() => team('/weiter', { id: n.id }))); assert.ok(all.every(r => r.http === 200));
    sent = await team('/weiter', { id: n.id }); assert.equal(sent.status, 'gesendet'); assert.equal(sent.verschickt, 3); assert.deepEqual(mails.map(m => m.to).sort(), ['anna@gast.ch', 'bob@gast.ch', 'c1@gast.ch']);
    const anna = mails.find(m => m.to === 'anna@gast.ch'), bob = mails.find(m => m.to === 'bob@gast.ch'); assert.match(anna.html, /Guten Tag Anna Muster/); assert.match(anna.text, /Guten Tag Anna Muster/); assert.match(bob.html, /Dear guests[^]*Unsubscribe/); assert.equal(anna.headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
    assert.ok(!anna.html.includes('href="https://hyakai.ch/x"')); assert.equal((await team('/senden', { id: n.id, rev: 1 })).code, 'gesendet');
  });
  await t.test('opened, clicked, left', async () => {
    const key = m => /bild\?s=([0-9a-f-]+)/.exec(m.html)[1], agent = a => ({ headers: { 'user-agent': a } }), [x, y] = ['anna@gast.ch', 'bob@gast.ch'].map(e => mails.find(m => m.to === e));
    const gif = await raw('GET', '/api/newsletter/bild?s=' + key(x), null, agent('Mozilla/5.0')); assert.equal(gif.headers.get('content-type'), 'image/gif'); await raw('GET', '/api/newsletter/bild?s=' + key(y), null, agent('Mozilla/5.0 (Windows NT 10.0)')); await raw('GET', '/api/newsletter/bild?s=quatsch');
    let r = await team('/eins?id=' + sent.id); assert.deepEqual([r.geoeffnet, r.automatisch, r.geklickt], [1, 1, 0]);
    const go = n => raw('GET', `/api/newsletter/link?s=${key(x)}&n=${n}`); assert.equal((await go(1)).headers.get('location'), 'https://hyakai.ch/reservieren.html'); await go(1); assert.equal((await go(9)).headers.get('location'), 'https://x.test/'); assert.equal((await raw('GET', '/api/newsletter/link?s=x&n=0&url=https://evil.test')).headers.get('location'), 'https://x.test/');
    r = await team('/eins?id=' + sent.id); assert.deepEqual([r.geoeffnet, r.automatisch, r.geklickt], [2, 0, 1]); assert.deepEqual(r.links, [{ url: 'https://hyakai.ch/x', personen: 0 }, { url: 'https://hyakai.ch/reservieren.html', personen: 1 }]); assert.deepEqual((await team('/leser?id=' + sent.id)).leser.map(p => p.email).sort(), ['anna@gast.ch', 'bob@gast.ch']);
    // What Gmail and Apple Mail send by themselves: a form, not JSON.
    const path = new URL(/<(.+)>/.exec(y.headers['List-Unsubscribe'])[1]); const off = await raw('POST', path.pathname + path.search, null, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'List-Unsubscribe=One-Click' }); assert.equal(off.status, 200);
    assert.equal((await team('')).angemeldet, 2); assert.equal((await team('/eins?id=' + sent.id)).abgemeldet, 1); assert.equal((await call('POST', '/api/newsletter/abmelden', { token: token(y) })).http, 200, 'an old link is fine');
    assert.equal((await raw('GET', path.pathname + path.search)).status, 302); await join('bob@gast.ch'); assert.equal((await team('')).angemeldet, 3, 'may come back');
  });
  await t.test('a stop in the middle: goes on later, nobody twice, unclear ones are not repeated', async () => {
    await team('/import', { gruppe: 'Viele', zugestimmt: true, kontakte: Array.from({ length: 30 }, (_, i) => ({ email: `v${i}@gast.ch` })) }); mails.length = 0; let n = await start({ gruppen: ['Viele'] }); let k = 0;
    act = () => { if (++k === 11) throw Object.assign(new Error('limit'), { kind: 'later' }); }; n = await team('/weiter', { id: n.id }); assert.deepEqual([n.status, n.verschickt, n.offen, n.unklar], ['sendet', 10, 20, 0]); assert.ok(n.problem);
    act = () => { if (++k === 15) throw new Error('broke'); }; n = await team('/weiter', { id: n.id }); assert.equal(n.unklar, 1);
    n = await team('/anhalten', { id: n.id }); act = () => {}; const held = (await team('/weiter', { id: n.id })); assert.equal(held.status, 'angehalten'); assert.equal(held.verschickt, n.verschickt); await raw('GET', '/api/newsletter/weiter'); assert.equal((await team('/eins?id=' + n.id)).verschickt, n.verschickt, 'the timer respects it');
    await team('/anhalten', { id: n.id, an: false }); await raw('GET', '/api/newsletter/weiter'); n = await team('/eins?id=' + n.id); assert.deepEqual([n.status, n.verschickt, n.unklar, n.problem], ['gesendet', 29, 1, '']); assert.equal(new Set(mails.map(m => m.to)).size, mails.length);
  });
  await t.test('single wrong addresses are skipped; when all are refused, it stops', async () => {
    const no = Object.assign(new Error('unknown'), { kind: 'refused' }); let n = await start({ gruppen: ['Viele'] }); act = m => { if (m.to === 'v3@gast.ch') throw no; }; n = await team('/weiter', { id: n.id }); assert.deepEqual([n.status, n.verschickt, n.abgelehnt], ['gesendet', 29, 1]);
    n = await start({ gruppen: ['Viele'] }); act = () => { throw no; }; n = await team('/weiter', { id: n.id }); assert.deepEqual([n.status, n.abgelehnt, n.offen], ['angehalten', 0, 30]); act = () => {}; await team('/anhalten', { id: n.id, an: false }); assert.equal((await team('/weiter', { id: n.id })).verschickt, 30);
  });
  await t.test('planned: waits, can be taken back, starts by itself', async () => {
    const n = await team('/speichern', LETTER); assert.equal((await team('/senden', { id: n.id, rev: 1, am: '2020-01-01T10:00:00Z' })).code, 'am');
    const soon = () => new Date(Date.now() + 300).toISOString(); let p = await team('/senden', { id: n.id, rev: 1, am: new Date(Date.now() + 864e5).toISOString() }); assert.equal(p.status, 'geplant'); await raw('GET', '/api/newsletter/weiter'); assert.equal((await team('/eins?id=' + n.id)).status, 'geplant');
    assert.equal((await team('/zurueckholen', { id: n.id })).status, 'entwurf'); p = await team('/senden', { id: n.id, rev: 1, am: soon() }); await new Promise(r => setTimeout(r, 400)); await raw('GET', '/api/newsletter/weiter'); assert.equal((await team('/eins?id=' + n.id)).status, 'gesendet');
  });
  await t.test('locked drafts and open gaps never go out', async () => {
    const id = crypto.randomUUID(), gap = [{ art: 'text', text: 'Am [Datum] um **[Uhrzeit]**' }], n = await team('/speichern', { ...LETTER, id, neu: true, sperre: 'entwurf', name: 'Einladung', bloecke: gap }); assert.deepEqual([n.id, n.rev, n.sperre, n.name, n.fehlt.map(x => x.text)], [id, 1, 'entwurf', 'Einladung', ['Noch offen: Datum', 'Noch offen: Uhrzeit']]);
    assert.equal((await team('/speichern', { ...LETTER, id, neu: true })).code, 'version', 'loading twice changes nothing'); const am = new Date(Date.now() + 864e5).toISOString();
    const try2 = async (code, rev) => { for (const o of [{}, { am }]) assert.equal((await team('/senden', { id, rev, ...o })).code, code); }; await try2('gesperrt', 1); const m = await team('/speichern', { ...n, sperre: '' }); assert.equal(m.sperre, 'entwurf', 'saving does not release it');
    assert.equal(await store.newsStart(id, 2), false); assert.equal(await store.newsPlan(id, 2, am), false); assert.equal((await team('/test', { ...n, an: 'a@hy.ch' })).http, 200, 'a test is fine'); assert.equal((await team('/freigeben', { id })).sperre, ''); await try2('block', 2);
    for (const sperre of ['extern', 'zusagen']) { const x = await team('/speichern', { ...LETTER, sperre }); assert.equal((await team('/freigeben', { id: x.id })).code, 'gesperrt'); assert.equal((await team('/senden', { id: x.id, rev: 1 })).code, 'gesperrt'); await team('/loeschen', { id: x.id }); } await team('/loeschen', { id });
  });
  await t.test('invitation: personal answers, only while the party page is open', async () => {
    const n = await team('/speichern', { ...LETTER, betreff: 'Sie sind eingeladen', mitName: true, gruppen: ['Winterthur'], bloecke: [{ art: 'zusage' }, { art: 'zusage', nurJa: true }] }); assert.equal((await team('/senden', { id: n.id, rev: 1 })).code, 'feier');
    const was = await store.party(); await store.saveParty({ ...was, open: true, day: '2099-01-01', until: '' }); mails.length = 0; assert.equal((await team('/senden', { id: n.id, rev: 1 })).status, 'sendet'); await team('/weiter', { id: n.id }); const m = mails.find(x => x.to === 'anna@gast.ch');
    assert.equal(m.subject, 'Anna Muster, Sie sind eingeladen'); assert.ok(m.html.includes('href="https://x.test/einladung.html#ja&amp;name=Anna%20Muster&amp;email=anna%40gast.ch"')); assert.equal(m.html.match(/einladung\.html#ja/g).length, 2); assert.equal(m.html.match(/einladung\.html#nein/g).length, 1); assert.ok(m.text.includes('#nein&name=Anna%20Muster&email=anna%40gast.ch')); await store.saveParty(was ?? {});
  });
  await t.test('photos of a newsletter survive publishing the website', async () => { const id = crypto.randomUUID(); await team('/speichern', { ...LETTER, bloecke: [{ art: 'bild', foto: id }] }); assert.ok((await store.usedText()).includes(id)); });
  await t.test('without a mailbox nobody can sign up or send', async () => { const off = make({ newsMail: undefined }); assert.equal((await raw('POST', '/api/newsletter', { email: 'a@b.ch' }, {}, off)).status, 503); assert.equal((await raw('GET', '/api/newsletter/weiter', null, {}, off)).status, 200); });
  await store.close?.();
});
test('guests see the newsletter only once it is ready, but the links in e-mails always work', () => {
  for (const news of [false, true]) { const s = site({ c, d: liveContent(first, {}, b), logo: '', lang: 'de', news, siteUrl: 'https://x.test/' }); assert.equal(s.full('home').includes('news-form'), news); assert.equal(s.full('newsletter').includes('news-form'), news); assert.equal(s.sitemap().includes('newsletter'), news); assert.match(s.full('newsletter'), /data-news="page"/); assert.match(s.full('newsletter'), /news-sign\.js/); }
});
test('links in the text: marked, without the full stop, once each', () => {
  const n = { subject: 's', preview: '', named: false, blocks: [{ art: 'text', text: 'Siehe www.hyakai.ch, oder (https://a.ch/b?x=1&y=2).\nhttps://a.ch/b?x=1&y=2 <script>' }] }; assert.deepEqual(linksOf(n), ['https://www.hyakai.ch', 'https://a.ch/b?x=1&y=2']);
  const html = newsHtml({ n, texts: first.texts, say: speak({}, 'de'), lang: 'de', siteUrl: '', leave: '#' }); assert.match(html, /href="https:\/\/a\.ch\/b\?x=1&amp;y=2"/); assert.ok(!html.includes('<script>'));
});
test('look: panels, bold words, bare .ch names, no link inside an e-mail address', () => {
  const n = { subject: 's', preview: '', named: false, blocks: [{ art: 'bild', foto: 'x', alt: '', link: '', kopf: true }, { art: 'titel', text: 'A', farbe: 'rot', mitte: true }, { art: 'text', text: '**Fett** auf hyakai.ch. Mail info@hyakai.ch', farbe: 'rot', mitte: true, stil: '' }, { art: 'text', text: 'B [offen]', farbe: '', mitte: false, stil: 'liste' }] };
  assert.deepEqual(linksOf(n), ['https://hyakai.ch']); const html = newsHtml({ n, texts: first.texts, say: speak({}, 'de'), lang: 'de', siteUrl: '', leave: '#' }); assert.match(html, /<strong>Fett<\/strong>/); assert.match(html, /mailto:info@hyakai\.ch/); assert.ok(!html.includes('mail-logo')); assert.match(html, /FFE45C[^>]*>\[offen\]/); assert.equal(html.match(/height="38"/g).length, 2);
});
test('mail server answers', async () => {
  assert.equal(kindOf({ command: 'RCPT TO', responseCode: 550 }), 'refused'); assert.equal(kindOf({ command: 'RCPT TO', responseCode: 451 }), 'later'); assert.equal(kindOf({ command: 'DATA', responseCode: 554 }), 'later'); assert.equal(kindOf({ code: 'EAUTH' }), 'later'); assert.equal(kindOf({ command: 'CONN', code: 'ETIMEDOUT' }), 'later'); assert.equal(kindOf({ code: 'ETIMEDOUT', command: 'DATA' }), undefined);
  assert.equal(newsMailer({}), undefined);
  const shut = createServer(); await new Promise(r => shut.listen(0, r)); const { port } = shut.address(); await new Promise(r => shut.close(r)); await assert.rejects(newsMailer({ NEWSLETTER_USER: 'a@b.ch', NEWSLETTER_PASSWORD: 'x', SMTP_HOST: '127.0.0.1', SMTP_PORT: String(port) })({ to: 'c@d.ch', subject: 's', text: 't', fromName: 'H' }), e => e.kind === 'later');
});
