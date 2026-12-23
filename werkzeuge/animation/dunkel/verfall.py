# Entwürfe Dark Mode: Verfallsteile, die über die vorhandenen Räume gelegt werden
from wesen import *
import wesen as W_
def flaeche(b, h):
    r = W_.flaeche(b, h); globals().update(X=P.X, Y=P.Y, B=b, H=h); return r
zr = random.Random(5); T = {}
def riss(b, x, y, l, w, tief=2, hell=None):  # gerade Stücke mit Knicken, Äste nach außen
    while l > 0:
        n = zr.randint(4, 9); w2 = w + zr.uniform(-.7, .7)
        for _ in range(n):
            setz(b, x, y, F("#231a2a") if tief else F("#4a3e44"))
            if tief == 2 and zr.random() < .6: setz(b, x, y + 1, F("#231a2a"))
            if hell and hol(b, x + 1, y + 1)[3] == 0: setz(b, x + 1, y + 1, hell)
            x += math.cos(w2); y += math.sin(w2) * .75
        if tief and zr.random() < .75: riss(b, x, y, l * .45, w + zr.choice((-1, 1)) * zr.uniform(.7, 1.1), tief - 1, hell)
        l -= n
for k, (x, y, w) in enumerate(((3, 8, .35), (88, 6, 2.6), (4, 60, -.6), (90, 58, 3.6))): b = neu(96, 68); riss(b, x, y, 74, w, 2, F("#c9bba6", 90)); T["riss-%d" % k] = b
def fliese(seed):  # herausgebrochene Bodenplatte
    z = random.Random(seed); b = flaeche(34, 26); m = vieleck((1, 1), (z.randint(20, 32), 1), (33, z.randint(5, 12)), (33, 25), (z.randint(6, 14), 25), (1, z.randint(14, 22))); b.leg(m, F("#3b2f33"), 1)
    for _ in range(26): x, y = z.uniform(3, 30), z.uniform(3, 23); b.leg(oval(x, y, z.uniform(.8, 2.4), z.uniform(.6, 1.6)) & m, F(("#4d3f40", "#2c2329", "#5e4d49")[z.randrange(3)]), 0)
    b.leg(m & (Y < 3), F("#1c1620"), 0); b.leg(m & (X < 2.6), F("#1c1620"), 0); return bild(b)
for k in range(3): T["fliese-%d" % k] = fliese(k + 11)
def zacken(cx, cy, rx, ry, n, streu, seed):
    z = random.Random(seed); return [(cx + rx * (1 + z.uniform(-streu, streu)) * math.cos(a * 2 * math.pi / n), cy + ry * (1 + z.uniform(-streu, streu)) * math.sin(a * 2 * math.pi / n)) for a in range(n)]
def loch_boden():
    b = flaeche(96, 72); p = zacken(48, 36, 38, 26, 17, .16, 3); m = vieleck(*p); b.leg(m, F("#6b5a50"), 1); q = [(48 + (x - 48) * .92, 37 + (y - 36) * .9) for x, y in p]; i = vieleck(*q); b.leg(i, F("#15121f"), 1)
    for y in (24, 38, 52): b.leg(kasten(4, y, 92, y + 4) & i, F("#4a3430"), 1); b.leg(kasten(4, y, 92, y + 1) & i, F("#6d4a3a"), 0)
    b.linie([(20, 60), (40, 44), (66, 46), (80, 30)], F("#3f5a68"), 4, 1, ) ; b.linie([(20, 59), (40, 43), (66, 45), (80, 29)], F("#7fa0a8"), 1)
    b.a[~m & (b.a[..., 3] > 0) & ~vieleck(*[(48 + (x - 48) * 1.04, 36 + (y - 36) * 1.05) for x, y in p])] = 0
    for x, y in p[::2]: b.form(oval(x, y, 3, 2.2), R("#4b3f42", "#75655c", "#9c8a78"), kugel(x, y, 4))
    e = bild(b); [setz(e, 58 + k, 47, GIFT2) for k in (0, 1, 5, 6)]; [setz(e, 58 + k, 48, GIFT3) for k in (0, 1, 5, 6)]; return e
