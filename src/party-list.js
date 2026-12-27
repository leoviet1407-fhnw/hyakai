// The team's guest list. What guests typed is always set as text, never as HTML.
{
  const $ = id => document.getElementById(id), api = window.partyApi ?? ((m, p, b) => fetch(p, { method: m, ...(b && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }) }));
  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const when = v => new Intl.DateTimeFormat('de-CH', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Zurich' }).format(new Date(v));
  const shortDay = d => d ? new Intl.DateTimeFormat('de-CH', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z')) : 'offen';
  const KEYS = ['day', 'from', 'to', 'until', 'perGuest', 'places']; let data;
  async function call(m, p, b) {
    let r, d; try { r = await api(m, p, b); d = await r.json(); } catch { throw new Error('Keine Verbindung. Bitte versuchen Sie es noch einmal.'); }
    if (r.status === 401) { $('l-login').hidden = false; $('l-app').hidden = true; throw new Error(''); }
    if (!r.ok) throw new Error(d.fehler); return d;
  }
  const shown = () => { const q = $('l-find').value.trim().toLowerCase(), s = $('l-show').value; return data.answers.filter(r => (!s || r.coming === (s === 'yes')) && `${r.name} ${r.email}`.toLowerCase().includes(q)); };
  // Guests who answered for another date or start time; what they saved in their calendar is out of date too.
  const moved = r => r.coming && (r.day !== data.settings.day || (r.start && r.start !== data.settings.from));
  function draw() {
    $('l-app').hidden = false; $('l-login').hidden = true;
    $('l-total').textContent = data.total + (data.settings.places ? ` von ${data.settings.places}` : ''); $('l-yes').textContent = data.yes; $('l-no').textContent = data.no;
    const old = data.answers.filter(moved).length;
    $('l-old').hidden = !old; $('l-old').textContent = `${old === 1 ? 'Eine Zusage kam' : old + ' Zusagen kamen'} für ein anderes Datum oder eine andere Zeit. Bitte schreiben Sie diesen Gästen noch einmal, auch ihr Kalendereintrag ist veraltet. Das alte Datum steht bei ihrer Antwort.`;
    const rows = shown();
    $('l-rows').replaceChildren(...rows.map(r => {
      const cell = (l, ...k) => { const c = el('td', {}, ...k); c.dataset.l = l; return c; };
      const del = el('button', { type: 'button', className: 'plainlink', textContent: 'Löschen' }); del.setAttribute('aria-label', `${r.name} löschen`);
      del.onclick = async () => {
        if (!del.dataset.sure) { del.dataset.sure = 1; del.textContent = 'Wirklich löschen?'; setTimeout(() => { delete del.dataset.sure; del.textContent = 'Löschen'; }, 4000); return; }
        try { data = await call('POST', '/api/team/party/remove', { email: r.email }); draw(); } catch (x) { $('l-msg').textContent = x.message; }
      };
      return el('tr', {}, cell('Name', el('strong', { textContent: r.name })), cell('Antwort', (r.coming ? 'Kommt' : 'Kommt nicht') + (moved(r) ? `, für ${shortDay(r.day)}${r.start ? ', ' + r.start : ''}` : '')), cell('Personen', r.coming ? String(r.guests) : '–'), cell('E-Mail', el('a', { href: 'mailto:' + encodeURIComponent(r.email).replace('%40', '@'), textContent: r.email })), cell('Geantwortet', when(r.at)), el('td', {}, del));
    }));
    $('l-empty').hidden = !!rows.length; $('l-empty').textContent = data.answers.length ? 'Keine Antwort passt zu Ihrer Suche.' : 'Noch keine Antworten. Sie erscheinen hier, sobald Gäste auf der Einladung antworten.';
  }
  const fill = () => { for (const k of KEYS) $('s-' + k).value = data.settings[k]; $('s-open').checked = data.settings.open; };
  async function load(first) { $('l-msg').textContent = ''; try { data = await call('GET', '/api/team/party'); if (first) fill(); draw(); } catch (x) { $('l-msg').textContent = x.message; } }
  $('l-find').oninput = $('l-show').onchange = draw; $('l-reload').onclick = () => load();
  $('l-form').addEventListener('submit', async e => {
    e.preventDefault(); $('s-msg').textContent = '';
    try { data = await call('POST', '/api/team/party', { ...Object.fromEntries(KEYS.map(k => [k, $('s-' + k).value])), open: $('s-open').checked }); fill(); draw(); $('s-msg').textContent = data.takes ? 'Gespeichert. Gäste können jetzt antworten.' : 'Gespeichert. Gäste können noch nicht antworten.'; dispatchEvent(new Event('party:reload')); } catch (x) { $('s-msg').textContent = x.message; }
  });
  // Opens in Excel and Numbers. A leading ' keeps a name such as "=1+1" from running as a formula.
  $('l-csv').onclick = () => {
    const c = v => `"${String(v).replace(/^[=+\-@\t]/, "'$&").replace(/"/g, '""')}"`;
    const csv = '\ufeff' + [['Name', 'Antwort', 'Personen', 'E-Mail', 'Für Datum', 'Geantwortet'], ...shown().map(r => [r.name, r.coming ? 'Kommt' : 'Kommt nicht', r.guests, r.email, r.day, when(r.at)])].map(r => r.map(c).join(';')).join('\r\n');
    const a = el('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: 'hyakai-gaesteliste.csv' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  addEventListener('party:list', () => load(true)); load(true);
}
