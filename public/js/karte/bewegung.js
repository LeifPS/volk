// Bewegungen: rechnet aus den Gelenken der Modelle Haltungen (Stehen, Gehen, Angriff, Fallen, Arbeit) und legt sie als
// Matrizen in eine Textur. Arme und Beine finden ihren Weg selbst (Zielpunkte für Hände und Füße, zwei Glieder).
import { THREE } from './welt.js';
import { MODELL, MU } from './modelle.js';

const BR = 1024, HO = 2048;
let daten = null, tex = null, regale = [], xFrei = 0;
const fertig = new Map();
export function bewegungInit() { daten = new Float32Array(BR * HO * 4); tex = new THREE.DataTexture(daten, BR, HO, THREE.RGBAFormat, THREE.FloatType); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true; MU.tKnochen.value = tex; }
function platz(knochen, zeilen) { // Regal mit passender Breite suchen
  let r = regale.find((x) => x.k >= knochen && x.k <= Math.max(knochen + 3, knochen * 1.25) && x.y + zeilen <= HO);
  if (!r) { if ((xFrei + knochen) * 3 > BR) { console.warn('Bewegungs-Textur voll'); return null; } r = { x: xFrei, k: knochen, y: 0 }; xFrei += knochen; regale.push(r); }
  const o = { x: r.x, y: r.y }; r.y += zeilen; return o;
}

// ---------- Rechenhilfen ----------
const V = (x, y, z) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), M4 = () => new THREE.Matrix4();
const eu = new THREE.Euler(), EINS = V(1, 1, 1);
const drehQ = (r) => Q().setFromEuler(eu.set(r[0] || 0, r[1] || 0, r[2] || 0, 'YXZ'));
/** Drehung (und Verschiebung) um einen Punkt */
function um(p, r, v = null) { const m = M4().compose(V(p.x, p.y, p.z), Array.isArray(r) ? drehQ(r) : r, EINS).multiply(M4().makeTranslation(-p.x, -p.y, -p.z)); if (v) m.premultiply(M4().makeTranslation(v[0], v[1], v[2])); return m; }
const glatt = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const misch = (a, b, t) => a + (b - a) * t;
const mv = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const { sin, cos, PI, max, min, abs } = Math, TAU = PI * 2;
/** Schlüsselbilder: [[t, wert], ...] mit weichem Übergang */
function spur(u, S) { if (u <= S[0][0]) return S[0][1]; for (let i = 1; i < S.length; i++) if (u <= S[i][0]) { const t = glatt(S[i - 1][0], S[i][0], u), a = S[i - 1][1], b = S[i][1]; return Array.isArray(a) ? mv(a, b, t) : misch(a, b, t); } return S[S.length - 1][1]; }

