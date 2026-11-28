# Abnahme: Ausbau "Volk 3" (ehrlich)

Stand: `main` (live seit 2026-11-28), zuletzt ergänzt um Spionage, Korps und Armeen, ein neues Religionssymbol und umbenannte Zeitalter (siehe Stufe 15). Direkt im Repo LeifPS/volk statt in einem neuen Repo `volk3` (auf Wunsch). Alle Zahlen unten sind tatsächlich gelaufen (macOS, Node 24, Chromium über Playwright, `wrangler dev` lokal).

## Was fertig ist
| Stufe | Inhalt |
|---|---|
| 0–1 | Versionierte Migration der Live-Welt (Zustand 1 → 6), Konsistenzprüfung, Versionsabgleich Client/Server |
| 2–3 | Vier neue Zeitalter (KI, Fusion, Weltraum, Sterne): 331 Forschungen insgesamt, 138 Einheiten, 107 Gebäude, 12 Weltwunder, neue Rohstoffe, Musik |
| 4 | Weltraum-Ebene (Mond, Mars, Eismond, Asteroiden), Start und Landung, Kolonien, Weltraum-Verbesserungen |
| 5 | 12 Naturwunder, Weltwunder auf eigenen Feldern |
| 6 | Distrikte (8 auf der Erde, 3 im All) mit Stufen, Nachbarschaft, Ausrichtung, Plündern, 5 Traditionen |
| 7 | Kulturbaum: 120 Civics, 8 Regierungen, 60 Politikkarten, Regierungsfenster |
| 8 | Religion: Glaube, 12 Pantheons, 8 Religionen, 40 Glaubenssätze, Missionar, Apostel, Glaubenskampf, Inquisition |
| 9 | Eurekas und Inspirationen für alle 451 Forschungen und Civics |
| 10 | Eigene Bannersymbole für alle Einheiten, Banner mit Lebenspunkten, Beförderungssternen, Zustand |
| 11 | Animationen (Einheiten, Kampf, Tod, Verbesserungen, Städte, Wunder) mit Einstellung Voll/Reduziert/Aus |
| 11b | Handel und Diplomatie: Beziehungswert, Handelsabkommen, Embargo, Gesandter, KI-Reaktionen |
| 12 | Grafik-Politur: Handy-Leiste, Farbwelten je Zeitalter, optionaler WebGL-Shader mit Selbstabschaltung |
| 13 | Engine ~40 % schneller, Schreiblast -70 %, Balance (Kulturbaum, Endzeitalter) |
| 14 | Lexikon, Hilfe, README ("Wo liegt was"), diese Abnahme |
| 15 | Nachtrag: Spionage (Spion, verdeckte Reise, Horchposten, Gegenspionage, Gold abzweigen, Forschungspläne stehlen, Industrie sabotieren, Unruhe stiften, Ränge, KI, Fenster F9), Korps und Armeen (Flotte, Armada, Banner mit mehreren Figuren und Winkeln, KI), neues Religionssymbol, Plasmazeitalter und Interstellares Zeitalter |

Einzelheiten und alle Abweichungen: `ENTSCHEIDUNGEN.md`; Stufen: `FORTSCHRITT.md`.

## Was getestet ist
- **`npm test` ohne Mehrspieler:** 144 von 144 bestanden (inkl. Balance-Simulation). Neue Testdateien: `migration`, `zeitalter_neu`, `weltraum`, `naturwunder`, `distrikte`, `civics`, `religion`, `eurekas`, `symbole`, `animation`, `handel_diplomatie`; erweitert: `daten`, `statisch`, `karte`, `regression`, `balance`.
- **Migration der Live-Welt:** gegen einen echten Altstand (`tests/daten/altstand-v1.json`, erzeugt mit dem main-Code fedd000): alle Schritte 1→6, Karten-Hash der Erde unverändert (`cf1bae76`), Konsistenzprüfung leer, ein Spieltag danach ohne Fehler, Neustart aus dem Speicher ergibt denselben Zustand. Das unabhängige Review hat zusätzlich einen erweiterten Altstand geprüft (Wunder in allen Zuständen, verladene Einheiten, Route zur KI, Spieler ohne Stadt): ohne Befund.
- **Mehrspieler-Simulation** (`node --test tests/mehrspieler.test.mjs`, 4 Bot-Spieler über den echten Server-Code + KI + Stadtstaaten + Barbaren, 14 Tage, nachts 2 offline): bestanden, keine Engine-Fehler, Konsistenzprüfung leer. Last: ~10 900 Alarme/Tag, ~17 100 geschriebene Zeilen/Tag, ~10 900 Anfragen/Tag, 177 Zeilen im Speicher (Free-Plan: je 100 000 pro Tag). Laufzeit 44 min.
- **Browser** (`npm run browsertest` gegen `wrangler dev`): 27 von 27 (Registrierung bis Stadt, alle Fenster, Zeitsprung mit Deltas, Bewegung, Kampfvorschau, keine Konsolenfehler, Hub-iframe, Touch). Ein Lauf unter voller Rechnerlast brach am Zeitlimit der Registrierung ab, ohne Last lief alles durch.
- **Sichtprüfung per Screenshot** (Demo, 1600×900, 1300×800 und 390×844): Banner, Animationen, Kampfeffekte, Shader an/aus, Handy-Leiste, Forschungs- und Kulturbaum mit Eurekas, Diplomatie mit Beziehung, Lexikon, Hilfe.
- **Unabhängiges Review** des ganzen Branches durch einen separaten Prüf-Agenten: 4 Befunde (einer schwer: Sichern bei Hibernation), alle behoben und mit Regressionstests abgesichert (siehe ENTSCHEIDUNGEN, letzter Abschnitt).

