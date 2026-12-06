// Neue Weltwunder (Dezember 2026), 64x64 wie in wunder.js: große Einzelbilder, Licht von oben links, Umriss automatisch.
// Bis zur Atomzeit echte Bauwerke, ab dem KI-Zeitalter erdachte (aber realistische) Anlagen.
import { definiere } from '../sprites.js';
import { PAL, hell, dunkel } from '../pixel.js';

const D = (c, t = 0.28) => dunkel(c, t);
const L = (c, t = 0.2) => hell(c, t);
const C = {
  gras: '#5aa84f', grasD: '#3d7f38', grasH: '#7cc46a', sand: '#e2c584', sandH: '#f2dca4', sandD: '#b89656',
  marmor: '#f2eee4', marmorD: '#cfc8b8', wasser: '#3d7fc4', wasserH: '#8fc0ee', wasserD: '#2a5a94',
  stein: '#a9a49a', steinD: '#7a756c', steinH: '#c9c4ba', ziegel: '#b5523b', gold: '#f1c40f', goldD: '#b8930a',
  himmel: '#9fd0ec', glas: '#8fc3e0', glasD: '#5a8fb0', glasH: '#c8e6f6', metall: '#c4ccd6', metallD: '#8a96a4', dunkel: '#28304a',
};

function w(id, zeichne) { definiere('wunder', id, { w: 64, h: 64, zeichne }); }
function boden(p, c = C.gras, cd = C.grasD) { p.ellipse(32, 57, 30, 5, c); p.rect(2, 57, 60, 5, c); p.ellipse(20, 59, 10, 1, L(c, 0.15)); p.ellipse(46, 60, 9, 1, cd); }
function wasser(p, x, y, b, h) {
  p.rect(x, y, b, h, C.wasser);
  for (let j = 0; j < h; j += 2) for (let i = (j * 3) % 7; i < b - 3; i += 7) p.rect(x + i, y + j, 3, 1, j === 0 ? C.wasserH : '#6aa6e0');
}
function kuppel(p, cx, yb, r, c, ry = r) {
  for (let y = Math.round(yb - ry); y <= yb; y++) {
    const t = (yb - y) / (ry + 0.4), hw = Math.sqrt(Math.max(0, 1 - t * t)) * (r + 0.4);
    for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) { const u = (x - cx) / (r + 0.5); p.px(x, y, u < -0.35 && t > 0.2 ? L(c, 0.3) : u > 0.4 ? D(c, 0.22) : c); }
  }
}
/** Quader mit Front, rechter Seite (Tiefe d) und Deckel. */
function box(p, x, yb, b, h, d, c) {
  const top = yb - h + 1;
  p.rect(x, top, b, h, c); p.rect(x, top, 1, h, L(c, 0.12));
  for (let i = 1; i <= d; i++) p.rect(x + b - 1 + i, top - i, 1, h, D(c, 0.25));
  for (let k = 1; k <= d; k++) p.rect(x + k, top - k, b - 1, 1, L(c, 0.22));
}
function fenster(p, x, y, b, h, dx, dy, c = C.glasD) { for (let j = 0; j < h; j += dy) for (let i = 0; i < b; i += dx) p.px(x + i, y + j, c); }
function baum(p, x, yb, r = 3) { p.rect(x, yb - 2, 1, 3, PAL.holzD); p.kreis(x, yb - 2 - r, r, C.grasD); p.kreis(x - 1, yb - 3 - r, r * 0.6, C.gras); p.px(x - 1, yb - 4 - r, C.grasH); }

