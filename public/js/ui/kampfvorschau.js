// Kampfvorschau: zwei Seiten (Angreifer links, Ziel rechts) mit Porträt auf kleiner Bühne, Stärke-Medaille,
// segmentiertem Lebenspunkte-Balken und Boni; in der Mitte das Kampf-Emblem und darüber ein Ergebnis-Band.
import { el, symbol, fenster } from './basis.js';
import { T } from '../texte.js';
import { Z, volk, stadtAuf } from '../kern/zustand.js';
import { EINHEIT } from '../../shared/daten/index.js';
import { sprite } from '../grafik/sprites.js';
import { volkFarbe } from '../karte/render.js';

const SEE = new Set(['see_nah', 'see_fern', 'see_zivil', 'u_boot', 'traeger', 'transport']);
const LUFT = new Set(['jaeger', 'bomber', 'rakete', 'atom']);

/** Einschätzung des Ausgangs aus dem erwarteten Schaden. */
function urteil(v) {
  if (v.tod && !v.sieg) return { text: 'Deine Einheit fällt', klasse: 'kv-sehr-schlecht' };
  if (v.sieg) return { text: v.stadt ? 'Die Stadt fällt' : 'Entscheidender Sieg', klasse: 'kv-sehr-gut' };
  const d = v.schadenAnVerteidiger - v.schadenAnAngreifer;
  if (v.fern) return d > 25 ? { text: 'Schwerer Treffer', klasse: 'kv-sehr-gut' } : d > 10 ? { text: 'Treffer', klasse: 'kv-gut' } : { text: 'Leichter Treffer', klasse: 'kv-neutral' };
  if (d > 20) return { text: 'Großer Sieg', klasse: 'kv-sehr-gut' };
  if (d > 5) return { text: 'Kleiner Sieg', klasse: 'kv-gut' };
  if (d >= -5) return { text: 'Ausgeglichen', klasse: 'kv-neutral' };
  if (d >= -20) return { text: 'Kleine Niederlage', klasse: 'kv-schlecht' };
  return { text: 'Große Niederlage', klasse: 'kv-sehr-schlecht' };
}

/** Sprite in ganzzahliger Vergrößerung (scharfe Pixel), höchstens maxB × maxH Bildschirmpixel. */
function scharf(kat, id, o, maxB, maxH) {
  const s = sprite(kat, id, o);
  const c = document.createElement('canvas');
  if (!s) { c.width = c.height = 1; return c; }
  c.width = s.width; c.height = s.height;
  c.getContext('2d').drawImage(s, 0, 0);
  const k = Math.max(1, Math.floor(Math.min(maxB / s.width, maxH / s.height)));
  c.style.width = s.width * k + 'px'; c.style.height = s.height * k + 'px';
  return c;
}

function lp(hp, max, schaden) {
  const nach = Math.max(0, hp - schaden);
  const seg = 20, voll = Math.round((nach / max) * seg), weg = Math.round((Math.min(hp, max) / max) * seg) - voll;
  return el('div.kv-lp',
    el('div.kv-lp-kopf', el('span', 'Lebenspunkte ', el('b', { text: `${Math.round(hp)} → ${Math.round(nach)}` })), el('span.verlust', { text: schaden > 0 ? '−' + Math.round(schaden) : '±0' })),
    el('div.kv-lp-balken', Array.from({ length: seg }, (_, n) => el('i', { class: n < voll ? 'rest' : n < voll + weg ? 'verlust' : '' }))));
}

function boni(liste) {
  const l = (liste || []).filter((m) => m.wert);
  if (!l.length) return el('div.kv-boni', el('span.leer', { text: 'Keine Boni' }));
  return el('div.kv-boni', l.map((m) => el('div', el('em', { class: m.wert > 0 ? 'plus' : 'minus', text: (m.wert > 0 ? '+' : '') + m.wert }), el('span', { text: m.text }))));
}

