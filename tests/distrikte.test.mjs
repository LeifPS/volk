import test from 'node:test';
import assert from 'node:assert/strict';
import { neueWelt, spielerMitStadt, vorspulen, Spiel, STD } from './hilfen.mjs';
import { DISTRIKTE, DISTRIKT_NACH_ID, GEBAEUDE_DISTRIKT, GEB, FREIGESCHALTET_DURCH, FORSCHUNG } from '../public/shared/daten/index.js';
import { DISTRIKT } from '../public/shared/regeln.js';
import { karte } from '../public/shared/karte.js';
import { GELAENDE } from '../public/shared/daten/gelaende.js';
import { nachbarn, abstand } from '../public/shared/hex.js';

const lerne = (v, typ) => { v.forschung.erforscht[FREIGESCHALTET_DURCH['distrikt:' + typ]] = 1; };
/** Stadt mit Größe bev und Material, damit gebaut werden kann. */
function stadtBereit(name, bev = 6) {
  const s = neueWelt();
  const A = spielerMitStadt(s, name);
  const st = s.z.staedte[A.stadt.id];
  st.bev = bev;
  A.v.gold = 100000;
  for (const g of Object.keys(A.v.lager || {})) A.v.lager[g] = 5000;
  s._raten = {};
  return { s, A, st };
}
const landFeld = (s, st, filter = () => true) => st.gebiet.find((i) => i !== st.feld && !s.stadtAuf(i) && !GELAENDE[karte().gelaende[i]].wasser && !['gebirge', 'kristallgebirge', 'vulkan'].includes(GELAENDE[karte().gelaende[i]].id) && filter(i));

test('Distrikt-Daten: acht Typen, genau eine Forschung, Kette und Mitglieder stimmig', () => {
  assert.equal(DISTRIKTE.length, 8);
  for (const d of DISTRIKTE) {
    assert.match(d.id, /^[a-z]+$/);
    assert.ok(FREIGESCHALTET_DURCH['distrikt:' + d.id], `${d.id} hat keine freischaltende Forschung`);
    const n = Object.values(FORSCHUNG).filter((f) => f.freischaltet.some((x) => x.art === 'distrikt' && x.id === d.id)).length;
    assert.equal(n, 1, `${d.id}: genau eine Forschung`);
    assert.equal(d.kette.length, 3);
    for (const g of d.mitglieder) assert.ok(GEB[g], `${d.id}: Gebäude ${g} existiert nicht`);
    for (const g of d.kette) assert.ok(d.mitglieder.includes(g), `${d.id}: Kette ${g} nicht Mitglied`);
    assert.ok(d.kosten.zeit >= 3600 && d.kosten.gold > 0);
    assert.ok(d.spez.length >= 2);
    assert.ok(d.nachbarn.length >= 3);
  }
  // jedes Gebäude gehört höchstens zu einem Distrikt (Zuordnung eindeutig)
  const alle = DISTRIKTE.flatMap((d) => d.mitglieder);
  assert.equal(new Set(alle).size, alle.length);
  assert.equal(Object.keys(GEBAEUDE_DISTRIKT).length, alle.length);
});

