// Schreibt das Figurenverzeichnis in docs/handbuch/05-figuren-und-stimmen.md neu,
// direkt aus lib/personas.mjs. Aufruf: node scripts/figurenliste.mjs
import fs from 'node:fs';
import { LIBRARY } from '../lib/personas.mjs';

const FILE = new URL('../docs/handbuch/05-figuren-und-stimmen.md', import.meta.url);
const cell = (s) => String(s || '').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
const world = (m) => cell(String(m.world || '').split(/[,.;]/).slice(0, 3).join(',').trim());
const table = (list) => ['| Figur | Leitfrage | Woran man sie erkennt |', '| --- | --- | --- |',
  ...list.map((m) => `| **${cell(m.name)}**${m.critical ? ' ⚑' : ''} | ${cell(m.lens)} | ${world(m)} |`)].join('\n');

const byName = (a, b) => a.name.localeCompare(b.name, 'de');
const groups = [
  ['Historische Personen', LIBRARY.filter((m) => m.kind === 'real' && m.era === 'historisch' && m.group !== 'unternehmer')],
  ['Zeitgenossen', LIBRARY.filter((m) => m.kind === 'real' && m.era === 'heute' && m.group !== 'unternehmer')],
  ['Unternehmerinnen und Unternehmer', LIBRARY.filter((m) => m.group === 'unternehmer')],
  ['Fiktive Figuren', LIBRARY.filter((m) => m.kind === 'fiktiv')],
  ['Rollen aus der Kanzlei', LIBRARY.filter((m) => m.kind === 'rolle' && m.group === 'kanzlei')],
  ['Rollen aus dem Unternehmen', LIBRARY.filter((m) => m.kind === 'rolle' && m.group === 'unternehmen')],
  ['Rollen aus einem IT-Unternehmen', LIBRARY.filter((m) => m.kind === 'rolle' && m.group === 'it')],
  ['Rollen aus dem Krankenhaus', LIBRARY.filter((m) => m.kind === 'rolle' && m.group === 'krankenhaus')],
  ['Rollen aus dem Militär', LIBRARY.filter((m) => m.kind === 'rolle' && m.group === 'militaer')],
  ['Rollen aus dem persönlichen Umfeld', LIBRARY.filter((m) => m.kind === 'rolle' && m.group === 'privat')],
  ['Menschen aus dem Jahr 2051', LIBRARY.filter((m) => m.group === 'zukunft')]
];

const section = `## Alle ${LIBRARY.length} Figuren

Dieses Verzeichnis entsteht mit \`node scripts/figurenliste.mjs\` aus
\`lib/personas.mjs\` und \`lib/figures/\`. ⚑ markiert die ${LIBRARY.filter((m) => m.critical).length} kritischen Figuren:
Machtmenschen, Zyniker, Schurken und scharfe Kritiker. Sie sind die unbequemen
Stimmen am Tisch. Sie argumentieren hart, raten aber nie zu Rechtsbruch,
Täuschung oder Gewalt, und ihr blinder Fleck zeigt den Preis ihrer Haltung. In
der Auswahl finden Sie sie über den Filter **Kritisch**.

${groups.map(([title, list]) => `### ${title} (${list.length})\n\n${table(list.sort(byName))}`).join('\n\n')}
`;

const doc = fs.readFileSync(FILE, 'utf8');
const start = doc.indexOf('## Alle ');
fs.writeFileSync(FILE, doc.slice(0, start) + section);
console.log(`${LIBRARY.length} Figuren ins Handbuch geschrieben`);
