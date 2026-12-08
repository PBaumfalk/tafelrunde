// Darstellungen für REST-API und MCP: stabile, schlanke Felder statt der internen Sitzungsdatei.
import { STATUS_TEXT, RESTING } from './core.mjs';

const seqOf = (e) => Number(String(e.id).slice(1)) || 0;

export function figureView(m) {
  return { id: m.id, name: m.name, short: m.short || '', kind: m.kind, group: m.group || '', epithet: m.epithet || '', lens: m.lens || '', era: m.era || '', custom: Boolean(m.custom) };
}

function eventText(e) {
  const d = e.data || {};
  switch (e.type) {
    case 'frame': return `Lage verdichtet: ${d.decision || ''}${(d.options || []).length ? ` Optionen: ${d.options.map((o) => `${o.id} ${o.label}`).join('; ')}.` : ''}`;
    case 'question': return `Rückfrage: ${(d.questions || []).map((q) => q.question).join(' / ')}`;
    case 'position': return `${d.stance} Empfehlung: ${d.recommendation} Begründung: ${d.reasoning}`;
    case 'turn': return `${d.text}${d.position_changed ? ` (Meinung geändert: ${d.change_note})` : ''}`;
    case 'chair': return d.remark || '';
    case 'decision': return `Beschluss: ${d.recommendation}`;
    case 'minority': return `${d.text}${d.would_accept_if ? ` Würde zustimmen, wenn: ${d.would_accept_if}` : ''}`;
    case 'user': return d.text || '';
    case 'system': return d.text || '';
    default: return d.text || '';
  }
}

export function eventView(e, names) {
  return { id: e.id, seq: seqOf(e), type: e.type, who: e.member === 'user' ? 'Sie' : e.member === 'vorsitz' ? 'Vorsitz' : (names[e.member] || e.member), member: e.member, at: e.at, move: e.data?.move || undefined, text: eventText(e) };
}

export function latestOpinions(s) {
  return s.members.map((m) => {
    const own = s.events.filter((e) => e.member === m.id && (e.type === 'position' || e.type === 'turn'));
    const last = own[own.length - 1];
    return { id: m.id, name: m.name, opinion: last?.data.stance || '', changed: own.some((e) => e.type === 'turn' && e.data.position_changed) };
  });
}

function nextForYou(s, running) {
  if (s.status === 'wartet') {
    const q = s.events.filter((e) => e.type === 'question' && !e.data.resolved).pop();
    return { action: 'answer', text: 'Der Vorsitz hat eine Rückfrage. Antworten Sie mit einem Einwurf.', questions: (q?.data.questions || []).map((x) => ({ question: x.question, why: x.why_it_could_flip })) };
  }
  if (s.status === 'angehalten' && s.error?.budget) return { action: 'budget', text: s.error.message };
  if (s.status === 'angehalten' || s.status === 'unterbrochen') return { action: 'resume', text: s.error?.message || 'Die Beratung ruht. Mit dem Befehl resume geht es weiter.' };
  if (s.status === 'beschlossen') return { action: 'journal', text: 'Der Beschluss steht. Halten Sie später fest, was Sie entschieden haben und wie es ausging.' };
  if (running) return { action: 'wait', text: 'Die Runde berät. Warten Sie auf neue Beiträge.' };
  return { action: 'resume', text: 'Die Beratung läuft gerade nicht. Mit resume geht es weiter.' };
}

