// Tafelrunde – Oberfläche (ohne Framework, ohne Build).
const main = document.getElementById('main');
const toastEl = document.getElementById('toast');
let cleanup = () => {};
let STATUS = null;
let LIB = null;
let FAVS = new Set();

// ------------------------------------------------------------ Hilfen
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const initials = (name) => { const t = String(name).replace(/^(Die|Der|Das)\s+/, '').split(/\s+/); return (t[0][0] + (t.length > 1 ? t[t.length - 1][0] : (t[0][1] || ''))).toUpperCase(); };
const short = (m) => m.short || String(m.name).split(/\s+/).pop();
const fmtDate = (iso) => iso ? new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
const fmtUsd = (v) => `${(v || 0).toFixed(2).replace('.', ',')} $`;
const KIND = { real: 'reale Person', fiktiv: 'fiktive Figur', rolle: 'eigene Rolle' };
const ROLE_GROUPS = { kanzlei: 'Rolle aus der Kanzlei', unternehmen: 'Rolle aus dem Unternehmen', it: 'Rolle aus einem IT-Unternehmen', krankenhaus: 'Rolle aus dem Krankenhaus', militaer: 'Rolle aus dem Militär', privat: 'Rolle aus dem persönlichen Umfeld', zukunft: 'Mensch aus dem Jahr 2051' };
const kindOf = (m) => (m.kind === 'rolle' && ROLE_GROUPS[m.group]) || (KIND[m.kind] || m.kind);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const ICONS = {
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M7 7l10 10M17 7L7 17"/>',
  mic: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
  stamp: '<path d="M5 20h14M7 16h10l-1.2-4H8.2z"/><path d="M10 12V8.5a2 2 0 1 1 4 0V12"/>',
  layers: '<path d="M12 3.5l8.5 4.5-8.5 4.5L3.5 8z"/><path d="M3.5 12.5l8.5 4.5 8.5-4.5"/>',
  pause: '<path d="M9 5.5v13M15 5.5v13"/>',
  play: '<path d="M8 5.5l11 6.5-11 6.5z"/>',
  panel: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M14.5 4.5v15"/>',
  spark: '<path d="M12 3.5l1.9 5.3 5.3 1.9-5.3 1.9L12 17.9l-1.9-5.3-5.3-1.9 5.3-1.9z"/>',
  users: '<circle cx="9" cy="8.5" r="3.3"/><path d="M3 19.5a6 6 0 0 1 12 0"/><path d="M15.5 5.3a3.3 3.3 0 0 1 0 6.4M21 19.5a6 6 0 0 0-3.6-5.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/><path d="M10 11v5.5M14 11v5.5"/>',
  speaker: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.6-4.6"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/>'
};
const ic = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;

async function api(path, opts = {}) {
  const res = await fetch(`/api/${path}`, {
    method: opts.method || 'GET',
    headers: opts.body ? { 'Content-Type': 'application/json' } : {},
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data.error || `Fehler ${res.status}`); e.data = data; throw e; }
  return data;
}

function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => toastEl.classList.remove('show'), 3200);
}

async function loadStatus() {
  STATUS = await api('status');
  PORTRAITS = new Set(STATUS.portraits || []);
  $$('[data-nav="/einrichtung"]').forEach((a) => a.classList.toggle('warn', !STATUS.provider.live));
  applyTheme(STATUS.theme || 'tafel');
  return STATUS;
}

// ------------------------------------------------------------ Was man fragen könnte
// Laufen als Platzhalter durch das Eingabefeld im Saal. Bewusst gemischt: Kanzlei, Firma, Leben.
const ASK_IDEAS = [
  'Mein bester Mitarbeiter will 30 % mehr Gehalt, sonst geht er. Zahle ich oder lasse ich ihn ziehen?',
  'Ein Konkurrent bietet mir an, meine Kanzlei zu kaufen. Verkaufen, verhandeln oder ablehnen?',
  'Soll ich mit 52 noch einmal etwas ganz Neues anfangen?',
  'Unser größter Kunde macht 40 % vom Umsatz und drückt jedes Jahr die Preise. Was tun?',
  'Meine Eltern brauchen Pflege. Ziehe ich zu ihnen, oder holen wir sie zu uns?',
  'Ich habe zwei Jobangebote: sicher und langweilig gegen spannend und riskant.',
  'Soll ich einen KI-Assistenten für die ganze Kanzlei einführen, obwohl die Hälfte skeptisch ist?',
  'Mein Geschäftspartner und ich wollen in verschiedene Richtungen. Trennen wir uns?',
  'Ein Mandant schuldet uns 18.000 € und ist gleichzeitig unser Türöffner zu einer ganzen Branche.',
  'Sollen wir die Vier-Tage-Woche einführen, ohne die Gehälter zu kürzen?',
  'Ich bekomme ein Angebot, ein Jahr in Lissabon zu arbeiten. Die Familie ist geteilter Meinung.',
  'Wir könnten ein zweites Büro in einer anderen Stadt eröffnen. Jetzt oder in zwei Jahren?',
  'Mein Sohn will das Studium abbrechen und eine Firma gründen. Unterstütze ich ihn?',
  'Soll ich das Haus kaufen, obwohl die Zinsen hoch sind und ich in fünf Jahren vielleicht umziehe?',
  'Eine Kollegin wurde übergangen und spricht davon zu kündigen. Wie reagiere ich?',
  'Wir haben ein Produkt, das niemand kauft, aber alle loben. Weitermachen oder einstellen?',
  'Ich soll Vorsitzender im Verein werden. Ehre oder Zeitfalle?',
  'Ein Investor bietet 2 Mio. € für 30 % unserer Firma. Ist das fair?',
  'Wir müssen drei Stellen streichen. Wen, wie und wann sage ich es?',
  'Soll ich meinen Lebensgefährten heiraten, obwohl wir über Kinder uneins sind?',
  'Die Presse fragt nach einem Fehler, den wir gemacht haben. Schweigen, erklären oder entschuldigen?',
  'Ich arbeite 70 Stunden die Woche und verdiene gut. Wo fange ich an zu kürzen?',
  'Unsere Software ist alt, aber sie läuft. Neu bauen oder weiter flicken?',
  'Ein Freund bittet mich um 25.000 € Darlehen für sein Restaurant.',
  'Soll ich mich auf die Richterstelle bewerben oder in der Kanzlei bleiben?',
];

// Wechselnde Gremien am Tisch im Saal. Jede Runde zeigt, wie unterschiedlich man besetzen kann.
// [id, Name, Kurzname, Farbton]; Rollen mit Artikel im Namen werden im Satz dekliniert.
const DEMO_COUNCILS = [
  { name: 'Gemischte Runde', seats: [['curie', 'Marie Curie', 'Curie', 196], ['munger', 'Charlie Munger', 'Munger', 38], ['gandalf', 'Gandalf', 'Gandalf', 215], ['vorsteherin', 'Die Bürovorsteherin', 'Bürovorsteherin', 152], ['vader', 'Darth Vader', 'Vader', 345]] },
  { name: 'Kanzleirat', seats: [['seniorpartner', 'Der Seniorpartner', 'Seniorpartner', 30], ['richterin', 'Die Vorsitzende Richterin', 'Richterin', 262], ['steuerberater', 'Der Steuerberater', 'Steuerberater', 120], ['refa', 'Die ReFa', 'ReFa', 330], ['gegenanwalt', 'Der gegnerische Anwalt', 'Gegenanwalt', 0]] },
  { name: 'Brückencrew', seats: [['picard', 'Jean-Luc Picard', 'Picard', 352], ['spock', 'Spock', 'Spock', 200], ['data', 'Data', 'Data', 160], ['leia', 'Leia Organa', 'Leia', 280], ['ripley', 'Ellen Ripley', 'Ripley', 40]] },
  { name: 'Gründerbeirat', seats: [['jobs', 'Steve Jobs', 'Jobs', 240], ['buffett', 'Warren Buffett', 'Buffett', 80], ['cto', 'Die CTO', 'CTO', 180], ['cfo', 'Der Finanzchef', 'Finanzchef', 30], ['betriebsrat', 'Der Betriebsratsvorsitzende', 'Betriebsrat', 340]] },
  { name: 'Familienrat', seats: [['ehepartnerin', 'Die Partnerin', 'Partnerin', 330], ['mutter', 'Die Mutter', 'Mutter', 30], ['teenagerkind', 'Die Tochter', 'Tochter', 280], ['bestefreund', 'Der beste Freund', 'bester Freund', 150, ['Der beste Freund', 'dem besten Freund']], ['hund', 'Der Hund', 'Hund', 50]] },
  { name: 'Philosophenrunde', seats: [['sokrates', 'Sokrates', 'Sokrates', 43], ['seneca', 'Seneca', 'Seneca', 12], ['kant', 'Immanuel Kant', 'Kant', 259], ['aurel', 'Mark Aurel', 'Mark Aurel', 200], ['nietzsche', 'Friedrich Nietzsche', 'Nietzsche', 320]] },
  { name: 'Ermittlerrunde', seats: [['holmes', 'Sherlock Holmes', 'Holmes', 160], ['poirot', 'Hercule Poirot', 'Poirot', 284], ['marple', 'Miss Marple', 'Miss Marple', 145], ['columbo', 'Columbo', 'Columbo', 70], ['atticus', 'Atticus Finch', 'Atticus', 242]] },
  { name: 'Rat der Weisen', seats: [['gandalf', 'Gandalf', 'Gandalf', 215], ['aragorn', 'Aragorn', 'Aragorn', 131], ['samweis', 'Samweis Gamdschie', 'Sam', 92], ['dumbledore', 'Albus Dumbledore', 'Dumbledore', 268], ['yoda', 'Yoda', 'Yoda', 104]] },
  { name: 'Krisenstab', seats: [['churchill', 'Winston Churchill', 'Churchill', 14], ['merkel', 'Angela Merkel', 'Merkel', 230], ['lincoln', 'Abraham Lincoln', 'Lincoln', 158], ['mandela', 'Nelson Mandela', 'Mandela', 101], ['stabsfeldwebel', 'Der Stabsfeldwebel', 'Stabsfeldwebel', 60]] },
  { name: 'Blick aus dem Jahr 2051', seats: [['enkelin', 'Die Enkelin', 'Enkelin', 300], ['hundertjaehriger', 'Der Hundertjährige', '100-Jähriger', 40, ['Der Hundertjährige', 'dem Hundertjährigen']], ['investor2051', 'Der Investor von 2051', 'Investor', 200], ['historiker2051', 'Der Historiker', 'Historiker', 120], ['anwaeltin2051', 'Die Anwältin von 2051', 'Anwältin', 260]] },
  { name: 'Kapitänsrat', seats: [['nemo', 'Kapitän Nemo', 'Nemo', 190], ['haddock', 'Kapitän Haddock', 'Haddock', 209], ['ahab', 'Kapitän Ahab', 'Ahab', 0], ['fregattenkommandant', 'Der Fregattenkommandant', 'Kommandant', 50, ['Der Kommandant', 'dem Kommandanten']], ['ubootkommandantin', 'Die U-Boot-Kommandantin', 'U-Boot-Chefin', 150]] },
  { name: 'Erfinderwerkstatt', seats: [['davinci', 'Leonardo da Vinci', 'Leonardo', 29], ['lovelace', 'Ada Lovelace', 'Lovelace', 216], ['einstein', 'Albert Einstein', 'Einstein', 202], ['darwin', 'Charles Darwin', 'Darwin', 115], ['curie', 'Marie Curie', 'Curie', 300]] },
  { name: 'Klinikkonferenz', seats: [['pflegedirektorin', 'Die Pflegedirektorin', 'Direktorin', 190], ['intensivpflegerin', 'Die Intensivpflegerin', 'Pflegerin', 330], ['klinikseelsorgerin', 'Die Klinikseelsorgerin', 'Seelsorgerin', 60], ['nachtpfleger', 'Der Nachtpfleger', 'Nachtpfleger', 240], ['freud', 'Sigmund Freud', 'Freud', 72]] },
];

// „Die Richterin“ → nominativ „Die Richterin“, dativ „der Richterin“; Namen ohne Artikel bleiben.
function caseOf(seat, dative) {
  const [, name, shortName, , forms] = seat;
  if (forms) return forms[dative ? 1 : 0];
  const art = /^(Der|Die|Das)\s/.exec(name)?.[1];
  if (!art) return shortName;
  const map = dative ? { Der: 'dem', Die: 'der', Das: 'dem' } : { Der: 'Der', Die: 'Die', Das: 'Das' };
  return `${map[art]} ${shortName}`;
}

function stageScene(council, first = false) {
  const seats = council.seats.map(([id, name, shortName, hue]) => ({ id, name, short: shortName, hue }));
  // Drei ältere Fäden und ein aktueller, jedes Mal anders
  const pick = () => Math.floor(Math.random() * seats.length);
  const edges = [];
  for (let k = 0; k < 4; k += 1) {
    const a = pick(); let b = pick(); if (b === a) b = (a + 1 + Math.floor(Math.random() * (seats.length - 1))) % seats.length;
    edges.push({ eid: `d${k}`, from: seats[a].id, to: seats[b].id, hue: seats[a].hue, latest: k === 3 });
  }
  const last = edges[3];
  const from = council.seats.find((x) => x[0] === last.from), to = council.seats.find((x) => x[0] === last.to);
  const said = `${caseOf(from, false)} antwortet ${caseOf(to, true)}.`;
  return `<div class="stage-scene${first ? '' : ' again'}">${arcSvg(seats, { speaking: last.from, uid: 'hall', edges })}
    <p class="cap"><span class="stage-name">${esc(council.name)}</span> ${esc(said.charAt(0).toUpperCase() + said.slice(1))}${first ? ' Jede Linie über den Tisch ist ein Beitrag.' : ''}</p></div>`;
}

function stageRotator(box) {
  if (!box) return () => {};
  const order = [0, ...DEMO_COUNCILS.slice(1).map((_, i) => i + 1).sort(() => Math.random() - 0.5)];
  let i = 0; let timer = 0; let hover = false;
  const next = () => {
    if (hover || document.hidden) { timer = setTimeout(next, 1500); return; }
    i = (i + 1) % order.length;
    const swap = () => { box.innerHTML = stageScene(DEMO_COUNCILS[order[i]]); };
    if (reduced()) swap();
    else { box.classList.add('fading'); setTimeout(() => { swap(); box.classList.remove('fading'); }, 450); }
    timer = setTimeout(next, reduced() ? 10000 : 6500);
  };
  timer = setTimeout(next, 7000);
  const on = () => { hover = true; }, off = () => { hover = false; };
  box.addEventListener('mouseenter', on); box.addEventListener('mouseleave', off);
  return () => { clearTimeout(timer); box.removeEventListener('mouseenter', on); box.removeEventListener('mouseleave', off); };
}

// Tippt die Beispiele nacheinander in den Platzhalter. Hält an, sobald jemand schreibt oder das Feld fokussiert ist.
function ideaTicker(el) {
  const ideas = [...ASK_IDEAS].sort(() => Math.random() - 0.5);
  let i = 0; let timer = 0; let stopped = false;
  const busy = () => el.value || document.activeElement === el;
  const later = (fn, ms) => { clearTimeout(timer); if (!stopped) timer = setTimeout(fn, ms); };
  if (reduced()) {
    const swap = () => { if (!busy()) el.placeholder = ideas[i++ % ideas.length]; later(swap, 6000); };
    swap();
  } else {
    const type = (text, n = 0) => {
      if (busy()) return later(() => type(text, n), 600);
      el.placeholder = text.slice(0, n) + (n < text.length ? '▍' : '');
      if (n < text.length) return later(() => type(text, n + 1), 24 + Math.random() * 40);
      later(() => erase(text, text.length), 3200);
    };
    const erase = (text, n) => {
      if (busy()) { el.placeholder = text; return later(() => erase(text, n), 600); }
      el.placeholder = text.slice(0, n);
      if (n > 0) return later(() => erase(text, n - Math.max(1, Math.ceil(n / 14))), 16);
      i += 1; later(() => type(ideas[i % ideas.length]), 350);
    };
    el.placeholder = '';
    later(() => type(ideas[0]), 400);
  }
  // Fokus zeigt das ganze aktuelle Beispiel statt einer halben Zeile
  const onFocus = () => { if (!el.value) el.placeholder = ideas[i % ideas.length]; };
  el.addEventListener('focus', onFocus);
  return () => { stopped = true; clearTimeout(timer); el.removeEventListener('focus', onFocus); };
}

// ------------------------------------------------------------ Räume
// Der Raum ändert nur das Bild: Farben, Schrift, Raumbild, Tisch, Papier und Siegel. Die Beratung bleibt dieselbe.
const THEME_KEY = 'tafel-raum';
let THEME = { id: 'tafel', name: 'Tafelrunde', convene: 'Tafel einberufen', table: '/art/table.jpg', group: 'Ihre Tafelrunde', of: 'der Tafelrunde', swatch: ['#120e0b'] };
function applyTheme(id) {
  const t = (STATUS?.themes || []).find((x) => x.id === id);
  if (t) THEME = t;
  const root = document.documentElement;
  if (THEME.id === 'tafel') delete root.dataset.theme; else root.dataset.theme = THEME.id;
  try { localStorage.setItem(THEME_KEY, THEME.id); } catch { /* privat */ }
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.content = THEME.swatch[0];
}

// ------------------------------------------------------------ Porträts und Haptik
// Gemalte Silhouetten (Higgsfield, ohne Gesichter). Eigene Mitglieder behalten ihre Initialen.
// Welche Porträts es gibt, meldet der Server (Ordner public/portraits).
let PORTRAITS = new Set(['vorsitz']);
// Zwei Größen: sm (256 px) für Tisch, Karten, Namensschilder; lg (640 px) für den Steckbrief.
const portrait = (id, size = 'sm') => (PORTRAITS.has(id) ? `/portraits/${size === 'lg' ? '' : 'sm/'}${id}.jpg?v=4` : '');
let clipSeq = 0;

