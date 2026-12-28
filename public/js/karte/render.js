// 3D-Karte: Hauptschleife und Zusammenbau. Nach außen dieselben Funktionen wie der frühere 2D-Renderer.
import { THREE, mitte, masse, feldBei, ebeneVon } from './welt.js';
import { EB, aktiveEbene, beiEbenenwechsel } from './ebene.js';
import { hoeheInit, hoehenBerechnen, uniformsSetzen } from './hoehe.js';
import { gelaendeLaden, Gelaende, GU } from './gelaende.js';
import { Wasser, WU } from './wasser.js';
import { Nebel } from './nebel.js';
import { Licht } from './licht.js';
import { Bildaufbau, PU } from './nachbearbeitung.js';
import * as K from './kamera.js';
import { natur } from './natur.js';
import { raum } from './raum.js';
import { leben } from './leben.js';
import { feldzeichen } from './feldzeichen.js';
import { baustaubSetzen, laedtNoch, bauten } from './bauten.js';
import { einheitenLaden, einheiten } from './einheiten.js';
import { wackeln, wolke } from './effekte.js';
import { laufweg, quelle } from './laufweg.js';
import { schilder, anzeige } from './schilder.js';
import { XU, markenSetzen, punktSetzen } from './marken.js';
import { bewegungInit } from './bewegung.js';
import { MU } from './modelle.js';
import { umkreis } from '../../shared/hex.js';
import { hash01 } from '../../shared/zufall.js';
import { VERBESSERUNG } from '../../shared/daten/index.js';
import { Z, erkundet, aktuellesFeld, serverJetzt, volk, stadt, an } from '../kern/zustand.js';

export { kamera, zentriereAuf, zoomen, verschieben, begrenzen, feldBeiSchirm, schirm } from './kamera.js';
export const zoomAuf = (z, x, y) => K.zoomAufWeite(30 / z, x, y);
export const overlay = { bewegung: null, pfad: null, ziele: null, reichweite: null, gueltig: null, beschriftung: null, hover: -1, markierung: null, linse: null, felder: null, feldKlick: null };
export const optionen = { tagnacht: true, wetter: true, raster: true, schatten: 'hoch', aufloesung: 1 };
export const leistung = { ms: 0, bilder: 0 };

let cv, gl, bild, licht, nebel, gelaende, wasser, bereit = false, sichtbar = new Set(), sichtAlt = -1, letzte = 0, breite = 1, hoehe = 1;
export const szene = new THREE.Scene();
/** Weitere Teile der Karte (Natur, Städte, Einheiten ...) melden sich hier an: { aufbauen?(), aendern?(gruppen), schritt?(t, dt, ansicht), ebene?(e) } */
export const teile = [raum, natur, bauten, einheiten, leben, laufweg, feldzeichen, schilder];
anzeige.overlay = quelle.overlay = overlay;
let fertig = 0, letzterMaler = [null, null];