// ---------- Antike ----------
w('stonehenge', (p) => {
  boden(p);
  p.ellipse(32, 52, 26, 7, C.grasD); p.ellipse(32, 51, 22, 5, C.gras);
  const stein = (x, yb, b, h) => { p.rect(x, yb - h + 1, b, h, C.stein); p.rect(x, yb - h + 1, 1, h, C.steinH); p.rect(x + b - 1, yb - h + 1, 1, h, C.steinD); p.px(x + 1, yb - h + 3, C.steinD); p.px(x + b - 2, yb - 3, C.steinH); };
  const trilith = (x, yb, h) => { stein(x, yb, 4, h); stein(x + 8, yb, 4, h); p.rect(x - 1, yb - h - 2, 14, 3, C.stein); p.rect(x - 1, yb - h - 2, 14, 1, C.steinH); p.rect(x - 1, yb - h, 14, 1, C.steinD); };
  // hinterer Ring
  for (const x of [10, 22, 34, 46]) stein(x, 47, 3, 9);
  p.rect(9, 37, 42, 2, C.stein); p.rect(9, 37, 42, 1, C.steinH);
  // vordere Trilithen
  trilith(6, 55, 14); trilith(26, 56, 17); trilith(46, 55, 14);
  // Altarstein und Sonnenaufgang
  p.rect(28, 54, 8, 2, C.steinD);
  p.kreis(54, 12, 6, '#ffb84a'); p.kreis(53, 11, 3, '#ffe08a');
});

w('haengende_gaerten', (p) => {
  boden(p, C.sand, C.sandD);
  // Fluss
  wasser(p, 2, 56, 60, 5);
  // drei Terrassen aus Lehmziegeln, jede mit Grün
  const terr = (x, yb, b, h) => {
    p.rect(x, yb - h + 1, b, h, '#c99a5a'); p.rect(x, yb - h + 1, b, 1, '#e2b878'); p.rect(x + b - 2, yb - h + 1, 2, h, '#9c7040');
    for (let i = x + 2; i < x + b - 3; i += 5) p.rect(i, yb - h + 4, 2, h - 5, '#7a5230');
    for (let i = x; i < x + b; i += 3) { p.kreis(i + 1, yb - h, 2, C.gras); p.px(i, yb - h - 1, C.grasH); }
    for (let i = x + 1; i < x + b - 1; i += 4) { p.rect(i, yb - h + 1, 1, 3 + (i % 3), C.grasD); p.px(i, yb - h + 3 + (i % 3), '#e86a8a'); }
  };
  terr(6, 55, 52, 10); terr(12, 45, 40, 9); terr(19, 36, 26, 9);
  // Palmen und Blumen oben
  for (const x of [22, 32, 42]) { p.rect(x, 18, 1, 9, '#8a6a3a'); for (const [dx, dy] of [[-4, 2], [4, 2], [-3, -1], [3, -1], [0, -2]]) p.linie(x, 18, x + dx, 18 + dy, '#3d8f3a'); }
  // Wasserfall von der obersten Terrasse
  for (let y = 27; y < 56; y++) p.px(45 + (y % 2), y, y % 3 ? C.wasserH : '#ffffff');
});

// ---------- Klassik ----------
w('leuchtturm_alexandria', (p) => {
  wasser(p, 1, 52, 62, 10);
  // Insel und Sockel
  p.ellipse(32, 53, 18, 4, C.sand); p.rect(14, 46, 36, 7, C.marmorD); p.rect(14, 46, 36, 1, C.marmor);
  // drei Stufen: quadratisch, achteckig, rund
  box(p, 21, 46, 20, 18, 2, C.marmor);
  for (let y = 31; y < 46; y += 4) p.rect(30, y, 2, 2, C.dunkel);
  box(p, 25, 28, 12, 10, 2, C.marmor);
  p.rect(29, 21, 4, 2, C.dunkel);
  p.rect(28, 13, 6, 6, C.marmor); p.rect(28, 13, 1, 6, L(C.marmor, 0.2)); p.rect(33, 13, 1, 6, C.marmorD);
  // Leuchtfeuer mit Strahlen
  p.kreis(31, 10, 3, '#ff8a2a'); p.kreis(31, 10, 1.5, '#ffe066');
  p.linie(35, 9, 50, 4, '#fff2a0'); p.linie(35, 11, 50, 14, '#fff2a0'); p.linie(27, 9, 12, 4, '#fff2a0'); p.linie(27, 11, 12, 14, '#fff2a0');
  p.px(31, 5, C.gold); p.rect(30, 6, 3, 1, C.goldD);
  // Boot
  p.poly([[44, 57], [56, 57], [54, 60], [46, 60]], '#7a4a22'); p.rect(50, 50, 1, 7, '#5a3a1a'); p.poly([[51, 50], [55, 55], [51, 55]], '#f4f1ea');
});

