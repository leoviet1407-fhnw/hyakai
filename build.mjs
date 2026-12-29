// Builds the Hyakai website. No dependencies.
//   node build.mjs             → dist/     scripts, styles and pictures, and the pages with their first content
//   node build.mjs --preview   → preview/  all pages in one file, for reviewing
// On the server the pages are drawn again with what the team has published, see server/site.mjs.
import { site } from './src/templates.mjs';
import { firstContent, liveContent } from './src/content.js';
import { bundle } from './scripts/bundle.mjs';
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync } from 'node:fs';
const preview = process.argv.includes('--preview');
const c = JSON.parse(readFileSync('content/site.json', 'utf8'));
const b = JSON.parse(readFileSync('content/booking.json', 'utf8'));
const out = preview ? 'preview' : 'dist';
const siteUrl = (process.env.SITE_URL || c.siteUrl || '').replace(/([^/])$/, '$1/');
const logo = readFileSync('src/logo.svg', 'utf8').trim(), first = firstContent(c, b);

rmSync(out, { recursive: true, force: true }); mkdirSync(out);
cpSync('public', out, { recursive: true });
const files = ['style.css', 'editor.css', 'site.js', 'common.js', 'booking.js', 'buffet.js', 'groups.js', 'editor.js', 'editor-frame.js', 'staff-nav.css', 'desk.css', 'desk-client.js', 'party.css', 'party-guest.js', 'party-list.js', 'news-sign.js', 'news.css', 'news-client.js', ...(preview ? ['preview.js'] : [])];
for (const f of files) cpSync('src/' + f, `${out}/${f}`);

// The kit lets the editor draw every page in the browser, with exactly the code the server uses.
const KIT = ['booking-core.js', 'words.js', 'menu.js', 'events.js', 'hours.js', 'rules.js', 'texts.js', 'content.js', 'changes.js', 'staff-nav.js', 'templates.mjs'];
const kit = `const base = ${JSON.stringify({ c, b, logo })};\nwindow.hyakaiKit = { ...M['content'], ...M['templates'], ...M['texts'], ...M['rules'], ...M['words'], ...M['menu'], ...M['events'], ...M['hours'], ...M['changes'], zurichNow: M['booking-core'].zurichNow, base };\n`;
const build = lang => site({ c, d: liveContent(first, {}, b), lang, preview, siteUrl, logo });
if (preview) {
  // The real booking code, running in the browser with sample tables instead of the database.
  writeFileSync(`${out}/preview-api.js`, bundle([...KIT, 'booking-help.js', 'desk.js', 'news-mail.js', 'news.js', 'booking-app.js', 'news-memory.js', 'store-memory.js'], kit + readFileSync('src/preview-api.js', 'utf8')));
  const search = '<meta name="claude:search" content="Preview of the Hyakai restaurant website in German and English. A building at dusk is the homepage; pressing a floor opens its menu page. Includes a booking form, contact, legal and staff pages with a page editor. Black, red, warm white and amber gold colours."><link rel="stylesheet" href="staff-nav.css"><link rel="stylesheet" href="editor.css">';
  const de = build('de'), en = build('en');
  // English waits in a template and takes the place of the German page when it is chosen.
  const swap = "<script>{let l;try{l=sessionStorage.getItem('lang')}catch{}if(l==='en'){const t=document.getElementById('en');document.documentElement.lang='en';document.getElementById('de').replaceChildren(t.content)}}</script>";
  writeFileSync(`${out}/index.html`, `${de.head('Hyakai website', 'home', search)}<body class="home"><div id="de">${de.views()}</div><template id="en">${en.views()}</template>${swap}${de.scripts(['preview-api', 'site', 'common', 'booking', 'buffet', 'groups', 'news-sign', 'editor', 'preview'])}</body></html>`);
} else {
  writeFileSync(`${out}/kit.js`, bundle(KIT, kit));
  for (const lang of ['de', 'en']) {
    const s = build(lang), dir = lang === 'en' ? `${out}/en/` : `${out}/`;
    mkdirSync(dir, { recursive: true });
    for (const [k] of s.pages) writeFileSync(dir + s.file(k), s.full(k));
  }
}
console.log(`${out}/ fertig.`);
