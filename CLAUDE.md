# Tafelrunde – Projektregeln

- Designsystem: **kein Baumfalk-UI.** Patrick wollte ausdrücklich einen eigenen Look („eigene Handschrift“, Auftrag vom 05.12.2026). Seit 2.0.0 (06.12.2026): Tafelrunde, Gewölbesaal bei Kerzenlicht, runder Tisch, Pergament mit Siegel. Seit 2.2.0 neun wählbare Räume (`lib/themes.mjs`, `[data-theme]` in `app.css`); der Gewölbesaal bleibt Standard. Nicht erneut fragen.
- Projektordner und GitHub-Repo heißen seit 08.12.2026 `tafelrunde` (vorher `jedi-council`, Auftrag Patrick). Repo: github.com/PBaumfalk/tafelrunde.
- Produktsprache Deutsch, Nutzer wird gesiezt.
- Stack: Node ≥ 20.6 ohne Framework, Oberfläche ohne Build in `public/`. Modell: Standard `claude-opus-5-5` über Anthropic SDK oder lokales `claude -p`. Seit 2.4.0 (06.12.2026, Auftrag Patrick) wählbar auch ChatGPT über Codex (`codex exec`) und Gemini über die Gemini CLI (`lib/cli-providers.mjs`), jeweils mit der Anmeldung des Nutzers.
- Orchestrierung ist eine Schrittmaschine (`lib/orchestrator.mjs`). Jeder Modellaufruf hat einen festen Schrittschlüssel; Ergebnisse werden erst nach Erfolg gespeichert. Diese Invariante nicht brechen (keine Doppelbeiträge nach Abbruch).
- Vor Abschluss: `npm test` und `npm run test:e2e` grün.
- `.env` enthält ggf. den API-Schlüssel: nicht lesen, nicht ausgeben.
