# Schiffe, Flugzeuge, Drohnen, Raketen, Raumschiffe (wird von einheiten.py eingelesen)
def aussen(V, F, c=None):
    """Flächen so drehen, dass sie von der Achse (x=0, z=c) wegzeigen"""
    V = np.asarray(V, float); G = []
    for f in F:
        P = V[list(f)]; n = np.zeros(3)
        for k in range(len(f)): n += np.cross(P[k], P[(k + 1) % len(f)])
        m = P.mean(0); a = np.array([m[0], 0, m[2] - (c or 0)]); 
        if abs(a[0]) + abs(a[2]) < 1e-5: a = np.array([0, m[1], 0])
        G.append(tuple(f) if n @ a >= 0 else tuple(f)[::-1])
    return G
def breite(t, bug, heck, hb):
    if t > hb: return max(.0, math.cos((t - hb) / (1 - hb) * pi / 2))**bug
    return heck + (1 - heck) * math.cos(min(1, (hb - t) / (1 + hb)) * pi / 2)**.8 if t < hb else 1
def rumpf(m, L=1., B=.2, H=.07, T_=.04, bug=.7, heck=.6, hb=.15, sb=.05, sh=.03, st=('volkholz',), unten=('dunkelholz',), deck=('hellholz',), n=17, rand=.014, wulst=.90, kiel=.75, kn=0):
    """Schiffsrumpf: sb/sh Deckssprung an Bug und Heck; Wasserlinie bei z=0"""
    m.kn = kn; t = np.linspace(-1, 1, n); W = [breite(x, bug, heck, hb) * B / 2 for x in t]; Z = [H + sb * max(0, x)**2.4 + sh * max(0, -x)**2.4 for x in t]; Y = [x * L / 2 for x in t]
    def schale(a, b, stf_):
        V = []; q = []
        for y, w, z in zip(Y, W, Z):
            vor = max(0, y / (L / 2) - .55) * .0
            P = [(w, z), (w * (.5 + .5 * wulst) + .0, z * .5), (w * wulst, .0), (w * kiel * .8, -T_ * .75), (0, -T_)]; q = P[a:b + 1]; V += [(px, y + vor, pz) for px, pz in q] + [(-px, y + vor, pz) for px, pz in q]
        k = b - a + 1; F = []
        for i in range(n - 1):
            for s_ in (0, k): F += [(i * 2 * k + s_ + j, (i + 1) * 2 * k + s_ + j, (i + 1) * 2 * k + s_ + j + 1, i * 2 * k + s_ + j + 1) for j in range(k - 1)]
        F += [(j, j + 1, k + j + 1, k + j) for j in range(k - 1)]
        m.stoff(*stf_); m.netz(V, aussen(V, F, H * .5), 35)
    schale(0, 1, st); schale(1, 4, unten)
    ia = [max(0, w - rand) for w in W]; dz = .02 if rand > .008 else .002; V = []; m.stoff(*deck)
    for y, w, z in zip(Y, ia, Z): V += [(w, y, z - dz), (-w, y, z - dz)]
    m.netz(V, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n - 1)], 40)
    m.stoff(*unten); V = []
    for y, w, i_, z in zip(Y, W, ia, Z): V += [(w * 1.03, y, z), (i_, y, z), (i_, y, z - dz), (-w * 1.03, y, z), (-i_, y, z), (-i_, y, z - dz)]
    F = []
    for i in range(n - 1): a, b = 6 * i, 6 * i + 6; F += [(a, b, b + 1, a + 1), (a + 1, b + 1, b + 2, a + 2), (a + 4, b + 4, b + 3, a + 3), (a + 5, b + 5, b + 4, a + 4)]
    m.netz(V, F, 30); return lambda t_: (np.interp(t_, t, W), np.interp(t_, t, Z))
def segel(m, y, z, b, h, bauch=.06, muster='volk', art='rah', streif=True, neig=1.0):
    """gewölbtes Segel; art rah (quer), latein (dreieckig längs), gaffel"""
    n = 6; k = 5; V = []; 
    for i in range(k + 1):
        for j in range(n + 1):
            u, v = j / n * 2 - 1, i / k
            if art == 'rah': bw = b / 2 * (1 - .12 * v * neig); V.append((u * bw, y + bauch * (1 - u * u) * math.sin(pi * (.15 + .75 * (1 - v))) + .012, z + v * h))
            elif art == 'latein': w = (u + 1) / 2; V.append((bauch * math.sin(pi * w) * (1 - v) * .8, y - b * .45 + b * (w * (1 - v)) + v * b * .55 * 0 + v * b * .15, z + v * h + (1 - v) * .02 * w))
            elif art == 'gaffel': w = (u + 1) / 2; V.append((bauch * math.sin(pi * w) * math.sin(pi * (.2 + .6 * v)), y - b * w * (1 - .35 * v), z + v * h + w * v * .05))
    F = [(i * (n + 1) + j, i * (n + 1) + j + 1, (i + 1) * (n + 1) + j + 1, (i + 1) * (n + 1) + j) for i in range(k) for j in range(n)]
    for z0 in range(2):
        A = [f for f in F if not (streif and (F.index(f) % n) % 2)]; B_ = [f for f in F if f not in A]
        for S, ff in ((muster, A), ('leinen', B_)):
            if ff: m.stoff(S); m.netz(V, ff if z0 else [f[::-1] for f in ff], 80)
def mast(m, y, z, h, r=.010, rahen=(), segel_=(), wimpel=True, korb=False, kn=0):
    m.stoff('holz'); m.stab((0, y, z - .02), (0, y, z + h), r, 6, r * .6)
    for (hz, b) in rahen: m.stab((-b / 2, y + .010, z + hz), (b / 2, y + .010, z + hz), .006, 5)
    for a in segel_: segel(m, y, z + a[0], a[1], a[2], a[3] if len(a) > 3 else .05, *(a[4:] if len(a) > 4 else ()))
    if korb: m.stoff('dunkelholz'); m.zyl(0, y, z + h * .74, .020, .022, 9, .026)
    if wimpel: m.stoff('volk'); m.netz([(0, y, z + h + .0), (.004, y - .10, z + h - .012), (0, y, z + h - .028)], [(0, 1, 2), (2, 1, 0)])
def tau(m, a, b, r=.0018): m.stoff('leinen', '#6a5a40'); m.stab(a, b, r, 3)
def wanten(m, f, y, z, h, L):
    w, zz = f(y / (L / 2)); [tau(m, (s * w, y + q, zz), (0, y, z + h * .82)) for s in (-1, 1) for q in (-.045, 0, .045)]
def riemen(m, L, B, H, n, y0, y1, kn_r, kn_l, lang=.17, st='hellholz'):
    for i in range(n):
        y = y0 + (y1 - y0) * i / max(1, n - 1)
        for s, kn in ((1, kn_r), (-1, kn_l)): m.kn = kn; m.stoff(st); m.stab((s * (B / 2 - .02), y, H * .8), (s * (B / 2 + lang), y - .02, -.012), .0042, 4); m.stoff('volkholz'); m.quader(s * (B / 2 + lang - .01), y - .02, -.022, .045, .014, .010)
    m.kn = 0
def leute_an_deck(m, P, eltern, kleid, kf, h=.62):
    for i, (x, y, z, rz) in enumerate(P):
        with m.bei(x, y, z, rz=rz, s_=HOCH * h): b = mensch(m, haut=i % 4, eltern=eltern, tris=260, **kleid); kopf(m, b, kf, i % 4)
def bordgeschuetze(m, f, L, ys, z, st='bronze', luke=True, r=.009):
    for y in ys:
        w, zz = f(y / (L / 2))
        for s in (-1, 1):
            if luke: m.stoff('kohle'); m.quader(s * (w * .985), y, z - .011, .006, .030, .024); m.stoff('volk'); m.quader(s * (w * .985 + .012), y, z + .014, .026, .030, .003)
            m.stoff(st); m.stab((s * w * .9, y, z), (s * (w + .030), y, z + .002), r, 6)
def heckhaus(m, f, L, y, l, h, st='volkholz', fenster_=True, z=None, tn=.86):
    w, zz = f(y / (L / 2)); z = zz - .01 if z is None else z; m.stoff(st); m.quader(0, y, z, w * 2 * tn, l, h, 0, .94, 1.0); m.stoff('hellholz'); m.quader(0, y, z + h, w * 2 * tn * .98, l * 1.02, .006)
    m.stoff('gold'); [m.quader(s * w * tn * .955, y, z + h, .006, l, .016) for s in (-1, 1)]; m.quader(0, y - l / 2, z + h, w * 2 * tn * .92, .006, .016)
    if fenster_: m.stoff('fenster', '#5a4a2a'); [m.quader(x * w * tn * 1.3, y - l / 2 - .002, z + h * .32, w * .32, .004, h * .36) for x in (-.5, 0, .5)]; [m.quader(s * w * tn * .975, y + q * l * .28, z + h * .35, .008, l * .18, h * .32) for s in (-1, 1) for q in (-1, 1)]
    return z + h
BU = {}
def sch(name, n=1, anim='schiff', feuer=None, weit=1.0, **d):
    def dek(f): m = Form().saat(len(name)); g = m.gelenk(0, 0, 0, -1); e = f(m) or {}; m.kn = 0; modell(f'e_{name}_0', m, anim, gh=HOCH, **{**d, **e}); eintragen(name, [f'e_{name}_0'], n, anim, weit, **({'feuer': feuer} if feuer else {}), **({'schwebt': d['schwebt']} if 'schwebt' in d else {})); return f
    return dek
# ---------- Ruder- und Segelzeit ----------
@sch('boot', feuer='pfeil')
def _(m):
    r, l = m.gelenk(.08, 0, .05, 0), m.gelenk(-.08, 0, .05, 0); f = rumpf(m, .72, .17, .055, .03, .8, .10, .0, .07, .05, ('holz',), ('dunkelholz',), rand=.012); m.stoff('volk'); [m.quader(s * .088, y, .03, .008, .07, .04, .003) for s in (-1, 1) for y in (-.14, 0, .14)]; m.stoff('holz'); [m.quader(0, y, .040, .14, .03, .008) for y in (-.18, -.02, .14)]; riemen(m, .72, .17, .06, 3, -.16, .16, r, l, .12); leute_an_deck(m, [(0, -.16, .012, 0), (0, .02, .012, 0), (0, .18, .012, 0)], 0, dict(tunika=('volk',), aermel=BEIN, hose=BEIN, rock=.1), 'stirnband'); return dict(ruder=[1, 2], leute=3)
@sch('arbeitsboot')
def _(m):
    f = rumpf(m, .62, .19, .055, .03, .8, .55, .0, .05, .03, ('volkholz',), ('holz',), rand=.014); mast(m, .04, .04, .42, .008, [], [(.05, .30, .30, .05, 'leinen', 'gaffel', False)]); m.stoff('holz'); m.quader(0, -.12, .035, .12, .10, .045); m.stoff('leinen', '#a89468'); m.kugel(0, .16, .05, (.055, .06, .035), 9); m.stoff('volkholz'); m.zyl(.05, -.22, .035, .026, .05, 9); leute_an_deck(m, [(0, -.22, .02, 0)], 0, dict(tunika=LEIN, hose=L_, rock=.06), 'strohhut'); return dict(leute=1)
@sch('galeere', feuer='pfeil')
def _(m):
    r, l = m.gelenk(.10, 0, .07, 0), m.gelenk(-.10, 0, .07, 0); f = rumpf(m, 1.0, .20, .075, .035, .75, .12, .05, .05, .10, ('volkholz',), ('dunkelholz',)); mast(m, .06, .06, .50, .010, [(.44, .36)], [(.17, .34, .26, .06)]); wanten(m, f, .06, .06, .5, 1.0); riemen(m, 1., .20, .075, 7, -.28, .26, r, l); m.stoff('hellholz'); m.schlauch([(0, -.47, .16), (0, -.52, .24), (0, -.47, .29)], [.016, .012, .006], 6); m.stoff('bronze'); m.stab((0, .47, .01), (0, .58, .005), .016, 6, .004); leute_an_deck(m, [(0, -.34, .055, 0), (0, .28, .05, 0)], 0, dict(tunika=('volk',), aermel=BEIN, hose=BEIN, rock=.1), 'leder'); return dict(ruder=[1, 2], leute=2)
