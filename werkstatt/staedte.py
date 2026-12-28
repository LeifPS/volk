# Städte in 11 Baustilen: je Stil Wohnhäuser (h0..), große Bauten (g0..) und ein Regierungssitz (palast), dazu Mauern in 4 Stufen
from form import *
M = {}
def neu(name, stoff='holz', saat=1): m = Form(stoff).saat(saat); M[name] = m; return m
def rauchfang(m, x, y, z, h=.05, b=.022, st='backstein'):
    with m.mit(st): m.quader(x, y, z, b, b, h); m.quader(x, y, z + h, b * 1.3, b * 1.3, .008)
    m.rauch(x, y, z + h + .01, .6)
def fensterreihe(m, b, t, z, n, w=.022, h=.032, seiten='vhlr', st='fenster', tief=.006):
    with m.mit(st):
        for k in range(n):
            u = (k + 1) / (n + 1) - .5
            if 'v' in seiten: m.quader(u * b, t / 2, z, w, tief, h)
            if 'h' in seiten: m.quader(u * b, -t / 2, z, w, tief, h)
        nt = max(1, round(n * t / b))
        for k in range(nt):
            u = (k + 1) / (nt + 1) - .5
            if 'l' in seiten: m.quader(-b / 2, u * t, z, tief, w, h)
            if 'r' in seiten: m.quader(b / 2, u * t, z, tief, w, h)
# ---------- 0 Antike: Lehm, Holz, Stroh ----------
def rundhuette(m, x, y, r, h, d, f='#c09a68'):
    m.stoff('lehm', f); m.zyl(x, y, 0, r, h, 14, r * .95); m.stoff('stroh'); m.dreh_ = None
    with m.bei(x, y, h - .012): m.dreh([(r * 1.32, -.012), (r * 1.34, 0), (r * .9, d * .42), (r * .42, d * .80), (0, d)], 14, False, 0, 50)
    m.stoff('dunkelholz'); m.zyl(x, y, h + d - .03, .010, .035, 5); m.quader(x, y + r * .96, 0, r * .5, .012, h * .82)
m = neu('s0h0'); rundhuette(m, 0, 0, .085, .075, .12); m.rauch(0, 0, .2, .4)
m = neu('s0h1', saat=2); rundhuette(m, -.05, 0, .07, .07, .10); rundhuette(m, .085, .02, .05, .055, .075, '#b08a5c')
m = neu('s0h2'); m.haus(0, 0, .13, .19, .075, .095, 'lehm', 'stroh', ueber=.03)
with m.mit('dunkelholz'):
    for y in (-.11, .11): m.stab((-.085, y, .055), (.02, y, .20), .006, 4); m.stab((.085, y, .055), (-.02, y, .20), .006, 4)
m = neu('s0h3'); m.haus(0, 0, .12, .14, .08, .02, 'lehm', 'lehm', wf='#cfab78', tuer=True); m.stoff('lehm', '#c8a26e'); m.quader(0, 0, .078, .13, .15, .012); m.quader(.03, -.03, .085, .06, .07, .05); m.stoff('dunkelholz')
for k in range(4): m.stab((-.045 + k * .03, -.08, .072), (-.045 + k * .03, .085, .072), .005, 4)
m = neu('s0h4') # Speicher auf Stelzen
m.stoff('dunkelholz')
for x in (-.04, .04):
    for y in (-.05, .05): m.zyl(x, y, 0, .008, .06, 5)
m.stoff('hellholz'); m.quader(0, 0, .055, .11, .13, .06); m.stoff('stroh'); m.satteldach(0, 0, .115, .11, .13, .075, .025)
m = neu('s0g0'); m.haus(0, 0, .17, .36, .09, .13, 'hellholz', 'stroh', ueber=.04, sockel=.02)
with m.mit('dunkelholz'):
    for y in (-.21, .21): m.stab((-.11, y, .06), (.03, y, .27), .008, 5); m.stab((.11, y, .06), (-.03, y, .27), .008, 5)
    for k in range(5):
        for se in (-1, 1): m.zyl(se * .10, -.16 + k * .08, 0, .008, .095, 5)
m = neu('s0palast'); m.stoff('lehm', '#cda873'); m.quader(0, 0, 0, .42, .36, .05, .01); m.quader(0, -.02, .05, .32, .26, .11, .008); m.quader(0, -.04, .16, .20, .16, .09, .006); m.stoff('dunkelholz')
for k in range(5): m.zyl(-.13 + k * .065, .13, .05, .011, .105, 6)
m.stoff('stroh'); m.satteldach(0, -.04, .25, .20, .16, .07, .03); m.stoff('hellholz'); m.quader(0, .125, .152, .32, .06, .014); m.stoff('lehm', '#cda873'); m.treppe(0, .20, 0, .12, .10, .05, 4); m.fahne(.13, -.1, .16, .2)
with m.mit('glut'): m.kugel(-.15, .13, .068, .014, 6); m.kugel(.15, .13, .068, .014, 6)
m = neu('s0platz'); m.stoff('fels')
for k in range(9): w = k * .698; m.gestein(math.cos(w) * .06, math.sin(w) * .06, .008, .016, k, 1)
m.stoff('kohle'); m.zyl(0, 0, 0, .05, .008, 8); m.stoff('dunkelholz'); 
for k in range(4): w = k * 1.6; m.stab((math.cos(w) * .04, math.sin(w) * .04, .005), (0, 0, .045), .007, 4)
m.stoff('glut'); m.kugel(0, 0, .022, (.022, .022, .03), 6); m.rauch(0, 0, .06, .7)
# ---------- 1 Klassik: Kalkstein, Terrakotta, Säulen ----------
def saeulenhalle(m, x, y, z, b, t, h, r=.011, nb=4, nt=5, dach=.06, dst='ziegel', st='marmor', cella=True):
    with m.bei(x, y, z):
        m.stoff(st); m.quader(0, 0, 0, b + .05, t + .05, .014); m.quader(0, 0, .014, b + .025, t + .025, .012); P = [(-b / 2 + b * k / (nb - 1), se * t / 2) for k in range(nb) for se in (-1, 1)] + [(se * b / 2, -t / 2 + t * k / (nt - 1)) for k in range(1, nt - 1) for se in (-1, 1)]
        m.saeulen(P, r, h, 8, .026)
        if cella: m.stoff('putz', '#d9ccb0'); m.quader(0, -t * .05, .026, b * .62, t * .68, h)
        m.stoff(st); m.quader(0, 0, .026 + h + r * .6, b + .03, t + .03, .018); m.stoff(dst); m.satteldach(0, 0, .044 + h + r * .6, b + .02, t + .02, dach, .012, giebel='marmor')
