// Alles Gebaute auf der Karte: Städte, Mauern, Distrikte, Wunder, Naturwunder, Verbesserungen, Rohstoffe, Lager, Ruinen.
// Aus der Ansicht wird je Feld ein fester Aufbau errechnet; neu gebaut werden nur Kartenausschnitte, in denen sich etwas geändert hat.
import { mitte, ebeneVon, THREE } from './welt.js';
import { hoeheBei, Maler, flussStuecke, flussRadiusSetzen } from './hoehe.js';
import { Streu, MODELL, paketLaden, dazu, volkRGB } from './modelle.js';
import { natur, belegungSetzen, wegeSetzen, sichtbareFaecher, fachVon, FACH } from './natur.js';
import { wege, brueckenOrt, uNachtW } from './wege.js';
import { grenzenSetzen } from './marken.js';
import { karte } from '../../shared/karte.js';
import { EBENEN, idxE, nachbar, nachbarn } from '../../shared/hex.js';
import { GELAENDE, ROHSTOFFE, VERBESSERUNG, WUNDER_NACH_ID, BARBARENLAGER } from '../../shared/daten/index.js';
import { hash01 } from '../../shared/zufall.js';
import { Z, erkundet, serverJetzt, volk, stadt } from '../kern/zustand.js';

const gruppeVon = (z) => z < 2 ? 0 : z < 4 ? 1 : z < 7 ? 2 : z < 9 ? 3 : 4;
/** In welchem Paket liegt ein Modell? */
function paketVon(n) {
  let m; if ((m = /^s(\d+)/.exec(n))) return ['stadt' + m[1]]; if ((m = /^(?:d_.*|baustelle)_(\d)$/.exec(n))) return ['bau' + m[1]]; if ((m = /^mauer(\d)$/.exec(n))) return ['bau' + [0, 0, 0, 1, 2][m[1]]];
  if (/^(lager|ruine)/.test(n)) return ['bau0']; if (n === 'fallout') return ['bau2']; if (/^kolonie/.test(n)) return ['bau4']; if (/^v_/.test(n)) return ['felder_a', 'felder_b']; if (/^r_/.test(n)) return ['rohstoffe']; if (/^nw_/.test(n)) return ['naturwunder']; if (/^t_/.test(n)) return ['tiere'];
  if (/^w_/.test(n)) { const z = WUNDER_NACH_ID[n.slice(2)]?.zeitalter ?? 0; return ['wunder_' + (z < 3 ? 'a' : z < 6 ? 'b' : z < 8 ? 'c' : 'd')]; } return [];
}
const angefragt = new Map(); let nachladen = 0;
/** Modell da? Sonst nachladen und später neu bauen */
export function bereitstellen(name, dann) { if (MODELL.has(name)) return true; for (const p of paketVon(name)) if (!angefragt.has(p)) { nachladen++; angefragt.set(p, paketLaden(p).then(() => { nachladen--; alleSchmutzig(); }, (x) => { nachladen--; console.warn(x.message); })); } if (dann) for (const p of paketVon(name)) angefragt.get(p)?.then(dann); return false; }
export const laedtNoch = () => nachladen > 0;

let streu = null, E0 = 0; const sig = new Map(), sigBoden = new Map(), schmutz = new Set(), gebaut = new Set(); let staedteAuf = new Map(), nwAuf = new Map(), lagerAuf = new Map(); const rauchJe = new Map(), tiereJe = new Map(), flussJe = new Map();
function alleSchmutzig() { gebaut.clear(); }
const setz = (l, R, name, x, y, z, w = 0, gr = 1, farbe = null, misch = .5, bau = 0) => { if (!bereitstellen(name)) return; dazu(l, name, x, y, z, w, gr, farbe, misch, bau); const a = MODELL.get(name).anker; if (a?.rauch && !bau) for (const [rx, ry, rz, st] of a.rauch) R.push(x + (Math.cos(w) * rx + Math.sin(w) * rz) * gr, y + ry * gr, z + (-Math.sin(w) * rx + Math.cos(w) * rz) * gr, st * gr); };
const farbeVon = (st) => volkRGB(volk(st?.volk)?.farbe || '#9a9a9a');
const zuStadt = (dx, dz) => Math.atan2(-dx, -dz);

