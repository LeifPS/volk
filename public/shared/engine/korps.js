// Korps und Armeen (wie in Civ 6): Zwei gleiche Militäreinheiten verschmelzen zu einem Korps (+10 Stärke), ein Korps
// und eine dritte gleiche Einheit zu einer Armee (+17). Auf See heißen sie Flotte und Armada.
// Im Zustand: e.formation = 1 (Korps/Flotte) oder 2 (Armee/Armada); fehlt das Feld, ist es eine einzelne Einheit.
// Ein Verband zählt bei Unterhalt, Aufrüsten, Auflösen und Militärstärke als so viele Einheiten, wie in ihm stecken.
import { abstand } from '../hex.js';
import { EINHEIT, FREIGESCHALTET_DURCH, CIVIC, CIVIC_FREIGESCHALTET_DURCH } from '../daten/index.js';
import { FORMATION } from '../daten/spionage.js';
import { pruefe } from './spiel.js';
import { bereichVon, istMilitaer } from './einheiten.js';

export const korps = {
  /** 0 = einzeln, 1 = Korps/Flotte, 2 = Armee/Armada. */
  formationStufe(e) { return e?.formation || 0; },
  /** Wie viele Einheiten stecken im Verband (1 bis 3)? */
  formationGroesse(e) { return 1 + (e?.formation || 0); },
  /** Name des Verbands ("Korps", "Flotte", ...) oder ''. */
  formationName(e) {
    const st = FORMATION.stufen[e?.formation || 0]; if (!st) return '';
    const b = bereichVon(EINHEIT[e.typ]);
    return b === 'see' ? st.see : b === 'luft' ? st.luft : st.land;
  },
  /** Kampfbonus des Verbands. */
  formationBonus(e) { return FORMATION.stufen[e?.formation || 0]?.bonus || 0; },
  /** Höchste Stufe, die das Volk bilden darf (0, 1 oder 2). */
  formationMax(v) {
    if (!v) return 0;
    if (this.hatOption(v, FORMATION.stufen[2].option)) return 2;
    if (this.hatOption(v, FORMATION.stufen[1].option)) return 1;
    return 0;
  },
  /** Darf diese Einheitenart Verbände bilden? Land- und Seekampfeinheiten und Kampfflugzeuge (Staffel/Geschwader), keine Raketen und keine Raumschiffe. */
  formationMoeglich(d) {
    if (!d || d.faehigkeiten?.includes('raumschiff')) return false;
    const b = bereichVon(d);
    if (b === 'luft') return ['jaeger', 'bomber'].includes(d.klasse);
    return istMilitaer(d) && (b === 'land' || b === 'see');
  },

  /** "die Forschung "X"" oder "das Civic "Y"", je nachdem, was die Option freischaltet. */
  optionQuelle(id) {
    const f = FREIGESCHALTET_DURCH['option:' + id];
    if (f) return `die Forschung "${this.forschungsName(f)}"`;
    const c = CIVIC_FREIGESCHALTET_DURCH['option:' + id];
    return `das Civic "${CIVIC[c]?.name || c}"`;
  },

  /** Grund, warum Einheit b nicht in Einheit a aufgehen kann (oder null). */
  formationHindernis(v, a, b) {
    const d = EINHEIT[a.typ];
    if (!this.formationMoeglich(d)) return 'Nur Kampfeinheiten zu Land, zu Wasser und in der Luft können Verbände bilden (keine Raketen).';
    const max = this.formationMax(v);
    if (!max) return `Korps, Flotten und Staffeln erfordern ${this.optionQuelle('korps')}.`;
    if (!b || b.volk !== v.id || b.id === a.id) return 'Wähle eine eigene Einheit daneben.';
    if (b.typ !== a.typ) return `Nur gleiche Einheiten können sich zusammenschließen (${d.name} mit ${d.name}).`;
    if (abstand(a.feld, b.feld) > 1) return 'Die Einheiten müssen nebeneinander stehen.';
    const neu = this.formationStufe(a) + this.formationStufe(b) + 1;
    if (neu > 2) return 'Mehr als drei Einheiten gehen nicht in einen Verband (Armee bzw. Armada ist die größte Stufe).';
    if (neu > max) return `Armeen, Armadas und Geschwader erfordern ${this.optionQuelle('armee')}.`;
    for (const x of [a, b]) {
      if (x.in) return 'Verladene Einheiten können sich nicht zusammenschließen.';
      if (x.pfad?.length) return 'Die Einheiten dürfen nicht unterwegs sein.';
      if (x.umruestung) return 'Eine der Einheiten wird gerade aufgerüstet.';
      if (this.eingeschifft(x)) return 'Eingeschiffte Einheiten können sich nicht zusammenschließen.';
    }
    return null;
  },

  /** Befehl: Einheit `ziel` geht in Einheit `einheit` auf (die bleibt auf ihrem Feld stehen). */
  befehl_formation(v, b) {
    const a = this.eigeneEinheit(v, b.einheit);
    const x = this.z.einheiten[b.ziel];
    pruefe(x && x.volk === v.id, 'Wähle eine eigene Einheit daneben.');
    this.pruefeBereit(x);
    const h = this.formationHindernis(v, a, x);
    pruefe(!h, h);
    return { formation: this.formationBilden(a, x).formation };
  },

  /** Verschmilzt x in a: Lebenspunkte gemittelt, Erfahrung und Beförderungen der erfahreneren Einheit. */
  formationBilden(a, x) {
    this.hpAbrechnen(a); this.hpAbrechnen(x);
    const ga = this.formationGroesse(a), gx = this.formationGroesse(x);
    a.hp = Math.round((a.hp * ga + x.hp * gx) / (ga + gx) * 100) / 100;
    if ((x.befoerderungen?.length || 0) > (a.befoerderungen?.length || 0) || ((x.befoerderungen?.length || 0) === (a.befoerderungen?.length || 0) && (x.ep || 0) > (a.ep || 0))) {
      a.befoerderungen = [...(x.befoerderungen || [])]; a.ep = x.ep || 0;
    }
    a.formation = this.formationStufe(a) + this.formationStufe(x) + 1;
    a.abkling_bis = Math.max(a.abkling_bis || 0, x.abkling_bis || 0, this.t + FORMATION.neuordnung);
    a.modus = 'wach'; a.modus_seit = this.t; a.angriff = null;
    // Ladung (Truppen im Transportschiff, Fallschirmjäger im Flugzeug) wandert in den Verband
    for (const u of this.alleEinheiten()) if (u.in === x.id) { u.in = a.id; u.feld = a.feld; this.markiere('e' + u.id); }
    this.einheitEntfernen(x.id);
    this.markiere('e' + a.id);
    delete this._raten[a.volk];
    const d = EINHEIT[a.typ];
    this.meldung(a.volk, `${d.name}: ${a.formation === 2 ? 'Die' : 'Das'} ${this.formationName(a)} ist aufgestellt (+${this.formationBonus(a)} Kampfstärke).`, { art: 'einheit', feld: a.feld });
    return a;
  },

  /** KI: gleiche Kampfeinheiten nebeneinander zu Verbänden zusammenlegen (eine Zusammenlegung je Denkschritt). */
  kiFormationen(v) {
    const max = this.formationMax(v); if (!max) return;
    const liste = this.einheitenVon(v.id).filter((e) => this.formationMoeglich(EINHEIT[e.typ]) && !e.pfad?.length && !e.in && !e.umruestung && this.formationStufe(e) < max);
    for (const a of liste) {
      for (const x of liste) {
        if (x === a || x.typ !== a.typ || abstand(a.feld, x.feld) !== 1) continue;
        if (this.formationHindernis(v, a, x)) continue;
        // In einer Stadt soll die Garnison stehen bleiben: die Einheit außerhalb geht in die in der Stadt auf
        const [bleibt, geht] = this.stadtAuf(x.feld) ? [x, a] : [a, x];
        this.formationBilden(bleibt, geht);
        return true;
      }
    }
    return false;
  },
};