// ---------- Mittelalter ----------
w('hagia_sophia', (p) => {
  boden(p);
  // Minarette
  for (const x of [5, 56]) { p.rect(x, 18, 3, 38, C.marmor); p.rect(x + 2, 18, 1, 38, C.marmorD); p.rect(x - 1, 30, 5, 1, C.marmorD); p.poly([[x - 1, 18], [x + 1.5, 9], [x + 4, 18]], '#7a8a9a'); }
  // Unterbau
  box(p, 12, 56, 38, 18, 3, '#e8b4a0');
  for (let x = 15; x < 48; x += 5) { p.rect(x, 44, 2, 6, C.dunkel); p.px(x, 43, D('#e8b4a0', 0.2)); p.px(x + 1, 43, D('#e8b4a0', 0.2)); }
  // Halbkuppeln und Hauptkuppel
  kuppel(p, 20, 38, 7, '#9aa8b4', 5); kuppel(p, 43, 38, 7, '#9aa8b4', 5);
  p.rect(18, 30, 28, 9, '#e8b4a0');
  for (let x = 20; x < 45; x += 3) p.rect(x, 33, 1, 3, C.dunkel);
  kuppel(p, 32, 30, 13, '#a8b6c2', 11);
  p.rect(31, 16, 2, 3, C.gold); p.px(31, 15, C.gold);
});

w('angkor_wat', (p) => {
  // Wassergraben
  wasser(p, 1, 54, 62, 8);
  p.rect(2, 52, 60, 2, C.steinD);
  // Stufenplattform
  for (let i = 0; i < 3; i++) { const x = 6 + i * 5, b = 52 - i * 10, y = 51 - i * 5; p.rect(x, y - 4, b, 5, '#b8a888'); p.rect(x, y - 4, b, 1, '#d8c8a8'); p.rect(x + b - 2, y - 4, 2, 5, '#8a7a5a'); for (let k = x + 2; k < x + b - 2; k += 4) p.px(k, y - 2, '#6a5a3a'); }
  // fünf Lotustürme
  const turm = (cx, yb, h, r) => {
    for (let j = 0; j < h; j++) { const t = j / h, hw = r * (1 - t * t * 0.85); p.rect(Math.round(cx - hw), yb - j, Math.round(hw * 2) + 1, 1, j % 4 === 0 ? '#9a8a6a' : '#c8b898'); p.px(Math.round(cx + hw), yb - j, '#8a7a5a'); p.px(Math.round(cx - hw), yb - j, '#e0d0b0'); }
    p.px(cx, yb - h, '#e0d0b0');
  };
  turm(14, 40, 14, 4); turm(50, 40, 14, 4); turm(22, 37, 16, 4); turm(42, 37, 16, 4); turm(32, 36, 28, 6);
  // Palmen
  for (const x of [4, 60]) { p.rect(x, 42, 1, 10, '#8a6a3a'); for (const [dx, dy] of [[-3, 2], [3, 2], [-2, -1], [2, -1]]) p.linie(x, 42, x + dx, 42 + dy, '#3d8f3a'); }
});

// ---------- Renaissance ----------
w('petersdom', (p) => {
  boden(p, '#d8d0c0', '#b8b0a0');
  // Platz mit Säulengängen
  for (let x = 3; x < 61; x += 3) { p.rect(x, 50, 2, 6, C.marmor); p.px(x + 1, 50, C.marmorD); }
  p.rect(2, 49, 60, 1, C.marmorD);
  // Fassade
  box(p, 12, 48, 40, 16, 2, '#efe6d0');
  for (let x = 14; x < 50; x += 4) { p.rect(x, 34, 2, 14, C.marmor); p.rect(x + 1, 34, 1, 14, C.marmorD); }
  p.rect(11, 31, 43, 3, '#e2d6bc'); p.rect(11, 31, 43, 1, C.marmor);
  for (const x of [14, 22, 30, 38, 46]) p.rect(x, 28, 2, 3, '#e8dcc0');
  p.rect(29, 40, 6, 8, C.dunkel);
  // Tambour und Kuppel mit Laterne
  p.rect(23, 22, 18, 6, '#efe6d0'); for (let x = 25; x < 40; x += 3) p.rect(x, 23, 1, 4, C.dunkel);
  kuppel(p, 32, 22, 10, '#8aa4b8', 12);
  for (let k = -6; k <= 6; k += 4) p.linie(32 + k * 0.4, 11, 32 + k, 21, D('#8aa4b8', 0.15));
  p.rect(30, 6, 4, 5, '#efe6d0'); p.rect(31, 2, 2, 4, C.gold); p.rect(30, 3, 4, 1, C.gold);
  // Obelisk
  p.poly([[5, 49], [7, 49], [6, 36]], C.marmorD);
});