// Fertiges Wunder wächst beim Einweihungsfilm noch einmal aus dem Gerüst
const feiern = new Map(); const FEIER = 5200;
let baustaub = null; export const baustaubSetzen = (f) => { baustaub = f; };
export function wunderFeier(i) { feiern.set(i, performance.now()); }
const feierStand = (i) => { const t0 = feiern.get(i); if (t0 == null) return 1; const p = (performance.now() - t0 - 500) / FEIER; if (p >= 1) { return 1; } const q = Math.max(0, p); return .04 + .96 * (q * q * (3 - 2 * q)); };

// ---------- Städte ----------
const HOCH_ZUERST = { 4: [2, 0, 3, 1, 4], 5: [1, 0, 2, 3, 4], 6: [2, 0, 3, 1, 4], 7: [2, 0, 4, 1, 3], 8: [2, 1, 4, 0, 3], 9: [0, 2, 4, 1, 3], 10: [0, 2, 1, 4, 3] };
function stadtBauen(l, R, st, i) {
  const [mx, mz] = mitte(i), F = farbeVon(st), za = Math.max(0, Math.min(10, st.zeitalter ?? volk(st.volk)?.zeitalter ?? 0)), id = +String(st.id).replace(/\D/g, '') || i, z = (n) => hash01(id * 7 + 3, n), y0 = hoeheBei(mx, mz);
  if (ebeneVon(i) === 1) { setz(l, R, 'kolonie' + (st.bev >= 10 ? 2 : st.bev >= 4 ? 1 : 0), mx, y0, mz, 0, 1, F); return; }
  const kaputt = st.zerstoert_bis && st.zerstoert_bis > serverJetzt(); const f = Z.ansicht.felder[i], wk = f?.w ? f.wk || 0 : 0, strassen = []; for (let r = 0; r < 6; r++) if ((wk >> r) & 1) strassen.push([Math.cos(r * Math.PI / 3), -Math.sin(r * Math.PI / 3)]);
  const platz = za < 4 ? [0, .36, .25] : [0, .37, .20], hp = st.hauptstadt ? [0, -.24, .30] : [0, -.22, .20], frei = (x, y, r) => { if (Math.hypot(x, y) > (st.mauer ? .78 : .86) - r * .6 || Math.hypot(x - platz[0], y - platz[1]) < platz[2] + r * .6 || Math.hypot(x - hp[0], y - hp[1]) < hp[2] + r * .7) return false; for (const [a, b] of strassen) { const t = x * a + y * b; if (t > 0 && Math.hypot(x - a * t, y - b * t) < .05 + r * .5) return false; } return hoeheBei(mx + x, mz + y) > .035; };
  const n = Math.max(6, Math.min(46, Math.round(5 + (st.bev || 1) * 2.4))), P = [];
  if (za < 4) { [.27, .42, .565, .70, .82].forEach((r, q) => { const m = Math.floor(r * 6.283 / (.205 + .02 * z(q))), w0 = z(q + 10) * 6.28; for (let k = 0; k < m; k++) { const w = w0 + k / m * 6.283 + (z(q * 40 + k) - .5) * .10, rr = r + (z(q * 40 + k + 20) - .5) * .045, x = Math.cos(w) * rr, y = Math.sin(w) * rr; if (frei(x, y, .1)) P.push([x, y, Math.atan2(-x, -y) + (z(q * 40 + k + 30) - .5) * .3, rr + z(q * 40 + k + 50) * .22]); } }); }
  else { const w0 = (Math.floor(z(1) * 5) - 2) * .13, c = Math.cos(w0), s = Math.sin(w0), a = .198; for (let u = -5; u <= 5; u++) for (let v = -5; v <= 5; v++) { const gx = u * a + (Math.floor((v + 20) / 2) % 2 ? 0 : 0), gy = v * a + Math.sign(v) * .012 * (Math.abs(v) >> 1), x = gx * c - gy * s, y = gx * s + gy * c; if (frei(x, y, .095)) P.push([x, y, -w0 + (z(u * 13 + v + 200) < .5 ? 0 : v > 0 ? Math.PI : 0) + (z(u * 17 + v + 300) < .25 ? Math.PI / 2 : 0), Math.hypot(x, y) + z(u * 11 + v * 5 + 400) * .16]); } }
  P.sort((a, b) => a[3] - b[3]);
  P.slice(0, n).forEach(([x, y, w, r], k) => {
    let zz = za; if (za > 0 && z(k + 500) < (za > 3 ? .10 : .20)) zz = za - 1; const o = HOCH_ZUERST[zz]; let t = Math.floor(z(k + 600) * 5); if (o) { const d = Math.hypot(x, y); t = o[Math.max(0, Math.min(4, Math.floor(d / .82 * 4 + (z(k + 700) - .35) * 2.4)))]; }
    const wx = mx + x, wz = mz + y, h = hoeheBei(wx, wz); if (kaputt && z(k + 800) < .4) { setz(l, R, 'ruine' + (k & 1), wx, h, wz, w, .32); return; } setz(l, R, `s${zz}h${t}`, wx, h - .004, wz, w, .92 + .18 * z(k + 900), F, kaputt ? -1 : z(k + 950));
  });
  setz(l, R, `s${za}${st.hauptstadt ? 'palast' : 'g0'}`, mx + hp[0], hoeheBei(mx + hp[0], mz + hp[1]), mz + hp[1], 0, 1, F, kaputt ? -1 : .5); setz(l, R, `s${za}platz`, mx + .30, hoeheBei(mx + .3, mz + .13), mz + .13, 0, 1, F);
  // Bäume rund um den Platz
  if (za > 0 && !kaputt) for (let k = 0; k < 7; k++) { const w = (.12 + .76 * k / 6) * Math.PI + (z(k + 1200) - .5) * .2, r = platz[2] + .035, x = platz[0] + Math.cos(w) * r * 1.25, y = platz[1] + Math.sin(w) * r; if (Math.hypot(x, y) < (st.mauer ? .74 : .84) && strassen.every(([a, b]) => { const t = x * a + y * b; return t < 0 || Math.hypot(x - a * t, y - b * t) > .07; })) setz(l, R, (k & 1 ? 'laub' : 'birke') + (k & 1 ? k % 4 : (k >> 1) % 2), mx + x, hoeheBei(mx + x, mz + y), mz + y, z(k + 1210) * 6, .34 + .10 * z(k + 1220)); }
  if (st.mauer) setz(l, R, 'mauer' + Math.min(4, st.mauer), mx, y0 - .01, mz, 0, 1, F);
}

