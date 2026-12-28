// Verteiler für die großen Fenster. Die Fenster-Module werden erst beim ersten Öffnen geladen.
import { WUNDER_NACH_ID } from '../../shared/daten/index.js';
import { ROHSTOFFE } from '../../shared/daten/rohstoffe.js';

export async function forschung(id) { (await import('./forschungsbaum.js')).oeffneForschung(id); }
export async function kultur(id) { (await import('./forschungsbaum.js')).oeffneKultur(id); }
export async function regierung(reiter) { (await import('./regierung.js')).oeffneRegierung(reiter); }
export async function religion() { (await import('./religion.js')).oeffneReligion(); }
export async function spionage() { const h = await import('./hud.js'); (await import('./spionage.js')).oeffneSpionage(h.waehle, h.springe); }
export async function stadt(id, reiter) { (await import('./stadt.js')).oeffneStadt(id, reiter); }
export async function reich() { (await import('./reich.js')).oeffneReich(); }
export async function diplomatie(volkId) { (await import('./diplomatie.js')).oeffneDiplomatie(volkId); }
export async function rangliste() { (await import('./rangliste.js')).oeffneRangliste(); }
export async function lexikon(art, id) { (await import('./lexikon.js')).oeffneLexikon(art, id); }
export async function hilfe() { (await import('./hilfe.js')).oeffneHilfe(); }
export async function einstellungen() { (await import('./einstellungen.js')).oeffneEinstellungen(); }

let tutorial = null;
import('./tutorial.js').then((m) => { tutorial = m; }).catch(() => {});
/** Meldet dem Tutorial, dass der Spieler etwas getan hat. */
export function tutorialEreignis(art, daten) { tutorial?.ereignis?.(art, daten); }

export const wunderDaten = (id) => WUNDER_NACH_ID[id];
export const rohstoffDaten = (nr) => ROHSTOFFE[nr - 1];
