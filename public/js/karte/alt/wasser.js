// Animiertes Wasser: Glitzerwellen auf offenem Wasser und Brandung, die an die Küste rollt.
// Gezeichnet über den vorgerenderten Gelände-Chunks, im Raster der Weltpixel (wie die Chunks selbst), jedes Bild neu.
// Was je Feld gezeichnet wird (Wellenpositionen, Küstenpixel mit Abstand zum Land), wird einmal berechnet und gemerkt.
import { karte } from '../../shared/karte.js';
import { idxE, nachbar, feldMitte, STAUCHUNG } from '../../shared/hex.js';
import { GELAENDE } from '../../shared/daten/gelaende.js';
import { hash01 } from '../../shared/zufall.js';
import { R, FELD_B, KANTE, feldUnter, randInfo } from './gelaende.js';
import * as AN from './animation.js';

const WASSER = GELAENDE.map((g) => !!g.wasser);
const LAND = GELAENDE.map((g) => !g.wasser && !g.leer);
const TIEF = GELAENDE.map((g) => !!g.tief);
const WELLEN = GELAENDE.map((g) => (!g.wasser ? 0 : g.suesswasser ? 1 : g.id === 'kueste' || g.id === 'korallenriff' ? 3 : 4));
const GISCHT_BIS = 7;        // so weit vor der Küste (Pixel) beginnt eine Brandungswelle
const GISCHT_AB = 2.2;       // ab hier liegt schon der feste Schaumsaum aus dem Chunk

const merk = new Map();      // Feld -> { g, glanz: [[x, y, phase, periode]], gischt: Int16Array (x, y, abstand*10, zufall) }
const MAX = 8000;

let budget = 0;              // neu berechnete Felder je Bild begrenzen (kein Ruckler beim ersten Blick auf viel Küste)

function feldDaten(i, g) {
  let m = merk.get(i);
  if (m && m.g === g) return m;
  if (budget-- <= 0) return null;
  const [cx, cy] = feldMitte(i, R);
  const k = karte();
  const kliff = (x, y) => { const o = feldUnter(x + 0.5, y + 0.5 - KANTE); return o >= 0 && o !== i && !WASSER[k.gelaende[o]] && LAND[k.gelaende[o]]; };
  // Glitzerwellen: zufällige Punkte im Inneren des Feldes, weg vom Rand
  const glanz = [];
  for (let v = 0; v < 14 && glanz.length < WELLEN[g]; v++) {
    const x = Math.round(cx + (hash01(i, v, 21) - 0.5) * FELD_B * 0.7);
    const y = Math.round(cy + (hash01(i, v, 22) - 0.5) * R * STAUCHUNG * 1.3);
    if (feldUnter(x + 0.5, y + 0.5) !== i || randInfo(x + 0.5, y + 0.5, i).rand < 7 || kliff(x, y)) continue;
    if (glanz.some(([gx, gy]) => Math.abs(gx - x) < 8 && Math.abs(gy - y) < 4)) continue;
    glanz.push([x, y, hash01(i, v, 23), 2.8 + hash01(i, v, 24) * 1.6]);
  }
  // Brandung: nur Felder mit Land daneben; alle Wasserpixel in Wellenreichweite zur Küste
  let gischt = null;
  let kueste = false;
  for (let r = 0; r < 6; r++) { const n = nachbar(i, r); if (n >= 0 && LAND[k.gelaende[n]]) kueste = true; }
  if (kueste) {
    const liste = [];
    const x0 = Math.floor(cx - FELD_B / 2) - 1, x1 = Math.ceil(cx + FELD_B / 2) + 1;
    const y0 = Math.floor(cy - R * STAUCHUNG) - 1, y1 = Math.ceil(cy + R * STAUCHUNG) + 1;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (feldUnter(x + 0.5, y + 0.5) !== i) continue;
      const ri = randInfo(x + 0.5, y + 0.5, i);
      if (ri.nach < 0 || !LAND[k.gelaende[ri.nach]] || ri.rand < GISCHT_AB - 1 || ri.rand >= GISCHT_BIS || kliff(x, y)) continue;
      liste.push(x, y, Math.round(ri.rand * 10), (hash01(x, y, 25) * 4) | 0);
    }
    gischt = Int16Array.from(liste);
  }
  m = { g, glanz, gischt, phase: hash01(i, 26) * 0.3 + cx * 0.0012 + cy * 0.0007 };
  if (merk.size >= MAX) merk.delete(merk.keys().next().value);
  merk.set(i, m);
  return m;
}

