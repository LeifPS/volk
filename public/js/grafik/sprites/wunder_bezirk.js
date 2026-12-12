// Weltwunder im Stil der Städte und Distrikte: 64x56, Feldmitte bei (32, 45), Bodenellipse als Fundament,
// Gebäude aus Quadern mit Seitenfläche nach rechts hinten, Umriss je Teil, Fahne in Spielerfarbe.
// Ein Wunder ist größer und prächtiger als ein Distrikt, steht aber wie dieser auf seinem Feld.
import { definiere } from '../sprites.js';
import { PAL, hell, dunkel, mische } from '../pixel.js';
import { BEZIRK } from './distrikte.js';

const { teil, quader, giebeldach, satteldach, flachdach, kuppel, fenster, tuer, fahne, zypresse, baum, busch, toene, zylinder, kegel, bodenWasser, schiff, s2, STEIN, WASSER, GLAS, STAHL } = BEZIRK;
const BX = 32, BY = 45.5;

/** Platz des Wunders: Bodenellipse mit goldenen Randmarken. b = [Rand, Fläche, dunkel]. */
function platz(p, b, rx = 18, ry = 7) {
  p.ellipse(BX, BY + 0.5, rx + 1, ry + 1, b[2]);
  p.ellipse(BX, BY, rx, ry, b[0]);
  p.ellipse(BX - 1, BY - 0.5, rx - 3, ry - 2, b[1]);
  for (let i = 0; i < 24; i++) p.px(BX + Math.round(Math.sin(i * 2.3) * rx * 0.8), BY + Math.round(Math.cos(i * 1.7) * ry * 0.65), b[2]);
  for (let x = BX - rx + 2; x <= BX + rx - 2; x += 3) {
    const y = Math.round(BY + ry * Math.sqrt(Math.max(0, 1 - ((x - BX) / rx) ** 2))) + 1;
    p.px(x, y, PAL.gold).px(x + 1, y, PAL.goldD);
  }
}
/** Palme (x/y = Fuß). */
function palme(p, x, y, h = 7) {
  for (let j = 0; j < h; j++) p.px(x + (j > h / 2 ? 1 : 0), y - j, j % 2 ? '#8a6a3a' : '#a8844a');
  const tx = x + 1, ty = y - h;
  for (const [dx, dy] of [[-3, 1], [3, 1], [-2, -1], [2, -1], [-4, 2], [4, 2]]) p.linie(tx, ty, tx + dx, ty + dy, dx < 0 ? '#5aa84f' : '#3d7f38');
  p.px(tx, ty, '#2c5a28');
}

// ---------- Pyramiden ----------
const SAND = ['#f2dca4', '#e2c584', '#c8a868', '#a08450'];
function pyramide(q, x0, x1, yb, hoehe, tiefe) {
  const sx = (x0 + x1) / 2, sy = yb - hoehe;
  q.poly([[x0, yb], [x1, yb], [sx, sy]], SAND[1]);
  q.poly([[x1, yb], [x1 + tiefe, yb - Math.ceil(tiefe / 2)], [sx, sy]], SAND[2]);
  for (let y = Math.round(sy) + 2; y < yb; y += 2) { // Steinlagen
    const t = (y - sy) / hoehe;
    q.linie(sx - (sx - x0) * t + 1, y, sx + (x1 - sx) * t - 1, y, SAND[0]);
    q.linie(sx + (x1 - sx) * t + 1, y, sx + (x1 - sx) * t + tiefe * t - 1, y - Math.ceil(tiefe / 2) * t, SAND[3]);
  }
  q.linie(x0, yb, sx, sy, SAND[0]);
  q.linie(sx, sy, x1, yb, SAND[3]);
  q.poly([[sx - 1.5, sy + 3], [sx, sy], [sx + 1.5, sy + 3]], PAL.gold); // goldene Spitze
}
definiere('wunder', 'pyramiden', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, ['#d8bc80', '#e8d098', '#b89a5c']);
    teil(p, (q) => pyramide(q, 9, 21, 41, 9, 3));       // kleine hinten links
    teil(p, (q) => pyramide(q, 17, 41, 46, 19, 6));     // große
    teil(p, (q) => pyramide(q, 40, 50, 50, 8, 3));      // kleine vorne rechts
    // Sphinx vorne links
    teil(p, (q) => {
      q.rect(11, 47, 9, 3, SAND[1]); q.rect(11, 47, 9, 1, SAND[0]); q.rect(18, 44, 3, 4, SAND[1]); q.px(18, 44, SAND[0]);
      q.rect(17, 44, 1, 3, '#4a6aa0'); q.px(20, 45, PAL.schwarz); q.rect(19, 50, 3, 1, SAND[2]); q.rect(12, 50, 2, 1, SAND[2]);
    });
    // Obelisk und Palmen
    teil(p, (q) => { q.poly([[46, 42], [48, 42], [47, 31]], STEIN[0]); q.linie(47, 31, 48, 42, STEIN[2]); q.px(47, 30, PAL.gold); });
    teil(p, (q) => { palme(q, 7, 46, 7); palme(q, 53, 45, 8); palme(q, 24, 52, 5); });
    teil(p, (q) => fahne(q, 38, 52, 10, 4));
  },
});

// ---------- Große Bibliothek ----------
definiere('wunder', 'grosse_bibliothek', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, ['#c8bc9c', '#d8ceb2', '#a49676']);
    const MARMOR = '#f4ecdc', MS = '#c4b8a0', DACH = toene('#b5523b');
    // Seitenflügel hinten rechts mit Sternwarte
    teil(p, (q) => {
      quader(q, 38, 41, 11, 7, 4, MARMOR, MS);
      fenster(q, 38, 41, 11, 7, 4, '#5a4a3a', '#4a3a2a', { dx: 3, oben: 1 });
      q.rect(38, 34, 11, 1, '#e8dcc0');
      kuppel(q, 45, 33, 4, 4, toene('#6a8ab0'));
      q.px(45, 28, PAL.gold);
    });
    // Treppe
    teil(p, (q) => { for (let i = 0; i < 3; i++) { q.rect(13 + i, 50 - i, 28 - 2 * i, 1, i % 2 ? '#d8d0bc' : '#ece4d2'); q.rect(41 - i, 50 - i - 1, 3, 1, MS); } });
    // Haupthalle: Säulenfront, Giebel mit Ziegeldach
    teil(p, (q) => {
      const x = 15, y = 47, w = 24, h = 11, d = 6;
      quader(q, x, y, w, h, d, '#7a6e5c', MS);
      for (let k = x; k < x + w; k += 3) { q.rect(k, y - h + 1, 2, h, MARMOR); q.px(k + 1, y - h + 1, '#ddd2bc'); q.rect(k, y, 2, 1, '#ddd2bc'); }
      for (let r = 0; r < 3; r++) for (let k = x + 2; k < x + w - 1; k += 3) q.rect(k, y - h + 3 + r * 3, 1, 2, ['#efe2be', '#e2d0a0', '#c8a878'][(k + r) % 3]); // Schriftrollen zwischen den Säulen
      q.rect(x - 1, y - h - 1, w + 2, 2, '#ece4d2'); q.rect(x - 1, y - h - 1, w + 2, 1, '#fffaf0');
      for (let k = x + 1; k < x + w; k += 4) q.px(k, y - h, '#4f8fe6'); // blauer Fries
      giebeldach(q, x - 1, y - 1, w + 2, h + 1, d, DACH, MARMOR, MS, 7);
      q.px(x + 12, y - h - 7, PAL.gold); q.px(x - 1, y - h - 2, PAL.gold); q.px(x + w, y - h - 2, PAL.gold);
    });
    // Statue vorne
    teil(p, (q) => { q.rect(26, 51, 3, 2, STEIN[1]); q.rect(27, 47, 1, 4, '#f4f1ea'); q.px(27, 46, PAL.haut); q.px(28, 48, '#efe2be'); });
    teil(p, (q) => { zypresse(q, 12, 46, 9); zypresse(q, 44, 50, 7); baum(q, 50, 46, 2); busch(q, 17, 52); });
    teil(p, (q) => fahne(q, 20, 52, 10, 4));
  },
});

