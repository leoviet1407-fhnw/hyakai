// The newsletter as an e-mail: one calm column that every mail program can show. Drawn from blocks, for the guests and for the preview on the staff page.
import { esc } from './menu.js';
// Blocks: titel { text }, text { text }, gruss {}, bild { foto, alt, link, kopf }, knopf { text, link }, zusage { nurJa }, linie {}
// How they look: farbe '' | rot | sand (neighbours of one colour make one panel), mitte, stil (titel: rot · text: gross, klein, liste · knopf: linie)
const SANS = "Manrope,'Helvetica Neue',Helvetica,Arial,sans-serif", FONT = `font-family:${SANS};`, HEAD = `font-family:Raleway,${SANS};font-feature-settings:'lnum' 1;font-weight:400;`;
// Whole addresses, www. and plain .ch names, but not the end of an e-mail address.
const LINK = /((?:https?:\/\/|www\.)[^\s<>"]*[^\s<>".,;:!?)*\]]|(?<![@\w./-])[a-z0-9][a-z0-9-]*\.ch\b(?:\/[^\s<>"]*[^\s<>".,;:!?)*\]])?)/gi;
export const address = v => /^https?:/i.test(v) || /^(mailto|tel):/.test(v) ? v : 'https://' + v;
// Every web address in it, once each. The place in this list is what a click reports.
export const linksOf = n => [...new Set(n.blocks.flatMap(b => b.art === 'text' ? [...b.text.matchAll(LINK)].map(m => address(m[1])) : b.link ? [b.link] : []))];
// Square brackets mark what the team still has to fill in: [Datum]
const GAP = /\[[^\]\n]+\]/g;
// What is missing before it can go out: [{ text, block }], block -1 for the subject and preview text.
export function missing(n) {
  const out = [], add = (block, text) => out.push({ block, text }), gaps = (i, ...v) => { for (const g of v.flatMap(x => x?.match(GAP) ?? [])) add(i, `Noch offen: ${g.slice(1, -1)}`); };
  if (!n.subject) add(-1, 'Der Betreff fehlt.'); gaps(-1, n.subject, n.preview);
  if (!n.blocks.some(b => !['linie', 'gruss'].includes(b.art))) add(-1, 'Der Newsletter ist noch leer.');
  n.blocks.forEach((b, i) => {
    if (b.art === 'titel' && !b.text) add(i, 'Ein Titel ist noch leer.'); if (b.art === 'text' && !b.text) add(i, 'Ein Text ist noch leer.'); if (b.art === 'bild' && !b.foto) add(i, 'Bei einem Bild fehlt noch das Foto.');
    if (b.art === 'knopf') { if (!b.text) add(i, 'Ein Knopf hat noch keinen Text.'); else if (!b.link) add(i, `Beim Knopf «${b.text}» fehlt noch ein gültiger Link.`); }
    gaps(i, b.text, b.alt);
  });
  return out;
}
export const subjectOf = (n, name) => n.named && name ? `${name}, ${n.subject}` : n.subject;
// The page where guests answer the invitation. Their name and address stay behind the "#", so no server sees them.
const answer = (siteUrl, yes, name, email) => `${siteUrl}einladung.html#${yes ? 'ja' : 'nein'}${name ? '&name=' + encodeURIComponent(name) : ''}${email ? '&email=' + encodeURIComponent(email) : ''}`;
const COLOURS = { '': { bg: '#F8F5EB', ink: '#0B0B0B', link: '#C51620', key: '#C51620', on: '#F8F5EB' }, sand: { bg: '#EFE7D2', ink: '#0B0B0B', link: '#C51620', key: '#C51620', on: '#F8F5EB' }, rot: { bg: '#C51620', ink: '#F8F5EB', link: '#F8F5EB', key: '#F8F5EB', on: '#C51620' } };
// n: the newsletter · name, email: the guest's · leave: their link for leaving · track: { pixel, link(n) }, only for what really goes out · marks: the preview notes which block is where
export function newsHtml({ n, name = '', email = '', texts: t, say, lang, siteUrl, leave, track, marks }) {
  const all = linksOf(n), go = u => esc(track ? track.link(all.indexOf(u)) : u), foot = 'color:#F8F5EB;text-decoration:underline;';
  const greet = esc(name ? say('newsHello', { name }) : say('newsHelloAll'));
  const inside = x => esc(x).replace(/[\w.+-]+@[\w-]+\.[a-z]{2,}/gi, m => `<a href="mailto:${m}" style="color:inherit;text-decoration:underline;">${m}</a>`).replace(GAP, m => `<span style="background:#FFE45C;color:#0B0B0B;">${m}</span>`);
  const bold = x => x.replace(/\*\*([^*]+(?:\*[^*]+)*)\*\*/g, '<strong>$1</strong>');
  const linked = (x, c) => bold(x.split(LINK).map((s, i) => i % 2 ? `<a href="${go(address(s))}" style="color:${c.link};text-decoration:underline;">${esc(s)}</a>` : inside(s)).join('')).replace(/\n/g, '<br>');
  const hint = v => marks ? `<span style="opacity:.55;">${v}</span>` : '';
  const button = (label, href, c, line) => { const [bg, fg, edge] = line ? [c.bg, c.ink, c.ink] : [c.key, c.on, c.key]; return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="display:inline-table;margin:4px 5px 10px;"><tr><td bgcolor="${bg}" style="border:2px solid ${edge};"><a href="${href}" style="display:inline-block;padding:13px 26px;${FONT}font-size:17px;line-height:22px;font-weight:600;color:${fg};text-decoration:none;">${label}</a></td></tr></table>`; };
  const buttons = (b, html) => `<div style="margin:0 ${b.mitte ? '0' : '-5px'} 14px;">${html}</div>`;
  const P = { '': 'font-size:16px;line-height:26px;', klein: 'font-size:15px;line-height:23px;', gross: `${HEAD}font-size:22px;line-height:33px;` };
  const draw = {
    titel: (b, c) => `<h2 style="margin:0 0 ${b.mitte ? 8 : 14}px;${HEAD}font-size:31px;line-height:39px;color:${b.stil === 'rot' ? c.link : c.ink};">${inside(b.text) || hint('Titel')}</h2>`,
    gruss: (b, c) => `<p style="margin:0 0 ${b.mitte ? 14 : 18}px;${b.stil === 'gross' ? HEAD + 'font-size:21px;line-height:30px;' : FONT + P['']}color:${c.ink};">${greet}</p>`,
    text: (b, c, next) => {
      const parts = b.text.split(/\n{2,}/).filter(x => x.trim()).map(x => linked(x.trim(), c)); if (!parts.length) parts.push(hint('Text'));
      if (b.stil === 'liste') return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 8px;">${parts.map(x => `<tr><td style="padding:14px 0 14px 18px;border-left:3px solid ${c.key};${FONT}${P['']}color:${c.ink};">${x}</td></tr><tr><td height="14" style="font-size:0;line-height:0;">&nbsp;</td></tr>`).join('')}</table>`;
      // A few words right above a title belong to it.
      const tight = next?.art === 'titel' && (next.farbe ?? '') === (b.farbe ?? '') && parts.length === 1 && b.text.length < 40 && !b.stil;
      return parts.map(x => `<p style="margin:0 0 ${tight ? 2 : 18}px;${FONT}${P[b.stil] ?? P['']}color:${c.ink};">${x}</p>`).join('');
    },
    knopf: (b, c) => buttons(b, button(inside(b.text) || 'Knopf', b.link ? go(b.link) : '#', c, b.stil === 'linie')),
    zusage: (b, c) => buttons(b, button(esc(say('newsYesParty')), esc(answer(siteUrl, true, name, email)), c) + (b.nurJa ? '' : button(esc(say('newsNoParty')), esc(answer(siteUrl, false, name, email)), c, true))),
    linie: (b, c) => `<div style="height:1px;line-height:1px;font-size:1px;background:${b.farbe === 'rot' ? '#F8F5EB' : '#D4A154'};margin:10px 0 28px;">&nbsp;</div>`,
  };
  const picture = b => {
    if (!b.foto) return marks ? `<div style="background:#E3DAC3;padding:110px 20px;text-align:center;${FONT}font-size:16px;color:#0B0B0B;">Foto</div>` : '';
    const img = `<img src="${esc(`${siteUrl}api/foto?id=${b.foto}`)}" width="600" alt="${esc(b.alt)}" style="display:block;width:100%;height:auto;border:0;">`; return b.link ? `<a href="${go(b.link)}">${img}</a>` : img;
  };
  const kind = b => !b ? 'end' : b.art === 'bild' ? 'bild' : b.farbe ?? '', space = h => `<tr><td height="${h}" style="height:${h}px;line-height:${h}px;font-size:1px;">&nbsp;</td></tr>`;
  const logo = !(n.blocks[0]?.art === 'bild' && n.blocks[0].kopf), middle = n.blocks.find(b => b.art !== 'bild')?.mitte;
  // Neighbours of one colour stand in one table with that ground, so no fine lines show between them.
  const rows = n.blocks.map((b, i) => {
    const mark = marks ? ` data-b="${i}"` : ''; if (b.art === 'bild') return `<tr${mark}><td>${picture(b)}</td></tr>`;
    const c = COLOURS[b.farbe ?? ''] ?? COLOURS[''], before = kind(n.blocks[i - 1]), after = kind(n.blocks[i + 1]), me = kind(b);
    return `${before !== me ? `<tr><td bgcolor="${c.bg}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${space(i === 0 && logo && !me ? 8 : 38)}` : ''}<tr${mark}><td class="pad"${b.mitte ? ' align="center"' : ''} style="padding:0 40px;${b.mitte ? 'text-align:center;' : ''}">${draw[b.art](b, c, n.blocks[i + 1])}</td></tr>${after !== me ? `${space(20)}</table></td></tr>` : ''}`;
  }).join('\n');
  // Apple Mail and a few others show the restaurant's own fonts; Outlook must not see this part.
  const fonts = [['Raleway', '300 600'], ['Manrope', '400 700']].map(([f, w]) => `@font-face{font-family:${f};src:url(${siteUrl}${f.toLowerCase()}.woff2) format('woff2');font-weight:${w};}`).join('');
  return `<!DOCTYPE html>
<html lang="${lang === 'en' ? 'en' : 'de-CH'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(n.subject)}</title>
<!--[if !mso]><!--><style>${fonts}</style><!--<![endif]-->
<style>@media (max-width:620px){.pad{padding-left:22px!important;padding-right:22px!important}}</style></head>
<body style="margin:0;padding:0;background:#EFEADB;">
${n.preview ? `<div style="display:none;max-height:0;overflow:hidden;">${esc(n.preview)}</div>\n` : ''}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#EFEADB"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F8F5EB" style="max-width:600px;">
${logo ? `<tr><td class="pad"${middle ? ' align="center"' : ''} style="padding:32px 40px 28px;"><img src="${esc(siteUrl)}mail-logo.png" width="150" height="47" alt="${esc(t.brand)}" style="display:block;border:0;${FONT}font-size:22px;color:#C51620;"></td></tr>\n` : ''}${rows}
<tr><td class="pad" bgcolor="#0B0B0B" style="padding:26px 40px 28px;${FONT}font-size:13px;line-height:21px;color:#F8F5EB;">
${esc(`${t.brand}, ${t.place}, ${t.street}, ${t.city}`)}<br>${[t.email && `<a href="mailto:${esc(t.email)}" style="${foot}">${esc(t.email)}</a>`, t.phone && esc(t.phone)].filter(Boolean).join(', ')}<br><br>${esc(say('newsWhy'))}<br><a href="${esc(leave)}" style="${foot}">${esc(say('newsLeave'))}</a>
</td></tr>
</table></td></tr></table>${track ? `<img src="${esc(track.pixel)}" width="1" height="1" alt="" style="display:block;border:0;">` : ''}
</body></html>`;
}
// The same words without pictures, for mail programs that show only text.
export function newsPlain({ n, name = '', email = '', texts: t, say, siteUrl, leave }) {
  const plain = x => x.replace(/\*\*([^*]+(?:\*[^*]+)*)\*\*/g, '$1');
  const of = { titel: b => b.text, text: b => plain(b.text), gruss: () => name ? say('newsHello', { name }) : say('newsHelloAll'), bild: b => [b.alt, b.link].filter(Boolean).join(': '), knopf: b => `${b.text}: ${b.link}`, linie: () => '--', zusage: b => [`${say('newsYesParty')}: ${answer(siteUrl, true, name, email)}`, !b.nurJa && `${say('newsNoParty')}: ${answer(siteUrl, false, name, email)}`].filter(Boolean).join('\n') };
  return [...n.blocks.map(b => of[b.art](b)), '--', `${t.brand}, ${t.place}, ${t.street}, ${t.city}\n${[t.email, t.phone].filter(Boolean).join(', ')}`, `${say('newsWhy')}\n${say('newsLeave')}: ${leave}`].filter(Boolean).join('\n\n') + '\n';
}
