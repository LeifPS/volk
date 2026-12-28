// Spielansicht: Ressourcenleiste, Forschungsanzeige, Auswahlpanel, Aktionsleiste, Minikarte, Meldungen, "Nächste Aktion".
import { el, symbol, toast, fehler, zahl, vorzeichen, dauerText, uhrzeit, balken, fenster, frageJaNein, tip, alleFensterZu, rechtsStapeln } from './basis.js';
import { T } from '../texte.js';
import { Z, an, du, volk, einheit, stadt, feldInfo, eigeneEinheiten, eigeneStaedte, aktuellesFeld, aktuelleHp, aktuellesGold, aktuellesLager, forschungsFortschritt, serverJetzt, stadtAuf, einheitenAuf, besitzerVon, erkundet } from '../kern/zustand.js';
import { befehl, frage } from '../kern/netz.js';
import { EINHEIT, GEB, FORSCHUNG, FREIGESCHALTET_DURCH, VERBESSERUNG, BEFOERDERUNG, BEFOERDERUNGEN, BAUM, ROHSTOFF, CIVIC, RELIGION } from '../../shared/daten/index.js';
import { GELAENDE } from '../../shared/daten/gelaende.js';
import { LAGERGUETER, LAGER_NAMEN } from '../../shared/daten/rohstoffe.js';
import { ZEITALTER } from '../../shared/daten/zeitalter.js';
import { karte } from '../../shared/karte.js';
import { WIRTSCHAFT_TEMPO, FUNKTIONEN } from '../../shared/regeln.js';
import { BREITE, HOEHE, idx, idxE, xVon, yVon, ebeneVon, abstand, umkreis, feldMitte } from '../../shared/hex.js';
import { EB, aktiveEbene, setzeEbene, beiEbenenwechsel } from '../karte/ebene.js';
import { feldzeichenOptionen } from '../karte/feldzeichen.js';
import { zentriereAuf, neuZeichnen, overlay, volkFarbe, grafikSetzen, optionen } from '../karte/render.js';
import { sichtbarerBoden } from '../karte/kamera.js';
import { masse } from '../karte/welt.js';
import { wappenSVG } from './wappen.js';
import { ton } from '../audio.js';
import * as fenster_ from './fenster.js';
import { istSpion, einheitTitel, formationName, formationKnoepfe, spionZeilen, spionAktionen, horchpostenZeilen } from './spionage.js';
import { FORMATION } from '../../shared/daten/spionage.js';
import { zeigeKampfvorschau } from './kampfvorschau.js';

const ZIVIL = new Set(['zivil', 'spaeher', 'haendler', 'see_zivil', 'sanitaeter']);
const LUFT = new Set(['jaeger', 'bomber', 'rakete', 'atom']);
const SEE = new Set(['see_zivil', 'see_nah', 'see_fern', 'u_boot', 'traeger', 'transport']);

let kulturEl;
let leiste, ressourcen, forschungsEl, auswahlEl, aktionenEl, miniEl, miniCv, naechsteEl;

const rund = (sym, text, f, id = null) => el('button.rund' + (id ? '#' + id : ''), { onclick: () => { ton('klick'); f(); }, tip: text, 'aria-label': text }, symbol('ui', sym, { px: 30 }));
const leistenknopf = (sym, text, f, id = null) => el('button.leistenknopf' + (id ? '#' + id : ''), { onclick: () => { ton('klick'); f(); }, tip: text, 'aria-label': text }, symbol('ui', sym, { px: 23 }));
let zeitalterEl, meldungKnopf, voelkerEl, feldEl;

export function aufbauen() {
  leiste = el('div#leiste'); ressourcen = el('div#ressourcen');
  zeitalterEl = el('div#zeitalterchip', { tip: () => ZEITALTER[du()?.zeitalter || 0].beschreibung });
  meldungKnopf = leistenknopf('meldung', T.menue.meldungen, () => meldungsListe(), 'meldungsknopf');
  leiste.append(ressourcen, el('div#leiste-rechts', zeitalterEl, meldungKnopf, leistenknopf('lexikon', T.menue.lexikon, () => fenster_.lexikon()), leistenknopf('hilfe', T.menue.hilfe, () => fenster_.hilfe()), leistenknopf('einstellungen', T.menue.einstellungen, () => fenster_.einstellungen())));
  const menue = el('div#menue',
    rund('forschung', T.menue.forschung, () => fenster_.forschung()),
    FUNKTIONEN.civics ? rund('kultur', T.menue.kultur, () => fenster_.kultur()) : null,
    FUNKTIONEN.civics ? rund('krone', T.menue.regierung, () => fenster_.regierung()) : null,
    FUNKTIONEN.religion ? rund('religion', T.menue.religion, () => fenster_.religion()) : null,
    rund('stadt', T.menue.staedte, () => fenster_.reich()),
    rund('diplomatie', T.menue.diplomatie, () => fenster_.diplomatie(), 'diplomatieknopf'),
    rund('sicht', T.spionage.menue, () => fenster_.spionage()),
    rund('rangliste', T.menue.rangliste, () => fenster_.rangliste()),
  );
  forschungsEl = el('div#forschungsanzeige.pix', { onclick: () => fenster_.forschung() });
  kulturEl = el('div#kulturanzeige.pix', { onclick: () => fenster_.kultur() });
  voelkerEl = el('div#voelkerband');
  auswahlEl = el('div#auswahl.pix.versteckt');
  aktionenEl = el('div#aktionen');
  feldEl = el('div#einheitenfeld', aktionenEl, auswahlEl);
  miniCv = el('canvas', { width: BREITE * 3 + 2, height: HOEHE * 3 });
  ebenenKnopf = el('button#ebenenknopf.mk.weit', { onclick: () => ebeneUmschalten(), tip: T.ebene.tip, 'aria-label': T.ebene.tip });
  linsenKnopf = el('button#linsenknopf.mk', { onclick: () => { overlay.linse = overlay.linse === 'religion' ? null : 'religion'; linsenKnopf.classList.toggle('aus', overlay.linse !== 'religion'); ton('klick'); }, tip: T.linseTip, 'aria-label': T.linseTip }, symbol('ui', 'religion', { px: 20 }));
  const zeichenSchalter = (sym, text, feld) => { const k = el('button.mk' + (feldzeichenOptionen[feld] ? '' : '.aus'), { tip: text, 'aria-label': text, onclick: () => { feldzeichenOptionen[feld] = !feldzeichenOptionen[feld]; k.classList.toggle('aus', !feldzeichenOptionen[feld]); ton('klick'); } }, symbol('ui', sym, { px: 20 })); return k; };
  const schalter = (sym, text, feld) => { const k = el('button.mk' + (optionen[feld] === false ? '.aus' : ''), { tip: text, 'aria-label': text, onclick: () => { grafikSetzen({ [feld]: optionen[feld] === false }); k.classList.toggle('aus', optionen[feld] === false); ton('klick'); } }, symbol('ui', sym, { px: 20 })); return k; };
  miniEl = el('div#minikarte.pix', el('div.mk-knoepfe', schalter('karte', 'Sechseck-Raster ein- oder ausblenden', 'raster'), schalter('gruenden', 'Landesgrenzen ein- oder ausblenden', 'grenzen'), zeichenSchalter('nahrung', 'Erträge der Felder zeigen', 'ertraege'), zeichenSchalter('stein', 'Rohstoffe markieren', 'rohstoffe'), FUNKTIONEN.religion ? linsenKnopf : null, ebenenKnopf), miniCv);
  beiEbenenwechsel(() => { minikarteZeichnen(); ebenenKnopfZeichnen(); });
  naechsteEl = el('button#naechste', { onclick: naechsteAktion, tip: T.naechsteTip });
  document.body.append(leiste, menue, el('div#links', forschungsEl, kulturEl), voelkerEl, feldEl, miniEl, naechsteEl, el('div#meldungsleiste'));
  minikarteEingabe();
  an('aenderung', (x) => { aktualisieren(); if (!x.gruppen || x.gruppen.has('nebel') || x.gruppen.has('felder') || x.gruppen.has('staedte') || x.voll) minikarteZeichnen(); });
  an('schild', (o) => { ton('klick'); if (Z.zielmodus) { const x = o.art === 'stadt' ? stadt(o.id)?.feld : aktuellesFeld(einheit(o.id) || {}); if (x != null) zielGewaehlt(x); return; } if (o.art === 'einheit' && Z.auswahl?.art === 'einheit' && Z.auswahl.id === o.id) { const e = einheit(o.id); if (e) zentriereAuf(aktuellesFeld(e), true); return; } waehle(o); });
  an('schild_doppelt', (o) => { if (stadt(o.id)?.volk === Z.volk) fenster_.stadt(o.id); });
  an('schild_rechts', (f) => { if (f != null) { if (Z.zielmodus) zielGewaehlt(f); else befehlAufFeld(f); } });
  an('meldungen', (l) => { for (const m of l) { toast(m.text, m.art === 'warnung' || m.art === 'krieg' ? 'warnung' : m.art === 'eureka' ? 'erfolg' : 'info', { onclick: m.feld != null ? () => springe(m.feld) : null }); if (m.art !== 'zeitalter') ton(m.art === 'forschung' || m.art === 'eureka' ? 'forschung' : m.art === 'bau' ? 'bau' : m.art === 'kampf' || m.art === 'krieg' ? 'warnung' : m.art === 'stadt' ? 'gruendung' : 'meldung'); } });
  setInterval(() => { if (Z.ansicht) { leisteZeichnen(); forschungZeichnen(); naechsteZeichnen(); if (Z.auswahl) auswahlZeichnen(false); } }, 1000);
  setInterval(() => { if (Z.ansicht) minikarteRahmen(); }, 90);
  minikarteZeichnen();
}

export function aktualisieren() {
  if (!Z.ansicht) return;
  leisteZeichnen(); forschungZeichnen(); voelkerZeichnen(); naechsteZeichnen(); auswahlZeichnen(true);
}

