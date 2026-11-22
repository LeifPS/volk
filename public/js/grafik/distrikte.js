// Distrikte als Pixelart-Gebäudecluster auf einem Hexfeld, komplett im Code gezeichnet (keine Bilder).
// Das Aussehen hängt von Typ, Gebäudestufe (0..3) und Zeitalter ab; vier Animationsbilder für Rauch, Flaggen, Licht und Menschen.
// Alles wird einmal pro (Typ, Stufe, Zeitalterband, Bild, Zustand) auf eine kleine Zeichenfläche gemalt und zwischengespeichert.
import { DISTRIKT_NACH_ID } from '../../shared/daten/index.js';

export const DISTRIKT_B = 48, DISTRIKT_H = 40;
const cache = new Map();

function hex(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function mix(a, b, t) { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
const dunkel = (c, t = 0.3) => mix(c, '#000000', t);
const hell = (c, t = 0.3) => mix(c, '#ffffff', t);

/** Zeitalterband: 0 Antike/Klassik, 1 Mittelalter/Renaissance, 2 Industrie, 3 Moderne/Atomzeit. */
export function zeitalterBand(z) { return z <= 1 ? 0 : z <= 3 ? 1 : z <= 4 ? 2 : 3; }
const WAND = [['#b9976a', '#d2b78c'], ['#c8c0b0', '#e4dccb'], ['#a4573f', '#c2735a'], ['#b8c0cc', '#dde3ec']];
const DACH = ['#8f5a30', '#7a3c34', '#4f545e', '#7d8aa0'];

/** Zeichenhelfer auf einer Fläche. */
function werkzeug(g) {
  const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const haus = (x, y, w, h, wand, dach, licht) => {
    r(x + 1, y + h + 3, w, 1, 'rgba(0,0,0,0.28)');           // Schatten
    r(x, y + 3, w, h, wand);
    r(x + w - 1, y + 3, 1, h, dunkel(wand, 0.25));
    r(x - 1, y + 2, w + 2, 1, dach); r(x, y + 1, w, 1, dach); r(x + 1, y, Math.max(1, w - 2), 1, hell(dach, 0.15));
    if (w >= 6) { r(x + 1, y + 5, 1, 2, licht || '#2b2f3a'); r(x + w - 3, y + 5, 1, 2, licht || '#2b2f3a'); }
    r(x + Math.floor(w / 2), y + h + 1, 1, 2, dunkel(wand, 0.55));
  };
  const turm = (x, y, w, h, c, zinne) => { r(x + 1, y + h + 1, w, 1, 'rgba(0,0,0,0.28)'); r(x, y, w, h, c); r(x + w - 1, y, 1, h, dunkel(c, 0.25)); if (zinne) for (let i = 0; i < w; i += 2) r(x + i, y - 1, 1, 1, c); r(x + Math.floor(w / 2), y + 3, 1, 2, '#2b2f3a'); };
  const schlot = (x, y, h, c = '#7a4a3a') => { r(x, y, 2, h, c); r(x, y, 2, 1, dunkel(c, 0.3)); };
  const rauch = (x, y, f, farbe = 'rgba(220,220,225,0.8)') => { for (let i = 0; i < 3; i++) { const o = (f + i) % 4; r(x + (o % 2) - i % 2, y - 2 - i * 2 - o, 2, 2, i === 2 ? 'rgba(220,220,225,0.45)' : farbe); } };
  const flagge = (x, y, f, c) => { r(x, y, 1, 6, '#3a2a1a'); r(x + 1, y + (f % 2), 3, 2, c); r(x + 4, y + 1 + (f % 2), 1, 1, c); };
  const zelt = (x, y, w, c, c2) => { for (let i = 0; i < 4; i++) r(x + i, y + i * 2, w - i * 2, 2, i % 2 ? c2 : c); r(x + w / 2 - 1, y + 5, 2, 3, '#2b2b2b'); };
  const mensch = (x, y, c) => { r(x, y, 1, 1, '#f0d0a0'); r(x, y + 1, 1, 2, c); };
  return { r, haus, turm, schlot, rauch, flagge, zelt, mensch };
}

function grundflaeche(g, farbe, farbe2, band) {
  // Hexförmige Fläche (Ellipse im Stil des Feldes), getönt in der Distriktfarbe
  const cx = 24, cy = 24, rx = 22, ry = 13.5;
  for (let y = 10; y <= 38; y++) {
    const t = (y - cy) / ry; if (Math.abs(t) > 1) continue;
    const hw = Math.round(rx * Math.sqrt(1 - t * t));
    g.fillStyle = mix(['#9a8660', '#8c8a80', '#6c6a66', '#767a82'][band], farbe, 0.28);
    g.fillRect(cx - hw, y, hw * 2, 1);
    if (Math.abs(t) > 0.82) { g.fillStyle = farbe2; g.globalAlpha = 0.55; g.fillRect(cx - hw, y, hw * 2, 1); g.globalAlpha = 1; }
  }
  // Pflasterpunkte
  g.fillStyle = 'rgba(0,0,0,0.12)';
  for (let i = 0; i < 26; i++) { const x = 8 + ((i * 17) % 32), y = 15 + ((i * 11) % 18); if (Math.abs((y - cy) / ry) < 0.8 && Math.abs((x - cx) / rx) < 0.85) g.fillRect(x, y, 1, 1); }
}

// Pro Typ: zeichnet die Gebäude (n Stück je nach Stufe) mit den Werkzeugen. f = Animationsbild 0..3.
const ZEICHNER = {
  gelehrtenviertel(w, st, band, f, farbe, farbe2) {
    const wand = WAND[band][0], dach = band < 2 ? farbe : dunkel(farbe, 0.2);
    w.haus(8, 17, 9, 7, WAND[band][1], dach, f % 2 ? '#ffe9a0' : '#2b2f3a');
    if (st >= 1) w.turm(30, 14, 6, 14, WAND[band][1], band < 2); if (st >= 1) { w.r(31, 11, 4, 3, dach); w.r(32, 9, 2, 2, hell(farbe2)); }
    if (st >= 2) w.haus(19, 22, 10, 7, wand, dach, f % 2 ? '#2b2f3a' : '#ffe9a0');
    if (st >= 3) { w.r(35, 20, 5, 8, hell(WAND[band][1], 0.1)); w.r(36, 17, 3, 3, hell(farbe2)); w.r(37, 15, 1, 2, '#fff'); }
    w.r(14, 28, 3, 2, '#7a5a3a'); w.r(15, 27, 1, 1, '#c9b090');   // Bücherstapel
  },
  tempelbezirk(w, st, band, f, farbe, farbe2) {
    const sauele = (x, y, h) => { w.r(x, y, 2, h, '#f4efe0'); w.r(x + 1, y, 1, h, '#cfc7b0'); w.r(x - 1, y, 4, 1, '#fff'); w.r(x - 1, y + h, 4, 1, '#cfc7b0'); };
    w.r(11, 29, 26, 2, 'rgba(0,0,0,0.25)');
    w.r(10, 27, 26, 2, '#e8e0cc');
    for (let i = 0; i < 4; i++) sauele(12 + i * 7, 17, 10);
    w.r(10, 14, 26, 3, '#f4efe0'); w.r(14, 11, 18, 3, farbe2); w.r(19, 9, 8, 2, '#f4efe0');
    if (st >= 1) { w.turm(37, 18, 5, 12, '#efe6cf', false); w.r(38, 14, 3, 4, farbe2); w.r(39, 12, 1, 2, '#fff'); }
    if (st >= 2) w.r(3, 22, 6, 7, '#e8e0cc');
    if (st >= 3) { w.r(4, 18, 4, 4, farbe2); w.r(5, 16, 2, 2, hell(farbe2, 0.5)); }
    // heilige Flamme
    w.r(22, 24, 3, 3, '#6a4a2a'); w.r(23, 21 + (f % 2), 1, 3, f % 2 ? '#ffd24a' : '#ff9a3a'); w.r(22, 22, 3, 1, 'rgba(255,200,80,0.5)');
  },
  handelsviertel(w, st, band, f, farbe, farbe2) {
    const bude = (x, y, c1, c2) => { w.r(x, y + 3, 9, 6, '#7a5a3a'); for (let i = 0; i < 9; i += 2) { w.r(x + i, y, 1, 3, c1); w.r(x + i + 1, y, 1, 3, c2); } w.r(x - 1, y + 3, 11, 1, c1); w.r(x + 2, y + 5, 2, 2, '#d8a04a'); w.r(x + 5, y + 5, 2, 2, '#c05040'); };
    bude(8, 16, farbe, '#fff'); bude(20, 20, '#c05040', '#fff');
    if (st >= 1) bude(31, 17, '#4a8a4a', '#fff');
    if (st >= 2) w.haus(14, 27, 12, 6, WAND[band][1], DACH[band]);
    if (st >= 3) { w.turm(35, 24, 6, 9, WAND[band][0], false); w.r(36, 21, 4, 3, farbe2); }
    w.r(12, 31, 3, 3, '#8a6a3a'); w.r(16, 32, 3, 2, '#8a6a3a');   // Kisten
    w.mensch(18 + (f % 4) * 2, 26, '#c05040'); w.mensch(30 - (f % 4) * 2, 30, '#4a6ac0');
  },
  werkviertel(w, st, band, f, farbe, farbe2) {
    w.haus(9, 19, 12, 8, band === 0 ? '#a07848' : '#8a8f98', DACH[Math.min(3, band + 1)], '#ffb040');
    w.schlot(10, 11, 9); w.rauch(10, 11, f);
    if (st >= 1) { w.haus(24, 22, 12, 7, '#7a7f88', '#4f545e', f % 2 ? '#ffb040' : '#7a4a20'); w.schlot(32, 14, 10); w.rauch(32, 14, f + 1); }
    if (st >= 2) { w.schlot(26, 15, 8, '#8a6a5a'); w.rauch(26, 15, f + 2); }
    if (st >= 3) { w.r(14, 30, 14, 3, '#5a5f68'); w.r(16, 28, 2, 2, '#c8ccd2'); w.r(22, 28, 2, 2, '#c8ccd2'); }
    w.r(5, 29, 4, 3, '#6a4a2a'); w.r(6, 27, 3, 2, '#8a8f98');   // Erz und Holz
  },
  kulturviertel(w, st, band, f, farbe, farbe2) {
    // Bühnenhaus mit Bogen
    w.r(11, 20, 22, 9, WAND[band][1]); w.r(10, 18, 24, 2, farbe); w.r(13, 15, 18, 3, farbe2);
    w.r(15, 23, 5, 6, '#2b2f3a'); w.r(24, 23, 5, 6, '#2b2f3a'); w.r(16, 22, 3, 1, '#2b2f3a'); w.r(25, 22, 3, 1, '#2b2f3a');
    w.r(21, 23, 2, 6, hell(farbe2, 0.3));
    w.flagge(10, 11, f, farbe); w.flagge(33, 11, f + 1, farbe2);
    if (st >= 1) { w.haus(35, 22, 8, 6, WAND[band][0], dunkel(farbe, 0.2)); }
    if (st >= 2) { w.haus(3, 24, 8, 6, WAND[band][0], dunkel(farbe, 0.2)); }
    if (st >= 3) { w.r(21, 8, 2, 7, '#e0d8c0'); w.r(19, 7, 6, 2, farbe2); }
    // Scheinwerfer
    w.r(8 + (f % 2) * 28, 31, 2, 2, f % 2 ? '#fff6a0' : '#ffb0a0');
  },
  hafenviertel(w, st, band, f, farbe, farbe2) {
    // Wasserrand unten, Pier, Kran, Boot
    w.r(6, 30, 36, 5, mix('#3d8fcf', farbe, 0.2)); for (let i = 0; i < 6; i++) w.r(8 + i * 6 + ((f + i) % 2) * 2, 32 + (i % 2), 3, 1, 'rgba(255,255,255,0.45)');
    w.r(6, 27, 36, 3, '#8a6a3a'); for (let i = 0; i < 36; i += 4) w.r(6 + i, 27, 1, 3, '#6a4a2a');
    w.haus(8, 16, 10, 7, WAND[band][1], DACH[band]);
    if (st >= 1) { w.r(26, 17, 2, 11, '#8a8f98'); w.r(26, 17, 10, 2, '#8a8f98'); w.r(35, 19, 1, 5 + (f % 2), '#5a5f68'); w.r(34, 24 + (f % 2), 3, 2, '#8a6a3a'); }
    if (st >= 2) w.haus(19, 18, 6, 6, WAND[band][0], dunkel(farbe, 0.2));
    if (st >= 3) { w.r(37, 22, 4, 5, '#c04a3a'); w.r(37, 22, 4, 1, '#e8ecf0'); }
    // Boot
    w.r(14, 33, 9, 2, '#6a4a2a'); w.r(15, 35, 7, 1, '#4a321a'); w.r(18, 26, 1, 7, '#3a2a1a'); w.r(19, 27, 4, 4, '#f4efe0');
  },
  wehrbezirk(w, st, band, f, farbe, farbe2) {
    for (let i = 0; i < 24; i += 2) w.r(10 + i, 29, 1, 5, '#6a4a2a');   // Palisade
    w.r(10, 31, 24, 1, '#5a3a1a');
    w.zelt(11, 16, 12, farbe, hell(farbe, 0.35)); w.flagge(16, 8, f, farbe2);
    w.zelt(26, 19, 12, dunkel(farbe, 0.15), hell(farbe, 0.2));
    if (st >= 1) { w.turm(36, 15, 6, 14, '#8a6a4a', true); w.flagge(38, 6, f + 1, farbe2); }
    if (st >= 2) { w.turm(4, 18, 6, 11, '#8a8f98', true); }
    if (st >= 3) { w.r(18, 27, 12, 3, '#8a8f98'); w.r(19, 24, 2, 3, '#c8ccd2'); w.r(27, 24, 2, 3, '#c8ccd2'); }
    w.r(22, 26, 1, 4, '#a0724a'); w.r(21, 25, 3, 2, '#d0b070');   // Übungspuppe
    w.mensch(14 + (f % 4), 31, farbe2);
  },
  wohnviertel(w, st, band, f, farbe, farbe2) {
    w.haus(8, 17, 9, 7, WAND[band][1], '#a0522d');
    w.haus(21, 20, 10, 7, WAND[band][0], '#8a4a2a');
    if (st >= 1) w.haus(33, 17, 8, 7, WAND[band][1], '#a0522d');
    if (st >= 2) w.haus(10, 27, 9, 6, WAND[band][0], '#8a4a2a');
    if (st >= 3) { w.haus(25, 27, 11, 6, WAND[band][1], '#a0522d'); w.r(38, 27, 4, 6, '#c8d0d8'); }
    // Brunnen und Beet
    w.r(19, 29, 4, 3, '#8a8f98'); w.r(20, 28, 2, 1, '#6ab0e0');
    for (let i = 0; i < 3; i++) w.r(30 + i * 3, 33, 2, 1, '#4f9a3a');
    w.r(8, 25, 12, 1, 'rgba(255,255,255,0.6)'); w.r(9 + (f % 2), 26, 2, 2, farbe2);   // Wäscheleine
  },
};

/** Zeichenfläche (48x40) mit dem Distrikt für Typ, Stufe, Zeitalter, Animationsbild. */
export function distriktBild(typ, stufe, zeitalter, bild = 0, o = {}) {
  const band = zeitalterBand(zeitalter | 0), st = Math.max(0, Math.min(3, stufe | 0)), f = ((bild % 4) + 4) % 4;
  const schluessel = `${typ}|${st}|${band}|${o.animation === false ? 0 : f}|${o.volkFarbe || ''}`;
  let c = cache.get(schluessel); if (c) return c;
  const dd = DISTRIKT_NACH_ID[typ]; if (!dd || !ZEICHNER[typ]) return null;
  c = document.createElement('canvas'); c.width = DISTRIKT_B; c.height = DISTRIKT_H;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  grundflaeche(g, dd.farbe, dd.farbe2, band);
  ZEICHNER[typ](werkzeug(g), st, band, o.animation === false ? 0 : f, dd.farbe, dd.farbe2);
  // Kleine Volksfarben-Fahne an der Ecke, damit man erkennt, wem der Distrikt gehört
  if (o.volkFarbe) { g.fillStyle = '#3a2a1a'; g.fillRect(41, 20, 1, 7); g.fillStyle = o.volkFarbe; g.fillRect(42, 20 + (o.animation === false ? 0 : f % 2), 4, 3); }
  cache.set(schluessel, c);
  return c;
}

const feuer = [];
/** Flammen für geplünderte Distrikte (vier Bilder). */
export function feuerBild(f) {
  f = ((f % 4) + 4) % 4;
  if (feuer[f]) return feuer[f];
  const c = document.createElement('canvas'); c.width = DISTRIKT_B; c.height = DISTRIKT_H;
  const g = c.getContext('2d');
  const flamme = (x, y, h, k) => { g.fillStyle = '#e04a2a'; g.fillRect(x, y - h, 3, h); g.fillStyle = '#ff9a3a'; g.fillRect(x + 1, y - h + 1 + (k % 2), 2, h - 1); g.fillStyle = '#ffe070'; g.fillRect(x + 1, y - Math.floor(h / 2), 1, Math.floor(h / 2)); };
  flamme(12, 26, 6 + (f % 2) * 2, f); flamme(22, 22, 9 - (f % 2) * 2, f + 1); flamme(32, 27, 6 + ((f + 1) % 2) * 2, f + 2); flamme(18, 30, 4, f + 1); flamme(28, 32, 5, f);
  g.fillStyle = 'rgba(30,30,30,0.5)'; for (let i = 0; i < 4; i++) g.fillRect(14 + i * 6 + ((f + i) % 2), 10 - i % 2 * 2 - (f % 3), 3, 2);
  feuer[f] = c;
  return c;
}

/** Kleines Symbol (Canvas) für Listen und Fenster. */
export function distriktIkon(typ, px = 44, stufe = 1, zeitalter = 1) {
  const bild = distriktBild(typ, stufe, zeitalter, 0, { animation: false });
  const c = document.createElement('canvas'); c.width = DISTRIKT_B; c.height = DISTRIKT_H;
  c.style.width = px + 'px'; c.style.height = Math.round(px * DISTRIKT_H / DISTRIKT_B) + 'px'; c.style.imageRendering = 'pixelated';
  if (bild) c.getContext('2d').drawImage(bild, 0, 0);
  return c;
}
