# Hyakai website

The website of the Hyakai restaurant, Archplatz 2, 8400 Winterthur: guest pages in German and English, table reservations, and staff pages. Plain JavaScript on Node 22 with PostgreSQL, no framework.

## Run it
- `npm install`, then `npm run build` (site in `dist/`) and `npm start`.
- `npm run preview` builds all pages into `preview/`, with sample bookings that stay in the browser. No database needed.
- `npm test`. Set `TEST_DATABASE_URL` to an EMPTY throwaway database to test PostgreSQL too.

## Settings
Environment variables, never files in this repository:

| Name | What it is |
|---|---|
| `DATABASE_URL` | PostgreSQL address. Tables are created on the first start. |
| `TEAM_PASSWORD` | Password for the staff pages, 12 characters or more |
| `SESSION_SECRET` | Optional. Without it, the database makes and keeps its own key for staff logins. |
| `BOOKING_EMAIL` | Where new reservations and group requests are sent |
| `RESEND_API_KEY`, `MAIL_FROM` | E-mail service. Without them nothing is sent. |
| `NEWSLETTER_USER`, `NEWSLETTER_PASSWORD` | The mailbox at Hostpoint that sends the newsletter. Without them guests see no newsletter and nothing can be sent. |
| `NEWSLETTER_FROM`, `SMTP_HOST`, `SMTP_PORT` | Optional: another sender address or mail server. Normally the mailbox itself, `asmtp.mail.hostpoint.ch`, 465. |
| `LIVE` | `1` when the site opens to guests: removes the preview bar and lets search engines in. The editor lists what is still open under "Noch offen". |
| `SITE_URL` | Address with a `/` at the end. On Vercel, `siteUrl` from `content/site.json` is used once `LIVE` is `1`; before that, the test address. |
| `TRUST_PROXY` | `1` behind a hosting proxy, for `npm start` only |

**Vercel:** import the repository as its own project and set the variables above. `vercel.json` does the rest: `api/index.mjs` answers every page and API call, `static/` holds pictures, fonts and scripts, region Frankfurt. `main` is not deployed automatically, because that would be the public site; push to another branch, such as `test`, for a private test version. To go live, remove `git.deploymentEnabled` from `vercel.json`. Without `DATABASE_URL` the pages work, but reservations and staff pages stay closed.

## Where things are
- `content/`: first texts, menus, events and booking rules. What the team publishes lives in the database and replaces them.
- `src/content.js`: everything the team can change, in one list, with its checks. A new editable part starts here.
- `src/templates.mjs`: all pages, German and English side by side. `src/style.css`: the look.
- `src/booking-core.js` rules, `src/booking-app.js` API, `src/booking.js` guest booking pages. The database makes a double booking impossible (`server/schema.sql`).
- `src/events.js`: events. The homepage shows the next three, `events.html` all coming ones, and each event has its own page `event-….html`. The address comes from the first name and date and never changes. Past events leave the lists and the sitemap; their page says that they are over. Without a photo, an event shows the picture of its floor.
- `src/menu.js`, `src/hours.js`, `src/texts.js`, `src/rules.js`: draw and check what the team can edit.
- `src/words.js`: every button, label, message and e-mail in German and English, with the values the site fills in (`{name}`). A new text goes here, never straight into a template: the tests fail when a guest page shows a text or picture that cannot be pressed in the editor.
- `src/editor.js`: "Website bearbeiten". Start page, one screen per task, one form for everything. Three layers: what guests see, the draft, and the form being typed. Only checked changes reach the draft, so an unfinished entry never blocks the others. Beside it the real pages, drawn in the browser (`kit.js`, made by the build from the same templates) with `data-edit` marks; `src/editor-frame.js` runs inside that page view and reports what was pressed.
- `src/changes.js`: the list "was wird was" before publishing. A new editable part needs its lines here.
- `src/staff-nav.js`, `src/staff-nav.css`: the line at the top of every staff page.
- `scripts/editor-preview.mjs`: the preview opened in the editor, with sample dishes.
- Changes are saved as drafts, then published together. The last 50 publications are kept, so the team can go back.
- `server/site.mjs`: the whole site as one function, used by `npm start` and by Vercel.
- `scripts/`: how the drawings were recoloured and rendered.

## Staff pages
`team.html` (reservations) and `karte.html` ("Website bearbeiten": texts, menus, buffet, events, photos, opening hours, partners, company details, privacy page and Google texts). Guests don't see a link to them.