// ---------- Leiste ----------
function leisteZeichnen() {
  const d = du(); if (!d) return;
  const r = d.raten;
  const teile = [];
  const res = (sym, wert, rate, tipText, farbe, onclick) => el('span.res', { tip: tipText, onclick }, symbol('ui', sym, { px: 22 }), el('span', { class: farbe || '', text: wert }), rate != null ? el('span.rate.' + (rate >= 0 ? 'gruen-t' : 'rot-t'), { text: vorzeichen(rate, Math.abs(rate) < 10 ? 1 : 0) }) : null);
  teile.push(res('gold', zahl(aktuellesGold()), r.gold, () => einkommenTip(), 'gold-t', () => einkommenFenster()));
  teile.push(res('wissenschaft', zahl(r.wissenschaft, 0), null, T.wissenschaftTip, 'blau-t', () => fenster_.forschung()));
  teile.push(res('kultur', zahl(r.kultur, 0) + '/h', null, T.kulturTip, 'lila-t'));
  if (FUNKTIONEN.religion && (d.glaube || r.glaube)) { const g = (d.glaube || 0) + (r.glaube || 0) * Math.max(0, serverJetzt() - (d.stand_um || serverJetzt())) / 3600000; teile.push(res('glaube', zahl(Math.floor(g)), r.glaube || null, T.glaubeTip, 'gold-t', () => fenster_.religion())); }
  const staedte = eigeneStaedte();
  if (staedte.length) {
    const z = Math.round(staedte.reduce((a, s) => a + (s.raten?.zufriedenheit || 0), 0) / staedte.length);
    teile.push(res(z >= 0 ? 'zufriedenheit' : 'unzufrieden', String(z), null, 'Durchschnittliche Zufriedenheit deiner Städte. Luxusgüter, Tempel und Theater heben sie. Unter 0 wachsen Städte langsamer.', z >= 0 ? 'gruen-t' : 'rot-t', () => fenster_.reich()));
  }
  teile.push(el('span.res-trenner'));
  for (const gut of LAGERGUETER) {
    const menge = aktuellesLager(gut), rate = r.material[gut] || 0;
    if (!menge && !rate && !['holz', 'stein'].includes(gut)) continue;
    teile.push(res(gut, zahl(Math.floor(menge)), rate ? rate : null, T.lagerTip(LAGER_NAMEN[gut], r.kapazitaet[gut]), menge >= r.kapazitaet[gut] - 0.5 ? 'gold-t' : ''));
  }
  { const n = ZEITALTER[d.zeitalter].name; if (zeitalterEl.dataset.n !== n) { zeitalterEl.dataset.n = n; zeitalterEl.replaceChildren(symbol('ui', 'zeitalter', { px: 20 }), n); } const neu = (d.meldungen || []).filter((m) => !m.gelesen && m.id > (d.meldungen_gelesen || 0)).length, alt = meldungKnopf.querySelector('.zahlmarke'); if (neu && d.meldungen_gelesen != null) { if (alt) alt.textContent = Math.min(99, neu); else meldungKnopf.append(el('span.zahlmarke', { text: String(Math.min(99, neu)) })); } else alt?.remove(); }
  if (d.schutz_bis > serverJetzt()) teile.push(el('span.res', { tip: T.neulingsschutz(dauerText(d.schutz_bis - serverJetzt())) }, symbol('ui', 'schild'), el('span.blau-t', { text: dauerText(d.schutz_bis - serverJetzt()) })));
  if (!Z.verbunden && !Z.demo) teile.push(el('span.res.rot-t', { text: '⚠ offline' }));
  ressourcen.replaceChildren(...teile);
}

function einkommenTip() {
  const r = du().raten;
  return `Einkommen pro Stunde: ${vorzeichen(r.gold, 1)} (Einnahmen ${zahl(r.einnahmen, 1)}, Unterhalt ${zahl(r.unterhaltEinheiten + r.unterhaltGebaeude, 1)}). Klicken für Details.`;
}
export function einkommenFenster() {
  const d = du(), r = d.raten;
  fenster('Einkommen pro Stunde', (i) => {
    i.append(
      el('p', el('b', { text: `Einkommen pro Stunde: ${vorzeichen(r.gold, 1)} Gold` })),
      el('table.tabelle',
        el('tr', el('td', 'Einnahmen aus Städten'), el('td.gruen-t', { text: '+' + zahl(r.einnahmen - r.handel, 1) })),
        el('tr', el('td', 'Handelsrouten und Tribut'), el('td.gruen-t', { text: vorzeichen(r.handel, 1) })),
        el('tr', el('td', 'Unterhalt Einheiten (die ersten sind gratis)'), el('td.rot-t', { text: '−' + zahl(r.unterhaltEinheiten, 1) })),
        el('tr', el('td', 'Unterhalt Gebäude (ein Grundkontingent je Stadt ist gratis)'), el('td.rot-t', { text: '−' + zahl(r.unterhaltGebaeude, 1) })),
      ),
      el('h3', { text: 'Städte' }),
      el('table.tabelle', eigeneStaedte().map((s) => el('tr', el('td', s.name), el('td.gold-t', { text: '+' + zahl(s.raten?.g || 0, 1) }), el('td.rot-t', { text: s.raten?.unterhalt ? '−' + zahl(s.raten.unterhalt, 1) : '' })))),
      el('p.klein', { text: 'Ist das Einkommen negativ und die Kasse leer, wirst du gewarnt. Erst wenn du online bist und nach einer Gnadenfrist werden schwache Einheiten geschwächt. Solange du offline bist, passiert nichts: Der Unterhalt friert bei 0 Gold einfach ein.' }),
    );
  }, { breite: 'schmal' });
}

// ---------- Forschung ----------
/** Eureka-Zeile im Fortschritts-Panel: Bedingung der aktiven Forschung/Civic (oder "erfüllt") und Zähler aller Eurekas. */
function eurekaZeile(art, id, daten) {
  const e = du()?.eurekas; const eu = daten?.eureka; if (!eu) return null;
  const erfuellt = !!e?.erfuellt?.[art + ':' + id], st = e?.stand?.[art]?.[id];
  const anzahl = Object.keys(e?.erfuellt || {}).filter((k) => k.startsWith(art + ':')).length;
  const text = erfuellt ? T.eurekaErfuellt : eu.text + (st && st[1] > 1 ? ` (${st[0]}/${st[1]})` : '');
  return el('div.eureka-zeile' + (erfuellt ? '.erfuellt' : ''), { tip: `${art === 'f' ? T.baum.eurekaTitel : T.kultur.baum.eurekaTitel}: ${eu.text} · ${T.eurekaZaehler(anzahl)}` }, symbol('ui', 'eureka', { px: 16 }), el('span', { text }));
}
/** Ring um ein Symbol, der sich mit dem Fortschritt füllt */
export function ring(p, bild, farbe = '') { const r = el('div.ring' + (farbe ? '.' + farbe : ''), { html: '<svg viewBox="0 0 62 62"><circle cx="31" cy="31" r="27.5"/><circle class="w" cx="31" cy="31" r="27.5" pathLength="100"/></svg>' }); r.append(bild); r.querySelector('.w').style.strokeDasharray = Math.max(0, Math.min(100, p * 100)) + ' 200'; return r; }
/** Anzeige links: nur Zahlen ändern, solange dieselbe Forschung läuft (damit nichts flackert) */
function fortschrittsTafel(ziel, schluessel, bauen, p, rest) {
  if (ziel.dataset.k !== schluessel) { ziel.dataset.k = schluessel; ziel.replaceChildren(...bauen()); }
  const w = ziel.querySelector('.ring .w'); if (w) w.style.strokeDasharray = Math.max(0, Math.min(100, p * 100)) + ' 200'; const a = ziel.querySelectorAll('.fo-rest span'); if (a.length) { a[0].textContent = Math.floor(p * 100) + ' %'; a[1].textContent = rest; }
}
/** Kultur-Anzeige unter der Forschung: aktive Civic mit Fortschritt und Restzeit (aus den Kulturpunkten pro Stunde). */
function kulturZeichnen() {
  const c = du()?.civics; if (!kulturEl) return; if (!c) { kulturEl.classList.add('versteckt'); return; } kulturEl.classList.remove('versteckt');
  const civ = c.aktiv ? CIVIC[c.aktiv] : null; kulturEl.classList.toggle('blink', !civ); if (!civ) { fortschrittsTafel(kulturEl, 'leer', () => [el('div.fo-zeile', symbol('ui', 'kultur', { px: 48 }), el('div.fo-text', el('div.fo-name', { text: T.kultur.keine })))], 0, ''); return; }
  const seit = Math.max(0, serverJetzt() - (du().stand_um || serverJetzt())), p = Math.min(1, ((c.punkte || 0) + (c.rate || 0) * seit / 3600000) / civ.kosten), rest = c.fertig_um ? c.fertig_um - serverJetzt() : null;
  fortschrittsTafel(kulturEl, c.aktiv + JSON.stringify(du()?.eurekas?.stand?.c?.[c.aktiv] || 0) + !!du()?.eurekas?.erfuellt?.['c:' + c.aktiv], () => [el('div.fo-zeile', ring(p, symbol('ui', 'kultur', { px: 48 }), 'lila'), el('div.fo-text', el('div.fo-name', { text: civ.name }), el('div.fo-rest', el('span'), el('span')), eurekaZeile('c', c.aktiv, civ)))], p, rest != null ? dauerText(rest) : T.kultur.keineKultur);
}
function forschungZeichnen() {
  kulturZeichnen(); const f = du()?.forschung; if (!f) return; const fo = f.aktiv ? FORSCHUNG[f.aktiv] : null; forschungsEl.classList.toggle('blink', !fo);
  if (!fo) { fortschrittsTafel(forschungsEl, 'leer', () => [el('div.fo-zeile', symbol('ui', 'forschung', { px: 48 }), el('div.fo-text', el('div.fo-name.umbruch', { text: T.keineForschung })))], 0, ''); return; }
  const p = forschungsFortschritt(), rest = f.fertig_um ? f.fertig_um - serverJetzt() : null;
  fortschrittsTafel(forschungsEl, f.aktiv + JSON.stringify(du()?.eurekas?.stand?.f?.[f.aktiv] || 0) + !!du()?.eurekas?.erfuellt?.['f:' + f.aktiv], () => [el('div.fo-zeile', ring(p, symbol('forschung', f.aktiv, { px: 48 })), el('div.fo-text', el('div.fo-name', { text: fo.name }), el('div.fo-rest', el('span'), el('span')), eurekaZeile('f', f.aktiv, fo)))], p, dauerText(rest));
}
// ---------- Bekannte Völker ----------
let voelkerSig = '';
function voelkerZeichnen() {
  const a = Z.ansicht, l = Object.values(a.voelker || {}).filter((o) => o.id !== Z.volk && o.bekannt && ['spieler', 'ki'].includes(o.art)).sort((x, y) => (x.art === 'spieler' ? 0 : 1) - (y.art === 'spieler' ? 0 : 1) || x.name.localeCompare(y.name, 'de')), offen = Object.values(a.angebote || {}).filter((x) => x.an === Z.volk || (x.auto && !x.zustimmung?.[Z.volk]));
  const s = JSON.stringify([l.map((o) => { const d = a.diplomatie[o.id] || {}; return [o.id, o.farbe, o.online, !!d.krieg, !!d.buendnis, !!d.offene_grenzen]; }), offen.map((x) => x.von)]); if (s === voelkerSig) return; voelkerSig = s;
  voelkerEl.replaceChildren(...l.slice(0, 12).map((o) => { const d = a.diplomatie[o.id] || {}, lage = d.krieg ? 'krieg' : d.buendnis ? 'buendnis' : d.offene_grenzen ? 'offene_grenzen' : null, m = el('button.volkmarke', { onclick: () => { ton('klick'); fenster_.diplomatie(o.id); }, tip: o.name + (d.krieg ? ' · im Krieg' : d.buendnis ? ' · verbündet' : d.offene_grenzen ? ' · offene Grenzen' : ' · Frieden') + (o.online ? ' · online' : ''), 'aria-label': o.name, html: wappenSVG(o) }); if (lage) m.append(symbol('ui', lage, { px: 22, klasse: 'lage' })); if (o.online) m.append(el('i.online')); if (offen.some((x) => x.von === o.id)) m.append(el('span.zahlmarke', { style: { position: 'absolute', right: '-4px', top: '-3px' }, text: '!' })); return m; }));
  const k = document.getElementById('diplomatieknopf'); if (k) { k.querySelector('.zahlmarke')?.remove(); if (offen.length) k.append(el('span.zahlmarke', { text: String(offen.length) })); }
}

