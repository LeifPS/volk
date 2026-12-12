// Hauptmenü (Startbildschirm): Fortsetzen, Spielen (Weltenliste, Welt erstellen/beitreten), Optionen, Lexikon,
// Neuigkeiten, Hilfe, Mitwirkende. Läuft ohne Spiel und ohne Karte; eine Welt wird per Neuladen mit ?welt=<id> betreten.
import { el, symbol, fenster, frageJaNein, oberstesFenster } from './basis.js';
import { T } from '../texte.js';
import * as netz from '../kern/netz.js';
import { tonStarten, ton, einstellungenSetzen, tonEinstellungen } from '../audio.js';
import { NEUIGKEITEN } from '../neuigkeiten.js';
import { SPIEL_VERSION } from '../../shared/version.js';

const M = T.menue_haupt;
const EINST = 'volk_einstellungen';
let hintergrund = null;

/** Betritt eine Welt (Seite neu laden: frischer Zustand, Karte der Welt). */
export function weltBetreten(id) { location.href = location.pathname + '?welt=' + encodeURIComponent(id); }
/** Zurück ins Hauptmenü (aus dem Spiel). */
export function zumHauptmenue() { netz.trennen(); location.href = location.pathname; }

// ------------------------------------------------------------------ Einstellungen (lokal, ohne Spiel)
function lokal() { try { return JSON.parse(localStorage.getItem(EINST) || '{}') || {}; } catch { return {}; } }
function lokalSetzen(neu) {
  const w = { ...lokal(), ...neu };
  try { localStorage.setItem(EINST, JSON.stringify(w)); } catch { /* egal */ }
  uiGroesseAnwenden(w.ui_groesse);
  einstellungenSetzen({ ...tonEinstellungen(), ...w });
  return w;
}
/** UI-Größe (90–130 %) auf alle Oberflächen außer der Karte anwenden. Auch beim Spielstart aufrufen. */
export function uiGroesseAnwenden(g = lokal().ui_groesse) {
  const z = [0.9, 1, 1.15, 1.3].includes(+g) ? +g : 1;
  document.documentElement.style.setProperty('--ui-zoom', String(z));
  document.body.classList.toggle('ui-gezoomt', z !== 1);
}

