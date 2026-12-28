// Modell-Bibliothek: lädt die gepackten Modelle, stellt die gemeinsamen Materialien (Holz, Stein, Stoff, Laub ...) und
// zeichnet jedes Modell beliebig oft in einem Rutsch (Schwarm). Figuren bewegen sich über eine Knochen-Textur.
import { THREE, GLSL } from './welt.js';
import { HU } from './hoehe.js';
import { GU, stapelLaden } from './gelaende.js';

const url = (p) => new URL('../../daten3d/' + p, import.meta.url).href;
export const MU = { tDetail: { value: null }, tLaub: { value: null }, tKnochen: { value: null }, uKnochenB: { value: 1 }, uZeit: GU.uZeit, uNacht: { value: 0 }, uWind: { value: 1 }, uNah: GU.uNah, uFelder: HU.uFelder, tFrei: { value: null } };
/** name -> { form, laub, grenzen [x0,y0,z0,x1,y1,z1], gelenke, daten } */
export const MODELL = new Map();
const pakete = new Map();
let paketTeil = null;

async function entpacken(antwort) {
  const b = new Uint8Array(await antwort.arrayBuffer()); if (b[0] !== 0x1f || b[1] !== 0x8b) return b.buffer; // schon vom Server entpackt
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
/** In der Vorschau (Artefakt) stecken die Pakete in Bildpunkten einer PNG-Datei, weil dort nur Bilder an alle Besucher gehen: Länge in den ersten 4 Bytes. */
async function ausBild(adresse) {
  const b = await new Promise((ok, nein) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => nein(new Error('Modelle fehlen: ' + adresse)); i.src = adresse; }), c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data, n = d[0] + d[1] * 256 + d[2] * 65536, aus = new Uint8Array(n); for (let q = 0, i = 4; q < n; i += 4) { aus[q++] = d[i]; if (q < n) aus[q++] = d[i + 1]; if (q < n) aus[q++] = d[i + 2]; }
  return new Response(aus);
}
/** Paket (z. B. 'natur') laden; mehrfaches Laden liefert dasselbe Versprechen. */
export function paketLaden(name) {
  if (!pakete.has(name)) pakete.set(name, (async () => {
    const r = window.VOLK_LOKAL ? await ausBild(url('modelle/' + name + '.png')) : await fetch(url(name + '.bin')); if (!r.ok) throw new Error('Modelle fehlen: ' + name); const p = await entpacken(r);
    const n = new DataView(p).getUint32(0, true), kopf = JSON.parse(new TextDecoder().decode(new Uint8Array(p, 4, n))), basis = 4 + n;
    for (const [m, k] of Object.entries(kopf)) {
      const teil = (o, nv, ni, w) => {
        if (!nv) return null; const roh = new Int16Array(p, basis + o, nv * 12), by = new Uint8Array(p, basis + o, nv * 24); const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), far = new Uint8Array(nv * 4), sto = new Uint8Array(nv * 4), kno = new Uint8Array(nv * 4), nb = new Int8Array(p, basis + o, nv * 24);
        for (let i = 0; i < nv; i++) { pos[i * 3] = roh[i * 12] * k.q; pos[i * 3 + 1] = roh[i * 12 + 1] * k.q; pos[i * 3 + 2] = roh[i * 12 + 2] * k.q; for (let q = 0; q < 4; q++) { nor[i * 4 + q] = nb[i * 24 + 8 + q]; far[i * 4 + q] = by[i * 24 + 12 + q]; sto[i * 4 + q] = by[i * 24 + 16 + q]; kno[i * 4 + q] = by[i * 24 + 20 + q]; } }
        const oi = basis + o + nv * 24, ix = w === 4 ? new Uint32Array(p.slice(oi, oi + ni * 4)) : new Uint16Array(p.slice(oi, oi + ni * 2));
        return { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 4, true), farbe: new THREE.BufferAttribute(far, 4, true), stoff: new THREE.BufferAttribute(sto, 4), knochen: new THREE.BufferAttribute(kno, 4), index: new THREE.BufferAttribute(ix, 1) };
      };
      MODELL.set(m, { name: m, form: teil(k.o, k.n, k.i, k.w), laub: teil(k.lo, k.ln, k.li, 2), grenzen: k.b, gelenke: k.g || null, anker: k.a || null, daten: k });
    }
    return Object.keys(kopf);
  })());
  return pakete.get(name);
}
export async function modelleLaden() {
  const [d, l] = await Promise.all([detailLaden(), new Promise((ok, nein) => new THREE.TextureLoader().load(url('boden/laub.png'), ok, undefined, nein))]);
  MU.tDetail.value = d; l.generateMipmaps = true; l.minFilter = THREE.LinearMipmapLinearFilter; l.anisotropy = 4; l.flipY = false; l.needsUpdate = true; MU.tLaub.value = l;
}
async function detailLaden() { // senkrechter Streifen aus 256er-Kacheln -> Textur-Stapel
  const b = await new Promise((ok, nein) => { const b = new Image(); b.onload = () => ok(b); b.onerror = nein; b.src = url('boden/detail.webp'); });
  const c = document.createElement('canvas'); c.width = 256; c.height = b.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); const d = new Uint8Array(x.getImageData(0, 0, 256, b.height).data);
  const t = new THREE.DataArrayTexture(d, 256, 256, b.height / 256); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