// ---------- Auswahl ----------
export function waehle(a) {
  if (a && (a.art !== Z.auswahl?.art || a.id !== Z.auswahl?.id)) { feldEl?.classList.remove('neu'); void feldEl?.offsetWidth; feldEl?.classList.add('neu'); setTimeout(() => feldEl?.classList.remove('neu'), 700); }
  Z.auswahl = a;
  Z.zielmodus = null;
  overlay.reichweite = null; overlay.ziele = null; overlay.pfad = null;
  if (a?.art === 'einheit') {
    const e = einheit(a.id);
    const d = e && EINHEIT[e.typ];
    if (d && d.fern && d.reichweite && e.volk === Z.volk && !['rakete', 'atom'].includes(d.klasse)) overlay.reichweite = umkreis(aktuellesFeld(e), d.reichweite).filter((i) => i !== aktuellesFeld(e));
  }
  auswahlZeichnen(true);
  neuZeichnen();
}

let letzteAuswahlZeichnung = '';
function auswahlZeichnen(voll) {
  const a = Z.auswahl;
  if (!a) { auswahlEl.classList.add('versteckt'); aktionenEl.replaceChildren(); return; }
  if (a.art === 'einheit') {
    const e = einheit(a.id);
    if (!e) { Z.auswahl = null; return auswahlZeichnen(true); }
    const schl = JSON.stringify(e) + Math.floor(serverJetzt() / 1000);
    if (!voll && schl === letzteAuswahlZeichnung) return;
    letzteAuswahlZeichnung = schl;
    einheitPanel(e);
    if (voll) einheitAktionen(e);
  } else if (a.art === 'stadt') {
    const s = stadt(a.id);
    if (!s) { Z.auswahl = null; return auswahlZeichnen(true); }
    stadtPanel(s);
    if (voll) stadtAktionen(s);
  } else if (a.art === 'feld') {
    feldPanel(a.id);
    if (voll) aktionenEl.replaceChildren();
  }
  auswahlEl.classList.remove('versteckt');
}

function zeile(sym, text, tipText) { return el('div.ap-zeile', { tip: tipText }, sym ? symbol('ui', sym) : null, el('span', { text })); }
const wert = (sym, text, tipText, plus) => el('div.ap-wert', { tip: tipText }, symbol('ui', sym, { px: 22 }), el('span', { text: String(text) }), plus ? el('small', { text: plus }) : null);
const bildRund = (kat, id, farbe, o = {}) => el('div.ap-bild' + (o.eckig ? '.rechteckig' : ''), { style: farbe ? '--vf:' + farbe : null }, symbol(kat, id, { farbe, px: 78, ...o }));

function einheitPanel(e) {
  const d = EINHEIT[e.typ] || { name: e.tier || '?', staerke: 16 };
  const v = volk(e.volk);
  const eigen = e.volk === Z.volk;
  const hp = aktuelleHp(e);
  const bonus = FORMATION.stufen[e.formation || 0]?.bonus || 0, fText = e.formation ? ` Als ${formationName(e)} aus ${1 + e.formation} Einheiten +${bonus}.` : '';
  const kinder = [
    el('div.ap-kopf', bildRund(e.tier ? 'tier' : 'einheit', e.tier || e.typ, v?.farbe), el('div', { style: { flex: 1, minWidth: 0 } }, el('h2', { text: e.tier ? { wolf: 'Wolfsrudel', baer: 'Bär', tiger: 'Tiger', jaguar: 'Jaguar', krokodil: 'Krokodil', schneeleopard: 'Schneeleopard' }[e.tier] || 'Raubtier' : einheitTitel(e) }), el('div.klein', { text: (v?.name || (e.tier ? 'Wildtier' : '?')) + (d.zeitalter != null ? ' · ' + (ZEITALTER[d.zeitalter]?.name || '') : '') }),
      el('div.ap-hp', { tip: `Lebenspunkte ${Math.round(hp)}/100` + (eigen && e.heilrate && hp < 100 ? ` · heilt ${Math.round(e.heilrate)}/h` : '') }, balken(hp / 100, hp > 60 ? '' : hp > 30 ? 'gold' : 'rot'), el('b', { text: Math.round(hp) + ' / 100' })))),
    el('div.ap-werte',
      wert('staerke', d.staerke + bonus, 'Kampfstärke: gilt im Nahkampf und bei der Verteidigung.' + fText, bonus ? '+' + bonus : null),
      d.fern ? wert('fernkampf', d.fern + bonus, 'Fernkampfstärke: nur beim Fernangriff.' + fText, bonus ? '+' + bonus : null) : null,
      d.reichweite ? wert('reichweite', d.reichweite, 'Reichweite: So viele Felder weit kann die Einheit angreifen.') : null,
      d.tempo ? wert('tempo', d.tempo, 'Tempo: je höher, desto schneller marschiert sie.') : null,
      wert('sicht', e.sicht || d.sicht || 2, 'Sicht: So viele Felder deckt die Einheit auf.')),
  ];
  if (eigen && istSpion(e)) kinder.push(...spionZeilen(e, zeile));
  if (eigen) {
    if (e.pfad?.length) kinder.push(zeile('zeit', 'Ankunft: ' + uhrzeit(e.pfad[e.pfad.length - 1].t) + ' (in ' + dauerText(e.pfad[e.pfad.length - 1].t - serverJetzt()) + ')'));
    if (e.arbeit) kinder.push(el('div', zeile('arbeiten', (e.arbeit.rep ? 'Setzt instand: ' : 'Baut ') + VERBESSERUNG[e.arbeit.id]?.name), balken((serverJetzt() - e.arbeit.start) / (e.arbeit.fertig_um - e.arbeit.start), 'gold'), el('div.klein', { text: 'fertig in ' + dauerText(e.arbeit.fertig_um - serverJetzt()) })));
    if (e.abkling_bis > serverJetzt()) kinder.push(zeile('zeit', 'Erholt sich vom Kampf: noch ' + dauerText(e.abkling_bis - serverJetzt()), 'Nach einem Angriff braucht jede Einheit eine Pause.'));
    if (e.route) kinder.push(zeile('handel', `Handelsroute ${stadt(e.route.von)?.name || '?'} ↔ ${stadt(e.route.nach)?.name || '?'}` + (e.route.aktiv ? '' : ' (unterwegs)')));
    if (e.ep != null && e.baum) {
      kinder.push(el('div', zeile('befoerderung', `Stufe ${e.stufe || 1}` + (e.ep_max != null ? ` · Erfahrung ${e.ep} / ${e.ep_max}` : ' · Höchststufe'), 'Wie in Civ 6: Der Balken füllt sich im Kampf. Ist er voll, wählst du eine Beförderung – danach beginnt er von vorn. Höchstens 5 Beförderungen je Einheit.'),
        e.ep_max != null ? balken(Math.min(1, e.ep / e.ep_max), 'gold') : null));
      if (e.bef?.length) kinder.push(el('div.klein', { text: e.bef.map((b) => BEFOERDERUNG[b]?.name).join(' · ') }));
    }
    if (e.unterversorgt) kinder.push(el('div.rot-t', { text: 'Unterversorgt (Goldmangel): schwächer, heilt nicht.' }));
    if (d.unterhalt) kinder.push(el('div.klein', { text: `Unterhalt ${zahl(d.unterhalt * WIRTSCHAFT_TEMPO * (1 + (e.formation || 0)), 1)} Gold/h (ein Grundkontingent an Einheiten ist gratis)` }));
  }
  // Transportschiff: wer ist an Bord? (antippen = auswählen, dann Rechtsklick an Land zum Aussteigen)
  if (eigen && d.faehigkeiten?.includes('transport')) {
    const bord = Object.values(Z.ansicht.einheiten).filter((x) => x.in === e.id);
    kinder.push(el('div.klein', { style: { marginTop: '4px' }, text: `An Bord: ${bord.length} / ${(2 + (e.bef || []).reduce((a, b) => a + (BEFOERDERUNG[b]?.wirkung?.plaetze || 0), 0)) * (1 + (e.formation || 0))}` + (bord.length ? ' (antippen, dann Rechtsklick an Land zum Aussteigen)' : ' (Landeinheiten einfach auf das Schiff ziehen)') }));
    for (const x of bord) kinder.push(el('button.knopf.klein', { onclick: () => waehle({ art: 'einheit', id: x.id }) }, symbol('einheit', x.typ, { farbe: v?.farbe, px: 16 }), el('span', { text: EINHEIT[x.typ]?.name || x.typ })));
  }
  if (eigen && LUFT.has(d.klasse) && !['rakete', 'atom'].includes(d.klasse)) {
    const bord = Object.values(Z.ansicht.einheiten).filter((x) => x.in === e.id);
    if (bord.length) {
      kinder.push(el('div.klein', { style: { marginTop: '4px' }, text: `Fallschirmjäger an Bord: ${bord.length} / ${1 + (e.formation || 0)} (antippen, dann „Abspringen“)` }));
      for (const x of bord) kinder.push(el('button.knopf.klein', { onclick: () => waehle({ art: 'einheit', id: x.id }) }, symbol('einheit', x.typ, { farbe: v?.farbe, px: 16 }), el('span', { text: EINHEIT[x.typ]?.name || x.typ })));
    }
  }
  if (eigen && e.in && Z.ansicht.einheiten[e.in]) { const tr = Z.ansicht.einheiten[e.in]; kinder.push(el('div.gold-t.klein', { text: LUFT.has(EINHEIT[tr.typ]?.klasse) ? `Sitzt im ${EINHEIT[tr.typ]?.name}. Flieg mit dem Flugzeug und spring mit „Abspringen“ ab.` : `An Bord von ${EINHEIT[tr.typ]?.name}. Rechtsklick an Land zum Aussteigen.` })); }
  if (d.beschreibung) kinder.push(el('div.ap-text', { text: d.beschreibung }));
  auswahlEl.replaceChildren(...kinder);
}

