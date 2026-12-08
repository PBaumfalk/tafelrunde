// Tafelrunde – HTTP-Server (ohne Framework).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore } from './lib/store.mjs';
import { resolveProvider, makeProvider, switchableProvider, PROVIDER_IDS, DEFAULT_MODELS, DEFAULT_MODEL } from './lib/providers.mjs';
import { codexStatus, geminiStatus, startLogin } from './lib/cli-providers.mjs';
import { Orchestrator, createSession, DEFAULT_LIMITS } from './lib/orchestrator.mjs';
import { LIBRARY, DEFAULT_COUNCIL, normalizeMember, byId } from './lib/personas.mjs';
import { findSimilar } from './lib/similar.mjs';
import { castPrompt, personaPrompt, framePrompt, renderDossier } from './lib/prompts.mjs';
import { searchSessions } from './lib/search.mjs';
import { estimateSession } from './lib/estimate.mjs';
import { makeRedactor, normalizeRedactions, parseNames } from './lib/redact.mjs';
import { THEMES, DEFAULT_THEME } from './lib/themes.mjs';
import { createCore } from './lib/core.mjs';
import { createV1, openApiSpec } from './lib/v1.mjs';
import { createMcp } from './lib/mcp.mjs';
import { listKeys, createKey, revokeKey, verifyRequest } from './lib/apikeys.mjs';
import { createWebhooks, listHooks, addHook, removeHook, WEBHOOK_EVENTS } from './lib/webhooks.mjs';
import { decisionDocument } from './lib/views.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const VERSION = (() => { try { return JSON.parse(fs.readFileSync(path.join(here, 'package.json'), 'utf8')).version; } catch { return ''; } })();
const portraitIds = () => { try { return fs.readdirSync(path.join(here, 'public', 'portraits')).filter((f) => f.endsWith('.jpg')).map((f) => f.slice(0, -4)); } catch { return []; } };

