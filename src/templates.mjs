// All pages of the site as HTML, once per language. Guest pages exist in German and English, staff pages in German.
import { zurichNow } from './booking-core.js';
import { menuHtml, buffetHtml, esc } from './menu.js';
import { comingEvents, eventsHtml, eventHtml, eventData, eventId, whenText } from './events.js';
import { hoursHtml, partnersHtml, openingSpec } from './hours.js';
import { TEXTS, textHtml, photosHtml } from './texts.js';
import { staffNav } from './staff-nav.js';
import { WORDS, GROUPS, speak, clientWords, cancelTerm } from './words.js';

// File names of the English pages; pages not listed keep their name.
const EN = { mittagsbuffet: 'lunch-buffet', events: 'events', gruppen: 'groups', reservieren: 'reserve', reservation: 'reservation', kontakt: 'contact', impressum: 'legal-notice', datenschutz: 'privacy' };

// news: may guests sign up for the newsletter? Only once its mailbox is set up.
// c: content/site.json · d: what the team can change (content.js) · edit: for the editor, everything that can be changed gets data-edit="part.place".
export function site({ c, d, logo, lang, preview, release, edit, news = !!(preview || edit), siteUrl, photo = id => '/api/foto?id=' + id }) {
const mark = p => edit ? ` data-edit="${p}"` : '', b = d.rules, say = speak(d.words, lang);
// Fixed words (words.js). w: visible text, the editor can press it; vars are HTML. wa: for attributes; vars are plain text.
const press = (path, html) => edit ? `<ed-t${mark(path)}>${html}</ed-t>` : html;
const w = (key, vars = {}) => press('words.' + key, esc(say(key, Object.fromEntries(WORDS[key].holes.map(h => [h, `{${h}}`])))).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? ''));
const wa = (key, vars) => esc(say(key, vars));
const tbc = v => !v ? `<em class="tbc">${wa('tbc')}</em>` : esc(v).replace(/\n/g, '<br>');
const T = (de, en) => lang === 'en' ? en : de;
const up = lang === 'en' && !preview && !edit ? '../' : ''; // English pages live in en/
const L = (o, key) => T(o[key], o[key + 'En']);
const file = (slug, l = lang) => `${(l === 'en' && EN[slug]) || (slug === 'home' ? 'index' : slug)}.html`;
const href = (slug, q = '') => preview || edit ? '#' + slug : slug === 'home' ? './' : file(slug) + q;
const texts = d.texts, t = key => press('texts.' + key, textHtml(texts, key, lang, say)), plain = key => (lang === 'en' && texts[key + 'En']) || texts[key];
// Texts that are left out while they are empty. The editor offers to add them.
const extra = (key, tag = 'p') => texts[key] ? `<${tag}>${t(key)}</${tag}>` : edit ? `<button type="button" class="ed-add"${mark('texts.' + key)}>${esc(TEXTS[key].name)} hinzufügen</button>` : '';
// What each floor cooks, next to its name.
const kitchen = (k, tag, cls = '') => texts[k + 'Kitchen'] ? `<${tag}${cls && ` class="${cls}"`}>${t(k + 'Kitchen')}</${tag}>` : tag === 'p' ? extra(k + 'Kitchen') : '';
const hours = (k, kind) => `<div${mark('hours')}>${hoursHtml(d.hours, k, kind, lang, { today: zurichNow().day, from: b.from, contact: href('kontakt'), say })}</div>`;
const book = f => `href="${href('reservieren', f ? '?etage=' + f : '')}"${f ? ` data-book="${f}"` : ''}`;
const [og, eg] = ['og', 'eg'].map(k => ({ ...c.floors[k], name: texts[k + 'Name'] })), floors = { og, eg }, addr = `${t('street')}, ${t('city')}`, whole = `${texts.brand}, ${texts.place}, ${texts.street}, ${texts.city}`;
const map = 'https://www.google.com/maps/search/?api=1&amp;query=' + encodeURIComponent(`${texts.brand} ${texts.street} ${texts.city}`);

const buffetLine = f => f.buffet ? `<p>${w('buffetLine', { tage: t('buffetDays'), zeit: t('buffetHours') })}</p>` : '';
// The buffet with its counter, on the homepage and on the floor that has one.
const buffet = (f, link, own) => f.buffet ? `<section class="buffet"><div class="in"><div>${own ? `<h1>${t('buffetTitle')}</h1>` : `<h2>${w('buffetFrom', { zeit: t('buffetHours') })}</h2>`}<p>${t('buffetText')}</p>${link ? `<a href="${href('mittagsbuffet')}">${w('toBuffet')}</a>` : ''}</div>
<dl><dt>${w('days')}</dt><dd>${t('buffetDays')}</dd><dt>${w('time')}</dt><dd>${t('buffetHours')}</dd><dt>${w('price')}</dt><dd>${t('buffetPrice')}</dd></dl></div>
<div class="counter" data-buffet>${buffetHtml(d.buffet, lang, edit, say)}</div></section>` : '';
const label = (f, k) => `<a class="label ${k}" data-floor="${k}" href="${href(f.slug)}"><small>${t(k + 'Where')}</small> <b>${t(k + 'Name')}</b>${kitchen(k, 'small', 'kitchen')}<i aria-hidden="true">→</i></a>`;
const art = (desktop, phone, extra = '') => `<picture><source media="(max-width:700px)" srcset="${up}${phone}.webp"><img src="${up}${desktop}.webp" alt="" draggable="false" ${extra}></picture>`;
// The room behind each floor: the team's own photo, or the one that belongs to the building.
const room = (k, attrs = '', alt = '') => { const own = d.photos[k + 'Hero']; return own ? `<img src="${esc(photo(own.id))}" alt="${alt && esc(L(own, 'alt') || own.alt)}" ${attrs}>` : art('room-' + k, `room-${k}-phone`, attrs).replace('alt=""', `alt="${alt}"`); };
const hit = (k, path) => `<a href="${href(c.floors[k].slug)}" data-floor="${k}" tabindex="-1"><path d="${path}" fill="transparent"/></a>`;

