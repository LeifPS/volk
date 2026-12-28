# Alle Einheiten. Jede Einheit = 1 bis 6 Figuren (U[...]['fig']: Modell, x, y, Drehung) mit Animationsart
from figuren import *
from tiere import elefant, kamel
from bauten import ring
import sys
M = {}; U = {}
AUFST = {1: [(0, 0)], 2: [(-.13, .05), (.13, -.05)], 3: [(-.16, -.07), (.16, -.07), (0, .13)], 4: [(-.18, -.10), (.09, -.13), (-.08, .12), (.19, .09)], 5: [(-.20, -.08), (0, -.14), (.20, -.08), (-.11, .13), (.11, .13)], 6: [(-.22, -.10), (0, -.14), (.22, -.10), (-.22, .12), (0, .10), (.22, .12)]}
def eintragen(name, modelle, n, anim, weit=1.0, **o):
    P = AUFST[n]; U[name] = dict(fig=[[modelle[i % len(modelle)], round(x * weit, 3), round(y * weit, 3)] for i, (x, y) in enumerate(P)], anim=anim, **o)
def modell(name, m, anim, **d): M[name] = (m, dict(daten=dict(anim=anim, **d)))
def inf(name, n=4, anim='nah', kf='haar', w=None, w2=None, s=None, r=None, p=None, varianten=2, weit=1.0, gr=1.0, feuer=None, **kleid):
    N = []
    for v in range(varianten):
        m = Form().saat(v + 7)
        with m.bei(s_=HOCH * gr):
            hv = (v * 2 + len(name)) % 4; b = mensch(m, haut=hv, **kleid)
            if p: [panzerung(m, b, *(q if isinstance(q, tuple) else (q,))) for q in (p if isinstance(p, list) else [p])]
            if kf: kopf(m, b, *(kf if isinstance(kf, tuple) else (kf,)), haut=hv) if not isinstance(kf, tuple) else kopf(m, b, kf[0], hv, kf[1])
            if w: waffe(m, b, *(w if isinstance(w, tuple) else (w,))) if not isinstance(w, tuple) else waffe(m, b, w[0], 11, w[1])
            if w2: waffe(m, b, w2, 12)
            if s: schild(m, b, s)
            if r: ruecken(m, b, *(r if isinstance(r, tuple) else (r,)))
        k = f'e_{name}_{v}'; modell(k, m, 'mensch', art=anim, gr=HOCH * gr); N.append(k)
    eintragen(name, N, n, 'mensch', weit, art=anim, **({'feuer': feuer} if feuer else {}))
