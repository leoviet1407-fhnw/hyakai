// Runs inside the editor's page view. It shows what the editor sends and reports what was pressed.
{
  const tell = m => parent.postMessage({ hyakai: 'frame', ...m }, '*');
  const at = path => [...document.querySelectorAll('[data-edit]')].find(n => n.dataset.edit === path);
  let chosen = '';
  function dress() {
    for (const n of document.querySelectorAll('[data-edit]')) {
      n.classList.toggle('ed-on', !!chosen && n.dataset.edit === chosen);
      if (!n.matches('button,a')) { n.tabIndex = 0; n.setAttribute('role', 'button'); }
    }
  }
  // Changes only what is different, so the page does not flicker or jump while someone types.
  function morph(old, next) {
    if (old.nodeType !== next.nodeType || old.nodeName !== next.nodeName) { old.replaceWith(next); return; }
    if (old.nodeType !== 1) { if (old.nodeValue !== next.nodeValue) old.nodeValue = next.nodeValue; return; }
    for (const a of [...old.attributes]) if (!next.hasAttribute(a.name)) old.removeAttribute(a.name);
    for (const a of next.attributes) if (old.getAttribute(a.name) !== a.value) old.setAttribute(a.name, a.value);
    const a = [...old.childNodes], b = [...next.childNodes];
    b.forEach((n, i) => a[i] ? morph(a[i], n) : old.append(n));
    a.slice(b.length).forEach(n => n.remove());
  }
  addEventListener('message', e => {
    if (e.source !== parent || e.data?.hyakai !== 'editor') return;
    const { html, look, top, select, show } = e.data;
    if (html !== undefined) { const next = document.createElement('body'); next.innerHTML = html; next.className = look ?? document.body.className; morph(document.body, next); }
    if (top) scrollTo({ top: 0, behavior: 'instant' });
    if (select !== undefined) chosen = select;
    dress();
    if (show && chosen) at(chosen)?.scrollIntoView({ block: 'center' });
  });
  addEventListener('click', e => {
    e.preventDefault(); e.stopPropagation();
    const link = e.target.closest('a[href]'), to = link?.getAttribute('href') ?? '', floor = e.target.closest('.hit a');
    // A button or link with one text in it: pressing its edge means that text too.
    const inside = e.target.closest('a[href],button,.btn')?.querySelectorAll('[data-edit]') ?? [];
    let n = e.target.closest('[data-edit]'); if (inside.length === 1 && !(n && link?.contains(n))) n = inside[0];
    if (n && !floor) return tell({ edit: n.dataset.edit, to: link?.matches('.lang') ? '' : /^#./.test(to) ? to.slice(1).split('?')[0] : '' });
    if (link?.matches('.lang')) tell({ lang: link.dataset.lang }); else if (/^#./.test(to)) tell({ page: to.slice(1) });
  }, true);
  addEventListener('submit', e => e.preventDefault(), true);
  addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches?.('[data-edit]:not(button,a)')) { e.preventDefault(); e.target.click(); } });
  dress(); tell({ ready: true });
}
