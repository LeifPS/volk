// Der Weltraum: Himmelskörper als gewölbte Kuppeln (die Höhenkarte krümmt das Gelände), die Erde am Kartenrand, Sterne und Nebel,
// ein feines Navigationsgitter im Orbit und treibende Asteroiden.
import { THREE, GLSL, mitte } from './welt.js';
import { EBENEN } from '../../shared/hex.js';
import { karte } from '../../shared/karte.js';
import { GELAENDE } from '../../shared/daten/index.js';
import { hash01 } from '../../shared/zufall.js';
import { HU, kugelnSetzen } from './hoehe.js';
import { GU, gelaendeMaterial } from './gelaende.js';
import { XU, MARKEN_GLSL } from './marken.js';

const ART = { mondboden: 0, mondkrater: 0, marsboden: 1, marsgebirge: 1, eisboden: 2 }, HOCH = 1.9, WOELB = 3.2;
export const SONNE = new THREE.Vector3(.60, .62, .36).normalize();
let gruppe = null, erde = null, wolken = null, gitter = null, brocken = null, brockenL = [], luft = []; const RU = { uZeit: GU.uZeit, uSonneR: { value: SONNE } };
/** Mittelpunkt und Radius der Körper aus der Karte */
export function koerper() {
  const E = EBENEN[1], k = karte(), S = [[], [], []]; for (let j = 0; j < E.anzahl; j++) { const a = ART[GELAENDE[k.gelaende[E.start + j]].id]; if (a != null) S[a].push(mitte(E.start + j)); }
  return S.map((L, art) => { if (!L.length) return { art, x: -999, z: -999, r: 1, w: WOELB }; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of L) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } const x = (x0 + x1) / 2, z = (z0 + z1) / 2; let r = 0; for (const p of L) r = Math.max(r, Math.hypot(p[0] - x, p[1] - z)); return { art, x, z, r: (r + .9) * 1.12, w: WOELB }; });
}

const RAUSCH = /* glsl */`
float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float f3(vec3 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n3(p); p=p*2.03+1.7; a*=.5; } return s; }`;
const KV = 'varying vec3 vN,vP,vL; void main(){ vL=normalize(position); vN=normalize(transpose(inverse(mat3(modelMatrix)))*normal); vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';
const matErde = () => new THREE.ShaderMaterial({ uniforms: RU, vertexShader: KV, fragmentShader: RAUSCH + /* glsl */`
uniform vec3 uSonneR; uniform float uZeit; varying vec3 vN,vP,vL;
void main(){ vec3 p=vL, N=normalize(vN), V=normalize(cameraPosition-vP);
  vec3 q=p+.10*(vec3(n3(p*5.),n3(p*5.+9.),n3(p*5.+17.))-.5); float k=f3(q*2.1+vec3(3.1,.4,7.))+.30*f3(p*8.+2.)-.15; float land=smoothstep(.505,.517,k), br=abs(p.y), fein=f3(p*26.), tr=f3(p*5.5+9.);
  vec3 meer=mix(vec3(.008,.065,.19),vec3(.02,.24,.36),smoothstep(.43,.51,k)); vec3 l=mix(vec3(.07,.19,.045),vec3(.40,.30,.15),smoothstep(.40,.58,tr+.35*(.5-abs(br-.33)*2.))); l*=.62+.76*fein; l=mix(l,vec3(.30,.26,.21)*(.5+fein),smoothstep(.60,.72,k+.10*(fein-.5))); l=mix(l,vec3(.86,.9,.95),smoothstep(.72,.86,br+.16*(tr-.5)));
  vec3 c=mix(meer,l,land); float eis=smoothstep(.84,.90,br+.12*(tr-.5)); c=mix(c,vec3(.88,.93,.98),eis);
  float d=dot(N,uSonneR), tag=smoothstep(-.10,.28,d); vec3 H=normalize(uSonneR+V); float gl=(pow(max(0.,dot(N,H)),90.)*.9+pow(max(0.,dot(N,H)),12.)*.10)*(1.-land)*tag;
  vec3 nacht=vec3(1.,.62,.25)*land*(1.-eis)*smoothstep(.62,.80,n3(p*42.)*.55+n3(p*11.)*.5)*1.6*(1.-tag);
  // Wolken: verwirbelte Bänder mit ausgefransten Rändern und Schatten
  vec3 z=p*vec3(3.0,5.2,3.0)+vec3(uZeit*.0035,0.,uZeit*.002); vec3 wa=vec3(f3(z*.9+3.),f3(z*.9+11.),f3(z*.9+23.))-.5; float wf=f3(z+wa*2.6), wo=smoothstep(.49,.68,wf+.30*(f3(p*21.+wa*3.-uZeit*.004)-.5)); float sch=smoothstep(.50,.66,f3(z+wa*2.6+uSonneR*.10));
  c=c*(.03+2.0*max(0.,d))*(1.-.42*sch*(1.-wo))+gl*(1.-wo); c=mix(c,vec3(.98,1.,1.04)*(.03+1.55*max(0.,d*.9+.05))*(.80+.34*f3(p*13.)),wo*.90); nacht*=1.-wo*.8;
  float fr=pow(1.-max(0.,dot(N,V)),2.8); c+=vec3(.16,.46,1.)*fr*(.05+1.5*tag); gl_FragColor=vec4(c+nacht,1.); }` });
