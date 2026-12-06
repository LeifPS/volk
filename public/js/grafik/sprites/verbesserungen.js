// Feldverbesserungen (48x32, liegen unten mittig auf dem Hexfeld) und Weg-Symbole (16x16).
// Böden/Äcker/Wasser werden ohne Umriss gezeichnet, Gebäude und Objekte mit eigenem Umriss (Ebenen-Technik).
import { definiere } from '../sprites.js';
import { PAL, hell, dunkel, mische, Pinsel } from '../pixel.js';
import { bez, rand } from './rohstoffe.js';

const W = 48, H = 32;

// ---------- Hilfen ----------
/** Zeichnet fn auf eine eigene Ebene, umrandet sie und legt sie auf p. */
function obj(p, fn) {
  const q = new Pinsel(p.w, p.h);
  fn(q);
  rand(q);
  q.umriss();
  for (let i = 0; i < q.feld.length; i++) if (q.feld[i]) p.feld[i] = q.feld[i];
  return p;
}
/** Acker als leicht schräges Parallelogramm mit Furchen; unten eine dunkle Erdkante. */
function beet(p, x, y, w, h, c1, c2, kante = true) {
  for (let j = 0; j < h; j++) {
    const s = Math.round((h - 1 - j) * 0.5);
    p.rect(x + s, y + j, w, 1, j === 0 ? hell(c1, 0.15) : (j % 2 ? c2 : c1));
  }
  if (kante) p.rect(x, y + h, w, 1, '#5a3a1a');
  return p;
}
/** Boden-Fleck (ohne Umriss). */
function fleck(p, cx, cy, rx, ry, c) { p.ellipse(cx, cy, rx, ry, c); p.ellipse(cx + 1, cy + 1, rx - 1, ry - 1, c); return p; }
/** Haus mit Satteldach (Dachfläche zum Betrachter). yb = unterste Zeile. */
function haus(q, x, yb, b, hw, rh, wand, dach, tuer = true) {
  const top = yb - hw + 1;
  q.rect(x, top, b, hw, wand);
  q.rect(x + b - Math.max(1, Math.floor(b / 4)), top, Math.max(1, Math.floor(b / 4)), hw, dunkel(wand, 0.2));
  for (let k = 0; k < rh; k++) {
    const xx = x - 1 + k, bb = b + 2 - 2 * k;
    if (bb <= 0) break;
    q.rect(xx, top - 1 - k, bb, 1, k === 0 ? dunkel(dach, 0.25) : dach);
    q.px(xx, top - 1 - k, hell(dach, 0.25));
  }
  if (tuer) q.rect(x + Math.floor(b / 2) - 1, yb - 2, 2, 3, '#4a2e14');
  return top - rh;
}
/** Laubbaum. */
function baum(q, x, y, r = 3) {
  q.rect(x, y - 2, 1, 3, PAL.holzD);
  q.kreis(x, y - 2 - r, r, PAL.gruen);
  q.px(x - 1, y - 3 - r - 1, PAL.gruenH).px(x - 2, y - 2 - r, PAL.gruenH).px(x - 1, y - 2 - r, PAL.gruenH);
  q.px(x + 1, y - 1 - r + 1, PAL.gruenD).px(x + 2, y - 2 - r + 1, PAL.gruenD);
}
/** Nadelbaum. */
function tanne(q, x, y, hh = 8) {
  q.rect(x, y - 1, 1, 2, PAL.holzD);
  for (let j = 0; j < hh; j++) { const w = Math.floor((hh - j) / 2); q.rect(x - w, y - 2 - j, 2 * w + 1, 1, j % 2 ? '#2c6a34' : '#3a8a40'); q.px(x - w, y - 2 - j, '#4fa850'); }
}
/** Spielerfarben-Fähnchen; (x,y) = Fuß der Stange. */
function fahne(q, x, y, h = 9) {
  q.rect(x, y - h, 1, h + 1, PAL.holzD);
  q.rect(x + 1, y - h, 5, 1, 'S+').rect(x + 1, y - h + 1, 5, 1, 'S').rect(x + 1, y - h + 2, 4, 1, 'S-');
  q.px(x, y - h - 1, PAL.gold);
}
/** Holzzaun von (x0,y0) nach (x1,y1); Pfosten 4 hoch. */
function zaun(q, x0, y0, x1, y1, f = PAL.holz) {
  q.linie(x0, y0 - 2, x1, y1 - 2, f);
  q.linie(x0, y0 - 1 + 1, x1, y1 - 1 + 1, dunkel(f, 0.15));
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 4));
  for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); q.rect(x, y - 3, 1, 4, PAL.holzH).px(x, y, PAL.holzD); }
}
/** Wellenlinien (ohne Umriss). */
function wellen(p, liste) { for (const [x, y, l] of liste) { p.rect(x, y, l, 1, '#bfe2ff'); p.rect(x + 1, y + 1, l - 2, 1, '#5a9ad8'); } }
/** Fass/Tank (stehender Zylinder). */
function tank(q, x, yb, b, h, c) {
  q.rect(x, yb - h + 1, b, h, c);
  q.rect(x, yb - h + 1, 1, h, hell(c, 0.3)).rect(x + b - 2, yb - h + 1, 2, h, dunkel(c, 0.25));
  q.ellipse(x + (b - 1) / 2, yb - h + 1, (b - 1) / 2, 1, hell(c, 0.2));
}
/** Felsen/Hügel-Haufen. */
function felsen(q, cx, yb, rx, ry, c = PAL.stein) {
  q.ellipse(cx, yb - ry, rx, ry, c);
  q.rect(cx - rx - 1, yb, 2 * rx + 3, 2, 'leer');
  q.ellipse(cx - rx / 3, yb - ry * 1.4, rx / 2, ry / 2, hell(c, 0.2));
  q.ellipse(cx + rx / 2, yb - ry * 0.6, rx / 2.2, ry / 2.2, dunkel(c, 0.15));
}
/** Holzstapel (Stämme mit Schnittflächen). */
function stapel(q, x, yb, n = 3) {
  for (let r = 0; r < n; r++) for (let i = 0; i < n - r; i++) {
    const cx = x + i * 3 + r * 1.5, cy = yb - 1 - r * 2.5;
    q.kreis(cx, cy, 1.2, '#c8955a'); q.px(cx, cy, '#8a5a2b'); q.px(cx - 1, cy - 1, '#e2b878');
  }
}
/** Lore auf Schienen. */
function lore(q, x, yb, c = PAL.eisenD) {
  q.rect(x, yb - 4, 6, 3, c).rect(x, yb - 4, 6, 1, PAL.eisen);
  q.rect(x + 1, yb - 5, 4, 1, '#3a3a40').px(x + 2, yb - 6, '#6f6a62').px(x + 3, yb - 5, '#e07a2e');
  q.px(x + 1, yb - 1, '#22201e').px(x + 4, yb - 1, '#22201e');
}
function schienen(p, x0, x1, y) { p.rect(x0, y, x1 - x0, 1, '#6b7682'); for (let x = x0; x < x1; x += 2) p.px(x, y + 1, PAL.holzD); }
/** Stolleneingang mit Holzbalken (im Fels). */
function stollen(q, x, yb) {
  q.rect(x, yb - 7, 8, 8, '#1a1612');
  q.rect(x, yb - 8, 8, 2, PAL.holz).rect(x, yb - 8, 8, 1, PAL.holzH);
  q.rect(x - 1, yb - 7, 2, 8, PAL.holz).rect(x + 7, yb - 7, 2, 8, PAL.holzD);
  q.px(x - 1, yb - 7, PAL.holzH);
  q.px(x + 3, yb - 4, '#f39c12');
}
function rauch(q, x, y, n = 3) { for (let i = 0; i < n; i++) q.kreis(x + i, y - i * 3, 1.2 + i * 0.4, i ? '#b8b8b8' : '#8c8c8c'); }

function def(id, zeichne) { definiere('verbesserung', id, { w: W, h: H, umriss: false, zeichne: (p, o) => { zeichne(p, o); rand(p, '#2b2118'); } }); }

// ---------- Farm-Kette ----------
function farmFelder(p, lush = 0) {
  const g = lush ? '#5aa84f' : '#6aa84f', gd = lush ? '#3d8a3a' : '#4f8a3a';
  beet(p, 9, 12, 13, 6, '#e0b83a', '#b8902a');
  beet(p, 25, 11, 14, 6, g, gd);
  beet(p, 5, 20, 15, 7, '#8a5a2b', '#6b4420');
  beet(p, 22, 19, 17, 7, '#d4ac36', '#a8862a');
}
def('farm', (p) => {
  farmFelder(p);
  obj(p, (q) => { q.ellipse(41, 23, 3, 3, '#e0b83a'); q.rect(38, 26, 7, 1, 'leer'); q.px(40, 21, '#fff0a0').px(39, 22, '#fff0a0').px(42, 24, '#a8862a'); q.rect(40, 19, 2, 1, '#c89a2a'); });
  obj(p, (q) => { q.rect(4, 15, 1, 4, PAL.holz).rect(3, 16, 3, 1, PAL.holz).rect(3, 14, 3, 2, PAL.stoff).px(4, 13, '#c8a050'); });
});
def('bewaesserte_farm', (p) => {
  farmFelder(p, 1);
  // Kanäle
  p.rect(3, 18, 40, 2, PAL.wasser).rect(3, 18, 40, 1, PAL.wasserH);
  for (let y = 10; y < 28; y++) { const x = 22 - Math.round((y - 10) * 0.5); p.rect(x, y, 2, 1, PAL.wasser).px(x, y, PAL.wasserH); }
  p.rect(2, 27, 40, 1, PAL.wasser).rect(2, 27, 40, 1, '#5a9ad8');
  // Schleusentor
  obj(p, (q) => { q.rect(41, 16, 4, 4, '#8a8a80').rect(41, 16, 4, 1, PAL.steinH).rect(42, 17, 2, 2, PAL.holz); });
  obj(p, (q) => { q.rect(10, 16, 3, 3, PAL.holzD).px(11, 17, PAL.wasserH); });
});
def('windrad_farm', (p) => {
  beet(p, 4, 13, 14, 6, '#e0b83a', '#b8902a');
  beet(p, 2, 21, 16, 6, '#6aa84f', '#4f8a3a');
  beet(p, 18, 21, 14, 6, '#d4ac36', '#a8862a');
  obj(p, (q) => {
    // Mühlenturm
    q.poly([[30, 26], [42, 26], [40, 10], [32, 10]], '#e8dcc0');
    q.poly([[38, 26], [42, 26], [40, 10], [38, 10]], '#c4b48f');
    q.rect(34, 20, 3, 6, '#4a2e14').rect(35, 14, 2, 2, '#4a2e14');
    q.rect(31, 8, 10, 2, PAL.ziegelD).rect(32, 7, 8, 1, PAL.ziegel).rect(33, 6, 6, 1, PAL.ziegel).rect(34, 5, 4, 1, hell(PAL.ziegel, 0.2));
  });
  obj(p, (q) => {
    const hx = 36, hy = 9;
    const fluegel = (dx, dy) => {
      const px = -dy, py = dx;
      for (let i = 1; i <= 9; i++) {
        const x = hx + dx * i, y = hy + dy * i;
        q.px(x, y, PAL.holzD);
        if (i >= 3) for (const k of [1, 2]) q.px(x + px * k, y + py * k, (i + k) % 3 ? PAL.stoff : PAL.holz);
      }
    };
    fluegel(1, -1); fluegel(-1, -1); fluegel(1, 1); fluegel(-1, 1);
    q.kreis(hx, hy, 1, PAL.holzD).px(hx, hy, PAL.holzH);
  });
});
def('mechanisierte_farm', (p) => {
  beet(p, 14, 10, 26, 7, '#e8c040', '#c09a2a');
  beet(p, 4, 19, 22, 8, '#5aa84f', '#3d8a3a');
  beet(p, 26, 19, 16, 8, '#e8c040', '#c09a2a');
  obj(p, (q) => {
    // Silo
    tank(q, 3, 18, 7, 14, '#9ab0c0');
    q.ellipse(6, 4, 3, 2, '#c8d4dc').rect(3, 5, 7, 1, '#7d8f9c');
    q.rect(3, 9, 7, 1, '#7d8f9c').rect(3, 13, 7, 1, '#7d8f9c');
    // Scheune
    haus(q, 10, 18, 7, 5, 3, '#c0392b', '#7a2a20');
  });
  obj(p, (q) => {
    // Traktor
    q.rect(30, 19, 8, 4, '#d42a1a').rect(30, 19, 8, 1, '#f05a3a');
    q.rect(31, 15, 4, 4, '#d42a1a').rect(32, 16, 2, 2, PAL.glas);
    q.rect(31, 14, 5, 1, '#3a3a3a');
    q.rect(37, 16, 1, 3, '#3a3a3a').px(37, 15, '#8c8c8c');
    q.kreis(32, 23, 2.5, '#22201e').px(32, 23, '#8c8c8c').px(31, 22, '#4a4a4a');
    q.kreis(38, 24, 1.3, '#22201e').px(38, 24, '#8c8c8c');
  });
});
def('terrassenfeld', (p) => {
  const stufe = (y, x0, x1, c, d) => {
    p.rect(x0, y, x1 - x0, 3, c).rect(x0 + 1, y, x1 - x0 - 2, 1, hell(c, 0.2));
    for (let x = x0 + 2; x < x1 - 1; x += 3) p.px(x, y + 1, d);
    p.rect(x0, y + 3, x1 - x0, 2, '#8a7a62').rect(x0, y + 4, x1 - x0, 1, '#6a5a48');
    for (let x = x0 + 1; x < x1; x += 4) p.px(x, y + 3, '#a89a80');
  };
  stufe(8, 14, 34, '#7ac05a', '#4f9a3a');
  stufe(13, 9, 39, '#6ab04a', '#3d8a3a');
  stufe(18, 5, 43, '#7ac05a', '#4f9a3a');
  stufe(23, 3, 45, '#5aa84f', '#3d8a3a');
  obj(p, (q) => { q.rect(40, 18, 1, 4, PAL.holzD); q.ellipse(40, 17, 2, 1, '#e8c040'); });
});

