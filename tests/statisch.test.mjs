// Grafik und statische Dateien: Jedes Ding aus den Spieldaten hat ein 3D-Modell, ein Bild oder Zeichen und eine Bewegung; alle Verweise stimmen.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import * as D from '../public/shared/daten/index.js';
import { FIGUREN } from '../public/js/karte/figuren_daten.js';
import { GLYPH, ZU } from '../public/js/grafik/glyphen.js';
import { BILDER } from '../public/js/grafik/bilder_daten.js';

/** Alle Modellnamen aus den Paketen mit Eckenzahl und Gelenken */
const MODELLE = new Map(), PAKETE = 'public/daten3d';
for (const f of fs.readdirSync(PAKETE)) if (f.endsWith('.bin')) { const b = zlib.gunzipSync(fs.readFileSync(path.join(PAKETE, f))), n = b.readUInt32LE(0); for (const [m, k] of Object.entries(JSON.parse(b.subarray(4, 4 + n).toString('utf8')))) MODELLE.set(m, { paket: f, ...k }); }
const zeichen = (kat, id) => !!GLYPH[ZU[kat]?.[id]];
const fehlend = (liste, pruefe) => liste.filter((x) => !pruefe(x));

test('Jede Einheit hat Figuren, eine Bewegungsart, ein Bild und ein Fahnenzeichen', () => {
  const arten = new Set(Object.values(FIGUREN).map((f) => f.anim));
  assert.deepEqual(fehlend(D.EINHEITEN.map((e) => e.id), (id) => FIGUREN[id]?.anim && FIGUREN[id].fig.length && FIGUREN[id].fig.every(([m]) => MODELLE.has(m))), []);
  assert.deepEqual(fehlend(D.EINHEITEN.map((e) => e.id), (id) => BILDER.einheiten.nr[id] != null && zeichen('einheit', id)), []);
  assert.ok(arten.size >= 8, 'verschiedene Bewegungsarten: ' + [...arten].join(', '));
});

test('Fernkämpfer haben ein Geschoss oder einen Angriff', () => {
  assert.deepEqual(fehlend(D.EINHEITEN.filter((e) => e.fern > 0).map((e) => e.id), (id) => FIGUREN[id].feuer || FIGUREN[id].art), []);
});

test('Städte, Distrikte, Wunder, Verbesserungen und Rohstoffe haben Modelle', () => {
  const f = [];
  for (let z = 0; z < D.ZEITALTER.length; z++) for (const x of ['h0', 'h1', 'h2', 'h3', 'h4', 'g0', 'palast', 'platz']) if (!MODELLE.has(`s${z}${x}`)) f.push(`s${z}${x}`);
  for (const d of D.DISTRIKTE) for (let g = /kuppel|bergbau/.test(d.id) ? 4 : 0; g < 5; g++) if (!MODELLE.has(`d_${d.id}_${g}`)) f.push(`d_${d.id}_${g}`);
  for (const w of D.WUNDER) if (!MODELLE.has('w_' + w.id)) f.push('w_' + w.id);
  for (const v of D.VERBESSERUNGEN) if (v.kette !== 'strasse' && !MODELLE.has('v_' + v.id) && !(v.id === 'farm' && MODELLE.has('v_farm0'))) f.push('v_' + v.id);
  for (const n of ['mauer1', 'mauer2', 'mauer3', 'mauer4', 'ruine0', 'ruine1', 'fallout', 'kolonie0', 'kolonie1', 'kolonie2', 'baustelle_0', 'baustelle_4']) if (!MODELLE.has(n)) f.push(n);
  assert.deepEqual(f, []);
});

test('Bilder und Zeichen der Oberfläche sind vollständig', () => {
  const f = [];
  for (const g of D.GEBAEUDE) if (!zeichen('gebaeude', g.id)) f.push('gebaeude:' + g.id);
  for (const d of D.DISTRIKTE) if (!zeichen('distrikt', d.id)) f.push('distrikt:' + d.id);
  for (const w of D.WUNDER) if (BILDER.bauten.nr['wunder:' + w.id] == null) f.push('wunder:' + w.id);
  for (const r of D.ROHSTOFFE) if (BILDER.bauten.nr['rohstoff:' + r.id] == null && !zeichen('rohstoff', r.id)) f.push('rohstoff:' + r.id);
  for (const v of D.VERBESSERUNGEN) if (BILDER.bauten.nr['verbesserung:' + v.id] == null && !zeichen('verbesserung', v.id)) f.push('verbesserung:' + v.id);
  for (const z of ['wirtschaft', 'militaer', 'see', 'wissen', 'staat', 'industrie', 'luft', 'raumfahrt']) if (!zeichen('zweig', z)) f.push('zweig:' + z);
  assert.deepEqual(f, []);
  const benutzt = new Set(), lauf = (d) => { for (const n of fs.readdirSync(d)) { const p = path.join(d, n); if (fs.statSync(p).isDirectory()) lauf(p); else if (p.endsWith('.js')) for (const m of fs.readFileSync(p, 'utf8').matchAll(/(?:symbol|sprite|glyphPfad)\('ui',\s*'([a-z_]+)'/g)) benutzt.add(m[1]); } };
  lauf('public/js'); assert.deepEqual([...benutzt].filter((id) => !zeichen('ui', id)), []);
});

test('Statische Dateien: alle Verweise in index.html und den Stilen existieren, wrangler.jsonc ist gültig', () => {
  const html = fs.readFileSync('public/index.html', 'utf8');
  for (const m of html.matchAll(/(?:src|href)="([^"#?]+)"/g)) assert.ok(fs.existsSync(path.join('public', m[1])), 'fehlt: ' + m[1]);
  for (const s of ['style.css', 'fenster.css']) for (const m of fs.readFileSync('public/' + s, 'utf8').matchAll(/url\(['"]?([a-z0-9_][^'")]*\.[a-z0-9]+)['"]?\)/g)) assert.ok(fs.existsSync(path.join('public', m[1])), s + ' fehlt: ' + m[1]);
  assert.ok(html.indexOf('lgh-vorlade.js') < html.indexOf('js/main.js'), 'Vorlade-Skript muss vor dem Spielcode stehen');
  assert.ok(html.indexOf('lgh-vorlade.js') < html.indexOf('<meta charset') + 200);
  const w = JSON.parse(fs.readFileSync('wrangler.jsonc', 'utf8').replace(/\/\/.*$/gm, ''));
  assert.equal(w.name, 'volk'); assert.equal(w.main, './src/worker.js');
  assert.equal(w.durable_objects.bindings[0].class_name, 'Welt');
  assert.ok(fs.existsSync('public/favicon.svg'));
});

test('Alle Client-Module laden ohne fehlende Importe (statische Importpfade existieren)', () => {
  const fehlt = [], lauf = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) lauf(p); else if (p.endsWith('.js')) for (const m of fs.readFileSync(p, 'utf8').matchAll(/(?:import|from)\s*\(?\s*'(\.{1,2}\/[^']+)'/g)) if (!fs.existsSync(path.resolve(path.dirname(p), m[1].split('?')[0]))) fehlt.push(p + ' -> ' + m[1]); } };
  lauf('public/js'); lauf('public/shared'); lauf('src'); assert.deepEqual(fehlt, []);
});
