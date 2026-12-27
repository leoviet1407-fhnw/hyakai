// Keeps bookings in memory. Used by the preview and the tests; `save` lets the preview remember them on this device.
export function memoryStore({ list = [], save = () => {}, saved = {}, keepMenus = () => {}, groups = [], keepGroups = () => {}, photos = {}, keepPhotos = () => {}, versions = [], keepVersions = () => {}, party, partyGuests = [] } = {}) {
  const slots = new Map(), hits = new Map(), key = (r, s) => `${r.floor}|${r.day}|${r.table}|${s}`;
  for (const r of list) if (r.status === 'bestaetigt') for (const s of r.slots) slots.set(key(r, s), r.id);
  return {
    async taken(floor, day) { return new Set([...slots.keys()].filter(k => k.startsWith(`${floor}|${day}|`)).map(k => k.split('|').slice(2).join('|'))); },
    async add(r, s) {
      if (s.some(x => slots.has(key(r, x)))) return false;
      s.forEach(x => slots.set(key(r, x), r.id)); list.push({ ...r, slots: s }); save(list); return true;
    },
    async byToken(h) { return list.find(r => r.tokenHash === h); },
    async byId(id) { return list.find(r => r.id === id); },
    async cancel(id) {
      const r = list.find(x => x.id === id);
      if (!r || r.status !== 'bestaetigt') return false;
      r.status = 'storniert'; r.slots.forEach(s => slots.delete(key(r, s))); save(list); return true;
    },
    async day(d) { return list.filter(r => r.day === d).sort((a, b) => a.start - b.start || a.table.localeCompare(b.table)); },
    async upcoming(d) { return list.filter(r => r.day >= d && r.status === 'bestaetigt').sort((a, b) => a.day.localeCompare(b.day) || a.start - b.start); },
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
    async usedText() { return JSON.stringify([saved, versions]); },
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
    async hit(k, seconds) { const now = Date.now(), a = (hits.get(k) ?? []).filter(t => t > now - seconds * 1000); a.push(now); hits.set(k, a); return a.length; },
  };
}
