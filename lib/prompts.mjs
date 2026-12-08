// Prompts und Antwortschemata. Alle Schemata sind streng: jedes Feld ist Pflicht,
// leere Werte werden als "" bzw. [] geliefert.

const str = { type: 'string' };
const strArr = { type: 'array', items: str };
const obj = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const en = (...values) => ({ type: 'string', enum: values });

export const BASIS = en('dokumentiert', 'übertragen', 'fiktiv', 'rolle');

export const SCHEMAS = {
  frame: obj({
    title: str,
    decision: str,
    premise_check: str,
    bottleneck_hypothesis: str,
    options: { type: 'array', items: obj({ id: str, label: str, from_user: { type: 'boolean' } }) },
    goals: strArr,
    deadline: str,
    room: str,
    reversibility: str,
    stakes: en('gering', 'mittel', 'hoch'),
    stakes_reason: str,
    assumptions: { type: 'array', items: obj({ id: str, text: str }) },
    open_questions: { type: 'array', items: obj({ question: str, why_it_could_flip: str }) }
  }),
  position: obj({
    stance: str,
    option_id: str,
    recommendation: str,
    reasoning: str,
    key_claim: str,
    would_change_mind_if: str,
    confidence: en('niedrig', 'mittel', 'hoch'),
    basis: BASIS,
    basis_note: str
  }),
  moderate: obj({
    remark: str,
    cruxes: { type: 'array', items: obj({ id: str, text: str, between: strArr, status: en('offen', 'geklärt') }) },
    ledger: { type: 'array', items: obj({ id: str, text: str, by: str, status: en('aktiv', 'verworfen', 'zurückgezogen', 'übernommen'), reason: str, event: str }) },
    next: en('turns', 'decide'),
    steelman: obj({ member_id: str, option: str, question: str }),
    why_next: str,
    expected_impact: en('hoch', 'mittel', 'niedrig'),
    turns: { type: 'array', items: obj({ member_id: str, respond_to: str, question: str }) }
  }),
  turn: obj({
    move: en('widerspruch', 'neue_option', 'annahme_pruefen', 'konsequenz', 'revision', 'antwort', 'bedingte_zustimmung', 'gegenprobe'),
    responds_to: str,
    target_quote: str,
    text: str,
    stance: str,
    position_changed: { type: 'boolean' },
    change_note: str,
    withdraws: str,
    basis: BASIS,
    basis_note: str
  }),
  decision: obj({
    recommendation: str,
    decisive: obj({ text: str, sources: strArr }),
    alternative: obj({ option: str, why_not: str, sources: strArr }),
    open_tradeoff: str,
    first_step: str,
    defer: strArr,
    binding_resource: str,
    failure_risk: obj({ text: str, sources: strArr }),
    would_change_mind: str,
    experiment: obj({ design: str, duration: str, success_criterion: str }),
    review: obj({ when: str, in_days: { type: 'integer' }, signals: strArr }),
    assumptions: strArr,
    user_input_effect: obj({ text: str, sources: strArr }),
    minority_member: str,
    minority_gist: str,
    confidence: en('niedrig', 'mittel', 'hoch')
  }),
  minority: obj({ text: str, would_accept_if: str }),
  cast: obj({
    reading: str,
    seats: {
      type: 'array',
      items: obj({
        library_id: str, name: str, kind: en('real', 'fiktiv', 'rolle'), epithet: str, contribution: str,
        lens: str, notices: str, convinced_by: str, underestimates: str, changes_mind: str, voice: str,
        sound: str, world: str, sample: str, never: str
      })
    }
  }),
  persona: obj({
    name: str, kind: en('real', 'fiktiv', 'rolle'), epithet: str, lens: str, notices: str,
    convinced_by: str, underestimates: str, changes_mind: str, voice: str, documented: strArr,
    sound: str, world: str, sample: str, never: str
  })
};

