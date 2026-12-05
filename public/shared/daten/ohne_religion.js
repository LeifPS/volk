// Solange die Religion aus dem Spiel ist (FUNKTIONEN.religion in regeln.js), verschwindet hier alles rund um Glaube aus den
// Spieldaten: Heiligtum, seine Gebäude, religiöse Einheiten, Glaube-Boni (werden zu Kultur), Heiligtum-Politikkarten,
// Eurekas und Naturwunder-Boni fürs Heiligtum, Glaube als Lagergut. Die Daten selbst bleiben im Repo; mit dem Schalter
// auf true ist alles wie vorher. Wird am Ende von index.js aufgerufen (nachdem die Nachschlage-Tabellen stehen).
import { FUNKTIONEN } from '../regeln.js';

/** 'art:id' aller religiösen Dinge, die nicht freigeschaltet werden können, solange die Religion aus ist. */
export const RELIGIOES = new Set();

export function religionAusblenden(d) {
  if (FUNKTIONEN.religion) return;
  const { FORSCHUNGEN, CIVICS, REGIERUNGEN, POLITIKKARTEN, EINHEITEN, DISTRIKTE, GEBAEUDE_DISTRIKT, NATURWUNDER, EUREKAS_FORSCHUNG, EUREKAS_CIVIC, LAGER_NAMEN, LAGERGUETER } = d;
  RELIGIOES.add('distrikt:heiligtum');
  for (const g of GEBAEUDE_DISTRIKT.heiligtum || []) RELIGIOES.add('gebaeude:' + g);
  for (const e of EINHEITEN) if (e.faehigkeiten?.some((f) => ['missionieren', 'glaubenskampf', 'inquisition'].includes(f))) RELIGIOES.add('einheit:' + e.id);
  const weg = (x) => RELIGIOES.has(x.art + ':' + x.id);
  // Freischaltungen und Listen
  for (const f of FORSCHUNGEN) f.freischaltet = f.freischaltet.filter((x) => !weg(x));
  for (let i = EINHEITEN.length - 1; i >= 0; i--) if (RELIGIOES.has('einheit:' + EINHEITEN[i].id)) EINHEITEN.splice(i, 1);
  for (let i = DISTRIKTE.length - 1; i >= 0; i--) if (DISTRIKTE[i].id === 'heiligtum') DISTRIKTE.splice(i, 1);
  // Politikkarten rund um Glaube/Heiligtum fallen weg
  const kartenWeg = new Set(POLITIKKARTEN.filter((k) => Object.keys(k.wirkung || {}).some((w) => /glaube|heiligtum/.test(w))).map((k) => k.id));
  for (let i = POLITIKKARTEN.length - 1; i >= 0; i--) if (kartenWeg.has(POLITIKKARTEN[i].id)) POLITIKKARTEN.splice(i, 1);
  // Glaube-Boni im Kulturbaum und bei Regierungen werden zu Kultur
  for (const c of CIVICS) {
    c.freischaltet = c.freischaltet.filter((x) => !(x.art === 'politikkarte' && kartenWeg.has(x.id)) && !weg(x));
    if (!c.freischaltet.length) { c.freischaltet.push({ art: 'bonus', id: 'kultur_prozent', wert: 2 }); continue; } // nur Glaube-Kram: dafür etwas Kultur
    const gl = c.freischaltet.find((x) => x.art === 'bonus' && x.id === 'glaube_prozent');
    if (!gl) continue;
    const ku = c.freischaltet.find((x) => x.art === 'bonus' && x.id === 'kultur_prozent');
    if (ku) { ku.wert += gl.wert; c.freischaltet = c.freischaltet.filter((x) => x !== gl); } else gl.id = 'kultur_prozent';
  }
  for (const r of REGIERUNGEN) if (r.bonus?.glaube_prozent) { r.bonus.kultur_prozent = (r.bonus.kultur_prozent || 0) + r.bonus.glaube_prozent; delete r.bonus.glaube_prozent; }
  // Eurekas, die ein Heiligtum oder religiöse Einheiten verlangen
  for (const tab of [EUREKAS_FORSCHUNG, EUREKAS_CIVIC]) for (const [id, e] of Object.entries(tab)) if (e?.bed && (['pantheon', 'religion'].includes(e.bed.art) || RELIGIOES.has(e.bed.art.replace('_besitzen', '') + ':' + e.bed.id))) delete tab[id];
  for (const n of NATURWUNDER) if (n.nachbar?.heiligtum) { const w = n.nachbar.heiligtum; delete n.nachbar.heiligtum; if (!Object.keys(n.nachbar).length) n.nachbar.theater = w; } // nur Heiligtum-Bonus: dafür Theater
  delete LAGER_NAMEN.glaube;
  if (Array.isArray(LAGERGUETER)) { const i = LAGERGUETER.indexOf('glaube'); if (i >= 0) LAGERGUETER.splice(i, 1); }
}