F_ = ('fell', '#8a6a48'); L_ = ('leder', '#7a5535'); BEIN = ('haut', '#b98058'); LEIN = ('leinen', '#e0d4b8'); GRAU = ('stoff', '#6d7258'); FELD = ('stoff', '#7a7a5c'); DUNKEL = ('stoff', '#3c4048'); TARN = ('stoff', '#6a7252'); GRAUB = ('stoff', '#5f6670')
# ---------- Zivile, Späher, Händler zu Fuß, Heiler ----------
inf('siedler', 4, 'zivil', 'strohhut', 'wander', r='buendel', tunika=LEIN, hose=L_, rock=.12)
inf('arbeiter', 3, 'arbeiter', 'stirnband', ('hacke', 'fels'), tunika=LEIN, aermel=('haut', '#b98058'), hose=L_, rock=.08)
inf('gesandter', 2, 'zivil', 'turban', 'stab', w2='rolle', tunika=('volk',), hose=LEIN, rock=.34, r='umhang')
inf('spion', 1, 'zivil', ('kapuze', '#3a3440'), 'rolle', tunika=('stoff', '#3a3440'), hose=('stoff', '#2c2830'), rock=.22, r='umhang', varianten=1)
inf('ingenieur', 3, 'arbeiter', 'zylinder', 'hammer', w2='rolle', tunika=('stoff', '#5a4a3a'), hose=('stoff', '#3a3a40'), p='schaerpe', rock=.10)
inf('spaeher', 2, 'zivil', ('kapuze', '#5a6a3a'), 'speer', tunika=('stoff', '#6a7a44'), hose=L_, rock=.10, r='koecher', weit=1.1)
inf('kundschafter', 2, 'zivil', ('kapuze', '#4a5a3a'), 'langbogen', tunika=('stoff', '#5a6a40'), hose=L_, rock=.14, r='umhang')
inf('entdecker', 2, 'gewehr', 'barett', 'arkebuse', tunika=('stoff', '#8a5a34'), hose=('volk',), rock=.10, r='rucksack')
inf('feldscher', 2, 'zivil', ('filzhut', '#e4dcc8'), 'koffer', w2='stab', tunika=LEIN, hose=L_, rock=.24, p='schaerpe'); inf('sanitaeter', 3, 'zivil', 'sani', 'koffer', tunika=('stoff', '#e8e6de'), hose=('stoff', '#4a4e58'), rock=.10, p='schaerpe')
inf('nanomediziner', 3, 'zivil', ('plasma', None), 'geraet', w2='koffer', tunika=('keramik',), hose=('volk',), r='tank', p='keramik')
# ---------- Nahkampf ----------
inf('krieger', 4, 'nah', 'haar', 'keule', s='rund', tunika=F_, aermel=BEIN, hose=BEIN, rock=.09, dick=1.05, bart='#3a2718')
inf('speertraeger', 4, 'speer', 'stirnband', 'speer', s='rund', tunika=('volk',), aermel=BEIN, hose=BEIN, rock=.11)
inf('schwertkaempfer', 4, 'nah', 'leder', 'schwert', s='rund', tunika=('volk',), hose=L_, rock=.13, p='kette')
inf('hoplit', 4, 'speer', 'bronze', 'speer', s='hoplon', tunika=LEIN, aermel=BEIN, hose=BEIN, rock=.10, p='bronze', r='umhang')
inf('legionaer', 5, 'nah', 'roem', 'schwert', s='scutum', tunika=('volk',), aermel=BEIN, hose=BEIN, rock=.13, p='segment')
inf('langschwertkaempfer', 4, 'zweihand', 'topf', 'langschwert', tunika=('volk',), hose=('eisen', '#8a9095'), aermel=('eisen', '#8a9095'), unterarm=('eisen', '#8a9095'), rock=.18, p='platte')
inf('pikenier', 5, 'pike', 'kettenhut', 'sarissa', tunika=('volk',), hose=('stoff', '#5a4a3a'), rock=.14, p='kette')
inf('musketier', 4, 'gewehr', ('filzhut', '#3a3036'), 'muskete', tunika=('volk',), hose=('stoff', '#c8b894'), rock=.14, p='schaerpe', r='umhang', feuer='pulver')
inf('landsknecht', 4, 'pike', 'barett', 'hellebarde', tunika=('volk',), aermel=('stoff', '#e8d8a0'), hose=('stoff', '#c8a03a'), rock=.08, dick=1.08, p='platte')
inf('gewehrschuetze', 4, 'gewehr', 'tschako', 'muskete', tunika=('volk',), hose=('stoff', '#e8e4d8'), r='tornister', rock=.10, p='schaerpe', feuer='pulver')
inf('grenadier', 4, 'wurf', 'tschako', 'granate', w2='karabiner' if False else None, tunika=('volk',), hose=DUNKEL, r='tornister', rock=.10, dick=1.08, p='schaerpe', feuer='granate')
inf('infanterie', 5, 'gewehr', 'stahl', 'gewehr', tunika=FELD, hose=FELD, r='tornister', p='schaerpe', rock=.07, feuer='schuss')
inf('fallschirmjaeger', 4, 'gewehr', ('stahl', '#4f5a40'), 'mp', tunika=TARN, hose=TARN, r='schirm', feuer='salve')
inf('panzerabwehrtrupp', 3, 'schulter', 'stahl', 'panzerfaust', tunika=FELD, hose=FELD, r='tornister', p='schaerpe', feuer='rakete')
inf('moderne_infanterie', 5, 'gewehr', 'modern', 'mp', tunika=TARN, hose=TARN, p=['weste', 'schaerpe'], r=('rucksack', '#5a6248'), feuer='salve')
inf('moderne_panzerabwehr', 3, 'schulter', 'modern', 'rohr', tunika=TARN, hose=TARN, p=['weste', 'schaerpe'], feuer='rakete')
inf('exoskelett_infanterie', 4, 'gewehr', 'visier', 'energie', tunika=DUNKEL, hose=DUNKEL, handschuh=('titan', '#6a717c'), p=['exo', 'schaerpe'], dick=1.1, gr=1.06, feuer='salve')
inf('lenkwaffentrupp', 3, 'schulter', 'visier', 'rohr', tunika=DUNKEL, hose=DUNKEL, handschuh=('titan', '#6a717c'), p=['weste', 'schaerpe'], r='tank', feuer='rakete')
inf('plasmagrenadier', 4, 'gewehr', 'plasma', ('energie', ('glut', '#ffb45a')), tunika=GRAUB, hose=GRAUB, handschuh=('keramik',), p='keramik', dick=1.08, feuer='plasma')
inf('plasmalanzen_trupp', 4, 'pike', 'plasma', 'plasmalanze', tunika=GRAUB, hose=GRAUB, handschuh=('keramik',), p='keramik', s='energie', dick=1.08, feuer='plasma')
inf('raumlandetruppe', 4, 'gewehr', 'raum', ('energie', ('neon', '#a88cff')), tunika=('kunststoff', '#dfe3e8'), hose=('kunststoff', '#dfe3e8'), handschuh=('volk',), r='jet', p='exo', dick=1.15, feuer='laser')
# ---------- Fernkampf ----------
inf('schleuderer', 4, 'schleuder', 'stirnband', 'schleuder', tunika=LEIN, aermel=BEIN, hose=BEIN, rock=.10, p='schaerpe', feuer='stein')
inf('bogenschuetze', 4, 'bogen', 'stirnband', None, w2='bogen', tunika=('volk',), aermel=BEIN, hose=BEIN, rock=.12, r='koecher', feuer='pfeil')
inf('kompositbogenschuetze', 4, 'bogen', 'leder', None, w2='komposit', tunika=('volk',), hose=L_, rock=.16, r='koecher', p='schaerpe', feuer='pfeil')
inf('armbrustschuetze', 4, 'gewehr', 'kettenhut', 'armbrust', tunika=('volk',), hose=('stoff', '#5a4a3a'), rock=.15, r='koecher', feuer='pfeil')
inf('langbogenschuetze', 4, 'bogen', ('kapuze', None), None, w2='langbogen', tunika=('stoff', '#5f7a3c'), hose=L_, rock=.14, r='koecher', p='schaerpe', feuer='pfeil')
inf('arkebusier', 4, 'gewehr', 'morion', 'arkebuse', tunika=('volk',), hose=('stoff', '#c8a03a'), rock=.09, p='platte', feuer='pulver')
inf('plasmawerfer_trupp', 3, 'schulter', 'plasma', ('energie', ('glut', '#ffb45a')), tunika=GRAUB, hose=GRAUB, p='keramik', r='tank', dick=1.1, feuer='plasma')
inf('railgun_schuetzen', 3, 'gewehr', 'raum', 'schiene', tunika=('kunststoff', '#c8ccd4'), hose=('kunststoff', '#c8ccd4'), handschuh=('volk',), p='exo', r='tank', dick=1.1, feuer='laser')
inf('strahlenkanonier', 3, 'gewehr', 'stern', 'strahler', tunika=('keramik',), hose=('volk',), handschuh=('keramik',), p='keramik', r=('jet', '#fff0c0'), dick=1.05, feuer='strahl')
# ---------- Berittene ----------
PF = [('#7a4f2e', '#2a1c12'), ('#4a3020', '#1a100a'), ('#c8b89a', '#f0e8d8'), ('#9a6a3c', '#e8d8b0')]
def reiter(name, n=3, art='reiter_nah', kf='haar', w=None, w2=None, s=None, r=None, p=None, ruest=None, decke=None, feuer=None, varianten=2, **kleid):
    N = []
    for v in range(varianten):
        m = Form().saat(v + 11); gr = HOCH * 1.42
        with m.bei(s_=gr): pferd(m, *PF[(v + len(name)) % 4], ruestung=ruest, decke=decke)
        with m.bei(0, .0, gr * .655 - HOCH * .50, s_=HOCH):
            b = mensch(m, haut=(v + len(name)) % 4, eltern=0, tris=480, **kleid)
            if p: panzerung(m, b, p)
            kopf(m, b, *(kf if isinstance(kf, tuple) else (kf,)), haut=v) if not isinstance(kf, tuple) else kopf(m, b, kf[0], v, kf[1])
            if w: waffe(m, b, w)
            if w2: waffe(m, b, w2, 12)
            if s: schild(m, b, s)
            if r: ruecken(m, b, r)
        k = f'e_{name}_{v}'; modell(k, m, 'reiter', art=art, gr=gr, gh=HOCH); N.append(k)
    eintragen(name, N, n, 'reiter', 1.5, art=art, **({'feuer': feuer} if feuer else {}))
reiter('berittener_bogenschuetze', 3, 'reiter_bogen', ('filzhut', '#8a4a2c'), None, 'komposit', r='koecher', tunika=('volk',), hose=L_, rock=.14, feuer='pfeil')
reiter('reiter', 3, 'reiter_nah', 'leder', 'speer', None, 'rund', tunika=('volk',), hose=L_, rock=.12)
reiter('ritter', 3, 'reiter_lanze', 'topf', 'lanze', None, 'kite', tunika=('volk',), hose=('stahl', '#b4babf'), aermel=('stahl', '#b4babf'), unterarm=('stahl', '#b4babf'), rock=.14, p='platte', ruest='stahl', decke=True)
reiter('kuerassier', 3, 'reiter_nah', 'morion', 'saebel', tunika=('stoff', '#e0d8c4'), hose=L_, rock=.12, p='platte', decke=True)
reiter('kavallerie', 3, 'reiter_nah', 'tschako', 'saebel', tunika=('volk',), hose=DUNKEL, p='schaerpe', rock=.08, r='umhang', decke=True)
# Kriegselefant
m = Form().saat(4); elefant(m, .62, tris=1200)
with m.bei(s_=.62, knochen=0): m.stoff('volk'); m.kugel(0, -.02, .70, (.235, .30, .19), 14, -10, 90); m.stoff('gold'); m.kugel(0, -.02, .655, (.24, .305, .02), 14, -45, 45); m.stoff('holz'); m.quader(0, -.06, .86, .30, .32, .15, .01, 1.1); m.stoff('volkholz'); [m.quader(0, -.06 + s * .17, .90, .30, .012, .06) for s in (-1, 1)]
for i, (x, y) in enumerate(((0, .26), (0, -.10))):
    with m.bei(x * .62, y * .62 * .7, .62 * (.80 if i else .84) - HOCH * (.36 if i else .50), s_=HOCH): b = mensch(m, haut=i + 1, eltern=0, tris=380, tunika=('volk',) if i else LEIN, aermel=BEIN, rock=.05); kopf(m, b, 'turban' if not i else 'leder', i); waffe(m, b, 'speer' if i else 'wander')