// ---------- Mine-Kette ----------
function minenBerg(p) { obj(p, (q) => { felsen(q, 22, 27, 15, 9, '#9a958a'); q.px(14, 15, '#c9c4ba').px(26, 20, '#7a756c').px(30, 16, '#7a756c').px(18, 22, '#7a756c'); }); }
def('mine', (p) => {
  fleck(p, 26, 27, 16, 3, '#8a7a62');
  minenBerg(p);
  obj(p, (q) => stollen(q, 18, 26));
  schienen(p, 20, 40, 28);
  obj(p, (q) => lore(q, 32, 28));
  obj(p, (q) => { q.rect(6, 25, 2, 2, PAL.holz); q.linie(5, 21, 9, 25, PAL.holzH); q.linie(3, 22, 6, 20, '#9aa5b1'); });
});
def('tiefe_mine', (p) => {
  fleck(p, 26, 27, 18, 3, '#8a7a62');
  minenBerg(p);
  obj(p, (q) => stollen(q, 12, 26));
  obj(p, (q) => {
    // hölzerner Förderturm
    q.linie(28, 27, 32, 5, PAL.holz).linie(40, 27, 35, 5, PAL.holzD);
    q.linie(29, 27, 33, 5, PAL.holz).linie(39, 27, 34, 5, PAL.holzD);
    q.rect(30, 14, 9, 1, PAL.holzD).rect(31, 20, 8, 1, PAL.holzD);
    q.linie(30, 14, 38, 20, PAL.holzD).linie(38, 14, 31, 20, PAL.holzD);
    q.kreis(34, 5, 2.5, '#5d6a73'); q.kreis(34, 5, 1.2, 'leer'); q.px(34, 5, PAL.holzD);
    q.rect(34, 7, 1, 13, '#3a3a3a');
    q.rect(33, 20, 3, 3, '#6b7682');
  });
  schienen(p, 14, 44, 28);
  obj(p, (q) => lore(q, 20, 28));
});
def('industriemine', (p) => {
  fleck(p, 24, 27, 20, 3, '#6a6258');
  obj(p, (q) => felsen(q, 14, 27, 11, 8, '#8a857a'));
  obj(p, (q) => {
    // Ziegelhalle mit Schornstein
    q.rect(25, 6, 3, 14, PAL.backstein).rect(25, 6, 1, 14, hell(PAL.backstein, 0.2)).rect(24, 5, 5, 1, PAL.backsteinD);
    haus(q, 22, 27, 14, 8, 3, PAL.backstein, '#4a4a50', false);
    q.rect(25, 22, 2, 2, '#f1c40f').rect(30, 22, 2, 2, '#f1c40f');
    q.rect(27, 25, 3, 3, '#3a2a20');
  });
  obj(p, (q) => rauch(q, 26, 3, 2));
  obj(p, (q) => {
    // Stahl-Förderturm
    q.linie(37, 27, 40, 4, PAL.stahl).linie(45, 27, 42, 4, PAL.stahlD);
    for (let y = 8; y < 27; y += 5) { q.rect(38, y, 7, 1, PAL.stahlD); q.linie(38, y, 44, y + 5, PAL.stahl); }
    q.kreis(41, 4, 2.4, PAL.rot); q.kreis(41, 4, 1, 'leer'); q.px(41, 4, PAL.stahlD);
  });
  obj(p, (q) => {
    // Förderband vom Berg zur Halle
    q.linie(6, 23, 21, 13, '#3a3a3a'); q.linie(6, 24, 21, 14, '#5a5a5a');
    for (let i = 0; i < 4; i++) q.rect(8 + i * 4, 21 - Math.round(i * 2.7), 1, 4 + Math.round(i * 2.7), PAL.stahlD);
    q.px(10, 20, '#2a2a30').px(14, 18, '#e07a2e').px(18, 15, '#2a2a30');
  });
});

// KI-Zeitalter: automatisierte Mine mit Roboterarm und fahrerloser Lore
def('robotermine', (p) => {
  fleck(p, 24, 27, 20, 3, '#5e6266');
  obj(p, (q) => {
    felsen(q, 12, 27, 11, 8, '#8a857a');
    // schimmernde Erzadern im Fels
    q.px(6, 20, '#c070ff').px(9, 17, '#4ad8ff').px(15, 22, '#ff7aa8').px(12, 15, '#7af07a').px(17, 18, '#4ad8ff');
  });
  obj(p, (q) => {
    // Stollen mit Leuchtrahmen
    q.rect(9, 21, 6, 6, '#1a1e26');
    q.rect(8, 20, 8, 1, '#dfe6ea').rect(8, 21, 1, 6, '#dfe6ea').rect(15, 21, 1, 6, '#8a96a2');
    q.px(11, 20, '#5b8cff').px(12, 20, '#5b8cff');
  });
  obj(p, (q) => {
    // weiße Steuerhalle mit Glasband und Solardach
    q.rect(29, 14, 15, 13, '#dfe6ea').rect(29, 14, 15, 1, '#f4f8fa').rect(41, 14, 3, 13, '#aab4bc');
    q.rect(30, 17, 11, 2, '#7ec4f0').rect(30, 17, 11, 1, '#b8e4ff');
    q.rect(32, 22, 6, 5, '#3a4250').rect(32, 22, 6, 1, '#5b8cff');
    for (let x = 29; x < 44; x += 3) q.rect(x, 12, 2, 2, '#1f2f6a').px(x, 12, '#4c6ad6');
    q.rect(42, 8, 1, 4, '#8a96a2').px(42, 7, '#5b8cff');
  });
  obj(p, (q) => {
    // Roboterarm (Industrieorange) auf Drehsockel, greift über der Lore
    q.rect(17, 25, 6, 3, '#4a505a').rect(17, 25, 6, 1, '#6a7280').px(19, 26, '#5b8cff');
    q.rect(19, 23, 2, 2, '#3a3e46');
    q.linie(19, 22, 17, 14, '#f0a020').linie(20, 22, 18, 14, '#f0a020').linie(21, 22, 19, 14, '#c87a10');
    q.kreis(18, 13, 1.6, '#3a3e46'); q.px(17, 12, '#8a96a2');
    q.linie(19, 12, 27, 16, '#f0a020').linie(19, 13, 27, 17, '#f0a020').linie(19, 14, 27, 18, '#c87a10');
    q.kreis(28, 17, 1.2, '#3a3e46');
    q.rect(28, 18, 1, 2, '#8a96a2'); q.px(27, 20, '#8a96a2').px(29, 20, '#8a96a2').px(28, 21, '#c070ff');
  });
  schienen(p, 20, 46, 29);
  obj(p, (q) => {
    // fahrerlose Lore mit Erz
    lore(q, 25, 29, '#5a6a80');
    q.px(26, 24, '#c070ff').px(28, 24, '#4ad8ff').px(27, 24, '#7af07a');
    q.px(30, 26, '#5b8cff');
  });
});

// ---------- Steinbruch ----------
function bruchwand(q, x, yb, b, stufen, c) {
  for (let s = 0; s < stufen; s++) {
    const y = yb - 4 - s * 4, xx = x + s * 3, bb = b - s * 6;
    q.rect(xx, y, bb, 4, c).rect(xx, y, bb, 1, hell(c, 0.25)).rect(xx, y + 3, bb, 1, dunkel(c, 0.2));
    for (let i = xx + 2; i < xx + bb - 1; i += 4) q.px(i, y + 1 + (i % 2), dunkel(c, 0.25));
  }
}
function block(q, x, yb, b, h, c) { q.rect(x, yb - h + 1, b, h, c).rect(x, yb - h + 1, b, 1, hell(c, 0.3)).rect(x + b - 1, yb - h + 2, 1, h - 1, dunkel(c, 0.25)); }
def('steinbruch', (p) => {
  fleck(p, 24, 26, 18, 4, '#b8b0a0');
  obj(p, (q) => bruchwand(q, 6, 24, 24, 3, PAL.stein));
  obj(p, (q) => { block(q, 32, 26, 5, 4, PAL.steinH); block(q, 38, 27, 4, 3, PAL.stein); block(q, 34, 21, 4, 3, PAL.stein); });
  obj(p, (q) => { q.linie(25, 27, 29, 23, PAL.holz); q.linie(27, 22, 30, 25, '#9aa5b1').px(28, 23, '#6b7682'); });
});
def('grosser_steinbruch', (p) => {
  fleck(p, 24, 26, 21, 4, '#b8b0a0');
  obj(p, (q) => bruchwand(q, 2, 25, 30, 4, PAL.stein));
  obj(p, (q) => {
    // Holzkran
    q.rect(38, 6, 2, 21, PAL.holz).rect(38, 6, 1, 21, PAL.holzH);
    q.linie(39, 6, 27, 9, PAL.holzD).linie(39, 7, 27, 10, PAL.holz);
    q.linie(38, 14, 32, 8, PAL.holzD);
    q.rect(28, 10, 1, 6, '#3a3a3a');
    block(q, 26, 19, 5, 3, PAL.steinH);
    q.rect(36, 26, 6, 1, PAL.holzD);
  });
  obj(p, (q) => { block(q, 42, 27, 4, 3, PAL.stein); block(q, 43, 24, 3, 2, PAL.steinH); block(q, 33, 28, 4, 3, PAL.stein); });
});

// ---------- Holz ----------
function stumpf(q, x, y) { q.rect(x, y - 1, 3, 2, PAL.holz); q.rect(x, y - 2, 3, 1, '#e2b878').px(x + 1, y - 2, '#c8955a'); q.px(x + 2, y, PAL.holzD); }
def('holzfaellerlager', (p) => {
  fleck(p, 24, 25, 19, 4, '#6a8a3a');
  obj(p, (q) => { tanne(q, 40, 18, 11); tanne(q, 7, 16, 9); });
  obj(p, (q) => {
    // Blockhütte
    const yb = 24, x = 12;
    q.rect(x, yb - 5, 12, 6, PAL.holz);
    for (let y = yb - 5; y <= yb; y += 2) q.rect(x, y, 12, 1, PAL.holzH);
    q.rect(x + 9, yb - 5, 3, 6, PAL.holzD);
    for (let k = 0; k < 4; k++) q.rect(x - 1 + k, yb - 6 - k, 14 - 2 * k, 1, k ? '#6b4a2a' : '#4a3018');
    q.rect(x + 4, yb - 2, 2, 3, '#2a1a0a').rect(x + 7, yb - 3, 2, 2, '#f1c40f');
  });
  obj(p, (q) => stapel(q, 27, 27, 3));
  obj(p, (q) => { stumpf(q, 6, 27); stumpf(q, 37, 28); q.linie(38, 25, 40, 23, PAL.holzD); q.rect(40, 22, 2, 2, PAL.eisenH); });
});
def('saegewerk', (p) => {
  fleck(p, 24, 26, 20, 4, '#7a6a48');
  p.rect(2, 23, 10, 6, PAL.wasser); p.rect(2, 23, 10, 1, PAL.wasserH); p.px(5, 26, PAL.wasserH);
  obj(p, (q) => tanne(q, 43, 19, 10));
  obj(p, (q) => {
    // Halle
    haus(q, 10, 25, 20, 9, 5, PAL.holzH, '#6b4a2a', false);
    q.rect(17, 19, 6, 7, '#2a1a0a');
    q.kreis(20, 21, 2.5, '#c8d0d8'); q.kreis(20, 21, 0.6, '#6b7682');
    for (const [dx, dy] of [[0, -3], [3, 0], [0, 3], [-3, 0], [2, -2], [2, 2], [-2, 2], [-2, -2]]) q.px(20 + dx, 21 + dy, '#e8eef4');
    q.rect(12, 18, 3, 2, PAL.glas).rect(26, 18, 2, 2, PAL.glas);
  });
  obj(p, (q) => { q.kreis(9, 22, 4, PAL.holzD); q.kreis(9, 22, 2.6, 'leer'); for (let a = 0; a < 8; a++) q.px(9 + Math.round(Math.cos(a * 0.785) * 3.5), 22 + Math.round(Math.sin(a * 0.785) * 3.5), PAL.holzH); q.kreis(9, 22, 0.6, PAL.holz); });
  obj(p, (q) => {
    // Bretterstapel
    for (let i = 0; i < 4; i++) q.rect(31 + i, 27 - i * 2, 10, 2, i % 2 ? '#d8a868' : '#c8955a').rect(31 + i, 27 - i * 2, 10, 1, '#ecc488');
  });
});

// ---------- Plantage ----------
function busch(q, x, y, c = '#3d8f3a', frucht) { q.kreis(x, y, 2, c); q.px(x - 1, y - 1, hell(c, 0.3)).px(x + 1, y + 1, dunkel(c, 0.25)); if (frucht) q.px(x + 1, y, frucht).px(x - 1, y + 1, frucht); }
def('plantage', (p) => {
  for (let r = 0; r < 4; r++) p.rect(6 + (3 - r) * 2, 13 + r * 4, 30, 2, '#7a5a30');
  for (let r = 0; r < 4; r++) obj(p, (q) => { for (let i = 0; i < 6; i++) busch(q, 9 + (3 - r) * 2 + i * 5 + (r % 2), 12 + r * 4, r % 2 ? '#3d8f3a' : '#4aa040', '#e0402a'); });
  obj(p, (q) => { haus(q, 38, 27, 6, 4, 3, PAL.putz, PAL.ziegel); });
});
def('grossplantage', (p) => {
  for (let r = 0; r < 5; r++) p.rect(2 + (4 - r) * 2, 10 + r * 4, 30, 2, '#7a5a30');
  for (let r = 0; r < 5; r++) obj(p, (q) => { for (let i = 0; i < 6; i++) busch(q, 5 + (4 - r) * 2 + i * 5 + (r % 2), 9 + r * 4, r % 2 ? '#3d8f3a' : '#4aa040', '#f39c12'); });
  obj(p, (q) => {
    haus(q, 33, 27, 12, 8, 4, PAL.weiss, PAL.ziegel);
    q.rect(35, 21, 2, 2, PAL.glas).rect(41, 21, 2, 2, PAL.glas);
    q.rect(32, 26, 3, 2, PAL.holz).rect(32, 26, 3, 1, PAL.holzH);
  });
  obj(p, (q) => { q.rect(26, 27, 5, 3, PAL.stoff).rect(26, 27, 5, 1, '#efe6cc'); q.rect(28, 26, 1, 1, '#a08050'); });
});