## Stufe 15 (Spionage, Korps und Armeen): getestet am 2026-11-29
- **Schnelle Tests** (`npm test` ohne Mehrspieler und Balance): 161 von 161, darunter neu `tests/spionage.test.mjs` (10) und `tests/korps.test.mjs` (7) sowie ein Altstand-Test in `tests/migration.test.mjs` (Kapazität und Verbände ergeben sich ohne Migrationsschritt).
- **Balance-Simulation:** bestanden. **Mehrspieler-Simulation** (4 Bots, 14 Tage, KI mit Spionen und Verbänden): bestanden, 10 549 Alarme/Tag, 16 914 geschriebene Zeilen/Tag, 177 Zeilen gesamt (vorher 10 820 / 17 013 / 179).
- **Browser:** 27 von 27; dazu `tools/sichtpruefung-spionage.mjs` (Korps-Banner, Spion auf der Karte, Zielwahl, Horchposten, Stadtmarken, Spionagefenster, Kulturbaum) ohne Konsolenfehler. Diese Prüfung fand einen echten Fehler im Zielwahl-Fenster, der behoben ist.
- **KI-Simulation** (5 KI-Völker, 4 Tage): rund 3 Missionen je KI und Tag, rund 9 Verbände je KI, keine Fehler.
- **Nicht getestet:** Spionage zwischen zwei echten Spielern von Hand; das Gleichgewicht der Missionen (Goldmenge, Chancen) ist geschätzt und sollte im Spiel beobachtet werden.

## Gemessene Zahlen
- **Dauer je Zeitalter** (Balance-Bot, `node tools/balance-sim.mjs 70`): Antike 0,3 · Klassik 0,5 · Mittelalter 1,2 · Renaissance 1,3 · Industrie 1,5 · Moderne 3,5 · Atomzeit 3,0 · KI 3,3 · Fusion 7,0 · Weltraum 5,5 · Sterne 8,0 Tage. Ganzer Baum nach 35 Tagen, die vier neuen Zeitalter zusammen knapp 24 Tage (Ziel 3 bis 5 Wochen). Ein normaler Spieler braucht länger als der Bot.
- **Last** (Mehrspieler-Simulation): siehe oben; vor Stufe 13 waren es ~57 000 geschriebene Zeilen pro Tag.
- **Engine:** 4 simulierte Tage mit 4 Bots in 19 s statt 33 s.
- **Zeichenzeit** (Headless-Chrome, Demo): 4 bis 13 ms je Bild bei 390×844 (DPR 3) und 1600×900.

## Was NICHT getestet ist
- **Kein echtes Deployment** des Branches. Die Migration ist mit dem Altstand getestet, aber nicht mit dem aktuellen Live-Stand; der kann Dinge enthalten, die im Altstand fehlen. Empfehlung siehe unten.
- **Kein echtes Handy, kein Safari:** Handy-Ansicht nur im Chromium-Profil (390 px). Ob die WebGL-Nachbearbeitung auf einem iPhone flüssig läuft, ist ungeprüft; sie ist auf Touch-Geräten deshalb standardmäßig aus und schaltet sich bei mehr als 28 ms je Bild selbst ab.
- **Musik der neuen Zeitalter** nur technisch geprüft, nicht angehört.
- **Kein Durchspielen von Hand** in die neuen Zeitalter; das Weltall, die Religion, der Kulturbaum und die Diplomatie wurden über Tests, Demo und Bots geprüft.
- **Die Eureka-Bedingungen** sind per Datentest auf Erreichbarkeit geprüft (keine verlangt etwas, das erst sie selbst freischaltet), aber nicht jede einzeln im Spiel ausgelöst.

