// "Website bearbeiten". The team chooses what to change, fills in a form and publishes everything together.
// Two layers: live (what guests see) and data (the draft). What is typed goes into the draft by itself, field by field, once it is right,
// so one unfinished entry never blocks the others. Only new things (a dish, an event) are added with a button.
{
  const box = document.getElementById('editor'), kit = window.hyakaiKit;
  const { api, preview } = window.hyakai, { base, PARTS, TEXTS, WORDS, COMPANY, RULES, same, changes, spansText, dayText, known } = kit;
  const el = (tag, props, ...kids) => { const { data: set, ...p } = props ?? {}, n = window.hyakai.el(tag, p, ...kids.flat(9).filter(k => k != null && k !== false)); if (set) Object.assign(n.dataset, set); return n; };
  const PAGES = [['home', 'Startseite'], ['thai-viet', 'og'], ['tapas-streetfood', 'eg'], ['mittagsbuffet', 'Mittagsbuffet'], ['events', 'Events'], ['gruppen', 'Gruppen'], ['reservieren', 'Reservieren'], ['kontakt', 'Kontakt'], ['impressum', 'Impressum'], ['datenschutz', 'Datenschutz'], ['reservation', 'Bestätigung und E-Mails'], ['404', 'Seite nicht gefunden']];
  const NAMES = { og: 'Karte oben', eg: 'Karte unten', buffet: 'Buffet', events: 'Events', hours: 'Öffnungszeiten', rules: 'Einstellungen für Reservationen', partners: 'Partner', texts: 'Texte und Kontakt', words: 'Knöpfe und Beschriftungen', photos: 'Fotos', legal: 'Firma und Datenschutz', google: 'Google-Texte' };
  const PAGE_OF = { og: 'thai-viet', eg: 'tapas-streetfood', buffet: 'mittagsbuffet', events: 'events', partners: 'home', hours: 'kontakt', rules: 'reservieren' };
  const WEEK = [['mo', 'Montag'], ['di', 'Dienstag'], ['mi', 'Mittwoch'], ['do', 'Donnerstag'], ['fr', 'Freitag'], ['sa', 'Samstag'], ['so', 'Sonntag']], FLOORS = ['og', 'eg'];
  const first = kit.firstContent(base.c, base.b), photo = id => window.hyakaiPhoto ? window.hyakaiPhoto(id) : '/api/foto?id=' + id;
  const clone = v => structuredClone(v), count = (n, one, many) => `${n} ${n === 1 ? one : many}`, oneLine = v => String(v ?? '').replace(/\s*\n+\s*/g, ' ');
  const btn = (text, onclick, className = '', more) => el('button', { type: 'button', textContent: text, onclick, className, ...more });
  const p = (text, className = '') => el('p', { textContent: text, className }), h2 = text => el('h2', { textContent: text });
  let data, live, stand = {}, own = [], versions = [], undo = [], dirty = new Set(), saving = null, trouble = '';
  let route = [], form = null, sorting = false, ui, page = 'home', lang = 'de', device = 'phone', chosen = '', ready = false;
  const floorName = k => k === 'buffet' ? 'Mittagsbuffet' : data.texts[k + 'Name'], pageName = id => { if (id.startsWith('event-')) return 'Event: ' + (nowEvents().find(e => 'event-' + kit.eventId(e) === id)?.title ?? ''); const t = PAGES.find(x => x[0] === id)[1]; return FLOORS.includes(t) ? floorName(t) : t; };

  // ---- the draft
  function take(d) { data = d.inhalt; live = d.live; own = d.eigen; stand = d.stand; versions = d.versionen; dirty.clear(); trouble = ''; }
  // Every change passes here. It is checked first; what is wrong comes back as a text, and the draft stays as it was.
  function commit(part, fn, message) {
    const next = clone(data[part]); fn(next); const clean = PARTS[part](next); if (typeof clean === 'string') return clean;
    remember(part, data[part]); put(part, clean); if (message) toast(message, true); return '';
  }
  function remember(part, was) { undo.push([part, clone(was)]); undo.splice(0, undo.length - 40); }
  function put(part, clean) { data[part] = Array.isArray(clean) ? clean : { ...first[part], ...clean }; if (!own.includes(part)) own.push(part); dirty.add(part); save(); status(); redraw(); }
  function takeBack() { const u = undo.pop(); if (!u) return; put(u[0], PARTS[u[0]](u[1])); toast('Die letzte Änderung ist zurückgenommen.'); render(true); }
  function save() { return saving ??= run().finally(() => { saving = null; }); }
  async function run() {
    for (let k; (k = [...dirty][0]);) {
      const sent = JSON.stringify(data[k]);
      try {
        const { version } = await api('POST', '/api/team/entwurf', { teil: k, version: stand[k] ?? 0, inhalt: data[k] });
        if (version) stand[k] = version; else delete stand[k]; if (JSON.stringify(data[k]) === sent) dirty.delete(k); trouble = '';
      } catch (e) {
        if (e.code === 'anmelden') { trouble = 'Bitte melden Sie sich neu an.'; status(); login(); return false; }
        if (e.code === 'version') { await reload(); ask('Jemand anderes hat gleichzeitig etwas geändert', `Der neue Stand ist geladen. Bitte prüfen Sie Ihre letzte Änderung bei «${NAMES[k]}».`, [['Verstanden', null, 'go']]); return false; }
        trouble = e.code ? 'Noch nicht gespeichert: ' + e.message : 'Keine Verbindung. Ihre Änderung wird gespeichert, sobald das Internet wieder da ist.'; status(); return false;
      }
    }
    status(); return true;
  }
  async function reload() { take(await api('GET', '/api/team/inhalt')); undo = []; status(); load(); render(true); }

  // ---- the page view
  const drawn = trial => kit.liveContent(first, Object.fromEntries(Object.keys(PARTS).filter(k => own.includes(k) || trial?.[k]).map(k => [k, trial?.[k] ?? data[k]])), base.b);
  const site = (trial, l = lang) => kit.site({ c: base.c, d: drawn(trial), logo: base.logo, lang: l, edit: true, siteUrl: base.c.siteUrl, photo });
  const send = m => ui.frame.contentWindow?.postMessage({ hyakai: 'editor', ...m }, '*');
  const seen = () => ui.view.offsetWidth > 0;
  // The frame is loaded only once and then redrawn: loading it again would add a step to the browser's history.
  let begun = false, shown = '';
  // Every event has a page of its own. It joins the list of pages while it is shown, and is left when the event is gone.
  const nowEvents = () => trial()?.events ?? data.events;
  const gone = () => page.startsWith('event-') && !nowEvents().some(e => 'event-' + kit.eventId(e) === page);
  function load() {
    if (gone()) page = 'events';
    ui.page.querySelector('.one')?.remove(); if (page.startsWith('event-')) ui.page.append(el('option', { className: 'one', value: page, textContent: pageName(page) }));
    ui.page.value = page; if (ready) draw(); else if (!begun && seen()) { begun = true; shown = page + lang; ui.frame.srcdoc = site(trial()).full(page); }
  }
  function trial() { if (!form) return; const d = clone(form.base); form.apply(d, form.v); return { [form.part]: form.part === 'events' ? d.map((e, n) => e.date ? e : { ...e, date: form.base[n]?.date }).filter(e => e.date) : d }; }
  let waiting;
  function redraw() { // at most once per frame, however fast someone types
    if (waiting) return; waiting = requestAnimationFrame(() => {
      waiting = 0; draw();
    });
  }
  function draw() {
    if (!ready || !seen()) return; if (gone()) return load(); const body = new DOMParser().parseFromString(site(trial()).full(page), 'text/html').body, fresh = shown !== page + lang; shown = page + lang;
    body.querySelectorAll('script').forEach(s => s.remove()); send({ html: body.innerHTML, look: body.className, top: fresh, select: chosen, show: fresh && !!chosen });
  }
  // Someone who pressed something in the page view stays on that page, and it does not move. Otherwise the page is left only when it does not show the place.
  let pressed = false; const shows = path => { const m = marksOn(page); return m.main.includes(path) || m.frame.includes(path); };
  function look(to, path = '', leave) { if (gone()) { page = 'events'; load(); } chosen = path; if (pressed) return ready ? send({ select: chosen }) : load(); if (!leave && path && to !== page && shows(path)) to = page; if (to && to !== page) { page = to; load(); } else if (ready) send({ select: chosen, show: true }); else load(); }
  function fit() {
    const { clientWidth: w, clientHeight: h } = ui.view; if (!w) return; const wide = device === 'wide' ? Math.max(1280, w) : Math.min(390, w), k = Math.min(1, w / wide);
    Object.assign(ui.frame.style, { width: wide + 'px', height: h / k + 'px', transform: `scale(${k}) translateX(-50%)` }); load();
  }
  function full(on) { box.classList.toggle('see', on); fit(); if (on) ui.shut.focus(); }

  // ---- moving around. Every screen is a step in the browser's history, so "back" works as people expect.
  const keep = r => { try { sessionStorage.setItem('hyakai-editor', JSON.stringify(r)); } catch { /* starts at the overview then */ } };
  const places = {}, spot = () => { places[JSON.stringify(route)] = ui.main.scrollTop; };
  async function go(...r) { if (!await leave()) return false; spot(); history.pushState({ editor: r, from: route }, ''); route = r; sorting = false; keep(r); full(false); ui.toast.hidden = true; render(); return true; }
  // After saving or giving up: back to the list, and the finished form is not a step in the history.
  function up(...r) { form = null; if (fromView) { fromView = false; setTimeout(() => full(true), 60); } if (same(history.state?.from?.map(String), r.map(String))) return history.back(); history.replaceState({ editor: r }, ''); route = r; keep(r); render(); }
  const back = async r => { if (await leave()) up(...r); };
  // Something typed that is not right yet, or a new thing not added yet: ask before it is lost.
  let asking, fromView = false; // fromView: on a small screen, "Fertig" goes back to the page view it was opened from
  async function leave() {
    if (!form?.unsaved()) { form = null; return true; } if (asking) return false; asking = true; const me = form;
    const a = me.fresh ? await ask('Noch nicht hinzugefügt', 'Möchten Sie es hinzufügen?', [['Hinzufügen', 'yes', 'go'], ['Verwerfen', 'no'], ['Weiter bearbeiten', '']]) : await ask('Etwas stimmt noch nicht', me.unsaved(), [['Weiter bearbeiten', '', 'go'], ['Ohne diese Eingabe weiter', 'no']]); asking = false;
    if (a === 'yes') return me.submit(true); if (a === 'no') { form = null; redraw(); return true; } return false;
  }
  function ask(title, text, choices) {
    return new Promise(done => { const d = el('dialog', { className: 'ed-ask' }, h2(title), text && p(text), el('div', { className: 'ed-row' }, choices.map(([t, v, c]) => btn(t, () => { d.returnValue = v ?? ''; d.close(d.returnValue); }, c ?? '')))); d.onclose = () => { d.remove(); done(d.returnValue); }; box.append(d); d.showModal(); });
  }
  function login() {
    if (box.querySelector('.ed-login')) return;
    const word = el('input', { type: 'password', autocomplete: 'current-password', required: true }), wrong = el('p', { className: 'ed-wrong', hidden: true, role: 'alert' });
    const d = el('dialog', { className: 'ed-ask ed-login', oncancel: e => e.preventDefault() }, h2('Bitte anmelden'), el('form', { onsubmit: async e => { e.preventDefault(); wrong.hidden = true; try { await api('POST', '/api/team/login', { passwort: word.value }); d.close(); d.remove(); if (data) save(); else start(); } catch (x) { wrong.textContent = x.message; wrong.hidden = false; word.select(); } } }, el('label', { className: 'ed-f' }, 'Passwort für das Team', word), wrong, el('button', { className: 'go', textContent: 'Anmelden' })));
    box.append(d); d.showModal();
  }
  let toasting;
  function toast(text, back) {
    clearTimeout(toasting); ui.toast.replaceChildren(el('span', { textContent: text }), ...(back ? [btn('Rückgängig', takeBack)] : [])); ui.toast.hidden = false; toasting = setTimeout(() => { ui.toast.hidden = true; }, 7000);
  }
  function status() {
    const n = changes(live, data).length; ui.bar.className = 'ed-bar' + (trouble ? ' bad' : n ? ' new' : '');
    ui.state.textContent = trouble || (n ? `${count(n, 'Änderung ist', 'Änderungen sind')} noch nicht auf der Website` : 'Die Website ist aktuell');
    ui.go.hidden = (!n || route[0] === 'pruefen') && !trouble; ui.go.textContent = trouble ? 'Nochmals speichern' : 'Prüfen und veröffentlichen'; ui.go.onclick = trouble ? save : () => go('pruefen');
  }

  // ---- building blocks
  // A row that opens something: title, a line below, an optional mark on the right.
  const row = (title, sub, act, mark) => el('li', {}, el('button', { type: 'button', className: 'ed-item', onclick: act }, el('span', {}, el('b', { textContent: title }), sub && el('small', { textContent: sub })), mark && el('em', { textContent: mark })));
  const rows = (...list) => el('ul', { className: 'ed-list' }, list);
  const card = (title, ...kids) => el('section', { className: 'ed-card' }, title && h2(title), kids);
  const toggle = (label, on, set) => { const c = el('input', { type: 'checkbox', checked: on, onchange: () => set(c.checked) }); c.setAttribute('role', 'switch'); return el('label', { className: 'ed-switch' }, c, el('i', { ariaHidden: 'true' }), el('span', { textContent: label })); };
  function screen(title, up, ...kids) {
    const head = el('div', { className: 'ed-head' }, up && btn('Zurück', () => back(up), 'ed-back'), el('h1', { textContent: title, tabIndex: -1 }));
    ui.main.replaceChildren(head, ...kids.flat(9).filter(Boolean));
  }

  // One form for everything. fields: { k, label, type, en, long, max, req, hint, empty, options, draw, more }.
  // source: the first values. apply(part, values) writes them into a copy of the part. back: where to go afterwards.
  // fresh: the words on the button that adds something new. Without it, every right entry is saved as it is typed.
  function edit({ title, part, source, fields, apply, back: to, done, before, after, del, more, moreTitle, fresh }) {
    const v = clone(source), good = clone(source), base = clone(data[part]), shown = {}, top = el('p', { className: 'ed-wrong', role: 'alert', hidden: true }), all = fields.filter(f => f.k).flatMap(f => f.en ? [f, { ...f, k: f.k + 'En', label: f.label, req: false, hint: '', empty: f.emptyEn ?? 'Leer: Gäste sehen den deutschen Text', foreign: true }] : [f]);
    let timer, touched = false, saved = false, aimed = null; const note = el('p', { className: 'ed-saved', role: 'status' }), undoAll = btn('Rückgängig', () => { clearTimeout(timer); if (saved) put(part, PARTS[part](clone(base))); form = null; redraw(); render(true); }, 'plain', { hidden: true });
    const me = form = { part, v, base, apply, fresh, submit, unsaved, aim, type };
    const changed = () => { touched = true; redraw(); if (fresh) return; note.textContent = ''; undoAll.hidden = false; clearTimeout(timer); timer = setTimeout(keepIt, 500); };
    const wrong = (k, text) => { const s = shown[k]; if (!s) return; s.note.textContent = text; s.note.hidden = !text; s.input.setAttribute('aria-invalid', String(!!text)); };
    // Checks one field on its own, with everything else as it was, so the message can stand beside it.
    function check(f) {
      if (f.req && !String(v[f.k] ?? '').trim()) return f.type === 'date' ? 'Bitte wählen Sie ein Datum.' : 'Bitte füllen Sie dieses Feld aus.';
      const own = f.test?.(v); if (own) return own;
      const d = clone(base), one = { ...clone(source) }; for (const x of all) if (x.req && (one[x.k] ?? '') === '') one[x.k] = v[x.k] || (x.type === 'date' ? '2027-02-01' : 'x'); for (const k of [f.k, ...f.with ?? []]) one[k] = v[k]; if (f.without) one[f.without] = '';
      apply(d, one); const r = PARTS[part](d); return typeof r === 'string' ? r : '';
    }
    // Saves everything that is right. Returns what is not, or ''. The whole form is one step for "Rückgängig".
    function keepIt() {
      clearTimeout(timer); timer = 0; if (!touched || form !== me) return ''; let bad = ''; const next = { ...clone(v) };
      for (const f of all) { const text = f.draw ? '' : check(f); if (text) { bad ||= `${f.label}: ${text}`; next[f.k] = clone(good[f.k]); } else good[f.k] = clone(v[f.k]); }
      const d = clone(base); apply(d, next); const clean = PARTS[part](d); top.textContent = typeof clean === 'string' ? clean : ''; top.hidden = typeof clean !== 'string';
      if (typeof clean === 'string') return bad || clean;
      if (!same(clean, data[part])) { if (!saved) remember(part, base); saved = true; put(part, clean); }
      note.textContent = bad ? 'Noch nicht gespeichert' : 'Gespeichert'; return bad;
    }
    // Is there something that would be lost? Marks it, too.
    function unsaved() { if (fresh) return touched; const bad = keepIt(); if (bad) for (const f of all) if (!f.draw) wrong(f.k, check(f)); return bad; }
    async function submit(stay) {
      let bad; for (const f of all) { const text = f.draw ? '' : check(f); wrong(f.k, text); if (text) bad ??= f.k; }
      if (bad) { const n = shown[bad].input; n.closest('details')?.setAttribute('open', ''); n.focus(); n.scrollIntoView({ block: 'center' }); return false; }
      if (!fresh) { const text = keepIt(); if (text) { top.scrollIntoView({ block: 'center' }); return false; } if (saved) toast(done ?? 'Geändert.', true); }
      else { const text = commit(part, d => { apply(d, v); }, done ?? 'Hinzugefügt.'); top.textContent = text; top.hidden = !text; if (text) { top.scrollIntoView({ block: 'center' }); return false; } }
      form = null; if (!stay) up(...to); return true;
    }
    // Pressed on the page: finds the field with this text and puts the cursor there. Returns true when the page shows exactly this field, so it can be typed there.
    function aim(text) {
      const flat = x => oneLine(x).replace(/\s+/g, ' ').trim(), t = flat(text), has = all.filter(f => shown[f.k] && !f.options), side = has.filter(f => lang === 'en' && f.en ? f.foreign : !f.foreign), exact = t && side.find(f => ['price', 'number', 'date', 'time'].includes(f.type) ? false : flat(v[f.k]) === t);
      const pic = !t && ui.main.querySelector('.ed-form .ed-pick'); if (pic) { aimed = null; pic.scrollIntoView({ block: 'center' }); pic.querySelector('input').focus({ preventScroll: true }); return false; }
      const f = exact || side.find(f => t && f.is?.(t)) || side.find(f => t && flat(v[f.k]) && (t.includes(flat(v[f.k])) || flat(v[f.k]).includes(t))) || side.find(f => !flat(v[f.k])) || side[0]; aimed = exact || null; if (!f) return false;
      const n = shown[f.k].input; n.closest('details')?.setAttribute('open', ''); n.scrollIntoView({ block: 'nearest' }); if (!exact) n.focus({ preventScroll: true }); return !!exact;
    }
    function type(text) {
      if (!aimed) return; const n = shown[aimed.k].input; if (text === null) { n.onchange(); return; }
      n.value = (aimed.long ? text.replace(/\n$/, '') : text.replace(/\s*\n\s*/g, ' ')).replace(/\u00a0/g, ' ').slice(0, aimed.max || undefined); n.oninput();
    }
    const input = f => {
      if (f.draw) return f.draw(v, changed);
      const n = f.options ? el('select', {}, f.options.map(([value, textContent]) => el('option', { value, textContent }))) : el(f.long ? 'textarea' : 'input', f.long ? { rows: f.long } : { type: f.type === 'price' ? 'text' : f.type ?? 'text' });
      if (f.type === 'price') n.inputMode = 'decimal'; else if (f.type === 'number') Object.assign(n, { min: f.min, max: f.max, step: f.step, inputMode: 'numeric' }); else if (f.max && !f.options) n.maxLength = f.max;
      n.value = v[f.k] ?? ''; if (f.empty && !f.options) n.placeholder = f.empty; n.name = f.k; n.autocomplete = 'off';
      const note = el('small', { className: 'ed-wrong', role: 'alert', hidden: true }); shown[f.k] = { input: n, note };
      n.oninput = () => { v[f.k] = f.type === 'number' && n.value !== '' ? Number(n.value) : n.value; for (const x of all) if (x === f || x.with?.includes(f.k)) if (shown[x.k] && !shown[x.k].note.hidden) wrong(x.k, check(x)); f.watch?.(n.value); changed(); };
      n.onchange = () => { if (n.value !== '' || (touched && !fresh)) wrong(f.k, check(f)); if (!fresh) keepIt(); };
      return el('label', { className: 'ed-f' + (f.half ? ' half' : '') }, el('span', {}, f.label, !f.req && f.free && el('i', { textContent: ' (freiwillig)' })), f.type === 'price' ? el('span', { className: 'ed-chf' }, 'CHF', n) : n, note, f.hint && el('small', { textContent: f.hint }));
    };
    const english = all.filter(f => f.foreign), missing = english.filter(f => v[f.k.slice(0, -2)] && !v[f.k]).length, rest = all.filter(f => f.more);
    screen(title, to, before, el('form', { className: 'ed-form', noValidate: true, onsubmit: e => { e.preventDefault(); submit(); } }, top, el('div', { className: 'ed-fields' }, all.filter(f => !f.foreign && !f.more).map(input)), rest.length ? el('details', { className: 'ed-en' }, el('summary', { textContent: moreTitle }), rest.map(input)) : null, english.length ? el('details', { className: 'ed-en', open: english.length === 1 || lang === 'en' }, el('summary', {}, 'Auf Englisch', el('small', { textContent: missing ? 'Noch nicht übersetzt. Gäste sehen den deutschen Text.' : english.some(f => v[f.k]) ? 'Übersetzt' : 'Freiwillig' })), english.map(input)) : null, more?.(v, changed), after,
      el('div', { className: 'ed-foot' + (fresh ? ' fresh' : '') }, el('button', { className: 'go', textContent: fresh || 'Fertig' }), fresh ? btn('Abbrechen', () => { form = null; redraw(); up(...to); }) : [undoAll, note])), del && el('div', { className: 'ed-del' }, btn(del.text, async () => { clearTimeout(timer); form = null; if (saved) { undo.pop(); put(part, PARTS[part](clone(base))); } const text = commit(part, d => { del.act(d); }, del.done); if (text) toast(text); up(...to); }, 'del')));
    const start = shown[all.find(f => shown[f.k])?.k]?.input; if (start && !start.value && !pressed && matchMedia('(pointer:fine)').matches) return start;
  }


  // ---- places that can be pressed in the page view, and where they lead
  function open(path) {
    const [a, b, c] = path.split('.');
    if (a in PAGE_OF && ['og', 'eg', 'buffet'].includes(a)) return b === undefined ? ['karten', a] : b === '+' ? ['karten', a, 'neu'] : c === undefined ? ['karten', a, b] : ['karten', a, b, c === '+' ? 'neu' : c];
    if (a === 'events') { const e = nowEvents()[b]; return !b ? [a] : !e || (form?.fresh && form.part === a && +b >= form.base.length) ? [a, 'neu'] : [a, kit.eventId(e)]; }
    if (a === 'partners') return b === undefined || b === '' ? [a] : [a, b === '+' ? 'neu' : b];
    if (a === 'hours') return b ? /^\d/.test(b) ? ['zeiten', 'tag', b] : ['zeiten', b] : ['zeiten'];
    if (a === 'rules') return ['regeln']; if (a === 'texts' || a === 'words') return ['text', a, b];
    if (a === 'photos') return c === '+' || c === undefined ? ['fotos'] : ['fotos', b, c];
    if (a === 'legal') return b === 'company' ? ['firma'] : b === 's' && c ? ['datenschutz', c === '+' ? 'neu' : c] : ['datenschutz'];
    return a === 'google' ? ['google', b] : ['start'];
  }
  // The first page on which each text can be seen, found once by looking through the drawn pages.
  let where; const marksOn = id => { const doc = new DOMParser().parseFromString(site(null, 'de').full(id), 'text/html'), all = n => [...n.querySelectorAll('[data-edit]')].map(x => x.dataset.edit); return { main: [...new Set(all(doc.querySelector('main')))], frame: [...new Set([...all(doc.querySelector('header')), ...all(doc.querySelector('footer'))])] }; };
  function pageOf(path) { if (!where) { where = {}; for (const [id] of PAGES) for (const m of marksOn(id).main) where[m] ??= id; } return where[path] ?? PAGE_OF[path.split('.')[0]] ?? 'home'; }
  const textInfo = path => { const [a, k] = path.split('.'); return a === 'texts' ? { name: TEXTS[k]?.name, de: data.texts[k] ?? '', en: data.texts[k + 'En'] ?? '' } : { name: WORDS[k]?.name ?? `Beschriftung, ${WORDS[k]?.group === 'all' ? 'auf jeder Seite' : pageName(WORDS[k]?.page ?? 'home')}`, de: data.words[k] || WORDS[k]?.de, en: data.words[k + 'En'] || WORDS[k]?.en }; };
  const textRow = path => { const t = textInfo(path); return row(oneLine(t.de).replace(/\{\w+\}/g, '…') || 'Noch leer', t.name, () => go(...open(path))); };

  const DISH = (price, sections) => [{ k: 'name', label: 'Name', max: 120, req: true, en: true }, price && { k: 'price', label: 'Preis', type: 'price', empty: '18.50' }, { k: 'text', label: 'Beschreibung', max: 300, long: 3, en: true, free: true }, { k: 'info', label: 'Allergene und Herkunft', max: 200, en: true, free: true }, sections.length > 1 && { k: 'to', label: 'Abschnitt', options: sections.map((s, n) => [n, s.title]) }].filter(Boolean);
  const cleanPrice = v => String(v ?? '').trim().replace(/^(CHF|Fr\.?)\s*/i, '').replace(',', '.').replace(/\.?[-–]+$/, '');
  const today = () => kit.zurichNow().day, dayKey = d => ['so', 'mo', 'di', 'mi', 'do', 'fr', 'sa'][new Date(d + 'T00:00:00Z').getUTCDay()], plus = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const spansOn = (k, d) => { const h = data.hours; return h.closed?.includes(d) ? [] : h.special?.find(s => s.day === d)?.[k] ?? h[k]?.[dayKey(d)] ?? []; };
  // Official holidays in Winterthur (canton of Zurich), as a reminder. Nothing is set by itself.
  function holidays(year) {
    const a = year % 19, b = Math.floor(year / 100), c = year % 100, e = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30, f = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - e - (c % 4)) % 7, m = Math.floor((a + 11 * e + 22 * f) / 451), n = e + f - 7 * m + 114;
    const easter = `${year}-${String(Math.floor(n / 31)).padStart(2, '0')}-${String(n % 31 + 1).padStart(2, '0')}`;
    return [[`${year}-01-01`, 'Neujahr'], [`${year}-01-02`, 'Berchtoldstag'], [plus(easter, -2), 'Karfreitag'], [plus(easter, 1), 'Ostermontag'], [`${year}-05-01`, 'Tag der Arbeit'], [plus(easter, 39), 'Auffahrt'], [plus(easter, 50), 'Pfingstmontag'], [`${year}-08-01`, 'Nationalfeiertag'], [`${year}-12-25`, 'Weihnachten'], [`${year}-12-26`, 'Stephanstag']];
  }
  const holiday = d => holidays(+d.slice(0, 4)).find(x => x[0] === d)?.[1];
  // Special days in rows; days in a row that are the same become one entry.
  function specialDays() {
    const h = data.hours, out = [], all = [...(h.closed ?? []).map(d => ({ from: d, closed: true })), ...(h.special ?? []).filter(s => !h.closed?.includes(s.day)).map(s => ({ from: s.day, og: s.og, eg: s.eg }))].sort((a, b) => a.from.localeCompare(b.from));
    for (const x of all) { const l = out.at(-1); if (l && plus(l.to, 1) === x.from && !!l.closed === !!x.closed && same([l.og, l.eg], [x.og, x.eg])) l.to = x.from; else out.push({ ...x, to: x.from }); }
    return out;
  }
  const specialText = x => x.closed ? 'Ganz geschlossen' : FLOORS.map(k => `${floorName(k)}: ${spansText(x[k])}`).join(', ');
  // Times of one day: open or closed, one or two periods, in quarter hours. get and set work on a list of [from, to].
  const QUARTERS = Array.from({ length: 96 }, (_, n) => { const m = (n * 15 + 360) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; });
  function dayTimes(label, get, set, usual) {
    const wrap = el('div', { className: 'ed-day' });
    const draw = () => {
      const list = get(), sel = (i, j, text) => { const s = el('select', { ariaLabel: `${label}, ${i ? 'zweite' : 'erste'} Zeit, ${text}`, onchange: () => { const l = get().map(x => [...x]); l[i][j] = s.value; set(l); } }, el('option', { value: '', textContent: 'Zeit' }), QUARTERS.map(t => el('option', { value: t, textContent: t }))); s.value = list[i][j]; return s; };
      wrap.replaceChildren(el('div', { className: 'ed-dayhead' }, el('b', { textContent: label }), toggle(list.length ? 'Offen' : 'Geschlossen', list.length > 0, on => { set(on ? clone(usual?.() ?? [['', '']]) : []); draw(); wrap.querySelector('input').focus(); })),
        ...list.map((_, i) => el('div', { className: 'ed-span' }, sel(i, 0, 'von'), 'bis', sel(i, 1, 'bis'), i ? btn('Entfernen', () => { set(get().slice(0, 1)); draw(); }, 'plain') : null)), ...(list.length === 1 ? [btn('Zweite Zeit am gleichen Tag', () => { set([...get(), ['', '']]); draw(); }, 'plain')] : []));
      if (list.length && wrap.extra) wrap.append(wrap.extra());
    };
    wrap.draw = draw; return wrap;
  }
  const timesWrong = l => l.some(x => !x[0] || !x[1]);

  // ---- pictures
  async function shrink(file) { // photos are made smaller here, before they are sent
    let bmp; try { bmp = await createImageBitmap(file); } catch { throw new Error(`«${file.name}» konnte nicht gelesen werden. Bitte verwenden Sie JPG oder PNG.`); }
    for (const [size, quality] of [[2000, .8], [2000, .65], [1600, .65], [1200, .6], [900, .5]]) {
      const k = Math.min(1, size / Math.max(bmp.width, bmp.height)), c = el('canvas', { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) }), x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
      const text = c.toDataURL('image/jpeg', quality).split(',')[1]; if (text.length < 900000) return text;
    }
    throw new Error(`«${file.name}» ist zu gross.`);
  }
  function pick(text, multiple, done, className = '') {
    const note = el('small', { className: 'ed-wrong', role: 'alert', hidden: true }), name = el('span', { textContent: text }), i = el('input', { type: 'file', accept: 'image/*', multiple });
    i.onchange = async () => { const files = [...i.files]; note.hidden = true; i.disabled = true; try { const ids = []; for (const f of files) { name.textContent = files.length > 1 ? `Foto ${ids.length + 1} von ${files.length} wird geladen` : 'Foto wird geladen'; ids.push((await api('POST', '/api/team/foto', { bild: await shrink(f) })).id); } if (ids.length) done(ids); } catch (e) { note.textContent = e.message; note.hidden = false; if (e.code === 'anmelden') login(); } i.disabled = false; i.value = ''; name.textContent = text; };
    return el('div', { className: 'ed-pick ' + className }, el('label', { className: 'ed-file' }, name, i), note);
  }
  const BIG = () => ({ og: [`Grosses Bild ${floorName('og')}`, 'thai-viet', 'room-og.webp', 'Am besten quer, mindestens 2000 Pixel breit. Es erscheint auch beim Zoom vom Gebäude auf die Etage.'], eg: [`Grosses Bild ${floorName('eg')}`, 'tapas-streetfood', 'room-eg.webp', 'Am besten quer, mindestens 2000 Pixel breit. Es erscheint auch beim Zoom vom Gebäude auf die Etage.'], building: ['Gebäude am Computer', 'home', 'facade.webp', 'Quer, im Format 16 zu 10. Die Etagen liegen am besten am gleichen Ort wie jetzt, sonst passen die Knöpfe nicht. Mit einem eigenen Bild gehen die Lichter nicht mehr einzeln an.'], buildingPhone: ['Gebäude auf dem Handy', 'home', 'phone.webp', 'Hoch, im Format 13 zu 24. Die Etagen liegen am besten am gleichen Ort wie jetzt.'], share: ['Bild für geteilte Links', 'home', 'share.jpg', 'Dieses Bild erscheint, wenn jemand die Website zum Beispiel auf WhatsApp teilt. Quer, etwa 1200 mal 630 Pixel.'] });

  // ---- the screens
  const ICON = { karten: 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3', zeiten: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3.5 2', fotos: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5M15.5 9h.01', events: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5', kontakt: 'M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z', regeln: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5', seiten: 'M4 5h16M4 10h16M4 15h10M4 20h7', mehr: 'M4 7h16M4 12h16M4 17h16' };
  const MENU = [['start', 'Übersicht'], ['karten', 'Speisekarten'], ['zeiten', 'Öffnungszeiten'], ['fotos', 'Fotos'], ['events', 'Events'], ['kontakt', 'Kontakt'], ['seiten', 'Seiten und Texte'], ['regeln', 'Einstellungen'], ['mehr', 'Weiteres']];
  const HOME = { text: 'seiten', firma: 'mehr', datenschutz: 'mehr', google: 'mehr', partners: 'mehr', versionen: 'mehr', offen: 'start', pruefen: '' };
  const icon = k => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), d = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); d.setAttribute('d', ICON[k]); s.append(d); return s; };
  const todayText = () => FLOORS.some(k => known(data.hours[k])) ? (today() < data.rules.from ? `Ab ${dayText(data.rules.from)}` : FLOORS.map(k => `${floorName(k)}: ${spansText(spansOn(k, today()))}`).join(', ')) : 'Noch nicht eingetragen';
  const dishes = k => data[k].reduce((n, s) => n + s.items.length, 0);
  const SCREENS = {
    start() {
      look('home'); const left = kit.openItems(drawn()), n = FLOORS.reduce((a, k) => a + dishes(k), 0), next = data.events.filter(e => e.date >= today()), SUB = { karten: n || dishes('buffet') ? `${count(n, 'Gericht', 'Gerichte')}, ${dishes('buffet')} am Buffet` : 'Noch keine Gerichte', zeiten: todayText(), fotos: count(data.photos.og.length + data.photos.eg.length, 'Foto', 'Fotos'), events: next[0] ? `${next[0].title}, ${dayText(next[0].date)}` : 'Kein Event geplant', kontakt: data.texts.phone || 'Telefon fehlt noch', seiten: 'Jeden Text auf der Website ändern', regeln: 'Plätze und Regeln für Reservationen', mehr: 'Partner, Google, Rechtliches, frühere Versionen' };
      screen('Was möchten Sie ändern?', null, el('div', { className: 'ed-tiles' }, MENU.slice(1).map(([k, name]) => el('button', { type: 'button', onclick: () => go(k) }, icon(k), el('b', { textContent: name }), el('small', { textContent: SUB[k] })))), left.length ? card('', el('div', { className: 'ed-split' }, p(`${count(left.length, 'Angabe fehlt', 'Angaben fehlen')} noch. Gäste sehen dort «folgt» oder ein Beispiel.`), btn('Ansehen', () => go('offen')))) : null);
    },
    offen() { const l = kit.openItems(drawn()); screen('Was noch fehlt', ['start'], l.length ? [p('Diese Angaben sehen Gäste noch als «folgt» oder als Beispiel.'), rows(l.map(([name, path]) => row(name, '', () => go(...open(path)))))] : p('Alles ist ausgefüllt.')); },

    // Menus: the list with prices · one dish · one section · many dishes at once
    karten([k = 'og', s, i]) {
      const menu = data[k], buffet = k === 'buffet', where = PAGE_OF[k], back = ['karten', k], at = +s, sec = menu[at];
      if (s === undefined) return cards(k);
      if (s === 'neu' || (sec && i === undefined)) {
        look(where, sec ? `${k}.${at}` : ''); return edit({ title: sec ? 'Abschnitt' : 'Neuer Abschnitt', part: k, source: sec ? { title: sec.title, titleEn: sec.titleEn } : { title: '', titleEn: '' }, back, fresh: !sec && 'Abschnitt hinzufügen', done: sec ? 'Abschnitt geändert.' : 'Abschnitt hinzugefügt.',
          fields: [{ k: 'title', label: 'Titel', max: 80, req: true, en: true }], apply: (d, v) => { if (sec) Object.assign(d[at], v); else d.push({ ...v, items: [] }); }, del: sec && menu.length > 1 && { text: sec.items.length ? `Abschnitt und ${count(sec.items.length, 'Gericht', 'Gerichte')} löschen` : 'Abschnitt löschen', act: d => d.splice(at, 1), done: 'Abschnitt gelöscht.' } });
      }
      if (s === 'liste') return many(k);
      if (!sec) return go(...back); const dish = sec.items[i], fresh = i === 'neu'; if (!dish && !fresh) return go(...back);
      look(where, fresh ? `${k}.${at}.${sec.items.length}` : `${k}.${at}.${i}`);
      return edit({ title: fresh ? 'Neues Gericht' : dish.name, part: k, source: { ...(dish ?? { name: '', nameEn: '', price: '', text: '', textEn: '', info: '', infoEn: '' }), to: at }, fields: DISH(!buffet, menu), back, fresh: fresh && 'Gericht hinzufügen', done: fresh ? 'Gericht hinzugefügt.' : 'Gericht geändert.',
        apply: (d, { to, ...v }) => { const one = { ...v, price: buffet ? null : cleanPrice(v.price) }; if (fresh) d[to].items.push(one); else if (+to === at) d[at].items[i] = one; else { d[at].items.splice(i, 1); d[to].items.push(one); } },
        more: (v, changed) => toggle('Auf der Website zeigen', !v.off, on => { if (on) delete v.off; else v.off = true; changed(); }), del: !fresh && { text: 'Gericht löschen', act: d => d[at].items.splice(i, 1), done: 'Gericht gelöscht.' } });
    },
    // Opening hours: the overview · the week of one floor · one special day or a holiday period
    zeiten([a, b]) {
      if (a === 'og' || a === 'eg') return week(a); if (a === 'tag') return special(b); look('kontakt', 'hours');
      const list = specialDays().filter(x => x.to >= today()), taken = d => data.hours.closed?.includes(d) || data.hours.special?.some(s => s.day === d), y = +today().slice(0, 4), from = today() < data.rules.from ? data.rules.from : today(), next = [...holidays(y), ...holidays(y + 1)].filter(([d]) => d >= from && !taken(d)).slice(0, 4);
      screen('Öffnungszeiten', ['start'], p('Danach richten sich die Website und die freien Zeiten für Reservationen.'),
        FLOORS.map(k => card('', el('div', { className: 'ed-split' }, h2(floorName(k)), btn('Ändern', () => go('zeiten', k), '', { ariaLabel: `Zeiten ändern, ${floorName(k)}` })), known(data.hours[k]) ? el('dl', { className: 'ed-week' }, WEEK.map(([d, name]) => [el('dt', { textContent: name }), el('dd', { textContent: spansText(data.hours[k][d]).replaceAll(' und ', '\n'), className: data.hours[k][d]?.length ? '' : 'off' })])) : p('Noch nicht eingetragen. Gäste sehen «folgt».'))),
        card('Feiertage und besondere Tage', list.length ? rows(list.map(x => row(x.to === x.from ? `${dayText(x.from)}${holiday(x.from) ? `, ${holiday(x.from)}` : ''}` : `${dayText(x.from)} bis ${dayText(x.to)}`, specialText(x), () => go('zeiten', 'tag', x.from)))) : p('Noch nichts eingetragen. An allen Tagen gelten die normalen Zeiten.'), btn('Tag oder Ferien eintragen', () => go('zeiten', 'tag', 'neu'), 'wide'),
          next.length ? [el('h3', { textContent: 'Kommende Feiertage' }), p('Ohne Eintrag gelten die normalen Zeiten.'), el('ul', { className: 'ed-list ed-hol' }, next.map(([d, name]) => el('li', {}, el('span', {}, el('b', { textContent: name }), el('small', { textContent: dayText(d) })), btn('Geschlossen', () => { toastWrong(commit('hours', h => { (h.closed ??= []).push(d); }, `${name}: geschlossen.`)); render(true); }, '', { ariaLabel: `${name}: geschlossen` }), btn('Andere Zeiten', () => go('zeiten', 'tag', d), '', { ariaLabel: `${name}: andere Zeiten` }))))] : null),
        rows(row('Zeiten des Buffets', `${data.texts.buffetDays}, ${data.texts.buffetHours}`, () => go('karten', 'buffet')), row('Einstellungen für Reservationen', 'Plätze pro Etage, Dauer, Gruppen', () => go('regeln'))));
    },
    fotos([k, n]) {
      const ph = data.photos, src = x => photo(x.id), alt = { k: 'alt', label: 'Was ist auf dem Foto?', max: 200, req: true, en: true, hint: 'Hilft blinden Gästen und Google.' }, rights = p('Verwenden Sie nur eigene Fotos oder solche mit Erlaubnis.', 'quiet');
      if (n === 'hero') {
        const [title, on, was, text] = BIG()[k], h = ph[k + 'Hero'], img = el('img', { className: 'ed-big', src: h ? src(h) : was, alt: '' }), change = pick(h ? 'Anderes Bild wählen' : 'Eigenes Bild wählen', false, ([id]) => { form = null; toastWrong(commit('photos', d => { d[k + 'Hero'] = { id, alt: h?.alt ?? (FLOORS.includes(k) ? `Blick ins Restaurant, ${floorName(k)}` : 'Das Restaurant in den Archhöfen'), altEn: h?.altEn ?? '' }; }, 'Bild übernommen.')); render(true); });
        if (k === 'building' || k === 'buildingPhone') { device = k === 'building' ? 'wide' : 'phone'; borrowed = true; ui.device.draw(); fit(); } look(on, `photos.${k === 'buildingPhone' ? 'building' : k}.hero`);
        if (h) return edit({ title, part: 'photos', source: h, fields: [alt], back: ['fotos'], before: [img, change, p(text, 'quiet'), rights], apply: (d, v) => { d[k + 'Hero'] = v; }, del: { text: 'Wieder das ursprüngliche Bild zeigen', act: d => { d[k + 'Hero'] = null; }, done: 'Das ursprüngliche Bild ist zurück.' } });
        return screen(title, ['fotos'], img, change, p(text, 'quiet'), rights, FLOORS.includes(k) ? rows(row('Beschreibung des Bildes', data.texts[k + 'Alt'], () => go('text', 'texts', k + 'Alt'))) : null);
      }
      if (k) {
        const f = ph[k]?.[n], i = +n; if (!f) return go('fotos'); look(PAGE_OF[k], `photos.${k}.${n}`); const move = to => { toastWrong(commit('photos', d => { d[k].splice(to, 0, ...d[k].splice(i, 1)); }, 'Foto verschoben.')); up('fotos', k, to); };
        return edit({ title: 'Foto', part: 'photos', source: f, fields: [alt], back: ['fotos'], before: [el('img', { className: 'ed-big', src: src(f), alt: '' }), ph[k].length > 1 ? el('div', { className: 'ed-row' }, btn('Weiter nach vorn', () => move(i - 1), '', { disabled: !i }), btn('Weiter nach hinten', () => move(i + 1), '', { disabled: i === ph[k].length - 1 })) : null], apply: (d, v) => { d[k][i] = v; }, del: { text: 'Foto löschen', act: d => d[k].splice(i, 1), done: 'Foto gelöscht.' } });
      }
      look('thai-viet'); const thumb = (title, src, act) => el('li', {}, el('button', { type: 'button', onclick: act, ariaLabel: title }, el('img', { src, alt: '', loading: 'lazy' })));
      screen('Fotos', ['start'], FLOORS.map(f => card(`Fotos ${floorName(f)}`, p(`${ph[f].length} von 12 Fotos. Sie erscheinen über der Karte.`), ph[f].length ? el('ul', { className: 'ed-thumbs' }, ph[f].map((x, i) => thumb(x.alt, src(x), () => go('fotos', f, i)))) : null, ph[f].length < 12 ? pick('Fotos hochladen', true, ids => { const from = ph[f].length; toastWrong(commit('photos', d => { d[f].push(...ids.slice(0, 12 - from).map(id => ({ id, alt: `Foto aus dem Restaurant, ${floorName(f)}`, altEn: '' }))); }, count(Math.min(ids.length, 12 - from), 'Foto hinzugefügt.', 'Fotos hinzugefügt.'))); render(true); }) : null)),
        card('Grosse Bilder', el('ul', { className: 'ed-pics' }, Object.entries(BIG()).map(([b, [title, , was]]) => el('li', {}, el('button', { type: 'button', onclick: () => go('fotos', b, 'hero') }, el('img', { src: ph[b + 'Hero'] ? src(ph[b + 'Hero']) : was, alt: '', loading: 'lazy' }), el('span', { textContent: title })))))), rights);
    },
    events([id]) {
      const list = data.events, n = list.findIndex(x => kit.eventId(x) === id), e = list[n], when = x => [dayText(x.date), x.time && x.time + (x.end ? ` bis ${x.end}` : '') + ' Uhr', x.floor && floorName(x.floor)].filter(Boolean).join(', ');
      if (id === undefined) { look('events', list.length ? 'events.0' : 'events.+'); const now = today(), one = x => row(x.title, when(x), () => go('events', kit.eventId(x))), old = list.filter(x => x.date < now); return screen('Events', ['start'], btn('Event hinzufügen', () => go('events', 'neu'), 'go wide'), rows(list.filter(x => x.date >= now).map(one)), old.length ? card('Vorbei, für Gäste nicht mehr in der Liste', rows(old.map(one))) : null, rows(row('Titel über den Events', data.texts.eventsTitle, () => go('text', 'texts', 'eventsTitle')))); }
      if (!e && id !== 'neu') return go('events'); if (!e) look('events'); else look(pressed || again ? 'events' : 'event-' + id, `events.${n}`, !pressed && !again);
      const blank = { title: '', titleEn: '', date: '', time: '', end: '', floor: '', price: '', priceEn: '', text: '', textEn: '', photo: null, book: '' }; let picture = () => {};
      // Its own photo, or the picture of the floor. The photo is described with the event's name.
      const photoField = (v, changed) => {
        const wrap = el('div', { className: 'ed-f ed-evpic' }), d = data.photos, room = () => v.floor ? d[v.floor + 'Hero'] ? photo(d[v.floor + 'Hero'].id) : `room-${v.floor}.webp` : 'facade.webp';
        picture = () => wrap.replaceChildren(el('span', { textContent: 'Foto' }), el('img', { className: 'ed-big', src: v.photo ? photo(v.photo.id) : room(), alt: '' }), v.photo ? '' : el('small', { textContent: 'Ohne eigenes Foto sehen Gäste dieses Bild.' }), pick(v.photo ? 'Anderes Foto wählen' : 'Eigenes Foto wählen', false, ([x]) => { v.photo = { id: x }; changed(); picture(); }), v.photo ? btn('Foto entfernen', () => { v.photo = null; changed(); picture(); }, 'plain') : ''); picture(); return wrap;
      };
      edit({ title: e ? e.title : 'Neuer Event', part: 'events', source: e ? { ...blank, ...e, id } : blank, back: ['events'], fresh: !e && 'Event hinzufügen', done: e ? 'Event geändert.' : 'Event hinzugefügt.', del: e && { text: 'Event löschen', act: d => d.splice(d.findIndex(x => kit.eventId(x) === id), 1), done: 'Event gelöscht.' },
        apply: (d, v) => { const x = { ...v, photo: v.photo && { id: v.photo.id, alt: v.title, altEn: v.titleEn } }; if (e) d[d.findIndex(y => kit.eventId(y) === id)] = x; else d.push(x); },
        fields: [{ k: 'title', label: 'Name', max: 120, req: true, en: true }, { k: 'date', label: 'Datum', type: 'date', req: true, is: t => /\b20\d\d$/.test(t) }, { k: 'time', label: 'Beginn', type: 'time', free: true, half: true, without: 'end', is: t => /^\d{1,2}([.:]\d\d)?\b/.test(t) }, { k: 'end', label: 'Ende', type: 'time', free: true, half: true, with: ['time'] }, { k: 'floor', label: 'Wo', options: [['', 'Beide Etagen'], ['og', floorName('og')], ['eg', floorName('eg')]], watch: () => picture() },
          { k: 'price', label: 'Preis', max: 60, en: true, free: true, hint: 'So, wie Gäste ihn lesen sollen.' }, { k: 'text', label: 'Beschreibung', max: 800, long: 5, en: true, free: true }, { k: 'photo', draw: photoField }, { k: 'book', draw: (v, changed) => toggle('Knopf zum Reservieren zeigen', v.book !== 'none', on => { v.book = on ? '' : 'none'; changed(); }) }] });
    },
    kontakt() {
      look('kontakt'); const f = k => ({ k, type: { phone: 'tel', email: 'email', instagram: 'url', facebook: 'url' }[k], label: TEXTS[k].name, max: TEXTS[k].max, req: TEXTS[k].need, hint: k === 'brand' ? TEXTS[k].hint : '', long: TEXTS[k].long ? 3 : 0, en: TEXTS[k].en, empty: { phone: '052 123 45 67', email: 'name@hyakai.ch', instagram: 'instagram.com/name', facebook: 'facebook.com/name' }[k], free: TEXTS[k].quiet }), keys = ['phone', 'email', 'instagram', 'facebook', 'street', 'city', 'place', 'brand', 'contactText'];
      edit({ title: 'Kontakt', part: 'texts', source: Object.fromEntries(keys.flatMap(k => TEXTS[k].en ? [k, k + 'En'] : [k]).map(k => [k, data.texts[k] ?? ''])), fields: keys.map(f), apply: (d, v) => { Object.assign(d, v); }, back: ['start'], done: 'Kontakt geändert.' });
    },

    // All texts: pages, then the texts of a page from top to bottom, then one text
    seiten([id]) {
      if (!id) {
        look('home'); const all = [...Object.keys(TEXTS).map(k => 'texts.' + k), ...Object.keys(WORDS).map(k => 'words.' + k)], hits = el('div'), list = el('div', {}, rows(PAGES.map(([x]) => row(pageName(x), '', () => go('seiten', x))), row('Oben und unten auf jeder Seite', 'Menü, Knöpfe und Fusszeile', () => go('seiten', 'rahmen'))));
        const find = q => { list.hidden = !!q; if (!q) return hits.replaceChildren(); const hit = all.filter(x => { const t = textInfo(x); return `${t.name} ${t.de} ${t.en}`.toLowerCase().includes(q.toLowerCase()); }).sort((a, b) => !textInfo(a).de - !textInfo(b).de); hits.replaceChildren(hit.length ? rows(hit.slice(0, 40).map(textRow)) : p('Kein Text gefunden. Versuchen Sie ein anderes Wort.')); };
        return screen('Seiten und Texte', ['start'], el('label', { className: 'ed-f' }, 'Text suchen', el('input', { type: 'search', placeholder: 'Zum Beispiel: Reservieren', oninput: e => find(e.target.value.trim()) })), hits, list);
      }
      const frame = id === 'rahmen'; if (!frame && !PAGES.some(x => x[0] === id)) return go('seiten'); look(frame ? 'home' : id);
      const GO = { og: 'Speisekarte', eg: 'Speisekarte', buffet: 'Gerichte am Buffet', hours: 'Öffnungszeiten', rules: 'Einstellungen für Reservationen', events: 'Events', partners: 'Partner', photos: 'Fotos und Bilder', legal: 'Firma und Datenschutz' }, HOMES = { og: ['karten', 'og'], eg: ['karten', 'eg'], buffet: ['karten', 'buffet'], hours: ['zeiten'], rules: ['regeln'], events: ['events'], partners: ['partners'], photos: ['fotos'], legal: id === 'impressum' ? ['firma'] : ['datenschutz'] };
      const marks = marksOn(frame ? 'home' : id), here = (frame ? marks.frame : marks.main), texts = here.filter(m => /^(texts|words)\./.test(m)), parts = [...new Set(here.map(m => m.split('.')[0]).filter(m => GO[m]))];
      const everywhere = new Set(PAGES.flatMap(([x]) => { const m = marksOn(x); return [...m.main, ...m.frame]; })), unseen = Object.entries(WORDS).filter(([k, w]) => (frame ? w.group === 'all' : w.page === id && w.group !== 'all') && !everywhere.has('words.' + k)).map(([k]) => 'words.' + k);
      screen(frame ? 'Oben und unten auf jeder Seite' : pageName(id), ['seiten'], parts.length ? card('Inhalte auf dieser Seite', rows(parts.map(k => row(GO[k], '', () => go(...HOMES[k]))))) : null, card('Texte, von oben nach unten', rows(texts.map(textRow))), unseen.length ? el('details', { className: 'ed-card' }, el('summary', { textContent: 'Texte für Google und Vorleseprogramme' }), rows(unseen.map(textRow))) : null);
    },
    text([a, k]) {
      const path = `${a}.${k}`, f = a === 'texts' ? TEXTS[k] : WORDS[k]; if (!f) return go('seiten'); const to = pressed || shows(path) ? page : pageOf(path); look(to, path); const from = history.state?.from, back = from && from[0] !== 'text' ? from : ['seiten', to];
      if (a === 'texts') return edit({ title: f.name, part: 'texts', source: { [k]: data.texts[k] ?? '', ...(f.en && { [k + 'En']: data.texts[k + 'En'] ?? '' }) }, fields: [{ k, label: 'Text', max: f.max, long: f.long ? 5 : 0, req: f.need, en: f.en, hint: f.hint, empty: f.quiet ? 'Leer: wird nicht gezeigt' : 'Leer: Gäste sehen «folgt»' }], apply: (d, v) => { Object.assign(d, v); }, back });
      const o = data.words, reset = o[k] !== f.de || o[k + 'En'] !== f.en;
      edit({ title: f.name ?? 'Beschriftung', part: 'words', source: { [k]: o[k] || f.de, [k + 'En']: o[k + 'En'] || f.en }, before: f.note ? p(f.note) : null, fields: [{ k, label: 'Text', max: f.long ? 3000 : 400, long: f.long ?? (f.de.length > 50 ? 4 : 0), en: true, req: true, hint: f.holes.length ? `${f.holes.map(h => `{${h}}`).join(', ')} füllt die Website selbst aus. Bitte so stehen lassen.` : 'Gilt überall, wo diese Beschriftung steht.' }], apply: (d, v) => { Object.assign(d, v); }, back, del: reset && { text: 'Ursprünglichen Text zurückholen', act: d => { d[k] = f.de; d[k + 'En'] = f.en; }, done: 'Der ursprüngliche Text ist zurück.' } });
    },

    // Seats and booking rules. The few that matter first.
    regeln() {
      look('reservieren', 'rules'); const NUM = (k, label, hint, more) => { const [min, max, step, name, text] = RULES[k]; return { k, label: label ?? name, type: 'number', min, max, step, hint: hint ?? text, more, req: true, half: !more }; };
      edit({ title: 'Einstellungen für Reservationen', part: 'rules', source: data.rules, back: ['start'], done: 'Einstellungen geändert.', apply: (d, v) => { Object.assign(d, v); }, before: p(own.includes('rules') ? 'Die neuen Werte gelten, sobald Sie veröffentlichen. Bestehende Reservationen bleiben.' : 'Noch nicht alle Zahlen sind bestätigt. Bitte prüfen Sie sie. Neue Werte gelten, sobald Sie veröffentlichen.'), moreTitle: 'Weitere Einstellungen',
        fields: [NUM('ogSeats', `Plätze ${floorName('og')}`), NUM('egSeats', `Plätze ${floorName('eg')}`), NUM('stayMinutes', 'So lange bleiben Gäste (Minuten)'), NUM('maxGuests'), { k: 'from', label: 'Erster Tag für Reservationen', type: 'date', req: true, half: true }, ...Object.keys(RULES).filter(k => !['ogSeats', 'egSeats', 'stayMinutes', 'maxGuests'].includes(k)).map(k => NUM(k, undefined, undefined, true))] });
    },
    mehr() {
      look('home'); screen('Weiteres', ['start'], rows(row('Partner', data.partners.length ? count(data.partners.length, 'Partner', 'Partner') : 'Noch keine, der Bereich ist ausgeblendet', () => go('partners')), row('E-Mails an Gäste', 'Bestätigung und Stornierung', () => go('seiten', 'reservation')), row('Angaben zur Firma', data.legal.company || 'Fehlt noch', () => go('firma')), row('Datenschutz', data.legal.checked ? 'Geprüft' : 'Entwurf, noch nicht geprüft', () => go('datenschutz')), row('Texte für Google', 'Titel und Beschreibung in der Suche', () => go('google')), row('Frühere Versionen', 'Zu einem älteren Stand zurückgehen', () => go('versionen'))));
    },
    partners([n]) {
      const list = data.partners, x = list[n]; if (n === undefined) { look('home', 'partners.' + (list.length ? 0 : '+')); return screen('Partner', ['mehr'], p('Ohne Partner ist der Bereich auf der Website ausgeblendet.'), btn('Partner hinzufügen', () => go('partners', 'neu'), 'go wide'), rows(list.map((q, i) => row(q.name, q.url, () => go('partners', i)))), rows(row('Titel über den Partnern', data.texts.partnersTitle, () => go('text', 'texts', 'partnersTitle')))); }
      if (!x && n !== 'neu') return go('partners'); const i = +n, move = to => { toastWrong(commit('partners', d => { d.splice(to, 0, ...d.splice(i, 1)); }, 'Partner verschoben.')); up('partners', to); }; look('home', x ? `partners.${n}` : '');
      edit({ title: x ? x.name : 'Neuer Partner', part: 'partners', source: x ?? { name: '', text: '', textEn: '', url: '' }, back: ['partners'], fresh: !x && 'Partner hinzufügen', done: x ? 'Partner geändert.' : 'Partner hinzugefügt.', before: x && list.length > 1 ? el('div', { className: 'ed-row' }, btn('Nach oben', () => move(i - 1), '', { disabled: !i }), btn('Nach unten', () => move(i + 1), '', { disabled: i === list.length - 1 })) : null, apply: (d, v) => { if (x) d[n] = v; else d.push(v); }, del: x && { text: 'Partner löschen', act: d => d.splice(n, 1), done: 'Partner gelöscht.' }, fields: [{ k: 'name', label: 'Name', max: 120, req: true }, { k: 'text', label: 'Kurzer Text', max: 300, long: 3, en: true, free: true }, { k: 'url', label: 'Website', max: 300, empty: 'www.beispiel.ch', free: true }] });
    },
    firma() { look('impressum', 'legal.company'); edit({ title: 'Angaben zur Firma', part: 'legal', source: Object.fromEntries(Object.keys(COMPANY).map(k => [k, data.legal[k]])), fields: Object.entries(COMPANY).map(([k, label]) => ({ k, label, max: 300, long: k === 'address' ? 2 : 0, empty: k === 'uid' ? 'CHE-123.456.789' : 'Leer: Gäste sehen «folgt»' })), apply: (d, v) => { Object.assign(d, v); }, back: ['mehr'], done: 'Angaben geändert.' }); },
    datenschutz([n]) {
      const l = data.legal, s = l.sections[n]; look('datenschutz', s ? `legal.s.${n}` : 'legal.checked');
      if (n === undefined) return screen('Datenschutz', ['mehr'], p('Lassen Sie den Text prüfen, bevor die Website für Gäste offen ist.'), card('', toggle('Der Text ist geprüft', l.checked, on => { toastWrong(commit('legal', d => { d.checked = on; }, on ? 'Der Hinweis «Entwurf» verschwindet.' : 'Der Hinweis «Entwurf» ist wieder da.')); render(true); })), rows(l.sections.map((x, i) => row(x.title, x.text ? oneLine(x.text).slice(0, 80) : '', () => go('datenschutz', i), x.text ? '' : 'Text fehlt'))), btn('Abschnitt hinzufügen', () => go('datenschutz', 'neu'), 'wide'));
      if (!s && n !== 'neu') return go('datenschutz');
      edit({ title: s ? s.title : 'Neuer Abschnitt', part: 'legal', source: s ?? { title: '', titleEn: '', text: '', textEn: '' }, fields: [{ k: 'title', label: 'Titel', max: 120, req: true, en: true }, { k: 'text', label: 'Text', max: 5000, long: 9, en: true }], apply: (d, v) => { if (s) d.sections[n] = v; else d.sections.push(v); }, back: ['datenschutz'], fresh: !s && 'Abschnitt hinzufügen', del: s && { text: 'Abschnitt löschen', act: d => d.sections.splice(n, 1), done: 'Abschnitt gelöscht.' } });
    },
    google([k]) {
      const slug = { og: 'thai-viet', eg: 'tapas-streetfood' }, title = x => pageName(slug[x] ?? x); if (!k) { look('home'); return screen('Texte für Google', ['mehr'], p('So erscheinen die Seiten in der Google-Suche. Was Sie nicht ausfüllen, schreibt die Website selbst.'), rows(PAGES.map(([x]) => { const g = { 'thai-viet': 'og', 'tapas-streetfood': 'eg' }[x] ?? x, o = data.google[g]; return row(pageName(x), o?.title || o?.text ? 'Eigener Text' : '', () => go('google', g)); }))); }
      const auto = l => kit.site({ c: base.c, d: { ...drawn(), google: {} }, logo: '', lang: l, siteUrl: base.c.siteUrl }).auto[k], de = auto('de'), en = auto('en'); if (!de) return go('google'); look(slug[k] ?? k);
      edit({ title: `Google: ${title(k)}`, part: 'google', source: { title: '', titleEn: '', text: '', textEn: '', ...data.google[k] }, back: ['google'], fields: [{ k: 'title', label: 'Titel', max: 90, en: true, empty: de.title, emptyEn: en.title, hint: 'Am besten höchstens 60 Zeichen.' }, { k: 'text', label: 'Beschreibung', max: 300, long: 4, en: true, empty: de.text, emptyEn: en.text, hint: 'Am besten höchstens 160 Zeichen.' }], apply: (d, v) => { d[k] = v; } });
    },
    versionen() {
      look('home'); const when = v => new Date(v.am).toLocaleString('de-CH', { dateStyle: 'long', timeStyle: 'short' });
      screen('Frühere Versionen', ['mehr'], p(versions.length ? 'Drücken Sie auf eine Version, um sie zurückzuholen. Gäste sehen sie erst, wenn Sie veröffentlichen.' : 'Nach dem ersten Veröffentlichen stehen hier die älteren Versionen.'), rows(versions.map((v, i) => row(when(v), v.geaendert.length ? 'Geändert: ' + v.geaendert.map(k => NAMES[k] ?? k).join(', ') : 'Stand vor der ersten Änderung', async () => { if (i === 0 && !changes(live, data).length) return toast('Diese Version ist schon auf der Website.'); if (await ask('Diese Version zurückholen?', `Der Stand vom ${when(v)} ersetzt alle Änderungen, die noch nicht veröffentlicht sind. Danach sehen Sie, was sich ändert.`, [['Zurückholen', 'yes', 'go'], ['Abbrechen', '']]) === 'yes') await fetchDraft('/api/team/zurueck', { id: v.id }, 'pruefen'); }, i ? '' : 'Jetzt online'))));
    },
    // Everything that will change, before and after, and the one button that puts it live.
    pruefen() {
      look(page); const all = changes(live, data), groups = [...new Set(all.map(c => c.part))];
      if (!all.length) return screen('Alles ist auf der Website', ['start'], p('Es gibt keine offenen Änderungen.'));
      const go1 = btn(`${count(all.length, 'Änderung', 'Änderungen')} veröffentlichen`, () => publish(go1), 'go wide');
      screen('Prüfen und veröffentlichen', ['start'], p('Das ändert sich für Gäste:'), groups.map(g => card('', el('div', { className: 'ed-split' }, h2(['og', 'eg', 'buffet'].includes(g) ? `Karte ${floorName(g)}` : NAMES[g]), btn('Verwerfen', () => { toastWrong(commit(g, d => { if (Array.isArray(d)) d.splice(0, d.length, ...clone(live[g])); else { for (const k in d) delete d[k]; Object.assign(d, clone(live[g])); } }, 'Verworfen.')); render(true); }, 'plain', { ariaLabel: `Änderungen verwerfen: ${NAMES[g]}` })),
        el('ul', { className: 'ed-diff' }, all.filter(c => c.part === g).map(c => el('li', {}, el('button', { type: 'button', onclick: () => go(...open(c.path)) }, el('b', { textContent: c.what }), el('span', {}, c.was != null && c.was !== 'leer' && el('del', { textContent: oneLine(c.was).slice(0, 160) }), c.was != null && c.was !== 'leer' && c.now != null && ' wird ', c.now != null && el('ins', { textContent: oneLine(c.now).slice(0, 160) })))))))), go1, p('Sie können jederzeit zu einer früheren Version zurück.', 'quiet'));
    },
  };
  const toastWrong = text => { if (text) toast(text); };
  function cards(k) {
    const menu = data[k], buffet = k === 'buffet', t = data.texts; look(PAGE_OF[k]);
    const tabs = el('div', { className: 'ed-tabs', role: 'group', ariaLabel: 'Karte wählen' }, ['og', 'eg', 'buffet'].map(x => btn(floorName(x), () => go('karten', x), '', { ariaPressed: String(x === k) })));
    const shift = (fn, message) => { toastWrong(commit(k, fn, message)); render(true); }, arrows = (n, last, move, name) => el('span', { className: 'ed-arrows' }, btn('↑', () => move(-1), '', { disabled: !n, ariaLabel: `${name} nach oben` }), btn('↓', () => move(1), '', { disabled: n === last, ariaLabel: `${name} nach unten` }));
    const swap = (l, n, by) => { [l[n], l[n + by]] = [l[n + by], l[n]]; };
    const line = (d, s, i) => {
      const note = el('small', { className: 'ed-wrong', role: 'alert', hidden: true }), price = el('input', { value: d.price ?? '', inputMode: 'decimal', placeholder: 'Preis', autocomplete: 'off', ariaLabel: `Preis von ${d.name}` });
      price.onkeydown = e => { if (e.key === 'Enter') price.blur(); };
      price.onchange = () => { const v = cleanPrice(price.value), wrong = commit(k, m => { m[s].items[i].price = v; }, `${d.name}: ${v ? 'CHF ' + Number(v).toFixed(2) : 'ohne Preis'}`); note.textContent = wrong; note.hidden = !wrong; price.setAttribute('aria-invalid', String(!!wrong)); if (!wrong) price.value = data[k][s].items[i].price ?? ''; };
      return el('li', { className: d.off ? 'off' : '' }, el('button', { type: 'button', className: 'ed-item', onclick: () => go('karten', k, s, i) }, el('span', {}, el('b', { textContent: d.name }), el('small', { textContent: [d.off && 'Ausgeblendet', d.text].filter(Boolean).join(', ') || (buffet ? '' : 'Ohne Beschreibung') }))),
        sorting ? arrows(i, menu[s].items.length - 1, by => shift(m => swap(m[s].items, i, by)), d.name) : [buffet ? null : el('label', { className: 'ed-price' }, 'CHF', price), btn(d.off ? 'Zeigen' : 'Ausblenden', () => shift(m => { const x = m[s].items[i]; if (x.off) delete x.off; else x.off = true; }, d.off ? `${d.name} ist wieder sichtbar.` : `${d.name} ist ausgeblendet.`), 'plain', { ariaLabel: `${d.name} ${d.off ? 'zeigen' : 'ausblenden'}` })], note);
    };
    const BUFFET = ['buffetDays', 'buffetHours', 'buffetPrice', 'buffetReserve'];
    screen('Speisekarten', ['start'], tabs, buffet ? card('Angaben zum Buffet', rows(BUFFET.map(x => row(TEXTS[x].name, t[x] || 'Fehlt noch', () => go('text', 'texts', x))))) : null,
      el('div', { className: 'ed-split ed-tools' }, btn('Mehrere Gerichte einfügen', () => go('karten', k, 'liste')), btn(sorting ? 'Fertig sortiert' : 'Reihenfolge ändern', () => { sorting = !sorting; render(true); }, '', { ariaPressed: String(sorting) })),
      menu.map((s, n) => card('', el('div', { className: 'ed-split' }, h2(s.title), sorting ? arrows(n, menu.length - 1, by => shift(m => swap(m, n, by)), s.title) : btn('Titel ändern', () => go('karten', k, n), 'plain', { ariaLabel: `Titel ändern: ${s.title}` })), s.items.length ? el('ul', { className: 'ed-list ed-dishes' + (buffet ? ' buffet' : '') }, s.items.map((d, i) => line(d, n, i))) : p('Noch keine Gerichte.'), sorting ? null : btn('Gericht hinzufügen', () => go('karten', k, n, 'neu'), 'wide'))),
      btn('Neuen Abschnitt hinzufügen', () => go('karten', k, 'neu'), 'wide'), buffet ? null : rows(['About'].map(x => row(TEXTS[k + x].name, oneLine(t[k + x]), () => go('text', 'texts', k + x))), ['origin', 'allergens'].map(x => row(TEXTS[x].name, oneLine(t[x]) || 'Fehlt noch', () => go('text', 'texts', x)))));
  }
  function many(k) {
    const buffet = k === 'buffet', menu = data[k]; look(PAGE_OF[k]);
    const read = v => v.split('\n').map(l => l.split(/[;\t]/).map(x => x.trim())).filter(l => l.some(Boolean)).map(([name, a = '', ...rest]) => buffet ? { name, price: null, text: [a, ...rest].filter(Boolean).join(', ') } : { name, price: cleanPrice(a), text: rest.filter(Boolean).join(', ') });
    const out = el('div', { className: 'ed-read', role: 'status' }), show = v => { const l = read(v); out.replaceChildren(...(l.length ? [p(`${count(l.length, 'Gericht', 'Gerichte')} erkannt:`), el('ul', { className: 'ed-diff' }, l.map(d => { const bad = PARTS[k]([{ title: 'x', items: [d] }]); return el('li', { className: typeof bad === 'string' ? 'bad' : '' }, el('b', { textContent: d.name || 'Ohne Namen' }), el('span', { textContent: typeof bad === 'string' ? bad.replace('In «x»', 'Hier') : [d.price && 'CHF ' + Number(d.price).toFixed(2), d.text].filter(Boolean).join(', ') })); }))] : [])); };
    edit({ title: 'Mehrere Gerichte einfügen', part: k, source: { to: 0, list: '' }, back: ['karten', k], fresh: 'Gerichte hinzufügen', done: 'Gerichte hinzugefügt.', before: p(buffet ? 'Ein Gericht pro Zeile: Name; Beschreibung. Sie können auch Zeilen aus Excel einfügen.' : 'Ein Gericht pro Zeile: Name; Preis; Beschreibung. Sie können auch Zeilen aus Excel einfügen.'),
      fields: [{ k: 'to', label: 'In den Abschnitt', options: menu.map((s, n) => [n, s.title]) }, { k: 'list', label: 'Gerichte', long: 8, req: true, watch: show, empty: buffet ? 'Beispielgericht; kurze Beschreibung' : 'Beispielgericht; 18.50; kurze Beschreibung' }], apply: (d, v) => { const l = read(v.list); if (v.list !== 'x') d[v.to].items.push(...l); }, after: out });
  }
  function week(k) {
    look('kontakt', 'hours'); const other = k === 'og' ? 'eg' : 'og';
    edit({ title: `Zeiten ${floorName(k)}`, part: 'hours', source: Object.fromEntries(WEEK.map(([d]) => [d, data.hours[k]?.[d] ?? []])), back: ['zeiten'], done: 'Öffnungszeiten geändert.', apply: (d, v) => { d[k] = clone(v); }, fields: [{ k: 'week', draw: (v, changed) => {
      const days = WEEK.map(([d, name], n) => { const w = dayTimes(name, () => v[d], l => { v[d] = l; changed(); }, () => WEEK.slice(0, n).map(x => v[x[0]]).findLast(l => l.length && !timesWrong(l)));
        // The same times for other days, with one press each.
        w.extra = () => el('details', { className: 'ed-copy' }, el('summary', { textContent: 'Gleiche Zeiten auch für' }), el('div', { className: 'ed-row' }, WEEK.map(([x, text], i) => x === d ? null : btn(text, e => { v[x] = clone(v[d]); changed(); days[i].draw(); e.target.ariaPressed = 'true'; }, '', { ariaPressed: String(same(v[x], v[d])) })))); return w; });
      days.forEach(w => w.draw()); return el('div', {}, known(data.hours[other]) ? btn(`Zeiten von ${floorName(other)} übernehmen`, () => { for (const [d] of WEEK) v[d] = clone(data.hours[other][d] ?? []); days.forEach(w => w.draw()); changed(); }) : null, days);
    } }] });
  }
  function special(d) {
    look('kontakt', 'hours'); const old = specialDays().find(x => d >= x.from && d <= x.to), from = old?.from ?? (d === 'neu' ? '' : d), usual = (k, day) => clone(data.hours[k]?.[dayKey(day)] ?? []);
    const source = { from, to: old && old.to !== old.from ? old.to : '', closed: old ? !!old.closed : d === 'neu', og: old?.og ?? (from ? usual('og', from) : []), eg: old?.eg ?? (from ? usual('eg', from) : []) };
    edit({ title: old ? (old.to === old.from ? dayText(old.from) : 'Ferien') : from ? holiday(from) ?? dayText(from) : 'Tag oder Ferien eintragen', part: 'hours', source, back: ['zeiten'], fresh: !old && 'Eintragen', done: old ? 'Geändert.' : 'Eingetragen.',
      fields: [{ k: 'from', label: 'Datum', type: 'date', req: true, half: true }, { k: 'to', label: 'Bis und mit', type: 'date', free: true, half: true, test: v => v.to && v.from && v.to < v.from ? 'Das Ende liegt vor dem Beginn.' : '', hint: 'Nur bei mehreren Tagen, zum Beispiel Ferien.' }, { k: 'closed', draw: (v, changed) => {
        const wrap = el('fieldset', { className: 'ed-choice' }), draw = () => { const opt = (on, text) => { const r = el('input', { type: 'radio', name: 'closed', checked: v.closed === on, onchange: () => { v.closed = on; if (!on && !v.og.length && !v.eg.length && v.from) for (const k of FLOORS) v[k] = usual(k, v.from); changed(); draw(); wrap.querySelector(`input:checked`).focus(); } }); return el('label', {}, r, text); };
          wrap.replaceChildren(el('legend', { textContent: 'Was gilt an diesem Tag?' }), opt(true, 'Ganz geschlossen'), opt(false, 'Andere Zeiten, oder nur eine Etage offen'), ...(v.closed ? [] : FLOORS.map(k => { const w = dayTimes(floorName(k), () => v[k], l => { v[k] = l; changed(); }); w.draw(); return w; }))); };
        draw(); return wrap;
      } }],
      apply: (h, v) => {
        const drop = (a, b) => { h.closed = (h.closed ?? []).filter(x => x < a || x > b); h.special = (h.special ?? []).filter(s => s.day < a || s.day > b); }; if (old) drop(old.from, old.to); if (!v.from) return;
        const end = v.to && v.to > v.from ? v.to : v.from; drop(v.from, end); for (let x = v.from, n = 0; x <= end && n < 101; x = plus(x, 1), n++) if (v.closed) h.closed.push(x); else h.special.push({ day: x, og: clone(v.og), eg: clone(v.eg) });
      }, del: old && { text: 'Eintrag löschen, normale Zeiten', act: h => { h.closed = h.closed.filter(x => x < old.from || x > old.to); h.special = h.special.filter(s => s.day < old.from || s.day > old.to); }, done: 'Es gelten wieder die normalen Zeiten.' } });
  }
  async function fetchDraft(path, body, to) { await save(); await saving; try { take(await api('POST', path, body)); undo = []; status(); load(); go(to); } catch (e) { toast(e.message); if (e.code === 'anmelden') login(); } }
  async function publish(button) {
    button.disabled = true; if (!await save()) { button.disabled = false; return toast(trouble); }
    try {
      const d = await api('POST', '/api/team/veroeffentlichen', { stand }), late = d.ausserhalb; take(d); undo = []; window.hyakaiStale = true; status(); redraw(); full(false);
      screen('Veröffentlicht', null, p(preview ? 'Die Änderungen sind auf diesem Gerät sichtbar.' : 'Gäste sehen die Änderungen jetzt auf der Website.'), late.length ? card(late.length === 1 ? 'Eine Reservation passt nicht mehr' : `${late.length} Reservationen passen nicht mehr`, p('Bitte informieren Sie die Gäste. Die Reservationen bleiben bestehen, bis Sie sie ändern.'), el('ul', {}, late.map(textContent => el('li', { textContent }))), btn('Zu den Reservationen', () => { location.href = box.dataset.team; })) : null, btn('Zur Übersicht', () => up('start'), 'go wide'));
      ui.main.querySelector('h1').focus();
    } catch (e) { button.disabled = false; if (e.code === 'anmelden') return login(); if (e.code === 'version') { await reload(); return ask('Jemand anderes hat gleichzeitig etwas geändert', 'Bitte prüfen Sie die Liste noch einmal und veröffentlichen Sie dann.', [['Verstanden', null, 'go']]); } toast(e.message); }
  }
  // Pressed in the page view: the right form opens. A text that stands there as it is can be typed over right on the page.
  async function press({ edit: path, text }) {
    let to = open(device === 'phone' ? path.replace('photos.building.', 'photos.buildingPhone.') : path); if (path === 'hours' && FLOORS.includes(PAGES.find(x => x[0] === page)?.[1])) to = ['zeiten', PAGES.find(x => x[0] === page)?.[1]];
    const small = box.classList.contains('see'), again = form && same(route.map(String), to.map(String)); pressed = true;
    try { if (again) { chosen = path; send({ select: path }); } else if (!await go(...to)) return; } finally { pressed = false; }
    if (small) { fromView = true; full(false); }
    if (form?.aim(text ?? '') && !small) send({ type: true });
  }
  let borrowed = false; // the page view was switched for a picture of the building; it goes back afterwards
  let again = false; // drawn once more on the same screen: the page view stays where it is
  function render(stay) {
    again = !!stay;
    if (borrowed) { borrowed = false; device = 'phone'; ui.device.draw(); fit(); }
    form = null; const at = ui.main.scrollTop, [name, ...rest] = route.length ? route : ['start'], focus = stay && document.activeElement?.ariaLabel;
    const input = (SCREENS[name] ?? SCREENS.start)(rest); const home = name in HOME ? HOME[name] : name; ui.nav.querySelectorAll('button').forEach(b => { if (b.dataset.to === home) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    status(); box.classList.toggle('form', !!form); box.classList.toggle('home', name === 'start');
    if (stay) { ui.main.scrollTop = at; if (focus) [...ui.main.querySelectorAll('[aria-label]')].find(x => x.ariaLabel === focus && !x.disabled)?.focus({ preventScroll: true }); } else { ui.main.scrollTop = 0; (input instanceof Element ? input : ui.main.querySelector('h1')).focus({ preventScroll: true }); }
  }

  // ---- start
  function build() {
    const pair = (label, all, now, set) => { const d = el('div', { className: 'ed-pair', role: 'group', ariaLabel: label }); d.draw = () => d.replaceChildren(...all.map(([v, text, name]) => btn(text, () => { set(v); d.draw(); }, '', { ariaPressed: String(v === now()), ariaLabel: name ?? text }))); d.draw(); return d; };
    ui = { nav: el('nav', { className: 'ed-nav', ariaLabel: 'Website bearbeiten' }, MENU.map(([k, name]) => btn(name, () => go(k), '', { data: { to: k } }))), main: el('div', { className: 'ed-main' }), view: el('div', { className: 'ed-view' }), frame: el('iframe', { title: 'Vorschau. Drücken Sie auf das, was Sie ändern möchten.' }), state: el('p', { role: 'status' }), go: btn('', null, 'go'), toast: el('div', { className: 'ed-toast', role: 'status', hidden: true }), shut: btn('Vorschau schliessen', () => full(false), 'ed-shut') };
    ui.page = el('select', { ariaLabel: 'Seite in der Vorschau', onchange: e => { chosen = ''; page = e.target.value; load(); } }, PAGES.map(([v]) => el('option', { value: v, textContent: pageName(v) })));
    ui.lang = pair('Sprache der Vorschau', [['de', 'DE', 'Deutsch'], ['en', 'EN', 'Englisch']], () => lang, v => { lang = v; load(); });
    ui.device = pair('Ansicht', [['phone', 'Handy'], ['wide', 'Computer']], () => device, v => { device = v; fit(); });
    ui.bar = el('div', { className: 'ed-bar' }, ui.state, btn('Vorschau', () => full(true), 'ed-look'), ui.go); ui.view.append(ui.frame);
    box.append(el('div', { className: 'ed-body' }, ui.nav, ui.main, el('div', { className: 'ed-see', role: 'region', ariaLabel: 'Vorschau' }, el('div', { className: 'ed-seebar' }, ui.shut, ui.page, ui.lang, ui.device), p('Drücken Sie auf einen Text und schreiben Sie direkt auf der Seite.', 'ed-tip'), ui.view)), ui.toast, ui.bar);
    new ResizeObserver(fit).observe(ui.view);
    addEventListener('message', e => {
      if (e.source !== ui.frame.contentWindow || e.data?.hyakai !== 'frame') return; const m = e.data;
      if (m.ready) { ready = true; draw(); send({ select: chosen, show: !!chosen }); }
      else if (m.edit) press(m);
      else if (m.typed !== undefined) form?.type(m.typed); else if (m.typedEnd) form?.type(null);
      else if (m.page && (m.page.startsWith('event-') || PAGES.some(x => x[0] === m.page.split('?')[0]))) { chosen = ''; page = m.page.split('?')[0]; load(); } else if (m.lang) { lang = m.lang; ui.lang.draw(); load(); }
    });
    addEventListener('popstate', async e => {
      const to = e.state?.editor; if (!to || box.closest('[hidden]')) return; fromView &&= false;
      if (form?.unsaved()) { history.pushState({ editor: route, from: to }, ''); if (!await leave()) return; history.replaceState({ editor: to }, ''); }
      route = to; keep(to); full(false); render(); ui.main.scrollTop = places[JSON.stringify(to)] ?? 0;
    });
    addEventListener('keydown', e => { if (e.key === 'Escape' && box.classList.contains('see')) full(false); });
    addEventListener('online', () => { if (dirty.size) save(); });
    addEventListener('beforeunload', e => { if (!preview && (form?.unsaved() || dirty.size)) e.preventDefault(); });
    const out = document.getElementById('staff-out'); if (out) out.onclick = async () => { if (!await leave() || !await save()) return; try { await api('POST', '/api/team/logout', {}); } catch { /* the login page shows it */ } location.href = box.dataset.team; };
  }
  async function start() {
    const wait = document.getElementById('ed-wait');
    try { take(await api('GET', '/api/team/inhalt')); } catch (e) { wait.textContent = e.code === 'anmelden' ? 'Bitte melden Sie sich an.' : e.message; if (e.code === 'anmelden') login(); return; }
    wait.hidden = true; undo = []; if (!ui) build(); let was; try { was = JSON.parse(sessionStorage.getItem('hyakai-editor')); } catch { /* the overview */ }
    route = Array.isArray(was) && Object.hasOwn(SCREENS, was[0]) ? was : ['start']; history.replaceState({ editor: route }, ''); status(); fit(); render();
  }
  if (preview) { addEventListener('hyakai:view', e => { if (e.detail === 'karte') start(); }); if (location.hash === '#karte') start(); } else start();
}
