// Kurzinfo zum Feld unter dem Mauszeiger (nach kurzem Stillhalten): Gelände, Besitzer, Rohstoff, Bauten, Erträge und Einheiten.
import { el, symbol, karteFrei, ui } from './basis.js';
import { overlay } from '../karte/render.js';
import { karte } from '../../shared/karte.js';
import { GELAENDE, VERBESSERUNG, EINHEIT, WUNDER_NACH_ID, DISTRIKT } from '../../shared/daten/index.js';
import { Z, erkundet, feldInfo, volk, stadtAuf, einheitenAuf, serverJetzt } from '../kern/zustand.js';
import { feldErtrag, rohstoffAuf } from './stadt.js';

let box = null, feld = -1, seit = 0, maus = { x: 0, y: 0, da: false };
const SYM = { n: 'nahrung', p: 'produktion', g: 'gold', w: 'wissenschaft', k: 'kultur' };
function inhalt(i) {
  const k = karte(), g = GELAENDE[k.gelaende[i]]; if (!erkundet(i)) return [el('b', { text: 'Unerforscht' })]; const f = feldInfo(i) || {}, st = f.s ? Z.ansicht.staedte[f.s] : null, hier = stadtAuf(i), r = rohstoffAuf(i), e = feldErtrag(i), L = [], jetzt = serverJetzt();
  L.push(el('b', { text: hier ? hier.name : g.name + (k.fluss[i] && !g.wasser ? ' am Fluss' : '') })); if (st) { const v = volk(st.volk); L.push(el('div.ft-klein', el('i', { style: { background: v?.farbe || '#888' } }), v?.name || '')); }
  if (!hier) { const er = Object.keys(SYM).filter((x) => e[x] > 0); if (er.length) L.push(el('div.ft-ertrag', er.map((x) => el('span', symbol('ui', SYM[x], { px: 18 }), String(Math.round(e[x] * 10) / 10).replace('.', ','))))); }
  if (r) L.push(el('div.ft-zeile', symbol('rohstoff', r.id, { px: 24 }), r.name)); if (f.wu || f.wb) L.push(el('div.ft-zeile', symbol('wunder', f.wu || f.wb, { px: 24 }), (WUNDER_NACH_ID[f.wu || f.wb]?.name || '') + (f.wb ? ' (im Bau)' : ''))); if (f.d || f.db) L.push(el('div.ft-zeile', symbol('distrikt', f.d || f.db, { px: 24 }), (DISTRIKT[f.d || f.db]?.name || '') + (f.db ? ' (im Bau)' : '')));
  if (f.v) L.push(el('div.ft-zeile', symbol('verbesserung', f.v, { px: 24 }), (VERBESSERUNG[f.v]?.name || f.v) + (f.pl > jetzt ? ' (geplündert)' : ''))); if (f.w) L.push(el('div.ft-klein', { text: VERBESSERUNG[f.w]?.name || '' }));
  const E = einheitenAuf(i).filter((x) => !x.in); for (const x of E.slice(0, 4)) L.push(el('div.ft-zeile', symbol('einheit', x.typ, { px: 26, farbe: volk(x.volk)?.farbe }), (EINHEIT[x.typ]?.name || x.typ) + (x.volk !== Z.volk && volk(x.volk) ? ' · ' + volk(x.volk).name : ''))); if (E.length > 4) L.push(el('div.ft-klein', { text: `und ${E.length - 4} weitere` }));
  if (!g.wasser && !g.raum) L.push(el('div.ft-klein', { text: `Bewegung ×${g.bewegung}` + (g.verteidigung ? ` · Verteidigung ${g.verteidigung > 0 ? '+' : ''}${g.verteidigung}` : '') })); return L;
}
export function feldtipStarten(cv) {
  box = el('div#feldtip.versteckt'); document.body.append(box); cv.addEventListener('pointermove', (e) => { maus = { x: e.clientX, y: e.clientY, da: e.pointerType === 'mouse' && !e.buttons }; }); cv.addEventListener('pointerleave', () => { maus.da = false; }); cv.addEventListener('pointerdown', () => { maus.da = false; seit = Infinity; box.classList.add('versteckt'); });
  setInterval(() => { const i = overlay.hover, t = performance.now(); if (i !== feld || !maus.da || !karteFrei() || overlay.felder) { feld = i; seit = t; box.classList.add('versteckt'); return; } if (i < 0 || t - seit < 480 || !box.classList.contains('versteckt')) return;
    box.replaceChildren(...inhalt(i)); box.classList.remove('versteckt'); const r = box.getBoundingClientRect(); let x = maus.x + 18, y = maus.y + 20; if (x + r.width > innerWidth - 6) x = maus.x - r.width - 12; if (y + r.height > innerHeight - 6) y = maus.y - r.height - 12; box.style.left = Math.max(4, x) / ui.zoom + 'px'; box.style.top = Math.max(4, y) / ui.zoom + 'px'; }, 110);
}
