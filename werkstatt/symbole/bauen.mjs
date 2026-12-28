import fs from 'node:fs'; import { ZU } from './zuordnung.mjs';
const I = JSON.parse(fs.readFileSync(process.argv[2] || '/tmp/w/npm/node_modules/@iconify-json/game-icons/icons.json')); const vor = (n) => I.icons[n] || (I.aliases?.[n] && I.icons[I.aliases[n].parent]);
const EIGEN = { // selbst gezeichnet
  pluszeichen: 'M206 62H306V206H450V306H306V450H206V306H62V206H206Z', minuszeichen: 'M62 206H450V306H62Z',
  auge: 'M256 92C120 92 22 256 22 256S120 420 256 420 490 256 490 256 392 92 256 92ZM256 146A110 110 0 1 1 255.9 146ZM256 196A60 60 0 1 0 256.1 196Z',
  laecheln: 'M256 26A230 230 0 1 1 255.9 26ZM176 150A34 42 0 1 0 176.1 150ZM336 150A34 42 0 1 0 336.1 150ZM396 282Q256 336 116 282Q146 412 256 412Q366 412 396 282Z',
  traurig: 'M256 26A230 230 0 1 1 255.9 26ZM176 166A34 42 0 1 0 176.1 166ZM336 166A34 42 0 1 0 336.1 166ZM388 404Q356 306 256 306Q156 306 124 404L156 404Q196 344 256 344Q316 344 356 404Z',
};
const fehlt = {}; const G = {};
for (const [k, M] of Object.entries(ZU)) for (const [id, n] of Object.entries(M)) { if (EIGEN[n]) { G[n] = EIGEN[n]; continue; } const g = vor(n); if (!g) { (fehlt[n] ||= []).push(k + ':' + id); continue; } G[n] = (g.body.match(/ d="([^"]+)"/g) || []).map((x) => x.slice(4, -1)).join(''); }
if (Object.keys(fehlt).length) { console.log('FEHLT', Object.keys(fehlt).length); for (const [n, l] of Object.entries(fehlt)) { const w = n.split('-').filter((x) => x.length > 2); const v = Object.keys(I.icons).filter((x) => w.some((q) => x.includes(q))).slice(0, 14); console.log(n, l.join(','), '->', v.join(' ')); } }
fs.writeFileSync(new URL('../../public/js/grafik/glyphen.js', import.meta.url), '// Zeichen von game-icons.net (Lorc, Delapouite und andere), Lizenz CC BY 3.0. Erzeugt von werkstatt/symbole/bauen.mjs.\nexport const GLYPH = ' + JSON.stringify(G).replace(/","/g, '",\n"') + ';\nexport const ZU = ' + JSON.stringify(ZU) + ';\n'); console.log(Object.keys(G).length, 'Zeichen', fs.statSync(new URL('../../public/js/grafik/glyphen.js', import.meta.url)).size);
