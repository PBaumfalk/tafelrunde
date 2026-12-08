# 15 — Sicherung und Betrieb (für IT)

Die Tafelrunde ist ein einzelner Node-Prozess ohne Datenbank. Alles, was sie
sich merkt, liegt als JSON in einem Ordner. Das macht Sicherung, Umzug und
Betrieb einfach.

## Was wo liegt

| Pfad | Inhalt | Sichern? |
| --- | --- | --- |
| `data/sessions/<id>.json` | Jede Sitzung mit Verlauf, Beschluss und Protokoll | ja |
| `data/members.json` | Eigene Mitglieder | ja |
| `data/councils.json` | Gespeicherte Beiräte | ja |
| `data/settings.json` | Modellwahl, Bestätigungen, Raum, Obergrenze, Favoriten, Schlüssel-Fingerabdrücke, Webhooks | ja |
| `.env` | API-Schlüssel und Umgebungsvariablen | ja, aber getrennt und verschlüsselt |
| `examples/` | Mitgelieferte Beispielsitzung | nein, kommt mit jeder Fassung |
| `public/`, `lib/` | Programm | nein |

Den Datenordner verlegen Sie mit `TAFEL_DATA_DIR`, etwa in einen
synchronisierten oder verschlüsselten Ordner
([Konfiguration](../konfiguration.md)).

## Sichern

Jede Datei wird atomar geschrieben: erst eine temporäre Datei, dann ein
Umbenennen. Eine Kopie des Ordners ist deshalb auch bei laufendem Server
konsistent, höchstens fehlt der gerade laufende Schritt.

```
# einmalig
tar czf tafelrunde-$(date +%F).tgz data/

# regelmäßig, z. B. per Time Machine oder rsync
rsync -a --delete data/ /Volumes/Sicherung/tafelrunde/
```

Dateien mit der Endung `.tmp` sind Reste eines Absturzes beim Schreiben und
können wegbleiben.

> **Hinweis:** Sitzungen enthalten Ihre Lagen und Einwürfe im Klartext, auch
> vertrauliche. Behandeln Sie die Sicherung wie die Originale: verschlüsselt
> ablegen, nicht in öffentliche Cloud-Ordner.

## Zurückspielen und umziehen

1. Server anhalten (Strg+C im Terminal).
2. Den gesicherten Ordner nach `data/` kopieren (oder dorthin, wohin
   `TAFEL_DATA_DIR` zeigt).
3. Server starten. Sitzungen, die beim Sichern liefen, zeigen „Unterbrochen“
   und lassen sich mit **Fortsetzen** genau dort weiterführen.