// Kurzer Impuls auf Geräten mit Vibrationsmotor; respektiert reduzierte Bewegung.
const buzz = (pattern) => { if (!reduced() && navigator.vibrate) { try { navigator.vibrate(pattern); } catch { /* egal */ } } };
document.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.btn, [data-seat], .seg button, .tabs button, .person')) buzz(6);
}, { passive: true });

// ------------------------------------------------------------ Der runde Tisch
// Draufsicht: Tischplatte (gemalt), Vorsitz als Medaillon in der Mitte, Sitze ringsum.
// Ihr Platz ist immer unten. Antwortfäden laufen als Sehnen über die Platte.
// seats: [{id, name, short, hue, changed, stance}]
// opts: {speaking, empty, chairSpeaking, interactive, uid, edges:[{eid, from, to, hue, fresh, latest, kind, title}], showYou}
function arcSvg(seats, opts = {}) {
  const uid = `${opts.uid || 'a'}${++clipSeq}`;
  const all = [...seats, ...Array.from({ length: opts.empty || 0 }, () => null)];
  const n = all.length;
  const C = 320, RT = 196, RS = 262;
  const r = n <= 4 ? 46 : n <= 6 ? 40 : 34;
  const pos = all.map((_, i) => {
    const a = Math.PI / 2 + ((i + 1) * 2 * Math.PI) / (n + 1);
    return { x: C + RS * Math.cos(a), y: C + RS * Math.sin(a), a };
  });
  const you = { x: C, y: C + RS, r: 26 };
  const node = { vorsitz: { x: C, y: C, r: 40 }, user: you };
  seats.forEach((m, i) => { node[m.id] = { ...pos[i], r: r + 4 }; });

  const seen = {};
  const edges = (opts.edges || []).filter((e) => node[e.from] && node[e.to] && e.from !== e.to);
  const showYou = opts.showYou !== false;
  const edgeEls = edges.map((e) => {
    const a = node[e.from], b = node[e.to];
    const key = [e.from, e.to].sort().join('|');
    const k = (seen[key] = (seen[key] ?? -1) + 1);
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    // Sehne zur Tischmitte gezogen; Wiederholungen fächern sich auf
    const pull = 0.35 + (k % 4) * 0.14;
    const side = k % 2 ? 1 : -1;
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    const c = { x: mx + (C - mx) * pull + (-dy / len) * side * k * 10, y: my + (C - my) * pull + (dx / len) * side * k * 10 };
    const unit = (p, q) => { const ux = q.x - p.x, uy = q.y - p.y, l = Math.hypot(ux, uy) || 1; return { x: ux / l, y: uy / l }; };
    const ua = unit(a, c), ub = unit(b, c);
    const s = { x: a.x + ua.x * a.r, y: a.y + ua.y * a.r };
    const t = { x: b.x + ub.x * (b.r + 3), y: b.y + ub.y * (b.r + 3) };
    const d = unit(c, t), p = { x: -d.y, y: d.x };
    const head = `${t.x},${t.y} ${t.x - d.x * 12 + p.x * 6},${t.y - d.y * 12 + p.y * 6} ${t.x - d.x * 12 - p.x * 6},${t.y - d.y * 12 - p.y * 6}`;
    const cls = `edge${e.fresh ? ' fresh' : ''}${e.latest ? ' latest' : ''}${e.kind === 'user' ? ' from-user' : ''}`;
    return `<g class="${cls}" data-edge="${esc(e.eid)}" data-jump="${esc(e.eid)}" style="--eh:${e.hue}">
      <path class="hit" d="M ${s.x} ${s.y} Q ${c.x} ${c.y} ${t.x} ${t.y}"/>
      <path class="thread" pathLength="1" d="M ${s.x} ${s.y} Q ${c.x} ${c.y} ${t.x} ${t.y}"/>
      <polygon class="tip" points="${head}"/>
      ${e.title ? `<title>${esc(e.title)}</title>` : ''}
    </g>`;
  }).join('');

  const label = (x, y, a, rr, text, cls = 'nm') => {
    // Namen radial nach außen; unten und oben direkt unter bzw. über dem Sitz
    const lx = x + Math.cos(a) * (rr + 18), ly = y + Math.sin(a) * (rr + 18);
    const anchor = Math.abs(Math.cos(a)) < 0.35 ? 'middle' : Math.cos(a) > 0 ? 'start' : 'end';
    const dy = Math.abs(Math.cos(a)) < 0.35 ? (Math.sin(a) > 0 ? 6 : -4) : 0;
    return `<text class="${cls}" x="${lx}" y="${ly + dy}" style="text-anchor:${anchor}">${esc(text)}</text>`;
  };

  const seatEls = all.map((m, i) => {
    const { x, y, a } = pos[i];
    if (!m) return `<g class="seat empty"><circle class="disc" cx="${x}" cy="${y}" r="${r}"/>${label(x, y, a, r, 'frei')}</g>`;
    const speaking = opts.speaking === m.id;
    const dim = opts.speaking && !speaking && opts.speaking !== 'all';
    const tag = opts.interactive ? `role="button" tabindex="0" aria-label="${esc(m.name)} direkt ansprechen" data-seat="${esc(m.id)}"` : `aria-label="${esc(m.name)}"`;
    const src = portrait(m.id);
    const face = src
      ? `<clipPath id="cp-${uid}-${i}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath><circle class="disc" cx="${x}" cy="${y}" r="${r}"/><image href="${src}" x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" clip-path="url(#cp-${uid}-${i})" preserveAspectRatio="xMidYMid slice"/>`
      : `<circle class="disc" cx="${x}" cy="${y}" r="${r}" style="fill:hsl(${m.hue} 30% 24%)"/><text x="${x}" y="${y}">${esc(initials(m.name))}</text>`;
    return `<g class="seat${speaking || opts.speaking === 'all' ? ' speaking' : ''}${dim ? ' dim' : ''}" ${tag} style="--h:${m.hue}">
      <g class="puck" style="transform-origin:${x}px ${y}px">
        <circle class="halo" cx="${x}" cy="${y}" r="${r + 6}"/>
        ${face}
        <circle class="ring" cx="${x}" cy="${y}" r="${r}"/>
      </g>
      ${label(x, y, a, r, short(m))}
      ${m.changed ? `<circle class="changed" cx="${x + r * 0.72}" cy="${y - r * 0.72}" r="7"><title>hat die Position geändert</title></circle>` : ''}
      <title>${esc(m.name)}${m.stance ? ` – ${esc(m.stance)}` : ''}</title>
    </g>`;
  }).join('');

  const wood = `<g class="wood-g"><clipPath id="tb-${uid}"><circle cx="${C}" cy="${C}" r="${RT}"/></clipPath>
    <image class="wood" href="${THEME.table}" x="${C - RT * 1.16}" y="${C - RT * 1.16}" width="${RT * 2.32}" height="${RT * 2.32}" clip-path="url(#tb-${uid})" preserveAspectRatio="xMidYMid slice"/></g>
    <circle cx="${C}" cy="${C}" r="${RT}" fill="url(#vig-${uid})"/>
    <circle class="rim" cx="${C}" cy="${C}" r="${RT}"/>`;
  const chair = opts.showChair === false ? '' : `<circle class="medal${opts.chairSpeaking ? ' speaking' : ''}" cx="${C}" cy="${C}" r="40"/><text class="medal-t" x="${C}" y="${C + 58}">Vorsitz</text>`;
  const youEl = showYou ? `<g class="you"><circle class="yd" cx="${you.x}" cy="${you.y}" r="${you.r}"/><text x="${you.x}" y="${you.y}">Sie</text></g>` : '';
  return `<svg class="arc" viewBox="-60 -40 760 ${showYou ? 670 : 664}" role="img" aria-label="Runder Tisch mit ${seats.length} ${seats.length === 1 ? 'Mitglied' : 'Mitgliedern'}${edges.length ? ` und ${edges.length} Antwortfäden` : ''}">
    <defs>
      <radialGradient id="vig-${uid}"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
      <radialGradient id="pool-${uid}"><stop offset="0" style="stop-color:var(--pool)" stop-opacity=".45"/><stop offset="1" style="stop-color:var(--pool)" stop-opacity="0"/></radialGradient>
    </defs>
    <circle cx="${C}" cy="${C + 14}" r="${RT + 10}" fill="#000" opacity=".55" style="filter:blur(14px)"/>
    ${wood}${chair}<g class="edges">${edgeEls}</g>${youEl}${seatEls}
  </svg>`;
}

// Kleiner Tisch für die Karten auf der Startseite
function miniArc(members) {
  const n = members.length, C = 48, RT = 22, RS = 36, uid = `m${++clipSeq}`;
  const dots = members.map((m, i) => {
    const a = Math.PI / 2 + ((i + 1) * 2 * Math.PI) / (n + 1);
    const x = C + RS * Math.cos(a), y = C + RS * Math.sin(a), src = portrait(m.id), rr = 9.5;
    return src
      ? `<clipPath id="${uid}-${i}"><circle cx="${x}" cy="${y}" r="${rr}"/></clipPath><image href="${src}" x="${x - rr}" y="${y - rr}" width="${2 * rr}" height="${2 * rr}" clip-path="url(#${uid}-${i})" preserveAspectRatio="xMidYMid slice"><title>${esc(m.name)}</title></image><circle cx="${x}" cy="${y}" r="${rr}" fill="none" stroke="hsl(${m.hue} 65% 58%)" stroke-width="1.4"/>`
      : `<circle cx="${x}" cy="${y}" r="8" fill="hsl(${m.hue} 45% 45%)"><title>${esc(m.name)}</title></circle>`;
  }).join('');
  return `<svg viewBox="0 0 96 96" aria-hidden="true"><clipPath id="${uid}-t"><circle cx="${C}" cy="${C}" r="${RT}"/></clipPath><image href="${THEME.table}" x="${C - RT * 1.16}" y="${C - RT * 1.16}" width="${RT * 2.32}" height="${RT * 2.32}" clip-path="url(#${uid}-t)" preserveAspectRatio="xMidYMid slice"/><circle cx="${C}" cy="${C}" r="${RT}" fill="none" style="stroke:rgb(var(--accent-rgb) / .6)" stroke-width="1"/>${dots}</svg>`;
}

const avatar = (m, cls = '') => {
  const src = portrait(m ? m.id : 'vorsitz', /\bsb-av\b/.test(cls) ? 'lg' : 'sm');
  if (src) return `<span class="av img ${m ? '' : 'chair-img'} ${cls}" style="--h:${m ? m.hue : 45};background-image:url(${src})" aria-hidden="true"></span>`;
  return m ? `<span class="av ${cls}" style="--h:${m.hue}" aria-hidden="true">${esc(initials(m.name))}</span>` : `<span class="av chair ${cls}" aria-hidden="true">V</span>`;
};

// ------------------------------------------------------------ Entwurf der Lage (Autospeicher)
const DRAFT_KEY = 'jc-draft';
const draft = {
  get() {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    try { const d = JSON.parse(raw); if (d && typeof d.text === 'string') return d.text.trim() ? d : null; } catch { /* alter Klartext */ }
    return raw.trim() ? { text: raw, at: '' } : null;
  },
  set(text) {
    if (String(text || '').trim()) localStorage.setItem(DRAFT_KEY, JSON.stringify({ text, at: new Date().toISOString() }));
    else localStorage.removeItem(DRAFT_KEY);
  },
  clear() { localStorage.removeItem(DRAFT_KEY); sessionStorage.removeItem('jc-handoff'); }
};
let flushDraft = () => {};
window.addEventListener('pagehide', () => flushDraft());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushDraft(); });

// Speichert mit kurzer Verzögerung, sofort beim Verlassen des Felds oder der Seite.
function autosave(el) {
  let t;
  const flush = () => { clearTimeout(t); draft.set(el.value); };
  el.addEventListener('input', () => { clearTimeout(t); t = setTimeout(flush, 600); });
  el.addEventListener('blur', flush);
  flushDraft = flush;
  return flush;
}

// Bietet einen ungesendeten Entwurf an, statt ihn stillschweigend einzusetzen.
function offerDraft(el, slot) {
  const d = draft.get();
  if (!d || el.value.trim() || !slot) return;
  const when = d.at ? new Date(d.at).toLocaleString('de-DE', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '';
  slot.innerHTML = `<div class="draft-offer" role="status">
    <span>Ungesendeter Entwurf${when ? ` vom ${esc(when)}` : ''}: „${esc(d.text.trim().slice(0, 90))}${d.text.trim().length > 90 ? ' …' : ''}“</span>
    <span class="draft-actions"><button type="button" class="btn small primary" data-draft="restore">Wiederherstellen</button><button type="button" class="btn small quiet" data-draft="drop">Verwerfen</button></span>
  </div>`;
  $('[data-draft="restore"]', slot).addEventListener('click', () => {
    el.value = d.text; slot.innerHTML = '';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.focus(); el.setSelectionRange(el.value.length, el.value.length);
  });
  $('[data-draft="drop"]', slot).addEventListener('click', () => { draft.clear(); slot.innerHTML = ''; el.focus(); });
  el.addEventListener('input', () => { if (el.value.trim()) slot.innerHTML = ''; }, { once: true });
}

// ------------------------------------------------------------ Diktieren (Web Speech API)
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
let MIC = null;
const micButton = () => SpeechRec ? `<button type="button" class="btn quiet mic" data-mic aria-pressed="false">${ic('mic')}<span>Diktieren</span></button>` : '';

function bindMic(btn, el, statusEl) {
  if (!btn || !SpeechRec) return;
  const label = (on) => { btn.setAttribute('aria-pressed', String(on)); btn.querySelector('span').textContent = on ? 'Stopp' : 'Diktieren'; btn.classList.toggle('live', on); };
  const say = (t) => { if (statusEl) statusEl.textContent = t; };
  btn.addEventListener('click', () => {
    if (MIC) { MIC.stop(); return; }
    const rec = new SpeechRec();
    rec.lang = 'de-DE'; rec.continuous = true; rec.interimResults = true;
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const t = r[0].transcript.trim();
        if (!t) continue;
        if (r.isFinal) {
          const base = el.value.replace(/\s+$/, '');
          el.value = base ? `${base} ${t}` : t.charAt(0).toUpperCase() + t.slice(1);
          el.dispatchEvent(new Event('input', { bubbles: true }));
        } else interim += `${t} `;
      }
      say(interim ? `… ${interim.trim()}` : 'Ich höre zu. Sprechen Sie einfach weiter.');
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast('Das Mikrofon ist nicht freigegeben. Erlauben Sie es für diese Seite. Am Telefon braucht die Seite außerdem eine HTTPS-Adresse.');
      else if (e.error === 'no-speech') toast('Nichts gehört. Tippen Sie auf „Diktieren“ und sprechen Sie los.');
      else if (e.error === 'network') toast('Die Spracherkennung ist nicht erreichbar. Sie braucht eine Internetverbindung.');
      else if (e.error !== 'aborted') toast(`Diktieren abgebrochen (${e.error}).`);
    };
    rec.onend = () => { if (MIC === rec) MIC = null; label(false); say(''); };
    try { rec.start(); } catch (err) { toast(`Diktieren nicht möglich: ${err.message}`); return; }
    MIC = rec; label(true);
    say('Ich höre zu. Der Browser schickt die Aufnahme zur Erkennung an seinen Hersteller (Chrome: Google, Safari: Apple).');
  });
}

// ------------------------------------------------------------ Frühere Beschlüsse zu ähnlichen Lagen
function watchSimilar(el, slot) {
  if (!slot) return;
  let t, last = '';
  const verdictText = { richtig: 'Die Runde lag richtig', teilweise: 'Die Runde lag teilweise richtig', falsch: 'Die Runde lag falsch' };
  const run = async () => {
    const q = el.value.trim();
    if (q.length < 40) { slot.innerHTML = ''; last = ''; return; }
    if (q === last) return;
    last = q;
    let hits = [];
    try { ({ hits } = await api('similar', { method: 'POST', body: { q } })); } catch { return; }
    if (el.value.trim() !== q) return;
    slot.innerHTML = hits.length ? `<div class="similar" aria-live="polite">
      <p class="similar-h">Schon einmal ähnlich beraten</p>
      <ul>${hits.map((h) => `<li><a href="#/s/${esc(h.id)}">
        <span class="sim-title">${esc(h.title)}</span>
        <span class="sim-meta">Beschluss vom ${fmtDate(h.decidedAt || h.createdAt)}${h.verdict ? `. ${verdictText[h.verdict] || ''}` : ''}</span>
        <span class="sim-reco">${esc(h.recommendation)}</span>
        ${h.decided ? `<span class="sim-line"><b>Entschieden:</b> ${esc(h.decided)}</span>` : ''}
        ${h.outcome ? `<span class="sim-line"><b>Verlauf:</b> ${esc(h.outcome)}</span>` : ''}
      </a></li>`).join('')}</ul>
      <p class="hint">Ihr Entwurf bleibt gespeichert, wenn Sie einen früheren Beschluss öffnen.</p>
    </div>` : '';
  };
  el.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 700); });
  run();
}

// Annahmen, an denen der Beschluss hängt: offen oder belegt, vom Nutzer markiert.
function assumptionsBlock(list, checked, readOnly = false) {
  const clean = (t) => String(t).replace(/^\s*Annahme:\s*/i, '');
  const open = list.filter((a) => !checked.includes(a)).length;
  return `<div class="blk wide assumptions" id="assumptions">
    <h3>Annahmen, an denen es hängt</h3>
    <p class="assume-sum">${open ? `${open} von ${list.length} noch offen. ${readOnly ? '' : 'Markieren Sie, was belegt ist.'}` : 'Alle Annahmen sind belegt.'}</p>
    <ul>${list.map((a, i) => {
      const ok = checked.includes(a);
      return `<li class="${ok ? 'checked' : 'open'}"><span class="a-text">${esc(clean(a))}</span>${readOnly ? `<span class="a-state">${ok ? 'belegt' : 'offen'}</span>`
        : `<button type="button" class="a-state" data-assume="${i}" aria-pressed="${ok}" aria-label="${ok ? 'Als offen markieren' : 'Als belegt markieren'}: ${esc(clean(a))}">${ok ? '✓ belegt' : 'offen'}</button>`}</li>`;
    }).join('')}</ul>
  </div>`;
}

