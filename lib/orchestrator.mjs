// Sitzungsorchestrierung als Schrittmaschine.
//
// Jeder Modellaufruf gehört zu genau einem Schritt mit festem Schlüssel
// (frame:1, pos:munger, mod:2, turn:2:0, decision:1, minority:1). Ein Ergebnis wird
// erst nach erfolgreichem Aufruf als Ereignis gespeichert, zusammen mit seinem
// Schlüssel. Bricht ein Aufruf ab (Fehler, Abbruch, Serverneustart), ist nichts
// gespeichert – „Fortsetzen“ wiederholt genau diesen Schritt. Doppelte Beiträge
// sind dadurch ausgeschlossen.
import { EventEmitter } from 'node:events';
import {
  framePrompt, positionPrompt, moderatePrompt, turnPrompt, decisionPrompt, minorityPrompt
} from './prompts.mjs';
import { makeRedactor, normalizeRedactions } from './redact.mjs';

export const DEFAULT_LIMITS = { maxRounds: 4, maxCostUsd: 3 };

export function createSession({ id, question, members, limits, provider, redact }) {
  const now = new Date().toISOString();
  return {
    id,
    title: '',
    createdAt: now,
    updatedAt: now,
    question,
    members,
    redact: normalizeRedactions(redact),
    status: 'bereit',
    run: null,
    error: null,
    limits: { ...DEFAULT_LIMITS, ...(limits || {}) },
    usage: { costUsd: 0, input: 0, output: 0, calls: 0 },
    round: 0,
    seq: 0,
    flags: { decideNow: false, assume: false, deepen: 0, pause: false },
    frame: null,
    frames: 0,
    ledger: [],
    cruxes: [],
    plan: null,
    events: [],
    decision: null,
    decisions: [],
    journal: { decided: '', decidedAt: '', outcome: '', outcomeAt: '', verdict: '' },
    provider: provider ? { id: provider.id, label: provider.label, model: provider.model } : null,
    example: false
  };
}

function addEvent(s, type, member, data, step) {
  s.seq += 1;
  const e = { id: `E${s.seq}`, type, member, data, step, at: new Date().toISOString() };
  s.events.push(e);
  return e;
}

const hasStep = (s, key) => s.events.some((e) => e.step === key);

export class Orchestrator extends EventEmitter {
  constructor({ store, provider }) {
    super();
    this.store = store;
    this.provider = provider;
    this.running = new Map(); // id -> AbortController
  }

  save(s) {
    this.store.saveSession(s);
    this.emit('update', s);
  }

  // Beim Serverstart: Sitzungen, die mitten im Lauf waren, als unterbrochen markieren.
  recoverInterrupted() {
    for (const s of this.store.listSessions()) {
      if (s.run) {
        s.error = { message: `Der Server wurde während „${stepLabel(s.run.step)}“ beendet. Nichts davon wurde gespeichert; „Fortsetzen“ wiederholt diesen Schritt.`, step: s.run.step, retryable: true };
        s.run = null;
        s.status = 'unterbrochen';
        this.store.saveSession(s);
      }
    }
  }

  isRunning(id) { return this.running.has(id); }

  // --------------------------------------------------------- Eingriffe
  userInput(s, { text, to = 'rat', kind = 'fakt' }) {
    const e = addEvent(s, 'user', 'user', { text: String(text).slice(0, 4000), to, kind }, null);
    e.handled = false;
    if (s.status === 'wartet') s.status = 'bereit';
    if (s.decision && !this.isRunning(s.id)) {
      // Nach dem Beschluss: neue Information öffnet die Beratung erneut.
      s.decisions.push({ ...s.decision, supersededBy: e.id });
      s.decision = null;
      s.plan = null;
      s.flags.decideNow = false;
      s.limits.maxRounds = s.round + 2;
      addEvent(s, 'system', 'vorsitz', { text: 'Neue Information nach dem Beschluss. Die Runde berät erneut.' }, null);
      s.status = 'bereit';
    }
    this.save(s);
    return e;
  }

