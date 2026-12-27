# Pflanzen, Steine, Kristalle, Korallen
from form import *
M = {}
def krone(m, x, y, z, r, farben, zahl=11, gr=.2, lage=0, mitte=(0, 0, .3), stauch=.85, kern=True):
    if kern:
        with m.mit('laub', farben[0], .85): m.gestein(x, y, z, (r * .74, r * .74, r * .62), int(m.z(0, 99)), 2, .12, 1)
    for k in range(zahl):
        u, w = m.z(-.55, 1), m.z(0, 6.28); q = math.sqrt(max(0, 1 - u * u)); d = (q * math.cos(w), q * math.sin(w), u); p = (x + d[0] * r * .82, y + d[1] * r * .82, z + d[2] * r * .74 * stauch)
        c = mischen(farben[0], farben[1], min(1, max(0, .35 + u * .5 + m.z(-.25, .25)))); m.laub(*p, gr * m.z(.8, 1.2), gr * m.z(.8, 1.2), lage, c, rz=w + pi / 2 + m.z(-.6, .6), rx=m.z(-.9, .3) + u * .9, mitte=mitte)
def laubbaum(saat, farben, h=.5, breit=1.0, birke=False):
    m = Form().saat(saat); m.stoff('rinde', '#d9d4c8' if birke else '#6b5138'); k = .11 * h / .5; b = h * .42
    m.schlauch([(0, 0, -.03), (m.z(-.01, .01), .0, b * .5), (m.z(-.02, .02), m.z(-.02, .02), b * 1.15)], [.026 if not birke else .016, .017 if not birke else .012, .010], 6)
    if not birke:
        for w in (m.z(0, 2), m.z(2, 4), m.z(4, 6)): m.stab((0, 0, b * .7), (math.cos(w) * .09 * breit, math.sin(w) * .09 * breit, b * 1.25), .009, 4, .004)
    mi = (0, 0, h * .55); n = 5 if not birke else 4; krone(m, 0, 0, h * .74, .135 * breit, farben, 13, .17, mitte=mi)
    for q in range(n): w = 6.28 * q / n + m.z(-.4, .4); d = .115 * breit * m.z(.8, 1.15) * (.6 if birke else 1); krone(m, math.cos(w) * d, math.sin(w) * d, h * m.z(.50, .66), .098 * breit, farben, 8, .145, mitte=mi)
    return m
GR = [('#3f6b28', '#8db44a'), ('#46732c', '#9bbb50'), ('#386226', '#7fa644'), ('#55782a', '#b1b84e')]
for k in range(4): M[f'laub{k}'] = laubbaum(10 + k, GR[k], m_h := .47 + .05 * (k % 3), 1 + .12 * (k % 2))
M['birke0'] = laubbaum(31, ('#5d8a34', '#b6c95e'), .5, .72, True); M['birke1'] = laubbaum(32, ('#6a9238', '#c2cc62'), .44, .68, True)
def nadelbaum(saat, h=.62, farben=('#234a2c', '#4f8048'), schnee=0):
    m = Form().saat(saat); m.stoff('rinde', '#5a4230'); m.zyl(0, 0, -.03, .017, h * .6, 5, .008); n = 7
    with m.mit('laub', farben[0], .55): m.zyl(0, 0, h * .14, .085, h * .74, 7, .004)
    for e in range(n):
        t = e / (n - 1); z = h * (.17 + .70 * t); r = .175 * (1 - t)**.85 + .035; k = 8 if e < 3 else 6 if e < 5 else 4
        for q in range(k):
            w = 6.28 * (q + .5 * (e % 2)) / k + m.z(-.2, .2); c = mischen(farben[0], farben[1], .2 + .5 * t + m.z(-.1, .3)); c = mischen(c, '#f2f6fa', schnee * m.z(.55, 1)) if schnee else c
            m.laub(math.cos(w) * r * .06, math.sin(w) * r * .06, z + r * .28, r * 1.12, r * 1.25, 1, c, rz=w - pi / 2, rx=-1.98 - .1 * t, unten=True, mitte=(0, 0, h * .15), wind=.5)
    c = mischen(farben[1], '#f2f6fa', schnee * .9)
    for w in (0, 1.57): m.laub(0, 0, h * .86, .07, .15, 1, c, rz=w, unten=True, mitte=(0, 0, .2), wind=.5)
    return m
