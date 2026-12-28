# Modellbau-Werkzeug: kleine Sprache für 3D-Modelle (Quader, Zylinder, Drehkörper, Dächer, weiche Körper aus Abstandsfeldern),
# mit Materialien, Umgebungsverschattung (über Blenders Strahlensuche) und kompakter Ausgabe für das Spiel.
# Achsen: x rechts, y vorne (Blickrichtung), z oben. 1 Einheit = Hex-Radius auf der Karte.
import bpy
import numpy as np, struct, json, gzip, math, os
from contextlib import contextmanager
from mathutils.bvhtree import BVHTree
from mathutils import Vector
pi = math.pi
LAGEN = ['glatt', 'holz', 'stein', 'dachziegel', 'stroh', 'putz', 'backstein', 'stoff', 'metall', 'beton', 'fell', 'rinde', 'fels', 'glas', 'leder', 'wellblech', 'technik', 'fenster', 'lehm', 'schindel']
LG = {n: i for i, n in enumerate(LAGEN)}
def rgb(h):
    if isinstance(h, str): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    return tuple(h)
def hell(c, f): return tuple(max(0, min(1, x * f)) for x in rgb(c))
def mischen(a, b, t): a, b = rgb(a), rgb(b); return tuple(x * (1 - t) + y * t for x, y in zip(a, b))
# Stoffe: Farbe, Lage, Rauheit, Metall, Zeichen (0 normal, 1 Volksfarbe, 2 leuchtet, 3 Fenster (leuchtet nachts), 4 Glas)
STOFF = {
    'holz': ('#8f6a42', 'holz', .85, 0, 0), 'dunkelholz': ('#5d4128', 'holz', .85, 0, 0), 'hellholz': ('#b58d5c', 'holz', .85, 0, 0), 'rinde': ('#6b5138', 'rinde', .95, 0, 0),
    'stein': ('#a39b8c', 'stein', .9, 0, 0), 'sandstein': ('#cdb584', 'stein', .9, 0, 0), 'marmor': ('#e6e0d2', 'putz', .5, 0, 0), 'fels': ('#8d867a', 'fels', .95, 0, 0), 'granit': ('#7d7f82', 'fels', .8, 0, 0),
    'ziegel': ('#b5573a', 'dachziegel', .8, 0, 0), 'dunkelziegel': ('#7a4a3c', 'dachziegel', .8, 0, 0), 'schiefer': ('#566070', 'schindel', .7, 0, 0), 'schindel': ('#7a5a3c', 'schindel', .9, 0, 0), 'stroh': ('#c9a558', 'stroh', .95, 0, 0),
    'putz': ('#e8dcc0', 'putz', .92, 0, 0), 'lehm': ('#c09a68', 'lehm', .95, 0, 0), 'backstein': ('#a5553d', 'backstein', .9, 0, 0), 'beton': ('#a9a9a4', 'beton', .85, 0, 0), 'asphalt': ('#4a4b4f', 'beton', .95, 0, 0),
    'metall': ('#a8adb2', 'metall', .42, .85, 0), 'eisen': ('#6d7176', 'metall', .5, .8, 0), 'bronze': ('#b8803e', 'metall', .4, .85, 0), 'gold': ('#e8b83e', 'metall', .3, .95, 0), 'kupfer': ('#5fa08a', 'metall', .6, .4, 0), 'stahl': ('#8b949c', 'metall', .38, .8, 0), 'blech': ('#b9bcbc', 'wellblech', .6, .4, 0), 'dunkelmetall': ('#3d4247', 'metall', .5, .7, 0),
    'volk': ('#ffffff', 'stoff', .85, 0, 1), 'volklack': ('#ffffff', 'glatt', .45, .15, 1), 'volkholz': ('#ffffff', 'holz', .8, 0, 1), 'volkziegel': ('#ffffff', 'dachziegel', .8, 0, 1), 'volkglut': ('#ffffff', 'glatt', .5, 0, 5),
    'stoff': ('#d8cbb0', 'stoff', .95, 0, 0), 'leinen': ('#e6dcc4', 'stoff', .95, 0, 0), 'leder': ('#7a5535', 'leder', .8, 0, 0), 'fell': ('#8a6a48', 'fell', .98, 0, 0), 'haut': ('#d09a72', 'glatt', .7, 0, 0), 'haar': ('#4a3322', 'fell', .95, 0, 0),
    'glas': ('#8fb8cc', 'glas', .12, .3, 4), 'fenster': ('#33414d', 'glatt', .2, .2, 3), 'fassade': ('#c8c8c4', 'fenster', .7, 0, 3), 'glasfassade': ('#7fa6c0', 'glas', .15, .4, 3), 'licht': ('#ffd890', 'glatt', .5, 0, 2), 'glut': ('#ff7a24', 'glatt', .5, 0, 2), 'neon': ('#5fd8ff', 'glatt', .4, 0, 2), 'plasma': ('#c67cff', 'glatt', .4, 0, 2),
    'weiss': ('#eceef0', 'technik', .45, .1, 0), 'kunststoff': ('#dfe3e6', 'glatt', .5, 0, 0), 'solar': ('#1d2f5c', 'glas', .2, .3, 0), 'gummi': ('#26272a', 'glatt', .9, 0, 0), 'erde': ('#7d5a38', 'lehm', .98, 0, 0), 'gras': ('#6d8a40', 'glatt', .98, 0, 0), 'wasser': ('#2f8aa0', 'glatt', .08, .1, 0), 'schnee': ('#f0f4f8', 'putz', .8, 0, 0), 'kristall': ('#7fd8e8', 'glatt', .1, .1, 0), 'knochen': ('#e2d8bc', 'glatt', .8, 0, 0), 'kohle': ('#2b2a2a', 'fels', .9, 0, 0), 'heu': ('#d6b45c', 'stroh', .95, 0, 0), 'laub': ('#5d8a38', 'glatt', .95, 0, 0),
    'titan': ('#8f96a3', 'technik', .4, .6, 0), 'nano': ('#2c3340', 'technik', .35, .5, 0), 'keramik': ('#f2f0ea', 'technik', .3, .05, 0),
}

