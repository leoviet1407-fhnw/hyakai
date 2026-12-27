// The line at the top of every staff page. current: 'team', 'karte' or 'gaeste'. The page itself handles the button "staff-out".
export function staffNav(current, link = page => page + '.html', pages = ['team', 'karte', 'gaeste']) {
  const NAMES = { team: 'Reservationen', karte: 'Website', gaeste: 'Eröffnungsfeier' };
  return `<nav class="staff-nav" aria-label="Team"><div>${pages.map(p => `<a href="${link(p)}"${p === current ? ' aria-current="page"' : ''}>${NAMES[p]}</a>`).join('')}</div><button type="button" id="staff-out">Abmelden</button></nav>`;
}
