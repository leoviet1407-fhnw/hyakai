// The team's side of the reservations: one list per day, blocked times, the rules, and the daily job.
// Every change carries `rev`, so two people cannot overwrite each other. A second look is asked for with the code 'sicher'.
import { isDay, toMin, toTime, addDays, spansOn, peak } from './booking-core.js';
import { PARTS } from './content.js';
import { json, Problem, hash, newToken, text, isEmail, niceDay } from './booking-help.js';

const FLOORS = ['og', 'eg'];

export function deskRoutes({ store, load, clock, letter, linkOf, mails, cancelled }) {
  const find = async id => { const r = await store.byId(String(id ?? '')); if (!r) throw new Problem(404, 'id', 'Diese Reservation haben wir nicht gefunden.'); return r; };
  const view = r => ({ id: r.id, rev: r.rev, etage: r.floor, datum: r.day, zeit: toTime(r.start), personen: r.guests, name: r.name, telefon: r.phone, email: r.email, wuensche: r.wish, notiz: r.note, quelle: r.source, status: r.status, lang: r.lang, am: r.at });
  const need = day => { if (!isDay(day)) throw new Problem(400, 'datum', 'Bitte wählen Sie ein Datum.'); return day; };

  // Puts what the team typed over what was there and checks it. was: the reservation before, or its first values.
  function read(cfg, body, was) {
    const r = { ...was }, has = k => body[k] !== undefined;
    if (has('etage')) r.floor = body.etage;
    if (!FLOORS.includes(r.floor)) throw new Problem(400, 'etage', 'Bitte wählen Sie eine Etage.');
    if (has('datum')) r.day = need(body.datum);
    if (has('zeit')) { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(body.zeit)) throw new Problem(400, 'zeit', 'Bitte wählen Sie eine Zeit.'); const long = r.end - r.start; r.start = toMin(body.zeit); r.end = r.start + long; }
    if (has('personen')) r.guests = Number(body.personen);
    if (!Number.isInteger(r.guests) || r.guests < 1 || r.guests > 500) throw new Problem(400, 'personen', 'Bitte geben Sie an, wie viele Personen kommen.');
    if (body.status === 'bestaetigt') r.status = 'bestaetigt'; // taking back a cancellation; cancelling has its own way, with a mail
    for (const [k, to, max] of [['name', 'name', 100], ['telefon', 'phone', 40], ['email', 'email', 200], ['wuensche', 'wish', 500], ['notiz', 'note', 1200]]) if (has(k)) r[to] = text(body[k], max);
    if (r.email && !isEmail(r.email)) throw new Problem(400, 'email', 'Bitte prüfen Sie die E-Mail-Adresse.');
    if (!r.name) throw new Problem(400, 'name', 'Bitte geben Sie einen Namen an.');
    if (has('lang')) r.lang = body.lang === 'en' ? 'en' : 'de';
    return r;
  }
  // Closed or full is allowed for the team, but worth a second look.
  const TEXTS = { zu: 'Um diese Zeit ist die Etage geschlossen.', voll: 'Um diese Zeit ist die Etage voll.' };
  const ask = list => new Problem(409, 'sicher', TEXTS[list[0]], null, { warnungen: list });
  async function unsure(cfg, r, body) {
    if (body.trotzdem) return;
    const list = [], others = (await store.day(r.day)).filter(x => x.floor === r.floor && x.id !== r.id);
    if (!spansOn(cfg, r.floor, r.day).some(([a, b]) => r.start >= a && r.start < b)) list.push('zu');
    if (peak(others, r.start, r.end) + r.guests > cfg.floors[r.floor].seats) list.push('voll');
    if (list.length) throw ask(list);
  }
  const seats = (cfg, r, body) => body.trotzdem ? undefined : cfg.floors[r.floor].seats;

  async function add(body) {
    const now = await load(), { cfg } = now, today = clock().day, token = newToken();
    const r = { ...read(cfg, body, { floor: '', day: today, start: 0, end: cfg.stayMinutes, guests: 0, name: '', phone: '', email: '', wish: '', note: '', lang: 'de', status: 'bestaetigt', source: 'team' }), id: crypto.randomUUID(), tokenHash: await hash(token) };
    if (r.day < today) throw new Problem(400, 'datum', 'Dieser Tag ist schon vorbei.');
    await unsure(cfg, r, body);
    if (!await store.add(r, seats(cfg, r, body))) throw ask(['voll']);
    const mailed = body.mail !== false && await letter(now, r, 'mail', { link: linkOf(r, token) });
    if (body.anfrage) await store.closeRequest(text(body.anfrage, 40));
    return json({ ...view(await store.byId(r.id)), mail: mailed }, 201);
  }
  async function change(body) {
    const now = await load(), { cfg } = now, was = await find(body.id), r = read(cfg, body, was);
    const late = () => new Problem(409, 'version', 'Jemand anderes hat diese Reservation inzwischen geändert.');
    if (body.rev !== undefined && body.rev !== was.rev) throw late();
    const moved = ['floor', 'day', 'start', 'guests'].some(k => r[k] !== was[k]), takes = moved || r.status !== was.status;
    if (takes) await unsure(cfg, r, body);
    const done = await store.change(r, was.rev, takes ? seats(cfg, r, body) : undefined);
    if (done === undefined) throw late(); if (!done) throw ask(['voll']);
    let mailed = false;
    if (body.mail && moved && r.status === 'bestaetigt' && r.email) { const token = newToken(); await store.addLink(r.id, await hash(token)); mailed = await letter(now, r, 'changed', { link: linkOf(r, token) }); }
    return json({ ...view(await store.byId(r.id)), mail: mailed });
  }

  return {
    'GET /api/team/tag': async ({ q }) => {
      const day = need(q.datum), { cfg, d } = await load(), [list, blocks, asks] = await Promise.all([store.day(day), store.blocks(day), store.requests()]);
      return json({
        datum: day, tag: niceDay(day), jetzt: clock(), ab: cfg.from, anfragen: asks.length,
        etagen: Object.fromEntries(FLOORS.map(k => [k, { name: d.texts[k + 'Name'], zeiten: spansOn(cfg, k, day) }])),
        sperren: blocks.map(b => ({ id: b.id, etage: b.floor, von: b.start, bis: b.end, grund: b.note })), reservationen: list.map(view),
      });
    },
    'GET /api/team/suche': async ({ q }) => { const words = text(q.q, 60); return json({ treffer: words.length < 2 ? [] : (await store.search(words)).map(view) }); },
    'POST /api/team/reservieren': async ({ body }) => add(body),
    'POST /api/team/aendern': async ({ body }) => change(body),
    'POST /api/team/stornieren': async ({ body }) => { await cancelled(await find(body.id), false, body.mail !== false); return json({ ok: true }); },
    // Blocked times stop online bookings only; the team can still add guests.
    'POST /api/team/sperre': async ({ body }) => {
      const day = need(body.datum), floor = FLOORS.includes(body.etage) ? body.etage : '', t = v => /^([01]\d|2[0-4]):[0-5]\d$/.test(v ?? '') ? toMin(v) : NaN;
      const start = body.von ? t(body.von) : 0; let end = body.bis ? t(body.bis) : 2880; if (body.bis && end <= start) end += 1440;
      if (Number.isNaN(start + end)) throw new Problem(400, 'zeit', 'Bitte prüfen Sie die Zeiten.');
      await store.addBlock({ id: crypto.randomUUID(), floor, day, start, end, note: text(body.grund, 100) }); return json({ ok: true }, 201);
    },
    'POST /api/team/sperre-weg': async ({ body }) => { await store.dropBlock(String(body.id ?? '')); return json({ ok: true }); },
    // Seats and booking rules. Saved at once, and kept as a version like everything the team publishes.
    'GET /api/team/regeln': async () => json({ regeln: (await load()).d.rules, stand: (await store.contents()).rules?.version ?? 0 }),
    'POST /api/team/regeln': async ({ body }) => {
      const rules = PARTS.rules(body.regeln); if (typeof rules === 'string') throw new Problem(400, 'inhalt', rules);
      const all = await store.contents(), stand = all.rules?.version ?? 0;
      if (Number(body.stand) !== stand) throw new Problem(409, 'version', 'Jemand anderes hat das inzwischen geändert. Bitte laden Sie die Seite neu.');
      await store.publish({ rules }, {}, ['rules']);
      if (all['draft:rules']) await store.drop('draft:rules', all['draft:rules'].version); // an older draft must not bring the old rules back
      return json({ regeln: rules, stand: stand + 1 });
    },
    // Once a day, from outside: reminders, and deleting what is too old. Calling it more often does no harm.
    'GET /api/taeglich': async () => {
      const now = await load(), { cfg } = now, t = clock(); let sent = 0;
      if (mails && cfg.remindDays && t.min >= 540 && t.min < 1200) {
        const due = await store.due(t.day, addDays(t.day, cfg.remindDays));
        for (const [n, r] of due.entries()) {
          const token = newToken(); await store.addLink(r.id, await hash(token));
          if (await letter(now, r, 'remind', { link: linkOf(r, token) })) sent++; else { await store.notReminded(due.slice(n).map(x => x.id)); break; } // the mail service is down: next time
        }
      }
      const limit = new Date(t.day + 'T00:00:00Z'); limit.setUTCMonth(limit.getUTCMonth() - cfg.keepMonths); await store.sweep(limit.toISOString().slice(0, 10));
      return json({ erinnert: sent });
    },
  };
}
