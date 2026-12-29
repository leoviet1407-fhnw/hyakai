// The newsletter for guests: signing up, and the two links in the e-mails (newsletter.html#ja=… and #nein=…). Opening a link changes nothing; only the button does.
{
  const { el, api, W } = window.hyakai;
  const say = (box, title, words) => { box.replaceChildren(el('h2', { textContent: title }), el('p', { textContent: words })); box.hidden = false; box.tabIndex = -1; box.focus(); };
  for (const form of document.querySelectorAll('.news-form')) {
    const msg = form.querySelector('.msg'), b = form.querySelector('.btn');
    form.addEventListener('submit', async e => {
      e.preventDefault(); msg.textContent = ''; b.disabled = true;
      try {
        const r = await api('POST', '/api/newsletter', Object.fromEntries(new FormData(form)));
        form.reset(); form.hidden = true; say(form.parentElement.querySelector('.news-done'), W('newsSent'), W('newsSentText', { email: r.email }));
      } catch (x) { msg.textContent = x.message; }
      b.disabled = false;
    });
  }
  const page = document.querySelector('[data-news=page]'), first = page && [...page.childNodes];
  function link() {
    const [, what, token] = /^#(ja|nein)=([0-9a-f]+)$/.exec(location.hash) ?? []; if (!page || !token) return;
    const on = what === 'ja', msg = el('p', { className: 'msg', role: 'alert' }), b = el('button', { type: 'button', className: 'btn', textContent: W(on ? 'newsYes' : 'newsOffYes') });
    b.onclick = async () => {
      msg.textContent = ''; b.disabled = true;
      try { await api('POST', '/api/newsletter/' + (on ? 'bestaetigen' : 'abmelden'), { token }); say(page, W(on ? 'newsDone' : 'newsGone'), W(on ? 'newsDoneText' : 'newsGoneText')); }
      catch (x) { if (x.code === 'token') page.replaceChildren(el('p', { className: 'msg', textContent: x.message }), ...first); else { msg.textContent = x.message; b.disabled = false; } }
    };
    page.replaceChildren(el('p', { textContent: W(on ? 'newsAsk' : 'newsOff') }), el('div', { className: 'actions' }, b), msg);
  }
  link(); addEventListener('hashchange', link);
}