export function consultationView(s, { running = false, baseUrl = '', since = null, transcript = false } = {}) {
  const names = Object.fromEntries(s.members.map((m) => [m.id, m.name]));
  const events = transcript ? s.events : since != null ? s.events.filter((e) => seqOf(e) > since) : [];
  const d = s.decision;
  return {
    id: s.id,
    title: s.title || s.question.slice(0, 60),
    url: baseUrl ? `${baseUrl}/#/s/${encodeURIComponent(s.id)}` : undefined,
    question: s.question,
    status: s.status,
    statusText: STATUS_TEXT[s.status] || s.status,
    running,
    resting: RESTING.has(s.status) && !running,
    round: s.round,
    seq: s.seq,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
    members: latestOpinions(s),
    cruxes: (s.cruxes || []).map((c) => ({ text: c.text, status: c.status })),
    next: nextForYou(s, running),
    decision: d ? {
      recommendation: d.recommendation, firstStep: d.first_step, decisive: d.decisive?.text, alternative: d.alternative,
      price: d.binding_resource, risk: d.failure_risk?.text, wouldChangeMind: d.would_change_mind, experiment: d.experiment,
      review: d.review, assumptions: d.assumptions || [], defer: d.defer || [], openTradeoff: d.open_tradeoff,
      confidence: d.confidence, minority: d.minority ? { member: names[d.minority.member] || d.minority.member, text: d.minority.text, wouldAcceptIf: d.minority.would_accept_if } : null
    } : null,
    usage: { costUsd: +(s.usage?.costUsd || 0).toFixed(4), calls: s.usage?.calls || 0 },
    limits: s.limits,
    error: s.error ? { message: s.error.message, budget: Boolean(s.error.budget) } : null,
    journal: s.journal || {},
    events: events.length || transcript || since != null ? events.map((e) => eventView(e, names)) : undefined
  };
}

export function sessionListItem(s, extra = {}) {
  return { id: s.id, title: s.title || s.question.slice(0, 60), status: s.status, statusText: STATUS_TEXT[s.status] || s.status, createdAt: s.createdAt, members: s.members.map((m) => m.name), recommendation: s.decision?.recommendation || '', reviewAt: s.journal?.reviewAt || '', outcome: s.journal?.outcome || '', ...extra };
}

// Lesbare Fassung für MCP-Antworten (Markdown).
export function consultationMarkdown(v) {
  const L = [`# ${v.title}`, `Status: **${v.statusText}** (Runde ${v.round}, ${v.usage.costUsd.toFixed(2)} $ von ${v.limits.maxCostUsd} $) · id \`${v.id}\``];
  if (v.url) L.push(`Ansehen: ${v.url}`);
  if (v.decision) {
    const d = v.decision;
    L.push('', '## Beschluss', d.recommendation, '', `**Als Erstes:** ${d.firstStep}`);
    if (d.decisive) L.push(`**Ausschlaggebend:** ${d.decisive}`);
    if (d.price) L.push(`**Preis:** ${d.price}`);
    if (d.risk) L.push(`**Risiko:** ${d.risk}`);
    if (d.wouldChangeMind) L.push(`**Umdenken, wenn:** ${d.wouldChangeMind}`);
    if (d.experiment?.design) L.push(`**Versuch:** ${d.experiment.design} (${d.experiment.duration}; Erfolg: ${d.experiment.success_criterion})`);
    if (d.review?.when) L.push(`**Überprüfen:** ${d.review.when}`);
    if (d.minority) L.push(`**Minderheitsvotum (${d.minority.member}):** ${d.minority.text}`);
    L.push(`Zuversicht: ${d.confidence}`);
  }
  L.push('', '## Meinungen', ...v.members.map((m) => `- **${m.name}**${m.changed ? ' (hat umgedacht)' : ''}: ${m.opinion || '–'}`));
  if (v.cruxes.length) L.push('', '## Strittig', ...v.cruxes.map((c) => `- ${c.text} (${c.status})`));
  if (v.events?.length) L.push('', '## Verlauf', ...v.events.map((e) => `- [${e.id}] **${e.who}**${e.move ? ` (${e.move})` : ''}: ${e.text}`));
  L.push('', `**Nächster Schritt:** ${v.next.text}`);
  if (v.next.questions?.length) L.push(...v.next.questions.map((q) => `- Frage: ${q.question}${q.why ? ` (Warum: ${q.why})` : ''}`));
  if (v.error) L.push('', `Hinweis: ${v.error.message}`);
  return L.join('\n');
}

