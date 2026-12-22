# Hilfen zum Aufpolieren: arbeitet Pixel für Pixel mit den Farben des Spiels (nur Pillow).
import os, math, os, random
from PIL import Image
G = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "grafik", "ki-platzhalter", "")
def F(h, a=255): return (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16), a)
def lade(n): return Image.open(G + n + ".png").convert("RGBA")
def neu(b, h, c=(0, 0, 0, 0)): return Image.new("RGBA", (b, h), c)
K = F("#241c32"); K2 = F("#382842"); WEISS = F("#fffbea"); CREME = F("#fff0c1"); GELB = F("#ffeb7b"); GOLD = F("#ffca43"); ORANGE = F("#ed9630"); BRAUN = F("#b75e2c")
ROT = F("#e64b42"); GLUT = F("#ff8150"); DROT = F("#aa3444"); WEIN = F("#712943"); MINT = F("#ceffc0"); HGR = F("#88dfae"); GR = F("#41b99a"); DGR = F("#208883"); TGR = F("#166062"); NGR = F("#184051")
EIS = F("#daf1e3"); EIS2 = F("#b3d4d5"); STAHL = F("#81a8c0"); BL = F("#5376a3"); BL2 = F("#394e7d"); BL3 = F("#27335b"); CYAN = F("#87f2eb"); TK = F("#32bed2"); TK2 = F("#1884af"); TK3 = F("#245283")
LILA = F("#e895d5"); LILA2 = F("#a964be"); LILA3 = F("#7c4592"); LILA4 = F("#4f3064"); ROSA = F("#ffc3de")
RAMPEN = [[K, BL3, BL2, BL, STAHL, EIS2, EIS, WEISS], [K, NGR, TGR, DGR, GR, HGR, MINT, WEISS], [K, TK3, TK2, TK, CYAN, EIS, WEISS], [K, WEIN, DROT, ROT, GLUT, F("#f5b879"), CREME, WEISS],
          [K, F("#784024"), BRAUN, ORANGE, GOLD, GELB, CREME, WEISS], [K, K2, LILA4, LILA3, LILA2, LILA, ROSA, WEISS], [K, F("#683d3e"), F("#95503d"), F("#bc6840"), F("#e48e4b"), F("#e6ab72"), F("#ffdb97"), CREME, WEISS]]
def _stufe(c, d):
    if c[3] == 0: return c
    for r in RAMPEN:
        if c in r: return r[max(0, min(len(r) - 1, r.index(c) + d))][:3] + (c[3],)
    z = (255, 251, 234) if d > 0 else (36, 28, 50); t = min(.8, .24 * abs(d))
    return tuple(round(c[i] * (1 - t) + z[i] * t) for i in range(3)) + (c[3],)
def heller(c, n=1): return _stufe(c, n)
def dunkler(c, n=1): return _stufe(c, -n)

def pix(b):  # (x, y, farbe) aller sichtbaren Pixel
    p = b.load()
    return [(x, y, p[x, y]) for y in range(b.height) for x in range(b.width) if p[x, y][3]]
def setz(b, x, y, c):
    x, y = int(round(x)), int(round(y))
    if 0 <= x < b.width and 0 <= y < b.height: b.putpixel((x, y), c)
def hol(b, x, y): return b.getpixel((x, y)) if 0 <= x < b.width and 0 <= y < b.height else (0, 0, 0, 0)
def leg(u, o, x=0, y=0):  # o über u (weiche Kanten bleiben)
    e = neu(*u.size); e.paste(o, (int(round(x)), int(round(y)))); return Image.alpha_composite(u, e)
def rand(b, l=0, o=0, r=0, u=0):
    e = neu(b.width + l + r, b.height + o + u); e.paste(b, (l, o)); return e
def stempel(b, x, y, zeilen, farben):
    for j, z in enumerate(zeilen):
        for i, c in enumerate(z):
            if c in farben: setz(b, x + i, y + j, farben[c])
def teil(b, wahl):  # wahl(x, y, c) -> True: (rest, stück)
    a, s = b.copy(), neu(*b.size)
    for x, y, c in pix(b):
        if wahl(x, y, c): s.putpixel((x, y), c); a.putpixel((x, y), (0, 0, 0, 0))
    return a, s