@sch('trireme', feuer='pfeil')
def _(m):
    r, l = m.gelenk(.11, 0, .09, 0), m.gelenk(-.11, 0, .09, 0); f = rumpf(m, 1.18, .21, .095, .035, .8, .10, .05, .03, .11, ('volkholz',), ('dunkelholz',)); mast(m, .10, .08, .52, .011, [(.46, .40)], [(.17, .38, .28, .065)]); mast(m, .40, .09, .30, .008, [(.26, .22)], [(.11, .20, .14, .04)], False); wanten(m, f, .10, .08, .52, 1.18); riemen(m, 1.18, .21, .11, 11, -.38, .34, r, l, .18); riemen(m, 1.18, .19, .08, 10, -.35, .31, r, l, .15); m.stoff('hellholz'); m.schlauch([(0, -.55, .19), (0, -.62, .29), (0, -.56, .36), (0, -.50, .35)], [.018, .014, .010, .004], 6); m.stoff('bronze'); m.stab((0, .55, .015), (0, .70, .008), .022, 7, .005); m.stoff('kunststoff', '#ffffff'); [m.kugel(s * .035, .52, .085, (.012, .012, .010), 6) for s in (-1, 1)]; m.stoff('hellholz'); [m.quader(s * .075, 0, .125, .05, .74, .006) for s in (-1, 1)]; leute_an_deck(m, [(.07, .22, .13, 0), (-.07, .06, .13, 0), (.07, -.16, .13, 0), (0, -.46, .10, 0)], 0, dict(tunika=('volk',), aermel=BEIN, hose=BEIN, rock=.1), 'bronze'); return dict(ruder=[1, 2], leute=4)
@sch('quinquereme', feuer='stein')
def _(m):
    r, l = m.gelenk(.13, 0, .10, 0), m.gelenk(-.13, 0, .10, 0); f = rumpf(m, 1.24, .27, .115, .04, .8, .18, .05, .03, .10, ('volkholz',), ('dunkelholz',)); mast(m, .04, .10, .54, .012, [(.48, .46)], [(.18, .44, .29, .07)]); wanten(m, f, .04, .10, .54, 1.24); riemen(m, 1.24, .27, .13, 10, -.38, .34, r, l, .20); riemen(m, 1.24, .25, .09, 10, -.36, .32, r, l, .17); m.stoff('volkholz'); m.quader(0, .30, .10, .13, .13, .15, 0, .95); m.stoff('dunkelholz'); m.zinnen(0, .30, .25, .13, .13); m.stoff('hellholz'); m.quader(0, -.05, .138, .22, .85, .006); m.stoff('holz'); m.quader(0, -.24, .144, .08, .14, .02); m.stab((0, -.20, .16), (0, -.34, .21), .009, 5); m.stoff('hellholz'); m.schlauch([(0, -.58, .20), (0, -.65, .30), (0, -.58, .38), (0, -.52, .36)], [.020, .016, .011, .004], 6); m.stoff('bronze'); m.stab((0, .58, .015), (0, .74, .008), .024, 7, .005); leute_an_deck(m, [(.07, .12, .144, 0), (-.08, -.12, .144, 0), (.05, -.40, .144, 0)], 0, dict(tunika=('volk',), aermel=BEIN, hose=BEIN, rock=.1), 'roem'); return dict(ruder=[1, 2], leute=3)
@sch('handelsschiff')
def _(m):
    f = rumpf(m, .92, .30, .115, .05, .6, .40, .0, .06, .10, ('holz',), ('dunkelholz',)); mast(m, .02, .10, .52, .012, [(.46, .46)], [(.14, .44, .31, .08, 'volk', 'rah', False)]); wanten(m, f, .02, .10, .52, .92); m.stoff('lehm', '#b5653a'); [m.kugel(x, y, .125, (.026, .026, .040), 7) for x in (-.07, 0, .07) for y in (.16, .22)]; m.stoff('volkholz'); m.quader(0, -.30, .11, .20, .16, .09, 0, .95); m.stoff('ziegel'); m.quader(0, -.30, .20, .22, .18, .012); m.stoff('holz'); [m.quader(x, -.10, .10, .07, .09, .06) for x in (-.06, .05)]; m.stoff('hellholz'); m.schlauch([(0, -.43, .20), (0, -.50, .28), (0, -.46, .34)], [.018, .012, .005], 6); leute_an_deck(m, [(.09, .06, .10, 0)], 0, dict(tunika=LEIN, hose=L_, rock=.1), 'turban'); return dict(leute=1)
@sch('kogge', feuer='pfeil')
def _(m):
    f = rumpf(m, .92, .34, .15, .05, .55, .62, .0, .07, .07, ('volkholz',), ('dunkelholz',)); mast(m, .03, .14, .60, .014, [(.54, .50)], [(.16, .48, .37, .09)], korb=True); wanten(m, f, .03, .14, .6, .92); m.stoff('holz'); m.quader(0, -.33, .19, .27, .20, .07, 0, 1.08); m.stoff('dunkelholz'); m.zinnen(0, -.33, .26, .29, .215); m.stoff('holz'); m.quader(0, .33, .20, .17, .15, .05, 0, 1.08); m.stoff('dunkelholz'); m.zinnen(0, .33, .25, .185, .16); m.stoff('volk'); [m.quader(s * .168, y, .14, .008, .05, .06) for s in (-1, 1) for y in (-.10, 0, .10)]; leute_an_deck(m, [(.05, -.33, .26, 0), (-.06, -.30, .26, 0), (0, .33, .25, 0), (.09, .10, .13, 0)], 0, dict(tunika=('volk',), hose=L_, rock=.1), 'kettenhut'); return dict(leute=4)
@sch('galeasse', feuer='pulver')
def _(m):
    r, l = m.gelenk(.14, 0, .10, 0), m.gelenk(-.14, 0, .10, 0); f = rumpf(m, 1.26, .30, .12, .045, .7, .35, .05, .05, .06, ('volkholz',), ('dunkelholz',)); [mast(m, y, .11, h, .010, [], [(.08, .40, h * .86, .06, 'volk' if i % 2 else 'leinen', 'latein', i == 1)]) for i, (y, h) in enumerate(((.34, .46), (.02, .58), (-.30, .44)))]; riemen(m, 1.26, .30, .12, 11, -.38, .36, r, l, .20); bordgeschuetze(m, f, 1.26, (-.18, .0, .18), .135, luke=False); heckhaus(m, f, 1.26, -.46, .20, .09); m.stoff('holz'); m.dreh([]) if False else m.quader(0, .46, .15, .15, .13, .05); m.stoff('bronze'); [m.stab((x, .48, .185), (x, .58, .190), .010, 7) for x in (-.04, .04)]; m.stoff('hellholz'); m.stab((0, .60, .15), (0, .76, .20), .010, 5, .004); return dict(ruder=[1, 2])
def rahsegler(m, L, B, H, masten, kanonen=(), decks=1, heck=.09, vk=.05, streifen=True, gold=True, bugspriet=.22):
    f = rumpf(m, L, B, H, .055, .62, .60, .08, .05, .05, ('volkholz',), ('dunkelholz',)); z = H - .015
    for i, (y, h, b) in enumerate(masten):
        s1 = (.14 * h / .6, b, h * .36, .07); s2 = (.14 * h / .6 + h * .40, b * .82, h * .27, .055); s3 = (.14 * h / .6 + h * .70, b * .60, h * .15, .035); mast(m, y, z, h, .012, [(s1[0] + s1[2], s1[1]), (s2[0] + s2[2], s2[1]), (s3[0] + s3[2], s3[1])], [(s1[0], s1[1], s1[2], s1[3], 'volk' if i == 0 else 'leinen', 'rah', False), (*s2, 'leinen', 'rah', False), (*s3, 'volk' if i else 'leinen', 'rah', False)], korb=i == 1 or len(masten) < 3); wanten(m, f, y, z, h, L)
    for d in range(decks): bordgeschuetze(m, f, L, kanonen, H * (.72 - .36 * d) if decks > 1 else H * .62)
    if heck: heckhaus(m, f, L, -L * .39, L * .17, heck)
    m.stoff('holz'); m.stab((0, L * .46, H + .04), (0, L * .5 + bugspriet, H + .13), .010, 6, .005); y0, h0 = masten[0][0], masten[0][1]
    for q in (.45, .95): V = [(0, L * .5 + bugspriet * q, H + .045 + .09 * q), (.028, L * .40, H + .12), (0, y0 + .03, z + h0 * (.45 + .40 * q))]; m.stoff('leinen'); m.netz(V, [(0, 1, 2), (2, 1, 0)], 80)
    if gold: m.stoff('gold'); m.schlauch([(0, L * .485, H * .55), (0, L * .515, H * .85), (0, L * .52, H + .05)], [.010, .016, .010], 6)
    return f
@sch('fleute')
def _(m): f = rahsegler(m, .98, .30, .15, [(.22, .54, .34), (-.10, .60, .38)], heck=.10); m.stoff('holz'); [m.quader(x, .06, .14, .07, .08, .05) for x in (-.05, .05)]; mast(m, -.36, .23, .34, .008, [], [(.04, .24, .26, .04, 'leinen', 'latein', False)], False)
@sch('karavelle', feuer='pulver')
def _(m): f = rahsegler(m, .92, .26, .125, [(.18, .54, .34)], (.0, .14), heck=.09); [mast(m, y, .13, h, .010, [], [(.06, .34, h * .84, .05, 'leinen', 'latein', False)]) for y, h in ((-.10, .56), (-.34, .42))]
@sch('galeone', feuer='pulver')
def _(m): f = rahsegler(m, 1.12, .32, .17, [(.30, .60, .38), (.0, .70, .44)], (-.20, -.08, .04, .16, .28), 2, .13); mast(m, -.34, .28, .40, .009, [], [(.05, .30, .32, .05, 'volk', 'latein', False)]); heckhaus(m, f, 1.12, -.46, .10, .08, z=.33, tn=.8)
@sch('fregatte', feuer='pulver')
def _(m): f = rahsegler(m, 1.22, .28, .15, [(.36, .62, .38), (.04, .72, .44), (-.30, .58, .36)], (-.28, -.16, -.04, .08, .20, .32), 1, .05)
@sch('linienschiff', feuer='pulver')
def _(m): f = rahsegler(m, 1.34, .36, .22, [(.40, .68, .44), (.04, .80, .52), (-.34, .64, .42)], tuple(np.linspace(-.38, .38, 9)), 3 if False else 2, .06); m.stoff('leinen', '#e8d8a8'); [bordgeschuetze(m, f, 1.34, tuple(np.linspace(-.32, .32, 8)), .195)]
# ---------- Dampf und Stahl ----------
GRAU_S = ('eisen', '#8a939c'); DECK_S = ('holz', '#9a8a70'); ROT_S = ('eisen', '#7a2c26')
def srumpf(m, L, B, H, bug=1.1, heck=.55, hb=.10, sb=.05, st=GRAU_S, deck=DECK_S, unten=None, streif=True, T_=.05):
    m.stoff(*st, met=.1, rau=.7) if False else None; f = rumpf(m, L, B, H, T_, bug, heck, hb, sb, .01, st, unten or ('eisen', '#2c2e32'), deck, 19, .005, .94, .85)
    if streif: 
        for s in (-1, 1): V = []; T = np.linspace(-.92, .86, 12); [V.extend([(s * (f(t)[0] * .985 + .003), t * L / 2, H * .62), (s * (f(t)[0] * .985 + .0045), t * L / 2, H * .80)]) for t in T]; F = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(11)]; m.stoff('volklack'); m.netz(V, F if s > 0 else [q[::-1] for q in F], 60)
    return f
def turm(m, y, z, gr=1.0, rohre=2, lang=.13, eltern=0, st=GRAU_S, dreh=0, neon=None):
    k = m.gelenk(0, y, z, eltern); s = -1 if dreh else 1; m.kn = k; m.stoff(*st, met=.1, rau=.7); m.zyl(0, y, z, .045 * gr, .014 * gr, 14); m.profil([(-.055 * gr, .010 * gr), (.05 * gr, .010 * gr), (.040 * gr, .042 * gr), (-.050 * gr, .046 * gr)][::1] if s > 0 else [(-.05 * gr, .010 * gr), (.055 * gr, .010 * gr), (.050 * gr, .046 * gr), (-.040 * gr, .042 * gr)], .080 * gr, 0, y, z)
    for x in np.linspace(-.024, .024, rohre) if rohre > 1 else (0,): m.stoff('dunkelmetall'); m.stab((x * gr, y + s * .04 * gr, z + .028 * gr), (x * gr, y + s * (.04 + lang) * gr, z + .034 * gr), .0065 * gr, 7, .005 * gr); (m.stoff('neon', neon), m.stab((x * gr, y + s * (.03 + lang) * gr, z + .034 * gr), (x * gr, y + s * (.045 + lang) * gr, z + .034 * gr), .008 * gr, 7)) if neon else None
    m.kn = 0; return k
