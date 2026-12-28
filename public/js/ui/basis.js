// Gemeinsame Bausteine der Oberfläche: Elemente, Fenster, Meldungen (Toasts), Tooltips, Symbole, Zeit- und Zahlformate.
import { sprite, bilderLaden } from '../grafik/bilder.js';
import { T } from '../texte.js';

/** Erzeugt ein DOM-Element: el('div.klasse#id', {attr}, kinder...) */
export function el(tag, attr, ...kinder) {
  const m = tag.match(/^([a-z0-9]+)?((?:[.#][^.#]+)*)$/i);
  const e = document.createElement(m[1] || 'div');
  for (const t of (m[2] || '').match(/[.#][^.#]+/g) || []) { if (t[0] === '.') e.classList.add(t.slice(1)); else e.id = t.slice(1); }
  if (attr && (typeof attr !== 'object' || attr instanceof Node || Array.isArray(attr))) { kinder.unshift(attr); attr = null; }
  for (const [k, v] of Object.entries(attr || {})) {
    if (v == null || v === false) continue;
    if (k === 'text') e.textContent = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') { for (const [n, w] of Object.entries(v)) if (n.startsWith('--')) e.style.setProperty(n, w); else if (w != null) e.style[n] = w; }
    else if (k === 'tip') tip(e, v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kinder.flat(Infinity)) { if (k == null || k === false) continue; e.append(k instanceof Node ? k : document.createTextNode(String(k))); }
  return e;
}

/** Symbol als Zeichenfläche: scharf auf jedem Bildschirm. o.px: Kantenlänge in CSS-Pixeln (sonst bestimmt das CSS die Größe). */
export function symbol(kategorie, id, o = {}) {
  const c = document.createElement('canvas'), px = o.px || o.groesse_px || 0, n = Math.min(128, Math.ceil(Math.max(px, 32) * Math.min(2, window.devicePixelRatio || 1) * 1.25));
  c.className = 'symbol' + (o.klasse ? ' ' + o.klasse : ''); c.width = c.height = n; if (px) c.style.width = c.style.height = px + 'px';
  const malen = () => { const s = sprite(kategorie, id, o), x = c.getContext('2d'); x.clearRect(0, 0, n, n); x.imageSmoothingQuality = 'high'; if (s) x.drawImage(s, 0, 0, n, n); };
  malen(); if (!symbol.fertig) bilderLaden().then(() => { symbol.fertig = true; malen(); }); return c;
}

// ---------- Fenster ----------
let ebene = null;
const stapel = [];
/** Öffnet ein modales Fenster. inhalt: Node oder Funktion(innen) -> void. Liefert { schliessen, inhalt, element }. */
export function fenster(titel, inhalt, o = {}) {
  if (!ebene) { ebene = el('div#fenster-ebene'); document.body.append(ebene); ebene.addEventListener('pointerdown', (e) => { if (e.target === ebene && stapel.length && !stapel[stapel.length - 1].o.modal) stapel[stapel.length - 1].schliessen(); }); }
  for (const s of stapel) if (!s.o.seite) s.element.classList.add('versteckt');
  const innen = el('div.inhalt');
  const fuss = o.fuss ? el('div.fuss') : null;
  const f = el('div.fenster.pix' + (o.breite ? '.' + o.breite : '') + (o.seite ? '.seite' : ''), el('div.kopf', o.symbol || null, el('h1', { text: titel }), o.kopf || null, o.modal ? null : el('button.fenster-zu', { onclick: () => obj.schliessen(), 'aria-label': T.schliessen, tip: T.schliessenTip }, symbol('ui', 'schliessen'))), innen, fuss);
  const obj = {
    element: f, inhalt: innen, fuss, o,
    schliessen() {
      const i = stapel.indexOf(obj); if (i < 0) return;
      versteckeTip();
      stapel.splice(i, 1); f.remove();
      if (stapel.length) stapel[stapel.length - 1].element.classList.remove('versteckt'); else ebene.classList.add('versteckt');
      ebeneArt();
      o.beiSchliessen?.();
    },
  };
  if (typeof inhalt === 'function') inhalt(innen, obj); else if (inhalt) innen.append(inhalt);
  stapel.push(obj);
  ebene.append(f); ebene.classList.remove('versteckt'); ebeneArt();
  return obj;
}
/** Ein Seitenfenster (Stadt) lässt die Karte daneben frei bedienbar. */
function ebeneArt() { const o = stapel[stapel.length - 1]?.o; ebene.classList.toggle('frei', !!o?.seite); document.body.classList.toggle('seite-offen', stapel.some((s) => s.o.seite)); }
/** Ist die Karte gerade bedienbar (kein Fenster davor)? */
export function karteFrei() { return !stapel.length || !!stapel[stapel.length - 1].o.seite; }
export function oberstesFenster() { return stapel[stapel.length - 1] || null; }
export function alleFensterZu() { while (stapel.length) stapel[stapel.length - 1].schliessen(); }
export function fensterOffen() { return stapel.length > 0; }

/** Ja/Nein-Abfrage. */
export function frageJaNein(titel, text, jaText = T.ja, neinText = T.abbrechen) {
  return new Promise((ok) => {
    const f = fenster(titel, el('p', { text }), { breite: 'schmal', fuss: true, beiSchliessen: () => ok(false) });
    f.fuss.append(el('button.knopf', { text: neinText, onclick: () => f.schliessen() }), el('button.knopf.gold', { text: jaText, onclick: () => { f.o.beiSchliessen = null; f.schliessen(); ok(true); } }));
  });
}

// ---------- Toasts ----------
/** Früher: rechte Spalte stapeln. Das Raster ordnet sich jetzt selbst. */
export function rechtsStapeln() {}

export function toast(text, art = 'info', o = {}) {
  const leiste = document.getElementById('meldungsleiste');
  if (!leiste) return;
  const t = el('div.toast.pix.' + art, o.symbol ? symbol('ui', o.symbol) : null, el('span', { text }));
  if (o.onclick) t.addEventListener('click', o.onclick);
  else t.addEventListener('click', () => t.remove());
  rechtsStapeln();
  leiste.prepend(t);
  while (leiste.children.length > 6) leiste.lastChild.remove();
  setTimeout(() => { t.classList.add('weg'); setTimeout(() => t.remove(), 290); }, o.dauer || (art === 'fehler' || art === 'warnung' ? 9000 : 6000));
}
export const fehler = (text) => toast(text, 'fehler', { symbol: 'warnung' });

// ---------- Tooltips (Maus: Hover, Touch: langes Drücken auf Elemente der Oberfläche) ----------
/** Größe der Oberfläche: Einstellung mal Anpassung an kleine und sehr große Fenster */
export const ui = { zoom: 1 };
let tipEl = null, tipQuelle = null;
setInterval(() => { if (tipQuelle && !tipQuelle.isConnected) versteckeTip(); }, 400);
export function tip(e, text) {
  e.dataset.tip = typeof text === 'function' ? '' : text;
  if (typeof text === 'function') e._tip = text;
  e.addEventListener('pointerenter', (ev) => { if (ev.pointerType === 'mouse') zeigeTip(e, ev); });
  e.addEventListener('pointermove', (ev) => { if (ev.pointerType === 'mouse' && tipEl && !tipEl.classList.contains('versteckt')) platziere(ev); });
  e.addEventListener('pointerleave', versteckeTip);
  e.addEventListener('pointerdown', versteckeTip);
  let lang = null;
  e.addEventListener('touchstart', (ev) => { lang = setTimeout(() => { zeigeTip(e, ev.touches[0]); setTimeout(versteckeTip, 3500); }, 450); }, { passive: true });
  e.addEventListener('touchend', () => clearTimeout(lang), { passive: true });
  e.addEventListener('touchmove', () => clearTimeout(lang), { passive: true });
}
function zeigeTip(e, ev) {
  const text = e._tip ? e._tip() : e.dataset.tip;
  if (!text) return;
  tipQuelle = e;
  if (!tipEl) { tipEl = el('div#tooltip.pix'); document.body.append(tipEl); }
  tipEl.innerHTML = '';
  if (text instanceof Node) tipEl.append(text); else tipEl.textContent = text;
  tipEl.classList.remove('versteckt');
  platziere(ev);
}
function platziere(ev) { // Bildschirmpunkte in das vergrößerte oder verkleinerte Maß der Oberfläche umrechnen
  const r = tipEl.getBoundingClientRect(), w = r.width, h = r.height;
  let x = ev.clientX + 14, y = ev.clientY + 16;
  if (x + w > innerWidth - 4) x = ev.clientX - w - 10;
  if (y + h > innerHeight - 4) y = ev.clientY - h - 10;
  tipEl.style.left = Math.max(4, x) / ui.zoom + 'px'; tipEl.style.top = Math.max(4, y) / ui.zoom + 'px';
}
export function versteckeTip() { tipEl?.classList.add('versteckt'); tipQuelle = null; }

// ---------- Formate ----------
export function zahl(x, stellen = 0) {
  if (x == null || !Number.isFinite(x)) return '–';
  const a = Math.abs(x);
  if (a >= 1e6) return (x / 1e6).toFixed(1).replace('.', ',') + ' Mio.';
  if (a >= 10000) return Math.round(x / 1000) + ' Tsd.';
  return x.toFixed(stellen).replace('.', ',');
}
export function vorzeichen(x, stellen = 0) { return (x >= 0 ? '+' : '−') + zahl(Math.abs(x), stellen); }
/** Dauer in ms als "2 Std 20 Min", "3 Min 05 s", "1 Tag 4 Std". */
export function dauerText(ms) {
  if (ms == null || !Number.isFinite(ms)) return '–';
  ms = Math.max(0, ms);
  const s = Math.round(ms / 1000);
  if (s < 60) return s + ' s';
  const m = Math.floor(s / 60);
  if (m < 60) return m + ' Min' + (m < 10 && s % 60 ? ' ' + String(s % 60).padStart(2, '0') + ' s' : '');
  const h = Math.floor(m / 60);
  if (h < 24) return h + ' Std' + (m % 60 ? ' ' + (m % 60) + ' Min' : '');
  const d = Math.floor(h / 24);
  return d + (d === 1 ? ' Tag' : ' Tage') + (h % 24 ? ' ' + (h % 24) + ' Std' : '');
}
/** Uhrzeit (lokal) eines Server-Zeitpunkts, mit Tag, falls nicht heute. */
export function uhrzeit(t) {
  const d = new Date(t), h = new Date();
  const z = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === h.toDateString()) return z + ' Uhr';
  const morgen = new Date(h); morgen.setDate(h.getDate() + 1);
  if (d.toDateString() === morgen.toDateString()) return 'morgen ' + z + ' Uhr';
  return d.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' }) + ' ' + z + ' Uhr';
}
export function balken(anteil, art = '') { return el('div.balken' + (art ? '.' + art : ''), el('i', { style: { width: Math.round(Math.max(0, Math.min(1, anteil)) * 100) + '%' } })); }