// ---------- gemeinsame Hilfen ----------
const GRAS = ['#6aa84f', '#7cbc5c', '#4d8a3c'];
const SANDB = ['#d8bc80', '#e8d098', '#b89a5c'];
const PFLASTER = ['#c8bc9c', '#d8ceb2', '#a49676'];
const MARMOR = ['#ffffff', '#f4ecdc', '#c4b8a0', '#9a8e78'];
/** Wasserstreifen vorne am Platz (für Küstenwunder): Fläche unterhalb der Linie y0 innerhalb der Bodenellipse. */
function wasserVorne(p, y0, rx = 18, ry = 7) {
  for (let y = y0; y <= BY + ry + 1; y++) for (let x = BX - rx - 1; x <= BX + rx + 1; x++) {
    const dx = (x - BX) / (rx + 1), dy = (y - BY) / (ry + 1);
    if (dx * dx + dy * dy > 1) continue;
    p.px(x, y, (x + y * 3) % 9 === 0 ? WASSER[0] : y === y0 ? WASSER[0] : WASSER[1 + ((y - y0) > 3 ? 1 : 0)]);
  }
}
/** Zwiebelkuppel (Basis yb, halbe Breite r, Höhe h) mit goldener Spitze. */
function zwiebel(q, cx, yb, r, h, F) {
  for (let j = 0; j <= h; j++) {
    const t = j / h, wv = t < 0.55 ? r * Math.sin((0.35 + t / 0.55 * 0.65) * Math.PI / 2 + 0.25) : r * (1 - (t - 0.55) / 0.45) ** 1.4;
    for (let x = Math.round(cx - wv); x <= Math.round(cx + wv); x++) { const u = (x - cx) / (wv + 0.5); q.px(x, yb - j, u < -0.3 ? F[0] : u > 0.45 ? F[2] : F[1]); }
  }
  q.rect(Math.round(cx), yb - h - 2, 1, 2, PAL.gold);
}
/** Schlankes Minarett (x = linke Kante, yb = Fuß). */
function minarett(q, x, yb, h, F = MARMOR, spitze = '#7a8a9a') {
  zylinder(q, x, yb, 3, h, F, false);
  q.rect(x - 1, yb - Math.round(h * 0.6), 5, 1, F[2]);
  q.poly([[x - 0.5, yb - h + 1], [x + 1, yb - h - 4], [x + 2.5, yb - h + 1]], spitze);
}
/** Geschwungenes asiatisches Dach (Traufe y, x0..x1, Höhe h). */
function schwungdach(q, x0, x1, y, h, c, cd) {
  for (let j = 0; j < h; j++) { const ein = Math.round(j * 1.4); q.rect(x0 + ein, y - j, x1 - x0 - 2 * ein + 1, 1, j === 0 ? cd : j % 2 ? c : hell(c, 0.15)); }
  q.px(x0 - 1, y - 1, c); q.px(x1 + 1, y - 1, c);
}

// ---------- Antike ----------
definiere('wunder', 'stonehenge', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, GRAS);
    p.ellipse(32, 45, 13, 4.5, '#5a9a45'); p.ellipse(32, 45, 10, 3, '#8ac46a');
    const sarsen = (q, x, yb, h) => { q.rect(x, yb - h + 1, 3, h, STEIN[1]); q.px(x, yb - h + 1, STEIN[0]); q.rect(x + 2, yb - h + 1, 1, h, STEIN[2]); q.px(x + 1, yb - 2, STEIN[2]); };
    teil(p, (q) => { for (const x of [17, 22, 27, 32, 37, 42]) sarsen(q, x, 41 + (x === 17 || x === 42 ? 1 : 0), 6); q.rect(16, 35, 30, 2, STEIN[1]); q.rect(16, 35, 30, 1, STEIN[0]); });
    teil(p, (q) => { q.rect(29, 45, 6, 2, STEIN[2]); q.rect(29, 45, 6, 1, STEIN[1]); });
    const trilith = (q, x, yb, h) => { sarsen(q, x, yb, h); sarsen(q, x + 5, yb, h); q.rect(x - 1, yb - h - 1, 10, 2, STEIN[1]); q.rect(x - 1, yb - h - 1, 10, 1, STEIN[0]); q.rect(x + 8, yb - h - 1, 1, 2, STEIN[2]); };
    teil(p, (q) => { trilith(q, 12, 49, 9); trilith(q, 27, 51, 11); trilith(q, 42, 49, 9); });
    teil(p, (q) => { q.rect(23, 50, 2, 2, '#8a5a2b'); q.px(23, 48, '#ff8a2a').px(24, 49, '#ffd23a').px(23, 49, '#ffb84a'); });
    teil(p, (q) => fahne(q, 49, 51, 10, 4));
  },
});

definiere('wunder', 'haengende_gaerten', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, SANDB);
    const LEHM = '#c99a5a', LEHMS = '#9c7040';
    const terr = (q, x, y, w, h, d) => {
      quader(q, x, y, w, h, d, LEHM, LEHMS);
      for (let k = x + 2; k < x + w - 1; k += 3) q.rect(k, y - h + 3, 1, h - 3, '#7a5230');
      flachdach(q, x, y, w, h, d, GRAS[0], GRAS[1]);
      for (let k = x; k < x + w; k += 2) { const l = 1 + ((k * 7) % 3); q.rect(k, y - h + 1, 1, l, GRAS[2]); if (l > 2) q.px(k, y - h + l, '#e86a8a'); }
    };
    teil(p, (q) => terr(q, 13, 50, 30, 7, 7));
    teil(p, (q) => terr(q, 17, 42, 22, 6, 6));
    teil(p, (q) => terr(q, 21, 35, 14, 6, 5));
    teil(p, (q) => { palme(q, 24, 27, 6); palme(q, 32, 26, 7); for (const x of [19, 37]) busch(q, x, 34); });
    teil(p, (q) => { for (let y = 29; y < 50; y++) q.px(40 + (y > 36 ? 2 : 0) + (y > 43 ? 2 : 0), y, y % 3 ? WASSER[0] : '#ffffff'); q.ellipse(45, 51, 3, 1, WASSER[1]); });
    teil(p, (q) => { palme(q, 8, 47, 7); palme(q, 54, 46, 8); });
    teil(p, (q) => fahne(q, 49, 52, 10, 4));
  },
});

// ---------- Klassik ----------
definiere('wunder', 'koloss', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    bodenWasser(p, 1);
    const B = ['#e8b868', '#c8913e', '#8a5a22', '#6a4418'];
    // Molen links und rechts
    teil(p, (q) => { quader(q, 13, 46, 9, 4, 3, STEIN[1], STEIN[2]); flachdach(q, 13, 46, 9, 4, 3, STEIN[0], '#e8e2d6'); quader(q, 40, 45, 9, 4, 3, STEIN[1], STEIN[2]); flachdach(q, 40, 45, 9, 4, 3, STEIN[0], '#e8e2d6'); });
    teil(p, (q) => {
      // Beine gespreizt auf den Molen
      q.poly([[16, 41], [19, 41], [30, 27], [27, 26]], B[1]); q.linie(16, 41, 27, 26, B[0]);
      q.poly([[44, 40], [47, 40], [37, 26], [34, 27]], B[2]);
      q.rect(15, 40, 5, 2, B[2]); q.rect(43, 39, 5, 2, B[3]);
      // Lendentuch und Rumpf
      q.poly([[26, 25], [37, 25], [38, 30], [25, 30]], '#e8dcc0'); q.linie(26, 25, 25, 30, '#fff6e0');
      q.poly([[26, 25], [37, 25], [38, 14], [25, 14]], B[1]); q.rect(25, 14, 3, 11, B[0]); q.rect(35, 14, 3, 11, B[2]);
      q.linie(31, 16, 31, 23, B[2]); q.px(28, 18, B[2]).px(34, 18, B[2]);
      // Arme: links hängend, rechts mit Fackel
      q.poly([[24, 15], [26, 15], [23, 27], [21, 26]], B[1]); q.linie(24, 15, 21, 26, B[0]);
      q.poly([[37, 15], [39, 14], [43, 8], [41, 7]], B[2]); q.rect(42, 4, 2, 3, B[3]); q.px(42, 2, '#ff8a2a').px(43, 2, '#ffd23a').px(42, 3, '#ffb84a').px(43, 3, '#ff8a2a');
      // Kopf mit Strahlenkrone
      q.rect(30, 11, 3, 3, B[1]); q.kreis(31, 8, 2.5, B[1]); q.px(30, 7, B[0]).px(32, 8, B[3]);
      for (const [dx, dy] of [[-3, -2], [-2, -4], [0, -4], [2, -4], [3, -2]]) q.px(31 + dx, 8 + dy, PAL.gold);
    });
    teil(p, (q) => schiff(q, 25, 51, 1));
    teil(p, (q) => fahne(q, 46, 41, 9, 4));
  },
});

definiere('wunder', 'leuchtturm_alexandria', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, SANDB);
    wasserVorne(p, 48);
    teil(p, (q) => { quader(q, 16, 47, 24, 3, 5, MARMOR[2], MARMOR[3]); flachdach(q, 16, 47, 24, 3, 5, MARMOR[1], MARMOR[0]); });
    teil(p, (q) => {
      quader(q, 21, 43, 12, 15, 5, MARMOR[1], MARMOR[2]);
      for (let y = 32; y < 42; y += 3) q.rect(26, y, 2, 1, '#4a3a2a');
      flachdach(q, 21, 43, 12, 15, 5, MARMOR[0], '#fffaf0');
      quader(q, 23, 27, 8, 9, 4, MARMOR[1], MARMOR[2]); q.rect(26, 21, 2, 1, '#4a3a2a');
      flachdach(q, 23, 27, 8, 9, 4, MARMOR[0], '#fffaf0');
      zylinder(q, 25, 17, 5, 5, MARMOR, true);
      q.rect(25, 11, 5, 1, PAL.gold);
      q.kreis(27, 9, 2, '#ff8a2a'); q.px(27, 9, '#ffe066').px(26, 8, '#ffd23a');
      q.px(27, 5, PAL.gold); q.rect(27, 6, 1, 1, PAL.goldD);
    });
    teil(p, (q) => schiff(q, 38, 52, 1));
    teil(p, (q) => { palme(q, 10, 46, 7); palme(q, 50, 44, 7); });
    teil(p, (q) => fahne(q, 18, 47, 10, 4));
  },
});

