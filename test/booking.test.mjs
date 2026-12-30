import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/booking-app.js';
import { memoryStore } from '../src/store-memory.js';
import { postgresStore } from '../server/store-postgres.mjs';
import { teamLogin } from '../server/team.mjs';
import { menuHtml, buffetHtml } from '../src/menu.js';
import { comingEvents, eventsHtml, eventData } from '../src/events.js';
import { zurichNow, starts, toTime } from '../src/booking-core.js';
import { hoursHtml, partnersHtml, openingSpec, firstHours } from '../src/hours.js';
import { textHtml, photosHtml } from '../src/texts.js';
import { firstContent, liveContent, openItems, PARTS } from '../src/content.js';
import { cleanWords, speak } from '../src/words.js';
import { changes } from '../src/changes.js';
import { site } from '../src/templates.mjs';
import { readFileSync } from 'node:fs';

const all = d => Object.fromEntries(['so', 'mo', 'di', 'mi', 'do', 'fr', 'sa'].map(k => [k, d]));
const cfg = { from: '2027-02-01', stayMinutes: 120, lastStartBeforeClose: 90, stepMinutes: 15, maxGuests: 6, leadMinutes: 60, daysAhead: 90, cancelHours: 3, closedDays: ['2027-02-10'],
  floors: { og: { hours: { ...all([['17:30', '22:00']]), mo: [] }, seats: 4 }, eg: { hours: all([['17:00', '22:00']]), seats: 8 } } };
const c = JSON.parse(readFileSync(new URL('../content/site.json', import.meta.url))), first = firstContent(c, cfg);
const secret = 'x'.repeat(32), password = 'lang-genug-123';

