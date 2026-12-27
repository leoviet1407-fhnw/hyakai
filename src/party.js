// The guest list for the opening party: rules and API. Takes a web Request, returns a web Response, like booking-app.js.
// Opening a link never counts as an answer; only the button on the page does. One answer per e-mail address, the newest counts.
import { isDay, zurichNow } from './booking-core.js';

export const PARTY = { open: false, day: '', from: '', to: '', until: '', perGuest: 6, places: 0 }; // places 0: no limit
export const partyDay = (d, lang) => new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'de-CH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'));
// The party as a calendar entry. Times are written in UTC, so every calendar shows them right. The fixed UID lets a guest who adds it again replace the old entry.
const utc = (day, time, plus = 0) => {
  const guess = Date.parse(`${day}T${time}:00Z`) + plus * 864e5, seen = zurichNow(new Date(guess)), shift = Date.parse(seen.day + 'T00:00:00Z') + seen.min * 6e4 - guess;
  return new Date(guess - shift).toISOString().replace(/[-:]|\.\d+/g, '');
};
export const partyTimes = p => { const a = utc(p.day, p.from); return [a, p.to ? utc(p.day, p.to, p.to <= p.from ? 1 : 0) : a]; }; // no end known: only the start; an end before the start is after midnight
export function partyIcs(p, lang, now = Date.now()) {
  const [a, b] = partyTimes(p), en = lang === 'en';
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hyakai//Opening party//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT', 'UID:opening-party@hyakai.ch', `SEQUENCE:${Math.floor(now / 6e4)}`, `DTSTAMP:${new Date(now).toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART:${a}`, ...(b !== a ? [`DTEND:${b}`] : []), `SUMMARY:${en ? 'Hyakai opening party' : 'Eröffnungsfeier Hyakai'}`, 'LOCATION:Hyakai\\, Archhöfe\\, Archplatz 2\\, 8400 Winterthur', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
const SAY = {
  shut: ['Die Anmeldung ist geschlossen.', 'Sign-up is closed.'],
  answer: ['Bitte wählen Sie Ja oder Nein.', 'Please choose yes or no.'],
  name: ['Bitte geben Sie Ihren Namen an.', 'Please enter your name.'],
  email: ['Bitte prüfen Sie Ihre E-Mail-Adresse.', 'Please check your email address.'],
  guests: ['Bitte wählen Sie 1 bis {n} Personen.', 'Please choose 1 to {n} guests.'],
  full: ['Leider gibt es keinen Platz mehr.', 'Sorry, there are no places left.'],
  few: ['Leider sind nur noch {n} Plätze frei.', 'Sorry, only {n} places are left.'],
  often: ['Zu viele Versuche. Bitte warten Sie zehn Minuten.', 'Too many attempts. Please wait ten minutes.'],
  server: ['Das hat nicht geklappt. Bitte versuchen Sie es später noch einmal.', 'That did not work. Please try again later.'],
};
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
const text = (v, max) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '';
class Stop extends Error { constructor(status, key, n = '') { super(key); Object.assign(this, { status, n }); } }
const whole = (v, min, max) => Number.isInteger(Number(v)) && Number(v) >= min && Number(v) <= max;

export function createParty({ store, team, clock = () => zurichNow() }) {
  const settings = async () => ({ ...PARTY, ...await store.party() });
  const takes = p => p.open && clock().day <= (p.until || p.day);
  const view = async p => ({ full: p.places > 0 && (await store.partyList()).reduce((n, r) => n + (r.coming ? r.guests : 0), 0) >= p.places, day: p.day, from: p.from, to: p.to, until: p.until, perGuest: p.perGuest, takes: takes(p), cal: p.day && p.from ? partyTimes(p) : null });

  function check(b) {
    const p = { open: b.open === true, day: text(b.day, 10), from: text(b.from, 5), to: text(b.to, 5), until: text(b.until, 10), perGuest: Number(b.perGuest), places: Number(b.places || 0) };
    const bad = [p.day, p.until].some(d => d && !isDay(d)) || [p.from, p.to].some(t => t && !/^([01]\d|2[0-3]):[0-5]\d$/.test(t));
    if (bad) return 'Bitte prüfen Sie Datum und Zeit.';
    if (!whole(b.perGuest, 1, 50)) return 'Personen pro Antwort: 1 bis 50.';
    if (!whole(b.places || 0, 0, 5000)) return 'Plätze: 0 bis 5000.';
    if (p.until && p.day && p.until > p.day) return 'Die Antwortfrist liegt nach der Feier.';
    if (p.open && !(p.day && p.from)) return 'Zum Öffnen braucht es ein Datum und eine Beginnzeit.';
    return p;
  }
  async function list() {
    const p = await settings(), all = await store.partyList(), yes = all.filter(r => r.coming);
    return { settings: p, takes: takes(p), answers: all, total: yes.reduce((n, r) => n + r.guests, 0), yes: yes.length, no: all.length - yes.length };
  }
  const routes = {
    'GET /api/party': async () => json(await view(await settings())),
    'GET /api/party/kalender.ics': async ({ lang }) => {
      const p = await settings(); if (!p.day || !p.from) return json({ fehler: 'Nicht gefunden.' }, 404);
      return new Response(partyIcs(p, lang), { headers: { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': 'inline; filename="hyakai.ics"', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
    },
    'POST /api/party': async ({ body, ip, lang }) => {
      if (body.website) throw new Stop(400, 'server'); // hidden field that only bots fill in
      if (await store.hit('party:' + ip, 600) > 20) throw new Stop(429, 'often');
      const p = await settings(); if (!takes(p)) throw new Stop(409, 'shut');
      if (typeof body.coming !== 'boolean') throw new Stop(400, 'answer');
      const r = { coming: body.coming, name: text(body.name, 100), email: text(body.email, 200).toLowerCase(), guests: body.coming ? Number(body.guests) : 0, day: p.day, start: p.from, lang };
      if (!r.name) throw new Stop(400, 'name');
      if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(r.email)) throw new Stop(400, 'email');
      if (r.coming && !whole(body.guests, 1, p.perGuest)) throw new Stop(400, 'guests', p.perGuest);
      const left = await store.partyAnswer(r, p.places);
      if (left !== true) throw new Stop(409, left > 0 ? 'few' : 'full', left);
      return json({ coming: r.coming, name: r.name, guests: r.guests }, 201);
    },
    'GET /api/team/party': async () => json(await list()),
    'POST /api/team/party': async ({ body }) => {
      const p = check(body); if (typeof p === 'string') return json({ fehler: p }, 400);
      await store.saveParty(p); return json(await list());
    },
    'POST /api/team/party/remove': async ({ body }) => { await store.partyRemove(text(body.email, 200)); return json(await list()); },
  };
  return async function handle(request, { ip = '' } = {}) {
    const url = new URL(request.url), lang = url.searchParams.get('lang') === 'en' ? 'en' : 'de', key = `${request.method} ${url.pathname}`;
    try {
      if (!Object.hasOwn(routes, key)) return json({ fehler: 'Nicht gefunden.' }, 404);
      if (url.pathname.startsWith('/api/team/') && !await team.allowed(request)) return json({ fehler: 'Bitte melden Sie sich an.' }, 401);
      let body = {};
      if (request.method === 'POST') {
        // Requiring JSON also stops other websites from posting forms here.
        const raw = request.headers.get('content-type')?.startsWith('application/json') ? await request.text() : '';
        try { body = raw.length <= 10000 && JSON.parse(raw); } catch { body = null; }
        if (!body || typeof body !== 'object') return json({ fehler: 'Falsches Format.' }, 400);
      }
      return await routes[key]({ body, ip, lang });
    } catch (e) {
      if (!(e instanceof Stop)) console.error(e);
      const [de, en] = SAY[e instanceof Stop ? e.message : 'server'];
      return json({ fehler: (lang === 'en' ? en : de).replace('{n}', e.n) }, e.status ?? 500);
    }
  };
}
