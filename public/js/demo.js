// Demo-Modus (?demo=1): läuft ganz ohne Server. Die echte Engine läuft im Browser mit einem fortgeschrittenen Beispielzustand.
// Für Screenshots und den Trailer. Parameter: zeitalter=0..10 (Stand der Demo), ansicht=karte|baum|stadt|kampf|diplomatie|rangliste
import { Spiel, leererZustand } from '../shared/engine/spiel.js';
import { setzeUhr } from '../shared/uhr.js';
import { Z, setzeVersatz } from './kern/zustand.js';
import * as netz from './kern/netz.js';
import { FORSCHUNGEN, EINHEITEN, GEBAEUDE, EINHEIT, ZEITALTER, CIVICS } from '../shared/daten/index.js';
import { umkreis, abstand, nachbarn, idxE } from '../shared/hex.js';
import { koerperMitte } from '../shared/weltraumkarte.js';
import { karte, startWert } from '../shared/karte.js';
import { GELAENDE } from '../shared/daten/gelaende.js';
import { FUNKTIONEN } from '../shared/regeln.js';

const STD = 3600000;

export function baueDemo(zeitalter = 3, start = Date.now()) {
  let t = start - 20 * 24 * STD;
  setzeUhr(() => t);
  const s = new Spiel(leererZustand(t));
  s.weltInitialisieren();
  const v = s.neuesSpielerVolk('demo', 'Die Bergleute', '#1010f0');
  v.schutz_bis = 0; v.tutorial = { schritt: 99, fertig: true };
  // Forschung bis zum gewünschten Zeitalter
  for (const f of FORSCHUNGEN) if (f.zeitalter < zeitalter || (f.zeitalter === zeitalter && f.spalte % 3 === 0)) v.forschung.erforscht[f.id] = 1;
  for (const f of FORSCHUNGEN) if (v.forschung.erforscht[f.id]) for (const p of f.voraussetzungen) v.forschung.erforscht[p] = 1;
  s.zeitalterPruefen(v);
  v.zeitalter = zeitalter;
  // Kulturbaum passend zum Zeitalter, Regierung und Karten wie "Alle zuweisen"
  for (const c of CIVICS) if (c.zeitalter < zeitalter || (c.zeitalter === zeitalter && c.spalte % 2 === 0)) v.civics.erforscht[c.id] = 1;
  s.kiPolitik(v); v.freier_tausch = true;
  { const c = CIVICS.find((x) => s.civicMoeglich(v, x.id)); if (c) { s.civicWechseln(v, c.id); v.civics.punkte = c.kosten * 0.35; } }
  // Hauptstadt und weitere Städte
  const siedler = s.einheitenVon(v.id).find((e) => e.typ === 'siedler');
  const haupt = s.stadtGruenden(v.id, siedler.feld, 'Erzhausen');
  s.einheitEntfernen(siedler.id);
  const namen = ['Silberau', 'Kupferberg', 'Weidenhof', 'Seeburg', 'Felsenau'];
  const plaetze = [];
  for (const i of umkreis(haupt.feld, 9)) { if (abstand(i, haupt.feld) < 5) continue; if (!s.stadtGruendenHindernis(v.id, i) && startWert(i) > 0 && plaetze.every((p) => abstand(p, i) >= 5)) plaetze.push(i); if (plaetze.length >= namen.length) break; }
  const staedte = [haupt, ...plaetze.map((p, k) => s.stadtGruenden(v.id, p, namen[k]))];
  for (const st of staedte) {
    st.bev = st === haupt ? 14 : 6 + (st.id % 5);
    for (let k = 0; k < 6 + st.bev; k++) s.grenzwachstum(st.id);
    // Distrikte nach Einwohnerzahl (die Spezialgebäude stehen darin)
    for (const did of ['campus', 'handelsplatz', 'industriezone', 'theaterplatz', 'heiligtum', 'hafen', 'militaerlager', 'stadtviertel']) {
      if (s.distriktZahl(st) >= s.distriktMax(st) || s.bauHindernis(st, 'distrikt', did)) continue;
      const f = s.distriktPlatzAutomatisch(st, did); if (f != null) s.distriktSetzen(st, did, f);
    }
    let n = 0;
    for (const g of GEBAEUDE) { if (n > 12) break; if (!s.bauHindernis(st, 'gebaeude', g.id)) { if (g.ersetzt) delete st.gebaeude[g.ersetzt]; st.gebaeude[g.id] = 1; n++; } }
    s.autoBewirtschaften(st);
    // Verbesserungen auf bewirtschafteten Feldern
    for (const i of st.arbeit) for (const vb of ['farm', 'mine', 'holzfaellerlager', 'plantage', 'weide', 'jagdlager', 'fischerboote', 'steinbruch', 'handelsposten']) { if (!s.verbesserungHindernis(v, i, vb, null)) { s.verbesserungSetzen(i, vb); break; } }
    st.hp = s.stadtMaxHp(st);
  }
  // Straßen zwischen den Städten
  for (let k = 1; k < staedte.length; k++) { const w = s.landWeg(staedte[0].feld, staedte[k].feld, v.id) || []; for (const i of w) if (s.besitzer(i) === v.id || s.besitzer(i) == null) s.setzeFeld(i, { w: zeitalter >= 8 ? 'magnetbahn' : zeitalter >= 6 ? 'autobahn' : zeitalter >= 4 ? 'eisenbahn' : zeitalter >= 1 ? 'strasse' : 'pfad' }); const kette = [...w, staedte[k].feld]; for (let q = 1; q < kette.length; q++) s.wegVerbinden(kette[q - 1], kette[q]); }
  // Einheiten passend zum Zeitalter
  const passend = (klasse) => EINHEITEN.filter((d) => d.klasse === klasse && d.zeitalter <= zeitalter).sort((a, b) => b.zeitalter - a.zeitalter)[0];
  for (const kl of ['nahkampf', 'fernkampf', 'reiter', 'belagerung', 'nahkampf', 'spaeher', 'zivil']) {
    const d = passend(kl); if (!d) continue;
    const st = staedte[Math.floor(Math.random() * staedte.length)];
    s.einheitErzeugen(v.id, d.id, st.feld);
  }
  const see = passend('see_fern') || passend('see_nah');
  const kueste = staedte.find((st) => s.istKuestenstadt(st));
  if (see && kueste) s.einheitErzeugen(v.id, see.id, kueste.feld);
  // Ein Späher unterwegs und ein Arbeiter bei der Arbeit
  for (const e of s.einheitenVon(v.id)) {
    const d = EINHEIT[e.typ];
    if (d.klasse === 'spaeher') { s.erkunde(v.id, e.feld, 14); }
    if (d.faehigkeiten?.includes('arbeiten')) e.modus = 'auto_arbeit';
  }
  for (const st of staedte) s.erkunde(v.id, st.feld, 10);
  // Religion (ab Klassik): Pantheon, Religion in der Hauptstadt (mit Heiligtum), Anhänger in einigen Städten
  if (zeitalter >= 1 && FUNKTIONEN.religion) {
    if (!haupt.distrikte?.heiligtum) { const f = s.distriktPlatzAutomatisch(haupt, 'heiligtum', false); if (f != null) s.distriktSetzen(haupt, 'heiligtum', f); }
    v.glaube = 2000; v.pantheon = 'erntegoettin';
    if (haupt.distrikte?.heiligtum?.feld != null) s.befehl_religion_gruenden(v, { stadt: haupt.id, religion: 'sonnenweg', gruender: 'pilgerfahrt', anhaenger: 'chorgesang' }); // kein Platz für ein Heiligtum: Demo ohne Religion
    staedte.forEach((st, k) => { if (st !== haupt && k % 2 === 1) st.glauben = { sonnenweg: 0.6, quellenlehre: 0.2 }; });
    v.glaube = 340;
  }
  // Weltwunder: eines fertig neben der Hauptstadt, eines als Baustelle in der zweiten Stadt
  const fertigW = zeitalter >= 1 ? 'pyramiden' : null;
  const platzMitAbstand = (st, wid) => s.wunderPlaetze(st, wid).sort((x, y) => Math.abs(abstand(x, st.feld) - 2) - Math.abs(abstand(y, st.feld) - 2))[0] ?? s.wunderPlatzAutomatisch(st, wid);
  if (fertigW) { const f = platzMitAbstand(haupt, fertigW); if (f != null) { s.z.wunder[fertigW] = { volk: v.id, stadt: haupt.id, fertig: true, t }; s.wunderAufFeld(fertigW, f); } }
  if (staedte[1] && zeitalter >= 2) { const wid = zeitalter >= 5 ? 'freiheitsstatue' : 'grosse_mauer'; const f = platzMitAbstand(staedte[1], wid); if (f != null) s.setzeFeld(f, { wb: wid, v: null }); }
  // Das nächste Naturwunder ist entdeckt und sichtbar
  const nwNah = [...(s.z.global.naturwunder || [])].sort((x, y) => abstand(x.felder[0], haupt.feld) - abstand(y.felder[0], haupt.feld))[0];
  if (nwNah) s.erkunde(v.id, nwNah.felder[0], 4);
  // Weltraum (ab Weltraumzeitalter): Raumhafen, Kolonien auf Mond und Mars, Schiffe im Orbit
  if (zeitalter >= 9) {
    haupt.gebaeude.raumhafen = 1;
    const mond = koerperMitte('mond'), mars = koerperMitte('mars');
    const kol = [s.stadtGruenden(v.id, mond, 'Mondhafen'), s.stadtGruenden(v.id, mars, 'Rotfels')];
    for (const st of kol) {
      st.bev = 4 + (st.id % 3);
      for (let k = 0; k < 6; k++) s.grenzwachstum(st.id);
      s.autoBewirtschaften(st);
      for (const i of st.arbeit) for (const vb of ['heliumextraktor', 'mondmine', 'marsmine', 'kuppelfarm']) { if (!s.verbesserungHindernis(v, i, vb, null)) { s.setzeFeld(i, { v: vb }); break; } }
      s.erkunde(v.id, st.feld, 9);
    }
    for (const [typ, feld] of [['orbitalfaehre', idxE(1, 1, 18)], ['raumsonde', idxE(1, 8, 12)], ['mondpanzer', mond], ['raumlandetruppe', mars]]) {
      const e = s.einheitErzeugen(v.id, typ, feld); if (e) s.erkunde(v.id, e.feld, 6);
    }
    for (let y = 0; y < 40; y += 3) s.erkunde(v.id, idxE(1, 1, y), 4);
    staedte.push(...kol);
  }
  // Bauaufträge
  for (const st of staedte) { const g = GEBAEUDE.find((x) => !s.bauHindernis(st, 'gebaeude', x.id)); if (g) { st.schlange.push({ art: 'gebaeude', id: g.id }); v.gold += 5000; v.lager.holz = 400; v.lager.stein = 400; s.bauSchlangeWeiter(st.id); } }
  // Forschung aktiv
  const naechste = FORSCHUNGEN.find((f) => s.forschungMoeglich(v, f.id));
  if (naechste) { s.forschungWechseln(v, naechste.id); v.forschung.fortschritt = 0.42; }
  v.gold = 1840;
  // Kontakte zu allen
  for (const o of s.alleVoelker()) if (o.id !== v.id && o.art !== 'barbar' && o.art !== 'tiere') { v.bekannt[o.id] = t; (o.bekannt ||= {})[v.id] = t; }
  // 20 Tage Welt laufen lassen, damit KI und Barbaren leben
  for (let h = 0; h < 20 * 24; h += 6) { t += 6 * STD; s.verarbeite(t); }
  v.gold = 1840;
  if (!v.forschung.aktiv) { const n2 = FORSCHUNGEN.find((f) => s.forschungMoeglich(v, f.id)); if (n2) { s.forschungWechseln(v, n2.id); v.forschung.fortschritt = 0.42; } }
  t = start;
  s.verarbeite(t);
  return { s, v, uhr: (x) => { t = x; } };
}