// ------------------------------------------------------------ Favoriten
async function toggleFav(id) {
  const had = FAVS.has(id);
  if (had) FAVS.delete(id); else FAVS.add(id);
  try {
    await api('favorites', { method: 'PUT', body: { ids: [...FAVS] } });
    if (LIB) LIB.favorites = [...FAVS];
    toast(had ? 'Aus den Favoriten genommen.' : 'Als Favorit gemerkt. Sie finden die Figur unter „Favoriten“.');
  } catch (err) {
    if (had) FAVS.add(id); else FAVS.delete(id);
    toast(`Favorit nicht gespeichert: ${err.message}`);
  }
}

// ------------------------------------------------------------ Steckbrief
// opts: { isOn, onToggle, onFav }  (ohne opts: nur lesen)
// Rückblick-Bilanz einer Figur, nur als Hinweis, kein Ranking.
function trackLine(m) {
  const t = LIB?.track?.[m.id];
  if (!t) return '';
  const n = t.richtig + t.teilweise + t.falsch;
  if (!n) return '';
  const parts = [t.richtig && `${t.richtig}× richtig`, t.teilweise && `${t.teilweise}× teilweise`, t.falsch && `${t.falsch}× daneben`].filter(Boolean);
  return `<p class="sb-track">${ic('check')}<span>In Ihren Rückblicken lag ${esc(short(m))} ${parts.join(', ')}${n < 3 ? '. Noch zu wenige Fälle für ein Urteil.' : '.'}</span></p>`;
}

