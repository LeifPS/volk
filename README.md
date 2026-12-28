# Volk

Echtzeit-Multiplayer-Aufbaustrategie mit einer 3D-Welt, für ein paar Freunde und die Familie. Vorbild ist Civilization, aber ohne Runden: Alles läuft in Echtzeit mit Wartezeiten, die Welt läuft weiter, auch wenn niemand online ist.

- Live: https://volk.leifps.workers.dev (ein Push auf `main` deployt per Cloudflare Workers Builds)
- Demo ohne Server und ohne Konto: https://volk.leifps.workers.dev/?demo=1 (Zeitalter wählbar: `?demo=1&zeitalter=5`)

## Aufbau

| Ordner | Inhalt |
|---|---|
| `src/` | Worker (`worker.js`), Durable Object `Welt` (`welt.js`), testbare Server-Logik (`server.js`), Konten (`konten.js`) |
| `public/` | Statische Dateien: `index.html`, `style.css`, Client in `js/`, Schriften |
| `public/shared/` | Gemeinsamer Code für Client und Server: Hex-Geometrie, Zufall, Karte, Regeln/Formeln, Wegsuche, Uhr `jetzt()` |
| `public/shared/daten/` | Alle Spielinhalte als Daten (siehe "Wo liegt was"). Format: `DATENFORMAT.md` |
| `public/shared/engine/` | Die Spiel-Engine (läuft im Durable Object, in den Tests und im Demo-Modus) |
| `public/js/karte/` | Die 3D-Karte (three.js): Gelände, Wasser, Pflanzen, Städte, Einheiten, Licht, Nebel |
| `public/js/grafik/` | Symbole und Vorschaubilder für die Oberfläche |
| `public/daten3d/` | Fertige Modelle (`.bin`, gepackt), Bodentexturen, Titelbild – erzeugt in `werkstatt/` |
| `werkstatt/` | Modell-, Textur- und Symbol-Werkstatt: Python und Node, erzeugt alles in `public/daten3d/` |
| `tests/` | `npm test` (Node-Test-Runner) |
| `tools/` | Balance-Simulation, Admin-Skript, Modell-Ansicht, Artefakt-Bau, Screenshots, Hub-Bilder, Browser-Tests |
| `hub-eintrag/` | Fertiges Paket für den Leif Game Hub (siehe `hub-eintrag/ANLEITUNG.md`) |

## Wo liegt was

Modelle, Texturen, Symbole und Musik entstehen aus Code, die Spielinhalte sind als Daten beschrieben; IDs sind überall die Schlüssel.

**Spielinhalte (Daten)** in `public/shared/daten/`:

| Datei | Inhalt |
|---|---|
| `zeitalter.js` | 11 Zeitalter mit Name, Farbe, Stil-Schlüssel und Satz für die Zeitalter-Meldung |
| `forschung.js` | 331 Forschungen (Spalte, Voraussetzungen, Freischaltungen als Kurzform `e:`/`g:`/`w:`/`v:`/`d:`/`r:`/`o:`/`b:`) |
| `civics.js` | 120 Civics, 8 Regierungen, 60 Politikkarten, Kosten je Spalte |
| `eurekas.js` | eine Eureka-Bedingung je Forschung und Civic (in `index.js` als Feld `eureka` angehängt) |
| `einheiten.js`, `gebaeude.js`, `wunder.js`, `verbesserungen.js`, `rohstoffe.js`, `gelaende.js`, `befoerderungen.js` | Einheiten, Gebäude, Weltwunder (mit Bauplatz-Regeln), Geländeverbesserungen, Rohstoffe, Gelände, Beförderungen |
| `distrikte.js` | Distrikte, Nachbarschaft, Gebäude je Distrikt, Traditionen mit einzigartigen Distrikten |
| `naturwunder.js`, `religion.js`, `diplomatie.js`, `akteure.js` | Naturwunder; Pantheons, Religionen, Glaubenssätze; Beziehungswerte, Handelsabkommen, Embargo, Gesandter; KI-Völker, Stadtstaaten, Barbaren |
| `spionage.js` | Spionage (Kapazität, Reise, Ränge, Abwehr, Missionen) sowie Korps und Armeen (Stufen, Boni) |
| `index.js` | sammelt alles und baut Nachschlage-Tabellen (`EINHEIT`, `FORSCHUNG`, `FREIGESCHALTET_DURCH` …) |