def drehm(rx=0, ry=0, rz=0):
    cx, sx, cy, sy, cz, sz = math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry), math.cos(rz), math.sin(rz)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]); Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]); Zm = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Zm @ Y @ X

class Form:
    def __init__(s, stoff='holz'):
        s.M = np.eye(4); s.V = []; s.F = []; s.A = []; s.nv = 0; s.kn = 0; s.gelenke = []; s.anker = {}; s.stoff(stoff); s.rnd = np.random.default_rng(1); s.glatt = 40
        # A je Dreieck: (r,g,b, lage, rau, metall, zeichen, knochen, glattwinkel, teil)
        s.teilnr = 0; s.karten = []; s.dr = None
    # ---- Zustand ----
    def stoff(s, name, farbe=None, f=1.0, rau=None, met=None, zeichen=None):
        c, l, r, m, z = STOFF[name]; s.st = (hell(farbe if farbe is not None else c, f), LG[l], r if rau is None else rau, m if met is None else met, z if zeichen is None else zeichen); return s
    def farbe(s, c, f=1.0): s.st = (hell(c, f),) + s.st[1:]; return s
    def saat(s, n): s.rnd = np.random.default_rng(n); return s
    def z(s, a=0., b=1.): return a + (b - a) * float(s.rnd.random())
    @contextmanager
    def bei(s, x=0, y=0, z=0, rz=0, rx=0, ry=0, s_=1, knochen=None):
        alt, ak = s.M, s.kn; T = np.eye(4); sk = np.array(s_ if hasattr(s_, '__len__') else (s_, s_, s_), float); T[:3, :3] = drehm(rx, ry, rz) * sk; T[:3, 3] = (x, y, z); s.M = alt @ T
        if knochen is not None: s.kn = knochen
        yield s
        s.M = alt; s.kn = ak
    @contextmanager
    def mit(s, name, farbe=None, f=1.0, **k): alt = s.st; s.stoff(name, farbe, f, **k); yield s; s.st = alt
    @contextmanager
    def dreher(s, x, y, z, achse=(0, 1, 0), art=0):
        """Drehendes Teil um den Punkt x, y, z. achse waagrecht oder (0,0,1); art 0 langsam, 1 schnell, 2 pendelnd"""
        p = (s.M @ np.array([x, y, z, 1]))[:3]; a = s.M[:3, :3] @ np.array(achse, float); a /= np.linalg.norm(a); alt = s.dr
        code = 193 + art if abs(a[2]) > .7 else 1 + art * 64 + int(round((math.atan2(a[1], a[0]) % (2 * pi)) / (2 * pi) * 64)) % 64
        s.dr = (code, *p); yield s; s.dr = alt
    def rauch(s, x, y, z, st=1.0): p = (s.M @ np.array([x, y, z, 1]))[:3]; s.anker.setdefault('rauch', []).append([round(float(p[0]), 3), round(float(p[2]), 3), round(float(-p[1]), 3), st]); return s
    def gelenk(s, x, y, z, eltern=-1):
        p = (s.M @ np.array([x, y, z, 1]))[:3]; s.gelenke.append((eltern, tuple(p))); return len(s.gelenke) - 1
    # ---- Netz ----
    def netz(s, V, F, winkel=None, farben=None, knochen=None, gew=None):
        V = np.asarray(V, float).reshape(-1, 3); W = (np.c_[V, np.ones(len(V))] @ s.M.T)[:, :3]
        T = []
        for f in F:
            for k in range(1, len(f) - 1): T.append((f[0], f[k], f[k + 1]))
        T = np.array(T, int).reshape(-1, 3)
        if np.linalg.det(s.M[:3, :3]) < 0: T = T[:, ::-1]
        c = s.st; w = s.glatt if winkel is None else winkel
        s.V.append(W); s.F.append(T + s.nv); s.nv += len(W); s.teilnr += 1
        s.A.append(dict(c=c, w=w, kn=s.kn, farben=None if farben is None else np.asarray(farben, float), knochen=knochen, gew=gew, n=len(T), teil=s.teilnr, dr=s.dr)); return s
    def quader(s, x, y, z, b, t, h, fase=0, oben=1.0, oben2=None, dreh=0):
        """Quader mit Mittelpunkt x, y und Unterkante z; oben/oben2: Verjüngung oben (x/y)"""
        o2 = oben if oben2 is None else oben2; B, T = b / 2, t / 2; f = min(fase, B * .9, T * .9, h * .45)
        if f <= 0:
            V = [(-B, -T, 0), (B, -T, 0), (B, T, 0), (-B, T, 0), (-B * oben, -T * o2, h), (B * oben, -T * o2, h), (B * oben, T * o2, h), (-B * oben, T * o2, h)]
            F = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        else:
            def ring(bx, ty, zz, e): return [(-bx + e, -ty, zz), (bx - e, -ty, zz), (bx, -ty + e, zz), (bx, ty - e, zz), (bx - e, ty, zz), (-bx + e, ty, zz), (-bx, ty - e, zz), (-bx, -ty + e, zz)]
            V = ring(B, T, 0, f) + ring(B * oben, T * o2, h - f, f) + [(px * (1 - f / max(B * oben, 1e-6)), py * (1 - f / max(T * o2, 1e-6)), h) for px, py, _ in ring(B * oben, T * o2, h, f)]
            F = [tuple(range(7, -1, -1)), tuple(range(16, 24))]
            for r in (0, 8): F += [(r + k, r + (k + 1) % 8, r + 8 + (k + 1) % 8, r + 8 + k) for k in range(8)]
        with s.bei(x, y, z, rz=dreh): s.netz(V, F, 25)
        return s
    def zyl(s, x, y, z, r, h, n=12, r2=None, fase=0, achse='z', deckel=True, dreh=0):
        r2 = r if r2 is None else r2; pr = [(r, 0), (r2, h)] if fase <= 0 else [(r, 0), (r2, h - fase), (max(0, r2 - fase), h)]
        k = dict(z={}, y=dict(rx=-pi / 2), x=dict(ry=pi / 2))[achse]
        with s.bei(x, y, z, **k): s.dreh(pr, n, deckel, dreh)
        return s
    def dreh(s, profil, n=12, deckel=True, dreh=0, winkel=None, stauch=1.0):
        V, F, R = [], [], []
        for r, h in profil:
            if r <= 1e-6: R.append([len(V)]); V.append((0, 0, h))
            else: R.append(list(range(len(V), len(V) + n))); V += [(math.cos(2 * pi * (k + dreh) / n) * r, math.sin(2 * pi * (k + dreh) / n) * r * stauch, h) for k in range(n)]
        for a, b in zip(R, R[1:]):
            for k in range(n):
                k2 = (k + 1) % n
                if len(a) == 1 and len(b) == 1: continue
                if len(a) == 1: F.append((a[0], b[k2], b[k])[::-1] if False else (a[0], b[k2], b[k]))
                elif len(b) == 1: F.append((a[k], a[k2], b[0]))
                else: F.append((a[k], a[k2], b[k2], b[k]))
        if deckel:
            if len(R[0]) > 1: F.append(tuple(R[0][::-1]))
            if len(R[-1]) > 1: F.append(tuple(R[-1]))
        return s.netz(V, F, winkel)
    def kugel(s, x, y, z, r, n=12, von=-90, bis=90, dreh=0):
        rx, ry, rz = r if hasattr(r, '__len__') else (r, r, r); m = max(3, n // 2); W = [math.radians(von + (bis - von) * k / m) for k in range(m + 1)]
        with s.bei(x, y, z, s_=(rx, ry, rz), rz=dreh): s.dreh([(max(0, math.cos(w)) if abs(math.cos(w)) > 1e-4 else 0, math.sin(w)) for w in W], n, True, 0, 75)
        return s
    def kuppel(s, x, y, z, r, h=None, n=16): h = r if h is None else h; return s.kugel(x, y, z, (r, r, h), n, 0, 90)
    def schlauch(s, pkt, rad, n=6, kappen=True, flach=1.0, winkel=80, farben=None):
        P = np.asarray(pkt, float); m = len(P); R = rad if hasattr(rad, '__len__') else [rad] * m; V, F, C = [], [], []; vor = None
        for i in range(m):
            d = P[min(m - 1, i + 1)] - P[max(0, i - 1)]; d /= np.linalg.norm(d) + 1e-9
            if vor is None: a = np.array([0, 0, 1.]) if abs(d[2]) < .9 else np.array([1., 0, 0])
            else: a = vor
            u = np.cross(a, d); u /= np.linalg.norm(u) + 1e-9; v = np.cross(d, u); vor = v
            for k in range(n): w = 2 * pi * k / n; V.append(P[i] + (u * math.cos(w) + v * math.sin(w) * flach) * R[i]); C.append(farben[i] if farben is not None else (0, 0, 0))
        for i in range(m - 1):
            for k in range(n): a, b = i * n + k, i * n + (k + 1) % n; F.append((a, b, b + n, a + n))
        if kappen: F.append(tuple(range(n - 1, -1, -1))); F.append(tuple(range((m - 1) * n, m * n)))
        return s.netz(V, F, winkel, C if farben is not None else None)
    def stab(s, a, b, r, n=6, r2=None): return s.schlauch([a, b], [r, r if r2 is None else r2], n, winkel=50)
    def zug(s, poly, h, z=0, oben=1.0):
        """2D-Vieleck (gegen den Uhrzeigersinn, x/y) nach oben ziehen"""
        n = len(poly); V = [(x, y, z) for x, y in poly] + [(x * oben, y * oben, z + h) for x, y in poly]; fl = sum(poly[i][0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * poly[i][1] for i in range(n))
        F = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] + [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)]
        if fl < 0: F = [f[::-1] for f in F]
        # konkave Deckel sauber zerlegen
        from mathutils.geometry import tessellate_polygon
        t = tessellate_polygon([[Vector((x, y, 0)) for x, y in poly]]); F = F[2:]
        for a, b, c in t:
            q = (poly[b][0] - poly[a][0]) * (poly[c][1] - poly[a][1]) - (poly[b][1] - poly[a][1]) * (poly[c][0] - poly[a][0])
            if q < 0: a, b, c = c, b, a
            F += [(a + n, b + n, c + n), (c, b, a)]
        return s.netz(V, F, 30)
    def profil(s, poly, breite, x=0, y=0, z=0, rz=0):
        """Seitenriss (y = Länge, z = Höhe) quer in x-Richtung ausziehen"""
        with s.bei(x, y, z, rz=rz):
            with s.bei(-breite / 2, 0, 0): s.M = s.M @ np.array([[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 1]], float); s.zug(poly, breite)
        return s
    # ---- Dächer und Bauteile ----
    def satteldach(s, x, y, z, b, t, h, ueber=.03, dicke=.018, dreh=0, giebel=None):
        """First in y-Richtung; b in x. giebel: Stoffname für die Giebelwand"""
        B, T = b / 2 + ueber, t / 2 + ueber; k = h / (b / 2); zu = -ueber * k
        with s.bei(x, y, z, rz=dreh):
            for se in (-1, 1): s.netz([(se * B, -T, zu), (se * B, T, zu), (0, T, h), (0, -T, h), (se * B, -T, zu + dicke), (se * B, T, zu + dicke), (0, T, h + dicke), (0, -T, h + dicke)], [(4, 5, 6, 7) if se > 0 else (7, 6, 5, 4), (0, 3, 2, 1) if se > 0 else (1, 2, 3, 0), (0, 1, 5, 4) if se > 0 else (4, 5, 1, 0), (1, 2, 6, 5) if se > 0 else (5, 6, 2, 1), (3, 0, 4, 7) if se > 0 else (7, 4, 0, 3)], 10)
            if giebel:
                alt = s.st
                if isinstance(giebel, str): s.stoff(giebel)
                else: s.st = giebel
                for y0, r in ((-t / 2, 0), (t / 2, 1)): f = (0, 1, 2) if not r else (2, 1, 0); s.netz([(-b / 2, y0, 0), (b / 2, y0, 0), (0, y0, h)], [f], 10)
                s.st = alt
        return s
    def walmdach(s, x, y, z, b, t, h, ueber=.03, first=.4, dicke=.015, dreh=0):
        B, T = b / 2 + ueber, t / 2 + ueber; g = max(0, t / 2 * first)
        with s.bei(x, y, z, rz=dreh):
            zu = -ueber * h / (b / 2) * .6; V = [(-B, -T, zu), (B, -T, zu), (B, T, zu), (-B, T, zu), (0, -g, h), (0, g, h), (-B, -T, zu + dicke), (B, -T, zu + dicke), (B, T, zu + dicke), (-B, T, zu + dicke)]
            s.netz(V, [(3, 2, 1, 0), (6, 7, 4), (7, 8, 5, 4), (8, 9, 5), (9, 6, 4, 5), (0, 1, 7, 6), (1, 2, 8, 7), (2, 3, 9, 8), (3, 0, 6, 9)], 10)
        return s
    def zeltdach(s, x, y, z, r, h, n=4, ueber=0, dicke=.012, kurve=0, dreh=None):
        with s.bei(x, y, z, rz=(pi / n if dreh is None else dreh)):
            pr = [(r + ueber, -dicke), (r + ueber, 0)] + [((r + ueber) * (1 - t) * (1 - kurve * 4 * t * (1 - t)), h * t) for t in ((.25, .5, .75) if kurve else ())] + [(0, h)]; s.dreh(pr, n, True, 0, 20)
        return s
    def haus(s, x, y, b, t, h, dach=.12, wand='putz', dachst='stroh', dreh=0, z=0, walm=False, ueber=.035, tuer=True, fenster=0, wf=None, df=None, sockel=0):
        with s.bei(x, y, z, rz=dreh):
            if sockel:
                with s.mit('stein'): s.quader(0, 0, 0, b * 1.06, t * 1.06, sockel)
            s.stoff(wand, wf); w = s.st; s.quader(0, 0, 0, b, t, h)
            s.stoff(dachst, df)
            if walm: s.walmdach(0, 0, h, b, t, dach, ueber)
            else: s.satteldach(0, 0, h, b, t, dach, ueber, giebel=w)
            if tuer:
                with s.mit('dunkelholz', f=.6): s.quader(0, t / 2, 0, min(.06, b * .3), .008, min(.085, h * .75))
            for k in range(fenster):
                with s.mit('fenster'):
                    yy = -t / 2 + t * (k + 1) / (fenster + 1)
                    for se in (-1, 1): s.quader(se * b / 2, yy, h * .45, .008, .035, .04)
        return s
    def zinnen(s, x, y, z, b, t, h=.03, w=.03, rund=None, n=None):
        """Zinnenkranz um ein Rechteck (b, t) oder einen Kreis (rund=Radius)"""
        if rund:
            n = n or max(6, int(2 * pi * rund / (w * 2)))
            for k in range(n): a = 2 * pi * k / n; s.quader(x + math.cos(a) * rund, y + math.sin(a) * rund, z, w * .7, w, h, dreh=a)
            return s
        for se in (-1, 1):
            for l, q, o in ((b, t, 0), (t, b, 1)):
                m = max(2, int(l / (w * 2)) + 1)
                for k in range(m): p = -l / 2 + l * k / (m - 1); s.quader(x + (p if not o else se * q / 2), y + (se * q / 2 if not o else p), z, w if not o else w * .7, w * .7 if not o else w, h)
        return s
    def saeulen(s, pkt, r, h, n=8, z=0):
        for x, y in pkt: s.zyl(x, y, z, r, h, n, r * .85); s.quader(x, y, z + h, r * 2.6, r * 2.6, r * .7); s.quader(x, y, z, r * 2.6, r * 2.6, r * .5)
        return s
    def treppe(s, x, y, z, b, t, h, n=4, dreh=0):
        with s.bei(x, y, z, rz=dreh):
            for k in range(n): s.quader(0, t * (n - k) / n / 2 , h * k / n, b, t * (n - k) / n, h / n)
        return s
    def fahne(s, x, y, z, h=.2, b=.11, t=.065, stange='dunkelholz'):
        with s.mit(stange): s.zyl(x, y, z, .006, h, 5)
        with s.mit('volk'):
            V = []; n = 5
            for k in range(n + 1): u = k / n; w = math.sin(u * 5) * .014 * u; V += [(x + u * b, y + w, z + h - .008 - u * .006), (x + u * b, y + w, z + h - .008 - t - u * .006)]
            F = []
            for k in range(n): a = 2 * k; F += [(a, a + 1, a + 3, a + 2), (a + 2, a + 3, a + 1, a)]
            s.netz(V, F, 80)
        return s
    def rad(s, x, y, z, r, b=.02, sp=6, reifen='dunkelholz', knochen=None):
        """Speichenrad, Achse in x"""
        with s.bei(x, y, z, knochen=knochen):
            with s.mit(reifen):
                n = 14; V, F = [], []
                for k in range(n): a = 2 * pi * k / n; V += [(xx, math.cos(a) * rr, math.sin(a) * rr) for xx, rr in ((-b / 2, r), (b / 2, r), (b / 2, r * .8), (-b / 2, r * .8))]
                for k in range(n):
                    for q in range(4): a, c = k * 4 + q, k * 4 + (q + 1) % 4; d, e = ((k + 1) % n) * 4 + q, ((k + 1) % n) * 4 + (q + 1) % 4; F.append((a, c, e, d))
                s.netz(V, F, 30); s.zyl(-b * .8, 0, 0, r * .18, b * 1.6, 8, achse='x')
                for k in range(sp):
                    a = 2 * pi * k / sp; s.stab((0, 0, 0), (0, math.cos(a) * r * .85, math.sin(a) * r * .85), b * .26, 4)
        return s
    def reifen(s, x, y, z, r, b=.04, knochen=None, felge='stahl'):
        with s.bei(x, y, z, knochen=knochen):
            with s.mit('gummi'): s.bei; s._quer([(r * .82, -b / 2), (r, -b * .3), (r, b * .3), (r * .82, b / 2)], 14)
            with s.mit(felge): s._quer([(0, -b * .42), (r * .6, -b * .46), (r * .62, b * .46), (0, b * .42)], 10)
        return s
    def _quer(s, profil, n):
        with s.bei(ry=pi / 2): s.dreh([(max(r, 0), h) for r, h in profil], n)
    def gestein(s, x, y, z, r, saat=0, n=2, rauh=.25, stauch=.8):
        """unregelmäßiger Felsbrocken"""
        from mathutils import noise
        V, F = ico(n); q = np.random.default_rng(abs(int(saat))).random(3) * 40; W = []
        for v in V: d = 1 + rauh * (noise.noise(Vector(v * 1.3 + q)) * 1.6 + .5 * noise.noise(Vector(v * 3.1 + q))); W.append((v[0] * d, v[1] * d, v[2] * d * stauch))
        with s.bei(x, y, z, s_=r if hasattr(r, '__len__') else (r, r, r)): s.netz(W, F, 28)
        return s
    def laub(s, x, y, z, b, h, lage, farbe, rz=0, rx=0, ry=0, normale=None, unten=False, wind=1.0, mitte=None):
        """Blattkarte aus dem Laub-Atlas (lage 0..7); unten: Fußpunkt unten statt Mitte"""
        with s.bei(x, y, z, rz=rz, rx=rx, ry=ry):
            z0 = 0 if unten else -h / 2; V = np.array([(-b / 2, 0, z0), (b / 2, 0, z0), (b / 2, 0, z0 + h), (-b / 2, 0, z0 + h)]); W = (np.c_[V, np.ones(4)] @ s.M.T)[:, :3]
            s.karten.append((W, lage, rgb(farbe), normale, wind, None if mitte is None else (s.M @ np.array([*mitte, 1]))[:3]))
        return s
    def dazu(s, o, x=0, y=0, z=0, rz=0, s_=1):
        """ein anderes Modell einsetzen"""
        with s.bei(x, y, z, rz=rz, s_=s_):
            R = s.M
            for V, F, A in zip(o.V, o.F, o.A):
                W = (np.c_[V, np.ones(len(V))] @ R.T)[:, :3]; basis = F.min() if len(F) else 0
                s.V.append(W); s.F.append(F - o._basis(F) + s.nv); s.nv += len(W); s.teilnr += 1; dr = A.get('dr')
                if dr: c_, *q = dr; q = (R @ np.array([*q, 1]))[:3]; dw = math.atan2(R[1, 0], R[0, 0]) / (2 * pi) * 64; c_ = c_ if c_ >= 193 else 1 + (c_ - 1) // 64 * 64 + int(round((c_ - 1) % 64 + dw)) % 64; dr = (c_, *q)
                s.A.append({**A, 'teil': s.teilnr, 'kn': A['kn'] if s.kn == 0 else s.kn, 'dr': dr})
            for x_, z_, y_, st_ in o.anker.get('rauch', []): p_ = (np.linalg.inv(alt_) @ R @ np.array([x_, -y_, z_, 1])) if False else R @ np.array([x_, -y_, z_, 1]); s.anker.setdefault('rauch', []).append([round(float(p_[0]), 3), round(float(p_[2]), 3), round(float(-p_[1]), 3), st_])
            for kk_ in o.karten:
                W, l, f, n, wi, mi = kk_[:6]; s.karten.append(((np.c_[W, np.ones(4)] @ R.T)[:, :3], l, f, n if n is None else tuple(R[:3, :3] @ np.array(n)), wi, None if mi is None else (R @ np.array([*mi, 1]))[:3]) + tuple(kk_[6:]))
        return s
    def _basis(s, F):
        off = 0
        for V, G in zip(s.V, s.F):
            if G is F: return off
            off += len(V)
        return 0
    # ---- weiche Körper aus Abstandsfeldern ----
    def weich(s, teile, zelle=.012, k=.02, dreiecke=600, winkel=70, muster=None):
        """teile: Liste von dict(a, b, r, r2, farbe/stoff, kn, flach=(sx,sy,sz)|None). Kapseln werden weich verschmolzen; Farbe, Knochen vom nächsten Teil."""
        from skimage.measure import marching_cubes
        import fast_simplification
        A = [np.array(t['a'], float) for t in teile]; B_ = [np.array(t.get('b', t['a']), float) for t in teile]; R1 = [t['r'] for t in teile]; R2 = [t.get('r2', t['r']) for t in teile]
        lo = np.min([np.minimum(a, b) - max(r, q) for a, b, r, q in zip(A, B_, R1, R2)], 0) - .03; hi = np.max([np.maximum(a, b) + max(r, q) for a, b, r, q in zip(A, B_, R1, R2)], 0) + .03
        n = np.ceil((hi - lo) / zelle).astype(int) + 1; gx, gy, gz = np.meshgrid(*[lo[i] + np.arange(n[i]) * zelle for i in range(3)], indexing='ij')
        def dist(P, j):
            a, b, r, q = A[j], B_[j], R1[j], R2[j]; fl = teile[j].get('flach'); d = b - a; l = float(d @ d); v = P - a; t = np.clip((v @ d) / l, 0, 1) if l > 1e-12 else np.zeros(P.shape[:-1]); w = v - t[..., None] * d
            if fl is not None: w = w / np.array(fl)
            return np.sqrt((w * w).sum(-1)) - (r + (q - r) * t)
        P = np.stack([gx, gy, gz], -1); D = None
        for j in range(len(teile)):
            e = dist(P, j)
            if D is None: D = e
            else: kk = teile[j].get('k', k); h = np.clip(.5 + .5 * (D - e) / kk, 0, 1); D = D * (1 - h) + e * h - kk * h * (1 - h)
        V, F, _, _ = marching_cubes(D, 0, spacing=(zelle,) * 3); V += lo; F = F[:, ::-1]
        if len(F) > dreiecke: V, F = fast_simplification.simplify(V.astype(np.float32), F.astype(np.int32), target_reduction=1 - dreiecke / len(F), agg=5)
        # Umlaufsinn prüfen
        c = V[F]; vol = (np.cross(c[:, 0], c[:, 1]) * c[:, 2]).sum()
        if vol < 0: F = F[:, ::-1]
        E = np.stack([dist(np.asarray(V, float), j) - teile[j].get('vor', 0) for j in range(len(teile))], -1); nah = E.argmin(-1)
        farben, mats = [], {}
        KN = np.array([t.get('kn', s.kn) for t in teile]); b0 = KN[nah]; fr = E[np.arange(len(V)), nah]; b1 = b0.copy(); g = np.ones(len(V))
        for i in range(len(V)):
            an = [(E[i, j], KN[j]) for j in range(len(teile)) if KN[j] != b0[i]]
            if an: e, kb = min(an); q = (e - fr[i]) / .05; 
            if an and q < 1: b1[i] = kb; g[i] = .5 + .5 * max(0, q)
        # nach Stoff aufteilen (je Dreieck: Mehrheit)
        st = [t['st'] if 'st' in t else s.st for t in teile]
        def stv(t):
            if isinstance(t, tuple): return t
            alt = s.st; s.stoff(*t) if isinstance(t, (list,)) else s.stoff(t); r = s.st; s.st = alt; return r
        st = [stv(t) for t in st]; schl = [(x[1], x[2], x[3], x[4]) for x in st]; ids = {k: i for i, k in enumerate(dict.fromkeys(schl))}; sid = np.array([ids[k] for k in schl])[nah]
        fc = np.array([x[0] for x in st], float)[nah]
        if muster is not None: fc = np.array([muster(v, c) for v, c in zip(V, fc)])
        ft = np.array([np.bincount(sid[f]).argmax() for f in F]); alt = s.st
        for kq, i in ids.items():
            m = F[ft == i]
            if not len(m): continue
            u, inv = np.unique(m, return_inverse=True); s.st = ((.5, .5, .5),) + kq; s.netz(V[u], inv.reshape(-1, 3), winkel, fc[u], (b0[u], b1[u]), g[u])
        s.st = alt; return s