for (const kind of ['memory', ...(process.env.TEST_DATABASE_URL ? ['postgres'] : [])]) test(kind, async t => {
  const store = kind === 'memory' ? memoryStore() : await postgresStore(process.env.TEST_DATABASE_URL);
  let now = { day: '2027-02-02', min: 600 }; const mails = [];
  const app = createApp({ base: cfg, first, store, mail: async m => { mails.push(m); }, notify: 'team@example.ch', siteUrl: 'https://x.test/', team: teamLogin({ password, secret }), clock: () => now });
  let ip = 0, cookie = '';
  const call = async (method, path, body, o = {}) => { const r = await app(new Request('https://x.test' + path, { method, headers: { ...(body && { 'content-type': o.type ?? 'application/json' }), ...(cookie && { cookie }) }, body: body && JSON.stringify(body) }), { ip: o.ip ?? String(ip++) }); return { http: r.status, headers: r.headers, ...(await r.json()) }; };
  const guest = { etage: 'og', datum: '2027-02-03', zeit: '19:00', personen: 2, name: 'Test', email: 'a@example.ch', telefon: '052 000 00 00' };
  const book = (o, x) => call('POST', '/api/reservieren', { ...guest, ...o }, x);
  const free = (q) => call('GET', '/api/zeiten?' + new URLSearchParams({ etage: 'og', datum: '2027-02-03', personen: 2, ...q }));

  await t.test('offers times only inside opening hours', async () => {
    const z = (await free()).zeiten; assert.equal(z[0], '17:30'); assert.equal(z.at(-1), '20:30');
    assert.deepEqual((await free({ datum: '2027-02-08' })).zeiten, [], 'closed Monday');
    assert.deepEqual((await free({ datum: '2027-02-10' })).zeiten, [], 'closed day');
    assert.deepEqual((await free({ datum: '2027-01-30' })).zeiten, [], 'before opening');
    assert.deepEqual((await free({ datum: '2027-06-30' })).zeiten, [], 'too far ahead');
    assert.deepEqual((await free({ personen: 5 })).zeiten, [], 'more than fit upstairs');
    now = { day: '2027-02-03', min: 18 * 60 + 5 }; assert.equal((await free()).zeiten[0], '19:15', 'needs an hour notice'); now = { day: '2027-02-02', min: 600 };
  });
  let token;
  await t.test('confirms at once, by screen and mail', async () => {
    const r = await book(); assert.equal(r.http, 201); assert.equal(r.zeit, '19:00'); token = r.token;
    const m = mails.find(x => x.to === guest.email); assert.match(m.text, /bestätigt/); assert.ok(m.text.includes(`https://x.test/reservation.html#${token}`));
    assert.ok(mails.some(x => x.to === 'team@example.ch'));
  });
  await t.test('fills the floor, then is full', async () => {
    assert.equal((await book()).http, 201);
    assert.equal((await book()).http, 409);
    const z = (await free()).zeiten; assert.ok(!z.includes('17:30') && !z.includes('20:45') && !z.includes('19:00'));
    assert.equal((await book({ etage: 'eg' })).http, 201, 'the other floor is separate');
  });
  await t.test('guest cancels, places are free again', async () => {
    assert.equal((await call('POST', '/api/reservation', { token })).stornierbar, true);
    assert.equal((await call('POST', '/api/reservation/stornieren', { token })).status, 'storniert');
    const n = mails.length; assert.equal((await call('POST', '/api/reservation/stornieren', { token })).status, 'storniert'); assert.equal(mails.length, n, 'no second mail');
    assert.ok((await free()).zeiten.includes('19:00'));
    assert.equal((await call('POST', '/api/reservation', { token: 'f'.repeat(48) })).code, 'token');
  });
  await t.test('refuses late cancelling', async () => {
    const r = await book({ datum: '2027-02-04' }); now = { day: '2027-02-04', min: 16 * 60 + 1 };
    assert.equal((await call('POST', '/api/reservation/stornieren', { token: r.token })).code, 'frist'); now = { day: '2027-02-02', min: 600 };
  });
  await t.test('20 guests at the same moment get the 4 places, never more', async () => {
    const r = await Promise.all(Array.from({ length: 20 }, () => book({ datum: '2027-02-05' })));
    assert.equal(r.filter(x => x.http === 201).length, 2); assert.equal(r.filter(x => x.http === 409).length, 18);
  });
  await t.test('rejects bad input', async () => {
    for (const [o, code] of [[{ etage: 'constructor' }, 'etage'], [{ datum: '2027-02-31' }, 'datum'], [{ personen: 0 }, 'personen'], [{ personen: 7 }, 'personen'], [{ email: 'x' }, 'email'], [{ name: ' ' }, 'name'], [{ telefon: '1' }, 'telefon'], [{ zeit: '19:07' }, 'zeit'], [{ website: 'spam' }, 'formular']]) assert.equal((await book(o)).code, code);
    assert.equal((await book({}, { type: 'text/plain' })).http, 415);
    let last; for (let i = 0; i < 11; i++) last = await book({ name: '' }, { ip: 'same' }); assert.equal(last.http, 429);
  });
  await t.test('team pages need the password', async () => {
    assert.equal((await call('GET', '/api/team/tag?datum=2027-02-05')).http, 401);
    assert.equal((await call('POST', '/api/team/reservieren', guest)).http, 401);
    assert.equal((await call('POST', '/api/team/login', { passwort: 'falsch' })).http, 401);
    cookie = 'team=9999999999999.' + '0'.repeat(64); assert.equal((await call('GET', '/api/team/tag?datum=2027-02-05')).http, 401, 'forged cookie');
    cookie = (await call('POST', '/api/team/login', { passwort: password })).headers.get('set-cookie').split(';')[0];
    const d = await call('GET', '/api/team/tag?datum=2027-02-05'); assert.equal(d.reservationen.length, 2);
    const p = await call('POST', '/api/team/reservieren', { etage: 'eg', datum: '2027-02-05', zeit: '18:00', personen: 8, name: 'Telefon' }); assert.equal(p.http, 201);
    assert.equal((await call('POST', '/api/team/stornieren', { id: d.reservationen[0].id })).ok, true);
    assert.equal((await call('GET', '/api/team/tag?datum=2027-02-05')).reservationen.filter(r => r.status === 'bestaetigt').length, 2);
  });
  await t.test('English guests get English answers and mails', async () => {
    assert.equal((await call('POST', '/api/reservieren?lang=en', { ...guest, name: '' })).fehler, 'Please enter a name.');
    const r = await call('POST', '/api/reservieren?lang=en', { ...guest, datum: '2027-02-06', email: 'en@example.ch' }); assert.equal(r.tag, 'Saturday, 6 February 2027');
    const m = mails.find(x => x.to === 'en@example.ch'); assert.match(m.text, /is confirmed/); assert.ok(m.text.includes(`https://x.test/en/reservation.html#${r.token}`));
    await call('POST', '/api/reservation/stornieren', { token: r.token }); assert.match(mails.findLast(x => x.to === 'en@example.ch').text, /is cancelled/);
  });
  await t.test('group requests are saved, shown to the team and closed', async () => {
    const g = { datum: '2027-03-05', personen: 20, etage: 'og', zeit: '19:00', name: 'Firma Test', firma: 'Test AG', email: 'g@example.ch', telefon: '052 000 00 01', nachricht: 'Hallo' };
    const ask = o => call('POST', '/api/anfrage', { ...g, ...o });
    assert.equal((await ask()).http, 201); assert.match(mails.find(m => /Gruppenanfrage/.test(m.subject)).text, /Test AG/);
    for (const [o, code] of [[{ personen: 2 }, 'personen'], [{ datum: '2027-01-05' }, 'datum'], [{ email: 'x' }, 'email'], [{ telefon: '1' }, 'telefon'], [{ name: '' }, 'name'], [{ website: 'x' }, 'formular']]) assert.equal((await ask(o)).code, code);
    const one = (await call('GET', '/api/team/anfragen')).anfragen; assert.equal(one.length, 1); assert.equal(one[0].company, 'Test AG');
    const was = cookie; cookie = ''; assert.equal((await call('GET', '/api/team/anfragen')).http, 401); assert.equal((await call('POST', '/api/team/anfrage-erledigt', { id: one[0].id })).http, 401); cookie = was;
    await call('POST', '/api/team/anfrage-erledigt', { id: one[0].id }); assert.equal((await call('GET', '/api/team/anfragen')).anfragen.length, 0);
  });
  // The editor: save a draft, then publish everything that is waiting.
  const inside = () => call('GET', '/api/team/inhalt');
  const save = async (teil, inhalt, version) => call('POST', '/api/team/entwurf', { teil, inhalt, version: version ?? (await inside()).stand[teil] ?? 0 });
  const publish = async () => call('POST', '/api/team/veroeffentlichen', { stand: (await inside()).stand });
  await t.test('a change is a draft until it is published', async () => {
    const before = await inside(); assert.deepEqual(before.stand, {}); assert.deepEqual(before.versionen, []); assert.equal((await publish()).code, 'leer');
    const texts = { ...before.inhalt.texts, ogName: 'Neuer Name', mailNote: 'Bitte klingeln.' };
    assert.equal((await save('texts', texts)).version, 1); assert.equal((await store.contents()).texts, undefined, 'not live yet');
    const n = await inside(); assert.equal(n.inhalt.texts.ogName, 'Neuer Name'); assert.deepEqual(n.stand, { texts: 1 });
    assert.equal((await save('texts', texts, 0)).code, 'version', 'an old copy must not overwrite');
    assert.equal((await call('POST', '/api/team/veroeffentlichen', { stand: { texts: 9 } })).code, 'version', 'nobody publishes what they have not seen');
    assert.equal((await save('texts', before.inhalt.texts)).version, 0, 'back to what is live: no draft left'); assert.deepEqual((await inside()).stand, {});
    await save('texts', texts); const p = await publish(); assert.equal(p.http, 200); assert.deepEqual(p.stand, {}); assert.equal(p.versionen.length, 2); assert.deepEqual(p.versionen[0].geaendert, ['texts']);
    const b = await book({ datum: '2027-03-10', email: 'note@example.ch' }); const m = mails.findLast(x => x.to === 'note@example.ch').text; assert.match(m, /Neuer Name \(Oben, 1\. OG\)/); assert.match(m, /Bitte klingeln/); await call('POST', '/api/reservation/stornieren', { token: b.token });
    const old = await call('POST', '/api/team/zurueck', { id: p.versionen[1].id }); assert.equal(old.inhalt.texts.ogName, first.texts.ogName); assert.equal((await store.contents()).texts.menu.ogName, 'Neuer Name', 'going back is a draft too');
    assert.equal((await call('POST', '/api/team/verwerfen', {})).inhalt.texts.ogName, 'Neuer Name'); assert.equal((await call('POST', '/api/team/zurueck', { id: 9999 })).http, 404);
    for (const k of ['constructor', 'draft:og', 'secret']) assert.equal((await save(k, {}, 0)).code, 'teil');
    const was = cookie; cookie = ''; for (const [m, path] of [['GET', 'inhalt'], ['POST', 'entwurf'], ['POST', 'veroeffentlichen'], ['POST', 'verwerfen'], ['POST', 'zurueck']]) assert.equal((await call(m, '/api/team/' + path, m === 'POST' ? {} : undefined)).http, 401); cookie = was;
  });
  await t.test('two people publishing at once: one wins', async () => {
    await save('partners', [{ name: 'A' }]); const { stand } = await inside();
    const r = await Promise.all([1, 2].map(() => call('POST', '/api/team/veroeffentlichen', { stand }))); assert.deepEqual(r.map(x => x.http).sort(), [200, 409]);
    await save('partners', []); await publish();
  });
  await t.test('opening hours, special days and rules: reservations follow', async () => {
    const free = async day => (await call('GET', `/api/zeiten?etage=og&datum=${day}&personen=2`)).zeiten;
    const { hours, rules } = (await inside()).inhalt; assert.ok((await free('2027-04-07')).includes('17:30')); assert.deepEqual(await free('2027-04-05'), []);
    const held = await book({ datum: '2027-04-07', zeit: '20:00' }); assert.equal(held.http, 201);
    const h = structuredClone(hours); h.og.mi = [['17:00', '19:00'], ['', '']]; h.og.mo = [['22:00', '01:00']]; h.closed = ['2027-04-08', '']; h.special = [{ day: '2027-04-09', og: [['12:00', '14:00']], eg: [] }];
    await save('hours', h); assert.ok((await free('2027-04-07')).includes('20:30'), 'a draft changes nothing for guests');
    const r = await publish(); assert.equal(r.ausserhalb.length, 1); assert.match(r.ausserhalb[0], /7\. April 2027, 20:00/);
    assert.deepEqual(await free('2027-04-07'), ['17:00', '17:15', '17:30']); assert.deepEqual(await free('2027-04-08'), []); assert.equal((await free('2027-04-05')).at(-1), '23:30'); assert.deepEqual(await free('2027-04-09'), ['12:00', '12:15', '12:30']);
    assert.equal((await book({ datum: '2027-04-08', zeit: '18:00' })).code, 'zeit');
    for (const d of [[['11:00', '']], [['11:10', '14:00']], [['14:00', '11:00']], [['11:00', '15:00'], ['14:00', '18:00']], 'x', [['25:00', '26:00']]]) assert.equal((await save('hours', { ...h, og: { ...h.og, di: d } })).code, 'inhalt', JSON.stringify(d));
    assert.equal((await save('hours', { ...h, closed: ['2027-02-30'] })).code, 'inhalt'); assert.equal((await save('hours', { ...h, special: [{ day: '' }] })).code, 'inhalt');
    const now = r.inhalt.hours, see = (kind, today, lang = 'de') => hoursHtml(now, 'og', kind, lang, { today, from: '2027-02-01', contact: 'k' });
    assert.match(see('today', '2027-04-07'), />Heute: 17:00 bis 19:00/); assert.match(see('today', '2027-04-08'), /geschlossen/); assert.match(see('today', '2027-04-09'), /12:00 bis 14:00/); assert.match(see('today', '2027-01-02'), /Ab 1\. Februar 2027 geöffnet/); assert.match(see('week', '2027-04-07', 'en'), /Closed on 8 April 2027/); assert.match(see('week', '2027-04-07'), /9\. April 2027: 12:00/);
    assert.match(hoursHtml({ og: {}, eg: {}, closed: [] }, 'og', 'week', 'de', {}), /folgt/); assert.equal(openingSpec(now).find(s => s.dayOfWeek === 'Wednesday').opens, '17:00');
    await save('hours', hours); assert.equal((await publish()).ausserhalb.length, 0);
    await save('rules', { ...rules, maxGuests: 4, ogSeats: 2 }); await publish();
    assert.equal((await book({ personen: 5 })).code, 'personen'); assert.equal((await call('GET', '/api/zeiten?etage=og&datum=2027-04-14&personen=3')).zeiten.length, 0);
    for (const bad of [{ maxGuests: 0 }, { cancelHours: 'x' }, { ogSeats: -1 }, { from: '' }]) assert.equal((await save('rules', { ...rules, ...bad })).code, 'inhalt');
    await save('rules', rules); await publish(); await call('POST', '/api/reservation/stornieren', { token: held.token });
  });
  await t.test('texts, partners, company and Google texts are checked', async () => {
    const { texts, legal } = (await inside()).inhalt;
    for (const bad of [{ introTitle: '' }, { ogName: ' ' }, { email: 'x' }, { phone: '12' }, { phone: '052 000 00 00 <b>' }, { instagram: 'https://example.ch/x' }, { facebook: 'javascript:alert(1)' }]) assert.equal((await save('texts', { ...texts, ...bad })).code, 'inhalt');
    await save('texts', { ...texts, introTitle: 'Titel <b>', introTitleEn: 'Title', introText: 'A\nB', introTextEn: '', instagram: 'instagram.com/hyakai' }); const t1 = (await inside()).inhalt.texts;
    assert.equal(textHtml(t1, 'introTitle', 'de'), 'Titel &lt;b&gt;'); assert.equal(textHtml(t1, 'introTitle', 'en'), 'Title'); assert.equal(textHtml(t1, 'introText', 'en'), 'A<br>B'); assert.match(textHtml(t1, 'buffetPrice', 'de'), /folgt/); assert.equal(t1.instagram, 'https://instagram.com/hyakai');
    for (const bad of [[{ name: '' }], [{ name: 'A', url: 'javascript:alert(1)' }], 'x']) assert.equal((await save('partners', bad)).code, 'inhalt');
    await save('partners', [{ name: 'Test <b>', url: 'www.example.ch' }]); const p = (await inside()).inhalt.partners; assert.equal(p[0].url, 'https://www.example.ch/'); assert.ok(partnersHtml(p, 'de').includes('Test &lt;b&gt;')); assert.equal(partnersHtml([], 'de'), '');
    assert.equal((await save('legal', { ...legal, uid: '123' })).code, 'inhalt'); assert.equal((await save('legal', { ...legal, checked: true })).code, 'inhalt', 'an empty section cannot be marked as checked');
    assert.equal((await save('google', { home: { title: 'Mein Titel' } })).version, 1);
    await call('POST', '/api/team/verwerfen', {}); assert.deepEqual((await inside()).stand, {});
  });
  await t.test('own words reach the guest: messages and e-mails', async () => {
    await save('words', { ...first.words, errName: 'Wie heissen Sie?', offSubject: 'Schade, {name}' }); await publish(); assert.deepEqual(Object.keys((await store.contents()).words.menu).sort(), ['errName', 'offSubject']);
    assert.equal((await call('POST', '/api/reservieren', { etage: 'eg', datum: '2027-02-20', personen: 2, zeit: '18:00', email: 'a@b.ch', telefon: '0791234567' })).fehler, 'Wie heissen Sie?');
    const r = await call('POST', '/api/reservieren', { etage: 'eg', datum: '2027-02-20', personen: 2, zeit: '18:00', name: 'Ada', email: 'ada@b.ch', telefon: '0791234567' }); assert.equal(r.http, 201, r.fehler); assert.match(r.ort, /Unten, EG/);
    const m = mails.filter(m => m.to === 'ada@b.ch').at(-1); assert.match(m.text, /18:00 Uhr\n2 Personen\n\n/); assert.ok(!/\n{3}/.test(m.text)); assert.match(m.text, /Hyakai, Archplatz 2, 8400 Winterthur$/); assert.ok(!/[{}]/.test(m.text + m.subject));
    await call('POST', '/api/reservation/stornieren', { token: r.token }); assert.equal(mails.filter(m => m.to === 'ada@b.ch').at(-1).subject, 'Schade, Ada');
  });
  await t.test('photos', async () => {
    const bytes = Uint8Array.from([255, 216, 255, 224, 0, 200]), add = bild => call('POST', '/api/team/foto', { bild });
    const { id, http } = await add(Buffer.from(bytes).toString('base64')); assert.equal(http, 201);
    for (const bad of ['', '!!', Buffer.from('<svg>').toString('base64')]) assert.equal((await add(bad)).code, 'foto');
    await save('photos', { og: [{ id, alt: '"Saal"' }], egHero: { id, alt: 'Bar' } }); const p = (await publish()).inhalt.photos;
    assert.ok(photosHtml(p.og, 'de', x => x).includes('alt="&quot;Saal&quot;"')); assert.equal(photosHtml([], 'de'), ''); assert.equal(p.egHero.id, id);
    assert.equal((await save('photos', { og: [{ id, alt: '' }] })).code, 'inhalt'); assert.equal((await save('photos', { og: [{ id: 'x', alt: 'a' }] })).code, 'inhalt');
    await save('photos', { og: [], eg: [] }); await publish();
    const img = await app(new Request('https://x.test/api/foto?id=' + id)); assert.equal(img.status, 200, 'an earlier version still needs it'); assert.equal(img.headers.get('content-type'), 'image/jpeg'); assert.deepEqual(new Uint8Array(await img.arrayBuffer()), bytes);
    assert.equal((await app(new Request('https://x.test/api/foto?id=nope'))).status, 404);
    const was = cookie; cookie = ''; assert.equal((await add('')).http, 401); cookie = was;
  });
  await t.test('menus, buffet and events', async () => {
    const one = [{ title: 'A', items: [{ name: 'Test <b>', price: '18,5', text: 'x' }] }];
    await save('og', one); const menu = (await inside()).inhalt.og; assert.equal(menu[0].items[0].price, '18.50'); assert.ok(menuHtml(menu, 'de').includes('Test &lt;b&gt;'), 'names are shown as text, never as code');
    for (const bad of [[], 'x', [{ title: '', items: [] }], [{ title: 'A', items: [{ name: '' }] }], [{ title: 'A', items: [{ name: 'B', price: 'viel' }] }]]) assert.equal((await save('og', bad)).code, 'inhalt');
    const counter = buffetHtml([{ title: 'A', items: [{ name: 'Test <b>', text: '"><img>' }] }], 'de'); assert.ok(counter.includes('Test &lt;b&gt;') && !counter.includes('<img')); assert.equal(buffetHtml([{ title: 'A', items: [] }], 'en').match(/class="pot"/g).length, 28);
    await save('events', [{ title: 'Später', date: '2027-03-02', time: '18:30', floor: 'eg' }, { title: 'Früher <i>', date: '2027-02-10', floor: 'x' }]); const ev = (await inside()).inhalt.events;
    assert.deepEqual(ev.map(e => [e.title, e.floor]), [['Früher <i>', ''], ['Später', 'eg']]);
    for (const bad of [[{ title: '', date: '2027-02-10' }], [{ title: 'A', date: '2027-02-30' }], [{ title: 'A', date: '2027-02-10', time: '25:00' }]]) assert.equal((await save('events', bad)).code, 'inhalt');
    const show = (day, lang = 'de') => eventsHtml(comingEvents(ev, day), lang, { floors: { eg: 'BOTTEGA' } });
    assert.match(show('2027-02-10'), /Früher &lt;i&gt;[^]*18:30 Uhr, BOTTEGA/); assert.ok(!show('2027-02-11').includes('Früher')); assert.equal(show('2027-03-03'), ''); assert.match(show('2027-02-11', 'en'), /March 2027/);
    await save('events', []); assert.deepEqual((await publish()).inhalt.events, [], 'removing the last event works');
  });
  await store.close?.();
});
test('Winterthur time, summer and winter', () => {
  assert.deepEqual(zurichNow(new Date('2027-02-01T23:30:00Z')), { day: '2027-02-02', min: 30 });
  assert.deepEqual(zurichNow(new Date('2027-07-01T10:00:00Z')), { day: '2027-07-01', min: 720 });
});
const draw = (lang, edit, d = liveContent(first, {}, cfg)) => { const s = site({ c, d, logo: '', lang, edit, siteUrl: 'https://x.test/' }); return s.pages.filter(([k]) => !['team', 'karte'].includes(k)).map(([k]) => [k, s.full(k)]); };
test('every text and picture guests see can be pressed in the editor', () => {
  const VOID = /^(br|img|input|meta|link|source|path|circle|hr)$/, d = liveContent(first, { hours: { og: { mo: [['11:00', '14:00']] }, eg: { mo: [['11:00', '14:00']] }, closed: [] } }, cfg), marks = new Set();
  for (const lang of ['de', 'en']) for (const state of [liveContent(first, {}, { ...cfg, placeholder: true }), d]) for (const [k, html] of draw(lang, true, state)) {
    const inside = [];
    for (const m of html.slice(html.indexOf('<body')).replace(/<script[^]*?<\/script>/g, '').matchAll(/<(\/?)([a-z0-9-]+)([^>]*?)(\/?)>|([^<]+)/gi)) {
      const [, close, tag, attrs, alone, words] = m, on = /data-edit|class="(ed-tag|skip)"/.test(attrs ?? ''); for (const [, p] of (attrs ?? '').matchAll(/data-edit="([^"]+)"/g)) marks.add(p);
      if (words) assert.ok(inside.some(Boolean) || !/\p{L}{2}/u.test(words) || words.trim() === 'Muster', `${lang}/${k}: ${words.trim()}`);
      else if (close) inside.pop(); else if (tag === 'img') assert.ok(on || inside.some(Boolean), `${lang}/${k}: ${attrs}`); else if (!alone && !VOID.test(tag)) inside.push(on);
    }
  }
  for (const k of Object.keys(first.texts).filter(k => !/En$|Alt$/.test(k))) assert.ok(marks.has('texts.' + k), k);
  for (const k of Object.keys(PARTS).filter(k => k !== 'google')) assert.ok([...marks].some(m => m.startsWith(k)), k);
  assert.ok(openItems(d).length > 5);
});
test('every page but the homepage has the way back, once', () => {
  for (const lang of ['de', 'en']) for (const edit of [false, true]) for (const [k, html] of draw(lang, edit)) assert.equal(html.split('data-back').length - 1, k === 'home' ? 0 : 1, `${lang}/${k}`);
});
test('no word is left behind when the team changes all of them, also hidden ones', () => {
  const mine = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, '§' + (String(v).match(/\{\w+\}/g) ?? []).join('')])), d = liveContent(first, { words: mine(first.words), texts: mine(first.texts), hours: { og: { mo: [['11:00', '14:00']] }, eg: {}, closed: ['2027-12-24'] } }, cfg);
  for (const lang of ['de', 'en']) for (const [k, html] of draw(lang, false, d)) {
    const body = html.slice(html.indexOf('<body')).replace(/<script[^]*?<\/script>/g, '');
    assert.ok(!/data-edit|ed-add|ed-later|undefined|\[object|\{\w+\}/.test(body), k);
    for (const [, name, v] of body.matchAll(/ (aria-label|title|alt|placeholder)="([^"]*)"/g)) assert.ok(!v || v.includes('§'), `${lang}/${k} ${name}: ${v}`);
    for (const w of Object.values(first.words)) if (w.length > 12) assert.ok(!body.includes(w), `${lang}/${k}: ${w}`);
  }
});
test('guests are told that bookings are only a test until the site opens', () => {
  for (const [lang, words] of [['de', 'kein echter Tisch'], ['en', 'No real table']]) for (const release of [false, true]) {
    const s = site({ c, d: liveContent(first, {}, cfg), logo: '', lang, release, siteUrl: 'https://x.test/' });
    for (const k of ['reservieren', 'gruppen']) { const html = s.full(k in s.auto ? k : s.pages.find(p => p[3].includes(k === 'gruppen' ? 'grp-form' : 'res-form'))[0]); assert.equal(html.includes(words), !release); assert.equal(html.includes(' data-test>'), !release); }
  }
});

