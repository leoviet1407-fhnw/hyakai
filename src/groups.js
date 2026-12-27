// Group requests: the guest's form. The team answers them in its reservations (desk-client.js).
{
  const { $, el, api, T, W, preview } = window.hyakai, form = $('grp-form');
  if (form) {
    const done = $('grp-done'), msg = form.querySelector('.msg'), day = form.elements.datum;
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Zurich' }); day.min = today > day.dataset.from ? today : day.dataset.from;
    form.addEventListener('submit', async e => {
      e.preventDefault(); msg.textContent = ''; const b = form.querySelector('.btn'); b.disabled = true;
      try {
        const r = await api('POST', '/api/anfrage', Object.fromEntries(new FormData(form)));
        done.replaceChildren(el('h2', { textContent: W('thanks') }), el('p', { textContent: `${r.tag}, ${W('persons', { anzahl: r.personen })}` }),
          el('p', { textContent: preview || 'test' in document.body.dataset ? T('Nur ein Test: Das Restaurant bearbeitet diese Anfrage nicht.', 'Test only: the restaurant will not handle this request.') : W('thanksText') }));
        form.reset(); form.hidden = true; done.hidden = false; done.focus();
      } catch (x) { msg.textContent = x.message; }
      b.disabled = false;
    });
    addEventListener('hyakai:view', e => { if (e.detail === 'gruppen') { form.hidden = false; done.hidden = true; } });
  }
}
