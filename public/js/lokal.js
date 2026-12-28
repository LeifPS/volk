// Spiel ohne Server (Vorschau, Artefakt): Die echte Engine läuft im Browser, der Spielstand liegt auf diesem Gerät.
// Eingeschaltet durch window.VOLK_LOKAL = true vor dem Laden von main.js. Regeln und Befehle sind genau dieselben wie auf dem Server,
// nur die Uhr lässt sich hier beschleunigen oder anhalten.
import { Spiel, leererZustand } from '../shared/engine/spiel.js';
import { setzeUhr } from '../shared/uhr.js';
import { setzeKarte, karte, KARTEN_GROESSEN } from '../shared/karte.js';
import { ZEITALTER } from '../shared/daten/index.js';
import { FARB_VORSCHLAEGE, volksnameFehler } from '../shared/namen.js';
import { Z } from './kern/zustand.js';
import * as netz from './kern/netz.js';
import { el, symbol, fenster, frageJaNein, toast } from './ui/basis.js';
import { tonStarten, ton } from './audio.js';

export const istLokal = () => !!window.VOLK_LOKAL;

// ---------- Speicher: eine kleine Datenbank im Browser, sonst nur im Arbeitsspeicher ----------
let ersatz = null, speicherGeht = true;
function db() { return new Promise((ok, nein) => { let r; try { r = indexedDB.open('volk', 1); } catch (e) { nein(e); return; } r.onupgradeneeded = () => r.result.createObjectStore('stand'); r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error); r.onblocked = () => nein(new Error('blockiert')); }); }
async function schreiben(wert) { ersatz = wert; try { const d = await db(); await new Promise((ok, nein) => { const t = d.transaction('stand', 'readwrite'); if (wert) t.objectStore('stand').put(wert, 'spiel'); else t.objectStore('stand').delete('spiel'); t.oncomplete = ok; t.onerror = () => nein(t.error); }); d.close(); speicherGeht = true; } catch { speicherGeht = false; } }
async function lesen() { try { const d = await db(); const w = await new Promise((ok, nein) => { const r = d.transaction('stand').objectStore('stand').get('spiel'); r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error); }); d.close(); return w || null; } catch { speicherGeht = false; return ersatz; } }
export const standLesen = lesen;

// ---------- Uhr mit Tempo ----------
const uhr = { echt: 0, spiel: 0, faktor: 1, pause: false };
const spielzeit = () => uhr.spiel + (uhr.pause ? 0 : (Date.now() - uhr.echt) * uhr.faktor);
function uhrStellen(o) { uhr.spiel = spielzeit(); uhr.echt = Date.now(); Object.assign(uhr, o); }
export const TEMPI = [1, 5, 20, 60];
export const tempo = () => (uhr.pause ? 0 : uhr.faktor);
export function tempoSetzen(f) { if (f === 0) uhrStellen({ pause: true }); else uhrStellen({ pause: false, faktor: f }); }

