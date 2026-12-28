from figuren import *
M = {}
def tier(name, gr, anim='vierbeiner', **k):
    def d(f): m = Form(); m.saat(3); 
    m = Form().saat(3)
    with m.bei(s_=gr): b, kp = vierbeiner(m, **k); M['t_' + name] = (m, dict(daten=dict(anim=anim, gr=gr))); return m, b, kp
def im(m, b, kn, gr): return m.bei(s_=gr, knochen=b + kn)
def streifen(dunkel, st=22, br=.35): 
    from mathutils import noise
    def f(v, c): w = math.sin(v[1] * st / G[0] + noise.noise(Vector((v[0] * 9 / G[0], v[1] * 5 / G[0], v[2] * 9 / G[0]))) * 2.6); return np.array(rgb(dunkel)) if w > 1 - br * 2 and v[2] > .2 * G[0] else c
    return f
def flecken(dunkel, d=11, s=.12):
    from mathutils import noise
    def f(v, c): return np.array(rgb(dunkel)) if noise.noise(Vector(np.array(v) * d / G[0])) > s else c
    return f
G = [1]
# Raubtiere
KATZE = dict(L=.66, hoch=.42, dick=.10, hals=(.13, .06), kopfr=.075, schnauze=.085, bein=.040, schwanz=(.42, .022), ohr=.035, pfote=True, halsd=.07, tris=900)
G[0] = .42; tier('tiger', .42, farbe='#d98a34', bauch='#f4ead8', huf='#e8d8c0', muster=streifen('#221a16'), **KATZE); tier('jaguar', .40, farbe='#d8a04a', bauch='#f0e2c4', huf='#d8b880', muster=flecken('#2a1c12', 15, .16), **KATZE); tier('schneeleopard', .40, farbe='#d8dade', bauch='#f6f6f6', huf='#e8e8ea', muster=flecken('#4a4a50', 15, .2), **{**KATZE, 'schwanz': (.5, .034)})
tier('wolf', .36, L=.58, hoch=.46, dick=.095, hals=(.13, .10), kopfr=.062, schnauze=.12, bein=.032, farbe='#8a8a88', bauch='#c8c4ba', huf='#5a5854', schwanz=(.30, .034), ohr=.055, pfote=True, halsd=.075, tris=800)
tier('baer', .50, L=.62, hoch=.48, dick=.175, hals=(.12, .02), kopfr=.090, schnauze=.10, bein=.066, farbe='#5a3c26', bauch='#4a3020', huf='#2a1c14', schwanz=None, ohr=.03, pfote=True, halsd=.11, tris=900)
# Krokodil (flach, kurze Beine)
m, b, k = tier('krokodil', .44, L=.70, hoch=.17, dick=.10, hals=(.10, -.02), kopfr=.070, schnauze=.27, bein=.034, farbe='#5a6a3c', bauch='#b8b080', huf='#46542e', schwanz=(.0001, .001), ohr=0, pfote=True, halsd=.085, tris=700)
with m.bei(s_=.44, knochen=b + 11): m.stoff('leder', '#56663a'); m.schlauch([(0, -.30, .16), (0, -.55, .12), (.05, -.80, .06), (.02, -1.0, .03)], [.085, .06, .035, .006], 7, flach=.8); [m.quader(0, -.34 - .07 * i, .20 - .025 * i, .010, .04, .03, 0, .3) for i in range(8)]
with m.bei(s_=.44, knochen=b): m.stoff('leder', '#4a5830'); [m.quader(sx * .03, .28 - .075 * i, .262, .014, .04, .022, 0, .3) for i in range(8) for sx in (-1, 1)]
# Rohstoff-Tiere
m, b, k = tier('hirsch', .38, L=.52, hoch=.54, dick=.095, hals=(.14, .26), kopfr=.048, schnauze=.12, bein=.024, farbe='#9a6a3c', bauch='#d8c09a', schwanz=(.09, .022), ohr=.06, halsd=.06, tris=800)
with m.bei(s_=.38, knochen=b + 2): m.stoff('knochen', '#c8b48a'); [(m.schlauch([(s * .02, k[1], k[2] + .04), (s * .09, k[1] - .04, k[2] + .16), (s * .13, k[1] - .02, k[2] + .30)], [.012, .010, .003], 5), m.stab((s * .075, k[1] - .035, k[2] + .13), (s * .07, k[1] + .07, k[2] + .20), .007, 4, .002), m.stab((s * .11, k[1] - .035, k[2] + .21), (s * .12, k[1] + .06, k[2] + .29), .006, 4, .002)) for s in (-1, 1)]
def scheck(v, c): 
    from mathutils import noise
    return np.array(rgb('#f2ece0')) if noise.noise(Vector(np.array(v) * 12)) > .05 else c
