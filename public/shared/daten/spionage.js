// Spionage sowie Korps und Armeen (wie in Civ 6, für Echtzeit angepasst).
// Alle Zahlen hier; die Engine (engine/spionage.js, engine/korps.js) liest nur diese Tabellen.

const MIN = 60e3, STD = 3600e3;

/**
 * Korps und Armeen: Zwei gleiche Militäreinheiten verschmelzen zu einem Korps (Schiffe: Flotte), ein Korps und eine
 * weitere gleiche Einheit zu einer Armee (Schiffe: Armada). Freigeschaltet über den Kulturbaum.
 */
export const FORMATION = {
  /** Stufe 1 = Korps/Flotte, 2 = Armee/Armada. */
  stufen: [
    null,
    { id: 'korps', land: 'Korps', see: 'Flotte', luft: 'Staffel', bonus: 10, option: 'korps' },
    { id: 'armee', land: 'Armee', see: 'Armada', luft: 'Geschwader', bonus: 17, option: 'armee' },
  ],
  /** Nach dem Zusammenlegen ordnet sich die Truppe kurz neu (keine Angriffe). */
  neuordnung: 10 * MIN,
  /** Unterhalt, Aufrüstkosten und Erstattung beim Auflösen zählen jede Einheit im Verband. */
};

/** Spione: Kapazität, Reise, Missionen. Zeiten in Millisekunden (Echtzeit). */
export const SPIONAGE = {
  /** Spione, die ein Volk gleichzeitig haben darf: Grundwert mit der Forschung, dazu Boni aus dem Kulturbaum ("spione"). */
  grundKapazitaet: 1,
  /** Reisezeit zu einer Stadt (verdeckt, ohne Weg): Grundzeit plus je Feld Luftlinie. */
  reiseGrund: 10 * MIN, reiseJeFeld: 40e3, reiseMax: 90 * MIN,
  /** Ränge: je erfolgreicher, unentdeckter Mission steigt die Chance auf den nächsten Rang. */
  raenge: [
    { name: 'Rekrut', bonus: 0 },
    { name: 'Agent', bonus: 8 },
    { name: 'Spezialagent', bonus: 15 },
    { name: 'Meisterspion', bonus: 22 },
  ],
  rangAufstiegChance: 0.5,
  /** Abwehr in der Zielstadt (Abzug von der Erfolgschance in Prozentpunkten). */
  abwehr: {
    gegenspion: 25,          // ein Spion des Opfers in Gegenspionage in dieser Stadt
    gegenspionNah: 10,       // ... in einer eigenen Stadt im Umkreis
    gegenspionNahRadius: 6,
    gegenspionRang: 4,       // je Rang des Gegenspions zusätzlich
    hauptstadt: 5,
  },
  /** Ausgang einer gescheiterten Mission: Anteil "Flucht" (Spion kehrt heim), sonst gefangen. */
  fluchtAnteil: 0.55,
  /** Wird ein erfolgreicher Spion trotzdem entdeckt? Anteil an der Misserfolgschance. */
  entdecktBeiErfolg: 0.35,
  /** Beziehung, wenn ein Spion ertappt wird (beim Opfer). */
  beziehungErtappt: -15,
  /** Sichtweite eines Spions in einer fremden Stadt (Horchposten). */
  sichtRadius: 2,
  /** Spione bleiben vor Ort; Missionen dauern so lange, dann gibt es eine Pause, bevor die nächste beginnen kann. */
  pause: 30 * MIN,
};

/**
 * Missionen. ziel: 'fremd' (Stadt eines anderen großen Volkes) oder 'eigen'. basis: Grund-Erfolgschance in Prozent.
 * braucht: Distrikt, den die Zielstadt haben muss. Die Wirkung steht in der Engine (engine/spionage.js, missionWirkung).
 */
export const SPION_MISSIONEN = [
  { id: 'gegenspionage', name: 'Gegenspionage', ziel: 'eigen', dauer: 0, basis: 100, passiv: true,
    text: 'Bewacht die Stadt (und schwächer die Städte im Umkreis von 6 Feldern) gegen fremde Spione. Ertappte Spione werden gefangen.' },
  { id: 'horchposten', name: 'Horchposten', ziel: 'fremd', dauer: 0, basis: 100, passiv: true,
    text: 'Bleibt unauffällig in der Stadt: Du siehst die Stadt und ihre Umgebung, dazu Bauauftrag, Stärke und Verteidiger.' },
  { id: 'gold_abzweigen', name: 'Gold abzweigen', ziel: 'fremd', dauer: 2 * STD, basis: 70,
    text: 'Leitet Geld aus der Stadtkasse um: ein Teil des Goldes des Volkes (abhängig von der Stadtgröße) geht an dich.' },
  { id: 'forschung_stehlen', name: 'Forschungspläne stehlen', ziel: 'fremd', dauer: 4 * STD, basis: 60, braucht: 'campus',
    text: 'Stiehlt Unterlagen aus dem Campus: Du erhältst den Heureka-Moment einer Forschung, die das Volk schon kennt und du noch nicht.' },
  { id: 'sabotage', name: 'Industrie sabotieren', ziel: 'fremd', dauer: 4 * STD, basis: 55, braucht: 'industriezone',
    text: 'Legt die Industriezone lahm: Sie bringt einige Stunden lang nichts, bis sie repariert ist.' },
  { id: 'unruhe', name: 'Unruhe stiften', ziel: 'fremd', dauer: 3 * STD, basis: 65,
    text: 'Flugblätter und Gerüchte: Die Stadt ist 12 Stunden lang unzufriedener (-3 Zufriedenheit).' },
  { id: 'netz_sabotieren', name: 'Netz sabotieren', ziel: 'fremd', dauer: 4 * STD, basis: 55, braucht: 'campus', forschung: 'quantenalgorithmen',
    text: 'Ein Computervirus legt die Rechner der Stadt lahm: 12 Stunden lang nur die halbe Wissenschaft. Braucht die Forschung "Quantenalgorithmen".' },
];
export const SPION_MISSION = Object.assign(Object.create(null), Object.fromEntries(SPION_MISSIONEN.map((m) => [m.id, m])));

/** Wirkungsgrößen der Missionen. */
export const SPION_WIRKUNG = {
  goldAnteil: 0.12, goldJeEinwohner: 25, goldMax: 1500,
  unruheMalus: 3, unruheDauer: 12 * STD,
  netzFaktor: 0.5, netzDauer: 12 * STD,
};
