import test from 'node:test';
import assert from 'node:assert/strict';
import { EINHEITEN } from '../public/shared/daten/index.js';
import { symbolMuster, SYMBOL_IDS, SYMBOL_GROESSE, sternMuster } from '../public/js/grafik/symbole.js';

test('Jede Einheit hat ein eigenes Banner-Symbol (15×15, nicht leer)', () => {
  const fehlt = EINHEITEN.filter((e) => !symbolMuster(e.id)).map((e) => e.id);
  assert.deepEqual(fehlt, [], 'Einheiten ohne Symbol');
  for (const e of EINHEITEN) {
    const m = symbolMuster(e.id);
    assert.equal(m.length, SYMBOL_GROESSE, e.id);
    for (const z of m) assert.equal(z.length, SYMBOL_GROESSE, e.id);
    const n = m.join('').split('#').length - 1;
    assert.ok(n >= 12 && n <= 140, `${e.id}: ${n} Pixel`);
  }
});

test('Keine zwei Symbole sind bitgleich, und es gibt keine Symbole ohne Einheit', () => {
  const gesehen = new Map();
  for (const e of EINHEITEN) {
    const k = symbolMuster(e.id).join('/');
    assert.ok(!gesehen.has(k), `${e.id} sieht aus wie ${gesehen.get(k)}`);
    gesehen.set(k, e.id);
  }
  const ids = new Set(EINHEITEN.map((e) => e.id));
  assert.deepEqual(SYMBOL_IDS.filter((i) => !ids.has(i)), []);
});

test('Sternchen-Muster für Beförderungen', () => {
  assert.equal(sternMuster(3).length, 3);
});