// ---------- Mittelalter ----------
definiere('wunder', 'grosse_mauer', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, GRAS);
    p.ellipse(18, 44, 10, 5, '#5a9a45'); p.ellipse(44, 42, 12, 5, '#5a9a45');
    const W = STEIN[1], WS = STEIN[2];
    // Mauerzug von vorne links nach hinten rechts, mit Zinnen
    const seg = (q, x, y) => { quader(q, x, y, 6, 5, 2, W, WS); flachdach(q, x, y, 6, 5, 2, STEIN[0], STEIN[0]); q.px(x, y - 5, W).px(x + 2, y - 5, W).px(x + 4, y - 5, W); q.px(x, y - 6, STEIN[0]).px(x + 2, y - 6, STEIN[0]).px(x + 4, y - 6, STEIN[0]); };
    teil(p, (q) => { for (let k = 6; k >= 0; k--) seg(q, 13 + k * 5, 51 - k * 2); });
    const turm = (q, x, y) => { quader(q, x, y, 8, 12, 3, W, WS); q.rect(x + 3, y - 8, 2, 3, '#3a3040'); flachdach(q, x, y, 8, 12, 3, STEIN[0], '#e8e2d6'); for (let k = 0; k < 8; k += 2) { q.rect(x + k, y - 13, 1, 2, W); q.px(x + k, y - 13, STEIN[0]); } q.rect(x + 8, y - 14, 1, 2, WS); q.rect(x + 10, y - 15, 1, 2, WS); };
    teil(p, (q) => turm(q, 40, 42));
    teil(p, (q) => turm(q, 16, 50));
    teil(p, (q) => { baum(q, 10, 43, 2); baum(q, 52, 50, 2); busch(q, 30, 52); busch(q, 46, 38); });
    teil(p, (q) => fahne(q, 43, 30, 7, 4));
  },
});

definiere('wunder', 'hagia_sophia', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, PFLASTER);
    const W = '#e8b4a0', WS = '#b88470', K = toene('#9aa8b4');
    teil(p, (q) => minarett(q, 12, 46, 22));
    teil(p, (q) => minarett(q, 48, 44, 22));
    teil(p, (q) => {
      quader(q, 17, 48, 28, 10, 6, W, WS);
      for (let x = 19; x < 44; x += 3) { q.rect(x, 42, 1, 4, '#3a3040'); q.px(x, 41, hell(W, 0.2)); }
      flachdach(q, 17, 48, 28, 10, 6, WS, hell(W, 0.15));
      kuppel(q, 22, 37, 5, 3.5, K); kuppel(q, 42, 36, 5, 3.5, K);
      quader(q, 24, 37, 16, 5, 4, W, WS); for (let x = 25; x < 39; x += 2) q.px(x, 34, '#3a3040');
      kuppel(q, 33, 31, 9, 8, K);
      q.rect(33, 21, 1, 2, PAL.gold); q.px(33, 20, PAL.gold);
    });
    teil(p, (q) => { zypresse(q, 15, 52, 6); zypresse(q, 50, 51, 6); });
    teil(p, (q) => fahne(q, 26, 53, 9, 4));
  },
});

definiere('wunder', 'angkor_wat', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, GRAS);
    wasserVorne(p, 49);
    const S = ['#e0d0b0', '#c8b898', '#9a8a6a', '#6a5a3a'];
    teil(p, (q) => { quader(q, 13, 48, 32, 3, 6, S[1], S[2]); flachdach(q, 13, 48, 32, 3, 6, S[0], S[0]); quader(q, 17, 44, 24, 3, 5, S[1], S[2]); flachdach(q, 17, 44, 24, 3, 5, S[0], S[0]); for (let x = 15; x < 44; x += 3) q.px(x, 47, S[3]); });
    const lotus = (q, cx, yb, h, r) => {
      for (let j = 0; j < h; j++) { const t = j / h, hw = Math.max(0.5, r * (1 - t * t * 0.9)); for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) q.px(x, yb - j, j % 3 === 0 ? S[2] : x < cx - hw / 3 ? S[0] : x > cx + hw / 3 ? S[2] : S[1]); }
      q.px(cx, yb - h, S[0]);
    };
    teil(p, (q) => { lotus(q, 20, 39, 10, 3); lotus(q, 46, 37, 10, 3); });
    teil(p, (q) => { lotus(q, 25, 40, 13, 3.5); lotus(q, 41, 39, 13, 3.5); });
    teil(p, (q) => lotus(q, 33, 39, 22, 5));
    teil(p, (q) => { palme(q, 8, 46, 7); palme(q, 55, 45, 8); });
    teil(p, (q) => fahne(q, 15, 46, 9, 4));
  },
});

// ---------- Renaissance ----------
definiere('wunder', 'taj_mahal', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, ['#d8d0c0', '#e8e2d6', '#b8b0a0']);
    // Wasserbecken vorne mit Zypressen
    p.rect(28, 47, 8, 6, WASSER[1]); p.rect(28, 47, 8, 1, WASSER[0]);
    teil(p, (q) => { quader(q, 13, 46, 36, 3, 4, MARMOR[2], MARMOR[3]); flachdach(q, 13, 46, 36, 3, 4, MARMOR[1], MARMOR[0]); });
    teil(p, (q) => { minarett(q, 13, 43, 18, MARMOR, PAL.gold); minarett(q, 48, 41, 18, MARMOR, PAL.gold); });
    teil(p, (q) => {
      quader(q, 20, 43, 22, 12, 5, MARMOR[1], MARMOR[2]);
      q.rect(27, 33, 8, 10, MARMOR[2]); q.rect(28, 35, 6, 8, '#3a3a4a'); q.px(28, 35, MARMOR[1]).px(33, 35, MARMOR[1]);
      for (const x of [22, 37]) { q.rect(x, 35, 3, 3, '#3a3a4a'); q.rect(x, 39, 3, 3, '#3a3a4a'); }
      flachdach(q, 20, 43, 22, 12, 5, MARMOR[0], '#ffffff');
      zwiebel(q, 23, 30, 2, 4, MARMOR); zwiebel(q, 40, 29, 2, 4, MARMOR);
      zwiebel(q, 33, 29, 7, 14, MARMOR);
    });
    teil(p, (q) => { zypresse(q, 26, 53, 6); zypresse(q, 38, 53, 6); });
    teil(p, (q) => fahne(q, 46, 52, 9, 4));
  },
});

definiere('wunder', 'petersdom', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, ['#d8d0c0', '#e8e2d6', '#b8b0a0']);
    const W = '#efe6d0', WS = '#c8bca0';
    // Kolonnaden-Bögen links und rechts vorne
    teil(p, (q) => { for (let i = 0; i < 6; i++) { q.rect(10 + i * 2, 49 - i, 2, 4, MARMOR[1]); q.px(11 + i * 2, 49 - i, MARMOR[2]); q.rect(52 - i * 2, 49 - i, 2, 4, MARMOR[1]); q.px(53 - i * 2, 49 - i, MARMOR[2]); } });
    teil(p, (q) => {
      quader(q, 18, 46, 26, 12, 6, W, WS);
      for (let k = 19; k < 43; k += 3) { q.rect(k, 37, 2, 9, MARMOR[0]); q.px(k + 1, 37, MARMOR[2]); }
      q.rect(29, 41, 4, 5, '#3a3040');
      q.rect(17, 34, 28, 2, MARMOR[1]); q.rect(17, 34, 28, 1, '#fffaf0');
      flachdach(q, 18, 46 - 0, 26, 12, 6, WS, MARMOR[0]);
      for (const x of [19, 25, 31, 37, 43]) q.rect(x, 32, 1, 2, MARMOR[1]);
      quader(q, 25, 33, 12, 4, 4, W, WS); for (let x = 26; x < 36; x += 2) q.px(x, 31, '#3a3040');
      kuppel(q, 32, 28, 8, 9, toene('#8aa4b8'));
      for (const dx of [-5, -2, 2, 5]) q.linie(32 + dx * 0.3, 20, 32 + dx, 27, dunkel('#8aa4b8', 0.15));
      q.rect(31, 16, 3, 4, W); q.px(32, 15, PAL.gold); q.rect(32, 13, 1, 2, PAL.gold);
    });
    teil(p, (q) => { q.poly([[31, 52], [33, 52], [32, 44]], MARMOR[1]); q.linie(32, 44, 33, 52, MARMOR[2]); });
    teil(p, (q) => fahne(q, 47, 47, 9, 4));
  },
});

definiere('wunder', 'verbotene_stadt', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, ['#c8b898', '#d8caa8', '#a89878']);
    const ROT = '#b83a2a', ROTS = '#8a2018', GELB = '#f4cc4a', GELBD = '#c89a1a';
    // Umfassungsmauer vorne
    teil(p, (q) => { quader(q, 12, 51, 38, 3, 4, ROT, ROTS); flachdach(q, 12, 51, 38, 3, 4, GELB, GELBD); q.rect(28, 49, 5, 3, '#5a1a14'); });
    // Terrasse
    teil(p, (q) => { quader(q, 15, 46, 32, 3, 6, MARMOR[1], MARMOR[2]); flachdach(q, 15, 46, 32, 3, 6, MARMOR[0], MARMOR[0]); });
    // Halle mit Doppeldach
    teil(p, (q) => {
      quader(q, 19, 43, 24, 8, 5, ROT, ROTS);
      for (let x = 20; x < 42; x += 3) q.rect(x, 36, 1, 8, ROTS);
      q.rect(19, 36, 24, 1, '#2a6a5a');
      schwungdach(q, 16, 47, 35, 5, GELB, GELBD);
      quader(q, 23, 30, 16, 3, 4, ROT, ROTS);
      schwungdach(q, 20, 43, 27, 5, GELB, GELBD);
      q.rect(30, 21, 3, 2, PAL.gold);
    });
    teil(p, (q) => { q.rect(14, 44, 2, 3, '#7a7a7a'); q.kreis(15, 43, 1.5, '#9a9a9a'); q.rect(47, 42, 2, 3, '#7a7a7a'); q.kreis(48, 41, 1.5, '#9a9a9a'); });
    teil(p, (q) => fahne(q, 50, 49, 10, 4));
  },
});

