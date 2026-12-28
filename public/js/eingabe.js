// Eingabe: Maus (Linksklick wählen, Rechtsklick Befehl, Ziehen, Mausrad), Touch (Tippen, Ziehen, Zwei-Finger-Zoom,
// langes Drücken = Befehl) und Tastatur (Leertaste nächste Aktion, Esc, F-Tasten).
import { Z, einheitenAuf, stadtAuf, aktuellesFeld } from './kern/zustand.js';
import { aktivitaet } from './kern/netz.js';
import { feldBeiSchirm, objektBei, verschieben, zoomen, kamera, overlay, neuZeichnen, optionen } from './karte/render.js';
import { zoomAufWeite } from './karte/kamera.js';
import { waehle, befehlAufFeld, zielGewaehlt, naechsteAktion, meldungsListe, ebeneUmschalten } from './ui/hud.js';
import * as F from './ui/fenster.js';
import { fensterOffen, karteFrei, oberstesFenster, versteckeTip } from './ui/basis.js';
import { ton, tonStarten } from './audio.js';
import { FUNKTIONEN } from '../shared/regeln.js';

const LANG = 480;
const schwung = { x: 0, y: 0, t: 0, an: false };
/** Karte mit WASD, Pfeiltasten oder dem Bildschirmrand fahren; nach dem Ziehen gleitet sie kurz weiter */
function tastenUndRand() {
  const gedrueckt = new Set(), T = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'o', w: 'o', ArrowDown: 'u', s: 'u' }; let mx = -1, my = -1, drin = false, vx = 0, vy = 0, alt = performance.now();
  addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey || (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName))) return; const t = T[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (t) gedrueckt.add(t); });
  addEventListener('keyup', (e) => { const t = T[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (t) gedrueckt.delete(t); }); addEventListener('blur', () => { gedrueckt.clear(); drin = false; });
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; mx = e.clientX; my = e.clientY; drin = e.buttons === 0; }); document.addEventListener('pointerleave', () => { drin = false; });
  const lauf = (t) => { requestAnimationFrame(lauf); const dt = Math.min(.05, (t - alt) / 1000); alt = t; if (!karteFrei()) { vx = vy = 0; gedrueckt.clear(); return; } const rand = optionen.randlauf !== false && drin && document.hasFocus(), l = gedrueckt.has('l') || (rand && mx <= 1), r = gedrueckt.has('r') || (rand && mx >= innerWidth - 2), o = gedrueckt.has('o') || (rand && my <= 1), u = gedrueckt.has('u') || (rand && my >= innerHeight - 2);
    const zx = ((l ? 1 : 0) - (r ? 1 : 0)) * 1100, zy = ((o ? 1 : 0) - (u ? 1 : 0)) * 1100, k = 1 - Math.exp(-dt * 9); vx += (zx - vx) * k; vy += (zy - vy) * k; if (Math.abs(vx) + Math.abs(vy) > 4) { schwung.an = false; verschieben(vx * dt, vy * dt); }
    if (schwung.an) { verschieben(schwung.x, schwung.y); const b = Math.exp(-dt * 5.5); schwung.x *= b; schwung.y *= b; if (Math.abs(schwung.x) + Math.abs(schwung.y) < .4) schwung.an = false; } };
  requestAnimationFrame(lauf);
}
export function init(cv) {
  const zeiger = new Map();
  let start = null, gezogen = false, pinch = null, langTimer = null, langAusgeloest = false;
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('pointerdown', (e) => {
    tonStarten(); aktivitaet(); versteckeTip(); schwung.an = false;
    cv.setPointerCapture(e.pointerId);
    zeiger.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (zeiger.size === 2) {
      clearTimeout(langTimer);
      const [a, b] = [...zeiger.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), weite: kamera.zweite, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
      return;
    }
    start = { x: e.clientX, y: e.clientY, knopf: e.button, typ: e.pointerType, t: performance.now() };
    gezogen = false; langAusgeloest = false;
    if (e.pointerType !== 'mouse') {
      langTimer = setTimeout(() => { if (!gezogen && zeiger.size === 1) { langAusgeloest = true; navigator.vibrate?.(20); rechts(start.x, start.y); } }, LANG);
    }
  });
  cv.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' && !zeiger.size) { const f = feldBeiSchirm(e.clientX, e.clientY); if (f !== overlay.hover) { overlay.hover = f; neuZeichnen(); } return; }
    const alt = zeiger.get(e.pointerId); if (!alt) return;
    zeiger.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && zeiger.size === 2) {
      const [a, b] = [...zeiger.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      zoomAufWeite(pinch.weite * pinch.d / d, mx, my);
      verschieben(mx - pinch.mx, my - pinch.my); pinch.mx = mx; pinch.my = my;
      return;
    }
    if (!start) return;
    if (!gezogen && Math.hypot(e.clientX - start.x, e.clientY - start.y) > (e.pointerType === 'mouse' ? 5 : 10)) { gezogen = true; clearTimeout(langTimer); }
    if (gezogen) { verschieben(e.clientX - alt.x, e.clientY - alt.y, true); schwung.x = e.clientX - alt.x; schwung.y = e.clientY - alt.y; schwung.t = performance.now(); cv.style.cursor = 'grabbing'; }
  });
  const ende = (e) => {
    zeiger.delete(e.pointerId);
    clearTimeout(langTimer);
    if (zeiger.size < 2) pinch = null;
    if (!start || zeiger.size) { if (!zeiger.size) start = null; return; }
    const s = start; start = null; cv.style.cursor = '';
    if (gezogen && performance.now() - schwung.t < 60) schwung.an = true;
    if (gezogen || langAusgeloest || e.type === 'pointercancel') return;
    if (s.knopf === 2) rechts(e.clientX, e.clientY);
    else if (s.knopf === 0) links(e.clientX, e.clientY);
  };
  cv.addEventListener('pointerup', ende);
  cv.addEventListener('pointercancel', ende);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); zoomen(e.deltaY < 0 ? 1 : -1, e.clientX, e.clientY); }, { passive: false });
  cv.addEventListener('dblclick', (e) => { const f = feldBeiSchirm(e.clientX, e.clientY); const s = stadtAuf(f); if (s && s.volk === Z.volk) F.stadt(s.id); });

  tastenUndRand();
  addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    aktivitaet();
    if (e.key === 'Escape') {
      if (Z.zielmodus) { Z.zielmodus = null; overlay.reichweite = null; overlay.gueltig = null; overlay.beschriftung = null; neuZeichnen(); return; }
      if (fensterOffen()) { const f = oberstesFenster(); if (!f.o.modal) f.schliessen(); return; }
      waehle(null); return;
    }
    if (fensterOffen()) return;
    const k = e.key;
    if (k === ' ') { e.preventDefault(); naechsteAktion(); }
    else if (k === 'F1') { e.preventDefault(); F.forschung(); }
    else if (k === 'F2') { e.preventDefault(); F.reich(); }
    else if (k === 'F3') { e.preventDefault(); F.diplomatie(); }
    else if (k === 'F4') { e.preventDefault(); F.rangliste(); }
    else if (k === 'F5') { e.preventDefault(); F.lexikon(); }
    else if (k === 'F6' && FUNKTIONEN.civics) { e.preventDefault(); F.kultur(); }
    else if (k === 'F7' && FUNKTIONEN.civics) { e.preventDefault(); F.regierung(); }
    else if (k === 'F8' && FUNKTIONEN.religion) { e.preventDefault(); F.religion(); }
    else if (k === 'F9') { e.preventDefault(); F.spionage(); }
    else if (k === 'h' || k === 'H') F.hilfe();
    else if (k === 'n' || k === 'N') meldungsListe();
    else if (k === 'e' || k === 'E') ebeneUmschalten();
    else if (k === '+' || k === '=') zoomen(1);
    else if (k === '-') zoomen(-1);
  });
}