T["loch"] = loch_boden()
def moos(w, h, n, seed):
    z = random.Random(seed); b = flaeche(w, h); m = np.zeros((h, w), bool)
    for _ in range(n): m |= oval(w / 2 + z.gauss(0, w * .19), h / 2 + z.gauss(0, h * .17), z.uniform(3, 8), z.uniform(2, 5))
    b.leg(m, MOOS3, 0); o = np.roll(m, 1, 0) & m & np.roll(m, 1, 1); b.leg(o & np.roll(o, 1, 0), MOOS2, 0); e = bild(b)
    for x, y, c in pix(e):
        if c == MOOS2 and z.random() < .2: setz(e, x, y, MOOS)
        if c == MOOS3 and z.random() < .12: setz(e, x, y, (0, 0, 0, 0))
    return e
T["moos-0"] = moos(64, 40, 9, 1); T["moos-1"] = moos(48, 30, 6, 2); T["moos-2"] = moos(80, 44, 12, 4)
def schutt(seed, w=40, h=26, n=16):
    z = random.Random(seed); b = flaeche(w, h); b.leg(oval(w / 2, h - 7, w * .42, 5), F("#2a2430", 130), 0)
    for k in range(n): x, y, r = z.gauss(w / 2, w * .16), z.gauss(h * .62, h * .13), z.uniform(1.4, 4.4); b.form(vieleck(*zacken(x, y, r, r * .75, 6, .25, seed * 50 + k)), R("#4b4048", "#6f6462", "#978a80", "#beb2a0") if k % 4 else R("#4a2c26", "#7a4438", "#a5604a"), kugel(x, y, r * 1.3) + .1)
    return bild(b)
T["schutt-0"] = schutt(2); T["schutt-1"] = schutt(6, 56, 34, 26)
def papier():
    b = flaeche(48, 32)
    for k in range(6): x, y = zr.uniform(8, 40), zr.uniform(7, 25); w = zr.uniform(0, 3); b.leg(vieleck(*[(x + 5.4 * math.cos(w + a), y + 4 * math.sin(w + a)) for a in (.6, 2.5, 3.8, 5.7)]), F(("#bdb294", "#a39a84", "#8c8a80")[k % 3]), 1)
    return bild(b)
T["papier"] = papier()
def pfuetze():
    b = flaeche(72, 40); m = oval(30, 20, 26, 12) | oval(50, 24, 18, 9); b.leg(m, F("#1d2f38", 225), 0); b.leg(oval(28, 18, 18, 7), F("#2c4a55", 225), 0); b.leg(oval(22, 15, 7, 1.6) | oval(48, 21, 5, 1), F("#8fb7bb", 230), 0); return bild(b)
T["pfuetze"] = pfuetze()
def stuhl():
    b = flaeche(36, 32); h = R("#4a2c26", "#7a4a30", "#9c6640", "#b98556")
    for p in (((8, 26), (24, 28)), ((10, 14), (27, 16))): b.linie(p, F("#5a6a78"), 2, 1)
    b.form(vieleck((5, 12), (11, 10), (13, 28), (7, 30)), h, .8 - (X - 5) / 12); b.form(vieleck((12, 8), (22, 4), (25, 9), (14, 13)), h, .9 - (Y - 4) / 12); b.linie([(24, 15), (30, 11)], F("#5a6a78"), 2, 1); return bild(b)
T["stuhl"] = stuhl()
def tisch():
    b = flaeche(48, 36); h = R("#3a2a26", "#5e4030", "#84603f", "#a37c52"); b.linie([(8, 31), (12, 18)], F("#55636f"), 3, 1); b.linie([(40, 32), (38, 22)], F("#55636f"), 3, 1)
    b.form(vieleck((4, 16), (22, 7), (27, 24), (10, 26)), h, .85 - (Y - 7) / 24); b.form(vieleck((24, 9), (43, 13), (44, 23), (29, 27)), h, .7 - (Y - 9) / 28); b.linie([(9, 17), (22, 11)], h[3], 1); b.linie([(29, 14), (40, 16)], h[3], 1)
    b.leg(vieleck((22, 6), (26, 14), (23, 18), (28, 27), (25, 28), (20, 18), (23, 14), (20, 7)), K, 0); return bild(b)