// ------------------------------------------------------------------ Pixel-Hintergrund (eigene Zeichnung)
// Abendlandschaft 256×144: Himmel in Farbstufen mit Raster-Übergängen, Sterne, Mond mit Krater, drei Bergketten,
// Fluss im Tal, Hügel mit kleiner Siedlung, Fahne und Rauch. Alles mit fillRect gezeichnet; Sterne und Rauch bewegen sich.
const BW = 256, BH = 144;
function zufall(s) { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function zeichneLandschaft(c, t, bewegt) {
  const p = (x, y, w, h, f) => { c.fillStyle = f; c.fillRect(x, y, w, h); };
  const HIMMEL = ['#141a33', '#1b2242', '#252b52', '#36305e', '#4a3463', '#683a62', '#8d4560', '#b5585a', '#d77a55', '#eea65c'];
  const band = 9;
  for (let i = 0; i < HIMMEL.length; i++) {
    p(0, i * band, BW, band, HIMMEL[i]);
    if (i + 1 < HIMMEL.length) for (let x = (i & 1); x < BW; x += 2) { c.fillStyle = HIMMEL[i + 1]; c.fillRect(x, i * band + band - 1, 1, 1); if (x % 4 === 0) c.fillRect(x + 1, i * band + band - 2, 1, 1); }
  }
  // Sterne (funkeln)
  const r = zufall(77);
  for (let i = 0; i < 46; i++) {
    const x = (r() * BW) | 0, y = (r() * 42) | 0, ph = r() * 6.28, hell = Math.sin(t / 700 + ph);
    if (!bewegt || hell > -0.3) p(x, y, 1, 1, hell > 0.7 && bewegt ? '#ffffff' : '#c9cfee');
    if (i % 9 === 0 && (!bewegt || hell > 0.5)) { p(x - 1, y, 3, 1, '#8f97c8'); p(x, y - 1, 1, 3, '#8f97c8'); p(x, y, 1, 1, '#ffffff'); }
  }
  // Mond
  const mx = 206, my = 22;
  for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) if (x * x + y * y <= 49) p(mx + x, my + y, 1, 1, x + y > 5 ? '#c9c2a8' : '#efe8cc');
  p(mx - 3, my - 2, 2, 2, '#d3cbb0'); p(mx + 2, my + 2, 3, 2, '#d3cbb0'); p(mx - 1, my + 4, 1, 1, '#d3cbb0');
  // Berge: drei Ketten, jede mit eigener Linie aus Zufallshöhen
  const kette = (seed, basis, amp, farbe, licht, schritt) => {
    const rr = zufall(seed); let h = basis, ziel = basis;
    for (let x = 0; x < BW; x++) {
      if (x % schritt === 0) ziel = basis - rr() * amp;
      h += (ziel - h) * 0.18;
      const y = Math.round(h);
      p(x, y, 1, BH - y, farbe);
      if (licht && x % schritt < schritt / 2 && y < basis - amp * 0.55) p(x, y, 1, 2, licht);
    }
  };
  kette(11, 84, 34, '#3b2f57', '#6a5a86', 14);
  kette(23, 96, 22, '#2b3150', '#4b5279', 10);
  kette(37, 108, 14, '#22304a', null, 8);
  // Fluss im Tal
  for (let y = 112; y < BH; y++) {
    const m = 128 + Math.round(Math.sin(y / 6) * 6 + (y - 112) * 0.9);
    const b = 2 + ((y - 112) / 3 | 0);
    p(m - b, y, b * 2, 1, '#3a5f8f');
    if ((y + ((t / 220) | 0)) % 5 === 0) p(m - b + 2, y, 2, 1, '#9ab8d8');
  }
  // Wiesen links und rechts
  for (let x = 0; x < BW; x++) {
    const yl = 114 + Math.round(Math.sin(x / 19) * 3 + Math.sin(x / 7) * 1);
    const ist = (y) => { const m = 128 + Math.round(Math.sin(y / 6) * 6 + (y - 112) * 0.9); return Math.abs(x - m) < 2 + ((y - 112) / 3 | 0); };
    for (let y = yl; y < BH; y++) if (!ist(y)) { c.fillStyle = y === yl ? '#5f8a3a' : (x * 7 + y * 3) % 11 === 0 ? '#2e5a2a' : '#3b6b30'; c.fillRect(x, y, 1, 1); }
  }
  // Hügel mit Siedlung (links)
  for (let x = 20; x < 96; x++) { const y = 104 + Math.round(((x - 58) * (x - 58)) / 110); for (let yy = y; yy < 118; yy++) p(x, yy, 1, 1, yy === y ? '#6f9a45' : '#45753a'); }
  const haus = (x, y, w, h, dach, wand) => { p(x, y, w, h, wand); for (let i = 0; i <= w / 2; i++) p(x - 1 + i, y - 1 - i, w + 2 - 2 * i, 1, dach); p(x + (w >> 1), y + h - 3, 2, 3, '#2a1d14'); };
  haus(44, 98, 8, 6, '#8e3b2e', '#c9a87a');
  haus(56, 96, 10, 8, '#7a3328', '#d8b98a');
  haus(68, 99, 7, 5, '#8e3b2e', '#bf9d70');
  // Fenster leuchten
  p(58, 99, 2, 2, '#ffd27a'); p(62, 99, 2, 2, '#ffd27a'); p(46, 100, 2, 1, '#ffc35e');
  // Turm mit Fahne (die Fahne weht)
  p(36, 86, 6, 18, '#8d8a85'); p(35, 85, 8, 2, '#a8a49d');
  for (let i = 0; i < 4; i++) p(35 + i * 2, 83, 1, 2, '#a8a49d');
  p(38, 92, 2, 3, '#ffd27a');
  p(39, 70, 1, 14, '#3a2a1c');
  const welle = bewegt ? Math.round(Math.sin(t / 260)) : 0;
  for (let i = 0; i < 9; i++) { const dy = bewegt ? Math.round(Math.sin(t / 260 + i * 0.7)) : 0; p(40 + i, 70 + dy, 1, 5, i < 3 ? '#e8b440' : '#d9443a'); }
  void welle;
  // Rauch aus dem Schornstein
  p(63, 91, 2, 4, '#5b3a2a');
  for (let i = 0; i < 5; i++) {
    const s = bewegt ? ((t / 90 + i * 9) % 45) : i * 9;
    const x = 64 + Math.round(Math.sin((s + i) / 6) * 2 + s / 6), y = 90 - Math.round(s / 1.4);
    if (y > 50) p(x, y, 2 + (s > 20 ? 1 : 0), 2, s > 30 ? 'rgba(200,190,200,0.35)' : 'rgba(210,200,210,0.6)');
  }
  // Bäume (jede Krone anders)
  const baum = (x, y, h, f1, f2) => { p(x, y, 1, 3, '#3a2a1c'); for (let i = 0; i < h; i++) { const b = Math.max(1, Math.round((i + 1) * 0.8)); p(x - b + 1, y - h + i, b * 2 - 1, 1, i % 2 ? f1 : f2); } };
  baum(14, 116, 7, '#2f5f34', '#3d7540'); baum(100, 112, 9, '#2a5534', '#376c3e'); baum(108, 115, 6, '#356a3a', '#447f47');
  baum(178, 117, 8, '#2c5a36', '#3a7042'); baum(190, 114, 10, '#27502f', '#336439'); baum(236, 118, 7, '#2f5f34', '#3f7a43');
  // Wolke zieht
  const wx = bewegt ? ((t / 120) % (BW + 60)) - 50 : 120;
  for (const [dx, dy, w] of [[0, 2, 26], [5, 0, 14], [14, -1, 10], [3, 4, 22]]) p(Math.round(wx + dx), 50 + dy, w, 2, 'rgba(240,190,170,0.55)');
}