function openProfile(m, opts = {}) {
  if (!m) return;
  let dlg = $('#steckbrief');
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'steckbrief'; dlg.className = 'steckbrief';
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    document.body.appendChild(dlg);
  }
  const row = (label, val, cls = '') => val ? `<dt>${label}</dt><dd${cls ? ` class="${cls}"` : ''}>${esc(val)}</dd>` : '';
  const real = m.kind === 'real';
  const era = real ? (m.era === 'historisch' ? 'Historische Person' : 'Zeitgenosse') : (m.kind === 'fiktiv' ? 'Fiktive Figur' : ROLE_GROUPS[m.group] || 'Eigene Rolle');
  const tags = [[era, ''], m.group === 'unternehmer' ? ['Unternehmer', ''] : null, m.critical ? ['Kritische Stimme', 'crit'] : null].filter(Boolean);
  const draw = () => {
    const on = opts.isOn ? opts.isOn() : false;
    const fav = FAVS.has(m.id);
    dlg.innerHTML = `<article class="sb-card" style="--h:${m.hue}" aria-labelledby="sb-name">
      <button type="button" class="sb-close" data-sb-close aria-label="Steckbrief schließen">${ic('x')}</button>
      <header class="sb-head">
        ${avatar(m, 'sb-av')}
        <div class="sb-id">
          <p class="sb-tags">${tags.map(([t, c]) => `<span${c ? ` class="${c}"` : ''}>${esc(t)}</span>`).join('')}</p>
          <h2 id="sb-name">${esc(m.name)}</h2>
          ${m.epithet ? `<p class="sb-epithet">${esc(m.epithet)}</p>` : ''}
        </div>
      </header>
      <p class="sb-lens">${esc(m.lens)}</p>
      ${trackLine(m)}
      <div class="sb-cols">
        <section><h3>Wie ${esc(short(m))} urteilt</h3><dl>
          ${row('Bemerkt früh', m.notices)}${row('Überzeugt durch', m.convinced_by)}${row('Unterschätzt', m.underestimates)}${row('Ändert die Meinung, wenn', m.changes_mind)}
        </dl></section>
        <section><h3>Wie ${esc(short(m))} klingt</h3><dl>
          ${row('Sprechweise', m.sound || m.voice)}${row('Bilder aus', m.world)}
          ${m.sample ? `<dt>Klingt etwa so</dt><dd class="sb-sample">${esc(m.sample)}<small>Frei formuliert, kein Zitat.</small></dd>` : ''}
          ${row('Würde nie', m.never)}
        </dl></section>
      </div>
      ${real ? `<section class="sb-doc"><h3>Belegte Positionen</h3>${m.documented?.length ? `<ul>${m.documented.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : '<p>Keine hinterlegt. Beiträge übertragen dann nur die Denkweise auf Ihren Fall.</p>'}
        <p class="sb-note">Simulierte Perspektive, keine Aussage der Person selbst.</p></section>` : ''}
      <footer class="sb-foot">
        ${opts.onToggle ? `<button type="button" class="btn ${on ? '' : 'primary'}" data-sb-toggle aria-pressed="${on}">${on ? `${ic('check')} Am Tisch, abberufen` : `${esc(short(m))} berufen`}</button>` : ''}
        <button type="button" class="btn fav-btn" data-sb-fav aria-pressed="${fav}">${ic('star')}<span>${fav ? 'Favorit' : 'Als Favorit merken'}</span></button>
        <button type="button" class="btn quiet" data-sb-close>Schließen</button>
      </footer>
    </article>`;
    $$('[data-sb-close]', dlg).forEach((b) => b.addEventListener('click', () => dlg.close()));
    const t = $('[data-sb-toggle]', dlg);
    if (t) t.addEventListener('click', () => { opts.onToggle(); draw(); $('[data-sb-toggle]', dlg)?.focus(); });
    $('[data-sb-fav]', dlg).addEventListener('click', async () => { await toggleFav(m.id); opts.onFav?.(); draw(); $('[data-sb-fav]', dlg)?.focus(); });
  };
  draw();
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}

// ---- Wiedervorlage: Hinweis in der Navigation
const todayIso = () => new Date().toISOString().slice(0, 10);
const fmtDay = (d) => d ? new Date(`${d}T12:00:00`).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
function setDueBadge(n) {
  $$('[data-nav="/"]').forEach((a) => {
    if (n) { a.dataset.due = String(n); a.setAttribute('aria-label', `Saal, ${n} ${n === 1 ? 'Beratung' : 'Beratungen'} zur Wiedervorlage`); }
    else { delete a.dataset.due; a.removeAttribute('aria-label'); }
  });
}

// ---- Vorlesen (Sprachausgabe des Browsers, kein zusätzlicher Dienst)
const TTS = window.speechSynthesis || null;
let READING = null;
function stopReading() {
  if (!READING) return;
  READING.stopped = true;
  TTS?.cancel();
  READING.onstop?.();
  READING = null;
}
function readAloud(parts, { onstart, onstop } = {}) {
  if (!TTS) return;
  stopReading();
  const voices = TTS.getVoices();
  const voice = voices.find((v) => /^de[-_]DE/i.test(v.lang) && /google|premium|enhanced|anna|petra|markus/i.test(v.name))
    || voices.find((v) => /^de[-_]DE/i.test(v.lang)) || voices.find((v) => /^de/i.test(v.lang)) || null;
  const run = { stopped: false, onstop };
  READING = run;
  const list = parts.map((t) => String(t || '').replace(/\s?\[?\bE\d+\b\]?/g, '').replace(/\s?\((?:[PKAO]\d+[,\s]*)+\)/g, '').replace(/\s+/g, ' ').trim()).filter(Boolean);
  let i = 0;
  const next = () => {
    if (run.stopped) return;
    if (i >= list.length) { READING = null; onstop?.(); return; }
    const u = new SpeechSynthesisUtterance(list[i++]);
    u.lang = 'de-DE';
    if (voice) u.voice = voice;
    u.rate = 1;
    u.onend = () => setTimeout(next, 650); // kurze Pause zwischen den Abschnitten
    u.onerror = () => { if (!run.stopped) { READING = null; onstop?.(); } };
    TTS.speak(u);
  };
  onstart?.();
  next();
}

// ---- Vorschau: was das Modell zu sehen bekommt
function showPreview(p) {
  let dlg = $('#preview');
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'preview'; dlg.className = 'preview';
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    document.body.appendChild(dlg);
  }
  const mark = (t) => esc(t).replace(/\[Person [A-Z]\d*\]/g, (m) => `<mark>${m}</mark>`);
  const chars = (p.system || '').length + (p.user || '').length;
  dlg.innerHTML = `<article class="pv-card" aria-labelledby="pv-h">
    <button type="button" class="sb-close" data-pv-close aria-label="Vorschau schließen">${ic('x')}</button>
    <h2 id="pv-h">Was gesendet wird</h2>
    <p class="pv-lead">${p.live === false ? 'Es ist kein Modell eingerichtet, also wird nichts gesendet. So sähe der Text aus' : `Genau dieser Text geht an ${esc(p.destination)}`}, rund ${(Math.round(chars / 100) / 10).toLocaleString('de-DE')} Tausend Zeichen.${p.system ? '' : ' Jeder weitere Aufruf dieser Sitzung enthält dieses Dossier, dazu die Anweisung für die jeweilige Figur.'}</p>
    ${p.redact?.length ? `<div class="pv-map"><h3>Geschützte Namen</h3><p>Beim Anbieter kommen nur die Platzhalter an. Die Zuordnung bleibt auf diesem Rechner.</p><ul>${p.redact.map((r) => `<li><mark>${esc(r.token)}</mark><span>${esc(r.name)}</span></li>`).join('')}</ul></div>`
      : '<p class="pv-hint">Es sind keine Namen geschützt. Tragen Sie beim Einberufen unter „Namen schützen“ ein, wer nicht im Klartext gesendet werden soll.</p>'}
    ${p.system ? `<h3>Anweisung an das Modell</h3><pre class="pv-text">${mark(p.system)}</pre>` : ''}
    <h3>${p.system ? 'Ihre Lage und der Rat' : 'Dossier der Sitzung'}</h3>
    <pre class="pv-text">${mark(p.user)}</pre>
    <footer class="sb-foot"><button type="button" class="btn" data-pv-close>Schließen</button></footer>
  </article>`;
  $$('[data-pv-close]', dlg).forEach((b) => b.addEventListener('click', () => dlg.close()));
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}

// ------------------------------------------------------------ Router
async function route() {
  cleanup(); cleanup = () => {};
  if (MIC) MIC.abort();
  if ($('#steckbrief')?.open) $('#steckbrief').close();
  if ($('#preview')?.open) $('#preview').close();
  stopReading();
  flushDraft(); flushDraft = () => {};
  document.body.classList.remove('daylight', 'in-room');
  const h = location.hash.slice(1) || '/';
  const navKey = h.startsWith('/s/') ? '/' : h;
  $$('[data-nav]').forEach((a) => { if (a.dataset.nav === navKey) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  try {
    if (!STATUS) await loadStatus();
    if ((h === '/' || h === '') && !STATUS.provider.chosen && !STATUS.provider.acknowledged && !sessionStorage.getItem('tafel-willkommen')) { sessionStorage.setItem('tafel-willkommen', '1'); location.hash = '#/einrichtung'; return; }
    if (h === '/' || h === '') await viewHall();
    else if (h === '/neu') await viewConvene();
    else if (h.startsWith('/s/')) { const [sid, sub] = h.slice(3).split('/'); await viewSession(decodeURIComponent(sid), { review: sub === 'rueckblick' }); }
    else if (h === '/einrichtung') await viewSetup();
    else main.innerHTML = `<div class="prose"><p class="empty">Diese Seite gibt es nicht. <a href="#/">Zur Startseite</a></p></div>`;
  } catch (err) {
    main.innerHTML = `<div class="prose"><div class="error-box">${esc(err.message)}</div></div>`;
  }
  main.focus({ preventScroll: true });
}
window.addEventListener('hashchange', () => { window.scrollTo(0, 0); route(); });

// ------------------------------------------------------------ Start
async function viewHall() {
  document.title = 'Tafelrunde';
  const { sessions, examples } = await api('sessions');
  const p = STATUS.provider;
  setDueBadge(sessions.filter((s) => s.due).length);
  const rec = (s, hit) => {
    const due = s.due;
    const state = s.example ? '<span class="chip accent">Beispielsitzung</span>'
      : s.status === 'beschlossen' ? (s.journal?.decided ? `<span class="chip ok">${s.journal?.outcome ? 'Ergebnis festgehalten' : 'Entscheidung festgehalten'}</span>` : '<span class="chip ok">Beschluss gefasst</span>')
        : s.status === 'wartet' ? '<span class="chip warn">Rückfrage offen</span>' : s.running ? '<span class="chip accent live"><span class="dot"></span>Runde tagt</span>'
          : s.status === 'unterbrochen' ? '<span class="chip fail">Unterbrochen</span>' : '<span class="chip">Offen</span>';
    return `<li class="record${due && !s.example ? ' is-due' : ''}" data-rec="${esc(s.id)}"><a href="#/s/${esc(s.id)}${due && !s.example ? '/rueckblick' : ''}">
      <span class="mini">${miniArc(s.members)}</span>
      <span class="body">
        <span class="rec-title">${esc(s.title)}</span>
        ${hit?.snippet ? `<span class="rec-hit"><b>${esc(hit.where)}:</b> ${esc(hit.snippet)}</span>` : `<span class="rec-rec">${esc(s.recommendation || s.question.slice(0, 180))}</span>`}
        <span class="rec-meta">${state}${s.journal?.verdict && !s.example ? `<span class="chip verdict-${esc(s.journal.verdict)}">${{ richtig: 'Lag richtig', teilweise: 'Lag teilweise richtig', falsch: 'Lag falsch' }[s.journal.verdict] || ''}</span>` : ''}${s.status === 'beschlossen' && s.openAssumptions && !s.example ? `<span class="chip warn">${s.openAssumptions} ${s.openAssumptions === 1 ? 'Annahme' : 'Annahmen'} offen</span>` : ''}<span>${fmtDate(s.createdAt)}</span>${s.reviewAt && !s.journal?.outcome && !s.example ? `<span class="${due ? 'due' : ''}">${ic('bell')}${due ? 'Wiedervorlage fällig' : `Wiedervorlage ${fmtDay(s.reviewAt)}`}</span>` : ''}</span>
      </span>
    </a>${s.example ? '' : `<details class="rec-del"><summary aria-label="Beratung „${esc(s.title)}“ löschen" title="Löschen">${ic('trash')}</summary><div class="rec-del-box"><p>Diese Beratung mit Verlauf, Beschluss und Protokoll endgültig löschen? Das lässt sich nicht rückgängig machen.</p><button type="button" class="btn small danger" data-delete="${esc(s.id)}">Endgültig löschen</button></div></details>`}</li>`;
  };
  const due = sessions.filter((s) => s.due);
  main.innerHTML = `<div class="home">
    <section class="hero">
      <div>
        <p class="wordmark">Tafelrunde</p>
        <h1>Worüber soll ${esc(THEME.group)} beraten?</h1>
        <p class="lead">Schildern Sie die Lage in ein paar Sätzen. Ihr Beirat urteilt zuerst unabhängig, streitet dann über die Punkte, an denen es hängt, und beschließt: was Sie morgen tun, was es kostet und welcher Einwand bleibt.</p>
        <form class="ask" id="ask">
          <textarea id="hq" rows="2" aria-label="Ihre Lage" placeholder="${esc(ASK_IDEAS[0])}"></textarea>
          <button class="btn primary lg" type="submit">${p.live ? esc(THEME.convene) : 'Modell einrichten'}</button>
        </form>
        <div id="hq-draft"></div>
        ${micButton() ? `<div class="mic-row">${micButton()}<span class="mic-status" id="hq-mic" aria-live="polite"></span></div>` : ''}
        <div class="ask-meta">
          ${p.live ? `<span class="chip">${ic('lock')}${esc(p.label)}</span><span>Ihre Eingaben gehen an ${esc(p.destination)}.</span>` : '<span class="chip warn">Noch kein Modell eingerichtet</span>'}
          ${examples.length ? `<a href="#/s/${esc(examples[0].id)}">Beispielsitzung ansehen</a>` : ''}
        </div>
      </div>
      <div class="hero-stage" id="stage">${stageScene(DEMO_COUNCILS[0], true)}</div>
    </section>
    ${due.length ? `<div class="sec-head"><h2 id="due-h">Zur Wiedervorlage</h2><span class="faint" id="due-n">${due.length}</span></div>
    <p class="due-lead">Für diese Beschlüsse ist der Überprüfungstermin erreicht. Halten Sie fest, was passiert ist, und sehen Sie, wer richtig lag.</p>
    <ul class="records" aria-labelledby="due-h">${due.map((s) => rec(s)).join('')}</ul>` : ''}
    <div class="sec-head"><h2 id="rec-h">Ihre Beratungen</h2><span class="faint" id="rec-n">${sessions.length || ''}</span>
      ${sessions.length ? `<label class="search"><span class="sr-only">Beratungen durchsuchen</span>${ic('search')}<input id="rec-q" type="search" placeholder="Volltext durchsuchen …" autocomplete="off"></label>` : ''}</div>
    <div id="rec-list">${sessions.length ? `<ul class="records" aria-labelledby="rec-h">${sessions.map((s) => rec(s)).join('')}</ul>` : '<p class="empty">Noch keine Beratung. Die erste beginnt mit einer Frage, bei der für Sie etwas auf dem Spiel steht.</p>'}</div>
    ${examples.length ? `<div class="sec-head"><h2 id="ex-h">Zum Ausprobieren</h2></div><ul class="records" aria-labelledby="ex-h">${examples.map(rec).join('')}</ul>` : ''}
  </div>`;
  // Volltextsuche
  const rq = $('#rec-q');
  let searchT = 0;
  let searchSeq = 0;
  const showAll = () => { $('#rec-list').innerHTML = `<ul class="records" aria-labelledby="rec-h">${sessions.map((s) => rec(s)).join('')}</ul>`; $('#rec-n').textContent = sessions.length; };
  rq?.addEventListener('input', () => {
    clearTimeout(searchT);
    const q = rq.value.trim();
    if (q.length < 2) { showAll(); return; }
    searchT = setTimeout(async () => {
      const seq = ++searchSeq;
      try {
        const { hits } = await api(`search?q=${encodeURIComponent(q)}`);
        if (seq !== searchSeq) return;
        $('#rec-n').textContent = `${hits.length} ${hits.length === 1 ? 'Treffer' : 'Treffer'}`;
        $('#rec-list').innerHTML = hits.length ? `<ul class="records" aria-labelledby="rec-h">${hits.map((h) => rec(h, h)).join('')}</ul>` : `<p class="empty">Keine Beratung enthält „${esc(q)}“. Alle Wörter müssen vorkommen.</p>`;
      } catch (e) { toast(e.message); }
    }, 220);
  });
  // Löschen (mit Rückfrage im aufgeklappten Feld)
  main.querySelector('.home').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-delete]');
    if (!b) return;
    b.disabled = true;
    try {
      await api(`sessions/${encodeURIComponent(b.dataset.delete)}`, { method: 'DELETE' });
      const i = sessions.findIndex((s) => s.id === b.dataset.delete);
      if (i >= 0) sessions.splice(i, 1);
      $$(`[data-rec="${CSS.escape(b.dataset.delete)}"]`).forEach((li) => li.remove());
      $('#rec-n').textContent = sessions.length || '';
      const nDue = sessions.filter((s) => s.due).length;
      setDueBadge(nDue);
      if ($('#due-n')) $('#due-n').textContent = nDue;
      if (!nDue) { $('#due-h')?.closest('.sec-head')?.nextElementSibling?.remove(); $('#due-h')?.closest('.sec-head')?.nextElementSibling?.remove(); $('#due-h')?.closest('.sec-head')?.remove(); }
      toast('Beratung gelöscht.');
    } catch (err) { b.disabled = false; toast(err.message); }
  });
  const hq = $('#hq');
  const grow = () => { hq.style.height = 'auto'; hq.style.height = `${Math.min(180, hq.scrollHeight)}px`; };
  const flush = autosave(hq);
  hq.addEventListener('input', grow);
  hq.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) $('#ask').requestSubmit(); });
  offerDraft(hq, $('#hq-draft'));
  bindMic($('.mic-row [data-mic]'), hq, $('#hq-mic'));
  grow();
  const stopIdeas = ideaTicker(hq);
  const stopStage = stageRotator($('#stage'));
  const prevCleanup = cleanup;
  cleanup = () => { stopIdeas(); stopStage(); prevCleanup(); };
  $('#ask').addEventListener('submit', (e) => {
    e.preventDefault();
    flush();
    if (hq.value.trim()) sessionStorage.setItem('jc-handoff', '1');
    location.hash = p.live ? '#/neu' : '#/einrichtung';
  });
}

// ------------------------------------------------------------ Tafel besetzen
async function viewConvene() {
  document.title = 'Tafelrunde einberufen – Tafelrunde';
  if (!LIB) LIB = await api('library');
  else { const fresh = await api('library'); LIB.custom = fresh.custom; LIB.track = fresh.track; }
  FAVS = new Set(LIB.favorites || []);
  const { councils } = await api('councils');
  const p = STATUS.provider;
  const st = {
    question: sessionStorage.getItem('jc-handoff') ? (draft.get()?.text || '') : '',
    selected: [],
    tab: councils.length ? 'beirat' : 'auswahl',
    suggestion: null,
    busy: false
  };
  const allPeople = () => [...LIB.library, ...LIB.custom];
  const isOn = (id) => st.selected.some((m) => m.id === id);
  if (councils.length) st.selected = councils[0].members.slice();
  else st.selected = LIB.defaultCouncil.map((id) => allPeople().find((m) => m.id === id)).filter(Boolean);

  main.innerHTML = `<div class="editor">
    <header class="bar">
      <a class="btn quiet icon" href="#/" aria-label="Zurück zur Startseite">${ic('back')}</a>
      <span class="title">${esc(THEME.convene)}</span>
      <span class="spacer"></span>
      <span class="hint" id="go-hint"></span>
      <button class="btn primary" id="go">${ic('users')} ${esc(THEME.convene)}</button>
    </header>
    <aside class="panel left" aria-label="Lage und Rahmen">
      <div class="pane">
        <label class="pane-title" for="q">Ihre Lage</label>
        <textarea id="q" class="input situation" placeholder="Was steht an, was bindet Sie, was befürchten Sie? Schreiben Sie es so, wie Sie es einer vertrauten Person erzählen würden.">${esc(st.question)}</textarea>
        <div id="q-draft"></div>
        ${micButton() ? `<div class="mic-row">${micButton()}<span class="mic-status" id="q-mic" aria-live="polite"></span></div>` : ''}
        <p class="hint">Der Vorsitz fragt nach, wenn eine Angabe die Empfehlung kippen könnte.</p>
        <div id="q-similar"></div>
      </div>
      <div class="pane">
        <span class="pane-title">Grenzen dieser Sitzung</span>
        <div class="two">
          <div class="field"><label for="lr" class="hint">Höchstens Runden</label><input id="lr" class="input" type="number" min="1" max="8" value="${STATUS.limits.maxRounds}"></div>
          <div class="field"><label for="lc" class="hint">Kostenlimit in USD</label><input id="lc" class="input" type="number" min="0.2" max="${STATUS.limits.capUsd}" step="any" value="${STATUS.limits.maxCostUsd}"></div>
        </div>
        <p class="estimate" id="est" aria-live="polite"></p>
        <p class="hint">Der Vorsitz schließt früher, sobald eine weitere Runde die Empfehlung voraussichtlich nicht mehr ändert. Ist das Kostenlimit erreicht, hält die Sitzung an. Obergrenze laut Einstellung: ${fmtUsd(STATUS.limits.capUsd)}.</p>
      </div>
      <div class="pane">
        <label class="pane-title" for="redact">Namen schützen</label>
        <textarea id="redact" class="input" rows="2" placeholder="z. B. Frau Kowalczyk, Müller GmbH, Dr. Weber"></textarea>
        <p class="hint">Durch Komma getrennt. Diese Namen gehen nur als Platzhalter wie „[Person A]“ an das Modell; die Antworten zeigen Ihnen wieder die echten Namen.</p>
        <button type="button" class="btn small" id="pv-btn">${ic('eye')} Vorschau: was gesendet wird</button>
      </div>
      <div class="pane">
        <span class="pane-title">Anbieter</span>
        <div class="provider-card notice" id="prov"></div>
      </div>
      <div class="pane" id="go-err" hidden></div>
    </aside>
    <section class="stage" aria-label="Sitzordnung">
      <div class="cast-sheet">
        <div id="cast-arc"></div>
      </div>
    </section>
    <aside class="panel right" aria-label="Mitglieder wählen">
      <div class="tabs" role="tablist">
        <button role="tab" data-tab="beirat">Gespeichert</button>
        <button role="tab" data-tab="vorschlag">Vorschlag</button>
        <button role="tab" data-tab="auswahl">Auswahl</button>
        <button role="tab" data-tab="eigen">Neu</button>
      </div>
      <div class="tabpanel" id="tabpanel" role="tabpanel"></div>
    </aside>
  </div>`;

  const q = $('#q');
  sessionStorage.removeItem('jc-handoff');
  autosave(q);
  q.addEventListener('input', () => { st.question = q.value; validate(); });
  offerDraft(q, $('#q-draft'));
  bindMic($('.mic-row [data-mic]'), q, $('#q-mic'));
  watchSimilar(q, $('#q-similar'));

  function renderProvider() {
    const el = $('#prov');
    el.classList.toggle('ok', Boolean(p.live && p.acknowledged));
    if (!p.live) {
      el.innerHTML = `<span class="label">Kein Modell eingerichtet</span><span>Ohne Modell kann die Runde nicht tagen. Unter <a href="#/einrichtung">Einrichtung</a> steht, wie Sie einen Anbieter verbinden.</span>`;
      return;
    }
    el.innerHTML = `<span class="hint">Ihre Eingaben gehen an</span>
      <span class="dest">${esc(p.destination)}</span>
      <label class="check"><input type="checkbox" id="ack" ${p.acknowledged ? 'checked disabled' : ''}>
        <span>${p.acknowledged ? 'Bestätigt. Lage, Einwürfe und die Profile der Mitglieder werden dorthin gesendet.' : 'Verstanden: Lage, Einwürfe und die Profile der Mitglieder werden an diesen Anbieter gesendet.'}</span></label>`;
    const ack = $('#ack');
    if (!p.acknowledged) ack.addEventListener('change', async () => {
      if (!ack.checked) return;
      STATUS.provider = (await api('ack', { method: 'POST' })).provider;
      Object.assign(p, STATUS.provider);
      renderProvider(); validate(); if (st.tab === 'vorschlag' || st.tab === 'eigen') renderTab();
    });
  }

  function renderArc() {
    const seats = st.selected.map((m) => ({ ...m }));
    updateEstimate();
    $('#cast-arc').innerHTML = arcSvg(seats, { empty: seats.length < 3 ? 3 - seats.length : 0, uid: 'cast', showYou: true })
      + `<p class="cast-caption">${seats.length ? `${seats.length} ${seats.length === 1 ? 'Sitz' : 'Sitze'} besetzt. Drei gut gewählte Mitglieder können genügen.` : 'Noch niemand am Tisch. Wählen Sie rechts, wer Platz nimmt.'}</p>
      ${seats.length ? `<div class="seated">${seats.map((m) => `<span class="chip"><button type="button" class="chip-name" data-profile="${esc(m.id)}" aria-label="Steckbrief von ${esc(m.name)}">${avatar(m, 'sm')}${esc(m.name)}</button><button type="button" data-unseat="${esc(m.id)}" aria-label="${esc(m.name)} vom Tisch nehmen">${ic('x')}</button></span>`).join('')}</div>` : ''}`;
    $$('#cast-arc [data-profile]').forEach((b) => b.addEventListener('click', () => showProfile(b.dataset.profile, allPeople)));
    $$('[data-unseat]').forEach((b) => b.addEventListener('click', () => {
      st.selected = st.selected.filter((m) => m.id !== b.dataset.unseat); renderArc(); renderTab(); validate();
    }));
  }

  function personCard(m, contribution) {
    const on = isOn(m.id);
    const fav = FAVS.has(m.id);
    return `<li class="person${on ? ' on' : ''}" style="--h:${m.hue}">
      <button type="button" class="av-btn" data-profile="${esc(m.id)}" aria-label="Steckbrief von ${esc(m.name)}">${avatar(m)}</button>
      <span class="who"><button type="button" class="who-name" data-profile="${esc(m.id)}">${esc(m.name)}</button>${m.critical ? ' <span class="crit-mark" title="Kritische Stimme" aria-label="kritische Stimme">⚑</span>' : ''}<small>${esc(kindOf(m))}${m.epithet ? `, ${esc(m.epithet)}` : ''}</small></span>
      <button class="btn small toggle" data-toggle="${esc(m.id)}" aria-pressed="${on}">${on ? `${ic('check')} Am Tisch` : 'Berufen'}</button>
      <span class="lens">${esc(m.lens)}</span>
      ${contribution ? `<p class="contrib">${esc(contribution)}</p>` : ''}
      <span class="person-foot">
        <button type="button" class="sb-link" data-profile="${esc(m.id)}">Steckbrief</button>
        <button type="button" class="fav-btn" data-fav="${esc(m.id)}" aria-pressed="${fav}" aria-label="${fav ? `${esc(m.name)} aus den Favoriten nehmen` : `${esc(m.name)} als Favorit merken`}">${ic('star')}<span>${fav ? 'Favorit' : 'Merken'}</span></button>
      </span>
    </li>`;
  }

  function toggleSeat(id, pool) {
    if (isOn(id)) st.selected = st.selected.filter((m) => m.id !== id);
    else {
      if (st.selected.length >= 7) return toast('Mehr als sieben Sitze machen die Runde langsamer, nicht klüger.');
      const m = pool().find((x) => x.id === id);
      if (m) st.selected.push(m);
    }
    renderArc(); renderTab(); validate();
  }

  function showProfile(id, pool) {
    const m = pool().find((x) => x.id === id) || st.selected.find((x) => x.id === id);
    openProfile(m, { isOn: () => isOn(id), onToggle: () => toggleSeat(id, pool), onFav: () => renderTab() });
  }

  function bindToggles(root, pool) {
    $$('[data-toggle]', root).forEach((b) => b.addEventListener('click', () => toggleSeat(b.dataset.toggle, pool)));
    $$('[data-profile]', root).forEach((b) => b.addEventListener('click', () => showProfile(b.dataset.profile, pool)));
    $$('[data-fav]', root).forEach((b) => b.addEventListener('click', async () => { await toggleFav(b.dataset.fav); renderTab(); }));
  }

  function renderTab() {
    $$('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === st.tab)));
    const el = $('#tabpanel');
    if (st.tab === 'auswahl') {
      const kinds = { alle: 'Alle', favoriten: `Favoriten${FAVS.size ? ` (${FAVS.size})` : ''}`, historisch: 'Historisch', heute: 'Heute', unternehmer: 'Unternehmer', fiktiv: 'Fiktiv', kritisch: 'Kritisch', rolle: 'Rollen', zukunft: 'Zukunft' };
      const roleSubs = { '': 'Alle Rollen', kanzlei: 'Kanzlei', unternehmen: 'Unternehmen', it: 'IT', krankenhaus: 'Krankenhaus', militaer: 'Militär', privat: 'Privat' };
      el.innerHTML = `<div class="lib-tools">
          <input id="lib-q" class="input" type="search" placeholder="Name oder Blickwinkel suchen …" aria-label="Mitglieder durchsuchen" value="${esc(st.search || '')}">
          <span class="seg" role="group" aria-label="Art">${Object.entries(kinds).map(([k, l]) => `<button type="button" data-kindf="${k}" aria-pressed="${(st.kindFilter || 'alle') === k}">${l}</button>`).join('')}</span>
          <span class="seg sub" role="group" aria-label="Bereich der Rollen" id="role-subs"${st.kindFilter === 'rolle' ? '' : ' hidden'}>${Object.entries(roleSubs).map(([k, l]) => `<button type="button" data-rolef="${k}" aria-pressed="${(st.roleFilter || '') === k}">${l}</button>`).join('')}</span>
        </div>
        <ul class="lib" id="lib-list"></ul>
        <p class="hint">Reale Personen sind simulierte Perspektiven. Jeder Beitrag zeigt, ob er sich auf eine dokumentierte Position stützt oder eine Denkweise auf Ihren Fall überträgt.</p>`;
      const list = () => {
        const q = (st.search || '').toLowerCase().trim();
        const kf = st.kindFilter || 'alle';
        const rf = st.roleFilter || '';
        const hits = allPeople().filter((m) => (kf === 'alle' || (kf === 'rolle' ? m.kind === 'rolle' && m.group !== 'zukunft' && (!rf || m.group === rf) : kf === 'zukunft' ? m.group === 'zukunft' : m.kind === kf) || (kf === 'unternehmer' && m.group === 'unternehmer') || (m.kind === 'real' && m.era === kf) || (kf === 'kritisch' && m.critical) || (kf === 'favoriten' && FAVS.has(m.id)))
          && (!q || [m.name, m.epithet, m.lens, m.notices].join(' ').toLowerCase().includes(q)));
        $('#lib-list').innerHTML = hits.length ? `<li class="hint">${hits.length} ${hits.length === 1 ? 'Figur' : 'Figuren'}</li>` + hits.map((m) => personCard(m)).join('') : (kf === 'favoriten' && !FAVS.size ? '<li class="hint">Noch keine Favoriten. Mit dem Stern bei einer Figur merken Sie sie hier vor.</li>' : '<li class="hint">Niemand passt zu dieser Suche. Unter „Neu“ können Sie die Person selbst anlegen.</li>');
        bindToggles($('#lib-list'), allPeople);
      };
      $('#lib-q').addEventListener('input', (e) => { st.search = e.target.value; list(); });
      $$('[data-kindf]', el).forEach((b) => b.addEventListener('click', () => {
        st.kindFilter = b.dataset.kindf;
        $$('[data-kindf]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        $('#role-subs').hidden = st.kindFilter !== 'rolle';
        list();
      }));
      $$('[data-rolef]', el).forEach((b) => b.addEventListener('click', () => {
        st.roleFilter = b.dataset.rolef;
        $$('[data-rolef]', el).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        list();
      }));
      list();
    } else if (st.tab === 'beirat') {
      el.innerHTML = `${councils.length ? `<ul class="lib">${councils.map((c) => `<li class="person" style="--h:230"><span class="av">${c.members.length}</span><span class="who">${esc(c.name)}<small>${c.members.map((m) => esc(short(m))).join(', ')}</small></span>
          <button class="btn small" data-use="${esc(c.id)}">Einsetzen</button>
          <details><summary>Entfernen</summary><button class="btn small" data-del="${esc(c.id)}" style="margin-top:8px">Beirat „${esc(c.name)}“ löschen</button></details></li>`).join('')}</ul>`
        : '<p class="hint">Noch kein Beirat gespeichert. Stellen Sie unter „Auswahl“ eine Besetzung zusammen und speichern Sie sie hier.</p>'}
        <div class="field"><label for="cn">Aktuelle Besetzung speichern als</label>
        <div style="display:flex;gap:8px"><input id="cn" class="input" placeholder="z. B. Kanzleibeirat"><button class="btn" id="save-c">Speichern</button></div></div>`;
      $$('[data-use]', el).forEach((b) => b.addEventListener('click', () => {
        st.selected = councils.find((c) => c.id === b.dataset.use).members.slice(); renderArc(); validate(); toast('Beirat eingesetzt.');
      }));
      $$('[data-del]', el).forEach((b) => b.addEventListener('click', async () => {
        await api(`councils/${b.dataset.del}`, { method: 'DELETE' });
        councils.splice(councils.findIndex((c) => c.id === b.dataset.del), 1); renderTab();
      }));
      $('#save-c').addEventListener('click', async () => {
        if (!st.selected.length) return toast('Erst Mitglieder berufen.');
        const r = await api('councils', { method: 'POST', body: { name: $('#cn').value || 'Mein Beirat', members: st.selected } });
        councils.push(r.council); renderTab(); toast(`Beirat „${r.council.name}“ gespeichert.`);
      });
    } else if (st.tab === 'vorschlag') {
      const sug = st.suggestion;
      el.innerHTML = `<p class="hint">Der Vorsitz liest Ihre Lage und schlägt eine Besetzung vor, bei der jeder Sitz etwas Eigenes beiträgt.</p>
        <div><button class="btn" id="suggest" ${!p.live || !p.acknowledged ? 'disabled' : ''}>${ic('spark')} ${sug ? 'Neu vorschlagen' : 'Besetzung vorschlagen'}</button></div>
        ${!p.live ? '<p class="hint">Dafür braucht es ein eingerichtetes Modell.</p>' : !p.acknowledged ? '<p class="hint">Bitte links zuerst bestätigen, an welchen Anbieter Ihre Eingaben gehen.</p>' : ''}
        ${sug ? `<p class="reading">${esc(sug.reading)}</p>
          <ul class="lib">${sug.seats.map((s) => personCard(s.member, s.contribution)).join('')}</ul>
          <div><button class="btn primary" id="take-all">Diese Besetzung übernehmen</button></div>` : ''}`;
      $('#suggest').addEventListener('click', async (ev) => {
        if (st.question.trim().length < 20) return toast('Schildern Sie zuerst Ihre Lage.');
        const b = ev.currentTarget;
        b.disabled = true; b.textContent = 'Der Vorsitz liest Ihre Lage …';
        try { st.suggestion = await api('cast', { method: 'POST', body: { question: st.question, redact: $('#redact')?.value || '' } }); } catch (e) { toast(e.message); }
        renderTab();
      });
      if (sug) {
        bindToggles(el, () => [...sug.seats.map((s) => s.member), ...allPeople()]);
        $('#take-all').addEventListener('click', () => { st.selected = sug.seats.map((s) => s.member); renderArc(); renderTab(); validate(); toast('Besetzung übernommen.'); });
      }
    } else if (st.tab === 'eigen') {
      el.innerHTML = `<form class="form-grid" id="pf">
        <p class="hint">Eine reale oder historische Person, eine fiktive Figur oder eine Rolle, z. B. „meine Steuerberaterin“. Beschreiben Sie das Urteil, nicht die Biografie.</p>
        <div class="two"><div class="field"><label for="pn">Name</label><input id="pn" class="input" required></div>
        <div class="field"><label for="pk">Art</label><select id="pk" class="input"><option value="rolle">Eigene Rolle</option><option value="real">Reale Person</option><option value="fiktiv">Fiktive Figur</option></select></div></div>
        <div class="field"><label for="ph">Hinweis (optional)</label><input id="ph" class="input" placeholder="z. B. kennt meine Kanzlei seit 15 Jahren"></div>
        <div><button type="button" class="btn" id="draft" ${!p.live || !p.acknowledged ? 'disabled' : ''}>${ic('spark')} Profil entwerfen lassen</button></div>
        ${['lens:Leitfrage', 'notices:Bemerkt früh', 'convinced_by:Überzeugt durch', 'underestimates:Unterschätzt regelmäßig', 'changes_mind:Ändert die Meinung, wenn', 'voice:Ton'].map((f) => { const [k, l] = f.split(':'); return `<div class="field"><label for="p-${k}">${l}</label><textarea id="p-${k}" class="input" rows="2"></textarea></div>`; }).join('')}
        <div class="field"><label for="p-doc">Dokumentierte Positionen (nur reale Personen, je Zeile eine, mit Quelle)</label><textarea id="p-doc" class="input" rows="2"></textarea></div>
        <div><button class="btn primary" type="submit">Speichern und berufen</button></div>
      </form>`;
      $('#draft').addEventListener('click', async (ev) => {
        const name = $('#pn').value.trim();
        if (!name) return toast('Bitte zuerst einen Namen angeben.');
        const b = ev.currentTarget;
        b.disabled = true; b.textContent = 'Profil wird entworfen …';
        try {
          const { member } = await api('persona', { method: 'POST', body: { name, hint: $('#ph').value } });
          $('#pk').value = member.kind;
          for (const k of ['lens', 'notices', 'convinced_by', 'underestimates', 'changes_mind', 'voice']) $(`#p-${k}`).value = member[k] || '';
          $('#p-doc').value = (member.documented || []).join('\n');
          toast('Entwurf eingesetzt. Prüfen und anpassen.');
        } catch (e) { toast(e.message); }
        b.disabled = false; b.innerHTML = `${ic('spark')} Profil entwerfen lassen`;
      });
      $('#pf').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const body = { name: $('#pn').value.trim(), kind: $('#pk').value, epithet: $('#ph').value.trim() };
        for (const k of ['lens', 'notices', 'convinced_by', 'underestimates', 'changes_mind', 'voice']) body[k] = $(`#p-${k}`).value.trim();
        body.documented = $('#p-doc').value.split('\n').map((x) => x.trim()).filter(Boolean);
        if (!body.lens) return toast('Mindestens die Leitfrage ausfüllen.');
        const { member } = await api('members', { method: 'POST', body });
        LIB.custom = LIB.custom.filter((m) => m.id !== member.id).concat(member);
        if (!isOn(member.id)) st.selected.push(member);
        st.tab = 'auswahl'; renderArc(); renderTab(); validate(); toast(`${member.name} sitzt am Tisch.`);
      });
    }
  }

  // Kostenschätzung aus Mitgliederzahl und Runden
  let estT = 0;
  function updateEstimate() {
    clearTimeout(estT);
    estT = setTimeout(async () => {
      const el = $('#est');
      if (!el) return;
      const n = Math.max(2, st.selected.length);
      try {
        const { estimate: e } = await api(`estimate?members=${n}&rounds=${+$('#lr').value || STATUS.limits.maxRounds}`);
        const limit = +$('#lc').value || STATUS.limits.maxCostUsd;
        el.innerHTML = `Geschätzt <b>${fmtUsd(e.low)} bis ${fmtUsd(e.high)}</b> für ${e.callsLow} bis ${e.callsHigh} Modellaufrufe mit ${st.selected.length} ${st.selected.length === 1 ? 'Mitglied' : 'Mitgliedern'}.${e.subscription ? (e.reference ? ` Richtwert nach Claude-Listenpreis; abgerechnet wird über ${esc(e.billedVia)}.` : ` Listenpreis; abgerechnet wird über ${esc(e.billedVia)}.`) : ''}${e.high > limit ? ` <span class="warn">Das Limit von ${fmtUsd(limit)} kann vorher greifen; der Vorsitz beschließt dann früher.</span>` : ''}`;
      } catch { el.textContent = ''; }
    }, 150);
  }
  $('#lr').addEventListener('input', updateEstimate);
  $('#lc').addEventListener('input', updateEstimate);
  $('#pv-btn').addEventListener('click', async () => {
    if (st.question.trim().length < 15) { toast('Schildern Sie zuerst Ihre Lage.'); return; }
    try { showPreview(await api('preview', { method: 'POST', body: { question: st.question, members: st.selected, redact: $('#redact').value } })); } catch (e) { toast(e.message); }
  });

  function validate() {
    const problems = [];
    if (!p.live) problems.push('kein Modell eingerichtet');
    else if (!p.acknowledged) problems.push('Anbieter bestätigen');
    if (st.question.trim().length < 15) problems.push('Lage schildern');
    if (st.selected.length < 2) problems.push('mindestens zwei Mitglieder');
    $('#go').disabled = problems.length > 0;
    $('#go-hint').textContent = problems.length ? `Noch offen: ${problems.join(', ')}` : '';
  }

  $$('.tabs button').forEach((b) => b.addEventListener('click', () => { st.tab = b.dataset.tab; renderTab(); }));
  $('#go').addEventListener('click', async () => {
    const go = $('#go');
    go.disabled = true; go.textContent = 'Die Runde nimmt Platz …';
    try {
      const { session } = await api('sessions', { method: 'POST', body: { question: st.question, members: st.selected, redact: $('#redact').value, limits: { maxRounds: +$('#lr').value, maxCostUsd: +$('#lc').value } } });
      flushDraft = () => {};
      draft.clear();
      location.hash = `#/s/${session.id}`;
    } catch (e) {
      const box = $('#go-err');
      box.hidden = false;
      box.innerHTML = `<div class="error-box">${esc(e.message)}</div>`;
      go.innerHTML = `${ic('users')} ${esc(THEME.convene)}`; validate();
    }
  });
  renderProvider(); renderArc(); renderTab(); validate();
  if (!st.question) q.focus();
}

