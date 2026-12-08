# 11 — Datenschutz

## Was an das Modell geht

Je nach gewähltem Modell gehen Ihre Eingaben an Anthropic (Claude), OpenAI
(ChatGPT) oder Google (Gemini). Gesendet werden:

- Ihre Lage und alle Einwürfe, auch vertrauliche,
- die Profile der Mitglieder, auch eigene,
- den bisherigen Verlauf der Sitzung.

Vor der ersten Sitzung zeigt die Oberfläche den Empfänger und verlangt eine
Bestätigung, ebenso nach jedem Wechsel zu einem neuen Anbieter oder Modell. Die
Seite **Einstellungen** zeigt ihn jederzeit.

Ob der Anbieter Ihre Eingaben zum Training seiner Modelle nutzt, hängt vom Zugang ab:

| Modell | Training mit Ihren Eingaben |
| --- | --- |
| Claude über API-Schlüssel | nein |
| Claude über Ihr Claude-Konto | nach den Datenschutz-Einstellungen Ihres Kontos |
| ChatGPT über Ihr ChatGPT-Konto | ja, solange in ChatGPT unter Einstellungen → Datenkontrollen „Das Modell für alle verbessern“ eingeschaltet ist |
| Gemini mit privatem Google-Konto (kostenlos) | ja, Google nutzt Eingaben zur Verbesserung seiner Produkte und Modelle, sofern Sie nicht widersprechen |
| Gemini mit API-Schlüssel (bezahlt) | nein |

Für Beratungen mit Mandatsbezug: Training beim Anbieter ausschalten oder einen
bezahlten Zugang nutzen. Gemini mit kostenlosem Google-Konto ist dafür nicht geeignet.

## Namen schützen

Beim Einberufen gibt es das Feld **Namen schützen**. Tragen Sie dort durch
Komma getrennt ein, wer nicht im Klartext hinausgehen soll, etwa
„Frau Kowalczyk, Müller GmbH“. Vor jedem Modellaufruf ersetzt Tafelrunde diese
Namen durch Platzhalter wie „[Person A]“, auch in Ihren späteren Einwürfen. Die
Antworten des Modells übersetzt sie zurück, Sie lesen also wieder die echten
Namen. Die Zuordnung steht nur in der Sitzungsdatei auf Ihrem Rechner.

Grenzen: Ersetzt wird genau die eingetragene Schreibweise (Groß- und
Kleinschreibung egal). Spitznamen, Abkürzungen oder Umschreibungen („meine
Partnerin aus Köln“) erkennt das nicht. Tragen Sie Varianten einzeln ein.

## Vorschau vor dem Absenden

**Vorschau: was gesendet wird** beim Einberufen zeigt den Text des ersten
Aufrufs genau so, wie er den Rechner verlässt: die Anweisung an das Modell und
Ihre Lage, Platzhalter gelb markiert. In einer laufenden Sitzung zeigt
**Was gesendet wird** in der Seitenleiste das Dossier, das jeder weitere Aufruf
enthält. Eine Freigabe vor jedem einzelnen Aufruf gibt es nicht; eine Beratung
besteht aus 10 bis 25 Aufrufen, die aufeinander aufbauen.

> **Hinweis für Kanzleien:** Schildern Sie Mandatsfälle so, dass keine
> Mandanten erkennbar sind. Namen, Aktenzeichen und Gesundheitsdaten gehören
> nicht in die Lage. Ob Ihr Vertrag mit dem gewählten Anbieter (Anthropic,
> OpenAI oder Google) eine Verarbeitung von Mandantendaten erlaubt, klären Sie vorher.

## Was gespeichert wird

Nur auf Ihrem Rechner, im Ordner `data/`:

| Datei | Inhalt |
| --- | --- |
| `sessions/<id>.json` | Jede Sitzung mit Verlauf, Beschluss und Protokoll |
| `members.json` | Ihre eigenen Mitglieder |
| `councils.json` | Ihre gespeicherten Beiräte |
| `settings.json` | Ihre Bestätigung des Empfängers, Ihre Favoriten, die Kostenobergrenze, den Raum und die Fingerabdrücke Ihrer API-Schlüssel (nie die Schlüssel selbst), Webhook-Adressen und ihre Geheimnisse |

Im Browser (localStorage) liegt nur der Entwurf Ihrer Lage, solange Sie ihn
noch nicht abgeschickt haben. Diktieren schickt die Aufnahme an den Hersteller
Ihres Browsers (siehe Kapitel 3).

Eine Sitzung löschen Sie im Saal über das Papierkorbsymbol der Karte oder in
der Seitenleiste der Sitzung (siehe Kapitel 9); die Datei in `data/sessions/`
ist danach weg. Vorlesen nutzt die Sprachausgabe des Browsers, die auf den
meisten Systemen lokal arbeitet. Der API-Schlüssel steht nur in `.env` und
erreicht den Browser nie.

## Vertrauliche Einwürfe

Ein Einwurf der Art **Vertraulich** fließt in die Beratung ein. Der Rat darf ihn
berücksichtigen, zitiert ihn im Beschluss aber nicht wörtlich. Er geht trotzdem
an das Modell und steht in der Sitzungsdatei.

## Zugriff von außen

Standardmäßig hört der Server nur auf `127.0.0.1`. Andere Geräte erreichen ihn
nur, wenn Sie `HOST` ändern, und dann nur mit `TAFEL_TOKEN`. Ohne Token
startet der Server nicht und weist jede Anfrage ab, die nicht vom eigenen
Rechner kommt. Anfragen von fremden
Websites weist der Server ab.

---

← [10 — Kosten und Grenzen](10-kosten-und-grenzen.md) | [Inhalt](README.md) | [12 — Häufige Fragen](12-haeufige-fragen.md) →
