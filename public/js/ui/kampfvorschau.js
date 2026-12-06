// Kampfvorschau im Stil eines Duell-Banners: links dein Angreifer, rechts das Ziel, in der Mitte das erwartete Ergebnis.
// Große Porträts (Pixel-Sprites), Kampfstärke als große Zahl, Lebenspunkte vorher/nachher als Balken, Boni als kurze Listen.
import { el, symbol, fenster } from './basis.js';
import { T } from '../texte.js';
import { Z, volk, stadtAuf } from '../kern/zustand.js';
import { EINHEIT } from '../../shared/daten/index.js';
import { volkFarbe } from '../karte/render.js';
import { sprite } from '../grafik/sprites.js';

/** Einschätzung des Ausgangs aus erwartetem Schaden. */
function urteil(v) {
  if (v.tod && !v.sieg) return { text: 'Deine Einheit fällt', klasse: 'kv-schlecht' };
  if (v.sieg) return { text: v.stadt ? 'Stadt fällt' : 'Entscheidender Sieg', klasse: 'kv-sehr-gut' };
  const d = v.schadenAnVerteidiger - v.schadenAnAngreifer;
  if (v.fern) return d > 25 ? { text: 'Schwerer Treffer', klasse: 'kv-sehr-gut' } : d > 10 ? { text: 'Treffer', klasse: 'kv-gut' } : { text: 'Leichter Treffer', klasse: 'kv-neutral' };
  if (d > 20) return { text: 'Großer Sieg', klasse: 'kv-sehr-gut' };
  if (d > 5) return { text: 'Kleiner Sieg', klasse: 'kv-gut' };
  if (d >= -5) return { text: 'Ausgeglichen', klasse: 'kv-neutral' };
  if (d >= -20) return { text: 'Kleine Niederlage', klasse: 'kv-schlecht' };
  return { text: 'Große Niederlage', klasse: 'kv-sehr-schlecht' };
}

function lpBalken(hp, max, schaden) {
  const nach = Math.max(0, hp - schaden);
  const p = (x) => Math.max(0, Math.min(100, (x / max) * 100)) + '%';
  return el('div.kv-lp', { tip: `Lebenspunkte: ${Math.round(hp)} → ${Math.round(nach)}` },
    el('div.kv-lp-balken', el('div.kv-lp-rest', { style: { width: p(nach) } }), el('div.kv-lp-verlust', { style: { width: p(Math.min(hp, schaden)) } })),
    el('div.kv-lp-text', el('span', { text: String(Math.round(hp)) }), el('span', { text: '→' }), el('b', { text: String(Math.round(nach)) })));
}

function boni(liste) {
  const l = (liste || []).filter((m) => m.wert);
  if (!l.length) return el('div.kv-boni.leer', { text: 'keine Boni' });
  return el('div.kv-boni', l.map((m) => el('div', el('span', { class: m.wert >= 0 ? 'gruen-t' : 'rot-t', text: (m.wert > 0 ? '+' : '') + m.wert }), el('span', { text: m.text }))));
}

/** Porträt ohne Rahmen, nie abgeschnitten, scharf (ganzzahlig vergrößert). Korps/Armee: weitere Figuren dahinter
 *  (wie auf der Karte) und goldene Winkel darüber. */
