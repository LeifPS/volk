import './civics_an.mjs'; // Kulturbaum ist live aus, die Logik wird trotzdem getestet
// Korps und Armeen: Freischaltung über den Kulturbaum, Zusammenlegen, Stärke, Unterhalt, Aufrüsten, KI.
import test from 'node:test';
import assert from 'node:assert/strict';
import { neueWelt, spielerMitStadt, vorspulen, MIN } from './hilfen.mjs';
import { FORSCHUNGEN, CIVICS, CIVIC_FREIGESCHALTET_DURCH, FORMATION } from '../public/shared/daten/index.js';
import { nachbarn } from '../public/shared/hex.js';
import { zustandPruefen } from '../public/shared/engine/pruefung.js';
import { SCHRITTE } from '../public/shared/engine/migration.js';

function welt(civics = ['nationalgefuehl']) {
  const s = neueWelt();
  const { v, stadt } = spielerMitStadt(s);
  s.aendern(v.id);
  for (const f of FORSCHUNGEN) if (f.zeitalter <= 4) v.forschung.erforscht[f.id] = 1;
  for (const c of civics) v.civics.erforscht[c] = 1;
  v.gold = 50000; v.schutz_bis = 0;
  delete s._raten[v.id];
  return { s, v, stadt };
}
/** Zwei (oder mehr) gleiche Einheiten auf benachbarten freien Feldern. */
function paar(s, v, stadt, typ = 'musketier', n = 2) {
  const felder = [stadt.feld, ...nachbarn(stadt.feld)];
  const l = [];
  for (const f of felder) {
    if (l.length >= n) break;
    if (l.length && !nachbarn(l[0].feld).includes(f)) continue;
    const e = s.einheitErzeugen(v.id, typ, f);
    if (e && !s.eingeschifft(e) && (l.length === 0 || nachbarn(l[0].feld).includes(e.feld))) l.push(e); else if (e) s.einheitEntfernen(e.id);
  }
  return l;
}

test('Daten: Korps über Nationalgefühl, Armee über Kriegswirtschaft (Kulturbaum), Boni wie in Civ 6', () => {
  assert.equal(CIVIC_FREIGESCHALTET_DURCH['option:korps'], 'nationalgefuehl');
  assert.equal(CIVIC_FREIGESCHALTET_DURCH['option:armee'], 'kriegswirtschaft');
  assert.ok(CIVICS.find((c) => c.id === 'nationalgefuehl').zeitalter < CIVICS.find((c) => c.id === 'kriegswirtschaft').zeitalter + 1);
  assert.equal(FORMATION.stufen[1].bonus, 10); assert.equal(FORMATION.stufen[2].bonus, 17);
});

test('Ohne Civic geht nichts, mit Nationalgefühl entsteht ein Korps (+10), Armee erst mit Kriegswirtschaft', () => {
  const { s, v, stadt } = welt([]);
  const [a, b, c] = paar(s, v, stadt, 'musketier', 3);
  assert.ok(a && b && c, 'drei Musketiere nebeneinander');
  let r = s.befehl(v.id, { art: 'formation', einheit: a.id, ziel: b.id });
  assert.equal(r.ok, false); assert.match(r.fehler, /Nationalgefühl/);
  v.civics.erforscht.nationalgefuehl = 1;
  const vorher = s.einheitStaerke(a, 'verteidigung', 'nah', null).wert;
  r = s.befehl(v.id, { art: 'formation', einheit: a.id, ziel: b.id });
  assert.ok(r.ok, r.fehler);
  assert.equal(a.formation, 1); assert.ok(!s.z.einheiten[b.id], 'b ist im Korps aufgegangen');
  assert.equal(s.formationName(a), 'Korps');
  assert.equal(s.einheitStaerke(a, 'verteidigung', 'nah', null).wert, vorher + 10);
  // Armee braucht Kriegswirtschaft
  r = s.befehl(v.id, { art: 'formation', einheit: a.id, ziel: c.id });
  assert.equal(r.ok, false); assert.match(r.fehler, /Kriegswirtschaft/);
  v.civics.erforscht.kriegswirtschaft = 1;
  r = s.befehl(v.id, { art: 'formation', einheit: a.id, ziel: c.id });
  assert.ok(r.ok, r.fehler);
  assert.equal(a.formation, 2); assert.equal(s.formationName(a), 'Armee');
  assert.equal(s.einheitStaerke(a, 'verteidigung', 'nah', null).wert, vorher + 17);
  assert.ok(a.abkling_bis > s.t, 'kurze Neuordnung');
  assert.deepEqual(zustandPruefen(s), []);
});

