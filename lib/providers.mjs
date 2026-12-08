// Modellanbindung. Alle Anbieter liefern dieselbe Form:
//   complete({ tag, system, user, schema, effort, maxTokens, signal })
//     -> { data, usage: { input, output }, costUsd, model }
// Schlüssel bleiben serverseitig; der Browser sieht nur Anbietername und Modell.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { codexProvider, geminiProvider, CODEX_DEFAULT_MODEL, GEMINI_DEFAULT_MODEL } from './cli-providers.mjs';

export const DEFAULT_MODEL = 'claude-opus-5-5';

// Listenpreise in USD je Million Token (Stand Nov. 2026).
export const PRICES = {
  'claude-opus-5-5': { in: 4, out: 20, cacheRead: 0.2, cacheWrite: 5 },
  'claude-sonnet-5-5': { in: 2, out: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  'claude-fable-5-2': { in: 8, out: 40, cacheRead: 0.2, cacheWrite: 10 }
};

export class ProviderError extends Error {
  constructor(message, { retryable = true, aborted = false } = {}) {
    super(message);
    this.retryable = retryable;
    this.aborted = aborted;
  }
}

function priceFor(model, usage) {
  const p = PRICES[model] || PRICES[DEFAULT_MODEL];
  return ((usage.input_tokens || 0) * p.in
    + (usage.output_tokens || 0) * p.out
    + (usage.cache_read_input_tokens || 0) * p.cacheRead
    + (usage.cache_creation_input_tokens || 0) * p.cacheWrite) / 1e6;
}

function parseJsonLoose(text) {
  try { return JSON.parse(text); } catch { /* weiter */ }
  const m = text.match(/\{[\s\S]*\}/);
  if (m) { try { return JSON.parse(m[0]); } catch { /* weiter */ } }
  return null;
}

// ---------------------------------------------------------------- Anthropic API
export function anthropicProvider({ model = DEFAULT_MODEL } = {}) {
  const client = new Anthropic({ maxRetries: 2 });
  let fallbacksSupported = true;

  return {
    id: 'anthropic',
    label: 'Anthropic API',
    model,
    destination: `Anthropic, PBC (api.anthropic.com), Modell ${model}`,
    live: true,
    async complete({ system, user, schema, effort = 'medium', maxTokens = 16000, signal }) {
      const params = {
        model,
        max_tokens: maxTokens,
        system,
        messages: [{ role: 'user', content: user }],
        output_config: { effort, format: { type: 'json_schema', schema } }
      };
      let msg;
      try {
        if (fallbacksSupported) {
          msg = await client.beta.messages.stream(
            { ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' },
            { signal }
          ).finalMessage();
        } else {
          msg = await client.messages.stream(params, { signal }).finalMessage();
        }
      } catch (err) {
        if (err instanceof Anthropic.APIUserAbortError || signal?.aborted) {
          throw new ProviderError('Modellaufruf abgebrochen.', { aborted: true });
        }
        if (err instanceof Anthropic.BadRequestError && fallbacksSupported && /fallback/i.test(err.message)) {
          fallbacksSupported = false;
          return this.complete({ system, user, schema, effort, maxTokens, signal });
        }
        if (err instanceof Anthropic.AuthenticationError) {
          throw new ProviderError('Anthropic hat den API-Schlüssel abgelehnt. Bitte ANTHROPIC_API_KEY in .env prüfen.', { retryable: false });
        }
        if (err instanceof Anthropic.RateLimitError) {
          throw new ProviderError('Anthropic meldet ein Ratenlimit. In einer Minute erneut fortsetzen.');
        }
        if (err instanceof Anthropic.APIConnectionError) {
          throw new ProviderError('Keine Verbindung zu Anthropic. Netzwerk prüfen und fortsetzen.');
        }
        if (err instanceof Anthropic.APIError) {
          throw new ProviderError(`Anthropic-Fehler ${err.status ?? ''}: ${err.message}`);
        }
        throw new ProviderError(`Unerwarteter Fehler beim Modellaufruf: ${err.message}`);
      }
      if (msg.stop_reason === 'refusal') {
        throw new ProviderError('Das Modell hat diesen Schritt abgelehnt. Formulierung prüfen und fortsetzen.', { retryable: false });
      }
      if (msg.stop_reason === 'max_tokens') {
        throw new ProviderError('Die Antwort wurde abgeschnitten (Tokenlimit). Fortsetzen wiederholt den Schritt.');
      }
      const text = msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
      const data = parseJsonLoose(text);
      if (!data) throw new ProviderError('Die Modellantwort war kein gültiges JSON. Fortsetzen wiederholt den Schritt.');
      return {
        data,
        usage: { input: msg.usage.input_tokens, output: msg.usage.output_tokens },
        costUsd: priceFor(model, msg.usage),
        model: msg.model
      };
    }
  };
}

// ---------------------------------------------------------- Claude Code (lokal)
// Nutzt das lokal angemeldete Claude Code im Druckmodus. Die Eingaben gehen
// ebenfalls an Anthropic, abgerechnet über das Claude-Konto des Nutzers.
export function claudeCliProvider({ model = DEFAULT_MODEL, bin = 'claude', workDir } = {}) {
  if (workDir) fs.mkdirSync(workDir, { recursive: true });
  return {
    id: 'claude-cli',
    label: 'Claude Code (lokal angemeldet)',
    model,
    subscription: 'Ihr Claude-Konto',
    destination: `Anthropic, PBC – über Ihr lokal angemeldetes Claude Code, Modell ${model}`,
    live: true,
    complete({ system, user, schema, effort = 'medium', signal }) {
      return new Promise((resolve, reject) => {
        const args = [
          '-p', '--model', model, '--output-format', 'json', '--no-session-persistence',
          '--tools', '', '--strict-mcp-config', '--setting-sources', '', '--disable-slash-commands',
          '--effort', effort, '--system-prompt', system, '--json-schema', JSON.stringify(schema)
        ];
        const child = spawn(bin, args, { cwd: workDir || process.cwd(), env: process.env, stdio: ['pipe', 'pipe', 'pipe'] });
        let out = '';
        let err = '';
        const onAbort = () => { child.kill('SIGTERM'); };
        signal?.addEventListener('abort', onAbort, { once: true });
        child.stdout.on('data', (d) => { out += d; });
        child.stderr.on('data', (d) => { err += d; });
        child.on('error', (e) => reject(new ProviderError(`Claude Code konnte nicht gestartet werden: ${e.message}`, { retryable: false })));
        child.on('close', (code) => {
          signal?.removeEventListener('abort', onAbort);
          if (signal?.aborted) return reject(new ProviderError('Modellaufruf abgebrochen.', { aborted: true }));
          let res;
          try { res = JSON.parse(out); } catch {
            return reject(new ProviderError(`Claude Code lieferte keine lesbare Antwort (Code ${code}). ${err.slice(0, 300)}`));
          }
          if (res.is_error) {
            return reject(new ProviderError(`Claude Code meldet einen Fehler: ${String(res.result || res.subtype).slice(0, 300)}`));
          }
          const data = res.structured_output || parseJsonLoose(String(res.result || ''));
          if (!data) return reject(new ProviderError('Die Modellantwort war kein gültiges JSON. Fortsetzen wiederholt den Schritt.'));
          resolve({
            data,
            usage: { input: (res.usage?.input_tokens || 0) + (res.usage?.cache_read_input_tokens || 0) + (res.usage?.cache_creation_input_tokens || 0), output: res.usage?.output_tokens || 0 },
            costUsd: Number(res.total_cost_usd) || 0,
            model
          });
        });
        child.stdin.end(user);
      });
    }
  };
}

// ------------------------------------------------------------- Kein Modell
export function noneProvider() {
  return {
    id: 'none',
    label: 'Kein Modell eingerichtet',
    model: null,
    destination: null,
    live: false,
    async complete() {
      throw new ProviderError('Es ist kein Modell eingerichtet. Siehe „Einrichtung“.', { retryable: false });
    }
  };
}

// ------------------------------------------------------------- Testanbieter
// Deterministisch, für automatisierte Tests. script(tag, ctx) liefert data.
export function scriptedProvider(script, { delayMs = 0 } = {}) {
  return {
    id: 'scripted',
    label: 'Testanbieter (simuliert)',
    model: 'scripted',
    destination: 'Nirgendwohin – lokaler Testanbieter',
    live: true,
    calls: [],
    async complete(req) {
      this.calls.push(req.tag);
      if (delayMs) {
        await new Promise((r, j) => {
          const t = setTimeout(r, delayMs);
          req.signal?.addEventListener('abort', () => { clearTimeout(t); j(new ProviderError('Modellaufruf abgebrochen.', { aborted: true })); }, { once: true });
        });
      }
      if (req.signal?.aborted) throw new ProviderError('Modellaufruf abgebrochen.', { aborted: true });
      const data = await script(req.tag, req);
      return { data, usage: { input: 1000, output: 200 }, costUsd: 0.01, model: 'scripted' };
    }
  };
}

function hasBinary(bin) {
  const dirs = (process.env.PATH || '').split(path.delimiter);
  return dirs.some((d) => { try { fs.accessSync(path.join(d, bin), fs.constants.X_OK); return true; } catch { return false; } });
}

export const PROVIDER_IDS = ['claude-cli', 'anthropic', 'codex-cli', 'gemini-cli'];
export const DEFAULT_MODELS = { 'claude-cli': DEFAULT_MODEL, anthropic: DEFAULT_MODEL, 'codex-cli': CODEX_DEFAULT_MODEL, 'gemini-cli': GEMINI_DEFAULT_MODEL };

// Baut einen Anbieter nach id (Auswahl in den Einstellungen).
export function makeProvider(id, model, { dataDir }) {
  const m = model || DEFAULT_MODELS[id];
  const work = (name) => path.join(dataDir, name);
  if (id === 'anthropic') return anthropicProvider({ model: m });
  if (id === 'claude-cli') return claudeCliProvider({ model: m, bin: (process.env.TAFEL_CLAUDE_BIN || process.env.JEDI_CLAUDE_BIN) || 'claude', workDir: work('.cli-work') });
  if (id === 'codex-cli') return codexProvider({ model: m, workDir: work('.codex-work') });
  if (id === 'gemini-cli') return geminiProvider({ model: m, workDir: work('.gemini-work') });
  return noneProvider();
}

// Hülle, hinter der der Anbieter zur Laufzeit gewechselt werden kann. Alle Teile der App halten
// diese Hülle; Eigenschaften werden bei jedem Zugriff vom aktuellen Anbieter gelesen.
export function switchableProvider(initial) {
  let cur = initial;
  const p = {
    get id() { return cur.id; }, get label() { return cur.label; }, get model() { return cur.model; },
    get destination() { return cur.destination; }, get live() { return cur.live; }, get subscription() { return cur.subscription || ''; },
    get calls() { return cur.calls; },
    complete(req) { return cur.complete(req); },
    get current() { return cur; },
    set(next) { cur = next; }
  };
  return p;
}

// Auswahl: gespeicherte Wahl aus den Einstellungen, sonst TAFEL_PROVIDER (früher JEDI_PROVIDER)
// = anthropic|claude-cli|codex-cli|gemini-cli|none|auto (Standard auto)
export function resolveProvider({ dataDir, choice }) {
  if (choice?.id && PROVIDER_IDS.includes(choice.id)) return makeProvider(choice.id, choice.model, { dataDir });
  const want = ((process.env.TAFEL_PROVIDER || process.env.JEDI_PROVIDER) || 'auto').toLowerCase();
  const model = (process.env.TAFEL_MODEL || process.env.JEDI_MODEL) || DEFAULT_MODEL;
  if (want === 'codex-cli' || want === 'gemini-cli') return makeProvider(want, process.env.TAFEL_MODEL, { dataDir });
  const hasKey = Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
  const cliBin = (process.env.TAFEL_CLAUDE_BIN || process.env.JEDI_CLAUDE_BIN) || 'claude';
  const cliWork = path.join(dataDir, '.cli-work');
  if (want === 'anthropic') return anthropicProvider({ model });
  if (want === 'claude-cli') return claudeCliProvider({ model, bin: cliBin, workDir: cliWork });
  if (want === 'none') return noneProvider();
  if (hasKey) return anthropicProvider({ model });
  if (hasBinary(cliBin)) return claudeCliProvider({ model, bin: cliBin, workDir: cliWork });
  return noneProvider();
}
