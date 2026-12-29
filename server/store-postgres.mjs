import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { newsStore } from './news-store.mjs';
import { peak } from '../src/booking-core.js';

// onPool: lets the host look after idle connections.
export async function postgresStore(url, onPool) {
  const pool = new pg.Pool({ connectionString: url, max: 5, connectionTimeoutMillis: 8000 }); onPool?.(pool);
  pool.on('error', e => console.error('idle database connection:', e.message));
  // A sleeping database drops the first connections while it wakes up, so connecting is tried a few times. Queries are never repeated.
  async function connect() {
    for (let n = 1; ; n++) try { return await pool.connect(); } catch (e) { if (n === 5 || e.severity) throw e; await new Promise(r => setTimeout(r, 200 * n)); }
  }
  async function query(text, values) {
    const c = await connect(); let broken;
    try { return await c.query(text, values); } catch (e) { broken = !e.severity; throw e; } finally { c.release(broken); }
  }
  // The lock keeps two servers that start together from creating the tables at the same time.
  await query('select pg_advisory_xact_lock(20270201);' + readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  const row = r => r && { id: r.id, floor: r.floor, day: r.day, start: r.start_min, end: r.end_min, guests: r.guests, name: r.name, email: r.email, phone: r.phone, wish: r.wish, note: r.note, source: r.source, status: r.status, lang: r.lang, rev: r.rev, at: r.created_at.toISOString() };
  const isId = id => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);
  // Is there still place? One at a time per moment, so two guests cannot get the same last places.
  async function fits(c, r, seats) {
    await c.query('select pg_advisory_xact_lock(20270204)');
    const { rows } = await c.query('select start_min as start, end_min as end, guests, status from reservations where floor = $1 and day = $2 and id <> $3', [r.floor, r.day, r.id]);
    return peak(rows, r.start, r.end) + r.guests <= seats;
  }
  async function transaction(work) {
    const c = await connect();
    try { await c.query('begin'); const out = await work(c); await c.query('commit'); return out; }
    catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
  }
  return {
    // seats: how many guests the floor holds; without it, the reservation is saved even if the floor is full. Returns false when there is no place left.
    async add(r, seats) {
      return transaction(async c => {
        if (seats !== undefined && !await fits(c, r, seats)) return false;
        await c.query('insert into reservations (id, floor, day, start_min, end_min, guests, table_id, name, email, phone, wish, note, source, status, token_hash, lang) values ($1,$2,$3,$4,$5,$6,\'\',$7,$8,$9,$10,$11,$12,$13,$14,$15)',
          [r.id, r.floor, r.day, r.start, r.end, r.guests, r.name, r.email, r.phone, r.wish, r.note, r.source, r.status, r.tokenHash, r.lang]);
        return true;
      });
    },
    // undefined: somebody else has changed it meanwhile; false: no place left.
    async change(r, rev, seats) {
      return transaction(async c => {
        if (seats !== undefined && !await fits(c, r, seats)) return false;
        const done = await c.query('update reservations set floor = $3, day = $4, start_min = $5, end_min = $6, guests = $7, name = $8, email = $9, phone = $10, wish = $11, note = $12, status = $13, lang = $14, reminded = reminded and day = $4, rev = rev + 1 where id = $1 and rev = $2',
          [r.id, rev, r.floor, r.day, r.start, r.end, r.guests, r.name, r.email, r.phone, r.wish, r.note, r.status, r.lang]);
        return done.rowCount ? true : undefined;
      });
    },
    async addLink(id, h) { await query('update reservations set links = links || $2::text where id = $1', [id, h]); },
    async byToken(h) { return row((await query('select * from reservations where token_hash = $1 or $1 = any(links)', [h])).rows[0]); },
    async byId(id) { return isId(id) ? row((await query('select * from reservations where id = $1', [id])).rows[0]) : undefined; },
    async cancel(id) { return (await query("update reservations set status = 'storniert', rev = rev + 1 where id = $1 and status = 'bestaetigt'", [id])).rowCount === 1; },
    async day(d) { return (await query('select * from reservations where day = $1 order by start_min, created_at', [d])).rows.map(row); },
    async upcoming(d) { return (await query("select * from reservations where day >= $1 and status = 'bestaetigt' order by day, start_min", [d])).rows.map(row); },
    // The latest first. % and _ are ordinary letters here.
    async search(words) {
      const digits = words.replace(/\D/g, '').replace(/^(0041|41|0)/, '');
      return (await query("select * from reservations where strpos(lower(name), lower($1)) > 0 or strpos(lower(email), lower($1)) > 0 or ($2 <> '' and strpos(regexp_replace(phone, '\\D', '', 'g'), $2) > 0) order by day desc, start_min desc limit 60", [words, digits.length > 3 ? digits : ''])).rows.map(row);
    },
    async blocks(d) { return (await query('select id, floor, start_min, end_min, note from blocks where day = $1 order by start_min', [d])).rows.map(b => ({ id: b.id, floor: b.floor, start: b.start_min, end: b.end_min, note: b.note })); },
    async addBlock(b) { await query('insert into blocks (id, floor, day, start_min, end_min, note) values ($1,$2,$3,$4,$5,$6)', [b.id, b.floor, b.day, b.start, b.end, b.note]); },
    async dropBlock(id) { if (isId(id)) await query('delete from blocks where id = $1', [id]); },
    // Who gets a reminder now. Marked at once, so nobody gets two. Who has booked since yesterday needs none.
    async due(today, until) { return (await query("update reservations set reminded = true where day > $1 and day <= $2 and status = 'bestaetigt' and email <> '' and not reminded and created_at < now() - interval '20 hours' returning *", [today, until])).rows.map(row); },
    async notReminded(ids) { await query('update reservations set reminded = false where id = any($1::uuid[])', [ids]); },
    async sweep(limit) {
      await query('delete from reservations where day < $1', [limit]); await query("delete from requests where data->>'day' < $1", [limit]); await query('delete from blocks where day < $1', [limit]);
    },
    // Contents: one entry per part, { og: { version, menu } }. Drafts have the same names with 'draft:' in front.
    async contents() { return Object.fromEntries((await query('select floor, version, menu from menus')).rows.map(r => [r.floor, { version: r.version, menu: r.menu }])); },
    async saveMenu(floor, menu, version) {
      const data = JSON.stringify(menu);
      const r = version === 0
        ? await query('insert into menus (floor, version, menu) values ($1, 1, $2) on conflict do nothing returning version', [floor, data])
        : await query('update menus set menu = $2, version = version + 1, updated_at = now() where floor = $1 and version = $3 returning version', [floor, data, version]);
      return r.rows[0]?.version ?? 0;
    },
    async drop(floor, version) { return version === 0 || (await query('delete from menus where floor = $1 and version = $2', [floor, version])).rowCount === 1; },
    // Puts the drafts live, all or none, and remembers the result as a version. drafts: { og: its version }, parts: { og: content }.
    async publish(parts, drafts, changed) {
      const keep = (c, what) => c.query("insert into versions (changed, content) select $1, coalesce(jsonb_object_agg(floor, menu), '{}') from menus where floor not like 'draft:%'", [JSON.stringify(what)]);
      const stop = new Error('changed meanwhile');
      try {
        return await transaction(async c => {
          await c.query('select pg_advisory_xact_lock(20270202)'); // one publication at a time
          if (!(await c.query('select 1 from versions limit 1')).rowCount) await keep(c, []);
          for (const [k, v] of Object.entries(drafts)) if ((await c.query('delete from menus where floor = $1 and version = $2', ['draft:' + k, v])).rowCount !== 1) throw stop;
          for (const [k, v] of Object.entries(parts)) await c.query('insert into menus (floor, version, menu) values ($1, 1, $2) on conflict (floor) do update set menu = $2, version = menus.version + 1, updated_at = now()', [k, JSON.stringify(v)]);
          await keep(c, changed);
          await c.query('delete from versions where id not in (select id from versions order by id desc limit 50)');
          return true;
        });
      } catch (e) { if (e === stop) return false; throw e; }
    },
    async versions() { return (await query('select id, created_at, changed from versions order by id desc')).rows.map(r => ({ id: r.id, at: r.created_at.toISOString(), changed: r.changed })); },
    async version(id) { return (await query('select content from versions where id = $1', [id])).rows[0]?.content; },
    async usedText() { return JSON.stringify((await query('select menu x from menus union all select content from versions union all select blocks from newsletters')).rows); },
    // The key that signs staff logins. Made once, on the first start.
    async secret() {
      await query("insert into settings (key, value) values ('session', $1) on conflict do nothing", [randomBytes(32).toString('hex')]);
      return (await query("select value from settings where key = 'session'")).rows[0].value;
    },
    async addPhoto(id, data) { await query('insert into photos (id, data) values ($1, $2)', [id, Buffer.from(data)]); },
    async photo(id) { return (await query('select data from photos where id = $1', [id])).rows[0]?.data; },
    // Removes photos that are no longer used. A day of patience protects one that somebody else is adding right now.
    async keepPhotos(ids) { await query("delete from photos where not id = any($1::uuid[]) and created_at < now() - interval '1 day'", [ids]); },
    async addRequest({ id, ...data }) { await query('insert into requests (id, data) values ($1, $2)', [id, JSON.stringify(data)]); },
    async requests() { return (await query("select id, data from requests where not done order by data->>'day', created_at")).rows.map(r => ({ ...r.data, id: r.id })); },
    async closeRequest(id) { if (/^[0-9a-f-]{36}$/.test(id)) await query('update requests set done = true where id = $1', [id]); },
    // The opening party: its settings, and the answers of the guests.
    async party() { const r = (await query("select value from settings where key = 'party'")).rows[0]; return r && JSON.parse(r.value); },
    async saveParty(p) { await query("insert into settings (key, value) values ('party', $1) on conflict (key) do update set value = $1", [JSON.stringify(p)]); },
    async partyList() { return (await query('select email, name, coming, guests, day, start_time as start, lang, slot, diet, came, token, at from party_guests order by at desc, email')).rows.map(r => ({ ...r, at: r.at.toISOString() })); },
    // Returns nothing when saved, or how many places are left (in the arrival time, if that is what is full). The lock keeps two guests from taking the same last place.
    async partyAnswer(r, places, slotPlaces = 0) {
      return transaction(async c => {
        await c.query('select pg_advisory_xact_lock(20270203)');
        if ((places || slotPlaces) && r.coming) {
          const { n, s } = (await c.query('select coalesce(sum(guests), 0)::int n, coalesce(sum(guests) filter (where slot = $2), 0)::int s from party_guests where coming and email <> $1', [r.email, r.slot])).rows[0];
          for (const [max, taken, slot] of [[places, n, false], [slotPlaces, s, true]]) if (max && r.guests > max - taken) return { left: Math.max(0, max - taken), slot };
        }
        await c.query('insert into party_guests (email, name, coming, guests, day, lang, start_time, slot, diet) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict (email) do update set name = $2, coming = $3, guests = $4, day = $5, lang = $6, start_time = $7, slot = $8, diet = $9, came = false, at = now()', [r.email, r.name, r.coming, r.guests, r.day, r.lang, r.start, r.slot, r.diet]);
      });
    },
    async partyByToken(token) { return (await query('select email, name, coming, guests, day, start_time as start, slot, diet, token from party_guests where token = $1', [token])).rows[0]; },
    async partyCancel(token) { await query("update party_guests set coming = false, guests = 0, slot = '', diet = '', at = now() where token = $1 and coming", [token]); },
    async partyCame(email, came) { await query('update party_guests set came = $2 where email = $1', [email, came]); },
    // Deletes what guests wrote about food once their party day (or a later new one) is before the limit.
    async partySweep(day, limit) { await query("update party_guests set diet = '' where diet <> '' and day < $2 and $1 < $2", [day, limit]); },
    async partyRemove(email) { await query('delete from party_guests where email = $1', [email]); },
    ...newsStore({ query, isId }),
    async hit(key, seconds) {
      await query("delete from attempts where at < now() - interval '1 day'");
      await query('insert into attempts (key) values ($1)', [key]);
      return (await query('select count(*)::int n from attempts where key = $1 and at > now() - make_interval(secs => $2)', [key, seconds])).rows[0].n;
    },
    close: () => pool.end(),
  };
}
