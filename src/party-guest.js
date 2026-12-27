// The invitation. The button in the e-mail brings the answer and the guest along after the #, for example
// einladung.html#ja&name=Anna%20Muster&email=anna%40example.ch. That part stays in the browser; it is sent only when the guest confirms.
{
  const $ = id => document.getElementById(id), api = window.partyApi ?? ((m, p, b) => fetch(p, { method: m, ...(b && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }) }));
  const T = {
    de: { title: 'Seien Sie dabei, wenn Hyakai eröffnet.', thanks: 'Danke für jeden Besuch bei Asiaway. Jetzt wird Asiaway Winterthur zu Hyakai, einem neuen Restaurant auf zwei Etagen in den Archhöfen: unten Tapas & Streetfood, oben Thai & Viet. Asiaway in Oerlikon bleibt Asiaway.', invite: 'Diesen Neuanfang möchten wir mit Ihnen feiern. Wir laden Sie herzlich zur Eröffnungsfeier ein.',
      day: 'Datum', time: 'Zeit', place: 'Ort', tbc: 'folgt', from: 'ab {a} Uhr', span: '{a} bis {b} Uhr', ask: 'Kommen Sie?', yes: 'Ja, ich komme', no: 'Nein, leider nicht', many: 'Wie viele Personen, mit Ihnen?', less: 'Eine Person weniger', more: 'Eine Person mehr', change: 'Ändern', name: 'Name', email: 'E-Mail', stepYes: 'Noch ein Schritt: Zusage bestätigen ↓', stepNo: 'Noch ein Schritt: Absage bestätigen ↓', send: 'Antwort senden', sendYes: 'Zusage senden', sendNo: 'Absage senden',
      until: 'Bitte antworten Sie bis {d}.', privacy: 'Wir verwenden Ihre Angaben nur für die Planung der Feier.', guest: 'Guten Tag {n}', guests: 'Liebe Gäste', okYes: 'Danke, {n}. Wir freuen uns auf Sie.', okNo: 'Danke für Ihre Antwort, {n}.', p1: '1 Person', pn: '{n} Personen', later: 'Schade, dass es nicht klappt. Hyakai ist ab 1. Februar 2027 für Sie da.', again: 'Antwort ändern', cal: 'In Ihren Kalender eintragen:', calFile: 'iPhone, Mac oder Outlook', calGoogle: 'Google Kalender', event: 'Eröffnungsfeier Hyakai', calDemo: 'In der Vorschau geht nur der Knopf für Google. Auf der Website gehen beide.', shut: 'Die Anmeldung ist geschlossen.', full: 'Die Feier ist leider voll. Neue Zusagen sind nicht mehr möglich. Haben Sie schon zugesagt, bleibt Ihre Antwort gültig.', offline: 'Keine Verbindung. Bitte versuchen Sie es noch einmal.', pick: 'Bitte wählen Sie Ja oder Nein.', other: 'English' },
    en: { title: 'Be there when Hyakai opens.', thanks: 'Thank you for every visit to Asiaway. Asiaway Winterthur is now becoming Hyakai, a new restaurant on two floors in the Archhöfe: Tapas & Streetfood downstairs, Thai & Viet upstairs. Asiaway in Oerlikon stays Asiaway.', invite: 'We would like to celebrate this new beginning with you. You are warmly invited to our opening party.',
      day: 'Date', time: 'Time', place: 'Place', tbc: 'to follow', from: 'from {a}', span: '{a} to {b}', ask: 'Will you come?', yes: 'Yes, I’ll come', no: 'No, sorry', many: 'How many people, including you?', less: 'One person fewer', more: 'One person more', change: 'Change', name: 'Name', email: 'Email', stepYes: 'One more step: confirm your yes ↓', stepNo: 'One more step: confirm your no ↓', send: 'Send answer', sendYes: 'Send my yes', sendNo: 'Send my no',
      until: 'Please answer by {d}.', privacy: 'We use your details only to plan the party.', guest: 'Hello, {n}', guests: 'Dear guests', okYes: 'Thank you, {n}. We look forward to seeing you.', okNo: 'Thank you for your answer, {n}.', p1: '1 person', pn: '{n} people', later: 'Sorry you can’t make it. Hyakai is open for you from 1 February 2027.', again: 'Change answer', cal: 'Add it to your calendar:', calFile: 'iPhone, Mac or Outlook', calGoogle: 'Google Calendar', event: 'Hyakai opening party', calDemo: 'In the preview only the Google button works. On the website both do.', shut: 'Sign-up is closed.', full: 'Sorry, the party is full and we can’t take new sign-ups. If you have already said yes, your answer still counts.', offline: 'No connection. Please try again.', pick: 'Please choose yes or no.', other: 'Deutsch' },
  };
  let arrived = false, lang = 'de', party = { perGuest: 6, takes: false }, sent, fields = true, link = '';
  const t = (k, n) => T[lang][k].replace(/\{\w\}/, () => n), day = d => new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'de-CH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'));
  const coming = () => $('p-yes').checked ? true : $('p-no').checked ? false : null, val = id => $(id).value.trim();
  const count = n => { $('p-guests').value = Math.min(party.perGuest, Math.max(1, n || 1)); $('p-less').disabled = val('p-guests') <= 1; $('p-more').disabled = val('p-guests') >= party.perGuest; };

  function draw() {
    document.documentElement.lang = lang;
    document.querySelectorAll('#invite [data-t]').forEach(e => { e.textContent = T[lang][e.dataset.t]; });
    $('p-lang').textContent = T[lang].other; $('p-lang').lang = lang === 'en' ? 'de' : 'en';
    $('p-less').setAttribute('aria-label', T[lang].less); $('p-more').setAttribute('aria-label', T[lang].more);
    $('p-hello').textContent = link ? t('guest', link) : T[lang].guests;
    $('p-day').textContent = party.day ? day(party.day) : T[lang].tbc;
    $('p-time').textContent = !party.from ? T[lang].tbc : party.to ? T[lang].span.replace('{a}', party.from).replace('{b}', party.to) : t('from', party.from);
    $('p-until').textContent = party.until ? t('until', day(party.until)) : '';
    const c = coming(); $('p-count').hidden = c !== true; $('p-full').hidden = !party.full || c === false;
    $('p-send').textContent = T[lang][c === null ? 'send' : c ? 'sendYes' : 'sendNo'];
    $('invite').classList.toggle('lit', sent ? sent.coming : c === true);
    $('p-step').hidden = !arrived || c === null || !!sent || !party.takes; $('p-step').firstChild.textContent = T[lang][c ? 'stepYes' : 'stepNo'];
    $('p-fields').hidden = !fields; $('p-who').hidden = fields; $('p-who').firstElementChild.textContent = `${val('p-name')}, ${val('p-email')}`;
    $('p-form').hidden = !!sent || !party.takes; $('p-done').hidden = !sent; $('p-shut').hidden = party.takes || !!sent || party.loading;
    if (sent) {
      const [h, a, b] = $('p-done').children; h.textContent = t(sent.coming ? 'okYes' : 'okNo', sent.name);
      a.textContent = sent.coming ? `${sent.guests === 1 ? T[lang].p1 : t('pn', sent.guests)}${party.day ? ', ' + day(party.day) : ''}${party.from ? ', ' + $('p-time').textContent : ''}` : T[lang].later;
      $('p-cal').hidden = !sent.coming || !party.cal;
      if (party.cal) {
        $('p-ics').href = '/api/party/kalender.ics' + (lang === 'en' ? '?lang=en' : '');
        $('p-google').href = 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: T[lang].event, dates: party.cal.join('/'), ctz: 'Europe/Zurich', location: 'Hyakai, Archhöfe, Archplatz 2, 8400 Winterthur' });
      }
      b.textContent = sent.coming ? 'Hyakai, Archhöfe, Archplatz 2, 8400\u00a0Winterthur' : '';
    }
  }
  function read(h = location.hash.slice(1)) {
    if (!/^(ja|nein|en)(&|$)|(^|&)(name|email)=/.test(h)) return;
    const q = new URLSearchParams(h), clean = (v, n) => (v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
    sent = undefined; arrived = q.has('ja') || q.has('nein'); $('p-yes').checked = q.has('ja'); $('p-no').checked = q.has('nein'); if (q.has('en')) lang = 'en';
    link = clean(q.get('name'), 100); $('p-name').value = link; $('p-email').value = clean(q.get('email')?.trim().replace(/ /g, '+'), 200);
    fields = !(link && /^\S+@\S+\.\S+$/.test(val('p-email')));
    // Keeps the guest's details out of the address, so a copied link does not carry them along.
    try { sessionStorage.setItem('party', h); history.replaceState(null, '', location.pathname + location.search); } catch { /* stays in the address */ }
    draw();
  }
  async function load() {
    try { const r = await api('GET', '/api/party'); if (r.ok) party = await r.json(); else throw 0; } catch { party = { ...party, loading: true }; $('p-msg').textContent = ''; $('p-shut').hidden = false; $('p-shut').textContent = T[lang].offline; draw(); $('p-shut').hidden = false; $('p-shut').textContent = T[lang].offline; return; }
    count(val('p-guests')); draw();
  }
  $('p-form').addEventListener('change', e => { $('p-msg').textContent = ''; if (e.target.id === 'p-guests') count(parseInt(e.target.value, 10)); draw(); });
  $('p-less').onclick = () => count(+val('p-guests') - 1); $('p-more').onclick = () => count(+val('p-guests') + 1);
  $('p-step').firstChild.onclick = () => { $('p-send').scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); $('p-send').focus({ preventScroll: true }); };
  $('p-change').onclick = () => { fields = true; draw(); $('p-name').focus(); };
  $('p-lang').onclick = () => { lang = lang === 'de' ? 'en' : 'de'; $('p-msg').textContent = ''; draw(); };
  if (window.partyApi) $('p-ics').onclick = e => { e.preventDefault(); $('p-cal').firstElementChild.textContent = T[lang].calDemo; };
  $('p-again').onclick = () => { sent = undefined; draw(); $(coming() ? 'p-yes' : 'p-no').focus(); };
  $('p-form').addEventListener('submit', async e => {
    e.preventDefault(); $('p-msg').textContent = '';
    if (coming() === null) { $('p-msg').textContent = T[lang].pick; return; }
    count(parseInt(val('p-guests'), 10)); $('p-send').disabled = true;
    try {
      const r = await api('POST', '/api/party' + (lang === 'en' ? '?lang=en' : ''), { coming: coming(), guests: +val('p-guests'), name: val('p-name'), email: val('p-email'), website: val('p-website') }), d = await r.json();
      if (!r.ok) { $('p-msg').textContent = d.fehler; if (r.status === 400) { fields = true; draw(); } } else { sent = d; draw(); $('p-done').focus(); $('p-done').scrollIntoView({ block: 'center' }); }
    } catch { $('p-msg').textContent = T[lang].offline; }
    $('p-send').disabled = false;
  });
  window.partyShow = read;
  addEventListener('hashchange', () => read()); addEventListener('party:reload', load);
  party.loading = true;
  if (!location.hash.slice(1)) try { const h = sessionStorage.getItem('party'); if (h) history.replaceState(null, '', '#' + h); } catch { /* no memory */ }
  read(); draw(); load();
}