modell('e_kriegselefant_0', m, 'elefant', art='elefant', gr=.62, gh=HOCH); eintragen('kriegselefant', ['e_kriegselefant_0'], 1, 'elefant')
# Streitwagen
def gespann(m, n=2, f=0, abst=.13, y=.30, gr=HOCH * 1.36):
    for i in range(n):
        with m.bei((i - (n - 1) / 2) * abst, y, 0, s_=gr): pferd(m, *PF[(f + i) % 4], sattel=False, tris=420)
m = Form().saat(5); gespann(m); w0 = m.gelenk(0, -.10, .10, -1); wr = m.gelenk(.15, -.10, .10, w0); wl = m.gelenk(-.15, -.10, .10, w0); m.kn = w0; m.stoff('volkholz'); m.quader(0, -.10, .10, .22, .18, .015); m.stoff('leder'); m.zug([(-.11, .0), (-.08, .035), (.08, .035), (.11, 0), (.11, -.18), (.10, -.18), (.10, -.005), (.075, .025), (-.075, .025), (-.10, -.005), (-.10, -.18), (-.11, -.18)], .11, .11, 1); m.stoff('gold'); m.quader(0, .035, .165, .06, .012, .05); m.stoff('dunkelholz'); m.stab((0, -.02, .11), (0, .30, .19), .010, 5); m.stab((-.09, .30, .20), (.09, .30, .20), .008, 5); m.kn = 0; m.rad(.15, -.10, .10, .10, .018, 6, 'dunkelholz', wr); m.rad(-.15, -.10, .10, .10, .018, 6, 'dunkelholz', wl)
for i, x in enumerate((-.05, .055)):
    with m.bei(x, -.10 - .02 * i, .115, s_=HOCH * .98): b = mensch(m, haut=i, eltern=w0, tris=420, tunika=('volk',) if i else LEIN, aermel=BEIN, hose=BEIN, rock=.13); kopf(m, b, 'leder' if i else 'stirnband', i); (waffe(m, b, 'bogen', 12), ruecken(m, b, 'koecher')) if i else None
modell('e_streitwagen_0', m, 'gespann', art='streitwagen', gr=HOCH * 1.36, gh=HOCH, pferde=2, leute=2); eintragen('streitwagen', ['e_streitwagen_0'], 1, 'gespann', feuer='pfeil')
# ---------- Karawanen und Wagen ----------
for v in range(2): m = Form().saat(v + 3); kamel(m, .47, ('#c49a62', '#b08850')[v]); modell(f'e_karawane_{v}', m, 'vierbeiner', gr=.47)
m = Form().saat(9)
with m.bei(s_=HOCH): b = mensch(m, haut=1, tunika=('volk',), hose=LEIN, rock=.30); kopf(m, b, 'turban', 1); waffe(m, b, 'wander')
modell('e_karawane_f', m, 'mensch', art='zivil', gr=HOCH); U['karawane'] = dict(fig=[['e_karawane_0', -.14, .02], ['e_karawane_1', .16, -.12], ['e_karawane_f', .06, .24]], anim='mix')
def planwagen(m, y=-.18, plane=True, last=None, rad=.085):
    w0 = m.gelenk(0, y, .10, -1); R = [m.gelenk(s * .13, y + q, rad, w0) for q in (.13, -.13) for s in (1, -1)]; m.kn = w0; m.stoff('volkholz'); m.quader(0, y, .10, .21, .38, .06, 0, 1.06); m.stoff('dunkelholz'); m.stab((0, y + .2, .10), (0, y + .52, .16), .010, 5)
    if plane: m.stoff('leinen'); m.schlauch([(0, y - .19, .155), (0, y - .17, .16), (0, y + .17, .16), (0, y + .19, .155)], [.10, .115, .115, .10], 14); m.stoff('volk'); m.schlauch([(0, y - .03, .16), (0, y + .03, .16)], .117, 14, False)
    if last: last(m, y)
    m.kn = 0; [m.rad(s * .13, y + q, rad, rad, .018, 6, 'dunkelholz', R[i * 2 + j]) for i, q in enumerate((.13, -.13)) for j, s in enumerate((1, -1))]; return w0
m = Form().saat(6); gespann(m, 2, 0, .13, .26); w0 = planwagen(m)
with m.bei(0, -.02, .15 - HOCH * .25, s_=HOCH): b = mensch(m, haut=0, eltern=w0, tris=420, tunika=LEIN, hose=L_, rock=.0); kopf(m, b, 'filzhut', 0)
modell('e_handelstross_0', m, 'gespann', art='kutsche', gr=HOCH * 1.36, gh=HOCH, pferde=2, leute=1, raeder=4); eintragen('handelstross', ['e_handelstross_0'], 1, 'gespann')
def raeder(m, P, r, b, wanne, felge='stahl', art='reifen'):
    K = [m.gelenk(x, y, r, wanne) for x, y in P]; [(m.reifen(x, y, r, r, b, k, felge) if art == 'reifen' else m.rad(x, y, r, r, b, 8, 'eisen', k)) for (x, y), k in zip(P, K)]; return K
m = Form().saat(7); w0 = m.gelenk(0, 0, .1, -1); m.kn = w0; m.stoff('dunkelmetall'); m.schlauch([(0, .02, .17), (0, .30, .17)], .065, 14); m.stoff('volklack'); m.schlauch([(0, .10, .17), (0, .13, .17)], .067, 14, False); m.stoff('dunkelmetall'); m.zyl(0, .26, .22, .020, .13, 10, .026); m.rauch(0, .26, .36, 1.2); m.stoff('bronze'); m.kuppel(0, .14, .225, .025, .03, 10); m.stoff('dunkelholz'); m.quader(0, -.08, .08, .16, .20, .06); m.stoff('volklack'); [m.quader(sx * .075, -.08 + sy * .09, .14, .008, .008, .15) for sx in (-1, 1) for sy in (-1, 1)]; m.quader(0, -.08, .29, .19, .24, .012); m.kn = 0; raeder(m, [(.10, -.10), (-.10, -.10)], .10, .025, w0, art='rad'); raeder(m, [(.085, .24), (-.085, .24)], .060, .022, w0, art='rad'); m.kn = w0; [(m.stoff('holz'), m.quader(0, y, .07, .17, .26, .07, 0, 1.05), m.stoff('leinen'), m.kugel(0, y, .14, (.08, .12, .05), 10, 0, 90)) for y in (-.36, -.68)]; m.kn = 0; raeder(m, [(s * .10, y) for y in (-.36, -.68) for s in (1, -1)], .055, .02, w0, art='rad'); modell('e_dampftreck_0', m, 'fahrzeug', art='lok'); eintragen('dampftreck', ['e_dampftreck_0'], 1, 'fahrzeug')
def lkw(m, f='#5d6648', plane=True, l=.42):
    w0 = m.gelenk(0, 0, .06, -1); m.kn = w0; m.stoff('volklack'); m.quader(0, l * .34, .055, .15, .13, .13, .012, .94); m.quader(0, l * .52, .055, .13, .07, .07, .01); m.stoff('fenster'); m.quader(0, l * .345, .115, .152, .125, .045, 0, .95); m.stoff('dunkelmetall'); m.quader(0, 0, .045, .11, l * 1.05, .018); m.stoff('eisen', f, met=.1, rau=.8); m.quader(0, -l * .16, .06, .16, l * .66, .05)
    if plane: m.stoff('stoff', f); m.schlauch([(0, -l * .48, .11), (0, l * .16, .11)], .080, 12, flach=1.15)
    m.kn = 0; raeder(m, [(s * .075, y) for y in (l * .42, -l * .10, -l * .34) for s in (1, -1)], .038, .03, w0); return w0
