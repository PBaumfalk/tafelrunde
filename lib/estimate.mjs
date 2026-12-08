// Grobe Kostenschätzung vor dem Start. Sie rechnet mit dem Ablauf der Schrittmaschine:
// Verdichtung, je Mitglied eine Ersteinschätzung, je Runde eine Sitzungsleitung und
// zwei bis drei Wortbeiträge, Beschluss und Minderheitsvotum. Das Dossier wächst mit
// jeder Runde; deshalb steigt der Eingabeumfang je Aufruf mit der Rundenzahl.
// Ergebnis ist eine Spanne, keine Zusage.

import { PRICES, DEFAULT_MODEL } from './providers.mjs';

export function estimateSession({ members = 4, rounds = 4, model = DEFAULT_MODEL } = {}) {
  const n = Math.max(2, Math.min(7, Math.round(members)));
  const r = Math.max(1, Math.min(8, Math.round(rounds)));
  const p = PRICES[model] || PRICES[DEFAULT_MODEL];
  const call = (inTok, outTok) => (inTok * p.in + outTok * p.out) / 1e6;
  const base = 3500 + n * 450; // Lage, Profile, Regeln
  const perTurn = 700; // jeder Beitrag verlängert das Dossier

  const scenario = (roundsUsed, turnsPerRound) => {
    let cost = call(base, 1600); // Verdichtung
    let calls = 1;
    cost += n * call(base, 900); calls += n; // Ersteinschätzungen
    let dossier = base + n * 500;
    for (let i = 0; i < roundsUsed; i++) {
      cost += call(dossier, 700); calls += 1; // Sitzungsleitung
      for (let t = 0; t < turnsPerRound; t++) { cost += call(dossier, 800); calls += 1; dossier += perTurn; }
    }
    cost += call(dossier, 2200) + call(dossier, 500); calls += 2; // Beschluss, Minderheitsvotum
    return { cost, calls };
  };
  // Niedrig: Vorsitz beschließt nach einer Runde. Hoch: alle Runden, drei Beiträge je Runde.
  const low = scenario(1, Math.min(2, n));
  const high = scenario(r, Math.min(3, n));
  return { low: +low.cost.toFixed(2), high: +high.cost.toFixed(2), callsLow: low.calls, callsHigh: high.calls, model: PRICES[model] ? model : DEFAULT_MODEL };
}
