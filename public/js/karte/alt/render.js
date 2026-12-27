// Kartenrenderer: Canvas 2D, nur sichtbare Felder (Culling), vorgerenderte Gelände-Chunks, Sprites, Nebel, Grenzen,
// Einheiten mit Interpolation, Städte, Effekte, Tag/Nacht und Wetter. Gezeichnet wird nur bei Änderung oder für Animationen.
import { karte } from '../../shared/karte.js';
import { idxE, ebeneVon, nachbar, feldMitte, umkreis, abstand, STAUCHUNG } from '../../shared/hex.js';
import { EB, aktiveEbene, setzeEbene, beiEbenenwechsel } from './ebene.js';
import { GELAENDE } from '../../shared/daten/gelaende.js';
import { ROHSTOFFE } from '../../shared/daten/rohstoffe.js';
import { EINHEIT, VERBESSERUNG, RELIGION, RELIGION_REGELN } from '../../shared/daten/index.js';
import { hash01 } from '../../shared/zufall.js';
import { sprite, hatSprite } from '../grafik/sprites.js';
import { EINHEIT_SYMBOL, SYMBOL_GROESSE } from '../grafik/einheiten_symbole.js';
import * as AN from './animation.js';
import { setzeNachbearbeitung, nachbearbeiten } from './nachbearbeitung.js';
import { WUNDER_NACH_ID } from '../../shared/daten/index.js';
import { FUNKTIONEN } from '../../shared/regeln.js';
import { zeichneWege } from './wege.js';
import { zeichneWasser } from './wasser.js';
import { R, FELD_B, ZEILE_H, WELT_B, WELT_H, weltB, weltH, chunkCanvas, chunkKleinVorhanden, bauBudget, gelaendeFarbe, CHUNK_GROESSE, feldUnter } from './gelaende.js';
import { Z, erkundet, aktuellesFeld, aktuelleHp, serverJetzt, volk, stadt, feldInfo, an, melde } from '../kern/zustand.js';

export const kamera = { x: WELT_B / 2, y: WELT_H / 2, zoom: 1.5 };
export const ZOOMSTUFEN = [0.5, 0.75, 1, 1.5, 2, 3, 4];
let cv, ctx, dpr = 1, schmutzig = true, letzterFrame = 0;
let sichtbar = new Set();
let sichtVersion = -1;
const effekte = [];            // Kampf-Effekte
const tote = [];               // gefallene Einheiten (Tod-Animation)
const zuletzt = new Map();     // Einheit -> letzter gezeichneter Stand (für Tod und Blickrichtung)
export const overlay = { pfad: null, ziele: null, reichweite: null, gueltig: null, beschriftung: null, hover: -1, markierung: null, linse: null };
export const optionen = { tagnacht: true, wetter: true };
/** Gleitender Mittelwert der Zeichenzeit je Bild (ms) und Bildzähler, für Messung und Schutz der Nachbearbeitung. */
export const leistung = { ms: 0, bilder: 0 };

export function init(canvas) {
  cv = canvas;
  ctx = cv.getContext('2d', { alpha: false });
  groesse();
  addEventListener('resize', groesse);
  an('aenderung', () => { sichtVersion = -1; neuZeichnen(); });
  an('kampf', (l) => { for (const k of l) effekte.push({ ...k, start: performance.now() }); neuZeichnen(); });
  requestAnimationFrame(schleife);
}
function groesse() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
  cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px';
  schmutzig = true;
}
export function neuZeichnen() { schmutzig = true; }
/** Shader-Nachbearbeitung an/aus (Einstellung); liefert, ob sie wirklich läuft. */
export function shaderSetzen(an) { const ok = setzeNachbearbeitung(an, cv); schmutzig = true; return ok; }
export const skala = () => kamera.zoom * dpr;

export function weltZuSchirm(wx, wy) { const s = skala(); return [(wx - kamera.x) * s + cv.width / 2, (wy - kamera.y) * s + cv.height / 2]; }
export function schirmZuWelt(sx, sy) { const s = skala(); return [(sx * dpr - cv.width / 2) / s + kamera.x, (sy * dpr - cv.height / 2) / s + kamera.y]; }
export function feldBeiSchirm(sx, sy) { const [wx, wy] = schirmZuWelt(sx, sy); return feldUnter(wx, wy); }
export function zentriereAuf(i, sanft = false) {
  if (i == null || i < 0) return;
  if (ebeneVon(i) !== aktiveEbene()) { setzeEbene(ebeneVon(i)); sanft = false; }
  const [x, y] = feldMitte(i, R);
  if (sanft) { kameraZiel = { x, y, start: performance.now(), vx: kamera.x, vy: kamera.y }; } else { kamera.x = x; kamera.y = y; begrenzen(); }
  schmutzig = true;
}
let kameraZiel = null;
export function begrenzen() {
  kamera.x = Math.max(0, Math.min(weltB(), kamera.x));
  kamera.y = Math.max(0, Math.min(weltH(), kamera.y));
}
// Jede Ebene merkt sich ihre eigene Kameraposition; das All startet auf dem Mond.
const kameraJeEbene = [null, null];
beiEbenenwechsel((neu) => {
  kameraJeEbene[1 - neu] = { x: kamera.x, y: kamera.y };
  const k = kameraJeEbene[neu];
  if (k) { kamera.x = k.x; kamera.y = k.y; } else { kamera.x = weltB() * 0.25; kamera.y = weltH() * 0.5; }
  kameraZiel = null; sichtVersion = -1; begrenzen(); schmutzig = true;
});
export function zoomen(richtung, sx = innerWidth / 2, sy = innerHeight / 2) {
  const i = ZOOMSTUFEN.indexOf(kamera.zoom);
  const ni = Math.max(0, Math.min(ZOOMSTUFEN.length - 1, (i < 0 ? 3 : i) + richtung));
  zoomAuf(ZOOMSTUFEN[ni], sx, sy);
}
export function zoomAuf(z, sx, sy) {
  const [wx, wy] = schirmZuWelt(sx, sy);
  kamera.zoom = Math.max(0.5, Math.min(4, z));
  const [nx, ny] = schirmZuWelt(sx, sy);
  kamera.x += wx - nx; kamera.y += wy - ny;
  begrenzen(); schmutzig = true;
}
export function verschieben(dx, dy) { const s = kamera.zoom; kamera.x -= dx / s; kamera.y -= dy / s; begrenzen(); schmutzig = true; }

// ---------- Sicht (nur Darstellung; was gesendet wird, entscheidet der Server) ----------
function sichtBerechnen() {
  const s = new Set();
  const a = Z.ansicht; if (!a) return s;
  for (const e of Object.values(a.einheiten)) {
    if (e.volk !== Z.volk || e.in) continue;
    for (const i of umkreis(aktuellesFeld(e), e.sicht || 2)) s.add(i);
  }
  for (const st of Object.values(a.staedte)) {
    if (st.volk !== Z.volk) continue;
    for (const i of umkreis(st.feld, 2)) s.add(i);
    for (const i of st.gebiet || []) s.add(i);
  }
  for (const [i, f] of Object.entries(a.felder)) {
    if (!f.v || !VERBESSERUNG[f.v]?.sicht) continue;
    const st = stadt(f.s); if (!st || st.volk !== Z.volk) continue;
    for (const j of umkreis(+i, VERBESSERUNG[f.v].sicht)) s.add(j);
  }
  // Verbündete teilen ihre Sicht (der Server schickt schon alles, was sie sehen): ihre Einheiten und Städte decken mit auf
  for (const e of Object.values(a.einheiten)) if (e.volk !== Z.volk && a.diplomatie[e.volk]?.buendnis) for (const i of umkreis(aktuellesFeld(e), 2)) s.add(i);
  for (const st of Object.values(a.staedte)) if (st.volk !== Z.volk && a.diplomatie[st.volk]?.buendnis) for (const i of umkreis(st.feld, 2)) s.add(i);
  // Jede fremde Einheit, die der Server schickt, ist gerade sichtbar (z. B. weil ein Verbündeter, eine Botschaft oder ein Spion sie sieht)
  for (const e of Object.values(a.einheiten)) if (e.volk !== Z.volk && !e.in) s.add(aktuellesFeld(e));
  return s;
}
export function istSichtbar(i) { return sichtbar.has(i); }

// ---------- Hauptschleife ----------
function schleife(t) {
  requestAnimationFrame(schleife);
  if (document.hidden) return;
  if (kameraZiel) {
    const p = Math.min(1, (t - kameraZiel.start) / 350), e = 1 - Math.pow(1 - p, 3);
    kamera.x = kameraZiel.vx + (kameraZiel.x - kameraZiel.vx) * e; kamera.y = kameraZiel.vy + (kameraZiel.y - kameraZiel.vy) * e;
    if (p >= 1) kameraZiel = null;
    schmutzig = true;
  }
  const bewegt = Z.ansicht && Object.values(Z.ansicht.einheiten).some((e) => e.pfad && e.pfad.length);
  // Weit herausgezoomt sind kleine Animationen kaum zu sehen: im Ruhezustand seltener neu zeichnen (Kamerabewegung bleibt flüssig).
  const intervall = schmutzig || effekte.length || tote.length || kameraZiel ? 0 : AN.ruheIntervall(bewegt) * (kamera.zoom < 0.8 ? 3 : kamera.zoom < 1 ? 1.5 : 1);
  if (t - letzterFrame < intervall) return;
  letzterFrame = t;
  schmutzig = false;
  if (bewegt || sichtVersion < 0 || t - sichtVersion > 1000) { sichtbar = sichtBerechnen(); sichtVersion = t; }
  const t0 = performance.now();
  zeichne(t);
  if (chunksFehlen) schmutzig = true; // noch nicht gebaute Chunks im nächsten Bild nachholen
  if (Z.ansicht) { fertigeBilder = chunksFehlen ? 0 : fertigeBilder + 1; }
  const dauer = performance.now() - t0;
  leistung.ms = leistung.ms ? leistung.ms * 0.95 + dauer * 0.05 : dauer; leistung.bilder++;
  if (Z.ansicht) nachbearbeiten(cv, { zeitalter: Z.ansicht.du?.zeitalter || 0, ebene: aktiveEbene(), nacht: optionen.tagnacht && aktiveEbene() === 0 ? nachtAnteil() : 0, msBild: leistung.ms, beiAbschaltung: () => melde('shader_aus') });
}

function sichtbereich() {
  const [wx0, wy0] = schirmZuWelt(0, 0), [wx1, wy1] = schirmZuWelt(innerWidth, innerHeight);
  const E = EB();
  const z0 = Math.max(0, Math.floor(wy0 / ZEILE_H) - 2), z1 = Math.min(E.hoehe - 1, Math.ceil(wy1 / ZEILE_H) + 2);
  const s0 = Math.max(0, Math.floor(wx0 / FELD_B) - 2), s1 = Math.min(E.breite - 1, Math.ceil(wx1 / FELD_B) + 1);
  return { wx0, wy0, wx1, wy1, z0, z1, s0, s1 };
}

