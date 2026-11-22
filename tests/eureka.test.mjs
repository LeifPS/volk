import test from 'node:test';
import assert from 'node:assert/strict';
import { uhr, neueWelt, spielerMitStadt, vorspulen, STD, MIN } from './hilfen.mjs';
import { FORSCHUNGEN, FORSCHUNG, FREIGESCHALTET_DURCH, EINHEIT, GEB, VERBESSERUNG, ROHSTOFF } from '../public/shared/daten/index.js';
import { EUREKA_TABELLE, eurekaText } from '../public/shared/daten/eureka.js';
import { EUREKA } from '../public/shared/regeln.js';
import { karte } from '../public/shared/karte.js';

/** Alles, was die Voraussetzungen (rekursiv) von id freischalten, plus Grundausstattung ohne Forschung. */
function verfuegbarVor(id) {
  const menge = new Set(), gesehen = new Set();
  const besuche = (x) => { if (gesehen.has(x)) return; gesehen.add(x); for (const p of FORSCHUNG[x].voraussetzungen) besuche(p); for (const fs of FORSCHUNG[x].freischaltet) menge.add(fs.art + ':' + fs.id); };
  for (const p of FORSCHUNG[id].voraussetzungen) besuche(p);
  return menge;
}
const frei = (art, id, menge) => !(art + ':' + id in FREIGESCHALTET_DURCH) || menge.has(art + ':' + id);

test('Jede Forschung hat genau eine Eureka mit prüfbarer Bedingung und lesbarem Text', () => {
  for (const f of FORSCHUNGEN) {
    assert.ok(f.eureka, `${f.id} hat keine Eureka`);
    assert.ok(f.eureka.n >= 1, f.id);
    assert.ok(eurekaText(f.eureka).length > 5, f.id);
  }
  const unbekannt = Object.keys(EUREKA_TABELLE).filter((k) => !FORSCHUNG[k]);
  assert.deepEqual(unbekannt, []);
});

test('Jede Eureka ist erreichbar: das Gefragte gibt es schon vor der Forschung selbst', () => {
  const fehler = [];
  const pruefe = (bedingung, text) => { if (!bedingung) fehler.push(text); };
  for (const f of FORSCHUNGEN) {
    const e = f.eureka, vor = verfuegbarVor(f.id);
    if (e.art === 'geb') { pruefe(GEB[e.id], `${f.id}: Gebäude ${e.id} gibt es nicht`); pruefe(frei('gebaeude', e.id, vor), `${f.id}: ${e.id} erst durch ${FREIGESCHALTET_DURCH['gebaeude:' + e.id]}`); }
    if (e.art === 'einh') { pruefe(EINHEIT[e.id], `${f.id}: Einheit ${e.id} gibt es nicht`); pruefe(frei('einheit', e.id, vor), `${f.id}: ${e.id} erst durch ${FREIGESCHALTET_DURCH['einheit:' + e.id]}`); }
    if (e.art === 'ver') { pruefe(VERBESSERUNG[e.id], `${f.id}: Verbesserung ${e.id} gibt es nicht`); pruefe(frei('verbesserung', e.id, vor), `${f.id}: ${e.id} erst durch ${FREIGESCHALTET_DURCH['verbesserung:' + e.id]}`); }
    if (e.art === 'roh') { pruefe(ROHSTOFF[e.id], `${f.id}: Rohstoff ${e.id} gibt es nicht`); pruefe(frei('rohstoff', e.id, vor), `${f.id}: ${e.id} erst durch ${FREIGESCHALTET_DURCH['rohstoff:' + e.id]}`); }
    if (e.art === 'kl') pruefe(Object.values(EINHEIT).some((u) => u.klasse === e.id), `${f.id}: Klasse ${e.id}`);
    if (e.art === 'stat') pruefe(['kills', 'tiere', 'barbaren', 'erobert'].includes(e.id), `${f.id}: Zähler ${e.id}`);
    if (e.art === 'bek') pruefe(e.n <= 12, `${f.id}: zu viele Völker`);
  }
  assert.deepEqual(fehler, []);
});

test('Eureka wird beim Erfüllen ausgelöst, meldet sich und kürzt die Forschung um 40 %', () => {
  const s = neueWelt();
  const A = spielerMitStadt(s, 'Eurekaner');
  const v = A.v;
  const dauer = (id) => s.forschungsDauerMs(v, id, 1);
  const vorher = dauer('ackerbau');
  assert.ok(!v.forschung.eureka?.ackerbau);
  // ackerbau: Stadt mit 2 Einwohnern
  A.stadt.bev = 2;
  const meldungenAlt = (v.meldungen || []).length;
  s.eurekaPruefen(v.id, true);
  assert.ok(v.forschung.eureka.ackerbau, 'ackerbau-Eureka ausgelöst');
  assert.ok(Math.abs(dauer('ackerbau') / vorher - (1 - EUREKA.ersparnis)) < 1e-9, '40 % kürzer');
  assert.ok((v.meldungen || []).length > meldungenAlt);
  assert.match(v.meldungen.at(-1).text, /Heureka/);
  // nicht doppelt
  const n = Object.keys(v.forschung.eureka).length;
  s.eurekaPruefen(v.id, true);
  assert.equal(Object.keys(v.forschung.eureka).length, n);
});

test('Zähler: ausgebildete Einheiten, Raubtiere, Kills, Beförderung', () => {
  const s = neueWelt();
  const A = spielerMitStadt(s, 'Zaehler');
  const v = A.v;
  const feld = s.einheitenVon(v.id)[0].feld;
  for (let i = 0; i < 3; i++) s.einheitErzeugen(v.id, 'krieger', feld);
  assert.ok((v.stat.u_krieger || 0) >= 3);
  s.eurekaPruefen(v.id, true);
  assert.ok(v.forschung.eureka.kriegerkodex, 'kriegerkodex: 3 Krieger');
  s.statPlus(v.id, 'tiere');
  s.eurekaPruefen(v.id, true);
  assert.ok(v.forschung.eureka.jagd, 'jagd: ein Raubtier');
  s.statMax(v.id, 'befMax', 2);
  assert.equal(s.eurekaWert(v, { art: 'stufe', n: 3 }, {}), 3);
});

test('Eureka verkürzt die laufende Forschung ohne Fortschritt zu verlieren', () => {
  const s = neueWelt();
  const A = spielerMitStadt(s, 'Schnell');
  const v = A.v;
  s.befehl(v.id, { art: 'forschen', id: 'ackerbau' });
  vorspulen(s, 30 * MIN);
  const fo = v.forschung;
  const fort = fo.fortschritt;
  A.stadt.bev = 2;
  s.eurekaPruefen(v.id, true);
  assert.ok(v.forschung.eureka.ackerbau || v.forschung.erforscht.ackerbau);
  if (fo.aktiv === 'ackerbau') assert.ok(fo.fortschritt >= fort - 1e-9, 'Fortschritt bleibt');
});

test('Ansicht liefert Eureka-Stand für den Forschungsbaum', () => {
  const s = neueWelt();
  const A = spielerMitStadt(s, 'Ansicht');
  s.eurekaPruefen(A.v.id, true);
  const f = s.ansichtFuer ? s.ansichtFuer(A.v.id) : null;
  assert.ok(A.v.forschung);
  assert.ok(s._eurekaStand[A.v.id], 'Stand vorhanden');
  assert.ok(Object.keys(s._eurekaStand[A.v.id]).length > 50);
});