// ------------------------------------------------------------ Beratung
const MOVE = {
  widerspruch: 'widerspricht', neue_option: 'bringt eine neue Option', annahme_pruefen: 'prüft eine Annahme',
  konsequenz: 'zeigt eine Folge', revision: 'revidiert', antwort: 'antwortet', bedingte_zustimmung: 'stimmt unter Bedingung zu',
  gegenprobe: 'macht die Gegenprobe: der stärkste Fall für die verworfene Option'
};
const USERKIND = { fakt: 'Nachtrag', korrektur: 'Korrektur', vertraulich: 'Vertraulich', frage: 'Frage', antwort: 'Antwort', annahme: 'Anweisung' };

async function viewSession(id, opts = {}) {
  let S = null;
  const rendered = new Set();
  let wasDecided = null;
  let composerTarget = 'rat';
  let composerKind = 'fakt';
  let primed = false;
  document.body.classList.add('in-room');

  main.innerHTML = `<div class="room" id="chamber">
    <header class="bar" id="bar"></header>
    <section class="tableside" aria-label="Der Tisch">
      <div id="arc"></div>
      <div class="speaking-line" id="speaking" aria-live="polite"></div>
      <aside class="side" id="rail" aria-label="Stand der Beratung"></aside>
    </section>
    <section class="center">
      <div class="headline" id="head"></div>
      <div id="sheet-slot"></div>
      <div class="transcript" id="tx" aria-label="Gesprächsverlauf"></div>
      <div class="composer" id="composer"></div>
    </section>
  </div>`;

  const memberOf = (mid) => S.members.find((m) => m.id === mid);
  const nameOf = (mid) => mid === 'vorsitz' ? 'Vorsitz' : mid === 'user' ? 'Sie' : memberOf(mid)?.name || mid;
  const hueOf = (mid) => memberOf(mid)?.hue ?? 230;
  const evById = (eid) => S.events.find((e) => e.id === eid);
  // Fließtext: Verweise wie E11 werden zu Sprungmarken, interne Kennungen (P3, K2 …) in Klammern entfallen.
  const rich = (text) => esc(text)
    .replace(/\s?\((?:(?:[PKAO]\d+)(?:\s*(?:,|\/|und|bis)\s*)?)+\)/g, '')
    .replace(/\[?\b(E\d+)\b\]?/g, (m, eid) => {
      const t = evById(eid);
      if (!t) return m;
      const label = t.type === 'user' ? 'Ihr Einwurf' : t.member === 'vorsitz' ? 'Vorsitz' : short(memberOf(t.member) || { name: t.member });
      return `<button class="eref" data-jump="${eid}" title="Zur Stelle springen">${esc(label)}</button>`;
    });

  // Interne Vorschlagskennungen (P3) durch den Text aus dem Register ersetzen
  const ledgerText = (t) => String(t).replace(/\b(P\d+)\b/g, (m, pid) => (S.ledger || []).find((p) => p.id === pid)?.text || 'einen eigenen früheren Vorschlag');

  // Wer hat auf wen geantwortet? Grundlage für Fäden im Halbkreis, Antwortkarten und Rückverweise.
  const targetNode = (t) => !t ? null : t.type === 'user' ? 'user' : (t.member && t.member !== 'vorsitz') ? t.member : 'vorsitz';
  let lastEdgeSeen;
  function replyEdges() {
    const out = [];
    for (const e of S.events) {
      if (e.type === 'turn') {
        const to = targetNode(evById(e.data.responds_to));
        if (!to || to === e.member) continue;
        out.push({ eid: e.id, from: e.member, to, hue: hueOf(e.member), title: `${nameOf(e.member)} antwortet ${to === 'user' ? 'Ihnen' : to === 'vorsitz' ? 'dem Vorsitz' : nameOf(to)}` });
      } else if (e.type === 'user' && e.data.to && e.data.to !== 'rat' && memberOf(e.data.to)) {
        out.push({ eid: e.id, from: 'user', to: e.data.to, hue: 232, kind: 'user', title: `Sie an ${nameOf(e.data.to)}` });
      }
    }
    const last = out[out.length - 1];
    if (last) {
      last.latest = true;
      last.fresh = lastEdgeSeen !== undefined && last.eid !== lastEdgeSeen;
    }
    return out;
  }
  function repliesTo(eid) {
    return S.events.filter((x) => x.type === 'turn' && x.data.responds_to === eid);
  }

  function latestStances() {
    return S.members.map((m) => {
      const own = S.events.filter((e) => e.member === m.id && (e.type === 'position' || e.type === 'turn'));
      const last = own[own.length - 1];
      return { ...m, stance: last?.data.stance || '', changed: own.some((e) => e.type === 'turn' && e.data.position_changed) };
    });
  }

  function speakingInfo() {
    const r = S.run;
    if (!S.running || !r) return null;
    if (r.step?.startsWith('turn')) {
      const t = S.plan?.turns?.find((x) => !x.done);
      const mid = r.member || t?.member_id;
      return { who: mid, text: `<b>${esc(nameOf(mid))}</b> hat das Wort`, question: t?.question, respondTo: t?.respond_to };
    }
    if (r.step === 'positions') return { who: 'all', text: 'Die Mitglieder urteilen unabhängig voneinander' };
    if (r.step?.startsWith('frame')) return { who: 'chair', text: '<b>Vorsitz</b> verdichtet Ihre Lage' };
    if (r.step?.startsWith('mod')) return { who: 'chair', text: '<b>Vorsitz</b> ordnet die Streitpunkte' };
    if (r.step?.startsWith('decision')) return { who: 'chair', text: '<b>Vorsitz</b> formuliert den Beschluss' };
    if (r.step?.startsWith('minority')) return { who: S.decision?.minority_member, text: `<b>${esc(nameOf(S.decision?.minority_member))}</b> formuliert das Minderheitsvotum` };
    return null;
  }

  function statusChip() {
    if (S.example) return '<span class="chip accent">Beispielsitzung</span>';
    if (S.running) return '<span class="chip accent live"><span class="dot"></span>Die Runde tagt</span>';
    return ({
      wartet: '<span class="chip warn">Rückfrage offen</span>', beschlossen: '<span class="chip ok">Beschluss gefasst</span>',
      angehalten: '<span class="chip">Angehalten</span>', unterbrochen: '<span class="chip fail">Unterbrochen</span>'
    }[S.status] || '<span class="chip">Bereit</span>');
  }

  function renderHead() {
    document.title = `${S.title || 'Beratung'} – Tafelrunde`;
    $('#bar').innerHTML = `<a class="btn quiet icon" href="#/" aria-label="Zurück zur Startseite">${ic('back')}</a>
      <span class="title">${esc(S.title || 'Neue Beratung')}</span>
      ${statusChip()}
      <span class="spacer"></span>
      <span class="meta"><span title="Runden">Runde ${S.round}/${S.limits.maxRounds}</span><span title="Kosten (Listenpreis)">${fmtUsd(S.usage.costUsd)} von ${fmtUsd(S.limits.maxCostUsd)}</span></span>
      <button class="btn quiet icon rail-toggle" data-rail aria-label="Stand der Beratung">${ic('panel')}</button>`;
    $('[data-rail]', $('#bar')).addEventListener('click', () => $('#rail').classList.toggle('open'));
    $('#head').innerHTML = `${S.example ? '<div class="notice example-banner">Aufgezeichnete Beispielsitzung mit einem Live-Modell. Nur zum Ansehen.</div>' : ''}
      <p class="decision-q">${S.frame ? 'Die Entscheidung' : 'Ihre Lage'}</p>
      <h1>${esc(S.frame?.decision || S.question.slice(0, 220))}</h1>`;
  }

  function renderArc() {
    const sp = speakingInfo();
    const edges = replyEdges();
    $('#arc').innerHTML = arcSvg(latestStances(), { speaking: sp && sp.who !== 'chair' ? sp.who : null, chairSpeaking: sp?.who === 'chair', interactive: !S.example && S.status !== 'beschlossen', uid: 'live', edges });
    lastEdgeSeen = edges[edges.length - 1]?.eid ?? null;
    $('#speaking').innerHTML = sp ? sp.text : (S.status === 'beschlossen' ? 'Die Runde hat beschlossen.' : (!S.example && S.status !== 'beschlossen' ? '<span class="faint">Wählen Sie einen Platz am Tisch, um ein Mitglied direkt anzusprechen.</span>' : ''));
    $$('[data-seat]', $('#arc')).forEach((g) => {
      const act = () => { composerTarget = g.dataset.seat; renderComposer(true); };
      g.addEventListener('click', act);
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
    });
  }

  function basisTag(d, m) {
    if (!d.basis) return '';
    const map = { dokumentiert: 'stützt sich auf Dokumentiertes', übertragen: 'übertragene Denkweise', fiktiv: 'fiktive Figur', rolle: 'Rolle' };
    const title = d.basis_note || (d.basis === 'übertragen' ? `Simulierte Perspektive: die Denkweise von ${m?.name} auf Ihren Fall übertragen, keine dokumentierte Äußerung.` : 'Simulierte Perspektive');
    return `<span class="basis" title="${esc(title)}">${esc(map[d.basis] || d.basis)}${d.basis === 'dokumentiert' && d.basis_note ? `: ${esc(d.basis_note)}` : ''}</span>`;
  }

  function refLine(eid, quote) {
    const t = evById(eid);
    if (!t) return '';
    const node = targetNode(t);
    const tm = memberOf(node);
    const who = node === 'user' ? 'Ihren Einwurf' : node === 'vorsitz' ? 'den Vorsitz' : nameOf(node);
    const av = node === 'user' ? '<span class="av sm you" aria-hidden="true">Sie</span>' : avatar(tm, 'sm');
    return `<button class="ref" data-jump="${esc(eid)}" style="--th:${tm?.hue ?? 232}">${av}<span class="ref-t"><span class="to">antwortet ${esc(who)}${t.type === 'position' ? ', Ersteinschätzung' : ''}</span>${quote ? `<span class="q">„${esc(quote)}“</span>` : ''}</span></button>`;
  }
  const echoSlot = (eid) => `<div class="echo" data-echo="${esc(eid)}"></div>`;

  function eventHtml(e) {
    const m = memberOf(e.member);
    switch (e.type) {
      case 'frame': {
        const f = e.data;
        const again = S.events.filter((x) => x.type === 'frame').indexOf(e) > 0;
        return `<div class="phase">${again ? 'Neu verdichtet' : 'Verdichtung durch den Vorsitz'}</div><div class="ev card frame-card" id="ev-${e.id}">
          <h3>${esc(f.decision)}</h3>
          ${f.premise_check ? `<p class="premise">${esc(f.premise_check)}</p>` : ''}
          <dl>
            ${f.bottleneck_hypothesis ? `<dt>Vermuteter Engpass</dt><dd>${esc(f.bottleneck_hypothesis)}</dd>` : ''}
            <dt>Optionen</dt><dd><ul class="opts">${(f.options || []).map((o) => `<li>${esc(o.label)}${o.from_user ? '' : ' <span class="chip accent" style="height:20px;font-size:11.5px">von der Runde ergänzt</span>'}</li>`).join('')}</ul></dd>
            ${f.goals?.length ? `<dt>Ziele</dt><dd>${f.goals.map(esc).join('; ')}</dd>` : ''}
            ${f.deadline ? `<dt>Frist</dt><dd>${esc(f.deadline)}</dd>` : ''}
            ${f.room ? `<dt>Spielraum</dt><dd>${esc(f.room)}</dd>` : ''}
            ${f.reversibility ? `<dt>Umkehrbarkeit</dt><dd>${esc(f.reversibility)}</dd>` : ''}
            ${f.stakes ? `<dt>Einsatz</dt><dd>${esc(f.stakes)}${f.stakes_reason ? `: ${esc(f.stakes_reason)}` : ''}</dd>` : ''}
            ${f.assumptions?.length ? `<dt>Annahmen</dt><dd>${f.assumptions.map((a) => esc(a.text)).join('<br>')}</dd>` : ''}
          </dl></div>`;
      }
      case 'question':
        return `<div class="ev card question-card" id="ev-${e.id}"><h3>Der Vorsitz fragt nach, bevor die Runde urteilt</h3><ol>${e.data.questions.map((q) => `<li>${esc(q.question)}<div class="why">Warum das zählt: ${esc(q.why_it_could_flip)}</div></li>`).join('')}</ol>
          ${S.status === 'wartet' && !S.example ? '<p class="why" style="margin-top:10px">Antworten Sie unten oder lassen Sie die Runde mit einer Annahme arbeiten.</p>' : ''}</div>`;
      case 'chair': {
        const prev = S.events.filter((x) => x.type === 'chair' && x.data.round === e.data.round).indexOf(e) > 0;
        return `${prev ? '' : `<div class="phase">Runde ${e.data.round}</div>`}<div class="ev msg chair" id="ev-${e.id}">${avatar(null)}<div>
          <div class="msg-head"><span class="name">Vorsitz</span></div>
          <p class="body">${rich(e.data.remark)}</p>
          ${e.data.next === 'decide' ? `<div class="closing">Der Vorsitz schließt die Debatte: ${rich(e.data.why)}</div>` : ''}</div></div>`;
      }
      case 'turn': {
        const d = e.data;
        return `<article class="ev msg contrib${d.move === 'gegenprobe' ? ' steel' : ''}" id="ev-${e.id}" data-target="${esc(d.responds_to || '')}" style="--h:${m?.hue ?? 230}">${avatar(m)}<div>
          <header class="msg-head"><span class="name">${esc(m?.name || e.member)}</span><span class="move">${esc(MOVE[d.move] || d.move)}</span>${basisTag(d, m)}</header>
          <div class="bubble">
            ${refLine(d.responds_to, d.target_quote)}
            <p class="body">${rich(d.text)}</p>
            ${d.position_changed ? `<div class="change"><b>Ändert die Position.</b> ${rich(d.change_note)}</div>` : ''}
            ${d.withdraws ? `<div class="withdraw"><b>Zieht zurück:</b> ${rich(ledgerText(d.withdraws))}</div>` : ''}
            <div class="stance">Meinung jetzt: <b>${esc(d.stance)}</b></div>
          </div>${echoSlot(e.id)}</div>
        </article>`;
      }
      case 'user': {
        const cmd = e.data.kind === 'annahme';
        return `<div class="ev user-ev${cmd ? ' cmd' : ''}" id="ev-${e.id}"><div class="who">Sie${e.data.to && e.data.to !== 'rat' ? ` an ${esc(nameOf(e.data.to))}` : ''}${!cmd ? `, ${esc(USERKIND[e.data.kind] || 'Einwurf')}` : ''}</div><p class="body">${esc(e.data.text)}</p>${echoSlot(e.id)}</div>`;
      }
      case 'system':
        return `<p class="ev sysmsg" id="ev-${e.id}">${esc(e.data.text)}</p>`;
      case 'decision':
        return `<div class="phase">Beschluss</div><p class="ev sysmsg" id="ev-${e.id}"><span>Der Vorsitz hat beschlossen${e.data.reason ? ` (${esc(e.data.reason)})` : ''}.</span><button class="btn small" data-top>Zum Beschluss</button></p>`;
      case 'minority':
        return `<article class="ev msg contrib" id="ev-${e.id}">${avatar(m)}<div><header class="msg-head"><span class="name">${esc(m?.name)}</span><span class="move">Minderheitsvotum</span></header><div class="bubble"><p class="body">${rich(e.data.text)}</p><div class="stance">Würde zustimmen, wenn: <b>${esc(e.data.would_accept_if)}</b></div></div></div></article>`;
      default: return '';
    }
  }

  function positionsBlock() {
    const pos = S.events.filter((e) => e.type === 'position');
    const all = pos.length === S.members.length;
    const cards = S.members.map((m) => {
      const e = pos.find((x) => x.member === m.id);
      if (!all) return `<div class="pos sealed">${avatar(m)}<span><b>${esc(m.name)}</b><br>${e ? 'Urteil liegt verdeckt vor' : 'urteilt noch …'}</span></div>`;
      const d = e.data;
      return `<div class="pos reveal" id="ev-${e.id}" style="--h:${m.hue}">
        <div class="top">${avatar(m)}<div><div class="name">${esc(m.name)}</div>${basisTag(d, m)}</div></div>
        <div class="st">${esc(d.stance)}</div>
        <p class="body">${esc(d.reasoning)}</p>
        <div class="claim"><span>Hängt an</span>${esc(d.key_claim)}</div>
        <div class="claim"><span>Würde umdenken, wenn</span>${esc(d.would_change_mind_if)}</div>
        ${echoSlot(e.id)}
      </div>`;
    }).join('');
    return `<div class="phase">Unabhängige Ersteinschätzungen${all ? '' : ', verdeckt abgegeben'}</div><div class="positions">${cards}</div>`;
  }

  function renderTranscript() {
    const tx = $('#tx');
    const nearBottom = window.innerHeight + window.scrollY > document.body.scrollHeight - 320;
    let added = false;
    // Ersteinschätzungen als eigener Block, alles andere wird angehängt (der Verlauf ist append-only).
    tx.querySelector('#thinking')?.remove();
    tx.querySelector('#err')?.remove();
    const ensurePosBlock = () => {
      if ($('#pos-block')) return;
      const div = document.createElement('div');
      div.id = 'pos-block';
      tx.appendChild(div);
    };
    for (const e of S.events) {
      if (e.type === 'position') { ensurePosBlock(); continue; }
      if (rendered.has(e.id)) continue;
      tx.insertAdjacentHTML('beforeend', eventHtml(e));
      rendered.add(e.id);
      added = true;
    }
    if (S.run?.step === 'positions') ensurePosBlock();
    const blk = $('#pos-block');
    if (blk) {
      const sig = S.events.filter((e) => e.type === 'position').map((e) => e.id).join(',') + (S.run?.step === 'positions');
      if (blk.dataset.sig !== sig) { blk.innerHTML = positionsBlock(); blk.dataset.sig = sig; added = true; }
    }
    // Denkt nach / Fehler
    const sp = speakingInfo();
    if (sp && sp.who !== 'all') {
      tx.insertAdjacentHTML('beforeend', `<div id="thinking" class="thinking"><span class="dots3" aria-hidden="true"><i></i><i></i><i></i></span><span>${sp.text.replace(/<\/?b>/g, '')} …${sp.question ? `<br><span class="q">Frage des Vorsitzes: ${esc(sp.question)}</span>` : ''}</span></div>`);
    }
    if (!S.running && (S.error || S.status === 'angehalten' || S.status === 'unterbrochen' || (S.status === 'bereit' && S.events.length))) {
      if (!S.example && S.status !== 'beschlossen' && S.status !== 'wartet') {
        tx.insertAdjacentHTML('beforeend', S.error?.budget
          ? `<div id="err" class="err-card budget"><div>${esc(S.error.message)}</div><form class="raise" data-raise><label for="raise-v" class="hint">Neue Obergrenze in USD</label><input id="raise-v" class="input" type="number" step="any" min="${S.limits.maxCostUsd + 0.01}" max="${STATUS.limits.capUsd}" value="${Math.min(STATUS.limits.capUsd, +(S.limits.maxCostUsd * 2).toFixed(2))}"><button class="btn primary small" type="submit">${ic('play')} Erhöhen und fortsetzen</button></form></div>`
          : `<div id="err" class="err-card"><div>${esc(S.error?.message || 'Die Beratung ist angehalten.')}</div><div><button class="btn primary small" data-resume>${ic('play')} Fortsetzen</button></div></div>`);
      }
    }
    $$('[data-resume]', tx).forEach((b) => b.addEventListener('click', () => command('resume')));
    $$('[data-raise]', tx).forEach((f) => f.addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await api(`sessions/${S.id}/command`, { method: 'POST', body: { cmd: 'budget', maxCostUsd: +$('#raise-v', f).value } }); } catch (err) { toast(err.message); }
    }));
    // Rückverweise: wer hat auf diesen Beitrag geantwortet?
    $$('[data-echo]', tx).forEach((slot) => {
      const reps = repliesTo(slot.dataset.echo);
      const html = reps.length ? `<span class="lbl">${reps.length === 1 ? 'Darauf antwortet' : 'Darauf antworten'}</span>${reps.map((r) => `<button class="echo-b" data-jump="${esc(r.id)}" style="--h:${hueOf(r.member)}">${avatar(memberOf(r.member), 'xs')}${esc(short(memberOf(r.member) || { name: r.member }))}</button>`).join('')}` : '';
      if (slot.innerHTML !== html) slot.innerHTML = html;
    });
    if (added && primed && S.running) buzz(12);
    primed = true;
    if (added && nearBottom && !S.decision) {
      const last = tx.lastElementChild;
      last?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'end' });
    }
  }

  function renderRail() {
    const ledger = S.ledger || [];
    $('#rail').innerHTML = `<button class="btn small quiet close-rail" data-close-rail>${ic('x')} Schließen</button>
      ${S.cruxes?.length ? `<section><h2>Strittig</h2><ul>${S.cruxes.map((c) => `<li class="crux${c.status === 'geklärt' ? ' done' : ''}"><span>${c.status === 'geklärt' ? '<span class="sr-only">Geklärt: </span>' : ''}${esc(c.text)}</span><span class="between">${esc(c.between.length > 2 ? `zwischen ${c.between.slice(0, -1).map(nameOf).join(', ')} und ${nameOf(c.between[c.between.length - 1])}` : c.between.map(nameOf).join(' gegen '))}</span></li>`).join('')}</ul></section>` : ''}
      <section><h2>Meinungen</h2><ul>${latestStances().map((m) => `<li class="holding">${avatar(m, 'sm')}<span><b>${esc(m.name)}</b>${m.changed ? '<span class="chg">hat umgedacht</span>' : ''}</span><small>${esc(m.stance || 'noch kein Urteil')}</small></li>`).join('')}</ul></section>
      ${ledger.length ? `<section class="ledger"><h2>Vorschläge</h2><ul>${ledger.map((p) => `<li><span class="${esc(p.status)}">${esc(p.text)}</span><span class="st">${esc(nameOf(p.by))}, ${esc(p.status)}${p.reason ? `: ${esc(p.reason)}` : ''}</span></li>`).join('')}</ul></section>` : ''}
      <section><h2>Verbrauch</h2><p class="cost">${S.usage.calls} Modellaufrufe, ${fmtUsd(S.usage.costUsd)} von höchstens ${fmtUsd(S.limits.maxCostUsd)}${({ 'claude-cli': '<br>Listenpreis, abgerechnet über Ihr Claude-Konto', 'codex-cli': '<br>Richtwert nach Claude-Listenpreis, abgerechnet über Ihr ChatGPT-Abo', 'gemini-cli': '<br>Richtwert nach Claude-Listenpreis, abgerechnet über Ihren Google-Zugang' })[S.provider?.id] || ''}${S.provider?.model ? `<br>${esc(S.provider.label)}, ${esc(S.provider.model)}` : ''}</p></section>
      ${S.example ? '' : `<section class="data"><h2>Daten</h2>${S.redact?.length ? `<p class="cost">${S.redact.length} ${S.redact.length === 1 ? 'Name geht' : 'Namen gehen'} nur als Platzhalter an das Modell.</p>` : ''}
        <button type="button" class="btn small" data-preview>${ic('eye')} Was gesendet wird</button>
        <a class="btn small" href="/api/sessions/${encodeURIComponent(S.id)}/export" download>${ic('download')} Als Markdown</a>
        <details class="rec-del inline"><summary>${ic('trash')} Beratung löschen</summary><div class="rec-del-box"><p>Verlauf, Beschluss und Protokoll werden endgültig gelöscht. Das lässt sich nicht rückgängig machen.</p><button type="button" class="btn small danger" data-delete-session>Endgültig löschen</button></div></details></section>`}`;
    $('[data-close-rail]').addEventListener('click', () => $('#rail').classList.remove('open'));
    $('[data-preview]', $('#rail'))?.addEventListener('click', async () => {
      try { showPreview(await api(`sessions/${S.id}/preview`)); } catch (e) { toast(e.message); }
    });
    $('[data-delete-session]', $('#rail'))?.addEventListener('click', async (e) => {
      e.currentTarget.disabled = true;
      try {
        await api(`sessions/${S.id}`, { method: 'DELETE' });
        toast('Beratung gelöscht.');
        location.hash = '#/';
      } catch (err) { e.currentTarget.disabled = false; toast(err.message); }
    });
  }

  function srcButtons(ids) {
    if (!ids?.length) return '';
    return `<span class="src">${ids.map((eid) => {
      const e = evById(eid);
      if (!e) return '';
      const where = e.type === 'user' ? 'Ihr Einwurf' : `${nameOf(e.member)}${e.type === 'position' ? ', Ersteinschätzung' : ''}`;
      return `<button data-jump="${esc(eid)}" title="Zur Stelle im Gespräch springen">${esc(where)}</button>`;
    }).join('')}</span>`;
  }

  function renderSheet() {
    const slot = $('#sheet-slot');
    const d = S.decision;
    if (!d) { slot.innerHTML = ''; slot.className = ''; document.body.classList.remove('daylight'); return; }
    const arrive = wasDecided === false;
    if (arrive) buzz([30, 60, 90]);
    document.body.classList.add('daylight');
    slot.className = 'decision-stage';
    const mm = d.minority && memberOf(d.minority.member);
    const j = S.journal || {};
    slot.innerHTML = `<article class="sheet${arrive ? ' arrive' : ''}" id="sheet" aria-labelledby="reco">
      <span class="seal" aria-hidden="true"></span>
      <p class="kicker"><span>Beschluss ${esc(THEME.of)} vom ${fmtDate(d.at)}</span><span class="chip">Zuversicht ${esc(d.confidence)}</span>${S.example ? '<span class="chip">Beispielsitzung</span>' : ''}${TTS ? `<button type="button" class="btn small quiet read" id="read-aloud" aria-pressed="false">${ic('speaker')}<span>Vorlesen</span></button>` : ''}</p>
      <h2 class="reco" id="reco">${rich(d.recommendation)}</h2>
      <div class="grid">
        <div class="blk wide first"><h3>Als Erstes</h3><p>${rich(d.first_step)}</p>${d.defer?.length ? `<h3 style="margin-top:14px">Kann bewusst warten</h3><ul>${d.defer.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>
        <div class="blk"><h3>Den Ausschlag gab</h3><p>${rich(d.decisive.text)}</p>${srcButtons(d.decisive.sources)}</div>
        <div class="blk"><h3>Ernsthaft erwogen: ${esc(d.alternative.option)}</h3><p>${rich(d.alternative.why_not)}</p>${srcButtons(d.alternative.sources)}</div>
        ${d.open_tradeoff ? `<div class="blk wide price"><h3>Der Preis dieser Entscheidung</h3><p>${rich(d.open_tradeoff)}</p></div>` : ''}
        ${mm ? `<div class="blk wide minority" style="--h:${mm.hue}"><div class="who">Minderheitsvotum von ${esc(mm.name)}</div><p>${rich(d.minority.text)}</p><p class="accept">Würde zustimmen, wenn: ${esc(d.minority.would_accept_if)}</p></div>`
          : d.minority_member && S.running ? `<div class="blk wide minority"><p class="accept">${esc(nameOf(d.minority_member))} formuliert das Minderheitsvotum …</p></div>` : ''}
        <div class="blk"><h3>Was Sie wirklich bindet</h3><p>${rich(d.binding_resource)}</p></div>
        <div class="blk"><h3>Woran es scheitern könnte</h3><p>${rich(d.failure_risk.text)}</p>${srcButtons(d.failure_risk.sources)}</div>
        <div class="blk"><h3>Was die Runde umstimmen würde</h3><p>${rich(d.would_change_mind)}</p></div>
        <div class="blk"><h3>Überprüfen: ${esc(d.review.when)}${j.reviewAt ? ` <span class="hint">(Wiedervorlage ${fmtDay(j.reviewAt)})</span>` : ''}</h3>${d.review.signals?.length ? `<ul>${d.review.signals.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>
        ${d.experiment?.design ? `<div class="blk wide"><h3>Der kleine Versuch</h3><p>${rich(d.experiment.design)}</p><p style="margin-top:6px"><b>Dauer:</b> ${esc(d.experiment.duration)}. <b>Erfolgreich, wenn:</b> ${esc(d.experiment.success_criterion)}</p></div>` : ''}
        ${d.user_input_effect?.text ? `<div class="blk wide"><h3>Was Ihre Einwürfe verändert haben</h3><p>${rich(d.user_input_effect.text)}</p>${srcButtons(d.user_input_effect.sources)}</div>` : ''}
        ${d.assumptions?.length ? assumptionsBlock(d.assumptions, j.checked || [], S.example) : ''}
      </div>
    </article>
    <section class="journal" aria-labelledby="jh">
      <h3 id="jh">Ihr Protokoll</h3>
      ${S.example ? '<p class="hint">In Ihren eigenen Beratungen halten Sie hier fest, was Sie entschieden haben und was tatsächlich passiert ist.</p>' : `
      <div class="field"><label for="j-dec">Was ich entschieden habe${j.decidedAt ? ` <span class="hint">(${fmtDate(j.decidedAt)})</span>` : ''}</label><textarea id="j-dec" class="input" rows="2">${esc(j.decided)}</textarea></div>
      <div class="field"><label for="j-out">Was tatsächlich passiert ist${j.outcomeAt ? ` <span class="hint">(${fmtDate(j.outcomeAt)})</span>` : ''}</label><textarea id="j-out" class="input" rows="2" placeholder="Später ausfüllen, z. B. zum Überprüfungstermin.">${esc(j.outcome)}</textarea></div>
      <div class="verdict"><span class="hint">Lag die Runde richtig?</span><span class="seg">${['richtig', 'teilweise', 'falsch'].map((v) => `<button type="button" data-verdict="${v}" aria-pressed="${j.verdict === v}">${v}</button>`).join('')}</span></div>
      <div class="marks"><p class="hint">Und wer lag mit seiner Einschätzung richtig? Das zählt in den Steckbriefen mit, als Hinweis, nicht als Rangliste.</p>
        <ul>${S.members.map((m) => `<li>${avatar(m, 'xs')}<span class="mk-name">${esc(m.name)}</span><span class="mk-stance">${esc(latestStances().find((x) => x.id === m.id)?.stance || '')}</span><span class="seg">${['richtig', 'teilweise', 'falsch'].map((v) => `<button type="button" data-mark="${esc(m.id)}" data-v="${v}" aria-pressed="${(j.marks || {})[m.id] === v}">${v}</button>`).join('')}</span></li>`).join('')}</ul></div>
      <div class="field rev"><label for="j-rev">Wiedervorlage am</label><input id="j-rev" class="input" type="date" value="${esc(j.reviewAt || '')}"><span class="hint">Am Termin erscheint die Beratung oben im Saal.</span></div>
      <div><button class="btn primary" id="j-save">Festhalten</button></div>`}
    </section>
    ${S.decisions?.length ? S.decisions.map((old) => `<div class="superseded">Früherer Beschluss, ersetzt nach neuer Information: „${esc(old.recommendation)}“</div>`).join('') : ''}`;
    $$('[data-verdict]', slot).forEach((b) => b.addEventListener('click', () => { $$('[data-verdict]', slot).forEach((x) => x.setAttribute('aria-pressed', String(x === b && x.getAttribute('aria-pressed') !== 'true'))); }));
    $$('[data-mark]', slot).forEach((b) => b.addEventListener('click', () => {
      const was = b.getAttribute('aria-pressed') === 'true';
      $$(`[data-mark="${CSS.escape(b.dataset.mark)}"]`, slot).forEach((x) => x.setAttribute('aria-pressed', 'false'));
      b.setAttribute('aria-pressed', String(!was));
    }));
    const ra = $('#read-aloud', slot);
    if (ra) ra.addEventListener('click', () => {
      if (READING) { stopReading(); return; }
      const mmName = d.minority && memberOf(d.minority.member)?.name;
      readAloud([
        `Beschluss ${THEME.of}. ${d.recommendation}`,
        `Als Erstes: ${d.first_step}`,
        `Den Ausschlag gab: ${d.decisive.text}`,
        d.open_tradeoff && `Der Preis dieser Entscheidung: ${d.open_tradeoff}`,
        `Woran es scheitern könnte: ${d.failure_risk.text}`,
        mmName && `Minderheitsvotum von ${mmName}: ${d.minority.text}`,
        `Überprüfen: ${d.review.when}.`
      ], {
        onstart: () => { ra.setAttribute('aria-pressed', 'true'); ra.querySelector('span').textContent = 'Anhalten'; },
        onstop: () => { if (ra.isConnected) { ra.setAttribute('aria-pressed', 'false'); ra.querySelector('span').textContent = 'Vorlesen'; } }
      });
    });
    const bindAssume = () => $$('#assumptions [data-assume]', slot).forEach((b) => b.addEventListener('click', async () => {
      const i = b.dataset.assume;
      const a = d.assumptions[+i];
      const checked = new Set((S.journal || {}).checked || []);
      if (checked.has(a)) checked.delete(a); else checked.add(a);
      try {
        const { journal } = await api(`sessions/${S.id}/journal`, { method: 'POST', body: { checked: [...checked] } });
        S.journal = journal;
        $('#assumptions', slot).outerHTML = assumptionsBlock(d.assumptions, journal.checked || []);
        bindAssume();
        $(`[data-assume="${i}"]`, slot)?.focus();
      } catch (err) { toast(`Nicht gespeichert: ${err.message}`); }
    }));
    if (!S.example) bindAssume();
    $('#j-save')?.addEventListener('click', async () => {
      const verdict = $$('[data-verdict]', slot).find((b) => b.getAttribute('aria-pressed') === 'true')?.dataset.verdict || '';
      const marks = Object.fromEntries($$('[data-mark][aria-pressed="true"]', slot).map((b) => [b.dataset.mark, b.dataset.v]));
      try {
        const { journal } = await api(`sessions/${S.id}/journal`, { method: 'POST', body: { decided: $('#j-dec').value, outcome: $('#j-out').value, verdict, marks, reviewAt: $('#j-rev').value } });
        S.journal = journal;
        if (LIB) LIB.track = null;
        toast('Im Protokoll festgehalten.');
      } catch (err) { toast(`Nicht gespeichert: ${err.message}`); }
    });
    if (!$('#protocol-title')) $('#tx').insertAdjacentHTML('beforebegin', '<h2 class="protocol-title" id="protocol-title">Verlauf der Beratung</h2>');
    if (arrive) setTimeout(() => $('#sheet')?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' }), 300);
  }

  function renderComposer(focus = false) {
    const c = $('#composer');
    if (S.example) {
      c.innerHTML = `<div class="composer-inner"><div class="notice">Dies ist eine aufgezeichnete Beispielsitzung. Eingreifen können Sie in Ihren eigenen Beratungen. <a href="#/neu">Tafel einberufen</a></div></div>`;
      return;
    }
    const decided = S.status === 'beschlossen';
    const waiting = S.status === 'wartet';
    const keep = $('#cx')?.value || '';
    const ph = waiting ? 'Ihre Antwort an den Vorsitz …'
      : decided ? 'Neue Information? Die Runde berät dann erneut …'
        : composerTarget !== 'rat' ? `An ${nameOf(composerTarget)} …`
          : { fakt: 'Dazwischengehen: eine Zahl, eine Randbedingung, ein Einwand …', korrektur: 'Was stimmt nicht? …', vertraulich: 'Vertrauliche Randbedingung (wird im Beschluss nicht zitiert) …', frage: 'Ihre Frage an die Runde …' }[composerKind];
    c.innerHTML = `<div class="composer-inner">
      ${!waiting && !decided ? `<div class="kinds" role="group" aria-label="Art des Einwurfs"><span class="seg">${Object.entries({ fakt: 'Nachtrag', korrektur: 'Korrektur', vertraulich: 'Vertraulich', frage: 'Frage' }).map(([k, l]) => `<button type="button" data-kind="${k}" aria-pressed="${composerKind === k}">${l}</button>`).join('')}</span></div>` : ''}
      <form id="cf">
        <select id="ct" aria-label="Adressat" ${waiting ? 'disabled' : ''}>
          <option value="rat">${waiting ? 'An den Vorsitz' : 'An die Runde'}</option>
          ${S.members.map((m) => `<option value="${esc(m.id)}" ${composerTarget === m.id ? 'selected' : ''}>An ${esc(m.name)}</option>`).join('')}
        </select>
        <textarea id="cx" rows="1" placeholder="${esc(ph)}" aria-label="Ihr Einwurf">${esc(keep)}</textarea>
        <button class="btn primary send" type="submit" aria-label="Senden">${ic('up')}</button>
      </form>
      <div class="actions">
        <div class="grp">
          ${waiting ? `<button class="btn small" data-cmd="assume">${ic('check')} Mit Annahme arbeiten</button>` : ''}
          ${!decided && !waiting ? `<button class="btn small" data-cmd="decide">${ic('stamp')} Beschluss jetzt</button><button class="btn small" data-cmd="deepen">${ic('layers')} Vertiefen</button>` : ''}
          ${S.running ? `<button class="btn small quiet" data-cmd="pause">${ic('pause')} Anhalten</button>` : (!decided && !waiting && S.events.length ? `<button class="btn small quiet" data-cmd="resume">${ic('play')} Fortsetzen</button>` : '')}
        </div>
      </div>
    </div>`;
    const ta = $('#cx');
    const grow = () => { ta.style.height = 'auto'; ta.style.height = `${Math.min(160, ta.scrollHeight)}px`; };
    ta.addEventListener('input', grow); grow();
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#cf').requestSubmit(); } });
    $('#ct').addEventListener('change', (e) => { composerTarget = e.target.value; });
    $$('[data-kind]', c).forEach((b) => b.addEventListener('click', () => { composerKind = b.dataset.kind; renderComposer(true); }));
    $$('[data-cmd]', c).forEach((b) => b.addEventListener('click', () => command(b.dataset.cmd)));
    $('#cf').addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = ta.value.trim();
      if (!text) return;
      ta.value = '';
      try {
        await api(`sessions/${S.id}/input`, { method: 'POST', body: { text, to: composerTarget, kind: composerKind } });
        toast(decided ? 'Die Runde berät mit der neuen Information erneut.' : S.running ? 'Eingeworfen. Der Vorsitz greift es nach dem laufenden Beitrag auf.' : 'Eingeworfen.');
        composerTarget = 'rat'; composerKind = 'fakt';
      } catch (err) { ta.value = text; toast(err.message); }
    });
    if (focus) ta.focus();
  }

  async function command(cmd) {
    try {
      await api(`sessions/${S.id}/command`, { method: 'POST', body: { cmd } });
      if (cmd === 'pause') toast('Angehalten. Der laufende Beitrag wird verworfen, nicht gespeichert.');
    } catch (e) { toast(e.message); }
  }

  // Sprungmarken: vom Beschluss zur Stelle im Gespräch
  const onJump = (e) => {
    const j = e.target.closest('[data-jump]');
    if (j) {
      const el = document.getElementById(`ev-${j.dataset.jump}`);
      if (el) {
        el.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'center' });
        el.classList.add('flash');
        setTimeout(() => el.classList.remove('flash'), 2200);
        $('#rail').classList.remove('open');
      }
    }
    if (e.target.closest('[data-top]')) $('#sheet')?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
  };
  main.addEventListener('click', onJump);
  const lit = new Set();
  const unlight = () => { lit.forEach((el) => el.classList.remove('hl', 'is-target')); lit.clear(); $('#chamber')?.classList.remove('tracing'); };
  const onOver = (e) => {
    const edge = e.target.closest('[data-edge]');
    const ev = e.target.closest('.ev[id^="ev-"], .pos[id^="ev-"]');
    const eid = edge ? edge.dataset.edge : ev?.id.slice(3);
    if (eid && lit.size && [...lit].some((el) => el.dataset.edge === eid || el.id === `ev-${eid}`)) return;
    unlight();
    if (!eid) return;
    $$(`[data-edge="${CSS.escape(eid)}"]`).forEach((el) => { el.classList.add('hl'); lit.add(el); });
    const own = document.getElementById(`ev-${eid}`);
    if (edge && own) { own.classList.add('hl'); lit.add(own); }
    const tgt = own?.dataset.target && document.getElementById(`ev-${own.dataset.target}`);
    if (tgt) { tgt.classList.add('is-target'); lit.add(tgt); }
    if (lit.size) $('#chamber')?.classList.add('tracing');
  };
  const onLeave = () => unlight();
  main.addEventListener('mouseover', onOver);
  main.addEventListener('mouseleave', onLeave);

  function update(s) {
    const prevComposerKey = S ? `${S.status}|${S.running}|${S.example}` : '';
    S = s;
    if (wasDecided === null) wasDecided = Boolean(s.decision);
    renderHead(); renderArc(); renderTranscript(); renderRail();
    const decidedNow = Boolean(s.decision);
    const sheetKey = JSON.stringify([s.decision?.at, s.decision?.minority, s.running, s.journal?.decidedAt, s.journal?.outcomeAt, s.journal?.reviewAt, s.journal?.marks]);
    if ($('#sheet-slot').dataset.key !== sheetKey) {
      // Protokollfelder nicht überschreiben, während jemand tippt
      if (!(document.activeElement && document.activeElement.closest('.journal'))) { renderSheet(); $('#sheet-slot').dataset.key = sheetKey; }
    }
    if (!decidedNow) $('#protocol-title')?.remove();
    wasDecided = decidedNow;
    const key = `${s.status}|${s.running}|${s.example}`;
    if (key !== prevComposerKey) renderComposer();
  }

  const first = await api(`sessions/${encodeURIComponent(id)}`);
  wasDecided = Boolean(first.session.decision);
  update(first.session);
  if (opts.review && first.session.decision) {
    setTimeout(() => {
      $('.journal')?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
      $('#j-out')?.focus({ preventScroll: true });
    }, 350);
  }
  cleanup = () => { main.removeEventListener('click', onJump); main.removeEventListener('mouseover', onOver); main.removeEventListener('mouseleave', onLeave); document.body.classList.remove('daylight', 'in-room'); };
  if (first.session.example) return;
  // Live-Verbindung; nach Neuladen oder Verbindungsabbruch holt der Browser den Stand neu.
  const es = new EventSource(`/api/sessions/${encodeURIComponent(id)}/stream`);
  es.onmessage = (m) => update(JSON.parse(m.data));
  cleanup = () => { es.close(); main.removeEventListener('click', onJump); main.removeEventListener('mouseover', onOver); main.removeEventListener('mouseleave', onLeave); document.body.classList.remove('daylight', 'in-room'); };
}

