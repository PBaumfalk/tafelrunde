<img src="public/icon.svg" width="72" alt="Tafelrunde">

# Tafelrunde

**Ein persönlicher Beirat für Entscheidungen, denen man allein nicht traut.**
Sie schildern Ihre Lage. Der Vorsitz verdichtet sie auf die eigentliche
Entscheidung. Die Mitglieder urteilen zuerst unabhängig und streiten dann über
die Punkte, an denen die Empfehlung hängt. Am Ende steht ein Beschluss: was Sie
als Erstes tun, was es kostet, welcher Einwand bleibt und wann Sie überprüfen.

Am Tisch sitzen Figuren, die Sie selbst auswählen: Marie Curie und Charlie
Munger, Gandalf und Darth Vader, Warren Buffett und Reinhold Würth, Ernie aus
der Sesamstraße oder die Bürovorsteherin. Jede Figur urteilt nach ihrem eigenen
Blickwinkel und spricht in ihrer eigenen Stimme.

Tafelrunde läuft auf Ihrem Rechner. Gespeichert wird nur lokal. An das Modell
von Anthropic gehen nur die Lage, Ihre Einwürfe, die Profile der Mitglieder und
der Verlauf.

> **English abstract:** A personal advisory board for hard decisions. A chair
> reframes your situation, 500 curated members (historical, contemporary,
> entrepreneurs, fictional characters, roles) assess independently, debate the
> cruxes in moderated rounds and reach a decision with a dissent. Each member has
> a judgement profile and a distinct voice. Local Node server without framework,
> resumable step machine, Claude Opus 5.5 via the Anthropic API or the local
> Claude Code CLI. UI and documentation are in German.

![Sitzung am runden Tisch mit Antwortfäden und Beschluss auf Pergament](docs/screenshots/sitzung.png)

## 📖 Handbuch

Die vollständige Anleitung steht im **[Handbuch](docs/handbuch/README.md)**. Sie
beginnt mit den [Grundbegriffen](docs/handbuch/01-was-ist-der-rat.md) und führt
über die [erste Beratung](docs/handbuch/03-erste-beratung.md), die
[Besetzung des Rates](docs/handbuch/04-rat-besetzen.md) und das
[Eingreifen](docs/handbuch/07-eingreifen.md) bis zum
[Beschluss](docs/handbuch/08-beschluss.md) und zu den
[häufigen Fragen](docs/handbuch/12-haeufige-fragen.md).

## Installation

<details>
<summary><strong>🍎 Auf dem Mac</strong></summary>

1. [Node.js](https://nodejs.org) in Version 20.6 oder neuer installieren.
2. Im Terminal in den Projektordner wechseln und eingeben:
   ```
   npm install
   npm start
   ```
3. Im Browser **http://127.0.0.1:4747** öffnen.
4. Ein Modell einrichten. Am einfachsten ist ein lokal angemeldetes
   [Claude Code](https://claude.com/claude-code): Dann ist nichts weiter zu tun.
   Alternativ tragen Sie einen API-Schlüssel in die Datei `.env` ein.

Ausführlich: [Handbuch, Kapitel 2](docs/handbuch/02-installation.md).
</details>

<details>
<summary><strong>📱 Auf dem Telefon im WLAN</strong></summary>

```
HOST=0.0.0.0 TAFEL_TOKEN=ein-langes-geheimnis npm start
```

Auf dem Telefon öffnen Sie einmal `http://<rechner-ip>:4747/?token=ein-langes-geheimnis`.
Danach merkt sich der Browser den Zugang.
</details>

## Funktionen im Überblick

| Tafel einberufen | Wer wem antwortet |
| --- | --- |
| ![Tafel einberufen mit Auswahl](docs/screenshots/einberufen.png) | ![Antwortfäden und Antwortkarten](docs/screenshots/antwortfaeden.png) |

- **Verdichtung:** Der Vorsitz formuliert die eigentliche Entscheidung, prüft
  die Prämisse, ergänzt übersehene Optionen und fragt nach, wenn eine Angabe die
  Empfehlung kippen könnte ([Kapitel 3](docs/handbuch/03-erste-beratung.md))
- **500 Figuren mit eigener Stimme:** historisch, zeitgenössisch, Unternehmer, fiktiv, kritisch, 176 Rollen aus Kanzlei, Unternehmen, IT, Krankenhaus, Militär und dem persönlichen Umfeld sowie 25 Menschen aus dem Jahr 2051
  und Rollen. Jede Figur hat ein Urteilsprofil und eine Stimme mit Sprechweise,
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
  melden sich mit Ihrem Konto an; wechseln geht jederzeit unter **Einstellungen → Modell**
- **MCP und REST-API:** Claude (Code oder Desktop) beruft über MCP eine
  Beratung ein und liest den Beschluss; Skripte nutzen `/api/v1` mit
  OpenAPI-Beschreibung; Besetzungsvorschlag, fällige Wiedervorlagen, Export als
  Markdown, Webhooks bei Beschluss und Schlüssel nur zum Lesen. API-Schlüssel unter **Einstellungen → Schnittstellen**
  ([Kapitel 13](docs/handbuch/13-schnittstellen.md))
- **Neun Räume zur Wahl:** Tafelrunde (Gewölbesaal bei Kerzenlicht),
  Vorstandsetage, Kommandobrücke, Besprechungsraum, Kaffeehausrunde, Rat im
  Elbental, Heldenquartier, Kapitänskajüte und Kammerberatung. Jeder Raum hat
  eigenes Raumbild, eigenen Tisch, eigenes Papier und Siegel, eigene Farben.
  Auswahl unter **Einstellungen**. Desktop und Telefon, Vibration bei neuen
  Beiträgen auf Android-Geräten

| Beschluss | Telefon |
| --- | --- |
| ![Beschluss auf Pergament mit Siegel](docs/screenshots/beschluss.png) | ![Sitzung auf dem Telefon](docs/screenshots/mobil.png) |

## Datenschutz

- Sitzungen, eigene Mitglieder und gespeicherte Räte liegen als JSON-Dateien in
  `data/` auf Ihrem Rechner.
- Vor der ersten Sitzung zeigt die Oberfläche, wohin die Eingaben gehen, und
  verlangt eine Bestätigung. Der API-Schlüssel bleibt auf dem Server, der
  Browser sieht ihn nie.
- Keine Telemetrie, keine externen Schriften oder Skripte.
- Vertrauliche Einwürfe fließen in die Beratung ein, werden im Beschluss aber
  nicht wörtlich zitiert ([Kapitel 11](docs/handbuch/11-datenschutz.md)).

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

## Rechte

Privates Projekt, © 2026 Patrick Baumfalk. Noch ohne Lizenz.

Mitgelieferte Bestandteile:
- Schriften Bricolage Grotesque, Instrument Sans und JetBrains Mono über
  Fontsource (SIL Open Font License 1.1)
- Porträts, Saal und Siegel in `public/portraits/`: erzeugt mit Higgsfield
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
