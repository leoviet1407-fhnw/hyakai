// Renders the approved façade SVG into web images: one unlit base, one transparent layer per floor, plus crops.
// The room crops below must match ROOMS in src/site.js, so the zoom lands exactly on the floor page.
// Only for the drawn version, which the site no longer uses: scripts/photo-art.py makes the realistic pictures. Do not run this over them.
// Usage: node scripts/render-art.mjs desktop.svg phone.svg   (needs playwright)
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const svg = readFileSync(process.argv[2], 'utf8');
const phone = process.argv[3] && readFileSync(process.argv[3], 'utf8');
const FLOORS = ['floor-1-og-thai-viet', 'floor-0-eg-tapas-vino'];
const all = ['sky', 'neighbours', 'building', 'square', 'plaster-texture', ...FLOORS, 'logo-archhoefe', 'logo-hyakai', 'labels'];
const browser = await chromium.launch();
async function shot(out, hide, { clip = [0, 0, 1600, 1000], width = 2400, transparent = false, art = svg } = {}) {
  const scale = width / clip[2];
  const page = await browser.newPage({ viewport: { width: 1600, height: 1500 }, deviceScaleFactor: scale });
  await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block}${hide.map(i => '#' + i).join(',')}{display:none}</style>${art}`);
  const png = await page.screenshot({ omitBackground: transparent, clip: { x: clip[0], y: clip[1], width: clip[2], height: clip[3] } });
  const url = await page.evaluate(async ([b64, type, q]) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    c.getContext('2d').drawImage(img, 0, 0); return c.toDataURL(type, q);
  }, [png.toString('base64'), 'image/webp', 0.86]);
  const { writeFileSync } = await import('node:fs');
  writeFileSync(`public/${out}`, Buffer.from(url.split(',')[1], 'base64'));
  await page.close();
}
await shot('facade.webp', [...FLOORS, 'labels']);
await shot('floor-og.webp', all.filter(i => i !== FLOORS[0]), { transparent: true });
await shot('floor-eg.webp', all.filter(i => i !== FLOORS[1]), { transparent: true });
await shot('room-og.webp', ['labels'], { clip: [354, 422, 552, 173], width: 2208 });
await shot('room-eg.webp', ['labels'], { clip: [912, 716, 632, 250], width: 2200 });
// Phone drawing: same layer names with a "phone-" prefix.
if (phone) {
  const layers = ['sky', 'building', 'square', 'plaster-texture', ...FLOORS, 'logo-archhoefe', 'logo-hyakai', 'labels'].map(i => 'phone-' + i);
  const size = { clip: [0, 0, 780, 1440], width: 1170, art: phone };
  await shot('phone.webp', [...FLOORS, 'labels'].map(i => i.startsWith('phone-') ? i : 'phone-' + i), size);
  await shot('phone-og.webp', layers.filter(i => i !== 'phone-' + FLOORS[0]), { ...size, transparent: true });
  await shot('room-og-phone.webp', ['phone-labels'], { clip: [34, 284, 712, 440], width: 1424, art: phone });
  await shot('room-eg-phone.webp', ['phone-labels'], { clip: [22, 862, 736, 490], width: 1472, art: phone });
  await shot('phone-eg.webp', layers.filter(i => i !== 'phone-' + FLOORS[1]), { ...size, transparent: true });
}
await browser.close();