// ------------------------------------------------------------ Einrichtung
// ------------------------------------------------------------ Modell wählen
function modelSectionHtml() {
  return `<h2 id="model-h">Modell</h2>
    <p>Die Tafelrunde nutzt ein Sprachmodell, mit dem Sie bereits angemeldet sind. Passwörter sieht sie dabei nie: Die Anmeldung läuft im Browser oder im Terminal des Anbieters. Vor dem Wechsel stellt sie eine kurze Probefrage.</p>
    <ul class="provs" id="provs" aria-labelledby="model-h"><li class="prov-wait">Prüfe, was auf diesem Rechner eingerichtet ist …</li></ul>
    <div id="prov-ack"></div>`;
}

const PROV_HELP = {
  'claude-cli': { missing: 'Claude Code ist nicht installiert. Anleitung: Handbuch, Kapitel 2.', login: 'Im Terminal anmelden', after: 'Ein Terminal-Fenster öffnet sich mit Claude Code. Tippen Sie dort <code>/login</code> und melden Sie sich im Browser an. Danach das Fenster schließen und hier „Prüfen und verwenden“ klicken.' },
  anthropic: { missing: 'Dafür gehört ein API-Schlüssel als <code>ANTHROPIC_API_KEY=…</code> in die Datei <code>.env</code> im Projektordner. Danach die Tafelrunde neu starten.' },
  'codex-cli': { missing: 'ChatGPT läuft über Codex, das in der ChatGPT-App für Mac enthalten ist. Installieren Sie die ChatGPT-App und starten Sie die Tafelrunde neu.', login: 'Bei ChatGPT anmelden', after: 'Ihr Browser öffnet sich. Melden Sie sich dort bei ChatGPT an. Die Tafelrunde merkt die Anmeldung von selbst.' },
  'gemini-cli': { missing: 'Die Gemini CLI fehlt. Im Terminal installieren: <code>npm install -g @google/gemini-cli</code>, dann die Tafelrunde neu starten.', login: 'Bei Google anmelden', after: 'Ein Terminal-Fenster öffnet sich mit Gemini. Wählen Sie dort „Sign in with Google“ und melden Sie sich im Browser an. Danach das Fenster schließen. Die Tafelrunde merkt die Anmeldung von selbst.' }
};

