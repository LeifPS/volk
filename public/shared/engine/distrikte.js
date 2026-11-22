// Distrikte: Viertel auf einem Feld im Stadtgebiet. Zustand liegt auf dem Feld (z.felder[i]): d = Distrikt-ID, dz = Spezialisierung, pl = geplündert bis.
// Gebäude bleiben in der Stadt (s.gebaeude); ein Distrikt "übernimmt" alle Gebäude seiner Sorte rein rechnerisch: Er wächst mit der Gebäudestufe
// und gibt zusätzlich seinen Nachbarschaftsertrag. Altbestand verliert deshalb nie etwas.
import { karte } from '../karte.js';
import { abstand, nachbarn } from '../hex.js';
import { GELAENDE } from '../daten/gelaende.js';
import { ROHSTOFFE } from '../daten/rohstoffe.js';
import { GEB, VERBESSERUNG, DISTRIKT_NACH_ID } from '../daten/index.js';
import { DISTRIKT, STADT_RADIUS_ARBEIT } from '../regeln.js';
import { pruefe } from './spiel.js';

const NICHT_BEBAUBAR = new Set(['gebirge', 'kristallgebirge', 'vulkan']);
const rund2 = (x) => Math.round(x * 100) / 100;

export const distrikte = {
  distriktDaten(typ) { return typeof typ === 'string' && Object.hasOwn(DISTRIKT_NACH_ID, typ) ? DISTRIKT_NACH_ID[typ] : null; },

  /** Alle Distrikt-Felder der Stadt: [{ feld, typ, spez }] (aufsteigend nach Feld). */
  distrikteVon(s) {
    const l = [];
    for (const i of s.gebiet || []) { const f = this.z.felder[i]; if (f && f.d && DISTRIKT_NACH_ID[f.d]) l.push({ feld: i, typ: f.d, spez: f.dz || null }); }
    return l.sort((a, b) => a.feld - b.feld);
  },
  distriktHat(s, typ) { return this.distrikteVon(s).some((d) => d.typ === typ); },
  distriktAufFeld(i) { const f = this.z.felder[i]; return f && f.d && DISTRIKT_NACH_ID[f.d] ? f.d : null; },

  /** Wie viele Distrikte die Stadt (je nach Größe) haben darf. */
  distriktPlaetze(s) { return Math.min(DISTRIKT.maxJeStadt, Math.floor(((s.bev || 0) + 1) / DISTRIKT.jeEinwohner)); },
  /** Vorhandene Distrikte plus Aufträge (Bau und Warteschlange). */
  distriktAnzahl(s) {
    const auftraege = [...(s.bau || []), ...(s.schlange || [])].filter((b) => b.art === 'distrikt').length;
    return this.distrikteVon(s).length + auftraege;
  },

  /** Gebäudestufe des Distrikts 0..3: das höchste vorhandene Glied der Kette der Stadt. */
  distriktStufe(s, typ) {
    const dd = DISTRIKT_NACH_ID[typ]; if (!dd) return 0;
    let st = 0;
    dd.kette.forEach((gid, k) => { if (s.gebaeude?.[gid]) st = k + 1; });
    return st;
  },

  /**
   * Nachbarschaft eines Distrikts (Typ typ) auf Feld feld, gesehen von Stadt s: { summe, quellen: [{ text, anzahl, wert }] }.
   * Bleibt rein lesend und hängt nur von Karte, Verbesserungen, Wegen und anderen Distrikten ab.
   */
  distriktNachbarschaft(s, feld, typ) {
    const dd = DISTRIKT_NACH_ID[typ]; const k = karte();
    const v = this.z.voelker[s.volk];
    const quellen = []; let summe = 0;
    const ns = nachbarn(feld);
    for (const r of dd.nachbarn) {
      let n = 0;
      switch (r.art) {
        case 'gelaende': n = ns.filter((x) => r.ids.includes(GELAENDE[k.gelaende[x]].id)).length; break;
        case 'fluss': n = ns.filter((x) => k.fluss[x] && !GELAENDE[k.gelaende[x]].wasser).length + (k.fluss[feld] ? 1 : 0); break;
        case 'kueste': n = ns.some((x) => GELAENDE[k.gelaende[x]].wasser) ? 1 : 0; break;
        case 'wasser': n = ns.filter((x) => GELAENDE[k.gelaende[x]].wasser).length; break;
        case 'weg': n = ns.filter((x) => { const w = this.z.felder[x]?.w; return w && VERBESSERUNG[w] && VERBESSERUNG[w].stufe >= (r.ab || 1); }).length; break;
        case 'verbesserung': n = ns.filter((x) => { const f = this.z.felder[x]; return f && f.v && !(f.pl > this.t) && r.ketten.includes(VERBESSERUNG[f.v]?.kette); }).length; break;
        case 'distrikt': n = ns.filter((x) => { const t = this.distriktAufFeld(x); return t && (!r.typ || t === r.typ); }).length; break;
        case 'luxus': n = ns.filter((x) => { const ro = v ? this.erschlossenerRohstoff(x, v) : null; return ro && ro.art === 'luxus'; }).length; break;
        case 'stadt': n = ns.filter((x) => this.stadtAuf(x)).length; break;
        case 'kuestenrohstoff': n = ns.filter((x) => { if (!GELAENDE[k.gelaende[x]].wasser || !k.rohstoff[x]) return false; const ro = ROHSTOFFE[k.rohstoff[x] - 1]; return !v || this.siehtRohstoff(v, ro); }).length; break;
        default: n = 0;
      }
      if (n > 0) { quellen.push({ text: r.text, anzahl: n, wert: rund2(n * r.wert) }); summe += n * r.wert; }
    }
    return { summe: rund2(summe), quellen };
  },

  /**
   * Wirkung eines Distrikts auf Feld feld: { n, p, g, w, k, zufriedenheit, wirkung: { erfahrung, verteidigung, stadt_hp, ... }, stufe, nachbarschaft, aktiv }.
   * Geplünderte Distrikte liefern nichts (die Gebäude in der Stadt wirken weiter).
   */
  distriktWirkung(s, feld) {
    const typ = this.distriktAufFeld(feld);
    const dd = DISTRIKT_NACH_ID[typ];
    const v = this.z.voelker[s.volk];
    const f = this.z.felder[feld];
    const nb = this.distriktNachbarschaft(s, feld, typ);
    const stufe = this.distriktStufe(s, typ);
    const aktiv = !(f.pl > this.t);
    const spez = dd.spez.find((x) => x.id === f.dz) || null;
    const out = { n: 0, p: 0, g: 0, w: 0, k: 0, zufriedenheit: 0, wirkung: {}, stufe, nachbarschaft: nb, aktiv, spez: spez ? spez.id : null };
    if (!aktiv) return out;
    const faktor = (1 + DISTRIKT.stufe * stufe) * (1 + DISTRIKT.zeitalter * (v?.zeitalter || 0));
    if (dd.kategorie === 'v') {
      // Militär: Wirkung je Gebäudestufe, Nachbarschaft verstärkt sie um je 10 %
      if (stufe > 0) for (const [key, wert] of Object.entries(dd.wirkungJeStufe || {})) out.wirkung[key] = Math.round(wert * stufe * (1 + 0.1 * nb.summe) * (spez?.faktor?.[key] ?? 1));
    } else {
      const y = (DISTRIKT.grund + nb.summe) * faktor * DISTRIKT.skala;
      out[dd.kategorie] += y * DISTRIKT.kategorie[dd.kategorie] * (spez?.faktor?.[dd.kategorie] ?? 1);
      for (const [kat, anteil] of Object.entries(spez?.zusatz || {})) out[kat] += y * DISTRIKT.kategorie[kat] * anteil;
      for (const kat of ['n', 'p', 'g', 'w', 'k']) out[kat] = rund2(out[kat]);
      if (dd.wirkungJeStufe && stufe > 0) for (const [key, wert] of Object.entries(dd.wirkungJeStufe)) out.wirkung[key] = Math.round(wert * stufe);
    }
    out.zufriedenheit = dd.zufriedenheit || 0;
    return out;
  },

  /** Summe aller Distrikt-Erträge einer Stadt (für stadtRaten). */
  distriktErtraege(s) {
    const e = { n: 0, p: 0, g: 0, w: 0, k: 0, zufriedenheit: 0 };
    for (const d of this.distrikteVon(s)) {
      const w = this.distriktWirkung(s, d.feld);
      for (const x of ['n', 'p', 'g', 'w', 'k', 'zufriedenheit']) e[x] += w[x];
    }
    return e;
  },
  /** Beitrag der Distrikte zu einem Gebäude-Wirkungsschlüssel (erfahrung, verteidigung, stadt_hp, wachstum_behalt ...). */
  distriktSumme(s, schluessel) {
    let x = 0;
    for (const d of this.distrikteVon(s)) x += this.distriktWirkung(s, d.feld).wirkung[schluessel] || 0;
    return x;
  },

  /** Gehört das Gebäude zu einem Distrikt, den die Stadt für einen Neubau braucht (und hat sie ihn)? Liefert Grund oder null. */
  distriktPflichtGrund(s, gid) {
    if (!DISTRIKT.pflicht) return null;
    const typ = this.gebaeudeDistrikt(gid); if (!typ) return null;
    if ((GEB[gid]?.zeitalter || 0) < DISTRIKT.pflichtAb) return null;
    if (this.distriktHat(s, typ) || [...(s.bau || []), ...(s.schlange || [])].some((b) => b.art === 'distrikt' && b.id === typ)) return null;
    return `Dafür braucht ${s.name} ein ${DISTRIKT_NACH_ID[typ].name}.`;
  },
  gebaeudeDistrikt(gid) { for (const dd of Object.values(DISTRIKT_NACH_ID)) if (dd.mitglieder.includes(gid)) return dd.id; return null; },

  /** Grund, warum Distrikt typ nicht auf Feld feld der Stadt s gebaut werden kann (oder null). ersetze: Spieler hat bestätigt, dass eine Verbesserung ersetzt wird. */
  distriktFeldHindernis(s, typ, feld, ersetze) {
    const dd = this.distriktDaten(typ);
    if (!dd) return 'Unbekannter Distrikt.';
    const k = karte();
    if (!Number.isInteger(feld) || feld < 0 || feld >= k.gelaende.length) return 'Ungültiges Feld.';
    if (this.feldStadt(feld) !== s.id) return 'Das Feld gehört nicht zu dieser Stadt.';
    if (feld === s.feld || this.stadtAuf(feld)) return 'Auf dem Stadtzentrum geht das nicht.';
    if (abstand(s.feld, feld) > STADT_RADIUS_ARBEIT) return 'Das Feld ist zu weit von der Stadt entfernt.';
    const g = GELAENDE[k.gelaende[feld]];
    if (g.wasser) return 'Auf Wasser kann kein Distrikt stehen.';
    if (NICHT_BEBAUBAR.has(g.id)) return `Auf ${g.name} kann kein Distrikt stehen.`;
    if (dd.braucht_kueste && !nachbarn(feld).some((x) => GELAENDE[k.gelaende[x]].wasser)) return `${dd.name} braucht ein Feld am Wasser.`;
    const f = this.z.felder[feld] || {};
    if (f.d) return 'Hier steht schon ein Distrikt.';
    if ([...(s.bau || []), ...(s.schlange || [])].some((b) => b.art === 'distrikt' && b.feld === feld)) return 'Hier wird schon ein Distrikt gebaut.';
    if (this.einheitenAuf(feld).some((e) => e.volk !== s.volk)) return 'Dort steht eine fremde Einheit.';
    if (f.v && !ersetze) return `Hier steht ${VERBESSERUNG[f.v]?.name || 'eine Verbesserung'}. Der Distrikt ersetzt sie, das musst du bestätigen.`;
    return null;
  },

  /** Alle Felder der Stadt mit Eignung und erwartetem Ertrag für Distrikt typ (für Platzierung und KI). */
  distriktKandidaten(s, typ) {
    const l = [];
    for (const i of s.gebiet || []) {
      if (abstand(s.feld, i) > STADT_RADIUS_ARBEIT) continue;
      const f = this.z.felder[i];
      const grund = this.distriktFeldHindernis(s, typ, i, true);
      if (grund) { l.push({ feld: i, grund }); continue; }
      const nb = this.distriktNachbarschaft(s, i, typ);
      l.push({ feld: i, grund: null, ersetzt: f?.v || null, bonus: nb.summe, quellen: nb.quellen, arbeit: (s.arbeit || []).includes(i) });
    }
    return l;
  },

  /** Beste freie Stelle für Distrikt typ (KI). */
  distriktBesteStelle(s, typ) {
    let best = null, bestW = -Infinity;
    for (const c of this.distriktKandidaten(s, typ)) {
      if (c.grund || c.ersetzt) continue;   // die KI ersetzt nie Verbesserungen
      const w = c.bonus * 10 - (c.arbeit ? 4 : 0) - abstand(s.feld, c.feld) * 0.1;
      if (w > bestW) { bestW = w; best = c.feld; }
    }
    return best;
  },

  /** Ein Distrikt steht fertig: Feld belegen, Verbesserung ersetzen, Einwohner umsetzen und Straße zur Stadt legen. */
  distriktPlatzieren(s, typ, feld) {
    const alt = this.z.felder[feld]?.v;
    this.setzeFeld(feld, { d: typ, dz: null, v: null, pl: null });
    s.arbeit = (s.arbeit || []).filter((i) => i !== feld);
    if (s.manuell) this.manuellPruefen(s); else this.autoBewirtschaften(s);
    this.distriktStrasse(s, feld);
    this.markiere('s' + s.id);
    delete this._raten[s.volk];
    return alt;
  },

  /** Verbindet den Distrikt mit der Stadtmitte über das vorhandene Wegesystem (nur, wenn das Volk Straßen kennt). */
  distriktStrasse(s, feld) {
    const v = this.z.voelker[s.volk];
    const best = this.besterWeg(v); if (!best) return;
    const weg = this.landWeg(s.feld, feld, s.volk) || [];
    for (const i of [...weg, feld]) {
      if (this.stadtAuf(i)) continue;
      const alt = this.z.felder[i]?.w;
      if (alt && VERBESSERUNG[alt] && VERBESSERUNG[alt].stufe >= best.stufe) continue;
      this.verbesserungSetzen(i, best.id, { volk: s.volk });
    }
  },

  /** Schützt ein Wehrbezirk dieses Feld? (fertig, nicht geplündert, ab Stufe 1, im Schutzradius, gleiche Stadt wie das Feld). */
  distriktSchutz(feld) {
    const sid = this.feldStadt(feld); const s = sid != null ? this.z.staedte[sid] : null;
    if (!s) return false;
    for (const d of this.distrikteVon(s)) {
      if (d.typ !== 'wehrbezirk' || abstand(d.feld, feld) > DISTRIKT.schutzRadius) continue;
      const f = this.z.felder[d.feld];
      if (!(f.pl > this.t) && this.distriktStufe(s, 'wehrbezirk') >= 1) return true;
    }
    return false;
  },

  /** Sofort reparieren: kostet Gold, beendet die Plünderung eines Distrikts. */
  befehl_distrikt_reparieren(v, b) {
    const s = this.z.staedte[b.stadt];
    pruefe(s && s.volk === v.id, 'Das ist nicht deine Stadt.');
    const typ = this.distriktAufFeld(b.feld);
    pruefe(typ && this.feldStadt(b.feld) === s.id, 'Hier steht kein Distrikt dieser Stadt.');
    pruefe(this.z.felder[b.feld].pl > this.t, 'Dieser Distrikt ist nicht geplündert.');
    const kosten = { gold: Math.round((DISTRIKT_NACH_ID[typ].kosten.gold || 0) * DISTRIKT.reparaturAnteil) };
    this.aendern(v.id);
    this.bezahle(v, kosten);
    this.setzeFeld(b.feld, { pl: null });
    delete this._raten[v.id];
    this.markiere('s' + s.id);
    this.meldung(v.id, `${s.name}: ${DISTRIKT_NACH_ID[typ].name} repariert.`, { art: 'bau', feld: b.feld });
    return { gold: kosten.gold };
  },

  /** Abreißen: Gebäude bleiben in der Stadt (Bestandsschutz), nur der Distrikt verschwindet, ein Teil der Kosten wird erstattet. */
  befehl_distrikt_abreissen(v, b) {
    const s = this.z.staedte[b.stadt];
    pruefe(s && s.volk === v.id, 'Das ist nicht deine Stadt.');
    const typ = this.distriktAufFeld(b.feld);
    pruefe(typ && this.feldStadt(b.feld) === s.id, 'Hier steht kein Distrikt dieser Stadt.');
    this.aendern(v.id);
    // Aufträge, die zu diesem Distrikt gehören, entfallen
    for (const liste of ['bau', 'schlange']) {
      for (const x of (s[liste] || []).filter((q) => (q.art === 'distrikt_spez') && q.feld === b.feld)) { if (liste === 'bau') this.erstatte(v, x.bezahlt, 1); }
      s[liste] = (s[liste] || []).filter((q) => !(q.art === 'distrikt_spez' && q.feld === b.feld));
    }
    this.erstatte(v, this.bauKosten(s, 'distrikt', typ), DISTRIKT.abrissErstattung);
    this.setzeFeld(b.feld, { d: null, dz: null, pl: null });
    if (s.manuell) this.manuellPruefen(s); else this.autoBewirtschaften(s);
    delete this._raten[v.id];
    this.markiere('s' + s.id);
    this.meldung(v.id, `${s.name}: ${DISTRIKT_NACH_ID[typ].name} abgerissen. Die Gebäude bleiben in der Stadt.`, { art: 'bau', feld: s.feld });
    this.bauSchlangeWeiter(s.id);
    return { stadt: s.id };
  },

  /** Ansicht der Distrikte einer Stadt für den Client (mit aufgeschlüsselten Nachbarschaftsboni). */
  distrikteAnsicht(s) {
    return this.distrikteVon(s).map((d) => {
      const w = this.distriktWirkung(s, d.feld);
      const f = this.z.felder[d.feld];
      return { feld: d.feld, typ: d.typ, spez: d.spez, stufe: w.stufe, ertrag: { n: w.n, p: w.p, g: w.g, w: w.w, k: w.k }, zufriedenheit: w.zufriedenheit, wirkung: w.wirkung, bonus: w.nachbarschaft.summe, quellen: w.nachbarschaft.quellen, aktiv: w.aktiv, pl: f.pl > this.t ? f.pl : 0 };
    });
  },
};