def schlot(m, y, z, r=.026, h=.12, neig=.02, st=GRAU_S, rauch=1.3, x=0): m.stoff(*st, met=.1, rau=.7); m.schlauch([(x, y, z), (x, y - neig, z + h)], [r * 1.05, r], 12, flach=1.3); m.stoff('volklack'); m.schlauch([(x, y - neig * .55, z + h * .55), (x, y - neig * .78, z + h * .78)], r * 1.06, 12, False, flach=1.3); m.stoff('kohle'); m.schlauch([(x, y - neig * .97, z + h * .97), (x, y - neig, z + h * 1.02)], r * 1.04, 12, flach=1.3); m.rauch(x, y - neig, z + h * 1.05, rauch)
def aufbau(m, y, z, b, l, h, st=GRAU_S, fenster_=True, oben=.94): m.stoff(*st, met=.1, rau=.7); m.quader(0, y, z, b, l, h, .004, oben); (m.stoff('fenster'), m.quader(0, y, z + h * .56, b * .985, l * .985 + .002, h * .22, 0, .99)) if fenster_ else None; return z + h
def gmast(m, y, z, h, radar=True, st=GRAU_S): m.stoff(*st); [m.stab((s * .016, y, z), (0, y, z + h), .0035, 4) for s in (-1, 1)]; m.stab((0, y - .02, z), (0, y, z + h), .0035, 4); m.stab((-.05, y, z + h * .72), (.05, y, z + h * .72), .0025, 4); m.stoff('volk'); m.netz([(0, y, z + h), (0, y - .07, z + h - .012), (0, y, z + h - .035)], [(0, 1, 2), (2, 1, 0)])
def boote(m, P): m.stoff('leinen', '#d8d4c8'); [m.kugel(x, y, z, (.012, .035, .012), 7) for x, y, z in P]
@sch('schwimmbagger')
def _(m): f = srumpf(m, .86, .30, .075, .5, .75, st=('eisen', '#8a5a34'), sb=.0); a = aufbau(m, -.24, .072, .18, .18, .10, ('putz', '#e0d8c4')); schlot(m, -.24, a, .024, .11); k = m.gelenk(0, .10, .10, 0); m.kn = k; m.stoff('stahl', '#c8902c'); [m.stab((s * .03, .08, .08), (s * .02, .40, .28), .008, 5) for s in (-1, 1)]; m.stoff('dunkelmetall'); [m.quader(0, .12 + .055 * i, .10 + .034 * i, .05, .03, .03) for i in range(6)]; m.kn = 0; m.stoff('holz'); [m.stab((s * .08, .05, .07), (0, .06, .30), .008, 5) for s in (-1, 1)]; tau(m, (0, .06, .30), (0, .40, .28)); m.stoff('erde'); m.kugel(0, -.05, .07, (.10, .08, .035), 9, 0, 90); return dict(kran=1)
@sch('panzerschiff', feuer='kanone')
def _(m): f = srumpf(m, 1.08, .27, .085, .7, .62, st=('eisen', '#5a5f66')); a = aufbau(m, -.02, .083, .15, .34, .06, ('holz', '#a08860')); schlot(m, .02, a, .028, .14); aufbau(m, .16, a, .10, .07, .05); T1 = turm(m, .32, .09, 1.15, 2, .12, st=('eisen', '#5a5f66')); T2 = turm(m, -.32, .085, 1.15, 2, .12, st=('eisen', '#5a5f66'), dreh=1); mast(m, .22, .14, .34, .007); mast(m, -.16, .14, .34, .007); m.stoff('bronze'); m.stab((0, .52, .0), (0, .62, -.005), .020, 6, .006); return dict(tuerme=[T1, T2])
@sch('transportschiff')
def _(m): f = srumpf(m, 1.06, .27, .11, .8, .62, st=('eisen', '#6a6258')); a = aufbau(m, -.06, .108, .17, .20, .10, ('putz', '#e8e0d0')); schlot(m, -.06, a, .030, .15, st=('eisen', '#c8a04a')); mast(m, .24, .10, .42, .008); mast(m, -.34, .10, .38, .008); m.stoff('holz'); [m.quader(0, y, .105, .13, .11, .02) for y in (.16, .32, -.26)]; [m.stab((0, .24, .16), (s * .09, .34, .30), .004, 4) for s in (-1, 1)]; boote(m, [(s * .10, -.06 + q, .20) for s in (-1, 1) for q in (-.05, .05)]); leute_an_deck(m, [(.07, .40, .11, 0), (-.06, .24, .11, .3)], 0, dict(tunika=('volk',), hose=DUNKEL), 'tschako', .5); return dict(leute=2)
def uboot(m, L=.86, r=.075, z=.0, st=('eisen', '#4a5058'), turm_=(.05, .14, .10), y=.05, prop=True, neon=None, flossen=True, deck=True, licht=None):
    m.stoff(*st, met=.15, rau=.6); t = np.linspace(-1, 1, 13); m.schlauch([(0, x * L / 2, z) for x in t], [r * max(.06, (1 - max(0, abs(x) - .45)**2 * (3.1 if x < 0 else 2.9))) for x in t], 14, winkel=60)
    if deck: m.stoff('dunkelholz' if not neon else st[0], *([] if not neon else [st[1]])); m.quader(0, .02, z + r * .90, r * .9, L * .72, r * .16, 0, .9)
    b, l, h = turm_; m.stoff(*st, met=.15, rau=.6); m.schlauch([(0, y, z + r * .8), (0, y, z + r + h)], [1, .92], 12, winkel=40) if False else m.quader(0, y, z + r * .8, b, l, h + r * .2, b * .45, .86); m.stoff('volklack'); m.quader(0, y, z + r + h * .35, b * .97, l * .95, h * .22, b * .42, .97); m.stoff('metall'); [m.stab((0, y + q, z + r + h * .9), (0, y + q, z + r + h * 1.75), .004, 5) for q in (.015, -.02)]
    if flossen: m.stoff(*st, met=.15, rau=.6); m.quader(0, -L * .43, z - r * 1.0, .008, .07, r * 2.0); m.quader(0, -L * .43, z - .004, r * 2.2, .06, .008)
    if neon: m.stoff('neon', neon); m.schlauch([(0, L * .28, z), (0, L * .30, z)], r * 1.005, 16, False); m.schlauch([(0, -L * .20, z), (0, -L * .18, z)], r * 1.01, 16, False)
@sch('tauchboot', anim='uboot', feuer='torpedo')
def _(m): uboot(m, .56, .085, .02, ('kupfer', '#8a6a44'), (.07, .08, .06), .0); m.stoff('glas'); [m.kugel(s * .078, .10 + q, .03, (.012, .022, .022), 8) for s in (-1, 1) for q in (0, -.10)]; m.stoff('bronze'); m.kugel(0, .0, .175, (.035, .035, .02), 10, 0, 90)
@sch('u_boot', anim='uboot', feuer='torpedo')
def _(m): uboot(m, .98, .070, .0, ('eisen', '#5a626a'), (.05, .13, .085), .04); m.stoff('dunkelmetall'); m.stab((0, .20, .085), (0, .30, .10), .006, 6); m.quader(0, .20, .07, .03, .04, .02); m.stoff('leinen', '#6a5a40'); tau(m, (0, .46, .05), (0, .06, .17)); tau(m, (0, -.44, .05), (0, .02, .17))
@sch('atom_u_boot', anim='uboot', feuer='torpedo')
def _(m): uboot(m, 1.16, .095, .0, ('eisen', '#2e3238'), (.045, .13, .095), .20, deck=False); m.stoff('eisen', '#2e3238'); m.quader(0, .20, .14, .22, .05, .008); m.quader(0, -.12, .078, .10, .38, .026, .008)
@sch('frachter')
def _(m):
    f = srumpf(m, 1.22, .28, .12, .7, .70, st=('eisen', '#7a3a30'), deck=('eisen', '#7a5a4a')); a = aufbau(m, -.46, .118, .23, .13, .16, ('kunststoff', '#eceae4')); schlot(m, -.51, a - .02, .024, .09); farb = ['volklack', ('eisen', '#c86a2c'), ('eisen', '#3a7a8a'), ('eisen', '#c8a83a'), ('eisen', '#8a8f94')]
    for i, y in enumerate(np.arange(-.32, .42, .115)):
        for j, x in enumerate((-.082, 0, .082)):
            for k in range(1 + int(m.z(0, 2.6))): c = farb[int(m.z(0, 4.99))]; m.stoff(*(c if isinstance(c, tuple) else (c,))); m.quader(x, y, .118 + .052 * k, .074, .105, .050)
@sch('zerstoerer', feuer='kanone')
def _(m): f = srumpf(m, 1.10, .19, .075, 1.2, .62); a = aufbau(m, .10, .073, .12, .14, .06); b = aufbau(m, .12, a, .10, .08, .045); gmast(m, .06, b, .16); schlot(m, .00, .073, .022, .11); schlot(m, -.12, .073, .022, .10); K = [turm(m, .32, .082, .72, 1), turm(m, .23, .105, .72, 1), turm(m, -.34, .074, .72, 1, dreh=1)]; m.stoff(*GRAU_S); m.quader(0, .23, .076, .06, .07, .03); m.stoff('dunkelmetall'); m.quader(0, -.22, .074, .10, .09, .025); boote(m, [(s * .075, -.05, .11) for s in (-1, 1)]); return dict(tuerme=K)
@sch('kreuzer', feuer='kanone')
def _(m): f = srumpf(m, 1.26, .23, .085, 1.15, .60); a = aufbau(m, .12, .083, .15, .22, .07); b = aufbau(m, .15, a, .12, .10, .055); c = aufbau(m, .15, b, .08, .06, .035); gmast(m, .10, c, .16); schlot(m, -.02, .083, .028, .14); schlot(m, -.15, .083, .028, .13); aufbau(m, -.24, .083, .11, .08, .06); K = [turm(m, .46, .094, .9, 2), turm(m, .35, .120, .9, 2), turm(m, -.42, .084, .9, 2, dreh=1)]; m.stoff(*GRAU_S); m.quader(0, .35, .085, .075, .08, .036); boote(m, [(s * .09, -.08 + q, .13) for s in (-1, 1) for q in (-.05, .05)]); return dict(tuerme=K)
@sch('schlachtschiff', feuer='kanone')
def _(m): f = srumpf(m, 1.46, .33, .105, 1.1, .60); a = aufbau(m, .06, .103, .21, .34, .07); b = aufbau(m, .14, a, .16, .15, .07); c = aufbau(m, .15, b, .12, .09, .06); d = aufbau(m, .15, c, .08, .06, .04); gmast(m, .12, d, .14); schlot(m, -.02, a, .036, .15); schlot(m, -.15, a - .03, .032, .13); K = [turm(m, .54, .118, 1.35, 3, .13), turm(m, .38, .150, 1.35, 3, .13), turm(m, -.42, .104, 1.35, 3, .13, dreh=1)]; m.stoff(*GRAU_S); m.quader(0, .38, .105, .12, .12, .046); [K.append(turm(m, y, .104, .5, 2)) for y in ()]; m.stoff(*GRAU_S); [(m.quader(s * .13, y, .103, .045, .06, .035, .004), m.stab((s * .13, y + .03, .125), (s * .13, y + .08, .13), .004, 5)) for s in (-1, 1) for y in (-.08, .04, .16)]; return dict(tuerme=K)
def jet(m, gr=.12, st=('eisen', '#aab2ba'), f='volklack'): # kleines Trägerflugzeug
    with m.bei(s_=gr): m.stoff(*st); m.schlauch([(0, .5, 0), (0, .28, .02), (0, -.1, .02), (0, -.45, .02)], [.01, .07, .09, .06], 7); m.netz([(.05, .15, .01), (.45, -.18, .01), (.45, -.30, .01), (.05, -.30, .01), (-.05, .15, .01), (-.45, -.18, .01), (-.45, -.30, .01), (-.05, -.30, .01)], [(3, 2, 1, 0), (0, 1, 2, 3), (4, 5, 6, 7), (7, 6, 5, 4)]); m.stoff(f); m.netz([(0, -.25, .06), (0, -.46, .28), (0, -.52, .28), (0, -.48, .06)], [(0, 1, 2, 3), (3, 2, 1, 0)]); m.stoff('fenster'); m.kugel(0, .22, .07, (.035, .10, .035), 7)
