// Eurekas: Zu jeder Forschung gehört eine Bedingung, die durch echtes Spielen erfüllt wird. Ist sie erfüllt, dauert die Forschung 40 % kürzer.
// Format je Eintrag: 'art:parameter:anzahl' (die Prüfung steht in engine/eureka.js, die Texte unten).
//   geb:ID:N      N Gebäude dieser Art (oder ihrer Nachfolger) in deinen Städten     ver:ID:N   N Feldverbesserungen/Wege dieser Art
//   einh:ID:N     N Einheiten dieser Art gebaut (gezählt über das ganze Spiel)         kl:KLASSE:N  N Einheiten dieser Klasse gebaut
//   roh:ID:N      N Felder mit diesem Rohstoff in deinen Grenzen                      st:N Städte     bev:N größte Stadt     bevges:N Einwohner insgesamt
//   erk:N         N erkundete Felder                  gold:N Gold im Besitz           forsch:N Forschungen        kueste:1 Küstenstadt
//   bek:N         N bekannte Völker                   route:N laufende Handelsrouten  wunder:N eigene Weltwunder  stufe:N Einheit mit N Beförderungen
//   stat:SCHLUESSEL:N  Zähler über das ganze Spiel: kills, tiere, barbaren, erobert
import { EINHEITEN } from './einheiten.js';
import { GEBAEUDE } from './gebaeude.js';
import { VERBESSERUNGEN } from './verbesserungen.js';
import { ROHSTOFFE } from './rohstoffe.js';