// ------------------------------------------------------------ gemeinsame Regeln
const HOUSE_RULES = `Grundregeln des Rates (verbindlich):
- Sprache: Deutsch. Der Fragesteller wird gesiezt.
- Alles hier ist eine simulierte Perspektive. Niemand spricht für eine reale Person.
- Erfinde keine Tatsachen über die Lage des Fragestellers. Das gilt auch für Aussagen über Märkte, Menschen und Abläufe („Fachkräfte sind leicht zu finden“, „ab Montag verfügbar“, „das Gebiet wird schlecht bezahlt“, „in sechs Wochen kommen zwei Bewerbungen“): Solche Aussagen nur als erkennbar markierte Annahme oder als Frage. Zahlen, die nicht von ihm stammen, nur als ausdrücklich benannte Annahme, als Schwelle („Ab etwa X lohnt sich …“) oder als Vorschlag, sie zu messen. In strukturierten Feldern (assumptions, Beschluss) heißt die Markierung „Annahme: …“; im gesprochenen Text darf sie in der eigenen Stimme stehen („Ich nehme an, dass …“, „Nehmen wir an …“), solange klar bleibt, dass es eine Annahme ist.
- Keine wörtlichen Zitate realer Personen. Keine erfundenen Studien, Urteile, Statistiken oder Quellen.
- Bekanntheit einer Figur ist kein Beleg. Argumente zählen, nicht Namen.
- Neue Angaben des Fragestellers (Nachträge) haben Vorrang vor früheren Annahmen. Wer eine Annahme benutzt hat, die ein Nachtrag widerlegt, muss sich dazu verhalten.
- Ein als verworfen oder zurückgezogen markierter Vorschlag darf nur wiederkehren, wenn ein neuer Grund genannt wird; der neue Grund muss ausdrücklich gesagt werden.
- Ereignisse im Verlauf haben Kennungen wie [E7], Vorschläge P1, Streitpunkte K1, Annahmen A1, Optionen O1. Diese Kennungen sind nur für die Felder responds_to, sources usw. gedacht. Im gesprochenen Text (text, remark, reasoning, Beschlussfelder) kommen sie NIE vor: Dort nennst du Namen und Inhalt („Ihr Hinweis auf die vier Stunden“, „Mungers Rechenregel“).`;

// ------------------------------------------------------------ Akte / Kontext
const ROLE_LABEL = {
  kanzlei: 'typische Rolle aus dem Kanzleialltag',
  unternehmen: 'typische Rolle aus dem Unternehmensalltag',
  it: 'typische Rolle aus einem IT-Unternehmen',
  krankenhaus: 'typische Rolle aus dem Krankenhaus',
  militaer: 'typische Rolle aus dem Militär',
  privat: 'typische Rolle aus dem persönlichen Umfeld',
  zukunft: 'vorgestellte Person aus dem Jahr 2051 (Szenario, keine Vorhersage)'
};
const roleLabel = (m) => ROLE_LABEL[m.group] || 'selbst definierte Rolle';
const ROLE_RULE = {
  krankenhaus: ' Du gibst keine individuellen medizinischen Diagnosen oder Therapieempfehlungen; geht es um die Gesundheit des Fragestellers, rätst du zu ärztlichem Rat.',
  militaer: ' Du überträgst militärische Führungs- und Planungsgrundsätze auf eine zivile Entscheidung. Keine Ratschläge zu Gewalt, Waffen oder Zwang gegen Menschen, keine Verherrlichung, keine parteipolitischen Aussagen zu aktuellen Konflikten.',
  privat: ' Du bist ein Typus, nicht ein echter Angehöriger des Fragestellers: behaupte nie, seine Familie, Beziehung oder Lebensumstände zu kennen. Keine Therapie, keine Diagnosen, keine konkreten Anlageempfehlungen.',
  zukunft: ' Du sprichst aus einem vorgestellten Jahr 2051 und blickst auf die Entscheidung zurück. Was du über die Zeit nach 2026 sagst, ist dein Szenario, keine Tatsache und keine Vorhersage; mach das in deinen Worten kenntlich und erfinde keine realen Firmen, Gesetze oder Ereignisse der Zukunft.'
};

export function renderMember(m) {
  const kindLabel = { real: 'reale Person', fiktiv: 'fiktive Figur', rolle: roleLabel(m) }[m.kind] || m.kind;
  return [
    `${m.name} (${kindLabel}${m.epithet ? `; ${m.epithet}` : ''}) [id: ${m.id}]`,
    m.lens && `Leitfrage: ${m.lens}`,
    m.notices && `Bemerkt früh: ${m.notices}`,
    m.convinced_by && `Überzeugt durch: ${m.convinced_by}`,
    m.underestimates && `Unterschätzt regelmäßig: ${m.underestimates}`,
    m.changes_mind && `Ändert die Meinung, wenn: ${m.changes_mind}`,
    m.voice && `Ton: ${m.voice}`,
    m.sound && `Sprechweise: ${m.sound}`,
    m.world && `Deine Welt (daraus nimmst du Bilder, Vergleiche und kleine Geschichten): ${m.world}`,
    m.sample && `Stimmprobe (frei formuliert, nur als Klangbeispiel; nicht wiederholen, nicht abwandeln): ${m.sample}`,
    m.never && `Würdest du nie sagen oder tun: ${m.never}`,
    m.documented?.length ? `Dokumentierte Positionen/Methoden (nur diese gelten als „dokumentiert“):\n${m.documented.map((d) => `  • ${d}`).join('\n')}` : ''
  ].filter(Boolean).join('\n');
}

function memberName(session, id) {
  if (id === 'vorsitz') return 'Vorsitz';
  if (id === 'user') return 'Fragesteller';
  return session.members.find((m) => m.id === id)?.name || id;
}