let chunksFehlen = false, chunksFehltenZuletzt = false, fertigeBilder = 0;
/** Ist die Karte fertig gezeichnet (alle sichtbaren Chunks gebaut, einige Bilder in Folge)? Für den Ladebildschirm. */
export function istBereit() { return fertigeBilder >= 3; }
function ersatzChunks(liste, s) {
  const k = karte();
  for (const [cx, cy] of liste) {
    const wx0 = cx * CHUNK_GROESSE, wy0 = cy * CHUNK_GROESSE;
    const sp0 = Math.max(0, Math.floor(wx0 / FELD_B) - 1), sp1 = Math.min(EB().breite - 1, Math.ceil((wx0 + CHUNK_GROESSE) / FELD_B));
    const z0 = Math.max(0, Math.floor(wy0 / ZEILE_H) - 1), z1 = Math.min(EB().hoehe - 1, Math.ceil((wy0 + CHUNK_GROESSE) / ZEILE_H));
    ctx.save(); const [ax, ay] = weltZuSchirm(wx0, wy0), [bx, by] = weltZuSchirm(wx0 + CHUNK_GROESSE, wy0 + CHUNK_GROESSE);
    ctx.beginPath(); ctx.rect(Math.round(ax), Math.round(ay), Math.round(bx) - Math.round(ax), Math.round(by) - Math.round(ay)); ctx.clip();
    for (let z = z0; z <= z1; z++) for (let sp = sp0; sp <= sp1; sp++) {
      const i = idxE(aktiveEbene(), sp, z);
      if (!erkundet(i)) continue;
      const [mx, my] = feldMitte(i, R);
      stempeln(hexStempel(s, 1.06, gelaendeFarbe(k.gelaende[i])), mx, my);
    }
    ctx.restore();
  }
}
// Im Hintergrund (Leerlaufzeit des Browsers) alle erkundeten Chunks in halber Auflösung vorbauen: Herauszoomen ist dann sofort fertig.
let vorbauFuer = null, vorbauListe = [];
function vorbauenPruefen() {
  const schl = aktiveEbene() + ':' + (Z.ansicht ? 1 : 0);
  if (schl === vorbauFuer || !Z.ansicht) return;
  vorbauFuer = schl;
  const n = Math.ceil(weltB() / CHUNK_GROESSE), m = Math.ceil(weltH() / CHUNK_GROESSE);
  vorbauListe = [];
  for (let cy = 0; cy < m; cy++) for (let cx = 0; cx < n; cx++) vorbauListe.push([cx, cy]);
  const kx = kamera.x / CHUNK_GROESSE, ky = kamera.y / CHUNK_GROESSE;
  vorbauListe.sort((a, b) => Math.hypot(b[0] - kx, b[1] - ky) - Math.hypot(a[0] - kx, a[1] - ky)); // nächste zuletzt (pop)
  const leer = window.requestIdleCallback || ((f) => setTimeout(() => f({ timeRemaining: () => 8 }), 50));
  const schritt = (frist) => {
    if (vorbauFuer !== schl) return;
    while (vorbauListe.length && frist.timeRemaining() > 3) {
      const [cx, cy] = vorbauListe.pop();
      if (aktiveEbene() === 0 && !chunkHatErkundetes(cx, cy)) continue;
      if (!chunkKleinVorhanden(cx, cy)) chunkCanvas(cx, cy, 2, true);
    }
    if (vorbauListe.length) leer(schritt);
  };
  leer(schritt);
}
function zeichne(t) {
  chunksFehlen = false;
  const s = skala();
  AN.kontext(ctx);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#0b0d14'; ctx.fillRect(0, 0, cv.width, cv.height);
  if (!Z.ansicht) return;
  const b = sichtbereich();
  // 1) Gelände-Chunks
  const rand = aktiveEbene() === 1 ? -3 : 0; // im All auch links und oben vom Kartenrand zeichnen (Erde, Sterne)
  const c0 = Math.max(rand, Math.floor(b.wx0 / CHUNK_GROESSE)), c1 = Math.floor(b.wx1 / CHUNK_GROESSE);
  const r0 = Math.max(rand, Math.floor(b.wy0 / CHUNK_GROESSE)), r1 = Math.floor(b.wy1 / CHUNK_GROESSE);
  // Weit herausgezoomt (ein Weltpixel kleiner als ein Bildschirmpixel) reichen halb aufgelöste Chunks.
  // Neue Chunks werden nur bis zu einem Zeitbudget je Bild gebaut, der Rest in den folgenden Bildern (kein Einfrieren).
  const stufe = s <= 0.75 ? 2 : 1;
  bauBudget(chunksFehltenZuletzt ? 28 : 10, stufe === 1 ? (c1 - c0 + 1) * (r1 - r0 + 1) : 0);
  const fehlend = [];
  for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) {
    if (cx * CHUNK_GROESSE > weltB() || cy * CHUNK_GROESSE > weltH()) continue;
    if (aktiveEbene() === 0 && !chunkHatErkundetes(cx, cy)) continue;
    const bild = chunkCanvas(cx, cy, stufe) || (stufe === 1 ? chunkKleinVorhanden(cx, cy) : null);
    if (!bild) { chunksFehlen = true; fehlend.push([cx, cy]); continue; }
    const [x0, y0] = weltZuSchirm(cx * CHUNK_GROESSE, cy * CHUNK_GROESSE);
    const [x1, y1] = weltZuSchirm((cx + 1) * CHUNK_GROESSE, (cy + 1) * CHUNK_GROESSE);
    ctx.drawImage(bild, Math.round(x0), Math.round(y0), Math.round(x1) - Math.round(x0), Math.round(y1) - Math.round(y0));
  }
  // Noch nicht gebaute Chunks: grobes Ersatzbild aus einfarbigen Sechsecken je Gelände, bis der Chunk fertig ist
  if (fehlend.length) ersatzChunks(fehlend, s);
  chunksFehltenZuletzt = fehlend.length > 0;
  vorbauenPruefen();
  // 1b) Wasser in Bewegung (Wellen, Brandung)
  zeichneWasser(ctx, b, s, cv.width / 2 - kamera.x * s, cv.height / 2 - kamera.y * s, t, aktiveEbene(), erkundet, kamera.zoom);
  const k = karte();
  const a = Z.ansicht;
  // Positionen der Einheiten je Feld
  const proFeld = new Map();
  for (const e of Object.values(a.einheiten)) {
    if (e.in) continue;
    const f = aktuellesFeld(e);
    if (!erkundet(f)) continue;
    if (!proFeld.has(f)) proFeld.set(f, []);
    proFeld.get(f).push(e);
  }
  const staedteAuf = new Map(); for (const st of Object.values(a.staedte)) staedteAuf.set(st.feld, st);
  // Eigene Spione in Städten (Marke am Stadtbanner)
  spionOrte = new Map();
  for (const e of Object.values(a.einheiten)) if (e.volk === Z.volk && e.spion && (e.spion.phase === 'vor_ort' || e.spion.phase === 'mission')) spionOrte.set(e.spion.stadt, e.spion.phase === 'mission' || spionOrte.get(e.spion.stadt) === true);
  const lagerAuf = new Map(); for (const l of Object.values(a.lager || {})) lagerAuf.set(l.feld, l);
  const forscht = a.du?.forschung?.erforscht || {};
  const za = a.du?.zeitalter || 0;
  const anim = Math.floor(t / 600);
  // Naturwunder: Feld -> Naturwunder; gezeichnet wird beim untersten Feld (richtige Überdeckung)
  const nwAuf = new Map();
  for (const nw of a.welt?.naturwunder || []) for (const i of nw.felder) nwAuf.set(i, nw);
  // 2) Wege (unter allem), pixelgenau mit Kurven
  zeichneWege(ctx, b, weltZuSchirm);
  // 3) Grenzen (und Kartenansicht "Religion")
  if (FUNKTIONEN.religion && overlay.linse === 'religion') zeichneReligionsLinse(b, s);
  zeichneGrenzen(b, s);
  // 4) zeilenweise: Verbesserungen, Deko, Rohstoffe, Städte, Einheiten
  for (let z = b.z0; z <= b.z1; z++) {
    for (let sp = b.s0; sp <= b.s1; sp++) {
      const i = idxE(aktiveEbene(), sp, z);
      if (!erkundet(i)) continue;
      const [mx, my] = feldMitte(i, R);
      const [x, y] = weltZuSchirm(mx, my);
      const g = GELAENDE[k.gelaende[i]];
      const f = a.felder[i];
      const st = staedteAuf.get(i);
      const nw = nwAuf.get(i);
      if (nw) {
        if (i === nw.felder[nw.felder.length - 1]) zeichneNaturwunder(nw, s, t);
        const es0 = proFeld.get(i); if (es0) zeichneEinheiten(es0, i, s, t);
        continue;
      }
      if (f && (f.d || f.db) && !st) { // Distrikt bzw. Distrikt-Baustelle
        const besitzer = stadt(f.s)?.volk;
        const ds = f.d ? sprite('distrikt', f.d, { zeitalter: volk(besitzer)?.zeitalter ?? 0, farbe: volkFarbe(besitzer) }) : sprite('distrikt', 'baustelle', { zeitalter: volk(besitzer)?.zeitalter ?? 0, farbe: volkFarbe(besitzer) });
        if (ds) male(ds, x - 32 * s, y - 44 * s, s, f.pl ? 0.55 : 1);
        if (ds && !f.d) kranAnimation(volk(besitzer)?.zeitalter ?? 0, x - 32 * s, y - 44 * s, s, t, i);
        if (f.pl && f.d) { const rs = sprite('deko', 'ruine', { variante: 0 }); if (rs) male(rs, x - 24 * s, y - 24 * s, s, 0.8); }
        const es2 = proFeld.get(i); if (es2 && (sichtbar.has(i) || es2.some((e) => e.volk === Z.volk))) zeichneEinheiten(es2, i, s, t);
        continue;
      }
      if (f && (f.wu || f.wb) && !st) { zeichneWunderFeld(f, x, y, s, t); const es1 = proFeld.get(i); if (es1 && (sichtbar.has(i) || es1.some((e) => e.volk === Z.volk))) zeichneEinheiten(es1, i, s, t); continue; }
      if (f && f.v && !st) {
        const sp2 = sprite('verbesserung', f.v, { farbe: volkFarbe(stadt(f.s)?.volk) });
        if (sp2) male(sp2, x - 24 * s, y - 20 * s, s, f.pl ? 0.5 : 1);
        if (sp2 && !f.pl) AN.zeichneVerbesserungAnim(VERBESSERUNG[f.v]?.kette, x - 24 * s, y - 20 * s, s, t, i);
      }
      if (!st && hatSprite('deko', g.id) && !(f && f.v && ((DEKO_WEG.has(f.v) && g.hoehe < 3) || VERBESSERUNG[f.v]?.raum))) {
        const d = sprite('deko', g.id, { variante: k.variante[i] });
        if (d) male(d, x - 24 * s, y - 26 * s, s);
      }
      // Rohstoff (strategische erst mit Forschung)
      const rn = k.rohstoff[i];
      if (rn && !st) {
        const r = ROHSTOFFE[rn - 1];
        if (!r.sichtbar_durch || forscht[r.sichtbar_durch]) {
          if (r.tier && kamera.zoom >= 1) {
            const ts = sprite('tier', r.tier);
            if (ts) { const wipp = (hash01(i, anim) > 0.85 ? 1 : 0); male(ts, x - 4 * s - (ts.width / 2) * s + wipp * s, y - ts.height * s + 4 * s, s); }
          }
          const rs = sprite('rohstoff', r.id);
          if (rs) male(rs, x + 7 * s, y + 1 * s, s);
        }
      }
      if (f && f.fo > serverJetzt()) { const fo = sprite('deko', 'fallout', { variante: anim % 2 }); if (fo) male(fo, x - 24 * s, y - 26 * s, s, 0.8); }
      const lg = lagerAuf.get(i);
      if (lg) { const ls = sprite('deko', 'barbarenlager', { variante: anim % 2 }); if (ls) male(ls, x - 24 * s, y - 28 * s, s); }
      if (st) zeichneStadt(st, x, y, s, t);
      const es = proFeld.get(i);
      if (es && (sichtbar.has(i) || es.some((e) => e.volk === Z.volk))) zeichneEinheiten(es, i, s, t);
    }
  }
  // 5) Nebel
  zeichneNebel(b, s);
  // 6) Hervorhebungen und Pfade
  zeichneOverlay(s, t);
  // 7) Effekte
  zeichneEffekte(s, t);
  // 8) Namen der Städte oben drauf
  for (const st of Object.values(a.staedte)) {
    if (!erkundet(st.feld) || ebeneVon(st.feld) !== aktiveEbene()) continue;
    const [mx, my] = feldMitte(st.feld, R);
    if (mx < b.wx0 - 100 || mx > b.wx1 + 100 || my < b.wy0 - 60 || my > b.wy1 + 60) continue;
    const [x, y] = weltZuSchirm(mx, my);
    stadtBanner(st, x, y - 40 * s, s);
  }
  // 9) Tag/Nacht und Wetter
  if (aktiveEbene() === 0) { // im All gibt es weder Tageszeit noch Wetter
    if (optionen.tagnacht) zeichneTageszeit(t);
    if (optionen.wetter) zeichneWetter(t);
  }
}

