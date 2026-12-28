# Pergament der unerforschten Karte: glattes Papier (papier.webp) und acht Tuschezeichnungen als Atlas (tusche.webp, 4x2 Bilder zu 512).
import math, random, sys
import numpy as np, cairocffi as cairo
from PIL import Image
Z = sys.argv[1] if len(sys.argv) > 1 else 'public/daten3d/boden'
S = 512
class Blatt:
    """Zeichenfläche mit leicht zittriger Feder: Koordinaten 0..1, Strichstärke in Pixeln"""
    def __init__(s, saat, gr=.94): s.f = cairo.ImageSurface(cairo.FORMAT_A8, S * 2, S * 2); s.c = cairo.Context(s.f); s.c.scale(2 * S, 2 * S); s.c.translate(.5, .5); s.c.scale(gr, gr); s.c.translate(-.5, -.5); s.c.set_line_cap(cairo.LINE_CAP_ROUND); s.c.set_line_join(cairo.LINE_JOIN_ROUND); s.r = random.Random(saat); s.ph = [s.r.uniform(0, 6.3) for _ in range(6)]
    def zitter(s, x, y, st): return (x + st * (math.sin(y * 41 + s.ph[0]) + .6 * math.sin(x * 73 + y * 29 + s.ph[1])), y + st * (math.sin(x * 37 + s.ph[2]) + .6 * math.sin(y * 67 - x * 31 + s.ph[3])))
    def kurve(s, P, zu=False, teile=14): # Catmull-Rom durch die Punkte
        n = len(P); L = []
        for i in range(n if zu else n - 1):
            a, b, c, d = [P[(i + k) % n] if zu else P[min(n - 1, max(0, i + k))] for k in (-1, 0, 1, 2)]
            for q in range(teile): t = q / teile; L.append(tuple(.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3) for k in (0, 1)))
        L.append(P[0] if zu else P[-1]); return L
    def weg(s, L, st=.0016): s.c.new_path(); [s.c.line_to(*s.zitter(x, y, st)) for x, y in L]
    def strich(s, L, w=5, a=1, druck=True, st=.0016):
        # Druck der Feder: in der Mitte kräftiger, an den Enden dünn
        n = len(L); L = [s.zitter(x, y, st) for x, y in L]
        for i in range(n - 1): t = i / max(1, n - 2); s.c.new_path(); s.c.move_to(*L[i]); s.c.line_to(*L[i + 1]); s.c.set_source_rgba(0, 0, 0, a); s.c.set_line_width(w / S * ((.42 + .58 * math.sin(math.pi * min(1, max(0, t)))) if druck else 1)); s.c.stroke()
    def linie(s, a, b, w=4, al=1, druck=True): n = 12; s.strich([(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n + 1)], w, al, druck)
    def flaeche(s, L, a=1): s.weg(L); s.c.close_path(); s.c.set_source_rgba(0, 0, 0, a); s.c.fill()
    def leeren(s, L): s.weg(L); s.c.close_path(); s.c.set_operator(cairo.OPERATOR_CLEAR); s.c.fill(); s.c.set_operator(cairo.OPERATOR_OVER)
    def schraffur(s, L, winkel, abstand, w=2, a=.75): # nur innerhalb der Fläche
        s.c.save(); s.weg(L); s.c.close_path(); s.c.clip(); cx, cy = math.cos(winkel), math.sin(winkel)
        for k in range(-60, 61): d = k * abstand + s.r.uniform(-.15, .15) * abstand; x, y = .5 - cy * d, .5 + cx * d; s.c.new_path(); s.c.move_to(x - cx, y - cy); s.c.line_to(x + cx, y + cy); s.c.set_line_width(w / S); s.c.set_source_rgba(0, 0, 0, a); s.c.stroke()
        s.c.restore()
    def kreis(s, x, y, r, w=4, a=1, von=0, bis=6.2832): n = 48; s.strich([(x + math.cos(von + (bis - von) * i / n) * r, y + math.sin(von + (bis - von) * i / n) * r) for i in range(n + 1)], w, a, False, .001)
    def wellen(s, y, x0, x1, n, h=.012, w=3.5, a=.9): b = (x1 - x0) / n; [s.strich(s.kurve([(x0 + b * i, y), (x0 + b * (i + .3), y - h), (x0 + b * (i + .62), y - h * .2), (x0 + b * (i + .95), y + h * .1)]), w, a) for i in range(n)]
    def bild(s):
        a = np.frombuffer(s.f.get_data(), np.uint8).reshape(S * 2, s.f.get_stride())[:, :S * 2]; return np.asarray(Image.fromarray(a.copy()).resize((S, S), Image.LANCZOS))

