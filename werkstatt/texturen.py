# Bodentexturen (kachelbar) und Detail-Texturen für Modelle, alles im Code gemalt. Aufruf: python3 texturen.py <zielordner>
import numpy as np, cv2, sys, os
from scipy.spatial import cKDTree
Z = sys.argv[1]; os.makedirs(Z, exist_ok=True)
N = 1024
rng = np.random.default_rng(7)

def rausch(n, beta=2.0, lo=1, hi=1e9, seed=0):
    """Kachelbares Rauschen über FFT, 0..1"""
    r = np.random.default_rng(seed)
    f = np.fft.fftfreq(n) * n
    k = np.sqrt(f[:, None]**2 + f[None, :]**2); k[0, 0] = 1
    a = np.where((k >= lo) & (k <= hi), k**(-beta / 2), 0)
    x = np.fft.ifft2(np.fft.fft2(r.standard_normal((n, n))) * a).real
    x -= x.mean(); x /= x.std() + 1e-9
    return np.clip(x * 0.2 + 0.5, 0, 1).astype(np.float32)

def h2r(h): h = h.lstrip('#'); return np.array([int(h[i:i+2], 16) for i in (0, 2, 4)], np.float32) / 255
def palette(t, farben):
    """t 0..1 -> weich durch eine Farbliste"""
    P = np.stack([h2r(f) for f in farben]); t = np.clip(t, 0, 1) * (len(P) - 1)
    i = np.minimum(t.astype(int), len(P) - 2); f = (t - i)[..., None]
    return P[i] * (1 - f) + P[i + 1] * f

def voronoi(n, zahl, seed=0, k=2):
    r = np.random.default_rng(seed); p = r.random((zahl, 2)) * n
    P = np.concatenate([p + [dx * n, dy * n] for dx in (-1, 0, 1) for dy in (-1, 0, 1)])
    y, x = np.mgrid[0:n, 0:n]
    d, i = cKDTree(P).query(np.stack([y, x], -1).reshape(-1, 2), k=k, workers=-1)
    return d.reshape(n, n, k).astype(np.float32), (i % zahl).reshape(n, n, k)

def striche(farbe, hoehe, zahl, laenge, breite, winkel, streu, farbfn, hub, seed=0, kruemm=0.0):
    """Pinselstriche/Halme kachelbar auf Farbe und Höhe malen"""
    r = np.random.default_rng(seed); n = farbe.shape[0]
    X = r.random(zahl) * n; Y = r.random(zahl) * n
    for j in range(zahl):
        x, y = X[j], Y[j]; w = (winkel(x, y) if callable(winkel) else winkel) + r.normal() * streu
        l = laenge * (0.6 + r.random() * 0.8); b = max(1, int(round(breite * (0.6 + r.random() * 0.8))))
        c = farbfn(x, y, r); k = r.normal() * kruemm
        mx, my = x + np.cos(w) * l / 2 - np.sin(w) * k * l, y + np.sin(w) * l / 2 + np.cos(w) * k * l
        ex, ey = x + np.cos(w) * l, y + np.sin(w) * l
        pts = np.array([[x, y], [mx, my], [ex, ey]])
        h = float(hub * (0.5 + r.random() * 0.5))
        for ox in ((0,) if 40 < x < n - 40 else (-n, 0, n)):
            for oy in ((0,) if 40 < y < n - 40 else (-n, 0, n)):
                q = ((pts + [ox, oy]) * 16).astype(np.int32)
                cv2.polylines(farbe, [q], False, [float(v) for v in c], b, cv2.LINE_AA, 4)
                cv2.polylines(hoehe, [q], False, h, b, cv2.LINE_AA, 4)