function hintergrundStarten() {
  if (hintergrund) return hintergrund;
  const cv = el('canvas#menue-bild', { width: BW, height: BH, 'aria-hidden': 'true' });
  const c = cv.getContext('2d');
  const bewegt = () => (lokal().effekte || 'voll') !== 'aus' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lauf = true, letzte = 0;
  const schritt = (t) => {
    if (!lauf) return;
    if (t - letzte > 80) { letzte = t; zeichneLandschaft(c, t, bewegt()); }
    if (bewegt()) requestAnimationFrame(schritt);
  };
  requestAnimationFrame(schritt);
  hintergrund = { cv, stop: () => { lauf = false; }, neu: () => { lauf = true; requestAnimationFrame(schritt); } };
  return hintergrund;
}

// ------------------------------------------------------------------ Hauptmenü
/**
 * o: { anmelden(modus, fertig) – zeigt die Anmeldemaske, ruft fertig() nach Erfolg; fehlertext }
 */
let tastenAn = false;
export async function zeigeHauptmenue(o = {}) {
  window.volkLaden?.verstecken?.();
  if (!tastenAn) {
    tastenAn = true;
    // Im Menü läuft die Tastatursteuerung des Spiels noch nicht: Esc schließt hier das oberste Fenster
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || document.getElementById('hauptmenue')?.classList.contains('versteckt')) return;
      const f = oberstesFenster(); if (f && !f.o.modal) { e.preventDefault(); f.schliessen(); }
    });
  }
  uiGroesseAnwenden();
  const bg = hintergrundStarten();
  let wurzel = document.getElementById('hauptmenue');
  if (!wurzel) { wurzel = el('div#hauptmenue'); document.body.append(wurzel); }
  document.getElementById('start')?.classList.add('versteckt');
  const token = netz.gespeichertesToken();
  const info = token ? await netz.ich() : null;
  if (token && info && !info.ok && info.fehler) netz.tokenSpeichern(null);
  const angemeldet = !!(info && info.ok);
  const zuletzt = angemeldet ? info.zuletzt_welt : null;

  const knopf = (sym, text, klick, o2 = {}) => el('button.menue-knopf' + (o2.gold ? '.gold' : ''), { onclick: () => { tonStarten(); ton('klick'); klick(); }, disabled: o2.aus || null }, symbol('ui', sym, { px: 24 }), el('span', { text }), o2.klein ? el('small', { text: o2.klein }) : null);
  const mitAnmeldung = (f) => () => { if (angemeldet) f(); else o.anmelden?.('anmelden', () => zeigeHauptmenue(o)); };

  const knoepfe = el('nav.menue-liste',
    zuletzt ? knopf('pfeil_rechts', M.fortsetzen, () => weltBetreten(zuletzt.id), { gold: true, klein: zuletzt.name }) : null,
    knopf('karte', M.spielen, mitAnmeldung(() => weltenFenster()), { gold: !zuletzt }),
    knopf('einstellungen', M.optionen, optionenFenster),
    knopf('lexikon', M.lexikon, async () => (await import('./lexikon.js')).oeffneLexikon()),
    knopf('meldung', M.neuigkeiten, neuigkeitenFenster),
    knopf('hilfe', M.hilfe, hilfeFenster),
    knopf('krone', M.mitwirkende, mitwirkendeFenster),
  );
  const konto = el('div.menue-konto', angemeldet
    ? [el('span', { text: M.angemeldetAls + ' ' }), el('b', { text: info.name }), ' · ', el('a', { href: '#', text: M.abmelden, onclick: async (e) => { e.preventDefault(); if (await frageJaNein(M.abmelden, M.abmeldenFrage, M.abmelden)) { netz.abmelden(); zeigeHauptmenue(o); } } })]
    : [el('a', { href: '#', text: M.anmelden, onclick: (e) => { e.preventDefault(); o.anmelden?.('anmelden', () => zeigeHauptmenue(o)); } }), ' · ', el('a', { href: '#', text: M.registrieren, onclick: (e) => { e.preventDefault(); o.anmelden?.('registrieren', () => zeigeHauptmenue(o)); } }), ' · ', el('a', { href: '?demo=1', text: T.demo })]);
  wurzel.replaceChildren(bg.cv,
    el('div.menue-mitte',
      el('h1.menue-titel', { text: T.spielname }),
      el('p.menue-unter', { text: T.untertitel }),
      o.fehlertext ? el('p.fehlertext', { text: o.fehlertext }) : null,
      knoepfe, konto,
      el('div.menue-version', { text: 'Version ' + SPIEL_VERSION })));
  wurzel.classList.remove('versteckt');
  bg.neu();
  if (o.welten && angemeldet) weltenFenster();
}
export function hauptmenueWeg() { document.getElementById('hauptmenue')?.classList.add('versteckt'); hintergrund?.stop(); }

