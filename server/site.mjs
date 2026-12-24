// The whole site as one function: takes a web Request, returns a web Response. Used by server/index.mjs and, on Vercel, by api/index.mjs.
// Settings come from the environment, see README.
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { createApp } from '../src/booking-app.js';
import { postgresStore } from './store-postgres.mjs';
import { teamLogin } from './team.mjs';
import { zurichNow } from '../src/booking-core.js';
import { menuHtml, buffetHtml, eventsHtml } from '../src/menu.js';
import { hoursHtml, partnersHtml, openingSpec } from '../src/hours.js';
import { textHtml, photosHtml } from '../src/texts.js';
import { cfg, names, menus, site } from './config.mjs';

export async function createSite(env, { siteUrl, onPool }) {
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL is missing.');
  // No mail provider is chosen yet: without one, messages are only written to the log.
  const mail = env.RESEND_API_KEY
    ? async m => { const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' }, body: JSON.stringify({ from: env.MAIL_FROM, ...m }) }); if (!r.ok) throw new Error('mail provider answered ' + r.status); }
    : async m => { console.log('[mail not sent]', m.subject); return false; };
  const store = await postgresStore(env.DATABASE_URL, onPool);
  const handle = createApp({ cfg, names, menus, mail, siteUrl, notify: env.BOOKING_EMAIL, store, team: teamLogin({ password: env.TEAM_PASSWORD, secret: env.SESSION_SECRET, secure: siteUrl.startsWith('https:') }) });

  const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.xml': 'application/xml', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain' };
  const root = new URL('../dist/', import.meta.url).pathname;
  return async function respond(request, { ip } = {}) {
    if (new URL(request.url).pathname.startsWith('/api/')) return handle(request, { ip });
    try {
      const path = normalize(decodeURIComponent(new URL(request.url).pathname)), file = join(root, path.endsWith('/') ? path + 'index.html' : path);
      if (!file.startsWith(root)) throw new Error('outside');
      let data = await readFile(file);
      const lang = file.startsWith(root + 'en/') ? 'en' : 'de';
      const floor = ['og', 'eg'].find(k => file.endsWith(`/${site.floors[k].slug}.html`)), own = floor && await store.menu(floor);
      if (own) data = data.toString().replace(/<!--menu-->[^]*<!--\/menu-->/, () => menuHtml(own.menu, lang));
      const texts = file.endsWith('.html') && (await store.menu('texts'))?.menu;
      if (texts) data = data.toString().replace(/(<span data-t="(\w+)">)[^]*?<\/span>/g, (_, start, key) => start + textHtml(texts, key, lang) + '</span>')
        .replace('"openingHoursSpecification":', () => ['phone', 'email'].filter(k => texts[k]).map(k => `"${k === 'phone' ? 'telephone' : k}":${JSON.stringify(texts[k]).replace(/</g, '\\u003c')},`).join('') + '"openingHoursSpecification":');
      const photos = floor && (await store.menu('photos'))?.menu[floor];
      if (photos) data = data.toString().replace(/<!--photos-->[^]*<!--\/photos-->/, () => photosHtml(photos, lang, id => '/api/foto?id=' + id));
      if (file.endsWith('.html') && data.includes('<!--hours-->')) { // also always fresh, because of "Heute"
        const h = (await store.menu('hours'))?.menu ?? menus.hours, about = { today: zurichNow().day, from: cfg.from, contact: lang === 'en' ? 'contact.html' : 'kontakt.html' };
        data = data.toString().replace(/(data-hours="(\w+):(\w+)"><!--hours-->)[^]*?<!--\/hours-->/g, (_, start, k, kind) => start + hoursHtml(h, k, kind, lang, about) + '<!--/hours-->')
          .replace(/"openingHoursSpecification":\[[^\]]*\]/, () => '"openingHoursSpecification":' + JSON.stringify(openingSpec(h)));
      }
      const dishes = file.endsWith('.html') && data.includes('<!--buffet-->') && await store.menu('buffet');
      if (file.endsWith('/index.html')) { // always fresh, so past events disappear by themselves
        const events = (await store.menu('events'))?.menu ?? site.events, floors = { og: site.floors.og.name, eg: site.floors.eg.name };
        data = data.toString().replace(/<!--events-->[^]*<!--\/events-->/, () => eventsHtml(events, lang, zurichNow().day, { floors }));
        const partners = (await store.menu('partners'))?.menu; if (partners) data = data.replace(/<!--partners-->[^]*<!--\/partners-->/, () => partnersHtml(partners, lang));
      }
      if (dishes) data = data.toString().replace(/<!--buffet-->[^]*<!--\/buffet-->/, () => buffetHtml(dishes.menu, lang));
      return new Response(request.method === 'HEAD' ? null : data, { headers: { 'content-type': types[extname(file)] || 'application/octet-stream', 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', 'x-frame-options': 'DENY' } });
    } catch (e) {
      if (!['ENOENT', 'EISDIR', 'ENOTDIR'].includes(e.code) && !/outside|URI/.test(e.message)) console.error(e);
      return new Response(await readFile(join(root, '404.html')), { status: 404, headers: { 'content-type': types['.html'] } });
    }
  };
}
