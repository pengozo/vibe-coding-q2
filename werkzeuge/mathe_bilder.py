# Zeichnet die Bilder des Mathe-Finales (#97) und die Türen links, rechts und unten (#100) Pixel für Pixel (nur Pillow).
# Aufruf: python3 werkzeuge/mathe_bilder.py <zielordner> grafik/ki-platzhalter
import math, os, sys
from PIL import Image
ZIEL, KI = sys.argv[1], sys.argv[2]
def f(h): return (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16), 255)
K = f("#241c32"); WEISS = f("#fffbea"); ORANGE = f("#ff8150"); FUSS = f("#27335b"); ROT = f("#aa3444")
def neu(n=32): return Image.new("RGBA", (n, n), (0, 0, 0, 0))
def speichere(b, name):
    p = os.path.join(ZIEL, name + ".png"); os.makedirs(os.path.dirname(p), exist_ok=True); b.save(p)
def koerper(b, maske, stufen):  # stufen: glanz, hell, mittel, dunkel, tief; Licht von oben links
    n = b.width; p = b.load(); m = lambda x, y: (x, y) in maske
    for x, y in maske:
        oben, links = not m(x, y - 1), not m(x - 1, y)
        unten, rechts = not m(x, y + 1), not m(x + 1, y)
        if unten: c = 4
        elif rechts or not m(x, y + 2): c = 3
        elif oben: c = 0 if m(x, y + 3) else 1
        elif links or not m(x, y - 2): c = 1
        else: c = 2
        p[x, y] = stufen[c]
    for x in range(n):
        for y in range(n):
            if not m(x, y) and any(m(x + i, y + j) for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))): p[x, y] = K
def muster(b, x0, y0, zeilen, farben):
    p = b.load()
    for y, z in enumerate(zeilen):
        for x, c in enumerate(z):
            if c in farben: p[x0 + x, y0 + y] = farben[c]
def gesicht(b, y0):  # 14 x 8, mittig: Brauen, Augen, Mund mit Zähnen
    muster(b, 9, y0, ["KK..........KK",
                      "KKKK......KKKK",
                      "KwoKK....KKowK",
                      ".wwoK....Koww.",
                      "..............",
                      "...KKKKKKKK...",
                      "...KwwwwwwK...",
                      "....KrrrrK...."], {"K": K, "w": WEISS, "o": ORANGE, "r": ROT})
def fuesse(b, xs, y):
    p = b.load()
    for x in xs:
        for i in range(5):
            for j in range(2):
                if not (j == 1 and i in (0, 4)): p[x + i, y + j] = K if j == 1 else FUSS

def balken(x0, y0, x1, y1):  # Rechteck mit abgeschnittenen Ecken
    return {(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1) if not (x in (x0, x1) and y in (y0, y1))}
def scheibe(cx, cy, r): return {(x, y) for x in range(32) for y in range(32) if (x - cx) ** 2 + (y - cy) ** 2 <= r * r}

# Helfer „Plus“
b = neu(); fuesse(b, (9, 18), 29)
koerper(b, balken(11, 2, 20, 28) | balken(2, 10, 29, 20), [f("#ceffc0"), f("#88dfae"), f("#41b99a"), f("#208883"), f("#166062")])
gesicht(b, 12); speichere(b, "gegner/plus")
# Helfer „Geteilt“
b = neu()
stufen = [f("#daf1e3"), f("#7fc4ee"), f("#4a90d8"), f("#2f67b0"), f("#245283")]
for m in (scheibe(15.5, 5, 3.9), scheibe(15.5, 26.5, 3.9), balken(1, 11, 30, 20)): koerper(b, m, stufen)
gesicht(b, 12); speichere(b, "gegner/geteilt")

# Leuchtender Kern: Kugel in vier Stufen, acht Strahlen
b = neu(); p = b.load(); c = 15.5
S1, S2, S3, S4, S5 = WEISS, f("#ffeb7b"), f("#ffca43"), f("#ed9630"), f("#a9562b")
for x in range(32):
    for y in range(32):
        d = math.hypot(x - c, y - c); l = math.hypot(x - c + 2.2, y - c + 2.2)
        if d <= 9.6: p[x, y] = S5 if d > 8.6 else S1 if l < 3.6 else S2 if l < 6.4 else S3 if l < 9.4 else S4
