import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scriptedProvider } from '../lib/providers.mjs';

export function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'tafel-test-'));
}

// Ein einfacher, deterministischer Rat. opts steuert das Verhalten.
export function makeScript(opts = {}) {
  return async (tag, req) => {
    const s = req.session;
    switch (tag) {
      case 'frame':
        return {
          title: 'Teststelle', decision: 'Ob die Stelle offen bleibt oder ein Pilot startet.', premise_check: 'Engpass ist evtl. Prüfzeit.',
          bottleneck_hypothesis: 'Prüfzeit', options: [{ id: 'O1', label: 'Stelle offen', from_user: true }, { id: 'O2', label: 'KI-Pilot', from_user: true }],
          goals: ['Fälle bearbeiten'], deadline: '', room: '', reversibility: 'umkehrbar', stakes: opts.stakes || 'mittel', stakes_reason: '',
          assumptions: [{ id: 'A1', text: 'Annahme: 10 Fälle/Monat' }],
          open_questions: opts.ask ? [{ question: 'Wie viele Stunden Prüfzeit haben Sie?', why_it_could_flip: 'Kapazität' }] : []
        };
      case 'position':
        return { stance: `Haltung ${req.member.id}`, option_id: 'O2', recommendation: 'Pilot', reasoning: 'Weil.', key_claim: 'Prüfzeit ist knapp', would_change_mind_if: 'Messung', confidence: 'mittel', basis: req.member.kind === 'real' ? 'übertragen' : 'fiktiv', basis_note: '' };
      case 'moderate': {
        const modCount = s.events.filter((e) => e.type === 'chair').length + 1;
        if (opts.decideAt && modCount >= opts.decideAt) {
          return { remark: 'Wir sind uns einig.', cruxes: [], ledger: [], next: 'decide', steelman: { member_id: '', option: '', question: '' }, why_next: 'Konsens', expected_impact: 'niedrig', turns: [] };
        }
        const first = s.events.find((e) => e.type === 'position');
        const ids = s.members.map((m) => m.id);
        return {
          remark: `Runde ${modCount}`, cruxes: [{ id: 'K1', text: 'Prüfzeit', between: ids.slice(0, 2), status: 'offen' }],
          ledger: [{ id: 'P1', text: 'Gesamtes Neugeschäft', by: ids[0], status: 'aktiv', reason: '', event: first.id }],
          next: 'turns', steelman: opts.steelman && modCount === 1 ? { member_id: opts.steelman, option: 'O1', question: 'Stärkster Fall für O1?' } : { member_id: '', option: '', question: '' }, why_next: 'Streit', expected_impact: 'hoch',
          turns: [{ member_id: ids[1], respond_to: first.id, question: 'Ihr Einwand?' }, { member_id: ids[0], respond_to: first.id, question: 'Antwort?' }]
        };
      }
      case 'turn':
        return { move: 'widerspruch', responds_to: req.turn.respond_to, target_quote: 'x', text: `Beitrag ${req.member.id}`, stance: 'neu', position_changed: false, change_note: '', withdraws: '', basis: 'rolle', basis_note: '' };
      case 'decision': {
        const ev = s.events.filter((e) => e.type === 'turn').map((e) => e.id);
        return {
          recommendation: 'Pilot mit fünf Akten und Sozialversicherungsfachangestelltenausbildungsprüfung.', decisive: { text: 'Prüfzeit', sources: [ev[0] || 'E1', 'E999'] },
          alternative: { option: 'Stelle', why_not: 'niemand bewirbt sich', sources: [] }, open_tradeoff: '', first_step: 'Akten wählen', defer: [],
          binding_resource: 'Prüfzeit', failure_risk: { text: 'Fehlende Bescheide', sources: [] }, would_change_mind: 'Prüfzeit > 1h/Akte',
          experiment: { design: 'Fünf Akten', duration: '2 Wochen', success_criterion: '< 45 min' }, review: { when: 'in 4 Wochen', in_days: 28, signals: ['Prüfzeit'] },
          assumptions: [], user_input_effect: { text: '', sources: [] }, minority_member: opts.minority === false ? '' : s.members[1].id, minority_gist: 'Akten unvollständig', confidence: 'mittel'
        };
      }
      case 'cast':
        return { reading: 'Es geht um Kapazität und Prüfzeit.', seats: [
          { library_id: 'munger', contribution: 'Anreize prüfen' }, { library_id: 'vorsteherin', contribution: 'Ablauf im Büro' },
          { library_id: '', name: 'Die Pilotleiterin', epithet: 'misst alles', lens: 'Messung', contribution: 'Versuch planen' }] };
      case 'minority':
        return { text: 'Ich bleibe skeptisch.', would_accept_if: 'Checkliste' };
      default:
        throw new Error(`unerwarteter Tag ${tag}`);
    }
  };
}

export function provider(opts = {}, providerOpts = {}) {
  return scriptedProvider(makeScript(opts), providerOpts);
}

export const MEMBERS = ['munger', 'vorsteherin', 'picard'];
