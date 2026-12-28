// Forschungs- und Kulturbaum (eine Ansicht, zwei Datenquellen, siehe QUELLEN): großes Vollbild-Fenster mit dem ganzen Baum (Canvas), Suche/Filter, Detailpanel und Warteschlangen-Leiste.
// Verschieben per Ziehen (Maus/Touch), Zoom per Mausrad, Zwei-Finger-Geste und Knöpfen.
import { ui, el, symbol, fenster, fehler, toast, zahl, dauerText, balken, tip } from './basis.js';
import { EUREKAS_FORSCHUNG, EUREKAS_CIVIC } from '../../shared/daten/eurekas.js';
import { sprite } from '../grafik/bilder.js';
import { T } from '../texte.js';
import { an, du, forschungsFortschritt, serverJetzt } from '../kern/zustand.js';
import { befehl } from '../kern/netz.js';
import { forschungZeitTempo } from '../../shared/regeln.js';
import { FORSCHUNGEN, FORSCHUNG, NACHFOLGER, EINHEIT, GEB, WUNDER_NACH_ID, VERBESSERUNG, ROHSTOFF, ZEITALTER, CIVICS, CIVIC, CIVIC_NACHFOLGER, CIVIC_SPALTEN_ZEITALTER, POLITIKKARTE, REGIERUNG } from '../../shared/daten/index.js';
import { SPALTEN_ZEITALTER } from '../../shared/daten/forschung.js';
import { STD } from '../../shared/regeln.js';

// ---------- Datenquellen: Forschung (Wissenschaft) und Kultur (Civics) ----------
/** Civics bekommen für die Anordnung im Baum einen "Zweig" aus ihrer Freischaltung (Kartenkategorie, Regierung = Staat). */
const CIVIC_ZWEIG = { militaer: 'militaer', wirtschaft: 'wirtschaft', diplomatie: 'staat', joker: 'wissen' };
for (const c of CIVICS) {
  const k = c.freischaltet.find((x) => x.art === 'politikkarte');
  c.zweig ||= c.freischaltet.some((x) => x.art === 'regierung') ? 'staat' : k ? CIVIC_ZWEIG[POLITIKKARTE[k.id]?.kategorie] || 'wissen' : 'wirtschaft';
}
const civicStand = () => du()?.civics;
/** Kulturpunkte der aktiven Civic jetzt (zwischen zwei Server-Abrechnungen hochgerechnet). */
function civicPunkte() { const c = civicStand(); if (!c?.aktiv) return 0; const seit = Math.max(0, serverJetzt() - (du()?.stand_um || serverJetzt())); return (c.punkte || 0) + (c.rate || 0) * seit / STD; }
/** Eureka/Inspiration eines Knotens: Bedingungstext, erfüllt?, Stand [wert, ziel] (nur für nahe Zeitalter vom Server). */
function eurekaInfo(daten, art, id) {
  const eu = daten[id]; if (!eu) return null;
  const e = du()?.eurekas;
  return { text: eu.text, erfuellt: !!e?.erfuellt?.[art + ':' + id], stand: e?.stand?.[art]?.[id] || null };
}
const QUELLEN = {
  forschung: {
    name: 'forschung', liste: FORSCHUNGEN, nach: FORSCHUNG, nachfolger: NACHFOLGER, spaltenZeitalter: SPALTEN_ZEITALTER,
    zweige: ['see', 'wirtschaft', 'staat', 'wissen', 'raumfahrt', 'industrie', 'luft', 'militaer'], symbol: 'forschung',
    eureka: (id) => eurekaInfo(EUREKAS_FORSCHUNG, 'f', id),
    stand: () => du()?.forschung, befehl: 'forschen', schlangeBefehl: 'forschung_schlange',
    fortschritt: () => forschungsFortschritt(), teil: (id) => du()?.forschung?.teil?.[id] || 0,
    dauerMs: (f) => { let d = f.dauer; if (f.wiederholbar) d *= 1 + 0.15 * (du()?.forschung?.erforscht?.[f.id] || 0); return d * 1000 / forschungZeitTempo(f.zeitalter || 0) / (1 + Math.max(0, du()?.raten?.wissenschaft || 0) / 100); },
    titel: () => T.baum.titel,
  },
  kultur: {
    name: 'kultur', liste: CIVICS, nach: CIVIC, nachfolger: CIVIC_NACHFOLGER, spaltenZeitalter: CIVIC_SPALTEN_ZEITALTER,
    zweige: ['wirtschaft', 'staat', 'wissen', 'militaer'], symbol: 'kultur',
    eureka: (id) => eurekaInfo(EUREKAS_CIVIC, 'c', id),
    stand: civicStand, befehl: 'civic', schlangeBefehl: 'civic_schlange',
    fortschritt: () => { const c = civicStand(); const k = CIVIC[c?.aktiv]?.kosten; return k ? Math.min(1, civicPunkte() / k) : 0; },
    teil: (id) => (civicStand()?.teil?.[id] || 0) / (CIVIC[id]?.kosten || 1),
    dauerMs: (c) => { const r = civicStand()?.rate || 0; return r > 0 ? c.kosten / r * STD : Infinity; },
    titel: () => T.kultur.titel,
  },
};
let Q = QUELLEN.forschung;

/** Texte des Baums; für den Kulturbaum überschreibt T.kultur.baum einzelne Einträge. */
const TB = () => (Q?.name === 'kultur' ? { ...T.baum, ...T.kultur.baum } : T.baum);
const LAYOUTS = {};

// ---------- Maße (Weltkoordinaten) ----------
const NW = 238, NH = 84;          // Knotengröße
const CW = 322;                   // Spaltenabstand (Knoten + Linienkanal)
const RH = 130;                   // Zeilenabstand (unter dem Knoten steht die Eureka-Bedingung)
const PADX = 64, TOP = 74, UNTEN = 46;
const KANAL = CW - NW;
const MIN_ZOOM = 0.12;


const OPTION_SYM = { krieg: 'krieg', frieden: 'frieden', tausch: 'handel', offene_grenzen: 'offene_grenzen', einschiffen: 'see', karten_tausch: 'karte_tausch', tribut: 'tribut', aufruesten: 'aufruesten', pluendern: 'pluendern', buendnis: 'buendnis', stadtstaat_buendnis: 'buendnis', tiefsee_einschiffen: 'see', forschungsabkommen: 'forschungsabkommen', bauplatz_2: 'bau', bauplatz_3: 'bau', luftlandung: 'luft', atomschlag: 'atom', korps: 'staerke', armee: 'staerke', handelsabkommen: 'handel', embargo: 'warnung' };
const BONUS_SYM = { wissenschaft_prozent: 'wissenschaft', gold_prozent: 'gold', produktion_prozent: 'produktion', kultur_prozent: 'kultur', nahrung_prozent: 'nahrung', zufriedenheit: 'zufriedenheit', tempo_land: 'tempo', tempo_see: 'see', heilung_prozent: 'hp', stadt_staerke: 'schild', stadt_hp: 'hp', lager: 'lager', unterhalt_rabatt: 'gold', sicht: 'sicht', handel_gold_prozent: 'handel', grenzwachstum_prozent: 'karte', bauzeit_prozent: 'bau', arbeiter_tempo: 'arbeiten', erfahrung_prozent: 'befoerderung', bauplaetze: 'bau', handelsrouten: 'handel', spione: 'sicht' };

// Farben je Zustand: Karte oben und unten, Rand, Text, Linie
const FARBE = {
  erforscht: { f: '#2b5a80', d: '#163551', r: '#8fc4ea', t: '#f2f8ff', linie: '#7fb9e2' },
  aktiv: { f: '#b98a35', d: '#6b4a14', r: '#ffe9a8', t: '#fffaf0', linie: '#ffd873' },
  schlange: { f: '#4c7a3a', d: '#274a1f', r: '#b4e594', t: '#f4ffe9', linie: '#a4dc80' },
  erforschbar: { f: '#4b6080', d: '#283a56', r: '#e6c47b', t: '#fff6e0', linie: '#cbb98c' },
  gesperrt: { f: '#1b2a40', d: '#111d30', r: '#3f5674', t: '#93a4ba', linie: '#3d526f' },
};

