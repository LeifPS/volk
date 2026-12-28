// Einheiten und Tiere: Trupps mit Bewegung, Kämpfe Schlag für Schlag, Flugzeuge auf Kreisbahnen, Boote für Truppen auf See.
import { mitte, ebeneVon, feldBei, S3, THREE } from './welt.js';
import { hoeheBei } from './hoehe.js';
import { Schwarm, MU, MODELL, paketLaden, volkRGB, WERTE } from './modelle.js';
import { bewegungen } from './bewegung.js';
import { FIGUREN } from './figuren_daten.js';
import { bauten } from './bauten.js';
import * as K from './kamera.js';
import * as FX from './effekte.js';
import { karte } from '../../shared/karte.js';
import { nachbarn, EBENEN } from '../../shared/hex.js';
import { EINHEIT, GELAENDE } from '../../shared/daten/index.js';
import { hash01 } from '../../shared/zufall.js';
import { Z, erkundet, aktuellesFeld, aktuelleHp, serverJetzt, volk, an } from '../kern/zustand.js';

const { sin, cos, PI, min, max, hypot, atan2, abs } = Math, TAU = PI * 2;
let szene = null, zeit = 0, E0 = 0; const schwaerme = new Map(), trupps = new Map(), kaempfe = [], tote = [], angefragt = new Set();
export const zahlen = []; // aufsteigende Schadenszahlen für die Schilder: { x, y, z, text, farbe, t0 }
const TIER_ZAHL = { wolf: 3, baer: 1, tiger: 1, jaguar: 1, krokodil: 1, schneeleopard: 1 };
const WASSER = new Set(['see_zivil', 'see_nah', 'see_fern', 'u_boot', 'traeger', 'transport']), LUFT = new Set(['jaeger', 'bomber', 'rakete', 'atom']);
export const bereichVon = (d) => !d ? 'land' : WASSER.has(d.klasse) ? 'see' : LUFT.has(d.klasse) ? 'luft' : 'land';
/** natürliches Tempo (Einheiten/s) und Weg je Bewegungszyklus */
const GANG = { mensch: [.30, .165], reiter: [.62, .24], elefant: [.34, .34], vierbeiner: [.40, .22], gespann: [.55, .24], geschuetz: [.24, .30], panzer: [.6, .20], fahrzeug: [.7, .24], maschine: [.4, .3], rakete: [.6, .23], schiff: [.6, .35], uboot: [.6, .35], mix: [.34, .165], schwebe: [.8, .5], schwarm: [.7, .5], flug: [1.2, .5], sonde: [.8, .5] };

function figurenVon(e) {
  if (e.tier) { const n = TIER_ZAHL[e.tier] || 1; return { fig: Array.from({ length: n }, (_, k) => ['t_' + e.tier, n > 1 ? [-.16, .17, .0][k] : 0, n > 1 ? [-.05, .02, .22][k] : 0]), anim: 'vierbeiner', art: 'tier' }; }
  return FIGUREN[e.typ] || FIGUREN.krieger;
}
function paketFuer(e) { return e.tier ? 'tiere' : 'einheiten' + (EINHEIT[e.typ]?.zeitalter ?? 0); }
let offen = 0; export const einheitenLaden = () => offen > 0;
function laden(p) { if (!angefragt.has(p)) { angefragt.add(p); offen++; paketLaden(p).catch((x) => console.warn(x.message)).finally(() => { offen--; }); } }

