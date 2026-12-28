// Pflanzen, Steine, Korallen und Eis: je Feld fest verteilt (immer gleich), abhängig von Gelände, Breite und Bebauung.
import { mitte, S3 } from './welt.js';
import { hoeheBei } from './hoehe.js';
import { Streu, modelleLaden, paketLaden, dazu } from './modelle.js';
import { karte } from '../../shared/karte.js';
import { EBENEN, idxE, nachbar } from '../../shared/hex.js';
import { GELAENDE } from '../../shared/daten/gelaende.js';
import { hash01 } from '../../shared/zufall.js';
import { Z, erkundet } from '../kern/zustand.js';

export const FACH = 6; // Felder je Fach (Kantenlänge)
export const fachVon = (e, sp, ze) => e * 100000 + ((ze / FACH) | 0) * 200 + ((sp / FACH) | 0);
/** Fächer im sichtbaren Rechteck */
export function sichtbareFaecher(e, [x0, z0, x1, z1]) {
  const E = EBENEN[e], l = [], a = Math.max(0, Math.floor((x0 / S3 - 1) / FACH)), b = Math.min(Math.floor((E.breite - 1) / FACH), Math.floor((x1 / S3 + 1) / FACH)), c = Math.max(0, Math.floor((z0 / 1.5 - 1) / FACH)), d = Math.min(Math.floor((E.hoehe - 1) / FACH), Math.floor((z1 / 1.5 + 1) / FACH));
  for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) l.push(e * 100000 + j * 200 + i); return l;
}
/** Regeln je Gelände: [Modelle, Anzahl, Größe, Mindestabstand zur Mitte, höchste Bodenhöhe] */
const laub = ['laub0', 'laub1', 'laub2', 'laub3'], nadel = ['nadel0', 'nadel1', 'nadel2'], palmen = ['palme0', 'palme1', 'palme2'];
const REGELN = {
  grasland: [[laub, .55, 1, .5], [['gras0'], 7, 1, 0], [['blumen0', 'blumen1'], 1.4, 1, 0], [['busch0'], .8, 1, .4], [['stein2'], .4, 1, .3]],
  ebene: [[['laub3', 'birke0'], .3, .9, .5], [['gras1'], 7, 1, 0], [['busch1'], 1.1, 1, .3], [['stein0', 'stein2'], .5, 1, .3]],
  savanne: [[['akazie0', 'akazie1'], 1.3, 1, .45], [['gras1'], 8, 1.15, 0], [['busch1'], .9, 1, .3], [['wstein0'], .2, 1, .4]],
  huegel: [[laub, 1.2, .9, .45], [['gras0'], 4, 1, 0], [['stein0', 'stein1', 'stein2'], 1.5, 1, .35], [['busch0'], 1, 1, .3]],
  gebirge: [[nadel, 5, .82, .3, .62], [['stein1', 'stein0'], 2, 1.2, .2, 1.1]],
  wueste: [[['kaktus0'], .7, 1, .4], [['wstein0'], .5, 1, .4], [['felsnadel0'], .16, 1.2, .5], [['busch1'], .5, .7, .3]],
  tundra: [[['stein0', 'stein2', 'stein1'], 1.4, 1, .3], [['heide0'], 2.2, 1, .2], [['gras2'], 6, 1, 0], [['nadel0'], .5, .75, .5]],
  schnee: [[['schneenadel0', 'schneenadel1'], .9, 1, .4], [['stein1'], .3, 1, .4]],
  sumpf: [[['sumpfbaum0', 'totholz0', 'sumpfbaum0'], 4, 1, .36], [['schilf0'], 14, 1, .1], [['seerose0'], 1.5, 1, .2, .02], [['busch2'], 1, .8, .3]],
  oase: [[palmen, 6, 1, .42], [['schilf0'], 6, .9, .35], [['busch2'], 2, .8, .4]],
  mangroven: [[['mangrove0', 'mangrove1'], 9, 1, .22], [['schilf0'], 3, .8, .2]],
  salzebene: [[['stein2'], .4, 1, .3]], vulkan: [[['stein1', 'stein0'], 3, 1.1, .5, .8]],
  kristallgebirge: [[['kristall0', 'kristall1', 'kristall2'], 6, 1.15, .25, 1.2], [['stein1'], 1, 1, .3]],
  irrlichtmoor: [[['totholz0'], 2.4, 1, .4], [['irrlicht0'], 5, 1, .1], [['schilf0'], 6, .9, .1], [['pilz2'], 1.5, .7, .3]],
  pilzwald: [[['pilz0', 'pilz1', 'pilz2'], 7, 1, .3], [laub, 3.5, .85, .4], [['farn0'], 4, 1, .1]],
  korallenriff: [[['koralle0', 'koralle1', 'koralle2', 'koralle3'], 13, 1.25, .08, -.03]],
  mondboden: [[['stein0', 'stein2'], 1.4, 1, .3]], mondkrater: [[['stein1'], 1, .8, .4]], marsboden: [[['felsnadel0', 'wstein0'], 1, .8, .4], [['stein2'], 1.2, 1, .3]], marsgebirge: [[['felsnadel0'], 1.5, 1, .4]], eisboden: [[['kristall0'], .5, .8, .45], [['scholle1'], 1.2, .9, .3]],
};
// Zusammenhängende Gruppen lockern die Ebenen auf: Haine, Hecken, Blumenwiesen, Felsnester. [Anteil der Felder, Ausbreitung, Form, [[Modelle, Anzahl, Größe], …]]
const GRUPPEN = {
  grasland: [[.44, .30, 'hain', [[laub, 5, .82], [['busch0'], 3, .8], [['farn0'], 2, .8]]], [.30, .42, 'hain', [[['blumen0', 'blumen1'], 6, 1.1], [['gras0'], 5, 1]]], [.10, .55, 'hecke', [[['busch0'], 7, .8]]], [.12, .22, 'hain', [[['stein0', 'stein2'], 3, .9], [['busch0'], 2, .7]]]],
  ebene: [[.30, .30, 'hain', [[['birke0', 'birke1', 'laub3'], 4, .8], [['busch1'], 3, .8]]], [.16, .62, 'hecke', [[['busch1', 'busch0'], 8, .72], [['laub3', 'birke0'], 1.6, .62]]], [.46, .5, 'hain', [[['gras1'], 11, 1.25]]], [.14, .22, 'hain', [[['stein0', 'stein1', 'stein2'], 4, .85]]]],
  savanne: [[.34, .34, 'hain', [[['akazie0', 'akazie1'], 2.6, .85], [['busch1'], 4, .85]]], [.5, .5, 'hain', [[['gras1'], 10, 1.35]]], [.18, .22, 'hain', [[['wstein0', 'stein0'], 3, .9]]]],
  huegel: [[.42, .30, 'hain', [[laub.concat('nadel1'), 4.5, .78], [['busch0'], 3, .8]]], [.24, .26, 'hain', [[['stein0', 'stein1', 'stein2'], 4, 1]]]],
  tundra: [[.36, .30, 'hain', [[['nadel0', 'nadel2'], 3.6, .66], [['heide0'], 3, 1]]], [.4, .45, 'hain', [[['heide0'], 6, 1.05]]], [.2, .24, 'hain', [[['stein0', 'stein1'], 4, 1]]]],
  wueste: [[.24, .30, 'hain', [[['wstein0'], 3.4, 1]]], [.20, .34, 'hain', [[['kaktus0'], 3, .85], [['busch1'], 3, .7]]]],
  schnee: [[.30, .30, 'hain', [[['schneenadel0', 'schneenadel1'], 3.8, .78]]]],
};
let streu = null, belegung = () => 0;
/** Wie stark ist ein Feld bebaut? 0 frei, 1 nur am Rand Pflanzen, 2 gar keine. Wird von den Bauten gesetzt; wegFrei(x, z) prüft Straßen. */
export function belegungSetzen(f) { belegung = f; }
let wegFrei = () => true;
export function wegeSetzen(f) { wegFrei = f; }

