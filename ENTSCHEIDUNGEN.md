# Entscheidungen

Leitsatz: "Was macht das Spiel für ein paar Freunde und die Familie am besten spielbar?"

## Technik
- **Repo-Wurzel ist der Arbeitsordner `volk-start-paket/`** (dort liegen `referenz/` und `hub-werkzeuge/`).
- **Gemeinsamer Code liegt in `public/shared/`** statt in `shared/` an der Wurzel: Cloudflare liefert nur `public/` aus, und der Client muss dieselben Module laden. Der Worker importiert sie von dort (wrangler/esbuild bündelt sie). Kein Build-Schritt, keine Kopien.
- **Die Spiel-Engine liegt ebenfalls in `public/shared/engine/`**, damit der Demo-Modus (`?demo=1`) ohne Server die echte Engine im Browser laufen lassen kann. Geheimnisse enthält sie nicht; Konten und Admin liegen nur in `src/`.
- **Karte 192 × 120 Felder** (23 040): größer als der Vorschlag, aber schnell erzeugt (~90 ms). Querung für Antike-Infanterie etwa 8–16 Stunden (seit dem Tempo-Update).
- **Kartenerzeugung nur mit exakter Arithmetik** (keine `Math.sin/exp/pow`), damit Safari (iPad) und V8 bitgleich dieselbe Welt erzeugen. Der Karten-Hash wird mitgeschickt.
- **Gelände ist aus dem Seed berechenbar:** Weil Client und Server die Karte aus dem Seed erzeugen (Vorgabe), könnte ein technisch versierter Spieler das Gelände ausrechnen. Alles Dynamische (Einheiten, Städte, Besitz, Verbesserungen, Bewegungen) schickt der Server nur für erkundete bzw. sichtbare Felder. Für eine Familienrunde ausreichend.
- **Speicherung in "Eimern":** Städte (32 Eimer), Einheiten (32), Feldänderungen (64), je Volk eine Zeile, Nebel je Volk eine Zeile, Rest in einer Kern-Zeile. Beim Aufwachen werden ~150–250 Zeilen gelesen; pro Befehl werden meist 2–5 Zeilen geschrieben.
- **Ereignisse werden nicht gespeichert, sondern aus dem Zustand abgeleitet** (nächster Marschschritt, Bau fertig, Wachstum, Grenze, Forschung, KI-Denken ...). Der Alarm steht immer auf dem nächsten Ereignis.
- **PBKDF2 mit 100 000 Iterationen** (Höchstwert in Workers), SHA-256, 16 Byte Salz.
- **Git-Push** war in der Arbeitsumgebung nicht erlaubt; alle Commits sind lokal, Leif pusht von Hand.

