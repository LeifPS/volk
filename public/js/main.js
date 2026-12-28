// Start des Clients: Anmeldung/Registrierung, Volk gründen, Spielansicht aufbauen. Mit ?demo=1 läuft alles ohne Server.
import { Z, an, du, eigeneStaedte, eigeneEinheiten, volk } from './kern/zustand.js';
import * as netz from './kern/netz.js';
import { el, toast, fehler, fenster, dauerText, uhrzeit } from './ui/basis.js';
import { T } from './texte.js';
import { karte, setzeKarte } from '../shared/karte.js';
import { zeigeHauptmenue, hauptmenueWeg, uiGroesseAnwenden } from './ui/hauptmenue.js';
import { FARB_VORSCHLAEGE, farbAbstand, volksnameFehler } from '../shared/namen.js';
import { bilderLaden } from './grafik/bilder.js';
import { grafikAnwenden } from './ui/einstellungen.js';
import * as render from './karte/render.js';
import * as eingabe from './eingabe.js';
import * as hud from './ui/hud.js';
import { starteZeitalterAnimation } from './ui/zeitalter.js';
import { starteWunderAnzeige } from './ui/wunder_fertig.js';
import * as F from './ui/fenster.js';
import { feldtipStarten } from './ui/feldtip.js';
import { umgebungStarten } from './umgebung.js';
import { feldzeichenOptionen } from './karte/feldzeichen.js';
import { feldErtrag } from './ui/stadt.js';
import { tonStarten, ton, musikZeitalter, einstellungenSetzen } from './audio.js';

const params = new URLSearchParams(location.search);
let spielAufgebaut = false;

const laden = (text, anteil) => window.volkLaden?.status(text, anteil);

/** Grafik und Bilder laden (Texturen, Modelle, Symbole) und die Karte vorbereiten */
async function karteStarten(von, bis) {
  bilderLaden();
  await render.init(document.getElementById('karte'), (text, p) => laden(text, von + (bis - von) * (p || 0)));
  grafikAnwenden();
  await bilderLaden();
}

/** Beispielreich eines Zeitalters (ohne Server) */
async function demoStarten(zeitalter) {
  window.volkLaden?.zeigen?.('Die Welt wird geformt …'); laden(null, 0.12); await new Promise((r) => setTimeout(r, 30));
  karte(); await karteStarten(0.15, 0.6); hauptmenueWeg();
  const demo = await import('./demo.js'); await demo.starteDemo(new URLSearchParams({ demo: 1, zeitalter }));
}

async function start() {
  uiGroesseAnwenden();
  if (window.VOLK_LOKAL) { bilderLaden(); return zeigeHauptmenue({ vorbereiten: async () => { await karteStarten(0.15, 0.6); hauptmenueWeg(); }, aufbauen: (neu) => spielAufbauen(neu), demoStarten: (k) => demoStarten(k).catch((e) => { console.error(e); laden('Fehler: ' + e.message); }) }); }
  if (params.get('demo')) {
    laden('Die Welt wird geformt …', 0.12);
    await new Promise((r) => setTimeout(r, 30)); // Ladebildschirm einmal zeichnen lassen
    karte();
    await karteStarten(0.15, 0.6);
    const demo = await import('./demo.js'); await demo.starteDemo(params); return;
  }
  const weltId = params.get('welt');
  const token = netz.gespeichertesToken();
  if (!weltId) return hauptmenue();
  if (!token) return hauptmenue({ fehlertext: T.menue_haupt.erstAnmelden });
  try { await weltStarten(weltId, token); }
  catch (e) { history.replaceState(null, '', location.pathname); hauptmenue({ fehlertext: e.message, welten: true }); }
}

/** Hauptmenü zeigen (Anmeldung über die bekannte Maske, danach zurück ins Menü). */
function hauptmenue(o = {}) {
  zeigeHauptmenue({ ...o, anmelden: (modus, fertig) => { hauptmenueWeg(); anmeldeMaske(modus, '', fertig); } });
}

/** Eine Welt betreten: Karte der Welt erzeugen, verbinden, Volk gründen oder Spielstand laden. */
async function weltStarten(weltId, token) {
  window.volkLaden?.zeigen?.('Die Welt wird geformt …');
  laden('Die Welt wird geformt …', 0.12);
  const liste = await netz.welten();
  if (!liste.ok) throw new Error(liste.fehler || 'Die Welten sind gerade nicht erreichbar.');
  const w = liste.welten.find((x) => x.id === weltId);
  if (!w) throw new Error(T.menue_haupt.weltWeg);
  if (!w.karte) throw new Error(T.menue_haupt.weltPrivat);
  setzeKarte(w.karte);
  Z.welt = w;
  document.title = w.haupt ? T.spielname : `${w.name} · ${T.spielname}`;
  await new Promise((r) => setTimeout(r, 30));
  karte(); // Karte der Welt einmal erzeugen (deterministisch aus Seed und Größe)
  await karteStarten(0.15, 0.55);
  laden('Verbinde mit der Welt …', 0.6);
  try { await verbindenMit(token, weltId); }
  catch (e) { if (/Sitzung/.test(e.message)) netz.tokenSpeichern(null); throw e; }
}