function portraet(kat, id, o, formation = 0, max = 132) {
  const s = sprite(kat, id, o);
  const c = document.createElement('canvas');
  if (!s) { c.width = c.height = 1; return c; }
  const ex = formation ? 14 : 0, oben = formation ? 4 + formation * 3 : 0;
  c.width = s.width + ex; c.height = s.height + oben;
  const g = c.getContext('2d');
  for (let n = formation; n >= 1; n--) { g.save(); g.filter = 'brightness(0.72)'; g.drawImage(s, ex / 2 + (n === 1 ? -6 : 6), oben - 3); g.restore(); }
  g.drawImage(s, ex / 2, oben);
  for (let i = 0; i < formation; i++) { // goldene Winkel (Rangabzeichen)
    const cx = Math.floor(c.width / 2), cy = 1 + i * 3;
    for (let d = -3; d <= 3; d++) { g.fillStyle = '#0b0d14'; g.fillRect(cx + d - 1, cy + Math.abs(d) - 1, 3, 3); }
    for (let d = -3; d <= 3; d++) { g.fillStyle = Math.abs(d) === 3 ? '#a8801c' : '#ffd23a'; g.fillRect(cx + d, cy + Math.abs(d), 1, 1); }
  }
  // leeren Rand abschneiden, damit die Figur groß werden kann (ohne etwas von ihr abzuschneiden)
  const d = g.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  let aus = c;
  if (x1 >= x0) { aus = document.createElement('canvas'); aus.width = x1 - x0 + 3; aus.height = y1 - y0 + 3; aus.getContext('2d').drawImage(c, x0 - 1, y0 - 1, aus.width, aus.height, 0, 0, aus.width, aus.height); }
  const k = Math.max(1, Math.floor(max / Math.max(aus.width, aus.height)));
  aus.style.width = aus.width * k + 'px'; aus.style.height = aus.height * k + 'px';
  return aus;
}

export function zeigeKampfvorschau(v, e, feld, angreifen) {
  const d = EINHEIT[e.typ];
  const eigeneFarbe = volkFarbe(Z.volk), fremdFarbe = volkFarbe(v.zielVolk);
  const za = (vid) => volk(vid)?.zeitalter ?? 0;
  const bildA = portraet('einheit', e.typ, { farbe: eigeneFarbe, zeitalter: za(Z.volk) }, e.formation || 0);
  const zielStadt = v.stadt ? stadtAuf(feld) : null;
  const bildZ = v.stadt ? portraet('stadt', 'stadt', { farbe: fremdFarbe, zeitalter: zielStadt?.zeitalter ?? za(v.zielVolk), groesse: 1 }, 0, 140)
    : portraet('einheit', v.zielTyp, { farbe: fremdFarbe, zeitalter: za(v.zielVolk) }, v.zielFormation || 0);
  const u = urteil(v);
  const seite = (kl, titel, unter, bild, wert, hp, max, schaden, liste, farbe) => el('div.kv-seite.' + kl,
    el('div.kv-kopf', { style: { '--vf': farbe } }, el('b', { text: titel }), el('span', { text: unter })),
    el('div.kv-mitte-zeile', el('div.kv-portrait', bild), el('div.kv-staerke', symbol('ui', v.fern && kl === 'links' ? 'fernkampf' : 'staerke'), el('b', { text: String(wert) }))),
    lpBalken(hp, max, schaden),
    boni(liste));
  const f = fenster(T.kampfvorschau, (i) => {
    i.append(el('div.kv',
      el('div.kv-urteil.' + u.klasse, el('span.kv-ende.l'), el('div.kv-band-urteil', { text: u.text }), el('span.kv-ende.r')),
      el('div.kv-reihe',
        seite('links', d.name, (volk(Z.volk)?.name || '') + (e.formation ? ' · Verband' : ''), bildA, v.angreifer.wert, v.eigenHp, 100, v.schadenAnAngreifer, v.angreifer.liste, eigeneFarbe),
        el('div.kv-vs', { text: 'VS' }),
        seite('rechts', v.zielName, volk(v.zielVolk)?.name || '', bildZ, v.verteidiger.wert, v.zielHp, v.zielMaxHp || 100, v.schadenAnVerteidiger, v.verteidiger.liste, fremdFarbe)),
      el('div.kv-hinweis', { text: (v.fern ? 'Fernangriff: Das Ziel nimmt Schaden, du selbst kaum oder gar keinen.' : 'Nahkampf: Beide Seiten verlieren Lebenspunkte.') + ' Der Schaden schwankt um ±20 %.' }),
      v.ok ? null : el('div.kv-hinweis.rot-t', { text: v.grund })));
  }, { breite: 'mittel', fuss: true, klasse: 'kv-fenster' });
  f.fuss.append(el('button.knopf', { text: T.abbrechen, onclick: () => f.schliessen() }),
    el('button.knopf.rot', { text: T.angriffBestaetigen, disabled: !v.ok || null, onclick: () => { f.schliessen(); angreifen(); } }));
  return f;
}
