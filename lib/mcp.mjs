// MCP-Server (Model Context Protocol) der Tafelrunde, JSON-RPC 2.0.
// Transport: Streamable HTTP unter /mcp (Antworten als application/json) und über bin/tafelrunde-mcp.mjs per stdio.
import { figureView, consultationView, consultationMarkdown, sessionListItem, decisionDocument } from './views.mjs';

const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const str = (description, extra = {}) => ({ type: 'string', description, ...extra });
const int = (description, extra = {}) => ({ type: 'integer', description, ...extra });
const ID = str('id der Beratung, z. B. 2026-12-06-ab12cd34');

export const TOOLS = [
  {
    name: 'figuren_suchen',
    title: 'Figuren suchen',
    description: 'Durchsucht die 500 Figuren der Tafelrunde (reale Personen, fiktive Figuren, Rollen aus Kanzlei, Unternehmen, IT, Krankenhaus, Militär, Privatleben, Menschen aus 2051). Liefert ids für beratung_starten.',
    inputSchema: { type: 'object', properties: {
      suche: str('Suchwörter, z. B. „Risiko Investor“, „Richterin“, „Stoiker“. Leer: alle.'),
      gruppe: str('Nur Rollen einer Gruppe', { enum: ['unternehmer', 'kanzlei', 'unternehmen', 'it', 'krankenhaus', 'militaer', 'privat', 'zukunft'] }),
      art: str('real, fiktiv oder rolle', { enum: ['real', 'fiktiv', 'rolle'] }),
      anzahl: int('Höchstens so viele Treffer (Standard 20)', { minimum: 1, maximum: 100 })
    } },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'beiraete_auflisten',
    title: 'Gespeicherte Beiräte',
    description: 'Listet die Beiräte, die der Nutzer in der Tafelrunde gespeichert hat, mit ihren Mitgliedern.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'kosten_schaetzen',
    title: 'Kosten schätzen',
    description: 'Schätzt die Modellkosten einer Beratung aus Mitgliederzahl und Runden (Spanne in USD).',
    inputSchema: { type: 'object', properties: { mitglieder: int('2 bis 7', { minimum: 2, maximum: 7 }), runden: int('1 bis 8', { minimum: 1, maximum: 8 }) } },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'besetzung_vorschlagen',
    title: 'Besetzung vorschlagen',
    description: 'Liest die Lage und schlägt bis zu fünf passende Mitglieder aus der Bibliothek vor, jeweils mit dem Beitrag, den sie leisten sollen. Liefert außerdem frühere ähnliche Beschlüsse. Ein Modellaufruf (wenige Cent). Die vorgeschlagenen ids direkt an beratung_starten geben.',
    inputSchema: { type: 'object', required: ['lage'], properties: {
      lage: str('Die Lage in ganzen Sätzen (mindestens 20 Zeichen)'),
      namen_schuetzen: { type: 'array', items: { type: 'string' }, description: 'Namen, die nur als Platzhalter an das Modell gehen' }
    } },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true }
  },
  {
    name: 'aehnliche_beschluesse',
    title: 'Ähnliche frühere Beschlüsse',
    description: 'Findet frühere Beratungen zu einer ähnlichen Lage, mit Beschluss, Entscheidung des Nutzers und Ergebnis. Ohne Modellaufruf. Nützlich, bevor eine neue Beratung startet.',
    inputSchema: { type: 'object', required: ['lage'], properties: { lage: str('Die Lage oder Stichworte') } },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'wiedervorlagen_faellig',
    title: 'Fällige Wiedervorlagen',
    description: 'Beschlüsse, deren Überprüfungstermin erreicht ist und für die noch kein Ergebnis festgehalten wurde. Frag den Nutzer je Beschluss, was daraus geworden ist, und trag die Antwort mit protokoll_festhalten ein (ergebnis, urteil).',
    inputSchema: { type: 'object', properties: { tage: int('Auch Termine der nächsten so vielen Tage einschließen (Standard 0 = nur fällige)', { minimum: 0, maximum: 365 }) } },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'beschluss_exportieren',
    title: 'Beschluss als Markdown',
    description: 'Gibt den Beschluss als Markdown-Dokument zurück: Lage, Beschluss mit allen Teilen, Minderheitsvotum, Meinungen, Protokoll. Zum Ablegen in einer Akte oder Notiz. Mit verlauf=true samt Debatte.',
    inputSchema: { type: 'object', required: ['id'], properties: { id: ID, verlauf: { type: 'boolean', description: 'Debattenverlauf anhängen' } } },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'beirat_speichern',
    title: 'Beirat speichern',
    description: 'Speichert eine Besetzung unter einem Namen, damit sie später mit beratung_starten (beirat) oder in der Tafelrunde wiederverwendet werden kann. Gleicher Name überschreibt.',
    inputSchema: { type: 'object', required: ['name', 'mitglieder'], properties: { name: str('Name, z. B. „Kanzleirat“'), mitglieder: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 7, description: 'Figuren-ids' } } },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true }
  },
  {
    name: 'beratung_starten',
    title: 'Beratung starten',
    description: 'Beruft eine Tafelrunde ein: Die Mitglieder urteilen unabhängig, streiten über die strittigen Punkte, der Vorsitz fasst einen Beschluss. Kostet Modellaufrufe (Kostenlimit aus den Einstellungen gilt). Läuft im Hintergrund einige Minuten; danach beratung_abwarten aufrufen, bis next.action nicht mehr „wait“ ist. Stellt der Vorsitz eine Rückfrage, beantworte sie mit beratung_einwurf (frag den Nutzer, wenn du die Antwort nicht sicher weißt).',
    inputSchema: { type: 'object', required: ['lage'], properties: {
      lage: str('Die Lage in ganzen Sätzen: was ansteht, was bindet, was befürchtet wird. Mindestens ein Satz.'),
      mitglieder: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 7, description: 'Figuren-ids aus figuren_suchen, z. B. ["munger", "curie", "vorsteherin", "vader"]' },
      beirat: str('Stattdessen id oder Name eines gespeicherten Beirats'),
      runden: int('Höchstens so viele Debattenrunden (1–8, Standard 4)', { minimum: 1, maximum: 8 }),
      kostenlimit_usd: { type: 'number', description: 'Kostenlimit dieser Beratung in USD (höchstens die Obergrenze aus den Einstellungen)' },
      namen_schuetzen: { type: 'array', items: { type: 'string' }, description: 'Namen von Mandanten, Kollegen oder Firmen, die nur als Platzhalter an das Modell gehen' }
    } },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true }
  },
  {
    name: 'beratung_abwarten',
    title: 'Auf die Beratung warten',
    description: 'Wartet bis zu „sekunden“ (Standard 45) auf neue Beiträge und gibt den Stand mit allen Ereignissen nach „seit“ zurück. Gib als „seit“ den Wert seq aus der vorigen Antwort an. Kehrt sofort zurück, wenn eine Rückfrage offen ist oder der Beschluss steht.',
    inputSchema: { type: 'object', required: ['id'], properties: { id: ID, seit: int('seq der zuletzt gesehenen Antwort (Standard 0 = alles)'), sekunden: int('Höchstens so lange warten (1–55)', { minimum: 1, maximum: 55 }) } },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'beratung_lesen',
    title: 'Beratung lesen',
    description: 'Stand einer Beratung: Status, Meinungen der Mitglieder, strittige Punkte, Beschluss, Protokoll. Mit verlauf=true der ganze Debattenverlauf.',
    inputSchema: { type: 'object', required: ['id'], properties: { id: ID, verlauf: { type: 'boolean', description: 'ganzen Verlauf mitliefern' } } },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'beratung_einwurf',
    title: 'Einwurf in die Beratung',
    description: 'Neue Information, Korrektur oder Frage an die Runde oder an ein Mitglied. Ist eine Rückfrage des Vorsitzes offen, gilt der Einwurf als Antwort. Nach dem Beschluss löst ein Einwurf eine erneute Beratung aus (kostet weitere Aufrufe).',
    inputSchema: { type: 'object', required: ['id', 'text'], properties: {
      id: ID, text: str('Der Einwurf in ganzen Sätzen'),
      an: str('Figuren-id eines Mitglieds; leer = an die ganze Runde'),
      art: str('fakt, korrektur, vertraulich oder frage (Standard fakt)', { enum: ['fakt', 'korrektur', 'vertraulich', 'frage'] })
    } },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true }
  },
  {
    name: 'beratung_steuern',
    title: 'Beratung steuern',
    description: 'Befehl an den Vorsitz: beschliessen (jetzt Beschluss), annahme (mit Annahme statt Antwort weitermachen), vertiefen (bis zu zwei Runden mehr), anhalten, fortsetzen.',
    inputSchema: { type: 'object', required: ['id', 'befehl'], properties: { id: ID, befehl: str('Befehl', { enum: ['beschliessen', 'annahme', 'vertiefen', 'anhalten', 'fortsetzen'] }) } },
    annotations: { readOnlyHint: false, destructiveHint: false }
  },
  {
    name: 'beratungen_suchen',
    title: 'Beratungen suchen',
    description: 'Volltextsuche über frühere Beratungen (Lage, Beiträge, Beschluss, Protokoll). Ohne Suchwörter: die neuesten.',
    inputSchema: { type: 'object', properties: { suche: str('Suchwörter'), anzahl: int('Höchstens so viele (Standard 10)', { minimum: 1, maximum: 50 }) } },
    annotations: { readOnlyHint: true }
  },
  {
    name: 'protokoll_festhalten',
    title: 'Protokoll festhalten',
    description: 'Hält fest, was der Nutzer entschieden hat, wie es ausging und ob die Runde richtig lag. Nur mit Angaben des Nutzers verwenden, nie erfinden.',
    inputSchema: { type: 'object', required: ['id'], properties: {
      id: ID, entschieden: str('Was der Nutzer entschieden hat'), ergebnis: str('Was tatsächlich passiert ist'),
      urteil: str('Lag die Runde richtig?', { enum: ['richtig', 'teilweise', 'falsch'] }), wiedervorlage: str('Datum JJJJ-MM-TT')
    } },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true }
  }
];