test('hidden dishes stay in the menu and are not shown to guests', () => {
  const dish = (name, off) => ({ name, price: '9', ...(off && { off }) }), og = PARTS.og([{ title: 'A', items: [dish('Sichtbar'), dish('Verborgen', true)] }, { title: 'Leerer Teil', items: [dish('Weg', true)] }]);
  assert.equal(og[0].items[1].off, true); assert.ok(!('off' in og[0].items[0])); assert.ok(!('off' in PARTS.og([{ title: 'A', items: [dish('x', 'yes')] }])[0].items[0]));
  const page = draw('de', false, liveContent(first, { og, buffet: og }, cfg)).map(x => x[1]).join(''); assert.match(page, /Sichtbar/); assert.ok(!/Verborgen|Weg<|Leerer Teil/.test(page));
  const edit = draw('de', true, liveContent(first, { og: [{ title: 'A', items: [og[0].items[1], og[0].items[0]] }] }, cfg)).map(x => x[1]).join(''); assert.match(edit, /data-edit="og\.0\.1"><b>Sichtbar/, 'places keep their number');
});
test('events have pages of their own', () => {
  const ev = PARTS.events([
    { title: 'Über <b>', date: '2027-03-05', time: '18:00', end: '01:00', floor: 'eg', price: 'CHF 1', text: 'Eins\nZwei', book: 'none' }, { title: 'Über <b>', date: '2027-03-05' }, { id: 'alt', title: 'Neuer Name', titleEn: 'New name', date: '2020-01-01' }, { title: '日本', date: '2099-07-01', time: '19:00' }]);
  assert.deepEqual(ev.map(e => e.id), ['alt', 'ueber-b-2027-03-05-2', 'ueber-b-2027-03-05', 'event-2099-07-01']); assert.deepEqual(PARTS.events(ev), ev, 'saving again changes nothing');
  assert.equal(typeof PARTS.events([{ title: 'A', date: '2027-03-05', end: '20:00' }]), 'string'); assert.equal(typeof PARTS.events([{ title: 'A', date: '2027-03-05', photo: { id: 'x' } }]), 'string');
  const s = site({ c, d: liveContent(first, { events: ev }, cfg), logo: '', lang: 'de', release: true, siteUrl: 'https://x.test/' }), p = k => s.full(k);
  assert.match(p('event-alt'), /Dieser Event ist vorbei/); assert.match(p('event-alt'), /noindex/); assert.ok(!/datum=2020/.test(p('event-alt')));
  assert.match(p('event-event-2099-07-01'), /reservieren\.html\?datum=2099-07-01/); assert.ok(!/noindex/.test(p('event-event-2099-07-01'))); assert.match(p('event-event-2099-07-01'), /en\/event-event-2099-07-01\.html/);
  const list = p('events'); assert.ok(!list.includes('Neuer Name')); assert.ok(list.includes('href="event-event-2099-07-01.html"'));
  const map = s.sitemap(); assert.ok(map.includes('/events.html') && map.includes('event-event-2099-07-01') && !map.includes('event-alt') && !map.includes('karte'));
  const data = eventData(ev[2], 'de', { place: { '@context': 'x', name: 'Hyakai', url: 'u' }, url: 'u', image: 'i' }); assert.equal(data.startDate, '2027-03-05T18:00:00+01:00'); assert.equal(data.endDate, '2027-03-06T01:00:00+01:00');
  const none = site({ c, d: liveContent(first, { events: [] }, cfg), logo: '', lang: 'de', release: true, siteUrl: 'https://x.test/' }); assert.match(none.full('events'), /Zurzeit sind keine Events geplant/); assert.ok(!/class="events"/.test(none.full('home')));
});
test('changes are listed in plain words, and nothing is listed twice', () => {
  const live = liveContent(first, { og: PARTS.og([{ title: 'A', items: [{ name: 'Eins', price: '18.5' }, { name: 'Zwei' }, { name: 'Drei' }] }]) }, cfg), of = fn => { const now = structuredClone(live); fn(now); return changes(live, now).map(c => [c.what, c.was, c.now]); };
  assert.deepEqual(of(() => {}), []);
  assert.deepEqual(of(d => { d.og[0].items[0].price = '19.50'; }), [['Eins: Preis', 'CHF 18.50', 'CHF 19.50']]);
  assert.deepEqual(of(d => { d.og[0].items[1].off = true; }), [['Zwei: Sichtbar', 'sichtbar', 'ausgeblendet']]);
  assert.deepEqual(of(d => { d.og[0].items[1].name = 'Neu'; d.og[0].items.push({ name: 'Vier' }); }), [['Zwei: Name', 'Zwei', 'Neu'], ['Gericht neu', null, 'Vier']]);
  assert.deepEqual(of(d => { d.og[0].items.splice(0, 1); }), [['Gericht gelöscht', 'Eins', null]]); assert.deepEqual(of(d => { d.og[0].items.reverse(); }), [['Gericht: Reihenfolge', null, 'neu geordnet']]);
  assert.deepEqual(of(d => { d.hours.closed.push('2027-07-19', '2027-07-20', '2027-07-21'); }).map(x => x[2]), ['ganz geschlossen']); assert.equal(of(d => { d.texts.phone = '052 000 00 00'; d.words.reserve = 'Tisch'; }).length, 2);
  // Every part is covered: whatever differs, the team sees at least one line.
  const some = { og: d => { d.og.push({ title: 'B', items: [] }); }, buffet: d => { d.buffet[0].titleEn = 'x'; }, events: d => { d.events[0].title = 'x'; }, partners: d => { d.partners.push({ name: 'x' }); }, rules: d => { d.rules.ogSeats = 3; }, photos: d => { d.photos.shareHero = { id: 'x', alt: 'x' }; }, legal: d => { d.legal.sections[0].text = 'x'; }, google: d => { d.google.home = { title: 'x' }; } };
  for (const [k, fn] of Object.entries(some)) assert.ok(of(fn).length, k);
});
test('first content passes its own checks, so every form can be saved', () => { for (const k in PARTS) assert.notEqual(typeof PARTS[k](first[k]), 'string', k); });