const matLuft = (farbe, staerke, dicke) => new THREE.ShaderMaterial({ uniforms: { ...RU, uF: { value: new THREE.Color(farbe) }, uS: { value: staerke }, uR: { value: Math.sqrt(1 - 1 / (dicke * dicke)) } }, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, vertexShader: KV,
  fragmentShader: 'uniform vec3 uSonneR,uF; uniform float uS,uR; varying vec3 vN,vP,vL; void main(){ vec3 N=normalize(vN),V=normalize(cameraPosition-vP); float r=max(0.,-dot(N,V)); float g=pow(clamp(r/uR,0.,1.),1.8); float t=smoothstep(-.45,.5,dot(N,uSonneR)); gl_FragColor=vec4(uF*uS*g*(.08+t),1.); }' });
const matHimmel = () => new THREE.ShaderMaterial({ uniforms: { ...RU, tRausch: GU.tRausch, uInvR: { value: new THREE.Matrix4() } }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU; void main(){ vU=position.xy; gl_Position=vec4(position.xy,1.,1.); }',
  fragmentShader: RAUSCH + /* glsl */`
uniform mat4 uInvR; uniform float uZeit; varying vec2 vU;
vec3 sterne(vec2 p,float g,float dichte,float hell){ vec2 q=p*g,i=floor(q),f=fract(q)-.5; vec3 s=vec3(0.); float z=h3(vec3(i,g)); if(z<dichte){ vec2 o=(vec2(h3(vec3(i,g+3.)),h3(vec3(i,g+7.)))-.5)*.7; float d=length(f-o), gr=.03+.05*h3(vec3(i,g+11.)); float a=smoothstep(gr,0.,d)*(1.+.35*sin(uZeit*(1.+3.*z/dichte)+z*90.)); float w=h3(vec3(i,g+5.)); s=mix(mix(vec3(.62,.76,1.),vec3(1.),smoothstep(0.,.5,w)),vec3(1.,.78,.52),smoothstep(.75,1.,w))*a*hell*(.35+2.*pow(h3(vec3(i,g+13.)),4.)); } return s; }
void main(){ vec4 v=uInvR*vec4(vU,1.,1.); vec3 S=normalize(v.xyz/v.w-cameraPosition); float t=(-46.-cameraPosition.y)/min(S.y,-.05); vec2 p=(cameraPosition+S*t).xz*.055;
  float n=f3(vec3(p*.75,1.3)), m=f3(vec3(p*1.7+4.,6.1)), b=f3(vec3(p*.42+11.,2.)); vec3 c=vec3(.0035,.006,.016); c+=vec3(.050,.022,.115)*pow(smoothstep(.40,.80,n),1.6)+vec3(.008,.075,.115)*pow(smoothstep(.44,.80,m*.6+b*.45),1.7)+vec3(.15,.045,.03)*pow(smoothstep(.55,.85,n*.5+b*.55),2.)*.8; c*=.70+.7*m;
  c+=sterne(p,9.,.30,.55)+sterne(p+3.7,21.,.28,.38)+sterne(p*.9+9.1,3.6,.16,1.5); gl_FragColor=vec4(c,1.); }` });
