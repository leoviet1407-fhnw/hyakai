// The website preview, opened in the editor, with sample dishes and hours. Run "npm run preview" first.
//   node scripts/editor-preview.mjs → preview/ (changed in place)
import { readFileSync, writeFileSync } from 'node:fs';
const dish = (n, price, text) => ({ name: 'Beispielgericht ' + n, nameEn: 'Sample dish ' + n, price, text, textEn: '', info: '', infoEn: '' }), short = 'Kurze Beschreibung des Gerichts';
const lunch = ['11:30', '14:00'], dinner = ['17:30', '22:00'], week = (list, sat) => Object.fromEntries([...['mo', 'di', 'mi', 'do', 'fr'].map(d => [d, list]), ['sa', sat], ['so', []]]);
const seed = {
  og: [{ title: 'Vorspeisen', titleEn: 'Starters', items: [dish(1, '21.50', short), dish(2, '23.00', short), { ...dish(3, '19.50', short), off: true }] }, { title: 'Hauptgerichte', titleEn: 'Main courses', items: [dish(4, '18.50', short), dish(5, '22.00', '')] }],
  eg: [{ title: 'Tagsüber', titleEn: 'During the day', items: [dish(6, '9.50', short), dish(7, '11.00', short)] }, { title: 'Ab 17 Uhr', titleEn: 'From 17:00', items: [dish(8, '14.50', short)] }, { title: 'Getränke', titleEn: 'Drinks', items: [] }],
  hours: { og: week([lunch, dinner], [['11:30', '22:00']]), eg: week([['17:00', '22:00']], [['17:00', '23:00']]), closed: [], special: [] },
};
const start = `<script>try{if(!localStorage.getItem('hyakai-editor-sample')){for(const k of ['hyakai-versions','hyakai-bookings'])localStorage.removeItem(k);localStorage.setItem('hyakai-menus',${JSON.stringify(JSON.stringify(Object.fromEntries(Object.entries(seed).map(([k, menu]) => [k, { version: 1, menu }]))))});localStorage.setItem('hyakai-editor-sample','1')}}catch{}if(!location.hash)location.hash='karte'</script>`;
const file = 'preview/index.html', html = readFileSync(file, 'utf8');
writeFileSync(file, html.replace(/<title>[^<]*<\/title>/, '<title>Hyakai website editor</title>').replace(/(<meta name="claude:search" content=")[^"]*/, '$1Preview of the staff editor for a restaurant website. Staff choose what to change, such as menus, prices, opening hours, photos or texts, see the page beside the form and publish. German interface, warm white with red and black. Sample dishes and hours.').replace('</head>', '<style>.staff-nav a:not([aria-current]),.staff-nav button{display:none!important}</style></head>') // only the editor is shown here
  .replace(/<body([^>]*)>/, `<body$1>${start}`));
