// Religion ist aus (FUNKTIONEN.religion = false): keine Spur von Glaube in Daten und Spielstand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { neueWelt, spielerMitStadt } from './hilfen.mjs';
import { DISTRIKTE, EINHEITEN, CIVICS, REGIERUNGEN, POLITIKKARTEN, LAGER_NAMEN, RELIGIOES, FORSCHUNGEN } from '../public/shared/daten/index.js';
import { SCHRITTE } from '../public/shared/engine/migration.js';
import { zustandPruefen } from '../public/shared/engine/pruefung.js';

test('Ohne Religion: kein Heiligtum, keine religiösen Einheiten, keine Glaube-Boni in den Daten', () => {
  assert.ok(!DISTRIKTE.some((d) => d.id === 'heiligtum'));
  assert.ok(!EINHEITEN.some((e) => e.faehigkeiten?.includes('missionieren')));
  assert.ok(!CIVICS.some((c) => c.freischaltet.some((x) => x.id === 'glaube_prozent' || RELIGIOES.has(x.art + ':' + x.id))));
  assert.ok(!FORSCHUNGEN.some((f) => f.freischaltet.some((x) => RELIGIOES.has(x.art + ':' + x.id))));
  assert.ok(!REGIERUNGEN.some((r) => r.bonus?.glaube_prozent));
  assert.ok(!POLITIKKARTEN.some((k) => Object.keys(k.wirkung || {}).some((w) => /glaube|heiligtum/.test(w))));
  assert.ok(!('glaube' in LAGER_NAMEN));
});

test('Ohne Religion: Heiligtum und Schrein nicht baubar, kein Glaube-Einkommen', () => {
  const s = neueWelt({ kiVoelker: false });
  const { v } = spielerMitStadt(s);
  for (const f of FORSCHUNGEN) v.forschung.erforscht[f.id] = 1;
  assert.equal(s.freigeschaltet(v, 'distrikt', 'heiligtum'), false);
  assert.equal(s.freigeschaltet(v, 'gebaeude', 'schrein'), false);
  assert.equal(s.freigeschaltet(v, 'einheit', 'apostel'), false);
  assert.equal(s.raten(v.id).glaube || 0, 0);
});

test('Migration 9 -> 10: Heiligtümer, ihre Gebäude, religiöse Einheiten und Glaube verschwinden', () => {
  const s = neueWelt({ kiVoelker: false });
  const { v, stadt } = spielerMitStadt(s);
  const feld = Object.keys(s.z.felder).map(Number).find((i) => i !== stadt.feld && s.besitzer(i) === v.id && !s.z.felder[i].d) ?? stadt.feld + 1;
  stadt.distrikte = { ...(stadt.distrikte || {}), heiligtum: { feld, spez: null } };
  s.setzeFeld(feld, { d: 'heiligtum' });
  stadt.gebaeude.schrein = 1; stadt.gebaeude.tempel = 1;
  stadt.glauben = { sonnenweg: 0.8 };
  stadt.bau = [...(stadt.bau || []), { art: 'gebaeude', id: 'kathedrale', start: s.t, fertig_um: s.t + 1000 }];
  s.z.einheiten[999999] = { id: 999999, volk: v.id, typ: 'missionar', feld: stadt.feld, hp: 100 };
  v.glaube = 500;
  SCHRITTE[9](s.z, s);
  assert.ok(!stadt.distrikte.heiligtum);
  assert.ok(!s.z.felder[feld]?.d);
  assert.ok(!stadt.gebaeude.schrein && !stadt.gebaeude.tempel);
  assert.ok(!stadt.bau.some((b) => b.id === 'kathedrale'));
  assert.deepEqual(stadt.glauben, {});
  assert.ok(!s.z.einheiten[999999]);
  assert.equal(v.glaube, 0);
  assert.deepEqual(zustandPruefen(s), []);
});

test('Ohne Religion: jedes Naturwunder gibt weiter einen Distrikt-Bonus (Flüsterwald dann fürs Theater)', async () => {
  const { NATURWUNDER } = await import('../public/shared/daten/index.js');
  for (const n of NATURWUNDER) { assert.ok(Object.keys(n.nachbar || {}).length, n.id); assert.ok(!('heiligtum' in n.nachbar)); }
});
