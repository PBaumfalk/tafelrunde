import { test } from 'node:test';
import assert from 'node:assert/strict';
import { terms, findSimilar } from '../../lib/similar.mjs';

const S = [
  { id: 'a', question: 'Soll ich einen zweiten Anwalt für Sozialrecht einstellen oder die Mandate ablehnen? Bewerbungen kommen kaum.' },
  { id: 'b', question: 'Lohnt sich ein neuer Server für die Kanzlei-Software oder bleiben wir in der Cloud?' },
  { id: 'c', question: 'Mein größter Mandant will exklusiv mit mir arbeiten, doppeltes Honorar, alle anderen Mandate abgeben.' }
];

test('terms: Stoppwörter raus, Beugungen fallen zusammen', () => {
  const t = terms('Die Anwälte und der Anwalt einstellen, Einstellung');
  assert.ok(terms('Anwälte').has('anwalt'));
  assert.ok(!t.has('die') && !t.has('und'));
  assert.ok(t.has('anwalt'));
  assert.ok(t.has('einstel'));
});

test('findSimilar findet die verwandte Lage und nicht die fremde', () => {
  const hits = findSimilar('Ich finde keinen Anwalt für Sozialrecht. Soll ich einstellen oder Mandate ablehnen?', S);
  assert.equal(hits[0]?.session.id, 'a');
  assert.ok(!hits.some((h) => h.session.id === 'b'));
});

test('findSimilar: zu kurze oder fremde Anfrage ergibt nichts', () => {
  assert.deepEqual(findSimilar('Hallo', S), []);
  assert.deepEqual(findSimilar('Welche Farbe soll das neue Firmenauto haben, blau oder grün?', S), []);
});