  command(s, cmd) {
    if (cmd === 'decide') { s.flags.decideNow = true; addEvent(s, 'user', 'user', { text: 'Ich bitte jetzt um den Beschluss.', to: 'rat', kind: 'annahme' }, null).handled = true; }
    if (cmd === 'assume') { s.flags.assume = true; addEvent(s, 'user', 'user', { text: 'Arbeitet vorerst mit einer Annahme.', to: 'rat', kind: 'annahme' }, null).handled = true; if (s.status === 'wartet') s.status = 'bereit'; }
    if (cmd === 'deepen') { s.flags.deepen += 1; s.limits.maxRounds = Math.max(s.limits.maxRounds, s.round + 2); addEvent(s, 'user', 'user', { text: 'Bitte vertieft die Debatte am härtesten Streitpunkt.', to: 'rat', kind: 'annahme' }, null).handled = true; }
    if (cmd === 'pause') { s.flags.pause = true; this.running.get(s.id)?.abort(); }
    this.save(s);
  }

  // --------------------------------------------------------- Ablauf
  async run(id) {
    if (this.running.has(id)) return;
    const ctrl = new AbortController();
    this.running.set(id, ctrl);
    let s = this.store.getSession(id);
    try {
      s.flags.pause = false;
      s.error = null;
      this.save(s);
      for (let guard = 0; guard < 60; guard++) {
        s = this.store.getSession(id); // Eingriffe des Nutzers sind ggf. inzwischen gespeichert
        if (s.flags.pause) { s.status = 'angehalten'; s.run = null; this.save(s); return; }
        const step = this.nextStep(s);
        if (!step) { this.save(s); return; }
        if (step.wait) { s.status = step.wait; s.run = null; this.save(s); return; }
        if (s.usage.costUsd >= s.limits.maxCostUsd && step.kind !== 'decision') {
          // Harte Obergrenze: danach nur noch der Beschluss (sonst wäre das Ausgegebene verloren),
          // kein Minderheitsvotum, keine weitere Runde.
          s.run = null;
          if (s.decision) { this.save(s); return; }
          s.status = 'angehalten';
          s.error = { message: `Die Kostenobergrenze von ${s.limits.maxCostUsd.toFixed(2).replace('.', ',')} $ ist erreicht. Die Sitzung ist angehalten; „Fortsetzen“ geht erst nach einer höheren Obergrenze weiter.`, step: '', retryable: false, budget: true };
          this.save(s); return;
        }
        await this.execute(s, step, ctrl.signal);
      }
    } catch (err) {
      s = this.store.getSession(id) || s;
      const step = s.run?.step;
      s.run = null;
      if (err.aborted) {
        s.status = 'angehalten';
        s.error = { message: `„${stepLabel(step)}“ wurde abgebrochen und nicht gespeichert. „Fortsetzen“ wiederholt diesen Schritt.`, step, retryable: true };
      } else {
        s.status = 'unterbrochen';
        s.error = { message: err.message || String(err), step, retryable: err.retryable !== false };
      }
      this.save(s);
    } finally {
      this.running.delete(id);
      // Abschließender Stand mit running=false an alle offenen Ansichten.
      const cur = this.store.getSession(id);
      if (cur) this.emit('update', cur);
    }
  }

  nextStep(s) {
    if (s.status === 'beschlossen' && s.decision) {
      if (s.decision.minority_member && !s.decision.minority && !hasStep(s, `minority:${s.decisions.length + 1}`)) {
        return { kind: 'minority' };
      }
      return null;
    }
    if (!s.frame) return { kind: 'frame' };
    const q = s.events.find((e) => e.type === 'question');
    if (q && !q.data.resolved && !s.events.some((e) => e.type === 'position')) {
      const answered = s.events.some((e) => e.type === 'user' && e.data.kind === 'antwort' && !e.handled);
      // Antwort oder „mit Annahme arbeiten“: Vorsitz verdichtet neu, ohne erneut zu fragen.
      if (answered || s.flags.assume) return { kind: 'frame' };
      return { wait: 'wartet' };
    }
    const missing = s.members.filter((m) => !hasStep(s, `pos:${m.id}`));
    if (missing.length) return { kind: 'positions', members: missing };

    const overBudget = s.usage.costUsd >= s.limits.maxCostUsd * 0.85;
    if (s.flags.decideNow) return { kind: 'decision', reason: 'Der Fragesteller hat den Beschluss verlangt' };
    if (overBudget) return { kind: 'decision', reason: 'Das Kostenlimit der Sitzung ist fast erreicht' };

    const newUser = s.events.filter((e) => e.type === 'user' && !e.handled);
    if (s.plan && !s.plan.decide) {
      const idx = s.plan.turns.findIndex((t) => !t.done);
      // Neue Einwürfe des Fragestellers verwerfen den Rest des Rundenplans: der Vorsitz plant neu.
      if (idx >= 0 && !newUser.length) return { kind: 'turn', idx };
    }
    if (s.plan?.decide && !newUser.length) return { kind: 'decision', reason: s.plan.why };
    if (s.round >= s.limits.maxRounds && !newUser.length) return { kind: 'decision', reason: 'Das Rundenlimit ist erreicht' };
    return { kind: 'moderate' };
  }