for v in range(2): m = Form().saat(v); lkw(m, ('#7a6a4a', '#5d6648')[v]); modell(f'e_lastwagenkonvoi_{v}', m, 'fahrzeug')
U['lastwagenkonvoi'] = dict(fig=[['e_lastwagenkonvoi_0', -.13, .18], ['e_lastwagenkonvoi_1', .14, -.10], ['e_lastwagenkonvoi_0', -.16, -.36]], anim='fahrzeug')
# ---------- Belagerung, Geschütze ----------
def mannschaft(m, P, kleid, kf, haut0=0, w=None):
    for i, (x, y, rz) in enumerate(P):
        with m.bei(x, y, 0, rz=rz, s_=HOCH): b = mensch(m, haut=(haut0 + i) % 4, tris=400, **kleid); kopf(m, b, kf if isinstance(kf, str) else kf[0], (haut0 + i) % 4, None if isinstance(kf, str) else kf[1]); waffe(m, b, w) if w and i == 0 else None
def geschuetz(name, bau, P, kleid, kf, feuer, raederP=None, rad_r=.075, art='rad', w=None, rueck=1):
    m = Form().saat(8); g0 = m.gelenk(0, 0, .08, -1); g1 = m.gelenk(*bau.dreh, g0); K = raeder(m, raederP, rad_r, .022, g0, art=art) if raederP else []; m.kn = g0; bau(m, g0, g1); m.kn = 0; mannschaft(m, P, kleid, kf, len(name), w); modell(f'e_{name}_0', m, 'geschuetz', leute=len(P), raeder=len(K), gh=HOCH, wurf=getattr(bau, 'wurf', 0)); eintragen(name, [f'e_{name}_0'], 1, 'geschuetz', feuer=feuer)
def b_ramme(m, g0, g1):
    m.stoff('dunkelholz'); m.quader(0, 0, .06, .26, .50, .025); [m.stab((sx * .12, sy * .20, .08), (0, sy * .20, .36), .012, 5) for sx in (-1, 1) for sy in (-1, 1)]; m.stoff('leder', '#8a6238'); m.satteldach(0, 0, .22, .26, .48, .15, .03, .012); m.stoff('volk'); m.quader(0, .255, .20, .10, .004, .10); m.kn = g1; m.stoff('rinde'); m.stab((0, -.26, .17), (0, .32, .17), .034, 9); m.stoff('bronze'); m.zyl(0, .32, .17, .042, .07, 9, .018, achse='y'); m.stoff('leinen'); [m.stab((0, y, .19), (0, y, .33), .004, 4) for y in (-.15, .15)]
b_ramme.dreh = (0, 0, .33); b_ramme.wurf = 2
geschuetz('rammbock', b_ramme, [(-.21, -.10, 0), (.21, -.10, 0), (-.21, .12, 0), (.21, .12, 0)], dict(tunika=('volk',), aermel=BEIN, hose=BEIN, rock=.12), 'leder', None, [(s * .14, y) for y in (.16, -.16) for s in (1, -1)], .065)
def b_katapult(m, g0, g1):
    m.stoff('holz'); [m.quader(s * .08, 0, .07, .025, .44, .035) for s in (-1, 1)]; [m.quader(0, y, .07, .18, .025, .03) for y in (-.20, .06, .20)]; [m.stab((s * .08, .06, .10), (s * .08, .10, .28), .012, 5) for s in (-1, 1)]; m.stab((-.09, .10, .28), (.09, .10, .28), .014, 6); m.stoff('volk'); m.stab((-.05, .10, .285), (.05, .10, .285), .018, 7); m.kn = g1; m.stoff('hellholz'); m.stab((0, .04, .11), (0, -.22, .17), .013, 6); m.stoff('dunkelholz'); m.kugel(0, -.24, .185, (.035, .035, .022), 9, -90, 10); m.stoff('fels'); m.kugel(0, -.24, .195, .024, 7); m.stoff('leinen'); m.zyl(-.07, .04, .11, .022, .14, 8, achse='x')
b_katapult.dreh = (0, .04, .11); b_katapult.wurf = 1
geschuetz('katapult', b_katapult, [(-.22, -.12, .3), (.22, -.06, -.3)], dict(tunika=('volk',), aermel=BEIN, hose=BEIN, rock=.12), 'leder', 'stein', [(s * .115, y) for y in (.17, -.17) for s in (1, -1)], .065)
def b_ballista(m, g0, g1):
    m.stoff('holz'); [m.stab((0, 0, .19), (math.cos(w) * .16, math.sin(w) * .16, .0), .013, 5) for w in (.8, 2.3, 4.7)]; m.quader(0, -.02, .19, .05, .46, .03); m.stoff('dunkelholz'); [m.quader(s * .06, .16, .16, .035, .04, .11) for s in (-1, 1)]; m.stoff('leinen'); [m.zyl(s * .06, .16, .155, .013, .12, 7) for s in (-1, 1)]; m.stoff('holz'); [m.stab((s * .06, .16, .22), (s * .22, .10, .22), .010, 5, .006) for s in (-1, 1)]; m.stoff('volk'); m.quader(0, .185, .17, .07, .004, .08); m.kn = g1; m.stoff('leinen'); [m.stab((s * .22, .10, .22), (0, -.10, .225), .003, 3) for s in (-1, 1)]; m.stoff('hellholz'); m.stab((0, -.12, .23), (0, .22, .23), .007, 5); m.stoff('eisen'); m.zyl(0, .22, .23, .014, .05, 4, .001, achse='y')
b_ballista.dreh = (0, 0, .22)
geschuetz('ballista', b_ballista, [(-.20, -.16, .3), (.20, -.14, -.3)], dict(tunika=('volk',), aermel=BEIN, hose=BEIN, rock=.12, ), 'roem', 'pfeil')
def b_trebuchet(m, g0, g1):
    m.stoff('dunkelholz'); [m.quader(s * .11, 0, .02, .028, .56, .03) for s in (-1, 1)]; [m.quader(0, y, .02, .24, .028, .028) for y in (-.26, 0, .26)]
    for s in (-1, 1): [m.stab((s * .11, y, .04), (s * .07, 0, .46), .013, 5) for y in (-.20, .20)]
    m.stab((-.09, 0, .46), (.09, 0, .46), .016, 6); m.kn = g1; m.stoff('holz'); m.stab((0, .16, .52), (0, -.44, .24), .016, 6, .009); m.stoff('volkholz'); m.quader(0, .18, .34, .13, .11, .13, .005); m.stoff('dunkelholz'); [m.stab((s * .05, .17, .47), (s * .02, .16, .52), .006, 4) for s in (-1, 1)]; m.stoff('leinen'); [m.stab((0, -.44, .24), (s * .02, -.30, .07), .003, 3) for s in (-1, 1)]; m.stoff('fels'); m.kugel(0, -.30, .065, .034, 8)
b_trebuchet.dreh = (0, 0, .46); b_trebuchet.wurf = 1
geschuetz('trebuchet', b_trebuchet, [(-.26, -.12, .3), (.26, -.18, -.4)], dict(tunika=('volk',), hose=L_, rock=.15), 'kettenhut', 'stein')
def kanone(rohr, lang, dick_, holz='volkholz', schildst=None, hoehe=.095):
    def b(m, g0, g1):
        m.stoff(holz); [m.netz([(s * .035 - .011, .05, hoehe - .02), (s * .035 + .011, .05, hoehe - .02), (s * .035 + .011, .05, hoehe + .035), (s * .035 - .011, .05, hoehe + .035), (s * .028 - .010, -.30, .0), (s * .028 + .010, -.30, .0), (s * .028 + .010, -.30, .035), (s * .028 - .010, -.30, .035)], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 10) for s in (-1, 1)]; m.stoff('dunkelholz'); m.zyl(-.11, .02, hoehe - .015, .011, .22, 6, achse='x')
        if schildst: m.stoff(*schildst); m.quader(0, .075, hoehe - .05, .20, .010, .15, 0, .9)
        m.kn = g1; m.stoff(*rohr); m.schlauch([(0, -.10, hoehe + .025), (0, -.08, hoehe + .025), (0, lang * .5, hoehe + .032), (0, lang, hoehe + .040), (0, lang + .012, hoehe + .040)], [dick_ * .7, dick_ * 1.15, dick_, dick_ * .82, dick_ * 1.0], 12, winkel=40); m.stoff('kohle'); m.zyl(0, lang + .010, hoehe + .040, dick_ * .6, .006, 9, achse='y'); m.stoff(*rohr); m.kugel(0, -.115, hoehe + .025, dick_ * .5, 7)
    b.dreh = (0, .02, hoehe + .02); return b
