# Porträts der vier Endgegner für den Auftritt (#112): 128 x 104, im Spiel doppelt so groß. Gezeichnet nach den Figuren im Spiel, Licht von links oben.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hilfen import *
import numpy as np
B, H = 128, 104
Y, X = np.mgrid[0:H, 0:B].astype(float); X += .5; Y += .5
def R(*f): return [F(c) if isinstance(c, str) else c for c in f]
MESSING = R("#4a2030", "#784024", "#9c4e2a", "#c8732c", "#ed9630", "#ffb638", "#ffca43", "#ffeb7b", "#fff8d8")
STAHLR = R("#27335b", "#394e7d", "#5376a3", "#81a8c0", "#b3d4d5", "#daf1e3", "#fffbea")
BLAU = R("#1c2350", "#22356b", "#245283", "#1f6fa0", "#1884af", "#32bed2", "#87f2eb")
NACHT = R("#1d1b38", "#27335b", "#30447a", "#46639a", "#6b8fc0", "#9cc4dc")
ZIEGEL = R("#4a2535", "#683d3e", "#95503d", "#bc6840", "#e48e4b", "#f5b879")
BALL = R("#2c6b3a", "#4f9a2f", "#86c92c", "#b8ec38", "#e0ff62", "#fbffd0")
GUMMI = R("#1c1826", "#2a2238", "#382842", "#51405e", "#74618a")
GLUTR = R("#712943", "#aa3444", "#e64b42", "#ff8150", "#ffca43", "#fff8d8")
GRUEN = R("#0f2f38", "#184051", "#166062", "#208883", "#41b99a", "#88dfae", "#ceffc0")
class Bild:
    def __init__(s): s.a = np.zeros((H, B, 4), np.uint8)
    def leg(s, m, farben, rand=1, innen=None):  # Maske m füllen (farben: Farbe oder Feld), dunkler Rand außen herum
        m = m & (innen if innen is not None else True)
        d = m.copy()
        for _ in range(rand):
            e = d.copy(); e[1:] |= d[:-1]; e[:-1] |= d[1:]; e[:, 1:] |= d[:, :-1]; e[:, :-1] |= d[:, 1:]; d = e
        if innen is not None: d &= innen
        s.a[d & ~m] = K; s.a[m] = farben[m] if isinstance(farben, np.ndarray) else farben
    def form(s, m, rampe, licht, rand=1, innen=None): s.leg(m, stufen(rampe, licht), rand, innen)
    def p(s, x, y, c, w=1, h=1): s.a[max(0, y):y + h, max(0, x):x + w] = c
    def linie(s, pts, c, dicke=1, rand=0):
        m = np.zeros((H, B), bool)
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]): m |= strecke(x0, y0, x1, y1) <= dicke / 2
        s.leg(m, c, rand)
def stufen(rampe, w): return np.array(rampe, np.uint8)[np.clip((np.clip(w, 0, .999) * len(rampe)).astype(int), 0, len(rampe) - 1)]
def strecke(x0, y0, x1, y1):
    dx, dy = x1 - x0, y1 - y0; t = np.clip(((X - x0) * dx + (Y - y0) * dy) / (dx * dx + dy * dy + 1e-9), 0, 1); return np.hypot(X - x0 - t * dx, Y - y0 - t * dy)
def oval(cx, cy, rx, ry=None): return ((X - cx) / rx) ** 2 + ((Y - cy) / (ry or rx)) ** 2 <= 1
def kugel(cx, cy, rx, ry=None):  # Licht auf einer Kugel
    u, v = (X - cx) / rx, (Y - cy) / (ry or rx); n = np.sqrt(np.clip(1 - u * u - v * v, 0, 1)); return np.clip(.12 + .95 * (-.5 * u - .62 * v + .6 * n), 0, 1) ** 1.15
def kasten(x0, y0, x1, y1, r=0):
    dx = np.maximum(np.maximum(x0 + r - X, X - (x1 - r)), 0); dy = np.maximum(np.maximum(y0 + r - Y, Y - (y1 - r)), 0)
    return (dx * dx + dy * dy <= max(r, .01) ** 2) & (X > x0) & (X < x1) & (Y > y0) & (Y < y1)
