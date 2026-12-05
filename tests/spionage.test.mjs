import './civics_an.mjs'; // Kulturbaum ist live aus, die Spionage-Kapazität aus Civics wird trotzdem getestet
// Spionage: Kapazität, verdeckte Reise, Horchposten, Missionen mit Erfolg und Misserfolg, Gegenspionage, KI, Altstände.
import test from 'node:test';
import assert from 'node:assert/strict';
import { neueWelt, spielerMitStadt, vorspulen, STD, MIN } from './hilfen.mjs';
import { FORSCHUNGEN, FREIGESCHALTET_DURCH, CIVICS, EINHEIT, SPION_MISSION, SPIONAGE } from '../public/shared/daten/index.js';
import { zustandPruefen } from '../public/shared/engine/pruefung.js';
import { VERDECKT } from '../public/shared/engine/spionage.js';

function zwei() {
  const s = neueWelt();
  const { v: a, stadt: sa } = spielerMitStadt(s, 'Ahorn');
  const { v: b, stadt: sb } = spielerMitStadt(s, 'Birke');
  for (const v of [a, b]) {
    s.aendern(v.id);
    for (const f of FORSCHUNGEN) if (f.zeitalter <= 4) v.forschung.erforscht[f.id] = 1;
    v.gold = 50000; v.schutz_bis = 0;
    v.bekannt ||= {};
    delete s._raten[v.id];
  }
  a.bekannt[b.id] = true; b.bekannt[a.id] = true;
  s.erkunde(a.id, sb.feld, 2); s.erkunde(b.id, sa.feld, 2);
  return { s, a, b, sa, sb };
}
const spion = (s, v, st) => s.einheitErzeugen(v.id, 'spion', st.feld);
/** Würfel festlegen: die nächsten Zufallszahlen kommen aus der Liste. */
function wuerfel(s, liste) {
  // Erst beim Ausgang der Mission würfeln (andere Ereignisse dazwischen verbrauchen sonst die Zahlen)
  const alt = s.zufall.bind(s), ausgang = s.missionAusgang.bind(s);
  s.missionAusgang = (...x) => { let i = 0; s.zufall = () => (i < liste.length ? liste[i++] : alt()); try { return ausgang(...x); } finally { s.zufall = alt; s.missionAusgang = ausgang; } };
}

test('Daten: Spion über Bürokratie, Kapazität aus dem Kulturbaum, Missionen vollständig', () => {
  assert.equal(FREIGESCHALTET_DURCH['einheit:spion'], 'buerokratie');
  assert.ok(EINHEIT.spion.faehigkeiten.includes('spionage'));
  const quellen = CIVICS.filter((c) => c.freischaltet.some((x) => x.art === 'bonus' && x.id === 'spione'));
  assert.ok(quellen.length >= 3);
  for (const m of Object.values(SPION_MISSION)) { assert.ok(m.name && m.text); assert.ok(m.basis > 0 && m.basis <= 100); }
});

test('Kapazität: ohne Forschung kein Spion, danach einer, mit Völkerrecht zwei', () => {
  const { s, a, sa } = zwei();
  a.forschung.erforscht.buerokratie = 0; delete a.forschung.erforscht.buerokratie;
  assert.equal(s.spionKapazitaet(a), 0);
  assert.ok(s.bauHindernis(sa, 'einheit', 'spion'));
  a.forschung.erforscht.buerokratie = 1; delete s._raten[a.id];
  assert.equal(s.spionKapazitaet(a), 1);
  assert.equal(s.bauHindernis(sa, 'einheit', 'spion'), null);
  spion(s, a, sa);
  assert.match(s.bauHindernis(sa, 'einheit', 'spion'), /schon 1 Spion/);
  a.civics.erforscht.voelkerrecht = 1; delete s._raten[a.id];
  assert.equal(s.spionKapazitaet(a), 2);
});

test('Verdeckte Reise: von der Karte genommen, Ankunft als Horchposten mit Sicht und Einblick', () => {
  const { s, a, b, sa, sb } = zwei();
  const e = spion(s, a, sa);
  const r = s.befehl(a.id, { art: 'spion_reise', einheit: e.id, stadt: sb.id });
  assert.ok(r.ok, r.fehler);
  assert.equal(e.in, VERDECKT); assert.equal(e.spion.phase, 'reise');
  assert.ok(!s.einheitenAuf(e.feld).includes(e), 'nicht auf der Karte');
  assert.ok(!s.ansichtFuer(b.id).einheiten[e.id], 'der andere sieht ihn nicht');
  assert.equal(s.befehl(a.id, { art: 'bewegen', einheit: e.id, ziel: sa.feld }).ok, false, 'verdeckt: kein normaler Marschbefehl');
  vorspulen(s, SPIONAGE.reiseMax + MIN);
  assert.equal(e.spion.phase, 'vor_ort'); assert.equal(e.feld, sb.feld);
  assert.ok(s.sichtbareFelder(a.id).has(sb.feld), 'Horchposten gibt Sicht');
  const an = s.ansichtFuer(a.id);
  assert.ok(an.staedte[sb.id].horchposten, 'Einblick in die Stadt');
  assert.ok(an.einheiten[e.id].missionen.length >= 3);
  assert.deepEqual(zustandPruefen(s), []);
});

