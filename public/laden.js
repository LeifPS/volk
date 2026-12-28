// Ladebildschirm: läuft sofort beim Seitenaufruf (vor den Spielmodulen), bis die Karte fertig gezeichnet ist.
// Steuerung aus dem Spiel: window.volkLaden.status(text, anteil 0..1), .zeigen(), .weg().
(function () {
  const box = document.createElement('div');
  box.id = 'laden';
  box.innerHTML = '<div class="laden-bild"></div><div class="laden-schleier"></div><div class="laden-mitte"><h1>Volk</h1><div class="laden-zier"><i></i></div><p class="laden-text">Die Welt erwacht …</p><div class="laden-balken"><div></div></div><p class="laden-tipp"></p></div>';
  const stil = document.createElement('style');
  stil.textContent = '#laden{position:fixed;inset:0;z-index:60;background:#070d17;color:#f1e9d8;font-family:"Alegreya Sans","Segoe UI",sans-serif;transition:opacity .9s ease;overflow:hidden}'
    + '#laden.weg{opacity:0;pointer-events:none}#laden.aus{display:none}'
    + '.laden-bild{position:absolute;inset:-4%;background:url(daten3d/titel.webp) center/cover;animation:laden-fahrt 38s ease-in-out infinite alternate}@keyframes laden-fahrt{to{transform:scale(1.09) translate(-1.2%,-1.4%)}}'
    + '.laden-schleier{position:absolute;inset:0;background:linear-gradient(180deg,rgba(7,13,23,.30),rgba(7,13,23,.06) 34%,rgba(7,13,23,.88) 82%,#070d17)}'
    + '.laden-mitte{position:absolute;left:0;right:0;bottom:7.5vh;display:flex;flex-direction:column;align-items:center;gap:9px;text-align:center;padding:0 20px}'
    + '#laden h1{margin:0;font:400 clamp(64px,11vmin,124px)/1 Marcellus,"Palatino Linotype",serif;letter-spacing:.13em;text-indent:.13em;background:linear-gradient(180deg,#fff6d8,#ecc672 46%,#a87a2c 72%,#f3dca0);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 3px 10px rgba(0,0,0,.75))}'
    + '.laden-zier{width:min(430px,70vw);height:1px;background:linear-gradient(90deg,transparent,#d9b56c,transparent);position:relative;margin-bottom:5px}.laden-zier i{position:absolute;left:50%;top:-4px;width:8px;height:8px;background:#f0d594;transform:translateX(-50%) rotate(45deg)}'
    + '.laden-text{margin:0;font-size:18px;text-shadow:0 1px 4px #000}'
    + '.laden-balken{width:min(430px,78vw);height:8px;border:1px solid #b8934e;border-radius:6px;background:rgba(5,11,20,.85);overflow:hidden;box-shadow:0 0 0 1px #04080f,0 0 18px rgba(230,196,123,.2)}'
    + '.laden-balken div{height:100%;width:3%;border-radius:5px;background:linear-gradient(180deg,#fff0bd,#e2b14c 50%,#a77a24);transition:width .5s cubic-bezier(.2,.8,.25,1);box-shadow:0 0 10px rgba(255,214,120,.65)}'
    + '.laden-tipp{margin:3px 0 0;max-width:560px;font-size:15.5px;color:#b6c1cf;min-height:42px;text-shadow:0 1px 3px #000;transition:opacity .5s}';
  document.head.appendChild(stil);
  const einhaengen = () => document.body.appendChild(box);
  if (document.body) einhaengen(); else document.addEventListener('DOMContentLoaded', einhaengen);
  const balken = box.querySelector('.laden-balken div'), textEl = box.querySelector('.laden-text'), tippEl = box.querySelector('.laden-tipp');
  const TIPPS = [
    'Jedes Volk kann pro Zeitalter nur ein Weltwunder bauen – wähle klug.',
    'Verbündete teilen ihre Sicht auf feindliche Einheiten.',
    'Korps und Armeen sind stärker als einzelne Einheiten.',
    'Luxusgüter machen alle deine Städte zufriedener.',
    'Stadtstaaten werden mit Geschenken zu Freunden und Verbündeten.',
    'Transportschiffe tragen zwei Landeinheiten über das Meer.',
    'Wer offline ist und Frieden hat, ist immer sicher.',
    'Mit Kultur wachsen deine Grenzen.',
    'Ingenieure bauen doppelt so schnell wie Arbeiter.',
    'Mit dem Mausrad kommst du ganz nah heran – dann siehst du deine Soldaten kämpfen.',
    'Karte bewegen: ziehen, WASD oder mit der Maus an den Bildschirmrand.',
  ];
  let nr = Math.floor(Math.random() * TIPPS.length), lauf = true; tippEl.textContent = TIPPS[nr];
  const uhr = setInterval(() => { if (!lauf) return; tippEl.style.opacity = 0; setTimeout(() => { nr = (nr + 1) % TIPPS.length; tippEl.textContent = TIPPS[nr]; tippEl.style.opacity = 1; }, 480); }, 5200);
  let anteilJetzt = 0.03;
  window.volkLaden = {
    status(text, anteil) { if (text) textEl.textContent = text; if (anteil != null) { anteilJetzt = Math.max(anteilJetzt, Math.min(1, anteil)); balken.style.width = Math.round(anteilJetzt * 100) + '%'; } },
    zeigen(text) { box.classList.remove('aus', 'weg'); lauf = true; if (text) textEl.textContent = text; },
    verstecken() { box.classList.add('aus'); lauf = false; },
    weg() { this.status(null, 1); box.classList.add('weg'); setTimeout(() => { box.classList.add('aus'); lauf = false; clearInterval(uhr); }, 950); },
  };
})();
