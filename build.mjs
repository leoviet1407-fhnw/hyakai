// Builds the Hyakai website from content/site.json. No dependencies.
//   node build.mjs             → dist/     the real multi-page site, open items shown as "folgt"
//   node build.mjs --release   → dist/     same, but stops if anything is still unconfirmed
//   node build.mjs --preview   → preview/  all pages in one file, for reviewing
import { site } from './src/templates.mjs';
import { firstTexts } from './src/texts.js';
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync } from 'node:fs';
const preview = process.argv.includes('--preview'), release = process.argv.includes('--release');
const c = JSON.parse(readFileSync('content/site.json', 'utf8'));
const b = JSON.parse(readFileSync('content/booking.json', 'utf8'));
const out = preview ? 'preview' : 'dist';

const siteUrl = (process.env.SITE_URL || c.siteUrl || '').replace(/([^/])$/, '$1/'); if (siteUrl) c.siteUrl = siteUrl;
const open = [];
(function walk(v, path) {
  if (v === null) open.push(path);
  else if (Array.isArray(v) && !v.length) open.push(path + ' (leer)');
  else if (typeof v === 'object') for (const k in v) walk(v[k], path ? `${path}.${k}` : k);
})(c, '');
if (b.placeholder) open.push('booking.json: Öffnungszeiten, Tische und Regeln');
if (release && open.length) { console.error('Noch nicht bestätigt:\n- ' + open.join('\n- ')); process.exit(1); }

rmSync(out, { recursive: true, force: true }); mkdirSync(out);
cpSync('public', out, { recursive: true });
const CLIENT = ['site', ...(preview ? ['preview-api'] : []), 'common', 'booking', 'buffet', 'groups'];
for (const f of ['style.css', 'site.js', 'common.js', 'booking.js', 'buffet.js', 'groups.js', 'menu-editor.js', ...(preview ? ['preview.js'] : [])]) cpSync('src/' + f, `${out}/${f}`);
const build = lang => site({ c, b, lang, preview, release, siteUrl, logo: readFileSync('src/logo.svg', 'utf8').trim() });
if (preview) {
  // The real booking code, running in the browser with sample tables instead of the database.
  const code = ['booking-core', 'menu', 'hours', 'texts', 'booking-app', 'store-memory'].map(f => readFileSync(`src/${f}.js`, 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, '')).join('\n');
  const data = { cfg: { ...b, from: c.openingDate }, floors: c.floors, events: c.events, partners: c.partners ?? [], texts: firstTexts(c) };
  writeFileSync(`${out}/preview-api.js`, `{\n${code}\nconst data = ${JSON.stringify(data)};\n${readFileSync('src/preview-api.js', 'utf8')}}\n`);
  const search = '<meta name="claude:search" content="Preview of the Hyakai restaurant website in German and English. A drawn building at dusk is the homepage; pressing a floor opens its menu page. Includes a booking form, contact, legal and staff pages. Black, red, warm white and amber gold colours.">';
  const de = build('de'), en = build('en');
  const views = s => s.shell(s.pages.map(([k, t, cls, html], i) => `<div data-view="${k}" data-title="${t.replace(/&/g, '&amp;')}" data-body="${cls}" class="${cls}" tabindex="-1" style="outline:0"${i ? ' hidden' : ''}>${html}</div>`).join('\n'), 'home');
  // English waits in a template and takes the place of the German page when it is chosen.
  const swap = "<script>{let l;try{l=sessionStorage.getItem('lang')}catch{}if(l==='en'){const t=document.getElementById('en');document.documentElement.lang='en';document.getElementById('de').replaceChildren(t.content)}}</script>";
  writeFileSync(`${out}/index.html`, `${de.head('Hyakai website', 'home', search)}<body class="home"><div id="de">${views(de)}</div><template id="en">${views(en)}</template>${swap}${de.scripts([...CLIENT, 'menu-editor', 'preview'])}</body></html>`);
} else for (const lang of ['de', 'en']) {
  const s = build(lang), dir = lang === 'en' ? `${out}/en/` : `${out}/`;
  mkdirSync(dir, { recursive: true });
  for (const [k, t, cls, html] of s.pages) writeFileSync(dir + s.file(k), `${s.head(t, k)}<body class="${cls}">${s.shell(html, k)}${s.scripts([...CLIENT, ...(k === 'karte' ? ['menu-editor'] : [])])}</body></html>`);
}
if (!preview) {
  const s = build('de'), list = s.pages.map(p => p[0]).filter(s.open);
  writeFileSync(`${out}/robots.txt`, release && siteUrl ? `User-agent: *\nDisallow: /api/\n\nSitemap: ${siteUrl}sitemap.xml\n` : 'User-agent: *\nDisallow: /\n');
  if (siteUrl) writeFileSync(`${out}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${list.flatMap(k => ['de', 'en'].map(l => `<url><loc>${s.url(k, l)}</loc>${['de', 'en'].map(x => `<xhtml:link rel="alternate" hreflang="${x}" href="${s.url(k, x)}"/>`).join('')}</url>`)).join('\n')}\n</urlset>\n`);
}
console.log(`${out}/ fertig. Noch offen: ${open.length}`);
