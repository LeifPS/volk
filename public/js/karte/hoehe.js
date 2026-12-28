// Höhenkarte der Welt: einmal auf der Grafikkarte berechnet (Küsten, Hügel, erodierte Gebirge, Vulkane, Flusstäler, geebnete
// Bauplätze) und verkleinert zurückgelesen, damit Bäume, Häuser und Einheiten genau auf dem Boden stehen.
import { THREE, S3, GLSL, mitte, masse, richtung, durchgang, vollbild } from './welt.js';
import { karte } from '../../shared/karte.js';
import { EBENEN, idxE, nachbar } from '../../shared/hex.js';
import { GELAENDE } from '../../shared/daten/gelaende.js';
import { hash01 } from '../../shared/zufall.js';

export const BOEDEN = ['gras', 'ebene', 'savanne', 'sand', 'tundra', 'schnee', 'fels', 'sumpf', 'dschungel', 'strand', 'waldboden', 'erde', 'salz', 'asche', 'pflaster', 'meeresgrund', 'mond', 'mars', 'eis'];
const B = Object.fromEntries(BOEDEN.map((b, i) => [b, i]));
// Je Gelände: Hügel, Berg, Sonderform (1 Vulkan, 2 Sumpf, 3 Mangroven, 4 Krater, 5 Mars-/Kristallberg), Grundhöhe (Land) bzw. -Tiefe (Wasser); Bodentextur 1 und 2 mit Mischung
const FORM = {
  grasland: [0, 0, 0, .085, 'gras', 'gras', 0], ebene: [.04, 0, 0, .085, 'ebene', 'gras', .16], wald: [.08, 0, 0, .09, 'waldboden', 'gras', .2], dschungel: [.08, 0, 0, .085, 'dschungel', 'waldboden', .2],
  savanne: [.04, 0, 0, .085, 'savanne', 'ebene', .22], huegel: [1, 0, 0, .1, 'gras', 'ebene', .45], gebirge: [.5, 1, 0, .12, 'fels', 'ebene', .12], wueste: [.14, 0, 0, .085, 'sand', 'sand', 0],
  tundra: [.05, 0, 0, .085, 'tundra', 'tundra', 0], schnee: [.08, 0, 0, .1, 'schnee', 'schnee', 0], sumpf: [0, 0, 2, .03, 'sumpf', 'sumpf', 0], kueste: [0, 0, 0, -.26], meer: [0, 0, 0, -.6], tiefsee: [0, 0, 0, -1], see: [0, 0, 0, -.26],
  oase: [.06, 0, 0, .07, 'gras', 'sand', .3], vulkan: [.5, .55, 1, .12, 'asche', 'fels', .15], korallenriff: [0, 0, 0, -.2], mangroven: [0, 0, 3, .012, 'sumpf', 'dschungel', .35], salzebene: [0, 0, 0, .07, 'salz', 'salz', 0],
  kristallgebirge: [.5, .9, 0, .12, 'fels', 'fels', 0], irrlichtmoor: [0, 0, 2, .03, 'sumpf', 'dschungel', .3], pilzwald: [.06, 0, 0, .09, 'waldboden', 'dschungel', .4],
  orbit: [0, 0, 0, -9], erdorbit: [0, 0, 0, -9], mondboden: [.12, 0, 0, .1, 'mond', 'mond', 0], mondkrater: [.1, 0, 4, .12, 'mond', 'mond', 0], marsboden: [.16, 0, 0, .1, 'mars', 'mars', 0], marsgebirge: [.5, .8, 0, .12, 'mars', 'mars', 0], eisboden: [.14, 0, 0, .1, 'eis', 'eis', 0], asteroiden: [0, 0, 0, -9],
};

