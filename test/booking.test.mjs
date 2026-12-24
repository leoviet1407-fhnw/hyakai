import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/booking-app.js';
import { memoryStore } from '../src/store-memory.js';
import { postgresStore } from '../server/store-postgres.mjs';
import { teamLogin } from '../server/team.mjs';
import { menuHtml, buffetHtml, eventsHtml } from '../src/menu.js';
import { zurichNow, starts, toTime } from '../src/booking-core.js';
import { hoursHtml, partnersHtml, openingSpec, firstHours } from '../src/hours.js';
import { textHtml, photosHtml } from '../src/texts.js';

const all = d => Object.fromEntries(['so', 'mo', 'di', 'mi', 'do', 'fr', 'sa'].map(k => [k, d]));
const cfg = { from: '2027-02-01', stayMinutes: 120, lastStartBeforeClose: 90, stepMinutes: 15, maxGuests: 6, leadMinutes: 60, daysAhead: 90, cancelHours: 3, closedDays: ['2027-02-10'],
  floors: { og: { hours: { ...all([['17:30', '22:00']]), mo: [] }, tables: [{ id: 'O1', seats: 2 }, { id: 'O2', seats: 4 }] }, eg: { hours: all([['17:00', '22:00']]), tables: [{ id: 'E1', seats: 8 }] } } };
const secret = 'x'.repeat(32), password = 'lang-genug-123';