for k in range(3): M[f'nadel{k}'] = nadelbaum(40 + k, .56 + .09 * k)
for k in range(2): M[f'schneenadel{k}'] = nadelbaum(50 + k, .54 + .08 * k, ('#2c4a3a', '#54775c'), .8)
def dschungelbaum(saat, h):
    m = Form().saat(saat); m.stoff('rinde', '#7a6a4e'); m.schlauch([(0, 0, -.03), (.01, 0, h * .4), (m.z(-.03, .03), m.z(-.03, .03), h * .8)], [.034, .019, .012], 6)
    for w in (0, 2.1, 4.2): m.netz([(0, 0, .12), (math.cos(w) * .075, math.sin(w) * .075, -.02), (math.cos(w) * .02, math.sin(w) * .02, -.02)], [(0, 1, 2), (2, 1, 0)])
    f = ('#1f5227', '#57993a'); mi = (0, 0, h * .5)
    for q in range(5): w = 6.28 * q / 5 + m.z(-.3, .3); d = .15 * m.z(.8, 1.1); krone(m, math.cos(w) * d, math.sin(w) * d, h * m.z(.74, .86), .11, f, 7, .19, mitte=mi, stauch=.6)
    krone(m, 0, 0, h * .92, .13, f, 9, .2, mitte=mi, stauch=.6); return m
M['urwald0'] = dschungelbaum(61, .62); M['urwald1'] = dschungelbaum(62, .74)
def palme(saat, h, neig):
    m = Form().saat(saat); m.stoff('rinde', '#8d7550'); P = [(neig * t * t, 0, h * t - .02 * (t == 0)) for t in (0, .3, .6, .85, 1)]; m.schlauch(P, [.022, .016, .014, .013, .016], 6)
    x, _, z = P[-1]
    for q in range(11):
        w = 6.28 * q / 11 + m.z(-.15, .15); l = .25 * m.z(.85, 1.1); a = m.z(-.15, .55); c = mischen('#3b7030', '#8fb048', m.z(0, 1)); pt = []
        for t in (0, .5, 1): pt.append((l * t * math.cos(a * .5), .09 * math.sin(a) * t * 1.6 - .16 * t * t))
        with m.bei(x, 0, z, rz=w):
            for t0, t1 in ((0, 1), (1, 2)):
                (r0, z0), (r1, z1) = pt[t0], pt[t1]; b = .052
                V = np.array([(r0, -b, z0), (r1, -b, z1), (r1, b, z1), (r0, b, z0)]); W = (np.c_[V, np.ones(4)] @ m.M.T)[:, :3]; m.karten.append((W, 2, rgb(c), (.0, 0, 1), .8, (m.M @ np.array([.1, 0, -.35, 1]))[:3])); m.karten[-1] = m.karten[-1] + ((t0 * .5, t1 * .5),)
    with m.mit('holz', '#7a4f2a'):
        for w in (0, 2, 4): m.kugel(x + math.cos(w) * .02, math.sin(w) * .02, z - .02, .013, 6)
    return m
M['palme0'] = palme(71, .5, .10); M['palme1'] = palme(72, .42, -.14); M['palme2'] = palme(73, .56, .05)
def akazie(saat):
    m = Form().saat(saat); m.stoff('rinde', '#6f5a42'); m.schlauch([(0, 0, -.02), (.01, .01, .13), (-.01, .0, .22)], [.018, .013, .010], 6); f = ('#66752f', '#a9ab52')
    for q in range(5):
        w = 6.28 * q / 5 + m.z(-.3, .3); d = .16 * m.z(.8, 1.2); x, y, z = math.cos(w) * d, math.sin(w) * d, .34 + m.z(-.02, .03); m.stab((0, 0, .2), (x, y, z), .008, 4, .004)
        for k in range(5): m.laub(x + m.z(-.06, .06), y + m.z(-.06, .06), z + m.z(0, .03), .17, .17, 0, mischen(*f, m.z(.2, 1)), rz=m.z(0, 6), rx=-1.4 + m.z(-.3, .3), mitte=(0, 0, .05))
    for k in range(6): m.laub(m.z(-.08, .08), m.z(-.08, .08), .39, .18, .18, 0, mischen(*f, m.z(.4, 1)), rz=m.z(0, 6), rx=-1.45, mitte=(0, 0, .05))
    return m
M['akazie0'] = akazie(81); M['akazie1'] = akazie(82)
def mangrove(saat):
    m = Form().saat(saat); m.stoff('rinde', '#6a5844')
    for q in range(6): w = 6.28 * q / 6; m.schlauch([(math.cos(w) * .10, math.sin(w) * .10, -.05), (math.cos(w) * .07, math.sin(w) * .07, .06), (0, 0, .12)], [.006, .007, .009], 4)
    m.stab((0, 0, .1), (.01, 0, .26), .013, 5, .008); f = ('#35602c', '#7fa040')
    for q in range(4): w = 6.28 * q / 4; krone(m, math.cos(w) * .08, math.sin(w) * .08, .29, .085, f, 7, .14, mitte=(0, 0, .15), stauch=.7)
    krone(m, 0, 0, .34, .09, f, 8, .14, mitte=(0, 0, .15), stauch=.7); return m
