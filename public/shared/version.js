// Version von Spielcode und Netzprotokoll. Server und Client vergleichen sie beim Verbinden:
// Weicht sie ab, zeigt der Client einen 60-s-Countdown und lädt dann neu (wichtiges Update).
// NUR erhöhen, wenn der alte Code mit dem neuen Server kaputtgehen würde (Protokoll, Daten, Engine-Befehle).
// Jedes andere Update erkennt der Client über die Bereitstellungs-ID (CF_VERSION_METADATA) und zeigt nur einen Hinweis.
export const SPIEL_VERSION = '1.15.0';