def spiegel(x, y, farbe):
    for i, j in ((x, y), (31 - x, y), (x, 31 - y), (31 - x, 31 - y), (y, x), (31 - y, x), (y, 31 - x), (31 - y, 31 - x)): p[i, j] = farbe
for x, y, farbe in ((15, 4, S2), (15, 3, S2), (15, 2, S3), (15, 1, S3), (14, 4, S3), (14, 3, S4), (7, 7, S2), (6, 6, S3), (5, 5, S3), (4, 4, S4), (7, 6, S4), (11, 3, S3), (10, 1, S4)): spiegel(x, y, farbe)
speichere(b, "gegner/leuchtkern")

# Grafikrechner 16 x 16: grünes Gehäuse, dunkler Schirm mit Sinuskurve
b = neu(16)
muster(b, 0, 0, [".KKKKKKKKKKKKKK.",
                 "KhhhhhhhhhhhhhhK",
                 "KhddddddddddddgK",
                 "KhddyyddddddddgK",
                 "KhdyddydddddddgK",
                 "KhyddddydddddygK",
                 "KhddddddydddydgK",
                 "KhdddddddyyyddgK",
                 "KhddddddddddddgK",
                 "KgggggggggggggtK",
                 "KgwwgwwgwwgoogtK",
                 "KgggggggggggggtK",
                 "KgwwgwwgwwgrrgtK",
                 "KgggggggggggggtK",
                 "KttttttttttttttK",
                 ".KKKKKKKKKKKKKK."],
       {"K": K, "h": f("#88dfae"), "g": f("#41b99a"), "t": f("#208883"), "d": f("#184051"), "y": f("#ffeb7b"), "w": WEISS, "o": f("#ffca43"), "r": f("#e64b42")})
speichere(b, "items/grafikrechner")

# Boden: Tafelgrün mit feinem Karo; 0/1 häufig, 2 Kreidefleck, 3 Riss
G, HELL, DUNKEL, FUGE, KREIDE = f("#6f9186"), f("#7a9c91"), f("#66877c"), f("#587a6f"), f("#93b1a6")
def boden():
    b = Image.new("RGBA", (32, 32), G); p = b.load()
    for i in range(32):
        for k in (8, 16, 24): p[k, i] = DUNKEL; p[i, k] = DUNKEL
    for i in range(32): p[0, i] = FUGE; p[i, 0] = FUGE
    for i in range(1, 32): p[1, i] = HELL; p[i, 1] = HELL
    return b
b = boden(); speichere(b, "kacheln/boden-funktionen-0")
b = boden(); p = b.load()
for x, y in ((11, 5), (12, 5), (13, 5), (20, 21), (21, 21), (22, 20), (23, 20), (24, 20)): p[x, y] = HELL
speichere(b, "kacheln/boden-funktionen-1")
b = boden(); p = b.load()
for i in range(6, 27): p[i, 22] = KREIDE
for i in range(6, 27): p[16, i] = KREIDE
for x in range(9, 24): p[x, max(7, 21 - round((x - 16) ** 2 * 0.28))] = f("#b3cfc4")
speichere(b, "kacheln/boden-funktionen-2")
b = boden(); p = b.load()
for x, y in ((11, 5), (12, 6), (12, 7), (13, 8), (13, 9), (14, 10), (14, 11), (15, 12), (16, 12), (17, 13), (17, 14), (18, 15), (19, 15), (20, 16), (21, 17), (21, 18), (22, 18), (13, 13), (12, 13), (11, 14), (10, 14)): p[x, y] = f("#45645b"); p[x, y + 1] = HELL if p[x, y + 1] == G else p[x, y + 1]
speichere(b, "kacheln/boden-funktionen-3")

