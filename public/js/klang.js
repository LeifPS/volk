// Klangerzeugung: Alle Instrumente werden beim ersten Gebrauch berechnet (keine Audiodateien).
// Streicher, Bläser, Chor und Bässe entstehen als nahtlose Schleifen aus breiten Obertonbändern (klingt nach einem ganzen Ensemble),
// Harfe, Laute, Pizzicato und Kontrabass aus schwingenden Saiten, Klavier, Celesta und Schlagwerk aus abklingenden Teiltönen. Dazu ein Konzertsaal.
const SR = 32000, N = 65536, mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
function rng(s) { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Schnelle Fourier-Transformation (rückwärts, an Ort und Stelle) */
function ifft(re, im) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let l = 2; l <= n; l <<= 1) { const w = 2 * Math.PI / l, wr = Math.cos(w), wi = Math.sin(w), h = l >> 1; for (let i = 0; i < n; i += l) { let cr = 1, ci = 0; for (let k = 0; k < h; k++) { const a = i + k, b = a + h, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
}
const formant = (f, L) => { let s = .04; for (const [m, b, a] of L) s += a * Math.exp(-Math.pow((f - m) / b, 2)); return s; };
// Schleifen-Instrumente: o(n, f) = Stärke des n-ten Teiltons, br = Breite in Cent, luft = Anblasgeräusch, a/r = An- und Ausklang, vib = Vibrato in Cent
const BAND = {
  floete: { o: (n) => [0, 1, .40, .15, .07, .03, .015][n] || 0, br: 6, luft: .020, a: .075, r: .22, vib: 7 },
  puls: { o: (n) => [0, 1, .82, .55, .33, .19, .11, .06, .035, .02, .01][n] || 0, br: 9, luft: .003, a: .07, r: .22, vib: 3 }, // Horn
  schalmei: { o: (n, f) => 1.3 / Math.pow(n, .75) * formant(f, [[1050, 480, 1], [2700, 700, .45], [480, 300, .5]]), br: 8, luft: .004, a: .045, r: .16, vib: 6 }, // Oboe
  rund: { o: (n) => (n % 2 ? 1 : .07) / Math.pow(n, n % 2 ? 1.05 : .6) * (n < 14 ? 1 : 0), br: 7, luft: .006, a: .05, r: .18, vib: 3 }, // Klarinette
  sinus: { o: (n, f) => [0, 1, .30, .10, .05, .03][n] * formant(f, [[420, 330, 1], [900, 420, .35]]) || 0, br: 16, luft: .006, a: .16, r: .7, vib: 5 }, // summender Chor
  pad: { o: (n, f) => 1 / Math.pow(n, .9) * formant(f, [[620, 260, 1], [1080, 300, .55], [2600, 500, .12]]), br: 34, luft: .004, a: .85, r: 1.5 }, // Chor
  streicher: { o: (n, f) => 1 / Math.pow(n, 1.05) * formant(f, [[300, 260, .8], [1000, 700, .6], [2500, 1300, .35]]), br: 30, luft: .003, a: .55, r: 1.1 },
  bordun: { o: (n, f) => 1 / Math.pow(n, .95) * formant(f, [[180, 190, 1], [520, 330, .55], [1300, 700, .18]]), br: 22, luft: .004, a: .5, r: 1.1 }, // Celli und Bässe
  subbass: { o: (n) => [0, 1, .5, .24, .12, .07, .04][n] || 0, br: 14, luft: .002, a: .16, r: .6 },
};
// Saiten: d = Dämpfung je Umlauf, hell = Anschlaghelligkeit, ort = Zupfstelle, s = Länge in Sekunden
const SAITE = {
  lyra: { d: .9972, hell: .30, ort: .34, s: 3.4, r: .35 }, laute: { d: .9945, hell: .52, ort: .16, s: 2.4, r: .16 }, arp: { d: .965, hell: .40, ort: .24, s: .8, r: .12 }, bass: { d: .991, hell: .16, ort: .22, s: 2.2, r: .14 },
};
// Teiltöne: [Verhältnis, Stärke, Abklingzeit]
const TEIL = {
  glocke: { t: [[1, 1, 1.5], [2.003, .16, .9], [4.02, .30, .55], [6.2, .05, .25], [9.4, .09, .14]], s: 2.6, r: .5 }, // Celesta
  epiano: { t: Array.from({ length: 12 }, (_, i) => { const n = i + 1; return [n * Math.sqrt(1 + .00045 * n * n), 1 / Math.pow(n, 1.25) * (n % 7 ? 1 : .3), 2.4 / Math.pow(n, .75)]; }), s: 3.2, r: .22, doppelt: 1.0004, klopf: .06 }, // Klavier
};
export const HAT = (n) => !!(BAND[n] || SAITE[n] || TEIL[n]);
const bank = new Map();
/** Klang eines Instruments in der Nähe der Tonhöhe m: { puffer, f, schleife } */
function klang(name, m) {
  const b = Math.round(m / 6) * 6, k = name + b; let x = bank.get(k); if (x) return x; const r = rng(b * 77 + name.length * 991 + name.charCodeAt(0)); let L, R = null, f = mtof(b), schleife = false;
  if (BAND[name]) {
    const I = BAND[name], kan = []; schleife = true;
    for (let c = 0; c < 2; c++) { const re = new Float64Array(N), im = new Float64Array(N); for (let n = 1; n < 60; n++) { const fn = f * n; if (fn > SR * .46) break; const a = I.o(n, fn); if (!(a > .0005)) continue; const bw = Math.max(.35, (Math.pow(2, I.br / 1200) - 1) * fn * (n === 1 ? .8 : 1)), mb = fn / SR * N, sb = bw / SR * N, w = Math.ceil(sb * 4) + 1; let sum = 0; const V = []; for (let q = -w; q <= w; q++) { const i = Math.round(mb) + q; if (i < 1 || i >= N / 2) continue; const v = Math.exp(-Math.pow((i - mb) / sb, 2)); V.push([i, v]); sum += v * v; } sum = Math.sqrt(sum); for (const [i, v] of V) { const p = r() * 6.2832; re[i] += a * v / sum * Math.cos(p); im[i] += a * v / sum * Math.sin(p); } }
      if (I.luft) for (let i = Math.round(f * .8 / SR * N); i < N * .30; i++) { const fr = i / N * SR, v = I.luft * .06 * Math.exp(-Math.pow((fr - f * 2.2) / (f * 1.8 + 900), 2)) * (r() + r()), p = r() * 6.2832; re[i] += v * Math.cos(p); im[i] += v * Math.sin(p); }
      ifft(re, im); let e = 0; for (let i = 0; i < N; i++) e += re[i] * re[i]; const g = .21 / Math.sqrt(e / N), o = new Float32Array(N); for (let i = 0; i < N; i++) o[i] = re[i] * g; kan.push(o); if (I.br < 12) { kan.push(o); break; } }
    [L, R] = kan;
  } else if (SAITE[name]) {
    const I = SAITE[name], mix = Math.min(.5, .5 * Math.pow(210 / f, 1.5)), P = Math.max(8, Math.round(SR / f + mix)), n = Math.round(I.s * SR), buf = new Float32Array(P), o = new Float32Array(n); f = SR / (P - mix); let lp = 0, m0 = 0; for (let i = 0; i < P; i++) { const w = r() * 2 - 1; lp += (w - lp) * I.hell; buf[i] = lp + .9 * (i < P * I.ort ? i / (P * I.ort) : (P - i) / (P * (1 - I.ort))) - .45; m0 += buf[i]; } for (let i = 0; i < P; i++) buf[i] -= m0 / P;
    const ort = Math.max(1, Math.round(P * I.ort)), d = Math.pow(I.d, Math.max(.12, Math.min(2.2, Math.pow(240 / f, 1.25)))); let j = 0; for (let i = 0; i < n; i++) { const a = buf[j], q = buf[(j + 1) % P]; o[i] = a - .5 * buf[(j + P - ort) % P]; buf[j] = d * (a * (1 - mix) + q * mix); j = (j + 1) % P; } // Korpus: sanfte Resonanz
    let y1 = 0, y2 = 0; const w = 2 * Math.PI * (name === 'bass' ? 110 : 230) / SR, rr = .985, a1 = 2 * rr * Math.cos(w); let pk = 0; for (let i = 0; i < n; i++) { const y = o[i] + a1 * y1 - rr * rr * y2; y2 = y1; y1 = y; o[i] = o[i] + y * .035; pk = Math.max(pk, Math.abs(o[i])); } let e2 = 0; for (let i = 400; i < 5200; i++) e2 += o[i] * o[i]; const g = Math.min(1.6 / pk, .32 / Math.sqrt(e2 / 4800)); for (let i = 0; i < n; i++) o[i] *= g * Math.min(1, i / 24) * Math.min(1, (n - i) / 1600); L = o;
  } else { const I = TEIL[name], n = Math.round(I.s * SR), o = new Float32Array(n); for (const [v, a, t] of I.t) for (const dt of I.doppelt ? [1, I.doppelt] : [1]) { const st = dt === 1 ? 1 : .45; const w = 2 * Math.PI * f * v * dt / SR; if (w > Math.PI * .92) continue; const p = r() * 6.28, ab = Math.exp(-1 / (t * Math.pow(440 / Math.max(110, f), .35) * SR)); let e = a * st; for (let i = 0; i < n; i++) { o[i] += e * Math.sin(w * i + p); e *= ab; } } if (I.klopf) for (let i = 0; i < 900; i++) o[i] += I.klopf * (r() * 2 - 1) * Math.exp(-i / 160); let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(o[i])); for (let i = 0; i < n; i++) o[i] *= .82 / pk * Math.min(1, i / 40) * Math.min(1, (n - i) / 1600); L = o; }
  const puffer = new AudioBuffer({ length: L.length, numberOfChannels: R ? 2 : 1, sampleRate: SR }); puffer.copyToChannel(L, 0); if (R) puffer.copyToChannel(R, 1); x = { puffer, f, schleife }; bank.set(k, x); return x;
}
/** Einen Ton spielen: t Startzeit, d Dauer, f Frequenz, v Lautstärke */
export function spielen(ctx, ziel, name, t, d, f, v) {
  const m = 69 + 12 * Math.log2(f / 440), K = klang(name, m), I = BAND[name] || SAITE[name] || TEIL[name], q = ctx.createBufferSource(), g = ctx.createGain(); q.buffer = K.puffer; q.playbackRate.setValueAtTime(f / K.f, t); let ende;
  if (K.schleife) {
    const a = Math.min(I.a, d * .5 + .02); q.loop = true; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setTargetAtTime(v * .86, t + a, .6); const aus = t + Math.max(a, d); g.gain.setTargetAtTime(0, aus, I.r / 3); ende = aus + I.r * 2.2;
    if (I.vib && d > .45 && ctx.createOscillator) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 4.9 + (m % 5) * .12; lg.gain.setValueAtTime(0, t + .18); lg.gain.linearRampToValueAtTime(I.vib, t + Math.min(.9, d * .7)); l.connect(lg); lg.connect(q.detune); l.start(t); l.stop(ende); }
    q.connect(g); g.connect(ziel); q.start(t, ((t * 3.7) % 1.9)); q.stop(ende); return;
  }
  g.gain.setValueAtTime(v, t); const lang = K.puffer.duration * K.f / f, aus = t + Math.max(.03, name === 'lyra' || name === 'glocke' ? d + .5 : d); g.gain.setTargetAtTime(0, aus, I.r / 2); ende = Math.min(t + lang, aus + I.r * 3); q.connect(g); g.connect(ziel); q.start(t); q.stop(ende);
}