geschuetz('kanone', kanone(('bronze',), .30, .036), [(-.20, -.10, .3), (.20, -.16, -.4)], dict(tunika=('volk',), hose=('stoff', '#c8b894'), rock=.12), ('filzhut', '#3a3036'), 'pulver', [(.12, .02), (-.12, .02)], .095)
geschuetz('feldgeschuetz', kanone(('eisen', '#5a6066'), .30, .027), [(-.20, -.08, .3), (.20, -.14, -.4), (-.10, -.36, 0)], dict(tunika=('volk',), hose=('stoff', '#e8e4d8'), rock=.09), 'tschako', 'pulver', [(.11, .02), (-.11, .02)], .085)
geschuetz('artillerie', kanone(('dunkelmetall', '#4a5056'), .42, .030, 'eisen', ('eisen', '#5a6248')), [(-.22, -.10, .3), (.22, -.16, -.4)], dict(tunika=FELD, hose=FELD, p=None) if False else dict(tunika=FELD, hose=FELD, rock=.08), 'pickel', 'granate_', [(.125, .02), (-.125, .02)], .090)
geschuetz('haubitze', kanone(('eisen', '#5d6648'), .40, .042, 'volklack', ('eisen', '#5d6648'), .10), [(-.24, -.10, .3), (.24, -.16, -.4)], dict(tunika=FELD, hose=FELD, rock=.06), 'stahl', 'granate_', [(.14, .02), (-.14, .02)], .075, 'reifen')
def b_mg(m, g0, g1):
    m.stoff('dunkelmetall'); [m.stab((0, .02, .11), (math.cos(w) * .10, .02 + math.sin(w) * .10, .0), .006, 5) for w in (.9, 2.24, 4.71)]; m.stoff('eisen', '#5d6648'); m.quader(0, .06, .07, .14, .008, .10); m.kn = g1; m.stoff('dunkelmetall'); m.quader(0, -.02, .11, .030, .12, .036, .004); m.stab((0, .04, .130), (0, .24, .134), .015, 9); m.stoff('volklack'); m.quader(.035, .0, .10, .03, .05, .04)
b_mg.dreh = (0, .02, .12)
geschuetz('maschinengewehr', b_mg, [(-.03, -.15, 0), (.17, -.06, .5), (-.20, -.14, -.2)], dict(tunika=FELD, hose=FELD, rock=.06), 'stahl', 'salve')
# ---------- Kettenfahrzeuge ----------
def panzer(m, L=.34, B=.21, H=.075, turm=(.14, .15, .065), rohr=.24, rd=.012, f='#6d7450', tz=0, neon=None, schuerze=False, stil='rund', zwei=False, ketten=True, extra=None):
    w0 = m.gelenk(0, 0, .06, -1); t0 = m.gelenk(0, tz, .06 + H, w0); r0 = m.gelenk(0, tz + turm[1] * .4, .06 + H + turm[2] * .5, t0); K = []
    if ketten:
        for s in (-1, 1):
            m.kn = w0; n = 6; m.stoff('gummi', '#2c2c2e'); P = [(-L * .52, .045), (-L * .42, .008), (L * .40, .008), (L * .52, .045), (L * .46, .080), (-L * .46, .080)]; m.profil(P, B * .24, s * B * .42, 0, 0); m.stoff('eisen', '#4a4c4a')
            for k in range(n): y = -L * .40 + L * .80 * k / (n - 1); K.append(m.gelenk(s * B * .54, y, .032, w0)); m.kn = K[-1]; m.zyl(s * B * .54 - .004 + (0 if s > 0 else -.0), y, .032, .024, .010, 8, achse='x'); m.stoff('dunkelmetall'); m.zyl(s * B * .54 + s * .005 - .002, y, .032, .008, .006, 5, achse='x'); m.stoff('eisen', '#4a4c4a')
    F = ('titan', f) if neon else ('eisen', f); q = dict(met=.1, rau=.75) if not neon else {}; m.kn = w0; m.stoff(*F, **q); m.profil([(-L * .50, .055), (L * .40, .050), (L * .52, .085), (L * .34, .06 + H), (-L * .46, .06 + H), (-L * .52, .10)], B * (.98 if schuerze else .62), 0, 0, 0); m.quader(0, 0, .078, B * 1.06, L * .94, .008)
    if schuerze: m.quader(0, 0, .040, B * 1.08, L * .86, .044, .006)
    m.stoff('dunkelmetall'); m.quader(0, -L * .40, .06 + H, B * .5, L * .14, .008); m.stoff('volklack'); [m.quader(s * B * (.33 if not schuerze else .5), L * .25, .06 + H if not schuerze else .055, .05 if not schuerze else .10, .035 if not schuerze else .06, .004 if not schuerze else .02) for s in (-1, 1)]
    if neon: m.stoff('neon', neon); [m.quader(s * B * .50, 0, .070, .006, L * .8, .006) for s in (-1, 1)]
    m.kn = t0; m.stoff(*F, **q); tb, tl, th = turm; z = .06 + H
    if stil == 'rund': m.zyl(0, tz, z, tb * .55, th, 14, tb * .44); m.stoff('dunkelmetall'); m.zyl(tb * .18, tz - tl * .1, z + th, tb * .15, .012, 9)
    elif stil == 'kasten': m.quader(0, tz, z, tb, tl, th, .012, .84); m.quader(0, tz - tl * .55, z + th * .2, tb * .8, tl * .3, th * .7, .006); m.stoff('dunkelmetall'); m.zyl(tb * .2, tz - tl * .1, z + th, tb * .14, .012, 9)
    else: m.profil([(tz - tl * .75, z), (tz + tl * .62, z), (tz + tl * .30, z + th), (tz - tl * .60, z + th)], tb, 0, 0, 0); m.stoff('dunkelmetall'); m.quader(tb * .2, tz - tl * .1, z + th, tb * .2, tb * .2, .012, .003)
    m.stoff('volklack'); m.quader(0, tz - tl * .25, z + th, tb * .34, tl * .22, .003); m.kn = r0; m.stoff(*F, **q); m.quader(0, tz + tl * .5, z + th * .22, .05, .05, th * .5, .006)
    for x in ((-.022, .022) if zwei else (0,)): m.stab((x, tz + tl * .45, z + th * .5), (x, tz + tl * .45 + rohr, z + th * .52), rd, 9, rd * .85); (m.zyl(x, tz + tl * .45 + rohr - .02, z + th * .52, rd * 1.5, .03, 9, achse='y') if not neon else (m.stoff('neon', neon), m.zyl(x, tz + tl * .45 + rohr - .01, z + th * .52, rd * 1.25, .014, 9, achse='y'), m.stoff(*F)))
    if extra: extra(m, w0, t0, r0, z)
    m.kn = 0; return dict(raeder=len(K))
