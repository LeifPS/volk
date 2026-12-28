// Schilder über der Karte: Banner der Städte, Fahnen der Einheiten, Schadenszahlen und Feldbeschriftungen.
// Alles sind normale Seitenelemente, die jedes Bild an ihren Platz über dem 3D-Modell geschoben werden.
import { mitte, ebeneVon } from './welt.js';
import { hoeheBei } from './hoehe.js';
import * as K from './kamera.js';
import { sichtbare, zahlen, bereichVon } from './einheiten.js';
import { ui } from '../ui/basis.js';
import { sprite, glyphPfad, hatSprite } from '../grafik/bilder.js';
import { EINHEIT, ZEITALTER } from '../../shared/daten/index.js';
import { Z, erkundet, serverJetzt, volk, melde, aktuellesFeld } from '../kern/zustand.js';

let ebene = null, staedteE, einheitenE, zahlenE; const banner = new Map(), fahnen = new Map(), marken = new Map(), buerger = new Map(), offeneZahlen = [];
export const anzeige = { overlay: null, name: () => '' };
const neu = (tag, klasse, eltern) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (eltern) eltern.append(e); return e; };
const SVG = 'http://www.w3.org/2000/svg';
export const helligkeit = (h) => { const n = parseInt((h || '#888888').slice(1), 16); return (.299 * (n >> 16) + .587 * ((n >> 8) & 255) + .114 * (n & 255)) / 255; };
const dunkler = (h, f) => { const n = parseInt((h || '#888888').slice(1), 16); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(f < 1 ? v * f : v + (255 - v) * (f - 1)))).toString(16).padStart(2, '0')).join(''); };

function aufbauen() {
  ebene = neu('div'); ebene.id = 'schilder'; document.body.append(ebene); staedteE = neu('div', 'sch-staedte', ebene); einheitenE = neu('div', 'sch-einheiten', ebene); zahlenE = neu('div', 'sch-zahlen', ebene);
}

// ---------- Einheiten ----------
const FORM = { militaer: 'M20 2 L37 6 L37 25 Q37 37 20 46 Q3 37 3 25 L3 6 Z', zivil: 'M20 3 A18 18 0 1 1 19.9 3 Z', heiler: 'M8 3 H32 Q37 3 37 8 V32 Q37 37 32 37 H8 Q3 37 3 32 V8 Q3 3 8 3 Z', boot: 'M3 5 H37 V40 L20 31 L3 40 Z' };
/** Fahne als SVG-Text; auch für die Oberfläche (Auswahl, Listen) nutzbar */
export function fahnenSVG(typ, farbe, o = {}) {
  const hell = helligkeit(farbe) > .60, z = hell ? '#141b28' : '#fff8e6', d = EINHEIT[typ], form = o.boot ? 'boot' : d?.klasse === 'sanitaeter' ? 'heiler' : ['zivil', 'haendler', 'see_zivil'].includes(d?.klasse) ? 'zivil' : 'militaer', id = 'fg' + farbe.slice(1), rund = form === 'zivil', m = rund ? 21 : form === 'militaer' ? 22 : 20;
  return `<svg viewBox="0 0 40 48" class="sch-form ${form}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${dunkler(farbe, 1.22)}"/><stop offset=".5" stop-color="${farbe}"/><stop offset="1" stop-color="${dunkler(farbe, .62)}"/></linearGradient></defs><path d="${FORM[form]}" fill="#070c15" opacity=".55" transform="translate(0 1.6)"/><path d="${FORM[form]}" fill="url(#${id})" stroke="#0a111d" stroke-width="3.4" stroke-linejoin="round"/><path class="sch-rand" d="${FORM[form]}" fill="none" stroke="${o.eigen === false ? '#c8ccd2' : '#e9c877'}" stroke-width="1.5" stroke-linejoin="round"/><g transform="translate(20 ${m}) scale(.0495) translate(-256 -256)"><path d="${glyphPfad('einheit', typ)}" fill="${z}"/></g></svg>`;
}
const STATUS = { befestigt: 'befestigen', schlafen: 'schlafen', erkunden: 'erkunden' };
function fahne(s) {
  let f = fahnen.get(s.id); const e = s.e, v = volk(e.volk), farbe = v?.farbe || '#888888'; if (!f) { const el = neu('div', 'sch-einheit', einheitenE); f = { el, sig: '', hpE: null }; el.addEventListener('pointerdown', (ev) => ev.stopPropagation()); el.addEventListener('click', (ev) => { ev.stopPropagation(); melde('schild', { art: 'einheit', id: s.id }); }); el.addEventListener('contextmenu', (ev) => { ev.preventDefault(); melde('schild_rechts', aktuellesFeld(Z.ansicht.einheiten[s.id] || e)); }); fahnen.set(s.id, f); }
  const eigen = e.volk === Z.volk, st = !eigen ? null : e.befoerderbar ? 'befoerderung' : e.arbeit || e.modus === 'auto_arbeit' ? 'arbeiten' : e.route ? 'handel' : STATUS[e.modus] || null; const sig = [e.typ, farbe, e.formation || 0, e.bef?.length || 0, st, s.imBoot, eigen, e.tier].join('|');
  if (sig !== f.sig) { f.sig = sig; let h; if (e.tier) h = '<div class="sch-tier"></div>'; else { h = fahnenSVG(e.typ, farbe, { boot: s.imBoot, eigen }); if (e.formation) h += `<svg class="sch-winkel" viewBox="0 0 40 18">${[0, 1].slice(0, e.formation).map((k) => `<path d="M8 ${14 - k * 7} L20 ${7 - k * 7} L32 ${14 - k * 7}" fill="none" stroke="#0a111d" stroke-width="6"/><path d="M8 ${14 - k * 7} L20 ${7 - k * 7} L32 ${14 - k * 7}" fill="none" stroke="#ffd566" stroke-width="3"/>`).join('')}</svg>`; if (e.bef?.length) h += `<div class="sch-sterne">${'<i></i>'.repeat(Math.min(5, e.bef.length))}</div>`; }
    f.el.innerHTML = h + '<div class="sch-hp"><b></b></div>'; if (st) { const c = sprite('ui', st), k = neu('canvas', 'sch-status', f.el); k.width = k.height = 48; const x = k.getContext('2d'); x.imageSmoothingQuality = 'high'; if (c) x.drawImage(c, 0, 0, 48, 48); } f.hp = f.el.querySelector('.sch-hp'); f.b = f.hp.firstChild; f.el.classList.toggle('fremd', !eigen); }
  const hp = Math.max(0, Math.min(100, s.hp)); f.hp.style.display = hp < 99.4 ? '' : 'none'; if (hp < 99.4) { f.b.style.width = hp + '%'; f.b.style.background = hp > 60 ? '#6cd04e' : hp > 30 ? '#f1c343' : '#ea5a3c'; }
  f.el.classList.toggle('an', Z.auswahl?.art === 'einheit' && Z.auswahl.id === e.id); return f;
}