w('verbotene_stadt', (p) => {
  boden(p, '#c8b898', '#a89878');
  // rote Mauer
  p.rect(2, 46, 60, 10, '#a8322a'); p.rect(2, 46, 60, 1, '#c84a3a'); p.rect(2, 45, 60, 1, '#e8b82a');
  p.rect(28, 49, 8, 7, '#5a1a14');
  // Halle auf weißer Terrasse
  for (let i = 0; i < 3; i++) p.rect(10 + i * 2, 44 - i * 2, 44 - i * 4, 2, i % 2 ? C.marmorD : C.marmor);
  p.rect(14, 26, 36, 13, '#b83a2a');
  for (let x = 16; x < 48; x += 4) p.rect(x, 26, 2, 13, '#8a2018');
  p.rect(14, 26, 36, 2, '#2a6a5a'); for (let x = 15; x < 49; x += 3) p.px(x, 27, '#e8b82a');
  // geschwungenes gelbes Doppeldach
  const dach = (x0, x1, y, h) => { for (let j = 0; j < h; j++) { const ein = Math.round(j * 1.6); p.rect(x0 + ein, y - j, x1 - x0 - 2 * ein, 1, j % 2 ? '#e8b82a' : '#f4cc4a'); } p.px(x0 - 1, y + 1, '#f4cc4a'); p.px(x1, y + 1, '#f4cc4a'); };
  dach(9, 55, 26, 6); p.rect(18, 15, 28, 5, '#b83a2a'); dach(14, 50, 15, 6);
  p.rect(30, 7, 4, 2, C.gold);
});

// ---------- Industrie ----------
w('eiffelturm', (p) => {
  boden(p);
  const c = '#8a6a4a', ch = '#b08a62', cd = '#5a4430';
  // Beine (Fachwerk)
  for (let y = 30; y <= 56; y++) {
    const t = (y - 30) / 26, sp = 3 + t * t * 20;
    p.px(Math.round(32 - sp), y, ch); p.px(Math.round(32 - sp + 2), y, c); p.px(Math.round(32 + sp), y, cd); p.px(Math.round(32 + sp - 2), y, c);
    if (y % 3 === 0) p.linie(32 - sp + 2, y, 32 + sp - 2, y - 2, c);
  }
  // Bögen unten
  for (let x = -12; x <= 12; x++) p.px(32 + x, 52 - Math.round(Math.sqrt(Math.max(0, 144 - x * x)) / 3), c);
  p.rect(14, 44, 37, 2, cd); p.rect(19, 36, 27, 2, cd);
  // Spitze
  for (let y = 6; y < 30; y++) { const sp = 1 + (y - 6) / 24 * 3; p.px(Math.round(32 - sp), y, ch); p.px(Math.round(32 + sp), y, cd); if (y % 2) p.px(32, y, c); }
  p.rect(29, 18, 7, 2, cd);
  p.rect(32, 1, 1, 5, cd); p.px(32, 0, '#ff4a4a');
});