// Events. Without a photo of its own, an event shows the room it takes place in.
const today = zurichNow().day, coming = comingEvents(d.events, today), eventSlug = e => 'event-' + eventId(e);
const bookEvent = e => `<a class="btn" href="${href('reservieren', `?${e.floor ? `etage=${e.floor}&amp;` : ''}datum=${e.date}`)}" data-book="${e.floor}" data-date="${e.date}">${w('reserve')}</a>`;
const eventPhoto = (e, attrs) => e.photo ? `<img src="${esc(photo(e.photo.id))}" alt="${esc(L(e.photo, 'alt') || e.photo.alt)}" ${attrs}>` : e.floor ? room(e.floor, attrs) : art('facade', 'phone', attrs);
const eventParts = { floors: { og: og.name, eg: eg.name }, edit, say, w, href: e => href(eventSlug(e)), photo: eventPhoto, book: bookEvent };

// The newsletter: the same form on the homepage and on its own page.
const newsForm = `<form class="news-form"><label class="f">${w('email')}<input name="email" type="email" autocomplete="email" maxlength="200" required></label><button class="btn">${w('newsButton')}</button><label class="skip" aria-hidden="true">${w('leaveEmpty')}<input name="website" tabindex="-1" autocomplete="off"></label><p class="msg" role="alert"></p><p class="small">${w('privacyNews', { link: `<a href="${href('datenschutz')}">${w('footPrivacy')}</a>` })}</p></form><div class="news-done" tabindex="-1" hidden></div>`;
const newsBand = news ? `<section class="intro news"><div class="in"><div><h2>${w('newsTitle')}</h2><p>${w('newsText', { restaurant: t('brand') })}</p></div><div data-news>${newsForm}</div></div></section>` : '';

// The building. The team can put its own pictures in its place; those have no separate lit floors.
const ownWide = d.photos.buildingHero, ownPhone = d.photos.buildingPhoneHero, lit = html => html.replace('<picture>', `<picture class="${ownWide ? 'no-wide' : ''}${ownPhone ? ' no-phone' : ''}">`);
const building = art('facade', 'phone', 'fetchpriority="high" decoding="sync"').replace(/srcset="[^"]*"/, m => ownPhone ? `srcset="${esc(photo(ownPhone.id))}"` : m).replace(/ src="[^"]*" alt=""/, m => ownWide ? ` src="${esc(photo(ownWide.id))}" alt="${esc(L(ownWide, 'alt') || ownWide.alt)}"` : m);
const home = `<h1 class="skip">${wa('homeHeading', { restaurant: texts.brand, oben: og.name, unten: eg.name })}</h1>
<div class="stage"${mark('photos.building.hero')}><div class="scene${ownWide ? ' own-wide' : ''}${ownPhone ? ' own-phone' : ''}"><i class="edge l"></i><i class="edge r"></i>${building}
<div class="floor og">${lit(art('floor-og', 'phone-og', 'decoding="sync"'))}</div><div class="floor eg"><i class="edge l lit"></i><i class="edge r lit"></i>${lit(art('floor-eg', 'phone-eg', 'decoding="sync"'))}</div>${room('og', 'class="close" data-room="og" fetchpriority="low"')}${room('eg', 'class="close" data-room="eg" fetchpriority="low"')}</div><div class="veil"></div>
<svg class="hit" viewBox="0 0 1600 1000" aria-hidden="true">${hit('og', 'M354 422H1530V604H912V598H354Z')}${hit('eg', 'M912 604H1560V975H900V716H912Z')}</svg>
<svg class="hit p" viewBox="0 0 780 1440" aria-hidden="true">${hit('og', 'M20 280H760V734H20Z')}${hit('eg', 'M20 734H760V1440H20Z')}</svg>
<p class="hint">${t('hint')}</p>${label(og, 'og')}${label(eg, 'eg')}${edit ? `<button type="button" class="ed-add"${mark('photos.building.hero')}>Bild des Gebäudes</button>` : ''}</div>
<section class="intro"><div class="in"><div><h2>${t('introTitle')}</h2><p>${t('introText')}</p></div><div><a class="btn" ${book()}>${w('reserve')}</a></div></div></section>
${buffet(og, true)}<div data-events>${eventsHtml(coming.slice(0, 3), lang, { ...eventParts, blanks: preview && d.untouched.events && coming.length < 3 ? 2 : 0, title: t('eventsTitle'), all: coming.length ? `<a href="${href('events')}">${w('allEvents')}</a>` : '' })}</div><div data-partners>${partnersHtml(d.partners, lang, { blanks: preview && d.untouched.partners ? 3 : 0, title: t('partnersTitle'), edit, say })}</div><section class="facts"><div class="in">${['og', 'eg'].map(k => [k, floors[k]]).map(([k, f]) => `<div><h2>${t(k + 'Name')}</h2>${kitchen(k, 'p', 'kitchen')}<p>${t(k + 'Where')}</p>${hours(k, 'week')}${buffetLine(f)}<a href="${href(f.slug)}">${w('toMenu')}</a></div>`).join('')}<div><h2>${t('brand')}</h2><p>${t('place')}<br>${addr}</p><a href="${map}">${w('map')}</a></div></div></section>${newsBand}`;

