// Städte im Tauschangebot: anbieten, fordern, annehmen; eine übergebene Stadt behält nur, was der Empfänger erforscht hat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { neueWelt, spielerMitStadt } from './hilfen.mjs';
import { FORSCHUNGEN, DISTRIKT_VON_GEBAEUDE } from '../public/shared/daten/index.js';

function aufbau() {
  const s = neueWelt({ kiVoelker: false });
  const A = spielerMitStadt(s, 'Anna'), B = spielerMitStadt(s, 'Bert');
  for (const p of [A, B]) { s.aendern(p.v.id); p.v.schutz_bis = 0; p.v.gold = 10000; p.v.forschung.erforscht.tauschhandel = 1; }
  A.v.bekannt = { ...(A.v.bekannt || {}), [B.v.id]: 1 }; B.v.bekannt = { ...(B.v.bekannt || {}), [A.v.id]: 1 };
  const feld = s.startplatz(8);
  const st = s.stadtGruenden(A.v.id, feld, 'Tauschstadt');
  return { s, A, B, st };
}
const erforsche = (v, bisZeitalter) => { for (const f of FORSCHUNGEN) if (f.zeitalter <= bisZeitalter) v.forschung.erforscht[f.id] = 1; };
function tausch(s, von, an, gibt, will = {}) {
  const r = s.befehl(von.id, { art: 'tausch_angebot', an: an.id, gibt, will });
  if (!r.ok) return r;
  return s.befehl(an.id, { art: 'angebot_antwort', id: r.angebot, annehmen: true });
}

test('Stadt anbieten: Sie wechselt den Besitzer; Unbekanntes verschwindet, Bekanntes bleibt, Vorstufen ersetzen Neues', () => {
  const { s, A, B, st } = aufbau();
  erforsche(A.v, 4);
  erforsche(B.v, 3);
  for (const f of ['industrialisierung', 'monumentalbau', 'ackerbau', 'strassenbau']) delete B.v.forschung.erforscht[f];
  // Stadt mit Campus, Bibliothek, Universität, Fabrik, Pyramiden, Farm und Straße
  s.distriktSetzen?.(st, 'campus', st.gebiet.find((i) => i !== st.feld && !s.z.felder[i]?.d));
  st.gebaeude.bibliothek = 1; st.gebaeude.universitaet = 1; st.gebaeude.fabrik = 1;
  const fabrikDistrikt = DISTRIKT_VON_GEBAEUDE.fabrik;
  if (fabrikDistrikt) s.distriktSetzen?.(st, fabrikDistrikt, st.gebiet.find((i) => i !== st.feld && !s.z.felder[i]?.d));
  s.z.wunder.pyramiden = { volk: A.v.id, stadt: st.id, fertig: true, t: s.t };
  const farmFeld = st.gebiet.find((i) => i !== st.feld && !s.z.felder[i]?.d);
  s.setzeFeld(farmFeld, { v: 'farm', w: 'strasse' });
  const r = tausch(s, A.v, B.v, { staedte: [st.id] }, { gold: 100 });
  assert.equal(r.ok, true, r.fehler);
  assert.equal(st.volk, B.v.id, 'Stadt gehört jetzt Bert');
  assert.ok(st.gebaeude.bibliothek && st.gebaeude.universitaet, 'Bekanntes bleibt');
  assert.ok(!st.gebaeude.fabrik, 'Fabrik (Industrialisierung unbekannt) ist weg');
  assert.ok(st.distrikte?.[fabrikDistrikt], 'Industriezone (bekannt) bleibt');
  assert.ok(st.gebaeude.manufaktur, 'Fabrik wird zur Manufaktur herabgestuft');
  assert.equal(s.z.wunder.pyramiden, undefined, 'Pyramiden (Monumentalbau unbekannt) sind weg');
  assert.ok(!s.z.felder[farmFeld]?.v, 'Farm (Ackerbau unbekannt) ist weg');
  assert.equal(s.z.felder[farmFeld]?.w, 'pfad', 'Straße wird zum Pfad');
  assert.equal(s.besitzer(farmFeld), B.v.id, 'Gebiet gehört Bert');
  assert.ok(B.v.gold < 10000 && A.v.gold > 10000 - 1, 'Gold ging an Anna');
});

test('Unbekannter Distrikt verschwindet samt seinen Gebäuden; Hauptstadt, Stadtstaaten und fremde Städte gehen nicht', () => {
  const { s, A, B, st } = aufbau();
  erforsche(A.v, 2);
  delete B.v.forschung.erforscht.schrift;
  const df = st.gebiet.find((i) => i !== st.feld && !s.z.felder[i]?.d);
  s.distriktSetzen(st, 'campus', df);
  st.gebaeude.bibliothek = 1;
  // Hauptstadt nie
  let r = s.befehl(A.v.id, { art: 'tausch_angebot', an: B.v.id, gibt: { staedte: [A.stadt.id] }, will: {} });
  assert.equal(r.ok, false); assert.match(r.fehler, /Hauptstadt/);
  // fremde Stadt nicht anbieten
  r = s.befehl(A.v.id, { art: 'tausch_angebot', an: B.v.id, gibt: { staedte: [B.stadt.id] }, will: {} });
  assert.equal(r.ok, false);
  // Stadtstaaten nehmen keine Städte
  const ss = s.alleVoelker().find((x) => x.art === 'stadtstaat');
  A.v.bekannt[ss.id] = 1;
  r = s.befehl(A.v.id, { art: 'tausch_angebot', an: ss.id, gibt: { staedte: [st.id] }, will: {} });
  assert.equal(r.ok, false); assert.match(r.fehler, /nur Spieler/);
  // Das Angebot zeigt vorher, was verloren geht
  r = s.befehl(A.v.id, { art: 'tausch_angebot', an: B.v.id, gibt: { staedte: [st.id] }, will: {} });
  assert.equal(r.ok, true, r.fehler);
  const ans = s.ansichtFuer(B.v.id).angebote[r.angebot];
  assert.ok(ans.stadt_info[st.id].verlust.some((x) => /Campus/.test(x)), JSON.stringify(ans.stadt_info));
  r = s.befehl(B.v.id, { art: 'angebot_antwort', id: r.angebot, annehmen: true });
  assert.equal(r.ok, true, r.fehler);
  assert.equal(st.volk, B.v.id);
  assert.ok(!st.distrikte?.campus, 'Campus weg');
  assert.ok(!st.gebaeude.bibliothek, 'Bibliothek mit dem Campus weg');
  assert.ok(!s.z.felder[df]?.d, 'Feld ohne Distrikt');
});

test('Stadt fordern: Bert gibt seine Stadt gegen Gold; Annas Einheiten im Gebiet ziehen ab', () => {
  const { s, A, B } = aufbau();
  const feld = s.startplatz(8);
  const st = s.stadtGruenden(B.v.id, feld, 'Bertsdorf');
  const r1 = s.befehl(A.v.id, { art: 'tausch_angebot', an: B.v.id, gibt: { gold: 500 }, will: { staedte: [st.id] } });
  assert.equal(r1.ok, true, r1.fehler);
  const e = s.einheitErzeugen(B.v.id, 'krieger', st.gebiet.find((i) => i !== st.feld && !s.einheitenAuf(i).length));
  const r = s.befehl(B.v.id, { art: 'angebot_antwort', id: r1.angebot, annehmen: true });
  assert.equal(r.ok, true, r.fehler);
  assert.equal(st.volk, A.v.id);
  assert.notEqual(s.besitzer(e.feld), A.v.id, 'Berts Krieger hat das Gebiet verlassen');
});
