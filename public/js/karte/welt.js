// Weltmaße der 3D-Karte: 1 Einheit = Hex-Radius. x nach Osten, z nach Süden, y nach oben. Der Meeresspiegel liegt bei y = 0.
import { EBENEN, ebeneVon, xVon, yVon, idxE, gueltigE } from '../../shared/hex.js';
import * as THREE from '../../vendor/three.js';

export const S3 = Math.sqrt(3);
/** Mittelpunkt eines Feldes [x, z] in seiner Ebene. */
export function mitte(i) { const y = yVon(i); return [S3 * (xVon(i) + (y & 1) * 0.5) + S3 / 2, 1 + 1.5 * y]; }
/** Größe einer Ebene in Welteinheiten. */
export const masse = (e) => ({ b: S3 * (EBENEN[e].breite + 0.5), h: 1.5 * EBENEN[e].hoehe + 0.5 });
/** Feld unter einem Weltpunkt der Ebene e oder -1. */
export function feldBei(px, pz, e) {
  const x = px - S3 / 2, y = pz - 1;
  const q = S3 / 3 * x - y / 3, r = 2 / 3 * y;
  let rx = Math.round(q), rz = Math.round(r), ry = Math.round(-q - r);
  const dx = Math.abs(rx - q), dz = Math.abs(rz - r), dy = Math.abs(ry + q + r);
  if (dx > dy && dx > dz) rx = -ry - rz; else if (dy <= dz) rz = -rx - ry;
  const sp = rx + ((rz - (rz & 1)) >> 1);
  return gueltigE(e, sp, rz) ? idxE(e, sp, rz) : -1;
}
/** Ecke k (0..5) relativ zur Feldmitte; Ecke k liegt zwischen den Richtungen k-1 und k (O, NO, NW, W, SW, SO). */
export function ecke(k, r = 1) { const w = (-30 + 60 * k) * Math.PI / 180; return [Math.cos(w) * r, -Math.sin(w) * r]; }
/** Einheitsvektor in Richtung r (O, NO, NW, W, SW, SO). */
export function richtung(r) { const w = r * Math.PI / 3; return [Math.cos(w), -Math.sin(w)]; }
export { ebeneVon, THREE };

/** GLSL: Hex-Rechnung und Rauschen, gemeinsam für alle Karten-Shader. */
export const GLSL = /* glsl */`
#define S3 1.7320508
uniform vec2 uFelder;
ivec2 hexVon(vec2 p){ float x=p.x-S3*.5, y=p.y-1.; float q=S3/3.*x-y/3., r=2./3.*y; vec3 c=vec3(q,-q-r,r), a=floor(c+.5), d=abs(a-c); if(d.x>d.y&&d.x>d.z)a.x=-a.y-a.z; else if(d.y<=d.z)a.z=-a.x-a.y; int z=int(a.z); return ivec2(int(a.x)+(z-(z&1))/2, z); }
vec2 hexMitte(ivec2 h){ return vec2(S3*(float(h.x)+float(h.y&1)*.5)+S3*.5, 1.+1.5*float(h.y)); }
ivec2 hexNachbar(ivec2 h,int k){ if(k==0)return h; int u=h.y&1; if(k==1)return h+ivec2(1,0); if(k==2)return h+ivec2(u,-1); if(k==3)return h+ivec2(u-1,-1); if(k==4)return h+ivec2(-1,0); if(k==5)return h+ivec2(u-1,1); return h+ivec2(u,1); }
bool hexOk(ivec2 h){ return h.x>=0&&h.y>=0&&h.x<int(uFelder.x)&&h.y<int(uFelder.y); }
/** Abstand zum Rand des Sechsecks (0 am Rand, 0.866 in der Mitte) */
float hexRand(vec2 d){ d=abs(d); return S3*.5-max(d.x, dot(d,vec2(.5,S3*.5))); }
float hz(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 hz2(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float rausch(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(hz(i),hz(i+vec2(1,0)),f.x),mix(hz(i+vec2(0,1)),hz(i+vec2(1,1)),f.x),f.y); }
vec2 rausch2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hz2(i),hz2(i+vec2(1,0)),f.x),mix(hz2(i+vec2(0,1)),hz2(i+vec2(1,1)),f.x),f.y)*2.-1.; }
`;

/** Vollbild-Durchgang (für Höhenkarte, Nebel, Nachbearbeitung). */
const kam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const dreieck = new THREE.BufferGeometry();
dreieck.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
dreieck.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const netz = new THREE.Mesh(dreieck); netz.frustumCulled = false;
const buehne = new THREE.Scene(); buehne.add(netz);
export function vollbild(gl, material, ziel) { const vor = gl.getRenderTarget(); netz.material = material; gl.setRenderTarget(ziel); gl.render(buehne, kam); gl.setRenderTarget(vor); }
export function durchgang(uniforms, fragment, o = {}) {
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, depthTest: false, depthWrite: false, ...o,
    vertexShader: 'out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: 'precision highp float; precision highp int; precision highp sampler2DArray; in vec2 vUv; out vec4 aus;\n' + fragment });
}