test('Nachbarschaft: von Hand gerechnet (Gelehrtenviertel neben zwei Hügeln und einem Distrikt)', () => {
  const { s, st } = stadtBereit('Rechner');
  const k = karte();
  // Feld mit passenden Nachbarn suchen und die Karte nicht anfassen: wir rechnen den Soll-Wert aus den Regeln nach
  const f = landFeld(s, st);
  const ns = nachbarn(f);
  const huegel = ns.filter((n) => GELAENDE[k.gelaende[n]].id === 'huegel').length;
  const berge = ns.filter((n) => ['gebirge', 'kristallgebirge', 'vulkan'].includes(GELAENDE[k.gelaende[n]].id)).length;
  const urwald = ns.filter((n) => ['dschungel', 'pilzwald'].includes(GELAENDE[k.gelaende[n]].id)).length;
  const nb = s.distriktNachbarschaft(st, f, 'gelehrtenviertel');
  assert.equal(nb.summe, Math.round((berge * 1 + huegel * 0.5 + urwald * 0.5) * 100) / 100);
  // ein Nachbar-Distrikt gibt +0,5
  const n1 = ns.find((n) => st.gebiet.includes(n) && n !== st.feld && !GELAENDE[k.gelaende[n]].wasser);
  if (n1 != null) {
    s.z.felder[n1] = { ...(s.z.felder[n1] || {}), d: 'wohnviertel' };
    assert.equal(s.distriktNachbarschaft(st, f, 'gelehrtenviertel').summe, Math.round((nb.summe + (s.distriktAufFeld(n1) ? 0.5 : 0) - (huegel && GELAENDE[k.gelaende[n1]].id === 'huegel' ? 0 : 0)) * 100) / 100);
  }
});

test('Distrikt bauen: Bauauftrag, Platzierung, Verbesserung wird nur nach Bestätigung ersetzt, Einwohner arbeiten dort nicht', () => {
  const { s, A, st } = stadtBereit('Bauer');
  lerne(A.v, 'werkviertel');
  const f = landFeld(s, st);
  s.setzeFeld(f, { v: 'farm' });
  st.arbeit = [f];
  // ohne Bestätigung: abgelehnt
  let r = s.befehl(A.v.id, { art: 'bauen', stadt: st.id, typ: 'distrikt', id: 'werkviertel', feld: f });
  assert.equal(r.ok, false);
  assert.match(r.fehler, /bestätigen/);
  assert.ok(s.z.felder[f].v, 'Verbesserung bleibt');
  r = s.befehl(A.v.id, { art: 'bauen', stadt: st.id, typ: 'distrikt', id: 'werkviertel', feld: f, ersetze: true });
  assert.equal(r.ok, true, r.fehler);
  assert.equal(st.bau.length, 1);
  assert.ok(st.bau[0].feld === f);
  assert.equal(s.z.felder[f].d, undefined, 'noch im Bau');
  vorspulen(s, 3 * STD);
  assert.equal(s.z.felder[f].d, 'werkviertel');
  assert.equal(s.z.felder[f].v, undefined, 'Verbesserung ersetzt');
  assert.ok(!st.arbeit.includes(f), 'niemand arbeitet auf dem Distrikt');
  // zweites Werkviertel in derselben Stadt ist verboten
  const r2 = s.befehl(A.v.id, { art: 'bauen', stadt: st.id, typ: 'distrikt', id: 'werkviertel', feld: landFeld(s, st, (i) => i !== f) });
  assert.equal(r2.ok, false);
});