/** Verbesserungen, unter denen keine Gelände-Deko gezeichnet wird (sonst verdeckt die Deko sie). Weltraum-Verbesserungen immer. */
const DEKO_WEG = new Set(['farm', 'bewaesserte_farm', 'windrad_farm', 'mechanisierte_farm', 'holzfaellerlager', 'saegewerk', 'mine', 'tiefe_mine', 'industriemine', 'robotermine', 'steinbruch', 'grosser_steinbruch']);

/** Naturwunder über seinen Feldern (Schwerpunkt), mit Animationsphase aus dem gemeinsamen Takt. */
function zeichneNaturwunder(nw, s, t) {
  let sx = 0, sy = 0, maxY = -Infinity;
  for (const i of nw.felder) { const [mx, my] = feldMitte(i, R); sx += mx; sy += my; maxY = Math.max(maxY, my); }
  sx /= nw.felder.length; sy /= nw.felder.length;
  const bild = sprite('naturwunder', nw.id, { variante: Math.floor(t / 450) % 4 });
  if (!bild) return;
  const [x, y] = weltZuSchirm(sx, (sy + maxY) / 2);
  male(bild, x - (bild.width / 2) * s, y - bild.height * 0.8 * s, s); // animiert über den gemeinsamen Takt der Hauptschleife
  AN.zeichneNaturwunderAnim(x - (bild.width / 2) * s, y - bild.height * 0.8 * s, bild.width * s, bild.height * s, s, t, nw.id);
}

/** Kran der Baustelle (Distrikte, Weltwunder): Seil hebt und senkt die Last, die Last pendelt leicht;
 *  beim Holzkran dreht sich das Tretrad, beim Turmdrehkran fährt die Laufkatze am Ausleger. Koordinaten in Sprite-Pixeln (64x56). */
function kranAnimation(z, x0, y0, s, t, saat) {
  const p = Math.max(1, Math.round(s));
  const px = (x, y, c, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x0 + x * s), Math.round(y0 + y * s), Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s))); };
  const ph = (t / (z <= 3 ? 4200 : 9000) + hash01(Math.round(saat) & 1023, 7)) % 1; // Turmdrehkran gemächlicher
  const hub = 0.5 - 0.5 * Math.cos(ph * Math.PI * 2);           // 0 oben ... 1 unten
  const pendel = Math.round(Math.sin(t / (z <= 3 ? 650 : 1300) + saat) * 0.8);
  if (z <= 3) { // Tretradkran aus Holz
    const len = 3 + Math.round(hub * 7);
    for (let j = 0; j < len; j++) px(46, 25 + j, '#d8d0bc');
    px(45 + pendel, 25 + len, '#b4aea2', 3, 2); px(45 + pendel, 25 + len, '#d4cec2', 3, 1);
    const w = t / 500; // Speichen des Tretrads
    for (const a of [w, w + Math.PI / 2]) for (let r = -2; r <= 2; r++) px(38 + Math.round(Math.cos(a) * r), 40 + Math.round(Math.sin(a) * r), '#b07a42');
    return;
  }
  const kx = 32 + Math.round(Math.sin(ph * Math.PI * 2 + 1) * 4); // Laufkatze
  px(kx - 1, 21, '#3a3e42', 3, 1);
  const len = 2 + Math.round(hub * 9);
  for (let j = 0; j < len; j++) px(kx, 22 + j, '#3a3e42');
  const last = z >= 7 ? '#d8dce4' : '#9c4a32';
  px(kx - 1 + pendel, 22 + len, last, 3, 2); px(kx - 1 + pendel, 22 + len, '#e8e8e8', 3, 1);
  void p;
}

/** Weltwunder auf seinem Feld; während des Baus ein Gerüst um ein halb durchsichtiges Modell. */
function zeichneWunderFeld(f, x, y, s, t) {
  const id = f.wu || f.wb;
  // Neues Format (64x56, wie Distrikte): auf dem Feld wie ein Bezirk, mit Fahne in der Farbe des Besitzers
  const besitzer = stadt(f.s)?.volk;
  const bild = sprite('wunder', id, { farbe: volkFarbe(besitzer) });
  if (!bild) return;
  if (bild.height === 56) {
    if (f.wu) { male(bild, x - 32 * s, y - 44 * s, s); AN.zeichneWunderAnim(id, x - 20 * s, y - 30 * s, 40 * s, 24 * s, s, t, WUNDER_NACH_ID[id]?.zeitalter || 0); return; }
    male(bild, x - 32 * s, y - 44 * s, s, 0.45);
    const bs = sprite('distrikt', 'baustelle', { zeitalter: volk(besitzer)?.zeitalter ?? 0, farbe: volkFarbe(besitzer) });
    if (bs) { male(bs, x - 32 * s, y - 44 * s, s, 0.85); kranAnimation(volk(besitzer)?.zeitalter ?? 0, x - 32 * s, y - 44 * s, s, t, x); }
    return;
  }
  const breite = 56 * s, hoehe = bild.height / bild.width * breite;
  const x0 = x - breite / 2, y0 = y + 10 * s - hoehe;
  if (f.wu) { ctx.drawImage(bild, Math.round(x0), Math.round(y0), Math.round(breite), Math.round(hoehe)); AN.zeichneWunderAnim(id, x0, y0, breite, hoehe, s, t, WUNDER_NACH_ID[id]?.zeitalter || 0); return; }
  ctx.globalAlpha = 0.45; ctx.drawImage(bild, Math.round(x0), Math.round(y0), Math.round(breite), Math.round(hoehe)); ctx.globalAlpha = 1;
  // Baugerüst: senkrechte Stangen und Querbalken in Holzfarben, ein Kran mit pendelndem Haken
  const p = Math.max(1, Math.round(s));
  ctx.fillStyle = '#8a6a3c';
  for (let k = 0; k <= 4; k++) ctx.fillRect(Math.round(x0 + k * breite / 4), Math.round(y0 + hoehe * 0.35), p, Math.round(hoehe * 0.65));
  for (let k = 1; k <= 3; k++) ctx.fillRect(Math.round(x0), Math.round(y0 + hoehe * (0.35 + k * 0.16)), Math.round(breite), p);
  ctx.fillStyle = '#c9a24a';
  const kx = Math.round(x0 + breite * 0.85), ky = Math.round(y0 + hoehe * 0.05);
  ctx.fillRect(kx, ky, p, Math.round(hoehe * 0.95)); ctx.fillRect(Math.round(x0 + breite * 0.35), ky, Math.round(breite * 0.55), p);
  const pendel = Math.round(Math.sin(t / 700) * 3 * s);
  ctx.fillStyle = '#3a3a3a'; ctx.fillRect(Math.round(x0 + breite * 0.5) + pendel, ky, p, Math.round(hoehe * 0.25));
}

function chunkHatErkundetes(cx, cy) {
  // grobe Prüfung über Stichproben der Felder im Chunk
  const x0 = cx * CHUNK_GROESSE, y0 = cy * CHUNK_GROESSE;
  for (let yy = 0; yy <= CHUNK_GROESSE; yy += 24) for (let xx = 0; xx <= CHUNK_GROESSE; xx += 24) { const i = feldUnter(x0 + xx, y0 + yy); if (i >= 0 && erkundet(i)) return true; }
  return false;
}

function male(bild, x, y, s, alpha = 1) {
  if (alpha !== 1) ctx.globalAlpha = alpha;
  ctx.drawImage(bild, Math.round(x), Math.round(y), Math.round(bild.width * s), Math.round(bild.height * s));
  if (alpha !== 1) ctx.globalAlpha = 1;
}

export function volkFarbe(vid) { return volk(vid)?.farbe || '#888888'; }

// ---------- Wege ----------
function dickeLinie(x0, y0, x1, y1, w, farbe) { ctx.strokeStyle = farbe; ctx.lineWidth = w; ctx.lineCap = 'square'; ctx.beginPath(); ctx.moveTo(Math.round(x0), Math.round(y0)); ctx.lineTo(Math.round(x1), Math.round(y1)); ctx.stroke(); }

// ---------- Grenzen ----------
const ECKEN = [];
for (let r = 0; r < 6; r++) {
  // Kante zum Nachbarn in Richtung r liegt zwischen den Ecken bei Winkel 30°-60r ± 30°
  const w = -r * 60;
  const a1 = (w - 30) * Math.PI / 180, a2 = (w + 30) * Math.PI / 180;
  ECKEN.push([[Math.cos(a1) * R, Math.sin(a1) * R * STAUCHUNG], [Math.cos(a2) * R, Math.sin(a2) * R * STAUCHUNG]]);
}
function eckenRichtig() {
  // Richtungen: 0 O, 1 NO, 2 NW, 3 W, 4 SW, 5 SO  (Spitze oben: Kanten bei 0°, 60°, 120°, ...)
}
/** Kartenansicht Religion: jedes Stadtgebiet in der Farbe seiner Mehrheitsreligion (ohne Mehrheit grau gerastert). */
function zeichneReligionsLinse(b, s) {
  const a = Z.ansicht;
  const farbeVon = new Map();
  for (const st of Object.values(a.staedte)) {
    let best = null, ba = 0;
    for (const [rid, x] of Object.entries(st.glauben || {})) if (x > ba) { ba = x; best = rid; }
    farbeVon.set(st.id, ba >= RELIGION_REGELN.mehrheit ? RELIGION[best]?.farbe : null);
  }
  for (let z = b.z0; z <= b.z1; z++) for (let sp = b.s0; sp <= b.s1; sp++) {
    const i = idxE(aktiveEbene(), sp, z);
    const f = a.felder[i];
    if (!f || !f.s || !erkundet(i)) continue;
    const farbe = farbeVon.get(f.s);
    const [mx, my] = feldMitte(i, R);
    ctx.fillStyle = farbe || 'rgba(120,120,140,0.25)';
    ctx.globalAlpha = farbe ? 0.42 : 1;
    hexPfad(mx, my, s, 0.98); ctx.fill();
    ctx.globalAlpha = 1;
  }
}

