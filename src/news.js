// The newsletter: guests sign up and confirm by e-mail; the team builds it from blocks, tests, sends or plans it, and sees who opened it. Part of the API in booking-app.js.
import { json, Problem, hash, newToken, text, isEmail } from './booking-help.js';
import { newsHtml, newsPlain, linksOf, address, missing, subjectOf } from './news-mail.js';
import { comingEvents, eventId, whenText } from './events.js';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/, GIF = Uint8Array.from(atob('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'), x => x.charCodeAt(0));
// mail(message): sends one newsletter e-mail; undefined while no mailbox is set up. It throws errors with kind
//   'refused' (this address does not exist), 'later' (surely not sent, for a reason that concerns all) or none (unclear if it went out, never repeated).
// pause: time between two e-mails · page, job: how long one call from the staff page, or from the timer, may send
export function newsRoutes({ store, load, mail, limit, siteUrl, clock, pause = 3000, page = 25000, job = 760000, wait = ms => new Promise(r => setTimeout(r, ms)) }) {
  const link = (what, token, lang) => `${siteUrl}${lang === 'en' ? 'en/' : ''}newsletter.html#${what}=${token}`;
  const tokenOf = v => /^[0-9a-f]{48}$/.test(v ?? '') ? v : '', idOf = v => UUID.test(v ?? '') ? v : '';
  const need = () => { if (!mail) throw new Problem(503, 'versand', 'Der Versand ist noch nicht eingerichtet.'); };
  const line = (v, max) => text(v, max).replace(/\s+/g, ' ');
  const web = v => { const s = line(v, 500); if (!s) return ''; try { const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : 'https://' + s); if (/^(https?|mailto|tel):$/.test(u.protocol)) return u.href; } catch { /* below */ } return ''; };

  const style = (x, ...stile) => ({ farbe: ['rot', 'sand'].includes(x.farbe) ? x.farbe : '', mitte: x.mitte === true, ...(stile.length && { stil: stile.includes(x.stil) ? x.stil : '' }) });
  const read = b => ({
    name: line(b.name, 80), subject: line(b.betreff, 150), preview: line(b.vorschau, 150), named: b.mitName === true,
    groups: [...new Set((Array.isArray(b.gruppen) ? b.gruppen : []).map(g => line(g, 40)).filter(Boolean))].slice(0, 50), lang: ['de', 'en'].includes(b.sprache) ? b.sprache : '',
    blocks: (Array.isArray(b.bloecke) ? b.bloecke : []).slice(0, 40).flatMap(x => ({
      titel: () => [{ art: 'titel', text: line(x.text, 200), ...style(x, 'rot') }], text: () => [{ art: 'text', text: text(x.text, 8000), ...style(x, 'gross', 'klein', 'liste') }], gruss: () => [{ art: 'gruss', ...style(x, 'gross') }], linie: () => [{ art: 'linie', ...style(x) }],
      bild: () => [{ art: 'bild', foto: idOf(x.foto), alt: line(x.alt, 200), link: web(x.link), kopf: x.kopf === true }], knopf: () => [{ art: 'knopf', text: line(x.text, 60), link: web(x.link), ...style(x, 'linie') }], zusage: () => [{ art: 'zusage', nurJa: x.nurJa === true, ...style(x) }],
    }[x?.art] ?? (() => []))()),
  });
  // Drafts that must not go out by accident. entwurf: the team releases it first · extern: goes out another way, never from here · zusagen: only for guests who said yes, which the newsletter cannot choose yet
  const LOCKS = { entwurf: 'Dieser Entwurf ist gesperrt. Geben Sie ihn zuerst frei.', extern: 'Diese E-Mail wird nicht von hier verschickt, damit niemand sie zweimal bekommt.', zusagen: 'Diese E-Mail ist nur für Gäste, die zugesagt haben. Der Newsletter kann diese Gäste noch nicht auswählen.' };
  // forAll: for the guests, not only a test. There a gap may still be open.
  async function complete(n, forAll) {
    if (forAll && n.lock) throw new Problem(409, 'gesperrt', LOCKS[n.lock]);
    const bad = missing(n).find(x => forAll || !x.text.startsWith('Noch offen')); if (bad) throw new Problem(400, 'block', bad.text, null, { block: bad.block });
    if (forAll && n.blocks.some(b => b.art === 'zusage')) { const p = await store.party(); if (!(p?.open && clock().day <= (p.until || p.day))) throw new Problem(409, 'feier', 'Die Seite für die Antworten ist noch zu. Öffnen Sie zuerst unter «Eröffnungsfeier» die Anmeldung.'); }
  }
  function compose({ d, say }, n, to) {
    const lang = to.lang === 'en' ? 'en' : 'de', leave = link('nein', to.token, lang), of = `${siteUrl}api/newsletter/`;
    const o = { n, name: to.name, email: to.email, texts: d.texts, say: say[lang], lang, siteUrl, leave, track: to.send && { pixel: `${of}bild?s=${to.send}`, link: k => `${of}link?s=${to.send}&n=${k}` } };
    return { to: to.email, subject: subjectOf(n, to.name), text: newsPlain(o), html: newsHtml(o), fromName: d.texts.brand, headers: { 'List-Unsubscribe': `<${of}abmelden?t=${to.token}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } };
  }
  const view = n => ({ id: n.id, rev: n.rev, name: n.name, betreff: n.subject, vorschau: n.preview, mitName: n.named, sperre: n.lock, sperrText: LOCKS[n.lock] ?? '', fehlt: missing(n), bloecke: n.blocks, gruppen: n.groups, sprache: n.lang, status: n.status, geaendert: n.changed, geplant: n.plan, gesendet: n.started, problem: n.problem, laeuft: n.busy, verschickt: n.sent, abgelehnt: n.refused, unklar: n.unclear, offen: n.left, geoeffnet: n.opened, automatisch: n.auto, geklickt: n.clicked, abgemeldet: n.gone });
  const one = async id => { const n = await store.newsOne(text(id, 40)); if (!n) throw new Problem(404, 'id', 'Diesen Newsletter gibt es nicht mehr.'); return n; };
  const late = () => new Problem(409, 'version', 'Jemand anderes hat diesen Newsletter inzwischen geändert. Bitte öffnen Sie ihn neu.');

  // Sends for a while. Called again and again, by the staff page and by the timer, until nobody is left. Only one of them sends at a time, and everybody is marked before their e-mail goes out, so nobody gets it twice.
  async function send(id, time) {
    if (!await store.newsBusy(id, time / 1000 + 100)) return;
    const refused = [];
    try {
      const n = await one(id), now = await load(), end = Date.now() + time; let problem = '';
      while (Date.now() < end) {
        const p = await store.newsNext(id); if (!p) { await store.newsDone(id); return; } // done, or stopped by the team
        try { await mail(compose(now, n, p)); await store.newsMark(p.send, 'sent'); refused.length = 0; } catch (e) {
          console.error('newsletter:', e.kind ?? 'unclear', e.message);
          if (e.kind === 'refused') {
            await store.newsMark(p.send, 'refused'); refused.push(p.send);
            // Many in a row: the mail server is refusing us, not them. Then the team decides.
            if (refused.length === 5) { await store.newsUnmark(refused); await store.newsHalt(id, true, 'Der Mailserver lehnt die E-Mails ab. Bitte fragen Sie bei Hostpoint nach und senden Sie danach weiter.'); return; }
          } else { if (e.kind === 'later') await store.newsUnmark([p.send]); problem = 'Der Mailserver hat die Verbindung abgelehnt oder unterbrochen. Der Versand versucht es von selbst wieder.'; break; }
        }
        await wait(pause);
      }
      if (problem !== n.problem) await store.newsProblem(id, problem);
    } finally { await store.newsFree(id); }
  }

  return {
    // Guests get the same answer whether they are on the list already or not, so nobody can find out who is.
    'POST /api/newsletter': async ({ body, ip, lang }) => {
      if (body.website) throw new Problem(400, 'formular', 'Das hat nicht geklappt.');
      need(); await limit('news:' + ip, 6, 600);
      const email = text(body.email, 200).toLowerCase(); if (!isEmail(email)) throw new Problem(400, 'email', 'errEmail');
      await limit('news:' + await hash(email), 3, 86400); // nobody can flood somebody else's mailbox
      const token = await store.newsAsk({ id: crypto.randomUUID(), email, lang, token: newToken(), groups: ['Website'] });
      if (token) {
        const { d: { texts: t }, say } = await load(), vars = { restaurant: t.brand, absender: `${t.brand}, ${t.street}, ${t.city}`, link: link('ja', token, lang) };
        await mail({ to: email, subject: say[lang]('newsMailSubject', vars).replace(/\n/g, ' '), text: say[lang]('newsMailText', vars), fromName: t.brand });
      }
      return json({ email }, 201);
    },
    'POST /api/newsletter/bestaetigen': async ({ body }) => { const t = tokenOf(body.token); if (!t || !await store.newsJoin(t)) throw new Problem(404, 'token', 'errNewsLink'); return json({ ok: true }); },
    // From the page, and from the "unsubscribe" button that Gmail and Apple Mail show by themselves. An old link counts as done.
    'POST /api/newsletter/abmelden': async ({ body, q }) => { const t = tokenOf(body.token) || tokenOf(q.t); if (t) await store.newsLeave(t); return json({ ok: true }); },
    // Some mail programs open that address instead: they get the page with the button.
    'GET /api/newsletter/abmelden': async ({ q }) => new Response(null, { status: 302, headers: { location: link('nein', tokenOf(q.t)), 'cache-control': 'no-store' } }),
    // The invisible picture. Apple Mail loads it for every e-mail, read or not, and calls itself only "Mozilla/5.0"; that is counted apart.
    'GET /api/newsletter/bild': async ({ q, agent }) => { await store.newsOpened(idOf(q.s), agent.trim() === 'Mozilla/5.0').catch(e => console.error('newsletter:', e.message)); return new Response(GIF, { headers: { 'content-type': 'image/gif', 'cache-control': 'no-store, private' } }); },
    // Only leads to addresses that stand in the newsletter itself.
    'GET /api/newsletter/link': async ({ q }) => {
      const n = await store.newsOfSend(idOf(q.s)), k = /^\d{1,3}$/.test(q.n ?? '') ? Number(q.n) : -1, to = n && linksOf(n)[k];
      if (to) await store.newsClicked(q.s, k);
      return new Response(null, { status: 302, headers: { location: to ? new URL(address(to)).href : siteUrl || '/', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
    },
    // The timer (vercel.json): starts what is planned and goes on with what is on its way.
    'GET /api/newsletter/weiter': async () => { if (mail) for (const id of await store.newsDue()) await send(id, job); return json({ ok: true }); },

    'GET /api/team/newsletter': async () => {
      const [list, groups, count, { d }] = await Promise.all([store.newsList(), store.newsGroups(), store.newsCount(), load()]);
      return json({ bereit: !!mail, angemeldet: count, gruppen: groups.map(g => ({ name: g.name, anzahl: g.n })), briefe: list.map(view), website: siteUrl, events: comingEvents(d.events, clock().day).map(e => ({ titel: e.title, wann: whenText(e, 'de'), text: e.text ?? '', foto: e.photo?.id ?? '', link: `${siteUrl}event-${eventId(e)}.html` })) });
    },
    'GET /api/team/newsletter/eins': async ({ q }) => { const n = await one(q.id), clicks = await store.newsClicks(n.id); return json({ ...view(n), links: linksOf(n).map((url, k) => ({ url, personen: clicks[k] ?? 0 })) }); },
    'GET /api/team/newsletter/leser': async ({ q }) => json({ leser: (await store.newsReaders((await one(q.id)).id)).map(r => ({ email: r.email, name: r.name, am: r.opened, automatisch: r.auto, geklickt: r.clicked })) }),
    'GET /api/team/newsletter/kontakte': async ({ q }) => json({ kontakte: (await store.newsPeople(line(q.q, 60), 100)).map(p => ({ id: p.id, email: p.email, name: p.name, sprache: p.lang, gruppen: p.groups, seit: p.confirmed })) }),
    'GET /api/team/newsletter/anzahl': async ({ q }) => json({ anzahl: await store.newsCount((q.gruppen ?? '').split('\n').filter(Boolean), ['de', 'en'].includes(q.sprache) ? q.sprache : '') }),
    'POST /api/team/newsletter/entfernen': async ({ body }) => { await store.newsRemove(text(body.id, 40)); return json({ ok: true }); },
    // Contacts who agreed somewhere else. The page sends them in parts.
    'POST /api/team/newsletter/import': async ({ body }) => {
      const group = line(body.gruppe, 40); if (!group) throw new Problem(400, 'gruppe', 'Bitte geben Sie der Gruppe einen Namen.');
      if (body.zugestimmt !== true) throw new Problem(400, 'zugestimmt', 'Bitte bestätigen Sie, dass diese Gäste dem Newsletter zugestimmt haben.');
      const rows = Array.isArray(body.kontakte) ? body.kontakte.slice(0, 1000) : [], seen = new Map(); let bad = 0, twice = 0;
      for (const r of rows) { const email = text(r?.email, 200).toLowerCase(); if (!isEmail(email)) bad++; else if (seen.has(email)) twice++; else seen.set(email, { email, name: line(r.name, 80).replace(/[<>{}\d]/g, '').replace(/^([^,]+),([^,]+)$/, '$2 $1').replace(/\s+/g, ' ').trim(), token: newToken() }); }
      const r = seen.size ? await store.newsImport([...seen.values()], group) : { fresh: 0, known: 0, left: 0 };
      return json({ neu: r.fresh, bekannt: r.known + twice, abgemeldet: r.left, ungueltig: bad });
    },
    'POST /api/team/newsletter/speichern': async ({ body }) => {
      const id = body.id ? text(body.id, 40) : crypto.randomUUID();
      const fresh = !body.id || body.neu === true;
      if (fresh && !idOf(id)) throw new Problem(400, 'id', 'Diese Datei passt nicht.');
      if (!await store.newsSave({ id, ...read(body), lock: fresh && Object.hasOwn(LOCKS, body.sperre ?? '') ? body.sperre : '' }, fresh ? 0 : Number(body.rev) || -1)) throw late();
      return json(view(await one(id)));
    },
    // Only a draft of the first kind can be released.
    'POST /api/team/newsletter/freigeben': async ({ body }) => { const n = await one(body.id); if (n.lock && n.lock !== 'entwurf') throw new Problem(409, 'gesperrt', LOCKS[n.lock]); await store.newsUnlock(n.id); return json(view(await one(n.id))); },
    'POST /api/team/newsletter/loeschen': async ({ body }) => { await store.newsDrop(text(body.id, 40)); return json({ ok: true }); },
    'POST /api/team/newsletter/ansicht': async ({ body }) => {
      const { d, say } = await load(), lang = body.sprache === 'en' ? 'en' : 'de';
      const n = read(body);
      return json({ fehlt: missing(n), html: newsHtml({ n, name: body.beispiel === true ? 'Anna Muster' : '', texts: d.texts, say: say[lang], lang, siteUrl: './', leave: '#', marks: true }) });
    },
    'POST /api/team/newsletter/test': async ({ body }) => {
      need(); const n = read(body), all = [...new Set(text(body.an, 1000).split(/[\s,;]+/).filter(Boolean))]; await complete(n);
      if (!all.length || all.length > 5 || !all.every(isEmail)) throw new Problem(400, 'an', 'Bitte geben Sie eine bis fünf gültige E-Mail-Adressen an.');
      await limit('newstest', 20, 3600); const now = await load();
      try { for (const email of all) await mail({ ...compose(now, n, { email, name: 'Anna Muster', lang: n.lang, token: '0'.repeat(48) }), subject: 'Test: ' + subjectOf(n, 'Anna Muster') }); }
      catch (e) { console.error('newsletter test:', e.message); throw new Problem(502, 'versand', 'Der Test konnte nicht verschickt werden. Bitte prüfen Sie die Adresse und versuchen Sie es noch einmal.'); }
      return json({ ok: true, anzahl: all.length });
    },
    // am: a time in the future, or empty for now
    'POST /api/team/newsletter/senden': async ({ body }) => {
      need(); const n = await one(body.id), rev = Number(body.rev) || 0;
      if (n.status !== 'entwurf') throw new Problem(409, 'gesendet', 'Dieser Newsletter ist schon geplant oder unterwegs.');
      await complete(n, true);
      if (!await store.newsCount(n.groups, n.lang)) throw new Problem(409, 'niemand', 'In dieser Auswahl ist noch niemand angemeldet.');
      if (body.am) {
        const at = new Date(body.am); if (!(at > Date.now()) || at > Date.now() + 366 * 864e5) throw new Problem(400, 'am', 'Bitte wählen Sie einen Zeitpunkt, der noch kommt.');
        if (!await store.newsPlan(n.id, rev, at.toISOString())) throw late();
      } else if (!await store.newsStart(n.id, rev)) throw late();
      return json(view(await one(n.id)));
    },
    'POST /api/team/newsletter/zurueckholen': async ({ body }) => { const n = await one(body.id); if (!await store.newsUnplan(n.id)) throw new Problem(409, 'gesendet', 'Dieser Newsletter ist schon unterwegs.'); return json(view(await one(n.id))); },
    'POST /api/team/newsletter/anhalten': async ({ body }) => { const n = await one(body.id); await store.newsHalt(n.id, body.an !== false); return json(view(await one(n.id))); },
    'POST /api/team/newsletter/weiter': async ({ body }) => { need(); const n = await one(body.id); if (n.status === 'sendet') await send(n.id, page); return json(view(await one(n.id))); },
  };
}