// ---------- Industrie ----------
definiere('wunder', 'kristallpalast', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, GRAS);
    const G = ['#eef9ff', '#b6dcec', '#80b6ce', '#4f87a2'], E = '#e8eef2';
    const halle = (q, x, y, w, h, d, rb) => {
      quader(q, x, y, w, h, d, G[1], G[2]);
      for (let k = x; k < x + w; k += 2) q.rect(k, y - h + 1, 1, h, E);
      for (let j = y - h + 3; j < y; j += 3) q.rect(x, j, w, 1, E);
      // Tonnengewölbe aus Glas
      for (let k = 0; k <= rb; k++) { const yy = y - h - k, ein = Math.round(rb - Math.sqrt(rb * rb - k * k)); q.rect(x + ein, yy, w - ein * 2 + d - 1, 1, k % 2 ? G[0] : G[1]); }
    };
    teil(p, (q) => halle(q, 11, 47, 40, 7, 6, 3));
    teil(p, (q) => { halle(q, 25, 47, 12, 12, 6, 5); q.rect(30, 29, 1, 2, E); q.px(30, 28, '#c0392b'); });
    teil(p, (q) => { q.ellipse(32, 52, 3, 1, WASSER[1]); q.rect(31, 49, 2, 3, STEIN[1]); q.px(31, 48, WASSER[0]).px(32, 47, '#ffffff'); });
    teil(p, (q) => { baum(q, 9, 50, 2); baum(q, 55, 47, 2); baum(q, 20, 53, 1.5); busch(q, 43, 52); });
    teil(p, (q) => fahne(q, 48, 39, 8, 4, '#5a5e60'));
  },
});

definiere('wunder', 'eiffelturm', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, GRAS);
    p.ellipse(32, 47, 12, 3.5, '#d8ceb2');
    const c = '#8a6a4a', ch = '#b08a62', cd = '#5a4430';
    teil(p, (q) => {
      for (let y = 26; y <= 48; y++) {
        const t = (y - 26) / 22, sp = 2 + t * t * 13;
        q.px(Math.round(32 - sp), y, ch); q.px(Math.round(32 - sp + 1), y, c); q.px(Math.round(32 + sp), y, cd); q.px(Math.round(32 + sp - 1), y, c);
        if (y % 3 === 0) { q.linie(32 - sp + 1, y, 32 + sp - 1, y - 2, c); q.linie(32 - sp + 1, y - 2, 32 + sp - 1, y, cd); }
      }
      for (let x = -8; x <= 8; x++) q.px(32 + x, 46 - Math.round(Math.sqrt(Math.max(0, 64 - x * x)) / 2.5), c);
      q.rect(20, 41, 25, 2, cd); q.rect(20, 41, 25, 1, ch); q.rect(26, 33, 13, 2, cd); q.rect(26, 33, 13, 1, ch);
      for (let y = 6; y < 26; y++) { const sp = 1 + (y - 6) / 20 * 2; q.px(Math.round(32 - sp), y, ch); q.px(Math.round(32 + sp), y, cd); if (y % 2) q.px(32, y, c); }
      q.rect(30, 17, 5, 1, cd); q.rect(32, 2, 1, 4, cd); q.px(32, 1, '#ff4a4a');
    });
    teil(p, (q) => { baum(q, 12, 49, 2); baum(q, 52, 48, 2); baum(q, 18, 53, 1.5); baum(q, 46, 53, 1.5); });
    teil(p, (q) => fahne(q, 42, 52, 8, 4, '#5a5e60'));
  },
});

definiere('wunder', 'big_ben', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, PFLASTER);
    wasserVorne(p, 49);
    const W = '#d8c08a', WS = '#a8905a';
    teil(p, (q) => {
      quader(q, 10, 48, 34, 7, 5, W, WS);
      for (let x = 11; x < 43; x += 2) q.rect(x, 43, 1, 4, '#5a4a3a');
      flachdach(q, 10, 48, 34, 7, 5, toene('#5a6a7a')[1], toene('#5a6a7a')[0]);
      for (let x = 11; x < 44; x += 4) q.poly([[x, 41], [x + 1, 38], [x + 2, 41]], W);
    });
    teil(p, (q) => {
      quader(q, 42, 48, 8, 26, 3, W, WS);
      for (let y = 28; y < 46; y += 4) q.rect(44, y, 3, 2, '#5a4a3a');
      q.rect(42, 19, 8, 6, hell(W, 0.1));
      q.kreis(46, 22, 2.5, PAL.gold); q.kreis(46, 22, 1.8, '#f4f1ea'); q.px(46, 21, PAL.schwarz).px(47, 22, PAL.schwarz);
      q.poly([[41, 19], [47, 6], [53, 17]], '#4a5a6a'); q.linie(41, 19, 47, 6, '#6a7a8a'); q.px(47, 5, PAL.gold);
    });
    teil(p, (q) => { q.rect(8, 50, 20, 1, STEIN[2]); for (let x = 10; x < 28; x += 4) q.rect(x, 51, 1, 2, STEIN[2]); });
    teil(p, (q) => fahne(q, 14, 41, 8, 4, '#5a5e60'));
  },
});

// ---------- Moderne ----------
definiere('wunder', 'freiheitsstatue', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    bodenWasser(p, 5);
    const K = ['#9ad4bc', '#6fb39a', '#3f7f6a', '#2a5a4a'];
    // sternförmige Insel mit Sockel
    teil(p, (q) => { q.poly([[18, 47], [32, 41], [46, 47], [32, 52]], '#c8c0a8'); q.poly([[22, 47], [32, 43], [42, 47], [32, 50]], '#a8a088'); });
    teil(p, (q) => { quader(q, 28, 46, 8, 8, 3, '#d8ccb0', '#a89a7c'); q.rect(28, 41, 8, 1, '#b8ac90'); quader(q, 29, 38, 6, 5, 3, '#d8ccb0', '#a89a7c'); });
    teil(p, (q) => {
      q.poly([[29, 33], [35, 33], [34, 18], [30, 18]], K[1]); q.rect(29, 18, 2, 15, K[0]); q.rect(33, 18, 2, 15, K[2]);
      q.linie(31, 22, 30, 32, K[2]);
      q.rect(28, 21, 2, 6, K[1]); q.px(27, 26, '#c8b07a'); // Tafel
      q.poly([[34, 19], [36, 18], [37, 9], [35, 9]], K[1]); q.rect(35, 6, 2, 3, K[2]);
      q.px(35, 4, '#ff8a2a').px(36, 4, PAL.gold).px(35, 5, PAL.gold).px(36, 5, '#ffb84a');
      q.kreis(32, 16, 2, K[1]); q.px(31, 15, K[0]);
      for (const [dx, dy] of [[-3, -1], [-2, -3], [0, -4], [2, -3], [3, -1]]) q.px(32 + dx, 15 + dy, K[0]);
    });
    teil(p, (q) => schiff(q, 41, 52, 5));
    teil(p, (q) => fahne(q, 20, 47, 8, 4, '#5a5e60'));
  },
});

definiere('wunder', 'panamakanal', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, GRAS);
    const B = ['#c4c8ca', '#a8acae', '#86898c', '#6a6e70'];
    // Kanal mit zwei Schleusenstufen, diagonal durch das Feld
    teil(p, (q) => {
      quader(q, 12, 52, 40, 4, 4, B[2], B[3]);
      q.rect(13, 47, 18, 4, WASSER[1]); q.rect(13, 47, 18, 1, WASSER[0]);
      q.rect(33, 45, 18, 6, WASSER[1]); q.rect(33, 45, 18, 1, WASSER[0]);
      q.rect(31, 44, 2, 8, B[1]); q.rect(31, 44, 2, 1, B[0]);
      for (let x = 12; x < 52; x += 4) q.px(x, 52, B[0]);
    });
    teil(p, (q) => { // Frachter mit Containern
      q.poly([[34, 47], [50, 47], [48, 50], [36, 50]], '#c0392b'); q.rect(34, 46, 16, 1, '#2a3a4a');
      for (let i = 0; i < 4; i++) q.rect(36 + i * 3, 43 - (i % 2), 3, 3, ['#e8a23a', '#3a7ac0', '#4ab04a', '#e8e8e8'][i]);
      q.rect(46, 40, 3, 6, '#f4f1ea'); q.rect(46, 41, 3, 1, PAL.glasD);
    });
    teil(p, (q) => { quader(q, 17, 43, 8, 6, 3, '#e8e2d6', '#b8b0a0'); fenster(q, 17, 43, 8, 6, 3, PAL.glasD, '#4a6a8a', { dx: 2, oben: 1 }); satteldach(q, 17, 43, 8, 6, 3, 3, toene('#b5523b'), '#86392a'); });
    teil(p, (q) => { q.rect(27, 41, 4, 3, '#e8c040'); q.rect(28, 40, 2, 1, '#e8c040'); q.px(27, 44, PAL.schwarz).px(30, 44, PAL.schwarz); });
    teil(p, (q) => { baum(q, 10, 44, 2); baum(q, 51, 40, 2.5); baum(q, 44, 38, 2); });
    teil(p, (q) => fahne(q, 54, 51, 8, 4, '#5a5e60'));
  },
});