// Grenzen im Civ-Stil als Pixelart: kräftige Linie in Volksfarbe mit dunklem Rand, nach innen ein gestufter Farbschimmer.
// Offene Grenzen (mit dir) sind gestrichelt. Alles auf das Pixelraster der Karte (p = ein Kunst-Pixel) gerastert.
/** Ellipse auf dem Pixelraster (rx, ry in Kunst-Pixeln). dicke 0 = gefüllt, sonst Ring dieser Stärke. */
function pixelEllipse(cx, cy, rx, ry, p, dicke) {
  for (let dy = -ry; dy <= ry; dy++) {
    const wo = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy / (ry + 0.5)) ** 2)));
    const y = cy + dy * p;
    if (!dicke || Math.abs(dy) > ry - dicke) { ctx.fillRect(cx - wo * p, y, (2 * wo + 1) * p, p); continue; }
    const ri = rx - dicke, rj = ry - dicke;
    const wi = Math.round(ri * Math.sqrt(Math.max(0, 1 - (dy / (rj + 0.5)) ** 2)));
    const breite = Math.max(1, wo - wi);
    ctx.fillRect(cx - wo * p, y, breite * p, p);
    ctx.fillRect(cx + (wo - breite + 1) * p, y, breite * p, p);
  }
}
function pixelLinie(x0, y0, x1, y1, p, dicke, strich) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / p));
  const h = Math.floor(dicke / 2) * p;
  let lx = null, ly = null;
  for (let k = 0; k <= n; k++) {
    if (strich && k % (strich * 3) >= strich) continue; // Strich, dann doppelt so lange Lücke
    const x = Math.round((x0 + (x1 - x0) * k / n) / p) * p, y = Math.round((y0 + (y1 - y0) * k / n) / p) * p;
    if (x === lx && y === ly) continue;
    lx = x; ly = y;
    ctx.fillRect(x - h, y - h, dicke * p, dicke * p);
  }
}
function zeichneGrenzen(b, s) {
  const a = Z.ansicht;
  const p = Math.max(1, Math.round(s));
  const kanten = [];
  for (let z = b.z0; z <= b.z1; z++) for (let sp = b.s0; sp <= b.s1; sp++) {
    const i = idxE(aktiveEbene(), sp, z);
    const f = a.felder[i];
    if (!f || !f.s || !erkundet(i)) continue;
    const st = a.staedte[f.s]; if (!st) continue;
    const besitzer = st.volk;
    const [mx, my] = feldMitte(i, R);
    for (let r = 0; r < 6; r++) {
      const n = nachbar(i, r);
      const fn = n >= 0 ? a.felder[n] : null;
      const bn = fn && fn.s ? a.staedte[fn.s]?.volk : null;
      if (bn === besitzer) continue;
      const [e1, e2] = kantenEcken(r);
      kanten.push({ mx, my, e1, e2, farbe: volkFarbe(besitzer), offen: besitzer !== Z.volk && !!a.diplomatie?.[besitzer]?.offene_grenzen });
    }
  }
  const punkt = (k, f) => weltZuSchirm(k.mx + k.e1[0] * f, k.my + k.e1[1] * f).concat(weltZuSchirm(k.mx + k.e2[0] * f, k.my + k.e2[1] * f));
  // 1) Schimmer nach innen: zwei Stufen, außen kräftiger
  for (const [f, al] of [[0.8, 0.32], [0.7, 0.16]]) {
    ctx.globalAlpha = al;
    for (const k of kanten) { if (k.offen && f < 0.75) continue; ctx.fillStyle = k.farbe; const [x1, y1, x2, y2] = punkt(k, f); pixelLinie(x1, y1, x2, y2, p, 4, 0); }
  }
  ctx.globalAlpha = 1;
  // 2) dunkler Rand, 3) Linie in Volksfarbe (offene Grenzen gestrichelt)
  for (const k of kanten) { ctx.fillStyle = 'rgba(11,13,20,0.85)'; const [x1, y1, x2, y2] = punkt(k, 0.9); pixelLinie(x1, y1, x2, y2, p, 4, k.offen ? 3 : 0); }
  for (const k of kanten) { ctx.fillStyle = k.farbe; const [x1, y1, x2, y2] = punkt(k, 0.9); pixelLinie(x1, y1, x2, y2, p, 2, k.offen ? 3 : 0); }
}
/** Die beiden Ecken der Kante in Richtung r (Spitze oben, Richtungen O, NO, NW, W, SW, SO). */
function kantenEcken(r) {
  // Ecken eines Hexagons mit Spitze oben liegen bei 30°, 90°, 150°, ... (mathematisch, y nach oben)
  const winkel = [[-30, 30], [30, 90], [90, 150], [150, 210], [210, 270], [270, 330]][r];
  return winkel.map((w) => { const a = w * Math.PI / 180; return [Math.cos(a) * R, -Math.sin(a) * R * STAUCHUNG]; });
}

