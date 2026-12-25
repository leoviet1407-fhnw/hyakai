// All pages of the site as HTML, once per language. Guest pages exist in German and English, staff pages in German.
import { zurichNow } from './booking-core.js';
import { menuHtml, buffetHtml, eventsHtml, esc } from './menu.js';
import { hoursHtml, partnersHtml, firstHours, openingSpec } from './hours.js';
import { firstTexts, textHtml, photosHtml } from './texts.js';

// File names of the English pages; pages not listed keep their name.
const EN = { mittagsbuffet: 'lunch-buffet', gruppen: 'groups', reservieren: 'reserve', reservation: 'reservation', kontakt: 'contact', impressum: 'legal-notice', datenschutz: 'privacy' };

export function site({ c, b, logo, lang, preview, release, siteUrl }) {
const tbc = v => v == null ? `<em class="tbc">${T('folgt', 'to follow')}</em>` : esc(v).replace(/\n/g, '<br>');
const T = (de, en) => lang === 'en' ? en : de;
const up = lang === 'en' && !preview ? '../' : ''; // English pages live in en/
const L = (o, key) => T(o[key], o[key + 'En']);
const file = (slug, l = lang) => `${(l === 'en' && EN[slug]) || (slug === 'home' ? 'index' : slug)}.html`;
const href = (slug, q = '') => preview ? '#' + slug : slug === 'home' ? './' : file(slug) + q;
const texts = firstTexts(c), t = key => `<span data-t="${key}">${textHtml(texts, key, lang)}</span>`; // the server puts saved texts in
const week = firstHours(b);
const hours = (k, kind) => `<div data-hours="${k}:${kind}"><!--hours-->${hoursHtml(week, k, kind, lang, { today: zurichNow().day, from: c.openingDate, contact: href('kontakt') })}<!--/hours--></div>`;
const book = f => `href="${href('reservieren', f ? '?etage=' + f : '')}"${f ? ` data-book="${f}"` : ''}`;
const { og, eg } = c.floors, addr = `${esc(c.address.street)}, ${esc(c.address.city)}`;
const map = 'https://www.google.com/maps/search/?api=1&amp;query=' + encodeURIComponent(`Hyakai ${c.address.street} ${c.address.city}`);

const buffetLine = f => f.buffet ? `<p>Buffet: ${t('buffetDays')}, ${t('buffetHours')}</p>` : '';
// The buffet with its counter, on the homepage and on the floor that has one.
const buffet = (f, link, own) => f.buffet ? `<section class="buffet"><div class="in"><div>${own ? `<h1>${T('Mittagsbuffet', 'Lunch buffet')}</h1>` : `<h2>${T('Buffet von', 'Buffet from')} ${t('buffetHours')}</h2>`}<p>${T(`28 bis 30 Gerichte bei ${esc(f.name)}, oben im 1. OG. Heben Sie einen Deckel und entdecken Sie unsere Gerichte.`, `28 to 30 dishes at ${esc(f.name)}, upstairs on the 1st floor. Lift a lid and discover our dishes.`)}</p>${link ? `<a href="${href('mittagsbuffet')}">${T('Zum Mittagsbuffet', 'To the lunch buffet')}</a>` : ''}</div>
<dl><dt>${T('Tage', 'Days')}</dt><dd>${t('buffetDays')}</dd><dt>${T('Zeit', 'Time')}</dt><dd>${t('buffetHours')}</dd><dt>${T('Preis', 'Price')}</dt><dd>${t('buffetPrice')}</dd></dl></div>
<div class="counter" data-buffet><!--buffet-->${buffetHtml(f.buffet.dishes, lang)}<!--/buffet--></div></section>` : '';
const label = (f, k) => `<a class="label ${k}" data-floor="${k}" href="${href(f.slug)}"><small>${esc(L(f, 'where'))}</small> <b>${esc(f.name)}</b><i aria-hidden="true">→</i></a>`;
const art = (desktop, phone, extra = '') => `<picture><source media="(max-width:700px)" srcset="${up}${phone}.webp"><img src="${up}${desktop}.webp" alt="" ${extra}></picture>`;
const hit = (k, d) => `<a href="${href(c.floors[k].slug)}" data-floor="${k}" tabindex="-1"><path d="${d}" fill="transparent"/></a>`;

const home = `<h1 class="skip">Hyakai Winterthur: ${esc(og.name)}, ${esc(eg.name)}</h1>
<div class="stage"><div class="scene"><i class="edge l"></i><i class="edge r"></i>${art('facade', 'phone', 'fetchpriority="high"')}
<div class="floor og">${art('floor-og', 'phone-og')}</div><div class="floor eg"><i class="edge l lit"></i><i class="edge r lit"></i>${art('floor-eg', 'phone-eg')}</div>${art('room-og', 'room-og-phone', 'class="close" data-room="og" fetchpriority="low"')}${art('room-eg', 'room-eg-phone', 'class="close" data-room="eg" fetchpriority="low"')}</div><div class="veil"></div>
<svg class="hit" viewBox="0 0 1600 1000" aria-hidden="true">${hit('og', 'M354 422H1530V604H912V598H354Z')}${hit('eg', 'M912 604H1560V975H900V716H912Z')}</svg>
<svg class="hit p" viewBox="0 0 780 1440" aria-hidden="true">${hit('og', 'M20 280H760V734H20Z')}${hit('eg', 'M20 734H760V1440H20Z')}</svg>
<p class="hint">${T('Drücken Sie auf eine Etage', 'Press a floor')}</p>${label(og, 'og')}${label(eg, 'eg')}</div>
<section class="intro"><div class="in"><div><h2>${t('introTitle')}</h2><p>${t('introText')}</p></div><div><a class="btn" ${book()}>${T('Reservieren', 'Reserve')}</a></div></div></section>
${buffet(og, true)}<div data-events><!--events-->${eventsHtml(c.events, lang, zurichNow().day, { floors: { og: og.name, eg: eg.name }, blanks: preview ? 2 : 0 })}<!--/events--></div><div data-partners><!--partners-->${partnersHtml(c.partners ?? [], lang, { blanks: preview ? 3 : 0 })}<!--/partners--></div><section class="facts"><div class="in">${['og', 'eg'].map(k => [k, c.floors[k]]).map(([k, f]) => `<div><h2>${esc(f.name)}</h2><p>${esc(L(f, 'where'))}</p>${hours(k, 'week')}${buffetLine(f)}<a href="${href(f.slug)}">${T('Zur Karte', 'See the menu')}</a></div>`).join('')}<div><h2>Hyakai</h2><p>${esc(c.address.place)}<br>${addr}</p><a href="${map}">${T('Auf der Karte ansehen', 'View on the map')}</a></div></div></section>`;

// The lift: both floors as buttons, the current one lit.
const knob = k => ({ og: '1', eg: 'EG' }[k]);
const lift = cur => `<div class="lift-panel" role="navigation" aria-label="Lift"><p>Lift</p>${['og', 'eg'].map(k => { const f = c.floors[k], on = k === cur;
  return `<a href="${href(f.slug)}" ${on ? 'aria-current="page"' : `data-lift="${k}"`}><b aria-hidden="true">${knob(k)}</b><span>${esc(f.name)}<small>${on ? T('Sie sind hier', 'You are here') : k === 'og' ? T('Nach oben fahren', 'Go up') : T('Nach unten fahren', 'Go down')}</small></span>${on ? '' : `<i aria-hidden="true">${k === 'og' ? '↑' : '↓'}</i>`}</a>`; }).join('')}</div>`;
const floorPage = (k, f, ok, o) => `<div class="room"><picture><source media="(max-width:700px)" srcset="${up}room-${k}-phone.webp"><img src="${up}room-${k}.webp" alt="${esc(L(f, 'alt'))}"></picture></div>
<section class="title"><div class="in"><div><p>${esc(L(f, 'where'))}</p><h1>${esc(f.name)}</h1><div class="hours">${hours(k, 'today')}</div><a class="btn" ${book(k)}>${T(`${esc(f.name)} reservieren`, `Reserve ${esc(f.name)}`)}</a></div>${lift(k)}</div></section>
${buffet(f, true)}<div data-photos="${k}"><!--photos-->${photosHtml([], lang)}<!--/photos--></div><section class="menu"><div class="in"><p class="about">${t(k + 'About')}</p><div class="cols" data-menu="${k}"><!--menu-->${menuHtml(f.menu, lang)}<!--/menu--></div>
<p class="decl">${T('Herkunft von Fleisch, Fisch und Brot', 'Origin of meat, fish and bread')}: ${t('origin')}<br>${T('Allergene', 'Allergens')}: ${t('allergens')}</p></div></section>
<a class="other" href="${href(o.slug)}" data-lift="${ok}">${art('room-' + ok, `room-${ok}-phone`, 'loading="lazy"')}<span><small>${ok === 'og' ? T('Mit dem Lift nach oben', 'Take the lift up') : T('Mit dem Lift nach unten', 'Take the lift down')}</small>${esc(o.name)} <i aria-hidden="true">${ok === 'og' ? '↑' : '↓'}</i></span></a>`;

const pick = (k, f) => `<label class="pick"><input type="radio" name="etage" id="res-${k}" value="${k}" required>${art('room-' + k, `room-${k}-phone`)}<span><small>${esc(L(f, 'where'))}</small>${esc(f.name)}</span></label>`;
const field = (cls, name, text, attrs) => `<label class="f ${cls}">${text}<input id="res-${name}" name="${name}" ${attrs}></label>`;
const sample = b.placeholder ? `<p class="sample">${T('Beispiel: Zeiten, Tische und Regeln sind noch nicht bestätigt.', 'Sample: times, tables and rules are not confirmed yet.')}${preview ? T(' Buchungen in dieser Vorschau bleiben auf Ihrem Gerät. Es wird nichts verschickt.', ' Bookings in this preview stay on your device. Nothing is sent.') : ''}</p>` : '';
const reservieren = `<section class="plain"><div class="in"><h1>${T('Reservieren', 'Reserve')}</h1><p>${T(`Sie erhalten die Bestätigung sofort und können bis ${b.cancelHours} Stunden vorher selbst stornieren. Ab ${b.maxGuests + 1} Personen rufen Sie uns bitte an:`, `You get your confirmation at once and can cancel online up to ${b.cancelHours} hours before. For ${b.maxGuests + 1} guests or more, please call us:`)} ${t('phone')}. <a href="${href('gruppen')}">${T('Oder schicken Sie uns eine Gruppenanfrage', 'Or send us a group request')}</a>.</p>${sample}
<form id="res-form"><fieldset><legend>${T('Etage', 'Floor')}</legend>${pick('og', og)}${pick('eg', eg)}</fieldset>
${field('w', 'datum', T('Datum', 'Date'), `type="date" data-from="${c.openingDate}" data-ahead="${b.daysAhead}" required`)}${field('w', 'personen', T('Personen', 'Guests'), `type="number" inputmode="numeric" min="1" max="${b.maxGuests}" value="2" required`)}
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
const gruppen = `<section class="plain"><div class="in"><h1>${T('Gruppen und Firmenessen', 'Groups and company meals')}</h1><p>${T(`Für ${b.maxGuests + 1} Personen oder mehr: Schreiben Sie uns, was Sie planen. Wir melden uns mit einem Vorschlag.`, `For ${b.maxGuests + 1} guests or more: tell us what you are planning and we will get back to you with a suggestion.`)}</p>${preview ? `<p class="sample">${T('Vorschau: Anfragen bleiben auf Ihrem Gerät. Es wird nichts verschickt.', 'Preview: requests stay on your device. Nothing is sent.')}</p>` : ''}
<form id="grp-form">${gField('w', 'datum', T('Wunschdatum', 'Preferred date'), `type="date" data-from="${c.openingDate}" required`)}${gField('w', 'personen', T('Personen', 'Guests'), `type="number" inputmode="numeric" min="${b.maxGuests + 1}" max="500" required`)}
<label class="f w">${T('Etage', 'Floor')}<select name="etage"><option value="">${T('Noch offen', 'Not sure yet')}</option><option value="og">${esc(og.name)}</option><option value="eg">${esc(eg.name)}</option></select></label>${gField('w', 'zeit', T('Zeit (freiwillig)', 'Time (optional)'), 'type="time"')}
${gField('w', 'name', 'Name', 'autocomplete="name" maxlength="100" required')}${gField('w', 'firma', T('Firma (freiwillig)', 'Company (optional)'), 'autocomplete="organization" maxlength="100"')}${gField('w', 'email', T('E-Mail', 'Email'), 'type="email" autocomplete="email" maxlength="200" required')}${gField('w', 'telefon', T('Telefon', 'Phone'), 'type="tel" autocomplete="tel" maxlength="40" required')}
<label class="f x">${T('Was planen Sie? (freiwillig)', 'What are you planning? (optional)')}<textarea name="nachricht" rows="4" maxlength="1000"></textarea></label>
<label class="skip" aria-hidden="true">${T('Bitte leer lassen', 'Please leave empty')}<input name="website" tabindex="-1" autocomplete="off"></label>
<p class="f x">${T('Wir verwenden Ihre Angaben nur für diese Anfrage. Mehr dazu unter', 'We only use your details for this request. Read more under')} <a href="${href('datenschutz')}">${T('Datenschutz', 'Privacy')}</a>.</p>
<button class="btn">${T('Anfrage senden', 'Send request')}</button><p class="msg" role="alert"></p></form><div id="grp-done" class="ticket" tabindex="-1" hidden></div></div></section>`;
const reservation = `<section class="plain"><div class="in"><h1>${T('Ihre Reservation', 'Your reservation')}</h1><div id="res-view" class="ticket"></div></div></section>`;
// Staff pages stay German. Both use the same login.
const tabs = cur => `<p class="tabs">${[['team', 'Reservationen'], ['karte', 'Website bearbeiten']].map(([s, n]) => `<a href="${href(s)}"${s === cur ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</p>`;
const karte = `<section class="plain team"><div class="in">${tabs('karte')}<h1>Website bearbeiten</h1>${preview ? '<p class="sample">Vorschau: Ihre Änderungen bleiben auf diesem Gerät. Gäste sehen sie nicht.</p>' : ''}
<p id="menu-login" hidden>Bitte <a href="${href('team')}">melden Sie sich zuerst an</a>.</p>
<form id="menu-form" hidden><fieldset class="switch"><legend>Bearbeiten</legend>${[['og', og.name], ['buffet', 'Buffet'], ['eg', eg.name], ['events', 'Events'], ['hours', 'Öffnungszeiten'], ['partners', 'Partner'], ['texts', 'Texte und Kontakt'], ['photos', 'Fotos']].map(([k, n]) => `<label><input type="radio" name="menu-floor" value="${k}"${k === 'og' ? ' checked' : ''}><span>${esc(n)}</span></label>`).join('')}</fieldset>
<div id="menu-sections"></div><button type="button" class="link" id="menu-add">Neuen Abschnitt hinzufügen</button>
<div class="savebar"><button class="btn">Speichern</button><button type="button" class="link" id="menu-reset">Änderungen verwerfen</button><p id="menu-msg" role="status"></p></div></form></div></section>`;
const team = `<section class="plain team"><div class="in">${tabs('team')}<h1>Reservationen</h1>${sample}
<form id="team-login" hidden>${field('x', 'passwort', 'Passwort', 'type="password" autocomplete="current-password" required')}<button class="btn">Anmelden</button><p class="msg" role="alert"></p></form>
<div id="team-app" hidden><div class="bar"><button type="button" class="step" data-step="-1" aria-label="Tag zurück">‹</button><label class="f">Tag<input type="date" id="team-day"></label><button type="button" class="step" data-step="1" aria-label="Tag vor">›</button><button type="button" class="link" id="team-out">Abmelden</button></div>
<h2 id="team-title"></h2><div id="team-list" class="lists"></div>
<div id="team-groups"></div>
<h2>Telefon oder Laufkundschaft eintragen</h2><form id="team-form"><label class="f">Etage<select name="etage"><option value="og">${esc(og.name)}</option><option value="eg">${esc(eg.name)}</option></select></label>${field('', 'team-personen', 'Personen', 'type="number" inputmode="numeric" min="1" value="2" required').replace('name="team-personen"', 'name="personen"')}<label class="f">Zeit<select name="zeit" required></select></label>
${field('w', 'team-name', 'Name', 'maxlength="100" required').replace('name="team-name"', 'name="name"')}${field('w', 'team-telefon', 'Telefon (freiwillig)', 'type="tel" maxlength="40"').replace('name="team-telefon"', 'name="telefon"')}<label class="f x">Notiz (freiwillig)<input name="wuensche" maxlength="500"></label><button class="btn">Eintragen</button><p class="msg" role="status"></p></form></div></div></section>`;

const kontakt = `<section class="plain"><div class="in"><h1>${T('Kontakt', 'Contact')}</h1><p>${T('Sie finden uns in den Archhöfen in Winterthur, im Erdgeschoss und im 1. Obergeschoss.', 'You will find us at the Archhöfe in Winterthur, on the ground floor and the first floor.')}</p>
<dl><dt>${T('Adresse', 'Address')}</dt><dd>Hyakai, ${esc(c.address.place)}<br>${addr}<br><a href="${map}">${T('Auf der Karte ansehen', 'View on the map')}</a></dd><dt>${T('Telefon', 'Phone')}</dt><dd>${t('phone')}</dd><dt>${T('E-Mail', 'Email')}</dt><dd>${t('email')}</dd>${['og', 'eg'].map(k => [k, c.floors[k]]).map(([k, f]) => `<dt>${esc(f.name)}</dt><dd>${esc(L(f, 'where'))}${hours(k, 'week')}${buffetLine(f)}</dd>`).join('')}</dl><a class="btn" ${book()}>${T('Reservieren', 'Reserve')}</a></div></section>`;
const impressum = `<section class="plain"><div class="in"><h1>${T('Impressum', 'Legal notice')}</h1><dl><dt>${T('Firma', 'Company')}</dt><dd>${tbc(c.operator.company)}</dd><dt>${T('Verantwortlich', 'Responsible')}</dt><dd>${tbc(c.operator.person)}</dd><dt>${T('Adresse', 'Address')}</dt><dd>${tbc(c.operator.address)}</dd><dt>${T('E-Mail', 'Email')}</dt><dd>${t('email')}</dd><dt>UID</dt><dd>${tbc(c.operator.uid)}</dd></dl></div></section>`;
const block = (title, text) => `<h2>${title}</h2><p>${text}</p>`;
const datenschutz = `<section class="plain"><div class="in"><h1>${T('Datenschutz', 'Privacy')}</h1><p>${T('Entwurf. Dieser Text wird vor der Eröffnung geprüft und ergänzt.', 'Draft. This text will be checked and completed before the opening.')}</p>${[
  block(T('Verantwortlich', 'Responsible'), `${tbc(c.operator.company)}, ${t('email')}`),
  block(T('Reservationen', 'Reservations'), T('Wenn Sie reservieren, bearbeiten wir Etage, Datum, Zeit, Personenzahl, Name, E-Mail, Telefon und Ihre Wünsche. Wir brauchen diese Angaben, um den Tisch für Sie bereitzuhalten.', 'When you reserve, we process the floor, date, time, number of guests, name, email, phone and your requests. We need these details to keep the table for you.')),
  block(T('Gruppenanfragen', 'Group requests'), T('Wenn Sie uns eine Gruppenanfrage schicken, bearbeiten wir Datum, Zeit, Personenzahl, Etage, Name, Firma, E-Mail, Telefon und Ihre Nachricht. Wir brauchen diese Angaben, um Ihnen zu antworten.', 'When you send a group request, we process the date, time, number of guests, floor, name, company, email, phone and your message. We need these details to answer you.')),
  block(T('Empfänger und Aufbewahrung', 'Recipients and storage'), `${T('Hosting-Anbieter und Aufbewahrungsdauer', 'Hosting provider and storage period')}: ${tbc(null)}`),
].join('')}</div></section>`;

const missing = `<section class="plain"><div class="in"><h1>Diese Seite gibt es nicht</h1><p>Vielleicht ist der Link alt oder falsch geschrieben. This page does not exist.</p><p class="tabs"><a href="${href('home')}">Zur Startseite</a><a href="${href(og.slug)}">${esc(og.name)}</a><a href="${href(eg.slug)}">${esc(eg.name)}</a><a href="${href('kontakt')}">Kontakt</a></p></div></section>`;

const pages = [
  ['home', T('Restaurant Hyakai Winterthur | Thai, Vietnamesisch & Tapas', 'Hyakai Restaurant Winterthur | Thai, Vietnamese & Tapas'), 'home', home],
  [og.slug, T('Thai & vietnamesisches Restaurant Winterthur | Hyakai', 'Thai & Vietnamese Restaurant Winterthur | Hyakai'), 'og-page', floorPage('og', og, 'eg', eg)],
  [eg.slug, T('Tapas & Streetfood in Winterthur | Hyakai', 'Tapas & Street Food in Winterthur | Hyakai'), 'eg-page', floorPage('eg', eg, 'og', og)],
  ['mittagsbuffet', T('Mittagsbuffet in Winterthur | Hyakai', 'Lunch Buffet in Winterthur | Hyakai'), 'buffet-page', mittagsbuffet], ['gruppen', T('Gruppen & Firmenessen in Winterthur | Hyakai', 'Groups & Company Meals in Winterthur | Hyakai'), '', gruppen],
  ['reservieren', T('Tisch reservieren | Hyakai Winterthur', 'Reserve a table | Hyakai Winterthur'), '', reservieren], ['kontakt', T('Öffnungszeiten & Adresse | Hyakai Winterthur', 'Opening hours & address | Hyakai Winterthur'), '', kontakt],
  ['reservation', T('Ihre Reservation', 'Your reservation') + ' | Hyakai', '', reservation], ...(lang === 'en' ? [] : [['team', 'Team | Hyakai', '', team], ['karte', 'Website bearbeiten | Hyakai', '', karte], ['404', 'Seite nicht gefunden | Hyakai', '', missing]]),
  ['impressum', T('Impressum', 'Legal notice') + ' | Hyakai', '', impressum], ['datenschutz', T('Datenschutz', 'Privacy') + ' | Hyakai', '', datenschutz],
];
const nav = cur => [[og.slug, og.name], [eg.slug, eg.name], ['mittagsbuffet', 'Buffet'], ['gruppen', T('Gruppen', 'Groups')], ['kontakt', T('Kontakt', 'Contact')]].map(([s, n]) => `<a href="${href(s)}"${s === cur ? ' aria-current="page"' : ''}>${esc(n)}</a>`).join('');
const other = lang === 'en' ? 'de' : 'en', hasBoth = s => !['team', 'karte', '404'].includes(s);
const twin = s => preview ? '#' : (lang === 'en' ? '../' : 'en/') + file(hasBoth(s) ? s : 'home', other).replace(/^index\.html$/, '');
const fade = "<script>addEventListener('pagereveal',e=>{let l;try{l=sessionStorage.getItem('lift');sessionStorage.removeItem('lift')}catch{}const v=e.viewTransition;if(!l&&v){v.ready.catch(()=>{});v.skipTransition()}})</script>";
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
    ...(c.phone && { telephone: c.phone }), ...(c.email && { email: c.email }), openingHoursSpecification: openingSpec(week) };
  return `${icon}<link rel="canonical" href="${url(cur)}"><link rel="alternate" hreflang="de" href="${url(cur, 'de')}"><link rel="alternate" hreflang="en" href="${url(cur, 'en')}"><link rel="alternate" hreflang="x-default" href="${url(cur, 'de')}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Hyakai"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(about[cur] ?? about.home)}"><meta property="og:url" content="${url(cur)}"><meta property="og:locale" content="${T('de_CH', 'en_GB')}"><meta property="og:image" content="${siteUrl}share.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
${['home', 'kontakt'].includes(cur) ? `<script type="application/ld+json">${JSON.stringify(place).replace(/</g, '\\u003c')}</script>` : ''}`;
};
const head = (title, cur, extra = '') => `<!DOCTYPE html>
<html lang="${T('de-CH', 'en')}"><head><meta charset="utf-8">${cur === '404' ? '<base href="/">' : ''}<title>${esc(title)}</title>${extra}
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${esc(about[cur] ?? about.home)}">${seo(title, cur)}
${release && !['team', 'karte', 'reservation', '404'].includes(cur) ? '' : '<meta name="robots" content="noindex">'}<link rel="stylesheet" href="${up}style.css">${preview ? '' : fade}</head>`;
const link = (s, n) => `<a href="${href(s)}">${n}</a>`;
const shell = (body, cur) => `<a class="skip" href="#inhalt">${T('Zum Inhalt', 'Skip to content')}</a>${release ? '' : `<p class="note" style="max-width:none">${T('Vorschau. Alles mit «folgt» ist noch nicht bestätigt.', 'Preview. “To follow” means not confirmed yet.')}</p>`}
<header class="top"><div class="in"><a class="logo" href="${href('home')}" aria-label="${T('Hyakai, Startseite', 'Hyakai, home')}">${logo}</a><nav aria-label="${T('Hauptmenü', 'Main menu')}">${nav(cur)}</nav><a class="lang" href="${twin(cur)}" hreflang="${other}" lang="${other}" data-lang="${other}" aria-label="${T('English version', 'Deutsche Version')}">${other.toUpperCase()}</a><a class="btn" ${book()}>${T('Reservieren', 'Reserve')}</a></div></header>
<main id="inhalt">${body}</main>
<footer><div class="in"><p>Hyakai, ${esc(c.address.place)}, ${addr}</p>${link(og.slug, esc(og.name))}${link(eg.slug, esc(eg.name))}${link('mittagsbuffet', T('Mittagsbuffet', 'Lunch buffet'))}${link('gruppen', T('Gruppen', 'Groups'))}${link('kontakt', T('Kontakt', 'Contact'))}${link('impressum', T('Impressum', 'Legal notice'))}${link('datenschutz', T('Datenschutz', 'Privacy'))}${preview ? link('reservation', T('Meine Reservation', 'My reservation')) + (lang === 'en' ? '' : link('team', 'Team-Ansicht') + link('karte', 'Website bearbeiten')) : ''}</div></footer>`;
const scripts = names => names.map(n => `<script src="${up}${n}.js"></script>`).join('');
return { pages, head, shell, scripts, file, url, open };
}
