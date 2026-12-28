// Booking rules that the team can change.
import { isDay } from './booking-core.js';
// [smallest, largest, step, name, hint]
export const RULES = {
  ogSeats: [0, 1000, 1, 'Plätze oben, 1. OG (Personen)', 'So viele Gäste haben gleichzeitig Platz. 0 heisst: keine Grenze.'],
  egSeats: [0, 1000, 1, 'Plätze unten, EG (Personen)', 'So viele Gäste haben gleichzeitig Platz. 0 heisst: keine Grenze.'],
  maxGuests: [1, 50, 1, 'Grösste Gruppe online (Personen)', 'Grössere Gruppen schicken eine Anfrage.'],
  cancelHours: [0, 168, 1, 'Stornieren bis (Stunden vorher)', 'Bis dann können Gäste selbst stornieren. 0 heisst: jederzeit.'],
  leadMinutes: [0, 2880, 5, 'Reservieren bis (Minuten vorher)', 'So kurzfristig ist eine Reservation online noch möglich.'],
  daysAhead: [1, 365, 1, 'Reservieren ab (Tage im Voraus)', 'So weit im Voraus können Gäste reservieren.'],
  stayMinutes: [30, 480, 15, 'Gäste bleiben (Minuten)', 'Danach sind ihre Plätze für die nächsten Gäste frei.'],
  remindDays: [0, 7, 1, 'Erinnerung per E-Mail (Tage vorher)', '0 heisst: keine Erinnerung.'],
  keepMonths: [1, 120, 1, 'Alte Reservationen löschen nach (Monaten)', 'Dann werden Name, Kontakt und Notizen der Gäste gelöscht.'],
  lastStartBeforeClose: [0, 240, 15, 'Letzte Reservation (Minuten vor Schluss)', ''],
};
export function cleanRules(r) {
  const out = {};
  if (!isDay(r?.from)) return 'Bitte wählen Sie den ersten Tag für Reservationen.';
  out.from = r.from;
  for (const [k, [min, max, step, name]] of Object.entries(RULES)) {
    const n = r[k] === '' || r[k] == null ? NaN : Number(r[k]);
    if (!Number.isInteger(n) || n < min || n > max || n % step) return `«${name}»: Bitte geben Sie eine Zahl von ${min} bis ${max} ein${step > 1 ? `, in Schritten von ${step}` : ''}.`;
    out[k] = n;
  }
  return out;
}
// Rules saved when tables were still listed one by one: their seats together.
export const oldRules = r => Object.fromEntries(['og', 'eg'].flatMap(k => r[k + 'Seats'] === undefined && Array.isArray(r[k]) ? [[k + 'Seats', r[k].reduce((n, t) => n + (Number(t.seats) || 0), 0)]] : []));