export function createApp({ dataDir = (process.env.TAFEL_DATA_DIR || process.env.JEDI_DATA_DIR) || path.join(here, 'data'), provider, providerFactory, providerStatus } = {}) {
  const store = createStore(dataDir);
  // Der Anbieter steckt in einer Hülle und lässt sich in den Einstellungen wechseln.
  provider = switchableProvider(provider || resolveProvider({ dataDir, choice: store.getSettings().provider }));
  const buildProvider = providerFactory || ((id, model) => makeProvider(id, model, { dataDir }));
  const orch = new Orchestrator({ store, provider });
  orch.recoverInterrupted();
  const listeners = new Map(); // sessionId -> Set(res)

  const examples = loadExamples();

  orch.on('update', (s) => {
    const set = listeners.get(s.id);
    if (!set) return;
    const payload = `data: ${JSON.stringify(publicSession(s))}\n\n`;
    for (const res of set) res.write(payload);
  });

  function publicSession(s) {
    return { ...s, running: orch.isRunning(s.id) };
  }

  function loadExamples() {
    const dir = path.join(here, 'examples');
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => {
      try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { return null; }
    }).filter(Boolean).map((s) => ({ ...s, example: true }));
  }

  // Obergrenze je Sitzung (Einstellung) und Vorgabe beim Einberufen.
  function limitsInfo() {
    const capUsd = clamp(Number(store.getSettings().capUsd) || 20, 0.2, 100);
    return { ...DEFAULT_LIMITS, maxCostUsd: Math.min(DEFAULT_LIMITS.maxCostUsd, capUsd), capUsd };
  }

  const currentTheme = () => { const t = store.getSettings().theme; return THEMES.some((x) => x.id === t) ? t : DEFAULT_THEME; };
  const todayIso = () => new Date().toISOString().slice(0, 10);
  const redactList = (v) => normalizeRedactions(Array.isArray(v) ? v : parseNames(v));

  // Rückblick: wie oft lag eine Figur in Ihren Beratungen richtig (Ihre eigene Einschätzung).
  function trackRecord() {
    const out = {};
    for (const s of store.listSessions()) {
      for (const [id, v] of Object.entries(s.journal?.marks || {})) {
        if (!['richtig', 'teilweise', 'falsch'].includes(v)) continue;
        const t = out[id] || (out[id] = { richtig: 0, teilweise: 0, falsch: 0 });
        t[v] += 1;
      }
    }
    return out;
  }

  // Was auf diesem Rechner zur Wahl steht. Anmeldedaten liest die Tafelrunde nie, nur den Zustand.
  async function providerOptions() {
    const st = providerStatus || { codex: codexStatus, gemini: geminiStatus };
    const [cx, gm] = await Promise.all([st.codex().catch(() => ({ installed: false, models: [] })), st.gemini().catch(() => ({ installed: false, models: [] }))]);
    const claudeBin = (process.env.TAFEL_CLAUDE_BIN || process.env.JEDI_CLAUDE_BIN) || 'claude';
    const claudeInstalled = claudeBin.includes('/') ? fs.existsSync(claudeBin) : (process.env.PATH || '').split(path.delimiter).some((d) => d && fs.existsSync(path.join(d, claudeBin)));
    const hasKey = Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
    const claudeModels = [{ id: 'claude-opus-5-5', name: 'Claude Opus 5.5', note: 'Standard, stärkstes Urteil' }, { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5', note: 'schneller, günstiger' }];
    const cur = (id) => (provider.id === id ? provider.model : '');
    return [
      { id: 'claude-cli', vendor: 'Anthropic', name: 'Claude', via: 'Claude-Konto (Claude Code)', installed: claudeInstalled, loggedIn: claudeInstalled ? null : false, login: 'terminal',
        models: claudeModels, defaultModel: DEFAULT_MODEL, current: cur('claude-cli'),
        privacy: 'Geht an Anthropic. Ob Anthropic Inhalte zum Training nutzt, richtet sich nach den Datenschutz-Einstellungen Ihres Claude-Kontos.' },
      { id: 'anthropic', vendor: 'Anthropic', name: 'Claude (API-Schlüssel)', via: 'ANTHROPIC_API_KEY in .env', installed: hasKey, loggedIn: hasKey, login: 'env',
        models: claudeModels, defaultModel: DEFAULT_MODEL, current: cur('anthropic'),
        privacy: 'Geht an Anthropic. Über die API werden Eingaben nicht zum Training verwendet.' },
      { id: 'codex-cli', vendor: 'OpenAI', name: 'ChatGPT', via: cx.account ? `${cx.account} (Codex)` : 'ChatGPT-Konto (Codex in der ChatGPT-App)', installed: cx.installed, loggedIn: cx.loggedIn, login: 'browser',
        models: cx.models || [], defaultModel: DEFAULT_MODELS['codex-cli'], current: cur('codex-cli'),
        privacy: 'Geht an OpenAI. Bei ChatGPT-Konten kann OpenAI Inhalte zum Training nutzen, solange in ChatGPT unter Einstellungen → Datenkontrollen „Das Modell für alle verbessern“ eingeschaltet ist. Für Mandatsbezug dort ausschalten.' },
      { id: 'gemini-cli', vendor: 'Google', name: 'Gemini', via: gm.account ? `${gm.account} (Gemini CLI)` : 'Google-Konto (Gemini CLI)', installed: gm.installed, loggedIn: gm.loggedIn, login: 'terminal',
        models: gm.models || [], defaultModel: DEFAULT_MODELS['gemini-cli'], current: cur('gemini-cli'), warn: Boolean(gm.personalGoogle),
        privacy: 'Geht an Google. Mit privatem Google-Konto im kostenlosen Zugang nutzt Google Eingaben zur Verbesserung seiner Produkte und Modelle, sofern Sie nicht widersprechen. Für Mandatsbezug nur mit bezahltem Zugang oder API-Schlüssel (GEMINI_API_KEY in .env).' }
    ];
  }

  function providerInfo() {
    const settings = store.getSettings();
    const ackKey = `${provider.id}|${provider.model}`;
    return {
      id: provider.id,
      label: provider.label,
      model: provider.model,
      destination: provider.destination,
      live: provider.live,
      subscription: provider.subscription || '',
      acknowledged: settings.ack === ackKey || (settings.acks || []).includes(ackKey),
      chosen: Boolean(settings.provider?.id)
    };
  }

  function summary(s) {
    return {
      id: s.id, title: s.title || s.question.slice(0, 60), question: s.question, createdAt: s.createdAt, updatedAt: s.updatedAt,
      status: s.status, members: s.members.map((m) => ({ id: m.id, name: m.name, hue: m.hue })),
      recommendation: s.decision?.recommendation || '', review: s.decision?.review?.when || '',
      reviewAt: s.journal?.reviewAt || '', due: Boolean(s.decision && s.journal?.reviewAt && s.journal.reviewAt <= todayIso() && !s.journal?.outcome),
      openAssumptions: (s.decision?.assumptions || []).filter((a) => !(s.journal?.checked || []).includes(a)).length,
      journal: s.journal, example: Boolean(s.example), running: orch.isRunning(s.id)
    };
  }

  function resolveMembers(list) {
    const custom = store.getCustomMembers();
    const out = [];
    for (const [i, m] of (list || []).entries()) {
      const base = typeof m === 'string' ? (byId(m) || custom.find((c) => c.id === m)) : m;
      if (!base) continue;
      const n = normalizeMember(base, i);
      if (!out.some((o) => o.id === n.id)) out.push(n);
    }
    return out.slice(0, 7);
  }

  // Webhooks melden Beschlüsse, Rückfragen und Anhalten nach außen. Die Adresse für Links kennt erst der Server.
  let lastHost = '';
  const hooks = createWebhooks({ store, orch, baseUrl: () => (lastHost ? `http://${lastHost}` : (() => { const a = server?.address?.(); return a ? `http://127.0.0.1:${a.port}` : ''; })()) });
  const core = createCore({ store, orch, provider, resolveMembers, limitsInfo, providerInfo, redactList, examples });
  const handleV1 = createV1({ core, store, orch, providerInfo, limitsInfo, json, readBody });

  async function modelOnce(tag, prompt, effort = 'medium') {
    const res = await provider.complete({ tag, ...prompt, effort });
    return res;
  }

  // ------------------------------------------------------------- Routen
  async function api(req, res, url) {
    const parts = url.pathname.split('/').filter(Boolean).slice(1); // ohne "api"
    const method = req.method;
    const body = ['POST', 'PUT', 'PATCH'].includes(method) ? await readBody(req) : null;

    if (parts[0] === 'status' && method === 'GET') {
      return json(res, 200, { provider: providerInfo(), limits: limitsInfo(), portraits: portraitIds(), themes: THEMES, theme: currentTheme() });
    }
    if (parts[0] === 'ack' && method === 'POST') {
      const settings = store.getSettings();
      settings.ack = `${provider.id}|${provider.model}`;
      settings.acks = [...new Set([...(settings.acks || []), settings.ack])].slice(-20);
      settings.ackAt = new Date().toISOString();
      store.saveSettings(settings);
      return json(res, 200, { provider: providerInfo() });
    }
    // ------------------------------------------------ Anbieter wählen, anmelden, prüfen
    if (parts[0] === 'providers' && method === 'GET' && !parts[1]) {
      return json(res, 200, { options: await providerOptions(), current: providerInfo() });
    }
    if (parts[0] === 'providers' && parts[1] === 'select' && method === 'POST') {
      const id = String(body?.id || '');
      if (!PROVIDER_IDS.includes(id)) return json(res, 400, { error: 'Unbekannter Anbieter.' });
      if (orch.running.size) return json(res, 409, { error: 'Gerade läuft eine Beratung. Wechseln Sie den Anbieter, wenn sie ruht.' });
      const model = String(body?.model || '').trim().slice(0, 80) || DEFAULT_MODELS[id];
      const cand = buildProvider(id, model);
      if (!cand.live) return json(res, 409, { error: `${cand.label}: auf diesem Rechner nicht eingerichtet.` });
      const t0 = Date.now();
      try {
        const r = await cand.complete({ tag: 'probe', effort: 'low', signal: AbortSignal.timeout(150000),
          system: 'Du hilfst bei der Einrichtung einer Beratungs-App. Antworte auf Deutsch.',
          user: 'Bestätige in einem kurzen Satz, dass du bereit bist.',
          schema: { type: 'object', properties: { ok: { type: 'string' } }, required: ['ok'], additionalProperties: false } });
        provider.set(cand);
        const settings = store.getSettings();
        settings.provider = { id, model, testedAt: new Date().toISOString() };
        store.saveSettings(settings);
        return json(res, 200, { provider: providerInfo(), probe: { text: String(r.data?.ok || '').slice(0, 300), seconds: Math.round((Date.now() - t0) / 100) / 10, tokens: (r.usage?.input || 0) + (r.usage?.output || 0) } });
      } catch (e) {
        const msg = e.name === 'TimeoutError' || /abgebrochen/.test(e.message) ? 'Die Probeanfrage hat zu lange gedauert. Bitte erneut versuchen.' : e.message;
        return json(res, 409, { error: msg, needsLogin: Boolean(e.auth) });
      }
    }
    if (parts[0] === 'providers' && parts[2] === 'login' && method === 'POST') {
      return json(res, 200, startLogin(parts[1]));
    }
    if (parts[0] === 'library' && method === 'GET') {
      return json(res, 200, { library: LIBRARY, custom: store.getCustomMembers(), defaultCouncil: DEFAULT_COUNCIL, favorites: store.getSettings().favorites || [], track: trackRecord() });
    }
    if (parts[0] === 'settings' && parts[1] === 'apikeys') {
      const bridge = path.join(here, 'bin', 'tafelrunde-mcp.mjs');
      if (method === 'GET') return json(res, 200, { keys: listKeys(store), bridge });
      if (method === 'POST') return json(res, 201, { key: createKey(store, body?.name, body?.scope), bridge });
      if (method === 'DELETE' && parts[2]) { revokeKey(store, parts[2]); return json(res, 200, { keys: listKeys(store) }); }
    }
    if (parts[0] === 'settings' && parts[1] === 'webhooks') {
      if (method === 'GET' && !parts[2]) return json(res, 200, { hooks: listHooks(store), events: WEBHOOK_EVENTS });
      if (method === 'POST' && !parts[2]) return json(res, 201, { hook: addHook(store, body), hooks: listHooks(store) });
      if (method === 'POST' && parts[3] === 'test') return json(res, 200, { result: await hooks.test(parts[2]), hooks: listHooks(store) });
      if (method === 'DELETE' && parts[2]) { removeHook(store, parts[2]); return json(res, 200, { hooks: listHooks(store) }); }
    }
    if (parts[0] === 'settings' && parts[1] === 'theme' && method === 'PUT') {
      const id = String(body?.theme || '');
      if (!THEMES.some((t) => t.id === id)) return json(res, 400, { error: 'Diesen Raum gibt es nicht.' });
      const settings = store.getSettings();
      settings.theme = id;
      store.saveSettings(settings);
      return json(res, 200, { theme: id });
    }
    if (parts[0] === 'settings' && parts[1] === 'limits' && method === 'PUT') {
      const cap = Number(body?.capUsd);
      if (!(cap >= 0.2 && cap <= 100)) return json(res, 400, { error: 'Die Obergrenze muss zwischen 0,20 $ und 100 $ liegen.' });
      const settings = store.getSettings();
      settings.capUsd = +cap.toFixed(2);
      store.saveSettings(settings);
      return json(res, 200, { limits: limitsInfo() });
    }
    if (parts[0] === 'estimate' && method === 'GET') {
      const e = estimateSession({ members: Number(url.searchParams.get('members')) || 4, rounds: Number(url.searchParams.get('rounds')) || DEFAULT_LIMITS.maxRounds, model: provider.model });
      return json(res, 200, { estimate: { ...e, subscription: Boolean(provider.subscription), billedVia: provider.subscription || '', reference: provider.id === 'codex-cli' || provider.id === 'gemini-cli' } });
    }
    if (parts[0] === 'search' && method === 'GET') {
      const q = String(url.searchParams.get('q') || '').slice(0, 200);
      const hits = searchSessions(store.listSessions(), q);
      return json(res, 200, { hits: hits.map((h) => ({ ...summary(h.session), where: h.where, snippet: h.snippet })) });
    }
    if (parts[0] === 'preview' && method === 'POST') {
      // Genau der Text des ersten Aufrufs (Verdichtung), mit Platzhaltern statt geschützter Namen.
      const question = String(body?.question || '').trim().slice(0, 8000);
      const members = resolveMembers(body?.members);
      const redact = redactList(body?.redact);
      const tmp = createSession({ id: 'vorschau', question, members, limits: limitsInfo(), provider, redact });
      const r = makeRedactor(tmp.redact);
      const p = framePrompt(tmp);
      return json(res, 200, { system: r.apply(p.system), user: r.apply(p.user), redact: tmp.redact, destination: provider.destination || provider.label, live: provider.live });
    }
    if (parts[0] === 'similar' && method === 'POST') {
      const q = typeof body?.q === 'string' ? body.q.slice(0, 8000) : '';
      const hits = findSimilar(q, store.listSessions().filter((s) => !s.example && s.decision));
      return json(res, 200, { hits: hits.map(({ session: s, shared }) => ({
        id: s.id, title: s.title || s.question.slice(0, 60), createdAt: s.createdAt, decidedAt: s.decision?.at || '',
        recommendation: s.decision?.recommendation || '', decided: s.journal?.decided || '',
        outcome: s.journal?.outcome || '', verdict: s.journal?.verdict || '', shared: shared.length
      })) });
    }
    if (parts[0] === 'favorites' && method === 'PUT') {
      const ids = Array.isArray(body?.ids) ? [...new Set(body.ids.filter((x) => typeof x === 'string' && /^[a-z0-9-]{1,60}$/.test(x)))].slice(0, 500) : null;
      if (!ids) return json(res, 400, { error: 'Erwartet wird eine Liste von Figuren-ids.' });
      const settings = store.getSettings();
      settings.favorites = ids;
      store.saveSettings(settings);
      return json(res, 200, { favorites: ids });
    }
    if (parts[0] === 'members') {
      if (method === 'POST') {
        const list = store.getCustomMembers();
        const m = normalizeMember(body, list.length + LIBRARY.length);
        if (LIBRARY.some((l) => l.id === m.id)) m.id = `${m.id}-eigen`;
        const idx = list.findIndex((x) => x.id === m.id);
        if (idx >= 0) list[idx] = m; else list.push(m);
        store.saveCustomMembers(list);
        return json(res, 200, { member: m });
      }
      if (method === 'DELETE' && parts[1]) {
        store.saveCustomMembers(store.getCustomMembers().filter((m) => m.id !== parts[1]));
        return json(res, 200, { ok: true });
      }
    }
    if (parts[0] === 'persona' && method === 'POST') {
      if (!provider.live) return json(res, 409, { error: 'Ohne eingerichtetes Modell kann kein Profil entworfen werden. Füllen Sie die Felder selbst aus.' });
      if (!providerInfo().acknowledged) return json(res, 409, { error: 'Bitte zuerst bestätigen, an welchen Anbieter Eingaben gehen.' });
      const name = String(body?.name || '').trim();
      if (!name) return json(res, 400, { error: 'Bitte einen Namen angeben.' });
      const r = await modelOnce('persona', personaPrompt(name, String(body?.hint || '')));
      return json(res, 200, { member: normalizeMember({ ...r.data, name: r.data.name || name }, LIBRARY.length + store.getCustomMembers().length), costUsd: r.costUsd });
    }
    if (parts[0] === 'cast' && method === 'POST') {
      if (!provider.live) return json(res, 409, { error: 'Ohne eingerichtetes Modell gibt es keinen Besetzungsvorschlag. Wählen Sie die Mitglieder selbst.' });
      return json(res, 200, await core.castProposal(body || {}));
    }
    if (parts[0] === 'councils') {
      if (method === 'GET') return json(res, 200, { councils: store.getCouncils() });
      if (method === 'POST') {
        const list = store.getCouncils();
        const name = String(body?.name || 'Mein Beirat').slice(0, 60);
        const members = resolveMembers(body?.members);
        if (!members.length) return json(res, 400, { error: 'Ein Beirat braucht mindestens ein Mitglied.' });
        const c = { id: `beirat-${Date.now().toString(36)}`, name, members };
        list.push(c);
        store.saveCouncils(list);
        return json(res, 200, { council: c });
      }
      if (method === 'DELETE' && parts[1]) {
        store.saveCouncils(store.getCouncils().filter((c) => c.id !== parts[1]));
        return json(res, 200, { ok: true });
      }
    }
    if (parts[0] === 'sessions') {
      if (!parts[1]) {
        if (method === 'GET') {
          return json(res, 200, { sessions: store.listSessions().map(summary), examples: examples.map(summary) });
        }
        if (method === 'POST') {
          const s = core.startSession({ question: body?.question, members: body?.members, limits: body?.limits, redact: body?.redact });
          return json(res, 201, { session: publicSession(s) });
        }
      }
      const id = parts[1];
      const ex = examples.find((e) => e.id === id);
      const s = ex || store.getSession(id);
      if (!s) return json(res, 404, { error: 'Diese Sitzung gibt es nicht (mehr).' });
      if (parts[2] === 'stream' && method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
        res.write(`data: ${JSON.stringify(publicSession(s))}\n\n`);
        if (ex) return; // Beispiel ändert sich nicht
        if (!listeners.has(id)) listeners.set(id, new Set());
        listeners.get(id).add(res);
        const ping = setInterval(() => res.write(': ping\n\n'), 25000);
        req.on('close', () => { clearInterval(ping); listeners.get(id)?.delete(res); });
        return;
      }
      if (!parts[2] && method === 'GET') return json(res, 200, { session: publicSession(s) });
      if (parts[2] === 'export' && method === 'GET') {
        const file = `${(s.title || 'Beschluss').replace(/[^\p{L}\p{N} _-]+/gu, '').trim().slice(0, 60) || 'Beschluss'}.md`;
        res.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(file)}`, 'Cache-Control': 'no-store' });
        return res.end(decisionDocument(s, { transcript: url.searchParams.get('transcript') === '1', baseUrl: `http://${req.headers.host}` }));
      }
      if (parts[2] === 'preview' && method === 'GET') {
        // Das Dossier, das jeder weitere Aufruf dieser Sitzung enthält, so wie es den Rechner verlässt.
        const r = makeRedactor(s.redact);
        const p = s.frame ? { system: '', user: renderDossier(s) } : framePrompt(s);
        return json(res, 200, { system: r.apply(p.system), user: r.apply(p.user), redact: s.redact || [], destination: provider.destination || provider.label, live: provider.live });
      }
      if (ex) return json(res, 409, { error: 'Die Beispielsitzung ist nur zum Ansehen. Starten Sie eine eigene Beratung.' });
      if (!parts[2] && method === 'DELETE') return json(res, 200, core.deleteSession(id));
      if (parts[2] === 'input' && method === 'POST') return json(res, 200, { event: core.addInput(id, body) });
      if (parts[2] === 'command' && method === 'POST') return json(res, 200, core.command(id, body));
      if (parts[2] === 'journal' && method === 'POST') return json(res, 200, { journal: core.updateJournal(id, body) });
    }
    return json(res, 404, { error: 'Unbekannter Endpunkt.' });
  }

  // ------------------------------------------------------------- Statisches
  const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
  function serveStatic(req, res, url) {
    let file;
    if (url.pathname.startsWith('/fonts/')) {
      const name = path.basename(url.pathname);
      const pkg = ['cormorant-garamond', 'bricolage-grotesque', 'instrument-sans', 'jetbrains-mono'].find((p) => name.startsWith(`${p}-`)) || null;
      if (!pkg) return json(res, 404, { error: 'Nicht gefunden' });
      file = path.join(here, 'node_modules', '@fontsource', pkg, 'files', name);
    } else {
      const rel = url.pathname === '/' || !path.extname(url.pathname) ? '/index.html' : url.pathname;
      file = path.join(here, 'public', path.normalize(rel).replace(/^(\.\.[/\\])+/, ''));
      if (!file.startsWith(path.join(here, 'public'))) return json(res, 403, { error: 'Verboten' });
    }
    fs.readFile(file, (err, data) => {
      if (err) return json(res, 404, { error: 'Nicht gefunden' });
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': url.pathname.startsWith('/fonts/') || url.pathname.startsWith('/portraits/') ? 'max-age=31536000' : 'no-cache' });
      res.end(data);
    });
  }

  const token = (process.env.TAFEL_TOKEN || process.env.JEDI_TOKEN);
  // Schnittstellen für Programme: /api/v1 (REST) und /mcp (MCP). Immer nur mit API-Schlüssel.
  async function external(req, res, url) {
    if (url.pathname === '/api/v1/openapi.json' && req.method === 'GET') return json(res, 200, openApiSpec(`http://${req.headers.host}`));
    const origin = req.headers.origin;
    if (origin) {
      let oh = ''; try { oh = new URL(origin).host; } catch { /* ungültig */ }
      if (oh !== req.headers.host) return json(res, 403, { error: 'Fremde Herkunft abgelehnt.' });
    }
    const key = verifyRequest(store, req);
    if (!key) {
      res.setHeader('WWW-Authenticate', 'Bearer realm="tafelrunde"');
      return json(res, 401, { error: 'API-Schlüssel fehlt oder ist ungültig. Erzeugen Sie einen unter „Einstellungen → Schnittstellen“ und senden Sie ihn als „Authorization: Bearer tr_…“.' });
    }
    if (url.pathname === '/mcp') {
      if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return json(res, 405, { error: 'MCP erwartet POST.' }); }
      const msg = await readBody(req);
      const mcp = createMcp({ core, store, orch, baseUrl: `http://${req.headers.host}`, version: VERSION, scope: key.scope });
      const out = Array.isArray(msg) ? (await Promise.all(msg.map(mcp.handle))).filter(Boolean) : await mcp.handle(msg);
      if (!out || (Array.isArray(out) && !out.length)) { res.writeHead(202); return res.end(); }
      return json(res, 200, out);
    }
    return handleV1(req, res, url, url.pathname.split('/').filter(Boolean).slice(2), key);
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (req.headers.host) lastHost = req.headers.host;
    if (url.pathname === '/mcp' || url.pathname === '/api/v1' || url.pathname.startsWith('/api/v1/')) {
      try { return await external(req, res, url); } catch (err) {
        if (!err.statusCode) console.error(err);
        if (!res.headersSent) return json(res, err.statusCode || 500, { error: err.message || 'Interner Fehler', ...(err.extra || {}) });
        return;
      }
    }
    // Ohne Token nur vom eigenen Rechner: schützt auch, falls der Server
    // anders als über `npm start` an eine Netzwerkadresse gebunden wird.
    if (!token && !isLoopback(req.socket.remoteAddress)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Zugriff aus dem Netz nur mit TAFEL_TOKEN. Siehe Handbuch, Kapitel 2.');
    }
    if (token) {
      const cookieOk = (req.headers.cookie || '').split(';').some((c) => c.trim() === `jc_token=${token}`);
      if (url.searchParams.get('token') === token) {
        res.setHeader('Set-Cookie', `jc_token=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000`);
      } else if (!cookieOk) {
        res.writeHead(401, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Zugang nur mit Token: /?token=…');
      }
    }
    try {
      if (url.pathname.startsWith('/api/')) {
        if (req.method !== 'GET' && req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) {
          return json(res, 403, { error: 'Fremde Herkunft abgelehnt.' });
        }
        return await api(req, res, url);
      }
      return serveStatic(req, res, url);
    } catch (err) {
      console.error(err);
      if (!res.headersSent) json(res, err.statusCode || 500, { error: err.message || 'Interner Fehler', ...(err.extra || {}) });
    }
  });

  return { server, store, orch, provider };
}

