// Distrikte im Client: Reiter im Stadtfenster, Platzierung auf der Karte (mit Bonus-Vorschau) und Bestätigung.
// Der Server entscheidet alles; hier wird nur angezeigt und der Befehl { art: 'bauen', typ: 'distrikt', id, feld, ersetze } geschickt.
import { el, symbol, toast, fehler, zahl, dauerText, fenster, frageJaNein, alleFensterZu } from './basis.js';
import { T } from '../texte.js';
import { Z, stadt as stadtVon, aktuellesGold, aktuellesLager, serverJetzt } from '../kern/zustand.js';
import { befehl, frage } from '../kern/netz.js';
import { DISTRIKT_NACH_ID, VERBESSERUNG } from '../../shared/daten/index.js';
import { LAGER_NAMEN } from '../../shared/daten/rohstoffe.js';
import { ERTRAG_RATE as F, GOLD_FAKTOR, DISTRIKT } from '../../shared/regeln.js';
import { overlay, neuZeichnen, zentriereAuf, kamera } from '../karte/render.js';
import { distriktIkon } from '../grafik/distrikte.js';
import { ton } from '../audio.js';
import * as fenster_ from './fenster.js';

const D = () => T.distrikt;
const FAK = { n: F, p: 1, g: GOLD_FAKTOR ?? F, w: 1, k: F };
const ERT_SYM = { n: 'nahrung', p: 'produktion', g: 'gold', w: 'wissenschaft', k: 'kultur' };
const ERT_NAME = () => T.stadt.ertragName;
const z1 = (x) => zahl(x, Math.abs(x) < 10 && Math.round(x) !== x ? 1 : 0);

let stilDa = false;
function stil() {
  if (stilDa) return; stilDa = true;
  document.head.append(el('style', { text: `
.di-karte { display: flex; gap: 10px; align-items: flex-start; background: var(--panel2); border: 2px solid var(--rand); padding: 8px 10px; margin: 6px 0; }
.di-karte.aus { opacity: 0.6; }
.di-karte > canvas { flex: none; background: #1d2233; border: 2px solid var(--rand); }
.di-karte .mitte { flex: 1; min-width: 0; }
.di-kopf { display: flex; gap: 8px; align-items: baseline; flex-wrap: wrap; }
.di-ertr { display: flex; gap: 10px; flex-wrap: wrap; margin: 2px 0; font-family: var(--kopf); font-size: 13px; }
.di-ertr span { display: inline-flex; gap: 3px; align-items: center; }
.di-quellen { font-size: 12px; color: var(--text2); line-height: 1.5; }
.di-knoepfe { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 6px; }
.di-neu { cursor: pointer; }
.di-neu:hover { background: #2c3550; }
.di-neu.fehlt { opacity: 0.85; }
.di-kosten { display: flex; gap: 10px; flex-wrap: wrap; font-size: 13px; margin-top: 2px; }
.di-kosten span { display: inline-flex; gap: 3px; align-items: center; }
.di-spez { display: flex; flex-direction: column; gap: 6px; }
.di-spez .eintrag { padding: 6px 8px; cursor: pointer; background: var(--panel2); border: 2px solid var(--rand); }
.di-spez .eintrag.aktiv { border-color: var(--akzent); }
.di-balken { position: fixed; left: 50%; transform: translateX(-50%); bottom: 14px; z-index: 40; display: flex; gap: 10px; align-items: center; max-width: 94vw; padding: 8px 12px; background: var(--panel); border: 2px solid var(--akzent); box-shadow: 0 4px 0 rgba(0,0,0,0.4); }
.di-balken .txt { font-size: 14px; line-height: 1.4; }
` }));
}

function kostenZeilen(kosten, fehlt) {
  return el('div.di-kosten', Object.entries(kosten || {}).filter(([g, n]) => g !== 'zeit' && n).map(([g, n]) => {
    const hat = g === 'gold' ? aktuellesGold() : aktuellesLager(g);
    return el('span' + (fehlt?.[g] ? '.rot-t' : ''), { tip: `${LAGER_NAMEN[g] || g}: ${zahl(n)} (vorhanden ${zahl(Math.floor(hat))})` }, symbol('ui', g), zahl(n));
  }));
}