// ---------- Layout (einmalig berechnet) ----------
function layout() {
  if (LAYOUTS[Q.name]) return LAYOUTS[Q.name];
  const spalten = [];
  for (const f of Q.liste) (spalten[f.spalte] ||= []).push(f);
  const maxN = Math.max(...spalten.map((s) => s?.length || 0));
  const R = maxN + 1;
  // Zweige als Bänder: Mittelpunkt je Zweig nach Anteil
  const anzahl = {}; for (const f of Q.liste) anzahl[f.zweig] = (anzahl[f.zweig] || 0) + 1;
  const band = {}; let kum = 0;
  for (const z of Q.zweige) { const n = anzahl[z] || 0; band[z] = ((kum + n / 2) / Q.liste.length) * (R - 1); kum += n; }
  for (const f of Q.liste) if (band[f.zweig] == null) band[f.zweig] = (R - 1) / 2;
  const reihe = {};
  const zuweisen = (spalte, wunsch) => {
    const l = [...spalte].sort((a, b) => wunsch[a.id] - wunsch[b.id] || band[a.zweig] - band[b.zweig]);
    const n = l.length, INF = 1e9;
    const dp = Array.from({ length: n }, () => new Array(R).fill(INF)), von = Array.from({ length: n }, () => new Array(R).fill(-1));
    for (let r = 0; r < R; r++) dp[0][r] = (r - wunsch[l[0].id]) ** 2;
    for (let i = 1; i < n; i++) {
      let best = INF, bi = -1;
      for (let r = 0; r < R; r++) {
        if (r > 0 && dp[i - 1][r - 1] < best) { best = dp[i - 1][r - 1]; bi = r - 1; }
        if (bi >= 0) { dp[i][r] = best + (r - wunsch[l[i].id]) ** 2; von[i][r] = bi; }
      }
    }
    let r = 0; for (let k = 1; k < R; k++) if (dp[n - 1][k] < dp[n - 1][r]) r = k;
    for (let i = n - 1; i >= 0; i--) { reihe[l[i].id] = r; r = von[i][r]; }
  };
  const mittel = (ids) => ids.reduce((a, x) => a + reihe[x], 0) / ids.length;
  const kreuzungen = () => {
    const kanten = [];
    for (const f of Q.liste) for (const p of f.voraussetzungen) kanten.push([Q.nach[p].spalte, reihe[p], f.spalte, reihe[f.id]]);
    let k = 0;
    for (let i = 0; i < kanten.length; i++) for (let j = i + 1; j < kanten.length; j++) {
      const a = kanten[i], b = kanten[j];
      const c1 = Math.max(a[0], b[0]), c2 = Math.min(a[2], b[2]);
      if (c2 <= c1) continue;
      const y = (e, c) => e[1] + (e[3] - e[1]) * (c - e[0]) / (e[2] - e[0]);
      if ((y(a, c1) - y(b, c1)) * (y(a, c2) - y(b, c2)) < 0) k++;
    }
    return k;
  };
  // Start: Bänder
  const w0 = {}; for (const f of Q.liste) w0[f.id] = band[f.zweig];
  for (const s of spalten) if (s) zuweisen(s, w0);
  let bester = { ...reihe }, besterWert = kreuzungen();
  for (let iter = 0; iter < 10; iter++) {
    const w = {};
    const vor = iter % 2 === 0;
    const reihenfolge = vor ? spalten : [...spalten].reverse();
    for (const s of reihenfolge) {
      if (!s) continue;
      for (const f of s) {
        const nach = Q.nachfolger[f.id] || [];
        const nb = vor ? f.voraussetzungen : nach;
        const b = nb.length ? mittel(nb) : band[f.zweig];
        w[f.id] = 0.72 * b + 0.28 * band[f.zweig];
      }
      zuweisen(s, w);
    }
    const k = kreuzungen();
    if (k < besterWert) { besterWert = k; bester = { ...reihe }; }
  }
  Object.assign(reihe, bester);
  const pos = {};
  const belegt = Array.from({ length: spalten.length }, () => new Array(R).fill(null));
  for (const f of Q.liste) {
    pos[f.id] = { x: PADX + f.spalte * CW, y: TOP + reihe[f.id] * RH, reihe: reihe[f.id], spalte: f.spalte };
    belegt[f.spalte][reihe[f.id]] = f.id;
  }
  const W = PADX * 2 + (spalten.length - 1) * CW + NW, H = TOP + (R - 1) * RH + NH + UNTEN;
  // Kanten rechtwinklig führen
  const kanalMitte = (c) => PADX + c * CW + NW + KANAL / 2;
  const frei = (r, c1, c2) => { for (let c = c1; c <= c2; c++) if (belegt[c]?.[r]) return false; return true; };
  const kanten = [];
  for (const f of Q.liste) {
    const b = pos[f.id];
    for (const pid of f.voraussetzungen) {
      const a = pos[pid];
      const x1 = a.x + NW, y1 = a.y + NH / 2, x2 = b.x, y2 = b.y + NH / 2;
      const versatz = ((b.reihe % 3) - 1) * 9;
      const mZiel = kanalMitte(b.spalte - 1) + versatz, mQuelle = kanalMitte(a.spalte) + versatz;
      let p;
      if (b.spalte - a.spalte <= 1 || frei(a.reihe, a.spalte + 1, b.spalte - 1)) p = [x1, y1, mZiel, y1, mZiel, y2, x2, y2];
      else if (frei(b.reihe, a.spalte + 1, b.spalte - 1)) p = [x1, y1, mQuelle, y1, mQuelle, y2, x2, y2];
      else {
        // durch den Zwischenraum zwischen zwei Zeilen
        let g;
        if (a.reihe === b.reihe) g = a.reihe + (a.reihe < R - 1 ? 1 : 0);
        else g = Math.round((Math.min(a.reihe, b.reihe) + Math.max(a.reihe, b.reihe) + 1) / 2);
        const yg = TOP + g * RH - (RH - NH) / 2;
        p = [x1, y1, mQuelle, y1, mQuelle, yg, mZiel, yg, mZiel, y2, x2, y2];
      }
      kanten.push({ von: pid, nach: f.id, p, x0: Math.min(x1, x2), x1: Math.max(x1, x2) });
    }
  }
  LAYOUTS[Q.name] = { pos, W, H, R, kanten, kreuzungen: besterWert };
  return LAYOUTS[Q.name];
}

// ---------- Hilfen ----------
const norm = (s) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
const wissenschaft = () => du()?.raten?.wissenschaft || 0;
const erforscht = () => Q.stand()?.erforscht || {};

/** Dauer in ms bei aktueller Wissenschaft (ohne Teilfortschritt). */
function dauerMs(f) { return Q.dauerMs(f); }
/** Restdauer in ms (berücksichtigt aktive Forschung und Teilfortschritt). */
function restMs(id) {
  const fo = Q.stand(), f = Q.nach[id];
  if (fo?.aktiv === id) return fo.fertig_um ? Math.max(0, fo.fertig_um - serverJetzt()) : dauerMs(f) * (1 - Q.fortschritt());
  return dauerMs(f) * (1 - Q.teil(id));
}
/** Fehlende Voraussetzungen (inkl. id) in Reihenfolge, wie der Server sie vorschaltet. */
function weg(id, bekannt) {
  const erg = [], gesehen = new Set();
  const besuche = (x) => {
    if (gesehen.has(x)) return; gesehen.add(x);
    const f = Q.nach[x];
    if (!f || (bekannt[x] && !(x === id && f.wiederholbar))) return;
    for (const p of f.voraussetzungen) besuche(p);
    erg.push(x);
  };
  besuche(id);
  return erg;
}
function zustand(id) {
  const fo = Q.stand(), f = Q.nach[id];
  if (!fo) return 'gesperrt';
  if (fo.aktiv === id) return 'aktiv';
  if (fo.schlange?.includes(id)) return 'schlange';
  if (fo.erforscht[id] && !f.wiederholbar) return 'erforscht';
  if (f.voraussetzungen.every((p) => fo.erforscht[p])) return 'erforschbar';
  return 'gesperrt';
}
function alleNachfolger(id) {
  const s = new Set(), stapel = [id];
  while (stapel.length) for (const n of Q.nachfolger[stapel.pop()] || []) if (!s.has(n)) { s.add(n); stapel.push(n); }
  return s;
}
function alleVorgaenger(id) {
  const s = new Set(), stapel = [id];
  while (stapel.length) for (const p of Q.nach[stapel.pop()]?.voraussetzungen || []) if (!s.has(p)) { s.add(p); stapel.push(p); }
  return s;
}

