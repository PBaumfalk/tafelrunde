// ChatGPT (Codex) und Gemini mit nachgebauten Programmen; Anbieterwahl über die Einstellungen.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { codexProvider, geminiProvider, codexArgs, validate } from '../../lib/cli-providers.mjs';
import { scriptedProvider } from '../../lib/providers.mjs';
import { createApp } from '../../server.mjs';
import { tmpDir, provider } from '../helpers.mjs';

const SCHEMA = { type: 'object', properties: { stance: { type: 'string' }, confidence: { type: 'string', enum: ['niedrig', 'mittel', 'hoch'] }, items: { type: 'array', items: { type: 'string' } } }, required: ['stance', 'confidence', 'items'], additionalProperties: false };
let dir;

const script = (name, body) => {
  const p = path.join(dir, name);
  fs.writeFileSync(p, `#!${process.execPath}\n${body}`);
  fs.chmodSync(p, 0o755);
  return p;
};

before(() => { dir = tmpDir(); });

test('Schemaprüfung', () => {
  assert.equal(validate(SCHEMA, { stance: 'a', confidence: 'hoch', items: [] }), null);
  assert.match(validate(SCHEMA, { stance: 'a', confidence: 'sehr', items: [] }), /confidence/);
  assert.match(validate(SCHEMA, { stance: 'a', confidence: 'hoch' }), /items fehlt/);
  assert.match(validate(SCHEMA, { stance: 1, confidence: 'hoch', items: [] }), /kein Text/);
});

test('Codex: Aufruf ohne Werkzeuge, Antwort aus Datei, Token aus JSONL', async () => {
  const args = codexArgs({ model: 'gpt-x', effort: 'medium', sysFile: '/s', schemaFile: '/c', outFile: '/o' });
  for (const a of ['--ephemeral', 'read-only', 'project_doc_max_bytes=0', 'shell_tool', '--output-schema', '-']) assert.ok(args.includes(a), a);
  const bin = script('codex', `
const fs = require('fs'); const a = process.argv.slice(2);
const out = a[a.indexOf('-o') + 1]; const sys = fs.readFileSync(JSON.parse(a.find((x) => x.startsWith('model_instructions_file=')).split('=')[1]), 'utf8');
let input = ''; process.stdin.on('data', (d) => input += d).on('end', () => {
  fs.writeFileSync(out, JSON.stringify({ stance: sys.slice(0, 5) + '|' + input.slice(0, 5), confidence: 'mittel', items: [] }));
  console.log(JSON.stringify({ type: 'thread.started' }));
  console.log(JSON.stringify({ type: 'turn.completed', usage: { input_tokens: 6000, cached_input_tokens: 5000, output_tokens: 100, reasoning_output_tokens: 50 } }));
});`);
  const r = await codexProvider({ bin, workDir: dir, model: 'gpt-x' }).complete({ system: 'SYSTE', user: 'NUTZE', schema: SCHEMA });
  assert.equal(r.data.stance, 'SYSTE|NUTZE');
  assert.deepEqual(r.usage, { input: 6000, output: 150 });
  assert.ok(r.costUsd > 0 && r.estimated);
  assert.equal(fs.readdirSync(dir).filter((f) => f.startsWith('call-')).length, 0, 'Arbeitsdateien aufgeräumt');
});

test('Codex: Anmeldung fehlt, Modell nicht erlaubt', async () => {
  const noAuth = script('codex-noauth', `console.error('Error: Not logged in. Run codex login'); process.exit(1);`);
  await assert.rejects(codexProvider({ bin: noAuth, workDir: dir }).complete({ system: 's', user: 'u', schema: SCHEMA }), (e) => e.auth && !e.retryable);
  const badModel = script('codex-model', `console.error("ERROR: The 'gpt-x' model is not supported when using Codex with a ChatGPT account."); process.exit(1);`);
  await assert.rejects(codexProvider({ bin: badModel, workDir: dir, model: 'gpt-x' }).complete({ system: 's', user: 'u', schema: SCHEMA }), /nicht verfügbar/);
});