w('big_ben', (p) => {
  wasser(p, 1, 56, 62, 6);
  // Parlamentsflügel
  box(p, 4, 55, 26, 12, 2, '#d8c08a'); box(p, 36, 55, 24, 10, 2, '#d8c08a');
  for (let x = 6; x < 29; x += 3) p.rect(x, 46, 1, 6, '#6a5a3a'); for (let x = 38; x < 58; x += 3) p.rect(x, 48, 1, 5, '#6a5a3a');
  for (let x = 4; x < 31; x += 3) p.poly([[x, 43], [x + 1, 40], [x + 2, 43]], '#c8b07a');
  // Uhrturm
  p.rect(28, 18, 10, 38, '#d8c08a'); p.rect(28, 18, 2, 38, '#ecd6a2'); p.rect(36, 18, 2, 38, '#a8905a');
  for (let y = 30; y < 54; y += 4) p.rect(31, y, 4, 2, '#6a5a3a');
  // Zifferblatt
  p.kreis(33, 23, 4, '#f4f1ea'); p.kreis(33, 23, 4.5, C.gold); p.kreis(33, 23, 3.5, '#f4f1ea'); p.linie(33, 23, 33, 20, PAL.schwarz); p.linie(33, 23, 35, 23, PAL.schwarz);
  // Spitzdach
  p.rect(28, 14, 10, 4, '#d8c08a'); p.poly([[27, 14], [33, 2], [39, 14]], '#4a5a6a'); p.linie(27, 14, 33, 2, '#6a7a8a'); p.px(33, 1, C.gold);
});

// ---------- Moderne ----------
w('panamakanal', (p) => {
  // Hügel links und rechts, Kanal mit Schleusen in der Mitte
  p.ellipse(8, 40, 14, 20, C.grasD); p.ellipse(56, 40, 14, 20, C.grasD); p.rect(1, 40, 62, 22, C.gras);
  p.ellipse(10, 30, 8, 6, C.gras); p.ellipse(54, 30, 8, 6, C.gras);
  // Schleusenkammern als Stufen
  for (let i = 0; i < 3; i++) { const y = 34 + i * 8; wasser(p, 14, y, 36, 6); p.rect(14, y + 6, 36, 2, C.metallD); p.rect(13, y, 1, 8, C.stein); p.rect(50, y, 1, 8, C.stein); p.rect(30, y + 5, 4, 3, '#5a6a73'); }
  // Frachtschiff in der mittleren Schleuse
  p.poly([[18, 44], [42, 44], [40, 47], [20, 47]], '#c0392b'); p.rect(18, 42, 24, 2, '#2a3a4a');
  for (let x = 20; x < 38; x += 4) p.rect(x, 39, 3, 3, ['#e8a23a', '#3a7ac0', '#4ab04a'][x % 3]);
  p.rect(37, 36, 4, 6, '#f4f1ea'); p.rect(38, 37, 2, 1, C.glasD);
  // Schleusentore und Lokomotive
  p.rect(14, 33, 36, 1, C.metallD); p.rect(46, 30, 4, 3, '#e8b82a');
  baum(p, 6, 36, 3); baum(p, 58, 34, 3);
});

w('empire_state_building', (p) => {
  boden(p, '#8a8e92', '#6a6e72');
  // Nachbarhäuser
  box(p, 3, 56, 10, 18, 2, '#b8a890'); box(p, 50, 56, 11, 22, 2, '#a8a098');
  fenster(p, 5, 41, 7, 14, 2, 2); fenster(p, 52, 37, 9, 18, 2, 2);
  // gestufter Turm
  const stufe = (x, yb, b, h) => { box(p, x, yb, b, h, 2, '#d8d0c0'); for (let i = x + 1; i < x + b - 1; i += 2) for (let j = yb - h + 2; j < yb; j += 2) p.px(i, j, (i + j) % 6 ? C.glasD : '#f4e08a'); };
  stufe(18, 56, 28, 12); stufe(22, 44, 20, 22); stufe(25, 22, 14, 6); stufe(28, 16, 8, 4);
  p.rect(30, 6, 4, 6, '#d8d0c0'); p.rect(31, 1, 2, 5, C.metallD); p.px(31, 0, '#ff4a4a');
});