// ---------- Nebel ----------
function hexPfad(mx, my, s, f = 1) {
  ctx.beginPath();
  for (let r = 0; r < 6; r++) {
    const a = (30 + r * 60) * Math.PI / 180;
    const [x, y] = weltZuSchirm(mx + Math.cos(a) * R * f, my - Math.sin(a) * R * STAUCHUNG * f);
    if (r === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}
/** Gefülltes Sechseck als kleines Bild, je Größe, Faktor und Farbe einmal gebaut. drawImage ist viel billiger als ein
 *  Pfad-fill() je Feld – wichtig beim Herauszoomen, wo tausende Nebelfelder zu sehen sind. */
const stempelCache = new Map();
function hexStempel(s, f, farbe) {
  const k = s.toFixed(3) + '|' + f + '|' + farbe;
  let c = stempelCache.get(k);
  if (c) return c;
  if (stempelCache.size > 160) stempelCache.clear();
  const rx = R * f * s, ry = R * STAUCHUNG * f * s;
  const w = Math.ceil(rx * 2) + 2, h = Math.ceil(ry * 2) + 2;
  c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = farbe; g.beginPath();
  for (let r = 0; r < 6; r++) {
    const a = (30 + r * 60) * Math.PI / 180;
    const x = w / 2 + Math.cos(a) * rx, y = h / 2 - Math.sin(a) * ry;
    if (r === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.closePath(); g.fill();
  stempelCache.set(k, c);
  return c;
}
function stempeln(bild, mx, my) {
  const [x, y] = weltZuSchirm(mx, my);
  ctx.drawImage(bild, Math.round(x - bild.width / 2), Math.round(y - bild.height / 2));
}
// Nebel ändert sich selten: als Ebene zwischenspeichern und nur neu zeichnen, wenn Kamera, Erkundung oder Sicht sich ändern.
let nebelEbene = null, nebelSchluessel = '';
function nebelPruefsumme() {
  let a = 0; const n = Z.nebel; for (let i = 0; i < n.length; i++) a = (a * 31 + n[i]) | 0;
  let b = sichtbar.size; for (const i of sichtbar) b = (b + i * 2654435761) | 0;
  return a + ':' + b;
}
function zeichneNebel(b, s) {
  const schluessel = [cv.width, cv.height, kamera.x, kamera.y, s, aktiveEbene(), nebelPruefsumme()].join('|');
  if (!nebelEbene || nebelEbene.width !== cv.width || nebelEbene.height !== cv.height) { nebelEbene = document.createElement('canvas'); nebelEbene.width = cv.width; nebelEbene.height = cv.height; nebelSchluessel = ''; }
  if (schluessel !== nebelSchluessel) {
    nebelSchluessel = schluessel;
    const haupt = ctx; ctx = nebelEbene.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    try { zeichneNebelDirekt(b, s); } finally { ctx = haupt; }
  }
  ctx.drawImage(nebelEbene, 0, 0);
}
function zeichneNebelDirekt(b, s) {
  // Erst die "erkundet, aber nicht in Sicht"-Felder deckend und überlappend (keine Fugen), dann die ganze Schicht auf 42 % Deckkraft;
  // danach Unerkundetes deckend und der weiche Rand darüber.
  const grau = hexStempel(s, 1.06, 'rgb(14,18,32)'), dunkel = hexStempel(s, 1.04, '#0b0d14'), rand = hexStempel(s, 1.25, 'rgba(11,13,20,0.55)');
  const unerkundet = [];
  for (let z = b.z0; z <= b.z1; z++) for (let sp = b.s0; sp <= b.s1; sp++) {
    const i = idxE(aktiveEbene(), sp, z);
    if (!erkundet(i)) unerkundet.push(i);
    else if (!sichtbar.has(i)) { const [mx, my] = feldMitte(i, R); stempeln(grau, mx, my); }
  }
  ctx.globalCompositeOperation = 'destination-in'; ctx.fillStyle = 'rgba(0,0,0,0.42)'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.globalCompositeOperation = 'source-over';
  for (const i of unerkundet) { const [mx, my] = feldMitte(i, R); stempeln(dunkel, mx, my); }
  for (const i of unerkundet) {
    for (let r = 0; r < 6; r++) { const n = nachbar(i, r); if (n >= 0 && erkundet(n)) { const [mx, my] = feldMitte(i, R); stempeln(rand, mx, my); break; } }
  }
}

// ---------- Städte ----------
function groesseStufe(bev) { return bev >= 10 ? 3 : bev >= 4 ? 2 : 1; }
function zeichneStadt(st, x, y, s, t) {
  const v = volk(st.volk);
  const farbe = volkFarbe(st.volk);
  const za = st.zeitalter ?? v?.zeitalter ?? 0;
  const kolonie = ebeneVon(st.feld) === 1 && hatSprite('stadt', 'kolonie'); // Kolonien im All: Kuppelstädte
  // Stadtstaaten sehen aus wie normale Städte ihres Zeitalters
  const sp = kolonie ? sprite('stadt', 'kolonie', { farbe, zeitalter: za, groesse: groesseStufe(st.bev) }) : sprite('stadt', 'stadt', { farbe, zeitalter: za, groesse: groesseStufe(st.bev) });
  if (st.zerstoert_bis && st.zerstoert_bis > serverJetzt()) { const r = sprite('deko', 'ruine', { variante: 0 }); if (r) male(r, x - 24 * s, y - 24 * s, s); }
  if (sp) male(sp, x - 32 * s, y - 44 * s, s);
  if (st.mauer) { const m = sprite('stadt', 'mauer', { farbe, zeitalter: st.mauer - 1 }); if (m) male(m, x - 32 * s, y - 44 * s, s); }
  // Leben in der Stadt: Rauch, Lichter bei Nacht, Leute, Fahne, Hafen
  if (sp && !kolonie) AN.zeichneStadtAnim(st, x - 32 * s, y - 44 * s, s, t, { farbe, wetter: optionen.wetter && ebeneVon(st.feld) === 0, nacht: optionen.tagnacht && ebeneVon(st.feld) === 0 ? nachtAnteil() : 0, hafen: !!st.distrikte?.hafen });
  else if (za >= 4 && optionen.wetter && ebeneVon(st.feld) === 0 && AN.bewegung()) {
    const p = (t / 1400) % 1;
    ctx.fillStyle = `rgba(140,140,140,${0.5 * (1 - p)})`;
    ctx.fillRect(Math.round(x + 8 * s), Math.round(y - (40 + p * 14) * s), Math.round(3 * s), Math.round(3 * s));
  }
}
let spionOrte = new Map();
// Stadt-Banner wie in Civilization: Einwohner (mit Wachstumsbalken), Religion, Name, darüber Lebenspunkte und Stärke,
// rechts der laufende Bau (Symbol mit Fortschrittsring; eigene Städte). Fremde Städte zeigen nur, was man sehen darf.
function bannerBild(bild, x, y, g) { if (!bild) return; const was = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.drawImage(bild, Math.round(x), Math.round(y), g, g); ctx.imageSmoothingEnabled = was; }
function stadtMehrheit(st) {
  if (!FUNKTIONEN.religion) return null;
  if (st.mehrheit !== undefined) return st.mehrheit;
  let best = null, ba = 0;
  for (const [rid, x] of Object.entries(st.glauben || {})) if (x > ba) { ba = x; best = rid; }
  return ba >= RELIGION_REGELN.mehrheit ? best : null;
}
function stadtBanner(st, x, y, s) {
  const v = volk(st.volk);
  const farbe = volkFarbe(st.volk);
  const gr = Math.max(1, Math.round(Math.min(s, 3 * (window.devicePixelRatio || 1))));
  const schrift = Math.round(8 * gr);
  ctx.font = `700 ${schrift}px Zahlen, Silkscreen, monospace`;
  const name = st.name + (st.hauptstadt ? ' ★' : '');
  const rel = stadtMehrheit(st);
  const relB = rel ? 11 * gr : 0;
  const w = Math.ceil(ctx.measureText(name).width) + 22 * gr + relB;
  const h = 12 * gr;
  const bx = Math.round(x - w / 2), by = Math.round(y - h);
  ctx.fillStyle = 'rgba(11,13,20,0.85)'; ctx.fillRect(bx - gr, by - gr, w + 2 * gr, h + 2 * gr);
  ctx.fillStyle = farbe; ctx.fillRect(bx, by, w, h);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(bx, by + h - 2 * gr, w, 2 * gr);
  // Einwohner-Kästchen, darunter (eigene Städte) der Wachstumsbalken
  ctx.fillStyle = '#0b0d14'; ctx.fillRect(bx, by, 16 * gr, h);
  ctx.fillStyle = '#f0ead6'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  ctx.fillText(String(st.bev), bx + 8 * gr, by + h / 2 - gr * 0.5);
  if (st.eigen && st.bedarf) {
    const anteil = Math.max(0, Math.min(1, (st.nahrung || 0) / st.bedarf));
    ctx.fillStyle = '#2a2e3d'; ctx.fillRect(bx + gr, by + h - 2 * gr, 14 * gr, gr);
    ctx.fillStyle = '#7ed957'; ctx.fillRect(bx + gr, by + h - 2 * gr, Math.round(14 * gr * anteil), gr);
  }
  // Mehrheitsreligion: eigenes Symbol der Religion auf dunklem Feld, unten ein Streifen in der Religionsfarbe
  if (rel) {
    const rx = bx + 16 * gr, ry = by;
    ctx.fillStyle = '#0b0d14'; ctx.fillRect(rx, ry, 11 * gr, h);
    bannerBild(sprite('ui', RELIGION[rel]?.symbol || 'religion'), rx + gr, ry + gr, 9 * gr);
    ctx.fillStyle = RELIGION[rel]?.farbe || '#c9c9c9'; ctx.fillRect(rx, ry + h - 2 * gr, 11 * gr, 2 * gr);
  }
  ctx.fillStyle = hellGenug(farbe) ? '#11131a' : '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText(name, bx + 19 * gr + relB, by + h / 2 + gr * 0.5);
  // Darüber: Stärke (Schild) und Lebenspunkte, sobald bekannt
  if (st.hp != null && st.maxhp) {
    const anteil = Math.max(0, Math.min(1, st.hp / st.maxhp));
    const lx = bx + 16 * gr, lw = w - 16 * gr, ly = by - 5 * gr;
    ctx.fillStyle = 'rgba(11,13,20,0.85)'; ctx.fillRect(lx - gr, ly - gr, lw + gr, 4 * gr + gr);
    ctx.fillStyle = '#3a1e1e'; ctx.fillRect(lx, ly, lw - gr, 3 * gr);
    ctx.fillStyle = anteil > 0.5 ? '#5fbf4a' : anteil > 0.25 ? '#f0c040' : '#e0533d'; ctx.fillRect(lx, ly, Math.round((lw - gr) * anteil), 3 * gr);
    if (st.staerke != null) {
      ctx.font = `700 ${Math.round(6 * gr)}px Zahlen, Silkscreen, monospace`;
      const txt = String(Math.round(st.staerke));
      const tw = Math.ceil(ctx.measureText(txt).width);
      const sx = bx, sy = by - 9 * gr, sw = Math.max(16 * gr, tw + 10 * gr);
      ctx.fillStyle = 'rgba(11,13,20,0.9)'; ctx.fillRect(sx, sy, sw, 8 * gr);
      bannerBild(sprite('ui', 'schild'), sx + gr, sy + gr, 6 * gr);
      ctx.fillStyle = '#f0ead6'; ctx.textAlign = 'left'; ctx.fillText(txt, sx + 8 * gr, sy + 4 * gr + gr * 0.5);
      ctx.font = `700 ${schrift}px Zahlen, Silkscreen, monospace`;
    }
  }
  if (v?.art === 'stadtstaat') {
    ctx.fillStyle = '#f1c40f'; ctx.fillRect(bx + w - 5 * gr, by + gr, 3 * gr, 3 * gr);
  }
  // Rechts: jeder laufende Bau als eigenes Pixel-Kästchen (wie das Spion-Symbol), darunter der Fortschritt als Balken (eigene Städte).
  // Mehrere Bauplätze = mehrere Kästchen nebeneinander, das zuerst fertige links; nichts im Bau = ein graues Kästchen mit Hammer.
  let rechts = bx + w + 2 * gr;
  if (st.eigen) {
    const d = 16 * gr, iy = by - 2 * gr;
    const laeufe = (st.bau || []).filter((b) => b.fertig_um).sort((p, q) => p.fertig_um - q.fertig_um);
    const n = Math.max(1, laeufe.length);
    ctx.fillStyle = 'rgba(11,13,20,0.9)'; ctx.fillRect(rechts - gr, iy - gr, n * (d + 2 * gr) + gr, d + 5 * gr);
    if (!laeufe.length) {
      ctx.fillStyle = '#2a2e3d'; ctx.fillRect(rechts, iy, d, d);
      ctx.globalAlpha = 0.4; bannerBild(sprite('ui', 'produktion'), rechts + 2 * gr, iy + 2 * gr, d - 4 * gr); ctx.globalAlpha = 1;
    }
    laeufe.forEach((lauf, k) => {
      const ix = rechts + k * (d + 2 * gr);
      ctx.fillStyle = '#3d2a1c'; ctx.fillRect(ix, iy, d, d);
      const kat = lauf.art === 'einheit' ? 'einheit' : lauf.art === 'wunder' ? 'wunder' : lauf.art === 'distrikt' ? 'distrikt' : 'gebaeude';
      const bild = (hatSprite(kat, lauf.id) && sprite(kat, lauf.id, { farbe, zeitalter: st.zeitalter || 0 })) || sprite('ui', 'produktion');
      bannerBild(bild, ix + gr, iy + gr, d - 2 * gr);
      const anteil = Math.max(0, Math.min(1, (serverJetzt() - lauf.start) / Math.max(1, lauf.fertig_um - lauf.start)));
      ctx.fillStyle = '#2a2e3d'; ctx.fillRect(ix, iy + d + gr, d, 2 * gr);
      ctx.fillStyle = '#f0a040'; ctx.fillRect(ix, iy + d + gr, Math.round(d * anteil / gr) * gr, 2 * gr);
    });
    rechts += n * (d + 2 * gr) + gr;
  }
  // Eigener Spion in der Stadt: Auge rechts am Banner (Gegenspionage: Schild); läuft eine Mission, pulsiert ein Punkt
  if (spionOrte.has(st.id)) {
    const ic = sprite('ui', st.volk === Z.volk ? 'schild' : 'sicht');
    const ix = rechts, iy = by - 2 * gr;
    ctx.fillStyle = 'rgba(11,13,20,0.85)'; ctx.fillRect(ix - gr, iy - gr, 16 * gr + 2 * gr, 16 * gr + 2 * gr);
    ctx.fillStyle = '#5a3696'; ctx.fillRect(ix, iy, 16 * gr, 16 * gr);
    if (ic) { const was = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.drawImage(ic, ix, iy, 16 * gr, 16 * gr); ctx.imageSmoothingEnabled = was; }
    if (spionOrte.get(st.id)) { const p = 0.5 + 0.5 * Math.sin(performance.now() / 300); ctx.fillStyle = `rgba(255,${Math.round(120 + 100 * p)},80,${0.6 + 0.4 * p})`; ctx.fillRect(ix + 12 * gr, iy, 4 * gr, 4 * gr); }
  }
}
function hellGenug(h) { const n = parseInt(h.slice(1), 16); const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255; return r * 0.299 + g * 0.587 + b * 0.114 > 150; }

// ---------- Einheiten ----------
function einheitPosition(e, t) {
  // Welt-Position interpoliert entlang des Pfades
  if (!e.pfad || !e.pfad.length) return feldMitte(e.feld, R);
  const jetzt = serverJetzt();
  let von = e.feld, vonT = null;
  for (let k = 0; k < e.pfad.length; k++) {
    const p = e.pfad[k];
    if (p.t <= jetzt) { von = p.f; vonT = p.t; continue; }
    const startT = vonT ?? (k === 0 ? p.t - (e.pfad[1] ? e.pfad[1].t - p.t : 300000) : e.pfad[k - 1].t);
    const anteil = Math.max(0, Math.min(1, (jetzt - startT) / Math.max(1, p.t - startT)));
    const [ax, ay] = feldMitte(von, R), [bx, by] = feldMitte(p.f, R);
    return [ax + (bx - ax) * anteil, ay + (by - ay) * anteil];
  }
  return feldMitte(von, R);
}

// ---------- Einheiten-Banner (wie in Civilization: Schild in Volksfarbe mit eigenem Symbol je Einheit) ----------
// Das Symbol kommt aus grafik/einheiten_symbole.js (13×13 von Hand); auf hellen Volksfarben wird es dunkel gezeichnet.
// Am Banner: Lebenspunkte als Leiste unter der Spitze, Beförderungsstufe als Sterne links, Zustand als Symbol rechts.
const BANNER_IKON = 15;
const BANNER_BREITE = (() => { const w = []; for (let r = 0; r < 19; r++) w.push(r < 13 ? 17 : 17 - 2 * (r - 12)); return w; })();
const BANNER_CACHE = new Map();
function helligkeit(farbe) {
  const m = /^#?([0-9a-f]{6})$/i.exec(farbe || ''); if (!m) return 0.5;
  const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}
/** Symbol einer Einheit als Canvas (SYMBOL_GROESSE²), Farben passend zur Volksfarbe. */
function bannerIkon(typ, farbe) {
  const hellesBanner = helligkeit(farbe) > 0.62;
  const k = typ + (hellesBanner ? ':d' : ':h');
  if (BANNER_CACHE.has(k)) return BANNER_CACHE.get(k);
  let out = null;
  const muster = EINHEIT_SYMBOL[typ];
  if (muster) {
    const F = hellesBanner ? { '#': '#1c1f2b', '+': '#454b63', '-': '#f2efe6' } : { '#': '#f2efe6', '+': '#ffffff', '-': '#1c1f2b' };
    const G = SYMBOL_GROESSE;
    out = document.createElement('canvas'); out.width = G + 2; out.height = G + 2;
    const oc = out.getContext('2d');
    // weicher Schlagschatten (1 px nach rechts unten) für Lesbarkeit auf jeder Volksfarbe
    oc.fillStyle = hellesBanner ? 'rgba(255,255,255,.35)' : 'rgba(0,0,0,.45)';
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const c = muster[y][x]; if (c === '#' || c === '+') oc.fillRect(x + 2, y + 2, 1, 1); }
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const c = muster[y][x]; if (c !== '.' && F[c]) { oc.fillStyle = F[c]; oc.fillRect(x + 1, y + 1, 1, 1); } }
  } else {
    // Rückfall: Sprite zugeschnitten und verkleinert
    const bild = sprite('einheit', typ, { farbe: '#8a8f9c' });
    if (bild) {
      const q = document.createElement('canvas'); q.width = bild.width; q.height = bild.height;
      const qc = q.getContext('2d'); qc.drawImage(bild, 0, 0);
      const dat = qc.getImageData(0, 0, q.width, q.height).data;
      let x0 = q.width, y0 = q.height, x1 = -1, y1 = -1;
      for (let y = 0; y < q.height; y++) for (let x = 0; x < q.width; x++) if (dat[(y * q.width + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 >= x0) {
        const bw = x1 - x0 + 1, bh = y1 - y0 + 1, f = Math.min(BANNER_IKON / bw, BANNER_IKON / bh, 1);
        const w = Math.max(1, Math.round(bw * f)), h = Math.max(1, Math.round(bh * f));
        out = document.createElement('canvas'); out.width = BANNER_IKON; out.height = BANNER_IKON;
        const oc = out.getContext('2d'); oc.imageSmoothingEnabled = true;
        oc.drawImage(q, x0, y0, bw, bh, Math.floor((BANNER_IKON - w) / 2), Math.floor((BANNER_IKON - h) / 2), w, h);
      }
    }
  }
  BANNER_CACHE.set(k, out);
  return out;
}
/** Bannerformen je Einheitenart (17×19 Raster): Militär = Wimpel mit Spitze, Zivil = runde Plakette mit Stecknadel-
 *  spitze, Heiler = abgerundetes Quadrat mit rotem Kreuz, eingeschifft = Schwalbenschwanz-Flagge mit Wellen. */
const BANNER_MASKE = {
  militaer: (x, y) => Math.abs(x - 8) * 2 < BANNER_BREITE[y],
  zivil: (x, y) => { const dx = x - 8, dy = y - 8; return dx * dx + dy * dy <= 75 || (y >= 13 && Math.abs(dx) <= 18 - y - 1); },
  heiler: (x, y) => y <= 16 && Math.min(x, 16 - x) + Math.min(y, 16 - y) >= 2,
  boot: (x, y) => y <= 18 && (y <= 9 || Math.abs(x - 8) >= (y - 9) * 1.15),
};
const BANNER_FORM_CACHE = new Map();
function bannerForm(form, farbe, ausgewaehlt) {
  const k = form + farbe + (ausgewaehlt ? '!' : '');
  let c = BANNER_FORM_CACHE.get(k);
  if (c) return c;
  const W = 17, H = BANNER_BREITE.length, m = BANNER_MASKE[form] || BANNER_MASKE.militaer;
  const drin = (x, y) => x >= 0 && x < W && y >= 0 && y < H && m(x, y);
  c = document.createElement('canvas'); c.width = W + 2; c.height = H + 2;
  const g = c.getContext('2d');
  // Rand: alle Pixel neben der Form (auch diagonal)
  g.fillStyle = ausgewaehlt ? '#ffe066' : '#0b0d14';
  for (let y = -1; y <= H; y++) for (let x = -1; x <= W; x++) {
    if (drin(x, y)) continue;
    let n = false; for (let a = -1; a <= 1 && !n; a++) for (let b = -1; b <= 1; b++) if (drin(x + a, y + b)) { n = true; break; }
    if (n) g.fillRect(x + 1, y + 1, 1, 1);
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!drin(x, y)) continue;
    g.fillStyle = farbe; g.fillRect(x + 1, y + 1, 1, 1);
    if (!drin(x, y - 1)) { g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(x + 1, y + 1, 1, 1); }
    else if (y >= 13 || !drin(x, y + 2)) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x + 1, y + 1, 1, 1); }
  }
  if (form === 'heiler') { // rotes Kreuz auf weißem Grund, rechts oben
    g.fillStyle = '#0b0d14'; g.fillRect(13, 0, 7, 7);
    g.fillStyle = '#ffffff'; g.fillRect(14, 1, 5, 5);
    g.fillStyle = '#e0303a'; g.fillRect(16, 2, 1, 3); g.fillRect(15, 3, 3, 1);
  }
  if (form === 'boot') { // kleine Welle in der Kerbe
    g.fillStyle = '#7fc4f0'; g.fillRect(7, 18, 2, 1); g.fillRect(9, 17, 2, 1); g.fillRect(11, 18, 2, 1);
    g.fillStyle = '#d8f0ff'; g.fillRect(9, 17, 1, 1);
  }

  BANNER_FORM_CACHE.set(k, c);
  return c;
}
/**
 * Banner zeichnen; gibt die Oberkante zurück. o: { hp (0..100), stufe (Beförderungsstufe, 1 = keine), ausgewaehlt }.
 */
function zeichneBanner(x, yUnten, s, farbe, typ, o = {}) {
  const p = Math.max(1, Math.round(s * 0.75)); // Pixelgröße des Banners
  const h = BANNER_BREITE.length;
  const x0 = Math.round(x), y0 = Math.round(yUnten) - (h + 1) * p;
  const fb = bannerForm(o.form || 'militaer', farbe, !!o.ausgewaehlt);
  { const was = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.drawImage(fb, x0 - 9 * p, y0 - p, fb.width * p, fb.height * p); ctx.imageSmoothingEnabled = was; }
  const ik = bannerIkon(typ, farbe);
  if (ik) {
    const was = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
    const off = Math.floor(ik.width / 2);
    ctx.drawImage(ik, x0 - off * p, y0 + (ik.width === BANNER_IKON ? 2 : 1) * p, ik.width * p, ik.height * p);
    ctx.imageSmoothingEnabled = was;
  }
  // Lebenspunkte: Leiste unter der Spitze (nur wenn verletzt)
  if (o.hp != null && o.hp < 99.5) {
    const bw = 17 * p, bh = Math.max(2, 2 * p), bx = x0 - Math.floor(17 / 2) * p, by = y0 + (h + 2) * p;
    ctx.fillStyle = '#0b0d14'; ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = '#3a2024'; ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = o.hp > 60 ? '#5fbf4a' : o.hp > 30 ? '#f0c040' : '#e0533d'; ctx.fillRect(bx, by, Math.max(p, Math.round(bw * o.hp / 100)), bh);
  }
  // Korps (ein Winkel) und Armee (zwei Winkel): goldene Rangabzeichen über dem Banner
  for (let i = 0; i < (o.formation || 0); i++) {
    const cy = y0 - (3 + i * 3) * p;
    for (let d = -3; d <= 3; d++) { ctx.fillStyle = '#0b0d14'; ctx.fillRect(x0 + (d - 1) * p, cy + Math.abs(d) * p - p, 3 * p, 3 * p); }
    for (let d = -3; d <= 3; d++) { ctx.fillStyle = Math.abs(d) === 3 ? '#a8801c' : '#ffd23a'; ctx.fillRect(x0 + d * p, cy + Math.abs(d) * p, p, p); }
  }
  // Beförderungen: kleine Sterne links am Banner, von oben nach unten
  const sterne = Math.min(5, Math.max(0, (o.stufe || 1) - 1));
  for (let i = 0; i < sterne; i++) {
    const sx = x0 - (Math.floor(BANNER_BREITE[0] / 2) + 4) * p, sy = y0 + i * 4 * p;
    ctx.fillStyle = '#0b0d14'; ctx.fillRect(sx - p, sy - p, 5 * p, 5 * p);
    ctx.fillStyle = '#ffd23a'; ctx.fillRect(sx + p, sy, p, 3 * p); ctx.fillRect(sx, sy + p, 3 * p, p);
    ctx.fillStyle = '#fff3a0'; ctx.fillRect(sx + p, sy + p, p, p);
  }
  return y0;
}
function zeichneEinheiten(liste, feld, s, t) {
  const sortiert = liste.slice().sort((a, b) => (EINHEIT[a.typ]?.klasse === 'zivil' ? -1 : 0) - (EINHEIT[b.typ]?.klasse === 'zivil' ? -1 : 0));
  sortiert.forEach((e, n) => {
    const d = EINHEIT[e.typ];
    const [wx, wy] = einheitPosition(e, t);
    let [x, y] = weltZuSchirm(wx, wy);
    if (sortiert.length > 1) x += (n === 0 ? -9 : 7) * s;
    // Kampf: Ausfall des Angreifers (Nahkampf), Rütteln und Aufblitzen beim Getroffenen
    const ka = kampfZustand(e, aktuellesFeld(e));
    x += ka.dx * s; y += ka.dy * s;
    const farbe = volkFarbe(e.volk);
    const ausgewaehlt = Z.auswahl?.art === 'einheit' && Z.auswahl.id === e.id;
    // Fußkreis in Volksfarbe
    // Landeinheit auf einem Wasserfeld = eingeschifft: sie sitzt in einem kleinen Ruderboot
    const imBoot = !e.tier && !!d && !['see_zivil', 'see_nah', 'see_fern', 'u_boot', 'traeger', 'transport', 'jaeger', 'bomber', 'rakete', 'atom'].includes(d.klasse) && !!GELAENDE[karte().gelaende[aktuellesFeld(e)]]?.wasser;
    {
      const p = Math.max(1, Math.round(s)), cx = Math.round(x / p) * p, cy = Math.round((y + 7 * s) / p) * p;
      if (!imBoot) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; pixelEllipse(cx, cy, 11, 4, p, 0); }
      ctx.fillStyle = ausgewaehlt ? '#ffe066' : farbe; pixelEllipse(cx, cy, 11, 4, p, ausgewaehlt ? 2 : 1);
    }
    let bild;
    if (e.tier) bild = sprite('tier', e.tier);
    else bild = sprite('einheit', e.typ, { farbe });
    const bereich = d && ['see_zivil', 'see_nah', 'see_fern', 'u_boot', 'traeger', 'transport'].includes(d.klasse) ? 'see' : d && ['jaeger', 'bomber', 'rakete', 'atom'].includes(d.klasse) ? 'luft' : 'land';
    const laeuft = !!(e.pfad && e.pfad.length);
    const bart = e.tier ? 'fuss' : AN.bewegungsArt(e.typ, imBoot ? 'see' : bereich, ebeneVon(aktuellesFeld(e)) === 1);
    const wipp = AN.einheitVersatz(bart, laeuft, t, e.id).dy;
    // Blickrichtung folgt der Bewegung und bleibt nach dem Anhalten erhalten
    const alt = zuletzt.get(e.id);
    let gehtLinks = alt?.links || false;
    if (laeuft) { const zx = feldMitte(e.pfad[e.pfad.length - 1].f, R)[0]; if (Math.abs(zx - wx) > 1) gehtLinks = zx < wx; }
    else if (ka.blick != null) gehtLinks = ka.blick;
    zuletzt.set(e.id, { links: gehtLinks, typ: e.typ, tier: e.tier, volk: e.volk, feld: aktuellesFeld(e), wx, wy, gesehen: t });
    if (!e.tier) AN.zeichneLaufZusatz(bart, laeuft, x, y, s, t, gehtLinks, e.id);
    if (bild) {
      const bx = x - (bild.width / 2) * s, by = y + 9 * s - bild.height * s + wipp * s;
      const schnitt = imBoot ? 7 : 0;   // im Boot sind die Beine verdeckt
      const hoehe = bild.height - schnitt;
      const malen = () => {
        if (gehtLinks) { ctx.save(); ctx.translate(Math.round(x), 0); ctx.scale(-1, 1); ctx.drawImage(bild, 0, 0, bild.width, hoehe, Math.round(-(bild.width / 2) * s), Math.round(by), Math.round(bild.width * s), Math.round(hoehe * s)); ctx.restore(); }
        else ctx.drawImage(bild, 0, 0, bild.width, hoehe, Math.round(bx), Math.round(by), Math.round(bild.width * s), Math.round(hoehe * s));
      };
      // Korps und Armeen: weitere Figuren dahinter, leicht versetzt und abgedunkelt (wie mehrere Trupps auf einem Feld)
      for (let n2 = e.formation || 0; n2 >= 1; n2--) {
        ctx.save(); ctx.translate(Math.round((n2 === 1 ? -6 : 6) * s), Math.round(-3 * s)); ctx.globalAlpha = 0.92; ctx.filter = 'brightness(0.78)';
        malen(); ctx.restore();
      }
      malen();
      if (ka.blitz > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ka.blitz; malen(); ctx.restore(); }
    }
    if (imBoot) {
      const boot = sprite('deko', 'ruderboot', { farbe });
      if (boot) {
        const by2 = y + wipp * s;
        if (gehtLinks) { ctx.save(); ctx.translate(Math.round(x), 0); ctx.scale(-1, 1); ctx.drawImage(boot, Math.round(-(boot.width / 2) * s), Math.round(by2), Math.round(boot.width * s), Math.round(boot.height * s)); ctx.restore(); }
        else male(boot, x - (boot.width / 2) * s, by2, s);
      }
    }
    // Lebensbalken
    const hp = aktuelleHp(e);
    if (hp < 99.5 && (e.tier || !d)) {
      const bw = 18 * s, bh = Math.max(2, 2 * s);
      const bx = Math.round(x - bw / 2), by = Math.round(y + 12 * s);
      ctx.fillStyle = '#0b0d14'; ctx.fillRect(bx - 1, by - 1, Math.round(bw) + 2, Math.round(bh) + 2);
      ctx.fillStyle = hp > 60 ? '#5fbf4a' : hp > 30 ? '#f0c040' : '#e0533d'; ctx.fillRect(bx, by, Math.round(bw * hp / 100), Math.round(bh));
    }
    // Banner über dem Kopf (nicht für Tiere)
    let bannerOben = y - 24 * s;
    if (!e.tier && d) {
      const kopf = bild ? y + 9 * s - bild.height * s + wipp * s : y - 8 * s;
      bannerOben = zeichneBanner(x, kopf - (e.formation ? 4 : 1) * s, s, farbe, e.typ, { ausgewaehlt, hp, stufe: 1 + (e.bef?.length || 0), formation: e.formation || 0, form: imBoot ? 'boot' : d.klasse === 'sanitaeter' ? 'heiler' : ['zivil', 'haendler', 'see_zivil'].includes(d.klasse) ? 'zivil' : 'militaer' });
    }
    // Status-Symbole
    if (e.volk === Z.volk) {
      let sym = null;
      if (e.modus === 'befestigt') sym = 'befestigen'; else if (e.modus === 'schlafen') sym = 'schlafen'; else if (e.modus === 'erkunden') sym = 'erkunden'; else if (e.arbeit || e.modus === 'auto_arbeit') sym = 'arbeiten'; else if (e.route) sym = 'handel'; else if (e.befoerderbar) sym = 'befoerderung';
      if (sym) { const ic = sprite('ui', sym); if (ic) male(ic, x + 8 * s, bannerOben, Math.max(1, s * 0.75)); }
    }
  });
}