// ---------- Weide ----------
def('weide', (p) => {
  fleck(p, 24, 21, 19, 7, '#7cc05a');
  for (const [x, y] of [[12, 18], [30, 16], [22, 24], [36, 23], [16, 22]]) p.px(x, y, '#f4d03f').px(x + 1, y + 2, '#a8e070');
  obj(p, (q) => {
    zaun(q, 6, 16, 22, 11); zaun(q, 22, 11, 42, 15);
  });
  obj(p, (q) => {
    zaun(q, 6, 16, 6, 27); zaun(q, 42, 15, 42, 27);
    q.rect(26, 22, 7, 3, PAL.holz).rect(27, 22, 5, 1, PAL.wasser).px(28, 22, PAL.wasserH);
  });
  obj(p, (q) => { zaun(q, 6, 28, 42, 28); q.rect(20, 25, 6, 4, 'leer'); });
});
def('ranch', (p) => {
  fleck(p, 24, 22, 20, 7, '#7cc05a');
  obj(p, (q) => { zaun(q, 3, 18, 16, 13); });
  obj(p, (q) => {
    // rote Scheune
    q.rect(17, 9, 18, 14, '#c0392b');
    q.rect(31, 9, 4, 14, '#962d22');
    q.poly([[15, 10], [26, 2], [37, 10]], '#5a3a2a');
    q.linie(16, 9, 26, 2, '#7a5a3a');
    q.rect(19, 9, 14, 1, '#4a2a1a');
    q.rect(22, 15, 8, 8, PAL.weiss).rect(23, 16, 6, 7, '#8a2a20');
    q.linie(23, 16, 28, 22, PAL.weiss).linie(28, 16, 23, 22, PAL.weiss);
    q.rect(24, 5, 4, 3, PAL.weiss).rect(25, 6, 2, 2, '#4a2a1a');
  });
  obj(p, (q) => { zaun(q, 3, 18, 3, 28); zaun(q, 3, 28, 44, 28); zaun(q, 44, 18, 44, 28); });
  obj(p, (q) => { q.ellipse(38, 24, 2, 3, '#e8c040'); q.rect(36, 27, 5, 1, 'leer'); q.ellipse(10, 24, 2, 2.5, '#e8c040'); q.rect(8, 27, 5, 1, 'leer'); });
});

// ---------- Jagd ----------
function feuer(q, x, y) {
  q.rect(x - 2, y, 5, 1, PAL.holzD).linie(x - 2, y - 1, x + 2, y, PAL.holz);
  q.px(x, y - 4, '#ffde7a').rect(x - 1, y - 3, 3, 2, '#f39c12').rect(x, y - 3, 1, 2, '#ffde7a').px(x - 1, y - 1, '#e04a1a').px(x + 1, y - 1, '#e04a1a').px(x, y - 1, '#f39c12');
}
function stein(q, x, y) { q.rect(x, y, 2, 1, PAL.steinD).px(x, y, PAL.stein); }
def('jagdlager', (p) => {
  fleck(p, 24, 25, 18, 4, '#7a7a4a');
  obj(p, (q) => {
    // Zelt (Tipi)
    q.poly([[8, 26], [24, 26], [16, 7]], '#c8a070');
    q.poly([[16, 7], [24, 26], [19, 26]], '#a07a50');
    q.linie(16, 7, 8, 26, '#e0c090');
    q.poly([[14, 26], [18, 26], [16, 19]], '#3a2410');
    q.linie(14, 5, 16, 8, PAL.holzD).linie(18, 5, 16, 8, PAL.holzD);
    q.rect(11, 18, 10, 1, '#8a3a20').px(13, 14, '#8a3a20').px(19, 14, '#8a3a20');
  });
  obj(p, (q) => {
    // Trockengestell mit Fell
    q.rect(30, 12, 1, 15, PAL.holzD).rect(40, 12, 1, 15, PAL.holzD).rect(29, 12, 13, 1, PAL.holz);
    q.karte(31, 13, ['.FFFFFFF.', 'FFfFFFfFF', '.FFwwwFF.', '.FFwwwFF.', '..FFFFF..', '.FF...FF.', '...FFF...'], { F: '#b8732a', f: '#8a4a14', w: '#e8c898' });
  });
  obj(p, (q) => { feuer(q, 27, 28); stein(q, 23, 28); stein(q, 30, 28); });
});
def('wildhege', (p) => {
  fleck(p, 24, 25, 19, 4, '#6a8a3a');
  obj(p, (q) => { tanne(q, 8, 22, 12); tanne(q, 14, 26, 8); });
  obj(p, (q) => {
    // Hochsitz
    q.linie(24, 28, 27, 10, PAL.holzD).linie(36, 28, 33, 10, PAL.holzD);
    for (let y = 14; y < 28; y += 3) q.rect(25 + Math.round((28 - y) / 6) - 1, y, 12 - Math.round((28 - y) / 3) + 2, 1, PAL.holz);
    q.rect(25, 6, 11, 6, PAL.holz).rect(25, 6, 11, 1, PAL.holzH).rect(27, 7, 7, 2, '#2a1a0a');
    for (let k = 0; k < 3; k++) q.rect(24 + k, 5 - k, 13 - 2 * k, 1, k ? '#4f7a3a' : '#3a5a2a');
    // Leiter
    q.linie(21, 28, 25, 12, PAL.holzH); q.linie(19, 28, 23, 12, PAL.holzH);
    for (let y = 14; y < 28; y += 3) q.linie(19 + Math.round((28 - y) / 4), y, 21 + Math.round((28 - y) / 4), y, PAL.holzH);
  });
  obj(p, (q) => {
    // Futterraufe
    q.rect(40, 21, 1, 7, PAL.holzD).rect(46 - 1, 21, 1, 7, PAL.holzD);
    q.poly([[38, 21], [42.5, 17], [47, 21]], '#6b4a2a');
    q.rect(41, 22, 4, 3, '#c8a050').px(42, 23, '#a8862a');
  });
});

// ---------- Wasser ----------
function boot(q, x, yb, segel = true, rumpf = PAL.holz) {
  q.rect(x, yb - 2, 10, 2, rumpf).rect(x + 1, yb, 8, 1, dunkel(rumpf, 0.3)).px(x - 1, yb - 3, rumpf).px(x + 10, yb - 3, rumpf);
  q.rect(x, yb - 2, 10, 1, hell(rumpf, 0.2));
  if (segel) {
    q.rect(x + 4, yb - 11, 1, 9, PAL.holzD);
    q.poly([[x + 5, yb - 10], [x + 5, yb - 4], [x + 9, yb - 4]], PAL.weiss);
    q.poly([[x + 3, yb - 9], [x + 3, yb - 4], [x, yb - 4]], PAL.stoff);
  }
}
def('fischerboote', (p) => {
  wellen(p, [[6, 23, 12], [25, 27, 14], [14, 29, 8], [32, 18, 9]]);
  obj(p, (q) => boot(q, 8, 22, true));
  obj(p, (q) => { boot(q, 27, 26, true, '#9a6a3a'); q.linie(26, 24, 22, 28, '#d9cfb4'); });
  p.rect(18, 27, 5, 1, '#d9cfb4');
});
def('fangflotte', (p) => {
  wellen(p, [[3, 28, 16], [26, 29, 16], [36, 20, 8]]);
  obj(p, (q) => {
    // Kutter
    q.poly([[4, 20], [34, 20], [31, 26], [7, 26]], '#2a4a7a');
    q.rect(4, 20, 30, 1, '#4a6a9a').rect(7, 25, 24, 1, '#c0392b');
    q.rect(9, 13, 10, 7, PAL.weiss).rect(17, 13, 2, 7, '#c8c4ba');
    q.rect(10, 15, 2, 2, PAL.glas).rect(13, 15, 2, 2, PAL.glas);
    q.rect(8, 12, 12, 1, '#c0392b');
    q.rect(12, 6, 1, 6, '#3a3a3a').px(12, 5, PAL.rot);
    // Ausleger mit Netz
    q.rect(26, 6, 1, 14, '#6b7682'); q.linie(26, 6, 33, 15, '#6b7682');
    q.linie(33, 15, 33, 19, '#3a3a3a');
    q.rect(21, 17, 4, 3, PAL.feuer).rect(21, 17, 4, 1, '#ffc060');
  });
  obj(p, (q) => {
    q.karte(34, 15, ['n.n.n', '.n.n.', 'n.n.n', '.n.n.'], { n: '#d9cfb4' });
  });
  obj(p, (q) => boot(q, 36, 27, false, PAL.holz));
});
def('oelplattform', (p) => {
  wellen(p, [[2, 28, 10], [34, 28, 12], [16, 30, 10]]);
  obj(p, (q) => {
    for (const x of [10, 18, 28, 36]) { q.rect(x, 18, 2, 11, '#c8a020'); q.px(x, 18, '#f1d040'); }
    q.linie(11, 27, 19, 20, '#a08010').linie(29, 27, 37, 20, '#a08010');
    q.rect(7, 15, 34, 4, '#6b7682').rect(7, 15, 34, 1, '#9aa5b1').rect(7, 18, 34, 1, '#3f4950');
    // Bohrturm
    q.linie(14, 14, 18, 2, '#c0392b').linie(22, 14, 19, 2, '#962d22');
    for (let y = 5; y < 14; y += 3) q.rect(15 + Math.round((14 - y) / 4) - 1, y, 8 - Math.round((14 - y) / 2) + 2, 1, '#c0392b');
    // Wohncontainer
    q.rect(26, 9, 12, 6, PAL.weiss).rect(26, 9, 12, 1, '#ffffff').rect(28, 11, 2, 2, PAL.glas).rect(32, 11, 2, 2, PAL.glas).rect(36, 9, 2, 6, '#c8c4ba');
    q.rect(30, 7, 7, 2, '#f1c40f').rect(32, 6, 2, 1, '#3a3a3a');
    // Fackel-Ausleger
    q.linie(40, 15, 45, 9, '#6b7682');
  });
  obj(p, (q) => { q.px(45, 6, '#ffde7a').rect(44, 7, 3, 2, '#f39c12').px(45, 8, '#ffde7a').px(46, 5, '#f39c12'); });
});
// Fusionszeitalter: Anlage, die Deuterium aus dem Meerwasser gewinnt
def('deuteriumfabrik', (p) => {
  wellen(p, [[2, 28, 9], [36, 29, 10], [18, 30, 8]]);
  obj(p, (q) => {
    // Stelzen und Plattform
    for (const x of [8, 16, 30, 38]) { q.rect(x, 20, 2, 9, '#9aa5b1'); q.px(x, 20, '#c8d0d8'); q.rect(x, 26, 2, 1, '#f2a33a'); }
    q.rect(5, 17, 38, 4, '#c8d0d8').rect(5, 17, 38, 1, '#eef2f4').rect(5, 20, 38, 1, '#6b7682');
    for (let x = 6; x < 43; x += 4) q.px(x, 19, '#7af0ff');
  });
  obj(p, (q) => {
    // Kugeltanks mit Leuchtband
    for (const [cx, r] of [[12, 5], [23, 4]]) {
      q.kreis(cx, 16 - r, r, '#e8eef2');
      q.ellipse(cx + 1, 17 - r, r - 1, r - 1, '#c4ced6');
      q.ellipse(cx - 1, 15 - r, r - 2, r - 2, '#f6fafc');
      q.rect(cx - r, 16 - r, 2 * r + 1, 1, '#4aa8ff'); q.px(cx - r + 1, 16 - r, '#b8f4ff').px(cx, 16 - r, '#b8f4ff');
      q.px(cx - 2, 13 - r * 2 + 3, '#ffffff');
    }
  });
  obj(p, (q) => {
    // Trennturm mit Lichtbändern
    q.rect(31, 4, 7, 13, '#eef2f4').rect(31, 4, 1, 13, '#ffffff').rect(36, 4, 2, 13, '#b4bec8');
    q.ellipse(34, 4, 3, 1, '#ffffff');
    for (const y of [7, 11, 15]) { q.rect(31, y, 7, 1, '#4aa8ff'); q.px(32, y, '#b8f4ff').px(33, y, '#7af0ff'); q.px(37, y, '#2a6ac0'); }
    q.rect(34, 1, 1, 3, '#9aa5b1'); q.px(34, 0, '#7af0ff');
  });
  obj(p, (q) => {
    // Ansaugrohr ins Meer
    q.rect(41, 18, 3, 2, '#9aa5b1'); q.rect(43, 20, 2, 9, '#9aa5b1'); q.rect(43, 20, 1, 9, '#c8d0d8');
    q.rect(42, 27, 4, 1, '#6b7682');
  });
  p.rect(41, 29, 6, 1, '#bfe2ff');
});
def('aquakultur', (p) => {
  wellen(p, [[2, 13, 6], [40, 28, 6]]);
  const ring = (cx, cy, rx, ry) => {
    p.ellipse(cx, cy, rx, ry, '#2a6aa8');
    obj(p, (q) => { q.ellipse(cx, cy, rx, ry, '#f39c12'); q.ellipse(cx, cy, rx - 1.3, ry - 1.1, 'leer'); });
    for (let x = cx - rx + 2; x < cx + rx - 1; x += 2) p.px(x, cy, '#5a9ad8');
    for (let x = cx - rx + 3; x < cx + rx - 1; x += 2) p.px(x, cy - 1, '#5a9ad8').px(x, cy + 1, '#5a9ad8');
  };
  ring(14, 17, 8, 4); ring(33, 15, 7, 3.5); ring(25, 25, 8, 4);
  obj(p, (q) => { for (const [x, y] of [[6, 22], [41, 21], [17, 29]]) { q.rect(x, y, 2, 2, PAL.weiss).px(x, y, PAL.rot).px(x + 1, y, PAL.rot); } });
  obj(p, (q) => { q.rect(38, 24, 7, 2, PAL.holz).rect(38, 24, 7, 1, PAL.holzH); });
});