def vieleck(*p):
    m = np.zeros((H, B), bool); n = len(p)
    for i in range(n):
        (xa, ya), (xb, yb) = p[i], p[(i + 1) % n]
        if ya != yb: m ^= ((ya > Y) != (yb > Y)) & (X < (xb - xa) * (Y - ya) / (yb - ya) + xa)
    return m
def spiegel(p, cx=64): return [(2 * cx - x, y) for x, y in p]
def walze(u, glanz=-.45):  # Metall um eine senkrechte Achse: u von -1 bis 1
    return np.clip(.62 - .5 * np.maximum(0, u) ** 1.3 - .35 * np.maximum(0, -u - .5) + .42 * np.exp(-((u - glanz) / .16) ** 2) + .12 * np.exp(-((u - .82) / .07) ** 2), 0, .999)
def auge(b, cx, cy, s, rampe, gr=1.0, innen=None):  # böses Auge: schräges Lid, glühender Kern; s = -1 links, 1 rechts
    lid = (Y - cy) > (-(X - cx) * s * .55 - 2.5 * gr)
    m = oval(cx, cy, 13 * gr, 8.5 * gr) & lid
    d = np.hypot((X - cx + s * 2 * gr) / 1.25, Y - cy - 1.5 * gr) / (9.5 * gr)
    b.form(m, rampe, 1.08 - d, 1, innen)
    b.leg(oval(cx - s * 2 * gr, cy + 1.8 * gr, 1.7 * gr, 3 * gr) & m, K, 0)
    b.p(int(cx - s * 2 * gr) - int(5 * gr), int(cy - .5 * gr) + 1, WEISS, 2, 2)
def zahnrad(b, cx, cy, r, zaehne, rampe, dreh=0, loch=.35):
    w = np.arctan2(Y - cy, X - cx) + dreh; d = np.hypot(X - cx, Y - cy); m = d <= np.where(np.cos(w * zaehne) > 0, r, r * .8)
    b.form(m, rampe, kugel(cx, cy, r * 1.3) * .9 + .1 * (d > r * .62)); b.leg((d < r * .66) & (d > r * .56), rampe[1], 0); b.leg(d < r * loch, K2, 1)

