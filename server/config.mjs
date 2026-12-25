import { readFileSync } from 'node:fs';
import { firstContent } from '../src/content.js';
const read = f => readFileSync(new URL(f, import.meta.url), 'utf8');
export const site = JSON.parse(read('../content/site.json'));
export const base = JSON.parse(read('../content/booking.json'));
export const logo = read('../src/logo.svg').trim();
export const first = firstContent(site, base);