async function links(x, y) {
  const feld = feldBeiSchirm(x, y);
  if (feld < 0) return;
  if (Z.zielmodus) { await zielGewaehlt(feld); return; }
  if (overlay.feldKlick) { overlay.feldKlick(feld); return; }
  ton('klick');
  // Einheiten über ihrem Feld anklickbar
  const obj = objektBei(x, y);
  const hier = einheitenAuf(obj ? obj.feld : feld);
  const st = stadtAuf(feld);
  const eigene = hier.filter((e) => e.volk === Z.volk);
  const a = Z.auswahl;
  if (eigene.length) {
    // mehrere eigene Einheiten auf einem Feld: durchschalten, danach die Stadt
    const ids = eigene.map((e) => e.id);
    if (a?.art === 'einheit' && ids.includes(a.id)) {
      const n = ids.indexOf(a.id) + 1;
      if (n < ids.length) return waehle({ art: 'einheit', id: ids[n] });
      if (st && st.feld === aktuellesFeld(eigene[0])) return waehle({ art: 'stadt', id: st.id });
    }
    return waehle({ art: 'einheit', id: ids[0] });
  }
  if (st) return waehle({ art: 'stadt', id: st.id });
  if (hier.length) return waehle({ art: 'einheit', id: hier[0].id });
  waehle({ art: 'feld', id: feld });
  F.tutorialEreignis('feld_angeklickt');
}

async function rechts(x, y) {
  const feld = feldBeiSchirm(x, y);
  if (feld < 0) return;
  if (Z.zielmodus) { await zielGewaehlt(feld); return; }
  await befehlAufFeld(feld);
}
