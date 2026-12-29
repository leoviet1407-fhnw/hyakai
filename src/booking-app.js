// The booking API: takes a web Request, returns a web Response. It knows nothing about the host.
// store: where bookings live · mail(message): sends an e-mail · team: who may use the staff pages.
import { freeTimes, canCancel, isDay, toMin, toTime, zurichNow } from './booking-core.js';
import { outside } from './hours.js';
import { PARTS, liveContent, rulesOf, same } from './content.js';
import { WORDS, speak, cancelTerm } from './words.js';
import { json, Problem, hash, newToken, text, isEmail, niceDay } from './booking-help.js';
import { deskRoutes } from './desk.js';
import { newsRoutes } from './news.js';

export function createApp({ base, first, store, mail, mails = true, team, siteUrl, notify, newsMail, newsPace, clock = () => zurichNow() }) {
  // mails: is there a mail service at all?
  // newsMail: sends the newsletter; without it nobody can sign up · newsPace: how fast, for tests
  // base: content/booking.json · first: the content until the team publishes its own (content.js). load() gives what applies right now.
  const FLOORS = ['og', 'eg'];
  const pick = (all, draft) => Object.fromEntries(Object.keys(PARTS).flatMap(k => { const x = (draft && all['draft:' + k]) || all[k]; return x ? [[k, x.menu]] : []; }));
  async function load() {
    const d = liveContent(first, pick(await store.contents()), base), of = lang => Object.fromEntries(FLOORS.map(k => [k, `${d.texts[k + 'Name']} (${(lang === 'en' && d.texts[k + 'WhereEn']) || d.texts[k + 'Where']})`]));
    return { d, cfg: rulesOf(base, d), names: { de: of('de'), en: of('en') }, say: { de: speak(d.words, 'de'), en: speak(d.words, 'en') } };
  }
  const view = ({ cfg, names }, r, lang) => ({ etage: r.floor, ort: names[lang === 'en' ? 'en' : 'de'][r.floor], name: r.name, datum: r.day, tag: niceDay(r.day, lang), zeit: toTime(r.start), personen: r.guests, status: r.status === 'storniert' ? 'storniert' : 'bestaetigt', stornierbar: canCancel(cfg, r, clock()) });
  const summary = ({ names, say }, r, lang = 'de') => `${names[lang][r.floor]}\n${niceDay(r.day, lang)}, ${say[lang]('clock', { zeit: toTime(r.start) })}\n${say[lang](r.guests === 1 ? 'person' : 'persons', { anzahl: r.guests })}`;
  // A letter to a guest, in the words the team chose. Gaps without content leave no empty lines.
  const letter = (now, r, kind, more) => {
    const { d: { texts: t }, say } = now, lang = r.lang === 'en' ? 'en' : 'de', vars = { restaurant: t.brand, absender: `${t.brand}, ${t.street}, ${t.city}`, name: r.name, reservation: summary(now, r, lang), frist: cancelTerm(say[lang], now.cfg.cancelHours), stunden: now.cfg.cancelHours, zusatz: (lang === 'en' && t.mailNoteEn) || t.mailNote, ...more };
    return post(r.email, say[lang](kind + 'Subject', vars).replace(/\n/g, ' '), say[lang](kind + 'Text', vars).replace(/\n{3,}/g, '\n\n').trim());
  };
  const post = async (to, subject, body) => { if (!to) return false; try { return await mail({ to, subject, text: body }) !== false; } catch (e) { console.error('mail failed:', e.message); return false; } };

  const linkOf = (r, token) => `${siteUrl}${r.lang === 'en' ? 'en/' : ''}reservation.html#${token}`;

  function ask(v) {
    const floor = v.etage, day = v.datum, guests = Number(v.personen);
    if (!FLOORS.includes(floor)) throw new Problem(400, 'etage', 'errFloor');
    if (!isDay(day)) throw new Problem(400, 'datum', 'errDate');
    if (!Number.isInteger(guests) || guests < 1 || guests > 500) throw new Problem(400, 'personen', 'errGuests');
    return { floor, day, guests };
  }
  // Free times for guests, without those the team has blocked.
  async function times(cfg, q) {
    const list = freeTimes(cfg, { ...q, now: clock() }, (await store.day(q.day)).filter(r => r.floor === q.floor)); if (!list.length) return list;
    const blocks = (await store.blocks(q.day)).filter(b => !b.floor || b.floor === q.floor);
    return list.filter(t => !blocks.some(b => t.start >= b.start && t.start < b.end));
  }

  async function book(body, lang) {
    const now = await load(), { cfg, names } = now, q = ask(body), name = text(body.name, 100), email = text(body.email, 200), phone = text(body.telefon, 40), wish = text(body.wuensche, 500);
    if (!name) throw new Problem(400, 'name', 'errName');
    if (!isEmail(email)) throw new Problem(400, 'email', 'errEmail');
    if (phone.replace(/\D/g, '').length < 7) throw new Problem(400, 'telefon', 'errPhone');
    if (q.guests > cfg.maxGuests) throw new Problem(400, 'personen', 'errTooBig', { personen: cfg.maxGuests });
    const start = /^\d\d:\d\d$/.test(body.zeit ?? '') ? toMin(body.zeit) : -1, token = newToken();
    const t = (await times(cfg, q)).find(x => x.start === start); if (!t) throw new Problem(409, 'zeit', 'errTaken');
    const r = { id: crypto.randomUUID(), ...q, start, end: t.end, name, email, phone, wish, note: '', source: 'online', status: 'bestaetigt', lang, tokenHash: await hash(token) };
    // Others may take the last places between looking and saving; then the store refuses it.
    if (!await store.add(r, cfg.floors[q.floor].seats)) throw new Problem(409, 'zeit', 'errTaken');
    const mailed = await letter(now, r, 'mail', { link: linkOf(r, token) });
    await post(notify, `Neue Reservation: ${q.day} ${toTime(start)}, ${q.guests} P., ${names.de[q.floor]}`, `${summary(now, r)}\n\n${name}\n${phone}\n${email}\n${wish}`);
    return json({ ...view(now, r, lang), token, mail: mailed }, 201);
  }
  async function byToken(body) {
    const r = /^[0-9a-f]{48}$/.test(body.token ?? '') && await store.byToken(await hash(body.token));
    if (!r) throw new Problem(404, 'token', 'errUnknown');
    return r;
  }
  async function cancelled(r, byGuest, tell = true) {
    if (!await store.cancel(r.id)) return;
    const now = await load(), { names } = now;
    if (tell) await letter(now, r, 'off');
    if (byGuest) await post(notify, `Storniert: ${r.day} ${toTime(r.start)}, ${r.guests} P., ${names.de[r.floor]}`, `${summary(now, r)}\n\n${r.name}`);
  }
  // Existing bookings stay valid when the hours change, so the team hears which ones no longer fit.
  async function gone() {
    const { cfg } = await load();
    return (await store.upcoming(clock().day)).filter(r => outside(cfg, r)).map(r => `${niceDay(r.day)}, ${toTime(r.start)}, ${r.name}`);
  }
  const limit = async (key, max, seconds) => { if (await store.hit(key, seconds) > max) throw new Problem(429, 'zu-viele', 'errOften'); };

  const desk = deskRoutes({ store, load, clock, letter, linkOf, mails, cancelled });
  const routes = {
    'GET /api/zeiten': async ({ q }) => json({ zeiten: (await times((await load()).cfg, ask(q))).map(t => toTime(t.start)) }),
    'POST /api/reservieren': async ({ body, ip, lang }) => {
      if (body.website) throw new Problem(400, 'formular', 'Das hat nicht geklappt.'); // hidden field that only bots fill in
      await limit('book:' + ip, 10, 600);
      return book(body, lang);
    },
    'POST /api/anfrage': async ({ body, ip, lang }) => {
      if (body.website) throw new Problem(400, 'formular', 'Das hat nicht geklappt.');
      await limit('group:' + ip, 5, 600);
      const { cfg, names } = await load(), day = body.datum, guests = Number(body.personen), r = { day, guests, floor: FLOORS.includes(body.etage) ? body.etage : '', time: /^\d\d:\d\d$/.test(body.zeit ?? '') ? body.zeit : '', name: text(body.name, 100), company: text(body.firma, 100), email: text(body.email, 200), phone: text(body.telefon, 40), message: text(body.nachricht, 1000), lang };
      if (!isDay(day) || day < clock().day || day < cfg.from) throw new Problem(400, 'datum', 'errGroupDate');
      if (!Number.isInteger(guests) || guests <= cfg.maxGuests || guests > 500) throw new Problem(400, 'personen', 'errGroupSmall', { personen: cfg.maxGuests + 1 });
      if (!r.name) throw new Problem(400, 'name', 'errName');
      if (!isEmail(r.email)) throw new Problem(400, 'email', 'errEmail');
      if (r.phone.replace(/\D/g, '').length < 7) throw new Problem(400, 'telefon', 'errPhone');
      await store.addRequest({ id: crypto.randomUUID(), ...r }); // saved first, so nothing is lost if the mail fails
      await post(notify, `Gruppenanfrage: ${day}, ${guests} P.`, `${niceDay(day)}${r.time ? `, ${r.time} Uhr` : ''}\n${guests} Personen\n${r.floor ? names.de[r.floor] : 'Etage offen'}\n\n${r.name}\n${r.company}\n${r.phone}\n${r.email}\n\n${r.message}`);
      return json({ tag: niceDay(day, lang), personen: guests }, 201);
    },
    'GET /api/team/anfragen': async () => json({ anfragen: (await store.requests()).map(r => ({ ...r, tag: niceDay(r.day) })) }),
    'POST /api/team/anfrage-erledigt': async ({ body }) => { await store.closeRequest(text(body.id, 40)); return json({ ok: true }); },
    'POST /api/reservation': async ({ body, lang }) => json(view(await load(), await byToken(body), lang)),
    'POST /api/reservation/stornieren': async ({ body, lang }) => {
      const r = await byToken(body), now = await load(), { cfg } = now;
      if (r.status !== 'storniert') {
        if (!canCancel(cfg, r, clock())) throw new Problem(409, 'frist', cfg.cancelHours ? 'errLate' : 'errBegun', { stunden: cfg.cancelHours });
        await cancelled(r, true);
      }
      return json(view(now, await byToken(body), lang));
    },
    'POST /api/team/login': async ({ body, ip }) => {
      await limit('login:' + ip, 10, 900);
      const cookie = await team.login(String(body.passwort ?? ''));
      if (!cookie) throw new Problem(401, 'passwort', 'Das Passwort stimmt nicht.');
      return json({ ok: true }, 200, { 'set-cookie': cookie });
    },
    'POST /api/team/logout': async () => json({ ok: true }, 200, { 'set-cookie': team.logout() }),
    ...desk,
    'GET /api/taeglich': async x => { await store.newsSweep(); return desk['GET /api/taeglich'](x); },
    ...newsRoutes({ store, load, mail: newsMail, limit, siteUrl, clock, ...newsPace }),
    // The editor. It works on a draft; guests see it after publishing. stand: which version of each draft part this is.
    'GET /api/team/inhalt': async () => json(await draft()),
    'POST /api/team/entwurf': async ({ body }) => {
      const k = body.teil, version = Number(body.version) || 0;
      if (!Object.hasOwn(PARTS, k)) throw new Problem(400, 'teil', 'Dieser Teil ist unbekannt.');
      const part = PARTS[k](body.inhalt); if (typeof part === 'string') throw new Problem(400, 'inhalt', part);
      // Back to what is live: then there is nothing to publish.
      const back = same(part, PARTS[k](liveContent(first, pick(await store.contents()), base)[k]));
      const next = back ? 0 : await store.saveMenu('draft:' + k, part, version);
      if (back ? !await store.drop('draft:' + k, version) : !next) throw new Problem(409, 'version', 'Jemand anderes hat das inzwischen geändert.');
      return json({ version: next });
    },
    'POST /api/team/veroeffentlichen': async ({ body }) => {
      const all = await store.contents(), stand = body.stand && typeof body.stand === 'object' ? body.stand : {}, keys = Object.keys(PARTS).filter(k => all['draft:' + k]);
      if (!keys.length) throw new Problem(409, 'leer', 'Es gibt nichts zu veröffentlichen.');
      const late = new Problem(409, 'version', 'Jemand anderes hat den Entwurf inzwischen geändert. Bitte schauen Sie ihn noch einmal an.');
      if (keys.some(k => all['draft:' + k].version !== stand[k])) throw late;
      const parts = Object.fromEntries(keys.map(k => [k, all['draft:' + k].menu]));
      if (!await store.publish(parts, Object.fromEntries(keys.map(k => [k, stand[k]])), keys)) throw late;
      if (parts.photos) await store.keepPhotos((await store.usedText()).match(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/g) ?? []);
      return json({ ...await draft(), ausserhalb: parts.hours || parts.rules ? await gone() : [] });
    },
    'POST /api/team/verwerfen': async () => { const all = await store.contents(); for (const k in PARTS) if (all['draft:' + k]) await store.drop('draft:' + k, all['draft:' + k].version); return json(await draft()); },
    // An earlier version becomes the draft, so it can be looked at before it goes live.
    'POST /api/team/zurueck': async ({ body }) => {
      const old = await store.version(Number(body.id) || 0); if (!old) throw new Problem(404, 'id', 'Diese Version gibt es nicht mehr.');
      const all = await store.contents(), now = liveContent(first, pick(all), base), then = liveContent(first, old, base);
      for (const k in PARTS) {
        const was = all['draft:' + k]?.version ?? 0;
        if (!same(now[k], then[k])) await store.saveMenu('draft:' + k, then[k], was); else if (was) await store.drop('draft:' + k, was);
      }
      return json(await draft());
    },
    // Photos arrive already made smaller by the browser, which also removes the place where they were taken.
    'POST /api/team/foto': async ({ body }) => {
      let data; try { data = Uint8Array.from(atob(String(body.bild ?? '')), x => x.charCodeAt(0)); } catch { data = []; }
      if (data[0] !== 0xff || data[1] !== 0xd8 || data[2] !== 0xff) throw new Problem(400, 'foto', 'Dieses Foto konnte nicht gelesen werden.');
      const id = crypto.randomUUID(); await store.addPhoto(id, data);
      return json({ id }, 201);
    },
    'GET /api/foto': async ({ q }) => {
      const data = /^[0-9a-f-]{36}$/.test(q.id ?? '') && await store.photo(q.id);
      if (!data) throw new Problem(404, 'foto', 'Dieses Foto gibt es nicht.');
      return new Response(data, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
    },
  };
  async function draft() {
    const all = await store.contents(), parts = d => Object.fromEntries(Object.keys(PARTS).map(k => [k, d[k]]));
    // live: what guests see now, so the editor can show what will change.
    return { inhalt: parts(liveContent(first, pick(all, true), base)), live: parts(liveContent(first, pick(all), base)), eigen: Object.keys(pick(all, true)), stand: Object.fromEntries(Object.keys(PARTS).filter(k => all['draft:' + k]).map(k => [k, all['draft:' + k].version])), versionen: (await store.versions()).map(v => ({ id: v.id, am: v.at, geaendert: v.changed })) };
  }

  return async function handle(request, { ip = '', agent = request.headers.get('user-agent') ?? '' } = {}) {
    const lang = new URL(request.url).searchParams.get('lang') === 'en' ? 'en' : 'de';
    try {
      const url = new URL(request.url), key = `${request.method} ${url.pathname}`, route = Object.hasOwn(routes, key) && routes[key];
      if (!route) throw new Problem(404, 'pfad', 'Nicht gefunden.');
      if (url.pathname.startsWith('/api/team/') && !/\/log(in|out)$/.test(url.pathname) && !await team.allowed(request)) throw new Problem(401, 'anmelden', 'Bitte melden Sie sich an.');
      let body = {};
      // Mail programs that leave the newsletter for a guest send a form; the address alone says which one.
      if (request.method === 'POST' && !(url.pathname === '/api/newsletter/abmelden' && url.searchParams.has('t'))) {
        // Requiring JSON also stops other websites from posting forms here.
        if (!request.headers.get('content-type')?.startsWith('application/json')) throw new Problem(415, 'format', 'Falsches Format.');
        const raw = await request.text();
        if (raw.length > ({ '/api/team/newsletter/import': 400000, '/api/team/newsletter/speichern': 60000, '/api/team/newsletter/ansicht': 60000, '/api/team/newsletter/test': 60000, '/api/team/entwurf': 300000, '/api/team/foto': 950000 }[url.pathname] ?? 10000)) throw new Problem(413, 'format', 'Zu gross.');
        try { body = JSON.parse(raw); } catch { throw new Problem(400, 'format', 'Falsches Format.'); }
        if (!body || typeof body !== 'object') throw new Problem(400, 'format', 'Falsches Format.');
      }
      return await route({ q: Object.fromEntries(url.searchParams), body, ip, lang, agent });
    } catch (e) {
      if (e instanceof Problem && !WORDS[e.message]) return json({ fehler: e.message, code: e.code, ...e.more }, e.status);
      if (!(e instanceof Problem)) console.error(e);
      const say = await load().then(now => now.say[lang], () => speak({}, lang)); // the first words, if the database is away
      return e instanceof Problem ? json({ fehler: say(e.message, e.vars), code: e.code }, e.status) : json({ fehler: say('errServer'), code: 'server' }, 500);
    }
  };
}
