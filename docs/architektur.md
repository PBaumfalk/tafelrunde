# Architektur und Entscheidungen

## Überblick

```
Browser (Vanilla JS)                 Server (Node, node:http)                    data/
┌──────────────────────────┐  JSON  ┌───────────────────────────────────┐     ┌──────────────────┐
│ Saal, Einberufen,        │───────▶│ API, Token, Origin-Prüfung        │────▶│ sessions/*.json  │
│ Sitzung, Modell          │        │ Orchestrator (Schrittmaschine)    │     │ members.json     │
│ SVG-Rundtisch, Fäden     │◀───────│ Prompts, Personas, Stimmen        │     │ councils.json    │
└──────────────────────────┘  SSE   │ Provider: API │ claude -p │ Test  │     │ settings.json    │
                                    └────────────────┬──────────────────┘     └──────────────────┘
                                                     ▼
                                          Anthropic (claude-opus-5-5)
```

Ein Prozess, keine Datenbank, keine Build-Kette.

## Verzeichnisse

```
server.mjs              HTTP, API, SSE, statische Dateien, Token
lib/orchestrator.mjs    Schrittmaschine der Sitzung
lib/prompts.mjs         Rollen, Hausregeln, Antwortschemata
lib/providers.mjs       Anthropic API, Claude Code CLI, Testanbieter, Preise, Wahl und Wechsel zur Laufzeit
lib/cli-providers.mjs   ChatGPT (über Codex) und Gemini (über die Gemini CLI), Anmeldestatus, Modelllisten, Anmeldung
lib/personas.mjs        Startbesetzung (33 Figuren), Vorsitz, normalizeMember
lib/figures/            467 weitere Figuren und Rollen, Profil und Stimme je Objekt
lib/voices.mjs          Stimmen der Figuren: sound, world, sample, never
lib/store.mjs           Dateiablage, atomare Schreibvorgänge
lib/redact.mjs          Namen schützen: Platzhalter hinaus, Rückübersetzung lokal
lib/estimate.mjs        Kostenschätzung vor dem Start
lib/search.mjs          Volltextsuche über alle Beratungen
lib/core.mjs            gemeinsame Regeln für Oberfläche, REST-API und MCP (Start, Einwurf, Befehl, Protokoll, Warten)
lib/views.mjs           schlanke Darstellungen einer Beratung für Schnittstellen
lib/v1.mjs              REST-API /api/v1
lib/openapi.mjs         OpenAPI-3.1-Beschreibung
lib/mcp.mjs             MCP-Server (JSON-RPC, Werkzeuge) unter /mcp
lib/apikeys.mjs         API-Schlüssel (voll oder nur lesen), nur als SHA-256 gespeichert
lib/webhooks.mjs        Benachrichtigungen bei Beschluss, Rückfrage, Anhalten; HMAC-signiert, einmal je Ereignis
lib/themes.mjs          die neun Räume
bin/tafelrunde-mcp.mjs  stdio-Brücke für Claude Desktop
public/                 Oberfläche (index.html, app.js, app.css, icon.svg)
public/portraits/       Porträts der Figuren und des Vorsitzes
public/art/             Tischplatte, Saal, Pergament, Siegel (Higgsfield)
examples/               Aufgezeichnete Beispielsitzung
scripts/drive.mjs       Abnahmefahrer: führt ein Szenario über die API
scripts/transcript.mjs  Protokollexport als Markdown, optional anonym
test/unit/              Schrittmaschine mit Testanbieter
test/e2e/               Oberfläche mit Playwright
test/scenarios/         Szenarien für Live-Abnahmen
```

## Ablauf einer Sitzung

Die Schrittmaschine kennt sechs Schrittarten:

| Schritt | Schlüssel | Aufgabe |
| --- | --- | --- |
| frame | `frame:<n>` | Verdichtung, Einsatz, Rückfrage |
| positions | `pos:<id>` | Unabhängige Ersteinschätzungen, parallel |
| moderate | `mod:<runde>:<nr>` | Vorsitz plant die Runde, Streitpunkte, Register |
| turn | `turn:<plan>:<platz>` | Wortbeitrag eines Mitglieds |
| decision | `decision:<n>` | Beschluss |
| minority | `minority:<n>` | Minderheitsvotum |

Jeder Modellaufruf hat einen festen Schrittschlüssel. Ein Ergebnis wird erst
nach erfolgreichem Aufruf als Ereignis gespeichert. Abbruch, Netzfehler oder
Neustart verlieren nur den laufenden Schritt. **Diese Invariante darf nicht
brechen:** Sie verhindert doppelte Beiträge nach einem Abbruch.

## Entscheidungen

| Thema | Entscheidung | Begründung |
| --- | --- | --- |
| Server | `node:http` ohne Framework | Wenige Routen, keine Abhängigkeit, die veraltet |
| Oberfläche | Vanilla JS mit Hash-Router, kein Build | Ein Werkzeug für eine Person, sofort lauffähig nach `npm install` |
| Echtzeit | Server-Sent Events | Nur der Server schiebt Ereignisse. Neuladen holt den Stand ohne Modellaufruf |
| Ablage | JSON-Dateien, atomar geschrieben | Eine Sitzung ist ein Dokument. Sichern heißt Ordner kopieren |
| Modell | `claude-opus-5-5`, strukturierte Antworten nach Schema | Jede Rolle liefert Felder, die die Oberfläche direkt darstellt |
| Anbieter | API oder lokales `claude -p` | Ohne API-Schlüssel nutzbar, abgerechnet über das Claude-Konto |
| Unabhängigkeit | Ersteinschätzungen parallel und blind | Verhindert, dass die erste Meinung alle anderen färbt |
| Personas | Urteilsprofil plus Stimme | Das Profil sagt, was eine Figur bemerkt. Die Stimme sagt, wie sie es sagt. Ohne Stimme klangen alle wie dieselbe Beratung |
| Zitate | Ausgeschlossen, Stimmproben frei formuliert | Keine falschen Zitate realer Personen, keine Werkzitate |
| Porträts | Gesichtslose Silhouetten, erzeugt mit Higgsfield | Keine Nachbildung realer Gesichter oder geschützter Designs |
| Design | Runder Tisch von oben, Beschluss als Papier mit Siegel; neun Räume (Standard: Gewölbesaal bei Kerzenlicht), nur über CSS-Variablen unter `[data-theme]` und Bilder in `public/art/themes/`; Liste in `lib/themes.mjs`; kein Baumfalk-UI | Ausdrücklicher Wunsch, eigene Handschrift. Räume statt Hell und Dunkel; der Raum berührt die Beratung nicht |

## Prompt-Aufbau

`memberSystem` in `lib/prompts.mjs` setzt sich zusammen aus Hausregeln
(Deutsch, Siezen, Annahmen markieren, keine Zitate realer Personen, Kennungen
nie im Sprechtext), dem gerenderten Profil (`renderMember`: Leitfrage, Bemerkt
früh, Überzeugt durch, Unterschätzt, Ändert Meinung, Ton, Sprechweise, Welt,
Stimmprobe, Würde nie) und den Regeln zu Stimme, Konkretheit und Länge, getrennt
nach realen Personen, fiktiven Figuren und Rollen.

Neue Mitglieder aus `personaPrompt` und `castPrompt` bekommen dieselben
Stimmfelder. Bestehende Sitzungen behalten die Profile, mit denen sie begonnen
haben.
