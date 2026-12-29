// The newsletter as an e-mail: one calm column that every mail program can show. Drawn from blocks, for the guests and for the preview on the staff page.
import { esc } from './menu.js';
// Blocks: titel { text }, text { text }, bild { foto, alt, link }, knopf { text, link }, linie {}
const FONT = "font-family:Manrope,'Helvetica Neue',Helvetica,Arial,sans-serif;", LINK = /((?:https?:\/\/|www\.)[^\s<>"]*[^\s<>".,;:!?)])/gi;
export const address = v => /^www\./i.test(v) ? 'https://' + v : v;
// Every web address in it, once each. The place in this list is what a click reports.
export const linksOf = n => [...new Set(n.blocks.flatMap(b => b.art === 'text' ? [...b.text.matchAll(LINK)].map(m => address(m[1])) : b.link ? [b.link] : []))];
// n: the newsletter · name: the guest's · leave: their link for leaving · track: { pixel, link(n) }, only for what really goes out · marks: the preview notes which block is where
export function newsHtml({ n, name = '', texts: t, say, lang, siteUrl, leave, track, marks }) {
  const all = linksOf(n), go = u => esc(track ? track.link(all.indexOf(u)) : u), red = 'color:#C51620;text-decoration:underline;', foot = 'color:#F8F5EB;text-decoration:underline;';
  const p = `margin:0 0 18px;${FONT}font-size:16px;line-height:26px;color:#0B0B0B;`, gap = v => marks ? `<span style="color:#857458;">${v}</span>` : '';
  const para = x => `<p style="${p}">${x}</p>`;
  const linked = x => x.split(LINK).map((s, i) => i % 2 ? `<a href="${go(address(s))}" style="${red}">${esc(s)}</a>` : esc(s)).join('').replace(/\n/g, '<br>');
  const row = (i, html, pad = '0 40px') => `<tr${marks ? ` data-b="${i}"` : ''}><td class="${pad === '0' ? '' : 'pad'}" style="padding:${pad};">${html}</td></tr>`;
  const draw = {
    titel: b => `<h2 style="margin:0 0 18px;font-family:Raleway,Manrope,'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:400;font-size:28px;line-height:36px;color:#0B0B0B;">${esc(b.text) || gap('Titel')}</h2>`,
    text: b => b.text.split(/\n{2,}/).filter(x => x.trim()).map(x => para(linked(x.trim()))).join('') || para(gap('Text')),
    knopf: b => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 26px;"><tr><td bgcolor="#C51620"><a href="${b.link ? go(b.link) : '#'}" style="display:inline-block;padding:14px 26px;${FONT}font-size:16px;font-weight:700;color:#FFFFFF;text-decoration:none;">${esc(b.text) || 'Knopf'}</a></td></tr></table>`,
    linie: () => '<div style="height:1px;line-height:1px;font-size:1px;background:#D4A154;margin:10px 0 28px;">&nbsp;</div>',
    bild: b => {
      if (!b.foto) return marks ? `<div style="background:#ECE5D3;padding:70px 20px;text-align:center;${FONT}font-size:16px;color:#0B0B0B;margin:0 0 26px;">Foto</div>` : '';
      const img = `<img src="${esc(`${siteUrl}api/foto?id=${b.foto}`)}" width="600" alt="${esc(b.alt)}" style="display:block;width:100%;height:auto;border:0;">`;
      return `<div style="margin:0 0 26px;">${b.link ? `<a href="${go(b.link)}">${img}</a>` : img}</div>`;
    },
  };
  const hello = n.hello ? row(-1, para(esc(name ? say('newsHello', { name }) : say('newsHelloAll')))) : '';
  // The greeting stands before the first text, below a picture or title at the top.
  const at = n.blocks.findIndex(b => b.art === 'text'), rows = n.blocks.map((b, i) => (i === at ? hello : '') + row(i, draw[b.art](b), b.art === 'bild' ? '0' : undefined)).join('\n');
  return `<!DOCTYPE html>
<html lang="${lang === 'en' ? 'en' : 'de-CH'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(n.subject)}</title>
<style>@media (max-width:620px){.pad{padding-left:22px!important;padding-right:22px!important}}</style></head>
<body style="margin:0;padding:0;background:#EFEADB;">
${n.preview ? `<div style="display:none;max-height:0;overflow:hidden;">${esc(n.preview)}</div>\n` : ''}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#EFEADB"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F8F5EB" style="max-width:600px;">
<tr><td class="pad" style="padding:32px 40px 28px;"><img src="${esc(siteUrl)}mail-logo.png" width="150" height="47" alt="${esc(t.brand)}" style="display:block;border:0;${FONT}font-size:22px;color:#C51620;"></td></tr>
${rows}${at < 0 ? hello : ''}
<tr><td style="height:14px;line-height:14px;font-size:1px;">&nbsp;</td></tr>
<tr><td class="pad" bgcolor="#0B0B0B" style="padding:24px 40px;${FONT}font-size:13px;line-height:21px;color:#F8F5EB;">
${esc(`${t.brand}, ${t.place}, ${t.street}, ${t.city}`)}<br>${[t.email && `<a href="mailto:${esc(t.email)}" style="${foot}">${esc(t.email)}</a>`, t.phone && esc(t.phone)].filter(Boolean).join(', ')}<br><br>${esc(say('newsWhy'))}<br><a href="${esc(leave)}" style="${foot}">${esc(say('newsLeave'))}</a>
</td></tr>
</table></td></tr></table>${track ? `<img src="${esc(track.pixel)}" width="1" height="1" alt="" style="display:block;border:0;">` : ''}
</body></html>`;
}
// The same words without pictures, for mail programs that show only text.
export function newsPlain({ n, name = '', texts: t, say, leave }) {
  const of = { titel: b => b.text, text: b => b.text, bild: b => [b.alt, b.link].filter(Boolean).join(': '), knopf: b => `${b.text}: ${b.link}`, linie: () => '--' }, at = n.blocks.findIndex(b => b.art === 'text'), hello = n.hello ? [name ? say('newsHello', { name }) : say('newsHelloAll')] : [];
  return [...n.blocks.flatMap((b, i) => [...(i === at ? hello : []), of[b.art](b)]), ...(at < 0 ? hello : []), '--', `${t.brand}, ${t.place}, ${t.street}, ${t.city}\n${[t.email, t.phone].filter(Boolean).join(', ')}`, `${say('newsWhy')}\n${say('newsLeave')}: ${leave}`].filter(Boolean).join('\n\n') + '\n';
}