async function initModelPicker() {
  const box = $('#provs');
  if (!box) return () => {};
  let opts = [];
  let poll = null;
  const stop = () => { if (poll) clearInterval(poll); poll = null; };
  const state = (o) => !o.installed ? ['off', 'Nicht eingerichtet'] : o.current ? ['on', 'In Gebrauch'] : o.loggedIn === false ? ['warn', 'Nicht angemeldet'] : ['ok', o.loggedIn ? 'Angemeldet' : 'Bereit zur Probe'];
  const render = () => {
    box.innerHTML = opts.map((o) => {
      const [cls, txt] = state(o);
      const h = PROV_HELP[o.id] || {};
      const models = o.models?.length ? o.models : [{ id: o.defaultModel, name: o.defaultModel }];
      const sel = o.current || o.defaultModel;
      return `<li class="prov ${cls}" data-prov="${esc(o.id)}">
        <div class="prov-h"><b>${esc(o.name)}</b><span class="prov-via">${esc(o.vendor)} · ${esc(o.via)}</span><span class="prov-st ${cls}">${esc(txt)}</span></div>
        <p class="prov-priv${o.warn ? ' warn' : ''}">${esc(o.privacy)}</p>
        ${!o.installed ? `<p class="prov-miss">${h.missing || ''}</p>` : `<div class="prov-act">
          <label class="sr-only" for="m-${esc(o.id)}">Modell für ${esc(o.name)}</label>
          <select id="m-${esc(o.id)}" class="input" data-model>${models.map((m) => `<option value="${esc(m.id)}" ${m.id === sel ? 'selected' : ''}>${esc(m.name)}${m.id === o.defaultModel ? ' (empfohlen)' : ''}</option>`).join('')}${models.some((m) => m.id === sel) ? '' : `<option value="${esc(sel)}" selected>${esc(sel)}</option>`}</select>
          ${o.loggedIn === false && h.login ? `<button type="button" class="btn" data-login>${esc(h.login)}</button>` : ''}
          <button type="button" class="btn ${o.loggedIn === false ? 'quiet' : ''}" data-use>${o.current && STATUS.provider.chosen ? 'Modell wechseln' : 'Prüfen und verwenden'}</button>
        </div>`}
        <p class="prov-msg" aria-live="polite"></p>
      </li>`;
    }).join('');
  };
  const load = async () => { opts = (await api('providers')).options; render(); };
  const ackBox = () => {
    const p = STATUS.provider;
    $('#prov-ack').innerHTML = p.live && !p.acknowledged ? `<div class="notice"><label class="check"><input type="checkbox" id="ack2"><span>Verstanden: Lage, Einwürfe und die Profile der Mitglieder gehen an ${esc(p.destination)}.</span></label></div>` : '';
    $('#ack2')?.addEventListener('change', async () => { STATUS.provider = (await api('ack', { method: 'POST' })).provider; ackBox(); toast('Bestätigt. Der Rat kann tagen.'); });
  };
  try { await load(); } catch (e) { box.innerHTML = `<li class="prov-wait">${esc(e.message)}</li>`; }
  ackBox();
  box.addEventListener('click', async (e) => {
    const li = e.target.closest('[data-prov]');
    if (!li) return;
    const id = li.dataset.prov;
    const msg = $('.prov-msg', li);
    const o = opts.find((x) => x.id === id);
    if (e.target.closest('[data-login]')) {
      try {
        await api(`providers/${encodeURIComponent(id)}/login`, { method: 'POST', body: {} });
        msg.innerHTML = PROV_HELP[id]?.after || '';
        stop();
        let n = 0;
        poll = setInterval(async () => {
          if (++n > 60 || !document.body.contains(box)) return stop();
          const fresh = (await api('providers').catch(() => null))?.options;
          const f = fresh?.find((x) => x.id === id);
          if (f?.loggedIn) { stop(); opts = fresh; render(); $(`[data-prov="${id}"] .prov-msg`).textContent = 'Angemeldet. Jetzt „Prüfen und verwenden“ klicken.'; }
        }, 3000);
      } catch (err) { msg.textContent = err.message; }
    }
    const use = e.target.closest('[data-use]');
    if (use) {
      const model = $('[data-model]', li).value;
      $$('button', box).forEach((b) => { b.disabled = true; });
      msg.textContent = `Probefrage an ${o.name} läuft …`;
      try {
        const r = await api('providers/select', { method: 'POST', body: { id, model } });
        STATUS.provider = r.provider;
        $$('[data-nav="/einrichtung"]').forEach((a) => a.classList.toggle('warn', !STATUS.provider.live));
        await load();
        $(`[data-prov="${id}"] .prov-msg`).innerHTML = `Antwort nach ${String(r.probe.seconds).replace('.', ',')} s: „${esc(r.probe.text)}“ Ab jetzt berät der Rat mit ${esc(o.name)}.`;
        ackBox();
      } catch (err) {
        $$('button', box).forEach((b) => { b.disabled = false; });
        msg.textContent = err.message;
      }
    }
  });
  return stop;
}

