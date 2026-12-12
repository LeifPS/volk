// Weltwunder: ein Wunder pro Volk und Zeitalter; Migration gibt überzählige Wunder ab.
import test from 'node:test';
import assert from 'node:assert/strict';
import { neueWelt, spielerMitStadt, vorspulen } from './hilfen.mjs';
import { WUNDER, WUNDER_NACH_ID } from '../public/shared/daten/index.js';
import { SCHRITTE } from '../public/shared/engine/migration.js';
import { zustandPruefen } from '../public/shared/engine/pruefung.js';

test('Wunder: 2-3 je Zeitalter, ein fertiges Wunder sperrt die anderen desselben Zeitalters', () => {
  const je = {}; for (const w of WUNDER) je[w.zeitalter] = (je[w.zeitalter] || 0) + 1;
  for (const n of Object.values(je)) assert.ok(n >= 2 && n <= 3);
  const s = neueWelt();
  const { v, stadt } = spielerMitStadt(s);
  for (const t of ['sternkunde', 'erzguss', 'kartografie']) v.forschung.erforscht[t] = 1;
  s.z.wunder.pyramiden = { volk: v.id, stadt: stadt.id, fertig: true, t: s.t };
  const h = s.bauHindernis(stadt, 'wunder', 'stonehenge');
  assert.match(h || '', /schon ein Weltwunder dieses Zeitalters/);
  const h2 = s.bauHindernis(stadt, 'wunder', 'koloss') || '';
  assert.doesNotMatch(h2, /dieses Zeitalters/, 'anderes Zeitalter ist nicht gesperrt');
});

test('Wunder: ein zweites Wunder desselben Zeitalters in der Schlange ist gesperrt', () => {
  const s = neueWelt();
  const { v, stadt } = spielerMitStadt(s);
  v.forschung.erforscht.erzguss = 1;
  stadt.schlange = [{ art: 'wunder', id: 'grosse_bibliothek' }];
  assert.match(s.bauHindernis(stadt, 'wunder', 'koloss') || '', /entsteht schon ein Weltwunder dieses Zeitalters/);
  void v;
});

test('Migration 12->13: Bibliothek bleibt, Koloss wird abgegeben (Material + 50 %), Feld frei', () => {
  const s = neueWelt();
  const { v, stadt } = spielerMitStadt(s);
  const feld = stadt.gebiet.find((i) => i !== stadt.feld);
  s.z.wunder.grosse_bibliothek = { volk: v.id, stadt: stadt.id, fertig: true, t: s.t };
  s.z.wunder.koloss = { volk: v.id, stadt: stadt.id, fertig: true, t: s.t, feld };
  s.setzeFeld(feld, { wu: 'koloss' });
  const gold0 = v.gold, stein0 = v.lager.stein || 0;
  SCHRITTE[12](s.z, s);
  assert.ok(s.z.wunder.grosse_bibliothek?.fertig);
  assert.equal(s.z.wunder.koloss, undefined);
  assert.ok(!s.z.felder[feld]?.wu);
  assert.equal(v.gold - gold0, Math.floor(WUNDER_NACH_ID.koloss.kosten.gold * 1.5));
  assert.equal((v.lager.stein || 0) - stein0, Math.floor(WUNDER_NACH_ID.koloss.kosten.stein * 1.5));
  assert.equal(s.bauHindernis(stadt, 'wunder', 'koloss')?.includes('bereits'), false, 'Koloss ist wieder frei');
  assert.deepEqual(zustandPruefen(s), []);
});

// ---------- Spezialeffekte ----------
function mitWunder(s, v, stadt, wid) { s.z.wunder[wid] = { volk: v.id, stadt: stadt.id, fertig: true, t: s.t }; s.aendern(v.id); delete s._raten[v.id]; }
function rate(s, v) { delete s._raten[v.id]; return s.raten(v.id); }

test('Spezial: jedes Wunder ab der Freiheitsstatue und alle neuen haben einen Spezialeffekt', () => {
  const alt = new Set(['pyramiden', 'grosse_bibliothek', 'koloss', 'grosse_mauer', 'taj_mahal', 'kristallpalast']);
  for (const w of WUNDER) assert.equal(!!w.spezial, !alt.has(w.id), w.id);
});

