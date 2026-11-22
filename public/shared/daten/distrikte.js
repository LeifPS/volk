// Distrikte: Viertel auf einem Feld im Stadtgebiet, die die Gebäude einer Sorte bündeln und Nachbarschaftsboni geben.
// Eigene Namen und Werte (keine Vorlage übernommen). Wirkung pro Stunde in Grundwerten wie bei Gebäuden, siehe DISTRIKT in regeln.js.
//
// kategorie: Ertragssorte des Distrikts: n Nahrung, p Produktion, g Gold, w Wissenschaft, k Kultur, v Verteidigung/Militär (kein Ertrag).
// kette: die drei Gebäudestufen; der Distrikt wächst mit dem höchsten vorhandenen Kettenglied (Stufe 1..3).
// mitglieder: alle Gebäude, die zu diesem Distrikt gehören (inkl. Kette). Neubauten ab Zeitalter DISTRIKT.pflichtAb brauchen ihn.
// nachbarn: Liste von Regeln { art, ..., wert, text }, siehe distriktNachbarschaft in engine/distrikte.js.
// spez: Spezialisierungen { id, name, text, faktor: { kat: f }, zusatz: { kat: anteil }, zuf }.
// Genau eine Forschung schaltet jeden Distrikt frei (forschung.js, Kürzel d:).

const MIN = 60;

