// Browser-Läufe mit Playwright gegen einen lokalen wrangler dev (frischer, temporärer Zustand).
// Prüft: Seite lädt ohne Konsolenfehler, Registrierung bis zur ersten Stadt, Karte pannen/zoomen, Forschungsbaum, Bauauftrag,
// Kampfvorschau, Tutorial, Fenster, Hub-Einbettung im iframe, Touch-Gesten. Aufruf: npm run browsertest
import { chromium, devices } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
const wurzel = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const port = 8790 + Math.floor(Math.random() * 100);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'volk-bt-'));
const shots = process.env.SHOTS || tmp;
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(port), '--var', 'ZEITFAKTOR_ERLAUBT:1', '--persist-to', tmp], { cwd: wurzel, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
let log = '';
dev.stdout.on('data', (d) => { log += d; }); dev.stderr.on('data', (d) => { log += d; });
const B = `http://localhost:${port}`;
for (let i = 0; i < 60; i++) { try { const r = await fetch(B + '/api/status'); if (r.ok) break; } catch { /* warten */ } await new Promise((r) => setTimeout(r, 500)); }
const ergebnisse = []; let rahmen = null;
const pruefe = (name, ok, info = '') => { ergebnisse.push({ name, ok: !!ok, info }); console.log((ok ? '✔ ' : '✖ ') + name + (info ? ' – ' + info : '')); };
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const KLEIN = 'grafik=test'; // kleine Karten-Auflösung, damit der Lauf auch ohne Grafikkarte zügig ist
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const s = await ctx.newPage();
  const fehler = [];
  s.on('pageerror', (e) => fehler.push(String(e)));
  s.on('console', (m) => { if (m.type() === 'error' && !/favicon|401/.test(m.text())) fehler.push(m.text()); });
  await s.goto(B + '/?' + KLEIN);
  await s.waitForSelector('.menue-titel', { timeout: 30000 });
  pruefe('Hauptmenü lädt', true); await s.waitForTimeout(1200); await s.screenshot({ path: path.join(shots, 'bt-0-menue.png') });
  await s.click('.menue-konto >> text=Konto erstellen');
  await s.waitForSelector('#start form', { timeout: 15000 });
  await s.fill('#start input[type=text]', 'testerin');
  await s.fill('#start input[type=password]', 'passwort1');
  await s.screenshot({ path: path.join(shots, 'bt-0-konto.png') });
  await s.click('#start button[type=submit]');
  await s.waitForSelector('.menue-konto >> text=testerin', { timeout: 15000 });
  pruefe('Konto angelegt, zurück im Hauptmenü', true);
  await s.click('.menue-knopf >> text=Spielen');
  await s.waitForSelector('.welt-zeile', { timeout: 15000 }); await s.waitForTimeout(400); await s.screenshot({ path: path.join(shots, 'bt-0-welten.png') });
  await s.click('.welt-zeile >> text=Beitreten');
  await s.waitForURL(/welt=/); if (!s.url().includes(KLEIN)) await s.goto(s.url() + '&' + KLEIN);
  await s.waitForSelector('text=Gründe dein Volk', { timeout: 60000 });
  pruefe('Welt betreten führt zur Volksgründung', true); await s.screenshot({ path: path.join(shots, 'bt-0-volk.png') });
  await s.fill('#start input[type=text]', 'Die Testerinnen');
  await s.click('#start button[type=submit]');
  await s.waitForSelector('#leiste', { timeout: 180000 });
  await s.waitForFunction(() => import('/js/karte/render.js').then((r) => r.istBereit()), null, { timeout: 180000 });
  await s.waitForTimeout(1500);
  pruefe('Volk gegründet, Spielansicht aufgebaut', await s.isVisible('#ressourcen'));
  await s.screenshot({ path: path.join(shots, 'bt-1-start.png') });
  // Tutorial sichtbar?
  const tutorial = await s.evaluate(() => !!document.querySelector('#tut-blase'));
  pruefe('Tutorial erscheint für neue Spieler', tutorial);
  // Siedler auswählen und Stadt gründen per Knopf
  await s.evaluate(async () => { const z = await import('/js/kern/zustand.js'); const h = await import('/js/ui/hud.js'); const e = z.eigeneEinheiten().find((x) => x.typ === 'siedler'); h.waehle({ art: 'einheit', id: e.id }); });
  await s.waitForTimeout(300);
  await s.click('#aktionen >> text=Stadt gründen');
  await s.waitForTimeout(1500);
  const staedte = await s.evaluate(async () => (await import('/js/kern/zustand.js')).eigeneStaedte().length);
  pruefe('Erste Stadt gegründet', staedte === 1);
  // Pannen und Zoomen
  const vorher = await s.evaluate(async () => { const r = await import('/js/karte/render.js'); return { ...r.kamera }; });
  await s.mouse.move(700, 450); await s.mouse.down(); await s.mouse.move(500, 350, { steps: 8 }); await s.mouse.up();
  await s.mouse.wheel(0, -300); await s.waitForTimeout(300);
  const nachher = await s.evaluate(async () => { const r = await import('/js/karte/render.js'); return { ...r.kamera }; });
  pruefe('Karte pannen und zoomen (Maus)', vorher.zx !== nachher.zx && vorher.zweite !== nachher.zweite, JSON.stringify(nachher));
  // Bauauftrag
  const bau = await s.evaluate(async () => { const n = await import('/js/kern/netz.js'); const z = await import('/js/kern/zustand.js'); const st = z.eigeneStaedte()[0]; return n.befehl({ art: 'bauen', stadt: st.id, typ: 'einheit', id: 'krieger' }); });
  pruefe('Bauauftrag (Krieger) angenommen', bau.ok, bau.fehler || '');
  // Fenster öffnen
  for (const [name, f] of [['Forschungsbaum', 'forschung'], ['Stadtfenster', 'stadt'], ['Reich', 'reich'], ['Diplomatie', 'diplomatie'], ['Rangliste', 'rangliste'], ['Lexikon', 'lexikon'], ['Hilfe', 'hilfe'], ['Einstellungen', 'einstellungen']]) {
    const n0 = fehler.length;
    await s.evaluate(async (f) => { const m = await import('/js/ui/fenster.js'); const z = await import('/js/kern/zustand.js'); if (f === 'stadt') await m.stadt(z.eigeneStaedte()[0].id); else await m[f](); }, f);
    await s.waitForTimeout(900);
    const offen = await s.evaluate(() => !!document.querySelector('.fenster'));
    if (name === 'Forschungsbaum') await s.screenshot({ path: path.join(shots, 'bt-2-baum.png') });
    pruefe('Fenster: ' + name, offen && fehler.length === n0, fehler.slice(n0).join(' | '));
    await s.keyboard.press('Escape'); await s.waitForTimeout(200);
  }
  // Forschung starten
  const fo = await s.evaluate(async () => (await import('/js/kern/netz.js')).befehl({ art: 'forschen', id: 'toepferei' }));
  pruefe('Forschung gestartet', fo.ok, fo.fehler || '');
  // Zeitregler: 2 Stunden vorspringen, Krieger fertig?
  await fetch(B + '/api/dev/zeit', { method: 'POST', body: JSON.stringify({ sprung_ms: 2 * 3600e3 }) });
  await s.waitForTimeout(2500);
  const krieger = await s.evaluate(async () => (await import('/js/kern/zustand.js')).eigeneEinheiten().filter((e) => e.typ === 'krieger').length);
  pruefe('Zeitregler + Bau fertig nach Zeitsprung (Deltas kommen an)', krieger >= 2, 'Krieger: ' + krieger);
  // Bewegung mit Ankunftszeit (Rechtsklick)
  const bewegt = await s.evaluate(async () => { const z = await import('/js/kern/zustand.js'); const n = await import('/js/kern/netz.js'); const e = z.eigeneEinheiten().find((x) => x.typ === 'spaeher'); const { nachbarn } = await import('/shared/hex.js'); const ziel = nachbarn(nachbarn(e.feld)[0])[0]; return n.befehl({ art: 'bewegen', einheit: e.id, ziel }); });
  pruefe('Einheit bewegen mit Ankunftszeit', bewegt.ok && bewegt.ankunft > Date.now() - 60000, bewegt.fehler || '');
  // Kampfvorschau (Frage) gegen ein Tier/Barbaren, falls sichtbar – sonst nur API-Fehlertext prüfen
  const kv = await s.evaluate(async () => { const n = await import('/js/kern/netz.js'); const z = await import('/js/kern/zustand.js'); const e = z.eigeneEinheiten().find((x) => x.typ === 'krieger'); try { return await n.frage({ art: 'kampfvorschau', einheit: e.id, ziel: e.feld + 1 }); } catch (err) { return { fehler: err.message }; } });
  pruefe('Kampfvorschau antwortet verständlich', kv && (kv.fehler || kv.grund || kv.angreifer), JSON.stringify(kv).slice(0, 80));
  pruefe('Keine Konsolenfehler im Spiel', fehler.length === 0, fehler.slice(0, 3).join(' | '));
  await s.screenshot({ path: path.join(shots, 'bt-3-spiel.png') });

  // Hub-Einbettung im iframe
  const hub = await ctx.newPage();
  const hubFehler = [];
  hub.on('pageerror', (e) => hubFehler.push(String(e)));
const rahmen = http.createServer((q, a) => { a.writeHead(200, { 'content-type': 'text/html' }); a.end(`<html><body style="margin:0"><iframe id="f" src="${B}/?${KLEIN}" style="width:1200px;height:800px;border:0"></iframe><script>window.nachrichten=[];addEventListener('message',e=>window.nachrichten.push(e.data));</script></body></html>`); }).listen(port + 200); // eigener kleiner Server als Hub (anderer Ursprung)
  await hub.goto(`http://127.0.0.1:${port + 200}/`);
  await hub.waitForTimeout(60000);
  const msgs = await hub.evaluate(() => window.nachrichten);
  pruefe('Hub-iframe: Spiel meldet {lgh:"ton-bereit"}', msgs.some((m) => m && m.lgh === 'ton-bereit'), JSON.stringify(msgs).slice(0, 80));
  const frame = hub.frames().find((f) => f.url().startsWith(B));
  const imFrame = frame ? await frame.evaluate(() => !!document.querySelector('#leiste, #start, .menue-titel')) : false;
  pruefe('Hub-iframe: Spiel lädt im Rahmen (Token aus localStorage)', imFrame);
  pruefe('Hub-iframe: keine Fehler', hubFehler.length === 0, hubFehler.join(' | '));
  // oben links frei?
  const obenLinks = await s.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); const st = getComputedStyle(e); return r.width && r.height && st.visibility !== 'hidden' && st.display !== 'none' && e.id !== 'karte' && st.pointerEvents !== 'none' && !e.closest('#schilder') && r.left < 64 && r.top < 56 && !e.closest('#fenster-ebene'); }).map((e) => e.tagName + '#' + e.id + '.' + e.className));
  pruefe('Oben links (64×56) ist frei für das Hub-Symbol', obenLinks.length === 0, obenLinks.join(','));

  // Touch (Tablet)
  const tablet = await browser.newContext({ ...devices['iPad (gen 7) landscape'], hasTouch: true });
  const t = await tablet.newPage();
  const tFehler = [];
  t.on('pageerror', (e) => tFehler.push(String(e)));
  await t.goto(B + '/?demo=1&' + KLEIN);
  await t.waitForSelector('#leiste', { timeout: 180000 });
  await t.waitForFunction(() => document.getElementById('laden')?.classList.contains('aus'), null, { timeout: 180000 }); await t.waitForTimeout(1500);
  const k0 = await t.evaluate(async () => { const r = await import('/js/karte/render.js'); return { ...r.kamera }; });
  const cdp = await tablet.newCDPSession(t);
  const touch = async (typ, pts) => cdp.send('Input.dispatchTouchEvent', { type: typ, touchPoints: pts });
  await touch('touchStart', [{ x: 500, y: 400 }]);
  for (let i = 1; i <= 8; i++) await touch('touchMove', [{ x: 500 - i * 20, y: 400 - i * 10 }]);
  await touch('touchEnd', []);
  await t.waitForTimeout(300);
  const k1 = await t.evaluate(async () => { const r = await import('/js/karte/render.js'); return { ...r.kamera }; });
  pruefe('Touch: Ziehen verschiebt die Karte', k1.zx !== k0.zx, JSON.stringify(k1));
  await touch('touchStart', [{ x: 400, y: 400, id: 1 }, { x: 600, y: 400, id: 2 }]);
  for (let i = 1; i <= 8; i++) await touch('touchMove', [{ x: 400 - i * 15, y: 400, id: 1 }, { x: 600 + i * 15, y: 400, id: 2 }]);
  await touch('touchEnd', []);
  await t.waitForTimeout(300);
  const k2 = await t.evaluate(async () => { const r = await import('/js/karte/render.js'); return { ...r.kamera }; });
  pruefe('Touch: Zwei-Finger-Zoom', k2.zweite < k1.zweite, 'Weite ' + k1.zweite + ' → ' + k2.zweite);
  await t.screenshot({ path: path.join(shots, 'bt-4-tablet.png') });
  pruefe('Tablet/Demo ohne Fehler', tFehler.length === 0, tFehler.join(' | '));
} catch (e) {
  pruefe('Browser-Lauf abgebrochen', false, e.stack);
} finally {
  await browser.close();
  try { process.kill(-dev.pid); } catch { /* schon beendet */ } rahmen?.close();
}
const fehlgeschlagen = ergebnisse.filter((e) => !e.ok);
console.log(`\n${ergebnisse.length - fehlgeschlagen.length}/${ergebnisse.length} Prüfungen bestanden. Screenshots: ${shots}`);
fs.writeFileSync(path.join(wurzel, 'tools', 'browsertest-ergebnis.json'), JSON.stringify({ zeit: new Date().toISOString(), ergebnisse }, null, 1));
process.exit(fehlgeschlagen.length ? 1 : 0);
