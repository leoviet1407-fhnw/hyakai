// All pages of the site as HTML, once per language. Guest pages exist in German and English, staff pages in German.
import { zurichNow } from './booking-core.js';
import { menuHtml, buffetHtml, eventsHtml, esc } from './menu.js';
import { hoursHtml, partnersHtml, openingSpec } from './hours.js';
import { TEXTS, textHtml, photosHtml } from './texts.js';

// File names of the English pages; pages not listed keep their name.
const EN = { mittagsbuffet: 'lunch-buffet', gruppen: 'groups', reservieren: 'reserve', reservation: 'reservation', kontakt: 'contact', impressum: 'legal-notice', datenschutz: 'privacy' };

// c: content/site.json · d: what the team can change (content.js) · edit: for the editor, everything that can be changed gets data-edit="part.place".
export function site({ c, d, logo, lang, preview, release, siteUrl, edit, photo = id => '/api/foto?id=' + id }) {
const mark = p => edit ? ` data-edit="${p}"` : '', b = d.rules;
const tbc = v => !v ? `<em class="tbc">${T('folgt', 'to follow')}</em>` : esc(v).replace(/\n/g, '<br>');
const T = (de, en) => lang === 'en' ? en : de;
const up = lang === 'en' && !preview && !edit ? '../' : ''; // English pages live in en/
const L = (o, key) => T(o[key], o[key + 'En']);
const file = (slug, l = lang) => `${(l === 'en' && EN[slug]) || (slug === 'home' ? 'index' : slug)}.html`;
const href = (slug, q = '') => preview || edit ? '#' + slug : slug === 'home' ? './' : file(slug) + q;
const texts = d.texts, t = key => edit ? `<span${mark('texts.' + key)}>${textHtml(texts, key, lang)}</span>` : textHtml(texts, key, lang);
// Texts that are left out while they are empty. The editor offers to add them.
const extra = (key, tag = 'p') => texts[key] ? `<${tag}>${t(key)}</${tag}>` : edit ? `<button type="button" class="ed-add"${mark('texts.' + key)}>${esc(TEXTS[key].name)} hinzufügen</button>` : '';
const hours = (k, kind) => `<div${mark('hours')}>${hoursHtml(d.hours, k, kind, lang, { today: zurichNow().day, from: b.from, contact: href('kontakt') })}</div>`;
const book = f => `href="${href('reservieren', f ? '?etage=' + f : '')}"${f ? ` data-book="${f}"` : ''}`;
const [og, eg] = ['og', 'eg'].map(k => ({ ...c.floors[k], name: texts[k + 'Name'] })), floors = { og, eg }, addr = `${esc(c.address.street)}, ${esc(c.address.city)}`;
const map = 'https://www.google.com/maps/search/?api=1&amp;query=' + encodeURIComponent(`Hyakai ${c.address.street} ${c.address.city}`);

const buffetLine = f => f.buffet ? `<p>Buffet: ${t('buffetDays')}, ${t('buffetHours')}</p>` : '';
// The buffet with its counter, on the homepage and on the floor that has one.
const buffet = (f, link, own) => f.buffet ? `<section class="buffet"><div class="in"><div>${own ? `<h1>${t('buffetTitle')}</h1>` : `<h2>${T('Buffet von', 'Buffet from')} ${t('buffetHours')}</h2>`}<p>${t('buffetText')}</p>${link ? `<a href="${href('mittagsbuffet')}">${T('Zum Mittagsbuffet', 'To the lunch buffet')}</a>` : ''}</div>
<dl><dt>${T('Tage', 'Days')}</dt><dd>${t('buffetDays')}</dd><dt>${T('Zeit', 'Time')}</dt><dd>${t('buffetHours')}</dd><dt>${T('Preis', 'Price')}</dt><dd>${t('buffetPrice')}</dd></dl></div>
<div class="counter" data-buffet>${buffetHtml(d.buffet, lang, edit)}</div></section>` : '';
const label = (f, k) => `<a class="label ${k}" data-floor="${k}" href="${href(f.slug)}"><small>${esc(L(f, 'where'))}</small> <b>${esc(f.name)}</b><i aria-hidden="true">→</i></a>`;
const art = (desktop, phone, extra = '') => `<picture><source media="(max-width:700px)" srcset="${up}${phone}.webp"><img src="${up}${desktop}.webp" alt="" draggable="false" ${extra}></picture>`;
// The room behind each floor: the team's own photo, or the one that belongs to the building.
const room = (k, attrs = '', alt = '') => { const own = d.photos[k + 'Hero']; return own ? `<img src="${esc(photo(own.id))}" alt="${alt && esc(L(own, 'alt') || own.alt)}" ${attrs}>` : art('room-' + k, `room-${k}-phone`, attrs).replace('alt=""', `alt="${alt}"`); };
const hit = (k, path) => `<a href="${href(c.floors[k].slug)}" data-floor="${k}" tabindex="-1"><path d="${path}" fill="transparent"/></a>`;

const home = `<h1 class="skip">Hyakai Winterthur: ${esc(og.name)}, ${esc(eg.name)}</h1>
<div class="stage"><div class="scene"><i class="edge l"></i><i class="edge r"></i>${art('facade', 'phone', 'fetchpriority="high" decoding="sync"')}
<div class="floor og">${art('floor-og', 'phone-og', 'decoding="sync"')}</div><div class="floor eg"><i class="edge l lit"></i><i class="edge r lit"></i>${art('floor-eg', 'phone-eg', 'decoding="sync"')}</div>${room('og', 'class="close" data-room="og" fetchpriority="low"')}${room('eg', 'class="close" data-room="eg" fetchpriority="low"')}</div><div class="veil"></div>
<svg class="hit" viewBox="0 0 1600 1000" aria-hidden="true">${hit('og', 'M354 422H1530V604H912V598H354Z')}${hit('eg', 'M912 604H1560V975H900V716H912Z')}</svg>
<svg class="hit p" viewBox="0 0 780 1440" aria-hidden="true">${hit('og', 'M20 280H760V734H20Z')}${hit('eg', 'M20 734H760V1440H20Z')}</svg>
<p class="hint">${t('hint')}</p>${label(og, 'og')}${label(eg, 'eg')}</div>
<section class="intro"><div class="in"><div><h2>${t('introTitle')}</h2><p>${t('introText')}</p></div><div><a class="btn" ${book()}>${T('Reservieren', 'Reserve')}</a></div></div></section>
${buffet(og, true)}<div data-events>${eventsHtml(d.events, lang, zurichNow().day, { floors: { og: og.name, eg: eg.name }, blanks: preview && d.untouched.events ? 2 : 0, title: t('eventsTitle'), edit })}</div><div data-partners>${partnersHtml(d.partners, lang, { blanks: preview && d.untouched.partners ? 3 : 0, title: t('partnersTitle'), edit })}</div><section class="facts"><div class="in">${['og', 'eg'].map(k => [k, floors[k]]).map(([k, f]) => `<div><h2>${t(k + 'Name')}</h2><p>${esc(L(f, 'where'))}</p>${hours(k, 'week')}${buffetLine(f)}<a href="${href(f.slug)}">${T('Zur Karte', 'See the menu')}</a></div>`).join('')}<div><h2>Hyakai</h2><p>${esc(c.address.place)}<br>${addr}</p><a href="${map}">${T('Auf der Karte ansehen', 'View on the map')}</a></div></div></section>`;

// The lift: both floors as buttons, the current one lit.
const knob = k => ({ og: '1', eg: 'EG' }[k]);
const lift = cur => `<div class="lift-panel" role="navigation" aria-label="Lift"><p>Lift</p>${['og', 'eg'].map(k => { const f = floors[k], on = k === cur;
  return `<a href="${href(f.slug)}" ${on ? 'aria-current="page"' : `data-lift="${k}"`}><b aria-hidden="true">${knob(k)}</b><span>${esc(f.name)}<small>${on ? T('Sie sind hier', 'You are here') : k === 'og' ? T('Nach oben fahren', 'Go up') : T('Nach unten fahren', 'Go down')}</small></span>${on ? '' : `<i aria-hidden="true">${k === 'og' ? '↑' : '↓'}</i>`}</a>`; }).join('')}</div>`;
const floorPage = (k, f, ok, o) => `<div class="room"${mark(`photos.${k}.hero`)}>${room(k, '', esc(L(f, 'alt')))}</div>
<section class="title"><div class="in"><div><p>${esc(L(f, 'where'))}</p><h1>${t(k + 'Name')}</h1><div class="hours">${hours(k, 'today')}</div><a class="btn" ${book(k)}>${T(`${esc(f.name)} reservieren`, `Reserve ${esc(f.name)}`)}</a></div>${lift(k)}</div></section>
${buffet(f, true)}${photosHtml(d.photos[k], lang, photo, edit && k)}<section class="menu"><div class="in"><p class="about">${t(k + 'About')}</p><div class="cols">${menuHtml(d[k], lang, edit && k)}</div>
<p class="decl">${T('Herkunft von Fleisch, Fisch und Brot', 'Origin of meat, fish and bread')}: ${t('origin')}<br>${T('Allergene', 'Allergens')}: ${t('allergens')}</p></div></section>
<a class="other" href="${href(o.slug)}" data-lift="${ok}">${room(ok, 'loading="lazy"')}<span><small>${ok === 'og' ? T('Mit dem Lift nach oben', 'Take the lift up') : T('Mit dem Lift nach unten', 'Take the lift down')}</small>${esc(o.name)} <i aria-hidden="true">${ok === 'og' ? '↑' : '↓'}</i></span></a>`;

const pick = (k, f) => `<label class="pick"><input type="radio" name="etage" id="res-${k}" value="${k}" required>${room(k)}<span><small>${esc(L(f, 'where'))}</small>${esc(f.name)}</span></label>`;
const field = (cls, name, text, attrs) => `<label class="f ${cls}">${text}<input id="res-${name}" name="${name}" ${attrs}></label>`;
const sample = d.sample ? `<p class="sample"${mark('rules')}>${T('Beispiel: Zeiten, Tische und Regeln sind noch nicht bestätigt.', 'Sample: times, tables and rules are not confirmed yet.')}${preview ? T(' Buchungen in dieser Vorschau bleiben auf Ihrem Gerät. Es wird nichts verschickt.', ' Bookings in this preview stay on your device. Nothing is sent.') : ''}</p>` : '';
const reservieren = `<section class="plain"><div class="in"><h1>${T('Reservieren', 'Reserve')}</h1><p><span${mark('rules')}>${T(`Sie erhalten die Bestätigung sofort und können bis ${b.cancelHours} Stunden vorher selbst stornieren. Ab ${b.maxGuests + 1} Personen rufen Sie uns bitte an:`, `You get your confirmation at once and can cancel online up to ${b.cancelHours} hours before. For ${b.maxGuests + 1} guests or more, please call us:`)}</span> ${t('phone')}. <a href="${href('gruppen')}">${T('Oder schicken Sie uns eine Gruppenanfrage', 'Or send us a group request')}</a>.</p>${extra('reserveNote')}${edit ? extra('mailNote') : ''}${sample}
<form id="res-form"><fieldset><legend>${T('Etage', 'Floor')}</legend>${pick('og', og)}${pick('eg', eg)}</fieldset>
${field('w', 'datum', T('Datum', 'Date'), `type="date" data-from="${b.from}" data-ahead="${b.daysAhead}" required`)}${field('w', 'personen', T('Personen', 'Guests'), `type="number" inputmode="numeric" min="1" max="${b.maxGuests}" value="2" required`)}
<fieldset class="times"><legend>${T('Zeit', 'Time')}</legend><p id="res-hint" role="status">${T('Wählen Sie Etage und Datum, dann sehen Sie die freien Zeiten.', 'Choose a floor and a date to see the free times.')}</p><div id="res-times"></div></fieldset>
${field('x', 'name', 'Name', 'autocomplete="name" maxlength="100" required')}${field('w', 'email', T('E-Mail', 'Email'), 'type="email" autocomplete="email" maxlength="200" required')}${field('w', 'telefon', T('Telefon', 'Phone'), 'type="tel" autocomplete="tel" maxlength="40" required')}
<label class="f x">${T('Wünsche (freiwillig)', 'Requests (optional)')}<textarea id="res-wuensche" name="wuensche" rows="3" maxlength="500"></textarea></label>
<label class="skip" aria-hidden="true">${T('Bitte leer lassen', 'Please leave empty')}<input name="website" tabindex="-1" autocomplete="off"></label>
<p class="f x">${T('Wir verwenden Ihre Angaben nur für diese Reservation. Mehr dazu unter', 'We only use your details for this reservation. Read more under')} <a href="${href('datenschutz')}">${T('Datenschutz', 'Privacy')}</a>.</p>
<button class="btn">${T('Jetzt reservieren', 'Reserve now')}</button><p id="res-msg" role="alert"></p></form><div id="res-done" class="ticket" data-page="${file('reservation')}" tabindex="-1" hidden></div></div></section>`;
// Lunch buffet: its own address, so it can be found and shared.
const mittagsbuffet = `${buffet(og, false, true)}<section class="plain"><div class="in"><h2>${T('Gut zu wissen', 'Good to know')}</h2><dl><dt>${T('Wo', 'Where')}</dt><dd>${esc(og.name)}, ${T('oben im 1. OG', 'upstairs on the 1st floor')}<br>${esc(c.address.place)}, ${addr}<br><a href="${map}">${T('Auf der Karte ansehen', 'View on the map')}</a></dd><dt>${T('Wann', 'When')}</dt><dd>${t('buffetDays')}, ${t('buffetHours')}</dd><dt>${T('Reservation fürs Buffet', 'Reserving for the buffet')}</dt><dd>${t('buffetReserve')}</dd><dt>${T('Allergene', 'Allergens')}</dt><dd>${t('allergens')}</dd></dl><p><a href="${href(og.slug)}">${T(`Zur Karte von ${esc(og.name)}`, `See the ${esc(og.name)} menu`)}</a></p></div></section>`;
// Groups: a request, not a booking. The team answers it.
const gField = (cls, name, text, attrs) => `<label class="f ${cls}">${text}<input id="grp-${name}" name="${name}" ${attrs}></label>`;
const gruppen = `<section class="plain"><div class="in"><h1>${t('groupsTitle')}</h1><p><span${mark('rules')}>${T(`Ab ${b.maxGuests + 1} Personen.`, `From ${b.maxGuests + 1} guests.`)}</span> ${t('groupsText')}</p>${preview ? `<p class="sample">${T('Vorschau: Anfragen bleiben auf Ihrem Gerät. Es wird nichts verschickt.', 'Preview: requests stay on your device. Nothing is sent.')}</p>` : ''}
<form id="grp-form">${gField('w', 'datum', T('Wunschdatum', 'Preferred date'), `type="date" data-from="${b.from}" required`)}${gField('w', 'personen', T('Personen', 'Guests'), `type="number" inputmode="numeric" min="${b.maxGuests + 1}" max="500" required`)}
<label class="f w">${T('Etage', 'Floor')}<select name="etage"><option value="">${T('Noch offen', 'Not sure yet')}</option><option value="og">${esc(og.name)}</option><option value="eg">${esc(eg.name)}</option></select></label>${gField('w', 'zeit', T('Zeit (freiwillig)', 'Time (optional)'), 'type="time"')}
${gField('w', 'name', 'Name', 'autocomplete="name" maxlength="100" required')}${gField('w', 'firma', T('Firma (freiwillig)', 'Company (optional)'), 'autocomplete="organization" maxlength="100"')}${gField('w', 'email', T('E-Mail', 'Email'), 'type="email" autocomplete="email" maxlength="200" required')}${gField('w', 'telefon', T('Telefon', 'Phone'), 'type="tel" autocomplete="tel" maxlength="40" required')}
<label class="f x">${T('Was planen Sie? (freiwillig)', 'What are you planning? (optional)')}<textarea name="nachricht" rows="4" maxlength="1000"></textarea></label>
<label class="skip" aria-hidden="true">${T('Bitte leer lassen', 'Please leave empty')}<input name="website" tabindex="-1" autocomplete="off"></label>
<p class="f x">${T('Wir verwenden Ihre Angaben nur für diese Anfrage. Mehr dazu unter', 'We only use your details for this request. Read more under')} <a href="${href('datenschutz')}">${T('Datenschutz', 'Privacy')}</a>.</p>
<button class="btn">${T('Anfrage senden', 'Send request')}</button><p class="msg" role="alert"></p></form><div id="grp-done" class="ticket" tabindex="-1" hidden></div></div></section>`;
const reservation = `<section class="plain"><div class="in"><h1>${T('Ihre Reservation', 'Your reservation')}</h1><div id="res-view" class="ticket"></div></div></section>`;
// Staff pages stay German. Both use the same login.
const tabs = cur => `<p class="tabs">${[['team', 'Reservationen'], ['karte', 'Website bearbeiten']].map(([s, n]) => `<a href="${href(s)}"${s === cur ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</p>`;
const karte = `<div id="editor" data-team="${href('team')}"><h1 class="skip">Website bearbeiten</h1><p id="ed-login" hidden>Bitte <a href="${href('team')}">melden Sie sich zuerst an</a>.</p><p id="ed-wait" role="status">Der Editor wird geladen.</p></div>`;
const team = `<section class="plain team"><div class="in">${tabs('team')}<h1>Reservationen</h1>${sample}
<form id="team-login" hidden>${field('x', 'passwort', 'Passwort', 'type="password" autocomplete="current-password" required')}<button class="btn">Anmelden</button><p class="msg" role="alert"></p></form>
<div id="team-app" hidden><div class="bar"><button type="button" class="step" data-step="-1" aria-label="Tag zurück">‹</button><label class="f">Tag<input type="date" id="team-day"></label><button type="button" class="step" data-step="1" aria-label="Tag vor">›</button><button type="button" class="link" id="team-out">Abmelden</button></div>
<h2 id="team-title"></h2><div id="team-list" class="lists"></div>
<div id="team-groups"></div>
<h2>Telefon oder Laufkundschaft eintragen</h2><form id="team-form"><label class="f">Etage<select name="etage"><option value="og">${esc(og.name)}</option><option value="eg">${esc(eg.name)}</option></select></label>${field('', 'team-personen', 'Personen', 'type="number" inputmode="numeric" min="1" value="2" required').replace('name="team-personen"', 'name="personen"')}<label class="f">Zeit<select name="zeit" required></select></label>
${field('w', 'team-name', 'Name', 'maxlength="100" required').replace('name="team-name"', 'name="name"')}${field('w', 'team-telefon', 'Telefon (freiwillig)', 'type="tel" maxlength="40"').replace('name="team-telefon"', 'name="telefon"')}<label class="f x">Notiz (freiwillig)<input name="wuensche" maxlength="500"></label><button class="btn">Eintragen</button><p class="msg" role="status"></p></form></div></div></section>`;

const social = ['instagram', 'facebook'].map(k => texts[k] ? `<a href="${esc(texts[k])}"${mark('texts.' + k)} target="_blank" rel="noopener">${k === 'instagram' ? 'Instagram' : 'Facebook'}</a>` : extra(k)).filter(Boolean).join('<br>');
const kontakt = `<section class="plain"><div class="in"><h1>${T('Kontakt', 'Contact')}</h1><p>${t('contactText')}</p>
<dl><dt>${T('Adresse', 'Address')}</dt><dd>Hyakai, ${esc(c.address.place)}<br>${addr}<br><a href="${map}">${T('Auf der Karte ansehen', 'View on the map')}</a></dd><dt>${T('Telefon', 'Phone')}</dt><dd>${t('phone')}</dd><dt>${T('E-Mail', 'Email')}</dt><dd>${t('email')}</dd>${social ? `<dt>Social Media</dt><dd>${social}</dd>` : ''}${['og', 'eg'].map(k => [k, floors[k]]).map(([k, f]) => `<dt>${t(k + 'Name')}</dt><dd>${esc(L(f, 'where'))}${hours(k, 'week')}${buffetLine(f)}</dd>`).join('')}</dl><a class="btn" ${book()}>${T('Reservieren', 'Reserve')}</a></div></section>`;
const impressum = `<section class="plain"><div class="in"><h1>${T('Impressum', 'Legal notice')}</h1><dl><dt>${T('Firma', 'Company')}</dt><dd${mark('legal.company')}>${tbc(d.legal.company)}</dd><dt>${T('Verantwortlich', 'Responsible')}</dt><dd${mark('legal.company')}>${tbc(d.legal.person)}</dd><dt>${T('Adresse', 'Address')}</dt><dd${mark('legal.company')}>${tbc(d.legal.address)}</dd><dt>${T('E-Mail', 'Email')}</dt><dd>${t('email')}</dd><dt>UID</dt><dd${mark('legal.company')}>${tbc(d.legal.uid)}</dd></dl></div></section>`;
const block = (title, text, place) => `<div${place ? mark(place) : ''}><h2>${title}</h2><p>${text}</p></div>`;
const datenschutz = `<section class="plain"><div class="in"><h1>${T('Datenschutz', 'Privacy')}</h1>${d.legal.checked && !edit ? '' : `<p${mark('legal.checked')}>${d.legal.checked ? 'Der Text ist als geprüft markiert.' : T('Entwurf. Dieser Text wird vor der Eröffnung geprüft und ergänzt.', 'Draft. This text will be checked and completed before the opening.')}</p>`}${block(T('Verantwortlich', 'Responsible'), `${tbc(d.legal.company)}, ${textHtml(texts, 'email', lang)}`, 'legal.company')}${d.legal.sections.map((s, n) => block(esc(L(s, 'title') || s.title), tbc(L(s, 'text') || s.text), 'legal.s.' + n)).join('')}${edit ? `<button type="button" class="ed-add"${mark('legal.s.+')}>Abschnitt hinzufügen</button>` : ''}</div></section>`;

const missing = `<section class="plain"><div class="in"><h1>Diese Seite gibt es nicht</h1><p>Vielleicht ist der Link alt oder falsch geschrieben. This page does not exist.</p><p class="tabs"><a href="${href('home')}">Zur Startseite</a><a href="${href(og.slug)}">${esc(og.name)}</a><a href="${href(eg.slug)}">${esc(eg.name)}</a><a href="${href('kontakt')}">Kontakt</a></p></div></section>`;

// What the site writes for Google by itself; the team's own titles and descriptions replace it.
const G = { home: 'home', [og.slug]: 'og', [eg.slug]: 'eg' }, google = (slug, f) => { const o = d.google[G[slug] ?? slug]; return o && (L(o, f) || o[f]); };
const pages = [
  ['home', T('Restaurant Hyakai Winterthur | Thai, Vietnamesisch & Tapas', 'Hyakai Restaurant Winterthur | Thai, Vietnamese & Tapas'), 'home', home],
  [og.slug, T('Thai & vietnamesisches Restaurant Winterthur | Hyakai', 'Thai & Vietnamese Restaurant Winterthur | Hyakai'), 'og-page', floorPage('og', og, 'eg', eg)],
  [eg.slug, `${eg.name} in Winterthur | Hyakai`, 'eg-page', floorPage('eg', eg, 'og', og)],
  ['mittagsbuffet', T('Mittagsbuffet in Winterthur | Hyakai', 'Lunch Buffet in Winterthur | Hyakai'), 'buffet-page', mittagsbuffet], ['gruppen', T('Gruppen & Firmenessen in Winterthur | Hyakai', 'Groups & Company Meals in Winterthur | Hyakai'), '', gruppen],
  ['reservieren', T('Tisch reservieren | Hyakai Winterthur', 'Reserve a table | Hyakai Winterthur'), '', reservieren], ['kontakt', T('Öffnungszeiten & Adresse | Hyakai Winterthur', 'Opening hours & address | Hyakai Winterthur'), '', kontakt],
  ['reservation', T('Ihre Reservation', 'Your reservation') + ' | Hyakai', '', reservation], ...(lang === 'en' ? [] : [['team', 'Team | Hyakai', '', team], ['karte', 'Website bearbeiten | Hyakai', 'editor-page', karte], ['404', 'Seite nicht gefunden | Hyakai', '', missing]]),
  ['impressum', T('Impressum', 'Legal notice') + ' | Hyakai', '', impressum], ['datenschutz', T('Datenschutz', 'Privacy') + ' | Hyakai', '', datenschutz],
];
const nav = cur => [[og.slug, og.name], [eg.slug, eg.name], ['mittagsbuffet', 'Buffet'], ['gruppen', T('Gruppen', 'Groups')], ['kontakt', T('Kontakt', 'Contact')]].map(([s, n]) => `<a href="${href(s)}"${s === cur ? ' aria-current="page"' : ''}>${esc(n)}</a>`).join('');
const other = lang === 'en' ? 'de' : 'en', hasBoth = s => !['team', 'karte', '404'].includes(s);
const twin = s => preview ? '#' : (lang === 'en' ? '../' : 'en/') + file(hasBoth(s) ? s : 'home', other).replace(/^index\.html$/, '');
// Pages change at once, except between the floors and from a floor back home: those fade.
const fade = cur => "<script>addEventListener('pagereveal',e=>{let l;try{l=sessionStorage.getItem('lift')" + (cur === 'home' ? "||sessionStorage.getItem('from')" : '') + ";sessionStorage.removeItem('lift')}catch{}const v=e.viewTransition;if(!l&&v){v.ready.catch(()=>{});v.skipTransition()}})</script>";
// One description per page, for search results and shared links.
const about = {
  home: T('Restaurant in den Archhöfen Winterthur: oben thailändische und vietnamesische Küche, unten internationale Tapas und Streetfood. Karte ansehen und online reservieren.', 'Restaurant at the Archhöfe in Winterthur: Thai and Vietnamese cooking upstairs, international tapas and street food downstairs. See the menus and reserve online.'),
  [og.slug]: T('Thailändische und vietnamesische Küche im 1. OG der Archhöfe Winterthur. Karte, Mittagsbuffet und Online-Reservation.', 'Thai and Vietnamese cooking on the 1st floor of the Archhöfe in Winterthur. Menu, lunch buffet and online reservations.'),
  [eg.slug]: T('Internationale Tapas und Streetfood, ganz ungezwungen, im Erdgeschoss der Archhöfe Winterthur. Karte, Öffnungszeiten und Online-Reservation.', 'Casual international tapas and street food on the ground floor of the Archhöfe in Winterthur. Menu, opening hours and online reservations.'),
  mittagsbuffet: T('Mittagsbuffet mit 28 bis 30 Gerichten im Restaurant Hyakai in den Archhöfen Winterthur. Tage, Zeiten, Preis und Gerichte.', 'Lunch buffet with 28 to 30 dishes at the Hyakai restaurant in the Archhöfe, Winterthur. Days, times, price and dishes.'),
  gruppen: T(`Essen mit Gruppe oder Firma im Hyakai in Winterthur, ab ${b.maxGuests + 1} Personen. Schicken Sie uns Datum und Personenzahl, wir machen einen Vorschlag.`, `Meals for groups and companies at Hyakai in Winterthur, from ${b.maxGuests + 1} guests. Send us the date and number of guests for a suggestion.`),
  reservieren: T('Reservieren Sie online einen Tisch im Hyakai in Winterthur. Sie erhalten die Bestätigung sofort.', 'Reserve a table at Hyakai in Winterthur online. You get your confirmation at once.'),
  kontakt: T('Adresse, Öffnungszeiten, Telefon und Karte: Hyakai, Archhöfe, Archplatz 2, 8400 Winterthur.', 'Address, opening hours, phone and map: Hyakai, Archhöfe, Archplatz 2, 8400 Winterthur.'),
  impressum: T('Impressum des Restaurants Hyakai in Winterthur.', 'Legal notice of the Hyakai restaurant in Winterthur.'), datenschutz: T('So verwendet das Restaurant Hyakai in Winterthur Ihre Angaben.', 'How the Hyakai restaurant in Winterthur uses your details.'),
};
const url = (s, l = lang) => siteUrl + (l === 'en' ? 'en/' : '') + (s === 'home' ? '' : file(s, l));
const open = s => !['team', 'karte', 'reservation', '404'].includes(s);
// What Google and WhatsApp read. Full addresses need the domain, so this appears once siteUrl is set.
const seo = (title, cur) => {
  const icon = `<link rel="icon" href="${up}icon.svg" type="image/svg+xml">`;
  if (preview || !siteUrl || !open(cur)) return preview ? '' : icon;
  const place = { '@context': 'https://schema.org', '@type': 'Restaurant', '@id': url('home', 'de') + '#restaurant', name: 'Hyakai', url: url('home', 'de'), image: siteUrl + 'share.jpg',
    address: { '@type': 'PostalAddress', streetAddress: c.address.street, postalCode: c.address.city.split(' ')[0], addressLocality: c.address.city.split(' ').slice(1).join(' '), addressCountry: 'CH' },
    servesCuisine: T(['Thailändisch', 'Vietnamesisch', 'Internationale Tapas'], ['Thai', 'Vietnamese', 'International tapas']), menu: [url(og.slug), url(eg.slug)], acceptsReservations: url('reservieren'),
    ...(texts.phone && { telephone: texts.phone }), ...(texts.email && { email: texts.email }), ...((texts.instagram || texts.facebook) && { sameAs: [texts.instagram, texts.facebook].filter(Boolean) }), openingHoursSpecification: openingSpec(d.hours) };
  return `${icon}<link rel="canonical" href="${url(cur)}"><link rel="alternate" hreflang="de" href="${url(cur, 'de')}"><link rel="alternate" hreflang="en" href="${url(cur, 'en')}"><link rel="alternate" hreflang="x-default" href="${url(cur, 'de')}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Hyakai"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(google(cur, 'text') || (about[cur] ?? about.home))}"><meta property="og:url" content="${url(cur)}"><meta property="og:locale" content="${T('de_CH', 'en_GB')}"><meta property="og:image" content="${siteUrl}share.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
${['home', 'kontakt'].includes(cur) ? `<script type="application/ld+json">${JSON.stringify(place).replace(/</g, '\\u003c')}</script>` : ''}`;
};
const head = (title, cur, extra = '') => `<!DOCTYPE html>
<html lang="${T('de-CH', 'en')}"><head><meta charset="utf-8">${cur === '404' ? '<base href="/">' : ''}<title>${esc(title)}</title>${extra}
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${esc(google(cur, 'text') || (about[cur] ?? about.home))}">${seo(title, cur)}
${release && !['team', 'karte', 'reservation', '404'].includes(cur) ? '' : '<meta name="robots" content="noindex">'}<link rel="stylesheet" href="${up}style.css">${preview ? '' : fade(cur)}</head>`;
const link = (s, n) => `<a href="${href(s)}">${n}</a>`;
const shell = (body, cur) => cur === 'karte' && !preview ? body : `<a class="skip" href="#inhalt">${T('Zum Inhalt', 'Skip to content')}</a>${release || edit ? '' : `<p class="note" style="max-width:none">${T('Vorschau. Alles mit «folgt» ist noch nicht bestätigt.', 'Preview. “To follow” means not confirmed yet.')}</p>`}
<header class="top"><div class="in"><a class="logo" href="${href('home')}" aria-label="${T('Hyakai, Startseite', 'Hyakai, home')}">${logo}</a><nav aria-label="${T('Hauptmenü', 'Main menu')}">${nav(cur)}</nav><a class="lang" href="${twin(cur)}" hreflang="${other}" lang="${other}" data-lang="${other}" aria-label="${T('English version', 'Deutsche Version')}">${other.toUpperCase()}</a><a class="btn" ${book()}>${T('Reservieren', 'Reserve')}</a></div></header>
<main id="inhalt">${body}</main>
<footer><div class="in"><p>Hyakai, ${esc(c.address.place)}, ${addr}</p>${link(og.slug, esc(og.name))}${link(eg.slug, esc(eg.name))}${link('mittagsbuffet', T('Mittagsbuffet', 'Lunch buffet'))}${link('gruppen', T('Gruppen', 'Groups'))}${link('kontakt', T('Kontakt', 'Contact'))}${link('impressum', T('Impressum', 'Legal notice'))}${link('datenschutz', T('Datenschutz', 'Privacy'))}${texts.instagram ? `<a href="${esc(texts.instagram)}" target="_blank" rel="noopener">Instagram</a>` : ''}${texts.facebook ? `<a href="${esc(texts.facebook)}" target="_blank" rel="noopener">Facebook</a>` : ''}${preview ? link('reservation', T('Meine Reservation', 'My reservation')) + (lang === 'en' ? '' : link('team', 'Team-Ansicht') + link('karte', 'Website bearbeiten')) : ''}</div></footer>`;
const scripts = names => names.map(n => `<script src="${up}${n}.js"></script>`).join('');
const auto = Object.fromEntries(pages.map(([k, title]) => [G[k] ?? k, { title, text: about[k] ?? '' }]));
for (const p of pages) p[1] = google(p[0], 'title') || p[1];
const CLIENT = ['site', 'common', 'booking', 'buffet', 'groups'];
const full = k => { const [slug, title, cls, html] = pages.find(p => p[0] === k); return `${head(title, slug, slug === 'karte' || edit ? '<link rel="stylesheet" href="editor.css">' : '')}<body class="${cls}">${shell(html, slug)}${scripts(edit ? ['editor-frame'] : slug === 'karte' ? ['common', 'kit', 'editor'] : CLIENT)}</body></html>`; };
// All pages in one, for the preview.
const views = () => shell(pages.map(([k, title, cls, html], i) => `<div data-view="${k}" data-title="${esc(title)}" data-body="${cls}" class="${cls}" tabindex="-1" style="outline:0"${i ? ' hidden' : ''}>${html}</div>`).join('\n'), 'home');
return { pages, head, shell, scripts, file, url, open, full, views, auto };
}
