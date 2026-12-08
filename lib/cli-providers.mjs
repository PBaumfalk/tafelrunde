// Weitere lokal angemeldete Modelle: ChatGPT (über Codex) und Gemini (über die Gemini CLI).
// Beide laufen wie Claude Code als Unterprozess mit der Anmeldung des Nutzers; die Tafelrunde
// sieht weder Passwort noch Token. Kosten sind ein Richtwert (Claude-Opus-Listenpreis), abgerechnet
// wird über das jeweilige Abo.
import { spawn, execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

// Gemeinsame Hilfen ------------------------------------------------------------
export class CliError extends Error {
  constructor(message, { retryable = true, aborted = false, auth = false } = {}) {
    super(message);
    this.retryable = retryable;
    this.aborted = aborted;
    this.auth = auth;
  }
}

const REF_PRICE = { in: 4, out: 20 }; // Richtwert je Million Token (Claude Opus 5.5)
export const refCost = (input, output) => ((input || 0) * REF_PRICE.in + (output || 0) * REF_PRICE.out) / 1e6;

const isExec = (p) => { try { fs.accessSync(p, fs.constants.X_OK); return fs.statSync(p).isFile(); } catch { return false; } };
function onPath(bin) {
  for (const d of (process.env.PATH || '').split(path.delimiter)) { const p = path.join(d, bin); if (d && isExec(p)) return p; }
  return null;
}
// Node-Skripte (Gemini CLI) brauchen „node“ im PATH, auch wenn der Server ohne Shell-Profil startet.
const childEnv = (extra = {}) => ({ ...process.env, PATH: [path.dirname(process.execPath), process.env.PATH || ''].join(path.delimiter), NO_COLOR: '1', ...extra });

export function findCodex() {
  const cands = [process.env.TAFEL_CODEX_BIN, onPath('codex'),
    '/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex',
    '/Applications/Codex.app/Contents/Resources/codex-cli/bin/codex',
    path.join(os.homedir(), 'Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex'),
    '/opt/homebrew/bin/codex', '/usr/local/bin/codex'];
  return cands.find((p) => p && isExec(p)) || null;
}

export function findGemini() {
  // Feste Pfade vor PATH: fnm legt pro Shell kurzlebige Verzeichnisse an.
  const cands = [process.env.TAFEL_GEMINI_BIN, path.join(os.homedir(), '.local/share/fnm/aliases/default/bin/gemini'),
    '/opt/homebrew/bin/gemini', '/usr/local/bin/gemini', onPath('gemini'),
    '/opt/homebrew/bin/gemini', '/usr/local/bin/gemini', path.join(os.homedir(), '.npm-global/bin/gemini')];
  return cands.find((p) => p && isExec(p)) || null;
}

function run(bin, args, { input = '', signal, env, cwd, timeoutMs = 15 * 60000 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { cwd: cwd || os.tmpdir(), env: env || childEnv(), stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    const kill = () => child.kill('SIGTERM');
    const timer = setTimeout(kill, timeoutMs);
    signal?.addEventListener('abort', kill, { once: true });
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', (e) => { clearTimeout(timer); reject(new CliError(`${path.basename(bin)} konnte nicht gestartet werden: ${e.message}`, { retryable: false })); });
    child.on('close', (code) => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', kill);
      if (signal?.aborted) return reject(new CliError('Modellaufruf abgebrochen.', { aborted: true }));
      resolve({ code, out, err });
    });
    child.stdin.on('error', () => {});
    child.stdin.end(input);
  });
}

function parseJsonLoose(text) {
  const t = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try { return JSON.parse(t); } catch { /* weiter */ }
  const m = t.match(/\{[\s\S]*\}/);
  if (m) { try { return JSON.parse(m[0]); } catch { /* weiter */ } }
  return null;
}

