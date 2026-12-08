# 4 — Den Rat besetzen

![Tafel einberufen](../screenshots/einberufen.png)

Die rechte Spalte der Seite **Tafel einberufen** hat vier Reiter.

## Auswahl

Hier stehen alle 500 kuratierten Figuren. Darunter sind 176 Rollen aus Kanzlei, Unternehmen, IT-Unternehmen, Krankenhaus, Militär und dem persönlichen Umfeld (von der Seniorpartnerin über den Spieß bis zu Ihnen selbst mit 80) und 25 Menschen aus dem Jahr 2051. Unter „Rollen“ grenzen Sie mit der zweiten Leiste auf einen Bereich ein; „Zukunft“ zeigt die Menschen aus 2051. Was diese sagen, ist ein Szenario, keine Vorhersage. Sie können

- nach Name oder Blickwinkel **suchen** („Risiko“, „Kunden“, „Zeit“),
- nach Art **filtern**: Alle, Favoriten, Historisch, Heute, Unternehmer,
  Fiktiv, Kritisch, Rollen,
- den **Steckbrief** öffnen: ein Klick auf Porträt, Namen oder „Steckbrief“.

**Berufen** setzt die Figur an den Tisch, **Am Tisch** zeigt, dass sie schon
sitzt. In der Mitte sehen Sie den runden Tisch mit allen Besetzten. Ein Klick
auf einen Namen unter dem Tisch öffnet den Steckbrief, das × daneben nimmt das
Mitglied wieder vom Tisch.

### Der Steckbrief

![Steckbrief von Gandalf: Leitfrage, wie er urteilt und wie er klingt](../screenshots/steckbrief.png)

Der Steckbrief zeigt eine Figur auf einem Blatt: Porträt, Art (historisch,
zeitgenössisch, fiktiv, Unternehmer, kritische Stimme), Lebensdaten oder Werk
und die Leitfrage, mit der sie jede Entscheidung prüft. Darunter steht, wie sie
**urteilt** (was sie früh bemerkt, was sie überzeugt, was sie unterschätzt, wann
sie umdenkt) und wie sie **klingt** (Sprechweise, Bilderwelt, eine frei
formulierte Stimmprobe, was sie nie sagen würde). Bei realen Personen folgen die
hinterlegten Positionen mit Werk und Jahr. Aus dem Steckbrief heraus können Sie
die Figur berufen oder als Favorit merken. Esc oder ein Klick daneben schließt
ihn.

### Favoriten

Der Stern bei einer Figur merkt sie als **Favorit** vor. Der Filter
**Favoriten** zeigt nur diese Figuren, die Zahl daneben sagt, wie viele es
sind. Favoriten speichert der Server in `data/settings.json`. Sie bleiben also
auch erhalten, wenn Sie den Browser wechseln.

## Vorschlag

Der Vorsitz liest Ihre Lage und schlägt eine Besetzung vor, die verschiedene
Blickwinkel abdeckt und sich gegenseitig herausfordert. Für jeden Sitz nennt er
den Grund. Fehlt ein Blickwinkel in der Auswahl, entwirft er ein neues Mitglied.
Der Vorschlag kostet einen Modellaufruf. **Einsetzen** übernimmt ihn.

## Gespeichert

Eine Besetzung, die Sie öfter brauchen, speichern Sie unter einem Namen, zum
Beispiel „Kanzleibeirat“. Ein Klick setzt sie wieder ein. Gibt es gespeicherte
Beiräte, setzt die Seite den ersten davon beim Öffnen schon ein.

## Neu

Hier legen Sie eigene Mitglieder an: eine Kollegin, einen Mentor, eine Figur,
die in der Auswahl fehlt. Geben Sie einen Namen und ein paar Stichworte ein
(„kennt meine Kanzlei seit 15 Jahren“). **Profil entwerfen** lässt das Modell
Urteilsprofil und Stimme vorschlagen. Sie können alles ändern, bevor Sie
speichern.

> **Hinweis:** Bei echten Menschen aus Ihrem Umfeld schreibt das Modell ein
> Profil aus Ihren Stichworten, nicht aus Wissen über die Person. Beschreiben Sie
> sie so, wie Sie sie erleben.

## Gute Besetzungen

- **Gegensätze an den Tisch.** Munger und Branson, Vader und Ernie: Wer sich
  widerspricht, deckt mehr auf als drei Gleichgesinnte.
- **Eine Stimme aus dem Alltag.** Die Bürovorsteherin fragt, wer es am Montag
  macht. Diese Frage fehlt Strategen oft.
- **Drei bis fünf.** Mehr Mitglieder kosten mehr und machen die Debatte
  unübersichtlich. Mehr als sieben Sitze sind nicht möglich. Ein Vorschlag des
  Vorsitzes hat höchstens fünf.

---

← [3 — Die erste Beratung](03-erste-beratung.md) | [Inhalt](README.md) | [5 — Figuren und Stimmen](05-figuren-und-stimmen.md) →
