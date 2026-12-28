// Gelände in 3D: ein Raster aus Kacheln, das im Vertex-Shader der Höhenkarte folgt; Böden, Felsen, Schnee, Strand und
// Wege werden je Bildpunkt aus gemalten Texturen gemischt (weiche, unregelmäßige Übergänge statt Sechseck-Kanten).
import { THREE, GLSL, masse } from './welt.js';
import { HU, BOEDEN } from './hoehe.js';
import { XU, MARKEN_GLSL } from './marken.js';

export const GU = { ...HU, tBoden: { value: null }, tBodenN: { value: null }, tRausch: { value: null }, uZeit: { value: 0 }, uRaster: { value: .5 }, uNah: { value: 1 }, uRaum: { value: 0 }, uJahr: { value: 0 }, tNebel: { value: null } };

/** Rausch-Textur (kachelbar, 4 unabhängige Kanäle mit mehreren Oktaven). */
export function rauschTextur(n = 256) {
  const d = new Uint8Array(n * n * 4); let s = 9;
  const zuf = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let c = 0; c < 4; c++) {
    const f = new Float32Array(n * n); let a = 1, sum = 0;
    for (let p = c === 3 ? 32 : 8; p <= n; p *= 2) { const g = new Float32Array(p * p).map(zuf); const q = n / p;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / q, v = y / q, i = u | 0, j = v | 0; let fu = u - i, fv = v - j; fu = fu * fu * (3 - 2 * fu); fv = fv * fv * (3 - 2 * fv); const i1 = (i + 1) % p, j1 = (j + 1) % p; f[y * n + x] += a * ((g[j * p + i] * (1 - fu) + g[j * p + i1] * fu) * (1 - fv) + (g[j1 * p + i] * (1 - fu) + g[j1 * p + i1] * fu) * fv); }
      sum += a; a *= .55; }
    let lo = 9, hi = -9; for (const v of f) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    for (let i = 0; i < f.length; i++) d[i * 4 + c] = (f[i] - lo) / (hi - lo) * 255;
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
/** Mehrere Bilder als Textur-Stapel laden. */
export async function stapelLaden(urls, n, srgb, melden) {
  const d = new Uint8Array(n * n * 4 * urls.length); let fertig = 0;
  await Promise.all(urls.map(async (u, k) => {
    const b = await new Promise((ok, nein) => { const b = new Image(); b.onload = () => ok(b); b.onerror = () => nein(new Error('Bild fehlt: ' + u)); b.src = u; });
    const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0, n, n);
    d.set(x.getImageData(0, 0, n, n).data, k * n * n * 4); melden?.(++fertig / urls.length);
  }));
  const t = new THREE.DataArrayTexture(d, n, n, urls.length); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  t.onUpdate = () => { t.image.data = null; t.onUpdate = null; };
  return t;
}
const url = (p) => new URL('../../daten3d/' + p, import.meta.url).href;
export async function gelaendeLaden(melden) {
  GU.tRausch.value = rauschTextur();
  const [a, b] = await Promise.all([stapelLaden(BOEDEN.map((x) => url(`boden/b_${x}.webp`)), 1024, true, (p) => melden?.(p * .7)), stapelLaden(BOEDEN.map((x) => url(`boden/n_${x}.webp`)), 512, false)]);
  GU.tBoden.value = a; GU.tBodenN.value = b;
}