/** Ort laut Marschweg (Weltkoordinaten) und Laufrichtung */
export function wegOrt(e) {
  if (!e.pfad?.length) { const [x, z] = mitte(e.feld); return { x, z, dx: 0, dz: 0, v: 0 }; } const jetzt = serverJetzt(); let von = e.feld, vonT = null;
  for (let k = 0; k < e.pfad.length; k++) { const p = e.pfad[k]; if (p.t <= jetzt) { von = p.f; vonT = p.t; continue; } const t0 = vonT ?? (k === 0 ? p.t - (e.pfad[1] ? e.pfad[1].t - p.t : 30000) : e.pfad[k - 1].t), T = max(1, p.t - t0), q = max(0, min(1, (jetzt - t0) / T)), [ax, az] = mitte(von), [bx, bz] = mitte(p.f); return { x: ax + (bx - ax) * q, z: az + (bz - az) * q, dx: bx - ax, dz: bz - az, v: hypot(bx - ax, bz - az) / T * 1000, q, ziel: p.f }; }
  const [x, z] = mitte(von); return { x, z, dx: 0, dz: 0, v: 0 };
}
/** Stehplätze: so verteilt, dass sich Einheiten auf einem Feld nicht verdecken */
const PLATZ_FELD = [[[0, .04]], [[-.36, .10], [.36, .10]], [[-.42, .22], [.42, .22], [0, -.24]], [[-.42, .30], [.42, .30], [-.36, -.30], [.36, -.30]]], PLATZ_BAU = [[0, .46], [-.50, .34], [.50, .34], [-.30, .66], [.32, .66]];
const PLATZ_STADT = [[0, .37], [-.52, 1.02], [.52, 1.02], [-1.04, .74], [1.04, .74], [0, 1.24], [-.9, 1.3], [.9, 1.3], [-1.4, .2], [1.4, .2]];
let staedte = new Map(), platzVon = new Map();
function plaetzeVerteilen() {
  const a = Z.ansicht; staedte = new Map(Object.values(a.staedte).map((s) => [s.feld, s])); const je = new Map(); platzVon = new Map();
  for (const e of Object.values(a.einheiten)) { if (e.in || (e.pfad?.length && wegOrt(e).v > 0)) continue; const f = aktuellesFeld(e); if (ebeneVon(f) !== E0) continue; if (!je.has(f)) je.set(f, []); je.get(f).push(e); }
  const k = karte(); for (const [f, L] of je) {
    L.sort((x, y) => (EINHEIT[x.typ]?.klasse === 'zivil' ? 1 : 0) - (EINHEIT[y.typ]?.klasse === 'zivil' ? 1 : 0) || String(x.id).localeCompare(String(y.id))); const fd = a.felder[f], st = staedte.has(f), bau = fd && (fd.d || fd.db || fd.wu || fd.wb || fd.v), g = GELAENDE[k.gelaende[f]]; let n = 0, w = 0;
    for (const e of L) { const b = bereichVon(EINHEIT[e.typ]); let p; if (st && b === 'see') { const [mx, mz] = mitte(f); const N = nachbarn(f).filter((q) => GELAENDE[k.gelaende[q]].wasser); if (N.length) { const q = N[w++ % N.length], [nx, nz] = mitte(q); p = [(nx - mx) * .86 + (w > N.length ? .4 : 0), (nz - mz) * .86]; } } p ||= st ? PLATZ_STADT[n++ % PLATZ_STADT.length] : bau ? PLATZ_BAU[n++ % PLATZ_BAU.length] : PLATZ_FELD[min(3, L.length - 1)][n++ % min(4, L.length)]; platzVon.set(String(e.id), p); }
    void g;
  }
}

class Trupp {
  constructor(e) { this.id = String(e.id); this.typ = e.typ; this.tier = e.tier; this.volk = e.volk; const o = this.zielOrt(e); this.x = o.x; this.z = o.z; this.saat = hash01(+this.id.replace(/\D/g, '') || 1, 5); this.w = PI + .45 - this.saat * .5; this.clip = 'steh'; this.t0 = zeit - this.saat * 9; this.fps = null; this.hp = aktuelleHp(e); this.blitz = 0; this.schw = 0; this.ein = 0; }
  zielOrt(e) { const o = wegOrt(e), p = o.v > 0 ? null : platzVon.get(String(e.id)); this.v = o.v; this.ziel = o; return p ? { x: o.x + p[0], z: o.z + p[1], dx: 0, dz: 0 } : o; }
}
const zuW = (dx, dz) => atan2(-dx, -dz);
function drehen(tr, w, k) { let d = w - tr.w; while (d > PI) d -= TAU; while (d < -PI) d += TAU; tr.w += d * min(1, k); return abs(d); }