def romhaus(m, b, t, h, f='#e9dcc0', n=2, etage=1, df=None):
    m.haus(0, 0, b, t, h, .05, 'putz', 'ziegel', wf=f, df=df, ueber=.022)
    for e in range(etage): fensterreihe(m, b, t, h * (.35 + e * .9 / etage) if etage > 1 else h * .55, n, .018, .024)
m = neu('s1h0'); romhaus(m, .15, .20, .095)
m = neu('s1h1'); m.stoff('putz', '#efe4cc'); m.quader(0, 0, 0, .23, .23, .08); m.stoff('ziegel') # Atriumhaus
for w in range(4):
    with m.bei(rz=w * pi / 2): m.netz([(-.125, .125, .075), (.125, .125, .075), (.055, .055, .118), (-.055, .055, .118), (-.05, .05, .1), (.05, .05, .1)], [(0, 1, 2, 3)[::-1], (3, 2, 5, 4)[::-1]], 10)
m.stoff('wasser'); m.quader(0, 0, .08, .09, .09, .012); m.stoff('dunkelholz', f=.7); m.quader(0, .115, 0, .04, .006, .06); fensterreihe(m, .23, .23, .045, 3, .016, .02, 'hlr')
m = neu('s1h2'); romhaus(m, .14, .16, .17, '#ddc9a4', 3, 2)
m = neu('s1h3'); romhaus(m, .13, .15, .08, '#d8b088'); m.stoff('putz', '#e6d6b6'); m.quader(.10, .02, 0, .08, .10, .06); m.stoff('ziegel'); m.satteldach(.10, .02, .06, .08, .10, .03, .015, giebel='putz')
m = neu('s1h4'); m.stoff('putz', '#f0e8d6'); m.quader(0, 0, 0, .16, .16, .10); m.quader(.03, -.03, .10, .10, .10, .06); m.stoff('ziegel'); m.walmdach(.03, -.03, .16, .10, .10, .035, .015); fensterreihe(m, .16, .16, .05, 2, .018, .026); m.stoff('volk'); m.netz([(-.07, .08, .075), (.07, .08, .075), (.07, .14, .055), (-.07, .14, .055)], [(0, 1, 2, 3), (3, 2, 1, 0)])
m = neu('s1g0'); saeulenhalle(m, 0, 0, 0, .20, .30, .12)
m = neu('s1palast'); m.stoff('sandstein', f=1.1); m.quader(0, 0, 0, .50, .40, .05, .008); m.treppe(0, .24, 0, .18, .09, .05, 5); m.stoff('putz', '#efe6d2'); m.quader(0, -.06, .05, .40, .22, .13); saeulenhalle(m, 0, .06, .05, .24, .12, .13, .012, 6, 3, .055, cella=False); m.stoff('ziegel'); m.walmdach(0, -.06, .18, .40, .22, .06, .02)
for se in (-1, 1): m.stoff('putz', '#efe6d2'); m.quader(se * .20, .04, .05, .08, .24, .09); m.stoff('ziegel'); m.satteldach(se * .20, .04, .14, .08, .24, .035, .015, giebel='putz'); m.fahne(se * .20, .17, .05, .24)
m = neu('s1platz'); m.stoff('marmor'); m.zyl(0, 0, 0, .075, .014, 16); m.zyl(0, 0, .014, .055, .016, 16); m.stoff('wasser'); m.zyl(0, 0, .02, .046, .012, 14); m.stoff('marmor'); m.zyl(0, 0, .02, .012, .06, 8); m.kuppel(0, 0, .078, .02, .014, 10); 
# ---------- 2 Mittelalter: Fachwerk ----------
def fachwerk(m, b, t, h, d, etagen=2, f='#efe3c8', df=None, kra=.012):
    z = 0; bb, tt = b, t; m.stoff('stein', f=.95); m.quader(0, 0, 0, b, t, h * .34); z = h * .34; rest = h - z; hh = rest / etagen
    for e in range(etagen):
        bb += kra; tt += kra; m.stoff('putz', f); m.quader(0, 0, z, bb, tt, hh); m.stoff('dunkelholz', f=.8); q = .008
        for se in (-1, 1):
            m.quader(0, se * tt / 2, z, bb + .006, q, q * 1.3); m.quader(0, se * tt / 2, z + hh - q, bb + .006, q, q * 1.3); m.quader(se * bb / 2, 0, z, q, tt + .006, q * 1.3); m.quader(se * bb / 2, 0, z + hh - q, q, tt + .006, q * 1.3)
            for k in range(4): m.quader(-bb / 2 + bb * k / 3, se * tt / 2, z, q, q, hh)
            for k in range(4): m.quader(se * bb / 2, -tt / 2 + tt * k / 3, z, q, q, hh)
            m.stab((-bb / 2, se * (tt / 2 + .002), z), (-bb / 6, se * (tt / 2 + .002), z + hh), .004, 4); m.stab((bb / 2, se * (tt / 2 + .002), z), (bb / 6, se * (tt / 2 + .002), z + hh), .004, 4)
        with m.bei(0, 0, z + hh * .32): fensterreihe(m, bb, tt, 0, 2, .02, .026)
        z += hh
    m.stoff('dunkelziegel' if df is None else df); m.satteldach(0, 0, z, bb, tt, d, .02, .012, giebel=('putz')); m.stoff('dunkelholz', f=.8)
    for se in (-1, 1): m.stab((-bb / 2, se * (tt / 2 + .004), z), (0, se * (tt / 2 + .004), z + d), .004, 4); m.stab((bb / 2, se * (tt / 2 + .004), z), (0, se * (tt / 2 + .004), z + d), .004, 4); m.quader(0, se * tt / 2, z, .007, .008, d * .9)
    m.stoff('dunkelholz', f=.55); m.quader(0, t / 2, 0, .034, .01, h * .27); rauchfang(m, b * .22, -t * .2, z + d * .3, d * .75, .022, 'stein')