const L = Object.fromEntries(BOEDEN.map((b, i) => [b, i + '.']));
const FRAG = GLSL + MARKEN_GLSL + /* glsl */`
uniform sampler2D tHoehe, tNeigung, tBerg, tMulde, tBelag, tStoff, tRausch; uniform vec2 uGroesse; uniform highp sampler2DArray tBoden, tBodenN; uniform float uRaster, uNah, uRaum, uJahr, uZeit;
varying vec3 vWelt; varying float vTief;
vec3 gFarbe; vec3 gNormal; float gRau, gAO, gGlut;
struct Stoff { vec3 f; vec3 n; };
Stoff boden(vec2 p, float l, float mass){ vec2 u=p/mass; Stoff s; vec3 a=texture(tBoden,vec3(u,l)).rgb; vec3 mi=textureLod(tBoden,vec3(u,l),9.).rgb; a=mix(mi,a,mix(.36,.58,uNah)); vec3 b=texture(tBoden,vec3(u.yx*vec2(-.37,.37)+.31,l)).rgb; s.f=a*mix(vec3(1.),b/max(vec3(.02),vec3(dot(b,vec3(.33)))),.0)*(.72+.56*smoothstep(.1,.9,dot(b,vec3(.33))/max(.02,dot(textureLod(tBoden,vec3(u,l),9.).rgb,vec3(.33)))*.5)); vec3 n=texture(tBodenN,vec3(u,l)).rgb; s.n=vec3(n.xy*2.-1.,n.z); return s; }
Stoff misch(Stoff a, Stoff b, float t){ t=smoothstep(.5-.24,.5+.24,t+(b.n.z-a.n.z)*.35*(1.-abs(t*2.-1.))); Stoff s; s.f=mix(a.f,b.f,t); s.n=mix(a.n,b.n,t); return s; }
uniform vec4 uKugel[3]; float kugelRand(vec2 p){ float r=9.; for(int i=0;i<3;i++)r=min(r,length((p-uKugel[i].xy)/uKugel[i].z)); return r; }
void gelaendeFarbe(){
  vec2 p=vWelt.xz, uv=p/uGroesse; float h=texture(tHoehe,uv).r;
  vec2 ng=texture(tNeigung,uv).rg; float grob=smoothstep(.10,.38,length(ng))*smoothstep(.10,.34,h)*(1.-uRaum*.4);
  if(grob>.01){ vec2 bu=p/12.; ng+=(texture(tBerg,bu).gb-textureLod(tBerg,bu,3.).gb)*grob*.95; }
  vec3 N=normalize(vec3(-ng.x,1.,-ng.y)); float steil=1.-N.y;
  vec4 r1=texture(tRausch,p*.043), r2=texture(tRausch,p*.17+.3), r3=texture(tRausch,p*.71);
  vec2 q=p+(r2.xy-.5)*.8+(r3.xy-.5)*.46;
  ivec2 h0=hexVon(q); float w1=0.,w2=0.,l1=0.,l2=0.,W=0.,warm=0.,su=0.;
  for(int k=0;k<7;k++){ ivec2 hh=clamp(hexNachbar(h0,k),ivec2(0),ivec2(uFelder)-1); vec4 s=texelFetch(tStoff,hh,0); vec2 d=q-hexMitte(hh); float w=exp(-4.5*dot(d,d))*(.7+.6*hz(vec2(hh))); W+=w; warm+=w*s.a; su+=w*step(abs(s.r*255.-7.),.5);
    float l=floor(((r2.z*.65+r1.y*.35)*1.05-.02<s.b?s.g:s.r)*255.+.5);
    if(l==l1&&w1>0.)w1+=w; else if(l==l2&&w2>0.){w2+=w;} else if(w>w1){w2=w1;l2=l1;w1=w;l1=l;} else if(w>w2){w2=w;l2=l;}
    if(w2>w1){ float a=w1;w1=w2;w2=a; a=l1;l1=l2;l2=a; } }
  warm/=W; su/=W;
  float M=3.4; Stoff s=boden(p,l1,M); float t=w2/(w1+w2); if(t>.06)s=misch(s,boden(p+1.7,l2,M),t);
  vec4 bel=texture(tBelag,uv);
  gRau=.94; float rau=1.; float fluss=smoothstep(.2,.75,bel.r);
  if(uRaum<.5){
    // Ufer und Strand
    float ufer=1.-smoothstep(.012,.05,h+(r3.z-.5)*.03+(l1==${L.sumpf}||l1==${L.dschungel}||l1==${L.schnee}?.06:0.));
    if(ufer>.01)s=misch(s,boden(p,warm<.13?${L.schnee}:fluss>.3||su>.22?${L.erde}:${L.strand},2.6),ufer*(fluss>.3||su>.22?.62:1.)); if(su>.22&&fluss<.3)s.f*=mix(vec3(1.),vec3(.62,.66,.48),ufer);
    // Wiesen etwas frischer am Fluss
    s.f*=mix(vec3(1.),vec3(.86,1.02,.8),fluss*.5*(1.-ufer));
  }
  // Fels an steilen Hängen
  float fels=smoothstep(.36,.52,steil+(r2.w-.5)*.12+smoothstep(.34,.9,h)*.26);
  if(uRaum<.5&&fels>.01){ vec3 bl=pow(abs(N),vec3(4.)); bl/=bl.x+bl.y+bl.z; vec3 wp=vec3(p.x,h,p.y); float lf=l1==${L.asche}?${L.asche}:${L.fels};
    Stoff f=boden(p,lf,2.4), fx=boden(wp.zy+.3,lf,2.4), fz=boden(wp.xy+.7,lf,2.4); f.f=f.f*bl.y+fx.f*bl.x+fz.f*bl.z; f.n=f.n*bl.y+fx.n*bl.x+fz.n*bl.z;
    f.f*=mix(vec3(1.02,.96,.88),vec3(.9,.95,1.02),r1.x); f.f*=.88+.07*sin(h*40.+r2.x*7.)+.16*r2.y; if(warm>.6)f.f*=vec3(1.12,.98,.82); s=misch(s,f,fels); }
  // Schnee
  if(uRaum<.5&&l1!=${L.asche}){ float grenze=mix(.12,1.02,smoothstep(.08,.62,warm)); grenze-=uJahr*.16; float sn=smoothstep(grenze,grenze+.16,h+(r2.x-.5)*.22+(r3.y-.5)*.08)*(1.-smoothstep(.36,.62,steil+(r3.x-.5)*.14)); if(sn>.01){ s=misch(s,boden(p,${L.schnee},4.),sn); rau=mix(rau,.75,sn); } }
  // Erde und Pflaster
  if(bel.b>.02)s=misch(s,boden(p,${L.erde},2.1),clamp(bel.b*1.25-.12+(r3.x-.5)*.35,0.,1.));
  if(bel.a>.02)s=misch(s,boden(p,${L.pflaster},1.5),clamp(bel.a*1.3-.15+(r3.y-.5)*.3,0.,1.));
  // Meeresgrund
  if(h<0.&&uRaum<.5){ s=misch(s,boden(p,${L.meeresgrund},3.),smoothstep(0.,-.05,h)*(1.-fluss*.6)); s.f*=mix(1.,.62,smoothstep(0.,-.12,h)); }
  // Lava im Vulkan
  gGlut=0.; if(l1==${L.asche}){ ivec2 vh=hexVon(p); vec2 c=hexMitte(vh)+vec2(0.,-.16); vec2 dv=p-c; float r=length(dv), wi=atan(dv.y,dv.x);
    float see=1.-smoothstep(.09,.13,r); float strom=0.; for(int i=0;i<3;i++){ float z=hz(vec2(vh)+float(i)*7.)*6.283; float ab=abs(sin((wi-z-(r2.x-.5)*1.6*r)*.5))*r; strom=max(strom,(1.-smoothstep(.012,.04+.02*r3.x,ab))*step(cos(wi-z),1.)*step(.0,cos(wi-z))*(1.-smoothstep(.35,.85,r))); }
    gGlut=max(see*(.5+.6*r3.z),strom*(.35+.65*r3.y)*.8); s.f=mix(s.f,vec3(.02,.01,.01),clamp(strom*2.,0.,.7)); }
  s.f=mix(vec3(dot(s.f,vec3(.3,.59,.11))),s.f,.80)*vec3(1.05,.99,.96);
  // großräumige Farbunterschiede, damit nichts gekachelt wirkt
  s.f*=mix(vec3(.80,.90,.80),vec3(1.16,1.07,.98),r1.z)*(.90+.20*r1.w)*(.93+.14*r2.x);
  if(uRaum>.5)s.f*=mix(vec3(.50,.52,.60),vec3(1.12),smoothstep(.34,.60,warm))*(1.-.35*exp(-pow((warm-.42)/.07,2.))); // begehbares Land hebt sich vom Rest des Himmelskörpers ab
  gFarbe=s.f;
  vec3 T=normalize(vec3(1.,0.,0.)-N*N.x), Bt=cross(T,N); float dn=mix(.35,.95,uNah)*mix(.35,1.,smoothstep(.75,1.,rau))*(l1<4.5||abs(l1-8.)<.5?.55:1.); gNormal=normalize(N+(T*s.n.x-Bt*s.n.y)*dn);
  vec2 mu=texture(tMulde,uv).rg; gAO=clamp(1.-max(0.,mu.r-.5)*2.2-max(0.,mu.g-.5)*1.5,.25,1.)*mix(1.,.72+.5*s.n.z,.6*uNah); gFarbe*=mix(1.,1.16,clamp((.5-mu.r)*3.,0.,1.)); gRau=.95*rau;
  // Raster
  if(uRaster>0.){ vec2 d=p-hexMitte(hexVon(p)); float k=hexRand(d); float b=.012+vTief*.0009; float li=1.-smoothstep(b*.4,b*1.6,k); gFarbe=mix(gFarbe,gFarbe*.42,li*uRaster*.55*step(-.02,h)); }
}
`;
/** Bodenhöhe für Netzpunkte: neben Wasser unter den Spiegel gesenkt, damit das Ufer im Wasser-Shader pixelgenau gezeichnet wird. */
const BODEN_VERTEX = `\nfloat bodenHoehe(vec2 p){ vec2 u=p/uGroesse; float h=textureLod(tHoehe,clamp(u,0.,1.),0.).r; if(h>0.&&h<.2){ float m=h; for(int i=0;i<6;i++){ float w=float(i)*1.0472; m=min(m,textureLod(tHoehe,clamp((p+vec2(cos(w),sin(w))*.085)/uGroesse,0.,1.),0.).r); } if(m<0.)h=-.008; } return h; }\n`;
/** Baut das Geländematerial (MeshStandardMaterial mit eigener Farbe, Normale und Höhe). */
export function gelaendeMaterial(kugel = false) {
  const m = new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, GU, XU);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ort; uniform sampler2D tHoehe; uniform vec2 uGroesse; varying vec3 vWelt; varying float vTief;'+BODEN_VERTEX)
      .replace('#include <beginnormal_vertex>', kugel ? 'vec3 objectNormal=normal;' : 'vec3 objectNormal=vec3(0.,1.,0.);')
      .replace('#include <begin_vertex>', kugel ? 'vec3 transformed=position; vWelt=(modelMatrix*vec4(position,1.)).xyz;' : `vec2 wp=ort.xy+position.xz*ort.z; float hh=bodenHoehe(wp); vec3 transformed=vec3(wp.x,hh-position.y,wp.y); vWelt=transformed;`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvTief=-mvPosition.z;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG)
      .replace('#include <map_fragment>', '' + (kugel ? 'if(kugelRand(vWelt.xz)<.95)discard; ' : 'if(uRaum>.5&&kugelRand(vWelt.xz)>.965)discard; ') + 'gelaendeFarbe(); marken(vWelt.xz,vTief); diffuseColor.rgb=mix(gFarbe,gMarke.rgb,gMarke.a);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRau;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gNormal,0.)).xyz);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=gAO; reflectedLight.directDiffuse*=mix(1.,gAO,.35);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gGlut*vec3(3.2,.62,.08)*(.8+.2*sin(uZeit*1.7+vWelt.x*9.))+gMarke.rgb*gMarke.a*.30;');
  };
  m.customProgramCacheKey = () => 'gelaende' + kugel;
  return m;
}
export function gelaendeTiefe() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, HU); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ort; uniform sampler2D tHoehe; uniform vec2 uGroesse;'+BODEN_VERTEX).replace('#include <begin_vertex>', 'vec2 wp=ort.xy+position.xz*ort.z; vec3 transformed=vec3(wp.x,bodenHoehe(wp)-.004,wp.y);'); };
  return m;
}