function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

function json(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > 1e6) { const e = new Error('Anfrage zu groß'); e.statusCode = 413; reject(e); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { const e = new Error('Ungültiges JSON'); e.statusCode = 400; reject(e); }
    });
    req.on('error', reject);
  });
}

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);
export function isLoopback(addr) {
  const a = String(addr || '').replace(/^::ffff:/, '');
  return a === '::1' || a === 'localhost' || /^127\./.test(a);
}

/** Startfehler, wenn der Server im Netz erreichbar wäre, aber kein Token gesetzt ist. */
export function checkExposure(env = process.env) {
  const host = env.HOST || '127.0.0.1';
  if (LOOPBACK_HOSTS.has(host) || /^127\./.test(host)) return null;
  if (env.TAFEL_TOKEN || env.JEDI_TOKEN) return null;
  return `HOST=${host} macht die Tafelrunde im Netz erreichbar. Bitte zusätzlich TAFEL_TOKEN setzen, z. B.\n  HOST=${host} TAFEL_TOKEN=ein-langes-geheimnis npm start`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const exposure = checkExposure();
  if (exposure) {
    console.error(`Abbruch: ${exposure}`);
    process.exit(1);
  }
  const { server, provider } = createApp();
  const port = Number(process.env.PORT) || 4747;
  const host = process.env.HOST || '127.0.0.1';
  server.listen(port, host, () => {
    console.log(`Tafelrunde läuft auf http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
    console.log(`Modellanbieter: ${provider.label}${provider.model ? ` (${provider.model})` : ''}`);
    if (!provider.live) console.log('Kein Modell eingerichtet – nur die Beispielsitzung ist verfügbar. Siehe README.');
  });
}
