# Konfiguration

Alle Einstellungen sind Umgebungsvariablen. `npm start` liest zusätzlich die
Datei `.env` im Projektordner, falls vorhanden.

| Variable | Standard | Bedeutung |
| --- | --- | --- |
| `TAFEL_PROVIDER` | `auto` | `auto`, `anthropic`, `claude-cli`, `codex-cli`, `gemini-cli` oder `none`. Gilt nur, solange unter **Einstellungen → Modell** nichts gewählt ist (Wahl steht in `data/settings.json`) |
| `ANTHROPIC_API_KEY` | – | Schlüssel für die Anthropic API. Gehört in `.env`, nie in den Browser |
| `ANTHROPIC_AUTH_TOKEN` | – | Alternative zum Schlüssel, z. B. aus `ant auth login` |
| `TAFEL_MODEL` | `claude-opus-5-5` | Modell für alle Rollen |
| `TAFEL_CLAUDE_BIN` | `claude` | Pfad zu Claude Code für den CLI-Anbieter |
| `TAFEL_CODEX_BIN` | gefunden | Pfad zu Codex. Gesucht wird im PATH und in der ChatGPT-App (`/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex`) |
| `TAFEL_GEMINI_BIN` | gefunden | Pfad zur Gemini CLI (fnm-Standard, Homebrew, `/usr/local/bin`, PATH) |
| `GEMINI_API_KEY` | – | Schlüssel für Gemini statt Google-Anmeldung. Gehört in `.env` |
| `PORT` | `4747` | Port |
| `HOST` | `127.0.0.1` | Adresse. Für alles außer lokal `TAFEL_TOKEN` setzen: Ohne Token warnt der Server nur und ist im Netz offen |
| `TAFEL_TOKEN` | – | Zugangstoken. Aufruf einmal mit `/?token=…`, danach Cookie für ein Jahr |
| `TAFEL_DATA_DIR` | `data/` | Ablage von Sitzungen, eigenen Mitgliedern, Beiräten und Einstellungen |

Die Namen aus Version 1 (`JEDI_PROVIDER`, `JEDI_MODEL`, `JEDI_CLAUDE_BIN`,
`JEDI_TOKEN`, `JEDI_DATA_DIR`) gelten weiter, wenn die `TAFEL_*`-Variable fehlt.

## ChatGPT und Gemini

Beide laufen als Unterprozess mit der Anmeldung des Nutzers (`lib/cli-providers.mjs`).

- **Codex** (`codex exec`): Sandbox nur lesen, ohne Verlauf (`--ephemeral`), ohne
  Werkzeuge, Erweiterungen, Websuche und Projektanweisungen; die Systemanweisung
  der Tafelrunde ersetzt die von Codex (`model_instructions_file`). Das Schema
  geht als `--output-schema` mit. Rund 6.000 Token Grundlast je Aufruf statt 20.000.
- **Gemini CLI** (`gemini -p`, `-o json`, `--approval-mode plan`, `-e none`): die
  Systemanweisung kommt über `GEMINI_SYSTEM_MD`, das Schema steht darin. Die
  Antwort wird geprüft und bei Formfehlern einmal nachgefragt.
- Kosten: Richtwert nach Claude-Opus-Listenpreis, damit Kostenlimit und Obergrenze
  weiter greifen. Abgerechnet wird über das jeweilige Abo.

## Anbieterwahl bei `auto`

1. Schlüssel oder Token gesetzt: Anthropic API
2. `claude` gefunden: lokal angemeldetes Claude Code (`claude -p`)
3. sonst kein Anbieter, nur die Beispielsitzung

## Grenzen je Sitzung

Standard 4 Runden und 3 USD (`DEFAULT_LIMITS` in `lib/orchestrator.mjs`).
Beim Einberufen änderbar: 1 bis 8 Runden, 0,20 bis 20 USD. Die Kosten rechnet
`lib/providers.mjs` nach Listenpreis aus der Token-Nutzung.

## Beispiel `.env`

```
ANTHROPIC_API_KEY=sk-ant-…
TAFEL_PROVIDER=anthropic
```

`.env` steht in `.gitignore`.
