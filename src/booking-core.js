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

// Every possible start on a day, before looking at tables.
export function starts(cfg, floor, day) {
  if (cfg.closedDays.includes(day) || day < cfg.from) return [];
  const out = [];
  const spans = cfg.special?.find(s => s.day === day)?.[floor] ?? cfg.floors[floor].hours[DAYS[new Date(day + 'T00:00:00Z').getUTCDay()]] ?? [];
  for (const [a, b] of spans) {
    const close = toMin(b) <= toMin(a) ? toMin(b) + 1440 : toMin(b); // open past midnight
    for (let s = toMin(a); s < 1440 && s <= close - cfg.lastStartBeforeClose; s += cfg.stepMinutes) out.push({ start: s, end: Math.min(s + cfg.stayMinutes, close) });
  }
  return out;
}
export const slotsOf = (cfg, { start, end }) => { const s = []; for (let m = start; m < end; m += cfg.stepMinutes) s.push(m); return s; };

// Free start times with the tables that fit, smallest first. `taken` is a set of "table|slot".
export function freeTimes(cfg, { floor, day, guests, now, team = false }, taken) {
  if (!team && (guests > cfg.maxGuests || day > addDays(now.day, cfg.daysAhead))) return [];
  const fits = cfg.floors[floor].tables.filter(t => t.seats >= guests).sort((a, b) => a.seats - b.seats);
  return starts(cfg, floor, day)
    .filter(t => minutesUntil(now, day, t.start) >= (team ? -cfg.stayMinutes : cfg.leadMinutes))
    .map(t => ({ ...t, tables: fits.filter(x => slotsOf(cfg, t).every(s => !taken.has(`${x.id}|${s}`))).map(x => x.id) }))
    .filter(t => t.tables.length);
}
export const canCancel = (cfg, r, now) => r.status === 'bestaetigt' && minutesUntil(now, r.day, r.start) >= cfg.cancelHours * 60;