export function zeigeKampfvorschau(v, e, feld, angreifen) {
  const d = EINHEIT[e.typ];
  const za = (vid) => volk(vid)?.zeitalter ?? 0;
  const zielD = v.zielTyp ? EINHEIT[v.zielTyp] : null;
  const zielStadt = v.stadt ? stadtAuf(feld) : null;
  const buehne = (dd, stadtZiel) => (stadtZiel ? 'stadt' : dd && SEE.has(dd.klasse) ? 'wasser' : dd && LUFT.has(dd.klasse) ? 'luft' : '');
  const u = urteil(v);

  const farbig = (n, f) => { n.style.setProperty('--vf', f); return n; }; // eigene CSS-Variablen gehen nicht über style-Objekte
  const seite = (kl, o) => farbig(el('div.kv-seite.' + kl,
    el('div.kv-namensschild', el('b', { text: o.name }), el('span', { text: o.unter })),
    el('div.kv-buehne',
      el('div.kv-portrait' + (o.buehne ? '.' + o.buehne : ''), o.bild),
      el('div.kv-wert', el('div.kv-medaille', symbol('ui', o.ico, { px: 16 }), el('b', { text: String(o.wert) })), el('small', { text: o.ico === 'fernkampf' ? 'Fernkampf' : 'Stärke' }))),
    lp(o.hp, o.max, o.schaden),
    boni(o.liste)), o.farbe);

  const links = seite('links', {
    name: d.name, unter: (volk(Z.volk)?.name || '') + (e.formation ? ' · Verband' : ''), farbe: volkFarbe(Z.volk),
    bild: scharf('einheit', e.typ, { farbe: volkFarbe(Z.volk), zeitalter: za(Z.volk) }, 120, 104), buehne: buehne(d, false),
    ico: v.fern ? 'fernkampf' : 'staerke', wert: v.angreifer.wert, hp: v.eigenHp, max: 100, schaden: v.schadenAnAngreifer, liste: v.angreifer.liste,
  });
  const rechts = seite('rechts', {
    name: v.zielName, unter: volk(v.zielVolk)?.name || '', farbe: volkFarbe(v.zielVolk),
    bild: v.stadt ? scharf('stadt', 'stadt', { farbe: volkFarbe(v.zielVolk), zeitalter: zielStadt?.zeitalter ?? za(v.zielVolk), groesse: 1 }, 124, 104)
      : scharf('einheit', v.zielTyp, { farbe: volkFarbe(v.zielVolk), zeitalter: za(v.zielVolk) }, 120, 104),
    buehne: buehne(zielD, v.stadt), ico: 'staerke', wert: v.verteidiger.wert, hp: v.zielHp, max: v.zielMaxHp || 100, schaden: v.schadenAnVerteidiger, liste: v.verteidiger.liste,
  });

  const f = fenster(T.kampfvorschau, (i) => {
    i.append(el('div.kv',
      el('div.kv-urteil.' + u.klasse, el('span.kv-ende.l'), el('div.kv-band-urteil', { text: u.text }), el('span.kv-ende.r')),
      el('div.kv-band', links, el('div.kv-mitte', el('div.kv-emblem', scharf('ui', v.fern ? 'fernkampf' : 'angriff', {}, 40, 40))), rechts),
      el('div.kv-hinweis', { text: (v.fern ? 'Fernangriff: Das Ziel nimmt Schaden, du selbst kaum oder gar keinen.' : 'Nahkampf: Beide Seiten verlieren Lebenspunkte.') + ' Der Schaden schwankt um ±20 %.' }),
      v.ok ? null : el('div.kv-hinweis.rot-t', { text: v.grund })));
  }, { breite: 'gross', fuss: true });
  f.fuss.append(el('button.knopf', { text: T.abbrechen, onclick: () => f.schliessen() }),
    el('button.knopf.rot', { disabled: !v.ok || null, onclick: () => { f.schliessen(); angreifen(); } }, symbol('ui', 'angriff'), T.angriffBestaetigen));
  return f;
}