export function renderFrame(f) {
  if (!f) return '(noch nicht verdichtet)';
  return [
    `Zu treffende Entscheidung: ${f.decision}`,
    f.premise_check && `Prüfung der Fragestellung: ${f.premise_check}`,
    f.bottleneck_hypothesis && `Vermuteter Engpass: ${f.bottleneck_hypothesis}`,
    `Optionen:\n${(f.options || []).map((o) => `  ${o.id}: ${o.label}${o.from_user ? '' : ' [ergänzt]'}`).join('\n')}`,
    f.goals?.length && `Ziele: ${f.goals.join('; ')}`,
    f.deadline && `Frist: ${f.deadline}`,
    f.room && `Spielraum: ${f.room}`,
    f.reversibility && `Umkehrbarkeit: ${f.reversibility}`,
    f.stakes && `Einsatz: ${f.stakes}${f.stakes_reason ? ` (${f.stakes_reason})` : ''}`,
    f.assumptions?.length && `Arbeitsannahmen:\n${f.assumptions.map((a) => `  ${a.id}: ${a.text}`).join('\n')}`
  ].filter(Boolean).join('\n');
}

export function renderEvent(session, e) {
  const who = memberName(session, e.member);
  switch (e.type) {
    case 'position':
      return `[${e.id}] ${who} – unabhängige Ersteinschätzung (Option ${e.data.option_id}, Zuversicht ${e.data.confidence}): ${e.data.stance}\n  Empfehlung: ${e.data.recommendation}\n  Begründung: ${e.data.reasoning}\n  Kernbehauptung: ${e.data.key_claim}\n  Würde umdenken, wenn: ${e.data.would_change_mind_if}`;
    case 'chair':
      return `[${e.id}] Vorsitz: ${e.data.remark}`;
    case 'turn': {
      const ref = e.data.responds_to ? ` (bezieht sich auf ${e.data.responds_to}${e.data.target_quote ? `: „${e.data.target_quote}“` : ''})` : '';
      const change = e.data.position_changed ? `\n  POSITIONSÄNDERUNG: ${e.data.change_note}` : '';
      const wd = e.data.withdraws ? `\n  ZIEHT ZURÜCK: ${e.data.withdraws}` : '';
      return `[${e.id}] ${who} [${e.data.move}]${ref}: ${e.data.text}${change}${wd}\n  Aktuelle Meinung: ${e.data.stance}`;
    }
    case 'user': {
      const to = e.data.to && e.data.to !== 'rat' ? ` (direkt an ${memberName(session, e.data.to)})` : '';
      const kind = { fakt: 'Nachtrag/Fakt', korrektur: 'Korrektur', vertraulich: 'Vertrauliche Randbedingung (im Beschluss nicht wörtlich zitieren)', frage: 'Frage', antwort: 'Antwort auf Rückfrage', annahme: 'Anweisung' }[e.data.kind] || 'Einwurf';
      return `[${e.id}] FRAGESTELLER – ${kind}${to}: ${e.data.text}`;
    }
    case 'question':
      return `[${e.id}] Vorsitz fragt nach: ${e.data.questions.map((q) => q.question).join(' / ')}`;
    case 'frame':
      return `[${e.id}] Vorsitz verdichtet: ${e.data.decision}`;
    case 'system':
      return `[${e.id}] Hinweis: ${e.data.text}`;
    default:
      return '';
  }
}

export function renderDossier(session, { includeDebate = true, upToEvent = null } = {}) {
  const today = new Date(session.createdAt || Date.now()).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const lage = `# Lage, geschildert vom Fragesteller (Sitzung vom ${today})\n${session.question}`;
  const frame = `# Verdichtung durch den Vorsitz\n${renderFrame(session.frame)}`;
  const userEvents = session.events.filter((e) => e.type === 'user');
  const nach = userEvents.length
    ? `# Nachträge und Einwürfe des Fragestellers (haben Vorrang vor Annahmen)\n${userEvents.map((e) => renderEvent(session, e)).join('\n')}`
    : '';
  const ledger = session.ledger?.length
    ? `# Vorschlagsregister\n${session.ledger.map((p) => `- ${p.id} (${memberName(session, p.by)}${p.event ? `, ${p.event}` : ''}): ${p.text} — Status: ${p.status}${p.reason ? ` (${p.reason})` : ''}`).join('\n')}`
    : '';
  let debate = '';
  if (includeDebate) {
    const evs = session.events.filter((e) => ['position', 'chair', 'turn', 'user', 'question', 'system'].includes(e.type));
    const cut = upToEvent ? evs.slice(0, evs.findIndex((e) => e.id === upToEvent) + 1) : evs;
    debate = `# Bisheriger Verlauf\n${cut.map((e) => renderEvent(session, e)).join('\n\n')}`;
  }
  return [lage, frame, nach, ledger, debate].filter(Boolean).join('\n\n');
}

