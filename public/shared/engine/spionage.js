// Spionage (wie in Civ 6, für Echtzeit angepasst): Spione reisen verdeckt in eine Stadt und bleiben dort.
// In fremden Städten sind sie Horchposten (Sicht und Einblick) und führen auf Befehl Missionen aus; in eigenen Städten
// jagen sie fremde Spione (Gegenspionage). Wie viele Spione ein Volk haben darf, bestimmt die Forschung.
//
// Im Zustand: Ein Spion ist eine normale Einheit. Unterwegs und vor Ort ist er von der Karte genommen (e.in = VERDECKT,
// wie verladene Einheiten) und steht auf dem Feld seiner Stadt. e.spion = { phase, stadt, um, mission, pause_bis }:
//   phase 'reise' (unterwegs zur Stadt, um = Ankunft), 'vor_ort' (Horchposten bzw. Gegenspionage), 'mission' (um = Ende),
//   'heim' (auf der Flucht in die nächste eigene Stadt, um = Ankunft; danach steht er wieder auf der Karte).
// e.spion_rang = 0..3 bleibt über alle Phasen erhalten.
import { abstand, umkreis, ebeneVon } from '../hex.js';
import { EINHEIT, FORSCHUNGEN, FORSCHUNG } from '../daten/index.js';
import { SPIONAGE as SP, SPION_MISSIONEN, SPION_MISSION, SPION_WIRKUNG as SW } from '../daten/spionage.js';
import { DISTRIKT } from '../daten/distrikte.js';
import { pruefe, SpielFehler } from './spiel.js';

/** Marke für e.in: von der Karte genommen, aber an keinen Träger gebunden. */
export const VERDECKT = -1;
const GROSS = new Set(['spieler', 'ki', 'stadtstaat']);
const istSpion = (e) => !!EINHEIT[e?.typ]?.faehigkeiten?.includes('spionage');