const CMD = { beschliessen: 'decide', annahme: 'assume', vertiefen: 'deepen', anhalten: 'pause', fortsetzen: 'resume' };

const READ_ONLY = new Set(TOOLS.filter((t) => t.annotations?.readOnlyHint).map((t) => t.name));
const day = (iso) => (iso ? new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
const similarText = (list) => (list.length ? `\n\nFrühere ähnliche Beschlüsse:\n${list.map((x) => `- \`${x.id}\` **${x.title}** (${day(x.createdAt)}): ${x.recommendation}${x.decided ? ` · entschieden: ${x.decided}` : ''}${x.outcome ? ` · Ergebnis: ${x.outcome}` : ''}${x.verdict ? ` · lag ${x.verdict}` : ''}`).join('\n')}` : '');

// scope 'lesen': nur Werkzeuge ohne Wirkung und ohne Kosten.
export function createMcp({ core, store, orch, baseUrl = '', version = '', scope = 'voll' }) {
  const tools = scope === 'lesen' ? TOOLS.filter((t) => READ_ONLY.has(t.name)) : TOOLS;
  const view = (s, opts) => consultationView(s, { running: orch.isRunning(s.id), baseUrl, ...opts });
  const result = (text, structured) => ({ content: [{ type: 'text', text }], structuredContent: structured });

  async function callTool(name, a = {}) {
    switch (name) {
      case 'figuren_suchen': {
        const r = core.searchFigures({ q: a.suche || '', group: a.gruppe || '', kind: a.art || '', limit: a.anzahl || 20 });
        const figs = r.figures.map(figureView);
        return result(`${r.total} Treffer${r.total > figs.length ? `, die ersten ${figs.length}` : ''}:\n${figs.map((f) => `- \`${f.id}\` **${f.name}** – ${f.epithet || f.lens}`).join('\n')}`, { total: r.total, figures: figs });
      }
      case 'beiraete_auflisten': {
        const cs = store.getCouncils().map((c) => ({ id: c.id, name: c.name, members: c.members.map((m) => ({ id: m.id, name: m.name })) }));
        return result(cs.length ? cs.map((c) => `- \`${c.id}\` **${c.name}**: ${c.members.map((m) => m.name).join(', ')}`).join('\n') : 'Noch keine gespeicherten Beiräte.', { councils: cs });
      }
      case 'kosten_schaetzen': {
        const e = core.estimate({ members: a.mitglieder, rounds: a.runden });
        const t = `Geschätzt ${e.low.toFixed(2)} $ bis ${e.high.toFixed(2)} $ (${e.callsLow} bis ${e.callsHigh} Modellaufrufe, ${e.model}).${e.subscription ? ' Über Claude Code läuft es über das Claude-Abo; die Zahl ist der Listenpreis.' : ''}`;
        return result(t, { estimate: e });
      }
      case 'beratung_starten': {
        const s = core.startSession({ question: a.lage, members: a.mitglieder, council: a.beirat, maxRounds: a.runden, maxCostUsd: a.kostenlimit_usd, redact: a.namen_schuetzen, via: 'mcp' });
        const v = view(s, { since: 0 });
        const similar = core.similarTo(s.question, { exclude: s.id });
        return result(`Beratung gestartet: \`${v.id}\` mit ${v.members.map((m) => m.name).join(', ')}. Kostenlimit ${v.limits.maxCostUsd} $.\nRufe jetzt beratung_abwarten mit id \`${v.id}\` auf.${v.url ? `\nLive ansehen: ${v.url}` : ''}${similarText(similar)}`, { consultation: v, similar });
      }
      case 'besetzung_vorschlagen': {
        const r = await core.castProposal({ question: a.lage, redact: a.namen_schuetzen });
        const seats = r.seats.map((x) => ({ ...figureView(x.member), contribution: x.contribution, fromLibrary: x.fromLibrary }));
        const lib = seats.filter((x) => x.fromLibrary);
        const similar = core.similarTo(a.lage);
        const text = `${r.reading}\n\nVorschlag:\n${seats.map((x) => `- ${x.fromLibrary ? `\`${x.id}\`` : '(neu, nicht in der Bibliothek)'} **${x.name}**: ${x.contribution}`).join('\n')}${lib.length >= 2 ? `\n\nFür beratung_starten: mitglieder = ${JSON.stringify(lib.map((x) => x.id))}` : ''}${similarText(similar)}`;
        return result(text, { reading: r.reading, seats, similar, costUsd: r.costUsd });
      }
      case 'aehnliche_beschluesse': {
        const similar = core.similarTo(a.lage);
        return result(similar.length ? similarText(similar).trim() : 'Keine früheren Beschlüsse zu einer ähnlichen Lage.', { similar });
      }
      case 'wiedervorlagen_faellig': {
        const due = core.dueReviews({ days: a.tage }).map(({ session: s, overdue }) => ({ ...sessionListItem(s), overdue, decided: s.journal?.decided || '', firstStep: s.decision?.first_step || '', reviewSignals: s.decision?.review?.signals || [], url: baseUrl ? `${baseUrl}/#/s/${encodeURIComponent(s.id)}/rueckblick` : undefined }));
        const text = due.length ? `${due.length} ${due.length === 1 ? 'Beschluss wartet' : 'Beschlüsse warten'} auf die Überprüfung:\n${due.map((d) => `- \`${d.id}\` **${d.title}** (Wiedervorlage ${day(d.reviewAt)}${d.overdue ? '' : ', noch nicht fällig'})\n  Beschluss: ${d.recommendation}${d.decided ? `\n  Entschieden: ${d.decided}` : ''}${d.reviewSignals.length ? `\n  Woran man es merkt: ${d.reviewSignals.join('; ')}` : ''}`).join('\n')}\n\nFrag nach dem Ergebnis und halte es mit protokoll_festhalten fest.` : 'Keine Wiedervorlage fällig.';
        return result(text, { reviews: due });
      }
      case 'beschluss_exportieren': {
        const s = core.getSession(a.id);
        const md = decisionDocument(s, { transcript: Boolean(a.verlauf), baseUrl });
        return result(md, { id: s.id, title: s.title, markdown: md });
      }
      case 'beirat_speichern': {
        const c = core.saveCouncil({ name: a.name, members: a.mitglieder });
        return result(`Beirat „${c.name}“ gespeichert (\`${c.id}\`): ${c.members.map((m) => m.name).join(', ')}.`, { council: { id: c.id, name: c.name, members: c.members.map((m) => ({ id: m.id, name: m.name })) } });
      }
      case 'beratung_abwarten': {
        const since = Number(a.seit) || 0;
        const s = await core.waitFor(a.id, since, (Number(a.sekunden) || 45) * 1000);
        const v = view(s, { since });
        return result(consultationMarkdown(v), { consultation: v });
      }
      case 'beratung_lesen': {
        const v = view(core.getSession(a.id), { transcript: Boolean(a.verlauf) });
        return result(consultationMarkdown(v), { consultation: v });
      }
      case 'beratung_einwurf': {
        const ev = core.addInput(a.id, { text: a.text, to: a.an, kind: a.art });
        return result(`Einwurf ${ev.id} angekommen (${ev.data.kind}). Die Runde berät weiter; rufe beratung_abwarten mit seit=${Number(ev.id.slice(1)) - 1} auf.`, { event: { id: ev.id, kind: ev.data.kind } });
      }
      case 'beratung_steuern': {
        const cmd = CMD[a.befehl];
        if (!cmd) throw Object.assign(new Error('Unbekannter Befehl.'), { statusCode: 400 });
        core.command(a.id, { cmd });
        return result(`Befehl „${a.befehl}“ ausgeführt.`, { ok: true });
      }
      case 'beratungen_suchen': {
        const hits = core.listSessions({ q: a.suche || '', limit: a.anzahl || 10 }).map((h) => sessionListItem(h.session, h.where ? { where: h.where, snippet: h.snippet } : {}));
        return result(hits.length ? hits.map((h) => `- \`${h.id}\` **${h.title}** (${h.statusText}, ${h.createdAt.slice(0, 10)})${h.recommendation ? `: ${h.recommendation}` : ''}${h.snippet ? `\n  Fundstelle: ${h.snippet}` : ''}`).join('\n') : 'Keine Beratungen gefunden.', { consultations: hits });
      }
      case 'protokoll_festhalten': {
        const j = core.updateJournal(a.id, { decided: a.entschieden, outcome: a.ergebnis, verdict: a.urteil, reviewAt: a.wiedervorlage });
        return result('Im Protokoll festgehalten.', { journal: j });
      }
      default:
        throw Object.assign(new Error(`Unbekanntes Werkzeug: ${name}`), { rpc: -32602 });
    }
  }

  // Verarbeitet eine JSON-RPC-Nachricht. Gibt die Antwort zurück oder null bei Benachrichtigungen.
  async function handle(msg) {
    if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
      return msg && 'id' in msg && !('method' in msg) ? null : { jsonrpc: '2.0', id: msg?.id ?? null, error: { code: -32600, message: 'Ungültige Anfrage' } };
    }
    const isNote = !('id' in msg);
    const reply = (r) => (isNote ? null : { jsonrpc: '2.0', id: msg.id, result: r });
    const error = (code, message) => (isNote ? null : { jsonrpc: '2.0', id: msg.id, error: { code, message } });
    try {
      switch (msg.method) {
        case 'initialize': {
          const asked = msg.params?.protocolVersion;
          return reply({
            protocolVersion: VERSIONS.includes(asked) ? asked : VERSIONS[1],
            capabilities: { tools: { listChanged: false } },
            serverInfo: { name: 'tafelrunde', title: 'Tafelrunde', version },
            instructions: 'Tafelrunde ist ein persönlicher Beirat: Figuren beraten über die Lage des Nutzers und fassen einen Beschluss. Ablauf: besetzung_vorschlagen (oder figuren_suchen, beiraete_auflisten) → beratung_starten → beratung_abwarten wiederholen, bis next.action nicht „wait“ ist → Beschluss zusammenfassen. Rückfragen des Vorsitzes nur beantworten, wenn die Antwort aus dem Gespräch feststeht, sonst den Nutzer fragen. Jede Beratung kostet Modellaufrufe; starte sie nur, wenn der Nutzer es möchte.'
          });
        }
        case 'ping': return reply({});
        case 'tools/list': return reply({ tools });
        case 'tools/call': {
          const { name, arguments: args } = msg.params || {};
          if (!TOOLS.some((t) => t.name === name)) return error(-32602, `Unbekanntes Werkzeug: ${name}`);
          if (!tools.some((t) => t.name === name)) return reply({ content: [{ type: 'text', text: 'Dieser API-Schlüssel darf nur lesen. Starten, Einwürfe und Protokoll brauchen einen Schlüssel mit vollem Zugriff.' }], isError: true });
          try {
            return reply(await callTool(name, args || {}));
          } catch (e) {
            if (e.rpc) return error(e.rpc, e.message);
            return reply({ content: [{ type: 'text', text: e.message || 'Fehler' }], isError: true });
          }
        }
        case 'resources/list': return reply({ resources: [] });
        case 'prompts/list': return reply({ prompts: [] });
        default:
          if (msg.method.startsWith('notifications/')) return null;
          return error(-32601, `Unbekannte Methode: ${msg.method}`);
      }
    } catch (e) {
      return error(-32603, e.message || 'Interner Fehler');
    }
  }

  return { handle, callTool };
}