## Spielregeln (wo der Auftrag Spielraum ließ)
- **Erträge pro Stunde:** Nahrung, Gold, Kultur und Baustoffe werden mit `ERTRAG_FAKTOR = 6` multipliziert (ein Civ-"Zug" entspricht 10 Minuten). Wissenschaft und Produktion sind Punkte: 1 Wissenschaft = +1 % Forschungstempo, 1 Produktion = +4 % Bautempo der Stadt.
- **Bauzeit wird beim Start festgelegt** (Produktion zum Startzeitpunkt), damit die angezeigte Fertigzeit verlässlich ist. Forschung läuft dagegen als Fortschritt und wird schneller, wenn die Wissenschaft steigt.
- **Kosten werden beim Start eines Auftrags bezahlt**; Abbrechen erstattet 50 %. Ein Auftrag kann "vorgemerkt" werden und startet automatisch, sobald das Material da ist.
- **Siedler** kosten 1 Einwohner (Stadt braucht mindestens 2), Gold und Holz.
- **Neue Völker bekommen die Startforschung "Stammesleben"** (Siedler, Arbeiter, Späher, Krieger) sofort, damit man direkt loslegen kann.
- **Stapelregel:** 1 Militär + 1 Zivil je Feld; eigene Einheiten können durchlaufen; am Ziel wird mit einer stehenden eigenen Einheit Platz getauscht.
- **Grenzen:** Fremdes Gebiet nur mit offenen Grenzen/Bündnis/Krieg; Stadtstaaten ab Freundschaft.
- **Raubtiere** fallen Einheiten an, die neben ihnen vorbeiziehen, töten aber nie (Rest mindestens 20 LP); Späher nehmen halben Schaden ("fliehen").
- **Naturereignisse** (Dürre, Flut) senken nur Nahrung, mit 3 Stunden Vorwarnung, und betreffen nur Völker, die beim Beginn online sind.
- **Tag/Nacht** ist reine Optik mit einem 2-Stunden-Zyklus (Serverzeit), damit man beim abendlichen Spielen nicht immer Nacht hat. **Jahreszeiten** wechseln alle 2 Tage (±5 % Nahrung bzw. Gold).
- **KI-Völker** forschen 1,6× langsamer und höchstens bis zur Moderne, gründen höchstens 3–5 Städte, erobern nie Spielerstädte (technisch erzwungen) und erklären Spielern nur nach Provokationen den Krieg (und nur, wenn der Spieler online und nicht geschützt ist).
- **Farben:** 16 gut unterscheidbare Vorschläge; eine Farbe muss einen Mindestabstand (wahrgenommene Distanz ≥ 100) zu allen anderen Völkern haben und darf nicht wie Gras/Wasser/Wald aussehen.
- **Texte:** Die Oberflächentexte stehen zentral in `public/js/texte.js`; Spielinhalte (Namen/Beschreibungen) in `public/shared/daten/`, Meldungen des Servers in der Engine.
- **Marschtempo (Update 2026-11-15, nach Leifs Rückmeldung "zu langsam"):** 2 Minuten pro Bewegungspunkt bei Tempo 2 (Ebene, `SCHRITT_BASIS_S = 120`); Späher (Tempo 3) 80 Sekunden pro Feld auf Ebene, 2 Felder Wald/Hügel ca. 5 Minuten; auf Straßen deutlich schneller. Vorher 6 Minuten (Späher: 2 Felder in rauem Gelände ~16 Minuten, das war zu zäh). Die Weltquerung für Antike-Infanterie dauert damit etwa 8–16 Stunden (Test prüft 8–16 h). Spielgefühl hat Vorrang vor der ursprünglichen Vorgabe von 1–2 Tagen.
- **Anfangsbeschleunigung (Update 2026-11-15):** Der Einstieg geht schneller, später wird es zäher. Bauen, Ausbilden und Forschen laufen in der Antike doppelt so schnell, im Zeitalter 1 anderthalbfach, im Zeitalter 2 mit 1,25 (`ANFANGS_TEMPO` in `regeln.js`, danach 1). Wachstum und Grenzfelder kosten auf den ersten Stufen nur die Hälfte und steigen bis Stufe 6 auf den vollen Wert (`anfangsFaktor`). Alles an einer Stelle einstellbar. Marschtempo siehe oben.
- **Tempo-Update 2026-11-17 (ersetzt Marschtempo und Anfangsbeschleunigung oben, Leifs Wunsch "alles deutlich schneller, nur gegen Ende langsamer"):** Alle Stellschrauben stehen oben in `regeln.js`.
  - `ZEIT_TEMPO = [10, 8, 6, 5, 4, 3, 2.5]` ist die Grundkurve je Zeitalter (Antike bis Atomzeit). Auf Leifs Wunsch (2026-11-17) dauert **Produktion** (Bauen, Ausbilden, Verbessern) doppelt so lange (`PRODUKTION_LANGSAMER = 2`, effektiv [5, 4, 3, 2.5, 2, 1.5, 1.25]) und **Forschung** dreimal so lange (`FORSCHUNG_LANGSAMER = 3`, effektiv [3,3, 2,7, 2, 1,7, 1,3, 1, 0,8]). Dauer = Grunddauer aus den Daten / Faktor.
  - `WIRTSCHAFT_TEMPO = 5`: Erträge, Nahrungsverbrauch, Unterhalt, Heilung und Handel je Stunde laufen fünfmal so schnell, Kosten bleiben gleich. So bremsen nicht die Rohstoffe das schnellere Bauen aus, Wachstum und Grenzen gehen ebenfalls etwa fünfmal schneller. Zahlen in der Oberfläche (Unterhalt, Heilung) sind entsprechend mitgezogen.
  - Marsch: `SCHRITT_BASIS_S = 30` (vorher 120): ein Feld Ebene dauert für Tempo 2 30 Sekunden, für Späher 20 Sekunden. `MARSCH_ZEITALTER = [1, 1, 1, 1, 1.25, 1.5, 2]` macht späte Einheiten etwas zäher. Weltquerung für Antike-Infanterie etwa 2 bis 4 Stunden.
  - Abklingzeiten nach Angriffen folgen dem Zeitalter-Tempo nur abgeschwächt (Wurzel), Stadt-Schuss 5 statt 15 Minuten, "Zerstört"-Dauer 6 Stunden / 5.
  - KI denkt fünfmal so oft, Barbaren-Takt fünfmal so schnell (sonst wäre die Welt neben dem Spieler eingeschlafen).
  - Balance-Simulation (ein guter Bot): ganzer Forschungsbaum nach etwa 21 Tagen (vorher 25), Antike ca. 7 Stunden, Atomzeit ca. 8 Tage. Neulingsschutz, Waffenruhe und Friedensvorschlag bleiben in echter Zeit.