def schulglocke():
    b = Bild(); cx = 64
    for s in (-1, 1):  # Hämmer an Stangen, Elektromagnete
        q = lambda x: cx + s * (x - cx)
        b.linie([(q(108), 62), (q(119), 12)], STAHL, 3, 1); b.linie([(q(107), 62), (q(118), 12)], EIS, 1)
        b.form(oval(q(118), 13, 8), STAHLR, kugel(q(118), 13, 8))
        m = kasten(min(q(100), q(126)), 48, max(q(100), q(126)), 84, 3); b.form(m, STAHLR, walze((X - q(113)) / 14) * .8)
        for y in range(53, 80, 5): b.leg(kasten(min(q(102), q(124)), y, max(q(102), q(124)), y + 3), stufen(R("#784024", "#b75e2c", "#ed9630", "#ffca43"), walze((X - q(113)) / 12)), 0)
    ring = np.hypot(X - cx, Y - 13); b.leg(ring < 13, K, 0); b.leg((ring < 12) & (ring > 5.5), stufen(MESSING, .5 + .3 * np.cos(np.arctan2(Y - 13, X - cx) + 2.2) + .22 * (np.abs(ring - 10) < 1)), 0); b.a[ring < 4.5] = 0
    b.form(kasten(cx - 20, 19, cx + 20, 28, 3), MESSING, walze((X - cx) / 20))
    hw = 18 + 25 * np.sqrt(np.clip((Y - 25) / 26, 0, 1)) + 7 * np.clip((Y - 62) / 26, 0, 1) ** 2  # Glockenprofil
    b.form((np.abs(X - cx) < hw) & (Y > 26) & (Y < 90), MESSING, walze((X - cx) / hw) - .1 * np.clip((Y - 60) / 30, 0, 1) + .1 * np.exp(-((Y - 29) / 3) ** 2))
    for y in (33, 35): b.leg((np.abs(X - cx) < hw - 1) & (np.abs(Y - y - .5) < .6), MESSING[2 if y == 35 else 7], 0)
    for x, y in ((37, 41), (91, 41)): b.form(oval(x, y, 2.6), MESSING, kugel(x, y, 2.6))
    b.linie([(82, 30), (85, 36), (82, 40), (86, 45)], MESSING[1], 1.2)  # Riss
    b.leg(vieleck((21, 47), (30, 42), (60, 56), (68, 56), (98, 42), (107, 47), (104, 68), (88, 74), (70, 65), (58, 65), (40, 74), (24, 68)), K2, 1)  # dunkle Augenhöhlen
    auge(b, 43, 60, -1, GLUTR, 1.15); auge(b, 85, 60, 1, GLUTR, 1.15)
    for s in (-1, 1):  # Brauen aus Eisen
        p = [(61, 58), (61, 50), (24, 35), (19, 41), (24, 46)]; p = p if s < 0 else spiegel(p)
        b.form(vieleck(*p), STAHLR, .62 - (Y - 34 - np.abs(X - cx) * -.42 - 18) / 16 * .5); x = 29 if s < 0 else 97; b.p(x, 41, K, 2, 2); b.p(x, 41, EIS)
    maul = vieleck((38, 77), (52, 73), (76, 73), (90, 77), (84, 88), (44, 88)); b.leg(maul, WEIN, 1)
    for x in range(41, 90, 7): b.leg(vieleck((x, 72), (x + 7, 72), (x + 3.5, 80)) & maul, CREME, 0); b.leg(vieleck((x - 3, 89), (x + 4, 89), (x + .5, 83)) & maul, F("#e6ab72"), 0)
    b.form(kasten(5, 88, 123, 97, 4), MESSING, walze((X - cx) / 59) + .18 * (Y < 91) - .2 * (Y > 95))
    b.leg(oval(cx, 98, 53, 10) & (Y > 98), stufen(GUMMI, .5 - (Y - 98) / 14), 1); b.form(oval(cx, 101, 14, 11) & (Y > 91), MESSING, kugel(cx, 101, 14, 12))
    for x, y in ((14, 90), (30, 90)): b.p(x, y, WEISS, 9, 1)
    return b

def ballmaschine():
    b = Bild(); cx = 64
    for x, y in ((39, 13), (53, 9), (67, 7), (81, 9), (93, 14), (32, 20), (46, 19), (60, 18), (74, 18), (88, 20), (98, 22)):
        b.form(oval(x, y, 9.5), BALL, kugel(x, y, 9.5) * .84); w = np.hypot(X - x - 10, Y - y + 4); b.leg((np.abs(w - 10) < .7) & oval(x, y, 8.5), F("#fbffd0"), 0)
    b.form(vieleck((21, 23), (107, 23), (98, 39), (30, 39)), BLAU, walze((X - cx) / 43)); b.form(kasten(17, 21, 111, 27, 2), STAHLR, walze((X - cx) / 47) + .1)
    for x in range(34, 98, 8): b.leg(kasten(x, 30, x + 3, 37), BLAU[1], 0); b.leg(kasten(x, 30, x + 1, 37), BLAU[0], 0)
    for s in (-1, 1):  # Schwungräder an den Seiten
        q = lambda x: cx + s * (x - cx); a, c = sorted((q(104), q(127)))
        b.form(kasten(a, 46, c, 92, 5), BLAU, walze((X - (a + c) / 2) / 13) * .9)
        for y in range(52, 88, 7): b.leg(kasten(a + 4, y, c - 4, y + 4), BLAU[0], 0); b.leg(kasten(a + 4, y, c - 4, y + 1), BLAU[5], 0)
    b.form(kasten(18, 37, 110, 110, 8), BLAU, walze((X - cx) / 46) * .92 + .1 * (Y < 41) - .12 * np.clip((Y - 75) / 30, 0, 1))
    for x, y in ((25, 44), (102, 44), (25, 96), (102, 96)): b.form(oval(x, y, 2.4), STAHLR, kugel(x, y, 2.4))
    for k in range(4): b.leg(vieleck((22 + k * 5, 90), (25 + k * 5, 90), (21 + k * 5, 98), (18 + k * 5, 98)) & (X > 21), GOLD, 0); b.leg(vieleck((88 + k * 5, 90), (91 + k * 5, 90), (87 + k * 5, 98), (84 + k * 5, 98)) & (X < 108), GOLD, 0)
    b.leg(vieleck((24, 47), (104, 47), (101, 69), (86, 74), (42, 74), (27, 69)), K2, 1); b.leg(vieleck((26, 49), (102, 49), (101, 52), (27, 52)), GUMMI[3], 0)
    auge(b, 43, 60, -1, GLUTR, 1.2); auge(b, 85, 60, 1, GLUTR, 1.2)
    for s in (-1, 1):
        p = [(60, 60), (61, 52), (27, 41), (22, 46), (25, 50)]; b.form(vieleck(*(p if s < 0 else spiegel(p))), BLAU, .95 - (Y - 41 - (40 - np.abs(X - cx)) * .32) / 11 * .75)
    b.form(oval(cx, 85, 24), STAHLR, kugel(cx, 85, 27) * .95); b.leg(oval(cx, 85, 19), BLAU[1], 1); b.leg(oval(cx, 85, 17), GUMMI[0], 0)  # Rohr
    b.form(oval(cx, 86, 13), BALL, kugel(cx, 86, 13) * .9, 1); w = np.hypot(X - cx - 15, Y - 80); b.leg((np.abs(w - 14) < 1) & oval(cx, 86, 12), F("#fbffd0"), 0)
    for k in range(8): a = k * math.pi / 4 + .39; b.leg(oval(cx + 21.5 * math.cos(a), 85 + 21.5 * math.sin(a), 1.4), K, 0)
    return b

