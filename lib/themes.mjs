// Räume: wo die Beratung stattfindet. Nur Darstellung; auf die Beratung selbst hat der Raum keinen Einfluss.
// Farben und Schriften stehen in public/app.css unter [data-theme="…"], die Bilder unter public/art/themes/<id>/.

export const THEMES = [
  { id: 'tafel', convene: 'Tafel einberufen', name: 'Tafelrunde', place: 'Gewölbesaal bei Kerzenlicht', group: 'Ihre Tafelrunde', of: 'der Tafelrunde',
    art: '/art', swatch: ['#120e0b', '#d8b26a', '#7e2a20'] },
  { id: 'konferenz', convene: 'Beirat einberufen', name: 'Vorstandsetage', place: 'Konferenzsaal über der Stadt zur blauen Stunde', group: 'Ihr Beirat', of: 'des Beirats',
    swatch: ['#0c1017', '#9cc0ea', '#1f3a5f'] },
  { id: 'bruecke', convene: 'Crew rufen', name: 'Kommandobrücke', place: 'Brücke eines Sternenschiffs vor einem Nebel', group: 'Ihre Brückencrew', of: 'der Brückencrew',
    swatch: ['#05080f', '#5fd4e6', '#0b6478'] },
  { id: 'buero', convene: 'Team zusammenrufen', name: 'Besprechungsraum', place: 'Büro am späten Nachmittag, Whiteboard und Pflanzen', group: 'Ihr Team', of: 'des Teams',
    swatch: ['#121412', '#f3c74f', '#b8322a'] },
  { id: 'kaffee', convene: 'Runde zusammenrufen', name: 'Kaffeehausrunde', place: 'Altes Kaffeehaus an einem Regenabend', group: 'Ihre Kaffeerunde', of: 'der Kaffeerunde',
    swatch: ['#140d0a', '#e3ad7a', '#7a1f2b'] },
  { id: 'elben', convene: 'Rat einberufen', name: 'Rat im Elbental', place: 'Ratsterrasse in einem verborgenen Tal, Herbstabend', group: 'Ihr Rat', of: 'des Rates',
    swatch: ['#0e1210', '#dccf98', '#2f5d3a'] },
  { id: 'helden', convene: 'Team zusammenrufen', name: 'Heldenquartier', place: 'Lagebesprechung im Hauptquartier über der Stadt', group: 'Ihre Einsatztruppe', of: 'der Einsatztruppe',
    swatch: ['#08090c', '#ff5a5f', '#a3161c'] },
  { id: 'schiff', convene: 'Offiziere rufen', name: 'Kapitänskajüte', place: 'Achterkajüte eines Dreimasters bei Mondlicht', group: 'Ihr Offiziersrat', of: 'des Offiziersrats',
    swatch: ['#070b10', '#dcae62', '#6e1d1d'] },
  { id: 'gericht', convene: 'Kammer einberufen', name: 'Kammerberatung', place: 'Beratungszimmer eines alten Gerichts', group: 'Ihre Kammer', of: 'der Kammer',
    swatch: ['#0d100e', '#86c79c', '#1f3f8a'] }
].map((t) => {
  const base = t.art || `/art/themes/${t.id}`;
  return { ...t, table: `${base}/table.jpg`, thumb: t.id === 'tafel' ? '/art/themes/tafel-thumb.jpg' : `${base}/thumb.jpg` };
});

export const DEFAULT_THEME = 'tafel';
export const themeById = (id) => THEMES.find((t) => t.id === id) || THEMES[0];