/** Zeichnet das Wasser-Leben im sichtbaren Bereich. b: Sichtbereich (Spalten/Zeilen), s: Skala, ox/oy: Schirmversatz
 *  (Schirm = Welt * s + o), t: Zeit (ms), ebene: aktive Ebene, erkundet: Feld -> bool, zoom: Kamerazoom. */
export function zeichneWasser(ctx, b, s, ox, oy, t, ebene, erkundet, zoom) {
  const stufe = AN.effekteStufe();
  if (stufe === 'aus' || zoom < 0.75) return;
  const k = karte();
  const T = t / 1000;
  budget = 80;
  const mitGischt = stufe === 'voll';
  const hell = new Path2D(), tiefP = new Path2D(), schaum = new Path2D(), blasen = new Path2D();
  const px = (p, x, y, w = 1, h = 1) => {
    const X = Math.round(x * s + ox), Y = Math.round(y * s + oy);
    p.rect(X, Y, Math.max(1, Math.round((x + w) * s + ox) - X), Math.max(1, Math.round((y + h) * s + oy) - Y));
  };
  for (let z = b.z0; z <= b.z1; z++) for (let sp = b.s0; sp <= b.s1; sp++) {
    const i = idxE(ebene, sp, z);
    const g = k.gelaende[i];
    if (!WASSER[g] || !erkundet(i)) continue;
    const m = feldDaten(i, g);
    if (!m) continue;
    // Glitzerwellen: wachsen zu einem kleinen Wellenkamm, wandern ein Stück und verschwinden
    const p = TIEF[g] ? tiefP : hell;
    for (const [x, y, ph, per] of m.glanz) {
      const q = (T / per + ph) % 1;
      if (q >= 0.5) continue;
      const dx = Math.floor(q * 8);
      if (q < 0.1) px(p, x + dx + 2, y);
      else if (q < 0.2) px(p, x + dx + 1, y, 3);
      else if (q < 0.36) { px(p, x + dx + 1, y - 1, 3); px(p, x + dx, y); px(p, x + dx + 4, y); }
      else px(p, x + dx + 1, y, 3);
    }
    // Brandung: eine Schaumlinie rollt aufs Ufer zu, am Ende bleiben ein paar Blasen
    if (mitGischt && m.gischt) {
      const w = (T / 2.6 + m.phase) % 1;
      const front = GISCHT_BIS - w * (GISCHT_BIS - GISCHT_AB + 0.6);
      const d = m.gischt;
      for (let n = 0; n < d.length; n += 4) {
        const a = d[n + 2] / 10;
        if (w < 0.8 && Math.abs(a - front) < 0.8) px(schaum, d[n], d[n + 1]);
        else if (w >= 0.72 && a < GISCHT_AB + 1.4 && d[n + 3] < (1 - w) * 14) px(blasen, d[n], d[n + 1]);
      }
    }
  }
  ctx.save();
  ctx.globalAlpha = 0.9; ctx.fillStyle = '#c4e3f9'; ctx.fill(hell);
  ctx.globalAlpha = 0.8; ctx.fillStyle = '#9cc6ea'; ctx.fill(tiefP);
  if (mitGischt) {
    ctx.globalAlpha = 0.7; ctx.fillStyle = '#ddf0fb'; ctx.fill(schaum);
    ctx.globalAlpha = 0.8; ctx.fillStyle = '#e8f5fc'; ctx.fill(blasen);
  }
  ctx.restore();
}
