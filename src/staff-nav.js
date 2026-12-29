// The line at the top of every staff page. current: 'team', 'karte', 'newsletter-team' or 'gaeste'. home: the website guests see. The page itself handles the button "staff-out".
export function staffNav(current, link = page => page + '.html', pages = ['team', 'karte', 'newsletter-team', 'gaeste'], home = './') {
  const NAMES = { team: 'Reservationen', karte: 'Website', 'newsletter-team': 'Newsletter', gaeste: 'Eröffnungsfeier' };
  return `<nav class="staff-nav" aria-label="Team"><a class="staff-home" href="${home}" aria-label="Zur Startseite der Website"><i aria-hidden="true">←</i><span>Startseite</span></a><div>${pages.map(p => `<a href="${link(p)}"${p === current ? ' aria-current="page"' : ''}>${NAMES[p]}</a>`).join('')}</div><button type="button" id="staff-out">Abmelden</button></nav>`;
}
