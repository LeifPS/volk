// Pause nach einem Angriff (Sekunden, vor Beförderungen). Hängt an der Einheitenart, nicht am Zeitalter-Tempo:
// Jede Art hat eine Grundpause, und jedes Zeitalter der Einheit macht sie 3 % kürzer – bessere Einheiten greifen öfter an.
// Unterschiede innerhalb eines Zeitalters (z. B. Rammbock schwerfälliger als Krieger) bleiben über das Verhältnis zur
// alten Datenpause erhalten, gedeckelt auf 0,8 bis 1,25.
import { EINHEIT } from './daten/index.js';

export const ABKLING_BASIS = {
  reiter: 120, jaeger: 120, bomber: 120,
  nahkampf: 150, fernkampf: 150, flak: 150, spaeher: 150,
  see_nah: 200, see_fern: 200, u_boot: 200,
  belagerung: 240,
};
export const ABKLING_JE_ZEITALTER = 0.03;

let schnitt = null; // Zeitalter -> mittlere alte Datenpause der Kampfeinheiten
function schnittJeZeitalter() {
  if (schnitt) return schnitt;
  const summe = {}, n = {};
  for (const d of Object.values(EINHEIT)) {
    if (!ABKLING_BASIS[d.klasse] || !(d.abklingzeit > 0) || d.id === 'raubtier') continue;
    const z = d.zeitalter || 0; summe[z] = (summe[z] || 0) + d.abklingzeit; n[z] = (n[z] || 0) + 1;
  }
  schnitt = {}; for (const z in summe) schnitt[z] = summe[z] / n[z];
  return schnitt;
}

/** Pause in Sekunden für einen Einheitentyp (Daten-Eintrag). Arten ohne Grundpause (Raketen, Atom, Tiere) behalten ihren Datenwert. */
export function abklingSekunden(d) {
  if (!d || !(d.abklingzeit > 0)) return 0;
  const basis = ABKLING_BASIS[d.klasse];
  if (!basis || d.id === 'raubtier') return d.abklingzeit;
  const z = d.zeitalter || 0;
  const verh = Math.max(0.8, Math.min(1.25, d.abklingzeit / (schnittJeZeitalter()[z] || d.abklingzeit)));
  return Math.round(basis * verh * Math.max(0.5, 1 - ABKLING_JE_ZEITALTER * z));
}