def flugdeck(m, L, B, H, st, deck, insel=(.36, .10), neon=None, schraeg=True):
    f = srumpf(m, L * .96, B * .62, H * .8, .9, .7, st=st, deck=('eisen', '#5a5f66')); m.stoff(*deck); P = [(-B * .30, -L / 2), (B * .42, -L / 2), (B * .5, -L * .30), (B * .5, L * .16), (B * .26, L / 2), (-B * .22, L / 2), (-B * .26, L * .28), (-B * .5, L * .12), (-B * .5, -L * .30)]; m.zug(P, .022, H * .8 + .002); m.stoff(*st); m.zug([(x * .9, y * .97) for x, y in P], .03, H * .8 - .028); z = H * .8 + .0245
    m.stoff('kunststoff', '#f0f0ec'); [m.quader(-B * .06, y, z, .008, .06, .0015) for y in np.arange(-L * .42, L * .46, .11)]; m.quader(-B * .24, -L * .10, z, .006, L * .62, .0015, dreh=.16) if schraeg else None; m.stoff('volklack'); m.quader(-B * .06, -L * .44, z, B * .5, .014, .0016); m.quader(0, L * .40, z, .10, .05, .0016)
    iy, ih = insel; m.stoff(*st); m.quader(B * .40, L * .06, z, B * .15, L * .16, ih * .6, .006, .95); m.quader(B * .40, L * .07, z + ih * .6, B * .12, L * .10, ih * .5, .005, .92); m.stoff('fenster'); m.quader(B * .40, L * .07, z + ih * .8, B * .122, L * .102, ih * .16); m.stoff('volklack'); m.quader(B * .40, L * .06, z + ih * .12, B * .153, L * .08, ih * .3)
    if neon: m.stoff('neon', neon); [m.quader(-B * .06 + q, 0, z, .004, L * .9, .003) for q in (-.045, .045)]
    return z
@sch('flugzeugtraeger')
def _(m):
    z = flugdeck(m, 1.46, .42, .115, GRAU_S, ('holz', '#8a7a60'), (.2, .14), schraeg=False); gmast(m, .06, z + .15, .12); schlot(m, .0, z + .10, .018, .07, x=.168)
    for x, y in ((-.10, -.40), (.08, -.44), (-.10, -.26), (.08, -.28), (-.12, -.12), (-.02, .34)):
        with m.bei(x, y, z + .012, rz=.0): m.stoff('eisen', '#5a6a7a'); m.schlauch([(0, .055, .004), (0, .03, .006), (0, -.06, .008)], [.008, .010, .003], 7); m.quader(0, .015, .004, .13, .026, .003); m.quader(0, -.055, .008, .045, .014, .003); m.stoff('volklack'); m.quader(0, -.058, .008, .003, .016, .018)
@sch('supertraeger')
def _(m):
    z = flugdeck(m, 1.62, .54, .125, ('eisen', '#8a939c'), ('eisen', '#4a4e54'), (.2, .16)); gmast(m, .10, z + .17, .12)
    for i, (x, y) in enumerate(((-.10, -.60), (.10, -.62), (.16, -.48), (.17, -.34), (.17, -.20), (.17, .34), (.12, .48), (-.03, .42))):
        with m.bei(x, y, z + .012, rz=(0, .1, 1.2, 1.2, 1.2, 1.0, .4, 0)[i]): jet(m, .15)
def raketensilos(m, y, z, nx, ny, a=.030, st='dunkelmetall', neon=None):
    m.stoff(st); m.quader(0, y, z, nx * a + .012, ny * a + .012, .006); m.stoff('neon', neon) if neon else m.stoff('kunststoff', '#c8ccd0'); [m.quader((i - (nx - 1) / 2) * a, y + (j - (ny - 1) / 2) * a, z + .006, a * .72, a * .72, .004) for i in range(nx) for j in range(ny)]
MODGR = ('eisen', '#98a2ab')
@sch('lenkwaffenzerstoerer', feuer='rakete')
def _(m): f = srumpf(m, 1.18, .22, .09, 1.15, .72, st=MODGR, deck=('eisen', '#6a7076')); a = aufbau(m, .12, .088, .19, .24, .09, MODGR, True, .78); gmast(m, .06, a, .16, st=MODGR); aufbau(m, -.18, .088, .17, .18, .07, MODGR, False, .8); schlot(m, -.10, .15, .026, .06, st=MODGR, rauch=.6); schlot(m, -.20, .15, .024, .05, st=MODGR, rauch=.4); K = [turm(m, .40, .096, .8, 1, st=MODGR)]; raketensilos(m, .30, .090, 4, 2); raketensilos(m, -.20, .158, 4, 2, .026); m.stoff('volklack'); m.zyl(0, -.44, .086, .055, .002, 20); m.stoff('kunststoff'); m.kugel(0, -.16, .19, .018, 8); return dict(tuerme=K)
@sch('raketenkreuzer', feuer='raketen')
def _(m): f = srumpf(m, 1.34, .25, .10, 1.15, .70, st=MODGR, deck=('eisen', '#6a7076')); a = aufbau(m, .16, .098, .21, .22, .13, MODGR, True, .8); gmast(m, .10, a, .18, st=MODGR); b = aufbau(m, -.20, .098, .19, .20, .10, MODGR, False, .82); gmast(m, -.18, b, .12, st=MODGR); schlot(m, -.04, .10, .032, .13, st=MODGR, rauch=.8); K = [turm(m, .52, .108, .9, 1, st=MODGR), turm(m, -.40, .10, .9, 1, dreh=1, st=MODGR)]; raketensilos(m, .38, .102, 5, 3); raketensilos(m, -.52, .10, 4, 3); m.stoff(*MODGR); [m.stab((s * .09, y, .125), (s * .11, y + .10, .165), .016, 8) for s in (-1, 1) for y in (-.08, .02)]; return dict(tuerme=K)
@sch('landungsschiff')
def _(m): f = srumpf(m, 1.20, .34, .12, .55, .85, st=MODGR, deck=('eisen', '#5a6066'), sb=.02); a = aufbau(m, -.36, .118, .30, .22, .14, MODGR); gmast(m, -.34, a, .16, st=MODGR); m.stoff('volklack'); m.zyl(0, -.52, .116, .05, .002, 18); [ (m.stoff('eisen', '#6d7258'), m.quader(x, y, .118, .075, .13, .035, .006), m.quader(x, y - .01, .153, .05, .06, .02, .004), m.stoff('dunkelmetall'), m.stab((x, y + .02, .165), (x, y + .10, .168), .005, 5)) for x in (-.075, .075) for y in (-.12, .06, .24)]; m.stoff(*MODGR); m.quader(0, .52, .06, .16, .02, .09)
FUS = ('keramik', '#e2e4e8'); STERN = ('keramik', '#f2f3f6')
STEALTH = ('titan', '#6a737e')
def hjet(m, x, y, z, gr=.16, st=('keramik', '#d8dade'), neon='#ffb45a'):
    with m.bei(x, y, z, s_=gr): m.stoff(*st); m.netz([(0, .55, .02), (.10, .1, .0), (.34, -.40, 0), (.10, -.42, .0), (0, -.38, .10), (-.10, -.42, 0), (-.34, -.40, 0), (-.10, .1, 0), (0, 0, .11), (0, -.1, -.05)], [q[::-1] for q in [(0, 8, 1), (1, 8, 2), (2, 8, 4), (2, 4, 3), (3, 4, 5), (5, 4, 6), (4, 8, 6), (6, 8, 7), (7, 8, 0), (0, 1, 9), (1, 2, 9), (2, 3, 9), (3, 5, 9), (5, 6, 9), (6, 7, 9), (7, 0, 9)]], 25); m.stoff('volklack'); [m.netz([(s * .12, -.2, .02), (s * .20, -.42, .20), (s * .18, -.46, .20), (s * .12, -.42, .02)], [(0, 1, 2, 3), (3, 2, 1, 0)]) for s in (-1, 1)]; m.stoff('fenster'); m.kugel(0, .16, .065, (.035, .12, .035), 7); m.stoff('neon', neon); [m.kugel(s * .055, -.42, .03, .035, 7) for s in (-1, 1)]
def sjet(m, x, y, z, gr=.16, neon='#ffe9a8', st=STERN):
    with m.bei(x, y, z, s_=gr): m.stoff(*st); m.schlauch([(0, .55, 0), (0, .25, .015), (0, -.15, .03), (0, -.40, .02)], [.008, .05, .085, .04], 9); [m.schlauch([(s * .05, .05, .01), (s * .30, -.10, .04), (s * .42, .16, .02), (s * .44, .34, .0)], [.045, .035, .020, .003], 5, flach=.35) for s in (-1, 1)]; m.stoff('volklack'); [m.schlauch([(s * .05, -.20, .03), (s * .20, -.44, .16)], [.03, .006], 5, flach=.4) for s in (-1, 1)]; m.stoff('fenster'); m.kugel(0, .16, .055, (.03, .10, .03), 8); m.stoff('licht', neon); m.kugel(0, -.40, .02, .05, 9)
def tarnschiff(m, L, B, H, st, neon, aufb=(.0, .30, .13), deck=None, bug=1.3):
    f = rumpf(m, L, B, H, .05, bug, .75, .0, .02, .0, st, ('titan', '#23262c'), deck or st, 17, .004, 1.10, 1.0); y, l, h = aufb; m.stoff(*st); m.quader(0, y, H - .004, B * .80, l, h, .010, .52, .72); m.stoff('fenster'); m.quader(0, y + l * .02, H + h * .72, B * .55, l * .78, h * .10, .006, .96); m.stoff('volklack'); m.quader(0, y - l * .1, H + h * .995, B * .34, l * .30, .004); m.stoff('neon', neon)
    for s in (-1, 1): T = np.linspace(-.85, .75, 10); V = []; [V.extend([(s * (f(t)[0] * 1.045 + .002), t * L / 2, H * .30), (s * (f(t)[0] * 1.035 + .003), t * L / 2, H * .40)]) for t in T]; F = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(9)]; m.netz(V, F if s > 0 else [q[::-1] for q in F], 60)
    return f
def drohne(m, gr=.12, st=('titan', '#5f6670'), neon='#5fd8ff', y=0): # Deltaflügler
    with m.bei(s_=gr): m.stoff(*st); m.netz([(0, .5, .02), (.5, -.35, 0), (.25, -.30, .02), (0, -.42, .02), (-.25, -.30, .02), (-.5, -.35, 0), (0, 0, .13), (0, -.05, -.06)], [(0, 6, 1)[::-1], (1, 6, 2)[::-1], (2, 6, 3)[::-1], (3, 6, 4)[::-1], (4, 6, 5)[::-1], (5, 6, 0)[::-1], (0, 1, 7)[::-1], (1, 2, 7)[::-1], (2, 3, 7)[::-1], (3, 4, 7)[::-1], (4, 5, 7)[::-1], (5, 0, 7)[::-1]], 20); m.stoff('volklack'); m.netz([(0, .30, .075), (.10, -.05, .105), (0, -.05, .135), (-.10, -.05, .105)], [(0, 1, 2), (0, 2, 3)]); m.stoff('neon', neon); m.quader(0, -.37, .02, .16, .03, .04)
def drohneauf(m, x, y, z, gr=.10, **k):
    with m.bei(x, y, z): drohne(m, gr, **k)
@sch('drohnenfregatte', feuer='rakete')
def _(m): f = tarnschiff(m, 1.12, .22, .09, STEALTH, '#5fd8ff', (.02, .34, .12)); K = [turm(m, .36, .092, .7, 1, st=STEALTH, neon='#5fd8ff')]; [drohneauf(m, x, -.36 + q, .094) for x, q in ((-.045, 0), (.045, -.06))]; return dict(tuerme=K)
@sch('arsenalschiff', feuer='raketen')
def _(m): f = tarnschiff(m, 1.36, .28, .11, STEALTH, '#5fd8ff', (-.36, .24, .13)); raketensilos(m, .22, .108, 6, 12, .030, neon=None); m.stoff('neon'); [m.quader(s * .11, .22, .110, .006, .38, .004) for s in (-1, 1)]
@sch('drohnentraeger')
def _(m): z = flugdeck(m, 1.46, .46, .125, STEALTH, ('titan', '#3f454d'), (.2, .12), '#5fd8ff'); [drohneauf(m, x, y, z + .008, .13) for x, y in ((-.12, -.50), (.02, -.56), (.13, -.40), (.14, -.24), (-.12, -.30), (.12, .36), (-.02, .46))]
@sch('autonomer_frachter')
def _(m):
    f = rumpf(m, 1.26, .30, .13, .05, .8, .8, .0, .0, .0, ('kunststoff', '#e4e8ea'), ('titan', '#23262c'), ('titan', '#5f6670'), 17, .004, 1.04); m.stoff('neon'); m.quader(0, .52, .126, .10, .02, .02); farb = ['volklack', ('kunststoff', '#eef0f0'), ('titan', '#5f6670'), ('kunststoff', '#58b8c8')]
    for y in np.arange(-.46, .42, .115):
        for x in (-.082, 0, .082):
            for k in range(1 + int(m.z(0, 2.9))): c = farb[int(m.z(0, 3.99))]; m.stoff(*(c if isinstance(c, tuple) else (c,))); m.quader(x, y, .128 + .052 * k, .076, .108, .050)
    m.stoff('titan'); [m.stab((s * .13, -.56, .12), (s * .11, -.56, .32), .010, 6) for s in (-1, 1)]; m.quader(0, -.56, .31, .24, .04, .02, .005)
