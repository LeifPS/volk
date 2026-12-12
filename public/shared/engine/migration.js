// Versionierte Migration des Spielzustands.
// Die Live-Welt läuft über alle Updates weiter: Jeder Spielstand mit kleinerer `version` wird beim Laden Schritt für Schritt
// auf den aktuellen Stand gebracht. Jeder Schritt ist eine eigene Funktion, die genau einmal läuft (danach steigt `version`).
import { FORSCHUNG, FORSCHUNGEN, ZEITALTER, WUNDER, WUNDER_NACH_ID } from '../daten/index.js';
import { DISTRIKT_VON_GEBAEUDE } from '../daten/distrikte.js';
import { CIVICS } from '../daten/civics.js';
import { GEBAEUDE } from '../daten/gebaeude.js';
import { STADTSTAATEN } from '../daten/akteure.js';
import { farbAbstand } from '../namen.js';
import { FUNKTIONEN } from '../regeln.js';
import { GEBAEUDE_DISTRIKT } from '../daten/distrikte.js';
import { EINHEIT } from '../daten/index.js';

// Regeln:
//  - Ein Schritt darf nur Daten umformen oder ergänzen, nie die Erdkarte ändern (die Karte wird nicht gespeichert).
//  - Ein Schritt bekommt den rohen Zustand `z` und das Spiel-Objekt `spiel` (für Karte, Gebiet, Hilfsfunktionen).
//  - Nach einer Migration markiert das Spiel alle Zeilen als geändert, der Server schreibt alles neu.
//  - Jeder Schritt hat einen Test mit dem echten Altstand (tests/daten/altstand-v1.json) in tests/migration.test.mjs.

/** Aktuelle Version des Spielzustands. */
export const ZUSTAND_VERSION = 18;