export function naturFeld(liste, i, e) {
  const k = karte(), E = EBENEN[e], g = GELAENDE[k.gelaende[i]], [mx, mz] = mitte(i), y0 = ((i - E.start) / E.breite) | 0, breite = 1 - Math.abs(y0 - (E.hoehe - 1) / 2) / ((E.hoehe - 1) / 2), bel = belegung(i); if (bel === 2) return;
  let R = REGELN[g.id]; let n = 0; const zuf = (q) => hash01(i, 500 + n * 7 + q);
  const setzen = (namen, x, z, gr, hoch = 9, tief = .035) => { const h = hoeheBei(x, z); if (h > hoch || (h < tief && hoch > 0) || !wegFrei(x, z, i)) return; dazu(liste, namen[(zuf(3) * namen.length) | 0], x, h, z, zuf(4) * 6.283, gr * (.82 + .36 * zuf(5)), null, zuf(6)); };
  if (g.id === 'wald' || g.id === 'dschungel') { // dichte Bestände auf einem verrauschten Raster
    const jung = g.id === 'dschungel', arten = jung ? ['urwald0', 'urwald1', 'urwald0', 'palme2', 'urwald1'] : breite < .22 ? ['schneenadel0', 'schneenadel1', 'nadel0'] : breite < .42 ? ['nadel0', 'nadel1', 'nadel2', 'nadel1', 'birke0'] : breite < .56 ? ['laub0', 'nadel1', 'laub2', 'nadel2', 'birke0', 'laub1'] : ['laub0', 'laub1', 'laub2', 'laub3', 'laub1', 'birke1'];
    const w = jung ? .36 : .33;
    for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { n++; const x = mx + (a + (b & 1) * .5) * w + (zuf(0) - .5) * w * .8, z = mz + b * w * .87 + (zuf(1) - .5) * w * .8, d = Math.hypot(x - mx, z - mz); if (d > .97 || Math.abs(x - mx) > .9 || (d < .26 && zuf(2) < .8) || (bel === 1 && d < .62) || zuf(7) > .9) continue; setzen(arten, x, z, jung ? .95 : .92); }
    R = jung ? [[['farn0'], 6, 1, 0], [['busch2'], 2, 1, .3]] : [[['busch0'], 1.5, 1, .2], [['gras0', 'farn0'], 3, .9, 0]];
  }
  if (g.wasser && breite < .13 && e === 0) R = breite < .07 ? [[['scholle0', 'scholle1'], 4, 1.2, .1, -.01], [['eisberg0'], .5, 1, .1, -.1]] : [[['scholle0', 'scholle1'], 1.6, 1, .2, -.01]];
  if (R) for (const [namen, zahl, gr, ab, hoch = 9] of R) { const m = Math.floor(zahl) + (hash01(i, 480 + (n % 9)) < zahl % 1 ? 1 : 0); for (let q = 0; q < m; q++) { n++; const w = zuf(0) * 6.283, d = Math.max(ab, bel === 1 ? .66 : 0) + (.94 - Math.max(ab, bel === 1 ? .66 : 0)) * Math.sqrt(zuf(1)); const x = mx + Math.cos(w) * d * .9, z = mz + Math.sin(w) * d; if (hoch < 0) { const h = hoeheBei(x, z); if (h < hoch) dazu(liste, namen[(zuf(3) * namen.length) | 0], x, namen[0].startsWith('koralle') ? h : -.012, z, zuf(4) * 6.283, gr * (.8 + .4 * zuf(5)), null, zuf(6)); } else setzen(namen, x, z, gr, hoch, hoch < .05 ? -.02 : /sumpf|moor|mangrove/.test(g.id) ? -.05 : .035); } }
  const GR = GRUPPEN[g.id]; if (GR && bel === 0) GR.forEach(([anteil, breit, form, L], gi) => { if (hash01(i, 700 + gi) > anteil) return; const w0 = hash01(i, 710 + gi) * 6.283, d0 = .42 + .24 * hash01(i, 720 + gi), cx = mx + Math.cos(w0) * d0 * .9, cz = mz + Math.sin(w0) * d0;
    for (const [namen, zahl, gr] of L) { const m = Math.floor(zahl) + (hash01(i, 730 + gi) < zahl % 1 ? 1 : 0); for (let q = 0; q < m; q++) { n++; let x, z; if (form === 'hecke') { const t = (q + .5) / m - .5; x = cx - Math.sin(w0) * t * 2 * breit + (zuf(0) - .5) * .07; z = cz + Math.cos(w0) * t * 2 * breit + (zuf(1) - .5) * .07; } else { const w = zuf(0) * 6.283, r = breit * Math.sqrt(zuf(1)); x = cx + Math.cos(w) * r; z = cz + Math.sin(w) * r; } if (Math.hypot(x - mx, z - mz) < .27 || Math.abs(x - mx) > .86) continue; setzen(namen, x, z, gr); } } });
  if (k.fluss[i] && !g.wasser && bel < 2) for (let q = 0; q < 9; q++) { n++; const x = mx + (zuf(0) - .5) * 1.5, z = mz + (zuf(1) - .5) * 1.5, h = hoeheBei(x, z); if (h > .012 && h < .055 && wegFrei(x, z, i)) dazu(liste, 'schilf0', x, h - .01, z, zuf(4) * 6.28, .62 + .3 * zuf(5), null, zuf(6)); }
}
const schmutz = new Set(); let gebaut = new Map(), aktiveE = 0, nebelStand = null;
export const natur = {
  async laden() { await Promise.all([modelleLaden(), paketLaden('natur')]); },
  init(szene) { streu = new Streu(szene, { frei: true }); },
  ebene(e) { aktiveE = e; streu?.leeren(); gebaut.clear(); nebelStand = null; },
  /** Felder neu bepflanzen (nach Änderungen an der Bebauung) */
  neu(felder) { for (const i of felder) { const E = EBENEN[aktiveE], j = i - E.start; if (j >= 0 && j < E.anzahl) schmutz.add(fachVon(aktiveE, j % E.breite, (j / E.breite) | 0)); } },
  alles() { gebaut.clear(); },
  schritt({ e, boden }) {
    if (!streu) return; const F = sichtbareFaecher(e, boden.rechteck); const E = EBENEN[e]; let budget = 14;
    for (const k of F) {
      const j = Math.floor((k - e * 100000) / 200), i = (k - e * 100000) % 200; let sig = 0; const felder = [];
      for (let z = j * FACH; z < Math.min(E.hoehe, (j + 1) * FACH); z++) for (let s = i * FACH; s < Math.min(E.breite, (i + 1) * FACH); s++) { const f = idxE(e, s, z); if (erkundet(f)) { sig = (sig * 31 + f) | 0; felder.push(f); } }
      if (gebaut.get(k) === sig && !schmutz.has(k)) continue; if (budget-- <= 0) break; schmutz.delete(k); gebaut.set(k, sig);
      const l = new Map(); for (const f of felder) naturFeld(l, f, e); streu.setzen(k, l);
    }
    streu.zeigen(F);
  },
};
void nachbar; void Z; void nebelStand;