function bonusText(id, w) { const t = TB().bonus[id]; return t ? t(w) : `${id}: ${w}`; }
function wirkungText(w = {}) {
  const t = [], N = TB().werte;
  for (const [k, v] of Object.entries(w)) {
    if (k === 'pro_einwohner') { for (const [a, x] of Object.entries(v)) t.push(`+${zahl(x, x % 1 ? 1 : 0)} ${N[a] || a} ${TB().jeEinwohner}`); continue; }
    if (k === 'material') { for (const [a, x] of Object.entries(v)) t.push(`+${x} ${N[a] || a}/h`); continue; }
    const f = TB().wirkung[k];
    if (f) t.push(f(v)); else if (typeof v === 'number') t.push(`${k} ${v}`);
  }
  return t.join(', ');
}
/** Freischaltung → { bild: sprite-Canvas, sym: DOM-Symbol, titel, text } */
function freiInfo(x) {
  const B = TB();
  switch (x.art) {
    case 'einheit': { const d = EINHEIT[x.id]; const farbe = du()?.farbe; return { kat: 'einheit', id: x.id, o: { farbe }, titel: d?.name || x.id, art: B.arten.einheit, text: d ? B.einheitWerte(d) : '' }; }
    case 'gebaeude': { const d = GEB[x.id]; return { kat: 'gebaeude', id: x.id, titel: d?.name || x.id, art: B.arten.gebaeude, text: d ? (wirkungText(d.wirkung) || d.beschreibung) : '' }; }
    case 'wunder': { const d = WUNDER_NACH_ID[x.id]; const r = d?.reich ? Object.entries(d.reich).map(([k, v]) => bonusText(k, v)).join(', ') : ''; return { kat: 'wunder', id: x.id, titel: d?.name || x.id, art: B.arten.wunder, text: [d?.spezial || r, d ? wirkungText(d.wirkung) : ''].filter(Boolean).join(' · ') || d?.beschreibung || '' }; }
    case 'verbesserung': { const d = VERBESSERUNG[x.id]; return { kat: 'verbesserung', id: x.id, titel: d?.name || x.id, art: B.arten.verbesserung, text: d?.beschreibung || '' }; }
    case 'rohstoff': { const d = ROHSTOFF[x.id]; return { kat: 'rohstoff', id: x.id, titel: d?.name || x.id, art: B.arten.rohstoff, text: B.rohstoffSichtbar }; }
    case 'option': return { kat: 'ui', id: OPTION_SYM[x.id] || 'stern_voll', titel: B.optionen[x.id] || x.id, art: B.arten.option, text: '' };
    case 'bonus': return { kat: 'ui', id: BONUS_SYM[x.id] || 'plus', titel: bonusText(x.id, x.wert), art: B.arten.bonus, text: '' };
    case 'politikkarte': { const k = POLITIKKARTE[x.id]; return { kat: 'ui', id: { militaer: 'krieg', wirtschaft: 'gold', diplomatie: 'diplomatie', joker: 'stern_voll' }[k?.kategorie] || 'stern_voll', titel: k?.name || x.id, art: T.kultur.baum.karteArt(T.regierung.kat[k?.kategorie] || ''), text: k?.text || '' }; }
    case 'regierung': { const r = REGIERUNG[x.id]; return { kat: 'ui', id: 'krone', titel: r?.name || x.id, art: T.kultur.baum.regierungArt, text: r?.beschreibung || '' }; }
    default: return { kat: 'ui', id: 'stern_leer', titel: x.id, art: '', text: '' };
  }
}
const spriteVon = (i) => sprite(i.kat, i.id, i.o || {}) || sprite('ui', 'stern_leer');

// ---------- CSS ----------
// ---------- Fenster ----------
let offen = null;

