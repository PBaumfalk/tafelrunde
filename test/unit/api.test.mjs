// REST-API /api/v1 und MCP (/mcp und stdio-Brücke) mit simuliertem Anbieter.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createApp } from '../../server.mjs';
import { tmpDir, provider } from '../helpers.mjs';

let app, base, key;
const Q = 'Soll ich die Stelle offenhalten oder einen KI-Agenten die Fälle vorbereiten lassen?';

before(async () => {
  app = createApp({ dataDir: tmpDir(), provider: provider({ decideAt: 1, minority: false }, { delayMs: 20 }) });
  await new Promise((r) => app.server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${app.server.address().port}`;
});
after(() => app?.server.close());

const call = async (path, { method = 'GET', body, auth = true, raw = false } = {}) => {
  const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(auth && key ? { Authorization: `Bearer ${key}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  if (raw) return res;
  return { status: res.status, body: res.status === 202 ? null : await res.json() };
};
let rpcId = 0;
const rpc = async (method, params, note = false) => {
  const r = await call('/mcp', { method: 'POST', body: { jsonrpc: '2.0', method, params, ...(note ? {} : { id: ++rpcId }) } });
  return r;
};

test('ohne Schlüssel kein Zugang, Beschreibung ist öffentlich', async () => {
  assert.equal((await call('/api/v1', { auth: false })).status, 401);
  assert.equal((await call('/mcp', { method: 'POST', auth: false, body: { jsonrpc: '2.0', id: 1, method: 'ping' } })).status, 401);
  const spec = await call('/api/v1/openapi.json', { auth: false });
  assert.equal(spec.status, 200);
  assert.ok(spec.body.paths['/consultations']);
  const k = await call('/api/settings/apikeys', { method: 'POST', body: { name: 'Test' }, auth: false });
  assert.equal(k.status, 201);
  key = k.body.key.key;
  assert.match(key, /^tr_/);
  assert.equal((await call('/api/v1')).status, 200);
  const list = await call('/api/settings/apikeys', { auth: false });
  assert.ok(!JSON.stringify(list.body).includes(key), 'Schlüssel wird nie wieder ausgegeben');
});

test('REST: Figuren, Bestätigung, Beratung bis zum Beschluss, Protokoll', async () => {
  const figs = await call('/api/v1/figures?q=richterin&group=kanzlei');
  assert.ok(figs.body.figures.some((f) => f.id === 'richterin'));
  const noAck = await call('/api/v1/consultations', { method: 'POST', body: { question: Q, members: ['munger', 'curie'] } });
  assert.equal(noAck.status, 409);
  assert.equal(noAck.body.needsAck, true);
  await call('/api/ack', { method: 'POST', body: {}, auth: false });
  const bad = await call('/api/v1/consultations', { method: 'POST', body: { question: Q, members: ['munger'] } });
  assert.equal(bad.status, 400);
  const st = await call('/api/v1/consultations', { method: 'POST', body: { question: Q, members: ['munger', 'curie', 'vorsteherin'], maxCostUsd: 999 } });
  assert.equal(st.status, 201);
  const c = st.body.consultation;
  assert.ok(c.limits.maxCostUsd <= 20, 'Obergrenze greift');
  let seq = 0, v;
  for (let i = 0; i < 40; i++) {
    v = (await call(`/api/v1/consultations/${c.id}/wait?since=${seq}&timeout=5`)).body.consultation;
    seq = v.seq;
    if (v.status === 'beschlossen' && !v.running) break;
  }
  assert.equal(v.status, 'beschlossen');
  assert.ok(v.decision.recommendation);
  assert.equal(v.next.action, 'journal');
  const full = (await call(`/api/v1/consultations/${c.id}?transcript=1`)).body.consultation;
  assert.ok(full.events.some((e) => e.type === 'position'));
  assert.equal(full.members.length, 3);
  const j = await call(`/api/v1/consultations/${c.id}/journal`, { method: 'POST', body: { decided: 'Pilot gestartet', verdict: 'richtig' } });
  assert.equal(j.body.journal.decided, 'Pilot gestartet');
  const found = await call('/api/v1/consultations?q=pilot');
  assert.ok(found.body.consultations.some((x) => x.id === c.id));
  assert.equal((await call(`/api/v1/consultations/${c.id}/command`, { method: 'POST', body: { cmd: 'quatsch' } })).status, 400);
});

test('MCP über HTTP: initialisieren, Werkzeuge, Beratung', async () => {
  const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
  assert.equal(init.body.result.protocolVersion, '2025-06-18');
  assert.equal(init.body.result.serverInfo.name, 'tafelrunde');
  assert.equal((await rpc('notifications/initialized', {}, true)).status, 202);
  const tools = (await rpc('tools/list', {})).body.result.tools;
  assert.equal(tools.length, 15);
  for (const t of tools) assert.equal(t.inputSchema.type, 'object');
  const figs = (await rpc('tools/call', { name: 'figuren_suchen', arguments: { suche: 'seneca' } })).body.result;
  assert.ok(figs.structuredContent.figures.length > 0);
  const start = (await rpc('tools/call', { name: 'beratung_starten', arguments: { lage: Q, mitglieder: ['seneca', 'buffett'] } })).body.result;
  assert.ok(!start.isError, start.content[0].text);
  const id = start.structuredContent.consultation.id;
  let seq = 0, r;
  for (let i = 0; i < 40; i++) {
    r = (await rpc('tools/call', { name: 'beratung_abwarten', arguments: { id, seit: seq, sekunden: 5 } })).body.result;
    seq = r.structuredContent.consultation.seq;
    if (r.structuredContent.consultation.next.action === 'journal') break;
  }
  assert.match(r.content[0].text, /## Beschluss/);
  const err = (await rpc('tools/call', { name: 'beratung_lesen', arguments: { id: 'gibtsnicht' } })).body.result;
  assert.equal(err.isError, true);
  assert.equal((await rpc('tools/call', { name: 'nichtda', arguments: {} })).body.error.code, -32602);
  assert.equal((await rpc('gibtsnicht', {})).body.error.code, -32601);
});

test('MCP über stdio-Brücke', async () => {
  const bin = fileURLToPath(new URL('../../bin/tafelrunde-mcp.mjs', import.meta.url));
  const child = spawn(process.execPath, [bin], { env: { ...process.env, TAFEL_URL: base, TAFEL_API_KEY: key } });
  const lines = [];
  child.stdout.on('data', (d) => lines.push(...String(d).split('\n').filter(Boolean)));
  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } })}\n`);
  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' })}\n`);
  child.stdin.end();
  await new Promise((r) => child.on('exit', r));
  const msgs = lines.map((l) => JSON.parse(l));
  assert.equal(msgs.length, 2);
  assert.equal(msgs.find((m) => m.id === 2).result.tools.length, 15);
});

test('zurückgezogener Schlüssel gilt nicht mehr', async () => {
  const keys = (await call('/api/settings/apikeys', { auth: false })).body.keys;
  await call(`/api/settings/apikeys/${keys[0].id}`, { method: 'DELETE', auth: false });
  assert.equal((await call('/api/v1')).status, 401);
});
