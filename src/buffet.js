// The buffet counter: press a dish or use the arrows, its lid lifts and the card below shows what it is.
document.addEventListener('click', e => {
  const b = e.target.closest('.pot,[data-dish]'), box = b?.closest('[data-buffet]');
  if (!box) return;
  const pots = [...box.querySelectorAll('.pot')], now = pots.findIndex(p => p.getAttribute('aria-pressed') === 'true');
  const n = b.dataset.dish ? (now + Number(b.dataset.dish) + pots.length) % pots.length : pots.indexOf(b), pot = pots[n];
  pots.forEach(p => p.setAttribute('aria-pressed', p === pot));
  const card = box.querySelector('.card');
  card.querySelector('small span').textContent = n + 1;
  card.querySelector('h3').textContent = pot.querySelector('b').textContent;
  card.querySelector('p').textContent = pot.dataset.text;
  card.querySelector('.info').textContent = pot.dataset.info;
  // Bring the dish to the middle of the counter without moving the page.
  const row = box.querySelector('.dishes'), li = pot.parentNode;
  row.scrollTo({ left: li.offsetLeft - (row.clientWidth - li.offsetWidth) / 2, behavior: Math.abs(n - now) > 12 || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
});