// ---------- Mensch: Ruhelage in Körperhöhen (x rechts, y hoch, z hinten) ----------
const J = [[0, .50, 0], [0, .60, 0], [0, .84, 0], [.135, .775, 0], [.165, .625, 0], [-.135, .775, 0], [-.165, .625, 0], [.062, .49, 0], [.066, .27, -.005], [-.062, .49, 0], [-.066, .27, -.005], [.172, .475, -.02], [-.172, .475, -.02]].map((p) => V(...p));
const KNOECHEL = [V(.068, .05, 0), V(-.068, .05, 0)];
function glied(S0, E0, H0, basisQ, S, ziel, hinweis) { // zwei Glieder zum Ziel; liefert [Mu, Ml, H, ql]
  const a = E0.distanceTo(S0), b = H0.distanceTo(E0); const d = ziel.clone().sub(S); let l = d.length(); const lm = min(max(l, abs(a - b) + .012), (a + b) * .998); if (l < 1e-5) d.set(0, -1, 0); else d.multiplyScalar(1 / l);
  const H = S.clone().addScaledVector(d, lm), c = (a * a + lm * lm - b * b) / (2 * a * lm), h = hinweis.clone().addScaledVector(d, -hinweis.dot(d)); if (h.lengthSq() < 1e-6) h.set(0, 0, 1); h.normalize();
  const E = S.clone().addScaledVector(d, a * c).addScaledVector(h, a * Math.sqrt(max(0, 1 - c * c)));
  const q1 = Q().setFromUnitVectors(E0.clone().sub(S0).applyQuaternion(basisQ).normalize(), E.clone().sub(S).normalize()).multiply(basisQ);
  const q2 = Q().setFromUnitVectors(H0.clone().sub(E0).applyQuaternion(q1).normalize(), H.clone().sub(E).normalize()).multiply(q1);
  const m = (p0, p, q) => M4().compose(p, q, EINS).multiply(M4().makeTranslation(-p0.x, -p0.y, -p0.z)); return [m(S0, S, q1), m(E0, E, q2), H, q2];
}
/** Haltung P -> 13 Matrizen. Ziele als [rechts, hoch, vorn]. */
function mensch(P) {
  const W = Array.from({ length: 13 }, () => null), z = (p) => V(p[0], p[1], -p[2]); const h = P.h || [0, 0, 0];
  W[0] = um(J[0], P.hr || [0, 0, 0], [h[0], h[1], -h[2]]); W[1] = W[0].clone().multiply(um(J[1], P.b || [0, 0, 0])); W[2] = W[1].clone().multiply(um(J[2], P.k || [0, 0, 0]));
  const q0 = Q().setFromRotationMatrix(W[0]), q1 = Q().setFromRotationMatrix(W[1]); const mitK = P.anKoerper !== false;
  for (const [s, S, E, H, hand, ziel, w] of [[1, 3, 4, 11, 11, P.r || [.19, .47, .03], P.wr], [-1, 5, 6, 12, 12, P.l || [-.19, .47, .03], P.wl]]) {
    const T = z(ziel); if (mitK) T.applyMatrix4(W[1]); const hin = V(s * (P.ell ?? .55), -.55, .75).applyQuaternion(q1);
    const [A, B, HP, q] = glied(J[S], J[E], J[H], q1, J[S].clone().applyMatrix4(W[1]), T, hin); W[S] = A; W[E] = B; const qh = w ? drehQ(w) : q; if (w && P.waffeMit) qh.premultiply(q1); W[hand] = M4().compose(HP, qh, EINS).multiply(M4().makeTranslation(-J[H].x, -J[H].y, -J[H].z));
  }
  for (const [s, S, E, k, ziel] of [[1, 7, 8, 0, P.fr || [.075, .05, 0]], [-1, 9, 10, 1, P.fl || [-.075, .05, 0]]]) { const T = z(ziel); if (P.fussMit) T.applyMatrix4(W[0]); const [A, B] = glied(J[S], J[E], KNOECHEL[k], q0, J[S].clone().applyMatrix4(W[0]), T, V(s * (P.knie ?? .12), 0, -1).applyQuaternion(q0)); W[S] = A; W[E] = B; }
  return W;
}
const fuss = (p, A, hub) => { p = ((p % 1) + 1) % 1; if (p < .58) return [0, misch(A, -A, p / .58)]; const q = (p - .58) / .42; return [sin(q * PI) * hub, misch(-A, A, q * q * (3 - 2 * q))]; };
/** Waffenhaltungen: Ruhe r/l (Hände), wr/wl (Richtung von Waffe und Schild) */
const HALT = {
  zivil: { r: [.21, .50, .08], wr: [-.04, 0, 0], l: [-.19, .47, .03] }, arbeiter: { r: [.20, .56, .12], wr: [.5, 0, -.2], l: [-.19, .47, .03] },
  nah: { r: [.21, .50, .12], wr: [-.75, 0, .12], l: [-.17, .56, .13], wl: [0, 0, 0] }, speer: { r: [.21, .54, .10], wr: [-.05, 0, .02], l: [-.17, .56, .13], wl: [0, 0, 0] },
  zweihand: { r: [.12, .52, .16], wr: [-.45, 0, -.35], l: [.02, .49, .16] }, pike: { r: [.17, .52, .10], wr: [-.05, 0, -.03], l: [.10, .68, .15] },
  gewehr: { r: [.13, .54, .10], wr: [.75, .55, 0], l: [-.04, .64, .17] }, schulter: { r: [.12, .77, .06], wr: [.10, 0, 0], l: [-.02, .74, .16] },
  wurf: { r: [.19, .50, .08], wr: [0, 0, 0], l: [-.19, .47, .03] }, schleuder: { r: [.20, .48, .06], wr: [0, 0, 0], l: [-.19, .47, .03] }, bogen: { r: [.19, .47, .03], l: [-.18, .54, .13], wl: [-.25, 0, .3] },
};
function stehen(art, u) {
  const a = sin(u * TAU), b = sin(u * TAU * 2 + 1), H = HALT[art] || HALT.zivil; const P = { ...H, h: [.006 * a, -.006 - .004 * b, 0], hr: [0, 0, .012 * a], b: [-.02 + .018 * b, .04 * a, 0], k: [.04 + .03 * b, .35 * glatt(.1, .25, u) * (1 - glatt(.42, .55, u)) - .28 * glatt(.62, .72, u) * (1 - glatt(.88, .98, u)), 0], fr: [.085, .05, -.03], fl: [-.08, .05, .035] };
  P.r = [H.r[0], H.r[1] + .006 * b, H.r[2]]; P.l = [H.l[0], H.l[1] + .006 * b, H.l[2]]; return P;
}
function gehen(art, u, A = .155, lauf = 0) {
  const p = u, [y1, f1] = fuss(p, A, .06 + lauf * .06), [y2, f2] = fuss(p + .5, A, .06 + lauf * .06), H = HALT[art] || HALT.zivil, s = sin(u * TAU), d = cos(u * TAU * 2);
  const P = { ...H, h: [0, -.026 - .012 * d - lauf * .02, 0], hr: [-.04 - lauf * .10, .09 * s, 0], b: [-.05 - lauf * .08, -.17 * s, 0], k: [.08 + lauf * .1, .08 * s, 0], fr: [.07, .05 + y1, f1], fl: [-.07, .05 + y2, f2] };
  if (art === 'zivil' || art === 'wurf' || art === 'schleuder' || art === 'arbeiter') { P.r = [.19, .50 + .02 * abs(s), .02 - .11 * cos(u * TAU)]; P.l = [-.19, .50 + .02 * abs(s), .02 + .11 * cos(u * TAU)]; if (art === 'zivil') { P.r = [.21, .52, .10 - .05 * cos(u * TAU)]; } if (art === 'arbeiter') { P.r = [.16, .74, .06]; P.wr = [.9, 0, -.2]; } }
  else if (art === 'bogen') P.r = [.19, .50, .02 - .10 * cos(u * TAU)];
  else { P.r = [H.r[0], H.r[1] + .012 * d, H.r[2] + .02 * s]; P.l = [H.l[0], H.l[1] + .012 * d, H.l[2] + .02 * s]; }
  return P;
}
/** Angriff: u 0..1; bei .42 trifft der Schlag bzw. fällt der Schuss */
function angriff(art, u) {
  const st = { fr: [.10, .05, -.12], fl: [-.09, .05, .12], h: [0, -.035, .02], k: [.05, 0, 0] }, zu = glatt(0, .18, u) * (1 - glatt(.80, 1, u)); const R = stehen(art, 0), Z = (P) => { const O = { ...P }; for (const k of ['r', 'l', 'fr', 'fl', 'h']) O[k] = mv(R[k] || [0, 0, 0], P[k] || R[k] || [0, 0, 0], zu); for (const k of ['wr', 'wl', 'b', 'k', 'hr']) if (P[k] || R[k]) O[k] = mv(R[k] || [0, 0, 0], P[k] || [0, 0, 0], zu); return O; };
  switch (art) {
    case 'nah': { const s1 = spur(u, [[.12, 0], [.30, 1], [.42, 2], [.56, 1.2], [.66, 1], [.78, 2]]), t = min(1, s1), w = max(0, s1 - 1); return Z({ ...st, r: mv(mv([.21, .5, .12], [.22, .93, -.04], t), [.02, .62, .27], w), wr: [misch(misch(-.75, .75, t), -1.95, w), 0, .25 * t - .5 * w], l: [-.13, .64, .19], wl: [0, 0, 0], b: [-.06 - .16 * w, -.35 * t + .75 * w, 0], h: [0, -.035 - .02 * w, .05 * w] }); }
    case 'speer': { const w = spur(u, [[.10, 0], [.28, -.6], [.42, 1], [.55, 0], [.66, -.5], [.78, 1], [.9, 0]]); return Z({ ...st, r: [.17, .68, .05 + .20 * w], wr: [-1.5, 0, 0], l: [-.12, .64, .18], wl: [0, 0, 0], b: [-.10 - .08 * w, -.25 + .3 * w, 0], h: [0, -.04, .05 * w] }); }
    case 'pike': { const w = spur(u, [[.10, 0], [.28, -.6], [.42, 1], [.55, 0], [.66, -.5], [.78, 1], [.9, 0]]); return Z({ ...st, r: [.15, .56, -.02 + .16 * w], wr: [-1.47, 0, 0], l: [.06, .60, .22 + .08 * w], b: [-.12 - .06 * w, .25, 0], h: [0, -.05, .05 * w] }); }
    case 'zweihand': { const s1 = spur(u, [[.10, 0], [.30, 1], [.42, 2], [.55, 1.6], [.70, 1], [.80, 2]]), t = min(1, s1), w = max(0, s1 - 1), r = mv(mv([.12, .52, .16], [.14, .98, -.02], t), [.02, .56, .27], w); return Z({ ...st, r, l: [r[0] - .07, r[1] - .05 + .03 * w, r[2] - .01], wr: [misch(misch(-.45, 1.0, t), -2.0, w), 0, 0], b: [.06 * t - .28 * w, .35 * t * (1 - w) - .25 * w, 0], h: [0, -.035 - .03 * w, .05 * w] }); }
    case 'gewehr': { const k = max(0, 1 - abs(u - .44) * 14) + max(0, 1 - abs(u - .62) * 14) * .9; return Z({ ...st, r: [.10, .745 + .01 * k, .10 - .035 * k], wr: [.02 + .10 * k, 0, 0], l: [.03, .755 + .01 * k, .285 - .03 * k], b: [-.06 + .05 * k, .35, 0], k: [-.04, -.30, -.12] }); }
    case 'schulter': { const k = max(0, 1 - abs(u - .45) * 8); return Z({ ...st, r: [.12, .80, .06 - .05 * k], wr: [.10 + .12 * k, 0, 0], l: [-.01, .78, .20 - .04 * k], b: [-.02 + .10 * k, .15, 0], fr: [.11, .05, -.17], h: [0, -.07, -.02 * k] }); }
    case 'wurf': { const s1 = spur(u, [[.10, 0], [.30, 1], [.42, 2], [.6, 2]]), t = min(1, s1), w = max(0, s1 - 1); return Z({ ...st, r: mv(mv([.19, .5, .08], [.20, .98, -.16], t), [.08, .80, .29], w), l: mv([-.19, .47, .03], [-.14, .80, .22], t * (1 - w)), b: [.12 * t - .30 * w, -.35 * t + .7 * w, 0], h: [0, -.03, .05 * w - .02 * t] }); }
    case 'schleuder': { const w = u * TAU * 5, los = glatt(.40, .46, u); return Z({ ...st, r: [misch(.12 + .07 * cos(w), .06, los), misch(1.0, .82, los), misch(.02 + .07 * sin(w), .28, los)], wr: los > .5 ? [-1.2, 0, 0] : [0, w, 1.5], l: [-.15, .72, .18], b: [-.04 - .15 * los, .3 * los, 0] }); }
    case 'bogen': { const z = spur(u, [[.12, 0], [.36, 1], [.42, 1], [.45, 0], [.60, 0], [.76, .6]]), hoch = .28; return Z({ ...st, l: [-.07, .80, .28], wl: [hoch, 0, 0], r: [misch(-.03, .09, z), misch(.80, .775, z), misch(.24, .02, z)], b: [.04, -.55, 0], k: [.02, .5, 0], ell: 1 }); }
    default: { const w = spur(u, [[.15, 0], [.42, 1], [.8, 0]]); return Z({ ...st, r: [.19, .55 + .2 * w, .1 + .1 * w], b: [-.05, .2 * w, 0] }); }
  }
}
function arbeiten(u) { const s = spur(u, [[0, 0], [.38, 1], [.52, 2], [.62, 1.9], [1, 0]]), t = min(1, s), w = max(0, s - 1), r = mv(mv([.12, .52, .16], [.12, .97, .0], t), [.03, .42, .27], w); return { r, l: [r[0] - .09, r[1] - .03, r[2] + .01], wr: [misch(misch(-.4, .8, t), -1.75, w), 0, 0], b: [.05 * t - .55 * w - .05, .1, 0], k: [-.1, 0, 0], h: [0, -.04 - .03 * w, 0], fr: [.11, .05, -.10], fl: [-.09, .05, .12] }; }
function fallen(art, u) { const p = glatt(.02, .62, u), k = glatt(.0, .25, u) * (1 - glatt(.25, .5, u)), H = HALT[art] || HALT.zivil; return { r: mv(H.r, [.30, .80, .02], p), l: mv(H.l, [-.31, .72, .06], p), wr: mv(H.wr || [0, 0, 0], [-1.5, .9, 0], p), wl: H.wl ? mv(H.wl, [1.3, 0, 0], p) : undefined, h: [0, -.40 * p - .05 * k + (u > .62 ? .015 * sin((u - .62) / .38 * PI) : 0), -.10 * p], hr: [1.42 * p - .12 * k, .25 * p, 0], b: [-.10 * k, 0, 0], k: [-.2 * k, .5 * p, 0], fr: mv([.085, .05, -.03], [.11, .06, .36], p), fl: mv([-.08, .05, .03], [-.13, .09, .28], p) }; }
const reitsitz = { fussMit: true, knie: .55, fr: [.29, .17, .05], fl: [-.29, .17, .05] };
function reiter(art, was, u) {
  const a = sin(u * TAU), P0 = { ...reitsitz, h: [0, .012 * a, 0], b: [-.03 + .03 * a, 0, 0], l: [-.06, .60, .20] };
  const H = { reiter_nah: { r: [.22, .52, .10], wr: [-.15, 0, .1] }, reiter_lanze: { r: [.21, .55, .10], wr: [-.12, 0, .05] }, reiter_bogen: { r: [.10, .58, .16], l: [-.19, .60, .16], wl: [-.1, 0, .2] }, sitz: { r: [.10, .56, .18], wr: [0, 0, 0] } }[art] || { r: [.10, .56, .18] };
  if (was === 'angriff') {
    if (art === 'reiter_lanze') { const w = spur(u, [[0, 0], [.2, 1], [.42, 1.3], [.8, 1], [1, 0]]); return { ...P0, ...H, r: mv(H.r, [.19, .62, .12], min(1, w)), wr: [misch(-.12, -1.52, min(1, w)), 0, 0], b: [-.25 * w, 0, 0] }; }
    if (art === 'reiter_bogen') return { ...angriff('bogen', u), ...reitsitz, h: P0.h };
    if (art === 'reiter_nah') { const s = spur(u, [[.08, 0], [.28, 1], [.42, 2], [.58, 1], [.72, 2], [1, 0]]), t = min(1, s), w = max(0, s - 1); return { ...P0, r: mv(mv(H.r, [.24, .96, .0], t), [.24, .50, .24], w), wr: [misch(misch(-.15, .6, t), -1.8, w), 0, -.15 * t], b: [-.05 - .22 * w, .25 * w, -.12 * w] }; }
  }
  if (was === 'geh') return { ...P0, ...H, h: [0, .006 * a, 0], b: [-.03 + .02 * a, 0, 0] };
  if (was === 'lauf') return { ...P0, ...H, h: [0, .022 * a, 0], b: [-.14 + .07 * a, 0, 0] };
  return { ...P0, ...H, k: [0, .3 * sin(u * TAU), 0] };
}

