# 10 — Kosten und Grenzen

## Was eine Sitzung kostet

Jede Sitzung braucht etwa 10 bis 20 Modellaufrufe. Mit Claude Opus 5.5 kosten
typische Sitzungen nach Listenpreis zwischen 0,80 und 2,50 USD:

| Sitzung | Runden | Kosten |
| --- | --- | --- |
| Kleine Frage, geringer Einsatz | 0–1 | etwa 0,80 $ |
| Familienentscheidung, drei Mitglieder | 1–2 | etwa 1,20 $ |
| Kanzleientscheidung, fünf Mitglieder | 3 | etwa 2,00 $ |
| Drei fiktive Figuren mit langer Debatte | 4 | etwa 2,30 $ |

Mit dem Anbieter **Claude Code** zeigt die Oberfläche denselben Listenpreis. Die
Abrechnung läuft dann über Ihr Claude-Konto.

Mit **ChatGPT** oder **Gemini** ist der angezeigte Betrag ein Richtwert nach
Claude-Listenpreis, damit Kostenlimit und Obergrenze weiter greifen.
Abgerechnet wird über Ihr Abo, das eigene Nutzungsgrenzen hat. Eine echte
Beratung mit ChatGPT kam zum Beispiel auf 10 Aufrufe, 3,3 Minuten und einen
Richtwert von 0,51 $.

## Grenzen je Sitzung

Beim Einberufen legen Sie fest:

- **Höchstens Runden:** Standard 4, möglich 1 bis 8
- **Kostenlimit in USD:** Standard 3, höchstens die Obergrenze aus der Einstellung

Darunter steht eine **Schätzung**, die sich mit jedem Mitglied und jeder Runde
neu rechnet, zum Beispiel „Geschätzt 0,47 $ bis 1,34 $ für 10 bis 23
Modellaufrufe“. Die untere Zahl gilt, wenn der Vorsitz nach einer Runde
beschließt, die obere, wenn alle Runden ausgeschöpft werden. Liegt die obere
über dem Limit, sagt der Hinweis, dass das Limit vorher greifen kann.

Ab 85 Prozent des Kostenlimits beschließt der Vorsitz. Ist das Limit ganz
erreicht, ruft Tafelrunde das Modell nicht mehr auf: Die Sitzung hält an. Nur
ein noch ausstehender Beschluss darf das Limit einmal überschreiten, damit das
Ausgegebene nicht verloren ist; ein Minderheitsvotum entfällt dann. Unter der
angehaltenen Sitzung können Sie das Limit erhöhen und fortsetzen.
„Vertiefen“ hebt das Rundenlimit um bis zu zwei Runden an.

## Obergrenze in der Einstellung

Auf der Seite **Einstellungen** legen Sie unter „Obergrenze je Sitzung“ fest, wie hoch
das Kostenlimit beim Einberufen höchstens sein darf (Standard 20 $, möglich
0,20 bis 100 $). Gespeichert wird sie in `data/settings.json` als `capUsd`.

## Wie lange der Rat streitet

Die Länge richtet sich nach dem **Einsatz**:

- **Gering** (billig, umkehrbar): höchstens eine Runde Wortbeiträge, dann ein
  Beschluss mit kleinem Versuch. Streit über den Versuchsaufbau ist kein Grund
  für eine weitere Runde.
- **Mittel oder hoch:** Einigkeit ohne Debatte wird nicht einfach beschlossen.
  Erst macht ein Mitglied die Gegenprobe.

## Abbruch und Fortsetzen

Jeder Modellaufruf ist ein eigener Schritt. Gespeichert wird erst, wenn er
erfolgreich war. Ein Netzfehler, ein Klick auf **Anhalten** oder ein
Serverneustart verliert nur den laufenden Schritt. **Fortsetzen** wiederholt
genau diesen, ohne doppelte Beiträge. Neuladen der Seite kostet nichts.

---

← [9 — Protokoll und Überprüfung](09-protokoll.md) | [Inhalt](README.md) | [11 — Datenschutz](11-datenschutz.md) →