// ---------- Kämpfe ----------
/** Geschossart nach Einheit */
function waffeVon(ev) { if (ev.typ === 'stadt') { const st = [...staedte.values()].find((s) => s.feld === ev.von), za = st?.zeitalter ?? 0; return za < 3 ? 'pfeil' : za < 7 ? 'kanone' : za < 9 ? 'laser' : 'plasma'; } return FIGUREN[ev.typ]?.feuer || (ev.fern ? 'pfeil' : null); }
function kampfBeginnt(liste) {
  for (const ev of liste) {
    if (ebeneVon(ev.nach) !== E0) continue; if (ev.art === 'atom') { const [x, z] = mitte(ev.nach); FX.danach(1.2, () => FX.atompilz(x, hoeheBei(x, z), z)); continue; }
    const A = ev.ae != null ? trupps.get(String(ev.ae)) : null, volkA = A?.volk ?? null; let V = [...trupps.values()].filter((t) => t !== A && !t.tot && t.feld === ev.nach && (volkA == null || t.volk !== volkA || t.tier)); V = V.slice(0, 2);
    const k = { ev, A, V, t0: zeit, gross: A && ['schiff', 'flug', 'panzer', 'uboot'].includes(figurenVon(A).anim) }; const [nx, nz] = mitte(ev.nach); k.nx = V[0]?.x ?? nx; k.nz = V[0]?.z ?? nz;
    if (A) { k.ax = A.x; k.az = A.z; } else [k.ax, k.az] = mitte(ev.von); const D = hypot(k.nx - k.ax, k.nz - k.az) || .01; k.D = D;
    if (!ev.fern && A) { k.halt = min(D, (staedte.has(ev.nach) ? 1.0 : k.gross ? .95 : .52)); k.anlauf = max(.45, (D - k.halt) / 1.5); k.treffer = k.anlauf + .76; k.ende = k.anlauf + 1.85; k.dauer = k.ende + .1; }
    else fernkampf(k);
    if (A) { A.kampf = k; A.hpFest = A.hp; } for (const v of V) { v.kampf ||= k; v.hpFest = v.hp; }
    const y = (x, z) => max(0, hoeheBei(x, z)); FX.danach(k.treffer, () => { if (!ev.fern) FX.einschlag('nah', k.nx, y(k.nx, k.nz), k.nz); for (const v of V) { v.blitz = ev.schadenV ? 1 : 0; v.hpFest = null; } if (ev.schadenV) zahlen.push({ x: k.nx, y: y(k.nx, k.nz) + .62, z: k.nz, text: '−' + Math.round(ev.schadenV), farbe: '#ff7a5c', t0: zeit }); });
    if (!ev.fern) FX.danach(k.treffer + .72, () => { FX.einschlag('nah', k.nx, y(k.nx, k.nz), k.nz); }); FX.danach(ev.fern ? k.treffer + .2 : k.treffer + .45, () => { if (A) { A.hpFest = null; if (ev.schadenA) { A.blitz = .8; zahlen.push({ x: A.x, y: y(A.x, A.z) + .62, z: A.z, text: '−' + Math.round(ev.schadenA), farbe: '#ffb45c', t0: zeit }); } } });
    kaempfe.push(k); K.melden?.();
  }
}
function fernkampf(k) {
  const { ev, A } = k, art = waffeVon(ev) || 'pfeil', F = A ? figurenVon(A) : null, y0 = max(0, hoeheBei(k.ax, k.az)), y1 = max(0, hoeheBei(k.nx, k.nz)), flieger = F?.anim === 'flug', nass = GELAENDE[karte().gelaende[ev.nach]]?.wasser; k.art = art; k.flieger = flieger && k.D > 1.2 && ['jet', 'prop', 'raum'].includes(MODELL.get(F.fig[0][0])?.daten.art);
  const L = max(.01, k.D), dx = (k.nx - k.ax) / L, dz = (k.nz - k.az) / L, w = zuW(dx, dz), los = k.flieger ? max(.8, k.D / 2.6) : .25 + .76; k.anlauf = .25; k.los = los;
  const orte = []; const hoch = !A ? .55 : F.anim === 'schiff' ? .16 : F.anim === 'panzer' ? .16 : F.anim === 'flug' ? .5 : F.anim === 'geschuetz' ? .15 : F.art === 'mech' ? .3 : .28; const vorn = F?.anim === 'panzer' ? .36 : F?.anim === 'geschuetz' ? .32 : .10;
  if (A) for (const [, fx, fy] of F.fig) { const X = k.ax + fx * cos(w) - (fy + vorn) * sin(w), Zz = k.az - fx * sin(w) - (fy + vorn) * cos(w); orte.push([X, y0 + hoch, Zz]); } else for (let q = 0; q < 4; q++) orte.push([k.ax + (q - 1.5) * .22, y0 + hoch, k.az + .5]);
  let salven = { salve: 7, schuss: 3, raketen: 6, flak: 6, laser: 2, pfeil: 2, pulver: 1 }[art] || 1; if (F?.anim === 'schiff' && ['pulver', 'kanone', 'pfeil'].includes(art)) { salven = 1; const n = 5; orte.length = 0; for (let q = 0; q < n; q++) { const s = (q - 2) * .16; orte.push([k.ax + dz * s * 0 + dx * .1 + (-dz) * s, y0 + .14, k.az + dz * .1 + dx * s]); } }
  let erst = 9; orte.forEach(([x, y, z], q) => { for (let s = 0; s < salven; s++) { const wart = los + q * .045 + s * (art === 'raketen' ? .13 : art === 'pfeil' ? .55 : .075), str = art === 'kanone' ? .05 : .16, b = [k.nx + (Math.random() - .5) * str * 2, y1 + (nass ? .1 : .06) + Math.random() * .12, k.nz + (Math.random() - .5) * str * 2]; let a = [x, y, z]; if (k.flieger) a = [k.nx - dx * .5 + (Math.random() - .5) * .2, y0 + .55, k.nz - dz * .5]; const artK = art === 'bombe' && !k.flieger ? 'granate_' : art; if (!k.flieger) FX.danach(wart, () => FX.muendung(artK, x, y, z, dx, dz)); const an = FX.geschoss(artK, a, b, wart, () => FX.einschlag(artK, b[0], y1, b[2], nass && Math.random() < .5)); erst = min(erst, an); } });
  k.treffer = erst; k.ende = max(los + 1.1, erst + .5) + (k.flieger ? k.D / 2.6 : 0); k.dauer = k.ende;
}

