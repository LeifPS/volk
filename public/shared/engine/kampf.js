// Kampf: nur auf Befehl, sofort berechnet (Civ-Formel), mit Modifikatoren, Städten, Eroberung, Luft, Atom, Plündern.
import { karte } from '../karte.js';
import { abstand, nachbarn, umkreis } from '../hex.js';
import { GELAENDE } from '../daten/gelaende.js';
import { EINHEIT, BEFOERDERUNG, VERBESSERUNG, GEB, FREIGESCHALTET_DURCH, baumVon } from '../daten/index.js';
import { KAMPF, schaden, erwarteterSchaden, verwundungsMalus, stadtGrundStaerke, STADT_GRUND_HP, HEILUNG, WIRTSCHAFT_TEMPO, EP, kampfEp, STD, MIN, epFuerBefoerderung, MAX_STAEDTE } from '../regeln.js';
import { pruefe, SpielFehler } from './spiel.js';
import { abklingSekunden } from '../abklingzeit.js';
import { bereichVon, schichtVon, istMilitaer } from './einheiten.js';

/** Luftlandung: so lange nach dem Absprung kann ein Fallschirmjäger kämpfen, aber noch keine Stadt erobern. */
const LUFTLANDUNG_SAMMELN = 30 * 60 * 1000;
/** Plündern heilt die Einheit um so viele Lebenspunkte. */
const PLUENDER_HEILUNG = 25;
const FERN_KLASSEN = new Set(['fernkampf', 'belagerung', 'see_fern', 'flak', 'bomber', 'jaeger', 'rakete']);
const EROBERER = new Set(['nahkampf', 'reiter', 'see_nah']);