test('words: checks and fallbacks', () => {
  assert.deepEqual(cleanWords(first.words), {}, 'only changes are kept'); assert.deepEqual(cleanWords({ reserve: ' Tisch  ', cancel: '', nope: 'x' }), { reserve: 'Tisch' });
  assert.match(cleanWords({ clock: '{uhr}' }), /\{zeit\}/); assert.match(cleanWords({ mailText: 'Hallo' }), /\{reservation\}/);
  assert.equal(speak({ reserve: '' }, 'de')('reserve'), 'Reservieren'); assert.equal(speak({ clock: '$& {zeit}' }, 'de')('clock', { zeit: '$1' }), '$& $1');
  const html = draw('de', false, liveContent(first, { words: { reserve: '<b>x', goodToKnow: '</script><i>' } }, cfg)).map(x => x[1]).join(''); assert.ok(html.includes('&lt;b&gt;x') && !html.includes('</script><i>'));
});
test('content saved by the older editor still works', () => {
  const d = liveContent(first, { texts: { introTitle: 'Alt' }, photos: { og: [], eg: [] }, hours: { og: {}, eg: {}, closed: [] } }, cfg);
  assert.equal(d.texts.introTitle, 'Alt'); assert.equal(d.texts.ogName, 'DINING ROOM'); assert.equal(d.photos.ogHero, null);
  const { ogSeats, egSeats, ...old } = first.rules; assert.equal(liveContent(first, { rules: { ...old, og: [{ id: 'O1', seats: 2 }, { id: 'O2', seats: 6 }] } }, cfg).rules.ogSeats, 8, 'tables from before become seats');
});

