// Kamera wie in Civilization: feste Blickrichtung nach Norden, Neigung ändert sich mit der Höhe, weiches Fahren und Zoomen.
import { THREE, mitte, masse, feldBei, ebeneVon } from './welt.js';
import { hoeheBei } from './hoehe.js';
import { EB, aktiveEbene, setzeEbene, beiEbenenwechsel } from './ebene.js';

export const kam3d = new THREE.PerspectiveCamera(30, 1, 1, 400); kam3d.rotation.order = 'YXZ';
/** x, z: Blickpunkt am Boden; weite: Abstand der Kamera. ziel*: wohin sie gerade gleitet. zoom: grobes Maß für ältere Aufrufer. */
export const kamera = { x: 160, z: 90, weite: 24, zx: 160, zz: 90, zweite: 24, versatz: 0, zversatz: 0, film: null, get zoom() { return 30 / this.weite; }, set zoom(z) { this.zweite = 30 / Math.max(.3, z); }, get y() { return this.z; } };
export const WEITE_MIN = 6.5, WEITE_MAX = 74;
const strahl = new THREE.Raycaster(), v2 = new THREE.Vector2(), v3 = new THREE.Vector3();
let bildB = 1, bildH = 1;
export function bildGroesse(b, h) { bildB = b; bildH = h; kam3d.aspect = b / h; }
const neigung = (w) => { const t = Math.max(0, Math.min(1, (w - WEITE_MIN) / (56 - WEITE_MIN))); return (41 + 21 * Math.pow(t, .7)) * Math.PI / 180; };
export const begrenzen = () => { const m = masse(aktiveEbene()); kamera.zx = Math.max(0, Math.min(m.b, kamera.zx)); kamera.zz = Math.max(0, Math.min(m.h, kamera.zz)); };

let bodenY = 0;
/** Einen Zeitschritt weitergleiten und die 3D-Kamera setzen; liefert true, solange sie sich bewegt. */
export function kameraSchritt(dt) {
  const k = 1 - Math.exp(-dt * 11), kz = 1 - Math.exp(-dt * 9), dx = kamera.zx - kamera.x, dz = kamera.zz - kamera.z, dw = kamera.zweite - kamera.weite;
  kamera.x += dx * k; kamera.z += dz * k; kamera.weite += dw * kz; kamera.versatz += (kamera.zversatz - kamera.versatz) * (1 - Math.exp(-dt * 6));
  const w = kamera.weite, a = neigung(w); const hy = Math.max(0, hoeheBei(kamera.x, kamera.z)); bodenY += (hy * .6 - bodenY) * Math.min(1, dt * 3);
  // seitlicher Versatz, wenn rechts ein Menü offen ist (Blickpunkt rückt in die freie Fläche)
  const vh = 2 * w * Math.tan(kam3d.fov * Math.PI / 360) * kam3d.aspect * kamera.versatz * .5;
  const f = kamera.film, m = f ? Math.max(0, Math.min(1, f.m)) : 0;
  if (m > 0) { // freie Filmkamera: flacher Blick, Drehung um den Blickpunkt, weich aus der normalen Ansicht überblendet
    const q = m * m * (3 - 2 * m), an = a + (f.neigung - a) * q, d = (f.dreh || 0) * q, l = w + (f.weite - w) * q, x = kamera.x + (f.x - kamera.x) * q, y = bodenY + (f.y - bodenY) * q, z = kamera.z + (f.z - kamera.z) * q;
    kam3d.position.set(x + Math.sin(d) * Math.cos(an) * l, y + Math.sin(an) * l, z + Math.cos(d) * Math.cos(an) * l); kam3d.rotation.set(-an, d, 0);
  } else { kam3d.position.set(kamera.x + vh, bodenY + Math.sin(a) * w, kamera.z + Math.cos(a) * w); kam3d.rotation.set(-a, 0, 0); }
  kam3d.near = Math.max(.5, w * .25); kam3d.far = w * 5 + 30; kam3d.updateProjectionMatrix(); kam3d.updateMatrixWorld();
  return Math.abs(dx) + Math.abs(dz) + Math.abs(dw) + Math.abs(kamera.zversatz - kamera.versatz) > .002;
}
export const filmLaeuft = () => !!kamera.film;
export function kameraSofort() { kamera.x = kamera.zx; kamera.z = kamera.zz; kamera.weite = kamera.zweite; kamera.versatz = kamera.zversatz; bodenY = Math.max(0, hoeheBei(kamera.x, kamera.z)) * .6; kameraSchritt(0); }