export const kampf = {
  istFernkaempfer(d) { return (d.fern || 0) > 0 && (d.reichweite || 0) > 0; },
  reichweite(e) {
    const d = EINHEIT[e.typ];
    let r = d.reichweite || 0;
    for (const b of e.befoerderungen || []) r += BEFOERDERUNG[b]?.wirkung?.reichweite || 0;
    return r;
  },

  // ---------- Stadt-Werte ----------
  stadtMaxHp(s) {
    let hp = STADT_GRUND_HP + this.gebaeudeSumme(s, 'stadt_hp');
    const v = this.z.voelker[s.volk];
    if (v && v.art !== 'barbar') hp += this.raten(s.volk).boni.stadt_hp || 0;
    if (v && v.art === 'stadtstaat') hp += 200;
    return hp;
  },
  stadtHp(s) {
    const max = this.stadtMaxHp(s);
    const hp = s.hp ?? max;
    if (s.angriff_um && this.t - s.angriff_um < 30 * MIN) return Math.min(max, hp);
    const ab = Math.max(s.hp_um ?? this.t, (s.angriff_um || 0) + 30 * MIN);
    const schild = this.hatWunder(s.volk, 'asteroidenschild') ? 2 : 1; // Planetarer Asteroidenschild: doppelte Heilung
    return Math.min(max, hp + schild * HEILUNG.stadtRegeneration * WIRTSCHAFT_TEMPO * max / 300 * Math.max(0, this.t - ab) / STD);
  },
  stadtHpAbrechnen(s) { s.hp = Math.round(this.stadtHp(s) * 10) / 10; s.hp_um = this.t; this.markiere('s' + s.id); },
  garnison(s) { return this.einheitenAuf(s.feld).find((u) => u.volk === s.volk && istMilitaer(EINHEIT[u.typ]) && bereichVon(EINHEIT[u.typ]) === 'land'); },
  stadtStaerke(s) {
    const v = this.z.voelker[s.volk];
    const liste = [];
    const basis = stadtGrundStaerke(v?.zeitalter || 0, s.bev);
    liste.push({ text: 'Stadt (Zeitalter und Größe)', wert: basis });
    const mauer = this.gebaeudeSumme(s, 'verteidigung');
    if (mauer) liste.push({ text: 'Mauern und Verteidigungsbauten', wert: mauer });
    const g = this.garnison(s);
    if (g) liste.push({ text: 'Garnison: ' + EINHEIT[g.typ].name, wert: Math.round(EINHEIT[g.typ].staerke / 4) });
    const b = v && v.art !== 'barbar' ? this.raten(s.volk).boni.stadt_staerke || 0 : 0;
    if (b) liste.push({ text: 'Forschung und Wunder', wert: b });
    if (v && v.art === 'stadtstaat') liste.push({ text: 'Stadtstaat', wert: 6 });
    if (GELAENDE[karte().gelaende[s.feld]].id === 'huegel') liste.push({ text: 'Stadt auf einem Hügel', wert: 3 });
    return { wert: liste.reduce((a, x) => a + x.wert, 0), liste };
  },
  stadtReichweite(s) { return KAMPF.stadtReichweite + this.gebaeudeSumme(s, 'stadt_reichweite'); },

  // ---------- Erlaubnis ----------
  /** Grund, warum Volk a Volk b gerade nicht angreifen darf (oder null). */
  kampfHindernis(a, b) {
    if (a === b) return 'Du kannst dich nicht selbst angreifen.';
    const va = this.z.voelker[a], vb = this.z.voelker[b];
    if (!va || !vb) return 'Unbekanntes Ziel.';
    if (vb.art === 'tiere') return null;
    if (va.art === 'tiere' || va.art === 'barbar') {
      if (vb.art === 'spieler') {
        // Barbaren ignorieren den Neulingsschutz; Raubtiere respektieren ihn
        if (va.art === 'tiere' && vb.schutz_bis > this.t) return 'Neulingsschutz.';
        if (!this.istOnline(b)) return 'Spieler ist offline.';
      }
      return null;
    }
    if (vb.art === 'barbar') return null;
    if (va.art === 'spieler' && va.schutz_bis > this.t) return 'Während deines Neulingsschutzes (24 Stunden) kannst du nicht angreifen. Erkläre einen Krieg, um ihn vorzeitig zu beenden.';
    if (vb.art === 'spieler' && vb.schutz_bis > this.t) return `${vb.name} steht noch unter Neulingsschutz.`;
    if (!this.imKrieg(a, b)) return `Du bist nicht im Krieg mit ${vb.name}.`;
    if (va.art === 'spieler' && !this.angreifbar(a)) return 'Waffenruhe: Du warst zu lange offline.';
    if (vb.art === 'spieler' && !this.angreifbar(b)) return `${vb.name} ist offline: Es herrscht Waffenruhe, bis ${vb.name} wieder online ist (danach 10 Minuten Schonfrist).`;
    return null;
  },

  // ---------- Stärke und Modifikatoren ----------
  /** Kampfstärke einer Einheit mit allen Modifikatoren. rolle: 'angriff' | 'verteidigung'; art: 'nah' | 'fern' | 'luft'. */
  einheitStaerke(e, rolle, art, gegner, feld = e.feld) {
    const d = EINHEIT[e.typ];
    const liste = [];
    const basis = art === 'fern' && rolle === 'angriff' ? d.fern : art === 'luft' && rolle === 'angriff' ? (d.fern || d.staerke) : d.staerke;
    liste.push({ text: (art === 'fern' && rolle === 'angriff' ? 'Fernkampfstärke ' : 'Kampfstärke ') + d.name, wert: basis });
    const hp = this.aktuelleHp(e);
    const vm = verwundungsMalus(hp);
    if (vm) liste.push({ text: `Verwundet (${Math.round(hp)} LP)`, wert: vm });
    const k = karte();
    const g = GELAENDE[k.gelaende[feld]];
    if (rolle === 'verteidigung' && bereichVon(d) === 'land' && !g.wasser) {
      if (g.verteidigung) liste.push({ text: 'Gelände: ' + g.name, wert: g.verteidigung });
      const f = this.z.felder[feld];
      if (f && f.v && VERBESSERUNG[f.v]?.verteidigung && !(f.pl > this.t)) liste.push({ text: VERBESSERUNG[f.v].name, wert: VERBESSERUNG[f.v].verteidigung });
      if (e.modus === 'befestigt' && this.t - (e.modus_seit || 0) >= 10 * MIN) liste.push({ text: 'Befestigt', wert: KAMPF.befestigt });
    }
    if (rolle === 'verteidigung' && bereichVon(d) === 'land' && g.wasser) liste.push({ text: 'Eingeschifft (wehrlos auf dem Wasser)', wert: -Math.round(d.staerke * 0.4) });
    if (rolle === 'angriff' && art === 'nah' && k.fluss[e.feld] && !(this.z.felder[e.feld]?.br) && !this.befMax(e, 'kein_flussmalus')) liste.push({ text: 'Angriff aus einem Flussfeld', wert: -KAMPF.flussMalus });
    if (this.besitzer(feld) === e.volk) liste.push({ text: 'Eigener Boden', wert: KAMPF.eigenerBoden });
    if (e.unterversorgt) liste.push({ text: 'Unterversorgt (Goldmangel)', wert: -KAMPF.unterversorgt });
    if (e.formation) liste.push({ text: this.formationName(e), wert: this.formationBonus(e) });
    // Beförderungen (Civ 6: Bedingungen je Wirkung)
    for (const bid of e.befoerderungen || []) {
      const w = BEFOERDERUNG[bid]?.wirkung; if (!w?.mods) continue;
      let x = 0;
      for (const mo of w.mods) if (this.befModPasst(mo, rolle, art, gegner, feld, g)) x += mo.w;
      if (x) liste.push({ text: 'Beförderung: ' + BEFOERDERUNG[bid].name, wert: x });
    }
    // Klassenvorteile
    for (const bo of d.boni || []) if (gegner && this.passtGegen(bo.gegen, gegner)) liste.push({ text: `Bonus gegen ${this.gegenText(bo.gegen)}`, wert: bo.wert });
    return { wert: Math.max(1, liste.reduce((a, x) => a + x.wert, 0)), liste };
  },

  /** Gilt eine Kampfbedingung einer Beförderung hier? mo = { w, rolle?, art?, gegen?, ort?, gelaende?, ziel? } */
  befModPasst(mo, rolle, art, gegner, feld, g) {
    if (mo.rolle && mo.rolle !== rolle) return false;
    if (mo.art && mo.art !== art) return false;
    if (mo.gelaende && !mo.gelaende.includes(g.id)) return false;
    if (mo.ort) {
      const f = this.z.felder[feld];
      const ok = mo.ort.some((o) => (o === 'stadt' && !!this.stadtAuf(feld)) || (o === 'befestigung' && !!(f && f.v && ['fort', 'festung', 'bunkeranlage'].includes(f.v) && !(f.pl > this.t))));
      if (!ok) return false;
    }
    if (mo.gegen) {
      if (!gegner) return false;
      const liste = Array.isArray(mo.gegen) ? mo.gegen : [mo.gegen];
      if (!liste.some((k) => this.passtGegen(k, gegner))) return false;
    }
    if (mo.ziel) {
      const z = gegner && gegner.einheit; if (!z) return false;
      if (mo.ziel === 'befestigt' && z.modus !== 'befestigt') return false;
      if (mo.ziel === 'verwundet' && this.aktuelleHp(z) >= 99.5) return false;
      if (mo.ziel === 'in_stadt' && !this.stadtAuf(z.feld)) return false;
    }
    return true;
  },

  /** Passt ein Bonus-Schlüssel ("reiter", "stadt", "luft", ...) auf den Gegner? gegner = {einheit} | {stadt} */
  passtGegen(schluessel, gegner) {
    if (gegner.stadt) return schluessel === 'stadt';
    const d = EINHEIT[gegner.einheit.typ];
    if (!d) return false;
    if (schluessel === d.klasse) return true;
    if (schluessel === 'land_ohne_reiter') return bereichVon(d) === 'land' && d.klasse !== 'reiter';
    if (baumVon(d) === schluessel) return true;
    if (schluessel === 'luft') return bereichVon(d) === 'luft';
    if (schluessel === 'see') return bereichVon(d) === 'see';
    if (schluessel === 'land') return bereichVon(d) === 'land';
    if (schluessel === 'fahrzeug') return ['reiter', 'belagerung'].includes(d.klasse) && d.zeitalter >= 5;
    return false;
  },
  gegenText(k) { return { reiter: 'Reiter', stadt: 'Städte', luft: 'Flugzeuge', see: 'Schiffe', nahkampf: 'Nahkämpfer', fernkampf: 'Fernkämpfer', belagerung: 'Belagerung', land: 'Landeinheiten', u_boot: 'U-Boote', fahrzeug: 'Fahrzeuge' }[k] || k; },

  /** Flankieren (Civ 6): jede weitere eigene Landeinheit neben dem Ziel stärkt den Nahkampf-Angreifer;
   *  Unterstützung: jede Landeinheit des Verteidigers neben ihm stärkt die Verteidigung. Der Bonus wächst mit dem
   *  Zeitalter der Einheit (sonst wären +2 im Spätspiel bei Stärke 200 bedeutungslos), höchstens 4 Nachbarn zählen. */
  flankenBonus(angreifer, zielFeld, zielVolk, verteidiger = null) {
    let n = 0, u = 0;
    const k = karte();
    for (const nb of nachbarn(zielFeld)) {
      if (nb < 0 || GELAENDE[k.gelaende[nb]]?.wasser) continue;
      for (const x of this.einheitenAuf(nb)) {
        const xd = EINHEIT[x.typ];
        if (!istMilitaer(xd) || bereichVon(xd) !== 'land' || x.in) continue;
        if (x.volk === angreifer.volk && x.id !== angreifer.id) n++;
        if (x.volk === zielVolk) u++;
      }
    }
    const je = (e) => KAMPF.flanke + Math.round((EINHEIT[e?.typ]?.staerke || 0) * KAMPF.flankeProzent / 100);
    return { flanke: Math.min(4, n) * je(angreifer), unterstuetzung: Math.min(4, u) * (verteidiger ? je(verteidiger) : KAMPF.unterstuetzung), n: Math.min(4, n), u: Math.min(4, u) };
  },

  /** Wer darf Flugzeuge angreifen? Andere Flugzeuge, Flugabwehr und Fernkämpfer (Nahkämpfer erreichen sie nicht). */
  kannLuftTreffen(d) { return !!d && (bereichVon(d) === 'luft' || d.klasse === 'flak' || this.istFernkaempfer(d)); },

  /**
   * Was liegt auf einem Zielfeld? angreifer (optional): Flugzeuge und Flugabwehr nehmen zuerst feindliche Flugzeuge aufs Korn,
   * Flugabwehr trifft nur Flugzeuge, Nahkämpfer erreichen Flugzeuge gar nicht.
   */
  zielAuf(feld, angreiferVolk, angreifer = null) {
    const ad = angreifer ? EINHEIT[angreifer.typ] : null;
    const fremd = this.einheitenAuf(feld).filter((u) => u.volk !== angreiferVolk);
    const flieger = fremd.find((u) => bereichVon(EINHEIT[u.typ]) === 'luft' && !u.in);
    if (ad && flieger && (bereichVon(ad) === 'luft' || ad.klasse === 'flak') && !['rakete', 'atom'].includes(ad.klasse)) return { einheit: flieger, volk: flieger.volk };
    if (ad?.klasse === 'flak') return null;
    const s = this.stadtAuf(feld);
    if (s && s.volk !== angreiferVolk) return { stadt: s, volk: s.volk };
    const luftOk = !ad || this.kannLuftTreffen(ad);
    const mil = fremd.find((u) => istMilitaer(EINHEIT[u.typ]) && bereichVon(EINHEIT[u.typ]) !== 'luft') || (luftOk ? fremd.find((u) => bereichVon(EINHEIT[u.typ]) === 'luft' && !u.in) : null);
    if (mil) return { einheit: mil, volk: mil.volk };
    const zivil = fremd.filter((u) => bereichVon(EINHEIT[u.typ]) !== 'luft');
    if (zivil.length && (!ad || bereichVon(ad) !== 'luft')) return { zivil, volk: zivil[0].volk };
    const lager = Object.values(this.z.lager).find((l) => l.feld === feld);
    if (lager) return { lager, volk: this.barbarenVolk()?.id };
    return null;
  },

  /** Kampfvorschau: erwartete Schäden beider Seiten und alle Modifikatoren. Wird auch vom Client genutzt. */
  kampfVorschau(e, feld) {
    const d = EINHEIT[e.typ];
    const ziel = this.zielAuf(feld, e.volk, e);
    if (!ziel) return { ok: false, grund: d.klasse === 'flak' ? 'Flugabwehr schießt nur auf Flugzeuge.' : 'Dort ist kein Ziel.' };
    const hind = this.eingeschifft(e) ? 'Eingeschiffte Einheiten können nicht angreifen. Setze erst an Land über.' : ziel.volk != null ? this.kampfHindernis(e.volk, ziel.volk) : null;
    const dist = abstand(e.feld, feld);
    const fern = this.istFernkaempfer(d) && dist <= this.reichweite(e) && dist >= 1;
    const art = bereichVon(d) === 'luft' ? 'luft' : fern ? 'fern' : 'nah';
    if (ziel.zivil) return { ok: !hind, grund: hind, zivil: true, text: 'Zivile Einheiten werden kampflos gefangen genommen.' };
    if (ziel.lager) return { ok: !hind, grund: hind, lager: true, text: 'Das Barbarenlager wird zerstört, wenn eine Militäreinheit es betritt.' };
    const gegner = ziel.stadt ? { stadt: ziel.stadt } : { einheit: ziel.einheit };
    const A = this.einheitStaerke(e, 'angriff', art, gegner);
    let D;
    if (ziel.stadt) D = this.stadtStaerke(ziel.stadt);
    else D = this.einheitStaerke(ziel.einheit, 'verteidigung', art, { einheit: e });
    if (art === 'nah' && !ziel.stadt) {
      const fl = this.flankenBonus(e, feld, ziel.volk, ziel.einheit);
      const ffl = fl.flanke * (this.befMax(e, 'flanke_faktor') || 1), fun = fl.unterstuetzung * (this.befMax(ziel.einheit, 'unterstuetzung_faktor') || 1);
      if (ffl) A.liste.push({ text: `Flankenangriff (${fl.n} Nachbar${fl.n > 1 ? 'n' : ''})` + (ffl > fl.flanke ? ' doppelt durch Beförderung' : ''), wert: ffl });
      if (fun) D.liste.push({ text: `Unterstützung (${fl.u} Nachbar${fl.u > 1 ? 'n' : ''})` + (fun > fl.unterstuetzung ? ' doppelt durch Beförderung' : ''), wert: fun });
      A.wert += ffl; D.wert += fun;
    }
    let anVert = erwarteterSchaden(A.wert, D.wert);
    let anAngr = art === 'nah' ? erwarteterSchaden(D.wert, A.wert) : 0;
    if (ziel.stadt) {
      if (art === 'fern' || art === 'luft') anVert = Math.round(anVert * (d.klasse === 'rakete' ? KAMPF.raketeGegenStadtFaktor : d.faehigkeiten?.includes('belagerung') ? KAMPF.belagerungGegenStadtFaktor : KAMPF.fernGegenStadtFaktor));
      else if (d.faehigkeiten?.includes('belagerung')) anVert = Math.round(anVert * KAMPF.belagerungGegenStadtFaktor);
    } else if (art !== 'nah') {
      // Wer aus der Ferne oder aus der Luft angreift, nimmt keinen Schaden. Nur im Luftkampf (Flugzeug gegen Flugzeug) schießen beide.
      const zd = EINHEIT[ziel.einheit.typ];
      if (art === 'luft' && bereichVon(zd) === 'luft') anAngr = erwarteterSchaden(D.wert, A.wert);
    }
    const zielHp = ziel.stadt ? this.stadtHp(ziel.stadt) : this.aktuelleHp(ziel.einheit);
    const eigenHp = this.aktuelleHp(e);
    return {
      ok: !hind, grund: hind, art, fern: art !== 'nah', stadt: !!ziel.stadt,
      angreifer: A, verteidiger: D, schadenAnVerteidiger: anVert, schadenAnAngreifer: anAngr,
      zielHp, eigenHp, sieg: anVert >= zielHp, tod: anAngr >= eigenHp,
      zielName: ziel.stadt ? ziel.stadt.name : EINHEIT[ziel.einheit.typ].name, zielVolk: ziel.volk,
      zielTyp: ziel.einheit?.typ || null, zielMaxHp: ziel.stadt ? this.stadtMaxHp(ziel.stadt) : 100, zielFormation: ziel.einheit?.formation || 0,
    };
  },

  // ---------- Befehle ----------
  befehl_angreifen(v, b) {
    const e = this.eigeneEinheit(v, b.einheit);
    const d = EINHEIT[e.typ];
    const feld = b.ziel | 0;
    pruefe(istMilitaer(d) || bereichVon(d) === 'luft', 'Diese Einheit kann nicht kämpfen.');
    pruefe(!['rakete', 'atom'].includes(d.klasse), 'Raketen werden mit "Luftangriff" abgefeuert.');
    this.pruefeNichtEingeschifft(e, 'angreifen');
    pruefe(!e.in, 'Die Einheit muss zuerst ausgeladen werden.');
    const ziel = this.zielAuf(feld, e.volk, e);
    pruefe(ziel, d.klasse === 'flak' ? 'Flugabwehr schießt nur auf Flugzeuge.' : 'Dort gibt es nichts anzugreifen.');
    const h = ziel.volk != null ? this.kampfHindernis(v.id, ziel.volk) : null;
    pruefe(!h, h);
    pruefe(!(e.abkling_bis > this.t), `Die Einheit muss sich noch erholen (bereit in ${Math.ceil((e.abkling_bis - this.t) / MIN)} min).`);
    const dist = abstand(e.feld, feld);
    const fern = this.istFernkaempfer(d) && !ziel.zivil && !ziel.lager;
    if ((fern && dist <= this.reichweite(e)) || (!fern && dist === 1)) {
      e.pfad = []; e.angriff = null;
      return this.angriffAusfuehren(e, feld);
    }
    // erst hinlaufen
    const ok = this.bewegeNach(e, feld, { nachbar: true, still: true });
    pruefe(ok, 'Es gibt keinen Weg zum Ziel.');
    if (fern) {
      // so weit laufen, bis das Ziel in Reichweite ist
      const r = this.reichweite(e);
      const idx = e.pfad.findIndex((p) => abstand(p.f, feld) <= r);
      if (idx >= 0) e.pfad = e.pfad.slice(0, idx + 1);
    }
    e.angriff = feld;
    this.markiere('e' + e.id);
    return { marsch: true, ankunft: e.pfad[e.pfad.length - 1]?.t };
  },

  angriffNachMarsch(e, feld) {
    const d = EINHEIT[e.typ];
    const ziel = this.zielAuf(feld, e.volk, e);
    if (!ziel) { this.meldung(e.volk, `${d.name}: Das Angriffsziel ist nicht mehr da.`, { feld: e.feld }); return; }
    const h = ziel.volk != null ? this.kampfHindernis(e.volk, ziel.volk) : null;
    if (h) { this.meldung(e.volk, `${d.name}: Angriff nicht möglich: ${h}`, { feld: e.feld }); return; }
    const dist = abstand(e.feld, feld);
    const fern = this.istFernkaempfer(d) && !ziel.zivil && !ziel.lager;
    if ((fern && dist <= this.reichweite(e)) || (!fern && dist === 1)) {
      if (e.abkling_bis > this.t) { this.meldung(e.volk, `${d.name}: Am Ziel angekommen, aber noch nicht wieder kampfbereit.`, { feld: e.feld }); return; }
      try { this.angriffAusfuehren(e, feld); } catch (err) { if (err instanceof SpielFehler) this.meldung(e.volk, `${d.name}: ${err.message}`, { feld: e.feld }); else throw err; }
    } else this.meldung(e.volk, `${d.name}: Das Ziel hat sich bewegt.`, { feld: e.feld });
  },

  /** Führt den Angriff sofort aus (Prüfungen müssen vorher erfolgt sein). */
  /** Sucht einen bereiten Abfangjäger des Zielvolkes, der das Zielfeld erreicht, und lässt ihn angreifen.
   *  Liefert ein Ergebnis, wenn der Angreifer dabei fällt (Angriff abgebrochen), sonst null. */
  abfangen(e, feld, zielVolk) {
    const d = EINHEIT[e.typ];
    let best = null, bestWert = -1;
    for (const f of this.einheitenVon(zielVolk)) {
      const fd = EINHEIT[f.typ];
      if (!fd?.faehigkeiten?.includes('abfangen') || f.einsatz || f.umruestung || (f.abkling_bis || 0) > this.t) continue;
      if (abstand(this.einheitOrt(f), feld) > this.reichweite(f)) continue;
      const w = this.einheitStaerke(f, 'angriff', 'luft', { einheit: e }).wert;
      if (w > bestWert) { best = f; bestWert = w; }
    }
    if (!best) return null;
    this.hpAbrechnen(best);
    const A = this.einheitStaerke(best, 'angriff', 'luft', { einheit: e }).wert;
    const D = this.einheitStaerke(e, 'verteidigung', 'luft', { einheit: best }).wert;
    const anBomber = Math.round(schaden(A, D, this.zufall()) * 0.6); // Abfangen schwächt, ein ganzer Luftkampf ist es nicht
    const anJaeger = Math.round(schaden(D, A, this.zufall()) * 0.5);
    best.abkling_bis = this.t + this.abklingzeit(best) * 1000;
    best.hp = Math.max(1, best.hp - anJaeger);
    e.hp = Math.max(0, e.hp - anBomber);
    this.markiere('e' + best.id); this.markiere('e' + e.id);
    this.kampfVermerken(e.volk, zielVolk);
    this.ausgehend.push({ art: 'kampf', von: this.einheitOrt(best), nach: this.einheitOrt(e), fern: true, schadenA: anJaeger, schadenV: anBomber, t: this.t, typ: best.typ, ae: best.id });
    const bn = EINHEIT[best.typ].name;
    if (e.hp <= 0) {
      this.meldung(e.volk, `Dein ${d.name} wurde von einem ${bn} abgefangen und abgeschossen.`, { art: 'kampf', feld, wichtig: true });
      this.meldung(zielVolk, `Dein ${bn} hat einen feindlichen ${d.name} abgefangen und abgeschossen.`, { art: 'kampf', feld, wichtig: true });
      this.einheitEntfernen(e.id);
      return { abgefangen: true, verloren: true, schadenAnVerteidiger: 0, schadenAnAngreifer: anBomber };
    }
    this.meldung(e.volk, `Dein ${d.name} wurde von einem ${bn} abgefangen (−${anBomber} LP), greift aber trotzdem an.`, { art: 'kampf', feld });
    this.meldung(zielVolk, `Dein ${bn} hat einen feindlichen ${d.name} abgefangen (−${anBomber} LP).`, { art: 'kampf', feld });
    return null;
  },

  /** Sieht Volk vid die getarnte Einheit e? Ja, wenn eine seiner Einheiten oder Städte direkt daneben ist, oder wenn
   *  e von genau diesem Feld aus angegriffen hat (Mündungsfeuer verrät sie – sobald sie weiterzieht, ist sie wieder unsichtbar). */
  getarntSichtbar(e, vid) {
    if (e.enttarnt_feld === e.feld) return true;
    for (const x of this.alleEinheiten()) if (x.volk === vid && abstand(x.feld, e.feld) <= 1) return true;
    for (const s of this.staedteVon(vid)) if (abstand(s.feld, e.feld) <= 1) return true;
    return false;
  },

  angriffAusfuehren(e, feld) {
    const d = EINHEIT[e.typ];
    const ziel = this.zielAuf(feld, e.volk, e);
    pruefe(ziel, 'Dort gibt es nichts anzugreifen.');
    this.pruefeNichtEingeschifft(e, 'angreifen');
    // Wer aus der Tarnung angreift, verrät sich – bis er das Feld verlässt
    if (d.faehigkeiten?.includes('tarnung') || this.befMax(e, 'tarnung')) { e.enttarnt_feld = e.feld; this.markiere('e' + e.id); }
    this.hpAbrechnen(e);
    // Zivilisten fangen
    if (ziel.zivil) {
      pruefe(abstand(e.feld, feld) === 1 && bereichVon(d) !== 'luft', 'Zum Gefangennehmen muss die Einheit direkt daneben stehen.');
      for (const z of ziel.zivil) this.zivilFangen(z, e.volk);
      this.einheitZiehen(e, feld);
      return { gefangen: ziel.zivil.length };
    }
    if (ziel.lager) {
      pruefe(abstand(e.feld, feld) === 1 && !this.istFernkaempfer(d), 'Lager werden durch Betreten mit einer Nahkampfeinheit zerstört.');
      this.einheitZiehen(e, feld);
      this.lagerZerstoert(ziel.lager, e);
      return { lager: true };
    }
    const vs0 = this.kampfVorschau(e, feld);
    pruefe(vs0.ok, vs0.grund || 'Angriff nicht möglich.');
    // Abfangen: Ein feindlicher Jäger in Reichweite stellt den Bomber, bevor er sein Ziel erreicht.
    if (bereichVon(d) === 'luft' && d.klasse === 'bomber') {
      const ab = this.abfangen(e, feld, ziel.volk);
      if (ab) return ab;
    }
    const vs = this.kampfVorschau(e, feld);
    const z1 = this.zufall(), z2 = this.zufall();
    let anVert = schaden(vs.angreifer.wert, vs.verteidiger.wert, z1);
    let anAngr = vs.schadenAnAngreifer > 0 ? Math.round(schaden(vs.verteidiger.wert, vs.angreifer.wert, z2) * (vs.art === 'nah' || vs.art === 'luft' ? 1 : 0.5)) : 0;
    if (vs.stadt) {
      if (vs.art !== 'nah') anVert = Math.round(anVert * (d.klasse === 'rakete' ? KAMPF.raketeGegenStadtFaktor : d.faehigkeiten?.includes('belagerung') ? KAMPF.belagerungGegenStadtFaktor : KAMPF.fernGegenStadtFaktor));
      else if (d.faehigkeiten?.includes('belagerung')) anVert = Math.round(anVert * KAMPF.belagerungGegenStadtFaktor);
    }
    const zielVolk = ziel.volk;
    this.kampfVermerken(e.volk, zielVolk);
    e.abkling_bis = this.t + this.abklingzeit(e) * 1000;
    if (e.modus === 'befestigt' || e.modus === 'schlafen') e.modus = 'wach';
    const vonFeld = e.feld;
    this.ausgehend.push({ art: 'kampf', von: vonFeld, nach: feld, fern: vs.art !== 'nah', schadenA: anAngr, schadenV: anVert, t: this.t, typ: e.typ, ae: e.id });
    // Angreifer nimmt Schaden
    e.hp = Math.max(0, e.hp - anAngr);
    this.markiere('e' + e.id);
    let ergebnis = { schadenAnVerteidiger: anVert, schadenAnAngreifer: anAngr };
    if (ziel.stadt) {
      const s = ziel.stadt;
      this.stadtHpAbrechnen(s);
      const minHp = this.darfErobern(e.volk, s) && !(e.sprung_bis > this.t) ? 0 : 1; // frisch gelandete Fallschirmjäger erobern noch nicht
      s.hp = Math.max(minHp, s.hp - anVert);
      s.angriff_um = this.t;
      this.meldung(s.volk, `${s.name} wird angegriffen! (${Math.round(s.hp)} LP übrig)`, { art: 'kampf', feld: s.feld, wichtig: true });
      if (s.hp <= 0 && EROBERER.has(d.klasse) && e.hp > 0 && abstand(vonFeld, s.feld) === 1 && !(e.sprung_bis > this.t)) {
        this.stadtErobern(s, e);
        ergebnis.erobert = true;
      } else if (e.hp > 0) this.stadtVergeltung(s, e);
      if (e.hp > 0) this.epGeben(e, EP.stadt_angriff, zielVolk);
    } else {
      const z = ziel.einheit;
      this.hpAbrechnen(z);
      z.hp = Math.max(0, z.hp - anVert);
      if (z.hp > 0) this.epGeben(z, kampfEp(vs.verteidiger.wert, vs.angreifer.wert, vs.art, false, false), e.volk);
      if (this.z.voelker[zielVolk]?.art === 'tiere' && z.hp > 0) { /* Tiere fliehen nie */ }
      this.markiere('e' + z.id);
      if (z.hp <= 0) {
        ergebnis.besiegt = true;
        if (e.hp > 0) this.epGeben(e, kampfEp(vs.angreifer.wert, vs.verteidiger.wert, vs.art, true, true), zielVolk);
        if (e.hp > 0) this.siegGold(e);
        const zn = EINHEIT[z.typ].name;
        this.meldung(zielVolk, `Deine Einheit ${zn} wurde besiegt.`, { art: 'kampf', feld, wichtig: true });
        this.meldung(e.volk, `Sieg! ${zn} wurde besiegt.`, { art: 'kampf', feld });
        this.einheitBesiegt(z, e);
        if (vs.art === 'nah' && e.hp > 0 && bereichVon(d) === 'land' && !this.stadtAuf(feld) && this.platzFrei(e.volk, d, feld, e.id) && this.bewegungsKostenRoh(e.volk, d, feld, feld, true) < Infinity) this.einheitZiehen(e, feld);
      } else {
        if (e.hp > 0) this.epGeben(e, kampfEp(vs.angreifer.wert, vs.verteidiger.wert, vs.art, true, false), zielVolk);
        this.meldung(zielVolk, `Deine Einheit ${EINHEIT[z.typ].name} wurde angegriffen (${Math.round(z.hp)} LP übrig).`, { art: 'kampf', feld, wichtig: true });
      }
    }
    if (e.hp <= 0) {
      ergebnis.verloren = true;
      this.meldung(e.volk, `Deine Einheit ${d.name} ist im Kampf gefallen.`, { art: 'kampf', feld: vonFeld, wichtig: true });
      this.einheitEntfernen(e.id);
    }
    if (e.hp > 0) this.befoerderungPruefen(e);
    const zz = ziel.einheit; if (zz && zz.hp > 0 && this.z.einheiten[zz.id]) this.befoerderungPruefen(zz);
    return ergebnis;
  },

  /** Meldet dem Spieler, wenn eine Einheit befördert werden kann; die KI wählt selbst. */
  befoerderungPruefen(e) {
    if (!this.befoerderungMoeglich(e)) return;
    const v = this.z.voelker[e.volk];
    if (v?.art === 'spieler') { if (!e._befMeldung || e._befMeldung !== (e.befoerderungen || []).length + 1) { e._befMeldung = (e.befoerderungen || []).length + 1; this.meldung(e.volk, `${EINHEIT[e.typ].name} kann befördert werden!`, { art: 'einheit', feld: e.feld }); } }
    else if (v?.art === 'ki' || v?.art === 'stadtstaat' || v?.art === 'barbar') {
      const w = this.befoerderungenVerfuegbar(e);
      if (w.length) this.befoerdern(e, w[Math.floor(this.zufall() * w.length)].id);
    }
  },

  /** Siegprämie (Beförderung "sieg_gold"). */
  siegGold(e) {
    const g = this.befMax(e, 'sieg_gold') + (this.z.voelker[e.volk] ? (this.raten(e.volk).boni.sieg_gold || 0) : 0);
    if (g > 0 && this.z.voelker[e.volk]?.art === 'spieler') { this.z.voelker[e.volk].gold += g; this.aendern(e.volk); }
  },

  abklingzeit(e) {
    const d = EINHEIT[e.typ];
    const s = abklingSekunden(d) || 600;
    let p = 0;
    for (const b of e.befoerderungen || []) p += BEFOERDERUNG[b]?.wirkung?.abklingzeit_prozent || 0;
    return Math.max(30, Math.round(s * (1 + p / 100)));
  },

  einheitZiehen(e, feld) {
    e.feld = feld; e.pfad = [];
    this.positionenNeu();
    this.erkunde(e.volk, feld, this.sichtweite(e));
    this.markiere('e' + e.id);
  },

  zivilFangen(z, neuesVolk) {
    const alt = z.volk;
    const d = EINHEIT[z.typ];
    this.aendern(alt);
    if (z.route) this.routeBeenden(z);
    const nv = this.z.voelker[neuesVolk];
    if (!nv || nv.art === 'barbar' || nv.art === 'tiere' || d.klasse === 'haendler' || d.klasse === 'see_zivil' && d.faehigkeiten?.includes('handel')) {
      this.meldung(alt, `${d.name} wurde überfallen und ist verloren.`, { art: 'kampf', feld: z.feld, wichtig: true });
      if (nv && nv.art !== 'tiere') { this.aendern(neuesVolk); nv.gold = (nv.gold || 0) + 40; }
      this.einheitEntfernen(z.id);
      return;
    }
    this.aendern(neuesVolk);
    z.volk = neuesVolk; z.pfad = []; z.arbeit = null; z.modus = 'wach';
    this.markiere('e' + z.id);
    this.meldung(alt, `${d.name} wurde gefangen genommen!`, { art: 'kampf', feld: z.feld, wichtig: true });
    this.meldung(neuesVolk, `Du hast ${d.name} gefangen genommen.`, { art: 'kampf', feld: z.feld });
    delete this._raten[alt]; delete this._raten[neuesVolk];
  },

  einheitBesiegt(z, sieger) {
    if (sieger && this.z.voelker[z.volk]?.art !== 'tiere') this.zaehle(sieger.volk, 'siege');
    const zv = this.z.voelker[z.volk];
    if (zv?.art === 'tiere') {
      const sv = this.z.voelker[sieger.volk];
      if (sv && sv.art === 'spieler') { this.aendern(sv.id); sv.gold += 15; this.meldung(sv.id, 'Das Raubtier ist erlegt: +15 Gold.', { feld: z.feld }); }
    }
    if (zv?.art === 'barbar') {
      const sv = this.z.voelker[sieger.volk];
      if (sv && sv.art === 'spieler') { this.aendern(sv.id); sv.gold += 10; }
    }
    this.einheitEntfernen(z.id);
  },

  kampfVermerken(a, b) {
    if (b == null) return;
    const d = this.diplo(a, b);
    d.letzter_kampf = this.t;
    this.markiere('d' + this.diploSchluessel(a, b));
    const vb = this.z.voelker[b];
    if (vb && (vb.art === 'ki' || vb.art === 'stadtstaat')) this.kiKraenkung?.(b, a, 1);
  },

  /** Automatischer Gegenschlag einer Stadt (wenn der Besitzer online ist bzw. KI/Stadtstaat). */
  stadtVergeltung(s, angreifer) {
    if (s.abkling_bis > this.t) return;
    const v = this.z.voelker[s.volk];
    if (v.art === 'spieler' && !this.istOnline(v.id)) return;
    if (abstand(s.feld, angreifer.feld) > this.stadtReichweite(s)) return;
    if (this.kampfHindernis(s.volk, angreifer.volk)) return;
    this.stadtSchiesst(s, angreifer, true);
  },

  stadtSchiesst(s, e, automatisch) {
    const st = this.stadtStaerke(s);
    const D = this.einheitStaerke(e, 'verteidigung', 'fern', { stadt: s });
    const dmg = schaden(st.wert, D.wert, this.zufall());
    this.hpAbrechnen(e);
    e.hp = Math.max(0, e.hp - dmg);
    s.abkling_bis = this.t + KAMPF.stadtAbklingzeit;
    this.markiere('s' + s.id); this.markiere('e' + e.id);
    this.ausgehend.push({ art: 'kampf', von: s.feld, nach: e.feld, fern: true, schadenA: 0, schadenV: dmg, t: this.t, typ: 'stadt' });
    this.kampfVermerken(s.volk, e.volk);
    const n = EINHEIT[e.typ].name;
    this.meldung(s.volk, `${s.name} ${automatisch ? 'verteidigt sich und trifft' : 'beschießt'} ${n} (${dmg} Schaden).`, { art: 'kampf', feld: e.feld });
    if (e.hp <= 0) { this.meldung(e.volk, `Deine Einheit ${n} wurde von ${s.name} vernichtet.`, { art: 'kampf', feld: e.feld, wichtig: true }); this.einheitEntfernen(e.id); }
    else { this.epGeben(e, EP.stadt_beschossen, s.volk); this.befoerderungPruefen(e); this.meldung(e.volk, `${s.name} hat ${n} beschossen (${dmg} Schaden).`, { art: 'kampf', feld: e.feld }); }
    return dmg;
  },

  befehl_stadt_angriff(v, b) {
    const s = this.z.staedte[b.stadt];
    pruefe(s && s.volk === v.id, 'Das ist nicht deine Stadt.');
    pruefe(!(s.abkling_bis > this.t), `Die Stadt kann erst in ${Math.ceil((s.abkling_bis - this.t) / MIN)} min wieder schießen.`);
    const ziel = this.zielAuf(b.ziel | 0, v.id);
    pruefe(ziel && ziel.einheit, 'Dort steht keine feindliche Einheit.');
    pruefe(abstand(s.feld, ziel.einheit.feld) <= this.stadtReichweite(s), 'Das Ziel ist außer Reichweite der Stadt.');
    const h = this.kampfHindernis(v.id, ziel.volk);
    pruefe(!h, h);
    return { schaden: this.stadtSchiesst(s, ziel.einheit, false) };
  },

  /** Darf das angreifende Volk diese Stadt erobern? (KI nie gegen Spieler, Barbaren und Tiere nie.) */
  darfErobern(angreiferVolk, s) {
    const a = this.z.voelker[angreiferVolk], o = this.z.voelker[s.volk];
    if (!a || a.art === 'barbar' || a.art === 'tiere') return false;
    if (a.art === 'ki' && o.art === 'spieler') return false;
    if (a.art === 'spieler' && this.staedteVon(angreiferVolk).length >= MAX_STAEDTE) return false; // Stadtlimit: höchstens bis auf 1 LP schießen
    return true;
  },

  /** Eroberung: Die Stadt gehört dann dem Eroberer, ist aber zerstört. */
  stadtErobern(s, e) {
    const alt = s.volk, neu = e.volk;
    this.epGeben(e, EP.stadt_erobert, alt);
    const va = this.z.voelker[alt], vn = this.z.voelker[neu];
    this.aendern(alt); this.aendern(neu);
    this.beziehungEreignis(alt, neu, 'stadt_erobert');
    const g = this.garnison(s);
    if (g) this.einheitEntfernen(g.id);
    // Zivilisten in der Stadt werden gefangen
    for (const z of this.einheitenAuf(s.feld)) if (z.volk === alt) { if (istMilitaer(EINHEIT[z.typ]) || bereichVon(EINHEIT[z.typ]) === 'luft') this.einheitEntfernen(z.id); else this.zivilFangen(z, neu); }
    for (const z of this.alleEinheiten()) if (z.in && !this.z.einheiten[z.in]) this.einheitEntfernen(z.id);
    for (const x of this.alleEinheiten()) if (x.route && (x.route.von === s.id || x.route.nach === s.id)) this.routeBeenden(x, 'Die Handelsroute endet, weil eine der Städte erobert wurde.');
    s.volk = neu;
    s.bev = Math.max(1, Math.round(s.bev * 0.4));
    const war = s.hauptstadt;
    s.hauptstadt = false;
    delete s.gebaeude.palast;
    const ids = Object.keys(s.gebaeude).sort();
    for (const gid of ids) if (this.zufall() < 0.5) delete s.gebaeude[gid];
    s.bau = []; s.schlange = []; s.nahrung = 0; s.kultur = 0; s.manuell = false;
    s.zerstoert_bis = this.t + KAMPF.zerstoertDauer;
    this.ablaufPlanen(neu, s.zerstoert_bis);
    s.hp = Math.round(this.stadtMaxHp(s) * 0.25); s.hp_um = this.t; s.angriff_um = this.t;
    for (const [wid, w] of Object.entries(this.z.wunder)) if (w.stadt === s.id) { w.volk = neu; this.markiere('w' + wid); }
    // fremde Einheiten im Gebiet nach Hause schicken
    const gebiet = new Set(s.gebiet);
    for (const x of this.alleEinheiten()) if (x.volk === alt && gebiet.has(x.feld) && !x.in) this.einheitHeimschicken(x);
    this.einheitZiehen(e, s.feld);
    this.positionenNeu();
    this.autoBewirtschaften(s);
    this.markiere('s' + s.id);
    if (war) {
      const ersatz = this.staedteVon(alt).sort((a, b) => b.bev - a.bev)[0];
      if (ersatz) { ersatz.gebaeude.palast = 1; ersatz.hauptstadt = true; this.markiere('s' + ersatz.id); this.meldung(alt, `Deine Hauptstadt ist gefallen. ${ersatz.name} ist jetzt die neue Hauptstadt.`, { art: 'kampf', feld: ersatz.feld, wichtig: true }); }
    }
    this.meldung(alt, `${s.name} wurde von ${vn.name} erobert!`, { art: 'kampf', feld: s.feld, wichtig: true });
    this.meldung(neu, `Du hast ${s.name} erobert! Die Stadt ist zerstört und braucht einige Stunden, um wieder etwas zu leisten.`, { art: 'kampf', feld: s.feld, wichtig: true });
    for (const v of this.alleVoelker()) if (v.id !== alt && v.id !== neu) this.meldung(v.id, `${vn.name} hat ${s.name} von ${va.name} erobert.`, { art: 'kampf' });
    if (va.art === 'spieler' && !this.staedteVon(alt).length && !this.einheitenVon(alt).some((x) => EINHEIT[x.typ]?.faehigkeiten?.includes('gruenden'))) {
      this.meldung(alt, 'Du hast keine Stadt mehr. Über "Neuanfang" bekommst du einen neuen Siedler an einem sicheren Ort.', { art: 'warnung', wichtig: true });
    }
    if (va.art === 'ki' || va.art === 'stadtstaat') this.kiKraenkung?.(alt, neu, 10);
    delete this._raten[alt]; delete this._raten[neu];
  },

  /** Schickt eine Einheit auf das nächste eigene oder neutrale Feld. */
  einheitHeimschicken(x) {
    const d = EINHEIT[x.typ];
    for (let r = 1; r <= 12; r++) {
      for (const i of umkreis(x.feld, r)) {
        if (abstand(i, x.feld) !== r) continue;
        const bes = this.besitzer(i);
        if (bes != null && bes !== x.volk) continue;
        if (!this.platzFrei(x.volk, d, i, x.id) || this.bewegungsKostenRoh(x.volk, d, i, i, true) === Infinity) continue;
        x.feld = i; x.pfad = []; x.angriff = null; this.markiere('e' + x.id); this.positionenNeu(); return;
      }
    }
    this.einheitEntfernen(x.id);
  },

  // ---------- Plündern ----------
  befehl_pluendern(v, b) {
    const e = this.eigeneEinheit(v, b.einheit);
    pruefe(this.hatOption(v, 'pluendern'), `Plündern erfordert die Forschung "${this.forschungsName(FREIGESCHALTET_DURCH['option:pluendern'])}".`);
    pruefe(istMilitaer(EINHEIT[e.typ]), 'Nur Militäreinheiten können plündern.');
    this.pruefeNichtEingeschifft(e, 'plündern');
    this.pruefeBereit(e);
    const f = this.z.felder[e.feld];
    const bes = this.besitzer(e.feld);
    if (f && f.d) {
      pruefe(bes != null && bes !== v.id, 'Das eigene Land plündert man nicht.');
      const hd = this.kampfHindernis(v.id, bes); pruefe(!hd, hd);
      pruefe(this.distriktPluendern(e.feld, v.id), 'Dieser Distrikt ist schon geplündert.');
      // Distrikte: doppelte Beute; Forschungs-Boni zum Plündern zählen wie bei Verbesserungen (fehlte bisher)
      const pg0 = Math.round(this.pluenderBeute(v, 2) * (1 + (this.befMax(e, 'pluendern_prozent') + (this.raten(v.id).boni.pluendern_prozent || 0)) / 100));
      this.aendern(v.id); v.gold += pg0; this.epGeben(e, EP.pluendern, bes); this.befoerderungPruefen(e); this.kampfVermerken(v.id, bes);
      delete this._raten[bes]; delete this._raten[v.id];
      const geheilt0 = this.pluenderFolgen(e);
      return { gold: pg0, geheilt: geheilt0 };
    }
    pruefe(f && f.v && !(f.pl > this.t), 'Hier gibt es nichts zu plündern.');
    pruefe(bes != null && bes !== v.id, 'Das eigene Land plündert man nicht.');
    const h = this.kampfHindernis(v.id, bes);
    pruefe(!h, h);
    this.aendern(bes); this.aendern(v.id);
    this.setzeFeld(e.feld, { pl: this.t + 12 * STD });
    this.ablaufPlanen(bes, this.t + 12 * STD);
    const pg = Math.round(this.pluenderBeute(v, 1) * (1 + (this.befMax(e, 'pluendern_prozent') + (this.raten(v.id).boni.pluendern_prozent || 0)) / 100));
    v.gold += pg;
    this.epGeben(e, EP.pluendern, bes);
    this.befoerderungPruefen(e);
    this.kampfVermerken(v.id, bes);
    this.meldung(bes, `${v.name} hat ${VERBESSERUNG[f.v].name} geplündert.`, { art: 'kampf', feld: e.feld, wichtig: true });
    delete this._raten[bes]; delete this._raten[v.id];
    const geheilt = this.pluenderFolgen(e);
    return { gold: pg, geheilt };
  },
  /** Beute beim Plündern: wächst mit dem Zeitalter des Plünderers (Distrikte bringen das Doppelte). */
  pluenderBeute(v, faktor) { return faktor * (30 + 45 * (v.zeitalter || 0)); },
  /** Plündern wie in Civ 6: die Einheit versorgt sich (+25 LP) und ist danach eine Weile beschäftigt. */
  pluenderFolgen(e) {
    this.hpAbrechnen?.(e);
    const vor = e.hp;
    e.hp = Math.min(100, e.hp + PLUENDER_HEILUNG);
    e.abkling_bis = Math.max(e.abkling_bis || 0, this.t + Math.round(this.abklingzeit(e) * 1000 / 2));
    this.markiere('e' + e.id);
    return Math.round(e.hp - vor);
  },

  // ---------- Luft ----------
  befehl_luftangriff(v, b) {
    const e = this.eigeneEinheit(v, b.einheit);
    const d = EINHEIT[e.typ];
    pruefe(bereichVon(d) === 'luft' && d.klasse !== 'atom', 'Das ist keine Lufteinheit.');
    if (d.klasse !== 'rakete') return this.befehl_angreifen(v, b);   // Jäger und Bomber greifen wie Fernkämpfer an
    pruefe(!e.einsatz, 'Das Flugzeug ist noch im Einsatz.');
    pruefe(!(e.abkling_bis > this.t), `Das Flugzeug muss erst gewartet werden (bereit in ${Math.ceil((e.abkling_bis - this.t) / MIN)} min).`);
    const feld = b.ziel | 0;
    const start = this.einheitOrt(e);
    pruefe(abstand(start, feld) <= this.reichweite(e), `Das Ziel ist außerhalb des Einsatzradius (${this.reichweite(e)} Felder).`);
    const ziel = this.zielAuf(feld, v.id);
    pruefe(ziel && (ziel.einheit || ziel.stadt), 'Dort gibt es kein Ziel.');
    const h = this.kampfHindernis(v.id, ziel.volk);
    pruefe(!h, h);
    pruefe(!(ziel.stadt && this.hatWunder(ziel.stadt.volk, 'asteroidenschild')), 'Der Planetare Asteroidenschild fängt jede Rakete über dieser Stadt ab.');
    const erg = this.angriffAusfuehren(e, feld);
    // Splitter: feindliche Einheiten neben dem Einschlag bekommen einen Teil des Schadens ab (sterben daran aber nicht)
    const splitter = Math.round((erg?.schadenAnVerteidiger || 0) * KAMPF.raketeSplitter);
    if (splitter > 0) for (const nb of nachbarn(feld)) for (const x of this.einheitenAuf(nb)) {
      if (x.volk !== ziel.volk || !istMilitaer(EINHEIT[x.typ]) || x.in) continue;
      this.hpAbrechnen?.(x); x.hp = Math.max(1, x.hp - splitter); this.markiere('e' + x.id);
    }
    // Einmal-Waffen werden beim Einsatz verbraucht
    if (d.faehigkeiten?.includes('einmalig') && this.z.einheiten[e.id]) this.einheitEntfernen(e.id);
    return { ...erg, verbraucht: true };
  },
  /** Flugzeug, das einen Fallschirmjäger mitnehmen kann (eigenes Flugzeug, keine Rakete), oder null. */
  fallschirmFlugzeug(x, vid) {
    const xd = x && EINHEIT[x.typ];
    return !!xd && x.volk === vid && bereichVon(xd) === 'luft' && ['jaeger', 'bomber'].includes(xd.klasse);
  },
  /** Fallschirmjäger steigt in ein eigenes Flugzeug auf demselben Feld (einer je Flugzeug, Staffel 2, Geschwader 3). */
  befehl_fallschirm_einsteigen(v, b) {
    const e = this.eigeneEinheit(v, b.einheit);
    const d = EINHEIT[e.typ];
    pruefe(d.faehigkeiten?.includes('luftlandung'), 'Nur Fallschirmjäger können in Flugzeuge steigen.');
    pruefe(this.hatOption(v, 'luftlandung'), `Dafür fehlt die Forschung "${this.forschungsName(FREIGESCHALTET_DURCH['option:luftlandung'])}".`);
    pruefe(!e.pfad?.length && !e.in, 'Die Einheit ist gerade unterwegs oder schon an Bord.');
    { const sperre = this.einsteigenGesperrt(e); pruefe(sperre <= 0, `Nach einem Kampf oder Absprung kann der Fallschirmjäger erst wieder einsteigen, wenn er bereit ist (noch ${Math.ceil(sperre / 60000)} min).`); }
    const f = this.z.einheiten[b.flugzeug];
    pruefe(this.fallschirmFlugzeug(f, v.id), 'Wähle ein eigenes Flugzeug (keine Rakete).');
    pruefe(this.einheitOrt(f) === e.feld && !f.pfad?.length, 'Das Flugzeug muss auf demselben Feld stehen.');
    pruefe(!f.einsatz, 'Das Flugzeug ist gerade im Einsatz.');
    pruefe(this.ladungBelegt(f) + 1 <= this.ladePlaetze(f), `Kein Platz mehr: ${this.ladePlaetze(f)} Fallschirmjäger je ${f.formation ? 'Verband' : 'Flugzeug'}.`);
    e.in = f.id; e.feld = this.einheitOrt(f); e.angriff = null;
    if (e.modus !== 'wach') e.modus = 'wach';
    this.positionenNeu();
    this.markiere('e' + e.id);
    return { flugzeug: f.id };
  },
  /** Absprung aus dem Flugzeug auf das Feld darunter (nur einer, da nur eine Kampfeinheit je Feld). Danach sofort kampfbereit,
   *  Städte erobern geht aber erst nach einer kurzen Sammelpause. */
  befehl_luftlandung(v, b) {
    const e = this.eigeneEinheit(v, b.einheit);
    const d = EINHEIT[e.typ];
    pruefe(d.faehigkeiten?.includes('luftlandung'), 'Nur Fallschirmjäger können abspringen.');
    const f = e.in ? this.z.einheiten[e.in] : null;
    pruefe(this.fallschirmFlugzeug(f, v.id), 'Der Fallschirmjäger sitzt in keinem Flugzeug. Lass ihn erst einsteigen.');
    pruefe(!f.einsatz, 'Das Flugzeug ist gerade im Einsatz.');
    const ort = this.einheitOrt(f);
    const feld = b.ziel | 0;
    pruefe(feld === ort, 'Abspringen geht nur auf das Feld, über dem das Flugzeug gerade ist.');
    const g = GELAENDE[karte().gelaende[feld]];
    pruefe(g && !g.wasser && !g.leer, 'Abspringen geht nur über Land.');
    pruefe(!this.stadtAuf(feld) || this.stadtAuf(feld).volk === v.id, 'In eine fremde Stadt kann man nicht abspringen.');
    pruefe(this.betretbar(v.id, d, feld) && this.platzFrei(v.id, d, feld, e.id), 'Dort ist kein Platz zum Landen.');
    e.in = null; e.feld = feld; e.pfad = [];
    e.sprung_bis = this.t + LUFTLANDUNG_SAMMELN;
    this.aendern(v.id);
    this.positionenNeu();
    this.markiere('e' + e.id);
    this.erkunde(v.id, feld, this.sichtweite(e));
    return { feld };
  },
  einsatzZurueck(eid) { const e = this.z.einheiten[eid]; if (e) { e.einsatz = null; this.markiere('e' + eid); } },

  befehl_verlegen(v, b) {
    pruefe(false, 'Flugzeuge fliegen jetzt selbst: einfach bewegen. Auf Träger und in Städte landen sie, indem sie dorthin fliegen.');
    const e = this.eigeneEinheit(v, b.einheit);
    const d = EINHEIT[e.typ];
    pruefe(bereichVon(d) === 'luft', 'Nur Flugzeuge und Raketen werden verlegt.');
    const s = this.z.staedte[b.stadt];
    const traeger = this.z.einheiten[b.traeger];
    if (traeger) {
      pruefe(traeger.volk === v.id && EINHEIT[traeger.typ]?.faehigkeiten?.includes('traeger'), 'Das ist kein eigener Flugzeugträger.');
      const platz = (EINHEIT[traeger.typ]?.plaetze || 3) + this.befSumme(traeger, 'plaetze');
      pruefe(this.alleEinheiten().filter((x) => x.in === traeger.id).length < platz, `Der Träger ist voll (${platz} Flugzeuge).`);
      pruefe(abstand(this.einheitOrt(e), traeger.feld) <= this.reichweite(e) * 2, 'Der Träger ist zu weit weg.');
      e.in = traeger.id; e.feld = traeger.feld;
    } else {
      pruefe(s && s.volk === v.id, 'Flugzeuge können nur in eigene Städte oder auf Träger verlegt werden.');
      pruefe(abstand(this.einheitOrt(e), s.feld) <= this.reichweite(e) * 2, `Zu weit: höchstens ${this.reichweite(e) * 2} Felder.`);
      pruefe(this.luftPlatzFrei(s), 'In dieser Stadt ist kein Platz (Flughafen bauen).');
      e.in = null; e.feld = s.feld;
    }
    e.abkling_bis = this.t + 15 * MIN;
    this.positionenNeu();
    this.markiere('e' + e.id);
  },

  // ---------- Atom ----------
  befehl_atomschlag(v, b) {
    const e = this.eigeneEinheit(v, b.einheit);
    const d = EINHEIT[e.typ];
    pruefe(d.faehigkeiten?.includes('flaechenschaden'), 'Das ist keine Atomwaffe.');
    pruefe(this.hatOption(v, 'atomschlag'), `Dafür fehlt die Forschung "${this.forschungsName(FREIGESCHALTET_DURCH['option:atomschlag'])}".`);
    const feld = b.ziel | 0;
    pruefe(abstand(this.einheitOrt(e), feld) <= this.reichweite(e), `Das Ziel ist außer Reichweite (${this.reichweite(e)} Felder).`);
    const felder = umkreis(feld, 2);
    const betroffen = new Set();
    for (const i of felder) {
      const s = this.stadtAuf(i); if (s) betroffen.add(s.volk);
      for (const u of this.einheitenAuf(i)) betroffen.add(u.volk);
      const bes = this.besitzer(i); if (bes != null) betroffen.add(bes);
    }
    betroffen.delete(v.id);
    pruefe(betroffen.size > 0, 'Dort gibt es kein feindliches Ziel.');
    for (const x of betroffen) { const h = this.kampfHindernis(v.id, x); pruefe(!h, 'Atomschlag nicht erlaubt: ' + h + ' (Im Umkreis von 2 Feldern dürfen nur Ziele liegen, die du gerade angreifen darfst.)'); }
    pruefe(!this.einheitenAuf(feld).some((u) => u.volk === v.id) && felder.every((i) => this.besitzer(i) !== v.id && !this.einheitenAuf(i).some((u) => u.volk === v.id)), 'Im Umkreis stehen eigene Einheiten oder eigenes Land.');
    for (const x of betroffen) this.aendern(x);
    for (const i of felder) {
      for (const u of this.einheitenAuf(i)) { this.hpAbrechnen(u); u.hp -= 80; if (u.hp <= 0) this.einheitEntfernen(u.id); else this.markiere('e' + u.id); }
      const s = this.stadtAuf(i);
      if (s && this.hatWunder(s.volk, 'asteroidenschild')) { this.meldung(s.volk, `Der Asteroidenschild hat ${s.name} vor einer Atomwaffe geschützt.`, { art: 'kampf', feld: s.feld, wichtig: true }); continue; }
      if (s) { this.stadtHpAbrechnen(s); s.hp = Math.max(1, s.hp * 0.4); s.bev = Math.max(1, Math.round(s.bev * 0.5)); s.angriff_um = this.t; this.markiere('s' + s.id); }
      this.setzeFeld(i, { fo: this.t + 24 * STD, pl: this.z.felder[i]?.v ? this.t + 24 * STD : null });
      this.ablaufPlanen(this.besitzer(i), this.t + 24 * STD);
    }
    for (const x of betroffen) { this.kampfVermerken(v.id, x); this.meldung(x, `${v.name} hat eine Atomwaffe eingesetzt! Der Fallout vergeht nach 24 Stunden.`, { art: 'kampf', feld, wichtig: true }); delete this._raten[x]; }
    for (const a of this.alleVoelker()) if (!betroffen.has(a.id) && a.id !== v.id) this.meldung(a.id, `${v.name} hat eine Atomwaffe eingesetzt.`, { art: 'kampf' });
    this.ausgehend.push({ art: 'atom', nach: feld, t: this.t });
    this.einheitEntfernen(e.id);
    return { atom: true };
  },
};
