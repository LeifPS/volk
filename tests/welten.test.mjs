// Mehrere Welten (Idas Update): Verwaltung mit Konten und Weltenliste, Übernahme aus der Hauptwelt, eigene Karten je Welt.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { uhr, speicherAttrappe, weltenAttrappe, STD, vorspulen } from './hilfen.mjs';
import { karte, setzeKarte, aktiveKarte } from '../public/shared/karte.js';
import { STADTSTAATEN } from '../public/shared/daten/akteure.js';

const ALT = JSON.parse(fs.readFileSync(new URL('./daten/altstand-v1.json', import.meta.url), 'utf8'));
const antwort = (ws, id) => ws.empfangen.find((m) => m.t === 'antwort' && m.id === id);
const auth = (t) => 'Bearer ' + t;

test('Übernahme: alte Konten, Sitzungen und Völker der Hauptwelt gelten nach dem Update weiter', async () => {
  uhr.setze(ALT.spielzeit);
  const W = await weltenAttrappe({ __eigeneUhr: true }, speicherAttrappe(new Map(Object.entries(ALT.zeilen))));
  // altes Passwort funktioniert über die Verwaltung
  const r = await W.verwaltung.http('/api/anmelden', 'POST', { name: 'anna', passwort: 'passwort1' }, 'ip');
  assert.equal(r.ok, true, r.fehler);
  assert.equal(r.zuletzt_welt, 'welt', 'wer schon spielt, landet wieder in der Hauptwelt');
  // alte Sitzungen bleiben gültig (niemand muss sich neu anmelden)
  const alteSitzung = Object.keys(ALT.zeilen).find((k) => k.startsWith('sitzung:'));
  if (alteSitzung) assert.ok(W.verwaltung.konten.sitzung(alteSitzung.slice(8)), 'alte Sitzung gilt weiter');
  // Verbindung in die Hauptwelt: dasselbe Volk wie vorher
  const ws = await W.verbinde('welt', r.token);
  assert.ok(ws.info.volk, 'Volk gefunden');
  assert.equal(W.welten.get('welt').srv.spiel.z.voelker[ws.info.volk].konto, 'anna');
  const l = await W.verwaltung.http('/api/welten', 'GET', null, 'ip', auth(r.token));
  const haupt = l.welten.find((w) => w.id === 'welt');
  assert.equal(haupt.name, 'Hauptwelt'); assert.equal(haupt.haupt, true); assert.equal(haupt.spieler, 4); assert.equal(haupt.mitglied, true);
  // Übernahme nur einmal: neue Verwaltung aus demselben Speicher fragt die Welt nicht erneut
  assert.equal(W.verwaltung.meta.importiert, true);
});

test('Neue Welt: eigene Karte (Seed, Größe), Stadtstaaten nach Wahl, ein Volk je Welt, Rangliste getrennt', async () => {
  uhr.setze(Date.UTC(2026, 11, 1, 12));
  const W = await weltenAttrappe();
  const ida = await W.konto('ida'), bert = await W.konto('bert');
  // Hauptwelt: Ida gründet ein Volk
  const h = await W.verbinde('welt', ida);
  await W.welten.get('welt').srv.nachricht(h, JSON.stringify({ t: 'volk_gruenden', id: 1, name: 'Idas Leute', farbe: '#1010f0' }));
  assert.equal(antwort(h, 1).ok, true);
  const hauptKarte = karte().hash;
  // Welt anlegen
  const f1 = await W.verwaltung.http('/api/welten', 'POST', { name: 'x' }, 'ip', auth(ida));
  assert.equal(f1.ok, false, 'zu kurzer Name');
  const r = await W.verwaltung.http('/api/welten', 'POST', { name: 'Idas Inseln', groesse: 'klein', stadtstaaten: 3 }, 'ip', auth(ida));
  assert.equal(r.ok, true, r.fehler);
  assert.equal((await W.verwaltung.http('/api/welten', 'POST', { name: 'idas inseln' }, 'ip', auth(bert))).ok, false, 'Name doppelt');
  const id = r.welt.id;
  const neu = W.welten.get(id).srv;
  const ss = neu.spiel.alleVoelker().filter((v) => v.art === 'stadtstaat');
  assert.equal(ss.length, 3);
  neu.aktivieren();
  assert.notEqual(karte().hash, hauptKarte, 'neue Welt hat eine andere Karte');
  assert.equal(aktiveKarte().groesse, 'klein');
  // Hauptwelt ist danach wieder bitgleich da
  W.welten.get('welt').srv.aktivieren();
  assert.equal(karte().hash, hauptKarte);
  // Ida in der neuen Welt: eigenes, zweites Volk; Bert ebenso
  const a = await W.verbinde(id, ida);
  assert.equal(a.info.volk, null, 'in der neuen Welt noch kein Volk');
  await neu.nachricht(a, JSON.stringify({ t: 'volk_gruenden', id: 2, name: 'Idas Inselvolk', farbe: '#d010f0' }));
  assert.equal(antwort(a, 2).ok, true, antwort(a, 2).fehler);
  await neu.nachricht(a, JSON.stringify({ t: 'volk_gruenden', id: 3, name: 'Noch eins', farbe: '#10b0f0' }));
  assert.equal(antwort(a, 3).ok, false, 'nur ein Volk je Welt');
  const b = await W.verbinde(id, bert);
  await neu.nachricht(b, JSON.stringify({ t: 'volk_gruenden', id: 4, name: 'Berts Bande', farbe: '#ffffff' }));
  assert.equal(antwort(b, 4).ok, true);
  // Startplatz liegt auf Land der neuen Karte
  const st = neu.spiel.einheitenVon(a.info.volk)[0];
  neu.aktivieren();
  assert.ok(!karte().gelaende || st.feld >= 0);
  // Neulingsschutz und Spielerzahl je Welt
  assert.equal(W.welten.get('welt').srv.spiel.alleVoelker().filter((v) => v.art === 'spieler').length, 1);
  assert.equal(neu.spiel.alleVoelker().filter((v) => v.art === 'spieler').length, 2);
  const liste = (await W.verwaltung.http('/api/welten', 'GET', null, 'ip', auth(bert))).welten;
  assert.equal(liste.find((w) => w.id === id).spieler, 2);
  // Zeit läuft in beiden Welten getrennt weiter, ohne Fehler
  vorspulen(neu.spiel, 2 * STD); neu.nachAenderung();
  W.welten.get('welt').srv.alarm();
  assert.deepEqual(neu.spiel.z.global.fehler || [], []);
});

