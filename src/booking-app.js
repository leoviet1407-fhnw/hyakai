// The booking API: takes a web Request, returns a web Response. It knows nothing about the host.
// store: where bookings live · mail(message): sends an e-mail · team: who may use the staff pages.
import { freeTimes, slotsOf, canCancel, isDay, toMin, toTime, zurichNow } from './booking-core.js';
import { outside } from './hours.js';
import { PARTS, liveContent, rulesOf, same } from './content.js';

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
class Problem extends Error { constructor(status, code, text, english) { super(text); Object.assign(this, { status, code, english }); } }
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const hash = async t => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const text = (v, max) => typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max) : '';
const niceDay = (d, lang) => new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'de-CH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'));

export function createApp({ base, first, store, mail, team, siteUrl, notify, clock = () => zurichNow() }) {
  // base: content/booking.json · first: the content until the team publishes its own (content.js). load() gives what applies right now.
  const FLOORS = ['og', 'eg'], PLACE = { de: { og: 'Oben, 1. OG', eg: 'Unten, EG' }, en: { og: '1st floor', eg: 'Ground floor' } };
  const pick = (all, draft) => Object.fromEntries(Object.keys(PARTS).flatMap(k => { const x = (draft && all['draft:' + k]) || all[k]; return x ? [[k, x.menu]] : []; }));
  async function load() {
    const d = liveContent(first, pick(await store.contents()), base), of = lang => Object.fromEntries(FLOORS.map(k => [k, `${d.texts[k + 'Name']} (${PLACE[lang][k]})`]));
    return { d, cfg: rulesOf(base, d), names: { de: of('de'), en: of('en') } };
  }
  const view = (cfg, r, lang) => ({ etage: r.floor, name: r.name, datum: r.day, tag: niceDay(r.day, lang), zeit: toTime(r.start), personen: r.guests, status: r.status, stornierbar: canCancel(cfg, r, clock()) });
  const summary = (names, r, lang) => lang === 'en'
    ? `${names.en[r.floor]}\n${niceDay(r.day, 'en')}, ${toTime(r.start)}\n${r.guests} ${r.guests === 1 ? 'guest' : 'guests'}`
    : `${names.de[r.floor]}\n${niceDay(r.day)}, ${toTime(r.start)} Uhr\n${r.guests} ${r.guests === 1 ? 'Person' : 'Personen'}`;
  const post = async (to, subject, body) => { if (!to) return false; try { return await mail({ to, subject, text: body }) !== false; } catch (e) { console.error('mail failed:', e.message); return false; } };

  function ask(v) {
    const floor = v.etage, day = v.datum, guests = Number(v.personen);
    if (!FLOORS.includes(floor)) throw new Problem(400, 'etage', 'Bitte wählen Sie eine Etage.', 'Please choose a floor.');
    if (!isDay(day)) throw new Problem(400, 'datum', 'Bitte wählen Sie ein Datum.', 'Please choose a date.');
    if (!Number.isInteger(guests) || guests < 1 || guests > 500) throw new Problem(400, 'personen', 'Bitte geben Sie an, wie viele Personen kommen.', 'Please tell us how many guests are coming.');
    return { floor, day, guests };
  }
  const times = async (cfg, q, isTeam) => freeTimes(cfg, { ...q, now: clock(), team: isTeam }, await store.taken(q.floor, q.day));

  async function book(body, isTeam, lang) {
    const { d, cfg, names } = await load(), q = ask(body), note = (lang === 'en' && d.texts.mailNoteEn) || d.texts.mailNote, extra = note ? note + '\n\n' : '', name = text(body.name, 100), email = text(body.email, 200), phone = text(body.telefon, 40), wish = text(body.wuensche, 500);
    if (!name) throw new Problem(400, 'name', 'Bitte geben Sie einen Namen an.', 'Please enter a name.');
    if (email ? !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) : !isTeam) throw new Problem(400, 'email', 'Bitte prüfen Sie die E-Mail-Adresse.', 'Please check the email address.');
    if (!isTeam && phone.replace(/\D/g, '').length < 7) throw new Problem(400, 'telefon', 'Bitte prüfen Sie die Telefonnummer.', 'Please check the phone number.');
    if (!isTeam && q.guests > cfg.maxGuests) throw new Problem(400, 'personen', `Online sind bis ${cfg.maxGuests} Personen möglich. Bitte rufen Sie uns an.`, `You can book for up to ${cfg.maxGuests} guests online. Please call us.`);
    const start = /^\d\d:\d\d$/.test(body.zeit ?? '') ? toMin(body.zeit) : -1;
    const token = hex(crypto.getRandomValues(new Uint8Array(24)));
    // Another guest may take a table between looking and saving; the store refuses it, and we try again.
    for (let tries = 0; tries < 5; tries++) {
      const t = (await times(cfg, q, isTeam)).find(x => x.start === start);
      if (!t) break;
      for (const table of t.tables) {
        const r = { id: crypto.randomUUID(), ...q, start, end: t.end, table, name, email, phone, wish, source: isTeam ? 'team' : 'online', status: 'bestaetigt', lang, tokenHash: await hash(token) };
        if (!await store.add(r, slotsOf(cfg, t))) continue;
        const link = `${siteUrl}${lang === 'en' ? 'en/' : ''}reservation.html#${token}`;
        const mailed = lang === 'en'
          ? await post(email, 'Your reservation at Hyakai', `Hello ${name}\n\nYour reservation is confirmed.\n\n${summary(names, r, 'en')}\n\n${extra}You can cancel it yourself up to ${cfg.cancelHours} hours before:\n${link}\n\nWe look forward to seeing you.\nHyakai, Archplatz 2, 8400 Winterthur`)
          : await post(email, 'Ihre Reservation im Hyakai', `Guten Tag ${name}\n\nIhre Reservation ist bestätigt.\n\n${summary(names, r)}\n\n${extra}Sie können sie bis ${cfg.cancelHours} Stunden vorher selbst stornieren:\n${link}\n\nWir freuen uns auf Sie.\nHyakai, Archplatz 2, 8400 Winterthur`);
        if (!isTeam) await post(notify, `Neue Reservation: ${q.day} ${toTime(start)}, ${q.guests} P., ${names.de[q.floor]}`, `${summary(names, r)}\n\n${name}\n${phone}\n${email}\n${wish}\nTisch ${table}`);
        return json({ ...view(cfg, r, lang), tisch: isTeam ? table : undefined, token: isTeam ? undefined : token, mail: mailed }, 201);
      }
    }
    throw new Problem(409, 'zeit', 'Diese Zeit ist leider nicht mehr frei. Bitte wählen Sie eine andere.', 'Sorry, this time is no longer free. Please choose another one.');
  }
  async function byToken(body) {
    const r = /^[0-9a-f]{48}$/.test(body.token ?? '') && await store.byToken(await hash(body.token));
    if (!r) throw new Problem(404, 'token', 'Diese Reservation haben wir nicht gefunden.', 'We could not find this reservation.');
    return r;
  }
  async function cancelled(r, byGuest) {
    if (!await store.cancel(r.id)) return;
    const { names } = await load();
    if (r.lang === 'en') await post(r.email, 'Your reservation at Hyakai is cancelled', `Hello ${r.name}\n\nThis reservation is cancelled:\n\n${summary(names, r, 'en')}\n\nHyakai, Archplatz 2, 8400 Winterthur`);
    else await post(r.email, 'Ihre Reservation im Hyakai ist storniert', `Guten Tag ${r.name}\n\nDiese Reservation ist storniert:\n\n${summary(names, r)}\n\nHyakai, Archplatz 2, 8400 Winterthur`);
    if (byGuest) await post(notify, `Storniert: ${r.day} ${toTime(r.start)}, ${r.guests} P., ${names.de[r.floor]}`, `${summary(names, r)}\n\n${r.name}\nTisch ${r.table}`);
  }
  const limit = async (key, max, seconds) => { if (await store.hit(key, seconds) > max) throw new Problem(429, 'zu-viele', 'Zu viele Versuche. Bitte warten Sie ein paar Minuten.', 'Too many attempts. Please wait a few minutes.'); };

  const routes = {
    'GET /api/zeiten': async ({ q }) => json({ zeiten: (await times((await load()).cfg, ask(q))).map(t => toTime(t.start)) }),
    'POST /api/reservieren': async ({ body, ip, lang }) => {
      if (body.website) throw new Problem(400, 'formular', 'Das hat nicht geklappt.'); // hidden field that only bots fill in
      await limit('book:' + ip, 10, 600);
      return book(body, false, lang);
    },
    'POST /api/anfrage': async ({ body, ip, lang }) => {
      if (body.website) throw new Problem(400, 'formular', 'Das hat nicht geklappt.');
      await limit('group:' + ip, 5, 600);
      const { cfg, names } = await load(), day = body.datum, guests = Number(body.personen), r = { day, guests, floor: FLOORS.includes(body.etage) ? body.etage : '', time: /^\d\d:\d\d$/.test(body.zeit ?? '') ? body.zeit : '', name: text(body.name, 100), company: text(body.firma, 100), email: text(body.email, 200), phone: text(body.telefon, 40), message: text(body.nachricht, 1000), lang };
      if (!isDay(day) || day < clock().day || day < cfg.from) throw new Problem(400, 'datum', 'Bitte wählen Sie ein Datum ab der Eröffnung.', 'Please choose a date from our opening onwards.');
      if (!Number.isInteger(guests) || guests <= cfg.maxGuests || guests > 500) throw new Problem(400, 'personen', `Gruppenanfragen sind ab ${cfg.maxGuests + 1} Personen möglich.`, `Group requests start at ${cfg.maxGuests + 1} guests.`);
      if (!r.name) throw new Problem(400, 'name', 'Bitte geben Sie einen Namen an.', 'Please enter a name.');
      if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(r.email)) throw new Problem(400, 'email', 'Bitte prüfen Sie die E-Mail-Adresse.', 'Please check the email address.');
      if (r.phone.replace(/\D/g, '').length < 7) throw new Problem(400, 'telefon', 'Bitte prüfen Sie die Telefonnummer.', 'Please check the phone number.');
      await store.addRequest({ id: crypto.randomUUID(), ...r }); // saved first, so nothing is lost if the mail fails
      await post(notify, `Gruppenanfrage: ${day}, ${guests} P.`, `${niceDay(day)}${r.time ? `, ${r.time} Uhr` : ''}\n${guests} Personen\n${r.floor ? names.de[r.floor] : 'Etage offen'}\n\n${r.name}\n${r.company}\n${r.phone}\n${r.email}\n\n${r.message}`);
      return json({ tag: niceDay(day, lang), personen: guests }, 201);
    },
    'GET /api/team/anfragen': async () => json({ anfragen: (await store.requests()).map(r => ({ ...r, tag: niceDay(r.day) })) }),
    'POST /api/team/anfrage-erledigt': async ({ body }) => { await store.closeRequest(text(body.id, 40)); return json({ ok: true }); },
    'POST /api/reservation': async ({ body, lang }) => json(view((await load()).cfg, await byToken(body), lang)),
    'POST /api/reservation/stornieren': async ({ body, lang }) => {
      const r = await byToken(body), { cfg } = await load();
      if (r.status === 'bestaetigt') {
        if (!canCancel(cfg, r, clock())) throw new Problem(409, 'frist', `Online ist das nur bis ${cfg.cancelHours} Stunden vorher möglich. Bitte rufen Sie uns an.`, `Online you can cancel up to ${cfg.cancelHours} hours before. Please call us.`);
        await cancelled(r, true);
      }
      return json(view(cfg, await byToken(body), lang));
    },
    'POST /api/team/login': async ({ body, ip }) => {
      await limit('login:' + ip, 10, 900);
      const cookie = await team.login(String(body.passwort ?? ''));
      if (!cookie) throw new Problem(401, 'passwort', 'Das Passwort stimmt nicht.');
      return json({ ok: true }, 200, { 'set-cookie': cookie });
    },
    'POST /api/team/logout': async () => json({ ok: true }, 200, { 'set-cookie': team.logout() }),
    'GET /api/team/tag': async ({ q }) => {
      if (!isDay(q.datum)) throw new Problem(400, 'datum', 'Bitte wählen Sie ein Datum.');
      const { cfg } = await load();
      return json({ tag: niceDay(q.datum), reservationen: (await store.day(q.datum)).map(r => ({ ...view(cfg, r), id: r.id, bis: toTime(r.end), tisch: r.table, telefon: r.phone, email: r.email, wuensche: r.wish, quelle: r.source })) });
    },
    'GET /api/team/zeiten': async ({ q }) => json({ zeiten: (await times((await load()).cfg, ask(q), true)).map(t => toTime(t.start)) }),
    'POST /api/team/reservieren': async ({ body }) => book(body, true, 'de'),
    'POST /api/team/stornieren': async ({ body }) => {
      const r = await store.byId(String(body.id ?? ''));
      if (!r) throw new Problem(404, 'id', 'Diese Reservation haben wir nicht gefunden.');
      await cancelled(r, false);
      return json({ ok: true });
    },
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
      // Existing bookings stay valid, so the team hears which ones no longer fit.
      const { cfg } = await load(), fits = !parts.hours && !parts.rules ? [] : (await store.upcoming(clock().day)).filter(r => outside(cfg, r));
      return json({ ...await draft(), ausserhalb: fits.map(r => `${niceDay(r.day)}, ${toTime(r.start)}, ${r.name}, Tisch ${r.table}`) });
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
      if (!data) throw new Problem(404, 'foto', 'Dieses Foto gibt es nicht.', 'This photo does not exist.');
      return new Response(data, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
    },
  };
  async function draft() {
    const all = await store.contents(), d = liveContent(first, pick(all, true), base);
    return { inhalt: Object.fromEntries(Object.keys(PARTS).map(k => [k, d[k]])), eigen: Object.keys(pick(all, true)), stand: Object.fromEntries(Object.keys(PARTS).filter(k => all['draft:' + k]).map(k => [k, all['draft:' + k].version])), versionen: (await store.versions()).map(v => ({ id: v.id, am: v.at, geaendert: v.changed })) };
  }

  return async function handle(request, { ip = '' } = {}) {
    const lang = new URL(request.url).searchParams.get('lang') === 'en' ? 'en' : 'de';
    try {
      const url = new URL(request.url), key = `${request.method} ${url.pathname}`, route = Object.hasOwn(routes, key) && routes[key];
      if (!route) throw new Problem(404, 'pfad', 'Nicht gefunden.');
      if (url.pathname.startsWith('/api/team/') && !/\/log(in|out)$/.test(url.pathname) && !await team.allowed(request)) throw new Problem(401, 'anmelden', 'Bitte melden Sie sich an.');
      let body = {};
      if (request.method === 'POST') {
        // Requiring JSON also stops other websites from posting forms here.
        if (!request.headers.get('content-type')?.startsWith('application/json')) throw new Problem(415, 'format', 'Falsches Format.');
        const raw = await request.text();
        if (raw.length > ({ '/api/team/entwurf': 300000, '/api/team/foto': 950000 }[url.pathname] ?? 10000)) throw new Problem(413, 'format', 'Zu gross.');
        try { body = JSON.parse(raw); } catch { throw new Problem(400, 'format', 'Falsches Format.'); }
        if (!body || typeof body !== 'object') throw new Problem(400, 'format', 'Falsches Format.');
      }
      return await route({ q: Object.fromEntries(url.searchParams), body, ip, lang });
    } catch (e) {
      if (e instanceof Problem) return json({ fehler: (lang === 'en' && e.english) || e.message, code: e.code }, e.status);
      console.error(e);
      return json({ fehler: lang === 'en' ? 'That did not work. Please try again or call us.' : 'Das hat nicht geklappt. Bitte versuchen Sie es noch einmal oder rufen Sie uns an.', code: 'server' }, 500);
    }
  };
}
