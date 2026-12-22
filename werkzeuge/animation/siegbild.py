# Großes Bild „Schulschluss“ für den Sieg (320 x 144, im Spiel vierfach): Schule im Abendlicht, offene Tür, Schulhof. Links ist Platz für das Zeugnis.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hilfen import *
from PIL import ImageDraw
random.seed(7)
B, H = 320, 144; b = neu(B, H); d = ImageDraw.Draw(b)
def r(x, y, w, h, c): d.rectangle((x, y, x + w - 1, y + h - 1), fill=c)
# Himmel in Stufen, Übergänge gerastert
himmel = ["#4f3064", "#7c4592", "#a9548f", "#d9677a", "#ff8150", "#ffb05a", "#ffd37a"]; hoehe = 14
for y in range(100):
    s = y / hoehe; k = min(len(himmel) - 1, int(s)); t = s - int(s)
    for x in range(B):
        n = min(len(himmel) - 1, k + 1); b.putpixel((x, y), F(himmel[n] if t > .5 and ((x + y) % 2 == 0 if t < .8 else (x + 2 * y) % 4 != 0) else himmel[k]))
def scheibe(cx, cy, rr, c):
    for y in range(int(cy - rr), int(cy + rr) + 1):
        w = math.sqrt(max(0, rr * rr - (y - cy) ** 2)); r(int(cx - w), y, int(2 * w) + 1, 1, c)
