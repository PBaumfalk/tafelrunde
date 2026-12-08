// Namen schützen: Vor jedem Modellaufruf werden die Namen, die der Fragesteller
// angegeben hat, durch Platzhalter ersetzt („[Person A]“). Die Zuordnung bleibt in
// der lokalen Sitzungsdatei; Antworten des Modells werden vor dem Speichern
// zurückübersetzt. Beim Anbieter kommen nur die Platzhalter an.

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

// Eingabe: Liste von Namen (oder {name, token}). Ausgabe: bereinigte Zuordnung.
export function normalizeRedactions(list) {
  const seen = new Set();
  const out = [];
  for (const raw of Array.isArray(list) ? list : []) {
    const name = String(typeof raw === 'string' ? raw : raw?.name || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (name.length < 2 || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    const i = out.length;
    const token = `[Person ${LETTERS[i % 26]}${i >= 26 ? Math.floor(i / 26) + 1 : ''}]`;
    out.push({ name, token });
    if (out.length >= 40) break;
  }
  return out;
}

// Namensliste aus Freitext („Müller, Frau Schmidt; Kanzlei Weber“).
export function parseNames(text) {
  return String(text || '').split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean);
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const WORD = 'A-Za-zÀ-ÖØ-öø-ÿĀ-žß0-9';

export function makeRedactor(redactions) {
  const map = normalizeRedactions(redactions);
  if (!map.length) return { active: false, map, apply: (x) => x, restore: (x) => x };
  // Längere Namen zuerst, damit „Anna Müller“ vor „Müller“ greift.
  const byLen = [...map].sort((a, b) => b.name.length - a.name.length);
  const re = new RegExp(`(?<![${WORD}])(${byLen.map((r) => escapeRe(r.name)).join('|')})(?![${WORD}])`, 'giu');
  const lookup = new Map(map.map((r) => [r.name.toLowerCase(), r.token]));
  const back = new RegExp(map.map((r) => escapeRe(r.token)).join('|'), 'g');
  const tokenToName = new Map(map.map((r) => [r.token, r.name]));
  const apply = (s) => (typeof s === 'string' ? s.replace(re, (m) => lookup.get(m.toLowerCase()) || m) : s);
  const restoreStr = (s) => s.replace(back, (t) => tokenToName.get(t) || t);
  const restore = (v) => {
    if (typeof v === 'string') return restoreStr(v);
    if (Array.isArray(v)) return v.map(restore);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, restore(x)]));
    return v;
  };
  return { active: true, map, apply, restore };
}
