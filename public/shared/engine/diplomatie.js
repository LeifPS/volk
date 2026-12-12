// Diplomatie, Online-/Offline-Schutz, Angebote (Frieden, Grenzen, Bündnis, Abkommen, Tausch, Tribut), Handelsrouten, Stadtstaaten.
import { abstand, umkreis } from '../hex.js';
import { EINHEIT, FREIGESCHALTET_DURCH, VERBESSERUNG, VERBESSERUNGEN, GEBAEUDE_NACH_ID, DISTRIKT, DISTRIKT_VON_GEBAEUDE, WUNDER_NACH_ID } from '../daten/index.js';
import { GELAENDE } from '../daten/gelaende.js';
import { karte } from '../karte.js';
import { SCHUTZ, OFFLINE, STD, MIN, FORSCHUNGSABKOMMEN, STADTSTAAT, TAG, HANDELSROUTE_MAX_FELDER, MAX_STAEDTE } from '../regeln.js';
import { VERDECKT } from './spionage.js';

/** Höchstens so viele Städte je Seite eines Tauschs. */
export const STADT_TAUSCH_MAX = 3;
import { LAGERGUETER, LAGER_NAMEN, ROHSTOFF_NACH_ID } from '../daten/rohstoffe.js';
import { pruefe } from './spiel.js';
import { istMilitaer } from './einheiten.js';

const IMMER_ONLINE = new Set(['ki', 'stadtstaat', 'barbar', 'tiere']);