function ertragZeile(ertrag, zufr) {
  const teile = [];
  for (const k of ['n', 'p', 'g', 'w', 'k']) {
    const x = (ertrag?.[k] || 0) * FAK[k];
    if (x > 0.004) teile.push(el('span', { tip: ERT_NAME()[k] }, symbol('ui', ERT_SYM[k], { px: 18 }), '+' + z1(x)));
  }
  if (zufr) teile.push(el('span', { text: D().zufriedenheit(zufr) }));
  return teile;
}

function wirkungsTexte(w) {
  return Object.entries(w || {}).filter(([, n]) => n).map(([k, n]) => (D().wirkung[k] ? D().wirkung[k](n) : `${k} +${n}`));
}

// ---------- Reiter im Stadtfenster ----------
/** Zeichnet den Distrikte-Reiter in k. neu() lädt das Fenster neu (nach Befehlen). */
export function distrikteReiter(s, k) {
  stil();
  const plaetze = s.distrikt_plaetze ?? 0;
  const liste = s.distrikte || [];
  k.append(el('p.klein', { text: D().einfuehrung }));
  k.append(el('h3', { text: `${D().titel} (${D().plaetze(liste.length, plaetze)})` }));
  if (!liste.length) k.append(el('div.klein', { text: D().keine }));
  for (const d of liste) k.append(distriktKarte(s, d));

  const neuEl = el('div', el('div.klein', { text: D().lade }));
  k.append(el('h3', { style: { marginTop: '12px' }, text: D().neu }), neuEl);
  frage({ art: 'bauliste', stadt: s.id }).then((r) => {
    if (!neuEl.isConnected) return;
    const l = (r.distrikte || []).filter((x) => !liste.some((d) => d.typ === x.id));
    if (!l.length) { neuEl.replaceChildren(el('div.klein', { text: D().keinBaubar })); return; }
    neuEl.replaceChildren(...l.map((x) => neuKarte(s, x)));
  }).catch((e) => { if (neuEl.isConnected) neuEl.replaceChildren(el('div.rot-t', { text: e.message })); });
}

function distriktKarte(s, d) {
  const dd = DISTRIKT_NACH_ID[d.typ]; if (!dd) return el('div');
  const spez = dd.spez.find((x) => x.id === d.spez);
  const rest = d.pl > serverJetzt() ? dauerText(d.pl - serverJetzt()) : null;
  const zeit = Z.ansicht.du?.zeitalter || 0;
  const imBau = (s.bau || []).concat(s.schlange || []).filter((b) => b.art === 'distrikt_spez' && b.feld === d.feld);
  const quellen = (d.quellen || []).map((q) => `${q.anzahl}× ${q.text} (+${z1(q.wert)})`).join(' · ');
  const wk = wirkungsTexte(d.wirkung);
  return el('div.di-karte' + (rest ? '.aus' : ''),
    distriktIkon(d.typ, 96, d.stufe, zeit),
    el('div.mitte',
      el('div.di-kopf', el('b', { text: dd.name }), el('span.klein', { tip: D().stufeTip, text: D().stufe(d.stufe) }), spez ? el('span.gold-t.klein', { text: spez.name }) : null),
      rest ? el('div.rot-t.klein', { text: D().gepluendert(rest) }) : el('div.di-ertr', ...ertragZeile(d.ertrag, d.zufriedenheit)),
      wk.length && !rest ? el('div.klein.gruen-t', { text: wk.join(' · ') }) : null,
      el('div.di-quellen', { tip: D().bonusTip, text: (d.bonus > 0 ? D().bonus(z1(d.bonus)) + (quellen ? ': ' + quellen : '') : D().bonusKeiner) }),
      imBau.length ? el('div.klein.lila-t', { text: imBau.map((b) => DISTRIKT_NACH_ID[d.typ].spez.find((x) => b.id === d.typ + ':' + x.id)?.name || b.id).join(', ') + ' (im Auftrag)' }) : null,
      el('div.di-knoepfe',
        el('button.knopf.klein', { onclick: async () => { const { springe } = await import('./hud.js'); alleFensterZu(); springe(d.feld); } }, symbol('ui', 'karte'), D().zeigen),
        rest ? el('button.knopf.klein.gold', { onclick: () => reparieren(s, d, dd) }, symbol('ui', 'gold'), D().reparieren(Math.round((dd.kosten.gold || 0) * DISTRIKT.reparaturAnteil))) : null,
        el('button.knopf.klein', { onclick: () => spezDialog(s, d, dd) }, symbol('ui', 'bau'), D().spezialisieren),
        el('button.knopf.klein.rot', { onclick: () => abreissen(s, d, dd) }, symbol('ui', 'kreuz'), D().abreissen),
      ),
    ),
  );
}

