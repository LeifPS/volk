# Mauern, Distrikte (5 Epochen: 0 Altertum, 1 Mittelalter/Renaissance, 2 Industrie/Moderne/Atom, 3 KI/Fusion, 4 Weltraum/Sterne), Kolonien, Lager, Ruinen
from form import *
import natur as N, staedte as S
from staedte import saeulenhalle, fachwerk, palazzo, kuppelbau, ziegelhaus, block, turmhaus, smart, rundbau, ring, titanturm, kristallturm, turm, fensterreihe, rauchfang, romhaus
M = {}
def neu(name, stoff='holz', saat=1): m = Form(stoff).saat(saat); M[name] = m; return m
def baum(m, x, y, art='laub0', s=.55): m.dazu(N.M[art], x, y, 0, m.z(0, 6), s)
def haus(m, art, x, y, rz=0, s=1): m.dazu(S.M[art], x, y, 0, rz, s)
def kreis(n, r, w0=0): return [(math.cos(w0 + 2 * pi * k / n) * r, math.sin(w0 + 2 * pi * k / n) * r, w0 + 2 * pi * k / n) for k in range(n)]
def kisten(m, x, y, n=5, g=.035, st='hellholz'):
    with m.mit(st):
        for k in range(n): m.quader(x + m.z(-1, 1) * g * 1.6, y + m.z(-1, 1) * g * 1.6, 0 if k < n * .7 else g, g, g, g, .003, dreh=m.z(0, 1.5))
def faesser(m, x, y, n=3, g=.018):
    for k in range(n): m.stoff('holz'); m.zyl(x + k * g * 2.1, y + (k % 2) * g, 0, g, g * 2.2, 9)
def zelt(m, x, y, r=.09, h=.11, rz=0, st='leinen', f=None):
    with m.bei(x, y, 0, rz=rz): m.stoff(st, f); m.satteldach(0, 0, 0, r * 1.3, r * 1.7, h, 0, .004, giebel=(st)); m.stoff('dunkelholz'); [m.zyl(0, se * r * .85, 0, .004, h * 1.12, 4) for se in (-1, 1)]; m.stoff('volk'); m.netz([(0, r * .86, h * 1.1), (.05, r * .86, h * 1.0), (0, r * .86, h * .92)], [(0, 1, 2), (2, 1, 0)])
def stand(m, x, y, rz=0, b=.11, t=.08):
    with m.bei(x, y, 0, rz=rz):
        m.stoff('dunkelholz'); [m.zyl(sx * b / 2, sy * t / 2, 0, .004, .085 if sy > 0 else .10, 4) for sx in (-1, 1) for sy in (-1, 1)]; m.stoff('hellholz'); m.quader(0, .01, 0, b * .95, t * .5, .035); m.stoff('volk')
        n = 6
        for k in range(n):
            m.stoff('volk') if k % 2 else m.stoff('leinen'); x0, x1 = -b * .56 + b * 1.12 * k / n, -b * .56 + b * 1.12 * (k + 1) / n; m.netz([(x0, -t * .6, .104), (x1, -t * .6, .104), (x1, t * .75, .075), (x0, t * .75, .075)], [(0, 1, 2, 3), (3, 2, 1, 0)])
        for k, c in enumerate(('#c8452f', '#d8a030', '#6a9a3a', '#a0522d')): m.stoff('kunststoff', c, rau=.9); m.kugel(-b * .33 + k * b * .22, .015, .038, (.010, .014, .008), 6)
def kran_holz(m, x, y, rz=0, s=1):
    with m.bei(x, y, 0, rz=rz, s_=s): m.stoff('dunkelholz'); m.quader(0, 0, 0, .06, .06, .02); m.stab((0, 0, 0), (0, 0, .26), .010, 5); m.stab((0, -.03, .24), (0, .17, .32), .008, 5); m.stab((0, -.05, .02), (0, 0, .2), .006, 4); m.rad(.03, 0, .06, .045, .02, 6); m.stoff('leinen'); m.stab((0, .165, .315), (0, .165, .12), .002, 3); m.stoff('stein'); m.quader(0, .165, .085, .04, .04, .035)
def kran_stahl(m, x, y, rz=0, h=.34, l=.24, f='#e0a52c'):
    with m.bei(x, y, 0, rz=rz):
        m.stoff('stahl', f)
        for sx in (-1, 1):
            for sy in (-1, 1): m.stab((sx * .010, sy * .010, 0), (sx * .010, sy * .010, h), .0025, 4)
        for k in range(8): z = h * k / 8; m.stab((-.01, -.01, z), (.01, .01, z + h / 8), .0018, 3); m.stab((.01, -.01, z), (-.01, .01, z + h / 8), .0018, 3)
        m.quader(0, l * .32, h, .014, l * 1.3, .012); m.quader(0, 0, h, .026, .03, .035); m.stoff('beton'); m.quader(0, -l * .28, h - .02, .03, .04, .03); m.stoff('metall'); m.stab((0, l * .75, h), (0, l * .75, h * .45), .0015, 3); m.stoff('beton'); m.quader(0, l * .75, h * .38, .05, .012, .03)