def flecken(farbe, hoehe, zahl, r0, r1, farbfn, hub, seed=0, schatten=0.25):
    """Kleine Steine/Blätter als Ellipsen mit Licht und Schatten"""
    r = np.random.default_rng(seed); n = farbe.shape[0]
    for j in range(zahl):
        x, y = r.random(2) * n; a = r0 + (r1 - r0) * r.random()**2; b = a * (0.55 + r.random() * 0.4); w = r.random() * 180
        c = np.array(farbfn(x, y, r))
        for ox in ((0,) if 40 < x < n - 40 else (-n, 0, n)):
            for oy in ((0,) if 40 < y < n - 40 else (-n, 0, n)):
                m = (int((x + ox) * 16), int((y + oy) * 16)); ax = (int(a * 16), int(b * 16))
                if schatten: cv2.ellipse(farbe, (m[0] + int(a * 5), m[1] + int(a * 6)), ax, w, 0, 360, [float(v) for v in c * (1 - schatten) * 0.6], -1, cv2.LINE_AA, 4)
                cv2.ellipse(farbe, m, ax, w, 0, 360, [float(v) for v in c], -1, cv2.LINE_AA, 4)
                cv2.ellipse(farbe, (m[0] - int(a * 4), m[1] - int(a * 4)), (int(a * 8), int(b * 8)), w, 0, 360, [float(v) for v in np.clip(c * 1.18, 0, 1)], -1, cv2.LINE_AA, 4)
                cv2.ellipse(hoehe, m, ax, w, 0, 360, float(hub), -1, cv2.LINE_AA, 4)

def ton(c, r, s=0.06): return np.clip(np.asarray(c) * (1 + r.normal() * s) + r.normal(size=3) * s * 0.12, 0, 1)
def wahl(liste, p=None):
    L = [h2r(c) for c in liste]
    return lambda x, y, r: ton(L[r.choice(len(L), p=p)], r)