- **Barbaren ignorieren den Neulingsschutz (Update 2026-11-15, Leifs Wunsch):** Barbaren greifen auch Spieler unter Neulingsschutz an, solange diese online sind (offline bleibt man verschont). Raubtiere respektieren den Schutz weiter. Spieler im Schutz dürfen Barbaren bekämpfen, ohne den Schutz zu verlieren.
- **Gold ist knapper skaliert** (`GOLD_FAKTOR = 3` statt 6), **Grundwissen 1 Punkt je Einwohner**: So wird Gold nicht wertlos und die Forschung trifft die Zielwerte (per Balance-Simulation eingestellt).
- **Forschungsdauern Moderne/Atomzeit** wurden per Balance-Simulation etwas gesenkt (Moderne 30–53 h, Atomzeit 55–67 h Grundwert), damit ein guter Spieler den ganzen Baum in etwa 27 Tagen schafft (Ziel 2–4 Wochen). Die Grundwerte bleiben in den Richtbereichen (Moderne 1–3 Tage, Atomzeit 2–4 Tage).
- **Nicht umgesetzt (bewusst):** Transportschiffe laden keine Einheiten ein; stattdessen schiffen sich Landeinheiten nach der passenden Forschung selbst ein (wie in Civ 5/6). Wegpunkt-Ketten gibt es nicht; dafür Auto-Erkunden, Auto-Arbeiten, Handelsrouten-Pendeln und "Angreifen nach Marsch".

## Auslastung im Free-Plan (Abschätzung)

Gemessen mit der Mehrspieler-Simulation (`tests/mehrspieler.test.mjs`: 4 aktive Spieler-Bots, 5 KI-Völker, 12 Stadtstaaten, Barbaren, Raubtiere, 14 simulierte Tage, nachts 2 Spieler offline):

| Größe | gemessen pro Tag | Free-Limit pro Tag |
|---|---|---|
| Alarme (DO-Aufrufe durch Ereignisse) | ~2 300 | 100 000 Anfragen |
| geschriebene Speicherzeilen | ~11 400 | 100 000 |
| gespeicherte Zeilen insgesamt | ~175 | 5 GB |