@sch('tauchroboter', anim='uboot', n=2, weit=1.4)
def _(m): m.stoff('kunststoff', '#e8b83a'); m.quader(0, 0, .02, .16, .26, .10, .035); m.stoff('volklack'); m.quader(0, -.04, .118, .10, .12, .012, .004); m.stoff('glas', '#5fd8ff'); m.kugel(0, .12, .07, (.045, .04, .040), 12); m.stoff('dunkelmetall'); [m.zyl(s * .10, y, .06, .030, .05, 12, achse='y') for s in (-1, 1) for y in (-.13, .05)]; m.stab((.05, .12, .03), (.07, .24, .0), .009, 6); m.stab((-.05, .12, .03), (-.07, .24, .0), .009, 6); m.stoff('licht'); [m.kugel(s * .055, .128, .10, .012, 7) for s in (-1, 1)]
@sch('unterwasserdrohne', anim='uboot', n=2, feuer='torpedo', weit=1.5)
def _(m): uboot(m, .58, .055, .0, ('titan', '#4a525c'), (.030, .08, .045), .04, neon='#5fd8ff', deck=False); m.stoff('titan', '#4a525c'); m.netz([(.05, .06, 0), (.20, -.04, 0), (.20, -.08, 0), (.05, -.06, 0), (-.05, .06, 0), (-.20, -.04, 0), (-.20, -.08, 0), (-.05, -.06, 0)], [(0, 1, 2, 3), (3, 2, 1, 0), (7, 6, 5, 4), (4, 5, 6, 7)])
FUS = ('keramik', '#e2e4e8')
@sch('fusionszerstoerer', feuer='plasma')
def _(m): f = tarnschiff(m, 1.18, .23, .095, FUS, '#ffb45a', (.0, .34, .14)); K = [turm(m, .38, .097, .8, 2, st=FUS, neon='#ffb45a'), turm(m, -.38, .097, .8, 2, dreh=1, st=FUS, neon='#ffb45a')]; m.stoff('glut', '#ffb45a'); m.zyl(0, -.08, .235, .022, .02, 14); return dict(tuerme=K)
@sch('plasmakreuzer', feuer='plasma')
def _(m): f = tarnschiff(m, 1.36, .28, .11, FUS, '#ffb45a', (-.04, .40, .16)); K = [turm(m, .50, .112, 1.0, 1, .16, st=FUS, neon='#ffb45a'), turm(m, .33, .135, 1.0, 1, .16, st=FUS, neon='#ffb45a'), turm(m, -.48, .112, 1.0, 1, .16, dreh=1, st=FUS, neon='#ffb45a')]; m.stoff(*FUS); m.quader(0, .33, .108, .09, .10, .03); m.stoff('plasma', '#ffb45a'); m.kugel(0, -.10, .30, .035, 12); m.stoff('titan'); ring(m, .055, .006, .30, 24, 6, .3, 0, -.10); return dict(tuerme=K)
@sch('fusionstraeger')
def _(m): z = flugdeck(m, 1.62, .54, .135, FUS, ('titan', '#5a616c'), (.2, .15), '#ffb45a'); [hjet(m, x, y, z + .012, .16) for x, y in ((-.12, -.60), (.06, -.62), (.16, -.42), (.16, -.24), (-.15, -.36), (.14, .40), (-.02, .50))]
@sch('fusions_u_boot', anim='uboot', feuer='torpedo')
def _(m): uboot(m, 1.16, .095, .0, ('titan', '#8a929c'), (.045, .15, .075), .18, neon='#ffb45a', deck=False)
@sch('fusionsfrachter')
def _(m): f = rumpf(m, 1.30, .34, .13, .05, .7, .85, .0, .0, .0, FUS, ('titan', '#3a3f48'), ('titan', '#7a828c'), 17, .004, 1.04); m.stoff('volklack'); [m.zyl(s * .085, y, .128, .062, .10, 14, .056) for s in (-1, 1) for y in (-.18, .02, .22)]; m.stoff('glut', '#ffb45a'); [m.zyl(s * .085, y, .228, .030, .008, 12) for s in (-1, 1) for y in (-.18, .02, .22)]; m.stoff(*FUS); m.quader(0, -.46, .128, .22, .16, .14, .02, .8); m.stoff('fenster'); m.quader(0, -.46, .20, .20, .145, .03, .015, .96); m.stoff('glut', '#ffb45a'); [m.zyl(s * .10, -.66, .06, .035, .02, 12, achse='y') for s in (-1, 1)]
@sch('bodeneffekt_transporter', schwebt=.05)
def _(m): m.stoff(*FUS); m.schlauch([(0, .56, .10), (0, .46, .12), (0, .10, .13), (0, -.36, .14), (0, -.58, .20)], [.02, .085, .115, .10, .02], 14, winkel=50); m.netz([(.08, .14, .10), (.40, .02, .06), (.40, -.18, .06), (.08, -.22, .10), (-.08, .14, .10), (-.40, .02, .06), (-.40, -.18, .06), (-.08, -.22, .10), (.08, 0, .13), (-.08, 0, .13)], [(3, 2, 1, 0), (0, 1, 8), (1, 2, 8), (2, 3, 8), (4, 5, 6, 7), (9, 5, 4), (9, 6, 5), (9, 7, 6)], 30); [m.quader(s * .40, -.08, .0, .025, .24, .11, .008) for s in (-1, 1)]; m.stoff('volklack'); m.netz([(0, -.40, .20), (0, -.56, .40), (0, -.66, .40), (0, -.60, .20)], [(0, 1, 2, 3), (3, 2, 1, 0)]); m.quader(0, -.61, .39, .40, .09, .010); m.stoff('fenster'); m.kugel(0, .42, .165, (.055, .06, .035), 9); m.stoff('glut', '#ffb45a'); [m.zyl(s * .16, .20 - .05, .19, .034, .02, 12, achse='y') for s in (-1, 1)]; m.stoff('titan'); [m.schlauch([(s * .16, .17, .19), (s * .16, .33, .19)], .042, 12) for s in (-1, 1)]
@sch('meeresformer', schwebt=.0)
def _(m): m.stoff(*FUS); m.dreh([(.10, -.04), (.27, .02), (.25, .08), (.10, .12), (.06, .16)], 24, winkel=40); m.stoff('volklack'); m.zyl(0, 0, .03, .272, .016, 24); k = m.gelenk(0, 0, .2, 0); m.stoff('kristall', '#5fd8c8', zeichen=6); m.stab((0, 0, .14), (0, 0, .34), .030, 8, .012); m.kn = k; m.stoff('neon', '#5fffc8'); ring(m, .12, .007, .24, 32, 6, .25); m.kn = 0; m.stoff('titan'); [m.stab((math.cos(w) * .18, math.sin(w) * .18, .06), (math.cos(w) * .36, math.sin(w) * .36, -.03), .014, 6) for w in np.arange(.4, 6.4, pi / 2)]; return dict(ringe=[k])
RAUM = ('titan', '#c4c9d2')
@sch('supraleiter_fregatte', feuer='laser')
def _(m): f = tarnschiff(m, 1.14, .23, .09, RAUM, '#a88cff', (-.04, .34, .13)); K = [turm(m, .36, .092, .85, 2, .15, st=RAUM, neon='#a88cff')]; m.stoff('neon', '#a88cff'); [ring(m, .10, .006, .10, 26, 6, pi / 2, 0, y) for y in (-.36, -.44)]; return dict(tuerme=K)
@sch('railgun_schlachtschiff', feuer='laser')
def _(m):
    f = tarnschiff(m, 1.52, .33, .12, RAUM, '#a88cff', (-.10, .40, .18)); K = []
    for y, z, d in ((.50, .122, 0), (.30, .155, 0), (-.54, .122, 1)): k = m.gelenk(0, y, z, 0); K.append(k); s = -1 if d else 1; m.kn = k; m.stoff(*RAUM); m.zyl(0, y, z, .07, .02, 16); m.quader(0, y, z + .02, .12, .13, .05, .012, .8); [m.quader(q * .017, y + s * .19, z + .032, .012, .28, .026) for q in (-1, 1)]; m.stoff('neon', '#a88cff'); m.quader(0, y + s * .19, z + .040, .014, .26, .010); m.kn = 0
    m.stoff(*RAUM); m.quader(0, .30, .116, .12, .13, .042); return dict(tuerme=K)
@sch('schwebetraeger', schwebt=.22)
def _(m): z = flugdeck(m, 1.50, .56, .12, RAUM, ('titan', '#5a5f72'), (.2, .14), '#a88cff'); m.stoff('neon', '#a88cff'); [m.zyl(sx * .16, y, -.055, .075, .02, 18) for sx in (-1, 1) for y in (-.42, 0, .42)]; m.stoff('titan'); [m.zyl(sx * .16, y, -.04, .095, .07, 18, .07) for sx in (-1, 1) for y in (-.42, 0, .42)]; [hjet(m, x, y, z + .012, .15, neon='#a88cff') for x, y in ((-.12, -.54), (.08, -.56), (.16, -.36), (-.16, -.32), (.14, .38))]
@sch('tiefseekreuzer', anim='uboot', feuer='torpedo')
def _(m): uboot(m, 1.24, .115, .0, ('titan', '#6a7288'), (.06, .20, .07), .10, neon='#a88cff', deck=False); m.stoff('glas', '#a88cff'); m.kugel(0, .56, .02, (.06, .07, .05), 12); m.stoff('titan', '#6a7288'); [m.schlauch([(s * .15, -.10, -.02), (s * .15, -.46, -.02)], [.045, .035], 10) for s in (-1, 1)]; m.stoff('neon', '#a88cff'); [m.kugel(s * .15, -.46, -.02, .030, 8) for s in (-1, 1)]
STERN = ('keramik', '#f2f3f6')
@sch('phasenfregatte', feuer='strahl')
def _(m): f = tarnschiff(m, 1.16, .24, .09, STERN, '#ffe9a8', (-.02, .36, .12), bug=1.6); m.stoff('kristall', '#cfe8ff', zeichen=6); [m.stab((s * .07, -.10 + q, .16), (s * .15, -.18 + q, .34), .018, 6, .003) for s in (-1, 1) for q in (0, .16)]; K = [turm(m, .38, .092, .8, 2, .13, st=STERN, neon='#ffe9a8')]; return dict(tuerme=K)
@sch('gravitationskreuzer', feuer='schwerkraft')
def _(m): f = tarnschiff(m, 1.40, .30, .11, STERN, '#c0d8ff', (-.16, .40, .15), bug=1.6); k = m.gelenk(0, .30, .24, 0); m.stoff('titan', '#eceef2'); [m.schlauch([(s * .05, .30, .10), (s * .12, .30, .20), (s * .07, .30, .32)], .012, 7) for s in (-1, 1)]; m.stoff('nano', '#1a1c28'); m.kugel(0, .30, .24, .050, 14); m.kn = k; m.stoff('licht', '#c0d8ff'); ring(m, .078, .005, .24, 28, 6, .5, 0, .30); m.kn = 0; K = [turm(m, -.52, .112, .9, 2, dreh=1, st=STERN, neon='#c0d8ff')]; return dict(tuerme=K, ringe=[k])
@sch('gravitationstraeger', schwebt=.26)
def _(m): z = flugdeck(m, 1.60, .60, .12, STERN, ('titan', '#8a90a0'), (.2, .15), '#ffe9a8'); k = m.gelenk(0, 0, -.02, 0); m.kn = k; m.stoff('licht', '#c0d8ff'); ring(m, .34, .012, -.05, 48, 6, .06); m.kn = 0; m.stoff('nano', '#1a1c28'); m.kugel(0, 0, -.06, (.16, .16, .05), 18); [sjet(m, x, y, z + .012, .15) for x, y in ((-.14, -.58), (.08, -.60), (.18, -.40), (-.18, -.36), (.16, .40))]; return dict(ringe=[k])
@sch('phasen_u_boot', anim='uboot', feuer='torpedo')
def _(m): uboot(m, 1.18, .095, .0, ('keramik', '#d8dce8'), (.045, .16, .07), .14, neon='#ffe9a8', deck=False); m.stoff('kristall', '#cfe8ff', zeichen=6); [m.stab((s * .06, -.10, .05), (s * .16, -.24, .12), .020, 6, .003) for s in (-1, 1)]
# ---------- Luft: Knochen 0 Rumpf, 1.. Schrauben ----------
def flug(name, n=1, feuer=None, art='jet', weit=1.6, h=.55, anim='flug', **d): return sch(name, n, anim, feuer, weit, art=art, schwebt=h, **d)
def fluegel(m, y, z, sp, t1, t2, pf=0, v=0, d=.012, st=None, x0=.03):
    if st: m.stoff(*st)
    for s in (-1, 1): V = [(s * x0, y + t1 / 2, z), (s * sp, y - pf + t2 / 2, z + v), (s * sp, y - pf - t2 / 2, z + v), (s * x0, y - t1 / 2, z)]; W = V + [(a, b * 1, c + d) for a, b, c in V]; F = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]; W[5] = (W[5][0], W[5][1], W[5][2] - d * .5); W[6] = (W[6][0], W[6][1], W[6][2] - d * .5); m.netz(W, F if s > 0 else [f[::-1] for f in F], 30)