// ---------- Öl an Land ----------
function pumpe(q, x, yb) {
  // Pferdekopfpumpe (22 breit): links Kurbel mit Gegengewicht, rechts der Pferdekopf über dem Bohrloch.
  q.rect(x, yb, 22, 1, '#3a3a40');
  q.linie(x + 9, yb, x + 11, yb - 9, '#5d6a73').linie(x + 13, yb, x + 11, yb - 9, '#3f4950');
  q.linie(x + 10, yb, x + 12, yb - 9, '#5d6a73');
  q.rect(x + 10, yb - 4, 3, 1, '#3f4950');
  q.rect(x + 2, yb - 4, 5, 4, '#6b7682').rect(x + 2, yb - 4, 5, 1, '#9aa5b1');
  q.kreis(x + 4, yb - 6, 2.4, '#c0392b'); q.px(x + 3, yb - 7, '#e86a5a').px(x + 4, yb - 6, '#3a3a40');
  q.linie(x + 5, yb - 7, x + 5, yb - 11, '#3a3a40');
  q.linie(x + 3, yb - 12, x + 18, yb - 10, '#2a2a30'); q.linie(x + 3, yb - 11, x + 18, yb - 9, '#4a4a55');
  q.karte(x + 17, yb - 14, ['.YYY', 'YYYYY', 'YYYYy', 'YYYyy', '.YYy.', '..Yy.', '...y.'], { Y: '#f1c40f', y: '#b8930a' });
  q.rect(x + 20, yb - 7, 1, 6, '#c8d0d8');
  q.rect(x + 19, yb - 2, 3, 2, '#5d6a73').rect(x + 19, yb - 2, 3, 1, '#9aa5b1');
  q.px(x + 11, yb - 10, '#9aa5b1');
}
def('bohrturm', (p) => {
  fleck(p, 24, 26, 18, 4, '#5a5048');
  p.ellipse(34, 27, 4, 1, '#15131c');
  obj(p, (q) => { tank(q, 3, 25, 7, 8, '#9a9a9a'); q.rect(3, 21, 7, 1, '#c0392b'); });
  obj(p, (q) => pumpe(q, 13, 27));
  obj(p, (q) => { q.rect(39, 24, 4, 4, '#3a5a7a').rect(39, 25, 4, 1, '#24405a').rect(39, 24, 4, 1, '#5a7a9a'); });
});
def('foerderanlage', (p) => {
  fleck(p, 24, 26, 21, 5, '#5a5048');
  obj(p, (q) => { tank(q, 27, 18, 9, 9, '#c8c4ba'); tank(q, 37, 19, 8, 8, '#c8c4ba'); q.rect(27, 14, 9, 1, '#c0392b'); q.rect(37, 15, 8, 1, '#c0392b'); });
  obj(p, (q) => pumpe(q, 2, 20));
  obj(p, (q) => pumpe(q, 14, 28));
  obj(p, (q) => { q.rect(36, 23, 11, 1, '#6b7682').rect(36, 24, 11, 1, '#3f4950'); q.rect(38, 22, 1, 3, '#3f4950').rect(44, 22, 1, 3, '#3f4950'); });
});

// ---------- Baustoffe ----------
def('lehmgrube', (p) => {
  p.ellipse(20, 20, 15, 6, '#d88a5a');
  p.ellipse(20, 21, 13, 4.5, '#a0552e');
  p.ellipse(20, 22, 10, 3, '#7a3a1e');
  p.ellipse(21, 23, 7, 1.6, '#5a2a14');
  p.rect(7, 16, 26, 1, '#e8a070');
  p.px(14, 21, '#c87443').px(25, 22, '#c87443').px(18, 24, '#8a4a28');
  obj(p, (q) => {
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) { const x = 30 + i * 4 - r * 2, y = 26 + r * -3; q.rect(x, y, 3, 2, '#d08048').rect(x, y, 3, 1, '#eaa070'); }
  });
  obj(p, (q) => { q.linie(10, 28, 15, 18, PAL.holz); q.rect(15, 15, 2, 3, PAL.eisenD).px(15, 15, PAL.eisen); });
  obj(p, (q) => { q.rect(5, 25, 6, 4, PAL.holz).rect(5, 25, 6, 1, PAL.holzH).rect(6, 24, 4, 1, '#c87443'); q.px(5, 29, '#22201e').px(10, 29, '#22201e'); });
});
def('salzwerk', (p) => {
  for (let r = 0; r < 2; r++) for (let i = 0; i < 3; i++) {
    const x = 4 + i * 11 + (1 - r) * 3, y = 15 + r * 7;
    p.rect(x, y, 10, 5, '#d8cfb8'); p.rect(x + 1, y + 1, 8, 3, i === 1 && r === 0 ? '#9cc8e8' : '#f4f4f8'); p.px(x + 2, y + 1, '#ffffff').px(x + 6, y + 2, '#dfe8ff');
    if (i === 1 && r === 0) p.px(x + 3, y + 2, '#ffffff');
  }
  obj(p, (q) => {
    q.poly([[36, 27], [46, 27], [41, 20]], '#ffffff'); q.poly([[41, 20], [46, 27], [43, 27]], '#d8d4e0');
  });
  obj(p, (q) => { haus(q, 34, 16, 9, 6, 3, PAL.holzH, '#6b4a2a'); q.rect(40, 5, 2, 4, PAL.backstein); });
  obj(p, (q) => rauch(q, 41, 3, 2));
  obj(p, (q) => { q.linie(2, 29, 6, 23, PAL.holz); q.rect(6, 21, 3, 2, PAL.holzD); });
});
def('pilzzucht', (p) => {
  for (let r = 0; r < 3; r++) p.rect(5 + (2 - r) * 2, 16 + r * 5, 26, 2, '#4a3a5a');
  for (const [x, y] of [[4, 12], [38, 14], [30, 9], [12, 29]]) p.px(x, y, '#b6fff0');
  obj(p, (q) => {
    for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) {
      const x = 8 + (2 - r) * 2 + i * 5, y = 16 + r * 5, c = (i + r) % 2 ? '#36d6c4' : '#b06ae0';
      q.rect(x, y - 1, 1, 2, '#e4dcc8'); q.rect(x - 1, y - 3, 3, 2, c).px(x, y - 4, c).px(x - 1, y - 3, hell(c, 0.5));
    }
  });
  obj(p, (q) => { haus(q, 36, 27, 8, 6, 3, '#6a5a7a', '#3a2a4a'); q.rect(41, 23, 2, 2, '#36d6c4'); });
});
def('irrlichtschrein', (p) => {
  p.ellipse(24, 22, 15, 6, '#3a4a3a');
  p.ellipse(24, 22, 9, 3.5, '#4a8a7a');
  p.ellipse(24, 22, 5, 2, '#7adac0');
  const menhir = (q, x, yb, h) => { q.rect(x, yb - h + 1, 3, h, '#8a8f88').rect(x, yb - h + 1, 1, h, '#b0b5ac').rect(x + 2, yb - h + 2, 1, h - 1, '#5f645c').px(x + 1, yb - h, '#8a8f88').px(x + 1, yb - h + 3, '#7adac0'); };
  obj(p, (q) => { menhir(q, 15, 17, 8); menhir(q, 23, 15, 9); menhir(q, 31, 17, 8); });
  obj(p, (q) => {
    q.kreis(24, 12, 3, '#4ad8b0'); q.kreis(24, 12, 1.8, '#a8ffe0'); q.px(24, 12, '#ffffff');
    q.px(23, 16, '#4ad8b0').px(24, 17, '#2a9a90');
  });
  obj(p, (q) => { menhir(q, 8, 25, 8); menhir(q, 37, 25, 8); menhir(q, 16, 29, 7); menhir(q, 30, 29, 7); });
  for (const [x, y] of [[6, 10], [42, 12], [12, 4], [37, 5]]) p.px(x, y, '#a8ffe0');
});

