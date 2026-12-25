// "Website bearbeiten": the team presses something on the real page and changes it there.
// Everything goes into a draft first. Guests see it after "Veröffentlichen".
{
  const box = document.getElementById('editor'), kit = window.hyakaiKit;
  const { api, preview } = window.hyakai, el = (tag, props, ...kids) => window.hyakai.el(tag, props, ...kids.flat(9).filter(k => k != null && k !== false)), { base, PARTS, TEXTS, WORDS, GROUPS, RULES, COMPANY } = kit;
  const PAGES = [['home', 'Startseite'], ['thai-viet', 'og'], ['tapas-streetfood', 'eg'], ['mittagsbuffet', 'Mittagsbuffet'], ['gruppen', 'Gruppen'], ['reservieren', 'Reservieren'], ['kontakt', 'Kontakt'], ['impressum', 'Impressum'], ['datenschutz', 'Datenschutz'], ['reservation', 'Bestätigung und E-Mails'], ['404', 'Seite nicht gefunden']];
  const NAMES = { og: 'Karte oben', eg: 'Karte unten', buffet: 'Buffet', events: 'Events', hours: 'Öffnungszeiten', rules: 'Tische und Reservationen', partners: 'Partner', texts: 'Texte und Kontakt', words: 'Knöpfe und Beschriftungen', photos: 'Fotos', legal: 'Firma und Datenschutz', google: 'Google-Texte' };
  const WEEK = [['mo', 'Montag'], ['di', 'Dienstag'], ['mi', 'Mittwoch'], ['do', 'Donnerstag'], ['fr', 'Freitag'], ['sa', 'Samstag'], ['so', 'Sonntag']];
  const first = kit.firstContent(base.c, base.b), photo = id => window.hyakaiPhoto ? window.hyakaiPhoto(id) : '/api/foto?id=' + id;
  let data, stand = {}, own = [], versions = [], undo = [], dirty = new Set(), problem = '', saving = null, timer;
  let page = 'home', lang = 'de', device = matchMedia('(max-width:820px)').matches ? 'phone' : 'wide', open = '', leads = '', ui, ready = false, fresh = null;

  // ---- drawing
  const clone = v => structuredClone(v), btn = (text, onclick, className = '', more) => el('button', { type: 'button', textContent: text, onclick, className, ...more });
  const live = () => kit.liveContent(first, Object.fromEntries(own.map(k => [k, data[k]])), base.b);
  const site = () => kit.site({ c: base.c, d: live(), logo: base.logo, lang, edit: true, siteUrl: base.c.siteUrl, photo });
  const send = m => ui.frame.contentWindow?.postMessage({ hyakai: 'editor', ...m }, '*');
  function load() { ready = false; ui.frame.srcdoc = site().full(page); }
  let waiting;
  function redraw() { // at most once per frame, however fast someone types
    if (waiting) return; waiting = requestAnimationFrame(() => {
      waiting = 0; if (!ready) return;
      const body = new DOMParser().parseFromString(site().full(page), 'text/html').body; body.querySelectorAll('script').forEach(s => s.remove());
      send({ html: body.innerHTML });
    });
  }
  function fit() {
    if (!ui) return; const { clientWidth: w, clientHeight: h } = ui.view, wide = device === 'wide' ? Math.max(1280, w) : Math.min(390, w), k = Math.min(1, w / wide);
    Object.assign(ui.frame.style, { width: wide + 'px', height: h / k + 'px', transform: `scale(${k}) translateX(-50%)` });
  }
  function state() {
    const n = Object.keys(stand).length + [...dirty].filter(k => !stand[k]).length;
    ui.state.className = problem ? 'bad' : '';
    ui.state.textContent = problem || (dirty.size ? 'Wird gespeichert …' : n ? 'Entwurf gespeichert, noch nicht veröffentlicht' : 'Alles ist veröffentlicht. Drücken Sie auf das, was Sie ändern möchten.');
    ui.go.disabled = !n; ui.undo.disabled = !undo.length;
  }
  function goTo(id) {
    if (!PAGES.some(p => p[0] === id)) return; page = id; ui.page.value = id; load();
  }

  // ---- changing and saving
  // Every change passes here. key: changes with the same key in a row are one step for "Rückgängig".
  function change(part, key, fn) {
    if (undo.at(-1)?.key !== key || !key) { undo.push({ part, key, was: clone(data[part]), own: own.includes(part) }); undo.splice(0, undo.length - 60); }
    fn(data[part]); if (!own.includes(part)) own.push(part);
    touched(part);
  }
  function touched(part) {
    dirty.add(part); check(); state(); redraw(); clearTimeout(timer); timer = setTimeout(save, 700);
  }
  // The same checks as on the server, so mistakes show up at once.
  function check() {
    problem = ''; for (const k of dirty) { const r = PARTS[k](data[k]); if (typeof r === 'string') { problem = r; break; } }
    const p = ui.side.querySelector('.ed-bad'); if (p) { p.textContent = problem; p.hidden = !problem; }
  }
  function save() { return saving ??= run().finally(() => { saving = null; }); }
  async function run() {
    clearTimeout(timer);
    for (let k; (k = [...dirty].find(x => typeof PARTS[x](data[x]) !== 'string'));) {
      const sent = JSON.stringify(data[k]);
      try {
        const { version } = await api('POST', '/api/team/entwurf', { teil: k, version: stand[k] ?? 0, inhalt: data[k] });
        if (version) stand[k] = version; else delete stand[k];
        if (JSON.stringify(data[k]) === sent) dirty.delete(k);
      } catch (e) { check(); problem = e.message; state(); if (e.code === 'version') conflict(); if (e.code === 'anmelden') login(); return false; }
    }
    check(); state(); return !dirty.size;
  }
  function take(d) { data = d.inhalt; own = d.eigen; stand = d.stand; versions = d.versionen; dirty.clear(); problem = ''; }
  function conflict() {
    panel('Jemand anderes arbeitet auch hier', el('p', { textContent: 'Dieser Teil wurde inzwischen auf einem anderen Gerät geändert. Laden Sie den neuen Stand. Ihre letzte Änderung an diesem Teil geht dabei verloren.' }), btn('Neuen Stand laden', async () => { await start(); show(''); }, 'go ed-wide'));
  }
  function login() {
    panel('Bitte neu anmelden', el('p', { textContent: 'Ihre Anmeldung ist abgelaufen. Melden Sie sich in einem neuen Fenster an und drücken Sie dann hier.' }), el('a', { href: box.dataset.team, target: '_blank', textContent: 'Anmeldung öffnen' }), btn('Ich bin angemeldet', async () => { show(''); if (await save()) state(); }, 'go ed-wide'));
  }

  // ---- the panel beside the page
  function panel(title, ...kids) {
    ui.side.hidden = false; ui.side.scrollTop = 0;
    const to = PAGES.find(p => p[0] === leads);
    ui.side.replaceChildren(el('div', { className: 'ed-head' }, el('h2', { textContent: title, tabIndex: -1 }), btn('Schliessen', () => show(''))), el('p', { className: 'ed-bad', hidden: true, role: 'alert' }), ...(to && to[0] !== page ? [btn(`Seite «${data.texts[to[1] + 'Name'] ?? to[1]}» öffnen`, () => { goTo(to[0]); show(''); }, 'ed-wide')] : []), ...kids.flat(9).filter(Boolean));
    fit(); check(); const f = ui.side.querySelector('input:not([type=file]):not([type=checkbox]),textarea');
    if (f && !matchMedia('(pointer:coarse)').matches) f.focus(); else ui.side.querySelector('h2').focus();
  }
  // A new entry that was left empty disappears again.
  function tidy() {
    if (!fresh) return; const { list, item, part } = fresh; fresh = null;
    if (Object.entries(item).some(([k, v]) => typeof v === 'string' && v && !['date', 'day'].includes(k)) || !list.includes(item)) return;
    list.splice(list.indexOf(item), 1); undo.pop(); touched(part);
  }
  function show(path, scroll, to = '') {
    leads = to; // the page a pressed link would open
    if (path !== open) { tidy(); if (undo.length) undo.at(-1).key = null; }
    open = path; const p = path.split('.');
    if (!path) { ui.side.hidden = true; ui.side.replaceChildren(); fit(); }
    else (PANELS[p[0]] ?? PANELS.menu)(p);
    send({ select: open, show: scroll });
  }
  // One input. o: the object, k: its field.
  function field(part, o, k, label, { max, long, type = 'text', hint, empty, emptyEn,  min, step, options } = {}) {
    const n = options ? el('select', {}, ...options.map(([value, text]) => el('option', { value, textContent: text }))) : el(long ? 'textarea' : 'input', { ...(long ? { rows: long } : { type }) });
    if (max && type === 'text') n.maxLength = max; if (type === 'number') Object.assign(n, { min, max, step, inputMode: 'numeric' }); if (type === 'price') { n.type = 'text'; n.inputMode = 'decimal'; }
    n.value = o[k] ?? ''; if (empty) n.placeholder = empty;
    n.oninput = () => { change(part, `${open}/${k}/${label}`, () => { o[k] = type === 'number' && n.value !== '' ? Number(n.value) : n.value; }); };
    return el('label', { className: 'ed-f' }, label, n, hint ? el('small', { textContent: hint }) : null);
  }
  const both = (part, o, k, label, f = {}) => [field(part, o, k, label, f), field(part, o, k + 'En', label + ' auf Englisch', { ...f, hint: '', empty: f.emptyEn ?? 'Leer: wie Deutsch' })];
  const note = text => el('p', { textContent: text });
  const step = (part, fn, next) => { change(part, '', fn); show(next === undefined ? open : next, true); };
  // Move and delete, for entries in a list. to(n) is the path of the entry at place n.
  const tools = (part, list, n, what, to, up) => el('div', { className: 'ed-tools' },
    btn('Nach oben', () => step(part, () => list.splice(n - 1, 0, ...list.splice(n, 1)), to(n - 1)), '', { disabled: !n }),
    btn('Nach unten', () => step(part, () => list.splice(n + 1, 0, ...list.splice(n, 1)), to(n + 1)), '', { disabled: n >= list.length - 1 }),
    btn(`${what} löschen`, () => { step(part, () => list.splice(n, 1), up); toast(`${what} gelöscht. Mit «Rückgängig» kommt der Eintrag zurück.`); }, 'del'));
  const add = (part, list, item, path) => { change(part, '', () => list.push(item)); fresh = { part, list, item }; const f = fresh; fresh = null; show(path, true); fresh = f; };
  const back = (text, path) => btn(text, () => show(path), 'ed-wide');
  const toast = text => { ui.state.textContent = text; };
  const items = rows => el('ul', { className: 'ed-list' }, ...rows.map(([title, sub, act, extra]) => { const b = btn('', act); b.append(title, ...(sub ? [el('small', { textContent: sub })] : [])); return el('li', {}, b, extra); }));
  const PAGE_OF = { og: 'thai-viet', eg: 'tapas-streetfood', buffet: 'mittagsbuffet', events: 'home', partners: 'home', hours: 'kontakt', rules: 'reservieren' };
  // The page on which a text can be seen, to go there from a list.
  const TEXT_ON = { ogName: 'thai-viet', egName: 'tapas-streetfood', phone: 'kontakt', email: 'kontakt', instagram: 'kontakt', facebook: 'kontakt', contactText: 'kontakt', ogAbout: 'thai-viet', egAbout: 'tapas-streetfood', origin: 'thai-viet', allergens: 'thai-viet', buffetTitle: 'mittagsbuffet', buffetText: 'mittagsbuffet', buffetDays: 'mittagsbuffet', buffetHours: 'mittagsbuffet', buffetPrice: 'mittagsbuffet', buffetReserve: 'mittagsbuffet', groupsTitle: 'gruppen', groupsText: 'gruppen', reserveNote: 'reservieren', mailNote: 'reservation', ogWhere: 'thai-viet', egWhere: 'tapas-streetfood', ogShort: 'thai-viet', egShort: 'thai-viet', ogAlt: 'thai-viet', egAlt: 'tapas-streetfood', brand: 'kontakt', place: 'kontakt', street: 'kontakt', city: 'kontakt' };
  // The fixed words that belong to a part, below its panel.
  const related = group => [el('h3', { textContent: 'Beschriftungen in diesem Bereich' }), items(Object.entries(WORDS).filter(([, w]) => w.group === group).map(([k]) => [data.words[k] || WORDS[k].de, '', () => jump('words.' + k)]))];
  const pageFor = path => { const [a, b] = path.split('.'); return a === 'texts' ? TEXT_ON[b] ?? 'home' : a === 'words' ? WORDS[b]?.page : a === 'photos' ? PAGE_OF[b] ?? 'home' : a === 'legal' ? (b === 'company' ? 'impressum' : 'datenschutz') : PAGE_OF[a]; };
  const jump = path => { const to = pageFor(path); if (to && to !== page) goTo(to); show(path, true); };

  const plainText = v => v.replace(/\n+/g, ' ');
  const PANELS = {
    // Buttons, labels, messages and e-mails. Without a key: all texts, with a search.
    words([, k]) {
      if (!k) {
        const all = [...Object.keys(TEXTS).map(t => ({ path: 'texts.' + t, group: 'Texte und Kontakt', name: TEXTS[t].name, de: data.texts[t] ?? '', en: data.texts[t + 'En'] ?? '' })), ...Object.entries(WORDS).map(([key, w]) => ({ path: 'words.' + key, group: GROUPS[w.group][0], name: w.name ?? '', de: data.words[key] || w.de, en: data.words[key + 'En'] || w.en }))];
        const list = el('div'), draw = q => { const hit = all.filter(x => !q || `${x.name} ${x.de} ${x.en}`.toLowerCase().includes(q.toLowerCase())), groups = [...new Set(hit.map(x => x.group))];
          list.replaceChildren(...(hit.length ? groups.flatMap(g => [el('h3', { textContent: g }), items(hit.filter(x => x.group === g).map(x => [plainText(x.de) || 'Leer', x.name || (x.en !== x.de ? plainText(x.en) : ''), () => jump(x.path)]))]) : [note('Kein Text gefunden.')])); };
        draw('');
        return panel('Alle Texte', el('label', { className: 'ed-f' }, 'Text suchen', el('input', { type: 'search', placeholder: 'Zum Beispiel Reservieren', oninput: e => draw(e.target.value.trim()) })), list);
      }
      const w = WORDS[k], o = data.words;
      panel(w.name ?? plainText(o[k] || w.de).slice(0, 60), w.note ? note(w.note) : null, both('words', o, k, 'Text', { max: w.long ? 3000 : 400, long: w.long ?? (w.de.length > 50 ? 4 : 0), empty: w.de, emptyEn: w.en, hint: w.holes.length ? `${w.holes.map(h => `{${h}}`).join(', ')} füllt die Website selbst aus.` : 'Gilt überall, wo diese Beschriftung steht.' }),
        /personen|stunden/.test(w.holes.join()) ? btn('Zahl ändern: Tische und Reservationen', () => jump('rules'), 'ed-wide') : null, btn('Ursprünglichen Text zurückholen', () => step('words', () => { o[k] = w.de; o[k + 'En'] = w.en; }), 'ed-wide'), back('Alle Texte', 'words'));
    },
    texts([, k]) { const f = TEXTS[k], t = data.texts, o = { max: f.max, long: f.long ? 5 : 0, hint: f.hint, empty: f.quiet ? 'Leer: wird nicht gezeigt' : f.need ? '' : 'Leer: folgt' }; panel(f.name, f.en ? both('texts', t, k, 'Text', o) : field('texts', t, k, 'Text', o)); },
    // Menus: og, eg, buffet · og.0 a section · og.0.2 a dish · og.0.+ a new one
    menu([part, s, i]) {
      const menu = data[part], name = part === 'buffet' ? 'Buffet' : `Karte ${data.texts[part + 'Name']}`;
      if (s === '+') return add(part, menu, { title: '', titleEn: '', items: [] }, `${part}.${menu.length}`);
      if (s === undefined) return panel(name, items(menu.map((x, n) => [x.title || 'Ohne Titel', `${x.items.length} ${x.items.length === 1 ? 'Gericht' : 'Gerichte'}`, () => show(`${part}.${n}`, true)])), btn('Abschnitt hinzufügen', () => show(part + '.+'), 'ed-wide'), related(part === 'buffet' ? 'buffet' : 'menu'));
      const sec = menu[s]; if (!sec) return show('');
      if (i === '+') return add(part, sec.items, { name: '', nameEn: '', price: null, text: '', textEn: '', info: '', infoEn: '' }, `${part}.${s}.${sec.items.length}`);
      if (i === undefined) {
        const paste = { v: '' }, area = el('textarea', { rows: 5, placeholder: 'Name; Preis; Beschreibung', oninput: e => { paste.v = e.target.value; } });
        return panel(`Abschnitt «${sec.title || 'neu'}»`, both(part, sec, 'title', 'Titel', { max: 80 }), items(sec.items.map((x, n) => [x.name || 'Ohne Namen', [x.price && 'CHF ' + x.price, x.text].filter(Boolean).join(', '), () => show(`${part}.${s}.${n}`, true)])),
          btn('Gericht hinzufügen', () => show(`${part}.${s}.+`), 'go ed-wide'),
          el('h3', { textContent: 'Mehrere Gerichte einfügen' }), note(part === 'buffet' ? 'Ein Gericht pro Zeile: Name; Beschreibung' : 'Ein Gericht pro Zeile: Name; Preis; Beschreibung'), el('label', { className: 'ed-f' }, 'Liste', area),
          btn('Einfügen', () => {
            const fresh = paste.v.split('\n').map(l => l.split(/[;\t]/).map(x => x.trim())).filter(l => l[0]).map(([name, a = '', ...rest]) => part === 'buffet' ? { name, price: null, text: [a, ...rest].filter(Boolean).join('; ') } : { name, price: a.replace(/^(CHF|Fr\.?)\s*/i, '').replace(/\.?[-–]+$/, '') || null, text: rest.join('; ') });
            const wrong = fresh.length ? PARTS[part]([{ title: 'x', items: fresh }]) : 'Bitte schreiben Sie zuerst eine Liste.';
            if (typeof wrong === 'string') { const p = ui.side.querySelector('.ed-bad'); p.textContent = wrong; p.hidden = false; ui.side.scrollTop = 0; return; }
            step(part, () => sec.items.push(...wrong[0].items)); toast(`${fresh.length} Gerichte eingefügt.`);
          }, 'ed-wide'), tools(part, menu, +s, 'Abschnitt', n => `${part}.${n}`, part), back(`Zurück zu ${name}`, part));
      }
      const d = sec.items[i]; if (!d) return show(`${part}.${s}`);
      panel(d.name || 'Neues Gericht', both(part, d, 'name', 'Name', { max: 120 }), part === 'buffet' ? null : field(part, d, 'price', 'Preis in CHF', { type: 'price', hint: 'Zum Beispiel 18.50' }), both(part, d, 'text', 'Beschreibung', { max: 300, long: 3 }), both(part, d, 'info', 'Allergene und Herkunft', { max: 200 }),
        menu.length > 1 ? el('label', { className: 'ed-f' }, 'Abschnitt', el('select', { onchange: e => { const to = menu[e.target.value]; step(part, () => to.items.push(...sec.items.splice(i, 1)), `${part}.${e.target.value}.${to.items.length}`); } }, ...menu.map((x, n) => el('option', { value: n, textContent: x.title, selected: n === +s })))) : null,
        tools(part, sec.items, +i, 'Gericht', n => `${part}.${s}.${n}`, `${part}.${s}`), btn('Nächstes neues Gericht', () => show(`${part}.${s}.+`), 'ed-wide'), back(`Zurück zu «${sec.title}»`, `${part}.${s}`));
    },
    events([, n]) {
      const list = data.events, day = d => new Date(d + 'T00:00:00Z').toLocaleDateString('de-CH', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });
      if (n === '+') return add('events', list, { title: '', titleEn: '', date: '', time: '', floor: '', text: '', textEn: '' }, `events.${list.length}`);
      if (n === undefined) return panel('Events', note('Vergangene Events verschwinden am nächsten Tag von selbst.'), items(list.map((e, i) => [e.title || 'Ohne Namen', e.date && day(e.date), () => show('events.' + i, true)])), btn('Event hinzufügen', () => show('events.+'), 'go ed-wide'), btn('Titel über den Events ändern', () => jump('texts.eventsTitle'), 'ed-wide'), related('lists'));
      const e = list[n]; if (!e) return show('');
      panel(e.title || 'Neuer Event', both('events', e, 'title', 'Name', { max: 120 }), field('events', e, 'date', 'Datum', { type: 'date' }), field('events', e, 'time', 'Beginn (freiwillig)', { type: 'time' }), field('events', e, 'floor', 'Etage', { options: [['', 'Beide Etagen oder offen'], ['og', data.texts.ogName], ['eg', data.texts.egName]] }), both('events', e, 'text', 'Kurze Beschreibung', { max: 400, long: 3 }),
        el('div', { className: 'ed-tools' }, btn('Event löschen', () => step('events', () => list.splice(n, 1), 'events'), 'del')), back('Alle Events', 'events'));
    },
    partners([, n]) {
      const list = data.partners;
      if (n === '+') return add('partners', list, { name: '', text: '', textEn: '', url: '' }, `partners.${list.length}`);
      if (n === undefined) return panel('Partner', note('Ohne Partner ist der Bereich auf der Website ausgeblendet.'), items(list.map((p, i) => [p.name || 'Ohne Namen', p.url, () => show('partners.' + i, true)])), btn('Partner hinzufügen', () => show('partners.+'), 'go ed-wide'), btn('Titel über den Partnern ändern', () => jump('texts.partnersTitle'), 'ed-wide'), related('lists'));
      const p = list[n]; if (!p) return show('');
      panel(p.name || 'Neuer Partner', field('partners', p, 'name', 'Name', { max: 120 }), both('partners', p, 'text', 'Kurzer Text', { max: 300, long: 3 }), field('partners', p, 'url', 'Website', { max: 300, empty: 'https://' }), tools('partners', list, +n, 'Partner', i => 'partners.' + i, 'partners'), back('Alle Partner', 'partners'));
    },
    hours() {
      const h = data.hours, redo = () => PANELS.hours();
      // Up to two times on a day. get returns the list, set replaces it.
      const spans = (get, set, name) => { const l = get(), all = [0, 1].map(i => l[i] ?? ['', '']), put = () => change('hours', `h/${name}`, () => set(all.filter(x => x[0] || x[1]).map(x => [...x])));
        return all.map((x, i) => el('div', { className: 'ed-span' }, ...[0, 1].flatMap(j => [j ? 'bis' : null, el('input', { type: 'time', step: 900, value: x[j], ariaLabel: `${name}, ${i ? 'zweite' : 'erste'} Zeit, ${j ? 'Ende' : 'Beginn'}`, oninput: e => { x[j] = e.target.value; put(); } })]))); };
      const at = ui.side.scrollTop, days = k => WEEK.map(([d, name]) => el('div', { className: 'ed-day' }, el('b', { textContent: name }), spans(() => h[k][d] ?? [], v => { h[k][d] = v; }, `${data.texts[k + 'Name']}, ${name}`)));
      const dates = [...(h.closed ?? [])];
      panel('Öffnungszeiten', note('Leer heisst geschlossen. Website und Online-Reservationen richten sich danach.'), ...['og', 'eg'].flatMap(k => [el('h3', { textContent: data.texts[k + 'Name'] }), ...days(k), btn('Montag für Dienstag bis Freitag übernehmen', () => { change('hours', '', () => { for (const d of ['di', 'mi', 'do', 'fr']) h[k][d] = clone(h[k].mo ?? []); }); redo(); }, 'ed-wide')]),
        el('h3', { textContent: 'Geschlossene Tage' }), note('Zum Beispiel Feiertage oder Ferien.'), ...dates.map((d, i) => el('div', { className: 'ed-table' }, field('hours', h.closed, i, 'Datum', { type: 'date' }), btn('Löschen', () => { change('hours', '', () => h.closed.splice(i, 1)); redo(); }, 'del'))), btn('Geschlossenen Tag hinzufügen', () => { change('hours', '', () => { (h.closed ??= []).push(''); }); redo(); }, 'ed-wide'),
        el('h3', { textContent: 'Tage mit anderen Zeiten' }), note('Gilt nur an diesem Datum.'), ...(h.special ?? []).map((s, i) => el('div', { className: 'ed-day' }, field('hours', s, 'day', 'Datum', { type: 'date' }), ...['og', 'eg'].flatMap(k => [el('b', { textContent: data.texts[k + 'Name'] }), ...spans(() => s[k] ?? [], v => { s[k] = v; }, `Tag ${i + 1}, ${data.texts[k + 'Name']}`)]), el('div', { className: 'ed-tools' }, btn('Diesen Tag löschen', () => { change('hours', '', () => h.special.splice(i, 1)); redo(); }, 'del')))), btn('Tag mit anderen Zeiten hinzufügen', () => { change('hours', '', () => { (h.special ??= []).push({ day: '', og: [], eg: [] }); }); redo(); }, 'ed-wide'), related('hours'));
      ui.side.scrollTop = at;
    },
    rules() {
      const r = data.rules, at = ui.side.scrollTop, redo = () => PANELS.rules();
      panel('Tische und Reservationen', data.rules && !own.includes('rules') ? note('Das sind Beispielwerte. Sobald Sie hier etwas ändern und die Öffnungszeiten eingetragen sind, verschwindet der Hinweis auf der Website.') : null,
        ...Object.entries(RULES).map(([k, [min, max, st, name, hint]]) => field('rules', r, k, name, { type: 'number', min, max, step: st, hint })), field('rules', r, 'from', 'Erster Tag für Reservationen', { type: 'date' }),
        ...['og', 'eg'].flatMap(k => [el('h3', { textContent: `Tische ${data.texts[k + 'Name']}` }), note(`${r[k].length} Tische, ${r[k].reduce((n, t) => n + (Number(t.seats) || 0), 0)} Plätze`), ...r[k].map((t, i) => el('div', { className: 'ed-table' }, field('rules', t, 'id', `Tisch ${i + 1}`, { max: 20 }), field('rules', t, 'seats', `Plätze an Tisch ${i + 1}`, { type: 'number', min: 1, max: 100, step: 1 }), btn('Löschen', () => { change('rules', '', () => r[k].splice(i, 1)); redo(); }, 'del', { ariaLabel: `Tisch ${t.id} löschen` }))),
          btn('Tisch hinzufügen', () => { change('rules', '', () => { let n = r[k].length + 1; const l = k === 'og' ? 'O' : 'E'; while (r[k].some(t => t.id === l + n)) n++; r[k].push({ id: l + n, seats: 2 }); }); redo(); }, 'ed-wide')]));
      ui.side.scrollTop = at;
    },
    photos([, k, n]) {
      const p = data.photos, HOUSE = { building: 'Gebäude am Computer', buildingPhone: 'Gebäude auf dem Handy', share: 'geteilte Links' }, floor = HOUSE[k] ?? data.texts[k + 'Name'], shown = f => el('img', { src: photo(f.id), alt: '' });
      const about = f => both('photos', f, 'alt', 'Was ist auf dem Foto?', { max: 200, hint: 'Hilft blinden Gästen und Google.' }), rights = note('Verwenden Sie nur eigene Fotos oder solche mit Erlaubnis.');
      const pick = (text, multiple, done) => { const i = el('input', { type: 'file', accept: 'image/*', multiple }); i.onchange = async () => { i.disabled = true; try { const ids = []; for (const f of i.files) { toast('Foto wird hochgeladen …'); ids.push((await api('POST', '/api/team/foto', { bild: await shrink(f) })).id); } done(ids); } catch (e) { problem = e.message; state(); problem = ''; const b = ui.side.querySelector('.ed-bad'); if (b) { b.textContent = e.message; b.hidden = false; } if (e.code === 'anmelden') login(); i.disabled = false; } }; return el('label', { className: 'ed-file' }, text, i); };
      if (n === 'hero' && HOUSE[k]) {
        const h = p[k + 'Hero'], what = { building: 'Quer, im Format 16 zu 10. Die Etagen liegen am besten am gleichen Ort wie jetzt, sonst passen die Knöpfe und der Zoom nicht. Mit einem eigenen Bild gehen die Lichter nicht mehr einzeln an.', buildingPhone: 'Hoch, im Format 13 zu 24. Die Etagen liegen am besten am gleichen Ort wie jetzt.', share: 'Dieses Bild erscheint, wenn jemand die Website zum Beispiel auf WhatsApp teilt. Quer, etwa 1200 mal 630 Pixel.' }[k];
        return panel(`Bild ${floor}`, h ? shown(h) : note('Im Moment ist hier das Bild, das zur Website gehört.'), h ? about(h) : null, pick(h ? 'Anderes Bild wählen' : 'Eigenes Bild wählen', false, ([id]) => step('photos', () => { p[k + 'Hero'] = { id, alt: 'Das Restaurant in den Archhöfen', altEn: '' }; })), note(what), rights, h ? el('div', { className: 'ed-tools' }, btn('Wieder das ursprüngliche Bild zeigen', () => step('photos', () => { p[k + 'Hero'] = null; }), 'del')) : null, ...Object.entries(HOUSE).filter(([o]) => o !== k).map(([o, name]) => btn(`Bild ${name}`, () => show(`photos.${o}.hero`), 'ed-wide')));
      }
      if (n === 'hero') { const h = p[k + 'Hero']; return panel(`Grosses Bild ${floor}`, h ? shown(h) : note('Im Moment ist hier das Bild aus dem Gebäude zu sehen.'), h ? about(h) : both('texts', data.texts, k + 'Alt', 'Was ist auf dem Bild?', { max: 200, hint: 'Hilft blinden Gästen und Google.' }), pick(h ? 'Anderes Foto wählen' : 'Eigenes Foto wählen', false, ([id]) => step('photos', () => { p[k + 'Hero'] = { id, alt: `Blick ins Restaurant, ${floor}`, altEn: '' }; })), note('Am besten quer, mindestens 2000 Pixel breit. Es erscheint auch beim Zoom vom Gebäude auf die Etage.'), rights, h ? el('div', { className: 'ed-tools' }, btn('Wieder das Bild aus dem Gebäude zeigen', () => step('photos', () => { p[k + 'Hero'] = null; }), 'del')) : null); }
      if (n === '+' || n === undefined) return panel(`Fotos ${floor}`, el('p', { textContent: `${p[k].length} von 12 Fotos. Sie erscheinen über der Karte.` }), items(p[k].map((f, i) => [f.alt || 'Foto', '', () => show(`photos.${k}.${i}`, true)])), p[k].length < 12 ? pick('Fotos hochladen', true, ids => { const room = 12 - p[k].length, from = p[k].length; step('photos', () => p[k].push(...ids.slice(0, room).map(id => ({ id, alt: `Foto aus dem Restaurant, ${floor}`, altEn: '' }))), `photos.${k}.${from}`); }) : null, rights);
      const f = p[k][n]; if (!f) return show('');
      panel('Foto', shown(f), about(f), tools('photos', p[k], +n, 'Foto', i => `photos.${k}.${i}`, `photos.${k}`), back('Alle Fotos dieser Etage', `photos.${k}`));
    },
    legal([, a, n]) {
      const l = data.legal;
      if (a === 'company') return panel('Angaben zur Firma', Object.entries(COMPANY).map(([k, name]) => field('legal', l, k, name, { max: 300, long: k === 'address' ? 2 : 0, empty: k === 'uid' ? 'CHE-123.456.789' : 'Leer: folgt' })));
      if (a === 's' && n === '+') return add('legal', l.sections, { title: '', titleEn: '', text: '', textEn: '' }, `legal.s.${l.sections.length}`);
      if (a === 's' && l.sections[n]) { const s = l.sections[n]; return panel(s.title || 'Neuer Abschnitt', both('legal', s, 'title', 'Titel', { max: 120 }), both('legal', s, 'text', 'Text', { max: 5000, long: 8 }), tools('legal', l.sections, +n, 'Abschnitt', i => 'legal.s.' + i, 'legal.checked')); }
      const c = el('input', { type: 'checkbox', checked: l.checked, onchange: () => change('legal', '', () => { l.checked = c.checked; }) });
      panel('Datenschutz', note('Lassen Sie den Text prüfen, bevor die Website für Gäste offen ist.'), el('label', { className: 'ed-check' }, c, 'Der Text ist geprüft. Der Hinweis «Entwurf» verschwindet.'), items(l.sections.map((s, i) => [s.title || 'Ohne Titel', s.text ? '' : 'Text fehlt', () => show('legal.s.' + i, true)])), btn('Abschnitt hinzufügen', () => show('legal.s.+'), 'ed-wide'));
    },
    google([, k = 'home']) {
      const NAMES = { home: 'Startseite', og: data.texts.ogName, eg: data.texts.egName, mittagsbuffet: 'Mittagsbuffet', gruppen: 'Gruppen', reservieren: 'Reservieren', kontakt: 'Kontakt', reservation: 'Ihre Reservation', impressum: 'Impressum', datenschutz: 'Datenschutz', 404: 'Seite nicht gefunden' };
      const o = data.google[k] ??= { title: '', titleEn: '', text: '', textEn: '' }, auto = l => kit.site({ c: base.c, d: { ...live(), google: {} }, logo: '', lang: l, siteUrl: base.c.siteUrl }).auto[k], de = auto('de'), en = auto('en');
      panel('Texte für Google', note('So erscheint die Seite in der Google-Suche. Leere Felder füllt die Website selbst.'), el('label', { className: 'ed-f' }, 'Seite', el('select', { onchange: e => show('google.' + e.target.value) }, ...Object.entries(NAMES).map(([v, t]) => el('option', { value: v, textContent: t, selected: v === k })))),
        field('google', o, 'title', 'Titel', { max: 90, empty: de.title, hint: 'Am besten höchstens 60 Zeichen.' }), field('google', o, 'titleEn', 'Titel auf Englisch', { max: 90, empty: en.title }), field('google', o, 'text', 'Beschreibung', { max: 300, long: 4, empty: de.text, hint: 'Am besten höchstens 160 Zeichen.' }), field('google', o, 'textEn', 'Beschreibung auf Englisch', { max: 300, long: 4, empty: en.text }));
    },
    // ---- the editor's own panels
    menue() {
      const t = data.texts, g = (title, rows) => [el('h3', { textContent: title }), items(rows.map(([name, path]) => [name, '', () => jump(path)]))], left = kit.openItems(live()).length;
      panel('Menü', items([['Alle Texte', 'Jeden Text auf der Website suchen und ändern', () => show('words')], [`Noch offen (${left})`, 'Was Gäste noch als «folgt» sehen', () => show('offen')], ['Frühere Versionen', 'Zu einem älteren Stand zurückgehen', () => show('versionen')], ['Zu den Reservationen', '', async () => { if (dirty.size && !await save()) return; location.href = box.dataset.team; }]]),
        g('Karten', [[t.ogName, 'og'], [t.egName, 'eg'], ['Buffet', 'buffet']]), g('Betrieb', [['Öffnungszeiten und Feiertage', 'hours'], ['Tische und Reservationen', 'rules']]), g('Inhalte', [['Events', 'events'], ['Partner', 'partners'], [`Fotos ${t.ogName}`, 'photos.og'], [`Fotos ${t.egName}`, 'photos.eg'], [`Grosses Bild ${t.ogName}`, 'photos.og.hero'], [`Grosses Bild ${t.egName}`, 'photos.eg.hero'], ['Bild des Gebäudes', 'photos.building.hero'], ['Bild für geteilte Links', 'photos.share.hero']]),
        g('Kontakt und Rechtliches', [['Name des Restaurants', 'texts.brand'], ['Gebäude', 'texts.place'], ['Strasse', 'texts.street'], ['Ort', 'texts.city'], ['Telefon', 'texts.phone'], ['E-Mail', 'texts.email'], ['Instagram', 'texts.instagram'], ['Facebook', 'texts.facebook'], ['E-Mail: Bestätigung', 'words.mailText'], ['E-Mail: Stornierung', 'words.offText'], ['Zusatz in der Bestätigung per E-Mail', 'texts.mailNote'], ['Angaben zur Firma', 'legal.company'], ['Datenschutz', 'legal.checked'], ['Texte für Google', 'google']]));
    },
    offen() { const l = kit.openItems(live()); panel('Noch offen', l.length ? [note('Diese Angaben sehen Gäste noch als «folgt» oder als Beispiel.'), items(l.map(([name, path]) => [name, '', () => jump(path)]))] : note('Alles ist ausgefüllt.'), back('Zurück zum Menü', 'menue')); },
    versionen() {
      panel('Frühere Versionen', note(versions.length ? 'Eine Version kommt zuerst in den Entwurf. Gäste sehen sie erst, wenn Sie veröffentlichen.' : 'Nach dem ersten Veröffentlichen stehen hier die älteren Versionen.'),
        items(versions.map((v, i) => [new Date(v.am).toLocaleString('de-CH', { dateStyle: 'long', timeStyle: 'short' }) + (i ? '' : ' (jetzt live)'), v.geaendert.length ? 'Geändert: ' + v.geaendert.map(k => NAMES[k] ?? k).join(', ') : 'Stand vor der ersten Änderung', () => older(v)])),
        Object.keys(stand).length ? [el('h3', { textContent: 'Entwurf' }), btn('Entwurf verwerfen', () => sure('Entwurf verwerfen?', 'Alle Änderungen, die noch nicht veröffentlicht sind, gehen verloren.', 'Ja, verwerfen', async () => { await get('/api/team/verwerfen'); toast('Der Entwurf ist verworfen.'); }), 'del ed-wide')] : null, back('Zurück zum Menü', 'menue'));
    },
  };
  const older = v => sure('Diese Version laden?', `Der Stand vom ${new Date(v.am).toLocaleString('de-CH', { dateStyle: 'long', timeStyle: 'short' })} ersetzt Ihren Entwurf. Die Website ändert sich noch nicht.`, 'In den Entwurf laden', async () => { await get('/api/team/zurueck', { id: v.id }); toast('Die Version ist im Entwurf. Schauen Sie sie an und veröffentlichen Sie sie.'); });
  function sure(title, text, yes, act) { open = 'frage'; panel(title, note(text), btn(yes, async e => { e.target.disabled = true; try { await act(); } catch (x) { problem = x.message; state(); } }, 'go ed-wide'), btn('Abbrechen', () => show('versionen'), 'ed-wide')); }
  async function get(path, body = {}) { clearTimeout(timer); await saving; take(await api('POST', path, body)); undo = []; load(); show(''); state(); }

  async function publish() {
    ui.go.disabled = true;
    if (!await save()) { if (problem) { state(); const p = ui.side.querySelector('.ed-bad'); if (p) { p.textContent = problem; p.hidden = false; } } return; }
    const changed = Object.keys(stand).map(k => NAMES[k]); if (!changed.length) return state();
    open = 'frage';
    panel('Veröffentlichen?', note('Diese Bereiche ändern sich auf der Website:'), el('ul', {}, ...changed.map(textContent => el('li', { textContent }))), btn('Ja, jetzt veröffentlichen', async e => {
      e.target.disabled = true;
      try {
        const d = await api('POST', '/api/team/veroeffentlichen', { stand }); take(d); undo = []; window.hyakaiStale = true; state(); redraw(); const late = d.ausserhalb;
        panel('Veröffentlicht', note(preview ? 'Die Änderungen sind auf diesem Gerät sichtbar.' : 'Gäste sehen die Änderungen jetzt auf der Website.'), late.length ? [el('p', { className: 'ed-late', textContent: late.length === 1 ? 'Achtung: Diese Reservation passt nicht mehr zu den Zeiten oder Tischen. Bitte informieren Sie den Gast.' : 'Achtung: Diese Reservationen passen nicht mehr zu den Zeiten oder Tischen. Bitte informieren Sie die Gäste.' }), el('ul', {}, ...late.map(textContent => el('li', { textContent })))] : null, btn('Weiter bearbeiten', () => show(''), 'ed-wide'));
      } catch (x) { problem = x.message; state(); if (x.code === 'version') conflict(); if (x.code === 'anmelden') login(); }
    }, 'go ed-wide'), btn('Noch nicht', () => show(''), 'ed-wide'));
    state();
  }
  function takeBack() {
    const u = undo.pop(); if (!u) return; fresh = null;
    data[u.part] = u.was; if (!u.own && !stand[u.part]) own = own.filter(k => k !== u.part);
    touched(u.part); const p = open; if (['frage', ''].includes(p)) return;
    show(p);
  }
  // Photos are made smaller here, before they are sent.
  async function shrink(file) {
    let bmp; try { bmp = await createImageBitmap(file); } catch { throw new Error(`«${file.name}» konnte nicht gelesen werden. Bitte verwenden Sie JPG oder PNG.`); }
    for (const [size, quality] of [[2000, .8], [2000, .65], [1600, .65], [1200, .6], [900, .5]]) {
      const k = Math.min(1, size / Math.max(bmp.width, bmp.height)), c = el('canvas', { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) }), x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
      const text = c.toDataURL('image/jpeg', quality).split(',')[1]; if (text.length < 900000) return text;
    }
    throw new Error(`«${file.name}» ist zu gross.`);
  }

  // ---- start
  function build() {
    const pair = (label, all, now, set) => { const d = el('div', { className: 'ed-pair', role: 'group', ariaLabel: label }); const draw = () => d.replaceChildren(...all.map(([v, text, name]) => btn(text, () => { set(v); draw(); }, '', { ariaPressed: String(v === now()), ariaLabel: name ?? text }))); draw(); d.draw = draw; return d; };
    ui = { page: el('select', { ariaLabel: 'Seite', onchange: e => { goTo(e.target.value); show(''); } }), state: el('p', { id: 'ed-state', role: 'status' }), undo: btn('Rückgängig', takeBack), go: btn('Veröffentlichen', publish, 'go'), view: el('div', { className: 'ed-view' }), side: el('aside', { className: 'ed-side', hidden: true, ariaLabel: 'Bearbeiten' }), frame: el('iframe', { title: 'Die Seite. Drücken Sie auf das, was Sie ändern möchten.' }) };
    ui.lang = pair('Sprache', [['de', 'DE', 'Deutsch'], ['en', 'EN', 'Englisch']], () => lang, v => { lang = v; load(); });
    ui.device = pair('Ansicht', [['wide', 'Computer'], ['phone', 'Handy']], () => device, v => { device = v; fit(); });
    ui.view.append(ui.frame);
    box.append(el('div', { className: 'ed-bar' }, btn('Menü', () => show('menue')), ui.page, ui.lang, ui.device, ui.undo, ui.state, ui.go), el('div', { className: 'ed-main' }, ui.view, ui.side));
    new ResizeObserver(fit).observe(ui.view);
    addEventListener('message', e => {
      if (e.source !== ui.frame.contentWindow || e.data?.hyakai !== 'frame') return; const m = e.data;
      if (m.ready) { ready = true; send({ select: open, show: true }); redraw(); }
      else if (m.edit) show(device === 'phone' ? m.edit.replace('photos.building.', 'photos.buildingPhone.') : m.edit, false, m.to); else if (m.page) goTo(m.page.split('?')[0]); else if (m.lang) { lang = m.lang; ui.lang.draw(); load(); }
    });
    addEventListener('keydown', e => { if (e.key === 'Escape' && !ui.side.hidden ) show(''); });
    addEventListener('beforeunload', e => { if (!preview && dirty.size) e.preventDefault(); });
  }
  async function start() {
    const wait = document.getElementById('ed-wait'), sign = document.getElementById('ed-login');
    try { take(await api('GET', '/api/team/inhalt')); }
    catch (e) { if (ui) { problem = e.message; state(); return; } sign.hidden = e.code !== 'anmelden'; wait.hidden = !sign.hidden; wait.textContent = e.message; return; }
    wait.hidden = sign.hidden = true; undo = []; if (!ui) build();
    ui.page.replaceChildren(...PAGES.map(([v, t]) => el('option', { value: v, textContent: data.texts[t + 'Name'] ?? t, selected: v === page })));
    state(); load(); fit();
  }
  if (preview) { addEventListener('hyakai:view', e => { if (e.detail === 'karte') start(); }); if (location.hash === '#karte') start(); } else start();
}
