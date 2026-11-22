# Fortschritt (Arbeitsgedächtnis)

## Erledigt
- Fundament: wrangler.jsonc, Worker + Durable Object `Welt` (SQLite, Eimer-Speicherung), Konten (PBKDF2), WebSocket-Hibernation, Alarm auf nächstes Ereignis, Admin-Endpunkte + `tools/admin.mjs`, Test-Zeitregler (nur mit `ZEITFAKTOR_ERLAUBT`).
- Gemeinsamer Code `public/shared/` (Hex, Zufall, Karte 192×120, Regeln, A*, Uhr) und Daten (242 Forschungen, 96 Einheiten, 79 Gebäude, 8 Wunder, 91 Beförderungen (13 Bäume, Civ-6-System), 50 Verbesserungen, 46 Rohstoffe, 23 Gelände, 5 KI, 12 Stadtstaaten, 6 Barbarenlager).
- Engine komplett (Wirtschaft, Bau, Forschung, Bewegung, Kampf, Diplomatie, Handel, KI, Stadtstaaten, Barbaren, Raubtiere, Natur, Jahreszeiten, Ansicht/Deltas).
- Alle Sprites, Galerie. Client: Renderer, Eingabe, HUD, alle Fenster (Forschungsbaum, Stadt, Reich, Diplomatie/Handel, Rangliste, Lexikon, Hilfe, Einstellungen), Tutorial, Chiptune-Audio, Demo-Modus.
- Tests: 48/48 (`npm test`), Browser-Läufe 27/27 (`npm run browsertest`), Balance-Simulation (ganzer Baum ~27 Tage).
- Hub-Paket: Icon, Favicon, Banner-Prompt + Zuschnitt-Skript, games-eintrag.json, ANLEITUNG.md, 10 Screenshots, Trailer (37 s).
- Doku: README, ENTSCHEIDUNGEN (inkl. Lastabschätzung), ABNAHME.

## Offen / nächste Schritte
- Code-Review eingearbeitet (14 Fehler behoben, Regressionstests). Tests 56/56, Browser 27/27.
- Push nach GitHub ist in dieser Umgebung nicht erlaubt → Leif pusht von Hand.
- Beförderungen komplett neu nach Civ 6: Bäume mit 4 Stufen, 15 × Stufe EP, höchstens 5 Beförderungen, Heilung 50 LP, alte Beförderungen werden beim Laden entfernt (`befoerderungenMigrieren`).

- Straßen werten sich bei neuer Straßen-Forschung selbst auf (auch außerhalb der Grenzen, Altwelt wird einmal migriert), siehe ENTSCHEIDUNGEN.
- Distrikte Stufe 1+2 (Daten und Engine): 8 Typen, Nachbarschaftsboni, Bau/Spezialisierung als Bauaufträge, Abreißen, KI, Ansicht, 12 Tests. Pflicht-Regel (`DISTRIKT.pflicht`) noch aus, bis der Client die Platzierung kann. Offen: Plünderung/Reparatur, Gebäudeketten-Feinschliff, Client (Platzierung, Vorschau, Stadtfenster, Optik), Balancing.
- Distrikte Stufe 5 (Client): Reiter "Distrikte" im Stadtfenster (Übersicht mit Nachbarschafts-Aufschlüsselung, Spezialisieren, Abreißen, Neubau), Platzierung auf der Karte mit Bonus-Vorschau und Bestätigung (Ersetzen einer Verbesserung nur nach Zustimmung), Pixelart-Distrikte auf der Karte (Typ, Stufe, Zeitalter, Animationen abschaltbar), Forschungsbaum/Lexikon, Hinweis "Neue Version verfügbar". `DISTRIKT.pflicht` ist jetzt an (Neubauten ab Zeitalter 2 brauchen den Distrikt, Bestand und Warteschlange bleiben).