// ---------- Spiel starten ----------
let spiel = null, volk = null, einst = null, letzte = null, zuletztGesichert = 0;
function sichern() { if (!spiel || !volk) return null; const { nebel: _, ...z } = spiel.z, nebel = {}; for (const id of Object.keys(spiel.z.voelker)) nebel[id] = spiel.nebelText(id); zuletztGesichert = Date.now(); return schreiben({ v: 1, einst, zeit: spielzeit(), volk: volk.id, name: volk.name, farbe: volk.farbe, zeitalter: volk.zeitalter || 0, staedte: Object.values(z.staedte).filter((s) => s.volk === volk.id).length, wann: Date.now(), z: JSON.stringify(z), nebel }); }
function senden(voll) {
  spiel.verarbeite(spielzeit()); const a = spiel.ansichtFuer(volk.id);
  if (voll || !letzte) netz.empfangen({ t: 'voll', ansicht: a, nebel: spiel.nebelText(volk.id) });
  else { const d = spiel.ansichtDelta(letzte, a), erk = (spiel._neuErkundet || {})[volk.id] || []; spiel._neuErkundet = {}; const k = spiel.ausgehend; spiel.ausgehend = []; if (d || erk.length || k.length) netz.empfangen({ t: 'delta', d, erkundet: erk, kaempfe: k }); }
  letzte = a;
}
function verbinden() {
  netz.lokalVerbinden({ nachricht(text) {
    const m = JSON.parse(text); let antwort = null; if (m.t === 'befehl') { spiel.verarbeite(spielzeit()); antwort = spiel.befehl(volk.id, m.b); } else if (m.t === 'frage') { try { antwort = { ok: true, daten: spiel.frage(volk.id, m.q) }; } catch (e) { antwort = { ok: false, fehler: e.message }; } } else if (m.t === 'uhr') antwort = { zeit: spielzeit() }; else if (m.t === 'voll') { senden(true); return; }
    setTimeout(() => { netz.empfangen({ t: m.t === 'uhr' ? 'uhr' : 'antwort', id: m.id, ...antwort }); if (m.t === 'befehl') senden(false); }, 0);
  } });
}
/** vorbereiten: () => Promise (Karte und Grafik laden); aufbauen(neu): Spielansicht starten */
async function los({ stand = null, neu = null }, vorbereiten, aufbauen) {
  const laden = window.volkLaden; laden?.zeigen?.('Die Welt wird geformt …'); laden?.status?.(null, .08); await new Promise((r) => setTimeout(r, 60));
  einst = stand ? stand.einst : { seed: (Math.random() * 2 ** 31) | 0, groesse: neu.groesse, stadtstaaten: neu.stadtstaaten }; setzeKarte(einst); karte();
  uhr.spiel = stand ? stand.zeit : Date.now(); uhr.echt = Date.now(); uhr.faktor = 1; uhr.pause = false; setzeUhr(spielzeit);
  await vorbereiten(); laden?.status?.('Dein Volk betritt die Welt …', .62); await new Promise((r) => setTimeout(r, 30));
  if (stand) { const z = leererZustand(spielzeit()); Object.assign(z, JSON.parse(stand.z)); z.nebel = stand.nebel; spiel = new Spiel(z); volk = spiel.z.voelker[stand.volk]; } else { const z = leererZustand(spielzeit()); z.zufall = (Math.random() * 2 ** 31) | 0; spiel = new Spiel(z); spiel.t = spielzeit(); spiel.weltInitialisieren({ stadtstaaten: einst.stadtstaaten }); volk = spiel.neuesSpielerVolk('lokal', neu.name, neu.farbe); }
  Z.lokal = true; Z.volk = volk.id; Z.konto = null; Z.welt = { id: 'lokal', name: volk.name }; volk.verbunden = 0; spiel.verbindung(volk.id, true); verbinden(); senden(true); aufbauen(!stand);
  setInterval(() => { if (document.hidden) return; senden(false); if (Date.now() - zuletztGesichert > 20000) sichern(); }, 900); zuletztGesichert = Date.now();
  let warPause = false; document.addEventListener('visibilitychange', () => { if (document.hidden) { warPause = uhr.pause; uhrStellen({ pause: true }); sichern(); } else uhrStellen({ pause: warPause }); }); addEventListener('pagehide', () => { sichern(); });
  tempoLeiste(); sichern();
}
export async function insMenue() { await sichern(); setTimeout(() => location.reload(), 80); }

/** Tempo-Knöpfe in der oberen Leiste (gibt es nur hier, im echten Spiel läuft die Zeit für alle gleich) */
function tempoLeiste() {
  const r = document.getElementById('leiste-rechts'); if (!r) return; const e = el('div#tempo', { tip: 'Spieltempo. Nur in dieser Vorschau – im echten Spiel läuft die Zeit für alle gleich schnell.' }), zeichne = () => { for (const k of e.children) k.classList.toggle('an', +k.dataset.f === tempo()); };
  for (const f of [0, ...TEMPI]) e.append(el('button', { 'data-f': f, 'aria-label': f ? f + '-faches Tempo' : 'Pause', onclick: () => { tempoSetzen(f); ton('klick'); zeichne(); } }, f ? f + '×' : 'II')); zeichne(); r.prepend(e);
}