def boden(name):
    s = abs(hash(name)) % 1000 if False else sum(map(ord, name))
    g = rausch(N, 2.4, 1, 24, s); m = rausch(N, 1.6, 6, 120, s + 1); f = rausch(N, 0.8, 40, 512, s + 2)
    H = (0.35 * m + 0.25 * f).astype(np.float32)
    wind = lambda x, y: g[int(y) % N, int(x) % N] * 9
    if name == 'gras':
        F = palette(0.55 * g + 0.45 * m, ['#4c6e2e', '#5a7f36', '#688d3e', '#7b9b49']).astype(np.float32)
        striche(F, H, 26000, 15, 2.2, wind, .5, wahl(['#557d33', '#638b3b', '#739945', '#486d2b', '#87a553']), .75, s, .12)
        flecken(F, H, 260, 1.5, 3, wahl(['#e9e3a8', '#d8dfe8', '#d9c25a']), .8, s, .1)
    elif name == 'ebene':
        F = palette(0.6 * g + 0.4 * m, ['#848046', '#959050', '#a59c5b', '#b2a96b']).astype(np.float32)
        striche(F, H, 24000, 17, 2.2, wind, .45, wahl(['#9b9150', '#aa9e5d', '#8d8649', '#b9ae72', '#7f8246']), .75, s, .1)
        flecken(F, H, 500, 2, 4, wahl(['#9a9170', '#8a7f5e']), .85, s, .3)
    elif name == 'savanne':
        F = palette(0.6 * g + 0.4 * m, ['#9c8347', '#ad9252', '#bb9f5f', '#c7ae70']).astype(np.float32)
        striche(F, H, 17000, 19, 2.2, wind, .5, wahl(['#b99c57', '#c8ae6c', '#a1874a', '#938348', '#cdb981']), .75, s, .12)
        flecken(F, H, 700, 2, 6, wahl(['#b08a58', '#a37a4a']), .85, s, .3)
    elif name == 'sand':
        yy = np.mgrid[0:N, 0:N][0]
        w = np.sin((yy / N * 34 + g * 7 + m * .9) * 2 * np.pi) * .5 + .5
        w = w**1.6; H = (.45 * w + .2 * g + .12 * f).astype(np.float32)
        F = palette(.4 * w + .5 * g + .1 * f, ['#c79f5e', '#d8b273', '#e4c388', '#edd29d']).astype(np.float32)
    elif name == 'tundra':
        F = palette(.6 * g + .4 * m, ['#6f7050', '#85825e', '#98906c', '#a99f80']).astype(np.float32)
        striche(F, H, 14000, 11, 2.2, wind, .8, wahl(['#7d8258', '#968d68', '#a89a78', '#6a7350', '#8c6f52']), .7, s, .1)
        flecken(F, H, 1400, 2, 7, wahl(['#9a978c', '#87857c', '#aaa79c']), .95, s, .35)
    elif name == 'schnee':
        w = np.sin((np.mgrid[0:N, 0:N][0] / N * 16 + g * 6) * 2 * np.pi) * .5 + .5
        H = (.35 * g + .22 * w + .1 * f).astype(np.float32)
        F = palette(.5 * g + .3 * w + .2 * f, ['#c9d8e6', '#dce7f0', '#ebf2f7', '#f8fbfd']).astype(np.float32)
    elif name == 'fels':
        k = lambda lo, hi, q, be=1.4: 1 - np.abs(2 * rausch(N, be, lo, hi, s + q) - 1)
        a1, a2, a3 = k(5, 26, 11), k(16, 80, 12), k(50, 240, 13)
        riss = np.clip((k(7, 60, 14) - .93) * 14, 0, 1) * .8; riss2 = np.clip((k(24, 160, 15) - .94) * 15, 0, 1) * .5
        H = (.42 * a1 + .30 * a2 + .18 * a3 + .1 * f).astype(np.float32); H = H - .35 * riss - .2 * riss2
        H = np.clip((H - H.min()) / (H.max() - H.min()), 0, 1).astype(np.float32); H = cv2.GaussianBlur(H, (0, 0), .8)
        F = palette(np.clip((H - .3) * 1.5, 0, 1) * .7 + .3 * g, ['#5d5850', '#7a7369', '#958d81', '#b3aa9c', '#c9c0b1']).astype(np.float32)
        F *= (1 - .4 * riss - .25 * riss2)[..., None]
    elif name == 'sumpf':
        F = palette(.55 * g + .45 * m, ['#3b4a2c', '#4a5a33', '#5a6a3a', '#6d7a46']).astype(np.float32)
        nass = np.clip((.47 - g) * 9, 0, 1); F = F * (1 - nass[..., None] * .55) + h2r('#2f4038') * nass[..., None] * .55
        striche(F, H, 12000, 15, 2.2, wind, .7, wahl(['#5f7038', '#72803f', '#4a5c30', '#83864c']), .75, s, .15); H = H * (1 - nass * .7)
    elif name == 'dschungel':
        F = palette(.5 * g + .5 * m, ['#26421f', '#305126', '#3a5f2c', '#486f35']).astype(np.float32)
        flecken(F, H, 9000, 4, 9, wahl(['#305827', '#3b682f', '#497837', '#2a4b20', '#567f3c']), .75, s, .4)
    elif name == 'strand':
        H = (.3 * g + .25 * f + .15 * m).astype(np.float32)
        F = palette(.6 * g + .4 * f, ['#cbb283', '#dac596', '#e6d4a9', '#efe1bd']).astype(np.float32)
        flecken(F, H, 700, 1.2, 3.5, wahl(['#f3ead2', '#b9a27a', '#d9c8a0']), .7, s, .2)
    elif name == 'waldboden':
        F = palette(.55 * g + .45 * m, ['#3f5a26', '#4c692c', '#5a7833', '#6c853c']).astype(np.float32)
        flecken(F, H, 6000, 2.5, 5, wahl(['#6a7a34', '#7d7436', '#8a6a34', '#4d6b2c', '#5d8034']), .7, s, .35)
        striche(F, H, 7000, 12, 2, wind, .8, wahl(['#5d7f34', '#6d9040', '#4a6a2a']), .75, s, .12)
    elif name == 'erde':
        H = (.4 * m + .3 * f + .1 * g).astype(np.float32)
        F = palette(.5 * g + .3 * m + .2 * f, ['#6b4a2e', '#7d5836', '#8f6841', '#a07a50']).astype(np.float32)
        flecken(F, H, 1500, 1.5, 4.5, wahl(['#a08560', '#8b6d4a', '#6a4c30']), .8, s, .3)
    elif name == 'salz':
        d, i = voronoi(N, 170, s); r1 = np.clip((d[..., 1] - d[..., 0]) / 9, 0, 1)
        H = (.3 + .4 * (1 - r1) + .2 * f).astype(np.float32); H = cv2.GaussianBlur(H, (0, 0), 1.5)
        F = palette(.5 * g + .5 * f, ['#dcd6cb', '#e8e3da', '#f3f0ea']).astype(np.float32); F *= (.86 + .14 * r1)[..., None]
    elif name == 'asche':
        d, i = voronoi(N, 700, s); r1 = np.clip((d[..., 1] - d[..., 0]) / 9, 0, 1); t = np.random.default_rng(s).random(700)[i[..., 0]]
        H = (.4 * t * r1 + .3 * m + .15 * f).astype(np.float32); H = cv2.GaussianBlur(H, (0, 0), 1)
        F = palette(.45 * t + .35 * g + .2 * f, ['#2b2523', '#3a322f', '#4b413c', '#5e524b']).astype(np.float32) * (.75 + .25 * r1)[..., None]
    elif name == 'pflaster':
        d, i = voronoi(N, 1500, s); r1 = np.clip((d[..., 1] - d[..., 0]) / 5, 0, 1); t = np.random.default_rng(s).random(1500)[i[..., 0]]
        H = (.6 * r1 + .2 * t + .08 * f).astype(np.float32); H = cv2.GaussianBlur(H, (0, 0), 1.2)
        F = palette(.5 * t + .3 * g + .2 * f, ['#8f8371', '#a3967f', '#b7aa92', '#c9bda6']).astype(np.float32) * (.62 + .38 * r1)[..., None]
    elif name == 'meeresgrund':
        w = np.sin((np.mgrid[0:N, 0:N][0] / N * 22 + g * 6 + m) * 2 * np.pi) * .5 + .5
        H = (.4 * w + .2 * g).astype(np.float32); F = palette(.4 * w + .6 * g, ['#a9a078', '#bdb288', '#cfc49b', '#ddd3ad']).astype(np.float32)
    elif name in ('mond', 'mars', 'eis'):
        P = {'mond': ['#6f6e70', '#828184', '#96959a', '#abaab0'], 'mars': ['#7f3f24', '#9a5230', '#b0663c', '#c57f50'], 'eis': ['#9fc3da', '#b7d5e6', '#cfe6f1', '#e9f6fb']}[name]
        H = (.35 * m + .2 * f + .2 * g).astype(np.float32)
        F = palette(.5 * g + .3 * m + .2 * f, P).astype(np.float32)
        r = np.random.default_rng(s); yy, xx = np.mgrid[0:N, 0:N]
        if name != 'eis':
            for j in range(150):
                x, y = r.random(2) * N; a = 6 + 46 * r.random()**4
                dx = np.abs(xx - x); dx = np.minimum(dx, N - dx); dy = np.abs(yy - y); dy = np.minimum(dy, N - dy)
                q = np.sqrt(dx * dx + dy * dy) / a; H += np.where(q < 1, (q * q - 1) * .22, 0) + .16 * np.exp(-((q - 1.05) / .16)**2)
            F *= (.8 + .5 * np.clip(H, 0, 1))[..., None]
        else:
            d, i = voronoi(N, 60, s); r1 = np.clip((d[..., 1] - d[..., 0]) / 8, 0, 1); F = F * (.8 + .2 * r1)[..., None]; H = H * .6 + .3 * r1
        flecken(F, H, 700, 1.5, 5, lambda x, y, r: ton(F[int(y) % N, int(x) % N] * .95, r, .05), .8, s, .35)
    H = np.clip(H, 0, 1)
    # Mittelwert je Kachel angleichen (kein sichtbares Muster aus der Ferne)
    tief = cv2.GaussianBlur(np.tile(F, (3, 3, 1)), (0, 0), 90)[N:2*N, N:2*N]
    F = np.clip(F - (tief - tief.mean((0, 1))) * .8, 0, 1)
    return F, H