export const diplomatie = {
  diploSchluessel(a, b) { return a < b ? a + '|' + b : b + '|' + a; },
  diplo(a, b) {
    const k = this.diploSchluessel(a, b);
    let d = this.z.diplomatie[k];
    if (!d) { d = { krieg: false }; this.z.diplomatie[k] = d; }
    return d;
  },
  imKrieg(a, b) {
    if (a === b) return false;
    const va = this.z.voelker[a], vb = this.z.voelker[b];
    if (!va || !vb) return false;
    if (va.art === 'barbar' || vb.art === 'barbar' || va.art === 'tiere' || vb.art === 'tiere') return true;
    const d = this.z.diplomatie[this.diploSchluessel(a, b)];
    return !!(d && d.krieg);
  },
  verbuendet(a, b) {
    if (a === b) return true;
    const d = this.z.diplomatie[this.diploSchluessel(a, b)];
    return !!(d && d.buendnis);
  },

  // ---------- Online-Status ----------
  /** Online = aktive Verbindung oder Aktivität in den letzten 10 Minuten. KI, Stadtstaaten, Barbaren gelten immer als online. */
  istOnline(vid) {
    const v = this.z.voelker[vid];
    if (!v) return false;
    if (IMMER_ONLINE.has(v.art)) return true;
    return (v.verbunden || 0) > 0 || this.t - (v.letzte_aktivitaet || 0) <= SCHUTZ.onlineFenster;
  },
  /** Darf man diesem (kriegführenden) Spieler gerade schaden? Waffenruhe nach 30 min offline, 10 min Schonfrist nach Rückkehr. */
  angreifbar(vid) {
    const v = this.z.voelker[vid];
    if (!v) return false;
    if (IMMER_ONLINE.has(v.art)) return true;
    if ((v.verbunden || 0) > 0) return this.t >= (v.schonfrist_bis || 0);
    const weg = Math.max(v.getrennt_seit || 0, v.letzte_aktivitaet || 0);
    return this.t - weg < SCHUTZ.waffenruheNach;
  },
  /** Wird vom Server beim Verbinden/Trennen eines Spielers aufgerufen. */
  verbindung(vid, an) {
    const v = this.z.voelker[vid];
    if (!v) return;
    if (an) {
      this.kontakteAusKarte(vid); // Sicherheitsnetz: bekannte Karte -> bekannte Völker
      if (!(v.verbunden > 0)) {
        // Wirtschaft wieder auf volle Leistung: bis jetzt noch mit Offline-Rate abrechnen
        if (v.offline_faktor != null) { this.aendern(vid); v.offline_faktor = null; v.offline_ende = null; delete this._raten[vid]; }
        const weg = Math.max(v.getrennt_seit || 0, v.letzte_aktivitaet || 0);
        if (weg && this.t - weg >= SCHUTZ.waffenruheNach && this.hatKrieg(vid)) {
          v.schonfrist_bis = this.t + SCHUTZ.schonfrist;
          for (const g of this.kriegsgegner(vid)) this.meldung(g, `${v.name} ist wieder online. Nach 10 Minuten Schonfrist gilt der Krieg wieder.`, { art: 'diplomatie' });
        }
        v.online_seit = this.t;
        v.zuletzt_gesehen_vorher = v.zuletzt_gesehen || null;
      }
      v.verbunden = (v.verbunden || 0) + 1;
      v.letzte_aktivitaet = this.t;
    } else {
      const warOnline = (v.verbunden || 0) > 0;
      v.verbunden = Math.max(0, (v.verbunden || 0) - 1);
      if (!v.verbunden) {
        if (warOnline && v.art === 'spieler') { this.aendern(vid); v.offline_faktor = OFFLINE.faktor; v.offline_ende = this.t + OFFLINE.maxDauer; delete this._raten[vid]; }
        v.getrennt_seit = this.t; v.zuletzt_gesehen = this.t;
        // Offline schützt: laufende Naturereignisse wirken nicht mehr auf dieses Volk
        for (const ev of this.z.global.ereignisse || []) if (ev.aktiv && ev.betroffen?.includes(vid)) { this.aendern(vid); ev.betroffen = ev.betroffen.filter((x) => x !== vid); delete this._raten[vid]; this.markiere('g'); }
      }
    }
    this.markiere('v' + vid);
  },
  hatKrieg(vid) { return this.kriegsgegner(vid).length > 0; },
  kriegsgegner(vid) {
    const l = [];
    for (const [k, d] of Object.entries(this.z.diplomatie)) {
      if (!d.krieg) continue;
      const [a, b] = k.split('|').map(Number);
      if (a === vid) l.push(b); else if (b === vid) l.push(a);
    }
    return l;
  },

  /** Kontakte: Wer etwas von einem anderen Volk sieht, kennt es. */
  kontaktePruefen(vid, mitte, radius) {
    const v = this.z.voelker[vid];
    if (!v || v.art !== 'spieler' && v.art !== 'ki') return;
    v.bekannt = v.bekannt || {};
    for (const i of umkreis(mitte, radius)) {
      let w = this.besitzer(i);
      if (w == null) { const e = this.einheitenAuf(i).find((x) => x.volk !== vid); if (e) w = e.volk; }
      if (w == null || w === vid || v.bekannt[w]) continue;
      this.kontaktHerstellen(vid, w, i);
    }
  },
  /** Erstkontakt zwischen vid und w (beidseitig), mit Meldung. */
  kontaktHerstellen(vid, w, feld) {
    const v = this.z.voelker[vid], o = this.z.voelker[w];
    if (!v || !o || w === vid || o.art === 'tiere' || o.art === 'barbar') return;
    v.bekannt = v.bekannt || {}; if (v.bekannt[w]) return;
    v.bekannt[w] = this.t;
    o.bekannt = o.bekannt || {}; if (!o.bekannt[vid]) o.bekannt[vid] = this.t;
    this.markiere('v' + w); this.markiere('v' + vid);
    this.meldung(vid, `Erstkontakt: Du hast ${o.name} getroffen${o.art === 'stadtstaat' ? ' (Stadtstaat)' : o.art === 'ki' ? '' : ' (Spieler)'}.`, { art: 'diplomatie', feld });
    this.meldung(w, `Erstkontakt: ${v.name} hat dich entdeckt.`, { art: 'diplomatie' });
  },
  /** Wer die Stadt eines anderen Volkes auf seiner Karte hat (erkundet), kennt dieses Volk – auch wenn das Gebiet
   *  schon erkundet war, bevor die Stadt dort stand oder bevor sie dem Volk gehörte. */
  kontakteAusKarte(vid) {
    const v = this.z.voelker[vid];
    if (!v || (v.art !== 'spieler' && v.art !== 'ki')) return;
    const n = this.nebel(vid);
    for (const s of this.alleStaedte()) {
      if (s.volk === vid || v.bekannt?.[s.volk]) continue;
      if (this.istErkundet(n, s.feld)) this.kontaktHerstellen(vid, s.volk, s.feld);
    }
  },
  kennt(a, b) { const v = this.z.voelker[a]; return !!(v && v.bekannt && v.bekannt[b]); },

  // ---------- Krieg ----------
  befehl_krieg_erklaeren(v, b) {
    const o = this.z.voelker[b.volk];
    pruefe(o && o.id !== v.id, 'Unbekanntes Volk.');
    pruefe(o.art !== 'barbar' && o.art !== 'tiere', 'Mit Barbaren ist man ohnehin im Krieg.');
    pruefe(this.kennt(v.id, o.id), 'Du kennst dieses Volk noch nicht.');
    pruefe(this.hatOption(v, 'krieg'), `Kriegserklärungen erfordern die Forschung "${this.forschungsName(FREIGESCHALTET_DURCH['option:krieg'])}".`);
    pruefe(!this.imKrieg(v.id, o.id), 'Ihr seid schon im Krieg.');
    pruefe(!(o.schutz_bis > this.t), `${o.name} steht noch unter Neulingsschutz (24 Stunden nach der Gründung).`);
    if (o.art === 'spieler') pruefe(this.istOnline(o.id), `${o.name} ist gerade offline. Krieg darf man nur Spielern erklären, die online sind.`);
    if (v.schutz_bis > this.t) pruefe(b.bestaetigt, 'Mit einer Kriegserklärung endet dein eigener Neulingsschutz sofort. Bitte bestätigen.');
    const d = this.diplo(v.id, o.id);
    if (d.buendnis) this.meldung(o.id, `${v.name} hat das Bündnis gebrochen.`, { art: 'diplomatie', wichtig: true });
    this.aendern(v.id); this.aendern(o.id);
    if (v.schutz_bis > this.t) { v.schutz_bis = this.t; this.meldung(v.id, 'Dein Neulingsschutz ist beendet.', { art: 'diplomatie' }); }
    this.zaehle(v.id, 'krieg'); this.zaehle(o.id, 'krieg');
    this.kriegBeziehung(v.id, o.id, d.buendnis);
    Object.assign(d, { handelsabkommen: false, krieg: true, seit: this.t, letzter_kampf: this.t, offene_grenzen: false, buendnis: false, auto_vorschlag: null });
    this.markiere('d' + this.diploSchluessel(v.id, o.id));
    for (const [id, a] of Object.entries(this.z.angebote)) if ((a.von === v.id && a.an === o.id) || (a.von === o.id && a.an === v.id)) { delete this.z.angebote[id]; this.markiere('a' + id); }
    // Einheiten im Gebiet des anderen bleiben, wo sie sind; Handelsrouten zwischen beiden enden
    for (const e of this.alleEinheiten()) if (e.route) { const n = this.z.staedte[e.route.nach], h = this.z.staedte[e.route.von]; if (n && h && ((n.volk === o.id && e.volk === v.id) || (n.volk === v.id && e.volk === o.id))) this.routeBeenden(e, 'Die Handelsroute endet wegen des Krieges.'); }
    this.meldung(o.id, `${v.name} hat dir den Krieg erklärt!`, { art: 'krieg', wichtig: true });
    this.meldung(v.id, `Du hast ${o.name} den Krieg erklärt.`, { art: 'krieg' });
    for (const x of this.alleVoelker()) if (x.id !== v.id && x.id !== o.id && x.art === 'spieler' && this.kennt(x.id, v.id)) this.meldung(x.id, `${v.name} hat ${o.name} den Krieg erklärt.`, { art: 'krieg' });
    if (o.art === 'ki' || o.art === 'stadtstaat') this.kiKraenkung?.(o.id, v.id, 20);
    this.diploTimer();
    delete this._raten[v.id]; delete this._raten[o.id];
  },

  diploTimer() { if (!this.z.global.diplo_um || this.z.global.diplo_um > this.t + STD) { this.z.global.diplo_um = this.t + STD; this.markiere('g'); } },

  /** Stündliche Prüfung: Friedensvorschläge nach 12 h ohne Kampf, Einfluss-Verfall, abgelaufene Angebote. */
  diplomatiePruefung() {
    const g = this.z.global;
    g.diplo_um = this.t + STD;
    this.markiere('g');
    this.beziehungTakt();
    this.spionageTakt();
    for (const [k, d] of Object.entries(this.z.diplomatie)) {
      if (!d.krieg) continue;
      const [a, b] = k.split('|').map(Number);
      if (this.t - (d.letzter_kampf || d.seit || 0) >= SCHUTZ.friedensvorschlagNach && !d.auto_vorschlag) {
        const id = this.neueId();
        this.z.angebote[id] = { id, von: null, an: null, parteien: [a, b], zustimmung: {}, art: 'frieden', t: this.t, auto: true };
        d.auto_vorschlag = id;
        this.markiere('a' + id); this.markiere('d' + k);
        for (const x of [a, b]) this.meldung(x, `Seit 12 Stunden gab es keine Kämpfe zwischen ${this.z.voelker[a]?.name} und ${this.z.voelker[b]?.name}. Das Spiel schlägt Frieden vor: Beide müssen zustimmen.`, { art: 'diplomatie', wichtig: true });
        for (const x of [a, b]) if (this.z.voelker[x]?.art !== 'spieler') this.kiAngebotPruefen?.(this.z.angebote[id], x);
      }
    }
    // Stadtstaaten-Einfluss verfällt langsam
    for (const ss of this.alleVoelker()) {
      if (ss.art !== 'stadtstaat') continue;
      ss.einfluss ||= {};
      let ae = false;
      for (const [vid, e] of Object.entries(ss.einfluss)) {
        if (e <= 0) continue;
        const neu = Math.max(0, e - STADTSTAAT.verfallProStunde);
        if ((e >= STADTSTAAT.freund) !== (neu >= STADTSTAAT.freund)) { this.aendern(+vid); this.meldung(+vid, `Die Freundschaft mit ${ss.name} ist abgekühlt. Ein Geschenk würde helfen.`, { art: 'diplomatie' }); }
        ss.einfluss[vid] = neu; ae = true;
      }
      // Interstellares Leuchtfeuer: Einfluss wächst von selbst bis zur Freundschaft
      for (const w of Object.values(this.z.voelker)) {
        if (w.art !== 'spieler' || !this.hatWunder(w.id, 'leuchtfeuer') || !ss.bekannt?.[w.id]) continue;
        const e = ss.einfluss[w.id] || 0;
        if (e < STADTSTAAT.freund) { const neu = Math.min(STADTSTAAT.freund, e + 2); if (e < STADTSTAAT.freund && neu >= STADTSTAAT.freund) this.aendern(w.id); ss.einfluss[w.id] = neu; ae = true; }
      }
      if (ss.verbuendet && (ss.einfluss[ss.verbuendet] || 0) < STADTSTAAT.verbuendet) { this.aendern(ss.verbuendet); this.meldung(ss.verbuendet, `${ss.name} ist nicht mehr mit dir verbündet.`, { art: 'diplomatie' }); ss.verbuendet = null; }
      if (ae) this.markiere('v' + ss.id);
    }
    // abgelaufene Angebote (7 Tage) und Handelsgüter
    for (const [id, a] of Object.entries(this.z.angebote)) if (this.t - a.t > 7 * TAG) {
      if (a.auto && a.parteien) { const d = this.z.diplomatie[this.diploSchluessel(a.parteien[0], a.parteien[1])]; if (d) { d.auto_vorschlag = null; d.letzter_kampf = this.t; this.markiere('d' + this.diploSchluessel(a.parteien[0], a.parteien[1])); } }
      delete this.z.angebote[id]; this.markiere('a' + id);
    }
    for (const v of this.alleVoelker()) {
      const vor = (v.luxus_handel || []).length + (v.luxus_abgabe || []).length;
      if (!vor) continue;
      const lh = (v.luxus_handel || []).filter((l) => l.bis > this.t), la = (v.luxus_abgabe || []).filter((l) => l.bis > this.t);
      if (lh.length + la.length !== vor) { this.aendern(v.id); v.luxus_handel = lh; v.luxus_abgabe = la; delete this._raten[v.id]; }
    }
    if (g.tribute) { const n = g.tribute.filter((t) => t.bis > this.t); if (n.length !== g.tribute.length) { for (const t of g.tribute) if (t.bis <= this.t) { this.aendern(t.von); this.aendern(t.an); delete this._raten[t.von]; delete this._raten[t.an]; } g.tribute = n; } }
  },

  // ---------- Angebote ----------
  befehl_diplomatie_angebot(v, b) {
    const o = this.z.voelker[b.an];
    pruefe(o && o.id !== v.id && o.art !== 'barbar' && o.art !== 'tiere', 'Unbekanntes Volk.');
    pruefe(this.kennt(v.id, o.id), 'Du kennst dieses Volk noch nicht.');
    const d = this.diplo(v.id, o.id);
    const art = b.typ;
    const optionen = { frieden: 'frieden', offene_grenzen: 'offene_grenzen', buendnis: 'buendnis', forschungsabkommen: 'forschungsabkommen', handelsabkommen: 'handelsabkommen' };
    pruefe(optionen[art], 'Unbekanntes Angebot.');
    pruefe(this.hatOption(v, optionen[art]), `Dafür fehlt die Forschung "${this.forschungsName(FREIGESCHALTET_DURCH['option:' + optionen[art]])}".`);
    if (art === 'frieden') pruefe(d.krieg, 'Ihr seid nicht im Krieg.');
    else pruefe(!d.krieg, 'Im Krieg geht das nicht. Schließt zuerst Frieden.');
    if (art === 'offene_grenzen') pruefe(!d.offene_grenzen, 'Die Grenzen sind schon offen.');
    if (art === 'buendnis') pruefe(!d.buendnis, 'Ihr seid schon verbündet.');
    if (art === 'handelsabkommen') { pruefe(!d.handelsabkommen, 'Ihr habt schon ein Handelsabkommen.'); pruefe(!this.hatEmbargo(v.id, o.id), 'Solange ein Embargo gilt, gibt es kein Handelsabkommen.'); }
    if (art === 'forschungsabkommen') {
      pruefe(!(v.abkommen_bis > this.t), 'Du hast schon ein laufendes Forschungsabkommen.');
      pruefe(o.art !== 'stadtstaat', 'Mit Stadtstaaten gibt es keine Forschungsabkommen.');
    }
    if (o.art === 'stadtstaat') pruefe(art === 'frieden', 'Stadtstaaten gewinnt man mit Geschenken (Einfluss), nicht mit Verträgen.');
    for (const a of Object.values(this.z.angebote)) pruefe(!(a.von === v.id && a.an === o.id && a.art === art), 'Dieses Angebot liegt schon vor.');
    const id = this.neueId();
    const kosten = art === 'forschungsabkommen' ? this.abkommenKosten(v, o) : 0;
    if (kosten) pruefe(v.gold >= kosten, `Ein Forschungsabkommen kostet beide Seiten je ${kosten} Gold.`);
    this.z.angebote[id] = { id, von: v.id, an: o.id, art, t: this.t, kosten };
    this.markiere('a' + id);
    this.meldung(o.id, `${v.name} bietet dir an: ${this.angebotName(art)}.`, { art: 'diplomatie', wichtig: true });
    if (o.art !== 'spieler') this.kiAngebotPruefen?.(this.z.angebote[id], o.id);
    return { angebot: id };
  },

  abkommenKosten(a, b) { return FORSCHUNGSABKOMMEN.kostenJeZeitalter * (1 + Math.max(a.zeitalter || 0, b.zeitalter || 0)); },
  angebotName(art) { return { handelsabkommen: 'Handelsabkommen', frieden: 'Frieden', offene_grenzen: 'Offene Grenzen', buendnis: 'Bündnis (geteilte Sicht)', forschungsabkommen: 'Forschungsabkommen', tausch: 'Tauschhandel', tribut: 'Tribut' }[art] || art; },

  befehl_angebot_antwort(v, b) {
    const a = this.z.angebote[b.id];
    pruefe(a, 'Dieses Angebot gibt es nicht mehr.');
    if (a.auto) {
      pruefe(a.parteien.includes(v.id), 'Dieses Angebot ist nicht für dich.');
      if (!b.annehmen) { this.angebotEntfernen(a); for (const x of a.parteien) this.meldung(x, `${v.name} hat den Friedensvorschlag abgelehnt. Der Krieg geht weiter.`, { art: 'diplomatie' }); const d = this.diplo(a.parteien[0], a.parteien[1]); d.auto_vorschlag = null; d.letzter_kampf = this.t; return; }
      a.zustimmung[v.id] = true;
      this.markiere('a' + a.id);
      if (a.parteien.every((x) => a.zustimmung[x])) { this.friedenSchliessen(a.parteien[0], a.parteien[1]); this.angebotEntfernen(a); }
      else { const anderer = a.parteien.find((x) => x !== v.id); this.meldung(anderer, `${v.name} hat dem Friedensvorschlag zugestimmt. Jetzt fehlt nur noch deine Zustimmung.`, { art: 'diplomatie', wichtig: true }); }
      return;
    }
    pruefe(a.an === v.id, 'Dieses Angebot ist nicht für dich.');
    if (!b.annehmen) { this.angebotEntfernen(a); this.meldung(a.von, `${v.name} hat dein Angebot (${this.angebotName(a.art)}) abgelehnt.`, { art: 'diplomatie' }); return; }
    this.angebotAusfuehren(a);
  },

  angebotAusfuehren(a) {
    const von = this.z.voelker[a.von], an = this.z.voelker[a.an];
    const d = this.diplo(a.von, a.an);
    const k = this.diploSchluessel(a.von, a.an);
    if (a.art === 'frieden') { pruefe(d.krieg, 'Ihr seid nicht mehr im Krieg.'); this.friedenSchliessen(a.von, a.an); }
    else if (a.art === 'offene_grenzen') { pruefe(!d.krieg, 'Ihr seid im Krieg.'); d.offene_grenzen = true; }
    else if (a.art === 'buendnis') { pruefe(!d.krieg, 'Ihr seid im Krieg.'); d.buendnis = true; d.offene_grenzen = true; }
    else if (a.art === 'handelsabkommen') { pruefe(!d.krieg && !this.hatEmbargo(a.von, a.an), 'Im Krieg oder unter Embargo geht das nicht.'); d.handelsabkommen = true; delete this._raten[a.von]; delete this._raten[a.an]; }
    else if (a.art === 'forschungsabkommen') {
      pruefe(von.gold >= a.kosten && an.gold >= a.kosten, `Beide brauchen je ${a.kosten} Gold.`);
      pruefe(!(von.abkommen_bis > this.t) && !(an.abkommen_bis > this.t), 'Eine Seite hat schon ein laufendes Abkommen.');
      this.aendern(von.id); this.aendern(an.id);
      von.gold -= a.kosten; an.gold -= a.kosten;
      von.abkommen_bis = an.abkommen_bis = this.t + FORSCHUNGSABKOMMEN.dauer;
      delete this._raten[von.id]; delete this._raten[an.id];
    } else if (a.art === 'tausch') this.tauschAusfuehren(a);
    if (a.art !== 'frieden') this.beziehungEreignis(a.von, a.an, a.art === 'buendnis' ? 'buendnis' : a.art === 'tausch' ? 'tausch' : 'vertrag');
    this.markiere('d' + k);
    this.angebotEntfernen(a);
    this.meldung(a.von, `${an.name} hat dein Angebot angenommen: ${this.angebotName(a.art)}.`, { art: 'diplomatie', wichtig: true });
    this.meldung(a.an, `Vereinbart mit ${von.name}: ${this.angebotName(a.art)}.`, { art: 'diplomatie' });
  },

  friedenSchliessen(a, b) {
    this.aendern(a); this.aendern(b);
    const d = this.diplo(a, b);
    Object.assign(d, { krieg: false, frieden_seit: this.t, auto_vorschlag: null });
    this.beziehungEreignis(a, b, 'frieden');
    this.markiere('d' + this.diploSchluessel(a, b));
    for (const x of [a, b]) this.meldung(x, `Frieden zwischen ${this.z.voelker[a].name} und ${this.z.voelker[b].name}!`, { art: 'frieden', wichtig: true });
    // Einheiten verlassen fremdes Gebiet
    for (const e of this.alleEinheiten()) {
      const bes = this.besitzer(e.feld);
      if ((e.volk === a && bes === b) || (e.volk === b && bes === a)) if (!this.ignoriertGrenzen(EINHEIT[e.typ]) && !this.darfBetreten(e.volk, bes)) this.einheitHeimschicken(e);
    }
    delete this._raten[a]; delete this._raten[b];
  },

  angebotEntfernen(a) { delete this.z.angebote[a.id]; this.markiere('a' + a.id); },

  befehl_angebot_zurueckziehen(v, b) {
    const a = this.z.angebote[b.id];
    pruefe(a && a.von === v.id, 'Das ist nicht dein Angebot.');
    this.angebotEntfernen(a);
  },

  // ---------- Tausch ----------
  tauschPruefen(geber, teil, gegen) {
    const t = teil || {};
    if (t.gold) { pruefe(Number.isFinite(t.gold) && t.gold > 0 && t.gold <= 1e7, 'Ungültige Goldmenge.'); pruefe(geber.gold >= t.gold, `${geber.name} hat nicht genug Gold.`); }
    for (const [gut, n] of Object.entries(t.lager || {})) {
      pruefe(LAGERGUETER.includes(gut) && Number.isFinite(n) && n > 0 && n <= 1e6, 'Ungültige Ware.');
      pruefe((geber.lager?.[gut] || 0) >= n, `${geber.name} hat nicht genug ${LAGER_NAMEN[gut]}.`);
    }
    for (const l of t.luxus || []) {
      pruefe(ROHSTOFF_NACH_ID[l]?.art === 'luxus', 'Ungültiges Luxusgut.');
      pruefe((this.luxusBestand(geber)[l] || 0) >= 1, `${geber.name} besitzt ${ROHSTOFF_NACH_ID[l].name} nicht.`);
    }
    if (t.karte) pruefe(this.hatOption(geber, 'karten_tausch'), `Kartentausch erfordert die Forschung "${this.forschungsName(FREIGESCHALTET_DURCH['option:karten_tausch'])}".`);
    if (t.staedte?.length) this.stadtTauschPruefen(geber, t.staedte, gegen);
  },
  /** Dürfen diese Städte von geber an empfaenger gehen? (empfaenger kann beim Angebot fehlen) */
  stadtTauschPruefen(geber, ids, empfaenger) {
    pruefe(ids.length <= STADT_TAUSCH_MAX, `Höchstens ${STADT_TAUSCH_MAX} Städte je Seite.`);
    pruefe(geber.art === 'spieler', `${geber.name} gibt keine Städte ab – Städte tauschen nur Spieler untereinander.`);
    if (empfaenger) {
      pruefe(empfaenger.art === 'spieler', `${empfaenger.name} nimmt keine Städte an – Städte tauschen nur Spieler untereinander.`);
      pruefe(this.staedteVon(empfaenger.id).length + ids.length <= MAX_STAEDTE, `${empfaenger.name} hätte dann mehr als ${MAX_STAEDTE} Städte.`);
    }
    for (const id of ids) {
      const st = this.z.staedte[id];
      pruefe(st && st.volk === geber.id, `${st ? st.name : 'Diese Stadt'} gehört nicht (mehr) ${geber.name}.`);
      pruefe(!st.hauptstadt, `${st.name} ist die Hauptstadt von ${geber.name} – die Hauptstadt kann man nicht abgeben.`);
    }
  },

  /**
   * Was bei der Übergabe der Stadt s an Volk vid verschwindet oder herabgestuft wird, weil vid es noch nicht erforscht hat
   * (Gebäude, Distrikte samt ihrer Gebäude, Weltwunder, Feldverbesserungen und Wege im Stadtgebiet). Ändert nichts.
   */
  stadtUebergabePlan(s, vid) {
    const v = this.z.voelker[vid];
    const frei = (art, id) => this.freigeschaltet(v, art, id);
    const plan = { gebaeude: [], herab: [], distrikte: [], wunder: [], felder: [] };
    // Distrikte zuerst: Ihre Gebäude fallen mit weg
    const distriktWeg = new Set(Object.keys(s.distrikte || {}).filter((d) => !frei('distrikt', d)));
    plan.distrikte = [...distriktWeg];
    const bleibt = new Set();
    for (const gid of Object.keys(s.gebaeude || {})) {
      if (gid === 'palast') { plan.gebaeude.push(gid); continue; }
      if (distriktWeg.has(DISTRIKT_VON_GEBAEUDE[gid])) { plan.gebaeude.push(gid); continue; }
      if (frei('gebaeude', gid)) { bleibt.add(gid); continue; }
      // auf die Vorstufe herabstufen, die der Empfänger kennt (z. B. Fabrik -> Manufaktur)
      let alt = GEBAEUDE_NACH_ID[gid]?.ersetzt;
      while (alt && !frei('gebaeude', alt)) alt = GEBAEUDE_NACH_ID[alt]?.ersetzt;
      if (alt && !s.gebaeude[alt] && !distriktWeg.has(DISTRIKT_VON_GEBAEUDE[alt])) { plan.herab.push([gid, alt]); bleibt.add(alt); } else plan.gebaeude.push(gid);
    }
    // Gebäude, deren Voraussetzung wegfällt, fallen ebenfalls weg (z. B. Universität ohne Bibliothek)
    for (let n = true; n;) {
      n = false;
      for (const gid of [...bleibt]) if ((GEBAEUDE_NACH_ID[gid]?.benoetigt || []).some((x) => !bleibt.has(x))) {
        bleibt.delete(gid); n = true;
        const h = plan.herab.findIndex(([, a]) => a === gid);
        if (h >= 0) plan.gebaeude.push(plan.herab.splice(h, 1)[0][0]); else plan.gebaeude.push(gid);
      }
    }
    for (const [wid, w] of Object.entries(this.z.wunder)) if (w.stadt === s.id && w.fertig && !frei('wunder', wid)) plan.wunder.push(wid);
    // Feldverbesserungen, Wege und Brücken: auf die beste bekannte Stufe derselben Kette, sonst entfernen
    const bestes = (id) => {
      const vb = VERBESSERUNG[id]; if (!vb) return null;
      const l = VERBESSERUNGEN.filter((x) => x.kette === vb.kette && (x.schicht || 'feld') === (vb.schicht || 'feld') && (x.stufe || 0) < (vb.stufe || 0) && frei('verbesserung', x.id));
      return l.sort((a, b) => (b.stufe || 0) - (a.stufe || 0))[0]?.id || null;
    };
    for (const i of s.gebiet || []) {
      const f = this.z.felder[i]; if (!f) continue;
      const patch = {};
      if (f.v && !frei('verbesserung', f.v)) { patch.v = bestes(f.v); if (!patch.v) patch.pl = null; }
      if (f.w && !frei('verbesserung', f.w)) patch.w = bestes(f.w);
      if (f.br && VERBESSERUNG.bruecke && !frei('verbesserung', 'bruecke')) patch.br = null;
      if (Object.keys(patch).length) plan.felder.push([i, patch, { v: f.v, w: f.w, br: f.br }]);
    }
    return plan;
  },

  /** Lesbare Liste der Verluste (für Angebot und Meldungen). */
  stadtUebergabeText(plan) {
    const n = [];
    for (const g of plan.gebaeude) if (g !== 'palast') n.push(GEBAEUDE_NACH_ID[g]?.name || g);
    for (const [g, a] of plan.herab) n.push(`${GEBAEUDE_NACH_ID[g]?.name || g} → ${GEBAEUDE_NACH_ID[a]?.name || a}`);
    for (const d of plan.distrikte) n.push(`Distrikt ${DISTRIKT[d]?.name || d}`);
    for (const w of plan.wunder) n.push(`Weltwunder ${WUNDER_NACH_ID[w]?.name || w}`);
    const vb = {};
    for (const [, p, alt] of plan.felder) for (const k of ['v', 'w']) if (k in p && alt[k]) { const x = VERBESSERUNG[alt[k]]?.name || alt[k]; vb[x] = (vb[x] || 0) + 1; }
    for (const [x, m] of Object.entries(vb)) n.push(m > 1 ? `${x} (${m}×)` : x);
    return n;
  },

  /** Übergibt Stadt s friedlich an Volk vid (Tausch). Alles, was vid noch nicht erforscht hat, verschwindet oder wird herabgestuft. */
  stadtUebergeben(s, vid) {
    const alt = s.volk, va = this.z.voelker[alt], vn = this.z.voelker[vid];
    const plan = this.stadtUebergabePlan(s, vid);
    this.aendern(alt); this.aendern(vid);
    // laufende Bauaufträge abbrechen und dem bisherigen Besitzer erstatten
    for (const b of s.bau || []) {
      if (b.art === 'wunder') this.wunderBaustelleWeg?.(b);
      if (b.art === 'distrikt' && b.feld != null && this.z.felder[b.feld]?.db === b.id) this.setzeFeld(b.feld, { db: null });
      if (b.bezahlt) this.erstatte(va, b.bezahlt, 1);
    }
    s.bau = []; s.schlange = []; s.manuell = false;
    for (const g of plan.gebaeude) delete s.gebaeude[g];
    for (const [g, a] of plan.herab) { delete s.gebaeude[g]; s.gebaeude[a] = 1; }
    for (const d of plan.distrikte) {
      const x = s.distrikte[d];
      if (x?.feld != null) this.setzeFeld(x.feld, { d: null, pl: null });
      delete s.distrikte[d];
    }
    for (const w of plan.wunder) {
      for (const i of s.gebiet || []) if (this.z.felder[i]?.wu === w) this.setzeFeld(i, { wu: null });
      delete this.z.wunder[w]; this.markiere('w' + w);
    }
    for (const [i, p] of plan.felder) this.setzeFeld(i, p);
    for (const [wid, w] of Object.entries(this.z.wunder)) if (w.stadt === s.id) { w.volk = vid; this.markiere('w' + wid); }
    // Handelsrouten von und zu der Stadt enden, fremde Einheiten verlassen das Gebiet, Spione des Empfängers kehren heim
    for (const x of this.alleEinheiten()) if (x.route && (x.route.von === s.id || x.route.nach === s.id)) this.routeBeenden(x, `Die Handelsroute endet, weil ${s.name} den Besitzer gewechselt hat.`);
    const gebiet = new Set(s.gebiet);
    for (const x of this.alleEinheiten()) if (x.volk === alt && gebiet.has(x.feld) && !x.in) this.einheitHeimschicken(x);
    for (const x of this.alleEinheiten()) if (x.in === VERDECKT && x.volk === vid && x.spion?.stadt === s.id && x.spion.phase !== 'heim') this.spionHeimschicken?.(x);
    s.volk = vid;
    s.hauptstadt = false;
    this.positionenNeu();
    this.listenNeu();
    this.autoBewirtschaften?.(s);
    this.markiere('s' + s.id);
    for (const i of s.gebiet || []) this.markiere('f' + i);
    this.erkunde?.(vid, s.feld, 3);
    delete this._raten[alt]; delete this._raten[vid];
    const verlust = this.stadtUebergabeText(plan);
    this.meldung(vid, `${s.name} gehört jetzt dir (von ${va.name}).` + (verlust.length ? ` Was du noch nicht erforscht hast, ist verschwunden: ${verlust.join(', ')}.` : ''), { art: 'diplomatie', feld: s.feld, wichtig: true });
    this.meldung(alt, `${s.name} gehört jetzt ${vn.name}.`, { art: 'diplomatie', feld: s.feld });
    return plan;
  },

  befehl_tausch_angebot(v, b) {
    const o = this.z.voelker[b.an];
    pruefe(o && o.id !== v.id && o.art !== 'barbar' && o.art !== 'tiere', 'Unbekanntes Volk.');
    pruefe(this.kennt(v.id, o.id), 'Du kennst dieses Volk noch nicht.');
    pruefe(this.hatOption(v, 'tausch'), `Tauschangebote erfordern die Forschung "${this.forschungsName(FREIGESCHALTET_DURCH['option:tausch'])}".`);
    pruefe(!this.imKrieg(v.id, o.id), 'Im Krieg wird nicht gehandelt.');
    pruefe(!this.hatEmbargo(v.id, o.id), 'Wegen eines Embargos gibt es keinen Handel mit diesem Volk.');
    const gibt = this.tauschSaeubern(b.gibt), will = this.tauschSaeubern(b.will);
    pruefe(this.tauschLeer(gibt) === false || this.tauschLeer(will) === false, 'Das Angebot ist leer.');
    this.tauschPruefen(v, gibt, o);
    // Geforderte Städte: müssen dem anderen gehören und abgebbar sein (seine Vorräte prüft erst die Annahme)
    if (will.staedte?.length) this.stadtTauschPruefen(o, will.staedte, v);
    const id = this.neueId();
    this.z.angebote[id] = { id, von: v.id, an: o.id, art: 'tausch', gibt, will, t: this.t };
    this.markiere('a' + id);
    this.meldung(o.id, `${v.name} schlägt einen Tausch vor.`, { art: 'handel', wichtig: true });
    if (o.art !== 'spieler') this.kiAngebotPruefen?.(this.z.angebote[id], o.id);
    return { angebot: id };
  },
  tauschSaeubern(t) {
    t = t && typeof t === 'object' ? t : {};
    const r = {};
    if (t.gold) r.gold = Math.floor(+t.gold);
    if (t.lager && typeof t.lager === 'object') { r.lager = {}; for (const [k, n] of Object.entries(t.lager)) if (+n > 0) r.lager[k] = Math.floor(+n); }
    if (Array.isArray(t.luxus)) r.luxus = [...new Set(t.luxus.filter((x) => typeof x === 'string'))].slice(0, 10);
    if (t.karte) r.karte = true;
    if (Array.isArray(t.staedte)) { const l = [...new Set(t.staedte.map((x) => x | 0).filter((x) => x > 0))].slice(0, STADT_TAUSCH_MAX + 1); if (l.length) r.staedte = l; }
    return r;
  },
  tauschLeer(t) { return !t.gold && !Object.keys(t.lager || {}).length && !(t.luxus || []).length && !t.karte && !(t.staedte || []).length; },

  tauschAusfuehren(a) {
    const von = this.z.voelker[a.von], an = this.z.voelker[a.an];
    pruefe(!this.imKrieg(von.id, an.id), 'Im Krieg wird nicht gehandelt.');
    pruefe(!this.hatEmbargo(von.id, an.id), 'Wegen eines Embargos gibt es keinen Handel.');
    this.tauschPruefen(von, a.gibt, an); this.tauschPruefen(an, a.will, von);
    const netto = (a.gibt?.staedte || []).length - (a.will?.staedte || []).length;
    pruefe(this.staedteVon(an.id).length + netto <= MAX_STAEDTE && this.staedteVon(von.id).length - netto <= MAX_STAEDTE, `Nach dem Tausch hätte jemand mehr als ${MAX_STAEDTE} Städte.`);
    this.aendern(von.id); this.aendern(an.id);
    const uebertrage = (g, n, t) => {
      if (t.gold) { g.gold -= t.gold; n.gold += t.gold; }
      for (const [gut, x] of Object.entries(t.lager || {})) { g.lager[gut] -= x; n.lager[gut] = (n.lager[gut] || 0) + x; }
      for (const l of t.luxus || []) { (g.luxus_abgabe ||= []).push({ id: l, bis: this.t + 2 * TAG }); (n.luxus_handel ||= []).push({ id: l, bis: this.t + 2 * TAG, von: g.id }); this.ablaufPlanen(g.id, this.t + 2 * TAG); this.ablaufPlanen(n.id, this.t + 2 * TAG); }
      if (t.karte) { const ng = this.nebel(g.id), nn = this.nebel(n.id); for (let i = 0; i < ng.length; i++) nn[i] |= ng[i]; this.z.nebel[n.id] = null; this.markiere('n' + n.id); (this._volleKarte ||= new Set()).add(n.id); }
      for (const sid of t.staedte || []) this.stadtUebergeben(this.z.staedte[sid], n.id);
    };
    uebertrage(von, an, a.gibt || {});
    uebertrage(an, von, a.will || {});
    delete this._raten[von.id]; delete this._raten[an.id];
  },

  /** Tribut fordern (nur von KI und Stadtstaaten): Sie zahlen, wenn du militärisch deutlich stärker bist. */
  befehl_tribut_fordern(v, b) {
    const o = this.z.voelker[b.an];
    pruefe(o && (o.art === 'ki' || o.art === 'stadtstaat'), 'Tribut kann man nur von KI-Völkern und Stadtstaaten fordern.');
    pruefe(this.kennt(v.id, o.id), 'Du kennst dieses Volk noch nicht.');
    pruefe(this.hatOption(v, 'tribut'), `Dafür fehlt die Forschung "${this.forschungsName(FREIGESCHALTET_DURCH['option:tribut'])}".`);
    pruefe(!this.imKrieg(v.id, o.id), 'Im Krieg geht das nicht.');
    const g = this.z.global;
    pruefe(!(g.tribute || []).some((t) => t.von === o.id && t.an === v.id && t.bis > this.t), 'Sie zahlen dir schon Tribut.');
    const ich = this.militaerStaerke(v.id), sie = this.militaerStaerke(o.id);
    this.kiKraenkung?.(o.id, v.id, 5);
    if (ich < sie * 1.5 + 30) { this.meldung(v.id, `${o.name} lehnt ab: "Eure Armee beeindruckt uns nicht."`, { art: 'diplomatie' }); return { angenommen: false }; }
    const gold = Math.max(3, Math.round(this.raten(o.id).einnahmen * 0.2));
    this.aendern(v.id); this.aendern(o.id);
    (g.tribute ||= []).push({ von: o.id, an: v.id, gold, bis: this.t + TAG });
    this.beziehungEreignis(o.id, v.id, 'tribut');
    this.ablaufPlanen(o.id, this.t + TAG); this.ablaufPlanen(v.id, this.t + TAG);
    this.markiere('g');
    delete this._raten[v.id]; delete this._raten[o.id];
    this.meldung(v.id, `${o.name} zahlt dir 24 Stunden lang ${gold} Gold pro Stunde Tribut. Beliebt macht dich das nicht.`, { art: 'diplomatie' });
    return { angenommen: true, gold };
  },

  militaerStaerke(vid) {
    let s = 0;
    for (const e of this.einheitenVon(vid)) { const d = EINHEIT[e.typ]; if (d && istMilitaer(d)) s += (Math.max(d.staerke, d.fern || 0) + this.formationBonus(e)) * this.formationGroesse(e); }
    return s;
  },

  // ---------- Stadtstaaten ----------
  befehl_stadtstaat_geschenk(v, b) {
    const ss = this.z.voelker[b.stadtstaat];
    pruefe(ss && ss.art === 'stadtstaat', 'Das ist kein Stadtstaat.');
    pruefe(this.kennt(v.id, ss.id), 'Du kennst diesen Stadtstaat noch nicht.');
    pruefe(!this.imKrieg(v.id, ss.id), 'Im Krieg nimmt der Stadtstaat keine Geschenke an.');
    pruefe(this.staedteVon(ss.id).length > 0, `${ss.name} hat keine Stadt mehr und kann keine Geschenke annehmen.`);
    const gold = Math.floor(+b.gold);
    pruefe(gold >= 25 && gold <= 100000, 'Ein Geschenk muss mindestens 25 Gold sein.');
    pruefe(v.gold >= gold, 'Du hast nicht genug Gold.');
    this.aendern(v.id);
    v.gold -= gold;
    ss.einfluss = ss.einfluss || {};
    const vorher = ss.einfluss[v.id] || 0;
    const neu = Math.min(150, vorher + gold / STADTSTAAT.goldJeEinfluss);
    ss.einfluss[v.id] = neu;
    if (vorher < STADTSTAAT.freund && neu >= STADTSTAAT.freund) this.meldung(v.id, `${ss.name} ist jetzt mit dir befreundet und gewährt dir seinen Bonus.`, { art: 'diplomatie', wichtig: true });
    if (neu >= STADTSTAAT.verbuendet && this.hatOption(v, 'stadtstaat_buendnis')) {
      const best = Object.entries(ss.einfluss).sort((x, y) => y[1] - x[1])[0];
      if (+best[0] === v.id && ss.verbuendet !== v.id) {
        if (ss.verbuendet) { this.aendern(ss.verbuendet); this.meldung(ss.verbuendet, `${ss.name} hat sich ${v.name} angeschlossen.`, { art: 'diplomatie' }); delete this._raten[ss.verbuendet]; }
        ss.verbuendet = v.id;
        this.meldung(v.id, `${ss.name} ist jetzt dein Verbündeter: zusätzlicher Bonus und geteilte Sicht.`, { art: 'diplomatie', wichtig: true });
      }
    } else if (neu >= STADTSTAAT.verbuendet && !this.hatOption(v, 'stadtstaat_buendnis')) {
      this.meldung(v.id, `Für ein Bündnis mit ${ss.name} fehlt dir noch die Forschung "${this.forschungsName(FREIGESCHALTET_DURCH['option:stadtstaat_buendnis'])}".`, { art: 'diplomatie' });
    }
    this.markiere('v' + ss.id);
    delete this._raten[v.id];
    this.diploTimer();
    return { einfluss: neu };
  },

  // ---------- Handelsrouten ----------
  routenKapazitaet(v) {
    let n = 1 + (this.raten(v.id).boni.handelsrouten || 0) + this.abkommenRouten(v.id);
    for (const s of this.staedteVon(v.id)) n += this.gebaeudeSumme(s, 'handelsrouten');
    return n;
  },
  aktiveRouten(vid) { return this.alleEinheiten().filter((e) => e.volk === vid && e.route); },

  befehl_handelsroute(v, b) {
    const e = this.eigeneEinheit(v, b.einheit);
    const d = EINHEIT[e.typ];
    pruefe(d.faehigkeiten?.includes('handel'), 'Nur Karawanen und Handelsschiffe können Handelsrouten einrichten.');
    this.pruefeNichtEingeschifft(e, 'Handelsrouten einrichten');
    const ziel = this.z.staedte[b.stadt];
    pruefe(ziel, 'Unbekannte Stadt.');
    pruefe(this.aktiveRouten(v.id).filter((x) => x.id !== e.id).length < this.routenKapazitaet(v), `Du kannst höchstens ${this.routenKapazitaet(v)} Handelsrouten gleichzeitig betreiben (Märkte, Häfen und Forschung erhöhen das).`);
    pruefe(ziel.volk === v.id || !this.imKrieg(v.id, ziel.volk), 'Mit Kriegsgegnern wird nicht gehandelt.');
    pruefe(ziel.volk === v.id || !this.hatEmbargo(v.id, ziel.volk), 'Wegen eines Embargos gibt es keinen Handel mit diesem Volk.');
    const heim = this.staedteVon(v.id).filter((s) => s.id !== ziel.id).sort((a, c) => abstand(a.feld, e.feld) - abstand(c.feld, e.feld))[0];
    pruefe(heim, 'Du brauchst eine eigene Heimatstadt (eine andere als das Ziel).');
    pruefe(abstand(heim.feld, ziel.feld) <= HANDELSROUTE_MAX_FELDER, `Das Ziel ist zu weit weg (höchstens ${HANDELSROUTE_MAX_FELDER} Felder).`);
    const vor = e.route;
    e.route = { von: heim.id, nach: ziel.id, aktiv: false, richtung: 'hin', start: e.feld };
    if (!this.routeNeuPlanen(e, true)) { e.route = vor; pruefe(false, 'Es gibt keinen Weg zur Zielstadt (Händler ignorieren Grenzen, aber Wasser und Gelände können den Weg versperren).'); }
    e.route.felder = e.pfad.map((p) => p.f);   // Weg der ersten Reise: Hier entsteht bei Einrichtung der Route eine Straße
    this.markiere('e' + e.id);
    return { ankunft: e.pfad[e.pfad.length - 1]?.t };
  },

  /** Wie in Civ 6: Eine eingerichtete Handelsroute legt auf ihrem Weg automatisch einen Pfad/eine Straße an (auch in fremdem Land: Straßen nützen allen). */
  routeWegeBauen(e, r) {
    const v = this.z.voelker[e.volk];
    if (!v || !r.felder?.length || EINHEIT[e.typ]?.klasse === 'see_zivil' || (EINHEIT[e.typ]?.faehigkeiten || []).includes('see_arbeiten')) return;
    const wid = ['pflasterstrasse', 'strasse', 'pfad'].find((id) => VERBESSERUNG[id] && this.freigeschaltet(v, 'verbesserung', id));
    if (!wid) return;
    const k = karte();
    let n = 0;
    for (const i of r.felder) {
      if (GELAENDE[k.gelaende[i]].wasser || this.stadtAuf(i)) continue;
      const bes = this.besitzer(i);
      if (bes != null && bes !== e.volk && this.imKrieg(e.volk, bes)) continue;   // Straßen nützen allen, nur im Feindesland wird nicht gebaut
      const alt = this.z.felder[i]?.w;
      if (alt && (alt === wid || VERBESSERUNG[alt]?.stufe >= VERBESSERUNG[wid].stufe)) continue;
      this.verbesserungSetzen(i, wid, { ohneVerbindung: true });
      n++;
    }
    // Die Straße verbindet genau die Felder, über die die Karawane gelaufen ist (und nicht ihre Nachbarn)
    const kette = [r.start, ...r.felder].filter((x) => x != null);
    for (let q = 1; q < kette.length; q++) this.wegVerbinden(kette[q - 1], kette[q]);
    delete r.felder;
    if (n) this.meldung(e.volk, `Die Handelsroute hat auf ihrem Weg ${n === 1 ? 'ein Feld' : n + ' Felder'} mit ${VERBESSERUNG[wid].name} ausgebaut.`, { art: 'bau', feld: e.feld });
  },

  routeNeuPlanen(e, still = false) {
    const r = e.route; if (!r) return false;
    const ziel = this.z.staedte[r.richtung === 'hin' ? r.nach : r.von];
    if (!ziel) { this.routeBeenden(e, 'Die Handelsroute endet, weil die Stadt nicht mehr existiert.'); return false; }
    const d = EINHEIT[e.typ];
    const nachbar = this.stadtAuf(ziel.feld) && ziel.volk !== e.volk;
    const pfad = this.planeWeg(e, ziel.feld, { nachbar });
    if (!pfad || (!pfad.length && e.feld !== ziel.feld && abstand(e.feld, ziel.feld) > 1)) {
      if (!still) this.routeBeenden(e, `${d.name}: Der Weg der Handelsroute ist blockiert, die Route endet.`);
      return false;
    }
    e.pfad = pfad;
    if (!pfad.length) this.routeAnkunft(e);
    this.markiere('e' + e.id);
    return true;
  },

  routeAnkunft(e) {
    const r = e.route;
    if (!r.aktiv && r.richtung === 'hin') {
      const v = this.z.voelker[e.volk];
      this.aendern(e.volk);
      const ziel = this.z.staedte[r.nach];
      if (ziel && ziel.volk !== e.volk) this.aendern(ziel.volk);
      r.aktiv = true;
      this.routeWegeBauen(e, r);
      this.meldung(e.volk, `Handelsroute nach ${ziel?.name} eingerichtet: +${this.routenWert(r, e)} Gold pro Stunde.`, { art: 'handel', feld: e.feld, wichtig: true });
      if (ziel && ziel.volk !== e.volk) this.meldung(ziel.volk, `${v.name} hat eine Handelsroute zu ${ziel.name} eingerichtet. Du verdienst mit.`, { art: 'handel' });
      if (ziel) { delete this._raten[ziel.volk]; }
      delete this._raten[e.volk];
    }
    r.richtung = r.richtung === 'hin' ? 'zurueck' : 'hin';
    this.routeNeuPlanen(e);
  },

  routeBeenden(e, text) {
    if (!e.route) return;
    const r = e.route;
    if (r.aktiv) { this.aendern(e.volk); const z = this.z.staedte[r.nach]; if (z) { this.aendern(z.volk); delete this._raten[z.volk]; } delete this._raten[e.volk]; }
    e.route = null; e.pfad = [];
    this.markiere('e' + e.id);
    if (text) this.meldung(e.volk, text, { art: 'handel', feld: e.feld });
  },
};