test('the list of changes keeps events apart by their address', () => {
  const now = liveContent(first, {}, cfg), live = structuredClone(now), e = (title, date, more) => ({ id: '', title, titleEn: '', date, time: '', end: '', floor: '', price: '', priceEn: '', text: '', textEn: '', photo: null, book: '', ...more });
  const photo = n => ({ id: `${n}0000000-0000-4000-8000-000000000000`, alt: 'x', altEn: '' });
  live.events = [e('Alt', '2027-02-10', { id: undefined }), e('Weg', '2027-02-20', { id: 'weg' }), e('Bild', '2027-02-21', { id: 'bild', photo: photo(1) })];
  now.events = PARTS.events([{ ...live.events[0], id: 'alt-2027-02-10', title: 'Umbenannt', date: '2027-04-01' }, e('Neu', '2027-02-20', { price: 'CHF 45' }), { ...live.events[2], photo: photo(2) }]);
  const list = changes(live, now).map(c => [c.what, c.was, c.now]);
  assert.deepEqual(list.map(c => c[0]).sort(), ['Alt: Datum', 'Alt: Name', 'Bild: Foto', 'Event gelöscht', 'Event neu']);
  assert.equal(list.find(c => c[0] === 'Event neu')[2], 'Neu, CHF 45');
  assert.equal(list.find(c => c[0] === 'Bild: Foto')[2], 'ein anderes eigenes Foto');
  now.events = PARTS.events([live.events[0], live.events[1], { ...live.events[2], title: 'Bild neu', photo: { ...photo(1), alt: 'Bild neu' } }]);
  assert.deepEqual(changes(live, now).map(c => c.what), ['Bild: Name']);
});