def schraube(m, x, y, z, r, n=3, st='dunkelmetall', achse='y'):
    k = m.gelenk(x, y, z, 0); m.kn = k; m.stoff(st)
    for i in range(n):
        w = 2 * pi * i / n
        if achse == 'y': m.netz([(x + math.cos(w - .1) * r * .1, y, z + math.sin(w - .1) * r * .1), (x + math.cos(w - .10) * r, y, z + math.sin(w - .10) * r), (x + math.cos(w + .10) * r, y + .004, z + math.sin(w + .10) * r), (x + math.cos(w + .5) * r * .1, y + .004, z + math.sin(w + .5) * r * .1)], [(0, 1, 2, 3), (3, 2, 1, 0)])
        else: m.netz([(x + math.cos(w - .3) * r * .08, y + math.sin(w - .3) * r * .08, z), (x + math.cos(w - .045) * r, y + math.sin(w - .045) * r, z), (x + math.cos(w + .045) * r, y + math.sin(w + .045) * r, z + .004), (x + math.cos(w + .3) * r * .08, y + math.sin(w + .3) * r * .08, z + .004)], [(0, 1, 2, 3), (3, 2, 1, 0)])
    m.kugel(x, y, z, r * .10, 7); m.kn = 0; return k
@flug('ballonaufklaerer', art='ballon', h=.42)
def _(m):
    n = 14; m.stoff('volk'); V = [(0, .50), (.10, .485), (.19, .43), (.22, .34), (.19, .24), (.10, .14), (.05, .10)][::-1]
    for i in range(n): m.stoff('volk' if i % 2 else 'leinen'); w0, w1 = 2 * pi * i / n, 2 * pi * (i + 1) / n; P = [(math.cos(w) * r, math.sin(w) * r, z) for r, z in V for w in (w0, w1)]; m.netz(P, [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(len(V) - 1)], 80)
    m.stoff('holz', '#a07a48'); m.quader(0, 0, -.04, .10, .10, .06, 0, 1.1); [tau(m, (sx * .05, sy * .05, .02), (sx * .035, sy * .035, .11)) for sx in (-1, 1) for sy in (-1, 1)]; m.stoff('erde', '#b8a070'); [m.kugel(math.cos(w) * .062, math.sin(w) * .062, -.02, .014, 6) for w in (0, 1.57, 3.14, 4.71)]; m.stoff('glut'); m.kugel(0, 0, .075, .012, 6); leute_an_deck(m, [(.0, .0, -.035, .6)], 0, dict(tunika=('volk',), hose=DUNKEL), 'zylinder', .5); return dict(leute=1)
@flug('doppeldecker', 2, 'salve', 'prop')
def _(m):
    m.stoff('volk'); m.schlauch([(0, .20, .0), (0, .10, .0), (0, -.10, .0), (0, -.32, .02)], [.035, .044, .038, .010], 10, winkel=40); m.stoff('metall'); m.schlauch([(0, .17, 0), (0, .215, 0)], [.045, .036], 12); L_ = ('leinen', '#e8dcc0'); fluegel(m, .09, -.035, .36, .11, .10, .0, .0, .008, L_, .0); fluegel(m, .11, .075, .38, .11, .10, .0, .0, .008, L_, .0); m.stoff('volk'); [m.quader(s * .30, .11, .083, .07, .105, .002) for s in (-1, 1)]; m.stoff('holz'); [m.stab((s * x, .10 + q, -.03), (s * x, .11 + q, .078), .004, 4) for s in (-1, 1) for x in (.10, .28) for q in (-.03, .03)]; fluegel(m, -.29, .02, .12, .07, .06, 0, 0, .006, L_, 0); m.stoff('volk'); m.quader(0, -.31, .02, .006, .07, .075, 0, 1, .8); m.stoff('gummi'); [m.kugel(s * .05, .12, -.09, (.008, .026, .026), 8) for s in (-1, 1)]; m.stoff('holz'); [m.stab((s * .05, .12, -.09), (s * .03, .10, -.03), .004, 4) for s in (-1, 1)]
    k = schraube(m, 0, .222, 0, .085, 2, 'holz'); leute_an_deck(m, [(0, -.02, -.11, 0)], 0, dict(tunika=('leder', '#6a4426'), hose=L_), ('leder'), .52); return dict(schrauben=[[k, 'z']], leute=1)
@flug('jagdflugzeug', 2, 'salve', 'prop')
def _(m): S = ('eisen', '#7d8a72'); m.stoff(*S); m.schlauch([(0, .27, 0), (0, .22, 0), (0, .06, .004), (0, -.12, .004), (0, -.36, .02)], [.022, .040, .048, .040, .010], 12, winkel=60); fluegel(m, .06, -.022, .40, .15, .07, .02, .03, .014, S, .0); fluegel(m, -.31, .02, .14, .07, .05, .01, 0, .008, S, 0); m.quader(0, -.33, .02, .008, .08, .085, 0, 1, .6); m.stoff('volklack'); [m.quader(s * .27, .05, .020, .06, .05, .003) for s in (-1, 1)]; m.schlauch([(0, -.22, .010), (0, -.26, .013)], [.027, .023], 12, False); m.schlauch([(0, .27, 0), (0, .31, 0)], [.024, .004], 10); m.stoff('glas'); m.kugel(0, .01, .045, (.024, .06, .026), 9); k = schraube(m, 0, .285, 0, .10, 3); return dict(schrauben=[[k, 'z']])
@flug('bomber', 1, 'bombe', 'prop')
def _(m):
    S = ('eisen', '#8a9470'); m.stoff(*S); m.schlauch([(0, .40, 0), (0, .34, 0), (0, .16, .004), (0, -.16, .004), (0, -.52, .03)], [.030, .056, .064, .056, .014], 14, winkel=60); fluegel(m, .08, .0, .66, .19, .09, .03, .04, .018, S, .0); fluegel(m, -.47, .035, .22, .10, .07, .01, 0, .010, S, 0); m.stoff('volklack'); m.quader(0, -.49, .03, .010, .12, .15, 0, 1, .6); [m.quader(s * .50, .06, .045, .08, .07, .003) for s in (-1, 1)]; m.stoff('glas'); m.kugel(0, .36, .0, (.045, .06, .045), 10); m.kugel(0, .22, .055, (.032, .07, .028), 9); m.kugel(0, -.06, .062, (.028, .03, .024), 9); K = []
    for x in (.18, -.18, .36, -.36): z = .012 + abs(x) * .05; m.stoff(*S); m.schlauch([(x, .22, z), (x, .16, z), (x, .02, z)], [.026, .032, .014], 10); K.append([schraube(m, x, .228, z, .075, 3), 'z'])
    return dict(schrauben=K)
def m_stuka(m):
    S = ('eisen', '#6a7280'); m.stoff(*S); m.schlauch([(0, .28, 0), (0, .22, 0), (0, .06, .006), (0, -.12, .006), (0, -.40, .02)], [.026, .044, .052, .042, .010], 12, winkel=60)
    for s in (-1, 1): V = [(s * .02, .13, -.015), (s * .13, .12, -.055), (s * .42, .05, .03), (s * .42, -.02, .03), (s * .13, -.05, -.055), (s * .02, -.05, -.015)]; W = V + [(a, b, c + .013) for a, b, c in V]; F = [(0, 1, 4, 5), (1, 2, 3, 4), (6, 11, 10, 7), (7, 10, 9, 8), (0, 6, 7, 1), (1, 7, 8, 2), (2, 8, 9, 3), (3, 9, 10, 4), (4, 10, 11, 5)]; m.stoff(*S); m.netz(W, [f[::-1] for f in F] if s > 0 else F, 30); m.stoff('volklack'); m.quader(s * .33, .015, .018, .05, .045, .014); m.stoff(*S); m.schlauch([(s * .13, .08, -.05), (s * .13, .07, -.12)], [.018, .022], 8); m.stoff('gummi'); m.kugel(s * .13, .07, -.135, (.010, .022, .022), 8)
    fluegel(m, -.35, .02, .15, .07, .06, .01, 0, .008, S, 0); m.stoff('volklack'); m.quader(0, -.37, .02, .008, .09, .09, 0, 1, .6); m.stoff('glas'); m.kugel(0, .0, .050, (.026, .10, .030), 9); m.stoff('dunkelmetall'); m.schlauch([(0, .12, -.075), (0, .08, -.075), (0, -.04, -.07)], [.010, .024, .008], 8); return dict(schrauben=[[schraube(m, 0, .29, 0, .10, 3), 'z']])
flug('sturzkampfbomber', 2, 'bombe', 'prop')(m_stuka)
@flug('fernaufklaerer', 1, None, 'prop')
def _(m):
    S = ('eisen', '#8fa0ac'); K = []; m.stoff(*S)
    for x in (-.14, .14): m.stoff(*S); m.schlauch([(x, .20, 0), (x, .14, 0), (x, -.10, .004), (x, -.42, .02)], [.022, .034, .026, .010], 10); K.append([schraube(m, x, .212, 0, .08, 3), 'z']); m.stoff('volklack'); m.quader(x, -.41, .01, .008, .08, .10, 0, 1, .7)
    m.stoff(*S); m.schlauch([(0, .24, .01), (0, .10, .012), (0, -.12, .012)], [.012, .044, .010], 10); fluegel(m, .04, .0, .54, .14, .06, .02, .03, .014, S, 0); m.stoff(*S); m.quader(0, -.42, .03, .28, .06, .008); m.stoff('glas'); m.kugel(0, .08, .045, (.028, .06, .026), 9); m.stoff('volklack'); [m.quader(s * .42, .03, .030, .07, .05, .003) for s in (-1, 1)]; return dict(schrauben=K)
def heli(m, S=('eisen', '#5d6648'), L=.50, r=.22, waffen_=True, tarn=False, neon=None):
    m.stoff(*S); m.schlauch([(0, .24, -.03), (0, .18, -.01), (0, .04, .0), (0, -.10, .01), (0, -.20, .02), (0, -.44, .05)], [.012, .046, .066, .056, .022, .012], 10 if not tarn else 6, winkel=60 if not tarn else 20); m.stoff('fenster'); m.kugel(0, .15, .020, (.044, .075, .036), 9); m.stoff(*S); m.quader(0, -.01, .055, .06, .16, .035, .01, .8); m.stoff('volklack'); m.quader(0, -.45, .04, .008, .06, .11, 0, 1, .6); m.quader(0, -.12, .035, .072, .05, .035, .008)
    if waffen_: m.stoff(*S); m.quader(0, .0, -.02, .28, .05, .010); m.stoff('dunkelmetall'); [m.schlauch([(s * x, .05, -.035), (s * x, -.06, -.035)], .017, 8) for s in (-1, 1) for x in (.085, .13)]; m.stab((0, .20, -.05), (0, .28, -.055), .005, 5)
    m.stoff('dunkelmetall'); [m.stab((s * .06, -.14, -.10), (s * .06, .14, -.10), .005, 5) for s in (-1, 1)] if not tarn else None; [m.stab((s * .06, y, -.10), (s * .03, y, -.05), .004, 4) for s in (-1, 1) for y in (-.07, .08)] if not tarn else None; m.zyl(0, -.01, .085, .010, .03, 7); k = schraube(m, 0, -.01, .115, r * 1.5, 4, achse='z'); k2 = schraube(m, .014, -.46, .10, .055, 3, achse='x_') if False else None; return dict(schrauben=[[k, 'y']])