// The lift: both floors as buttons, the current one lit.
const lift = cur => `<div class="lift-panel" role="navigation" aria-label="${wa('lift')}"><p>${w('lift')}</p>${['og', 'eg'].map(k => { const f = floors[k], on = k === cur;
  return `<a href="${href(f.slug)}" ${on ? 'aria-current="page"' : `data-lift="${k}"`}><b aria-hidden="true">${t(k + 'Short')}</b><span>${t(k + 'Name')}<small>${on ? w('here') : k === 'og' ? w('goUp') : w('goDown')}</small></span>${on ? '' : `<i aria-hidden="true">${k === 'og' ? '↑' : '↓'}</i>`}</a>`; }).join('')}</div>`;
const floorPage = (k, f, ok, o) => `<div class="room"${mark(`photos.${k}.hero`)}>${room(k, '', esc(plain(k + 'Alt')))}</div>
<section class="title"><div class="in"><div><p>${t(k + 'Where')}</p><h1>${t(k + 'Name')}</h1>${kitchen(k, 'p', 'kitchen')}<div class="hours">${hours(k, 'today')}</div><a class="btn" ${book(k)}>${w('reserveFloor', { etage: t(k + 'Name') })}</a></div>${lift(k)}</div></section>
${buffet(f, true)}${photosHtml(d.photos[k], lang, photo, edit && k, say)}<section class="menu"><div class="in"><p class="about">${t(k + 'About')}</p><div class="cols">${menuHtml(d[k], lang, edit && k, say)}</div>
<p class="decl">${w('origin')}: ${t('origin')}<br>${w('allergens')}: ${t('allergens')}</p></div></section>
<a class="other" href="${href(o.slug)}" data-lift="${ok}">${room(ok, 'loading="lazy"' + mark(`photos.${ok}.hero`))}<span><small>${ok === 'og' ? w('liftUp') : w('liftDown')}</small>${t(ok + 'Name')} <i aria-hidden="true">${ok === 'og' ? '↑' : '↓'}</i></span></a>`;

