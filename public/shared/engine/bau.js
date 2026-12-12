// Bauen: Stadtgebäude, Einheiten und Wunder in Städten (Bauplätze + Warteschlange) und Feldverbesserungen durch Arbeiter.
import { karte } from '../karte.js';
import { abstand, nachbar, nachbarn, umkreis, ebeneVon } from '../hex.js';
import { GELAENDE } from '../daten/gelaende.js';
import { ROHSTOFFE } from '../daten/rohstoffe.js';
import { GEB, WUNDER_NACH_ID, EINHEIT, VERBESSERUNG, FREIGESCHALTET_DURCH, CIVIC_FREIGESCHALTET_DURCH, FORSCHUNG, RELIGIOES } from '../daten/index.js';
import { DISTRIKT } from '../daten/distrikte.js';
import { bauDauer, produktionTempo, ABBRUCH_ERSTATTUNG, REPARATUR_ANTEIL, STD, MIN } from '../regeln.js';
import { FUNKTIONEN } from '../regeln.js';
import { pruefe } from './spiel.js';
import { sucheWeg } from '../pfad.js';

export const bau = {
  /** Ist etwas für das Volk per Forschung freigeschaltet? */
  freigeschaltet(v, art, id) {
    if (art === 'gebaeude' && id === 'palast') return true;
    if (!FUNKTIONEN.religion && (RELIGIOES.has(art + ':' + id) || (art === 'einheit' && EINHEIT[id]?.faehigkeiten?.includes('missionieren')))) return false; // Religion vorerst aus dem Spiel
    const f = FREIGESCHALTET_DURCH[art + ':' + id];
    if (f) return !!v.forschung.erforscht[f];
    if (!FUNKTIONEN.civics) return true;
    const c = CIVIC_FREIGESCHALTET_DURCH[art + ':' + id];   // Optionen aus dem Kulturbaum (Korps, Armeen)
    return !c || !!v.civics?.erforscht?.[c];
  },
  hatOption(v, id) { return this.freigeschaltet(v, 'option', id); },

  bauplaetze(s) {
    const v = this.z.voelker[s.volk];
    let n = 1;
    if (this.hatOption(v, 'bauplatz_2')) n++;
    if (this.hatOption(v, 'bauplatz_3')) n++;
    n += this.gebaeudeSumme(s, 'bauplaetze');
    n += this.raten(s.volk).boni.bauplaetze || 0;
    const extra = s.bev >= 15 && this.hatWunder(s.volk, 'empire_state_building') ? 1 : 0; // Empire State Building
    return Math.max(1, Math.min(3, n) + extra);
  },

  istKuestenstadt(s) { return nachbarn(s.feld).some((n) => GELAENDE[karte().gelaende[n]].wasser); },
  istFlussstadt(s) { const k = karte(); return !!k.fluss[s.feld] || nachbarn(s.feld).some((n) => k.fluss[n] || GELAENDE[k.gelaende[n]].suesswasser); },

  bauDaten(art, id) {
    if (typeof id !== 'string') return null;
    const t = art === 'gebaeude' ? GEB : art === 'wunder' ? WUNDER_NACH_ID : art === 'einheit' ? EINHEIT : art === 'distrikt' ? DISTRIKT : null;
    return t && Object.hasOwn(t, id) && id !== 'raubtier' ? t[id] : null;
  },

  /** Grund, warum etwas nicht gebaut werden kann (oder null). Prüft keine Kosten. */
  bauHindernis(s, art, id) {
    const v = this.z.voelker[s.volk];
    const d = this.bauDaten(art, id);
    if (!d) return 'Unbekannter Bauauftrag.';
    if (!this.freigeschaltet(v, art, id)) return `Dafür fehlt die Forschung "${this.forschungsName(FREIGESCHALTET_DURCH[art + ':' + id])}".`;
    const laufend = [...(s.bau || []), ...(s.schlange || [])];
    if (art === 'distrikt') {
      if (this.hatDistrikt(s, id)) return 'Diesen Distrikt hat die Stadt schon.';
      if (laufend.some((b) => b.art === 'distrikt' && b.id === id)) return 'Dieser Distrikt ist schon im Bau oder in der Warteschlange.';
      if ((d.ebene || 0) !== ebeneVon(s.feld)) return d.ebene ? 'Dieser Distrikt gehört in eine Kolonie im All.' : 'Dieser Distrikt gehört auf die Erde.';
      const geplant = laufend.filter((b) => b.art === 'distrikt').length;
      if (this.distriktZahl(s) + geplant >= this.distriktMax(s)) return `Mehr Distrikte erst mit mehr Einwohnern (jetzt ${this.distriktMax(s)}; je 4 Einwohner einer mehr).`;
      if (!this.distriktPlaetze(s, id).length) return d.wasser ? 'Ein Hafen braucht ein freies Küstenfeld im Stadtgebiet.' : 'Im Stadtgebiet ist kein freies Feld für diesen Distrikt.';
      return null;
    }
    if (art === 'gebaeude') {
      if (id === 'palast') return 'Den Palast hat nur die Hauptstadt.';
      const did = this.gebaeudeDistrikt(id);
      if (did && !this.hatDistrikt(s, did)) return `Zuerst wird der Distrikt "${DISTRIKT[did].name}" gebraucht.`;
      if (s.gebaeude[id]) return 'Dieses Gebäude steht hier schon.';
      if (laufend.some((b) => b.art === art && b.id === id)) return 'Dieses Gebäude ist schon im Bau oder in der Warteschlange.';
      if (d.ersetzt && !s.gebaeude[d.ersetzt] && !laufend.some((b) => b.id === d.ersetzt)) return `Zuerst wird "${GEB[d.ersetzt]?.name}" gebraucht.`;
      for (const n of d.benoetigt || []) if (!s.gebaeude[n] && !laufend.some((b) => b.id === n)) return `Zuerst wird "${GEB[n]?.name || n}" gebraucht.`;
      // ein Gebäude, das schon durch eine höhere Stufe ersetzt wurde
      for (const gid of Object.keys(s.gebaeude)) if (this.ersetztKette(gid).includes(id)) return 'Hier steht schon eine bessere Stufe.';
    }
    if (art === 'wunder') {
      if (this.z.wunder[id]?.fertig) return `Dieses Wunder hat bereits ${this.volk(this.z.wunder[id].volk)?.name || 'jemand'} gebaut.`;
      for (const st of this.staedteVon(v.id)) if ([...(st.bau || []), ...(st.schlange || [])].some((b) => b.art === 'wunder' && b.id === id)) return `Dieses Wunder wird schon in ${st.name} gebaut.`;
      // Pro Volk und Zeitalter nur ein Weltwunder (fertig oder im Bau)
      const za = d.zeitalter || 0;
      const eigenes = this.wunderDesZeitalters(v.id, za);
      if (eigenes) return `Du hast schon ein Weltwunder dieses Zeitalters: ${WUNDER_NACH_ID[eigenes]?.name}. Pro Zeitalter ist nur eins möglich.`;
      for (const st of this.staedteVon(v.id)) for (const b of [...(st.bau || []), ...(st.schlange || [])]) if (b.art === 'wunder' && b.id !== id && (WUNDER_NACH_ID[b.id]?.zeitalter || 0) === za) return `In ${st.name} entsteht schon ein Weltwunder dieses Zeitalters (${WUNDER_NACH_ID[b.id]?.name}). Pro Zeitalter ist nur eins möglich.`;
      for (const n of d.benoetigt || []) if (!this.hatGebaeude(s, n)) return `Zuerst wird "${GEB[n]?.name || n}" gebraucht.`;
      if (!this.wunderPlaetze(s, id).length) return `Im Gebiet der Stadt gibt es kein passendes Feld: ${d.name} steht ${d.platz?.text || 'auf einem Landfeld'}.`;
    }
    if (d.braucht_kueste && !this.istKuestenstadt(s)) return 'Das geht nur in einer Stadt an der Küste.';
    if (art === 'einheit' && d.faehigkeiten?.includes('spionage')) { const h = this.spionBauHindernis(v); if (h) return h; }
    if (d.braucht_fluss && !this.istFlussstadt(s)) return 'Das geht nur in einer Stadt an einem Fluss oder See.';
    if (art === 'einheit') {
      const bereich = this.bereich(d);
      if (bereich === 'see' && !this.istKuestenstadt(s)) return 'Schiffe können nur in Küstenstädten gebaut werden.';
      if (bereich === 'luft' && !(this.gebaeudeSumme(s, 'luft_plaetze') > 0)) return 'Flugzeuge und Raketen brauchen ein Flugfeld oder einen Flughafen in der Stadt.';
      if (bereich === 'luft' && !this.luftPlatzFrei(s)) return 'Hier ist kein Platz für weitere Flugzeuge (Flughafen bauen).';
      if (d.faehigkeiten?.includes('missionieren')) { if (!this.hatDistrikt(s, 'heiligtum')) return 'Religiöse Einheiten brauchen ein Heiligtum in der Stadt.'; if (!this.mehrheit(s) && !this.eigeneReligion(v.id)) return 'Die Stadt braucht eine Religion (gegründet oder als Mehrheit).'; }
      if (d.faehigkeiten?.includes('gruenden') && s.bev < 2) return 'Siedler brauchen eine Stadt mit mindestens 2 Einwohnern (1 Einwohner zieht mit).';
    }
    return null;
  },

  /** Hat die Stadt das Gebäude oder eine spätere Ausbaustufe davon (z. B. Sternenhafen statt Raumhafen)? */
  hatGebaeude(s, gid) {
    if (s.gebaeude?.[gid]) return true;
    for (const g of Object.keys(s.gebaeude || {})) if (this.ersetztKette(g).includes(gid)) return true;
    return false;
  },

  /** Für den Abschluss: Ist das geplante Distrikt-Feld noch frei (die eigene Baustelle zählt nicht)? */
  distriktPlatzHindernisFertig(s, b) {
    const f = this.z.felder[b.feld];
    if (!f || f.s !== s.id) return 'Feld gehört nicht mehr zur Stadt.';
    if (f.d || f.wu || f.wb) return 'Feld belegt.';
    return null;
  },

  ersetztKette(gid) { const l = []; let d = GEB[gid]; while (d && d.ersetzt) { l.push(d.ersetzt); d = GEB[d.ersetzt]; } return l; },

  bauKosten(s, art, id) {
    const d = this.bauDaten(art, id);
    if (art === 'distrikt') { const uni = this.unikatFuer(s.volk, id); if (uni) return Object.fromEntries(Object.entries(d.kosten).map(([k, x]) => [k, k === 'zeit' ? x : Math.round(x * uni.kosten_faktor)])); }
    return { ...d.kosten };
  },

  bauDauerMs(s, art, id) {
    const d = this.bauDaten(art, id);
    const r = this.raten(s.volk);
    const sr = r.staedte[s.id] || { p: 0 };
    let prozent = r.boni.bauzeit_prozent || 0;
    if (art === 'einheit') prozent += this.gebaeudeSumme(s, 'einheit_bauzeit_prozent') + (r.boni.einheit_bauzeit_prozent || 0);
    if (art === 'einheit' && ['rakete', 'atom'].includes(d.klasse)) prozent += this.gebaeudeSumme(s, 'rakete_bauzeit_prozent');
    if (art === 'einheit' && ['see_zivil', 'see_nah', 'see_fern', 'u_boot', 'traeger', 'transport'].includes(d.klasse)) prozent += this.gebaeudeSumme(s, 'see_bauzeit_prozent');
    if (art === 'gebaeude') prozent += r.boni.gebaeude_bauzeit_prozent || 0;
    if (art === 'distrikt') prozent += r.boni.distrikt_bauzeit_prozent || 0;
    if (art === 'wunder') prozent += r.boni.wunder_bauzeit_prozent || 0;
    const v = this.z.voelker[s.volk];
    if (v.art === 'ki') prozent += 30;
    const za = art === 'distrikt' ? (FORSCHUNG[FREIGESCHALTET_DURCH['distrikt:' + id]]?.zeitalter || 0) : (d.zeitalter || 0);
    return bauDauer(d.kosten.zeit / produktionTempo(za), sr.p, prozent);
  },

  /** Befehl: Bauauftrag in die Warteschlange (startet sofort, wenn ein Bauplatz frei ist). */
  befehl_bauen(v, b) {
    const s = this.z.staedte[b.stadt];
    pruefe(s && s.volk === v.id, 'Das ist nicht deine Stadt.');
    pruefe(['gebaeude', 'einheit', 'wunder', 'distrikt'].includes(b.typ), 'Unbekannte Bauart.');
    const h = this.bauHindernis(s, b.typ, b.id);
    pruefe(!h, h);
    pruefe((s.schlange || []).length < 8, 'Die Warteschlange ist voll (höchstens 8 Aufträge).');
    s.schlange = s.schlange || [];
    const eintrag = { art: b.typ, id: b.id };
    if (b.typ === 'wunder' && b.geheim) eintrag.geheim = true;
    if (b.typ === 'distrikt') {
      const feld = b.feld != null ? b.feld | 0 : this.distriktPlatzAutomatisch(s, b.id);
      const h3 = feld == null ? 'Kein freies Feld für diesen Distrikt.' : this.distriktPlatzHindernis(s, b.id, feld);
      pruefe(!h3, h3);
      eintrag.feld = feld;
    }
    if (b.typ === 'wunder') {
      // Weltwunder stehen auf einem Feld im Stadtgebiet: der Spieler wählt es (KI und alte Clients bekommen das beste Feld)
      const feld = b.feld != null ? b.feld | 0 : this.wunderPlatzAutomatisch(s, b.id);
      const h2 = feld == null ? 'Kein passendes Feld für dieses Wunder.' : this.wunderPlatzHindernis(s, b.id, feld);
      pruefe(!h2, h2);
      eintrag.feld = feld;
    }
    // sofort startbar? Dann Kosten jetzt prüfen und eine klare Meldung geben
    if ((s.bau || []).length < this.bauplaetze(s) && !s.schlange.length) {
      const kosten = this.bauKosten(s, b.typ, b.id);
      const k = this.kannBezahlen(v, kosten);
      if (!k.ok && !b.vormerken) pruefe(false, this.fehltText(kosten, k.fehlt) + ' Du kannst den Auftrag auch vormerken: Er startet automatisch, sobald alles da ist.');
    }
    s.schlange.push(eintrag);
    this.markiere('s' + s.id);
    this.bauSchlangeWeiter(s.id);
    return { stadt: s.id };
  },

  /** Startet Aufträge aus der Warteschlange, solange Bauplätze frei sind und die Kosten bezahlbar. */
  bauSchlangeWeiter(sid) {
    const s = this.z.staedte[sid]; if (!s) return;
    const v = this.z.voelker[s.volk];
    this.abrechnen(v.id);
    s.bau = s.bau || []; s.schlange = s.schlange || [];
    s.warte_um = null;
    while (s.bau.length < this.bauplaetze(s) && s.schlange.length) {
      const n = s.schlange[0];
      const h = this.bauHindernisStart(s, n);
      if (h) { s.schlange.shift(); this.meldung(v.id, `${s.name}: "${this.bauDaten(n.art, n.id)?.name || n.id}" wurde aus der Warteschlange genommen: ${h}`, { art: 'warnung', feld: s.feld }); continue; }
      const kosten = this.bauKosten(s, n.art, n.id);
      if (!this.kannBezahlen(v, kosten).ok) {
        s.warte_um = this.materialZeit(v, kosten);
        if (!s.warte_um) s.warte_um = this.t + 30 * MIN; // regelmäßig erneut prüfen
        break;
      }
      const bezahlt = this.bezahle(v, kosten);
      const dauer = this.bauDauerMs(s, n.art, n.id);
      s.schlange.shift();
      const neuB = { art: n.art, id: n.id, start: this.t, fertig_um: this.t + dauer, bezahlt, geheim: n.geheim || undefined };
      if (n.art === 'wunder') { neuB.feld = n.feld ?? this.wunderPlatzAutomatisch(s, n.id); this.wunderBaustelle(s, neuB); }
      if (n.art === 'distrikt') { neuB.feld = n.feld ?? this.distriktPlatzAutomatisch(s, n.id); if (neuB.feld != null) this.setzeFeld(neuB.feld, { db: n.id }); }
      s.bau.push(neuB);
      if (n.art === 'wunder' && !n.geheim) for (const a of this.alleVoelker()) if (a.id !== v.id && a.art === 'spieler') this.meldung(a.id, `${v.name} hat mit dem Bau des Wunders "${WUNDER_NACH_ID[n.id].name}" begonnen.`, { art: 'wunder' });
    }
    this.markiere('s' + sid);
  },

  /** Wie bauHindernis, aber für einen Eintrag, der gerade aus der Schlange startet (er selbst zählt nicht als "schon in Bau"). */
  bauHindernisStart(s, n) {
    const schl = s.schlange; s.schlange = schl.slice(1);
    try {
      const h = this.bauHindernis(s, n.art, n.id);
      if (h || n.art !== 'wunder' || n.feld == null) return h;
      const hf = this.wunderPlatzHindernis(s, n.id, n.feld);
      if (hf) { const neu = this.wunderPlatzAutomatisch(s, n.id); if (neu == null) return hf; n.feld = neu; }
      return null;
    } finally { s.schlange = schl; }
  },

  bauFertig(sid) {
    const s = this.z.staedte[sid]; if (!s) return;
    const fertig = s.bau.filter((b) => b.fertig_um <= this.t).sort((a, b) => a.fertig_um - b.fertig_um);
    if (!fertig.length) return;
    const v = this.z.voelker[s.volk];
    this.aendern(s.volk);
    for (const b of fertig) {
      s.bau = s.bau.filter((x) => x !== b);
      const d = this.bauDaten(b.art, b.id);
      if (b.art === 'gebaeude') {
        if (d.ersetzt) delete s.gebaeude[d.ersetzt];
        s.gebaeude[b.id] = 1;
        if (d.wirkung?.stadt_hp) s.hp = (s.hp ?? this.stadtMaxHp(s)) + d.wirkung.stadt_hp;
        this.meldung(v.id, `${s.name}: ${d.name} ist fertig.`, { art: 'bau', feld: s.feld });
        if (d.wirkung?.sicht) this.erkunde(v.id, s.feld, 2 + d.wirkung.sicht);
        if (d.wirkung?.naturwunder_aufdecken) for (const nw of this.z.global.naturwunder || []) if (nw.felder?.length) this.erkunde(v.id, nw.felder[0], 2);
      } else if (b.art === 'wunder') {
        if (this.z.wunder[b.id]?.fertig) { this.wunderBaustelleWeg(b); this.erstatte(v, b.bezahlt, 1); continue; }
        if (this.wunderDesZeitalters(v.id, d.zeitalter || 0)) { this.wunderBaustelleWeg(b); this.erstatte(v, b.bezahlt, 1); this.meldung(v.id, `${s.name}: ${d.name} wurde abgebrochen – du hast schon ein Weltwunder dieses Zeitalters. Das Material wurde erstattet.`, { art: 'warnung', feld: s.feld }); continue; }
        this.z.wunder[b.id] = { volk: v.id, stadt: s.id, fertig: true, t: this.t };
        this.markiere('w' + b.id);
        this.wunderAufFeld(b.id, b.feld ?? this.wunderPlatzAutomatisch(s, b.id));
        if (b.id === 'internationale_raumstation') for (const st of this.staedteVon(v.id)) this.erkunde(v.id, st.feld, 5); // Satelliten
        // Tempo-Wunder wirken sofort, auch auf Einheiten, die schon unterwegs sind: Wege neu planen
        if (WUNDER_NACH_ID[b.id]?.reich?.tempo_see || WUNDER_NACH_ID[b.id]?.reich?.tempo_land || b.id === 'kontinentalbahn') {
          delete this._raten[v.id];
          for (const e of this.einheitenVon(v.id)) if (e.pfad?.length && !e.in && !e.einsatz) { const ziel = e.pfad[e.pfad.length - 1].f; this.bewegeNach(e, ziel, { still: true }); }
        }
        this.meldung(v.id, `Weltwunder vollendet: ${d.name} in ${s.name}!`, { art: 'wunder', feld: s.feld, wichtig: true, wunder: b.id });
        for (const a of this.alleVoelker()) if (a.id !== v.id) this.meldung(a.id, `${v.name} hat das Weltwunder "${d.name}" vollendet.`, { art: 'wunder' });
        this.wunderRennenVerloren(b.id, v.id);
        for (const a of this.alleVoelker()) delete this._raten[a.id];
      } else if (b.art === 'distrikt') {
        const feld = b.feld != null && !this.distriktPlatzHindernisFertig(s, b) ? b.feld : this.distriktPlatzAutomatisch(s, b.id, false);
        if (feld == null) { this.erstatte(v, b.bezahlt, 1); this.meldung(v.id, `${s.name}: Kein Platz mehr für den Distrikt ${d.name}, die Kosten wurden erstattet.`, { art: 'warnung', feld: s.feld }); continue; }
        if (b.feld != null && b.feld !== feld) this.setzeFeld(b.feld, { db: null });
        this.distriktSetzen(s, b.id, feld);
        this.meldung(v.id, `${s.name}: Der Distrikt ${d.name} ist fertig.`, { art: 'bau', feld });
      } else if (b.art === 'einheit') {
        const e = this.einheitErzeugen(v.id, b.id, s.feld, { stadt: s.id });
        if (e && this.hatWunder(v.id, 'orbitalwerft_gross')) { const need = this.epBenoetigt(e); if (need) e.ep = Math.max(e.ep || 0, need); } // Orbitale Großwerft
        if (e) { this.religionFuerEinheit(e, s); this.zaehle(v.id, 'einheit', d.klasse); }
        if (d.faehigkeiten?.includes('gruenden')) { s.bev = Math.max(1, s.bev - 1); s.nahrung = 0; if (!s.manuell) this.autoBewirtschaften(s); }
        if (e) this.meldung(v.id, `${s.name}: ${d.name} ist bereit.`, { art: 'einheit', feld: e.feld });
        else this.meldung(v.id, `${s.name}: ${d.name} konnte nicht aufgestellt werden (kein freier Platz). Die Kosten wurden erstattet.`, { art: 'warnung', feld: s.feld });
        if (!e) this.erstatte(v, b.bezahlt, 1);
      }
    }
    delete this._raten[s.volk];
    this.markiere('s' + sid);
    this.bauSchlangeWeiter(sid);
  },

  /** Fertiges Weltwunder des Volkes aus diesem Zeitalter (ID) oder null. */
  wunderDesZeitalters(vid, za) {
    for (const [wid, w] of Object.entries(this.z.wunder || {})) if (w.fertig && w.volk === vid && (WUNDER_NACH_ID[wid]?.zeitalter || 0) === za) return wid;
    return null;
  },

  wunderRennenVerloren(wid, gewinner) {
    for (const s of this.alleStaedte()) {
      if (s.volk === gewinner) continue;
      const vorher = (s.bau || []).filter((b) => b.art === 'wunder' && b.id === wid);
      const schl = (s.schlange || []).filter((b) => b.art === 'wunder' && b.id === wid);
      if (!vorher.length && !schl.length) continue;
      const v = this.z.voelker[s.volk];
      for (const b of vorher) { this.erstatte(v, b.bezahlt, 1); this.wunderBaustelleWeg(b); }
      s.bau = s.bau.filter((b) => !(b.art === 'wunder' && b.id === wid));
      s.schlange = (s.schlange || []).filter((b) => !(b.art === 'wunder' && b.id === wid));
      this.meldung(v.id, `Das Rennen um "${WUNDER_NACH_ID[wid].name}" ist verloren. Das eingesetzte Material wurde vollständig erstattet.`, { art: 'wunder', feld: s.feld, wichtig: true });
      this.markiere('s' + s.id);
      this.bauSchlangeWeiter(s.id);
    }
  },

  befehl_bau_abbrechen(v, b) {
    const s = this.z.staedte[b.stadt];
    pruefe(s && s.volk === v.id, 'Das ist nicht deine Stadt.');
    const nr = b.nr | 0;
    if (b.liste === 'schlange') {
      pruefe(s.schlange && s.schlange[nr], 'Diesen Auftrag gibt es nicht.');
      s.schlange.splice(nr, 1);
    } else {
      pruefe(s.bau && s.bau[nr], 'Diesen Auftrag gibt es nicht.');
      const [x] = s.bau.splice(nr, 1);
      if (x.art === 'wunder') this.wunderBaustelleWeg(x);
      if (x.art === 'distrikt' && x.feld != null && this.z.felder[x.feld]?.db === x.id) this.setzeFeld(x.feld, { db: null });
      this.erstatte(v, x.bezahlt, ABBRUCH_ERSTATTUNG);
      this.meldung(v.id, `${s.name}: Auftrag abgebrochen, ${Math.round(ABBRUCH_ERSTATTUNG * 100)} % der Kosten wurden erstattet.`, { feld: s.feld });
    }
    this.markiere('s' + s.id);
    this.bauSchlangeWeiter(s.id);
  },

  /** Verschiebt einen Auftrag in der Warteschlange nach vorn. */
  befehl_bau_hoch(v, b) {
    const s = this.z.staedte[b.stadt];
    pruefe(s && s.volk === v.id, 'Das ist nicht deine Stadt.');
    const nr = b.nr | 0;
    pruefe(s.schlange && nr > 0 && nr < s.schlange.length, 'Das geht nicht.');
    [s.schlange[nr - 1], s.schlange[nr]] = [s.schlange[nr], s.schlange[nr - 1]];
    this.markiere('s' + s.id);
    this.bauSchlangeWeiter(s.id);
  },

  // ---------- Feldverbesserungen ----------
  /** Grund, warum Verbesserung id auf Feld i nicht geht (oder null). */
  verbesserungHindernis(v, i, id, einheit) {
    const vb = VERBESSERUNG[id];
    if (!vb) return 'Unbekannte Verbesserung.';
    if (!this.freigeschaltet(v, 'verbesserung', id)) return `Dafür fehlt die Forschung "${this.forschungsName(FREIGESCHALTET_DURCH['verbesserung:' + id])}".`;
    const bes = this.besitzer(i);
    if (bes !== v.id && !((vb.schicht === 'weg') && bes == null)) return 'Arbeiter dürfen nur innerhalb der eigenen Grenzen bauen (Wege auch auf herrenlosem Land).';
    if (this.stadtAuf(i)) return 'Auf einer Stadt kann man nicht bauen.';
    if (this.naturwunderAuf(i)) return 'Ein Naturwunder bleibt, wie es ist.';
    if (this.z.felder[i]?.wu || this.z.felder[i]?.wb) return 'Hier steht ein Weltwunder.';
    if (this.z.felder[i]?.d || this.z.felder[i]?.db) return 'Hier steht ein Distrikt.';
    const k = karte();
    const g = GELAENDE[k.gelaende[i]];
    if (vb.wasser && !g.wasser) return 'Das geht nur auf Wasser.';
    if (!vb.wasser && g.wasser) return 'Das geht nur an Land.';
    if (g.leer) return 'Im leeren Raum kann man nichts bauen.';
    if (g.raum && !vb.raum) return 'Im All gehen nur Weltraum-Verbesserungen (Minen, Extraktoren, Kuppelfarmen).';
    if (!g.raum && vb.raum) return 'Das geht nur auf Mond, Mars, Eismond oder Asteroiden.';
    if (vb.gelaende && vb.gelaende.length && !vb.gelaende.includes(g.id)) return `Nicht auf ${g.name} möglich.`;
    if (vb.rohstoff_pflicht) {
      const rn = k.rohstoff[i]; const r = rn ? ROHSTOFFE[rn - 1] : null;
      if (!r || !vb.rohstoff_pflicht.includes(r.id) || !this.siehtRohstoff(v, r)) return 'Dafür braucht das Feld einen passenden Rohstoff.';
    }
    if (vb.fluss && !k.fluss[i]) return 'Das geht nur an einem Fluss.';
    if (vb.kueste && !nachbarn(i).some((n) => GELAENDE[k.gelaende[n]].wasser)) return 'Das geht nur an der Küste.';
    const f = this.z.felder[i] || {};
    const schicht = vb.schicht || 'feld';
    const vorhanden = schicht === 'weg' ? f.w : schicht === 'bruecke' ? (f.br ? 'bruecke' : null) : f.v;
    if (vorhanden === id && !(schicht === 'feld' && f.pl > this.t)) return 'Das ist hier schon gebaut.';
    if (vorhanden && VERBESSERUNG[vorhanden]?.kette === vb.kette && VERBESSERUNG[vorhanden].stufe > vb.stufe) return 'Hier steht schon eine bessere Stufe.';
    if (einheit) {
      const d = this.einheitDaten(einheit);
      if (vb.wasser && !d.faehigkeiten?.includes('see_arbeiten')) return 'Wasser-Verbesserungen baut ein Arbeitsboot.';
      if (!vb.wasser && !d.faehigkeiten?.includes('arbeiten')) return 'Nur Arbeiter können das bauen.';
    }
    return null;
  },

  /** Zeitalter, in dem eine Verbesserung freigeschaltet wird (bestimmt ihr Bautempo, nicht das Zeitalter des Volkes). */
  verbesserungZeitalter(id) { return FORSCHUNG[FREIGESCHALTET_DURCH['verbesserung:' + id]]?.zeitalter || 0; },
  /** Ist Verbesserung id auf Feld i gebaut, aber geplündert? Dann setzt ein Arbeiter sie nur instand. */
  istReparatur(i, id) { const f = this.z.felder[i]; return !!(f && f.v === id && f.pl > this.t); },
  /**
   * Bauzeit einer Verbesserung; einheit (optional): bautempo der Einheit (Arbeiter 1, Ingenieur 2, Bauroboter 4, Landformer 6, Nanoformer 8).
   * Das Zeitalter-Tempo richtet sich nach der Verbesserung selbst: Eine Farm dauert im KI-Zeitalter nicht länger als in der Antike
   * (früher galt das Zeitalter des Volkes, dadurch war ein Bauroboter langsamer als ein Ingenieur ein Zeitalter zuvor).
   * Reparaturen geplünderter Verbesserungen dauern ein Viertel.
   */
  verbesserungDauer(v, id, einheit = null, feld = null) {
    const b = this.raten(v.id).boni;
    const tempo = (einheit && this.einheitDaten(einheit)?.bautempo) || 1;
    const rep = feld != null && this.istReparatur(feld, id) ? REPARATUR_ANTEIL : 1;
    return Math.max(15 * 1000, Math.round(VERBESSERUNG[id].bauzeit * 1000 * rep / produktionTempo(this.verbesserungZeitalter(id)) / (1 + Math.max(0, b.arbeiter_tempo || 0) / 100) / tempo * (v.art === 'ki' ? 1.5 : 1)));
  },

  befehl_arbeiten(v, b) {
    const e = this.eigeneEinheit(v, b.einheit);
    this.pruefeNichtEingeschifft(e, 'arbeiten');
    pruefe(!e.pfad?.length, 'Die Einheit ist noch unterwegs.');
    const h = this.verbesserungHindernis(v, e.feld, b.verbesserung, e);
    pruefe(!h, h);
    e.strassenbau = null;
    this.arbeitStarten(e, b.verbesserung);
    if (b.auto) e.modus = 'auto_arbeit';
    else if (e.modus === 'auto_arbeit') e.modus = 'wach';
  },

  arbeitStarten(e, id) {
    const v = this.z.voelker[e.volk];
    e.arbeit = { feld: e.feld, id, start: this.t, fertig_um: this.t + this.verbesserungDauer(v, id, e, e.feld) };
    if (this.istReparatur(e.feld, id)) e.arbeit.rep = true;
    this.markiere('e' + e.id);
  },

  befehl_arbeit_abbrechen(v, b) {
    const e = this.eigeneEinheit(v, b.einheit);
    e.arbeit = null; e.strassenbau = null; if (e.modus === 'auto_arbeit') e.modus = 'wach';
    this.markiere('e' + e.id);
  },

  arbeitFertig(eid) {
    const e = this.z.einheiten[eid]; if (!e || !e.arbeit) return;
    const a = e.arbeit; e.arbeit = null;
    this.markiere('e' + eid);
    const v = this.z.voelker[e.volk];
    if (e.feld !== a.feld) return;
    const h = this.verbesserungHindernis(v, a.feld, a.id, e);
    if (h) { if (!e.strassenbau) this.meldung(v.id, `Bau abgebrochen: ${h}`, { feld: a.feld }); this.autoArbeitWeiter(e); return; }
    const rep = this.istReparatur(a.feld, a.id);
    this.verbesserungSetzen(a.feld, a.id);
    if (!e.strassenbau) this.meldung(v.id, `${VERBESSERUNG[a.id].name} ${rep ? 'instand gesetzt' : 'fertiggestellt'}.`, { art: 'bau', feld: a.feld });
    this.autoArbeitWeiter(e);
  },

  verbesserungSetzen(i, id, opt = {}) {
    const vb = VERBESSERUNG[id];
    const vid = this.besitzer(i);
    if (vid != null) this.aendern(vid);
    const schicht = vb.schicht || 'feld';
    if (schicht === 'weg') { const neu = !this.z.felder[i]?.w; this.setzeFeld(i, { w: id }); if (neu && !opt.ohneVerbindung) this.wegAutoVerbinden(i); }
    else if (schicht === 'bruecke') this.setzeFeld(i, { br: true });
    else this.setzeFeld(i, { v: id, pl: null });
    if (vb.sicht && vid != null) this.erkunde(vid, i, vb.sicht);
    if (vid != null) delete this._raten[vid];
  },

  // ---------- Wegverbindungen (nur sichtbar: welche Nachbarn ein Weg tatsächlich verbindet) ----------
  /** Richtung (0..5) von Feld a zum Nachbarfeld b, sonst -1. */
  richtungZu(a, b) { for (let r = 0; r < 6; r++) if (nachbar(a, r) === b) return r; return -1; },
  /** Verbindet zwei benachbarte Felder (Weg oder Stadt) als Teil derselben Straße. */
  wegVerbinden(a, b) {
    const r = this.richtungZu(a, b); if (r < 0) return;
    const fa = this.z.felder[a], fb = this.z.felder[b];
    if (fa?.w) this.setzeFeld(a, { wk: (fa.wk || 0) | (1 << r) });
    if (fb?.w) this.setzeFeld(b, { wk: (this.z.felder[b].wk || 0) | (1 << ((r + 3) % 6)) });
  },
  /** Ist a (Weg oder Stadt) mit dem Nachbarn b verbunden? (Die Bits stehen nur an Wegfeldern.) */
  wegKante(a, b) {
    const r = this.richtungZu(a, b); if (r < 0) return false;
    return !!(((this.z.felder[a]?.wk || 0) >> r) & 1) || !!(((this.z.felder[b]?.wk || 0) >> ((r + 3) % 6)) & 1);
  },
  wegTrennen(a, b) {
    const r = this.richtungZu(a, b); if (r < 0) return;
    const fa = this.z.felder[a], fb = this.z.felder[b];
    if (fa?.w) this.setzeFeld(a, { wk: (fa.wk || 0) & ~(1 << r) });
    if (fb?.w) this.setzeFeld(b, { wk: (fb.wk || 0) & ~(1 << ((r + 3) % 6)) });
  },
  wegGrad(n) { let k = 0; for (let r = 0; r < 6; r++) { const m = nachbar(n, r); if (m >= 0 && this.wegKante(n, m)) k++; } return k; },
  /**
   * Dreiecke (zwei Nachbarn von i, die selbst Nachbarn sind, alle drei verbunden) lösen sich auf: Die unwichtigste Kante fällt weg
   * (wichtig = setzt auf einer Seite eine gerade Straße fort). So bleiben Kreuzungen sauber und keine Straße reißt ab, denn die beiden anderen Kanten bleiben.
   */
  wegDreieckeLoesen(i) {
    const gerade = (x, y) => { const r = this.richtungZu(x, y); const nx = nachbar(x, (r + 3) % 6), ny = nachbar(y, r); return (nx >= 0 && this.wegKante(x, nx) ? 1 : 0) + (ny >= 0 && this.wegKante(y, ny) ? 1 : 0); };
    for (let wiederhol = 0; wiederhol < 6; wiederhol++) {
      const ns = []; for (let r = 0; r < 6; r++) { const n = nachbar(i, r); if (n >= 0 && this.wegKante(i, n)) ns.push(n); }
      let geaendert = false;
      for (let x = 0; x < ns.length && !geaendert; x++) for (let y = x + 1; y < ns.length && !geaendert; y++) {
        const g = ns[x], h = ns[y];
        if (this.richtungZu(g, h) < 0 || !this.wegKante(g, h)) continue;
        const kanten = [[g, h, gerade(g, h)], [i, g, gerade(i, g)], [i, h, gerade(i, h)]];
        kanten.sort((p, q) => p[2] - q[2] || (this.wegGrad(p[0]) + this.wegGrad(p[1])) - (this.wegGrad(q[0]) + this.wegGrad(q[1])));
        this.wegTrennen(kanten[0][0], kanten[0][1]); geaendert = true;
      }
      if (!geaendert) break;
    }
  },
  /** Ein neues Wegfeld schließt sich benachbarten Wegen und Städten an; entstehende Dreiecke lösen sich auf, kreuzende Straßen verschmelzen so nicht. */
  wegAutoVerbinden(i) {
    for (let r = 0; r < 6; r++) { const n = nachbar(i, r); if (n >= 0 && (this.z.felder[n]?.w || this.stadtAuf(n))) this.wegVerbinden(i, n); }
    this.wegDreieckeLoesen(i);
  },
  /** Einmalig für ältere Spielstände: Wegverbindungen aus der Nachbarschaft ableiten (Dreiecke lösen sich dabei auf). */
  wegeMigrieren() {
    if (this.z.global.wege_v >= 2) return;
    this.z.global.wege_v = 2; this.markiere('g');
    const ids = Object.keys(this.z.felder).map(Number).filter((i) => this.z.felder[i].w).sort((a, b) => a - b);
    for (const i of ids) if (this.z.felder[i].wk != null) this.setzeFeld(i, { wk: null });   // frühere (Version 1) Ableitung verwerfen
    for (const i of ids) for (let r = 0; r < 6; r++) { const n = nachbar(i, r); if (n >= 0 && (this.z.felder[n]?.w || this.stadtAuf(n))) this.wegVerbinden(i, n); }
    for (const i of ids) this.wegDreieckeLoesen(i);
  },

  /**
   * Neuer Wegtyp erforscht: Alle Wege im eigenen Gebiet werden sofort auf den besten freigeschalteten Typ derselben Kette
   * aufgewertet (Pfad -> Straße -> ... -> Magnetbahn). Die Verbindungen bleiben, wie sie sind.
   */
  wegeAufwerten(vid, melden = false) {
    const v = this.z.voelker[vid]; if (!v) return 0;
    const bester = {};
    for (const vb of Object.values(VERBESSERUNG)) if (vb.schicht === 'weg' && this.freigeschaltet(v, 'verbesserung', vb.id) && (!bester[vb.kette] || vb.stufe > bester[vb.kette].stufe)) bester[vb.kette] = vb;
    let n = 0;
    for (const [i, f] of Object.entries(this.z.felder)) {
      if (!f?.w) continue;
      const alt = VERBESSERUNG[f.w]; const neu = alt && bester[alt.kette];
      if (!neu || neu.stufe <= alt.stufe || this.besitzer(+i) !== vid) continue;
      if (neu.gelaende?.length && !neu.gelaende.includes(GELAENDE[karte().gelaende[+i]].id)) continue;
      this.setzeFeld(+i, { w: neu.id }); n++;
    }
    if (n) { delete this._raten[vid]; if (melden) this.meldung(vid, `${n} Wegfelder in deinem Gebiet sind jetzt ${Object.values(bester).map((x) => x.name).join(', ')}.`, { art: 'bau' }); }
    return n;
  },

  /** Landweg zwischen zwei Feldern durch eigenes oder neutrales Gebiet (für Straßen). */
  landWeg(a, b, vid) {
    const k = karte();
    const w = sucheWeg(a, b, (von, nach) => {
      const g = GELAENDE[k.gelaende[nach]];
      if (g.wasser) return Infinity;
      const bes = this.besitzer(nach);
      if (bes != null && bes !== vid) return Infinity;
      const f = this.z.felder[nach];
      return f?.w ? 0.6 : g.bewegung;
    }, { minKosten: 0.6, maxKnoten: 4000 });
    return w ? w.felder.filter((i) => i !== b) : null;
  },

  // ---------- Straße zu einer anderen Stadt ----------
  /** Bester freigeschalteter Wegtyp des Volkes (Pfad, Straße, … Magnetbahn). */
  besterWeg(v) {
    for (const wid of ['magnetbahn', 'autobahn', 'eisenbahn', 'pflasterstrasse', 'strasse', 'pfad']) if (this.freigeschaltet(v, 'verbesserung', wid)) return wid;
    return null;
  },
  /** Der Arbeiter baut eine durchgehende Straße von seinem Feld bis zur Zielstadt, Feld für Feld, ganz von selbst. */
  befehl_strasse_bauen(v, b) {
    const e = this.eigeneEinheit(v, b.einheit);
    const d = this.einheitDaten(e);
    pruefe(d.faehigkeiten?.includes('arbeiten'), 'Nur Arbeiter und Ingenieure bauen Straßen.');
    this.pruefeNichtEingeschifft(e, 'Straßen bauen');
    const ziel = this.z.staedte[b.stadt];
    pruefe(ziel && ziel.volk === v.id, 'Straßen baust du zu deinen eigenen Städten.');
    pruefe(ziel.feld !== e.feld, 'Der Arbeiter steht schon in dieser Stadt.');
    const wid = this.besterWeg(v);
    pruefe(wid, 'Für Wege fehlt noch die Forschung.');
    const weg = this.landWeg(e.feld, ziel.feld, v.id);
    pruefe(weg && weg.length, 'Zu dieser Stadt gibt es keinen Landweg durch eigenes oder herrenloses Gebiet.');
    e.arbeit = null; e.pfad = []; e.nach_arbeit = null;
    if (e.modus === 'auto_arbeit') e.modus = 'wach';
    e.strassenbau = { ziel: ziel.id, id: wid, felder: weg };
    this.markiere('e' + e.id);
    if (!this.strassenbauWeiter(e)) return { fertig: true };
    return { felder: weg.length };
  },
  /** Nächstes Stück der Straße: zum nächsten Feld ohne (gleich guten) Weg gehen und dort bauen. false, wenn fertig. */
  strassenbauWeiter(e) {
    const sb = e.strassenbau; if (!sb) return false;
    const v = this.z.voelker[e.volk];
    const ziel = this.z.staedte[sb.ziel];
    const naechstes = ziel && ziel.volk === e.volk ? sb.felder.find((i) => !this.stadtAuf(i) && !this.verbesserungHindernis(v, i, sb.id, e)) : null;
    if (naechstes == null) {
      e.strassenbau = null; this.markiere('e' + e.id);
      this.meldung(e.volk, ziel ? `Die Straße nach ${ziel.name} ist fertig.` : 'Der Straßenbau wurde beendet.', { art: 'bau', feld: e.feld });
      return false;
    }
    if (naechstes === e.feld) { this.arbeitStarten(e, sb.id); return true; }
    try { this.bewegeNach(e, naechstes, { still: true }); e.nach_arbeit = sb.id; this.markiere('e' + e.id); return true; }
    catch { e.strassenbau = null; this.markiere('e' + e.id); this.meldung(e.volk, 'Straßenbau unterbrochen: Der Arbeiter kommt nicht weiter.', { art: 'warnung', feld: e.feld }); return false; }
  },

  autoArbeitWeiter(e) {
    if (e.strassenbau) { this.strassenbauWeiter(e); return; }
    if (e.modus !== 'auto_arbeit') return;
    const ziel = this.autoArbeitZiel(e);
    if (!ziel) { e.modus = 'wach'; this.meldung(e.volk, 'Ein Arbeiter hat nichts mehr zu tun.', { feld: e.feld }); return; }
    if (ziel.feld === e.feld) this.arbeitStarten(e, ziel.id);
    else { const ok = this.bewegeNach(e, ziel.feld, { still: true }); if (ok) e.nach_arbeit = ziel.id; else { e.modus = 'wach'; } }
  },

  /** Wählt automatisch die sinnvollste nächste Verbesserung für einen Arbeiter. */
  autoArbeitZiel(e) {
    const v = this.z.voelker[e.volk];
    const d = this.einheitDaten(e);
    const see = d.faehigkeiten?.includes('see_arbeiten');
    const k = karte();
    const belegt = new Set(this.alleEinheiten().filter((x) => x.id !== e.id && x.arbeit).map((x) => x.arbeit.feld));
    for (const x of this.alleEinheiten()) if (x.id !== e.id && x.nach_arbeit && x.pfad?.length) belegt.add(x.pfad[x.pfad.length - 1].f);
    let best = null, bestW = -Infinity;
    for (const s of this.staedteVon(v.id)) {
      for (const i of s.gebiet) {
        if (belegt.has(i) || i === s.feld) continue;
        if (this.einheitenAuf(i).some((x) => x.volk !== v.id)) continue;
        const g = GELAENDE[k.gelaende[i]];
        if (see !== !!g.wasser) continue;
        const f = this.z.felder[i] || {};
        const rn = k.rohstoff[i]; const r = rn ? ROHSTOFFE[rn - 1] : null;
        const kand = [];
        if (r && this.siehtRohstoff(v, r)) for (const vb of Object.values(VERBESSERUNG)) if (vb.kette === r.verbesserung || r.verbesserung_alt?.includes(vb.kette)) kand.push(vb.id);
        if (!see) {
          if (s.arbeit.includes(i)) for (const id of ['mechanisierte_farm', 'windrad_farm', 'bewaesserte_farm', 'farm', 'industriemine', 'tiefe_mine', 'mine', 'saegewerk', 'holzfaellerlager', 'handelshaus', 'handelsposten']) kand.push(id);
        } else if (s.arbeit.includes(i)) kand.push('aquakultur');
        if (f.v && f.pl > this.t && VERBESSERUNG[f.v] && !!VERBESSERUNG[f.v].wasser === see) kand.unshift(f.v);
        for (const id of kand) {
          if (this.verbesserungHindernis(v, i, id, e)) continue;
          const vb = VERBESSERUNG[id];
          const reparatur = f.v === id;
          if (!reparatur && vb.kette === 'mine' && !r && (g.id !== 'huegel')) continue;
          if (!reparatur && (vb.kette === 'handelsposten') && f.v) continue;
          const vorher = this.feldWert(i, v, s);
          let w = (r ? 12 : 0) + (vb.stufe || 1) * 2 + (s.arbeit.includes(i) ? 6 : 0) - abstand(e.feld, i) * 0.7 + vorher * 0.1;
          if (f.v && VERBESSERUNG[f.v]?.kette !== vb.kette) w -= 8;
          if (reparatur) w += 15;   // Geplündertes zuerst instand setzen
          if (w > bestW) { bestW = w; best = { feld: i, id }; }
        }
      }
      // Wege zwischen den eigenen Städten (Pfad/Straße)
      if (!see) for (const s2 of this.staedteVon(v.id)) {
        if (s2.id <= s.id || abstand(s.feld, s2.feld) > 12) continue;
        for (const wid of ['magnetbahn', 'autobahn', 'eisenbahn', 'pflasterstrasse', 'strasse', 'pfad']) {
          if (!this.freigeschaltet(v, 'verbesserung', wid)) continue;
          const weg = this.landWeg(s.feld, s2.feld, v.id);
          if (!weg) break;
          for (const i of weg) {
            if (belegt.has(i) || this.stadtAuf(i)) continue;
            if (this.verbesserungHindernis(v, i, wid, e)) continue;
            const w = 9 - abstand(e.feld, i) * 0.7;
            if (w > bestW) { bestW = w; best = { feld: i, id: wid }; }
            break;
          }
          break;
        }
      }
    }
    return best;
  },
};
