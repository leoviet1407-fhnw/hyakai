import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import pg from 'pg';

// onPool: lets the host look after idle connections.
export async function postgresStore(url, onPool) {
  const pool = new pg.Pool({ connectionString: url, max: 5 }); onPool?.(pool);
  // The lock keeps two servers that start together from creating the tables at the same time.
  await pool.query('select pg_advisory_xact_lock(20270201);' + readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  const row = r => r && { id: r.id, floor: r.floor, day: r.day, start: r.start_min, end: r.end_min, guests: r.guests, table: r.table_id, name: r.name, email: r.email, phone: r.phone, wish: r.wish, source: r.source, status: r.status, lang: r.lang };
  async function transaction(work) {
    const c = await pool.connect();
    try { await c.query('begin'); const out = await work(c); await c.query('commit'); return out; }
    catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
  }
  return {
    async taken(floor, day) { return new Set((await pool.query('select table_id, slot from table_slots where floor = $1 and day = $2', [floor, day])).rows.map(r => `${r.table_id}|${r.slot}`)); },
    async add(r, slots) {
      try {
        return await transaction(async c => {
          await c.query('insert into reservations (id, floor, day, start_min, end_min, guests, table_id, name, email, phone, wish, source, status, token_hash, lang) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)',
            [r.id, r.floor, r.day, r.start, r.end, r.guests, r.table, r.name, r.email, r.phone, r.wish, r.source, r.status, r.tokenHash, r.lang]);
          await c.query('insert into table_slots (floor, table_id, day, slot, reservation_id) select $1, $2, $3, unnest($4::int[]), $5', [r.floor, r.table, r.day, slots, r.id]);
          return true;
        });
      } catch (e) { if (e.code === '23505' || e.code === '40P01') return false; throw e; } // taken by someone else a moment ago
    },
    async byToken(h) { return row((await pool.query('select * from reservations where token_hash = $1', [h])).rows[0]); },
    async byId(id) { return /^[0-9a-f-]{36}$/.test(id) ? row((await pool.query('select * from reservations where id = $1', [id])).rows[0]) : undefined; },
    async cancel(id) {
      return transaction(async c => {
        const done = (await c.query("update reservations set status = 'storniert' where id = $1 and status = 'bestaetigt'", [id])).rowCount === 1;
        if (done) await c.query('delete from table_slots where reservation_id = $1', [id]);
        return done;
      });
    },
    async day(d) { return (await pool.query('select * from reservations where day = $1 order by start_min, table_id', [d])).rows.map(row); },
    async menu(floor) { return (await pool.query('select version, menu from menus where floor = $1', [floor])).rows[0]; },
    async saveMenu(floor, menu, version) {
      const data = JSON.stringify(menu);
      const r = version === 0
        ? await pool.query('insert into menus (floor, version, menu) values ($1, 1, $2) on conflict do nothing returning version', [floor, data])
        : await pool.query('update menus set menu = $2, version = version + 1, updated_at = now() where floor = $1 and version = $3 returning version', [floor, data, version]);
      return r.rows[0]?.version ?? 0;
    },
    // The key that signs staff logins. Made once, on the first start.
    async secret() {
      await pool.query("insert into settings (key, value) values ('session', $1) on conflict do nothing", [randomBytes(32).toString('hex')]);
      return (await pool.query("select value from settings where key = 'session'")).rows[0].value;
    },
    async addPhoto(id, data) { await pool.query('insert into photos (id, data) values ($1, $2)', [id, Buffer.from(data)]); },
    async photo(id) { return (await pool.query('select data from photos where id = $1', [id])).rows[0]?.data; },
    // Removes photos that are no longer used. A day of patience protects one that somebody else is adding right now.
    async keepPhotos(ids) { await pool.query("delete from photos where not id = any($1::uuid[]) and created_at < now() - interval '1 day'", [ids]); },
    async addRequest({ id, ...data }) { await pool.query('insert into requests (id, data) values ($1, $2)', [id, JSON.stringify(data)]); },
    async requests() { return (await pool.query("select id, data from requests where not done order by data->>'day', created_at")).rows.map(r => ({ ...r.data, id: r.id })); },
    async closeRequest(id) { if (/^[0-9a-f-]{36}$/.test(id)) await pool.query('update requests set done = true where id = $1', [id]); },
    async hit(key, seconds) {
      await pool.query("delete from attempts where at < now() - interval '1 day'");
      await pool.query('insert into attempts (key) values ($1)', [key]);
      return (await pool.query('select count(*)::int n from attempts where key = $1 and at > now() - make_interval(secs => $2)', [key, seconds])).rows[0].n;
    },
    close: () => pool.end(),
  };
}
