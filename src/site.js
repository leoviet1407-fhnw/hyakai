{
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const stage = document.querySelector('.stage');

  const store = { get: k => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* private mode */ } } };
  const root = document.documentElement;

  // Press a floor: one camera move into the room. It ends exactly where the floor page shows
  // the same picture, so the page change itself is invisible. Going home is a plain soft fade.
  // ROOMS = [x, y, width, height] of each room picture inside the drawing (see scripts/photo-art.py).
  const ROOMS = {
    wide: { size: 1600, og: [354, 422, 552, 173], eg: [912, 716, 632, 250] },
    phone: { size: 780, og: [40, 300, 702, 346], eg: [22, 862, 736, 490] },
  };
  const EASE = 'cubic-bezier(.62,.02,.16,1)';

  function camera(floor) {
    const phone = matchMedia('(max-width:700px)').matches, art = phone ? ROOMS.phone : ROOMS.wide;
    const scene = stage.querySelector('.scene'), veil = stage.querySelector('.veil'), close = scene.querySelector(`[data-room=${floor}]`);
    const box = stage.getBoundingClientRect(), k = box.width / art.size, [x, y, w, h] = art[floor].map(n => n * k);

    // Where the picture sits on the floor page: full width, right under the header.
    const top = document.querySelector('.top').getBoundingClientRect().bottom + scrollY, W = document.documentElement.clientWidth; // the page, not the drawing
    const probe = document.createElement('div'); probe.style.cssText = 'position:absolute;visibility:hidden;height:var(--room)'; // the height the floor page gives its picture
    document.body.append(probe); const H = probe.getBoundingClientRect().height; probe.remove();
    const s = Math.max(W / w, H / h);
    // The close-up has the shape of the floor page's picture, so the team's own photos land exactly too.
    Object.assign(close.style, { left: x + (w - W / s) / 2 + 'px', top: y + (h - H / s) / 2 + 'px', width: W / s + 'px', height: H / s + 'px' });
    const to = `translate(${W / 2 - box.left - (x + w / 2) * s}px,${top + H / 2 - box.top - (y + h / 2) * s}px) scale(${s})`;
    veil.style.top = top + H + 'px';

    const o = { duration: 900, easing: EASE, fill: 'both' };
    const run = [
      scene.animate({ transform: ['translate(0px,0px) scale(1)', to] }, o),
      close.animate({ opacity: [0, 1, 1], offset: [0, .45, 1] }, o),
      veil.animate({ opacity: [0, 0, 1], transform: ['translateY(30%)', 'translateY(30%)', 'none'], offset: [0, .25, 1] }, o),
    ];
    let ghost;
    if (scrollY) { // the header is scrolled away: bring it back during the move
      ghost = document.createElement('div'); ghost.className = 'ghost'; ghost.setAttribute('aria-hidden', 'true'); ghost.inert = true;
      document.querySelectorAll('.note,.top').forEach(n => ghost.append(n.cloneNode(true)));
      document.body.append(ghost);
      run.push(ghost.animate({ opacity: [0, 1] }, { ...o, duration: 400 }));
    }
    const reset = () => { run.forEach(a => a.cancel()); ghost?.remove(); stage.classList.remove('go'); };
    return { done: Promise.all(run.map(a => a.finished)), reset };
  }

  if (stage) {
    // Decode the close-up pictures early, so the first press does not stutter.
    addEventListener('load', () => stage.querySelectorAll('.close').forEach(i => i.decode().catch(() => {})));
    let move;
    stage.addEventListener('click', e => {
      const a = e.target.closest('[data-floor]');
      if (!a || calm.matches || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (move) return;
      stage.classList.add('go');
      store.set('arrive', '1');
      move = camera(a.dataset.floor);
      move.done.then(() => { location.href = a.getAttribute('href'); }, () => {});
    });
    // Arriving home. From a floor the pages fade into each other (view transition); older browsers fade the building in.
    window.hyakaiHome = () => {
      move?.reset(); move = null;
      const from = store.get('from'); store.set('from', '');
      if (store.get('seen')) root.classList.add('seen'); else store.set('seen', '1');
      if (!from) return;
      root.classList.add('seen');
      if (!document.startViewTransition && !calm.matches) stage.animate({ opacity: [0, 1] }, { duration: 450, easing: 'ease-out' });
    };
    if (!document.querySelector('[data-view]')) addEventListener('pageshow', window.hyakaiHome);
  }
  // Pages fade their text in over the floor colour. Real site only; the preview does this in preview.js.
  if (!document.querySelector('[data-view]')) {
    const cls = document.body.classList;
    if (store.get('arrive')) { store.set('arrive', ''); cls.add('arrive'); }
    if (!stage) store.set('from', cls.contains('og-page') ? 'og' : cls.contains('eg-page') ? 'eg' : '');
  }

  // "Zurück" goes to the page the guest came from. After a shared link there is none on this site, so it follows its address.
  if (!document.querySelector('[data-view]')) document.addEventListener('click', e => {
    if (!e.target.closest('[data-back]') || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (history.length > 1 && document.referrer.startsWith(location.origin + '/')) { e.preventDefault(); history.back(); }
  });

  // The lift: remember that it was used, so the two floors fade into each other (CSS view transition).
  document.addEventListener('click', e => { if (e.target.closest('[data-lift]') && !calm.matches) store.set('lift', '1'); });

  // "Reservieren" on a floor page arrives with that floor chosen.
  const choose = floor => { const r = document.getElementById('res-' + floor); if (r) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); } };
  // On an event, its date is filled in too. The form checks which days are possible.
  const pickDay = day => { const f = document.querySelector('#res-form [name=datum]'); if (f && /^\d{4}-\d\d-\d\d$/.test(day ?? '')) { f.value = day; f.dispatchEvent(new Event('change', { bubbles: true })); } };
  const asked = new URLSearchParams(location.search); choose(asked.get('etage')); pickDay(asked.get('datum'));
  document.addEventListener('click', e => { const b = e.target.closest('[data-book]'); if (b) { choose(b.dataset.book); pickDay(b.dataset.date); } });
}