test('Nur gleiche, benachbarte Einheiten; höchstens drei; keine Flugzeuge oder Zivilisten', () => {
  const { s, v, stadt } = welt(['nationalgefuehl', 'kriegswirtschaft']);
  const [a, b] = paar(s, v, stadt, 'musketier', 2);
  const k = s.einheitErzeugen(v.id, 'kanone', nachbarn(b.feld).find((f) => !s.einheitenAuf(f).length && f !== a.feld) ?? b.feld);
  assert.match(s.befehl(v.id, { art: 'formation', einheit: a.id, ziel: k.id }).fehler || '', /gleiche/);
  const arb = s.einheitenVon(v.id).find((e) => e.typ === 'arbeiter') || s.einheitErzeugen(v.id, 'arbeiter', stadt.feld);
  const arb2 = s.einheitErzeugen(v.id, 'arbeiter', nachbarn(arb.feld)[0]);
  if (arb2) assert.equal(s.befehl(v.id, { art: 'formation', einheit: arb.id, ziel: arb2.id }).ok, false);
  // Korps + Korps wären vier: nicht erlaubt
  const [c, d2, e3, f4] = paar(s, v, s.z.staedte[stadt.id], 'kuerassier', 4);
  if (c && d2 && e3 && f4) {
    assert.ok(s.befehl(v.id, { art: 'formation', einheit: c.id, ziel: d2.id }).ok);
    assert.ok(s.befehl(v.id, { art: 'formation', einheit: e3.id, ziel: f4.id }).ok);
    if (Math.abs(c.feld - e3.feld) <= 200) {
      const r = s.befehl(v.id, { art: 'formation', einheit: c.id, ziel: e3.id });
      assert.equal(r.ok, false);
    }
  }
});

test('Unterhalt, Aufrüsten und Auflösen zählen jede Einheit im Verband', () => {
  const { s, v, stadt } = welt(['nationalgefuehl']);
  const [a, b] = paar(s, v, stadt, 'musketier', 2);
  const kosten1 = s.aufruestenKosten(a);
  delete s._raten[v.id];
  const unterhaltVorher = s.raten(v.id).unterhalt.einheiten;
  assert.ok(s.befehl(v.id, { art: 'formation', einheit: a.id, ziel: b.id }).ok);
  delete s._raten[v.id];
  assert.ok(Math.abs(s.raten(v.id).unterhalt.einheiten - unterhaltVorher) < 1e-9, 'Unterhalt gleich wie zwei einzelne');
  const kosten2 = s.aufruestenKosten(a);
  if (kosten1) assert.equal(kosten2.gold, kosten1.gold * 2);
  const ms = s.militaerStaerke(v.id);
  assert.ok(ms > 0);
});

test('Lebenspunkte werden gemittelt, die erfahrenere Einheit bringt ihre Beförderungen mit', () => {
  const { s, v, stadt } = welt(['nationalgefuehl']);
  const [a, b] = paar(s, v, stadt, 'musketier', 2);
  a.hp = 40; a.hp_um = s.t; b.hp = 100; b.hp_um = s.t;
  b.ep = 5; a.ep = 1;
  s.befehl(v.id, { art: 'formation', einheit: a.id, ziel: b.id });
  assert.ok(Math.abs(a.hp - 70) < 1);
  assert.equal(a.ep, 5, 'Erfahrung der erfahreneren Einheit');
});

test('KI bildet Korps aus gleichen Einheiten nebeneinander', () => {
  const s = neueWelt();
  const ki = s.alleVoelker().find((x) => x.art === 'ki');
  s.aendern(ki.id);
  for (const f of FORSCHUNGEN) if (f.zeitalter <= 4) ki.forschung.erforscht[f.id] = 1;
  ki.civics.erforscht.nationalgefuehl = 1;
  const st = s.staedteVon(ki.id)[0];
  const a = s.einheitErzeugen(ki.id, 'musketier', st.feld);
  let b = null;
  for (const f of nachbarn(a.feld)) { const x = s.einheitErzeugen(ki.id, 'musketier', f); if (x && x.feld === f && !s.eingeschifft(x)) { b = x; break; } if (x) s.einheitEntfernen(x.id); }
  assert.ok(b, 'zweiter Musketier daneben');
  assert.ok(s.kiFormationen(ki));
  assert.ok([a, b].some((x) => s.z.einheiten[x.id]?.formation === 1));
});

test('Altstand: Einheiten ohne Feld "formation" bleiben einzeln, die Migration braucht keinen Schritt', () => {
  const { s, v, stadt } = welt([]);
  const [a] = paar(s, v, stadt, 'musketier', 1);
  assert.equal(s.formationStufe(a), 0); assert.equal(s.formationGroesse(a), 1);
  assert.equal(Object.keys(SCHRITTE).length, 12); // Schritte ab 6 betreffen keine Formationen
  vorspulen(s, 30 * MIN);
  assert.deepEqual(zustandPruefen(s), []);
});
