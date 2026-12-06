// Spionage und Korps im Client: Spionagefenster (F9) mit allen Spionen, Zielwahl für die verdeckte Reise,
// Missionen, dazu die Knöpfe und Zeilen für das Auswahlpanel einer Einheit (Spion bzw. Korps bilden).
import { el as basisEl, symbol, fenster, dauerText } from './basis.js';
import { T } from '../texte.js';
import { Z, an, du, volk, stadt, serverJetzt, aktuellesFeld } from '../kern/zustand.js';
import { EINHEIT, SPIONAGE, SPION_MISSION, FORMATION } from '../../shared/daten/index.js';
import { abstand, nachbarn, ebeneVon } from '../../shared/hex.js';

const S = () => T.spionage;
function el(tag, attr, ...kinder) {
  if (attr && (attr instanceof Node || typeof attr === 'string' || Array.isArray(attr))) { kinder.unshift(attr); attr = {}; }
  return basisEl(tag, attr || {}, ...kinder.flat().filter((k) => k != null && k !== false));
}
const GROSS = new Set(['spieler', 'ki', 'stadtstaat']);
export const istSpion = (e) => !!EINHEIT[e?.typ]?.faehigkeiten?.includes('spionage');
const reiseDauer = (a, b) => Math.min(SPIONAGE.reiseMax, SPIONAGE.reiseGrund + SPIONAGE.reiseJeFeld * abstand(a, b));
const rangName = (e) => SPIONAGE.raenge[Math.max(0, Math.min(SPIONAGE.raenge.length - 1, e.spion_rang || 0))].name;

// ---------- Korps ----------
/** Name des Verbands ("Korps", "Armada", ...) oder ''. */
export function formationName(e) {
  const st = FORMATION.stufen[e?.formation || 0]; if (!st) return '';
  const k = EINHEIT[e.typ]?.klasse;
  return ['see_nah', 'see_fern', 'u_boot', 'traeger', 'transport'].includes(k) ? st.see : ['jaeger', 'bomber'].includes(k) ? st.luft : st.land;
}
/** Anzeigename einer Einheit samt Verband: "Musketier-Korps". */
export function einheitTitel(e) {
  const d = EINHEIT[e.typ]; const f = formationName(e);
  return f ? `${d?.name || '?'}-${f}` : (d?.name || '?');
}
/** Kann diese Einheitenart Verbände bilden (Land- und Seekampf, keine Flugzeuge/Raumschiffe)? */
function formationsfaehig(d) {
  if (!d || ['zivil', 'spaeher', 'haendler', 'see_zivil', 'sanitaeter', 'rakete', 'atom'].includes(d.klasse)) return false;
  return !d.faehigkeiten?.includes('raumschiff');
}
/** Knöpfe "Korps bilden mit ..." für jede passende eigene Einheit daneben. */
export function formationKnoepfe(e, aktKnopf, ausfuehren, frageJaNein, ton) {
  const d = EINHEIT[e.typ]; const max = du()?.formation_max || 0;
  if (!formationsfaehig(d) || !max || (e.formation || 0) >= max || e.pfad?.length || e.in) return [];
  const f = aktuellesFeld(e);
  const nachbarL = Object.values(Z.ansicht.einheiten).filter((x) => x.id !== e.id && x.volk === Z.volk && x.typ === e.typ && !x.in && !x.pfad?.length && nachbarn(f).includes(x.feld) && (e.formation || 0) + (x.formation || 0) + 1 <= max);
  const bereich = ['see_nah', 'see_fern', 'u_boot', 'traeger', 'transport'].includes(d.klasse) ? 'see' : ['jaeger', 'bomber'].includes(d.klasse) ? 'luft' : 'land';
  if (!nachbarL.length) { const stufe = Math.min(2, (e.formation || 0) + 1); return [aktKnopf('staerke', T.korps.knopf(FORMATION.stufen[stufe][bereich]), null, { aus: true, tip: T.korps.keinNachbar(stufe) })]; }
  // Je erreichbarer Stufe ein Knopf (größter Verband zuerst). Die Stufe ergibt sich aus BEIDEN Einheiten:
  // ein Einzelner mit einem Korps daneben wird zur Armee, egal bei welcher der beiden man auf den Knopf drückt.
  const jeStufe = new Map();
  for (const x of nachbarL.slice().sort((p, q) => (q.formation || 0) - (p.formation || 0))) {
    const stufe = (e.formation || 0) + (x.formation || 0) + 1;
    if (!jeStufe.has(stufe)) jeStufe.set(stufe, x);
  }
  return [...jeStufe].sort((p, q) => q[0] - p[0]).map(([stufe, x]) => { const art = FORMATION.stufen[stufe][bereich]; return aktKnopf('staerke', T.korps.knopf(art), async () => {
    if (!(await frageJaNein(T.korps.knopf(art), T.korps.frage(einheitTitel(e), einheitTitel(x)), T.korps.knopf(art)))) return;
    const r = await ausfuehren({ art: 'formation', einheit: e.id, ziel: x.id });
    if (r) ton('gruendung');
  }, { gold: true, tip: T.korps.tip(stufe) + ' Partner: ' + einheitTitel(x) + '.' }); });
}

