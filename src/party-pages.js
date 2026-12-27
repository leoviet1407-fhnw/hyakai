// The invitation page (einladung.html) and the team's guest list (gaeste.html). Both stay out of the menu, the sitemap and search engines.
const head = (title, extra = '') => `<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8"><title>${title}</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><meta name="theme-color" content="#F8F5EB"><link rel="icon" href="icon.svg" type="image/svg+xml">${extra}<link rel="stylesheet" href="party.css"></head>`;

export const guestView = `<main id="invite"><section class="words"><header><img class="logo" src="party-logo.svg" alt="Hyakai Dining &amp; Co." width="168" height="50"><button type="button" class="plainlink" id="p-lang" lang="en">English</button></header>
<div class="letter"><p id="p-hello" class="hello"></p><p id="p-step" hidden><button type="button" class="plainlink"></button></p><h1 data-t="title"></h1><p data-t="thanks"></p><p data-t="invite"></p>
<dl><div><dt data-t="day"></dt><dd id="p-day"></dd></div><div><dt data-t="time"></dt><dd id="p-time"></dd></div><div><dt data-t="place"></dt><dd>Hyakai, Archhöfe<br>Archplatz&nbsp;2, 8400&nbsp;Winterthur</dd></div></dl></div>
<form id="p-form" novalidate><fieldset><legend data-t="ask"></legend><div class="choice"><label><input type="radio" name="coming" value="yes" id="p-yes"><span data-t="yes"></span></label><label><input type="radio" name="coming" value="no" id="p-no"><span data-t="no"></span></label></div></fieldset>
<p id="p-full" hidden data-t="full"></p><div class="count" id="p-count" hidden><label for="p-guests" data-t="many"></label><div class="stepper"><button type="button" id="p-less">−</button><input id="p-guests" inputmode="numeric" value="1" maxlength="2"><button type="button" id="p-more">+</button></div></div>
<p id="p-who" hidden><span></span> <button type="button" class="plainlink" id="p-change" data-t="change"></button></p>
<div id="p-fields"><label><span data-t="name"></span><input id="p-name" autocomplete="name" maxlength="100"></label><label><span data-t="email"></span><input id="p-email" type="email" autocomplete="email" maxlength="200"></label></div>
<label class="trap" aria-hidden="true">Website<input id="p-website" tabindex="-1" autocomplete="off"></label>
<button class="btn" id="p-send" data-t="send"></button><p id="p-msg" role="alert"></p><p class="small" id="p-until"></p><p class="small" data-t="privacy"></p></form>
<div id="p-done" tabindex="-1" hidden><h2></h2><p></p><p></p><button type="button" class="plainlink" id="p-again" data-t="again"></button></div>
<p id="p-shut" hidden data-t="shut"></p></section>
<div class="wall" aria-hidden="true"><div class="arch"><img src="party.webp" alt=""><i></i></div></div></main>`;

export const listView = `<main id="list"><header><img class="logo" src="party-logo.svg" alt="Hyakai Dining &amp; Co." width="168" height="50"><nav><a href="team.html">Reservationen</a><a href="karte.html">Website bearbeiten</a></nav></header>
<h1>Gästeliste Eröffnungsfeier</h1><p id="l-login" hidden>Bitte <a href="team.html">melden Sie sich zuerst an</a> und öffnen Sie diese Seite dann noch einmal.</p><p id="l-msg" role="alert"></p>
<div id="l-app" hidden><section class="sum"><p><b id="l-total"></b><span>Personen kommen</span></p><p><b id="l-yes"></b><span>Zusagen</span></p><p><b id="l-no"></b><span>Absagen</span></p></section>
<p id="l-old" class="hintbox" hidden></p>
<div class="bar"><label>Suchen<input id="l-find" type="search" autocomplete="off"></label><label>Anzeigen<select id="l-show"><option value="">Alle</option><option value="yes">Zusagen</option><option value="no">Absagen</option></select></label><button type="button" class="btn dark" id="l-csv">Liste herunterladen</button><button type="button" class="plainlink" id="l-reload">Aktualisieren</button></div>
<table><thead><tr><th>Name</th><th>Antwort</th><th>Personen</th><th>E-Mail</th><th>Geantwortet</th><th><span class="trap">Löschen</span></th></tr></thead><tbody id="l-rows"></tbody></table><p id="l-empty" hidden></p>
<section class="set"><h2>Angaben zur Feier</h2><p>Was Sie hier speichern, sehen die Gäste sofort auf der Einladung.</p><form id="l-form"><label>Datum<input type="date" id="s-day"></label><label>Beginn<input type="time" id="s-from"></label><label>Ende (freiwillig)<input type="time" id="s-to"></label><label>Antworten bis (freiwillig)<input type="date" id="s-until"></label><label>Höchstens Personen pro Antwort<input type="number" id="s-perGuest" min="1" max="50"></label><label>Plätze insgesamt (0 = keine Grenze)<input type="number" id="s-places" min="0" max="5000"></label><label class="tick"><input type="checkbox" id="s-open"> Gäste können antworten</label><button class="btn">Speichern</button><p id="s-msg" role="status"></p></form></section></div></main>`;

export const guestPage = head('Einladung zur Eröffnungsfeier | Hyakai', '<meta property="og:title" content="Einladung zur Eröffnungsfeier"><link rel="preload" as="image" href="party.webp">') + `<body>${guestView}<script src="party-guest.js"></script></body></html>`;
export const listPage = head('Gästeliste | Hyakai') + `<body>${listView}<script src="party-list.js"></script></body></html>`;
