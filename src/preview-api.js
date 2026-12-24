let list = [];
try { list = JSON.parse(localStorage.getItem('hyakai-bookings')) || []; } catch { /* start empty */ }
let saved = {};
try { saved = JSON.parse(localStorage.getItem('hyakai-menus')) || {}; } catch { /* the sample menus */ }
let groups = [];
try { groups = JSON.parse(localStorage.getItem('hyakai-groups')) || []; } catch { /* none yet */ }
const { cfg, floors } = data, by = f => ({ og: f(floors.og), eg: f(floors.eg) });
// Photos are kept as text, because this browser storage holds only text. When it is full, they last for this visit.
const pack = d => { let s = ''; for (let i = 0; i < d.length; i += 8192) s += String.fromCharCode(...d.subarray(i, i + 8192)); return btoa(s); };
let photos = {};
try { photos = Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem('hyakai-photos')) || {}).map(([k, v]) => [k, Uint8Array.from(atob(v), x => x.charCodeAt(0))])); } catch { /* none yet */ }
const keepPhotos = p => { try { localStorage.setItem('hyakai-photos', JSON.stringify(Object.fromEntries(Object.entries(p).map(([k, v]) => [k, pack(v)])))); } catch { /* this visit only */ } };
window.hyakaiPhoto = id => photos[id] ? 'data:image/jpeg;base64,' + pack(photos[id]) : '';
const store = memoryStore({ photos, keepPhotos, list, saved, groups, keepGroups: g => { try { localStorage.setItem('hyakai-groups', JSON.stringify(g)); } catch { /* this visit only */ } }, keepMenus: m => { try { localStorage.setItem('hyakai-menus', JSON.stringify(m)); } catch { /* this visit only */ } }, save: l => { try { localStorage.setItem('hyakai-bookings', JSON.stringify(l)); } catch { /* this visit only */ } } });
const handle = createApp({ cfg, names: { de: by(f => f.name), en: by(f => f.name) }, menus: { ...by(f => f.menu), buffet: floors.og.buffet.dishes, events: data.events, hours: firstHours(cfg), partners: data.partners, texts: data.texts, photos: { og: [], eg: [] } }, store, mail: async () => false, siteUrl: '', team: { login: () => 'x', logout: () => 'x', allowed: () => true } });
window.hyakaiApi = (method, path, body) => handle(new Request('https://preview.invalid' + path, { method, ...(body && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) }));
// Shows menus saved on this device, as the server does on the real site.
window.hyakaiMenus = () => { const lang = document.documentElement.lang; if (saved.texts) document.querySelectorAll('[data-t]').forEach(e => { e.innerHTML = textHtml(saved.texts.menu, e.dataset.t, lang); }); if (saved.photos) document.querySelectorAll('[data-photos]').forEach(e => { e.innerHTML = photosHtml(saved.photos.menu[e.dataset.photos], lang, window.hyakaiPhoto); }); document.querySelector('[data-partners]').innerHTML = partnersHtml(saved.partners?.menu ?? data.partners, lang, { blanks: saved.partners ? 0 : 3 }); document.querySelectorAll('[data-hours]').forEach(e => { e.innerHTML = hoursHtml(saved.hours?.menu ?? firstHours(cfg), ...e.dataset.hours.split(':'), lang, { today: zurichNow().day, from: cfg.from, contact: '#kontakt' }); }); document.querySelector('[data-events]').innerHTML = eventsHtml(saved.events?.menu ?? data.events, document.documentElement.lang, zurichNow().day, { floors: by(f => f.name), blanks: saved.events ? 0 : 2 }); if (saved.buffet) document.querySelectorAll('[data-buffet]').forEach(b => { b.innerHTML = buffetHtml(saved.buffet.menu, document.documentElement.lang); }); for (const k of ['og', 'eg']) if (saved[k]) document.querySelector(`[data-menu=${k}]`).innerHTML = menuHtml(saved[k].menu, document.documentElement.lang); };