m = neu('s2h0'); fachwerk(m, .13, .16, .15, .12)
m = neu('s2h1'); fachwerk(m, .12, .20, .12, .13, 1, '#e6d2a8', 'ziegel')
m = neu('s2h2'); fachwerk(m, .11, .13, .20, .12, 3, '#f0e6d0', 'schiefer')
m = neu('s2h3'); m.haus(0, 0, .13, .18, .075, .11, 'stein', 'stroh', ueber=.03, fenster=2); rauchfang(m, .03, -.05, .1, .1, .024, 'stein')
m = neu('s2h4'); fachwerk(m, .15, .13, .14, .10, 2, '#dcc090', 'schindel'); 
m = neu('s2g0') # Kirche
m.haus(0, -.05, .15, .27, .14, .13, 'stein', 'schiefer', ueber=.012, tuer=False, wf='#b9b0a0'); m.stoff('stein', '#b9b0a0'); m.quader(0, .12, 0, .095, .095, .26, .004); m.stoff('schiefer'); m.zeltdach(0, .12, .26, .07, .20, 4, .005); m.stoff('gold'); m.quader(0, .12, .455, .005, .005, .035); m.quader(0, .12, .472, .02, .005, .005); m.stoff('fenster', '#4a6a9a')
for k in range(4):
    for se in (-1, 1): m.quader(se * .075, -.15 + k * .065, .04, .006, .022, .07)
m.zyl(0, .168, .17, .02, .006, 10, achse='y'); m.stoff('dunkelholz', f=.6); m.quader(0, .166, 0, .04, .008, .06)
m.stoff('stein', '#b9b0a0')
for k in range(4):
    for se in (-1, 1): m.quader(se * .088, -.18 + k * .065, 0, .026, .012, .11, 0, .5)
def turm(m, x, y, r, h, dach='zelt', st='stein', f=None, n=12, z=0, df=None, dh=None):
    m.stoff(st, f); m.zyl(x, y, z, r * 1.06, h, n, r); m.zyl(x, y, z + h, r * 1.18, .022, n)
    if dach == 'zinnen': m.zinnen(x, y, z + h + .022, 0, 0, .02, .02, rund=r * 1.08)
    else: m.stoff(df or 'schiefer'); m.zyl(x, y, z + h + .02, r * 1.28, dh or r * 2.6, n, .001)
    m.stoff('fenster')
    for w in (.8, 2.3, 4.0, 5.5): m.quader(x + math.cos(w) * r, y + math.sin(w) * r, z + h * .62, .010, .010, .03, dreh=w)
m = neu('s2palast'); f = '#b3a997'; m.stoff('stein', f); m.quader(0, 0, 0, .40, .34, .13, .006); m.zinnen(0, 0, .13, .40, .34, .022, .024); m.quader(0, -.05, .13, .19, .17, .17, .005); m.zinnen(0, -.05, .30, .20, .18, .022, .022)
for sx in (-1, 1):
    for sy in (-1, 1): turm(m, sx * .20, sy * .17, .045, .19 if sy < 0 else .16, 'zelt', 'stein', f)
turm(m, .06, -.10, .032, .36, 'zelt', 'stein', f); m.stoff('dunkelholz', f=.6); m.quader(0, .172, 0, .06, .012, .085); m.fahne(-.06, -.05, .30, .16); fensterreihe(m, .40, .34, .06, 5, .012, .03, 'vlr'); 
with m.bei(0, -.05, .13): fensterreihe(m, .19, .17, .06, 3, .016, .04)
m = neu('s2platz'); m.stoff('stein'); m.zyl(0, 0, 0, .035, .035, 10); m.stoff('wasser'); m.zyl(0, 0, .03, .026, .007, 10); m.stoff('dunkelholz'); m.quader(-.034, 0, .03, .007, .007, .055); m.quader(.034, 0, .03, .007, .007, .055); m.stoff('schindel'); m.satteldach(0, 0, .082, .08, .06, .03, .01)
# ---------- 3 Renaissance: Putz, Arkaden, Kuppeln ----------
def palazzo(m, b, t, h, f, et=3, n=4, dst='ziegel', dh=.05, arkade=False, df=None):
    m.stoff('putz', f); m.quader(0, 0, 0, b, t, h); m.stoff('sandstein', '#e4d8be'); hh = h / et
    for e in range(1, et): m.quader(0, 0, hh * e - .004, b + .010, t + .010, .008)
    m.quader(0, 0, h - .010, b + .022, t + .022, .014)
    for e in range(et):
        if e == 0 and arkade: continue
        fensterreihe(m, b, t, hh * e + hh * .28, n, .018, hh * .5)
    if arkade:
        with m.mit('fenster', '#4a3a30', zeichen=0):
            for k in range(n): u = (k + .5) / n - .5; m.quader(u * b, t / 2, 0, b / n * .62, .008, hh * .62); m.zyl(u * b, t / 2 - .003, hh * .62, b / n * .31, .008, 10, achse='y')
    else: m.stoff('dunkelholz', f=.7); m.quader(0, t / 2, 0, .032, .010, hh * .78)
    m.stoff(dst, df); m.walmdach(0, 0, h + .003, b, t, dh, .018, .35)
m = neu('s3h0'); palazzo(m, .16, .15, .17, '#e8c88e')
m = neu('s3h1'); palazzo(m, .14, .18, .14, '#dfa27c', 2, 3); rauchfang(m, .03, 0, .16, .05, .02)
m = neu('s3h2'); palazzo(m, .20, .14, .16, '#f0e4c8', 3, 5, arkade=True)
m = neu('s3h3'); palazzo(m, .11, .14, .22, '#d8b8a0', 4, 3)
m = neu('s3h4'); palazzo(m, .13, .13, .12, '#ead8b0', 2, 3); m.stoff('putz', '#ead8b0'); m.quader(.03, -.03, .10, .05, .05, .12); m.stoff('ziegel'); m.zeltdach(.03, -.03, .22, .036, .04, 4, .008)
def kuppelbau(m, x, y, z, r, tr, st='putz', f='#efe6d4', dst='kupfer', lat=True, df=None):
    m.stoff(st, f); m.zyl(x, y, z, r, tr, 16); m.stoff('fenster')
    for k in range(8): w = k * pi / 4 + .39; m.quader(x + math.cos(w) * r, y + math.sin(w) * r, z + tr * .2, .008, .018, tr * .6, dreh=w)
    m.stoff('sandstein', '#e4d8be'); m.zyl(x, y, z + tr, r * 1.08, .010, 16); m.stoff(dst, df); m.kuppel(x, y, z + tr + .010, r, r * 1.05, 16)
    if lat: m.stoff('marmor'); m.zyl(x, y, z + tr + r * 1.03, r * .2, r * .28, 8); m.stoff('gold'); m.kugel(x, y, z + tr + r * 1.42, r * .11, 8); m.zyl(x, y, z + tr + r * 1.45, .003, r * .3, 4)
