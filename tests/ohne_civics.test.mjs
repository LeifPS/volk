// Kulturbaum, Regierungen und Politikkarten sind aus (FUNKTIONEN.civics = false): Civic-Boni stecken in Forschungen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { neueWelt, spielerMitStadt } from './hilfen.mjs';
import { FORSCHUNGEN, FORSCHUNG, CIVICS, CIVIC_ZU_FORSCHUNG, FREIGESCHALTET_DURCH, EUREKAS_FORSCHUNG } from '../public/shared/daten/index.js';

test('Ohne Kulturbaum: jede Civic mit Bonus hat eine Forschung im passenden Zeitalter, Korps und Armee hängen an Forschungen', () => {
  for (const c of CIVICS) {
    if (!c.freischaltet.some((x) => x.art === 'bonus' || x.art === 'option')) continue;
    const f = FORSCHUNG[CIVIC_ZU_FORSCHUNG[c.id]];
    assert.ok(f, c.id + ' hat keine Forschung bekommen');
    assert.ok(Math.abs(f.zeitalter - c.zeitalter) <= 2, c.id + ' landet in einem ganz anderen Zeitalter');
  }
  assert.ok(FREIGESCHALTET_DURCH['option:korps'] && FREIGESCHALTET_DURCH['option:armee']);
  for (const e of Object.values(EUREKAS_FORSCHUNG)) assert.ok(!['civic', 'regierung', 'karten'].includes(e.bed.art));
});

test('Ohne Kulturbaum: Boni wirken über die Forschung, Befehle für Civics, Regierung und Karten sind aus', () => {
  const s = neueWelt({ kiVoelker: false });
  const { v } = spielerMitStadt(s);
  const f = FORSCHUNGEN.find((x) => x.freischaltet.some((y) => y.art === 'bonus' && y.id === 'nahrung_prozent'));
  const vorher = s.raten(v.id).boni.nahrung_prozent || 0;
  v.forschung.erforscht[f.id] = 1; delete s._raten[v.id];
  assert.ok((s.raten(v.id).boni.nahrung_prozent || 0) > vorher);
  for (const art of ['civic', 'regierung', 'karten']) assert.equal(s.befehl(v.id, { art, id: 'x', karten: {} }).ok, false);
  assert.equal(s.hatOption(v, 'korps'), false);
  v.forschung.erforscht[FREIGESCHALTET_DURCH['option:korps']] = 1;
  assert.equal(s.hatOption(v, 'korps'), true);
  assert.equal(s.ansichtFuer(v.id).voelker[v.id].civics ?? null, null);
});

test('Ohne Kulturbaum und Religion: keine Glaube-Boni an Forschungen', () => {
  assert.ok(!FORSCHUNGEN.some((f) => f.freischaltet.some((x) => x.art === 'bonus' && x.id === 'glaube_prozent')));
});
