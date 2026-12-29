import { hash } from './booking-help.js';
// The newsletter in memory, for the preview and the tests. The same as server/news-store.mjs; the comments are there.
export function newsMemory({ people = [], letters = [], sends = [], left = new Set() } = {}) {
  const copy = x => x && structuredClone(x), now = () => new Date().toISOString(), one = id => letters.find(n => n.id === id);
  const forIt = (n, p) => p.confirmed && (!n.groups.length || p.groups.some(g => n.groups.includes(g))) && (!n.lang || p.lang === n.lang);
  const waiting = n => people.filter(p => forIt(n, p) && p.confirmed <= n.started && !sends.some(s => s.newsletter === n.id && s.person === p.id)).sort((a, b) => a.confirmed.localeCompare(b.confirmed));
  const view = n => { if (!n) return undefined; const mine = sends.filter(s => s.newsletter === n.id), c = f => mine.filter(f).length; return copy({ ...n, busy: n.busy > Date.now(), sent: c(s => s.status === 'sent'), refused: c(s => s.status === 'refused'), unclear: c(s => s.status === 'sending'), opened: c(s => s.opened && !s.auto), auto: c(s => s.opened && s.auto), clicked: c(s => s.clicks.length), gone: c(s => s.gone), left: ['sendet', 'angehalten'].includes(n.status) ? waiting(n).length : 0 }); };
  const set = (id, from, to) => { const n = one(id); if (!n || n.status !== from) return false; Object.assign(n, to); return true; };
  return {
    newsText: () => letters.map(n => n.blocks),
    async newsAsk(p) { const old = people.find(x => x.email === p.email); if (old?.confirmed) return undefined; if (old) { old.lang = p.lang; old.asked = Date.now(); return old.token; } people.push({ name: '', ...p, asked: Date.now(), confirmed: '' }); return p.token; },
    async newsJoin(token) { const p = people.find(x => x.token === token); if (!p) return false; p.confirmed ||= now(); left.delete(await hash(p.email)); return true; },
    async newsLeave(token) { const p = people.find(x => x.token === token); if (!p) return; people = people.filter(x => x !== p); left.add(await hash(p.email)); const s = sends.findLast(x => x.person === p.id && x.status === 'sent'); if (s) s.gone = true; },
    async newsRemove(id) { const p = people.find(x => x.id === id); if (p) await this.newsLeave(p.token); },
    async newsImport(list, group) {
      let fresh = 0, known = 0, out = 0;
      for (const x of list) {
        if (left.has(await hash(x.email))) { out++; continue; }
        const old = people.find(p => p.email === x.email); if (!old) { fresh++; people.push({ id: crypto.randomUUID(), ...x, groups: [group], lang: 'de', asked: Date.now(), confirmed: now() }); continue; }
        known++; old.name ||= x.name; old.confirmed ||= now(); if (!old.groups.includes(group)) old.groups.push(group);
      }
      return { fresh, known, left: out };
    },
    async newsPeople(q, limit) { const w = q.toLowerCase(); return people.filter(p => p.confirmed && (p.email.includes(w) || p.name.toLowerCase().includes(w))).sort((a, b) => b.confirmed.localeCompare(a.confirmed) || a.email.localeCompare(b.email)).slice(0, limit).map(({ id, email, name, lang, groups, confirmed }) => copy({ id, email, name, lang, groups, confirmed })); },
    async newsGroups() { const all = {}; for (const p of people) if (p.confirmed) for (const g of p.groups) all[g] = (all[g] ?? 0) + 1; return Object.entries(all).sort(([a], [b]) => a < b ? -1 : 1).map(([name, n]) => ({ name, n })); },
    async newsCount(groups = [], lang = '') { return people.filter(p => forIt({ groups, lang }, p)).length; },
    async newsSweep() { people = people.filter(x => x.confirmed || x.asked > Date.now() - 7 * 864e5); },
    async newsList() { const at = n => n.started || n.plan || '9'; return letters.map(view).sort((a, b) => at(b).localeCompare(at(a)) || b.changed.localeCompare(a.changed)); },
    async newsOne(id) { return view(one(id)); },
    async newsSave(n, rev) {
      const old = one(n.id), changed = now(); if (!rev) { if (old) return false; letters.push(copy({ ...n, rev: 1, status: 'entwurf', plan: '', started: '', changed, busy: 0, problem: '' })); return true; }
      if (!old || old.rev !== rev || old.status !== 'entwurf') return false; Object.assign(old, copy(n), { rev: rev + 1, changed, lock: old.lock }); return true;
    },
    async newsUnlock(id) { const n = one(id); if (n?.lock === 'entwurf') n.lock = ''; },
    async newsDrop(id) { letters = letters.filter(x => x.id !== id || x.status !== 'entwurf'); },
    async newsStart(id, rev) { return one(id)?.rev === rev && !one(id).lock && set(id, 'entwurf', { status: 'sendet', started: now(), plan: '' }); },
    async newsPlan(id, rev, at) { return one(id)?.rev === rev && !one(id).lock && set(id, 'entwurf', { status: 'geplant', plan: at }); },
    async newsUnplan(id) { return set(id, 'geplant', { status: 'entwurf', plan: '' }); },
    async newsHalt(id, on, problem = '') { set(id, on ? 'sendet' : 'angehalten', { status: on ? 'angehalten' : 'sendet', problem }); },
    async newsProblem(id, problem) { one(id).problem = problem; },
    async newsDue() { for (const n of letters) if (n.status === 'geplant' && n.plan <= now()) Object.assign(n, { status: 'sendet', started: now() }); return letters.filter(n => n.status === 'sendet').map(n => n.id); },
    async newsBusy(id, seconds) { const n = one(id); if (!n || n.busy > Date.now()) return false; n.busy = Date.now() + seconds * 1000; return true; },
    async newsFree(id) { const n = one(id); if (n) n.busy = 0; },
    async newsNext(id) { const n = one(id), p = n.status === 'sendet' && waiting(n)[0]; if (!p) return undefined; const send = crypto.randomUUID(); sends.push({ id: send, newsletter: id, person: p.id, status: 'sending', opened: '', auto: false, clicks: [], gone: false }); return { send, email: p.email, name: p.name, lang: p.lang, token: p.token }; },
    async newsMark(send, status) { sends.find(s => s.id === send).status = status; },
    async newsUnmark(list) { sends = sends.filter(s => !list.includes(s.id)); },
    async newsDone(id) { set(id, 'sendet', { status: 'gesendet', problem: '' }); },
    async newsOpened(send, auto) { const s = sends.find(x => x.id === send); if (s) { s.auto = (!s.opened || s.auto) && auto; s.opened ||= now(); } },
    async newsOfSend(send) { return copy(one(sends.find(x => x.id === send)?.newsletter)); },
    async newsClicked(send, link) { const s = sends.find(x => x.id === send); s.auto = false; s.opened ||= now(); if (!s.clicks.includes(link)) s.clicks.push(link); },
    async newsClicks(id) { const out = {}; for (const s of sends) if (s.newsletter === id) for (const k of s.clicks) out[k] = (out[k] ?? 0) + 1; return out; },
    async newsReaders(id) { return sends.filter(s => s.newsletter === id && s.opened).flatMap(s => { const p = people.find(x => x.id === s.person); return p ? [{ email: p.email, name: p.name, opened: s.opened, auto: s.auto, clicked: !!s.clicks.length }] : []; }).sort((a, b) => a.auto - b.auto || a.opened.localeCompare(b.opened)).slice(0, 500); },
  };
}