m = neu('s3g0'); m.haus(0, -.03, .15, .30, .13, .06, 'putz', 'ziegel', wf='#efe2c6', ueber=.012, tuer=False); kuppelbau(m, 0, -.09, .15, .068, .05, dst='ziegel'); m.stoff('marmor'); m.quader(0, .122, 0, .17, .014, .17); m.netz([(-.085, .129, .17), (.085, .129, .17), (0, .129, .215), (-.085, .115, .17), (.085, .115, .17), (0, .115, .215)], [(0, 1, 2), (5, 4, 3), (0, 2, 5, 3), (2, 1, 4, 5)]); m.stoff('fenster', '#4a6a9a'); m.zyl(0, .131, .115, .024, .004, 12, achse='y'); m.stoff('dunkelholz', f=.6); m.quader(0, .13, 0, .04, .008, .06); m.stoff('putz', '#efe2c6'); m.quader(.115, .06, 0, .055, .055, .24); m.stoff('ziegel'); m.zeltdach(.115, .06, .24, .04, .07, 4, .006)
m = neu('s3palast'); palazzo(m, .46, .30, .15, '#efdcb4', 2, 9, 'schiefer', .04, True)
for se in (-1, 1):
    with m.bei(se * .20, 0): palazzo(m, .11, .34, .19, '#efdcb4', 3, 2, 'schiefer', .07)
kuppelbau(m, 0, -.02, .17, .085, .055, dst='kupfer'); m.stoff('marmor'); m.quader(0, .165, 0, .16, .05, .012); m.saeulen([(-.06 + .04 * k, .175) for k in range(4)], .009, .12, 8, .012); m.quader(0, .165, .14, .15, .045, .014); m.satteldach(0, .165, .154, .045, .15, .035, .004, .006, dreh=pi / 2); m.fahne(-.20, .0, .24, .15); m.fahne(.20, 0, .24, .15)
m = neu('s3platz'); m.stoff('marmor'); m.zyl(0, 0, 0, .08, .018, 8); m.stoff('wasser'); m.zyl(0, 0, .012, .066, .01, 8); m.stoff('marmor'); m.dreh([(.018, 0), (.012, .05), (.05, .062), (.045, .07), (.01, .075), (.008, .11), (.026, .116), (.02, .122), (0, .15)], 12)
# ---------- 4 Industrie: Backstein ----------
def ziegelhaus(m, b, t, h, f='#a5553d', et=3, n=3, dach='sattel', dst='schiefer', d=.07, kamine=2):
    m.stoff('backstein', f); m.quader(0, 0, 0, b, t, h); hh = h / et; m.stoff('sandstein', '#d8ccb0'); m.quader(0, 0, h - .008, b + .012, t + .012, .010); m.quader(0, 0, hh - .004, b + .006, t + .006, .006)
    for e in range(et):
        with m.mit('sandstein', '#d8ccb0'):
            for k in range(n):
                for se in (-1, 1): m.quader(((k + 1) / (n + 1) - .5) * b, se * t / 2, hh * e + hh * .22, .024, .006, .004)
        fensterreihe(m, b, t, hh * e + hh * .25, n, .018, hh * .52)
    m.stoff(dst)
    if dach == 'sattel': m.satteldach(0, 0, h, b, t, d, .01, giebel=('backstein'))
    elif dach == 'walm': m.walmdach(0, 0, h, b, t, d, .01, .5)
    else: m.quader(0, 0, h, b - .01, t - .01, .004); m.stoff('backstein', f); [m.quader(0, se * (t / 2 - .004), h, b, .008, .016) for se in (-1, 1)]; [m.quader(se * (b / 2 - .004), 0, h, .008, t, .016) for se in (-1, 1)]
    for k in range(kamine): rauchfang(m, b * (.32 if k else -.32), 0, h + (d * .3 if dach != 'flach' else 0), d * .75 + .02, .022)
m = neu('s4h0'); ziegelhaus(m, .14, .15, .17)
m = neu('s4h1') # Reihenhäuser
for k in range(3):
    with m.bei((k - 1) * .085, 0): ziegelhaus(m, .084, .14, .13, ('#a5553d', '#93503c', '#b4664a')[k], 2, 2, d=.055, kamine=1)