def kasten(x0, y0, x1, y1): return lambda x, y, c: x0 <= x <= x1 and y0 <= y <= y1
def atmen(b, zeile, d):  # alles über der Zeile rückt um d (minus: hoch, plus: runter), ohne Lücke
    if d == 0: return b.copy()
    e = b.copy(); ob = b.crop((0, 0, b.width, zeile)); e.paste((0, 0, 0, 0), (0, 0, b.width, zeile)); e.paste(ob, (0, d))
    if d < 0:
        z = b.crop((0, zeile - 1, b.width, zeile))
        for k in range(-d): e.paste(z, (0, zeile - 1 - k))
    return e
def lehnen(b, f):  # Zeile y rückt um f(y)
    e = neu(*b.size)
    for y in range(b.height): e.paste(b.crop((0, y, b.width, y + 1)), (int(round(f(y))), y))
    return e
def wellen(b, f):  # Spalte x rückt um f(x)
    e = neu(*b.size)
    for x in range(b.width): e.paste(b.crop((x, 0, x + 1, b.height)), (x, int(round(f(x)))))
    return e
def tausch(b, farben, wahl=None):
    e = b.copy()
    for x, y, c in pix(b):
        if c in farben and (not wahl or wahl(x, y, c)): e.putpixel((x, y), farben[c])
    return e
def glanz(b, t, breite=3, wahl=None, n=2, steil=1.0):  # schräger Lichtstreifen; Konturen bleiben dunkel
    e = b.copy()
    for x, y, c in pix(b):
        if c not in (K, K2) and t <= x + y * steil < t + breite and (not wahl or wahl(x, y, c)): e.putpixel((x, y), heller(c, n if t + 1 <= x + y * steil < t + breite - 1 else 1))
    return e