def turmuhr():
    b = Bild(); cx, cy = 64, 57
    for s in (-1, 1):  # Mauer, Türmchen, Zahnräder
        q = lambda x: cx + s * (x - cx); a, c = sorted((q(97), q(124))); b.form(kasten(a, 34, c, 110), ZIEGEL, walze((X - (a + c) / 2) / 15) * .8)
        for y in range(38, 104, 6):
            b.leg((np.abs(Y - y - .5) < .6) & kasten(a, 34, c, 110), ZIEGEL[1], 0)
            for x in range(int(a) + 4 + (y // 6 % 2) * 4, int(c) - 1, 9): b.p(x, y + 1, ZIEGEL[1], 1, 5)
        b.form(vieleck((q(93), 34), (q(127.9), 34), (q(110), 9)), BLAU, .72 - .4 * (X - q(110)) / 17 * (1 if s > 0 else 1) - .1 * (Y.astype(int) % 5 == 0)); b.leg(oval(q(110), 8, 2.4), GOLD, 1)
    b.form(vieleck((38, 18), (90, 18), (64, -8)), BLAU, .75 - .45 * (X - cx) / 26 - .12 * (Y.astype(int) % 5 == 0))
    zahnrad(b, 17, 86, 17, 9, MESSING, .2); zahnrad(b, 111, 86, 17, 9, MESSING, .5); zahnrad(b, 20, 30, 9, 8, MESSING, .1); zahnrad(b, 108, 30, 9, 8, MESSING, .4)
    d = np.hypot(X - cx, Y - cy); w = np.arctan2(Y - cy, X - cx)
    b.form(d < 47, MESSING, np.clip(.55 + .42 * np.cos(w + 2.25) + .12 * (np.abs(d - 44) < 1.2), 0, 1), 2); b.leg(d < 39.5, stufen(NACHT, .42 - .3 * np.cos(w + 2.25)), 1)  # Ring: Licht links oben
    for k in range(12):
        a = k * math.pi / 6; x, y = cx + 43 * math.cos(a), cy + 43 * math.sin(a); b.form(oval(x, y, 2.6), MESSING, kugel(x, y, 2.6) + .15)
        x0, y0, x1, y1 = (cx + r * math.cos(a) if i % 2 == 0 else cy + r * math.sin(a) for i, r in enumerate((32, 32, 37, 37))); b.linie([(x0, y0), (x1, y1)], GELB if k % 3 == 0 else GOLD, 2.4 if k % 3 == 0 else 1.2)
    b.leg(d < 29.5, GOLD, 1); b.leg(d < 28, stufen(GRUEN, .5 - .28 * np.cos(w + 2.25) - .12 * (d > 24)), 1)
    b.linie([(cx, cy), (47, 27)], EIS2, 3, 1); b.leg(vieleck((42, 29), (52, 24), (41, 16)), EIS2, 1)  # fünf vor zwölf
    b.linie([(cx, cy), (cx, 32)], EIS, 3, 1); b.leg(vieleck((58.5, 35), (69.5, 35), (64, 23)), EIS, 1)
    b.leg(vieleck((37, 47), (45, 44), (61, 56), (60, 66), (44, 68), (38, 60)), K2, 0); b.leg(vieleck(*spiegel([(37, 47), (45, 44), (61, 56), (60, 66), (44, 68), (38, 60)])), K2, 0)
    auge(b, 49, 58, -1, GLUTR, .82); auge(b, 79, 58, 1, GLUTR, .82)
    for s in (-1, 1): p = [(62, 58), (62, 51), (39, 39), (35, 43), (38, 48)]; b.form(vieleck(*(p if s < 0 else spiegel(p))), MESSING, .98 - (Y - 39 - (25 - np.abs(X - cx)) * .5) / 10 * .7)
    b.form(oval(cx, cy + 4, 5), MESSING, kugel(cx, cy + 4, 5) + .1)
    maul = vieleck((46, 73), (56, 70), (72, 70), (82, 73), (74, 81), (54, 81)); b.leg(maul, K2, 1)
    for x in range(47, 82, 5): b.leg(vieleck((x, 69), (x + 5, 69), (x + 2.5, 76)) & maul, CREME, 0)
    b.linie([(cx, 100), (cx, 112)], GOLD, 3, 1)
    return b

def funktionator():
    b = Bild(); cx = 60
    for s in (-1, 1):  # Schultern
        x = 60 + s * 40; b.form(oval(x, 84, 20, 19), NACHT, kugel(x, 84, 21, 20) + .05); b.linie([(x - 13, 92), (x, 97), (x + 13, 92)], CYAN if s < 0 else TK, 2)
        b.form(oval(x, 79, 3.4), MESSING, kugel(x, 79, 3.4) + .1)
    b.form(kasten(29, 74, 91, 112, 5), NACHT, walze((X - cx) / 31) * .85); b.leg(kasten(35, 88, 85, 112, 2), GUMMI[0], 1)  # Brust mit Tastenfeld
    for j in range(2):
        for i in range(5):
            x, y = 38 + i * 9, 90 + j * 8; f = [MESSING[4], ROT][j] if i == 4 else MESSING[5] if i == 3 else STAHL; b.leg(kasten(x, y, x + 7, y + 6, 1), f, 0); b.p(x + 1, y, heller(f), 5, 1); b.p(x + 1, y + 5, dunkler(f), 5, 1)
    b.form(kasten(46, 72, 74, 79), STAHLR, walze((X - cx) / 14) * .7)
    kopf = kasten(22, 28, 98, 74, 7); b.form(kopf, NACHT, walze((X - cx) / 38) * .9 + .12 * (Y < 32), 2)
    for s in (-1, 1): x = cx + s * 41; b.form(kasten(x - 4, 42, x + 4, 62, 2), MESSING, walze((X - x) / 4))
    schirm = kasten(28, 35, 92, 69, 4); b.leg(schirm, stufen(GRUEN, .34 - .2 * np.hypot((X - cx) / 40, (Y - 52) / 22)), 1)
    b.leg(schirm & ((((X - cx).astype(int)) % 8 == 0) | ((Y - 52).astype(int) % 8 == 0)), GRUEN[2], 0); b.leg(vieleck((31, 36), (43, 36), (33, 50), (30, 50)) & schirm, GRUEN[3], 0)
    gr = R("#166062", "#208883", "#41b99a", "#88dfae", "#ceffc0", "#fffbea")
    auge(b, 45, 48, -1, gr, .95, schirm); auge(b, 75, 48, 1, gr, .95, schirm)
    for s in (-1, 1): p = [(cx - 2, 47), (cx - 2, 42), (34, 36), (31, 39), (34, 43)]; b.leg(vieleck(*(p if s < 0 else spiegel(p, cx))), MINT, 1, schirm)
    kurve = [(x, 62.5 + 3.6 * math.sin((x - 33) / 54 * 4 * math.pi)) for x in range(33, 88)]; b.linie(kurve, HGR, 2.6); b.linie(kurve, WEISS, 1)  # Mund: Sinuskurve
    # Krone: Geodreieck-Halbkreis
    krone = (np.hypot(X - cx, Y - 31) < 31) & (Y < 31); d = np.hypot(X - cx, Y - 31); w = np.arctan2(31 - Y, X - cx)
    b.form(krone, MESSING, .66 + .3 * np.cos(w - 2.2) - .1 * (d > 28), 2); b.leg((d < 14) & (Y < 26), K2, 1)
    for k in range(1, 18): a = k * math.pi / 18; r0 = 20 if k % 3 == 0 else 24; b.linie([(cx + r0 * math.cos(a), 31 - r0 * math.sin(a)), (cx + 28 * math.cos(a), 31 - 28 * math.sin(a))], MESSING[1], 1.1)
    b.form(kasten(26, 26, 94, 32, 2), MESSING, walze((X - cx) / 34) + .1)
    b.form(vieleck((60, 13), (66, 19), (60, 26), (54, 19)), BLAU, .95 - (X + Y - 72) / 18)
    # Bleistift schräg nach oben, Hand davor
    ax, ay, ex, ey = 116, 104, 108, 22; ux, uy = (ex - ax) / math.hypot(ex - ax, ey - ay), (ey - ay) / math.hypot(ex - ax, ey - ay); l = (X - ax) * ux + (Y - ay) * uy; q = (X - ax) * -uy + (Y - ay) * ux; L = math.hypot(ex - ax, ey - ay)
    b.leg((np.abs(q) < 8) & (l > -9) & (l < L), stufen(MESSING, np.where(q < -3, .95, np.where(q < 3, .72, .45))), 2)
    b.leg((np.abs(q) < 8 * np.clip((L + 17 - l) / 17, 0, 1)) & (l >= L), stufen(R("#bc6840", "#e6ab72", "#ffdb97"), .9 - (q + 8) / 17), 2); b.leg((np.abs(q) < 8 * np.clip((L + 17 - l) / 17, 0, 1)) & (l >= L + 10), K, 0)
    b.form(oval(112, 84, 13, 11), NACHT, kugel(112, 84, 14, 12) + .08)
    for k in range(4): b.form(oval(103 + k * 6, 79, 3.6, 5.5), STAHLR, kugel(103 + k * 6, 79, 4, 6))
    # Zirkel in der anderen Hand
    b.linie([(12, 54), (4, 92)], STAHL, 4, 1); b.linie([(12, 54), (23, 92)], EIS2, 4, 1); b.leg(vieleck((2, 92), (6, 92), (3, 101)), EIS, 1); b.leg(vieleck((21, 91), (26, 91), (25, 101)), GOLD, 1)
    b.linie([(12, 48), (12, 40)], GOLD, 4, 1); b.form(oval(12, 53, 7), MESSING, kugel(12, 53, 7)); b.leg(oval(12, 53, 2.2), CYAN, 1)
    b.form(oval(12, 75, 10, 8), NACHT, kugel(12, 75, 11, 9) + .08)
    for k in range(3): b.form(oval(6 + k * 6, 72, 3.6, 5.5), STAHLR, kugel(6 + k * 6, 72, 4, 6))
    return b

if __name__ == "__main__":
    ziel = sys.argv[1] if len(sys.argv) > 1 else G + "boss/"
    for f in (schulglocke, ballmaschine, turmuhr, funktionator): Image.fromarray(f().a, "RGBA").save(os.path.join(ziel, "portraet-" + f.__name__ + ".png"), optimize=True)