def rose():
    b = Blatt(1); m = .5
    for k in range(32): w = k * math.pi / 16; b.linie((m + math.cos(w) * .30, m + math.sin(w) * .30), (m + math.cos(w) * .325, m + math.sin(w) * .325), 2.5, .8, False)
    b.kreis(m, m, .30, 4); b.kreis(m, m, .325, 3); b.kreis(m, m, .20, 2.5, .8); b.kreis(m, m, .055, 4)
    for lang, breit, start in ((.27, .045, math.pi / 4), (.43, .062, 0)):
        for k in range(4):
            w = start + k * math.pi / 2 - math.pi / 2; sp = (m + math.cos(w) * lang, m + math.sin(w) * lang)
            for sei in (-1, 1):
                q = w + sei * math.pi / 4; e = (m + math.cos(q) * breit, m + math.sin(q) * breit); D = [(m, m), e, sp]; b.leeren(D)
                if sei > 0: b.flaeche(D, .92)
                else: b.schraffur(D, w + .9, .012, 1.6, .5)
                b.linie(e, sp, 3.2, 1, False); b.linie((m, m), sp, 3.2, 1, False); b.linie((m, m), e, 2.4, 1, False)
    # Lilie im Norden
    b.leeren(b.kurve([(.5, .012), (.53, .055), (.5, .085), (.47, .055)], True)); b.strich(b.kurve([(.5, .008), (.522, .045), (.5, .078), (.478, .045), (.5, .008)]), 3.5); b.strich(b.kurve([(.49, .072), (.455, .06), (.445, .032), (.462, .028)]), 3.5); b.strich(b.kurve([(.51, .072), (.545, .06), (.555, .032), (.538, .028)]), 3.5); b.linie((.468, .083), (.532, .083), 4); return b