// ---------- Atomzeit ----------
w('opernhaus_sydney', (p) => {
  wasser(p, 1, 52, 62, 10);
  p.rect(6, 46, 52, 6, '#c8a07a'); p.rect(6, 46, 52, 1, '#e0bc94'); for (let i = 0; i < 4; i++) p.rect(10 + i * 3, 48 + i, 10, 1, '#b08a64');
  // Segeldächer: Muscheln in Weiß mit Kacheln
  const segel = (x, yb, b, h, rechts) => {
    for (let j = 0; j < h; j++) {
      const t = j / h, wdt = Math.round(b * (1 - t) ** 0.7);
      for (let i = 0; i < wdt; i++) { const xx = rechts ? x + b - wdt + i : x + i; p.px(xx, yb - j, (i + j) % 5 === 0 ? '#dcdfe6' : i < 2 ? '#ffffff' : '#f4f2ee'); }
      p.px(rechts ? x + b - wdt : x + wdt - 1, yb - j, '#b4bac6');
    }
  };
  segel(8, 45, 14, 16, false); segel(16, 45, 12, 12, false); segel(26, 45, 16, 24, false); segel(36, 45, 12, 18, false); segel(44, 45, 10, 12, false);
  p.rect(8, 45, 46, 1, '#b4bac6');
});

w('cern', (p) => {
  boden(p);
  // Ring unter der Erde (gestrichelt sichtbar)
  for (let a = 0; a < 64; a++) { const t = a / 64 * Math.PI * 2; if (a % 3) p.px(Math.round(32 + Math.cos(t) * 26), Math.round(54 + Math.sin(t) * 6), '#5ab4ff'); }
  // Globe-Kuppel aus Holz
  for (let y = 0; y <= 18; y++) { const hw = Math.sqrt(Math.max(0, 1 - ((18 - y) / 18.4) ** 2)) * 15; for (let x = Math.round(-hw); x <= Math.round(hw); x++) p.px(18 + x, 52 - (18 - y), (x + y) % 4 === 0 ? '#6a4a2a' : x < -5 ? '#b07a42' : x > 6 ? '#6a4a2a' : '#8a5a2b'); }
  // Laborgebäude mit Detektor
  box(p, 34, 54, 24, 14, 2, '#e8eef2'); fenster(p, 36, 43, 20, 8, 3, 3);
  p.kreis(46, 30, 7, '#3a4458'); p.kreis(46, 30, 5, '#c0392b'); p.kreis(46, 30, 3, '#e8a23a'); p.kreis(46, 30, 1.5, '#5ab4ff');
  for (let k = 0; k < 8; k++) { const t = k * Math.PI / 4; p.linie(46 + Math.cos(t) * 2, 30 + Math.sin(t) * 2, 46 + Math.cos(t) * 6, 30 + Math.sin(t) * 6, '#8a96a4'); }
  p.rect(45, 37, 2, 4, '#3a4458');
});

// ---------- KI-Zeitalter (erdacht) ----------
w('ozeanstadt', (p) => {
  wasser(p, 1, 44, 62, 18);
  // sechseckige Plattformen
  const platt = (cx, cy, r) => { p.ellipse(cx, cy, r, r * 0.4, '#dfe6ee'); p.ellipse(cx, cy + 1, r, r * 0.4, '#b4c0cc'); p.ellipse(cx, cy, r - 1, r * 0.35, '#e8eef5'); };
  platt(16, 50, 11); platt(44, 52, 12); platt(30, 44, 10);
  // Algenfarmen
  for (let i = 0; i < 5; i++) p.rect(36 + i * 3, 50, 2, 3, '#4fb84a');
  // Türme
  box(p, 24, 44, 8, 26, 2, '#e8eef5'); fenster(p, 25, 20, 6, 22, 2, 2, '#5b8cff');
  box(p, 12, 49, 6, 16, 2, '#e8eef5'); fenster(p, 13, 35, 4, 12, 2, 2, '#5b8cff');
  box(p, 44, 50, 7, 18, 2, '#e8eef5'); fenster(p, 45, 34, 5, 14, 2, 2, '#5b8cff');
  for (const [x, y] of [[26, 16], [14, 32], [46, 30]]) { p.kreis(x + 2, y, 2.5, '#4fb84a'); p.px(x + 1, y - 1, '#7ad86a'); }
  // Windrad
  p.rect(56, 30, 1, 14, '#f4f2ee'); p.linie(56, 30, 52, 26, '#f4f2ee'); p.linie(56, 30, 61, 28, '#f4f2ee'); p.linie(56, 30, 56, 25, '#f4f2ee');
});

