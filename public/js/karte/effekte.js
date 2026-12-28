// Rauch, Staub, Feuer, Geschosse, Einschläge, Strahlen und Wetter. Alle Teilchen liegen in einem einzigen Netz aus Rechtecken.
import { THREE } from './welt.js';
import { GU } from './gelaende.js';
import { WU } from './wasser.js';
import { hoeheBei } from './hoehe.js';
import { mitte, ebeneVon } from './welt.js';
import { Z } from '../kern/zustand.js';

const MAX = 4096, EU = { tRausch: GU.tRausch, uZeit: GU.uZeit, uSonnenfarbe: WU.uSonnenfarbe, uHimmel: WU.uHimmel, uLicht: WU.uLicht };
let netz, dA, dB, dC, n = 0, uhr = 0; const teile = [], geschosse = [], spaeter = [];
let koerper = {}, wetterNetz, WX;
/** Arten: 0 Rauch, 1 Glut (leuchtet), 2 Funke, 3 Ring am Boden, 4 Strahl, 5 Gischt, 6 Staubkorn */
export function init(szene) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  dA = new Float32Array(MAX * 4); dB = new Float32Array(MAX * 4); dC = new Float32Array(MAX * 4); for (const [k, d] of [['iA', dA], ['iB', dB], ['iC', dC]]) { const a = new THREE.InstancedBufferAttribute(d, 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = 0;
  netz = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: EU, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 iA,iB,iC; varying vec2 vU; varying vec4 vF; varying float vArt; varying float vZ; void main(){ vU=position.xy; vF=vec4(iB.rgb,iB.a); vArt=floor(iC.w); vZ=fract(iC.w)*10.; vec4 m; float s=iA.w;
      if(vArt>2.5&&vArt<3.5){ m=viewMatrix*vec4(iA.xyz+vec3(position.x*s,0.,position.y*s),1.); }
      else if(dot(iC.xyz,iC.xyz)>1e-6){ vec4 a=viewMatrix*vec4(iA.xyz,1.), b=viewMatrix*vec4(iA.xyz+iC.xyz,1.); vec3 d=b.xyz-a.xyz; vec2 r=normalize(d.xy+vec2(1e-5)); vec2 q=vec2(-r.y,r.x); m=mix(a,b,position.x*.5+.5); m.xy+=q*position.y*s; }
      else { m=viewMatrix*vec4(iA.xyz,1.); float w=vZ*2.; vec2 p=vec2(position.x*cos(w)-position.y*sin(w),position.x*sin(w)+position.y*cos(w)); m.xy+=p*s; m.z+=s*.5; }
      gl_Position=projectionMatrix*m; }`,
    fragmentShader: `uniform sampler2D tRausch; uniform float uZeit,uLicht; uniform vec3 uSonnenfarbe,uHimmel; varying vec2 vU; varying vec4 vF; varying float vArt,vZ; void main(){ float r=length(vU); vec3 c=vF.rgb; float a=vF.a, zu=0.;
      if(vArt<.5){ vec4 t=texture2D(tRausch,vU*.22+vZ*3.7); float d=(1.-smoothstep(.25,1.,r+(t.r-.5)*.55)); a*=d*(.65+.5*t.g); c*=(uSonnenfarbe*(.55+.35*(vU.y*.6-vU.x*.5+t.b-.3))*uLicht+uHimmel*.38); }
      else if(vArt<1.5){ a*=exp(-r*r*4.5)*(1.-smoothstep(.8,1.,r)); zu=1.; c*=1.6; }
      else if(vArt<2.5){ a*=(1.-smoothstep(.2,1.,r)); zu=1.; c*=2.6; }
      else if(vArt<3.5){ a*=smoothstep(.62,.86,r)*(1.-smoothstep(.88,1.,r)); zu=.6; }
      else if(vArt<4.5){ float y=abs(vU.y); float e=smoothstep(1.,.86,abs(vU.x)); a*=e; c=mix(c*1.5,vec3(2.2),smoothstep(.35,.0,y)); a*=exp(-y*y*5.); zu=1.; }
      else if(vArt<5.5){ vec4 t=texture2D(tRausch,vU*.35+vZ*2.9); a*=(1.-smoothstep(.2,1.,r+(t.r-.5)*.8)); c*=(uSonnenfarbe*.7*uLicht+uHimmel*.4); }
      else { a*=(1.-smoothstep(.5,1.,r)); c*=(uSonnenfarbe*.6*uLicht+uHimmel*.4); }
      if(a<.004)discard; gl_FragColor=vec4(c*a,a*(1.-zu)); }` }));
  netz.frustumCulled = false; netz.renderOrder = 6; szene.add(netz);
  // feste Körper für Geschosse
  const mat = (f, o = {}) => new THREE.MeshStandardMaterial({ color: f, roughness: .7, metalness: .1, ...o }), zyl = (r, l, r2 = r) => new THREE.CylinderGeometry(r2, r, l, 8).rotateX(-Math.PI / 2);
  const zus = (...L) => { const p = [], no = [], ix = [], fa = []; let o = 0; for (const [g2, f] of L) { const c = new THREE.Color(f), P = g2.attributes.position; for (let k = 0; k < P.count; k++) { p.push(P.getX(k), P.getY(k), P.getZ(k)); no.push(g2.attributes.normal.getX(k), g2.attributes.normal.getY(k), g2.attributes.normal.getZ(k)); fa.push(c.r, c.g, c.b); } const I = g2.index; for (let k = 0; k < I.count; k++) ix.push(I.getX(k) + o); o += P.count; } const g3 = new THREE.BufferGeometry(); g3.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g3.setAttribute('normal', new THREE.Float32BufferAttribute(no, 3)); g3.setAttribute('color', new THREE.Float32BufferAttribute(fa, 3)); g3.setIndex(ix); return g3; };
  const F = {
    pfeil: zus([zyl(.0035, .17), '#a8804c'], [zyl(.009, .03, .0005).translate(0, 0, -.10), '#8a9098'], [new THREE.BoxGeometry(.022, .002, .035).translate(0, 0, .07), '#e8e0d0'], [new THREE.BoxGeometry(.002, .022, .035).translate(0, 0, .07), '#e8e0d0']),
    stein: zus([new THREE.SphereGeometry(.032, 7, 5), '#7a736a']), granate: zus([new THREE.SphereGeometry(.020, 8, 6), '#2a2a2e']), bombe: zus([zyl(.014, .06), '#3a3f38'], [zyl(.014, .025, .002).translate(0, 0, -.042), '#3a3f38'], [new THREE.BoxGeometry(.036, .003, .02).translate(0, 0, .035), '#3a3f38']),
    rakete: zus([zyl(.014, .14), '#e2e2dc'], [zyl(.014, .04, .001).translate(0, 0, -.09), '#c03828'], [new THREE.BoxGeometry(.055, .003, .03).translate(0, 0, .06), '#4a4a4e'], [new THREE.BoxGeometry(.003, .055, .03).translate(0, 0, .06), '#4a4a4e']),
  };
  for (const [k, g2] of Object.entries(F)) { const m = new THREE.InstancedMesh(g2, mat('#fff', { vertexColors: true }), 96); m.count = 0; m.frustumCulled = false; m.castShadow = true; szene.add(m); koerper[k] = m; }
  // Regen und Schnee: Teilchen in einem Kasten, der mit der Kamera wandert
  WX = { uZeit: GU.uZeit, uMitte: { value: new THREE.Vector3() }, uKasten: { value: 20 }, uSchnee: { value: 0 }, uStaerke: { value: 0 } }; const wg = new THREE.InstancedBufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); wg.setIndex([0, 1, 2, 0, 2, 3]); const z = new Float32Array(2600 * 3); for (let k = 0; k < z.length; k++) z[k] = Math.random(); wg.setAttribute('z', new THREE.InstancedBufferAttribute(z, 3)); wg.instanceCount = 2600;
  wetterNetz = new THREE.Mesh(wg, new THREE.ShaderMaterial({ uniforms: { ...WX, uHimmel: WU.uHimmel }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 z; uniform float uZeit,uKasten,uSchnee; uniform vec3 uMitte; varying vec2 vU; varying float vA; void main(){ float v=mix(1.6,.12,uSchnee)*(.8+.4*z.x); vec3 p=vec3(z.x,fract(z.y-uZeit*v/ .7),z.z); p.x+=uZeit*mix(.10,.03,uSchnee)*z.y+uSchnee*sin(uZeit*.9+z.x*40.)*.012; vec3 b=vec3(uKasten,uKasten*.45,uKasten); vec3 o=uMitte-b*.5; o.y=0.; vec3 w=o+fract(p-(o/b)*vec3(1.,0.,1.))*b; w.xz=o.xz+fract(vec2(p.x,p.z)-o.xz/b.xz)*b.xz; w.y=p.y*b.y; vec4 m=viewMatrix*vec4(w,1.); float s=uKasten*mix(.00045,.0014,uSchnee); m.x+=position.x*s; m.y+=mix(position.y*uKasten*.022,(position.y-.5)*2.*s,uSchnee); vU=vec2(position.x,mix(0.,position.y*2.-1.,uSchnee)); vA=.35+.65*z.y; gl_Position=projectionMatrix*m; }`,
    fragmentShader: 'uniform vec3 uHimmel; uniform float uStaerke,uSchnee; varying vec2 vU; varying float vA; void main(){ float r=length(vU); float a=(1.-smoothstep(.5,1.,r))*uStaerke*vA*mix(.30,.85,uSchnee); gl_FragColor=vec4(uHimmel*mix(.9,1.5,uSchnee)+.15,a); }' }));
  wetterNetz.frustumCulled = false; wetterNetz.visible = false; wetterNetz.renderOrder = 7; szene.add(wetterNetz);
}
const quad = (x, y, z, s, r, g, b, a, art, zuf = 0, dx = 0, dy = 0, dz = 0) => { if (n >= MAX || a <= .003) return; const o = n * 4; dA[o] = x; dA[o + 1] = y; dA[o + 2] = z; dA[o + 3] = s; dB[o] = r; dB[o + 1] = g; dB[o + 2] = b; dB[o + 3] = a; dC[o] = dx; dC[o + 1] = dy; dC[o + 2] = dz; dC[o + 3] = art + zuf * .0999; n++; };
export const zeichne = quad;
const F3 = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
/** Einzelnes Teilchen: Ort, Geschwindigkeit, Größe [Anfang, Ende], Dauer, Farbe, Art */
export function teilchen(x, y, z, vx, vy, vz, gr, dauer, farbe, art = 0, o = {}) { if (teile.length < 3200) teile.push({ x, y, z, vx, vy, vz, a: gr[0], b: gr[1], t0: uhr + (o.warten || 0), d: dauer, c: typeof farbe === 'string' ? F3(farbe) : farbe, art, zuf: Math.random(), g: o.g || 0, br: o.br ?? 1.5, al: o.al ?? 1, strich: o.strich || 0 }); }
const z = (a, b) => a + Math.random() * (b - a);
export const danach = (sek, f) => spaeter.push([uhr + sek, f]);