function aktKnopf(sym, text, f, o = {}) {
  return el('button.knopf' + (o.gold ? '.gold' : '') + (o.rot ? '.rot' : ''), { onclick: f, tip: o.tip || text, disabled: o.aus || null }, symbol('ui', sym, { px: 30 }), el('span', { text }));
}

async function ausfuehren(b, erfolgText) {
  const r = await befehl(b);
  if (!r.ok) { fehler(r.fehler); ton('fehler'); return null; }
  if (erfolgText) toast(erfolgText, 'erfolg');
  ton('klick');
  return r;
}

function einheitAktionen(e) {
  if (e.volk !== Z.volk) { aktionenEl.replaceChildren(); return; }
  const d = EINHEIT[e.typ];
  const k = [];
  const B = T.befehle, BT = T.befehlTips;
  if (e.umruestung) {
    k.push(el('div.aktion-status', { tip: `Wird zu ${EINHEIT[e.umruestung.zu]?.name} aufgerüstet. Bis dahin nicht einsatzbereit.` }, symbol('ui', 'aufruesten'), el('span', { text: `→ ${EINHEIT[e.umruestung.zu]?.name}` }), el('b', { text: dauerText(Math.max(0, e.umruestung.fertig_um - serverJetzt())) })));
    k.push(aktKnopf('aufloesen', B.aufloesen, async () => { if (await frageJaNein('Einheit auflösen?', `${d.name} wird aufgelöst. Die Aufrüstung geht verloren.`, 'Auflösen')) ausfuehren({ art: 'aufloesen', einheit: e.id }); }, { tip: BT.aufloesen }));
    aktionenEl.replaceChildren(...k); return;
  }
  // Verdeckter Spion: nur Spionage-Befehle (und Auflösen)
  if (istSpion(e) && e.spion) {
    k.push(...spionAktionen(e, aktKnopf, ausfuehren, ton));
    k.push(aktKnopf('aufloesen', B.aufloesen, async () => { if (await frageJaNein('Spion auflösen?', `${d.name} wird aufgelöst.`, 'Auflösen')) ausfuehren({ art: 'aufloesen', einheit: e.id }); }, { tip: BT.aufloesen }));
    aktionenEl.replaceChildren(...k); return;
  }
  if (istSpion(e)) k.push(...spionAktionen(e, aktKnopf, ausfuehren, ton));
  if (e.flug_bis && e.flug_bis > serverJetzt()) {
    k.push(el('div.klein', { text: (ebeneVon(e.feld) === 1 ? T.ebene.imAnflugAll : T.ebene.imAnflugErde) + ' ' + dauerText(Math.max(0, e.flug_bis - serverJetzt())) + '.' }));
    aktionenEl.replaceChildren(...k); return;
  }
  // Start ins All bzw. Landung auf der Erde (nur für raumtaugliche Einheiten)
  if (d.faehigkeiten?.includes('raumschiff') || d.faehigkeiten?.includes('raumtauglich')) {
    const f = aktuellesFeld(e);
    const st = Z.ansicht.staedte[feldInfo(f)?.s];
    if (ebeneVon(f) === 0 && st && st.feld === f && st.volk === Z.volk) k.push(aktKnopf('stern_voll', T.ebene.starten, () => ausfuehren({ art: 'ebene_wechseln', einheit: e.id }).then((r) => { if (r) { ton('gruendung'); springe(r.feld); } }), { gold: true, tip: T.ebene.startenTip }));
    if (ebeneVon(f) === 1 && GELAENDE[karte().gelaende[f]]?.id === 'erdorbit') k.push(aktKnopf('pfeil_links', T.ebene.landen, () => ausfuehren({ art: 'ebene_wechseln', einheit: e.id }).then((r) => { if (r) { ton('gruendung'); springe(r.feld); } }), { gold: true, tip: T.ebene.landenTip }));
  }
  if (d.faehigkeiten?.includes('gesandtschaft')) {
    const fremd = Object.values(Z.ansicht.staedte).find((st) => st.volk !== Z.volk && abstand(st.feld, aktuellesFeld(e)) <= 1 && ['spieler', 'ki'].includes(volk(st.volk)?.art));
    k.push(aktKnopf('diplomatie', T.gesandter.knopf, () => ausfuehren({ art: 'gesandtschaft', einheit: e.id }).then((r) => { if (r) { ton('gruendung'); toast(T.gesandter.fertig, 'erfolg'); } }), { gold: true, tip: fremd ? T.gesandter.tip(fremd.name) : T.gesandter.hinweis, aus: !fremd }));
  }
  if (FUNKTIONEN.religion && d.faehigkeiten?.includes('missionieren') && e.religion) {
    k.push(el('div.klein', { text: (RELIGION[e.religion]?.name || '') + ' · ' + T.religion.ladungen(e.ladungen || 0) }));
    k.push(aktKnopf('religion', T.religion.missionieren, () => ausfuehren({ art: 'missionieren', einheit: e.id }, null), { gold: true, tip: T.religion.missionierenTip }));
    if (d.faehigkeiten.includes('glaubenskampf')) k.push(aktKnopf('angriff', T.religion.glaubenskampf, () => zielmodus('glaubenskampf', e), { tip: T.religion.glaubenskampfTip }));
    if (d.faehigkeiten.includes('inquisition')) k.push(aktKnopf('kreuz', T.religion.inquisition, () => ausfuehren({ art: 'inquisition', einheit: e.id }), { tip: T.religion.inquisitionTip }));
  }
  if (d.faehigkeiten?.includes('gruenden')) k.push(aktKnopf('gruenden', B.gruenden, async () => { const r = await ausfuehren({ art: 'stadt_gruenden', einheit: e.id }); if (r) { ton('gruendung'); waehle({ art: 'stadt', id: r.stadt }); fenster_.tutorialEreignis('stadt_gegruendet'); } }, { gold: true, tip: BT.gruenden }));
  if (d.faehigkeiten?.includes('arbeiten') || d.faehigkeiten?.includes('see_arbeiten')) {
    k.push(aktKnopf('arbeiten', B.arbeiten, () => verbesserungWaehlen(e), { tip: BT.arbeiten }));
    if (d.faehigkeiten?.includes('arbeiten')) {
      if (e.strassenbau) k.push(el('div.aktion-status', { tip: 'Der Arbeiter baut Feld für Feld eine Straße bis zur Stadt.' }, symbol('ui', 'karte'), el('span', { text: 'Straße nach ' + (stadt(e.strassenbau.ziel)?.name || '?') })));
      else k.push(aktKnopf('karte', 'Straße bauen', () => strasseZuStadt(e), { tip: 'Baut eine durchgehende Straße bis zu einer deiner Städte – Feld für Feld, ganz von selbst.' }));
    }
    k.push(aktKnopf('auto_arbeit' in {} ? 'arbeiten' : 'arbeiten', B.auto_arbeit, () => ausfuehren({ art: 'modus', einheit: e.id, modus: 'auto_arbeit' }, 'Der Arbeiter arbeitet jetzt selbstständig.'), { tip: BT.auto_arbeit }));
    if (e.arbeit || e.strassenbau) k.push(aktKnopf('kreuz', 'Bau abbrechen', () => ausfuehren({ art: 'arbeit_abbrechen', einheit: e.id })));
  }
  if (d.faehigkeiten?.includes('handel')) k.push(aktKnopf('handel', B.handel, () => zielmodus('handel', e), { tip: BT.handel }));
  if (d.faehigkeiten?.includes('luftlandung')) {
    const tr = e.in ? Z.ansicht.einheiten[e.in] : null;
    if (tr && LUFT.has(EINHEIT[tr.typ]?.klasse)) {
      k.push(aktKnopf('luft', 'Abspringen', () => zielmodus('luftlandung', e), { gold: true, tip: 'Springt auf das Feld, über dem das Flugzeug gerade ist (es muss frei sein). Danach sofort kampfbereit; Städte erobern geht erst nach 30 Minuten.' }));
    } else if (!e.in) {
      const f = aktuellesFeld(e);
      const flieger = Object.values(Z.ansicht.einheiten).find((x) => x.volk === Z.volk && aktuellesFeld(x) === f && ['jaeger', 'bomber'].includes(EINHEIT[x.typ]?.klasse) && !x.pfad?.length && Object.values(Z.ansicht.einheiten).filter((y) => y.in === x.id).length + 1 <= 1 + (x.formation || 0));
      const sperre = Math.max(0, (e.abkling_bis || 0) - serverJetzt(), (e.sprung_bis || 0) - serverJetzt());
      if (sperre > 0) k.push(aktKnopf('luft', 'In Flugzeug steigen', null, { aus: true, tip: `Nach einem Kampf oder Absprung erst wieder in ${Math.ceil(sperre / 60000)} min.` }));
      else k.push(aktKnopf('luft', 'In Flugzeug steigen', flieger ? () => ausfuehren({ art: 'fallschirm_einsteigen', einheit: e.id, flugzeug: flieger.id }, `Der Fallschirmjäger sitzt im ${EINHEIT[flieger.typ].name}. Flieg los und spring ab, wo du willst.`) : null, { aus: !flieger, tip: flieger ? `Steigt in den ${EINHEIT[flieger.typ].name} auf diesem Feld (ein Fallschirmjäger je Flugzeug, Staffel 2, Geschwader 3).` : 'Dafür muss ein eigenes Flugzeug mit freiem Platz auf demselben Feld stehen, etwa in einer Stadt mit Flugfeld.' }));
    }
  }
  // Flugzeug mit Fallschirmjäger an Bord: direkt von hier abspringen lassen
  if (LUFT.has(d.klasse) && !['rakete', 'atom'].includes(d.klasse) && e.volk === Z.volk) {
    const fj = Object.values(Z.ansicht.einheiten).find((x) => x.in === e.id && EINHEIT[x.typ]?.faehigkeiten?.includes('luftlandung'));
    if (fj) k.push(aktKnopf('luft', 'Fallschirmjäger abspringen', () => zielmodus('luftlandung', fj), { gold: true, tip: 'An Bord: ' + EINHEIT[fj.typ].name + '. Springt auf das freie Feld unter dem Flugzeug. Pro Feld passt nur einer – weitere springen woanders ab.' }));
  }
  if (d.klasse === 'atom' || d.klasse === 'rakete') {
    // Raketen und Atomwaffen: Einmal-Waffen mit großer Reichweite; bewegen sich wie Flugzeuge (Rechtsklick)
    if (e.pfad?.length) k.push(aktKnopf('kreuz', B.anhalten, () => ausfuehren({ art: 'anhalten', einheit: e.id })));
    if (d.klasse === 'atom') k.push(aktKnopf('atom', B.atomschlag, () => zielmodus('atomschlag', e), { rot: true }));
    else k.push(aktKnopf('angriff', B.luftangriff, () => zielmodus('luftangriff', e), { tip: `Trifft Ziele bis ${d.reichweite} Felder vom aktuellen Standort. Zum Verlegen: Rechtsklick (am Handy lange drücken) auf ein Feld, eine eigene Stadt oder einen Träger – von dort reicht sie wieder ${d.reichweite} Felder.` }));
  } else if (LUFT.has(d.klasse)) {
    // Flugzeuge: bewegen sich wie andere Einheiten, greifen wie Fernkämpfer an, bilden Staffeln und Geschwader
    if (e.pfad?.length) k.push(aktKnopf('kreuz', B.anhalten, () => ausfuehren({ art: 'anhalten', einheit: e.id })));
    k.push(aktKnopf('erkunden', B.erkunden, () => ausfuehren({ art: 'modus', einheit: e.id, modus: 'erkunden' }, 'Das Flugzeug erkundet jetzt selbstständig.'), { tip: BT.erkunden }));
    k.push(...formationKnoepfe(e, aktKnopf, ausfuehren, frageJaNein, ton));
  } else {
    if (e.pfad?.length) k.push(aktKnopf('kreuz', B.anhalten, () => ausfuehren({ art: 'anhalten', einheit: e.id })));
    k.push(aktKnopf('erkunden', B.erkunden, () => ausfuehren({ art: 'modus', einheit: e.id, modus: 'erkunden' }, 'Die Einheit erkundet jetzt selbstständig.'), { tip: BT.erkunden }));
    if (!ZIVIL.has(d.klasse)) {
      k.push(aktKnopf('befestigen', B.befestigen, () => ausfuehren({ art: 'modus', einheit: e.id, modus: 'befestigt' }), { tip: BT.befestigen }));
      k.push(...formationKnoepfe(e, aktKnopf, ausfuehren, frageJaNein, ton));
      const f = feldInfo(aktuellesFeld(e));
      if ((f?.v || f?.d) && besitzerVon(aktuellesFeld(e)) && besitzerVon(aktuellesFeld(e)) !== Z.volk) k.push(aktKnopf('pluendern', B.pluendern, () => ausfuehren({ art: 'pluendern', einheit: e.id }), { tip: BT.pluendern }));
    }
    k.push(aktKnopf(e.modus === 'schlafen' ? 'tag' : 'schlafen', e.modus === 'schlafen' ? B.wach : B.schlafen, () => ausfuehren({ art: 'modus', einheit: e.id, modus: e.modus === 'schlafen' ? 'wach' : 'schlafen' }), { tip: BT.schlafen }));
  }
  if (e.befoerderbar) k.push(aktKnopf('befoerderung', B.befoerdern, () => befoerderungWaehlen(e), { gold: true }));
  const hat = (art, id) => { const f = FREIGESCHALTET_DURCH[art + ':' + id]; return !f || !!du().forschung.erforscht[f]; };
  if (e.aufruesten && d.upgrade && hat('option', 'aufruesten') && hat('einheit', d.upgrade)) k.push(aktKnopf('aufruesten', B.aufruesten, () => ausfuehren({ art: 'aufruesten', einheit: e.id }), { tip: `${BT.aufruesten} Zu ${EINHEIT[d.upgrade]?.name}: ` + Object.entries(e.aufruesten).map(([g, n]) => n + ' ' + (LAGER_NAMEN[g] || g)).join(', ') + (e.aufruesten_dauer ? ', Dauer ' + dauerText(e.aufruesten_dauer) : '') }));
  k.push(aktKnopf('aufloesen', B.aufloesen, async () => { if (await frageJaNein('Einheit auflösen?', `${d.name} wird aufgelöst. Du bekommst einen kleinen Teil des Goldes zurück.`, 'Auflösen')) ausfuehren({ art: 'aufloesen', einheit: e.id }); }, { tip: BT.aufloesen }));
  aktionenEl.replaceChildren(...k);
}