m = neu('s4h2'); ziegelhaus(m, .17, .13, .21, '#8f4a38', 4, 4, 'walm', d=.05)
m = neu('s4h3'); ziegelhaus(m, .13, .19, .15, '#b06a4c', 3, 3, 'flach', kamine=1); m.stoff('dunkelholz'); m.zyl(.02, -.04, .16, .026, .035, 10); m.stoff('dunkelmetall'); m.zyl(.02, -.04, .195, .029, .012, 10, .001)
m = neu('s4h4'); ziegelhaus(m, .12, .12, .13, '#c08a62', 2, 2, 'walm', 'ziegel', .06, 1)
m = neu('s4g0'); m.stoff('backstein', '#9a5440'); m.quader(0, 0, 0, .26, .22, .10); m.stoff('schiefer') # Fabrik mit Sheddach
for k in range(4): y = -.11 + k * .055; m.netz([(-.13, y, .10), (.13, y, .10), (.13, y, .145), (-.13, y, .145), (-.13, y + .055, .10), (.13, y + .055, .10)], [(3, 2, 5, 4)[::-1], (0, 3, 4), (1, 5, 2)], 10); m.stoff('glasfassade', '#9ab0b8'); m.netz([(-.13, y, .10), (.13, y, .10), (.13, y, .145), (-.13, y, .145)], [(0, 1, 2, 3)], 10); m.stoff('schiefer')
fensterreihe(m, .26, .22, .03, 6, .024, .045); m.stoff('backstein', '#8f4a38'); m.zyl(.10, .15, 0, .022, .34, 10, .015); m.zyl(.10, .15, .34, .019, .012, 10); m.zyl(.04, .16, 0, .020, .27, 10, .014); m.zyl(.04, .16, .27, .018, .012, 10); m.rauch(.10, .15, .36, 1.6); m.rauch(.04, .16, .29, 1.4)
m = neu('s4palast'); ziegelhaus(m, .40, .20, .16, '#a85c42', 2, 9, 'walm', d=.07, kamine=2); m.stoff('sandstein', '#dccfb2'); m.quader(0, .09, 0, .12, .07, .19); m.netz([(-.065, .127, .19), (.065, .127, .19), (0, .127, .235), (-.065, .05, .19), (.065, .05, .19), (0, .05, .235)], [(0, 1, 2), (0, 2, 5, 3), (2, 1, 4, 5)]); m.stoff('backstein', '#a85c42'); m.quader(0, -.01, .16, .075, .075, .24); m.stoff('sandstein', '#dccfb2'); m.quader(0, -.01, .40, .088, .088, .014); m.quader(0, -.01, .414, .066, .066, .055); m.stoff('kupfer'); m.zeltdach(0, -.01, .469, .052, .11, 4, .006); m.stoff('licht', '#fff2cc')
for w in range(4): m.zyl(math.sin(w * pi / 2) * .038, -.01 + math.cos(w * pi / 2) * .038, .355, .022, .003, 14, achse='y' if w % 2 == 0 else 'x')
m.stoff('dunkelholz', f=.6); m.quader(0, .127, 0, .035, .006, .06); m.saeulen([(-.045, .14), (-.015, .14), (.015, .14), (.045, .14)], .007, .13, 8); m.fahne(.17, .0, .22, .14)
m = neu('s4platz'); m.stoff('stein'); m.quader(0, 0, 0, .08, .08, .012); m.quader(0, 0, .012, .045, .045, .04); m.stoff('bronze'); m.quader(0, 0, .052, .016, .012, .045); m.kugel(0, 0, .104, .009, 7); m.stab((.006, 0, .09), (.03, .01, .11), .004, 4)
for sx in (-1, 1): m.stoff('dunkelmetall'); m.zyl(sx * .06, .05, 0, .003, .075, 5); m.stoff('licht'); m.kugel(sx * .06, .05, .08, .008, 6)
# ---------- 5 Moderne: Beton, Art déco ----------
def block(m, b, t, h, f='#c4bfb2', st='fassade', gesims=True, z=0, dach=True):
    m.stoff(st, f); m.quader(0, 0, z, b, t, h)
    if gesims: m.stoff('beton', hell(f, .85)); m.quader(0, 0, z + h, b + .006, t + .006, .008)
    if dach: m.stoff('beton', '#8a8a86'); m.quader(b * .18, -t * .15, z + h, b * .28, t * .3, .022); m.stoff('metall'); m.quader(-b * .22, t * .1, z + h + .006, b * .16, t * .2, .014)
m = neu('s5h0'); block(m, .16, .14, .20, '#cfc4ad')
m = neu('s5h1'); block(m, .13, .13, .28, '#b8a58c'); block(m, .09, .09, .07, '#b8a58c', z=.288)
m = neu('s5h2'); block(m, .22, .12, .16, '#c9c9c4'); m.stoff('backstein', '#9a5a46'); m.quader(-.08, .066, 0, .03, .012, .17)
m = neu('s5h3'); block(m, .12, .18, .13, '#a86a54'); m.stoff('volk'); m.quader(0, .095, .045, .10, .03, .005)
m = neu('s5h4'); m.haus(0, 0, .13, .12, .07, .055, 'putz', 'ziegel', wf='#ece6da', ueber=.02, fenster=2); m.stoff('gras'); m.quader(0, .1, 0, .15, .08, .004)
m = neu('s5g0') # Art-déco-Turm
for b, z, h in ((.18, 0, .20), (.14, .20, .14), (.10, .34, .10), (.06, .44, .05)): m.stoff('fassade', '#d2c6aa'); m.quader(0, 0, z, b, b, h); m.stoff('sandstein', '#e2d6ba'); [m.quader(sx * b / 2, sy * b / 2, z, .014, .014, h + .012) for sx in (-1, 1) for sy in (-1, 1)]
m.stoff('stahl'); m.zyl(0, 0, .49, .02, .05, 8, .006); m.zyl(0, 0, .54, .003, .07, 4)
m = neu('s5palast'); m.stoff('marmor', '#ece6d8'); m.quader(0, 0, 0, .46, .22, .018); m.quader(0, 0, .018, .42, .17, .10); m.quader(0, 0, .118, .43, .18, .010); fensterreihe(m, .42, .17, .045, 11, .015, .05); m.stoff('marmor', '#ece6d8'); m.treppe(0, .16, 0, .16, .08, .018, 3); m.saeulen([(-.07 + .028 * k, .115) for k in range(6)], .008, .095, 8, .018); m.quader(0, .10, .118, .17, .06, .012); m.satteldach(0, .10, .13, .06, .17, .03, .004, .006, dreh=pi / 2); m.zyl(0, 0, .128, .085, .055, 18); m.saeulen([(math.cos(k * pi / 6) * .078, math.sin(k * pi / 6) * .078) for k in range(12)], .005, .05, 6, .13); m.zyl(0, 0, .185, .088, .008, 18); m.kuppel(0, 0, .193, .074, .09, 18); m.zyl(0, 0, .275, .016, .03, 8); m.stoff('bronze'); m.zyl(0, 0, .305, .006, .03, 5); m.fahne(-.18, 0, .128, .13); m.fahne(.18, 0, .128, .13)
m = neu('s5platz'); m.stoff('beton'); m.zyl(0, 0, 0, .08, .01, 20); m.stoff('gras'); m.zyl(0, 0, .01, .06, .004, 18); m.stoff('granit'); m.quader(0, 0, .01, .02, .02, .16, 0, .6); 
# ---------- 6 Atomzeit: Hochhäuser ----------
def turmhaus(m, b, t, h, f='#8fb4c8', st='glasfassade', kante='#d8dce0', z=0, ant=0):
    m.stoff(st, f); m.quader(0, 0, z, b, t, h); m.stoff('beton', kante); m.quader(0, 0, z + h, b + .006, t + .006, .010); m.quader(0, 0, z, b + .012, t + .012, .022)
    if ant: m.stoff('metall'); m.zyl(0, 0, z + h, .004, ant, 5)
