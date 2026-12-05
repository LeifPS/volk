// Flugzeuge: bewegen sich wie Land- und Wassereinheiten (Gelände egal, sehr schnell), greifen wie Fernkämpfer an,
// nur Flugzeuge schießen zurück; Nahkämpfer erreichen sie nicht, Flugabwehr trifft nur sie; Staffeln/Geschwader.
import test from 'node:test';
import assert from 'node:assert/strict';
import { uhr, neueWelt, spielerMitStadt, vorspulen, STD } from './hilfen.mjs';
import { nachbarn, abstand, umkreis } from '../public/shared/hex.js';
import { karte } from '../public/shared/karte.js';
import { GELAENDE } from '../public/shared/daten/gelaende.js';
import { EINHEIT, FREIGESCHALTET_DURCH } from '../public/shared/daten/index.js';

function krieg(s) {
  const A = spielerMitStadt(s, 'Luftalpha'), B = spielerMitStadt(s, 'Luftbeta');
  A.v.bekannt[B.v.id] = 1; B.v.bekannt[A.v.id] = 1;
  vorspulen(s, 25 * STD);
  for (const v of [A.v, B.v]) { v.schutz_bis = 0; v.verbunden = 1; v.letzte_aktivitaet = uhr.jetzt(); v.forschung.erforscht.kriegerkodex = 1; }
  assert.equal(s.befehl(A.v.id, { art: 'krieg_erklaeren', volk: B.v.id }).ok, true);
  return { A, B };
}
function freiesLand(s, n = 6) {
  const k = karte();
  for (let i = 5000; i < 30000; i++) {
    const ok = (x) => GELAENDE[k.gelaende[x]].id === 'ebene' && s.besitzer(x) == null && !s.einheitenAuf(x).length && !s.stadtAuf(x);
    if (ok(i) && nachbarn(i).every(ok)) return i;
  }
  return -1;
}

test('Flugzeuge: schnell, Gelände egal, fliegen über Wasser und Gebirge', () => {
  const d = EINHEIT.doppeldecker;
  assert.ok(d.tempo >= 10 && d.reichweite >= 2 && d.reichweite <= 3);
  assert.ok(EINHEIT.bomber.reichweite > EINHEIT.jagdflugzeug.reichweite);
  const s = neueWelt({ kiVoelker: false });
  const { v } = spielerMitStadt(s);
  const k = karte();
  const wasser = Array.from({ length: 30000 }, (_, i) => i).find((i) => GELAENDE[k.gelaende[i]]?.wasser && s.besitzer(i) == null);
  const berg = Array.from({ length: 30000 }, (_, i) => i).find((i) => GELAENDE[k.gelaende[i]]?.id === 'gebirge' && s.besitzer(i) == null);
  for (const f of [wasser, berg]) assert.equal(s.bewegungsKostenRoh(v.id, d, f, f), 1);
  assert.equal(s.bewegungsKostenRoh(v.id, EINHEIT.krieger, berg, berg) > 1 || s.bewegungsKostenRoh(v.id, EINHEIT.krieger, berg, berg) === Infinity, true);
});

test('Luftangriff wie Fernkampf: kein Gegenschaden vom Boden, im Luftkampf schießen beide', () => {
  const s = neueWelt({ kiVoelker: false });
  const { A, B } = krieg(s);
  const ort = freiesLand(s); assert.ok(ort > 0);
  const [n0, n1, n2, n3] = nachbarn(ort);
  const flieger = s.einheitErzeugen(A.v.id, 'doppeldecker', ort);
  const krieger = s.einheitErzeugen(B.v.id, 'krieger', n0);
  let r = s.befehl(A.v.id, { art: 'angreifen', einheit: flieger.id, ziel: n0 });
  assert.equal(r.ok, true, r.fehler);
  assert.equal(flieger.hp, 100, 'Bodentruppen schießen nicht zurück');
  assert.ok(!s.einheit(krieger.id) || s.einheit(krieger.id).hp < 100);
  // Nahkämpfer erreicht das Flugzeug nicht
  const krieger2 = s.einheitErzeugen(B.v.id, 'krieger', n1);
  r = s.befehl(B.v.id, { art: 'angreifen', einheit: krieger2.id, ziel: ort });
  assert.equal(r.ok, false);
  // Luftkampf: beide nehmen Schaden
  const gegner = s.einheitErzeugen(B.v.id, 'doppeldecker', n2);
  const vs = s.kampfVorschau(gegner, ort);
  assert.equal(vs.ok, true, vs.grund);
  assert.ok(vs.schadenAnAngreifer > 0 && vs.schadenAnVerteidiger > 0);
  // Flugabwehr trifft nur Flugzeuge
  const flak = s.einheitErzeugen(B.v.id, 'flak', n3);
  assert.equal(s.kampfVorschau(flak, ort).ok, true);
  const boden = s.einheitErzeugen(A.v.id, 'krieger', nachbarn(n3).find((x) => x !== ort && !s.einheitenAuf(x).length && GELAENDE[karte().gelaende[x]].id === 'ebene'));
  if (boden) assert.equal(s.kampfVorschau(flak, boden.feld).ok, false);
});