function zeigeStart(...inhalt) {
  window.volkLaden?.verstecken();
  let s = document.getElementById('start');
  if (!s) { s = el('div#start'); document.body.append(s); }
  s.classList.remove('versteckt');
  s.replaceChildren(el('div.pix', el('h1', { text: T.spielname }), el('p.klein', { text: T.untertitel, style: { textAlign: 'center', marginTop: 0 } }), ...inhalt));
}
function startWeg() { document.getElementById('start')?.classList.add('versteckt'); }

function anmeldeMaske(modus = 'anmelden', fehlertext = '', fertig = null) {
  const name = el('input', { type: 'text', autocomplete: 'username', maxlength: 20 });
  const pw = el('input', { type: 'password', autocomplete: modus === 'anmelden' ? 'current-password' : 'new-password', maxlength: 200 });
  const meld = el('div.fehlertext', { text: fehlertext });
  const los = async (ev) => {
    ev?.preventDefault();
    tonStarten();
    meld.textContent = '…';
    const r = modus === 'anmelden' ? await netz.anmelden(name.value.trim(), pw.value) : await netz.registrieren(name.value.trim(), pw.value);
    if (!r.ok) { meld.textContent = r.fehler; return; }
    netz.tokenSpeichern(r.token);
    startWeg();
    if (fertig) return fertig();
    hauptmenue();
  };
  const form = el('form', { onsubmit: los },
    el('div.formzeile', el('label', { text: T.benutzername }), name),
    el('div.formzeile', el('label', { text: T.passwort }), pw, el('div.klein', { text: modus === 'registrieren' ? T.passwortHinweis : '' })),
    meld,
    el('button.knopf.gold', { type: 'submit', style: { width: '100%' } }, modus === 'anmelden' ? T.anmelden : T.registrieren),
  );
  zeigeStart(
    el('div.reiter', el('button.knopf' + (modus === 'anmelden' ? '.an' : ''), { text: T.anmelden, onclick: () => anmeldeMaske('anmelden', '', fertig) }), el('button.knopf' + (modus === 'registrieren' ? '.an' : ''), { text: T.registrieren, onclick: () => anmeldeMaske('registrieren', '', fertig) })),
    modus === 'registrieren' ? el('p.klein', { text: T.kontoHinweis }) : null,
    form,
    el('p', { style: { textAlign: 'center' } }, el('a', { href: '#', style: { color: 'var(--text2)' }, text: '‹ ' + T.menue_haupt.hauptmenue, onclick: (e) => { e.preventDefault(); startWeg(); hauptmenue(); } }), ' · ', el('a', { href: '?demo=1', style: { color: 'var(--text2)' }, text: T.demo })),
  );
  setTimeout(() => name.focus(), 50);
}

async function verbindenMit(token, weltId) {
  const hallo = await netz.verbinden(token, weltId);
  an('sitzung_ungueltig', () => { netz.tokenSpeichern(null); location.href = location.pathname; });
  an('welt_geloescht', () => { location.href = location.pathname; });
  an('verbindung', (ok) => { if (spielAufgebaut) toast(ok ? T.verbindungDa : T.verbindungWeg, ok ? 'erfolg' : 'warnung'); });
  if (!hallo.volk) volkMaske(hallo.farben || []);
  else warteAufAnsicht();
}

