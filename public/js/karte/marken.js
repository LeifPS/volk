// Farbige Markierungen direkt auf dem Boden: Landesgrenzen, Reichweiten, Ziele, Auswahl und Zeiger. Sie liegen als Textur
// (ein Bildpunkt je Feld) im Gelände- und Wasser-Shader und schmiegen sich deshalb jeder Form der Landschaft an.
import { THREE, mitte } from './welt.js';
import { EBENEN, ebeneVon } from '../../shared/hex.js';
import { Z, erkundet, volk, stadt } from '../kern/zustand.js';

const v4 = () => new THREE.Vector4(0, 0, -1, 0);
export const XU = { tBesitz: { value: null }, tMarke: { value: null }, uWahl: { value: v4() }, uZeiger: { value: v4() }, uFund: { value: v4() }, uPuls: { value: 0 }, uGrenzen: { value: 1 } };
export const MARKEN_GLSL = /* glsl */`
uniform sampler2D tBesitz, tMarke; uniform vec4 uWahl, uZeiger, uFund; uniform float uPuls, uGrenzen; vec4 gMarke;
void marke(vec3 c, float a){ gMarke.rgb=mix(gMarke.rgb*gMarke.a,c,a)/max(.0001,mix(gMarke.a,1.,a)); gMarke.a=mix(gMarke.a,1.,a); }
float seg(vec2 d,int k){ float w=float(k-1)*1.0471976; vec2 r=vec2(cos(w),-sin(w)); float s=S3*.5-dot(d,r); float l=max(0.,abs(dot(d,vec2(-r.y,r.x)))-.5); return length(vec2(max(s,0.),l)); }
void marken(vec2 p, float tiefe){
  gMarke=vec4(0.); ivec2 h=hexVon(p); if(!hexOk(h))return; vec2 d=p-hexMitte(h); float px=tiefe*.0009; float rand=hexRand(d);
  vec4 b=texelFetch(tBesitz,h,0);
  if(b.a>0.&&uGrenzen>0.){ float m=9., offen=0.; for(int k=1;k<7;k++){ ivec2 n=hexNachbar(h,k); float a=hexOk(n)?texelFetch(tBesitz,n,0).a:0.; if(abs(a-b.a)>.002)m=min(m,seg(d,k)); }
    float w=max(.05,px*2.2); float saum=1.-smoothstep(w*.85,w*1.15,m); float kern=smoothstep(w*.10,w*.32,m)*saum; vec3 c=b.rgb; marke(c,exp(-m*4.2)*.42*uGrenzen); marke(vec3(.015,.02,.03),saum*.75*uGrenzen); marke(mix(c,vec3(1.),.10),kern*uGrenzen); }
  vec4 t=texelFetch(tMarke,h,0);
  if(t.r+t.g+t.b+t.a>0.){ float w=max(.045,px*2.); float ring=smoothstep(w*.5,w*.9,rand)*(1.-smoothstep(w*1.8,w*2.3,rand)); float innen=smoothstep(w*.5,w,rand);
    if(t.a>.5){ marke(vec3(.35,.62,.95),innen*.13+.10*exp(-rand*7.)); }
    if(t.r>.5){ marke(vec3(.85,.10,.05),innen*(.16+.14*exp(-rand*6.))); }
    if(t.g>.5){ marke(vec3(.16,.75,.25),innen*(.16+.10*uPuls)); marke(vec3(.45,1.,.5),ring*.9); }
    if(t.b>.5){ marke(vec3(.9,.08,.04),innen*.12); marke(vec3(1.,.22,.10),ring*(.55+.45*uPuls)); } }
  vec2 z=p-uZeiger.xy; if(uZeiger.z>0.&&dot(z,z)<1.1&&hexVon(p)==hexVon(uZeiger.xy)){ float w=max(.030,px*1.7); marke(vec3(1.,.98,.9),smoothstep(w*.4,w*.8,rand)*(1.-smoothstep(w*1.5,w*2.,rand))*.65+.05*smoothstep(.0,.2,rand)); }
  z=p-uWahl.xy; if(uWahl.z>0.&&dot(z,z)<1.1&&hexVon(p)==hexVon(uWahl.xy)){ float w=max(.045,px*2.4); float r=rand-.02-.03*uPuls; marke(vec3(.12,.07,.01),(1.-smoothstep(w*2.2,w*2.8,abs(r-w*1.6)*2.))*.6); marke(vec3(1.,.72,.18),smoothstep(w*.5,w*.8,r)*(1.-smoothstep(w*1.8,w*2.2,r))); marke(vec3(1.,.75,.25),.16*exp(-max(0.,r)*5.)); }
  if(uFund.z>0.){ z=p-uFund.xy; float r=length(z); marke(vec3(.45,.8,1.),uFund.z*(1.-smoothstep(.03,.09,abs(r-1.4*(1.-uFund.w)-.2)))); }
}`;

const T = [null, null];
function tex(e) {
  if (T[e]) return T[e]; const E = EBENEN[e], m = () => { const t = new THREE.DataTexture(new Uint8Array(E.anzahl * 4), E.breite, E.hoehe, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
  return (T[e] = { besitz: m(), marke: m(), sigB: '', sigM: '' });
}
const farbe = new THREE.Color();
/** Landesgrenzen aus der Ansicht neu eintragen */
export function grenzenSetzen(e) {
  const t = tex(e), E = EBENEN[e], d = t.besitz.image.data, a = Z.ansicht; d.fill(0); const nr = new Map(); XU.tBesitz.value = t.besitz; XU.tMarke.value = t.marke;
  if (a) for (const [k, f] of Object.entries(a.felder)) { const i = +k; if (!f.s || ebeneVon(i) !== e || !erkundet(i)) continue; const st = stadt(f.s); if (!st) continue; let v = nr.get(st.volk);
    if (!v) { farbe.set(volk(st.volk)?.farbe || '#888888'); const hell = farbe.r * .3 + farbe.g * .59 + farbe.b * .11; if (hell < .06) farbe.lerp(new THREE.Color(1, 1, 1), .16); v = [farbe.r, farbe.g, farbe.b].map((x) => Math.round(Math.min(1, x) * 255)).concat(nr.size + 1); nr.set(st.volk, v); }
    d.set(v, (i - E.start) * 4); }
  t.besitz.needsUpdate = true;
}
/** Markierte Felder: reichweite (rot), gueltig (grün), ziele (roter Ring), bewegung (blau) */
export function markenSetzen(e, o) {
  const t = tex(e), E = EBENEN[e], d = t.marke.image.data; XU.tMarke.value = t.marke; XU.tBesitz.value = t.besitz; const sig = ['reichweite', 'gueltig', 'ziele', 'bewegung'].map((k) => { const l = o[k]; if (!l) return ''; let s = 0, n = 0; for (const i of l) { s = (s * 31 + i) | 0; n++; } return n + ':' + s; }).join('|'); if (sig === t.sigM) return; t.sigM = sig; d.fill(0);
  const an = (l, k) => { if (l) for (const i of l) if (ebeneVon(i) === e) d[(i - E.start) * 4 + k] = 255; }; an(o.reichweite, 0); an(o.gueltig, 1); an(o.ziele, 2); an(o.bewegung, 3); t.marke.needsUpdate = true;
}
export function punktSetzen(u, feld, e) { if (feld == null || feld < 0 || ebeneVon(feld) !== e) { u.value.z = -1; return; } const [x, z] = mitte(feld); u.value.set(x, z, 1, 0); }
