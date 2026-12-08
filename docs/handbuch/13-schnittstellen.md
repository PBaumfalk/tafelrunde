# 13 — Schnittstellen: MCP und REST-API (für IT)

Tafelrunde lässt sich auch aus anderen Programmen bedienen:

- **MCP** für Claude: Sie bitten Claude in Claude Code oder Claude Desktop,
  eine Beratung einzuberufen, und bekommen den Beschluss im Chat.
- **REST-API** für Skripte und Automationen, etwa aus Make, n8n oder einem
  eigenen Programm.

Beide brauchen die laufende Tafelrunde (`npm start`) und einen API-Schlüssel.
Es gelten dieselben Regeln wie in der Oberfläche: der bestätigte Anbieter,
die Obergrenze je Sitzung, „Namen schützen“. Jede Beratung erscheint wie
gewohnt im Saal und lässt sich dort live verfolgen.

## Schlüssel erzeugen

![Einstellungen → Schnittstellen: Schlüssel und Webhooks](../screenshots/schnittstellen.png)

1. **Einstellungen** öffnen, nach unten zu **Schnittstellen**.
2. Unter „Neuer Schlüssel für“ einen Namen eintragen, etwa „Claude Code am
   Laptop“, und **Schlüssel erzeugen** klicken.
3. Der Schlüssel (`tr_…`) erscheint **nur dieses eine Mal**, zusammen mit
   fertigen Befehlen zum Kopieren.

Neben dem Namen wählen Sie den Zugriff:

- **Voller Zugriff:** Beratungen starten, eingreifen, Protokoll schreiben, Beiräte speichern.
- **Nur lesen:** Beratungen, Beschlüsse, Wiedervorlagen und Exporte abrufen. Ein solcher
  Schlüssel startet nichts, ändert nichts und löst keine Kosten aus. Über MCP sieht Claude
  dann nur die lesenden Werkzeuge, die REST-API antwortet auf alles außer `GET` mit 403.

Gespeichert wird nur ein Fingerabdruck (SHA-256) in `data/settings.json`. Die
Liste zeigt, wann ein Schlüssel zuletzt benutzt wurde. **Zurückziehen** sperrt
ihn sofort. Nehmen Sie für jedes Programm einen eigenen Schlüssel.

## Claude Code

Im Terminal (den Befehl liefert die Einstellungsseite fertig):

```bash
claude mcp add --transport http tafelrunde http://127.0.0.1:4747/mcp \
  --header "Authorization: Bearer tr_…"
```

Danach in Claude Code zum Beispiel: „Beruf eine Tafelrunde mit Munger, Seneca
und der Bürovorsteherin ein: Soll ich das Angebot des Großmandanten annehmen?“

## Claude Desktop

In `claude_desktop_config.json` (Claude Desktop → Einstellungen → Entwickler →
Konfiguration bearbeiten) den Block von der Einstellungsseite einfügen:

```json
{
  "mcpServers": {
    "tafelrunde": {
      "command": "node",
      "args": ["/Pfad/zu/jedi-council/bin/tafelrunde-mcp.mjs"],
      "env": { "TAFEL_URL": "http://127.0.0.1:4747", "TAFEL_API_KEY": "tr_…" }
    }
  }
}
```

`bin/tafelrunde-mcp.mjs` ist eine kleine Brücke: Sie spricht MCP über
stdin/stdout und leitet alles an die laufende Tafelrunde weiter. Claude Desktop
neu starten.

## Die MCP-Werkzeuge

| Werkzeug | Was es tut |
| --- | --- |
| `besetzung_vorschlagen` | liest die Lage und schlägt bis zu fünf passende Mitglieder vor (ein Modellaufruf, wenige Cent) |
| `figuren_suchen` | Figuren nach Name, Blickwinkel oder Gruppe finden (liefert ids) |
| `beiraete_auflisten` | Ihre gespeicherten Beiräte |
| `beirat_speichern` | eine Besetzung unter einem Namen speichern, etwa „Kanzleirat“ |
| `aehnliche_beschluesse` | frühere Beschlüsse zu einer ähnlichen Lage, mit Ergebnis (ohne Modellaufruf) |
| `kosten_schaetzen` | Kostenspanne aus Mitgliedern und Runden |
| `beratung_starten` | Beratung mit Lage und Mitgliedern (oder einem Beirat) starten |
| `beratung_abwarten` | bis zu 55 Sekunden auf Neues warten, liefert neue Beiträge und den Stand |
| `beratung_lesen` | Stand, Meinungen, Strittiges, Beschluss; auf Wunsch der ganze Verlauf |
| `beratung_einwurf` | neue Information, Korrektur, Frage oder Antwort auf eine Rückfrage |
| `beratung_steuern` | beschließen, mit Annahme weitermachen, vertiefen, anhalten, fortsetzen |
| `beratungen_suchen` | Volltextsuche über frühere Beratungen |
| `protokoll_festhalten` | Entscheidung, Ergebnis, Wertung, Wiedervorlage eintragen |
| `wiedervorlagen_faellig` | Beschlüsse, deren Überprüfung fällig ist und die noch kein Ergebnis haben |
| `beschluss_exportieren` | Beschluss als Markdown-Dokument, auf Wunsch mit Debatte |

`beratung_starten` nennt außerdem frühere ähnliche Beschlüsse. Ein Morgen mit
Claude kann so aussehen: „Welche Wiedervorlagen sind fällig?“ Claude zeigt die
Beschlüsse, fragt, wie es ausgegangen ist, und trägt Ihre Antwort ins Protokoll ein.