// ---------- Zeichnen ----------
const vorrat = { steh: 0 };
function schwarm(name) { let s = schwaerme.get(name); if (!s) { const m = MODELL.get(name); if (!m) return null; const T = bewegungen(m); if (!T) return null; s = new Schwarm(m, szene, { figur: true }); s.T = T; s.n = 0; schwaerme.set(name, s); } return s; }
/** Eine Figur eintragen. clip: Name der Bewegung, t0: Beginn, tempo: Vielfaches der Bildrate */
function figur(name, x, y, z, w, F, gr, misch, blitz, clip, t0, fps) {
  const s = schwarm(name); if (!s) return false; if (s.n + 1 > s.platz) { s.zahl = s.n; s.wachsen(s.n + 32); } const o = s.n * WERTE, d = s.daten; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = w; d[o + 4] = F[0]; d[o + 5] = F[1]; d[o + 6] = F[2]; d[o + 7] = gr; d[o + 8] = misch; d[o + 9] = blitz; d[o + 10] = 0; d[o + 11] = 0;
  const T = s.T[clip] || s.T.steh, q = s.n * 4; s.takte[q] = T[0]; s.takte[q + 1] = T[1]; s.takte[q + 2] = fps == null ? T[2] : T[2] < 0 ? -abs(fps) : fps; s.takte[q + 3] = t0; s.n++; return true;
}
/** Menschen und Reiter stehen etwas größer auf der Karte, damit man sie auch von weiter weg gut erkennt */
const GROESSER = { mensch: 1.34, reiter: 1.24, geschuetz: 1.16, panzer: 1.14, tier: 1.15 }, groesseVon = (d) => d.art === 'mech' ? 1.08 : GROESSER[d.anim] || 1;
const hoehenMerk = new Map();
function truppHoehe(F) { const n = F.fig[0][0]; let h = hoehenMerk.get(n); if (h == null) { const m = MODELL.get(n); if (!m) return .35; h = m.grenzen[4]; if (m.daten.anim === 'mensch' && m.daten.art !== 'mech') h = m.daten.gr * 1.12; else if (m.daten.anim === 'reiter') h = m.daten.gr * .655 + m.daten.gh * .55; h *= groesseVon(m.daten); hoehenMerk.set(n, h); } return h; }
const SETS = [[[0, 0]], [[-.21, -.04], [.21, .04]], [[-.25, .12], [.25, .12], [0, -.24]]];
function truppZeichnen(tr, F, y0, lauf, hp, form, O = {}) {
  const inStadt = staedte.has(tr.feld), farbe = volkRGB(volk(tr.volk)?.farbe || '#8a8a8a'), sets = SETS[min(2, form || 0)], n = F.fig.length, m = max(1, Math.ceil(n * sets.length * min(1, hp / 100 + .02))); let k = 0; const c = cos(tr.w), s = sin(tr.w), eng = sets.length > 1 ? .84 : 1.12;
  for (const [sx, sy] of sets) for (const [name, fx, fy] of F.fig) {
    if (k >= m) break; const md = MODELL.get(name); if (!md) { k++; continue; } const ax = fx * eng + sx * (n < 3 ? 1.35 : 1), ay = fy * eng + sy * (n < 3 ? 1.5 : 1); let x = tr.x + ax * c - ay * s, z = tr.z - ax * s - ay * c, w = tr.w + (n > 1 ? (hash01(k, 31) - .5) * .25 * (lauf ? .3 : 1) : 0), y = O.fest ?? (y0 == null ? max(0, hoeheBei(x, z)) : y0); const anim = md.daten.anim;
    if (anim === 'flug' || anim === 'sonde') { const h = md.daten.schwebt * 1.15; y = max(0, hoeheBei(tr.x, tr.z)) + h; if (['jet', 'prop', 'raum'].includes(md.daten.art) && !O.gerade) { const r = .46 + .05 * n, v = .50, wi = zeit * v / r + k / m * TAU + tr.saat * 6; x = tr.x + cos(wi) * r; z = tr.z + sin(wi) * r; w = zuW(-sin(wi), cos(wi)); } }
    let clip = tr.clip, t0 = tr.t0 - (['angriff', 'tod'].includes(clip) ? hash01(k, 77) * -.16 : hash01(k + tr.saat * 99, 41) * 4), fps = tr.fps; if (tr.sink) y -= tr.sink; if (O.anim && anim !== F.anim && F.anim === 'mix' && clip === 'geh') fps = null;
    figur(name, x, y, z, w, farbe, (O.gr || 1) * (inStadt ? 1 : groesseVon(md.daten)), .5 + (hash01(k + tr.saat * 50, 12) - .5) * .9, tr.blitz, clip, t0, fps); k++;
  }
}
function clipSetzen(tr, c, fps = null) { if (tr.clip !== c) { tr.clip = c; tr.t0 = zeit - (c === 'steh' || c === 'geh' ? tr.saat * 3 : 0); tr.fps = fps; } else if (fps != null && tr.fps && abs(fps / tr.fps - 1) > .22) { const p = (zeit - tr.t0) * tr.fps; tr.fps = fps; tr.t0 = zeit - p / fps; } else if (fps != null && !tr.fps) tr.fps = fps; }
const BOOTE = ['e_boot_0', 'e_boot_0', 'e_boot_0', 'e_fleute_0', 'e_transportschiff_0', 'e_transportschiff_0', 'e_landungsschiff_0', 'e_landungsschiff_0', 'e_bodeneffekt_transporter_0', 'e_bodeneffekt_transporter_0', 'e_bodeneffekt_transporter_0'], BOOT_GR = { e_boot_0: 1.15, e_fleute_0: .72, e_transportschiff_0: .72, e_landungsschiff_0: .66, e_bodeneffekt_transporter_0: .8 };