/** Uniforms, die sich alle Karten-Materialien teilen. */
export const HU = {
  uFelder: { value: new THREE.Vector2() }, uGroesse: { value: new THREE.Vector2() },
  tForm: { value: null }, tStoff: { value: null }, tHoehe: { value: null }, tMulde: { value: null }, tBelag: { value: null }, tBerg: { value: null }, tNeigung: { value: null },
  uKugel: { value: [new THREE.Vector4(-999, -999, 1, 3.2), new THREE.Vector4(-999, -999, 1, 3.2), new THREE.Vector4(-999, -999, 1, 3.2)] },
};
/** Himmelskörper der Weltraumkarte: Mitte, Radius und Wölbung (von raum.js) */
let kugeln = []; export function kugelnSetzen(K) { kugeln = K; K.forEach((k, i) => HU.uKugel.value[i].set(k.x, k.z, k.r, k.w)); }
const kugelBei = (x, z) => kugeln.find((k) => Math.hypot(x - k.x, z - k.z) < k.r + 1.5);
const STAND = [null, null];   // je Ebene: { texel, hoehe, mulde, belag, klein, daten }
let gl = null, bergTex = null, aktiv = 0;
export let DICHTE = 14;       // Texel je Einheit
const KLEIN = 6;              // Texel je Einheit der zurückgelesenen Karte
const HMIN = -1.5, HSP = 5;

export async function hoeheInit(renderer, dichte = 14) {
  gl = renderer; DICHTE = Math.min(dichte, Math.floor(gl.capabilities.maxTextureSize / 336));
  const bild = await new Promise((ok, nein) => { const b = new Image(); b.onload = () => ok(b); b.onerror = nein; b.src = new URL('../../daten3d/boden/berg.png', import.meta.url).href; });
  const c = document.createElement('canvas'); c.width = bild.width; c.height = bild.height;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bild, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data, f = new Float32Array(c.width * c.height);
  for (let i = 0; i < f.length; i++) f[i] = (d[i * 4] * 256 + d[i * 4 + 1]) / 65535;
  // Höhe und Neigung je Bildpunkt; die Neigung liefert im Gelände-Shader die scharfen Grate, die das Netz nicht darstellen kann
  const B = c.width, H = c.height, g = new Float32Array(B * H * 4), st = B / 12 / 2; for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) { const o = y * B + x; g[o * 4] = f[o]; g[o * 4 + 1] = (f[y * B + (x + 1) % B] - f[y * B + (x + B - 1) % B]) * st; g[o * 4 + 2] = (f[((y + 1) % H) * B + x] - f[((y + H - 1) % H) * B + x]) * st; g[o * 4 + 3] = 1; }
  bergTex = new THREE.DataTexture(g, B, H, THREE.RGBAFormat, THREE.FloatType); bergTex.flipY = false;
  bergTex.wrapS = bergTex.wrapT = THREE.RepeatWrapping; bergTex.magFilter = THREE.LinearFilter; bergTex.minFilter = THREE.LinearMipmapLinearFilter; bergTex.generateMipmaps = true; bergTex.anisotropy = 4; bergTex.needsUpdate = true;
  HU.tBerg.value = bergTex;
}

function felderTexturen(e) {
  const E = EBENEN[e], k = karte(), form = new Float32Array(E.anzahl * 4), stoff = new Uint8Array(E.anzahl * 4);
  for (let j = 0; j < E.anzahl; j++) {
    const i = E.start + j, g = GELAENDE[k.gelaende[i]], F = FORM[g.id] || FORM.grasland, y = (j / E.breite) | 0;
    form.set([F[0], F[1], F[2], F[3]], j * 4);
    const breite = 1 - Math.abs(y - (E.hoehe - 1) / 2) / ((E.hoehe - 1) / 2); // 0 Pol, 1 Äquator
    let b1 = B[F[4]] ?? B.meeresgrund, b2 = B[F[5]] ?? b1, m = F[6] || 0;
    if (e === 0) { // Hügel und Berge bekommen den Boden ihrer Umgebung
      if (g.id === 'huegel' || g.id === 'gebirge') {
        const z = {}; for (let r = 0; r < 6; r++) { const n = nachbar(i, r); if (n < 0) continue; const h = GELAENDE[k.gelaende[n]]; if (h.wasser || h.id === 'huegel' || h.id === 'gebirge' || h.id === 'vulkan') continue; const q = FORM[h.id][4]; z[q] = (z[q] || 0) + 1; }
        let best = Object.entries(z).sort((a, b) => b[1] - a[1])[0]?.[0];
        if (best === 'waldboden' || best === 'dschungel') best = 'gras'; if (best === 'sumpf') best = 'gras';
        best ??= breite < .16 ? 'schnee' : breite < .3 ? 'tundra' : breite > .66 ? 'savanne' : 'gras';
        if (g.id === 'huegel') { b1 = B[best]; b2 = best === 'gras' ? B.ebene : best === 'sand' ? B.savanne : b1; m = .3; } else { b2 = B[best]; }
      }
      if (g.wasser) { b1 = b2 = breite < .14 ? B.schnee : B.strand; }
    }
    let vier = breite; if (e === 1) { const [x, z] = mitte(i), K = kugelBei(x, z); vier = F[3] > -5 ? 1 : 0; if (!vier && K) b1 = b2 = B[['mond', 'mars', 'eis'][K.art]]; }
    stoff.set([b1, b2, Math.round(m * 255), Math.round(Math.max(0, Math.min(1, vier)) * 255)], j * 4);
  }
  const t = (d, typ) => { const x = new THREE.DataTexture(d, E.breite, E.hoehe, THREE.RGBAFormat, typ); x.needsUpdate = true; return x; };
  return { form: t(form, THREE.FloatType), stoff: t(stoff, THREE.UnsignedByteType) };
}

