# 14 — Räume und Einstellungen

Die Seite **Einstellungen** in der linken Leiste bündelt alles, was für jede
Beratung gilt: welches Modell spricht, in welchem Raum der Rat tagt, wohin
Ihre Eingaben gehen, wie teuer eine Sitzung höchstens werden darf und welche
Programme von außen zugreifen dürfen.

## Die Seite im Überblick

| Abschnitt | Wofür | Mehr dazu |
| --- | --- | --- |
| **Modell** | Claude, ChatGPT oder Gemini wählen, anmelden, prüfen und wechseln | [Kapitel 2](02-installation.md#modell-verbinden) |
| **Raum** | Einen der neun Räume wählen | unten |
| **Was gesendet wird** | Empfänger Ihrer Eingaben ansehen und bestätigen | [Kapitel 11](11-datenschutz.md) |
| **Grenzen je Sitzung** | Obergrenze für das Kostenlimit beim Einberufen | [Kapitel 10](10-kosten-und-grenzen.md#obergrenze-in-der-einstellung) |
| **Schnittstellen** | API-Schlüssel für Claude (MCP) und Skripte, Webhooks | [Kapitel 13](13-schnittstellen.md) |

Alle Einstellungen speichert der Server in `data/settings.json`. Sie gelten
für jedes Gerät, das auf diese Tafelrunde zugreift, also auch für das Telefon.

## Das Modell

![Willkommen am Tisch: Modellwahl mit Claude, ChatGPT und Gemini](../screenshots/modellwahl.png)

Beim ersten Start heißt die Seite **Willkommen am Tisch** und fragt zuerst
nach dem Modell. Jeder Anbieter steht auf einer eigenen Karte mit seinem
Zustand:

| Anzeige | Bedeutung |
| --- | --- |
| **Bereit zur Probe** | Eingerichtet und angemeldet. **Prüfen und verwenden** stellt eine kurze Probefrage und wechselt erst, wenn die Antwort da ist. |
| **In Gebrauch** | Dieses Modell berät gerade Ihre Sitzungen. |
| **Nicht angemeldet** | Das Programm ist da, die Anmeldung fehlt. Der Knopf **Bei … anmelden** startet sie. |
| **Nicht eingerichtet** | Das nötige Programm oder der Schlüssel fehlt. Die Karte sagt, was zu tun ist. |

Unter jeder Karte steht, an wen die Eingaben gehen und ob der Anbieter sie zum
Training nutzen darf. Wie Sie die Anbieter einrichten, steht in
[Kapitel 2](02-installation.md#modell-verbinden). Während eine Beratung läuft,
ist der Wechsel gesperrt. Jede Beratung merkt sich, mit welchem Modell sie
geführt wurde.

## Die neun Räume

![Raumwahl in den Einstellungen](../screenshots/raumwahl.png)

Der Raum bestimmt, wo Ihr Beirat tagt: Raumbild, Tisch, Farben, Schrift, das
Papier und das Siegel des Beschlusses sowie einige Wörter. In der
Kammerberatung heißt der Knopf **Kammer einberufen**, auf der Kommandobrücke
**Crew rufen** und in der Kapitänskajüte **Offiziere rufen**. Auf die Beratung selbst hat der Raum keinen Einfluss:
Mitglieder, Ablauf und der Text an das Modell bleiben gleich.

So wechseln Sie den Raum:

1. **Einstellungen** öffnen.
2. Unter **Raum** auf eine Karte klicken. Die gewählte trägt **Gewählt**.
3. Der Raum wechselt sofort, ohne Neuladen. Die drei Farbpunkte auf jeder
   Karte zeigen vorab Grund-, Akzent- und Siegelfarbe.

Dieselbe Beispielsitzung in allen neun Räumen:

| Tafelrunde | Vorstandsetage | Kommandobrücke |
| --- | --- | --- |
| ![Tafelrunde](../screenshots/raeume/tafel.jpg) | ![Vorstandsetage](../screenshots/raeume/konferenz.jpg) | ![Kommandobrücke](../screenshots/raeume/bruecke.jpg) |
| Gewölbesaal bei Kerzenlicht. Der Standard. | Konferenzsaal über der Stadt zur blauen Stunde | Brücke eines Sternenschiffs vor einem Nebel |
| **Besprechungsraum** | **Kaffeehausrunde** | **Rat im Elbental** |
| ![Besprechungsraum](../screenshots/raeume/buero.jpg) | ![Kaffeehausrunde](../screenshots/raeume/kaffee.jpg) | ![Rat im Elbental](../screenshots/raeume/elben.jpg) |
| Büro am späten Nachmittag, Whiteboard und Pflanzen | Altes Kaffeehaus an einem Regenabend | Ratsterrasse in einem verborgenen Tal, Herbstabend |
| **Heldenquartier** | **Kapitänskajüte** | **Kammerberatung** |
| ![Heldenquartier](../screenshots/raeume/helden.jpg) | ![Kapitänskajüte](../screenshots/raeume/schiff.jpg) | ![Kammerberatung](../screenshots/raeume/gericht.jpg) |
| Lagebesprechung im Hauptquartier über der Stadt | Achterkajüte eines Dreimasters bei Mondlicht | Beratungszimmer eines alten Gerichts |

> **Tipp:** Der Raum ist mehr als Dekoration. Wer mit dem Team im
> Besprechungsraum berät, liest den Beschluss nüchterner. Wer allein eine
> private Frage wälzt, ist in der Kaffeehausrunde oft offener.

## Was gesendet wird

Dieser Abschnitt zeigt, an welchen Anbieter und welches Modell Ihre Eingaben
gehen. Vor der ersten Sitzung und nach jedem Wechsel des Anbieters bestätigen
Sie das mit einem Häkchen. Erst dann lässt sich eine Tafel einberufen.
Einzelheiten stehen in [Kapitel 11](11-datenschutz.md).

## Grenzen je Sitzung

**Obergrenze je Sitzung in USD** legt fest, wie hoch das Kostenlimit beim
Einberufen höchstens sein darf. Standard sind 20 $, möglich sind 0,20 bis
100 $. Eine Beratung über die Schnittstellen hält sich an dieselbe Grenze
([Kapitel 10](10-kosten-und-grenzen.md)).

## Schnittstellen

Hier erzeugen Sie Schlüssel für Claude Code, Claude Desktop und eigene Skripte
und richten Webhooks ein, etwa für Make oder n8n. Ohne Schlüssel ist keine
Schnittstelle erreichbar. Die Schritte beschreibt
[Kapitel 13](13-schnittstellen.md).

## Favoriten

Favoriten setzen Sie nicht hier, sondern beim Besetzen mit dem Stern an einer
Figur ([Kapitel 4](04-rat-besetzen.md#favoriten)). Gespeichert werden sie
ebenfalls in `data/settings.json`, damit sie auf jedem Gerät gelten.

## In der Datei (für IT)

| Schlüssel in `data/settings.json` | Inhalt |
| --- | --- |
| `provider` | Gewählter Anbieter mit Modell und Zeitpunkt der Probefrage |
| `ack`, `acks`, `ackAt` | Bestätigte Empfänger (Anbieter und Modell) |
| `theme` | Raum: `tafel`, `konferenz`, `bruecke`, `buero`, `kaffee`, `elben`, `helden`, `schiff` oder `gericht` |
| `capUsd` | Obergrenze je Sitzung |
| `favorites` | Kennungen der Lieblingsfiguren |
| `apiKeys`, `webhooks` | Fingerabdrücke der Schlüssel (nie die Schlüssel selbst), Webhook-Adressen und Geheimnisse |

Die Datei schreibt der Server selbst. Ändern Sie sie nur bei angehaltenem
Server, sonst überschreibt er Ihre Änderung.

---

← [13 — Schnittstellen](13-schnittstellen.md) | [Inhalt](README.md) | [15 — Sicherung und Betrieb](15-sicherung-und-betrieb.md) →