// ---------- Handel/Wissen ----------
function stand(q, x, yb, c1, c2) {
  q.rect(x, yb - 4, 12, 5, PAL.holz).rect(x, yb - 4, 12, 1, PAL.holzH);
  q.rect(x + 1, yb - 10, 1, 6, PAL.holzD).rect(x + 10, yb - 10, 1, 6, PAL.holzD);
  for (let i = 0; i < 14; i++) q.rect(x - 1 + i, yb - 12, 1, 3, (i >> 1) % 2 ? c2 : c1);
  for (let i = 0; i < 14; i += 2) q.px(x - 1 + i, yb - 9, (i >> 1) % 2 ? c2 : c1);
  q.px(x + 3, yb - 5, '#e0402a').px(x + 4, yb - 5, '#f1c40f').px(x + 6, yb - 5, '#5aa84f').px(x + 8, yb - 5, '#f39c12').px(x + 7, yb - 5, '#e0402a');
}
function kiste(q, x, yb, s = 4) { q.rect(x, yb - s + 1, s, s, '#b07a42').rahmen(x, yb - s + 1, s, s, '#7a4a20').px(x + 1, yb - s + 2, '#d8a868'); }
function sack(q, x, yb) { q.rect(x, yb - 3, 4, 4, PAL.stoff).px(x, yb - 3, 'leer').px(x + 3, yb - 3, 'leer').rect(x + 1, yb - 4, 2, 1, PAL.stoffD).px(x + 3, yb - 1, PAL.stoffD); }
def('handelsposten', (p) => {
  fleck(p, 24, 25, 18, 4, '#b8a070');
  obj(p, (q) => stand(q, 10, 25, '#c0392b', '#f4f1ea'));
  obj(p, (q) => { kiste(q, 26, 26, 5); kiste(q, 29, 22, 4); sack(q, 33, 27); sack(q, 37, 26); q.px(34, 23, '#f39c12').px(38, 22, '#e0402a'); });
  obj(p, (q) => { q.rect(6, 27, 1, 1, 'leer'); q.ellipse(7, 26, 2, 1.5, '#a86a3a'); q.rect(6, 23, 3, 2, '#a86a3a').px(7, 22, '#a86a3a'); });
});
def('handelshaus', (p) => {
  fleck(p, 24, 26, 20, 4, '#b8a070');
  obj(p, (q) => {
    // Fachwerk-Kontor, zweistöckig
    const x = 10, yb = 26;
    q.rect(x, yb - 15, 20, 16, PAL.putz).rect(x + 15, yb - 15, 5, 16, PAL.putzD);
    for (const xx of [x, x + 5, x + 10, x + 15, x + 19]) q.rect(xx, yb - 15, 1, 16, PAL.holzD);
    q.rect(x, yb - 8, 20, 1, PAL.holzD).rect(x, yb - 15, 20, 1, PAL.holzD);
    q.linie(x, yb - 8, x + 5, yb - 15, PAL.holzD).linie(x + 15, yb - 15, x + 19, yb - 8, PAL.holzD);
    for (const xx of [x + 2, x + 7, x + 12]) q.rect(xx, yb - 13, 2, 3, PAL.glas);
    q.rect(x + 7, yb - 5, 5, 6, '#4a2e14').rect(x + 2, yb - 5, 3, 3, PAL.glas);
    for (let k = 0; k < 7; k++) q.rect(x - 1 + k, yb - 16 - k, 22 - 2 * k, 1, k ? PAL.ziegel : PAL.ziegelD).px(x - 1 + k, yb - 16 - k, hell(PAL.ziegel, 0.25));
    q.rect(x + 8, yb - 21, 3, 3, PAL.putz).rect(x + 9, yb - 20, 1, 1, '#4a2e14');
    // Kranbalken
    q.rect(x + 9, yb - 23, 1, 2, PAL.holzD).rect(x + 10, yb - 23, 5, 1, PAL.holzD).rect(x + 14, yb - 22, 1, 5, '#3a3a3a');
  });
  obj(p, (q) => { kiste(q, 32, 27, 5); kiste(q, 37, 27, 5); kiste(q, 34, 22, 5); sack(q, 42, 27); sack(q, 5, 27); });
});
def('bergobservatorium', (p) => {
  obj(p, (q) => {
    felsen(q, 24, 28, 17, 6, '#8a857a');
    // Kuppel
    q.ellipse(24, 13, 8, 8, '#e8ecf0'); q.rect(14, 14, 20, 8, 'leer');
    q.rect(16, 12, 16, 2, '#c8d0d8');
    q.ellipse(21, 8, 2, 2, '#ffffff');
    // Sockel
    q.rect(15, 14, 18, 10, PAL.steinH).rect(15, 14, 18, 1, '#e4e0d8').rect(29, 14, 4, 10, PAL.stein);
    for (let y = 16; y < 24; y += 3) q.rect(15, y, 14, 1, PAL.stein);
    q.rect(22, 19, 4, 5, '#4a2e14');
    q.rect(25, 5, 2, 8, '#2a3550');
    // Fernrohr
    q.linie(26, 8, 33, 2, '#b08a3e').linie(27, 8, 34, 2, '#8a5f26').px(34, 1, '#c8d0d8');
  });
  for (const [x, y] of [[6, 4], [40, 8], [10, 10], [44, 3]]) p.px(x, y, '#fff6c0');
});
def('ferienanlage', (p) => {
  fleck(p, 24, 24, 20, 6, '#e8d8a0');
  p.rect(22, 21, 14, 6, '#4ab8e8'); p.rect(22, 21, 14, 1, '#ffffff'); p.rahmen(21, 20, 16, 8, '#f4f1ea'); p.px(26, 23, '#bfefff').px(31, 24, '#bfefff');
  obj(p, (q) => {
    haus(q, 4, 22, 14, 7, 4, PAL.weiss, '#e07a3a');
    q.rect(6, 17, 3, 2, PAL.glas).rect(13, 17, 3, 2, PAL.glas);
  });
  obj(p, (q) => {
    // Palme
    q.linie(41, 26, 39, 10, '#8a5a2b').linie(42, 26, 40, 10, '#6b4420');
    bez(q, [40, 9], [45, 7], [47, 12], 0.5, 0, '#2a9a4a'); bez(q, [40, 9], [35, 6], [33, 11], 0.5, 0, '#2a9a4a');
    bez(q, [40, 9], [42, 4], [46, 4], 0.5, 0, '#3db85a'); bez(q, [40, 9], [37, 4], [34, 5], 0.5, 0, '#3db85a');
  });
  obj(p, (q) => {
    // Sonnenschirm
    q.rect(16, 24, 1, 5, PAL.holzD);
    for (let i = 0; i < 9; i++) q.rect(12 + i, 23 - (i < 5 ? i >> 1 : (8 - i) >> 1), 1, 1 + (i < 5 ? i >> 1 : (8 - i) >> 1), i % 2 ? '#ffffff' : '#e03a3a');
    q.rect(9, 28, 6, 1, '#ffffff').rect(9, 27, 2, 1, '#ffffff');
  });
});
function muehlrad(q, cx, cy, r) {
  q.kreis(cx, cy, r, PAL.holzD); q.kreis(cx, cy, r - 1.4, 'leer');
  for (let a = 0; a < 8; a++) { const ang = a * Math.PI / 4; q.linie(cx, cy, cx + Math.round(Math.cos(ang) * r), cy + Math.round(Math.sin(ang) * r), PAL.holz); q.px(cx + Math.round(Math.cos(ang) * (r + 0.6)), cy + Math.round(Math.sin(ang) * (r + 0.6)), PAL.holzH); }
  q.kreis(cx, cy, 1, PAL.eisenD);
}
def('wassermuehle', (p) => {
  p.rect(26, 23, 20, 7, PAL.wasser); p.rect(26, 23, 20, 1, PAL.wasserH); wellen(p, [[36, 26, 6]]);
  obj(p, (q) => {
    haus(q, 6, 26, 18, 11, 6, PAL.putz, '#7a4a2a');
    for (const xx of [6, 12, 18, 23]) q.rect(xx, 16, 1, 11, PAL.holzD);
    q.rect(6, 21, 18, 1, PAL.holzD);
    q.rect(9, 17, 2, 3, PAL.glas).rect(19, 17, 2, 3, PAL.glas).rect(14, 22, 3, 5, '#4a2e14');
  });
  obj(p, (q) => muehlrad(q, 30, 20, 7));
  p.rect(34, 26, 4, 2, '#ffffff'); p.px(28, 27, '#ffffff');
});
def('wasserkraftwerk', (p) => {
  p.rect(2, 12, 44, 5, PAL.wasser); p.rect(2, 12, 44, 1, PAL.wasserH);
  p.rect(2, 25, 44, 6, '#4a8fd0'); wellen(p, [[8, 27, 8], [30, 28, 8]]);
  obj(p, (q) => {
    // Staumauer
    q.poly([[2, 17], [46, 17], [44, 25], [4, 25]], PAL.beton);
    q.rect(2, 17, 44, 1, '#c8ccce'); q.rect(4, 24, 40, 1, PAL.betonD);
    for (const x of [10, 20, 30]) { q.rect(x, 19, 4, 6, '#3a5a7a'); q.rect(x, 19, 4, 1, '#24405a'); }
    // Turbinenhaus
    q.rect(31, 9, 12, 8, '#d8dcde').rect(31, 9, 12, 1, '#ffffff').rect(40, 9, 3, 8, '#a8acae');
    for (const x of [33, 36]) q.rect(x, 11, 2, 3, PAL.glas);
    q.rect(38, 4, 1, 5, '#6b7682'); q.linie(38, 4, 44, 6, '#6b7682'); q.px(44, 7, '#f1c40f');
  });
  for (const x of [11, 21, 31]) { p.rect(x, 25, 2, 3, '#ffffff'); p.px(x + 1, 28, '#bfe2ff'); }
});
function windrad(q, x, yb, h) {
  q.rect(x, yb - h, 1, h + 1, '#e4e8ec').px(x + 1, yb - Math.floor(h / 2), '#b8c0c8');
  const hy = yb - h;
  q.rect(x - 1, hy - 1, 3, 2, '#ffffff');
  q.linie(x, hy, x, hy - 8, '#ffffff'); q.linie(x, hy, x + 7, hy + 4, '#ffffff'); q.linie(x, hy, x - 7, hy + 4, '#ffffff');
  q.px(x + 1, hy - 6, '#c8d0d8').px(x + 5, hy + 4, '#c8d0d8').px(x - 5, hy + 4, '#c8d0d8');
}
def('windpark', (p) => {
  fleck(p, 24, 24, 20, 5, '#7cc05a');
  obj(p, (q) => windrad(q, 34, 20, 12));
  obj(p, (q) => windrad(q, 12, 22, 12));
  obj(p, (q) => windrad(q, 24, 28, 15));
});
def('solarpark', (p) => {
  fleck(p, 24, 22, 21, 7, '#d8c890');
  obj(p, (q) => {
    for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) {
      const x = 4 + i * 14 + (2 - r) * 2, y = 11 + r * 6;
      q.poly([[x + 1, y], [x + 12, y], [x + 11, y + 4], [x, y + 4]], '#2a4a9a');
      q.rect(x + 1, y, 11, 1, '#6a9ae0');
      q.rect(x + 1 + 3, y + 1, 1, 3, '#8ab0f0').rect(x + 7, y + 1, 1, 3, '#8ab0f0');
      q.rect(x, y + 2, 12, 1, '#4a6ac0');
      q.rect(x + 3, y + 5, 1, 1, '#6b7682').rect(x + 9, y + 5, 1, 1, '#6b7682');
    }
  });
});

// ---------- Militär ----------
function pfahl(q, x, yb, h) { q.rect(x, yb - h + 1, 2, h, PAL.holz).px(x, yb - h + 1, PAL.holzH).px(x + 1, yb - h, PAL.holzD).px(x, yb - h, PAL.holz); q.px(x + 1, yb, PAL.holzD); }
def('fort', (p) => {
  fleck(p, 24, 22, 19, 7, '#8a7a50');
  obj(p, (q) => {
    // hintere Palisade
    for (let x = 8; x < 40; x += 2) pfahl(q, x, 15 - Math.round(Math.abs(x - 24) * 0.15), 7);
    haus(q, 19, 17, 10, 4, 3, PAL.holzH, '#5a3a1a', false);
  });
  obj(p, (q) => fahne(q, 30, 10, 9));
  obj(p, (q) => {
    // seitliche Palisaden
    for (let y = 14; y < 26; y += 2) { pfahl(q, 6 - Math.round((y - 14) * 0.25), y + 3, 7); pfahl(q, 40 + Math.round((y - 14) * 0.25), y + 3, 7); }
  });
  obj(p, (q) => {
    // vordere Palisade mit Tor
    for (let x = 4; x < 44; x += 2) if (x < 20 || x > 26) pfahl(q, x, 29, 8);
    q.rect(20, 22, 8, 8, '#4a2e14').rect(20, 22, 8, 1, PAL.holzD).rect(23, 22, 2, 8, PAL.holzD);
    // Wachtürmchen
    q.rect(17, 14, 4, 15, PAL.holz).rect(16, 13, 6, 2, PAL.holzD).rect(27, 14, 4, 15, PAL.holz).rect(26, 13, 6, 2, PAL.holzD);
    q.rect(17, 14, 1, 15, PAL.holzH).rect(27, 14, 1, 15, PAL.holzH);
  });
});
function bastion(q, x, yb, b, h) {
  q.rect(x, yb - h + 1, b, h, PAL.stein); q.rect(x, yb - h + 1, b, 1, PAL.steinH); q.rect(x + b - 2, yb - h + 2, 2, h - 1, PAL.steinD);
  for (let i = 0; i < b; i += 2) q.px(x + i, yb - h, PAL.stein);
  for (let y = yb - h + 3; y < yb; y += 3) for (let i = ((y >> 1) % 2) * 2; i < b - 2; i += 4) q.px(x + i, y, PAL.steinD);
}
def('festung', (p) => {
  fleck(p, 24, 23, 21, 7, '#7a7a60');
  obj(p, (q) => { bastion(q, 9, 18, 30, 7); bastion(q, 20, 12, 8, 9); q.rect(23, 7, 2, 3, '#22201e'); });
  obj(p, (q) => fahne(q, 24, 3, 7));
  obj(p, (q) => {
    // Eckbastionen vorn (spitz)
    q.poly([[2, 25], [8, 19], [14, 25], [8, 30]], PAL.stein); q.linie(2, 25, 8, 19, PAL.steinH); q.linie(8, 30, 14, 25, PAL.steinD);
    q.poly([[34, 25], [40, 19], [46, 25], [40, 30]], PAL.stein); q.linie(34, 25, 40, 19, PAL.steinH); q.linie(40, 30, 46, 25, PAL.steinD);
    bastion(q, 12, 28, 24, 8);
    q.rect(21, 23, 6, 6, '#22201e').rect(22, 22, 4, 1, '#22201e');
    q.rect(21, 23, 6, 1, PAL.holzD);
    q.px(8, 24, '#22201e').px(40, 24, '#22201e');
  });
});
def('bunkeranlage', (p) => {
  fleck(p, 24, 23, 21, 7, '#6a6a50');
  // Schützengraben
  p.linie(3, 20, 12, 17, '#3a3020').linie(12, 17, 20, 19, '#3a3020').linie(28, 18, 36, 16, '#3a3020').linie(36, 16, 45, 19, '#3a3020');
  p.linie(3, 21, 12, 18, '#2a2418').linie(12, 18, 20, 20, '#2a2418').linie(28, 19, 36, 17, '#2a2418').linie(36, 17, 45, 20, '#2a2418');
  obj(p, (q) => {
    q.ellipse(24, 17, 9, 5, PAL.beton); q.rect(14, 18, 21, 5, 'leer');
    q.rect(15, 17, 19, 6, PAL.beton); q.rect(15, 17, 19, 1, '#c8ccce'); q.rect(31, 17, 3, 6, PAL.betonD);
    q.rect(19, 19, 10, 2, '#22201e');
    q.ellipse(22, 13, 3, 1, '#c8ccce');
  });
  obj(p, (q) => fahne(q, 31, 13, 8));
  obj(p, (q) => {
    // Sandsäcke
    for (let i = 0; i < 7; i++) { q.ellipse(6 + i * 3, 27, 1.5, 1, PAL.khaki); q.px(5 + i * 3, 26, '#c8ba8a'); }
    for (let i = 0; i < 6; i++) { q.ellipse(7.5 + i * 3, 25, 1.5, 1, PAL.khaki); q.px(6.5 + i * 3, 24, '#c8ba8a'); }
    q.ellipse(38, 24, 6, 3.5, PAL.beton); q.rect(31, 25, 15, 4, 'leer'); q.rect(32, 24, 12, 3, PAL.beton); q.rect(34, 24, 7, 1, '#22201e'); q.rect(32, 21, 4, 1, '#c8ccce');
    q.linie(30, 23, 26, 23, PAL.stahlD);
  });
});
def('aussenposten', (p) => {
  fleck(p, 24, 25, 14, 4, '#7a6a48');
  obj(p, (q) => fahne(q, 31, 24, 12));
  obj(p, (q) => {
    // Feuerschale auf Dreibein
    q.linie(19, 28, 23, 19, PAL.holzD).linie(27, 28, 23, 19, PAL.holzD).linie(23, 28, 23, 19, PAL.holz);
    q.rect(19, 17, 9, 3, PAL.eisenD).rect(19, 17, 9, 1, PAL.eisen).rect(20, 20, 7, 1, PAL.stahlD);
    q.rect(20, 14, 7, 3, '#f39c12').rect(21, 12, 5, 2, '#f39c12').rect(22, 10, 3, 2, '#ffde7a').px(23, 8, '#ffde7a').px(21, 11, '#e04a1a').px(25, 11, '#e04a1a').rect(22, 14, 3, 2, '#ffde7a');
    q.px(19, 13, '#e04a1a').px(27, 13, '#e04a1a');
  });
  obj(p, (q) => { stapel(q, 10, 28, 2); q.ellipse(36, 27, 2, 1.3, PAL.stein); });
  for (const [x, y] of [[20, 5], [27, 4], [24, 2]]) p.px(x, y, '#ffde7a');
});
def('beobachtungsposten', (p) => {
  fleck(p, 24, 27, 13, 3, '#7a6a48');
  obj(p, (q) => {
    // Holzturm
    q.linie(17, 29, 21, 9, PAL.holz).linie(31, 29, 27, 9, PAL.holzD);
    q.linie(18, 29, 22, 9, PAL.holzH).linie(30, 29, 26, 9, PAL.holzD);
    for (let y = 13; y < 29; y += 5) q.rect(19 + Math.round((29 - y) * 0.1) - 1, y, 12 - Math.round((29 - y) * 0.2) + 2, 1, PAL.holzD);
    q.linie(20, 13, 29, 18, PAL.holzD).linie(28, 13, 19, 23, PAL.holzD);
    q.rect(17, 7, 14, 3, PAL.holz).rect(17, 7, 14, 1, PAL.holzH);
    q.rect(18, 4, 1, 3, PAL.holzD).rect(29, 4, 1, 3, PAL.holzD);
    for (let k = 0; k < 3; k++) q.rect(16 + k, 3 - k, 16 - 2 * k, 1, k ? '#6b4a2a' : '#4a3018');
    // Fernrohr
    q.linie(24, 6, 29, 4, '#b08a3e');
  });
  obj(p, (q) => fahne(q, 30, 10, 8));
});
def('radarstation', (p) => {
  fleck(p, 24, 26, 19, 4, '#7a7a68');
  obj(p, (q) => {
    // Gittermast
    q.linie(18, 26, 22, 12, PAL.stahl).linie(28, 26, 24, 12, PAL.stahlD);
    for (let y = 14; y < 26; y += 4) { q.rect(19 + Math.round((26 - y) * 0.28) - 1, y, 10 - Math.round((26 - y) * 0.56) + 2, 1, PAL.stahlD); }
    q.linie(20, 18, 26, 22, PAL.stahl).linie(26, 18, 20, 22, PAL.stahl);
    // Schüssel
    q.ellipse(23, 7, 9, 5, '#e8ecf0'); q.ellipse(24, 6, 7, 3.5, '#c8d0d8'); q.ellipse(25, 5, 4, 2, '#a8b0b8');
    q.linie(23, 7, 30, 1, PAL.stahlD); q.px(30, 1, PAL.rot);
    q.rect(22, 11, 3, 2, PAL.stahl);
  });
  obj(p, (q) => { q.rect(32, 20, 11, 7, '#c8ccce').rect(32, 20, 11, 1, '#e4e8ea').rect(40, 20, 3, 7, PAL.betonD).rect(34, 22, 2, 2, PAL.glas).rect(37, 23, 2, 4, '#3a3a40'); fahne(q, 42, 19, 8); });
  obj(p, (q) => { q.rect(6, 23, 8, 5, PAL.tarn).rect(6, 23, 8, 1, '#8a9a5a').rect(8, 25, 3, 3, '#3a3a40'); });
});
/** Kleine Quadrocopter-Drohne (7x3) mit blauem Licht. */
function drohne(q, x, y) {
  q.px(x - 3, y, '#dfe8f0').px(x - 2, y, '#dfe8f0').px(x + 2, y, '#dfe8f0').px(x + 3, y, '#dfe8f0');
  q.rect(x - 2, y + 1, 5, 1, '#3a4458'); q.rect(x - 1, y, 3, 1, '#3a4458'); q.px(x, y + 1, '#6a7a90');
  q.px(x, y + 2, '#5b8cff');
}
// KI-Zeitalter: Turm mit Drohnen-Landeplattform
def('drohnenwarte', (p) => {
  fleck(p, 24, 26, 17, 4, '#6a6e66');
  obj(p, (q) => {
    // schlanker Turm
    q.poly([[20, 28], [28, 28], [26, 11], [22, 11]], '#dfe6ea');
    q.poly([[25, 28], [28, 28], [26, 11], [25, 11]], '#aab4bc');
    q.rect(21, 28, 7, 1, '#8a96a2');
    for (const y of [15, 19, 23]) { q.rect(23, y, 2, 1, '#7ec4f0'); q.px(25, y, '#4a86c8'); }
    q.rect(22, 25, 3, 3, '#3a4250');
    // Landeplattform mit Markierung
    q.ellipse(24, 10, 11, 2.5, '#6b7682');
    q.ellipse(24, 9, 11, 2, '#c8d0d8');
    q.rect(14, 9, 21, 1, '#dfe6ea');
    q.ellipse(24, 9, 4, 1, '#f1c40f'); q.ellipse(24, 9, 3, 0.5, '#c8d0d8'); q.px(24, 9, '#f1c40f');
    for (const x of [13, 35]) q.px(x, 10, '#5b8cff');
  });
  obj(p, (q) => drohne(q, 24, 5));
  obj(p, (q) => drohne(q, 8, 7));
  obj(p, (q) => drohne(q, 40, 3));
  obj(p, (q) => {
    // Sensorkuppel und Ladestation
    q.rect(33, 21, 9, 7, '#dfe6ea').rect(33, 21, 9, 1, '#f4f8fa').rect(39, 21, 3, 7, '#aab4bc');
    q.ellipse(37, 20, 3, 2.5, '#eef2f4'); q.px(36, 18, '#ffffff'); q.px(37, 17, '#5b8cff');
    q.rect(34, 24, 3, 2, '#7ec4f0');
  });
  obj(p, (q) => fahne(q, 10, 27, 10));
});
def('leuchtturm_feld', (p) => {
  obj(p, (q) => {
    felsen(q, 24, 29, 15, 4, '#7a756c');
    q.poly([[18, 27], [30, 27], [28, 8], [20, 8]], PAL.weiss);
    for (const y of [10, 17, 24]) q.poly([[20 - (y - 8) * 0.1, y], [28 + (y - 8) * 0.1, y], [28 + (y + 3 - 8) * 0.1, y + 3], [20 - (y + 3 - 8) * 0.1, y + 3]], '#d42a1a');
    q.poly([[26, 27], [30, 27], [28, 8], [26, 8]], dunkel(PAL.weiss, 0.12));
    for (const y of [10, 17, 24]) q.rect(26, y, 3, 4, '#a01a10');
    q.rect(18, 7, 12, 1, '#3a3a3a');
    q.rect(20, 3, 8, 4, '#fff27a').rect(21, 3, 1, 4, '#3a3a3a').rect(26, 3, 1, 4, '#3a3a3a');
    q.rect(19, 2, 10, 1, '#d42a1a').rect(21, 1, 6, 1, '#d42a1a').rect(23, 0, 2, 1, '#3a3a3a');
    q.rect(23, 22, 2, 5, '#4a2e14');
  });
  p.linie(19, 5, 4, 2, '#fff6a0'); p.linie(19, 5, 4, 8, '#fff6a0'); p.linie(29, 5, 44, 2, '#fff6a0'); p.linie(29, 5, 44, 8, '#fff6a0');
});
def('bruecke', (p) => {
  obj(p, (q) => {
    q.rect(2, 12, 44, 16, PAL.stein);
    q.ellipse(24, 31, 15, 13, 'leer');
    q.rect(2, 10, 44, 2, '#b8b2a6').rect(2, 12, 44, 1, PAL.steinH);
    for (let x = 2; x < 46; x += 3) q.px(x, 9, '#b8b2a6');
    q.rect(2, 13, 1, 15, PAL.steinH);
    for (let y = 15; y < 28; y += 3) for (let x = 3 + (y % 2) * 2; x < 45; x += 4) if (q.hole(x, y)) q.px(x, y, PAL.steinD);
    for (let a = 0; a <= 14; a++) { const ang = Math.PI + a * Math.PI / 14; const x = Math.round(24 + Math.cos(ang) * 16), y = Math.round(31 + Math.sin(ang) * 14); if (q.hole(x, y)) q.px(x, y, '#c9c4ba'); }
    q.rect(43, 13, 3, 15, PAL.steinD);
  });
});
def('kanal', (p) => {
  obj(p, (q) => {
    q.poly([[2, 18], [46, 14], [46, 24], [2, 28]], PAL.stein);
    q.poly([[2, 19], [46, 15], [46, 22], [2, 26]], PAL.wasser);
    q.linie(2, 19, 46, 15, PAL.wasserH);
    q.linie(2, 18, 46, 14, PAL.steinH);
    for (let x = 4; x < 46; x += 4) { q.px(x, 18 - Math.round(x / 11), PAL.steinD); q.px(x + 1, 27 - Math.round(x / 11), PAL.steinD); }
  });
  wellen(p, [[8, 22, 5], [32, 19, 5]]);
  obj(p, (q) => {
    // Schleusentore
    q.rect(22, 13, 2, 13, PAL.holz).rect(22, 13, 1, 13, PAL.holzH); q.rect(26, 12, 2, 13, PAL.holzD);
    q.rect(20, 11, 10, 2, PAL.holzD).rect(20, 11, 10, 1, PAL.holz);
    q.rect(21, 9, 1, 2, PAL.eisenD).rect(28, 9, 1, 2, PAL.eisenD).linie(17, 10, 21, 9, PAL.holzD);
  });
});

