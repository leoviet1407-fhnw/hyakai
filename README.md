# Hyakai website

The website of the Hyakai restaurant, Archplatz 2, 8400 Winterthur: guest pages in German and English, table reservations, and staff pages. Plain JavaScript on Node 22 with PostgreSQL, no framework.

## Run it
- `npm install`, then `npm run build` (site in `dist/`) and `npm start`.
- `npm run preview` builds all pages into `preview/`, with sample bookings that stay in the browser. No database needed.
- `npm test`. Set `TEST_DATABASE_URL` to an EMPTY throwaway database to test PostgreSQL too.
- `node build.mjs --release` stops while anything is unconfirmed (`null` in `content/site.json`, `placeholder` in `content/booking.json`). Only this build lets search engines in.

## Settings
Environment variables, never files in this repository:

| Name | What it is |
|---|---|
| `DATABASE_URL` | PostgreSQL address. Tables are created on the first start. |
| `TEAM_PASSWORD` | Password for the staff pages, 12 characters or more |
| `SESSION_SECRET` | Optional. Without it, the database makes and keeps its own key for staff logins. |
| `BOOKING_EMAIL` | Where new reservations and group requests are sent |
| `RESEND_API_KEY`, `MAIL_FROM` | E-mail service. Without them nothing is sent. |
| `SITE_URL` | Address with a `/` at the end. On Vercel, `siteUrl` from `content/site.json` is used. |
| `TRUST_PROXY` | `1` behind a hosting proxy, for `npm start` only |

**Vercel:** import the repository as its own project and set the variables above. `vercel.json` does the rest: `api/index.mjs` answers every page and API call, `static/` holds pictures, fonts and scripts, region Frankfurt. `main` is not deployed automatically, because that would be the public site; push to another branch, such as `test`, for a private test version. To go live, remove `git.deploymentEnabled` from `vercel.json`. Without `DATABASE_URL` the pages work, but reservations and staff pages stay closed.

## Where things are
- `content/`: first texts, menus, events and booking rules. What the team saves on the staff page lives in the database and replaces them.
- `src/templates.mjs`: all pages, German and English side by side. `src/style.css`: the look.
- `src/booking-core.js` rules, `src/booking-app.js` API, `src/booking.js` guest and staff booking pages. The database makes a double booking impossible (`server/schema.sql`).
- `src/menu.js`, `src/hours.js`, `src/texts.js`: draw and check what the team can edit. `src/menu-editor.js`: the staff page itself.
- `server/site.mjs`: the whole site as one function, used by `npm start` and by Vercel.
- `scripts/`: how the drawings were recoloured and rendered.

## Staff pages
`team.html` (reservations, group requests) and `karte.html` ("Website bearbeiten": menus, buffet, events, opening hours, partners, texts and contact, photos). Guests don't see a link to them.

## Design rules
- Colours: Oni Red #C51620, Deep Black #0B0B0B, Warm White #F8F5EB, Amber Gold #D4A154.
- Raleway 300 to 600 for headlines and statements, Manrope 400 to 700 for everything else. Both are served from here, under the SIL Open Font License (texts in `public/`).
- The wordmark is always the approved vector drawing, never typed in a font.
- No people in the drawings, no pulsing effects. Nothing invented: what is not confirmed shows "folgt".

## Before the opening
Confirm hours, tables, rules and company details; add an agreed time after which old bookings are deleted; complete the privacy page.
