import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { createApp } from '../src/booking-app.js';
import { memoryStore } from '../src/store-memory.js';
import { postgresStore } from '../server/store-postgres.mjs';
import { firstContent } from '../src/content.js';
import { readFileSync } from 'node:fs';

// The other tests use the same database at the same moment, so this one works in a corner of its own.
let url = process.env.TEST_DATABASE_URL;
if (url) { const db = new pg.Client(url); await db.connect(); await db.query('create schema if not exists desk'); await db.end(); url += (url.includes('?') ? '&' : '?') + 'options=' + encodeURIComponent('-c search_path=desk'); }
const all = d => Object.fromEntries(['so', 'mo', 'di', 'mi', 'do', 'fr', 'sa'].map(k => [k, d]));
const cfg = { from: '2027-02-01', stayMinutes: 120, lastStartBeforeClose: 90, stepMinutes: 15, maxGuests: 6, leadMinutes: 60, daysAhead: 90, cancelHours: 3, closedDays: [],
  floors: { og: { hours: all([['17:30', '22:00']]), seats: 10 }, eg: { hours: all([['17:00', '22:00']]), seats: 8 } } };
const c = JSON.parse(readFileSync(new URL('../content/site.json', import.meta.url))), first = firstContent(c, cfg);

for (const kind of ['memory', ...(url ? ['postgres'] : [])]) test('desk, ' + kind, async t => {
  const list = [], store = kind === 'memory' ? memoryStore({ list }) : await postgresStore(url);
  const age = async id => { if (kind === 'memory') { list.find(r => r.id === id).at = '2020-01-01T00:00:00Z'; return; } const db = new pg.Client(url); await db.connect(); await db.query("update reservations set created_at = '2020-01-01' where id = $1", [id]); await db.end(); };
  // Days nobody else in the tests uses.
  const D = '2028-03-03', NEXT = '2028-03-04';
  let now = { day: D, min: 1140 }, mailOk = true, open = true; const mails = [];
  const app = createApp({ base: cfg, first, store, mail: async m => { mails.push(m); return mailOk; }, siteUrl: 'https://x.test/', team: { allowed: () => open, login: () => null, logout: () => '' }, clock: () => now });
  const call = async (method, path, body) => { const r = await app(new Request('https://x.test' + path, { method, ...(body && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) }), { ip: String(Math.random()) }); return { http: r.status, ...(await r.json()) }; };
  const add = o => call('POST', '/api/team/reservieren', { etage: 'og', datum: D, zeit: '20:00', personen: 2, name: 'Test', ...o });
  const set = (r, o) => call('POST', '/api/team/aendern', { id: r.id, rev: r.rev, ...o });
  const day = async (d = D) => call('GET', '/api/team/tag?datum=' + d);
  const free = async (q = {}) => (await call('GET', '/api/zeiten?' + new URLSearchParams({ etage: 'og', datum: NEXT, personen: 2, ...q }))).zeiten;
  const guest = o => call('POST', '/api/reservieren', { etage: 'og', datum: NEXT, zeit: '19:00', personen: 2, name: 'Gast', email: 'g@desk.ch', telefon: '052 111 22 33', ...o });

  await t.test('everything needs the login', async () => {
    open = false; for (const [m, p] of [['GET', 'tag'], ['GET', 'suche'], ['POST', 'reservieren'], ['POST', 'aendern'], ['POST', 'stornieren'], ['POST', 'sperre'], ['POST', 'sperre-weg']]) assert.equal((await call(m, '/api/team/' + p, m === 'POST' ? {} : undefined)).http, 401, p); open = true;
  });
  let a;
  await t.test('adds guests; asks before closed or full times', async () => {
    a = await add({ telefon: '052 123 45 67' }); assert.equal(a.http, 201); assert.equal((await add({ personen: 8 })).http, 201);
    assert.deepEqual((await add({ zeit: '21:00' })).warnungen, ['voll']); assert.deepEqual((await add({ zeit: '10:00' })).warnungen, ['zu']); assert.equal((await add({ etage: 'eg' })).http, 201, 'the other floor is separate');
    assert.equal((await add({ zeit: '17:45' })).http, 201, 'before the others come'); assert.equal((await add({ zeit: '18:15' })).code, 'sicher', 'still there when the others come');
    assert.equal((await add({ zeit: '21:00', trotzdem: true })).http, 201);
    for (const [o, code] of [[{ etage: 'x' }, 'etage'], [{ datum: '2028-02-31' }, 'datum'], [{ datum: '2028-02-01' }, 'datum'], [{ zeit: '25:00' }, 'zeit'], [{ personen: 0 }, 'personen'], [{ name: '' }, 'name'], [{ email: 'x' }, 'email']]) assert.equal((await add(o)).code, code, JSON.stringify(o));
  });
  await t.test('changes, also by two people at once', async () => {
    assert.equal((await set({ ...a, rev: 0 }, { notiz: 'x' })).code, 'version'); a = await set(a, { notiz: 'Fensterplatz' }); assert.equal(a.notiz, 'Fensterplatz'); assert.equal(a.rev, 2);
    assert.equal((await set(a, { personen: 5 })).code, 'sicher'); a = await set(a, { personen: 1, zeit: '19:00' }); assert.equal(a.zeit, '19:00'); assert.equal(a.personen, 1);
    const r = await Promise.all([1, 2, 3].map(n => set(a, { notiz: 'n' + n }))); assert.deepEqual(r.map(x => x.http).sort(), [200, 409, 409]); a = r.find(x => x.http === 200);
  });
  await t.test('cancelled frees the places, and can be taken back', async () => {
    await call('POST', '/api/team/stornieren', { id: a.id }); let r = (await day()).reservationen.find(x => x.id === a.id); assert.equal(r.status, 'storniert'); r = await set(r, { status: 'bestaetigt', trotzdem: true }); assert.equal(r.status, 'bestaetigt');
    assert.equal((await day()).reservationen.reduce((n, x) => n + x.personen, 0), 15);
  });
  await t.test('blocked times stop guests online, not the team', async () => {
    await call('POST', '/api/team/sperre', { datum: NEXT, etage: 'og', von: '18:30', bis: '19:30', grund: 'Anlass' });
    const z = await free(); assert.ok(z.includes('18:15') && !z.includes('18:30') && !z.includes('19:15') && z.includes('19:30')); assert.ok((await free({ etage: 'eg' })).includes('19:00'));
    assert.equal((await guest()).code, 'zeit'); assert.equal((await add({ datum: NEXT, zeit: '19:00', personen: 4 })).http, 201);
    await call('POST', '/api/team/sperre-weg', { id: (await day(NEXT)).sperren[0].id }); assert.ok((await free()).includes('19:00'));
    await call('POST', '/api/team/sperre', { datum: NEXT }); assert.deepEqual(await free(), []); await call('POST', '/api/team/sperre-weg', { id: (await day(NEXT)).sperren[0].id });
    assert.equal((await call('POST', '/api/team/sperre', { datum: NEXT, von: '99:00' })).code, 'zeit');
    const r = await Promise.all(Array.from({ length: 6 }, (_, n) => guest({ email: `p${n}@desk.ch` }))); assert.equal(r.filter(x => x.http === 201).length, 3, '4 by the team and 6 online fill 10 places'); assert.ok(!(await free()).includes('19:00'));
  });
  await t.test('seats changed in the editor count once they are published', async () => {
    const set = async ogSeats => { const now = await call('GET', '/api/team/inhalt'); assert.equal((await call('POST', '/api/team/entwurf', { teil: 'rules', version: now.stand.rules ?? 0, inhalt: { ...now.inhalt.rules, ogSeats } })).http, 200); return (await call('GET', '/api/team/inhalt')).stand; };
    const before = (await call('GET', '/api/team/inhalt')).inhalt.rules.ogSeats, stand = await set(12); assert.ok(!(await free()).includes('19:00'), 'only a draft'); assert.equal((await call('POST', '/api/team/veroeffentlichen', { stand })).http, 200); assert.ok((await free()).includes('19:00'), 'two more places');
    await call('POST', '/api/team/veroeffentlichen', { stand: await set(before) }); assert.ok(!(await free()).includes('19:00'));
  });
  await t.test('search by name, phone and e-mail', async () => {
    const find = async q => (await call('GET', '/api/team/suche?q=' + encodeURIComponent(q))).treffer; assert.ok((await find('+41 52 123 45')).some(x => x.id === a.id)); assert.ok((await find('test')).length > 3); assert.equal((await find('p1@desk')).length <= 1, true); assert.equal((await find('%%')).length, 0);
  });
  await t.test('mails: changed by the team, with a link that works beside the first one', async () => {
    const o = await guest({ datum: '2028-03-07', email: 'mail@desk.ch' }), r = (await day('2028-03-07')).reservationen[0]; mails.length = 0;
    const m = await set(r, { zeit: '19:30', mail: true }); assert.equal(m.mail, true); assert.match(mails[0].subject, /geändert/); const link = /#([0-9a-f]{48})/.exec(mails[0].text)[1];
    for (const token of [o.token, link]) assert.equal((await call('POST', '/api/reservation', { token })).zeit, '19:30');
    await set(m, { notiz: 'x', mail: true }); assert.equal(mails.length, 1, 'a note is nothing to write about');
  });
  await t.test('reminder once, the day before, not for fresh bookings', async () => {
    const old = { id: crypto.randomUUID(), floor: 'eg', day: '2028-03-09', start: 1140, end: 1200, guests: 2, name: 'Alt', email: 'alt@desk.ch', phone: '', wish: '', note: '', source: 'online', status: 'bestaetigt', lang: 'en', tokenHash: crypto.randomUUID() };
    await store.add(old); mails.length = 0; now = { day: '2028-03-08', min: 660 };
    await call('GET', '/api/taeglich'); assert.equal(mails.length, 0, 'booked a moment ago');
    await age(old.id);
    now.min = 300; await call('GET', '/api/taeglich'); assert.equal(mails.length, 0, 'not at night'); now.min = 660;
    mailOk = false; await call('GET', '/api/taeglich'); mailOk = true; mails.length = 0;
    await Promise.all([call('GET', '/api/taeglich'), call('GET', '/api/taeglich')]); assert.equal(mails.length, 1); assert.match(mails[0].subject, /See you soon/);
  });
  await t.test('old bookings are deleted after the agreed time', async () => {
    now = { day: '2029-03-06', min: 100 }; await call('GET', '/api/taeglich'); assert.equal((await day(D)).reservationen.length, 0); assert.ok((await day('2028-03-07')).reservationen.length, 'not yet a year');
  });
  await store.close?.();
});
