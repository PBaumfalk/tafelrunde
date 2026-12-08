# 2 — Installation und Modell

Tafelrunde ist ein kleiner Server, der auf Ihrem Rechner läuft. Sie bedienen
ihn im Browser.

## Voraussetzungen

| Was | Wofür |
| --- | --- |
| [Node.js](https://nodejs.org) ab Version 20.6 (empfohlen: 24) | Der Server der Tafelrunde |
| Ein aktueller Browser (Chrome, Edge, Safari oder Firefox) | Die Oberfläche |
| Ein Zugang zu einem Sprachmodell | Claude, ChatGPT oder Gemini, siehe unten |

Einen Build-Schritt, eine Datenbank oder Docker braucht die Tafelrunde nicht.

## a) Auf dem Mac

1. **Node.js installieren.** Auf [nodejs.org](https://nodejs.org) die
   LTS-Fassung für macOS laden und das Installationsprogramm durchklicken.
2. **Die Tafelrunde holen.** Auf der
   [GitHub-Seite](https://github.com/PBaumfalk/jedi-council) über
   **Code → Download ZIP** laden und entpacken, zum Beispiel in den Ordner
   *Dokumente*. Wer Git hat, nimmt stattdessen:
   ```
   git clone https://github.com/PBaumfalk/jedi-council.git tafelrunde
   ```
3. **Terminal öffnen** (Spotlight: ⌘ Leertaste, „Terminal“) und in den
   Ordner wechseln. Am einfachsten tippen Sie `cd ` mit Leerzeichen und ziehen
   den Ordner aus dem Finder ins Terminalfenster. Dann Enter.
4. **Starten:**
   ```
   npm install
   npm start
   ```
   Das Terminal meldet `Tafelrunde läuft auf http://127.0.0.1:4747`.
5. Im Browser **http://127.0.0.1:4747** öffnen. Es erscheint
   **Willkommen am Tisch** (siehe unten).

Das Terminalfenster bleibt offen, solange die Tafelrunde läuft. Strg+C beendet
sie. Wie sie nach dem Anmelden von selbst startet, steht in
[Kapitel 15](15-sicherung-und-betrieb.md#dauerhaft-laufen-lassen-macos).

## b) Auf dem Windows-PC

1. Node.js von [nodejs.org](https://nodejs.org) installieren
   (Standardeinstellungen übernehmen).
2. Die Tafelrunde wie beim Mac als ZIP laden und entpacken.
3. Im entpackten Ordner mit der rechten Maustaste **Im Terminal öffnen**
   wählen und eingeben:
   ```
   npm install
   npm start
   ```
4. Im Browser **http://127.0.0.1:4747** öffnen.

Auf Windows funktionieren Claude über API-Schlüssel und ein angemeldetes
Claude Code. Die Anmeldeknöpfe für ChatGPT und Gemini gibt es nur auf dem
Mac. Unter Windows melden Sie sich vorher selbst im Terminal an (`codex login`
bzw. `gemini`). Die Tafelrunde wird auf dem Mac entwickelt und getestet.

## Modell verbinden

![Willkommen am Tisch: Modellwahl](../screenshots/modellwahl.png)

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

### Automatische Wahl (für IT)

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

Wo Ihr Beirat tagt, wählen Sie unter **Einstellungen → Raum**: vom
Gewölbesaal bei Kerzenlicht über die Kommandobrücke bis zur Kammerberatung.
Alle neun Räume im Bild zeigt [Kapitel 14](14-raeume-und-einstellungen.md).

## Vom Telefon aus

Soll das Telefon im selben WLAN zugreifen, starten Sie so:

```
HOST=0.0.0.0 TAFEL_TOKEN=ein-langes-geheimnis npm start
```

Auf dem Telefon öffnen Sie einmal `http://<rechner-ip>:4747/?token=ein-langes-geheimnis`.
Der Browser merkt sich den Zugang für ein Jahr.

Ohne `TAFEL_TOKEN` startet der Server mit `HOST=0.0.0.0` nicht und meldet
„Abbruch: … Bitte zusätzlich TAFEL_TOKEN setzen“. Anfragen aus dem Netz ohne
Token weist er mit „Zugriff aus dem Netz nur mit TAFEL_TOKEN“ ab.

## Aktualisieren

Neue Fassung holen (`git pull` oder das ZIP erneut laden und den Ordner `data/`
hinüberkopieren), `npm install` ausführen und den Server neu starten. Laufende
Sitzungen setzen Sie danach mit **Fortsetzen** fort. Es geht nichts verloren.
Sicherung und Umzug beschreibt [Kapitel 15](15-sicherung-und-betrieb.md).

---

← [1 — Was ist der Rat?](01-was-ist-der-rat.md) | [Inhalt](README.md) | [3 — Die erste Beratung](03-erste-beratung.md) →
