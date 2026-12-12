// Etappe 5 (Aufräumen und Fehlersuche): Transporte mit Verbänden, Ladung von Ladung, verwaiste Einheiten, Eurekas ohne Religion/Kulturbaum.
import test from 'node:test';
import assert from 'node:assert/strict';
import { neueWelt, spielerMitStadt } from './hilfen.mjs';
import { FORSCHUNGEN } from '../public/shared/daten/index.js';
import { FUNKTIONEN } from '../public/shared/regeln.js';
import { SCHRITTE } from '../public/shared/engine/migration.js';
import { zustandPruefen } from '../public/shared/engine/pruefung.js';

function welt() {
  const s = neueWelt({ kiVoelker: false });
  const { v, stadt } = spielerMitStadt(s);
  return { s, v, stadt };
}

test('Transport: ein Korps an Bord belegt zwei Plätze, eine Armee drei', () => {
  const { s, v, stadt } = welt();
  const schiff = s.einheitErzeugen(v.id, 'transportschiff', stadt.feld);
  const a = s.einheitErzeugen(v.id, 'musketier', stadt.feld);
  assert.equal(s.ladePlaetze(schiff), 2);
  a.in = schiff.id; a.formation = 1; // Korps aus zwei Musketieren
  assert.equal(s.ladungBelegt(schiff), 2, 'Korps zählt doppelt');
  a.formation = 2;
  assert.equal(s.ladungBelegt(schiff), 3, 'Armee zählt dreifach');
  // Ein weiterer Krieger passt dann nicht mehr hinein
  const k = s.einheitErzeugen(v.id, 'krieger', stadt.feld);
  assert.ok(s.ladungBelegt(schiff) + s.formationGroesse(k) > s.ladePlaetze(schiff));
});

test('Sinkt ein Träger, gehen Flugzeuge und die Fallschirmjäger darin mit unter (keine verwaisten Einheiten)', () => {
  const { s, v, stadt } = welt();
  const traeger = s.einheitErzeugen(v.id, 'flugzeugtraeger', stadt.feld);
  const jaeger = s.einheitErzeugen(v.id, 'jagdflugzeug', stadt.feld);
  const fj = s.einheitErzeugen(v.id, 'fallschirmjaeger', stadt.feld);
  jaeger.in = traeger.id; fj.in = jaeger.id;
  s.positionenNeu();
  s.einheitEntfernen(traeger.id);
  assert.equal(s.z.einheiten[jaeger.id], undefined);
  assert.equal(s.z.einheiten[fj.id], undefined, 'Fallschirmjäger ist mit untergegangen');
  assert.deepEqual(zustandPruefen(s).filter((p) => /fehlende Einheit/.test(p)), []);
});

test('Migration 17 -> 18 entfernt verwaiste Ladung (auch mehrstufig), Spione bleiben', () => {
  const { s, v, stadt } = welt();
  const a = s.einheitErzeugen(v.id, 'jagdflugzeug', stadt.feld);
  const b = s.einheitErzeugen(v.id, 'fallschirmjaeger', stadt.feld);
  const spion = s.einheitErzeugen(v.id, 'krieger', stadt.feld);
  a.in = 999999; b.in = a.id; spion.in = -1; // -1 = verdeckt (Spion im Einsatz)
  SCHRITTE[17](s.z, s);
  assert.equal(s.z.einheiten[a.id], undefined);
  assert.equal(s.z.einheiten[b.id], undefined);
  assert.ok(s.z.einheiten[spion.id], 'verdeckte Einheiten bleiben');
});

test('Ohne Religion und Kulturbaum: jede Eureka ist erfüllbar', () => {
  const tot = new Set([...(FUNKTIONEN.religion ? [] : ['pantheon', 'religion']), ...(FUNKTIONEN.civics ? [] : ['karten', 'civic', 'regierung'])]);
  const schlecht = FORSCHUNGEN.filter((f) => f.eureka && tot.has(f.eureka.bed.art)).map((f) => f.id);
  assert.deepEqual(schlecht, []);
});

test('Stadtstaat ohne Stadt: keine Boni mehr für Freunde, keine Geschenke', () => {
  const { s, v } = welt();
  const ss = s.alleVoelker().find((x) => x.art === 'stadtstaat');
  s.aendern(v.id); v.gold = 5000; v.bekannt = { ...(v.bekannt || {}), [ss.id]: 1 }; ss.bekannt = { ...(ss.bekannt || {}), [v.id]: 1 };
  ss.einfluss = { [v.id]: 60 };
  delete s._raten[v.id];
  const mit = JSON.stringify(s.raten(v.id).boni);
  for (const st of s.staedteVon(ss.id)) { delete s.z.staedte[st.id]; }
  s.listenNeu(); delete s._raten[v.id];
  const ohne = JSON.stringify(s.raten(v.id).boni);
  assert.notEqual(mit, ohne, 'Bonus fällt weg');
  const r = s.befehl(v.id, { art: 'stadtstaat_geschenk', stadtstaat: ss.id, gold: 100 });
  assert.equal(r.ok, false); assert.match(r.fehler, /keine Stadt mehr/);
});
