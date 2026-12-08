<img src="public/icon.svg" width="72" alt="Tafelrunde">

# Tafelrunde

[![Tests](https://github.com/PBaumfalk/jedi-council/actions/workflows/ci.yml/badge.svg)](https://github.com/PBaumfalk/jedi-council/actions/workflows/ci.yml)
[![Lizenz: MIT](https://img.shields.io/badge/Lizenz-MIT-blue.svg)](LICENSE)
[![Node ≥ 20.6](https://img.shields.io/badge/Node-%E2%89%A5%2020.6-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Claude · ChatGPT · Gemini](https://img.shields.io/badge/Modell-Claude%20%C2%B7%20ChatGPT%20%C2%B7%20Gemini-d8b26a)](docs/handbuch/02-installation.md#modell-verbinden)

**Ein persönlicher Beirat für Entscheidungen, denen man allein nicht traut.**
Sie schildern Ihre Lage. Der Vorsitz verdichtet sie auf die eigentliche
Entscheidung. Die Mitglieder urteilen zuerst unabhängig und streiten dann über
die Punkte, an denen die Empfehlung hängt. Am Ende steht ein Beschluss: was Sie
als Erstes tun, was es kostet, welcher Einwand bleibt und wann Sie überprüfen.

Am Tisch sitzen Figuren, die Sie selbst auswählen: Marie Curie und Charlie
Munger, Gandalf und Darth Vader, Warren Buffett und Reinhold Würth, Ernie aus
der Sesamstraße oder die Bürovorsteherin. Jede Figur urteilt nach ihrem eigenen
Blickwinkel und spricht in ihrer eigenen Stimme.

Tafelrunde läuft auf Ihrem Rechner, ohne Cloud-Konto und ohne Abo bei uns.
Gespeichert wird nur lokal. An das Modell Ihrer Wahl (Claude, ChatGPT oder
Gemini, jeweils mit Ihrer eigenen Anmeldung) gehen nur die Lage, Ihre Einwürfe,
die Profile der Mitglieder und der Verlauf.

*Tafelrunde*, weil an einem runden Tisch niemand am Kopfende sitzt: Jede Stimme
zählt, bis der Vorsitz den Beschluss verkündet.

> **English abstract:** A personal advisory board for hard decisions. A chair
> reframes your situation, 500 curated members (historical, contemporary,
> entrepreneurs, fictional characters, roles) assess independently, debate the
> cruxes in moderated rounds and reach a decision with a dissent. Each member has
> a judgement profile and a distinct voice. Local Node server without framework,
> resumable step machine. Runs on Claude Opus 5.5 (Anthropic API or local Claude
> Code), ChatGPT (via Codex) or Gemini (via Gemini CLI) with the user's own
> login. Nine selectable rooms, MCP server and REST API with webhooks. UI and
> documentation are in German.

![Sitzung am runden Tisch mit Antwortfäden und Beschluss auf Pergament](docs/screenshots/sitzung.png)

## 📖 Handbuch

Die vollständige Anleitung steht im **[Handbuch](docs/handbuch/README.md)**:
15 Kapitel mit Bildschirmfotos, verständlich ohne IT-Kenntnisse und mit eigenen
Abschnitten für die IT. Es reicht von den
[Grundbegriffen](docs/handbuch/01-was-ist-der-rat.md) über die
[erste Beratung](docs/handbuch/03-erste-beratung.md), die
[Besetzung des Rates](docs/handbuch/04-rat-besetzen.md) und den
[Beschluss](docs/handbuch/08-beschluss.md) bis zu den
[neun Räumen](docs/handbuch/14-raeume-und-einstellungen.md), den
[Schnittstellen](docs/handbuch/13-schnittstellen.md) und
[Sicherung und Betrieb](docs/handbuch/15-sicherung-und-betrieb.md).

## Installation

Tafelrunde ist ein kleiner Server, den Sie im Browser bedienen. Er braucht nur
[Node.js](https://nodejs.org) ab 20.6, keine Datenbank, kein Docker und keinen
Build-Schritt.

<details>
<summary><strong>🍎 Auf dem Mac</strong> (ohne IT-Kenntnisse)</summary>

1. [Node.js](https://nodejs.org) (LTS) herunterladen und installieren.
2. Diese Seite über **Code → Download ZIP** laden und entpacken.
3. Das Programm **Terminal** öffnen (Spotlight), `cd ` mit Leerzeichen tippen,
   den entpackten Ordner ins Fenster ziehen und Enter drücken. Dann:
   ```
   npm install
   npm start
   ```
4. Im Browser **http://127.0.0.1:4747** öffnen.
5. Auf **Willkommen am Tisch** das Modell wählen: Claude, ChatGPT oder Gemini.
   Mit einem angemeldeten [Claude Code](https://claude.com/claude-code) ist
   nichts weiter zu tun. ChatGPT und Gemini melden Sie mit einem Klick an.

Ausführlich: [Handbuch, Kapitel 2](docs/handbuch/02-installation.md).
</details>

<details>
<summary><strong>🪟 Auf dem Windows-PC</strong></summary>

1. [Node.js](https://nodejs.org) (LTS) installieren.
2. Die ZIP-Datei laden und entpacken, im Ordner mit der rechten Maustaste
   **Im Terminal öffnen** wählen und eingeben:
   ```
   npm install
   npm start
   ```
3. Im Browser **http://127.0.0.1:4747** öffnen.

Claude über API-Schlüssel oder Claude Code läuft direkt. Für ChatGPT und Gemini
melden Sie sich vorher im Terminal an. Ausführlich:
[Kapitel 2](docs/handbuch/02-installation.md#b-auf-dem-windows-pc).
</details>

<details>
<summary><strong>📱 Auf dem Telefon im WLAN</strong></summary>

```
HOST=0.0.0.0 TAFEL_TOKEN=ein-langes-geheimnis npm start
```

Auf dem Telefon öffnen Sie einmal `http://<rechner-ip>:4747/?token=ein-langes-geheimnis`.
Danach merkt sich der Browser den Zugang. Ohne `TAFEL_TOKEN` wäre der Server für
jedes Gerät im Netz offen.
</details>

<details>
<summary><strong>🖥️ Für IT und Entwicklung</strong></summary>

```
git clone https://github.com/PBaumfalk/jedi-council.git tafelrunde
cd tafelrunde
npm install
cp .env.example .env   # optional: ANTHROPIC_API_KEY, TAFEL_PROVIDER, PORT …
npm start
```

Alle Einstellungen: [docs/konfiguration.md](docs/konfiguration.md). Sicherung,
mehrere Instanzen, Autostart und Fehlersuche:
[Kapitel 15](docs/handbuch/15-sicherung-und-betrieb.md).
</details>

## Funktionen im Überblick

| Tafel einberufen | Wer wem antwortet |
| --- | --- |
| ![Tafel einberufen mit Auswahl](docs/screenshots/einberufen.png) | ![Antwortfäden und Antwortkarten](docs/screenshots/antwortfaeden.png) |

- **Verdichtung:** Der Vorsitz formuliert die eigentliche Entscheidung, prüft
  die Prämisse, ergänzt übersehene Optionen und fragt nach, wenn eine Angabe die
  Empfehlung kippen könnte ([Kapitel 3](docs/handbuch/03-erste-beratung.md))
- **500 Figuren mit eigener Stimme:** historische Personen, Zeitgenossen,
  Unternehmer, fiktive Figuren und kritische Stimmen, dazu 176 Rollen aus
  Kanzlei, Unternehmen, IT, Krankenhaus, Militär und dem persönlichen Umfeld
  sowie 25 Menschen aus dem Jahr 2051. Jede Figur hat ein Urteilsprofil und eine Stimme mit Sprechweise,
  Bildwelt und Stimmprobe. Eigene Mitglieder entwirft das Modell auf Wunsch
  ([Kapitel 4](docs/handbuch/04-rat-besetzen.md),
  [5](docs/handbuch/05-figuren-und-stimmen.md))
- **Unabhängig, dann Streit:** Ersteinschätzungen entstehen parallel und blind.
  Danach erteilt der Vorsitz gezielt das Wort, führt Streitpunkte und ein
  Vorschlagsregister und verlangt bei Einigkeit eine Gegenprobe
  ([Kapitel 6](docs/handbuch/06-sitzung-verfolgen.md))
- **Antwortfäden:** Farbige Linien am runden Tisch zeigen, wer wem widerspricht.
  Jeder Beitrag zeigt, worauf er antwortet und wer darauf geantwortet hat
- **Eingreifen jederzeit:** Nachtrag, Korrektur, vertrauliche Randbedingung oder
  Frage, an den ganzen Rat oder an ein Mitglied. „Beschluss jetzt“,
  „Vertiefen“, „Anhalten“ ([Kapitel 7](docs/handbuch/07-eingreifen.md))
- **Beschluss mit Minderheitsvotum:** Empfehlung, Ausschlag, ernsthafte
  Alternative, Preis, erster Schritt, Scheiterrisiko, Versuch und
  Überprüfungstermin ([Kapitel 8](docs/handbuch/08-beschluss.md))
- **Protokoll:** Was Sie entschieden haben, was passiert ist und ob der Rat
  richtig lag ([Kapitel 9](docs/handbuch/09-protokoll.md))
- **Kosten im Griff:** Runden- und Kostenlimit je Sitzung. Abbruch und
  Serverneustart verlieren nur den laufenden Schritt
  ([Kapitel 10](docs/handbuch/10-kosten-und-grenzen.md))
- **Claude, ChatGPT oder Gemini:** Beim ersten Start wählen Sie das Modell und
  melden sich mit Ihrem Konto an. Eine Probefrage prüft den Zugang vor dem
  Wechsel; wechseln geht jederzeit unter **Einstellungen → Modell**
  ([Kapitel 2](docs/handbuch/02-installation.md#modell-verbinden))
- **MCP und REST-API:** Claude (Code oder Desktop) beruft über MCP eine
  Beratung ein und liest den Beschluss; Skripte nutzen `/api/v1` mit
  OpenAPI-Beschreibung; Besetzungsvorschlag, fällige Wiedervorlagen, Export als
  Markdown, Webhooks bei Beschluss und Schlüssel nur zum Lesen. API-Schlüssel unter **Einstellungen → Schnittstellen**
  ([Kapitel 13](docs/handbuch/13-schnittstellen.md))
- **Neun Räume zur Wahl:** Tafelrunde (Gewölbesaal bei Kerzenlicht),
  Vorstandsetage, Kommandobrücke, Besprechungsraum, Kaffeehausrunde, Rat im
  Elbental, Heldenquartier, Kapitänskajüte und Kammerberatung. Jeder Raum hat
  eigenes Raumbild, eigenen Tisch, eigenes Papier und Siegel, eigene Farben.
  Auswahl unter **Einstellungen**
  ([Kapitel 14](docs/handbuch/14-raeume-und-einstellungen.md))
- **Desktop und Telefon:** Diktat der Lage, Vorlesen des Beschlusses,
  Volltextsuche über alle Beratungen, Vibration bei neuen Beiträgen auf Android

| Beschluss | Steckbrief |
| --- | --- |
| ![Beschluss auf Pergament mit Siegel](docs/screenshots/beschluss.png) | ![Steckbrief von Gandalf](docs/screenshots/steckbrief.png) |

### Neun Räume

Dieselbe Beratung, neun Orte. Der Raum ändert Bild, Tisch, Farben, Schrift,
Papier und Siegel, nie die Beratung selbst.

| Tafelrunde | Kommandobrücke | Kaffeehausrunde |
| --- | --- | --- |
| ![Tafelrunde](docs/screenshots/raeume/tafel.jpg) | ![Kommandobrücke](docs/screenshots/raeume/bruecke.jpg) | ![Kaffeehausrunde](docs/screenshots/raeume/kaffee.jpg) |
| **Rat im Elbental** | **Kapitänskajüte** | **Kammerberatung** |
| ![Rat im Elbental](docs/screenshots/raeume/elben.jpg) | ![Kapitänskajüte](docs/screenshots/raeume/schiff.jpg) | ![Kammerberatung](docs/screenshots/raeume/gericht.jpg) |

Dazu Vorstandsetage, Besprechungsraum und Heldenquartier:
[alle neun im Handbuch](docs/handbuch/14-raeume-und-einstellungen.md#die-neun-räume).

| Modellwahl | Telefon |
| --- | --- |
| ![Willkommen am Tisch mit Claude, ChatGPT und Gemini](docs/screenshots/modellwahl.png) | ![Sitzung auf dem Telefon](docs/screenshots/mobil.png) |

## Datenschutz und Sicherheit

- Sitzungen, eigene Mitglieder und gespeicherte Räte liegen als JSON-Dateien in
  `data/` auf Ihrem Rechner.
- Vor der ersten Sitzung zeigt die Oberfläche, wohin die Eingaben gehen, und
  verlangt eine Bestätigung. Der API-Schlüssel bleibt auf dem Server, der
  Browser sieht ihn nie.
- Keine Telemetrie, keine externen Schriften oder Skripte.
- Vertrauliche Einwürfe fließen in die Beratung ein, werden im Beschluss aber
  nicht wörtlich zitiert ([Kapitel 11](docs/handbuch/11-datenschutz.md)).
- **Namen schützen:** Eingetragene Namen ersetzt die Tafelrunde vor jedem
  Modellaufruf durch Platzhalter wie „[Person A]“ und übersetzt die Antwort
  zurück. Eine Vorschau zeigt vorab genau, was den Rechner verlässt.
- Für jedes Modell steht in der Oberfläche, ob der Anbieter Eingaben zum
  Training nutzen darf. Für Beratungen mit Mandatsbezug eignen sich nur Zugänge
  ohne Training.
- Schnittstellen nur mit Schlüssel; gespeichert wird ein SHA-256-Fingerabdruck.
  Webhooks tragen eine HMAC-Signatur.

## Für Entwickler

Node 24 (mindestens 20.6), ES-Module, kein Framework und kein Build-Schritt.
Aufbau und Entscheidungen beschreibt [docs/architektur.md](docs/architektur.md),
alle Einstellungen [docs/konfiguration.md](docs/konfiguration.md).

```
npm install
npm run dev          # Server mit Neustart bei Änderungen, :4747
npm test             # Schrittmaschine: Ablauf, Abbruch, Einwürfe, Limits
npm run test:e2e     # Oberfläche mit simuliertem Anbieter (Playwright)
```

Abnahme mit dem echten Modell und Protokollexport beschreibt
[docs/tests.md](docs/tests.md). Bekannte Grenzen stehen in
[docs/einschraenkungen.md](docs/einschraenkungen.md), Änderungen im
[Änderungsprotokoll](CHANGELOG.md).

## Lizenz

[MIT](LICENSE), © 2026 Patrick Baumfalk.

Mitgelieferte Bestandteile:
- Schriften Bricolage Grotesque, Cormorant Garamond, Instrument Sans und
  JetBrains Mono über Fontsource (SIL Open Font License 1.1)
- Porträts, Räume, Tische, Papier und Siegel in `public/portraits/` und `public/art/`: erzeugt mit Higgsfield
  (GPT Image 2.6) als gesichtslose Silhouetten. Reale Personen und geschützte
  Figuren werden nicht nachgebildet, sondern über Haltung, Requisiten und
  Lichtfarbe angedeutet.

Namen realer Personen und fiktiver Figuren dienen nur als Blickwinkel. Die
Figuren sprechen in frei formulierten Worten, nie in Zitaten. Fiktive Figuren
gehören ihren Rechteinhabern.

## Haftungsausschluss

Tafelrunde hilft beim Durchdenken einer Entscheidung. Die Beiträge stammen von
einem Sprachmodell, nicht von den genannten Personen. Sie ersetzen keine
Rechts-, Steuer-, Finanz- oder medizinische Beratung. Prüfen Sie Zahlen und
Annahmen, bevor Sie handeln.