test('Gemini: Schema in der Anweisung, Formfehler wird einmal nachgefragt', async () => {
  const count = path.join(dir, 'gemini-count');
  const bin = script('gemini', `
const fs = require('fs'); const n = (fs.existsSync(${JSON.stringify(count)}) ? +fs.readFileSync(${JSON.stringify(count)}, 'utf8') : 0) + 1;
fs.writeFileSync(${JSON.stringify(count)}, String(n));
const sys = fs.readFileSync(process.env.GEMINI_SYSTEM_MD, 'utf8');
if (!sys.includes('"enum":["niedrig","mittel","hoch"]')) { console.log(JSON.stringify({ response: 'kein schema' })); process.exit(0); }
const response = n === 1 ? '{"stance":"x","confidence":"sehr","items":[]}' : '\`\`\`json\\n{"stance":"zweiter Versuch","confidence":"hoch","items":["a"]}\\n\`\`\`';
console.log(JSON.stringify({ session_id: 's', response, stats: { models: { m: { tokens: { prompt: 900, candidates: 40, thoughts: 10 } } } } }));`);
  const r = await geminiProvider({ bin, workDir: dir }).complete({ system: 'Sys', user: 'Lage', schema: SCHEMA });
  assert.equal(r.data.stance, 'zweiter Versuch');
  assert.equal(fs.readFileSync(count, 'utf8'), '2');
  assert.deepEqual(r.usage, { input: 1800, output: 100 });
  const noAuth = script('gemini-noauth', `console.error(JSON.stringify({ error: { message: 'Please set an Auth method', code: 41 } })); process.exit(41);`);
  await assert.rejects(geminiProvider({ bin: noAuth, workDir: dir }).complete({ system: 's', user: 'u', schema: SCHEMA }), (e) => e.auth);
});

test('Anbieter in den Einstellungen wählen', async () => {
  const dataDir = tmpDir();
  const fake = (id, ok = true) => Object.assign(scriptedProvider(async (tag) => {
    if (!ok) throw Object.assign(new Error('Codex ist nicht angemeldet.'), { auth: true, retryable: false });
    return tag === 'probe' ? { ok: `Bereit (${id})` } : {};
  }), { id, label: id, destination: `Ziel ${id}`, subscription: 'Abo' });
  let loggedIn = false;
  const app = createApp({ dataDir, provider: provider({}), providerFactory: (id, model) => Object.assign(fake(id, id !== 'gemini-cli' || loggedIn), { model }),
    providerStatus: { codex: async () => ({ installed: true, loggedIn: true, account: 'ChatGPT-Konto', models: [{ id: 'gpt-6.2-astra', name: 'GPT-6.2-Astra' }] }), gemini: async () => ({ installed: true, loggedIn, models: [] }) } });
  await new Promise((r) => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}/api/`;
  const call = async (p, body) => { const res = await fetch(base + p, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}); return { status: res.status, body: await res.json() }; };
  try {
    const st0 = (await call('status')).body.provider;
    assert.equal(st0.chosen, false);
    const opts = (await call('providers')).body.options;
    assert.deepEqual(opts.map((o) => o.id), ['claude-cli', 'anthropic', 'codex-cli', 'gemini-cli']);
    assert.ok(opts.every((o) => o.privacy));
    assert.equal(opts.find((o) => o.id === 'codex-cli').models[0].id, 'gpt-6.2-astra');
    const bad = await call('providers/select', { id: 'gemini-cli' });
    assert.equal(bad.status, 409);
    assert.equal(bad.body.needsLogin, true);
    assert.equal((await call('providers/select', { id: 'quatsch' })).status, 400);
    const ok = await call('providers/select', { id: 'codex-cli', model: 'gpt-6.2-astra' });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    assert.equal(ok.body.probe.text, 'Bereit (codex-cli)');
    assert.equal(ok.body.provider.id, 'codex-cli');
    assert.equal(ok.body.provider.model, 'gpt-6.2-astra');
    assert.equal(ok.body.provider.acknowledged, false, 'neuer Empfänger braucht neue Bestätigung');
    assert.equal(JSON.parse(fs.readFileSync(path.join(dataDir, 'settings.json'), 'utf8')).provider.id, 'codex-cli');
    await call('ack', {});
    loggedIn = true;
    assert.equal((await call('providers/select', { id: 'gemini-cli' })).status, 200);
    await call('ack', {});
    await call('providers/select', { id: 'codex-cli', model: 'gpt-6.2-astra' });
    assert.equal((await call('status')).body.provider.acknowledged, true, 'früher bestätigte Empfänger bleiben bestätigt');
    const est = (await call('estimate?members=3')).body.estimate;
    assert.equal(est.subscription, true);
    assert.equal(est.billedVia, 'Abo');
  } finally { app.server.close(); }
});
