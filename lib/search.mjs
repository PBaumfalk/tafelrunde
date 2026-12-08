// Volltextsuche über alle eigenen Beratungen: Lage, Titel, Beiträge, Einwürfe,
// Beschluss und Protokoll. Alle Suchwörter müssen vorkommen (Groß-/Kleinschreibung
// und Umlaute egal). Treffer im Titel oder in der Empfehlung zählen mehr.

const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');

function collect(s) {
  const parts = [
    ['Titel', s.title, 4],
    ['Lage', s.question, 2],
    ['Beschluss', s.decision?.recommendation, 4],
    ['Als Erstes', s.decision?.first_step, 2],
    ['Ihr Protokoll', [s.journal?.decided, s.journal?.outcome].filter(Boolean).join(' '), 3]
  ];
  for (const e of s.events || []) {
    const d = e.data || {};
    const text = [d.text, d.stance, d.reasoning, d.recommendation, d.remark, d.summary, d.key_claim].filter((x) => typeof x === 'string').join(' ');
    if (!text) continue;
    const who = e.type === 'user' ? 'Ihr Einwurf' : (s.members || []).find((m) => m.id === e.member)?.name || 'Vorsitz';
    parts.push([who, text, 1]);
  }
  return parts.filter(([, t]) => t);
}

function snippet(text, term) {
  const f = fold(text);
  const i = f.indexOf(term);
  if (i < 0) return text.slice(0, 160);
  const start = Math.max(0, i - 60);
  const end = Math.min(text.length, i + term.length + 100);
  return `${start ? '…' : ''}${text.slice(start, end).replace(/\s+/g, ' ').trim()}${end < text.length ? '…' : ''}`;
}

export function searchSessions(sessions, query, { limit = 30 } = {}) {
  const terms = fold(query).split(/\s+/).filter((t) => t.length >= 2).slice(0, 8);
  if (!terms.length) return [];
  const hits = [];
  for (const s of sessions) {
    const parts = collect(s);
    const all = fold(parts.map(([, t]) => t).join(' \n '));
    if (!terms.every((t) => all.includes(t))) continue;
    let score = 0;
    let best = null;
    for (const [where, text, weight] of parts) {
      const f = fold(text);
      const n = terms.filter((t) => f.includes(t)).length;
      if (!n) continue;
      score += n * weight;
      if (!best || n * weight > best.w) best = { w: n * weight, where, text };
    }
    hits.push({ session: s, score, where: best?.where || '', snippet: best ? snippet(best.text, terms.find((t) => fold(best.text).includes(t))) : '' });
  }
  return hits.sort((a, b) => b.score - a.score || (b.session.createdAt || '').localeCompare(a.session.createdAt || '')).slice(0, limit);
}
