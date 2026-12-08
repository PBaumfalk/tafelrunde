# 12 — Häufige Fragen

### Sprechen hier wirklich Marie Curie oder Warren Buffett?

Nein. Alle Beiträge schreibt ein Sprachmodell. Es überträgt die bekannte
Denkweise einer Person auf Ihre Lage. Wörtliche Zitate sind ausgeschlossen, und
jeder Beitrag einer realen Person zeigt, ob er auf einer dokumentierten Position
beruht oder eine Denkweise überträgt.

### Warum klingt Ernie wie Ernie und nicht wie ein Berater?

Jede Figur hat eine eigene Sprechweise, eine Bildwelt und eine Stimmprobe
([Kapitel 5](05-figuren-und-stimmen.md)). Ernie erzählt von Bert und der
Badewanne, Gandalf nennt Sie „mein Freund“, Vader spricht in Befehlen. Der Inhalt
bleibt trotzdem konkret.

### Ernie siezt mich. Warum?

Tafelrunde siezt Sie durchgehend, auch aus dem Mund fiktiver Figuren.

### Warum fragt der Vorsitz zurück, statt einfach loszulegen?

Weil eine fehlende Angabe die Empfehlung kippen könnte. Wollen Sie nicht
antworten, klicken Sie auf **Mit Annahme arbeiten**.

### Die Sitzung hängt. Was tun?

Klicken Sie auf **Anhalten** und dann auf **Fortsetzen**. Der laufende Schritt
wird wiederholt, es entstehen keine doppelten Beiträge. Nach einem Neustart des
Servers zeigt die Sitzung „Unterbrochen“. Auch dann hilft **Fortsetzen**.

### Kann ich eine alte Sitzung mit neuen Mitgliedern wiederholen?

Kopieren Sie die Lage in eine neue Sitzung. Bestehende Sitzungen behalten die
Profile, mit denen sie begonnen haben.

### Warum hat der Rat nur eine Runde gestritten?

Der Vorsitz hat den Einsatz als gering eingestuft oder alle Streitpunkte waren
geklärt. Mit **Vertiefen** erzwingen Sie weitere Runden.

### Wie viel kostet das?

Meist 0,80 bis 2,50 USD je Sitzung ([Kapitel 10](10-kosten-und-grenzen.md)).

### Funktioniert das ohne Internet?

Nein. Das Modell läuft bei Anthropic, OpenAI oder Google. Ohne Modell bleibt
nur die Beispielsitzung.

### Claude, ChatGPT oder Gemini: Welches soll ich nehmen?

Claude Opus 5.5 ist der Standard. Die Anweisungen der Tafelrunde wurden damit
entwickelt, und die Figuren klingen dort am treffendsten. ChatGPT ist eine gute
Wahl, wenn Sie schon ein ChatGPT-Abo haben. Gemini ist am wenigsten erprobt.
Wechseln geht jederzeit unter **Einstellungen → Modell**
([Kapitel 14](14-raeume-und-einstellungen.md#das-modell)).

### Ich habe ein Abo. Was bedeuten dann die Dollarbeträge?

Bei Claude Code, ChatGPT und Gemini rechnet der Anbieter über Ihr Abo ab. Die
Tafelrunde zeigt trotzdem einen Richtwert nach Listenpreis, damit Kostenlimit
und Obergrenze greifen. Ihr Abo hat eigene Nutzungsgrenzen
([Kapitel 10](10-kosten-und-grenzen.md)).

### Darf ich Mandatsfälle besprechen?

Nur so, dass keine Mandanten erkennbar sind, und nur mit einem Zugang, der Ihre
Eingaben nicht zum Training nutzt. Das Feld **Namen schützen** ersetzt
eingetragene Namen vor dem Versand durch Platzhalter. Lesen Sie vorher
[Kapitel 11](11-datenschutz.md).

### Ändert der Raum etwas an der Beratung?

Nein. Der Raum ändert Bild, Farben, Schrift, Papier und Siegel, nicht die
Mitglieder, den Ablauf oder den Text an das Modell
([Kapitel 14](14-raeume-und-einstellungen.md#die-neun-räume)).

### Kann ich die Tafelrunde vom Telefon aus nutzen?

Ja, im selben WLAN. Starten Sie mit `HOST=0.0.0.0` und einem `TAFEL_TOKEN`
([Kapitel 2](02-installation.md#vom-telefon-aus)). Die Oberfläche passt sich an
schmale Bildschirme an ([Kapitel 6](06-sitzung-verfolgen.md#auf-dem-telefon)).

### Kann Claude die Tafelrunde selbst einberufen?

Ja, über MCP aus Claude Code oder Claude Desktop. Sie bitten Claude um eine
Beratung und bekommen den Beschluss in den Chat
([Kapitel 13](13-schnittstellen.md)).

### Wie sichere ich meine Beratungen?

Kopieren Sie den Ordner `data/`. Mehr in
[Kapitel 15](15-sicherung-und-betrieb.md).

---

← [11 — Datenschutz](11-datenschutz.md) | [Inhalt](README.md) | [13 — Schnittstellen](13-schnittstellen.md) →
