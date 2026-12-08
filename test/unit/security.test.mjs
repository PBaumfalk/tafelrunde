// Zugriff aus dem Netz nur mit Token: Startprüfung und Prüfung je Anfrage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isLoopback, checkExposure } from '../../server.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('isLoopback erkennt nur den eigenen Rechner', () => {
  for (const a of ['127.0.0.1', '127.0.0.5', '::1', '::ffff:127.0.0.1', 'localhost']) assert.equal(isLoopback(a), true, a);
  for (const a of ['192.168.1.20', '::ffff:10.0.0.2', 'fe80::1', '', undefined]) assert.equal(isLoopback(a), false, String(a));
});

test('checkExposure: Netzadresse ohne Token ist ein Fehler', () => {
  assert.equal(checkExposure({}), null);
  assert.equal(checkExposure({ HOST: '127.0.0.1' }), null);
  assert.equal(checkExposure({ HOST: 'localhost' }), null);
  assert.equal(checkExposure({ HOST: '0.0.0.0', TAFEL_TOKEN: 'x' }), null);
  assert.equal(checkExposure({ HOST: '0.0.0.0', JEDI_TOKEN: 'x' }), null);
  assert.match(checkExposure({ HOST: '0.0.0.0' }), /TAFEL_TOKEN/);
  assert.match(checkExposure({ HOST: '192.168.1.5' }), /TAFEL_TOKEN/);
});

test('npm start mit HOST=0.0.0.0 ohne Token bricht ab', () => {
  const env = { ...process.env, HOST: '0.0.0.0', PORT: '0', TAFEL_PROVIDER: 'none' };
  delete env.TAFEL_TOKEN; delete env.JEDI_TOKEN;
  const r = spawnSync(process.execPath, [path.join(root, 'server.mjs')], { env, encoding: 'utf8', timeout: 10000 });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Abbruch: .*TAFEL_TOKEN/);
});