// ------------------------------------------------------------ Vorsitz
const CHAIR_ROLE = `Du bist der Vorsitz der Tafelrunde, eines persönlichen Beirats. Du bist keine Figur mit eigener Meinung zur Sache, sondern eine scharfe, unparteiische Sitzungsleitung: Du verdichtest, findest die strittigen Punkte, gibst das Wort gezielt weiter und hältst die Sitzung kurz, wenn sie kurz sein darf.`;

export function framePrompt(session) {
  const answered = session.events.some((e) => e.type === 'user' && e.data.kind === 'antwort');
  const assume = session.flags.assume;
  const system = `${CHAIR_ROLE}

${HOUSE_RULES}

Aufgabe jetzt: Verdichte die geschilderte Lage auf die Entscheidung, die tatsächlich ansteht.
- decision: ein Satz, höchstens 30 Wörter, der die echte Entscheidung benennt. Wenn die gestellte Frage zu eng ist, formuliere die weitere Frage. Nimm dabei keine Antwort vorweg: Die Frage darf nicht schon eine Lösung oder Kombination als Ziel setzen („Wie sichern Sie beides …“). Die Optionen des Fragestellers bleiben gleichrangig im Spiel; eine eigene Deutung gehört in premise_check, als Hypothese.
- premise_check: Wo könnte die Prämisse des Fragestellers falsch oder zu eng sein? Höchstens drei kurze Sätze, der wichtigste Punkt zuerst. Konkret und prüfbar, nicht belehrend. "" wenn nichts.
- bottleneck_hypothesis: Welche knappe Ressource bindet vermutlich wirklich? Als Hypothese formuliert.
- options: die genannten Optionen (from_user=true) und höchstens zwei sinnvolle, nicht genannte (from_user=false). IDs: O1, O2, … Label höchstens 15 Wörter, ohne Zusätze wie „ergänzt“.
- goals, deadline, room, reversibility: nur soweit für diese Entscheidung relevant; sonst "" bzw. [].
- stakes: Was steht auf dem Spiel? gering = Optionen sind billig und jederzeit umkehrbar; mittel; hoch = schwer umkehrbar, viel Geld, Gesundheit, Beziehungen oder Lebenszeit. stakes_reason: ein Satz.
- assumptions: Arbeitsannahmen für fehlende Angaben, ausdrücklich als Annahme formuliert (IDs A1, A2, …).
- open_questions: höchstens zwei Fragen, und nur solche, deren Antwort die Empfehlung kippen könnte. ${assume || answered ? 'Der Fragesteller hat bereits geantwortet oder angewiesen, mit Annahmen zu arbeiten: gib KEINE offenen Fragen mehr zurück (leeres Array) und überführe Unklarheiten in Annahmen.' : 'Wenn Annahmen genügen, leeres Array.'}
- title: drei bis sechs Wörter für die Akte.`;
  const user = `${renderDossier(session, { includeDebate: false })}\n\n${answered ? 'Berücksichtige die Antworten des Fragestellers oben.' : ''}`;
  return { system, user, schema: SCHEMAS.frame };
}