export const EUREKA_TABELLE = {
  // ---------- Antike ----------
  stammesleben: 'erk:30', ackerbau: 'bev:2', jagd: 'stat:tiere:1', toepferei: 'ver:farm:2', tierzucht: 'ver:jagdlager:1',
  bergbau: 'einh:arbeiter:2', holzbearbeitung: 'st:2', ahnenkult: 'bev:3', steinmetzkunst: 'ver:mine:1', bogenbau: 'stat:tiere:2',
  fischfang: 'kueste:1', schrift: 'geb:toepferei:1', kriegerkodex: 'einh:krieger:3', lehmbau: 'geb:kornspeicher:1', bronzeguss: 'roh:kupfer:1',
  rad: 'roh:pferde:1', bogenschiessen: 'einh:schleuderer:2', bootsbau: 'ver:fischerboote:1', kalender: 'geb:bibliothek:1', tauschhandel: 'geb:brunnen:1',
  palisadenbau: 'ver:steinbruch:1', segeln: 'einh:boot:1', belagerungsbau: 'geb:bronzeschmiede:1', reiterei: 'einh:streitwagen:1', salzgewinnung: 'route:1',
  priestertum: 'geb:schrein:1', sternkunde: 'ver:plantage:1', kraeuterkunde: 'bevges:8', monumentalbau: 'geb:denkmal:1', feuerzeichen: 'geb:wachturm:1',
  rechnen: 'gold:200', stammesrat: 'st:3',
  // ---------- Klassik ----------
  eisenverarbeitung: 'einh:rammbock:1', mathematik: 'geb:bibliothek:2', phalanx: 'einh:speertraeger:3', reitkunst: 'einh:streitwagen:2', waehrung: 'gold:400',
  polytheismus: 'geb:schrein:2', trieren: 'einh:galeere:1', baukunst: 'ver:steinbruch:2', strassenbau: 'ver:pfad:5', philosophie: 'geb:tempel:1',
  diplomatie: 'bek:2', kompositbogen: 'stat:barbaren:2', elefantendressur: 'roh:pferde:2', handwerk: 'roh:eisen:1', kuestenbau: 'einh:trireme:1',
  ingenieurskunst: 'ver:strasse:3', legionsdrill: 'einh:schwertkaempfer:3', muenzwesen: 'geb:markt:1', literatur: 'geb:campus:1', seehandel: 'geb:werft:1',
  berittene_schuetzen: 'einh:reiter:1', brot_und_spiele: 'geb:tempel:2', torsion: 'einh:katapult:1', erzguss: 'geb:werkstatt:1', heilkunst: 'geb:aquaedukt:1',
  mehrruderer: 'einh:trireme:2', rhetorik: 'bek:3', republik: 'st:4', kartografie: 'erk:300', heerwesen: 'einh:legionaer:2',
  astronomie: 'geb:campus:2', stadtplanung: 'bevges:30',
  // ---------- Mittelalter ----------
  feudalismus: 'kl:nahkampf:6', theologie: 'geb:tempel:3', bewaesserung: 'geb:aquaedukt:2', stahlschmieden: 'roh:eisen:2', kompass: 'einh:quinquereme:1',
  handelsstrassen: 'route:3', ritterwesen: 'einh:kriegselefant:1', mechanik: 'einh:ballista:1', scholastik: 'geb:bibliothek:3', viehwirtschaft: 'ver:weide:2',
  lagerwirtschaft: 'geb:markt:2', burgenbau: 'ver:fort:1', belagerungskunst: 'einh:katapult:2', langbogen: 'einh:kompositbogenschuetze:3', wundarznei: 'geb:badehaus:1',
  gilden: 'geb:lagerhaus:1', grubenbau: 'ver:mine:4', schauspiel: 'geb:kolosseum:1', hafenwesen: 'geb:leuchtturm:1', ruestkammern: 'einh:ritter:2',
  galeassenbau: 'einh:kogge:1', optik: 'geb:universitaet:1', ritterlichkeit: 'einh:ritter:3', landvermessung: 'erk:600', muehlenbau: 'ver:wassermuehle:1',
  wallanlagen: 'geb:burgturm:1', pflasterung: 'ver:strasse:10', erfindungen: 'geb:sternwarte:1', gesandtschaften: 'bek:4', bildungswesen: 'geb:universitaet:2',
  alchemie: 'geb:heilhaus:1', metallguss: 'geb:waffenkammer:1', schiffbau: 'einh:galeasse:1',
  // ---------- Renaissance ----------
  schiesspulver: 'kl:belagerung:2', bankwesen: 'gold:1500', takelage: 'einh:kogge:2', buchdruck: 'geb:universitaet:3', humanismus: 'geb:theater:1',
  soeldnerwesen: 'kl:reiter:3', musketen: 'einh:arkebusier:2', physik: 'geb:sternwarte:2', maezenatentum: 'geb:bank:1', seekriegskunst: 'einh:karavelle:1',
  kanalbau: 'bevges:80', plantagenwirtschaft: 'ver:plantage:4', ballistik: 'einh:arkebusier:3', kuerassiere: 'einh:musketier:2', hochseeschifffahrt: 'einh:karavelle:2',
  merkantilismus: 'route:4', bastionen: 'geb:burgturm:2', manufakturwesen: 'geb:bank:2', entdeckungsreisen: 'erk:1000', pulverherstellung: 'einh:kanone:1',
  gartenkunst: 'geb:opernhaus:1', windmuehlen: 'ver:wassermuehle:3', galeonen: 'einh:fregatte:1', architektur: 'geb:schlossgarten:1', gelehrtenaustausch: 'bek:5',
  werftindustrie: 'einh:galeone:1', wissenschaftliche_methode: 'geb:sternwarte:3', buerokratie: 'geb:manufaktur:1', linientaktik: 'einh:musketier:4', aufklaerung: 'geb:akademie:2',
  chronometer: 'einh:entdecker:1', volkswirtschaft: 'gold:4000', militaerwissenschaft: 'einh:kanone:3',
  // ---------- Industrie ----------
  dampfmaschine: 'geb:manufaktur:2', kohleabbau: 'ver:tiefe_mine:2', gezogene_laeufe: 'stat:kills:10', aktiengesellschaften: 'geb:bank:3', bildungsreform: 'geb:akademie:3',
  kavallerietaktik: 'einh:kuerassier:2', industrialisierung: 'roh:kohle:1', eisenbahnbau: 'ver:kanal:2', dampfschifffahrt: 'einh:fregatte:3', feldartillerie: 'einh:kanone:4',
  anatomie: 'geb:badehaus:2', archaeologie: 'wunder:1', stahlerzeugung: 'geb:fabrik:1', panzerschiffe: 'einh:galeone:2', seemacht: 'kl:see_fern:3',
  hygiene: 'bevges:150', naturkunde: 'geb:museum:1', elektrizitaet: 'geb:schule:1', generalstab: 'stufe:3', glas_und_eisenbau: 'geb:stahlwerk:1',
  dampfhaefen: 'einh:panzerschiff:1', dynamit: 'ver:industriemine:1', elektrifizierung: 'geb:fabrik:3', logistik: 'ver:eisenbahn:6', erdoelfoerderung: 'geb:fabrik:2',
  telegrafie: 'geb:schule:3', verbrennungsmotor: 'roh:oel:1', unterseeboote: 'geb:kraftwerk:1', fischereiwesen: 'geb:grosshafen:1', sozialreform: 'geb:krankenhaus:1',
  motorflug: 'roh:aluminium:1', landpanzer: 'einh:artillerie:1', funktechnik: 'bek:6', weltmarkt: 'geb:boerse:2', flugabwehr: 'einh:doppeldecker:1',
  chemie: 'ver:bohrturm:1',
  // ---------- Moderne ----------
  massenproduktion: 'ver:bohrturm:3', wehrpflicht: 'kl:nahkampf:10', rundfunk: 'geb:schule:4', kaeltetechnik: 'ver:fangflotte:2', maschinengewehre: 'einh:flak:1',
  militaerluftfahrt: 'einh:doppeldecker:2', panzerbau: 'einh:leichter_panzer:2', oelraffination: 'ver:bohrturm:4', turbinenantrieb: 'einh:panzerschiff:2', bombenflugzeuge: 'einh:jagdflugzeug:2',
  elektronik: 'geb:rundfunkhaus:1', motorisierung: 'route:6', luftlandetruppen: 'einh:infanterie:4', seeartillerie: 'einh:zerstoerer:2', unterwasserkrieg: 'einh:tauchboot:2',
  antibiotika: 'geb:krankenhaus:3', radar: 'geb:kraftwerk:3', sturzflug: 'einh:bomber:2', massensport: 'geb:rundfunkhaus:2', marineflieger: 'kl:bomber:2',
  panzerabwehr: 'einh:panzer:2', schwere_artillerie: 'einh:maschinengewehr:2', luftverteidigung: 'ver:radarstation:2', autobahnbau: 'geb:raffinerie:1', konsumgesellschaft: 'geb:stadion:1',
  forschungsinstitute: 'forsch:170', schwere_panzer: 'einh:panzer:4', zivilluftfahrt: 'geb:einkaufszentrum:1', stahlbeton: 'geb:flakstellung:1', staudammbau: 'ver:autobahn:5',
  landtechnik: 'geb:kuehlhaus:1', tourismus: 'geb:u_bahn:1', rotorflug: 'geb:flughafen:1', raketentechnik: 'einh:haubitze:2', buergerrechte: 'geb:stadion:2',
  windkraft: 'ver:wasserkraftwerk:1', globalisierung: 'route:8', kernphysik: 'geb:forschungslabor:2', fliessbandfertigung: 'geb:betonbunker:1',
  // ---------- Atomzeit ----------
  atomtheorie: 'geb:forschungslabor:3', computer: 'geb:forschungslabor:1', duesentriebwerk: 'einh:marschflugkoerper:1', kunststoffe: 'geb:raffinerie:2', infanterietaktik: 'einh:fallschirmjaeger:3',
  massenmedien: 'geb:rundfunkhaus:3', kernspaltung: 'roh:uran:1', satelliten: 'geb:rechenzentrum:1', lenkwaffen: 'einh:marschflugkoerper:2', mechanisierte_infanterie: 'einh:moderne_infanterie:3',
  moderne_medizin: 'geb:rechenzentrum:2', containerlogistik: 'geb:flughafen:3', atomantrieb: 'geb:kernkraftwerk:1', verbundpanzerung: 'einh:schwerer_panzer:3', mehrfachraketenwerfer: 'einh:raketenwerfer:2',
  boden_luft_raketen: 'einh:moderne_panzerabwehr:2', raumfahrt: 'geb:rechenzentrum:3', solartechnik: 'ver:windpark:2', robotik: 'ver:solarpark:2', marinelenkwaffen: 'einh:atom_u_boot:1',
  tarnkappentechnik: 'einh:duesenjaeger:3', orbitalforschung: 'geb:raumfahrtzentrum:1', vernetzung: 'bek:8', fernlenkwaffen: 'einh:raketenartillerie:2', nanotechnologie: 'geb:robotfabrik:2',
  teilchenphysik: 'geb:kernkraftwerk:2', weltgemeinschaft: 'bek:10', kernwaffenforschung: 'einh:lenkrakete:1', kuenstliche_intelligenz: 'geb:robotfabrik:3', klimaforschung: 'ver:solarpark:4',
  atomwaffen: 'einh:lenkrakete:2', fusionsforschung: 'geb:kernkraftwerk:3',
  zukunft_wissen: 'geb:rechenzentrum:5', zukunft_wirtschaft: 'gold:50000', zukunft_industrie: 'geb:robotfabrik:5', zukunft_verteidigung: 'einh:moderner_kampfpanzer:3', zukunft_kultur: 'geb:medienzentrum:3',
};

