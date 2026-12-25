// Booking rules and tables that the team can change.
import { isDay } from './booking-core.js';
// [smallest, largest, step, name, hint]
export const RULES = {
  maxGuests: [1, 50, 1, 'Grösste Gruppe online (Personen)', 'Grössere Gruppen schicken eine Anfrage.'],
  cancelHours: [0, 168, 1, 'Stornieren bis (Stunden vorher)', 'Bis dann können Gäste selbst stornieren.'],
  leadMinutes: [0, 2880, 5, 'Reservieren bis (Minuten vorher)', 'So kurzfristig ist eine Reservation online noch möglich.'],
  daysAhead: [1, 365, 1, 'Reservieren ab (Tage im Voraus)', 'So weit im Voraus können Gäste reservieren.'],
  stayMinutes: [30, 480, 15, 'Tisch bleibt besetzt (Minuten)', 'Danach ist der Tisch für die nächsten Gäste frei.'],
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
  for (const k of ['og', 'eg']) {
    if (!Array.isArray(r[k]) || !r[k].length || r[k].length > 100) return 'Jede Etage braucht 1 bis 100 Tische.';
    out[k] = r[k].map(t => ({ id: typeof t?.id === 'string' ? t.id.replace(/[|\u0000-\u001f\u007f]/g, '').trim().slice(0, 20) : '', seats: Number(t?.seats) }));
    if (out[k].some(t => !t.id)) return 'Bitte geben Sie jedem Tisch einen Namen, zum Beispiel O1.';
    const bad = out[k].find(t => !Number.isInteger(t.seats) || t.seats < 1 || t.seats > 100); if (bad) return `Bitte prüfen Sie die Plätze von Tisch ${bad.id}.`;
    const twice = out[k].find((t, n) => out[k].findIndex(x => x.id === t.id) !== n); if (twice) return `Den Tisch ${twice.id} gibt es zweimal.`;
  }
  return out;
}