// ---------- Naturwunder ----------
function naturwunderOrt(nw) {
  const P = nw.felder.map(mitte), n = P.length; let x = 0, z = 0; for (const p of P) { x += p[0] / n; z += p[1] / n; } let w = 0;
  if (n > 1) { let bd = 0; for (const a of P) for (const b of P) { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d > bd) { bd = d; w = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); } } while (w > Math.PI / 2 + .01) w -= Math.PI; while (w <= -Math.PI / 2 + .01) w += Math.PI; }
  if (nw.id === 'eisfjord') { const k = karte(), nass = (s) => { const px = x + Math.sin(w) * s, pz = z + Math.cos(w) * s; let m = 0; for (const f of nw.felder) for (const q of nachbarn(f)) if (GELAENDE[k.gelaende[q]].wasser) { const [a, b] = mitte(q); m += (a - x) * (px - x) + (b - z) * (pz - z); } return m; }; if (nass(1) < 0) w += Math.PI; }
  return { x, z, w };
}

// ---------- Felder ----------
const GROSS = new Set(['terrassenfeld', 'kanal', 'stadtinsel', 'robotermine', 'bewaesserte_farm', 'ferienanlage']), WALD_DABEI = new Set(['holzfaellerlager', 'jagdlager', 'wildhege', 'pilzzucht', 'saegewerk', 'irrlichtschrein', 'aussenposten', 'beobachtungsposten']);
const TIERE = { fisch: ['t_fisch', 2], wild: ['t_hirsch', 4], rinder: ['t_rind', 4], schafe: ['t_schaf', 6], wale: ['t_wal', 1], wal: ['t_wal', 1], elefanten: ['t_elefant', 2], pferde: ['t_pferd', 4], elfenbein: ['t_elefant', 2], pelze: ['t_fuchs', 3] };
function rohstoffAuf(i) { const rn = karte().rohstoff[i]; if (!rn) return null; const r = ROHSTOFFE[rn - 1]; if (r.sichtbar_durch && !Z.ansicht.du?.forschung?.erforscht?.[r.sichtbar_durch]) return null; return r; }
function feldBauen(l, R, T, i) {
  const a = Z.ansicht, k = karte(), g = GELAENDE[k.gelaende[i]], f = a.felder[i], st = staedteAuf.get(i), nw = nwAuf.get(i), [mx, mz] = mitte(i), z = (n) => hash01(i, 900 + n); const nass = g.wasser && ebeneVon(i) === 0, y = nass ? 0 : hoeheBei(mx, mz);
  if (st) return stadtBauen(l, R, st, i);
  if (nw) { if (i === nw.felder[0]) { const o = naturwunderOrt(nw); setz(l, R, 'nw_' + nw.id, o.x, nw.id === 'perlenriff' ? -.05 : hoeheBei(o.x, o.z), o.z, o.w); } return; }
  const eig = f?.s ? stadt(f.s) : null, F = farbeVon(eig), za = eig ? (volk(eig.volk)?.zeitalter ?? eig.zeitalter ?? 0) : 0, gr = gruppeVon(za), pl = f?.pl ? -1 : .5;
  if (f && (f.d || f.db)) {
    let w = (Math.floor(z(1) * 3) - 1) * .45; const id = f.d || f.db; if (id === 'hafen') { let dx = 0, dz = 0; for (const n of nachbarn(i)) { const [nx, nz] = mitte(n), gew = n === eig?.feld ? 3 : GELAENDE[k.gelaende[n]].wasser ? -1 : 1; dx += (nx - mx) * gew; dz += (nz - mz) * gew; } w = zuStadt(dx, dz); }
    if (f.d) { const raum = /kuppel|bergbau/.test(id); setz(l, R, `d_${id}_${raum ? 4 : gr}`, mx, y, mz, w, 1, F, pl); if (f.pl) setz(l, R, 'ruine0', mx + .3, y, mz + .3, 1, .7); } else setz(l, R, 'baustelle_' + gr, mx, y, mz, w, 1.1, F); return;
  }
  if (f && (f.wu || f.wb)) {
    const id = f.wu || f.wb; if (f.wu) { const q = feierStand(i); if (q < 1 && bereitstellen('w_' + id)) { const g = MODELL.get('w_' + id).grenzen[4]; setz(l, R, 'w_' + id, mx, y, mz, 0, 1, F, .5, Math.max(.03, g * q)); if (q < .8) { setz(l, R, 'baustelle_' + gr, mx - .34, y, mz + .30, .3, .62, F); setz(l, R, 'baustelle_' + gr, mx + .40, y, mz - .18, 1.9, .5, F); } } else setz(l, R, 'w_' + id, mx, y, mz, 0, 1, F, pl); } else { let q = .35; for (const s of Object.values(a.staedte)) for (const b of s.bau || []) if (b.art === 'wunder' && b.id === id && b.fertig_um) q = Math.max(.12, Math.min(1, (serverJetzt() - b.start) / Math.max(1, b.fertig_um - b.start))); if (bereitstellen('w_' + id)) setz(l, R, 'w_' + id, mx, y, mz, 0, 1, F, .5, Math.max(.06, MODELL.get('w_' + id).grenzen[4] * q)); setz(l, R, 'baustelle_' + gr, mx - .34, y, mz + .30, .3, .62, F); setz(l, R, 'baustelle_' + gr, mx + .40, y, mz - .18, 1.9, .5, F); } return;
  }
  const rs = rohstoffAuf(i), v = f?.v, V = v ? VERBESSERUNG[v] : null;
  if (v && V?.kette !== 'strasse') {
    let name = 'v_' + v, w = Math.floor(z(2) * 6) * Math.PI / 3, x = mx, zz = mz, yy = y; if (v === 'farm') name = 'v_farm' + Math.floor(z(3) * 3);
    if (/kanal|leuchtturm|fort|festung|posten|warte|station|observ|handels|ferien|insel|windpark|platt|anlage|bohrturm|turm|mine|steinbruch|spiegel|haus|kuppel/.test(v)) w = (Math.floor(z(2) * 3) - 1) * .5;
    if (V?.kette === 'wassermuehle' || v === 'bruecke') { const s = flussJe.get(i); if (s) { const m = s.pkt.length >> 1, p = s.pkt[Math.max(0, m - 1)], q = s.pkt[Math.min(s.pkt.length - 1, m + 1)]; [x, zz] = s.pkt[m]; w = Math.atan2(-(q[1] - p[1]), q[0] - p[0]) + (v === 'wassermuehle' ? 0 : Math.PI / 2); yy = v === 'bruecke' ? .045 : .02; } }
    if (v === 'leuchtturm_feld' || v === 'entsalzungsanlage') { let dx = 0, dz = 0, n = 0; for (const q of nachbarn(i)) if (GELAENDE[k.gelaende[q]].wasser) { const [nx, nz] = mitte(q); dx += nx - mx; dz += nz - mz; n++; } if (n) { const d = Math.hypot(dx, dz) || 1; for (const s of [.45, .3, .15]) if (hoeheBei(mx + dx / d * s, mz + dz / d * s) > .04) { x = mx + dx / d * s; zz = mz + dz / d * s; yy = hoeheBei(x, zz); break; } } }
    setz(l, R, name, x, yy, zz, w, 1, F, pl); if (f.pl) setz(l, R, 'ruine1', mx - .25, y, mz + .25, 2, .6);
  }
  if (rs) {
    const t = TIERE[rs.id], hat = v && V?.kette !== 'strasse'; if (t && !(hat && t[0] === 't_wal')) { const n = hat && V.kette === 'weide' ? t[1] : hat ? Math.min(2, t[1]) : t[1]; for (let q = 0; q < n; q++) { const w = (q + z(20)) / n * 6.283, r = nass ? .25 * q : .22 + .3 * z(q + 30), x = mx + Math.cos(w) * r, zz = mz + Math.sin(w) * r; if (!nass && hoeheBei(x, zz) < .03) continue; T.push([t[0], x, zz, z(q + 40) * 6.283, nass ? 1 : 0, z(q + 50)]); } }
    const name = 'r_' + rs.id; if (!t || (!nass && !MODELL.has(t[0]) && MODELL.has(name))) { if (MODELL.has('r_weizen') ? MODELL.has(name) : bereitstellen(name)) { const farmig = hat && /farm|plantage|terrasse|kuppel/.test(V.kette); const n = hat ? 1 : 3; for (let q = 0; q < n; q++) { const w = hat ? 2.4 : (q / n + z(21)) * 6.283, r = hat ? .72 : .20 + .12 * z(q + 60), x = mx + Math.cos(w) * r, zz = mz + Math.sin(w) * r, h = hoeheBei(x, zz); if (farmig) continue; if (nass ? h > 0 : h < .03) continue; setz(l, R, name, x, nass ? Math.max(h, -.06) : h, zz, z(q + 70) * 6.28, 1.45 - .25 * q / n, F, z(q + 80)); } } }
  }
  const lg = lagerAuf.get(i); if (lg) { let t = typeof lg.typ === 'number' ? lg.typ : BARBARENLAGER?.findIndex?.((b) => b.id === lg.typ); if (!(t >= 0)) t = Math.floor(z(5) * 6); setz(l, R, 'lager' + t % 6, mx, y, mz, (Math.floor(z(6) * 3) - 1) * .5, 1, volkRGB('#7a2a22')); }
  if (f?.fo > serverJetzt()) setz(l, R, 'fallout', mx, y, mz, 0, 1.3);
  if (f?.w && (f.br || k.fluss[i])) { const b = brueckenOrt(i); if (b && (f.br || b.art > 0) && v !== 'bruecke') setz(l, R, 'v_bruecke', b.x, .045, b.z, b.w, 1, F); }
}