export const spionage = {
  istSpion(e) { return istSpion(e); },
  spioneVon(vid) { return this.einheitenVon(vid).filter(istSpion); },

  /** Wie viele Spione darf das Volk haben? 0, solange die Forschung fehlt. */
  spionKapazitaet(v) {
    if (!v || !this.freigeschaltet(v, 'einheit', 'spion')) return 0;
    return SP.grundKapazitaet + (this.raten(v.id).boni.spione || 0);
  },
  /** Spione samt denen, die gerade in einer Stadt ausgebildet werden oder in der Warteschlange stehen. */
  spionAnzahl(v) {
    let n = this.spioneVon(v.id).length;
    for (const s of this.staedteVon(v.id)) for (const b of [...(s.bau || []), ...(s.schlange || [])]) if (b.art === 'einheit' && istSpion({ typ: b.id })) n++;
    return n;
  },
  /** Für bauHindernis: Ist noch Platz für einen Spion? */
  spionBauHindernis(v) {
    const k = this.spionKapazitaet(v);
    if (this.spionAnzahl(v) >= k) return `Du hast schon ${k} ${k === 1 ? 'Spion' : 'Spione'} (mehr erst mit weiteren Forschungen).`;
    return null;
  },

  spionRang(e) { return Math.max(0, Math.min(SP.raenge.length - 1, e.spion_rang || 0)); },
  spionRangName(e) { return SP.raenge[this.spionRang(e)].name; },

  /** Reisezeit von Feld a nach b (verdeckt, Luftlinie). */
  spionReiseDauer(a, b) { return Math.min(SP.reiseMax, SP.reiseGrund + SP.reiseJeFeld * abstand(a, b)); },

  /** Darf Volk vid einen Spion in Stadt s schicken? Grund oder null. */
  spionZielHindernis(vid, s) {
    if (!s) return 'Unbekannte Stadt.';
    if (ebeneVon(s.feld) !== 0) return 'Spione arbeiten nur auf der Erde.';
    if (s.volk === vid) return null;
    const o = this.z.voelker[s.volk];
    if (!o || !GROSS.has(o.art)) return 'Spione arbeiten nur in Städten von Spielern und Stadtstaaten.';
    if (!this.istErkundet(this.nebel(vid), s.feld)) return 'Diese Stadt kennst du noch nicht.';
    return null;
  },

  /** Befehl: Spion reist verdeckt in eine Stadt (eigene: Gegenspionage, fremde: Horchposten). */
  befehl_spion_reise(v, b) {
    const e = this.eigeneEinheit(v, b.einheit);
    pruefe(istSpion(e), 'Das ist kein Spion.');
    pruefe(!e.spion || e.spion.phase === 'vor_ort', e.spion?.phase === 'mission' ? 'Der Spion führt gerade eine Mission aus. Brich sie zuerst ab.' : 'Der Spion ist unterwegs.');
    const s = this.z.staedte[b.stadt];
    const h = this.spionZielHindernis(v.id, s);
    pruefe(!h, h);
    pruefe(!e.spion || e.spion.stadt !== s.id, 'Der Spion ist schon in dieser Stadt.');
    if (!e.spion) this.pruefeNichtEingeschifft(e, 'verdeckt reisen');
    const von = this.einheitOrt(e);
    const um = this.t + this.spionReiseDauer(von, s.feld);
    e.pfad = []; e.arbeit = null; e.angriff = null; e.modus = 'wach';
    e.in = VERDECKT; e.feld = von;
    e.spion = { phase: 'reise', stadt: s.id, um };
    this.positionenNeu();
    this.markiere('e' + e.id);
    return { ankunft: um };
  },

  /** Befehl: Mission in der Stadt beginnen, in der der Spion ist. */
  befehl_spion_mission(v, b) {
    const e = this.eigeneEinheit(v, b.einheit);
    pruefe(istSpion(e) && e.spion?.phase === 'vor_ort', 'Der Spion muss dafür in einer fremden Stadt sein.');
    const s = this.z.staedte[e.spion.stadt];
    const m = SPION_MISSION[b.mission];
    pruefe(m && !m.passiv, 'Unbekannte Mission.');
    const h = this.missionHindernis(v, e, s, m);
    pruefe(!h, h);
    e.spion = { ...e.spion, phase: 'mission', mission: m.id, start: this.t, um: this.t + m.dauer };
    this.markiere('e' + e.id);
    return { fertig_um: e.spion.um, chance: this.missionChance(e, s, m) };
  },

  /** Befehl: laufende Mission abbrechen (der Spion bleibt unentdeckt vor Ort). */
  befehl_spion_abbrechen(v, b) {
    const e = this.eigeneEinheit(v, b.einheit);
    pruefe(istSpion(e) && e.spion?.phase === 'mission', 'Der Spion führt keine Mission aus.');
    e.spion = { phase: 'vor_ort', stadt: e.spion.stadt, um: null };
    this.markiere('e' + e.id);
  },

  /** Befehl: Spion kehrt aus der Stadt zurück und steht danach wieder auf der Karte (neben der nächsten eigenen Stadt). */
  befehl_spion_zurueck(v, b) {
    const e = this.eigeneEinheit(v, b.einheit);
    pruefe(istSpion(e) && e.spion && (e.spion.phase === 'vor_ort' || e.spion.phase === 'reise'), e.spion?.phase === 'mission' ? 'Brich zuerst die Mission ab.' : 'Der Spion ist schon auf dem Heimweg.');
    pruefe(this.staedteVon(v.id).length, 'Du hast keine Stadt, in die er zurückkehren kann.');
    this.spionHeimschicken(e);
  },

  /** Grund, warum die Mission jetzt nicht geht (oder null). */
  missionHindernis(v, e, s, m) {
    if (!s) return 'Die Stadt gibt es nicht mehr.';
    const o = this.z.voelker[s.volk];
    if (m.ziel === 'fremd' && s.volk === v.id) return 'Diese Mission geht nur in fremden Städten.';
    if (!o || !GROSS.has(o.art)) return 'Hier gibt es nichts auszuspionieren.';
    if (e.spion?.pause_bis > this.t) return `Der Spion muss erst untertauchen (noch ${Math.ceil((e.spion.pause_bis - this.t) / 60e3)} min).`;
    if (v.art === 'spieler' && v.schutz_bis > this.t) return 'Während deines Neulingsschutzes sind keine Missionen möglich (Horchposten geht).';
    if (o.art === 'spieler' && o.schutz_bis > this.t) return `${o.name} steht noch unter Neulingsschutz.`;
    if (this.verbuendet(v.id, s.volk)) return 'Gegen Verbündete spioniert man nicht.';
    if (m.braucht && !this.hatDistrikt(s, m.braucht)) return `Dafür braucht ${s.name} den Distrikt "${DISTRIKT[m.braucht].name}".`;
    if (m.id === 'forschung_stehlen' && !this.spionBeute(v, o)) return `${o.name} weiß nichts, was du nicht schon weißt (oder dessen Heureka du schon hast).`;
    if (m.id === 'sabotage' && this.distriktGepluendert(s, 'industriezone')) return 'Die Industriezone steht schon still.';
    if (m.id === 'sabotage' && s.distrikte?.industriezone?.feld == null) return 'Die Industriezone hat noch keinen Bauplatz.';
    if (m.id === 'unruhe' && s.unruhe_bis > this.t) return 'In dieser Stadt gärt es schon.';
    if (m.forschung && !v.forschung?.erforscht?.[m.forschung]) return `Dafür brauchst du die Forschung "${FORSCHUNG[m.forschung]?.name || m.forschung}".`;
    if (m.id === 'netz_sabotieren' && s.netz_sabotiert_bis > this.t) return 'Die Rechner dieser Stadt sind schon lahmgelegt.';
    return null;
  },

  /** Forschung, deren Pläne man stehlen kann: kennt das Opfer, man selbst nicht, Heureka noch offen. Bevorzugt Erforschbares. */
  spionBeute(v, o) {
    const l = FORSCHUNGEN.filter((f) => !f.wiederholbar && o.forschung?.erforscht?.[f.id] && !v.forschung.erforscht[f.id] && !v.eurekas?.['f:' + f.id]);
    l.sort((a, b) => (this.forschungMoeglich(v, b.id) - this.forschungMoeglich(v, a.id)) || a.spalte - b.spalte || (a.id < b.id ? -1 : 1));
    return l[0] || null;
  },

  /** Gegenspione des Volkes ovid in Stadt s (oder im Umkreis): Abzug in Prozentpunkten. */
  spionAbwehr(s) {
    let ab = s.hauptstadt ? SP.abwehr.hauptstadt : 0, nah = 0;
    for (const u of this.spioneVon(s.volk)) {
      if (u.spion?.phase !== 'vor_ort') continue;
      const st = this.z.staedte[u.spion.stadt]; if (!st || st.volk !== s.volk) continue;
      const r = SP.abwehr.gegenspionRang * this.spionRang(u);
      if (st.id === s.id) ab += SP.abwehr.gegenspion + r;
      else if (abstand(st.feld, s.feld) <= SP.abwehr.gegenspionNahRadius) nah = Math.max(nah, SP.abwehr.gegenspionNah + r / 2);
    }
    // Cyberabwehrzentrum: stark in der Stadt selbst, schwächer in eigenen Städten im Umkreis
    ab += this.gebaeudeSumme(s, 'spionabwehr');
    for (const st of this.staedteVon(s.volk)) if (st.id !== s.id && st.gebaeude?.cyberabwehrzentrum && abstand(st.feld, s.feld) <= SP.abwehr.gegenspionNahRadius) { nah = Math.max(nah, 10); break; }
    return ab + nah;
  },
  /** Erfolgschance in Prozent (10 bis 95). */
  missionChance(e, s, m) {
    const c = m.basis + SP.raenge[this.spionRang(e)].bonus - this.spionAbwehr(s);
    return Math.max(10, Math.min(95, Math.round(c)));
  },

  /** Ein Zeitpunkt eines Spions ist fällig (Ankunft, Missionsende, Heimkehr). */
  spionSchritt(id) {
    const e = this.z.einheiten[id];
    if (!e?.spion?.um) return;
    const sp = e.spion, s = this.z.staedte[sp.stadt];
    const d = EINHEIT[e.typ];
    if (sp.phase === 'heim') { this.spionAuftauchen(e); return; }
    if (!s || this.spionZielHindernis(e.volk, s)) { this.meldung(e.volk, `${d.name}: Die Zielstadt gibt es so nicht mehr, der Spion kehrt heim.`); this.spionHeimschicken(e); return; }
    if (sp.phase === 'reise') {
      e.feld = s.feld;
      e.spion = { phase: 'vor_ort', stadt: s.id, um: null };
      this.markiere('e' + e.id);
      const eigen = s.volk === e.volk;
      this.meldung(e.volk, eigen ? `Dein Spion ist in ${s.name} und betreibt dort Gegenspionage.` : `Dein Spion ist in ${s.name} (${this.z.voelker[s.volk].name}) angekommen: Horchposten eingerichtet. Wähle eine Mission.`, { art: 'spionage', feld: s.feld });
      this.erkunde(e.volk, s.feld, SP.sichtRadius);
      return;
    }
    if (sp.phase === 'mission') this.missionAusgang(e, s, SPION_MISSION[sp.mission]);
  },

  /** Ausgang einer Mission würfeln und anwenden. */
  missionAusgang(e, s, m) {
    const v = this.z.voelker[e.volk], o = this.z.voelker[s.volk];
    const h = m ? this.missionHindernis(v, e, s, m) : 'Unbekannte Mission.';
    if (h && !/untertauchen/.test(h)) {
      e.spion = { phase: 'vor_ort', stadt: s.id, um: null };
      this.markiere('e' + e.id);
      this.meldung(v.id, `Spion in ${s.name}: Die Mission "${m?.name || '?'}" wurde abgebrochen. ${h}`, { art: 'spionage', feld: s.feld });
      return;
    }
    const chance = this.missionChance(e, s, m) / 100;
    const wurf = this.zufall();
    const rang = this.spionRangName(e);
    if (wurf < chance) {
      const was = this.missionWirkung(e, s, m);
      const entdeckt = this.zufall() < (1 - chance) * SP.entdecktBeiErfolg;
      e.spion = { phase: 'vor_ort', stadt: s.id, um: null, pause_bis: this.t + SP.pause };
      let auf = '';
      if (!entdeckt && this.spionRang(e) < SP.raenge.length - 1 && this.zufall() < SP.rangAufstiegChance) { e.spion_rang = this.spionRang(e) + 1; auf = ` Dein Spion ist jetzt ${this.spionRangName(e)}.`; }
      this.markiere('e' + e.id);
      this.meldung(v.id, `Mission "${m.name}" in ${s.name} gelungen: ${was}${entdeckt ? ` Der Spion wurde aber erkannt, ${o.name} weiß, dass du es warst.` : ''}${auf}`, { art: 'spionage', feld: s.feld, wichtig: true });
      if (entdeckt) {
        this.beziehungEreignis(o.id, v.id, 'spion_ertappt');
        this.meldung(o.id, `Spionage in ${s.name}: ${v.name} war am Werk (${m.name}). ${was.replace(/^Du /, 'Der Spion ')}`, { art: 'spionage', feld: s.feld, wichtig: true });
      } else this.meldung(o.id, `In ${s.name} ist etwas vorgefallen (${m.name}). Wer dahintersteckt, ist unbekannt.`, { art: 'spionage', feld: s.feld });
      return;
    }
    // gescheitert: Flucht oder gefangen
    const gegen = this.spioneVon(o.id).find((u) => u.spion?.phase === 'vor_ort' && u.spion.stadt === s.id);
    if (this.zufall() < SP.fluchtAnteil) {
      this.meldung(v.id, `Mission "${m.name}" in ${s.name} gescheitert. Dein Spion (${rang}) konnte fliehen und kehrt heim.`, { art: 'spionage', feld: s.feld, wichtig: true });
      this.meldung(o.id, `In ${s.name} wurde ein fremder Spion entdeckt, er konnte aber fliehen.`, { art: 'spionage', feld: s.feld });
      this.spionHeimschicken(e);
      return;
    }
    this.beziehungEreignis(o.id, v.id, 'spion_ertappt');
    if (gegen && this.spionRang(gegen) < SP.raenge.length - 1) { gegen.spion_rang = this.spionRang(gegen) + 1; this.markiere('e' + gegen.id); }
    this.meldung(v.id, `Mission "${m.name}" in ${s.name} gescheitert: Dein Spion (${rang}) wurde gefangen. ${o.name} weiß, dass du es warst.`, { art: 'spionage', feld: s.feld, wichtig: true });
    this.meldung(o.id, `In ${s.name} wurde ein Spion von ${v.name} gefangen (Mission: ${m.name}).${gegen ? ' Deine Gegenspionage hat ganze Arbeit geleistet.' : ''}`, { art: 'spionage', feld: s.feld, wichtig: true });
    this.einheitEntfernen(e.id);
  },

  /** Wirkung einer gelungenen Mission; liefert eine Beschreibung für die Meldung. */
  missionWirkung(e, s, m) {
    const v = this.z.voelker[e.volk], o = this.z.voelker[s.volk];
    if (m.id === 'gold_abzweigen') {
      this.aendern(v.id); this.aendern(o.id);
      const gold = Math.max(0, Math.min(Math.floor(o.gold || 0), SW.goldMax, Math.round((o.gold || 0) * SW.goldAnteil + s.bev * SW.goldJeEinwohner)));
      o.gold -= gold; v.gold += gold;
      this.markiere('v' + v.id); this.markiere('v' + o.id);
      return `Du hast ${gold} Gold abgezweigt.`;
    }
    if (m.id === 'forschung_stehlen') {
      const f = this.spionBeute(v, o);
      v.eurekas ||= {};
      this.eurekaAusloesen(v, 'f', f.id, { text: `Gestohlene Pläne aus ${s.name}` });
      return `Du hast die Pläne für "${FORSCHUNG[f.id].name}" (Heureka: 40 % billiger).`;
    }
    if (m.id === 'sabotage') {
      this.distriktPluendern(s.distrikte.industriezone.feld, null, `${s.name}: Saboteure haben die Industriezone lahmgelegt.`);
      return `Die Industriezone von ${s.name} steht still.`;
    }
    if (m.id === 'unruhe') {
      this.aendern(o.id);
      s.unruhe_bis = this.t + SW.unruheDauer;
      this.ablaufPlanen(o.id, s.unruhe_bis);
      delete this._raten[o.id];
      this.markiere('s' + s.id);
      return `In ${s.name} herrscht Unruhe (-${SW.unruheMalus} Zufriedenheit, 12 Stunden).`;
    }
    if (m.id === 'netz_sabotieren') {
      this.aendern(o.id);
      s.netz_sabotiert_bis = this.t + SW.netzDauer;
      this.ablaufPlanen(o.id, s.netz_sabotiert_bis);
      delete this._raten[o.id];
      this.markiere('s' + s.id);
      return `Die Rechner von ${s.name} sind lahmgelegt (halbe Wissenschaft, 12 Stunden).`;
    }
    return '';
  },

  /** Schickt einen Spion verdeckt zur nächsten eigenen Stadt; dort taucht er wieder auf. */
  spionHeimschicken(e) {
    const von = this.einheitOrt(e);
    const st = this.staedteVon(e.volk).filter((s) => ebeneVon(s.feld) === 0).sort((a, b) => abstand(a.feld, von) - abstand(b.feld, von) || a.id - b.id)[0];
    if (!st) { this.einheitEntfernen(e.id); return; }
    e.in = VERDECKT;
    e.spion = { phase: 'heim', stadt: st.id, um: this.t + this.spionReiseDauer(von, st.feld) };
    this.positionenNeu();
    this.markiere('e' + e.id);
  },
  /** Heimkehr: Der Spion steht wieder auf der Karte (in oder neben der Stadt). */
  spionAuftauchen(e) {
    const s = this.z.staedte[e.spion.stadt];
    const ziel = s && s.volk === e.volk ? s.feld : this.staedteVon(e.volk)[0]?.feld;
    if (ziel == null) { this.einheitEntfernen(e.id); return; }
    const f = this.freiesFeld(e.volk, EINHEIT[e.typ], ziel, 3);
    e.in = null; e.spion = null; delete e.spion;
    e.feld = f >= 0 ? f : ziel;
    this.positionenNeu();
    this.markiere('e' + e.id);
    this.erkunde(e.volk, e.feld, this.sichtweite(e));
    this.meldung(e.volk, `Dein Spion ist zurück in ${s?.name || 'der Heimat'}.`, { art: 'spionage', feld: e.feld });
  },

  /** Spion in einer fremden Stadt dieses Volkes (für Einblick in die Stadt). */
  spionIn(vid, sid) { return this.spioneVon(vid).some((e) => e.spion && (e.spion.phase === 'vor_ort' || e.spion.phase === 'mission') && e.spion.stadt === sid); },

  /** Sicht über Spione in fremden Städten (Horchposten). */
  spionSicht(vid, sicht) {
    for (const e of this.spioneVon(vid)) {
      if (!e.spion || (e.spion.phase !== 'vor_ort' && e.spion.phase !== 'mission')) continue;
      const s = this.z.staedte[e.spion.stadt]; if (!s || s.volk === vid) continue;
      for (const i of umkreis(s.feld, SP.sichtRadius)) sicht.add(i);
    }
  },

  /** Stündlich: Spione in Städten, die es nicht mehr gibt oder die unerreichbar wurden, kehren heim. */
  spionageTakt() {
    for (const e of this.alleEinheiten()) {
      if (!e.spion || e.spion.phase !== 'vor_ort') continue;
      const s = this.z.staedte[e.spion.stadt];
      if (!s || this.spionZielHindernis(e.volk, s)) { this.meldung(e.volk, 'Ein Spion musste seine Stadt verlassen und kehrt heim.'); this.spionHeimschicken(e); }
    }
  },

  /** Für die Ansicht: Missionen mit Chance und Hindernis für einen eigenen Spion vor Ort. */
  spionMissionen(e) {
    if (!e.spion || (e.spion.phase !== 'vor_ort' && e.spion.phase !== 'mission')) return null;
    const s = this.z.staedte[e.spion.stadt]; if (!s) return null;
    const v = this.z.voelker[e.volk];
    if (s.volk === e.volk) return [];
    return SPION_MISSIONEN.filter((m) => !m.passiv).map((m) => ({ id: m.id, chance: this.missionChance(e, s, m), dauer: m.dauer, grund: this.missionHindernis(v, e, s, m) }));
  },

  // ---------- KI ----------
  /** KI: Spione ausbilden lassen (über kiStadt), in Städte schicken und Missionen starten. */
  kiSpionage(v) {
    const spione = this.spioneVon(v.id);
    if (!spione.length) return;
    const feinde = this.alleVoelker().filter((o) => o.id !== v.id && GROSS.has(o.art) && this.kennt(v.id, o.id) && !this.verbuendet(v.id, o.id) && !(o.art === 'spieler' && o.schutz_bis > this.t));
    feinde.sort((a, b) => (this.imKrieg(v.id, b.id) - this.imKrieg(v.id, a.id)) || this.beziehung(v.id, a.id) - this.beziehung(v.id, b.id) || a.id - b.id);
    const haupt = this.staedteVon(v.id).find((s) => s.hauptstadt) || this.staedteVon(v.id)[0];
    spione.forEach((e, n) => {
      if (e.spion && e.spion.phase !== 'vor_ort') return;
      try {
        // Der erste Spion bewacht die Hauptstadt, wenn jemand feindlich ist; sonst spionieren alle
        const ziel = feinde[0];
        const wache = n === 0 && haupt && (!ziel || this.beziehung(v.id, ziel.id) < -30) && spione.length > 1;
        if (!e.spion) {
          if (wache || !ziel) { if (haupt) this.befehl_spion_reise(v, { einheit: e.id, stadt: haupt.id }); return; }
          const st = this.staedteVon(ziel.id).filter((s) => !this.spionZielHindernis(v.id, s)).sort((a, b) => (this.hatDistrikt(b, 'campus') - this.hatDistrikt(a, 'campus')) || b.bev - a.bev || a.id - b.id)[0];
          if (st) this.befehl_spion_reise(v, { einheit: e.id, stadt: st.id });
          else if (haupt) this.befehl_spion_reise(v, { einheit: e.id, stadt: haupt.id });
          return;
        }
        const s = this.z.staedte[e.spion.stadt];
        // Die KI spioniert maßvoll: nur bei kühler Beziehung oder im Krieg, mit Ruhepausen zwischen den Missionen
        if (!s || s.volk === v.id || (e.ki_ruhe_bis || 0) > this.t) return;
        if (!this.imKrieg(v.id, s.volk) && this.beziehung(v.id, s.volk) >= 10) return;
        if (this.zufall() > 0.3) return;
        const moegl = SPION_MISSIONEN.filter((m) => !m.passiv && !this.missionHindernis(v, e, s, m) && this.missionChance(e, s, m) >= 45);
        if (!moegl.length) return;
        const m = moegl.find((x) => x.id === 'forschung_stehlen') || moegl[Math.floor(this.zufall() * moegl.length)];
        this.befehl_spion_mission(v, { einheit: e.id, mission: m.id });
        e.ki_ruhe_bis = this.t + 6 * 3600e3;
      } catch (err) { if (!(err instanceof SpielFehler)) throw err; }
    });
  },
  /** KI: Soll eine Stadt einen Spion ausbilden? */
  kiWillSpion(v) {
    return this.spionKapazitaet(v) > this.spionAnzahl(v) && this.t - (v.ki?.letzter_spion || 0) > 8 * 3600e3 && this.alleVoelker().some((o) => o.id !== v.id && GROSS.has(o.art) && this.kennt(v.id, o.id));
  },
};
