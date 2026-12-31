// The whole site as one function: takes a web Request, returns a web Response. Used by server/index.mjs and, on Vercel, by api/index.mjs.
// Settings come from the environment, see README.
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { createApp } from '../src/booking-app.js';
import { postgresStore } from './store-postgres.mjs';
import { memoryStore } from '../src/store-memory.js';
import { teamLogin } from './team.mjs';
import { PARTS, liveContent } from '../src/content.js';
import { speak } from '../src/words.js';
import { createParty } from '../src/party.js';
import { guestPage, listPage } from '../src/party-pages.js';
import { deskPage } from '../src/desk-page.js';
import { newsPage } from '../src/news-page.js';
import { newsMailer } from './smtp.mjs';
import { site as pages } from '../src/templates.mjs';
import { site, base, first, logo } from './config.mjs';

export function createSite(env, { siteUrl, onPool }) {
  // No mail provider is chosen yet: without one, messages are only written to the log.
  const mail = env.RESEND_API_KEY
    ? async m => { const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' }, body: JSON.stringify({ from: env.MAIL_FROM, ...m }) }); if (!r.ok) throw new Error('mail provider answered ' + r.status); }
    : async m => { console.log('[mail not sent]', m.subject); return false; };
  const newsMail = newsMailer(env), news = !!(newsMail && env.DATABASE_URL); // guests see the newsletter once its mailbox is set up
  // Without a database the pages still work, with the first content; reservations and the staff pages say that they are not ready.
  const closed = async request => { const en = new URL(request.url).searchParams.get('lang') === 'en'; return Response.json({ code: 'server', fehler: en ? 'Online reservations are not available yet.' : 'Reservationen und Team-Seiten sind noch nicht eingerichtet.' }, { status: 503 }); };
  const noTeam = { login: () => null, logout: () => 'team=; Path=/api/team; Max-Age=0', allowed: () => false };
  // Opens the database with the first visit. If that fails, the next visit tries again.
  let opened;
  const open = () => opened ??= connect().catch(e => { opened = undefined; throw e; });
  async function connect() {
    if (!env.DATABASE_URL) return { store: memoryStore(), handle: closed, party: closed };
    const store = await postgresStore(env.DATABASE_URL, onPool);
    const team = env.TEAM_PASSWORD ? teamLogin({ password: env.TEAM_PASSWORD, secret: env.SESSION_SECRET || await store.secret(), secure: siteUrl.startsWith('https:') }) : noTeam;
    return { store, party: createParty({ store, team }), handle: createApp({ base, first, mail, mails: !!env.RESEND_API_KEY, siteUrl, notify: env.BOOKING_EMAIL, newsMail, store, team }) };
  }
  const contents = async () => (await open()).store.contents();
  const within = (work, ms) => { let t; return Promise.race([work, new Promise((_, no) => { t = setTimeout(() => no(new Error('no answer in time')), ms); })]).finally(() => clearTimeout(t)); };

  const types = { '.css': 'text/css', '.js': 'text/javascript', '.xml': 'application/xml', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain' };
  const root = new URL('../dist/', import.meta.url).pathname, release = env.LIVE === '1';
  // Pages are drawn fresh for every visit, so "Heute" and past events are always right.
  let last = {}; // what the team had published when the database last answered
  async function drawing() {
    try { const all = await within(contents(), 6000); last = Object.fromEntries(Object.keys(PARTS).filter(k => all[k]).map(k => [k, all[k].menu])); } catch (e) { console.error('contents:', e.message); }
    return l => pages({ c: site, d: liveContent(first, last, base), logo, lang: l, release, news, siteUrl: release ? site.siteUrl : siteUrl });
  }
  async function page(name, lang) {
    const s = (await drawing())(lang), found = s.pages.find(([k]) => k !== '404' && s.file(k) === name);
    return new Response(s.full(found ? found[0] : '404'), { status: found ? 200 : 404, headers: { 'content-type': 'text/html; charset=utf-8', 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', 'x-frame-options': 'DENY' } });
  }
  // The floors had other names before, and the opening another date. Links that were shared then still work.
  const MOVED = { 'thai-viet': 'dining-room', 'tapas-streetfood': 'bottega', 'event-eroeffnung-hyakai-2027-02-01': 'event-eroeffnung-hyakai-2027-02-06' };
  async function respond(request, { ip } = {}) {
    const url = new URL(request.url), moved = /^(\/(?:en\/)?)(thai-viet|tapas-streetfood|event-eroeffnung-hyakai-2027-02-01)\.html$/.exec(url.pathname);
    if (moved) return new Response(null, { status: 301, headers: { location: `${moved[1]}${MOVED[moved[2]]}.html${url.search}` } });
    if (url.pathname.startsWith('/api/')) {
      let app; try { app = await open(); } catch (e) { console.error('database:', e.message); return Response.json({ code: 'server', fehler: speak(last.words, url.searchParams.get('lang') === 'en' ? 'en' : 'de')('errServer') }, { status: 503 }); }
      return (/^\/api\/(team\/)?party(\/|$)/.test(url.pathname) ? app.party : app.handle)(request, { ip });
    }
    if (url.pathname === '/sitemap.xml') { const draw = await drawing(); return new Response(draw('de').sitemap(), { headers: { 'content-type': 'application/xml; charset=utf-8' } }); }
    if (url.pathname === '/robots.txt') return new Response(release ? `User-agent: *\nDisallow: /api/\n\nSitemap: ${site.siteUrl}sitemap.xml\n` : 'User-agent: *\nDisallow: /\n', { headers: { 'content-type': 'text/plain' } });
    // The team's reservations, the invitation to the opening party and its guest list: pages of their own, outside the editor.
    const own = { '/einladung.html': guestPage, '/gaeste.html': listPage, '/team.html': deskPage, '/newsletter-team.html': newsPage }[url.pathname];
    if (own) return new Response(own, { headers: { 'content-type': 'text/html; charset=utf-8', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY', 'x-robots-tag': 'noindex' } });
    const [, en, name] = /^\/(en\/)?([^/]*)$/.exec(url.pathname) ?? [], ext = extname(url.pathname);
    if (name !== undefined && (!name || ext === '.html')) return page(name || 'index.html', en ? 'en' : 'de');
    try {
      const file = join(root, normalize(decodeURIComponent(url.pathname)));
      if (!file.startsWith(root) || !types[ext]) throw new Error('outside');
      return new Response(await readFile(file), { headers: { 'content-type': types[ext], 'x-content-type-options': 'nosniff', ...(ext === '.woff2' && { 'access-control-allow-origin': '*' }), ...(/webp|woff2|jpg|png/.test(ext) && { 'cache-control': 'public, max-age=600, stale-while-revalidate=86400' }) } });
    } catch (e) {
      if (!['ENOENT', 'EISDIR', 'ENOTDIR'].includes(e.code) && !/outside|URI/.test(e.message)) console.error(e);
      return page('404.html', en ? 'en' : 'de');
    }
  }
  return { respond, open };
}