// Kleine Schemaprüfung (type, properties, required, items, enum) – genug für die strengen Schemata der Tafelrunde.
export function validate(schema, value, at = 'Antwort') {
  const t = schema.type;
  if (t === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return `${at} ist kein Objekt`;
    for (const k of schema.required || []) if (!(k in value)) return `${at}.${k} fehlt`;
    for (const [k, sub] of Object.entries(schema.properties || {})) {
      if (k in value) { const e = validate(sub, value[k], `${at}.${k}`); if (e) return e; }
    }
    return null;
  }
  if (t === 'array') {
    if (!Array.isArray(value)) return `${at} ist keine Liste`;
    for (let i = 0; i < value.length; i++) { const e = schema.items && validate(schema.items, value[i], `${at}[${i}]`); if (e) return e; }
    return null;
  }
  if (t === 'string' && typeof value !== 'string') return `${at} ist kein Text`;
  if ((t === 'number' || t === 'integer') && typeof value !== 'number') return `${at} ist keine Zahl`;
  if (t === 'boolean' && typeof value !== 'boolean') return `${at} ist kein Wahrheitswert`;
  if (schema.enum && !schema.enum.includes(value)) return `${at} muss einer dieser Werte sein: ${schema.enum.join(', ')}`;
  return null;
}