async function viewSetup() {
  document.title = 'Einstellungen – Tafelrunde';
  await loadStatus();
  const p = STATUS.provider;
  const themes = STATUS.themes || [];
  const firstRun = !p.chosen && !p.acknowledged;
  main.innerHTML = `<div class="prose">
    <h1>${firstRun ? 'Willkommen am Tisch' : 'Einstellungen'}</h1>
    ${firstRun ? `<p class="lead">Zuerst eine Frage: Welches Modell soll Ihrem Beirat die Stimme leihen? Sie können sich mit Ihrem Konto bei Claude, ChatGPT oder Gemini anmelden. Das lässt sich hier jederzeit ändern.</p>${modelSectionHtml()}` : ''}
    <h2 id="room-h">Raum</h2>
    <p>Wo Ihr Beirat tagt. Der Raum ändert Farben, Schrift, Tisch und das Papier des Beschlusses, nicht die Beratung.</p>
    <div class="rooms" role="radiogroup" aria-labelledby="room-h">${themes.map((t) => `<button type="button" class="room-opt" role="radio" aria-checked="${t.id === THEME.id}" data-room="${esc(t.id)}">
      <span class="room-pic" style="background-image:url('${esc(t.thumb)}')"><span class="room-sw">${t.swatch.map((c) => `<i style="background:${esc(c)}"></i>`).join('')}</span></span>
      ${t.id === THEME.id ? '<span class="room-on">Gewählt</span>' : ''}
      <span class="room-txt"><b>${esc(t.name)}</b><span>${esc(t.place)}</span></span>
    </button>`).join('')}</div>
${firstRun ? '' : modelSectionHtml()}
    <h2>Was gesendet wird</h2>
    <p>Ihre Lagebeschreibung, Ihre Einwürfe, die Profile der Mitglieder und der bisherige Verlauf der Sitzung. Gespeichert wird alles nur lokal im Ordner <code>data/</code>.</p>
    <p>Mit „Namen schützen“ beim Einberufen gehen Namen von Kollegen, Mandanten oder Kunden nur als Platzhalter hinaus. Die Vorschau zeigt den Text vor dem Absenden.</p>
    <h2>Grenzen je Sitzung</h2>
    <p>Standard: höchstens ${STATUS.limits.maxRounds} Debattenrunden und ${fmtUsd(STATUS.limits.maxCostUsd)} Modellkosten (Listenpreis). Beides lässt sich beim Einberufen ändern. Der Vorsitz beendet die Sitzung früher, wenn eine weitere Runde die Empfehlung voraussichtlich nicht mehr verändert. Ist das Limit erreicht, hält die Sitzung an.</p>
    <form class="cap-form" id="cap-form">
      <label for="cap">Obergrenze je Sitzung in USD</label>
      <div class="cap-row"><input id="cap" class="input" type="number" min="0.2" max="100" step="any" value="${STATUS.limits.capUsd}"><button class="btn" type="submit">Speichern</button></div>
      <p class="hint">Kein Kostenlimit beim Einberufen kann darüber liegen.</p>
    </form>
    <h2 id="api-h">Schnittstellen</h2>
    <p>Andere Programme können Beratungen starten und lesen: Claude (über MCP), Skripte und Automationen (über die REST-API unter <code>/api/v1</code>). Jedes Programm braucht einen eigenen Schlüssel. Es gelten dieselben Kostengrenzen wie hier.</p>
    <div id="keys"></div>
    <form class="cap-form" id="key-form">
      <label for="key-name">Neuer Schlüssel für</label>
      <div class="cap-row"><input id="key-name" class="input" maxlength="60" placeholder="z. B. Claude Code am Laptop" required>
        <select id="key-scope" class="input" aria-label="Zugriff"><option value="voll">Voller Zugriff</option><option value="lesen">Nur lesen</option></select>
        <button class="btn" type="submit">Schlüssel erzeugen</button></div>
      <p class="hint">„Nur lesen“ darf Beratungen, Beschlüsse und Wiedervorlagen abrufen, aber nichts starten, nichts ändern und keine Kosten auslösen.</p>
    </form>
    <div id="key-new"></div>
    <h3 class="sub-h" id="hook-h">Benachrichtigungen (Webhooks)</h3>
    <p>Die Tafelrunde schickt einmal eine Nachricht an eine Adresse, etwa ein Szenario in Make oder n8n, sobald etwas passiert. So muss dort niemand nachfragen.</p>
    <div id="hooks"></div>
    <form class="cap-form wide" id="hook-form">
      <label for="hook-url">Adresse</label>
      <input id="hook-url" class="input" type="url" placeholder="https://hook.eu2.make.com/…" required>
      <fieldset class="hook-ev"><legend>Melden, wenn</legend>
        <label><input type="checkbox" name="ev" value="beschluss" checked> der Beschluss steht</label>
        <label><input type="checkbox" name="ev" value="rueckfrage"> der Vorsitz eine Rückfrage hat</label>
        <label><input type="checkbox" name="ev" value="angehalten"> eine Beratung anhält</label>
      </fieldset>
      <div><button class="btn" type="submit">Webhook anlegen</button></div>
    </form>
    <div id="hook-new"></div>
    <p class="hint">Beschreibung aller Endpunkte: <a href="/api/v1/openapi.json" target="_blank" rel="noopener">openapi.json</a>. Anleitung im Handbuch, Kapitel 13.</p>
  </div>`;
  const origin = location.origin;
  const renderKeys = (keys) => {
    $('#keys').innerHTML = keys.length ? `<ul class="keys">${keys.map((k) => `<li><span><b>${esc(k.name)}</b><small>${k.scope === 'lesen' ? 'nur lesen' : 'voller Zugriff'} · ${esc(k.hint)} · erzeugt ${fmtDate(k.createdAt)}${k.lastUsedAt ? ` · zuletzt benutzt ${fmtDate(k.lastUsedAt)}` : ' · noch nie benutzt'}</small></span><button type="button" class="btn small quiet" data-revoke="${esc(k.id)}">${ic('trash')}<span>Zurückziehen</span></button></li>`).join('')}</ul>` : '<p class="empty">Noch kein Schlüssel. Ohne Schlüssel ist keine Schnittstelle erreichbar.</p>';
  };
  api('settings/apikeys').then(({ keys }) => renderKeys(keys)).catch(() => {});
  $('#keys').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-revoke]');
    if (!b) return;
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.querySelector('span').textContent = 'Wirklich zurückziehen?'; return; }
    try { const { keys } = await api(`settings/apikeys/${encodeURIComponent(b.dataset.revoke)}`, { method: 'DELETE' }); renderKeys(keys); toast('Schlüssel zurückgezogen. Programme damit haben keinen Zugang mehr.'); } catch (err) { toast(err.message); }
  });
  $('#key-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const { key, bridge } = await api('settings/apikeys', { method: 'POST', body: { name: $('#key-name').value, scope: $('#key-scope').value } });
      $('#key-name').value = '';
      const desktop = JSON.stringify({ mcpServers: { tafelrunde: { command: 'node', args: [bridge], env: { TAFEL_URL: origin, TAFEL_API_KEY: key.key } } } }, null, 2);
      const snip = (title, text) => `<div class="snip"><div class="snip-h"><b>${title}</b><button type="button" class="btn small quiet" data-copy>Kopieren</button></div><pre>${esc(text)}</pre></div>`;
      $('#key-new').innerHTML = `<div class="notice key-once"><p><b>Ihr Schlüssel für „${esc(key.name)}“.</b> Er wird nur jetzt angezeigt. Kopieren Sie ihn an einen sicheren Ort.</p>
        ${snip('Schlüssel', key.key)}
        ${snip('Claude Code (Terminal)', `claude mcp add --transport http tafelrunde ${origin}/mcp --header "Authorization: Bearer ${key.key}"`)}
        ${snip('Claude Desktop (claude_desktop_config.json)', desktop)}
        ${snip('REST-API (Terminal)', `curl -H "Authorization: Bearer ${key.key}" ${origin}/api/v1/consultations`)}</div>`;
      const { keys } = await api('settings/apikeys'); renderKeys(keys);
    } catch (err) { toast(err.message); }
  });
  const renderHooks = (hooks) => {
    $('#hooks').innerHTML = hooks.length ? `<ul class="keys">${hooks.map((h) => `<li><span><b>${esc(h.url)}</b><small>${h.events.map((x) => ({ beschluss: 'Beschluss', rueckfrage: 'Rückfrage', angehalten: 'Angehalten' }[x])).join(', ')} · Geheimnis ${esc(h.secretHint)}${h.lastAt ? ` · zuletzt ${fmtDate(h.lastAt)}: ${/^2\d\d$/.test(h.lastStatus) ? 'zugestellt' : `Fehler (${esc(h.lastStatus)})`}` : ' · noch nichts gesendet'}</small></span><span class="key-act"><button type="button" class="btn small quiet" data-hook-test="${esc(h.id)}">Testen</button><button type="button" class="btn small quiet" data-hook-del="${esc(h.id)}">${ic('trash')}<span>Entfernen</span></button></span></li>`).join('')}</ul>` : '<p class="empty">Noch kein Webhook.</p>';
  };
  api('settings/webhooks').then(({ hooks }) => renderHooks(hooks)).catch(() => {});
  $('#hooks').addEventListener('click', async (e) => {
    const t = e.target.closest('[data-hook-test]');
    const d = e.target.closest('[data-hook-del]');
    try {
      if (t) { t.disabled = true; const { result, hooks } = await api(`settings/webhooks/${encodeURIComponent(t.dataset.hookTest)}/test`, { method: 'POST', body: {} }); renderHooks(hooks); toast(result.ok ? `Testnachricht zugestellt (${result.status}).` : `Nicht zugestellt: ${result.status}.`); }
      if (d) {
        if (d.dataset.sure !== '1') { d.dataset.sure = '1'; d.querySelector('span').textContent = 'Wirklich entfernen?'; return; }
        const { hooks } = await api(`settings/webhooks/${encodeURIComponent(d.dataset.hookDel)}`, { method: 'DELETE' }); renderHooks(hooks); toast('Webhook entfernt.');
      }
    } catch (err) { toast(err.message); }
  });
  $('#hook-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const events = $$('#hook-form [name="ev"]:checked').map((x) => x.value);
      const { hook, hooks } = await api('settings/webhooks', { method: 'POST', body: { url: $('#hook-url').value, events } });
      $('#hook-url').value = '';
      renderHooks(hooks);
      $('#hook-new').innerHTML = `<div class="notice key-once"><p><b>Webhook angelegt.</b> Jede Nachricht ist mit diesem Geheimnis signiert (Kopfzeile <code>X-Tafelrunde-Signature: sha256=…</code>, HMAC über den Text). Es wird nur jetzt angezeigt.</p><div class="snip"><div class="snip-h"><b>Geheimnis</b><button type="button" class="btn small quiet" data-copy>Kopieren</button></div><pre>${esc(hook.secret)}</pre></div></div>`;
    } catch (err) { toast(err.message); }
  });
  $('#hook-new').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-copy]');
    if (!b) return;
    try { await navigator.clipboard.writeText(b.closest('.snip').querySelector('pre').textContent); b.textContent = 'Kopiert'; } catch { toast('Kopieren nicht möglich. Bitte markieren und kopieren.'); }
  });
  $('#key-new').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-copy]');
    if (!b) return;
    try { await navigator.clipboard.writeText(b.closest('.snip').querySelector('pre').textContent); b.textContent = 'Kopiert'; setTimeout(() => { b.textContent = 'Kopieren'; }, 1600); } catch { toast('Kopieren nicht möglich. Bitte markieren und kopieren.'); }
  });
  initModelPicker().then((stopPick) => { const prev = cleanup; cleanup = () => { stopPick(); prev(); }; });
  $$('[data-room]').forEach((b) => b.addEventListener('click', async () => {
    const id = b.dataset.room;
    if (id === THEME.id) return;
    const prev = THEME.id;
    applyTheme(id);
    $$('[data-room]').forEach((x) => { const on = x.dataset.room === id; x.setAttribute('aria-checked', on); x.querySelector('.room-on')?.remove(); if (on) x.querySelector('.room-pic').insertAdjacentHTML('afterend', '<span class="room-on">Gewählt</span>'); });
    try { await api('settings/theme', { method: 'PUT', body: { theme: id } }); STATUS.theme = id; toast(`Raum gewechselt: ${THEME.name}.`); }
    catch (err) { applyTheme(prev); toast(err.message); }
  }));
  $('.rooms')?.addEventListener('keydown', (e) => {
    if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) return;
    const all = $$('[data-room]'); const i = all.indexOf(document.activeElement); if (i < 0) return;
    e.preventDefault(); all[(i + (['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : all.length - 1)) % all.length].focus();
  });
  $('#cap-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try { const { limits } = await api('settings/limits', { method: 'PUT', body: { capUsd: +$('#cap').value } }); STATUS.limits = limits; toast(`Obergrenze gespeichert: ${fmtUsd(limits.capUsd)} je Sitzung.`); } catch (err) { toast(err.message); }
  });
}

route();
if (!(location.hash.slice(1) || '/').match(/^\/?$/)) api('sessions').then(({ sessions }) => setDueBadge(sessions.filter((s) => s.due).length)).catch(() => {});
