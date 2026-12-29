import { peak } from './booking-core.js';
import { newsMemory } from './news-memory.js';
// Keeps bookings in memory. Used by the preview and the tests; `save` lets the preview remember them on this device.
export function memoryStore({ list = [], save = () => {}, saved = {}, keepMenus = () => {}, groups = [], keepGroups = () => {}, photos = {}, keepPhotos = () => {}, versions = [], keepVersions = () => {}, party, partyGuests = [], blocks = [] } = {}) {
  const hits = new Map(), order = (a, b) => a.day.localeCompare(b.day) || a.start - b.start, copy = r => r && structuredClone(r);
  for (const r of list) { r.rev ??= 1; r.note ??= ''; r.links ??= []; r.at ??= new Date().toISOString(); }
  const fits = (r, seats) => seats === undefined || peak(list.filter(x => x.floor === r.floor && x.day === r.day && x.id !== r.id), r.start, r.end) + r.guests <= seats;
  const news = newsMemory();
  return {
    async add(r, seats) { if (!fits(r, seats)) return false; list.push({ ...r, rev: 1, links: [], at: new Date().toISOString() }); save(list); return true; },
    async change(r, rev, seats) {
      const old = list.find(x => x.id === r.id); if (!old || old.rev !== rev) return undefined; if (!fits(r, seats)) return false;
      if (r.day !== old.day) old.reminded = false; Object.assign(old, r, { rev: rev + 1, links: old.links }); save(list); return true;
    },
    async addLink(id, h) { list.find(r => r.id === id)?.links.push(h); save(list); },
    async byToken(h) { return copy(list.find(r => r.tokenHash === h || r.links.includes(h))); },
    async byId(id) { return copy(list.find(r => r.id === id)); },
    async cancel(id) {
      const r = list.find(x => x.id === id);
      if (!r || r.status !== 'bestaetigt') return false;
      r.status = 'storniert'; r.rev++; save(list); return true;
    },
    async day(d) { return copy(list.filter(r => r.day === d).sort(order)); },
    async upcoming(d) { return copy(list.filter(r => r.day >= d && r.status === 'bestaetigt').sort(order)); },
    async search(words) { const w = words.toLowerCase(), d = words.replace(/\D/g, '').replace(/^(0041|41|0)/, ''); return copy(list.filter(r => r.name.toLowerCase().includes(w) || r.email.toLowerCase().includes(w) || (d.length > 3 && r.phone.replace(/\D/g, '').includes(d))).sort((a, b) => order(b, a)).slice(0, 60)); },
    async blocks(d) { return copy(blocks.filter(b => b.day === d).sort((a, b) => a.start - b.start)); },
    async addBlock(b) { blocks.push(b); },
    async dropBlock(id) { blocks = blocks.filter(b => b.id !== id); },
    async due(today, until) { const out = list.filter(r => r.day > today && r.day <= until && r.status === 'bestaetigt' && r.email && !r.reminded && Date.parse(r.at) < Date.now() - 72e6); out.forEach(r => { r.reminded = true; }); return copy(out); },
    async notReminded(ids) { for (const r of list) if (ids.includes(r.id)) r.reminded = false; },
    async sweep(limit) { for (let n = list.length; n--;) if (list[n].day < limit) list.splice(n, 1); groups = groups.filter(r => r.day >= limit); blocks = blocks.filter(b => b.day >= limit); save(list); },
    // Contents: one entry per part, { og: { version, menu } }. Drafts have the same names with 'draft:' in front.
    async contents() { return structuredClone(saved); },
    async saveMenu(floor, menu, version) { if ((saved[floor]?.version ?? 0) !== version) return 0; saved[floor] = { version: version + 1, menu }; keepMenus(saved); return version + 1; },
    async drop(floor, version) { if ((saved[floor]?.version ?? 0) !== version) return false; delete saved[floor]; keepMenus(saved); return true; },
    // Puts the drafts live, all or none, and remembers the result as a version. drafts: { og: its version }, parts: { og: content }.
    async publish(parts, drafts, changed) {
      if (Object.entries(drafts).some(([k, v]) => (saved['draft:' + k]?.version ?? 0) !== v)) return false;
      const live = () => Object.fromEntries(Object.entries(saved).filter(([k]) => !k.startsWith('draft:')).map(([k, v]) => [k, v.menu]));
      const add = what => versions.push({ id: (versions.at(-1)?.id ?? 0) + 1, at: new Date().toISOString(), changed: what, content: structuredClone(live()) });
      if (!versions.length) add([]);
      for (const k in parts) { saved[k] = { version: (saved[k]?.version ?? 0) + 1, menu: parts[k] }; delete saved['draft:' + k]; }
      add(changed); versions.splice(0, versions.length - 50); keepMenus(saved); keepVersions(versions); return true;
    },
    async versions() { return versions.map(({ content, ...v }) => v).reverse(); },
    async version(id) { return versions.find(v => v.id === id)?.content; },
    async usedText() { return JSON.stringify([saved, versions, news.newsText()]); },
    async addPhoto(id, data) { photos[id] = data; keepPhotos(photos); },
    async photo(id) { return photos[id]; },
    async keepPhotos(ids) { for (const id in photos) if (!ids.includes(id)) delete photos[id]; keepPhotos(photos); },
    async addRequest(r) { groups.push(r); keepGroups(groups); },
    async requests() { return groups.filter(r => !r.done).sort((a, b) => a.day.localeCompare(b.day)); },
    async closeRequest(id) { const r = groups.find(x => x.id === id); if (r) { r.done = true; keepGroups(groups); } },
    async party() { return party; },
    async saveParty(p) { party = p; },
    async partyList() { return structuredClone(partyGuests).sort((a, b) => b.at.localeCompare(a.at) || a.email.localeCompare(b.email)); },
    async partyAnswer(r, places, slotPlaces = 0) {
      const others = partyGuests.filter(x => x.email !== r.email), sum = a => a.reduce((n, x) => n + (x.coming ? x.guests : 0), 0);
      for (const [max, taken, slot] of [[places, sum(others), false], [slotPlaces, sum(others.filter(x => x.slot === r.slot)), true]]) if (max && r.coming && r.guests > max - taken) return { left: Math.max(0, max - taken), slot };
      partyGuests = [...others, { ...r, came: false, token: partyGuests.find(x => x.email === r.email)?.token ?? crypto.randomUUID(), at: new Date().toISOString() }];
    },
    async partyByToken(token) { return structuredClone(partyGuests.find(x => x.token === token)); },
    async partyCancel(token) { partyGuests = partyGuests.map(x => x.token === token && x.coming ? { ...x, coming: false, guests: 0, slot: '', diet: '', at: new Date().toISOString() } : x); },
    async partyCame(email, came) { partyGuests = partyGuests.map(x => x.email === email ? { ...x, came } : x); },
    async partySweep(day, limit) { partyGuests = partyGuests.map(x => x.diet && (x.day > day ? x.day : day) < limit ? { ...x, diet: '' } : x); },
    async partyRemove(email) { partyGuests = partyGuests.filter(x => x.email !== email); },
    ...news,
    async hit(k, seconds) { const now = Date.now(), a = (hits.get(k) ?? []).filter(t => t > now - seconds * 1000); a.push(now); hits.set(k, a); return a.length; },
  };
}
