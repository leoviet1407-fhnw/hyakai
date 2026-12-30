// The invitation. The button in the e-mail brings the answer and the guest along after the #, for example
// einladung.html#ja&name=Anna%20Muster&email=anna%40example.ch. That part stays in the browser; it is sent only when the guest confirms.
{
  const $ = id => document.getElementById(id), api = window.partyApi ?? ((m, p, b) => fetch(p, { method: m, ...(b && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }) }));
  const T = {
    de: { home: 'Zur Website', title: 'Seien Sie dabei, wenn Hyakai eröffnet.', thanks: 'Danke für jeden Besuch bei Asiaway. Jetzt wird das Asiaway Restaurant Winterthur zu Hyakai, einem neuen Restaurant auf zwei Etagen in den Archhöfen: unten die BOTTEGA mit italienischer Küche, oben der DINING ROOM mit moderner asiatischer Küche. Der Asiaway Laden und Asiaway in Oerlikon bleiben, wie sie sind.', invite: 'Diesen Neuanfang möchten wir mit Ihnen feiern. Wir laden Sie herzlich zur Eröffnungsfeier ein.',
      day: 'Datum', time: 'Zeit', place: 'Ort', tbc: 'folgt', from: 'ab {a} Uhr', span: '{a} bis {b} Uhr', ask: 'Kommen Sie?', yes: 'Ja, ich komme', no: 'Nein, leider nicht', many: 'Wie viele Personen, mit Ihnen?', less: 'Eine Person weniger', more: 'Eine Person mehr', change: 'Ändern', name: 'Name', email: 'E-Mail', stepYes: 'Noch ein Schritt: Zusage bestätigen ↓', stepNo: 'Noch ein Schritt: Absage bestätigen ↓', send: 'Antwort senden', sendYes: 'Zusage senden', sendNo: 'Absage senden',
      until: 'Bitte antworten Sie bis {d}.', privacy: 'Wir verwenden Ihre Angaben nur für die Feier: für die Planung, eine Erinnerung davor und einen Dank danach per E-Mail.', slot: 'Wann kommen Sie an?', slotFull: 'voll', at: '{a} Uhr', arrive: 'Ankunft {a} Uhr', diet: 'Allergien oder Ernährung (freiwillig)', dietHint: 'Für Sie und Ihre Begleitung, zum Beispiel: 1 Person ohne Erdnüsse, 1 Person vegetarisch.', dietOk: 'Ich bin einverstanden, dass Hyakai diese Angaben speichert, damit die Küche planen kann. Sie werden zwei Tage nach der Feier gelöscht.', cancel: 'Absagen', mineYes: 'Sie haben zugesagt.', mineNo: 'Sie haben abgesagt.', oops: 'Kommt etwas dazwischen? Kurz vor der Feier erhalten Sie eine Erinnerung per E-Mail, mit einem Link zum Absagen.', dead: 'Dieser Link ist nicht mehr gültig.', guest: 'Guten Tag {n}', guests: 'Liebe Gäste', okYes: 'Danke, {n}. Wir freuen uns auf Sie.', okNo: 'Danke für Ihre Antwort, {n}.', p1: '1 Person', pn: '{n} Personen', later: 'Schade, dass es nicht klappt. Hyakai ist ab 1. Februar 2027 für Sie da.', again: 'Antwort ändern', cal: 'In Ihren Kalender eintragen:', calFile: 'iPhone, Mac oder Outlook', calGoogle: 'Google Kalender', event: 'Eröffnungsfeier Hyakai', calDemo: 'In der Vorschau geht nur der Knopf für Google. Auf der Website gehen beide.', shut: 'Die Anmeldung ist geschlossen.', full: 'Die Feier ist leider voll. Neue Zusagen sind nicht mehr möglich. Haben Sie schon zugesagt, bleibt Ihre Antwort gültig.', offline: 'Keine Verbindung. Bitte versuchen Sie es noch einmal.', pick: 'Bitte wählen Sie Ja oder Nein.', other: 'English' },
    en: { home: 'To the website', title: 'Be there when Hyakai opens.', thanks: 'Thank you for every visit to Asiaway. The Asiaway restaurant in Winterthur is now becoming Hyakai, a new restaurant on two floors in the Archhöfe: the BOTTEGA with Italian cooking downstairs, the DINING ROOM with modern Asian cooking upstairs. The Asiaway shop and Asiaway in Oerlikon stay as they are.', invite: 'We would like to celebrate this new beginning with you. You are warmly invited to our opening party.',
      day: 'Date', time: 'Time', place: 'Place', tbc: 'to follow', from: 'from {a}', span: '{a} to {b}', ask: 'Will you come?', yes: 'Yes, I’ll come', no: 'No, sorry', many: 'How many people, including you?', less: 'One person fewer', more: 'One person more', change: 'Change', name: 'Name', email: 'Email', stepYes: 'One more step: confirm your yes ↓', stepNo: 'One more step: confirm your no ↓', send: 'Send answer', sendYes: 'Send my yes', sendNo: 'Send my no',
      until: 'Please answer by {d}.', privacy: 'We use your details only for the party: to plan it, to send a reminder before and a thank-you after by email.', slot: 'When will you arrive?', slotFull: 'full', at: '{a}', arrive: 'arrival {a}', diet: 'Allergies or diet (optional)', dietHint: 'For you and your guests, for example: 1 person without peanuts, 1 person vegetarian.', dietOk: 'I agree that Hyakai saves these details so the kitchen can plan. They are deleted two days after the party.', cancel: 'Cancel my visit', mineYes: 'You have said yes.', mineNo: 'You have said no.', oops: 'Something comes up? Shortly before the party you get a reminder by email with a link to cancel.', dead: 'This link is no longer valid.', guest: 'Hello, {n}', guests: 'Dear guests', okYes: 'Thank you, {n}. We look forward to seeing you.', okNo: 'Thank you for your answer, {n}.', p1: '1 person', pn: '{n} people', later: 'Sorry you can’t make it. Hyakai is open for you from 1 February 2027.', again: 'Change answer', cal: 'Add it to your calendar:', calFile: 'iPhone, Mac or Outlook', calGoogle: 'Google Calendar', event: 'Hyakai opening party', calDemo: 'In the preview only the Google button works. On the website both do.', shut: 'Sign-up is closed.', full: 'Sorry, the party is full and we can’t take new sign-ups. If you have already said yes, your answer still counts.', offline: 'No connection. Please try again.', pick: 'Please choose yes or no.', other: 'Deutsch' },
  };
  let arrived = false, lang = 'de', party = { perGuest: 6, takes: false }, sent, fields = true, link = '', mine, token = '', slot = '', ready;
  const t = (k, n) => T[lang][k].replace(/\{\w\}/, () => n), day = d => new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'de-CH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z'));
  const coming = () => $('p-yes').checked ? true : $('p-no').checked ? false : null, val = id => $(id).value.trim();
  const count = n => { $('p-guests').value = Math.min(party.perGuest, Math.max(1, n || 1)); $('p-less').disabled = val('p-guests') <= 1; $('p-more').disabled = val('p-guests') >= party.perGuest; };

  const people = n => n === 1 ? T[lang].p1 : t('pn', n), line = r => [people(r.guests), party.day && day(party.day), r.slot ? t('arrive', r.slot) : party.from && $('p-time').textContent].filter(Boolean).join(', ');
  // The arrival times. A full one can't be chosen, except by the guest who already has it.
  function times() {
    const all = party.slots ?? []; if (!party.loading && !all.some(s => s.time === slot && !(s.full && mine?.slot !== s.time))) slot = '';
    $('p-slots').lastElementChild.replaceChildren(...all.map(s => {
      const l = document.createElement('label'), i = Object.assign(document.createElement('input'), { type: 'radio', name: 'slot', value: s.time, checked: s.time === slot, disabled: s.full && mine?.slot !== s.time }), b = document.createElement('span');
      b.textContent = t('at', s.time) + (i.disabled ? `, ${T[lang].slotFull}` : ''); l.append(i, b); return l;
    }));
  }
  function draw() {
    document.documentElement.lang = lang;
    document.querySelectorAll('#invite [data-t]').forEach(e => { e.textContent = T[lang][e.dataset.t]; });
    $('p-home').href = lang === 'en' ? 'en/' : './'; $('p-lang').textContent = T[lang].other; $('p-lang').lang = lang === 'en' ? 'de' : 'en';
    $('p-less').setAttribute('aria-label', T[lang].less); $('p-more').setAttribute('aria-label', T[lang].more);
    $('p-hello').textContent = link ? t('guest', link) : T[lang].guests;
    $('p-day').textContent = party.day ? day(party.day) : T[lang].tbc;
    $('p-time').textContent = !party.from ? T[lang].tbc : party.to ? T[lang].span.replace('{a}', party.from).replace('{b}', party.to) : t('from', party.from);
    $('p-until').textContent = party.until ? t('until', day(party.until)) : '';
    const c = coming(); $('p-count').hidden = $('p-food').hidden = c !== true; $('p-slots').hidden = c !== true || !party.slots?.length; $('p-ok').hidden = !val('p-diet');
    times(); $('p-full').hidden = !party.full || c === false;
    $('p-send').textContent = T[lang][c === null ? 'send' : c ? 'sendYes' : 'sendNo'];
    $('invite').classList.toggle('lit', sent ? sent.coming : mine && !mine.edit ? mine.coming : c === true);
    $('p-step').hidden = !arrived || c === null || !!sent || !!mine || !party.takes; $('p-step').firstChild.textContent = T[lang][c ? 'stepYes' : 'stepNo'];
    $('p-fields').hidden = !fields; $('p-who').hidden = fields; $('p-who').firstElementChild.textContent = `${val('p-name')}, ${val('p-email')}`;
    $('p-form').hidden = !!sent || !party.takes || (mine && !mine.edit); $('p-mine').hidden = !mine || mine.edit || !!sent; $('p-change').hidden = !!mine; $('p-again').hidden = !party.takes; $('p-done').hidden = !sent; $('p-shut').hidden = party.takes || !!sent || !!mine || party.loading;
    if (mine) { const [h, a] = $('p-mine').children; h.textContent = T[lang][mine.coming ? 'mineYes' : 'mineNo']; a.textContent = mine.coming ? line(mine) : ''; $('p-cancel').hidden = !mine.canCancel; $('p-edit').hidden = !party.takes; }
    if (sent) {
      const [h, a, b] = $('p-done').children; h.textContent = t(sent.coming ? 'okYes' : 'okNo', sent.name);
      a.textContent = sent.coming ? line(sent) : T[lang].later;
      const cal = party.slots?.find(s => s.time === sent.slot)?.cal ?? party.cal; $('p-cal').hidden = !sent.coming || !cal; $('p-oops').hidden = !sent.coming || !!mine;
      if (cal) {
        $('p-ics').href = '/api/party/kalender.ics?' + new URLSearchParams({ lang, slot: sent.slot });
        $('p-google').href = 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: T[lang].event, dates: cal.join('/'), ctz: 'Europe/Zurich', location: 'Hyakai, Archhöfe, Archplatz 2, 8400 Winterthur' });
      }
      b.textContent = sent.coming ? 'Hyakai, Archhöfe, Archplatz 2, 8400\u00a0Winterthur' : '';
    }
  }
  // The personal link from the reminder. Opening it only shows the answer.
  async function own() {
    let r, d; try { r = await api('POST', '/api/party/mine' + (lang === 'en' ? '?lang=en' : ''), { token }); d = await r.json(); } catch { $('p-shut').hidden = false; $('p-shut').textContent = T[lang].offline; return; }
    await ready; if (!r.ok) { token = ''; $('p-msg').textContent = r.status === 404 ? T[lang].dead : d.fehler; if (!party.takes) { $('p-shut').textContent = $('p-msg').textContent; } return; }
    mine = d; sent = undefined; link = d.name; fields = false; slot = d.slot; $('p-name').value = d.name; $('p-email').value = d.email; $('p-diet').value = d.diet; $('p-dietok').checked = !!d.diet;
    $('p-yes').checked = d.coming; $('p-no').checked = !d.coming; count(d.guests); draw();
  }
  function keep(h) { try { sessionStorage.setItem('party', h); history.replaceState(null, '', location.pathname + location.search); } catch { /* stays in the address */ } }
  function read(h = location.hash.slice(1)) {
    const key = /^antwort=([0-9a-f-]{36})(&en)?$/.exec(h); if (key) { token = key[1]; if (key[2]) lang = 'en'; keep(h); draw(); own(); return; }
    if (!/^(ja|nein|en)(&|$)|(^|&)(name|email)=/.test(h)) return;
    const q = new URLSearchParams(h), clean = (v, n) => (v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
    mine = undefined; token = ''; sent = undefined; arrived = q.has('ja') || q.has('nein'); $('p-yes').checked = q.has('ja'); $('p-no').checked = q.has('nein'); if (q.has('en')) lang = 'en';
    link = clean(q.get('name'), 100); $('p-name').value = link; $('p-email').value = clean(q.get('email')?.trim().replace(/ /g, '+'), 200);
    fields = !(link && /^\S+@\S+\.\S+$/.test(val('p-email')));
    // Keeps the guest's details out of the address, so a copied link does not carry them along.
    keep(h);
    draw();
  }
  async function load() {
    try { const r = await api('GET', '/api/party'); if (r.ok) party = await r.json(); else throw 0; } catch { party = { ...party, loading: true }; $('p-msg').textContent = ''; $('p-shut').hidden = false; $('p-shut').textContent = T[lang].offline; draw(); $('p-shut').hidden = false; $('p-shut').textContent = T[lang].offline; return; }
    count(val('p-guests')); draw();
  }
  $('p-form').addEventListener('change', e => { $('p-msg').textContent = ''; if (e.target.id === 'p-guests') count(parseInt(e.target.value, 10)); if (e.target.name === 'slot') slot = e.target.value; else draw(); });
  $('p-diet').addEventListener('input', () => { $('p-ok').hidden = !val('p-diet'); });
  $('p-less').onclick = () => count(+val('p-guests') - 1); $('p-more').onclick = () => count(+val('p-guests') + 1);
  $('p-step').firstChild.onclick = () => { $('p-send').scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); $('p-send').focus({ preventScroll: true }); };
  $('p-change').onclick = () => { fields = true; draw(); $('p-name').focus(); };
  $('p-lang').onclick = () => { lang = lang === 'de' ? 'en' : 'de'; $('p-msg').textContent = ''; draw(); };
  if (window.partyApi) $('p-ics').onclick = e => { e.preventDefault(); $('p-cal').firstElementChild.textContent = T[lang].calDemo; };
  $('p-edit').onclick = () => { mine.edit = true; draw(); $(coming() ? 'p-yes' : 'p-no').focus(); };
  $('p-cancel').onclick = async () => {
    $('p-minemsg').textContent = ''; $('p-cancel').disabled = true;
    try { const r = await api('POST', '/api/party/cancel' + (lang === 'en' ? '?lang=en' : ''), { token }), d = await r.json(); if (r.ok) { $('p-yes').checked = false; $('p-no').checked = true; $('p-diet').value = ''; $('p-dietok').checked = false; done(d); load(); } else $('p-minemsg').textContent = d.fehler; } catch { $('p-minemsg').textContent = T[lang].offline; }
    $('p-cancel').disabled = false;
  };
  $('p-again').onclick = () => { sent = undefined; if (mine) mine.edit = true; draw(); $(coming() ? 'p-yes' : 'p-no').focus(); };
  $('p-form').addEventListener('submit', async e => {
    e.preventDefault(); $('p-msg').textContent = '';
    if (coming() === null) { $('p-msg').textContent = T[lang].pick; return; }
    count(parseInt(val('p-guests'), 10)); $('p-send').disabled = true;
    try {
      const r = await api('POST', '/api/party' + (lang === 'en' ? '?lang=en' : ''), { coming: coming(), guests: +val('p-guests'), name: val('p-name'), email: val('p-email'), slot, diet: val('p-diet'), dietOk: $('p-dietok').checked, website: val('p-website') }), d = await r.json();
      if (!r.ok) { $('p-msg').textContent = d.fehler; if (r.status === 400 && !mine && !(val('p-name') && $('p-email').checkValidity())) { fields = true; draw(); } if (r.status === 409) load(); } else { done(d); load(); }
    } catch { $('p-msg').textContent = T[lang].offline; }
    $('p-send').disabled = false;
  });
  const done = d => { if (mine) Object.assign(mine, d); sent = d; draw(); $('p-done').focus(); $('p-done').scrollIntoView({ block: 'center' }); };
  window.partyShow = read;
  addEventListener('hashchange', () => read()); addEventListener('party:reload', load);
  party.loading = true;
  if (!location.hash.slice(1)) try { const h = sessionStorage.getItem('party'); if (h) history.replaceState(null, '', '#' + h); } catch { /* no memory */ }
  draw(); ready = load(); read();
}