export function wolke(x, y, z0, m, gr, farbe, dauer = 1.2, o = {}) { for (let k = 0; k < m; k++) { const w = z(0, 6.28), v = z(.1, 1) * (o.v ?? .35); teilchen(x + Math.cos(w) * gr * .3, y + z(0, gr * .3), z0 + Math.sin(w) * gr * .3, Math.cos(w) * v, z(.05, .4) * (o.auf ?? 1), Math.sin(w) * v, [gr * z(.3, .55), gr * z(.9, 1.5)], dauer * z(.7, 1.25), farbe, 0, { al: o.al ?? .6, br: 2.5, warten: o.warten || 0 }); } }
export function funken(x, y, z0, m, farbe = '#ffca70', v = 1.1, o = {}) { for (let k = 0; k < m; k++) { const w = z(0, 6.28), s = z(.2, 1) * v; teilchen(x, y, z0, Math.cos(w) * s, z(.3, 1.3) * v, Math.sin(w) * s, [.011, .004], z(.25, .6), farbe, 2, { g: 3.2, br: .8, strich: .045, warten: o.warten || 0 }); } }
/** Wer zuhört (setzt umgebung.js): f(art, Lautstärke 0–1, Seite −1–1); x/z/weite = Bildmitte und Kameraweite */
export const gehoer = { f: null, x: 0, z: 0, weite: 30 };
export function laut(art, x, z0, s = 1) { const G = gehoer; if (!G.f) return; const dx = x - G.x, d = Math.hypot(dx, (z0 - G.z) * 1.2) / (G.weite * .62), v = s * Math.max(0, 1 - d * d) * Math.min(1, 15 / G.weite + .12); if (v > .03) G.f(art, Math.min(1, v), Math.max(-1, Math.min(1, dx / (G.weite * .6)))); }
/** Einschläge je Waffe */
export function einschlag(art, x, y, z0, nass = false) {
  if (nass) laut('welle', x, z0, .8); else if (art === 'nah') laut('schwert', x, z0); else if (art === 'stein') laut('kanone', x, z0, .5);
  if (nass && !['nah', 'laser', 'strahl'].includes(art)) { for (let k = 0; k < 14; k++) { const w = z(0, 6.28), v = z(.05, .35); teilchen(x, .02, z0, Math.cos(w) * v, z(.7, 1.5), Math.sin(w) * v, [.03, .10], z(.5, .9), '#eaf4f8', 5, { g: 2.6, al: .8 }); } teilchen(x, .02, z0, 0, 0, 0, [.05, .5], .9, '#dff0f6', 3, { al: .5 }); return; }
  switch (art) {
    case 'nah': funken(x, y + .16, z0, 9, '#ffd890', .8); wolke(x, y + .02, z0, 4, .10, '#b0a080', .7, { al: .35 }); break;
    case 'pfeil': wolke(x, y + .03, z0, 2, .05, '#b0a080', .5, { al: .35 }); break;
    case 'stein': wolke(x, y + .03, z0, 9, .15, '#a89a80', 1.1, { al: .6 }); for (let k = 0; k < 7; k++) teilchen(x, y + .04, z0, z(-.7, .7), z(.6, 1.5), z(-.7, .7), [.014, .012], z(.5, .9), '#6a6052', 6, { g: 3.4 }); break;
    case 'kugel': case 'pulver': case 'schuss': case 'salve': wolke(x, y + .05, z0, 2, .05, '#b8ac94', .5, { al: .4 }); funken(x, y + .08, z0, 2, '#ffe0a0', .6); break;
    case 'granate': case 'kanone': case 'raketen': explosion(x, y, z0, .5); break; case 'rakete': case 'bombe': case 'granate_': case 'torpedo': explosion(x, y, z0, .8); break;
    case 'laser': teilchen(x, y + .12, z0, 0, 0, 0, [.05, .35], .35, '#7fdcff', 1, { al: 1 }); funken(x, y + .1, z0, 8, '#9fe8ff', 1); wolke(x, y + .05, z0, 3, .08, '#8a96a0', .8, { al: .4 }); break;
    case 'plasma': teilchen(x, y + .1, z0, 0, 0, 0, [.12, .75], .55, '#ff9a40', 1); teilchen(x, y + .02, z0, 0, 0, 0, [.1, .9], .6, '#ffb060', 3, { al: .8 }); funken(x, y + .1, z0, 14, '#ffb870', 1.5); wolke(x, y + .05, z0, 6, .16, '#5a4a48', 1.4, { al: .5 }); break;
    case 'strahl': teilchen(x, y + .1, z0, 0, 0, 0, [.2, 1.1], .6, '#fff0c0', 1); teilchen(x, y + .02, z0, 0, 0, 0, [.1, 1.2], .7, '#ffeeb0', 3, { al: .9 }); funken(x, y + .1, z0, 18, '#fff4d0', 1.8); break;
    case 'schwerkraft': for (let k = 0; k < 26; k++) { const w = z(0, 6.28), r = z(.3, .8); teilchen(x + Math.cos(w) * r, y + z(0, .5), z0 + Math.sin(w) * r, -Math.cos(w) * r * 1.6, .1, -Math.sin(w) * r * 1.6, [.03, .008], .6, '#c0d8ff', 2, { br: 0 }); } teilchen(x, y + .15, z0, 0, 0, 0, [.5, .05], .6, '#8fa8ff', 1); teilchen(x, y + .02, z0, 0, 0, 0, [.1, 1.1], .6, '#c0d8ff', 3, { warten: .55 }); break;
    default: explosion(x, y, z0, .5);
  }
}
export function explosion(x, y, z0, s = 1) {
  laut('explosion', x, z0, .45 + .55 * s);
  teilchen(x, y + .12 * s, z0, 0, 0, 0, [.25 * s, .95 * s], .28, '#ffd890', 1, { al: 1 }); teilchen(x, y + .02, z0, 0, 0, 0, [.1 * s, 1.1 * s], .45, '#ffe0b0', 3, { al: .5 });
  for (let k = 0; k < 9; k++) { const w = z(0, 6.28), v = z(.15, .7) * s; teilchen(x, y + .06 * s, z0, Math.cos(w) * v, z(.3, 1) * s, Math.sin(w) * v, [.10 * s, .22 * s], z(.25, .5), ['#ff9a30', '#ff6a18', '#ffca60'][k % 3], 1, { br: 3 }); }
  wolke(x, y + .06, z0, 11, .28 * s, '#4a4440', 1.9, { al: .75, v: .45 * s, auf: 1.4, warten: .06 }); wolke(x, y, z0, 7, .24 * s, '#a08a68', 1.4, { al: .55, v: .8 * s, auf: .4 }); funken(x, y + .1, z0, 12, '#ffc060', 1.7 * s); for (let k = 0; k < 9; k++) teilchen(x, y + .05, z0, z(-1, 1) * s, z(.9, 2.1) * s, z(-1, 1) * s, [.016, .012], z(.6, 1.1), '#3a322a', 6, { g: 3.6 });
}
export let wackeln = 0; let sortiertBis = 0;
export function atompilz(x, y, z0) {
  gehoer.f?.('atom', 1, 0);
  wackeln = 1; sortiertBis = uhr + 12; teilchen(x, y + .5, z0, 0, 0, 0, [4, 17], .9, '#fff6e0', 1); teilchen(x, y + .5, z0, 0, 0, 0, [1.4, 6], 2.4, '#ffb050', 1); teilchen(x, y + .45, z0, 0, 0, 0, [.4, 6.5], 1.7, '#ffe8c0', 3, { al: .8 }); teilchen(x, y + .55, z0, 0, 0, 0, [.4, 10], 3, '#ffffff', 3, { al: .35, warten: .15 });
  // Stiel: heiße Luft reißt Staub nach oben, unten breiter Fuß
  for (let k = 0; k < 150; k++) { const q = k / 150, w = z(0, 6.28), r = .16 + .10 * (1 - q); teilchen(x + Math.cos(w) * r, y + q * .5, z0 + Math.sin(w) * r, Math.cos(w) * .05, 1.35 * (.2 + .8 * q), Math.sin(w) * .05, [.20, .52], 6.4 + z(0, 2.4), Math.sin(w) > .2 ? '#6d4c3a' : Math.cos(w) > 0 ? '#c0a184' : '#94755c', 0, { br: .27, al: .85, warten: z(0, 1.1) }); }
  for (let k = 0; k < 70; k++) { const w = z(0, 6.28), v = z(.5, 1.15); teilchen(x + Math.cos(w) * .4, y + .1, z0 + Math.sin(w) * .4, Math.cos(w) * v, z(.05, .22), Math.sin(w) * v, [.3, .8], 6 + z(0, 2), k % 2 ? '#a88f70' : '#c4ad8c', 0, { br: .8, al: .7, warten: .2 + z(0, .5) }); }
  // Hut: rollt außen herum nach unten; oben hell, unten dunkel und noch glühend
  for (let k = 0; k < 230; k++) { const w = z(0, 6.28), e = Math.asin(z(-.55, 1)), c = Math.cos(e), h = Math.sin(e), v = z(.75, 1.05); teilchen(x + Math.cos(w) * c * .34, y + 2.35 + h * .22, z0 + Math.sin(w) * c * .34, Math.cos(w) * c * 1.15 * v, (h * .62 + .42) * v, Math.sin(w) * c * 1.15 * v, [.34, 1.05], 6.6 + z(0, 2.6), h > .62 ? '#ead6b8' : h > .25 ? '#c79d78' : h > -.1 ? '#8d5f48' : '#4c2d26', 0, { br: .52, al: .9, warten: .75 + z(0, .7) }); }
  for (let k = 0; k < 44; k++) { const w = z(0, 6.28), v = z(.5, 1); teilchen(x + Math.cos(w) * .3, y + 2.2, z0 + Math.sin(w) * .3, Math.cos(w) * v, .36, Math.sin(w) * v, [.45, 1.0], 3.4, k % 3 ? '#ff7a28' : '#ffc060', 1, { br: .55, al: .42, warten: .7 + z(0, .6) }); }
  for (let k = 0; k < 90; k++) { const w = z(0, 6.28), v = z(1.6, 3.4); teilchen(x, y + .10, z0, Math.cos(w) * v, z(.05, .3), Math.sin(w) * v, [.2, .6], 3.4, '#b09a7a', 0, { br: 1.1, al: .6, warten: z(.05, .35) }); }
}
/** Geschoss fliegen lassen. o: { bogen, dauer, dann() } */
const FLUG = { pfeil: [2.6, .34], stein: [1.7, .7], kugel: [9, 0], pulver: [9, 0], schuss: [10, 0], salve: [10, 0], granate: [2.2, .5], granate_: [3.0, .85], kanone: [6, .06], rakete: [2.6, .28], raketen: [2.4, .75], bombe: [1.4, 0], torpedo: [1.6, 0], flak: [7, .1] };
export function geschoss(art, a, b, warten = 0, dann = null) {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), [v, h] = FLUG[art] || [5, .1]; const t0 = uhr + warten;
  if (['laser', 'strahl', 'plasma', 'schwerkraft'].includes(art)) { const dauer = art === 'plasma' ? Math.max(.25, d / 3.4) : .34; geschosse.push({ art, a, b, t0, d: dauer, dann, h: 0 }); return dauer + warten; }
  const dauer = Math.max(.10, d / v); geschosse.push({ art, a, b, t0, d: dauer, dann, h: h * Math.min(1.6, .45 + d * .28) }); return dauer + warten;
}
const MUND = { pfeil: 'bogen', stein: 'bogen', kugel: 'bogen', pulver: 'schuss', schuss: 'schuss', salve: 'schuss', flak: 'schuss', kanone: 'kanone', granate_: 'kanone', granate: 'kanone', rakete: 'rakete', raketen: 'rakete', torpedo: 'welle', laser: 'laser', strahl: 'laser', plasma: 'laser', schwerkraft: 'laser' };
export function muendung(art, x, y, z0, dx, dz) {
  if (MUND[art]) laut(MUND[art], x, z0, .8);
  if (['pulver', 'kanone', 'granate_'].includes(art)) { const s = art === 'pulver' ? .5 : 1.2; teilchen(x, y, z0, dx * .3, 0, dz * .3, [.05 * s, .14 * s], .12, '#ffd890', 1); for (let k = 0; k < (art === 'pulver' ? 4 : 9); k++) teilchen(x, y, z0, dx * z(.3, 1.1) + z(-.12, .12), z(.02, .22), dz * z(.3, 1.1) + z(-.12, .12), [.05 * s, .19 * s], z(.9, 1.8), '#d8d4cc', 0, { br: 2.6, al: .65 }); }
  else if (['schuss', 'salve', 'flak'].includes(art)) { teilchen(x, y, z0, 0, 0, 0, [.05, .02], .07, '#ffe0a0', 1); } else if (['rakete', 'raketen'].includes(art)) { wolke(x - dx * .1, y, z0 - dz * .1, 6, .12, '#d8d4cc', 1.3, { al: .6 }); } else if (['laser', 'plasma', 'strahl'].includes(art)) teilchen(x, y, z0, 0, 0, 0, [.09, .02], .18, art === 'laser' ? '#8fe4ff' : '#ffc070', 1);
}

