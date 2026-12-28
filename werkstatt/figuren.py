# Figuren: Menschen (Gelenkskelett), Reittiere, Tiere. Maßeinheit im Bau: Körperhöhe 1, eingesetzt mit HOCH.
from form import *
HOCH = .31
HAUT = ['#d9a47a', '#b98058', '#8a5a3a', '#e8bc94']; HAAR = ['#3a2718', '#5a3a20', '#1f1712', '#8a5a2a']
# Knochen des Menschen: 0 Hüfte, 1 Brust, 2 Kopf, 3/4 Arm rechts, 5/6 Arm links, 7/8 Bein rechts, 9/10 Bein links, 11 Hand rechts (Waffe), 12 Hand links (Schild, Bogen)
def skelett(m, eltern=-1):
    b = len(m.gelenke); J = [(0, 0, .50, None), (0, 0, .60, 0), (0, 0, .84, 1), (.135, 0, .775, 1), (.165, 0, .625, 3), (-.135, 0, .775, 1), (-.165, 0, .625, 5), (.062, 0, .49, 0), (.066, .005, .27, 7), (-.062, 0, .49, 0), (-.066, .005, .27, 9), (.172, .02, .475, 4), (-.172, .02, .475, 6)]
    for x, y, z, p in J: m.gelenk(x, y, z, eltern if p is None else b + p)
    return b
def T(a, b, r, r2=None, st=None, kn=0, flach=None, k=None, vor=0):
    d = dict(a=a, b=b, r=r, r2=r if r2 is None else r2, st=st, kn=kn, vor=vor)
    if flach: d['flach'] = flach
    if k: d['k'] = k
    return d
def stf(x): return x if isinstance(x, tuple) else (x,)
def mensch(m, tunika=('volk',), hose=('leder',), schuh=('dunkelholz', '#3a2a1c'), aermel=None, unterarm=None, haut=0, rock=.0, dick=1.0, bart=None, frau=False, tris=560, handschuh=None, eltern=-1, guertel=('leder', '#4a3020')):
    """weicher Körper mit Kleidung; liefert Basis-Knochennummer"""
    b = skelett(m, eltern); H = ('haut', HAUT[haut]); st = lambda x: list(x); tu, ho, sc = st(tunika), st(hose), st(schuh); ae = st(aermel or tunika); ua = st(unterarm or H); hs = st(handschuh or H); d = dick
    P = [T((0, 0, .53), (0, .005, .60), .088 * d, .086 * d, tu, b, (1.12, .82, 1)), T((0, 0, .64), (0, 0, .745), .094 * d, .100 * d, tu, b + 1, (1.18, .80, 1)),
         T((0, 0, .78), (0, .005, .84), .042, .040, st(H), b + 2), T((0, .010, .895), (0, .006, .925), .064, .068, st(H), b + 2, (.92, 1.02, 1.08))]
    for s, a, u, h_ in ((1, 3, 4, 11), (-1, 5, 6, 12)):
        P += [T((s * .128, 0, .765), (s * .163, 0, .635), .044 * d, .035 * d, ae, b + a), T((s * .165, .002, .615), (s * .171, .012, .505), .033 * d, .025 * d, ua, b + u), T((s * .172, .02, .485), (s * .172, .026, .455), .030, .026, hs, b + h_)]
    for s, o, u in ((1, 7, 8), (-1, 9, 10)):
        P += [T((s * .060, 0, .485), (s * .065, .004, .29), .062 * d, .045 * d, ho, b + o), T((s * .066, .004, .27), (s * .068, -.004, .08), .041 * d, .032 * d, sc if rock >= 0 and schuh else ho, b + u, vor=.004), T((s * .068, -.012, .035), (s * .072, .065, .028), .032, .028, sc, b + u)]
    if rock > 0: # Tunika-Saum
        P += [T((0, 0, .52), (0, 0, .52 - rock), .098 * d, .118 * d, tu, b, (1.12, .92, 1), vor=.008)]
    if frau: P += [T((0, -.03, .90), (0, -.055, .80), .055, .035, ['haar', HAAR[haut % 4]], b + 2)]
    if bart: P += [T((0, .055, .865), (0, .05, .83), .036, .018, ['haar', bart], b + 2)]
    m.weich(P, .017, .026, tris, 75)
    m.kn = b + 2; m.stoff('kunststoff', '#2a1c14'); [m.kugel(s * .024, .072, .918, (.007, .006, .010), 5) for s in (-1, 1)]; m.stoff('haut', hell(HAUT[haut], .93)); m.kugel(0, .076, .898, (.010, .016, .014), 5)
    if guertel: m.kn = b; m.stoff(*guertel); m.dreh_ = 0; m.kugel(0, 0, .575, (.110 * d, .083 * d, .022), 12, -40, 40)
    m.kn = 0; return b