const FRAG_HOEHE = GLSL + /* glsl */`
uniform sampler2D tForm, tBelag, tBerg; uniform vec2 uGroesse; uniform float uRaum; uniform vec4 uKugel[3];
float kuppel(vec2 p){ float h=-9.; for(int i=0;i<3;i++){ vec2 d=(p-uKugel[i].xy)/uKugel[i].z; float r=dot(d,d); if(r<1.)h=max(h,1.9+uKugel[i].w*(sqrt(1.-r)-1.)); } return h; }
float hoehe(vec2 p){
  vec2 q=p+rausch2(p*.8)*.24+rausch2(p*2.3+7.)*.11+rausch2(p*6.1+3.)*.035;
  vec4 bel=texture(tBelag,p/uGroesse);
  ivec2 h0=hexVon(q); float W=0.,WB=0.,land=0.,hil=0.,ber=0.,tief=0.,bas=0.,wt=0.,wt3=0.,sumpf=0.,mang=0.,gip=0.,vul=0.,kra=0.,leer=0.;
  for(int k=0;k<7;k++){ ivec2 h=hexNachbar(h0,k); vec4 f=hexOk(h)?texelFetch(tForm,h,0):vec4(0,0,0,uRaum>.5?-9.:-1.); vec2 c=hexMitte(h); vec2 d=q-c; float d2=dot(d,d), w=exp(-4.*d2), w2=exp(-2.4*d2), w3=exp(-1.5*d2);
    float l=step(-.004,f.a); W+=w; WB+=w2; land+=w*l; hil+=w*f.r; ber+=w2*f.g; if(l>.5)bas+=w*f.a; else { tief+=w3*min(1.2,-f.a); wt+=w; wt3+=w3; if(f.a<-5.)leer+=w; }
    if(f.b>1.5&&f.b<2.5)sumpf+=w; if(f.b>2.5&&f.b<3.5)mang+=w;
    vec2 z=hz2(vec2(h)+3.);
    if(f.g>.7){ vec2 pc=c+vec2((z.x-.5)*.6,-.30-.22*z.y); gip=max(gip,1.-length(p-pc)/(.95+.25*z.x)); }
    if(f.b>.5&&f.b<1.5){ float dv=length(p-c-vec2(0.,-.16)+rausch2(p*2.)*.06); float ke=max(0.,1.-dv/1.12); ke=1.3*ke*ke*(1.25-.25*ke)+.12*ke; ke+=.05*sin(atan(p.y-c.y,p.x-c.x)*9.+rausch(p*2.)*6.)*smoothstep(0.,.35,ke)*(1.-smoothstep(.5,1.,ke)); float kr=1.-smoothstep(.1,.2,dv); vul=max(vul,min(ke,.98)-kr*.22); }
    if(f.b>3.5&&f.b<4.5){ vec2 pc=c+(z-.5)*.3; float dk=length(p-pc+rausch2(p*3.)*.03)/(.42+.2*z.x); kra+=dk<1.?(dk*dk-1.)*.24:0.; kra+=.13*exp(-pow((dk-1.05)/.2,2.)); vec2 p2=c+vec2(cos(z.y*6.3),sin(z.y*6.3))*.62; float dl=length(p-p2)/.17; kra+=dl<1.?(dl*dl-1.)*.09:0.; kra+=.05*exp(-pow((dl-1.05)/.25,2.)); }
  }
  land/=W; hil/=W; ber/=WB; bas/=max(W-wt,.0001); tief/=max(wt3,.0001); sumpf/=W; mang/=W; leer/=W;
  float s=land-.5; if(uRaum<.5)s=max(s,mix(s,.34,smoothstep(.55,.95,bel.g)));
  float tal=smoothstep(.0,.62,bel.r), bett=smoothstep(.6,.86,bel.r+.05*(rausch(p*5.)-.5));
  float k1=rausch(p*1.15+11.), k2=rausch(p*2.7+5.);
  float kuppe=smoothstep(.18,.9,k1*.72+k2*.28);
  float hh=smoothstep(.06,.8,hil)*(.05+.44*kuppe)+.02*(k2-.5);
  float m=smoothstep(.10,.66,ber); float er=textureLod(tBerg,p/12.,0.).r;
  float ek=er*(.66+.46*er); float gk=max(gip,0.); gk=gk*(1.35-.42*gk); float mh=m*(.08+ek*(.70+1.22*gk)+.14*gk);
  float flach=bel.g;
  float lh=bas+(hh*(1.-m*.5)*(1.-flach*.78)+mh*(1.-flach*.7))*(1.-.82*tal);
  lh=max(lh,bas+vul*(1.-flach*.6));
  lh+=(.085*(rausch(p*.55)-.32)+.030*(rausch(p*1.45+4.)-.4))*(1.-flach); // sanft gewelltes Land
  if(sumpf>.02)lh=mix(lh,.02+.075*(rausch(p*2.4)-.42),smoothstep(.2,.7,sumpf)*(1.-flach));
  if(mang>.02)lh=mix(lh,-.012+.08*(rausch(p*2.9)-.45),smoothstep(.2,.7,mang)*(1.-flach));
  lh=mix(lh,max(lh,.085),flach); lh+=kra*(1.-flach);
  float h;
  if(uRaum>.5){ float ku=kuppel(p); if(ku<-8.)return -9.; float x=smoothstep(.0,.34,s); float km=kuppel(hexMitte(hexVon(p))); if(km>-8.)ku=mix(ku,km+.05*clamp((ku-km)*4.,-1.,1.),flach*.94);
    float klein=0.; for(int k=0;k<2;k++){ float sk=k==0?1.35:3.1; vec2 z=p*sk+float(k)*17.3, i=floor(z); for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){ vec2 q=i+vec2(a,b), m=hz2(q+3.7); if(hz(q+9.1)<.55){ float rr=.16+.26*hz(q+5.3), d=length(z-q-m)/rr; if(d<1.45)klein+=(d<1.?(d*d-1.)*.55+.12:.12*exp(-pow((d-1.)/.2,2.)))*rr/sk*.42; } } }
    return ku+(lh-.085)*x+.055*x+klein*(1.-flach)*(1.-.55*x)+(rausch(p*3.)-.5)*.035; }
  if(s>0.)h=lh*pow(clamp(s/.24,0.,1.),.8); else { float x=clamp(-s/.45,0.,1.); h=-tief*(.32*smoothstep(0.,.25,x)+.68*x*x)-.03*smoothstep(0.,.06,-s); h+=.05*(rausch(p*1.7)-.5)*x; }
  h=mix(h,min(h,-.075),bett);
  return h; }`;