function volkMaske(belegt, fehlertext = '') {
  let gewaehlt = FARB_VORSCHLAEGE.find((f) => !belegt.some((b) => farbAbstand(f, b) < 100)) || '#e63946';
  const name = el('input', { type: 'text', maxlength: 24, placeholder: 'z. B. Die Bergleute' });
  const meld = el('div.fehlertext', { text: fehlertext });
  const eigene = el('input', { type: 'color', value: gewaehlt, onchange: () => { gewaehlt = eigene.value; zeichneFarben(); } });
  const farben = el('div.farbwahl');
  const zeichneFarben = () => farben.replaceChildren(...FARB_VORSCHLAEGE.map((f) => {
    const zuNah = belegt.some((b) => farbAbstand(f, b) < 100);
    return el('button' + (f === gewaehlt ? '.an' : '') + (zuNah ? '.belegt' : ''), { type: 'button', style: { background: f }, 'aria-label': f, onclick: () => { if (zuNah) { meld.textContent = 'Diese Farbe ist schon vergeben oder zu ähnlich.'; return; } gewaehlt = f; eigene.value = f; zeichneFarben(); } });
  }));
  zeichneFarben();
  const los = async (ev) => {
    ev.preventDefault();
    const nf = volksnameFehler(name.value);
    if (nf) { meld.textContent = nf; return; }
    meld.textContent = '…';
    const r = await netz.volkGruenden(name.value.trim(), gewaehlt);
    if (!r.ok) { meld.textContent = r.fehler; return; }
    Z.volk = r.volk;
    window.volkLaden?.zeigen('Dein Volk betritt die Welt …');
    warteAufAnsicht(true);
  };
  zeigeStart(el('h2', { text: T.volkGruenden }), el('form', { onsubmit: los },
    el('div.formzeile', el('label', { text: T.volksname }), name, el('div.klein', { text: T.volksnameHinweis })),
    el('div.formzeile', el('label', { text: T.farbe }), farben, el('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, el('span.klein', { text: T.eigeneFarbe }), eigene), el('div.klein', { text: T.farbeHinweis })),
    meld, el('button.knopf.gold', { type: 'submit', style: { width: '100%' } }, T.losGehts)));
  setTimeout(() => name.focus(), 50);
}

function warteAufAnsicht(neu = false) {
  laden('Lade Spielstand …', 0.65);
  if (Z.ansicht && Z.ansicht.du) return spielAufbauen(neu);
  const weg = an('aenderung', () => { if (Z.ansicht?.du) { weg(); spielAufbauen(neu); } });
  netz.vollAnfordern();
}

/** Ladebildschirm stehen lassen, bis die Karte fertig gezeichnet ist (höchstens 15 s). */
function ladenBisKarteFertig() {
  if (!window.volkLaden) return;
  laden('Zeichne die Welt …', 0.7);
  const t0 = performance.now();
  const pruefen = () => {
    const dt = performance.now() - t0;
    laden(null, Math.min(0.97, 0.7 + dt / 6000));
    if ((render.istBereit() && dt > 500) || dt > 45000) window.volkLaden.weg();
    else setTimeout(pruefen, 120);
  };
  setTimeout(pruefen, 120);
}

export function spielAufbauen(neu = false) {
  if (spielAufgebaut) return;
  spielAufgebaut = true;
  if (window.VOLK_LOKAL) render.morgenBeginnen();
  startWeg();
  ladenBisKarteFertig();
  Z.volk = Z.volk || du().id;
  hud.aufbauen();
  starteZeitalterAnimation();
  starteWunderAnzeige();
  eingabe.init(document.getElementById('karte'));
  umgebungStarten(); feldtipStarten(document.getElementById('karte')); feldzeichenOptionen.ertragVon = feldErtrag;
  einstellungenSetzen(du().einstellungen || {});
  musikZeitalter(du().zeitalter || 0);
  an('aenderung', () => { const z = du()?.zeitalter || 0; musikZeitalter(z); });
  // Kamera auf die Hauptstadt oder die erste Einheit
  const st = eigeneStaedte().find((s) => s.hauptstadt) || eigeneStaedte()[0];
  const e = eigeneEinheiten().find((x) => x.typ === 'siedler') || eigeneEinheiten()[0];
  if (st) render.zentriereAuf(st.feld); else if (e) { render.zentriereAuf(e.feld); hud.waehle({ art: 'einheit', id: e.id }); } else if (du().startfeld != null) render.zentriereAuf(du().startfeld);
  hud.aktualisieren();
  if (!Z.demo) {
    const d = du();
    if (!d.tutorial?.fertig) F.tutorialEreignis('start', { neu });
    else if (d.zuletzt_gesehen) waehrendWeg(d.zuletzt_gesehen);
  }
}

function waehrendWeg(seit) {
  const l = (du().meldungen || []).filter((m) => m.t > seit);
  if (!l.length) return;
  const wichtig = l.filter((m) => m.wichtig || ['kampf', 'krieg', 'forschung', 'wunder', 'diplomatie', 'handel', 'zeitalter'].includes(m.art));
  fenster(T.waehrendWeg, (i) => {
    i.append(el('p', { text: `Du warst ${dauerText(Date.now() - seit)} weg. Das ist inzwischen passiert:` }));
    for (const m of (wichtig.length ? wichtig : l).slice(-25).reverse()) i.append(el('div.eintrag', { onclick: m.feld != null ? () => hud.springe(m.feld) : null }, el('div.klein', { text: uhrzeit(m.t), style: { minWidth: '92px' } }), el('div', { text: m.text })));
    if (l.length > wichtig.length) i.append(el('p.klein', { text: `Dazu ${l.length - wichtig.length} kleinere Meldungen (Glocke oben).` }));
  }, { breite: 'mittel' });
}

start().catch((e) => { console.error(e); zeigeStart(el('p.fehlertext', { text: 'Fehler beim Start: ' + e.message })); });