def pz(name, n=2, weit=1.5, feuer='kanone', schwebt=0, **k): m = Form().saat(2); d = panzer(m, **k); modell(f'e_{name}_0', m, 'panzer', schwebt=schwebt, **d); eintragen(name, [f'e_{name}_0'], n, 'panzer', weit, feuer=feuer, schwebt=schwebt)
pz('leichter_panzer', L=.28, B=.18, H=.07, turm=(.12, .12, .055), rohr=.12, rd=.010, f='#7a7a58')
pz('panzer', L=.34, B=.21, H=.075, turm=(.16, .16, .062), rohr=.20, f='#6d7450')
pz('schwerer_panzer', L=.40, B=.24, H=.085, turm=(.18, .19, .070), rohr=.28, rd=.016, f='#7d7456', stil='kasten')
pz('moderner_kampfpanzer', L=.40, B=.24, H=.070, turm=(.19, .20, .055), rohr=.32, rd=.014, f='#8a7f5c', stil='keil', schuerze=True)
pz('autonomer_panzer', L=.36, B=.23, H=.060, turm=(.13, .16, .045), rohr=.28, rd=.012, f='#5f6670', stil='keil', schuerze=True, neon='#5fd8ff')
def schweb(m, w0, t0, r0, z):
    m.kn = w0; m.stoff('glut', '#ffb45a'); [m.zyl(sx * .085, sy * .11, .034, .036, .012, 14) for sx in (-1, 1) for sy in (-1, 1)]; m.stoff('keramik'); [m.zyl(sx * .085, sy * .11, .044, .046, .030, 14, .036) for sx in (-1, 1) for sy in (-1, 1)]
pz('schwebepanzer', L=.36, B=.22, H=.055, turm=(.15, .17, .050), rohr=.24, rd=.016, f='#dfe1e4', stil='keil', neon='#ffb45a', ketten=False, extra=schweb, schwebt=.05, feuer='plasma')
def mondr(m, w0, t0, r0, z): m.kn = 0; m._mr = raeder(m, [(s * .125, y) for y in (.14, 0, -.14) for s in (1, -1)], .048, .035, w0, 'titan'); m.kn = w0; m.stoff('solar'); m.quader(0, -.13, z + .004, .16, .09, .006); m.stoff('metall'); m.zyl(-.07, -.10, z, .003, .10, 4)
pz('mondpanzer', L=.34, B=.18, H=.060, turm=(.12, .13, .050), rohr=.20, rd=.012, f='#e4e6ea', stil='rund', neon='#a88cff', ketten=False, extra=mondr, feuer='laser'); M['e_mondpanzer_0'][1]['daten']['raeder'] = 6
def anti(m, w0, t0, r0, z): m.kn = w0; m.stoff('licht', '#ffe9a8'); [m.quader(sx * .095, 0, .030, .035, .30, .012, .004) for sx in (-1, 1)]; m.kn = t0; m.stoff('licht', '#fff6da'); m.kugel(0, -.07, z + .055, .030, 12); m.stoff('titan', '#f0f2f6'); ring(m, .045, .005, z + .055, 22, 5, .4, 0, -.07)
pz('antimaterie_panzer', L=.40, B=.24, H=.055, turm=(.16, .19, .050), rohr=.26, rd=.014, f='#eceef2', stil='keil', neon='#ffe9a8', ketten=False, zwei=True, extra=anti, schwebt=.05, feuer='strahl')
def flakt(m, w0, t0, r0, z): m.kn = r0; m.stoff('dunkelmetall'); [m.stab((sx * .045, .02, z + .04), (sx * .045, .20, z + .15), .007, 7) for sx in (-1, 1)]; m.kn = t0; m.stoff('metall'); m.dreh_ = 0; m.quader(0, -.08, z + .055, .09, .008, .05)
pz('flakpanzer', L=.34, B=.21, H=.07, turm=(.15, .16, .055), rohr=.05, rd=.008, f='#6d7450', stil='kasten', extra=flakt, feuer='flak')
def rakw(m, w0, t0, r0, z): m.kn = r0; [ (m.stoff('eisen', '#6d7258', met=.1), m.quader(sx * .06, 0, z + .03, .075, .26, .07, .006), m.stoff('kohle'), [m.zyl(sx * .06 + dx, .13, z + .048 + dz, .014, .004, 8, achse='y') for dx in (-.018, .018) for dz in (0, .034)]) for sx in (-1, 1)]
pz('raketenwerfer', L=.36, B=.22, H=.065, turm=(.10, .10, .035), rohr=.0, rd=.004, f='#6d7258', stil='kasten', schuerze=True, extra=rakw, feuer='raketen')
def rakart(m, w0, t0, r0, z): m.kn = r0; m.stoff('eisen', '#7d7456', met=.1); m.quader(0, -.04, z + .02, .19, .27, .10, .008); m.stoff('kohle'); [m.zyl(-.066 + .033 * i, .096, z + .045 + .032 * j, .012, .004, 8, achse='y') for i in range(5) for j in range(3)]
pz('raketenartillerie', L=.42, B=.21, H=.055, turm=(.10, .10, .03), rohr=.0, rd=.004, f='#7d7456', stil='kasten', extra=rakart, feuer='raketen', weit=1.6)
def autoart(m, w0, t0, r0, z): m.kn = w0; m.stoff('titan'); [m.stab((sx * .10, -.17, .07), (sx * .15, -.22, .0), .010, 6) for sx in (-1, 1)]
pz('autonome_artillerie', L=.38, B=.23, H=.065, turm=(.17, .19, .075), rohr=.36, rd=.018, f='#5f6670', stil='kasten', neon='#5fd8ff', extra=autoart, feuer='granate_')
def railb(m, w0, t0, r0, z): m.kn = r0; m.stoff('titan', '#c8ccd4'); [m.quader(sx * .022, .16, z + .025, .016, .50, .035) for sx in (-1, 1)]; m.stoff('neon', '#ffb45a'); m.quader(0, .16, z + .035, .018, .46, .014)
pz('railgun_batterie', L=.38, B=.23, H=.060, turm=(.17, .17, .055), rohr=.02, rd=.004, f='#dfe1e4', stil='keil', neon='#ffb45a', schuerze=True, extra=railb, feuer='laser')
def moers(m, w0, t0, r0, z): m.kn = r0; m.stoff('titan', '#8f96a3'); m.stab((0, -.04, z + .02), (0, .10, z + .19), .050, 14, .042); m.stoff('plasma'); m.stab((0, .098, z + .188), (0, .102, z + .192), .036, 12); m.stoff('neon', '#c67cff'); [m.stab((0, -.04 + .14 * q, z + .02 + .17 * q), (0, -.03 + .14 * q, z + .032 + .17 * q), .052, 14) for q in (.35, .65)]
pz('plasmamoerser', L=.34, B=.24, H=.060, turm=(.15, .15, .03), rohr=.0, rd=.004, f='#9aa0ae', stil='rund', neon='#c67cff', extra=moers, feuer='plasma')
def gravi(m, w0, t0, r0, z): m.kn = t0; m.stoff('titan', '#eceef2'); [m.schlauch([(sx * .04, -.02, z), (sx * .12, .02, z + .10), (sx * .07, .06, z + .20)], .014, 7) for sx in (-1, 1)]; m.kn = r0; m.stoff('nano', '#1a1c28'); m.kugel(0, .06, z + .15, .050, 14); m.stoff('licht', '#c0d8ff'); ring(m, .072, .005, z + .15, 26, 5, .5, 0, .06); ring(m, .085, .004, z + .15, 26, 5, -.8, 0, .06); m.kn = w0; m.stoff('licht', '#ffe9a8'); [m.quader(sx * .095, 0, .030, .035, .30, .012, .004) for sx in (-1, 1)]
pz('gravitationswerfer', L=.38, B=.25, H=.050, turm=(.15, .15, .02), rohr=.0, rd=.004, f='#eceef2', stil='rund', neon='#c0d8ff', ketten=False, extra=gravi, schwebt=.05, feuer='schwerkraft')
def laserab(m, w0, t0, r0, z): m.kn = r0; m.stoff('kunststoff'); m.kugel(0, .0, z + .09, .055, 14); m.stoff('neon', '#5fff9a'); m.zyl(0, .045, z + .09, .022, .014, 12, achse='y')
pz('laserabwehr', L=.34, B=.21, H=.065, turm=(.13, .13, .045), rohr=.0, rd=.004, f='#5f6670', stil='kasten', neon='#5fff9a', extra=laserab, feuer='laser')
def fluga(m, w0, t0, r0, z): m.kn = r0; m.stoff('eisen', '#6d7258', met=.1); m.quader(0, -.02, z + .03, .10, .10, .03); [ (m.stoff('kunststoff', '#eceee8'), m.schlauch([(x, -.13, z + .07), (x, .10, z + .13), (x, .15, z + .145)], [.013, .013, .002], 8), m.stoff('volklack'), m.schlauch([(x, .02, z + .11), (x, .04, z + .114)], .0135, 8, False)) for x in (-.05, -.017, .017, .05)]
pz('flugabwehrraketen', L=.36, B=.21, H=.060, turm=(.12, .12, .03), rohr=.0, rd=.004, f='#6d7258', stil='kasten', extra=fluga, feuer='rakete')
def schildg(m, w0, t0, r0, z): m.kn = t0; m.stoff('keramik'); m.zyl(0, 0, z, .05, .10, 12, .025); m.kn = r0; m.stoff('neon', '#ffb45a'); m.kugel(0, 0, z + .14, .032, 12); m.stoff('keramik'); ring(m, .065, .007, z + .14, 26, 6, .3)
pz('schildgenerator', L=.32, B=.24, H=.060, turm=(.12, .12, .02), rohr=.0, rd=.004, f='#dfe1e4', stil='rund', neon='#ffb45a', extra=schildg, feuer='plasma')
def orbf(m, w0, t0, r0, z): mondr(m, w0, t0, r0, z); m.kn = r0; m.stoff('titan', '#c8ccd4'); [m.stab((sx * .04, -.02, z + .05), (sx * .04, .20, z + .17), .011, 8) for sx in (-1, 1)]; m.stoff('neon', '#a88cff'); [m.stab((sx * .04, .19, z + .165), (sx * .04, .205, z + .173), .014, 8) for sx in (-1, 1)]
pz('orbitalflak', L=.32, B=.18, H=.060, turm=(.13, .13, .05), rohr=.0, rd=.004, f='#e4e6ea', stil='rund', neon='#a88cff', ketten=False, extra=orbf, feuer='laser'); M['e_orbitalflak_0'][1]['daten']['raeder'] = 6
def phasf(m, w0, t0, r0, z): m.kn = r0; m.stoff('kristall', '#cfe8ff', zeichen=6); [m.stab((math.cos(w) * .04, math.sin(w) * .04, z + .02), (math.cos(w) * .055, .05 + math.sin(w) * .055, z + .22), .012, 6, .002) for w in np.arange(0, 6.2, pi / 2)]; m.stoff('licht', '#fff6da'); m.kugel(0, .02, z + .13, .024, 10); m.kn = w0; m.stoff('licht', '#ffe9a8'); [m.quader(sx * .09, 0, .030, .03, .26, .012, .004) for sx in (-1, 1)]
pz('phasenflak', L=.32, B=.22, H=.050, turm=(.13, .13, .025), rohr=.0, rd=.004, f='#eceef2', stil='rund', neon='#ffe9a8', ketten=False, extra=phasf, schwebt=.05, feuer='strahl')
def b_flak(m, g0, g1):
    m.stoff('dunkelmetall'); m.zyl(0, .02, .0, .10, .03, 10, .05); [m.quader(math.cos(w) * .10, .02 + math.sin(w) * .10, 0, .16, .025, .02, dreh=w) for w in (0, 1.57)]; m.zyl(0, .02, .03, .03, .08, 9); m.stoff('eisen', '#5d6648', met=.1); [m.quader(s * .07, .05, .09, .05, .008, .09) for s in (-1, 1)]; m.kn = g1; m.stoff('dunkelmetall'); m.quader(0, 0, .11, .05, .12, .04, .005); [m.stab((s * .016, .03, .13), (s * .016, .30, .27), .009, 7, .007) for s in (-1, 1)]