Dazu kommen echte Klicks: 5 Spieler × 2 Stunden × ~3 Befehle/Minute ≈ 1 800 WebSocket-Nachrichten pro Tag, die im Free-Plan mit 20:1 als Anfragen zählen (≈ 90) und je 2–5 Zeilen schreiben (≈ 7 000). Gelesen werden beim Aufwachen des Objekts ~175 Zeilen; selbst bei 3 000 Aufwach-Vorgängen sind das ~0,5 Mio. von 5 Mio. erlaubten gelesenen Zeilen. Die aktive Dauer bleibt dank WebSocket-Hibernation weit unter 13 000 GB-s. **Der Free-Plan reicht mit großem Abstand.**


## Distrikte (Update 2026-11-22)

Civ-6-artige Viertel auf einem Feld im Stadtgebiet, in Echtzeit. Eigene Namen, eigene Werte, keine Vorlage übernommen. Alle Stellschrauben stehen in `DISTRIKT` (`regeln.js`) und `daten/distrikte.js`.

- **Migration (Leifs Einwand: "neue Gebäude muss man auch nicht migrieren"):** Es gibt keine Start-Migration, keinen Umbau der Welt und keine neue Zustandsversion. Alles ist additiv: Ein Distrikt ist nur ein Feldeintrag (`z.felder[i].d` = Typ, `dz` = Spezialisierung, `pl` = geplündert bis) und liegt dadurch in den vorhandenen Feld-Zeilen. Alle Gebäude bleiben in `s.gebaeude` und wirken unverändert. Eine alte Welt lädt ohne Änderung, ohne Distrikte sind die Erträge bitgleich (Test `Kein Distrikt, keine Änderung`).
- **Übernahme der Altgebäude** ist rein rechnerisch: Der Distrikt wächst mit der Gebäudestufe (höchstes vorhandenes Glied der 3er-Kette, 0 bis 3) und gibt zusätzlich seinen Nachbarschaftsertrag. Nichts wird verschoben, deshalb kann nie etwas verloren gehen oder schlechter werden.
- **Pflicht-Regel hinter einem Schalter (`DISTRIKT.pflicht`):** Ist er an, brauchen Neubauten von Gebäuden **ab Zeitalter 2** den passenden Distrikt in der Stadt (Zeitalter 0 und 1 bleiben frei, damit der Einstieg unverändert ist). Laufende Aufträge und alles in der Warteschlange wird normal fertiggebaut (Prüfung beim Start überspringt die Pflicht). Der Schalter bleibt aus, bis der Client die Platzierung kann, sonst wären Spieler ausgesperrt.
- **Acht Distrikte:** Gelehrtenviertel (Wissen), Tempelbezirk (Kultur, Zufriedenheit), Handelsviertel (Gold), Werkviertel (Produktion), Kulturviertel (Kultur, Zufriedenheit), Hafenviertel (Gold, nur am Wasser), Wehrbezirk (Erfahrung, Verteidigung, Stadt-LP), Wohnviertel (Nahrung, Wachstum). Jede Sorte genau einmal je Stadt. Jeder Distrikt wird von genau einer Forschung freigeschaltet (`d:` im Forschungsbaum).
- **Ertrag:** `(2 + Nachbarschaft) * (1 + 0,4 * Gebäudestufe) * (1 + 0,35 * Zeitalter) * 0,6`, in Grundwerten pro Stunde wie bei Gebäuden. Damit wachsen Grundwert **und** Nachbarschaftsbonus mit den Gebäudestufen und den Zeitaltern. Wehrbezirk liefert Wirkungen je Gebäudestufe statt Ertrag und läuft über `gebaeudeSumme` (Erfahrung, Verteidigung, Stadt-LP), also ohne Sonderpfad in Kampf und Ausbildung.
- **Plätze:** `floor((Einwohner + 1) / 3)`, höchstens 8: Kleine Städte bauen nicht alles.
- **Bau ist ein normaler Bauauftrag der Stadt** (`art: 'distrikt'`, mit Feld), Spezialisierung ebenfalls (`art: 'distrikt_spez'`, kostet 40 % Gold und 50 % der Bauzeit). Alles wird serverseitig geprüft: Forschung, Besitz des Felds, Radius, Gelände (kein Wasser, Gebirge, Vulkan), Küste für den Hafen, keine fremde Einheit, Plätze, Dopplungen.
- **Feld mit Verbesserung:** Der Distrikt ersetzt sie nur, wenn der Spieler es bestätigt (`ersetze: true`). Die KI wählt nur freie Felder. Auf dem Distrikt arbeitet niemand (das Feld fällt aus der Bewirtschaftung); der Distrikt legt eine Straße zur Stadtmitte (vorhandenes Wegesystem, nur wenn Straßen bekannt sind).
- **Abreißen:** Die Gebäude bleiben in der Stadt (Bestandsschutz), 50 % der Kosten kommen zurück.
- **KI:** Baut Distrikte nach ihrer Persönlichkeit (gleiche Kategorien-Reihenfolge wie bei Gebäuden), aber nur bei aktivem Schalter, damit sie nicht stärker wird als bisher.
- **Einzigartige Distrikte:** Zunächst nicht umgesetzt. Spieler-Völker haben keine Eigenschaften, an denen man sie festmachen könnte; Standort-Varianten kommen, falls Zeit bleibt.
- **Rollback des Codes:** Ältere Versionen ignorieren die Felder `d`, `dz` und die Auftragsfelder, die Gebäude bleiben stehen. Ein laufender Distrikt-Bauauftrag würde bei der alten Version als unbekannt entfallen (Kosten gehen dabei verloren), sonst nichts.