export const DISTRIKTE = [
  {
    id: 'gelehrtenviertel', name: 'Gelehrtenviertel', zeitalter: 1, kategorie: 'w', farbe: '#4a7fd0', farbe2: '#9cc0f0',
    beschreibung: 'Schulen, Schreibstuben und Sternwarten. Gibt Wissenschaft, mehr neben Bergen, Hügeln und Urwald.',
    kosten: { zeit: 70 * MIN, gold: 150, holz: 40, stein: 30 },
    kette: ['bibliothek', 'universitaet', 'forschungslabor'],
    mitglieder: ['bibliothek', 'campus', 'universitaet', 'sternwarte', 'akademie', 'schule', 'forschungslabor', 'rechenzentrum', 'raumfahrtzentrum'],
    nachbarn: [
      { art: 'gelaende', ids: ['gebirge', 'kristallgebirge', 'vulkan'], wert: 1, text: 'Gebirge' },
      { art: 'gelaende', ids: ['huegel'], wert: 0.5, text: 'Hügel' },
      { art: 'gelaende', ids: ['dschungel', 'pilzwald'], wert: 0.5, text: 'Urwald' },
      { art: 'distrikt', wert: 0.5, text: 'Distrikt' },
    ],
    spez: [
      { id: 'forschung', name: 'Forschungsinstitut', text: 'Mehr Wissenschaft (+30 %).', faktor: { w: 1.3 } },
      { id: 'bildung', name: 'Schriftkunde', text: 'Etwas weniger Wissenschaft (-15 %), dafür Kultur.', faktor: { w: 0.85 }, zusatz: { k: 0.35 } },
    ],
  },
  {
    id: 'tempelbezirk', name: 'Tempelbezirk', zeitalter: 1, kategorie: 'k', farbe: '#e8dcb0', farbe2: '#c9a24a',
    beschreibung: 'Heilige Haine und Tempel. Gibt Kultur und Zufriedenheit, mehr an Bergen, Wäldern und besonderen Orten.',
    kosten: { zeit: 70 * MIN, gold: 150, holz: 30, stein: 40 },
    kette: ['schrein', 'tempel', 'kathedrale'],
    mitglieder: ['schrein', 'tempel', 'kathedrale'],
    zufriedenheit: 1,
    nachbarn: [
      { art: 'gelaende', ids: ['gebirge', 'kristallgebirge'], wert: 1, text: 'Gebirge' },
      { art: 'gelaende', ids: ['wald', 'mangroven'], wert: 0.5, text: 'Wald' },
      { art: 'gelaende', ids: ['oase', 'irrlichtmoor', 'vulkan'], wert: 1, text: 'heiliger Ort' },
      { art: 'distrikt', wert: 0.5, text: 'Distrikt' },
    ],
    spez: [
      { id: 'pilger', name: 'Pilgerstätte', text: 'Mehr Kultur (+25 %).', faktor: { k: 1.25 } },
      { id: 'kloster', name: 'Kloster', text: 'Weniger Kultur (-15 %), dafür Wissenschaft.', faktor: { k: 0.85 }, zusatz: { w: 0.4 } },
    ],
  },
  {
    id: 'handelsviertel', name: 'Handelsviertel', zeitalter: 1, kategorie: 'g', farbe: '#e0b030', farbe2: '#f4dc7a',
    beschreibung: 'Märkte, Speicher und Kontore. Gibt Gold, mehr an Flüssen, Küsten und guten Straßen.',
    kosten: { zeit: 70 * MIN, gold: 160, holz: 50, stein: 20 },
    kette: ['markt', 'bank', 'einkaufszentrum'],
    mitglieder: ['markt', 'muenzpraegeanstalt', 'karawanserei', 'bank', 'handelskompanie', 'boerse', 'einkaufszentrum'],
    nachbarn: [
      { art: 'fluss', wert: 1, text: 'Fluss' },
      { art: 'kueste', wert: 1, text: 'Küste' },
      { art: 'weg', ab: 2, wert: 0.5, text: 'Straße' },
      { art: 'verbesserung', ketten: ['handelsposten'], wert: 1, text: 'Handelsposten' },
      { art: 'distrikt', typ: 'hafenviertel', wert: 2, text: 'Hafenviertel' },
      { art: 'distrikt', wert: 0.5, text: 'Distrikt' },
    ],
    spez: [
      { id: 'handelshaus', name: 'Handelshaus', text: 'Mehr Gold (+30 %).', faktor: { g: 1.3 } },
      { id: 'zoll', name: 'Zollstation', text: 'Weniger Gold (-20 %), dafür Produktion.', faktor: { g: 0.8 }, zusatz: { p: 0.4 } },
    ],
  },
  {
    id: 'werkviertel', name: 'Werkviertel', zeitalter: 1, kategorie: 'p', farbe: '#7d8590', farbe2: '#b8bfc8',
    beschreibung: 'Schmieden, Ziegeleien und später Fabriken. Gibt Produktion, mehr neben Minen, Steinbrüchen und Holzfällern.',
    kosten: { zeit: 70 * MIN, gold: 150, holz: 50, stein: 40 },
    kette: ['werkstatt', 'manufaktur', 'fabrik'],
    mitglieder: ['toepferei', 'bronzeschmiede', 'werkstatt', 'ziegelei', 'manufaktur', 'fabrik', 'kraftwerk', 'stahlwerk', 'raffinerie', 'kernkraftwerk', 'robotfabrik', 'solarkraftwerk'],
    nachbarn: [
      { art: 'verbesserung', ketten: ['mine', 'steinbruch'], wert: 1, text: 'Mine oder Steinbruch' },
      { art: 'verbesserung', ketten: ['holzfaeller'], wert: 0.5, text: 'Holzfäller' },
      { art: 'gelaende', ids: ['huegel', 'vulkan'], wert: 0.5, text: 'Hügel' },
      { art: 'distrikt', wert: 0.5, text: 'Distrikt' },
    ],
    spez: [
      { id: 'kraftwerk', name: 'Kraftwerksviertel', text: 'Mehr Produktion (+30 %).', faktor: { p: 1.3 } },
      { id: 'werkstaetten', name: 'Werkstätten', text: 'Weniger Produktion (-15 %), dafür Gold.', faktor: { p: 0.85 }, zusatz: { g: 0.35 } },
    ],
  },
  {
    id: 'kulturviertel', name: 'Kulturviertel', zeitalter: 1, kategorie: 'k', farbe: '#d0603c', farbe2: '#f0a070',
    beschreibung: 'Bühnen, Galerien und Festplätze. Gibt Kultur und Zufriedenheit, mehr bei Luxusgütern und besonderen Orten.',
    kosten: { zeit: 75 * MIN, gold: 170, holz: 50, stein: 40 },
    kette: ['denkmal', 'theater', 'museum'],
    mitglieder: ['denkmal', 'kolosseum', 'theater', 'opernhaus', 'schlossgarten', 'museum', 'zoo', 'stadion', 'rundfunkhaus', 'medienzentrum'],
    zufriedenheit: 1,
    nachbarn: [
      { art: 'luxus', wert: 1, text: 'Luxusgut' },
      { art: 'gelaende', ids: ['oase', 'korallenriff', 'salzebene', 'pilzwald', 'irrlichtmoor', 'kristallgebirge'], wert: 1, text: 'besonderer Ort' },
      { art: 'stadt', wert: 1, text: 'Stadtzentrum' },
      { art: 'distrikt', wert: 0.5, text: 'Distrikt' },
    ],
    spez: [
      { id: 'buehne', name: 'Bühnenviertel', text: 'Mehr Kultur (+20 %).', faktor: { k: 1.2 } },
      { id: 'galerie', name: 'Kunstmarkt', text: 'Weniger Kultur (-15 %), dafür Gold.', faktor: { k: 0.85 }, zusatz: { g: 0.35 } },
    ],
  },
  {
    id: 'hafenviertel', name: 'Hafenviertel', zeitalter: 1, kategorie: 'g', farbe: '#2fa8a0', farbe2: '#8fe0d8', braucht_kueste: true,
    beschreibung: 'Kais, Werften und Fischerhallen. Nur an der Küste. Gibt Gold, mehr bei Küstenrohstoffen und Wasser ringsum.',
    kosten: { zeit: 75 * MIN, gold: 160, holz: 70, stein: 20 },
    kette: ['werft', 'hafen', 'grosshafen'],
    mitglieder: ['werft', 'leuchtturm', 'hafen', 'trockendock', 'grosshafen', 'containerhafen'],
    nachbarn: [
      { art: 'kuestenrohstoff', wert: 1, text: 'Küstenrohstoff' },
      { art: 'wasser', wert: 0.5, text: 'Wasserfeld' },
      { art: 'distrikt', wert: 0.5, text: 'Distrikt' },
    ],
    spez: [
      { id: 'seehandel', name: 'Seehandel', text: 'Mehr Gold (+30 %).', faktor: { g: 1.3 } },
      { id: 'fischerei', name: 'Fischerhallen', text: 'Weniger Gold (-20 %), dafür Nahrung.', faktor: { g: 0.8 }, zusatz: { n: 0.5 } },
    ],
  },
  {
    id: 'wehrbezirk', name: 'Wehrbezirk', zeitalter: 1, kategorie: 'v', farbe: '#9c4a2e', farbe2: '#d8a070',
    beschreibung: 'Kasernen, Waffenkammern und Wachtürme. Neue Landeinheiten starten erfahrener, die Stadt wehrt sich stärker.',
    kosten: { zeit: 70 * MIN, gold: 160, holz: 60, stein: 30 },
    kette: ['kaserne', 'waffenkammer', 'militaerakademie'],
    mitglieder: ['kaserne', 'stall', 'waffenkammer', 'heilhaus', 'gestuet', 'pulvermuehle', 'krankenhaus', 'militaerakademie', 'klinikum'],
    // Wirkung je Gebäudestufe (1..3) und Nachbarschaft; kein Ertrag, sondern Erfahrung und Verteidigung
    wirkungJeStufe: { erfahrung: 8, verteidigung: 2, stadt_hp: 20 },
    nachbarn: [
      { art: 'gelaende', ids: ['huegel', 'gebirge', 'vulkan'], wert: 1, text: 'Anhöhe' },
      { art: 'gelaende', ids: ['wald', 'dschungel', 'sumpf'], wert: 0.5, text: 'Deckung' },
      { art: 'distrikt', wert: 0.5, text: 'Distrikt' },
    ],
    spez: [
      { id: 'drill', name: 'Drillplatz', text: 'Mehr Erfahrung für neue Einheiten (+50 %).', faktor: { erfahrung: 1.5 } },
      { id: 'bollwerk', name: 'Bollwerk', text: 'Mehr Verteidigung und Lebenspunkte (+50 %).', faktor: { verteidigung: 1.5, stadt_hp: 1.5 } },
    ],
  },
  {
    id: 'wohnviertel', name: 'Wohnviertel', zeitalter: 1, kategorie: 'n', farbe: '#c49a6a', farbe2: '#e6c898',
    beschreibung: 'Häuser, Brunnen und Speicher. Gibt Nahrung, die Stadt wächst besser. Mehr an Flüssen, Seen und Feldern.',
    kosten: { zeit: 65 * MIN, gold: 140, holz: 50, stein: 20 },
    kette: ['brunnen', 'aquaedukt', 'kuehlhaus'],
    mitglieder: ['kornspeicher', 'brunnen', 'badehaus', 'aquaedukt', 'speicherhaus', 'muehle', 'kuehlhaus'],
    nachbarn: [
      { art: 'fluss', wert: 1, text: 'Fluss' },
      { art: 'gelaende', ids: ['see', 'oase'], wert: 1, text: 'Süßwasser' },
      { art: 'verbesserung', ketten: ['farm', 'terrasse', 'plantage'], wert: 0.5, text: 'Farm' },
      { art: 'distrikt', wert: 0.5, text: 'Distrikt' },
    ],
    spez: [
      { id: 'gaerten', name: 'Gartenstadt', text: 'Mehr Nahrung (+25 %).', faktor: { n: 1.25 } },
      { id: 'siedlung', name: 'Handwerkersiedlung', text: 'Weniger Nahrung (-15 %), dafür Produktion.', faktor: { n: 0.85 }, zusatz: { p: 0.3 } },
    ],
  },
];

/** id -> Distrikt */
export const DISTRIKT_NACH_ID = Object.assign(Object.create(null), Object.fromEntries(DISTRIKTE.map((d) => [d.id, d])));

/** Gebäude-ID -> Distrikt-ID (nur Gebäude, die zu einem Distrikt gehören). */
export const GEBAEUDE_DISTRIKT = Object.assign(Object.create(null), Object.fromEntries(DISTRIKTE.flatMap((d) => d.mitglieder.map((g) => [g, d.id]))));

