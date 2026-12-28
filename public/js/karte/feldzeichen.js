// Zeichen über den Feldern: runde Marken für Rohstoffe (Rand nach Art) und, wenn eingeschaltet, die Erträge jedes Feldes wie in Civilization.
// Alles liegt auf einer durchsichtigen Zeichenfläche unter den Schildern und kostet dadurch kaum Zeit.
import { mitte, feldBei, masse, ebeneVon, S3 } from './welt.js';
import { hoeheBei } from './hoehe.js';
import * as K from './kamera.js';
import { glyphVon, pfad } from '../grafik/bilder.js';
import { Z, erkundet } from '../kern/zustand.js';
import { karte } from '../../shared/karte.js';
import { ROHSTOFFE } from '../../shared/daten/rohstoffe.js';
import { EBENEN } from '../../shared/hex.js';
import { ui } from '../ui/basis.js';

export const feldzeichenOptionen = { rohstoffe: true, ertraege: false, ertragVon: null };
const RAND = { luxus: ['#b277dc', '#532c80'], strategisch: ['#dd6a4e', '#7c2214'], bonus: ['#7fb656', '#2f5f1c'], bau: ['#b69663', '#5b3f1c'] }, ART = ['nahrung', 'produktion', 'gold', 'wissenschaft', 'kultur'], KURZ = ['n', 'p', 'g', 'w', 'k'];
let cv = null, x = null, B = 0, H = 0, D = 1, liste = [], letzte = 0; const marken = new Map();
const rohstoffAuf = (i) => { const rn = karte().rohstoff[i]; if (!rn) return null; const r = ROHSTOFFE[rn - 1]; return r.sichtbar_durch && !Z.ansicht?.du?.forschung?.erforscht?.[r.sichtbar_durch] ? null : r; };
/** Marke eines Rohstoffs als fertiges Bild (Scheibe in der Farbe seiner Art, helles Zeichen) */
function marke(r) {
  let c = marken.get(r.id); if (c) return c; c = document.createElement('canvas'); c.width = c.height = 80; const g = c.getContext('2d'), [hell, dunkel] = RAND[r.art] || RAND.bonus, kreis = (rad, f) => { g.fillStyle = f; g.beginPath(); g.arc(40, 39, rad, 0, 7); g.fill(); };
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 5; g.shadowOffsetY = 2; kreis(35, '#0a1322'); g.shadowColor = 'transparent'; const rd = g.createLinearGradient(0, 4, 0, 74); rd.addColorStop(0, '#fff0c4'); rd.addColorStop(1, '#a37c3c'); kreis(33, rd); const v = g.createRadialGradient(32, 26, 3, 40, 39, 30); v.addColorStop(0, hell); v.addColorStop(1, dunkel); kreis(28.5, v);
  const n = glyphVon('rohstoff', r.id); if (n) { const p = pfad(n), s = 40 / 512; g.save(); g.translate(20, 19); g.scale(s, s); g.lineJoin = 'round'; g.lineWidth = 46; g.strokeStyle = 'rgba(10,16,28,.78)'; g.stroke(p); g.fillStyle = '#fffaf0'; g.fill(p); g.restore(); } marken.set(r.id, c); return c;
}
const ERTRAG = { nahrung: ['#a6e063', '#3f8a22'], produktion: ['#ffb45a', '#b8571a'], gold: ['#ffe37a', '#c48d14'], wissenschaft: ['#86d2ff', '#1f73b8'], kultur: ['#dca2ff', '#7a3bb4'] }, ertragBild = new Map();
/** Ertragsmarke: kräftige Scheibe in der Farbe des Ertrags mit dunklem Zeichen, auch klein gut lesbar */
function ertragsMarke(a) {
  let c = ertragBild.get(a); if (c) return c; c = document.createElement('canvas'); c.width = c.height = 72; const g = c.getContext('2d'), [hell, dunkel] = ERTRAG[a], kreis = (r, f) => { g.fillStyle = f; g.beginPath(); g.arc(36, 35, r, 0, 7); g.fill(); };
  g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 4; g.shadowOffsetY = 2; kreis(32, '#101a10'); g.shadowColor = 'transparent'; const v = g.createLinearGradient(0, 5, 0, 66); v.addColorStop(0, hell); v.addColorStop(1, dunkel); kreis(29.5, v); g.globalAlpha = .35; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(36, 20, 19, 9, 0, 0, 7); g.fill(); g.globalAlpha = 1;
  const n = glyphVon('ui', a); if (n) { const p = pfad(n), s = 42 / 512; g.translate(15, 14); g.scale(s, s); g.lineJoin = 'round'; g.lineWidth = 40; g.strokeStyle = 'rgba(16,14,8,.55)'; g.stroke(p); g.fillStyle = '#fffdf2'; g.fill(p); } ertragBild.set(a, c); return c;
}
export const feldzeichen = {
  init() { cv = document.createElement('canvas'); cv.id = 'feldzeichen'; cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:4'; document.body.append(cv); x = cv.getContext('2d'); },
  ebene() { liste = []; letzte = 0; }, aendern() { letzte = 0; },
  schritt({ t, e, boden }) {
    const d = Math.min(1.5, devicePixelRatio || 1), b = innerWidth, h = innerHeight; if (b !== B || h !== H || d !== D) { B = b; H = h; D = d; cv.width = Math.round(b * d); cv.height = Math.round(h * d); } x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, B, H);
    const w = K.kamera.weite, o = feldzeichenOptionen, zeigR = o.rohstoffe && w < 42 && !K.kamera.film, zeigE = o.ertraege && w < 34 && !K.kamera.film; if (!zeigR && !zeigE) return;
    if (t - letzte > 260) { letzte = t; liste = []; const [x0, z0, x1, z1] = boden.rechteck, m = masse(e), E = EBENEN[e]; for (let zz = Math.max(0, Math.floor((z0 - 1) / 1.5)); zz <= Math.min(E.hoehe - 1, Math.ceil(z1 / 1.5)); zz++) for (let s = Math.max(0, Math.floor(x0 / S3) - 1); s <= Math.min(E.breite - 1, Math.ceil(x1 / S3)); s++) { const i = E.start + zz * E.breite + s; if (!erkundet(i)) continue; const r = zeigR ? rohstoffAuf(i) : null; let er = null; if (zeigE && o.ertragVon) { const q = o.ertragVon(i); er = KURZ.map((k) => Math.round((q[k] || 0) * 10) / 10); if (!er.some((v) => v > 0)) er = null; } if (r || er) liste.push([i, r, er]); } void m; }
    const gr = Math.max(21, Math.min(40, 640 / w)) * Math.pow(ui.zoom, .75), blass = w > 34 ? 1 - (w - 34) / 8 : 1; x.imageSmoothingQuality = 'high'; x.textAlign = 'left'; x.textBaseline = 'middle';
    for (const [i, r, er] of liste) {
      const [mx, mz] = mitte(i), y = Math.max(0, hoeheBei(mx, mz)), [sx, sy, sz] = K.schirm(mx, y + .05, mz + (er ? .30 : .42)); if (sz > 1 || sx < -40 || sy < -40 || sx > B + 40 || sy > H + 40) continue;
      if (r) { x.globalAlpha = .96 * Math.max(0, blass); const [rx, ry] = er ? K.schirm(mx - .52, y + .05, mz - .12) : [sx, sy]; x.drawImage(marke(r), rx - gr / 2, ry - gr / 2, gr, gr); }
      if (er) { x.globalAlpha = 1; const s = gr * .62, T = []; er.forEach((v, k) => { if (v > 0) T.push([ART[k], v]); }); const bn = (n) => n <= 3 ? s * (1 + (n - 1) * .46) : s * 1.72, ges = T.reduce((q, [, v]) => q + bn(Math.round(v)) + 3, -3); let px = sx - ges / 2; 
        for (const [a, v] of T) { const n = Math.round(v), im = ertragsMarke(a); if (n <= 3) { for (let q = 0; q < Math.max(1, n); q++) if (im) x.drawImage(im, px + q * s * .46, sy - s / 2, s, s); } else { if (im) x.drawImage(im, px, sy - s / 2, s, s); x.font = `800 ${(s * .82).toFixed(1)}px 'Alegreya Sans'`; x.lineWidth = 3; x.strokeStyle = 'rgba(6,12,22,.9)'; x.strokeText(String(n), px + s * .92, sy + 1); x.fillStyle = '#fff6dc'; x.fillText(String(n), px + s * .92, sy + 1); } px += bn(n) + 3; } }
    }
    x.globalAlpha = 1;
  },
};
void feldBei; void ebeneVon;