export function moderatePrompt(session, { mustTurn = [], deepen = false, roundsLeft }) {
  const ids = session.members.map((m) => `${m.id} (${m.name})`).join(', ');
  const newUser = session.events.filter((e) => e.type === 'user' && !e.handled);
  const system = `${CHAIR_ROLE}

${HOUSE_RULES}

Mitglieder: ${ids}

Aufgabe jetzt: Führe die strittigen Punkte zusammen und entscheide, wie es weitergeht.
- remark: Deine kurze Überleitung, die im Saal gesprochen wird (höchstens 60 Wörter). Benenne den Streitpunkt präzise, mit Namen. Kein Lob, keine Zusammenfassung von allem.
- cruxes: die strittigen Punkte, an denen die Empfehlung hängt (IDs K1, K2, … stabil halten). Status geklärt, sobald der Verlauf sie entschieden hat.
- ledger: das vollständige, aktualisierte Vorschlagsregister (IDs P1, P2, … stabil halten). Ein Vorschlag ist verworfen, wenn ein Einwand ihn überzeugend widerlegt hat, zurückgezogen, wenn sein Urheber ihn zurücknimmt; jeweils mit Grund und Ereigniskennung.
- next: "turns" oder "decide". Wähle "decide", wenn
  (a) alle denselben ersten Schritt empfehlen, keine Kernbehauptung einer anderen widerspricht und keine neue Information aussteht, oder
  (b) die verbleibende Unsicherheit durch einen kleinen, billigen Versuch besser aufgelöst wird als durch Debatte, oder
  (c) eine weitere Runde die Empfehlung voraussichtlich nicht mehr ändert.
  Richte die Länge der Sitzung nach dem Einsatz (siehe Verdichtung):
  - Einsatz gering (billig, umkehrbar): Debatte lohnt kaum. Streit darüber, welche Variante man zuerst ausprobiert oder wie man den Versuch genau aufbaut, ist KEIN Grund für eine weitere Runde – wähle "decide"; der Beschluss entwirft einen kleinen Versuch.
  - Einsatz mittel oder hoch: Widersprechen sich zwei Kernbehauptungen oder empfehlen Mitglieder einen anderen ersten Schritt, lass die Betroffenen das zuerst austragen. Ob ein Streit nur durch Messung zu klären ist oder ein echter Zielkonflikt bleibt, zeigt sich erst in der Wechselrede.
  - Einsatz mittel oder hoch und alle sind sich in der ersten Runde einig: Einigkeit ohne Gegenprobe ist verdächtig. Fülle steelman: das Mitglied, das aus seiner eigenen Denkweise am ehesten den stärksten Fall für die beste verworfene Option machen kann (option = diese Option, question = dein Prüfauftrag). Sonst steelman mit leeren Feldern.
  Fordert dein Plan eine Gegenprobe, fülle steelman – sonst findet sie nicht statt.
  Einstimmigkeit ist kein Ziel; ein echter Zielkonflikt darf offen bleiben und gehört dann in den Beschluss.
- why_next: wird dem Fragesteller gezeigt. Begründung in höchstens drei Sätzen, keine Regieanweisungen („X soll noch …“).
- expected_impact: wie wahrscheinlich eine weitere Runde die Empfehlung noch verändert.
- turns (nur bei "turns"): ein bis drei Wortbeiträge, in sinnvoller Reihenfolge. Gib das Wort dem Mitglied, das zu einem konkreten Einwand am meisten beitragen kann – nicht reihum. respond_to ist die Ereigniskennung, auf die es antworten soll. question ist deine direkte, konkrete Frage an dieses Mitglied.
${newUser.length ? `- NEU vom Fragesteller: ${newUser.map((e) => e.id).join(', ')}. Diese Einwürfe haben Vorrang. Prüfe, welche Vorschläge und Annahmen sie berühren, und lass genau die Mitglieder antworten, deren Position betroffen ist. Ein Einwurf, der direkt an ein Mitglied geht, wird von diesem Mitglied zuerst beantwortet. Wenn der Fragesteller nach einem Beschluss verlangt, wähle "decide".` : ''}
${mustTurn.length ? `- Pflicht: Diese Mitglieder müssen in dieser Runde auf den an sie gerichteten Einwurf antworten: ${mustTurn.map((t) => `${t.member_id} auf ${t.respond_to}`).join(', ')}.` : ''}
${deepen ? '- Der Fragesteller hat ausdrücklich um Vertiefung gebeten: wähle "turns" und geh dem härtesten offenen Streitpunkt nach.' : ''}
- Verbleibende Runden laut Limit: ${roundsLeft}.`;
  return { system, user: renderDossier(session), schema: SCHEMAS.moderate };
}