test('Flugzeuge nur mit Flugfeld baubar; Staffel aus zwei Jägern', () => {
  const s = neueWelt({ kiVoelker: false });
  const { v, stadt } = spielerMitStadt(s);
  v.forschung.erforscht[FREIGESCHALTET_DURCH['einheit:doppeldecker']] = 1;
  assert.match(s.bauHindernis(stadt, 'einheit', 'doppeldecker') || '', /Flugfeld|Flughafen/);
  v.forschung.erforscht[FREIGESCHALTET_DURCH['option:korps']] = 1;
  const ort = freiesLand(s);
  const a = s.einheitErzeugen(v.id, 'doppeldecker', ort), b = s.einheitErzeugen(v.id, 'doppeldecker', nachbarn(ort)[0]);
  assert.equal(s.formationHindernis(v, a, b), null);
  const r = s.befehl(v.id, { art: 'formation', einheit: a.id, ziel: b.id });
  assert.equal(r.ok, true, r.fehler);
  assert.equal(s.formationName(a), 'Staffel');
  assert.ok(abstand(a.feld, ort) === 0);
});

test('Transportschiff: Landeinheit zieht aufs Schiff, fährt mit und steigt an Land wieder aus', () => {
  const s = neueWelt({ kiVoelker: false });
  const { v, stadt } = spielerMitStadt(s);
  const k = karte();
  // Küstenfeld: Land neben flachem Wasser, das Wasser hat noch weiteres Wasser daneben
  let land = -1, see = -1;
  for (let i = 5000; i < 40000 && land < 0; i++) {
    const g = GELAENDE[k.gelaende[i]];
    if (g.id !== 'ebene' || s.besitzer(i) != null || s.einheitenAuf(i).length) continue;
    const w = nachbarn(i).find((n) => GELAENDE[k.gelaende[n]].wasser && !GELAENDE[k.gelaende[n]].tief && !s.einheitenAuf(n).length && s.besitzer(n) == null);
    if (w != null) { land = i; see = w; }
  }
  assert.ok(land > 0);
  const schiff = s.einheitErzeugen(v.id, 'transportschiff', see);
  assert.equal(schiff.feld, see);
  const krieger = s.einheitErzeugen(v.id, 'krieger', land);
  let r = s.befehl(v.id, { art: 'bewegen', einheit: krieger.id, ziel: see });
  assert.equal(r.ok, true, r.fehler);
  vorspulen(s, 2 * STD);
  assert.equal(krieger.in, schiff.id, 'an Bord');
  r = s.befehl(v.id, { art: 'bewegen', einheit: krieger.id, ziel: land });
  assert.equal(r.ok, true, r.fehler);
  vorspulen(s, 2 * STD);
  assert.ok(!krieger.in); assert.equal(krieger.feld, land);
  void stadt;
});

test('Flugzeuge können automatisch erkunden', () => {
  const s = neueWelt({ kiVoelker: false });
  const { v } = spielerMitStadt(s);
  const ort = freiesLand(s);
  const f = s.einheitErzeugen(v.id, 'doppeldecker', ort);
  const r = s.befehl(v.id, { art: 'modus', einheit: f.id, modus: 'erkunden' });
  assert.equal(r.ok, true, r.fehler);
  assert.equal(f.modus, 'erkunden');
  assert.ok(f.pfad.length > 0, 'fliegt los');
});

test('Erkunden sucht weit: ein Flugzeug in fast ganz erkundeter Umgebung findet noch Ziele in der Ferne', () => {
  const s = neueWelt({ kiVoelker: false });
  const { v } = spielerMitStadt(s);
  const ort = freiesLand(s);
  const n = s.nebel(v.id);
  for (const i of umkreis(ort, 18)) s.erkunde(v.id, i, 0);
  const f = s.einheitErzeugen(v.id, 'doppeldecker', ort);
  const r = s.befehl(v.id, { art: 'modus', einheit: f.id, modus: 'erkunden' });
  assert.equal(r.ok, true, r.fehler);
  assert.equal(f.modus, 'erkunden', 'gibt nicht auf');
  void n;
});
