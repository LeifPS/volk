// Laufweg der ausgewählten Einheit: ein leuchtendes Band am Boden mit wandernden Pfeilen und einem Ring am Ziel.
import { THREE, mitte, ebeneVon } from './welt.js';
import { GU } from './gelaende.js';
import { wegOrt, truppVon } from './einheiten.js';
import { band } from './wege.js';
import { Z, serverJetzt } from '../kern/zustand.js';

let netz = null, mat = null, sig = ''; export const quelle = { overlay: null };
function glatt(P) { const L = []; if (P.length < 2) return L; let s = P[0]; for (let k = 1; k < P.length; k++) { const m = P[k], e = k === P.length - 1 ? m : [(m[0] + P[k + 1][0]) / 2, (m[1] + P[k + 1][1]) / 2], n = 12; for (let q = k === 1 ? 0 : 1; q <= n; q++) { const u = q / n, v = 1 - u; L.push([v * v * s[0] + 2 * v * u * m[0] + u * u * e[0], v * v * s[1] + 2 * v * u * m[1] + u * u * e[1]]); } s = e; } return L; }
export const laufweg = {
  init(szene) {
    mat = new THREE.ShaderMaterial({ uniforms: { tHoehe: GU.tHoehe, uGroesse: GU.uGroesse, uZeit: GU.uZeit, uFarbe: { value: new THREE.Color() }, uLang: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'attribute vec4 lage; uniform sampler2D tHoehe; uniform vec2 uGroesse; varying vec4 vL; void main(){ float h=max(0.,textureLod(tHoehe,position.xz/uGroesse,0.).r); vL=lage; gl_Position=projectionMatrix*viewMatrix*vec4(position.x,h+.03+position.y,position.z,1.); }',
      fragmentShader: 'uniform vec3 uFarbe; uniform float uZeit,uLang; varying vec4 vL; void main(){ if(vL.w>1.5){ float r=length(vL.xy); float a=smoothstep(.62,.68,r)*(1.-smoothstep(.86,.92,r)); a=max(a,(1.-smoothstep(.20,.26,r))); float p=fract(uZeit*.7); a+=(1.-p)*.7*(1.-smoothstep(.0,.10,abs(r-.3-.7*p))); if(a<.01)discard; gl_FragColor=vec4(uFarbe*1.15,min(1.,a)); return; } float u=vL.x,v=vL.y; float rand=1.-smoothstep(.78,.98,abs(u)); float pf=fract(v*3.2-uZeit*.9+abs(u)*.32); float s=smoothstep(.0,.10,pf)*(1.-smoothstep(.52,.62,pf)); float a=rand*mix(.28,1.,s)*smoothstep(.0,.30,v); vec3 c=mix(uFarbe*.45,uFarbe*1.15,s); c=mix(vec3(.02,.03,.05),c,1.-smoothstep(.60,.80,abs(u))*.85); if(a<.01)discard; gl_FragColor=vec4(c,a*.92); }' });
    netz = new THREE.Mesh(new THREE.BufferGeometry(), mat); netz.frustumCulled = false; netz.renderOrder = 5; netz.visible = false; szene.add(netz);
  },
  ebene() { sig = ''; if (netz) netz.visible = false; },
  schritt({ e }) {
    const O = quelle.overlay, a = Z.ansicht, w = Z.auswahl?.art === 'einheit' ? a.einheiten[Z.auswahl.id] : null; let P = null, ok = true; const von = () => { const t = truppVon(w.id); if (t) return [t.x, t.z]; const o = wegOrt(w); return [o.x, o.z]; };
    if (O?.pfad?.felder) { ok = O.pfad.ok !== false; const f = O.pfad.felder.filter((i) => ebeneVon(i) === e).map(mitte); P = w && ok && ebeneVon(w.feld) === e ? [von(), ...f] : f; } else if (w?.pfad?.length && ebeneVon(w.feld) === e) { const j = serverJetzt(), r = w.pfad.filter((p) => p.t > j).map((p) => mitte(p.f)); if (r.length) P = [von(), ...r]; }
    if (!P?.length) { netz.visible = false; sig = ''; return; } const s = ok + P.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(';'); netz.visible = true; if (s === sig) return; sig = s;
    const G = { p: [], l: [], i: [], len: 0 }, L = glatt(P); if (L.length) band(G, L, [-1, -.4, .4, 1].map((u) => [u * .085, 0, u]), 0, 0); const [zx, zz] = P[P.length - 1], o = G.p.length / 3, r = .40, n = 5; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, v = j / n * 2 - 1; G.p.push(zx + u * r, 0, zz + v * r); G.l.push(u, v, 0, 2); if (i < n && j < n) { const q = o + j * (n + 1) + i; G.i.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(G.p, 3)); g.setAttribute('lage', new THREE.Float32BufferAttribute(G.l, 4)); g.setIndex(G.i); netz.geometry.dispose(); netz.geometry = g; mat.uniforms.uFarbe.value.set(ok ? '#ffd257' : '#ff4a30');
  },
};
