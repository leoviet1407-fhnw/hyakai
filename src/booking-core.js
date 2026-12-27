// Booking rules. Runs unchanged on the server and, for the preview, in the browser.
// Times are minutes after midnight in Winterthur; days are 'YYYY-MM-DD'.
export const DAYS = ['so', 'mo', 'di', 'mi', 'do', 'fr', 'sa'];
export const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const toTime = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const dayNumber = d => Date.parse(d + 'T00:00:00Z') / 864e5;
export const addDays = (d, n) => new Date((dayNumber(d) + n) * 864e5).toISOString().slice(0, 10);
export const isDay = d => /^\d{4}-\d\d-\d\d$/.test(d ?? '') && !Number.isNaN(dayNumber(d)) && addDays(d, 0) === d;

export function zurichNow(date = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Zurich', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date).map(x => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, min: p.hour * 60 + +p.minute };
}
const minutesUntil = (now, day, min) => (dayNumber(day) - dayNumber(now.day)) * 1440 + min - now.min;

// Opening times of a floor on a day, as [from, to] in minutes. Closing after midnight is more than 1440.
export function spansOn(cfg, floor, day) {
  if (cfg.closedDays.includes(day) || day < cfg.from) return [];
  const spans = cfg.special?.find(s => s.day === day)?.[floor] ?? cfg.floors[floor].hours[DAYS[new Date(day + 'T00:00:00Z').getUTCDay()]] ?? [];
  return spans.map(([a, b]) => [toMin(a), toMin(b) <= toMin(a) ? toMin(b) + 1440 : toMin(b)]);
}
// Every possible start on a day, before looking at free places.
export function starts(cfg, floor, day) {
  const out = [];
  for (const [open, close] of spansOn(cfg, floor, day)) {
    for (let s = open; s < 1440 && s <= close - cfg.lastStartBeforeClose; s += cfg.stepMinutes) out.push({ start: s, end: Math.min(s + cfg.stayMinutes, close) });
  }
  return out;
}
// The most guests who are there at the same moment between start and end. list: reservations of one floor and day.
export function peak(list, start, end) {
  const there = m => list.reduce((n, r) => n + (r.status !== 'storniert' && r.start <= m && r.end > m ? r.guests : 0), 0);
  return Math.max(there(start), ...list.filter(r => r.start > start && r.start < end).map(r => there(r.start)));
}
// Times that guests can still book. list: reservations of this floor and day.
export function freeTimes(cfg, { floor, day, guests, now }, list) {
  if (guests > cfg.maxGuests || day > addDays(now.day, cfg.daysAhead)) return [];
  return starts(cfg, floor, day).filter(t => minutesUntil(now, day, t.start) >= cfg.leadMinutes && peak(list, t.start, t.end) + guests <= cfg.floors[floor].seats);
}
export const canCancel = (cfg, r, now) => r.status === 'bestaetigt' && minutesUntil(now, r.day, r.start) >= cfg.cancelHours * 60;
