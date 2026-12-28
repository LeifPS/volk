// Sonne, Himmelslicht und Schatten; ein Spieltag dauert 2 Stunden (Serverzeit), die Nacht bleibt gut lesbar.
import { THREE } from './welt.js';
import { WU } from './wasser.js';

const F = (h) => new THREE.Color(h);
// Tagesphasen: Zeit, Sonnenfarbe, Stärke, Himmel, Boden, Umgebungsstärke, Höhe der Sonne, Belichtung
const PHASEN = [
  [0, '#ffd2a0', 2.5, '#a9c4e8', '#a08868', 1.15, .62], [.07, '#fff0d6', 3.7, '#b4d0f4', '#9c8c70', 1.02, .72], [.3, '#fff5e2', 4.1, '#b6d5f9', '#9c8e72', 1.04, .82], [.56, '#ffeac8', 3.7, '#b2cbf2', '#9c866a', 1.0, .72],
  [.66, '#ffa868', 2.6, '#a8a4d2', '#8f6f66', 1.05, .5], [.73, '#8fa8ff', 1.15, '#5a70b8', '#3a4468', 1.15, .7], [.9, '#8fa8ff', 1.15, '#566cb4', '#38426a', 1.15, .7], [.96, '#ffb890', 1.7, '#8b98cc', '#75645f', 1.05, .5], [1, '#ffd2a0', 2.5, '#a9c4e8', '#a08868', 1.15, .62],
];
export class Licht {
  constructor(szene, gl) {
    this.sonne = new THREE.DirectionalLight('#fff', 3); this.himmel = new THREE.HemisphereLight('#bcd8f7', '#a89a7c', 1.3); this.szene = szene;
    const s = this.sonne; s.castShadow = true; s.shadow.mapSize.set(4096, 4096); s.shadow.bias = -.0006; s.shadow.normalBias = .018; s.shadow.radius = 2.2; szene.add(s, s.target, this.himmel);
    // einfache Himmelsumgebung für Spiegelungen auf Metall und Glas
    const u = new THREE.Scene(); u.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 v; void main(){ float h=normalize(v).y; vec3 c=mix(vec3(.62,.66,.68),vec3(.22,.38,.66),smoothstep(0.,.7,h)); c=mix(c,vec3(.24,.21,.16),smoothstep(.02,-.12,h)); float s=max(0.,dot(normalize(v),normalize(vec3(-.5,.75,.45)))); c+=vec3(1.,.9,.7)*pow(s,60.)*6.; gl_FragColor=vec4(c,1.); }' })));
    const p = new THREE.PMREMGenerator(gl); szene.environment = p.fromScene(u, .02).texture; szene.environmentIntensity = .38; p.dispose();
    this.nacht = 0; this.richtung = new THREE.Vector3(-.5, .75, .4);
  }
  /** t 0..1 Tageszeit; raum: im All steht die Sonne fest und hart */
  setzen(t, { raum = false, wetter = 'klar' } = {}) {
    if (raum) { this.sonne.color.set('#fff6ea'); this.sonne.intensity = 3.9; this.himmel.color.set('#5a6c9a'); this.himmel.groundColor.set('#2a2c3a'); this.himmel.intensity = .8; this.szene.environmentIntensity = .22; this.nacht = 0; this.richtung.set(-.62, .62, .34).normalize(); }
    else {
      let i = 0; while (i < PHASEN.length - 2 && PHASEN[i + 1][0] <= t) i++;
      const a = PHASEN[i], b = PHASEN[i + 1], f = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))), w = wetter === 'klar' ? 1 : wetter === 'nebel' ? .72 : .66;
      this.sonne.color.copy(F(a[1])).lerp(F(b[1]), f); this.sonne.intensity = (a[2] + (b[2] - a[2]) * f) * w; this.himmel.color.copy(F(a[3])).lerp(F(b[3]), f); this.himmel.groundColor.copy(F(a[4])).lerp(F(b[4]), f); this.himmel.intensity = (a[5] + (b[5] - a[5]) * f) * (1 + (1 - w) * .5);
      const h = a[6] + (b[6] - a[6]) * f, tag = t < .7 ? t / .7 : (t - .7) / .3; const seite = (tag - .5) * 1.1;
      this.richtung.set(-.42 - seite * .75, .5 + .5 * h, .46).normalize();
      this.nacht = t > .62 && t < .73 ? (t - .62) / .11 : t >= .73 && t < .9 ? 1 : t >= .9 && t < .97 ? (.97 - t) / .07 : 0; this.szene.environmentIntensity = .38 * (1 - .55 * this.nacht);
    }
    WU.uSonne.value.copy(this.richtung); WU.uSonnenfarbe.value.copy(this.sonne.color); WU.uLicht.value = this.sonne.intensity * .36; WU.uHimmel.value.copy(this.himmel.color).multiplyScalar(this.himmel.intensity * .62);
  }
  /** Schattenkamera eng um den sichtbaren Ausschnitt legen. pkt: Eckpunkte des sichtbaren Bodens */
  schattenFolgen(pkt, hoch = 1.6) {
    const d = this.richtung, s = this.sonne, k = s.shadow.camera; let mx = 0, mz = 0; for (const p of pkt) { mx += p.x / pkt.length; mz += p.z / pkt.length; }
    s.target.position.set(mx, 0, mz); s.position.set(mx + d.x * 90, d.y * 90, mz + d.z * 90); s.updateMatrixWorld(); s.target.updateMatrixWorld();
    k.position.copy(s.position); k.lookAt(s.target.position); k.updateMatrixWorld(); const inv = k.matrixWorld.clone().invert(), v = new THREE.Vector3(); let a = 1e9, b = -1e9, c = 1e9, e = -1e9;
    for (const p of pkt) for (const y of [0, hoch]) { v.set(p.x, y, p.z).applyMatrix4(inv); a = Math.min(a, v.x); b = Math.max(b, v.x); c = Math.min(c, v.y); e = Math.max(e, v.y); }
    const q = Math.pow(2, Math.ceil(Math.log2(Math.max(b - a, e - c) * 4)) / 1) / 4, n = s.shadow.mapSize.x, tx = q / n; const x = Math.round((a + b) / 2 / tx) * tx, y = Math.round((c + e) / 2 / tx) * tx; void n;
    k.left = x - q / 2; k.right = x + q / 2; k.bottom = y - q / 2; k.top = y + q / 2; k.near = 20; k.far = 160; k.updateProjectionMatrix();
    s.shadow.normalBias = Math.min(.05, .006 + tx * 1.6);
  }
}
