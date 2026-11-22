// Eurekas: Wer die Bedingung einer Forschung durch echtes Spielen erfüllt, erforscht sie 40 % schneller.
// Alles wird hier auf dem Server geprüft; der Client bekommt nur den Stand (erreicht + Fortschritt) zur Anzeige.
import { FORSCHUNGEN, VERBESSERUNG } from '../daten/index.js';
import { ROHSTOFFE } from '../daten/rohstoffe.js';
import { eurekaText } from '../daten/eureka.js';
import { karte } from '../karte.js';
import { EUREKA } from '../regeln.js';

/** Indizes aller Felder je Rohstoff-Nummer (die Karte ändert sich nie). */
let ROH_FELDER = null;
function rohFelder(nr) {
  if (!ROH_FELDER) {
    ROH_FELDER = new Map();
    const r = karte().rohstoff;
    for (let i = 0; i < r.length; i++) if (r[i]) { let l = ROH_FELDER.get(r[i]); if (!l) ROH_FELDER.set(r[i], l = []); l.push(i); }
  }
  return ROH_FELDER.get(nr) || [];
}

const BITS = new Uint8Array(256).map((_, i) => { let n = 0; for (let x = i; x; x >>= 1) n += x & 1; return n; });

export const eureka = {
  /** Zählt einen Spielzähler hoch (Kills, Eroberungen, ausgebildete Einheiten …). */
  statPlus(vid, schluessel, n = 1) {
    const v = this.z.voelker[vid]; if (!v) return;
    const st = (v.stat ||= {});
    st[schluessel] = (st[schluessel] || 0) + n;
    this.schmutzig.add('v' + vid);
  },
  statMax(vid, schluessel, wert) {
    const v = this.z.voelker[vid]; if (!v) return;
    const st = (v.stat ||= {});
    if (wert > (st[schluessel] || 0)) { st[schluessel] = wert; this.schmutzig.add('v' + vid); }
  },

  /** Aktueller Wert der Bedingung (für den Vergleich mit n). */
  eurekaWert(v, e, cache) {
    const vid = v.id, st = v.stat || {};
    const mal = (k, f) => (k in cache ? cache[k] : (cache[k] = f()));
    switch (e.art) {
      case 'geb': return mal('geb:' + e.id, () => {
        let n = 0;
        for (const s of this.staedteVon(vid)) for (const gid of Object.keys(s.gebaeude || {})) if (gid === e.id || this.ersetztKette(gid).includes(e.id)) { n++; break; }
        return n;
      });
      case 'ver': return mal('ver:' + e.id, () => {
        const ziel = VERBESSERUNG[e.id]; let n = 0;
        const passt = (x) => x === e.id || (ziel && ziel.kette && VERBESSERUNG[x]?.kette === ziel.kette && VERBESSERUNG[x].stufe >= ziel.stufe);
        for (const [i, f] of Object.entries(this.z.felder)) {
          if (!((f.v && passt(f.v)) || (f.w && passt(f.w)) || (f.br && e.id === 'bruecke'))) continue;
          if (this.besitzer(Number(i)) === vid) n++;
        }
        return n;
      });
      case 'einh': return Math.max(st['u_' + e.id] || 0, mal('einh:' + e.id, () => this.einheitenVon(vid).filter((u) => u.typ === e.id).length));
      case 'kl': return st['k_' + e.id] || 0;
      case 'roh': return mal('roh:' + e.id, () => {
        const nr = ROHSTOFFE.findIndex((r) => r.id === e.id) + 1; if (!nr) return 0;
        let n = 0; for (const i of rohFelder(nr)) if (this.besitzer(i) === vid) n++;
        return n;
      });
      case 'st': return this.staedteVon(vid).length;
      case 'bev': return this.staedteVon(vid).reduce((m, s) => Math.max(m, s.bev || 0), 0);
      case 'bevges': return this.staedteVon(vid).reduce((a, s) => a + (s.bev || 0), 0);
      case 'erk': return mal('erk', () => { const n = this.nebel(vid); let c = 0; for (let i = 0; i < n.length; i++) c += BITS[n[i]]; return c; });
      case 'gold': return Math.max(st.goldMax || 0, Math.floor(v.gold || 0));
      case 'forsch': return this.forschungsAnzahl(v);
      case 'kueste': return this.staedteVon(vid).some((s) => this.istKuestenstadt(s)) ? 1 : 0;
      case 'bek': return Object.keys(v.bekannt || {}).length;
      case 'route': return Math.max(st.routenMax || 0, this.aktiveRouten(vid).length);
      case 'wunder': return Object.values(this.z.wunder || {}).filter((w) => w.volk === vid && w.fertig).length;
      case 'stufe': return 1 + Math.max(st.befMax || 0, ...this.einheitenVon(vid).map((u) => (u.befoerderungen || []).length));
      case 'stat': return st[e.id] || 0;
      default: return 0;
    }
  },

  /** Prüft alle offenen Eurekas eines Spielers. Gedrosselt, außer `erzwingen`. */
  eurekaPruefen(vid, erzwingen = false) {
    const v = this.z.voelker[vid];
    if (!v || v.art !== 'spieler' || !v.forschung) return;
    this._eurekaT = this._eurekaT || {};
    if (!erzwingen && this._eurekaT[vid] != null && this.t - this._eurekaT[vid] < EUREKA.pruefAbstand) return;
    this._eurekaT[vid] = this.t;
    const st = (v.stat ||= {});
    st.goldMax = Math.max(st.goldMax || 0, Math.floor(v.gold || 0));
    st.routenMax = Math.max(st.routenMax || 0, this.aktiveRouten(vid).length);
    const fo = v.forschung;
    const cache = {}, stand = {}, neu = [];
    for (const f of FORSCHUNGEN) {
      if (!f.eureka) continue;
      if (fo.erforscht[f.id] && !f.wiederholbar) continue;
      if (fo.eureka?.[f.id]) continue;
      if (f.wiederholbar && fo.erforscht[f.id]) continue;
      const w = this.eurekaWert(v, f.eureka, cache);
      if (w >= f.eureka.n) neu.push(f); else stand[f.id] = Math.min(w, f.eureka.n);
    }
    if (neu.length) {
      this.aendern(vid);   // Forschungsfortschritt mit der alten Dauer abrechnen, bevor die Dauer kürzer wird
      fo.eureka = fo.eureka || {};
      for (const f of neu) {
        fo.eureka[f.id] = this.t;
        this.meldung(vid, `Heureka! ${f.name}: ${eurekaText(f.eureka)}. Diese Forschung dauert jetzt ${Math.round(EUREKA.ersparnis * 100)} % kürzer.`, { art: 'forschung', wichtig: true });
      }
      this.markiere('v' + vid);
    }
    const alt = JSON.stringify(this._eurekaStand?.[vid] || {}), nu = JSON.stringify(stand);
    (this._eurekaStand ||= {})[vid] = stand;
    if (alt !== nu || neu.length) { this.markiere('v' + vid); this.geaendert = true; }
  },

  /** Alle Spieler prüfen (gedrosselt); am Ende der Ereignisschleife und nach Befehlen. */
  eurekaAlle() { for (const v of this.alleVoelker()) if (v.art === 'spieler') this.eurekaPruefen(v.id); },

  eurekaErreicht(v, id) { return !!v.forschung?.eureka?.[id]; },
  eurekaAnzahl(v) { return Object.keys(v.forschung?.eureka || {}).length; },
};