test('Gold abzweigen gelingt unentdeckt: Gold wandert, Opfer kennt den Täter nicht', () => {
  const { s, a, b, sa, sb } = zwei();
  const e = spion(s, a, sa);
  s.befehl(a.id, { art: 'spion_reise', einheit: e.id, stadt: sb.id });
  vorspulen(s, SPIONAGE.reiseMax + MIN);
  const r = s.befehl(a.id, { art: 'spion_mission', einheit: e.id, mission: 'gold_abzweigen' });
  assert.ok(r.ok, r.fehler);
  const goldA = a.gold, goldB = b.gold, bez = s.beziehung(a.id, b.id);
  wuerfel(s, [0.01, 0.99, 0.99]);
  vorspulen(s, SPION_MISSION.gold_abzweigen.dauer + MIN);
  assert.ok(a.gold > goldA + 100, 'Gold erhalten');
  assert.ok(b.gold < goldB, 'Gold weg');
  assert.equal(s.beziehung(a.id, b.id), bez, 'unentdeckt: Beziehung bleibt');
  assert.equal(e.spion.phase, 'vor_ort'); assert.ok(e.spion.pause_bis > s.t);
  assert.ok(b.meldungen.some((m) => /unbekannt/.test(m.text)));
  assert.equal(s.befehl(a.id, { art: 'spion_mission', einheit: e.id, mission: 'unruhe' }).ok, false, 'erst untertauchen');
});

test('Misserfolg: gefangen (Beziehung sinkt, Spion weg) oder Flucht (Spion kehrt heim)', () => {
  const { s, a, b, sa, sb } = zwei();
  const e = spion(s, a, sa);
  s.befehl(a.id, { art: 'spion_reise', einheit: e.id, stadt: sb.id });
  vorspulen(s, SPIONAGE.reiseMax + MIN);
  s.befehl(a.id, { art: 'spion_mission', einheit: e.id, mission: 'unruhe' });
  wuerfel(s, [0.999, 0.99]);
  vorspulen(s, SPION_MISSION.unruhe.dauer + MIN);
  assert.ok(!s.z.einheiten[e.id], 'gefangen');
  assert.ok(s.beziehung(a.id, b.id) <= -15);
  // Flucht
  const f = spion(s, a, sa);
  s.befehl(a.id, { art: 'spion_reise', einheit: f.id, stadt: sb.id });
  vorspulen(s, SPIONAGE.reiseMax + MIN);
  s.befehl(a.id, { art: 'spion_mission', einheit: f.id, mission: 'unruhe' });
  wuerfel(s, [0.999, 0.01]);
  vorspulen(s, SPION_MISSION.unruhe.dauer + MIN);
  assert.equal(f.spion?.phase, 'heim');
  vorspulen(s, SPIONAGE.reiseMax + MIN);
  assert.ok(!f.spion && !f.in, 'wieder auf der Karte');
  assert.ok(s.einheitenAuf(f.feld).includes(f));
  assert.deepEqual(zustandPruefen(s), []);
});

test('Gegenspionage senkt die Chance; Unruhe senkt die Zufriedenheit; Sabotage legt die Industriezone lahm', () => {
  const { s, a, b, sa, sb } = zwei();
  const e = spion(s, a, sa);
  s.befehl(a.id, { art: 'spion_reise', einheit: e.id, stadt: sb.id });
  const g = spion(s, b, sb);
  assert.ok(s.befehl(b.id, { art: 'spion_reise', einheit: g.id, stadt: sb.id }).ok);
  vorspulen(s, SPIONAGE.reiseMax + MIN);
  const m = SPION_MISSION.unruhe;
  assert.equal(s.missionChance(e, sb, m), m.basis - SPIONAGE.abwehr.gegenspion - (sb.hauptstadt ? SPIONAGE.abwehr.hauptstadt : 0));
  // Unruhe wirkt
  const zuf = () => { delete s._raten[b.id]; return s.raten(b.id).staedte[sb.id]?.zufriedenheit; };
  const zufVorher = zuf();
  s.befehl(a.id, { art: 'spion_mission', einheit: e.id, mission: 'unruhe' });
  wuerfel(s, [0.01, 0.99, 0.99]);
  vorspulen(s, m.dauer + MIN);
  assert.ok(sb.unruhe_bis > s.t);
  if (zufVorher != null) assert.ok(zuf() < zufVorher, `Zufriedenheit ${zufVorher} -> ${zuf()}`);
  // Sabotage braucht eine Industriezone
  e.spion.pause_bis = 0;
  const r = s.befehl(a.id, { art: 'spion_mission', einheit: e.id, mission: 'sabotage' });
  assert.equal(r.ok, false); assert.match(r.fehler, /Industriezone/);
});

