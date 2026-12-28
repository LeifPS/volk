// Straßen, Schienen und Magnetbahnen: Bänder, die sich dem Boden anschmiegen. Verlauf wie bisher aus den Verbindungsdaten (wk) des Servers.
import { THREE, mitte, GLSL } from './welt.js';
import { GU } from './gelaende.js';
import { hoeheBei } from './hoehe.js';
import { EBENEN, idxE, nachbar } from '../../shared/hex.js';
import { hash01 } from '../../shared/zufall.js';
import { Z, erkundet } from '../kern/zustand.js';
import { FACH } from './natur.js';

const ARTEN = ['pfad', 'strasse', 'pflasterstrasse', 'eisenbahn', 'autobahn', 'magnetbahn'];
const BREIT = [.075, .088, .10, .125, .155, .085];

const material = () => {
  const m = new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, GU, { uNachtW });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 lage; uniform sampler2D tHoehe; uniform vec2 uGroesse; varying vec4 vL; varying vec3 vWelt; varying vec3 vNb;')
      .replace('#include <beginnormal_vertex>', 'vec2 gp=position.xz/uGroesse; float e_=.09; float hx=textureLod(tHoehe,gp+vec2(e_,0.)/uGroesse,0.).r-textureLod(tHoehe,gp-vec2(e_,0.)/uGroesse,0.).r, hz=textureLod(tHoehe,gp+vec2(0.,e_)/uGroesse,0.).r-textureLod(tHoehe,gp-vec2(0.,e_)/uGroesse,0.).r; vec3 objectNormal=normalize(vec3(-hx,2.*e_,-hz)); vNb=objectNormal;')
      .replace('#include <begin_vertex>', 'float hh=textureLod(tHoehe,gp,0.).r; float fern=distance(cameraPosition.xz,position.xz); vec3 transformed=vec3(position.x,(position.y>.045?max(hh,.02):hh)+position.y+.004+fern*.00035,position.z); vL=lage; vWelt=transformed;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL.replace('uniform vec2 uFelder;', 'uniform vec2 uFelder; uniform highp sampler2DArray tBoden,tBodenN; uniform sampler2D tRausch; uniform float uNah,uZeit,uNachtW; varying vec4 vL; varying vec3 vWelt; varying vec3 vNb;') + `
vec3 wN; float wR,wM; vec3 wE; vec4 weg(){ float art=floor(vL.z+.5), teil=floor(vL.w+.5), u=vL.x, v=vL.y; vec2 p=vWelt.xz; vec4 r=texture(tRausch,p*.9), r2=texture(tRausch,p*.23); wN=vec3(0.,0.,1.); wR=.95; wM=0.; wE=vec3(0.); vec3 c; float a=1.; float au=abs(u);
  if(teil>.5){ if(teil<1.5){ wR=.35; wM=.6; return vec4(vec3(.42,.43,.45)*(.8+.3*r.x),1.); } if(teil<2.5){ wR=.4; return vec4(vec3(.80,.83,.88)*(.92+.1*r.x),1.); } wE=vec3(.08,.62,.95)*(1.2+1.1*uNachtW)*(.7+.6*smoothstep(.2,.0,abs(fract(v*.8-uZeit*.55)-.5))); return vec4(.05,.3,.45,1.); }
  if(art<.5){ vec3 e=texture(tBoden,vec3(p/1.7,11.)).rgb; wN=texture(tBodenN,vec3(p/1.7,11.)).rgb*2.-1.; float rille=smoothstep(.16,.0,abs(au-.42)); c=e*mix(1.12,.80,rille)*(.85+.3*r2.y); a=1.-smoothstep(.48+.38*r.y,.95,au); }
  else if(art<1.5){ vec3 e=texture(tBoden,vec3(p/1.3,11.)).rgb, g=texture(tBoden,vec3(p/1.1,14.)).rgb; wN=texture(tBodenN,vec3(p/1.1,14.)).rgb*2.-1.; float rille=smoothstep(.14,.0,abs(au-.4)); c=mix(e,g*vec3(1.05,1.,.92),.6)*mix(1.08,.82,rille); a=1.-smoothstep(.72+.2*r.y,1.,au); }
  else if(art<2.5){ vec2 q=vec2(u*2.4,v*26.); q.x+=mod(floor(q.y),2.)*.5; vec2 f=fract(q)-.5; float z=hz(floor(q)+7.); float fuge=smoothstep(.36,.47,max(abs(f.x),abs(f.y))); c=mix(vec3(.30,.285,.26)*(.72+.55*z),vec3(.075,.068,.055),fuge); wN=vec3(f*(1.-fuge)*.7,1.); if(au>.84)c=vec3(.36,.34,.31)*(.8+.3*hz(vec2(floor(v*14.),sign(u)))); a=1.-smoothstep(.95,1.,au); }
  else if(art<3.5){ vec3 g=texture(tBoden,vec3(p/.8,14.)).rgb; float k=hz(floor(p*46.)); c=mix(vec3(.17,.155,.14),vec3(.34,.32,.29),k)*(.85+.3*r.y); wN=normalize(vec3(k-.5,hz(floor(p*46.)+3.)-.5,1.)); float s=fract(v*15.); float sw=step(.28,s)*step(s,.70)*step(au,.72); c=mix(c,vec3(.115,.072,.045)*(.75+.5*hz(vec2(floor(v*15.),3.))),sw); a=1.-smoothstep(.80+.12*r.y,.99,au); }
  else if(art<4.5){ c=vec3(.060,.062,.068)*(.85+.3*r.y); wR=.8; float w=fwidth(u)*.7; float rl=1.-smoothstep(.022,.022+w,abs(au-.90)); float ml=(1.-smoothstep(.030,.030+w,au)); float dl=(1.-smoothstep(.020,.020+w,abs(au-.46)))*step(.5,fract(v*4.)); c=mix(c,vec3(.72,.72,.70),clamp(rl+dl,0.,1.)*.85); c=mix(c,vec3(.75,.56,.14),ml*.85); wE=vec3(1.,.72,.38)*uNachtW*.05; a=1.-smoothstep(.97,1.,au); }
  else { c=vec3(.13,.14,.16); a=(1.-smoothstep(.3,1.,au))*.6; }
  return vec4(c,a); }`)
      .replace('#include <map_fragment>', 'vec4 wf=weg(); diffuseColor=wf; if(wf.a<.01)discard;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=wR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=wM;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(normalize(vNb+vec3(wN.x,0.,wN.y)*.5*mix(.3,1.,uNah)),0.)).xyz);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=wE;');
  };
  return m;
};
export const uNachtW = { value: 0 };

const kreis = (a, b) => { const d = Math.abs(a - b) % 6; return Math.min(d, 6 - d); };
/** Wegstücke eines Feldes: [{ art, pkte: [Anfang, Kontrollpunkt, Ende] }] */
export function wegStuecke(i, staedte) {
  const f = Z.ansicht.felder[i]; if (!f?.w) return []; const [mx, mz] = mitte(i), z = (n) => (hash01(i, n) - .5) * .22, m = [mx + z(61), mz + z(62)], art = Math.max(0, ARTEN.indexOf(f.w)), wk = f.wk || 0, P = new Map();
  for (let r = 0; r < 6; r++) { const n = nachbar(i, r); if (n < 0) continue; if (!((wk >> r) & 1)) continue; const [nx, nz] = mitte(n); P.set(r, staedte.has(n) ? [mx + (nx - mx) * .62, mz + (nz - mz) * .62] : [(mx + nx) / 2, (mz + nz) / 2]); }
  const rs = [...P.keys()], hier = staedte.has(i); if (!rs.length) return hier ? [] : [{ art, pkte: [[m[0] - .3, m[1]], m, [m[0] + .3, m[1] + .05]] }];
  if (hier) return rs.map((r) => { const p = P.get(r); return { art, pkte: [p, [(p[0] + mx) / 2, (p[1] + mz) / 2], [mx + (p[0] - mx) * .35, mz + (p[1] - mz) * .35]] }; });
  if (rs.length === 1) { const p = P.get(rs[0]); return [{ art, pkte: [p, [(p[0] + m[0]) / 2 + z(63) * .4, (p[1] + m[1]) / 2 + z(64) * .4], m] }]; }
  if (rs.length === 2) return [{ art, pkte: [P.get(rs[0]), m, P.get(rs[1])] }];
  const aus = [], arme = new Set(); const M = [mx, mz]; for (let r = 0; r < 3; r++) if (P.has(r) && P.has(r + 3)) { aus.push({ art, pkte: [P.get(r), M, P.get(r + 3)] }); arme.add(r); arme.add(r + 3); }
  if (!arme.size) { let best = [rs[0], rs[1]], bd = -1; for (let x = 0; x < rs.length; x++) for (let y = x + 1; y < rs.length; y++) { const d = kreis(rs[x], rs[y]); if (d > bd) { bd = d; best = [rs[x], rs[y]]; } } aus.push({ art, pkte: [P.get(best[0]), M, P.get(best[1])] }); arme.add(best[0]); arme.add(best[1]); }
  for (const r of rs) { if (arme.has(r)) continue; let ziel = null, zd = 9; for (const a of arme) { const d = kreis(r, a); if (d < zd) { zd = d; ziel = a; } } const p = P.get(r), q = P.get(ziel); aus.push({ art, pkte: [p, M, [mx + (q[0] - mx) * .6, mz + (q[1] - mz) * .6]] }); }
  return aus;
}
export function kurve([a, k, b], n = 14) { const l = []; for (let q = 0; q <= n; q++) { const u = q / n, v = 1 - u; l.push([v * v * a[0] + 2 * v * u * k[0] + u * u * b[0], v * v * a[1] + 2 * v * u * k[1] + u * u * b[1]]); } return l; }

/** Band entlang einer Linie. profil: [[u-Versatz, Höhe], ...] ergibt die Streifen quer zur Richtung */
export function band(G, L, profil, art, teil, uv = true) {
  const n = L.length, s0 = G.p.length / 3, m = profil.length; let len = G.len || 0;
  for (let k = 0; k < n; k++) { const a = L[Math.max(0, k - 1)], b = L[Math.min(n - 1, k + 1)]; let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; if (k) len += Math.hypot(L[k][0] - L[k - 1][0], L[k][1] - L[k - 1][1]);
    for (const [u, h, ua] of profil) { G.p.push(L[k][0] - dz * u, h, L[k][1] + dx * u); G.l.push(ua ?? (uv ? u / (BREIT[art] || 1) : 0), len, art, teil); }
    if (k) for (let q = 0; q < m - 1; q++) { const o = s0 + (k - 1) * m + q; G.i.push(o, o + m, o + 1, o + 1, o + m, o + m + 1); } }
}
class Wege {
  constructor() { this.f = new Map(); this.punkte = new Map(); this.sig = new Map(); this.schmutz = new Set(); this.alleNeu = true; }
  init(szene) { this.szene = szene; this.mat = material(); this.gruppe = new THREE.Group(); szene.add(this.gruppe); }
  leeren() { for (const n of this.f.values()) { n.geometry.dispose(); this.gruppe.remove(n); } this.f.clear(); this.sig.clear(); this.punkte.clear(); }
  /** Weg an dieser Stelle? (Pflanzen halten Abstand) */
  frei(i, x, z) { const P = this.linien(i); if (!P) return true; for (const L of P) for (const [a, b] of L.pkt) { const d = (a - x) ** 2 + (b - z) ** 2; if (d < (L.breit + .05) ** 2) return false; } return true; }
  linien(i) { if (!Z.ansicht.felder[i]?.w) return null; let P = this.punkte.get(i); if (!P) { P = wegStuecke(i, this.staedte || new Set()).map((s) => ({ art: s.art, breit: BREIT[s.art], pkt: kurve(s.pkte) })); this.punkte.set(i, P); } return P; }
  geaendert() { this.punkte.clear(); this.staedte = new Set(Object.values(Z.ansicht?.staedte || {}).map((s) => s.feld)); }
  bauen(k, e) {
    const E = EBENEN[e], j = Math.floor((k - e * 100000) / 200), i = (k - e * 100000) % 200, G = { p: [], l: [], i: [], len: 0 };
    for (let z = j * FACH; z < Math.min(E.hoehe, (j + 1) * FACH); z++) for (let s = i * FACH; s < Math.min(E.breite, (i + 1) * FACH); s++) { const f = idxE(e, s, z); if (!erkundet(f)) continue; const P = this.linien(f); if (!P) continue;
      for (const L of P) { const b = BREIT[L.art]; G.len = 0; const pr = [-1, -.5, 0, .5, 1].map((u) => [u * b, 0]);
        if (L.art === 5) { band(G, L.pkt, pr.map(([u]) => [u * 1.4, 0, u / b]), 5, 0); G.len = 0; const h = .062, w = .042; band(G, L.pkt, [[-w * .7, .0], [-w, h], [-w * .38, h + .004]], 5, 2, false); G.len = 0; band(G, L.pkt, [[-w * .38, h + .005], [w * .38, h + .005]], 5, 3, false); G.len = 0; band(G, L.pkt, [[w * .38, h + .004], [w, h], [w * .7, .0]], 5, 2, false); }
        else { band(G, L.pkt, pr, L.art, 0); if (L.art === 3) for (const s2 of [-1, 1]) { G.len = 0; const x = s2 * .052; band(G, L.pkt, [[x - .009, .002], [x - .007, .016], [x + .007, .016], [x + .009, .002]], 3, 1, false); } } } }
    const alt = this.f.get(k); if (alt) { alt.geometry.dispose(); this.gruppe.remove(alt); this.f.delete(k); } if (!G.i.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(G.p, 3)); g.setAttribute('lage', new THREE.Float32BufferAttribute(G.l, 4)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(G.p.length), 3)); g.setIndex(G.i);
    const n = new THREE.Mesh(g, this.mat); n.frustumCulled = false; n.receiveShadow = true; n.renderOrder = 1; this.gruppe.add(n); this.f.set(k, n);
  }
  zeigen(F) { const s = new Set(F); for (const [k, n] of this.f) n.visible = s.has(k); }
}
export const wege = new Wege();
/** Kreuzung eines Weges mit einem Fluss auf diesem Feld: { x, z, w } für die Brücke */
export function brueckenOrt(i) { const P = wege.linien(i); if (!P) return null; for (const L of P) { let a = -1, b = -1; L.pkt.forEach(([x, z], k) => { if (hoeheBei(x, z) < .0) { if (a < 0) a = k; b = k; } }); if (a >= 0) { const m = (a + b) >> 1, p = L.pkt[Math.max(0, m - 1)], q = L.pkt[Math.min(L.pkt.length - 1, m + 1)]; return { x: L.pkt[m][0], z: L.pkt[m][1], w: Math.atan2(-(q[1] - p[1]), q[0] - p[0]), art: L.art }; } } return null; }