// ---------- Spione im Auswahlpanel ----------
/** Zustandszeilen eines Spions (Ort, Phase, Rang). */
export function spionZeilen(e, zeile) {
  const z = [zeile('sicht', S().rang(rangName(e)))];
  const sp = e.spion;
  if (!sp) { z.push(zeile('karte', S().phase.karte)); return z; }
  const st = stadt(sp.stadt); const name = st?.name || '?';
  const eigen = st?.volk === Z.volk;
  if (sp.phase === 'reise') z.push(zeile('zeit', `${S().phase.reise} ${name} · ${S().ankunft(dauerText(Math.max(0, sp.um - serverJetzt())))}`));
  else if (sp.phase === 'heim') z.push(zeile('zeit', `${S().phase.heim} ${name} · ${S().ankunft(dauerText(Math.max(0, sp.um - serverJetzt())))}`));
  else if (sp.phase === 'mission') z.push(zeile('zeit', `${SPION_MISSION[sp.mission]?.name}: ${S().phase.mission} ${name} · ${S().fertig(dauerText(Math.max(0, sp.um - serverJetzt())))}`));
  else z.push(zeile(eigen ? 'schild' : 'sicht', `${eigen ? S().phase.vor_ort_eigen : S().phase.vor_ort_fremd} ${name}`));
  return z;
}

/** Aktionen eines Spions. */
export function spionAktionen(e, aktKnopf, ausfuehren, ton) {
  const k = [];
  const sp = e.spion;
  if (!sp || sp.phase === 'vor_ort') k.push(aktKnopf('karte', S().reisen, () => zielWaehlen(e, ausfuehren, ton), { gold: !sp, tip: S().reisenTip }));
  if (sp?.phase === 'vor_ort' && e.missionen?.length) {
    for (const m of e.missionen) {
      const d = SPION_MISSION[m.id];
      k.push(aktKnopf('sicht', `${d.name} (${S().chance(m.chance)}, ${dauerText(m.dauer)})`, () => ausfuehren({ art: 'spion_mission', einheit: e.id, mission: m.id }, S().gestartet(d.name)), { tip: m.grund || d.text, aus: !!m.grund }));
    }
  }
  if (sp?.phase === 'mission') k.push(aktKnopf('kreuz', S().abbrechen, () => ausfuehren({ art: 'spion_abbrechen', einheit: e.id })));
  if (sp && (sp.phase === 'vor_ort' || sp.phase === 'reise')) k.push(aktKnopf('pfeil_links', S().zurueck, () => ausfuehren({ art: 'spion_zurueck', einheit: e.id }), { tip: S().zurueckTip }));
  return k;
}