## Straßen werten sich selbst auf (Update 2026-11-22)

Neue Straßen-Forschung (Straße, Pflaster, Eisenbahn, Autobahn) wertet alle Straßen des Volkes kostenlos auf die beste bekannte Stufe auf, die Verbindungen bleiben. Als "eigen" zählen Straßen im eigenen Gebiet, vom Volk gebaute (Feld merkt sich den Erbauer, `wv`) und Straßen, die über das Netz mit eigenen Städten oder Straßen verbunden sind, solange sie nicht in fremdem Gebiet liegen. Altwelten werden beim Laden einmal nachgezogen (`global.wege_aufwertung_v = 2`, idempotent).

## Distrikte im Client (Update 2026-11-22)
- Platzierung läuft über den vorhandenen Zielmodus (`Z.zielmodus.art = 'distrikt'`): Stadtfenster schließt, Karte zeigt grün (frei) und orange (ersetzt Verbesserung) mit Bonuszahl, bestes Feld dick umrandet. Der Server (`frage distriktplaetze`) liefert die Kandidaten, der Befehl `bauen` prüft alles noch einmal. Esc oder Abbrechen bringt das Stadtfenster zurück.
- Ersetzen einer Verbesserung nur mit sichtbarer Warnung im Bestätigungsdialog (`ersetze: true`); die KI und alle Migrationen ersetzen nie etwas.
- Zeichnung komplett im Code (`public/js/grafik/distrikte.js`), 48x40 Pixel, je Typ/Stufe/Zeitalterband/Animationsbild einmal gecacht. Einstellung "Animationen der Distrikte" (lokal und am Volk gespeichert, Whitelist in `befehl_einstellungen`).
- `VERSION` in `src/server.js` auf 1.1.0: Ein offener Tab merkt sich die Version der ersten Verbindung und zeigt bei Abweichung nach einem Neustart/Deploy "Neue Version verfügbar". Bei jeder Ausgabe mit neuem Client die Zahl erhöhen.
- `DISTRIKT.pflicht = true`: Neubauten von Gebäuden ab Zeitalter 2, die zu einem Distrikt gehören, brauchen ihn in der Stadt. Bestehende Gebäude und bereits eingereihte Aufträge bleiben unberührt.