/** Zielstadt für eine durchgehende Straße wählen. */
function strasseZuStadt(e) {
  const von = aktuellesFeld(e);
  const l = eigeneStaedte().filter((s) => s.feld !== von).sort((a, b) => abstand(von, a.feld) - abstand(von, b.feld));
  const f = fenster('Straße bauen – zu welcher Stadt?', (i) => {
    i.append(el('p.klein', { text: 'Der Arbeiter baut die beste Wegart, die du kennst, Feld für Feld bis zur Stadt. Felder mit gleich gutem Weg überspringt er. Gebaut wird durch eigenes und herrenloses Gebiet.' }));
    if (!l.length) i.append(el('p', { text: 'Du brauchst eine zweite Stadt.' }));
    i.append(el('div.karte-liste', l.map((s) => el('div.eintrag', {
      onmouseenter: async () => { try { const w = await frage({ art: 'weg', einheit: e.id, ziel: s.feld }); overlay.pfad = w.pfad ? { felder: w.pfad, ok: true } : null; neuZeichnen(); } catch { /* nur Vorschau */ } },
      onclick: async () => { f.schliessen(); overlay.pfad = null; neuZeichnen(); const r = await ausfuehren({ art: 'strasse_bauen', einheit: e.id, stadt: s.id }); if (r) toast(r.fertig ? `Die Straße nach ${s.name} ist schon fertig.` : `Straße nach ${s.name}: ${r.felder} Felder.`, 'erfolg', { symbol: 'karte' }); },
    }, symbol('stadt', 'stadt', { farbe: du().farbe, zeitalter: s.zeitalter || 0, px: 40 }), el('div', el('b', { text: s.name }), el('div.klein', { text: `${abstand(von, s.feld)} Felder entfernt` }))))));
  }, { breite: 'schmal', beiSchliessen: () => { overlay.pfad = null; neuZeichnen(); } });
}

async function verbesserungWaehlen(e) {
  let l;
  try { l = (await frage({ art: 'verbesserungen', einheit: e.id })).liste; } catch (err) { return fehler(err.message); }
  const f = fenster('Was soll hier gebaut werden?', (i) => {
    if (!l.length) i.append(el('p', { text: 'Hier kann dieser Arbeiter gerade nichts bauen. Felder müssen in deinen Grenzen liegen; viele Verbesserungen brauchen erst eine Forschung.' }));
    i.append(el('div.karte-liste', l.map((x) => el('div.eintrag' + (x.grund ? '.aus' : ''), { onclick: async () => { if (x.grund) return fehler(x.grund); f.schliessen(); const r = await ausfuehren({ art: 'arbeiten', einheit: e.id, verbesserung: x.id }, VERBESSERUNG[x.id].name + (x.reparatur ? ' wird instand gesetzt.' : ' wird gebaut.')); if (r) fenster_.tutorialEreignis('verbesserung'); } },
      symbol('verbesserung', x.id, { px: 48, farbe: du().farbe }), el('div', el('b', { text: VERBESSERUNG[x.id].name + (x.reparatur ? ' – instand setzen' : '') }), el('div.klein', { text: x.reparatur ? 'Geplündert: Der Arbeiter setzt sie in einem Viertel der Bauzeit wieder instand.' : VERBESSERUNG[x.id].beschreibung }), el('div.klein', { text: x.grund || 'Dauer: ' + dauerText(x.dauer) }))))));
  }, { breite: 'mittel' });
}

function befoerderungWaehlen(e) {
  const baum = e.baum;
  const hat = new Set(e.bef || []);
  const alle = BEFOERDERUNGEN.filter((p) => p.baum === baum);
  const frei = (p) => !hat.has(p.id) && (p.voraussetzung.length === 0 || p.voraussetzung.some((v) => hat.has(v)));
  const f = fenster('Beförderung wählen: ' + (BAUM[baum]?.name || ''), (i) => {
    i.append(el('p.klein', { text: `Stufe ${e.stufe || 1} → ${(e.stufe || 1) + 1}. Wähle eine Beförderung: Stufe I ist frei wählbar, höhere Stufen brauchen eine der genannten Beförderungen. Sie heilt 50 Lebenspunkte und der Erfahrungsbalken beginnt von vorn.` }));
    for (const st of [1, 2, 3, 4]) {
      const l = alle.filter((p) => p.stufe === st);
      if (!l.length) continue;
      i.append(el('h4', { text: 'Stufe ' + ['I', 'II', 'III', 'IV'][st - 1] }));
      i.append(el('div.karte-liste', l.map((p) => {
        const ok = frei(p), hab = hat.has(p.id);
        const braucht = p.voraussetzung.length ? 'Braucht: ' + p.voraussetzung.map((v) => BEFOERDERUNG[v]?.name).join(' oder ') : '';
        return el('div.eintrag' + (ok ? '' : '.aus'), { onclick: ok ? async () => { f.schliessen(); await ausfuehren({ art: 'befoerdern', einheit: e.id, befoerderung: p.id }, p.name + '!'); } : null },
          symbol('ui', 'befoerderung', { px: 24 }),
          el('div', el('b', { text: p.name + (hab ? ' ✓' : '') }), el('div.klein', { text: p.beschreibung }), braucht && !hab ? el('div.klein', { text: braucht }) : null));
      })));
    }
  }, { breite: 'mittel' });
}