M['mangrove0'] = mangrove(91); M['mangrove1'] = mangrove(92)
def sumpfbaum(saat, moos):
    m = Form().saat(saat); m.stoff('rinde', '#57504a'); m.schlauch([(0, 0, -.04), (.01, 0, .12), (-.02, .01, .3), (.01, 0, .42)], [.036, .016, .011, .004], 6)
    for q in range(6): w = m.z(0, 6.28); z = m.z(.16, .36); l = m.z(.08, .15); p = (math.cos(w) * l, math.sin(w) * l, z + l * .5); m.stab((0, 0, z), p, .007, 4, .002); m.laub(p[0] * .8, p[1] * .8, p[2] - .05, .07, .12, 7 if False else 0, mischen('#5f6b3a', '#8a9150', m.z()), rz=w, mitte=(0, 0, .1)) if moos else 0
    return m
M['sumpfbaum0'] = sumpfbaum(101, 1); M['totholz0'] = sumpfbaum(102, 0)
def pilz(saat, h, hut, farbe, licht=False):
    m = Form().saat(saat); m.stoff('knochen', '#e3d9c2'); m.schlauch([(0, 0, -.02), (.01, 0, h * .5), (0, .01, h * .92)], [hut * .30, hut * .18, hut * .2], 8); m.stoff('knochen', '#cbb99a')
    with m.bei(0, 0, h * .8):
        m.dreh([(0, .06 * hut), (hut * .9, 0)], 14, False); m.stoff('kunststoff', farbe); m.dreh([(hut * .9, 0), (hut, hut * .12), (hut * .82, hut * .5), (hut * .45, hut * .74), (0, hut * .82)], 14, False)
        m.stoff('kunststoff', '#f1e9d6')
        for q in range(7): w = q * 2.4; r = hut * (.3 + .09 * q); zz = hut * (.80 - .62 * (r / hut)**2.2); m.kugel(math.cos(w) * r, math.sin(w) * r, zz, (hut * .09, hut * .09, hut * .05), 6)
        if licht:
            with m.mit('neon', '#6fe8c8'):
                for q in range(6): w = q * 1.05; m.kugel(math.cos(w) * hut * .62, math.sin(w) * hut * .62, -.004, .008, 5)
    return m
M['pilz0'] = pilz(111, .30, .15, '#b8402f'); M['pilz1'] = pilz(112, .40, .13, '#7a4aa0', True); M['pilz2'] = pilz(113, .19, .09, '#c98a3a')
def kaktus(saat):
    m = Form().saat(saat); m.stoff('laub', '#5f8a4a'); m.schlauch([(0, 0, -.02), (0, 0, .15), (0, 0, .25), (0, 0, .265)], [.024, .026, .022, .008], 8)
    for se, z in ((1, .09), (-1, .13)): m.schlauch([(0, 0, z), (se * .055, 0, z + .005), (se * .066, 0, z + .03), (se * .066, 0, z + .09), (se * .066, 0, z + .10)], [.012, .014, .015, .013, .004], 7)
    m.stoff('neon', '#e0608a', zeichen=0); m.kugel(0, 0, .27, .010, 6); return m
M['kaktus0'] = kaktus(121)
def busch(saat, f, r=.075, lage=0):
    m = Form().saat(saat); krone(m, 0, 0, r * .55, r, f, 9, r * 1.55, lage, (0, 0, -.02), .8); return m
M['busch0'] = busch(131, GR[0]); M['busch1'] = busch(132, ('#75702f', '#b3a552'), .06); M['busch2'] = busch(133, ('#2a5c2a', '#5f9a3a'), .09, 6); M['heide0'] = busch(134, ('#6f5a4a', '#a37a72'), .05)
def bueschel(saat, lage, farben, h, n=4, b=1.0):
    m = Form().saat(saat)
    for k in range(n): m.laub(m.z(-.05, .05), m.z(-.05, .05), -.006, h * b * m.z(.8, 1.2), h * m.z(.8, 1.15), lage, mischen(*farben, m.z()), rz=pi * k / n + m.z(-.3, .3), rx=m.z(-.15, .15), unten=True, normale=(0, 0, 1))
    return m
M['gras0'] = bueschel(141, 3, ('#55802e', '#93b04a'), .075); M['gras1'] = bueschel(142, 3, ('#a0924a', '#cdb868'), .085); M['gras2'] = bueschel(143, 3, ('#7f8358', '#a59c70'), .055)
M['schilf0'] = bueschel(144, 4, ('#5d7a3a', '#94a052'), .17, 4); M['farn0'] = bueschel(145, 6, ('#2c6a2e', '#69a040'), .11, 5, 1.3); M['blumen0'] = bueschel(146, 7, ('#d8c04a', '#e8e0d0'), .07, 3); M['blumen1'] = bueschel(147, 7, ('#c05a7a', '#e0a0c0'), .07, 3)
def steine(saat, r, n, stoff='fels', f=1.0):
    m = Form().saat(saat); m.stoff(stoff, f=f)
    for k in range(n): q = r * m.z(.45, 1) * (1 if k == 0 else .6); m.gestein(m.z(-1, 1) * r * 1.3 * (k > 0), m.z(-1, 1) * r * 1.3 * (k > 0), q * .25, (q, q * m.z(.7, 1), q * m.z(.6, .9)), saat * 7 + k, 2, .3, 1)
    return m