const m4 = new THREE.Matrix4(), pv = new THREE.Vector3(), qv = new THREE.Quaternion(), sv = new THREE.Vector3(1, 1, 1), zv = new THREE.Vector3(), minusZ = new THREE.Vector3(0, 0, -1);
/** Dauerhafter Rauch aus Schornsteinen und Feuerstellen; braucht keinen Speicher, nur die Zeit */
function schlote(quellen, weite, wind) { const t = uhr, dichte = weite < 26 ? 6 : weite < 40 ? 4 : 2; let m = 0; for (const R of quellen) for (let q = 0; q < R.length; q += 4) { const x = R[q], y = R[q + 1], z0 = R[q + 2], s = R[q + 3], ph = (x * 7.3 + z0 * 3.1) % 1; if (s < 1 && ph > .42) continue; if (++m > 220) return; for (let k = 0; k < dichte; k++) { const p = ((t * .16 + ph + k / dichte) % 1 + 1) % 1, a = Math.min(1, p * 6) * (1 - p) * (s < 1 ? .26 : .42), f = s > 1 ? .42 : .75; quad(x + wind * p * p * .7 + Math.sin(p * 5 + ph * 9) * .03, y + p * (.42 + .2 * s), z0 - p * .10, (.03 + p * .15) * (.7 + .4 * s), f, f * .98, f * .95, a, 0, (ph + k * .37) % 1); } } }
/** Nachts liegt über den Städten warmes Licht (ab dem KI-Zeitalter kühler) */
function stadtlichter(nacht, e, R, sichtbar) {
  for (const st of Object.values(Z.ansicht?.staedte || {})) { if (ebeneVon(st.feld) !== e || !sichtbar?.has(st.feld)) continue; const [x, z0] = mitte(st.feld); if (x < R[0] - 2 || x > R[2] + 2 || z0 < R[1] - 2 || z0 > R[3] + 2) continue;
    const za = st.zeitalter ?? Z.ansicht.voelker?.[st.volk]?.zeitalter ?? 0, F = za < 7 ? [1, .50, .18] : [.55, .72, 1], y = Math.max(0, hoeheBei(x, z0)), fl = za < 4 ? .92 + .08 * Math.sin(uhr * 7.3 + x * 5) * Math.sin(uhr * 4.1 + z0) : 1, st_ = Math.min(1, .55 + .03 * (st.einwohner || st.groesse || 8));
    quad(x, y + .30, z0, 1.05, ...F, .31 * nacht * fl * st_, 1); quad(x, y + .45, z0, 2.3, ...F, .13 * nacht * fl * st_, 1); }
}
export function schritt({ t, dt, e, kam, boden, wetter, nacht, sichtbar }, quellen, weite) {
  if (!netz) return; uhr = t / 1000; n = 0; if (nacht > .05 && e === 0) stadtlichter(nacht, e, boden.rechteck, sichtbar); wackeln = Math.max(0, wackeln - dt * .5);
  for (let k = spaeter.length - 1; k >= 0; k--) if (spaeter[k][0] <= uhr) { const f = spaeter[k][1]; spaeter.splice(k, 1); f(); }
  if (weite < 58 && quellen) schlote(quellen, weite, wetter === 'regen' ? .9 : .5);
  const zahl = {}; for (const k in koerper) zahl[k] = 0;
  for (let k = geschosse.length - 1; k >= 0; k--) {
    const g = geschosse[k], p = (uhr - g.t0) / g.d; if (p < 0) continue; const [ax, ay, az] = g.a, [bx, by, bz] = g.b; if (p >= 1) { geschosse.splice(k, 1); g.dann?.(); continue; }
    if (g.art === 'laser' || g.art === 'strahl' || g.art === 'schwerkraft') { const c = g.art === 'laser' ? [.25, .8, 1] : g.art === 'strahl' ? [1, .85, .45] : [.5, .6, 1], a = Math.sin(Math.min(1, p * 1.6) * Math.PI * .5) * (1 - p * p); quad(ax, ay, az, g.art === 'strahl' ? .035 : .02, ...c, a, 4, 0, bx - ax, by - ay, bz - az); quad(bx, by, bz, .16, ...c, a, 1); quad(ax, ay, az, .10, ...c, a * .8, 1); continue; }
    const at = (q) => [ax + (bx - ax) * q, ay + (by - ay) * q + Math.sin(q * Math.PI) * g.h, az + (bz - az) * q]; const P = at(p), N2 = at(Math.min(1, p + .02)); zv.set(N2[0] - P[0], N2[1] - P[1], N2[2] - P[2]).normalize();
    if (g.art === 'plasma') { quad(P[0], P[1], P[2], .11, 1, .55, .2, 1, 1); quad(P[0], P[1], P[2], .045, 1, .9, .7, 1, 2); if (Math.random() < .7) teilchen(P[0], P[1], P[2], 0, 0, 0, [.07, .02], .3, '#ff8a30', 1); continue; }
    if (['kugel', 'pulver', 'schuss', 'salve', 'flak'].includes(g.art)) { quad(P[0], P[1], P[2], .008, 1, .85, .5, .9, 4, 0, -zv.x * .22, -zv.y * .22, -zv.z * .22); continue; }
    const kn = g.art === 'kanone' || g.art === 'granate_' ? 'granate' : g.art === 'raketen' || g.art === 'rakete' ? 'rakete' : g.art === 'torpedo' ? null : g.art;
    if (g.art === 'torpedo') { if (Math.random() < .8) teilchen(P[0], .015, P[2], z(-.05, .05), .02, z(-.05, .05), [.03, .09], 1.1, '#e8f4f8', 5, { al: .6 }); continue; }
    if (kn === 'rakete') { teilchen(P[0], P[1], P[2], z(-.03, .03), .02, z(-.03, .03), [.03, .11], z(.7, 1.2), '#d8d6d0', 0, { al: .5 }); quad(P[0] - zv.x * .10, P[1] - zv.y * .10, P[2] - zv.z * .10, .07, 1, .6, .2, .9, 1); }
    const M = koerper[kn]; if (M && zahl[kn] < 96) { qv.setFromUnitVectors(minusZ, zv); m4.compose(pv.set(...P), qv, sv); M.setMatrixAt(zahl[kn]++, m4); }
  }
  for (const k in koerper) { const M = koerper[k]; M.count = zahl[k]; M.visible = zahl[k] > 0; if (zahl[k]) M.instanceMatrix.needsUpdate = true; }
  if (kam && uhr < sortiertBis) { const m = kam.matrixWorldInverse.elements, tief = (p) => -(m[2] * p.x + m[6] * p.y + m[10] * p.z); for (const p of teile) p.vt = tief(p); teile.sort((a, b) => a.vt - b.vt); } // große Wolken: Hinteres zuerst zeichnen
  for (let k = teile.length - 1; k >= 0; k--) {
    const p = teile[k], q = (uhr - p.t0) / p.d; if (q < 0) continue; if (q >= 1) { teile[k] = teile[teile.length - 1]; teile.pop(); continue; }
    const b = Math.exp(-p.br * dt); p.vx *= b; p.vz *= b; p.vy = p.vy * (p.g ? 1 : b) - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.g && p.y < 0.01 && p.vy < 0) { p.y = .01; p.vy *= -.3; }
    const s = p.a + (p.b - p.a) * (1 - (1 - q) * (1 - q)), al = p.al * (p.art === 0 || p.art === 5 ? Math.min(1, q * 7) * (1 - q) * (1 - q * .4) : 1 - q * q); if (p.strich) quad(p.x, p.y, p.z, s * .5, ...p.c, al, 4, 0, -p.vx * p.strich, -p.vy * p.strich, -p.vz * p.strich); else quad(p.x, p.y, p.z, s, ...p.c, al, p.art, p.zuf);
  }
  const g = netz.geometry; g.instanceCount = n; netz.visible = n > 0; for (const k of ['iA', 'iB', 'iC']) { const a = g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = n > 0; }
  const an = wetter === 'regen' || wetter === 'schnee'; WX.uStaerke.value += ((an ? 1 : 0) - WX.uStaerke.value) * Math.min(1, dt * .8); wetterNetz.visible = WX.uStaerke.value > .02; if (an) WX.uSchnee.value = wetter === 'schnee' ? 1 : 0; WX.uKasten.value = Math.max(12, weite * 1.1); const E = boden.ecken; WX.uMitte.value.set((E[0].x + E[1].x + E[2].x + E[3].x) / 4, 0, (E[2].z * .7 + E[0].z * .3)); void kam;
}
export const jetztU = () => uhr;
void hoeheBei;