# Wand: Aufbau wie die anderen Wände, oben Tafelgrün mit durchlaufender Sinuskurve (Periode 32, passt nahtlos), unten Karopaneele
def wand(art):
    b = Image.open(os.path.join(KI, "kacheln/wand-mathe-0.png")).convert("RGBA"); p = b.load()
    oben, unten = [y for y in range(32) if p[3, y] == f("#ffdb97")][0], [y for y in range(32) if p[3, y] == f("#ffdb97")][-1]
    T, TH, TD = f("#2f6b5c"), f("#3c7d6c"), f("#25574b")
    for x in range(32):
        for y in range(32):
            c = p[x, y]
            if oben <= y <= unten: p[x, y] = TH if y == oben else TD if y == unten else T
            elif c == f("#f7c986"): p[x, y] = TH
            elif c == f("#fff0c1"): p[x, y] = f("#f5b879")
            elif c == f("#245283"): p[x, y] = f("#208883")
            elif y > unten and c == f("#81a8c0"): p[x, y] = f("#88dfae")
            elif y > unten and c == f("#5376a3"): p[x, y] = f("#166062")
    mitte = (oben + unten) / 2
    if art != 2:
        for x in range(32): p[x, round(mitte + 3.2 * math.sin(2 * math.pi * x / 32))] = f("#daf1e3") if art == 0 or x % 4 != 3 else f("#88dfae")
    if art == 1:  # kleines Schild f(x)
        muster(b, 8, oben - 1, ["KKKKKKKKKKKKKKKK", "KwwwwwwwwwwwwwwK", "KwwbbwbwwwwwbwwK", "KwwbwwbwbwbwwbwK", "KwbbbwbwwbwwwbwK", "KwwbwwbwbwbwwbwK", "KwwbwwwbwwwwbwwK", "KwwwwwwwwwwwwwwK", "KKKKKKKKKKKKKKKK"],
               {"K": K, "w": WEISS, "b": f("#245283")})
    if art == 2:  # Lampe wie bei den anderen Wänden
        q = Image.open(os.path.join(KI, "kacheln/wand-mathe-2.png")).convert("RGBA").load(); r = Image.open(os.path.join(KI, "kacheln/wand-mathe-0.png")).convert("RGBA").load()
        for x in range(32):
            for y in range(32):
                if q[x, y] != r[x, y]: p[x, y] = q[x, y] if y < 12 else f("#5a9a86")
        for x in list(range(0, 8)) + list(range(24, 32)): p[x, round(mitte + 3.2 * math.sin(2 * math.pi * x / 32))] = f("#daf1e3")
    return b
for k in range(3): speichere(wand(k), f"kacheln/wand-funktionen-{k}")

# Türen links/rechts (32 x 24) und unten (32 x 16), von oben gesehen: dunkler Durchgang, Holzschwelle, Pfeil nach draußen; geschlossen mit Türblatt
GANG, GANG2, GANG3 = f("#382842"), f("#2f2239"), f("#241c32"); H1, H2, H3 = f("#e8a66c"), f("#c2693f"), f("#8f4a30"); PFEIL, GOLD = f("#ffeb7b"), f("#ffca43")
def seite(zu):
    b = Image.new("RGBA", (32, 24), GANG); p = b.load()
    for y in range(24):
        for x in range(32):
            if x < 6: p[x, y] = GANG3
            elif x < 13: p[x, y] = GANG2
            if x in (27, 28, 29, 30): p[x, y] = (H2, H1, H2, K)[x - 27]
            if x == 26: p[x, y] = K
    if zu:
        for y in range(24):
            for x in range(20, 32): p[x, y] = K if x in (20, 31) or y in (0, 23) else H1 if x == 21 else H3 if x >= 29 else H2
        for y in (7, 16):
            for x in range(22, 29): p[x, y] = H3
        for y in range(10, 14): p[27, y] = GOLD; p[28, y] = K
    else:
        for k in range(5):
            for y in range(12 - k - 1, 12 + k + 1): p[10 + k, y] = PFEIL
        for x in range(15, 20):
            for y in range(10, 14): p[x, y] = PFEIL
    return b
def unten(zu):
    b = Image.new("RGBA", (32, 16), GANG); p = b.load()
    for y in range(16):
        for x in range(32):
            if y >= 13: p[x, y] = GANG3
            elif y >= 9: p[x, y] = GANG2
            if y < 4: p[x, y] = (K, H1, H2, K)[y]
    if zu:
        for y in range(0, 11):
            for x in range(32): p[x, y] = K if y in (0, 10) or x in (0, 31) else H1 if y == 1 else H3 if y >= 8 else H2
        for x in (10, 21):
            for y in range(2, 8): p[x, y] = H3
        for x in range(14, 18): p[x, 3] = GOLD; p[x, 4] = K
    else:
        for k in range(5):
            for x in range(16 - k - 1, 16 + k + 1): p[x, 13 - k] = PFEIL
        for y in range(5, 9):
            for x in range(14, 18): p[x, y] = PFEIL
    return b
for zu in (0, 1):
    n = "zu" if zu else "auf"
    speichere(seite(zu), "raum/tuer-seite-" + n); speichere(unten(zu), "raum/tuer-unten-" + n)