const KACHEL = 6;
function rasterGeometrie(n) {
  const g = new THREE.InstancedBufferGeometry(), p = [], ix = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) p.push(i / n, 0, j / n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; if ((i + j) & 1) ix.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); else ix.push(a, a + n + 1, a + n + 2, a, a + n + 2, a + 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  const o = new THREE.InstancedBufferAttribute(new Float32Array(1600 * 4), 4); o.setUsage(THREE.DynamicDrawUsage); g.setAttribute('ort', o); g.instanceCount = 0; return g;
}
export class Gelaende {
  constructor(szene) {
    this.stufen = [72, 40, 22].map(rasterGeometrie);
    this.netz = new THREE.Mesh(this.stufen[0], gelaendeMaterial()); this.netz.customDepthMaterial = gelaendeTiefe();
    this.netz.frustumCulled = false; this.netz.receiveShadow = true; this.netz.castShadow = true; szene.add(this.netz);
  }
  /** Sichtbare Kacheln wählen. ecken: sichtbarer Bereich [x0, z0, x1, z1]; stufe 0 nah bis 2 fern; erkundet(x0,z0,x1,z1) prüft, ob dort etwas zu sehen ist. */
  waehlen(e, [x0, z0, x1, z1], stufe, zeigen) {
    const m = masse(e), g = this.stufen[stufe]; this.netz.geometry = g; const o = g.attributes.ort; let n = 0;
    for (let j = Math.max(0, Math.floor(z0 / KACHEL)); j * KACHEL < Math.min(z1, m.h); j++) for (let i = Math.max(0, Math.floor(x0 / KACHEL)); i * KACHEL < Math.min(x1, m.b); i++) {
      if (n >= 1600 || !zeigen(i * KACHEL, j * KACHEL, (i + 1) * KACHEL, (j + 1) * KACHEL)) continue; o.setXYZW(n++, i * KACHEL, j * KACHEL, KACHEL, 0);
    }
    o.needsUpdate = true; g.instanceCount = n;
  }
}