const matGitter = () => new THREE.ShaderMaterial({ uniforms: { ...GU, ...XU, uErde: { value: new THREE.Vector3() }, uMonde: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] } }, transparent: true, depthWrite: false, vertexShader: 'varying vec3 vWelt; varying float vTief; void main(){ vWelt=(modelMatrix*vec4(position,1.)).xyz; vec4 mv=viewMatrix*vec4(vWelt,1.); vTief=-mv.z; gl_Position=projectionMatrix*mv; }',
  fragmentShader: GLSL + MARKEN_GLSL + /* glsl */`
uniform vec2 uGroesse; uniform float uZeit,uRaster; uniform vec3 uErde; uniform vec3 uMonde[3]; varying vec3 vWelt; varying float vTief;
void main(){ vec2 p=vWelt.xz, uv=p/uGroesse; bool in_=all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.))); vec3 c=vec3(.20,.55,.85); float a=0., w=.0011*vTief;
  if(in_&&uRaster>0.){ float k=hexRand(p-hexMitte(hexVon(p))); a=(1.-smoothstep(w*.3,w*1.5,k-.004))*.13*uRaster*2.*.62; a+=(1.-smoothstep(0.,.22,k))*.020; }
  for(int i=0;i<3;i++){ float R=distance(uMonde[i].xy,uErde.xy), d=abs(distance(p,uErde.xy)-R), wi=atan(p.y-uErde.y,p.x-uErde.x)*R; float l=(1.-smoothstep(w*.5,w*2.,d))*step(.42,fract(wi*.8-uZeit*.05))*.42; a=max(a,l); }
  c*=1.4; if(in_){ marken(p,vTief); c=mix(c,gMarke.rgb*1.15,smoothstep(0.,.3,gMarke.a)); a=max(a,gMarke.a); } if(a<.004)discard; gl_FragColor=vec4(c,a); }` });

