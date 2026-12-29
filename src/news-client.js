// The team's newsletter page: the list, the builder, the results and the contacts. What people typed is always set as text, never as HTML. The rules live on the server (news.js).
{
  const $ = id => document.getElementById(id), app = $('n-app'), sheet = $('d-sheet');
  const el = (tag, props = {}, ...kids) => { const { aria, ...p } = props, n = Object.assign(document.createElement(tag), p); for (const [k, v] of Object.entries(aria ?? {})) n.setAttribute('aria-' + k, v); n.append(...kids.flat(9).filter(k => k != null && k !== false && k !== '')); return n; };
  const btn = (label, onclick, className = 'btn line', more = {}) => el('button', { type: 'button', className, onclick, ...more }, label);
  const wrap = (label, input, className = '') => el('label', { className }, label, input);
  const num = n => n.toLocaleString('de-CH'), people = n => n === 1 ? '1 Person' : `${num(n)} Personen`, share = (n, of) => of ? `${Math.round(n / of * 100)} %` : '–';
  const when = v => new Intl.DateTimeFormat('de-CH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' }).format(new Date(v));
  const short = v => new Intl.DateTimeFormat('de-CH', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'Europe/Zurich' }).format(new Date(v));
  const send = window.newsApi ?? ((m, p, b) => fetch(p, { method: m, ...(b && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }) }));
  async function api(m, p, b) {
    let r, d; try { r = await send(m, p, b); d = await r.json(); } catch { throw Object.assign(new Error('Keine Verbindung. Bitte versuchen Sie es noch einmal.'), { code: 'offline' }); }
    if (r.status === 401) { app.hidden = true; $('n-login').hidden = false; }
    if (!r.ok) throw Object.assign(new Error(d.fehler), d); return d;
  }
  const NEWS = '/api/team/newsletter', post = (what, b) => api('POST', `${NEWS}/${what}`, b);
  let toastTimer; const toast = words => { const t = $('d-toast'); clearTimeout(toastTimer); t.replaceChildren(el('p', {}, words)); t.classList.add('show'); toastTimer = setTimeout(() => t.classList.remove('show'), 6000); };
  const alarm = e => { $('n-msg').hidden = !e; $('n-msg').textContent = e?.message ?? ''; };
  function show(title, ...kids) { sheet.replaceChildren(el('div', { className: 'top' }, el('h2', {}, title), btn('Schliessen', () => sheet.close(), 'plain')), ...kids.flat(9).filter(Boolean)); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; }
  sheet.addEventListener('click', e => { if (e.target === sheet && e.clientX < sheet.getBoundingClientRect().left) sheet.close(); });
  // Two steps for what cannot be taken back.
  const sure = (label, question, act, className = 'plain') => { const box = el('span'), first = () => box.replaceChildren(btn(label, () => box.replaceChildren(question + ' ', btn('Ja', async () => { try { await act(); } catch (e) { alarm(e); first(); } }, 'plain'), ' ', btn('Nein', first, 'plain')), className)); first(); return box; };

  let data, screen = 0; // every screen has a number, so late answers of an old one are dropped
  const page = (...kids) => { screen++; alarm(); app.classList.remove('wide-app'); app.replaceChildren(...kids.flat(9).filter(Boolean)); app.focus({ preventScroll: true }); scrollTo(0, 0); return screen; };
  const top = (title, ...kids) => el('div', { className: 'head' }, el('h1', {}, title), kids);
  const groupName = n => (n.gruppen.length ? n.gruppen.join(', ') : 'alle Angemeldeten') + (n.sprache ? `, nur ${n.sprache === 'en' ? 'Englisch' : 'Deutsch'}` : '');

  // ---- small pictures of the e-mails, drawn from the real ones
  const dress = html => window.newsAssets?.(html) ?? html;
  const drawn = new Map(), seen = window.IntersectionObserver && new IntersectionObserver(all => { for (const x of all) if (x.isIntersecting) { seen.unobserve(x.target); x.target.start(); } }, { rootMargin: '300px' });
  function thumb(n) {
    const box = el('div', { className: 'thumb', aria: { hidden: 'true' } }), key = n.id ? n.id + n.rev : '';
    box.start = async () => { try {
      if (!key || !drawn.has(key)) { const { html } = await post('ansicht', { ...n, beispiel: true }); drawn.set(key, dress(html)); }
      const frame = el('iframe', { tabIndex: -1, title: '', srcdoc: drawn.get(key) }); frame.setAttribute('sandbox', ''); const fit = () => { frame.style.transform = `scale(${box.clientWidth / 600})`; }; box.replaceChildren(frame); fit(); new ResizeObserver(fit).observe(box);
    } catch { /* the card works without */ } };
    seen ? seen.observe(box) : box.start(); return box;
  }
  const card = (n, title, facts, open, mark = '') => btn([thumb(n), el('b', {}, title), el('span', { className: mark }, facts)], open, 'card');

  // ---- the list
  const nameOf = n => n.name || n.betreff || 'Ohne Betreff';
  const state = n => n.sperre ? ['Gesperrt', n.fehlt.length && `${n.fehlt.length === 1 ? 'eine Angabe fehlt' : n.fehlt.length + ' Angaben fehlen'}`].filter(Boolean).join(', ') : n.fehlt.length ? (n.fehlt.length === 1 ? 'Eine Angabe fehlt' : `${n.fehlt.length} Angaben fehlen`) : 'Bereit zum Senden';
  async function list() {
    try { data = await api('GET', NEWS); } catch (e) { return alarm(e); }
    const box = (title, all, ...kids) => all.length > 0 && el('section', { className: 'group' }, el('h2', {}, title), kids), of = (...s) => data.briefe.filter(n => s.includes(n.status));
    const going = of('sendet', 'angehalten'), planned = of('geplant'), drafts = of('entwurf').sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'de', { numeric: true })), sent = of('gesendet');
    page(top('Newsletter', btn('Kontakte', contacts), btn('Neuer Newsletter', templates, 'btn')), el('p', { className: 'lead' }, `${people(data.angemeldet)} ${data.angemeldet === 1 ? 'ist' : 'sind'} angemeldet.`),
      !data.bereit && el('p', { className: 'note' }, 'Der Versand ist noch nicht eingerichtet. Sie können schon schreiben und speichern, aber noch nichts verschicken.'),
      box('Unterwegs', going, el('div', { className: 'cards' }, going.map(n => card(n, nameOf(n), `${n.status === 'angehalten' ? 'Angehalten: ' : ''}${num(n.verschickt)} von ${num(n.verschickt + n.offen)} verschickt`, () => report(n.id))))),
      box('Geplant', planned, el('div', { className: 'cards' }, planned.map(n => card(n, nameOf(n), when(n.geplant), () => report(n.id))))),
      box('Entwürfe', drafts, el('div', { className: 'cards' }, drafts.map(n => card(n, nameOf(n), state(n), () => edit(n), n.sperre || n.fehlt.length ? '' : 'ready')))),
      box('Verschickt', sent, sent.map(n => btn([thumb(n), el('span', { className: 'what' }, el('b', {}, nameOf(n)), `${short(n.gesendet)}, an ${groupName(n)}`), [['Verschickt', num(n.verschickt)], ['Geöffnet', share(n.geoeffnet + n.automatisch, n.verschickt)], ['Geklickt', share(n.geklickt, n.verschickt)]].map(([k, v]) => el('span', { className: 'fig' }, el('b', {}, v), k))], () => report(n.id), 'sent'))),
      !data.briefe.length && el('p', { className: 'empty' }, 'Noch kein Newsletter. Mit «Neuer Newsletter» fangen Sie an.'));
  }

  // ---- starting points. They hold no invented words: empty parts must be filled in before sending.
  const look = (farbe = '', mitte = true, stil = '') => ({ farbe, mitte, stil });
  const NEW = { titel: (l = look(), text = '') => ({ art: 'titel', text, ...l }), text: (l = look(), text = '') => ({ art: 'text', text, ...l }), gruss: (l = look()) => ({ art: 'gruss', ...l }), bild: (foto = '', alt = '', link = '') => ({ art: 'bild', foto, alt, link, kopf: false }), knopf: (l = look(), text = '', link = '') => ({ art: 'knopf', text, link, ...l }), zusage: (l = look()) => ({ art: 'zusage', nurJa: false, ...l }), linie: (l = look()) => ({ art: 'linie', ...l }) };
  const eventBlocks = e => [...(e.foto ? [NEW.bild(e.foto, e.titel, e.link)] : []), NEW.titel(look('rot'), e.titel), NEW.text(look('rot', true, 'gross'), e.wann), NEW.knopf(look('rot'), 'Zum Event', e.link), ...(e.text ? [NEW.text(look(), e.text)] : [])];
  function templates() {
    const site = data.website, red = look('rot'), dish = look('', true, 'rot'), letter = (bloecke, betreff = '') => ({ name: '', betreff, vorschau: '', mitName: false, gruppen: [], sprache: '', bloecke, fehlt: [], sperre: '' });
    const all = [['Neuigkeit', 'Ein grosses Bild und eine Nachricht', letter([NEW.bild(), NEW.titel(red), NEW.text(red), NEW.knopf(red, 'Zur Website', site)])],
      ['Neue Gerichte', 'Zwei Gerichte mit Bild', letter([NEW.titel(), NEW.text(look('', true, 'gross')), NEW.bild(), NEW.titel(dish), NEW.text(), NEW.bild(), NEW.titel(dish), NEW.text(), NEW.knopf(look('sand'), 'Tisch reservieren', site + 'reservieren.html')])],
      ...data.events.map(e => [`Event: ${e.titel}`, 'Mit den Angaben von der Website', letter(eventBlocks(e), e.titel)]),
      ['Brief', 'Persönlich, mit Begrüssung', letter([NEW.bild(), NEW.gruss(look('', false)), NEW.text(look('', false))])], ['Leer', 'Nur ein Text', letter([NEW.text(look('', false))])]];
    const file = el('input', { type: 'file', accept: '.json,application/json', onchange: () => file.files[0] && load(file.files[0]) });
    page(top('Neuer Newsletter', btn('Zurück', list, 'plain')), el('p', { className: 'lead' }, 'Womit möchten Sie anfangen? Sie können danach alles ändern.'), el('div', { className: 'cards group' }, all.map(([name, what, n]) => card(n, name, what, () => edit(n)))),
      el('p', { className: 'btns' }, el('span', { className: 'plain file' }, 'Entwürfe aus einer Datei laden', file)));
  }
  // Prepared drafts with their photos, in one file. What is here already stays as it is.
  async function load(file) {
    try {
      let x; try { x = JSON.parse(await file.text()); } catch { /* below */ } if (x?.art !== 'hyakai-newsletter') throw new Error('Diese Datei enthält keine Entwürfe.');
      const fresh = x.entwuerfe.filter(n => !data.briefe.some(b => b.id === n.id)), ids = {}; let k = 0;
      for (const n of fresh) {
        toast(`Entwurf ${++k} von ${fresh.length} wird geladen.`); const bloecke = []; for (const b of n.bloecke) { if (b.foto && !ids[b.foto]) ids[b.foto] = (await api('POST', '/api/team/foto', { bild: x.fotos[b.foto] })).id; bloecke.push(b.foto ? { ...b, foto: ids[b.foto] } : b); }
        await post('speichern', { ...n, bloecke, neu: true });
      }
      await list(); toast(fresh.length ? `${fresh.length === 1 ? 'Ein Entwurf ist' : fresh.length + ' Entwürfe sind'} geladen.` : 'Diese Entwürfe sind schon da.');
    } catch (e) { alarm(e); }
  }

  // ---- the builder. Everything is saved while typing.
  // Photos get smaller here; that also removes the place where they were taken.
  async function photo(file) {
    let img; try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error('Dieses Foto konnte nicht gelesen werden. Bitte nehmen Sie ein JPG oder PNG.'); }
    const k = Math.min(1, 1200 / img.width, 1600 / img.height), c = el('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) }), g = c.getContext('2d'); g.fillStyle = '#f8f5eb'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    for (const q of [.82, .7, .55, .4]) { const d = c.toDataURL('image/jpeg', q).split(',')[1]; if (d.length < 900000) return (await api('POST', '/api/team/foto', { bild: d })).id; }
    throw new Error('Dieses Foto ist zu gross.');
  }
  const src = id => window.newsPhoto?.(id) ?? '/api/foto?id=' + id;
  const NAMES = { titel: 'Titel', text: 'Text', gruss: 'Begrüssung', bild: 'Bild', knopf: 'Knopf', zusage: 'Ja und Nein', linie: 'Trennlinie' };
  // What the frame shows on top of the e-mail: which part is chosen, and where one can be added.
  const MARKS = 'tr[data-b]{cursor:pointer}tr[data-b]>td{position:relative}tr[data-b]:hover>td{outline:2px solid #D4A154;outline-offset:-2px}tr[data-b].on>td{outline:3px solid #0B0B0B;outline-offset:-3px}a{pointer-events:none}.add{position:absolute;left:50%;bottom:-17px;z-index:3;width:34px;height:34px;margin-left:-17px;padding:0;border:2px solid #F8F5EB;background:#0B0B0B;color:#F8F5EB;font:400 22px/1 sans-serif;cursor:pointer;opacity:0}tr[data-b]:hover .add,tr.on .add,.add:focus{opacity:1}';
  // Runs inside the frame, which is closed off from this page: they only send each other messages.
  function inFrame() {
    let on = -1; const mark = scroll => { document.querySelectorAll('tr[data-b]').forEach(r => r.classList.toggle('on', Number(r.dataset.b) === on)); if (scroll) document.querySelector('tr.on')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
    const plus = () => document.querySelectorAll('tr[data-b]>td').forEach(td => { const b = document.createElement('button'); b.type = 'button'; b.className = 'add'; b.textContent = '+'; b.setAttribute('aria-label', 'Danach etwas hinzufügen'); td.append(b); });
    addEventListener('message', e => { if (e.source !== parent) return; const d = e.data; on = d.on; if (d.html) { document.body.innerHTML = new DOMParser().parseFromString(d.html, 'text/html').body.innerHTML; plus(); } mark(d.scroll); });
    addEventListener('click', e => { e.preventDefault(); const r = e.target.closest('tr[data-b]'); if (r) parent.postMessage({ part: Number(r.dataset.b), add: !!e.target.closest('.add') }, '*'); });
    addEventListener('load', () => parent.postMessage({ ready: true }, '*'));
  }
  function edit(n) {
    n = structuredClone(n); let dirty = false, saving, timer, shown, seeTimer, seeing = 0, on = -1; // on: the chosen part
    const state = el('p', { role: 'status' }), frame = el('iframe', { title: 'Die E-Mail. Drücken Sie auf einen Teil, um ihn zu ändern.' }), panel = el('div', { className: 'panel' }), inbox = el('p', { className: 'inbox' }), open = el('div'); frame.setAttribute('sandbox', 'allow-scripts');
    const tell = o => frame.contentWindow?.postMessage(o, '*'), mark = scroll => { if (frame.ready) tell({ on, scroll: !!scroll }); };
    addEventListener('message', function hear(e) {
      if (!frame.isConnected) { if (shown !== undefined) removeEventListener('message', hear); return; } if (e.source !== frame.contentWindow) return;
      if (e.data?.ready) { frame.ready = true; tell({ html: shown, on }); } else if (Number.isInteger(e.data?.part)) { if (e.data.add) adding(e.data.part + 1); else choose(e.data.part); work.classList.remove('look'); }
    });
    async function see() {
      const mine = ++seeing; inbox.replaceChildren(el('b', {}, (n.mitName ? 'Anna Muster, ' : '') + (n.betreff || 'Betreff')), ' ', n.vorschau);
      try {
        const r = await post('ansicht', { ...n, beispiel: true }); if (mine !== seeing) return; n.fehlt = r.fehlt; missing(); const html = dress(r.html); if (html === shown) return; const first = shown === undefined; shown = html;
        // Only the inside changes, so nothing flickers or jumps while typing.
        if (first) frame.srcdoc = html.replace('</head>', () => `<style>${MARKS}</style><script>(${inFrame})()<\/script></head>`); else if (frame.ready) tell({ html, on });
      } catch (e) { if (e.code !== 'offline') alarm(e); }
    }
    // One save after the other; what is typed meanwhile is saved next.
    function save() {
      clearTimeout(timer);
      if (!saving && !dirty) return Promise.resolve(true); // nothing to do; the lines below would otherwise end before `saving` is set
      return saving ??= (async () => {
        try { while (dirty) { dirty = false; state.textContent = 'Wird gespeichert.'; try { const r = await post('speichern', n); n.id = r.id; n.rev = r.rev; } catch (e) { dirty = true; throw e; } } state.textContent = 'Gespeichert.'; alarm(); return true; }
        catch (e) { state.textContent = 'Nicht gespeichert.'; alarm(e); return false; } finally { saving = undefined; }
      })();
    }
    const changed = () => { dirty = true; state.textContent = ''; clearTimeout(timer); timer = setTimeout(save, 900); clearTimeout(seeTimer); seeTimer = setTimeout(see, 200); };
    const field = (o, k, label, props = {}, tag = 'input') => { const i = el(tag, { value: o[k] ?? '', ...props }); i.oninput = () => { o[k] = i.value; changed(); }; return wrap(label, i); };
    const tick = (o, k, label) => { const i = el('input', { type: 'checkbox', checked: !!o[k], onchange: () => { o[k] = i.checked; changed(); } }); return el('label', { className: 'tick' }, i, label); };
    // A row of choices, one of them taken.
    const pick = (o, k, label, all, className = '') => { const box = el('div', { className: 'pick ' + className }), draw = () => box.replaceChildren(...all.map(([v, t]) => btn(t, () => { o[k] = v; draw(); changed(); }, v === '' ? 'c-hell' : 'c-' + v, { aria: { pressed: String((o[k] ?? '') === v) } }))); draw(); return el('div', { role: 'group', aria: { label } }, el('p', { className: 'lab' }, label), box); };
    const bold = area => btn('Fett', () => { const [a, z] = [area.selectionStart, area.selectionEnd], t = area.value; if (a === z) return area.focus(); area.value = `${t.slice(0, a)}**${t.slice(a, z)}**${t.slice(z)}`; area.oninput(); area.focus(); }, 'plain', { title: 'Markieren Sie zuerst einige Wörter.' });

    // What is still open, on the first screen of the panel. Pressing one leads there.
    function missing() {
      open.replaceChildren(...[n.sperre && el('div', { className: 'lock' }, el('p', {}, n.sperrText), n.sperre === 'entwurf' && sure('Freigeben', 'Darf dieser Newsletter verschickt werden?', async () => { const r = await post('freigeben', { id: n.id }); n.sperre = r.sperre; n.sperrText = ''; missing(); toast('Der Entwurf ist freigegeben. Verschickt ist noch nichts.'); })),
        n.fehlt?.length > 0 && el('details', { className: 'todo', open: n.fehlt.length < 5 }, el('summary', {}, n.fehlt.length === 1 ? 'Eine Angabe fehlt noch' : `${n.fehlt.length} Angaben fehlen noch`), n.fehlt.map(x => btn(x.text, () => choose(x.block), '')))].filter(Boolean));
    }
    const snippet = b => b.art === 'bild' ? b.alt || (b.foto ? '' : 'Foto fehlt') : (b.text ?? '').replace(/\*\*/g, '').slice(0, 60);
    const move = (i, to) => { n.bloecke.splice(to, 0, ...n.bloecke.splice(i, 1)); choose(to); changed(); };
    function overview() {
      on = -1; mark();
      panel.replaceChildren(open, field(n, 'betreff', 'Betreff', { maxLength: 150 }), field(n, 'vorschau', 'Vorschautext, steht im Postfach neben dem Betreff', { maxLength: 150 }), tick(n, 'mitName', 'Betreff mit dem Namen des Gastes beginnen'), field(n, 'name', 'Name für das Team, sehen Gäste nicht', { maxLength: 80 }),
        el('div', {}, el('p', { className: 'lab' }, 'Aufbau'), el('div', { className: 'parts' }, n.bloecke.map((b, i) => btn([el('b', {}, NAMES[b.art]), el('span', {}, snippet(b))], () => choose(i), '')))), btn('Teil hinzufügen', () => adding(n.bloecke.length)),
        ...(n.id ? [el('p', {}, sure('Entwurf löschen', 'Wirklich löschen?', async () => { dirty = false; clearTimeout(timer); await saving; await post('loeschen', { id: n.id }); list(); }))] : []));
      missing(); panel.scrollTop = 0;
    }
    const COLOURS = [['', 'Hell'], ['rot', 'Rot'], ['sand', 'Sand']], ALIGN = [[false, 'Links'], [true, 'Mitte']];
    function choose(i) {
      const b = n.bloecke[i]; if (!b) return overview(); on = i; mark(true);
      const kids = {
        titel: () => [field(b, 'text', 'Titel', { maxLength: 200, rows: 2 }, 'textarea')],
        text: () => { const f = field(b, 'text', 'Text', { maxLength: 8000, rows: 9 }, 'textarea'); return [f, el('p', {}, bold(f.querySelector('textarea')))]; },
        gruss: () => [el('p', {}, 'Hier steht «Guten Tag» mit dem Namen des Gastes. Kennen wir den Namen nicht, steht «Liebe Gäste».')], linie: () => [],
        zusage: () => [el('p', {}, 'Die Knöpfe öffnen die Seite der Eröffnungsfeier. Name und E-Mail des Gastes sind dort schon ausgefüllt. Die Antworten stehen unter «Eröffnungsfeier».'), tick(b, 'nurJa', 'Nur den Ja-Knopf zeigen')],
        knopf: () => [field(b, 'text', 'Text auf dem Knopf', { maxLength: 60 }), field(b, 'link', 'Link', { maxLength: 500, inputMode: 'url' })],
        bild: () => {
          const file = el('input', { type: 'file', accept: 'image/*', onchange: async () => { const f = file.files[0]; if (!f) return; label.textContent = 'Wird geladen.'; try { b.foto = await photo(f); alarm(); changed(); } catch (e) { alarm(e); } if (on === i) choose(i); } }), label = el('span', {}, b.foto ? 'Anderes Foto wählen' : 'Foto wählen');
          return [b.foto && el('img', { src: src(b.foto), alt: '' }), el('div', {}, el('span', { className: 'btn line file' }, label, file)), field(b, 'alt', 'Was ist auf dem Bild? Für Gäste, die keine Bilder sehen', { maxLength: 200 }), field(b, 'link', 'Link, freiwillig', { maxLength: 500, inputMode: 'url' }), i === 0 && tick(b, 'kopf', 'Ohne Logo darüber')];
        },
      }[b.art]();
      const styles = { titel: [['', 'Normal'], ['rot', 'Rot']], text: [['', 'Normal'], ['gross', 'Gross'], ['klein', 'Klein'], ['liste', 'Mit Strich']], gruss: [['', 'Normal'], ['gross', 'Gross']], knopf: [['', 'Gefüllt'], ['linie', 'Nur Rand']] }[b.art];
      panel.replaceChildren(...[el('header', {}, btn('Zurück', overview, 'plain'), el('b', {}, NAMES[b.art]), btn('↑', () => move(i, i - 1), 'sq', { disabled: !i, aria: { label: 'Nach oben' } }), btn('↓', () => move(i, i + 1), 'sq', { disabled: i === n.bloecke.length - 1, aria: { label: 'Nach unten' } })), ...kids,
        b.art !== 'bild' && pick(b, 'farbe', 'Hintergrund', COLOURS, 'swatch'), !['bild', 'linie'].includes(b.art) && pick(b, 'mitte', 'Ausrichtung', ALIGN), styles && pick(b, 'stil', b.art === 'knopf' ? 'Form' : 'Schrift', styles),
        el('p', { className: 'btns' }, btn('Danach etwas hinzufügen', () => adding(i + 1), 'plain'), btn('Teil entfernen', () => { const was = n.bloecke.splice(i, 1); overview(); changed(); toast('Der Teil ist entfernt.'); $('d-toast').append(btn('Rückgängig', () => { n.bloecke.splice(i, 0, ...was); choose(i); changed(); $('d-toast').classList.remove('show'); }, 'plain')); }, 'plain'))].flat(9).filter(Boolean));
      panel.scrollTop = 0; if (matchMedia('(min-width:861px)').matches) panel.querySelector('textarea,input:not([type=file],[type=checkbox])')?.focus({ preventScroll: true });
    }
    // The new part takes the colour of its neighbour.
    function adding(at) {
      const near = n.bloecke[at - 1], l = look(near?.farbe ?? '', near?.mitte ?? true), put = (...all) => { n.bloecke.splice(at, 0, ...all); choose(at); changed(); };
      panel.replaceChildren(el('header', {}, btn('Zurück', overview, 'plain'), el('b', {}, 'Was möchten Sie hinzufügen?')), el('div', { className: 'kinds' }, ['text', 'titel', 'bild', 'knopf', 'gruss', 'linie', 'zusage'].map(k => btn([el('i', { className: 'k-' + k }), NAMES[k]], () => put(k === 'bild' ? NEW.bild() : NEW[k](l)), ''))),
        ...(data.events.length ? [el('p', { className: 'lab' }, 'Von der Website'), el('div', { className: 'parts' }, data.events.map(e => btn([el('b', {}, 'Event'), el('span', {}, e.titel)], () => put(...eventBlocks(e)), '')))] : [])); panel.scrollTop = 0;
    }
    // Before testing and sending: saved, and nothing left empty. The server says what is missing.
    const problem = (e, err) => { if (e.block !== undefined) { sheet.close(); choose(e.block); alarm(e); } else err.textContent = e.message; };
    function test() {
      let known = ''; try { known = localStorage.getItem('news-test') ?? ''; } catch { /* private mode */ }
      const to = el('input', { value: known, inputMode: 'email', autocomplete: 'off' }), err = el('p', { className: 'err', role: 'alert' }), ok = el('button', { className: 'btn' }, 'Test senden');
      show('Test senden', el('p', {}, 'So sehen Sie die E-Mail in Ihrem eigenen Postfach. Gäste bekommen nichts.'), el('form', { className: 'f', onsubmit: async e => {
        e.preventDefault(); err.textContent = ''; ok.disabled = true; try { const r = await post('test', { ...n, an: to.value }); try { localStorage.setItem('news-test', to.value); } catch { /* private mode */ } sheet.close(); toast(r.anzahl === 1 ? 'Der Test ist unterwegs.' : `${r.anzahl} Tests sind unterwegs.`); } catch (x) { problem(x, err); } ok.disabled = false;
      } }, wrap('An (bis fünf Adressen)', to, 'wide'), err, el('div', { className: 'wide' }, ok))); to.focus();
    }
    async function go() {
      if (!n.id) dirty = true;
      if (!await save()) return; await see();
      if (n.sperre || n.fehlt.length) return show('Noch nicht bereit', n.sperre && el('p', { className: 'sum' }, n.sperrText), n.fehlt.length > 0 && [el('p', { className: 'gapped' }, 'Das fehlt noch:'), el('div', { className: 'parts' }, n.fehlt.map(x => btn([el('b', {}, x.block < 0 ? 'Betreff' : NAMES[n.bloecke[x.block].art]), el('span', {}, x.text)], () => { sheet.close(); choose(x.block); }, '')))]);
      const err = el('p', { className: 'err wide', role: 'alert' }), sum = el('p', { className: 'sum wide' }), ok = el('button', { className: 'btn' }), all = el('input', { type: 'checkbox', checked: !n.gruppen.length });
      // A group the draft was made for stays chosen, even while nobody is in it. Otherwise the draft would go to everybody.
      const ticks = [...new Set([...data.gruppen.map(g => g.name), ...n.gruppen])].map(g => [g, el('input', { type: 'checkbox', checked: n.gruppen.includes(g) })]);
      const tick = (i, label) => el('label', { className: 'tick' }, i, label), lang = el('select', {}, [['', 'Alle Sprachen'], ['de', 'Deutsch'], ['en', 'Englisch']].map(([v, t]) => el('option', { value: v }, t))); lang.value = n.sprache;
      const day = el('input', { type: 'date' }), time = el('input', { type: 'time', step: 900, value: '11:00' }), now = el('input', { type: 'radio', name: 'when', checked: true }), later = el('input', { type: 'radio', name: 'when' }), at = el('div', { className: 'f', hidden: true }, wrap('Tag', day), wrap('Zeit', time)); let count = 0, turn = 0;
      const label = () => { ok.textContent = later.checked ? 'Versand planen' : `Jetzt an ${people(count)} senden`; ok.disabled = !count || !data.bereit; at.hidden = !later.checked; };
      async function choose(e) {
        if (e?.target === all && all.checked) ticks.forEach(([, i]) => { i.checked = false; }); else if (ticks.some(([, i]) => i.checked)) all.checked = false; if (!ticks.some(([, i]) => i.checked)) all.checked = true;
        n.gruppen = ticks.filter(([, i]) => i.checked).map(([g]) => g); n.sprache = lang.value; if (e) changed(); const mine = ++turn;
        try { const r = await api('GET', `${NEWS}/anzahl?gruppen=${encodeURIComponent(n.gruppen.join('\n'))}&sprache=${n.sprache}`); if (mine !== turn) return; count = r.anzahl; sum.textContent = `${people(count)} ${count === 1 ? 'bekommt' : 'bekommen'} «${n.betreff}».`; label(); } catch (x) { err.textContent = x.message; }
      }
      all.onchange = lang.onchange = choose; ticks.forEach(([, i]) => { i.onchange = choose; }); now.onchange = later.onchange = label;
      show('Senden', el('form', { className: 'f', noValidate: true, onsubmit: async e => {
        e.preventDefault(); err.textContent = ''; ok.disabled = true;
        try {
          if (later.checked && !(day.value && time.value)) throw new Error('Bitte wählen Sie Tag und Zeit.');
          if (!await save()) throw new Error($('n-msg').textContent);
          const r = await post('senden', { id: n.id, rev: n.rev, ...(later.checked && { am: local(day.value, time.value) }) }); sheet.close(); toast(later.checked ? 'Der Versand ist geplant.' : 'Der Versand läuft.'); report(r.id);
        } catch (x) { problem(x, err); label(); }
      } }, el('fieldset', { className: 'wide' }, el('legend', {}, 'An wen?'), tick(all, `Alle Angemeldeten (${num(data.angemeldet)})`), ticks.map(([g, i]) => tick(i, `${g} (${num(data.gruppen.find(x => x.name === g)?.anzahl ?? 0)})`))), wrap('Sprache der Gäste', lang, 'wide'),
        el('fieldset', { className: 'wide' }, el('legend', {}, 'Wann?'), tick(now, 'Jetzt'), tick(later, 'Zu einem Zeitpunkt')), at, sum, !data.bereit && el('p', { className: 'wide' }, 'Der Versand ist noch nicht eingerichtet.'), err, el('div', { className: 'wide' }, ok, el('p', { className: 'hint' }, 'Was verschickt ist, kann man nicht zurückholen. Schicken Sie sich vorher am besten einen Test.'))));
      at.classList.add('wide'); label(); choose();
    }
    const view = el('div', { className: 'see' }), bar = el('div', { className: 'bar' }), size = (label, phone) => btn(label, () => { view.classList.toggle('phone', phone); [...bar.children].forEach((b, i) => b.setAttribute('aria-pressed', String(!!i === phone))); }, 'plain', { aria: { pressed: String(!phone) } });
    bar.append(size('Computer', false), size('Handy', true)); view.append(bar, inbox, frame);
    const work = el('div', { className: 'work' }, panel, view), leave = async () => { if (!dirty || await save()) list(); };
    page(el('div', { className: 'head edit' }, btn('Zurück', leave, 'plain'), el('h1', {}, nameOf(n) === 'Ohne Betreff' ? 'Neuer Newsletter' : nameOf(n)), state, btn('Test senden', test), btn('Prüfen und senden', go, 'btn')),
      el('div', { className: 'flip' }, btn('Inhalt', () => work.classList.remove('look')), btn('E-Mail ansehen', () => work.classList.add('look'))), work);
    app.classList.add('wide-app'); overview(); see();
  }
  // A time in Winterthur, whatever the clock of this device says.
  function local(day, time) {
    const guess = Date.parse(`${day}T${time}:00Z`), seen = new Date(guess).toLocaleString('sv-SE', { timeZone: 'Europe/Zurich' }).replace(' ', 'T');
    return new Date(2 * guess - Date.parse(seen + 'Z')).toISOString();
  }

  // ---- on its way, and the results
  async function report(id) {
    let n; try { n = await api('GET', `${NEWS}/eins?id=${id}`); if (!data) data = await api('GET', NEWS); } catch (e) { return alarm(e); }
    const box = el('div'), mine = page(top(nameOf(n), btn('Zurück', list, 'plain')), el('div', { className: 'result' }, thumb(n), box)), alive = () => mine === screen;
    const act = (what, b, words) => async () => { try { n = { ...n, ...await post(what, { id, ...b }) }; if (words) toast(words); draw(); run(); } catch (e) { alarm(e); } };
    function draw() {
      const all = n.verschickt + n.offen, seen = n.geoeffnet + n.automatisch, busy = n.status === 'sendet' || n.status === 'angehalten';
      const stat = (name, v, more, part) => el('div', {}, el('dt', {}, name), el('dd', {}, el('b', {}, v), el('i', { className: 'meter', aria: { hidden: 'true' } }, Object.assign(el('i'), { style: `width:${Math.round(Math.min(1, part || 0) * 100)}%` })), more));
      box.replaceChildren(...[
        n.status === 'geplant' && [el('p', { className: 'lead' }, `Geplant für ${when(n.geplant)}, an ${groupName(n)}.`), el('div', { className: 'btns' }, btn('Planung aufheben und ändern', async () => { try { edit(await post('zurueckholen', { id })); } catch (e) { alarm(e); } }))],
        busy && [el('p', { className: 'lead' }, `${num(n.verschickt)} von ${num(all)} verschickt${n.status === 'angehalten' ? '. Der Versand ist angehalten.' : '.'}`), el('progress', { max: all || 1, value: n.verschickt, aria: { label: 'Verschickt' } }), n.problem && el('p', { className: 'note' }, n.problem),
          el('div', { className: 'btns' }, n.status === 'sendet' ? btn('Anhalten', act('anhalten', {})) : btn('Weiter senden', act('anhalten', { an: false }), 'btn')), n.status === 'sendet' && el('p', { className: 'hint' }, 'Sie können diese Seite schliessen. Der Versand geht von 8 bis 20 Uhr von selbst weiter, ist diese Seite offen, auch ausserhalb.')],
        n.status === 'gesendet' && el('p', { className: 'lead' }, `Verschickt am ${when(n.gesendet)}, an ${groupName(n)}.`),
        n.verschickt > 0 && [el('dl', { className: 'nums' }, stat('Verschickt', num(n.verschickt), n.abgelehnt > 0 && `${num(n.abgelehnt)} ${n.abgelehnt === 1 ? 'Adresse' : 'Adressen'} ungültig`, 1), stat('Geöffnet', share(seen, n.verschickt), people(seen), seen / n.verschickt), stat('Geklickt', share(n.geklickt, n.verschickt), people(n.geklickt), n.geklickt / n.verschickt), stat('Abgemeldet', num(n.abgemeldet), '', n.abgemeldet / n.verschickt)),
          el('p', { className: 'hint' }, n.automatisch > 0 ? `Davon ${n.automatisch === 1 ? 'eine Öffnung' : num(n.automatisch) + ' Öffnungen'} über Apple Mail. Apple lädt E-Mails auch dann, wenn sie niemand liest. Sicher geöffnet haben ${people(n.geoeffnet)}. Klicks sind am zuverlässigsten.` : 'Die Öffnungen sind ein Richtwert, weil manche Postfächer keine Bilder laden. Klicks sind am zuverlässigsten.'),
          n.unklar > 0 && !n.laeuft && el('p', { className: 'hint' }, `Bei ${people(n.unklar)} brach die Verbindung ab. Es ist nicht sicher, ob die E-Mail ankam, deshalb schicken wir sie nicht noch einmal.`),
          n.links.length > 0 && el('section', { className: 'group' }, el('h2', {}, 'Angeklickte Links'), el('table', {}, el('tbody', {}, n.links.map(l => el('tr', {}, el('td', {}, l.url), el('td', {}, people(l.personen))))))), seen > 0 && el('div', { className: 'btns' }, btn('Wer hat geöffnet?', readers))],
        n.status !== 'entwurf' && el('p', { className: 'btns' }, btn('Als neuen Newsletter verwenden', () => { const { id: _, rev, ...copy } = n; edit({ ...copy, name: '', sperre: '' }); }, 'plain')),
      ].flat(9).filter(Boolean));
    }
    async function readers() {
      try { const { leser } = await api('GET', `${NEWS}/leser?id=${id}`); show('Wer hat geöffnet?', el('p', {}, 'Ohne Gäste, die sich inzwischen abgemeldet haben.'), leser.map(r => el('div', { className: 'req' }, el('b', {}, r.name || r.email), el('p', {}, [r.name && r.email, r.geklickt ? 'hat geklickt' : r.automatisch ? 'über Apple Mail, nicht sicher' : `am ${short(r.am)}`].filter(Boolean).join(', '))))); } catch (e) { alarm(e); }
    }
    // While this page is open it keeps the sending going; without it the timer of the server does.
    let running = false;
    async function run() {
      if (running) return; running = true;
      while (alive() && n.status === 'sendet') { try { const was = n.verschickt; n = { ...n, ...await post('weiter', { id }) }; alarm(); if (!alive()) break; draw(); if (n.status === 'sendet' && (n.laeuft || n.problem || n.verschickt === was)) await new Promise(r => setTimeout(r, n.problem ? 60000 : 5000)); } catch (e) { alarm(e); await new Promise(r => setTimeout(r, 15000)); } }
      running = false; if (n.status === 'gesendet') $('d-toast').classList.remove('show');
      // Opens and clicks come in for a while: look again now and then.
      for (let k = 0; k < 20 && alive() && n.status === 'gesendet'; k++) { await new Promise(r => setTimeout(r, window.newsApi ? 1500 : 30000)); if (alive() && !document.hidden) try { n = await api('GET', `${NEWS}/eins?id=${id}`); if (alive()) draw(); } catch { /* next time */ } }
    }
    draw(); run();
  }

  // ---- contacts
  async function contacts() {
    try { data = await api('GET', NEWS); } catch (e) { return alarm(e); }
    const find = el('input', { type: 'search', autocomplete: 'off' }), rows = el('tbody'), more = el('p', { className: 'hint' }); let timer, turn = 0;
    const load = async () => {
      const mine = ++turn; try {
        const { kontakte } = await api('GET', `${NEWS}/kontakte?q=${encodeURIComponent(find.value)}`); if (mine !== turn) return;
        rows.replaceChildren(...kontakte.map(p => el('tr', {}, el('td', {}, el('b', {}, p.name || p.email), p.name && el('div', {}, p.email)), el('td', {}, [...p.gruppen, p.sprache === 'en' && 'Englisch'].filter(Boolean).join(', ')), el('td', {}, sure('Abmelden', 'Wirklich?', async () => { await post('entfernen', { id: p.id }); toast(`${p.email} ist abgemeldet.`); contacts(); })))));
        more.textContent = !kontakte.length ? (find.value ? 'Niemand gefunden.' : 'Noch niemand ist angemeldet.') : kontakte.length === 100 ? 'Das sind die neuesten 100. Die anderen finden Sie über die Suche.' : '';
      } catch (e) { alarm(e); }
    };
    find.oninput = () => { clearTimeout(timer); timer = setTimeout(load, 250); };
    page(top('Kontakte', btn('Zurück', list, 'plain'), btn('Kontakte importieren', bring, 'btn')), el('p', { className: 'lead' }, [`${people(data.angemeldet)} angemeldet.`, ...data.gruppen.map(g => `${g.name}: ${num(g.anzahl)}.`)].join(' ')), el('div', { className: 'group' }, wrap('Name oder E-Mail suchen', find, 'lab'), el('table', {}, rows), more));
    load();
  }
  // From Excel or Numbers: a CSV file, or cells copied and pasted. The columns are found by their names, the address also without.
  function table(raw) {
    const text = raw.replace(/^\ufeff/, ''), line = text.split(/\r?\n/, 1)[0], cut = ['\t', ';', ','].map(c => [line.split(c).length, c]).sort((a, b) => b[0] - a[0])[0][1], rows = [[]]; let cell = '', quoted = false;
    for (let i = 0; i < text.length; i++) { const c = text[i]; if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += c; i++; } else if (c === '"') quoted = false; else cell += c; } else if (c === '"' && !cell) quoted = true; else if (c === cut || c === '\n') { rows.at(-1).push(cell.trim()); cell = ''; if (c === '\n') rows.push([]); } else if (c !== '\r') cell += c; }
    rows.at(-1).push(cell.trim());
    const isMail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v ?? ''), titled = !rows[0].some(isMail), names = titled ? rows.shift().map(x => x.toLowerCase().replace(/[^a-zäöü]/g, '')) : [], at = (...k) => names.findIndex(x => k.includes(x));
    const e = at('email', 'emailadresse', 'mail', 'emailaddress'), first = at('vorname', 'firstname'), last = at('nachname', 'lastname', 'familienname'), full = at('name', 'fullname');
    return rows.filter(r => r.some(Boolean)).map(r => ({ email: (e >= 0 ? r[e] : r.find(isMail)) ?? '', name: [r[first], r[last]].filter(Boolean).join(' ') || r[full] || '' }));
  }
  function bring() {
    const file = el('input', { type: 'file', accept: '.csv,.txt,text/csv' }), area = el('textarea', { rows: 6, placeholder: 'E-Mail\tVorname\tNachname' }), group = el('input', { maxLength: 40 }), yes = el('input', { type: 'checkbox' }), err = el('p', { className: 'err wide', role: 'alert' }), found = el('p', { className: 'sum wide', hidden: true }), ok = el('button', { className: 'btn', disabled: true }, 'Importieren'); let all = [];
    const read = raw => { all = raw.trim() ? table(raw).filter(r => r.email) : []; found.hidden = !raw.trim(); found.textContent = all.length ? `${num(all.length)} Adressen gefunden.` : 'Keine Adressen gefunden.'; ok.disabled = !all.length; };
    area.oninput = () => read(area.value); file.onchange = async () => { const f = file.files[0]; if (!f) return; let t = await f.text(); if (t.includes('\ufffd')) t = new TextDecoder('windows-1252').decode(await f.arrayBuffer()); area.value = ''; read(t); };
    show('Kontakte importieren', el('p', {}, 'Markieren Sie die Adressen in Excel, kopieren Sie sie und fügen Sie sie hier ein. Oder speichern Sie die Liste als CSV und wählen Sie die Datei.'), el('form', { className: 'f', onsubmit: async e => {
      e.preventDefault(); err.textContent = ''; ok.disabled = true; const sum = { neu: 0, bekannt: 0, abgemeldet: 0, ungueltig: 0 };
      try {
        for (let i = 0; i < all.length; i += 1000) { const r = await post('import', { gruppe: group.value, zugestimmt: yes.checked, kontakte: all.slice(i, i + 1000) }); for (const k in sum) sum[k] += r[k]; found.textContent = `${num(Math.min(i + 1000, all.length))} von ${num(all.length)} geladen.`; }
        await contacts(); show('Import fertig', el('p', { className: 'facts' }, `${num(sum.neu)} neue Kontakte`), sum.bekannt > 0 && el('p', {}, `${num(sum.bekannt)} waren schon da.`), sum.abgemeldet > 0 && el('p', {}, `${num(sum.abgemeldet)} haben sich früher abgemeldet und bleiben draussen.`), sum.ungueltig > 0 && el('p', {}, `${num(sum.ungueltig)} Adressen sind ungültig.`));
      } catch (x) { err.textContent = x.message; ok.disabled = false; }
    } }, wrap('Eingefügte Adressen', area, 'wide'), wrap('Oder CSV-Datei', file, 'wide'), found, wrap('Name der Gruppe', group, 'wide'), el('label', { className: 'tick wide' }, yes, 'Diese Gäste haben dem Newsletter zugestimmt.'), err, el('div', { className: 'wide' }, ok)));
  }

  $('staff-out')?.addEventListener('click', async () => { await send('POST', '/api/team/logout', {}).catch(() => {}); location.href = 'team.html'; });
  document.querySelector('.staff-nav [aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  list();
}
