// Weltwunder vollendet: kurzer Film auf der Karte (das Wunder wächst aus dem Gerüst) mit Namen und Wirkung, dazu ein Glocken-Chor.
// Ausgelöst durch die eigene Meldung { art: 'wunder', wunder: <id> }. Klick, Esc oder Enter schließen sofort.
import { el, symbol } from './basis.js';
import { WUNDER_NACH_ID } from '../../shared/daten/index.js';
import { Z, an, serverJetzt } from '../kern/zustand.js';
import { ton } from '../audio.js';
import { boniListe } from './stadt.js';
import { kamera, zentriereAuf } from '../karte/render.js';
import { wunderFeier } from '../karte/bauten.js';
import { alleFensterZu } from './basis.js';

const WARTESCHLANGE = [];
let laeuft = false;

export function starteWunderAnzeige() {
  an('meldungen', (liste) => {
    for (const m of liste) if (m.art === 'wunder' && m.wunder && serverJetzt() - m.t < 2 * 60 * 1000) zeigeWunder(m.wunder, m.text);
  });
}

export function zeigeWunder(id, text = '') {
  if (!WUNDER_NACH_ID[id]) return;
  WARTESCHLANGE.push({ id, text });
  if (!laeuft) naechste();
}

function naechste() {
  const x = WARTESCHLANGE.shift();
  if (!x) { laeuft = false; return; }
  laeuft = true;
  abspielen(x, naechste);
}

function abspielen({ id, text }, fertig) {
  const w = WUNDER_NACH_ID[id];
  const stadt = /in (.+)!$/.exec(text || '')?.[1];
  const wirkung = w.spezial ? [w.spezial] : boniListe(w.reich);
  // Kleiner Film: Die Kamera fährt zum Wunder, es wächst aus seinem Gerüst. Ohne bekanntes Feld gibt es nur das Bild.
  const feld = Object.entries(Z.ansicht?.felder || {}).find(([, f]) => f.wu === id)?.[0], film = feld != null, alt = { x: kamera.zx, z: kamera.zz, w: kamera.zweite }; let fahrt = 0;
  if (film) {
    alleFensterZu(); zentriereAuf(+feld, true, 10); wunderFeier(+feld); const t0 = performance.now(), mx = kamera.zx, mz = kamera.zz, f = kamera.film = { m: 0, neigung: .42, dreh: -.7, weite: 6.2, x: kamera.zx, y: .5, z: kamera.zz };
    const lauf = (t) => { const p = Math.min(1, Math.max(0, (t - t0) / 10000)); f.m = Math.min(1, (t - t0) / 2200); f.dreh = -.75 + 1.25 * p; f.neigung = .50 - .13 * p; f.weite = 6.4 + 1.6 * p; f.x = mx + Math.sin(f.dreh) * 1.05; f.z = mz + Math.cos(f.dreh) * 1.05; fahrt = requestAnimationFrame(lauf); }; fahrt = requestAnimationFrame(lauf); document.body.classList.add('film');
  }
  const wurzel = el('div#wunder-ani' + (film ? '.film' : ''),
    film ? null : el('div.wf-strahlen'),
    el('div.wf-karte',
      film ? null : el('div.wf-bild', symbol('wunder', id, { px: 440 })),
      el('div.wf-label', { text: 'Weltwunder vollendet' }),
      el('div.wf-name', { text: w.name }),
      stadt ? el('div.wf-stadt', { text: 'in ' + stadt }) : null,
      el('ul.wf-wirkung', wirkung.slice(0, 4).map((t) => el('li', { text: t }))),
      el('div.wf-hinweis.klein', { text: 'Klicken zum Schließen' })));
  document.body.append(wurzel);
  ton('wunder');
  let beendet = false;
  const schliessen = () => {
    if (beendet) return; beendet = true;
    clearTimeout(timer);
    removeEventListener('keydown', taste, true);
    wurzel.classList.add('raus'); cancelAnimationFrame(fahrt); if (film) { document.body.classList.remove('film'); const f = kamera.film, t1 = performance.now(), m0 = f.m; const aus = (t) => { f.m = m0 * Math.max(0, 1 - (t - t1) / 1300); if (f.m > 0 && kamera.film === f) requestAnimationFrame(aus); else if (kamera.film === f) kamera.film = null; }; requestAnimationFrame(aus); kamera.zx = alt.x; kamera.zz = alt.z; kamera.zweite = alt.w; }
    setTimeout(() => { wurzel.remove(); fertig(); }, 450);
  };
  const taste = (e) => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); schliessen(); } };
  addEventListener('keydown', taste, true);
  wurzel.addEventListener('click', schliessen);
  const timer = setTimeout(schliessen, film ? 10500 : 9000);
}