w('solarfeld', (p) => {
  boden(p, C.sand, C.sandD);
  // Reihen von Paneelen in Perspektive
  for (let r = 0; r < 5; r++) { const y = 40 + r * 4, x0 = 4 + (4 - r) * 2; for (let x = x0; x < 60 - (4 - r) * 2; x += 6) { p.poly([[x, y + 2], [x + 4, y], [x + 6, y], [x + 2, y + 2]], '#2a4a8a'); p.px(x + 4, y, '#7fb2f0'); } }
  // Solarturm mit Spiegelring
  p.rect(30, 12, 4, 26, '#dcdfe6'); p.rect(30, 12, 1, 26, '#ffffff'); p.rect(33, 12, 1, 26, '#b4bac6');
  p.rect(28, 8, 8, 5, '#f2a33a'); p.rect(29, 9, 6, 3, '#ffd27a'); p.kreis(32, 10, 1, '#ffffff');
  for (const [x, y] of [[22, 18], [42, 18], [20, 26], [44, 26]]) p.linie(32, 10, x, y, '#ffe896');
  // Stromleitung
  for (const x of [6, 56]) { p.rect(x, 26, 1, 14, '#8a96a4'); p.rect(x - 2, 27, 5, 1, '#8a96a4'); }
  p.linie(6, 27, 30, 30, '#5a6a73'); p.linie(34, 30, 56, 27, '#5a6a73');
  p.kreis(52, 6, 4, '#ffd23a');
});

// ---------- Fusionszeitalter (erdacht) ----------
w('kontinentalbahn', (p) => {
  boden(p);
  p.ellipse(10, 46, 12, 8, C.grasD); p.ellipse(54, 44, 12, 10, C.grasD);
  // Pfeiler und Röhre
  for (const x of [8, 22, 36, 50]) { p.rect(x, 38, 3, 18, '#b4bac6'); p.rect(x, 38, 1, 18, '#dcdfe6'); p.rect(x - 1, 55, 5, 1, '#8a96a4'); }
  p.rect(0, 32, 64, 6, '#e8eef5'); p.rect(0, 32, 64, 1, '#ffffff'); p.rect(0, 37, 64, 1, '#8a96a4');
  for (let x = 2; x < 64; x += 6) p.rect(x, 34, 3, 2, '#9ab0e8');
  // Kapsel (sichtbar im Glasabschnitt)
  p.rect(26, 33, 16, 4, '#f2a33a'); p.rect(26, 33, 16, 1, '#ffd27a'); p.poly([[42, 33], [46, 35], [42, 37]], '#f2a33a');
  for (let x = 28; x < 40; x += 3) p.rect(x, 34, 2, 1, C.dunkel);
  // Bahnhof
  box(p, 40, 56, 18, 10, 2, '#dcdfe6'); p.rect(40, 46, 18, 2, '#f2a33a'); fenster(p, 42, 49, 14, 6, 2, 2, '#5a68a8');
});

w('farmstadt', (p) => {
  boden(p);
  // drei Glastürme mit grünen Etagen
  const turm = (x, yb, b, h) => {
    box(p, x, yb, b, h, 2, '#c4e0ff');
    for (let j = yb - h + 2; j < yb; j += 3) { p.rect(x + 1, j, b - 2, 1, '#4fb84a'); for (let i = x + 1; i < x + b - 1; i += 2) p.px(i, j - 1, (i + j) % 4 ? '#7ad86a' : '#e86a8a'); }
    for (let i = x; i < x + b; i += 4) p.rect(i, yb - h + 1, 1, h, '#e8eef5');
  };
  turm(8, 56, 12, 30); turm(24, 56, 16, 46); turm(44, 56, 12, 36);
  // Kuppel-Gewächshäuser am Boden
  kuppel(p, 6, 56, 4, '#c4e0ff', 3); kuppel(p, 58, 56, 4, '#c4e0ff', 3);
  // Fusionsanlage-Leuchten oben
  p.kreis(32, 8, 2, '#f2a33a'); p.kreis(32, 8, 1, '#fff4c8'); p.rect(31, 10, 2, 2, '#b4bac6');
  for (const [x, y] of [[14, 24], [50, 18]]) { p.kreis(x, y, 2, '#4fb84a'); p.px(x - 1, y - 1, '#7ad86a'); }
});