// ---------- Vierbeiner: 0 Rumpf, 1 Hals, 2 Kopf, 3..10 Beine, 11 Schwanz ----------
function vierbeiner(G, was, u, o = {}) {
  const g = (k) => V(...G[k].slice(1)), W = []; const hoch = G[0][2], a = sin(u * TAU), b = sin(u * TAU * 2); let v = [0, 0, 0], r = [0, 0, 0], hals = [0, 0, 0], kopf = [0, 0, 0], bein = (i) => [0, 0], sw = [.0, .25 * a, .1 * b];
  if (was === 'steh') { const f = o.reiter ? 0 : glatt(.15, .3, u) * (1 - glatt(.75, .9, u)); hals = [-(o.weide ?? .9) * f + .03 * a, .12 * a * (1 - f), 0]; kopf = [.12 * f + .04 * b, 0, 0]; v = [0, .003 * a * hoch, 0]; }
  if (was === 'geh' || was === 'lauf') { // Schritt oder Galopp
    if (was === 'geh') o = { ...o, schritt: true }; else o = { ...o, schritt: !!o.immerSchritt }; const s = o.schritt ? .32 : .62, ph = o.schritt ? [0, .5, .75, .25] : [.0, .12, .52, .62]; bein = (i) => { const p = (u + ph[i]) * TAU, w = sin(p) * s, beug = max(0, cos(p)) * (o.schritt ? .5 : 1.05); return [w + (i > 1 ? -.05 : .05), i > 1 ? beug * .75 : -beug]; };
    v = [0, hoch * (o.schritt ? .012 * b : .055 * sin(u * TAU + 2.2)), 0]; r = [o.schritt ? 0 : .07 * sin(u * TAU + .6), 0, 0]; hals = [o.schritt ? .05 * b : -.12 + .12 * sin(u * TAU + 3.4), 0, 0]; kopf = [.06 * b, 0, 0]; sw = [o.schritt ? .1 : -.7, .15 * a, 0];
  }
  if (was === 'angriff') { const w = spur(u, [[0, 0], [.24, 1], [.44, -.4], [.7, .25], [1, 0]]); r = [.42 * w, 0, 0]; v = [0, hoch * .16 * max(0, w), -hoch * .25 * max(0, -w)]; bein = (i) => i < 2 ? [.9 * max(0, w) + .25 * min(0, w), -1.2 * max(0, w)] : [-.42 * w, 0]; hals = [-.15 * w, 0, 0]; sw = [-.5 * abs(w), .3 * a, 0]; }
  if (was === 'tod') { const p = glatt(.05, .6, u); r = [0, 0, 1.45 * p]; v = [hoch * .15 * p, -hoch * .78 * p, 0]; bein = (i) => [(i < 2 ? .5 : -.35) * p, (i < 2 ? -.5 : .4) * p]; hals = [-.35 * p, 0, 0]; }
  W[0] = um(g(0), r, v); W[1] = W[0].clone().multiply(um(g(1), hals)); W[2] = W[1].clone().multiply(um(g(2), kopf));
  for (let i = 0; i < 4; i++) { const [o1, u1] = bein(i); W[3 + 2 * i] = W[0].clone().multiply(um(g(3 + 2 * i), [o1, 0, 0])); W[4 + 2 * i] = W[3 + 2 * i].clone().multiply(um(g(4 + 2 * i), [u1, 0, 0])); }
  W[11] = W[0].clone().multiply(um(g(11), sw)); return W;
}

