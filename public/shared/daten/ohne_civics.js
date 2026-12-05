// Solange der Kulturbaum aus dem Spiel ist (FUNKTIONEN.civics in regeln.js), wandern die Boni der Civics an thematisch passende
// Forschungen im gleichen Zeitalter (Korps und Armeen ebenso). Regierungen und Politikkarten fallen ersatzlos weg.
// Deterministisch: gleiche Daten ergeben immer dieselbe Zuordnung. Wird am Ende von index.js aufgerufen.
import { FUNKTIONEN } from '../regeln.js';

/** Bonus-ID -> bevorzugte Forschungszweige (der erste vorhandene im Zeitalter gewinnt). */
const ZWEIG = {
  wissenschaft_prozent: ['wissen'],
  kultur_prozent: ['staat', 'wissen'], zufriedenheit: ['staat'], einfluss_prozent: ['staat'], grenzwachstum_prozent: ['staat'],
  kultur_je_distrikt: ['staat', 'wissen'], spione: ['staat', 'militaer'],
  nahrung_prozent: ['wirtschaft'], gold_prozent: ['wirtschaft'], handelsrouten: ['wirtschaft', 'see'], handel_gold_prozent: ['wirtschaft'],
  arbeiter_tempo: ['wirtschaft', 'industrie'],
  produktion_prozent: ['industrie', 'wirtschaft'], gebaeude_bauzeit_prozent: ['industrie', 'wirtschaft'], wunder_bauzeit_prozent: ['industrie', 'staat'],
  distrikt_bauzeit_prozent: ['industrie', 'wirtschaft'],
  heilung_prozent: ['militaer'], erfahrung_prozent: ['militaer'], pluendern_prozent: ['militaer'], stadt_staerke: ['militaer', 'staat'],
  stadt_hp: ['militaer', 'staat'], tempo_land: ['militaer', 'wirtschaft'],
  tempo_see: ['see'], sicht: ['see', 'militaer'],
};

/** Civic-ID -> Forschungs-ID, an die ihre Boni gewandert sind (für Lexikon/Tests). */
export const CIVIC_ZU_FORSCHUNG = Object.create(null);

export function civicsAusblenden({ CIVICS, FORSCHUNGEN, FREIGESCHALTET_DURCH, EUREKAS_FORSCHUNG }) {
  if (FUNKTIONEN.civics) return;
  // Eurekas, die eine Civic, Regierung oder Politikkarten verlangen, sind nicht mehr erreichbar
  for (const [id, e] of Object.entries(EUREKAS_FORSCHUNG || {})) if (['civic', 'regierung', 'karten'].includes(e?.bed?.art)) delete EUREKAS_FORSCHUNG[id];
  const last = new Map(FORSCHUNGEN.map((f) => [f.id, 0]));
  const ziel = (zeitalter, zweige) => {
    for (const dz of [0, 1, -1, 2, -2]) {
      const imZ = FORSCHUNGEN.filter((f) => f.zeitalter === zeitalter + dz && !f.wiederholbar);
      if (!imZ.length) continue;
      for (const zw of [...zweige, null]) {
        const kand = imZ.filter((f) => !zw || f.zweig === zw);
        if (!kand.length) continue;
        kand.sort((a, b) => last.get(a.id) - last.get(b.id) || a.spalte - b.spalte || (a.id < b.id ? -1 : 1));
        return kand[0];
      }
    }
    return null;
  };
  for (const c of CIVICS) {
    for (const x of c.freischaltet) {
      if (x.art !== 'bonus' && x.art !== 'option') continue;
      const f = ziel(c.zeitalter, x.art === 'option' ? ['militaer'] : (ZWEIG[x.id] || ['staat']));
      if (!f) continue;
      last.set(f.id, last.get(f.id) + 1);
      CIVIC_ZU_FORSCHUNG[c.id] = f.id;
      if (x.art === 'option') {
        if (!f.freischaltet.some((y) => y.art === 'option' && y.id === x.id)) f.freischaltet.push({ art: 'option', id: x.id });
        if (!(('option:' + x.id) in FREIGESCHALTET_DURCH)) FREIGESCHALTET_DURCH['option:' + x.id] = f.id;
        continue;
      }
      const da = f.freischaltet.find((y) => y.art === 'bonus' && y.id === x.id);
      if (da) da.wert += x.wert; else f.freischaltet.push({ art: 'bonus', id: x.id, wert: x.wert });
    }
  }
}
