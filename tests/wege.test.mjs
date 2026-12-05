// Wege werten sich beim Erforschen eines besseren Wegtyps im eigenen Gebiet automatisch auf.
import test from 'node:test';
import assert from 'node:assert/strict';
import { neueWelt, spielerMitStadt } from './hilfen.mjs';
import { FREIGESCHALTET_DURCH, VERBESSERUNG, GELAENDE } from '../public/shared/daten/index.js';
import { karte } from '../public/shared/karte.js';
import { umkreis } from '../public/shared/hex.js';

test('Neuer Wegtyp erforscht: eigene Wege werden aufgewertet, fremde und neutrale nicht', () => {
  const s = neueWelt({ kiVoelker: false });
  const { v, stadt } = spielerMitStadt(s);
  const land = (i) => VERBESSERUNG.strasse.gelaende.includes(GELAENDE[karte().gelaende[i]].id);
  const eigen = umkreis(stadt.feld, 2).filter((i) => i !== stadt.feld && s.besitzer(i) === v.id && land(i)).slice(0, 2);
  const neutral = umkreis(stadt.feld, 6).find((i) => s.besitzer(i) == null && land(i));
  assert.ok(eigen.length === 2 && neutral != null);
  for (const i of [...eigen, neutral]) s.setzeFeld(i, { w: 'pfad' });
  const fid = FREIGESCHALTET_DURCH['verbesserung:strasse'];
  for (const f of [FREIGESCHALTET_DURCH['verbesserung:pfad'], fid]) if (f) v.forschung.erforscht[f] = 1;
  v.forschung.erforscht[fid] = 0; delete v.forschung.erforscht[fid];
  v.forschung.aktiv = fid; v.forschung.fortschritt = 1e9;
  s.forschungFertig(v.id);
  for (const i of eigen) assert.equal(s.z.felder[i].w, 'strasse');
  assert.equal(s.z.felder[neutral].w, 'pfad');
});

test('Ingenieur baut Verbesserungen doppelt so schnell wie ein Arbeiter', () => {
  const s = neueWelt({ kiVoelker: false });
  const { v } = spielerMitStadt(s);
  const a = s.verbesserungDauer(v, 'farm', { typ: 'arbeiter' }), i = s.verbesserungDauer(v, 'farm', { typ: 'ingenieur' });
  assert.ok(Math.abs(a / i - 2) < 0.01, `Arbeiter ${a} ms, Ingenieur ${i} ms`);
});

test('Höchstens 50 Städte je Spieler: keine Gründung, keine Eroberung mehr', () => {
  const s = neueWelt({ kiVoelker: false });
  const { v } = spielerMitStadt(s);
  const sied = s.einheitErzeugen(v.id, 'siedler', s.staedteVon(v.id)[0].feld);
  const echt = s.staedteVon.bind(s);
  s.staedteVon = (vid) => (vid === v.id ? Array.from({ length: 50 }, () => echt(vid)[0]) : echt(vid));
  const r = s.befehl(v.id, { art: 'stadt_gruenden', einheit: sied.id });
  assert.equal(r.ok, false); assert.match(r.fehler, /50 Städte/);
  assert.equal(s.darfErobern(v.id, { volk: v.id }), false);
});