// ---------- Städte ----------
function stadtBanner(st, spion) {
  let b = banner.get(st.id); const v = volk(st.volk), farbe = v?.farbe || '#888888', eigen = st.volk === Z.volk; if (!b) { const el = neu('div', 'sch-stadt', staedteE); b = { el, sig: '' }; el.addEventListener('pointerdown', (ev) => ev.stopPropagation()); el.addEventListener('click', (ev) => { ev.stopPropagation(); melde('schild', { art: 'stadt', id: st.id }); }); el.addEventListener('dblclick', (ev) => { ev.stopPropagation(); melde('schild_doppelt', { art: 'stadt', id: st.id }); }); el.addEventListener('contextmenu', (ev) => { ev.preventDefault(); melde('schild_rechts', st.feld); }); banner.set(st.id, b); }
  const l = eigen ? (st.bau || []).filter((x) => x.fertig_um).sort((p, q) => p.fertig_um - q.fertig_um) : [], sig = JSON.stringify([st.name, st.bev, farbe, st.hauptstadt, v?.art, eigen, l.map((x) => x.id), st.staerke, st.hp != null, spion, eigen && !l.length, st.zeitalter]);
  if (sig !== b.sig) {
    b.sig = sig; const hell = helligkeit(farbe) > .60; b.el.style.setProperty('--vf', farbe); b.el.style.setProperty('--vh', dunkler(farbe, 1.18)); b.el.style.setProperty('--vd', dunkler(farbe, .55)); b.el.style.setProperty('--vt', hell ? '#101828' : '#fffaf0'); b.el.className = 'sch-stadt' + (eigen ? ' eigen' : '') + (v?.art === 'stadtstaat' ? ' stadtstaat' : '') + (st.hauptstadt ? ' haupt' : '');
    b.el.innerHTML = `<div class="sch-oben"><div class="sch-schild"><svg viewBox="0 0 512 512"><path d="${glyphPfad('ui', 'schild')}"/></svg><span></span></div><div class="sch-shp"><b></b></div></div><div class="sch-leib"><div class="sch-bev"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17.5"/><circle class="w" cx="20" cy="20" r="17.5" pathLength="100"/></svg><span></span></div><div class="sch-name"></div></div>`;
    b.el.querySelector('.sch-name').textContent = st.name; if (st.hauptstadt) b.el.querySelector('.sch-name').insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 512 512"><path d="${glyphPfad('ui', 'krone')}"/></svg>`); b.el.querySelector('.sch-bev span').textContent = st.bev; b.oben = b.el.querySelector('.sch-oben'); b.shp = b.el.querySelector('.sch-shp b'); b.sta = b.el.querySelector('.sch-schild span'); b.w = b.el.querySelector('.sch-bev .w'); b.ringe = [];
    const leib = b.el.querySelector('.sch-leib'); for (const x of l.slice(0, 3)) { const r = neu('div', 'sch-bau', leib); r.innerHTML = '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17.5"/><circle class="w" cx="20" cy="20" r="17.5" pathLength="100"/></svg>'; const kat = x.art === 'einheit' ? 'einheit' : x.art === 'wunder' ? 'wunder' : x.art === 'distrikt' ? 'distrikt' : 'gebaeude', c = hatSprite(kat, x.id) ? sprite(kat, x.id, { farbe }) : sprite('ui', 'produktion'); const k = neu('canvas', '', r); k.width = k.height = 64; const q = k.getContext('2d'); q.imageSmoothingQuality = 'high'; if (c) q.drawImage(c, 0, 0, 64, 64); b.ringe.push([r.querySelector('.w'), x]); }
    if (eigen && !l.length) { const r = neu('div', 'sch-bau leer', leib); r.innerHTML = `<svg viewBox="0 0 512 512"><path d="${glyphPfad('ui', 'bau')}"/></svg>`; } if (spion) { const r = neu('div', 'sch-bau spion' + (spion === 2 ? ' aktiv' : ''), leib); r.innerHTML = `<svg viewBox="0 0 512 512"><path d="${glyphPfad('ui', eigen ? 'schild' : 'sicht')}"/></svg>`; }
  }
  if (st.hp != null && st.maxhp) { const q = Math.max(0, Math.min(1, st.hp / st.maxhp)); b.oben.style.display = q < .999 || st.staerke != null ? '' : 'none'; b.shp.style.width = q * 100 + '%'; b.shp.style.background = q > .5 ? '' : q > .25 ? '#f1c343' : '#ea5a3c'; b.sta.textContent = st.staerke != null ? Math.round(st.staerke) : ''; } else b.oben.style.display = 'none';
  if (eigen && st.bedarf) b.w.style.strokeDasharray = Math.max(0, Math.min(100, (st.nahrung || 0) / st.bedarf * 100)) + ' 200'; const j = serverJetzt(); for (const [r, x] of b.ringe) r.style.strokeDasharray = Math.max(0, Math.min(100, (j - x.start) / Math.max(1, x.fertig_um - x.start) * 100)) + ' 200'; return b;
}