  async call(s, stepKey, tag, prompt, signal, effort) {
    s.run = { step: stepKey, startedAt: new Date().toISOString() };
    this.save(s);
    return this.ask(s, { tag, ...prompt, effort, signal, session: s });
  }

  // Einziger Weg zum Modell: geschützte Namen werden vorher durch Platzhalter ersetzt
  // und in der Antwort zurückübersetzt. Die Zuordnung verlässt den Rechner nicht.
  async ask(s, args) {
    const r = makeRedactor(s.redact);
    if (!r.active) return this.provider.complete(args);
    const res = await this.provider.complete({ ...args, system: r.apply(args.system), user: r.apply(args.user) });
    return { ...res, data: r.restore(res.data) };
  }

  account(s, res) {
    s.usage.costUsd = +(s.usage.costUsd + (res.costUsd || 0)).toFixed(4);
    s.usage.input += res.usage?.input || 0;
    s.usage.output += res.usage?.output || 0;
    s.usage.calls += 1;
  }

  async execute(s, step, signal) {
    switch (step.kind) {
      case 'frame': {
        s.status = 'verdichtet';
        const key = `frame:${s.frames + 1}`;
        const res = await this.call(s, key, 'frame', framePrompt(s), signal, 'high');
        s = this.store.getSession(s.id);
        this.account(s, res);
        s.frames += 1;
        const f = res.data;
        if (s.flags.assume || s.events.some((e) => e.type === 'user' && e.data.kind === 'antwort')) f.open_questions = [];
        f.open_questions = (f.open_questions || []).slice(0, 2);
        for (const o of f.options || []) o.label = String(o.label).replace(/\s*[([](vom Rat )?ergänzt[)\]]/gi, '').trim();
        s.frame = f;
        s.title = s.title || f.title;
        addEvent(s, 'frame', 'vorsitz', f, key);
        for (const e of s.events) if (e.type === 'user' && e.data.kind === 'antwort') e.handled = true;
        const q = s.events.find((e) => e.type === 'question');
        if (q) q.data.resolved = true;
        if (f.open_questions.length && !q) {
          addEvent(s, 'question', 'vorsitz', { questions: f.open_questions }, `${key}:q`);
          s.status = 'wartet';
        }
        s.run = null;
        this.save(s);
        return;
      }
      case 'positions': {
        s.status = 'urteilt';
        s.run = { step: 'positions', members: step.members.map((m) => m.id), startedAt: new Date().toISOString() };
        this.save(s);
        // Unabhängig und parallel: jedes Mitglied sieht nur Lage und Verdichtung.
        const snapshot = JSON.parse(JSON.stringify(s));
        const results = await Promise.allSettled(step.members.map(async (m) => {
          const res = await this.ask(snapshot, { tag: 'position', ...positionPrompt(snapshot, m), effort: 'medium', signal, member: m, session: snapshot });
          // Jedes Ergebnis sofort festschreiben, damit ein späterer Abbruch es nicht verliert.
          const cur = this.store.getSession(s.id);
          if (hasStep(cur, `pos:${m.id}`)) return;
          this.account(cur, res);
          addEvent(cur, 'position', m.id, normalizePosition(res.data), `pos:${m.id}`);
          this.save(cur);
        }));
        const failed = results.find((r) => r.status === 'rejected');
        if (failed) throw failed.reason;
        s = this.store.getSession(s.id);
        s.run = null;
        s.status = 'berät';
        this.save(s);
        return;
      }
      case 'moderate': {
        s.status = 'berät';
        const round = s.round + 1;
        const key = `mod:${round}:${s.seq}`;
        const newUser = s.events.filter((e) => e.type === 'user' && !e.handled);
        const mustTurn = [];
        for (const e of newUser) {
          if (e.data.to && e.data.to !== 'rat' && s.members.some((m) => m.id === e.data.to)) mustTurn.push({ member_id: e.data.to, respond_to: e.id });
        }
        const deepen = s.flags.deepen > 0;
        const res = await this.call(s, key, 'moderate', moderatePrompt(s, { mustTurn, deepen, roundsLeft: Math.max(0, s.limits.maxRounds - s.round) }), signal, 'high');
        s = this.store.getSession(s.id);
        this.account(s, res);
        const d = res.data;
        s.round = round;
        s.cruxes = d.cruxes || [];
        s.ledger = d.ledger || [];
        if (deepen) s.flags.deepen = Math.max(0, s.flags.deepen - 1);
        const handledIds = newUser.map((e) => e.id);
        for (const e of s.events) if (handledIds.includes(e.id)) e.handled = true;
        const valid = new Set(s.members.map((m) => m.id));
        let turns = (d.turns || []).filter((t) => valid.has(t.member_id)).slice(0, 3);
        // Direkt angesprochene Mitglieder antworten zuerst – auch wenn der Vorsitz es vergisst.
        for (const mt of mustTurn.reverse()) {
          if (!turns.some((t) => t.member_id === mt.member_id && t.respond_to === mt.respond_to)) {
            turns = turns.filter((t) => t.member_id !== mt.member_id);
            turns.unshift({ member_id: mt.member_id, respond_to: mt.respond_to, question: 'Der Fragesteller hat Sie direkt angesprochen. Bitte antworten Sie ihm.' });
          }
        }
        let decide = d.next === 'decide' && !deepen && !mustTurn.length;
        if (!decide && !turns.length) decide = true;
        const stakes = s.frame?.stakes || 'mittel';
        // Gegenprobe: Bei mittlerem oder hohem Einsatz darf Einigkeit nicht ungeprüft beschlossen werden.
        const positions = s.events.filter((e) => e.type === 'position');
        const unanimous = new Set(positions.map((e) => e.data.option_id)).size === 1;
        const steelDone = s.events.some((e) => e.type === 'turn' && e.data.move === 'gegenprobe');
        const debated = s.events.some((e) => e.type === 'turn');
        const asked = d.steelman && valid.has(d.steelman.member_id) ? d.steelman : null;
        // Angeforderte Gegenprobe kommt immer in den Plan, an erster Stelle (nach direkt Angesprochenen).
        if (asked && !steelDone && stakes !== 'gering' && !s.flags.decideNow) {
          const target = positions.find((e) => e.member !== asked.member_id) || positions[0];
          turns = turns.filter((t) => t.member_id !== asked.member_id);
          turns.splice(mustTurn.length, 0, { member_id: asked.member_id, respond_to: target?.id, steelman: true, option: asked.option,
            question: asked.question || 'Machen Sie den stärksten ehrlichen Fall für die beste Option, die wir verworfen haben.' });
          turns = turns.slice(0, 3);
          decide = false;
        }
        if (decide && stakes !== 'gering' && unanimous && !steelDone && !debated && !newUser.length && !s.flags.decideNow) {
          let sm = null;
          if (!sm) {
            const order = { niedrig: 0, mittel: 1, hoch: 2 };
            const low = [...positions].sort((a, b) => order[a.data.confidence] - order[b.data.confidence])[0];
            sm = { member_id: low.member, option: '', question: '' };
          }
          const target = positions.find((e) => e.member !== sm.member_id) || positions[0];
          turns = [{ member_id: sm.member_id, respond_to: target.id, steelman: true, option: sm.option,
            question: sm.question || 'Der Rat ist sich einig. Machen Sie den stärksten ehrlichen Fall für die beste Option, die wir verworfen haben.' }];
          decide = false;
        }
        // Geringer Einsatz: höchstens eine Runde Wortbeiträge, dann Beschluss mit kleinem Versuch.
        if (!decide && stakes === 'gering' && round >= 2 && !deepen && !mustTurn.length && !newUser.length) decide = true;
        const chairEv = addEvent(s, 'chair', 'vorsitz', {
          remark: d.remark, next: decide ? 'decide' : 'turns', why: d.why_next, impact: d.expected_impact,
          cruxes: s.cruxes, round, handled: handledIds, steelman: turns.find((t) => t.steelman)?.member_id || ''
        }, key);
        s.plan = { key, basedOn: Number(chairEv.id.slice(1)), decide, why: d.why_next, turns: decide ? [] : turns.map((t) => ({ ...t, done: false })) };
        s.run = null;
        this.save(s);
        return;
      }
      case 'turn': {
        s.status = 'berät';
        const t = s.plan.turns[step.idx];
        const key = `turn:${s.plan.key}:${step.idx}`;
        if (hasStep(s, key)) { t.done = true; this.save(s); return; }
        const m = s.members.find((x) => x.id === t.member_id);
        s.run = { step: key, member: m.id, startedAt: new Date().toISOString() };
        this.save(s);
        const res = await this.ask(s, { tag: 'turn', ...turnPrompt(s, m, t), effort: 'medium', signal, member: m, turn: t, session: s });
        s = this.store.getSession(s.id);
        this.account(s, res);
        const data = normalizeTurn(res.data, t, s);
        addEvent(s, 'turn', m.id, data, key);
        s.plan.turns[step.idx].done = true;
        s.run = null;
        this.save(s);
        return;
      }
      case 'decision': {
        s.status = 'beschließt';
        const n = s.decisions.length + 1;
        const key = `decision:${n}`;
        const res = await this.call(s, key, 'decision', decisionPrompt(s, { reason: step.reason }), signal, 'high');
        s = this.store.getSession(s.id);
        this.account(s, res);
        const valid = new Set(s.members.map((m) => m.id));
        const d = sanitizeDecision(res.data, s);
        if (!valid.has(d.minority_member)) d.minority_member = '';
        d.reason = step.reason;
        d.at = new Date().toISOString();
        d.minority = null;
        s.decision = d;
        // Wiedervorlage: Datum aus der Frist des Vorsitzes, solange der Nutzer keines gesetzt hat.
        const days = Math.round(Number(d.review?.in_days));
        if (!s.journal?.reviewSet && days >= 1 && days <= 1095) {
          s.journal = { ...(s.journal || {}), reviewAt: new Date(Date.now() + days * 864e5).toISOString().slice(0, 10) };
        }
        for (const e of s.events) if (e.type === 'user') e.handled = true;
        addEvent(s, 'decision', 'vorsitz', { n, recommendation: d.recommendation, reason: step.reason }, key);
        s.status = 'beschlossen';
        s.flags.decideNow = false;
        s.plan = null;
        s.run = null;
        this.save(s);
        return;
      }
      case 'minority': {
        const n = s.decisions.length + 1;
        const key = `minority:${n}`;
        const m = s.members.find((x) => x.id === s.decision.minority_member);
        const res = await this.call(s, key, 'minority', minorityPrompt(s, m, s.decision.minority_gist), signal, 'medium');
        s = this.store.getSession(s.id);
        this.account(s, res);
        s.decision.minority = { member: m.id, ...res.data };
        addEvent(s, 'minority', m.id, res.data, key);
        s.run = null;
        this.save(s);
        return;
      }
      default:
        throw new Error(`Unbekannter Schritt ${step.kind}`);
    }
  }
}