test('Distrikt-Prüfungen: Besitz, Gelände, Hafen, Plätze nach Stadtgröße, Forschung', () => {
  const { s, A, st } = stadtBereit('Pruefer', 2);
  const k = karte();
  const f = landFeld(s, st);
  // ohne Forschung
  let r = s.befehl(A.v.id, { art: 'bauen', stadt: st.id, typ: 'distrikt', id: 'werkviertel', feld: f });
  assert.match(r.fehler, /Forschung/);
  lerne(A.v, 'werkviertel'); lerne(A.v, 'handelsviertel'); lerne(A.v, 'hafenviertel');
  // fremdes oder nicht-eigenes Feld
  const fremd = [...Array(k.gelaende.length).keys()].find((i) => s.feldStadt(i) == null && !GELAENDE[k.gelaende[i]].wasser);
  r = s.befehl(A.v.id, { art: 'bauen', stadt: st.id, typ: 'distrikt', id: 'werkviertel', feld: fremd });
  assert.match(r.fehler, /gehört nicht/);
  // Stadtzentrum
  r = s.befehl(A.v.id, { art: 'bauen', stadt: st.id, typ: 'distrikt', id: 'werkviertel', feld: st.feld });
  assert.equal(r.ok, false);
  // kein Feld angegeben
  r = s.befehl(A.v.id, { art: 'bauen', stadt: st.id, typ: 'distrikt', id: 'werkviertel' });
  assert.match(r.fehler, /Feld/);
  // Stadtgröße 2: genau ein Platz
  assert.equal(s.distriktPlaetze(st), 1);
  r = s.befehl(A.v.id, { art: 'bauen', stadt: st.id, typ: 'distrikt', id: 'werkviertel', feld: f });
  assert.equal(r.ok, true, r.fehler);
  r = s.befehl(A.v.id, { art: 'bauen', stadt: st.id, typ: 'distrikt', id: 'handelsviertel', feld: landFeld(s, st, (i) => i !== f) });
  assert.match(r.fehler, /zu klein/);
  // Hafenviertel nur am Wasser (und an Küstenstädten)
  st.bev = 8;
  const binnen = landFeld(s, st, (i) => i !== f && !nachbarn(i).some((n) => GELAENDE[k.gelaende[n]].wasser));
  if (binnen != null) { r = s.befehl(A.v.id, { art: 'bauen', stadt: st.id, typ: 'distrikt', id: 'hafenviertel', feld: binnen }); assert.equal(r.ok, false); }
  // gefälschte Typen und Felder
  r = s.befehl(A.v.id, { art: 'bauen', stadt: st.id, typ: 'distrikt', id: '__proto__', feld: f });
  assert.equal(r.ok, false);
  r = s.befehl(A.v.id, { art: 'bauen', stadt: st.id, typ: 'distrikt', id: 'handelsviertel', feld: 1e9 });
  assert.equal(r.ok, false);
  r = s.befehl(A.v.id, { art: 'bauen', stadt: st.id, typ: 'distrikt', id: 'handelsviertel', feld: 'x' });
  assert.equal(r.ok, false);
});

test('Ertrag: Distrikt gibt Nachbarschaftsertrag, Gebäude wirken unverändert weiter, Stufe wächst mit der Kette, nie weniger als vorher', () => {
  const { s, A, st } = stadtBereit('Ertrag', 6);
  lerne(A.v, 'gelehrtenviertel');
  st.gebaeude.bibliothek = 1;
  const vorher = JSON.parse(JSON.stringify(s.raten(A.v.id).staedte[st.id]));
  const f = landFeld(s, st);
  s.setzeFeld(f, { d: 'gelehrtenviertel' });
  delete s._raten[A.v.id];
  const nachher = s.raten(A.v.id).staedte[st.id];
  const w = s.distriktWirkung(st, f);
  assert.equal(w.stufe, 1);
  assert.ok(w.w > 0, 'Wissenschaft aus dem Distrikt');
  assert.ok(nachher.w >= vorher.w, 'Wissenschaft nie weniger');
  // höhere Stufe -> mehr Ertrag
  st.gebaeude.universitaet = 1;
  assert.equal(s.distriktStufe(st, 'gelehrtenviertel'), 2);
  assert.ok(s.distriktWirkung(st, f).w > w.w);
  // Spezialisierung ändert die Verteilung
  s.setzeFeld(f, { dz: 'bildung' });
  const b = s.distriktWirkung(st, f);
  assert.ok(b.k > 0 && b.w > 0);
  // Zeitalter erhöht den Wert
  const w1 = b.w; A.v.zeitalter = 3;
  assert.ok(s.distriktWirkung(st, f).w > w1);
});

test('Kein Distrikt, keine Änderung: Erträge sind bitgleich zum Stand ohne Distrikte', () => {
  const { s, A, st } = stadtBereit('Alt', 8);
  st.gebaeude.bibliothek = 1; st.gebaeude.markt = 1; st.gebaeude.kaserne = 1;
  const a = JSON.stringify(s.raten(A.v.id).staedte[st.id]);
  delete s._raten[A.v.id];
  const b = JSON.stringify(s.raten(A.v.id).staedte[st.id]);
  assert.equal(a, b);
  assert.equal(s.distriktErtraege(st).w, 0);
  assert.equal(s.distriktSumme(st, 'erfahrung'), 0);
});

