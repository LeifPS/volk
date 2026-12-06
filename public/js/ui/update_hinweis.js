// Hinweis nach einem Update des Spiels.
// - Normales Update (neuer Code auf dem Server, altes Spiel läuft weiter): kleiner Hinweis "Neu laden", wegklickbar.
// - Wichtiges Update (SPIEL_VERSION geändert, das alte Spiel würde nicht mehr richtig funktionieren):
//   Hinweis mit 60-s-Countdown, danach wird neu geladen. "Jetzt neu laden" geht sofort.
const COUNTDOWN_S = 60;
let box = null, timer = null, art = null;

function neuLaden() { try { location.reload(); } catch { /* egal */ } }

function baue(text, mitCountdown) {
  if (box) box.remove();
  box = document.createElement('div');
  box.className = 'update-hinweis pix' + (mitCountdown ? ' wichtig' : '');
  const t = document.createElement('div'); t.className = 'update-text'; t.textContent = text;
  const knoepfe = document.createElement('div'); knoepfe.className = 'update-knoepfe';
  const jetzt = document.createElement('button'); jetzt.className = 'knopf gold'; jetzt.textContent = 'Jetzt neu laden'; jetzt.onclick = neuLaden;
  knoepfe.append(jetzt);
  if (!mitCountdown) {
    const spaeter = document.createElement('button'); spaeter.className = 'knopf'; spaeter.textContent = 'Später';
    spaeter.onclick = () => { box?.remove(); box = null; };
    knoepfe.append(spaeter);
  }
  box.append(t, knoepfe);
  document.body.append(box);
  return t;
}

/** Normales Update: nur Hinweis. */
export function zeigeUpdateHinweis() {
  if (art) return; // schon ein Hinweis (oder der wichtige) sichtbar
  art = 'normal';
  baue('Es gibt ein Update für Volk. Lade neu, wenn es dir passt, um es zu bekommen.', false);
}

/** Wichtiges Update: Countdown, dann erzwungenes Neuladen. */
export function erzwingeUpdate() {
  if (art === 'wichtig') return;
  art = 'wichtig';
  const ende = Date.now() + COUNTDOWN_S * 1000;
  const t = baue('', true);
  const tick = () => {
    const rest = Math.max(0, Math.ceil((ende - Date.now()) / 1000));
    t.textContent = `Wichtiges Update für Volk: Das Spiel lädt in ${rest} s neu, damit nichts kaputtgeht.`;
    if (rest <= 0) { clearInterval(timer); neuLaden(); }
  };
  tick();
  timer = setInterval(tick, 500);
}
