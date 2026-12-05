// Ladebildschirm: läuft sofort beim Seitenaufruf (vor den Spielmodulen), bis die Karte fertig gezeichnet ist.
// Eine kleine Pixel-Insel entsteht Feld für Feld aus dem Meer, mit Bäumen, Bergen und Häusern; darunter Fortschritt und Tipps.
// Steuerung aus dem Spiel: window.volkLaden.status(text, anteil 0..1), .zeigen(), .weg().
(function () {
  const W = 160, H = 96;
  const box = document.createElement('div');
  box.id = 'laden';
  box.innerHTML = '<canvas width="' + W + '" height="' + H + '"></canvas><h1>VOLK</h1><div class="laden-balken"><div></div></div><p class="laden-text">Die Welt erwacht …</p><p class="laden-tipp"></p>';
  const stil = document.createElement('style');
  stil.textContent = '#laden{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:radial-gradient(ellipse at center,#1b2234 0%,#0b0d14 75%);color:#e8e2d0;font-family:Pixelify,Silkscreen,monospace;transition:opacity .6s;padding:16px;text-align:center}'
    + '#laden.weg{opacity:0;pointer-events:none}#laden.aus{display:none}'
    + '#laden canvas{width:min(480px,90vw);image-rendering:pixelated;image-rendering:crisp-edges;border:3px solid #000;box-shadow:0 0 0 3px #3a4466,6px 6px 0 3px #000}'
    + '#laden h1{margin:6px 0 0;font-family:Silkscreen,monospace;font-size:44px;letter-spacing:6px;color:#f1c40f;text-shadow:4px 4px 0 #000}'
    + '#laden .laden-balken{width:min(360px,80vw);height:14px;border:3px solid #000;background:#1e2436;box-shadow:0 0 0 2px #3a4466}'
    + '#laden .laden-balken div{height:100%;width:3%;background:repeating-linear-gradient(90deg,#f1c40f 0 8px,#d4a80a 8px 12px);transition:width .3s}'
    + '#laden .laden-text{margin:0;font-size:16px}#laden .laden-tipp{margin:0;max-width:440px;font-size:13px;color:#9aa4bc;min-height:34px}';
  document.head.appendChild(stil);
  const einhaengen = () => document.body.appendChild(box);
  if (document.body) einhaengen(); else document.addEventListener('DOMContentLoaded', einhaengen);

  const cv = box.querySelector('canvas'), g = cv.getContext('2d');
  const balken = box.querySelector('.laden-balken div'), textEl = box.querySelector('.laden-text'), tippEl = box.querySelector('.laden-tipp');
  const TIPPS = [
    'Tipp: Jedes Volk kann pro Zeitalter nur ein Weltwunder bauen – wähle klug.',
    'Tipp: Verbündete teilen ihre Sicht auf feindliche Einheiten.',
    'Tipp: Korps und Armeen sind stärker als einzelne Einheiten.',
    'Tipp: Luxusgüter machen alle deine Städte zufriedener.',
    'Tipp: Stadtstaaten werden mit Geschenken zu Freunden und Verbündeten.',
    'Tipp: Transportschiffe tragen zwei Landeinheiten über das Meer.',
    'Tipp: Wer offline ist und Frieden hat, ist immer sicher.',
    'Tipp: Mit Kultur wachsen deine Grenzen.',
    'Tipp: Ingenieure bauen doppelt so schnell wie Arbeiter.',
  ];
  let tippNr = Math.floor(Math.random() * TIPPS.length);
  tippEl.textContent = TIPPS[tippNr];
  const tippUhr = setInterval(() => { tippNr = (tippNr + 1) % TIPPS.length; tippEl.textContent = TIPPS[tippNr]; }, 4500);

  // --- Pixel-Insel ---
  const HEX = [3, 7, 11, 11, 11, 11, 11, 7, 3]; // Zeilenbreiten eines kleinen Sechsecks (11x9)
  const TONE = { sand: ['#e8d098', '#c8a868'], gras: ['#6ab04c', '#4a8a38'], wald: ['#3d8a3a', '#2c6a2a'], berg: ['#a9a49a', '#7a756c'], schnee: ['#f4f4f4', '#c8ccd0'] };
  const felder = [];
  for (let r = -3; r <= 3; r++) for (let q = -4; q <= 4; q++) {
    const x = Math.round(80 + q * 11 + (r & 1) * 5.5 - 5), y = 50 + r * 7;
    const d = Math.hypot((x - 75) / 11, (y - 50) / 7 * 0.95);
    if (d > 3.6) continue;
    const art = d < 1 ? 'berg' : d < 2 ? (Math.sin(q * 3.1 + r * 1.7) > 0 ? 'wald' : 'gras') : d < 2.9 ? 'gras' : 'sand';
    felder.push({ x, y, d, art, deko: art === 'berg' ? (d < 0.4 ? 'gipfel' : 'berg') : art === 'wald' ? 'baum' : art === 'gras' && Math.cos(q * 5.3 + r * 2.9) > 0.55 ? 'haus' : null });
  }
  felder.sort((a, b) => (a.y - b.y) || (a.x - b.x));
  const reihe = felder.slice().sort((a, b) => (b.d - a.d) + (Math.sin(a.x * 7 + a.y) - Math.sin(b.x * 7 + b.y)) * 0.3);
  reihe.forEach((f, n) => { f.start = n * 90; });
  const zyklus = reihe.length * 90 + 3200;

  function hex(x, y, c) { for (let j = 0; j < HEX.length; j++) { const b = HEX[j]; g.fillStyle = j >= HEX.length - 2 ? c[1] : c[0]; g.fillRect(x + (11 - b) / 2, y + j, b, 1); } }
  function px(x, y, c, w = 1, h = 1) { g.fillStyle = c; g.fillRect(x, y, w, h); }
  let lauf = true, t0 = performance.now();
  function bild(t) {
    if (!lauf) return;
    const z = t - t0, zz = z % zyklus;
    // Himmel/Meer
    g.fillStyle = '#2a5a94'; g.fillRect(0, 0, W, H);
    for (let y = 2; y < H; y += 5) for (let x = ((y * 7 + Math.floor(z / 140)) % 13) - 13; x < W; x += 13) px(x, y, '#3d7fc4', 4);
    for (let k = 0; k < 9; k++) { const x = (k * 37 + z / 60) % (W + 10) - 5, y = (k * 23) % H; px(Math.floor(x), y, '#8fc0ee', 2); }
    // Insel
    const sinken = zz > zyklus - 700 ? (zz - (zyklus - 700)) / 700 : 0;
    for (const f of felder) {
      const a = zz - f.start; if (a < 0) continue;
      const fall = a < 300 ? Math.round((1 - a / 300) ** 2 * -14) : 0;
      const y = f.y + fall + Math.round(sinken * 12);
      if (sinken > 0.85) continue;
      hex(f.x, y, TONE[f.art]);
      if (a > 350 && f.deko) {
        if (f.deko === 'baum') for (const dx of [2, 7]) { px(f.x + dx, y - 1, '#7cc46a', 2, 1); px(f.x + dx - 1, y, '#5aa84f', 4, 3); px(f.x + dx, y + 3, '#6a4a2a', 1, 2); px(f.x + dx + 2, y + 1, '#2c5a28', 1, 2); }
        if (f.deko === 'berg' || f.deko === 'gipfel') { const h = f.deko === 'gipfel' ? 10 : 7; for (let j = 0; j < h; j++) { px(f.x + 5 - Math.floor(j / 2), y + 5 - h + j, j < 3 && f.deko === 'gipfel' ? '#ffffff' : '#c9c4ba', Math.floor(j / 2) + 1); px(f.x + 6, y + 5 - h + j, j < 3 && f.deko === 'gipfel' ? '#d8dce4' : '#8a847a', Math.floor(j / 2) + 1); } }
        if (f.deko === 'haus') { px(f.x + 3, y + 3, '#e8dcc0', 5, 3); px(f.x + 2, y + 2, '#b5523b', 7, 1); px(f.x + 3, y + 1, '#c0392b', 5, 1); px(f.x + 5, y + 4, '#5a3a1a', 1, 2); }
      }
    }
    // Fahne auf dem Gipfel, sobald die Insel steht
    const gipfel = felder.find((f) => f.deko === 'gipfel');
    if (gipfel && zz > reihe.length * 90 + 400 && sinken === 0) { const fx = gipfel.x + 5, fy = gipfel.y - 13; px(fx, fy, '#4a3a2a', 1, 9); px(fx + 1, fy + (Math.floor(z / 300) % 2), '#f1c40f', 4, 2); px(fx + 1, fy + 2 + (Math.floor(z / 300) % 2), '#d4a80a', 3, 1); }
    // Sonne
    px(140, 10, '#ffd23a', 6, 6); px(139, 11, '#ffd23a', 8, 4); px(141, 11, '#fff2a0', 2, 2);
    requestAnimationFrame(bild);
  }
  requestAnimationFrame(bild);

  let anteilJetzt = 0.03;
  window.volkLaden = {
    status(text, anteil) { if (text) textEl.textContent = text; if (anteil != null) { anteilJetzt = Math.max(anteilJetzt, Math.min(1, anteil)); balken.style.width = Math.round(anteilJetzt * 100) + '%'; } },
    zeigen(text) { box.classList.remove('aus', 'weg'); if (!lauf) { lauf = true; requestAnimationFrame(bild); } if (text) textEl.textContent = text; },
    verstecken() { box.classList.add('aus'); lauf = false; },
    weg() { this.status(null, 1); box.classList.add('weg'); setTimeout(() => { box.classList.add('aus'); lauf = false; clearInterval(tippUhr); }, 650); },
  };
})();