// ------------------------------------------------------------------ Welten
const datum = (t) => t ? new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
async function weltenFenster() {
  const f = fenster(M.welten, (i) => { i.append(el('p', { text: '…' })); }, { breite: 'mittel', symbol: symbol('ui', 'karte', { px: 24 }) });
  const r = await netz.welten();
  const ziel = f.inhalt;
  if (!r.ok) { ziel.replaceChildren(el('p.fehlertext', { text: r.fehler || M.fehlerListe })); return; }
  const zeile = (w) => {
    const meld = el('div.fehlertext');
    const pw = w.privat && !w.mitglied ? el('input', { type: 'password', placeholder: M.weltPasswort, maxlength: 100, style: { width: '140px' } }) : null;
    const los = async () => {
      if (w.mitglied || !w.privat) return weltBetreten(w.id);
      meld.textContent = '…';
      const b = await netz.weltBeitreten(w.id, pw.value);
      if (!b.ok) { meld.textContent = b.fehler; return; }
      weltBetreten(w.id);
    };
    const loeschen = w.eigene && !w.haupt ? el('button.knopf.klein.rot', { onclick: async () => {
      if (!(await frageJaNein(M.loeschen, M.loeschenFrage(w.name), M.loeschen))) return;
      let x = await netz.weltLoeschen(w.id, false);
      if (!x.ok && x.nachfragen && (await frageJaNein(M.loeschen, x.fehler, M.loeschen))) x = await netz.weltLoeschen(w.id, true);
      if (!x.ok) { meld.textContent = x.fehler; return; }
      f.schliessen(); weltenFenster();
    } }, M.loeschen) : null;
    return el('div.welt-zeile' + (w.haupt ? '.haupt' : ''),
      el('div.welt-sym', symbol('ui', w.haupt ? 'stern_voll' : w.privat ? 'auge_zu' : 'karte', { px: 32 })),
      el('div.welt-txt',
        el('b', { text: w.name }), w.privat ? el('span.welt-marke', { text: M.privat }) : null, w.mitglied ? el('span.welt-marke.gruen', { text: M.duSpielst }) : null,
        el('div.klein', { text: [w.haupt ? M.hauptweltText : M.erstelltVon(w.ersteller, datum(w.erstellt)), M.spielerZahl(w.spieler), r.groessen?.[w.groesse]?.name + ' · ' + M.stadtstaatenZahl(w.stadtstaaten)].join(' · ') }),
        meld),
      el('div.welt-knoepfe', pw, el('button.knopf' + (w.mitglied ? '.gold' : ''), { onclick: los }, w.mitglied ? M.weiterspielen : M.beitreten), loeschen));
  };
  ziel.replaceChildren(
    el('div.welten-liste', r.welten.map(zeile)),
    el('h3', { text: M.neueWelt, style: { marginTop: '14px' } }),
    neueWeltFormular(r));
}