/** Kulturbaum: dieselbe Ansicht mit den Civics. */
export function oeffneKultur(id) { oeffneBaum('kultur', id); }
export function oeffneForschung(id) { oeffneBaum('forschung', id); }
function oeffneBaum(quelle, id) {
  if (offen && Q.name !== quelle) offen.fenster.schliessen();
  Q = QUELLEN[quelle];
  if (offen) { if (id && Q.nach[id]) offen.waehle(id, true); return; }
  const L = layout();
  const B = TB();
  // Zustand der Ansicht
  const ansicht = { s: 1, ox: 0, oy: 0 };
  let auswahl = null, hover = null, suchText = '', treffer = [], trefferNr = -1;
  let filter = 'alle';
  let filterMenge = null;      // Set von IDs, die hervorgehoben sind (null = alle normal)
  let markiert = null;         // Auswahl-Vorgänger-/Nachfolger-Hervorhebung
  let zust = {};
  let bw = 0, bh = 0, dpr = 1, ctx = null, cv = null, buehne = null, detailEl = null, leisteEl = null, schlangeEl = null;
  let zeichnenAngefragt = false, animation = null, lebt = false;
  const abmelden = [];
  const symbole = {};          // Freischaltungs-Sprites je Forschung
  for (const f of Q.liste) symbole[f.id] = f.freischaltet.map((x) => spriteVon(freiInfo(x)));
  const namenKurz = {};

  const zustaendeNeu = () => { zust = {}; for (const f of Q.liste) zust[f.id] = zustand(f.id); };
  zustaendeNeu();

  // ----- Kopfzeile -----
  const suchFeld = el('input', { type: 'search', placeholder: B.suche, 'aria-label': B.suche, autocomplete: 'off', spellcheck: 'false' });
  const trefferEl = el('div.fb-treffer.pix.versteckt');
  const filterEl = el('select.fb-filter', { 'aria-label': B.filter, tip: B.filterTip });
  const kopf = el('div.fb-kopf', el('div.fb-suche', symbol('ui', 'suche', { px: 18 }), suchFeld, trefferEl), filterEl);

  const f = fenster(B.titel, (innen) => {
    innen.classList.add('fb-innen');
    cv = el('canvas.fb-cv', { 'aria-label': B.titel });
    ctx = cv.getContext('2d');
    const zoom = el('div.fb-zoom',
      el('button.knopf', { text: '+', 'aria-label': B.zoomRein, tip: B.zoomRein, onclick: () => zoomUm(1.3) }),
      el('button.knopf', { text: '−', 'aria-label': B.zoomRaus, tip: B.zoomRaus, onclick: () => zoomUm(1 / 1.3) }),
      el('button.knopf', { 'aria-label': B.zurAktuellen, tip: B.zurAktuellen, onclick: () => springeZuStart(true) }, symbol('ui', Q.symbol, { px: 20 })),
    );
    detailEl = el('div.fb-detail.pix.versteckt');
    buehne = el('div.fb-buehne', cv, zoom, detailEl);
    schlangeEl = el('div.fb-schlange');
    const leg = (z, t) => el('span', el('i', { style: { background: FARBE[z].f, borderColor: FARBE[z].r } }), t);
    leisteEl = el('div.fb-leiste', schlangeEl, el('div.fb-legende', leg('erforscht', B.zustaende.erforscht), leg('aktiv', B.zustaende.aktiv), leg('schlange', B.zustaende.schlange), leg('erforschbar', B.zustaende.erforschbar), leg('gesperrt', B.zustaende.gesperrt)));
    innen.append(buehne, leisteEl);
  }, { breite: 'voll', symbol: symbol('ui', Q.symbol, { px: 24 }), kopf, beiSchliessen: () => { for (const a of abmelden) a(); offen = null; } });

  // ----- Filter -----
  function filterOptionen() {
    const opts = [['alle', B.filterAlle], ['erforschbar', B.filterErforschbar], ['offen', B.filterOffen]];
    for (const z of Q.zweige) opts.push(['zweig:' + z, B.zweigPraefix + B.zweige[z]]);
    if (filter.startsWith('braucht:')) opts.push([filter, B.brauchtPraefix + Q.nach[filter.slice(8)].name]);
    else if (auswahl) opts.push(['braucht:' + auswahl, B.brauchtPraefix + Q.nach[auswahl].name]);
    filterEl.replaceChildren(...opts.map(([v, t]) => el('option', { value: v, text: t, selected: v === filter })));
  }
  function setzeFilter(v, springen = true) {
    filter = v;
    filterOptionen();
    if (v === 'alle') filterMenge = null;
    else if (v === 'erforschbar') filterMenge = new Set(Q.liste.filter((x) => zust[x.id] === 'erforschbar' || zust[x.id] === 'aktiv').map((x) => x.id));
    else if (v === 'offen') filterMenge = new Set(Q.liste.filter((x) => zust[x.id] !== 'erforscht').map((x) => x.id));
    else if (v.startsWith('zweig:')) filterMenge = new Set(Q.liste.filter((x) => x.zweig === v.slice(6)).map((x) => x.id));
    else if (v.startsWith('braucht:')) { const id = v.slice(8); filterMenge = alleNachfolger(id); filterMenge.add(id); }
    if (springen && filterMenge?.size) {
      // zum ersten Treffer, falls keiner sichtbar ist
      const sichtbar = [...filterMenge].some((x) => imBild(x));
      if (!sichtbar) { const erst = [...filterMenge].sort((a, b) => Q.nach[a].spalte - Q.nach[b].spalte)[0]; zentriere(erst, true); }
    }
    bitte();
  }
  filterEl.addEventListener('change', () => setzeFilter(filterEl.value));
  filterOptionen();

  // ----- Suche -----
  function suche() {
    suchText = norm(suchFeld.value.trim());
    trefferNr = -1;
    treffer = suchText ? Q.liste.filter((x) => norm(x.name).includes(suchText) || x.freischaltet.some((y) => norm(freiInfo(y).titel).includes(suchText))).map((x) => x.id) : [];
    treffer.sort((a, b) => (norm(Q.nach[b].name).includes(suchText) - norm(Q.nach[a].name).includes(suchText)) || Q.nach[a].spalte - Q.nach[b].spalte);
    if (!suchText) { trefferEl.classList.add('versteckt'); bitte(); return; }
    trefferEl.replaceChildren(...(treffer.length ? treffer.slice(0, 30).map((x, i) => {
      const fo = Q.nach[x];
      const nebenbei = !norm(fo.name).includes(suchText) ? fo.freischaltet.map((y) => freiInfo(y).titel).find((t) => norm(t).includes(suchText)) : null;
      return el('div.eintrag', { onclick: () => { trefferNr = i; springeTreffer(); trefferEl.classList.add('versteckt'); } }, symbol('zweig', fo.zweig, { px: 20 }),
        el('div', el('b', { text: fo.name }), el('span.klein', { text: ' · ' + B.zustaende[zust[x]] + (nebenbei ? ' · ' + nebenbei : '') })));
    }) : [el('div.klein', { text: B.keineTreffer, style: { padding: '6px' } })]));
    trefferEl.classList.remove('versteckt');
    bitte();
  }
  function springeTreffer() {
    if (!treffer.length) return;
    if (trefferNr < 0) trefferNr = 0;
    const id = treffer[trefferNr % treffer.length];
    waehle(id, true);
  }
  suchFeld.addEventListener('input', suche);
  suchFeld.addEventListener('focus', () => { if (suchText) trefferEl.classList.remove('versteckt'); });
  suchFeld.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); trefferNr = (trefferNr + 1) % Math.max(1, treffer.length); springeTreffer(); trefferEl.classList.add('versteckt'); }
    else if (e.key === 'Escape' && suchFeld.value) { e.stopPropagation(); suchFeld.value = ''; suche(); }
  });
  const ausserhalb = (e) => { if (!kopf.contains(e.target)) trefferEl.classList.add('versteckt'); };
  document.addEventListener('pointerdown', ausserhalb, true);
  abmelden.push(() => document.removeEventListener('pointerdown', ausserhalb, true));

  // ----- Ansicht -----
  function sichtBreite() { return detailEl && !detailEl.classList.contains('versteckt') && bw > 760 ? bw - detailEl.offsetWidth - 12 : bw; }
  function sichtHoehe() { return detailEl && !detailEl.classList.contains('versteckt') && bw <= 760 ? bh - detailEl.offsetHeight - 12 : bh; }
  function begrenze(v = ansicht) {
    v.s = Math.max(MIN_ZOOM, Math.min(1.8, v.s));
    const w = L.W * v.s, h = L.H * v.s;
    const rand = 80;
    v.ox = w + 2 * rand < bw ? (bw - w) / 2 : Math.min(rand, Math.max(bw - w - rand - (bw - sichtBreite()), v.ox));
    v.oy = h + 2 * 20 < bh ? (bh - h) / 2 : Math.min(20, Math.max(bh - h - 20 - (bh - sichtHoehe()), v.oy));
    return v;
  }
  function groesse() {
    const r = buehne.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    bw = Math.max(1, r.width); bh = Math.max(1, r.height);
    cv.width = Math.round(bw * dpr); cv.height = Math.round(bh * dpr);
    begrenze(); bitte();
  }
  function imBild(id) {
    const p = L.pos[id];
    const x = p.x * ansicht.s + ansicht.ox, y = p.y * ansicht.s + ansicht.oy;
    return x > 0 && y > 0 && x + NW * ansicht.s < sichtBreite() && y + NH * ansicht.s < sichtHoehe();
  }
  function ziel(id, s) {
    const p = L.pos[id];
    return begrenze({ s, ox: sichtBreite() / 2 - (p.x + NW / 2) * s, oy: sichtHoehe() / 2 - (p.y + NH / 2) * s });
  }
  function bewegeZu(z, sanft) {
    if (!sanft) { Object.assign(ansicht, z); bitte(); return; }
    const start = { ...ansicht }, t0 = performance.now(), dauer = 320;
    animation = (t) => {
      const k = Math.min(1, (t - t0) / dauer), e = 1 - (1 - k) ** 3;
      ansicht.s = start.s + (z.s - start.s) * e; ansicht.ox = start.ox + (z.ox - start.ox) * e; ansicht.oy = start.oy + (z.oy - start.oy) * e;
      if (k >= 1) animation = null;
    };
    bitte();
  }
  function zentriere(id, sanft) { bewegeZu(ziel(id, Math.max(ansicht.s, 0.75)), sanft); }
  function zoomUm(k, sx = sichtBreite() / 2, sy = bh / 2) {
    animation = null;
    const s2 = Math.max(MIN_ZOOM, Math.min(1.8, ansicht.s * k));
    const wx = (sx - ansicht.ox) / ansicht.s, wy = (sy - ansicht.oy) / ansicht.s;
    ansicht.s = s2; ansicht.ox = sx - wx * s2; ansicht.oy = sy - wy * s2;
    begrenze(); bitte();
  }
  function startId() {
    const fo = Q.stand();
    if (fo?.aktiv) return fo.aktiv;
    return Q.liste.filter((x) => zust[x.id] === 'erforschbar').sort((a, b) => a.spalte - b.spalte)[0]?.id || Q.liste[0].id;
  }
  function springeZuStart(sanft) { zentriere(startId(), sanft); }

  // ----- Zeichnen -----
  function bitte() { if (zeichnenAngefragt) return; zeichnenAngefragt = true; requestAnimationFrame(rahmen); }
  function rahmen(t) {
    zeichnenAngefragt = false;
    if (!offen) return;
    if (animation) { animation(t); bitte(); }
    zeichne();
    if (!lebt && !matchMedia('(prefers-reduced-motion: reduce)').matches) { lebt = true; setTimeout(() => { lebt = false; if (offen) bitte(); }, 40); } // Glanz, fließende Linien, Sterne
  }
  const KUERZ = new Map();
  function kuerze(text, max, font) {
    const k = font + max + text; const c = KUERZ.get(k); if (c) return c;
    ctx.font = font;
    let t = text;
    if (ctx.measureText(text).width > max) { while (t.length > 1 && ctx.measureText(t + '…').width > max) t = t.slice(0, -1); t += '…'; }
    if (KUERZ.size > 4000) KUERZ.clear();
    KUERZ.set(k, t); return t;
  }
  const FONT_NAME = "17.5px Marcellus, 'Palatino Linotype', serif";
  const FONT_GROSS = "31px Marcellus, 'Palatino Linotype', serif";
  const FONT_KLEIN = "500 14px 'Alegreya Sans', sans-serif";
  function kurzName(id, gross) {
    const k = id + (gross ? '#g' : '');
    if (!namenKurz[k]) namenKurz[k] = gross ? kuerze(Q.nach[id].name, NW - 66, FONT_GROSS) : kuerze(Q.nach[id].name, NW - 62, FONT_NAME);
    return namenKurz[k];
  }
  function bild(img, x, y, box) { if (img) ctx.drawImage(img, x, y, box, box); }
  const karteP = new Path2D(); karteP.roundRect(0, 0, NW, NH, 9); const leisteP = new Path2D(); leisteP.roundRect(0, 0, NW - 34, 20, 7);
  const verlaeufe = {}; for (const [z, F] of Object.entries(FARBE)) verlaeufe[z] = (() => { const g = document.createElement('canvas').getContext('2d').createLinearGradient(0, 0, 0, NH); g.addColorStop(0, F.f); g.addColorStop(1, F.d); return g; })();
  // Hintergrund: gezeichnete Sternkarte, wandert beim Schieben leicht mit
  const sterne = Array.from({ length: 130 }, (_, k) => { const a = Math.sin(k * 127.1) * 43758.5, b = Math.sin(k * 311.7) * 24634.6; return [a - Math.floor(a), b - Math.floor(b), .5 + ((k * 7) % 5) * .32, k * 1.7]; });
  const ROEM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  let jetztT = 0;
  function zeichne() {
    if (!ctx) return; jetztT = performance.now();
    const { s, ox, oy } = ansicht;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    const hg = ctx.createLinearGradient(0, 0, 0, bh); hg.addColorStop(0, '#10233d'); hg.addColorStop(.55, '#0b1829'); hg.addColorStop(1, '#070f1b'); ctx.fillStyle = hg; ctx.fillRect(0, 0, bw, bh);
    ctx.fillStyle = '#bcd6f2'; for (const [a, b, g, p] of sterne) { const x = ((a * bw * 1.4 + ox * .14) % (bw * 1.4) + bw * 1.4) % (bw * 1.4) - bw * .2, y = ((b * bh + oy * .10) % bh + bh) % bh; ctx.globalAlpha = .10 + .16 * (1 + Math.sin(jetztT / 900 + p)) / 2; ctx.beginPath(); ctx.arc(x, y, g, 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
    ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * ox, dpr * oy);
    const wx0 = -ox / s, wx1 = (bw - ox) / s, wy0 = -oy / s, wy1 = (bh - oy) / s;
    // Zeitalter: zart getönte Bahnen mit feiner Goldlinie
    const grenzen = [...Q.spaltenZeitalter, 45];
    for (let z = 0; z < ZEITALTER.length; z++) {
      const xa = z === 0 ? -4000 : PADX + grenzen[z] * CW - KANAL / 2, xb = z === ZEITALTER.length - 1 ? L.W + 4000 : PADX + grenzen[z + 1] * CW - KANAL / 2;
      if (xb < wx0 || xa > wx1) continue;
      ctx.globalAlpha = z % 2 ? .13 : .05; ctx.fillStyle = ZEITALTER[z].farbe; ctx.fillRect(xa, wy0, xb - xa, wy1 - wy0);
      ctx.globalAlpha = .45; ctx.fillStyle = '#d9b56c'; ctx.fillRect(xa - .6 / s, wy0, 1.2 / s, wy1 - wy0); ctx.globalAlpha = 1;
    }
    // Verbindungen: weiche Ecken, der Weg zur laufenden Forschung fließt
    const lw = Math.max(2.4, 1.6 / s), dimmen = filterMenge || suchText;
    const gehoert = (id) => (!filterMenge || filterMenge.has(id)) && (!suchText || treffer.includes(id));
    const weg_ = (k) => { const p = k.p; ctx.beginPath(); ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length - 2; i += 2) { const r = Math.min(16, (Math.abs(p[i] - p[i - 2]) + Math.abs(p[i + 1] - p[i - 1])) / 2, (Math.abs(p[i + 2] - p[i]) + Math.abs(p[i + 3] - p[i + 1])) / 2); ctx.arcTo(p[i], p[i + 1], p[i + 2], p[i + 3], r); } ctx.lineTo(p[p.length - 2] - 2, p[p.length - 1]); };
    const linie = (k, farbe, breite, fluss) => { ctx.strokeStyle = farbe; ctx.lineWidth = breite; if (fluss) { ctx.setLineDash([12, 14]); ctx.lineDashOffset = -jetztT / 38; } weg_(k); ctx.stroke(); if (fluss) ctx.setLineDash([]); };
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; const oben = [];
    for (const k of L.kanten) {
      if (k.x1 < wx0 || k.x0 > wx1) continue;
      if (markiert && (markiert.vor.has(k.nach) || k.nach === auswahl) && markiert.vor.has(k.von)) { oben.push([k, '#ffe08a', false]); continue; }
      if (markiert && k.von === auswahl) { oben.push([k, '#8fd4ff', false]); continue; }
      const zv = zust[k.von], zn = zust[k.nach]; if (zn === 'aktiv' || (zn === 'schlange' && (zv === 'aktiv' || zv === 'schlange' || zv === 'erforscht'))) { oben.push([k, zn === 'aktiv' ? '#ffd873' : '#a4dc80', true]); continue; }
      let farbe = zv === 'erforscht' && zn === 'erforscht' ? '#4d86b2' : zv === 'erforscht' ? '#a8956a' : '#2c3f59';
      ctx.globalAlpha = dimmen && !(gehoert(k.von) && gehoert(k.nach)) ? .16 : 1; if (dimmen && gehoert(k.von) && gehoert(k.nach)) farbe = '#e6c47b';
      linie(k, 'rgba(3,8,16,.65)', lw + 2.5); linie(k, farbe, lw);
    }
    ctx.globalAlpha = 1;
    for (const [k, farbe, fluss] of oben) { linie(k, 'rgba(3,8,16,.7)', lw + 4); ctx.globalAlpha = .45; linie(k, farbe, lw + 1); ctx.globalAlpha = 1; linie(k, farbe, lw + 1, fluss); }
    // Karten
    const detail = s >= .48;
    for (const fo of Q.liste) {
      const p = L.pos[fo.id]; if (p.x + NW + 40 < wx0 || p.x - 40 > wx1 || p.y + NH + 40 < wy0 || p.y - 30 > wy1) continue;
      ctx.save(); ctx.translate(p.x, p.y); knoten(fo, detail, dimmen && !gehoert(fo.id), dimmen && gehoert(fo.id)); ctx.restore();
    }
    // Zeitalter-Namen oben angeheftet
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.textBaseline = 'middle'; const kg = ctx.createLinearGradient(0, 0, 0, 44); kg.addColorStop(0, 'rgba(7,15,27,.97)'); kg.addColorStop(.75, 'rgba(7,15,27,.90)'); kg.addColorStop(1, 'rgba(7,15,27,0)'); ctx.fillStyle = kg; ctx.fillRect(0, 0, bw, 44);
    const ich = du()?.zeitalter || 0;
    for (let z = 0; z < ZEITALTER.length; z++) {
      const xa = Math.max(0, (PADX + grenzen[z] * CW - KANAL / 2) * s + ox), xb = Math.min(bw, (z === ZEITALTER.length - 1 ? L.W : PADX + grenzen[z + 1] * CW - KANAL / 2) * s + ox); if (xb - xa < 40) continue;
      ctx.font = "20px Marcellus, serif"; const name = ZEITALTER[z].name, tw = ctx.measureText(name).width, zk = ROEM[z]; ctx.font = "700 14px 'Alegreya Sans'"; const zw = ctx.measureText(zk).width + 9; const mx = Math.max(xa + 16, Math.min(xb - tw - zw - 12, (xa + xb) / 2 - (tw + zw) / 2)); if (xb - xa < tw + zw + 20) { ctx.fillStyle = '#c9a45c'; ctx.fillText(zk, (xa + xb) / 2 - zw / 2, 18); continue; }
      ctx.fillStyle = z === ich ? '#ffe9ad' : '#b9a273'; ctx.fillText(zk, mx, 19); ctx.font = "20px Marcellus, serif"; ctx.fillStyle = z === ich ? '#fff6dc' : z < ich ? '#cfdcea' : '#8d9db3'; ctx.fillText(name, mx + zw, 18);
      ctx.fillStyle = z === ich ? '#f0d594' : 'rgba(201,164,92,.35)'; ctx.fillRect(xa + 10, 34, xb - xa - 20, z === ich ? 2 : 1);
    }
    ctx.textBaseline = 'alphabetic';
  }
  /** Eine Karte bei (0,0): links das runde Bild der Forschung mit Fortschrittsring, rechts Name, Freischaltungen und Dauer */
  function knoten(fo, detail, blass, treffer_) {
    const z = zust[fo.id], F = FARBE[z], istAuswahl = auswahl === fo.id, istHover = hover === fo.id, fo_ = Q.stand(), al = blass ? .16 : 1, gesucht = suchText && treffer[trefferNr] === fo.id, eu = z !== 'erforscht' ? Q.eureka(fo.id) : null;
    ctx.globalAlpha = al;
    // Eureka-Bedingung als Zunge unter der Karte
    if (eu && detail) {
      ctx.save(); ctx.translate(26, NH - 4); ctx.fillStyle = eu.erfuellt ? '#1f7d78' : '#0d1a2b'; ctx.fill(leisteP); ctx.lineWidth = 1; ctx.strokeStyle = eu.erfuellt ? '#8df0e4' : 'rgba(150,176,208,.28)'; ctx.stroke(leisteP);
      const ik = sprite('ui', 'eureka'); if (ik) { ctx.globalAlpha = al * (eu.erfuellt ? 1 : .6); ctx.drawImage(ik, 5, 4, 15, 15); ctx.globalAlpha = al; }
      ctx.font = "500 13px 'Alegreya Sans'"; let t = eu.text; if (!eu.erfuellt && eu.stand && eu.stand[1] > 1) t += ` (${eu.stand[0]}/${eu.stand[1]})`; ctx.fillStyle = eu.erfuellt ? '#d9fffa' : '#9fb0c5'; ctx.fillText(kuerze(t, NW - 66, "500 13px 'Alegreya Sans'"), 24, 16); ctx.restore();
    }
    ctx.save(); ctx.translate(2, 5); ctx.fillStyle = 'rgba(2,6,13,.5)'; ctx.fill(karteP); ctx.restore();
    if (z === 'aktiv' || istAuswahl || istHover || gesucht || treffer_) { const p = z === 'aktiv' && !istAuswahl ? .55 + .45 * Math.sin(jetztT / 420) : 1; ctx.globalAlpha = al * .30 * p; ctx.lineWidth = 13; ctx.strokeStyle = gesucht || treffer_ ? '#ffb45c' : istAuswahl ? '#ffffff' : z === 'aktiv' ? '#ffd873' : '#bcd6f2'; ctx.stroke(karteP); ctx.globalAlpha = al; }
    ctx.fillStyle = verlaeufe[z]; ctx.fill(karteP);
    if (z === 'aktiv') { ctx.save(); ctx.clip(karteP); const x = ((jetztT / 2600) % 1.6 - .3) * NW, g = ctx.createLinearGradient(x - 46, 0, x + 46, 20); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, NW, NH); ctx.restore(); }
    ctx.save(); ctx.clip(karteP); ctx.fillStyle = 'rgba(255,255,255,.09)'; ctx.fillRect(0, 0, NW, 34); if (fo.wiederholbar) { ctx.fillStyle = '#b48bea'; ctx.fillRect(0, NH - 4, NW, 4); } ctx.restore();
    ctx.lineWidth = istAuswahl ? 3 : 1.8; ctx.strokeStyle = istAuswahl ? '#ffffff' : gesucht || treffer_ ? '#ffb45c' : istHover ? '#fff3c8' : F.r; ctx.stroke(karteP);
    // Bild mit Ring
    const cx = 14, cy = NH / 2, r = detail ? 31 : 35; ctx.fillStyle = '#081220'; ctx.beginPath(); ctx.arc(cx, cy, r + 5, 0, 7); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = z === 'erforscht' ? '#8fc4ea' : 'rgba(150,176,208,.35)'; ctx.beginPath(); ctx.arc(cx, cy, r + 2.5, 0, 7); ctx.stroke();
    const teil = z === 'aktiv' ? Q.fortschritt() : z === 'erforscht' ? 0 : fo_?.teil?.[fo.id] || 0; if (teil > 0) { ctx.strokeStyle = z === 'aktiv' ? '#fff0b8' : '#9fc4e6'; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(cx, cy, r + 2.5, -Math.PI / 2, -Math.PI / 2 + Math.min(1, teil) * Math.PI * 2); ctx.stroke(); }
    ctx.globalAlpha = al * (z === 'gesperrt' ? .62 : 1); bild(sprite('forschung', fo.id) || sprite('zweig', fo.zweig), cx - r, cy - r, r * 2); ctx.globalAlpha = al;
    ctx.textBaseline = 'alphabetic';
    if (detail) {
      ctx.font = FONT_NAME; const name = kurzName(fo.id, false); ctx.fillStyle = 'rgba(3,8,16,.6)'; ctx.fillText(name, 56, 24.5); ctx.fillStyle = F.t; ctx.fillText(name, 56, 23);
      ctx.globalAlpha = al * (z === 'gesperrt' ? .6 : 1); const bilder = symbole[fo.id], max = bilder.length > 6 ? 5 : 6; for (let i = 0; i < Math.min(max, bilder.length); i++) { ctx.fillStyle = 'rgba(4,10,20,.36)'; ctx.beginPath(); ctx.arc(69 + i * 29, 48, 13.5, 0, 7); ctx.fill(); bild(bilder[i], 56 + i * 29, 35, 26); } if (bilder.length > max) { ctx.font = "700 14px 'Alegreya Sans'"; ctx.fillStyle = F.t; ctx.fillText('+' + (bilder.length - max), 60 + max * 29, 53); } ctx.globalAlpha = al;
      ctx.font = FONT_KLEIN; if (z !== 'erforscht') { const uhr = sprite('ui', 'uhr'); if (uhr) ctx.drawImage(uhr, 55, 64, 15, 15); ctx.fillStyle = z === 'gesperrt' ? '#8496ad' : '#eee3c8'; ctx.fillText(dauerText(z === 'aktiv' ? restMs(fo.id) : dauerMs(fo)), 74, 76); } else { const h = sprite('ui', 'haken'); if (h) ctx.drawImage(h, 55, 63, 16, 16); ctx.fillStyle = '#bfe0f8'; ctx.fillText(B.zustaende.erforscht, 74, 76); }
      if (teil > 0) { ctx.font = "800 15px 'Alegreya Sans'"; ctx.fillStyle = F.t; const t = Math.floor(teil * 100) + ' %'; ctx.fillText(t, NW - 10 - ctx.measureText(t).width, 76); }
    } else if (ansicht.s >= .26) { ctx.font = FONT_GROSS; const name = kurzName(fo.id, true); ctx.fillStyle = 'rgba(3,8,16,.6)'; ctx.fillText(name, 58, 54); ctx.fillStyle = F.t; ctx.fillText(name, 58, 52); }
    // Abzeichen: Platz in der Warteschlange, Stufe, Zeitalter-Schlüssel, Eureka
    let rx = 0; const abz = (text, f1, f2, tf) => { ctx.font = "800 15px 'Alegreya Sans'"; const w = Math.max(26, ctx.measureText(text).width + 14), bx = NW - w + 7 - rx, q = new Path2D(); q.roundRect(bx, -12, w, 25, 12.5); const g = ctx.createLinearGradient(0, -12, 0, 13); g.addColorStop(0, f1); g.addColorStop(1, f2); ctx.fillStyle = g; ctx.fill(q); ctx.lineWidth = 1.6; ctx.strokeStyle = '#0a1322'; ctx.stroke(q); ctx.fillStyle = tf; ctx.fillText(text, bx + (w - ctx.measureText(text).width) / 2, 6); rx += w + 5; };
    if (z === 'schlange') abz(String(fo_.schlange.indexOf(fo.id) + (fo_.aktiv ? 2 : 1)), '#d5f4be', '#7cc256', '#12300a'); if (fo.wiederholbar && erforscht()[fo.id]) abz(B.stufe(erforscht()[fo.id] + (z === 'aktiv' ? 1 : 0)), '#e6d2ff', '#a77de0', '#24103f');
    if (fo.schluessel) { const k = sprite('ui', 'krone'); if (k) { ctx.fillStyle = '#0a1322'; ctx.beginPath(); ctx.arc(NW - 6 - rx, 0, 14, 0, 7); ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = '#e6c47b'; ctx.stroke(); ctx.drawImage(k, NW - 16 - rx, -10, 20, 20); } }
    if (eu && !detail && eu.erfuellt) { const ik = sprite('ui', 'eureka'); ctx.fillStyle = '#1f7d78'; ctx.beginPath(); ctx.arc(cx + 24, cy - 26, 15, 0, 7); ctx.fill(); if (ik) ctx.drawImage(ik, cx + 13, cy - 37, 22, 22); }
    ctx.globalAlpha = 1;
  }

  // ----- Eingabe: Ziehen, Pinch, Rad, Tippen -----
  const zeiger = new Map();
  let ziehStart = null, pinch = null, bewegt = false;
  const lokal = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function treffe(px, py) {
    const wx = (px - ansicht.ox) / ansicht.s, wy = (py - ansicht.oy) / ansicht.s;
    for (const fo of Q.liste) { const p = L.pos[fo.id]; if (wx >= p.x - 4 && wx <= p.x + NW + 4 && wy >= p.y - 4 && wy <= p.y + NH + 4) return fo.id; }
    return null;
  }
  cv.addEventListener('pointerdown', (e) => {
    try { cv.setPointerCapture(e.pointerId); } catch { /* synthetisch oder schon weg */ }
    animation = null;
    const p = lokal(e);
    zeiger.set(e.pointerId, p);
    if (zeiger.size === 1) { ziehStart = { ...p, ox: ansicht.ox, oy: ansicht.oy, t: performance.now() }; bewegt = false; }
    else if (zeiger.size === 2) {
      const [a, b] = [...zeiger.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
      bewegt = true;
    }
    if (document.activeElement === suchFeld) suchFeld.blur();
  });
  cv.addEventListener('pointermove', (e) => {
    const p = lokal(e);
    if (!zeiger.has(e.pointerId)) {
      if (e.pointerType === 'mouse') { const h = treffe(p.x, p.y); if (h !== hover) { hover = h; cv.classList.toggle('zeigt', !!h); bitte(); } }
      return;
    }
    zeiger.set(e.pointerId, p);
    if (zeiger.size >= 2 && pinch) {
      const [a, b] = [...zeiger.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      ansicht.ox += mx - pinch.mx; ansicht.oy += my - pinch.my;
      if (pinch.d > 10) zoomUm(d / pinch.d, mx, my);
      pinch = { d, mx, my };
      begrenze(); bitte();
    } else if (ziehStart) {
      const dx = p.x - ziehStart.x, dy = p.y - ziehStart.y;
      if (!bewegt && Math.hypot(dx, dy) > (e.pointerType === 'mouse' ? 4 : 10)) { bewegt = true; cv.classList.add('zieht'); }
      if (bewegt) { ansicht.ox = ziehStart.ox + dx; ansicht.oy = ziehStart.oy + dy; begrenze(); bitte(); }
    }
  });
  const loslassen = (e) => {
    if (!zeiger.has(e.pointerId)) return;
    const p = zeiger.get(e.pointerId);
    zeiger.delete(e.pointerId);
    if (zeiger.size < 2) pinch = null;
    if (zeiger.size === 1) { const q = [...zeiger.values()][0]; ziehStart = { ...q, ox: ansicht.ox, oy: ansicht.oy }; return; }
    if (zeiger.size === 0) {
      cv.classList.remove('zieht');
      if (!bewegt && e.type === 'pointerup') {
        const id = treffe(p.x, p.y);
        if (id) waehle(id, false); else schliesseDetail();
      }
      ziehStart = null;
    }
  };
  cv.addEventListener('pointerup', loslassen);
  cv.addEventListener('pointercancel', loslassen);
  cv.addEventListener('pointerleave', () => { if (hover) { hover = null; cv.classList.remove('zeigt'); bitte(); } });
  cv.addEventListener('wheel', (e) => {
    e.preventDefault();
    const p = lokal(e);
    if (!e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY)) { ansicht.ox -= e.deltaX; begrenze(); bitte(); return; }
    if (e.shiftKey) { ansicht.ox -= e.deltaY; begrenze(); bitte(); return; }
    const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    zoomUm(Math.exp(-d * (e.ctrlKey ? 0.01 : 0.0015)), p.x, p.y);
  }, { passive: false });

  // ----- Detailpanel -----
  let detailSchl = '', detailFortschritt = null;
  function schliesseDetail() {
    if (!auswahl) return;
    auswahl = null; markiert = null; detailSchl = '';
    detailEl.classList.add('versteckt');
    filterOptionen(); bitte();
  }
  function waehle(id, springen) {
    auswahl = id;
    markiert = { vor: alleVorgaenger(id) };
    filterOptionen();
    detailZeichnen(true);
    if (springen || !imBild(id)) zentriere(id, true);
    bitte();
  }
  function verweis(id) {
    const z = zust[id];
    return el('button.fb-verweis', { style: { borderLeftColor: FARBE[z].r }, onclick: () => waehle(id, true), tip: B.zustaende[z] }, symbol('zweig', Q.nach[id].zweig), Q.nach[id].name);
  }
  function detailZeichnen(erzwingen) {
    if (!auswahl) return;
    const fo = Q.nach[auswahl], d = du(), fs = Q.stand();
    const schl = JSON.stringify([auswahl, fs?.aktiv, fs?.schlange, fs?.erforscht?.[auswahl], Object.keys(fs?.erforscht || {}).length, Math.round(wissenschaft()), Q.eureka(auswahl)]);
    if (!erzwingen && schl === detailSchl) { aktualisiereFortschritt(); return; }
    detailSchl = schl;
    const z = zust[auswahl];
    const zeitalter = ZEITALTER[fo.zeitalter];
    const e = [];
    e.push(el('div.fb-dkopf', symbol('zweig', fo.zweig, { px: 40 }),
      el('div', el('h2', { text: fo.name }),
        el('span.fb-marke', { text: zeitalter.name, style: { color: '#0b0d14', background: zeitalter.farbe } }),
        el('span.fb-marke', { text: B.zweige[fo.zweig] }),
        el('span.fb-marke', { text: B.zustaende[z], style: { background: FARBE[z].f, color: FARBE[z].t, borderColor: FARBE[z].r } })),
      el('button.knopf.klein', { onclick: schliesseDetail, 'aria-label': T.schliessen, tip: T.schliessen }, symbol('ui', 'schliessen'))));
    e.push(el('p.fb-besch', { text: fo.beschreibung }));
    if (fo.schluessel) e.push(el('p.klein', symbol('ui', 'krone'), ' ', B.schluessel));
    if (fo.wiederholbar) e.push(el('p.klein', symbol('ui', 'stern_voll'), ' ', B.wiederholbar(erforscht()[fo.id] || 0)));
    // Dauer
    const dauerZeile = el('p', symbol('ui', 'uhr'), ' ', el('b', { text: B.dauer + ': ' }), dauerText(dauerMs(fo)), el('span.klein', { text: ' ' + B.beiWissenschaft(Math.round(wissenschaft())) }));
    e.push(dauerZeile);
    detailFortschritt = null;
    if (z === 'aktiv' || fs?.teil?.[auswahl]) {
      const bal = balken(z === 'aktiv' ? Q.fortschritt() : Q.teil(auswahl), 'gold');
      const txt = el('div.klein');
      detailFortschritt = { bal, txt, aktiv: z === 'aktiv' };
      e.push(bal, txt);
    }
    // Eureka / Inspiration
    const eu = Q.eureka(auswahl);
    if (eu && z !== 'erforscht') {
      const kopf = el('h3', symbol('ui', 'eureka'), ' ', TB().eurekaTitel);
      if (eu.erfuellt) e.push(kopf, el('p.gold-t', { text: eu.text }), el('p.klein', symbol('ui', 'haken'), ' ', TB().eurekaErfuellt));
      else {
        e.push(kopf, el('p.klein', { text: TB().eurekaOffen }), el('p', el('b', { text: eu.text })));
        if (eu.stand && eu.stand[1] > 1) e.push(balken(Math.min(1, eu.stand[0] / eu.stand[1]), 'blau'), el('div.klein', { text: TB().eurekaStand(eu.stand[0], eu.stand[1]) }));
      }
    }
    // Voraussetzungen / Nachfolger
    if (fo.voraussetzungen.length) e.push(el('h3', { text: B.voraussetzungen }), el('div.fb-verweise', fo.voraussetzungen.map(verweis)));
    else e.push(el('h3', { text: B.voraussetzungen }), el('p.klein', { text: B.keineVoraussetzungen }));
    const nach = Q.nachfolger[auswahl] || [];
    if (nach.length) e.push(el('h3', { text: B.ermoeglicht }), el('div.fb-verweise', nach.map(verweis)));
    // Freischaltungen
    e.push(el('h3', { text: B.freischaltungen }));
    for (const x of fo.freischaltet) {
      const i = freiInfo(x);
      e.push(el('div.fb-frei', symbol(i.kat, i.id, { ...(i.o || {}), px: 28 }), el('div', el('span.klein', { text: i.art }), el('b', { text: i.titel }), i.text ? el('span.klein', { text: i.text }) : null)));
    }
    // Weg und Knöpfe
    const knoepfe = el('div.fb-knoepfe');
    const kannNicht = z === 'erforscht' || (z === 'aktiv' && !fo.wiederholbar);
    if (!kannNicht && fs) {
      const w = weg(auswahl, fs.erforscht);
      const summe = w.reduce((a, x) => a + restMs(x), 0);
      if (w.length > 1) e.push(el('div.fb-weg', el('b', { text: B.wegTitel(w.length) }), el('div', { text: w.map((x) => Q.nach[x].name).join(' → ') }), el('div.gold-t', { text: B.gesamt + ': ' + dauerText(summe) })));
      if (z !== 'aktiv') {
        knoepfe.append(el('button.knopf.gold', { onclick: () => forschen(auswahl) }, symbol('ui', Q.symbol), el('span', el('b', { text: w.length > 1 ? B.jetztKette(w.length) : B.jetzt }), el('span.klein', { text: B.dauert(dauerText(summe)) }))));
      }
      // Hinten anstellen
      const sim = { ...fs.erforscht }; if (fs.aktiv) sim[fs.aktiv] = 1; for (const x of fs.schlange || []) sim[x] = 1;
      const w2 = weg(auswahl, sim);
      if (w2.length && !(fs.schlange || []).includes(auswahl)) {
        const vorher = (fs.aktiv ? restMs(fs.aktiv) : 0) + (fs.schlange || []).reduce((a, x) => a + restMs(x), 0);
        const dazu = w2.reduce((a, x) => a + restMs(x), 0);
        knoepfe.append(el('button.knopf', { onclick: () => anstellen(auswahl) }, symbol('ui', 'plus'), el('span', el('b', { text: B.hintenAn }), el('span.klein', { text: B.fertigIn(dauerText(vorher + dazu)) }))));
        if (w2.length > 1) knoepfe.append(el('div.klein', { text: B.hintenKette(w2.map((x) => Q.nach[x].name).join(' → ')) }));
      }
    }
    if ((fs?.schlange || []).includes(auswahl)) knoepfe.append(el('button.knopf.rot', { onclick: () => entfernen(auswahl) }, symbol('ui', 'kreuz'), B.ausSchlange));
    if (nach.length) knoepfe.append(el('button.knopf', { onclick: () => setzeFilter('braucht:' + auswahl) }, symbol('ui', 'auge_zu'), B.zeigeBraucht));
    e.push(knoepfe);
    detailEl.replaceChildren(...e);
    detailEl.classList.remove('versteckt');
    aktualisiereFortschritt();
  }
  function aktualisiereFortschritt() {
    if (!detailFortschritt) return;
    const fs = Q.stand();
    const p = detailFortschritt.aktiv ? Q.fortschritt() : Q.teil(auswahl);
    detailFortschritt.bal.firstChild.style.width = Math.round(p * 100) + '%';
    detailFortschritt.txt.textContent = detailFortschritt.aktiv ? B.fortschrittAktiv(Math.floor(p * 100), dauerText(restMs(auswahl))) : B.fortschrittTeil(Math.floor(p * 100));
  }

  // ----- Befehle -----
  async function forschen(id) {
    const r = await befehl({ art: Q.befehl, id });
    if (!r?.ok) { fehler(r?.fehler || B.fehlgeschlagen); return; }
    toast(B.gestartet(Q.nach[(r.weg && r.weg[0]) || id].name), 'erfolg', { symbol: 'forschung' });
  }
  async function anstellen(id) {
    const fs = Q.stand(); if (!fs) return;
    const r = await befehl({ art: Q.schlangeBefehl, ids: [...(fs.schlange || []), id] });
    if (!r?.ok) fehler(r?.fehler || B.fehlgeschlagen);
  }
  async function entfernen(id) {
    const fs = Q.stand(); if (!fs) return;
    // auch alles entfernen, was darauf aufbaut (sonst schaltet der Server es wieder davor)
    const weg_ = alleNachfolger(id); weg_.add(id);
    const r = await befehl({ art: Q.schlangeBefehl, ids: (fs.schlange || []).filter((x) => !weg_.has(x)) });
    if (!r?.ok) fehler(r?.fehler || B.fehlgeschlagen);
  }

  // ----- Leiste: aktuelle Forschung + Warteschlange -----
  let leisteSchl = '', leisteBalken = null;
  function leisteZeichnen() {
    const fs = Q.stand();
    const schl = JSON.stringify([fs?.aktiv, fs?.schlange]);
    if (schl === leisteSchl) { aktualisiereLeiste(); return; }
    leisteSchl = schl;
    const teile = [el('b.klein', { text: B.leisteTitel, style: { flex: 'none' } })];
    leisteBalken = null;
    if (fs?.aktiv) {
      const fo = Q.nach[fs.aktiv];
      const bal = balken(Q.fortschritt(), 'gold'), txt = el('span.klein');
      leisteBalken = { bal, txt };
      teile.push(el('div.fb-chip.aktiv', { onclick: () => waehle(fo.id, true), tip: B.aktivTip }, symbol('zweig', fo.zweig, { px: 20 }), el('div', el('b', { text: fo.name }), el('div', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, bal, txt))));
    } else teile.push(el('span.gold-t', { text: B.keineAktiv }));
    (fs?.schlange || []).forEach((id, i) => {
      const fo = Q.nach[id];
      teile.push(symbol('ui', 'pfeil_rechts'));
      teile.push(el('div.fb-chip', { onclick: () => waehle(id, true) }, el('span.nr', { text: String(i + (fs.aktiv ? 2 : 1)) }), symbol('zweig', fo.zweig, { px: 20 }), el('span', { text: fo.name }),
        el('button.knopf.klein.rot', { 'aria-label': B.entfernen, tip: B.entfernen, onclick: (e) => { e.stopPropagation(); entfernen(id); } }, symbol('ui', 'kreuz'))));
    });
    if (fs?.schlange?.length) {
      const summe = (fs.aktiv ? restMs(fs.aktiv) : 0) + fs.schlange.reduce((a, x) => a + restMs(x), 0);
      teile.push(el('span.klein', { text: B.schlangeGesamt(dauerText(summe)), style: { flex: 'none', marginLeft: '6px' } }));
    } else if (fs?.aktiv) teile.push(el('span.klein', { text: B.schlangeLeer, style: { flex: 'none' } }));
    schlangeEl.replaceChildren(...teile);
    aktualisiereLeiste();
  }
  function aktualisiereLeiste() {
    if (!leisteBalken) return;
    const fs = Q.stand(); if (!fs?.aktiv) return;
    const p = Q.fortschritt();
    leisteBalken.bal.firstChild.style.width = Math.round(p * 100) + '%';
    leisteBalken.txt.textContent = Math.floor(p * 100) + ' % · ' + dauerText(restMs(fs.aktiv));
  }

  // ----- Live-Aktualisierung -----
  function aktualisieren() {
    if (!offen) return;
    zustaendeNeu();
    if (filter === 'erforschbar' || filter === 'offen') setzeFilter(filter, false);
    leisteZeichnen();
    detailZeichnen(false);
    bitte();
  }
  abmelden.push(an('aenderung', aktualisieren));
  const takt = setInterval(() => { if (!offen) return; aktualisiereLeiste(); aktualisiereFortschritt(); if (Q.stand()?.aktiv) bitte(); }, 1000);
  abmelden.push(() => clearInterval(takt));
  const ro = new ResizeObserver(() => groesse());
  ro.observe(buehne);
  abmelden.push(() => ro.disconnect());
  Promise.all([document.fonts?.load?.(FONT_NAME), document.fonts?.load?.(FONT_NAME, '0123456789')]).then(() => { for (const k in namenKurz) delete namenKurz[k]; bitte(); }).catch(() => {});

  offen = { waehle, fenster: f };
  groesse();
  ansicht.s = Math.max(0.86, Math.min(1, bh / L.H)) * Math.max(.7, Math.min(1.5, ui.zoom));
  leisteZeichnen();
  if (id && Q.nach[id]) { waehle(id, false); bewegeZu(ziel(id, ansicht.s), false); }
  else bewegeZu(ziel(startId(), ansicht.s), false);
}