void stapelLaden; void paketTeil;

// ---------- Materialien ----------
const VERT = /* glsl */`
attribute vec4 farbe; attribute vec4 stoff; uniform float uZeit, uWind; attribute vec4 iOrt; attribute vec4 iFarbe; attribute vec4 iAnim;
varying vec4 vFarbe; varying vec3 vOrt; varying vec3 vNo; varying vec3 vVolk; varying float vBau; flat varying vec4 vStoff; varying vec2 vUvL; varying float vMisch; varying float vBlitz;
#if !defined(KNOCHEN) && !defined(LAUB)
attribute vec4 knochen;
/** Drehende Teile (Windräder, Zahnräder, Radar): knochen = Kennzahl, Drehpunkt */
void teilDrehen(inout vec3 p, inout vec3 n, float phase){ float k=knochen.x; if(k<.5)return; vec3 o=(knochen.yzw-128.)/80.; float art=k>192.5?k-193.:floor((k-1.)/64.); vec3 a=vec3(0.,1.,0.); if(k<192.5){ float w=mod(k-1.,64.)/64.*6.28319; a=vec3(cos(w),0.,-sin(w)); }
  float w=art<.5?uZeit*.9+phase:art<1.5?uZeit*7.+phase:sin(uZeit*1.5+phase)*.38; float c=cos(w),s=sin(w); vec3 q=p-o; p=o+q*c+cross(a,q)*s+a*dot(a,q)*(1.-c); n=n*c+cross(a,n)*s+a*dot(a,n)*(1.-c); }
#endif
#ifdef FREI
${GLSL}
uniform sampler2D tFrei;
/** Pflanzen neben Einheiten machen Platz */
float platzMachen(vec2 p){ vec4 t=texelFetch(tFrei,clamp(hexVon(p),ivec2(0),ivec2(uFelder)-1),0); return 1.-t.b*.86*(1.-smoothstep(t.a*.75,t.a,distance(p,t.rg-vec2(0.,-.10)))); }
#endif
mat3 dreheY(float w){ float c=cos(w),s=sin(w); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
#ifdef KNOCHEN
attribute vec4 knochen; attribute vec4 iTakt; uniform sampler2D tKnochen;
mat4 knochenMatrix(float zeile, float k){ int zi=int(zeile+.5); int sp=zi/4096; int x=(int(k+.5)+sp)*3; int y=zi-sp*4096; vec4 a=texelFetch(tKnochen,ivec2(x,y),0), b=texelFetch(tKnochen,ivec2(x+1,y),0), c=texelFetch(tKnochen,ivec2(x+2,y),0); return transpose(mat4(a,b,c,vec4(0.,0.,0.,1.))); }
mat4 haltung(){ // iTakt: erste Zeile, Bilder, Bilder je Sekunde (negativ = einmal), Startzeit
  float t=(uZeit-iTakt.w)*abs(iTakt.z); float n=iTakt.y; float kg=knochen.z/255.; float f=iTakt.z<0.?clamp(t,0.,n-1.001):mod(t,n); float a=floor(f), b=iTakt.z<0.?a+1.:mod(a+1.,n), u=f-a;
  mat4 A=knochenMatrix(iTakt.x+a,knochen.x)*kg+knochenMatrix(iTakt.x+a,knochen.y)*(1.-kg); mat4 B=knochenMatrix(iTakt.x+b,knochen.x)*kg+knochenMatrix(iTakt.x+b,knochen.y)*(1.-kg); return A*(1.-u)+B*u; }
#endif
`;
const FRAG = /* glsl */`
varying vec4 vFarbe; varying vec3 vOrt; varying vec3 vNo; varying vec3 vVolk; varying float vBau; flat varying vec4 vStoff; varying vec2 vUvL; varying float vMisch; varying float vBlitz;
uniform highp sampler2DArray tDetail; uniform sampler2D tLaub; uniform float uNacht, uZeit, uNah;
float gR, gM, gA; vec3 gN, gE;
void formFarbe(inout vec3 c){
  gE=vec3(0.); gA=vFarbe.a; float z=vStoff.w; vec3 grund=pow(max(vFarbe.rgb,vec3(0.)),vec3(2.2)); if(z>.5&&z<1.5||z>4.5&&z<5.5)grund*=vVolk;
  vec3 n=dot(vNo,vNo)>1e-9?normalize(vNo):vec3(0.,1.,0.); vec3 b=abs(n); float g=GROB; float tech=step(15.5,vStoff.x)*step(vStoff.x,16.5); if(tech>.5)g=min(g,3.2); vec2 u; vec3 T,B; if(b.y>max(b.x,b.z)*1.02){ if(b.x>b.z){ u=vec2(vOrt.z,vOrt.x*-sign(n.x)); T=vec3(0,0,1); B=vec3(-sign(n.x),0,0); } else { u=vec2(vOrt.x,vOrt.z*-sign(n.z+.0001)); T=vec3(1,0,0); B=vec3(0,0,-sign(n.z+.0001)); } } else if(b.x>b.z){ u=vec2(vOrt.z,vOrt.y); T=vec3(0,0,1); B=vec3(0,1,0); } else { u=vec2(vOrt.x,vOrt.y); T=vec3(1,0,0); B=vec3(0,1,0); }
  vec3 d=texture(tDetail,vec3(u*vec2(1.,-1.)*g,vStoff.x)).rgb; c=grund*mix(1.,d.r*1.12,mix(.92,.55,tech)); vec2 dn=(d.gb*2.-1.)*mix(.35,1.,uNah)*(1.-.45*tech); gN=normalize(n+T*dn.x*.9-B*dn.y*.9);
  gR=vStoff.y/255.; gM=vStoff.z/255.*.6; c*=vMisch<0.?.22:.96+.10*vMisch;
  if(z>1.5&&z<2.5||z>4.5&&z<5.5)gE=grund*(1.1+1.5*uNacht); else if(z>2.5&&z<3.5){ vec2 zelle=floor(u*g*8.); float an=fract(sin(dot(zelle+floor(vMisch*9.),vec2(12.99,78.2)))*43758.5); float f=vStoff.x>16.5?1.-smoothstep(.45,.62,d.r):vStoff.x>12.5&&vStoff.x<13.5?step(.38,d.r):1.; gE=vec3(1.,.62,.24)*uNacht*step(.34,an)*f*2.1; }
  else if(z>5.5)gE=grund*(.28+.5*uNacht);
}`;
function basis(o) {
  const m = new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0, side: o.laub ? THREE.DoubleSide : THREE.FrontSide });
  if (o.laub) { m.alphaToCoverage = true; m.alphaTest = .42; }
  if (o.durchsichtig) { m.transparent = true; }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, MU);
    const kopf = (o.frei ? '#define FREI\n' : '') + (o.knochen ? '#define KNOCHEN\n' : '') + (o.laub ? '#define LAUB\n' : '') + `#define GROB ${(o.grob || 2.6).toFixed(2)}\n`;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + kopf + VERT)
      .replace('#include <beginnormal_vertex>', VN).replace('#include <begin_vertex>', VP);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + kopf + FRAG)
      .replace('#include <map_fragment>', o.laub ? 'vec4 lt=texture2D(tLaub,vUvL); diffuseColor.a=clamp((lt.a-.42)/max(fwidth(lt.a),.0001)+.5,0.,1.); diffuseColor.rgb=pow(max(vFarbe.rgb,vec3(0.)),vec3(1.9))*(.62+1.15*lt.r)*(.88+.24*vMisch)*1.22; diffuseColor.rgb*=mix(vec3(1.),vec3(.74,1.05,.80),smoothstep(.0,.10,vFarbe.g-max(vFarbe.r,vFarbe.b))); { float hl=dot(diffuseColor.rgb,vec3(.33)); diffuseColor.rgb*=1.+.75*smoothstep(.085,.015,hl); hl=dot(diffuseColor.rgb,vec3(.33)); diffuseColor.rgb=mix(vec3(hl),diffuseColor.rgb,.84); diffuseColor.rgb/=1.+max(0.,hl-.10)*2.6; } gR=.95; gM=0.; gA=vFarbe.a; gE=vec3(0.);' : 'formFarbe(diffuseColor.rgb); if(vBau<0.)discard;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;')
      .replace('#include <normal_fragment_maps>', o.laub ? 'normal=normalize((viewMatrix*vec4(normalize(vNo),0.)).xyz);' : 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=gA; reflectedLight.indirectSpecular*=gA; reflectedLight.directDiffuse*=mix(1.,gA,.45);' + (o.laub ? ' reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*.085;' : ''))
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gE+vec3(1.,.35,.2)*vBlitz*.30;');
    if (o.nachher) o.nachher(s);
  };
  m.customProgramCacheKey = () => JSON.stringify([!!o.laub, !!o.knochen, o.grob || 0, !!o.frei]);
  return m;
}
const VN = `mat3 dr=dreheY(iOrt.w);
#ifdef KNOCHEN
 mat4 ht=haltung(); vec3 objectNormal=dr*(mat3(ht)*normal);
#else
 vec3 sp=position, sn=normal;
 #ifndef LAUB
 teilDrehen(sp,sn,iOrt.x*3.1+iOrt.z*1.7);
 #endif
 vec3 objectNormal=dr*sn;
#endif
`;
const VP = `
#ifdef KNOCHEN
 vec3 lp=(ht*vec4(position,1.)).xyz;
#else
 vec3 lp=sp;
#endif
 vOrt=position*iFarbe.w; vBau=iAnim.z>0.?iAnim.z-position.y:1.; vFarbe=farbe; vStoff=stoff; vVolk=iFarbe.rgb; vMisch=iAnim.x; vBlitz=iAnim.y; vNo=objectNormal;
 float gr_=iFarbe.w;
#ifdef FREI
 gr_*=platzMachen(iOrt.xz);
#endif
 vec3 transformed=dr*(lp*gr_)+iOrt.xyz;
#ifdef LAUB
 vUvL=stoff.xy/255.; float wi=stoff.z/255.*uWind; transformed.xz+=wi*vec2(sin(uZeit*1.6+iOrt.x*1.7+iOrt.z+position.y*6.),cos(uZeit*1.3+iOrt.z*1.9))*.016*(.4+position.y*2.); transformed.y+=wi*sin(uZeit*3.1+position.x*20.+iOrt.x*5.)*.004;
#endif
`;
function tiefe(o) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: o.laub ? THREE.DoubleSide : THREE.FrontSide });
  if (o.laub) { m.alphaTest = .5; m.map = null; }
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, MU); const kopf = (o.frei ? '#define FREI\n' : '') + (o.knochen ? '#define KNOCHEN\n' : '') + (o.laub ? '#define LAUB\n' : '');
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + kopf + VERT).replace('#include <begin_vertex>', VN.replace('mat3(ht)*normal', 'vec3(0.,1.,0.)').replace('sn=normal', 'sn=vec3(0.,1.,0.)') + VP);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBau; varying vec2 vUvL; uniform sampler2D tLaub;').replace('#include <map_fragment>', o.laub ? 'diffuseColor.a=texture2D(tLaub,vUvL).a;' : 'if(vBau<0.)discard;'); };
  m.customProgramCacheKey = () => 'tiefe' + JSON.stringify([!!o.laub, !!o.knochen, !!o.frei]);
  return m;
}
const MAT = {};
function material(art) { return MAT[art] ||= ({ form: () => [basis({}), tiefe({})], laub: () => [basis({ laub: true }), tiefe({ laub: true })], formF: () => [basis({ frei: true }), tiefe({ frei: true })], laubF: () => [basis({ laub: true, frei: true }), tiefe({ laub: true, frei: true })], figur: () => [basis({ knochen: true, grob: 7 }), tiefe({ knochen: true })] })[art](); }