const FELD_ZEICHEN = { arbeit: 'bevoelkerung', frei: 'bevoelkerung', grenze: 'plus', ziel: 'karte' };
function feldMarke(i, f) {
  const el = neu('div', 'sch-feld ' + (f.art === 'ziel' ? 'grenze ziel' : f.art), staedteE); el.innerHTML = `<button class="sch-buerger"><svg viewBox="0 0 512 512"><path d="${glyphPfad('ui', FELD_ZEICHEN[f.art])}"/></svg></button><div class="sch-ertrag">${f.ertrag}</div>`; const k = el.firstChild; k.setAttribute('aria-label', f.name || 'Feld');
  k.addEventListener('pointerdown', (ev) => ev.stopPropagation()); k.addEventListener('click', () => anzeige.overlay.feldKlick?.(i)); if (f.tip) anzeige.tip?.(k, f.tip); return { el };
}

let letzte = 0;
export const schilder = {
  init() { aufbauen(); },
  ebene() { for (const M of [banner, fahnen, marken, buerger]) { for (const b of M.values()) b.el.remove(); M.clear(); } },
  schritt({ t, e, sichtbar }) {
    const a = Z.ansicht, w = K.kamera.weite, H = innerHeight, B = innerWidth; void sichtbar; const gr = Math.max(.56, Math.min(1.18, 20 / w * .62 + .42)) * Math.pow(ui.zoom, .75); ebene.classList.toggle('fern', w > 46); ebene.style.setProperty('--s', gr.toFixed(3));
    const lahm = t - letzte > 200; if (lahm) letzte = t;
    // Städte
    const da = new Set(), stadtY = new Map(), spione = new Map(); for (const x of Object.values(a.einheiten)) if (x.volk === Z.volk && x.spion && ['vor_ort', 'mission'].includes(x.spion.phase)) spione.set(x.spion.stadt, x.spion.phase === 'mission' ? 2 : spione.get(x.spion.stadt) || 1);
    for (const st of Object.values(a.staedte)) { if (ebeneVon(st.feld) !== e || !erkundet(st.feld)) continue; const [x, z] = mitte(st.feld), [sx, sy, sz] = K.schirm(x, Math.max(0, hoeheBei(x, z)) + .62, z - .1); if (sz > 1 || sx < -160 || sx > B + 160 || sy < -40 || sy > H + 60) continue; da.add(st.id); stadtY.set(st.feld, sy); const b = lahm || !banner.has(st.id) ? stadtBanner(st, spione.get(st.id) || 0) : banner.get(st.id); b.el.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,0) translate(-50%,-100%) scale(var(--s))`; b.el.style.zIndex = Math.round(sy) + (Z.auswahl?.art === 'stadt' && Z.auswahl.id === st.id ? 5000 : 0); b.el.classList.toggle('an', Z.auswahl?.art === 'stadt' && Z.auswahl.id === st.id); }
    for (const [id, b] of banner) if (!da.has(id)) { b.el.remove(); banner.delete(id); }
    // Einheiten
    const dort = new Set(); for (const s of sichtbare) { let [sx, sy, sz] = K.schirm(s.x, s.y, s.z); if (!s.lauf && stadtY.has(s.feld) && sy < stadtY.get(s.feld) + 38 * gr && sy > stadtY.get(s.feld) - 60 * gr) sy = stadtY.get(s.feld) + 38 * gr; // Schild der Besatzung unter dem Stadtnamen halten
      if (sz > 1 || sx < -40 || sx > B + 40 || sy < -20 || sy > H + 60) continue; dort.add(s.id); const f = lahm || !fahnen.has(s.id) ? fahne(s) : fahnen.get(s.id); f.el.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,0) translate(-50%,-100%) scale(var(--s))`; f.el.style.zIndex = Math.round(sy); if (s.kampf) fahne(s); }
    for (const [id, f] of fahnen) if (!dort.has(id)) { f.el.remove(); fahnen.delete(id); }
    // Schadenszahlen
    while (zahlen.length) { const n = zahlen.shift(), el = neu('div', 'sch-zahl', zahlenE); el.textContent = n.text; el.style.color = n.farbe; offeneZahlen.push({ ...n, el, t }); }
    for (let k = offeneZahlen.length - 1; k >= 0; k--) { const n = offeneZahlen[k], p = (t - n.t) / 1500; if (p >= 1) { n.el.remove(); offeneZahlen.splice(k, 1); continue; } const [sx, sy] = K.schirm(n.x, n.y + p * .35, n.z), g = p < .12 ? .5 + p / .12 * .75 : Math.max(1, 1.25 - (p - .12) * 2); n.el.style.transform = `translate3d(${sx}px,${sy}px,0) translate(-50%,-50%) scale(${g})`; n.el.style.opacity = p > .65 ? (1 - p) / .35 : 1; }
    // Bürger und Erträge auf den Feldern, solange das Stadtfenster die Felder zeigt
    const F2 = anzeige.overlay?.felder; if (F2 || buerger.size) { const noetig = new Set(); if (F2) for (const [i, f] of F2) { if (ebeneVon(i) !== e) continue; noetig.add(i); let m = buerger.get(i); const sig = f.art + f.ertrag; if (!m || m.sig !== sig) { m?.el.remove(); m = feldMarke(i, f); m.sig = sig; buerger.set(i, m); } const [x, z] = mitte(i), [sx, sy, sz] = K.schirm(x, Math.max(0, hoeheBei(x, z)) + .1, z + .18); m.el.style.display = sz > 1 ? 'none' : ''; m.el.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) scale(${(Math.max(.62, Math.min(1.15, 17 / w)) * Math.pow(ui.zoom, .7)).toFixed(3)})`; } for (const [i, m] of buerger) if (!noetig.has(i)) { m.el.remove(); buerger.delete(i); } }
    // Beschriftete Felder (Nachbarschaftsbonus bei der Wahl eines Bauplatzes)
    const B2 = anzeige.overlay?.beschriftung; if (B2 || marken.size) { const noetig = new Set(); if (B2) for (const [i, text] of B2) { if (ebeneVon(i) !== e) continue; noetig.add(i); let m = marken.get(i); if (!m) { m = { el: neu('div', 'sch-marke', zahlenE) }; marken.set(i, m); } m.el.textContent = text; const [x, z] = mitte(i), [sx, sy] = K.schirm(x, Math.max(0, hoeheBei(x, z)) + .1, z); m.el.style.transform = `translate3d(${sx}px,${sy}px,0) translate(-50%,-50%)`; } for (const [i, m] of marken) if (!noetig.has(i)) { m.el.remove(); marken.delete(i); } }
  },
};
void bereichVon; void ZEITALTER;