// ---------- Boden unter den Bauten ----------
function bodenSig(i) { const a = Z.ansicht, f = a.felder[i], st = staedteAuf.get(i), g = GELAENDE[karte().gelaende[i]]; if (g.wasser && ebeneVon(i) === 0) return ''; if (st) return 'S' + (st.zeitalter > 1 ? 1 : 0); if (nwAuf.has(i)) return 'N'; if (f?.d || f?.db) return 'D' + (gruppeVon(volk(stadt(f.s)?.volk)?.zeitalter ?? 0) > 0 ? 1 : 0); if (f?.wu || f?.wb) return 'W'; if (lagerAuf.has(i)) return 'L'; if (f?.v && VERBESSERUNG[f.v]?.kette !== 'strasse' && !['bruecke', 'kanal'].includes(f.v)) return 'V' + (/farm|plantage/.test(VERBESSERUNG[f.v]?.kette) ? 1 : 0); return ''; }
function malerBauen(e) {
  const m = new Maler(); for (const [i, s] of sigBoden) { if (!s || ebeneVon(i) !== e) continue; const [x, z] = mitte(i), P = (r0, r1, w, zack = .12) => m.scheibe(x, z, r0, r1, w, 24, zack, i);
    switch (s[0]) { case 'S': m.scheibe(x, z, .92, 1.14, [0, 1, 0, 0]); s[1] === '1' ? P(.62, .92, [0, 0, .25, 1], .1) : P(.6, .95, [0, 0, 1, 0], .2); break; case 'N': m.scheibe(x, z, .84, 1.12, [0, 1, 0, 0]); break; case 'D': m.scheibe(x, z, .72, 1.02, [0, 1, 0, 0]); s[1] === '1' ? P(.46, .74, [0, 0, .3, .85]) : P(.46, .76, [0, 0, .9, 0], .2); break; case 'W': m.scheibe(x, z, .74, 1.04, [0, 1, 0, 0]); P(.48, .74, [0, 0, .3, .8]); break; case 'L': m.scheibe(x, z, .6, .95, [0, 1, 0, 0]); P(.4, .72, [0, 0, .95, 0], .25); break; default: m.scheibe(x, z, .62, .98, [0, .92, 0, 0]); P(s[1] === '1' ? .5 : .3, s[1] === '1' ? .74 : .62, [0, 0, s[1] === '1' ? .55 : .75, 0], .2); } }
  return m;
}