const matHoehe = durchgang({ ...HU, uRaum: { value: 0 } }, FRAG_HOEHE + 'void main(){ aus=vec4(hoehe(vUv*uGroesse),0.,0.,1.); }');
// Mulden und Kanten auf zwei Größen (weiche Verschattung), R = fein, G = grob, B = Abstand zum Ufer (weich)
const matMulde = durchgang({ ...HU }, `uniform sampler2D tHoehe; uniform vec2 uGroesse; void main(){ vec2 p=vUv*uGroesse; float h=texture(tHoehe,vUv).r,a=0.,b=0.,u=0.;
 for(int i=0;i<8;i++){ float w=float(i)*.7854; vec2 d=vec2(cos(w),sin(w)); a+=texture(tHoehe,(p+d*.13)/uGroesse).r; b+=texture(tHoehe,(p+d*.42)/uGroesse).r; }
 for(int r=1;r<=4;r++)for(int i=0;i<8;i++){ float w=float(i)*.7854+float(r)*.3; u+=step(0.,texture(tHoehe,(p+vec2(cos(w),sin(w))*float(r)*.22)/uGroesse).r); }
 aus=vec4(clamp(.5+(a/8.-h)*2.4,0.,1.),clamp(.5+(b/8.-h)*1.1,0.,1.),u/32.,1.); }`);
