# Änderungsprotokoll

Alle nennenswerten Änderungen an Tafelrunde (bis 1.0.0: Jedi-Council).
Versionen folgen [Semantic Versioning](https://semver.org/lang/de/).

## [2.4.2] – 2026-12-08

### Sicherheit
- Ohne `TAFEL_TOKEN` startet der Server nicht mehr, wenn `HOST` eine
  Netzadresse ist (vorher nur eine Warnung, die Oberfläche war dann für jedes
  Gerät im Netz offen)
- Zusätzlich weist der Server ohne Token jede Anfrage an die Oberfläche ab, die
  nicht vom eigenen Rechner kommt (403), auch wenn `createApp()` anders
  eingebunden wird. `/api/v1` und `/mcp` bleiben wie bisher durch API-Schlüssel
  geschützt
- Tests: `test/unit/security.test.mjs`

## [2.4.1] – 2026-12-08

### Dokumentation
- Handbuch im Aufbau der übrigen Baumfalk-Projekte: Lesepfade „Für wen welches
  Kapitel“, Schnelleinstieg in fünf Schritten, Navigation zwischen allen
  Kapiteln, Abschnitte für die IT gekennzeichnet
- Neu: Kapitel 14 „Räume und Einstellungen“ mit allen neun Räumen im Bild und
  Kapitel 15 „Sicherung und Betrieb“ (Sichern, Umzug, mehrere Instanzen,
  Zugriff im Netz, Autostart auf dem Mac, Fehlersuche)
- Installation für Mac und Windows Schritt für Schritt, häufige Fragen zu
  Modellwahl, Abo-Kosten, Mandatsbezug, Telefon und MCP ergänzt
- Neue Bildschirmfotos: Modellwahl, Raumwahl, Steckbrief, Schnittstellen und
  die Beispielsitzung in allen neun Räumen
- README mit Testanzeige, Installation für Mac, Windows, Telefon und IT,
  Räume-Galerie und erweitertem Abschnitt Datenschutz und Sicherheit

### Behoben
- Doku behauptete, ohne `TAFEL_TOKEN` verweigere der Server den Zugriff aus
  dem Netz. Tatsächlich warnt er nur. Handbuch, Konfiguration und
  Einschränkungen sagen das jetzt richtig

### Neu
- Lizenz MIT (`LICENSE`), Vorlage `.env.example`, GitHub-Workflow für
  `npm test` und `npm run test:e2e`

## [2.4.0] – 2026-12-06

### Neu
- ChatGPT und Gemini als Modelle neben Claude, jeweils mit der Anmeldung des
  Nutzers: ChatGPT über Codex aus der ChatGPT-App, Gemini über die Gemini CLI
  (`lib/cli-providers.mjs`)
- Modellwahl unter **Einstellungen → Modell**: Zustand je Anbieter (eingerichtet,
  angemeldet, in Gebrauch), Modellliste aus dem jeweiligen Konto, Anmeldeknopf
  (Browser bzw. Terminal), Probefrage vor dem Wechsel, Hinweis zum Training je Zugang
- Erster Start: „Willkommen am Tisch“ führt direkt zur Modellwahl
- Wechsel ohne Neustart, gespeichert in `data/settings.json`; bereits bestätigte
  Empfänger bleiben bestätigt

### Geändert
- Kostenanzeige nennt, worüber abgerechnet wird; bei ChatGPT und Gemini als
  Richtwert nach Claude-Listenpreis
- Schlüssel-Formular bricht auf schmalen Bildschirmen um

## [2.3.0] – 2026-12-06

### Neu
- MCP-Server unter `/mcp` (Streamable HTTP, JSON-Antworten) mit zehn Werkzeugen:
  Figuren suchen, Beiräte, Kosten schätzen, Beratung starten, abwarten, lesen,
  Einwurf, steuern, Beratungen suchen, Protokoll festhalten (`lib/mcp.mjs`);
  stdio-Brücke `bin/tafelrunde-mcp.mjs` für Claude Desktop
- REST-API `/api/v1` mit Long-Polling (`/wait`), Server-Sent Events und
  OpenAPI-3.1-Beschreibung unter `/api/v1/openapi.json` (`lib/v1.mjs`)
- API-Schlüssel unter **Einstellungen → Schnittstellen**: erzeugen (nur einmal
  sichtbar, mit fertigen Befehlen für Claude Code, Claude Desktop und curl),
  zuletzt benutzt, zurückziehen; gespeichert nur als SHA-256 (`lib/apikeys.mjs`)
- Besetzungsvorschlag über MCP (`besetzung_vorschlagen`) und REST (`POST /cast`)
- Fällige Wiedervorlagen (`wiedervorlagen_faellig`, `GET /reviews`): Beschlüsse,
  deren Überprüfung erreicht ist und die noch kein Ergebnis haben
- Webhooks unter **Einstellungen → Schnittstellen**: Meldung bei Beschluss,
  Rückfrage oder Anhalten, einmal je Ereignis, HMAC-signiert, mit Testknopf
  (`lib/webhooks.mjs`)
- Schlüssel „nur lesen“: über MCP nur lesende Werkzeuge, REST nur `GET` (sonst 403)
- Frühere ähnliche Beschlüsse beim Start und als eigenes Werkzeug
  (`aehnliche_beschluesse`, `GET /similar`)
- Beschluss als Markdown: `beschluss_exportieren`, `GET /consultations/{id}/export`
  und Knopf **Als Markdown** in der Sitzung
- Beirat speichern über MCP (`beirat_speichern`) und REST (`POST /councils`)
- Handbuch Kapitel 13 „Schnittstellen“

### Geändert
- Start, Einwurf, Befehle, Protokoll und Löschen laufen für Oberfläche und
  Schnittstellen durch denselben Kern (`lib/core.mjs`)

## [2.2.0] – 2026-12-06

### Neu
- Raumwahl unter **Einstellungen** (bisher „Modell“): Tafelrunde, Vorstandsetage,
  Kommandobrücke, Besprechungsraum, Kaffeehausrunde, Rat im Elbental,
  Heldenquartier, Kapitänskajüte, Kammerberatung. Je Raum eigenes Raumbild,
  Tisch, Papier und Siegel (Higgsfield), eigene Farben; moderne Räume mit
  Bricolage Grotesque. Gespeichert in `data/settings.json` (`theme`),
  `PUT /api/settings/theme`, Liste in `lib/themes.mjs`
- Im Eingabefeld des Saals tippen sich wechselnde Beispielfragen aus Kanzlei,
  Firma und Privatleben ein (25 Stück, zufällige Reihenfolge); sie halten an,
  sobald Sie in das Feld klicken oder schreiben
- Am Tisch im Saal wechseln 13 Beispielgremien (Kanzleirat, Brückencrew,
  Familienrat, Krisenstab, Blick aus dem Jahr 2051 u. a.) mit wechselnden
  Antwortfäden; hält an, solange die Maus über dem Tisch liegt

### Geändert
- „Haltung“ heißt jetzt „Meinung“: in der Sitzung, im Protokoll, im Handbuch und
  im Text an das Modell
- Feste Farben in `app.css` sind Variablen geworden (`--accent-rgb`, `--room-rgb` u. a.)

## [2.1.0] – 2026-12-06

### Neu
- 49 Rollen aus Kanzlei und Unternehmen (insgesamt 50 mit der Bürovorsteherin):
  Seniorpartner, ReFa, Richterin, Gegenanwalt, Rechtsschutzversicherung,
  Geschäftsführerin, Finanzchef, Betriebsrat, Wirtschaftsprüfer u. a.
- 25 Rollen aus einem IT-Unternehmen, 25 aus dem Krankenhaus (ohne medizinische
  Einzelfallberatung) und 49 aus dem Militär (Führungs- und Planungsdenken für
  zivile Entscheidungen, ohne Gewalt und ohne Parteipolitik)
- 27 Rollen aus dem persönlichen Umfeld: Partnerin, Kinder, Eltern, bester Freund,
  Hausärztin, Mentorin, Sie selbst mit 20 und mit 80 (Typen, nicht Ihre echten
  Angehörigen)
- 25 Menschen aus dem Jahr 2051, die auf die Entscheidung zurückblicken
  (ausdrücklich Szenario, keine Vorhersage); eigener Filter „Zukunft“
- Unterfilter für Rollen: Kanzlei, Unternehmen, IT, Krankenhaus, Militär, Privat
- 267 weitere Figuren, insgesamt 500 mit Rollen und Zukunft: Zeitgenossen, historische Personen,
  Unternehmer, fiktive Figuren und 60 kritische Stimmen (Machtmenschen, Zyniker,
  Schurken, scharfe Kritiker), je mit Urteilsprofil und Stimme (`lib/figures/`)
- Gemalte Porträts für alle Figuren (Higgsfield)
- Schärfere Bilder: Porträts in zwei Größen (256 px für Tisch und Karten,
  640 px für den Steckbrief), Saal und Pergament mit Topaz hochskaliert
- Steckbrief für jede Figur: Porträt, Leitfrage, Urteilsprofil, Stimme und
  belegte Positionen auf einem Blatt, mit Berufen und Merken
- Favoriten: Stern an jeder Figur, eigener Filter, gespeichert in
  `data/settings.json` (`PUT /api/favorites`)
- Diktieren: Lage per Mikrofon eingeben (Web Speech API, Deutsch), Text landet
  zum Korrigieren im Feld
- Frühere ähnliche Beratungen: Stichwortindex über gespeicherte Lagen
  (`lib/similar.mjs`, `POST /api/similar`), Treffer mit Datum, Beschluss und
  Verlauf unter dem Eingabefeld
- Annahmen im Beschluss: Der Vorsitz nennt die Annahmen, an denen die
  Empfehlung hängt; Sie markieren sie als offen oder belegt, offene sind
  hervorgehoben und in der Archivliste gezählt
- Archivliste zeigt Ihre Wertung („Lag richtig“ usw.)
- Autospeicher der Lage: speichert verzögert, bietet nach Absturz die
  Wiederherstellung an, löscht nach dem Einberufen
- Filter in der Auswahl: Favoriten, Historisch, Heute, Unternehmer, Fiktiv,
  Kritisch, Rollen
- Figurenverzeichnis im Handbuch wird aus dem Code erzeugt
  (`node scripts/figurenliste.mjs`)
- Wiedervorlage: Der Vorsitz nennt die Überprüfung in Tagen, das Datum steht im
  Protokoll (änderbar); fällige Beratungen erscheinen oben im Saal und als Zahl
  an „Saal“, ein Klick öffnet die Nachbetrachtung (`#/s/<id>/rueckblick`)
- Wer lag richtig: Wertung pro Mitglied im Protokoll, Bilanz im Steckbrief,
  ohne Rangliste
- Kostenschätzung beim Einberufen aus Mitgliederzahl und Runden
  (`lib/estimate.mjs`, `GET /api/estimate`); harte Kostenobergrenze: Sitzung
  hält an, Limit lässt sich erhöhen (`cmd: 'budget'`); Obergrenze je Sitzung
  unter „Modell“ (`PUT /api/settings/limits`)
- Namen schützen: Platzhalter statt Klarnamen bei jedem Modellaufruf, Rückübersetzung
  lokal (`lib/redact.mjs`); Vorschau des gesendeten Textes vor dem Start und in
  der Sitzung (`POST /api/preview`, `GET /api/sessions/<id>/preview`)
- Vorlesen des Beschlusses über die Sprachausgabe des Browsers
- Volltextsuche über alle Beratungen (`lib/search.mjs`, `GET /api/search`)
- Beratungen löschen, im Saal und in der Sitzung; ein noch laufender Schritt
  kann eine gelöschte Sitzung nicht neu anlegen

## [2.0.0] – 2026-12-06

Umbenennung und neue Gestaltung.

### Geändert
- Neuer Name **Tafelrunde**. Umgebungsvariablen heißen jetzt `TAFEL_PROVIDER`,
  `TAFEL_MODEL`, `TAFEL_CLAUDE_BIN`, `TAFEL_TOKEN` und `TAFEL_DATA_DIR`; die
  alten `JEDI_*`-Namen gelten weiter als Rückfall
- Neue Gestaltung: ein Raum statt Hell und Dunkel. Gewölbesaal bei Kerzenlicht,
  Messing als einzige Akzentfarbe, Cormorant Garamond für Überschriften
- Runder Tisch von oben statt Halbkreis: Vorsitz als Medaillon in der Mitte,
  Ihr Platz immer unten, Antwortfäden als Linien quer über die Tischplatte
- Sitzung zweispaltig: links Tisch und Stand der Beratung, rechts Entscheidung,
  Beschluss und Verlauf. Die doppelte Ansicht „Wer wem antwortet“ entfällt
- Beschluss als Pergament mit Wachssiegel, das beim Eintreffen aufschlägt
- Alle 34 Porträts neu gemalt (Higgsfield), dazu Tischplatte, Saal, Pergament
  und Siegel; neues Symbol

## [1.0.0] – 2026-12-05

Erste Fassung.

### Beratung
- Schrittmaschine mit festen Schrittschlüsseln: Verdichtung, Rückfrage,
  unabhängige Ersteinschätzungen, moderierte Runden, Beschluss, Minderheitsvotum
- Einsatz gering, mittel oder hoch bestimmt die Länge der Debatte; Gegenprobe
  bei vorschneller Einigkeit
- Streitpunkte und Vorschlagsregister (aktiv, verworfen, zurückgezogen)
- Einwürfe als Nachtrag, Korrektur, vertrauliche Randbedingung oder Frage, an
  den Rat oder ein Mitglied; Befehle Beschluss jetzt, Vertiefen, Anhalten,
  Fortsetzen
- Neue Information nach dem Beschluss öffnet die Beratung erneut
- Protokoll mit Entscheidung, Ergebnis und Wertung
- Runden- und Kostenlimit je Sitzung

### Figuren
- 33 kuratierte Figuren: historisch, aktuell, Unternehmer, fiktiv, Rolle
- Urteilsprofil je Figur und Stimme mit Sprechweise, Welt, frei formulierter
  Stimmprobe und Tabus (`lib/voices.mjs`)
- Besetzungsvorschlag durch den Vorsitz, gespeicherte Beiräte, eigene Mitglieder
  mit vom Modell entworfenem Profil
- Suche und Filter in der Auswahl

### Oberfläche
- Eigener Ratssaal-Look, hell und dunkel, Desktop und Telefon
- Gesichtslose Porträts, Saal und Siegel, erzeugt mit Higgsfield
- Antwortfäden im Halbkreis, Antwortkarten und Rückverweise je Beitrag,
  Hervorhebung beim Überfahren
- Vibration bei neuen Beiträgen und beim Beschluss (Android)

### Betrieb
- Anbieter Anthropic API oder lokales Claude Code, automatische Wahl
- Zugriff im WLAN nur mit Token; Origin-Prüfung für schreibende Anfragen
- Handbuch in zwölf Kapiteln, Architektur-, Konfigurations- und Testdokumentation
