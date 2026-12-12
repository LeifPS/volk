// Gemeinsame Testhilfen: simulierte Uhr, frische Welt, Speicher- und Socket-Attrappen für den Server.
import { simulierteUhr } from '../public/shared/uhr.js';
export const STD = 3600e3, MIN = 60e3, TAG = 24 * STD;
export const uhr = simulierteUhr(Date.UTC(2026, 0, 5, 12));
const { Spiel, leererZustand } = await import('../public/shared/engine/spiel.js');
export { Spiel, leererZustand };

/** Neue Welt mit initialisierten Akteuren (mit KI-Völkern, damit die KI-Logik weiter getestet wird; o.kiVoelker: false wie live). */
export function neueWelt(o = {}) {
  const s = new Spiel(leererZustand(uhr.jetzt()));
  s.t = uhr.jetzt();
  s.weltInitialisieren({ kiVoelker: o.kiVoelker !== false });
  return s;
}
let farbNr = 0;
const FARBEN = ['#1010f0', '#ffffff', '#d010f0', '#10b0f0', '#d07050', '#909030', '#50b090', '#303090'];
/** Spieler mit erster Stadt. */
export function spielerMitStadt(s, name = 'Spieler' + (++farbNr)) {
  const v = s.neuesSpielerVolk(name.toLowerCase(), name, FARBEN.find((f) => !s.farbeFehler(f)));
  const sied = s.einheitenVon(v.id).find((e) => e.typ === 'siedler');
  const r = s.befehl(v.id, { art: 'stadt_gruenden', einheit: sied.id });
  if (!r.ok) throw new Error(r.fehler);
  return { v, stadt: s.z.staedte[r.stadt] };
}
export function vorspulen(s, ms) { uhr.vorspulen(ms); s.verarbeite(uhr.jetzt()); }
export function allesErforschen(s, v, bisZeitalter = 6) {
  s.aendern(v.id);
  for (const f of Object.values(s.constructor.prototype.forschungsName ? globalThis.__FORSCHUNG || {} : {})) void f;
}
/** Speicher-Attrappe für WeltServer. */
export function speicherAttrappe(start = new Map()) {
  const m = new Map(start);
  return { m, alle: () => new Map(m), schreibe: (z) => { for (const [k, v] of z) { if (v == null) m.delete(k); else m.set(k, v); } }, geschrieben: () => m.size };
}
/** Socket-Attrappe. */
export function socketAttrappe() {
  const liste = [];
  const api = {
    liste,
    alle: () => liste,
    sende: (ws, text) => ws.empfangen.push(JSON.parse(text)),
    info: (ws) => ws.info,
    setzeInfo: (ws, i) => { ws.info = i; },
    neu: (info) => { const ws = { info, empfangen: [] }; liste.push(ws); return ws; },
    weg: (ws) => liste.splice(liste.indexOf(ws), 1),
  };
  return api;
}

/**
 * Mehrere Welten im Speicher wie live: eine Verwaltung (Konten, Welten) und je Welt ein WeltServer.
 * Liefert { verwaltung, welten: Map<id, {srv, sp, so}>, konto(name) -> token, verbinde(weltId, token) -> ws }.
 */
export async function weltenAttrappe(env = { __eigeneUhr: true }, hauptSpeicher = speicherAttrappe()) {
  const { WeltServer } = await import('../src/server.js');
  const { VerwaltungServer } = await import('../src/verwaltung.js');
  const welten = new Map();
  const holen = (id, einstellungen) => {
    let w = welten.get(id);
    if (!w && (id === 'welt' || einstellungen)) {
      const sp = id === 'welt' ? hauptSpeicher : speicherAttrappe(), so = socketAttrappe();
      w = { srv: new WeltServer(sp, env, so, einstellungen ? { einstellungen } : {}), sp, so };
      welten.set(id, w);
    }
    return w;
  };
  let zaehler = 0;
  const verwaltung = new VerwaltungServer(speicherAttrappe(), {
    rufe: async (id, pfad, daten) => {
      if (pfad === '/intern/anlegen') { holen(id, daten.einstellungen || {}); return { ok: true }; }
      if (pfad === '/intern/loeschen') { welten.delete(id); return { ok: true }; }
      const w = holen(id);
      return w ? w.srv.intern(pfad, daten) : { ok: false, fehler: 'Diese Welt gibt es nicht.' };
    },
  }, { jetzt: () => uhr.jetzt(), zufall: (n) => (++zaehler).toString(16).padStart(n * 2, '0') });
  let ipNr = 0;
  return {
    verwaltung, welten,
    async konto(name, passwort = 'passwort1') {
      const r = await verwaltung.http('/api/konto/registrieren', 'POST', { name, passwort }, 'ip' + (++ipNr));
      if (!r.ok) throw new Error(r.fehler);
      return r.token;
    },
    /** Verbindet wie der Worker: Token bei der Verwaltung prüfen, dann mit dem geprüften Konto in die Welt. */
    async verbinde(weltId, token) {
      const p = await verwaltung.intern('/intern/pruefen', { token, welt: weltId });
      if (!p.ok) return { fehler: p.fehler };
      const w = holen(p.welt);
      const ws = w.so.neu(w.srv.verbindungPruefen(p.konto));
      w.srv.verbunden(ws);
      return ws;
    },
  };
}