/** Neigung der Höhenkarte (genaue Differenzen der Nachbarpunkte), damit glatter Schnee keine Höhenlinien zeigt; dritter Wert: wie bergig */
const matNeigung = durchgang({ ...HU, uRaum: { value: 0 } }, `uniform sampler2D tHoehe; uniform vec2 uGroesse; float t(ivec2 p,ivec2 g){ return texelFetch(tHoehe,clamp(p,ivec2(0),g-1),0).r; } void main(){ ivec2 g=textureSize(tHoehe,0),p=ivec2(gl_FragCoord.xy); vec2 s=vec2(g)/uGroesse; float a=t(p+ivec2(1,1),g),b=t(p+ivec2(-1,1),g),c=t(p+ivec2(1,-1),g),d=t(p+ivec2(-1,-1),g); vec2 n=vec2((t(p+ivec2(1,0),g)-t(p+ivec2(-1,0),g))*2.+a-b+c-d,(t(p+ivec2(0,1),g)-t(p+ivec2(0,-1),g))*2.+a+b-c-d)*s/8.; aus=vec4(n,0.,1.); }`);
const matPack = durchgang({ ...HU }, `uniform sampler2D tHoehe; void main(){ float v=clamp((texture(tHoehe,vUv).r-(${HMIN.toFixed(1)}))/${HSP.toFixed(1)},0.,.999999); vec3 e=fract(v*vec3(1.,255.,65025.)); e-=e.yzz*vec3(1./255.,1./255.,0.); aus=vec4(e,1.); }`);

// ---------- Belag: Flüsse (R), geebnet (G), Erde (B), Pflaster (A), von oben gemalt ----------
const matBelag = new THREE.ShaderMaterial({ uniforms: HU, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, blendEquationAlpha: THREE.MaxEquation,
  vertexShader: 'attribute vec4 wert; varying vec4 v; uniform vec2 uGroesse; void main(){ v=wert; gl_Position=vec4(position.xz/uGroesse*2.-1.,0.,1.); }',
  fragmentShader: 'varying vec4 v; void main(){ gl_FragColor=v; }' });
