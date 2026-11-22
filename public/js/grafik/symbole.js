// Banner-Symbole: für jede Einheit ein eigenes weißes Silhouetten-Symbol als Pixelmuster (15×15).
// Alles im Code gezeichnet, keine Bilder. Die Muster werden einmal berechnet und dann nur noch gelesen.
// Das Modul braucht keinen Browser (Test in tests/symbole.test.mjs).

export const SYMBOL_GROESSE = 15;
const N = SYMBOL_GROESSE;

/** Kleines Pixelgitter mit ein paar Zeichenwerkzeugen. */
class Gitter {
  constructor() { this.p = new Uint8Array(N * N); }
  px(x, y, v = 1) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < N && y < N) this.p[y * N + x] = v; return this; }
  lin(x0, y0, x1, y1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let f = dx + dy;
    for (;;) { this.px(x0, y0); if (x0 === x1 && y0 === y1) break; const e = 2 * f; if (e >= dy) { f += dy; x0 += sx; } if (e <= dx) { f += dx; y0 += sy; } }
    return this;
  }
  rect(x, y, w, h, v = 1) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, v); return this; }
  kasten(x, y, w, h) { this.rect(x, y, w, 1); this.rect(x, y + h - 1, w, 1); this.rect(x, y, 1, h); this.rect(x + w - 1, y, 1, h); return this; }
  scheibe(cx, cy, r, v = 1) { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.7) this.px(cx + x, cy + y, v); return this; }
  ring(cx, cy, r) { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = x * x + y * y; if (d <= r * r + r * 0.7 && d > (r - 1) * (r - 1) + (r - 1) * 0.7) this.px(cx + x, cy + y); } return this; }
  /** Zeichnet ein Textmuster ('#' = Pixel). */
  muster(zeilen, x, y, spiegeln = false) {
    zeilen.forEach((z, j) => { const w = z.length; for (let i = 0; i < w; i++) if (z[i] === '#') this.px(x + (spiegeln ? w - 1 - i : i), y + j); });
    return this;
  }
  loesche(x, y, w, h) { return this.rect(x, y, w, h, 0); }
  zeilen() { const r = []; for (let y = 0; y < N; y++) { let s = ''; for (let x = 0; x < N; x++) s += this.p[y * N + x] ? '#' : '.'; r.push(s); } return r; }
}

