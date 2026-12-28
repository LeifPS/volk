// Hauptmenü (Startbildschirm): Fortsetzen, Spielen (Weltenliste, Welt erstellen/beitreten), Optionen, Lexikon,
// Neuigkeiten, Hilfe, Mitwirkende. Läuft ohne Spiel und ohne Karte; eine Welt wird per Neuladen mit ?welt=<id> betreten.
import { el, symbol, fenster, frageJaNein, oberstesFenster, ui } from './basis.js';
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
  const wunsch = [0.9, 1, 1.15, 1.3].includes(+g) ? +g : 1, klein = Math.min(innerWidth / 1440, innerHeight / 790), gross = Math.min(innerWidth / 2050, innerHeight / 1150), auto = klein < 1 ? Math.max(.58, klein) : gross > 1 ? Math.min(1.7, gross) : 1, z = Math.round(wunsch * auto * 100) / 100;
  ui.zoom = z; document.documentElement.style.setProperty('--ui-zoom', String(z));
  document.body.classList.toggle('ui-gezoomt', z !== 1);
}
addEventListener('resize', () => uiGroesseAnwenden());

// ------------------------------------------------------------------ Hintergrund: Bild aus dem Spiel, langsame Fahrt, Lichtstaub und Vögel
function hintergrundStarten() {
  if (hintergrund) return hintergrund;
  const cv = el('canvas#menue-funken', { 'aria-hidden': 'true' }), c = cv.getContext('2d'), z = Math.random;
  const staub = Array.from({ length: 64 }, () => ({ x: z(), y: z(), g: .5 + z() * 1.9, v: .004 + z() * .012, p: z() * 6.28 })), voegel = Array.from({ length: 9 }, (_, i) => ({ x: -.1 - i * .012 - z() * .03, y: .17 + Math.abs(i - 4) * .011 + z() * .008, p: z() * 6.28 }));
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches; let lauf = true, alt = 0;
  const schritt = (t) => {
    if (!lauf) return; requestAnimationFrame(schritt); const dt = Math.min(.05, (t - alt) / 1000); alt = t; const d = Math.min(1.5, devicePixelRatio || 1), B = innerWidth * d, H = innerHeight * d; if (cv.width !== Math.round(B) || cv.height !== Math.round(H)) { cv.width = B; cv.height = H; } c.clearRect(0, 0, B, H);
    c.globalCompositeOperation = 'lighter'; for (const s of staub) { s.y -= s.v * dt * 2; s.x += Math.sin(t / 2600 + s.p) * dt * .006 + dt * .004; if (s.y < -.02) { s.y = 1.02; s.x = z(); } if (s.x > 1.02) s.x = -.02; const a = .10 + .28 * Math.max(0, Math.sin(t / 1300 + s.p)), r = s.g * 3.2 * d, g = c.createRadialGradient(s.x * B, s.y * H, 0, s.x * B, s.y * H, r); g.addColorStop(0, `rgba(255,226,160,${a})`); g.addColorStop(1, 'rgba(255,200,110,0)'); c.fillStyle = g; c.fillRect(s.x * B - r, s.y * H - r, r * 2, r * 2); }
    c.globalCompositeOperation = 'source-over'; c.strokeStyle = 'rgba(28,30,40,.75)'; c.lineWidth = 1.6 * d; c.lineCap = 'round'; for (const v of voegel) { v.x += dt * .017; if (v.x > 1.12) v.x = -.14; const s = Math.sin(t / 150 + v.p) * 4.500 * d, x = v.x * B, y = (v.y + Math.sin(t / 3000 + v.p) * .006) * H, w = 7 * d; c.beginPath(); c.moveTo(x - w, y - s); c.quadraticCurveTo(x - w * .4, y - s * .3 - 2 * d, x, y); c.quadraticCurveTo(x + w * .4, y - s * .3 - 2 * d, x + w, y - s); c.stroke(); }
  };
  if (!still) requestAnimationFrame(schritt);
  hintergrund = { cv, stop: () => { lauf = false; }, neu: () => { if (!lauf && !still) { lauf = true; requestAnimationFrame(schritt); } } };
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
  const token = window.VOLK_LOKAL ? null : netz.gespeichertesToken();
  const info = token ? await netz.ich() : null;
  if (token && info && !info.ok && info.fehler) netz.tokenSpeichern(null);
  const angemeldet = !!(info && info.ok);
  const zuletzt = angemeldet ? info.zuletzt_welt : null;

  const knopf = (sym, text, klick, o2 = {}) => el('button.menue-knopf' + (o2.gold ? '.gold' : ''), { onclick: () => { tonStarten(); ton('klick'); klick(); }, disabled: o2.aus || null }, symbol('ui', sym, { px: 34 }), el('span', { text }), o2.klein ? el('small', { text: o2.klein }) : null);
  const mitAnmeldung = (f) => () => { if (angemeldet) f(); else o.anmelden?.('anmelden', () => zeigeHauptmenue(o)); };

  // Ohne Server (Vorschau): eigene Einträge zum Starten, keine Anmeldung
  const lokalTeil = window.VOLK_LOKAL ? await import('../lokal.js') : null, lokalKn = lokalTeil ? await lokalTeil.menueKnoepfe(knopf, o.vorbereiten, o.aufbauen, o.demoStarten) : null;
  const knoepfe = el('nav.menue-liste',
    ...(lokalKn || []),
    lokalKn ? null : zuletzt ? knopf('pfeil_rechts', M.fortsetzen, () => weltBetreten(zuletzt.id), { gold: true, klein: zuletzt.name }) : null,
    lokalKn ? null : knopf('karte', M.spielen, mitAnmeldung(() => weltenFenster()), { gold: !zuletzt }),
    knopf('einstellungen', M.optionen, optionenFenster),
    knopf('lexikon', M.lexikon, async () => (await import('./lexikon.js')).oeffneLexikon()),
    knopf('meldung', M.neuigkeiten, neuigkeitenFenster),
    knopf('hilfe', M.hilfe, hilfeFenster),
    knopf('krone', M.mitwirkende, mitwirkendeFenster),
  );
  const konto = lokalTeil ? el('div.menue-konto', { text: 'Vorschau der neuen Grafik. ' + lokalTeil.speicherHinweis() }) : el('div.menue-konto', angemeldet
    ? [el('span', { text: M.angemeldetAls + ' ' }), el('b', { text: info.name }), ' · ', el('a', { href: '#', text: M.abmelden, onclick: async (e) => { e.preventDefault(); if (await frageJaNein(M.abmelden, M.abmeldenFrage, M.abmelden)) { netz.abmelden(); zeigeHauptmenue(o); } } })]
    : [el('a', { href: '#', text: M.anmelden, onclick: (e) => { e.preventDefault(); o.anmelden?.('anmelden', () => zeigeHauptmenue(o)); } }), ' · ', el('a', { href: '#', text: M.registrieren, onclick: (e) => { e.preventDefault(); o.anmelden?.('registrieren', () => zeigeHauptmenue(o)); } }), ' · ', el('a', { href: '?demo=1', text: T.demo })]);
  wurzel.replaceChildren(el('div#menue-bild'), el('div.menue-schleier'), bg.cv,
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
      el('div.welt-sym', symbol('ui', w.haupt ? 'stern_voll' : w.privat ? 'auge_zu' : 'karte', { px: 42 })),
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