function stadtPanel(s) {
  const v = volk(s.volk);
  const eigen = s.volk === Z.volk;
  const k = [el('div.ap-kopf', bildRund('stadt', v?.art === 'stadtstaat' ? 'stadtstaat' : 'stadt', v?.farbe), el('div', { style: { flex: 1, minWidth: 0 } }, el('h2', { text: s.name }), el('div.klein', { text: (v?.name || '') + ' · ' + s.bev + ' Einwohner' }),
    s.hp != null ? el('div.ap-hp', { tip: `Stadt-Lebenspunkte ${s.hp}/${s.maxhp}` + (s.staerke ? ` · Stärke ${s.staerke}` : '') }, balken(s.hp / s.maxhp, s.hp / s.maxhp > 0.5 ? '' : 'rot'), el('b', { text: Math.round(s.hp) + ' / ' + s.maxhp })) : null))];
  if (eigen) {
    const r = s.raten || {};
    k.push(el('div.ap-werte', { style: { gridTemplateColumns: 'repeat(3, 1fr)' } },
      wert('nahrung', vorzeichen(r.ueberschuss || 0, 1), 'Nahrungsüberschuss pro Stunde: lässt die Stadt wachsen.'),
      wert('produktion', zahl(r.p || 0, 1), 'Produktion: beschleunigt alle Bauaufträge dieser Stadt (je Punkt +4 %).'),
      wert('gold', '+' + zahl(r.g || 0, 1), 'Gold dieser Stadt pro Stunde.'),
      wert('wissenschaft', zahl(r.w || 0, 1), 'Wissenschaft dieser Stadt.'),
      wert('kultur', zahl(r.k || 0, 1), 'Kultur pro Stunde: lässt die Grenzen wachsen.'),
      wert(r.zufriedenheit >= 0 ? 'zufriedenheit' : 'unzufrieden', String(r.zufriedenheit), 'Zufriedenheit dieser Stadt.'),
    ));
    if (s.wachstum_um) k.push(el('div.klein', { class: (s.raten?.ueberschuss || 0) < 0 ? 'rot-t' : '', text: ((s.raten?.ueberschuss || 0) < 0 ? 'Hunger! Schrumpft in ' : 'Wächst in ') + dauerText(s.wachstum_um - serverJetzt()) }));
    for (const b of s.bau || []) k.push(el('div', el('div.klein', { text: 'Baut: ' + bauName(b) + ' · noch ' + dauerText(b.fertig_um - serverJetzt()) }), balken((serverJetzt() - b.start) / (b.fertig_um - b.start), 'gold')));
    if (!(s.bau || []).length) k.push(el('div.gold-t', { text: 'Kein Bauauftrag! Öffne die Stadt und wähle etwas.' }));
    if (s.zerstoert_bis > serverJetzt()) k.push(el('div.rot-t', { text: 'Zerstört: noch ' + dauerText(s.zerstoert_bis - serverJetzt()) + ' unproduktiv.' }));
  } else if (s.horchposten) {
    k.push(...horchpostenZeilen(s, zeile, bauName));
  } else if (v?.art === 'stadtstaat') {
    k.push(el('div.klein', { text: `Stadtstaat. Dein Einfluss: ${Math.round(v.einfluss || 0)} (ab 30 befreundet, ab 60 verbündet).` }));
  }
  // Eigener Spion in dieser Stadt: direkt auswählbar
  const sp = Object.values(Z.ansicht.einheiten).find((e) => e.volk === Z.volk && e.spion?.stadt === s.id && (e.spion.phase === 'vor_ort' || e.spion.phase === 'mission'));
  if (sp) k.push(el('button.knopf.klein', { style: { marginTop: '6px' }, onclick: () => waehle({ art: 'einheit', id: sp.id }) }, symbol('ui', eigen ? 'schild' : 'sicht'), el('span', { text: (eigen ? 'Gegenspion' : 'Dein Spion') + ' (' + (sp.spion.phase === 'mission' ? 'Mission läuft' : 'bereit') + ')' })));
  auswahlEl.replaceChildren(...k);
}
export function bauName(b) { const d = b.art === 'gebaeude' ? GEB[b.id] : b.art === 'einheit' ? EINHEIT[b.id] : fenster_.wunderDaten(b.id); return d?.name || b.id; }

function stadtAktionen(s) {
  if (s.volk !== Z.volk) {
    const v = volk(s.volk);
    const k = [];
    if (v?.art === 'stadtstaat') k.push(aktKnopf('tribut', 'Geschenk machen', () => fenster_.diplomatie(v.id)));
    else if (v && v.art !== 'barbar') k.push(aktKnopf('diplomatie', 'Diplomatie', () => fenster_.diplomatie(v.id)));
    aktionenEl.replaceChildren(...k);
    return;
  }
  aktionenEl.replaceChildren(
    aktKnopf('stadt', 'Stadt öffnen', () => fenster_.stadt(s.id), { gold: true, tip: 'Bauaufträge, Gebäude und Felder dieser Stadt (Doppelklick auf die Stadt).' }),
    aktKnopf('bau', 'Bauen', () => fenster_.stadt(s.id, 'bauen')),
    aktKnopf('angriff', 'Stadt schießt', () => zielmodus('stadt_angriff', s), { tip: 'Die Stadt beschießt eine feindliche Einheit in Reichweite.' }),
  );
}

function feldPanel(i) {
  const k = karte();
  const g = GELAENDE[k.gelaende[i]];
  if (!erkundet(i)) { auswahlEl.replaceChildren(el('h2', { text: 'Unerforscht' }), el('p.klein', { text: 'Schicke einen Späher hierher, um das Land zu erkunden.' })); return; }
  const f = feldInfo(i);
  const rn = k.rohstoff[i];
  const r = rn ? fenster_.rohstoffDaten(rn) : null;
  const sichtbarR = r && (!r.sichtbar_durch || du().forschung.erforscht[r.sichtbar_durch]);
  const bes = besitzerVon(i);
  const kinder = [
    el('div.ap-kopf', symbol('deko', g.id, { px: 62 }), el('div', el('h2', { text: g.name }), el('div.klein', { text: bes ? 'Gebiet von ' + (volk(bes)?.name || '?') : 'Niemandsland' }))),
    el('div.ap-werte', wert('nahrung', g.ertrag.n, 'Nahrung dieses Feldes'), wert('produktion', g.ertrag.p, 'Produktion dieses Feldes'), wert('gold', g.ertrag.g + (k.fluss[i] && !g.wasser ? 1 : 0), 'Gold dieses Feldes')),
    el('div.klein', { text: g.beschreibung }),
    el('div.klein', { text: `Bewegung ×${g.bewegung}` + (g.verteidigung ? ` · Verteidigung ${g.verteidigung > 0 ? '+' : ''}${g.verteidigung}` : '') + (k.fluss[i] ? ' · Fluss' : '') }),
  ];
  if (sichtbarR) kinder.push(el('div', { style: { display: 'flex', gap: '6px', alignItems: 'center', marginTop: '4px' } }, symbol('rohstoff', r.id, { px: 42 }), el('div', el('b', { text: r.name }), el('div.klein', { text: r.zweck }))));
  if (f?.v) kinder.push(zeile('arbeiten', VERBESSERUNG[f.v]?.name + (f.pl > serverJetzt() ? ' (geplündert)' : '')));
  if (f?.w) kinder.push(zeile('bewegen', VERBESSERUNG[f.w]?.name));
  auswahlEl.replaceChildren(...kinder);
}

// ---------- Zielmodus (Handel, Luftangriff, Verlegen, Atomschlag, Stadtangriff) ----------
/** Feld für einen Distrikt wählen: gültige Felder leuchten grün und zeigen den Nachbarschaftsbonus (+x). */
export async function distriktPlatzWaehlen(s, id, extra = {}) {
  let felder;
  try { felder = (await frage({ art: 'distriktplaetze', stadt: s.id, id })).felder; } catch (e) { fehler(e.message); return; }
  if (!felder.length) { fehler('Im Gebiet der Stadt ist kein freies Feld für diesen Distrikt.'); return; }
  alleFensterZu();
  Z.zielmodus = { art: 'distriktplatz', id, stadt: s.id, felder: felder.map((f) => f.feld), extra };
  overlay.gueltig = felder.map((f) => f.feld);
  overlay.beschriftung = new Map(felder.map((f) => [f.feld, '+' + (Math.round(f.bonus * 10) / 10)]));
  zentriereAuf(s.feld, true);
  toast('Wähle das Feld für den Distrikt. Die Zahl zeigt den Nachbarschaftsbonus. Esc bricht ab.', 'info', { symbol: 'bau' });
  neuZeichnen();
}

/** Feld für ein Weltwunder wählen: gültige Felder leuchten grün, ein Klick darauf erteilt den Bauauftrag. */
export async function wunderPlatzWaehlen(s, id, extra = {}) {
  let felder;
  try { felder = (await frage({ art: 'wunderplaetze', stadt: s.id, id })).felder; } catch (e) { fehler(e.message); return; }
  if (!felder.length) { fehler('Im Gebiet der Stadt gibt es kein passendes Feld für dieses Wunder.'); return; }
  alleFensterZu();
  Z.zielmodus = { art: 'wunderplatz', id, stadt: s.id, felder, extra };
  overlay.gueltig = felder;
  zentriereAuf(s.feld, true);
  toast('Wähle das Feld für das Weltwunder (grün markiert). Esc bricht ab.', 'info', { symbol: 'wunder' });
  neuZeichnen();
}