@flug('kampfhubschrauber', 2, 'raketen', 'heli', h=.38)
def _(m): return heli(m)
@flug('tarnhubschrauber', 2, 'raketen', 'heli', h=.38)
def _(m): return heli(m, ('titan', '#3f454d'), tarn=True)
def jetf(m, S, L=.40, sp=.30, pf=.16, r=.036, leit=2, neon='#ff9a4a', canard=False, bomben=False):
    m.stoff(*S); m.schlauch([(0, L * .75, -.002), (0, L * .48, .0), (0, L * .10, .004), (0, -L * .55, .004), (0, -L * .80, .004)], [.004, r * .72, r, r * 1.05, r * .8], 12, flach=.85, winkel=60); [m.schlauch([(s * r * .95, L * .16, -.004), (s * r * 1.05, -L * .70, -.002)], [r * .55, r * .62], 8, winkel=50) for s in (-1, 1)]; fluegel(m, -.02, .0, sp, L * .62, L * .16, pf, .0, .009, S, .02); fluegel(m, -L * .66, .0, sp * .56, L * .26, L * .10, pf * .5, .0, .007, S, .02); m.stoff('volklack')
    for s in ((-1, 1) if leit == 2 else (0,)): m.netz([(s * .035, -L * .38, .02), (s * .062, -L * .66, .115), (s * .062, -L * .80, .115), (s * .038, -L * .76, .02)], [(0, 1, 2, 3), (3, 2, 1, 0)])
    [m.quader(s * sp * .72, -pf * .75 - .02, .009, .045, .045, .003) for s in (-1, 1)]; m.stoff('fenster', '#8a6a2a'); m.kugel(0, L * .36, .030, (.020, .062, .022), 9); m.stoff('neon', neon); [m.kugel(s * .022, -L * .80, .002, (.018, .012, .018), 8) for s in (-1, 1)]
    if bomben: m.stoff('kunststoff', '#e8e8e4'); [m.schlauch([(s * sp * .5, .06, -.022), (s * sp * .5, -.10, -.022)], [.006, .007], 6) for s in (-1, 1)]
@flug('duesenjaeger', 2, 'rakete', 'jet')
def _(m): jetf(m, ('eisen', '#9aa4ae'), bomben=True)
@flug('tarnkappenbomber', 1, 'bombe', 'jet')
def _(m): S = ('titan', '#3a3f47'); m.stoff(*S); P = [(0, .26, 0), (.56, -.16, .0), (.50, -.26, 0), (.30, -.14, 0), (.16, -.28, 0), (0, -.16, 0), (-.16, -.28, 0), (-.30, -.14, 0), (-.50, -.26, 0), (-.56, -.16, 0)]; V = P + [(0, .02, .075), (.16, -.06, .035), (-.16, -.06, .035), (0, .0, -.04)]; F = [(0, 1, 11), (1, 2, 11), (2, 3, 11), (3, 4, 11), (4, 5, 10), (4, 10, 11), (0, 11, 10), (5, 6, 10), (6, 12, 10), (6, 7, 12), (7, 8, 12), (8, 9, 12), (9, 0, 12), (0, 10, 12)]; m.netz(V, [f[::-1] if False else f for f in F], 25); m.netz(V, [(13, b, a) for a, b in zip(range(10), list(range(1, 10)) + [0])], 25); m.stoff('fenster', '#8a6a2a'); m.kugel(0, .12, .050, (.045, .035, .016), 9); m.stoff('volklack'); [m.quader(s * .36, -.13, .016, .06, .05, .004) for s in (-1, 1)]
@flug('drohnenjaeger', 3, 'rakete', 'jet', weit=1.7)
def _(m): drohne(m, .46, ('titan', '#5f6670'))
@flug('angriffsdrohne', 2, 'rakete', 'jet')
def _(m): S = ('titan', '#6d7682'); m.stoff(*S); m.schlauch([(0, .26, .0), (0, .20, .012), (0, .04, .004), (0, -.26, .0)], [.020, .036, .028, .016], 10); fluegel(m, .0, .008, .52, .08, .05, .02, .03, .009, S, 0); [m.netz([(s * .01, -.20, .01), (s * .10, -.27, .09), (s * .10, -.31, .09), (s * .01, -.27, .01)], [(0, 1, 2, 3), (3, 2, 1, 0)]) for s in (-1, 1)]; m.stoff('volklack'); [m.quader(s * .40, -.012, .032, .07, .045, .003) for s in (-1, 1)]; m.stoff('neon'); m.kugel(0, .22, -.026, .014, 8); m.stoff('kunststoff'); [m.schlauch([(s * .16, .07, -.018), (s * .16, -.04, -.018)], .008, 6) for s in (-1, 1)]; k = schraube(m, 0, -.27, 0, .06, 3); return dict(schrauben=[[k, 'z']])
def quadro(m, gr, S=('titan', '#5f6670'), neon='#5fd8ff', last=None, eltern=0, xyz=(0, 0, 0)):
    x, y, z = xyz; K = []
    for sx in (-1, 1):
        for sy in (-1, 1): m.kn = eltern; m.stoff(*S); m.stab((x, y, z), (x + sx * gr, y + sy * gr, z + gr * .1), gr * .10, 5); m.stoff('neon', neon); m.kugel(x + sx * gr, y + sy * gr, z + gr * .02, gr * .12, 6); k = schraube(m, x + sx * gr, y + sy * gr, z + gr * .22, gr * .72, 2, achse='z'); m.gelenke[k] = (eltern, m.gelenke[k][1]); K.append([k, 'y'])
    m.kn = eltern; m.stoff(*S); m.kugel(x, y, z, (gr * .42, gr * .60, gr * .26), 9); m.stoff('volklack'); m.kugel(x, y, z + gr * .10, (gr * .30, gr * .44, gr * .22), 9); m.stoff('neon', neon); m.kugel(x, y + gr * .52, z, gr * .12, 7)
    if last: last(m, x, y, z)
    m.kn = 0; return K
@flug('drohnenschwarm', 1, 'laser', 'schwarm', h=.34)
def _(m): Q = []; K = []; P = [(m.z(-.34, .34), m.z(-.30, .30), m.z(-.08, .16)) for _ in range(7)]; g = [m.gelenk(*p, 0) for p in P]; [K.extend(quadro(m, .050, eltern=a, xyz=p)) for a, p in zip(g, P)]; return dict(schrauben=K, einzeln=g)
@flug('aufklaerungsdrohne', 1, None, 'heli', h=.42)
def _(m): return dict(schrauben=quadro(m, .13))
@flug('medi_drohne', 2, None, 'heli', h=.34)
def _(m):
    def last(m, x, y, z): m.stoff('kunststoff', '#f2f2ee'); m.quader(x, y, z - .10, .10, .12, .07, .01); m.stoff('stoff', '#d02a2a'); m.quader(x, y, z - .029, .014, .06, .003); m.quader(x, y, z - .029, .05, .014, .003)
    return dict(schrauben=quadro(m, .11, ('kunststoff', '#e8ecee'), last=last))
@flug('lieferdrohnen', 3, None, 'heli', h=.36, weit=1.5)
def _(m):
    def last(m, x, y, z): m.stoff('holz', '#c09a62'); m.quader(x, y, z - .13, .11, .11, .09, .004); m.stoff('volk'); m.quader(x, y, z - .13, .112, .02, .092)
    return dict(schrauben=quadro(m, .105, last=last))
@flug('kipprotor', 1, 'salve', 'heli', h=.42)
def _(m): S = ('titan', '#5f6670'); m.stoff(*S); m.schlauch([(0, .30, 0), (0, .22, .0), (0, .0, .0), (0, -.18, .01), (0, -.34, .05)], [.02, .055, .066, .055, .014], 10); fluegel(m, .02, .055, .32, .10, .09, 0, 0, .014, S, 0); [m.schlauch([(s * .32, .07, .03), (s * .32, .0, .12)], [.026, .024], 8) for s in (-1, 1)]; m.stoff('fenster'); m.kugel(0, .21, .022, (.044, .06, .032), 9); m.stoff('volklack'); m.quader(0, -.33, .05, .20, .05, .010); [m.quader(s * .10, -.33, .02, .008, .07, .10) for s in (-1, 1)]; K = [[schraube(m, s * .32, .01, .13, .19, 3, achse='z'), 'y'] for s in (-1, 1)]; return dict(schrauben=K)
@flug('hyperschalljaeger', 2, 'plasma', 'jet')
def _(m): hjet(m, 0, 0, 0, .72)
@flug('hyperschallbomber', 1, 'bombe', 'jet')
def _(m): hjet(m, 0, 0, 0, 1.12, ('keramik', '#c8ccd4')); m.stoff('volklack'); m.quader(0, -.05, .085, .06, .22, .02, .006)
@flug('hoehenluftschiff', 1, None, 'ballon', h=.62)
def _(m): m.stoff('keramik', '#e8eaee'); t = np.linspace(-1, 1, 13); m.schlauch([(0, x * .46, .14) for x in t], [.15 * max(.03, (1 - abs(x)**2.6)**.6) for x in t], 18, winkel=70); m.stoff('volklack'); m.schlauch([(0, x * .46, .14) for x in (-.10, .10)], .1525, 18, False); m.stoff('solar'); m.quader(0, .0, .285, .10, .46, .006); m.stoff('keramik', '#e8eaee'); [m.quader(sx * .10, -.38, .135, .14, .10, .008) for sx in (-1, 1)]; m.quader(0, -.38, .14, .008, .10, .17); m.stoff('titan'); m.quader(0, .06, -.045, .06, .18, .045, .012); m.stoff('neon', '#ffb45a'); m.quader(0, .06, -.030, .062, .16, .010); K = [[schraube(m, s * .15, -.05, .06, .05, 3), 'z'] for s in (-1, 1)]; return dict(schrauben=K)
def xf(m, gr, S, neon):
    with m.bei(s_=gr): m.stoff(*S); m.schlauch([(0, .56, 0), (0, .30, .0), (0, -.10, .01), (0, -.40, .01)], [.025, .065, .10, .085], 8, winkel=30); [m.netz([(sx * .07, .10, sz * .02), (sx * .46, -.06, sz * .13), (sx * .46, -.24, sz * .13), (sx * .07, -.36, sz * .02)], [(0, 1, 2, 3), (3, 2, 1, 0)]) for sx in (-1, 1) for sz in (-1, 1)]; [m.schlauch([(sx * .46, .22, sz * .13), (sx * .46, -.24, sz * .13)], [.010, .022], 6) for sx in (-1, 1) for sz in (-1, 1)]; m.stoff('volklack'); m.quader(0, .02, .085, .07, .24, .03, .01); [m.quader(sx * .30, -.10, sz * .087 - .004, .06, .16, .010) for sx in (-1, 1) for sz in (-1, 1)]; m.stoff('fenster', '#8a6a2a'); m.kugel(0, .22, .055, (.04, .11, .04), 9); m.stoff('neon', neon); [m.kugel(sx * .05, -.41, .01, .045, 9) for sx in (-1, 1)]