definiere('wunder', 'empire_state_building', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, ['#8a8e92', '#9a9ea2', '#6a6e72']);
    const W = '#d8d0c0', WS = '#a8a090';
    const stufe = (q, x, y, w, h, d) => { quader(q, x, y, w, h, d, W, WS); for (let j = y - h + 2; j < y; j += 2) for (let i = x + 1; i < x + w - 1; i += 2) q.px(i, j, (i * 3 + j) % 7 ? '#4a5a6a' : '#f4e08a'); for (let j = y - h + 2; j < y; j += 2) for (let k = 1; k < d; k += 2) q.px(x + w + k, j - Math.floor((k + 1) / 2), '#3a4a5a'); flachdach(q, x, y, w, h, d, WS, hell(W, 0.15)); };
    teil(p, (q) => { stufe(q, 11, 49, 9, 9, 3); stufe(q, 45, 47, 8, 12, 3); });
    teil(p, (q) => { stufe(q, 22, 49, 18, 8, 5); stufe(q, 25, 41, 12, 18, 4); stufe(q, 27, 23, 8, 6, 3); stufe(q, 29, 17, 4, 4, 2); q.rect(30, 6, 2, 7, STAHL[1]); q.px(30, 5, '#ff4a4a'); });
    teil(p, (q) => { q.rect(20, 52, 4, 2, '#e8c040'); q.px(20, 54, PAL.schwarz).px(23, 54, PAL.schwarz); baum(q, 42, 53, 1.5); });
    teil(p, (q) => fahne(q, 39, 32, 6, 4, '#5a5e60'));
  },
});

// ---------- Atomzeit ----------
const BETONB = ['#a8acae', '#b8bcbe', '#86898c'];
definiere('wunder', 'internationale_raumstation', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, BETONB);
    // Raumstation am Himmel: Gitterträger mit Solarflügeln
    teil(p, (q) => {
      q.rect(14, 7, 36, 2, STAHL[1]); q.rect(14, 7, 36, 1, STAHL[0]);
      for (const x of [14, 22, 38, 46]) { q.rect(x, 2, 4, 12, '#2a4a8a'); for (let y = 3; y < 13; y += 2) q.rect(x, y, 4, 1, '#4a7ac0'); }
      q.rect(28, 5, 8, 6, '#e8eef2'); q.rect(28, 5, 8, 1, '#ffffff'); q.rect(30, 11, 4, 2, '#d8dce4');
    });
    // Startrampe mit Rakete
    teil(p, (q) => {
      q.rect(12, 22, 2, 25, '#c0392b'); for (let y = 24; y < 46; y += 3) q.linie(12, y, 14, y + 2, '#8a2a20');
      q.rect(16, 24, 5, 20, '#f4f1ea'); q.rect(16, 24, 1, 20, '#ffffff'); q.rect(20, 24, 1, 20, '#c8ccd0');
      q.poly([[16, 24], [18.5, 18], [21, 24]], '#f4f1ea'); q.rect(16, 30, 5, 1, '#2a3a4a'); q.rect(15, 41, 7, 3, '#5a6a73');
      q.rect(13, 46, 11, 2, BETONB[2]);
    });
    // Kontrollzentrum und Antenne
    teil(p, (q) => { quader(q, 30, 50, 14, 7, 4, '#e8eef2', '#b8c0c8'); fenster(q, 30, 50, 14, 7, 4, GLAS[1], GLAS[2], { dx: 2, oben: 1 }); flachdach(q, 30, 50, 14, 7, 4, '#c8ccd0', '#e8eef2'); });
    teil(p, (q) => { q.rect(48, 40, 2, 7, STAHL[1]); q.ellipse(49, 37, 5, 3, '#f4f4f4'); q.ellipse(49, 38, 4, 1.5, '#c8ccd0'); q.px(49, 33, '#ff4a4a'); });
    teil(p, (q) => fahne(q, 26, 52, 8, 4, '#5a5e60'));
  },
});

definiere('wunder', 'opernhaus_sydney', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, PFLASTER);
    wasserVorne(p, 49);
    // Podium
    teil(p, (q) => { quader(q, 12, 48, 38, 4, 5, '#c8a07a', '#9c7a58'); flachdach(q, 12, 48, 38, 4, 5, '#e0bc94', '#ecd0ac'); for (let i = 0; i < 4; i++) q.rect(14 + i * 2, 47 - i, 8, 1, '#b08a64'); });
    // Segeldächer
    const segel = (q, x, yb, b, h) => {
      for (let j = 0; j < h; j++) { const t = j / h, wd = Math.max(1, Math.round(b * (1 - t) ** 0.65)); for (let i = 0; i < wd; i++) q.px(x + i, yb - j, (i + j) % 5 === 0 ? '#dcdfe6' : i < 2 ? '#ffffff' : '#f2f0ec'); q.px(x + wd - 1, yb - j, '#b4bac6'); }
      q.rect(x, yb + 1, b, 1, '#9aa0ac');
    };
    teil(p, (q) => { segel(q, 15, 42, 10, 11); segel(q, 21, 42, 9, 8); });
    teil(p, (q) => { segel(q, 27, 42, 13, 18); segel(q, 35, 42, 10, 13); });
    teil(p, (q) => { segel(q, 42, 41, 8, 9); });
    teil(p, (q) => schiff(q, 46, 53, 4));
    teil(p, (q) => fahne(q, 13, 46, 8, 4, '#5a5e60'));
  },
});

definiere('wunder', 'cern', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, GRAS);
    // Beschleunigerring unter der Erde (leuchtend angedeutet)
    for (let a = 0; a < 72; a++) { const t = a / 72 * Math.PI * 2; if (a % 3) p.px(Math.round(32 + Math.cos(t) * 15), Math.round(46 + Math.sin(t) * 5), '#5ab4ff'); }
    // Holzkugel ("Globus")
    teil(p, (q) => {
      for (let y = 0; y <= 13; y++) { const hw = Math.sqrt(Math.max(0, 1 - ((13 - y) / 13.4) ** 2)) * 10; for (let x = Math.round(-hw); x <= Math.round(hw); x++) q.px(17 + x, 47 - (13 - y), (x + y) % 4 === 0 ? '#5a3a1a' : x < -4 ? '#b07a42' : x > 4 ? '#6a4a2a' : '#8a5a2b'); }
      q.rect(7, 47, 21, 1, '#6a4a2a');
    });
    // Laborgebäude
    teil(p, (q) => { quader(q, 33, 48, 16, 9, 5, '#e8eef2', '#b8c0c8'); fenster(q, 33, 48, 16, 9, 5, GLAS[1], GLAS[2], { dx: 2, oben: 2 }); flachdach(q, 33, 48, 16, 9, 5, '#c8ccd0', '#e8eef2'); });
    // Detektor-Querschnitt
    teil(p, (q) => {
      q.kreis(44, 30, 6, '#3a4458'); q.kreis(44, 30, 4.5, '#c0392b'); q.kreis(44, 30, 3, '#e8a23a'); q.kreis(44, 30, 1.5, '#5ab4ff');
      for (let k = 0; k < 8; k++) { const t = k * Math.PI / 4; q.linie(44 + Math.cos(t) * 2, 30 + Math.sin(t) * 2, 44 + Math.cos(t) * 5, 30 + Math.sin(t) * 5, '#8a96a4'); }
      q.rect(43, 36, 2, 3, '#3a4458');
    });
    teil(p, (q) => { baum(q, 52, 52, 2); baum(q, 10, 52, 1.5); });
    teil(p, (q) => fahne(q, 28, 53, 8, 4, '#5a5e60'));
  },
});