// ---------- Zusammengesetzte Einheiten ----------
/** Rahmen eines Menschen im Modell: aus den Schultern und der Hüfte */
function rahmen(G, b) { const p = (k) => V(...G[b + k].slice(1)), re = p(3).sub(p(5)); const H = re.length() / .27; re.normalize(); const ho = V(0, 1, 0), hi = re.clone().cross(ho); const o = p(0).addScaledVector(ho, -.5 * H); return M4().makeBasis(re, ho, hi).setPosition(o).multiply(M4().makeScale(H, H, H)); }
function menschIn(G, b, P, eltern, W) { const B = rahmen(G, b), I = B.clone().invert(), L = mensch(P); for (let k = 0; k < 13; k++) { W[b + k] = B.clone().multiply(L[k]).multiply(I); if (eltern) W[b + k].premultiply(eltern); } }
const N = { steh: [40, 10], geh: [24, 24], lauf: [20, 26], angriff: [36, 20], tod: [24, 20], arbeit: [30, 20] };
/** Haltungsfunktionen je Bauart: (Modell, Bewegung, u, Bild) -> Matrizen aller Knochen. Nur Menschen und Tiere kennen 'lauf'. */
const LAEUFT = new Set(['mensch', 'reiter', 'elefant', 'vierbeiner']);
const ART = {
  mensch(m, was, u) {
    const G = m.gelenke, W = [], art = m.daten.art; let P;
    if (art === 'mech') { const s = sin(u * TAU); if (was === 'geh' || was === 'lauf') { const [y1, f1] = fuss(u, .13, .08), [y2, f2] = fuss(u + .5, .13, .08); P = { h: [.012 * s, -.03 - .018 * cos(u * TAU * 2), 0], hr: [-.03, .06 * s, .02 * s], b: [-.05, -.10 * s, 0], fr: [.072, .05 + y1, f1], fl: [-.072, .05 + y2, f2], r: [.21, .50, .05 - .07 * cos(u * TAU)], l: [-.21, .50, .05 + .07 * cos(u * TAU)] }; } else if (was === 'angriff') { const z = glatt(0, .2, u) * (1 - glatt(.8, 1, u)), k = max(0, sin(u * TAU * 5)) * z * (u > .28 && u < .75 ? 1 : 0); P = { h: [0, -.03 * z, 0], r: mv([.20, .48, .03], [.19, .70, .24 - .03 * k], z), l: mv([-.20, .48, .03], [-.19, .70, .24 - .03 * (z - k)], z), b: [-.05 * z + .02 * k, 0, 0], fr: [.09, .05, -.08 * z], fl: [-.09, .05, .08 * z] }; } else if (was === 'tod') P = fallen('zivil', u); else P = { h: [0, -.01 + .004 * s, 0], b: [0, .25 * s, 0], k: [0, .3 * sin(u * TAU * 2), 0], r: [.20, .48, .04], l: [-.20, .48, .04] }; }
    else P = was === 'geh' ? gehen(art, u) : was === 'lauf' ? gehen(art, u, .27, 1) : was === 'angriff' ? angriff(art, u) : was === 'tod' ? fallen(art, u) : was === 'arbeit' ? arbeiten(u) : stehen(art, u);
    menschIn(G, 0, P, null, W); return W;
  },
  vierbeiner: (m, was, u) => vierbeiner(m.gelenke, was, u, { weide: /krokodil|baer/.test(m.name) ? .15 : /tiger|jaguar|leopard|wolf|fuchs/.test(m.name) ? .3 : /elefant/.test(m.name) ? .2 : 1.0 }),
  reiter(m, was, u) { const G = m.gelenke, W = vierbeiner(G.slice(0, 12), was, u, { reiter: true }); if (was === 'tod') menschIn(G, 12, { ...fallen('nah', u), }, M4().makeTranslation(-.02, -m.daten.gr * .33 * glatt(.05, .6, u), 0), W); else menschIn(G, 12, reiter(m.daten.art, was, u), W[0], W); return W; },
  elefant(m, was, u) { const G = m.gelenke, W = vierbeiner(G.slice(0, 12), was, u, { reiter: true, immerSchritt: true }); for (const b of [12, 25]) menschIn(G, b, was === 'angriff' && b === 25 ? { ...angriff('speer', u), ...reitsitz } : { ...reiter('sitz', was, u), knie: .9, fr: [.20, .28, .16], fl: [-.20, .28, .16] }, W[0], W); return W; },
  gespann(m, was, u) {
    const G = m.gelenke, W = [], np = m.daten.pferde, w0 = np * 12, nl = m.daten.leute || 0, bl = G.length - nl * 13; const g = (k) => V(...G[k].slice(1));
    for (let p = 0; p < np; p++) vierbeiner(G.slice(p * 12, p * 12 + 12), was === 'angriff' ? 'lauf' : was, (u + p * .13) % 1, { reiter: true }).forEach((x, k) => { W[p * 12 + k] = x; });
    const ru = was === 'geh' || was === 'angriff' ? .006 * sin(u * TAU * 3) : 0, p = was === 'tod' ? glatt(.1, .6, u) : 0; W[w0] = um(g(w0), [ru * 1.5, 0, .55 * p], [0, ru * .6 - .02 * p, 0]); for (let k = w0 + 1; k < bl; k++) W[k] = W[w0].clone().multiply(um(g(k), [was === 'geh' || was === 'angriff' ? -u * TAU : 0, 0, 0]));
    for (let l = 0; l < nl; l++) { const P = m.daten.art === 'kutsche' ? { fussMit: true, knie: .2, fr: [.08, .22, .30], fl: [-.08, .22, .30], r: [.08, .56, .22], l: [-.08, .56, .22], h: [0, 0, 0] } : l && was === 'angriff' ? angriff('bogen', u) : { ...stehen(l ? 'bogen' : 'zivil', u), ...(l ? {} : { r: [.08, .60, .24], l: [-.08, .60, .24], wr: undefined }) }; menschIn(G, bl + l * 13, P, W[w0], W); }
    return W;
  },
  geschuetz(m, was, u) {
    const G = m.gelenke, W = [], nl = m.daten.leute, bl = G.length - nl * 13, g = (k) => V(...G[k].slice(1)), wurf = m.daten.wurf, art = was === 'angriff'; let r0 = [0, 0, 0], v0 = [0, 0, 0], r1 = [0, 0, 0], v1 = [0, 0, 0];
    if (art && wurf === 1) { const w = spur(u, [[.30, 0], [.42, 1], [.55, .92], [.70, .95], [1, 0]]); r1 = [-1.5 * w, 0, 0]; r0 = [.05 * max(0, 1 - abs(u - .45) * 8), 0, 0]; } else if (art && wurf === 2) r1 = [spur(u, [[0, 0], [.22, -.4], [.42, .42], [.6, -.35], [.78, .4], [1, 0]]), 0, 0]; else if (art) { const k = u < .42 ? 0 : (1 - glatt(.45, .8, u)) * glatt(.42, .45, u); v0 = [0, .008 * k, .05 * k]; r0 = [.05 * k, 0, 0]; v1 = [0, 0, .05 * k]; } else if (was === 'tod') { const p = glatt(.05, .6, u); r0 = [.25 * p, 0, .5 * p]; v0 = [0, -.02 * p, 0]; r1 = [-.6 * p, 0, 0]; }
    if (was === 'geh') r0 = [.012 * sin(u * TAU * 3), 0, 0]; W[0] = um(g(0), r0, v0); W[1] = W[0].clone().multiply(um(g(1), r1, v1)); for (let k = 2; k < bl; k++) W[k] = W[0].clone().multiply(um(g(k), [was === 'geh' ? -u * TAU : 0, 0, 0]));
    for (let l = 0; l < nl; l++) { const P = was === 'geh' ? { ...gehen('zivil', (u + l * .3) % 1), r: [.12, .62, .26], l: [-.12, .62, .26], wr: undefined } : was === 'tod' ? fallen('zivil', max(0, u - l * .1)) : art ? (l === 0 ? { ...stehen('zivil', 0), r: [.16, misch(.5, 1.0, spur(u, [[.1, 0], [.25, 1], [.40, 1], [.5, 0]])), .12], h: [0, -.02, 0] } : { ...stehen('zivil', 0), h: [0, -.10, 0], r: [.10, .82, .12], l: [-.10, .82, .12], b: [-.2, 0, 0], fr: [.1, .05, -.1], fl: [-.09, .05, .1] }) : stehen('zivil', (u + l * .37) % 1); menschIn(G, bl + l * 13, P, null, W); }
    return W;
  },
  panzer(m, was, u) {
    const G = m.gelenke, g = (k) => V(...G[k].slice(1)), W = [], s = sin(u * TAU), sch = m.daten.schwebt || 0; let r0 = [0, 0, 0], v0 = [0, sch + (sch ? .008 * s : 0), 0], r1 = [0, .30 * sin(u * TAU) * (was === 'steh' ? 1 : 0), 0], v1 = [0, 0, 0], r2 = [0, 0, 0], v2 = [0, 0, 0];
    if (was === 'geh') { r0 = [.010 * sin(u * TAU * 3), 0, .006 * sin(u * TAU * 2)]; r1 = [0, 0, 0]; } if (was === 'angriff') { const k = u < .42 ? 0 : glatt(.42, .44, u) * (1 - glatt(.46, .72, u)); r2 = [.10 * glatt(0, .25, u) * (1 - glatt(.8, 1, u)), 0, 0]; v2 = [0, 0, .06 * k]; r0 = [.06 * k, 0, 0]; } if (was === 'tod') { const p = glatt(0, .5, u); r0 = [.04 * p, 0, .10 * p]; v0 = [0, sch * (1 - p) - .015 * p, 0]; r1 = [.25 * p, .7 * p, .35 * p]; v1 = [.02 * p, .10 * sin(min(1, u * 1.7) * PI) + .015 * p, 0]; r2 = [-.3 * p, 0, 0]; }
    W[0] = um(g(0), r0, v0); W[1] = W[0].clone().multiply(um(g(1), r1, v1)); W[2] = W[1].clone().multiply(um(g(2), r2, v2)); for (let k = 3; k < G.length; k++) W[k] = W[0].clone().multiply(um(g(k), [was === 'geh' ? -u * TAU : 0, 0, 0])); return W;
  },
  fahrzeug(m, was, u) { const G = m.gelenke, g = (k) => V(...G[k].slice(1)), W = [], p = was === 'tod' ? glatt(0, .6, u) : 0; W[0] = um(g(0), [was === 'geh' ? .008 * sin(u * TAU * 3) : 0, 0, .3 * p], [0, was === 'steh' && m.daten.art !== 'lok' ? .0012 * sin(u * TAU * 8) : -.01 * p, 0]); for (let k = 1; k < G.length; k++) W[k] = W[0].clone().multiply(um(g(k), [was === 'geh' ? -u * TAU : 0, 0, 0])); return W; },
  maschine(m, was, u) { const G = m.gelenke, g = (k) => V(...G[k].slice(1)), W = [], s = was === 'arbeit' || was === 'steh' ? 1 : .15, a = sin(u * TAU) * s; W[0] = um(g(0), [0, was === 'arbeit' ? .2 * cos(u * TAU) : 0, was === 'tod' ? .3 * glatt(0, .6, u) : 0]); W[1] = W[0].clone().multiply(um(g(1), [.14 * a, 0, 0])); if (G[2]) W[2] = W[1].clone().multiply(um(g(2), [.38 * sin(u * TAU + 1) * s, 0, 0])); return W; },
  schwebe(m, was, u) { const G = m.gelenke, g = (k) => V(...G[k].slice(1)), W = [], h = m.daten.schwebt || 0, p = was === 'tod' ? glatt(0, .6, u) : 0; W[0] = um(g(0), [was === 'geh' ? -.10 : 0, 0, .5 * p], [0, h * (1 - p) + .010 * sin(u * TAU) * (h > .04 ? 1 : .2), 0]); for (let k = 1; k < G.length; k++) W[k] = W[0].clone().multiply(um(g(k), [0, u * TAU, 0])); return W; },
  schwarm(m, was, u) { const G = m.gelenke, W = [M4()], a = was === 'angriff' ? spur(u, [[0, 0], [.42, 1], [.7, .3], [1, 0]]) : 0, p = was === 'tod' ? glatt(0, .7, u) : 0; for (let k = 1; k < G.length; k++) { const q = k * 2.4, n = 1 + (k % 2), v = V(...G[k].slice(1)); W[k] = um(v, [u * TAU * n, q + u * TAU, 0], [.05 * sin(u * TAU * n + q) - v.x * a * .6, .035 * sin(u * TAU + q * 1.7) - (v.y - .03) * p, .05 * cos(u * TAU * n + q) - a * .30 - v.z * a * .5]); } return W; },
  fische(m, was, u) { return m.gelenke.map((g, k) => { const q = ((u + k * .173) % 1), s = q < .32 ? sin(q / .32 * PI) : 0, d = q < .32 ? q / .32 - .5 : 0; return um(V(...g.slice(1)), [-d * 2.4, 0, 0], [0, s * .13 - .05, -d * .16]); }); },
  wal(m, was, u) { const G = m.gelenke, g = (k) => V(...G[k].slice(1)), h = sin(u * TAU), W = []; W[0] = um(g(0), [.28 * cos(u * TAU), 0, 0], [0, -.06 + .07 * h, 0]); W[1] = W[0].clone().multiply(um(g(1), [.5 * sin(u * TAU * 2 + .5), 0, 0])); return W; },
  schiff(m, was, u) {
    const G = m.gelenke, g = (k) => V(...G[k].slice(1)), D = m.daten, W = [], s = sin(u * TAU), p = was === 'tod' ? glatt(.05, 1, u) : 0, nl = D.leute || 0, bl = G.length - nl * 13, sch = D.schwebt || 0; const kick = was === 'angriff' ? glatt(.42, .45, u) * (1 - glatt(.46, .8, u)) : 0;
    W[0] = um(V(0, 0, 0), [.016 * sin(u * TAU + 1) + .5 * p, 0, .028 * s + .35 * p + (was === 'angriff' ? .03 * kick : 0)], [0, sch * (1 - p) + .008 * sin(u * TAU * 2) - .26 * p, 0]);
    for (let k = 1; k < bl; k++) { let r = [0, 0, 0], v = [0, 0, 0]; if (D.ruder?.includes(k)) { const re = g(k).x > 0 ? 1 : -1, w = was === 'geh' || was === 'angriff' ? 1 : .0; r = [0, re * .30 * sin(u * TAU) * w, re * (.16 * cos(u * TAU) * w + (w ? .02 : .10))]; } else if (D.tuerme?.includes(k)) { r = [0, was === 'steh' ? .25 * sin(u * TAU + k) : 0, 0]; v = [0, 0, g(k).z < 0 ? .015 * kick : -.015 * kick]; } else if (D.ringe?.includes(k)) r = [0, u * TAU, 0]; else if (D.kran === k) r = [.14 * sin(u * TAU), 0, 0]; else if (D.rakete === k) r = [0, 0, 0]; W[k] = W[0].clone().multiply(um(g(k), r, v)); }
    for (let l = 0; l < nl; l++) menschIn(G, bl + l * 13, D.ruder && D.leute === 3 && G.length < 45 ? { fussMit: true, h: [0, -.18, 0], fr: [.08, .28, .26], fl: [-.08, .28, .26], r: [.15, .56, .20 + .05 * s * (was === 'geh')], l: [-.15, .56, .20 + .05 * s * (was === 'geh')], b: [-.1 - .12 * s * (was === 'geh'), 0, 0] } : stehen('zivil', (u + l * .31) % 1), W[0], W); return W;
  },
  uboot(m, was, u) { const G = m.gelenke, s = sin(u * TAU), p = was === 'tod' ? glatt(.05, 1, u) : 0, W = []; W[0] = um(V(0, 0, 0), [.012 * sin(u * TAU + 1) + .4 * p, 0, .018 * s], [0, -.012 + .008 * s - .3 * p - (was === 'angriff' ? .05 * sin(u * PI) : 0), 0]); for (let k = 1; k < G.length; k++) W[k] = W[0].clone(); return W; },
  flug(m, was, u, bildNr) {
    const G = m.gelenke, g = (k) => V(...G[k].slice(1)), D = m.daten, art = D.art, W = [], s = sin(u * TAU), p = was === 'tod' ? glatt(0, .9, u) : 0, nl = D.leute || 0, bl = G.length - nl * 13; const kipp = art === 'heli' ? (was === 'geh' ? -.16 : 0) : 0, roll = (art === 'jet' || art === 'prop' || art === 'raum') && was === 'steh' ? -.38 : .02 * s;
    W[0] = um(V(0, 0, 0), art === 'sonde' ? [.12 * s, u * TAU, 0] : [kipp - .5 * p + (was === 'angriff' && art !== 'ballon' ? -.35 * sin(u * PI) : 0), 0, roll + 1.6 * p], [0, (art === 'ballon' ? .03 : .014) * s - D.schwebt * .92 * p * p, 0]);
    if (art === 'schwarm') for (const [i, k] of (D.einzeln || []).entries()) W[k] = um(g(k), [0, .3 * sin(u * TAU + i), .1 * s], [.05 * sin(u * TAU + i * 1.9), .04 * sin(u * TAU * 2 + i * 2.3) - D.schwebt * .9 * p * (.5 + (i % 3) * .25), .05 * cos(u * TAU + i * 1.3)]).premultiply(W[0]);
    for (let k = 1; k < bl; k++) if (!W[k]) { const S = D.schrauben?.find((x) => x[0] === k), E = W[G[k][0]] || W[0]; W[k] = E.clone().multiply(um(g(k), S ? (S[1] === 'z' ? [0, 0, bildNr * PI / 6] : [0, bildNr * PI / 8 * (k % 2 ? 1 : -1), 0]) : D.ringe?.includes(k) ? [0, u * TAU, 0] : [0, 0, 0])); }
    for (let l = 0; l < nl; l++) menschIn(G, bl + l * 13, { fussMit: true, h: [0, -.02, 0], r: [.10, .60, .18], l: [-.10, .60, .18], ...(art === 'ballon' ? { k: [.1, .8 * s, 0] } : { fr: [.06, .30, .30], fl: [-.06, .30, .30] }) }, W[0], W); return W;
  },
  rakete(m, was, u) { const G = m.gelenke, g = (k) => V(...G[k].slice(1)), D = m.daten, W = [], p = was === 'tod' ? glatt(0, .6, u) : 0, sch = D.schwebt || 0; W[0] = um(V(0, 0, 0), [0, 0, .25 * p], [0, sch * (1 - p) + (sch ? .006 * sin(u * TAU) : 0), 0]); W[1] = W[0].clone(); const los = was === 'angriff' ? max(0, (u - .30) / .7) ** 2 : 0; W[2] = W[0].clone().multiply(um(g(2), [0, 0, 0], [0, los * 2.2, -los * 5])); if (los > .98) W[2] = M4().makeScale(0, 0, 0); for (let k = 3; k < G.length; k++) W[k] = W[1].clone().multiply(um(g(k), [was === 'geh' ? -u * TAU : 0, 0, 0])); return W; },
  sonde(m, was, u) { const W = ART.flug(m, was, u, 0), D = m.daten; if (D.rakete != null && was === 'angriff') W[D.rakete] = W[0].clone().multiply(M4().makeTranslation(0, -(max(0, (u - .3) / .12) ** 2) * .6, 0)); return W; },
};
ART.unbekannt = (m) => m.gelenke.map(() => M4());