Die Modellanmeldung zieht nicht mit um: Sie gehört zu Claude Code, Codex
bzw. der Gemini CLI auf dem jeweiligen Rechner. Auf dem neuen Rechner melden
Sie sich einmal neu an ([Kapitel 2](02-installation.md#modell-verbinden)).

## Mehrere Personen

Die Tafelrunde kennt keine Konten. Wer den Server erreicht, sieht alle
Sitzungen. Für mehrere Personen starten Sie getrennte Instanzen mit eigenem
Datenordner und Port:

```
TAFEL_DATA_DIR=~/tafel-anna PORT=4747 npm start
TAFEL_DATA_DIR=~/tafel-ben  PORT=4748 npm start
```

## Zugriff im Netz

Standardmäßig hört der Server nur auf `127.0.0.1`. Für das Telefon im WLAN
oder einen Rechner im Büro:

```
HOST=0.0.0.0 TAFEL_TOKEN=ein-langes-zufälliges-geheimnis npm start
```

- Ohne `TAFEL_TOKEN` startet der Server mit einer Netzadresse nicht (Exit-Code 1).
  Wird `createApp()` anders eingebunden, weist er ohne Token jede Anfrage an
  die Oberfläche ab, die nicht von `127.0.0.1` oder `::1` kommt (403).
- Der erste Aufruf braucht `/?token=…`. Danach setzt der Server ein Cookie für
  ein Jahr.
- Anfragen von fremden Websites weist der Server ab.
- Das Diktat am Telefon verlangt HTTPS. Dafür stellen Sie einen Reverse Proxy
  wie Caddy davor, zum Beispiel `caddy reverse-proxy --from tafel.local --to 127.0.0.1:4747`.

Ins offene Internet gehört die Tafelrunde nicht. Wer von unterwegs zugreifen
will, nutzt ein VPN wie Tailscale oder WireGuard.

## Dauerhaft laufen lassen (macOS)

Damit die Tafelrunde nach der Anmeldung am Mac von selbst startet, legen Sie
einen LaunchAgent an, zum Beispiel
`~/Library/LaunchAgents/de.tafelrunde.plist`:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>de.tafelrunde</string>
  <key>WorkingDirectory</key><string>/Pfad/zur/tafelrunde</string>
  <key>ProgramArguments</key><array>
    <string>/usr/local/bin/npm</string><string>start</string>
  </array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>/tmp/tafelrunde.log</string>
  <key>StandardErrorPath</key><string>/tmp/tafelrunde.log</string>
</dict></plist>
```

Pfade zu `npm` und zum Projektordner passen Sie an (`which npm` zeigt den
ersten). Laden mit `launchctl load ~/Library/LaunchAgents/de.tafelrunde.plist`.
Achten Sie darauf, dass der LaunchAgent dieselbe `PATH`-Umgebung sieht wie Ihr
Terminal, sonst findet er `claude`, `codex` oder `gemini` nicht. Alternativ
setzen Sie `TAFEL_CLAUDE_BIN`, `TAFEL_CODEX_BIN` bzw. `TAFEL_GEMINI_BIN`.

## Aktualisieren

```
git pull
npm install
# Server neu starten
```

Laufende Sitzungen setzen Sie danach mit **Fortsetzen** fort. Es geht nichts
verloren, weil jeder Modellaufruf erst nach Erfolg gespeichert wird. Was sich
geändert hat, steht im [Änderungsprotokoll](../../CHANGELOG.md).

## Protokolle und Fehlersuche

Der Server schreibt ins Terminal bzw. in die Logdatei des LaunchAgents. Beim
Start nennt er Adresse und Anbieter:

```
Tafelrunde läuft auf http://127.0.0.1:4747
Modellanbieter: Claude Code (lokal angemeldet) (claude-opus-5-5)
```

| Meldung oder Zeichen | Ursache | Abhilfe |
| --- | --- | --- |
| „Kein Modell eingerichtet – nur die Beispielsitzung ist verfügbar“ | Weder Schlüssel noch angemeldetes Claude Code gefunden, keine Wahl gespeichert | Modell unter **Einstellungen → Modell** wählen ([Kapitel 2](02-installation.md)) |
| „Abbruch: HOST=… macht die Tafelrunde im Netz erreichbar“ | `HOST` ist gesetzt, `TAFEL_TOKEN` fehlt | `TAFEL_TOKEN` setzen |
| `EADDRINUSE` | Port 4747 ist belegt, meist läuft schon eine Tafelrunde | Alte Instanz beenden oder `PORT=4748` |
| Sitzung zeigt „Unterbrochen“ | Server wurde während eines Aufrufs beendet | **Fortsetzen** |
| Anbieter-Karte „Nicht angemeldet“ trotz Anmeldung | Der Server sieht einen anderen `PATH` als Ihr Terminal | Pfad über `TAFEL_*_BIN` setzen |
| 401 an der REST-API | Schlüssel fehlt, ist widerrufen oder falsch geschrieben | Neuen Schlüssel erzeugen ([Kapitel 13](13-schnittstellen.md)) |
| 403 an der REST-API | Schlüssel „Nur lesen“ bei schreibendem Aufruf | Schlüssel mit vollem Zugriff verwenden |

## Datenschutz und Sicherheit in Kürze

- Keine Telemetrie, keine externen Schriften oder Skripte. Schriften liefert
  der Server selbst aus.
- Der API-Schlüssel steht nur in `.env` und erreicht den Browser nie.
- API-Schlüssel der Schnittstellen speichert der Server nur als SHA-256-Fingerabdruck.
- Webhooks tragen eine HMAC-Signatur, damit der Empfänger die Herkunft prüfen kann.
- Was an welchen Modellanbieter geht, beschreibt [Kapitel 11](11-datenschutz.md).

---

← [14 — Räume und Einstellungen](14-raeume-und-einstellungen.md) | [Inhalt](README.md)
