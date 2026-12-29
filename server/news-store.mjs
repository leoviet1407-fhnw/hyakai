import { randomUUID } from 'node:crypto';
// The newsletter in PostgreSQL. src/news-memory.js does the same without a database.
export function newsStore({ query, isId }) {
  // Guests a newsletter is for: confirmed before it started, in its groups and language.
  const FOR = "p.confirmed is not null and (cardinality(n.groups) = 0 or p.groups && n.groups) and (n.lang = '' or p.lang = n.lang)";
  const WAIT = `${FOR} and p.confirmed <= n.started and not exists (select 1 from news_sends s where s.newsletter = n.id and s.person = p.id)`;
  const LIST = `select n.*, c.*, case when n.status in ('sendet', 'angehalten') then (select count(*)::int from news_people p where ${WAIT}) else 0 end as "left" from newsletters n, lateral (select count(*) filter (where s.status = 'sent')::int sent, count(*) filter (where s.status = 'refused')::int refused, count(*) filter (where s.status = 'sending')::int unclear,
    count(*) filter (where s.opened is not null and not s.auto)::int opened, count(*) filter (where s.opened is not null and s.auto)::int auto, count(*) filter (where cardinality(s.clicks) > 0)::int clicked, count(*) filter (where s.gone)::int gone from news_sends s where s.newsletter = n.id) c`;
  const iso = d => d?.toISOString() ?? '', news = ({ changed, plan, started, busy, ...r } = {}) => r.id && { ...r, changed: iso(changed), plan: iso(plan), started: iso(started), busy: !!busy && busy > new Date() };
  const person = r => ({ id: r.id, email: r.email, name: r.name, lang: r.lang, groups: r.groups, confirmed: iso(r.confirmed) });
  return {
    // Gives the guest's key, or nothing when they are on the list already.
    async newsAsk(p) { return (await query("insert into news_people (id, email, lang, token, groups) values ($1,$2,$3,$4,$5) on conflict (email) do update set lang = $3, asked = now() where news_people.confirmed is null returning token", [p.id, p.email, p.lang, p.token, p.groups])).rows[0]?.token; },
    async newsJoin(token) {
      const r = (await query('update news_people set confirmed = coalesce(confirmed, now()) where token = $1 returning email', [token])).rows[0];
      if (r) await query("delete from news_left where mark = encode(sha256(convert_to($1, 'UTF8')), 'hex')", [r.email]); return !!r;
    },
    // Also notes which newsletter it was that made the guest leave.
    async newsLeave(token) {
      const r = (await query('delete from news_people where token = $1 returning id, email', [token])).rows[0]; if (!r) return;
      await query("insert into news_left (mark) values (encode(sha256(convert_to($1, 'UTF8')), 'hex')) on conflict do nothing", [r.email]);
      await query("update news_sends set gone = true where id = (select id from news_sends where person = $1 and status = 'sent' order by at desc limit 1)", [r.id]);
    },
    async newsRemove(id) { if (!isId(id)) return; const r = (await query('select token from news_people where id = $1', [id])).rows[0]; if (r) await this.newsLeave(r.token); },
    // Contacts who agreed elsewhere. list: [{ email, name }]. Who has left stays out.
    async newsImport(list, group) {
      const r = await query(`with x as (select e, n, i, k from unnest($1::text[], $2::text[], $3::uuid[], $4::text[]) as t(e, n, i, k)), ok as (select * from x where not exists (select 1 from news_left l where l.mark = encode(sha256(convert_to(x.e, 'UTF8')), 'hex')))
        insert into news_people (id, email, name, groups, lang, token, confirmed) select i, e, n, array[$5::text], 'de', k, now() from ok
        on conflict (email) do update set name = coalesce(nullif(news_people.name, ''), excluded.name), confirmed = coalesce(news_people.confirmed, now()), groups = case when $5 = any(news_people.groups) then news_people.groups else news_people.groups || $5::text end returning (xmax = 0) as fresh`,
      [list.map(x => x.email), list.map(x => x.name), list.map(() => randomUUID()), list.map(x => x.token), group]);
      const fresh = r.rows.filter(x => x.fresh).length; return { fresh, known: r.rows.length - fresh, left: list.length - r.rows.length };
    },
    async newsPeople(q, limit) { return (await query("select * from news_people where confirmed is not null and ($1 = '' or strpos(email, lower($1)) > 0 or strpos(lower(name), lower($1)) > 0) order by confirmed desc, email limit $2", [q, limit])).rows.map(person); },
    async newsGroups() { return (await query('select g as name, count(*)::int n from news_people, unnest(groups) g where confirmed is not null group by g order by g')).rows; },
    async newsCount(groups = [], lang = '') { return (await query(`select count(*)::int n from news_people p, (select $1::text[] as groups, $2::text as lang) n where ${FOR}`, [groups, lang])).rows[0].n; },
    async newsSweep() { await query("delete from news_people where confirmed is null and asked < now() - interval '7 days'"); },
    async newsList() { return (await query(LIST + ' order by coalesce(n.started, n.plan) desc nulls first, n.changed desc')).rows.map(news); },
    async newsOne(id) { return isId(id) ? news((await query(LIST + ' where n.id = $1', [id])).rows[0]) : undefined; },
    // rev 0: a new one. Only drafts can be changed or deleted.
    async newsSave(n, rev) {
      if (!isId(n.id)) return false;
      const v = [n.id, n.subject, n.preview, n.named, JSON.stringify(n.blocks), n.groups, n.lang, n.name];
      return (rev ? await query("update newsletters set subject = $2, preview = $3, named = $4, blocks = $5, groups = $6, lang = $7, name = $8, changed = now(), rev = rev + 1 where id = $1 and rev = $9 and status = 'entwurf'", [...v, rev]) : await query('insert into newsletters (id, subject, preview, named, blocks, groups, lang, name, lock) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict do nothing', [...v, n.lock])).rowCount === 1;
    },
    async newsUnlock(id) { await query("update newsletters set lock = '' where id = $1 and lock = 'entwurf'", [id]); },
    async newsDrop(id) { if (isId(id)) await query("delete from newsletters where id = $1 and status = 'entwurf'", [id]); },
    async newsStart(id, rev) { return (await query("update newsletters set status = 'sendet', started = now(), plan = null where id = $1 and rev = $2 and status = 'entwurf' and lock = ''", [id, rev])).rowCount === 1; },
    async newsPlan(id, rev, at) { return (await query("update newsletters set status = 'geplant', plan = $3 where id = $1 and rev = $2 and status = 'entwurf' and lock = ''", [id, rev, at])).rowCount === 1; },
    async newsUnplan(id) { return (await query("update newsletters set status = 'entwurf', plan = null where id = $1 and status = 'geplant'", [id])).rowCount === 1; },
    async newsHalt(id, on, problem = '') { await query(`update newsletters set status = $2, problem = $3 where id = $1 and status = $4`, [id, on ? 'angehalten' : 'sendet', problem, on ? 'sendet' : 'angehalten']); },
    async newsProblem(id, problem) { await query('update newsletters set problem = $2 where id = $1', [id, problem]); },
    // Starts what is planned for now or earlier, and gives everything that is on its way.
    async newsDue() { await query("update newsletters set status = 'sendet', started = now() where status = 'geplant' and plan <= now()"); return (await query("select id from newsletters where status = 'sendet' order by started")).rows.map(r => r.id); },
    async newsBusy(id, seconds) { return (await query('update newsletters set busy = now() + make_interval(secs => $2) where id = $1 and (busy is null or busy < now())', [id, seconds])).rowCount === 1; },
    async newsFree(id) { await query('update newsletters set busy = null where id = $1', [id]); },
    // The next guest without this newsletter, marked at once, before the e-mail goes out.
    async newsNext(id) {
      return (await query(`with next as (insert into news_sends (id, newsletter, person, status) select $2, n.id, p.id, 'sending' from newsletters n, news_people p where n.id = $1 and n.status = 'sendet' and ${WAIT} order by p.confirmed, p.id limit 1 on conflict do nothing returning id, person)
        select next.id as send, p.email, p.name, p.lang, p.token from news_people p join next on next.person = p.id`, [id, randomUUID()])).rows[0];
    },
    async newsMark(send, status) { await query('update news_sends set status = $2 where id = $1', [send, status]); },
    async newsUnmark(sends) { await query('delete from news_sends where id = any($1::uuid[])', [sends]); },
    async newsDone(id) { await query("update newsletters set status = 'gesendet', problem = '' where id = $1 and status = 'sendet'", [id]); },
    async newsOpened(send, auto) { if (isId(send)) await query('update news_sends set auto = (opened is null or auto) and $2, opened = coalesce(opened, now()) where id = $1', [send, auto]); },
    // Which newsletter an e-mail belongs to. Noting the click comes second, so a wrong number changes nothing.
    async newsOfSend(send) { return isId(send) ? (await query('select n.id, n.blocks from newsletters n join news_sends s on s.newsletter = n.id where s.id = $1', [send])).rows[0] : undefined; },
    async newsClicked(send, link) { await query('update news_sends set auto = false, opened = coalesce(opened, now()), clicks = case when $2 = any(clicks) then clicks else clicks || $2::int end where id = $1', [send, link]); },
    async newsClicks(id) { return Object.fromEntries((await query('select k, count(*)::int n from news_sends, unnest(clicks) k where newsletter = $1 group by k', [id])).rows.map(r => [r.k, r.n])); },
    async newsReaders(id) { return (await query("select p.email, p.name, s.opened, s.auto, cardinality(s.clicks) > 0 as clicked from news_sends s join news_people p on p.id = s.person where s.newsletter = $1 and s.opened is not null order by s.auto, s.opened limit 500", [id])).rows.map(r => ({ ...r, opened: iso(r.opened) })); },
  };
}