function feldSig(i) { const a = Z.ansicht, f = a.felder[i], st = staedteAuf.get(i), lg = lagerAuf.get(i), rs = rohstoffAuf(i); const b = f?.s ? stadt(f.s) : null; return (st ? `S${st.id},${st.bev},${st.hauptstadt | 0},${st.mauer | 0},${st.zeitalter},${st.volk},${st.zerstoert_bis > serverJetzt() ? 1 : 0},${f?.wk | 0}` : '') + (f ? `${f.v || ''},${f.pl | 0},${f.w || ''}${f.wk | 0},${f.br | 0},${f.d || ''}${f.db || ''},${f.wu || ''}${f.wb || ''},${f.fo > serverJetzt() ? 1 : 0},${f.v || f.d || f.db || f.wu || f.wb ? (b?.volk ?? '') + ':' + (f.d || f.db || f.wb ? gruppeVon(volk(b?.volk)?.zeitalter ?? 0) : '') : ''}` : '') + (lg ? 'L' + lg.typ : '') + (rs ? 'R' + rs.id : '') + (nwAuf.has(i) ? 'N' : ''); }
let ersterLauf = true, bauZeit = 0;
/** Änderungen der Ansicht einarbeiten: geänderte Ausschnitte vormerken; liefert Maler und Bereich, wenn sich der Boden ändert */
function abgleichen() {
  const a = Z.ansicht; if (!a) return null; staedteAuf = new Map(Object.values(a.staedte).map((s) => [s.feld, s])); lagerAuf = new Map(Object.values(a.lager || {}).map((x) => [x.feld, x])); nwAuf = new Map(); for (const nw of a.welt?.naturwunder || []) for (const i of nw.felder) nwAuf.set(i, nw);
  wege.geaendert(); const E = EBENEN[E0], k = karte(), gruen = new Set(); let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, boden = false;
  for (let j = 0; j < E.anzahl; j++) { const i = E.start + j; if (!a.felder[i] && !staedteAuf.has(i) && !lagerAuf.has(i) && !nwAuf.has(i) && !k.rohstoff[i] && !sig.has(i)) continue; const s = erkundet(i) ? feldSig(i) : ''; if (s === (sig.get(i) || '')) continue; sig.set(i, s);
    schmutz.add(fachVon(E0, j % E.breite, (j / E.breite) | 0)); gruen.add(i); const b = erkundet(i) ? bodenSig(i) : ''; if (b !== (sigBoden.get(i) || '')) { sigBoden.set(i, b); boden = true; const [x, z] = mitte(i); x0 = Math.min(x0, x - 1.5); x1 = Math.max(x1, x + 1.5); z0 = Math.min(z0, z - 1.5); z1 = Math.max(z1, z + 1.5); for (const n of nachbarn(i)) { gruen.add(n); const q = n - E.start; if (q >= 0 && q < E.anzahl) schmutz.add(fachVon(E0, q % E.breite, (q / E.breite) | 0)); } } }
  natur.neu(gruen); return boden ? { maler: malerBauen(E0), bereich: [x0, z0, x1, z1] } : null;
}
let abgleichNoetig = true, bodenRuf = null, grenzNoetig = true;
export const bauten = {
  async laden() { await Promise.all(['bau0', 'rohstoffe', 'tiere', 'felder_a', 'felder_b'].map((p) => { const v = paketLaden(p); angefragt.set(p, v); return v; })); },
  init(szene) { streu = new Streu(szene); flussRadiusSetzen((i) => { const b = sigBoden.get(i); return !b ? 0 : b[0] === 'S' ? .93 : b[0] === 'V' ? (/^V1/.test(b) ? .82 : .74) : .84; }); wege.init(szene); belegungSetzen((i) => { const a = Z.ansicht; if (!a) return 0; const f = a.felder[i]; if (staedteAuf.has(i) || nwAuf.has(i)) return 2; if (f?.d || f?.db || f?.wu || f?.wb || lagerAuf.has(i)) return 1; if (f?.v && VERBESSERUNG[f.v]?.kette !== 'strasse') return GROSS.has(f.v) ? 2 : WALD_DABEI.has(f.v) ? 1 : 1; return 0; }); wegeSetzen((x, z, i) => wege.frei(i, x, z)); },
  /** Boden neu berechnen: Rückruf von render.js */
  bodenRueckruf(f) { bodenRuf = f; },
  ebene(e) { E0 = e; streu?.leeren(); wege.leeren(); sig.clear(); sigBoden.clear(); schmutz.clear(); gebaut.clear(); rauchJe.clear(); tiereJe.clear(); flussJe.clear(); if (e === 0) for (const s of flussStuecke(0)) if (!s.muendung) flussJe.set(s.feld, s); ersterLauf = true; abgleichNoetig = grenzNoetig = true; },
  aendern(gr) { if (!gr || ['felder', 'staedte', 'lager', 'welt', 'nebel', 'voelker', 'wunder', 'du'].some((x) => gr.has(x))) abgleichNoetig = true; if (!gr || gr.has('felder') || gr.has('staedte') || gr.has('nebel') || gr.has('voelker')) grenzNoetig = true; },
  schritt({ t, e, boden, nacht }) {
    uNachtW.value = nacht; if (abgleichNoetig) { abgleichNoetig = false; const b = abgleichen(); if (b) bodenRuf?.(b.maler, ersterLauf ? null : b.bereich); ersterLauf = false; } if (grenzNoetig) { grenzNoetig = false; grenzenSetzen(e); }
    if (t - bauZeit > 20000) { bauZeit = t; const a = Z.ansicht; for (const [i, f] of Object.entries(a.felder)) if (f.wb) { const E = EBENEN[e], j = +i - E.start; if (j >= 0 && j < E.anzahl) schmutz.add(fachVon(e, j % E.breite, (j / E.breite) | 0)); } }
    for (const [i, t0] of feiern) { const E = EBENEN[e], j = i - E.start; if (j >= 0 && j < E.anzahl) schmutz.add(fachVon(e, j % E.breite, (j / E.breite) | 0)); if (performance.now() - t0 > FEIER + 900) feiern.delete(i); else if (Math.random() < .35) { const [x, z] = mitte(i), w = Math.random() * 6.28, r = .3 + Math.random() * .45; baustaub?.(x + Math.cos(w) * r, hoeheBei(x, z), z + Math.sin(w) * r); } }
    const F = sichtbareFaecher(e, boden.rechteck), E = EBENEN[e]; let budget = 10;
    for (const k of F) { if (gebaut.has(k) && !schmutz.has(k)) continue; if (budget-- <= 0) break; schmutz.delete(k); gebaut.add(k); const j = Math.floor((k - e * 100000) / 200), i = (k - e * 100000) % 200, l = new Map(), R = [], T = [];
      for (let z = j * FACH; z < Math.min(E.hoehe, (j + 1) * FACH); z++) for (let s = i * FACH; s < Math.min(E.breite, (i + 1) * FACH); s++) { const f = idxE(e, s, z); if (erkundet(f)) feldBauen(l, R, T, f); }
      streu.setzen(k, l); rauchJe.set(k, R); tiereJe.set(k, T); wege.bauen(k, e); }
    streu.zeigen(F); wege.zeigen(F); this.sichtbar = F;
  },
  sichtbar: [],
  /** Rauchquellen und Tiere der sichtbaren Ausschnitte */
  *rauch() { for (const k of this.sichtbar) { const R = rauchJe.get(k); if (R?.length) yield R; } }, *tiere() { for (const k of this.sichtbar) { const T = tiereJe.get(k); if (T?.length) yield T; } },
};
void nachbar; void THREE;