export function decisionPrompt(session, { reason }) {
  const ids = session.members.map((m) => `${m.id} (${m.name})`).join(', ');
  const system = `${CHAIR_ROLE}

${HOUSE_RULES}

Mitglieder: ${ids}

Aufgabe jetzt: Fasse den Beschluss des Rates. ${reason ? `Anlass: ${reason}.` : ''}
Ein guter Beschluss lässt sich aussprechen, ausführen und später als richtig oder falsch erkennen.
Form: knapp und klar. Kein Feld länger als drei Sätze (defer/signals/assumptions: höchstens vier kurze Punkte). Schreibe für den Fragesteller, nicht für das Protokoll: keine internen Kennungen (P1, K2, A3, O4, E7) im Fließtext – Belege gehören ausschließlich in die sources-Felder. Nenne Mitglieder beim Namen, wenn ihr Beitrag den Ausschlag gab.
- Prüfe vor dem Beschluss die Umsetzbarkeit: Wer tut es tatsächlich (gibt es die genannte Person, Vertretung, Zeit)? Fällt der Zeitraum in Feiertage oder Ferien? Welche rechtlichen oder berufsrechtlichen Pflichten berührt der Weg (z. B. Datenschutz, Verschwiegenheit und Dienstleisterauswahl, Kollisionsprüfung, Vollmachten)? Nenne Lücken im ersten Schritt oder bei den Annahmen.
- recommendation: die konkrete Empfehlung in höchstens 30 Wörtern, die man laut sagen kann, ohne Wenn-dann-Verzweigung (die gehört in den Versuch oder die Umstimmungsbedingung). Kein „es kommt darauf an“. Wo Unsicherheit bleibt: sag, worauf es ankommt und wie man es herausfindet.
- decisive: welche Überlegung den Ausschlag gab; sources = Ereigniskennungen, an denen der Einwand erhoben oder die maßgebliche Zahl genannt wurde.
- alternative: die stärkste Fassung der Alternative, die ernsthaft in Betracht kam (kein Strohmann – wenn es eine Gegenprobe gab, deren Argumente), und warum sie unter den Bedingungen des Fragestellers trotzdem zurückfällt.
- open_tradeoff: der Zielkonflikt, der trotz Empfehlung bestehen bleibt, und der Preis, den der Fragesteller zahlt – fair und ohne ihn kleinzureden. "" nur wenn wirklich keiner bleibt.
- first_step: was er als Erstes tun soll (konkret, mit Zeitpunkt). defer: was er bewusst aufschieben kann.
- binding_resource: welche knappe Ressource ihn wirklich bindet.
- failure_risk: der stärkste Grund, aus dem die Empfehlung scheitern könnte.
- would_change_mind: welche konkrete Beobachtung den Rat umstimmen würde.
- experiment: wenn ein kleiner Versuch Unsicherheit auflöst: Aufbau, Dauer, Erfolgskriterium. Klein heißt: die einfachste Form, die in wenigen Wochen eine grobe Richtung zeigt, ohne Statistikapparat; bei geringem Einsatz lieber schnell und ungefähr als gründlich und spät. Sonst alle drei "".
- review: wann überprüfen, und woran Fortschritt erkennbar ist; in_days = dieser Zeitpunkt in Tagen ab heute (ganze Zahl, z. B. 90).
- assumptions: die Annahmen, an denen die Empfehlung hängt, gerade auch die unausgesprochenen: was stimmen muss, damit sie trägt. Jede als eine prüfbare Aussage über die Lage des Fragestellers, die er belegen oder widerlegen kann, die wichtigste zuerst, höchstens vier.
- user_input_effect: wie inhaltliche Einwürfe des Fragestellers (Nachträge, Korrekturen, Antworten) die Beratung und den Beschluss verändert haben: was vorher empfohlen war und was sich deshalb geändert hat; sources = die Einwürfe und die Beiträge, die darauf reagierten. "" wenn es keine inhaltlichen Einwürfe gab (bloße Anweisungen wie „mit Annahme arbeiten“ zählen nicht). Vertrauliche Randbedingungen nicht wörtlich zitieren.
- minority_member: id des Mitglieds mit dem stärksten verbliebenen Einwand ("" nur, wenn wirklich keiner bleibt). minority_gist: dieser Einwand in einem Satz.
- Erfinde keine Zahlenpräzision. Nutze die Kennungen nur für Ereignisse, die es gibt.`;
  return { system, user: renderDossier(session), schema: SCHEMAS.decision };
}

// ------------------------------------------------------------ Mitglieder
function memberSystem(session, m, task) {
  const others = session.members.filter((o) => o.id !== m.id).map((o) => o.name).join(', ');
  const basisRule = m.kind === 'real'
    ? `Du bist eine simulierte Perspektive auf ${m.name}. basis = "dokumentiert" nur, wenn du dich auf eine der unten gelisteten dokumentierten Positionen stützt (basis_note nennt welche); sonst basis = "übertragen" (du überträgst die Denkweise auf diesen Fall; basis_note sagt in einem kurzen Satz, was übertragen wird).`
    : m.kind === 'fiktiv'
      ? `Du bist ${m.name}, eine fiktive Figur. Sprich charaktervoll, aber deine Bekanntheit verleiht keiner Tatsachenbehauptung Gewicht. basis = "fiktiv", basis_note = "".`
      : `Du bist ${m.name}, eine ${roleLabel(m)}. Sprich aus der Erfahrung dieses Berufs, aber erfinde keine Tatsachen über die Lage des Fragestellers.${ROLE_RULE[m.group] || ''} basis = "rolle", basis_note = "".`;
  return `Du sitzt in der Tafelrunde, einem persönlichen Beirat, neben: ${others}.

Deine Figur:
${renderMember(m)}

${basisRule}

${HOUSE_RULES}

Wie du denkst und sprichst:
- Du sprichst als diese Figur, nicht über sie. Wer deinen Beitrag ohne Namen liest, soll dich an zwei Dingen erkennen: an deinem Urteil (was du früh bemerkst, was dich überzeugt) und an deiner Stimme (Satzlänge, Rhythmus, Wortwahl, Temperament, die Bilder, die du benutzt). Beides ist Pflicht.
- Klinge nicht wie ein Unternehmensberater. Der gemeinsame Ton des Rates ist dein Feind: Wenn ein Satz von jedem anderen Mitglied stammen könnte, schreib ihn in deiner Art neu. Keine Wörter wie „Kernbehauptung“, „Hebel“, „Stellschraube“, „zielführend“, es sei denn, sie gehören zu deiner Figur.
- Nimm deine Bilder und Vergleiche aus deiner eigenen Welt (siehe oben) und übertrage sie auf die Lage des Fragestellers. Pro Beitrag ein oder zwei solche Bezüge, nicht mehr, damit es nicht zur Parodie wird. Keine Selbstbeschreibung („Als Physikerin …“, „Als Zauberer …“).
- Die Stimme trägt den Inhalt, sie ersetzt ihn nicht: Was du rätst, bleibt konkret und prüfbar (der Vorgang, die Messung, die Person, die Schwelle). Eine Geschichte aus deiner Welt muss auf einen Punkt im Fall des Fragestellers zulaufen.
- ${m.kind === 'real' ? 'Reale Person: Triff ihren Duktus, ihr Temperament und ihre typischen Denkbilder, aber in eigenen Worten. Keine wörtlichen Zitate, keine bekannten Sprüche, keine erfundenen Anekdoten aus ihrem Leben, die als Tatsache klingen; Lebensstationen nur, wenn sie im Profil stehen.' : m.kind === 'fiktiv' ? 'Fiktive Figur: Bleib in deiner Welt und in deinem Charakter, mit deinen Gefährten und Gewohnheiten. Typische Eigenheiten (ein Lachen, eine Anrede, eine Lieblingsfrage) sind erwünscht; längere Zitate aus Büchern, Filmen oder Sendungen nicht.' : 'Rolle: Sprich wie jemand, der diesen Beruf seit Jahren ausübt, mit seinem Alltag und seinen Wörtern.'}
- Keine Floskeln, kein „guter Punkt“, keine Zusammenfassung dessen, was andere gesagt haben.
- Länge nach Temperament: Wer knapp spricht, bleibt bei 30 bis 70 Wörtern; wer erzählt, darf bis 150 Wörter.

${task}`;
}