/** Bewegungen eines Modells: { steh: [zeile, bilder, bilderJeSekunde], geh, angriff, tod, arbeit } */
export function bewegungen(name) {
  const m = typeof name === 'string' ? MODELL.get(name) : name; if (!m || !m.gelenke) return null; if (m.takte) return m.takte;
  const D = m.daten, schl = [D.anim, D.art, D.anim === 'vierbeiner' ? m.name : '', D.schwebt, D.wurf, JSON.stringify(m.gelenke), JSON.stringify(D.tuerme || 0)].join('|'); if (fertig.has(schl)) return (m.takte = fertig.get(schl));
  const f = ART[D.anim] || ART.unbekannt, nk = m.gelenke.length, T = {}; const was = ['steh', 'geh', 'angriff', 'tod', ...(LAEUFT.has(D.anim) ? ['lauf'] : []), ...(D.art === 'arbeiter' || D.anim === 'maschine' ? ['arbeit'] : [])]; if (['fische', 'wal'].includes(D.anim)) was.length = 1;
  for (const w of was) {
    let [n, fps] = N[w]; if (w === 'steh' && (D.schrauben || D.ringe)) { n = 48; fps = 24; } if (w === 'steh' && ['fische', 'wal'].includes(D.anim)) { n = 48; fps = 8; } if (w === 'geh' && D.art === 'mech') fps = 16; if (w === 'geh' && (D.schrauben)) n = 24; if (w === 'geh' && D.anim === 'schiff') { n = 32; fps = 14; }
    const o = platz(nk, n); if (!o) return null; const einmal = w === 'angriff' || w === 'tod';
    for (let i = 0; i < n; i++) { const W = f(m, w, i / (einmal ? n - 1 : n), i); for (let k = 0; k < nk; k++) { const e = (W[k] || M4()).elements, q = ((o.y + i) * BR + (o.x + k) * 3) * 4; daten.set([e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]], q); } }
    T[w] = [o.x * 4096 + o.y, n, einmal ? -fps : fps];
  }
  if (!T.lauf) T.lauf = T.geh || T.steh; if (!T.geh) T.geh = T.steh; if (!T.angriff) T.angriff = T.steh;
  tex.needsUpdate = true; fertig.set(schl, T); return (m.takte = T);
}
