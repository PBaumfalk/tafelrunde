import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRedactor, normalizeRedactions, parseNames } from '../../lib/redact.mjs';
import { estimateSession } from '../../lib/estimate.mjs';
import { searchSessions } from '../../lib/search.mjs';
import { createStore } from '../../lib/store.mjs';
import { Orchestrator, createSession } from '../../lib/orchestrator.mjs';
import { normalizeMember, byId } from '../../lib/personas.mjs';
import { tmpDir, provider, MEMBERS } from '../helpers.mjs';

test('Platzhalter: Namen raus, Antwort zurück, längere Namen zuerst', () => {
  const r = makeRedactor(parseNames('Anna Müller, Müller; Kanzlei Weber'));
  assert.deepEqual(r.map.map((x) => x.token), ['[Person A]', '[Person B]', '[Person C]']);
  const out = r.apply('Frau Anna Müller und Herr müller wechseln zur Kanzlei Weber. Müllerei bleibt.');
  assert.equal(out, 'Frau [Person A] und Herr [Person B] wechseln zur [Person C]. Müllerei bleibt.');
  assert.deepEqual(r.restore({ a: ['[Person A] geht', { b: '[Person C]' }], n: 3 }), { a: ['Anna Müller geht', { b: 'Kanzlei Weber' }], n: 3 });
  assert.equal(normalizeRedactions(['x', 'Ab', 'ab']).length, 1, 'zu kurz und doppelt fällt weg');
});

test('Modell sieht nur Platzhalter, Sitzung speichert Klarnamen', async () => {
  const store = createStore(tmpDir());
  const seen = [];
  const p = provider({ decideAt: 1, minority: false });
  const inner = p.complete.bind(p);
  p.complete = async (req) => { seen.push(`${req.system}\n${req.user}`); return inner(req); };
  const orch = new Orchestrator({ store, provider: p });
  const members = MEMBERS.map((id, i) => normalizeMember(byId(id), i));
  const s = createSession({ id: store.newId(), question: 'Soll ich Frau Kowalczyk als Partnerin aufnehmen? Kowalczyk bringt Mandate mit.', members, provider: p, redact: ['Kowalczyk'] });
  store.saveSession(s);
  await orch.run(s.id);
  assert.ok(seen.length >= 4);
  assert.ok(seen.every((t) => !/Kowalczyk/i.test(t)), 'Klarname darf nie beim Anbieter ankommen');
  assert.ok(seen.some((t) => t.includes('[Person A]')));
  const saved = store.getSession(s.id);
  assert.match(saved.question, /Kowalczyk/);
  assert.equal(saved.status, 'beschlossen');
});

test('Kostenobergrenze: harter Halt ohne Beschluss, wenn schon die Ersteinschätzungen sie sprengen', async () => {
  const store = createStore(tmpDir());
  const p = provider({ decideAt: 9 });
  const orch = new Orchestrator({ store, provider: p });
  const members = MEMBERS.map((id, i) => normalizeMember(byId(id), i));
  const s = createSession({ id: store.newId(), question: 'Soll ich die Stelle offenhalten oder einen KI-Agenten nutzen?', members, provider: p, limits: { maxCostUsd: 0.01 } });
  store.saveSession(s);
  await orch.run(s.id);
  const after = store.getSession(s.id);
  assert.equal(after.status, 'angehalten');
  assert.ok(after.error.budget);
  assert.equal(p.calls.length, 1, 'nach der Verdichtung kein weiterer Aufruf');
});

test('Wiedervorlage: Datum aus der Frist des Vorsitzes', async () => {
  const store = createStore(tmpDir());
  const p = provider({ decideAt: 1, minority: false });
  const orch = new Orchestrator({ store, provider: p });
  const members = MEMBERS.map((id, i) => normalizeMember(byId(id), i));
  const s = createSession({ id: store.newId(), question: 'Soll ich die Stelle offenhalten oder einen KI-Agenten nutzen?', members, provider: p });
  store.saveSession(s);
  await orch.run(s.id);
  const d = store.getSession(s.id);
  assert.equal(d.decision.review.in_days, 28);
  assert.equal(d.journal.reviewAt, new Date(Date.now() + 28 * 864e5).toISOString().slice(0, 10));
});

test('gelöschte Sitzung entsteht nicht neu, wenn ein Schritt danach speichert', () => {
  const store = createStore(tmpDir());
  const s = { id: '2026-12-06-abcdef12', question: 'x', events: [] };
  store.saveSession(s);
  store.deleteSession(s.id);
  store.saveSession(s);
  assert.equal(store.getSession(s.id), null);
});

test('Kostenschätzung: Spanne wächst mit Mitgliedern und Runden', () => {
  const small = estimateSession({ members: 3, rounds: 2 });
  const big = estimateSession({ members: 7, rounds: 6 });
  assert.ok(small.low > 0 && small.low <= small.high);
  assert.ok(big.high > small.high);
  assert.ok(big.callsHigh > small.callsHigh);
});

test('Volltextsuche: alle Wörter, umlautfest, Beitrag als Fundstelle', () => {
  const sessions = [
    { id: 'a', title: 'Neue Räume', question: 'Sollen wir umziehen?', createdAt: '2026-01-01', members: [{ id: 'munger', name: 'Charlie Munger' }],
      events: [{ type: 'turn', member: 'munger', data: { text: 'Die Miete in Düsseldorf frisst den Gewinn.' } }] },
    { id: 'b', title: 'Personal', question: 'Einstellen oder nicht?', createdAt: '2026-02-01', members: [], events: [] }
  ];
  const hits = searchSessions(sessions, 'miete dusseldorf');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].session.id, 'a');
  assert.equal(hits[0].where, 'Charlie Munger');
  assert.match(hits[0].snippet, /Düsseldorf/);
  assert.equal(searchSessions(sessions, 'miete köln').length, 0);
  assert.equal(searchSessions(sessions, 'x').length, 0);
});

test('Räume: jeder Raum hat Bilder, Farbblock und eindeutige Namen', async () => {
  const fs = await import('node:fs');
  const { THEMES, themeById } = await import('../../lib/themes.mjs');
  const pub = new URL('../../public', import.meta.url).pathname;
  const css = fs.readFileSync(`${pub}/app.css`, 'utf8');
  assert.equal(THEMES.length, 9);
  assert.equal(new Set(THEMES.map((t) => t.name)).size, THEMES.length);
  for (const t of THEMES) {
    for (const f of [t.table, t.thumb]) assert.ok(fs.existsSync(pub + f), `${t.id}: ${f} fehlt`);
    for (const k of ['name', 'place', 'group', 'of', 'convene']) assert.ok(t[k], `${t.id}: ${k} fehlt`);
    if (t.id === 'tafel') continue;
    for (const f of ['hall.jpg', 'paper.jpg', 'seal.png']) assert.ok(fs.existsSync(`${pub}/art/themes/${t.id}/${f}`), `${t.id}: ${f} fehlt`);
    assert.ok(css.includes(`:root[data-theme="${t.id}"] {`), `${t.id}: Farbblock fehlt`);
  }
  assert.equal(themeById('gibtsnicht').id, 'tafel');
});