const FREI = [null, null];
/** Platz in den Wäldern: je Feld Ort und Stärke (wächst und schwindet weich) */
function freiTextur(e) { if (!FREI[e]) { const E = EBENEN[e], t = new THREE.DataTexture(new Float32Array(E.anzahl * 4), E.breite, E.hoehe, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; FREI[e] = { t, an: new Map() }; } return FREI[e]; }
function freiSetzen(e, dt) { const T = freiTextur(e), d = T.t.image.data, E = EBENEN[e], neu = new Map(); MU.tFrei.value = T.t; for (const s of sichtbare) { const f = feldBei(s.x, s.z, e); if (f < 0 || neu.has(f)) continue; neu.set(f, s); } let ge = false; for (const [f, s] of neu) { const o = (f - E.start) * 4, v = T.an.get(f) || 0, n = min(1, v + dt * 3.5); if (n !== v || abs(d[o] - s.x) > .01 || abs(d[o + 1] - s.z) > .01) { ge = true; d[o] = s.x; d[o + 1] = s.z; d[o + 2] = n; d[o + 3] = .62; T.an.set(f, n); } } for (const [f, v] of T.an) if (!neu.has(f)) { const n = v - dt * 2.5, o = (f - E.start) * 4; ge = true; d[o + 2] = max(0, n); if (n <= 0) T.an.delete(f); else T.an.set(f, n); } if (ge) T.t.needsUpdate = true; }

/** Schilderdaten je sichtbarer Einheit (für Banner und Anklicken) */
export const sichtbare = [];
export const truppVon = (id) => trupps.get(String(id));
export const einheiten = {
  init(sz) { szene = sz; FX.init(sz); an('kampf', (l) => { try { kampfBeginnt(l); } catch (x) { console.error(x); } }); },
  ebene(e) { E0 = e; MU.tFrei.value = freiTextur(e).t; trupps.clear(); kaempfe.length = 0; tote.length = 0; this.neu = true; },
  neu: true, aendern() { this.neu = true; },
  schritt(lage) {
    const { t, dt, e, boden, sichtbar, wetter } = lage; zeit = t / 1000; E0 = e; const a = Z.ansicht, [rx0, rz0, rx1, rz1] = boden.rechteck; if (this.neu) { this.neu = false; plaetzeVerteilen(); }
    for (const s of schwaerme.values()) s.n = 0; sichtbare.length = 0; const kg = karte().gelaende;
    // Verschwundene Einheiten: im Kampf gefallen oder einfach fort
    for (const [id, tr] of trupps) { const x = a.einheiten[id]; if (x && !x.in && ebeneVon(aktuellesFeld(x)) === e) continue; trupps.delete(id); tr.sterben = tr.kampf ? tr.kampf.t0 + tr.kampf.treffer + (tr.kampf.ev.fern ? .05 : tr.kampf.A === tr ? .5 : .72) : zeit; tr.gefallen = !!tr.kampf && !(tr.kampf.A === tr && LUFT.has(EINHEIT[tr.typ]?.klasse) && /rakete|atom/.test(EINHEIT[tr.typ].klasse)); if (!x?.in) tote.push(tr); }
    for (const x of Object.values(a.einheiten)) {
      if (x.in) continue; const f = aktuellesFeld(x); if (ebeneVon(f) !== e || !erkundet(f) || !(x.volk === Z.volk || sichtbar.has(f))) { if (trupps.has(String(x.id)) && !trupps.get(String(x.id)).kampf) trupps.delete(String(x.id)); continue; }
      let tr = trupps.get(String(x.id)); if (!tr) trupps.set(String(x.id), tr = new Trupp(x)); tr.typ = x.typ; const F = figurenVon(x), d = EINHEIT[x.typ]; tr.feld = f; tr.volk = x.volk; const o = tr.zielOrt(x), [nat, zyk] = GANG[F.anim] || GANG.mensch; const bereich = x.tier ? 'land' : bereichVon(d), nassF = !!GELAENDE[kg[f]]?.wasser && e === 0, imBoot = !x.tier && bereich === 'land' && nassF && F.anim !== 'flug' && F.anim !== 'schwebe';
      const vis = tr.x > rx0 - 1.5 && tr.x < rx1 + 1.5 && tr.z > rz0 - 1.5 && tr.z < rz1 + 1.5; if (vis) { laden(paketFuer(x)); if (imBoot) laden('einheiten' + (volk(x.volk)?.zeitalter ?? 0) ); }
      tr.blitz = max(0, tr.blitz - dt * 5); tr.hp = tr.hpFest != null ? tr.hpFest : tr.hp + (aktuelleHp(x) - tr.hp) * min(1, dt * 4); let tempo = 0, gerade = false; const kf = tr.kampf;
      if (kf && zeit - kf.t0 < kf.dauer) { // mitten im Kampf
        const u = zeit - kf.t0, ich = kf.A === tr, gx = ich ? kf.nx : kf.ax, gz = ich ? kf.nz : kf.az;
        if (ich && !kf.ev.fern) { if (u < kf.anlauf) { const q = min(1, u / kf.anlauf), s = (kf.D - kf.halt) / kf.D * (q * q * (3 - 2 * q)); tr.x = kf.ax + (kf.nx - kf.ax) * s; tr.z = kf.az + (kf.nz - kf.az) * s; clipSetzen(tr, 'lauf'); } else if (tr.clip !== 'angriff') { clipSetzen(tr, 'angriff'); tr.t0 = zeit; } drehen(tr, zuW(kf.nx - tr.x, kf.nz - tr.z), dt * 14); }
        else if (ich && kf.flieger) { const hin = min(1, u / kf.los), zur = max(0, min(1, (u - kf.los) / max(.1, kf.dauer - kf.los))); const s = hin < 1 ? hin * hin * (3 - 2 * hin) : 1 - zur * zur * (3 - 2 * zur); const ox = tr.x, oz = tr.z; tr.x = kf.ax + (kf.nx - kf.ax) * s + sin(s * PI) * (zur > 0 ? .7 : 0); tr.z = kf.az + (kf.nz - kf.az) * s; if (hypot(tr.x - ox, tr.z - oz) > 1e-4) drehen(tr, zuW(tr.x - ox, tr.z - oz), dt * 9); clipSetzen(tr, 'geh'); gerade = true; }
        else if (ich) { drehen(tr, zuW(gx - tr.x, gz - tr.z) + (F.anim === 'schiff' && ['pulver', 'pfeil', 'kanone'].includes(kf.art) ? PI / 2 : 0), dt * 10); if (u > .25 && !kf.geschossen) { kf.geschossen = true; clipSetzen(tr, 'angriff'); tr.t0 = zeit; } }
        else { if (u > .1) drehen(tr, zuW(gx - tr.x, gz - tr.z), dt * 8); if (!kf.ev.fern && u > kf.anlauf + .28 && !tr.wehrt) { tr.wehrt = true; clipSetzen(tr, 'angriff'); tr.t0 = zeit; } else if (!tr.wehrt && tr.clip !== 'steh') clipSetzen(tr, 'steh'); }
      } else {
        if (kf) { tr.kampf = null; tr.wehrt = false; tr.hpFest = null; clipSetzen(tr, 'steh'); }
        const dx = o.x - tr.x, dz = o.z - tr.z, D = hypot(dx, dz), marsch = tr.v > 0; if (D > 6) { tr.x = o.x; tr.z = o.z; } else if (D > .004) { const v = max(marsch ? tr.v * 1.02 : 0, min(nat * 1.7, .12 + D * 1.6)), s = min(1, v * dt / D); tr.x += dx * s; tr.z += dz * s; tempo = D * s / max(dt, .001); if (D * s > 1e-5) drehen(tr, marsch && D < .5 ? zuW(o.dx, o.dz) : zuW(dx, dz), dt * 7); }
        if (marsch) tempo = max(tempo, tr.v); tr.schw += ((tempo > .015 ? 1 : 0) - tr.schw) * min(1, dt * 8); if (tr.schw > .5) { if (tempo > nat * 1.25 && MODELL.get(F.fig[0][0])) clipSetzen(tr, 'lauf', max(16, min(40, tempo / (zyk * 1.7) * 20))); else clipSetzen(tr, 'geh', max(F.anim === 'schiff' ? 7 : 9.5, min(40, tempo / zyk * 24))); } else if (x.arbeit && F.art === 'arbeiter') { clipSetzen(tr, 'arbeit'); if (Math.random() < dt * 1.1) FX.wolke(tr.x + (Math.random() - .5) * .4, max(0, hoeheBei(tr.x, tr.z)), tr.z + (Math.random() - .5) * .3, 2, .08, '#b09a74', .9, { al: .4 }); } else clipSetzen(tr, 'steh');
      }
      if (!vis) continue; const land = bereich === 'land' && !nassF, y0 = F.anim === 'schiff' || F.anim === 'uboot' ? 0 : null; let hoch = truppHoehe(F);
      if (imBoot) { const za = volk(x.volk)?.zeitalter ?? 0; let b = BOOTE[max(0, min(10, za))]; if (!MODELL.has(b)) { const pz = { e_boot_0: 0, e_fleute_0: 3, e_transportschiff_0: 4, e_landungsschiff_0: 6, e_bodeneffekt_transporter_0: 8 }[b]; laden('einheiten' + pz); } const c = tr.clip === 'geh' || tr.clip === 'lauf' ? 'geh' : 'steh'; figur(b, tr.x, 0, tr.z, tr.w, volkRGB(volk(x.volk)?.farbe || '#888'), BOOT_GR[b], .5, tr.blitz, c, tr.t0 - 2, c === 'geh' ? 13 : null); hoch = .5; }
      else truppZeichnen(tr, F, y0, tempo > .02, tr.hp, x.formation, { gerade: gerade || (tr.v > 0 && F.anim === 'flug') });
      // Kielwasser und Staub
      if (tempo > .03 && Math.random() < dt * 9) { const bx = sin(tr.w), bz = cos(tr.w); if ((y0 === 0 || imBoot) && F.anim !== 'flug') { for (const s of [-1, 1]) FX.teilchen(tr.x - bx * .35 + cos(tr.w) * s * .06, .012, tr.z - bz * .35 - sin(tr.w) * s * .06, cos(tr.w) * s * .10, 0, -sin(tr.w) * s * .10, [.03, .13], 1.8, '#e8f2f4', 5, { al: .35, br: .6 }); } else if (land && ['reiter', 'gespann', 'panzer', 'fahrzeug', 'rakete', 'elefant'].includes(F.anim)) FX.teilchen(tr.x + bx * .22 + (Math.random() - .5) * .2, max(0, hoeheBei(tr.x, tr.z)) + .02, tr.z + bz * .22, bx * .05, .05, bz * .05, [.04, .14], 1.2, '#b8a27c', 0, { al: .30 }); }
      const flug = F.anim === 'flug' || F.anim === 'sonde', yb = y0 === 0 || imBoot ? 0 : max(0, hoeheBei(tr.x, tr.z)); sichtbare.push({ id: x.id, e: x, feld: tr.feld, x: tr.x, y: yb + (flug ? (MODELL.get(F.fig[0][0])?.daten.schwebt || .5) * 1.15 + .22 : hoch) + .06, z: tr.z, yb, hp: tr.hp, lauf: tr.v > 0, q: tr.ziel?.q, imBoot, kampf: !!tr.kampf });
    }
    freiSetzen(e, dt);
    // Gefallene
    for (let k = tote.length - 1; k >= 0; k--) { const tr = tote[k], u = zeit - tr.sterben, F = figurenVon(tr); if (!tr.gefallen || u > 4.2) { tote.splice(k, 1); continue; } if (u >= 0 && tr.clip !== 'tod') { tr.clip = 'tod'; tr.t0 = zeit; tr.fps = null; tr.blitz = 0; if (['panzer', 'fahrzeug', 'schiff', 'flug', 'geschuetz'].includes(F.anim) && (EINHEIT[tr.typ]?.zeitalter ?? 0) >= 4) FX.explosion(tr.x, max(0, hoeheBei(tr.x, tr.z)) + (F.anim === 'flug' ? .4 : 0), tr.z, .8); } else if (u < 0 && tr.kampf && !tr.wehrt && tr.kampf.A !== tr && !tr.kampf.ev.fern && zeit - tr.kampf.t0 > tr.kampf.anlauf + .28) { tr.wehrt = true; tr.clip = 'angriff'; tr.t0 = zeit; } else if (u < 0 && tr.kampf?.A === tr && !tr.kampf.ev.fern) { const kf = tr.kampf, uu = zeit - kf.t0; if (uu < kf.anlauf) { const q = min(1, uu / kf.anlauf), s = (kf.D - kf.halt) / kf.D * (q * q * (3 - 2 * q)); tr.x = kf.ax + (kf.nx - kf.ax) * s; tr.z = kf.az + (kf.nz - kf.az) * s; tr.clip = 'lauf'; drehen(tr, zuW(kf.nx - tr.x, kf.nz - tr.z), dt * 14); } else if (tr.clip !== 'angriff') { tr.clip = 'angriff'; tr.t0 = zeit; } }
      tr.sink = max(0, u - 2.4) * .16; truppZeichnen(tr, F, F.anim === 'schiff' || F.anim === 'uboot' ? 0 : null, false, 100, 0, { gerade: true }); }
    for (let k = kaempfe.length - 1; k >= 0; k--) if (zeit - kaempfe[k].t0 > kaempfe[k].dauer + 1) kaempfe.splice(k, 1);
    // Tiere auf Rohstofffeldern: grasen, ab und zu ein paar Schritte
    if (K.kamera.weite < 48) for (const T of bauten.tiere()) for (const [name, x, z, w, nass, s] of T) { if (name === 't_fisch' || name === 't_wal') { figur(name, x, 0, z, w, [1, 1, 1], name === 't_wal' ? 1.1 : 1.15, s, 0, 'steh', zeit * 0 - s * 7, null); continue; } const per = 13 + s * 9, u = zeit / per + s * 31, n = Math.floor(u), q = u - n, P = (m) => [x + (hash01(n + m, s * 999) - .5) * .34, z + (hash01(n + m, s * 777) - .5) * .30], A = P(0), B = P(1), g = min(1, q * per / 2.6), px = A[0] + (B[0] - A[0]) * g, pz = A[1] + (B[1] - A[1]) * g, h = hoeheBei(px, pz); if (h < .02) continue; const wn = zuW(B[0] - A[0], B[1] - A[1]); figur(name, px, h, pz, wn, [1, 1, 1], .92, s, 0, g < 1 ? 'geh' : 'steh', -s * 5, g < 1 ? 17 : null); }
    for (const s of schwaerme.values()) if (s.n || s.zahl) s.zahlSetzen(s.n);
    FX.schritt(lage, bauten.rauch(), K.kamera.weite); void wetter;
  },
  treffer(sx, sy) { let best = null, bd = 1e9; const g = 900 / K.kamera.weite; for (const s of sichtbare) { const [x, y] = K.schirm(s.x, s.yb + .16, s.z), dx = (sx - x) / g, dy = (sy - y) / g, d = dx * dx + dy * dy; if (abs(dx) < .33 && dy > -.36 && dy < .24 && d < bd) { bd = d; best = { art: 'einheit', id: s.e.id, feld: aktuellesFeld(s.e) }; } } return best; },
};
void vorrat; void S3;