// ---------- Menüteile ----------
export async function menueKnoepfe(knopf, vorbereiten, aufbauen, demoStarten) {
  const stand = await lesen(), M = [];
  if (stand) M.push(knopf('pfeil_rechts', 'Fortsetzen', () => los({ stand }, vorbereiten, aufbauen), { gold: true, klein: `${stand.name} · ${ZEITALTER[stand.zeitalter]?.name || ''} · ${stand.staedte} ${stand.staedte === 1 ? 'Stadt' : 'Städte'}` }));
  M.push(knopf('karte', 'Neues Spiel', () => neuesSpiel(stand, vorbereiten, aufbauen), { gold: !stand }), knopf('wunder', 'Beispielreich ansehen', () => beispiel(demoStarten)));
  return M;
}
function neuesSpiel(stand, vorbereiten, aufbauen) {
  let farbe = FARB_VORSCHLAEGE[Math.floor(Math.random() * FARB_VORSCHLAEGE.length)], groesse = 'mittel'; const name = el('input', { type: 'text', maxlength: 24, placeholder: 'z. B. Die Bergleute' }), meld = el('div.fehlertext'), farben = el('div.farbwahl'), gr = el('div.welt-groessen'), ssZahl = el('span', { text: '12' }), ss = el('input', { type: 'range', min: 0, max: 20, step: 1, value: 12, style: { width: '100%' } }); ss.addEventListener('input', () => { ssZahl.textContent = ss.value; });
  const zF = () => farben.replaceChildren(...FARB_VORSCHLAEGE.map((f) => el('button' + (f === farbe ? '.an' : ''), { type: 'button', style: { background: f }, 'aria-label': f, onclick: () => { farbe = f; zF(); ton('klick'); } }))), zG = () => gr.replaceChildren(...Object.entries(KARTEN_GROESSEN).map(([id, g]) => el('button.knopf' + (id === groesse ? '.an' : ''), { type: 'button', onclick: () => { groesse = id; zG(); ton('klick'); } }, el('b', { text: g.name }), el('small', { text: g.text })))); zF(); zG();
  const f = fenster('Neues Spiel', (i) => i.append(el('form', { onsubmit: async (e) => { e.preventDefault(); const n = name.value.trim(), x = volksnameFehler(n); if (x) { meld.textContent = x; return; } if (stand && !(await frageJaNein('Neues Spiel', `Dein Spielstand „${stand.name}“ wird dabei ersetzt.`, 'Neu anfangen'))) return; tonStarten(); f.schliessen(); los({ neu: { name: n, farbe, groesse, stadtstaaten: +ss.value } }, vorbereiten, aufbauen).catch((err) => { console.error(err); toast(err.message, 'fehler'); }); } },
    el('div.formzeile', el('label', { text: 'Name deines Volkes' }), name), el('div.formzeile', el('label', { text: 'Farbe' }), farben), el('div.formzeile', el('label', { text: 'Größe der Welt' }), gr), el('div.formzeile', el('label', {}, 'Stadtstaaten: ', ssZahl), ss), meld, el('button.knopf.gold', { type: 'submit', style: { width: '100%', minHeight: '48px', fontSize: '19px' } }, 'Los geht’s'))), { breite: 'mittel', symbol: symbol('ui', 'karte', { px: 34 }) }); setTimeout(() => name.focus(), 60);
}
const ERA_BILD = ['krieger', 'legionaer', 'ritter', 'kanone', 'gewehrschuetze', 'panzer', 'duesenjaeger', 'kampfroboter', 'fusionszerstoerer', 'mondpanzer', 'sternenjaeger'];
function beispiel(demoStarten) {
  const f = fenster('Beispielreich ansehen', (i) => i.append(el('p', { text: 'Ein fertiges Reich mit sechs Städten zum Umschauen. Wähle das Zeitalter; hier wird nichts gespeichert.' }), el('div.era-wahl', ZEITALTER.map((z, k) => el('button.era-karte', { style: { '--zf': z.farbe }, onclick: () => { tonStarten(); ton('klick'); f.schliessen(); demoStarten(k); } }, symbol('einheit', ERA_BILD[k], { farbe: '#3d6fd0', px: 104 }), el('b', { text: z.name }), el('span', { text: z.beschreibung }))))), { breite: 'voll', symbol: symbol('ui', 'wunder', { px: 34 }) });
}
export const speicherHinweis = () => (speicherGeht ? 'Dein Spiel wird automatisch in diesem Browser gespeichert.' : 'Dieser Browser erlaubt hier kein Speichern – beim Schließen ist das Spiel weg.');