/** Fenster: Zielstadt für die verdeckte Reise wählen. */
function zielWaehlen(e, ausfuehren, ton) {
  const von = e.spion ? stadt(e.spion.stadt)?.feld ?? e.feld : aktuellesFeld(e);
  const staedte = Object.values(Z.ansicht.staedte).filter((s) => ebeneVon(s.feld) === 0 && s.id !== e.spion?.stadt && (s.volk === Z.volk || GROSS.has(volk(s.volk)?.art)));
  const eigene = staedte.filter((s) => s.volk === Z.volk).sort((a, b) => abstand(a.feld, von) - abstand(b.feld, von));
  const fremde = staedte.filter((s) => s.volk !== Z.volk).sort((a, b) => abstand(a.feld, von) - abstand(b.feld, von));
  let f = null;
  const eintrag = (s) => el('div.eintrag', { onclick: async () => { f?.schliessen(); const r = await ausfuehren({ art: 'spion_reise', einheit: e.id, stadt: s.id }); if (r) ton('klick'); } },
    symbol('ui', s.volk === Z.volk ? 'schild' : 'sicht', { px: 24 }),
    el('div', el('b', { text: s.name }), el('div.klein', { text: `${volk(s.volk)?.name || ''} · ${S().reise(dauerText(reiseDauer(von, s.feld)))}${s.horchposten ? ' · ' + S().einblick : ''}` })));
  f = fenster(S().ziel, (i) => {
    if (fremde.length) { i.append(el('h4', { text: S().fremdeStaedte })); i.append(el('div.karte-liste', fremde.slice(0, 40).map((s) => eintrag(s)))); }
    if (eigene.length) { i.append(el('h4', { text: S().eigeneStaedte })); i.append(el('div.karte-liste', eigene.map((s) => eintrag(s)))); }
  }, { breite: 'mittel' });
}

// ---------- Horchposten im Stadtpanel ----------
/** Zeilen für eine fremde Stadt, in der ein eigener Spion sitzt. */
export function horchpostenZeilen(st, zeile, bauName) {
  const h = st.horchposten; if (!h) return [];
  const z = [el('div.klein', { style: { marginTop: '6px', color: '#c9a7ff' }, text: S().einblick })];
  z.push(zeile('bau', `${S().baut}: ${h.bau.length ? h.bau.map((b) => bauName(b) + ' (' + dauerText(Math.max(0, b.fertig_um - serverJetzt())) + ')').join(', ') : S().nichts}`));
  z.push(zeile('schild', `${S().staerke} ${h.staerke} · ${h.hp} LP`));
  if (h.garnison) z.push(zeile('staerke', `${S().verteidiger}: ${EINHEIT[h.garnison]?.name || '?'}`));
  if (h.unruhe_bis > serverJetzt()) z.push(el('div.rot-t', { text: S().unruhe }));
  return z;
}

// ---------- Spionagefenster (F9) ----------
let offen = null;
export function oeffneSpionage(waehle, springe) {
  if (offen) { offen.zeichne(); return; }
  const z = {};
  const f = fenster(S().titel, (i) => { z.inhalt = i; }, { breite: 'mittel', symbol: symbol('ui', 'sicht', { px: 24 }) });
  offen = z;
  z.zeichne = () => {
    const i = z.inhalt; i.replaceChildren();
    const k = du()?.spione || { kapazitaet: 0, anzahl: 0 };
    i.append(el('p', { text: S().kapazitaet(k.anzahl, k.kapazitaet) }));
    if (!k.kapazitaet) i.append(el('p.klein', { text: S().keine }));
    const spione = Object.values(Z.ansicht.einheiten).filter((e) => e.volk === Z.volk && istSpion(e));
    i.append(el('h4', { text: S().liste }));
    if (!spione.length) { i.append(el('p.klein', { text: S().leer })); return; }
    const zeile = (sym, text) => el('div', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, symbol('ui', sym), el('span', { text }));
    i.append(el('div.karte-liste', spione.map((e) => {
      const ort = e.spion ? stadt(e.spion.stadt)?.feld ?? e.feld : aktuellesFeld(e);
      return el('div.eintrag', { onclick: () => { f.schliessen(); waehle({ art: 'einheit', id: e.id }); springe(ort); } },
        symbol('einheit', e.typ, { farbe: du()?.farbe, px: 40 }),
        el('div', el('b', { text: `${EINHEIT[e.typ].name} · ${rangName(e)}` }), ...spionZeilen(e, zeile).slice(1)));
    })));
    i.append(el('p.klein', { text: S().kurz }));
  };
  const ab = an('aenderung', () => { if (offen === z) z.zeichne(); });
  f.o.beiSchliessen = () => { offen = null; ab(); };
  z.zeichne();
}
