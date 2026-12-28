// Alle Bilder der Oberfläche: gerenderte Modelle (Einheiten in Volksfarbe, Wunder, Rohstoffe ...) und gezeichnete Symbole.
// sprite(kategorie, id, o) liefert eine Zeichenfläche mit 128 x 128 Punkten, symbol() in ui/basis.js macht daraus ein Element.
import { GLYPH, ZU } from './glyphen.js';
import { BILDER } from './bilder_daten.js';
import { FORSCHUNG } from '../../shared/daten/index.js';

const G = 128, atlas = {}, cache = new Map(), pfade = new Map(); let geladen = null;
const url = (n) => new URL('../../daten3d/bilder_' + n + '.webp', import.meta.url).href;
/** Sammelbilder laden (vor dem ersten Fenster) */
export function bilderLaden() {
  return geladen ||= Promise.all(['einheiten', 'bauten'].map((n) => new Promise((ok) => { const b = new Image(); b.onload = async () => { try { await b.decode(); } catch { /* egal */ } atlas[n] = b; ok(); }; b.onerror = () => ok(); b.src = url(n); }))).then(() => cache.clear());
}
export const pfad = (name) => { let p = pfade.get(name); if (!p) pfade.set(name, p = new Path2D(GLYPH[name] || '')); return p; };
export const glyphVon = (kat, id) => ZU[kat]?.[id] || null;
export const glyphPfad = (kat, id) => GLYPH[glyphVon(kat, id)] || '';

// Farben der Symbole [hell, voll, dunkel]
const F = {
  gold: ['#fff0a8', '#f2c440', '#b07a14'], nahrung: ['#d9f59a', '#7ec63f', '#3f7f1c'], produktion: ['#ffd9a0', '#ee9136', '#a4511a'], wissenschaft: ['#bfeaff', '#46b2ee', '#1c6aa8'], kultur: ['#ecc8ff', '#b567e6', '#6c2f9c'], handel: ['#ffe9b0', '#e2b155', '#8f6420'],
  gruen: ['#cdf5b0', '#69c24a', '#2f7a22'], rot: ['#ffc2ac', '#e4553c', '#8e2317'], blau: ['#c6dcff', '#5a92e6', '#234f9c'], lila: ['#e2ccff', '#9a72e0', '#54359a'], grau: ['#f4f6f8', '#b9c2cc', '#6b7684'], braun: ['#eccfa4', '#a97544', '#5f3c1e'], creme: ['#fffaf0', '#efe4c8', '#b8a67e'], tuerkis: ['#c4fbf4', '#43c6bb', '#1a7a74'], orange: ['#ffdca8', '#f08a2c', '#a24a10'], stahl: ['#eef4fa', '#94a8bc', '#4d6076'], kohle: ['#a8aeb8', '#5a626e', '#2a2f38'], glut: ['#ffe2a0', '#f0702a', '#9c2410'],
};
const UI = { gold: 'gold', nahrung: 'nahrung', produktion: 'produktion', wissenschaft: 'wissenschaft', forschung: 'wissenschaft', kultur: 'kultur', handel: 'handel', holz: 'braun', stein: 'grau', marmor: 'creme', salz: 'creme', lehm: 'orange', kupfer: 'orange', zinn: 'grau', eisen: 'stahl', pferde: 'braun', salpeter: 'creme', kohle: 'kohle', oel: 'kohle', aluminium: 'grau', uran: 'gruen', elefanten: 'grau', seltene_erden: 'lila', deuterium: 'tuerkis', titan: 'stahl', helium3: 'lila', antimaterie: 'gold', zufriedenheit: 'gold', unzufrieden: 'rot', bevoelkerung: 'creme', staerke: 'rot', fernkampf: 'orange', reichweite: 'orange', tempo: 'gruen', sicht: 'blau', auge_zu: 'grau', hp: 'rot', zeit: 'creme', krieg: 'rot', frieden: 'creme', diplomatie: 'blau', offene_grenzen: 'gruen', buendnis: 'blau', tribut: 'gold', forschungsabkommen: 'wissenschaft', karte_tausch: 'handel', bau: 'produktion', stadt: 'creme', einheit: 'stahl', rangliste: 'gold', einstellungen: 'grau', hilfe: 'blau', lexikon: 'handel', meldung: 'gold', schliessen: 'creme', ton_an: 'creme', ton_aus: 'grau', karte: 'tuerkis', zeitalter: 'creme', wunder: 'gold', befoerderung: 'gold', schlafen: 'blau', befestigen: 'stahl', schild: 'stahl', erkunden: 'tuerkis', arbeiten: 'produktion', angriff: 'rot', bewegen: 'gruen', aufloesen: 'rot', aufruesten: 'gruen', gruenden: 'gold', pluendern: 'glut', atom: 'gruen', luft: 'blau', see: 'blau', warnung: 'gold', haken: 'gruen', kreuz: 'rot', plus: 'gruen', minus: 'rot', pfeil_links: 'creme', pfeil_rechts: 'creme', menue: 'creme', stern_voll: 'gold', stern_leer: 'kohle', krone: 'gold', nacht: 'blau', tag: 'gold', regen: 'blau', schnee: 'creme', uhr: 'creme', eureka: 'gold', gift: 'gruen', lager: 'braun', glaube: 'gold', religion: 'gold' };
const SCHEIBE = { wirtschaft: 'nahrung', militaer: 'rot', see: 'blau', wissen: 'wissenschaft', staat: 'gold', industrie: 'produktion', luft: 'stahl', raumfahrt: 'lila' };
const DISTRIKT = { campus: 'wissenschaft', heiligtum: 'creme', handelsplatz: 'gold', industriezone: 'produktion', theaterplatz: 'kultur', hafen: 'blau', militaerlager: 'rot', stadtviertel: 'gruen', kuppelviertel: 'tuerkis', forschungskuppel: 'wissenschaft', bergbaudistrikt: 'orange', baustelle: 'handel' };
const flaeche = () => { const c = document.createElement('canvas'); c.width = c.height = G; return c; };
const mische = (a, b, t) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return 'rgb(' + x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',') + ')'; };