@flug('raumjaeger', 2, 'laser', 'raum', h=.45)
def _(m): xf(m, .62, RAUM, '#a88cff')
@flug('orbitalbomber', 1, 'bombe', 'raum', h=.5)
def _(m): m.stoff(*RAUM); m.schlauch([(0, .44, 0), (0, .30, .0), (0, -.30, .02), (0, -.42, .02)], [.02, .085, .12, .10], 8, winkel=30); fluegel(m, -.10, .0, .50, .42, .16, .20, .02, .016, RAUM, .05); m.stoff('volklack'); m.quader(0, -.10, .125, .08, .30, .02, .006); [m.quader(s * .48, -.36, .02, .012, .16, .12, 0, 1, .6) for s in (-1, 1)]; m.stoff('fenster', '#8a6a2a'); m.kugel(0, .28, .060, (.05, .07, .035), 9); m.stoff('neon', '#a88cff'); [m.kugel(x, -.43, .02, .036, 9) for x in (-.07, 0, .07)]; m.stoff('dunkelmetall'); m.quader(0, -.06, -.125, .10, .26, .03, .006)
@flug('raumfrachter', 1, None, 'raum', h=.4)
def _(m): m.stoff(*RAUM); m.quader(0, .34, -.05, .17, .16, .12, .03, .85); m.stab((0, .30, .0), (0, -.36, .0), .022, 8); m.stoff('fenster'); m.quader(0, .38, .015, .15, .09, .035, .01, .9); farb = ['volklack', ('kunststoff', '#e8eaec'), ('titan', '#6a717c'), ('kunststoff', '#c89a4a')]; [(m.stoff(*(c if isinstance(c, tuple) else (c,))), m.quader(sx * .075, y, sz * .062 - .028, .085, .13, .056, .006)) for i, (sx, y, sz) in enumerate((a, b, c_) for a in (-1, 1) for b in (.17, .02, -.13) for c_ in (-1, 1)) for c in [farb[(i * 7) % 4]]]; m.stoff('titan'); m.quader(0, -.34, -.07, .24, .14, .14, .02); m.stoff('neon', '#a88cff'); [m.zyl(s * .06, -.425, q, .035, .02, 12, achse='y') for s in (-1, 1) for q in (-.03, .035)]
@flug('orbitalfaehre', 1, None, 'raum', h=.4)
def _(m): m.stoff('weiss'); m.schlauch([(0, .42, -.02), (0, .30, .0), (0, .12, .01), (0, -.36, .01)], [.018, .070, .088, .088], 12, winkel=60); fluegel(m, -.14, -.05, .34, .46, .16, .16, .0, .016, ('weiss',), .05); m.stoff('volklack'); m.netz([(0, -.18, .09), (0, -.36, .26), (0, -.44, .26), (0, -.38, .09)], [(0, 1, 2, 3), (3, 2, 1, 0)]); [m.quader(s * .22, -.20, -.033, .07, .12, .004) for s in (-1, 1)]; m.stoff('fenster'); m.kugel(0, .29, .042, (.045, .04, .025), 9); m.stoff('kohle'); m.quader(0, -.02, -.085, .12, .64, .02, .01); m.stoff('neon', '#a88cff'); [m.kugel(x, -.38, z, .032, 9) for x, z in ((-.04, -.02), (.04, -.02), (0, .045))]
def sonde(m, S, neon, stil=0):
    m.stoff('gold' if not stil else 'keramik'); m.quader(0, 0, -.06, .12, .12, .12, .02) if not stil else m.kugel(0, 0, 0, .085, 14); m.stoff('solar' if not stil else 'kristall', *([] if not stil else ['#cfe8ff']), zeichen=None if not stil else 6)
    if not stil: [m.quader(s * .22, 0, -.004, .28, .13, .008) for s in (-1, 1)]; m.stoff('metall'); [m.quader(s * (.10 + .07 * i), 0, -.006, .004, .13, .012) for s in (-1, 1) for i in range(5)]; m.stoff('weiss'); m.dreh([]) if False else m.kugel(0, 0, .09, (.09, .09, .035), 16, -90, 0); m.stoff('volklack'); m.quader(0, .062, -.03, .07, .004, .06); m.stoff('metall'); m.stab((0, 0, .06), (0, 0, .17), .004, 5); m.stoff('neon', neon); m.kugel(0, 0, .175, .012, 7)
    else: [m.stab((math.cos(w) * .07, math.sin(w) * .07, 0), (math.cos(w) * .24, math.sin(w) * .24, .06 * (1 if i % 2 else -1)), .020, 6, .002) for i, w in enumerate(np.arange(0, 6.2, pi / 3))]; m.stoff('volklack'); m.zyl(0, 0, -.010, .088, .020, 18); m.stoff('licht', neon); m.kugel(0, .06, .03, .03, 9)
@flug('raumsonde', 1, None, 'sonde', h=.42)
def _(m): sonde(m, None, '#a88cff')
@flug('sternensonde', 1, None, 'sonde', h=.42)
def _(m): sonde(m, None, '#ffe9a8', 1); k = m.gelenk(0, 0, 0, 0); m.kn = k; m.stoff('licht', '#ffe9a8'); ring(m, .17, .005, 0, 36, 6, .4); m.kn = 0; return dict(ringe=[k])
@flug('medidrohnen', 3, None, 'heli', h=.34, weit=1.4)
def _(m): m.stoff('keramik'); m.kugel(0, 0, 0, (.075, .085, .055), 14); m.stoff('volklack'); m.zyl(0, 0, -.008, .080, .014, 18); m.stoff('neon', '#6affa8'); m.quader(0, .078, .012, .012, .010, .040); m.quader(0, .078, .026, .040, .010, .012); [m.kugel(s * .10, 0, -.01, (.020, .030, .014), 8) for s in (-1, 1)]; m.stoff('titan'); [m.stab((s * .06, 0, 0), (s * .10, 0, -.005), .008, 5) for s in (-1, 1)]; [m.stab((s * .03, .05, -.04), (s * .04, .09, -.10), .006, 5) for s in (-1, 1)]
@flug('sternenjaeger', 2, 'strahl', 'raum', h=.45)
def _(m): sjet(m, 0, 0, 0, .74)
@flug('sternenbomber', 1, 'bombe', 'raum', h=.5)
def _(m): sjet(m, 0, 0, 0, 1.15); m.stoff('nano', '#1a1c28'); m.kugel(0, -.10, -.06, (.08, .10, .06), 12); m.stoff('licht', '#ffe9a8'); ring(m, .11, .005, -.06, 28, 6, 0, 0, -.10)
@flug('sternenfrachter', 1, None, 'raum', h=.4)
def _(m): m.stoff(*STERN); m.schlauch([(0, .46, 0), (0, .34, .0), (0, .18, .0), (0, -.38, .0), (0, -.46, .0)], [.03, .08, .05, .05, .09], 12, winkel=50); m.stoff('volklack'); [m.kugel(math.cos(w) * .12, y, math.sin(w) * .12, (.058, .075, .058), 10) for y in (.08, -.12, -.30) for w in (.5, 2.64, 4.71)]; m.stoff('licht', '#ffe9a8'); m.kugel(0, -.47, 0, .07, 12); m.stoff('fenster'); m.kugel(0, .35, .045, (.05, .06, .04), 9); k = m.gelenk(0, -.02, 0, 0); m.kn = k; m.stoff('titan', '#eceef2'); 
@flug('sternenfaehre', 1, None, 'raum', h=.4)
def _(m): m.stoff(*STERN); m.kugel(0, 0, 0, (.20, .34, .085), 20); m.stoff('volklack'); m.kugel(0, -.04, .045, (.12, .20, .065), 14); m.stoff('fenster'); m.kugel(0, .16, .050, (.08, .10, .040), 12); m.stoff('kristall', '#cfe8ff', zeichen=6); [m.stab((s * .16, -.10, 0), (s * .34, -.34, .05), .026, 6, .003) for s in (-1, 1)]; m.stoff('licht', '#ffe9a8'); m.kugel(0, -.33, 0, (.09, .04, .035), 10)
# ---------- Raketen auf Startfahrzeugen; Knochen "rakete" hebt ab ----------
def rakete(m, L, r, y, z, st, spitze='volklack', kn=0, neon=None, flossen=True, w=.35, x=0):
    m.kn = kn; c, s = math.cos(w), math.sin(w); P = lambda t: (x, y + c * t, z + s * t); m.stoff(*st); m.stab(P(0), P(L * .78), r, 12); m.stoff(spitze); m.schlauch([P(L * .78), P(L * .88), P(L)], [r, r * .72, r * .08], 12); m.stab(P(L * .30), P(L * .36), r * 1.03, 12); 
    if flossen: m.stoff('dunkelmetall'); [m.netz([P(.0), tuple(np.array(P(-.0)) + np.array((math.cos(q) * r * 2.6, -s * math.sin(q) * r * 2.6, c * math.sin(q) * r * 2.6))), tuple(np.array(P(L * .10)) + np.array((math.cos(q) * r * 2.4, -s * math.sin(q) * r * 2.4, c * math.sin(q) * r * 2.4))), P(L * .22)], [(0, 1, 2, 3), (3, 2, 1, 0)]) for q in (pi / 4, 3 * pi / 4, 5 * pi / 4, 7 * pi / 4)]
    if neon: m.stoff('neon', neon); m.stab(P(-.01), P(.005), r * .8, 10); m.stab(P(L * .5), P(L * .52), r * 1.04, 12)
    m.kn = 0
def startwagen(m, f, L=.44, rake=None, neon=None, schwebt=False):
    w0 = m.gelenk(0, 0, .06, 0); k = m.gelenk(0, 0, .12, 0); m.kn = w0; m.stoff(*f); m.quader(0, 0, .055, .16, L, .035, .006); m.quader(0, L * .42, .075, .16, L * .20, .085, .012, .92); m.stoff('fenster'); m.quader(0, L * .43, .118, .155, L * .19, .030, 0, .97); m.stoff('volklack'); m.quader(0, L * .34, .162 - .004, .10, .04, .004); m.stoff('dunkelmetall'); [m.stab((s * .05, -L * .30, .09), (s * .03, .0, .17), .008, 6) for s in (-1, 1)]; m.kn = 0
    if not schwebt: raeder(m, [(s * .078, y) for y in np.linspace(L * .38, -L * .40, 4) for s in (1, -1)], .036, .03, w0)
    elif neon: m.kn = w0; m.stoff('neon', neon); [m.quader(s * .06, 0, .030, .04, L * .9, .012, .004) for s in (-1, 1)]; m.kn = 0
    return k
OLIV = ('eisen', '#6d7258')
def rakw_(name, f, L, r, st, sp, n=1, neon=None, w=.35, schwebt=False, wagen=.44, feuer='rakete', **k):
    def bau(m): g = startwagen(m, f, wagen, neon=neon, schwebt=schwebt); rakete(m, L, r, -wagen * .48, .13, st, sp, g, neon, w=w); return dict(rakete=g, raeder=0 if schwebt else 8)
    sch(name, n, 'rakete', feuer, **({'schwebt': .05} if schwebt else {}))(bau)
rakw_('marschflugkoerper', OLIV, .40, .024, ('eisen', '#c8ccc8'), 'volklack'); rakw_('lenkrakete', ('eisen', '#7d7456'), .50, .030, ('kunststoff', '#e8e8e2'), 'volklack', wagen=.50); rakw_('atomwaffe', ('eisen', '#5d6648'), .74, .056, ('kunststoff', '#dcdcd4'), 'volklack', w=.42, wagen=.66, feuer='atom'); rakw_('hyperschallrakete', FUS, .56, .030, ('keramik', '#d8dade'), 'volklack', neon='#ffb45a', wagen=.52, schwebt=True); rakw_('antimaterie_rakete', STERN, .60, .036, ('keramik',), 'volklack', neon='#ffe9a8', wagen=.54, schwebt=True, feuer='strahl')
@sch('kinetischer_stab', anim='sonde', feuer='laser', schwebt=.55)
def _(m): m.stoff('titan'); m.quader(0, 0, .06, .14, .14, .10, .02); m.stoff('solar'); [m.quader(s * .24, 0, .105, .30, .12, .008) for s in (-1, 1)]; m.stoff('volklack'); m.zyl(0, 0, .158, .05, .012, 14); g = m.gelenk(0, 0, 0, 0); m.kn = g; m.stoff('stahl'); [m.stab((x, y, .06), (x, y, -.26), .014, 8, .010) for x, y in ((-.035, -.035), (.035, -.035), (-.035, .035), (.035, .035))]; m.stoff('neon', '#a88cff'); m.quader(0, 0, .03, .11, .11, .010); m.kn = 0; return dict(rakete=g)
# Panzergrenadiere: Schützenpanzer mit Trupp; Magnetfrachtzug
pz('panzergrenadier', n=1, L=.36, B=.21, H=.085, turm=(.10, .10, .045), rohr=.14, rd=.007, f='#6d7258', stil='kasten', schuerze=True, feuer='salve')
m = Form().saat(3)
with m.bei(s_=HOCH): b = mensch(m, haut=1, tunika=TARN, hose=TARN); kopf(m, b, 'modern', 1); waffe(m, b, 'mp'); [panzerung(m, b, q) for q in ('weste', 'schaerpe')]
modell('e_panzergrenadier_f', m, 'mensch', art='gewehr', gr=HOCH); U['panzergrenadier'] = dict(fig=[['e_panzergrenadier_0', -.04, 0], ['e_panzergrenadier_f', .20, .10], ['e_panzergrenadier_f', .22, -.12], ['e_panzergrenadier_f', -.26, .06]], anim='mix', feuer='salve')
def zugteil(m, kopf_):
    m.stoff(*FUS); m.schlauch([(0, .24, .055), (0, .17, .09), (0, .06, .10), (0, -.20, .10)] if kopf_ else [(0, .19, .10), (0, -.19, .10)], [.02, .065, .078, .078] if kopf_ else [.078, .078], 14, winkel=50); m.stoff('volklack'); m.schlauch([(0, .02, .10), (0, -.16, .10)], .0795, 14, False) if not kopf_ else m.schlauch([(0, -.08, .10), (0, -.12, .10)], .0795, 14, False); m.stoff('fenster'); m.kugel(0, .13, .125, (.045, .07, .035), 9) if kopf_ else None; m.stoff('neon', '#ffb45a'); m.quader(0, 0, .012, .07, .36, .012, .004)
for kk in (0, 1): m = Form(); m.gelenk(0, 0, 0, -1); zugteil(m, kk == 0); modell(f'e_magnetfrachtzug_{kk}', m, 'schwebe', schwebt=.03)
U['magnetfrachtzug'] = dict(fig=[['e_magnetfrachtzug_0', 0, .42], ['e_magnetfrachtzug_1', 0, 0], ['e_magnetfrachtzug_1', 0, -.41]], anim='schwebe', schwebt=.03)