// ---------- KI-Zeitalter (erdacht) ----------
const KI = { glas: ['#2a3a5a', '#1e2a44', '#141c30'], licht: '#5ae4ff', lichtD: '#2a9ac0', weiss: ['#ffffff', '#e8eef5', '#b4c0cc'] };
definiere('wunder', 'weltgehirn', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, ['#9aa4b0', '#aab4c0', '#78828e']);
    // Kühltürme
    teil(p, (q) => { zylinder(q, 9, 47, 7, 9, KI.weiss, true); zylinder(q, 47, 46, 7, 10, KI.weiss, true); q.px(11, 36, '#e8eef5').px(13, 35, '#ffffff').px(49, 34, '#e8eef5'); });
    // Rechenzentrum: dunkler Glaswürfel mit leuchtendem Netzmuster
    teil(p, (q) => {
      quader(q, 18, 49, 26, 18, 6, KI.glas[0], KI.glas[2]);
      const kn = [[21, 34], [27, 38], [33, 33], [39, 37], [24, 44], [31, 43], [38, 45], [35, 40]];
      for (const [a, b] of [[0, 1], [1, 2], [2, 3], [1, 4], [4, 5], [5, 6], [5, 7], [7, 3], [2, 7]]) q.linie(kn[a][0], kn[a][1], kn[b][0], kn[b][1], KI.lichtD);
      for (const [x, y] of kn) { q.px(x, y, KI.licht); q.px(x + 1, y, '#ffffff'); }
      flachdach(q, 18, 49, 26, 18, 6, KI.glas[1], '#3a4a6a');
      // Antennen und Kuppel auf dem Dach
      kuppel(q, 31, 29, 4, 3, toene('#c8d4e0'));
      q.rect(38, 24, 1, 6, STAHL[1]); q.px(38, 23, KI.licht);
    });
    teil(p, (q) => { q.rect(12, 51, 40, 1, KI.lichtD); for (let x = 13; x < 52; x += 4) q.px(x, 51, KI.licht); });
    teil(p, (q) => fahne(q, 46, 52, 8, 4, '#5a5e60'));
  },
});

definiere('wunder', 'ozeanstadt', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    bodenWasser(p, 7);
    const plattform = (q, cx, cy, rx) => { q.ellipse(cx, cy + 1, rx, rx * 0.36, '#9aa8b4'); q.ellipse(cx, cy, rx, rx * 0.36, '#e8eef5'); q.ellipse(cx - 1, cy - 0.5, rx - 2, rx * 0.25, '#f6f9fc'); };
    teil(p, (q) => { plattform(q, 20, 46, 9); plattform(q, 44, 47, 9); plattform(q, 32, 41, 10); q.rect(27, 44, 4, 1, '#c8d4e0'); q.rect(36, 45, 4, 1, '#c8d4e0'); });
    teil(p, (q) => { for (let i = 0; i < 4; i++) q.rect(39 + i * 3, 46, 2, 2, '#4fb84a'); });
    teil(p, (q) => { quader(q, 28, 41, 8, 22, 3, KI.weiss[1], KI.weiss[2]); for (let y = 22; y < 40; y += 2) q.rect(29, y, 6, 1, '#5b8cff'); flachdach(q, 28, 41, 8, 22, 3, '#c8d4e0', '#ffffff'); q.kreis(32, 17, 2.5, '#4fb84a'); q.px(31, 16, '#7ad86a'); });
    teil(p, (q) => { quader(q, 16, 46, 6, 13, 3, KI.weiss[1], KI.weiss[2]); for (let y = 35; y < 45; y += 2) q.rect(17, y, 4, 1, '#5b8cff'); flachdach(q, 16, 46, 6, 13, 3, '#c8d4e0', '#ffffff'); });
    teil(p, (q) => { q.rect(53, 30, 1, 16, '#f4f2ee'); q.linie(53, 30, 49, 26, '#f4f2ee'); q.linie(53, 30, 58, 28, '#f4f2ee'); q.linie(53, 30, 53, 25, '#f4f2ee'); });
    teil(p, (q) => fahne(q, 44, 47, 8, 4, '#5a5e60'));
  },
});

definiere('wunder', 'solarfeld', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, SANDB);
    // Spiegelreihen im Halbkreis
    teil(p, (q) => {
      for (let r = 0; r < 4; r++) { const y = 41 + r * 3, x0 = 11 + (3 - r) * 2; for (let x = x0; x < 54 - (3 - r) * 2; x += 5) { if (x > 27 && x < 37 && r < 2) continue; q.poly([[x, y + 2], [x + 3, y], [x + 4, y], [x + 1, y + 2]], '#2a4a8a'); q.px(x + 3, y, '#9ac8ff'); } }
    });
    // Solarturm
    teil(p, (q) => {
      zylinder(q, 30, 44, 4, 22, ['#ffffff', '#e8eef2', '#b4bac6'], false);
      q.rect(28, 18, 8, 5, '#f2a33a'); q.rect(29, 19, 6, 3, '#ffd27a'); q.px(32, 20, '#ffffff');
      for (const [x, y] of [[20, 26], [44, 26], [17, 33], [47, 33]]) q.linie(32, 20, x, y, '#ffe896');
    });
    teil(p, (q) => { q.rect(9, 30, 1, 14, STAHL[1]); q.rect(7, 31, 5, 1, STAHL[1]); q.rect(54, 30, 1, 14, STAHL[1]); q.rect(52, 31, 5, 1, STAHL[1]); q.linie(9, 31, 28, 25, '#5a6a73'); q.linie(36, 25, 54, 31, '#5a6a73'); });
    teil(p, (q) => fahne(q, 46, 53, 8, 4, '#5a5e60'));
  },
});

// =====================================================================================================
// Fusions-, Weltraum- und Interstellares Zeitalter im Bezirks-Stil (Ausbau 2026-12). Jedes Bild eigenständig gezeichnet.
// =====================================================================================================
const FUS = { weiss: ['#ffffff', '#eceef2', '#c4c8d2', '#8e94a2'], glut: '#f2a33a', glutH: '#ffd27a', glutD: '#c46a1c', kern: '#fff6dc' };
const RAUM = { rumpf: ['#f3f4f7', '#d3d6de', '#9a9eac', '#666a7a'], vio: '#8e7cc3', vioH: '#c4b8ee', vioD: '#5d4e93', glow: '#e4dcff', dunkel: '#3a3450' };
const STERN = { kristall: ['#ffffff', '#dbe6f2', '#9fb4d0', '#6a7fa6'], eis: '#a6dcff', eisD: '#6aa6d8', vio: '#b48cf0', vioD: '#7a58c8', licht: '#f3ecff', glow: '#8ff0ff' };
const METALLB = ['#b8bec8', '#c8ced6', '#8a909a'];
const REGOLITH = ['#9a8f86', '#aca298', '#766c64'];
const KRISTALLB = ['#c4cde0', '#d6deec', '#98a4c0'];

/** Lichtpunkt mit Hof. */
function glimmen(q, x, y, c, hof) { q.px(x, y, c); if (hof) { q.px(x - 1, y, hof).px(x + 1, y, hof).px(x, y - 1, hof).px(x, y + 1, hof); } }

// ---------- Künstliche Sonne (Fusion): Tokamak-Ring mit schwebender Plasmakugel ----------
definiere('wunder', 'kuenstliche_sonne', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, METALLB);
    // hinterer Teil des Rings
    teil(p, (q) => { q.ellipse(32, 38, 17, 6, FUS.weiss[2]); q.ellipse(32, 38, 12, 3.5, null); });
    // Plasmakugel mit Strahlenkranz
    teil(p, (q) => {
      for (let a = 0; a < 16; a++) { const w = a / 16 * Math.PI * 2; q.linie(32, 22, 32 + Math.cos(w) * 11, 22 + Math.sin(w) * 9, a % 2 ? FUS.glutH : '#ffe9b0'); }
      q.kreis(32, 22, 7, FUS.glutD); q.kreis(32, 22, 6, FUS.glut); q.kreis(31, 21, 4, FUS.glutH); q.kreis(30, 20, 2, FUS.kern); q.px(29, 19, '#ffffff');
    }, null);
    // Plasmabogen von der Kugel in den Ring
    teil(p, (q) => { for (let y = 29; y <= 37; y++) { q.px(32 + Math.round(Math.sin(y * 0.9) * 1.5), y, y % 2 ? FUS.glutH : FUS.kern); } }, null);
    // vorderer Teil des Rings mit Magnetspulen
    teil(p, (q) => {
      for (let x = 15; x <= 49; x++) {
        const t = (x - 32) / 17; const y = Math.round(38 + 6 * Math.sqrt(Math.max(0, 1 - t * t)));
        q.rect(x, y - 2, 1, 4, x < 24 ? FUS.weiss[0] : x < 42 ? FUS.weiss[1] : FUS.weiss[2]);
        if (x % 4 === 0) q.rect(x, y - 3, 1, 6, FUS.glutD).px(x, y - 3, FUS.glut);
      }
    });
    // Stützpfeiler und Leitwarte
    teil(p, (q) => { quader(q, 7, 48, 7, 9, 3, FUS.weiss[1], FUS.weiss[2]); flachdach(q, 7, 48, 7, 9, 3, FUS.weiss[0], FUS.weiss[3]); q.rect(8, 42, 5, 1, FUS.glut); q.px(9, 44, '#3c404c').px(11, 44, '#3c404c'); });
    teil(p, (q) => { zylinder(q, 50, 50, 5, 7, FUS.weiss, true); q.rect(50, 46, 5, 1, FUS.glut); });
    teil(p, (q) => fahne(q, 53, 43, 8, 4, '#5a5e60'));
  },
});