// ---------- Bausteine als Textmuster ----------
const M = {
  schwert: ['..#..', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..', '#####', '..#..', '..#..', '.###.'],
  speer: ['.#.', '.#.', '###', '###', '.#.', '.#.', '.#.', '.#.', '.#.', '.#.', '.#.', '.#.', '.#.', '.#.', '.#.'],
  keule: ['.###.', '#####', '#####', '#####', '.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  rundschild: ['.#####.', '#######', '###.###', '##...##', '###.###', '#######', '.#####.'],
  langschild: ['#####', '#####', '#####', '#####', '#####', '#####', '.###.', '.###.', '..#..'],
  helm: ['..###..', '.#####.', '#######', '#######', '#.....#'],
  pferd: ['....#..#..', '...#######', '..########', '.#########', '##########', '######.###', '####...###', '##.....###', '.......###', '......####', '.....#####', '....######', '..########'],
  elefant: ['..####....', '.######...', '########..', '########..', '########..', '.#####.#..', '.#####.#..', '..####.#..', '..####.##.', '..####..#.', '..##....#.'],
  rad: ['..###..', '.#.#.#.', '#..#..#', '###.###', '#..#..#', '.#.#.#.', '..###..'],
  hacke: ['.####..', '#....#.', '.....##', '.....#.', '....#..', '...#...', '..#....', '.#.....'],
  gewehr: ['...........#', '..........#.', '.........#..', '........#...', '.......#....', '######.#....', '.######.....', '.....##.....'],
  bogen: ['...##', '..#.#', '.#..#', '.#..#', '#...#', '#...#', '#...#', '.#..#', '.#..#', '..#.#', '...##'],
  augen: ['..#####..', '.#.....#.', '#..###..#', '#.#####.#', '#..###..#', '.#.....#.', '..#####..'],
  fernrohr: ['.........##', '........###', '.......###.', '......###..', '.....###...', '....###....', '...###.....', '..###......', '.###.......', '###........'],
  beutel: ['..###..', '...#...', '..###..', '.#####.', '#######', '###.###', '#######', '.#####.'],
  kreuz: ['..###..', '..###..', '#######', '#######', '#######', '..###..', '..###..'],
  zelt: ['.......#.......', '......###......', '.....#####.....', '....#######....', '...#########...', '..###########..', '.#####...#####.', '#####.....#####'],
  kompass: ['..#####..', '.#..#..#.', '#...#...#', '#..###..#', '#.#####.#', '#..###..#', '#...#...#', '.#..#..#.', '..#####..'],
  rumpf: ['#############', '.###########.', '..#########..', '...#######...'],
  kleinrumpf: ['#########', '.#######.', '..#####..'],
  dreieck: ['.#.', '###'],
  rakete: ['..#..', '.###.', '.###.', '.###.', '.###.', '.###.', '.###.', '.###.', '#.#.#', '#...#'],
  fallschirm: ['..#####..', '.#######.', '#########', '#.#.#.#.#', '.#..#..#.', '..#.#.#..'],
  atom: ['.#.#.#.', '..###..', '#######', '..###..', '.#.#.#.'],
  tarn: ['.......#.......', '......###......', '.....#####.....', '....#######....', '...#########...', '..###########..', '.#############.', '###..#####..###'],
  heli: ['###############', '......###......', '....#######....', '...#########...', '..###########..', '...#########...', '....#######....', '.....##.##.....'],
  jagd: ['.......#.......', '......###......', '......###......', '.....#####.....', '#############..', '..###########..', '......###......', '.....#####.....'],
};

function P(g, name, x, y, spiegeln) { return g.muster(M[name], x, y, spiegeln); }

/** Kleine Strichfigur oben: Helm + Schultern. Stil bestimmt die Helmform. */
function soldat(g, stil, x = 3, y = 1) {
  // Helm (4 Zeilen), Gesicht, Hals, Schultern
  if (stil === 'spitz') { g.px(x + 3, y).rect(x + 2, y + 1, 3, 1).rect(x + 1, y + 2, 5, 1).rect(x, y + 3, 7, 1); }
  else if (stil === 'stahl') { g.rect(x + 2, y, 3, 1).rect(x + 1, y + 1, 5, 1).rect(x, y + 2, 7, 1).rect(x - 1, y + 3, 9, 1); }
  else if (stil === 'barett') { g.rect(x + 2, y + 1, 5, 1).rect(x + 1, y + 2, 7, 1).rect(x, y + 3, 7, 1); }
  else if (stil === 'visier') { g.rect(x + 1, y, 5, 1).rect(x, y + 1, 7, 3).loesche(x + 1, y + 2, 5, 1); }
  else { g.rect(x + 1, y, 5, 4); }
  g.rect(x + 1, y + 4, 5, 2);
  g.rect(x + 2, y + 6, 3, 1);
  g.rect(x - 1, y + 7, 9, 3);
  return g;
}

function panzer(g, o) {
  const { y = 8, turm = 5, rohr = 6, hoehe = 3, kette = true, hoch = false, breit = 11 } = o;
  const x0 = Math.floor((N - breit) / 2);
  g.rect(x0, y + hoehe, breit, 2);
  if (kette) { g.rect(x0 - 1, y + hoehe + 1, breit + 2, 2); g.px(x0, y + hoehe + 3).px(x0 + breit - 1, y + hoehe + 3); }
  const tx = Math.floor((N - turm) / 2);
  g.rect(tx, y, turm, hoehe);
  if (hoch) g.lin(tx + turm - 1, y, tx + turm + 2, y - rohr).lin(tx + turm, y, tx + turm + 3, y - rohr);
  else g.rect(tx + turm, y + 1, rohr, 1);
  return g;
}

function schiff(g, o = {}) {
  const { y = 10, kurz = false } = o;
  P(g, kurz ? 'kleinrumpf' : 'rumpf', kurz ? 3 : 1, y);
  return g;
}

function ruder(g, n, y0 = 11, x0 = 2, schritt = 3) { for (let i = 0; i < n; i++) g.lin(x0 + i * schritt, y0, x0 + i * schritt - 1, y0 + 3); return g; }
function dreisegel(g, x, y, h) { for (let j = 0; j < h; j++) g.rect(x, y + j, 1 + Math.floor(j * 0.9), 1); return g; }
function kreuzDiag(g, a, b) { g.lin(a[0], a[1], b[0], b[1]); g.lin(N - 1 - a[0], a[1], N - 1 - b[0], b[1]); return g; }
function punkte(g, n, x = 2, y = 13, abst = 2) { for (let i = 0; i < n; i++) g.px(x + i * abst, y); return g; }
function stern(g, x, y) { g.px(x, y).px(x - 1, y).px(x + 1, y).px(x, y - 1).px(x, y + 1); return g; }

// ---------- Die Symbole: eine Zeichenfunktion je Einheit ----------
const Z = {
  // Antike
  siedler: (g) => { P(g, 'zelt', 0, 5); g.lin(7, 1, 7, 5).rect(8, 1, 3, 2); },
  arbeiter: (g) => { g.rect(5, 0, 5, 1).rect(7, 1, 1, 8); g.rect(4, 9, 7, 5).loesche(5, 13, 5, 1).loesche(4, 13, 1, 1).loesche(10, 13, 1, 1); },
  spaeher: (g) => { P(g, 'augen', 3, 4); },
  krieger: (g) => { P(g, 'keule', 5, 1); },
  speertraeger: (g) => { P(g, 'speer', 6, 0); g.rect(3, 12, 9, 1); },
  schleuderer: (g) => { g.lin(7, 13, 7, 8).lin(7, 8, 3, 3).lin(7, 8, 11, 3).lin(3, 3, 7, 5).lin(11, 3, 7, 5).scheibe(7, 2, 1); },
  bogenschuetze: (g) => { P(g, 'bogen', 2, 2); g.lin(5, 7, 13, 7).px(12, 6).px(12, 8).px(11, 5).px(11, 9); },
  streitwagen: (g) => { P(g, 'rad', 0, 7); g.rect(1, 3, 6, 4).rect(7, 5, 1, 1); g.lin(7, 6, 9, 6); g.rect(9, 3, 3, 1).rect(9, 4, 5, 2).rect(11, 6, 3, 2).px(13, 2).px(11, 2); },

  rammbock: (g) => { g.rect(2, 6, 9, 3); g.rect(11, 5, 2, 5).px(13, 7); g.lin(3, 9, 2, 13).lin(9, 9, 10, 13).rect(1, 13, 3, 1).rect(9, 13, 3, 1); },
  boot: (g) => { P(g, 'kleinrumpf', 3, 9); g.lin(2, 8, 3, 9).lin(12, 8, 11, 9).lin(7, 6, 7, 8); },
  galeere: (g) => { schiff(g, { y: 9 }); ruder(g, 4, 10, 3, 3); g.lin(7, 2, 7, 9); g.rect(8, 3, 4, 4); },
  arbeitsboot: (g) => { schiff(g, { y: 10, kurz: true }); g.lin(7, 3, 7, 9).rect(5, 2, 5, 2); },
  karawane: (g) => { P(g, 'beutel', 4, 1); P(g, 'rad', 4, 9).loesche(6, 11, 3, 3); g.rect(4, 8, 7, 1); },

  // Klassik
  schwertkaempfer: (g) => { P(g, 'schwert', 5, 1); },
  hoplit: (g) => { P(g, 'speer', 10, 0); P(g, 'rundschild', 1, 4); },
  legionaer: (g) => { P(g, 'schwert', 9, 2); P(g, 'langschild', 1, 3); },
  kompositbogenschuetze: (g) => { P(g, 'bogen', 2, 2); g.lin(5, 7, 13, 7).px(12, 6).px(12, 8); g.lin(3, 12, 11, 12); },
  berittener_bogenschuetze: (g) => { P(g, 'pferd', 0, 4); P(g, 'bogen', 10, 3); g.lin(10, 8, 14, 8).px(13, 7).px(13, 9); },
  reiter: (g) => { P(g, 'pferd', 3, 2); g.lin(11, 5, 14, 2); },
  kriegselefant: (g) => { P(g, 'elefant', 2, 2); g.rect(10, 1, 4, 2); },
  katapult: (g) => { g.rect(1, 10, 13, 2); g.lin(3, 10, 4, 12).px(4, 13); g.lin(10, 10, 12, 13); g.lin(7, 10, 3, 3).scheibe(3, 2, 1); g.rect(6, 9, 3, 1); },
  ballista: (g) => { g.lin(1, 3, 7, 6).lin(1, 11, 7, 8).lin(1, 3, 1, 11); g.lin(1, 7, 14, 7).px(13, 6).px(13, 8).px(12, 5).px(12, 9); g.rect(7, 5, 2, 5); g.rect(5, 12, 6, 1); },
  trireme: (g) => { schiff(g, { y: 9 }); ruder(g, 3, 8, 4, 3); ruder(g, 3, 10, 4, 3); g.lin(0, 9, 2, 7).px(0, 10); },
  quinquereme: (g) => { schiff(g, { y: 10 }); g.rect(4, 7, 7, 2); g.lin(8, 7, 4, 2).scheibe(4, 2, 1); },
  handelsschiff: (g) => { schiff(g, { y: 10 }); g.lin(7, 1, 7, 10).rect(3, 2, 9, 1).rect(4, 3, 7, 3).rect(5, 6, 5, 1); },

  // Mittelalter
  langschwertkaempfer: (g) => { kreuzDiag(g, [1, 1], [13, 13]); g.lin(0, 5, 4, 1).lin(14, 5, 10, 1).px(0, 13).px(14, 13); },
  pikenier: (g) => { g.lin(2, 14, 12, 1).lin(3, 14, 13, 1); g.px(13, 0).px(12, 0).px(14, 0).rect(0, 12, 4, 1); g.rect(10, 8, 4, 3); },
  armbrustschuetze: (g) => { g.rect(1, 3, 13, 1).lin(1, 3, 3, 1).lin(13, 3, 11, 1); g.lin(7, 4, 7, 13); g.lin(1, 3, 7, 6).lin(13, 3, 7, 6); g.rect(6, 1, 3, 2); },
  langbogenschuetze: (g) => { P(g, 'bogen', 5, 0); g.lin(0, 7, 14, 7).px(13, 6).px(13, 8).px(1, 6).px(1, 8); g.rect(9, 12, 4, 2); },
  ritter: (g) => { P(g, 'pferd', 0, 3); g.lin(11, 11, 14, 1).px(13, 2).px(14, 3); g.rect(9, 3, 3, 3); },
  trebuchet: (g) => { g.lin(1, 13, 7, 6).lin(13, 13, 7, 6); g.lin(7, 6, 11, 1).lin(7, 6, 3, 9).scheibe(12, 1, 1).rect(1, 13, 13, 1); g.rect(2, 9, 3, 3); },
  kundschafter: (g) => { P(g, 'kompass', 3, 3); g.lin(7, 1, 7, 2).lin(7, 13, 7, 14); g.lin(1, 7, 2, 7).lin(13, 7, 14, 7); },
  handelstross: (g) => { g.rect(1, 3, 13, 6); g.loesche(2, 4, 11, 1); g.scheibe(4, 11, 2).scheibe(10, 11, 2).loesche(4, 11, 1, 1).loesche(10, 11, 1, 1); g.rect(6, 5, 3, 3); },
  feldscher: (g) => { P(g, 'kreuz', 4, 4); g.rect(0, 12, 15, 2); },
  kogge: (g) => { schiff(g, { y: 10 }); g.rect(2, 7, 3, 3); g.lin(8, 1, 8, 10); g.rect(5, 2, 7, 5); g.loesche(6, 3, 5, 3); },
  galeasse: (g) => { schiff(g, { y: 9 }); ruder(g, 4, 10, 3, 3); dreisegel(g, 8, 1, 7); g.lin(7, 1, 7, 9); g.rect(1, 7, 3, 2); },

  // Renaissance
  musketier: (g) => { g.lin(1, 13, 13, 3).lin(2, 13, 14, 3); g.rect(11, 1, 3, 2); g.lin(0, 10, 4, 14); },
  landsknecht: (g) => { g.lin(3, 14, 10, 1).lin(2, 14, 9, 1).px(10, 0).px(9, 0).px(11, 0); g.lin(8, 13, 14, 10).rect(12, 8, 3, 3); g.rect(0, 3, 4, 4); },
  arkebusier: (g) => { g.lin(1, 12, 13, 6).lin(2, 13, 14, 6); g.rect(0, 13, 4, 2); g.px(12, 3).px(13, 2).px(11, 2).px(13, 4); },
  kuerassier: (g) => { P(g, 'pferd', 0, 3); soldat(g, 'stahl', 7, 0); g.lin(12, 8, 14, 5); },
  kanone: (g) => { g.rect(1, 6, 11, 3).rect(12, 5, 2, 5); g.scheibe(5, 11, 2).loesche(5, 11, 1, 1); g.rect(0, 7, 1, 2); g.px(14, 4).px(13, 3); },
  entdecker: (g) => { P(g, 'fernrohr', 2, 2); g.rect(0, 12, 6, 2); },
  karavelle: (g) => { schiff(g, { y: 10 }); g.lin(5, 1, 5, 10).lin(10, 3, 10, 10); dreisegel(g, 6, 1, 7); dreisegel(g, 11, 3, 5); },
  galeone: (g) => { schiff(g, { y: 10 }); g.rect(10, 7, 4, 3); g.lin(4, 3, 4, 10).lin(8, 1, 8, 10).rect(2, 3, 5, 3).rect(6, 1, 5, 4).loesche(7, 2, 3, 2); g.px(3, 9).px(6, 9); },
  fregatte: (g) => { schiff(g, { y: 10 }); g.lin(3, 4, 3, 10).lin(7, 1, 7, 10).lin(11, 4, 11, 10); dreisegel(g, 4, 4, 5); dreisegel(g, 8, 1, 7); dreisegel(g, 12, 4, 4); punkte(g, 5, 3, 11, 2); },

  // Industrie
  gewehrschuetze: (g) => { soldat(g, 'spitz', 1, 1); g.lin(10, 13, 13, 2).lin(11, 13, 14, 2).px(14, 1); },
  feldgeschuetz: (g) => { g.lin(1, 11, 12, 4).lin(1, 12, 12, 5).rect(10, 3, 3, 3); g.scheibe(5, 11, 3).loesche(5, 11, 1, 1); g.px(13, 3).px(14, 2); },
  kavallerie: (g) => { P(g, 'pferd', 0, 3); g.lin(8, 6, 14, 1).lin(8, 7, 14, 2); g.rect(9, 9, 4, 2); },
  leichter_panzer: (g) => { panzer(g, { y: 6, turm: 3, rohr: 3, breit: 9 }); },
  artillerie: (g) => { g.lin(1, 10, 13, 2).lin(1, 11, 13, 3).lin(1, 12, 13, 4); g.rect(0, 12, 5, 2).scheibe(8, 11, 3).loesche(8, 11, 1, 1); },
  flak: (g) => { g.lin(5, 10, 5, 1).lin(6, 10, 6, 1).rect(2, 10, 9, 2).rect(1, 12, 11, 2); g.lin(9, 10, 9, 3).lin(10, 10, 10, 3); },
  sanitaeter: (g) => { soldat(g, 'stahl', 1, 1); P(g, 'kreuz', 8, 5); },
  ingenieur: (g) => { P(g, 'hacke', 0, 0); g.lin(14, 0, 8, 6).lin(14, 1, 9, 6).rect(5, 9, 9, 4).loesche(6, 10, 2, 2).loesche(10, 10, 2, 2); },
  panzerschiff: (g) => { schiff(g, { y: 10 }); g.rect(4, 7, 6, 3); g.rect(10, 8, 4, 1); g.rect(6, 5, 2, 2); g.rect(1, 9, 3, 1); },
  linienschiff: (g) => { schiff(g, { y: 10 }); g.rect(2, 8, 9, 1).lin(4, 2, 4, 8).lin(8, 2, 8, 8).lin(12, 4, 12, 8); dreisegel(g, 5, 2, 5); dreisegel(g, 9, 2, 5); punkte(g, 5, 3, 9, 2); },
  tauchboot: (g) => { g.rect(1, 8, 13, 4).rect(0, 9, 15, 2).rect(5, 6, 4, 2).lin(7, 6, 7, 2).lin(7, 2, 10, 2); g.loesche(3, 9, 1, 1).loesche(11, 9, 1, 1); },
  transportschiff: (g) => { schiff(g, { y: 10 }); g.rect(2, 5, 4, 5).rect(7, 5, 4, 5).rect(12, 8, 2, 2); g.loesche(3, 6, 2, 1).loesche(8, 6, 2, 1); },
  doppeldecker: (g) => { g.rect(0, 3, 15, 2).rect(1, 9, 13, 2).lin(3, 5, 3, 9).lin(11, 5, 11, 9); g.rect(6, 1, 3, 13).rect(5, 13, 5, 1); g.loesche(7, 3, 1, 8); },

  // Moderne
  infanterie: (g) => { soldat(g, 'stahl', 1, 1); g.lin(10, 13, 13, 2).lin(11, 13, 14, 2).rect(12, 0, 3, 2); },
  fallschirmjaeger: (g) => { P(g, 'fallschirm', 3, 0); g.lin(3, 5, 7, 11).lin(11, 5, 7, 11).lin(7, 5, 7, 10); g.rect(5, 11, 5, 3); },
  panzerabwehrtrupp: (g) => { soldat(g, 'stahl', 1, 3); g.rect(0, 0, 14, 2); g.rect(11, 3, 3, 3); g.rect(13, 0, 2, 2); },
  maschinengewehr: (g) => { g.lin(7, 8, 3, 14).lin(7, 8, 11, 14).lin(7, 8, 7, 14); g.rect(2, 4, 11, 3); g.rect(13, 5, 2, 1); g.px(4, 3).px(5, 2); },
  panzer: (g) => { panzer(g, { y: 6, turm: 5, rohr: 7, breit: 11 }); },
  schwerer_panzer: (g) => { panzer(g, { y: 4, turm: 7, rohr: 8, hoehe: 4, breit: 13 }); g.rect(6, 3, 3, 1); },
  kampfhubschrauber: (g) => { P(g, 'heli', 0, 4); g.lin(5, 3, 9, 3); g.rect(0, 0, 15, 1); g.rect(7, 1, 1, 3); g.lin(13, 8, 14, 10); },
  haubitze: (g) => { g.lin(1, 10, 12, 1).lin(2, 10, 13, 1).lin(3, 10, 14, 1); g.rect(0, 10, 9, 3).scheibe(11, 11, 3).loesche(11, 11, 1, 1); g.rect(0, 13, 12, 1); },
  flakpanzer: (g) => { panzer(g, { y: 9, turm: 5, hoehe: 3, breit: 11, rohr: 0 }); g.lin(5, 9, 3, 1).lin(9, 9, 11, 1).lin(6, 9, 4, 1).lin(10, 9, 12, 1); },
  feldlazarett: (g) => { g.kasten(0, 4, 15, 10); P(g, 'kreuz', 4, 5); g.lin(0, 4, 7, 0).lin(14, 4, 7, 0); },
  fernaufklaerer: (g) => { P(g, 'jagd', 0, 1); P(g, 'augen', 3, 9).loesche(3, 13, 9, 3); g.loesche(0, 9, 3, 6); },
  lastwagenkonvoi: (g) => { g.rect(0, 4, 9, 6).rect(9, 6, 5, 4).rect(10, 5, 3, 1); g.scheibe(3, 11, 2).scheibe(11, 11, 2).loesche(3, 11, 1, 1).loesche(11, 11, 1, 1); g.loesche(1, 5, 7, 1); },
  frachter: (g) => { schiff(g, { y: 11 }); g.rect(1, 6, 3, 3).rect(4, 6, 3, 3).rect(7, 7, 2, 2).rect(10, 3, 4, 6); g.loesche(2, 7, 1, 1).loesche(5, 7, 1, 1); g.px(11, 1).px(12, 1); },
  zerstoerer: (g) => { g.rect(0, 10, 15, 2).rect(2, 12, 11, 1); g.rect(9, 6, 3, 4).rect(5, 8, 3, 2).lin(10, 6, 10, 3).rect(1, 8, 2, 2); g.lin(7, 8, 7, 4).lin(5, 4, 9, 4); },
  kreuzer: (g) => { g.rect(0, 10, 15, 2).rect(1, 12, 13, 1); g.rect(2, 8, 4, 2).rect(9, 8, 4, 2).rect(6, 5, 3, 5); g.rect(0, 8, 2, 1).rect(13, 8, 2, 1); g.lin(7, 5, 7, 2); },
  schlachtschiff: (g) => { g.rect(0, 11, 15, 2).rect(1, 13, 13, 1); g.rect(1, 8, 3, 3).rect(5, 8, 3, 3).rect(10, 8, 3, 3); g.rect(0, 9, 1, 1).rect(4, 9, 1, 1).rect(13, 9, 2, 1); g.rect(6, 4, 3, 4).lin(7, 4, 7, 1); },
  u_boot: (g) => { g.rect(1, 9, 13, 3).rect(0, 10, 15, 1).rect(6, 6, 3, 3).lin(7, 6, 7, 3).lin(7, 3, 10, 3); g.loesche(3, 10, 1, 1).loesche(11, 10, 1, 1); g.rect(1, 12, 13, 1); },
  flugzeugtraeger: (g) => { g.rect(0, 9, 15, 2).rect(1, 11, 13, 1).rect(11, 6, 3, 3); g.lin(2, 7, 7, 7).lin(4, 6, 4, 8).lin(2, 8, 6, 8).px(1, 6); g.rect(3, 4, 1, 3); },
  jagdflugzeug: (g) => { P(g, 'jagd', 0, 1); g.rect(6, 12, 3, 2); g.rect(5, 0, 5, 1); },
  bomber: (g) => { g.rect(6, 0, 3, 14).rect(0, 5, 15, 3).rect(2, 3, 2, 2).rect(11, 3, 2, 2).rect(4, 12, 7, 2); g.loesche(1, 6, 13, 1); g.rect(7, 1, 1, 1); },
  sturzkampfbomber: (g) => { g.rect(6, 2, 3, 12).lin(0, 2, 6, 8).lin(14, 2, 8, 8).lin(0, 3, 6, 9).lin(14, 3, 8, 9); g.rect(5, 12, 5, 2).rect(7, 0, 1, 3); g.rect(4, 13, 7, 1); },
  marschflugkoerper: (g) => { g.rect(0, 6, 11, 3).rect(11, 7, 2, 1).px(13, 7).lin(2, 6, 0, 3).lin(2, 8, 0, 11).rect(3, 4, 2, 2).rect(3, 9, 2, 2); g.px(14, 7); },

  // Atomzeit
  moderne_infanterie: (g) => { soldat(g, 'visier', 1, 1); g.lin(10, 13, 13, 2).lin(11, 13, 14, 2).rect(12, 0, 3, 1).rect(0, 1, 1, 6); },
  panzergrenadier: (g) => { soldat(g, 'stahl', 1, 0); g.rect(0, 9, 15, 2).scheibe(3, 12, 1).scheibe(7, 12, 1).scheibe(11, 12, 1); g.lin(10, 8, 14, 1); },
  moderne_panzerabwehr: (g) => { soldat(g, 'barett', 0, 4); g.rect(6, 2, 8, 3).lin(14, 2, 14, 0).lin(12, 1, 14, 0).rect(5, 3, 2, 1); g.rect(9, 6, 4, 2); },
  raketenwerfer: (g) => { g.rect(0, 11, 15, 2); for (let i = 0; i < 3; i++) { P(g, 'rakete', 1 + i * 4, 1).loesche(1 + i * 4, 10, 3, 1); } },
  moderner_kampfpanzer: (g) => { panzer(g, { y: 5, turm: 5, rohr: 8, hoehe: 3, breit: 13 }); g.rect(4, 3, 7, 2).px(10, 2).rect(7, 2, 1, 1); },
  raketenartillerie: (g) => { g.rect(0, 11, 15, 3); g.lin(2, 10, 12, 2).lin(3, 10, 13, 2).lin(4, 10, 14, 3); g.rect(10, 1, 3, 2).px(14, 1).px(13, 0); },
  flugabwehrraketen: (g) => { g.rect(0, 12, 15, 2); g.lin(3, 11, 2, 2).lin(7, 11, 7, 1).lin(11, 11, 12, 2); g.lin(4, 11, 3, 2).lin(8, 11, 8, 1).lin(12, 11, 13, 2); g.px(2, 1).px(3, 1).px(7, 0).px(8, 0).px(12, 1).px(13, 1); },
  lenkwaffenzerstoerer: (g) => { g.rect(0, 10, 15, 2).rect(1, 12, 13, 1); g.rect(4, 7, 7, 3); g.lin(7, 7, 7, 3); g.ring(7, 2, 1); punkte(g, 4, 2, 9, 3); g.rect(11, 8, 3, 1); },
  raketenkreuzer: (g) => { g.rect(0, 11, 15, 2).rect(1, 13, 13, 1); g.rect(5, 8, 5, 3); for (let i = 0; i < 4; i++) g.lin(1 + i * 3 + 1, 7, 3 + i * 3, 1); g.rect(10, 7, 4, 1); },
  atom_u_boot: (g) => { g.rect(1, 9, 13, 3).rect(0, 10, 15, 1).rect(6, 7, 3, 2).lin(7, 7, 7, 5); P(g, 'atom', 4, 0).loesche(4, 4, 7, 1).loesche(4, 3, 7, 1); g.rect(1, 12, 13, 1); g.loesche(3, 10, 1, 1).loesche(11, 10, 1, 1); },
  supertraeger: (g) => { g.rect(0, 10, 15, 3).rect(1, 13, 13, 1).rect(10, 5, 4, 5).rect(9, 3, 2, 2); g.lin(1, 8, 7, 8).lin(3, 6, 3, 9).lin(1, 4, 6, 4).lin(3, 2, 3, 5).px(8, 7).px(8, 3); },
  landungsschiff: (g) => { g.rect(2, 9, 12, 3).rect(1, 12, 13, 1).lin(2, 9, 0, 13).rect(0, 13, 2, 1); g.rect(5, 6, 4, 3).rect(10, 5, 3, 4).loesche(6, 7, 2, 1); g.lin(0, 9, 1, 8); },
  duesenjaeger: (g) => { P(g, 'jagd', 0, 0); g.loesche(0, 4, 15, 1).loesche(1, 5, 1, 1).loesche(13, 5, 1, 1); g.lin(0, 9, 5, 4).lin(14, 9, 9, 4).rect(6, 11, 3, 3); },
  tarnkappenbomber: (g) => { P(g, 'tarn', 0, 3); g.lin(0, 12, 14, 12).rect(5, 11, 5, 1).rect(6, 2, 3, 1); g.loesche(3, 11, 1, 1).loesche(11, 11, 1, 1); },
  lenkrakete: (g) => { P(g, 'rakete', 5, 0); g.lin(2, 12, 5, 8).lin(12, 12, 9, 8).rect(1, 12, 3, 1).rect(11, 12, 3, 1); g.rect(6, 10, 3, 4).rect(6, 13, 3, 1); },
  atomwaffe: (g) => { g.scheibe(7, 4, 2); g.rect(3, 6, 9, 2).rect(5, 8, 5, 2).rect(6, 10, 3, 4); g.rect(2, 2, 2, 2).rect(11, 2, 2, 2).px(1, 4).px(13, 4); g.loesche(4, 7, 1, 1).loesche(10, 7, 1, 1); },
};

/** Hilfsfunktionen für Aufräumarbeiten der Entwürfe oben. */
const ZUSATZ = {};

const CACHE = new Map();
/** Das Symbol einer Einheit als 15 Zeilen Text ('#' = weißer Pixel), oder null, wenn es keins gibt. */
export function symbolMuster(typ) {
  if (CACHE.has(typ)) return CACHE.get(typ);
  const f = Z[typ];
  let out = null;
  if (f) { const g = new Gitter(); f(g); if (ZUSATZ[typ]) ZUSATZ[typ](g); out = g.zeilen(); }
  CACHE.set(typ, out);
  return out;
}

export const SYMBOL_IDS = Object.keys(Z);
export const sternMuster = (n) => { const g = new Gitter(); for (let i = 0; i < n; i++) stern(g, 1 + i * 3, 1); return g.zeilen().slice(0, 3); };