// ---------- Overlay ----------
/**
 * Laufweg im Pixelstil: Punkte-Kette aus 2×2-Weltpixel-Quadraten im festen Abstand (mit dunklem Schatten) auf dem Pixelraster,
 * die Kurven laufen weich durch die Feldmitten. Am Ziel steht ein Zielkreuz aus vier Eckwinkeln.
 */
function pixelWeg(punkte, farbe, puls, mitZiel) {
  if (punkte.length < 2) return;
  const s = skala();
  // Kurve durch die Feldmitten: zwischen den Mittelpunkten der Teilstücke, Feldmitte als Kontrollpunkt (wie bei den Straßen)
  const pfad = [];
  const mitte = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let start = punkte[0];
  for (let k = 1; k < punkte.length; k++) {
    const ende = k === punkte.length - 1 ? punkte[k] : mitte(punkte[k], punkte[k + 1]);
    const kontroll = punkte[k];
    const len = Math.hypot(kontroll[0] - start[0], kontroll[1] - start[1]) + Math.hypot(ende[0] - kontroll[0], ende[1] - kontroll[1]);
    const n = Math.max(1, Math.ceil(len));
    for (let q = (k === 1 ? 0 : 1); q <= n; q++) { const u = q / n, v = 1 - u; pfad.push([v * v * start[0] + 2 * v * u * kontroll[0] + u * u * ende[0], v * v * start[1] + 2 * v * u * kontroll[1] + u * u * ende[1]]); }
    start = ende;
  }
  const quad = (wx, wy, c, dx = 0, dy = 0, g = 2) => { const [x, y] = weltZuSchirm(Math.floor(wx) + dx, Math.floor(wy) + dy); ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(g * s)), Math.max(1, Math.round(g * s))); };
  let letzter = -99, lauf = 0, vor = pfad[0];
  const punktListe = [];
  for (const p of pfad) {
    lauf += Math.hypot(p[0] - vor[0], p[1] - vor[1]); vor = p;
    if (lauf - letzter >= 5) { letzter = lauf; punktListe.push(p); }
  }
  ctx.save();
  for (const p of punktListe) quad(p[0], p[1], 'rgba(0,0,0,0.55)', 1, 1);
  for (const p of punktListe) quad(p[0], p[1], farbe);
  for (const p of punktListe) quad(p[0], p[1], 'rgba(255,255,255,0.55)', 0, 0, 1);
  if (mitZiel) {
    const [zx, zy] = punkte[punkte.length - 1];
    const off = 7 + Math.round(puls * 1.5);
    ctx.globalAlpha = 0.7 + 0.3 * puls;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      for (let q = 0; q < 4; q++) { quad(zx + sx * off - (sx > 0 ? q : -q), zy * 1 + sy * off, 'rgba(0,0,0,0.55)', 1, 1, 1); quad(zx + sx * off, zy + sy * off - (sy > 0 ? q : -q) * 1, 'rgba(0,0,0,0.55)', 1, 1, 1); }
      for (let q = 0; q < 4; q++) { quad(zx + sx * off - (sx > 0 ? q : -q), zy + sy * off, farbe, 0, 0, 1); quad(zx + sx * off, zy + sy * off - (sy > 0 ? q : -q), farbe, 0, 0, 1); }
    }
  }
  ctx.restore();
}