b_flak.dreh = (0, .02, .12); geschuetz('flak', b_flak, [(-.18, -.10, .3), (.18, -.14, -.3)], dict(tunika=FELD, hose=FELD, rock=.06), 'pickel', 'flak')
# Zivile Maschinen
def bagger(m, f, licht, ketten=True):
    w0 = m.gelenk(0, 0, .06, -1); a0 = m.gelenk(0, .08, .12, w0); a1 = m.gelenk(0, .22, .24, a0); m.kn = w0; m.stoff('gummi'); [m.profil([(-.13, .035), (-.10, .005), (.10, .005), (.13, .035), (.11, .06), (-.11, .06)], .045, s * .075, 0, 0) for s in (-1, 1)] if ketten else None; m.stoff(*f); m.quader(0, -.02, .06, .15, .19, .07, .015); m.stoff('fenster'); m.quader(.03, .05, .09, .07, .07, .055, .008); m.stoff('neon', licht); m.quader(0, -.118, .09, .10, .004, .010); m.stoff('volklack'); m.quader(0, -.05, .13, .09, .08, .006); m.kn = a0; m.stoff('stahl', '#d89a2c'); m.stab((-.03, .08, .12), (-.03, .22, .24), .014, 6); m.kn = a1; m.stab((-.03, .22, .24), (-.03, .33, .10), .012, 6); m.stoff('dunkelmetall'); m.profil([(.30, .02), (.36, .02), (.38, .08), (.31, .10)], .07, -.03, 0, 0); m.kn = 0
for v in range(1): m = Form(); bagger(m, ('kunststoff', '#e8ecee'), '#5fd8ff'); modell('e_bauroboter_0', m, 'maschine', art='bagger')
eintragen('bauroboter', ['e_bauroboter_0'], 2, 'maschine', 1.3)
def former(name, f, licht, kern, schwebt=.06, n=2):
    m = Form(); w0 = m.gelenk(0, 0, .1, -1); r0 = m.gelenk(0, 0, .12, w0); m.kn = w0; m.stoff(*f); m.dreh([(.05, .06), (.13, .09), (.11, .13), (.05, .16)], 18, winkel=50); m.stoff('volklack'); m.zyl(0, 0, .10, .128, .012, 18); m.stoff('neon', licht); m.zyl(0, 0, .052, .055, .01, 16); m.kn = r0; m.stoff(*kern); m.kugel(0, 0, .185, .035, 12); m.stoff(*f); ring(m, .16, .008, .12, 34, 6); m.kn = w0; [m.stab((math.cos(w) * .09, math.sin(w) * .09, .10), (math.cos(w) * .15, math.sin(w) * .15, .03), .010, 6) for w in (.5, 2.6, 4.7)]; modell(f'e_{name}_0', m, 'schwebe', schwebt=schwebt); eintragen(name, [f'e_{name}_0'], n, 'schwebe', 1.4, schwebt=schwebt)