class Maler {
  constructor() { this.p = []; this.w = []; }
  dreieck(a, wa, b, wb, c, wc) { this.p.push(a[0], 0, a[1], b[0], 0, b[1], c[0], 0, c[1]); this.w.push(...wa, ...wb, ...wc); }
  /** Band entlang einer Punktliste: Wert innen, 0 am Rand */
  band(pkt, breite, wert, enden = true) {
    const n = pkt.length, L = [], R = [];
    for (let k = 0; k < n; k++) { const a = pkt[Math.max(0, k - 1)], b = pkt[Math.min(n - 1, k + 1)]; let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const w = typeof breite === 'function' ? breite(k / (n - 1)) : breite; L.push([pkt[k][0] - dz * w, pkt[k][1] + dx * w]); R.push([pkt[k][0] + dz * w, pkt[k][1] - dx * w]); }
    const o = [0, 0, 0, 0];
    for (let k = 1; k < n; k++) { this.dreieck(pkt[k - 1], wert, pkt[k], wert, L[k], o); this.dreieck(pkt[k - 1], wert, L[k], o, L[k - 1], o); this.dreieck(pkt[k - 1], wert, pkt[k], wert, R[k], o); this.dreieck(pkt[k - 1], wert, R[k], o, R[k - 1], o); }
    if (enden) for (const k of [0, n - 1]) this.scheibe(pkt[k][0], pkt[k][1], 0, typeof breite === 'function' ? breite(k ? 1 : 0) : breite, wert, 12);
  }
  /** Scheibe: voller Wert bis r0, dann weich auf 0 bei r1 */
  scheibe(x, z, r0, r1, wert, n = 24, zack = 0, saat = 0) {
    const o = [0, 0, 0, 0], P = (r, k) => { const w = k / n * Math.PI * 2, f = 1 + zack * (hash01(saat * 31 + (k % n), 77) - .5); return [x + Math.cos(w) * r * f, z + Math.sin(w) * r * f]; };
    for (let k = 0; k < n; k++) { const a0 = P(r0, k), b0 = P(r0, k + 1), a1 = P(r1, k), b1 = P(r1, k + 1); if (r0 > 0) this.dreieck([x, z], wert, a0, wert, b0, wert); this.dreieck(a0, wert, a1, o, b1, o); this.dreieck(a0, wert, b1, o, b0, wert); }
  }
}
export function bezier(a, k, b, n) { const l = []; for (let q = 0; q <= n; q++) { const u = q / n, v = 1 - u; l.push([v * v * a[0] + 2 * v * u * k[0] + u * u * b[0], v * v * a[1] + 2 * v * u * k[1] + u * u * b[1]]); } return l; }

/** Flusslauf je Feld als Kurven durch die Kantenmitten (Mitte leicht versetzt = Mäander). Bebaute Felder (radius > 0) umfließt er am Rand. */
export function flussStuecke(e, radius = null) {
  const E = EBENEN[e], k = karte(), l = [];
  if (e === 1) return l;
  const zufluss = new Map();
  for (let j = 0; j < E.anzahl; j++) { const i = E.start + j, f = k.fluss[i]; if (f >= 1 && f <= 6) { const n = nachbar(i, f - 1); if (n >= 0) { if (!zufluss.has(n)) zufluss.set(n, []); zufluss.get(n).push((f - 1 + 3) % 6); } } }
  for (let j = 0; j < E.anzahl; j++) {
    const i = E.start + j, f = k.fluss[i]; if (!f) continue;
    const [x, z] = mitte(i), m = [x + (hash01(i, 401) - .5) * .5, z + (hash01(i, 402) - .5) * .5], rad = radius?.(i) || 0;
    const kante = (r) => { const d = richtung(r), q = (hash01(Math.min(i, nachbar(i, r)), 403 + (r % 3)) - .5) * .3; return [x + d[0] * S3 / 2 - d[1] * q * (r < 3 ? 1 : -1), z + d[1] * S3 / 2 + d[0] * q * (r < 3 ? 1 : -1)]; };
    /** am Rand entlang von Kante a nach Kante b */
    const rand = (a, b, halb = false) => { const A = kante(a), B = halb ? null : kante(b); let w0 = Math.atan2(A[1] - z, A[0] - x), w1 = halb ? w0 + (hash01(i, 404) < .5 ? 1 : -1) * 1.1 : Math.atan2(B[1] - z, B[0] - x), dw = w1 - w0; while (dw > Math.PI) dw -= 2 * Math.PI; while (dw < -Math.PI) dw += 2 * Math.PI; if (!halb && Math.abs(Math.abs(dw) - Math.PI) < .5 && dw < 0 && Math.sin(w0 + dw / 2) > 0) dw += 2 * Math.PI; const n = 16, P = []; for (let q = 0; q <= n; q++) { const u = q / n, w = w0 + dw * u, r0 = Math.hypot(A[0] - x, A[1] - z), r1 = B ? Math.hypot(B[0] - x, B[1] - z) : rad, s = Math.min(1, Math.min(u, B ? 1 - u : 1) * 5), r = (r0 * (1 - u) + r1 * u) * (1 - s) + rad * s; P.push([x + Math.cos(w) * r, z + Math.sin(w) * r]); } return P; };
    const aus = f <= 6 ? kante(f - 1) : null, zu = zufluss.get(i) || [];
    if (aus) { const n = nachbar(i, f - 1); if (n >= 0 && !k.fluss[n]) { const d = richtung(f - 1); l.push({ feld: i, pkt: [aus, [aus[0] + d[0] * .25, aus[1] + d[1] * .25], [aus[0] + d[0] * .5, aus[1] + d[1] * .5]], muendung: true }); } }
    if (!zu.length && aus) { l.push({ feld: i, pkt: rad ? rand(f - 1, 0, true).reverse() : bezier([m[0], m[1]], [m[0] * .5 + aus[0] * .5 + .08, m[1] * .5 + aus[1] * .5], aus, 10), quelle: true, eng: !!rad }); }
    for (const r of zu) l.push({ feld: i, eng: !!rad, pkt: rad ? rand(r, f - 1, !aus) : aus ? bezier(kante(r), m, aus, 12) : bezier(kante(r), m, m, 8) });
  }
  return l;
}

