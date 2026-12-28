// Klang der Landschaft: hört, was gerade im Bild ist (Meer, Wald, Wüste, Stadt, Wetter), und reicht es an audio.js weiter
import { ton, umgebungSetzen } from './audio.js';
import { gehoer } from './karte/effekte.js';
import { Z, erkundet } from './kern/zustand.js';
import { karte } from '../shared/karte.js';
import { GELAENDE } from '../shared/daten/index.js';
import { aktiveEbene } from './karte/ebene.js';
import { wetterJetzt, nachtAnteil } from './karte/render.js';
import { kamera, bodenPunkt, feldBeiSchirm } from './karte/kamera.js';

const PROBEN = []; for (let a = 0; a < 5; a++) for (let b = 0; b < 4; b++) PROBEN.push([(a + .5) / 5, (b + .7) / 4.7]);
export function umgebungStarten() {
  gehoer.f = (art, stark, seite) => ton(art, stark, seite);
  setInterval(() => {
    if (document.hidden || !Z.ansicht) return; const w = kamera.weite, [mx, mz] = bodenPunkt(innerWidth / 2, innerHeight / 2); gehoer.x = mx; gehoer.z = mz; gehoer.weite = w;
    if (aktiveEbene() === 1) { umgebungSetzen({ wind: .2, nacht: 0 }); return; }
    const K = karte(); let meer = 0, wald = 0, kahl = 0, stadt = 0, n = 0;
    for (const [x, y] of PROBEN) { const f = feldBeiSchirm(x * innerWidth, y * innerHeight); if (f < 0 || !erkundet(f)) continue; n++; if (GELAENDE[K.gelaende[f]]?.wasser) meer++; else if (/wald|dschungel/.test(GELAENDE[K.gelaende[f]]?.id)) wald++; else kahl++; if (Z.ansicht.felder?.[f]?.s != null) stadt++; }
    n = Math.max(1, n); const nah = Math.max(0, Math.min(1, 1.25 - w / 46)), wetter = wetterJetzt();
    umgebungSetzen({ meer: meer / n * (.35 + .65 * nah), wald: Math.min(1, wald / n * nah * 1.6), wind: Math.min(1, .12 + (1 - nah) * .55 + kahl / n * .2), regen: wetter === 'regen' ? .5 + .5 * nah : 0, stadt: stadt / n * nah, nacht: nachtAnteil() });
  }, 500);
}