def ico(n):
    t = (1 + 5**.5) / 2; V = [(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]
    V = [np.array(v) / np.linalg.norm(v) for v in V]; F = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    for _ in range(n - 1):
        c = {}; G = []
        def m(a, b):
            k = (min(a, b), max(a, b))
            if k not in c: v = V[a] + V[b]; c[k] = len(V); V.append(v / np.linalg.norm(v))
            return c[k]
        for a, b, d in F: x, y, z = m(a, b), m(b, d), m(d, a); G += [(a, x, z), (b, y, x), (d, z, y), (x, y, z)]
        F = G
    return V, F

# ---------- Ausgabe ----------
_hem = None
def _strahlen(n=36):
    global _hem
    if _hem is None:
        r = []
        for i in range(n): u = (i + .5) / n; w = i * 2.39996; q = math.sqrt(u); r.append((q * math.cos(w), q * math.sin(w), math.sqrt(1 - u)))
        _hem = np.array(r)
    return _hem

def backen(o, boden=True, ao=1.0, reich=None):
    """Form -> Vertexdaten (ein Datensatz je eindeutiger Ecke)"""
    if o.V: V = np.concatenate(o.V); F = np.concatenate(o.F)
    else: V = np.zeros((0, 3)); F = np.zeros((0, 3), int)
    nt = len(F); P = V[F] if nt else np.zeros((0, 3, 3)); n = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); fl = np.linalg.norm(n, axis=1); gut = fl > 1e-10
    teil = np.concatenate([[k] * a['n'] for k, a in enumerate(o.A)]).astype(int) if nt else np.zeros(0, int); F, n, fl, teil = F[gut], n[gut], fl[gut], teil[gut]; fn = n / fl[:, None]
    # Normalen je Ecke mit Glättungswinkel
    nach = {}
    for t in range(len(F)):
        for k in range(3): nach.setdefault((int(F[t, k])), []).append(t)
    ecken, index, tab = [], [], {}
    off = np.cumsum([0] + [len(v) for v in o.V]); cosw = np.array([math.cos(math.radians(a['w'])) for a in o.A]) if o.A else np.zeros(0)
    for t in range(len(F)):
        a = o.A[teil[t]]; cw = cosw[teil[t]]
        for k in range(3):
            i = int(F[t, k]); N = nach[i]
            m = sum((n[q] for q in N if fn[q] @ fn[t] >= cw), np.zeros(3)); m = m / (np.linalg.norm(m) + 1e-12); s_ = (i, int(teil[t]), round(m[0], 2), round(m[1], 2), round(m[2], 2)); j = tab.get(s_)
            if j is None:
                j = tab[s_] = len(ecken); lok = i - off[teil[t]]; c = a['farben'][lok] if a['farben'] is not None else a['c'][0]
                if a['knochen'] is not None: b0, b1, g = int(a['knochen'][0][lok]), int(a['knochen'][1][lok]), float(a['gew'][lok])
                else: b0 = b1 = a['kn']; g = 1.
                ecken.append((V[i], m, c, a['c'][1:], b0, b1, g, a.get('dr')))
            index.append(j)
    # Umgebungsverschattung
    if ecken:
        PV = np.array([e[0] for e in ecken]); NV = np.array([e[1] for e in ecken]); gr = float(np.max(PV.max(0) - PV.min(0))); w = reich or min(.5, gr * .5); polys = F.tolist(); vs = [Vector(v) for v in V]
        if boden: k = len(vs); q = gr * 3; vs += [Vector((-q, -q, -.001)), Vector((q, -q, -.001)), Vector((q, q, -.001)), Vector((-q, q, -.001))]; polys = polys + [(k, k + 1, k + 2), (k, k + 2, k + 3)]
        baum = BVHTree.FromPolygons(vs, polys); H = _strahlen(); AO = np.empty(len(ecken)); cache = {}
        for i in range(len(ecken)):
            nn = NV[i]; sl = (round(PV[i][0], 3), round(PV[i][1], 3), round(PV[i][2], 3), round(nn[0], 1), round(nn[1], 1), round(nn[2], 1))
            if sl in cache: AO[i] = cache[sl]; continue
            u = np.cross(nn, (0, 0, 1.) if abs(nn[2]) < .9 else (1., 0, 0)); u /= np.linalg.norm(u) + 1e-12; v = np.cross(nn, u); D = H[:, :1] * u + H[:, 1:2] * v + H[:, 2:] * nn; p = Vector(PV[i] + nn * .004); tr = 0.
            for d in D:
                h = baum.ray_cast(p, Vector(d), w)
                if h[0] is not None: tr += 1 - (h[3] / w)**1.3
            AO[i] = cache[sl] = max(.12, 1 - ao * 1.05 * tr / len(D))
    else: AO = []
    return ecken, index, AO