def dreh(b, grad, cx=None, cy=None):
    s = 6; g = b.resize((b.width * s, b.height * s), 0)
    g = g.rotate(-grad, Image.NEAREST, center=((b.width / 2 if cx is None else cx) * s, (b.height / 2 if cy is None else cy) * s))
    e = neu(*b.size); p, q = g.load(), e.load()
    for y in range(b.height):
        for x in range(b.width): q[x, y] = p[x * s + s // 2, y * s + s // 2]
    return e
def streck(b, sx, sy, fuss=True):  # stauchen und strecken, unten verankert
    w, h = max(1, round(b.width * sx)), max(1, round(b.height * sy)); g = b.resize((w, h), 0); e = neu(*b.size)
    e.paste(g, ((b.width - w) // 2, b.height - h if fuss else (b.height - h) // 2)); return e
def kontur(b, farbe=K, ecken=False):
    e = b.copy(); n = ((1, 0), (-1, 0), (0, 1), (0, -1)) + (((1, 1), (-1, 1), (1, -1), (-1, -1)) if ecken else ())
    for y in range(b.height):
        for x in range(b.width):
            if not hol(b, x, y)[3] and any(hol(b, x + i, y + j)[3] for i, j in n): e.putpixel((x, y), farbe)
    return e
def politur(b, staerke=1):  # mehr Körper: Lichtkante oben links, Schattenkante unten rechts, Kontur auf der Lichtseite farbig statt schwarz
    e = b.copy(); innen = lambda x, y: hol(b, x, y)[3] == 255 and hol(b, x, y) not in (K, K2)
    aussen = lambda x, y: hol(b, x, y)[3] == 0
    for x, y, c in pix(b):
        if c[3] < 255: continue
        if c == K:
            if (aussen(x, y - 1) or aussen(x - 1, y)) and not (aussen(x, y + 1) or aussen(x + 1, y)):
                n = next((hol(b, x + i, y + j) for i, j in ((0, 1), (1, 0), (1, 1)) if innen(x + i, y + j)), None)
                if n: e.putpixel((x, y), tuple(round(n[i] * .3 + K[i] * .7) for i in range(3)) + (255,))
        elif c != K2:
            if hol(b, x, y + 1) == K and hol(b, x, y + 2)[3] == 0: e.putpixel((x, y), dunkler(c))
    return e
def linie(b, x0, y0, x1, y1, c, dick=1):
    n = int(max(abs(x1 - x0), abs(y1 - y0)) * 2) + 1
    for i in range(n + 1):
        x, y = x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n
        for a in range(dick):
            for d in range(dick): setz(b, x + a - (dick - 1) / 2, y + d - (dick - 1) / 2, c)
def stern(b, x, y, r, c=WEISS, c2=GELB):  # Funkeln, r = 0..3
    if r <= 0: return
    for k in range(1, r + 1):
        for i, j in ((k, 0), (-k, 0), (0, k), (0, -k)): setz(b, x + i, y + j, c2 if k == r or r == 1 else c)
    if r == 3:
        for i, j in ((1, 1), (-1, 1), (1, -1), (-1, -1)): setz(b, x + i, y + j, c2)
    setz(b, x, y, c)
def funkeln(b, liste, t, n):  # liste: (x, y, start), Größe wächst und vergeht
    for x, y, s in liste:
        k = (t - s) % n; stern(b, x, y, (1, 2, 3, 2, 1)[k] if k < 5 else 0)
def kreis(t, n, phase=0): return math.sin(2 * math.pi * (t / n + phase))
def weich(u): return u * u * (3 - 2 * u)

def flamme(b, cx, fuss, breite, hoehe, t, n, seed=1, funken=True):  # nahtlos laufende Flamme in vier Farben
    zf = random.Random(seed); ph = [zf.random() for _ in range(8)]
    h = {}
    for x in range(-breite, breite + 1):
        u = abs(x) / (breite + .5)
        zack = .5 * kreis(t, n, x * .19 + ph[0]) + .32 * kreis(2 * t, n, -x * .31 + ph[1]) + .22 * kreis(3 * t, n, x * .47 + ph[2])
        h[x] = max(0, hoehe * (1 - u ** 1.7) * (.82 + .3 * zack))
    lage = neu(*b.size)
    for x in h:
        for k in range(int(3 * max(0, abs(x) / (breite + .5) - .55)), int(round(h[x]))):
            v = k / max(1, h[x]); u = abs(x) / (breite + .5); s = v * .95 + u * .75
            sx = cx + x + round(1.4 * kreis(t, n, k * .09 + ph[3]) * (k / hoehe))
            setz(lage, sx, fuss - k, WEISS if s < .32 else GELB if s < .58 else GOLD if s < .78 else GLUT if s < 1.05 else ROT)
    lage = kontur(lage, WEIN)
    if funken:
        for i in range(4):
            l = (t / n + ph[4 + i % 4] + i * .27) % 1
            if l < .85: setz(lage, cx + (i - 1.5) * breite * .5 + 2 * kreis(t, n, i * .3), fuss - hoehe * .55 - l * hoehe * .9, (WEISS, GELB, GOLD, GLUT, ROT, DROT)[int(l * 6)])
    return leg(b, lage)
def rauch(b, x, y, t, n, farbe=EIS, zahl=3, hoch=9):  # kleine Wölkchen steigen und lösen sich auf
    for i in range(zahl):
        l = (t / n + i / zahl) % 1; a = int(200 * (1 - l) ** 1.2); r = 1 + (l > .35)
        for i2 in range(r + 1):
            for j in range(r + 1): setz(b, x + i2 + 1.5 * kreis(t, n, i / zahl) * l, y - l * hoch + j, farbe[:3] + (a,)) if hol(b, int(x + i2 + 1.5 * kreis(t, n, i / zahl) * l), int(round(y - l * hoch + j)))[3] < 255 else None

def fuell(b, runden=1):  # Löcher schließen, die beim Verschieben einzelner Pixel entstehen
    for _ in range(runden):
        e = b.copy()
        for y in range(b.height):
            for x in range(b.width):
                if not hol(b, x, y)[3]:
                    n = [hol(b, x + i, y + j) for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))]; n = [c for c in n if c[3]]
                    if len(n) >= 3: e.putpixel((x, y), max(n, key=lambda c: (n.count(c), sum(c[:3]))))
        b = e
    return b
