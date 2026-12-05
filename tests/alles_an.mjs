// Muss als ERSTER Import stehen: schaltet alle (live ausgeschalteten) Spielsysteme für Tests der Originaldaten ein,
// bevor die Spieldaten geladen werden (ohne_religion.js / ohne_civics.js ändern sonst die Daten schon beim Laden).
import { FUNKTIONEN } from '../public/shared/regeln.js';
FUNKTIONEN.religion = true;
FUNKTIONEN.civics = true;
