// Small helpers shared by the guests' booking API (booking-app.js) and the team's (desk.js).
export const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
// text: a key of words.js, for what guests read, or a plain German sentence for the team. more: extra fields of the answer.
export class Problem extends Error { constructor(status, code, text, vars, more) { super(text); Object.assign(this, { status, code, vars, more }); } }
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
export const newToken = () => hex(crypto.getRandomValues(new Uint8Array(24)));
export const hash = async t => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
export const text = (v, max) => typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max) : '';
export const isEmail = v => /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(v);
export const niceDay = (d, lang) => new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'de-CH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'));