test('Spezial: Ertrags-Wunder wirken (Verbotene Stadt, Hagia Sophia, Opernhaus, Solarfeld, Farmstadt, Empire State)', () => {
  const s = neueWelt();
  const { v, stadt } = spielerMitStadt(s);
  stadt.gebaeude.palast = 1;
  const r0 = rate(s, v).staedte[stadt.id];
  mitWunder(s, v, stadt, 'verbotene_stadt');
  const r1 = rate(s, v).staedte[stadt.id];
  assert.ok(r1.p > r0.p * 1.2, `Hauptstadt +30 %: ${r0.p} -> ${r1.p}`);
  mitWunder(s, v, stadt, 'hagia_sophia');
  assert.ok(rate(s, v).staedte[stadt.id].w > r1.w, 'Hagia Sophia: mehr Wissenschaft');
  const k0 = rate(s, v).staedte[stadt.id].k;
  mitWunder(s, v, stadt, 'opernhaus_sydney');
  assert.ok(rate(s, v).staedte[stadt.id].k > k0, 'Opernhaus: mehr Kultur');
  const bed0 = s.stadtWachstumsBedarf(stadt);
  mitWunder(s, v, stadt, 'farmstadt');
  assert.ok(Math.abs(s.stadtWachstumsBedarf(stadt) - bed0 * 0.7) < 1e-6, 'Farmstadt: 30 % weniger Bedarf');
  const n0 = s.bauplaetze(stadt);
  mitWunder(s, v, stadt, 'empire_state_building');
  stadt.bev = 15; delete s._raten[v.id];
  assert.equal(s.bauplaetze(stadt), Math.min(3, n0) + 1, 'Empire State: ein Bauplatz mehr ab 15 Einwohnern');
  stadt.bev = 5;
  assert.equal(s.bauplaetze(stadt), n0, 'unter 15 Einwohnern kein Extra');
  assert.deepEqual(zustandPruefen(s), []);
});

test('Spezial: Stonehenge folgt der Jahreszeit, Petersdom zählt Wunder, CERN macht aus ruhender Forschung Gold, Big Ben zahlt Zinsen', () => {
  const s = neueWelt();
  const { v, stadt } = spielerMitStadt(s);
  mitWunder(s, v, stadt, 'stonehenge');
  for (const [jz, k] of [[0, 'nahrung_prozent'], [1, 'gold_prozent'], [2, 'produktion_prozent'], [3, 'kultur_prozent']]) {
    s.z.global.jahreszeit = jz; const b = s.boni(v);
    s.z.wunder.stonehenge.fertig = false; const b0 = s.boni(v); s.z.wunder.stonehenge.fertig = true;
    assert.equal(b[k] - b0[k], 15, `Jahreszeit ${jz}: ${k}`);
  }
  mitWunder(s, v, stadt, 'petersdom');
  assert.ok(s.boni(v).kultur_prozent >= 8, 'Petersdom: 2 Wunder = +8 %');
  v.forschung.aktiv = null;
  const g0 = rate(s, v).einnahmen;
  mitWunder(s, v, stadt, 'cern');
  const r = rate(s, v);
  assert.ok(r.cernGold > 0 && r.einnahmen > g0, 'CERN: Wissenschaft wird zu Gold');
  v.gold = 100000;
  mitWunder(s, v, stadt, 'big_ben');
  const rz = rate(s, v);
  assert.ok(rz.zinsen > 0 && rz.zinsen <= (rz.einnahmen - rz.zinsen) * 0.25 + 1e-6, 'Big Ben: Zinsen mit Obergrenze');
});

test('Spezial: Orbitale Großwerft gibt neuen Einheiten eine Beförderung, Asteroidenschild schützt vor Raketen', () => {
  const s = neueWelt();
  const { v, stadt } = spielerMitStadt(s);
  mitWunder(s, v, stadt, 'orbitalwerft_gross');
  stadt.bau = [{ art: 'einheit', id: 'krieger', fertig_um: s.t - 1, bezahlt: {} }];
  s.bauFertig(stadt.id);
  const e = s.einheitenVon(v.id).filter((x) => x.typ === 'krieger').sort((a, b) => b.id - a.id)[0];
  assert.ok(e && e.ep >= s.epBenoetigt({ befoerderungen: [] }), 'Einheit kann sofort befördert werden');
  // Stadt mit Schild heilt doppelt
  mitWunder(s, v, stadt, 'asteroidenschild');
  stadt.hp = 10; stadt.hp_um = s.t - 60 * 1000; delete stadt.angriff_um;
  const mit = s.stadtHp(stadt);
  s.z.wunder.asteroidenschild.fertig = false; const ohne = s.stadtHp(stadt); s.z.wunder.asteroidenschild.fertig = true;
  assert.ok(mit - 10 > (ohne - 10) * 1.9 || mit === s.stadtMaxHp(stadt), 'doppelte Heilung');
});