def container(m, x, y, n=6, rz=0):
    F = ['#b5432f', '#2f6ea5', '#d09a2c', '#4a8a52', '#8a8f94', '#c86a2c']
    with m.bei(x, y, 0, rz=rz):
        for k in range(n): m.stoff('blech', F[(k * 5 + int(x * 50)) % 6]); m.quader((k % 3) * .042 - .042, ((k // 3) % 2) * .1 - .05, (k // 6) * .038, .038, .092, .036)
# ---------- Mauern: Sechseck-Ring mit Tor in jeder Kantenmitte ----------
def mauerring(m, R, stueck, eck, tor):
    for k in range(6):
        w = pi / 6 + k * pi / 3; a = (math.cos(w) * R, math.sin(w) * R); b = (math.cos(w + pi / 3) * R, math.sin(w + pi / 3) * R)
        with m.bei(a[0], a[1], 0, rz=w): eck()
        mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2; ri = math.atan2(b[1] - a[1], b[0] - a[0])
        with m.bei(mx, my, 0, rz=ri): tor(); [stueck(se * (R * .25 + .035), R * .5 - .11) for se in (-1, 1)]
m = neu('mauer1')
def st1(x, l): n = max(2, int(l / .026)); [(m.stoff('holz', f=m.z(.8, 1.1)), m.zyl(x - l / 2 + l * (k + .5) / n, 0, 0, .014, .10 + m.z(0, .015), 5), m.zyl(x - l / 2 + l * (k + .5) / n, 0, .108, .014, .03, 5, .001)) for k in range(n)]
def ec1(): m.stoff('holz'); m.quader(0, 0, .10, .10, .10, .012); [m.zyl(sx * .04, sy * .04, 0, .008, .19, 5) for sx in (-1, 1) for sy in (-1, 1)]; m.stoff('stroh'); m.zeltdach(0, 0, .19, .055, .06, 4, .02)
def to1(): m.stoff('dunkelholz'); [m.zyl(se * .07, 0, 0, .013, .17, 6) for se in (-1, 1)]; m.quader(0, 0, .155, .18, .02, .018); m.stoff('volk'); m.quader(0, .012, .10, .05, .003, .05)
mauerring(m, .88, st1, ec1, to1)
m = neu('mauer2')
def st2(x, l, h=.13, d=.05, f='#a89f8f'): m.stoff('stein', f); m.quader(x, 0, 0, l + .06, d, h, 0, 1, .86); m.quader(x, 0, h, l + .06, d * 1.05, .008); n = max(2, int(l / .05)); [m.quader(x - l / 2 + l * (k + .5) / n, -d * .42, h + .008, l / n * .55, d * .22, .022) for k in range(n)]
def ec2(r=.062, h=.19, f='#a89f8f', dach=True):
    m.stoff('stein', f); m.zyl(0, 0, 0, r * 1.08, h, 12, r); m.zyl(0, 0, h, r * 1.16, .014, 12); m.zinnen(0, 0, h + .014, 0, 0, .022, .022, rund=r * 1.06); m.stoff('fenster'); m.quader(r, 0, h * .55, .01, .008, .03)
def to2(f='#a89f8f'):
    m.stoff('stein', f); [m.quader(se * .075, 0, 0, .055, .085, .19) for se in (-1, 1)]; m.quader(0, 0, .115, .12, .075, .075); [m.zinnen(se * .075, 0, .19, .05, .08, .018, .02) for se in (-1, 1)]; m.stoff('volk'); m.quader(0, -.041, .08, .04, .003, .075)
mauerring(m, .88, st2, ec2, to2)
m = neu('mauer3') # sternförmige Festung
def st3(x, l): m.stoff('backstein', '#a8714f'); m.quader(x, 0, 0, l + .06, .09, .12, 0, 1, .7); m.stoff('gras'); m.quader(x, .01, .12, l + .06, .055, .006)
def ec3():
    P = [(.15, 0), (.04, .10), (-.05, .06), (-.05, -.06), (.04, -.10)]; m.stoff('backstein', '#a8714f'); m.zug(P, .14, 0, .88); m.stoff('sandstein'); m.zug([(x * .9, y * .9) for x, y in P], .010, .14); m.stoff('gras'); m.zug([(x * .78, y * .78) for x, y in P], .004, .15); m.stoff('dunkelmetall'); m.stab((.02, 0, .165), (.12, 0, .175), .010, 7); m.stoff('dunkelholz'); m.quader(.01, 0, .15, .05, .03, .014)
def to3(): m.stoff('sandstein', '#d2c3a0'); [m.quader(se * .07, 0, 0, .05, .11, .15) for se in (-1, 1)]; m.quader(0, 0, .10, .10, .10, .06); m.stoff('schiefer'); m.walmdach(0, 0, .16, .20, .11, .04, .01, .3); m.stoff('volk'); m.quader(0, -.052, .055, .04, .003, .06)
mauerring(m, .84, st3, ec3, to3)
m = neu('mauer4') # Bunkerlinie
def st4(x, l): m.stoff('beton', '#9b9c98'); m.quader(x, 0, 0, l + .06, .07, .09, 0, 1, .7); m.stoff('metall'); n = 4; [m.zyl(x - l / 2 + l * k / (n - 1), 0, .09, .003, .045, 4) for k in range(n)]; m.stab((x - l / 2, 0, .115), (x + l / 2, 0, .115), .0015, 3); m.stab((x - l / 2, 0, .13), (x + l / 2, 0, .13), .0015, 3)
def ec4(): m.stoff('beton', '#a5a6a1'); m.zyl(0, 0, 0, .095, .09, 8, .08); m.zyl(0, 0, .09, .07, .035, 8, .05); m.stoff('dunkelmetall'); m.zyl(0, 0, .055, .092, .014, 8); m.stoff('stahl'); m.kuppel(0, 0, .125, .03, .02, 10); [m.stab((.02, se * .01, .14), (.11, se * .01, .155), .004, 5) for se in (-1, 1)]
def to4(): m.stoff('beton', '#a5a6a1'); [m.quader(se * .085, 0, 0, .05, .10, .12) for se in (-1, 1)]; m.stoff('stahl', '#d6b23a'); m.quader(0, 0, .055, .12, .008, .010); m.stoff('volklack'); m.quader(.085, -.052, .05, .035, .004, .04)
mauerring(m, .86, st4, ec4, to4)
# ---------- Campus ----------
m = neu('d_campus_0'); saeulenhalle(m, 0, .30, 0, .30, .17, .13, nb=6, nt=3); m.stoff('sandstein'); m.quader(-.42, -.05, 0, .10, .42, .012); m.saeulen([(-.38, -.24 + .076 * k) for k in range(6)], .010, .10, 8, .012); m.stoff('ziegel'); m.quader(-.42, -.05, .125, .13, .46, .012); [ (m.stoff('marmor'), m.quader(x, y, 0, .035, .035, .03), m.zyl(x, y, .03, .010, .05, 7, .008), m.kugel(x, y, .088, .010, 7)) for x, y in ((.25, .05), (-.2, .05), (.02, -.05))]; m.stoff('bronze'); ring(m, .05, .004, .1, 20, 5, .9, .38, .1); m.stoff('marmor'); m.zyl(.38, .1, 0, .03, .06, 10); [haus(m, 's1h4', *p) for p in ((.42, -.26, 2.2), (-.18, -.38, 3.1))]; baum(m, .2, -.32, 'laub2', .5); baum(m, -.5, .3, 'nadel1', .5); baum(m, .55, .25, 'nadel1', .45)
m = neu('d_campus_1'); [m.haus(x, y, b, .36, .13, .08, 'sandstein', 'schiefer', dreh=r, ueber=.012, fenster=5, tuer=False, wf='#d6c6a2') for x, y, b, r in ((-.28, .1, .13, 0), (.28, .1, .13, 0), (0, .32, .13, pi / 2))]; m.stoff('gras'); m.quader(0, .08, 0, .38, .30, .006); turm(m, .28, .34, .055, .26, 'x', 'sandstein', '#d6c6a2', dh=.001); m.stoff('kupfer'); m.kuppel(.28, .34, .285, .066, .06, 14); m.stoff('dunkelmetall'); m.stab((.28, .34, .32), (.28, .25, .39), .010, 7); m.stoff('sandstein', '#d6c6a2'); m.quader(0, .1, .006, .05, .05, .04); m.stoff('bronze'); m.kugel(0, .1, .07, .024, 10); fw = [haus(m, 's2h4', -.38, -.32, 3.1, .95), haus(m, 's3h0', .38, -.30, 3.1, .9)]; [baum(m, x, y, 'laub1', .42) for x, y in ((-.12, .0), (.12, .18), (.0, -.42))]
m = neu('d_campus_2'); 
with m.bei(0, .26, rz=pi): ziegelhaus(m, .46, .17, .17, '#a4583f', 3, 10, 'walm', d=.06, kamine=2); m.stoff('sandstein'); m.quader(0, .09, 0, .09, .04, .24); m.stoff('kupfer'); m.zeltdach(0, .09, .24, .055, .1, 4)
m.stoff('beton', '#e2e2dc'); m.zyl(.38, -.12, 0, .10, .10, 18); m.stoff('metall', '#dfe3e6'); m.kuppel(.38, -.12, .10, .098, .09, 18); m.stoff('dunkelmetall'); m.quader(.38, -.19, .13, .022, .06, .07); 
with m.bei(-.38, -.10): turmhaus(m, .16, .2, .20, '#8fb4c0', 'glasfassade')
m.stoff('gras'); m.zyl(0, -.12, 0, .16, .006, 24); m.stoff('beton'); m.quader(0, -.12, .004, .025, .32, .004); m.quader(0, -.12, .004, .32, .025, .004); [baum(m, x, y, 'laub0', .42) for x, y in ((-.08, -.2), (.09, -.05), (-.09, -.03), (.1, -.22), (-.2, -.42), (.25, -.42))]; m.stoff('stahl'); m.zyl(-.38, -.1, .22, .005, .05, 5); 
with m.bei(-.38, -.1, .27, rx=.7): m.dreh([(0, 0), (.04, .008), (.06, .025)], 16, False); m.dreh([(.06, .025), (.04, .010), (0, .003)], 16, False)
m = neu('d_campus_3'); 
with m.bei(0, .25): rundbau(m, .17, .16, ring='#5fd8ff')
m.stoff('neon'); ring(m, .23, .007, .27, 32, 6, .25, 0, .25); 
with m.bei(-.40, -.02): smart(m, .15, .15, .30)
with m.bei(.40, -.04): rundbau(m, .09, .20, ring='#5fd8ff', oben='')
m.stoff('kunststoff'); m.zyl(.40, -.04, .2, .008, .06, 6); m.stoff('glas'); m.kugel(.40, -.04, .29, .045, 14); [(m.stoff('kunststoff'), m.zyl(x, y, 0, .05, .012, 16), m.stoff('neon'), m.zyl(x, y, .012, .035, .003, 16), m.stoff('neon', '#a0f0ff'), m.kugel(x, y, .06, .014, 8)) for x, y in ((-.14, -.32), (.14, -.32))]; [baum(m, x, y, 'birke1', .5) for x, y in ((-.55, .25), (.55, .2), (0, -.45), (-.3, -.4), (.32, -.42))]
m = neu('d_campus_4'); m.stoff('keramik'); m.zyl(0, .2, 0, .24, .02, 24); 
with m.bei(0, .2, .02): kristallturm(m, .11, .52, '#bfe6ff', '#9fe8ff', 8)
m.stoff('licht', '#bfefff'); ring(m, .19, .006, .22, 32, 6, .2, 0, .2); ring(m, .16, .006, .34, 32, 6, -.25, 0, .2); [(m.stoff('titan', '#c8ccd6'), m.zyl(x, y, 0, .06, .012, 6), m.stoff('kristall', '#bfe6ff', zeichen=6), m.quader(x, y, .05, .05, .012, .09, dreh=w)) for x, y, w in kreis(5, .42, .3)]; [haus(m, 's10h3', x, y, 0, .85) for x, y in ((-.46, .3), (.46, .3))]
# ---------- Handelsplatz ----------
m = neu('d_handelsplatz_0'); [stand(m, x, y, r) for x, y, r in ((-.32, .14, .3), (-.12, .22, .1), (.12, .22, -.1), (.32, .14, -.3), (-.36, -.12, 1.2), (.36, -.12, -1.2), (-.2, -.34, 2.8), (.2, -.34, -2.8))]; m.haus(0, .44, .34, .13, .10, .06, 'sandstein', 'ziegel', ueber=.02, wf='#dcc59a', dreh=0); [kisten(m, x, y) for x, y in ((-.5, .3), (.5, .28), (.05, -.42))]
for x, y in ((-.05, .02), (.0, .05), (.05, .02), (.48, -.3)): m.stoff('lehm', '#b86a42'); [m.bei]; 
def amphore(m, x, y, s=1):
    with m.bei(x, y, 0, s_=s): m.stoff('lehm', '#b8683f'); m.dreh([(.008, 0), (.018, .025), (.014, .045), (.007, .055), (.010, .065)], 9, winkel=60)
[amphore(m, x, y) for x, y in ((-.05, .02), (-.01, .05), (.04, .03), (.48, -.3), (.52, -.27), (-.52, -.28))]; m.stoff('volk'); m.netz([(-.08, -.10, .004), (.08, -.10, .004), (.08, -.02, .004), (-.08, -.02, .004)], [(0, 1, 2, 3)])
m = neu('d_handelsplatz_1'); 
with m.bei(0, .30): palazzo(m, .42, .18, .17, '#e9cf9a', 2, 8, 'ziegel', .06, True)
m.stoff('putz', '#e9cf9a'); m.quader(0, .33, .17, .07, .07, .16); m.stoff('kupfer'); m.zeltdach(0, .33, .33, .045, .09, 4); m.stoff('licht', '#fff2cc'); m.zyl(0, .366, .29, .02, .003, 12, achse='y'); [stand(m, x, y, r) for x, y, r in ((-.3, .0, .2), (0, .02, 0), (.3, .0, -.2), (-.16, -.24, 3), (.16, -.24, 3.2))]; haus(m, 's2h1', -.46, -.2, 1.6, .95); haus(m, 's3h2', .46, -.22, -1.6, .9); kisten(m, .1, -.42); faesser(m, -.12, -.42, 4)
m = neu('d_handelsplatz_2'); m.stoff('marmor', '#e4ddca'); m.quader(0, .28, 0, .40, .24, .02); m.quader(0, .28, .02, .35, .19, .14); m.saeulen([(-.16 + .064 * k, .155) for k in range(6)], .012, .12, 8, .02); m.quader(0, .17, .15, .38, .06, .02); m.satteldach(0, .17, .17, .06, .38, .055, .004, .006, dreh=pi / 2); m.quader(0, .28, .16, .36, .2, .012); m.stoff('glas'); m.kuppel(0, .30, .17, .07, .06, 14)
with m.bei(-.40, .05): turmhaus(m, .15, .15, .40, '#7fa6b8', 'glasfassade', ant=.07)
with m.bei(.42, .06): block(m, .14, .16, .26, '#c9b48e')
container(m, .34, -.28, 9, .3); m.stoff('backstein', '#9a5a46'); m.quader(-.32, -.30, 0, .26, .15, .09); m.stoff('blech', '#8a9094'); m.satteldach(-.32, -.30, .09, .15, .26, .04, .01, dreh=pi / 2); m.stoff('volklack'); m.quader(-.32, -.378, .055, .2, .004, .02)
m = neu('d_handelsplatz_3'); m.stoff('keramik'); m.quader(0, .24, 0, .46, .26, .03, .02); m.stoff('glas'); m.kugel(0, .24, .03, (.20, .12, .13), 20, 0, 90); m.stoff('keramik'); [m.schlauch([(x, .24 - .122 * math.cos(u), .03 + .135 * math.sin(u) * math.sqrt(max(0, 1 - (x / .2)**2))) for u in np.linspace(0, pi, 9)], .006, 5) for x in (-.12, 0, .12)]
[(m.stoff('kunststoff'), m.zyl(x, y, 0, .055, .05, 6), m.stoff('licht', '#ffcf5a'), m.zyl(x, y, .05, .042, .003, 6), m.stoff('volklack'), m.quader(x, y, .09, .04, .04, .035, .004)) for x, y in ((-.32, -.12), (0, -.2), (.32, -.12))]
with m.bei(-.46, .1): smart(m, .13, .13, .34, '#a8c8d4', 3, '#ffcf5a')
with m.bei(.46, .1): smart(m, .13, .13, .26, '#a8c8d4', 3, '#ffcf5a')
[(m.stoff('neon', '#ffcf5a'), m.quader(x, y, .10, .11, .003, .06), m.stoff('metall'), m.zyl(x, y, 0, .005, .10, 5)) for x, y in ((-.18, -.38), (.18, -.38))]
m = neu('d_handelsplatz_4'); m.stoff('titan', '#d6cfae'); m.zyl(0, .18, 0, .2, .02, 6); 
with m.bei(0, .18, .02): m.dreh([(.07, 0), (.04, .12), (.03, .4), (.05, .46), (0, .56)], 12, winkel=60); m.stoff('licht', '#ffd86a'); ring(m, .10, .006, .18); ring(m, .085, .006, .30)
[(m.stoff(('volklack', 'titan', 'keramik')[k % 3]), m.quader(x, y + .18, .10 + .07 * (k % 4), .055, .055, .055, .006, dreh=w), m.stoff('licht', '#ffd86a'), m.quader(x, y + .18, .094 + .07 * (k % 4), .04, .04, .003, dreh=w)) for k, (x, y, w) in enumerate(kreis(9, .32, .2))]; haus(m, 's9h3', -.44, -.28, 0, .9); haus(m, 's10h0', .46, -.25, 0, .7)
# ---------- Industriezone ----------
def ofen(m, x, y, s=1):
    with m.bei(x, y, 0, s_=s): m.stoff('lehm', '#a8694a'); m.dreh([(.06, 0), (.058, .05), (.035, .10), (.022, .15), (.018, .17)], 12, winkel=60); m.stoff('glut'); m.quader(0, -.057, .004, .03, .012, .03); m.rauch(0, 0, .18, .9)
m = neu('d_industriezone_0'); m.haus(-.22, .26, .19, .28, .09, .10, 'holz', 'stroh', dreh=pi / 2, tuer=False); m.stoff('dunkelholz'); [m.zyl(.06 + .1 * k, .16, 0, .007, .1, 5) for k in range(4)]; [m.zyl(.06 + .1 * k, .34, 0, .007, .12, 5) for k in range(4)]; m.stoff('schindel'); m.netz([(.02, .13, .10), (.40, .13, .10), (.40, .37, .125), (.02, .37, .125)], [(0, 1, 2, 3), (3, 2, 1, 0)]); ofen(m, .2, .25, 1); ofen(m, -.38, -.05); ofen(m, -.24, -.14, .8); m.stoff('dunkelmetall'); m.quader(.12, .10, .03, .05, .02, .014); m.stoff('holz'); m.zyl(.12, .10, 0, .015, .03, 7); m.stoff('rinde'); [m.stab((.28, -.22 + .032 * (k % 4) + .016 * (k // 4), .016 + .028 * (k // 4)), (.52, -.22 + .032 * (k % 4) + .016 * (k // 4), .016 + .028 * (k // 4)), .015, 6) for k in range(7)]; kisten(m, .1, -.35, 6); m.stoff('stein'); [m.quader(-.1 + .05 * k, -.36 + .03 * (k % 2), 0, .045, .035, .03, .003) for k in range(3)]; kran_holz(m, .45, .08, 2, .8)
m = neu('d_industriezone_1'); m.stoff('stein', '#b8ab94'); m.zyl(-.32, .24, 0, .085, .24, 12, .06); m.stoff('schindel'); m.zyl(-.32, .24, .24, .072, .07, 12, .004); m.stoff('dunkelholz')
with m.bei(-.32, .165, .235), m.dreher(0, 0, 0, (0, 1, 0), 0): 
    m.zyl(0, -.02, 0, .008, .05, 6, achse='y')
    for k in range(4):
        with m.bei(0, -.022, 0, ry=k * pi / 2 + .4): m.stoff('dunkelholz'); m.quader(0, 0, 0, .008, .006, .17); m.stoff('leinen'); m.quader(.018, 0, .04, .034, .003, .125)
haus(m, 's2h3', .02, .32, 1.57, 1.3); ofen(m, .3, .32, 1.15); ofen(m, .44, .22, .9); fachwerk_ = haus(m, 's2h1', .38, -.12, .2, 1.05); m.stoff('dunkelholz'); m.quader(-.35, -.18, 0, .26, .16, .008); [m.zyl(-.47 + .24 * (k % 2), -.25 + .14 * (k // 2), 0, .007, .11, 5) for k in range(4)]; m.stoff('ziegel'); m.satteldach(-.35, -.18, .11, .16, .26, .06, .015, dreh=pi / 2); m.rad(-.35, -.27, .055, .05, .015); faesser(m, .05, -.05, 4); kisten(m, .08, -.35, 7); m.stoff('rinde'); [m.stab((-.12, -.4 + .03 * k, .014), (-.0, -.4 + .03 * k, .014), .013, 6) for k in range(4)]
m = neu('d_industriezone_2'); haus(m, 's4g0', -.25, .22, 0, 1.15); m.stoff('beton', '#b8bab8'); 
with m.bei(.34, .28): m.dreh([(.115, 0), (.075, .18), (.07, .24), (.078, .30)], 20, False, winkel=70); m.stoff('schnee', '#cfd4d6'); m.zyl(0, 0, .26, .07, .003, 18); m.rauch(0, 0, .30, 2.2)
m.stoff('blech'); [ (m.stoff('metall', '#c4c8c8'), m.zyl(x, y, 0, .052, .10, 16), m.kuppel(x, y, .10, .052, .018, 16)) for x, y in ((.10, -.02), (.10, -.15))]; m.stoff('kupfer', '#b8703a'); m.schlauch([(.1, -.02, .13), (.1, .12, .15), (.24, .2, .15), (.3, .22, .1)], .010, 6); m.stoff('backstein', '#94503c'); m.quader(-.32, -.26, 0, .30, .17, .11); m.stoff('blech', '#7f868a'); m.satteldach(-.32, -.26, .11, .17, .30, .05, .012, dreh=pi / 2); kran_stahl(m, .42, -.16, 2.4, .32, .22); container(m, .22, -.36, 6, 1.4); m.stoff('dunkelmetall'); [m.stab((-.02, -.46 + .03 * k, .006), (.12, -.46 + .03 * k, .006), .004, 4) for k in range(2)]; m.stoff('kohle'); m.gestein(-.06, -.36, .01, (.07, .06, .05), 4, 2, .2, 1)
m = neu('d_industriezone_3'); m.stoff('keramik'); m.quader(0, .24, 0, .44, .24, .05, .02); m.stoff('glut', '#ff9a4a'); ring(m, .13, .024, .10, 32, 10, 0, 0, .24); m.stoff('titan'); [m.schlauch([(math.cos(w) * .17, .24 + math.sin(w) * .17, .03), (math.cos(w) * .17, .24 + math.sin(w) * .17, .12), (math.cos(w) * .09, .24 + math.sin(w) * .09, .16)], .012, 6) for w in np.arange(0, 6.2, pi / 4)]; m.zyl(0, .24, .05, .035, .14, 12, .02); [(m.stoff('keramik'), m.quader(x, y, 0, .17, .17, .10, .02), m.stoff('volklack'), m.stab((x, y, .10), (x + .02, y, .18), .012, 7), m.stab((x + .02, y, .18), (x - .05, y - .05, .23), .009, 7), m.stoff('neon'), m.kugel(x - .05, y - .05, .23, .012, 7)) for x, y in ((-.38, -.12), (.38, -.12))]; [(m.stoff('metall', '#dfe4e6'), m.zyl(x, -.36, 0, .045, .13, 16), m.kuppel(x, -.36, .13, .045, .02, 14), m.stoff('neon'), m.zyl(x, -.36, .06, .0465, .006, 16)) for x in (-.1, .02, .14)]; m.stoff('titan'); m.schlauch([(.14, -.36, .12), (.3, -.3, .12), (.38, -.12, .1)], .01, 6)
m = neu('d_industriezone_4'); m.stoff('titan', '#9aa0ae'); m.zyl(0, .18, 0, .22, .03, 8); [m.schlauch([(math.cos(w) * .2, .18 + math.sin(w) * .2, .02), (math.cos(w) * .24, .18 + math.sin(w) * .24, .16), (math.cos(w) * .13, .18 + math.sin(w) * .13, .30)], .014, 6) for w in np.arange(.4, 6.6, pi / 2)]; m.stoff('plasma', '#d080ff'); m.kugel(0, .18, .20, .062, 16); m.stoff('titan', '#dfe3ea'); ring(m, .10, .008, .20, 30, 6, .4, 0, .18); ring(m, .12, .008, .20, 30, 6, -.8, 0, .18); [(m.stoff('nano'), m.quader(x, y, 0, .15, .13, .12, .01, .8), m.stoff('plasma', '#d080ff'), m.quader(x, y, .121, .06, .06, .003)) for x, y in ((-.38, -.1), (.38, -.1), (0, -.36))]; haus(m, 's9h4', -.42, .28, 0, .8); haus(m, 's9h4', .44, .3, 1, .7)
# ---------- Theaterplatz ----------
def amphitheater(m, x, y, R, st='sandstein', f=None, stufen=5, bogen=pi, h=.022, von=0):
    n = 18; m.stoff(st, f)
    for k in range(stufen):
        r0, r1 = R * (.42 + .58 * k / stufen), R * (.42 + .58 * (k + 1) / stufen); z = h * (k + 1); V, F = [], []
        for q in range(n + 1): w = von + bogen * q / n; c, s = math.cos(w), math.sin(w); V += [(x + c * r0, y + s * r0, 0), (x + c * r0, y + s * r0, z), (x + c * R, y + s * R, z), (x + c * R, y + s * R, 0)]
        for q in range(n): a = q * 4; F += [(a, a + 1, a + 5, a + 4)[::-1], (a + 1, a + 2, a + 6, a + 5)[::-1], (a + 2, a + 3, a + 7, a + 6)[::-1]]
        if bogen < 6.2: F += [(0, 3, 2, 1)[::-1], (n * 4, n * 4 + 1, n * 4 + 2, n * 4 + 3)[::-1]]
        m.netz(V, F, 20)
m = neu('d_theaterplatz_0'); amphitheater(m, 0, .06, .36); m.stoff('marmor'); m.zyl(0, .06, 0, .14, .008, 24); m.quader(0, -.10, 0, .40, .08, .03); m.saeulen([(-.17 + .068 * k, -.13) for k in range(6)], .009, .09, 8, .03); m.quader(0, -.13, .13, .40, .035, .016); m.fahne(-.24, -.1, 0, .22); m.fahne(.24, -.1, 0, .22); [baum(m, x, y, 'nadel1', .48) for x, y in ((-.5, -.2), (.5, -.2), (-.46, .34), (.46, .34))]; haus(m, 's1h0', -.3, -.38, 2.8, .8); [(m.stoff('marmor'), m.quader(x, -.34, 0, .03, .03, .03), m.zyl(x, -.34, .03, .009, .05, 7), m.kugel(x, -.34, .086, .009, 6)) for x in (-.04, .1, .24)]
m = neu('d_theaterplatz_1'); m.stoff('putz', '#efe3c8'); n = 12; m.zyl(-.12, .2, 0, .19, .19, n); m.stoff('dunkelholz', f=.8); [(m.stab((-.12 + math.cos(w) * .19, .2 + math.sin(w) * .19, 0), (-.12 + math.cos(w) * .19, .2 + math.sin(w) * .19, .19), .006, 4)) for w in np.arange(0, 6.2, 2 * pi / n)]; [m.zyl(-.12, .2, z, .194, .008, n) for z in (.06, .125, .185)]; m.stoff('stroh'); 
with m.bei(-.12, .2, .19): m.dreh([(.215, 0), (.16, .07), (.105, .04)], n, False); m.dreh([(.105, .04), (.105, -.02), (0, -.02)], n, False)
m.stoff('volk'); m.netz([(-.12, .2, .30), (-.04, .2, .285), (-.12, .2, .26)], [(0, 1, 2), (2, 1, 0)]); m.stoff('dunkelholz'); m.zyl(-.12, .2, .17, .004, .13, 4)
with m.bei(.32, .18, rz=pi): m.dazu(S.M['s3g0'], 0, 0, 0, 0, .95)
stand(m, -.35, -.2, .4); stand(m, .0, -.25, 0); m.stoff('hellholz'); m.quader(.28, -.26, 0, .18, .12, .035); m.stoff('volk'); m.quader(.28, -.21, .035, .18, .006, .10); haus(m, 's3h4', -.44, -.02, 1.4, .85); [baum(m, x, y, 'laub1', .4) for x, y in ((.05, -.42), (-.3, -.42), (.5, -.1))]
m = neu('d_theaterplatz_2'); m.stoff('sandstein', '#e2d4b4'); m.quader(-.24, .24, 0, .26, .30, .13); m.stoff('kupfer'); m.walmdach(-.24, .24, .13, .26, .30, .07, .01, .5); m.stoff('sandstein', '#e2d4b4'); m.quader(-.24, .06, 0, .20, .08, .10); m.saeulen([(-.32 + .032 * k, .02) for k in range(6)], .008, .085, 8, .01); m.quader(-.24, .03, .10, .22, .07, .014); m.stoff('bronze'); [m.kugel(-.32 + .16 * k, .02, .13, .012, 6) for k in range(2)]
with m.bei(.27, .16, s_=(.24, .19, 1)): m.stoff('beton', '#d6d8d6'); m.dreh([(1, 0), (1.08, .11), (.98, .115), (.62, .02)], 28, False, winkel=30); m.stoff('volk'); m.dreh([(.97, .114), (.62, .021)], 28, False); m.stoff('gras'); m.dreh([(.62, .018), (0, .018)], 28, False)
[(m.stoff('stahl'), m.zyl(x, y, 0, .005, .22, 5), m.stoff('licht', '#fff8e0'), m.quader(x, y, .22, .045, .008, .025)) for x, y in ((.02, .34), (.52, .34), (.52, -.03), (.02, -.03))]; m.stoff('glas'); m.netz([(-.28, -.34, 0), (-.12, -.34, 0), (-.12, -.18, 0), (-.28, -.18, 0), (-.2, -.26, .12)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], 5); haus(m, 's5h3', .15, -.32, 3.1, .9); [baum(m, x, y, 'laub0', .4) for x, y in ((-.42, -.2), (-.02, -.4), (.38, -.33), (-.45, .0))]
m = neu('d_theaterplatz_3'); m.stoff('keramik')
for k, (r, x) in enumerate(((.20, -.10), (.16, .04), (.12, .16), (.09, .26))):
    with m.bei(x, .2, 0, ry=.5): m.kugel(0, 0, 0, (r * .5, r * .95, r * 1.25), 16, 0, 90)
m.stoff('glas'); m.quader(.05, .2, 0, .42, .22, .05); m.stoff('neon', '#ff7ad0'); m.zyl(0, -.2, .02, .14, .003, 28); m.stoff('kunststoff'); m.zyl(0, -.2, 0, .16, .02, 28); m.stoff('neon', '#ff9ae0', rau=.3); [m.netz([(math.cos(w) * .05, -.2 + math.sin(w) * .05, .03), (math.cos(w + .5) * .05, -.2 + math.sin(w + .5) * .05, .03), (math.cos(w + .25) * .09, -.2 + math.sin(w + .25) * .09, .17)], [(0, 1, 2), (2, 1, 0)]) for w in np.arange(0, 6.2, pi / 3)]; haus(m, 's7h4', -.42, .22, 0, .9); haus(m, 's8h3', .44, -.18, 0, .9); [baum(m, x, y, 'birke0', .45) for x, y in ((-.4, -.25), (-.25, -.42), (.3, -.42))]
m = neu('d_theaterplatz_4'); m.stoff('keramik'); m.zyl(0, .08, 0, .16, .016, 28); m.stoff('licht', '#ffc0f0'); m.zyl(0, .08, .016, .12, .003, 28); m.stoff('keramik')
with m.bei(0, .08, .16): m.dreh([(.24, 0), (.33, .05), (.35, .09), (.32, .09), (.23, .015)], 32, False, winkel=30); m.dreh([(.23, .015), (.24, 0)], 32, False); m.stoff('volk'); m.dreh([(.315, .088), (.232, .017)], 32, False); m.stoff('licht', '#ffc0f0'); ring(m, .345, .006, .095, 36, 6)
m.stoff('kristall', '#ffd8f4', zeichen=6); [m.stab((math.cos(w) * .30, .08 + math.sin(w) * .30, 0), (math.cos(w) * .30, .08 + math.sin(w) * .30, .20), .012, 6, .006) for w in np.arange(.3, 6.5, pi / 2.5)]; m.stoff('licht', '#ffc0f0'); m.kugel(0, .08, .24, .03, 12); haus(m, 's10h2', -.45, -.3, 0, .8); haus(m, 's10h4', .45, -.3, 0, .75)
# ---------- Hafen (liegt im Wasser; Land bei +y) ----------
def steg(m, x, y, l, b=.09, rz=0, st='holz', h=.035):
    with m.bei(x, y, 0, rz=rz): m.stoff(st); m.quader(0, -l / 2, h, b, l, .014); m.stoff('dunkelholz'); [m.zyl(se * b * .42, -l * (k + .3) / 4, -.12, .010, .12 + h + .03, 6) for se in (-1, 1) for k in range(4)]
def kahn(m, x, y, rz=0, s=1, segel=True):
    with m.bei(x, y, -.005, rz=rz, s_=s):
        m.stoff('holz'); P = [(0, .15), (.035, .08), (.042, -.02), (.032, -.10), (-.032, -.10), (-.042, -.02), (-.035, .08)]; m.zug(P, .035, -.01, 1.12); m.stoff('dunkelholz'); m.zug([(a * .82, b * .85) for a, b in P], .004, .022)
        if segel: m.zyl(0, .01, .02, .005, .19, 5); m.stoff('volk'); m.netz([(-.055, .015, .19), (.055, .015, .19), (.05, .035, .12), (.045, .02, .055), (-.045, .02, .055), (-.05, .035, .12)], [(0, 1, 2, 5), (5, 2, 3, 4), (5, 2, 1, 0), (4, 3, 2, 5)], 60)
m = neu('d_hafen_0'); steg(m, -.12, .62, .85, .11); steg(m, .28, .62, .6, .09); steg(m, -.12, .02, .42, .08, pi / 2); [haus(m, a, x, y, r, .9) for a, x, y, r in (('s0h4', -.36, .52, 3.1), ('s0h2', .04, .60, 1.6), ('s0h4', .46, .5, 3.1))]; m.stoff('hellholz'); m.quader(-.40, .52, .02, .2, .22, .016); m.quader(.05, .6, .02, .28, .2, .016); m.quader(.46, .52, .02, .2, .2, .016); kahn(m, .10, -.02, .3); kahn(m, -.32, -.12, -.4); kahn(m, .42, .1, 1.2, .8, False); kisten(m, -.12, .3, 4)
M['d_hafen_0'].quader(0, 0, -.3, .001, .001, .001)
m = neu('d_hafen_1'); m.stoff('stein', '#a89f90'); m.quader(0, .58, -.15, 1.0, .34, .20); m.quader(-.40, .10, -.15, .12, .75, .20); m.stoff('stein', '#cfc4ae')
with m.bei(-.40, -.24, .05): m.zyl(0, 0, 0, .06, .24, 12, .042); m.zyl(0, 0, .24, .055, .012, 12); m.stoff('licht', '#ffe6a0'); m.zyl(0, 0, .252, .030, .03, 10); m.stoff('ziegel'); m.zyl(0, 0, .282, .045, .045, 10, .002)
with m.bei(0, 0, .05): haus(m, 's2h1', -.12, .60, 1.57, 1.1); haus(m, 's3h2', .26, .60, pi, .95); kran_holz(m, .02, .44, pi, 1.05); faesser(m, .2, .46, 3); kisten(m, -.28, .46, 5)
kahn(m, .05, .12, 1.4, 1.35); kahn(m, .36, .08, .2, 1.1); steg(m, .30, .43, .26, .07)
m = neu('d_hafen_2'); m.stoff('beton', '#a4a5a2'); m.quader(0, .5, -.15, 1.1, .52, .20)
def hafenkran(m, x, y, f):
    with m.bei(x, y, .05): m.stoff('stahl', f); [m.quader(sx * .06, sy * .07, 0, .012, .012, .24) for sx in (-1, 1) for sy in (-1, 1)]; m.quader(0, .07, .22, .14, .012, .014); m.quader(0, -.07, .22, .14, .012, .014); m.quader(0, -.09, .235, .05, .46, .016); m.stab((0, .02, .25), (0, .02, .34), .006, 4); m.stab((0, .02, .34), (0, -.30, .25), .003, 4); m.stab((0, .02, .34), (0, .13, .25), .003, 4); m.stoff('dunkelmetall'); m.stab((0, -.2, .235), (0, -.2, .12), .002, 3); m.stoff('blech', '#2f6ea5'); m.quader(0, -.2, .085, .04, .09, .035)
hafenkran(m, -.26, .33, '#d8542c'); hafenkran(m, .06, .33, '#d8542c')
with m.bei(0, 0, .05): container(m, -.30, .62, 12, 0); container(m, 0, .62, 9, 0); container(m, .28, .60, 12, 0)
m.stoff('beton', '#c8c8c0'); m.quader(.44, .38, .05, .12, .12, .09); m.stoff('dunkelmetall'); P = [(0, .42), (.07, .28), (.075, -.36), (-.075, -.36), (-.07, .28)]
with m.bei(-.08, -.02, 0, rz=pi / 2): m.stoff('eisen', '#7a2f28'); m.zug(P, .05, -.03, 1.0); m.stoff('eisen', '#3d4650'); m.zug(P, .035, .02, 1.04); m.stoff('beton', '#e4e6e4'); m.quader(0, -.28, .055, .10, .09, .10); m.stoff('volklack'); m.zyl(0, -.31, .155, .018, .04, 10); [ (m.stoff('blech', c), m.quader(x, y, .055, .038, .09, .036)) for x, y, c in ((-.03, -.14, '#b5432f'), (.03, -.14, '#d09a2c'), (-.03, 0, '#4a8a52'), (.03, 0, '#2f6ea5'), (0, .14, '#c86a2c'))]
m = neu('d_hafen_3'); m.stoff('keramik'); m.quader(0, .55, -.15, 1.0, .40, .20, .02); [(m.stoff('keramik'), m.schlauch([(x, .4, .05), (x, .36, .26), (x, .18, .30), (x, -.08, .27)], .016, 8), m.stoff('neon'), m.stab((x, .3, .285), (x, -.06, .262), .004, 5), m.stoff('volklack'), m.quader(x, -.02, .18, .05, .07, .04, .006)) for x in (-.28, .02)]
with m.bei(0, 0, .05): haus(m, 's7h3', .30, .56, 0, 1.2); haus(m, 's8h1', -.1, .62, 0, .8); [(m.stoff(('volklack', 'kunststoff')[k % 2]), m.quader(-.42 + .07 * (k % 3), .55 + .1 * (k // 3), 0, .055, .08, .045, .006)) for k in range(6)]
with m.bei(-.12, -.18, 0, rz=pi / 2): m.stoff('keramik'); m.zug([(0, .30), (.06, .16), (.07, -.2), (-.07, -.2), (-.06, .16)], .05, -.02, .9); m.stoff('fenster'); m.quader(0, -.02, .03, .09, .16, .025, .01); m.stoff('neon'); m.quader(0, .1, .031, .05, .05, .003)
m = neu('d_hafen_4'); m.stoff('titan', '#b8bdc9'); [m.zug([(x + math.cos(w) * r, y + math.sin(w) * r) for w in np.arange(0, 6.2, pi / 3)], .03, .05) for x, y, r in ((0, .5, .28), (-.38, .2, .15), (.38, .18, .15))]; m.stoff('neon', '#a88cff'); [m.zug([(x + math.cos(w) * r, y + math.sin(w) * r) for w in np.arange(0, 6.2, pi / 3)], .004, .046) for x, y, r in ((0, .5, .26), (-.38, .2, .135), (.38, .18, .135))]
with m.bei(0, .5, .08): kristallturm(m, .06, .34, '#d8d0ff', '#c8b0ff'); 
with m.bei(-.38, .2, .08): m.stoff('keramik'); m.quader(0, 0, 0, .12, .10, .06, .01); 
with m.bei(.36, -.12, .06, rz=.5): m.stoff('volklack'); m.zug([(0, .2), (.05, 0), (.08, -.16), (-.08, -.16), (-.05, 0)], .03, 0, .8); m.stoff('fenster'); m.quader(0, .02, .025, .04, .08, .015, .004); m.stoff('plasma'); m.quader(0, -.162, .006, .1, .006, .014)
# ---------- Militärlager ----------
def puppe(m, x, y): m.stoff('dunkelholz'); m.zyl(x, y, 0, .005, .09, 5); m.stoff('heu'); m.zyl(x, y, .035, .016, .04, 7); m.quader(x, y, .06, .07, .010, .010); m.kugel(x, y, .092, .012, 7)
def waffen(m, x, y): m.stoff('dunkelholz'); m.quader(x, y, .045, .10, .008, .008); [m.zyl(x + se * .05, y, 0, .005, .055, 4) for se in (-1, 1)]; [(m.stoff('hellholz'), m.stab((x - .035 + .02 * k, y - .02, 0), (x - .035 + .02 * k, y + .006, .12), .003, 4), m.stoff('eisen'), m.zyl(x - .035 + .02 * k, y + .006, .12, .005, .02, 4, .0005)) for k in range(4)]
m = neu('d_militaerlager_0')
for k in range(40):
    w = k / 40 * 2 * pi
    if abs(w - 1.5 * pi) < .28: continue
    m.stoff('holz', f=m.z(.8, 1.1)); m.zyl(math.cos(w) * .56, math.sin(w) * .56, 0, .017, .10, 5); m.zyl(math.cos(w) * .56, math.sin(w) * .56, .10, .017, .03, 5, .001)
m.haus(0, .33, .16, .36, .09, .10, 'holz', 'stroh', dreh=pi / 2); [zelt(m, x, y, rz=r) for x, y, r in ((-.33, .12, 1.2), (.33, .12, -1.2), (-.34, -.12, 1.8), (.34, -.12, -1.8))]; [puppe(m, x, -.18) for x in (-.1, 0, .1)]; waffen(m, 0, .16); [m.fahne(x, -.52, 0, .24) for x in (-.18, .18)]; m.stoff('dunkelholz'); [m.zyl(-.48 + sx * .035, .38 + sy * .035, 0, .007, .2, 5) for sx in (-1, 1) for sy in (-1, 1)]; m.stoff('hellholz'); m.quader(-.48, .38, .19, .10, .10, .012); m.stoff('stroh'); m.zeltdach(-.48, .38, .26, .055, .05, 4, .02); m.stoff('dunkelholz'); [m.zyl(-.48 + sx * .04, .38 + sy * .04, .2, .004, .06, 4) for sx in (-1, 1) for sy in (-1, 1)]
m = neu('d_militaerlager_1'); f = '#a59a88'
for sx, sy in ((-1, 1), (1, 1), (-1, -1), (1, -1)): turm(m, sx * .42, .02 + sy * .32, .06, .19, 'zinnen', 'stein', f)
m.stoff('stein', f); [m.quader(x, y, 0, b, t, .12) for x, y, b, t in ((0, .34, .78, .05), (-.42, .02, .05, .6), (.42, .02, .05, .6), (-.26, -.30, .26, .05), (.26, -.30, .26, .05))]; m.zinnen(0, .34, .12, .74, .05, .02, .024); [m.quader(x, -.3, 0, .06, .10, .19) for x in (-.1, .1)]; m.quader(0, -.3, .13, .2, .08, .06); m.zinnen(0, -.3, .19, .26, .1, .02, .02); m.haus(-.2, .2, .13, .24, .12, .08, 'stein', 'schiefer', dreh=pi / 2, wf='#b8ad9a', fenster=3); m.haus(.24, .1, .13, .24, .09, .08, 'putz', 'ziegel', fenster=3); [puppe(m, x, -.02) for x in (-.16, -.04)]; waffen(m, -.08, -.14); m.stoff('dunkelmetall'); [(m.stab((x, -.12, .03), (x, -.2, .045), .011, 8), m.stoff('dunkelholz'), m.quader(x, -.10, .008, .03, .06, .016), m.stoff('dunkelmetall')) for x in (.08, .16)]; m.fahne(0, .34, .12, .26)
m = neu('d_militaerlager_2'); m.stoff('beton', '#8d8f88'); m.quader(0, -.08, 0, .5, .3, .005); 
for k in range(3):
    with m.bei(-.32 + .32 * k, .34): m.stoff('putz', '#8a8d6c'); m.quader(0, 0, 0, .24, .13, .08); m.stoff('blech', '#5f6650'); m.satteldach(0, 0, .08, .13, .24, .05, .01, dreh=pi / 2); fensterreihe(m, .24, .13, .03, 5, .018, .025, 'vh')
m.stoff('blech', '#6d7460'); 
with m.bei(.40, -.02): m.schlauch([(0, -.16, 0), (0, .16, 0)], .11, 16, True); m.stoff('dunkelmetall'); m.quader(0, -.162, 0, .13, .004, .08)
m.stoff('stahl'); [m.stab((-.44 + sx * .03, -.05 + sy * .03, 0), (-.44, -.05, .22), .004, 4) for sx in (-1, 1) for sy in (-1, 1)]
with m.bei(-.44, -.05, .24, rx=.9): m.stoff('metall'); m.dreh([(0, 0), (.05, .010), (.075, .03)], 18, False); m.dreh([(.075, .03), (.05, .013), (0, .003)], 18, False)
[(m.stoff('eisen', '#5d6648'), m.quader(x, -.34, .008, .05, .11, .025), m.quader(x, -.33, .033, .036, .05, .018), m.stab((x, -.34, .042), (x, -.44, .046), .005, 6)) for x in (-.16, -.04, .08)]; m.stoff('laub', '#8a8d5a'); [m.gestein(.26 + .03 * k, -.36, .008, (.018, .014, .012), k, 1) for k in range(5)]; m.fahne(0, .14, 0, .30)
m = neu('d_militaerlager_3'); m.stoff('titan', '#8a919c'); m.quader(0, .28, 0, .50, .24, .13, .03, .86); m.stoff('dunkelmetall'); [m.quader(x, .155, 0, .10, .012, .09) for x in (-.15, 0, .15)]; m.stoff('neon', '#ff5a4a'); [m.quader(x, .148, .095, .10, .004, .005) for x in (-.15, 0, .15)]; m.stoff('glas', '#8fd8ff', zeichen=4); [(m.stoff('titan'), m.zyl(x, y, 0, .035, .06, 8, .025), m.stoff('neon', '#7fe0ff'), m.kugel(x, y, .08, .02, 9)) for x, y, _ in kreis(6, .52, .5)]; m.stoff('titan'); m.zyl(-.3, -.12, 0, .085, .04, 10, .07); m.stoff('dunkelmetall'); m.kugel(-.3, -.12, .06, .045, 12); [m.stab((-.3 + se * .02, -.12, .07), (-.3 + se * .02, -.27, .11), .008, 7) for se in (-1, 1)]; m.stoff('beton', '#7c828a'); m.zyl(.26, -.14, 0, .13, .010, 24); m.stoff('neon', '#ffcf5a'); m.zyl(.26, -.14, .010, .10, .002, 24); m.stoff('beton', '#7c828a'); m.zyl(.26, -.14, .011, .09, .002, 24); m.stoff('volklack'); m.zug([(.26, -.05), (.33, -.2), (.26, -.17), (.19, -.2)], .02, .03, .7); m.fahne(0, .02, 0, .26)
m = neu('d_militaerlager_4'); m.stoff('nano', '#3a4254'); [m.zug([(math.cos(w) * .22, .18 + math.sin(w) * .22) for w in np.arange(0, 6.2, pi / 4)], .12, 0, .75)]; m.stoff('plasma', '#ff6a5a'); m.zug([(math.cos(w) * .215, .18 + math.sin(w) * .215) for w in np.arange(0, 6.2, pi / 4)], .006, .05, 1); m.stoff('titan', '#c8ccd6'); m.zyl(0, .18, .12, .06, .10, 8, .04); m.stoff('plasma', '#ff6a5a'); m.kugel(0, .18, .27, .035, 12); m.stoff('titan'); ring(m, .06, .006, .27, 24, 6, .4, 0, .18); [(m.stoff('nano'), m.zug([(x - .05, y - .05), (x + .05, y - .05), (x, y + .07)], .16, 0, .4), m.stoff('plasma', '#ff6a5a'), m.kugel(x, y, .175, .014, 8)) for x, y in ((-.42, .1), (.42, .1), (-.26, -.3), (.26, -.3))]; m.stoff('titan'); m.zyl(0, -.18, 0, .12, .012, 6); m.stoff('volkglut'); m.zyl(0, -.18, .012, .09, .003, 6)
# ---------- Stadtviertel ----------
m = neu('d_stadtviertel_0'); m.stoff('sandstein'); m.quader(-.22, .24, 0, .30, .24, .10); m.stoff('ziegel'); m.walmdach(-.30, .24, .10, .13, .23, .04, .01); m.stoff('putz', '#e6dabd'); m.kuppel(-.14, .24, .10, .075, .06, 14); m.stoff('marmor'); m.quader(-.22, .02, 0, .30, .16, .015); m.stoff('wasser'); m.quader(-.22, .02, .012, .26, .12, .006); m.saeulen([(-.35, .11), (-.26, .11), (-.18, .11), (-.09, .11)], .008, .07, 8, .015); [haus(m, a, x, y, r, .95) for a, x, y, r in (('s1h1', .24, .28, .0), ('s1h2', .42, .04, -1.5), ('s1h4', .16, -.02, 2.8), ('s1h0', -.42, -.26, 1.2), ('s1h3', .30, -.32, 3.4))]; [baum(m, x, y, 'nadel1', .4) for x, y in ((-.44, .06), (-.02, .14))]; [baum(m, x, y, 'laub2', .4) for x, y in ((-.1, -.3), (.05, -.4), (-.24, -.4))]
m = neu('d_stadtviertel_1'); 
with m.bei(0, .32): palazzo(m, .34, .15, .18, '#f0dcb0', 2, 8, 'schiefer', .08); 
m.stoff('gras', '#5f8a3c'); [m.quader(sx * .13, sy * .11 - .02, 0, .20, .16, .008) for sx in (-1, 1) for sy in (-1, 1)]; m.stoff('laub', '#3f6b2a'); [m.quader(sx * .13, sy * .11 - .02 + e * .075, .008, .20, .012, .018) for sx in (-1, 1) for sy in (-1, 1) for e in (-1, 1)]; [m.zyl(sx * .20, sy * .15 - .02, .008, .02, .055, 7, .002) for sx in (-1, 1) for sy in (-1, 1)]; m.dazu(S.M['s3platz'], 0, -.02, 0, 0, .8); [haus(m, a, x, y, r, .85) for a, x, y, r in (('s3h1', -.46, .18, -1.5), ('s3h3', .46, .18, 1.5), ('s2h0', -.46, -.15, -1.5), ('s3h0', .46, -.15, 1.5), ('s2h2', -.22, -.42, 3.1), ('s3h4', .2, -.42, 3.1))]
m = neu('d_stadtviertel_2'); [haus(m, a, x, y, r, .9) for a, x, y, r in (('s4h1', -.30, .38, 0), ('s4h2', .02, .40, 0), ('s4h1', .32, .36, 0), ('s5h1', .48, .02, -1.5), ('s5h0', -.48, .06, 1.5), ('s5h4', -.40, -.30, 2.6), ('s5h4', .38, -.32, 3.6))]; m.stoff('gras', '#6a9444'); m.zyl(0, 0, 0, .24, .006, 28); m.stoff('wasser'); m.kugel(.08, .04, .006, (.09, .06, .002), 18, 0, 90); m.stoff('beton', '#cfc6ae'); m.schlauch([(-.22, -.08, .006), (-.05, -.03, .006), (0, .12, .006), (.1, .21, .006)], .012, 6, flach=.2); [baum(m, x, y, 'laub0', .42) for x, y in ((-.14, .08), (-.08, .17), (-.12, -.14), (.05, -.12), (.17, -.08), (-.02, -.2))]; m.stoff('stahl', '#d8d8d0')
with m.bei(-.02, -.40, .11): m.stoff('stahl', '#e4e4e0'); ring(m, .095, .004, 0, 24, 5, pi / 2); [m.stab((0, 0, 0), (math.cos(w) * .095, 0, math.sin(w) * .095), .002, 3) for w in np.arange(0, 6.2, pi / 4)]; [(m.stoff('volklack'), m.kugel(math.cos(w) * .095, 0, math.sin(w) * .095 - .008, .010, 6)) for w in np.arange(0, 6.2, pi / 4)]; m.stoff('stahl'); [m.stab((0, sy * .015, 0), (sx * .05, sy * .03, -.11), .004, 4) for sx in (-1, 1) for sy in (-1, 1)]
m = neu('d_stadtviertel_3')
for x, y, h, r in ((-.28, .26, .36, .10), (.26, .28, .44, .10), (.44, -.08, .28, .085)):
    for k in range(5): z = h * k / 5; m.stoff('keramik'); m.zyl(x, y, z + h / 5 - .010, r * (1.05 - .06 * k), .010, 18); m.stoff('glasfassade', '#a8d0dc'); m.zyl(x, y, z, r * (.86 - .06 * k), h / 5 - .01, 18); m.stoff('laub', '#5f9a48'); [m.gestein(x + math.cos(w + k) * r * .92, y + math.sin(w + k) * r * .92, z + h / 5 + .008, .020, int(k * 9 + w * 3), 1) for w in (0, 1.6, 3.1, 4.7)]
haus(m, 's8h3', -.42, -.12, 0, 1); m.stoff('gras', '#6fa04a'); m.kugel(0, -.16, 0, (.22, .16, .03), 24, 0, 90); m.stoff('wasser'); m.zyl(.05, -.15, .027, .06, .004, 18); [baum(m, x, y, a, .45) for x, y, a in ((-.1, -.1, 'laub1'), (-.06, -.24, 'birke0'), (.14, -.22, 'laub0'), (-.26, -.38, 'birke1'), (.28, -.4, 'laub2'))]
m = neu('d_stadtviertel_4'); [(m.stoff('titan', '#dfe3ea'), m.kugel(x, y, z, (r, r, r * .45), 20, -90, 0), m.stoff('gras', '#7fb45a'), m.zyl(x, y, z, r * .97, .006, 20), m.stoff('licht', '#c0ffe0'), m.zyl(x, y, z - r * .44, r * .2, .004, 12)) for x, y, z, r in ((0, .2, .20, .20), (-.36, -.1, .12, .14), (.34, -.12, .15, .15))]
for x, y, z, s in ((0, .2, .205, .75), (-.36, -.1, .125, .55), (.34, -.12, .155, .55)):
    with m.bei(0, 0, z): m.dazu(S.M['s10h3'], x, y, 0, 0, s); [m.dazu(N.M['birke0'], x + math.cos(w) * .19 * s, y + math.sin(w) * .19 * s, 0, w, .32) for w in (.5, 2.5, 4.4)]
m.stoff('kristall', '#d0fff0', zeichen=6); [m.stab((x, y, 0), (x, y, z - .06), .010, 6, .02) for x, y, z in ((0, .2, .18), (-.36, -.1, .12), (.34, -.12, .14))]; haus(m, 's10h1', .05, -.38, 0, .7)
# ---------- Weltraum: Kolonien und ihre Distrikte ----------
def kuppelstadt(m, x, y, r, saat=1, gruen=True):
    with m.bei(x, y): m.stoff('titan', '#c4c8d0'); m.zyl(0, 0, 0, r * 1.08, r * .16, 24, r * 1.02); m.stoff('gras' if gruen else 'beton', '#7aa850' if gruen else '#9a9da2'); m.zyl(0, 0, r * .16, r * .96, .004, 24); m.stoff('glas', '#bfe4f4'); [m.schlauch([(math.cos(w) * r * math.cos(u), math.sin(w) * r * math.cos(u), r * .16 + r * .72 * math.sin(u)) for u in np.linspace(0, pi, 13)], r * .022, 5) for w in np.arange(0, pi, pi / 4)]; m.stoff('titan', '#dfe3e8'); [m.zyl(0, 0, r * .16 + r * .72 * math.sin(u), r * math.cos(u) * 1.01, r * .025, 24, deckel=False) for u in (.4, .85)]
def modul(m, x, y, l=.12, r=.035, rz=0, f='#e4e6e8'):
    with m.bei(x, y, r * .95, rz=rz): m.stoff('weiss', f); m.schlauch([(-l / 2, 0, 0), (-l / 2 + .01, 0, 0), (l / 2 - .01, 0, 0), (l / 2, 0, 0)], [r * .7, r, r, r * .7], 12, winkel=40); m.stoff('volklack'); m.schlauch([(-.012, 0, 0), (.012, 0, 0)], r * 1.03, 12, False); m.stoff('fenster'); [m.kugel(q, -r * .86, r * .3, .010, 6) for q in (-l * .3, l * .3)]
def solarfl(m, x, y, rz=0, b=.16):
    with m.bei(x, y, 0, rz=rz): m.stoff('metall'); m.zyl(0, 0, 0, .005, .06, 5); m.stoff('solar'); m.netz([(-b / 2, -.03, .045), (b / 2, -.03, .045), (b / 2, .04, .085), (-b / 2, .04, .085)], [(0, 1, 2, 3), (3, 2, 1, 0)])
m = neu('kolonie0'); kuppelstadt(m, 0, .12, .24); haus(m, 's9h1', .05, .15, 0, .45); haus(m, 's9h3', -.08, .1, 0, .5); [modul(m, *a) for a in ((-.36, .05, .16, .04, .3), (.36, .08, .16, .04, -.3), (0, -.24, .16, .04, 0))]; [solarfl(m, x, y) for x, y in ((-.4, -.3), (.4, -.28))]
m = neu('kolonie1'); kuppelstadt(m, 0, .20, .28); [haus(m, a, x, y, 0, .5) for a, x, y in (('s9h0', .02, .24), ('s9h1', -.12, .16), ('s9h4', .12, .14))]; kuppelstadt(m, -.42, -.12, .15); kuppelstadt(m, .42, -.10, .17, 2, False); [modul(m, *a) for a in ((-.22, .02, .16, .035, -.6), (.24, .03, .16, .035, .6), (0, -.32, .2, .045, 0), (-.18, -.4, .14, .035, .2))]; [solarfl(m, x, y) for x, y in ((.25, -.42), (-.5, .35), (.52, .32))]
m = neu('kolonie2'); kuppelstadt(m, 0, .16, .34); [haus(m, a, x, y, 0, .62) for a, x, y in (('s9h0', 0, .22), ('s9h1', -.15, .14), ('s9h4', .15, .12), ('s9h2', 0, .03), ('s9h0', .1, .3))]; kuppelstadt(m, -.50, -.08, .19); kuppelstadt(m, .50, -.08, .19, 2); kuppelstadt(m, 0, -.44, .17, 3, False); [modul(m, *a) for a in ((-.28, -.02, .16, .035, .5), (.28, -.02, .16, .035, -.5), (0, -.22, .12, .035, 1.57), (-.32, -.38, .16, .04, .4), (.32, -.38, .16, .04, -.4))]; [solarfl(m, x, y, 0, .2) for x, y in ((-.42, .42), (.42, .42))]; m.stoff('metall'); m.zyl(0, .5, .4, .004, .14, 5)
m = neu('d_kuppelviertel_4'); kuppelstadt(m, -.2, .15, .22); kuppelstadt(m, .24, .1, .18); kuppelstadt(m, 0, -.24, .16); [haus(m, 's8h3', x, y, 0, .7) for x, y in ((-.2, .15), (.24, .1))]; [baum(m, x, y, 'birke0', .3) for x, y in ((0, -.22), (-.08, -.28), (.07, -.27), (-.3, .2), (.32, .14))]; [modul(m, *a) for a in ((.02, .1, .1, .03, 0), (-.12, -.08, .1, .03, 1), (.14, -.08, .1, .03, -1))]
m = neu('d_forschungskuppel_4'); kuppelstadt(m, 0, .16, .24, 1, False); m.stoff('neon'); ring(m, .10, .008, .16, 24, 6, .4, 0, .16); m.kugel(0, .16, .16, .035, 10); [modul(m, *a) for a in ((-.34, .02, .2, .045, .4), (.34, .02, .2, .045, -.4))]; m.stoff('metall'); m.zyl(0, -.28, 0, .02, .10, 8)
with m.bei(0, -.28, .11, rx=.7): m.stoff('weiss'); m.dreh([(0, 0), (.08, .018), (.12, .05)], 22, False); m.dreh([(.12, .05), (.08, .022), (0, .004)], 22, False); m.stoff('metall'); m.zyl(0, 0, .0, .003, .08, 4)
m = neu('d_bergbaudistrikt_4'); m.stoff('titan', '#a8895a'); [m.stab((-.15 + sx * .07, .15 + sy * .07, 0), (-.15 + sx * .025, .15 + sy * .025, .34), .008, 5) for sx in (-1, 1) for sy in (-1, 1)]; [m.zug([(-.15 + a * q, .15 + b * q) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], .008, z) for z, q in ((.10, .06), (.2, .045), (.33, .03))]; m.stoff('dunkelmetall'); m.zyl(-.15, .15, 0, .014, .34, 8); m.stoff('titan', '#c4a468'); m.quader(.22, .2, 0, .24, .16, .11, .02); m.stab((-.1, .1, .05), (.14, .18, .13), .018, 6); [ (m.stoff('metall'), m.kugel(x, -.18, .07, .065, 14), m.stoff('titan'), m.zyl(x, -.18, 0, .05, .02, 10)) for x in (-.3, -.14)]; m.stoff('fels', '#8a8078'); m.gestein(.2, -.2, .0, (.12, .10, .08), 3, 2, .25, 1); m.gestein(.32, -.28, .0, (.08, .07, .05), 5, 2, .25, 1); modul(m, 0, -.42, .16, .04)
# ---------- Baustellen, Lager, Ruinen ----------
def geruest(m, b, t, h, st='hellholz', r=.005):
    m.stoff(st); nx, ny, nz = max(2, int(b / .1) + 1), max(2, int(t / .1) + 1), max(1, int(h / .08))
    for x in np.linspace(-b / 2, b / 2, nx):
        for y in (-t / 2, t / 2): m.zyl(x, y, 0, r, h + .02, 4)
    for y in np.linspace(-t / 2, t / 2, ny)[1:-1]:
        for x in (-b / 2, b / 2): m.zyl(x, y, 0, r, h + .02, 4)
    for k in range(1, nz + 1): z = h * k / nz; [m.quader(0, se * t / 2, z, b, .03, .006) for se in (-1, 1)]; [m.quader(se * b / 2, 0, z, .03, t, .006) for se in (-1, 1)]
m = neu('baustelle_0'); geruest(m, .46, .36, .22); m.stoff('stein', '#b8ab92'); m.quader(0, 0, 0, .38, .28, .05); m.quader(-.10, 0, .05, .16, .26, .06); kran_holz(m, .40, .02, 1.2, 1.2); [m.quader(-.42 + .05 * k, -.26 + .02 * (k % 2), 0, .045, .045, .04, .003) for k in range(4)]; m.stoff('rinde'); [m.stab((.2, -.32 + .026 * k, .012), (.42, -.32 + .026 * k, .012), .011, 6) for k in range(4)]; m.stoff('erde'); m.gestein(-.38, .22, 0, (.10, .08, .05), 2, 2, .2, 1)
m = neu('baustelle_1'); geruest(m, .48, .38, .28); m.stoff('backstein'); m.quader(0, 0, 0, .40, .30, .08); m.quader(.08, .02, .08, .22, .24, .07); kran_holz(m, -.42, 0, -1.2, 1.35); kisten(m, .4, -.25, 6); m.stoff('erde'); m.gestein(-.35, -.28, 0, (.11, .08, .05), 3, 2, .2, 1); m.stoff('stein'); [m.quader(.36 + .04 * k, .26, 0, .038, .038, .03, .003) for k in range(3)]
m = neu('baustelle_2'); geruest(m, .46, .36, .26, 'stahl', .003); m.stoff('beton', '#b4b4ae'); m.quader(0, 0, 0, .40, .30, .012); [m.quader(sx * .18, sy * .13, 0, .025, .025, .24) for sx in (-1, 0, 1) for sy in (-1, 1)]; m.quader(0, 0, .10, .40, .30, .012); m.quader(-.05, 0, .20, .30, .30, .012); kran_stahl(m, .40, .08, .9, .44, .30); m.stoff('stahl', '#e0a52c'); m.quader(-.38, -.26, .012, .09, .06, .035); m.stab((-.38, -.26, .04), (-.30, -.3, .10), .006, 5); m.stoff('erde'); m.gestein(-.22, -.32, 0, (.10, .07, .05), 4, 2, .2, 1)
m = neu('baustelle_3'); m.stoff('keramik'); m.zyl(0, 0, 0, .24, .02, 24); m.stoff('titan'); [m.schlauch([(math.cos(w) * .22, math.sin(w) * .22, .01), (math.cos(w) * .22, math.sin(w) * .22, .14), (math.cos(w) * .15, math.sin(w) * .15, .24)], .008, 6) for w in np.arange(0, 6.2, pi / 4)]; m.stoff('neon', '#ffcf5a'); ring(m, .22, .004, .14); [(m.stoff('volklack'), m.stab((x, y, 0), (x * .8, y * .8, .2), .014, 7), m.stab((x * .8, y * .8, .2), (x * .3, y * .3, .26), .010, 7), m.stoff('neon', '#ffcf5a'), m.kugel(x * .3, y * .3, .255, .013, 7)) for x, y in ((.40, .1), (-.40, .1), (0, -.42))]; [(m.stoff('kunststoff'), m.quader(x, y, .32, .035, .035, .010, .003), m.stoff('dunkelmetall'), m.quader(x, y, .332, .07, .005, .003)) for x, y in ((.12, .2), (-.18, -.1))]
m = neu('baustelle_4'); m.stoff('titan', '#c8ccd6'); m.zyl(0, 0, 0, .24, .016, 6); m.stoff('neon', '#a88cff'); [ring(m, .24 - .03 * k, .004, .06 + .07 * k, 30) for k in range(4)]; m.stoff('nano'); [m.quader(math.cos(k * 2.4) * .012 * k**.9, math.sin(k * 2.4) * .012 * k**.9, .016 + .006 * (k % 7), .03, .03, .03, .003, dreh=k) for k in range(1, 26)]; [(m.stoff('titan'), m.stab((x, y, 0), (x, y, .30), .010, 6), m.stoff('plasma'), m.kugel(x, y, .315, .016, 8)) for x, y, _ in kreis(3, .40, .5)]
# Barbarenlager nach Landschaft
def feuer(m, x, y, s=1):
    with m.bei(x, y, 0, s_=s): m.dazu(S.M['s0platz'])
def totem(m, x, y, s=1):
    with m.bei(x, y, 0, s_=s): m.stoff('dunkelholz'); m.zyl(0, 0, 0, .012, .17, 6); m.stoff('knochen'); m.kugel(0, 0, .185, (.016, .018, .018), 8); [m.schlauch([(se * .010, 0, .19), (se * .035, 0, .20), (se * .042, 0, .225)], [.006, .005, .001], 5) for se in (-1, 1)]; m.stoff('stoff', '#8a2f22'); m.netz([(-.03, .012, .15), (.03, .012, .15), (.02, .014, .06), (-.02, .014, .07)], [(0, 1, 2, 3), (3, 2, 1, 0)])
LF = ['#7a5a3a', '#8a6a48', '#6a4a34', '#a08a68', '#c8b088', '#9aa4a8']
for i in range(6):
    m = neu(f'lager{i}', saat=30 + i); feuer(m, 0, -.05, 1.1); [zelt(m, x, y, .10, .13, r, 'fell' if i != 4 else 'leinen', LF[i]) for x, y, r in ((-.28, .12, 1.1), (.28, .12, -1.1), (0, .32, 0), (-.30, -.24, 2.2))]; totem(m, .16, -.2, 1.1); totem(m, -.13, .13, .8)
    for k in range(26):
        w = k / 26 * 2 * pi
        if abs(w - 1.5 * pi) < .3 or m.z() < .12: continue
        m.stoff('dunkelholz', f=m.z(.8, 1.2)); a = m.z(-.02, .02); m.stab((math.cos(w) * .52, math.sin(w) * .52, 0), (math.cos(w) * (.57 + a), math.sin(w) * (.57 + a), .13), .012, 5, .002)
    waffen(m, .33, -.18); kisten(m, .36, .3, 4); m.stoff('knochen'); [m.kugel(-.05 + .03 * k, -.32, .01, .012, 6) for k in range(3)]
def truemmer(m, st, f, saat):
    m.saat(saat); m.stoff(st, f)
    for k in range(5): m.quader(m.z(-.3, .3), m.z(-.3, .3), 0, m.z(.06, .16), .025, m.z(.05, .16), dreh=m.z(0, 3))
    for k in range(14): m.gestein(m.z(-.4, .4), m.z(-.4, .4), .01, m.z(.015, .045), saat + k, 1)
    m.stoff('kohle'); [m.stab((m.z(-.3, .3), m.z(-.3, .3), .01), (m.z(-.3, .3), m.z(-.3, .3), m.z(.02, .14)), .008, 5) for _ in range(5)]
m = neu('ruine0'); truemmer(m, 'stein', '#a0988a', 41)
m = neu('ruine1'); truemmer(m, 'beton', '#8f908c', 42)
m = neu('fallout'); m.stoff('neon', '#9fdc4a'); [m.kugel(m.z(-.5, .5), m.z(-.5, .5), .004, (m.z(.04, .10), m.z(.04, .10), .006), 10, 0, 90) for _ in range(9)]; m.stoff('fass' if False else 'stahl', '#d8b22c'); [m.zyl(m.z(-.3, .3), m.z(-.3, .3), 0, .025, .06, 10) for _ in range(3)]
if __name__ == '__main__':
    G = {}
    for k, v in M.items():
        g = 'bau' + (k[-1] if k.startswith('d_') or k.startswith('baustelle_') else '0' if k.startswith(('lager', 'ruine', 'mauer1', 'mauer2')) else '1' if k == 'mauer3' else '2' if k in ('mauer4', 'fallout') else '4'); G.setdefault(g, {})[k] = v
    for g, d in G.items(): ausgeben(d, f'../public/daten3d/{g}.bin')
