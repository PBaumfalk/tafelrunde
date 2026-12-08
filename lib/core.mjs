// Gemeinsame Kernfunktionen für Oberfläche, REST-API (/api/v1) und MCP.
// Alles, was eine Beratung startet oder verändert, läuft hier durch, damit die Regeln
// (Bestätigung des Anbieters, Kostenobergrenze, Schrittmaschine) überall gleich gelten.
import { createSession, DEFAULT_LIMITS } from './orchestrator.mjs';
import { LIBRARY, normalizeMember } from './personas.mjs';
import { castPrompt } from './prompts.mjs';
import { makeRedactor } from './redact.mjs';
import { findSimilar } from './similar.mjs';
import { estimateSession } from './estimate.mjs';
import { searchSessions } from './search.mjs';

export class ApiError extends Error {
  constructor(statusCode, message, extra = {}) { super(message); this.statusCode = statusCode; this.extra = extra; }
}
const fail = (code, msg, extra) => { throw new ApiError(code, msg, extra); };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const fold = (t) => String(t || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFKD').replace(/[̀-ͯ]/g, '');

export const STATUS_TEXT = {
  bereit: 'startet', verdichtet: 'Lage verdichtet', wartet: 'Rückfrage an Sie', urteilt: 'Ersteinschätzungen',
  'berät': 'Debatte läuft', 'beschließt': 'Beschluss wird formuliert', beschlossen: 'Beschluss gefasst',
  angehalten: 'angehalten', unterbrochen: 'unterbrochen'
};
// Zustände, in denen eine Beratung ohne Ihr Zutun nicht weiterläuft.
export const RESTING = new Set(['wartet', 'beschlossen', 'angehalten', 'unterbrochen']);

export function createCore({ store, orch, provider, resolveMembers, limitsInfo, providerInfo, redactList, examples = [] }) {
  function getSession(id, { allowExample = true } = {}) {
    const ex = examples.find((e) => e.id === id);
    if (ex) { if (!allowExample) fail(409, 'Die Beispielsitzung ist nur zum Ansehen. Starten Sie eine eigene Beratung.'); return ex; }
    const s = store.getSession(String(id || ''));
    if (!s) fail(404, 'Diese Sitzung gibt es nicht (mehr).');
    return s;
  }

  function requireLive() {
    if (!provider.live) fail(409, 'Es ist kein Modell eingerichtet. Richten Sie in der Tafelrunde unter „Einstellungen“ einen Anbieter ein.');
    if (!providerInfo().acknowledged) fail(409, 'Bitte bestätigen Sie zuerst in der Tafelrunde, an welchen Anbieter Ihre Eingaben gehen.', { needsAck: true });
  }

  function startSession(body = {}) {
    requireLive();
    const question = String(body.question || '').trim();
    if (question.length < 15) fail(400, 'Schildern Sie Ihre Lage in mindestens einem vollständigen Satz.');
    let list = body.members;
    if (!list?.length && body.council) {
      const c = store.getCouncils().find((x) => x.id === body.council || x.name === body.council);
      if (!c) fail(404, `Den Beirat „${body.council}“ gibt es nicht.`);
      list = c.members;
    }
    const members = resolveMembers(list);
    if (members.length < 2) fail(400, 'Berufen Sie mindestens zwei Mitglieder (Figuren-ids, siehe Figurensuche).');
    const lim = limitsInfo();
    const limits = {
      maxRounds: clamp(Number(body.limits?.maxRounds ?? body.maxRounds) || DEFAULT_LIMITS.maxRounds, 1, 8),
      maxCostUsd: clamp(Number(body.limits?.maxCostUsd ?? body.maxCostUsd) || lim.maxCostUsd, 0.2, lim.capUsd)
    };
    const s = createSession({ id: store.newId(), question: question.slice(0, 8000), members, limits, provider, redact: redactList(body.redact) });
    s.via = ['api', 'mcp'].includes(body.via) ? body.via : undefined;
    store.saveSession(s);
    orch.run(s.id);
    return s;
  }

  function addInput(id, body = {}) {
    const s = getSession(id, { allowExample: false });
    const text = String(body.text || '').trim();
    if (!text) fail(400, 'Leerer Einwurf.');
    const kind = s.status === 'wartet' ? 'antwort' : (['fakt', 'korrektur', 'vertraulich', 'frage'].includes(body.kind) ? body.kind : 'fakt');
    const to = body.to && s.members.some((m) => m.id === body.to) ? body.to : 'rat';
    const ev = orch.userInput(s, { text, to, kind });
    if (provider.live) orch.run(s.id);
    return ev;
  }

  function command(id, body = {}) {
    const s = getSession(id, { allowExample: false });
    const cmd = body.cmd;
    if (cmd === 'resume') {
      if (!provider.live) fail(409, 'Kein Modell eingerichtet.');
      orch.run(s.id);
      return { ok: true };
    }
    if (cmd === 'budget') {
      const next = Number(body.maxCostUsd);
      const cap = limitsInfo().capUsd;
      if (!(next > s.limits.maxCostUsd)) fail(400, 'Die neue Obergrenze muss über der bisherigen liegen.');
      if (next > cap) fail(400, `Höher als ${cap.toFixed(2).replace('.', ',')} $ erlaubt die Einstellung nicht. Ändern Sie sie unter „Einstellungen“.`);
      s.limits.maxCostUsd = +next.toFixed(2);
      s.error = null;
      orch.save(s);
      if (provider.live) orch.run(s.id);
      return { ok: true };
    }
    if (!['decide', 'assume', 'deepen', 'pause'].includes(cmd)) fail(400, 'Unbekannter Befehl. Erlaubt: decide, assume, deepen, pause, resume, budget.');
    if (cmd === 'deepen' && s.status === 'beschlossen') fail(409, 'Der Beschluss steht. Ergänzen Sie eine neue Information, um erneut zu beraten.');
    orch.command(s, cmd);
    if (cmd !== 'pause' && provider.live) orch.run(s.id);
    return { ok: true };
  }

  function updateJournal(id, body = {}) {
    const s = getSession(id, { allowExample: false });
    const j = s.journal || {};
    const now = new Date().toISOString();
    if (typeof body.decided === 'string') { j.decided = body.decided.slice(0, 4000); j.decidedAt = j.decidedAt || now; }
    if (typeof body.outcome === 'string') { j.outcome = body.outcome.slice(0, 4000); j.outcomeAt = now; }
    if (typeof body.verdict === 'string') j.verdict = ['richtig', 'teilweise', 'falsch', ''].includes(body.verdict) ? body.verdict : '';
    if (typeof body.reviewAt === 'string') {
      if (body.reviewAt && !/^\d{4}-\d{2}-\d{2}$/.test(body.reviewAt)) fail(400, 'Ungültiges Datum für die Wiedervorlage (JJJJ-MM-TT).');
      j.reviewAt = body.reviewAt; j.reviewSet = true;
    }
    if (body.marks && typeof body.marks === 'object') {
      const ids = new Set(s.members.map((m) => m.id));
      j.marks = Object.fromEntries(Object.entries(body.marks).filter(([k, v]) => ids.has(k) && ['richtig', 'teilweise', 'falsch'].includes(v)));
    }
    if (Array.isArray(body.checked)) {
      const known = s.decision?.assumptions || [];
      j.checked = [...new Set(body.checked.filter((a) => typeof a === 'string' && known.includes(a)))];
    }
    s.journal = j;
    orch.save(s);
    return j;
  }

  function deleteSession(id) {
    const s = getSession(id, { allowExample: false });
    if (orch.isRunning(s.id)) orch.command(s, 'pause');
    store.deleteSession(s.id);
    return { ok: true };
  }

  // Wartet, bis es nach Ereignis since etwas Neues gibt oder die Beratung ruht. Höchstens timeoutMs.
  function waitFor(id, since = 0, timeoutMs = 25000) {
    const s0 = getSession(id);
    const done = (s) => s.seq > since || (RESTING.has(s.status) && !orch.isRunning(s.id)) || (!orch.isRunning(s.id) && s.status !== 'bereit');
    if (s0.example || done(s0)) return Promise.resolve(s0);
    return new Promise((resolve) => {
      const finish = () => { clearTimeout(t); orch.off('update', on); resolve(store.getSession(s0.id) || s0); };
      const on = (s) => { if (s.id === s0.id && done(s)) finish(); };
      const t = setTimeout(finish, clamp(timeoutMs, 0, 55000));
      orch.on('update', on);
    });
  }

  function listSessions({ q = '', limit = 20 } = {}) {
    const all = store.listSessions();
    const n = clamp(Number(limit) || 20, 1, 100);
    if (String(q).trim()) return searchSessions(all, String(q).slice(0, 200), { limit: n }).map((h) => ({ session: h.session, where: h.where, snippet: h.snippet }));
    return all.slice(0, n).map((s) => ({ session: s }));
  }

  function searchFigures({ q = '', group = '', kind = '', limit = 25 } = {}) {
    const terms = fold(q).split(/\s+/).filter(Boolean);
    const all = [...LIBRARY, ...store.getCustomMembers().map((m) => ({ ...m, kind: m.kind || 'rolle', custom: true }))];
    const hits = all.filter((m) => (!group || m.group === group) && (!kind || m.kind === kind)
      && terms.every((t) => fold(`${m.name} ${m.short || ''} ${m.epithet || ''} ${m.lens || ''} ${m.group || ''} ${m.id}`).includes(t)));
    return { total: hits.length, figures: hits.slice(0, clamp(Number(limit) || 25, 1, 100)) };
  }

  function estimate({ members = 4, rounds } = {}) {
    return { ...estimateSession({ members: clamp(Number(members) || 4, 2, 7), rounds: clamp(Number(rounds) || DEFAULT_LIMITS.maxRounds, 1, 8), model: provider.model }), subscription: Boolean(provider.subscription), billedVia: provider.subscription || '' };
  }

  // Besetzungsvorschlag: ein Modellaufruf, Namen geschützt wie bei der Beratung.
  async function castProposal({ question, redact } = {}) {
    requireLive();
    const q = String(question || '').trim();
    if (q.length < 20) fail(400, 'Schildern Sie die Lage etwas ausführlicher, damit der Vorschlag passt.');
    const lib = [...LIBRARY, ...store.getCustomMembers()];
    const red = makeRedactor(redactList(redact));
    const p = castPrompt(red.apply(q), lib);
    const r = await provider.complete({ tag: 'cast', ...p, effort: 'medium' });
    r.data = red.restore(r.data);
    const seats = (r.data.seats || []).slice(0, 5).map((seat, i) => {
      const base = seat.library_id && lib.find((l) => l.id === seat.library_id);
      const member = normalizeMember(base || seat, i);
      return { member, contribution: seat.contribution, fromLibrary: Boolean(base) };
    });
    return { reading: r.data.reading, seats, costUsd: r.costUsd };
  }

  // Frühere Beschlüsse zu einer ähnlichen Lage (ohne Modellaufruf).
  function similarTo(question, { exclude = '' } = {}) {
    return findSimilar(String(question || '').slice(0, 8000), store.listSessions().filter((s) => !s.example && s.decision && s.id !== exclude)).map(({ session: s, shared }) => ({
      id: s.id, title: s.title || s.question.slice(0, 60), createdAt: s.createdAt, decidedAt: s.decision?.at || '',
      recommendation: s.decision?.recommendation || '', decided: s.journal?.decided || '',
      outcome: s.journal?.outcome || '', verdict: s.journal?.verdict || '', shared: shared.length
    }));
  }

  // Beschlüsse, deren Wiedervorlage erreicht ist (oder in den nächsten „days“ Tagen ansteht) und die noch kein Ergebnis haben.
  function dueReviews({ days = 0 } = {}) {
    const until = new Date(Date.now() + clamp(Number(days) || 0, 0, 365) * 864e5).toISOString().slice(0, 10);
    const today = new Date().toISOString().slice(0, 10);
    return store.listSessions().filter((s) => s.decision && s.journal?.reviewAt && s.journal.reviewAt <= until && !s.journal?.outcome)
      .sort((a, b) => a.journal.reviewAt.localeCompare(b.journal.reviewAt))
      .map((s) => ({ session: s, overdue: s.journal.reviewAt <= today }));
  }

  function saveCouncil({ name, members } = {}) {
    const list = store.getCouncils();
    const ms = resolveMembers(members);
    if (ms.length < 2) fail(400, 'Ein Beirat braucht mindestens zwei Mitglieder (Figuren-ids).');
    const nm = String(name || 'Mein Beirat').trim().slice(0, 60) || 'Mein Beirat';
    const old = list.find((c) => c.name.toLowerCase() === nm.toLowerCase());
    if (old) { old.members = ms; store.saveCouncils(list); return old; }
    const c = { id: `beirat-${Date.now().toString(36)}`, name: nm, members: ms };
    list.push(c);
    store.saveCouncils(list);
    return c;
  }

  return { castProposal, similarTo, dueReviews, saveCouncil, getSession, startSession, addInput, command, updateJournal, deleteSession, waitFor, listSessions, searchFigures, estimate, requireLive };
}
