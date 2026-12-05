// Muss als ERSTER Import stehen: schaltet die (live ausgeschaltete) Religion für Tests ein, bevor die Spieldaten geladen werden
// (ohne_religion.js nimmt sonst Heiligtum, religiöse Einheiten und Glaube schon beim Laden aus den Daten).
import { FUNKTIONEN } from '../public/shared/regeln.js';
FUNKTIONEN.religion = true;