// ---------- Kontinental-Hyperloop (Fusion): Bahnhofshalle mit Glasbogen, Röhrenbahn quer über das Feld ----------
definiere('wunder', 'kontinentalbahn', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, PFLASTER);
    // Röhre auf Stelzen von links nach rechts (leicht ansteigend)
    teil(p, (q) => {
      for (let x = 1; x <= 63; x++) { const y = Math.round(44 - x * 0.12); q.rect(x, y - 3, 1, 4, x % 6 === 0 ? FUS.weiss[2] : FUS.weiss[1]); q.px(x, y - 3, FUS.weiss[0]); q.px(x, y - 1, x % 3 ? '#9ad0e8' : '#ffffff'); }
      for (let x = 4; x < 62; x += 10) { const y = Math.round(44 - x * 0.12); q.rect(x, y + 1, 2, 7, FUS.weiss[3]); }
    });
    // Kapsel in der Röhre
    teil(p, (q) => { q.rect(44, 36, 9, 3, FUS.weiss[0]); q.rect(44, 38, 9, 1, FUS.glut); q.px(53, 37, FUS.glutH); q.rect(46, 36, 5, 1, '#5a8fb0'); }, null);
    // Bahnhofshalle mit Tonnendach aus Glas
    teil(p, (q) => {
      quader(q, 18, 47, 26, 9, 5, FUS.weiss[1], FUS.weiss[2]);
      for (let x = 18; x < 44; x++) { const t = (x - 31) / 13; const h = Math.round(8 * Math.sqrt(Math.max(0, 1 - t * t))); for (let k = 0; k < h; k++) q.px(x, 38 - k, k === h - 1 ? '#eef9ff' : (x % 3 === 0 ? FUS.weiss[2] : '#b6dcec')); }
      for (let i = 0; i < 5; i++) for (let k = 0; k < 6; k++) q.px(44 + i, 37 - k - Math.round(i / 2), i % 2 ? '#80b6ce' : '#b6dcec');
      q.rect(20, 43, 22, 1, FUS.glut); for (let x = 21; x < 42; x += 4) q.px(x, 43, FUS.glutH);
      tuer(q, 29, 47, '#3c404c', 3); tuer(q, 33, 47, '#3c404c', 3);
    });
    teil(p, (q) => fahne(q, 45, 30, 7, 4, '#5a5e60'));
  },
});

// ---------- Vertikale Farmstadt (Fusion): Terrassenturm mit grünen Etagen, Gewächshauskuppeln ----------
definiere('wunder', 'farmstadt', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, GRAS);
    // kleine Felder im Vordergrund
    teil(p, (q) => { for (let i = 0; i < 6; i++) { const x = 15 + i * 6; q.rect(x, 49, 5, 2, i % 2 ? '#7cc46a' : '#c8b04a'); q.rect(x, 50, 5, 1, i % 2 ? '#5aa84f' : '#a8903a'); } }, null);
    // Gewächshauskuppeln links und rechts
    teil(p, (q) => { kuppel(q, 13, 46, 6, 5, ['#eef9ff', '#b6dcec', '#80b6ce', '#4f87a2']); q.px(11, 43, '#5aa84f').px(14, 44, '#7cc46a').px(12, 45, '#3d7f38'); });
    teil(p, (q) => { kuppel(q, 51, 46, 5, 4, ['#eef9ff', '#b6dcec', '#80b6ce', '#4f87a2']); q.px(50, 44, '#7cc46a').px(52, 45, '#5aa84f'); });
    // Terrassenturm: fünf Etagen, jede schmaler, mit grünem Rand und Hängepflanzen
    teil(p, (q) => {
      for (let e = 0; e < 5; e++) {
        const w = 22 - e * 3, x = 32 - Math.floor(w / 2) - 2, y = 47 - e * 6;
        quader(q, x, y, w, 5, 4, FUS.weiss[1], FUS.weiss[2]);
        q.rect(x, y - 4, w, 1, '#5aa84f'); q.rect(x, y - 3, w, 1, '#3d7f38');
        for (let k = x + 1; k < x + w; k += 3) q.px(k, y - 2, '#7cc46a').px(k, y - 1, '#5aa84f');
        for (let i = 0; i < 4; i++) q.px(x + w + i, y - 4 - s2(i), '#4d8a3c');
        q.rect(x + 1, y - 1, w - 2, 1, '#9ad0e8');
      }
      q.kreis(30, 14, 3, '#5aa84f'); q.kreis(29, 13, 2, '#7cc46a'); q.rect(30, 17, 1, 2, '#8a6a3a');   // Baum auf dem Dach
    });
    // Wasserturm mit orangem Band
    teil(p, (q) => { zylinder(q, 44, 40, 4, 8, FUS.weiss, true); q.rect(44, 36, 4, 1, FUS.glut); q.rect(45, 40, 1, 6, FUS.weiss[3]); q.rect(47, 40, 1, 6, FUS.weiss[3]); });
    teil(p, (q) => fahne(q, 20, 40, 7, 4, '#5a5e60'));
  },
});

// ---------- Weltraumaufzug (Weltraum): Ankerstation, Seil bis in den Himmel, Kletterkapsel ----------
definiere('wunder', 'weltraumaufzug', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, REGOLITH);
    // Seil bis zum oberen Bildrand mit violetten Lichtern
    teil(p, (q) => { for (let y = 0; y <= 36; y++) { q.px(31, y, RAUM.rumpf[1]); q.px(32, y, RAUM.rumpf[3]); if (y % 5 === 0) q.px(31, y, RAUM.vioH); } }, null);
    // Kletterkapsel auf halber Höhe
    teil(p, (q) => { q.rect(28, 12, 8, 6, RAUM.rumpf[1]); q.rect(28, 12, 8, 1, RAUM.rumpf[0]); q.rect(35, 13, 1, 5, RAUM.rumpf[3]); q.rect(29, 14, 6, 1, RAUM.glow); q.rect(27, 15, 1, 2, RAUM.vio).rect(36, 15, 1, 2, RAUM.vio); q.rect(29, 18, 6, 1, RAUM.vioD); });
    // Abspannseile
    teil(p, (q) => { q.linie(31, 30, 13, 44, RAUM.rumpf[2]); q.linie(32, 30, 51, 44, RAUM.rumpf[2]); }, null);
    // Ankerstation: Ringplattform mit Kegel und Lichtband
    teil(p, (q) => {
      q.ellipse(32, 44, 13, 4.5, RAUM.rumpf[3]); q.ellipse(32, 43, 13, 4.5, RAUM.rumpf[1]); q.ellipse(31, 42.5, 10, 3, RAUM.rumpf[0]);
      for (let a = 0; a < 20; a++) { const w = a / 20 * Math.PI * 2; if (Math.sin(w) > 0) q.px(32 + Math.cos(w) * 12, 44 + Math.sin(w) * 4, a % 2 ? RAUM.vio : RAUM.vioH); }
      kegel(q, 32, 41, 5, 8, RAUM.rumpf); q.rect(30, 33, 5, 1, RAUM.vioD); q.px(32, 32, RAUM.glow);
    });
    // Ankerpunkte
    teil(p, (q) => { quader(q, 10, 46, 5, 4, 2, RAUM.rumpf[1], RAUM.rumpf[2]); quader(q, 49, 46, 5, 4, 2, RAUM.rumpf[1], RAUM.rumpf[2]); q.px(12, 43, RAUM.vioH).px(51, 43, RAUM.vioH); });
    teil(p, (q) => fahne(q, 42, 48, 8, 4, '#5a5e60'));
  },
});

// ---------- Große Orbitalwerft (Weltraum): Montagegerüst um ein halbfertiges Raumschiff, Schweißfunken ----------
definiere('wunder', 'orbitalwerft_gross', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, METALLB);
    // Raumschiff liegend im Bau: vorne fertig, hinten offene Spanten
    teil(p, (q) => {
      q.poly([[14, 36], [40, 34], [50, 38], [40, 42], [14, 40]], RAUM.rumpf[1]);
      q.linie(14, 36, 40, 34, RAUM.rumpf[0]); q.linie(40, 34, 50, 38, RAUM.rumpf[0]); q.linie(14, 40, 40, 42, RAUM.rumpf[3]);
      q.rect(30, 37, 14, 1, RAUM.vio); q.px(46, 37, RAUM.glow).px(47, 38, '#9ab0e8');
      for (let x = 15; x < 28; x += 3) { q.rect(x, 35, 1, 6, RAUM.rumpf[3]); q.rect(x + 1, 36, 2, 4, RAUM.dunkel); }
    });
    // Montagegerüst: zwei Türme mit Brückenkran
    teil(p, (q) => {
      for (const x of [9, 52]) { q.rect(x, 22, 2, 25, RAUM.rumpf[2]); for (let y = 24; y < 46; y += 4) q.linie(x, y, x + 1, y + 3, RAUM.vioD); }
      q.rect(9, 21, 45, 2, RAUM.rumpf[1]); q.rect(9, 21, 45, 1, RAUM.rumpf[0]);
      q.rect(30, 23, 3, 2, RAUM.dunkel); q.rect(31, 25, 1, 8, RAUM.rumpf[3]); q.rect(29, 32, 5, 1, RAUM.vio);
    });
    // Schweißfunken
    teil(p, (q) => { glimmen(q, 25, 36, '#ffffff', '#ffe896'); q.px(24, 34, '#ffd27a').px(27, 33, '#ffd27a').px(23, 37, '#fff4c8').px(26, 38, '#ffe896'); }, null);
    // Werkhalle
    teil(p, (q) => { quader(q, 38, 50, 12, 5, 4, RAUM.rumpf[1], RAUM.rumpf[2]); flachdach(q, 38, 50, 12, 5, 4, RAUM.rumpf[0], RAUM.rumpf[3]); q.rect(40, 47, 8, 2, RAUM.dunkel); q.rect(40, 47, 8, 1, RAUM.vio); });
    teil(p, (q) => fahne(q, 9, 20, 7, 4, '#5a5e60'));
  },
});