T["tisch"] = tisch()
def platte():
    b = flaeche(56, 40); b.leg(oval(28, 28, 24, 8), F("#1a1622", 110), 0); b.form(vieleck((6, 22), (34, 10), (50, 24), (20, 36)), R("#6d6a68", "#918d84", "#b3ae9f", "#d2ccb8"), .9 - (Y - 10) / 40)
    for k in range(4): b.linie([(12 + k * 7, 21 + k * 3.4 - 1), (33 + k * 4.5, 12 + k * 3.6)], F("#7d786f"), 1)
    b.linie([(30, 11), (24, 20), (30, 25), (26, 33)], K, 1); return bild(b)
T["platte"] = platte()
# --- Wand (32 breit, sichtbare Fläche Zeile 8 bis 31) ---
def putz(seed, w=64):
    b = flaeche(w, 32); z = random.Random(seed); p = zacken(w / 2, 17, w * .36, 7.5, 13, .22, seed); m = vieleck(*p) & (Y > 8) & (Y < 25); b.leg(m, F("#7a4438"), 1)
    for y in range(9, 25, 4): b.leg(m & (np.abs(Y - y - .5) < .6), F("#4a2c30"), 0)
    for y in range(9, 25, 4):
        for x in range((y // 4 % 2) * 4, w, 8): b.leg(m & (np.abs(X - x - .5) < .6) & (Y > y) & (Y < y + 4), F("#4a2c30"), 0)
    e = bild(b)
    for x, y, c in pix(e):
        if c == F("#7a4438") and z.random() < .2: setz(e, x, y, F("#95594a") if z.random() < .6 else F("#5e3530"))
    return e
T["putz-0"] = putz(3); T["putz-1"] = putz(8, 48)
def ranken(seed, w=64, h=62):
    b = neu(w, h); z = random.Random(seed)
    for k in range(9):
        x = z.uniform(4, w - 5); l = z.uniform(16, h - 10); ph = z.random() * 6
        for y in range(3, int(l)):
            xx = x + 2.2 * math.sin(y / 5 + ph); setz(b, xx, y, MOOS3); 
            if (y + k) % 4 == 0:
                s = 1 if (y // 4) % 2 else -1
                for i, j, c in ((s, 0, MOOS), (2 * s, 0, MOOS), (s, 1, MOOS2), (2 * s, 1, MOOS2), (3 * s, 0, MOOS2)): setz(b, xx + i, y + j, c)
        if k % 3 == 0: setz(b, x + 2.2 * math.sin(l / 5 + ph), l, GIFT2); setz(b, x + 2.2 * math.sin(l / 5 + ph), l + 1, GIFT3)
    for x in range(w):
        for y in range(1, 5):
            if z.random() < .75 - y * .1: setz(b, x, y, (MOOS2, MOOS3, MOOS)[z.randrange(3)])
    return kontur(b, F("#1c1826", 200))
T["ranken-0"] = ranken(1); T["ranken-1"] = ranken(4, 48, 44); T["ranken-2"] = ranken(7, 96, 74)
def fenster():
    b = flaeche(44, 32); b.leg(kasten(4, 6, 40, 27), K, 1); b.leg(kasten(6, 8, 38, 25), F("#2b3f5e"), 0); b.leg(oval(29, 13, 3.6), F("#e6ecd0"), 0); b.leg(oval(27.6, 12, 3), F("#2b3f5e"), 0)
    b.leg(kasten(21, 8, 23, 25), F("#6b7580"), 0); b.leg(kasten(4, 25, 40, 28), F("#6b7580"), 1); b.leg(vieleck((7, 9), (14, 9), (10, 17), (7, 14)), F("#86a3b5"), 0)
    h = R("#3f2c28", "#5f4434", "#84603f"); 
    for p in (((1, 9), (43, 17), (42, 22), (0, 14)), ((2, 25), (41, 9), (43, 13), (4, 30))): b.form(vieleck(*p), h, .8 - (Y % 6) / 8); 
    for x, y in ((4, 12), (39, 18), (6, 26), (39, 12)): b.p(x, y, EIS2)
    return bild(b)
T["fenster"] = fenster()
def tafel():
    b = flaeche(72, 32); b.leg(kasten(3, 7, 69, 27), F("#6d4a3a"), 1); b.leg(kasten(5, 9, 67, 25), F("#16282c"), 0); e = bild(b)
    A = {"N": "101 111 111 101 101", "A": "010 101 111 101 101", "C": "011 100 100 100 011", "H": "101 101 111 101 101", "S": "011 100 010 001 110", "I": "1 1 1 1 1", "T": "111 010 010 010 010", "Z": "111 001 010 100 111", "E": "111 100 110 100 111"}
    x = 9
    for c in "NACHSITZEN":
        dy = zr.choice((0, 0, 1)); [setz(e, x + i, 11 + dy + j, F("#cfd8c8")) for j, z in enumerate(A[c].split()) for i, v in enumerate(z) if v == "1"]; x += len(A[c].split()[0]) + 2
    for g in range(6): [linie(e, 9 + g * 9 + k * 2, 19, 9 + g * 9 + k * 2, 23, F("#8fa39a")) for k in range(3)]; linie(e, 8 + g * 9, 22, 14 + g * 9, 20, F("#8fa39a"))
    linie(e, 50, 9, 58, 16, K); linie(e, 58, 16, 55, 25, K); return e
T["tafel"] = tafel()
def web():
    b = neu(26, 24)
    for a in (0, .4, .8, 1.2, 1.57): linie(b, 0, 0, 24 * math.cos(a), 22 * math.sin(a), F("#c5ccd0", 150))
    for r in (6, 11, 17, 22): 
        for a0, a1 in ((0, .4), (.4, .8), (.8, 1.2), (1.2, 1.57)): linie(b, r * math.cos(a0), r * math.sin(a0) * .95, r * math.cos(a1), r * math.sin(a1) * .95, F("#c5ccd0", 130))
    return b
T["web"] = web()
def lampe():  # Neonröhre hängt schief an Kabeln
    b = flaeche(56, 30); b.linie([(10, 0), (9, 9)], K, 1); b.linie([(44, 0), (40, 6), (45, 12), (43, 18)], K, 1.4); b.form(vieleck((5, 8), (49, 18), (47, 25), (3, 15)), R("#4a5866", "#76899a", "#a9bcc6"), .9 - (Y - X * .22 - 7) / 9); b.leg(vieleck((6, 13), (46, 22), (45.6, 24), (5.6, 15)), GELB, 0); return bild(b)
T["lampe"] = lampe()
def schrank():
    b = flaeche(36, 40); b.form(kasten(3, 6, 32, 38), R("#1b2a3a", "#223a4c", "#2c4e60", "#3a6674"), walze((X - 17) / 14) * .8); b.leg(kasten(5, 9, 16, 36), F("#120f1a"), 1); b.leg(vieleck((16, 9), (22, 12), (22, 38), (16, 36)), F("#3a6674"), 1); b.leg(kasten(24, 9, 24.9, 37), K, 0)
    for y in (12, 14): b.leg(kasten(26, y, 31, y + 1), K, 0)
    for x, y in ((7, 33), (10, 35), (9, 31)): b.leg(kasten(x, y, x + 5, y + 2), F("#a39a84"), 1)
    return bild(b)
T["schrank"] = schrank()
if __name__ == "__main__":
    b = Image.new("RGB", (1500, 900), (120, 110, 100)); x = y = 0; zh = 0
    for n, i in T.items():
        i.save(Z + "v-" + n + ".png"); g = i.resize((i.width * 4, i.height * 4), 0)
        if x + g.width > 1500: x = 0; y += zh + 4; zh = 0
        b.paste(g, (x, y), g); x += g.width + 6; zh = max(zh, g.height)
    b.save(Z + "verfall.png")