function zielmodus(art, obj) {
  Z.zielmodus = { art, id: obj.id };
  const texte = { glaubenskampf: 'Wähle die religiöse Einheit, gegen die dein Apostel antritt.', handel: 'Wähle die Zielstadt der Handelsroute (Linksklick auf eine Stadt).', luftangriff: 'Wähle das Ziel des Luftangriffs.', verlegen: 'Wähle die Stadt (oder den Träger), in die das Flugzeug verlegt wird.', atomschlag: 'Wähle das Ziel. Achtung: Wirkung im Umkreis von 2 Feldern!', stadt_angriff: 'Wähle die feindliche Einheit, die beschossen werden soll.', luftlandung: 'Klicke auf das Feld unter dem Flugzeug, um abzuspringen.' };
  toast(texte[art] + ' Esc bricht ab.', 'info', { symbol: 'reichweite' });
  if (art === 'luftangriff' || art === 'atomschlag') { const e = einheit(obj.id); overlay.reichweite = umkreis(aktuellesFeld(e), EINHEIT[e.typ].reichweite || 6); }
  if (art === 'stadt_angriff') overlay.reichweite = umkreis(obj.feld, obj.reichweite || 2);
  if (art === 'luftlandung') { const tr = obj.in && Z.ansicht.einheiten[obj.in]; overlay.reichweite = [tr ? aktuellesFeld(tr) : aktuellesFeld(obj)]; }
  neuZeichnen();
}
export async function zielGewaehlt(feld) {
  const zm = Z.zielmodus; Z.zielmodus = null; overlay.reichweite = null; overlay.gueltig = null; overlay.beschriftung = null; neuZeichnen();
  if (!zm) return false;
  if (zm.art === 'distriktplatz') {
    if (!zm.felder.includes(feld)) { fehler('Hier kann der Distrikt nicht stehen. Gültige Felder sind grün markiert.'); return true; }
    const r = await ausfuehren({ art: 'bauen', stadt: zm.stadt, typ: 'distrikt', id: zm.id, feld, ...zm.extra });
    if (r) { toast('Der Distrikt wird gebaut.', 'erfolg'); ton('bau'); }
    return true;
  }
  if (zm.art === 'wunderplatz') {
    if (!zm.felder.includes(feld)) { fehler('Auf diesem Feld kann das Wunder nicht stehen. Gültige Felder sind grün markiert.'); return true; }
    const r = await ausfuehren({ art: 'bauen', stadt: zm.stadt, typ: 'wunder', id: zm.id, feld, ...zm.extra });
    if (r) { toast('Der Bauplatz für das Weltwunder ist gewählt.', 'erfolg'); ton('bau'); }
    return true;
  }
  if (zm.art === 'handel') { const s = stadtAuf(feld); if (!s) { fehler('Dort ist keine Stadt.'); return true; } const r = await ausfuehren({ art: 'handelsroute', einheit: zm.id, stadt: s.id }); if (r) toast(`Die Karawane macht sich auf den Weg nach ${s.name}. Ankunft ${uhrzeit(r.ankunft)}.`, 'erfolg'); return true; }
  if (zm.art === 'glaubenskampf') { const ziel = einheitenAuf(feld).find((x) => x.religion && x.volk !== undefined); if (!ziel) { fehler('Dort steht keine religiöse Einheit.'); return true; } const r = await ausfuehren({ art: 'glaubenskampf', einheit: zm.id, ziel: ziel.id }); if (r) toast(r.sieg ? 'Glaubenskampf gewonnen!' : 'Glaubenskampf verloren.', r.sieg ? 'erfolg' : 'warnung'); return true; }
  if (zm.art === 'luftangriff') { await ausfuehren({ art: 'luftangriff', einheit: zm.id, ziel: feld }); return true; }
  if (zm.art === 'luftlandung') { await ausfuehren({ art: 'luftlandung', einheit: zm.id, ziel: feld }, 'Die Fallschirmjäger sind gelandet.'); return true; }
  if (zm.art === 'atomschlag') { if (await frageJaNein('Atomschlag', 'Wirklich eine Atomwaffe einsetzen? Alles im Umkreis von 2 Feldern wird schwer beschädigt.', 'Einsetzen')) await ausfuehren({ art: 'atomschlag', einheit: zm.id, ziel: feld }); return true; }
  if (zm.art === 'verlegen') { const s = stadtAuf(feld); const tr = einheitenAuf(feld).find((x) => x.volk === Z.volk && EINHEIT[x.typ]?.faehigkeiten?.includes('traeger')); await ausfuehren({ art: 'verlegen', einheit: zm.id, stadt: s?.id, traeger: tr?.id }, 'Das Flugzeug wird verlegt.'); return true; }
  if (zm.art === 'stadt_angriff') { await ausfuehren({ art: 'stadt_angriff', stadt: zm.id, ziel: feld }); return true; }
  return false;
}

// ---------- Rechtsklick / langes Drücken: Befehl ----------
export async function befehlAufFeld(feld) {
  const a = Z.auswahl;
  if (!a) return;
  if (a.art === 'stadt') { const s = stadt(a.id); if (s?.volk === Z.volk && einheitenAuf(feld).some((e) => e.volk !== Z.volk)) { Z.zielmodus = { art: 'stadt_angriff', id: s.id }; return zielGewaehlt(feld); } return; }
  if (a.art !== 'einheit') return;
  const e = einheit(a.id);
  if (!e || e.volk !== Z.volk) return;
  const d = EINHEIT[e.typ];
  if (e.in && d.faehigkeiten?.includes('luftlandung') && LUFT.has(EINHEIT[Z.ansicht.einheiten[e.in]?.typ]?.klasse)) { Z.zielmodus = { art: 'luftlandung', id: e.id }; return zielGewaehlt(feld); }
  if (d.klasse === 'rakete' || d.klasse === 'atom') { const fremd = einheitenAuf(feld).some((x) => x.volk !== Z.volk) || (stadtAuf(feld) && stadtAuf(feld).volk !== Z.volk); if (fremd) { Z.zielmodus = { art: d.klasse === 'atom' ? 'atomschlag' : 'luftangriff', id: e.id }; return zielGewaehlt(feld); } }
  const fremdeEinheit = einheitenAuf(feld).find((x) => x.volk !== Z.volk && !Z.ansicht.diplomatie[x.volk]?.buendnis);
  const fremdeStadt = stadtAuf(feld) && stadtAuf(feld).volk !== Z.volk ? stadtAuf(feld) : null;
  const lager = Object.values(Z.ansicht.lager || {}).find((l) => l.feld === feld);
  if ((fremdeEinheit || fremdeStadt || lager) && !ZIVIL.has(d.klasse)) return angriffMitVorschau(e, feld);
  if (fremdeStadt && d.faehigkeiten?.includes('handel')) { Z.zielmodus = { art: 'handel', id: e.id }; return zielGewaehlt(feld); }
  // Bewegen: Vorschau mit Ankunftszeit
  let w;
  try { w = await frage({ art: 'weg', einheit: e.id, ziel: feld }); } catch (err) { return fehler(err.message); }
  if (!w.pfad) { overlay.pfad = { felder: [feld], ok: false }; neuZeichnen(); fehler('Dorthin gibt es keinen Weg (fremdes Gebiet braucht offene Grenzen, Wasser eine Forschung).'); return; }
  overlay.pfad = { felder: w.pfad, ok: true }; neuZeichnen();
  const r = await ausfuehren({ art: 'bewegen', einheit: e.id, ziel: feld });
  overlay.pfad = null; neuZeichnen();
  if (r) { toast(`${d.name}: Ankunft ${uhrzeit(r.ankunft)} (in ${dauerText(r.ankunft - serverJetzt())}).`, 'info', { symbol: 'zeit', dauer: 4000 }); fenster_.tutorialEreignis('bewegt'); }
}

async function angriffMitVorschau(e, feld) {
  let v;
  try { v = await frage({ art: 'kampfvorschau', einheit: e.id, ziel: feld }); } catch (err) { return fehler(err.message); }
  if (v.zivil || v.lager) {
    if (!v.ok && v.grund) return fehler(v.grund);
    if (await frageJaNein(T.kampfvorschau, v.text, T.angriffBestaetigen)) { await ausfuehren({ art: 'angreifen', einheit: e.id, ziel: feld }); fenster_.tutorialEreignis('kampf'); }
    return;
  }
  zeigeKampfvorschau(v, e, feld, async () => { ton('kampf'); const r = await ausfuehren({ art: 'angreifen', einheit: e.id, ziel: feld }); if (r) { fenster_.tutorialEreignis('kampf'); if (r.marsch) toast('Die Einheit marschiert zum Ziel und greift dort an. Ankunft ' + uhrzeit(r.ankunft) + '.', 'info'); } });
}

// ---------- Nächste Aktion ----------
let naechsteIndex = 0;
function wartende() {
  const kand = [];
  for (const s of eigeneStaedte()) if (!(s.bau || []).length && !(s.schlange || []).length) kand.push({ art: 'stadt', id: s.id, feld: s.feld });
  for (const e of eigeneEinheiten()) {
    if (e.pfad?.length || e.arbeit || e.route || e.in || e.einsatz) continue;
    if (['schlafen', 'befestigt', 'erkunden', 'auto_arbeit'].includes(e.modus) && !e.befoerderbar) continue;
    kand.push({ art: 'einheit', id: e.id, feld: e.feld });
  }
  return kand;
}
/** Runder Knopf unten rechts: zeigt, was als Nächstes auf dich wartet */
function naechsteZeichnen() {
  if (!naechsteEl) return; const l = wartende(), [sym, text] = !du()?.forschung?.aktiv ? ['forschung', 'Forschung wählen'] : l.some((x) => x.art === 'stadt') ? ['bau', 'Stadt braucht Auftrag'] : l.length ? ['einheit', l.length === 1 ? 'Einheit wartet' : l.length + ' Einheiten warten'] : ['haken', 'Alles läuft'];
  const k = sym + text; if (naechsteEl.dataset.k === k) return; naechsteEl.dataset.k = k; naechsteEl.classList.toggle('wichtig', sym !== 'haken'); naechsteEl.replaceChildren(symbol('ui', sym, { px: 44 }), el('span', { text }));
}
export function naechsteAktion() {
  if (!du()?.forschung?.aktiv) { fenster_.forschung(); return; }
  const kand = wartende();
  if (!kand.length) { toast('Alles hat zu tun. Schau später wieder vorbei – oder sieh dir die Hilfe an (H).', 'info', { symbol: 'haken' }); return; }
  naechsteIndex = (naechsteIndex + 1) % kand.length;
  const k = kand[naechsteIndex];
  waehle({ art: k.art, id: k.id });
  zentriereAuf(k.feld, true);
}
export function springe(feld) { zentriereAuf(feld, true); overlay.markierung = { feld, bis: performance.now() + 2500 }; neuZeichnen(); }

