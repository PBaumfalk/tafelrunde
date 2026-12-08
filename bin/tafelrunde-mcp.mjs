#!/usr/bin/env node
// stdio-Brücke zum MCP-Server der laufenden Tafelrunde (für Claude Desktop und andere stdio-Clients).
// Umgebung: TAFEL_URL (Standard http://127.0.0.1:4747), TAFEL_API_KEY (tr_…, aus „Einstellungen → Schnittstellen“).
// Jede Zeile auf stdin ist eine JSON-RPC-Nachricht; Antworten gehen zeilenweise auf stdout. Meldungen auf stderr.
import readline from 'node:readline';

const base = (process.env.TAFEL_URL || 'http://127.0.0.1:4747').replace(/\/+$/, '');
const key = process.env.TAFEL_API_KEY || '';
if (!key) process.stderr.write('tafelrunde-mcp: TAFEL_API_KEY fehlt. Schlüssel unter „Einstellungen → Schnittstellen“ erzeugen.\n');

const out = (obj) => process.stdout.write(`${JSON.stringify(obj)}\n`);
let pending = 0;
let closing = false;

async function forward(line) {
  let msg;
  try { msg = JSON.parse(line); } catch { return out({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Ungültiges JSON' } }); }
  const ids = (Array.isArray(msg) ? msg : [msg]).filter((m) => m && 'id' in m && 'method' in m).map((m) => m.id);
  try {
    const res = await fetch(`${base}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: `Bearer ${key}` },
      body: JSON.stringify(msg)
    });
    if (res.status === 202) return;
    const text = await res.text();
    if (!res.ok) throw new Error(res.status === 401 ? 'API-Schlüssel ungültig oder fehlt (TAFEL_API_KEY).' : `HTTP ${res.status}: ${text.slice(0, 200)}`);
    if (text.trim()) out(JSON.parse(text));
  } catch (e) {
    const message = e.cause?.code === 'ECONNREFUSED' ? `Die Tafelrunde läuft nicht unter ${base}. Starten Sie sie mit „npm start“.` : e.message;
    for (const id of ids) out({ jsonrpc: '2.0', id, error: { code: -32000, message } });
  }
}

const rl = readline.createInterface({ input: process.stdin });
rl.on('line', (line) => {
  if (!line.trim()) return;
  pending += 1;
  forward(line).finally(() => { pending -= 1; if (closing && !pending) process.exit(0); });
});
rl.on('close', () => { closing = true; if (!pending) process.exit(0); });