// Beschluss als Markdown-Dokument zum Ablegen (Akte, Notiz). Mit verlauf=true samt Debatte.
export function decisionDocument(s, { transcript = false, baseUrl = '' } = {}) {
  const v = consultationView(s, { transcript, baseUrl });
  const day = (iso) => (iso ? new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
  const d = v.decision;
  const L = [`# ${v.title}`, '', `Beratung vom ${day(v.createdAt)} · Mitglieder: ${s.members.map((m) => m.name).join(', ')}`, ''];
  L.push('## Lage', '', ...v.question.split('\n').map((x) => `> ${x}`), '');
  if (d) {
    L.push(`## Beschluss${s.decision?.at ? ` vom ${day(s.decision.at)}` : ''}`, '', `**${d.recommendation}**`, '');
    const row = (k, val) => { if (val) L.push(`- **${k}:** ${val}`); };
    row('Als Erstes', d.firstStep);
    row('Ausschlaggebend', d.decisive);
    if (d.alternative?.option) row('Verworfen', `${d.alternative.option} – ${d.alternative.why_not}`);
    row('Preis', d.price);
    row('Risiko', d.risk);
    row('Offener Zielkonflikt', d.openTradeoff);
    row('Umdenken, wenn', d.wouldChangeMind);
    if (d.experiment?.design) row('Versuch', `${d.experiment.design} (${d.experiment.duration}; Erfolg: ${d.experiment.success_criterion})`);
    if (d.defer?.length) row('Kann warten', d.defer.join('; '));
    if (d.assumptions?.length) row('Annahmen', d.assumptions.join('; '));
    row('Überprüfen', [d.review?.when, (d.review?.signals || []).join(', ')].filter(Boolean).join(' – '));
    row('Zuversicht', d.confidence);
    if (d.minority) L.push('', `### Minderheitsvotum (${d.minority.member})`, '', d.minority.text, d.minority.wouldAcceptIf ? `\nWürde zustimmen, wenn: ${d.minority.wouldAcceptIf}` : '');
  } else {
    L.push('## Beschluss', '', `Noch kein Beschluss (${v.statusText}).`);
  }
  L.push('', '## Meinungen zuletzt', '', ...v.members.map((m) => `- **${m.name}**${m.changed ? ' (hat umgedacht)' : ''}: ${m.opinion || '–'}`));
  const j = v.journal || {};
  if (j.decided || j.outcome || j.verdict || j.reviewAt) {
    L.push('', '## Protokoll', '');
    if (j.decided) L.push(`- **Entschieden:** ${j.decided}`);
    if (j.outcome) L.push(`- **Ergebnis:** ${j.outcome}${j.outcomeAt ? ` (${day(j.outcomeAt)})` : ''}`);
    if (j.verdict) L.push(`- **Die Runde lag:** ${j.verdict}`);
    if (j.reviewAt) L.push(`- **Wiedervorlage:** ${day(j.reviewAt)}`);
    const names = Object.fromEntries(s.members.map((m) => [m.id, m.name]));
    const marks = Object.entries(j.marks || {});
    if (marks.length) L.push(`- **Wer lag richtig:** ${marks.map(([k, val]) => `${names[k] || k} ${val}`).join(', ')}`);
  }
  if (transcript && v.events?.length) L.push('', '## Verlauf', '', ...v.events.map((e) => `- [${e.id}] **${e.who}**${e.move ? ` (${e.move})` : ''}: ${e.text}`));
  L.push('', '---', `Tafelrunde · ${v.usage.calls} Modellaufrufe, ${v.usage.costUsd.toFixed(2).replace('.', ',')} $${v.url ? ` · ${v.url}` : ''}`);
  return L.join('\n');
}
