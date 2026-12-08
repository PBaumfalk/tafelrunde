# Tafelrunde — Handbuch

Willkommen im Handbuch der **Tafelrunde**, Ihrem persönlichen Beirat für
Entscheidungen. Sie schildern eine Lage, ein Vorsitz verdichtet sie auf die
eigentliche Frage, und ein Rat aus Figuren Ihrer Wahl urteilt erst unabhängig,
streitet dann und fasst einen Beschluss mit Minderheitsvotum. Am Tisch sitzen
Marie Curie und Charlie Munger, Gandalf und die Bürovorsteherin oder wer
sonst Ihre Frage weiterbringt.

Die Tafelrunde läuft auf Ihrem eigenen Rechner. Gespeichert wird nur dort.
An das Sprachmodell (Claude, ChatGPT oder Gemini) geht nur, was die Beratung
braucht, und vorher sagt Ihnen die Oberfläche genau, wohin.

Dieses Handbuch richtet sich an alle, die eine Entscheidung durchdenken
wollen: Anwältinnen und Unternehmer, Führungskräfte, Teams und Privatleute.
Technische Vorkenntnisse sind für die Bedienung nicht nötig. Abschnitte für
Administratoren und IT sind mit **(für IT)** gekennzeichnet.

![Sitzung am runden Tisch mit Antwortfäden und Beschluss auf Pergament](../screenshots/sitzung.png)

## Inhalt

| Kapitel | Inhalt |
| --- | --- |
| [1 — Was ist der Rat?](01-was-ist-der-rat.md) | Grundbegriffe einfach erklärt: Vorsitz, Mitglied, Verdichtung, Ersteinschätzung, Runde, Streitpunkt, Gegenprobe, Beschluss. |
| [2 — Installation und Modell](02-installation.md) | Die Tafelrunde auf Mac oder Windows-PC starten, Claude, ChatGPT oder Gemini verbinden, vom Telefon zugreifen, aktualisieren. |
| [3 — Die erste Beratung](03-erste-beratung.md) | Vom ersten Satz bis zum Beschluss, mit Diktat, Entwurfssicherung und früheren ähnlichen Beratungen. |
| [4 — Den Rat besetzen](04-rat-besetzen.md) | Auswahl, Steckbrief, Favoriten, Besetzungsvorschlag, gespeicherte Beiräte und eigene Mitglieder. |
| [5 — Figuren und Stimmen](05-figuren-und-stimmen.md) | Wie Figuren urteilen und klingen, Regeln für reale Personen, alle 500 Figuren mit Leitfrage. |
| [6 — Die Sitzung verfolgen](06-sitzung-verfolgen.md) | Runder Tisch, Antwortfäden, Antwortkarten, Streitpunkte und Meinungen, die Sitzung auf dem Telefon. |
| [7 — Eingreifen](07-eingreifen.md) | Nachtrag, Korrektur, vertrauliche Randbedingung und Frage, Mitglieder direkt ansprechen, Befehle. |
| [8 — Der Beschluss](08-beschluss.md) | Was ein Beschluss enthält, Annahmen prüfen, Vorlesen, Minderheitsvotum, erneut beraten. |
| [9 — Protokoll und Überprüfung](09-protokoll.md) | Entscheidung und Ergebnis festhalten, Wiedervorlage, wer richtig lag, suchen und löschen. |
| [10 — Kosten und Grenzen](10-kosten-und-grenzen.md) | Was eine Sitzung kostet, Runden- und Kostenlimit, Obergrenze, Abbruch und Fortsetzen. |
| [11 — Datenschutz](11-datenschutz.md) | Was an welches Modell geht, Training beim Anbieter, Namen schützen, was wo gespeichert wird. |
| [12 — Häufige Fragen](12-haeufige-fragen.md) | Antworten auf typische Fragen, zum Beispiel „Die Sitzung hängt. Was tun?“ |
| [13 — Schnittstellen (für IT)](13-schnittstellen.md) | MCP für Claude Code und Claude Desktop, REST-API, Webhooks und API-Schlüssel. |
| [14 — Räume und Einstellungen](14-raeume-und-einstellungen.md) | Die neun Räume im Bild, Modell wechseln, Obergrenze, Favoriten und alle Einstellungen auf einen Blick. |
| [15 — Sicherung und Betrieb (für IT)](15-sicherung-und-betrieb.md) | Datenordner sichern und zurückspielen, mehrere Instanzen, Zugriff im Netz, Updates und Fehlersuche. |

## Für wen welches Kapitel

| Sie sind … | Lesen Sie zuerst |
| --- | --- |
| Neu bei der Tafelrunde | Kapitel [1](01-was-ist-der-rat.md), [3](03-erste-beratung.md) und [12](12-haeufige-fragen.md) |
| In einer Kanzlei mit Mandatsbezug | Kapitel [11](11-datenschutz.md) vor der ersten Beratung, dann [3](03-erste-beratung.md) und [4](04-rat-besetzen.md) |
| Neugierig auf die Figuren | Kapitel [4](04-rat-besetzen.md) und [5](05-figuren-und-stimmen.md) |
| Jemand, der Beschlüsse nachhalten will | Kapitel [8](08-beschluss.md) und [9](09-protokoll.md) |
| Kostenbewusst | Kapitel [10](10-kosten-und-grenzen.md) |
| Für die Einrichtung auf dem eigenen Rechner zuständig | Kapitel [2](02-installation.md) und [14](14-raeume-und-einstellungen.md) |
| IT, Entwicklung, Automatisierung | Kapitel [2](02-installation.md), [13](13-schnittstellen.md), [15](15-sicherung-und-betrieb.md) sowie die Projektdokumentation in [`docs/`](../) |

## Schnelleinstieg in fünf Schritten

1. Die Tafelrunde starten und im Browser **http://127.0.0.1:4747** öffnen
   ([Installation](02-installation.md)).
2. Auf der Seite **Willkommen am Tisch** das Modell wählen, mit dem Sie
   angemeldet sind, und **Prüfen und verwenden** klicken.
3. Auf **Einberufen** die Lage in ein paar Sätzen schildern: was ansteht, was
   Sie bindet, was Sie befürchten ([Kapitel 3](03-erste-beratung.md)).
4. Drei bis fünf Mitglieder an den Tisch berufen oder den Vorsitz eine
   Besetzung vorschlagen lassen und **Tafel einberufen** klicken
   ([Kapitel 4](04-rat-besetzen.md)).
5. Zusehen, bei Bedarf eingreifen und den Beschluss lesen. Den
   Wiedervorlagetermin übernehmen, damit Sie später prüfen, ob der Rat recht
   hatte ([Kapitel 8](08-beschluss.md), [9](09-protokoll.md)).

> **Ohne Modell ausprobieren:** Im Saal liegt unter **Zum Ausprobieren** eine
> aufgezeichnete Beispielsitzung. Sie kostet nichts und zeigt den ganzen Ablauf.

## Weitere Dokumentation (für IT)

| Thema | Datei |
| --- | --- |
| Alle Umgebungsvariablen und Anbieter | [konfiguration.md](../konfiguration.md) |
| Architektur, Schrittmaschine und Entscheidungen | [architektur.md](../architektur.md) |
| Tests und Abnahme mit echtem Modell | [tests.md](../tests.md) |
| Bekannte Einschränkungen | [einschraenkungen.md](../einschraenkungen.md) |
| Änderungen je Version | [CHANGELOG.md](../../CHANGELOG.md) |

---

[Inhalt](README.md) | [1 — Was ist der Rat?](01-was-ist-der-rat.md) →