def gebirge():
    b = Blatt(2)
    for x, y, h, br in ((.30, .56, .26, .15), (.70, .55, .30, .16), (.50, .62, .42, .21), (.18, .70, .20, .13), (.84, .70, .22, .13), (.36, .76, .24, .14), (.66, .77, .26, .15)):
        g = (x + b.r.uniform(-.012, .012), y - h); li = [(x - br, y), (x - br * .72, y - h * .26), (x - br * .5, y - h * .36), (x - br * .3, y - h * .68), g]; re = [g, (x + br * .2, y - h * .72), (x + br * .42, y - h * .5), (x + br * .62, y - h * .24), (x + br, y)]; gr = [g, (x + br * .06, y - h * .78), (x - br * .05, y - h * .55), (x + br * .10, y - h * .3), (x + br * .02, y - h * .06)]
        A, B, C = b.kurve(li, teile=6), b.kurve(re, teile=6), b.kurve(gr, teile=6); b.leeren(A + B); b.schraffur(C[::-1] + B, 1.05, .0125, 2.2, .85); b.schraffur(C[len(C) // 2:][::-1] + B[:len(B) // 2], .55, .014, 1.6, .5); b.strich(A, 5.5, 1, False); b.strich(B, 5.5, 1, False); b.strich(C, 3, .9)
        for q in (.35, .55): b.strich(b.kurve([(x - br * .55 * q * 1.6, y - h * (1 - q) * .55), (x - br * .3 * q * 1.6, y - h * (1 - q) * .42), (x - br * .36 * q * 1.6, y - h * (1 - q) * .2)]), 2.2, .7)
    for k in range(9): x = .1 + k * .1; b.strich([(x - .03, .815 + .012 * math.sin(k * 2)), (x + .03, .82 + .012 * math.sin(k * 2))], 2.5, .6)
    return b
def schiff():
    b = Blatt(3); rumpf = b.kurve([(.17, .615), (.24, .74), (.36, .785), (.60, .785), (.74, .735), (.845, .585)], teile=8); deck = b.kurve([(.845, .585), (.74, .625), (.72, .655), (.50, .668), (.33, .655), (.29, .60), (.17, .575), (.17, .615)], teile=6)
    for x, y0, seg in ((.33, .20, ((.27, .36, .10), (.40, .56, .13))), (.53, .10, ((.16, .29, .11), (.33, .57, .165))), (.725, .24, ((.29, .39, .075), (.43, .56, .10)))):
        b.linie((x, y0), (x, .66), 5, 1, False)
        for a, u, br in seg:
            q = [(x - br, a), (x + br, a - .005), (x + br * 1.10, (a + u) / 2), (x + br * .92, u), (x, u - .028), (x - br * .92, u), (x - br * .80, (a + u) / 2)]; L = b.kurve(q[:2], teile=4) + b.kurve(q[1:4], teile=8) + b.kurve(q[3:6], teile=8) + b.kurve([q[5], q[6], q[0]], teile=8); b.leeren(L); b.strich(L + L[:1], 4.2, 1, False)
            R = b.kurve([(x + br * .35, a), (x + br * .55, (a + u) / 2), (x + br * .30, u - .016)], teile=8) + [L[0]][:0]; b.schraffur(R + b.kurve([q[3], q[2], q[1]], teile=8), 1.35, .013, 1.7, .6)
        fl = b.kurve([(x, y0), (x + .05, y0 - .018), (x + .09, y0 + .004), (x + .12, y0 - .012)]) + b.kurve([(x + .12, y0 + .016), (x + .08, y0 + .028), (x + .04, y0 + .012), (x, y0 + .028)]); b.flaeche(fl, .95)
    b.leeren(rumpf + deck); b.schraffur(rumpf + deck, .12, .0165, 2, .7); b.strich(rumpf, 6, 1, False); b.strich(deck, 5, 1, False); b.strich(b.kurve([(.845, .585), (.93, .50)]), 5); b.linie((.93, .50), (.725, .26), 2, .8); b.linie((.725, .24), (.53, .12), 2, .7); b.linie((.53, .12), (.33, .21), 2, .7); b.linie((.33, .21), (.18, .575), 2, .8)
    for k in range(6): b.kreis(.36 + k * .062, .712, .008, 3)
    b.wellen(.80, .06, .94, 8, .020, 4.5); b.wellen(.842, .10, .90, 7, .016, 3.5, .8); b.wellen(.88, .20, .80, 5, .014, 3, .6); return b
def schlange():
    b = Blatt(4, .88); wy = .70
    def bogen(x0, x1, h, d):
        m = (x0 + x1) / 2; A = b.kurve([(x0, wy + .02), (x0 + (m - x0) * .35, wy - h * .72), (m, wy - h), (x1 - (x1 - m) * .35, wy - h * .72), (x1, wy + .02)]); I = b.kurve([(x1 - d, wy + .02), (x1 - d - (x1 - m) * .22, wy - (h - d) * .66), (m, wy - h + d), (x0 + d + (m - x0) * .22, wy - (h - d) * .66), (x0 + d, wy + .02)]); b.leeren(A + I); b.schraffur(I + [((x0 + x1) / 2, wy - h + d * .5)] + [(p[0] * .5 + m * .5 + (p[0] - m) * .42, p[1] - d * .42) for p in I[::-1]], .4, .012, 1.8, .7); b.strich(A, 5.5, 1, False); b.strich(I, 4.5, 1, False)
        for k in range(5): t = (k + .7) / 5.4; q = A[int(t * (len(A) - 1))]; w = math.atan2(q[1] - (wy - h * .25), q[0] - m); b.flaeche([(q[0] - .015 * math.sin(w), q[1] + .015 * math.cos(w)), (q[0] + math.cos(w) * .035, q[1] + math.sin(w) * .035), (q[0] + .015 * math.sin(w), q[1] - .015 * math.cos(w))], .9)
    bogen(.60, .80, .17, .058); bogen(.36, .62, .25, .07)
    hals = b.kurve([(.12, wy + .02), (.105, .55), (.145, .41), (.155, .33), (.11, .27)]); hi = b.kurve([(.225, .235), (.262, .33), (.232, .46), (.205, .57), (.215, wy + .02)]); kopf = b.kurve([(.11, .27), (.055, .285), (.012, .262), (.03, .225), (.09, .19), (.15, .165), (.21, .185), (.225, .235)])
    b.leeren(hals[::-1][::-1] + kopf + hi); b.schraffur([(p[0] - .045, p[1]) for p in hi] + hi[::-1], .35, .013, 1.8, .7); b.strich(hals, 5.5, 1, False); b.strich(hi, 5, 1, False); b.strich(kopf, 5.5, 1, False); b.strich(b.kurve([(.012, .262), (.06, .250), (.105, .243)]), 3.5); b.kreis(.125, .205, .010, 4.5); b.strich(b.kurve([(.012, .262), (-.0, .285), (.02, .305)]), 3); b.flaeche(b.kurve([(.17, .17), (.20, .10), (.235, .125), (.225, .20)], True), .9)
    for k in range(6): q = hi[int((k + .6) / 6.6 * (len(hi) - 1))]; b.flaeche([(q[0], q[1] - .018), (q[0] + .042, q[1] - .004), (q[0], q[1] + .018)], .9)
    s_ = b.kurve([(.835, wy + .02), (.85, .60), (.895, .545), (.93, .52)]); t_ = b.kurve([(.945, .555), (.915, .585), (.885, .64), (.88, wy + .02)]); b.strich(s_, 5, 1, False); b.strich(t_, 4, 1, False); b.flaeche(b.kurve([(.925, .535), (.905, .46), (.955, .485), (.995, .455), (.985, .52), (.945, .555)], True), .92)
    b.wellen(.715, .03, .97, 9, .020, 4.5); b.wellen(.762, .08, .92, 8, .016, 3.5, .8); b.wellen(.805, .16, .84, 6, .014, 3, .6); return b
def wald():
    b = Blatt(5); r = b.r; P = sorted([(r.uniform(.12, .88), r.uniform(.42, .82)) for _ in range(46)], key=lambda p: p[1]); Q = []
    for p in P:
        if all((p[0] - q[0]) ** 2 / 1.6 + (p[1] - q[1]) ** 2 * 2.4 > .0082 for q in Q) and ((p[0] - .5) / .42) ** 2 + ((p[1] - .62) / .24) ** 2 < 1: Q.append(p)
    for k, (x, y) in enumerate(Q):
        if k % 3 == 1:
            h = .17; b.linie((x, y - .03), (x, y), 5, 1, False)
            for q in range(4): yy = y - .02 - q * h * .24; br = .058 * (1 - q * .22); D = [(x - br, yy), (x, yy - h * .36), (x + br, yy)]; b.leeren(D); b.schraffur([(x, yy - h * .36), (x + br, yy), (x, yy)], 1.0, .011, 1.8, .8); b.linie(D[0], D[1], 3.8, 1, False); b.linie(D[1], D[2], 3.8, 1, False); b.strich(b.kurve([D[0], (x - br * .3, yy + .012), (x + br * .3, yy - .004), D[2]]), 3.5, 1, False)
        else:
            ra = r.uniform(.050, .062); my = y - .105; b.linie((x - .007, y - .06), (x - .009, y), 3.5, 1, False); b.linie((x + .007, y - .06), (x + .009, y), 3.5, 1, False); L = []
            for q in range(9): w = q * 6.2832 / 9; L += [(x + math.cos(w) * ra, my + math.sin(w) * ra * .95), (x + math.cos(w + .35) * ra * 1.2, my + math.sin(w + .35) * ra * 1.14)]
            K = b.kurve(L, True, 5); b.leeren(K); b.schraffur([(px * .82 + (x + .012) * .18, py) if px > x else (x + .012 + (px - x) * .1, py) for px, py in K], 1.05, .0115, 1.8, .75); b.strich(K, 4, 1, False)
        b.linie((x - .045, y + .006), (x + .06, y + .004), 2, .6)
    return b
def wal():
    b = Blatt(6); o = b.kurve([(.10, .60), (.115, .49), (.21, .405), (.36, .375), (.52, .41), (.66, .49), (.77, .52), (.835, .455)]); sch = b.kurve([(.835, .455), (.79, .37), (.845, .355), (.885, .405), (.935, .345), (.975, .375), (.925, .465), (.875, .49)]); u = b.kurve([(.875, .49), (.84, .585), (.74, .665), (.58, .70), (.36, .70), (.18, .675), (.10, .60)]); b.leeren(o + sch + u); b.schraffur(o + [(.835, .50), (.68, .555), (.50, .50), (.33, .465), (.20, .50), (.13, .585)], .22, .0125, 2, .72); b.strich(o, 6, 1, False); b.strich(sch, 5.5, 1, False); b.strich(u, 5.5, 1, False)
    b.strich(b.kurve([(.10, .60), (.18, .60), (.27, .625), (.33, .60)]), 4.5); b.kreis(.30, .55, .011, 4); b.strich(b.kurve([(.275, .53), (.30, .52), (.325, .535)]), 3)
    for k in range(5): b.strich(b.kurve([(.16 + k * .045, .633 + k * .004), (.27 + k * .05, .672), (.40 + k * .05, .682 - k * .006)]), 2.4, .8)
    F = b.kurve([(.42, .645), (.44, .75), (.53, .80), (.53, .72), (.50, .65)], teile=8); b.leeren(F); b.strich(F, 5, 1, False); b.schraffur(F, 1.2, .012, 1.8, .7)
    for s_ in (-1, 1):
        for l, h in ((.10, .14), (.065, .19), (.03, .215)): b.strich(b.kurve([(.27, .385), (.27 + s_ * l * .25, .385 - h * .8), (.27 + s_ * l * .8, .385 - h), (.27 + s_ * l * 1.25, .385 - h * .62)]), 3.8)
    b.wellen(.745, .03, .40, 4, .018, 4); b.wellen(.745, .60, .97, 4, .018, 4); b.wellen(.80, .12, .90, 7, .016, 3.5, .8); b.wellen(.845, .24, .78, 5, .014, 3, .6); return b
def wind():
    b = Blatt(7)
    def spirale(x, y, r, dr, w0, um=1.75): return [(x + math.cos(w0 + dr * t * 6.283 * um) * r * (1 - t) ** .8, y + math.sin(w0 + dr * t * 6.283 * um) * r * (1 - t) ** .8) for t in [i / 60 for i in range(58)]]
    for y0, y1, x0, x1, r, dr in ((.40, .36, .06, .62, .085, -1), (.50, .50, .02, .80, .10, 1), (.60, .64, .10, .56, .075, 1)):
        yy = y1; L = b.kurve([(x0, y0), (x0 + (x1 - x0) * .3, y0 - .018), (x0 + (x1 - x0) * .65, yy + .016), (x1, yy)], teile=16); cy = yy + dr * r; b.strich(L + spirale(x1, cy, r, dr, -dr * math.pi / 2), 6.5)
        for q in (.018, .036): b.strich([(p[0] + .03 + q, p[1] + dr * q * .8) for p in L[4:-6]], 2.6, .75)
    for x, y, l in ((.18, .30, .22), (.12, .70, .26), (.58, .74, .20), (.72, .32, .16)): b.strich(b.kurve([(x, y), (x + l * .4, y - .012), (x + l, y + .006)]), 3.2, .8)
    return b
def burg():
    b = Blatt(8)
    def turm(x, y, br, h, dach):
        K = [(x - br, y), (x - br, y - h), (x + br, y - h), (x + br, y)]; b.leeren(K); b.schraffur([(x + br * .25, y), (x + br * .25, y - h), (x + br, y - h), (x + br, y)], .15, .0125, 1.8, .7); b.linie(K[0], K[1], 5, 1, False); b.linie(K[2], K[3], 5, 1, False); D = [(x - br * 1.35, y - h), (x, y - h - dach), (x + br * 1.35, y - h)]; b.leeren(D); b.flaeche([(x, y - h - dach), (x + br * 1.35, y - h), (x + br * .1, y - h)], .85); b.linie(D[0], D[1], 4.5, 1, False); b.linie(D[1], D[2], 4.5, 1, False); b.linie(D[0], D[2], 4.5, 1, False); b.linie((x, y - h - dach), (x, y - h - dach - .055), 3, 1, False); b.flaeche([(x, y - h - dach - .055), (x + .045, y - h - dach - .042), (x, y - h - dach - .026)], .95)
        b.flaeche([(x - .008, y - h * .55), (x - .008, y - h * .72), (x + .008, y - h * .72), (x + .008, y - h * .55)], .9)
    hue = b.kurve([(.06, .84), (.18, .74), (.32, .68), (.50, .655), (.68, .68), (.82, .745), (.94, .84)])
    turm(.42, .60, .055, .20, .14); turm(.60, .60, .05, .27, .15)
    def mauer(x0, x1, y, h):
        K = [(x0, y), (x0, y - h), (x1, y - h), (x1, y)]; b.leeren(K); b.linie(K[0], K[1], 4.5, 1, False); b.linie(K[2], K[3], 4.5, 1, False); n = int((x1 - x0) / .032); w = (x1 - x0) / n
        for k in range(n): x = x0 + k * w; oben = y - h - (.022 if k % 2 == 0 else 0); b.linie((x, oben), (x + w, oben), 4.5, 1, False); b.linie((x, y - h), (x, y - h - .022), 4.5, 1, False)
        for q in range(9): x = b.r.uniform(x0 + .02, x1 - .05); yy = b.r.uniform(y - h * .85, y - .02); b.linie((x, yy), (x + .028, yy), 2.2, .7, False)
    mauer(.28, .72, .70, .13); turm(.27, .71, .045, .22, .12); turm(.73, .71, .045, .22, .12); T = b.kurve([(.46, .70), (.46, .635), (.50, .605), (.54, .635), (.54, .70)]); b.flaeche(T, .92); b.leeren(b.kurve(hue[::8] if False else [(.06, .84), (.18, .74), (.32, .71), (.50, .70), (.68, .71), (.82, .745), (.94, .84)]) + [(.94, .95), (.06, .95)]); b.strich(b.kurve([(.06, .84), (.18, .75), (.32, .712), (.50, .70), (.68, .712), (.82, .755), (.94, .84)]), 5, 1, False); b.strich(b.kurve([(.50, .705), (.47, .75), (.55, .79), (.50, .85)]), 3.5); b.strich(b.kurve([(.53, .705), (.51, .75), (.60, .79), (.56, .85)]), 3.5)
    for x, y in ((.18, .80), (.28, .765), (.70, .765), (.80, .80), (.36, .81), (.72, .83)): b.strich([(x - .03, y + .012), (x, y), (x + .035, y + .010)], 2.6, .7)
    return b
# Papier: weiche Wolken, feine Körnung, ein paar Flecken; ohne harte Fasern, damit es auch ganz nah ruhig aussieht
def rausch(n, beta, lo, hi, saat):
    r = np.random.default_rng(saat); f = np.fft.fftfreq(n) * n; k = np.hypot(*np.meshgrid(f, f)); k[0, 0] = 1; a = np.where((k >= lo) & (k <= hi), k ** (-beta / 2), 0) * np.exp(2j * np.pi * r.random((n, n))); x = np.fft.ifft2(a).real; x = (x - x.mean()) / x.std(); return np.clip(.5 + x * .22, 0, 1)
n = 1024; wolke = .62 * rausch(n, 2.6, 1, 14, 5) + .38 * rausch(n, 1.7, 5, 80, 6); korn = rausch(n, .5, 90, 512, 8); faser = rausch(n, .2, 30, 200, 9); faser = np.clip((np.abs(faser - .5) < .012) * .5, 0, 1); faser = np.asarray(Image.fromarray((faser * 255).astype(np.uint8)).resize((512, 512), Image.BOX).resize((n, n), Image.BICUBIC)) / 255.
t = wolke[..., None]; F = (1 - t) * np.array([.70, .575, .385]) + t * np.array([.885, .785, .60]); F *= 1 + (korn - .5)[..., None] * .10 - faser[..., None] * .10
fleck = np.clip((rausch(n, 2.4, 1, 9, 19) - .66) * 5, 0, 1); rand = np.clip(1 - np.abs(rausch(n, 2.4, 1, 9, 19) - .70) * 26, 0, 1); F *= (1 - .12 * fleck - .07 * rand)[..., None]
Image.fromarray((np.clip(F, 0, 1) * 255).astype(np.uint8)).save(f'{Z}/papier.webp', quality=84, method=6)
B = [f().bild() for f in (rose, gebirge, schiff, schlange, wald, wal, wind, burg)]
A = np.zeros((S * 2, S * 4), np.uint8)
for k, x in enumerate(B): r = 10; x = x.copy(); x[:r] = x[-r:] = 0; x[:, :r] = x[:, -r:] = 0; A[(k // 4) * S:(k // 4 + 1) * S, (k % 4) * S:(k % 4 + 1) * S] = x
Image.fromarray(A).convert('RGB').save(f'{Z}/tusche.webp', quality=82, method=6)
