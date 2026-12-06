// Druckbare Einheitenkarten (quadratisch, vorne Bild, hinten Werte) als PDF für A4, beidseitig über die lange Kante.
// Aufruf: node tools/einheitenkarten.mjs ausgabe.pdf [id,id,...]   (ohne Liste: alle Einheiten)
// Braucht einen laufenden statischen Server auf http://localhost:8765 mit dem Ordner public/ (Sprites kommen aus dem Spiel).
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ausgabe = process.argv[2] || 'einheitenkarten.pdf';
const nur = process.argv[3] ? process.argv[3].split(',') : null;
const BASIS = 'http://localhost:8765';
const FONTS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'fonts');
const font = (f) => 'data:font/woff2;base64,' + fs.readFileSync(path.join(FONTS, f)).toString('base64');

const browser = await chromium.launch();
const seite = await browser.newPage();
await seite.goto(BASIS + '/?demo=1');
await seite.waitForSelector('#leiste', { timeout: 120000 });

const karten = await seite.evaluate(async (nur) => {
  const { sprite, hatSprite } = await import('/js/grafik/sprites.js');
  const D = await import('/shared/daten/index.js');
  const { T } = await import('/js/texte.js');
  const { abklingSekunden } = await import('/shared/abklingzeit.js');
  const { LAGER_NAMEN } = await import('/shared/daten/rohstoffe.js');
  const L = T.lexikon;
  const url = (c) => (c ? c.toDataURL() : null);
  const ui = {};
  for (const id of ['staerke', 'fernkampf', 'reichweite', 'tempo', 'sicht', 'gold', 'zeit', 'hp', 'forschung', 'aufruesten']) ui[id] = url(sprite('ui', id));
  const dauer = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? `${h} Std${m ? ' ' + m + ' Min' : ''}` : `${m} Min`; };
  const liste = Object.values(D.EINHEIT).filter((d) => d.id !== 'raubtier' && hatSprite('einheit', d.id) && (!nur || nur.includes(d.id)))
    .sort((a, b) => (nur ? nur.indexOf(a.id) - nur.indexOf(b.id) : (a.zeitalter - b.zeitalter) || a.klasse.localeCompare(b.klasse) || a.name.localeCompare(b.name)));
  return {
    ui,
    liste: liste.map((d) => {
      const f = D.FREIGESCHALTET_DURCH['einheit:' + d.id];
      const kosten = Object.entries(d.kosten || {}).filter(([k]) => k !== 'zeit').map(([k, v]) => `${v} ${LAGER_NAMEN[k] || k}`);
      return {
        id: d.id, name: d.name, zeitalter: D.ZEITALTER[d.zeitalter]?.name || '', za: d.zeitalter, klasse: d.klasse, klasseName: L.klassen[d.klasse] || d.klasse,
        bild: url(sprite('einheit', d.id, { farbe: '#2a5ad8', zeitalter: d.zeitalter })),
        zaBild: url(sprite('stadt', 'stadt', { farbe: '#2a5ad8', zeitalter: d.zeitalter, groesse: 1 })),
        staerke: d.staerke, fern: d.fern || 0, reichweite: d.reichweite || 0, tempo: d.tempo || 0, sicht: d.sicht || 2,
        kosten: kosten.join(' · '), bauzeit: d.kosten?.zeit ? dauer(d.kosten.zeit) : '', unterhalt: d.unterhalt || 0,
        pause: abklingSekunden(d) ? dauer(abklingSekunden(d)) : '',
        faehigkeiten: (d.faehigkeiten || []).map((x) => L.faehigkeitText[x]).filter(Boolean),
        boni: (d.boni || []).map((b) => `+${b.wert} gegen ${L.gegen[b.gegen] || b.gegen}`),
        upgrade: d.upgrade ? D.EINHEIT[d.upgrade]?.name : null,
        frei: f ? D.FORSCHUNG[f]?.name : 'Von Anfang an',
        text: d.beschreibung || '',
      };
    }),
  };
}, nur);

// Farbe je Gattung
const FARBE = { nahkampf: '#b8432f', fernkampf: '#3f8f3a', reiter: '#a06a2a', belagerung: '#7a5a3a', spaeher: '#4a8a8a', zivil: '#7a7a6a', haendler: '#c89a1a', sanitaeter: '#d06a8a', flak: '#6a6a8a',
  see_nah: '#2a6aa8', see_fern: '#1f4f84', see_zivil: '#4a8ab0', u_boot: '#2a4a6a', traeger: '#3a5a7a', transport: '#4a7a9a', jaeger: '#5a8ac8', bomber: '#4a6aa0', rakete: '#8a4a6a', atom: '#6a2a2a' };
const farbe = (k) => FARBE[k] || '#5a5a6a';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

const vorne = (k) => `<div class="karte vorne" style="--f:${farbe(k.klasse)}">
  <img class="za" src="${k.zaBild}" title="${esc(k.zeitalter)}">
  <div class="bild"><img src="${k.bild}"></div></div>`;