test('no limit of seats, and cancelling at any time', async () => {
  let now = { day: '2027-02-01', min: 600 }, ip = 0; const mails = [];
  const base = { ...cfg, maxGuests: 8, cancelHours: 0 }, own = firstContent(c, base); own.rules.ogSeats = 0;
  const app = createApp({ base, first: own, store: memoryStore(), mail: async m => { mails.push(m); }, team: teamLogin({ password, secret }), siteUrl: 'https://x.test/', clock: () => now });
  const call = async (method, url, body) => { const r = await app(new Request('https://x.test' + url, { method, headers: { 'content-type': 'application/json', origin: 'https://x.test' }, body: body && JSON.stringify(body) }), { ip: String(ip++) }); return r.json(); };
  let last; for (let n = 0; n < 9; n++) { last = await call('POST', '/api/reservieren', { etage: 'og', datum: '2027-02-02', personen: 8, zeit: '18:00', name: 'Gast', email: 'gast@example.com', telefon: '052 000 00 00' }); assert.ok(last.token, JSON.stringify(last)); }
  assert.ok((await call('GET', '/api/zeiten?etage=og&datum=2027-02-02&personen=8')).zeiten.includes('18:00'), 'never full');
  assert.match(mails[0].text, /Sie können sie jederzeit selbst stornieren:/);
  now = { day: '2027-02-02', min: 1081 }; assert.equal((await call('POST', '/api/reservation/stornieren', { token: last.token })).code, 'frist');
  now.min = 1080; assert.equal((await call('POST', '/api/reservation/stornieren', { token: last.token })).status, 'storniert');
  const page = (b, lang) => site({ c, d: liveContent(firstContent(c, b), {}, b), logo: '', lang, siteUrl: 'https://x.test/' }).full('reservieren');
  assert.match(page(base, 'de'), /können jederzeit selbst stornieren\. Ab 9 Personen/); assert.match(page(base, 'en'), /cancel online at any time\. For 9 guests/); assert.match(page(cfg, 'de'), /bis 3 Stunden vorher selbst stornieren/);
});