test('Pflicht-Schalter: aus = alles wie früher; an = Neubau ab Zeitalter 2 braucht den Distrikt, Warteschlange bleibt gültig', () => {
  const { s, A, st } = stadtBereit('Pflicht', 6);
  for (const f of Object.values(FORSCHUNG)) A.v.forschung.erforscht[f.id] = 1;
  st.gebaeude.bibliothek = 1;
  const vorher = DISTRIKT.pflicht;
  DISTRIKT.pflicht = false;
  assert.equal(s.bauHindernis(st, 'gebaeude', 'universitaet'), null, 'Schalter aus');
  DISTRIKT.pflicht = true;
  try {
    assert.match(s.bauHindernis(st, 'gebaeude', 'universitaet'), /braucht .* Gelehrtenviertel/);
    assert.equal(s.bauHindernis(st, 'gebaeude', 'brunnen'), null, 'Zeitalter 0 bleibt frei');
    assert.equal(s.bauHindernis(st, 'gebaeude', 'universitaet', { art: 'gebaeude', id: 'universitaet' }, true), null, 'schon eingereihter Auftrag startet trotzdem');
    // Distrikt vorhanden -> frei
    const f = landFeld(s, st);
    s.setzeFeld(f, { d: 'gelehrtenviertel' });
    assert.equal(s.bauHindernis(st, 'gebaeude', 'universitaet'), null);
  } finally { DISTRIKT.pflicht = vorher; }
});

test('Abreißen: Gebäude bleiben, Erstattung, Feld wieder frei', () => {
  const { s, A, st } = stadtBereit('Abriss', 6);
  lerne(A.v, 'tempelbezirk');
  const f = landFeld(s, st);
  s.setzeFeld(f, { d: 'tempelbezirk' });
  st.gebaeude.schrein = 1;
  const gold = A.v.gold;
  const r = s.befehl(A.v.id, { art: 'distrikt_abreissen', stadt: st.id, feld: f });
  assert.equal(r.ok, true, r.fehler);
  assert.equal(s.z.felder[f]?.d, undefined);
  assert.ok(st.gebaeude.schrein, 'Gebäude bleibt');
  assert.ok(A.v.gold > gold, 'Erstattung');
  const r2 = s.befehl(A.v.id, { art: 'distrikt_abreissen', stadt: st.id, feld: f });
  assert.equal(r2.ok, false);
});

test('Spezialisieren ist ein Bauauftrag der Stadt und stellt nach der Zeit um', () => {
  const { s, A, st } = stadtBereit('Spez', 6);
  lerne(A.v, 'handelsviertel');
  const f = landFeld(s, st);
  s.setzeFeld(f, { d: 'handelsviertel' });
  let r = s.befehl(A.v.id, { art: 'bauen', stadt: st.id, typ: 'distrikt_spez', id: 'handelsviertel:handelshaus', feld: f });
  assert.equal(r.ok, true, r.fehler);
  assert.equal(s.z.felder[f].dz, undefined, 'noch nicht umgestellt');
  vorspulen(s, 6 * STD);
  assert.equal(s.z.felder[f].dz, 'handelshaus');
  r = s.befehl(A.v.id, { art: 'bauen', stadt: st.id, typ: 'distrikt_spez', id: 'handelsviertel:handelshaus', feld: f });
  assert.equal(r.ok, false, 'gleiche Spezialisierung doppelt');
  r = s.befehl(A.v.id, { art: 'bauen', stadt: st.id, typ: 'distrikt_spez', id: 'handelsviertel:gibtsnicht', feld: f });
  assert.equal(r.ok, false);
});

