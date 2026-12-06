// Kampfvorschau im Stil eines Duell-Banners: links dein Angreifer, rechts das Ziel, in der Mitte das erwartete Ergebnis.
// Große Porträts (Pixel-Sprites), Kampfstärke als große Zahl, Lebenspunkte vorher/nachher als Balken, Boni als kurze Listen.
import { el, symbol, fenster } from './basis.js';
import { T } from '../texte.js';
import { Z, volk, stadtAuf } from '../kern/zustand.js';
import { EINHEIT } from '../../shared/daten/index.js';
import { volkFarbe } from '../karte/render.js';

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

export function zeigeKampfvorschau(v, e, feld, angreifen) {
  const d = EINHEIT[e.typ];
  const eigeneFarbe = volkFarbe(Z.volk), fremdFarbe = volkFarbe(v.zielVolk);
  const za = (vid) => volk(vid)?.zeitalter ?? 0;
  const bildA = symbol('einheit', e.typ, { farbe: eigeneFarbe, zeitalter: za(Z.volk), px: 104 });
  const zielStadt = v.stadt ? stadtAuf(feld) : null;
  const bildZ = v.stadt ? symbol('stadt', 'stadt', { farbe: fremdFarbe, zeitalter: zielStadt?.zeitalter ?? za(v.zielVolk), groesse: 1, px: 72 })
    : symbol('einheit', v.zielTyp, { farbe: fremdFarbe, zeitalter: za(v.zielVolk), px: 104 });
  const u = urteil(v);
  const seite = (kl, titel, unter, bild, wert, hp, max, schaden, liste, farbe) => el('div.kv-seite.' + kl,
    el('div.kv-kopf', { style: { '--vf': farbe } }, el('b', { text: titel }), el('span', { text: unter })),
    el('div.kv-mitte-zeile', el('div.kv-portrait', { style: { '--vf': farbe } }, bild), el('div.kv-staerke', symbol('ui', v.fern && kl === 'links' ? 'fernkampf' : 'staerke'), el('b', { text: String(wert) }))),
    lpBalken(hp, max, schaden),
    boni(liste));
  const f = fenster(T.kampfvorschau, (i) => {
    i.append(el('div.kv',
      el('div.kv-urteil.' + u.klasse, el('span', { text: u.text })),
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
