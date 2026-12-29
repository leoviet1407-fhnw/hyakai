let list = [];
try { list = JSON.parse(localStorage.getItem('hyakai-bookings')) || []; } catch { /* start empty */ }
let saved = {};
try { saved = JSON.parse(localStorage.getItem('hyakai-menus')) || {}; } catch { /* the sample menus */ }
let groups = [];
try { groups = JSON.parse(localStorage.getItem('hyakai-groups')) || []; } catch { /* none yet */ }
let versions = [];
try { versions = JSON.parse(localStorage.getItem('hyakai-versions')) || []; } catch { /* none yet */ }
const { c, b, logo } = base, first = M['content'].firstContent(c, b);
// Photos are kept as text, because this browser storage holds only text. When it is full, they last for this visit.
const pack = d => { let s = ''; for (let i = 0; i < d.length; i += 8192) s += String.fromCharCode(...d.subarray(i, i + 8192)); return btoa(s); };
let photos = {};
try { photos = Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem('hyakai-photos')) || {}).map(([k, v]) => [k, Uint8Array.from(atob(v), x => x.charCodeAt(0))])); } catch { /* none yet */ }
const keepPhotos = p => { try { localStorage.setItem('hyakai-photos', JSON.stringify(Object.fromEntries(Object.entries(p).map(([k, v]) => [k, pack(v)])))); } catch { /* this visit only */ } };
window.hyakaiPhoto = id => photos[id] ? 'data:image/jpeg;base64,' + pack(photos[id]) : '';
const store = M['store-memory'].memoryStore({ versions, keepVersions: v => { try { localStorage.setItem('hyakai-versions', JSON.stringify(v)); } catch { /* this visit only */ } }, photos, keepPhotos, list, saved, groups, keepGroups: g => { try { localStorage.setItem('hyakai-groups', JSON.stringify(g)); } catch { /* this visit only */ } }, keepMenus: m => { try { localStorage.setItem('hyakai-menus', JSON.stringify(m)); } catch { /* this visit only */ } }, save: l => { try { localStorage.setItem('hyakai-bookings', JSON.stringify(l)); } catch { /* this visit only */ } } });
const handle = M['booking-app'].createApp({ base: b, first, store, mail: async () => false, newsMail: async () => {}, siteUrl: '', team: { login: () => 'x', logout: () => 'x', allowed: () => true } });
window.hyakaiApi = (method, path, body) => handle(new Request('https://preview.invalid' + path, { method, ...(body && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) }));
// Shows what was published on this device, as the server does on the real site.
const live = Object.fromEntries(Object.keys(M['content'].PARTS).filter(k => saved[k]).map(k => [k, saved[k].menu]));
if (Object.keys(live).length) document.getElementById('de').innerHTML = M['templates'].site({ c, d: M['content'].liveContent(first, live, b), logo, lang: document.documentElement.lang === 'en' ? 'en' : 'de', preview: true, siteUrl: '', photo: window.hyakaiPhoto }).views();