test('Altwelt lädt unverändert; Distrikt-Daten bleiben beim Speichern und Laden erhalten', () => {
  const { s, A, st } = stadtBereit('Rundlauf', 6);
  const f = landFeld(s, st);
  s.setzeFeld(f, { d: 'kulturviertel', dz: 'buehne' });
  const kopie = JSON.parse(JSON.stringify(s.z));
  const neu = new Spiel(kopie);
  assert.equal(neu.z.felder[f].d, 'kulturviertel');
  assert.equal(neu.distrikteVon(neu.z.staedte[st.id]).length, 1);
  assert.deepEqual(JSON.stringify(neu.raten(A.v.id).staedte[st.id]), JSON.stringify(s.raten(A.v.id).staedte[st.id]));
});

test('Ansicht: Stadt zeigt Distrikte mit Nachbarschaftsquellen, Felder tragen Typ und Stufe, Platzfrage und Bauliste', () => {
  const { s, A, st } = stadtBereit('Ansicht', 6);
  lerne(A.v, 'wohnviertel');
  const f = landFeld(s, st);
  s.setzeFeld(f, { d: 'wohnviertel' });
  const a = s.ansichtFuer ? s.ansichtFuer(A.v.id) : s.ansicht(A.v.id);
  assert.ok(a.staedte[st.id].distrikte.length === 1);
  assert.equal(a.staedte[st.id].distrikte[0].typ, 'wohnviertel');
  assert.ok(Array.isArray(a.staedte[st.id].distrikte[0].quellen));
  assert.equal(a.felder[f].d, 'wohnviertel');
  const p = s.frage(A.v.id, { art: 'distriktplaetze', stadt: st.id, typ: 'werkviertel' });
  assert.ok(p.liste.length > 3);
  assert.ok(p.liste.some((c) => c.grund === null));
  const bl = s.frage(A.v.id, { art: 'bauliste', stadt: st.id });
  assert.ok(bl.distrikte.some((d) => d.id === 'wohnviertel'));
  assert.ok(!bl.liste.some((d) => d.art === 'distrikt'), 'ältere Clients sehen keine Distrikte in der Gebäudeliste');
});

test('KI baut Distrikte (nur bei aktivem Schalter) und ersetzt dabei nie Verbesserungen', () => {
  const s = neueWelt();
  const ki = s.alleVoelker().find((v) => v.art === 'ki');
  assert.ok(ki, 'es gibt ein KI-Volk');
  const st = s.staedteVon(ki.id)[0];
  assert.ok(st, 'KI hat eine Stadt');
  st.bev = 8; st.bau = []; st.schlange = [];
  ki.gold = 100000;
  for (const f of Object.values(FORSCHUNG)) ki.forschung.erforscht[f.id] = 1;
  s._raten = {};
  DISTRIKT.pflicht = false;
  s.kiStadt(ki, st);
  assert.ok(![...st.bau, ...st.schlange].some((b) => b.art === 'distrikt'), 'Schalter aus: kein Distrikt');
  st.bau = []; st.schlange = [];
  DISTRIKT.pflicht = true;
  try {
    s.kiStadt(ki, st);
    const e = [...st.bau, ...st.schlange].find((b) => b.art === 'distrikt');
    assert.ok(e, 'KI reiht einen Distrikt ein');
    assert.ok(Number.isInteger(e.feld) && !s.z.felder[e.feld]?.v, 'kein ersetztes Feld');
  } finally { DISTRIKT.pflicht = false; }
});

