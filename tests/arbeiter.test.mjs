// Arbeiter-Reihe: Jede Stufe baut klar schneller als die vorige, auch im eigenen Zeitalter; geplünderte Felder lassen sich instand setzen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { neueWelt, spielerMitStadt, vorspulen, STD } from './hilfen.mjs';
import { EINHEIT, FREIGESCHALTET_DURCH } from '../public/shared/daten/index.js';
import { schrittDauer } from '../public/shared/regeln.js';

const REIHE = ['arbeiter', 'ingenieur', 'bauroboter', 'landformer', 'nanoformer'];

test('Arbeiter-Reihe: Upgrade-Kette ist lückenlos', () => {
  for (let i = 0; i < REIHE.length - 1; i++) assert.equal(EINHEIT[REIHE[i]].upgrade, REIHE[i + 1]);
});

test('Arbeiter-Reihe: jede Stufe baut im eigenen Zeitalter schneller als die vorige in deren Zeitalter', () => {
  const s = neueWelt();
  const { v, stadt } = spielerMitStadt(s);
  let vorher = Infinity, schrittVorher = Infinity;
  for (const id of REIHE) {
    const d = EINHEIT[id];
    v.zeitalter = d.zeitalter;
    s._raten = {};
    const e = s.einheitErzeugen(v.id, id, stadt.feld);
    for (const vb of ['farm', 'mine', 'eisenbahn']) assert.ok(s.verbesserungDauer(v, vb, e) > 0);
    const dauer = s.verbesserungDauer(v, 'eisenbahn', e);
    assert.ok(dauer < vorher, `${id}: Eisenbahn ${dauer} ms soll schneller sein als die Stufe davor (${vorher} ms)`);
    vorher = dauer;
    const schritt = schrittDauer(2, d.tempo, 0, d.zeitalter);
    assert.ok(schritt < schrittVorher, `${id}: Schritt ${schritt} ms soll schneller sein als die Stufe davor (${schrittVorher} ms)`);
    schrittVorher = schritt;
  }
});

test('Bauzeit hängt vom Zeitalter der Verbesserung ab, nicht vom Zeitalter des Volkes', () => {
  const s = neueWelt();
  const { v, stadt } = spielerMitStadt(s);
  const e = s.einheitErzeugen(v.id, 'arbeiter', stadt.feld);
  v.zeitalter = 0; s._raten = {};
  const frueh = s.verbesserungDauer(v, 'farm', e);
  v.zeitalter = 7; s._raten = {};
  assert.equal(s.verbesserungDauer(v, 'farm', e), frueh);
});

test('Geplünderte Verbesserung wird in einem Viertel der Zeit instand gesetzt', () => {
  const s = neueWelt();
  const { v, stadt } = spielerMitStadt(s);
  const f0 = FREIGESCHALTET_DURCH['verbesserung:farm']; if (f0) v.forschung.erforscht[f0] = 1;
  const feld = stadt.gebiet.find((i) => i !== stadt.feld && !s.einheitenAuf(i).length && !s.verbesserungHindernis(v, i, 'farm', null));
  assert.ok(feld != null, 'Feld für eine Farm gefunden');
  s.verbesserungSetzen(feld, 'farm');
  s.setzeFeld(feld, { pl: s.t + 12 * STD });
  const arb = s.einheitErzeugen(v.id, 'arbeiter', feld);
  const l = s.frage(v.id, { art: 'verbesserungen', einheit: arb.id }).liste;
  const x = l.find((y) => y.id === 'farm');
  assert.ok(x && !x.grund && x.reparatur, 'Farm lässt sich instand setzen');
  assert.ok(x.dauer < s.verbesserungDauer(v, 'farm', arb), 'Reparatur ist schneller als Neubau');
  const r = s.befehl(v.id, { art: 'arbeiten', einheit: arb.id, verbesserung: 'farm' });
  assert.ok(r.ok, r.fehler);
  vorspulen(s, 2 * STD);
  assert.ok(!(s.z.felder[feld].pl > s.t), 'nicht mehr geplündert');
  assert.equal(s.z.felder[feld].v, 'farm');
});
