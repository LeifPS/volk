// Wappen eines Volkes: Schild in der Volksfarbe mit einem festen Zeichen je Volk.
import { GLYPH } from '../grafik/glyphen.js';
import { helligkeit } from '../karte/schilder.js';

const ZEICHEN = ['egyptian-pyramids', 'greek-temple', 'wolf-head', 'bear-head', 'elephant-head', 'horse-head', 'drakkar', 'castle', 'sun', 'tiger-head', 'crown', 'pagoda', 'compass', 'spartan-helmet', 'lyre', 'anchor', 'croc-jaws', 'volcano', 'deer-head', 'mountains', 'trident', 'ship-wheel', 'fox', 'galleon', 'obelisk', 'windmill', 'cut-diamond', 'forest', 'lighthouse', 'palm'].filter((g) => GLYPH[g]);
const dunkler = (h, f) => { const n = parseInt((h || '#888888').slice(1), 16); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(f < 1 ? v * f : v + (255 - v) * (f - 1)))).toString(16).padStart(2, '0')).join(''); };
export function zeichenVon(v) { let h = 7; for (const c of v?.name || '?') h = (h * 31 + c.charCodeAt(0)) >>> 0; return ZEICHEN[h % ZEICHEN.length]; }
export function wappenSVG(v, px = null) {
  const f = v?.farbe || '#888888', id = 'wa' + f.slice(1); const z = helligkeit(f) > .6 ? '#141b28' : '#fff8e6', w = 'M24 2 C31 6 39 6 45 5 V27 C45 40 35 47 24 51 C13 47 3 40 3 27 V5 C9 6 17 6 24 2 Z';
  return `<svg class="wappen" viewBox="0 0 48 53"${px ? ` style="width:${px}px;height:${Math.round(px * 1.1)}px"` : ''}><defs><linearGradient id="${id}" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="${dunkler(f, 1.25)}"/><stop offset=".5" stop-color="${f}"/><stop offset="1" stop-color="${dunkler(f, .55)}"/></linearGradient></defs><path d="${w}" fill="url(#${id})" stroke="#0a111d" stroke-width="3.6" stroke-linejoin="round"/><path d="${w}" fill="none" stroke="#e6c47b" stroke-width="1.8" stroke-linejoin="round"/><g transform="translate(24 25) scale(.058) translate(-256 -256)"><path d="${GLYPH[zeichenVon(v)]}" fill="${z}"/></g></svg>`;
}