// ---------- Schlagwerk und Geräusche ----------
const S = { // s Länge, modi [Hz, Stärke, Abklingzeit], rausch [Stärke, Abklingzeit, tief Hz, hoch Hz, Anstieg], fall: Tonhöhe sinkt am Anfang
  trommel: { s: .9, modi: [[82, 1, .30], [131, .55, .20], [175, .34, .15], [189, .28, .13], [217, .18, .10]], rausch: [.30, .022, 90, 2400], fall: .35 },
  kick: { s: 1.5, modi: [[54, 1, .55], [81, .45, .35], [108, .28, .28], [135, .16, .2]], rausch: [.10, .03, 60, 900], fall: .22 },
  snare: { s: .35, modi: [[188, .5, .07], [331, .3, .05]], rausch: [.8, .075, 900, 8500] },
  hat: { s: .16, rausch: [1, .028, 4500, 11000, .010] },
  tamb: { s: .4, modi: [[4120, .22, .10], [5230, .25, .12], [6410, .25, .14], [7480, .2, .12], [8890, .18, .1], [10100, .12, .08]], rausch: [.35, .05, 4000, 13000] },
  tock: { s: .2, modi: [[820, 1, .030], [1235, .5, .022], [2080, .25, .014]], rausch: [.10, .006, 500, 5000] },
  klinge: { s: .9, modi: [[2140, .5, .16], [3270, .6, .22], [4610, .5, .20], [5890, .42, .16], [7350, .3, .12], [9120, .2, .08]], rausch: [.5, .012, 2000, 12000] },
  bogen: { s: .45, modi: [[196, .5, .05]], rausch: [.7, .10, 900, 4200, .05] },
  schuss: { s: .7, modi: [[96, .8, .05]], rausch: [1, .055, 140, 5200], nachhall: .25 },
  kanone: { s: 2.2, modi: [[44, 1, .45], [71, .5, .28]], rausch: [1, .16, 40, 1300], nachhall: .5, fall: .5 },
  explosion: { s: 2.8, modi: [[38, .9, .7], [57, .5, .4]], rausch: [1, .42, 30, 900], nachhall: .7, fall: .4 },
  laser: { s: .5, chirp: [2600, 420, .11], rausch: [.15, .05, 2000, 9000] },
  rauschen: { s: 1.2, rausch: [1, .35, 300, 3800, .28] },
};
const schlagBank = new Map();
function schlagPuffer(art) {
  let p = schlagBank.get(art); if (p) return p; const D = S[art] || S.tock, n = Math.round(D.s * SR), o = new Float32Array(n), r = rng(art.length * 7919 + art.charCodeAt(0) * 31);
  for (const [f, a, t] of D.modi || []) { let ph = r() * 1.5; for (let i = 0; i < n; i++) { const z = i / SR; ph += 2 * Math.PI * f * (1 + (D.fall || 0) * Math.exp(-z / .035)) / SR; o[i] += a * Math.exp(-z / t) * Math.sin(ph); } }
  if (D.chirp) { const [a, b, t] = D.chirp; let ph = 0; for (let i = 0; i < n; i++) { const z = i / SR; ph += 2 * Math.PI * (b + (a - b) * Math.exp(-z / t)) / SR; o[i] += .8 * Math.exp(-z / .16) * (Math.sin(ph) + .3 * Math.sin(ph * 2.01)); } }
  if (D.rausch) { const [a, t, lo, hi, an = 0] = D.rausch; let l1 = 0, l2 = 0, h1 = 0; const kh = 1 - Math.exp(-2 * Math.PI * hi / SR), kl = 1 - Math.exp(-2 * Math.PI * lo / SR); let pk = 0; const q = new Float32Array(n); for (let i = 0; i < n; i++) { const z = i / SR, w = r() * 2 - 1; l1 += (w - l1) * kh; l2 += (l1 - l2) * kh; h1 += (l2 - h1) * kl; q[i] = l2 - h1; pk = Math.max(pk, Math.abs(q[i])); q[i] *= (an ? Math.min(1, z / an) : 1) * (Math.exp(-Math.max(0, z - an) / t) + (D.nachhall || 0) * .25 * Math.exp(-z / (t * 5))); } for (let i = 0; i < n; i++) o[i] += a * q[i] / pk; }
  let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(o[i])); for (let i = 0; i < n; i++) o[i] *= .9 / pk * Math.min(1, i / 16) * Math.min(1, (n - i) / 800); p = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: SR }); p.copyToChannel(o, 0); schlagBank.set(art, p); return p;
}
export function schlagen(ctx, ziel, art, t, v, tempo = 1) { const q = ctx.createBufferSource(), g = ctx.createGain(); q.buffer = schlagPuffer(art); q.playbackRate.value = tempo * (1 + ((t * 13.7) % 1 - .5) * .05); g.gain.value = v; q.connect(g); g.connect(ziel); q.start(t); }