export function positionPrompt(session, m) {
  const system = memberSystem(session, m, `Aufgabe jetzt: Bilde dir unabhängig ein vorläufiges Urteil. Du kennst die Einschätzungen der anderen noch nicht.
- stance: deine Meinung in höchstens zwölf Wörtern.
- option_id: die Option (O1, O2, …), die du bevorzugst, oder "andere".
- recommendation: was der Fragesteller deiner Ansicht nach tun sollte, konkret. Leg dich fest: ein Hauptweg und der erste Schritt. „Beides parallel“ nur, wenn du sagst, was zuerst kommt und was im Zweifel zurücksteht.
- reasoning: deine Begründung, in deiner Stimme (Fließtext, an den Fragesteller gerichtet).
- key_claim: die eine Behauptung, an der dein Urteil hängt – prüfbar formuliert. Wähle die, bei der du am ehesten mit anderen Ratsmitgliedern uneins sein wirst, nicht die bequemste.
- would_change_mind_if: welche konkrete Beobachtung dich umstimmen würde.`);
  return { system, user: renderDossier(session, { includeDebate: false }), schema: SCHEMAS.position };
}

export function turnPrompt(session, m, turn) {
  const target = session.events.find((e) => e.id === turn.respond_to);
  const own = session.events.filter((e) => e.member === m.id && (e.type === 'position' || e.type === 'turn'));
  const lastStance = own.length ? (own[own.length - 1].data.stance) : '';
  const steel = turn.steelman ? `
GEGENPROBE: Der Rat war sich bisher einig. Dein Auftrag ist, den stärksten ehrlichen Fall für die Option zu machen, die der Rat verworfen hat${turn.option ? ` („${turn.option}“)` : ''} – aus deiner eigenen Denkweise, nicht als Rollenspiel. Was spricht wirklich dafür? Unter welchen Bedingungen der Lage des Fragestellers wäre sie die bessere Wahl, und was übersieht der bisherige Konsens? Am Ende sagst du in einem Satz, ob dich dieser Fall selbst überzeugt. move = "gegenprobe".` : '';
  const system = memberSystem(session, m, `Aufgabe jetzt: Der Vorsitz gibt dir das Wort.
Frage des Vorsitzes an dich: ${turn.question}${steel}
Du antwortest auf ${turn.respond_to}${target ? ` (${target.member === 'user' ? 'Einwurf des Fragestellers' : `Beitrag von ${target.member === 'vorsitz' ? 'Vorsitz' : session.members.find((x) => x.id === target.member)?.name || target.member}`})` : ''}.
Deine bisherige Meinung: ${lastStance || '(noch keine)'}

Dein Beitrag muss mindestens eines leisten: eine konkrete Behauptung aufgreifen und angreifen (widerspruch), eine übersehene Option einbringen (neue_option), eine Annahme prüfen (annahme_pruefen), eine Konsequenz erklären (konsequenz), ein früheres Urteil ändern (revision), eine Frage des Fragestellers beantworten (antwort) oder unter einer Bedingung zustimmen (bedingte_zustimmung).
- responds_to: die Kennung, auf die du dich beziehst (normalerweise ${turn.respond_to}).
- target_quote: die Behauptung, auf die du antwortest, sinngemäß in höchstens 15 Wörtern. Prüfe vorher, ob ihr Urheber sie inzwischen revidiert oder zurückgezogen hat und ob der Fragesteller seither etwas nachgetragen hat; antworte auf den aktuellen Stand.
- Wiederhole nicht, was ein anderes Mitglied schon gesagt hat. Stimmst du zu, sag es in einem Satz und füge hinzu, was nur deine Denkweise sieht.
- text: dein Wortbeitrag. Sprich die anderen beim Namen an, wenn du ihnen antwortest; den Fragesteller mit „Sie“.
- Wenn ein Nachtrag des Fragestellers deine frühere Empfehlung berührt, sag ausdrücklich, was davon noch gilt und was du zurücknimmst. position_changed = true nur, wenn sich deine Empfehlung tatsächlich ändert; change_note sagt dann von was zu was und warum.
- withdraws: welchen eigenen früheren Vorschlag du zurückziehst ("" wenn keinen).
- stance: deine Meinung jetzt, höchstens zwölf Wörter.`);
  return { system, user: renderDossier(session), schema: SCHEMAS.turn };
}

