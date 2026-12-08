// Schnittstellen, zweite Runde: Besetzungsvorschlag, Wiedervorlagen, Webhooks, Leseschlüssel, Export, Beirat.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import { createApp } from '../../server.mjs';
import { tmpDir, provider } from '../helpers.mjs';

let app, base, full, readOnly, hookServer, hookUrl;
const received = [];
const Q = 'Soll ich die Stelle offenhalten oder einen KI-Agenten die Fälle vorbereiten lassen?';

before(async () => {
  app = createApp({ dataDir: tmpDir(), provider: provider({ decideAt: 1, minority: false }, { delayMs: 10 }) });
  await new Promise((r) => app.server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${app.server.address().port}`;
  hookServer = http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', () => { received.push({ headers: req.headers, body }); res.writeHead(204).end(); });
  });
  await new Promise((r) => hookServer.listen(0, '127.0.0.1', r));
  hookUrl = `http://127.0.0.1:${hookServer.address().port}/hook`;
});
after(() => { app?.server.close(); hookServer?.close(); });

const call = async (path, { method = 'GET', body, key, raw = false } = {}) => {
  const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  if (raw) return res;
  return { status: res.status, body: await res.json() };
};
let rpcId = 0;
const tool = async (key, name, args) => (await call('/mcp', { method: 'POST', key, body: { jsonrpc: '2.0', id: ++rpcId, method: 'tools/call', params: { name, arguments: args } } })).body.result;
const until = async (fn, ms = 4000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 50)); } return false; };

test('Schlüssel anlegen, Webhook anlegen', async () => {
  full = (await call('/api/settings/apikeys', { method: 'POST', body: { name: 'Voll' } })).body.key.key;
  const ro = (await call('/api/settings/apikeys', { method: 'POST', body: { name: 'Auswertung', scope: 'lesen' } })).body.key;
  assert.equal(ro.scope, 'lesen');
  readOnly = ro.key;
  await call('/api/ack', { method: 'POST', body: {} });
  assert.equal((await call('/api/settings/webhooks', { method: 'POST', body: { url: 'ftp://x' } })).status, 400);
  const h = await call('/api/settings/webhooks', { method: 'POST', body: { url: hookUrl, events: ['beschluss'] } });
  assert.equal(h.status, 201);
  assert.match(h.body.hook.secret, /^whsec_/);
  assert.ok(!JSON.stringify(h.body.hooks).includes(h.body.hook.secret), 'Liste zeigt das Geheimnis nicht');
  app.hookSecret = h.body.hook.secret;
  const t = await call(`/api/settings/webhooks/${h.body.hook.id}/test`, { method: 'POST', body: {} });
  assert.equal(t.body.result.ok, true);
  assert.equal(received.at(-1).headers['x-tafelrunde-event'], 'test');
});

test('Besetzungsvorschlag über MCP und REST', async () => {
  const r = await tool(full, 'besetzung_vorschlagen', { lage: Q });
  assert.ok(!r.isError, r.content[0].text);
  assert.deepEqual(r.structuredContent.seats.filter((x) => x.fromLibrary).map((x) => x.id), ['munger', 'vorsteherin']);
  assert.match(r.content[0].text, /mitglieder = \["munger","vorsteherin"\]/);
  const rest = await call('/api/v1/cast', { method: 'POST', key: full, body: { question: Q } });
  assert.equal(rest.status, 200);
  assert.equal(rest.body.seats.length, 3);
  assert.equal((await call('/api/v1/cast', { method: 'POST', key: full, body: { question: 'kurz' } })).status, 400);
});

