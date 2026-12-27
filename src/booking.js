// Booking form, and the guest's own reservation page. The rules live on the server.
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
}