/** Schritte: SCHRITTE[n] hebt einen Zustand von Version n auf n + 1. */
export const SCHRITTE = {
  /**
   * 1 -> 2 (KI- und Fusionszeitalter): Die Zukunftstechnologien sind ans Ende des Baums gewandert und haben neue Voraussetzungen.
   * Wer gerade eine davon erforscht oder vorgemerkt hat, ohne die neuen Voraussetzungen zu kennen, behält den Fortschritt
   * (als Teilfortschritt) und forscht mit dem nächsten möglichen Eintrag der Warteschlange weiter. Bereits erforschte Stufen bleiben.
   */
  1(z) {
    for (const v of Object.values(z.voelker || {})) {
      const fo = v.forschung; if (!fo) continue;
      const moeglich = (id) => FORSCHUNG[id] && FORSCHUNG[id].voraussetzungen.every((x) => fo.erforscht?.[x]) && (!fo.erforscht?.[id] || FORSCHUNG[id].wiederholbar);
      fo.schlange = (fo.schlange || []).filter((id) => FORSCHUNG[id]);
      if (fo.aktiv && !moeglich(fo.aktiv)) {
        fo.teil = fo.teil || {};
        if (fo.fortschritt > 0) fo.teil[fo.aktiv] = Math.max(fo.teil[fo.aktiv] || 0, fo.fortschritt);
        fo.aktiv = null; fo.fortschritt = 0;
        // Die Schlange bleibt (sie wird beim nächsten Abschluss neu geprüft); jetzt das erste Mögliche starten.
        const n = fo.schlange.findIndex(moeglich);
        if (n >= 0) { fo.aktiv = fo.schlange[n]; fo.fortschritt = fo.teil[fo.aktiv] || 0; delete fo.teil[fo.aktiv]; fo.schlange.splice(n, 1); }
      }
    }
  },

  /**
   * 2 -> 3 (Naturwunder und Weltwunder auf Feldern):
   *  - Naturwunder werden in die laufende Welt gesetzt, nur auf freie Felder (kein Besitz, keine Verbesserung, keine Einheit, Abstand zu Städten).
   *  - Schon gebaute Weltwunder bekommen ein Feld im Gebiet ihrer Stadt (bevorzugt ein passendes ohne Verbesserung).
   *  - Laufende und vorgemerkte Wunder-Aufträge bekommen ihr Feld; laufende setzen ihre Baustelle.
   * Wer ein Naturwunder schon im erkundeten Gebiet hat, entdeckt es beim nächsten Erkunden nicht neu (es wird gleich zugeordnet).
   */
  2(z, spiel) {
    if (!spiel || !z.global?.initialisiert) return;
    spiel.naturwunderPlatzieren();
    // Naturwunder, die schon jemand im erkundeten Gebiet hat, gelten als entdeckt (ohne Bonus, der Zeitpunkt ist unbekannt)
    for (const nw of z.global.naturwunder || []) {
      for (const v of Object.values(z.voelker)) {
        if (v.art !== 'spieler' && v.art !== 'ki') continue;
        const n = spiel.nebel(v.id);
        if (nw.felder.some((i) => spiel.istErkundet(n, i))) { nw.entdeckt_von = nw.entdeckt_von ?? v.id; break; }
      }
    }
    for (const [wid, w] of Object.entries(z.wunder || {})) {
      if (!w.fertig || w.feld != null) continue;
      const st = z.staedte[w.stadt];
      if (!st) continue;
      spiel.wunderAufFeld(wid, spiel.wunderPlatzAutomatisch(st, wid));
    }
    for (const st of Object.values(z.staedte)) {
      for (const b of st.bau || []) if (b.art === 'wunder' && b.feld == null) { b.feld = spiel.wunderPlatzAutomatisch(st, b.id); if (b.feld != null) spiel.setzeFeld(b.feld, { wb: b.id }); }
      for (const b of st.schlange || []) if (b.art === 'wunder' && b.feld == null) b.feld = spiel.wunderPlatzAutomatisch(st, b.id);
    }
  },

  /**
   * 3 -> 4 (Distrikte): Spezialgebäude gehören jetzt in Distrikte. Jede Stadt bekommt kostenlos die Distrikte, deren Gebäude
   * sie schon hat oder gerade baut. Platz: bestes freies Feld (Nachbarschaftsbonus, bevorzugt ohne Verbesserung); gibt es keins,
   * ein beliebiges Landfeld des Gebiets (die Verbesserung dort weicht). Die Höchstzahl je Einwohner gilt für Altstände nicht.
   * Findet sich gar kein Feld (sehr kleine Stadt), bekommt die Stadt den Distrikt ohne Feld: Gebäude wirken, nur der
   * Nachbarschaftsbonus fehlt, bis die Stadt wächst (dann setzt die Engine ihn auf ein Feld, siehe distriktOhneFeldSetzen).
   */
  3(z, spiel) {
    if (!spiel) return;
    for (const st of Object.values(z.staedte)) {
      const noetig = new Set();
      for (const g of Object.keys(st.gebaeude || {})) if (DISTRIKT_VON_GEBAEUDE[g]) noetig.add(DISTRIKT_VON_GEBAEUDE[g]);
      for (const b of [...(st.bau || []), ...(st.schlange || [])]) if (b.art === 'gebaeude' && DISTRIKT_VON_GEBAEUDE[b.id]) noetig.add(DISTRIKT_VON_GEBAEUDE[b.id]);
      for (const did of [...noetig].sort()) {
        if (st.distrikte?.[did]) continue;
        const feld = spiel.distriktPlatzAutomatisch(st, did, false);
        if (feld != null) spiel.distriktSetzen(st, did, feld);
        else { st.distrikte ||= {}; st.distrikte[did] = { feld: null, spez: null }; }
      }
    }
  },

  /**
   * 4 -> 5 (Kulturbaum, Regierungen, Politikkarten): Jedes Volk bekommt den Kulturbaum. Wer schon weiter ist, soll nicht
   * hinter neue Spieler zurückfallen: Alle Civics der Zeitalter, die das Volk schon hinter sich hat (Zeitalter < aktuelles),
   * gelten als abgeschlossen; die Kultur der Vergangenheit hat sie bezahlt. Danach wählt das Spiel die beste freie Regierung
   * und legt die stärksten Karten (wie "Alle zuweisen"); der Spieler kann das jederzeit kostenlos ändern (freier Tausch).
   */
  4(z, spiel) {
    if (!spiel) return;
    for (const v of Object.values(z.voelker)) {
      if (v.art !== 'spieler' && v.art !== 'ki') continue;
      spiel.civicsStart(v);
      for (const c of CIVICS) if (c.zeitalter < (v.zeitalter || 0)) v.civics.erforscht[c.id] = 1;
      const aktivVorher = v.civics.aktiv;
      spiel.kiPolitik(v);
      if (v.art === 'spieler') {
        v.civics.aktiv = aktivVorher; v.freier_tausch = true;
        spiel.meldung(v.id, 'Neu: der Kulturbaum mit Regierungen und Politikkarten. Dein Volk hat die Civics der vergangenen Zeitalter schon gemeistert; Regierung und Karten wurden passend gewählt. Ändern kannst du sie jederzeit (der erste Tausch ist kostenlos).', { art: 'kultur', wichtig: true });
      }
    }
  },

  /**
   * 5 -> 6 (Handel und Diplomatie): Jedes bekannte Völkerpaar bekommt einen Beziehungswert, der zum bisherigen Verhältnis passt:
   * Krieg -50, Bündnis +55, offene Grenzen +20, je aktiver Handelsroute zwischen beiden +8 (höchstens +24), sonst 0.
   * Alles andere (Handelsabkommen, Embargo, Botschaften) beginnt leer.
   */
  5(z) {
    const gross = new Set(Object.values(z.voelker || {}).filter((v) => v.art === 'spieler' || v.art === 'ki').map((v) => v.id));
    const routen = {};
    for (const e of Object.values(z.einheiten || {})) {
      if (!e.route?.aktiv) continue;
      const n = z.staedte?.[e.route.nach]; if (!n || n.volk === e.volk) continue;
      const k = e.volk < n.volk ? e.volk + '|' + n.volk : n.volk + '|' + e.volk; routen[k] = (routen[k] || 0) + 1;
    }
    for (const [k, d] of Object.entries(z.diplomatie || {})) {
      const [a, b] = k.split('|').map(Number);
      if (!gross.has(a) || !gross.has(b)) continue;
      let w = 0;
      if (d.krieg) w = -50;
      else { if (d.buendnis) w += 55; else if (d.offene_grenzen) w += 20; w += Math.min(24, (routen[k] || 0) * 8); }
      d.beziehung = w;
    }
    for (const [k, n] of Object.entries(routen)) if (!z.diplomatie[k]) { const [a, b] = k.split('|').map(Number); if (gross.has(a) && gross.has(b)) z.diplomatie[k] = { krieg: false, beziehung: Math.min(24, n * 8) }; }
  },

  /**
   * 6 -> 7 (keine KI-Völker mehr, nur noch Stadtstaaten): Jede Stadt eines KI-Volks wird ein eigener Stadtstaat
   * (Name der Stadt, Bonus reihum aus STADTSTAATEN). Stadtstaaten dürfen nie weiter sein als der stärkste Spieler:
   * Forschung, Zeitalter und Gebäude über dessen Zeitalter fallen weg (höchstens Zeitalter 4 wie alle Stadtstaaten).
   * Einheiten, Verträge, Angebote und Feindschaften der KI-Völker verschwinden; Kontakte gehen auf die neuen Stadtstaaten über.
   */
  6(z, spiel) {
    if (!spiel) return;
    const kis = Object.values(z.voelker).filter((v) => v.art === 'ki');
    if (!kis.length) return;
    const grenze = stadtstaatGrenze(z);
    const neuVon = {}; // KI-ID -> Liste neuer Stadtstaat-IDs
    let nr = 0;
    const farbe = (wunsch) => {
      const kand = [wunsch, ...Array.from({ length: 72 }, (_, i) => hsl((i * 47) % 360, i % 2 ? 0.75 : 0.55, i % 3 ? 0.5 : 0.38))];
      const frei = kand.find((f) => !spiel.farbeFehler(f));
      if (frei) return frei;
      // Bei vielen Völkern reicht der Mindestabstand nicht mehr für alle: dann die Farbe mit dem größten Abstand zu allen anderen
      const andere = Object.values(z.voelker).filter((v) => v.art !== 'tiere' && v.farbe).map((v) => v.farbe.toLowerCase());
      let beste = wunsch, bw = -1;
      for (const f of kand) { const w = Math.min(...andere.map((a) => farbAbstand(f, a))); if (w > bw) { bw = w; beste = f; } }
      return beste;
    };
    for (const k of kis) {
      neuVon[k.id] = [];
      const staedte = Object.values(z.staedte).filter((st) => st.volk === k.id);
      for (const st of staedte) {
        const def = STADTSTAATEN[nr++ % STADTSTAATEN.length];
        const id = spiel.neueId();
        const erforscht = {};
        for (const [f, n] of Object.entries(k.forschung?.erforscht || {})) if ((FORSCHUNG[f]?.zeitalter || 0) <= grenze) erforscht[f] = n;
        z.voelker[id] = {
          id, art: 'stadtstaat', name: k.name.replace(/\s/g, '').startsWith(st.name) ? k.name : st.name, farbe: farbe(staedte.length === 1 ? k.farbe : def.farbe), konto: null, vorlage: def.id,
          gegruendet: spiel.t, schutz_bis: 0, gold: Math.round((k.gold || 0) / staedte.length) || 300,
          lager: { holz: 300, stein: 200 }, stand_um: spiel.t,
          forschung: { aktiv: null, fortschritt: 0, teil: {}, schlange: [], erforscht },
          zeitalter: Math.min(k.zeitalter || 0, grenze), bekannt: { ...(k.bekannt || {}) }, meldungen: [], verbunden: 0, letzte_aktivitaet: 0,
          einfluss: {}, ki: { persoenlichkeit: 'stadtstaat', denken_um: spiel.t + Math.floor(spiel.zufall() * 3 * 3600e3), groll: {} },
        };
        st.volk = id;
        for (const g of Object.keys(st.gebaeude || {})) { const d = GEBAEUDE.find((x) => x.id === g); if (g === 'palast' || (d && d.zeitalter > grenze)) delete st.gebaeude[g]; }
        st.bau = []; st.schlange = [];
        for (const w of Object.values(z.wunder || {})) if (w.stadt === st.id) w.volk = id;
        for (const r of Object.values(z.global.religionen || {})) if (r.heilige_stadt === st.id) r.gruender = id;
        neuVon[k.id].push(id);
        spiel.markiere('v' + id);
      }
    }
    const weg = new Set(kis.map((k) => k.id));
    for (const e of Object.values(z.einheiten)) if (weg.has(e.volk)) delete z.einheiten[e.id];
    for (const r of Object.values(z.global.religionen || {})) if (weg.has(r.gruender)) r.gruender = null;
    for (const w of Object.values(z.wunder || {})) if (weg.has(w.volk)) w.volk = null;
    for (const key of Object.keys(z.diplomatie || {})) if (key.split('|').map(Number).some((x) => weg.has(x))) delete z.diplomatie[key];
    for (const [id, a] of Object.entries(z.angebote || {})) if (weg.has(a.von) || weg.has(a.an) || a.parteien?.some((x) => weg.has(x))) delete z.angebote[id];
    if (z.global.tribute) z.global.tribute = z.global.tribute.filter((t) => !weg.has(t.von) && !weg.has(t.an));
    if (z.global.ablaeufe) z.global.ablaeufe = z.global.ablaeufe.filter((a) => !weg.has(a.volk));
    for (const o of Object.values(z.voelker)) {
      if (weg.has(o.id)) continue;
      for (const kid of weg) {
        if (o.bekannt && kid in o.bekannt) { for (const n of neuVon[kid]) if (n !== o.id) o.bekannt[n] = o.bekannt[kid]; delete o.bekannt[kid]; }
        if (o.einfluss) delete o.einfluss[kid];
        if (o.ki?.groll) delete o.ki.groll[kid];
        if (o.ki?.freundschaft) delete o.ki.freundschaft[kid];
        if (o.ki?.rache) delete o.ki.rache[kid];
      }
      if (weg.has(o.verbuendet)) o.verbuendet = null;
    }
    spiel.listenNeu?.(); spiel.positionenNeu?.();
    for (const k of kis) { delete z.voelker[k.id]; if (z.nebel) delete z.nebel[k.id]; spiel.markiere('v' + k.id); spiel.markiere('n' + k.id); }
    for (const o of Object.values(z.voelker)) if (o.art === 'spieler') spiel.meldung?.(o.id, 'Die großen KI-Völker gibt es nicht mehr. Ihre Städte sind jetzt eigenständige Stadtstaaten, die nie weiter sind als der stärkste Spieler.', { art: 'diplomatie', wichtig: true });
  },

  /** 7 -> 8: Zeitalter neu prüfen (war kurz eine geänderte Regel; mit der alten Regel ändert sich hier nichts). */
  7(z, spiel) {
    if (!spiel) return;
    for (const v of Object.values(z.voelker)) if (v.forschung?.erforscht && v.art !== 'stadtstaat') spiel.zeitalterPruefen(v);
  },

  /**
   * 8 -> 9: Die Regel "höchste Schlüsselforschung zählt" (4.12.2026) ist zurückgenommen. Wer dadurch ein Zeitalter
   * übersprungen hat, kommt auf das Zeitalter zurück, das die alte Regel (60 % + Schlüssel, Stufe für Stufe) ergibt.
   */
  8(z, spiel) {
    for (const v of Object.values(z.voelker)) {
      if (!v.forschung?.erforscht || v.art === 'stadtstaat') continue;
      // nur wer seit der Regeländerung (4.12.2026, 15:00) einen Zeitalter-Sprung gemeldet bekam
      if (!(v.meldungen || []).some((m) => m.art === 'zeitalter' && m.t >= Date.UTC(2026, 11, 4, 14, 0))) continue;
      let alt = 0;
      for (;;) {
        if (alt >= ZEITALTER.length - 1) break;
        const imZ = FORSCHUNGEN.filter((f) => f.zeitalter === alt);
        const n = imZ.filter((f) => v.forschung.erforscht[f.id]).length;
        const sch = FORSCHUNGEN.find((f) => f.zeitalter === alt + 1 && f.schluessel);
        if (n / imZ.length >= 0.6 && sch && v.forschung.erforscht[sch.id]) alt++; else break;
      }
      if ((v.zeitalter || 0) > alt) {
        v.zeitalter = alt;
        v.meldungen = v.meldungen.filter((m) => !(m.art === 'zeitalter' && m.t >= Date.UTC(2026, 11, 4, 14, 0) && m.zeitalter > alt));
        spiel?.markiere?.('v' + v.id);
      }
    }
    spiel?.positionenNeu?.();
  },

  /**
   * 9 -> 10 (Religion aus dem Spiel): alle Überreste von Glaube entfernen. Heiligtümer samt Schrein, Tempel und Kathedrale
   * verschwinden (das Feld wird frei), laufende Bauaufträge dafür ebenso, religiöse Einheiten lösen sich auf, Glaube-Vorräte
   * und Religionsanteile der Städte fallen weg. Läuft nur, solange FUNKTIONEN.religion aus ist.
   */
  9(z, spiel) {
    if (FUNKTIONEN.religion) return;
    const gebWeg = new Set(GEBAEUDE_DISTRIKT.heiligtum || []);
    const religioes = (typ) => (EINHEIT[typ]?.faehigkeiten || []).some((f) => ['missionieren', 'glaubenskampf', 'inquisition'].includes(f));
    for (const st of Object.values(z.staedte)) {
      const hd = st.distrikte?.heiligtum;
      if (hd) {
        if (hd.feld != null && z.felder[hd.feld]) { const f = z.felder[hd.feld]; delete f.d; spiel?.markiere?.('f' + hd.feld); }
        delete st.distrikte.heiligtum;
      }
      for (const g of gebWeg) if (st.gebaeude) delete st.gebaeude[g];
      if (Array.isArray(st.bau)) st.bau = st.bau.filter((b) => {
        const raus = (b.art === 'distrikt' && b.id === 'heiligtum') || (b.art === 'gebaeude' && gebWeg.has(b.id)) || (b.art === 'einheit' && religioes(b.id));
        if (raus && b.art === 'distrikt' && b.feld != null && z.felder[b.feld]?.db === 'heiligtum') { delete z.felder[b.feld].db; spiel?.markiere?.('f' + b.feld); }
        return !raus;
      });
      if (st.glauben) st.glauben = {};
      spiel?.markiere?.('s' + st.id);
    }
    for (const [i, f] of Object.entries(z.felder)) if (f?.d === 'heiligtum' || f?.db === 'heiligtum') { delete f.d; delete f.db; spiel?.markiere?.('f' + i); }
    for (const e of Object.values(z.einheiten)) if (religioes(e.typ)) { delete z.einheiten[e.id]; spiel?.markiere?.('e' + e.id); }
    for (const v of Object.values(z.voelker)) { if (v.glaube) { v.glaube = 0; spiel?.markiere?.('v' + v.id); } }
    spiel?.listenNeu?.(); spiel?.positionenNeu?.();
  },

  /** 10 -> 11: Wege werden beim Erforschen automatisch aufgewertet; bestehende Wege im eigenen Gebiet einmal nachziehen. */
  10(z, spiel) {
    if (!spiel?.wegeAufwerten) return;
    for (const v of Object.values(z.voelker)) if (v.art === 'spieler' || v.art === 'stadtstaat') spiel.wegeAufwerten(v.id);
  },

  /** 11 -> 12: Pausen nach Angriffen hängen nicht mehr am Zeitalter-Tempo (viel kürzer); laufende Pausen auf den neuen Wert kürzen. */
  11(z, spiel) {
    if (!spiel?.abklingzeit) return;
    const t = spiel.t ?? Date.now();
    for (const e of Object.values(z.einheiten)) {
      if (!(e.abkling_bis > t)) continue;
      const neu = t + spiel.abklingzeit(e) * 1000;
      if (neu < e.abkling_bis) { e.abkling_bis = neu; spiel.markiere?.('e' + e.id); }
    }
  },

  /** 12 -> 13: Neu gilt "ein Weltwunder pro Volk und Zeitalter". Wer schon mehrere eines Zeitalters hat, behält das erste
   *  (Reihenfolge der Wunderliste) und gibt die anderen ab: Material zurück plus 50 % Bonus, das Wunder ist wieder frei. */
  12(z, spiel) {
    const reihe = new Map(WUNDER.map((w, n) => [w.id, n]));
    const besitz = {}; // volk:zeitalter -> [wid]
    for (const [wid, w] of Object.entries(z.wunder || {})) {
      const d = WUNDER_NACH_ID[wid]; if (!w.fertig || !d) continue;
      (besitz[w.volk + ':' + (d.zeitalter || 0)] ||= []).push(wid);
    }
    for (const liste of Object.values(besitz)) {
      if (liste.length < 2) continue;
      liste.sort((a, b) => reihe.get(a) - reihe.get(b));
      for (const wid of liste.slice(1)) {
        const w = z.wunder[wid], d = WUNDER_NACH_ID[wid], v = z.voelker[w.volk];
        const kosten = Object.fromEntries(Object.entries(d.kosten || {}).filter(([k]) => k !== 'zeit'));
        if (spiel?.erstatte) spiel.erstatte(v, kosten, 1.5);
        else if (v) for (const [gut, x] of Object.entries(kosten)) { const y = Math.floor(x * 1.5); if (gut === 'gold') v.gold += y; else v.lager[gut] = (v.lager[gut] || 0) + y; }
        if (w.feld != null && z.felder[w.feld]?.wu === wid) { if (spiel?.setzeFeld) spiel.setzeFeld(w.feld, { wu: null }); else delete z.felder[w.feld].wu; }
        delete z.wunder[wid];
        spiel?.markiere?.('w' + wid);
        try { spiel?.meldung?.(w.volk, `Neue Regel: nur ein Weltwunder pro Zeitalter. Du behältst ${WUNDER_NACH_ID[liste[0]].name} und gibst ${d.name} ab – das Material kommt mit 50 % Bonus zurück, das Wunder ist wieder frei.`, { art: 'wunder', wichtig: true }); } catch { /* Meldung ist Beiwerk */ }
      }
    }
  },

  /** 13 -> 14: Leifs Wunsch (2026-12-05): die Städte des Volkes "Leif" bekommen nordische Namen. Nur exakte Treffer werden umbenannt. */
  13(z, spiel) {
    const neu = new Map(LEIF_NAMEN);
    const v = Object.values(z.voelker).find((x) => x.art === 'spieler' && (x.name || '').trim().toLowerCase() === 'leif');
    if (!v) return;
    const vergeben = new Set(Object.values(z.staedte).map((st) => st.name.toLowerCase()));
    const fehlt = [];
    for (const st of Object.values(z.staedte)) {
      if (st.volk !== v.id) continue;
      const ziel = neu.get(st.name.trim());
      if (!ziel) continue;
      if (vergeben.has(ziel.toLowerCase())) { fehlt.push(st.name); continue; }
      vergeben.delete(st.name.toLowerCase()); vergeben.add(ziel.toLowerCase());
      st.name = ziel; spiel?.markiere?.('s' + st.id);
    }
    if (fehlt.length) try { spiel?.meldung?.(v.id, `Umbenennen nicht möglich (Name schon vergeben): ${fehlt.join(', ')}`, { art: 'warnung' }); } catch { /* Beiwerk */ }

  },

  /** 14 -> 15: Umbenennung ohne Rücksicht auf Groß-/Kleinschreibung und Leerzeichen nachholen; das Volk "Leif" heißt jetzt "Leivar". */
  14(z, spiel) {
    const norm = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9äöüß]/g, '');
    const neu = new Map(LEIF_NAMEN.map(([a, b]) => [norm(a), b]));
    const v = Object.values(z.voelker).find((x) => x.art === 'spieler' && ['leif', 'leivar'].includes(norm(x.name)));
    if (!v) return;
    if (norm(v.name) === 'leif') { v.name = 'Leivar'; spiel?.markiere?.('v' + v.id); }
    const vergeben = new Set(Object.values(z.staedte).map((st) => st.name.toLowerCase()));
    for (const st of Object.values(z.staedte)) {
      if (st.volk !== v.id) continue;
      const ziel = neu.get(norm(st.name));
      if (!ziel || st.name === ziel || vergeben.has(ziel.toLowerCase())) continue;
      vergeben.delete(st.name.toLowerCase()); vergeben.add(ziel.toLowerCase());
      st.name = ziel; spiel?.markiere?.('s' + st.id);
    }

  },

  /** 15 -> 16: Leifs Wunsch (2026-12-05, zweiter Anlauf): Volk heißt wieder "Leif", Städte bekommen französische Namen.
   *  Hauptstadt = Lévaincourt; Küstenstädte und Städte im Landesinneren bekommen ihre Namen in der Reihenfolge der Gründung. */
  15(z, spiel) {
    const norm = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const v = Object.values(z.voelker).find((x) => x.art === 'spieler' && ['leif', 'leivar'].includes(norm(x.name)));
    if (!v) return;
    v.name = 'Leif'; spiel?.markiere?.('v' + v.id);
    const innen = ["Montdoré", "Valrose", "Clairmont", "Rochebrune", "Fontaineval", "Saint-Leifric", "Beaulieu-d'Or", "Champsoleil", "Bellevigne", "Hautefleur", "Mirevaux", "Plaine-Dorée", "Castelgrive", "Roncemont", "Boisdoré", "Lyséval", "Aurival", "Pierrelune", "Vergerose", "Mont-Lévain", "Grisemont", "Bourg-Soleil", "Valcoeur", "Belfontaine", "Chênebourg", "Mirabel", "Haute-Lys", "Lunebois", "Sainte-Clarine", "Doréval", "Thierval"];
    const kueste = ["Port-Lévain", "Belle-Rive", "Sablemer", "Cap-Soleil", "Havremont", "Mouettebourg", "Brisemer", "Lumière-sur-Mer", "Anse-Dorée", "Phare-Blanc", "Port-Lys", "Écumeval", "Saint-Marin-des-Flots", "Rivedor", "Baie-Claire", "Corailles", "Vagueline", "Port-Aurore"];
    const eigene = Object.values(z.staedte).filter((st) => st.volk === v.id).sort((a, b) => a.id - b.id);
    const fremd = new Set(Object.values(z.staedte).filter((st) => st.volk !== v.id).map((st) => st.name.toLowerCase()));
    const frei = (n) => !fremd.has(n.toLowerCase());
    const zuteilen = (st, name) => { st.name = name; spiel?.markiere?.('s' + st.id); };
    const haupt = eigene.find((st) => st.gebaeude?.palast) || eigene[0];
    if (haupt && frei('Lévaincourt')) zuteilen(haupt, 'Lévaincourt');
    const istKueste = (st) => { try { return !!spiel?.istKuestenstadt?.(st); } catch { return false; } };
    const listeI = innen.filter(frei), listeK = kueste.filter(frei);
    for (const st of eigene) {
      if (st === haupt) continue;
      const name = istKueste(st) ? (listeK.shift() || listeI.shift()) : (listeI.shift() || listeK.shift());
      if (name) zuteilen(st, name);
    }

  },
  /** 16 -> 17: Kontakte nachholen. Wer die Stadt eines Volkes (z. B. eines Stadtstaats) schon auf der Karte hat,
   *  kennt es jetzt auch (vorher zählte nur neu Erkundetes, früher entdeckte Gebiete blieben "unbekannt"). */
  16(z, spiel) {
    if (!spiel?.kontakteAusKarte) return;
    for (const v of Object.values(z.voelker)) if (v.art === 'spieler' || v.art === 'ki') { try { spiel.kontakteAusKarte(v.id); } catch { /* weiter */ } }
  },
  // 17 -> 18: Sank ein Träger, blieben Fallschirmjäger aus seinen Flugzeugen als Ladung einer fehlenden Einheit zurück
  // (unsichtbar, nicht steuerbar, kosteten Unterhalt). Solche verwaisten Einheiten wären mit untergegangen: entfernen.
  17(z, spiel) {
    const E = z.einheiten || {};
    let weg = true;
    while (weg) { // mehrstufig: Ladung einer verwaisten Einheit ist danach selbst verwaist
      weg = false;
      for (const [id, e] of Object.entries(E)) if (e && typeof e.in === 'number' && e.in > 0 && !E[e.in]) { delete E[id]; spiel?.markiere?.('e' + id); weg = true; }
    }
  },
};

