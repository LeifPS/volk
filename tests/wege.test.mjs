import test from 'node:test';
import assert from 'node:assert/strict';
import { neueWelt, spielerMitStadt, Spiel } from './hilfen.mjs';
import { FREIGESCHALTET_DURCH } from '../public/shared/daten/index.js';

/** Drei eigene Landfelder der Stadt (ohne Stadtfeld) für Straßen. */
function wegFelder(s, stadt, n = 3) {
  const k = s.z.staedte[stadt.id];
  return k.gebiet.filter((i) => i !== k.feld && !s.stadtAuf(i)).slice(0, n);
}
const lerne = (s, v, vid) => { v.forschung.erforscht[FREIGESCHALTET_DURCH['verbesserung:' + vid]] = 1; };

test('Neue Straßen-Forschung wertet alle eigenen Straßen auf und lässt Verbindungen und fremde Straßen unberührt', () => {
  const s = neueWelt();
  const A = spielerMitStadt(s, 'Strassler'), B = spielerMitStadt(s, 'Nachbar');
  lerne(s, A.v, 'pfad');
  const fl = wegFelder(s, A.stadt, 3);
  for (const i of fl) s.verbesserungSetzen(i, 'pfad');
  const kanten = fl.map((i) => s.z.felder[i].wk || 0);
  // Straße im Gebiet eines anderen Volkes bleibt, wie sie ist
  const fremd = wegFelder(s, B.stadt, 1)[0];
  s.verbesserungSetzen(fremd, 'pfad');
  assert.deepEqual(fl.map((i) => s.z.felder[i].w), ['pfad', 'pfad', 'pfad']);

  // Straßenbau läuft ab und wird fertig (der normale Weg, nicht der Direktaufruf)
  A.v.forschung.aktiv = FREIGESCHALTET_DURCH['verbesserung:strasse']; A.v.forschung.fortschritt = 0;
  s.forschungFertig(A.v.id);

  assert.deepEqual(fl.map((i) => s.z.felder[i].w), ['strasse', 'strasse', 'strasse']);
  assert.deepEqual(fl.map((i) => s.z.felder[i].wk || 0), kanten, 'Verbindungen unverändert');
  assert.equal(s.z.felder[fremd].w, 'pfad', 'Fremdes Gebiet bleibt');
  assert.ok(A.v.meldungen.some((m) => /automatisch zu Straße ausgebaut/.test(m.text)));
});

test('Altspielstand: beim Laden werden alle Straßen auf die beste bekannte Stufe gebracht, genau einmal', () => {
  const s = neueWelt();
  const A = spielerMitStadt(s, 'Altlast');
  lerne(s, A.v, 'pfad'); lerne(s, A.v, 'strasse'); lerne(s, A.v, 'pflasterstrasse');
  const fl = wegFelder(s, A.stadt, 3);
  for (const i of fl) s.verbesserungSetzen(i, 'pfad');
  s.verbesserungSetzen(fl[2], 'pflasterstrasse');
  const z = JSON.parse(JSON.stringify(s.z));
  delete z.global.wege_aufwertung_v;   // so sieht eine Welt vor diesem Update aus
  const neu = new Spiel(z);
  assert.deepEqual(fl.map((i) => neu.z.felder[i].w), ['pflasterstrasse', 'pflasterstrasse', 'pflasterstrasse']);
  assert.equal(neu.z.global.wege_aufwertung_v, 1);
  // zweiter Ladevorgang ändert nichts mehr
  const z2 = JSON.parse(JSON.stringify(neu.z));
  const noch = new Spiel(z2);
  assert.deepEqual(noch.z.felder, neu.z.felder);
  // Erträge und Stände bleiben stimmig
  assert.ok(noch.raten(A.v.id));
});

test('Eine bessere Straße wird nie herabgestuft', () => {
  const s = neueWelt();
  const A = spielerMitStadt(s, 'Gut');
  lerne(s, A.v, 'pfad'); lerne(s, A.v, 'strasse');
  const i = wegFelder(s, A.stadt, 1)[0];
  s.z.felder[i] = { w: 'pflasterstrasse' };
  s.wegeAufwerten();
  assert.equal(s.z.felder[i].w, 'pflasterstrasse');
});