Eine Beratung dauert einige Minuten. Claude ruft dazu mehrmals
`beratung_abwarten` auf. Stellt der Vorsitz eine Rückfrage, soll Claude sie nur
beantworten, wenn die Antwort aus dem Gespräch feststeht, und Sie sonst fragen.
Gelöscht werden kann über MCP nichts.

## REST-API

Basisadresse `http://127.0.0.1:4747/api/v1`, Schlüssel im Kopf
`Authorization: Bearer tr_…`. Die vollständige Beschreibung (OpenAPI 3.1)
steht ohne Schlüssel unter `/api/v1/openapi.json`.

| Methode und Pfad | Zweck |
| --- | --- |
| `GET /figures?q=&group=&kind=` | Figuren suchen |
| `GET /figures/{id}` | eine Figur mit Profil |
| `GET /councils` | gespeicherte Beiräte |
| `POST /councils` | Beirat speichern (`name`, `members`) |
| `POST /cast` | Besetzung vorschlagen (`question`) |
| `GET /similar?q=` | frühere ähnliche Beschlüsse |
| `GET /reviews?days=` | fällige Wiedervorlagen |
| `GET /estimate?members=&rounds=` | Kosten schätzen |
| `GET /consultations?q=` | Beratungen auflisten oder durchsuchen |
| `POST /consultations` | Beratung starten |
| `GET /consultations/{id}` | Stand; `?transcript=1` mit Verlauf |
| `GET /consultations/{id}/export` | Beschluss als Markdown; `?transcript=1` mit Debatte |
| `GET /consultations/{id}/wait?since=&timeout=` | warten, bis es Neues gibt (Long-Polling) |
| `GET /consultations/{id}/events` | Live-Stream (Server-Sent Events) |
| `POST /consultations/{id}/input` | Einwurf oder Antwort |
| `POST /consultations/{id}/command` | `decide`, `assume`, `deepen`, `pause`, `resume`, `budget` |
| `POST /consultations/{id}/journal` | Protokoll festhalten |
| `DELETE /consultations/{id}` | Beratung endgültig löschen |

Beispiel: starten und auf den Beschluss warten.

```bash
KEY=tr_…
curl -s -X POST http://127.0.0.1:4747/api/v1/consultations \
  -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" \
  -d '{"question":"Soll ich das Exklusivangebot des Großmandanten annehmen?","members":["munger","seneca","vorsteherin"]}'
# → {"consultation":{"id":"2026-12-06-…","seq":0,…}}

curl -s "http://127.0.0.1:4747/api/v1/consultations/2026-12-06-…/wait?since=0&timeout=30" \
  -H "Authorization: Bearer $KEY"
```

Jede Antwort enthält `seq` (Nummer des letzten Ereignisses) und `next.action`:
`wait` (weiter warten, mit `since=seq`), `answer` (Rückfrage offen, steht in
`next.questions`), `journal` (Beschluss steht), `resume` oder `budget`
(angehalten). Fehler kommen als `{"error": "…"}` mit passendem Statuscode,
etwa 409 mit `needsAck`, solange der Anbieter in der Oberfläche nicht bestätigt
ist.

## Benachrichtigungen (Webhooks)

Statt immer wieder nachzufragen, kann sich die Tafelrunde melden. Unter
**Einstellungen → Schnittstellen → Benachrichtigungen** eine Adresse eintragen,
etwa den Webhook eines Make- oder n8n-Szenarios, und wählen, wann:

- **der Beschluss steht** (erst nach einem etwaigen Minderheitsvotum),
- **der Vorsitz eine Rückfrage hat**,
- **eine Beratung anhält** (Kostengrenze, Abbruch, Fehler).

Jedes Ereignis wird je Adresse genau einmal gemeldet, bei Fehlern noch zweimal
wiederholt (nach 5 und 30 Sekunden). Die Nachricht ist ein `POST` mit JSON:

```json
{ "event": "beschluss", "label": "Beschluss steht", "delivery": "…", "sentAt": "…",
  "consultation": { "id": "…", "title": "…", "url": "…", "decision": { "recommendation": "…" }, "…": "…" } }
```

`consultation` hat dieselbe Form wie in der REST-API. Die Kopfzeile
`X-Tafelrunde-Signature: sha256=…` ist ein HMAC-SHA256 über den Text mit dem
Geheimnis (`whsec_…`), das beim Anlegen einmal angezeigt wird. Damit kann der
Empfänger prüfen, dass die Nachricht von Ihrer Tafelrunde kommt. **Testen**
schickt eine Probenachricht; die Liste zeigt, ob die letzte Zustellung geklappt hat.

Ein Webhook schickt Lage, Beschluss und Meinungen an die eingetragene Adresse,
bei Make oder n8n also an deren Server. Geschützte Namen sind dabei bereits
zurückübersetzt. Tragen Sie nur Adressen ein, denen Sie diese Inhalte anvertrauen.

## Sicherheit

- Ohne gültigen Schlüssel antworten `/api/v1` und `/mcp` mit 401, auch auf
  dem eigenen Rechner.
- Anfragen aus fremden Webseiten (anderer `Origin`) werden abgelehnt.
- Ist die Tafelrunde im Netzwerk erreichbar (`HOST=0.0.0.0`), gilt das auch für
  die Schnittstellen. Der Schlüssel ersetzt dort das Zugangstoken der
  Oberfläche. Geben Sie Schlüssel nicht weiter und ziehen Sie unbenutzte zurück.
- Was über die Schnittstellen hineinkommt, geht wie Ihre eigenen Eingaben an
  den eingerichteten Modellanbieter.

---

← [12 — Häufige Fragen](12-haeufige-fragen.md) | [Inhalt](README.md) | [14 — Räume und Einstellungen](14-raeume-und-einstellungen.md) →