function neueWeltFormular(r) {
  const name = el('input', { type: 'text', maxlength: 32, placeholder: M.weltNameBeispiel });
  let groesse = 'mittel';
  const gr = el('div.welt-groessen');
  const zeichneGr = () => gr.replaceChildren(...Object.entries(r.groessen || {}).map(([id, g]) => el('button.knopf' + (id === groesse ? '.an' : ''), { type: 'button', onclick: () => { groesse = id; zeichneGr(); } }, el('b', { text: g.name }), el('small', { text: g.text }))));
  zeichneGr();
  const max = r.stadtstaaten_max || 20;
  const ssZahl = el('span', { text: '12' });
  const ss = el('input.einst-regler', { type: 'range', min: 0, max, step: 1, value: Math.min(12, max) });
  ss.addEventListener('input', () => { ssZahl.textContent = ss.value; });
  const pw = el('input', { type: 'password', maxlength: 100, placeholder: M.passwortOptional, autocomplete: 'new-password' });
  const meld = el('div.fehlertext');
  return el('form.welt-neu', { onsubmit: async (e) => {
    e.preventDefault(); meld.textContent = '…';
    const x = await netz.weltErstellen({ name: name.value.trim(), groesse, stadtstaaten: +ss.value, passwort: pw.value });
    if (!x.ok) { meld.textContent = x.fehler; return; }
    weltBetreten(x.welt.id);
  } },
  el('div.formzeile', el('label', { text: M.weltName }), name),
  el('div.formzeile', el('label', { text: M.kartengroesse }), gr),
  el('div.formzeile', el('label', {}, M.stadtstaaten + ': ', ssZahl), ss),
  el('div.formzeile', el('label', { text: M.privatPasswort }), pw, el('div.klein', { text: M.privatText })),
  meld,
  el('button.knopf.gold', { type: 'submit', style: { width: '100%' } }, M.erstellen));
}