function normalizePosition(d) {
  return {
    stance: d.stance || '', option_id: d.option_id || 'andere', recommendation: d.recommendation || '',
    reasoning: d.reasoning || '', key_claim: d.key_claim || '', would_change_mind_if: d.would_change_mind_if || '',
    confidence: d.confidence || 'mittel', basis: d.basis || 'übertragen', basis_note: d.basis_note || ''
  };
}

function normalizeTurn(d, t, s) {
  const exists = s.events.some((e) => e.id === d.responds_to);
  return {
    move: t.steelman ? 'gegenprobe' : (d.move === 'gegenprobe' ? 'widerspruch' : d.move || 'antwort'),
    responds_to: exists ? d.responds_to : t.respond_to,
    target_quote: d.target_quote || '',
    text: d.text || '',
    stance: d.stance || '',
    position_changed: Boolean(d.position_changed),
    change_note: d.change_note || '',
    withdraws: d.withdraws || '',
    basis: d.basis || 'übertragen',
    basis_note: d.basis_note || '',
    question: t.question
  };
}

function sanitizeDecision(d, s) {
  const ids = new Set(s.events.map((e) => e.id));
  const clean = (arr) => (Array.isArray(arr) ? arr.filter((x) => ids.has(x)) : []);
  for (const k of ['decisive', 'alternative', 'failure_risk', 'user_input_effect']) {
    if (d[k]) d[k].sources = clean(d[k].sources);
  }
  return d;
}

export function stepLabel(step) {
  if (!step) return 'den letzten Schritt';
  if (step.startsWith('frame')) return 'die Verdichtung';
  if (step.startsWith('pos') || step === 'positions') return 'die Ersteinschätzungen';
  if (step.startsWith('mod')) return 'die Sitzungsleitung';
  if (step.startsWith('turn')) return 'einen Wortbeitrag';
  if (step.startsWith('decision')) return 'den Beschluss';
  if (step.startsWith('minority')) return 'das Minderheitsvotum';
  return step;
}
