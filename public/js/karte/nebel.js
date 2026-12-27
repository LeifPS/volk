// Nebel des Krieges: je Feld erkundet/sichtbar; auf der Grafikkarte zu einer weichen, unregelmäßig gerandeten Karte gemischt,
// die beim Aufdecken langsam überblendet. Gezeichnet wird er als altes Pergament in der Nachbearbeitung.
import { THREE, GLSL, masse, durchgang, vollbild } from './welt.js';
import { HU } from './hoehe.js';
import { EBENEN } from '../../shared/hex.js';

export const NU = { ...HU, tFeld: { value: null }, tAlt: { value: null }, uAnteil: { value: 1 } };
const mat = durchgang(NU, GLSL + /* glsl */`uniform sampler2D tFeld,tAlt; uniform vec2 uGroesse; uniform float uAnteil;
void main(){ vec2 p=vUv*uGroesse; vec2 q=p+rausch2(p*1.3)*.20+rausch2(p*3.7)*.07; ivec2 h0=hexVon(q); float W=0.; vec2 s=vec2(0.);
 for(int k=0;k<7;k++){ ivec2 h=hexNachbar(h0,k); vec2 d=q-hexMitte(h); float w=exp(-3.*dot(d,d)); W+=w; if(hexOk(h))s+=w*texelFetch(tFeld,h,0).rg; }
 s/=W; vec2 z=smoothstep(vec2(.28,.3),vec2(.72,.7),s); vec2 a=texture(tAlt,vUv).rg; aus=vec4(a+clamp(z-a,-uAnteil,uAnteil),0.,1.); }`);
export class Nebel {
  constructor(gl) { this.gl = gl; this.stand = [null, null]; this.rest = 0; }
  ebene(e) {
    if (!this.stand[e]) { const E = EBENEN[e], m = masse(e), b = Math.floor(m.b * 4), h = Math.floor(m.h * 4), o = { format: THREE.RGFormat, type: THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
      const d = new Uint8Array(E.anzahl * 2), t = new THREE.DataTexture(d, E.breite, E.hoehe, THREE.RGFormat); t.needsUpdate = true;
      this.stand[e] = { d, t, a: new THREE.WebGLRenderTarget(b, h, o), b: new THREE.WebGLRenderTarget(b, h, o), neu: true }; }
    return this.stand[e];
  }
  /** erkundet(i), sichtbar(i) neu einlesen */
  setzen(e, erkundet, sichtbar) {
    const S = this.ebene(e), E = EBENEN[e]; let anders = false;
    for (let j = 0; j < E.anzahl; j++) { const i = E.start + j, a = erkundet(i) ? 255 : 0, b = a && sichtbar.has(i) ? 255 : 0; if (S.d[j * 2] !== a || S.d[j * 2 + 1] !== b) { S.d[j * 2] = a; S.d[j * 2 + 1] = b; anders = true; } }
    if (anders) { S.t.needsUpdate = true; this.rest = 1.4; }
  }
  schritt(e, dt) {
    const S = this.ebene(e); if (this.rest <= 0 && !S.neu) return S.a.texture;
    NU.tFeld.value = S.t; NU.tAlt.value = S.a.texture; NU.uAnteil.value = S.neu ? 1 : Math.max(.012, dt * 1.1); this.rest -= dt; S.neu = false;
    vollbild(this.gl, mat, S.b); [S.a, S.b] = [S.b, S.a]; return S.a.texture;
  }
}