function zeichneOverlay(s, t) {
  const puls = 0.55 + 0.45 * Math.sin(t / 250);
  if (overlay.reichweite) {
    ctx.fillStyle = 'rgba(224,83,61,0.16)';
    for (const i of overlay.reichweite) { const [mx, my] = feldMitte(i, R); hexPfad(mx, my, s, 0.96); ctx.fill(); }
  }
  if (overlay.gueltig) { // z. B. mögliche Bauplätze für ein Weltwunder
    ctx.fillStyle = `rgba(90,220,120,${0.18 + 0.12 * puls})`; ctx.strokeStyle = 'rgba(120,255,150,0.85)'; ctx.lineWidth = Math.max(1, 1.5 * s);
    for (const i of overlay.gueltig) { if (ebeneVon(i) !== aktiveEbene()) continue; const [mx, my] = feldMitte(i, R); hexPfad(mx, my, s, 0.92); ctx.fill(); ctx.stroke(); }
    if (overlay.beschriftung) {
      ctx.font = `700 ${Math.round(11 * Math.min(s, 3))}px Zahlen, Silkscreen, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const [i, text] of overlay.beschriftung) { if (ebeneVon(i) !== aktiveEbene()) continue; const [mx, my] = feldMitte(i, R); const [x, y] = weltZuSchirm(mx, my); ctx.fillStyle = '#000'; ctx.fillText(text, x + 1, y + 1); ctx.fillStyle = '#ffe066'; ctx.fillText(text, x, y); }
    }
  }
  if (overlay.ziele) {
    for (const i of overlay.ziele) { const [mx, my] = feldMitte(i, R); ctx.strokeStyle = `rgba(255,80,60,${puls})`; ctx.lineWidth = Math.max(2, 2 * s); hexPfad(mx, my, s, 0.9); ctx.stroke(); }
  }
  if (overlay.pfad && overlay.pfad.felder) {
    const pf = overlay.pfad;
    const aus0 = Z.auswahl?.art === 'einheit' ? Z.ansicht.einheiten[Z.auswahl.id] : null;
    const punkte = [];
    if (aus0 && pf.ok !== false) punkte.push(einheitPosition(aus0, t));
    for (const i of pf.felder) punkte.push(feldMitte(i, R));
    pixelWeg(punkte, pf.ok === false ? '#e0533d' : '#ffe066', puls, pf.ok !== false);
  }
  // Verbleibender Weg der ausgewählten, laufenden Einheit
  const sel = Z.auswahl?.art === 'einheit' ? Z.ansicht.einheiten[Z.auswahl.id] : null;
  if (sel && sel.pfad && sel.pfad.length && ebeneVon(sel.feld) === aktiveEbene() && !(overlay.pfad && overlay.pfad.felder)) {
    const jetzt = serverJetzt();
    const rest = sel.pfad.filter((p) => p.t > jetzt);
    if (rest.length) { pixelWeg([einheitPosition(sel, t), ...rest.map((p) => feldMitte(p.f, R))], '#ffe066', puls, true); schmutzig = true; }
  }
  if (overlay.hover >= 0) {
    const [mx, my] = feldMitte(overlay.hover, R);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = Math.max(1, s); hexPfad(mx, my, s, 0.97); ctx.stroke();
  }
  const aus = Z.auswahl;
  let feld = null;
  if (aus?.art === 'einheit' && Z.ansicht.einheiten[aus.id]) feld = aktuellesFeld(Z.ansicht.einheiten[aus.id]);
  else if (aus?.art === 'stadt' && Z.ansicht.staedte[aus.id]) feld = Z.ansicht.staedte[aus.id].feld;
  else if (aus?.art === 'feld') feld = aus.id;
  if (feld != null && ebeneVon(feld) === aktiveEbene()) {
    const [mx, my] = feldMitte(feld, R);
    ctx.strokeStyle = `rgba(255,224,102,${puls})`; ctx.lineWidth = Math.max(2, 2 * s); hexPfad(mx, my, s, 0.95); ctx.stroke();
  }
  if (overlay.markierung != null && overlay.markierung.bis > performance.now()) {
    const [mx, my] = feldMitte(overlay.markierung.feld, R);
    ctx.strokeStyle = `rgba(120,200,255,${puls})`; ctx.lineWidth = Math.max(2, 3 * s); hexPfad(mx, my, s, 1.05); ctx.stroke();
    schmutzig = true;
  }
}

// ---------- Effekte ----------
const KAMPF_MS = 1400;
/** Wirkung laufender Kampf-Effekte auf eine Einheit: Ausfall (Nahkampf-Angreifer), Rütteln und Blitz (Getroffener), Blickrichtung. */
function kampfZustand(e, feld) {
  const z = { dx: 0, dy: 0, blitz: 0, blick: null };
  if (!effekte.length) return z;
  const jetzt = performance.now();
  for (const ef of effekte) {
    if (ef.art !== 'kampf') continue;
    const p = (jetzt - ef.start) / KAMPF_MS;
    if (p < 0 || p >= 1) continue;
    const [ax, ay] = feldMitte(ef.von, R), [bx, by] = feldMitte(ef.nach, R);
    const angreifer = ef.ae != null ? ef.ae === e.id : feld === ef.von;
    if (angreifer && !ef.fern) {
      z.blick = bx < ax;
      if (AN.bewegung() && p < 0.35) { const q = Math.sin(p / 0.35 * Math.PI) * 0.45; z.dx += (bx - ax) * q; z.dy += (by - ay) * q; }
    } else if (angreifer) z.blick = bx < ax;
    else if (feld === ef.nach && ef.schadenV > 0) {
      const treffer = ef.fern ? 0.4 : 0.22;
      const q = (p - treffer) / 0.25;
      if (q >= 0 && q < 1) { z.blitz = Math.max(z.blitz, (1 - q) * 0.75); if (AN.bewegung()) z.dx += Math.round(Math.sin(q * 40) * 2 * (1 - q)); }
      z.blick = ax < bx;
    }
  }
  return z;
}
/** Einheiten, die seit dem letzten Bild verschwunden sind und auf einem Kampffeld standen, fallen sichtbar. */
function toteErkennen(t) {
  const a = Z.ansicht; if (!a) return;
  const jetzt = performance.now();
  const felder = new Set();
  for (const ef of effekte) if (ef.art === 'kampf' && jetzt - ef.start < 3000) { felder.add(ef.nach); felder.add(ef.von); }
  for (const [id, l] of zuletzt) {
    if (a.einheiten[id] && !a.einheiten[id].in) continue;
    zuletzt.delete(id);
    if (!felder.has(l.feld) || !AN.bewegung() || a.einheiten[id]?.in) continue;
    const bild = l.tier ? sprite('tier', l.tier) : sprite('einheit', l.typ, { farbe: volkFarbe(l.volk) });
    tote.push({ bild, wx: l.wx, wy: l.wy, links: l.links, feld: l.feld, start: jetzt + 350 });
  }
  // nicht mehr gezeichnete (z. B. aus dem Bild gelaufene) Einträge aufräumen
  if (zuletzt.size > 3000) for (const [id, l] of zuletzt) if (t - l.gesehen > 60000) zuletzt.delete(id);
}
function zeichneEffekte(s, t) {
  const jetzt = performance.now();
  toteErkennen(t);
  for (let k = tote.length - 1; k >= 0; k--) {
    const d = tote[k], p = (jetzt - d.start) / 1100;
    if (p >= 1) { tote.splice(k, 1); continue; }
    if (p < 0 || ebeneVon(d.feld) !== aktiveEbene()) continue;
    const [x, y] = weltZuSchirm(d.wx, d.wy);
    AN.zeichneTod(d.bild, x, y, s, p, d.links);
  }
  for (let k = effekte.length - 1; k >= 0; k--) {
    const ef = effekte[k];
    const p = (jetzt - ef.start) / KAMPF_MS;
    if (p >= 1) { effekte.splice(k, 1); continue; }
    if (ebeneVon(ef.nach) !== aktiveEbene()) continue;
    if (ef.art === 'atom') {
      const [mx, my] = feldMitte(ef.nach, R); const [x, y] = weltZuSchirm(mx, my);
      ctx.fillStyle = `rgba(255,240,180,${1 - p})`; ctx.beginPath(); ctx.arc(x, y, (20 + p * 160) * s, 0, Math.PI * 2); ctx.fill();
      continue;
    }
    const [ax, ay] = feldMitte(ef.von, R), [bx, by] = feldMitte(ef.nach, R);
    const [sax, say] = weltZuSchirm(ax, ay - 10), [sbx, sby] = weltZuSchirm(bx, by - 8);
    const voll = AN.voll();
    if (ef.fern) {
      const art = AN.geschossArt(ef.typ) || 'kugel';
      if (p < 0.4) { if (voll) AN.zeichneGeschoss(art, sax, say, sbx, sby, p / 0.4, s); else { const q = p / 0.4; ctx.fillStyle = '#ffe066'; ctx.fillRect(Math.round(sax + (sbx - sax) * q - 2 * s), Math.round(say + (sby - say) * q - 2 * s), Math.round(4 * s), Math.round(4 * s)); } }
      else if (p < 0.75) AN.zeichneEinschlag(voll ? art : 'kugel', sbx, sby, (p - 0.4) / 0.35, s);
    } else if (p > 0.15 && p < 0.55) AN.zeichneEinschlag(voll ? 'nah' : 'kugel', sbx, sby, (p - 0.15) / 0.4, s);
    const textAuf = (wx, wy, text, farbe) => {
      const [x, y] = weltZuSchirm(wx, wy - 24 - p * 26);
      ctx.font = `700 ${Math.round(10 * Math.min(s, 3))}px Zahlen, Silkscreen, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.globalAlpha = Math.min(1, 2 - p * 2);
      ctx.fillStyle = '#000'; ctx.fillText(text, x + 1, y + 1); ctx.fillStyle = farbe; ctx.fillText(text, x, y);
      ctx.globalAlpha = 1;
    };
    if (ef.schadenV) textAuf(bx, by, '-' + ef.schadenV, '#ff6a50');
    if (ef.schadenA) textAuf(ax, ay, '-' + ef.schadenA, '#ffb050');
  }
}