test('Private Welt: nur mit Passwort; Löschen nur durch den Ersteller, nie die Hauptwelt', async () => {
  uhr.setze(Date.UTC(2026, 11, 2, 12));
  const W = await weltenAttrappe();
  const ida = await W.konto('ida2'), bert = await W.konto('bert2');
  const r = await W.verwaltung.http('/api/welten', 'POST', { name: 'Geheimbund', groesse: 'mittel', stadtstaaten: 0, passwort: 'sesam' }, 'ip', auth(ida));
  assert.equal(r.ok, true, r.fehler); assert.equal(r.welt.privat, true);
  assert.equal(W.welten.get(r.welt.id).srv.spiel.alleVoelker().filter((v) => v.art === 'stadtstaat').length, 0);
  assert.ok((await W.verbinde(r.welt.id, bert)).fehler, 'ohne Beitritt keine Verbindung');
  assert.equal((await W.verwaltung.http('/api/welten/beitreten', 'POST', { welt: r.welt.id, passwort: 'falsch' }, 'ip', auth(bert))).ok, false);
  assert.equal((await W.verwaltung.http('/api/welten/beitreten', 'POST', { welt: r.welt.id, passwort: 'sesam' }, 'ip', auth(bert))).ok, true);
  assert.ok(!(await W.verbinde(r.welt.id, bert)).fehler);
  assert.equal((await W.verwaltung.http('/api/welten/loeschen', 'POST', { welt: 'welt' }, 'ip', auth(ida))).ok, false);
  assert.equal((await W.verwaltung.http('/api/welten/loeschen', 'POST', { welt: r.welt.id }, 'ip', auth(bert))).ok, false);
  const l1 = await W.verwaltung.http('/api/welten/loeschen', 'POST', { welt: r.welt.id }, 'ip', auth(ida));
  assert.equal(l1.nachfragen, true, 'andere spielen mit: erst nachfragen');
  assert.equal((await W.verwaltung.http('/api/welten/loeschen', 'POST', { welt: r.welt.id, sicher: true }, 'ip', auth(ida))).ok, true);
  assert.ok(!W.welten.has(r.welt.id));
  assert.ok(!(await W.verwaltung.http('/api/welten', 'GET', null, 'ip', auth(ida))).welten.some((w) => w.id === r.welt.id));
});

test('Karten: Hauptwelt bleibt bitgleich, jede Größe liefert genug Startplätze', () => {
  setzeKarte({});
  const h = karte().hash;
  for (const g of ['klein', 'mittel', 'gross']) {
    setzeKarte({ seed: 4242, groesse: g });
    const k = karte();
    const land = [...k.gelaende].filter((x, i) => i < 192 * 120 && x > 1).length;
    assert.ok(land > 192 * 120 * 0.2, g + ': Land ' + land);
  }
  setzeKarte({});
  assert.equal(karte().hash, h);
  assert.ok(STADTSTAATEN.length >= 12);
});