const LEIF_NAMEN = [
      ['Leifstadt', 'Leivgard'],
      ['Urselstadt', 'Leivheim'],
      ['Mamastadt', 'Frejaborg'],
      ['Felsenau', 'Haldrun'],
      ['Maxistadt', 'Vargtind'],
      ['Cookierngstadt', 'Fjellheim'],
      ['Eistadt', 'Isafold'],
      ['Erdbeerstadt', 'Vinlund'],
      ['Noahstadt', 'Runaborg'],
      ['Andistadt', 'Bjarnheim'],
      ['Folxistadt', 'Seidrheim'],
      ['Felixsstadt', 'Askelund'],
      ['Minecraftstadt', 'Nordhall'],
      ['Volkkartenspielstadt', 'Leifsrast'],
      ['Thorestadt', 'Draumvik'],
      ['Diesternen', 'Stjernholm'],
      ['Aussenposten', 'Ulvsted'],
      ['Volkstadt', 'Knarrvik'],
      ['Felixbstadt', 'Stormvik'],
      ['Idastadt', 'Solhavn'],
      ['Papastadt', 'Ravnsfjord'],
      ['Lillistadt', 'Lysvik'],
      ['Erikstadt', 'Eirholm'],
      ['Lexistadt', 'Hvitsand'],
      ['Pretty Carolina', 'Gullstrand'],
      ['Eisenstadt', 'Skjaldmark'],
      ['Buchenau', 'Brannstad'],
      ['Neueisenstadt', 'Frostvik'],
      ['Schokoladenstadt', 'Vindhavn'],
      ['Neumamastadt', 'Havbru'],
      ['Neuurselstadt', 'Grenvik'],
      ['Tore', 'Ormsund'],
      ['Henry', 'Mjodvik'],
    ];