/** Radius, in dem ein Fluss das Feld umfließt (0 = mitten hindurch); von den Bauten gesetzt */
let flussRadius = () => 0;
export function flussRadiusSetzen(f) { flussRadius = f; }
let oasen = null;
function belagMalen(e, zusatz) {
  const S = STAND[e], m = new Maler(), grundMaler = [m, m];
  for (const s of flussStuecke(e, flussRadius)) m.band(s.pkt, s.quelle ? (u) => .16 + (s.eng ? .12 : .2) * u : s.muendung ? (u) => .36 + .16 * u : s.eng ? (u) => .27 + .09 * Math.pow(Math.abs(u * 2 - 1), 4) : .36, [1, 0, 0, 0]);
  if (e === 0) { if (!oasen) { oasen = []; const k = karte(), oase = GELAENDE.findIndex((g) => g.id === 'oase'); for (let i = 0; i < EBENEN[0].anzahl; i++) if (k.gelaende[i] === oase) oasen.push(i); } for (const i of oasen) { if (flussRadius(i)) continue; const [x, z] = mitte(i); m.scheibe(x + .1, z - .12, .16, .5, [1, 0, 0, 0], 24, .35, i); } }
  const alle = [grundMaler[e], zusatz].filter(Boolean);
  const g = new THREE.BufferGeometry(); const p = [], w = []; for (const m of alle) { for (const v of m.p) p.push(v); for (const v of m.w) w.push(v); }
  if (!p.length) p.push(0, 0, 0, 0, 0, 0, 0, 0, 0), w.push(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('wert', new THREE.Float32BufferAttribute(w, 4));
  const n = new THREE.Mesh(g, matBelag); n.frustumCulled = false; const sz = new THREE.Scene(); sz.add(n);
  const vor = gl.getRenderTarget(); gl.setRenderTarget(S.belag); const alt = gl.getClearColor(new THREE.Color()), aa = gl.getClearAlpha(); gl.setClearColor(0, 0); gl.clear(); gl.render(sz, new THREE.Camera()); gl.setClearColor(alt, aa); gl.setRenderTarget(vor); g.dispose();
}

function ziel(b, h, format, typ, o = {}) { const t = new THREE.WebGLRenderTarget(b, h, { format, type: typ, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, ...o }); return t; }

/** Höhenkarte einer Ebene berechnen. zusatz: Maler mit geebneten Plätzen, Wegen usw.; bereich [x0, z0, x1, z1]: nur diesen Ausschnitt. */
export function hoehenBerechnen(e, zusatz = null, bereich = null) {
  const m = masse(e), E = EBENEN[e];
  let S = STAND[e]; if (!S) bereich = null;
  if (!S) {
    const b = Math.floor(m.b * DICHTE), h = Math.floor(m.h * DICHTE), kb = Math.floor(m.b * KLEIN), kh = Math.floor(m.h * KLEIN);
    const T = felderTexturen(e);
    S = STAND[e] = { ...T, b, h, kb, kh, belag: ziel(b, h, THREE.RGBAFormat, THREE.UnsignedByteType), hoehe: ziel(b, h, THREE.RedFormat, THREE.FloatType), neigung: ziel(b, h, THREE.RGFormat, THREE.HalfFloatType), mulde: ziel(b >> 1, h >> 1, THREE.RGBAFormat, THREE.UnsignedByteType), klein: ziel(kb, kh, THREE.RGBAFormat, THREE.UnsignedByteType, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }) };
  }
  const teil = (t) => { if (!bereich) { t.scissorTest = false; return [0, 0, t.width, t.height]; } const fx = t.width / m.b, fz = t.height / m.h, x = Math.max(0, Math.floor(bereich[0] * fx)), y = Math.max(0, Math.floor(bereich[1] * fz)), w = Math.min(t.width, Math.ceil(bereich[2] * fx)) - x, h = Math.min(t.height, Math.ceil(bereich[3] * fz)) - y; t.scissorTest = true; t.scissor.set(x, y, Math.max(1, w), Math.max(1, h)); return [x, y, Math.max(1, w), Math.max(1, h)]; };
  uniformsSetzen(e);
  teil(S.belag); teil(S.hoehe); teil(S.neigung); teil(S.mulde); const [kx, ky, kw, kh2] = teil(S.klein);
  belagMalen(e, zusatz);
  matHoehe.uniforms.uRaum.value = e;
  HU.tHoehe.value = null; vollbild(gl, matHoehe, S.hoehe); HU.tHoehe.value = S.hoehe.texture; HU.tNeigung.value = null; vollbild(gl, matNeigung, S.neigung); HU.tNeigung.value = S.neigung.texture;
  HU.tMulde.value = null; vollbild(gl, matMulde, S.mulde); HU.tMulde.value = S.mulde.texture;
  vollbild(gl, matPack, S.klein);
  const px = new Uint8Array(kw * kh2 * 4); gl.readRenderTargetPixels(S.klein, kx, ky, kw, kh2, px);
  const d = S.daten || new Float32Array(S.kb * S.kh);
  for (let z = 0; z < kh2; z++) for (let x = 0, q = z * kw * 4, o = (ky + z) * S.kb + kx; x < kw; x++, q += 4, o++) d[o] = HMIN + HSP * (px[q] / 255 + px[q + 1] / 65025 + px[q + 2] / 16581375);
  S.daten = d; S.m = m;
}
export function uniformsSetzen(e) {
  const S = STAND[e], m = masse(e); aktiv = e; if (!S) return;
  HU.uFelder.value.set(EBENEN[e].breite, EBENEN[e].hoehe); HU.uGroesse.value.set(m.b, m.h);
  HU.tForm.value = S.form; HU.tStoff.value = S.stoff; HU.tHoehe.value = S.hoehe.texture; HU.tNeigung.value = S.neigung.texture; HU.tMulde.value = S.mulde.texture; HU.tBelag.value = S.belag.texture;
}
/** Bodenhöhe an einem Weltpunkt der aktiven Ebene (geglättet). */
export function hoeheBei(x, z) {
  const S = STAND[aktiv]; if (!S?.daten) return 0;
  const u = Math.max(0, Math.min(S.kb - 1.001, x / S.m.b * S.kb - .5)), v = Math.max(0, Math.min(S.kh - 1.001, z / S.m.h * S.kh - .5));
  const i = u | 0, j = v | 0, fu = u - i, fv = v - j, o = j * S.kb + i, d = S.daten;
  const h = (d[o] * (1 - fu) + d[o + 1] * fu) * (1 - fv) + (d[o + S.kb] * (1 - fu) + d[o + S.kb + 1] * fu) * fv; return aktiv === 1 ? Math.max(0, h) : h;
}
/** Oberfläche (Boden oder Wasser). */
export const flaecheBei = (x, z) => Math.max(aktiv === 0 ? 0.004 : -9, hoeheBei(x, z));
export { Maler };