// ---------- Weltraumzeitalter (erdacht) ----------
w('orbitalwerft_gross', (p) => {
  // Nachthimmel mit Sternen und Raumschiff im Orbit
  p.rect(36, 10, 22, 3, '#a8a4b8'); p.rect(36, 10, 22, 1, '#e2e0ea'); for (let x = 38; x < 56; x += 4) p.rect(x, 8, 1, 7, '#8e7cc3');
  p.rect(42, 11, 10, 1, '#d8ccff');
  boden(p, '#8a8e92', '#6a6e72');
  // Startrampe mit Rakete
  p.rect(14, 18, 3, 38, '#5a5274'); for (let y = 20; y < 56; y += 4) p.linie(14, y, 17, y + 3, '#8e7cc3');
  p.rect(19, 20, 6, 30, '#e2e0ea'); p.rect(19, 20, 1, 30, '#ffffff'); p.rect(24, 20, 1, 30, '#a8a4b8');
  p.poly([[19, 20], [22, 13], [25, 20]], '#8e7cc3'); p.rect(18, 46, 8, 4, '#5e4e94'); p.rect(21, 50, 2, 3, '#f2a33a');
  // Montagehallen
  box(p, 32, 56, 26, 16, 2, '#dcdfe6'); p.rect(36, 44, 18, 12, '#3a3450'); p.rect(36, 44, 18, 1, '#8e7cc3');
  p.rect(40, 40, 10, 2, '#5a5274');
});

w('asteroidenschild', (p) => {
  // abgefangener Asteroid mit Laserstrahl
  p.kreis(48, 10, 4, '#7a6a5a'); p.kreis(47, 9, 2, '#9a8a7a'); p.px(49, 11, '#5a4a3a');
  p.linie(32, 22, 46, 12, '#ff4a8a'); p.linie(33, 22, 47, 12, '#ffb4d0');
  boden(p);
  // Radarschüsseln
  const schuessel = (x, yb) => { p.rect(x, yb - 6, 2, 6, '#8a96a4'); p.ellipse(x + 1, yb - 9, 5, 3, '#e8eef5'); p.ellipse(x + 1, yb - 8, 4, 1, '#b4c0cc'); p.px(x + 1, yb - 12, '#ff4a4a'); };
  schuessel(6, 56); schuessel(52, 56);
  // Laserturm mit Kuppel
  box(p, 24, 56, 16, 18, 2, '#dcdfe6'); for (let x = 26; x < 38; x += 3) p.rect(x, 42, 1, 12, '#8e7cc3');
  kuppel(p, 32, 38, 7, '#c2b4f0', 6); p.rect(31, 22, 2, 10, '#5e4e94'); p.kreis(32, 22, 1.5, '#ff4a8a');
});

// ---------- Interstellares Zeitalter (erdacht) ----------
w('leuchtfeuer', (p) => {
  boden(p, '#5a6a8a', '#3a4664');
  // Antennenfeld
  for (const x of [6, 14, 50, 58]) { p.rect(x, 46, 1, 10, '#b8d0ea'); p.ellipse(x, 45, 3, 2, '#e6eef7'); p.px(x, 43, '#8ff0ff'); }
  // zentraler Kristallmast
  p.poly([[26, 56], [32, 14], [38, 56]], '#b8d0ea'); p.poly([[32, 14], [38, 56], [32, 56]], '#7e9cc4'); p.linie(26, 56, 32, 14, '#e6eef7');
  for (let y = 22; y < 54; y += 6) { const hw = (y - 14) / 42 * 6; p.rect(Math.round(32 - hw), y, Math.round(hw * 2), 1, '#4e6890'); }
  // Strahl ins All
  for (let y = 0; y < 14; y++) { p.px(32, y, y % 2 ? '#8ff0ff' : '#e0fcff'); if (y % 3 === 0) { p.px(31, y, '#3ab8d8'); p.px(33, y, '#3ab8d8'); } }
  p.kreis(32, 14, 3, '#8ff0ff'); p.kreis(32, 14, 1.5, '#ffffff');
  // Ringe
  p.ellipse(32, 30, 10, 2, '#b08aff'); p.ellipse(32, 30, 8, 1, '#5a6a8a'); p.rect(30, 29, 5, 3, '#b8d0ea');
});