Karte: `public/shared/karte.js` (Erde, deterministisch, Hash festgeschrieben) und `public/shared/weltraumkarte.js` (Weltraum-Ebene); Ebenen-Geometrie in `public/shared/hex.js`.

**Engine** in `public/shared/engine/` (ein Mixin je Bereich): `spiel.js` (Ereignisschleife, Befehle), `wirtschaft.js`, `bau.js`, `forschung.js`, `civics.js`, `eurekas.js`, `einheiten.js`, `kampf.js`, `diplomatie.js`, `beziehungen.js`, `spionage.js` (Spione, Missionen, Gegenspionage), `korps.js` (Korps und Armeen), `religion.js`, `distrikte.js`, `naturwunder.js`, `wunderplatz.js`, `weltraum.js`, `akteure.js` (KI, Barbaren, Tiere), `ansicht.js` (was ein Spieler sieht), `migration.js` (Versionsschritte für die Live-Welt), `pruefung.js` (Konsistenzprüfung).

**Karte (3D)** in `public/js/karte/` (three.js, WebGL2; ein Feld ist 1 Einheit im Umkreis, y zeigt nach oben):

| Datei | Inhalt |
|---|---|
| `render.js` | Hauptschleife, Sicht, Tageszeit und Wetter, Grafikstufen, automatische Anpassung bei Ruckeln (`AUTO`) |
| `hoehe.js` | Höhenkarte auf der Grafikkarte aus den Geländedaten (Form je Gelände in `FORM`), Täler für Flüsse, Plätze für Städte, `hoeheBei(x, z)` |
| `gelaende.js`, `wasser.js`, `raum.js` | Boden mit gemischten Texturen, Fels, Schnee, Lava; Meer mit Wellen und Brandung; Himmelskörper der Weltraumkarte |
| `natur.js` | Bäume, Büsche, Steine je Gelände (`REGELN`) und zusammenhängende Haine (`GRUPPEN`) |
| `bauten.js`, `wege.js`, `marken.js` | Städte, Distrikte, Wunder, Verbesserungen, Rohstoffe, Tiere; Straßen bis Magnetbahn; Grenzen, Auswahl, Reichweiten |
| `einheiten.js`, `bewegung.js`, `figuren_daten.js`, `laufweg.js` | Trupps, Gehen und Kämpfen; Skelett-Bewegungen; welche Figuren zu welcher Einheit gehören und womit sie schießen |
| `effekte.js` | Rauch, Geschosse, Einschläge, Atompilz, Regen, Stadtlichter bei Nacht; meldet Kampfgeräusche an den Ton |
| `modelle.js` | lädt die gepackten Modelle, Materialien (Holz, Ziegel, Stoff in Volksfarbe, Laub …), Instanzen |
| `licht.js`, `nachbearbeitung.js`, `nebel.js` | Sonne je Tageszeit, Schatten; Verschattung, Leuchten, Farben, Pergament mit Tuschezeichnungen für Unerforschtes |
| `kamera.js`, `schilder.js`, `feldzeichen.js` | Kamera; Schilder über Städten und Einheiten; Rohstoffmarken und Erträge auf den Feldern |

**Werkstatt** in `werkstatt/`: `form.py` (Bausteine), `natur.py`, `tiere.py`, `figuren.py`, `einheiten.py`, `flotte.py`, `staedte.py`, `bauten.py`, `felder.py`, `wunder.py` erzeugen die Modelle; `berg.py` und `erosion.c` das Gebirge, `texturen.py` und `pergament.py` die Bilder; `symbole/` die Oberflächen-Symbole (Zuordnung in `zuordnung.mjs`, danach `node werkstatt/symbole/bauen.mjs`). Die Zeichen stammen von game-icons.net (CC BY 3.0, im Spiel unter „Mitwirkende“ genannt), einige sind eigene.

**Ton:** `public/js/audio.js` komponiert je Zeitalter ein Thema, `klang.js` erzeugt dazu Streicher, Bläser, Harfe, Klavier, Schlagwerk, Konzertsaal und die Geräusche der Landschaft; `umgebung.js` hört, was gerade im Bild ist.

**Zeitalter-Stile:** Städte über den Stil-Schlüssel aus `zeitalter.js` in `werkstatt/staedte.py` (`stadt0.bin` … `stadt10.bin`).

