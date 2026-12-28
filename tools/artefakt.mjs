// Baut die Vorschau ohne Server (Artefakt): kopiert die Spieldateien, schaltet den lokalen Modus ein und lässt Hub und Server weg.
// Aufruf: node tools/artefakt.mjs <zielordner>
import fs from 'node:fs'; import path from 'node:path';
const ziel = path.resolve(process.argv[2] || '/tmp/volk-artefakt'), quelle = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../public');
fs.rmSync(ziel, { recursive: true, force: true }); const weg = /(^|\/)(lgh-[^/]*\.js|[^/]*\.md|index\.html|_headers|\.assetsignore)$/;
const lauf = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? lauf(path.join(d, e.name)) : [path.join(d, e.name)])); let n = 0, b = 0;
for (const f of lauf(quelle)) { const r = path.relative(quelle, f); if (weg.test(r)) continue; const z = path.join(ziel, r); fs.mkdirSync(path.dirname(z), { recursive: true }); fs.copyFileSync(f, z); n++; b += fs.statSync(f).size; }
let h = fs.readFileSync(path.join(quelle, 'index.html'), 'utf8');
h = h.replace(/<script src="lgh-vorlade\.js"><\/script><!--lgh-->\n*/, '').replace(/<!--lgh-start-->[\s\S]*?<!--lgh-ende-->\n?/, '').replace('<!doctype html>', '<!DOCTYPE html>').replace('<title>Volk</title>', '<title>Volk 3D</title>\n<meta name="claude:search" content="Volk 3D ist ein Aufbau-Strategiespiel im Stil von Civilization mit einer 3D-Weltkarte aus Sechsecken. Man gründet Städte, baut Distrikte und Weltwunder, erforscht den Baum von der Antike bis zu den Sternen und führt animierte Truppen, Schiffe und Flugzeuge. Dunkelblaue Menüs mit Gold, Spielstand im Browser, dazu fertige Beispielreiche für alle elf Zeitalter.">')
  .replace('<script src="laden.js"></script>', '<script>window.VOLK_LOKAL = true;</script>\n<script src="laden.js"></script>');
fs.writeFileSync(path.join(ziel, 'index.html'), h); console.log(n + 1, 'Dateien', (b / 1e6).toFixed(1), 'MB'); 
// Alle Spielmodule zu einer lesbaren Datei zusammenfassen (weniger Anfragen beim Laden). Tiefe js/buendel/, damit '../../daten3d' weiter stimmt.
const esbuild = await import('esbuild'); await esbuild.build({ entryPoints: [path.join(quelle, 'js/main.js')], bundle: true, format: 'esm', target: 'es2022', charset: 'utf8', external: ['*/vendor/three.js'], outfile: path.join(ziel, 'js/buendel/spiel.js'), logLevel: 'warning', legalComments: 'inline' });
for (const d of ['js', 'shared']) for (const f of lauf(path.join(ziel, d))) if (!f.includes('/buendel/')) fs.rmSync(f);
{ const p = path.join(ziel, 'js/buendel/spiel.js'); fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/(["'])(?:\.\.\/)+vendor\/three\.js\1/g, "'../../vendor/three.js'")); }
fs.writeFileSync(path.join(ziel, 'index.html'), fs.readFileSync(path.join(ziel, 'index.html'), 'utf8').replace('js/main.js', 'js/buendel/spiel.js'));
const g = {}; for (const f of lauf(ziel)) g[path.extname(f)] = (g[path.extname(f)] || 0) + 1; console.log(g);
