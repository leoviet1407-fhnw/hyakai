// The guest list of the opening party. Runs in memory, and on PostgreSQL too when TEST_DATABASE_URL is set.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createParty, partyIcs, partyTimes } from '../src/party.js';
import { memoryStore } from '../src/store-memory.js';
import { postgresStore } from '../server/store-postgres.mjs';

const OPEN = { open: true, day: '2027-03-06', from: '17:00', to: '23:00', until: '2027-03-01', perGuest: 4, places: 10 };
async function run(t, store) {
  let today = '2027-01-25', staff = true;
  const app = createParty({ store, team: { allowed: () => staff }, clock: () => ({ day: today, min: 600 }) });
  const call = async (method, path, body, ip = Math.random().toString()) => { const r = await app(new Request('https://x.test' + path, { method, ...(body && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) }), { ip }); return { status: r.status, ...await r.json() }; };
  const say = (email, coming, guests, more) => call('POST', '/api/party', { name: 'Anna Muster', email, coming, guests, ...more });
  const list = () => call('GET', '/api/team/party');
  await t.test('closed until the team opens it, and never without a date', async () => {
    assert.equal((await say('a@example.ch', true, 2)).status, 409);
    assert.equal((await call('POST', '/api/team/party', { ...OPEN, day: '' })).status, 400);
    assert.equal((await call('POST', '/api/team/party', { ...OPEN, until: '2027-03-07' })).status, 400);
    assert.equal((await call('POST', '/api/team/party', OPEN)).takes, true);
  });
  await t.test('looking at the page saves nothing', async () => { assert.equal((await call('GET', '/api/party')).takes, true); assert.equal((await call('GET', '/api/party')).full, false); assert.equal((await list()).answers.length, 0); });
  await t.test('the newest answer per address counts', async () => {
    assert.equal((await say('a@example.ch', true, 2)).status, 201); assert.equal((await say('A@Example.ch', true, 4)).status, 201);
    let l = await list(); assert.deepEqual([l.total, l.yes, l.no], [4, 1, 0]);
    await say('a@example.ch', false); l = await list(); assert.deepEqual([l.total, l.yes, l.no], [0, 0, 1]);
  });
  await t.test('refuses wrong details and bots', async () => {
    for (const [e, c, g, m] of [['a@example', true, 1], ['b@example.ch', true, 5], ['b@example.ch', true, 0], ['b@example.ch', true, 1.5], ['b@example.ch', 'yes', 1], ['b@example.ch', true, 1, { name: ' ' }], ['b@example.ch', true, 1, { website: 'x' }]]) assert.equal((await say(e, c, g, m)).status, 400);
    assert.equal((await list()).answers.length, 1);
  });
  await t.test('never more guests than places, even at the same moment', async () => {
    const all = await Promise.all(['c', 'd', 'e', 'f', 'g'].map(x => say(x + '@example.ch', true, 3))); assert.equal(all.filter(r => r.status === 201).length, 3);
    assert.match((await say('h@example.ch', true, 2)).fehler, /nur noch 1 /); assert.equal((await say('h@example.ch', true, 1)).status, 201);
    assert.match((await say('i@example.ch', true, 1)).fehler, /keinen Platz/); assert.equal((await say('i@example.ch', false)).status, 201);
    assert.equal((await list()).total, 10); assert.equal((await call('GET', '/api/party')).full, true);
  });
  await t.test('answers keep the date they were given for', async () => { const l = await call('POST', '/api/team/party', { ...OPEN, day: '2027-03-01' }); assert.ok(l.answers.every(r => r.day === '2027-03-06' && r.start === '17:00')); });
  await t.test('closes after the last day to answer', async () => { today = '2027-03-02'; assert.equal((await say('j@example.ch', false)).status, 409); today = '2027-01-25'; });
  await t.test('the list is for the team only', async () => {
    staff = false; assert.equal((await list()).status, 401); assert.equal((await call('POST', '/api/team/party', OPEN)).status, 401); assert.equal((await call('POST', '/api/team/party/remove', { email: 'c@example.ch' })).status, 401);
    staff = true; const n = (await list()).answers.length; assert.equal((await call('POST', '/api/team/party/remove', { email: 'a@example.ch' })).answers.length, n - 1);
  });
  await t.test('slows down after twenty tries', async () => { let r; for (let i = 0; i < 21; i++) r = await call('POST', '/api/party', {}, 'same'); assert.equal(r.status, 429); });
}
test('calendar entry: right times in winter and summer, past midnight, and without an end', () => {
  const at = o => partyTimes({ day: '2027-03-06', from: '17:00', to: '', ...o });
  assert.deepEqual(at({ to: '23:00' }), ['20270306T160000Z', '20270306T220000Z']);
  assert.deepEqual(at({ to: '01:30' }), ['20270306T160000Z', '20270307T003000Z']);
  assert.deepEqual(at({ day: '2027-07-01', from: '00:30' }), ['20270630T223000Z', '20270630T223000Z']);
  assert.ok(!partyIcs({ day: '2027-03-06', from: '17:00', to: '' }, 'de').includes('DTEND'));
  const ics = partyIcs({ day: '2027-03-06', from: '17:00', to: '23:00' }, 'en'); assert.match(ics, /SUMMARY:Hyakai opening party\r\n/); assert.match(ics, /DTEND:20270306T220000Z\r\n/); assert.ok(ics.split('\r\n').every(l => Buffer.byteLength(l) <= 75));
});
test('party, in memory', t => run(t, memoryStore()));
test('party, on PostgreSQL', { skip: !process.env.TEST_DATABASE_URL }, async t => { const s = await postgresStore(process.env.TEST_DATABASE_URL); try { await run(t, s); } finally { await s.close(); } });