export async function starteDemo(params) {
  Z.demo = true;
  const zeitalter = Math.max(0, Math.min(ZEITALTER.length - 1, +(params.get('zeitalter') ?? 3)));
  const { s, v } = baueDemo(zeitalter);
  setzeUhr(() => Date.now());
  setzeVersatz(0);
  Z.volk = v.id; Z.konto = 'demo';
  let letzte = null;
  const sendeAnsicht = (voll) => {
    s.verarbeite(Date.now());
    const a = s.ansichtFuer(v.id);
    if (voll || !letzte) netz.empfangen({ t: 'voll', ansicht: a, nebel: s.nebelText(v.id) });
    else { const d = s.ansichtDelta(letzte, a); const erk = (s._neuErkundet || {})[v.id] || []; s._neuErkundet = {}; const k = s.ausgehend; s.ausgehend = []; if (d || erk.length || k.length) netz.empfangen({ t: 'delta', d, erkundet: erk, kaempfe: k }); }
    letzte = a;
  };
  netz.lokalVerbinden({
    nachricht(text) {
      const m = JSON.parse(text);
      let antwort = null;
      if (m.t === 'befehl') antwort = s.befehl(v.id, m.b);
      else if (m.t === 'frage') { try { antwort = { ok: true, daten: s.frage(v.id, m.q) }; } catch (e) { antwort = { ok: false, fehler: e.message }; } }
      else if (m.t === 'uhr') antwort = { zeit: Date.now() };
      else if (m.t === 'voll') { sendeAnsicht(true); return; }
      setTimeout(() => { netz.empfangen({ t: m.t === 'uhr' ? 'uhr' : 'antwort', id: m.id, ...antwort }); sendeAnsicht(false); }, 0);
    },
  });
  sendeAnsicht(true);
  setInterval(() => sendeAnsicht(false), 2000);
  window.__demo = { spiel: s, volk: v };
  const { spielAufbauen } = await import('./main.js');
  spielAufbauen(false);
}
