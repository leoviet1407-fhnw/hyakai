import { readFileSync } from 'node:fs';
const read = f => JSON.parse(readFileSync(new URL('../content/' + f, import.meta.url), 'utf8'));
export const site = read('site.json');
export const cfg = { ...read('booking.json'), from: site.openingDate };
const of = en => Object.fromEntries(['og', 'eg'].map(k => [k, `${site.floors[k].name} (${site.floors[k][en ? 'whereEn' : 'where']})`]));
export const names = { de: of(false), en: of(true) };
import { firstHours } from '../src/hours.js';
import { firstTexts } from '../src/texts.js';
export const menus = { texts: firstTexts(site), photos: { og: [], eg: [] }, hours: firstHours(cfg), partners: site.partners ?? [], og: site.floors.og.menu, eg: site.floors.eg.menu, buffet: site.floors.og.buffet.dishes, events: site.events };