/** Renderer anlegen und Grafikdaten laden. melden(text, anteil) für den Ladebildschirm. */
export async function init(canvas, melden = () => {}) {
  cv = canvas;
  gl = new THREE.WebGLRenderer({ canvas: cv, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
  gl.outputColorSpace = THREE.LinearSRGBColorSpace; gl.toneMapping = THREE.NoToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.shadowMap.autoUpdate = true; gl.info.autoReset = false;
  const test = new URLSearchParams(location.search).get('grafik');
  if (test === 'test') { optionen.schatten = 'niedrig'; optionen.aufloesung = 1; }
  await hoeheInit(gl, test === 'test' ? 9 : 14);
  licht = new Licht(szene, gl); if (test === 'test') licht.sonne.shadow.mapSize.set(2048, 2048);
  bild = new Bildaufbau(gl); nebel = new Nebel(gl); gelaende = new Gelaende(szene); wasser = new Wasser(szene);
  await gelaendeLaden((p) => melden('Die Welt wird gemalt …', p));
  PU.tRausch.value = GU.tRausch.value; bewegungInit(); baustaubSetzen((x, y, z) => wolke(x, y + .05, z, 2, .16, '#d8c7a4', 1.3));
  bauten.bodenRueckruf((maler, bereich) => { letzterMaler[aktiveEbene()] = maler; hoehenBerechnen(aktiveEbene(), maler, bereich); });
  for (const t of teile) { await t.laden?.(gl, melden); t.init?.(szene, gl); }
  groesse(); addEventListener('resize', groesse);
  an('aenderung', (x) => { sichtAlt = -1; for (const t of teile) t.aendern?.(x.voll ? null : x.gruppen); });
  beiEbenenwechsel(() => ebeneAufbauen());
  ebeneAufbauen();
  bereit = true;
  if (test !== 'test') requestAnimationFrame(schleife);
}
function ebeneAufbauen() {
  const e = aktiveEbene(); hoehenBerechnen(e, letzterMaler[e]); GU.uRaum.value = e; PU.uRaum.value = e; wasser.netz.visible = e === 0; szene.background = null;
  if (cv) K.nachEbenenwechsel(); sichtAlt = -1; for (const t of teile) t.ebene?.(e);
}
function groesse() {
  const dpr = Math.min(devicePixelRatio || 1, 2) * optionen.aufloesung; breite = innerWidth; hoehe = innerHeight;
  gl.setPixelRatio(1); gl.setSize(Math.round(breite * dpr), Math.round(hoehe * dpr), false); cv.style.width = breite + 'px'; cv.style.height = hoehe + 'px';
  bild.groesse(Math.round(breite * dpr), Math.round(hoehe * dpr), optionen.schatten === 'niedrig' ? 0 : 4); K.bildGroesse(breite, hoehe);
}
export const neuZeichnen = () => {};
export function grafikSetzen(o) {
  Object.assign(optionen, o); GU.uRaster.value = WU.uRaster.value = optionen.raster ? .5 : 0; PU.uRasterP.value = optionen.raster ? .5 : 0;
  if (licht) { const n = optionen.schatten === 'aus' ? 0 : optionen.schatten === 'niedrig' ? 2048 : 4096; licht.sonne.castShadow = n > 0; if (n && licht.sonne.shadow.mapSize.x !== n) { licht.sonne.shadow.mapSize.set(n, n); licht.sonne.shadow.map?.dispose(); licht.sonne.shadow.map = null; } groesse(); }
}
export const shaderSetzen = () => true;
export function volkFarbe(vid) { return volk(vid)?.farbe || '#888888'; }

// ---------- Sicht (nur Darstellung; was gesendet wird, entscheidet der Server) ----------
function sichtBerechnen() {
  const s = new Set(), a = Z.ansicht; if (!a) return s; if (optionen.alle) return optionen.alle;
  const um = (f, r) => { for (const i of umkreis(f, r)) s.add(i); };
  for (const e of Object.values(a.einheiten)) { if (e.in) continue; const f = aktuellesFeld(e); if (e.volk === Z.volk) um(f, e.sicht || 2); else { s.add(f); if (a.diplomatie[e.volk]?.buendnis) um(f, 2); } }
  for (const st of Object.values(a.staedte)) { if (st.volk === Z.volk) { um(st.feld, 2); for (const i of st.gebiet || []) s.add(i); } else if (a.diplomatie[st.volk]?.buendnis) um(st.feld, 2); }
  for (const [i, f] of Object.entries(a.felder)) { if (!f.v || !VERBESSERUNG[f.v]?.sicht) continue; const st = stadt(f.s); if (st && st.volk === Z.volk) um(+i, VERBESSERUNG[f.v].sicht); }
  return s;
}
export function istSichtbar(i) { return sichtbar.has(i); }
let ruhig = 0;
/** Fertig, wenn alle Modelle im Bild geladen und schon ein paar Bilder gezeichnet sind */
export function istBereit() { return bereit && ruhig >= 4; }

// ---------- Hauptschleife ----------
let kachelErkundet = null, kachelStand = '';
function kachelnPruefen() { // welche 6x6-Kacheln enthalten erkundetes Gebiet?
  const E = EB(), m = masse(E.nr), nb = Math.ceil(m.b / 6) + 1, nh = Math.ceil(m.h / 6) + 1; let p = E.nr; const N = Z.nebel; for (let i = 0; i < N.length; i++) p = (p * 31 + N[i]) | 0;
  if (kachelStand === String(p) && kachelErkundet) return; kachelStand = String(p); kachelErkundet = { nb, d: new Uint8Array(nb * nh) };
  for (let j = 0; j < E.anzahl; j++) { const i = E.start + j; if (!erkundet(i)) continue; const [x, z] = mitte(i); for (const dx of [-1.6, 0, 1.6]) for (const dz of [-1.6, 0, 1.6]) { const a = Math.floor((x + dx) / 6), b = Math.floor((z + dz) / 6); if (a >= 0 && b >= 0 && a < nb && b < nh) kachelErkundet.d[b * nb + a] = 1; } }
}
let zeitAnteil = 0;
export function schritt(t) {
  const dt = Math.min(.1, (t - letzte) / 1000 || .016); letzte = t; const t0 = performance.now(), e = aktiveEbene();
  uniformsSetzen(e); K.kameraSchritt(dt); GU.uZeit.value = WU.uZeit.value = PU.uZeit.value = t / 1000;
  const nah = Math.max(0, Math.min(1, 1 - (K.kamera.weite - 16) / 40)); GU.uNah.value = WU.uNah.value = nah;
  const bewegt = Z.ansicht && Object.values(Z.ansicht.einheiten).some((x) => x.pfad && x.pfad.length);
  if (sichtAlt < 0 || (bewegt && t - sichtAlt > 250) || t - sichtAlt > 1500) { sichtbar = sichtBerechnen(); sichtAlt = t; if (Z.ansicht) { nebel.setzen(e, erkundet, sichtbar); kachelnPruefen(); } }
  const nt = nebel.schritt(e, dt); PU.tNebel.value = nt; GU.tNebel.value = nt;
  const s = K.sichtbarerBoden(1.5), wetter = optionen.wetterFest || (e === 0 && optionen.wetter ? wetterJetzt() : 'klar');
  zeitAnteil = typeof optionen.zeit === 'number' ? optionen.zeit : optionen.tagnacht ? tageszeit() : .3; licht.setzen(zeitAnteil, { raum: e === 1, wetter }); licht.schattenFolgen(s.ecken);
  PU.uDunst.value += ((wetter === 'nebel' ? .55 : wetter === 'klar' ? .0 : .16) - PU.uDunst.value) * Math.min(1, dt); WU.uRegen.value = wetter === 'regen' ? 1 : 0;
  const n = licht.nacht; MU.uNacht.value = n; MU.uWind.value = wetter === 'regen' ? 1.8 : 1; PU.uTon.value.set(1 - .22 * n, 1 - .13 * n, 1 + .10 * n); PU.uBelichtung.value = 1.0 + .16 * n; GU.uJahr.value = Z.ansicht?.welt?.jahreszeit === 3 ? 1 : 0;
  if (kachelErkundet) { const { nb, d } = kachelErkundet; gelaende.waehlen(e, s.rechteck, K.kamera.weite < 17 ? 0 : K.kamera.weite < 38 ? 1 : 2, (x, z) => e === 1 || d[Math.round(z / 6) * nb + Math.round(x / 6)]); }
  wasser.folgen(s.rechteck);
  XU.uPuls.value = .5 + .5 * Math.sin(t / 260); XU.uGrenzen.value = optionen.grenzen === false ? 0 : 1; markenSetzen(e, overlay); punktSetzen(XU.uZeiger, overlay.hover, e); punktSetzen(XU.uWahl, wahlFeld(), e);
  { const m = overlay.markierung, r = m ? (m.bis - performance.now()) / 1600 : 0; if (m && r > 0 && ebeneVon(m.feld) === e) { const [x, z] = mitte(m.feld); XU.uFund.value.set(x, z, Math.min(1, r), r % 1); } else XU.uFund.value.z = 0; }
  const lage = { t, dt, e, nah, boden: s, nacht: n, wetter, sichtbar, kam: K.kam3d };
  if (Z.ansicht) for (const x of teile) x.schritt?.(lage);
  if (wackeln > 0) { const w = wackeln * wackeln * .12 * K.kamera.weite / 20; K.kam3d.position.x += Math.sin(t * .061) * w; K.kam3d.position.y += Math.sin(t * .083) * w; K.kam3d.updateMatrixWorld(); }
  gl.info.reset(); bild.zeichnen(szene, K.kam3d);
  if (Z.ansicht) { fertig++; ruhig = laedtNoch() || einheitenLaden() ? 0 : ruhig + 1; }
  const ms = performance.now() - t0; leistung.ms = leistung.ms ? leistung.ms * .95 + ms * .05 : ms; leistung.bilder++;
}
function wahlFeld() { const w = Z.auswahl, a = Z.ansicht; if (!w || !a) return -1; if (w.art === 'einheit') return a.einheiten[w.id] ? aktuellesFeld(a.einheiten[w.id]) : -1; if (w.art === 'stadt') return a.staedte[w.id]?.feld ?? -1; return w.art === 'feld' ? w.id : -1; }
// Ruckelt es, stellt sich die Grafik von selbst eine Stufe kleiner (nur in der Einstellung „Automatisch“)
const AUTO = [[1, 'hoch'], [.85, 'hoch'], [.7, 'hoch'], [.6, 'niedrig'], [.5, 'niedrig'], [.45, 'aus']]; let autoStufe = 0, autoAlt = 0, autoZeiten = [], autoAb = 0;
function autoPruefen(t) {
  const dt = t - autoAlt; autoAlt = t; if (!optionen.auto || !istBereit()) { autoAb = t + 3000; autoZeiten = []; return; } if (t < autoAb || dt > 400) return; autoZeiten.push(dt); if (autoZeiten.length < 80) return;
  autoZeiten.sort((a, b) => a - b); const m = autoZeiten[40]; autoZeiten = []; autoAb = t + 1500; if (m > 25 && autoStufe < AUTO.length - 1) { autoStufe += m > 45 && autoStufe < AUTO.length - 2 ? 2 : 1; const [a, s] = AUTO[autoStufe]; grafikSetzen({ aufloesung: a, schatten: s }); }
}
function schleife(t) { autoPruefen(t); requestAnimationFrame(schleife); if (!document.hidden) { try { schritt(t); } catch (x) { console.error(x); } } }
export const renderer = () => gl;
export const nachtAnteil = () => licht?.nacht || 0;

// ---------- Tageszeit und Wetter ----------
let versatz = 0;
/** Vorschau: Tag und Wetter so verschieben, dass das Spiel an einem klaren Morgen beginnt */
export function morgenBeginnen() { const t = serverJetzt(); versatz = 0; for (let k = 0; k < 400; k++) { const v = k * 10 * 60 * 1000, z = ((t + v) / (2 * 3600 * 1000)) % 1; if (z > .08 && z < .2 && wetterJetzt(t + v) === 'klar' && wetterJetzt(t + v + 25 * 60 * 1000) === 'klar') { versatz = v; return; } } }
export function tageszeit(t = serverJetzt() + versatz) { return (t / (2 * 3600 * 1000)) % 1; }
export function wetterJetzt(t = serverJetzt() + versatz) {
  const h = hash01(Math.floor(t / (40 * 60 * 1000)), 99), jz = Z.ansicht?.welt?.jahreszeit || 0;
  return h < (jz === 3 ? .25 : .04) ? 'schnee' : h < .22 ? 'regen' : h < .3 ? 'nebel' : 'klar';
}
export function objektBei(sx, sy) { for (const t of teile) { const o = t.treffer?.(sx, sy); if (o) return o; } return null; }
void feldBei;