/** Schnitt des Sehstrahls mit der Höhe y (sx, sy in CSS-Pixeln). */
export function strahlEbene(sx, sy, y = 0) {
  v2.set(sx / bildB * 2 - 1, 1 - sy / bildH * 2); strahl.setFromCamera(v2, kam3d); const o = strahl.ray.origin, d = strahl.ray.direction, t = (y - o.y) / Math.min(d.y, -.03); return [o.x + d.x * t, o.z + d.z * t];
}
/** Punkt auf dem Gelände unter einem Bildschirmpunkt (Strahl schrittweise verfolgt). */
export function bodenPunkt(sx, sy) {
  v2.set(sx / bildB * 2 - 1, 1 - sy / bildH * 2); strahl.setFromCamera(v2, kam3d); const o = strahl.ray.origin, d = strahl.ray.direction, dy = Math.min(d.y, -.03);
  let t = (1.6 - o.y) / dy; const ende = (-.02 - o.y) / dy, n = 48, s = (ende - t) / n;
  for (let i = 0; i <= n; i++, t += s) { const x = o.x + d.x * t, z = o.z + d.z * t, y = o.y + dy * t; if (y <= Math.max(0, hoeheBei(x, z))) { let a = t - s, b = t; for (let k = 0; k < 6; k++) { const m = (a + b) / 2; if (o.y + dy * m <= Math.max(0, hoeheBei(o.x + d.x * m, o.z + d.z * m))) b = m; else a = m; } return [o.x + d.x * b, o.z + d.z * b]; } }
  return [o.x + d.x * ende, o.z + d.z * ende];
}
export function feldBeiSchirm(sx, sy) { const [x, z] = bodenPunkt(sx, sy); return feldBei(x, z, aktiveEbene()); }
/** Weltpunkt -> Bildschirm [x, y, tiefe] in CSS-Pixeln */
export function schirm(x, y, z) { v3.set(x, y, z).project(kam3d); return [(v3.x + 1) / 2 * bildB, (1 - v3.y) / 2 * bildH, v3.z]; }
/** Sichtbarer Boden: Eckpunkte und umschließendes Rechteck (mit Rand für hohe Dinge). */
export function sichtbarerBoden(rand = 0) {
  const e = [[0, 0], [bildB, 0], [bildB, bildH], [0, bildH]].map(([x, y]) => { const p = strahlEbene(x, y, 0); return { x: p[0], z: p[1] }; });
  return { ecken: e, rechteck: [Math.min(...e.map((p) => p.x)) - rand, Math.min(...e.map((p) => p.z)) - rand, Math.max(...e.map((p) => p.x)) + rand, Math.max(...e.map((p) => p.z)) + rand] };
}

export function zentriereAuf(i, sanft = false, weite = null) {
  if (i == null || i < 0) return;
  if (ebeneVon(i) !== aktiveEbene()) { setzeEbene(ebeneVon(i)); sanft = false; }
  const [x, z] = mitte(i); kamera.zx = x; kamera.zz = z; if (weite) kamera.zweite = weite; if (!sanft) kameraSofort();
}
export function zoomAufWeite(w, sx = bildB / 2, sy = bildH / 2) {
  // so zoomen, dass der Punkt unter dem Mauszeiger stehen bleibt
  const vor = strahlEbene(sx, sy), alt = { x: kamera.x, z: kamera.z, w: kamera.weite };
  w = Math.max(WEITE_MIN, Math.min(WEITE_MAX, w)); kamera.x = kamera.zx; kamera.z = kamera.zz; const vz = strahlVon(kamera.zx, kamera.zz, kamera.zweite, sx, sy), nz = strahlVon(kamera.zx, kamera.zz, w, sx, sy); void vor;
  kamera.x = alt.x; kamera.z = alt.z; kamera.zweite = w; kamera.zx += vz[0] - nz[0]; kamera.zz += vz[1] - nz[1]; begrenzen();
}
function strahlVon(x, z, w, sx, sy) { const a = neigung(w), f = Math.tan(kam3d.fov * Math.PI / 360), nx = (sx / bildB * 2 - 1) * f * kam3d.aspect, ny = (1 - sy / bildH * 2) * f; const dy = -Math.sin(a) + ny * Math.cos(a), dz = -Math.cos(a) - ny * Math.sin(a), t = -(Math.sin(a) * w) / Math.min(dy, -.05); return [x + nx * t, z + Math.cos(a) * w + dz * t]; }
export function zoomen(richtung, sx, sy) { zoomAufWeite(kamera.zweite * Math.pow(1.17, -richtung), sx, sy); }
/** Um Bildschirmpixel verschieben (Ziehen mit der Maus: der Boden bleibt am Zeiger kleben). */
export function verschieben(dx, dy, sofort = false) {
  const m = strahlEbene(bildB / 2, bildH / 2), n = strahlEbene(bildB / 2 - dx, bildH / 2 - dy); kamera.zx += n[0] - m[0]; kamera.zz += n[1] - m[1]; begrenzen(); if (sofort) { kamera.x = kamera.zx; kamera.z = kamera.zz; }
}
const jeEbene = [null, null];
beiEbenenwechsel((neu) => { jeEbene[1 - neu] = { x: kamera.zx, z: kamera.zz, w: kamera.zweite }; const k = jeEbene[neu], m = masse(neu); if (k) { kamera.zx = k.x; kamera.zz = k.z; kamera.zweite = k.w; } else { kamera.zx = m.b * .25; kamera.zz = m.h * .5; kamera.zweite = 24; } });
export const nachEbenenwechsel = () => kameraSofort();
void EB;
