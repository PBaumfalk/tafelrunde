// Einfacher Stichwortindex über frühere Lagen: Wörter normalisieren, grob auf
// einen Stamm kürzen, nach Seltenheit gewichten (IDF). Keine Modellaufrufe.

const STOP = new Set(`aber alle allem allen aller alles also auch auf aus bei beim bin bis bist dann darf darum dass dein deine dem den denn der des dich die dies diese diesem diesen dieser dieses doch dort durch eine einem einen einer eines etwa euch fast für gegen habe haben hast hat hatte hätte hier hinter ihm ihn ihnen ihr ihre ihrem ihren ihrer immer jede jedem jeden jeder jetzt kann kein keine keinen können könnte mache machen mehr mein meine meinem meinen meiner mich mir mit muss müsste nach nicht nichts noch nun nur oder ohne schon sehr sein seine sich sie sind soll sollte sollen über um und uns unser unter viel vom von vor war waren was weil weiter welche wenn wer werde werden wie wieder will wir wird wo wurde würde zum zur zwei zwischen eigentlich einfach gerade jemand etwas`.split(/\s+/));

export function terms(text) {
  const out = new Set();
  for (const raw of String(text || '').toLowerCase().normalize('NFC').match(/\p{L}+/gu) || []) {
    if (raw.length < 4 || STOP.has(raw)) continue;
    const w = raw.replace(/ß/g, 'ss').replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u');
    out.add(w.length > 7 ? w.slice(0, 7) : w.replace(/(en|er|es|em|e|n|s)$/, ''));
  }
  return out;
}

// sessions: [{ id, question, … }]  →  Treffer [{ session, score, shared }]
export function findSimilar(query, sessions, { limit = 3, min = 0.22 } = {}) {
  const q = terms(query);
  if (q.size < 3) return [];
  const docs = sessions.map((s) => ({ s, t: terms(`${s.question} ${s.title || ''}`) }));
  const N = docs.length + 1;
  const df = new Map();
  for (const d of docs) for (const w of d.t) df.set(w, (df.get(w) || 0) + 1);
  const idf = (w) => Math.log(1 + N / (1 + (df.get(w) || 0)));
  const qWeight = [...q].reduce((a, w) => a + idf(w), 0);
  return docs.map(({ s, t }) => {
    const shared = [...q].filter((w) => t.has(w));
    const score = shared.reduce((a, w) => a + idf(w), 0) / qWeight;
    return { session: s, score, shared };
  }).filter((r) => r.shared.length >= 2 && r.score >= min)
    .sort((a, b) => b.score - a.score).slice(0, limit);
}