const wert = (ico, v, t) => `<div class="w"><img src="${karten.ui[ico]}"><b>${v}</b><i>${t}</i></div>`;
const hinten = (k) => `<div class="karte hinten" style="--f:${farbe(k.klasse)}">
  <div class="hname">${esc(k.name)}</div>
  <div class="werte">${wert('staerke', k.staerke, 'Stärke')}${k.fern ? wert('fernkampf', k.fern, 'Fernkampf') : ''}${k.reichweite ? wert('reichweite', k.reichweite, 'Reichweite') : ''}${wert('tempo', k.tempo, 'Tempo')}${wert('sicht', k.sicht, 'Sicht')}</div>
  <div class="zeilen">
    ${k.kosten ? `<div><img src="${karten.ui.gold}"> ${esc(k.kosten)}${k.bauzeit ? ' · ' + k.bauzeit : ''}</div>` : ''}
    ${k.unterhalt ? `<div><img src="${karten.ui.gold}"> Unterhalt ${k.unterhalt}/h${k.pause ? ' · Pause ' + k.pause : ''}</div>` : (k.pause ? `<div><img src="${karten.ui.zeit}"> Pause nach Angriff ${k.pause}</div>` : '')}
    ${k.boni.length ? `<div class="gold">${esc(k.boni.join(' · '))}</div>` : ''}
    ${k.faehigkeiten.slice(0, 2).map((t) => `<div class="klein">• ${esc(t)}</div>`).join('')}
  </div>
  <div class="text">${esc(k.text)}</div>
  <div class="fuss"><span><img src="${karten.ui.forschung}"> ${esc(k.frei)}</span>${k.upgrade ? `<span><img src="${karten.ui.aufruesten}"> ${esc(k.upgrade)}</span>` : ''}</div></div>`;

const SP = 3, ZE = 4, PRO = SP * ZE;
let seiten = '';
for (let i = 0; i < karten.liste.length; i += PRO) {
  const teil = karten.liste.slice(i, i + PRO);
  while (teil.length < PRO) teil.push(null);
  seiten += `<section class="blatt">${teil.map((k) => (k ? vorne(k) : '<div class="karte leer"></div>')).join('')}</section>`;
  // Rückseite: jede Zeile gespiegelt (Wenden über die lange Kante)
  const rueck = [];
  for (let z = 0; z < ZE; z++) for (let s = SP - 1; s >= 0; s--) rueck.push(teil[z * SP + s]);
  seiten += `<section class="blatt">${rueck.map((k) => (k ? hinten(k) : '<div class="karte leer"></div>')).join('')}</section>`;
}

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Zahlen;src:url(${font('zahlen.woff2')});unicode-range:U+0030-0039}
@font-face{font-family:Pixelify;src:url(${font('pixelify.woff2')})}
@font-face{font-family:Silk;src:url(${font('silkscreen-700.woff2')})}
@page{size:A4;margin:0}
*{box-sizing:border-box}
body{margin:0;font-family:Zahlen,Pixelify,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.blatt{width:210mm;height:297mm;padding:22.5mm 10.5mm;display:grid;grid-template-columns:repeat(3,63mm);grid-template-rows:repeat(4,63mm);page-break-after:always}
.karte{width:63mm;height:63mm;border:0.25mm dashed #bbb;padding:2.2mm;position:relative}
.karte.leer{border-color:#eee}
.hinten::before{content:'';position:absolute;inset:2.2mm;border:1.4mm solid var(--f);border-radius:2mm;box-shadow:inset 0 0 0 0.6mm #000}
.vorne{background:#fff}
.vorne::before{content:'';position:absolute;inset:2.2mm;border:2.2mm solid var(--f);border-radius:2.5mm}
.vorne .za{position:absolute;left:5.4mm;top:5mm;width:14mm;height:auto;image-rendering:pixelated;z-index:1}
.vorne .bild{position:absolute;inset:12mm 8mm 8mm 8mm;display:flex;align-items:center;justify-content:center}
.vorne .bild img{width:33mm;height:33mm;object-fit:contain;image-rendering:pixelated}
.hinten{background:#f4ecd8;color:#222}
.hinten .hname{position:absolute;left:5mm;right:5mm;top:4.4mm;height:6.5mm;background:var(--f);color:#fff;font-family:Silk,sans-serif;font-size:8.5pt;display:flex;align-items:center;justify-content:center;border:0.4mm solid #000;text-align:center;line-height:1}
.werte{position:absolute;left:5mm;right:5mm;top:12.3mm;display:flex;justify-content:space-around}
.w{display:flex;flex-direction:column;align-items:center;font-size:6pt}
.w img{width:5mm;height:5mm;image-rendering:pixelated}.w b{font-size:10pt;line-height:1.1}.w i{font-style:normal;color:#666}
.zeilen{position:absolute;left:5mm;right:5mm;top:24.5mm;font-size:6.6pt;line-height:1.3}
.zeilen img{width:3mm;height:3mm;image-rendering:pixelated;vertical-align:-0.5mm}
.zeilen .gold{color:#8a5a00}.zeilen .klein{font-size:5.8pt;color:#333}
.text{position:absolute;left:5mm;right:5mm;bottom:10.5mm;font-size:6pt;line-height:1.25;color:#555;font-style:italic;max-height:10mm;overflow:hidden}
.fuss{position:absolute;left:5mm;right:5mm;bottom:4.6mm;display:flex;justify-content:space-between;gap:1mm;font-size:5.8pt;color:#333;border-top:0.3mm solid #c8b890;padding-top:0.8mm}
.fuss img{width:3mm;height:3mm;image-rendering:pixelated;vertical-align:-0.6mm}
</style></head><body>${seiten}</body></html>`;

const druck = await browser.newPage();
await druck.setContent(html, { waitUntil: 'networkidle' });
await druck.evaluate(() => document.fonts.ready);
await druck.pdf({ path: ausgabe, format: 'A4', printBackground: true, preferCSSPageSize: true });
if (process.argv[4]) { await druck.setViewportSize({ width: 794, height: 1123 }); await druck.screenshot({ path: process.argv[4], fullPage: true }); }
console.log(`${karten.liste.length} Karten, ${Math.ceil(karten.liste.length / PRO) * 2} Seiten -> ${ausgabe}`);
await browser.close();