scheibe(118, 78, 17, F("#ffe08a")); scheibe(118, 78, 14, GELB); scheibe(118, 78, 10, CREME)
def wolke(x, y, w, hell, dunkel):
    for k in range(w // 7):
        rr = 3 + (k * 5 + x) % 4; scheibe(x + k * 7, y - rr // 2, rr, hell)
    r(x - 3, y, w + 3, 2, dunkel)
wolke(18, 26, 44, F("#d9677a"), F("#a9548f")); wolke(150, 18, 34, F("#d9677a"), F("#a9548f")); wolke(74, 50, 56, F("#ffd37a"), F("#ff8150")); wolke(268, 40, 40, F("#ffb05a"), F("#d9677a"))
# ferne Häuser und Bäume
x = 0
while x < B:
    w, h = random.randint(9, 17), random.randint(6, 18); r(x, 98 - h, w, h, LILA4)
    for yy in range(98 - h + 2, 96, 4):
        for xx in range(x + 2, x + w - 2, 4):
            if random.random() < .4: r(xx, yy, 1, 2, GOLD)
    x += w
for k in range(0, 170, 9): scheibe(k + 3, 98 - k % 4, 6 + k % 3, NGR); scheibe(k + 1, 96 - k % 4, 4, TGR)
# Boden: Wiese, Hof
r(0, 98, B, 46, DGR); r(0, 98, B, 1, HGR); r(0, 99, B, 2, GR)
for _ in range(240):
    x, y = random.randrange(B), random.randrange(102, H); setz(b, x, y, random.choice((GR, TGR, HGR)))
hof, hof2, hof3 = F("#dfae86"), F("#c98f6a"), F("#f1cba0")
for y in range(108, H):
    t = (y - 108) / 36; x0, x1 = int(196 - 100 * t), int(268 + 60 * t); r(x0, y, x1 - x0, 1, hof); r(x0, y, 2, 1, hof2); r(x1 - 2, y, 2, 1, hof2)
    if y in (112, 118, 126, 136): r(x0, y, x1 - x0, 1, hof2)
for y0, y1, n in ((108, 112, 7), (113, 118, 6), (119, 126, 6), (127, 136, 5), (137, 144, 5)):
    for k in range(1, n):
        for y in range(y0, min(H, y1)):
            t = (y - 108) / 36; x0, x1 = 196 - 100 * t, 268 + 60 * t; setz(b, x0 + (x1 - x0) * (k + (.5 if n == 6 else 0)) / n, y, hof2)
for _ in range(60):
    y = random.randrange(110, H); t = (y - 108) / 36; setz(b, random.randrange(int(200 - 100 * t), int(262 + 60 * t)), y, hof3)
# Schulhaus
wand, wand2, wand3, dach, dach2 = F("#e48e4b"), F("#bc6840"), F("#f5b879"), WEIN, DROT
X, Y, W, HH = 172, 52, 136, 56
r(X - 1, Y - 1, W + 2, HH + 2, K); r(X, Y, W, HH, wand); r(X, Y, 3, HH, wand3); r(X + W - 5, Y, 5, HH, wand2); r(X, Y + HH - 5, W, 5, BL2); r(X, Y + HH - 5, W, 1, BL)
for y in range(Y + 3, Y + HH - 6, 4):
    for x in range(X + 4 + (y // 4 % 2) * 4, X + W - 6, 9): r(x, y, 4, 1, wand2 if (x * y) % 3 else wand3)
r(X - 5, Y - 9, W + 10, 10, K); r(X - 4, Y - 8, W + 8, 7, dach2); r(X - 4, Y - 8, W + 8, 2, ROT); r(X - 4, Y - 2, W + 8, 1, dach)
for x in range(X - 1, X + W, 6): r(x, Y - 6, 1, 4, dach)
# Uhrturm
TX = 224; r(TX - 1, 18, 34, 36, K); r(TX, 19, 32, 34, wand); r(TX, 19, 3, 34, wand3); r(TX + 28, 19, 4, 34, wand2)
for k in range(13): r(TX - 4 + k, 18 - k, 40 - 2 * k, 1, dach2 if k % 3 else ROT)
for k in range(14): setz(b, TX - 5 + k, 18 - k, K); setz(b, TX + 36 - k, 18 - k, K)
r(TX + 15, 1, 1, 5, K); r(TX + 16, 1, 6, 3, GOLD); r(TX - 4, 18, 40, 1, dach)
scheibe(TX + 15.5, 34, 10, K); scheibe(TX + 15.5, 34, 8.6, GOLD); scheibe(TX + 15.5, 34, 7, WEISS)
for a in range(12): setz(b, TX + 15.5 + 5.6 * math.sin(a * math.pi / 6), 34 - 5.6 * math.cos(a * math.pi / 6), BL2)
r(TX + 15, 29, 1, 6, K); r(TX + 15, 34, 4, 1, K)
def fenster(x, y, an=True):
    r(x - 1, y - 1, 13, 15, K); r(x, y, 11, 13, GOLD if an else BL2); r(x, y, 11, 4, GELB if an else BL); r(x + 5, y, 1, 13, K); r(x, y + 6, 11, 1, K); r(x - 2, y + 14, 15, 2, wand3)
for k, x in enumerate((177, 192, 207, 262, 277, 292)): fenster(x, 60, k in (0, 2, 3, 5)); fenster(x, 82, k in (1, 3, 4))
# Eingang: Treppe, offene Tür mit Licht, Schild
r(228, 72, 25, 37, K); r(229, 73, 23, 36, GELB); r(232, 76, 17, 33, CREME); r(229, 73, 4, 36, BRAUN); r(248, 73, 4, 36, BRAUN); r(231, 90, 1, 3, GOLD); r(249, 90, 1, 3, GOLD)
r(222, 64, 37, 7, K); r(223, 65, 35, 5, DGR); 
for k, c in enumerate("##.#.##.#.#.#.##.#.##"): r(230 + k, 67, 1, 1, CREME) if c == "#" else None
for k in range(3): r(224 - 3 * k, 107 + 2 * k, 33 + 6 * k, 1, EIS); r(224 - 3 * k, 108 + 2 * k, 33 + 6 * k, 1, STAHL)
for y in range(113, 132):  # Lichtkegel aus der Tür
    t = y - 113
    for x in range(int(228 - t * .9), int(253 + t * .9)):
        if (x + y) % 2 == 0: c = hol(b, x, y); setz(b, x, y, tuple(round(c[i] * .6 + CREME[i] * .4) for i in range(3)) + (255,))
# Bäume, Zaun, Fahrradständer
def baum(x, y, g):
    r(x - 2, y - 12, 5, 13, K); r(x - 1, y - 12, 3, 12, BRAUN); r(x + 1, y - 12, 1, 12, F("#784024"))
    for dx, dy, rr in ((-6, -16, 7), (6, -16, 7), (0, -23, 9), (0, -15, 8)): scheibe(x + dx * g, y + dy * g, rr * g + 1, K)
    for dx, dy, rr in ((-6, -16, 7), (6, -16, 7), (0, -15, 8), (0, -23, 9)): scheibe(x + dx * g, y + dy * g, rr * g, DGR)
    for dx, dy, rr in ((-7, -18, 4), (4, -18, 4), (-1, -26, 6)): scheibe(x + dx * g, y + dy * g, rr * g, GR); scheibe(x + dx * g - 1, y + dy * g - 1, rr * g * .5, HGR)
baum(160, 112, 1.1); baum(314, 118, 1.2); baum(20, 116, 1.25); baum(66, 108, .9)
for x in range(0, 156, 8): r(x, 102, 2, 9, K); r(x, 102, 1, 8, EIS2)
r(0, 104, 154, 1, EIS2); r(0, 105, 154, 1, K); r(0, 108, 154, 1, STAHL)
b.save(G + "menue/sieg.png", optimize=True)