def ausgeben(modelle, pfad, melden=True):
    """modelle: {name: Form | (Form, optionen)} -> gepackte Datei: JSON-Kopf + Binärdaten (gzip)"""
    kopf, B = {}, bytearray()
    for name, o in modelle.items():
        opt = {}
        if isinstance(o, tuple): o, opt = o
        ecken, index, AO = backen(o, opt.get('boden', True), opt.get('ao', 1.0), opt.get('reich'))
        allep = [e[0] for e in ecken] + [w for k in o.karten for w in k[0]]; q = max(1e-3, float(np.abs(np.array(allep)).max())); s = q / 32000; e_ = dict(q=s)
        v = bytearray()
        for (p, n, c, st, b0, b1, g, dr), a in zip(ecken, AO):
            x, y, z = p; nx, ny, nz = n; kb = (b0, b1, int(g * 255), 0) if not dr else (dr[0], *[max(0, min(255, int(round(q_ * 80 + 128)))) for q_ in (dr[1], dr[3], -dr[2])])
            v += struct.pack('<4h4b4B4B4B', int(round(x / s)), int(round(z / s)), int(round(-y / s)), 0, int(round(nx * 127)), int(round(nz * 127)), int(round(-ny * 127)), 0, *[int(max(0, min(1, k)) * 255) for k in c], int(a * 255), st[0], int(st[1] * 255), int(st[2] * 255), st[3], *kb)
        ix = np.array(index, np.uint16 if len(ecken) < 65536 else np.uint32); e_.update(o=len(B), n=len(ecken), i=len(ix), w=2 if ix.dtype == np.uint16 else 4); B += v; B += ix.tobytes(); B += b'\0' * (-len(B) % 4)
        if o.karten:
            v = bytearray(); ix = []
            for kk_ in o.karten:
                W, lage, f, nrm, wind, mi = kk_[:6]; ur = kk_[6] if len(kk_) > 6 else (0, 1)
                k0 = len(v) // 24; nn = np.cross(W[1] - W[0], W[2] - W[0]); nn /= np.linalg.norm(nn) + 1e-12
                for k in range(4):
                    m = np.array(nrm, float) if nrm is not None else (W[k] - mi if mi is not None else nn); m = m / (np.linalg.norm(m) + 1e-12); u, vv = ((0, 1), (1, 1), (1, 0), (0, 0))[k]; u = ur[0] + (ur[1] - ur[0]) * u; ux = (lage % 4 + .02 + u * .96) / 4; uy = (lage // 4 + .02 + vv * .96) / 2; x, y, z = W[k]; a = 1. if mi is None else float(np.clip(.55 + .6 * m[2] , .35, 1))
                    v += struct.pack('<4h4b4B4B4B', int(round(x / s)), int(round(z / s)), int(round(-y / s)), 0, int(m[0] * 127), int(m[2] * 127), int(-m[1] * 127), 0, *[int(max(0, min(1, q_)) * 255) for q_ in f], int(a * 255), int(ux * 255), int(uy * 255), int(min(1, wind * (vv == 0 or mi is not None) * .5) * 255), 0, 0, 0, 0, 0)
                ix += [k0, k0 + 1, k0 + 2, k0, k0 + 2, k0 + 3]
            e_.update(lo=len(B), ln=len(v) // 24, li=len(ix)); B += v; B += np.array(ix, np.uint16).tobytes(); B += b'\0' * (-len(B) % 4)
        if o.gelenke: e_['g'] = [[e, round(p[0], 4), round(p[2], 4), round(-p[1], 4)] for e, p in o.gelenke]
        if o.anker: e_['a'] = o.anker
        P = np.array(allep); e_['b'] = [round(float(x), 3) for x in (P[:, 0].min(), P[:, 2].min(), -P[:, 1].max(), P[:, 0].max(), P[:, 2].max(), -P[:, 1].min())]; e_.update(opt.get('daten', {})); kopf[name] = e_
    k = json.dumps(kopf, separators=(',', ':')).encode(); k += b' ' * (-len(k) % 4); roh = struct.pack('<I', len(k)) + k + bytes(B); d = gzip.compress(roh, 9); open(pfad, 'wb').write(d)
    if melden: print(os.path.basename(pfad), len(modelle), 'Modelle', sum(e['i'] + e.get('li', 0) for e in kopf.values()) // 3, 'Dreiecke', len(d) // 1024, 'KB', flush=True)
