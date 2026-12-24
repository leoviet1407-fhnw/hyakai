// Group requests: the guest's form, and the list of open requests on the team page.
{
  const { $, el, api, T, preview } = window.hyakai, form = $('grp-form'), list = $('team-groups');
  if (form) {
    const done = $('grp-done'), msg = form.querySelector('.msg'), day = form.elements.datum;
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Zurich' }); day.min = today > day.dataset.from ? today : day.dataset.from;
    form.addEventListener('submit', async e => {
      e.preventDefault(); msg.textContent = ''; const b = form.querySelector('.btn'); b.disabled = true;
      try {
        const r = await api('POST', '/api/anfrage', Object.fromEntries(new FormData(form)));
        done.replaceChildren(el('h2', { textContent: T('Danke für Ihre Anfrage', 'Thank you for your request') }), el('p', { textContent: `${r.tag}, ${r.personen} ${T('Personen', 'guests')}` }),
          el('p', { textContent: preview ? T('In dieser Vorschau wurde nichts verschickt.', 'Nothing was sent in this preview.') : T('Wir melden uns bei Ihnen. Ihr Tisch ist noch nicht reserviert.', 'We will get back to you. Your table is not reserved yet.') }));
        form.reset(); form.hidden = true; done.hidden = false; done.focus();
      } catch (x) { msg.textContent = x.message; }
      b.disabled = false;
    });
    addEventListener('hyakai:view', e => { if (e.detail === 'gruppen') { form.hidden = false; done.hidden = true; } });
  }
  if (list) {
    const load = async () => {
      let all; try { all = (await api('GET', '/api/team/anfragen')).anfragen; } catch { list.replaceChildren(); return; } // not logged in yet
      list.replaceChildren(...(all.length ? [el('h2', { textContent: 'Offene Gruppenanfragen' }), el('ul', { className: 'requests' }, ...all.map(r => {
        const b = el('button', { type: 'button', className: 'link', textContent: 'Erledigt' }); b.setAttribute('aria-label', `Anfrage von ${r.name} ist erledigt`);
        b.onclick = async () => { try { await api('POST', '/api/team/anfrage-erledigt', { id: r.id }); load(); } catch (x) { b.after(el('p', { textContent: x.message })); } };
        return el('li', {}, el('div', {}, el('strong', { textContent: `${r.tag}${r.time ? `, ${r.time} Uhr` : ''}, ${r.guests} Personen` }), el('p', { textContent: [r.name, r.company, { og: 'Oben, 1. OG', eg: 'Unten, EG' }[r.floor] ?? 'Etage offen', r.lang === 'en' && 'Englisch'].filter(Boolean).join(', ') }),
          el('p', {}, el('a', { href: 'tel:' + r.phone.replace(/[^\d+]/g, ''), textContent: r.phone }), ' ', el('a', { href: 'mailto:' + encodeURIComponent(r.email).replace('%40', '@'), textContent: r.email })), r.message ? el('p', { textContent: r.message }) : null), b);
      }))] : []));
    };
    // The team page announces each time it has loaded its day (booking.js).
    addEventListener('hyakai:team', load);
  }
}