// ------------------------------------------------------------------ Optionen
function optionenFenster() {
  fenster(M.optionen, (i) => {
    const w = { ...tonEinstellungen(), effekte: 'voll', tagnacht: true, wetter: true, ui_groesse: 1, ...lokal() };
    const regler = (sym, titel, schl, wert) => {
      const zahl = el('span', { text: Math.round(wert * 100) + ' %', style: { minWidth: '48px', textAlign: 'right' } });
      const r = el('input.einst-regler', { type: 'range', min: 0, max: 100, step: 5, value: Math.round(wert * 100), 'aria-label': titel });
      r.addEventListener('input', () => { zahl.textContent = r.value + ' %'; lokalSetzen({ [schl]: r.value / 100 }); });
      r.addEventListener('change', () => { tonStarten(); ton('klick'); });
      return el('div.einst-zeile', symbol('ui', sym), el('div.txt', el('b', { text: titel })), r, zahl);
    };
    const schalter = (sym, titel, text, schl) => {
      const b = el('button.knopf.einst-schalter' + (w[schl] ? '.an' : ''), { text: w[schl] ? M.an : M.aus, onclick: () => { w[schl] = !w[schl]; lokalSetzen({ [schl]: w[schl] }); b.classList.toggle('an', w[schl]); b.textContent = w[schl] ? M.an : M.aus; } });
      return el('div.einst-zeile', symbol('ui', sym), el('div.txt', el('b', { text: titel }), el('span.klein', { text })), b);
    };
    const wahl = (sym, titel, text, schl, werte, namen) => {
      const box = el('div.einst-knoepfe');
      const zeichne = () => box.replaceChildren(...werte.map((v, k) => el('button.knopf.klein' + (String(w[schl]) === String(v) ? '.an' : ''), { onclick: () => { w[schl] = v; lokalSetzen({ [schl]: v }); zeichne(); } }, namen[k])));
      zeichne();
      return el('div.einst-zeile', { style: { flexWrap: 'wrap' } }, symbol('ui', sym), el('div.txt', el('b', { text: titel }), el('span.klein', { text })), box);
    };
    i.append(
      el('div.einst-gruppe', el('h3', { text: M.ton }),
        schalter('ton_an', M.musik, M.musikText, 'musik'),
        regler('ton_an', M.musikLautstaerke, 'musik_laut', w.musik_laut ?? 1),
        schalter('eureka', M.effekte, M.effekteText, 'ton'),
        regler('eureka', M.effekteLautstaerke, 'effekte_laut', w.effekte_laut ?? 1),
        regler('ton_an', M.gesamt, 'lautstaerke', w.lautstaerke ?? 0.6)),
      el('div.einst-gruppe', el('h3', { text: M.grafik }),
        wahl('wunder', M.animationen, M.animationenText, 'effekte', ['voll', 'reduziert', 'aus'], [M.voll, M.reduziert, M.aus]),
        schalter('tag', M.tagnacht, M.tagnachtText, 'tagnacht'),
        schalter('regen', M.wetter, M.wetterText, 'wetter'),
        wahl('plus', M.uiGroesse, M.uiGroesseText, 'ui_groesse', [0.9, 1, 1.15, 1.3], ['90 %', '100 %', '115 %', '130 %'])),
      el('p.klein', { text: M.optionenHinweis }));
  }, { breite: 'schmal', symbol: symbol('ui', 'einstellungen', { px: 24 }) });
}

// ------------------------------------------------------------------ Neuigkeiten, Hilfe, Mitwirkende
function neuigkeitenFenster() {
  fenster(M.neuigkeiten, (i) => {
    i.append(el('div.neuigkeiten', NEUIGKEITEN.map((n) => el('div.neu-eintrag',
      el('div.neu-kopf', el('span.neu-datum', { text: datum(Date.parse(n.datum)) }), el('span.neu-stufe' + (/^(Groß|Major)/.test(n.stufe) ? '.gross' : ''), { text: n.stufe }), el('b', { text: n.titel })),
      el('ul', n.punkte.map((p) => el('li', { text: p })))))));
  }, { breite: 'mittel', symbol: symbol('ui', 'meldung', { px: 24 }) });
}

function hilfeFenster() {
  fenster(M.hilfe, (i) => {
    for (const [titel, text] of M.hilfeAbschnitte) i.append(el('h3', { text: titel }), el('p', { text }));
    i.append(el('div.einst-knoepfe', el('button.knopf', { onclick: async () => (await import('./lexikon.js')).oeffneLexikon('regel') }, symbol('ui', 'lexikon'), M.regelnImLexikon)));
  }, { breite: 'mittel', symbol: symbol('ui', 'hilfe', { px: 24 }) });
}

function mitwirkendeFenster() {
  fenster(M.mitwirkende, (i) => {
    for (const [titel, zeilen] of M.mitwirkendeListe) i.append(el('h3', { text: titel }), el('ul', zeilen.map((z) => el('li', { text: z }))));
  }, { breite: 'schmal', symbol: symbol('ui', 'krone', { px: 24 }) });
}