// Only in the editor: what guests see later, as samples, so these words can be pressed too.
const samples = (title, html) => edit ? `<div class="ed-later"><p class="ed-tag">${title}</p>${html}</div>` : '';
const wordList = keys => `<ul>${keys.map(k => `<li>${w(k, Object.fromEntries(WORDS[k].holes.map(h => [h, `{${h}}`])))}</li>`).join('')}</ul>`;
const pick = (k, f) => `<label class="pick"><input type="radio" name="etage" id="res-${k}" value="${k}" required>${room(k, mark(`photos.${k}.hero`))}<span><small>${t(k + 'Where')}</small>${t(k + 'Name')}${kitchen(k, 'small')}</span></label>`;
const field = (cls, name, text, attrs) => `<label class="f ${cls}">${text}<input id="res-${name}" name="${name}" ${attrs}></label>`;
// Until the site opens, guests must see that nothing they book is real.
const test = release || preview || edit ? '' : `<p class="sample test"><strong>${T('Nur ein Test:', 'Test only:')}</strong> ${T('Es wird kein echter Tisch reserviert, und das Restaurant bearbeitet keine Anfragen. Bitte geben Sie keine echten Kontaktdaten ein.', 'No real table is reserved, and the restaurant does not handle requests. Please do not enter real contact details.')}</p>`;
const sample = d.sample ? `<p class="sample"${mark('rules')}>${T('Beispiel: Die Regeln für Reservationen sind noch nicht alle bestätigt.', 'Sample: not all booking rules are confirmed yet.')}${preview ? T(' Buchungen in dieser Vorschau bleiben auf Ihrem Gerät. Es wird nichts verschickt.', ' Bookings in this preview stay on your device. Nothing is sent.') : ''}</p>` : '';
// Phone and email open the right app when they are pressed.
const reach = k => !texts[k] || edit ? t(k) : `<a href="${k === 'phone' ? 'tel:' + texts.phone.replace('(0)', '').replace(/[^\d+]/g, '').replace(/^00/, '+').replace(/^0/, '+41') : 'mailto:' + esc(texts.email)}">${t(k)}</a>`;
const reservieren = `<section class="plain"><div class="in"><h1>${w('reserveTitle')}</h1><p>${w('reserveInfo', { frist: cancelTerm(w, b.cancelHours), stunden: b.cancelHours, personen: b.maxGuests + 1 })} ${reach('phone')}. <a href="${href('gruppen')}">${w('toGroups')}</a>.</p>${test}${extra('reserveNote')}${sample}
<form id="res-form"><fieldset><legend>${w('floor')}</legend>${pick('og', og)}${pick('eg', eg)}</fieldset>
${field('w', 'datum', w('date'), `type="date" data-from="${b.from}" data-ahead="${b.daysAhead}" required`)}${field('w', 'personen', w('guests'), `type="number" inputmode="numeric" min="1" max="${b.maxGuests}" value="2" required`)}
<fieldset class="times"><legend>${w('formTime')}</legend><p id="res-hint" role="status">${w('hintStart')}</p><div id="res-times"></div></fieldset>
${field('x', 'name', w('name'), 'autocomplete="name" maxlength="100" required')}${field('w', 'email', w('email'), 'type="email" autocomplete="email" maxlength="200" required')}${field('w', 'telefon', w('phone'), 'type="tel" autocomplete="tel" maxlength="40" required')}
<label class="f x">${w('wishes')}<textarea id="res-wuensche" name="wuensche" rows="3" maxlength="500"></textarea></label>
<label class="skip" aria-hidden="true">${w('leaveEmpty')}<input name="website" tabindex="-1" autocomplete="off"></label>
<p class="f x">${w('privacyReserve', { link: `<a href="${href('datenschutz')}">${w('footPrivacy')}</a>` })}</p>
<button class="btn">${w('reserveNow')}</button><p id="res-msg" role="alert"></p></form><div id="res-done" class="ticket" data-page="${file('reservation')}" tabindex="-1" hidden></div>${samples('Hinweise beim Reservieren', wordList(['hintFree', 'hintNone']))}${samples('Meldungen, wenn etwas fehlt oder nicht klappt', wordList(Object.keys(GROUPS.errors[2])))}</div></section>`;
// Lunch buffet: its own address, so it can be found and shared.
const mittagsbuffet = `${buffet(og, false, true)}<section class="plain"><div class="in"><h2>${w('goodToKnow')}</h2><dl><dt>${w('where')}</dt><dd>${w('buffetWhere', { etage: t('ogName') })}<br>${t('place')}, ${addr}<br><a href="${map}">${w('map')}</a></dd><dt>${w('when')}</dt><dd>${t('buffetDays')}, ${t('buffetHours')}</dd><dt>${w('reserveBuffet')}</dt><dd>${t('buffetReserve')}</dd><dt>${w('allergens')}</dt><dd>${t('allergens')}</dd></dl><p><a href="${href(og.slug)}">${w('menuOf', { etage: t('ogName') })}</a></p></div></section>`;
// All coming events, and a page for each one. The page of a past event stays, so shared links still work, and says that it is over.
const eventsPage = `${eventsHtml(coming, lang, { ...eventParts, page: true, title: t('eventsTitle') })}${edit ? `<section class="plain"><div class="in">${samples('Auf der Seite eines einzelnen Events', wordList(['eventDate', 'eventTime', 'eventPlace', 'price', 'eventOver', 'allEvents']))}${samples('Wenn keine Events geplant sind', wordList(['noEvents']))}</div></section>` : ''}`;
const eventPage = e => eventHtml(e, lang, { ...eventParts, n: d.events.indexOf(e), over: e.date < today, place: `${t('place')}, ${addr}`, all: `<a href="${href('events')}">${w('allEvents')}</a>` });
// Groups: a request, not a booking. The team answers it.
const gField = (cls, name, text, attrs) => `<label class="f ${cls}">${text}<input id="grp-${name}" name="${name}" ${attrs}></label>`;
const gruppen = `<section class="plain"><div class="in"><h1>${t('groupsTitle')}</h1><p>${w('groupsFrom', { personen: b.maxGuests + 1 })} ${t('groupsText')}</p>${test}${preview ? `<p class="sample">${T('Vorschau: Anfragen bleiben auf Ihrem Gerät. Es wird nichts verschickt.', 'Preview: requests stay on your device. Nothing is sent.')}</p>` : ''}
<form id="grp-form">${gField('w', 'datum', w('groupDate'), `type="date" data-from="${b.from}" required`)}${gField('w', 'personen', w('guests'), `type="number" inputmode="numeric" min="${b.maxGuests + 1}" max="500" required`)}
<label class="f w">${w('floor')}<select name="etage"${mark('words.floorOpen')}><option value="">${wa('floorOpen')}</option><option value="og">${esc(og.name)}</option><option value="eg">${esc(eg.name)}</option></select></label>${gField('w', 'zeit', w('groupTime'), 'type="time"')}
${gField('w', 'name', w('name'), 'autocomplete="name" maxlength="100" required')}${gField('w', 'firma', w('groupCompany'), 'autocomplete="organization" maxlength="100"')}${gField('w', 'email', w('email'), 'type="email" autocomplete="email" maxlength="200" required')}${gField('w', 'telefon', w('phone'), 'type="tel" autocomplete="tel" maxlength="40" required')}
<label class="f x">${w('groupPlan')}<textarea name="nachricht" rows="4" maxlength="1000"></textarea></label>
<label class="skip" aria-hidden="true">${w('leaveEmpty')}<input name="website" tabindex="-1" autocomplete="off"></label>
<p class="f x">${w('privacyGroup', { link: `<a href="${href('datenschutz')}">${w('footPrivacy')}</a>` })}</p>
<button class="btn">${w('groupSend')}</button><p class="msg" role="alert"></p></form><div id="grp-done" class="ticket" tabindex="-1" hidden></div>${samples('Nach dem Absenden', wordList(['thanks', 'thanksText']))}</div></section>`;
const letter = k => esc(say(k, Object.fromEntries(WORDS[k].holes.map(h => [h, `{${h}}`])))).replace(/\n/g, '<br>');
const mails = samples('E-Mails an Gäste', [['mailSubject', 'mailText'], ['offSubject', 'offText']].map(([a, z]) => `<div class="ed-mail"><h3${mark('words.' + a)}>${letter(a)}</h3><p${mark('words.' + z)}>${letter(z)}</p></div>`).join('') + (edit ? extra('mailNote') : ''));
const ticket = samples('Beispiel einer Reservation', `<div class="ticket"><h2>${w('isNew')}</h2><dl><dt>${w('name')}</dt><dd>Muster</dd><dt>${w('floor')}</dt><dd>${t('ogName')}, ${t('ogWhere')}</dd><dt>${w('date')}</dt><dd>1.2.2027</dd><dt>${w('formTime')}</dt><dd>${w('clock', { zeit: '18:30' })}</dd><dt>${w('ticketGuests')}</dt><dd>${w('persons', { anzahl: 2 })}</dd></dl>${wordList(['mailSent', 'saveLink', 'myReservation', 'person'])}<div class="actions"><span class="btn">${w('cancel')}</span></div><p>${w('cancelSure')}</p><div class="actions"><span class="btn">${w('cancelYes')}</span><span class="link">${w('cancelNo')}</span></div></div>${wordList(['isOn', 'isOff', 'openByLink'])}`);
const reservation = `<section class="plain"><div class="in"><h1>${w('ticketTitle')}</h1><div id="res-view" class="ticket"></div>${ticket}${mails}</div></section>`;
// Staff pages stay German. Both use the same login.
const karte = `<div id="editor" data-team="${href('team')}">${staffNav('karte', p => href(p), preview || edit ? ['team', 'karte'] : undefined, href('home'))}<h1 class="skip">Website bearbeiten</h1><p id="ed-wait" role="status">Der Editor wird geladen.</p></div>`;