/** Höchstes Zeitalter, das ein Stadtstaat erreichen darf: eins hinter dem stärksten Spieler (mindestens Antike),
 *  höchstens das KI-Zeitalter. Früher fest höchstens 4 – dann waren Stadtstaaten im Spätspiel nur noch Krieger-Lager. */
export function stadtstaatGrenze(z) {
  let max = 0;
  for (const v of Object.values(z.voelker || {})) if (v.art === 'spieler') max = Math.max(max, v.zeitalter || 0);
  return Math.max(0, Math.min(7, max - 1));
}
function hsl(h, s, l) {
  const f = (n) => { const k = (n + h / 30) % 12; const a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
  return '#' + f(0) + f(8) + f(4);
}

/**
 * Bringt den Zustand auf ZUSTAND_VERSION. Liefert die Liste der ausgeführten Schritte (leer, wenn nichts zu tun war).
 * Wirft einen Fehler, wenn der Zustand neuer ist als der Code (dann darf nichts überschrieben werden).
 */
export function migriere(z, spiel) {
  const von = z.version || 1;
  if (von > ZUSTAND_VERSION) throw new Error(`Spielstand-Version ${von} ist neuer als der Code (${ZUSTAND_VERSION}).`);
  const gelaufen = [];
  for (let n = von; n < ZUSTAND_VERSION; n++) {
    const schritt = SCHRITTE[n];
    if (typeof schritt !== 'function') throw new Error(`Migrationsschritt ${n} -> ${n + 1} fehlt.`);
    schritt(z, spiel);
    z.version = n + 1;
    gelaufen.push(`${n}->${n + 1}`);
  }
  z.version = ZUSTAND_VERSION;
  return gelaufen;
}
