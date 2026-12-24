// Keeps bookings in memory. Used by the preview and the tests; `save` lets the preview remember them on this device.
export function memoryStore({ list = [], save = () => {}, saved = {}, keepMenus = () => {}, groups = [], keepGroups = () => {}, photos = {}, keepPhotos = () => {} } = {}) {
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
    async menu(floor) { return saved[floor]; },
    async saveMenu(floor, menu, version) { if ((saved[floor]?.version ?? 0) !== version) return 0; saved[floor] = { version: version + 1, menu }; keepMenus(saved); return version + 1; },
    async addPhoto(id, data) { photos[id] = data; keepPhotos(photos); },
    async photo(id) { return photos[id]; },
    async keepPhotos(ids) { for (const id in photos) if (!ids.includes(id)) delete photos[id]; keepPhotos(photos); },
    async addRequest(r) { groups.push(r); keepGroups(groups); },
    async requests() { return groups.filter(r => !r.done).sort((a, b) => a.day.localeCompare(b.day)); },
    async closeRequest(id) { const r = groups.find(x => x.id === id); if (r) { r.done = true; keepGroups(groups); } },
    async hit(k, seconds) { const now = Date.now(), a = (hits.get(k) ?? []).filter(t => t > now - seconds * 1000); a.push(now); hits.set(k, a); return a.length; },
  };
}
