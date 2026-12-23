# Entwürfe Dark Mode: Untote Fassungen vorhandener Gegner und vier neue Gegner (32 x 32 bzw. 32 x 40)
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import portraets as P, numpy as np
from hilfen import *
from portraets import *
Z = os.path.dirname(os.path.abspath(__file__)) + "/"
GIFT, GIFT2, GIFT3 = F("#e8ff7a"), F("#b6f23c"), F("#5fae2a"); MOOS, MOOS2, MOOS3 = F("#6f8f3a"), F("#48692f"), F("#2c4629")
def flaeche(b, h):
    P.B, P.H = b, h; P.Y, P.X = np.mgrid[0:h, 0:b].astype(float); P.X += .5; P.Y += .5; globals().update(X=P.X, Y=P.Y, B=b, H=h); return P.Bild()
def bild(b): return Image.fromarray(b.a, "RGBA")
def fahl(b, ton, st=.5, dunkel=.78):  # Farbe ausbleichen, Richtung Ton ziehen, abdunkeln; Konturen bleiben
    e = b.copy()
    for x, y, c in pix(b):
        if c in (K, K2): continue
        g = (c[0] * .3 + c[1] * .59 + c[2] * .11) / 255; z = [ton[i] * (.35 + .95 * g) for i in range(3)]
        q = [min(255, (c[i] * (1 - st) + z[i] * st) * dunkel) for i in range(3)]; e.putpixel((x, y), tuple(int(v // 6 * 6) for v in q) + (c[3],))
    return e
def loch(b, *pkt):  # herausgebissene Stellen mit dunklem Rand
    e = b.copy()
    for x, y, r in pkt:
        for j in range(-r - 1, r + 2):
            for i in range(-r - 1, r + 2):
                if i * i + j * j <= r * r + 1: setz(e, x + i, y + j, (0, 0, 0, 0))
    f = e.copy()
    for x, y, c in pix(e):
        if c not in (K, K2) and any(not hol(e, x + i, y + j)[3] for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))): f.putpixel((x, y), K)
    return f
def striche(b, liste, c):
    for x0, y0, x1, y1 in liste: linie(b, x0, y0, x1, y1, c)
def augen(b, l, r):  # links: weit aufgerissen und leuchtend; rechts: hängt halb erloschen
    x, y = l; [setz(b, x + i, y + j, K) for i in range(-1, 5) for j in range(-1, 5)]
    for i in range(4):
        for j in range(4): setz(b, x + i, y + j, GIFT2 if (i in (0, 3) and j in (0, 3)) is False else GIFT3)
    setz(b, x + 1, y + 1, WEISS); setz(b, x + 2, y + 1, GIFT); setz(b, x + 2, y + 2, K); setz(b, x + 1, y + 2, GIFT)
    x, y = r; [setz(b, x + i, y + j, K) for i in range(-1, 4) for j in range(-1, 3)]
    for i in range(3): setz(b, x + i, y + 1, GIFT3 if i != 1 else GIFT2)
def tropf(b, x, y, n, c=GIFT3):
    for k in range(n): setz(b, x, y + k, c)
    setz(b, x, y + n, GIFT2)

def heft():
    b = lade("gegner/vokabelheft"); b = fahl(b, (150, 128, 110), .55, .74)
    b = loch(b, (26, 12, 2), (24, 26, 2)); augen(b, (11, 16), (21, 18))
    for i, j in ((9, 5), (10, 4), (11, 4), (22, 5), (23, 4), (24, 5)): setz(b, i, j, F("#cbb88c")); setz(b, i, j + 1, F("#a08a64"))  # zerfledderte Seiten
    for x in range(15, 20): setz(b, x, 22, F("#d8cc9a") if x % 2 else K)
    setz(b, 16, 23, F("#d8cc9a")); striche(b, [(19, 11, 17, 14), (17, 14, 18, 16)], K2)
    for x, y in ((7, 24), (8, 25), (7, 25), (9, 26), (8, 26), (10, 26), (12, 12), (13, 12), (13, 13), (11, 11), (12, 11)): setz(b, x, y, MOOS if (x + y) % 3 else MOOS2)
    tropf(b, 17, 26, 3); tropf(b, 13, 26, 1)
    return kontur(b)
def ball():
    b = lade("gegner/basketball"); b = fahl(b, (142, 122, 104), .55, .74)
    e = neu(32, 32)  # halb platt: oben eingefallen
    for y in range(32):
        for x in range(32):
            q = y - max(0, (18 - y)) * .28 - (3 if 13 <= x <= 20 and y < 13 else 0) * (13 - min(y, 13)) / 9; c = hol(b, x, int(round(q)))
            if q >= 0 and c[3]: e.putpixel((x, y), c)
    b = fuell(e, 2); augen(b, (8, 16), (20, 17)); b = loch(b, (27, 23, 2))
    linie(b, 13, 11, 19, 14, K)  # Naht
    for k in range(4): linie(b, 13 + k * 2, 10 + k, 13 + k * 2, 13 + k, F("#d8cc9a"))
    for x in range(12, 21): setz(b, x, 22, F("#d8cc9a") if x % 3 else K)
    for x, y in ((6, 21), (7, 22), (6, 22), (7, 23), (8, 23), (5, 20), (22, 25), (23, 24), (21, 26)): setz(b, x, y, MOOS if (x + y) % 3 else MOOS2)
    tropf(b, 15, 26, 3); tropf(b, 18, 25, 2); return kontur(b)
def kopierer():
    b = lade("gegner/kopierer"); b = fahl(b, (130, 140, 118), .6, .72); b = loch(b, (27, 9, 2))
    for y in range(20, 25):
        for x in range(8, 24): setz(b, x, y, K)
    for x in range(9, 23, 3): setz(b, x, 20, F("#d8cc9a")); setz(b, x + 1, 20, F("#d8cc9a")); setz(b, x, 21, F("#a08a64")); setz(b, x + 1, 23, F("#a08a64"))
    augen(b, (9, 14), (19, 16)); striche(b, [(23, 9, 20, 11), (20, 11, 21, 13)], K)
    for x, y in ((4, 24), (5, 24), (5, 25), (6, 25), (4, 23), (25, 20), (26, 20), (26, 21), (25, 19), (13, 8), (14, 8), (15, 9)): setz(b, x, y, MOOS if (x + y) % 3 else MOOS2)
    for y, w in ((25, 0), (26, 1), (27, 0), (28, -1), (29, 0), (30, 1)):  # Papierzunge, zerknüllt
        for x in range(12, 19): setz(b, x + w, y, F("#d8cc9a") if x < 17 else F("#a08a64"))
    setz(b, 13, 27, K2); setz(b, 15, 27, K2); setz(b, 14, 29, K2)
    b.putpixel((14, 4), F("#a08a64")); return kontur(b)

KN = R("#5b5a50", "#8b8a74", "#b9b796", "#dedbb4", "#f7f3d6")
def skelett(zustand=0):  # Bio-Modell: Schädel, Rippen, Ständer mit Rollen
    b = flaeche(32, 40)
    if zustand == 0:
        b.linie([(16, 20), (16, 36)], STAHLR[1], 2, 1); b.linie([(9, 37), (23, 37)], STAHLR[2], 2, 1)
        for x in (9, 23): b.leg(oval(x, 38.5, 1.5), K, 0)
        for s in (-1, 1): b.linie([(16 + s * 5, 19), (16 + s * 9, 23), (16 + s * 10, 17 if s > 0 else 29)], KN[3], 2, 1); b.linie([(16 + s * 2, 30), (16 + s * 4, 35)], KN[2], 2, 1)
        b.form(oval(6, 30, 1.5) | oval(26, 15.5, 1.5), KN, kugel(16, 20, 14) * .5 + .4)
        b.form(kasten(11, 17, 21, 19.5, 1), KN, walze((X - 16) / 6))
        for k in range(3): b.form(oval(16, 22 + k * 2.6, 5.4 - k * .6, 1.5) & ~oval(16, 23 + k * 2.6, 3.6 - k * .5, 1.1), KN, .75 - (X - 11) / 20, 0)
        b.leg(kasten(15, 19, 17, 30), KN[3], 0); b.form(oval(16, 30, 4, 1.8), KN, .7 - (X - 12) / 14)
        cy = 9
    else:  # zerfallen: Knochenhaufen, Schädel oben drauf
        for x0, y0, x1, y1 in ((4, 36, 14, 33), (12, 37, 24, 34), (19, 32, 28, 36), (6, 31, 12, 36)): b.linie([(x0, y0), (x1, y1)], KN[2], 2, 1); [b.form(oval(x, y, 1.8), KN, kugel(x, y, 2.4), 1) for x, y in ((x0, y0), (x1, y1))]
        b.form(oval(20, 35, 5, 1.8) & ~oval(20, 35.6, 3.4, 1), KN, X * 0 + .6); cy = 26
    b.form(oval(16, cy, 8, 7.4) | kasten(10.5, cy + 3, 21.5, cy + 10.5, 2), KN, kugel(16, cy, 9.5, 9) + .12)
    b.leg(oval(12.6, cy + .8, 2.7, 2.6), K, 0); b.leg(oval(19.4, cy + .8, 2.7, 2.6), K, 0)
    b.leg(oval(12.8, cy + 1, 1.5), GIFT2, 0); b.leg(oval(19.6, cy + 1, 1.5), GIFT2, 0); b.p(12, int(cy), WEISS); b.p(19, int(cy), WEISS)
    b.leg(vieleck((15.3, cy + 5), (17, cy + 5), (16.1, cy + 2.6)), K, 0); b.leg(kasten(11.5, cy + 7, 20.5, cy + 8), K, 0)
    for x in range(12, 21, 2): b.p(x, int(cy + 6), KN[1], 1, 1); b.p(x, int(cy + 8), KN[1], 1, 1)
    b.linie([(19, cy - 7), (17.6, cy - 4), (19.4, cy - 2.6)], KN[0], 1)
    return bild(b)
def spind(auf=0):
    b = flaeche(32, 40); r = R("#1b2a3a", "#223a4c", "#2c4e60", "#3a6674", "#5b8a90"); rost = R("#4a2c26", "#7a4428", "#a5602f")
    if not auf:
        b.form(kasten(3, 7, 29, 38, 1), r, walze((X - 16) / 13) * .85); b.leg(kasten(15, 8, 16.6, 37), K, 0)
        for y in (11, 13, 15): b.leg(kasten(6, y, 13, y + 1), K, 0); b.leg(kasten(19, y, 26, y + 1), K, 0)
        b.p(7, 13, GIFT2, 2); b.p(10, 13, GIFT2, 2)  # Augen im Schlitz
        b.leg(kasten(12, 22, 14, 27), MESSING[3], 1); b.leg(kasten(18, 22, 20, 27), MESSING[2], 1)
        b.leg(kasten(20, 18, 25, 21), F("#cbb88c"), 0)
    else:
        b.leg(kasten(5, 6, 27, 38), K, 1); b.form(oval(16, 23, 9, 14), R("#1c1826", "#2b1c38", "#3c2350", "#57306a"), kugel(16, 20, 12, 18))
        for s in (-1, 1):  # Türen aufgesprungen, Zähne an den Kanten
            q = lambda x: 16 + s * (x - 16); p = vieleck((q(24), 7), (q(31.5), 3), (q(31.5), 39), (q(24), 38)); b.form(p, r, .75 - .3 * s * (X - 16) / 16)
            for y in range(9, 37, 4): b.leg(vieleck((q(24), y), (q(24), y + 4), (q(19.5), y + 2)), KN[3], 1)
        for k in range(3): b.leg(kasten(26 + 0 * k, 12 + k * 3, 30, 13 + k * 3), K, 0)
        b.leg(oval(12.4, 16, 2.8, 2.4), GIFT2, 1); b.leg(oval(19.6, 16, 2.8, 2.4), GIFT2, 1); b.p(12, 15, K, 1, 3); b.p(19, 15, K, 1, 3); b.p(11, 15, WEISS); b.p(18, 15, WEISS)
        zunge = [(16, 26), (15, 30), (17, 34), (13, 37), (8, 37)]; b.linie(zunge, F("#7a3f86"), 5, 1); b.linie(zunge, F("#a964be"), 2)
    i = bild(b)
    zr = random.Random(4)
    for _ in range(46):
        x, y = zr.randint(3, 29), zr.choice((zr.randint(30, 37), zr.randint(8, 37))); c = hol(i, x, y)
        if c in r: setz(i, x, y, rost[zr.randrange(3)]); setz(i, x, y + 1, rost[zr.randrange(2)]) if hol(i, x, y + 1) in r else None
    for x, y in ((3, 8), (4, 8), (5, 9), (4, 9), (3, 10), (4, 11), (27, 36), (26, 37), (25, 37), (24, 36)): setz(i, x, y, MOOS) if hol(i, x, y)[3] else None
    return i
SCH = R("#14121f", "#1e1b30", "#2a2742", "#3a3858", "#51517a")
def schatten(art=0):  # Vergessene Klasse: Schatten in Schulkleidung, nach unten ausgefranst
    b = flaeche(32, 34); cx = 16; kopf = 11 + (art == 2)
    koerper = (np.abs(X - cx) < 6.5 + (Y - 18) * .18) & (Y > 17) & (Y < 31 + 2.4 * np.sin(X * 1.6 + art * 2)); b.form(koerper, SCH, .62 - (X - 10) / 24 - (Y - 17) / 40)
    for s in (-1, 1): hoch = (art == 0) or (art == 1 and s > 0); b.linie([(cx + s * 6, 20), (cx + s * 10, 22 if hoch else 25), (cx + s * (12 if hoch else 9), 17 if hoch else 30)], SCH[3 if s < 0 else 2], 2.6, 1)
    b.form(oval(cx, kopf, 7.6, 7.2), SCH, kugel(cx, kopf, 9) * .95)
    if art == 0: b.form(vieleck((8, 9), (10, 3), (13, 5), (15, 1), (18, 4), (21, 2), (24, 9), (20, 7), (12, 8)), SCH, .8 - Y / 14); b.leg(kasten(20, 19, 23, 28), F("#5a3040"), 1)
    if art == 1: [b.form(oval(cx + s * 8.6, 13, 2.6, 5), SCH, X * 0 + .5) for s in (-1, 1)]; b.leg(vieleck((13, 18), (19, 18), (16, 23)), F("#4a5a7a"), 0)
    if art == 2: b.form(kasten(8, 3.6, 24, 7.5, 2) | kasten(4, 7, 14, 8.6), R("#2d3a34", "#3f5444", "#587455"), .8 - X / 34); b.leg(vieleck((13, 18), (19, 18), (16, 29)), F("#46304e"), 0)
    for x in (12.6, 19.4): b.leg(oval(x, kopf + 1, 1.9, 1.7), GIFT2, 0); b.p(int(x - .6), int(kopf), WEISS)
    b.leg(oval(cx, kopf + 4.6, 1.6, 1.1), K, 0); return bild(b)
def pilz(auf=0):
    b = flaeche(32, 32); hut = R("#3a2a4a", "#5a3a68", "#7d5488", "#a57aa6", "#cfa9c4"); st = R("#5d6146", "#8b8c64", "#b8b487", "#dcd6a8")
    b.leg(oval(16, 28, 14, 3.4), MOOS3, 1); b.leg(oval(13, 27.4, 9, 2.2), MOOS2, 0)
    for cx, cy, r, h in ((6, 21, 5, 6), (26, 22, 5, 5), (16, 14 - auf, 11, 13)):
        b.form(kasten(cx - r * .38, cy, cx + r * .38, cy + h, 1.5), st, walze((X - cx) / (r * .42)) * .9); b.form(oval(cx, cy, r, r * .74) & (Y < cy + r * .3), hut, kugel(cx, cy, r * 1.1, r))
        b.leg(oval(cx, cy + r * .24, r * .82, r * .16) & (Y > cy + r * .22), st[0], 0)
        for dx, dy, q in ((-.45, -.3, .17), (.25, -.45, .2), (.62, -.05, .12), (-.1, -.02, .1)): b.leg(oval(cx + dx * r, cy + dy * r, r * q + .3), GIFT2 if r > 8 else GIFT3, 0)
    for x in (13.2, 18.8): b.leg(oval(x, 21.5 - auf, 1.7, 2), K, 0); b.p(int(x), int(21 - auf), GIFT)
    b.leg(kasten(14.5, 24.6, 17.8, 25.6), K, 0); i = bild(b)
    zr = random.Random(9)
    for k in range(26 if auf else 9): setz(i, zr.randint(1, 30), zr.randint(0, 12), (GIFT, GIFT2, GIFT3)[k % 3][:3] + (220 if k % 2 else 130,))
    return i
ALLE = {"heft": heft(), "ball": ball(), "kopierer": kopierer(), "skelett-0": skelett(0), "skelett-1": skelett(1), "spind-0": spind(0), "spind-1": spind(1), "schatten-0": schatten(0), "schatten-1": schatten(1), "schatten-2": schatten(2), "pilz-0": pilz(0), "pilz-1": pilz(1)}
if __name__ == "__main__":
    b = Image.new("RGB", (1500, 760), (58, 60, 78)); x = y = 0
    for k, (n, i) in enumerate(ALLE.items()):
        i.save(Z + "w-" + n + ".png"); g = i.resize((i.width * 7, i.height * 7), 0); b.paste(g, (k % 6 * 248 + 10, k // 6 * 380 + 300 - g.height + 40), g)
    b.save(Z + "wesen.png")
