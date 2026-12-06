// Straße zu einer anderen Stadt: Der Arbeiter baut Feld für Feld bis zur Zielstadt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { neueWelt, spielerMitStadt, vorspulen } from './hilfen.mjs';
import { abstand, umkreis } from '../public/shared/hex.js';
import { zustandPruefen } from '../public/shared/engine/pruefung.js';

test('Straße bauen: Arbeiter baut eine durchgehende Straße zur zweiten Stadt', () => {
  const s = neueWelt();
  const { v, stadt } = spielerMitStadt(s);
  v.forschung.erforscht.rad = 1; v.forschung.erforscht.strassenbau = 1;
  // zweite Stadt 4 Felder entfernt auf Land
  const ziel = umkreis(stadt.feld, 4).find((i) => abstand(i, stadt.feld) === 4 && s.befehl(v.id, { art: 'ping' }) && !s.stadtAuf(i) && s.landWeg(stadt.feld, i, v.id));
  assert.ok(ziel != null, 'Zielfeld gefunden');
  const sied = s.einheitErzeugen(v.id, 'siedler', ziel);
  const r0 = s.befehl(v.id, { art: 'stadt_gruenden', einheit: sied.id });
  assert.ok(r0.ok, r0.fehler);
  const s2 = s.stadtAuf(ziel);
  const arb = s.einheitErzeugen(v.id, 'arbeiter', stadt.feld);
  const r = s.befehl(v.id, { art: 'strasse_bauen', einheit: arb.id, stadt: s2.id });
  assert.ok(r.ok, r.fehler);
  const weg = s.landWeg(stadt.feld, s2.feld, v.id).filter((i) => !s.stadtAuf(i));
  vorspulen(s, 3 * 24 * 3600 * 1000);
  for (const i of weg) assert.ok(s.z.felder[i]?.w, 'Feld ' + i + ' hat einen Weg');
  assert.equal(s.z.einheiten[arb.id].strassenbau, null, 'Auftrag beendet');
  assert.deepEqual(zustandPruefen(s), []);
});

test('Straße bauen: Wege stehen nicht mehr im Einzelfeld-Menü', () => {
  const s = neueWelt();
  const { v, stadt } = spielerMitStadt(s);
  const arb = s.einheitErzeugen(v.id, 'arbeiter', stadt.gebiet.find((i) => i !== stadt.feld));
  const l = s.frage(v.id, { art: 'verbesserungen', einheit: arb.id }).liste;
  assert.ok(!l.some((x) => ['pfad', 'strasse'].includes(x.id)));
});