// Links in the e-mails lead here too (news-sign.js), so the page is always there, even without the form.
const newsletter = `<section class="plain news"><div class="in"><h1>${w('newsTitle')}</h1><div data-news="page"><p>${w('newsText', { restaurant: t('brand') })}</p>${news ? newsForm : ''}</div>${samples('Nach dem Absenden', wordList(['newsSent', 'newsSentText']))}${samples('Über den Link in der E-Mail', wordList(['newsAsk', 'newsYes', 'newsDone', 'newsDoneText', 'newsOff', 'newsOffYes', 'newsGone', 'newsGoneText', 'errNewsLink']))}${samples('E-Mail zur Bestätigung', `<div class="ed-mail"><h3${mark('words.newsMailSubject')}>${letter('newsMailSubject')}</h3><p${mark('words.newsMailText')}>${letter('newsMailText')}</p></div>`)}${samples('In jedem Newsletter', wordList(['newsHello', 'newsHelloAll', 'newsWhy', 'newsLeave']))}</div></section>`;

const social = ['instagram', 'facebook'].map(k => texts[k] ? `<a href="${esc(texts[k])}"${mark('texts.' + k)} target="_blank" rel="noopener">${k === 'instagram' ? 'Instagram' : 'Facebook'}</a>` : extra(k)).filter(Boolean).join('<br>');
const kontakt = `<section class="plain"><div class="in"><h1>${w('contactTitle')}</h1><p>${t('contactText')}</p>
<dl><dt>${w('address')}</dt><dd>${t('brand')}, ${t('place')}<br>${addr}<br><a href="${map}">${w('map')}</a></dd><dt>${w('phone')}</dt><dd>${reach('phone')}</dd><dt>${w('email')}</dt><dd>${reach('email')}</dd>${social ? `<dt>${w('social')}</dt><dd>${social}</dd>` : ''}${['og', 'eg'].map(k => [k, floors[k]]).map(([k, f]) => `<dt>${t(k + 'Name')}</dt><dd>${t(k + 'Where')}${hours(k, 'week')}${buffetLine(f)}</dd>`).join('')}</dl><a class="btn" ${book()}>${w('reserve')}</a></div></section>`;
const impressum = `<section class="plain"><div class="in"><h1>${w('legalTitle')}</h1><dl><dt>${w('company')}</dt><dd${mark('legal.company')}>${tbc(d.legal.company)}</dd><dt>${w('responsible')}</dt><dd${mark('legal.company')}>${tbc(d.legal.person)}</dd><dt>${w('address')}</dt><dd${mark('legal.company')}>${tbc(d.legal.address)}</dd><dt>${w('email')}</dt><dd>${reach('email')}</dd><dt>${w('uid')}</dt><dd${mark('legal.company')}>${tbc(d.legal.uid)}</dd></dl></div></section>`;
const block = (title, text, place) => `<div${place ? mark(place) : ''}><h2>${title}</h2><p>${text}</p></div>`;
const datenschutz = `<section class="plain"><div class="in"><h1>${w('privacyTitle')}</h1>${d.legal.checked && !edit ? '' : `<p${mark('legal.checked')}>${d.legal.checked ? 'Der Text ist als geprüft markiert.' : T('Entwurf. Dieser Text wird vor der Eröffnung geprüft und ergänzt.', 'Draft. This text will be checked and completed before the opening.')}</p>`}${block(w('responsible'), `${tbc(d.legal.company)}, ${textHtml(texts, 'email', lang)}`, 'legal.company')}${d.legal.sections.map((s, n) => block(esc(L(s, 'title') || s.title), tbc(L(s, 'text') || s.text), 'legal.s.' + n)).join('')}${edit ? `<button type="button" class="ed-add"${mark('legal.s.+')}>Abschnitt hinzufügen</button>` : ''}</div></section>`;