// ---------- Asteroidenschild (Weltraum): Emitterschüssel, Strahl nach oben, sechseckiger Schirm am Himmel ----------
definiere('wunder', 'asteroidenschild', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, REGOLITH);
    // Schildbogen aus Sechsecken (durchscheinend)
    teil(p, (q) => {
      for (let i = -4; i <= 4; i++) {
        const cx = 32 + i * 6, cy = 8 + Math.round(i * i * 0.45);
        for (const [dx, dy] of [[-2, 0], [-1, -2], [1, -2], [2, 0], [1, 2], [-1, 2]]) q.px(cx + dx, cy + dy, '#8ff0ff');
        q.px(cx, cy, i % 2 ? '#d8fbff' : '#b0f4ff');
        if (i < 4) q.linie(cx + 2, cy, cx + 4, cy + Math.round((2 * i + 1) * 0.45), '#5ac8e0');
      }
    }, null);
    // Strahl
    teil(p, (q) => { for (let y = 10; y <= 27; y++) { q.px(31, y, '#8ff0ff'); q.px(32, y, '#ffffff'); q.px(33, y, y % 3 ? '#5ac8e0' : '#8ff0ff'); } }, null);
    // Emitterschüssel auf Sockel
    teil(p, (q) => {
      quader(q, 25, 46, 14, 6, 4, RAUM.rumpf[1], RAUM.rumpf[2]); flachdach(q, 25, 46, 14, 6, 4, RAUM.rumpf[0], RAUM.rumpf[3]);
      q.rect(31, 33, 3, 7, RAUM.rumpf[2]);
      q.ellipse(32, 30, 9, 3, RAUM.rumpf[3]); q.ellipse(32, 29, 8, 2.4, RAUM.rumpf[1]); q.ellipse(31, 28.5, 6, 1.5, RAUM.rumpf[0]);
      q.rect(31, 24, 3, 5, RAUM.vioD); glimmen(q, 32, 25, '#ffffff', '#8ff0ff');
      q.rect(27, 43, 10, 1, RAUM.vio);
    });
    // zwei Nebenemitter
    teil(p, (q) => { for (const x of [12, 50]) { zylinder(q, x, 47, 3, 8, RAUM.rumpf, true); q.px(x + 1, 38, '#8ff0ff'); q.linie(x + 1, 38, x < 32 ? x + 7 : x - 5, 18, '#5ac8e0'); } }, null);
    teil(p, (q) => fahne(q, 41, 47, 8, 4, '#5a5e60'));
  },
});

// ---------- Sternenarche (Interstellar): kristallene Spindel aufrecht in der Startwiege ----------
definiere('wunder', 'sternenarche', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, KRISTALLB);
    // Startwiege: zwei schräge Arme
    teil(p, (q) => { q.linie(20, 47, 26, 20, STERN.kristall[3]); q.linie(21, 47, 27, 20, STERN.kristall[2]); q.linie(44, 47, 38, 20, STERN.kristall[3]); q.linie(43, 47, 37, 20, STERN.kristall[2]); }, null);
    // Spindel: Kristallkörper, links hell, rechts dunkel, mit Fensterbändern
    teil(p, (q) => {
      for (let y = 4; y <= 44; y++) {
        const t = (y - 4) / 40, b = Math.round(1 + 7 * Math.sin(t * Math.PI) ** 0.7);
        for (let dx = -b; dx <= b; dx++) q.px(32 + dx, y, dx < -b / 3 ? STERN.kristall[0] : dx < b / 3 ? STERN.kristall[1] : STERN.kristall[2]);
        if (y % 5 === 0 && b > 3) for (let dx = -b + 2; dx < b - 1; dx += 2) q.px(32 + dx, y, STERN.eis);
      }
      q.rect(28, 30, 9, 1, STERN.vio); q.rect(29, 18, 7, 1, STERN.vio);
      q.px(32, 3, '#ffffff');
    });
    // Triebwerksglühen unten
    teil(p, (q) => { q.ellipse(32, 46, 5, 1.6, STERN.vioD); q.ellipse(32, 46, 3, 1, STERN.vio); q.px(32, 46, STERN.licht); }, null);
    // Gartendeck-Ring um die Mitte
    teil(p, (q) => { q.ellipse(32, 27, 10, 2.2, STERN.kristall[3]); q.ellipse(32, 26.5, 10, 2, STERN.kristall[1]); for (let x = 24; x <= 40; x += 2) q.px(x, 27, '#5aa84f'); });
    teil(p, (q) => fahne(q, 46, 50, 8, 4, '#5a5e60'));
  },
});

// ---------- Interstellares Leuchtfeuer (Interstellar): Kristallturm mit Lichtsäule und Signalringen ----------
definiere('wunder', 'leuchtfeuer', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, KRISTALLB);
    // Lichtsäule und Signalringe am Himmel
    teil(p, (q) => {
      for (let y = 0; y <= 14; y++) { q.px(31, y, STERN.glow); q.px(32, y, '#ffffff'); q.px(33, y, STERN.glow); }
      for (let r = 0; r < 3; r++) for (let a = 0; a < 48; a++) { const w = a / 48 * Math.PI * 2; q.px(32 + Math.cos(w) * (6 + r * 5), 6 + Math.sin(w) * (1.5 + r), r === 1 ? STERN.vio : STERN.eis); }
    }, null);
    // vier Antennennadeln um den Turm
    teil(p, (q) => { for (const [x, h] of [[13, 12], [20, 18], [44, 18], [51, 12]]) { q.poly([[x - 1, 47], [x + 1, 47], [x, 47 - h]], STERN.kristall[2]); q.px(x - 1, 46, STERN.kristall[0]); glimmen(q, x, 46 - h, STERN.licht, null); } });
    // Hauptturm: sechseckige Kristallsäule mit Linse oben
    teil(p, (q) => {
      for (let y = 18; y <= 48; y++) { const b = y < 22 ? 2 + (y - 18) : 6; for (let dx = -b; dx <= b; dx++) q.px(32 + dx, y, dx < -2 ? STERN.kristall[0] : dx < 2 ? STERN.kristall[1] : STERN.kristall[2]); }
      for (let y = 24; y < 47; y += 4) q.rect(28, y, 9, 1, STERN.eisD);
      q.ellipse(32, 16, 4, 3, STERN.eis); q.ellipse(31, 15, 2, 1.5, '#ffffff');
      q.rect(29, 40, 7, 1, STERN.vio);
    });
    teil(p, (q) => fahne(q, 40, 50, 8, 4, '#5a5e60'));
  },
});

// ---------- Sprungtor (Interstellar): aufrechter Ring mit wirbelndem Portal auf einer Plattform ----------
definiere('wunder', 'sprungtor', {
  w: 64, h: 56, umriss: false,
  zeichne(p) {
    platz(p, KRISTALLB);
    // Portal-Wirbel im Ring
    teil(p, (q) => {
      for (let y = 9; y <= 41; y++) for (let x = 20; x <= 44; x++) {
        const dx = (x - 32) / 11, dy = (y - 25) / 15; const r = dx * dx + dy * dy; if (r > 1) continue;
        const w = Math.atan2(dy, dx) + r * 5;
        q.px(x, y, r < 0.08 ? '#ffffff' : Math.sin(w * 3) > 0.3 ? STERN.vio : Math.sin(w * 3) > -0.4 ? STERN.glow : STERN.vioD);
      }
    }, null);
    // Ring: Segmente mit Leuchtknoten
    teil(p, (q) => {
      for (let a = 0; a < 120; a++) {
        const w = a / 120 * Math.PI * 2, x = 32 + Math.cos(w) * 13, y = 25 + Math.sin(w) * 17;
        const c = Math.cos(w) < -0.3 ? STERN.kristall[0] : Math.cos(w) > 0.3 ? STERN.kristall[2] : STERN.kristall[1];
        q.px(x, y, c); q.px(x + Math.cos(w), y + Math.sin(w), STERN.kristall[3]);
      }
      for (let k = 0; k < 8; k++) { const w = k / 8 * Math.PI * 2; glimmen(q, Math.round(32 + Math.cos(w) * 13.5), Math.round(25 + Math.sin(w) * 17.5), '#ffffff', STERN.glow); }
    });
    // Sockel mit Stufen
    teil(p, (q) => { quader(q, 22, 48, 20, 4, 4, STERN.kristall[1], STERN.kristall[2]); flachdach(q, 22, 48, 20, 4, 4, STERN.kristall[0], STERN.kristall[3]); q.rect(24, 46, 16, 1, STERN.vio); });
    // Pylonen links und rechts mit Energiefluss zum Ring
    teil(p, (q) => { for (const x of [11, 52]) { q.poly([[x - 2, 48], [x + 2, 48], [x, 30]], STERN.kristall[2]); q.linie(x - 1, 47, x, 31, STERN.kristall[0]); glimmen(q, x, 30, STERN.licht, STERN.glow); } });
    teil(p, (q) => { q.linie(12, 30, 19, 26, STERN.glow); q.linie(51, 30, 45, 26, STERN.glow); }, null);
    teil(p, (q) => fahne(q, 45, 50, 8, 4, '#5a5e60'));
  },
});