# ---------- Kopfbedeckungen (am Kopfknochen) ----------
def kopf(m, b, art, haut=0, farbe=None):
    with m.bei(0, .006, .90, knochen=b + 2):
        hr = ('haar', HAAR[haut % 4])
        if art in ('haar', 'stirnband', 'zopf', 'kranz'):
            m.stoff(*hr); m.kugel(0, -.012, .022, (.070, .076, .074), 10, -25, 90)
            if art == 'zopf': m.schlauch([(0, -.07, .02), (0, -.10, -.03), (0, -.095, -.11)], [.03, .024, .008], 6)
            if art == 'stirnband': m.stoff('volk'); m.kugel(0, -.002, .032, (.073, .080, .020), 12, -45, 45)
            if art == 'kranz': m.stoff('gold'); m.kugel(0, -.002, .040, (.074, .080, .014), 10, -45, 45)
        elif art == 'kapuze': m.stoff('volk' if farbe is None else 'stoff', *([] if farbe is None else [farbe])); m.kugel(0, -.016, .012, (.084, .090, .092), 10, -50, 90); m.kugel(0, -.05, -.05, (.10, .07, .05), 8); m.stoff('haut', HAUT[haut]); m.kugel(0, .030, .0, (.058, .058, .066), 8)
        elif art == 'strohhut': m.stoff(*hr); m.kugel(0, -.012, .012, (.068, .074, .06), 8); m.stoff('stroh'); m.dreh([(.15, .030), (.075, .050), (.06, .10), (0, .108)], 12, False); m.dreh([(.0, .03), (.15, .028)][::1], 12, False)
        elif art == 'filzhut': m.stoff(*hr); m.kugel(0, -.012, .012, (.068, .074, .06), 8); m.stoff('leder', farbe or '#6a4a2c'); m.dreh([(0, .036), (.13, .034), (.128, .045), (.075, .050), (.066, .11), (0, .118)], 12, False); m.stoff('volk'); m.zyl(0, 0, .050, .076, .018, 12)
        elif art == 'bronze': # korinthisch mit Busch
            m.stoff('bronze'); m.kugel(0, -.004, .022, (.078, .086, .084), 12, -50, 90); m.quader(0, .078, -.045, .016, .012, .06); [m.quader(s * .055, .055, -.055, .035, .012, .055, dreh=s * -.5) for s in (-1, 1)]; m.stoff('volk'); m.schlauch([(0, .06, .11), (0, 0, .15), (0, -.07, .12), (0, -.11, .02)], [.022, .034, .034, .015], 6)
        elif art == 'roem': m.stoff('eisen', '#a8adb2'); m.kugel(0, -.004, .022, (.078, .084, .080), 12, -15, 90); m.quader(0, .07, .025, .11, .03, .010); [m.quader(s * .062, .03, -.055, .014, .04, .06) for s in (-1, 1)]; m.quader(0, -.085, -.02, .12, .05, .010); m.stoff('volk'); m.profil([(-.09, .06), (.08, .07), (.09, .11), (.04, .165), (-.05, .165), (-.11, .11)], .022, 0, 0, 0)
        elif art == 'leder': m.stoff('leder', '#7a5230'); m.kugel(0, -.004, .024, (.076, .082, .076), 12, -10, 90); m.stoff('bronze'); m.kugel(0, 0, .10, .012, 6); m.kugel(0, -.002, .022, (.078, .084, .012), 12, -45, 45)
        elif art == 'nasal': m.stoff('eisen', '#a0a6ab'); m.dreh([(.078, .0), (.080, .03), (.055, .085), (0, .125)], 12, False, winkel=50); m.quader(0, .080, -.045, .014, .010, .06); m.stoff('eisen', '#7a8085'); m.kugel(0, -.012, -.015, (.080, .080, .075), 10, -70, 10); m.stoff('haut', HAUT[haut]); m.kugel(0, .034, -.005, (.05, .05, .055), 8)
        elif art == 'topf': m.stoff('eisen', '#b4babf'); m.zyl(0, 0, -.075, .080, .155, 12, .076); m.dreh([(.076, .08), (.045, .105), (0, .110)], 12, False); m.stoff('kohle'); m.quader(0, .080, .010, .10, .006, .010); m.stoff('gold'); m.quader(0, .081, -.06, .010, .006, .14); m.quader(0, .081, .022, .12, .006, .010); m.stoff('volk'); m.schlauch([(0, 0, .11), (0, -.03, .17), (0, -.11, .16), (0, -.15, .08)], [.012, .026, .024, .006], 6)
        elif art == 'kettenhut': m.stoff('eisen', '#7a8085'); m.kugel(0, -.012, -.015, (.080, .082, .085), 10, -70, 30); m.stoff('haut', HAUT[haut]); m.kugel(0, .036, -.005, (.05, .05, .055), 8); m.stoff('eisen', '#a8aeb3'); m.dreh([(.125, .022), (.080, .045), (.065, .085), (0, .105)], 14, False); m.dreh([(0, .03), (.125, .021)], 14, False)
        elif art == 'barett': m.stoff(*hr); m.kugel(0, -.012, .006, (.072, .076, .062), 8); m.stoff('volk'); m.kugel(.02, -.01, .065, (.115, .105, .028), 14); m.stoff('leinen'); m.schlauch([(-.05, .02, .08), (-.07, -.06, .14), (-.05, -.14, .13)], [.008, .022, .006], 5)
        elif art == 'morion': m.stoff('eisen', '#b4babf'); m.kugel(0, 0, .030, (.076, .080, .075), 12, 0, 90); m.profil([(-.16, .055), (-.09, .025), (.09, .025), (.17, .065), (.09, .040), (-.09, .040)], .16, 0, 0, 0); m.profil([(-.075, .06), (.075, .06), (.05, .125), (-.05, .125)], .010, 0, 0, .0)
        elif art == 'dreispitz': m.stoff(*hr); m.kugel(0, -.014, .004, (.070, .076, .06), 8); m.stoff('stoff', farbe or '#2a2a30'); m.kugel(0, 0, .035, (.070, .076, .062), 10, 0, 90); m.zug([(0, .15), (-.13, -.08), (.13, -.08)], .035, .030, 1.06); m.stoff('volk'); m.kugel(-.055, .055, .055, (.016, .010, .016), 6)
        elif art == 'tschako': m.stoff(*hr); m.kugel(0, -.012, .004, (.070, .074, .06), 8); m.stoff('stoff', '#23252c'); m.zyl(0, 0, .030, .072, .115, 12, .080); m.quader(0, .078, .030, .09, .045, .006); m.stoff('gold'); m.kugel(0, .078, .085, (.022, .006, .022), 8); m.stoff('volk'); m.kugel(0, .055, .17, (.012, .012, .032), 6)
        elif art == 'pickel': m.stoff(*hr); m.kugel(0, -.012, .004, (.068, .072, .06), 8); m.stoff('stoff', '#2c2c30'); m.kugel(0, 0, .025, (.076, .082, .072), 12, -5, 90); m.stoff('gold'); m.zyl(0, 0, .095, .008, .05, 6, .001); m.kugel(0, .080, .045, (.022, .006, .018), 6)
        elif art in ('stahl', 'modern'): f = farbe or ('#5f6a4a' if art == 'stahl' else '#6d7258'); m.stoff('eisen' if art == 'stahl' else 'stoff', f, met=.1, rau=.8); m.kugel(0, -.004, .022, (.084, .092, .082), 12, -12, 90); m.dreh([(.100, .0), (.082, .025)], 14, False) if art == 'stahl' else [m.quader(s * .078, -.005, -.030, .014, .06, .05) for s in (-1, 1)]; m.stoff('leder'); m.kugel(0, .02, -.06, (.060, .050, .008), 8)
        elif art == 'sani': m.stoff('stoff', '#f0f0ec'); m.kugel(0, -.004, .022, (.084, .092, .080), 12, -12, 90); m.stoff('stoff', '#d02a2a'); m.quader(0, .085, .03, .012, .010, .040); m.quader(0, .085, .044, .040, .010, .012)
        elif art == 'visier': m.stoff('titan', farbe or '#5a616c'); m.kugel(0, -.002, .012, (.086, .094, .092), 12, -60, 90); m.stoff('neon'); m.kugel(0, .030, .012, (.070, .068, .018), 12, -40, 40)
        elif art == 'raum': m.stoff('keramik'); m.kugel(0, -.008, .010, (.105, .108, .105), 14); m.stoff('glas', '#f0c060', rau=.08); m.kugel(0, .030, .012, (.082, .085, .072), 12)
        elif art == 'plasma': m.stoff('keramik', '#e4e6ea'); m.kugel(0, -.002, .012, (.088, .096, .094), 12, -60, 90); m.stoff('glut', '#ffb45a'); m.kugel(0, .032, .016, (.072, .068, .016), 12, -40, 40); m.stoff('keramik', '#e4e6ea'); m.profil([(-.09, .07), (.04, .10), (-.02, .15), (-.12, .11)], .016, 0, 0, 0)
        elif art == 'stern': m.stoff('keramik', '#f4f4f0'); m.kugel(0, -.002, .012, (.088, .096, .096), 12, -60, 90); m.stoff('licht', '#fff0c0'); m.quader(0, .092, -.045, .010, .006, .11); m.kugel(0, .03, .02, (.074, .068, .012), 12, -40, 40); m.stoff('kristall', '#cfe8ff', zeichen=6); [m.stab((s * .07, -.02, .05), (s * .11, -.08, .16), .012, 5, .001) for s in (-1, 1)]
        elif art == 'turban': m.stoff('volk'); m.kugel(0, -.004, .045, (.090, .092, .058), 12); m.stoff('leinen'); m.kugel(0, 0, .06, (.082, .086, .02), 10)
        elif art == 'schutzhelm': m.stoff(*hr); m.kugel(0, -.012, .004, (.068, .072, .06), 8); m.stoff('kunststoff', farbe or '#e8b82c'); m.kugel(0, 0, .025, (.080, .086, .070), 12, 0, 90); m.quader(0, .085, .022, .10, .05, .008)
        elif art == 'zylinder': m.stoff(*hr); m.kugel(0, -.012, .004, (.070, .074, .06), 8); m.stoff('stoff', '#1f1f24'); m.zyl(0, 0, .040, .115, .008, 14); m.zyl(0, 0, .045, .066, .115, 14, .072); m.stoff('volk'); m.zyl(0, 0, .048, .068, .020, 14)