function neuKarte(s, x) {
  const dd = DISTRIKT_NACH_ID[x.id]; if (!dd) return el('div');
  const zeit = Z.ansicht.du?.zeitalter || 0;
  const kopf = el('div.di-kopf', el('b', { text: dd.name }), el('span.klein', { style: { whiteSpace: 'nowrap' } }, symbol('ui', 'zeit'), ' ' + dauerText(x.dauer)));
  return el('div.di-karte.di-neu' + (x.grund ? '.aus' : x.fehlt ? '.fehlt' : ''), { role: 'button', tip: dd.beschreibung, onclick: () => { if (x.grund) { fehler(x.grund); ton('fehler'); return; } platzierungStarten(s.id, x.id); } },
    distriktIkon(x.id, 96, 1, zeit),
    el('div.mitte', kopf, el('div.klein', { text: dd.beschreibung }), kostenZeilen(x.kosten, x.fehlt), x.grund ? el('div.rot-t.klein', { text: x.grund }) : x.fehlt ? el('div.gold-t.klein', { text: T.stadt.fehltKurz }) : null));
}

async function reparieren(s, d, dd) {
  const r = await befehl({ art: 'distrikt_reparieren', stadt: s.id, feld: d.feld });
  if (!r.ok) { fehler(r.fehler); ton('fehler'); return; }
  ton('klick'); toast(D().repariert(dd.name), 'erfolg', { symbol: 'bau' });
}

async function abreissen(s, d, dd) {
  if (!(await frageJaNein(D().abreissenTitel, D().abreissenFrage(dd.name, Math.round(DISTRIKT.abrissErstattung * 100)), D().abreissen))) return;
  const r = await befehl({ art: 'distrikt_abreissen', stadt: s.id, feld: d.feld });
  if (!r.ok) { fehler(r.fehler); ton('fehler'); return; }
  ton('klick'); toast(D().abgerissen(dd.name), 'erfolg', { symbol: 'bau' });
}

function spezDialog(s, d, dd) {
  const f = fenster(`${dd.name}: ${D().spezialisieren}`, (i) => {
    i.append(el('p.klein', { text: D().spezKosten }));
    const liste = el('div.di-spez');
    for (const sp of dd.spez) {
      const kosten = { gold: Math.round((dd.kosten.gold || 0) * DISTRIKT.spezKostenAnteil) };
      const dauer = Math.round(dd.kosten.zeit * DISTRIKT.spezZeitAnteil);
      liste.append(el('div.eintrag' + (d.spez === sp.id ? '.aktiv' : ''), { role: 'button', onclick: async () => {
        if (d.spez === sp.id) return;
        const r = await befehl({ art: 'bauen', stadt: s.id, typ: 'distrikt_spez', id: `${dd.id}:${sp.id}`, feld: d.feld });
        if (!r.ok) { fehler(r.fehler); ton('fehler'); return; }
        ton('klick'); toast(D().inAuftrag(sp.name), 'erfolg', { symbol: 'bau' }); f.schliessen();
      } }, el('div.di-kopf', el('b', { text: sp.name }), el('span.klein', { style: { whiteSpace: 'nowrap' } }, symbol('ui', 'zeit'), ' ' + dauerText(dauer))), el('div.klein', { text: sp.text }), kostenZeilen(kosten)));
    }
    i.append(liste);
  }, { breite: 'schmal' });
}

// ---------- Platzierung auf der Karte ----------
let balken = null;
export function platzierungAktiv() { return Z.zielmodus?.art === 'distrikt'; }

function aufraeumen() {
  overlay.platz = null;
  if (Z.zielmodus?.art === 'distrikt') Z.zielmodus = null;
  if (balken) { balken.remove(); balken = null; }
  neuZeichnen();
}
export function platzierungAbbrechen(still = false) {
  if (!platzierungAktiv()) return;
  const sid = Z.zielmodus.stadt;
  aufraeumen();
  if (!still) { toast(D().abbruchToast, 'info'); fenster_.stadt(sid, 'distrikte'); }
}