**Oberfläche** in `public/js/ui/`: `hud.js` (Leiste, Einheiten-Aktionen, Minikarte), `stadt.js`, `forschungsbaum.js` (Forschungs- und Kulturbaum), `regierung.js`, `religion.js`, `spionage.js` (Spionagefenster F9, Spion- und Korps-Knöpfe), `diplomatie.js`, `reich.js`, `lexikon.js`, `hilfe.js`, `einstellungen.js`, `feldtip.js` (Erklärung zum Feld unter der Maus); Aussehen in `public/style.css` (Grundlage, HUD) und `public/fenster.css` (Fenster, Menü, Filme); alle Texte in `public/js/texte.js`.

Wichtige Dokumente: `ENTSCHEIDUNGEN.md` (alle Entscheidungen und die Lastabschätzung), `ABNAHME.md` (was wie getestet ist), `FORTSCHRITT.md`.

## Lokal starten

```
npm install
npm run dev          # wrangler dev auf http://localhost:8787, mit Test-Zeitregler
npm test             # alle Tests (Karte, Daten, Kampf, Zeit, Server, Balance, Mehrspieler)
npm run balance      # Balance-Simulation (druckt Tabellen)
npm run browsertest  # Browser-Läufe mit Playwright gegen wrangler dev
```

Modelle ansehen: einen statischen Server im Repo-Ordner starten und `tools/modelle3d.html` öffnen (alle Modelle) oder `tools/karte3d.html` (leere Karte zum Ausprobieren). Der Zusatz `?grafik=test` macht die Karte klein und schnell, dann zeichnet sie aber nur auf Zuruf.

**Vorschau ohne Server:** `node tools/artefakt.mjs <ordner>` baut das ganze Spiel als reine Dateien (`js/lokal.js` führt die echte Engine im Browser aus, speichert im Browser und hat Tempo-Knöpfe). So liegt es als Claude-Artefakt „Volk 3D“.

## Zeit und der Test-Zeitregler

Jede Zeitabfrage läuft über `jetzt()` in `public/shared/uhr.js`. Tests setzen eine simulierte Uhr (`simulierteUhr()`), damit Stunden und Tage in Sekunden durchlaufen.

Für Browser-Tests gibt es einen **Test-Zeitregler**, der **nur lokal** funktioniert: `npm run dev` startet `wrangler dev --var ZEITFAKTOR_ERLAUBT:1`. Dann gilt:

```
curl -X POST localhost:8787/api/dev/zeit -d '{"faktor":60}'          # Spielzeit läuft 60-mal schneller
curl -X POST localhost:8787/api/dev/zeit -d '{"sprung_ms":3600000}'  # eine Stunde vorspringen
```

Im Deployment existiert die Variable nicht; der Endpunkt antwortet dann mit 404, und niemand kann die Zeit beeinflussen.

## Admin (Passwort zurücksetzen, sperren, löschen, Statistik)

Nur aktiv, wenn das Secret gesetzt ist:

```
npx wrangler secret put ADMIN_TOKEN       # ein langes, zufälliges Passwort (mind. 16 Zeichen)
ADMIN_TOKEN=... node tools/admin.mjs statistik
ADMIN_TOKEN=... node tools/admin.mjs passwort <benutzername> <neues-passwort>
ADMIN_TOKEN=... node tools/admin.mjs sperren <benutzername>
ADMIN_TOKEN=... node tools/admin.mjs entsperren <benutzername>
ADMIN_TOKEN=... node tools/admin.mjs loeschen <benutzername>
```

## Veröffentlichen

1. `git push origin main` (Cloudflare baut und deployt automatisch mit `wrangler deploy`).
2. Optional: `npx wrangler secret put ADMIN_TOKEN`.
3. Hub-Eintrag: siehe `hub-eintrag/ANLEITUNG.md`.

Spätere Änderungen an der Durable-Object-Klasse brauchen neue Migrations-Tags in `wrangler.jsonc`; die Klasse `Welt` nie umbenennen. Der Spielzustand hat ein Feld `version`: Jede Änderung am Format bekommt einen Schritt in `public/shared/engine/migration.js` und einen Test mit dem echten Altstand (`tests/daten/altstand-v1.json`). Die Live-Welt wird beim ersten Laden nach dem Deploy migriert.
