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
import { MU } from './modelle.js';
import { umkreis } from '../../shared/hex.js';
import { hash01 } from '../../shared/zufall.js';
import { VERBESSERUNG } from '../../shared/daten/index.js';
import { Z, erkundet, aktuellesFeld, serverJetzt, volk, stadt, an } from '../kern/zustand.js';

export { kamera, zentriereAuf, zoomen, verschieben, begrenzen, feldBeiSchirm, schirm } from './kamera.js';
export const zoomAuf = (z, x, y) => K.zoomAufWeite(30 / z, x, y);
export const overlay = { pfad: null, ziele: null, reichweite: null, gueltig: null, beschriftung: null, hover: -1, markierung: null, linse: null };
export const optionen = { tagnacht: true, wetter: true, raster: true, schatten: 'hoch', aufloesung: 1 };
export const leistung = { ms: 0, bilder: 0 };

let cv, gl, bild, licht, nebel, gelaende, wasser, bereit = false, sichtbar = new Set(), sichtAlt = -1, letzte = 0, breite = 1, hoehe = 1;
export const szene = new THREE.Scene();
/** Weitere Teile der Karte (Natur, Städte, Einheiten ...) melden sich hier an: { aufbauen?(), aendern?(gruppen), schritt?(t, dt, ansicht), ebene?(e) } */
export const teile = [natur];
let fertig = 0, neuBoden = null;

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
  PU.tRausch.value = GU.tRausch.value;
  for (const t of teile) { await t.laden?.(gl, melden); t.init?.(szene, gl); }
  groesse(); addEventListener('resize', groesse);
  an('aenderung', (x) => { sichtAlt = -1; for (const t of teile) t.aendern?.(x.voll ? null : x.gruppen); });
  beiEbenenwechsel(() => ebeneAufbauen());
  ebeneAufbauen();
  bereit = true;
  if (test !== 'test') requestAnimationFrame(schleife);
}
/** Boden (Höhenkarte) neu berechnen lassen, z. B. nach einer Stadtgründung: maler() liefert die geebneten Plätze. */
export function bodenNeu(maler) { neuBoden = maler; }
function ebeneAufbauen() {
  const e = aktiveEbene(); hoehenBerechnen(e, null); GU.uRaum.value = e; PU.uRaum.value = e; wasser.netz.visible = e === 0; szene.background = null;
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
export function istBereit() { return bereit && fertig >= 2; }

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
  if (neuBoden) { const m = neuBoden(); neuBoden = null; hoehenBerechnen(e, m); }
  uniformsSetzen(e); K.kameraSchritt(dt); GU.uZeit.value = WU.uZeit.value = PU.uZeit.value = t / 1000;
  const nah = Math.max(0, Math.min(1, 1 - (K.kamera.weite - 16) / 40)); GU.uNah.value = WU.uNah.value = nah;
  const bewegt = Z.ansicht && Object.values(Z.ansicht.einheiten).some((x) => x.pfad && x.pfad.length);
  if (sichtAlt < 0 || (bewegt && t - sichtAlt > 250) || t - sichtAlt > 1500) { sichtbar = sichtBerechnen(); sichtAlt = t; if (Z.ansicht) { nebel.setzen(e, erkundet, sichtbar); kachelnPruefen(); } }
  const nt = nebel.schritt(e, dt); PU.tNebel.value = nt; GU.tNebel.value = nt;
  const s = K.sichtbarerBoden(1.5), wetter = e === 0 && optionen.wetter ? wetterJetzt() : 'klar';
  zeitAnteil = optionen.tagnacht ? tageszeit() : .3; licht.setzen(zeitAnteil, { raum: e === 1, wetter }); licht.schattenFolgen(s.ecken);
  PU.uDunst.value += ((wetter === 'nebel' ? .55 : wetter === 'klar' ? .0 : .16) - PU.uDunst.value) * Math.min(1, dt); WU.uRegen.value = wetter === 'regen' ? 1 : 0;
  const n = licht.nacht; MU.uNacht.value = n; MU.uWind.value = wetter === 'regen' ? 1.8 : 1; PU.uTon.value.set(1 - .22 * n, 1 - .13 * n, 1 + .10 * n); PU.uBelichtung.value = 1.0 + .16 * n; GU.uJahr.value = Z.ansicht?.welt?.jahreszeit === 3 ? 1 : 0;
  if (kachelErkundet) { const { nb, d } = kachelErkundet; gelaende.waehlen(e, s.rechteck, K.kamera.weite < 17 ? 0 : K.kamera.weite < 38 ? 1 : 2, (x, z) => d[Math.round(z / 6) * nb + Math.round(x / 6)]); }
  wasser.folgen(s.rechteck);
  const lage = { t, dt, e, nah, boden: s, nacht: n, wetter, sichtbar, kam: K.kam3d };
  if (Z.ansicht) for (const x of teile) x.schritt?.(lage);
  gl.info.reset(); bild.zeichnen(szene, K.kam3d);
  if (Z.ansicht) fertig++;
  const ms = performance.now() - t0; leistung.ms = leistung.ms ? leistung.ms * .95 + ms * .05 : ms; leistung.bilder++;
}
function schleife(t) { requestAnimationFrame(schleife); if (!document.hidden) { try { schritt(t); } catch (x) { console.error(x); } } }
export const renderer = () => gl;
export const nachtAnteil = () => licht?.nacht || 0;

// ---------- Tageszeit und Wetter ----------
export function tageszeit(t = serverJetzt()) { return (t / (2 * 3600 * 1000)) % 1; }
export function wetterJetzt(t = serverJetzt()) {
  const h = hash01(Math.floor(t / (40 * 60 * 1000)), 99), jz = Z.ansicht?.welt?.jahreszeit || 0;
  return h < (jz === 3 ? .25 : .04) ? 'schnee' : h < .22 ? 'regen' : h < .3 ? 'nebel' : 'klar';
}
export function objektBei(sx, sy) { for (const t of teile) { const o = t.treffer?.(sx, sy); if (o) return o; } return null; }
void feldBei; void ebeneVon;