/** Felsbrocken: zerbeulte Kugel mit Kratern */
function brockenForm(saat) {
  const g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position, v = new THREE.Vector3(), z = (n) => hash01(saat * 31 + 7, n), K = Array.from({ length: 9 }, (_, i) => ({ d: new THREE.Vector3(z(i) - .5, z(i + 20) - .5, z(i + 40) - .5).normalize(), r: .16 + .34 * z(i + 60) })), W = Array.from({ length: 6 }, (_, i) => ({ d: new THREE.Vector3(z(i + 80) - .5, z(i + 90) - .5, z(i + 100) - .5).normalize(), f: 1.6 + 3 * z(i + 110), p: z(i + 120) * 6 }));
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let r = 1; for (const w of W) r += .085 * Math.sin(v.dot(w.d) * w.f * 2 + w.p); for (const k of K) { const d = v.distanceTo(k.d) / k.r; if (d < 1.25) r += d < 1 ? (d * d - 1) * .13 * k.r * 2.2 + .012 : .012 * (1.25 - d) * 4; } v.multiplyScalar(r); v.x *= 1.22 + .3 * z(200); v.y *= .82; p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
const matBrocken = () => { const m = new THREE.MeshStandardMaterial({ color: '#8b7e72', roughness: .96, metalness: .06 }); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;' + RAUSCH).replace('#include <color_fragment>', '#include <color_fragment>\nfloat rf=f3(vB*3.1), rg=f3(vB*13.); diffuseColor.rgb*=.50+.75*rf+.42*(rg-.5); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.27,.16),smoothstep(.56,.72,rf)*.45);').replace('#include <normal_fragment_maps>', '{ vec3 q=vB*9.; float e=.12; float a=n3(q),b=n3(q+vec3(e,0.,0.)),c=n3(q+vec3(0.,e,0.)),d=n3(q+vec3(0.,0.,e)); normal=normalize(normal-.10*(viewMatrix*vec4(vec3(b-a,c-a,d-a)/e,0.)).xyz); }'); }; return m; };

export const raum = {
  init(szene) {
    const K = koerper(); kugelnSetzen(K); gruppe = new THREE.Group(); gruppe.visible = false; szene.add(gruppe); const E = EBENEN[1], [ex, ez] = mitte(E.start + E.breite * (E.hoehe >> 1)), B = E.breite * Math.sqrt(3), H = E.hoehe * 1.5;
    const him = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), matHimmel()); him.frustumCulled = false; him.renderOrder = -1000; gruppe.add(him); this.himmel = him;
    const R = 27, kug = new THREE.SphereGeometry(1, 128, 80), mx = ex - R * .80; erde = new THREE.Mesh(kug, matErde()); erde.scale.setScalar(R); erde.position.set(mx, -R - 3.2, ez); erde.rotation.z = .3; gruppe.add(erde); const l = new THREE.Mesh(kug, matLuft('#4aa0ff', 1.9, 1.09)); l.scale.setScalar(R * 1.09); l.position.copy(erde.position); gruppe.add(l);
    K.forEach((k, i) => { if (k.x < -900) return; // Rand der Körper unterhalb des Geländes und ihre dünne Lufthülle
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 64), gelaendeMaterial(true)); m.scale.set(k.r, k.w, k.r); m.position.set(k.x, HOCH - k.w, k.z); m.receiveShadow = true; m.frustumCulled = false; gruppe.add(m);
      const [f, s, g] = [['#aeb8cc', .10, 1.03], ['#ff8a50', .95, 1.085], ['#7cc8ff', 1., 1.09]][i]; const a = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 48), matLuft(f, s, g)); a.scale.set(k.r * g, k.w * g, k.r * g); a.position.copy(m.position); gruppe.add(a); });
    gitter = new THREE.Mesh(new THREE.PlaneGeometry(B + 60, H + 40).rotateX(-Math.PI / 2), matGitter()); gitter.position.set(B / 2, 0, H / 2); gitter.renderOrder = 3; gitter.material.uniforms.uErde.value.set(mx, ez, 0); K.forEach((k, i) => gitter.material.uniforms.uMonde.value[i].set(k.x, k.z, 0)); gruppe.add(gitter);
    // Asteroiden: je Feld ein großer Brocken (trägt Bauten) und ein Schwarm kleiner
    const k = karte(), formen = [1, 2, 3].map(brockenForm), mat = matBrocken(); brockenL = [[], [], []]; for (let j = 0; j < E.anzahl; j++) { if (GELAENDE[k.gelaende[E.start + j]].id !== 'asteroiden') continue; const [x, z] = mitte(E.start + j), q = (n) => hash01(E.start + j, 700 + n); brockenL[j % 3].push({ x: x + (q(1) - .5) * .2, y: -.42, z: z + (q(2) - .5) * .2, g: .50 + .08 * q(3), w: q(4) * 6.3, fest: true, v: 0 });
      const m = 7 + Math.floor(q(5) * 5); for (let n = 0; n < m; n++) { const w = (n + q(n + 10)) / m * 6.283, r = .62 + .42 * q(n + 30), gr = .05 + .17 * q(n + 50) ** 2.2; brockenL[(j + n) % 3].push({ x: x + Math.cos(w) * r, y: -.5 + .75 * q(n + 70), z: z + Math.sin(w) * r, g: gr, w: q(n + 90) * 6.3, v: (.12 + .5 * q(n + 110)) * (q(n + 130) < .5 ? -1 : 1), a: q(n + 150) * 3 }); } }
    brocken = brockenL.map((L, i) => { const n = new THREE.InstancedMesh(formen[i], mat, Math.max(1, L.length)); n.count = L.length; n.castShadow = n.receiveShadow = true; n.frustumCulled = false; gruppe.add(n); return n; });
  },
  ebene(e) { if (gruppe) gruppe.visible = e === 1; },
  schritt({ t, e, kam }) {
    if (e !== 1 || !gruppe) return; this.himmel.material.uniforms.uInvR.value.multiplyMatrices(kam.matrixWorld, kam.projectionMatrixInverse); erde.rotation.y = t * .0000105;
    const o = this.o ||= new THREE.Object3D(), u = t / 1000; brocken.forEach((n, i) => { brockenL[i].forEach((b, k) => { o.position.set(b.x, b.y + (b.fest ? 0 : Math.sin(u * .35 + b.w * 3) * .035), b.z); if (b.fest) o.rotation.set(0, b.w, 0); else o.rotation.set(b.a + u * b.v * .6, b.w + u * b.v, b.a * 2); o.scale.setScalar(b.g); o.updateMatrix(); n.setMatrixAt(k, o.matrix); }); n.instanceMatrix.needsUpdate = true; });
  },
};
void HU; void wolken; void luft;