// ---------- Weltraum-Verbesserungen (Mond, Mars, Eismond, Asteroiden) ----------
const RAUM = { weiss: '#e8eef2', weissH: '#ffffff', weissD: '#aab4bc', metall: '#8a96a2', metallD: '#5a6470', dunkel: '#2e3440', glas: '#7ec4f0', glasH: '#d8f2ff', glasD: '#3a78b0', licht: '#ffe680', blau: '#5b8cff', rot: '#ff5a4a' };
/** Glaskuppel auf Sockelring; (cx, yb) = Mitte der Unterkante. innen(q) zeichnet den Kuppelinhalt (wird auf die Glasfläche beschnitten). */
function kuppel(q, cx, yb, rx, ry, innen) {
  const k = new Pinsel(q.w, q.h);
  if (innen) innen(k);
  const drin = (x, y) => { const nx = (x - cx) / (rx + 0.5), ny = (yb - y) / (ry + 0.5); return y <= yb && nx * nx + ny * ny <= 1; };
  for (let y = yb - ry - 1; y <= yb; y++) for (let x = cx - rx - 1; x <= cx + rx + 1; x++) {
    if (!drin(x, y)) continue;
    const nx = (x - cx) / (rx + 0.5);
    const rand = !drin(x - 1, y) || !drin(x + 1, y) || !drin(x, y - 1);
    let c;
    if (rand) c = nx < -0.2 ? '#d4f0ff' : nx < 0.5 ? '#94d0f4' : '#5a9acb';
    else {
      // Inhalt scheint durch das leicht blau getönte Glas, rechte Seite liegt im Schatten
      c = mische(k.hole(x, y) || '#24506e', '#7cc8f0', 0.22);
      if (nx > 0.45) c = dunkel(c, 0.18);
    }
    q.px(x, y, c);
  }
  // Glasstreben (Meridiane), heller über dem Inhalt
  for (const t of [-0.5, 0.5]) for (let y = yb - ry; y < yb; y++) {
    const ny = (yb - y) / (ry + 0.5), x = Math.round(cx + t * rx * Math.sqrt(Math.max(0, 1 - ny * ny)));
    if (drin(x - 1, y) && drin(x + 1, y) && drin(x, y - 1)) q.px(x, y, mische(q.hole(x, y), '#ffffff', 0.35));
  }
  // Glanzlicht oben links
  for (let i = 0; i <= 5; i++) {
    const a = Math.PI * 1.14 + i * 0.08, x = Math.round(cx + Math.cos(a) * (rx * 0.68)), y = Math.round(yb + Math.sin(a) * (ry * 0.68));
    if (drin(x, y)) q.px(x, y, i === 0 || i === 5 ? '#c8ecff' : '#ffffff');
  }
  // Sockelring mit Spielerfarbe und Positionslichtern
  q.rect(cx - rx - 1, yb + 1, 2 * rx + 3, 2, RAUM.weissD).rect(cx - rx - 1, yb + 1, 2 * rx + 3, 1, RAUM.weiss);
  q.rect(cx - rx + 1, yb + 2, 2 * rx - 1, 1, 'S');
  q.px(cx - rx - 1, yb + 2, RAUM.licht).px(cx + rx + 1, yb + 2, RAUM.licht);
}
/** Gitter-Förderturm aus Stahl mit Seilrad und Warnlicht; (x, yb) = linker Fuß. */
function gitterturm(q, x, yb, b, h, farbe = RAUM.metall) {
  q.linie(x, yb, x + 2, yb - h, hell(farbe, 0.25)).linie(x + b, yb, x + b - 2, yb - h, dunkel(farbe, 0.2));
  for (let y = yb - h + 3; y < yb; y += 4) { const e = Math.round((yb - y) / h * 2); q.rect(x + 2 - e + 1, y, b - 4 + 2 * e - 1, 1, dunkel(farbe, 0.3)); q.linie(x + 2 - e + 1, y, x + b - 2 + e - 1, Math.min(yb, y + 4), farbe); }
  q.kreis(x + b / 2, yb - h - 1, 2.2, '#f0a020'); q.kreis(x + b / 2, yb - h - 1, 0.9, 'leer'); q.px(Math.round(x + b / 2), yb - h - 1, RAUM.dunkel);
  q.rect(Math.round(x + b / 2), yb - h + 1, 1, h - 4, '#3a3a40');
  q.px(Math.round(x + b / 2), yb - h - 4, RAUM.rot);
}
/** Kastenmodul mit Fensterband (Halle/Schleuse). */
function modul(q, x, yb, b, h, c = RAUM.weiss) {
  q.rect(x, yb - h + 1, b, h, c).rect(x, yb - h + 1, b, 1, hell(c, 0.4)).rect(x + b - 2, yb - h + 2, 2, h - 1, dunkel(c, 0.25));
  for (let i = x + 1; i < x + b - 2; i += 3) q.rect(i, yb - h + 3, 2, 1, RAUM.licht);
}
/** Raumschaufel-Lore mit Gesteinsladung. */
function raumlore(q, x, yb, ladung) {
  q.rect(x, yb - 3, 7, 3, RAUM.metall).rect(x, yb - 3, 7, 1, '#c8d0d8').rect(x + 5, yb - 2, 2, 2, RAUM.metallD);
  q.rect(x + 1, yb - 5, 5, 2, ladung).px(x + 2, yb - 6, hell(ladung, 0.2)).px(x + 3, yb - 5, hell(ladung, 0.3)).px(x + 5, yb - 4, dunkel(ladung, 0.3));
  q.px(x + 1, yb, RAUM.dunkel).px(x + 5, yb, RAUM.dunkel);
  q.px(x + 6, yb - 3, RAUM.blau);
}
const MONDGRAU = '#9e9ea8';