m, b, k = tier('rind', .42, L=.68, hoch=.54, dick=.155, hals=(.14, .06), kopfr=.072, schnauze=.13, bein=.044, farbe='#8a4a2c', bauch='#d8b8a0', schwanz=(.30, .014), ohr=.05, halsd=.085, muster=scheck, tris=850)
with m.bei(s_=.42, knochen=b + 2): m.stoff('knochen'); [m.schlauch([(s * .05, k[1] - .01, k[2] + .05), (s * .12, k[1], k[2] + .07), (s * .13, k[1] + .02, k[2] + .13)], [.014, .011, .003], 5) for s in (-1, 1)]
tier('schaf', .34, L=.46, hoch=.42, dick=.165, hals=(.13, .06), kopfr=.055, schnauze=.08, bein=.026, farbe='#efe8da', bauch='#e4dccc', huf='#3a322c', schwanz=(.08, .03), ohr=.03, halsd=.08, tris=650)
m, b, k = tier('pferd', .43, L=.60, hoch=.53, dick=.115, hals=(.20, .30), kopfr=.058, schnauze=.16, bein=.036, farbe='#8a5a34', huf='#241c16', schwanz=(.32, .030), maehne='#2a1a10', ohr=.055, schwanzst=['haar', '#2a1a10'], tris=850)
m, b, k = tier('fuchs', .28, L=.50, hoch=.36, dick=.08, hals=(.12, .08), kopfr=.058, schnauze=.10, bein=.026, farbe='#c8642a', bauch='#f0e4d4', huf='#2a1c16', schwanz=(.42, .045), ohr=.06, pfote=True, halsd=.06, tris=650)
def elefant(m, gr, f='#8d8a88', stoss=True, tris=1100):
    with m.bei(s_=gr): b, k = vierbeiner(m, .74, .66, .225, (.12, .10), .125, .06, .085, f, hell(f, .95), '#c8beb0', (.30, .012), None, 0, tris, halsd=.13, brust=1.05, hinten=1.0, st='leder')
    with m.bei(s_=gr, knochen=b + 2):
        y, z = k[1], k[2]; m.stoff('leder', f); m.schlauch([(0, y + .08, z - .03), (0, y + .18, z - .16), (0, y + .20, z - .36), (0, y + .24, z - .52), (0, y + .31, z - .55)], [.075, .058, .042, .032, .024], 8)
        [m.netz([(s * .09, y - .03, z + .08), (s * .24, y - .10, z + .11), (s * .30, y - .11, z - .06), (s * .22, y - .08, z - .22), (s * .09, y - .02, z - .10)], [(0, 1, 2, 3, 4), (4, 3, 2, 1, 0)], 60) for s in (-1, 1)]
        if stoss: m.stoff('knochen', '#f2ead4'); [m.schlauch([(s * .06, y + .09, z - .10), (s * .09, y + .20, z - .22), (s * .08, y + .34, z - .20)], [.022, .018, .003], 6) for s in (-1, 1)]
    return b, k
m = Form().saat(3); elefant(m, .50); M['t_elefant'] = (m, dict(daten=dict(anim='vierbeiner', gr=.5)))
# Kamel
def kamel(m, gr=.44, f='#c49a62', last=True):
    with m.bei(s_=gr): b, k = vierbeiner(m, .60, .60, .125, (.26, .26), .055, .14, .034, f, None, '#7a5a3a', (.24, .014), None, .035, 700, hoecker=.05, halsd=.060)
    if last:
        with m.bei(s_=gr, knochen=b): m.stoff('volk'); m.quader(0, 0, .74, .20, .22, .02, .005); m.stoff('leinen', '#d8b880'); [m.kugel(s * .20, 0, .60, (.09, .15, .13), 9) for s in (-1, 1)]; m.stoff('lehm', '#a85a34'); [m.kugel(s * .20, .16, .62, (.05, .05, .07), 8) for s in (-1, 1)]; m.stoff('volk'); m.zyl(-.12, 0, .80, .035, .24, 8, achse='x')
    return b
m = Form().saat(3); kamel(m, .44, last=False); M['t_kamel'] = (m, dict(daten=dict(anim='vierbeiner', gr=.44)))
# Fische und Wal
m = Form().saat(5)
for i in range(6):
    x, y, w = m.z(-.18, .18), m.z(-.18, .18), m.z(-.4, .4); g = m.gelenk(x, y, 0, -1)
    with m.bei(x, y, 0, rz=w, knochen=g): m.stoff('metall', ('#c8d4dc', '#e0a058', '#8fb0c8')[i % 3], met=.3); m.schlauch([(0, .07, 0), (0, .045, 0), (0, 0, 0), (0, -.05, 0)], [.004, .016, .020, .005], 7); m.netz([(0, -.045, 0), (0, -.08, .022), (0, -.08, -.022)], [(0, 1, 2), (2, 1, 0)]); m.netz([(0, .02, .018), (0, -.02, .035), (0, -.02, .012)], [(0, 1, 2), (2, 1, 0)])
M['t_fisch'] = (m, dict(daten=dict(anim='fische')))
m = Form().saat(6); g = m.gelenk(0, 0, 0, -1); g2 = m.gelenk(0, -.24, 0, 0); m.weich([T((0, .22, 0), (0, -.05, .0), .085, .10, ['leder', '#3a4a5c'], 0), T((0, -.05, 0), (0, -.30, .0), .10, .035, ['leder', '#3a4a5c'], 0), T((0, -.30, 0), (0, -.42, .01), .035, .018, ['leder', '#3a4a5c'], 1), T((0, .20, -.045), (0, -.05, -.05), .06, .065, ['leder', '#d8dce0'], 0)], .014, .03, 600); m.stoff('leder', '#33424f'); 
with m.bei(0, -.42, .01, knochen=1): [m.netz([(0, .02, 0), (s * .13, -.05, 0), (s * .10, -.08, 0), (0, -.03, 0)], [(0, 1, 2, 3), (3, 2, 1, 0)]) for s in (-1, 1)]
[m.netz([(s * .08, .10, -.03), (s * .22, .0, -.06), (s * .09, .04, -.04)], [(0, 1, 2), (2, 1, 0)]) for s in (-1, 1)]; m.stoff('wasser', '#dff0f8'); [m.schlauch([(0, .16, .08), (s * .02, .16, .20), (s * .07, .15, .25), (s * .10, .15, .20)], [.008, .012, .014, .004], 5) for s in (-1, 1)]; M['t_wal'] = (m, dict(daten=dict(anim='wal')))
if __name__ == '__main__': ausgeben(M, '../public/daten3d/tiere.bin')
