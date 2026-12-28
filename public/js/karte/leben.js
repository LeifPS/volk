// Kleines Leben in der Luft: Vogelschwärme ziehen über das Land, Möwen kreisen an der Küste. Rein zur Zierde.
import { THREE, mitte, feldBei } from './welt.js';
import { WU } from './wasser.js';
import { hoeheBei } from './hoehe.js';
import * as K from './kamera.js';
import { karte } from '../../shared/karte.js';
import { GELAENDE } from '../../shared/daten/gelaende.js';
import { erkundet } from '../kern/zustand.js';

const MAX = 48; let netz, ort, art, schwaerme = [], ebene = 0;
const z = (a, b) => a + Math.random() * (b - a);
/** Neuer Schwarm am Rand des Bildes, der einmal quer hindurchzieht; über Wasser kreisende Möwen */
function schwarm([x0, z0, x1, z1]) {
  const mx = z(x0, x1), mz = z(z0, z1), f = feldBei(mx, mz, 0); if (f < 0 || !erkundet(f)) return null; const wasser = GELAENDE[karte().gelaende[f]]?.wasser, n = wasser ? 2 + (Math.random() * 3 | 0) : 5 + (Math.random() * 5 | 0), w = Math.random() * 6.283;
  const V = Array.from({ length: n }, (_, i) => wasser ? { a: Math.random() * 6.283, r: z(.5, 1.5), h: z(-.2, .3), t: z(.7, 1.1) } : { s: (i & 1 ? -1 : 1) * Math.ceil(i / 2) * .17 + z(-.03, .03), l: -Math.ceil(i / 2) * .19 + z(-.04, .04), h: z(-.04, .04) });
  if (wasser) return { kreis: true, x: mx, z: mz, h: z(1.1, 1.7), V, t: 0, ende: z(16, 30), hell: 1 };
  const weit = Math.max(x1 - x0, z1 - z0) * .75 + 4; return { x: mx - Math.cos(w) * weit, z: mz - Math.sin(w) * weit, w, dw: z(-.03, .03), v: z(1.5, 2.1), h: z(1.7, 2.5), V, t: 0, ende: weit * 2 / 1.8, hell: .16 };
}
export const leben = {
  init(szene) {
    // Vogel: schmaler Körper und zwei Flügel mit Knick; Attribut t = Flügelanteil 0..1
    const P = [], T = [], dreieck = (...L) => { for (const [x, y, zz, t] of L) { P.push(x, y, zz); T.push(t); } };
    dreieck([0, 0, -.045, 0], [-.008, 0, .02, 0], [.008, 0, .02, 0]); dreieck([-.008, 0, .02, 0], [0, 0, .05, 0], [.008, 0, .02, 0]);
    for (const s of [-1, 1]) { dreieck([0, 0, -.018, 0], [s * .05, .004, -.022, .5], [0, 0, .014, 0]); dreieck([s * .05, .004, -.022, .5], [s * .046, .004, .010, .5], [0, 0, .014, 0]); dreieck([s * .05, .004, -.022, .5], [s * .108, 0, .008, 1], [s * .046, .004, .010, .5]); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('t', new THREE.Float32BufferAttribute(T, 1));
    ort = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); art = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); ort.setUsage(THREE.DynamicDrawUsage); art.setUsage(THREE.DynamicDrawUsage); g.setAttribute('ort', ort); g.setAttribute('art', art); g.instanceCount = 0;
    netz = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uZeit: WU.uZeit, uSonnenfarbe: WU.uSonnenfarbe, uHimmel: WU.uHimmel, uLicht: WU.uLicht },
      vertexShader: 'attribute float t; attribute vec4 ort; attribute vec4 art; uniform float uZeit; varying float vH; varying float vT; void main(){ float takt=uZeit*art.y+art.z*6.283; float schlag=sin(takt)*(.55+.45*sin(uZeit*.7+art.z*20.)); vec3 p=position*art.w; float s=sign(p.x); p.y+=t*t*schlag*.062*art.w+t*(1.-t)*schlag*.05*art.w; p.x*=1.-.18*abs(schlag)*t; float c=cos(ort.w),n=sin(ort.w); p=vec3(p.x*c+p.z*n,p.y,-p.x*n+p.z*c); vH=art.x; vT=t; gl_Position=projectionMatrix*viewMatrix*vec4(ort.xyz+p,1.); }',
      fragmentShader: 'uniform vec3 uSonnenfarbe,uHimmel; uniform float uLicht; varying float vH; varying float vT; void main(){ vec3 f=mix(vec3(vH),vec3(vH*.45),smoothstep(.8,1.,vT)); gl_FragColor=vec4(f*(uSonnenfarbe*uLicht*.75+uHimmel*.45),1.); }' }));
    netz.frustumCulled = false; szene.add(netz);
  },
  ebene(e) { ebene = e; schwaerme = []; },
  schritt({ dt, nacht, wetter, boden }) {
    const w = K.kamera.weite; let n = 0; if (ebene === 0 && nacht < .5 && w < 44) {
      const soll = wetter === 'regen' || wetter === 'schnee' ? 1 : w < 14 ? 2 : 3; if (schwaerme.length < soll && Math.random() < dt * .35) { const s = schwarm(boden.rechteck); if (s) schwaerme.push(s); }
      const [x0, z0, x1, z1] = boden.rechteck; schwaerme = schwaerme.filter((s) => { s.t += dt; if (s.t > s.ende) return false; return s.x > x0 - 30 && s.x < x1 + 30 && s.z > z0 - 30 && s.z < z1 + 30; });
      for (const s of schwaerme) {
        const an = Math.min(1, s.t / 1.5, (s.ende - s.t) / 1.5); if (!s.kreis) { s.w += s.dw * dt; s.x += Math.cos(s.w) * s.v * dt; s.z += Math.sin(s.w) * s.v * dt; const f = feldBei(s.x, s.z, 0); if (f >= 0) s.boden = (s.boden ?? 0) + (Math.max(0, hoeheBei(s.x, s.z)) - (s.boden ?? 0)) * Math.min(1, dt * .8); }
        for (const v of s.V) { if (n >= MAX) break; let x, zz, h, r; if (s.kreis) { const a = v.a + s.t * .55 * v.t; x = s.x + Math.cos(a) * v.r; zz = s.z + Math.sin(a) * v.r; h = s.h + v.h + .12 * Math.sin(s.t * .8 + v.a); r = -(a + Math.PI / 2) - Math.PI / 2; } else { x = s.x + Math.cos(s.w) * v.l - Math.sin(s.w) * v.s; zz = s.z + Math.sin(s.w) * v.l + Math.cos(s.w) * v.s; h = s.h + v.h + (s.boden || 0); r = -s.w - Math.PI / 2; }
          const f = feldBei(x, zz, 0); if (f < 0 || !erkundet(f)) continue; ort.setXYZW(n, x, h, zz, r); art.setXYZW(n, s.hell, s.kreis ? 5 : 11, (v.a ?? v.s * 3) % 1, an * (s.kreis ? 1.25 : 1) * (.8 + w * .012)); n++; }
      }
    } else schwaerme = [];
    netz.geometry.instanceCount = n; netz.visible = n > 0; if (n) { ort.needsUpdate = art.needsUpdate = true; }
  },
};
void mitte;
