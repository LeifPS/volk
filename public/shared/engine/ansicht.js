// Was ein Spieler sehen darf (Nebel des Krieges serverseitig), als kompakte Ansicht und als Delta zur letzten Ansicht.
import { abstand } from '../hex.js';
import { karte } from '../karte.js';
import { EINHEIT, GEB, GEBAEUDE, EINHEITEN, WUNDER, WUNDER_NACH_ID, FORSCHUNG, VERBESSERUNG, ROHSTOFFE, DISTRIKT } from '../daten/index.js';
import { gesamtWertung, wachstumsBedarf, grenzKosten, STD, FUNKTIONEN } from '../regeln.js';
import { pruefe } from './spiel.js';
import { bereichVon, istMilitaer } from './einheiten.js';

const rund = (x) => Math.round(x * 100) / 100;

export const ansicht = {
  /** Vollständige Ansicht für ein Volk. */
  /** Tauschangebote mit Städten: Namen und was bei der Übergabe verloren geht (live nach dem aktuellen Forschungsstand). */
  angebotAnsicht(an) {
    if (an.art !== 'tausch' || !(an.gibt?.staedte?.length || an.will?.staedte?.length)) return an;
    const info = {};
    for (const [teil, empf] of [[an.gibt, an.an], [an.will, an.von]]) for (const id of teil?.staedte || []) {
      const st = this.z.staedte[id];
      if (!st) { info[id] = { name: '?', weg: true }; continue; }
      let verlust = [];
      try { verlust = this.stadtUebergabeText(this.stadtUebergabePlan(st, empf)); } catch { /* egal */ }
      info[id] = { name: st.name, bev: st.bev, feld: st.feld, verlust };
    }
    return { ...an, stadt_info: info };
  },

  ansichtFuer(vid) {
    const v = this.z.voelker[vid];
    const r = this.raten(vid);
    const nebel = this.nebel(vid);
    const sicht = this.sichtbareFelder(vid);
    const erk = (i) => this.istErkundet(nebel, i);
    const a = { t: this.t, du: null, voelker: {}, diplomatie: {}, staedte: {}, einheiten: {}, felder: {}, lager: {}, wunder: {}, angebote: {}, welt: {} };
    a.du = {
      id: v.id, name: v.name, farbe: v.farbe, art: v.art, gold: rund(v.gold), lager: Object.fromEntries(Object.entries(v.lager || {}).map(([k, x]) => [k, rund(x)])), stand_um: v.stand_um,
      raten: { gold: rund(r.gold), glaube: rund(r.glaube || 0), einnahmen: rund(r.einnahmen), unterhaltEinheiten: rund(r.unterhalt.einheiten), unterhaltGebaeude: rund(r.unterhalt.gebaeude), handel: rund(r.handel), wissenschaft: rund(r.wissenschaft), kultur: rund(r.kultur), material: r.material, kapazitaet: r.kapazitaet, luxus: r.luxus, boni: r.boni },
      forschung: { aktiv: v.forschung.aktiv, fortschritt: v.forschung.fortschritt, fertig_um: this.forschungsZeit(v), schlange: v.forschung.schlange, erforscht: v.forschung.erforscht, teil: v.forschung.teil || {}, dauer_ms: v.forschung.aktiv ? Math.round(this.forschungsDauerMs(v, v.forschung.aktiv, r.wissenschaft)) : null },
      zeitalter: v.zeitalter || 0, tradition: v.tradition || null, glaube: rund(v.glaube || 0), pantheon: v.pantheon || null,
      civics: FUNKTIONEN.civics && v.civics ? { aktiv: v.civics.aktiv, punkte: rund(v.civics.punkte || 0), erforscht: v.civics.erforscht, schlange: v.civics.schlange, teil: v.civics.teil || {}, fertig_um: this.civicZeit(v), rate: rund(this.kulturPunkteRate(v.id)) } : null,
      eurekas: this.eurekaAnsicht(v),
      spione: { kapazitaet: this.spionKapazitaet(v), anzahl: this.spionAnzahl(v) }, formation_max: this.formationMax(v),
      regierung: FUNKTIONEN.civics ? v.regierung || null : null, karten: FUNKTIONEN.civics ? v.karten || null : null, freier_tausch: FUNKTIONEN.civics && !!v.freier_tausch, schutz_bis: v.schutz_bis, gegruendet: v.gegruendet, tutorial: v.tutorial, einstellungen: v.einstellungen || {},
      meldungen: (v.meldungen || []).slice(-80), gelesen_bis: v.gelesen_bis || 0, mangel_seit: v.mangel_seit || null, abkommen_bis: v.abkommen_bis || null,
      routen: this.aktiveRouten(vid).length, routenKapazitaet: this.routenKapazitaet(v), startfeld: v.startfeld, zuletzt_gesehen: v.zuletzt_gesehen_vorher || null,
      luxus_handel: v.luxus_handel || [], luxus_abgabe: v.luxus_abgabe || [], schonfrist_bis: v.schonfrist_bis || 0,
    };
    for (const o of this.alleVoelker()) {
      a.voelker[o.id] = { id: o.id, name: o.name, farbe: o.farbe, art: o.art, zeitalter: o.zeitalter || 0, bekannt: !!(v.bekannt?.[o.id]) || o.id === vid, online: this.istOnline(o.id), angreifbar: this.angreifbar(o.id), schutz_bis: o.schutz_bis || 0 };
      if (o.art === 'stadtstaat') { a.voelker[o.id].einfluss = rund(o.einfluss?.[vid] || 0); a.voelker[o.id].verbuendet = o.verbuendet || null; a.voelker[o.id].vorlage = o.vorlage; }
      if (o.art === 'ki') { a.voelker[o.id].persoenlichkeit = o.ki?.persoenlichkeit; a.voelker[o.id].herrscher = o.ki?.herrscher; a.voelker[o.id].stimmung = Math.round(-(o.ki?.groll?.[vid] || 0) + (o.ki?.freundschaft?.[vid] || 0)); }
      if (o.id !== vid && o.art !== 'barbar' && o.art !== 'tiere') {
        const d = this.z.diplomatie[this.diploSchluessel(vid, o.id)] || {};
        a.diplomatie[o.id] = { krieg: !!d.krieg, seit: d.seit || null, letzter_kampf: d.letzter_kampf || null, offene_grenzen: !!d.offene_grenzen, buendnis: !!d.buendnis, beziehung: Math.round(d.beziehung || 0), handelsabkommen: !!d.handelsabkommen, embargo_von_dir: d.embargo?.[vid] ?? null, embargo_gegen_dich: d.embargo?.[o.id] ?? null, botschaft_bei_ihnen: d.botschaft?.[vid] != null, botschaft_bei_dir: d.botschaft?.[o.id] != null };
      }
    }
    // Städte
    for (const s of this.alleStaedte()) {
      if (s.volk === vid) a.staedte[s.id] = this.stadtAnsicht(s, r);
      else if (erk(s.feld)) {
        const sichtbar = sicht.has(s.feld);
        a.staedte[s.id] = { id: s.id, volk: s.volk, name: s.name, feld: s.feld, bev: s.bev, hauptstadt: !!s.hauptstadt, mauer: this.mauerStufe(s), zeitalter: this.z.voelker[s.volk]?.zeitalter || 0, hp: sichtbar ? Math.round(this.stadtHp(s)) : null, maxhp: this.stadtMaxHp(s), zerstoert_bis: s.zerstoert_bis || 0, staerke: sichtbar ? this.stadtStaerke(s).wert : null, bau_wunder: (s.bau || []).filter((b) => b.art === 'wunder' && !b.geheim).map((b) => b.id), glauben: s.glauben || {} };
        // Horchposten: Ein eigener Spion in der Stadt verrät Bauauftrag, Stärke und Verteidiger
        if (this.spionIn(vid, s.id)) a.staedte[s.id].horchposten = { bau: (s.bau || []).map((b) => ({ art: b.art, id: b.id, fertig_um: b.fertig_um })), staerke: this.stadtStaerke(s).wert, hp: Math.round(this.stadtHp(s)), garnison: this.garnison(s)?.typ || null, unruhe_bis: s.unruhe_bis > this.t ? s.unruhe_bis : 0 };
      }
    }
    // Einheiten
    for (const e of this.alleEinheiten()) {
      if (e.volk === vid) a.einheiten[e.id] = this.einheitAnsicht(e, true);
      else if (!e.in && sicht.has(e.feld)) {
        const d = EINHEIT[e.typ];
        if ((d?.faehigkeiten?.includes('tarnung') || this.befMax(e, 'tarnung')) && !this.getarntSichtbar(e, vid)) continue;
        a.einheiten[e.id] = this.einheitAnsicht(e, false, sicht);
      }
    }
    // Felder (Änderungen) nur, wo erkundet
    for (const [i, f] of Object.entries(this.z.felder)) {
      if (!erk(+i)) continue;
      const x = {};
      if (f.s) x.s = f.s;
      if (f.v) x.v = f.v;
      if (f.w) { x.w = f.w; if (f.wk) x.wk = f.wk; }
      if (f.br) x.br = 1;
      if (f.pl > this.t) x.pl = f.pl;
      if (f.fo > this.t) x.fo = f.fo;
      if (f.wu) x.wu = f.wu;   // fertiges Weltwunder
      if (f.wb) x.wb = f.wb;   // Wunder-Baustelle
      if (f.d) x.d = f.d;     // Distrikt
      if (f.db) x.db = f.db;   // Distrikt-Baustelle
      a.felder[i] = x;
    }
    for (const l of Object.values(this.z.lager)) if (erk(l.feld)) a.lager[l.id] = { id: l.id, feld: l.feld, typ: l.typ };
    for (const [wid, w] of Object.entries(this.z.wunder)) a.wunder[wid] = { volk: w.volk, stadt: w.stadt, fertig: !!w.fertig, t: w.t, feld: w.feld ?? null };
    a.welt.im_bau = [];
    for (const s of this.alleStaedte()) for (const b of s.bau || []) if (b.art === 'wunder' && (!b.geheim || s.volk === vid)) a.welt.im_bau.push({ wunder: b.id, volk: s.volk, fertig_um: s.volk === vid ? b.fertig_um : null });
    for (const an of Object.values(this.z.angebote)) if (an.von === vid || an.an === vid || an.parteien?.includes(vid)) a.angebote[an.id] = this.angebotAnsicht(an);
    a.welt.jahreszeit = this.z.global.jahreszeit || 0;
    a.welt.jahreszeit_um = this.z.global.jahreszeit_um || null;
    a.welt.ereignisse = (this.z.global.ereignisse || []).filter((ev) => erk(ev.mitte)).map((ev) => ({ id: ev.id, typ: ev.typ, mitte: ev.mitte, start: ev.start, ende: ev.ende, aktiv: ev.aktiv }));
    a.welt.tribute = (this.z.global.tribute || []).filter((t) => t.von === vid || t.an === vid);
    a.welt.karte = karte().hash;
    a.welt.religionen = this.z.global.religionen || {};
    a.welt.pantheons = Object.fromEntries(this.alleVoelker().filter((x) => x.pantheon).map((x) => [x.id, x.pantheon]));
    // Naturwunder, von denen das Volk mindestens ein Feld erkundet hat
    a.welt.naturwunder = (this.z.global.naturwunder || []).filter((nw) => nw.felder.some((i) => erk(i))).map((nw) => ({ id: nw.id, felder: nw.felder, entdeckt_von: nw.entdeckt_von ?? null }));
    return a;
  },

  mauerStufe(s) {
    const ids = ['stadtmauer_holz', 'stadtmauer_stein', 'festungsmauer', 'betonbunker'];
    for (let i = ids.length - 1; i >= 0; i--) if (s.gebaeude[ids[i]]) return i + 1;
    return 0;
  },

  stadtAnsicht(s, r) {
    const sr = r.staedte[s.id] || {};
    return {
      id: s.id, volk: s.volk, name: s.name, feld: s.feld, eigen: true, bev: s.bev, nahrung: rund(s.nahrung || 0), kultur: rund(s.kultur || 0), bedarf: this.stadtWachstumsBedarf(s), grenzkosten: grenzKosten(s.grenz_k || 0),
      gebaeude: Object.keys(s.gebaeude), bau: s.bau, schlange: s.schlange, arbeit: s.arbeit, manuell: !!s.manuell, gebiet: s.gebiet, hauptstadt: !!s.hauptstadt,
      hp: Math.round(this.stadtHp(s)), maxhp: this.stadtMaxHp(s), staerke: this.stadtStaerke(s).wert, reichweite: this.stadtReichweite(s), abkling_bis: s.abkling_bis || 0, zerstoert_bis: s.zerstoert_bis || 0,
      raten: { n: sr.n, p: sr.p, g: sr.g, w: sr.w, k: sr.k, material: sr.material, verbrauch: sr.verbrauch, ueberschuss: sr.ueberschuss, zufriedenheit: sr.zufriedenheit, grenzKultur: sr.grenzKultur, unterhalt: sr.gebaeudeUnterhalt },
      wachstum_um: this.wachstumsZeit(s), grenze_um: this.grenzZeit(s), warte_um: s.warte_um || null, bauplaetze: this.bauplaetze(s), mauer: this.mauerStufe(s), zeitalter: this.z.voelker[s.volk]?.zeitalter || 0,
      kueste: this.istKuestenstadt(s),
      grenzKandidaten: this.grenzKandidaten(s), grenzZiel: s.grenz_ziel ?? null,
      distrikte: Object.fromEntries(Object.entries(s.distrikte || {}).map(([id, x]) => {
        const e = this.distriktErtrag(s, id);
        return [id, { feld: x.feld, spez: x.spez, spez_ab: x.spez_ab > this.t ? x.spez_ab : null, pl_bis: x.pl_bis > this.t ? x.pl_bis : null, stufe: e.stufe, art: e.art, wert: e.wert, quellen: e.nachbar.quellen.map((q) => ({ text: q.text, wert: q.wert, feld: q.feld })) }];
      })),
      distrikteMax: this.distriktMax(s), glauben: s.glauben || {}, mehrheit: this.mehrheit(s),
    };
  },

  einheitAnsicht(e, eigen, sicht) {
    const x = { id: e.id, volk: e.volk, typ: e.typ, feld: e.feld, hp: rund(e.hp), hp_um: e.hp_um, heilrate: eigen ? this.heilrate(e) : 0, modus: e.modus };
    if (e.tier) x.tier = e.tier;
    if (e.pfad?.length) x.pfad = eigen ? e.pfad : e.pfad.filter((p) => sicht.has(p.f)).slice(0, 4);
    if (e.befoerderungen?.length) x.bef = e.befoerderungen;
    if (e.formation) x.formation = e.formation;
    if (e.in) x.in = e.in;
    if (e.religion) { x.religion = e.religion; x.ladungen = e.ladungen || 0; }
    if (e.flug_bis && e.flug_bis > this.t) x.flug_bis = e.flug_bis; // Start oder Landung läuft noch
    if (eigen) {
      x.ep = e.ep || 0; x.ep_max = this.epBenoetigt(e); x.stufe = this.einheitStufe(e); x.baum = this.befoerderungsBaum(e); x.abkling_bis = e.abkling_bis || 0; if (e.sprung_bis > this.t) x.sprung_bis = e.sprung_bis; x.arbeit = e.arbeit || null; x.strassenbau = e.strassenbau ? { ziel: e.strassenbau.ziel, id: e.strassenbau.id } : null; x.route = e.route || null; x.angriff = e.angriff ?? null;
      x.unterversorgt = !!e.unterversorgt; x.einsatz = e.einsatz || null; x.befoerderbar = this.befoerderungMoeglich(e); x.sicht = this.sichtweite(e);
      x.umruestung = e.umruestung || null;
      if (e.spion) { x.spion = e.spion; x.missionen = this.spionMissionen(e); }
      if (this.istSpion(e)) x.spion_rang = this.spionRang(e);
      const up = EINHEIT[e.typ]?.upgrade;
      if (up && EINHEIT[up] && !e.umruestung && this.hatOption(this.z.voelker[e.volk], 'aufruesten') && this.freigeschaltet(this.z.voelker[e.volk], 'einheit', up)) { x.aufruesten = this.aufruestenKosten(e); x.aufruesten_dauer = this.aufruestenDauerMs(e); }
    }
    return x;
  },

  /** Unterschied zweier Ansichten (nur geänderte Einträge). null = keine Änderung. */
  ansichtDelta(alt, neu) {
    const d = {};
    let leer = true;
    for (const k of ['voelker', 'diplomatie', 'staedte', 'einheiten', 'felder', 'lager', 'wunder', 'angebote']) {
      const A = alt[k] || {}, N = neu[k] || {};
      const set = {}, del = [];
      for (const [id, x] of Object.entries(N)) if (!(id in A) || JSON.stringify(A[id]) !== JSON.stringify(x)) set[id] = x;
      for (const id of Object.keys(A)) if (!(id in N)) del.push(id);
      if (Object.keys(set).length || del.length) { d[k] = { set, del }; leer = false; }
    }
    for (const k of ['du', 'welt']) if (JSON.stringify(alt[k]) !== JSON.stringify(neu[k])) { d[k] = neu[k]; leer = false; }
    if (leer) return null;
    d.t = neu.t;
    return d;
  },

  /** Rangliste: nur Spieler-Völker; KI und Stadtstaaten getrennt. */
  rangliste() {
    const zeile = (v) => {
      const st = this.staedteVon(v.id);
      const k = {
        gold: Math.round(v.gold || 0), militaer: this.militaerStaerke(v.id), staedte: st.length,
        bevoelkerung: st.reduce((a, s) => a + s.bev, 0), forschungen: this.forschungsAnzahl(v),
        gebiet: st.reduce((a, s) => a + (s.gebiet?.length || 0), 0), kultur: Math.round(v.kultur_gesamt || 0) + Math.round(this.raten(v.id).kultur * 24),
        wunder: Object.values(this.z.wunder).filter((w) => w.volk === v.id && w.fertig).length,
      };
      return { id: v.id, name: v.name, farbe: v.farbe, art: v.art, zeitalter: v.zeitalter || 0, online: this.istOnline(v.id), ...k, gesamt: gesamtWertung(k) };
    };
    return {
      spieler: this.alleVoelker().filter((v) => v.art === 'spieler').map(zeile),
      ki: this.alleVoelker().filter((v) => v.art === 'ki' || v.art === 'stadtstaat').map(zeile),
    };
  },

  /** Lesende Anfragen (ändern nichts): Bauliste, Kampfvorschau, Wegvorschau, Rangliste. */
  frage(vid, q) {
    const v = this.z.voelker[vid];
    pruefe(v && q && typeof q.art === 'string', 'Ungültige Anfrage.');
    if (q.art === 'rangliste') return this.rangliste();
    if (q.art === 'distriktplaetze') {
      const s = this.z.staedte[q.stadt];
      pruefe(s && s.volk === vid, 'Das ist nicht deine Stadt.');
      pruefe(typeof q.id === 'string' && DISTRIKT[q.id], 'Unbekannter Distrikt.');
      return { felder: this.distriktPlaetze(s, q.id).map((i) => ({ feld: i, bonus: this.distriktNachbarschaft(s, q.id, i).roh })) };
    }
    if (q.art === 'wunderplaetze') {
      const s = this.z.staedte[q.stadt];
      pruefe(s && s.volk === vid, 'Das ist nicht deine Stadt.');
      pruefe(typeof q.id === 'string' && WUNDER.some((w) => w.id === q.id), 'Unbekanntes Wunder.');
      return { felder: this.wunderPlaetze(s, q.id) };
    }
    if (q.art === 'bauliste') {
      const s = this.z.staedte[q.stadt];
      pruefe(s && s.volk === vid, 'Das ist nicht deine Stadt.');
      const l = [];
      const add = (art, d) => {
        const grund = this.bauHindernis(s, art, d.id);
        if (grund && grund.startsWith('Dafür fehlt die Forschung') && !q.alle) return;
        if (grund && (grund.includes('steht hier schon') || grund.includes('bessere Stufe') || grund.includes('hat die Stadt schon') || grund.includes('gehört in eine Kolonie') || grund.includes('gehört auf die Erde'))) return;
        const kosten = this.bauKosten(s, art, d.id);
        const k = this.kannBezahlen(v, kosten);
        l.push({ art, id: d.id, grund, kosten, fehlt: k.ok ? null : k.fehlt, dauer: this.bauDauerMs(s, art, d.id) });
      };
      for (const d of GEBAEUDE) if (d.id !== 'palast') add('gebaeude', d);
      for (const d of EINHEITEN) add('einheit', d);
      for (const d of WUNDER) add('wunder', d);
      for (const d of this.distriktTypenFuer(s)) add('distrikt', d);
      return { stadt: s.id, liste: l };
    }
    if (q.art === 'kampfvorschau') {
      const e = this.z.einheiten[q.einheit];
      pruefe(e && e.volk === vid, 'Das ist nicht deine Einheit.');
      pruefe(this.sichtbareFelder(vid).has(q.ziel | 0), 'Das Ziel ist nicht sichtbar.');
      return this.kampfVorschau(e, q.ziel | 0);
    }
    if (q.art === 'weg') {
      const e = this.z.einheiten[q.einheit];
      pruefe(e && e.volk === vid, 'Das ist nicht deine Einheit.');
      const pfad = this.planeWeg(e, q.ziel | 0, { nachbar: !!q.nachbar, sicht: this.sichtbareFelder(vid) });
      return { pfad: pfad ? pfad.map((p) => p.f) : null, ankunft: pfad && pfad.length ? pfad[pfad.length - 1].t : null };
    }
    if (q.art === 'verbesserungen') {
      const e = this.z.einheiten[q.einheit];
      pruefe(e && e.volk === vid, 'Das ist nicht deine Einheit.');
      const l = [];
      for (const vb of Object.values(VERBESSERUNG)) {
        if (vb.schicht === 'weg') continue; // Wege baut man als ganze Straße zu einer Stadt
        const grund = this.verbesserungHindernis(v, e.feld, vb.id, e);
        if (grund && (grund.startsWith('Nicht auf') || grund.startsWith('Das geht nur') || grund.startsWith('Dafür braucht das Feld') || grund.startsWith('Nur Arbeiter') || grund.startsWith('Wasser-Verbesserungen') || grund.includes('schon') || grund.startsWith('Dafür fehlt'))) continue;
        l.push({ id: vb.id, grund, dauer: this.verbesserungDauer(v, vb.id, e, e.feld), reparatur: !grund && this.istReparatur(e.feld, vb.id) });
      }
      return { liste: l };
    }
    if (q.art === 'stadtplatz') {
      const f = q.feld | 0;
      pruefe(this.istErkundet(this.nebel(vid), f), 'Dieses Feld ist noch unerforscht.');
      const g = this.stadtGruendenHindernis(vid, f);
      return { grund: g && /^Zu nah an /.test(g) && !this.alleStaedte().some((s) => this.istErkundet(this.nebel(vid), s.feld) && g.includes(s.name)) ? 'Zu nah an einer anderen Stadt.' : g };
    }
    pruefe(false, 'Unbekannte Anfrage.');
  },
};
