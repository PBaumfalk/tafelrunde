// OpenAPI-Beschreibung der REST-API /api/v1.
const ref = (n) => ({ $ref: `#/components/schemas/${n}` });
const ok = (schema, description = 'OK') => ({ description, content: { 'application/json': { schema } } });
const idParam = { name: 'id', in: 'path', required: true, schema: { type: 'string' }, description: 'id der Beratung, z. B. 2026-12-06-ab12cd34' };
const err = { 400: { description: 'Ungültige Eingabe' }, 401: { description: 'API-Schlüssel fehlt oder ist ungültig' }, 403: { description: 'Schlüssel darf nur lesen' }, 404: { description: 'Nicht gefunden' }, 409: { description: 'Kein Modell eingerichtet, Anbieter nicht bestätigt oder Beispielsitzung' } };

export function openApiSpec(baseUrl) {
  return {
    openapi: '3.1.0',
    info: {
      title: 'Tafelrunde API', version: '1.0.0',
      description: 'Beratungen starten, verfolgen und lesen. Jede Anfrage braucht einen API-Schlüssel aus „Einstellungen → Schnittstellen“: Authorization: Bearer tr_… . Eine Beratung kostet Modellaufrufe; es gelten die Kostenobergrenzen aus den Einstellungen.'
    },
    servers: [{ url: `${baseUrl}/api/v1` }],
    security: [{ bearer: [] }],
    paths: {
      '/': { get: { summary: 'Übersicht: Anbieter, Grenzen, Links', responses: { 200: ok({ type: 'object' }), ...err } } },
      '/figures': { get: { summary: 'Figuren suchen', parameters: [
        { name: 'q', in: 'query', schema: { type: 'string' }, description: 'Suchwörter (Name, Blickwinkel, Gruppe)' },
        { name: 'group', in: 'query', schema: { type: 'string', enum: ['unternehmer', 'kanzlei', 'unternehmen', 'it', 'krankenhaus', 'militaer', 'privat', 'zukunft'] } },
        { name: 'kind', in: 'query', schema: { type: 'string', enum: ['real', 'fiktiv', 'rolle'] } },
        { name: 'limit', in: 'query', schema: { type: 'integer', default: 25, maximum: 100 } }
      ], responses: { 200: ok({ type: 'object', properties: { total: { type: 'integer' }, figures: { type: 'array', items: ref('Figure') } } }), ...err } } },
      '/figures/{id}': { get: { summary: 'Eine Figur mit Profil', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: ok({ type: 'object' }), ...err } } },
      '/councils': {
        get: { summary: 'Gespeicherte Beiräte', responses: { 200: ok({ type: 'object' }), ...err } },
        post: { summary: 'Beirat speichern (gleicher Name überschreibt)', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['name', 'members'], properties: { name: { type: 'string' }, members: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 7 } } } } } }, responses: { 201: ok({ type: 'object' }, 'Gespeichert'), ...err } }
      },
      '/cast': { post: {
        summary: 'Besetzung vorschlagen (ein Modellaufruf)', description: 'Liest die Lage und schlägt bis zu fünf passende Mitglieder vor, jeweils mit ihrem Beitrag. Liefert außerdem frühere ähnliche Beschlüsse.',
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['question'], properties: { question: { type: 'string', minLength: 20 }, redact: { type: 'array', items: { type: 'string' } } } } } } },
        responses: { 200: ok({ type: 'object' }), ...err }
      } },
      '/similar': { get: { summary: 'Frühere ähnliche Beschlüsse (ohne Modellaufruf)', parameters: [{ name: 'q', in: 'query', required: true, schema: { type: 'string' } }], responses: { 200: ok({ type: 'object' }), ...err } } },
      '/reviews': { get: { summary: 'Fällige Wiedervorlagen', description: 'Beschlüsse, deren Überprüfung erreicht ist und für die noch kein Ergebnis festgehalten wurde. days > 0 nimmt auch die nächsten Tage dazu.', parameters: [{ name: 'days', in: 'query', schema: { type: 'integer', default: 0 } }], responses: { 200: ok({ type: 'object' }), ...err } } },
      '/estimate': { get: { summary: 'Kosten schätzen', parameters: [{ name: 'members', in: 'query', schema: { type: 'integer' } }, { name: 'rounds', in: 'query', schema: { type: 'integer' } }], responses: { 200: ok({ type: 'object' }), ...err } } },
      '/consultations': {
        get: { summary: 'Beratungen auflisten oder durchsuchen', parameters: [{ name: 'q', in: 'query', schema: { type: 'string' } }, { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } }], responses: { 200: ok({ type: 'object' }), ...err } },
        post: {
          summary: 'Beratung starten', description: 'Startet sofort und läuft im Hintergrund. Danach mit /wait verfolgen.',
          requestBody: { required: true, content: { 'application/json': { schema: ref('StartRequest') } } },
          responses: { 201: ok({ type: 'object', properties: { consultation: ref('Consultation') } }, 'Gestartet'), ...err }
        }
      },
      '/consultations/{id}': {
        get: { summary: 'Stand einer Beratung', parameters: [idParam, { name: 'transcript', in: 'query', schema: { type: 'boolean' }, description: 'ganzen Verlauf mitliefern' }, { name: 'since', in: 'query', schema: { type: 'integer' }, description: 'nur Ereignisse nach dieser Nummer (seq)' }], responses: { 200: ok({ type: 'object', properties: { consultation: ref('Consultation') } }), ...err } },
        delete: { summary: 'Beratung endgültig löschen', parameters: [idParam], responses: { 200: ok({ type: 'object' }), ...err } }
      },
      '/consultations/{id}/export': { get: { summary: 'Beschluss als Markdown', parameters: [idParam, { name: 'transcript', in: 'query', schema: { type: 'boolean' }, description: 'Debattenverlauf anhängen' }], responses: { 200: { description: 'text/markdown' }, ...err } } },
      '/consultations/{id}/wait': { get: {
        summary: 'Auf Neues warten (Long-Polling)', description: 'Antwortet, sobald es Ereignisse nach since gibt, die Beratung ruht (Rückfrage, Beschluss, angehalten) oder timeout Sekunden vergangen sind (höchstens 55).',
        parameters: [idParam, { name: 'since', in: 'query', schema: { type: 'integer', default: 0 } }, { name: 'timeout', in: 'query', schema: { type: 'integer', default: 25 } }],
        responses: { 200: ok({ type: 'object', properties: { consultation: ref('Consultation') } }), ...err }
      } },
      '/consultations/{id}/events': { get: { summary: 'Live-Stream (Server-Sent Events), jede Nachricht ist eine Consultation', parameters: [idParam], responses: { 200: { description: 'text/event-stream' }, ...err } } },
      '/consultations/{id}/input': { post: {
        summary: 'Einwurf oder Antwort auf eine Rückfrage', parameters: [idParam],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['text'], properties: {
          text: { type: 'string' }, to: { type: 'string', description: 'Figuren-id oder „rat“' },
          kind: { type: 'string', enum: ['fakt', 'korrektur', 'vertraulich', 'frage'], description: 'Bei einer offenen Rückfrage gilt der Einwurf automatisch als Antwort' }
        } } } } },
        responses: { 200: ok({ type: 'object' }), ...err }
      } },
      '/consultations/{id}/command': { post: {
        summary: 'Befehl an den Vorsitz', parameters: [idParam],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['cmd'], properties: {
          cmd: { type: 'string', enum: ['decide', 'assume', 'deepen', 'pause', 'resume', 'budget'] }, maxCostUsd: { type: 'number', description: 'nur bei budget: neues Kostenlimit' }
        } } } } },
        responses: { 200: ok({ type: 'object' }), ...err }
      } },
      '/consultations/{id}/journal': { post: {
        summary: 'Protokoll: Entscheidung, Ergebnis, Wertung, Wiedervorlage', parameters: [idParam],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: {
          decided: { type: 'string' }, outcome: { type: 'string' }, verdict: { type: 'string', enum: ['richtig', 'teilweise', 'falsch', ''] },
          reviewAt: { type: 'string', format: 'date' }, marks: { type: 'object', additionalProperties: { type: 'string', enum: ['richtig', 'teilweise', 'falsch'] } }
        } } } } },
        responses: { 200: ok({ type: 'object' }), ...err }
      } }
    },
    components: {
      securitySchemes: { bearer: { type: 'http', scheme: 'bearer', description: 'API-Schlüssel tr_…; Schlüssel „nur lesen“ erlauben ausschließlich GET (sonst 403)' } },
      schemas: {
        Figure: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' }, kind: { type: 'string' }, group: { type: 'string' }, epithet: { type: 'string' }, lens: { type: 'string' } } },
        StartRequest: { type: 'object', required: ['question'], properties: {
          question: { type: 'string', minLength: 15, description: 'Die Lage in eigenen Worten' },
          members: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 7, description: 'Figuren-ids, z. B. ["munger", "curie", "vorsteherin"]' },
          council: { type: 'string', description: 'Stattdessen: id oder Name eines gespeicherten Beirats' },
          maxRounds: { type: 'integer', minimum: 1, maximum: 8 }, maxCostUsd: { type: 'number', description: 'höchstens die Obergrenze aus den Einstellungen' },
          redact: { type: 'array', items: { type: 'string' }, description: 'Namen, die nur als Platzhalter an das Modell gehen' }
        } },
        Consultation: { type: 'object', properties: {
          id: { type: 'string' }, title: { type: 'string' }, url: { type: 'string' }, status: { type: 'string', enum: ['bereit', 'verdichtet', 'wartet', 'urteilt', 'berät', 'beschließt', 'beschlossen', 'angehalten', 'unterbrochen'] },
          statusText: { type: 'string' }, running: { type: 'boolean' }, resting: { type: 'boolean', description: 'läuft ohne Ihr Zutun nicht weiter' }, seq: { type: 'integer', description: 'Nummer des letzten Ereignisses, für since' },
          members: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' }, opinion: { type: 'string' }, changed: { type: 'boolean' } } } },
          next: { type: 'object', description: 'Was jetzt zu tun ist: wait, answer, journal, resume, budget' },
          decision: { type: ['object', 'null'] }, usage: { type: 'object' }, limits: { type: 'object' }, events: { type: 'array', items: { type: 'object' } }
        } }
      }
    }
  };
}
