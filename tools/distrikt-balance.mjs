// Kalibrierung der Distrikte: baut eine voll ausgebaute Stadt (37 Felder, alle Gebäude), setzt alle Distrikte auf die besten freien Felder und
// zeigt den Zuwachs je Ertragssorte in Prozent. Aufruf: node tools/distrikt-balance.mjs <Zeitalter 2..6>. Ziel laut Auftrag: grob +15 bis +30 %.
import { neueWelt, spielerMitStadt } from '../tests/hilfen.mjs';
import { umkreis } from '../public/shared/hex.js';
import { DISTRIKTE, FORSCHUNG, GEB } from '../public/shared/daten/index.js';
const arg = +process.argv[2] || 3;
const erg = {};
for (let versuch = 0; versuch < 6; versuch++) {
  const s = neueWelt();
  let A; for (let k = 0; k <= versuch; k++) A = spielerMitStadt(s, 'Test' + 'abcdefg'[k]);
  const st = s.z.staedte[A.stadt.id];
  for (const f of Object.values(FORSCHUNG)) if (f.zeitalter <= arg) A.v.forschung.erforscht[f.id] = 1;
  A.v.zeitalter = arg; st.bev = 14;
  for (const i of umkreis(st.feld, 3)) { if (!s.z.felder[i]?.s && !s.stadtAuf(i)) { try { s.feldUebernehmen(st, i); } catch {} } }
  console.log('gebiet', st.gebiet.length);
  for (const dd of DISTRIKTE) for (const g of dd.mitglieder) if (GEB[g] && (GEB[g].zeitalter || 0) <= arg) { if (GEB[g].ersetzt) delete st.gebaeude[GEB[g].ersetzt]; st.gebaeude[g] = 1; }
  s.autoBewirtschaften(st); s._raten = {};
  const R = () => { delete s._raten[A.v.id]; const x = s.raten(A.v.id); return x.staedte ? (x.staedte[st.id] || x.staedte) : x; };
  const r0 = JSON.parse(JSON.stringify(R()));
  if (versuch === 0 && arg === 2) console.log('keys', Object.keys(s.raten(A.v.id)).join(','));
  const platziert = [];
  for (const dd of DISTRIKTE) {
    if (dd.zeitalter > arg) continue;
    const f = s.distriktBesteStelle(st, dd.id);
    if (f == null) continue;
    s.setzeFeld(f, { d: dd.id }); platziert.push(dd.id);
  }
  s.autoBewirtschaften(st); s._raten = {};
  const r1 = R();
  const dist = s.distriktErtraege(st);
  const e = { versuch, platziert: platziert.length, vorher: {}, nachher: {}, zuwachs: {} };
  for (const k of ['n', 'p', 'g', 'w', 'k']) { e.vorher[k] = +r0[k].toFixed(1); e.nachher[k] = +r1[k].toFixed(1); e.zuwachs[k] = r0[k] > 0 ? +(((r1[k] - r0[k]) / r0[k]) * 100).toFixed(1) : null; }
  console.log(JSON.stringify(e));
}