# ---------- Waffen und Geräte (Hand rechts, Ursprung = Griff, zeigt nach oben) ----------
def waffe(m, b, art, hand=11, f=None):
    x = .172 if hand == 11 else -.172
    with m.bei(x, .02, .470, knochen=b + hand):
        if art == 'keule': m.stoff('dunkelholz'); m.schlauch([(0, 0, -.06), (0, 0, .10), (0, 0, .24), (0, 0, .30)], [.012, .015, .034, .020], 7); m.stoff('fels'); [m.gestein(math.cos(w) * .028, math.sin(w) * .028, .20 + .03 * (k % 2), .012, k, 1) for k, w in enumerate(np.arange(0, 6.2, 1.25))]
        elif art == 'axt': m.stoff('holz'); m.stab((0, 0, -.12), (0, 0, .34), .011, 6); m.stoff('fels' if f is None else f); m.profil([(-.01, .24), (.03, .26), (.095, .20), (.11, .28), (.10, .36), (.03, .31), (-.02, .32)], .022, 0, 0, 0)
        elif art == 'speer': m.stoff('holz'); m.stab((0, 0, -.42), (0, 0, .52), .010, 6); m.stoff(f or 'bronze'); m.dreh([]) if False else None; m.netz([(.024, 0, .56), (-.024, 0, .56), (0, .006, .56), (0, -.006, .56), (0, 0, .67), (0, 0, .50)], [(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)], 10)
        elif art == 'sarissa': m.stoff('holz'); m.stab((0, 0, -.5), (0, 0, .95), .010, 6); m.stoff('eisen'); m.zyl(0, 0, .95, .018, .10, 4, .001)
        elif art == 'schwert': m.stoff('leder'); m.zyl(0, 0, -.045, .011, .07, 6); m.stoff('gold' if f == 'gold' else 'bronze'); m.quader(0, 0, .025, .014, .075, .012); m.kugel(0, 0, -.055, .014, 6); m.stoff('stahl', '#d0d6da'); m.netz([(.004, .020, .036), (-.004, .020, .036), (-.004, -.020, .036), (.004, -.020, .036), (.003, .016, .28), (-.003, .016, .28), (-.003, -.016, .28), (.003, -.016, .28), (0, 0, .34)], [(0, 1, 5, 4)[::-1], (1, 2, 6, 5)[::-1], (2, 3, 7, 6)[::-1], (3, 0, 4, 7)[::-1], (4, 5, 8)[::-1], (5, 6, 8)[::-1], (6, 7, 8)[::-1], (7, 4, 8)[::-1]], 20)
        elif art == 'langschwert': m.stoff('leder'); m.zyl(0, 0, -.09, .011, .13, 6); m.stoff('eisen'); m.quader(0, 0, .040, .014, .13, .014); m.kugel(0, 0, -.10, .017, 6); m.stoff('stahl', '#d8dee2'); m.netz([(.005, .024, .054), (-.005, .024, .054), (-.005, -.024, .054), (.005, -.024, .054), (.003, .018, .44), (-.003, .018, .44), (-.003, -.018, .44), (.003, -.018, .44), (0, 0, .52)], [(0, 1, 5, 4)[::-1], (1, 2, 6, 5)[::-1], (2, 3, 7, 6)[::-1], (3, 0, 4, 7)[::-1], (4, 5, 8)[::-1], (5, 6, 8)[::-1], (6, 7, 8)[::-1], (7, 4, 8)[::-1]], 20)
        elif art == 'hellebarde': m.stoff('holz'); m.stab((0, 0, -.45), (0, 0, .62), .011, 6); m.stoff('stahl'); m.zyl(0, 0, .62, .014, .16, 4, .001); m.profil([(.0, .50), (.06, .46), (.11, .50), (.12, .58), (.06, .62), (0, .60)], .012, 0, 0, 0); m.profil([(0, .53), (-.07, .55), (0, .58)], .012, 0, 0, 0)
        elif art == 'lanze': m.stoff('volkholz'); m.stab((0, -.0, -.30), (0, 0, .95), .013, 7, .009); m.stoff('eisen'); m.zyl(0, 0, -.02, .040, .05, 10, .012); m.zyl(0, 0, .95, .016, .09, 5, .001); m.stoff('volk'); m.netz([(0, 0, .90), (0, -.16, .86), (0, 0, .82)], [(0, 1, 2), (2, 1, 0)])
        elif art == 'saebel': m.stoff('gold'); m.schlauch([(0, 0, -.04), (0, .035, 0), (0, .02, .035)], .006, 5); m.stoff('leder'); m.zyl(0, 0, -.04, .010, .07, 6); m.stoff('stahl', '#d8dee2'); m.schlauch([(0, 0, .03), (0, .015, .16), (0, .0, .28), (0, -.05, .38)], [.016, .016, .013, .002], 4, flach=.3)
        elif art == 'schleuder': m.stoff('leder'); m.schlauch([(0, 0, 0), (0, .02, -.10), (0, .01, -.19)], .004, 4); m.stoff('fels'); m.kugel(0, .01, -.20, .020, 7)
        elif art in ('bogen', 'langbogen', 'komposit'): h = dict(bogen=.27, langbogen=.40, komposit=.24)[art]; m.stoff('holz', '#a8713c' if art != 'komposit' else '#6a3a24'); q = .07 if art != 'komposit' else .10; P = [(0, q * (1 - (z / h)**2) - (.05 * max(0, abs(z / h) - .8) / .2 * -1 if art == 'komposit' else 0), z) for z in np.linspace(-h, h, 11)]; m.schlauch(P, [.004, .007, .010, .012, .013, .013, .013, .012, .010, .007, .004], 5); m.stoff('leinen'); m.stab(P[0], P[-1], .0022, 3)
        elif art == 'armbrust': m.stoff('holz'); m.quader(0, .10, -.012, .022, .32, .030); m.stoff('dunkelholz'); m.schlauch([(-.15, .18, .012), (-.08, .235, .012), (0, .25, .012), (.08, .235, .012), (.15, .18, .012)], [.005, .010, .012, .010, .005], 5); m.stoff('leinen'); m.stab((-.15, .18, .012), (0, .06, .018), .0022, 3); m.stab((.15, .18, .012), (0, .06, .018), .0022, 3); m.stoff('eisen'); m.stab((0, .06, .022), (0, .29, .022), .004, 4)
        elif art in ('arkebuse', 'muskete', 'gewehr', 'karabiner'): l = dict(arkebuse=.46, muskete=.52, gewehr=.44, karabiner=.34)[art]; m.stoff('holz', '#6a4426'); m.netz([(-.012, -.20, -.055), (.012, -.20, -.055), (.012, -.20, .018), (-.012, -.20, .018), (-.012, -.04, -.012), (.012, -.04, -.012), (.012, -.04, .020), (-.012, -.04, .020)], [(0, 1, 2, 3)[::1], (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], 20); m.quader(0, l * .30, -.008, .022, l * .72, .026); m.stoff('dunkelmetall'); m.stab((0, -.05, .022), (0, l, .022), .008, 7); m.quader(0, -.01, .012, .026, .06, .022); (m.stoff('stahl'), m.stab((0, l, .014), (0, l + .13, .014), .005, 4, .001)) if art in ('muskete', 'gewehr') else None
        elif art == 'mp': m.stoff('dunkelmetall', '#34383c'); m.quader(0, .04, -.012, .026, .30, .040, .004); m.stab((0, .18, .012), (0, .33, .012), .009, 6); m.quader(0, .06, -.075, .018, .035, .07); m.quader(0, -.03, -.05, .018, .028, .045); m.quader(0, -.16, -.012, .020, .12, .034); m.quader(0, .05, .028, .012, .10, .016)
        elif art == 'panzerfaust': m.stoff('dunkelmetall', '#4a5038'); m.schlauch([(0, -.22, .03), (0, .28, .03)], .026, 8); m.stoff('volklack'); m.schlauch([(0, .28, .03), (0, .33, .03), (0, .42, .03)], [.026, .042, .003], 8); m.stoff('leder'); m.quader(0, .02, -.03, .016, .03, .05)
        elif art == 'rohr': m.stoff('dunkelmetall', '#4a5038'); m.schlauch([(0, -.34, .045), (0, .34, .045)], .036, 10); m.quader(-.045, .02, .05, .04, .07, .05); m.stoff('leder'); m.quader(0, .04, -.03, .018, .03, .06)
        elif art == 'energie': m.stoff('titan', '#5a616c'); m.quader(0, .06, -.012, .034, .36, .046, .008); m.quader(0, -.03, -.05, .02, .03, .045); m.stoff(*(f or ('neon',))); m.quader(0, .10, .012, .037, .18, .010); m.kugel(0, .25, .012, .017, 7)
        elif art == 'schiene': m.stoff('titan', '#8f96a3'); [m.quader(s * .016, .18, .0, .012, .62, .022) for s in (-1, 1)]; m.quader(0, -.06, -.02, .045, .16, .055, .006); m.stoff('neon', '#a88cff'); m.quader(0, .20, .004, .012, .52, .010); m.stoff('titan'); m.quader(0, -.02, -.06, .02, .03, .05)
        elif art == 'plasmalanze': m.stoff('titan', '#8f96a3'); m.stab((0, 0, -.42), (0, 0, .46), .014, 7); m.stoff('glut', '#ffb45a'); m.dreh([(.0, .44), (.026, .52), (0, .74)], 6, False, winkel=5); [m.zyl(0, 0, z, .018, .012, 7) for z in (-.1, .1, .3)]
        elif art == 'stab': m.stoff('holz'); m.stab((0, 0, -.45), (0, 0, .42), .012, 6); m.stoff('volk'); m.kugel(0, 0, .44, .022, 7)
        elif art == 'wander': m.stoff('holz'); m.stab((0, 0, -.45), (0, 0, .36), .011, 6)
        elif art == 'hacke': m.stoff('holz'); m.stab((0, 0, -.22), (0, 0, .30), .011, 6); m.stoff('eisen' if f is None else f); m.schlauch([(0, -.10, .26), (0, 0, .30), (0, .13, .24)], [.004, .013, .003], 5)
        elif art == 'spaten': m.stoff('holz'); m.stab((0, 0, -.24), (0, 0, .26), .011, 6); m.stoff('stahl'); m.quader(0, 0, .26, .07, .010, .10, 0, .7)
        elif art == 'hammer': m.stoff('holz'); m.stab((0, 0, -.10), (0, 0, .20), .011, 6); m.stoff('eisen'); m.quader(0, 0, .18, .045, .11, .05, .006)
        elif art == 'buch': m.stoff('volk'); m.quader(0, .03, -.02, .02, .10, .075); m.stoff('leinen'); m.quader(.004, .032, -.016, .018, .092, .067)
        elif art == 'rolle': m.stoff('leinen'); m.zyl(0, -.05, 0, .016, .12, 8, achse='y'); m.stoff('volk'); m.zyl(0, .0, 0, .018, .02, 8, achse='y')
        elif art == 'koffer': m.stoff('leder', '#5a3a22'); m.quader(0, 0, -.13, .04, .15, .11, .006); m.stoff('kunststoff', '#e8e8e4'); m.quader(.021, 0, -.10, .004, .06, .05); m.stoff('stoff', '#d02a2a'); m.quader(.024, 0, -.095, .003, .012, .036); m.quader(.024, 0, -.083, .003, .036, .012)
        elif art == 'geraet': m.stoff('titan'); m.quader(0, .05, -.01, .035, .12, .04, .006); m.stoff('neon'); m.quader(0, .112, .0, .026, .004, .022)
        elif art == 'fackel': m.stoff('holz'); m.stab((0, 0, -.10), (0, 0, .20), .012, 6); m.stoff('glut'); m.kugel(0, 0, .24, (.026, .026, .045), 7)
        elif art == 'fernglas': m.stoff('dunkelmetall'); [m.zyl(s * .018, -.02, .0, .016, .07, 8, achse='y') for s in (-1, 1)]
        elif art == 'strahler': m.stoff('keramik'); m.quader(0, .04, -.012, .04, .34, .05, .012); m.stoff('kristall', '#cfe8ff', zeichen=6); m.stab((0, .20, .012), (0, .44, .012), .020, 6, .003); m.stoff('licht'); m.quader(0, .04, .034, .012, .28, .008); m.stoff('keramik'); m.quader(0, -.03, -.05, .02, .03, .045)
        elif art == 'granate': m.stoff('eisen', '#4a5038'); m.kugel(0, .0, -.01, .026, 7); m.stoff('holz'); m.stab((0, 0, -.02), (0, 0, -.13), .010, 5)
def schild(m, b, art, f=None):
    with m.bei(-.172, .02, .485, knochen=b + 12):
        V = 'volk' if f is None else f
        if art == 'rund': m.stoff('volkholz'); m.zyl(-.035, 0, 0, .135, .016, 14, .12, achse='x') if False else None
        with m.bei(-.045, .015, .02, rz=pi / 2 + .5):
            if art in ('rund', 'hoplon', 'buckler'):
                r = dict(rund=.135, hoplon=.165, buckler=.09)[art]
                with m.bei(rx=-pi / 2): m.stoff(dict(rund='volkholz', hoplon='bronze', buckler='eisen')[art]); m.dreh([(r, -.006), (r, .008), (r * .8, .022), (0, .034)], 16, True, winkel=30); m.stoff('volk' if art == 'hoplon' else 'bronze'); m.dreh([(r * .62 if art == 'hoplon' else r * .28, .030 if art == 'hoplon' else .034), (0, .046)], 14, False)
            elif art == 'scutum': m.stoff('volk'); n = 6; V_ = []; [V_.extend([(math.sin(w) * .16, .06 - math.cos(w) * .06, -.20), (math.sin(w) * .16, .06 - math.cos(w) * .06, .18)]) for w in np.linspace(-.8, .8, n + 1)]; m.netz(V_, [q for k in range(n) for q in ((2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2), (2 * k + 2, 2 * k + 3, 2 * k + 1, 2 * k))], 60); m.stoff('gold'); m.kugel(0, .012, -.01, (.026, .02, .03), 8); m.quader(0, .008, -.20, .012, .008, .38); m.quader(0, .008, -.016, .22, .008, .012)
            elif art == 'turm': m.stoff('volkholz'); m.quader(0, .01, -.24, .20, .018, .44); m.stoff('eisen'); [m.quader(0, .01, z, .21, .022, .018) for z in (-.24, -.03, .18)]
            elif art == 'kite': m.stoff('volk'); m.netz([(-.10, 0, .13), (0, .02, .17), (.10, 0, .13), (.105, 0, .0), (0, .03, -.02), (-.105, 0, 0), (0, .0, -.24)], [(1, 0, 5, 4), (2, 1, 4, 3), (4, 5, 6), (3, 4, 6), (4, 5, 0, 1), (3, 4, 1, 2), (6, 5, 4), (6, 4, 3)], 40); m.stoff('gold'); m.quader(0, .028, -.10, .014, .006, .24); m.quader(0, .026, .045, .14, .006, .014)
            elif art == 'energie': m.stoff('neon', '#7fd8ff'); m.netz([(math.cos(w) * .14, .02 + (.02 if k % 2 else 0), math.sin(w) * .18) for k, w in enumerate(np.arange(0, 6.2, pi / 3))], [(0, 1, 2, 3, 4, 5), (5, 4, 3, 2, 1, 0)]); m.stoff('titan'); m.quader(0, 0, -.03, .05, .02, .06, .004)
def ruecken(m, b, art, f=None):
    with m.bei(0, 0, 0, knochen=b + 1):
        if art == 'koecher': m.stoff('leder'); m.stab((.05, -.10, .60), (-.04, -.12, .82), .030, 7); m.stoff('leinen'); [m.stab((-.04 + dx, -.12, .82), (-.052 + dx, -.123, .87), .006, 4) for dx in (-.014, 0, .014)]
        elif art == 'umhang': m.stoff('volk'); n = 6; V = []; [V.extend([(-.11 + .22 * k / n, -.085 - .015 * math.sin(k), .79), (-.14 + .28 * k / n, -.125 - .02 * math.sin(k * 1.7), .52), (-.16 + .32 * k / n, -.15 - .03 * math.sin(k * 2.1), .27)]) for k in range(n + 1)]; F = []; [F.extend([(3 * k + j, 3 * k + 3 + j, 3 * k + 4 + j, 3 * k + 1 + j), (3 * k + 1 + j, 3 * k + 4 + j, 3 * k + 3 + j, 3 * k + j)]) for k in range(n) for j in range(2)]; m.netz(V, F, 80)
        elif art == 'rucksack': m.stoff('leder' if f is None else 'stoff', *([] if f is None else [f])); m.quader(0, -.125, .60, .16, .08, .17, .02); m.stoff('volk'); m.zyl(-.08, -.125, .79, .030, .16, 8, achse='x')
        elif art == 'buendel': m.stoff('leinen'); m.kugel(0, -.14, .72, (.11, .08, .10), 9); m.stoff('volk'); m.zyl(-.10, -.13, .62, .028, .20, 8, achse='x')
        elif art == 'tornister': m.stoff('leder', '#5a4a34'); m.quader(0, -.12, .61, .15, .07, .14, .01); m.stoff('stoff', '#8a8a80'); m.zyl(-.08, -.12, .775, .028, .16, 8, achse='x')
        elif art == 'jet': m.stoff('titan'); [m.schlauch([(s * .05, -.12, .56), (s * .05, -.12, .80)], .036, 8) for s in (-1, 1)]; m.stoff('neon', f or '#5fd8ff'); [m.kugel(s * .05, -.12, .55, .028, 7) for s in (-1, 1)]
        elif art == 'tank': m.stoff('kunststoff', '#e4e6e8'); m.quader(0, -.12, .58, .17, .08, .21, .02); m.stoff('neon'); m.quader(0, -.162, .70, .05, .004, .02)
        elif art == 'schirm': m.stoff('stoff', '#6a7050'); m.quader(0, -.12, .58, .17, .09, .19, .025); m.stoff('volk'); m.quader(0, -.166, .66, .06, .004, .05)
def panzerung(m, b, art, f=None):
    """Rüstteile über der Kleidung"""
    with m.bei(knochen=b + 1):
        if art == 'bronze': m.stoff('bronze'); m.kugel(0, 0, .71, (.128, .098, .105), 12); m.stoff('volk'); [m.quader(math.sin(w) * .115, math.cos(w) * .085, .42, .036, .010, .12, dreh=-w) for w in np.arange(0, 6.2, .7)]
        elif art == 'segment': m.stoff('eisen', '#b0b6ba'); [m.kugel(0, 0, .61 + .042 * k, (.122, .096, .030), 12, -60, 60) for k in range(5)]; m.stoff('leder'); [m.quader(math.sin(w) * .115, math.cos(w) * .085, .42, .030, .010, .11, dreh=-w) for w in np.arange(0, 6.2, .55)]
        elif art == 'kette': m.stoff('eisen', '#8a9095', rau=.6); m.kugel(0, 0, .69, (.126, .098, .125), 12); m.kn = b; m.dreh_ = 0; m.zyl(0, 0, .42, .125, .16, 12, .108)
        elif art == 'platte': m.stoff('stahl', '#c4cacf'); m.kugel(0, .004, .70, (.128, .105, .115), 12); m.kugel(0, 0, .57, (.115, .092, .05), 12)
        elif art == 'weste': m.stoff('stoff', f or '#4f5a40'); m.quader(0, 0, .58, .235, .190, .19, .03); m.stoff('leder', '#3a3a30'); [m.quader(-.06 + .06 * k, .098, .59, .045, .025, .06) for k in range(3)]
        elif art == 'exo': m.stoff('titan', f or '#6a717c'); m.quader(0, 0, .58, .25, .20, .21, .04); m.stoff('neon'); m.quader(0, .102, .69, .10, .004, .02)
        elif art == 'keramik': m.stoff('keramik', f or '#eceef0'); m.kugel(0, .004, .69, (.135, .112, .125), 12); m.stoff('volklack'); m.quader(0, .104, .63, .06, .016, .12, .006)
        elif art == 'schaerpe': m.stoff('volk'); m.stab((-.10, .085, .78), (.10, .085, .58), .020, 5); m.stab((-.10, -.085, .78), (.10, -.085, .58), .020, 5)
    if art in ('segment', 'platte', 'exo', 'keramik', 'bronze'):
        for s, k in ((1, 3), (-1, 5)):
            with m.bei(s * .140, 0, .785, knochen=b + k): m.stoff(*(dict(segment=('eisen', '#b0b6ba'), platte=('stahl', '#c4cacf'), exo=('titan', f or '#6a717c'), keramik=('volklack',), bronze=('leinen',))[art])); m.kugel(0, 0, 0, (.058, .062, .045), 9, -10, 90)
    if art in ('platte', 'exo', 'keramik'):
        for s, k in ((1, 8), (-1, 10)):
            with m.bei(s * .067, 0, 0, knochen=b + k): m.stoff(*(dict(platte=('stahl', '#c4cacf'), exo=('titan', f or '#6a717c'), keramik=('keramik',))[art])); m.schlauch([(0, .004, .09), (0, .008, .26)], [.042, .048], 8); m.kugel(0, .035, .27, (.036, .03, .036), 7)
        for s, k in ((1, 4), (-1, 6)):
            with m.bei(s * .168, .006, 0, knochen=b + k): m.stoff(*(dict(platte=('stahl', '#c4cacf'), exo=('titan', f or '#6a717c'), keramik=('keramik',))[art])); m.schlauch([(0, .004, .52), (0, 0, .60)], [.034, .040], 8)
    m.kn = 0
# ---------- Vierbeiner: Knochen 0 Rumpf, 1 Hals, 2 Kopf, 3-10 Beine (vorn rechts, vorn links, hinten rechts, hinten links; je oben, unten), 11 Schwanz ----------
def vierbeiner(m, L=.62, hoch=.52, dick=.13, hals=(.30, .30), kopfr=.065, schnauze=.13, bein=.045, farbe='#7a4f2e', bauch=None, huf='#2a201a', schwanz=(.28, .02), maehne=None, ohr=.05, tris=700, muster=None, st='fell', brust=1.1, hinten=1.0, hoecker=0, ruecken_=0., pfote=False, schwanzst=None, halsd=.075, senk=0):
    """L Rumpflänge, hoch Rückenhöhe; Maße in Einheiten eines Pferdes (Widerrist ~ .55)"""
    y1, y2 = L * .5, -L * .5; zr = hoch; S = [st, farbe]; Ba = [st, bauch or hell(farbe, 1.12)]; b = len(m.gelenke); hx = dick * .55; ky, kz = y1 + hals[0], zr + hals[1]
    J = [(0, 0, zr, -1), (0, y1 * .9, zr + .04, 0), (0, ky - .03, kz, 1)]
    for (y, s) in ((y1 * .82, 1), (y1 * .82, -1), (y2 * .84, 1), (y2 * .84, -1)): J += [(s * hx, y, zr - dick * .5, 0), (s * hx, y, zr * .46, len(J))]
    J.append((0, y2 * 1.05, zr + .02, 0))
    for x, y, z, p in J: m.gelenk(x, y, z, b + p if p >= 0 else -1)
    P = [T((0, y1 * .75, zr - .01 - senk), (0, 0, zr - .025 + ruecken_), dick * brust, dick * .98, S, b), T((0, 0, zr - .025 + ruecken_), (0, y2 * .75, zr), dick * .98, dick * hinten, S, b), T((0, y1 * .4, zr - dick * .55), (0, y2 * .5, zr - dick * .45), dick * .62, dick * .6, Ba, b),
         T((0, y1 * .85, zr + .02), (0, ky - .04, kz - .02), halsd * 1.45, halsd * .88, S, b + 1), T((0, ky - .02, kz), (0, ky + .02, kz + .005), kopfr, kopfr * .95, S, b + 2), T((0, ky + .02, kz - .012), (0, ky + schnauze, kz - schnauze * .55), kopfr * .72, kopfr * .5, S, b + 2)]
    for i, (y, s) in enumerate(((y1 * .82, 1), (y1 * .82, -1), (y2 * .84, 1), (y2 * .84, -1))):
        o, u = b + 3 + 2 * i, b + 4 + 2 * i; h = i > 1; kn = zr * .46
        P += [T((s * hx, y, zr - dick * .45), (s * hx, y + (.0 if not h else -.02), kn), bein * (1.55 if not h else 1.9), bein * .92, S, o), T((s * hx, y + (0 if not h else -.02), kn), (s * hx, y, .05), bein * .85, bein * .66, S, u), T((s * hx, y, .035), (s * hx, y + (.012 if not pfote else .035), .018), bein * .85, bein * (.9 if not pfote else .95), [('kunststoff' if not pfote else st), huf], u)]
    if schwanz: sl, sr = schwanz; P += [T((0, y2 * 1.02, zr + .01), (0, y2 - sl * .45, zr - sl * .45), sr * 1.3, sr * 1.2, schwanzst or S, b + 11), T((0, y2 - sl * .45, zr - sl * .45), (0, y2 - sl * .5, zr - sl), sr * 1.2, sr * .9, schwanzst or S, b + 11)]
    if hoecker: P += [T((0, .02, zr + .08), (0, .0, zr + .10 + hoecker), .10, .07, S, b)]
    m.weich(P, .020, .035, tris, 80, muster)
    with m.bei(0, ky, kz, knochen=b + 2):
        m.stoff(st, hell(farbe, .85)); [m.netz([(s * kopfr * .45, -.02, kopfr * .7), (s * kopfr * 1.0, -.01, kopfr * .7), (s * kopfr * .85, -.02, kopfr * .7 + ohr), (s * kopfr * .7, -.035, kopfr * .7)], [(0, 1, 2), (2, 1, 0), (1, 3, 2), (2, 3, 1), (3, 0, 2), (2, 0, 3)]) for s in (-1, 1)] if ohr else None
        m.stoff('kunststoff', '#14100c', rau=.2); [m.kugel(s * kopfr * .78, .028, kopfr * .25, .010, 5) for s in (-1, 1)]
    if maehne:
        with m.bei(knochen=b + 1): m.stoff('haar', maehne); n = 6; [m.schlauch([(0, y1 * .85 + (ky - .05 - y1 * .85) * t - .055 * 0, zr + .07 + (kz - zr - .02) * t + .02), (0, y1 * .85 + (ky - .05 - y1 * .85) * t - .05, zr + .055 + (kz - zr - .02) * t), (.05, y1 * .85 + (ky - .05 - y1 * .85) * t - .055, zr + (kz - zr - .02) * t - .03)], [.024, .026, .006], 5) for t in np.linspace(.08, 1.02, n)]
    return b, (0, ky, kz)
def pferd(m, f='#7a4f2e', maehne='#2a1c12', ruestung=None, sattel=True, tris=620, decke=None):
    b, k = vierbeiner(m, .60, .53, .115, (.20, .30), .058, .16, .036, f, None, '#241c16', (.30, .030), maehne, .055, tris, schwanzst=['haar', maehne])
    with m.bei(0, k[1], k[2], knochen=b + 2):
        m.stoff('leder', '#3a2414'); m.stab((-.045, .03, .02), (.045, .03, .02), .006, 4); m.schlauch([(-.05, .04, 0), (0, .10, .0), (.05, .04, 0)], .005, 4)
        if ruestung: m.stoff(ruestung); m.quader(0, .085, -.055, .07, .15, .05, .01, dreh=0)
    with m.bei(knochen=b):
        if sattel: m.stoff('leder', '#5a3420'); m.quader(0, .0, .63, .17, .18, .035, .012); m.quader(0, -.09, .64, .16, .03, .06, .01)
        if decke or ruestung: m.stoff('volk'); [m.netz([(s * .02, .17, .665), (s * .02, -.24, .665), (s * .14, -.26, .56), (s * .15, -.25, .36), (s * .15, .18, .38), (s * .14, .19, .56)], [(0, 1, 2, 5), (5, 2, 3, 4), (5, 2, 1, 0), (4, 3, 2, 5)], 60) for s in (-1, 1)]
        if ruestung: m.stoff(ruestung); m.kugel(0, .32, .53, (.12, .07, .13), 10)
    return b
