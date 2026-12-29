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
  const page = (...kids) => { screen++; alarm(); app.replaceChildren(...kids.flat(9).filter(Boolean)); app.focus({ preventScroll: true }); scrollTo(0, 0); return screen; };
  const top = (title, ...kids) => el('div', { className: 'head' }, el('h1', {}, title), kids);
  const groupName = n => (n.gruppen.length ? n.gruppen.join(', ') : 'alle Angemeldeten') + (n.sprache ? `, nur ${n.sprache === 'en' ? 'Englisch' : 'Deutsch'}` : '');

  // ---- the list
  async function list() {
    try { data = await api('GET', NEWS); } catch (e) { return alarm(e); }
    const row = (n, facts, open) => btn([el('b', {}, n.betreff || 'Ohne Betreff'), el('span', {}, facts)], open, 'letter'), box = (title, all, draw) => all.length > 0 && el('section', { className: 'group' }, el('h2', {}, title), all.map(draw)), of = (...s) => data.briefe.filter(n => s.includes(n.status));
    page(top('Newsletter', btn('Kontakte', contacts), btn('Neuer Newsletter', templates, 'btn')), el('p', { className: 'lead' }, `${people(data.angemeldet)} ${data.angemeldet === 1 ? 'ist' : 'sind'} angemeldet.`),
      !data.bereit && el('p', { className: 'note' }, 'Der Versand ist noch nicht eingerichtet. Sie können schon schreiben und speichern, aber noch nichts verschicken.'),
      box('Unterwegs', of('sendet', 'angehalten'), n => row(n, `${n.status === 'angehalten' ? 'Angehalten: ' : ''}${num(n.verschickt)} von ${num(n.verschickt + n.offen)} verschickt`, () => report(n.id))),
      box('Geplant', of('geplant'), n => row(n, when(n.geplant), () => report(n.id))),
      box('Entwürfe', of('entwurf'), n => row(n, `Geändert am ${short(n.geaendert)}`, () => edit(n))),
      box('Verschickt', of('gesendet'), n => row(n, `${short(n.gesendet)}, ${people(n.verschickt)}, ${share(n.geoeffnet + n.automatisch, n.verschickt)} geöffnet, ${share(n.geklickt, n.verschickt)} geklickt`, () => report(n.id))),
      !data.briefe.length && el('p', { className: 'empty' }, 'Noch kein Newsletter. Mit «Neuer Newsletter» fangen Sie an.'));
  }

  // ---- starting points. They hold no invented words: empty parts must be filled in before sending.
  const EMPTY = { titel: () => ({ art: 'titel', text: '' }), text: () => ({ art: 'text', text: '' }), bild: () => ({ art: 'bild', foto: '', alt: '', link: '' }), knopf: (text = '', link = '') => ({ art: 'knopf', text, link }), linie: () => ({ art: 'linie' }) };
  const eventBlocks = e => [...(e.foto ? [{ art: 'bild', foto: e.foto, alt: e.titel, link: e.link }] : []), { art: 'titel', text: e.titel }, { art: 'text', text: [e.wann, e.text].filter(Boolean).join('\n\n') }, EMPTY.knopf('Zum Event', e.link)];
  function templates() {
    const site = data.website, start = (bloecke, betreff = '') => { sheet.close(); edit({ betreff, vorschau: '', gruss: true, gruppen: [], sprache: '', bloecke }); }, one = (name, what, make) => btn([el('b', {}, name), what], make, '');
    show('Neuer Newsletter', el('p', {}, 'Womit möchten Sie anfangen? Sie können danach alles ändern.'), el('div', { className: 'tpl' },
      one('Neuigkeit', 'Bild, Titel, Text und Knopf zur Website', () => start([EMPTY.bild(), EMPTY.titel(), EMPTY.text(), EMPTY.knopf('Zur Website', site)])),
      one('Neue Gerichte', 'Titel und Text, dann zwei Gerichte mit Bild', () => start([EMPTY.titel(), EMPTY.text(), EMPTY.bild(), EMPTY.titel(), EMPTY.text(), EMPTY.linie(), EMPTY.bild(), EMPTY.titel(), EMPTY.text(), EMPTY.knopf('Tisch reservieren', site + 'reservieren.html')])),
      data.events.map(e => one(`Event: ${e.titel}`, `${e.wann}, mit den Angaben von der Website`, () => start(eventBlocks(e), e.titel))),
      one('Leer', 'Nur ein Text', () => start([EMPTY.text()]))));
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
  function edit(n) {
    n = structuredClone(n); let dirty = false, saving, timer, seen, seeTimer, seeing = 0;
    const state = el('p', { role: 'status' }), frame = el('iframe', { title: 'Vorschau der E-Mail' }), blocks = el('div', { className: 'fields' }); frame.setAttribute('sandbox', 'allow-same-origin');
    async function look() {
      const mine = ++seeing; try {
        let { html } = await post('ansicht', n); if (mine !== seeing) return; if (window.newsPhoto) html = html.replace(/\.\/api\/foto\?id=([0-9a-f-]+)/g, (_, id) => src(id)).replace('./mail-logo.png', window.newsLogo);
        if (html === seen) return; seen = html; let y = 0; try { y = frame.contentWindow.scrollY; } catch { /* not readable here */ }
        frame.onload = () => { try { frame.contentWindow.scrollTo(0, y); frame.contentDocument.addEventListener('click', e => { e.preventDefault(); const b = e.target.closest('[data-b]'); if (b) { const f = blocks.children[Number(b.dataset.b)]; f?.scrollIntoView({ block: 'center', behavior: 'smooth' }); f?.querySelector('textarea,input')?.focus({ preventScroll: true }); } }); } catch { /* the preview still shows */ } };
        frame.srcdoc = html;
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
    const changed = () => { dirty = true; state.textContent = ''; clearTimeout(timer); timer = setTimeout(save, 900); clearTimeout(seeTimer); seeTimer = setTimeout(look, 250); };
    const field = (o, k, label, props = {}, tag = 'input') => { const i = el(tag, { value: o[k], ...props }); i.oninput = () => { o[k] = i.value; i.closest('.block')?.classList.remove('bad-one'); changed(); }; return wrap(label, i); };
    const NAMES = { titel: 'Titel', text: 'Text', bild: 'Bild', knopf: 'Knopf', linie: 'Trennlinie' };
    const inside = b => ({
      titel: () => [field(b, 'text', 'Titel', { maxLength: 200 })], text: () => [field(b, 'text', 'Text', { maxLength: 8000, rows: 6 }, 'textarea')], linie: () => [],
      knopf: () => [field(b, 'text', 'Text auf dem Knopf', { maxLength: 60 }), field(b, 'link', 'Link', { maxLength: 500, inputMode: 'url' })],
      bild: () => {
        const file = el('input', { type: 'file', accept: 'image/*', onchange: async () => { const f = file.files[0]; if (!f) return; label.textContent = 'Wird geladen.'; try { b.foto = await photo(f); alarm(); changed(); } catch (e) { alarm(e); } draw(); } }), label = el('span', {}, b.foto ? 'Anderes Foto wählen' : 'Foto wählen');
        return [b.foto && el('img', { src: src(b.foto), alt: '' }), el('div', {}, el('span', { className: 'btn line file' }, label, file)), b.foto && field(b, 'alt', 'Was ist auf dem Bild? (für Gäste, die keine Bilder sehen)', { maxLength: 200 }), b.foto && field(b, 'link', 'Link (freiwillig)', { maxLength: 500, inputMode: 'url' })];
      },
    }[b.art]());
    function draw(focus) {
      const all = n.bloecke, move = (i, to) => { all.splice(to, 0, ...all.splice(i, 1)); draw(to); changed(); };
      blocks.replaceChildren(...all.map((b, i) => el('section', { className: 'block' }, el('header', {}, el('b', {}, NAMES[b.art]), btn('↑', () => move(i, i - 1), '', { disabled: !i, aria: { label: `${NAMES[b.art]} nach oben` } }), btn('↓', () => move(i, i + 1), '', { disabled: i === all.length - 1, aria: { label: `${NAMES[b.art]} nach unten` } }), btn('×', () => { all.splice(i, 1); draw(Math.min(i, all.length - 1)); changed(); }, '', { aria: { label: `${NAMES[b.art]} entfernen` } })), inside(b))));
      if (focus >= 0) blocks.children[focus]?.querySelector('textarea,input,button:not(:disabled)')?.focus({ preventScroll: false });
    }
    const add = (label, make) => btn(label, () => { n.bloecke.push(...make()); draw(n.bloecke.length - 1); changed(); });
    const hello = el('input', { type: 'checkbox', checked: n.gruss, onchange: () => { n.gruss = hello.checked; changed(); } });
    // Before testing and sending: saved, and nothing left empty. The server says what is missing.
    const problem = (e, err) => { if (e.block >= 0) { sheet.close(); const b = blocks.children[e.block]; b?.classList.add('bad-one'); b?.scrollIntoView({ block: 'center' }); alarm(e); } else err.textContent = e.message; };
    function test() {
      let known = ''; try { known = localStorage.getItem('news-test') ?? ''; } catch { /* private mode */ }
      const to = el('input', { value: known, inputMode: 'email', autocomplete: 'off' }), err = el('p', { className: 'err', role: 'alert' }), ok = el('button', { className: 'btn' }, 'Test senden');
      show('Test senden', el('p', {}, 'So sehen Sie die E-Mail in Ihrem eigenen Postfach. Gäste bekommen nichts.'), el('form', { className: 'f', onsubmit: async e => {
        e.preventDefault(); err.textContent = ''; ok.disabled = true; try { const r = await post('test', { ...n, an: to.value }); try { localStorage.setItem('news-test', to.value); } catch { /* private mode */ } sheet.close(); toast(r.anzahl === 1 ? 'Der Test ist unterwegs.' : `${r.anzahl} Tests sind unterwegs.`); } catch (x) { problem(x, err); } ok.disabled = false;
      } }, wrap('An (bis fünf Adressen)', to, 'wide'), err, el('div', { className: 'wide' }, ok))); to.focus();
    }
    async function go() {
      if (!n.id) dirty = true;
      if (!await save()) return;
      const err = el('p', { className: 'err wide', role: 'alert' }), sum = el('p', { className: 'sum wide' }), ok = el('button', { className: 'btn' }), all = el('input', { type: 'checkbox', checked: !n.gruppen.length }), ticks = data.gruppen.map(g => [g.name, el('input', { type: 'checkbox', checked: n.gruppen.includes(g.name) })]);
      const tick = (i, label) => el('label', { className: 'tick' }, i, label), lang = el('select', {}, [['', 'Alle Sprachen'], ['de', 'Deutsch'], ['en', 'Englisch']].map(([v, t]) => el('option', { value: v }, t))); lang.value = n.sprache;
      const day = el('input', { type: 'date' }), time = el('input', { type: 'time', step: 900, value: '11:00' }), now = el('input', { type: 'radio', name: 'when', checked: true }), later = el('input', { type: 'radio', name: 'when' }), at = el('div', { className: 'f', hidden: true }, wrap('Tag', day), wrap('Zeit', time)); let count = 0, turn = 0;
      const label = () => { ok.textContent = later.checked ? 'Versand planen' : `Jetzt an ${people(count)} senden`; ok.disabled = !count || !data.bereit; at.hidden = !later.checked; };
      async function choose(e) {
        if (e?.target === all && all.checked) ticks.forEach(([, i]) => { i.checked = false; }); else if (ticks.some(([, i]) => i.checked)) all.checked = false; if (!ticks.some(([, i]) => i.checked)) all.checked = true;
        n.gruppen = ticks.filter(([, i]) => i.checked).map(([g]) => g); n.sprache = lang.value; if (e) changed(); const mine = ++turn;
        try { const r = await api('GET', `${NEWS}/anzahl?gruppen=${encodeURIComponent(n.gruppen.join('\n'))}&sprache=${n.sprache}`); if (mine !== turn) return; count = r.anzahl; sum.textContent = `${people(count)} ${count === 1 ? 'bekommt' : 'bekommen'} «${n.betreff || 'Ohne Betreff'}».`; label(); } catch (x) { err.textContent = x.message; }
      }
      all.onchange = lang.onchange = choose; ticks.forEach(([, i]) => { i.onchange = choose; }); now.onchange = later.onchange = label;
      show('Senden', el('form', { className: 'f', noValidate: true, onsubmit: async e => {
        e.preventDefault(); err.textContent = ''; ok.disabled = true;
        try {
          if (later.checked && !(day.value && time.value)) throw new Error('Bitte wählen Sie Tag und Zeit.');
          if (!await save()) throw new Error($('n-msg').textContent);
          const r = await post('senden', { id: n.id, rev: n.rev, ...(later.checked && { am: local(day.value, time.value) }) }); sheet.close(); toast(later.checked ? 'Der Versand ist geplant.' : 'Der Versand läuft.'); report(r.id);
        } catch (x) { problem(x, err); label(); }
      } }, el('fieldset', { className: 'wide' }, el('legend', {}, 'An wen?'), tick(all, `Alle Angemeldeten (${num(data.angemeldet)})`), ticks.map(([g, i]) => tick(i, `${g} (${num(data.gruppen.find(x => x.name === g).anzahl)})`))), wrap('Sprache der Gäste', lang, 'wide'),
        el('fieldset', { className: 'wide' }, el('legend', {}, 'Wann?'), tick(now, 'Jetzt'), tick(later, 'Zu einem Zeitpunkt')), at, sum, !data.bereit && el('p', { className: 'wide' }, 'Der Versand ist noch nicht eingerichtet.'), err, el('div', { className: 'wide' }, ok, el('p', { className: 'hint' }, 'Was verschickt ist, kann man nicht zurückholen. Schicken Sie sich vorher am besten einen Test.'))));
      at.classList.add('wide'); label(); choose();
    }
    const see = el('div', { className: 'see' }), size = (label, phone) => btn(label, () => { see.classList.toggle('phone', phone); [...see.querySelectorAll('.bar button')].forEach((b, i) => b.setAttribute('aria-pressed', String(!!i === phone))); }, 'plain', { aria: { pressed: String(!phone) } });
    see.append(el('div', { className: 'bar' }, size('Computer', false), size('Handy', true)), frame);
    const leave = async () => { if (!dirty || await save()) list(); };
    page(el('div', { className: 'head' }, btn('Zurück', leave, 'plain'), el('h1', {}, 'Newsletter schreiben'), state, btn('Test senden', test), btn('Senden', go, 'btn')),
      el('div', { className: 'work' }, el('div', { className: 'fields' }, field(n, 'betreff', 'Betreff', { maxLength: 150 }), field(n, 'vorschau', 'Vorschautext (steht im Postfach neben dem Betreff, freiwillig)', { maxLength: 150 }), el('label', { className: 'tick' }, hello, 'Mit Begrüssung, wenn möglich mit Namen'), blocks,
        el('p', { className: 'lab' }, 'Hinzufügen'), el('div', { className: 'adds' }, add('Text', () => [EMPTY.text()]), add('Titel', () => [EMPTY.titel()]), add('Bild', () => [EMPTY.bild()]), add('Knopf', () => [EMPTY.knopf()]), add('Trennlinie', () => [EMPTY.linie()]), data.events.map(e => add(`Event: ${e.titel}`, () => eventBlocks(e)))),
        n.id && el('p', {}, sure('Entwurf löschen', 'Wirklich löschen?', async () => { dirty = false; clearTimeout(timer); await saving; await post('loeschen', { id: n.id }); list(); }))), see));
    draw(); look();
  }
  // A time in Winterthur, whatever the clock of this device says.
  function local(day, time) {
    const guess = Date.parse(`${day}T${time}:00Z`), seen = new Date(guess).toLocaleString('sv-SE', { timeZone: 'Europe/Zurich' }).replace(' ', 'T');
    return new Date(2 * guess - Date.parse(seen + 'Z')).toISOString();
  }

  // ---- on its way, and the results
  async function report(id) {
    let n; try { n = await api('GET', `${NEWS}/eins?id=${id}`); if (!data) data = await api('GET', NEWS); } catch (e) { return alarm(e); }
    const box = el('div'), mine = page(top(n.betreff, btn('Zurück', list, 'plain')), box), alive = () => mine === screen;
    const act = (what, b, words) => async () => { try { n = { ...n, ...await post(what, { id, ...b }) }; if (words) toast(words); draw(); run(); } catch (e) { alarm(e); } };
    function draw() {
      const all = n.verschickt + n.offen, seen = n.geoeffnet + n.automatisch, busy = n.status === 'sendet' || n.status === 'angehalten';
      const stat = (name, v, more) => el('div', {}, el('dt', {}, name), el('dd', {}, el('b', {}, v), more));
      box.replaceChildren(...[
        n.status === 'geplant' && [el('p', { className: 'lead' }, `Geplant für ${when(n.geplant)}, an ${groupName(n)}.`), el('div', { className: 'btns' }, btn('Planung aufheben und ändern', async () => { try { edit(await post('zurueckholen', { id })); } catch (e) { alarm(e); } }))],
        busy && [el('p', { className: 'lead' }, `${num(n.verschickt)} von ${num(all)} verschickt${n.status === 'angehalten' ? '. Der Versand ist angehalten.' : '.'}`), el('progress', { max: all || 1, value: n.verschickt, aria: { label: 'Verschickt' } }), n.problem && el('p', { className: 'note' }, n.problem),
          el('div', { className: 'btns' }, n.status === 'sendet' ? btn('Anhalten', act('anhalten', {})) : btn('Weiter senden', act('anhalten', { an: false }), 'btn')), n.status === 'sendet' && el('p', { className: 'hint' }, 'Sie können diese Seite schliessen. Der Versand geht von 8 bis 20 Uhr von selbst weiter, ist diese Seite offen, auch ausserhalb.')],
        n.status === 'gesendet' && el('p', { className: 'lead' }, `Verschickt am ${when(n.gesendet)}, an ${groupName(n)}.`),
        n.verschickt > 0 && [el('dl', { className: 'nums' }, stat('Verschickt', num(n.verschickt), n.abgelehnt > 0 && `${num(n.abgelehnt)} ${n.abgelehnt === 1 ? 'Adresse' : 'Adressen'} ungültig`), stat('Geöffnet', share(seen, n.verschickt), people(seen)), stat('Geklickt', share(n.geklickt, n.verschickt), people(n.geklickt)), stat('Abgemeldet', num(n.abgemeldet))),
          el('p', { className: 'hint' }, n.automatisch > 0 ? `Davon ${n.automatisch === 1 ? 'eine Öffnung' : num(n.automatisch) + ' Öffnungen'} über Apple Mail. Apple lädt E-Mails auch dann, wenn sie niemand liest. Sicher geöffnet haben ${people(n.geoeffnet)}. Klicks sind am zuverlässigsten.` : 'Die Öffnungen sind ein Richtwert, weil manche Postfächer keine Bilder laden. Klicks sind am zuverlässigsten.'),
          n.unklar > 0 && !n.laeuft && el('p', { className: 'hint' }, `Bei ${people(n.unklar)} brach die Verbindung ab. Es ist nicht sicher, ob die E-Mail ankam, deshalb schicken wir sie nicht noch einmal.`),
          n.links.length > 0 && el('section', { className: 'group' }, el('h2', {}, 'Angeklickte Links'), el('table', {}, el('tbody', {}, n.links.map(l => el('tr', {}, el('td', {}, l.url), el('td', {}, people(l.personen))))))), seen > 0 && el('div', { className: 'btns' }, btn('Wer hat geöffnet?', readers))],
        n.status !== 'entwurf' && el('p', { className: 'btns' }, btn('Als neuen Newsletter verwenden', () => { const { id: _, rev, ...copy } = n; edit(copy); }, 'plain')),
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