m = neu('s6h0'); turmhaus(m, .13, .13, .40)
m = neu('s6h1'); turmhaus(m, .20, .09, .32, '#b9c4c8', 'fassade')
m = neu('s6h2'); turmhaus(m, .15, .15, .24, '#7fa0a8'); turmhaus(m, .10, .10, .22, '#7fa0a8', z=.25, ant=.08)
m = neu('s6h3'); m.stoff('glasfassade', '#6f98b4'); m.zyl(0, 0, 0, .078, .36, 18); m.stoff('beton', '#dfe2e4'); m.zyl(0, 0, .36, .082, .012, 18); [m.zyl(0, 0, z, .081, .006, 18) for z in (.09, .18, .27)]
m = neu('s6h4'); block(m, .19, .13, .17, '#d8d4ca'); 
m = neu('s6g0'); m.stoff('beton', '#d0d2d2'); m.dreh([(.05, 0), (.026, .12), (.017, .36), (.017, .40)], 12); m.stoff('glasfassade', '#7fa6c0'); m.dreh([(.022, .385), (.06, .41), (.06, .44), (.03, .465)], 16); m.stoff('beton'); m.zyl(0, 0, .465, .02, .03, 10); m.stoff('volklack'); m.zyl(0, 0, .495, .008, .06, 6, .005); m.stoff('metall'); m.zyl(0, 0, .555, .004, .09, 5)
m = neu('s6palast'); m.stoff('beton', '#dcdcd6'); m.quader(0, 0, 0, .46, .30, .02); m.stoff('glasfassade', '#6f98b4'); m.quader(0, -.05, .02, .13, .10, .36); m.stoff('beton', '#ecebe4'); [m.quader(-.065 + k * .026, .0, .02, .006, .012, .36) for k in range(6)]; m.quader(0, -.05, .38, .14, .11, .012); m.quader(0, .05, .02, .42, .16, .012); m.stoff('glasfassade', '#86a8b8'); m.quader(0, .04, .03, .36, .11, .055); m.stoff('beton', '#ecebe4'); m.quader(0, .05, .085, .42, .17, .014); m.zyl(.14, .06, .10, .05, .03, 16, .07); m.kuppel(-.14, .06, .10, .055, .035, 16); m.fahne(-.05, .15, .02, .17); m.fahne(.05, .15, .02, .17)
m = neu('s6platz'); m.stoff('beton'); m.zyl(0, 0, 0, .085, .008, 24); m.stoff('wasser'); m.zyl(0, 0, .008, .07, .004, 24); m.stoff('stahl'); m.schlauch([(math.cos(w) * .03, math.sin(w) * .03, .01 + w * .02) for w in np.linspace(0, 6.5, 16)], .006, 6)
# ---------- 7 KI: glatte Glastürme mit Grün und Lichtkanten ----------
def smart(m, b, t, h, f='#9fc4d8', terr=3, licht='#5fd8ff'):
    for k in range(terr):
        q = 1 - k * .2; z = h * k / terr; m.stoff('glasfassade', f); m.quader(k * .008, -k * .008, z, b * q, t * q, h / terr); m.stoff('kunststoff', '#eef2f4'); m.quader(k * .008, -k * .008, z + h / terr, b * q + .012, t * q + .012, .008)
        m.stoff('laub', '#5f9a48')
        if k < terr - 1: [m.gestein(k * .008 + sx * b * q * .46, -k * .008 + sy * t * q * .46, z + h / terr + .012, .017, k * 4 + sx + sy, 1) for sx in (-1, 1) for sy in (-1, 1)]
        m.stoff('neon', licht); m.quader(k * .008, -k * .008 + t * q / 2 + .004, z + h / terr + .001, b * q, .004, .004)
m = neu('s7h0'); smart(m, .15, .15, .36)
m = neu('s7h1'); smart(m, .19, .11, .24, '#b8d4dc', 2)
m = neu('s7h2'); m.stoff('glasfassade', '#8fbcd8'); m.dreh([(.075, 0), (.085, .12), (.07, .28), (.04, .42), (0, .47)], 20, winkel=60); m.stoff('kunststoff'); [m.schlauch([(math.cos(w + z * 5) * r * 1.03, math.sin(w + z * 5) * r * 1.03, z) for z, r in ((0, .075), (.06, .083), (.12, .085), (.2, .08), (.28, .07), (.36, .055), (.42, .04))], .005, 5) for w in (0, 2.1, 4.2)]
m = neu('s7h3'); m.stoff('kunststoff', '#eceff0'); m.quader(0, 0, 0, .20, .15, .07, .015); m.stoff('glasfassade', '#8fbcd8'); m.quader(0, 0, .02, .205, .155, .03); m.stoff('solar'); m.quader(-.03, 0, .072, .10, .11, .006); m.stoff('laub', '#6aa24e'); [m.gestein(.065, -.045 + k * .045, .08, .022, k, 1) for k in range(3)]
m = neu('s7h4'); smart(m, .12, .12, .28, '#c4dce4', 4, '#8fffd0')
m = neu('s7g0'); m.stoff('kunststoff', '#f0f3f5'); m.zyl(0, 0, 0, .03, .46, 12, .022); [(m.stoff('glasfassade', '#8fbcd8'), m.zyl(0, 0, z, r, .035, 20), m.stoff('kunststoff'), m.zyl(0, 0, z + .035, r + .006, .008, 20), m.stoff('neon'), m.zyl(0, 0, z - .004, r + .003, .004, 20)) for z, r in ((.12, .085), (.24, .07), (.36, .055))]; m.stoff('metall'); m.zyl(0, 0, .46, .004, .1, 5)
m = neu('s7palast'); m.stoff('kunststoff', '#eef1f3'); m.zyl(0, 0, 0, .24, .02, 28); m.stoff('glasfassade', '#7fb4d4'); m.kugel(0, 0, .02, (.16, .16, .20), 24, 0, 90); m.stoff('kunststoff', '#f4f6f7'); [m.schlauch([(math.cos(w) * .168 * math.cos(u), math.sin(w) * .168 * math.cos(u), .02 + .21 * math.sin(u)) for u in np.linspace(0, 1.57, 8)], .008, 6) for w in np.arange(0, 6.2, pi / 4)]; m.stoff('neon'); m.zyl(0, 0, .02, .175, .006, 28); m.stoff('laub', '#5f9a48'); [m.gestein(math.cos(w) * .21, math.sin(w) * .21, .03, .022, int(w * 9), 1) for w in np.arange(.4, 6.2, .52)]; m.fahne(-.10, .2, .02, .2); m.fahne(.10, .2, .02, .2)
m = neu('s7platz'); m.stoff('kunststoff'); m.zyl(0, 0, 0, .07, .008, 24); m.stoff('neon'); m.zyl(0, 0, .008, .05, .002, 24); m.stoff('neon', '#a0e8ff'); m.kugel(0, 0, .09, .022, 10); m.stoff('metall'); m.dreh([(.02, .01), (.008, .03), (.012, .05)], 8)
# ---------- 8 Fusion: weiße Kuppeln, Plasma ----------
def rundbau(m, r, h, f='#f2f4f4', ring='#ffb45a', oben='kuppel'):
    m.stoff('keramik', f); m.dreh([(r * .8, 0), (r, h * .25), (r, h * .8), (r * .9, h)], 20, winkel=50); m.stoff('glut', ring); m.zyl(0, 0, h * .5, r + .003, .008, 20); m.stoff('fenster'); m.zyl(0, 0, h * .66, r + .002, h * .12, 20)
    if oben == 'kuppel': m.stoff('glas', '#a8d4e4'); m.kuppel(0, 0, h, r * .82, r * .6, 18)