## Reservations for the team
- One list per day and floor: time, name, number of guests. `src/desk.js` is the API, `src/desk-page.js`, `src/desk-client.js` and `src/desk.css` the page, in German and English. Seats per floor and the booking rules are changed in the website editor, under "Einstellungen".
- There are no tables: a time is free while the guests who are there at the same moment fit into the seats of the floor. 0 seats means no limit; then a time never shows as full. `cancelHours` 0 means that guests can cancel at any time before the start.
- Every change sends `rev`, so two tablets cannot overwrite each other. The answer `sicher` means: allowed, but ask first (closed or full); `trotzdem` saves it anyway.
- Blocked times stop online bookings only. Opening hours and closed days belong to the editor.
- `/api/taeglich` runs once a day (`vercel.json`): it sends reminders, if there is a mail service, and deletes reservations older than the months set in the rules.
- `node scripts/desk-preview.mjs` makes a preview in one file with made-up guests.

## Invitation to the opening party
- `einladung.html`: guests confirm yes or no and say how many are coming. `gaeste.html`: the team's guest list, with the total, a download and the settings (date, time, last day to answer, places). It uses the login of `team.html`. After a yes, guests can save the party in their calendar (`/api/party/kalender.ics`).
- It stays closed until the team sets a date and a start time and ticks "Gäste können antworten" in `gaeste.html`.
- Links in the e-mail: `einladung.html#ja&name=Anna%20Muster&email=anna%40example.ch` and the same with `#nein`. Encode name and e-mail with `encodeURIComponent`; leave out what is unknown, the page then asks for it. The part after # never reaches the server until the guest confirms, so opening a link saves nothing.
- Arrival times are optional and set in `gaeste.html`, each with its own places. Food notes (health data, saved only with a tick) are deleted two days after the party: the daily cron job in `vercel.json` opens `/api/party`, which does it.
- "Datei für E-Mails" downloads `party-guests.csv` (email, name, persons, slot, cancel, came) for the reminder and the thank-you. `cancel` is the guest's personal link, `einladung.html#antwort=TOKEN`: it shows the answer, and a button there cancels. Keep this file private.
- One answer per e-mail address; the newest counts. Texts are in `src/party-guest.js`, rules in `src/party.js`. `node scripts/party-preview.mjs` makes a preview in one file.

## Newsletter
- Guests sign up on the homepage or on `newsletter.html` and confirm with the link in the first e-mail. Opening a link changes nothing by itself, because mail scanners open links too; the button on the page does.
- `newsletter-team.html`: the builder (press a part of the e-mail to change it, + adds one, photos, test), sending now or at a time, results, contacts and their import. `src/news.js` is the API, `src/news-mail.js` draws the e-mail, `src/news-client.js` and `src/news.css` the page.
- Sending: one e-mail per guest, 1,200 an hour, through `server/smtp.mjs`. Everybody is marked in `news_sends` before their e-mail goes out, so a stopped sending goes on without anyone getting it twice. If the connection breaks in the middle of one e-mail, that one is not repeated. After five refused addresses in a row the sending stops and waits for the team.
- Who keeps it going: the open staff page, and the timer `/api/newsletter/weiter` in `vercel.json` (every 15 minutes, 6 to 19 h UTC). The timer and `maxDuration` 800 need Vercel Pro; on Hobby the deployment fails.
- Results: an invisible picture counts opens, the links count clicks. Apple Mail loads the picture unread and calls itself only "Mozilla/5.0"; that is counted apart. Real bounces arrive as e-mails in the mailbox and are not counted.
- Nothing unfinished goes out: `[square brackets]` mark open facts and block the sending. A draft can be locked (`sperre`): `entwurf` is released by the team, `extern` and `zusagen` never go out from here. An invitation (block `zusage`, personal Yes and No links) needs the party page to be open.
- Prepared drafts with photos can be loaded from one JSON file ("Neuer Newsletter", at the bottom). Such files hold unannounced texts: never put them in this repository. `node scripts/news-preview.mjs drafts.json` shows them in the preview.
- Who leaves is deleted; only a checksum of the address stays, so an import cannot bring them back.
- `node scripts/news-preview.mjs` makes a preview in one file with made-up contacts.

## Design rules
- Colours: Oni Red #C51620, Deep Black #0B0B0B, Warm White #F8F5EB, Amber Gold #D4A154.
- Raleway 300 to 600 for headlines and statements, Manrope 400 to 700 for everything else. Both are served from here, under the SIL Open Font License (texts in `public/`).
- The wordmark is always the approved vector drawing, never typed in a font.
- No people in the drawings, no pulsing effects. Nothing invented: what is not confirmed shows "folgt".

## Before the opening
Confirm hours, tables, rules and company details and how long old bookings are kept; complete the privacy page.