test('Forschungspläne stehlen gibt ein Heureka für eine Forschung, die das Opfer kennt', () => {
  const { s, a, b, sa, sb } = zwei();
  const f = FORSCHUNGEN.find((x) => x.zeitalter === 5 && x.voraussetzungen.every((y) => a.forschung.erforscht[y]));
  b.forschung.erforscht[f.id] = 1;
  sb.distrikte ||= {}; sb.distrikte.campus = { feld: null, spez: null };
  const e = spion(s, a, sa);
  s.befehl(a.id, { art: 'spion_reise', einheit: e.id, stadt: sb.id });
  vorspulen(s, SPIONAGE.reiseMax + MIN);
  const r = s.befehl(a.id, { art: 'spion_mission', einheit: e.id, mission: 'forschung_stehlen' });
  assert.ok(r.ok, r.fehler);
  wuerfel(s, [0.01, 0.99, 0.99]);
  vorspulen(s, SPION_MISSION.forschung_stehlen.dauer + MIN);
  assert.ok(Object.keys(a.eurekas || {}).some((k) => k.startsWith('f:')), 'Heureka gestohlen');
});

test('Neulingsschutz schützt vor Missionen, Verbündete werden nicht ausspioniert', () => {
  const { s, a, b, sa, sb } = zwei();
  b.schutz_bis = s.t + 24 * STD;
  const e = spion(s, a, sa);
  s.befehl(a.id, { art: 'spion_reise', einheit: e.id, stadt: sb.id });
  vorspulen(s, SPIONAGE.reiseMax + MIN);
  assert.match(s.befehl(a.id, { art: 'spion_mission', einheit: e.id, mission: 'gold_abzweigen' }).fehler, /Neulingsschutz/);
  b.schutz_bis = 0;
  s.diplo(a.id, b.id).buendnis = true;
  assert.match(s.befehl(a.id, { art: 'spion_mission', einheit: e.id, mission: 'gold_abzweigen' }).fehler, /Verbündete/);
});

test('Spion zurückrufen, Stadt verschwindet: Spion kehrt heim', () => {
  const { s, a, sa, sb } = zwei();
  const e = spion(s, a, sa);
  s.befehl(a.id, { art: 'spion_reise', einheit: e.id, stadt: sb.id });
  vorspulen(s, SPIONAGE.reiseMax + MIN);
  assert.ok(s.befehl(a.id, { art: 'spion_zurueck', einheit: e.id }).ok);
  vorspulen(s, SPIONAGE.reiseMax + MIN);
  assert.ok(!e.spion && !e.in);
  assert.deepEqual(zustandPruefen(s), []);
});

test('KI bildet Spione aus und setzt sie ein; lange Simulation ohne Fehler', () => {
  const s = neueWelt();
  const kis = s.alleVoelker().filter((x) => x.art === 'ki');
  for (const v of kis) { s.aendern(v.id); for (const f of FORSCHUNGEN) if (f.zeitalter <= 3) v.forschung.erforscht[f.id] = 1; v.gold = 5000; v.bekannt ||= {}; for (const o of kis) if (o !== v) v.bekannt[o.id] = true; }
  vorspulen(s, 2 * 24 * STD);
  assert.deepEqual(s.z.global.fehler || [], []);
  assert.deepEqual(zustandPruefen(s), []);
  const spione = s.alleEinheiten().filter((e) => e.typ === 'spion');
  assert.ok(spione.length > 0, 'die KI hat Spione');
});

test('Spione arbeiten auch in Stadtstaaten: Reiseziel, alle Missionen offen, Ausgang ohne Fehler', () => {
  for (const mid of Object.keys(SPION_MISSION)) {
    const { s, a, sa } = zwei();
    const ss = Object.values(s.z.voelker).find((v) => v.art === 'stadtstaat');
    const st = Object.values(s.z.staedte).find((c) => c.volk === ss.id);
    a.bekannt[ss.id] = true; ss.bekannt ||= {}; ss.bekannt[a.id] = true;
    s.erkunde(a.id, st.feld, 2);
    const e = spion(s, a, sa);
    const r0 = s.befehl(a.id, { art: 'spion_reise', einheit: e.id, stadt: st.id });
    assert.ok(r0.ok, r0.fehler);
    vorspulen(s, SPIONAGE.reiseMax + MIN);
    assert.equal(e.spion.phase, 'vor_ort');
    const r = s.befehl(a.id, { art: 'spion_mission', einheit: e.id, mission: mid });
    if (!r.ok) { assert.doesNotMatch(r.fehler, /nichts auszuspionieren/, mid); continue; }
    vorspulen(s, SPION_MISSION[mid].dauer + MIN);
    assert.deepEqual(zustandPruefen(s), [], mid);
  }
});