m = neu('s8h0'); rundbau(m, .085, .12)
m = neu('s8h1'); rundbau(m, .06, .30); 
m = neu('s8h2'); m.stoff('keramik'); m.dreh([(.09, 0), (.05, .10), (.04, .24), (.065, .34), (.05, .40), (0, .43)], 20, winkel=60); m.stoff('glut', '#ffb45a'); m.zyl(0, 0, .335, .068, .008, 20); m.stoff('fenster'); m.zyl(0, 0, .355, .064, .018, 20)
m = neu('s8h3'); [(m.stoff('keramik'), m.kuppel(x, y, 0, r, r * .8, 16), m.stoff('fenster'), m.zyl(x, y, r * .22, r * 1.0, r * .16, 16)) for x, y, r in ((-.05, 0, .075), (.07, .03, .055), (.05, -.07, .045))]
m = neu('s8h4'); m.stoff('keramik'); m.quader(0, 0, 0, .17, .13, .20, .03); m.stoff('fenster'); m.quader(0, 0, .05, .174, .12, .025); m.quader(0, 0, .12, .174, .12, .025); m.stoff('glut', '#ffb45a'); m.quader(0, .066, .02, .004, .004, .16)
m = neu('s8g0'); m.stoff('keramik'); m.zyl(0, 0, 0, .11, .04, 24, .09); m.stoff('plasma', '#ff9a4a')
def ring(m, R, r, z, n=28, k=8, rx=0, x=0, y=0):
    with m.bei(x, y, z, rx=rx): m.schlauch([(math.cos(w) * R, math.sin(w) * R, 0) for w in np.linspace(0, 2 * pi, n + 1)], r, k, False)
ring(m, .075, .016, .10); m.stoff('keramik'); [m.schlauch([(math.cos(w) * .10, math.sin(w) * .10, .03), (math.cos(w) * .115, math.sin(w) * .115, .10), (math.cos(w) * .07, math.sin(w) * .07, .16), (0, 0, .19)], .012, 6) for w in np.arange(0, 6.2, pi / 3)]; m.zyl(0, 0, .18, .025, .12, 12, .012)
m = neu('s8palast'); m.stoff('keramik'); m.zyl(0, 0, 0, .25, .02, 28); m.dreh([(.17, .02), (.19, .06), (.13, .11), (.075, .16), (.055, .28), (.075, .34)], 24, winkel=60); m.stoff('glas', '#a8d4e4'); m.kuppel(0, 0, .34, .07, .06, 20); m.stoff('glut', '#ffb45a'); ring(m, .12, .008, .24); m.stoff('fenster'); m.zyl(0, 0, .065, .186, .02, 24); m.stoff('keramik'); [m.schlauch([(math.cos(w) * .22, math.sin(w) * .22, .02), (math.cos(w) * .19, math.sin(w) * .19, .13), (math.cos(w) * .12, math.sin(w) * .12, .24)], .009, 6) for w in np.arange(0, 6.2, pi / 3)]; m.fahne(-.1, .2, .02, .2); m.fahne(.1, .2, .02, .2)
m = neu('s8platz'); m.stoff('keramik'); m.zyl(0, 0, 0, .06, .01, 20); m.stoff('plasma', '#ffb060'); m.kugel(0, 0, .05, .024, 12); ring(m, .04, .003, .05, 20, 5, .5)
# ---------- 9 Weltraum: Titan, Startrampen, Bögen ----------
def titanturm(m, b, h, f='#9aa2b4', licht='#a88cff'):
    m.stoff('titan', f); m.zug([(math.cos(w) * b, math.sin(w) * b) for w in np.arange(0, 6.2, pi / 3)], h * .7, 0, .8); m.zug([(math.cos(w) * b * .72, math.sin(w) * b * .72) for w in np.arange(0, 6.2, pi / 3)], h * .3, h * .7, .3); m.stoff('neon', licht); [m.stab((math.cos(w) * b * 1.0, math.sin(w) * b * 1.0, .01), (math.cos(w) * b * .8, math.sin(w) * b * .8, h * .7), .003, 4) for w in np.arange(0, 6.2, pi / 3)]; m.stoff('fenster'); [m.zug([(math.cos(w) * b * (1.004 - z * .28), math.sin(w) * b * (1.004 - z * .28)) for w in np.arange(0, 6.2, pi / 3)], h * .035, h * z * .7) for z in (.25, .5, .75)]
