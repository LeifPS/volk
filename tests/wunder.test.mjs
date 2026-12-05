// Weltwunder: ein Wunder pro Volk und Zeitalter; Migration gibt überzählige Wunder ab.
import test from 'node:test';
import assert from 'node:assert/strict';
import { neueWelt, spielerMitStadt } from './hilfen.mjs';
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
