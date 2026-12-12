// Weltwunder vollendet: große Einblendung mit dem Bild des Wunders, seinem Namen und seiner Wirkung, dazu ein Glocken-Chor.
// Ausgelöst durch die eigene Meldung { art: 'wunder', wunder: <id> }. Klick, Esc oder Enter schließen sofort.
import { el, symbol } from './basis.js';
import { WUNDER_NACH_ID } from '../../shared/daten/index.js';
import { an, serverJetzt } from '../kern/zustand.js';
import { ton } from '../audio.js';
import { boniListe } from './stadt.js';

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
  const wurzel = el('div#wunder-ani',
    el('div.wf-karte',
      el('div.wf-strahlen'),
      el('div.wf-bild', symbol('wunder', id, { px: 192 })),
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
    wurzel.classList.add('raus');
    setTimeout(() => { wurzel.remove(); fertig(); }, 450);
  };
  const taste = (e) => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); schliessen(); } };
  addEventListener('keydown', taste, true);
  wurzel.addEventListener('click', schliessen);
  const timer = setTimeout(schliessen, 9000);
}