def normalen(H, staerke):
    dx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * staerke; dy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) * staerke
    l = np.sqrt(dx * dx + dy * dy + 1); return -dx / l, -dy / l

BOEDEN = ['gras', 'ebene', 'savanne', 'sand', 'tundra', 'schnee', 'fels', 'sumpf', 'dschungel', 'strand', 'waldboden', 'erde', 'salz', 'asche', 'pflaster', 'meeresgrund', 'mond', 'mars', 'eis']
def speichern(pfad, rgb, q=80): cv2.imwrite(pfad, (np.clip(rgb, 0, 1) * 255).astype(np.uint8)[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, q])

if len(sys.argv) < 3 or sys.argv[2] == 'boden':
    for b in (sys.argv[3:] or BOEDEN):
        F, H = boden(b)
        h2 = cv2.resize(cv2.GaussianBlur(H, (0, 0), .8), (512, 512), interpolation=cv2.INTER_AREA)
        nx, ny = normalen(h2, 5)
        speichern(f'{Z}/b_{b}.webp', F, 78); speichern(f'{Z}/n_{b}.webp', np.stack([nx * .5 + .5, ny * .5 + .5, h2], -1), 82)
        print(b, os.path.getsize(f'{Z}/b_{b}.webp') // 1024, os.path.getsize(f'{Z}/n_{b}.webp') // 1024, flush=True)

if len(sys.argv) > 2 and sys.argv[2] == 'papier':
    n = 1024; g = rausch(n, 2.6, 1, 14, 5); m = rausch(n, 1.7, 4, 90, 6); f = rausch(n, .7, 60, 512, 8)
    F = palette(.5 * g + .32 * m + .18 * f, ['#a98a5c', '#c4a573', '#d8bd8c', '#e6d0a4']).astype(np.float32); H = f.copy()
    striche(F, H, 2600, 26, 1.1, 0, 3, wahl(['#b99a68', '#e2cc9f', '#a5865a', '#d0b482']), .5, 3, .25)
    fleck = np.clip((rausch(n, 2.2, 1, 9, 9) - .62) * 5, 0, 1); F *= (1 - .16 * fleck)[..., None]
    speichern(f'{Z}/papier.webp', F, 78)

# ---------- Detail-Texturen für Modelle (Helligkeit + Normale), 256², und Laub-Atlas mit Transparenz ----------
DETAIL = ['glatt', 'holz', 'stein', 'dachziegel', 'stroh', 'putz', 'backstein', 'stoff', 'metall', 'beton', 'fell', 'rinde', 'fels', 'glas', 'leder', 'wellblech', 'technik', 'fenster', 'lehm', 'schindel']
def detail(name):
    n = 256; s = sum(map(ord, name)); yy, xx = np.mgrid[0:n, 0:n]; r = np.random.default_rng(s)
    g = rausch(n, 2, 1, 20, s); f = rausch(n, .8, 20, 128, s + 1); H = np.full((n, n), .5, np.float32); L = np.full((n, n), .9, np.float32)
    def reihen(zeilen, spalten, versatz, fuge, rund, streu=.18):
        zh = n / zeilen; zb = n / spalten; z = (yy // zh).astype(int) % zeilen; x = (xx + (z % 2) * versatz * zb) % n; sp = (x // zb).astype(int) % spalten
        dy = np.minimum(yy % zh, zh - yy % zh); dx = np.minimum(x % zb, zb - x % zb); d = np.minimum(dx, dy); t = r.random((zeilen, spalten))[z, sp]
        k = np.clip((d - fuge) / rund, 0, 1); return k, t, z, (yy % zh) / zh, (x % zb) / zb
    if name == 'holz':
        k, t, z, v, u = reihen(8, 1, 0, .6, 2.2); ma = rausch(n, 1.2, 2, 100, s); lang = cv2.resize(rausch(n, 1.1, 2, 120, s + 3)[:, :32], (n, n)); H = .35 + .4 * k + .22 * lang; L = (.62 + .28 * lang + .16 * t) * (.55 + .45 * k)
    elif name == 'stein':
        k, t, z, v, u = reihen(8, 5, .5, 1.0, 4); H = .2 + .6 * k + .12 * f + .1 * t; L = (.70 + .22 * t + .12 * f) * (.55 + .45 * k)
    elif name == 'backstein':
        k, t, z, v, u = reihen(16, 6, .5, .7, 1.6); H = .3 + .5 * k + .08 * f; L = (.70 + .26 * t + .08 * f) * (.72 + .28 * k)
    elif name == 'dachziegel':
        k, t, z, v, u = reihen(10, 14, .5, 0, 1); rund = 1 - (2 * u - 1)**2; kante = np.clip(v * 1.25, 0, 1); H = .15 + .45 * rund + .4 * v; L = (.66 + .22 * t + .06 * f) * (.55 + .30 * rund**.6 + .22 * kante)
    elif name == 'schindel':
        k, t, z, v, u = reihen(9, 12, .5, .5, 1.5); H = .2 + .6 * v * k; L = (.62 + .32 * t) * (.55 + .5 * v) * (.7 + .3 * k)
    elif name == 'stroh':
        F = np.repeat((.5 + .3 * g)[..., None], 3, 2).astype(np.float32); H = (.3 * f).astype(np.float32)
        striche(F, H, 2600, 34, 1.4, np.pi / 2, .10, lambda x, y, r: np.repeat(np.float32(.45 + .55 * r.random()), 3), .9, s, .03)
        st = ((yy % 64) / 64)**.7; L = F[..., 0] * (.62 + .45 * st) + .05; H = H * .8 + .2 * st
    elif name == 'putz': H = .5 + .25 * (f - .5) + .2 * (g - .5); L = .88 + .16 * (g - .5) + .10 * (f - .5)
    elif name == 'lehm': H = .5 + .4 * (f - .5) + .5 * (g - .5); L = .84 + .3 * (g - .5) + .2 * (f - .5)
    elif name == 'stoff':
        w = np.sin(xx / 2 * np.pi / 1) * 0; web = .5 + .5 * np.sin(xx * np.pi / 3) * np.sin(yy * np.pi / 3); H = .4 + .2 * web + .3 * g; L = .84 + .10 * web + .2 * (g - .5)
    elif name == 'metall': kr = cv2.resize(rausch(n, 1, 3, 120, s)[:, :24], (n, n)); H = .5 + .12 * (kr - .5) + .1 * (g - .5); L = .86 + .22 * (g - .5) + .12 * (kr - .5)
    elif name == 'beton':
        k, t, z, v, u = reihen(3, 2, 0, .6, 1.4); H = .5 + .15 * (f - .5) + .2 * k; L = (.80 + .10 * t + .14 * (g - .5) + .08 * f) * (.75 + .25 * k)
    elif name == 'fell':
        F = np.repeat((.6 + .2 * g)[..., None], 3, 2).astype(np.float32); H = (.3 * f).astype(np.float32); striche(F, H, 3000, 12, 1.2, np.pi / 2, .5, lambda x, y, r: np.repeat(np.float32(.6 + .4 * r.random()), 3), .8, s, .1); L = F[..., 0] + .05
    elif name == 'rinde': la = cv2.resize(rausch(n, 1.2, 3, 90, s)[:32, :], (n, n)); H = .2 + .7 * la; L = .5 + .55 * la
    elif name == 'fels':
        k = 1 - np.abs(2 * rausch(n, 1.4, 2, 30, s) - 1); k2 = 1 - np.abs(2 * rausch(n, 1.3, 10, 90, s + 4) - 1); H = .6 * k + .3 * k2; L = .55 + .3 * k + .2 * k2
    elif name == 'glas':
        k, t, z, v, u = reihen(8, 8, 0, .8, .8); H = .3 + .3 * k; L = (.55 + .45 * t) * k + .35 * (1 - k)
    elif name == 'fenster':
        k, t, z, v, u = reihen(8, 8, 0, 0, 1); fe = ((u > .26) & (u < .74) & (v > .22) & (v < .80)); L = np.where(fe, .34 + .22 * t, .92 + .08 * f); H = np.where(fe, .3, .55).astype(np.float32)
    elif name == 'leder': d, i = voronoi(n, 500, s); H = .4 + .4 * np.clip((d[..., 1] - d[..., 0]) / 5, 0, 1); L = .72 + .2 * g + .14 * H
    elif name == 'wellblech': w = .5 + .5 * np.sin(xx / n * 2 * np.pi * 16); H = w * .8; L = .72 + .22 * w + .12 * (g - .5)
    elif name == 'technik':
        k, t, z, v, u = reihen(6, 5, .5, .5, 1); H = .4 + .3 * k; L = (.80 + .16 * t) * (.62 + .38 * k); d = ((u - .85)**2 + (v - .2)**2) < .003; L = np.where(d, .5, L)
    else: L = .96 + .06 * (g - .5)
    H = H.astype(np.float32); h = cv2.GaussianBlur(np.tile(H, (3, 3)), (0, 0), .7)[n:2*n, n:2*n]; nx, ny = normalen(h, 3.2)
    return np.stack([np.clip(L, 0, 1), nx * .5 + .5, ny * .5 + .5], -1)

def laubatlas():
    K = 256; A = np.zeros((K * 2, K * 4, 4), np.float32)
    def blatt(B, x, y, w, l, b, c, ader=True):
        p = np.array([[0, 0], [l * .25, b * .8], [l * .55, b], [l * .85, b * .45], [l, 0], [l * .85, -b * .45], [l * .55, -b], [l * .25, -b * .8]]); R = np.array([[np.cos(w), -np.sin(w)], [np.sin(w), np.cos(w)]]); q = ((p @ R.T + [x, y]) * 16).astype(np.int32)
        cv2.fillPoly(B, [q], [float(c), float(c), float(c), 1.], cv2.LINE_AA, 4); h = ((np.array([[0, 0], [l * .55, -b], [l, 0]]) @ R.T + [x, y]) * 16).astype(np.int32); cv2.fillPoly(B, [h], [float(c * 1.18), float(c * 1.18), float(c * 1.18), 1.], cv2.LINE_AA, 4)
    r = np.random.default_rng(3)
    B = np.zeros((K, K, 4), np.float32) # 0 Laub
    for j in range(150):
        a = r.random() * 6.283; d = 92 * r.random()**.55; t = j / 150; blatt(B, 128 + np.cos(a) * d - 8 * np.cos(a + .5), 128 + np.sin(a) * d - 8, a + r.normal() * .7, 26 + r.random() * 14, 8 + r.random() * 4, .42 + .5 * t + r.normal() * .05)
    A[0:K, 0:K] = B
    B = np.zeros((K, K, 4), np.float32) # 1 Nadelzweig (Stiel unten, Spitze oben)
    for ast in range(-4, 5):
        x0, y0 = 128, 246 - abs(ast) * 20; w = -np.pi / 2 + ast * .27; L = 215 - abs(ast) * 26
        for t in np.linspace(.08, 1, 34):
            x, y = x0 + np.cos(w) * L * t, y0 + np.sin(w) * L * t
            for se in (-1, 1): e = w + se * .75; ll = 21 * (1.05 - t * .55); c = float(.46 + .42 * t + r.normal() * .06); cv2.line(B, (int(x * 16), int(y * 16)), (int((x + np.cos(e) * ll) * 16), int((y + np.sin(e) * ll) * 16)), [c, c, c, 1.], 3, cv2.LINE_AA, 4)
    A[0:K, K:2*K] = B
    B = np.zeros((K, K, 4), np.float32) # 2 Palmwedel (Stiel links, Spitze rechts)
    for t in np.linspace(.04, 1, 46):
        x = 6 + 240 * t; ll = 88 * np.sin(np.pi * min(1, t * .86 + .1))**.8
        for se in (-1, 1): c = float(.5 + .35 * r.random()); e = se * (1.15 - .5 * t); p = np.array([[x, 128 - 1.5], [x + np.cos(e) * ll, 128 + np.sin(e) * ll], [x + 6, 128 + 1.5]]); cv2.fillPoly(B, [(p * 16).astype(np.int32)], [c, c, c, 1.], cv2.LINE_AA, 4)
    cv2.line(B, (0, 128), (246, 128), [.75, .75, .75, 1.], 4, cv2.LINE_AA); A[0:K, 2*K:3*K] = B
    def halme(zahl, hoch, breit, spitze=None, streu=.35, unten=60):
        B = np.zeros((K, K, 4), np.float32)
        for j in range(zahl):
            x = 128 + r.normal() * unten * .6; w = (x - 128) / 150 + r.normal() * streu * .5; h = hoch * (.6 + .4 * r.random()); c = float(.45 + .5 * r.random()); tx, ty = x + np.sin(w) * h, 252 - np.cos(w) * h; mx = x + np.sin(w) * h * .45
            p = np.array([[x - breit, 254], [mx - breit * .7, 252 - h * .55], [tx, ty], [mx + breit * .7, 252 - h * .55], [x + breit, 254]]); cv2.fillPoly(B, [(p * 16).astype(np.int32)], [c, c, c, 1.], cv2.LINE_AA, 4)
            if spitze: spitze(B, tx, ty, w, r)
        return B
    A[0:K, 3*K:] = halme(46, 215, 4)                                                       # 3 Gras
    kolben = lambda B, x, y, w, r: cv2.ellipse(B, (int(x * 16), int((y + 14) * 16)), (5 * 16, 19 * 16), np.degrees(w), 0, 360, [1., 1., 1., 1.], -1, cv2.LINE_AA, 4)
    A[K:, 0:K] = halme(18, 225, 3.4, kolben, .2, 70)                                         # 4 Schilf
    def aehre(B, x, y, w, r):
        for q in range(7):
            for se in (-1, 1): cv2.ellipse(B, (int((x + se * 4 - np.sin(w) * q * 6) * 16), int((y + q * 7) * 16)), (4 * 16, 6 * 16), se * 25, 0, 360, [float(.8 + .2 * r.random())] * 3 + [1.], -1, cv2.LINE_AA, 4)
    A[K:, K:2*K] = halme(34, 200, 2.2, aehre, .12, 90)                                       # 5 Getreide
    B = np.zeros((K, K, 4), np.float32)                                                      # 6 großes Blattwerk
    for j in range(26):
        w = -np.pi / 2 + r.normal() * .85; l = 120 + r.random() * 90; blatt(B, 128 + r.normal() * 12, 250, w, l, 17 + r.random() * 10, .45 + .5 * j / 26)
    A[K:, 2*K:3*K] = B
    B = np.zeros((K, K, 4), np.float32)                                                      # 7 Blüten
    for j in range(60): blatt(B, 128 + r.normal() * 60, 128 + r.normal() * 60, r.random() * 6.28, 26, 8, .3 + .15 * r.random())
    for j in range(26):
        x, y = 128 + r.normal() * 62, 128 + r.normal() * 62
        for q in range(5): e = q * 1.2566; cv2.circle(B, (int((x + np.cos(e) * 8) * 16), int((y + np.sin(e) * 8) * 16)), 7 * 16, [1., 1., 1., 1.], -1, cv2.LINE_AA, 4)
        cv2.circle(B, (int(x * 16), int(y * 16)), 4 * 16, [.7, .7, .7, 1.], -1, cv2.LINE_AA, 4)
    A[K:, 3*K:] = B
    # Farbe unter die Ränder ziehen (keine dunklen Säume)
    c = A[..., 0].copy(); m = (A[..., 3] > .5).astype(np.float32); cc = c * m; w = m.copy()
    for k in (3, 7, 15, 31): bc = cv2.blur(cc, (k, k)); bw = cv2.blur(w, (k, k)); leer = w < .01; cc = np.where(leer, bc / np.maximum(bw, 1e-4), cc); w = np.where(leer & (bw > 1e-3), 1, w)
    return np.stack([cc, A[..., 3]], -1)

if len(sys.argv) > 2 and sys.argv[2] == 'detail':
    D = np.concatenate([detail(d) for d in DETAIL], 0); speichern(f'{Z}/detail.webp', D, 86)
    a = laubatlas(); cv2.imwrite(f'{Z}/laub.png', (np.clip(np.stack([a[..., 0]] * 3 + [a[..., 1]], -1), 0, 1) * 255).astype(np.uint8))
