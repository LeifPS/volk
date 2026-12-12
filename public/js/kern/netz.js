// Netzwerk: Anmeldung per HTTP, Spiel per WebSocket (Befehle, Fragen, Deltas), automatische Wiederverbindung, Uhrabgleich.
import { Z, melde, vollSetzen, deltaAnwenden, setzeVersatz } from './zustand.js';
import { SPIEL_VERSION } from '../../shared/version.js';
import { zeigeUpdateHinweis, erzwingeUpdate } from '../ui/update_hinweis.js';

let ws = null, naechsteId = 1, offen = new Map(), wiederVersuche = 0, token = null, lokal = null, weltId = 'welt';
const TOKEN_KEY = 'volk_token';
export const aktuelleWelt = () => weltId;

/** Nach einem Update: Server meldet eine andere Version als der Code im Browser.
 *  SPIEL_VERSION anders = wichtiges Update (alter Code passt nicht mehr) -> Countdown, dann Neuladen.
 *  Nur die Bereitstellung (build) anders = normales Update -> Hinweis, neu laden wenn es passt. */
let ersterBuild = null;
function versionPruefen(v, build) {
  if (v && v !== SPIEL_VERSION) { erzwingeUpdate(); return; }
  if (!build) return;
  if (!ersterBuild) { ersterBuild = build; return; }
  if (build !== ersterBuild) zeigeUpdateHinweis();
}

/** Falls eine Verbindung ein Update überlebt: alle 3 Minuten nachfragen, welche Version der Server hat. */
let abfrageLaeuft = false;
function updateAbfrageStarten() {
  if (abfrageLaeuft || lokal) return; abfrageLaeuft = true;
  setInterval(async () => {
    if (lokal || document.hidden) return;
    try { const r = await (await fetch('/api/status?welt=' + encodeURIComponent(weltId), { cache: 'no-store' })).json(); versionPruefen(r.version, r.build); } catch { /* offline */ }
  }, 3 * 60e3);
}

export function gespeichertesToken() { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } }
export function tokenSpeichern(t) { try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch { /* egal */ } }