const missing = `<section class="plain"><div class="in"><h1>${w('missingTitle')}</h1><p>${w('missingText')}</p><p class="tabs"><a href="${href('home')}">${w('toHome')}</a><a href="${href(og.slug)}">${t('ogName')}</a><a href="${href(eg.slug)}">${t('egName')}</a><a href="${href('kontakt')}">${w('navContact')}</a></p></div></section>`;

// What the site writes for Google by itself; the team's own titles and descriptions replace it.
const G = { home: 'home', [og.slug]: 'og', [eg.slug]: 'eg' }, google = (slug, f) => { const o = d.google[G[slug] ?? slug]; return o && (L(o, f) || o[f]); };
const pages = [
  ['home', T('Restaurant Hyakai Winterthur | Asiatisch & Italienisch', 'Hyakai Restaurant Winterthur | Asian & Italian'), 'home', home],
  [og.slug, T(`Asiatisches Restaurant Winterthur | Hyakai ${og.name}`, `Asian Restaurant Winterthur | Hyakai ${og.name}`), 'og-page', floorPage('og', og, 'eg', eg)],
  [eg.slug, T(`Italienisches Restaurant Winterthur | Hyakai ${eg.name}`, `Italian Restaurant Winterthur | Hyakai ${eg.name}`), 'eg-page', floorPage('eg', eg, 'og', og)],
  ['mittagsbuffet', T('Mittagsbuffet in Winterthur | Hyakai', 'Lunch Buffet in Winterthur | Hyakai'), 'buffet-page', mittagsbuffet],
  ['events', T('Events im Restaurant Hyakai Winterthur', 'Events at the Hyakai restaurant, Winterthur'), 'events-page', eventsPage], ...d.events.map(e => [eventSlug(e), `${L(e, 'title') || e.title}, ${whenText(e, lang)} | Hyakai Winterthur`, 'event-page', eventPage(e)]),
  ['gruppen', T('Gruppen & Firmenessen in Winterthur | Hyakai', 'Groups & Company Meals in Winterthur | Hyakai'), '', gruppen],
  ['reservieren', T('Tisch reservieren | Hyakai Winterthur', 'Reserve a table | Hyakai Winterthur'), '', reservieren], ['kontakt', T('Öffnungszeiten & Adresse | Hyakai Winterthur', 'Opening hours & address | Hyakai Winterthur'), '', kontakt],
  ['newsletter', 'Newsletter | Hyakai Winterthur', '', newsletter],
  ['reservation', say('ticketTitle') + ' | Hyakai', '', reservation], ...(lang === 'en' ? [] : [['karte', 'Website bearbeiten | Hyakai', 'editor-page', karte]]), ['404', T('Seite nicht gefunden', 'Page not found') + ' | Hyakai', '', missing],
  ['impressum', say('footLegal') + ' | Hyakai', '', impressum], ['datenschutz', say('footPrivacy') + ' | Hyakai', '', datenschutz],
];
const nav = cur => [[og.slug, t('ogName')], [eg.slug, t('egName')], ['mittagsbuffet', w('navBuffet')], ...(coming.length || edit ? [['events', w('navEvents')]] : []), ['gruppen', w('navGroups')], ['kontakt', w('navContact')]].map(([s, n]) => `<a href="${href(s)}"${s === cur ? ' aria-current="page"' : ''}>${n}</a>`).join('');
const other = lang === 'en' ? 'de' : 'en', hasBoth = s => !['team', 'karte', '404'].includes(s);
const twin = s => preview ? '#' : (lang === 'en' ? '../' : 'en/') + file(hasBoth(s) ? s : 'home', other).replace(/^index\.html$/, '');
// Pages change at once, except between the floors and from a floor back home: those fade.
const fade = cur => "<script>addEventListener('pagereveal',e=>{let l;try{l=sessionStorage.getItem('lift')" + (cur === 'home' ? "||sessionStorage.getItem('from')" : '') + ";sessionStorage.removeItem('lift')}catch{}const v=e.viewTransition;if(!l&&v){v.ready.catch(()=>{});v.skipTransition()}})</script>";
// One description per page, for search results and shared links.
const about = {
  home: T('Restaurant in den Archhöfen Winterthur: oben moderne asiatische Küche, unten Kaffee, Pizzette und italienische Küche. Karte ansehen und online reservieren.', 'Restaurant at the Archhöfe in Winterthur: modern Asian cooking upstairs, coffee, pizzette and Italian cooking downstairs. See the menus and reserve online.'),
  [og.slug]: T('Moderne asiatische Küche im 1. OG der Archhöfe Winterthur: mittags Buffet, abends à la carte. Karte, Öffnungszeiten und Online-Reservation.', 'Modern Asian cooking on the 1st floor of the Archhöfe in Winterthur: buffet at lunch, à la carte in the evening. Menu, opening hours and online reservations.'),
  [eg.slug]: T('Tagsüber Kaffee, Kuchen und Pizzette, ab 17 Uhr Antipasti, Pasta, Fisch und Fleisch, im Erdgeschoss der Archhöfe Winterthur. Karte, Öffnungszeiten und Online-Reservation.', 'Coffee, cakes and pizzette by day, antipasti, pasta, fish and meat from 17:00, on the ground floor of the Archhöfe in Winterthur. Menu, opening hours and online reservations.'),
  mittagsbuffet: T('Mittagsbuffet mit 28 bis 30 Gerichten im Restaurant Hyakai in den Archhöfen Winterthur. Tage, Zeiten, Preis und Gerichte.', 'Lunch buffet with 28 to 30 dishes at the Hyakai restaurant in the Archhöfe, Winterthur. Days, times, price and dishes.'),
  events: T('Kommende Events im Restaurant Hyakai in den Archhöfen Winterthur, mit Datum, Zeit und Online-Reservation.', 'Coming events at the Hyakai restaurant in the Archhöfe, Winterthur, with dates, times and online reservations.'),
  ...Object.fromEntries(d.events.map(e => [eventSlug(e), [whenText(e, lang) + '.', (L(e, 'text') || e.text || '').replace(/\s+/g, ' '), whole + '.'].filter(Boolean).join(' ').slice(0, 300)])),
  gruppen: T(`Essen mit Gruppe oder Firma im Hyakai in Winterthur, ab ${b.maxGuests + 1} Personen. Schicken Sie uns Datum und Personenzahl, wir machen einen Vorschlag.`, `Meals for groups and companies at Hyakai in Winterthur, from ${b.maxGuests + 1} guests. Send us the date and number of guests for a suggestion.`),
  reservieren: T('Reservieren Sie online einen Tisch im Hyakai in Winterthur. Sie erhalten die Bestätigung sofort.', 'Reserve a table at Hyakai in Winterthur online. You get your confirmation at once.'),
  kontakt: T('Adresse, Öffnungszeiten, Telefon und Karte: ', 'Address, opening hours, phone and map: ') + whole + '.',
  newsletter: T('Der Newsletter des Restaurants Hyakai in den Archhöfen Winterthur.', 'The newsletter of the Hyakai restaurant at the Archhöfe in Winterthur.'),
  impressum: T('Impressum des Restaurants Hyakai in Winterthur.', 'Legal notice of the Hyakai restaurant in Winterthur.'), datenschutz: T('So verwendet das Restaurant Hyakai in Winterthur Ihre Angaben.', 'How the Hyakai restaurant in Winterthur uses your details.'),
};
const eventOf = s => d.events.find(e => eventSlug(e) === s), over = s => (eventOf(s)?.date ?? today) < today;
const url = (s, l = lang) => siteUrl + (l === 'en' ? 'en/' : '') + (s === 'home' ? '' : file(s, l));
const open = s => !['team', 'karte', 'reservation', '404'].includes(s) && (news || s !== 'newsletter');
// What Google and WhatsApp read. Full addresses need the domain, so this appears once siteUrl is set.
const seo = (title, cur) => {
  const event = eventOf(cur), own = event?.photo ?? d.photos.shareHero, share = own ? siteUrl + 'api/foto?id=' + own.id : siteUrl + 'share.jpg';
  const icon = `<link rel="icon" href="${up}icon.svg" type="image/svg+xml">`;
  if (preview || !siteUrl || !open(cur)) return preview ? '' : icon;
  const place = { '@context': 'https://schema.org', '@type': 'Restaurant', '@id': url('home', 'de') + '#restaurant', name: texts.brand, url: url('home', 'de'), image: share,
    address: { '@type': 'PostalAddress', streetAddress: texts.street, postalCode: texts.city.split(' ')[0], addressLocality: texts.city.split(' ').slice(1).join(' '), addressCountry: 'CH' },
    servesCuisine: say('cuisine').split(',').map(x => x.trim()).filter(Boolean), menu: [url(og.slug), url(eg.slug)], acceptsReservations: url('reservieren'),
    ...(texts.phone && { telephone: texts.phone }), ...(texts.email && { email: texts.email }), ...((texts.instagram || texts.facebook) && { sameAs: [texts.instagram, texts.facebook].filter(Boolean) }), openingHoursSpecification: openingSpec(d.hours) };
  return `${icon}<link rel="canonical" href="${url(cur)}"><link rel="alternate" hreflang="de" href="${url(cur, 'de')}"><link rel="alternate" hreflang="en" href="${url(cur, 'en')}"><link rel="alternate" hreflang="x-default" href="${url(cur, 'de')}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Hyakai"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(google(cur, 'text') || (about[cur] ?? about.home))}"><meta property="og:url" content="${url(cur)}"><meta property="og:locale" content="${T('de_CH', 'en_GB')}"><meta property="og:image" content="${share}">${own ? '' : '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">'}<meta name="twitter:card" content="summary_large_image">
${event || ['home', 'kontakt'].includes(cur) ? `<script type="application/ld+json">${JSON.stringify(event ? eventData(event, lang, { place, url: url(cur), image: share }) : place).replace(/</g, '\\u003c')}</script>` : ''}`;
};
const head = (title, cur, extra = '') => `<!DOCTYPE html>
<html lang="${T('de-CH', 'en')}"><head><meta charset="utf-8">${cur === '404' && !edit ? `<base href="${T('/', '/en/')}">` : ''}<title>${esc(title)}</title>${extra}
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${esc(google(cur, 'text') || (about[cur] ?? about.home))}">${seo(title, cur)}
${release && open(cur) && !over(cur) ? '' : '<meta name="robots" content="noindex">'}<link rel="stylesheet" href="${up}style.css">${preview ? '' : fade(cur)}</head>`;
// The list of pages for search engines. Past events are left out.
const sitemap = () => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${pages.map(p => p[0]).filter(k => open(k) && !over(k)).flatMap(k => ['de', 'en'].map(l => `<url><loc>${url(k, l)}</loc>${['de', 'en'].map(x => `<xhtml:link rel="alternate" hreflang="${x}" href="${url(k, x)}"/>`).join('')}</url>`)).join('\n')}\n</urlset>\n`;
const link = (s, n) => `<a href="${href(s)}">${n}</a>`;
// The way back, at the same place on every page but the homepage. Without a page before it, it leads home, or from an event to all events (site.js, preview.js).
const back = cur => cur === 'home' && !preview ? '' : `<a class="back" href="${href(cur.startsWith('event-') ? 'events' : 'home')}" data-back><i aria-hidden="true">←</i>${w('back')}</a>`;
const shell = (body, cur) => cur === 'karte' && !preview ? body : `<a class="skip" href="#inhalt">${w('skip')}</a>${release || edit ? '' : `<p class="note" style="max-width:none">${T('Vorschau. Alles mit «folgt» ist noch nicht bestätigt.', 'Preview. “To follow” means not confirmed yet.')}</p>`}
<header class="top"><div class="in"><a class="logo" href="${href('home')}" aria-label="${wa('logoLabel', { restaurant: texts.brand })}">${logo}</a><nav aria-label="${wa('mainMenu')}">${nav(cur)}</nav><a class="lang" href="${twin(cur)}" hreflang="${other}" lang="${other}" data-lang="${other}" aria-label="${wa('langLabel')}">${w('langButton')}</a><a class="btn" ${book()}>${w('reserve')}</a></div></header>
<main id="inhalt">${back(cur)}${body}</main>
<footer><div class="in"><p>${t('brand')}, ${t('place')}, ${addr}</p>${link(og.slug, t('ogName'))}${link(eg.slug, t('egName'))}${link('mittagsbuffet', w('footBuffet'))}${link('events', w('navEvents'))}${link('gruppen', w('navGroups'))}${link('kontakt', w('navContact'))}${news ? link('newsletter', w('navNews')) : ''}${link('impressum', w('footLegal'))}${link('datenschutz', w('footPrivacy'))}${texts.instagram ? `<a href="${esc(texts.instagram)}"${mark('texts.instagram')} target="_blank" rel="noopener">Instagram</a>` : ''}${texts.facebook ? `<a href="${esc(texts.facebook)}"${mark('texts.facebook')} target="_blank" rel="noopener">Facebook</a>` : ''}${preview ? link('reservation', w('myReservation')) + (lang === 'en' ? '' : link('karte', 'Website bearbeiten')) : ''}</div></footer>`;
const scripts = names => names.map(n => `<script src="${up}${n}.js"></script>`).join('');
const auto = Object.fromEntries(pages.map(([k, title]) => [G[k] ?? k, { title, text: about[k] ?? '' }]));
for (const p of pages) p[1] = google(p[0], 'title') || p[1];
const CLIENT = ['site', 'common', 'booking', 'buffet', 'groups', 'news-sign'];
// The words the scripts write themselves, such as the confirmation.
const forScripts = `<script type="application/json" id="words">${JSON.stringify(clientWords(d.words, lang)).replace(/</g, '\\u003c')}</script>`;
const full = k => { const [slug, title, cls, html] = pages.find(p => p[0] === k); return `${head(title, slug, slug === 'karte' ? '<link rel="stylesheet" href="staff-nav.css"><link rel="stylesheet" href="editor.css">' : edit ? '<link rel="stylesheet" href="editor.css">' : '')}<body class="${cls}"${test ? ' data-test' : ''}>${shell(html, slug)}${!edit && ['reservieren', 'reservation', 'gruppen', 'newsletter', 'home'].includes(slug) ? forScripts : ''}${scripts(edit ? ['editor-frame'] : slug === 'karte' ? ['common', 'kit', 'editor'] : CLIENT)}</body></html>`; };
// All pages in one, for the preview.
const views = () => shell(pages.map(([k, title, cls, html], i) => `<div data-view="${k}" data-title="${esc(title)}" data-body="${cls}" class="${cls}" tabindex="-1" style="outline:0"${i ? ' hidden' : ''}>${html}</div>`).join('\n'), 'home') + forScripts;
return { pages, head, shell, scripts, file, url, open, full, views, auto, sitemap };
}