test('Spezial: Felder (Angkor Wat, Ozeanstadt), Leuchtfeuer-Einfluss, Satelliten-Sicht', async () => {
  const { karte } = await import('../public/shared/karte.js');
  const { GELAENDE } = await import('../public/shared/daten/gelaende.js');
  const { nachbarn } = await import('../public/shared/hex.js');
  const s = neueWelt();
  const { v, stadt } = spielerMitStadt(s);
  const k = karte();
  let land = -1, meer = -1;
  for (let i = 0; i < k.gelaende.length && (land < 0 || meer < 0); i++) {
    const g = GELAENDE[k.gelaende[i]]; if (!g || g.leer) continue;
    if (!g.wasser && land < 0 && !s.z.felder[i] && nachbarn(i).some((n) => GELAENDE[k.gelaende[n]]?.wasser)) land = i;
    if (g.wasser && !g.suesswasser && meer < 0 && !s.z.felder[i]) meer = i;
  }
  const n0 = s.feldErtrag(land, v).n, p0 = s.feldErtrag(meer, v).p;
  mitWunder(s, v, stadt, 'angkor_wat'); mitWunder(s, v, stadt, 'ozeanstadt');
  assert.equal(s.feldErtrag(land, v).n, n0 + 1);
  assert.equal(s.feldErtrag(meer, v).p, p0 + 2);
  // Leuchtfeuer: Einfluss bei bekannten Stadtstaaten wächst
  const ss = Object.values(s.z.voelker).find((x) => x.art === 'stadtstaat');
  ss.bekannt = { ...(ss.bekannt || {}), [v.id]: s.t }; v.bekannt[ss.id] = s.t; ss.einfluss = { [v.id]: 0 };
  mitWunder(s, v, stadt, 'leuchtfeuer');
  vorspulen(s, 3 * 3600 * 1000);
  assert.ok((ss.einfluss[v.id] || 0) > 0, 'Einfluss gewachsen');
  // Satelliten: Städte sehen weiter
  const vorher = s.sichtbareFelder(v.id).size;
  mitWunder(s, v, stadt, 'internationale_raumstation');
  assert.ok(s.sichtbareFelder(v.id).size > vorher, 'mehr sichtbare Felder');
  assert.deepEqual(zustandPruefen(s), []);
});

test('Migration 13->14: Städte des Volkes "Leif" bekommen nordische Namen', () => {
  const s = neueWelt();
  const { v, stadt } = spielerMitStadt(s, 'Leif');
  stadt.name = 'Leifstadt';
  const { v: w, stadt: andere } = spielerMitStadt(s, 'Anna');
  andere.name = 'Mamastadt';
  SCHRITTE[13](s.z, s);
  assert.equal(stadt.name, 'Leivgard');
  assert.equal(andere.name, 'Mamastadt', 'Städte anderer Völker bleiben');
  void v; void w;
});

test('Migration 14->15: Umbenennung ohne Groß-/Kleinschreibung, Volk heißt Leivar', () => {
  const s = neueWelt();
  const { v, stadt } = spielerMitStadt(s, 'Leif');
  stadt.name = 'pretty carolina ';
  SCHRITTE[14](s.z, s);
  assert.equal(stadt.name, 'Gullstrand');
  assert.equal(v.name, 'Leivar');
});

test('Migration 15->16: Volk heißt wieder Leif, Hauptstadt Lévaincourt, andere Städte französisch', () => {
  const s = neueWelt();
  const { v, stadt } = spielerMitStadt(s, 'Leivar');
  stadt.gebaeude.palast = 1;
  SCHRITTE[15](s.z, s);
  assert.equal(v.name, 'Leif');
  assert.equal(stadt.name, 'Lévaincourt');
});

test('Sprungtor und verstärkte Fusionswunder geben ihre Reichsboni', () => {
  const s = neueWelt();
  const { v, stadt } = spielerMitStadt(s);
  const b0 = { ...rate(s, v).boni };
  mitWunder(s, v, stadt, 'sprungtor');
  const b1 = rate(s, v).boni;
  assert.equal((b1.tempo_land || 0) - (b0.tempo_land || 0), 25);
  assert.equal((b1.tempo_see || 0) - (b0.tempo_see || 0), 25);
  assert.equal((b1.handelsrouten || 0) - (b0.handelsrouten || 0), 2);
  mitWunder(s, v, stadt, 'kuenstliche_sonne');
  assert.equal((rate(s, v).boni.produktion_prozent || 0) - (b0.produktion_prozent || 0), 10);
});

test('Interstellares Zeitalter hat mindestens drei Weltwunder', () => {
  assert.ok(WUNDER.filter((w) => w.zeitalter === 10).length >= 3);
});