// ---------- Saal ----------
const saele = new WeakMap();
/** Faltungshall eines großen Saals; je Kontext einmal berechnet */
export function saal(ctx) {
  let p = saele.get(ctx); if (!p) { const sr = ctx.sampleRate, n = Math.round(sr * 2.9), r = rng(4711); p = ctx.createBuffer(2, n, sr); for (let c = 0; c < 2; c++) { const d = p.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const z = i / sr, k = .55 * Math.exp(-z * 1.5) + .06; l += ((r() * 2 - 1) - l) * k; d[i] = l * Math.exp(-z * 6.9 / 2.5) * Math.min(1, z / .018); } for (let e = 0; e < 9; e++) { const i = Math.round(sr * (.011 + .009 * e + r() * .008)); d[i] += (r() < .5 ? -1 : 1) * .55 * Math.pow(.82, e); } } saele.set(ctx, p); }
  const f = ctx.createConvolver(); f.buffer = p; return f;
}
/** Klänge eines Stücks im Leerlauf vorberechnen, damit beim Spielen nichts stockt */
export function vorbereiten(ev) { const L = []; const da = new Set(); for (const e of ev) { const k = e.perc ? e.i : e.i + Math.round(e.m / 6) * 6; if (da.has(k)) continue; da.add(k); L.push(e); } let i = 0; const weiter = () => { const t = performance.now(); while (i < L.length && performance.now() - t < 6) { const e = L[i++]; if (e.perc) schlagPuffer(e.i); else if (HAT(e.i)) klang(e.i, e.m); } if (i < L.length) setTimeout(weiter, 30); }; setTimeout(weiter, 60); }

