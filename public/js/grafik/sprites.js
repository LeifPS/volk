// Sprite-Register und Cache. Alle Sprite-Definitionen melden sich hier an.
// Kategorien: 'einheit', 'gebaeude', 'wunder', 'verbesserung', 'rohstoff', 'stadt', 'deko', 'tier', 'ui', 'forschung'
import { Pinsel } from './pixel.js';

const REGISTER = new Map();   // 'kategorie:id' -> { w, h, zeichne, umriss }
const CACHE = new Map();
/** Höchstzahl gecachter Canvas (Speicher auf dem Handy). Darüber fliegt die ältere Hälfte raus; Gebrauchtes entsteht neu. */
const CACHE_MAX = 2500;
export function cacheGroesse() { return CACHE.size; }

/**
 * Meldet ein Sprite an.
 * @param {string} kategorie
 * @param {string} id
 * @param {{w:number,h:number,zeichne:(p:Pinsel, o:{zeitalter:number, variante:number, groesse:number})=>void, umriss?:boolean|string}} def
 */
export function definiere(kategorie, id, def) {
  REGISTER.set(kategorie + ':' + id, { umriss: true, ...def });
}

export function hatSprite(kategorie, id) { return REGISTER.has(kategorie + ':' + id); }
export function alleSprites() { return [...REGISTER.keys()].map((k) => { const i = k.indexOf(':'); return { kategorie: k.slice(0, i), id: k.slice(i + 1), ...REGISTER.get(k) }; }); }

/** Erzeugt das Pixelraster (ohne Canvas; auch in Node für Tests nutzbar). */
export function pinselFuer(kategorie, id, o = {}) {
  const def = REGISTER.get(kategorie + ':' + id);
  if (!def) return null;
  // Einheiten bekommen einen unsichtbaren Rand, damit überstehende Rohre, Ruder usw. nicht abgeschnitten werden
  Pinsel.rand = kategorie === 'einheit' ? 6 : 0;
  try {
    const p = new Pinsel(def.w, def.h);
    def.zeichne(p, { zeitalter: o.zeitalter ?? 0, variante: o.variante ?? 0, groesse: o.groesse ?? 1, ...o });
    if (def.umriss) p.umriss(typeof def.umriss === 'string' ? def.umriss : undefined);
    return p;
  } finally { Pinsel.rand = 0; }
}

/** Fertiges Canvas (gecacht) für Kategorie/ID mit Spielerfarbe, Zeitalter und Variante. */
export function sprite(kategorie, id, o = {}) {
  const schluessel = `${kategorie}:${id}:${o.farbe || ''}:${o.zeitalter ?? 0}:${o.variante ?? 0}:${o.groesse ?? 1}`;
  let c = CACHE.get(schluessel);
  if (c !== undefined) return c;
  const p = pinselFuer(kategorie, id, o);
  c = p ? p.alsCanvas(o.farbe) : null;
  if (CACHE.size >= CACHE_MAX) { let n = CACHE.size >> 1; for (const k of CACHE.keys()) { CACHE.delete(k); if (--n <= 0) break; } }
  CACHE.set(schluessel, c);
  return c;
}