def('mondmine', (p) => {
  fleck(p, 24, 27, 21, 3, '#7c7c86');
  obj(p, (q) => {
    // Mondgestein mit Kraternarben
    felsen(q, 11, 27, 9, 7, MONDGRAU);
    q.px(5, 19, '#d8d8e0').px(7, 17, '#d8d8e0').px(15, 22, '#6a6a74').px(16, 19, '#6a6a74');
    q.ellipse(10, 17, 2, 1, '#6a6a74'); q.px(9, 16, '#c8c8d0').px(11, 18, '#c8c8d0');
  });
  obj(p, (q) => {
    // Stollen mit Leuchtrahmen
    q.rect(7, 22, 6, 5, '#16181f');
    q.rect(6, 21, 8, 1, RAUM.weiss).rect(6, 22, 1, 5, RAUM.weiss).rect(13, 22, 1, 5, RAUM.weissD);
    q.px(8, 21, RAUM.licht).px(11, 21, RAUM.licht);
  });
  obj(p, (q) => gitterturm(q, 36, 26, 9, 21));
  obj(p, (q) => kuppel(q, 25, 24, 9, 8, (k) => {
    // Kuppelhalle: warm beleuchtete Werkhalle mit Brecher und Erzhaufen
    k.rect(15, 16, 21, 9, '#4a3a30');
    k.rect(15, 21, 21, 4, '#c88a3a').rect(15, 21, 21, 1, '#f0c060');
    k.rect(25, 17, 5, 5, '#3a3e46').rect(26, 18, 3, 1, '#ffd060').rect(29, 15, 1, 3, '#3a3e46');
    k.ellipse(20, 22, 3, 1.5, '#6a6a74'); k.px(19, 21, '#b0b0ba').px(21, 21, '#e0c070');
    for (const x of [18, 23, 32]) k.px(x, 17, '#fff2c0');
  }));
  schienen(p, 1, 17, 29);
  obj(p, (q) => raumlore(q, 2, 29, '#8a8a94'));
});

def('heliumextraktor', (p) => {
  fleck(p, 24, 27, 21, 3, '#7c7c86');
  // Fahrspuren im Staub hinter dem Fahrzeug
  for (let x = 2; x < 16; x += 2) { p.px(x, 29, '#66666f'); p.px(x + 1, 30, '#66666f'); }
  obj(p, (q) => {
    // Sammelstation hinten links: zwei gelbe Kugeltanks auf Stelzen
    for (const [cx, r, yb] of [[8, 5, 19], [16, 3, 17]]) {
      q.rect(cx - 2, yb, 1, 5, RAUM.metallD).rect(cx + 2, yb, 1, 5, RAUM.metallD);
      q.kreis(cx, yb - r, r, '#c89a18');
      q.ellipse(cx - 0.5, yb - r - 0.5, r - 0.8, r - 0.8, '#f2d34a');
      q.ellipse(cx - 1.4, yb - r - 1.4, r * 0.4, r * 0.35, '#fff0a0');
      q.px(Math.round(cx - r * 0.55), Math.round(yb - r * 1.55), '#ffffff');
      q.rect(cx - r, yb - r, 2 * r + 1, 1, '#a87a10');
    }
    q.linie(11, 21, 15, 19, RAUM.metall);
  });
  obj(p, (q) => {
    // Erntefahrzeug: Kettenlaufwerk, weißer Rumpf, gelbe Helium-Tanks
    q.rect(14, 25, 20, 4, '#3a3e46').rect(14, 25, 20, 1, '#5a606a');
    for (let x = 15; x < 33; x += 3) q.px(x, 27, '#8a909a');
    q.px(13, 26, '#3a3e46').px(13, 27, '#3a3e46').px(34, 26, '#3a3e46').px(34, 27, '#3a3e46');
    q.rect(15, 18, 15, 7, RAUM.weiss).rect(15, 18, 15, 1, RAUM.weissH).rect(28, 19, 2, 6, RAUM.weissD);
    q.rect(16, 22, 11, 1, 'S').rect(16, 23, 11, 1, 'S-');
    // liegende Tanks auf dem Rücken
    q.rect(16, 14, 11, 4, '#e8c030');
    q.rect(16, 14, 11, 1, '#fff0a0').rect(16, 15, 11, 1, '#f2d34a').rect(16, 17, 11, 1, '#b8900a');
    q.rect(21, 14, 1, 4, '#a87a10');
    q.px(15, 15, RAUM.metall).px(15, 16, RAUM.metall).px(27, 15, RAUM.metall).px(27, 16, RAUM.metall);
    // Kanzel mit Fenster
    q.rect(28, 14, 4, 5, RAUM.weiss).rect(29, 15, 3, 2, RAUM.glas).px(29, 15, RAUM.glasH);
    q.px(30, 12, RAUM.rot).px(30, 13, RAUM.metall);
    // Ausleger mit Siebtrommel vorn
    q.linie(31, 20, 36, 22, RAUM.metallD).linie(31, 21, 36, 23, RAUM.metall);
    q.kreis(38, 25, 3.6, '#5a6470'); q.kreis(38, 25, 2.6, '#9aa5b1'); q.kreis(37.5, 24.5, 1.2, '#c8d0d8');
    for (const [dx, dy] of [[-3, -2], [3, -2], [-3, 2], [3, 2], [0, -4], [0, 4], [-4, 0], [4, 0]]) q.px(38 + dx, 25 + dy, '#3a3e46');
    q.px(38, 25, '#3a3e46');
  });
  // aufgewirbelter Mondstaub vor der Trommel (ohne Umriss)
  for (const [x, y, c] of [[43, 27, '#d8d8de'], [44, 25, '#c4c4cc'], [45, 28, '#b0b0b8'], [42, 29, '#c4c4cc'], [44, 23, '#b0b0b8'], [46, 26, '#d8d8de'], [41, 21, '#c4c4cc']]) p.px(x, y, c);
});

def('marsmine', (p) => {
  fleck(p, 24, 27, 20, 3, '#7a3820');
  obj(p, (q) => {
    // roter Fels mit Schichtbändern
    felsen(q, 31, 27, 13, 9, '#a8502e');
    for (const [x, y, l] of [[22, 21, 5], [30, 16, 6], [36, 22, 5]]) q.rect(x, y, l, 1, '#c86a40');
    for (const [x, y, l] of [[25, 24, 4], [38, 19, 3]]) q.rect(x, y, l, 1, '#7a3a22');
    q.px(28, 14, '#e08a5a').px(26, 15, '#e08a5a');
  });
  obj(p, (q) => {
    // Stolleneingang mit Druckschleuse
    q.rect(31, 21, 7, 6, '#1a1210');
    q.rect(30, 20, 9, 1, RAUM.weiss).rect(30, 21, 1, 6, RAUM.weiss).rect(38, 21, 1, 6, RAUM.weissD);
    q.px(32, 20, '#f0a020').px(36, 20, '#f0a020');
  });
  obj(p, (q) => {
    // Bohrgerüst mit Bohrgestänge
    q.linie(5, 27, 9, 4, '#e8a030').linie(17, 27, 13, 4, '#b07018');
    q.linie(6, 27, 10, 4, '#f0b848');
    for (let y = 9; y < 27; y += 5) { const e = Math.round((y - 4) / 23 * 4); q.rect(9 - e, y, 5 + 2 * e, 1, '#b07018'); q.linie(9 - e, y, 13 + e, Math.min(27, y + 5), '#d8902a'); }
    q.rect(8, 3, 7, 2, RAUM.weiss).rect(8, 3, 7, 1, RAUM.weissH);
    q.rect(11, 5, 1, 21, '#4a4e58').rect(10, 22, 3, 4, RAUM.metall).px(10, 22, '#c8d0d8');
    q.px(11, 1, RAUM.rot).rect(11, 2, 1, 1, RAUM.metall);
  });
  obj(p, (q) => modul(q, 18, 27, 9, 6));
  obj(p, (q) => { q.rect(19, 18, 1, 4, RAUM.metallD); q.rect(19, 16, 4, 2, 'S').rect(19, 17, 4, 1, 'S-'); });
  schienen(p, 26, 46, 29);
  obj(p, (q) => raumlore(q, 38, 29, '#b05a34'));
});

/** Treibender Felsbrocken (für den Asteroidenbohrer). */
function asteroid(q, cx, cy, rx, ry) {
  q.ellipse(cx, cy, rx, ry, '#6e6a72');
  q.ellipse(cx - 3, cy - 2, rx * 0.6, ry * 0.55, '#6e6a72');
  q.ellipse(cx + 4, cy + 1, rx * 0.55, ry * 0.6, '#6e6a72');
  q.ellipse(cx - 2, cy - 2, rx * 0.55, ry * 0.5, '#94929c');
  q.ellipse(cx - 4, cy - 3, rx * 0.3, ry * 0.25, '#c8c6cc');
  q.ellipse(cx + 5, cy + 2.5, rx * 0.4, ry * 0.35, '#4a4852');
  for (const [x, y] of [[cx + 2, cy - 2], [cx - 5, cy + 2], [cx + 6, cy - 1]]) q.px(x, y, '#4a4852').px(x + 1, y + 1, '#94929c');
  q.px(cx - 1, cy + 1, '#e0c070').px(cx, cy + 2, '#a07a3a').px(cx + 3, cy + 3, '#a8c4d4');
}
def('asteroidenbohrer', (p) => {
  // Schatten des treibenden Brockens weit unten
  p.ellipse(20, 29, 13, 1.6, '#4a403a'); p.ellipse(19, 29, 8, 1, '#3e3530');
  obj(p, (q) => asteroid(q, 18, 16, 13, 9));
  obj(p, (q) => {
    // Bohrmodul haftet rechts am Felsen: Bohrkopf steckt im Gestein
    q.poly([[30, 12], [30, 18], [25, 15]], '#c8d0d8'); q.linie(30, 12, 25, 15, '#ffffff');
    for (const [x, y] of [[28, 13], [27, 15], [29, 16], [26, 15]]) q.px(x, y, '#6b7682');
    q.rect(31, 11, 9, 9, RAUM.weiss).rect(31, 11, 9, 1, RAUM.weissH).rect(38, 12, 2, 8, RAUM.weissD);
    q.rect(32, 13, 5, 1, RAUM.glas).px(32, 13, RAUM.glasH);
    q.rect(32, 17, 6, 1, 'S').rect(32, 18, 6, 1, 'S-');
    // Haltekrallen
    q.linie(31, 11, 27, 8, RAUM.metall).linie(31, 19, 27, 22, RAUM.metall);
    q.px(26, 8, RAUM.metallD).px(26, 22, RAUM.metallD);
    // Solarflügel
    q.rect(41, 5, 5, 6, '#2a4a9a').rect(41, 5, 5, 1, '#6a9ae0').rect(43, 6, 1, 5, '#4a6ac0');
    q.rect(41, 20, 5, 6, '#2a4a9a').rect(41, 20, 5, 1, '#6a9ae0').rect(43, 21, 1, 5, '#4a6ac0');
    q.rect(39, 10, 4, 1, RAUM.metall).rect(39, 20, 4, 1, RAUM.metall);
    q.px(35, 9, RAUM.metall).px(35, 8, RAUM.rot);
    // Ladebehälter mit Erz
    q.rect(33, 21, 5, 3, RAUM.metall).rect(33, 21, 5, 1, '#c8d0d8').px(34, 20, '#e0c070').px(36, 20, '#a8c4d4');
  });
  // Funken an der Bohrstelle (ohne Umriss)
  for (const [x, y, c] of [[25, 12, '#fff2a0'], [24, 10, '#ffc040'], [26, 9, '#ff8a20'], [24, 18, '#ffc040'], [23, 20, '#ff8a20'], [26, 19, '#fff2a0'], [22, 14, '#ffe680'], [25, 15, '#ffffff']]) p.px(x, y, c);
});

def('eisfoerderung', (p) => {
  fleck(p, 24, 27, 21, 3, '#a8cce0');
  // Schmelzwasserbecken und Risse im Eis
  p.ellipse(13, 27, 7, 2, '#3d7fc4'); p.ellipse(12, 27, 5, 1, '#5aa0e0'); p.rect(9, 27, 3, 1, '#bfe2ff');
  p.linie(30, 30, 36, 28, '#7aa8c8').linie(36, 28, 40, 30, '#7aa8c8');
  obj(p, (q) => {
    // Bohrturm mit Bohrkern im Eis
    q.linie(28, 27, 31, 6, RAUM.metall).linie(38, 27, 35, 6, RAUM.metallD);
    for (let y = 10; y < 27; y += 5) { const e = Math.round((y - 6) / 21 * 3); q.rect(31 - e, y, 5 + 2 * e, 1, RAUM.metallD); }
    q.rect(30, 4, 7, 2, RAUM.weiss).rect(30, 4, 7, 1, RAUM.weissH).px(33, 2, RAUM.rot).px(33, 3, RAUM.metall);
    // gezogener Bohrkern (Eiszylinder)
    q.rect(32, 9, 3, 14, '#d8f0fc').rect(32, 9, 1, 14, '#ffffff').rect(34, 9, 1, 14, '#8cc0e0');
    for (const y of [12, 16, 20]) q.rect(32, y, 3, 1, '#a8d8f0');
    q.rect(31, 23, 5, 4, '#3a3e46').rect(31, 23, 5, 1, '#5a606a');
  });
  obj(p, (q) => {
    // Schmelzanlage: Halle mit rot glühendem Schmelzfenster und Wassertank
    modul(q, 15, 27, 12, 8);
    q.rect(17, 24, 3, 2, '#ff7a3a').px(17, 24, '#ffd07a');
    tank(q, 9, 23, 5, 7, '#7ab0d8'); q.rect(9, 20, 5, 1, '#3d7fc4');
    q.linie(14, 19, 15, 20, RAUM.metall);
    q.linie(27, 22, 30, 22, RAUM.metall);
  });
  // Dampfwolken (ohne Umriss)
  for (const [x, y, rr] of [[22, 15, 1.6], [24, 12, 2.2], [22, 8, 2.6], [25, 5, 1.8]]) { p.ellipse(x + 0.5, y + 0.5, rr, rr * 0.8, '#8aa2b6'); p.ellipse(x, y, rr, rr * 0.8, '#d8e4ec'); p.ellipse(x - 0.4, y - 0.4, rr - 0.6, rr * 0.8 - 0.6, '#ffffff'); }
});

