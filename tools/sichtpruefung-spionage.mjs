// Sichtprüfung für Spionage und Korps: startet wrangler dev, gründet ein Volk, setzt im Client einen Korps-Verband,
// eine Armee und einen Spion (Horchposten) in die Ansicht und macht Bildschirmfotos. Prüft auf Konsolenfehler.
// Aufruf: SHOTS=ordner node tools/sichtpruefung-spionage.mjs
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
const wurzel = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const port = 8890 + Math.floor(Math.random() * 100);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'volk-sp-'));
const shots = process.env.SHOTS || tmp;
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(port), '--var', 'ZEITFAKTOR_ERLAUBT:1', '--persist-to', tmp], { cwd: wurzel, stdio: ['ignore', 'pipe', 'pipe'] });
const B = `http://localhost:${port}`;
for (let i = 0; i < 80; i++) { try { const r = await fetch(B + '/api/status'); if (r.ok) break; } catch { /* warten */ } await new Promise((r) => setTimeout(r, 500)); }
const browser = await chromium.launch();
let ok = true;
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const s = await ctx.newPage();
  const fehler = [];
  s.on('pageerror', (e) => fehler.push(String(e)));
  s.on('console', (m) => { if (m.type() === 'error' && !/favicon|401/.test(m.text())) fehler.push(m.text()); });
  await s.goto(B + '/');
  await s.waitForSelector('#start form', { timeout: 20000 });
  await s.click('text=Neues Konto');
  await s.fill('#start input[type=text]', 'spionin');
  await s.fill('#start input[type=password]', 'passwort1');
  await s.click('#start button[type=submit]');
  await s.waitForSelector('text=Gründe dein Volk', { timeout: 20000 });
  await s.fill('#start input[type=text]', 'Die Schatten');
  await s.click('#start button[type=submit]');
  await s.waitForSelector('#leiste', { timeout: 30000 });
  await s.waitForTimeout(2000);
  // Tutorial und Fenster schließen
  await s.keyboard.press('Escape'); await s.waitForTimeout(300); await s.keyboard.press('Escape');
  // Stadt gründen (echter Befehl), damit Horchposten und Gegenspionage an Städten zu sehen sind
  await s.evaluate(async () => {
    const zs = await import('/js/kern/zustand.js'); const netz = await import('/js/kern/netz.js');
    const sied = Object.values(zs.Z.ansicht.einheiten).find((e) => e.volk === zs.Z.volk && e.typ === 'siedler');
    if (sied) await netz.befehl({ art: 'stadt_gruenden', einheit: sied.id });
  });
  await s.waitForTimeout(1500);
  // Ansicht im Client erweitern
  const info = await s.evaluate(async () => {
    const zs = await import('/js/kern/zustand.js');
    const hud = await import('/js/ui/hud.js');
    const r = await import('/js/karte/render.js');
    const Z = zs.Z, a = Z.ansicht;
    const eigene = Object.values(a.einheiten).filter((e) => e.volk === Z.volk);
    const basis = eigene.find((e) => e.typ !== 'siedler') || eigene[0];
    const st = Object.values(a.staedte).find((x) => x.volk === Z.volk);
    const f0 = st ? st.feld : basis.feld;
    const { nachbarn } = await import('/shared/hex.js');
    const n = nachbarn(f0);
    a.du.formation_max = 2;
    a.du.spione = { kapazitaet: 2, anzahl: 1 };
    a.einheiten[90001] = { id: 90001, volk: Z.volk, typ: 'musketier', feld: n[0], hp: 100, modus: 'wach', formation: 1, bef: ['b_test'], stufe: 2, ep: 3, ep_max: 30, baum: 'nahkampf', sicht: 2 };
    a.einheiten[90002] = { id: 90002, volk: Z.volk, typ: 'kuerassier', feld: n[2], hp: 64, modus: 'wach', formation: 2, stufe: 1, ep: 0, ep_max: 15, baum: 'reiter', sicht: 2 };
    a.einheiten[90003] = { id: 90003, volk: Z.volk, typ: 'musketier', feld: n[1], hp: 100, modus: 'wach', stufe: 1, ep: 0, ep_max: 15, baum: 'nahkampf', sicht: 2 };
    a.einheiten[90004] = { id: 90004, volk: Z.volk, typ: 'spion', feld: n[4], hp: 100, modus: 'wach', spion_rang: 1, sicht: 2 };
    // fremde Stadt mit Horchposten (Kopie der eigenen Stadt verschoben)
    if (st) {
      a.einheiten[90005] = { id: 90005, volk: Z.volk, typ: 'spion', feld: st.feld, hp: 100, modus: 'wach', in: -1, spion_rang: 2, spion: { phase: 'vor_ort', stadt: st.id, um: null }, missionen: [] };
      // fremde Stadt (Attrappe) mit Horchposten und laufender Mission
      const fremd = Object.values(a.voelker).find((x) => x.id !== Z.volk && (x.art === 'ki' || x.art === 'spieler'));
      if (fremd) {
        const ff = n[3];
        a.staedte[90010] = { id: 90010, volk: fremd.id, name: 'Nebelburg', feld: nachbarn(nachbarn(ff)[3])[3], bev: 7, hauptstadt: false, mauer: 1, zeitalter: 3, hp: 180, maxhp: 200, staerke: 31, glauben: {}, horchposten: { bau: [{ art: 'einheit', id: 'musketier', fertig_um: Date.now() + 3600e3 }], staerke: 31, hp: 180, garnison: 'pikenier', unruhe_bis: 0 } };
        a.einheiten[90006] = { id: 90006, volk: Z.volk, typ: 'spion', feld: a.staedte[90010].feld, hp: 100, modus: 'wach', in: -1, spion_rang: 0, spion: { phase: 'vor_ort', stadt: 90010, um: null }, missionen: [{ id: 'gold_abzweigen', chance: 65, dauer: 7200e3, grund: null }, { id: 'forschung_stehlen', chance: 55, dauer: 14400e3, grund: 'Dafür braucht Nebelburg den Distrikt "Campus".' }, { id: 'unruhe', chance: 60, dauer: 10800e3, grund: null }] };
      }
    }
    r.zentriereAuf(f0, true); r.neuZeichnen();
    hud.waehle({ art: 'einheit', id: 90001 });
    return { f0, st: !!st };
  });
  await s.waitForTimeout(800);
  await s.screenshot({ path: path.join(shots, 'korps-auswahl.png') });
  await s.evaluate(async () => { const hud = await import('/js/ui/hud.js'); hud.waehle({ art: 'einheit', id: 90004 }); });
  await s.waitForTimeout(500);
  await s.screenshot({ path: path.join(shots, 'spion-auf-karte.png') });
  // Zielwahl öffnen
  const reise = await s.$('button:has-text("In eine Stadt reisen")');
  if (reise) { await reise.click(); await s.waitForTimeout(500); await s.screenshot({ path: path.join(shots, 'spion-ziel.png') }); await s.keyboard.press('Escape'); }
  else { console.log('✖ Knopf "In eine Stadt reisen" fehlt'); ok = false; }
  await s.evaluate(async () => { const hud = await import('/js/ui/hud.js'); hud.waehle({ art: 'einheit', id: 90005 }); });
  await s.waitForTimeout(400);
  await s.screenshot({ path: path.join(shots, 'spion-verdeckt.png') });
  await s.evaluate(async () => { const hud = await import('/js/ui/hud.js'); hud.waehle({ art: 'einheit', id: 90006 }); });
  await s.waitForTimeout(400);
  await s.screenshot({ path: path.join(shots, 'spion-horchposten.png') });
  await s.evaluate(async () => { const hud = await import('/js/ui/hud.js'); hud.waehle({ art: 'stadt', id: 90010 }); });
  await s.waitForTimeout(400);
  await s.screenshot({ path: path.join(shots, 'stadt-horchposten.png') });
  await s.keyboard.press('F9');
  await s.waitForTimeout(800);
  await s.screenshot({ path: path.join(shots, 'spionagefenster.png') });
  await s.keyboard.press('Escape');
  await s.keyboard.press('F6');
  await s.waitForTimeout(1200);
  await s.screenshot({ path: path.join(shots, 'kulturbaum.png') });
  await s.keyboard.press('Escape');
  console.log(info);
  if (fehler.length) { ok = false; console.log('✖ Konsolenfehler:\n' + fehler.join('\n')); } else console.log('✔ keine Konsolenfehler');
} finally { await browser.close(); dev.kill(); }
console.log('Bilder in ' + shots);
process.exit(ok ? 0 : 1);