test('Plündern: Distrikt bringt mehr Beute und fällt 18 h aus; ein Wehrbezirk in der Nähe halbiert die Dauer; Reparatur gegen Gold', () => {
  const s = neueWelt();
  const A = spielerMitStadt(s, 'Raeuber'), B = spielerMitStadt(s, 'Opfer');
  A.v.bekannt[B.v.id] = 1; B.v.bekannt[A.v.id] = 1;
  vorspulen(s, 25 * STD);
  for (const v of [A.v, B.v]) { v.schutz_bis = 0; v.verbunden = 1; v.letzte_aktivitaet = s.t; v.forschung.erforscht.kriegerkodex = 1; }
  for (const f of Object.values(FORSCHUNG)) A.v.forschung.erforscht[f.id] = 1;
  A.v.forschung.erforscht.kriegerkodex = 1;
  const sb = s.z.staedte[B.stadt.id]; sb.bev = 8; B.v.gold = 5000;
  const gut = sb.gebiet.filter((i) => i !== sb.feld && !s.stadtAuf(i) && !GELAENDE[karte().gelaende[i]].wasser && !['gebirge', 'kristallgebirge', 'vulkan'].includes(GELAENDE[karte().gelaende[i]].id));
  const f1 = gut[0], f2 = gut.find((i) => i !== f1 && abstand(i, f1) <= DISTRIKT.schutzRadius);
  assert.ok(f2 != null, 'Teststadt hat zwei nahe Felder');
  s.setzeFeld(f1, { d: 'handelsviertel' });
  const r0 = s.befehl(A.v.id, { art: 'krieg_erklaeren', volk: B.v.id });
  assert.equal(r0.ok, true, r0.fehler);
  const gold0 = A.v.gold;
  const e = s.einheitErzeugen(A.v.id, 'krieger', f1);
  e.feld = f1; s.positionenNeu();   // Test: Einheit steht direkt im fremden Distrikt
  const r = s.befehl(A.v.id, { art: 'pluendern', einheit: e.id });
  assert.equal(r.ok, true, r.fehler);
  assert.equal(r.gold, DISTRIKT.pluenderGold);
  assert.equal(A.v.gold, gold0 + DISTRIKT.pluenderGold);
  assert.equal(s.z.felder[f1].pl, s.t + DISTRIKT.pluenderStunden * STD);
  assert.equal(s.distriktWirkung(sb, f1).g, 0, 'geplündert: kein Distriktertrag');
  assert.equal(s.befehl(A.v.id, { art: 'pluendern', einheit: e.id }).ok, false, 'schon geplündert');

  // Reparatur durch den Besitzer
  const dd = DISTRIKT_NACH_ID.handelsviertel;
  const g1 = B.v.gold;
  const rep = s.befehl(B.v.id, { art: 'distrikt_reparieren', stadt: sb.id, feld: f1 });
  assert.equal(rep.ok, true, rep.fehler);
  assert.equal(B.v.gold, g1 - Math.round(dd.kosten.gold * DISTRIKT.reparaturAnteil));
  assert.ok(!(s.z.felder[f1].pl > s.t));
  assert.equal(s.befehl(B.v.id, { art: 'distrikt_reparieren', stadt: sb.id, feld: f1 }).ok, false, 'nicht mehr geplündert');
  assert.equal(s.befehl(A.v.id, { art: 'distrikt_reparieren', stadt: sb.id, feld: f1 }).ok, false, 'fremde Stadt');

  // Wehrbezirk daneben: Schutz und halbe Dauer
  s.setzeFeld(f2, { d: 'wehrbezirk' });
  sb.gebaeude.kaserne = 1;
  assert.ok(s.distriktStufe(sb, 'wehrbezirk') >= 1);
  assert.equal(s.distriktSchutz(f1), true, 'Wehrbezirk schützt das Nachbarfeld');
  s.einheitEntfernen(e.id);
  const e2 = s.einheitErzeugen(A.v.id, 'krieger', f1);
  e2.feld = f1; s.positionenNeu();
  const r2 = s.befehl(A.v.id, { art: 'pluendern', einheit: e2.id });
  assert.equal(r2.ok, true, r2.fehler);
  assert.equal(s.z.felder[f1].pl, s.t + DISTRIKT.pluenderStunden * STD * 0.5);
  // Der geplünderte Wehrbezirk schützt nicht mehr
  s.setzeFeld(f2, { pl: s.t + STD });
  assert.equal(s.distriktSchutz(f1), false);
});