// ---------- Landschaft: Meer, Wind, Regen, Vögel, Grillen, Stadt ----------
let rauschBand = null;
function rauschen(ctx) { // 12 s nahtloses braun-rosa Rauschen, zwei Kanäle
  if (rauschBand) return rauschBand; const n = SR * 12, p = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: SR }), r = rng(99);
  for (let c = 0; c < 2; c++) { const d = new Float32Array(n + SR); let a = 0, b = 0; for (let i = 0; i < d.length; i++) { const w = r() * 2 - 1; a = a * .985 + w * .10; b = b * .80 + w * .25; d[i] = a + b * .5; } const o = p.getChannelData(c); for (let i = 0; i < n; i++) { const q = i < SR ? i / SR : 1; o[i] = (d[i] * Math.sqrt(q) + (i < SR ? d[n + i] * Math.sqrt(1 - q) : 0)) * .55; } }
  return rauschBand = p;
}
export class Umgebung {
  constructor(ctx, ziel) {
    this.ctx = ctx; this.aus = ctx.createGain(); this.aus.gain.value = 1; this.aus.connect(ziel); this.k = {}; this.werte = null; this.naechst = 0; this.hall = saal(ctx); const h = ctx.createGain(); h.gain.value = .5; this.hall.connect(h); h.connect(this.aus);
    const spur = (name, typ, f, Q, welle) => { const q = ctx.createBufferSource(); q.buffer = rauschen(ctx); q.loop = true; q.playbackRate.value = name === 'meer' ? .7 : 1; const b = ctx.createBiquadFilter(); b.type = typ; b.frequency.value = f; b.Q.value = Q; const g = ctx.createGain(); g.gain.value = 0; q.connect(b); b.connect(g);
      for (const [hz, tief] of welle) { const l = ctx.createOscillator(), lg = ctx.createGain(), m = ctx.createGain(); l.frequency.value = hz; lg.gain.value = tief; m.gain.value = 1 - tief; l.connect(lg); lg.connect(m.gain); g.connect(m); m.connect(this.aus); l.start(); } q.start(0, Math.random() * 10); this.k[name] = g; };
    spur('meer', 'lowpass', 620, .3, [[.105, .45], [.067, .5]]); spur('wind', 'bandpass', 330, .8, [[.052, .5], [.13, .35]]); spur('regen', 'highpass', 1500, .3, [[.09, .12]]); spur('stadt', 'bandpass', 420, .5, [[.23, .3], [.71, .25]]);
  }
  setzen(w) {
    this.werte = w; const t = this.ctx.currentTime, P = { meer: .20, wind: .16, regen: .13, stadt: .05 }; for (const n in this.k) this.k[n].gain.setTargetAtTime((w?.[n] || 0) * P[n], t, 1.1);
    if (!w) return; if (t > this.naechst) { this.naechst = t + .5 + Math.random() * 2.2; if (w.wald > .08 && w.nacht < .5 && !(w.regen > .3) && Math.random() < .25 + w.wald) this.vogel(t, w.wald); else if (w.nacht > .55 && w.wind < .9 && Math.random() < .8) this.grille(t, .5 * (w.wald + .3)); else if (w.meer > .35 && w.nacht < .5 && Math.random() < .10) this.moewe(t, w.meer); }
  }
  pfiff(t, d, f0, f1, v, ziel) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .25); g.gain.linearRampToValueAtTime(0, t + d); o.connect(g); g.connect(ziel); o.start(t); o.stop(t + d + .02); }
  ort() { const c = this.ctx, g = c.createGain(); if (!c.createStereoPanner) { g.connect(this.aus); return g; } const p = c.createStereoPanner(); p.pan.value = Math.random() * 1.6 - .8; g.connect(p); p.connect(this.aus); p.connect(this.hall); setTimeout(() => p.disconnect(), 7000); return g; }
  vogel(t, s) { const z = this.ort(), v = .018 * Math.min(1, .4 + s), art = Math.random(), f = 2300 + Math.random() * 1900; if (art < .4) { const n = 3 + Math.random() * 5 | 0; for (let i = 0; i < n; i++) this.pfiff(t + i * .13, .09, f * (1 + .1 * (i % 2)), f * .82, v, z); } else if (art < .75) { for (let i = 0; i < 3; i++) this.pfiff(t + i * .24, .17, f * (.9 + .12 * i), f * (1.12 - .1 * i), v * .9, z); } else { const k = 560 + Math.random() * 60; this.pfiff(t, .22, k * 1.22, k * 1.2, v * 1.3, z); this.pfiff(t + .36, .32, k, k * .99, v * 1.3, z); } } // Triller, Ruf, Kuckuck
  moewe(t, s) { const z = this.ort(); for (let i = 0; i < 3; i++) this.pfiff(t + i * .34, .26, 1500 - i * 60, 960 - i * 40, .010 * s, z); }
  grille(t, s) { const z = this.ort(), f = 4100 + Math.random() * 500; for (let i = 0; i < 9; i++) this.pfiff(t + (i % 3) * .035 + (i / 3 | 0) * .42, .028, f, f * 1.01, .007 * s, z); }
}