/** Pflanzreihen und Lichtleisten für die Kuppelfarm. */
function beete(k, cx, yb, rx, ry, lila) {
  k.rect(cx - rx, yb - ry, 2 * rx + 1, ry + 1, '#1e3a2a');
  for (let r = 0; r < 3; r++) {
    const y = yb - 1 - r * 2;
    for (let x = cx - rx; x <= cx + rx; x++) k.px(x, y, (x + r) % 3 ? '#4cc23a' : '#2f8a2a');
    for (let x = cx - rx + (r % 2); x <= cx + rx; x += 2) k.px(x, y - 1, (x + r) % 4 ? '#86ea5a' : '#3a9a30');
  }
  k.rect(cx - rx, yb, 2 * rx + 1, 1, '#5a3a22');
  // Lichtreihe unter dem Dach
  for (let x = cx - rx + 2; x <= cx + rx - 2; x += 2) k.px(x, yb - ry + 2, lila ? '#ff9af0' : '#fff6c0');
}
def('kuppelfarm', (p) => {
  fleck(p, 24, 27, 21, 3, '#6e6e78');
  obj(p, (q) => {
    // Versorgungsgänge zwischen den Kuppeln
    q.rect(14, 23, 22, 3, RAUM.weissD).rect(14, 23, 22, 1, RAUM.weiss);
  });
  obj(p, (q) => kuppel(q, 34, 23, 9, 9, (k) => beete(k, 34, 23, 9, 9, true)));
  obj(p, (q) => kuppel(q, 12, 24, 8, 8, (k) => beete(k, 12, 24, 8, 8, false)));
  obj(p, (q) => kuppel(q, 24, 27, 7, 6, (k) => beete(k, 24, 27, 7, 6, false)));
  obj(p, (q) => { q.rect(44, 18, 1, 9, RAUM.metallD); q.px(44, 17, RAUM.rot); q.rect(2, 21, 1, 6, RAUM.metallD); q.px(2, 20, RAUM.blau); });
});

// ---------- Wege (nur Symbole 16x16) ----------
function weg(id, zeichne) { definiere('verbesserung', id, { w: 16, h: 16, zeichne: (p) => { zeichne(p); rand(p); } }); }
weg('pfad', (p) => {
  bez(p, [3, 14], [2, 7], [8, 7], 1.6, 1.3, '#b08a5a');
  bez(p, [8, 7], [14, 7], [12, 1.5], 1.3, 1, '#b08a5a');
  p.px(4, 11, '#8a6a40').px(6, 8, '#8a6a40').px(11, 5, '#8a6a40').px(3, 9, '#d0aa78').px(9, 6, '#d0aa78');
  p.px(1, 4, '#5aa84f').px(2, 3, '#5aa84f').px(13, 11, '#5aa84f').px(14, 12, '#3d7f38');
});
weg('strasse', (p) => {
  p.poly([[2, 14], [7, 1], [10, 1], [14, 14]], '#b8a888');
  p.linie(2, 14, 7, 1, '#8a7a5a').linie(14, 14, 10, 1, '#8a7a5a');
  for (const [x, y] of [[6, 10], [9, 6], [10, 12], [8, 3], [5, 13]]) p.px(x, y, '#9a8a6a');
  for (const [x, y] of [[7, 7], [11, 9], [8, 12]]) p.px(x, y, '#d8ccb0');
});
weg('pflasterstrasse', (p) => {
  p.poly([[2, 14], [7, 1], [10, 1], [14, 14]], '#6a6862');
  for (let y = 2; y < 14; y += 2) {
    const l = 7 - (y - 1) * 5 / 13, r = 10 + (y - 1) * 4 / 13;
    for (let x = Math.ceil(l) + ((y >> 1) % 2); x < r; x += 2) p.rect(x, y, 1, 1, '#a9a49a').px(x, y + 1, '#8a857a');
  }
  p.linie(2, 14, 7, 1, '#c9c4ba').linie(14, 14, 10, 1, '#c9c4ba');
});
weg('eisenbahn', (p) => {
  for (let y = 2; y <= 13; y += 2) p.rect(3 + Math.round((13 - y) * 0.15), y, 10 - Math.round((13 - y) * 0.3), 1, PAL.holz);
  p.linie(5, 14, 7, 1, '#8a96a2').linie(11, 14, 9, 1, '#8a96a2');
  p.linie(6, 14, 8, 1, '#c8d0d8').linie(12, 14, 10, 1, '#5d6a73');
});
weg('autobahn', (p) => {
  p.poly([[2, 14], [6, 1], [10, 1], [14, 14]], '#3e4248');
  p.linie(2, 14, 6, 1, "#f4f1ea").linie(14, 14, 10, 1, '#f4f1ea');
  for (let y = 2; y < 14; y += 4) p.rect(8, y, 1, 2, '#f1c40f');
  p.px(4, 9, '#5a6068').px(12, 6, '#5a6068');
});
weg('magnetbahn', (p) => {
  // schlanker weißer Fahrweg ohne Schwellen und Räder, leuchtendes Magnetband in der Mitte
  p.poly([[3, 14], [7, 1], [9, 1], [13, 14]], '#dfe6ee');
  p.linie(3, 14, 7, 1, '#8a96a8').linie(13, 14, 9, 1, '#6a768a');
  p.linie(5, 14, 8, 1, '#f6fafc');
  p.linie(8, 14, 8, 1, '#4fd0f0');
  for (let y = 2; y < 14; y += 3) p.px(8, y, '#e0fcff');
  p.linie(10, 14, 8, 2, '#b4bed0');
  p.px(2, 14, '#5b8cff').px(14, 14, '#5b8cff');
});

// KI-Zeitalter: Bodenstation (Antennenschüsseln) und Entsalzungsanlage
def('bodenstation', (p) => {
  fleck(p, 24, 24, 20, 6, '#8a8e7a');
  const schuessel = (q, cx, cy, r) => {
    q.rect(cx - 1, cy + 2, 3, Math.round(r) + 3, '#a8b0b8');
    q.ellipse(cx, cy, r, r * 0.75, '#f0f3f6'); q.ellipse(cx + 1, cy - 0.5, r - 1.6, r * 0.5, '#c8d0d8');
    q.linie(cx, cy, cx + Math.round(r * 0.6), cy - Math.round(r * 0.8), '#6b7682'); q.px(cx + Math.round(r * 0.6), cy - Math.round(r * 0.8) - 1, '#5b8cff');
  };
  obj(p, (q) => schuessel(q, 15, 12, 8));
  obj(p, (q) => schuessel(q, 35, 16, 5.5));
  obj(p, (q) => { q.rect(26, 22, 10, 6, '#dfe6ea').rect(26, 22, 10, 1, '#f4f8fa').rect(33, 22, 3, 6, '#aab4bc').rect(28, 24, 3, 2, '#7ec4f0'); q.px(29, 21, '#5b8cff'); });
  obj(p, (q) => { q.rect(4, 24, 6, 4, '#dfe6ea').rect(4, 24, 6, 1, '#f4f8fa').rect(5, 25, 2, 2, '#7ec4f0'); });
});
def('entsalzungsanlage', (p) => {
  wellen(p, [[1, 26, 7], [38, 28, 7]]);
  fleck(p, 24, 22, 19, 6, '#c8c0a0');
  // Becken mit Wasser
  obj(p, (q) => { q.rect(5, 18, 14, 7, '#dfe6ea'); q.rect(6, 19, 12, 5, '#4ab8e8'); q.rect(6, 19, 12, 1, '#bfefff'); q.px(9, 21, '#bfefff').px(14, 22, '#bfefff'); });
  // Hallen mit Rohrleitung
  obj(p, (q) => { q.rect(22, 12, 14, 13, '#eef2f4'); q.rect(22, 12, 14, 1, '#ffffff'); q.rect(33, 12, 3, 13, '#b4bec8'); for (let x = 24; x < 33; x += 3) q.rect(x, 15, 2, 6, '#7ec4f0'); q.rect(26, 21, 4, 4, '#3a4250'); });
  obj(p, (q) => { q.rect(18, 20, 5, 2, '#a8b0b8'); q.rect(18, 20, 5, 1, '#d0d6dc'); q.rect(36, 18, 8, 2, '#a8b0b8'); q.rect(43, 18, 2, 8, '#a8b0b8'); });
  // Wassertank und grüne Pflanzen (das Ergebnis)
  obj(p, (q) => { tank(q, 38, 26, 6, 7, '#dfe6ea'); });
  obj(p, (q) => { busch(q, 8, 28, '#3d8f3a'); busch(q, 14, 29, '#4fa84a'); busch(q, 20, 28, '#3d8f3a'); });
});
def('geothermiekraftwerk', (p) => {
  fleck(p, 24, 24, 19, 6, '#8a7a68');
  obj(p, (q) => { q.rect(10, 16, 16, 11, '#eef2f4'); q.rect(10, 16, 16, 1, '#ffffff'); q.rect(23, 16, 3, 11, '#b4bec8'); q.rect(12, 19, 9, 1, '#f2a33a'); q.rect(14, 22, 4, 5, '#3a4250'); });
  obj(p, (q) => { tank(q, 30, 27, 6, 9, '#dfe6ea'); });
  obj(p, (q) => { q.rect(28, 8, 3, 12, '#c8ccd0'); q.rect(28, 8, 3, 1, '#ffffff'); q.rect(26, 14, 2, 1, '#a8b0b8'); });
  obj(p, (q) => { q.rect(38, 22, 6, 2, '#a8b0b8'); q.rect(36, 24, 2, 3, '#a8b0b8'); q.rect(6, 24, 4, 2, '#a8b0b8'); });
  // Dampf
  for (const [x, y] of [[29, 5], [30, 3], [28, 1]]) p.kreis(x, y, 1.5, '#e8e8e8');
});
def('algenfarm', (p) => {
  wellen(p, [[2, 10, 6], [40, 29, 6]]);
  const teppich = (cx, cy, rx, ry) => { obj(p, (q) => { q.ellipse(cx, cy, rx, ry, '#2f8f4a'); for (let x = cx - rx + 2; x < cx + rx - 1; x += 3) q.px(x, cy, '#6ad86a').px(x + 1, cy - 1, '#4fb84a'); q.rahmen(Math.round(cx - rx), Math.round(cy - 0.5), 2, 1, '#f39c12'); }); };
  teppich(13, 18, 9, 3.5); teppich(32, 14, 8, 3); teppich(28, 25, 9, 3.5);
  obj(p, (q) => { for (const [x, y] of [[4, 22], [42, 18], [18, 28]]) q.rect(x, y, 2, 2, PAL.weiss).px(x, y, '#f2a33a'); });
  obj(p, (q) => { q.rect(38, 21, 7, 3, '#dfe6ea'); q.rect(38, 21, 7, 1, '#ffffff'); q.px(41, 20, '#f2a33a'); });
});

// Weltraum- und Interstellares Zeitalter
def('tiefseeplattform', (p) => {
  wellen(p, [[2, 10, 6], [38, 28, 7]]);
  obj(p, (q) => { for (const x of [12, 34]) q.rect(x, 18, 2, 10, '#6b7682'); q.rect(9, 14, 30, 5, '#dfe6ea'); q.rect(9, 14, 30, 1, '#ffffff'); q.rect(9, 18, 30, 1, '#9aa4ae'); });
  obj(p, (q) => { q.rect(14, 7, 8, 7, '#eef2f4'); q.rect(14, 7, 8, 1, '#ffffff'); q.rect(16, 9, 4, 2, '#7ec4f0'); q.rect(28, 4, 2, 10, '#c0392b'); for (let y = 5; y < 14; y += 3) q.linie(28, y, 30, y + 2, '#8a2a20'); });
  obj(p, (q) => { q.ellipse(34, 12, 3, 1.2, '#f2c43a'); q.px(34, 11, '#ffffff'); });
});
def('stadtinsel', (p) => {
  wellen(p, [[2, 26, 6], [40, 10, 6]]);
  obj(p, (q) => { q.ellipse(24, 22, 19, 6, '#c8d0d8'); q.ellipse(24, 21, 18, 5, '#e8eef2'); q.ellipse(14, 20, 5, 2, '#4fa84a'); q.ellipse(33, 23, 4, 1.5, '#4fa84a'); });
  obj(p, (q) => { for (const [x, h] of [[20, 12], [26, 16], [31, 10]]) { q.rect(x, 21 - h, 5, h, '#f4f6f8'); q.rect(x + 4, 21 - h, 1, h, '#b4bec8'); for (let y = 23 - h; y < 20; y += 3) q.rect(x + 1, y, 3, 1, '#7ec4f0'); q.rect(x, 21 - h, 5, 1, '#4fb84a'); } });
});
def('mondgewaechshaus', (p) => {
  fleck(p, 24, 24, 20, 6, '#9a9aa4');
  obj(p, (q) => { q.ellipse(16, 22, 9, 6, '#cfe8ff'); q.ellipse(16, 23, 8, 4, '#4fa84a'); for (let x = 10; x < 23; x += 3) q.px(x, 21, '#7ad86a'); q.ellipse(14, 19, 3, 1.5, '#ffffff'); });
  obj(p, (q) => { q.ellipse(34, 24, 6, 4, '#cfe8ff'); q.ellipse(34, 25, 5, 2.5, '#4fa84a'); q.px(33, 22, '#ffffff'); });
  obj(p, (q) => { q.rect(24, 24, 5, 2, '#a8b0b8'); q.rect(40, 18, 2, 8, '#d8d8e0'); q.px(41, 17, '#8e7cc3'); });
});
def('dysonspiegel', (p) => {
  fleck(p, 24, 26, 18, 5, '#8a8a96');
  obj(p, (q) => { q.rect(23, 18, 2, 9, '#a8b0b8'); q.poly([[10, 8], [38, 4], [40, 16], [12, 20]], '#e8f0ff'); for (let i = 0; i < 5; i++) q.linie(12 + i * 6, 7 - i, 14 + i * 6, 19 - i, '#a6c4f0'); q.linie(10, 8, 38, 4, '#ffffff'); });
  obj(p, (q) => { q.kreis(6, 6, 2.5, '#ffd27a'); q.px(6, 6, '#ffffff'); q.linie(8, 7, 14, 10, '#fff2b0'); });
});