## Abweichungen vom Auftrag (Kurzfassung, Details in ENTSCHEIDUNGEN.md)
- Direkt im Repo `volk` statt `volk3`, mit **Migration der Live-Welt** statt Neustart.
- Von den Tiefensystemen (5b) nur **Handel und Diplomatie**; Zufriedenheit/Wohnraum, Ereignisse/Klima und Versorgung/Kriegsmüdigkeit entfallen auf Wunsch.
- Symbole in `public/js/grafik/einheiten_symbole.js` (13×13) statt `public/client/symbole.js` (den Ordner gibt es im Repo nicht).
- Eureka-Daten in einer eigenen Datei `daten/eurekas.js`, als Feld `eureka` an Forschung und Civic gehängt.
- Verehrungs-Gebäude der Religion wirken direkt statt als eigene Bauten.

## Offene Punkte und Risiken
- **Erster Start nach dem Deploy:** Die Live-Welt wird beim ersten Laden migriert (Schritte 1→6). Das ist getestet, aber ein Fehler dort träfe alle. Empfehlung: Vor dem Merge den aktuellen Live-Stand exportieren (Admin-Statistik bzw. ein Backup der Durable-Object-Daten) und lokal mit `wrangler dev` laden; sonst nach dem Deploy sofort einloggen und prüfen.
- **Tempo:** Die Endzeitalter sind auf einen guten Bot abgestimmt; echte Spieler mit vielen Eurekas könnten schneller sein. Stellschraube: `ZEIT_TEMPO` in `public/shared/regeln.js`.
- **Kulturbaum in der Antike** liegt systembedingt hinter der sehr schnellen Forschung.
- **Alarme:** ~10 800 pro Tag, solange Spieler verbunden sind; ohne Verbindung höchstens alle 30 Minuten. Bei 8 Spielern, die ständig online sind, steigt die Zahl; die Grenze von 100 000 Anfragen pro Tag ist weit weg.

## Veröffentlichen (Cloudflare)
Da der Ausbau im Repo `volk` liegt, ist kein neues Worker-Projekt nötig; das bestehende Cloudflare-Workers-Builds-Projekt deployt `main` wie bisher nach https://volk.leifps.workers.dev.
1. Branch prüfen: `git checkout volk3-ausbau && npm install && npm test` (ohne Mehrspieler etwa 5 Minuten).
2. Optional lokal ansehen: `npm run dev` → http://localhost:8787, oder die Demo `/?demo=1&zeitalter=0..10`.
3. Mergen: `git checkout main && git merge --ff-only volk3-ausbau && git push origin main`. Cloudflare baut und deployt automatisch; die Klasse `Welt` ist unverändert, es braucht keine neuen Migrations-Tags in `wrangler.jsonc`.
4. Nach dem Deploy: einloggen. Clients mit alter Version laden von selbst neu (Versionsabgleich). In der Admin-Statistik (`ADMIN_TOKEN=… node tools/admin.mjs statistik`) prüfen, ob Fehler protokolliert wurden.

# Erste Fassung (Volk 2, zur Einordnung)

Stand: Ende der ersten Fassung. Alle Ergebnisse unten sind tatsächlich gelaufen (macOS, Node 24, Chromium 134 über Playwright 1.51, `wrangler dev` 4.x lokal).

### Automatische Tests (`npm test`): 56 von 56 bestanden