M['stein0'] = steine(151, .045, 3); M['stein1'] = steine(152, .075, 2); M['stein2'] = steine(153, .03, 4); M['wstein0'] = steine(154, .07, 3, 'sandstein'); 
def felsnadel(saat, farbe):
    m = Form().saat(saat); m.stoff('fels', farbe)
    for k in range(3): r = .06 * m.z(.7, 1.2); m.gestein(m.z(-.08, .08), m.z(-.08, .08), .08, (r, r, m.z(.12, .24)), saat + k, 2, .28, 1)
    return m
M['felsnadel0'] = felsnadel(161, '#b98a5a'); M['felsnadel1'] = felsnadel(162, '#8d867a')
def kristalle(saat, farbe, n=6, h=.2, glut=0):
    m = Form().saat(saat); m.stoff('kristall', farbe, zeichen=6)
    for k in range(n):
        l = h * m.z(.45, 1); r = l * .16
        with m.bei(m.z(-.06, .06), m.z(-.06, .06), -.02, rx=m.z(-.5, .5), ry=m.z(-.5, .5), rz=m.z(0, 6)): m.dreh([(r * .8, 0), (r, l * .72), (0, l)], 6, winkel=5)
    return m
M['kristall0'] = kristalle(171, '#74d6ea'); M['kristall1'] = kristalle(172, '#b18cf0', 5, .26); M['kristall2'] = kristalle(173, '#7ff0c8', 7, .15)
def koralle(saat, f, art):
    m = Form().saat(saat); m.stoff('kunststoff', f, rau=.8)
    if art == 0:
        for k in range(9): w = m.z(0, 6.28); d = m.z(.01, .07); h = m.z(.05, .12); m.schlauch([(math.cos(w) * d * .4, math.sin(w) * d * .4, 0), (math.cos(w) * d, math.sin(w) * d, h * .6), (math.cos(w + .4) * d * 1.3, math.sin(w + .4) * d * 1.3, h)], [.012, .010, .007], 5)
    elif art == 1: m.gestein(0, 0, .03, (.07, .06, .055), saat, 2, .15, 1)
    else:
        for k in range(4):
            with m.bei(m.z(-.04, .04), m.z(-.04, .04), .02 + .02 * k, rx=m.z(-.2, .2)): m.dreh([(.012, -.02), (.06 - .008 * k, .012), (.05 - .008 * k, .016), (0, .006)], 10)
    return m
for k, (f, a) in enumerate((('#e0685a', 0), ('#e8a848', 1), ('#c060b0', 2), ('#5fc0b0', 0))): M[f'koralle{k}'] = koralle(181 + k, f, a)
def eis(saat, gr):
    m = Form().saat(saat); m.stoff('schnee', '#e4f0f8', rau=.45); n = 7; w0 = [6.28 * k / n + m.z(-.25, .25) for k in range(n)]; P = [(math.cos(w) * gr * m.z(.7, 1.1), math.sin(w) * gr * m.z(.7, 1.1)) for w in w0]; m.zug(P, .035, -.02, .94); return m
M['scholle0'] = eis(191, .16); M['scholle1'] = eis(192, .10); 
m = Form().saat(193); m.stoff('schnee', '#dcecf6', rau=.4); m.gestein(0, 0, .06, (.16, .12, .2), 5, 2, .4, 1); m.gestein(.12, .05, .02, (.08, .08, .1), 6, 2, .4, 1); M['eisberg0'] = m
m = Form(); m.stoff('laub', '#4d8a3e')
for k in range(5): w = k * 2.4; r = .03 + .012 * k; m.zyl(math.cos(w) * r * 1.6, math.sin(w) * r * 1.6, .006, .026, .003, 9)
m.stoff('kunststoff', '#f3c8d8'); m.zyl(.02, .01, .01, .004, .018, 7, .014); M['seerose0'] = m
m = Form(); m.stoff('neon', '#9ff5d8'); m.kugel(0, 0, .16, .014, 8); m.kugel(0, 0, .16, .006, 6); M['irrlicht0'] = m
if __name__ == '__main__': ausgeben({k: (v, dict(boden=True)) for k, v in M.items()}, '../public/daten3d/natur.bin')
