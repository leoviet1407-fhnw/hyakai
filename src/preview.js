// Preview only: all pages in one file, switched by the part after # in the address.
{
  const views = [...document.querySelectorAll('[data-view]')];
  const show = (first, lift) => {
    const id = location.hash.slice(1) || 'home', v = views.find(x => x.dataset.view === id) || views[0];
    views.forEach(x => { x.hidden = x !== v; });
    document.body.className = v.dataset.body + (first || lift ? '' : ' arrive'); document.title = v.dataset.title;
    document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === '#' + id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    if (!first) { scrollTo({ top: 0, behavior: 'instant' }); v.focus({ preventScroll: true }); }
    const floor = { 'og-page': 'og', 'eg-page': 'eg' }[v.dataset.body];
    dispatchEvent(new CustomEvent('hyakai:view', { detail: id }));
    if (id === 'home' || v === views[0]) window.hyakaiHome?.();
    try { sessionStorage.setItem('from', floor || ''); } catch { /* private mode */ }
  };
  // "Zurück": the pages seen so far, because the preview is a single page for the browser.
  const trail = [location.hash];
  document.querySelector('[data-back]').addEventListener('click', e => { if (trail.length > 1) { e.preventDefault(); history.back(); } });
  addEventListener('hashchange', () => {
    if (trail.at(-2) === location.hash) trail.pop(); else trail.push(location.hash);
    if (window.hyakaiStale && location.hash !== '#karte') { location.reload(); return; } // something was published: draw all pages again
    let lift; try { lift = sessionStorage.getItem('lift') || (['', '#home'].includes(location.hash) && sessionStorage.getItem('from')); sessionStorage.removeItem('lift'); } catch { /* private mode */ }
    if (lift && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(() => show(false, true)); else show();
  });
  document.querySelector('.lang').addEventListener('click', e => {
    e.preventDefault();
    try { sessionStorage.setItem('lang', e.currentTarget.dataset.lang); } catch { return; }
    if (['#team', '#karte', '#404'].includes(location.hash)) location.hash = 'home';
    location.reload();
  });
  show(true);
  const form = document.getElementById('res-form'), hot = window.claude?.hot;
  hot?.snapshot?.(() => Object.fromEntries(new FormData(form)));
  hot?.ready?.(d => { for (const [k, v] of Object.entries(d || {})) if (form.elements[k]) form.elements[k].value = v; });
}
