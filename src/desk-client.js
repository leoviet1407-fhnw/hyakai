// The team's reservation page: who comes on a day, when, and how many. What guests typed is always set as text, never as HTML. The rules live on the server (desk.js).
{
  const WORDS = { // key: [German, English]
    title: ['Reservationen', 'Reservations'], password: ['Passwort', 'Password'], login: ['Anmelden', 'Log in'], today: ['Heute', 'Today'], date: ['Datum', 'Date'], dayBack: ['Tag zurück', 'Day back'], dayNext: ['Tag vor', 'Day forward'],
    add: ['Reservation eintragen', 'Add reservation'], search: ['Suchen', 'Search'], asks: ['Gruppenanfragen ({n})', 'Group requests ({n})'], block: ['Online sperren', 'Block online'], rules: ['Einstellungen', 'Settings'],
    P: ['{n} Personen', '{n} guests'], P1: ['1 Person', '1 guest'], empty: ['Keine Reservationen.', 'No reservations.'], shut: ['Geschlossen.', 'Closed.'], blocked: ['Online gesperrt: {t}', 'Blocked online: {t}'], hasNote: ['Notiz', 'Note'],
    close: ['Schliessen', 'Close'], edit: ['Ändern', 'Change'], cancel: ['Stornieren', 'Cancel reservation'], cancelSure: ['Wirklich stornieren?', 'Really cancel?'], cancelMail: ['Der Gast bekommt eine E-Mail.', 'The guest gets an email.'], cancelCall: ['Der Gast hat keine E-Mail angegeben. Bitte rufen Sie an.', 'The guest gave no email address. Please call.'], keep: ['Behalten', 'Keep it'], cancelled: ['Storniert', 'Cancelled'], isCancelled: ['{name}: storniert.', '{name}: cancelled.'], back: ['Doch nicht storniert', 'Undo the cancellation'],
    wish: ['Wunsch des Gastes', 'Guest\'s request'], note: ['Notiz', 'Note'], source: ['Eingetragen {when}, {how}', 'Added {when}, {how}'], q_online: ['online', 'online'], q_team: ['vom Team', 'by the team'], english: ['Gast spricht Englisch', 'Guest speaks English'],
    newTitle: ['Neue Reservation', 'New reservation'], editTitle: ['Reservation ändern', 'Change reservation'], floor: ['Etage', 'Floor'], time: ['Zeit', 'Time'], people: ['Personen', 'Guests'], less: ['Weniger', 'Fewer'], moreP: ['Mehr', 'More'],
    name: ['Name', 'Name'], phone: ['Telefon', 'Phone'], email: ['E-Mail (freiwillig)', 'Email (optional)'], noteOpt: ['Notiz (freiwillig)', 'Note (optional)'], lang: ['Sprache für E-Mails', 'Language for emails'], sendNew: ['Bestätigung per E-Mail senden', 'Send a confirmation by email'], sendEdit: ['Änderung per E-Mail senden', 'Send the change by email'], save: ['Speichern', 'Save'], saved: ['Gespeichert.', 'Saved.'], anyway: ['Trotzdem speichern', 'Save anyway'], done: ['{name}, {t}, {p}: gespeichert.', '{name}, {t}, {p}: saved.'],
    w_zu: ['Um diese Zeit ist die Etage geschlossen.', 'The floor is closed at this time.'], w_voll: ['Um diese Zeit ist die Etage voll.', 'The floor is full at this time.'],
    e_version: ['Jemand anderes hat das inzwischen geändert. Bitte schliessen Sie das Fenster und öffnen Sie es neu.', 'Someone else has changed this in the meantime. Please close this and open it again.'], e_name: ['Bitte geben Sie einen Namen an.', 'Please enter a name.'], e_email: ['Bitte prüfen Sie die E-Mail-Adresse.', 'Please check the email address.'], e_passwort: ['Das Passwort stimmt nicht.', 'The password is wrong.'], e_datum: ['Bitte prüfen Sie das Datum.', 'Please check the date.'], e_zeit: ['Bitte prüfen Sie die Zeit.', 'Please check the time.'], e_personen: ['Bitte geben Sie die Personenzahl an.', 'Please enter the number of guests.'], 'e_zu-viele': ['Zu viele Versuche. Bitte warten Sie ein paar Minuten.', 'Too many attempts. Please wait a few minutes.'], e_anmelden: ['Bitte melden Sie sich an.', 'Please log in.'], e_server: ['Das hat nicht geklappt. Bitte versuchen Sie es noch einmal.', 'That did not work. Please try again.'],
    offline: ['Keine Verbindung. Sie sehen den Stand von {t}.', 'No connection. This is the state at {t}.'], offlineNow: ['Keine Verbindung. Bitte versuchen Sie es noch einmal.', 'No connection. Please try again.'], show: ['Ansehen', 'Show'], newOnline: ['Neue Reservation: {name}, {t}, {p}', 'New reservation: {name}, {t}, {p}'],
    findAsk: ['Name, Telefon oder E-Mail', 'Name, phone or email'], findNone: ['Nichts gefunden.', 'Nothing found.'], asksTitle: ['Gruppenanfragen', 'Group requests'], asksNone: ['Keine offenen Anfragen.', 'No open requests.'], closeAsk: ['Erledigt', 'Done'], anyFloor: ['Etage offen', 'Any floor'],
    blockTitle: ['Online-Reservationen sperren', 'Block online reservations'], blockHint: ['Gäste können in dieser Zeit nicht online reservieren. Das Team kann weiter eintragen, und bestehende Reservationen bleiben.', 'Guests cannot book online for this time. The team can still add guests, and existing reservations stay.'], allDay: ['Ganzer Tag', 'Whole day'], from: ['Von', 'From'], to: ['Bis', 'To'], reason: ['Grund (nur fürs Team)', 'Reason (team only)'], doBlock: ['Sperren', 'Block'], unblock: ['Wieder öffnen', 'Open again'], bothFloors: ['Beide Etagen', 'Both floors'],
    firstDay: ['Erster Tag für Reservationen', 'First day for reservations'], backTo: ['Zurück zu den Reservationen', 'Back to reservations'], seats: ['{f}: Plätze', '{f}: seats'], seatsHint: ['So viele Gäste haben gleichzeitig Platz.', 'How many guests fit at the same time.'],
  };
  const RULES = { // name and hint; the limits are checked on the server (rules.js)
    maxGuests: ['Grösste Gruppe online (Personen)', 'Largest group online (guests)', 'Grössere Gruppen schicken eine Anfrage.', 'Larger groups send a request.'], stayMinutes: ['Gäste bleiben (Minuten)', 'Guests stay for (minutes)', 'Danach sind ihre Plätze wieder frei. In Schritten von 15.', 'After that their seats are free again. In steps of 15.'], lastStartBeforeClose: ['Letzte Reservation (Minuten vor Schluss)', 'Last reservation (minutes before closing)', 'In Schritten von 15.', 'In steps of 15.'],
    leadMinutes: ['Online bis (Minuten vorher)', 'Online until (minutes before)', 'So kurzfristig geht es online noch.', 'How late guests can still book online.'], daysAhead: ['Online ab (Tage im Voraus)', 'Online from (days ahead)', '', ''], cancelHours: ['Stornieren bis (Stunden vorher)', 'Cancel until (hours before)', 'Bis dann können Gäste selbst stornieren.', 'Until then guests can cancel themselves.'], remindDays: ['Erinnerung per E-Mail (Tage vorher)', 'Email reminder (days before)', '0: keine Erinnerung.', '0: no reminder.'], keepMonths: ['Alte Reservationen löschen nach (Monaten)', 'Delete old reservations after (months)', 'Name, Kontakt und Notizen werden gelöscht.', 'Names, contacts and notes are deleted.'],
  };
  const FLOORS = ['og', 'eg'], store = { get: k => { try { return localStorage.getItem('desk-' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('desk-' + k, v); } catch { /* private mode */ } } };
  let en = (store.get('lang') ?? document.documentElement.lang) === 'en';
  const t = (k, v = {}) => WORDS[k][en ? 1 : 0].replace(/\{(\w+)\}/g, (_, x) => v[x] ?? '');
  const $ = id => document.getElementById(id), root = $('desk');
  const el = (tag, props = {}, ...kids) => { const { aria, ...p } = props, n = Object.assign(document.createElement(tag), p); for (const [k, v] of Object.entries(aria ?? {})) n.setAttribute('aria-' + k, v); n.append(...kids.flat(9).filter(k => k != null && k !== false && k !== '')); return n; };
  const btn = (label, onclick, className = 'btn line', more = {}) => el('button', { type: 'button', className, onclick, ...more }, label);
  const time = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const plus = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const nice = (day, o) => new Intl.DateTimeFormat(en ? 'en-GB' : 'de-CH', { timeZone: 'UTC', ...o }).format(new Date(day + 'T00:00:00Z')), long = day => nice(day, { weekday: 'long', day: 'numeric', month: 'long' });
  const P = n => n === 1 ? t('P1') : t('P', { n }), on = r => r.status === 'bestaetigt';
  const span = s => s.von <= 0 && s.bis >= 1440 ? t('allDay') : `${time(s.von)} ${en ? 'to' : 'bis'} ${s.bis >= 2880 ? '24:00' : time(s.bis)}`;
  const contact = (phone, email) => (phone || email) && el('div', { className: 'contact' }, phone && el('a', { href: 'tel:' + phone.replace(/[^\d+]/g, '') }, phone), email && el('a', { href: 'mailto:' + encodeURIComponent(email).replace('%40', '@') }, email));

  let data, day, seen, turn = 0;
  const send = window.deskApi ?? ((m, p, b) => fetch(p, { method: m, ...(b && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }) }));
  async function api(m, p, b) {
    let r, d; try { r = await send(m, p, b); d = await r.json(); } catch { throw Object.assign(new Error(t('offlineNow')), { code: 'offline' }); }
    if (r.ok) return d;
    if (d.code === 'anmelden') { $('d-app').hidden = $('d-set').hidden = true; $('d-login').hidden = false; $('d-sheet').close(); }
    throw Object.assign(new Error(WORDS['e_' + d.code] ? t('e_' + d.code) : d.warnungen ? d.warnungen.map(w => t('w_' + w)).join(' ') : d.fehler), { code: d.code });
  }
  let toastTimer;
  function toast(words, label, act) {
    const box = $('d-toast'), shut = () => box.classList.remove('show'); clearTimeout(toastTimer);
    box.replaceChildren(el('p', {}, words), ...(label ? [btn(label, () => { shut(); act(); }, 'plain')] : [])); box.classList.add('show'); toastTimer = setTimeout(shut, label ? 9000 : 5000);
  }

  // ---- the day
  async function load() {
    const mine = ++turn, asked = day;
    try {
      const d = await api('GET', '/api/team/tag?datum=' + (asked ?? '2000-01-01'));
      if (!asked) { day = d.jetzt.day < d.ab ? d.ab : d.jetzt.day; return load(); } // first visit: today, or the opening day
      if (mine !== turn) return;
      const fresh = seen?.day === asked ? d.reservationen.filter(r => r.quelle === 'online' && on(r) && !seen.ids.has(r.id)) : [];
      seen = { day: asked, ids: new Set(d.reservationen.map(r => r.id)) }; data = d;
      $('d-login').hidden = true; if ($('d-set').hidden) $('d-app').hidden = false; $('d-off').hidden = true;
      if (fresh.length) { const r = fresh[0]; toast(t('newOnline', { name: r.name, t: r.zeit, p: P(r.personen) }), t('show'), () => detail(r)); }
      draw();
    } catch (e) {
      if (e.code === 'anmelden') return;
      if (data) { $('d-off').hidden = false; $('d-off').textContent = e.code === 'offline' ? t('offline', { t: time(data.jetzt.min) }) : e.message; } else { $('d-login').hidden = false; $('d-login').querySelector('.err').textContent = e.message; }
    }
  }
  const go = d => { day = d; return load(); };
  function draw() {
    root.lang = en ? 'en' : 'de';
    root.querySelectorAll('[data-t]').forEach(n => { n.textContent = t(n.dataset.t); }); root.querySelectorAll('[data-l]').forEach(n => n.setAttribute('aria-label', t(n.dataset.l)));
    $('d-title').textContent = long(data.datum); $('d-date').value = data.datum; $('d-today').hidden = data.datum === data.jetzt.day; $('d-lang').textContent = en ? 'Deutsch' : 'English'; $('d-asks').textContent = t('asks', { n: data.anfragen }); $('d-asks').hidden = !data.anfragen;
    $('d-list').replaceChildren(...FLOORS.map(k => {
      const f = data.etagen[k], rs = data.reservationen.filter(r => r.etage === k && on(r)), stops = data.sperren.filter(s => !s.etage || s.etage === k);
      return el('section', {}, el('h2', {}, f.name, el('span', {}, P(rs.reduce((n, r) => n + r.personen, 0)))), stops.map(s => el('p', { className: 'late' }, t('blocked', { t: span(s) }))),
        rs.length ? el('ul', {}, rs.map(r => el('li', {}, btn([el('b', {}, r.zeit), el('span', { className: 'who' }, r.name, (r.wuensche || r.notiz) && el('small', {}, t('hasNote'))), el('b', {}, String(r.personen))], () => detail(r), 'r', { aria: { label: `${r.zeit}, ${r.name}, ${P(r.personen)}${r.wuensche || r.notiz ? ', ' + t('hasNote') : ''}` } })))) : el('p', { className: 'empty' }, f.zeiten.length ? t('empty') : t('shut')));
    }));
  }

  // ---- panels
  const sheet = $('d-sheet');
  function show(title, ...kids) {
    sheet.replaceChildren(el('div', { className: 'top' }, el('h2', {}, title), btn(t('close'), () => sheet.close(), 'plain')), ...kids.flat(9).filter(Boolean));
    if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0;
  }
  sheet.addEventListener('click', e => { if (e.target === sheet && e.clientX < sheet.getBoundingClientRect().left) sheet.close(); });

  function detail(r) {
    const when = new Date(r.am).toLocaleString(en ? 'en-GB' : 'de-CH', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' }), box = el('div', { className: 'btns' }), err = el('p', { className: 'err', role: 'alert' });
    const act = async (path, body, words) => { try { await api('POST', path, body); sheet.close(); toast(words); } catch (e) { err.textContent = e.message; return e.code; } load(); };
    const back = async sure => { if (await act('/api/team/aendern', { id: r.id, rev: r.rev, status: 'bestaetigt', ...(sure && { trotzdem: true }) }, t('done', { name: r.name, t: r.zeit, p: P(r.personen) })) === 'sicher') box.replaceChildren(btn(t('anyway'), () => back(true), 'btn dark')); };
    // Cancelling takes two steps, because the guest gets a message.
    const first = () => box.replaceChildren(...(on(r) ? [btn(t('edit'), () => form(r), 'btn'), btn(t('cancel'), () => box.replaceChildren(el('div', {}, el('p', { className: 'lab' }, t('cancelSure')), el('p', {}, t(r.email ? 'cancelMail' : 'cancelCall'))), btn(t('cancel'), () => act('/api/team/stornieren', { id: r.id }, t('isCancelled', { name: r.name })), 'btn'), btn(t('keep'), first)))] : [btn(t('back'), () => back())]));
    first();
    show(r.name, !on(r) && el('p', { className: 'late' }, t('cancelled')), el('p', { className: 'facts' }, `${r.zeit}, ${P(r.personen)}`), el('p', {}, `${long(r.datum)}, ${data.etagen[r.etage].name}`), contact(r.telefon, r.email), r.lang === 'en' && el('p', {}, t('english')),
      r.wuensche && [el('h3', {}, t('wish')), el('p', { className: 'quote' }, r.wuensche)], r.notiz && [el('h3', {}, t('note')), el('p', { className: 'quote' }, r.notiz)], box, err, el('p', { className: 'hint' }, t('source', { when, how: t('q_' + r.quelle) })));
  }

  const select = (list, v, onchange = () => {}) => { const s = el('select', { onchange }, list.map(([k, n]) => el('option', { value: k }, n))); s.value = v; return s; };
  const wrap = (label, input, className = '') => el('label', { className }, label, input), names = () => FLOORS.map(k => [k, data.etagen[k].name]);
  function stepper(v) {
    const set = n => { i.value = Math.min(500, Math.max(1, n || 1)); }, i = el('input', { value: v, inputMode: 'numeric', maxLength: 3, aria: { label: t('people') }, onchange: () => set(parseInt(i.value, 10)) }), s = n => btn(n < 0 ? '−' : '+', () => set(+i.value + n), '', { aria: { label: t(n < 0 ? 'less' : 'moreP') } });
    return { i, box: el('div', {}, el('span', { className: 'lab' }, t('people')), el('div', { className: 'step' }, s(-1), i, s(1))) };
  }
  // Add or change. r: the reservation, or null for a new one; o: what is already known, from a group request.
  function form(r, o = {}) {
    const v = { etage: 'og', datum: day, personen: 2, zeit: '', name: '', telefon: '', email: '', notiz: '', lang: 'de', ...r, ...o }; let d = data;
    const date = el('input', { type: 'date', value: v.datum }), fl = select(names(), v.etage, () => times()), when = select([], ''), people = stepper(v.personen);
    // The opening hours of that day in quarters, and the time that was chosen before, even if it does not fit.
    const times = (cur = when.value) => {
      const l = new Set(cur ? [cur] : []), z = d.etagen[fl.value].zeiten; for (const [a, b] of z.length ? z : [[600, 1440]]) for (let m = a; m < b; m += 15) l.add(time(m));
      const all = [...l].sort(); when.replaceChildren(...all.map(x => el('option', { value: x }, x))); when.value = cur || (all.includes('19:00') ? '19:00' : all[0]);
    };
    date.onchange = async () => { if (!date.value) return; try { d = date.value === data.datum ? data : await api('GET', '/api/team/tag?datum=' + date.value); times(); } catch (e) { err.textContent = e.message; } };
    const f = { name: el('input', { value: v.name, maxLength: 100, autocomplete: 'off' }), telefon: el('input', { type: 'tel', value: v.telefon, maxLength: 40, autocomplete: 'off' }), email: el('input', { type: 'email', value: v.email, maxLength: 200, autocomplete: 'off' }), notiz: el('textarea', { value: v.notiz, maxLength: 1200 }) }, lang = select([['de', 'Deutsch'], ['en', 'English']], v.lang);
    const mail = el('input', { type: 'checkbox', checked: true }), tick = el('label', { className: 'tick wide' }, mail, t(r ? 'sendEdit' : 'sendNew')), langBox = wrap(t('lang'), lang, 'wide'), err = el('p', { className: 'err wide', role: 'alert' }), more = el('span'), ok = el('button', { className: 'btn' }, t('save'));
    const seeMail = () => { tick.hidden = langBox.hidden = !f.email.value; }; f.email.oninput = seeMail; seeMail();
    async function save(sure) {
      err.textContent = ''; more.replaceChildren(); ok.disabled = true;
      try {
        const n = await api('POST', '/api/team/' + (r ? 'aendern' : 'reservieren'), { etage: fl.value, datum: date.value, zeit: when.value, personen: +people.i.value, ...Object.fromEntries(Object.entries(f).map(([k, x]) => [k, x.value])), lang: lang.value, mail: mail.checked, ...(sure && { trotzdem: true }), ...(o.anfrage && { anfrage: o.anfrage }), ...(r && { id: r.id, rev: r.rev }) });
        sheet.close(); toast(t('done', { name: n.name, t: n.zeit, p: P(n.personen) })); go(n.datum);
      } catch (e) { err.textContent = e.message; if (e.code === 'sicher') more.replaceChildren(btn(t('anyway'), () => save(true), 'btn dark')); if (e.code === 'version') load(); err.scrollIntoView({ block: 'center' }); }
      ok.disabled = false;
    }
    show(t(r ? 'editTitle' : 'newTitle'), el('form', { className: 'f', noValidate: true, onsubmit: e => { e.preventDefault(); save(); } }, wrap(t('date'), date), wrap(t('time'), when), people.box, wrap(t('floor'), fl), wrap(t('name'), f.name, 'wide'), wrap(t('phone'), f.telefon, 'wide'), wrap(t('email'), f.email, 'wide'), langBox, tick, wrap(t('noteOpt'), f.notiz, 'wide'), err, el('div', { className: 'btns wide' }, ok, more)));
    times(v.zeit); if (date.value !== data.datum) date.onchange();
  }

  function find() {
    const q = el('input', { type: 'search', autocomplete: 'off' }), hits = el('div', { className: 'hits' }); let wait, last = 0;
    const look = async () => {
      const mine = ++last; if (q.value.trim().length < 2) return hits.replaceChildren();
      try {
        const all = (await api('GET', '/api/team/suche?q=' + encodeURIComponent(q.value))).treffer; if (mine !== last) return;
        hits.replaceChildren(...(all.length ? all.map(r => btn([el('b', {}, `${r.name}, ${P(r.personen)}`), `${nice(r.datum, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}, ${r.zeit}${on(r) ? '' : ', ' + t('cancelled')}`], async () => { sheet.close(); await go(r.datum); detail(r); }, '')) : [el('p', { className: 'empty' }, t('findNone'))]));
      } catch (e) { hits.replaceChildren(el('p', { className: 'err' }, e.message)); }
    };
    q.oninput = () => { clearTimeout(wait); wait = setTimeout(look, 250); };
    show(t('search'), wrap(t('findAsk'), q, 'lab'), hits); q.focus();
  }
  async function asks() {
    let all; try { all = (await api('GET', '/api/team/anfragen')).anfragen; } catch (e) { return toast(e.message); }
    show(t('asksTitle'), all.length ? all.map(r => el('div', { className: 'req' }, el('p', { className: 'facts' }, `${long(r.day)}${r.time ? ', ' + r.time : ''}, ${P(r.guests)}`), el('p', {}, [r.name, r.company, r.floor ? data.etagen[r.floor].name : t('anyFloor')].filter(Boolean).join(', ')), contact(r.phone, r.email), r.message && el('p', { className: 'quote' }, r.message),
      el('div', { className: 'btns' }, btn(t('add'), () => form(null, { anfrage: r.id, datum: r.day, personen: r.guests, name: r.name, telefon: r.phone, email: r.email, lang: r.lang, notiz: [r.company, r.message].filter(Boolean).join('\n'), ...(r.floor && { etage: r.floor }), ...(r.time && { zeit: r.time }) }), 'btn'), btn(t('closeAsk'), async () => { try { await api('POST', '/api/team/anfrage-erledigt', { id: r.id }); await load(); asks(); } catch (e) { toast(e.message); } })))) : el('p', { className: 'empty' }, t('asksNone')));
  }
  function block() {
    const fl = select([['', t('bothFloors')], ...names()], ''), all = el('input', { type: 'checkbox', checked: true }), a = el('input', { type: 'time', step: 900, value: '18:00' }), b = el('input', { type: 'time', step: 900, value: '22:00' }), why = el('input', { maxLength: 100 }), A = wrap(t('from'), a), B = wrap(t('to'), b), err = el('p', { className: 'err wide', role: 'alert' }), see = () => { A.hidden = B.hidden = all.checked; }; all.onchange = see; see();
    const act = async (path, body) => { try { await api('POST', path, body); await load(); block(); } catch (e) { err.textContent = e.message; } };
    show(t('blockTitle'), el('p', { className: 'facts' }, long(day)), el('p', {}, t('blockHint')), data.sperren.map(s => el('div', { className: 'req' }, el('b', {}, `${s.etage ? data.etagen[s.etage].name : t('bothFloors')}, ${span(s)}`), s.grund && el('p', {}, s.grund), el('div', {}, btn(t('unblock'), () => act('/api/team/sperre-weg', { id: s.id }), 'plain')))),
      el('form', { className: 'f', onsubmit: e => { e.preventDefault(); act('/api/team/sperre', { datum: day, etage: fl.value, grund: why.value, ...(!all.checked && { von: a.value, bis: b.value }) }); } }, wrap(t('floor'), fl, 'wide'), el('label', { className: 'tick wide' }, all, t('allDay')), A, B, wrap(t('reason'), why, 'wide'), err, el('div', { className: 'wide' }, el('button', { className: 'btn' }, t('doBlock')))));
  }

  // ---- settings
  async function settings() {
    let s; try { s = await api('GET', '/api/team/regeln'); } catch (e) { return toast(e.message); }
    const r = s.regeln, box = $('d-set'), say = el('p', { className: 'lab wide', role: 'status' }), leave = () => { box.hidden = true; $('d-app').hidden = false; if (location.hash) history.replaceState(null, '', location.pathname); load(); };
    const field = (key, name, hint) => { const n = wrap(name, el('input', { type: 'number', min: 0, value: r[key], onchange: e => { r[key] = e.target.value; } })); if (hint) n.append(el('small', {}, hint)); return n; };
    const save = async e => { e.preventDefault(); say.textContent = ''; try { s.stand = (await api('POST', '/api/team/regeln', { regeln: r, stand: s.stand })).stand; say.textContent = t('saved'); } catch (x) { say.textContent = x.message; } };
    box.replaceChildren(btn(t('backTo'), leave, 'plain'), el('h1', {}, t('rules')), el('form', { className: 'rules', noValidate: true, onsubmit: save }, FLOORS.map(k => field(k + 'Seats', t('seats', { f: data.etagen[k].name }), t('seatsHint'))),
      Object.entries(RULES).map(([k, x]) => field(k, x[en ? 1 : 0], x[en ? 3 : 2])), wrap(t('firstDay'), el('input', { type: 'date', value: r.from, onchange: e => { r.from = e.target.value; } })), say, el('div', { className: 'wide' }, el('button', { className: 'btn' }, t('save')))));
    $('d-app').hidden = true; box.hidden = false; scrollTo(0, 0);
  }

  $('d-back').onclick = () => go(plus(day, -1)); $('d-next').onclick = () => go(plus(day, 1)); $('d-today').onclick = () => go(data.jetzt.day); $('d-date').onchange = e => { if (e.target.value) go(e.target.value); };
  $('d-add').onclick = () => form(null); $('d-find').onclick = find; $('d-asks').onclick = asks; $('d-stop').onclick = block; $('d-rules').onclick = settings; $('d-lang').onclick = () => { en = !en; store.set('lang', en ? 'en' : 'de'); draw(); };
  $('d-login').onsubmit = async e => { e.preventDefault(); const m = $('d-login').querySelector('.err'); m.textContent = ''; try { await api('POST', '/api/team/login', { passwort: $('d-pass').value }); $('d-pass').value = ''; await load(); if (location.hash === '#regeln') settings(); } catch (x) { m.textContent = x.message; } };
  root.querySelectorAll('#d-login [data-t]').forEach(n => { n.textContent = t(n.dataset.t); });
  const out = $('staff-out'); if (out) out.onclick = async () => { await send('POST', '/api/team/logout', {}).catch(() => {}); location.reload(); };
  load().then(() => { if (data && location.hash === '#regeln') settings(); });
  setInterval(() => { if (data && !document.hidden && !$('d-app').hidden) load(); }, 20000);
  document.addEventListener('visibilitychange', () => { if (data && !document.hidden) load(); });
  window.deskReload = load;
}