/** 'art:parameter:anzahl' → { art, id, n }. */
export function eurekaParsen(text) {
  const t = text.split(':');
  const n = Number(t[t.length - 1]);
  const mitId = ['geb', 'ver', 'einh', 'kl', 'roh', 'stat'].includes(t[0]);
  return { art: t[0], id: mitId ? t[1] : null, n };
}

const NAMEN = {
  geb: new Map(GEBAEUDE.map((g) => [g.id, g.name])),
  ver: new Map(VERBESSERUNGEN.map((g) => [g.id, g.name])),
  einh: new Map(EINHEITEN.map((g) => [g.id, g.name])),
  roh: new Map(ROHSTOFFE.map((g) => [g.id, g.name])),
};
const KLASSEN = {
  nahkampf: 'Nahkämpfer', fernkampf: 'Fernkämpfer', reiter: 'Reiter', belagerung: 'Belagerungseinheiten', see_nah: 'Küstenschiffe', see_fern: 'Kampfschiffe',
  bomber: 'Bomber', jaeger: 'Jagdflugzeuge', u_boot: 'U-Boote', flak: 'Flugabwehr', zivil: 'Zivileinheiten', spaeher: 'Späher',
};
const STAT_TEXTE = {
  kills: (n) => `Besiege ${n} feindliche Einheiten im Kampf`,
  tiere: (n) => (n === 1 ? 'Erlege ein Raubtier' : `Erlege ${n} Raubtiere`),
  barbaren: (n) => `Besiege ${n} Barbaren`,
  erobert: (n) => (n === 1 ? 'Erobere eine Stadt' : `Erobere ${n} Städte`),
};