// ---------- Tageszeit und Wetter (nur Optik) ----------
export function tageszeit(t = serverJetzt()) { return (t / (2 * 3600 * 1000)) % 1; } // ein Tag = 2 Stunden
/** 0 am Tag, 1 in tiefer Nacht (für Lichter in Städten), passend zu zeichneTageszeit. */
function nachtAnteil() { const p = tageszeit(); if (p > 0.62 && p < 0.72) return (p - 0.62) / 0.1; if (p >= 0.72 && p < 0.92) return 1; if (p >= 0.92) return (1 - p) / 0.08; return 0; }
function zeichneTageszeit() {
  const p = tageszeit();
  // 0..0.62 Tag, 0.62..0.72 Abend, 0.72..0.92 Nacht, 0.92..1 Morgen
  let a = 0, farbe = '20,30,80';
  if (p > 0.62 && p < 0.72) { a = (p - 0.62) / 0.1 * 0.32; farbe = '80,40,60'; }
  else if (p >= 0.72 && p < 0.92) a = 0.34;
  else if (p >= 0.92) { a = (1 - p) / 0.08 * 0.34; farbe = '60,50,90'; }
  if (a > 0.01) { ctx.fillStyle = `rgba(${farbe},${a})`; ctx.fillRect(0, 0, cv.width, cv.height); }
  const jz = Z.ansicht?.welt?.jahreszeit;
  if (jz === 3) { ctx.fillStyle = 'rgba(220,235,255,0.07)'; ctx.fillRect(0, 0, cv.width, cv.height); }
  else if (jz === 2) { ctx.fillStyle = 'rgba(200,120,40,0.05)'; ctx.fillRect(0, 0, cv.width, cv.height); }
}
export function wetterJetzt(t = serverJetzt()) {
  const block = Math.floor(t / (40 * 60 * 1000));
  const h = hash01(block, 99);
  const jz = Z.ansicht?.welt?.jahreszeit || 0;
  if (h < (jz === 3 ? 0.25 : 0.04)) return 'schnee';
  if (h < 0.22) return 'regen';
  if (h < 0.3) return 'nebel';
  return 'klar';
}
function zeichneWetter(t) {
  const w = wetterJetzt();
  if (w === 'klar') return;
  if (w === 'nebel') { ctx.fillStyle = 'rgba(200,210,220,0.13)'; ctx.fillRect(0, 0, cv.width, cv.height); return; }
  const n = 140, px = Math.max(1, Math.round(dpr * 2));
  ctx.fillStyle = w === 'regen' ? 'rgba(170,200,255,0.55)' : 'rgba(255,255,255,0.85)';
  for (let k = 0; k < n; k++) {
    const sx = (hash01(k, 1) * cv.width + (w === 'regen' ? t * 0.05 : t * 0.02) * (0.5 + hash01(k, 3))) % cv.width;
    const sy = (hash01(k, 2) * cv.height + t * (w === 'regen' ? 0.6 : 0.08) * (0.6 + hash01(k, 4))) % cv.height;
    if (w === 'regen') ctx.fillRect(Math.round(sx), Math.round(sy), px, px * 4); else ctx.fillRect(Math.round(sx), Math.round(sy), px * 1.5, px * 1.5);
  }
}

/** Sprite-Treffer: Welches eigene Objekt liegt unter einem Schirmpunkt (Einheiten über ihrem Feld anklickbar)? */
export function objektBei(sx, sy) {
  const [wx, wy] = schirmZuWelt(sx, sy);
  let best = null, bestD = Infinity;
  for (const e of Object.values(Z.ansicht?.einheiten || {})) {
    if (e.in || ebeneVon(e.feld) !== aktiveEbene()) continue;
    const [ex, ey] = einheitPosition(e, performance.now());
    const dx = wx - ex, dy = wy - (ey - 6);
    if (Math.abs(dx) < 12 && dy > -24 && dy < 12) { const d = dx * dx + dy * dy; if (d < bestD) { bestD = d; best = { art: 'einheit', id: e.id, feld: aktuellesFeld(e) }; } }
  }
  return best;
}

// Ziffern-Schrift (Zahlen) wird im Canvas erst nach dem Laden benutzt: danach einmal neu zeichnen.
document.fonts?.load?.('700 12px Zahlen', '0123456789').then(() => neuZeichnen()).catch(() => {});