function tmpFiles(workDir) {
  const dir = path.join(workDir || os.tmpdir(), `call-${crypto.randomBytes(6).toString('hex')}`);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  return { dir, file: (n) => path.join(dir, n), cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

// ChatGPT über Codex -------------------------------------------------------------
// Codex ist ein Programmier-Agent. Für die Tafelrunde werden seine Werkzeuge, Erweiterungen und
// Projektanweisungen abgeschaltet und seine Systemanweisung durch die der Tafelrunde ersetzt
// (spart rund zwei Drittel der Token je Aufruf). Sandbox: nur lesen, kein Verlauf.
export const CODEX_DEFAULT_MODEL = 'gpt-6.2-astra';
const CODEX_OFF = ['apps', 'browser_use', 'browser_use_external', 'computer_use', 'image_generation', 'plugins', 'shell_tool', 'unified_exec', 'skill_search', 'tool_suggest', 'view_image', 'hooks', 'goals', 'sleep_tool', 'in_app_browser'];
const CODEX_EFFORT = { low: 'low', medium: 'medium', high: 'high', xhigh: 'xhigh', max: 'high' };

export function codexArgs({ model, effort, sysFile, schemaFile, outFile, disable = CODEX_OFF }) {
  return ['exec', '--json', '--ephemeral', '--skip-git-repo-check', '-s', 'read-only', '-m', model,
    '-c', `model_reasoning_effort="${CODEX_EFFORT[effort] || 'medium'}"`,
    '-c', `model_instructions_file=${JSON.stringify(sysFile)}`,
    '-c', 'web_search="disabled"', '-c', 'mcp_servers={}', '-c', 'project_doc_max_bytes=0',
    ...disable.flatMap((f) => ['--disable', f]),
    '--output-schema', schemaFile, '-o', outFile, '-'];
}

export function codexProvider({ model = CODEX_DEFAULT_MODEL, bin = findCodex(), workDir } = {}) {
  if (workDir) fs.mkdirSync(workDir, { recursive: true });
  let disable = CODEX_OFF;
  return {
    id: 'codex-cli',
    label: 'ChatGPT (über Codex, lokal angemeldet)',
    model,
    destination: `OpenAI – über Ihr lokal angemeldetes ChatGPT-Konto (Codex), Modell ${model}`,
    live: Boolean(bin),
    subscription: 'Ihr ChatGPT-Abo',
    async complete({ system, user, schema, effort = 'medium', signal }) {
      if (!bin) throw new CliError('Codex (ChatGPT) ist auf diesem Rechner nicht zu finden.', { retryable: false });
      const f = tmpFiles(workDir);
      try {
        fs.writeFileSync(f.file('system.md'), system);
        fs.writeFileSync(f.file('schema.json'), JSON.stringify(schema));
        let r = await run(bin, codexArgs({ model, effort, sysFile: f.file('system.md'), schemaFile: f.file('schema.json'), outFile: f.file('out.json'), disable }), { input: user, signal, cwd: f.dir });
        // Ältere oder neuere Codex-Fassungen kennen einzelne Schalter nicht: einmal ohne sie versuchen.
        if (r.code !== 0 && /unknown feature|invalid feature|unrecognized/i.test(r.err + r.out) && disable.length) {
          disable = [];
          r = await run(bin, codexArgs({ model, effort, sysFile: f.file('system.md'), schemaFile: f.file('schema.json'), outFile: f.file('out.json'), disable }), { input: user, signal, cwd: f.dir });
        }
        const all = `${r.out}\n${r.err}`;
        if (/not logged in|login required|please log ?in|401 Unauthorized/i.test(all)) throw new CliError('Codex ist nicht angemeldet. In „Einstellungen → Modell“ auf „Bei ChatGPT anmelden“ klicken.', { retryable: false, auth: true });
        if (/model is not supported|model_not_found|does not exist/i.test(all)) throw new CliError(`Das Modell ${model} ist mit Ihrem ChatGPT-Konto nicht verfügbar. Bitte in den Einstellungen ein anderes wählen.`, { retryable: false });
        if (/usage limit|rate limit|too many requests/i.test(all)) throw new CliError('ChatGPT meldet, dass das Nutzungslimit Ihres Abos erreicht ist. Später fortsetzen.');
        let usage = { input: 0, output: 0 };
        for (const line of r.out.split('\n')) {
          if (!line.startsWith('{')) continue;
          try {
            const ev = JSON.parse(line);
            const u = ev.usage || ev.msg?.info?.total_token_usage || ev.info?.total_token_usage;
            if (u && (ev.type === 'turn.completed' || ev.msg?.type === 'token_count' || ev.type === 'token_count')) usage = { input: u.input_tokens || 0, output: (u.output_tokens || 0) + (u.reasoning_output_tokens || 0) };
            if (ev.type === 'error' || ev.type === 'turn.failed') {
              const m = ev.message || ev.error?.message || 'unbekannter Fehler';
              throw new CliError(`ChatGPT meldet einen Fehler: ${String(m).slice(0, 300)}`);
            }
          } catch (e) { if (e instanceof CliError) throw e; }
        }
        let text = '';
        try { text = fs.readFileSync(f.file('out.json'), 'utf8'); } catch { /* keine Datei */ }
        if (r.code !== 0 && !text) throw new CliError(`Codex hat den Aufruf mit Code ${r.code} beendet. ${(r.err || r.out).trim().split('\n').slice(-2).join(' ').slice(0, 300)}`);
        const data = parseJsonLoose(text);
        if (!data) throw new CliError('Die Antwort von ChatGPT war kein gültiges JSON. Fortsetzen wiederholt den Schritt.');
        const bad = validate(schema, data);
        if (bad) throw new CliError(`Die Antwort von ChatGPT passt nicht zur verlangten Form (${bad}). Fortsetzen wiederholt den Schritt.`);
        return { data, usage, costUsd: refCost(usage.input, usage.output), model, estimated: true };
      } finally { f.cleanup(); }
    }
  };
}

// Gemini über die Gemini CLI ------------------------------------------------------
// Die Gemini CLI kennt kein festes Antwortschema. Das Schema steht deshalb in der Anweisung,
// die Antwort wird geprüft und bei einem Formfehler einmal mit Hinweis wiederholt.
export const GEMINI_DEFAULT_MODEL = 'gemini-3.5-flash';

export function geminiProvider({ model = GEMINI_DEFAULT_MODEL, bin = findGemini(), workDir } = {}) {
  if (workDir) fs.mkdirSync(workDir, { recursive: true });
  return {
    id: 'gemini-cli',
    label: 'Gemini (über die Gemini CLI, lokal angemeldet)',
    model,
    destination: `Google – über Ihre lokal angemeldete Gemini CLI, Modell ${model}`,
    live: Boolean(bin),
    subscription: 'Ihr Google-Zugang',
    async complete({ system, user, schema, signal }) {
      if (!bin) throw new CliError('Die Gemini CLI ist auf diesem Rechner nicht zu finden.', { retryable: false });
      const f = tmpFiles(workDir);
      try {
        fs.writeFileSync(f.file('system.md'), `${system}\n\n# Antwortform\nAntworte ausschließlich mit einem einzigen JSON-Objekt, ohne Erklärung davor oder danach und ohne Markdown-Codeblock. Es muss genau diesem JSON-Schema entsprechen (alle Felder sind Pflicht, leere Werte als "" bzw. []):\n${JSON.stringify(schema)}`);
        const env = childEnv({ GEMINI_SYSTEM_MD: f.file('system.md') });
        let usage = { input: 0, output: 0 };
        let hint = '';
        for (let attempt = 0; attempt < 2; attempt++) {
          const r = await run(bin, ['-m', model, '-o', 'json', '--approval-mode', 'plan', '-e', 'none', '-p', hint || 'Antworte jetzt mit dem JSON-Objekt.'], { input: user, signal, env, cwd: f.dir });
          const res = parseJsonLoose(r.out) || parseJsonLoose(r.err.slice(r.err.indexOf('{')));
          const errMsg = res?.error?.message || (r.code !== 0 ? (r.err || r.out).trim().split('\n').slice(-2).join(' ') : '');
          if (r.code === 41 || res?.error?.code === 41 || /set an Auth method|GEMINI_API_KEY|not authenticated|login required/i.test(errMsg)) {
            throw new CliError('Die Gemini CLI ist nicht angemeldet. In „Einstellungen → Modell“ auf „Bei Google anmelden“ klicken.', { retryable: false, auth: true });
          }
          if (/quota|rate limit|429|RESOURCE_EXHAUSTED/i.test(errMsg)) throw new CliError('Google meldet, dass das Kontingent Ihres Gemini-Zugangs erschöpft ist. Später fortsetzen.');
          if (/not found|not supported|invalid model/i.test(errMsg) && /model/i.test(errMsg)) throw new CliError(`Das Modell ${model} ist mit Ihrem Gemini-Zugang nicht verfügbar. Bitte in den Einstellungen ein anderes wählen.`, { retryable: false });
          if (!res || res.error || typeof res.response !== 'string') throw new CliError(`Die Gemini CLI meldet einen Fehler: ${String(errMsg || 'keine lesbare Antwort').slice(0, 300)}`);
          for (const m of Object.values(res.stats?.models || {})) {
            usage.input += m.tokens?.prompt || m.tokens?.input || 0;
            usage.output += (m.tokens?.candidates || m.tokens?.output || 0) + (m.tokens?.thoughts || 0);
          }
          const data = parseJsonLoose(res.response);
          const bad = data ? validate(schema, data) : 'kein JSON-Objekt';
          if (!bad) return { data, usage, costUsd: refCost(usage.input, usage.output), model, estimated: true };
          hint = `Deine letzte Antwort war ungültig (${bad}). Antworte jetzt nur mit dem korrigierten JSON-Objekt nach dem Schema.`;
        }
        throw new CliError('Gemini hat zweimal nicht in der verlangten Form geantwortet. Fortsetzen wiederholt den Schritt.');
      } finally { f.cleanup(); }
    }
  };
}

// Zustand und Anmeldung ----------------------------------------------------------
const execText = (bin, args, timeout = 20000) => new Promise((resolve) => {
  execFile(bin, args, { timeout, env: childEnv(), maxBuffer: 8 * 1024 * 1024 }, (err, stdout, stderr) => resolve({ ok: !err, text: `${stdout || ''}${stderr || ''}` }));
});

const modelCache = new Map();
export async function codexStatus() {
  const bin = findCodex();
  if (!bin) return { installed: false, loggedIn: false, models: [] };
  const st = await execText(bin, ['login', 'status']);
  const loggedIn = st.ok && /logged in/i.test(st.text);
  let models = modelCache.get('codex');
  if (!models) {
    const r = await execText(bin, ['debug', 'models'], 30000);
    try {
      const j = JSON.parse(r.text.slice(r.text.indexOf('{')));
      models = j.models.filter((m) => m.visibility === 'list').sort((a, b) => (a.priority || 99) - (b.priority || 99)).map((m) => ({ id: m.slug, name: m.display_name || m.slug, note: m.description || '' }));
      modelCache.set('codex', models);
    } catch { models = [{ id: CODEX_DEFAULT_MODEL, name: CODEX_DEFAULT_MODEL, note: '' }]; }
  }
  return { installed: true, loggedIn, account: /chatgpt/i.test(st.text) ? 'ChatGPT-Konto' : /api key/i.test(st.text) ? 'API-Schlüssel' : '', bin, models };
}

export async function geminiStatus() {
  const bin = findGemini();
  if (!bin) return { installed: false, loggedIn: false, models: [] };
  let authType = process.env.GEMINI_API_KEY ? 'gemini-api-key' : '';
  try {
    const s = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.gemini', 'settings.json'), 'utf8'));
    authType = authType || s?.security?.auth?.selectedType || s?.selectedAuthType || '';
  } catch { /* noch keine Einstellungen */ }
  let models = modelCache.get('gemini');
  if (!models) {
    const r = await execText(bin, ['--list-models'], 30000);
    models = [...r.text.matchAll(/^([a-z0-9][\w.-]+) \(([^)]+)\)\s*$/gim)].map((m) => ({ id: m[1], name: m[2], note: '' })).filter((m) => m.id !== 'auto');
    if (models.length) modelCache.set('gemini', models);
    else models = [{ id: GEMINI_DEFAULT_MODEL, name: GEMINI_DEFAULT_MODEL, note: '' }];
  }
  const account = authType === 'oauth-personal' || authType === 'LOGIN_WITH_GOOGLE' ? 'Google-Konto' : /api/i.test(authType) ? 'API-Schlüssel' : /vertex/i.test(authType) ? 'Vertex AI' : authType;
  return { installed: true, loggedIn: Boolean(authType), account, personalGoogle: account === 'Google-Konto', bin, models };
}

// Anmeldung: Codex öffnet selbst den Browser. Die Gemini CLI meldet sich nur im eigenen Fenster an,
// deshalb öffnet die Tafelrunde dafür ein Terminal. Passwörter sieht die Tafelrunde in keinem Fall.
export function startLogin(id) {
  if (id === 'codex-cli') {
    const bin = findCodex();
    if (!bin) throw new CliError('Codex ist nicht installiert.', { retryable: false });
    const child = spawn(bin, ['login'], { env: childEnv(), stdio: 'ignore', detached: true });
    child.unref();
    setTimeout(() => { try { process.kill(child.pid, 0) && child.kill('SIGTERM'); } catch { /* beendet */ } }, 10 * 60000).unref();
    return { how: 'browser' };
  }
  if (id === 'gemini-cli' || id === 'claude-cli') {
    if (process.platform !== 'darwin') throw new CliError('Bitte im Terminal anmelden (siehe Handbuch).', { retryable: false });
    const bin = id === 'gemini-cli' ? findGemini() : (process.env.TAFEL_CLAUDE_BIN || onPath('claude') || path.join(os.homedir(), '.local/bin/claude'));
    if (!bin) throw new CliError('Das Programm ist nicht installiert.', { retryable: false });
    const cmd = `export PATH=${JSON.stringify(path.dirname(process.execPath))}:$PATH; cd ~; ${JSON.stringify(bin)}`;
    const script = `tell application "Terminal" to activate\ntell application "Terminal" to do script ${JSON.stringify(cmd)}`;
    const child = spawn('osascript', ['-e', script], { stdio: 'ignore', detached: true });
    child.unref();
    return { how: 'terminal' };
  }
  throw new CliError('Für diesen Anbieter gibt es keine Anmeldung über die Tafelrunde.', { retryable: false });
}