m = neu('s9h0'); titanturm(m, .085, .40)
m = neu('s9h1'); titanturm(m, .07, .28, '#b4b8c4', '#5fd8ff')
m = neu('s9h2'); m.stoff('titan'); m.schlauch([(-.09, 0, 0), (-.085, 0, .18), (0, 0, .28), (.085, 0, .18), (.09, 0, 0)], [.035, .03, .026, .03, .035], 8); m.stoff('fenster'); m.kugel(0, 0, .285, (.045, .04, .03), 12); m.stoff('neon', '#a88cff'); m.zyl(0, 0, 0, .04, .006, 16)
m = neu('s9h3'); m.stoff('titan', '#c4c8d2'); m.quader(0, 0, 0, .19, .14, .08, .02); m.stoff('fenster'); m.quader(0, 0, .03, .194, .13, .02); m.stoff('metall'); m.dreh([(.0, .085), (.05, .11), (.055, .12)], 16, False); m.zyl(0, 0, .08, .008, .05, 6)
m = neu('s9h4'); m.stoff('titan', '#aab0bf'); [m.zyl(x, y, 0, .04, h, 12, .034) for x, y, h in ((-.045, 0, .22), (.045, .03, .30), (.02, -.06, .16))]; m.stoff('neon', '#a88cff'); [m.zyl(x, y, h, .036, .006, 12) for x, y, h in ((-.045, 0, .22), (.045, .03, .30), (.02, -.06, .16))]; m.stoff('fenster'); [m.zyl(x, y, h * .6, .038, .02, 12) for x, y, h in ((-.045, 0, .22), (.045, .03, .30), (.02, -.06, .16))]
m = neu('s9g0'); m.stoff('beton', '#8d9098'); m.zyl(0, 0, 0, .13, .018, 8); m.stoff('licht', '#ffcf5a'); m.zyl(0, 0, .018, .10, .002, 24); m.stoff('beton', '#6d7078'); m.zyl(0, 0, .019, .09, .003, 24); m.stoff('keramik'); m.dreh([(.028, .03), (.032, .08), (.032, .24), (.02, .31), (0, .35)], 14, winkel=60); m.stoff('volklack'); m.zyl(0, 0, .14, .033, .03, 14); m.stoff('titan'); [m.netz([(math.cos(w) * .03, math.sin(w) * .03, .11), (math.cos(w) * .065, math.sin(w) * .065, .02), (math.cos(w) * .03, math.sin(w) * .03, .04)], [(0, 1, 2), (2, 1, 0)]) for w in (0, 1.57, 3.14, 4.71)]; m.stoff('dunkelmetall'); m.quader(-.075, 0, .018, .02, .02, .28); [m.stab((-.075, 0, z), (-.03, 0, z), .004, 4) for z in (.12, .2, .27)]
m = neu('s9palast'); m.stoff('titan', '#b8bdc9'); m.zyl(0, 0, 0, .25, .02, 6); m.zug([(math.cos(w) * .17, math.sin(w) * .17) for w in np.arange(0, 6.2, pi / 3)], .10, .02, .75); m.zug([(math.cos(w) * .10, math.sin(w) * .10) for w in np.arange(0, 6.2, pi / 3)], .26, .12, .45); m.stoff('neon', '#a88cff'); ring(m, .16, .006, .24, rx=.25); ring(m, .13, .005, .32, rx=-.25); m.stoff('fenster'); m.zug([(math.cos(w) * .166, math.sin(w) * .166) for w in np.arange(0, 6.2, pi / 3)], .02, .05); m.stoff('metall'); m.zyl(0, 0, .38, .006, .12, 5); m.fahne(-.1, .19, .02, .2); m.fahne(.1, .19, .02, .2)
m = neu('s9platz'); m.stoff('titan'); m.zyl(0, 0, 0, .06, .012, 6); m.stoff('neon', '#a88cff'); m.zyl(0, 0, .012, .04, .003, 6); m.stoff('kristall', '#c0b0ff', zeichen=6); m.dreh([(.0, .03), (.014, .06), (0, .11)], 6, False)
# ---------- 10 Interstellar: Kristalltürme, schwebende Ringe ----------
def kristallturm(m, r, h, f='#cfeaf6', licht='#fff0c0', n=6):
    m.stoff('kristall', f, zeichen=6); m.dreh([(r * .75, 0), (r, h * .16), (r * .62, h * .78), (0, h)], n, winkel=5); m.stoff('keramik'); m.zyl(0, 0, 0, r * 1.15, .016, n); m.stoff('licht', licht); m.zyl(0, 0, .016, r * .95, .003, n)
m = neu('s10h0'); kristallturm(m, .075, .46)
m = neu('s10h1'); kristallturm(m, .06, .32, '#e4d8ff'); 
with m.bei(.075, .02, 0, ry=.15): kristallturm(m, .035, .20, '#e4d8ff')
m = neu('s10h2'); m.stoff('keramik'); m.dreh([(.07, 0), (.03, .05), (.02, .16)], 14, winkel=60); m.stoff('kristall', '#d8f4ff', zeichen=6); m.dreh([(0, .15), (.075, .22), (.05, .30), (0, .36)], 8, False, winkel=5); m.stoff('licht'); ring(m, .095, .005, .23)
m = neu('s10h3'); m.stoff('keramik'); m.kuppel(0, 0, 0, .095, .07, 18); m.stoff('fenster', '#6a90b0'); m.zyl(0, 0, .018, .094, .014, 18); m.stoff('kristall', '#d8f4ff', zeichen=6); m.dreh([(.03, .06), (.035, .09), (0, .16)], 6, winkel=5)
m = neu('s10h4'); [(m.stoff('keramik'), m.dreh([(r, z), (r * 1.12, z + .02), (r * .9, z + .04)], 18, winkel=60), m.stoff('fenster', '#6a90b0'), m.zyl(0, 0, z + .016, r * 1.10, .010, 18)) for r, z in ((.08, 0), (.07, .08), (.058, .16), (.045, .24))]; m.stoff('kristall', '#d8f4ff', zeichen=6); m.zyl(0, 0, 0, .025, .30, 6)
m = neu('s10g0'); m.stoff('keramik'); m.zyl(0, 0, 0, .10, .014, 24); m.stoff('licht', '#ffe9a8'); m.kugel(0, 0, .22, .045, 14); m.stoff('titan', '#dfe3ea'); ring(m, .11, .008, .22, rx=.5); ring(m, .14, .007, .22, rx=-.7); ring(m, .08, .007, .22, rx=1.4); m.stoff('keramik'); m.dreh([(.045, .014), (.012, .07), (.008, .12)], 12, winkel=60)
m = neu('s10palast'); m.stoff('keramik'); m.zyl(0, 0, 0, .25, .016, 24); m.zyl(0, 0, .016, .20, .016, 24); kristallturm(m, .10, .62, '#e8f6ff', '#fff0c0', 8); [(m.stoff('kristall', '#dfeaff', zeichen=6), m.bei) for _ in (0,)]
for k in range(6):
    w = k * pi / 3 + .52
    with m.bei(math.cos(w) * .15, math.sin(w) * .15, .03, rz=w, ry=.18): m.dreh([(.022, 0), (.03, .05), (0, .24)], 6, winkel=5)
m.stoff('licht', '#ffe9a8'); ring(m, .15, .006, .36); ring(m, .11, .005, .46); m.fahne(-.1, .2, .02, .2); m.fahne(.1, .2, .02, .2)
m = neu('s10platz'); m.stoff('keramik'); m.zyl(0, 0, 0, .07, .01, 24); m.stoff('kristall', '#d8f4ff', zeichen=6); m.dreh([(0, .04), (.02, .07), (0, .13)], 8, False, winkel=5); m.stoff('licht'); ring(m, .045, .003, .08)
if __name__ == '__main__':
    for z in range(11): ausgeben({k: v for k, v in M.items() if k.startswith(f's{z}') and not k[len(f's{z}')].isdigit()}, f'../public/daten3d/stadt{z}.bin')