for (const kind of ['memory', ...(process.env.TEST_DATABASE_URL ? ['postgres'] : [])]) test(kind, async t => {
  const store = kind === 'memory' ? memoryStore() : await postgresStore(process.env.TEST_DATABASE_URL);
  let now = { day: '2027-02-02', min: 600 }; const mails = [];
  const app = createApp({ cfg, names: { de: { og: 'OG', eg: 'EG' }, en: { og: 'First floor', eg: 'Ground floor' } }, menus: { og: [{ title: 'Thai', items: [] }], eg: [{ title: 'Tapas', items: [] }], buffet: [{ title: 'Buffet', items: [] }], events: [], hours: firstHours(cfg), partners: [], texts: {}, photos: { og: [], eg: [] } }, store, mail: async m => { mails.push(m); }, notify: 'team@example.ch', siteUrl: 'https://x.test/', team: teamLogin({ password, secret }), clock: () => now });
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
    assert.deepEqual((await free({ personen: 5 })).zeiten, [], 'no table that big upstairs');
    now = { day: '2027-02-03', min: 18 * 60 + 5 }; assert.equal((await free()).zeiten[0], '19:15', 'needs an hour notice'); now = { day: '2027-02-02', min: 600 };
  });
  let token;
  await t.test('confirms at once, by screen and mail', async () => {
    const r = await book(); assert.equal(r.http, 201); assert.equal(r.zeit, '19:00'); token = r.token;
    const m = mails.find(x => x.to === guest.email); assert.match(m.text, /bestätigt/); assert.ok(m.text.includes(`https://x.test/reservation.html#${token}`));
    assert.ok(mails.some(x => x.to === 'team@example.ch')); assert.equal(r.tisch, undefined);
  });
  await t.test('uses the bigger table next, then is full', async () => {
    assert.equal((await book()).http, 201);
    assert.equal((await book()).http, 409);
    const z = (await free()).zeiten; assert.ok(!z.includes('17:30') && !z.includes('20:45') && !z.includes('19:00'));
    assert.equal((await book({ etage: 'eg' })).http, 201, 'the other floor is separate');
  });
  await t.test('guest cancels, table is free again', async () => {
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
  await t.test('20 guests at the same moment get 2 tables, never more', async () => {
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
    const p = await call('POST', '/api/team/reservieren', { etage: 'eg', datum: '2027-02-05', zeit: '18:00', personen: 8, name: 'Telefon' }); assert.equal(p.http, 201); assert.equal(p.tisch, 'E1');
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
  await t.test('team changes the opening hours, and reservations follow', async () => {
    const save = (karte, version, etage = 'hours') => call('POST', '/api/team/karte', { etage, version, karte });
    const free = async day => (await call('GET', `/api/zeiten?etage=og&datum=${day}&personen=2`)).zeiten;
    const { menu } = (await call('GET', '/api/team/karte')).hours; assert.ok((await free('2027-04-07')).includes('17:30')); assert.deepEqual(await free('2027-04-05'), []);
    const held = await call('POST', '/api/reservieren', { ...guest, etage: 'og', datum: '2027-04-07', zeit: '20:00', personen: 2 }); assert.equal(held.http, 201);
    menu.og.mi = [['17:00', '19:00'], ['', '']]; menu.og.mo = [['22:00', '01:00']]; menu.closed = ['2027-04-08', ''];
    const r = await save(menu, 0); assert.equal(r.version, 1); assert.equal(r.ausserhalb.length, 1); assert.match(r.ausserhalb[0], /7\. April 2027, 20:00/);
    assert.deepEqual(await free('2027-04-07'), ['17:00', '17:15', '17:30']); assert.deepEqual(await free('2027-04-08'), []); assert.equal((await free('2027-04-05')).at(-1), '23:30');
    assert.equal((await call('POST', '/api/reservieren', { ...guest, etage: 'og', datum: '2027-04-08', zeit: '18:00', personen: 2 })).code, 'zeit');
    for (const d of [[['11:00', '']], [['11:10', '14:00']], [['14:00', '11:00']], [['11:00', '15:00'], ['14:00', '18:00']], 'x', [['25:00', '26:00']]]) assert.equal((await save({ ...menu, og: { ...menu.og, di: d } }, 1)).code, 'karte', JSON.stringify(d));
    assert.equal((await save({ ...menu, closed: ['2027-02-30'] }, 1)).code, 'karte');
    const see = (kind, today, lang = 'de') => hoursHtml(r.menu, 'og', kind, lang, { today, from: '2027-02-01', contact: 'k' });
    assert.match(see('today', '2027-04-07'), />Heute: 17:00 bis 19:00/); assert.match(see('today', '2027-04-08'), /geschlossen/); assert.match(see('today', '2027-01-02'), /Ab 1\. Februar 2027 geöffnet/); assert.match(see('week', '2027-04-07', 'en'), /Closed on 8 April 2027/); assert.match(see('week', '2027-04-07'), /Donnerstag bis Sonntag/);
    assert.match(hoursHtml({ og: {}, eg: {}, closed: [] }, 'og', 'week', 'de', {}), /folgt/); assert.deepEqual(openingSpec(r.menu).find(s => s.dayOfWeek === 'Wednesday').opens, '17:00');
    await call('POST', '/api/reservation/stornieren', { token: held.token }); assert.equal((await save(firstHours(cfg), 1)).ausserhalb.length, 0);
    const p = await save([{ name: 'Test <b>', url: 'www.example.ch' }], 0, 'partners'); assert.equal(p.menu[0].url, 'https://www.example.ch/');
    assert.ok(partnersHtml(p.menu, 'de').includes('Test &lt;b&gt;')); assert.equal(partnersHtml([], 'de'), '');
    for (const bad of [[{ name: '' }], [{ name: 'A', url: 'javascript:alert(1)' }], 'x']) assert.equal((await save(bad, 1, 'partners')).code, 'karte');
  });
  await t.test('team changes texts and photos', async () => {
    const save = (karte, version, etage) => call('POST', '/api/team/karte', { etage, version, karte });
    const texts = { introTitle: 'Titel <b>', introText: 'A\nB', ogAbout: 'o', egAbout: 'e', buffetDays: 'Mo', buffetHours: '11', introTitleEn: 'Title', phone: '052 000 00 00' };
    const r = await save(texts, 0, 'texts'); assert.equal(r.version, 1);
    assert.equal(textHtml(r.menu, 'introTitle', 'de'), 'Titel &lt;b&gt;'); assert.equal(textHtml(r.menu, 'introTitle', 'en'), 'Title'); assert.equal(textHtml(r.menu, 'introText', 'en'), 'A<br>B'); assert.match(textHtml(r.menu, 'buffetPrice', 'de'), /folgt/);
    for (const bad of [{ introTitle: '' }, { email: 'x' }, { phone: '12' }, { phone: '052 000 00 00 <b>' }]) assert.equal((await save({ ...texts, ...bad }, 1, 'texts')).code, 'karte');
    const bytes = Uint8Array.from([255, 216, 255, 224, 0, 200]), add = bild => call('POST', '/api/team/foto', { bild });
    const { id, http } = await add(Buffer.from(bytes).toString('base64')); assert.equal(http, 201);
    for (const bad of ['', '!!', Buffer.from('<svg>').toString('base64')]) assert.equal((await add(bad)).code, 'foto');
    const p = await save({ og: [{ id, alt: '"Saal"' }] }, 0, 'photos'); assert.equal(p.version, 1);
    assert.ok(photosHtml(p.menu.og, 'de', x => x).includes('alt="&quot;Saal&quot;"')); assert.equal(photosHtml([], 'de'), '');
    assert.equal((await save({ og: [{ id, alt: '' }] }, 1, 'photos')).code, 'karte'); assert.equal((await save({ og: [{ id: 'x', alt: 'a' }] }, 1, 'photos')).code, 'karte');
    const img = await app(new Request('https://x.test/api/foto?id=' + id)); assert.equal(img.headers.get('content-type'), 'image/jpeg'); assert.deepEqual(new Uint8Array(await img.arrayBuffer()), bytes);
    assert.equal((await app(new Request('https://x.test/api/foto?id=nope'))).status, 404);
    const was = cookie; cookie = ''; assert.equal((await add('')).http, 401); cookie = was;
  });
  await t.test('team edits the menu, safely', async () => {
    const save = (karte, version, etage = 'og') => call('POST', '/api/team/karte', { etage, version, karte });
    assert.equal((await call('GET', '/api/team/karte')).og.menu[0].title, 'Thai');
    const one = [{ title: 'A', items: [{ name: 'Test <b>', price: '18,5', text: 'x' }] }];
    const r = await save(one, 0); assert.equal(r.version, 1); assert.equal(r.menu[0].items[0].price, '18.50');
    assert.equal((await save(one, 0)).code, 'version', 'an old copy must not overwrite');
    assert.equal((await save(one, 1)).version, 2);
    for (const bad of [[], 'x', [{ title: '', items: [] }], [{ title: 'A', items: [{ name: '' }] }], [{ title: 'A', items: [{ name: 'B', price: 'viel' }] }]]) assert.equal((await save(bad, 2)).code, 'karte');
    assert.equal((await save(one, 0, 'constructor')).code, 'etage');
    assert.equal((await call('GET', '/api/team/karte')).og.version, 2);
    assert.ok(menuHtml(r.menu, 'de').includes('Test &lt;b&gt;'), 'names are shown as text, never as code');
    assert.equal((await save(one, 0, 'buffet')).version, 1); assert.equal((await call('GET', '/api/team/karte')).buffet.menu[0].items.length, 1);
    const counter = buffetHtml([{ title: 'A', items: [{ name: 'Test <b>', text: '"><img>' }] }], 'de'); assert.ok(counter.includes('Test &lt;b&gt;') && !counter.includes('<img')); assert.equal(buffetHtml([{ title: 'A', items: [] }], 'en').match(/class="pot"/g).length, 28);
    const ev = await save([{ title: 'Später', date: '2027-03-02', time: '18:30', floor: 'eg' }, { title: 'Früher <i>', date: '2027-02-10', floor: 'x' }], 0, 'events');
    assert.deepEqual(ev.menu.map(e => [e.title, e.floor]), [['Früher <i>', ''], ['Später', 'eg']]);
    for (const bad of [[{ title: '', date: '2027-02-10' }], [{ title: 'A', date: '2027-02-30' }], [{ title: 'A', date: '2027-02-10', time: '25:00' }]]) assert.equal((await save(bad, 1, 'events')).code, 'karte');
    const show = (day, lang = 'de') => eventsHtml(ev.menu, lang, day, { floors: { eg: 'Tapas' } });
    assert.match(show('2027-02-10'), /Früher &lt;i&gt;[^]*18:30 Uhr<br>Tapas/); assert.ok(!show('2027-02-11').includes('Früher')); assert.equal(show('2027-03-03'), ''); assert.match(show('2027-02-11', 'en'), /March 2027/);
    assert.equal((await save([], 1, 'events')).version, 2, 'removing the last event works');
    const was = cookie; cookie = ''; assert.equal((await save(one, 2)).http, 401); assert.equal((await call('GET', '/api/team/karte')).http, 401); cookie = was;
  });
  await store.close?.();
});
test('Winterthur time, summer and winter', () => {
  assert.deepEqual(zurichNow(new Date('2027-02-01T23:30:00Z')), { day: '2027-02-02', min: 30 });
  assert.deepEqual(zurichNow(new Date('2027-07-01T10:00:00Z')), { day: '2027-07-01', min: 720 });
});