former('landformer', ('keramik',), '#ffb45a', ('neon', '#9fe08a')); former('nanoformer', ('titan', '#eceef2'), '#ffe9a8', ('nano', '#2c3340'))
m = Form(); w0 = m.gelenk(0, 0, .1, -1); m.kn = w0; m.stoff('weiss'); m.schlauch([(0, -.17, .13), (0, -.15, .13), (0, .13, .13), (0, .17, .12)], [.06, .085, .085, .05], 14, winkel=40); m.stoff('glas', '#f0c060'); m.kugel(0, .13, .145, (.065, .06, .05), 12); m.stoff('volklack'); m.schlauch([(0, -.05, .13), (0, .02, .13)], .087, 14, False); m.stoff('solar'); [m.quader(s * .14, -.05, .19, .11, .16, .005) for s in (-1, 1)]; m.stoff('metall'); m.zyl(.04, -.12, .20, .003, .12, 4); m.kn = 0; raeder(m, [(s * .10, y) for y in (.11, 0, -.11) for s in (1, -1)], .045, .032, w0, 'titan'); modell('e_kolonist_0', m, 'fahrzeug'); eintragen('kolonist', ['e_kolonist_0'], 1, 'fahrzeug')
# ---------- Mechs und Roboter ----------
def mech(m, gr=.5, f=('titan', '#7a828e'), licht='#5fd8ff', waffen_='kanone', kopfst=True, schwer=1.0):
    with m.bei(s_=gr):
        b = skelett(m); q = schwer; m.kn = b; m.stoff(*f); m.quader(0, 0, .46, .20 * q, .14 * q, .09, .02); m.kn = b + 1; m.quader(0, 0, .57, .27 * q, .20 * q, .21, .03, 1.12); m.stoff('volklack'); m.quader(0, .105 * q, .64, .12, .02, .09, .008); m.stoff('neon', licht); m.quader(0, .118 * q, .70, .06, .006, .02)
        if kopfst: m.kn = b + 2; m.stoff(*f); m.quader(0, .02, .80, .10, .12, .09, .02); m.stoff('neon', licht); m.quader(0, .082, .84, .07, .006, .018)
        for s, a, u, h_ in ((1, 3, 4, 11), (-1, 5, 6, 12)):
            m.kn = b + a; m.stoff('volklack'); m.kugel(s * .165 * q, 0, .775, (.065 * q, .075 * q, .065), 10); m.stoff(*f); m.quader(s * .175 * q, 0, .62, .06 * q, .08 * q, .13, .012); m.kn = b + u; m.stoff(*f); m.quader(s * .178 * q, .01, .47, .07 * q, .09 * q, .15, .014)
            if waffen_ == 'kanone': m.stoff('dunkelmetall'); [m.stab((s * .178 * q + dx, .02, .47), (s * .178 * q + dx, .02, .30), .014, 7) for dx in (-.016, .016)]; m.stoff('neon', licht); [m.stab((s * .178 * q + dx, .02, .31), (s * .178 * q + dx, .02, .295), .015, 7) for dx in (-.016, .016)]
            elif waffen_ == 'faust': m.kn = b + h_; m.stoff('dunkelmetall'); m.quader(s * .178 * q, .02, .39, .07, .08, .08, .012)
        for s, o, u in ((1, 7, 8), (-1, 9, 10)):
            m.kn = b + o; m.stoff(*f); m.quader(s * .072 * q, 0, .29, .085 * q, .10 * q, .19, .014); m.kn = b + u; m.stoff('dunkelmetall'); m.kugel(s * .072 * q, .0, .275, .045, 8); m.stoff(*f); m.quader(s * .075 * q, -.005, .05, .10 * q, .11 * q, .21, .016, .8); m.quader(s * .075 * q, .03, .0, .11 * q, .19 * q, .05, .01)
    m.kn = 0
def mc(name, n=1, weit=1.4, feuer='salve', **k): m = Form().saat(4); mech(m, **k); modell(f'e_{name}_0', m, 'mensch', art='mech', gr=k.get('gr', .5)); eintragen(name, [f'e_{name}_0'], n, 'mensch', weit, art='mech', feuer=feuer)
mc('kampfroboter', 3, 1.2, gr=.36, f=('titan', '#6a717c'), licht='#5fd8ff'); mc('kampfmech', 2, 1.4, gr=.50, f=('keramik', '#d8dade'), licht='#ffb45a', feuer='plasma', schwer=1.15); mc('titanmech', 1, gr=.66, f=('titan', '#a8aebc'), licht='#a88cff', feuer='laser', schwer=1.2); mc('kolossmech', 1, gr=.80, f=('titan', '#eceef2'), licht='#ffe9a8', feuer='strahl', schwer=1.3)
m = Form().saat(12); g0 = m.gelenk(0, 0, .2, -1); K = [m.gelenk(m.z(-.22, .22), m.z(-.18, .18), m.z(.08, .34), g0) for _ in range(12)]
for k in K:
    x, y, z = m.gelenke[k][1]; m.kn = k
    for _ in range(5): m.stoff('nano'); m.gestein(x + m.z(-.04, .04), y + m.z(-.04, .04), z + m.z(-.04, .04), m.z(.012, .022), int(m.z(0, 99)), 1, .3)
    m.stoff('licht', '#fff0c0'); m.kugel(x, y, z, .010, 6); m.stoff('volkglut'); m.kugel(x + .03, y, z + .01, .008, 5)
m.kn = 0; modell('e_nanoschwarm_0', m, 'schwarm', teile=12); eintragen('nanoschwarm', ['e_nanoschwarm_0'], 1, 'schwarm', feuer='strahl')
m = Form().saat(3); w0 = m.gelenk(0, 0, .1, -1); r0 = m.gelenk(0, 0, .2, w0); m.kn = w0; m.stoff('keramik'); m.dreh([(.04, .05), (.10, .08), (.09, .15), (.05, .19)], 18, winkel=50); m.stoff('volklack'); m.zyl(0, 0, .10, .101, .02, 18); m.stoff('licht', '#9fffc8'); m.quader(0, .092, .125, .014, .010, .05); m.quader(0, .092, .143, .05, .010, .014); m.kn = r0; m.stoff('licht', '#9fffc8'); ring(m, .15, .006, .13, 32, 6, .2); ring(m, .13, .005, .16, 32, 6, -.3); m.kugel(0, 0, .22, .025, 10); m.kn = 0; modell('e_regenerator_0', m, 'schwebe', schwebt=.07); eintragen('regenerator', ['e_regenerator_0'], 2, 'schwebe', 1.3, schwebt=.07)
m = Form().saat(3); w0 = lkw(m, '#eceee8', True, .40); m.kn = w0; m.stoff('stoff', '#d02a2a'); [(m.quader(s * .083, -.06, .10, .004, .02, .07), m.quader(s * .083, -.06, .125, .004, .07, .02)) for s in (-1, 1)]; modell('e_feldlazarett_0', m, 'fahrzeug'); m = Form().saat(4)
with m.bei(s_=HOCH): b = mensch(m, haut=0, tunika=('stoff', '#e8e6de'), hose=FELD, rock=.10); kopf(m, b, 'sani', 0); waffe(m, b, 'koffer'); panzerung(m, b, 'schaerpe')
modell('e_feldlazarett_f', m, 'mensch', art='zivil', gr=HOCH); U['feldlazarett'] = dict(fig=[['e_feldlazarett_0', -.08, 0], ['e_feldlazarett_f', .17, .06], ['e_feldlazarett_f', .16, -.16]], anim='mix')
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'flotte.py')).read())
if __name__ == '__main__':
    sys.path.insert(0, '..'); Z = json.load(open('/tmp/w/einheiten_za.json')); G = {}
    for k, v in M.items():
        n = k[2:].rsplit('_', 1)[0]; G.setdefault(Z.get(n, 0), {})[k] = v
    for z, d in sorted(G.items()): ausgeben(d, f'../public/daten3d/einheiten{z}.bin')
    open('../public/js/karte/figuren_daten.js', 'w').write('// Aus werkstatt/einheiten.py erzeugt: Figuren je Einheit (Modell, x, y) mit Animationsart. Nicht von Hand ändern.\nexport const FIGUREN = ' + json.dumps(U, separators=(',', ':')).replace('},"', '},\n"') + ';\n'); fehlt = [n for n in Z if n not in U]; print('fehlt:', fehlt)
