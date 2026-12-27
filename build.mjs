// Builds the Hyakai website. No dependencies.
//   node build.mjs             → dist/     scripts, styles and pictures, and the pages with their first content
//   node build.mjs --preview   → preview/  all pages in one file, for reviewing
// On the server the pages are drawn again with what the team has published, see server/site.mjs.
import { site } from './src/templates.mjs';
import { firstContent, liveContent } from './src/content.js';
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync } from 'node:fs';
const preview = process.argv.includes('--preview');
const c = JSON.parse(readFileSync('content/site.json', 'utf8'));
const b = JSON.parse(readFileSync('content/booking.json', 'utf8'));
const out = preview ? 'preview' : 'dist';
const siteUrl = (process.env.SITE_URL || c.siteUrl || '').replace(/([^/])$/, '$1/');
const logo = readFileSync('src/logo.svg', 'utf8').trim(), first = firstContent(c, b);

rmSync(out, { recursive: true, force: true }); mkdirSync(out);
cpSync('public', out, { recursive: true });
const files = ['style.css', 'editor.css', 'site.js', 'common.js', 'booking.js', 'buffet.js', 'groups.js', 'editor.js', 'editor-frame.js', 'party.css', 'party-guest.js', 'party-list.js', ...(preview ? ['preview.js'] : [])];
for (const f of files) cpSync('src/' + f, `${out}/${f}`);

// Puts modules from src/ into one plain script. Each keeps its own scope; M holds what they export.
function bundle(names, tail) {
  const parts = names.map(f => {
    const code = readFileSync(`src/${f}`, 'utf8'), id = f.replace(/\.m?js$/, '');
    const body = code.replace(/^import \{([^}]+)\} from '\.\/(.+?)\.m?js';$/gm, (_, what, from) => `const {${what}} = M['${from}'];`).replace(/^export (?=(async )?function|const|class)/gm, '');
    return `M['${id}'] = (() => {\n${body}\nreturn { ${[...code.matchAll(/^export (?:async function|function|const|class) (\w+)/gm)].map(m => m[1]).join(', ')} };\n})();`;
  });
  return `{\nconst M = {};\n${parts.join('\n')}\n${tail}}\n`;
}
// The kit lets the editor draw every page in the browser, with exactly the code the server uses.
const KIT = ['booking-core.js', 'words.js', 'menu.js', 'hours.js', 'rules.js', 'texts.js', 'content.js', 'templates.mjs'];
const kit = `const base = ${JSON.stringify({ c, b, logo })};\nwindow.hyakaiKit = { ...M['content'], ...M['templates'], ...M['texts'], ...M['rules'], ...M['words'], ...M['menu'], zurichNow: M['booking-core'].zurichNow, base };\n`;
const build = lang => site({ c, d: liveContent(first, {}, b), lang, preview, siteUrl, logo });
if (preview) {
  // The real booking code, running in the browser with sample tables instead of the database.
  writeFileSync(`${out}/preview-api.js`, bundle([...KIT, 'booking-app.js', 'store-memory.js'], kit + readFileSync('src/preview-api.js', 'utf8')));
  const search = '<meta name="claude:search" content="Preview of the Hyakai restaurant website in German and English. A building at dusk is the homepage; pressing a floor opens its menu page. Includes a booking form, contact, legal and staff pages with a page editor. Black, red, warm white and amber gold colours."><link rel="stylesheet" href="editor.css">';
  const de = build('de'), en = build('en');
  // English waits in a template and takes the place of the German page when it is chosen.
  const swap = "<script>{let l;try{l=sessionStorage.getItem('lang')}catch{}if(l==='en'){const t=document.getElementById('en');document.documentElement.lang='en';document.getElementById('de').replaceChildren(t.content)}}</script>";
  writeFileSync(`${out}/index.html`, `${de.head('Hyakai website', 'home', search)}<body class="home"><div id="de">${de.views()}</div><template id="en">${en.views()}</template>${swap}${de.scripts(['preview-api', 'site', 'common', 'booking', 'buffet', 'groups', 'editor', 'preview'])}</body></html>`);
} else {
  writeFileSync(`${out}/kit.js`, bundle(KIT, kit));
  for (const lang of ['de', 'en']) {
    const s = build(lang), dir = lang === 'en' ? `${out}/en/` : `${out}/`;
    mkdirSync(dir, { recursive: true });
    for (const [k] of s.pages) writeFileSync(dir + s.file(k), s.full(k));
  }
}
if (!preview) {
  const s = build('de'), list = s.pages.map(p => p[0]).filter(s.open);
  if (siteUrl) writeFileSync(`${out}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${list.flatMap(k => ['de', 'en'].map(l => `<url><loc>${s.url(k, l)}</loc>${['de', 'en'].map(x => `<xhtml:link rel="alternate" hreflang="${x}" href="${s.url(k, x)}"/>`).join('')}</url>`)).join('\n')}\n</urlset>\n`);
}
console.log(`${out}/ fertig.`);