function kopf() { const t = token || gespeichertesToken(); return { 'content-type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) }; }
async function post(pfad, daten) {
  try {
    const r = await fetch(pfad, { method: 'POST', headers: kopf(), body: JSON.stringify(daten) });
    return await r.json();
  } catch { return { ok: false, fehler: 'Der Server antwortet nicht richtig.' }; }
}
async function get(pfad) {
  try { return await (await fetch(pfad, { headers: kopf(), cache: 'no-store' })).json(); } catch { return { ok: false, fehler: 'Der Server ist nicht erreichbar.' }; }
}
export const registrieren = (name, passwort) => post('/api/konto/registrieren', { name, passwort });
export const anmelden = (name, passwort) => post('/api/konto/anmelden', { name, passwort });
export const ich = () => get('/api/konto/ich');
export const welten = () => get('/api/welten');
export const weltErstellen = (d) => post('/api/welten', d);
export const weltBeitreten = (welt, passwort) => post('/api/welten/beitreten', { welt, passwort });
export const weltLoeschen = (welt, sicher) => post('/api/welten/loeschen', { welt, sicher });
export function abmelden() { const t = token || gespeichertesToken(); if (t) post('/api/konto/abmelden', { token: t }); tokenSpeichern(null); trennen(); }
/** Verbindung zur Welt beenden, ohne neu zu verbinden (zurück ins Hauptmenü). */
export function trennen() { token = null; try { ws?.close(); } catch { /* egal */ } ws = null; }

/** Lokaler Server (Demo-Modus): Objekt mit nachricht(text) und Rückkanal. */
export function lokalVerbinden(server) { lokal = server; Z.verbunden = true; }

export function verbinden(t, welt = weltId) {
  token = t; weltId = welt || 'welt';
  return new Promise((ok, fehler) => {
    const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws?welt=' + encodeURIComponent(weltId) + '&token=' + encodeURIComponent(t);
    let erstes = true;
    ws = new WebSocket(url);
    ws.onopen = () => { wiederVersuche = 0; Z.verbunden = true; melde('verbindung', true); uhrAbgleichen(); };
    ws.onmessage = (ev) => { const m = JSON.parse(ev.data); empfangen(m); if (erstes && m.t === 'hallo') { erstes = false; ok(m); } };
    ws.onclose = (ev) => {
      Z.verbunden = false; melde('verbindung', false);
      for (const [, p] of offen) p.ok({ ok: false, fehler: 'Verbindung unterbrochen.' });
      offen.clear();
      if (erstes) { fehler(new Error(ev.code === 1006 ? 'Sitzung ungültig oder Server nicht erreichbar.' : 'Verbindung fehlgeschlagen.')); return; }
      if (ev.code === 4001) { token = null; melde('welt_geloescht'); return; }
      if (!token) return;
      const warte = Math.min(15000, 1000 * Math.pow(1.6, wiederVersuche++));
      setTimeout(() => verbinden(token).catch(() => melde('sitzung_ungueltig')), warte);
    };
  });
}

export function empfangen(m) {
  if (m.t === 'voll') { vollSetzen(m.ansicht, m.nebel); return; }
  if (m.t === 'delta') { deltaAnwenden(m); return; }
  if (m.t === 'hallo') { versionPruefen(m.version, m.build); updateAbfrageStarten(); Z.konto = m.konto; Z.volk = m.volk; setzeVersatz(m.zeit - Date.now()); melde('hallo', m); return; }
  if (m.t === 'uhr' || m.t === 'antwort') {
    const p = offen.get(m.id);
    if (p) { offen.delete(m.id); p.ok(m); }
  }
}

function senden(obj) {
  return new Promise((ok) => {
    const id = naechsteId++;
    obj.id = id;
    offen.set(id, { ok, t: Date.now() });
    if (lokal) { lokal.nachricht(JSON.stringify(obj)); return; }
    if (!ws || ws.readyState !== 1) { offen.delete(id); ok({ ok: false, fehler: 'Keine Verbindung zum Server.' }); return; }
    ws.send(JSON.stringify(obj));
    setTimeout(() => { if (offen.has(id)) { offen.delete(id); ok({ ok: false, fehler: 'Der Server antwortet nicht.' }); } }, 15000);
  });
}

/** Befehl an den Server. Liefert { ok, fehler?, ... }. */
export async function befehl(b) {
  const r = await senden({ t: 'befehl', b });
  melde('befehl_antwort', { b, r });
  return r;
}
/** Lesende Anfrage. Liefert die Daten oder wirft einen Fehler mit Text. */
export async function frage(q) {
  const r = await senden({ t: 'frage', q });
  if (!r.ok) throw new Error(r.fehler || 'Fehler');
  return r.daten;
}
export const volkGruenden = (name, farbe) => senden({ t: 'volk_gruenden', name, farbe });
export const vollAnfordern = () => { if (lokal) lokal.nachricht(JSON.stringify({ t: 'voll' })); else if (ws && ws.readyState === 1) ws.send(JSON.stringify({ t: 'voll' })); };

async function uhrAbgleichen() {
  const t0 = Date.now();
  const r = await senden({ t: 'uhr' });
  if (r && r.zeit) { const t1 = Date.now(); setzeVersatz(r.zeit + (t1 - t0) / 2 - t1); }
}
setInterval(() => { if (Z.verbunden && !lokal) uhrAbgleichen(); }, 5 * 60 * 1000);
// Aktivität melden (zählt für "online"), aber selten
let letzteAktivitaet = 0;
export function aktivitaet() { if (Date.now() - letzteAktivitaet > 4 * 60 * 1000 && Z.volk) { letzteAktivitaet = Date.now(); senden({ t: 'befehl', b: { art: 'ping' } }); } }
