# 2 — Installation und Modell

Tafelrunde ist ein kleiner Server, der auf Ihrem Rechner läuft. Sie bedienen
ihn im Browser.

## Voraussetzungen

- [Node.js](https://nodejs.org) ab Version 20.6 (empfohlen: 24)
- ein Zugang zu Claude: entweder ein lokal angemeldetes
  [Claude Code](https://claude.com/claude-code) oder ein API-Schlüssel von
  Anthropic

## Starten

Im Terminal im Projektordner:

```
npm install
npm start
```

Dann im Browser **http://127.0.0.1:4747** öffnen. Einen Build-Schritt gibt es
nicht.

## Modell verbinden

Beim ersten Start öffnet sich die Seite **Willkommen am Tisch**. Dort wählen
Sie, welches Modell Ihren Beirat antreibt. Zur Wahl stehen:

| Anbieter | Anmeldung | Was dafür auf dem Mac sein muss |
| --- | --- | --- |
| **Claude** | Ihr Claude-Konto | Claude Code (`claude`) |
| **Claude (API-Schlüssel)** | `ANTHROPIC_API_KEY` in `.env` | nichts weiter |
| **ChatGPT** | Ihr ChatGPT-Konto (Plus oder Pro) | die ChatGPT-App für Mac; sie enthält Codex |
| **Gemini** | Ihr Google-Konto oder `GEMINI_API_KEY` in `.env` | die Gemini CLI: `npm install -g @google/gemini-cli` |

So geht es:

1. Die Seite zeigt je Anbieter, ob er eingerichtet und angemeldet ist.
2. Ist er nicht angemeldet, klicken Sie **Bei ChatGPT anmelden** bzw.
   **Bei Google anmelden**. Bei ChatGPT öffnet sich Ihr Browser. Bei Gemini
   öffnet sich ein Terminal-Fenster. Dort wählen Sie „Sign in with Google“ und
   melden sich im Browser an. Die Tafelrunde sieht dabei kein Passwort und
   merkt die Anmeldung von selbst.
3. Modell wählen und **Prüfen und verwenden** klicken. Die Tafelrunde stellt
   eine kurze Probefrage und wechselt erst, wenn die Antwort da ist.
4. Den Empfänger bestätigen (ein Häkchen). Danach kann der Rat tagen.

Wechseln geht später jederzeit unter **Einstellungen → Modell**, nur nicht
während eine Beratung läuft. Jede Beratung merkt sich, mit welchem Modell sie
geführt wurde.

Die Rollen und Anweisungen der Tafelrunde wurden mit Claude entwickelt. Mit
ChatGPT oder Gemini klingen die Figuren anders. Bei Gemini prüft die
Tafelrunde jede Antwort auf die richtige Form und fragt bei Fehlern einmal
nach; das ist etwas weniger verlässlich als bei Claude und ChatGPT, die die
Form selbst einhalten.

Ohne gespeicherte Wahl sucht der Server beim Start selbst einen Anbieter (`TAFEL_PROVIDER=auto`):

1. Ist ein **API-Schlüssel** gesetzt, nutzt er die Anthropic API.
2. Sonst nutzt er ein **lokal angemeldetes Claude Code** (`claude -p`). Die
   Kosten laufen dann über Ihr Claude-Konto.
3. Findet er keines von beiden, bleibt die Beispielsitzung zum Ansehen. Die
   Startseite zeigt dann „Noch kein Modell eingerichtet“.

Für den API-Schlüssel legen Sie im Projektordner eine Datei `.env` an:

```
ANTHROPIC_API_KEY=sk-ant-…
TAFEL_PROVIDER=anthropic
```

Die Seite **Einstellungen** in der linken Leiste zeigt, welcher Anbieter aktiv ist und
wohin Ihre Eingaben gehen. Vor der ersten Sitzung bestätigen Sie das einmal.

Alle Einstellungen stehen in [docs/konfiguration.md](../konfiguration.md).

## Raum wählen

Ganz oben auf der Seite **Einstellungen** wählen Sie, wo Ihr Beirat tagt:

| Raum | Ort |
| --- | --- |
| Tafelrunde | Gewölbesaal bei Kerzenlicht (Standard) |
| Vorstandsetage | Konferenzsaal über der Stadt zur blauen Stunde |
| Kommandobrücke | Brücke eines Sternenschiffs vor einem Nebel |
| Besprechungsraum | Büro am späten Nachmittag |
| Kaffeehausrunde | Altes Kaffeehaus an einem Regenabend |
| Rat im Elbental | Ratsterrasse in einem verborgenen Tal |
| Heldenquartier | Lagebesprechung im Hauptquartier über der Stadt |
| Kapitänskajüte | Achterkajüte eines Dreimasters bei Mondlicht |
| Kammerberatung | Beratungszimmer eines alten Gerichts |

Der Raum wechselt sofort und ändert Raumbild, Tisch, Farben, Schrift, Papier
und Siegel des Beschlusses sowie einige Wörter („Worüber soll Ihre Kammer
beraten?“, „Kammer einberufen“). Auf die Beratung selbst hat er keinen
Einfluss: Mitglieder, Ablauf und Text an das Modell bleiben gleich. Die Wahl
steht in `data/settings.json` als `theme` und gilt für alle Geräte, die auf
diesen Server zugreifen.

## Vom Telefon aus

Soll das Telefon im selben WLAN zugreifen, starten Sie so:

```
HOST=0.0.0.0 TAFEL_TOKEN=ein-langes-geheimnis npm start
```

Auf dem Telefon öffnen Sie einmal `http://<rechner-ip>:4747/?token=ein-langes-geheimnis`.
Der Browser merkt sich den Zugang für ein Jahr. Ohne Token verweigert der Server
den Zugriff von außen.

## Aktualisieren

Neue Fassung holen, `npm install` ausführen und den Server neu starten. Laufende
Sitzungen setzen Sie danach mit **Fortsetzen** fort. Es geht nichts verloren.
