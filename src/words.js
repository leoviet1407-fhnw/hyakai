// Every fixed word guests see: buttons, labels, messages and e-mails. The team can change them all in the editor.
// Each group: [name, page on which it is seen, { key: [German, English, options] }]
// {in braces}: filled in by the site · also: more of them that may be used · must: may not be removed · note: shown to the team · name: title in the editor · long: several lines · client: needed by the scripts in the browser
export const GROUPS = {
  all: ['Überall auf der Website', 'home', {
    reserve: ['Reservieren', 'Reserve'], back: ['Zurück', 'Back', { page: 'kontakt' }], navBuffet: ['Buffet', 'Buffet'], navGroups: ['Gruppen', 'Groups'], navContact: ['Kontakt', 'Contact'],
    footBuffet: ['Mittagsbuffet', 'Lunch buffet'], footLegal: ['Impressum', 'Legal notice'], footPrivacy: ['Datenschutz', 'Privacy'], langButton: ['EN', 'DE', { note: 'Knopf, der zur anderen Sprache wechselt.' }],
    tbc: ['folgt', 'to follow', { note: 'Steht überall, wo eine Angabe noch fehlt.' }], map: ['Auf der Karte ansehen', 'View on the map'],
    skip: ['Zum Inhalt', 'Skip to content', { note: 'Nur für Gäste, die mit Tastatur oder Vorleseprogramm lesen.' }], mainMenu: ['Hauptmenü', 'Main menu', { note: 'Nur für Vorleseprogramme.' }],
    logoLabel: ['{restaurant}, Startseite', '{restaurant}, home', { note: 'Wird beim Logo vorgelesen.' }], langLabel: ['English version', 'Deutsche Version', { note: 'Wird beim Sprachknopf vorgelesen.' }],
  }],
  home: ['Startseite', 'home', {
    homeHeading: ['{restaurant} Winterthur: {oben}, {unten}', '{restaurant} Winterthur: {oben}, {unten}', { note: 'Unsichtbarer Titel der Startseite, für Google und Vorleseprogramme.' }], toMenu: ['Zur Karte', 'See the menu'],
    cuisine: ['Thailändisch, Vietnamesisch, Internationale Tapas', 'Thai, Vietnamese, International tapas', { note: 'Küchen für Google, mit Komma getrennt.' }],
  }],
  floors: ['Etagen und Lift', 'thai-viet', {
    reserveFloor: ['{etage} reservieren', 'Reserve {etage}'], lift: ['Lift', 'Lift'], here: ['Sie sind hier', 'You are here'], goUp: ['Nach oben fahren', 'Go up'], goDown: ['Nach unten fahren', 'Go down'], liftUp: ['Mit dem Lift nach oben', 'Take the lift up'], liftDown: ['Mit dem Lift nach unten', 'Take the lift down'],
    origin: ['Herkunft von Fleisch, Fisch und Brot', 'Origin of meat, fish and bread'], photos: ['Fotos', 'Photos', { note: 'Nur für Vorleseprogramme.' }],
  }],
  menu: ['Karten', 'thai-viet', {
    chf: ['CHF {preis}', 'CHF {preis}'], menuSoon: ['Die Karte folgt. So wird sie aussehen:', 'The menu will follow. This is how it will look:'], dishName: ['Name des Gerichts', 'Name of the dish', { note: 'Platzhalter, solange noch keine Gerichte eingetragen sind.' }], dishText: ['Kurze Beschreibung', 'Short description', { note: 'Platzhalter, solange noch keine Gerichte eingetragen sind.' }],
  }],
  buffet: ['Buffet', 'mittagsbuffet', {
    buffetFrom: ['Buffet von {zeit}', 'Buffet from {zeit}'], buffetLine: ['Buffet: {tage}, {zeit}', 'Buffet: {tage}, {zeit}'], toBuffet: ['Zum Mittagsbuffet', 'To the lunch buffet'], days: ['Tage', 'Days'], time: ['Zeit', 'Time'], price: ['Preis', 'Price'],
    goodToKnow: ['Gut zu wissen', 'Good to know'], where: ['Wo', 'Where'], buffetWhere: ['{etage}, oben im 1. OG', '{etage}, upstairs on the 1st floor'], when: ['Wann', 'When'], reserveBuffet: ['Reservation fürs Buffet', 'Reserving for the buffet'], allergens: ['Allergene', 'Allergens'], menuOf: ['Zur Karte von {etage}', 'See the {etage} menu'],
    dishCount: ['{nummer} von {anzahl}', '{nummer} of {anzahl}'], dishBlank: ['Gericht {nummer}', 'Dish {nummer}', { note: 'Platzhalter, solange noch keine Gerichte eingetragen sind.' }], dishSoon: ['Name und Beschreibung: folgt', 'Name and description: to follow', { note: 'Platzhalter, solange noch keine Gerichte eingetragen sind.' }],
    dishes: ['Gerichte am Buffet', 'Buffet dishes', { note: 'Nur für Vorleseprogramme.' }], dishBefore: ['Vorheriges Gericht', 'Previous dish', { note: 'Wird beim Pfeil vorgelesen.' }], dishNext: ['Nächstes Gericht', 'Next dish', { note: 'Wird beim Pfeil vorgelesen.' }],
  }],
  hours: ['Öffnungszeiten', 'kontakt', {
    openingHours: ['Öffnungszeiten', 'Opening hours'], closed: ['geschlossen', 'closed'], to: ['bis', 'to'], and: ['und', 'and'], today: ['Heute: {zeiten}', 'Today: {zeiten}'], openFrom: ['Ab {datum} geöffnet', 'Open from {datum}'], closedOn: ['Geschlossen am {daten}', 'Closed on {daten}'], allHours: ['Alle Öffnungszeiten', 'All opening hours', { note: 'Erscheint, wenn die Maus auf der Zeit steht.' }],
  }],
  events: ['Events', 'events', {
    navEvents: ['Events', 'Events'], allEvents: ['Alle Events', 'All events'], noEvents: ['Zurzeit sind keine Events geplant.', 'No events are planned at the moment.'], eventOver: ['Dieser Event ist vorbei.', 'This event is over.'],
    eventDate: ['Datum', 'Date'], eventTime: ['Zeit', 'Time'], eventPlace: ['Ort', 'Place'],
  }],
  lists: ['Uhrzeit und Partner', 'home', { clock: ['{zeit} Uhr', '{zeit}', { client: true }], toWebsite: ['Zur Website', 'Visit website'] }],
  contact: ['Kontakt und Rechtliches', 'kontakt', {
    contactTitle: ['Kontakt', 'Contact'], address: ['Adresse', 'Address'], phone: ['Telefon', 'Phone'], email: ['E-Mail', 'Email'], social: ['Social Media', 'Social media'],
    legalTitle: ['Impressum', 'Legal notice'], company: ['Firma', 'Company'], responsible: ['Verantwortlich', 'Responsible'], uid: ['UID', 'UID'], privacyTitle: ['Datenschutz', 'Privacy'],
  }],
  form: ['Formulare', 'reservieren', {
    reserveTitle: ['Reservieren', 'Reserve'], reserveInfo: ['Sie erhalten die Bestätigung sofort und können {frist} selbst stornieren. Ab {personen} Personen rufen Sie uns bitte an:', 'You get your confirmation at once and can cancel online {frist}. For {personen} guests or more, please call us:', { also: ['stunden'], note: 'Dahinter steht Ihre Telefonnummer. {frist} ist, bis wann Gäste stornieren können. Das und die Zahl ändern Sie unter «Einstellungen».' }],
    cancelUntil: ['bis {stunden} Stunden vorher', 'up to {stunden} hours before', { note: 'Bis wann Gäste selbst stornieren können. Die Zahl ändern Sie unter «Einstellungen».' }], cancelAnytime: ['jederzeit', 'at any time', { note: 'Steht dort, wenn Gäste ohne Frist stornieren können.' }], toGroups: ['Oder schicken Sie uns eine Gruppenanfrage', 'Or send us a group request'],
    floor: ['Etage', 'Floor', { client: true }], date: ['Datum', 'Date', { client: true }], guests: ['Personen', 'Guests'], formTime: ['Zeit', 'Time', { client: true }], name: ['Name', 'Name', { client: true }], wishes: ['Wünsche (freiwillig)', 'Requests (optional)'], leaveEmpty: ['Bitte leer lassen', 'Please leave empty', { note: 'Gehört zu einem unsichtbaren Feld gegen Spam.' }],
    privacyReserve: ['Wir verwenden Ihre Angaben nur für diese Reservation. Mehr dazu unter {link}.', 'We only use your details for this reservation. Read more under {link}.', { must: ['link'], note: '{link} führt zum Datenschutz.' }], reserveNow: ['Jetzt reservieren', 'Reserve now'],
    hintStart: ['Wählen Sie Etage, Datum und Personenzahl, dann sehen Sie die freien Zeiten.', 'Choose a floor, a date and the number of guests to see the free times.', { client: true }], hintFree: ['Diese Zeiten sind frei:', 'These times are free:', { client: true }], hintNone: ['An diesem Tag ist hier kein Tisch frei. Bitte wählen Sie ein anderes Datum oder die andere Etage.', 'No table is free here on this day. Please choose another date or the other floor.', { client: true }],
    groupsFrom: ['Ab {personen} Personen.', 'From {personen} guests.', { note: 'Die Zahl ändern Sie unter «Regeln für Reservationen».' }], groupDate: ['Wunschdatum', 'Preferred date'], floorOpen: ['Noch offen', 'Not sure yet'], groupTime: ['Zeit (freiwillig)', 'Time (optional)'], groupCompany: ['Firma (freiwillig)', 'Company (optional)'], groupPlan: ['Was planen Sie? (freiwillig)', 'What are you planning? (optional)'],
    privacyGroup: ['Wir verwenden Ihre Angaben nur für diese Anfrage. Mehr dazu unter {link}.', 'We only use your details for this request. Read more under {link}.', { must: ['link'], note: '{link} führt zum Datenschutz.' }], groupSend: ['Anfrage senden', 'Send request'], thanks: ['Danke für Ihre Anfrage', 'Thank you for your request', { client: true }], thanksText: ['Wir melden uns bei Ihnen. Ihr Tisch ist noch nicht reserviert.', 'We will get back to you. Your table is not reserved yet.', { client: true }],
  }],
  ticket: ['Bestätigung für Gäste', 'reservation', {
    ticketTitle: ['Ihre Reservation', 'Your reservation'], isNew: ['Ihr Tisch ist reserviert.', 'Your table is reserved.', { client: true }], isOn: ['Ihre Reservation ist bestätigt.', 'Your reservation is confirmed.', { client: true }], isOff: ['Diese Reservation ist storniert.', 'This reservation is cancelled.', { client: true }],
    ticketGuests: ['Gäste', 'Guests', { client: true }], person: ['{anzahl} Person', '{anzahl} guest', { client: true }], persons: ['{anzahl} Personen', '{anzahl} guests', { client: true }],
    mailSent: ['Die Bestätigung ist unterwegs an {email}.', 'The confirmation is on its way to {email}.', { client: true }], saveLink: ['Speichern Sie diesen Link, um die Reservation später anzusehen oder zu stornieren:', 'Save this link to view or cancel your reservation later:', { client: true }], myReservation: ['Meine Reservation', 'My reservation', { client: true }],
    cancel: ['Reservation stornieren', 'Cancel reservation', { client: true }], cancelSure: ['Möchten Sie diese Reservation wirklich stornieren?', 'Do you really want to cancel this reservation?', { client: true }], cancelYes: ['Ja, stornieren', 'Yes, cancel it', { client: true }], cancelNo: ['Nein, behalten', 'No, keep it', { client: true }], openByLink: ['Öffnen Sie diese Seite über den Link in Ihrer Bestätigung.', 'Open this page with the link in your confirmation.', { client: true }],
  }],
  mails: ['E-Mails an Gäste', 'reservation', {
    mailSubject: ['Ihre Reservation im {restaurant}', 'Your reservation at {restaurant}', { also: ['name'] }],
    mailText: ['Guten Tag {name}\n\nIhre Reservation ist bestätigt.\n\n{reservation}\n\n{zusatz}\n\nSie können sie {frist} selbst stornieren:\n{link}\n\nWir freuen uns auf Sie.\n{absender}', 'Hello {name}\n\nYour reservation is confirmed.\n\n{reservation}\n\n{zusatz}\n\nYou can cancel it yourself {frist}:\n{link}\n\nWe look forward to seeing you.\n{absender}', { name: 'E-Mail: Bestätigung', long: 14, also: ['stunden'], must: ['reservation', 'link'], note: '{reservation} ist Etage, Datum, Zeit und Personenzahl. {link} führt zur Reservation. {zusatz} ist der «Zusatz in der Bestätigung per E-Mail». {absender} ist Name und Adresse.' }],
    changedSubject: ['Ihre Reservation im {restaurant} ist geändert', 'Your reservation at {restaurant} has changed', { also: ['name'] }],
    changedText: ['Guten Tag {name}\n\nWir haben Ihre Reservation geändert. Neu gilt:\n\n{reservation}\n\n{zusatz}\n\nSie können sie {frist} selbst stornieren:\n{link}\n\nWir freuen uns auf Sie.\n{absender}', 'Hello {name}\n\nWe have changed your reservation. It is now:\n\n{reservation}\n\n{zusatz}\n\nYou can cancel it yourself {frist}:\n{link}\n\nWe look forward to seeing you.\n{absender}', { name: 'E-Mail: Änderung', long: 12, also: ['stunden'], must: ['reservation', 'link'], note: 'Geht an den Gast, wenn das Team Datum, Zeit, Etage oder Personenzahl ändert.' }],
    remindSubject: ['Bis bald im {restaurant}', 'See you soon at {restaurant}', { also: ['name'] }],
    remindText: ['Guten Tag {name}\n\nWir erinnern Sie gern an Ihre Reservation:\n\n{reservation}\n\n{zusatz}\n\nKommt etwas dazwischen? Sie können {frist} hier stornieren:\n{link}\n\nWir freuen uns auf Sie.\n{absender}', 'Hello {name}\n\nThis is a reminder of your reservation:\n\n{reservation}\n\n{zusatz}\n\nChange of plans? You can cancel here {frist}:\n{link}\n\nWe look forward to seeing you.\n{absender}', { name: 'E-Mail: Erinnerung', long: 12, also: ['stunden'], must: ['reservation', 'link'], note: 'Wie viele Tage vorher, stellen Sie bei den Reservationen unter «Einstellungen» ein.' }],
    offSubject: ['Ihre Reservation im {restaurant} ist storniert', 'Your reservation at {restaurant} is cancelled', { also: ['name'] }],
    offText: ['Guten Tag {name}\n\nDiese Reservation ist storniert:\n\n{reservation}\n\n{absender}', 'Hello {name}\n\nThis reservation is cancelled:\n\n{reservation}\n\n{absender}', { name: 'E-Mail: Stornierung', long: 9, must: ['reservation'], note: '{reservation} ist Etage, Datum, Zeit und Personenzahl. {absender} ist Name und Adresse.' }],
  }],
  errors: ['Meldungen, wenn etwas fehlt', 'reservieren', {
    errFloor: ['Bitte wählen Sie eine Etage.', 'Please choose a floor.'], errDate: ['Bitte wählen Sie ein Datum.', 'Please choose a date.'], errGuests: ['Bitte geben Sie an, wie viele Personen kommen.', 'Please tell us how many guests are coming.'], errTime: ['Bitte wählen Sie eine freie Zeit.', 'Please choose a free time.', { client: true }],
    errName: ['Bitte geben Sie einen Namen an.', 'Please enter a name.'], errEmail: ['Bitte prüfen Sie die E-Mail-Adresse.', 'Please check the email address.'], errPhone: ['Bitte prüfen Sie die Telefonnummer.', 'Please check the phone number.'],
    errTooBig: ['Online sind bis {personen} Personen möglich. Bitte rufen Sie uns an.', 'You can book for up to {personen} guests online. Please call us.'], errTaken: ['Diese Zeit ist leider nicht mehr frei. Bitte wählen Sie eine andere.', 'Sorry, this time is no longer free. Please choose another one.'], errUnknown: ['Diese Reservation haben wir nicht gefunden.', 'We could not find this reservation.'],
    errLate: ['Online ist das nur bis {stunden} Stunden vorher möglich. Bitte rufen Sie uns an.', 'Online you can cancel up to {stunden} hours before. Please call us.'], errBegun: ['Diese Reservation hat schon begonnen. Bitte rufen Sie uns an.', 'This reservation has already started. Please call us.'], errGroupDate: ['Bitte wählen Sie ein Datum ab der Eröffnung.', 'Please choose a date from our opening onwards.'], errGroupSmall: ['Gruppenanfragen sind ab {personen} Personen möglich.', 'Group requests start at {personen} guests.'],
    errOften: ['Zu viele Versuche. Bitte warten Sie ein paar Minuten.', 'Too many attempts. Please wait a few minutes.'], errServer: ['Das hat nicht geklappt. Bitte versuchen Sie es noch einmal oder rufen Sie uns an.', 'That did not work. Please try again or call us.'], errOffline: ['Keine Verbindung. Bitte versuchen Sie es noch einmal oder rufen Sie uns an.', 'No connection. Please try again or call us.', { client: true }],
  }],
  missing: ['Seite nicht gefunden', '404', { missingTitle: ['Diese Seite gibt es nicht', 'This page does not exist'], missingText: ['Vielleicht ist der Link alt oder falsch geschrieben.', 'The link may be old or misspelled.'], toHome: ['Zur Startseite', 'To the homepage'] }],
};
export const WORDS = Object.fromEntries(Object.entries(GROUPS).flatMap(([group, [, page, all]]) => Object.entries(all).map(([k, [de, en, more]]) => [k, { de, en, group, page, ...more, holes: [...holes(de), ...(more?.also ?? [])] }])));
function holes(text) { return [...new Set([...text.matchAll(/\{(\w+)\}/g)].map(m => m[1]))]; }
export const firstWords = () => Object.fromEntries(Object.entries(WORDS).flatMap(([k, w]) => [[k, w.de], [k + 'En', w.en]]));
// The words in one language as a function: say('person', { anzahl: 1 }). An empty word falls back to its first text.
export const speak = (words = {}, lang = 'de') => (key, vars = {}) => (words[key + (lang === 'en' ? 'En' : '')] || WORDS[key][lang === 'en' ? 'en' : 'de']).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
// Until when guests can cancel, as words inside a sentence.
export const cancelTerm = (say, hours) => hours ? say('cancelUntil', { stunden: hours }) : say('cancelAnytime');
// What the scripts in the browser need, still with their {gaps}.
export const clientWords = (words, lang) => { const say = speak(words, lang); return Object.fromEntries(Object.entries(WORDS).filter(([, w]) => w.client).map(([k, w]) => [k, say(k, Object.fromEntries(w.holes.map(h => [h, `{${h}}`])))])); };
// Keeps only what differs from the first text.
export function cleanWords(words) {
  const out = {};
  for (const [k, w] of Object.entries(WORDS)) for (const [key, first] of [[k, w.de], [k + 'En', w.en]]) {
    let v = words?.[key]; if (typeof v !== 'string') continue;
    v = v.replace(/\r\n?/g, '\n').replace(w.long ? /[\u0000-\u0009\u000b-\u001f\u007f]/g : /[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, w.long ? 3000 : 400);
    if (!v || v === first) continue;
    const used = holes(v), wrong = used.find(h => !w.holes.includes(h)), gone = (w.must ?? []).find(h => !used.includes(h));
    if (wrong) return `{${wrong}} kennt die Website hier nicht. Möglich: ${w.holes.map(h => `{${h}}`).join(', ') || 'nichts in Klammern'}.`;
    if (gone) return `Bitte lassen Sie {${gone}} im Text stehen.`;
    out[key] = v;
  }
  return out;
}