export const WERTE = 12; // Zahlen je Exemplar: Ort x y z, Drehung | Farbe r g b, Größe | Abweichung, frei, Bauhöhe, frei
/** Zeichnet ein Modell beliebig oft. Statische Exemplare liegen in Fächern (Kartenausschnitten), nur sichtbare Fächer werden übertragen. */
export class Schwarm {
  constructor(modell, szene, { figur = false, schatten = true, frei = false } = {}) {
    this.m = modell; this.faecher = new Map(); this.netze = []; this.zahl = 0; this.platz = 0; this.figur = figur; this.szene = szene; this.schatten = schatten; this.schmutzig = false;
    for (const art of ['form', 'laub']) { const t = modell[art]; if (!t) continue; const g = new THREE.InstancedBufferGeometry(); g.setIndex(t.index); for (const a of ['position', 'normal', 'farbe', 'stoff']) g.setAttribute(a, t[a]); if (figur || art === 'form') g.setAttribute('knochen', t.knochen); g.instanceCount = 0;
      const [mat, tief] = material((art === 'laub' ? 'laub' : figur ? 'figur' : 'form') + (frei ? 'F' : '')); const n = new THREE.Mesh(g, mat); n.customDepthMaterial = tief; n.frustumCulled = false; n.castShadow = schatten; n.receiveShadow = true; n.visible = false; szene.add(n); this.netze.push(n); }
    this.wachsen(16);
  }
  wachsen(n) {
    if (n <= this.platz) return; this.platz = Math.max(n, Math.ceil(this.platz * 1.6)); const alt = this.daten; this.daten = new Float32Array(this.platz * WERTE); if (alt) this.daten.set(alt.subarray(0, this.zahl * WERTE));
    const b = this.puffer = new THREE.InstancedInterleavedBuffer(this.daten, WERTE, 1); b.setUsage(THREE.DynamicDrawUsage); if (this.figur) { const at = this.takte; this.takte = new Float32Array(this.platz * 4); if (at) this.takte.set(at); this.taktA = new THREE.InstancedBufferAttribute(this.takte, 4); this.taktA.setUsage(THREE.DynamicDrawUsage); }
    for (const n of this.netze) { const g = n.geometry; g.dispose(); g.setAttribute('iOrt', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('iFarbe', new THREE.InterleavedBufferAttribute(b, 4, 4)); g.setAttribute('iAnim', new THREE.InterleavedBufferAttribute(b, 4, 8)); if (this.figur) g.setAttribute('iTakt', this.taktA); }
  }
  fach(k, werte) { if (werte?.length) this.faecher.set(k, werte instanceof Float32Array ? werte : new Float32Array(werte)); else this.faecher.delete(k); this.schmutzig = true; }
  zeigen(sichtbar) { // Liste sichtbarer Fächer
    let n = 0; const L = []; for (const k of sichtbar) { const f = this.faecher.get(k); if (f) { L.push(f); n += f.length / WERTE; } }
    this.wachsen(n); let o = 0; for (const f of L) { this.daten.set(f, o); o += f.length; } this.zahlSetzen(n); this.schmutzig = false;
  }
  zahlSetzen(n) { this.zahl = n; this.puffer.clearUpdateRanges?.(); this.puffer.addUpdateRange?.(0, n * WERTE); this.puffer.needsUpdate = n > 0; if (this.figur) this.taktA.needsUpdate = n > 0; for (const x of this.netze) { x.geometry.instanceCount = n; x.visible = n > 0; } }
}
/** Sammlung von Schwärmen mit gemeinsamen Fächern (z. B. alle Bäume oder alle Häuser). */
export class Streu {
  constructor(szene, o = {}) { this.szene = szene; this.o = o; this.s = new Map(); this.sicht = ''; this.liste = []; }
  /** liste: Map Modellname -> Zahlen (WERTE je Exemplar) */
  setzen(k, liste) {
    for (const [n, s] of this.s) if (!liste?.has(n) && s.faecher.has(k)) s.fach(k, null);
    if (liste) for (const [n, w] of liste) { let s = this.s.get(n); if (!s) { const m = MODELL.get(n); if (!m) { if (!fehlt.has(n)) { fehlt.add(n); console.warn('Modell fehlt:', n); } continue; } s = new Schwarm(m, this.szene, this.o); this.s.set(n, s); } s.fach(k, w); }
  }
  zeigen(faecher) { const sig = faecher.join(','), neu = sig !== this.sicht; this.sicht = sig; for (const s of this.s.values()) if (neu || s.schmutzig) s.zeigen(faecher); }
  leeren() { for (const s of this.s.values()) { s.faecher.clear(); s.zahlSetzen(0); } this.sicht = ''; }
}
export const fehlt = new Set();
const f3 = new THREE.Color(); const farbCache = new Map();
export function volkRGB(hex) { let c = farbCache.get(hex); if (!c) { f3.set(hex); c = [f3.r, f3.g, f3.b]; farbCache.set(hex, c); } return c; }
/** Exemplar an eine Liste anhängen */
export function dazu(liste, name, x, y, z, dreh = 0, gr = 1, farbe = null, misch = .5, bau = 0) { let l = liste.get(name); if (!l) liste.set(name, l = []); const c = farbe || [1, 1, 1]; l.push(x, y, z, dreh, c[0], c[1], c[2], gr, misch, 0, bau, 0); }