| Datei | Was | Ergebnis |
|---|---|---|
| `tests/daten.test.mjs` | Mindestanzahlen (242 Forschungen, 96 Einheiten, 79 Gebäude, 8 Wunder, 91 Beförderungen, 46 Rohstoffe, 23 Gelände, 28 Verbesserungsketten, 5 KI, 12 Stadtstaaten), eindeutige IDs, alle Querverweise, keine Zyklen, alles erreichbar, jede Einheit/Gebäude/Wunder/Verbesserung/Option/strat. Rohstoff freischaltbar, jeder Rohstoff hat einen Zweck, Dauern im Zeitalterbereich und monoton | bestanden |
| `tests/karte.test.mjs` | Karte deterministisch (Hash in zweitem Prozess gleich), keine engine-abhängigen Math-Funktionen (Safari = V8), 45 % Land, mehrere Kontinente und Inseln, alle Gelände (inkl. Seen, Flüsse), alle Rohstoffe mehrfach, genug Startplätze mit Platz, Hex-Geometrie | bestanden |
| `tests/kampf.test.mjs` | Schadensformel gegen Beispielrechnungen, Neulingsschutz, Krieg nur gegen Online-Spieler, Waffenruhe nach 30 min offline, 10 min Schonfrist, Frieden nur per Angebot + Annahme, automatischer Friedensvorschlag nach 12 h (beide müssen zustimmen), Nahkampf beidseitig, Abklingzeit, Erfahrung, Fernkampf ohne Gegenschaden, Stadt erobern (gehört dem Eroberer, ist zerstört), KI/Barbaren erobern nie Spielerstädte, Offline-Schutz gegen Barbaren/Raubtiere, Heilung Stadt > Gebiet, Stapelregel mit Platztausch, Atomwaffe nur mit Forschung und nicht gegen geschützte Ziele | bestanden |
| `tests/zeit.test.mjs` | Bau, Forschung, Marsch, Wachstum mit simulierter Uhr in richtiger Reihenfolge; Speichern/Laden ändert nichts am Ablauf; nächstes Ereignis korrekt; Weltquerung 8–16 h; eine Woche mit vielen gleichzeitigen Befehlen ohne Fehler | bestanden |
| `tests/server.test.mjs` | Konten (Registrierung, Login, falsches Passwort, Rate-Limit, Namenskollision, nur Hash gespeichert, Sitzung läuft ab), Admin nur mit ADMIN_TOKEN (Reset, Sperren), Zeitregler ohne Dev-Variable aus, Server-Autorität mit absichtlich falschen Nachrichten (fremde Einheiten, fremde Städte, außerhalb der Grenzen bauen, ohne Forschung bauen, Kosten umgehen, unbekannte/Prototype-Befehle, Forschung überspringen, nur Sichtbares in der Ansicht, Fragen zu fremden Einheiten), Neustart aus dem Speicher, Deltas kleiner als Vollansicht | bestanden |
| `tests/balance.test.mjs` | Balance-Simulation (siehe unten) mit Grenzwerten | bestanden |
| `tests/mehrspieler.test.mjs` | 4 Bot-Spieler über den echten Server-Code + KI + Stadtstaaten + Barbaren, 14 simulierte Tage, Alarme wie im Durable Object, nachts 2 Spieler offline: keine Engine-Fehler, Stapelregel nie verletzt, Besitz konsistent, keine negativen Bestände, Lastgrenzen | bestanden |
| `tests/statisch.test.mjs` | Jede Einheit/Gebäude/Wunder/Rohstoff/Verbesserung/Gelände hat ein Sprite, alle benutzten UI-Symbole existieren, keine leeren Sprites, Stadt-Sprites je Zeitalter verschieden, keine zwei Einheiten identisch, alle Verweise in `index.html`, Vorlade-Skript vor dem Spielcode, `wrangler.jsonc` gültig, alle Importpfade existieren | bestanden |

| `tests/regression.test.mjs` | Fehler aus dem unabhängigen Code-Review: Naturereignis übersteht Neustart, Waffenruhe in beide Richtungen, Prototyp-Schlüssel (`constructor`, `__proto__`) als Bau-ID/Kontoname harmlos, Schiffe im eroberten Hafen werden versenkt, automatischer Friedensvorschlag kommt nach Ablauf erneut, zwei Tabs zählen richtig, Stadtplatz-/Wegvorschau verraten nichts Unsichtbares, vorgemerkter Bau startet ohne Sekundentakt | bestanden |

Zusätzlich: `npx wrangler deploy --dry-run` läuft durch (Bindings `WELT` und `ASSETS`).

### Unabhängiges Code-Review
Ein separater Prüf-Agent hat Engine und Server gelesen und 14 Fehler mit Skripten nachgestellt (u. a. ein kritischer: ein laufendes Naturereignis hätte die Welt nach einem Neustart blockiert). Alle 14 sind behoben; die wichtigsten sind als Regressionstests abgesichert, die übrigen wurden mit den Prüfskripten erneut kontrolliert.

### Balance-Simulation (`node tools/balance-sim.mjs 34`)
Ein guter Bot-Spieler (forscht gezielt, baut Wissenschaft, bis 8 Städte) in voller Welt:

| Zeitalter | Dauer (Tage) | Ziel |
|---|---|---|
| Antike | 0,9 | 1 |
| Klassik | 2,0 | 2 |
| Mittelalter | 2,8 | 3 |
| Renaissance | 2,4 | 3 |
| Industrie | 5,3 | 4 |
| Moderne | 7,3 | 6 |
| Atomzeit (bis alles erforscht) | 6,5 | 5 |

Ganzer Baum nach **27,2 Tagen** (Ziel 2–4 Wochen). Unterhalt höchstens 19 % der Einnahmen. KI-Völker bleiben bei höchstens 5 Städten und spätestens in der Moderne. Ein normaler Spieler braucht entsprechend länger.

### Browser-Läufe (`npm run browsertest`): 27 von 27 bestanden
Gegen einen frischen `wrangler dev` mit echtem Durable Object: Startseite lädt, Registrierung → Volk gründen → Spielansicht, Tutorial erscheint, erste Stadt gründen, Karte pannen/zoomen (Maus), Bauauftrag, alle Fenster öffnen ohne Fehler (Forschungsbaum, Stadt, Reich, Diplomatie, Rangliste, Lexikon, Hilfe, Einstellungen), Forschung starten, Test-Zeitregler +2 h → Bau fertig per Delta, Bewegen mit Ankunftszeit, Kampfvorschau, keine Konsolenfehler, **Hub-Einbettung im iframe** (meldet `{lgh:'ton-bereit'}`, Spiel lädt im Rahmen, keine Fehler), oben links 64×56 px frei, **Touch** auf iPad-Profil (Ziehen, Zwei-Finger-Zoom) im Demo-Modus ohne Fehler.

Außerdem wurde jedes Fenster von mir und den Hilfs-Agenten per Screenshot bei 1600×900 und 1024×768 angesehen. Die Sprite-Galerie (`tools/sprite-galerie.html`) wurde für alle Kategorien angesehen.

### Was NICHT getestet wurde
- **Kein echtes Deployment:** Push auf GitHub war in meiner Umgebung nicht erlaubt. Getestet wurde lokal mit `wrangler dev` (workerd), was dem Cloudflare-Laufzeitsystem entspricht, aber nicht mit dem echten Free-Plan, echten Alarmen über Tage oder echter Hibernation über Stunden.
- **Kein echtes iPad/Safari:** Touch nur mit Chromium-Geräteprofil. Die Kartenerzeugung ist aber so geschrieben, dass sie auf jeder Engine bitgleich ist (Test prüft, dass keine nicht-exakten Funktionen benutzt werden).
- **Mehrere echte Menschen gleichzeitig:** nur simuliert (Bots über den echten Server-Code).
- **Musik nicht angehört:** Die Chiptune-Musik wurde technisch geprüft (lädt fehlerfrei, Pegel ohne Übersteuerung, je Zeitalter verschieden). Ob sie gefällt, muss ein Mensch hören.
- **Ein Durchspielen bis in die Moderne von Hand** gab es nicht; dafür die Balance-Simulation mit Bot bis zum Ende des Baums.

### Bekannte Einschränkungen
- Das Gelände lässt sich aus dem Seed ausrechnen (Vorgabe "Client und Server erzeugen identisch"). Alles Dynamische schickt der Server nur, wenn es sichtbar bzw. erkundet ist.
- Transportschiffe laden keine Einheiten; Landeinheiten schiffen sich nach der Forschung selbst ein.
- Keine Wegpunkt-Ketten (dafür Auto-Erkunden, Auto-Arbeiten, Handelsrouten, "Angreifen nach Marsch").
- Leifs Beispiel "wenige Felder in 2 min 20" gilt nur auf Straßen/mit schnellen Einheiten, weil die Weltquerung (1–2 Tage) Vorrang hat.

### Kurzanleitung für Leif
1. `git push origin main` → Cloudflare deployt automatisch.
2. Optional Admin aktivieren: `npx wrangler secret put ADMIN_TOKEN`, dann `ADMIN_TOKEN=… node tools/admin.mjs statistik` (auch `passwort`, `sperren`, `entsperren`, `loeschen`).
3. Hub: `hub-eintrag/ANLEITUNG.md` (Banner mit Gemini nach `banner-prompt.md` erzeugen, Dateien kopieren, JSON-Eintrag, Commit "Großes Update: Volk (Alpha) im Hub").
4. Lokal ausprobieren: `npm install && npm run dev`, dann http://localhost:8787. Demo ohne Server: `/?demo=1&zeitalter=0..6`.