function freiesSymbol(name, f) { // ohne Untergrund: Farbverlauf mit dunklem Rand
  const c = flaeche(), x = c.getContext('2d'), p = pfad(name); x.translate(G * .06, G * .06); x.scale(G * .88 / 512, G * .88 / 512); x.lineJoin = 'round'; x.strokeStyle = 'rgba(6,12,22,.85)'; x.lineWidth = 34; x.stroke(p); const g = x.createLinearGradient(0, 20, 0, 500); g.addColorStop(0, f[0]); g.addColorStop(.45, f[1]); g.addColorStop(1, f[2]); x.fillStyle = g; x.fill(p); return c;
}
/** Medaillon: Scheibe mit Goldrand und hellem Zeichen */
function scheibe(name, f, o = {}) {
  const c = flaeche(), x = c.getContext('2d'), m = G / 2, r = m - 3; const g = x.createRadialGradient(m * .75, m * .55, 4, m, m, r); g.addColorStop(0, mische(f[1], '#ffffff', .12)); g.addColorStop(.55, mische(f[2], f[1], .45)); g.addColorStop(1, mische(f[2], '#05080f', .45));
  const rand = x.createLinearGradient(0, 0, 0, G); rand.addColorStop(0, '#fbe7ae'); rand.addColorStop(.5, '#c79a46'); rand.addColorStop(1, '#7c5720'); x.fillStyle = '#0a101b'; x.beginPath(); x.arc(m, m, r + 2.5, 0, 7); x.fill(); x.fillStyle = o.grau ? '#59616e' : rand; x.beginPath(); x.arc(m, m, r, 0, 7); x.fill(); x.fillStyle = '#0d1524'; x.beginPath(); x.arc(m, m, r - 5, 0, 7); x.fill(); x.fillStyle = g; x.beginPath(); x.arc(m, m, r - 7.5, 0, 7); x.fill();
  x.save(); x.beginPath(); x.arc(m, m, r - 7.5, 0, 7); x.clip(); const gl = x.createLinearGradient(0, 8, 0, m); gl.addColorStop(0, 'rgba(255,255,255,.26)'); gl.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gl; x.beginPath(); x.ellipse(m, m * .42, r * .86, r * .52, 0, 0, 7); x.fill(); x.restore();
  x.save(); const s = G * .60 / 512; x.translate(m - 256 * s, m - 256 * s); x.scale(s, s); const p = pfad(name); x.translate(0, 14); x.fillStyle = 'rgba(0,0,0,.45)'; x.fill(p); x.translate(0, -14); const h = x.createLinearGradient(0, 40, 0, 480); h.addColorStop(0, '#fffdf4'); h.addColorStop(1, '#e8d9b4'); x.fillStyle = h; x.fill(p); x.restore(); return c;
}
function ausAtlas(name, schluessel, farbe) {
  const A = BILDER[name], b = atlas[name], k = A?.nr[schluessel]; if (k == null || !b) return null; const c = flaeche(), x = c.getContext('2d'), sx = (k % A.sp) * A.g, sy = ((k / A.sp) | 0) * A.g;
  if (name !== 'einheiten') { x.drawImage(b, sx, sy, A.g, A.g, 0, 0, G, G); return c; }
  const d = flaeche(), y = d.getContext('2d'); y.drawImage(b, sx, sy + A.h * A.g, A.g, A.g, 0, 0, G, G); y.globalCompositeOperation = 'multiply'; y.fillStyle = farbe || '#c9a24a'; y.fillRect(0, 0, G, G); y.globalCompositeOperation = 'destination-in'; y.drawImage(b, sx, sy, A.g, A.g, 0, 0, G, G); x.drawImage(b, sx, sy, A.g, A.g, 0, 0, G, G); x.globalCompositeOperation = 'lighter'; x.drawImage(d, 0, 0); x.globalCompositeOperation = 'destination-in'; x.drawImage(b, sx, sy, A.g, A.g, 0, 0, G, G); return c;
}
/** Symbol einer Forschung: was sie zuerst freischaltet, sonst ihr Zweig */
function forschungsZeichen(id) { const f = FORSCHUNG[id]; if (!f) return ['ionic-column', 'gold']; for (const x of f.freischaltet || []) { const g = glyphVon(x.art, x.id); if (g) return [g, SCHEIBE[f.zweig] || 'gold']; } return [ZU.zweig[f.zweig] || 'ionic-column', SCHEIBE[f.zweig] || 'gold']; }
const zeitFarbe = ['braun', 'orange', 'stahl', 'rot', 'kohle', 'gruen', 'blau', 'tuerkis', 'gold', 'lila', 'wissenschaft'];
function bauen(kat, id, o) {
  const g = glyphVon(kat, id);
  switch (kat) {
    case 'ui': return g ? freiesSymbol(g, F[UI[id] || 'creme']) : null;
    case 'einheit': return ausAtlas('einheiten', id, o.farbe) || (g ? scheibe(g, F.stahl) : null);
    case 'wunder': case 'naturwunder': case 'verbesserung': case 'rohstoff': return ausAtlas('bauten', kat + ':' + id) || (g ? scheibe(g, F.handel) : null);
    case 'tier': return ausAtlas('bauten', 'tier:' + id) || ausAtlas('bauten', 'rohstoff:' + ({ hirsch: 'wild', rind: 'rinder', schaf: 'schafe', pferd: 'pferde', fuchs: 'pelze', elefant: 'elefanten', fisch: 'fisch', wal: 'wal' }[id] || id)) || (g ? scheibe(g, F.braun) : null);
    case 'distrikt': return g ? scheibe(g, F[DISTRIKT[id] || 'gold']) : null;
    case 'gebaeude': return g ? scheibe(g, F[o.zf || 'stahl']) : null;
    case 'forschung': { const [n, f] = forschungsZeichen(id); return scheibe(n, F[f]); }
    case 'zweig': return g ? scheibe(g, F[SCHEIBE[id] || 'gold']) : null;
    case 'stadt': { const c = [mische(o.farbe || '#c9a24a', '#ffffff', .35), o.farbe || '#c9a24a', '#1c2434'].map((x) => x.startsWith('rgb') ? '#' + x.match(/\d+/g).map((v) => (+v).toString(16).padStart(2, '0')).join('') : x); return scheibe(g || 'village', c); }
    default: return g ? scheibe(g, F[{ deko: 'gruen', religion: 'gold' }[kat] || 'handel']) : null;
  }
}
export function hatSprite(kat, id) { return !!(glyphVon(kat, id) || BILDER.bauten.nr[kat + ':' + id] != null || (kat === 'einheit' && BILDER.einheiten.nr[id] != null) || (kat === 'forschung' && FORSCHUNG[id])); }
/** 128er-Zeichenfläche (gemerkt) oder null */
export function sprite(kat, id, o = {}) {
  const k = kat + ':' + id + ':' + (kat === 'einheit' || kat === 'stadt' ? o.farbe || '' : '') + (o.zf || ''); let c = cache.get(k); if (c !== undefined) return c; if (cache.size > 1500) cache.clear();
  c = bauen(kat, id, o); if (atlas.einheiten && atlas.bauten || ['ui', 'gebaeude', 'zweig', 'forschung', 'distrikt'].includes(kat)) cache.set(k, c); return c;
}
export { zeitFarbe, F as SYMBOLFARBEN };
/** Volle Farbe eines ui-Symbols (für Texte und SVG-Zeichen) */
export const symbolFarbe = (id) => (F[UI[id] || 'creme'] || F.creme)[1];
