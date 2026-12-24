// The page where the team edits menus, events, opening hours and partners. Nothing changes for guests until "Speichern".
{
  const { $, el, api, preview } = window.hyakai, form = $('menu-form');
  if (form) {
    const box = $('menu-sections'), msg = $('menu-msg'), state = {};
    let floor = 'og';
    const say = (text, bad) => { msg.textContent = text; msg.classList.toggle('bad', !!bad); };
    const touched = () => { state[floor].dirty = true; say('Noch nicht gespeichert.'); };
    const input = (o, key, label, cls = '', props = {}) => {
      const i = el('input', { value: o[key] ?? '', ...props }); i.addEventListener('input', () => { o[key] = i.value; touched(); });
      return el('label', { className: 'f ' + cls }, label, i);
    };
    const button = (text, label, act, off) => { const b = el('button', { type: 'button', className: 'link', textContent: text, disabled: !!off }); b.setAttribute('aria-label', label); b.onclick = () => { act(); touched(); draw(); }; return b; };
    const swap = (list, a, b) => { [list[a], list[b]] = [list[b], list[a]]; };
    const tools = (list, n, what) => el('div', { className: 'tools' },
      button('↑', `${what} nach oben`, () => swap(list, n, n - 1), !n), button('↓', `${what} nach unten`, () => swap(list, n, n + 1), n === list.length - 1),
      button('Entfernen', `${what} entfernen`, () => list.splice(n, 1)));
    const choice = (o, key, label, options) => { const s = el('select', {}, ...options.map(([value, textContent]) => el('option', { value, textContent }))); s.value = o[key] || ''; s.onchange = () => { o[key] = s.value; touched(); }; return el('label', { className: 'f third' }, label, s); };
    // Events: one list, sorted by date when saved. Guests no longer see an event once its day is over.
    const drawEvents = list => box.replaceChildren(el('section', { className: 'part' },
      el('p', { textContent: 'Gäste sehen die Events nach Datum sortiert. Vergangene Events verschwinden automatisch von der Website.' }),
      ...list.map((e, k) => el('div', { className: 'row dish' },
        input(e, 'title', 'Name des Events', 'w', { maxLength: 120 }), input(e, 'titleEn', 'Name auf Englisch', 'w', { maxLength: 120, placeholder: 'wie Deutsch' }),
        input(e, 'date', 'Datum', 'third', { type: 'date' }), input(e, 'time', 'Beginn (freiwillig)', 'third', { type: 'time' }), choice(e, 'floor', 'Etage', [['', 'Ganzes Haus'], ...['og', 'eg'].map(k => [k, form.querySelector(`[value=${k}]+span`).textContent])]),
        input(e, 'text', 'Beschreibung', 'w', { maxLength: 400 }), input(e, 'textEn', 'Beschreibung auf Englisch', 'w', { maxLength: 400 }),
        el('div', { className: 'tools' }, button('Entfernen', 'Event entfernen', () => list.splice(k, 1))))),
      el('button', { type: 'button', className: 'link', textContent: 'Event hinzufügen', onclick: () => { list.push({ title: '', floor: '' }); touched(); draw([0, list.length - 1]); } })));
    // Opening hours: up to two times per day, empty means closed. The reservations follow the same hours.
    const WEEK = [['mo', 'Montag'], ['di', 'Dienstag'], ['mi', 'Mittwoch'], ['do', 'Donnerstag'], ['fr', 'Freitag'], ['sa', 'Samstag'], ['so', 'Sonntag']];
    const drawHours = h => {
      const time = (span, n, label) => { const i = el('input', { type: 'time', step: 900, value: span[n] }); i.setAttribute('aria-label', label); i.addEventListener('input', () => { span[n] = i.value; touched(); }); return i; };
      const floorPart = k => {
        for (const [d] of WEEK) h[k][d] = [0, 1].map(n => h[k][d]?.[n] ?? ['', '']);
        return el('section', { className: 'part' }, el('h2', { textContent: form.querySelector(`[value=${k}]+span`).textContent }),
          ...WEEK.map(([d, name]) => el('div', { className: 'day' }, el('strong', { textContent: name }),
            ...h[k][d].map((span, n) => el('div', {}, time(span, 0, `${name}, ${n + 1}. Zeit, von`), el('span', { textContent: 'bis' }), time(span, 1, `${name}, ${n + 1}. Zeit, bis`))))),
          button('Montag für Dienstag bis Freitag übernehmen', 'Zeiten von Montag für Dienstag bis Freitag übernehmen', () => { for (const [d] of WEEK.slice(1, 5)) h[k][d] = h[k].mo.map(s => [...s]); }));
      };
      box.replaceChildren(el('section', { className: 'part' }, el('p', { textContent: 'Die Zeiten gelten für die Website und für Online-Reservationen. Leere Felder heissen geschlossen. Die zweite Zeit brauchen Sie nur, wenn Sie am Nachmittag schliessen.' }), el('p', { textContent: 'Solange bei einer Etage gar keine Zeiten stehen, zeigt die Website «folgt».' })),
        floorPart('og'), floorPart('eg'),
        el('section', { className: 'part' }, el('h2', { textContent: 'Einzelne geschlossene Tage' }), el('p', { textContent: 'Zum Beispiel Feiertage oder Betriebsferien. An diesen Tagen kann niemand online reservieren.' }),
          ...h.closed.map((d, n) => { const i = el('input', { type: 'date', value: d }); i.setAttribute('aria-label', `Geschlossener Tag ${n + 1}`); i.addEventListener('input', () => { h.closed[n] = i.value; touched(); }); return el('div', { className: 'day' }, i, button('Entfernen', `Geschlossenen Tag ${n + 1} entfernen`, () => h.closed.splice(n, 1))); }),
          button('Geschlossenen Tag hinzufügen', 'Geschlossenen Tag hinzufügen', () => h.closed.push(''))));
    };
    const drawPartners = list => box.replaceChildren(el('section', { className: 'part' },
      el('p', { textContent: 'Partner erscheinen auf der Startseite. Ohne Partner ist der Bereich ausgeblendet. Tragen Sie nur Partner ein, die zugesagt haben.' }),
      ...list.map((p, k) => el('div', { className: 'row dish' },
        input(p, 'name', 'Name', 'w', { maxLength: 120 }), input(p, 'url', 'Website (freiwillig)', 'w', { maxLength: 300, inputMode: 'url', placeholder: 'www.beispiel.ch' }),
        input(p, 'text', 'Beschreibung (freiwillig)', 'w', { maxLength: 300 }), input(p, 'textEn', 'Beschreibung auf Englisch', 'w', { maxLength: 300 }), tools(list, k, 'Partner'))),
      el('button', { type: 'button', className: 'link', textContent: 'Partner hinzufügen', onclick: () => { list.push({ name: '' }); touched(); draw([0, list.length - 1]); } })));
    // Page texts: German and English side by side. Empty optional fields show "folgt".
    const area = (o, key, label, max, cls = 'w') => { const i = el('textarea', { rows: 3, maxLength: max, value: o[key] ?? '' }); i.addEventListener('input', () => { o[key] = i.value; touched(); }); return el('label', { className: 'f ' + cls }, label, i); };
    const drawTexts = t => {
      const pair = (make, key, label, max) => [make(t, key, label, max), make(t, key + 'En', label + ' auf Englisch', max)], line = (o, key, label, maxLength) => input(o, key, label, 'w', { maxLength });
      const group = (title, ...rows) => el('section', { className: 'part' }, el('h2', { textContent: title }), el('div', { className: 'row' }, ...rows));
      const name = k => form.querySelector(`[value=${k}]+span`).textContent;
      box.replaceChildren(
        group('Kontakt', input(t, 'phone', 'Telefon', 'w', { type: 'tel', maxLength: 40 }), input(t, 'email', 'E-Mail', 'w', { type: 'email', maxLength: 200 })),
        group('Startseite', ...pair(line, 'introTitle', 'Titel', 80), ...pair(area, 'introText', 'Text', 600)),
        group('Etagen', ...pair(area, 'ogAbout', name('og'), 600), ...pair(area, 'egAbout', name('eg'), 600)),
        group('Buffet', ...pair(line, 'buffetDays', 'Tage', 80), ...pair(line, 'buffetHours', 'Zeit', 80), ...pair(line, 'buffetPrice', 'Preis', 80), ...pair(line, 'buffetReserve', 'Kann man reservieren?', 300)),
        group('Angaben zu den Gerichten', ...pair(area, 'origin', 'Herkunft von Fleisch, Fisch und Brot', 600), ...pair(area, 'allergens', 'Allergene', 600)));
    };
    // Photos are made smaller here, before they are sent.
    const shrink = async file => {
      let bmp; try { bmp = await createImageBitmap(file); } catch { throw new Error(`«${file.name}» konnte nicht gelesen werden. Bitte verwenden Sie JPG oder PNG.`); }
      for (const [size, quality] of [[1600, .8], [1600, .6], [1200, .6], [900, .5]]) {
        const k = Math.min(1, size / Math.max(bmp.width, bmp.height)), c = el('canvas', { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) }), x = c.getContext('2d');
        x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
        const data = c.toDataURL('image/jpeg', quality).split(',')[1]; if (data.length < 900000) return data;
      }
      throw new Error(`«${file.name}» ist zu gross.`);
    };
    const drawPhotos = p => box.replaceChildren(el('section', { className: 'part' }, el('p', { textContent: 'Fotos erscheinen auf der Seite der Etage, über der Karte. Ohne Fotos ist der Bereich ausgeblendet. Verwenden Sie nur eigene Fotos oder solche mit Erlaubnis.' })),
      ...['og', 'eg'].map(k => {
        const pickFile = el('input', { type: 'file', accept: 'image/*', multiple: true });
        pickFile.onchange = async () => {
          const files = [...pickFile.files]; pickFile.disabled = true;
          try { for (const f of files) { if (p[k].length >= 12) throw new Error('Pro Etage sind höchstens 12 Fotos möglich.'); say('Foto wird hochgeladen.'); const { id } = await api('POST', '/api/team/foto', { bild: await shrink(f) }); p[k].push({ id, alt: '' }); } touched(); if (floor === 'photos') draw(); }
          catch (e) { if (floor === 'photos') draw(); say(e.message, true); if (e.code === 'anmelden') $('menu-login').hidden = false; }
        };
        return el('section', { className: 'part' }, el('h2', { textContent: form.querySelector(`[value=${k}]+span`).textContent }),
          ...p[k].map((f, n) => el('div', { className: 'row dish' }, el('img', { src: preview ? window.hyakaiPhoto(f.id) : '/api/foto?id=' + f.id, alt: '', className: 'thumb' }),
            input(f, 'alt', 'Was ist auf dem Foto?', 'w', { maxLength: 200 }), input(f, 'altEn', 'Beschreibung auf Englisch', 'w', { maxLength: 200 }), tools(p[k], n, 'Foto'))),
          el('label', { className: 'f file' }, 'Fotos hinzufügen', pickFile));
      }));
    function draw(focus) {
      const menu = state[floor].menu; $('menu-add').hidden = ['events', 'hours', 'partners', 'texts', 'photos'].includes(floor);
      const own = { events: drawEvents, hours: drawHours, partners: drawPartners, texts: drawTexts, photos: drawPhotos }[floor];
      if (own) own(menu); else
      box.replaceChildren(...menu.map((s, n) => el('section', { className: 'part' },
        el('div', { className: 'row' }, input(s, 'title', 'Abschnitt', 'w', { maxLength: 80 }), input(s, 'titleEn', 'Abschnitt auf Englisch', 'w', { maxLength: 80, placeholder: 'wie Deutsch' }), tools(menu, n, 'Abschnitt')),
        ...s.items.map((i, k) => el('div', { className: 'row dish' },
          input(i, 'name', 'Gericht', 'name', { maxLength: 120 }), floor === 'buffet' ? null : input(i, 'price', 'Preis in CHF', 'price', { inputMode: 'decimal', maxLength: 12 }),
          input(i, 'text', 'Beschreibung', 'w', { maxLength: 300 }), input(i, 'textEn', 'Beschreibung auf Englisch', 'w', { maxLength: 300 }), input(i, 'info', 'Allergene und Herkunft', 'x', { maxLength: 200 }), tools(s.items, k, 'Gericht'))),
        el('button', { type: 'button', className: 'link', textContent: 'Gericht hinzufügen', onclick: () => { s.items.push({ name: '' }); touched(); draw([n, s.items.length - 1]); } }))));
      if (focus) box.children[focus[0]].querySelectorAll('.dish')[focus[1]].querySelector('input').focus();
    }
    async function load() {
      try {
        const d = await api('GET', '/api/team/karte');
        for (const k in d) if (!state[k]?.dirty) state[k] = d[k];
        form.hidden = false; $('menu-login').hidden = true; draw();
      } catch (e) { if (e.code === 'anmelden') { form.hidden = true; $('menu-login').hidden = false; } else { form.hidden = false; say(e.message, true); } }
    }
    form.addEventListener('change', e => { if (e.target.name === 'menu-floor') { floor = e.target.value; say(state[floor].dirty ? 'Noch nicht gespeichert.' : ''); draw(); } });
    $('menu-add').onclick = () => { state[floor].menu.push({ title: '', items: [] }); touched(); draw(); box.lastChild.querySelector('input').focus(); };
    $('menu-reset').onclick = async () => { state[floor].dirty = false; await load(); say('Der gespeicherte Stand ist wieder da.'); };
    form.addEventListener('submit', async e => {
      e.preventDefault(); const mine = floor, b = form.querySelector('.savebar .btn'); b.disabled = true;
      try { state[mine] = await api('POST', '/api/team/karte', { etage: mine, version: state[mine].version, karte: state[mine].menu }); if (mine === floor) draw(); const late = state[mine].ausserhalb;
        say(late?.length ? `Gespeichert. Achtung, ${late.length === 1 ? 'diese Reservation liegt' : 'diese Reservationen liegen'} ausserhalb der neuen Zeiten: ${late.join('; ')}. Bitte informieren Sie die Gäste.` : 'Gespeichert.', !!late?.length); }
      catch (x) { say(x.message, true); if (x.code === 'anmelden') $('menu-login').hidden = false; }
      b.disabled = false;
    });
    addEventListener('beforeunload', e => { if (!preview && Object.values(state).some(s => s.dirty)) e.preventDefault(); });
    if (preview) addEventListener('hyakai:view', e => { if (e.detail === 'karte') load(); }); else load();
  }
}