// ---------- Meldungen ----------
export function meldungsListe() {
  const d = du();
  fenster('Meldungen', (i) => {
    const l = (d.meldungen || []).slice().reverse();
    if (!l.length) i.append(el('p', { text: 'Noch keine Meldungen.' }));
    for (const m of l) i.append(el('div.eintrag', { onclick: m.feld != null ? () => { i.closest('.fenster'); springe(m.feld); } : null }, el('div.klein', { text: uhrzeit(m.t), style: { minWidth: '90px' } }), el('div', { class: m.art === 'warnung' || m.art === 'krieg' ? 'rot-t' : '', text: m.text })));
    befehl({ art: 'meldungen_gelesen', bis: Math.max(0, ...l.map((m) => m.id)) });
  }, { breite: 'mittel' });
}

// ---------- Ebenen (Erde / Weltraum) ----------
let ebenenKnopf = null, linsenKnopf = null;
/** Hat das eigene Volk Zugang zum All (Raumhafen erforscht oder schon etwas dort)? Erst dann erscheint der Umschalter. */
function weltraumBekannt() {
  const a = Z.ansicht; if (!a) return false;
  if (a.du?.forschung?.erforscht?.orbitalbau) return true;
  return Object.values(a.einheiten).some((e) => e.volk === Z.volk && ebeneVon(e.feld) === 1) || Object.values(a.staedte).some((s) => s.volk === Z.volk && ebeneVon(s.feld) === 1);
}
function ebenenKnopfZeichnen() {
  if (!ebenenKnopf) return;
  const sichtbar = weltraumBekannt() || aktiveEbene() === 1;
  ebenenKnopf.classList.toggle('versteckt', !sichtbar);
  ebenenKnopf.replaceChildren(symbol('ui', aktiveEbene() === 1 ? 'karte' : 'stern_voll', { px: 20 }), el('span', { text: aktiveEbene() === 1 ? T.ebene.erde : T.ebene.weltraum }));
}
export function ebeneUmschalten() {
  if (aktiveEbene() === 0 && !weltraumBekannt()) return;
  setzeEbene(1 - aktiveEbene());
  ton('klick');
}

// ---------- Minikarte ----------
let miniBasis = null;
const MK = { grasland: '#6f9a48', ebene: '#b0a05c', wald: '#3f6f38', dschungel: '#2f6a3a', savanne: '#bfa05a', huegel: '#8f9150', gebirge: '#8a8078', wueste: '#dcc083', tundra: '#8f9486', schnee: '#e6edf2', sumpf: '#5b7a56', kueste: '#4d9fb4', meer: '#2f7698', tiefsee: '#1f5274', see: '#4d9fb4', oase: '#5fae7a', vulkan: '#5c4840', korallenriff: '#5fb8b4', mangroven: '#4f7d58', salzebene: '#e2ddcc', kristallgebirge: '#8a8ab8', irrlichtmoor: '#5a7668', pilzwald: '#7a6a88', orbit: '#070b16', erdorbit: '#1d4a78', mondboden: '#9a9a9e', mondkrater: '#7e7e84', marsboden: '#b8663f', marsgebirge: '#8f4a30', eisboden: '#c4dcea', asteroiden: '#5c5650' };
const hexRGB = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
/** Weltkarte im Kleinen: je Feld 3 x 3 Bildpunkte, jede zweite Reihe versetzt, Unbekanntes wie altes Papier */
function minikarteZeichnen() {
  if (!Z.ansicht) return; ebenenKnopfZeichnen(); const k = karte(), E = EB(), W = E.breite * 3 + 2, H = E.hoehe * 3;
  const img = new ImageData(W, H), d = img.data, raum = E.nr === 1, farben = GELAENDE.map((g) => hexRGB(MK[g.id] || g.farben[0])), besitz = new Map();
  for (const [i, f] of Object.entries(Z.ansicht.felder)) if (f.s) { const s = Z.ansicht.staedte[f.s]; if (s) besitz.set(+i, hexRGB(volkFarbe(s.volk))); }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4, r = ((x * 7919 + y * 104729) % 17) - 8; if (raum) { d[o] = 8; d[o + 1] = 12; d[o + 2] = 24; } else { d[o] = 176 + r; d[o + 1] = 156 + r; d[o + 2] = 118 + r; } d[o + 3] = 255; }
  for (let j = 0; j < E.anzahl; j++) { const i = E.start + j; if (!erkundet(i)) continue; const ze = (j / E.breite) | 0, sp = j % E.breite; let c = farben[k.gelaende[i]]; const b = besitz.get(i); if (b) c = [c[0] * .42 + b[0] * .58, c[1] * .42 + b[1] * .58, c[2] * .42 + b[2] * .58]; const x0 = sp * 3 + (ze & 1 ? 1 : 0), y0 = ze * 3; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { const o = ((y0 + y) * W + x0 + x) * 4, h = 1 + (((sp * 31 + ze * 17) % 7) - 3) * .012; d[o] = c[0] * h; d[o + 1] = c[1] * h; d[o + 2] = c[2] * h; } }
  miniBasis ||= document.createElement('canvas'); miniBasis.width = W; miniBasis.height = H; miniBasis.getContext('2d').putImageData(img, 0, 0);
  // Ausschnitt: der erkundete Teil der Welt mit Rand, mindestens ein Drittel der Karte
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let j = 0; j < E.anzahl; j++) if (erkundet(E.start + j)) { const y = (j / E.breite) | 0, x = j % E.breite; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) { x0 = y0 = 0; x1 = E.breite; y1 = E.hoehe; } const v = E.breite / E.hoehe, b = Math.min(E.breite, Math.max(E.breite * .34, x1 - x0 + 14, (y1 - y0 + 12) * v)), h = b / v; mini.z = { x: Math.max(0, Math.min(E.breite - b, (x0 + x1) / 2 - b / 2)), y: Math.max(0, Math.min(E.hoehe - h, (y0 + y1) / 2 - h / 2)), b }; if (!mini.a || mini.e !== E.nr) { mini.a = { ...mini.z }; mini.e = E.nr; }
  minikarteRahmen();
}
const mini = { a: null, z: null, e: -1 };
function minikarteRahmen() {
  if (!miniBasis || !mini.a) return; const E = EB(), M = masse(E.nr), B = 504, H = Math.round(B * E.hoehe / E.breite); if (miniCv.width !== B || miniCv.height !== H) { miniCv.width = B; miniCv.height = H; } for (const k of ['x', 'y', 'b']) mini.a[k] += (mini.z[k] - mini.a[k]) * .22;
  const ctx = miniCv.getContext('2d'), A = mini.a, m = B / A.b, g = Math.max(1, Math.min(2.2, m / 4.2)); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(miniBasis, A.x * 3, A.y * 3, A.b * 3, A.b * E.hoehe / E.breite * 3, 0, 0, B, H); const ort = (f) => [(xVon(f) + (yVon(f) & 1 ? .33 : 0) + .5 - A.x) * m, (yVon(f) - Math.floor(yVon(f) / E.hoehe) * E.hoehe + .5 - A.y) * m];
  for (const s of Object.values(Z.ansicht.staedte)) { if (!erkundet(s.feld) || ebeneVon(s.feld) !== E.nr) continue; const [x, y] = ort(s.feld), r = (s.hauptstadt ? 5.5 : 4.2) * g; ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillStyle = '#0a1220'; ctx.fillRect(-r - 1.5, -r - 1.5, r * 2 + 3, r * 2 + 3); ctx.fillStyle = s.volk === Z.volk ? '#fff6dc' : volkFarbe(s.volk); ctx.fillRect(-r + .5, -r + .5, r * 2 - 1, r * 2 - 1); ctx.restore(); }
  for (const e of Object.values(Z.ansicht.einheiten)) { if (e.in) continue; const f = aktuellesFeld(e); if (ebeneVon(f) !== E.nr || !erkundet(f) || Z.ansicht.felder[f]?.s && Object.values(Z.ansicht.staedte).some((s) => s.feld === f)) continue; const [x, y] = ort(f); ctx.fillStyle = '#0a1220'; ctx.beginPath(); ctx.arc(x, y, 4 * g, 0, 7); ctx.fill(); ctx.fillStyle = e.volk === Z.volk ? '#ffe27a' : volkFarbe(e.volk); ctx.beginPath(); ctx.arc(x, y, 2.6 * g, 0, 7); ctx.fill(); }
  const P = sichtbarerBoden(0).ecken, sx = E.breite / M.b, sy = E.hoehe / M.h; ctx.beginPath(); P.forEach((p, n) => ctx[n ? 'lineTo' : 'moveTo']((p.x * sx - A.x) * m, (p.z * sy - A.y) * m)); ctx.closePath(); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(6,12,22,.7)'; ctx.stroke(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffe9ae'; ctx.stroke();
}
function minikarteEingabe() {
  let ziehen = false;
  const gehe = (ev) => {
    const r = miniCv.getBoundingClientRect();
    const E = EB();
    const A = mini.a, fx = A.x + (ev.clientX - r.left) / r.width * A.b, fy = A.y + (ev.clientY - r.top) / r.height * A.b * E.hoehe / E.breite;
    const i = idxE(E.nr, Math.max(0, Math.min(E.breite - 1, Math.floor(fx))), Math.max(0, Math.min(E.hoehe - 1, Math.floor(fy))));
    zentriereAuf(i);
  };
  miniCv.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); ziehen = true; miniCv.setPointerCapture(ev.pointerId); gehe(ev); });
  miniCv.addEventListener('pointermove', (ev) => { if (ziehen) gehe(ev); });
  miniCv.addEventListener('pointerup', () => { ziehen = false; });
}