test('Beratung: Webhook beim Beschluss, Wiedervorlage, Export, ähnliche Beschlüsse', async () => {
  const before = received.length;
  const st = await call('/api/v1/consultations', { method: 'POST', key: full, body: { question: Q, members: ['munger', 'vorsteherin'] } });
  const id = st.body.consultation.id;
  assert.ok(await until(async () => (await call(`/api/v1/consultations/${id}`, { key: full })).body.consultation.next.action === 'journal'), 'Beschluss');
  assert.ok(await until(() => received.length > before), 'Webhook kommt an');
  const hit = received.slice(before).find((x) => x.headers['x-tafelrunde-event'] === 'beschluss');
  assert.ok(hit);
  const sig = `sha256=${crypto.createHmac('sha256', app.hookSecret).update(hit.body).digest('hex')}`;
  assert.equal(hit.headers['x-tafelrunde-signature'], sig, 'Signatur stimmt');
  const payload = JSON.parse(hit.body);
  assert.equal(payload.consultation.id, id);
  assert.ok(payload.consultation.decision.recommendation);
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(received.slice(before).filter((x) => x.headers['x-tafelrunde-event'] === 'beschluss').length, 1, 'nur einmal');

  // Wiedervorlage fällig
  const today = new Date().toISOString().slice(0, 10);
  await call(`/api/v1/consultations/${id}/journal`, { method: 'POST', key: full, body: { decided: 'Pilot läuft', reviewAt: today } });
  const due = await tool(readOnly, 'wiedervorlagen_faellig', {});
  assert.ok(!due.isError);
  assert.equal(due.structuredContent.reviews.length, 1);
  assert.match(due.content[0].text, /Pilot läuft/);
  assert.equal((await call('/api/v1/reviews', { key: readOnly })).body.reviews[0].id, id);
  await tool(full, 'protokoll_festhalten', { id, ergebnis: 'Prüfzeit halbiert', urteil: 'richtig' });
  assert.equal((await call('/api/v1/reviews', { key: readOnly })).body.reviews.length, 0, 'mit Ergebnis nicht mehr fällig');

  // Export
  const md = await call(`/api/v1/consultations/${id}/export`, { key: readOnly, raw: true });
  assert.match(md.headers.get('content-type'), /text\/markdown/);
  const text = await md.text();
  assert.match(text, /## Beschluss/);
  assert.match(text, /Prüfzeit halbiert/);
  const ex = await tool(readOnly, 'beschluss_exportieren', { id, verlauf: true });
  assert.match(ex.content[0].text, /## Verlauf/);
  const ui = await call(`/api/sessions/${id}/export`, { raw: true });
  assert.match(ui.headers.get('content-disposition'), /attachment/);

  // Ähnliche Beschlüsse
  const sim = await tool(readOnly, 'aehnliche_beschluesse', { lage: 'Stelle offenhalten oder KI-Agent für die Fälle?' });
  assert.equal(sim.structuredContent.similar[0].id, id);
  const st2 = await call('/api/v1/consultations', { method: 'POST', key: full, body: { question: Q, members: ['munger', 'vorsteherin'] } });
  assert.equal(st2.body.similar[0].id, id);
  await call(`/api/v1/consultations/${st2.body.consultation.id}/command`, { method: 'POST', key: full, body: { cmd: 'pause' } });
});

test('Leseschlüssel: nichts starten, nichts ändern', async () => {
  const list = (await call('/mcp', { method: 'POST', key: readOnly, body: { jsonrpc: '2.0', id: 1, method: 'tools/list' } })).body.result.tools;
  assert.ok(list.every((t) => t.annotations.readOnlyHint));
  assert.ok(!list.some((t) => t.name === 'beratung_starten'));
  const r = await tool(readOnly, 'beratung_starten', { lage: Q, mitglieder: ['munger', 'curie'] });
  assert.equal(r.isError, true);
  assert.equal((await call('/api/v1/consultations', { method: 'POST', key: readOnly, body: { question: Q, members: ['munger', 'curie'] } })).status, 403);
  assert.equal((await call('/api/v1/consultations', { key: readOnly })).status, 200);
});

test('Beirat speichern über MCP, Start mit Beirat', async () => {
  const r = await tool(full, 'beirat_speichern', { name: 'Kanzleirat', mitglieder: ['munger', 'vorsteherin', 'seneca'] });
  assert.ok(!r.isError, r.content[0].text);
  const again = await tool(full, 'beirat_speichern', { name: 'kanzleirat', mitglieder: ['munger', 'seneca'] });
  assert.equal(again.structuredContent.council.id, r.structuredContent.council.id, 'gleicher Name überschreibt');
  const councils = (await call('/api/v1/councils', { key: readOnly })).body.councils;
  assert.equal(councils.filter((c) => c.name.toLowerCase() === 'kanzleirat').length, 1);
  assert.equal((await tool(full, 'beirat_speichern', { name: 'Leer', mitglieder: ['munger'] })).isError, true);
  const st = await tool(full, 'beratung_starten', { lage: Q, beirat: 'Kanzleirat' });
  assert.ok(!st.isError, st.content[0].text);
  assert.equal(st.structuredContent.consultation.members.length, 2);
});