/** Schließt die Fenster, zeigt alle Felder mit Bonus und wartet auf den Klick. */
export async function platzierungStarten(stadtId, typ) {
  stil();
  const s = stadtVon(stadtId); const dd = DISTRIKT_NACH_ID[typ];
  if (!s || !dd) return;
  let r;
  try { r = await frage({ art: 'distriktplaetze', stadt: stadtId, typ }); } catch (e) { fehler(e.message); return; }
  const felder = new Map();
  for (const c of r.liste) if (!c.grund) felder.set(c.feld, { bonus: Math.round(c.bonus * 10) / 10, ersetzt: c.ersetzt, quellen: c.quellen, grund: null });
  if (!felder.size) { fehler(D().platzKeins); ton('fehler'); return; }
  // Fenster schließen (Stadtfenster liegt über der Karte)
  alleFensterZu();
  Z.zielmodus = { art: 'distrikt', stadt: stadtId, typ };
  overlay.platz = { felder, typ };
  overlay.reichweite = null; overlay.ziele = null; overlay.pfad = null;
  zentriereAuf(s.feld, true);
  if (kamera.zoom < 1.5) kamera.zoom = 1.5;
  if (balken) balken.remove();
  balken = el('div.di-balken', distriktIkon(typ, 64, 1, Z.ansicht.du?.zeitalter || 0), el('div.txt', { text: D().platzHinweis(dd.name) }),
    el('button.knopf.klein', { onclick: () => platzierungAbbrechen() }, symbol('ui', 'kreuz'), T.abbrechen));
  document.body.append(balken);
  neuZeichnen();
}

/** Klick auf ein Feld im Platzierungsmodus. */
export async function feldGewaehlt(feld) {
  const zm = Z.zielmodus; if (zm?.art !== 'distrikt') return false;
  const p = overlay.platz?.felder.get(feld);
  if (!p) { fehler(D().platzNichtMoeglich()); ton('fehler'); return true; }   // Modus bleibt, man kann ein anderes Feld wählen
  const dd = DISTRIKT_NACH_ID[zm.typ]; const s = stadtVon(zm.stadt);
  let kost;
  try { kost = (await frage({ art: 'bauliste', stadt: zm.stadt })).distrikte.find((x) => x.id === zm.typ); } catch { kost = null; }
  const ersetzt = p.ersetzt ? VERBESSERUNG[p.ersetzt]?.name || p.ersetzt : null;
  const ok = await new Promise((fertig) => {
    const f = fenster(D().bestaetigenTitel(dd.name), (i) => {
      i.append(...[
        el('div', { style: { display: 'flex', gap: '12px', alignItems: 'center' } }, distriktIkon(zm.typ, 96, 1, Z.ansicht.du?.zeitalter || 0), el('div', el('p', { style: { margin: '0 0 4px' }, text: dd.beschreibung }))),
        el('div.klein', { text: D().bonus(z1(p.bonus)) + (p.quellen?.length ? ': ' + p.quellen.map((q) => `${q.anzahl}× ${q.text} (+${z1(q.wert)})`).join(' · ') : '') }),
        kost ? el('div.st-zeile', symbol('ui', 'zeit'), `${D().dauer}: ${dauerText(kost.dauer)}`) : null,
        kost ? kostenZeilen(kost.kosten, kost.fehlt) : null,
        ersetzt ? el('div.st-hinweis', symbol('ui', 'warnung', { px: 22 }), el('span.gold-t', { text: D().ersetztFrage(ersetzt) })) : null,
        kost?.fehlt ? el('p.gold-t.klein', { text: T.stadt.vormerkenText }) : null,
      ].filter(Boolean));
    }, { breite: 'schmal', fuss: true, beiSchliessen: () => fertig(false) });
    f.fuss.append(el('button.knopf', { text: T.abbrechen, onclick: () => f.schliessen() }),
      el('button.knopf.gold', { onclick: () => { f.o.beiSchliessen = null; f.schliessen(); fertig(true); } }, symbol('ui', kost?.fehlt ? 'uhr' : 'bau'), kost?.fehlt ? D().vormerken : D().bestaetigen));
  });
  if (!ok) return true;   // zurück zur Feldwahl
  const r = await befehl({ art: 'bauen', stadt: zm.stadt, typ: 'distrikt', id: zm.typ, feld, ersetze: ersetzt ? true : undefined, vormerken: kost?.fehlt ? true : undefined });
  if (!r.ok) { fehler(r.fehler); ton('fehler'); return true; }
  ton('klick'); toast(D().inAuftrag(dd.name), 'erfolg', { symbol: 'bau' });
  aufraeumen();
  fenster_.stadt(zm.stadt, 'distrikte');
  return true;
}