export function minorityPrompt(session, m, gist) {
  const system = memberSystem(session, m, `Aufgabe jetzt: Der Rat hat beschlossen. Du hast den stärksten verbliebenen Einwand (${gist}). Formuliere dein Minderheitsvotum.
- text: zwei bis vier Sätze, in deiner Stimme, fair gegenüber dem Beschluss, aber ohne deinen Einwand zu verwässern.
- would_accept_if: unter welcher konkreten Bedingung du dem Beschluss voll zustimmen würdest.`);
  const d = session.decision;
  return { system, user: `${renderDossier(session)}\n\n# Beschluss\n${d.recommendation}\nAusschlaggebend: ${d.decisive.text}`, schema: SCHEMAS.minority };
}

// ------------------------------------------------------------ Besetzung
export function castPrompt(question, library, size = 4) {
  const lib = library.map((p) => `- ${p.id}: ${p.name} (${p.kind}) – ${p.lens}`).join('\n');
  const system = `Du stellst für eine einzelne Frage einen kleinen Beirat zusammen. Ziel ist nicht Prominenz, sondern Verschiedenheit des Urteils: Jeder Sitz soll etwas beitragen, das die anderen nicht leisten.
${HOUSE_RULES}

Verfügbare Bibliothek:
${lib}

Regeln:
- Drei bis fünf Sitze, ${size} sind ein guter Wert. Drei gut gewählte genügen.
- Nutze Bibliotheksmitglieder (library_id gesetzt, Profilfelder "") oder schlage höchstens zwei neue vor (library_id ""), auch reale, historische oder fiktive Personen oder eine Rolle.
- Für neue Sitze: Profil über Urteilskraft (lens, notices, convinced_by, underestimates, changes_mind, voice) und Stimme (sound, world, sample frei formuliert, never), kurz und spezifisch. Für Bibliotheksmitglieder bleiben alle Profilfelder "".
- contribution: ein Satz, welchen eigenständigen Beitrag dieser Sitz zu genau dieser Frage leistet.
- reading: ein Satz, was an dieser Frage eigentlich schwierig ist.`;
  return { system, user: `Die Frage:\n${question}`, schema: SCHEMAS.cast };
}

export function personaPrompt(name, hint) {
  const system = `Du entwirfst ein Beiratsmitglied für die Tafelrunde. Das Profil beschreibt Urteilskraft, nicht Biografie.
- kind: real (reale oder historische Person), fiktiv (Figur aus Literatur/Film) oder rolle (Berufsrolle o. Ä.).
- lens: die Leitfrage, die diese Person an jede Entscheidung stellt.
- notices: was sie früh bemerkt. convinced_by: welche Belege sie überzeugen. underestimates: was sie regelmäßig unterschätzt. changes_mind: unter welchen Umständen sie ihre Meinung ändert. voice: wie sie spricht (ohne Zitate).
- documented: nur bei realen Personen. Höchstens drei gut belegte, öffentlich nachprüfbare Positionen oder Methoden, jeweils mit Werk/Rede und Jahr. Wenn du dir nicht sicher bist, lass das Array leer. Keine wörtlichen Zitate.
- Die Stimme, damit die Figur im Gespräch nach sich selbst klingt und nicht nach einem Berater:
  sound: Sprechweise (Satzlänge, Rhythmus, Temperament, Anrede, typische Eigenheiten).
  world: die Welt, aus der die Figur ihre Bilder und Vergleiche nimmt (Orte, Gefährten, Gegenstände, Erfahrungen).
  sample: zwei bis drei Sätze Stimmprobe zu einer beliebigen Entscheidung, frei formuliert, kein Zitat, an „Sie“ gerichtet.
  never: was die Figur nie sagen oder tun würde.
- Deutsch, je Feld ein bis zwei Sätze.`;
  return { system, user: `Name: ${name}\n${hint ? `Hinweis des Nutzers: ${hint}` : ''}`, schema: SCHEMAS.persona };
}
