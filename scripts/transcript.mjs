// Macht aus einer Sitzung ein lesbares Protokoll (Markdown).
// anonymous: Namen über den Beiträgen entfernen (Prüfung, ob Denkweisen erkennbar bleiben).
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export function toMarkdown(s, { anonymous = false } = {}) {
  const letters = Object.fromEntries(s.members.map((m, i) => [m.id, `Mitglied ${String.fromCharCode(65 + i)}`]));
  const who = (id) => id === 'vorsitz' ? 'Vorsitz' : id === 'user' ? 'Fragesteller' : anonymous ? letters[id] : (s.members.find((m) => m.id === id)?.name || id);
  const scrub = (t) => {
    if (!anonymous) return t;
    let out = String(t);
    for (const m of s.members) {
      for (const part of [m.name, ...m.name.split(/\s+/).filter((p) => p.length > 3 && !/^(Die|Der|Das)$/.test(p))]) {
        out = out.split(part).join('[Name]');
      }
    }
    // Anrede, Werktitel und Quellenhinweise verraten die Figur ebenfalls.
    return out.replace(/(Frau|Herr|Captain|Prinzessin|General)\s+\[Name\]/g, '[Name]').replace(/„[^“]{3,80}“\s*\(\d{4}\)|\((?:[^()]*\d{4}[^()]*)\)/g, '[Quelle]');
  };
  const L = [`# ${s.title}`, '', `> ${s.question}`, ''];
  for (const e of s.events) {
    const d = e.data;
    if (e.type === 'frame') L.push(`## [${e.id}] Verdichtung`, `**Entscheidung:** ${d.decision}`, d.premise_check ? `**Prämisse:** ${d.premise_check}` : '', `**Optionen:** ${d.options.map((o) => `${o.id} ${o.label}${o.from_user ? '' : ' (ergänzt)'}`).join(' | ')}`, d.assumptions?.length ? `**Annahmen:** ${d.assumptions.map((a) => a.text).join(' | ')}` : '', '');
    if (e.type === 'question') L.push(`**[${e.id}] Rückfrage:** ${d.questions.map((q) => q.question).join(' / ')}`, '');
    if (e.type === 'position') L.push(`### [${e.id}] ${who(e.member)} – Ersteinschätzung (${d.option_id}, ${d.confidence}${anonymous ? '' : `, ${d.basis}`})`, `*${scrub(d.stance)}*`, '', scrub(d.reasoning), '', `Kernbehauptung: ${scrub(d.key_claim)}  `, `Würde umdenken: ${scrub(d.would_change_mind_if)}`, '');
    if (e.type === 'chair') L.push(`---`, `**[${e.id}] Vorsitz (Runde ${d.round}):** _${scrub(d.remark)}_ → ${d.next}${d.why ? ` (${scrub(d.why)})` : ''}`, '');
    if (e.type === 'turn') L.push(`**[${e.id}] ${who(e.member)}** [${d.move} → ${d.responds_to}${d.target_quote ? `: „${scrub(d.target_quote)}“` : ''}] ${anonymous ? '' : `_(${d.basis}${d.basis_note ? `: ${d.basis_note}` : ''})_`}`, '', scrub(d.text), d.position_changed ? `\n> POSITIONSÄNDERUNG: ${scrub(d.change_note)}` : '', d.withdraws ? `\n> ZIEHT ZURÜCK: ${scrub(d.withdraws)}` : '', `\nMeinung: ${scrub(d.stance)}`, '');
    if (e.type === 'user') L.push(`**[${e.id}] FRAGESTELLER${d.to && d.to !== 'rat' ? ` an ${who(d.to)}` : ''} (${d.kind}):** ${d.text}`, '');
    if (e.type === 'system') L.push(`_[${e.id}] ${d.text}_`, '');
    if (e.type === 'minority') L.push(`**[${e.id}] Minderheitsvotum ${who(e.member)}:** ${scrub(d.text)} (Würde zustimmen, wenn: ${scrub(d.would_accept_if)})`, '');
  }
  const d = s.decision;
  if (d) {
    const dEv = [...s.events].reverse().find((e) => e.type === 'decision');
    const x = (t) => scrub(t || '');
    L.push('---', `## [${dEv?.id || ''}] Beschluss`, `**${x(d.recommendation)}**`, '',
      `- Ausschlag: ${x(d.decisive.text)} ${d.decisive.sources.join(',')}`,
      `- Alternative: ${x(d.alternative.option)} – ${x(d.alternative.why_not)}`,
      `- Offener Zielkonflikt / Preis: ${x(d.open_tradeoff) || '–'}`,
      `- Als Erstes: ${x(d.first_step)}`, `- Aufschieben: ${d.defer.join('; ')}`,
      `- Knappe Ressource: ${d.binding_resource}`,
      `- Scheiterrisiko: ${x(d.failure_risk.text)} ${d.failure_risk.sources.join(',')}`,
      `- Umstimmen würde: ${x(d.would_change_mind)}`,
      `- Versuch: ${d.experiment.design || '–'} | ${d.experiment.duration} | ${d.experiment.success_criterion}`,
      `- Überprüfen: ${d.review.when} – ${d.review.signals.join('; ')}`,
      `- Annahmen: ${d.assumptions.join('; ')}`,
      d.user_input_effect.text ? `- Wirkung der Einwürfe: ${x(d.user_input_effect.text)} ${d.user_input_effect.sources.join(',')}` : '',
      d.minority_member ? `- Minderheit: ${who(d.minority_member)} (Volltext oben)` : '', '');
  }
  L.push(`_${s.usage.calls} Aufrufe, ${s.usage.costUsd.toFixed(2)} $, ${s.round} Runden_`);
  return L.filter((x) => x !== '').join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  console.log(toMarkdown(s.session || s, { anonymous: process.argv.includes('--anonym') }));
}
