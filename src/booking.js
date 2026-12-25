// Booking form, the guest's own reservation page and the team page. The rules live on the server.
{
  const { $, preview, T, W, el, api } = window.hyakai;
  const local = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
  const iso = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  const plus = (day, n) => { const [y, m, d] = day.split('-').map(Number); return iso(new Date(y, m - 1, d + n)); };
  const people = n => W(n === 1 ? 'person' : 'persons', { anzahl: n });
  const query = o => '?' + new URLSearchParams(o);

  // The guest's reservation, with cancelling in two steps.
  function ticket(box, r, token, { fresh, email } = {}) {
    const off = r.status !== 'bestaetigt', msg = el('p', { className: 'msg' }); msg.setAttribute('role', 'alert');
    const actions = el('div', { className: 'actions' });
    const cancel = el('button', { type: 'button', className: 'btn', textContent: W('cancel') });
    const yes = el('button', { type: 'button', className: 'btn', textContent: W('cancelYes') }), no = el('button', { type: 'button', className: 'link', textContent: W('cancelNo') });
    cancel.onclick = () => { actions.replaceChildren(el('p', { textContent: W('cancelSure') }), yes, no); no.focus(); };
    no.onclick = () => { actions.replaceChildren(cancel); cancel.focus(); };
    yes.onclick = async () => {
      yes.disabled = true;
      try { ticket(box, await api('POST', '/api/reservation/stornieren', { token }), token); box.focus(); }
      catch (e) { msg.textContent = e.message; yes.disabled = false; }
    };
    if (r.stornierbar) actions.append(cancel);
    const line = (a, b) => [el('dt', { textContent: a }), el('dd', { textContent: b })];
    box.replaceChildren(
      el('h2', { textContent: W(off ? 'isOff' : fresh ? 'isNew' : 'isOn') }),
      el('dl', {}, ...line(W('name'), r.name), ...line(W('floor'), r.ort), ...line(W('date'), r.tag), ...line(W('formTime'), W('clock', { zeit: r.zeit })), ...line(W('ticketGuests'), people(r.personen))),
      ...(preview || 'test' in document.body.dataset ? [el('p', { className: 'sample', textContent: T('Nur ein Test: Es ist kein echter Tisch reserviert, und das Restaurant erhält keine Nachricht.', 'Test only: no real table is reserved, and the restaurant gets no message.') })] : []),
      ...(fresh ? [el('p', {}, r.mail ? W('mailSent', { email }) : W('saveLink') + ' ', r.mail ? null : el('a', { href: preview ? '#reservation' : box.dataset.page + '#' + token, textContent: W('myReservation') }))] : []),
      actions, msg);
    box.tabIndex = -1;
  }

  const form = $('res-form');
  if (form) {
    const date = form.elements.datum, hint = $('res-hint'), times = $('res-times'), msg = $('res-msg'), done = $('res-done');
    const today = iso(new Date());
    date.min = today > date.dataset.from ? today : date.dataset.from; date.max = plus(today, +date.dataset.ahead);
    let turn = 0;
    const refresh = async () => {
      const etage = form.elements.etage.value, datum = date.value, personen = form.elements.personen.value, mine = ++turn;
      const before = form.elements.zeit?.value || form.querySelector('[name=zeit]:checked')?.value;
      if (!etage || !datum || !form.elements.personen.checkValidity()) { times.replaceChildren(); hint.textContent = W('hintStart'); return; }
      try {
        const { zeiten } = await api('GET', '/api/zeiten' + query({ etage, datum, personen }));
        if (mine !== turn) return; // a newer choice is already loading
        times.replaceChildren(...zeiten.map(z => el('label', {}, el('input', { type: 'radio', name: 'zeit', value: z, required: true, checked: z === before }), el('span', { textContent: z }))));
        hint.textContent = W(zeiten.length ? 'hintFree' : 'hintNone');
      } catch (e) { if (mine === turn) { times.replaceChildren(); hint.textContent = e.message; } }
    };
    form.addEventListener('change', e => { if (['etage', 'datum', 'personen'].includes(e.target.name)) refresh(); });
    refresh();
    form.addEventListener('submit', async e => {
      e.preventDefault(); msg.textContent = '';
      if (!form.querySelector('[name=zeit]:checked')) { msg.textContent = W('errTime'); return; }
      const button = form.querySelector('button'), data = Object.fromEntries(new FormData(form)); button.disabled = true;
      try {
        const r = await api('POST', '/api/reservieren', data);
        if (preview) local.set('hyakai-last', r.token);
        ticket(done, r, r.token, { fresh: true, email: data.email });
        form.reset(); times.replaceChildren(); form.hidden = true; done.hidden = false; done.focus();
      } catch (x) { msg.textContent = x.message; if (x.code === 'zeit') refresh(); }
      button.disabled = false;
    });
    // Coming back to the page starts a new booking.
    addEventListener('hyakai:view', e => { if (e.detail === 'reservieren') { form.hidden = false; done.hidden = true; refresh(); } });
  }

  const own = $('res-view');
  if (own) {
    const load = async () => {
      const token = preview ? local.get('hyakai-last') : location.hash.slice(1);
      if (!token) { own.replaceChildren(el('p', { textContent: W('openByLink') })); return; }
      try { ticket(own, await api('POST', '/api/reservation', { token }), token); } catch (e) { own.replaceChildren(el('p', { textContent: e.message })); }
    };
    if (preview) addEventListener('hyakai:view', e => { if (e.detail === 'reservation') load(); }); else { load(); addEventListener('hashchange', load); }
  }

  const app = $('team-app');
  if (app) {
    const login = $('team-login'), day = $('team-day'), add = $('team-form'), say = add.querySelector('.msg'), open = $('res-datum')?.dataset.from;
    day.value = iso(new Date()); if (preview && open > day.value) day.value = open;
    const locked = e => { if (e.code !== 'anmelden') return false; app.hidden = true; login.hidden = false; return true; };
    const row = r => {
      const out = el('button', { type: 'button', className: 'link', textContent: 'Stornieren' });
      out.setAttribute('aria-label', `Reservation von ${r.name} stornieren`);
      out.onclick = async () => {
        if (!out.dataset.sure) { out.dataset.sure = 1; out.textContent = 'Wirklich stornieren?'; setTimeout(() => { delete out.dataset.sure; out.textContent = 'Stornieren'; }, 5000); return; }
        try { await api('POST', '/api/team/stornieren', { id: r.id }); load(); } catch (e) { if (!locked(e)) say.textContent = e.message; }
      };
      return el('li', {}, el('b', { textContent: `${r.zeit}–${r.bis}` }), el('div', {}, el('strong', { textContent: r.name }), `${people(r.personen)}, Tisch ${r.tisch}`,
        r.telefon ? el('a', { href: 'tel:' + r.telefon.replace(/[^\d+]/g, ''), textContent: r.telefon }) : null, r.wuensche ? el('p', { textContent: r.wuensche }) : null), out);
    };
    const load = async () => {
      if (!day.value) return;
      const asked = day.value;
      try {
        const d = await api('GET', '/api/team/tag' + query({ datum: asked }));
        if (asked !== day.value) return;
        app.hidden = false; login.hidden = true; $('team-title').textContent = d.tag;
        $('team-list').replaceChildren(...[['og', 'Oben, 1. OG'], ['eg', 'Unten, EG']].map(([k, name]) => {
          const all = d.reservationen.filter(r => r.etage === k), on = all.filter(r => r.status === 'bestaetigt'), off = all.length - on.length;
          return el('section', {}, el('h3', { textContent: name }), el('p', { textContent: `${on.length} ${on.length === 1 ? 'Reservation' : 'Reservationen'}, ${people(on.reduce((n, r) => n + r.personen, 0))}${off ? `, ${off} storniert` : ''}` }), el('ul', {}, ...on.map(row)));
        }));
        await slots(); dispatchEvent(new Event('hyakai:team'));
      } catch (e) { if (!locked(e)) { app.hidden = false; say.textContent = e.message; } }
    };
    const slots = async () => {
      const f = add.elements; if (!f.personen.checkValidity()) return;
      const { zeiten } = await api('GET', '/api/team/zeiten' + query({ etage: f.etage.value, datum: day.value, personen: f.personen.value }));
      f.zeit.replaceChildren(...(zeiten.length ? zeiten.map(z => el('option', { textContent: z })) : [el('option', { value: '', textContent: 'nichts frei' })]));
    };
    day.addEventListener('change', load);
    app.querySelectorAll('[data-step]').forEach(b => { b.onclick = () => { day.value = plus(day.value, +b.dataset.step); load(); }; });
    add.addEventListener('change', e => { if (['etage', 'personen'].includes(e.target.name)) slots().catch(locked); });
    add.addEventListener('submit', async e => {
      e.preventDefault(); say.textContent = '';
      try {
        const r = await api('POST', '/api/team/reservieren', { ...Object.fromEntries(new FormData(add)), datum: day.value });
        add.elements.name.value = add.elements.telefon.value = add.elements.wuensche.value = '';
        say.textContent = `Eingetragen: ${r.name}, ${r.zeit} Uhr, Tisch ${r.tisch}.`; load();
      } catch (x) { if (!locked(x)) say.textContent = x.message; }
    });
    login.addEventListener('submit', async e => {
      e.preventDefault(); const m = login.querySelector('.msg'); m.textContent = '';
      try { await api('POST', '/api/team/login', { passwort: login.elements.passwort.value }); login.reset(); load(); } catch (x) { m.textContent = x.message; }
    });
    $('team-out').onclick = async () => { await api('POST', '/api/team/logout', {}).catch(() => {}); if (preview) location.hash = 'home'; else { app.hidden = true; $('team-list').replaceChildren(); login.hidden = false; } };
    if (preview) addEventListener('hyakai:view', e => { if (e.detail === 'team') load(); });
    else { load(); setInterval(() => { if (!app.hidden && !document.hidden && !app.querySelector('[data-sure]')) load(); }, 60000); }
  }
}