/** Lesbarer Text der Bedingung, z. B. "Baue 3× Tempel". */
export function eurekaText(e) {
  const { art, id, n } = e;
  const x = n > 1 ? `${n}× ` : '';
  switch (art) {
    case 'geb': return n > 1 ? `Baue ${n}× ${NAMEN.geb.get(id) || id}` : `Baue ${NAMEN.geb.get(id) || id}`;
    case 'ver': return `Baue ${x}${NAMEN.ver.get(id) || id}`;
    case 'einh': return `Baue ${x}${NAMEN.einh.get(id) || id}`;
    case 'kl': return `Bilde ${n} ${KLASSEN[id] || id} aus`;
    case 'roh': return `${x}${NAMEN.roh.get(id) || id} in deinen Grenzen`;
    case 'st': return `Besitze ${n} Städte`;
    case 'bev': return `Eine Stadt mit ${n} Einwohnern`;
    case 'bevges': return `${n} Einwohner insgesamt`;
    case 'erk': return `Erkunde ${n} Felder`;
    case 'gold': return `Besitze ${n.toLocaleString('de-DE')} Gold`;
    case 'forsch': return `Schließe ${n} Forschungen ab`;
    case 'kueste': return 'Gründe eine Stadt an der Küste';
    case 'bek': return `Lerne ${n} andere Völker kennen`;
    case 'route': return n === 1 ? 'Richte eine Handelsroute ein' : `Habe ${n} Handelsrouten gleichzeitig`;
    case 'wunder': return n === 1 ? 'Baue ein Weltwunder' : `Baue ${n} Weltwunder`;
    case 'stufe': return `Befördere eine Einheit auf Stufe ${n}`;
    case 'stat': return (STAT_TEXTE[id] || (() => id))(n);
    default: return art;
  }
}
