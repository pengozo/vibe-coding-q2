# Bossräume (#111): je Endgegner ein großer Boden (576 x 240 = 18 x 10 Kacheln), Wände und Wanddeko; dazu der Schulhof neben den Räumen (hof.png).
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hilfen import *
from PIL import ImageDraw
random.seed(11)
def H(x, y, n=0): v = (x * 374761393 + y * 668265263 + n * 1274126177) & 0xffffffff; v = ((v ^ (v >> 13)) * 1274126177) & 0xffffffff; return ((v ^ (v >> 16)) & 0xffff) / 65536
def mal(c, f): return tuple(max(0, min(255, round(v * f))) for v in c[:3]) + (255,)
def misch(a, b, t): return tuple(round(a[i] * (1 - t) + b[i] * t) for i in range(3)) + (255,)
def sichern(b, n): p = G + n + ".png"; os.makedirs(os.path.dirname(p), exist_ok=True); b.save(p, optimize=True)
W, HO = 576, 240; MX, MY = W / 2, HO / 2; Q = 4 / 3  # Kacheln sind 32 breit, 24 hoch: Kreise auf dem Boden sind gestaucht
def ring(x, y): return math.hypot(x + .5 - MX, (y + .5 - MY) * Q)

def boden_glocke():  # Aula: Terrazzo im Rautenmuster, Schallwellen aus Messing, Läufer am Rand
    b = neu(W, HO); a, c = F("#c9bfae"), F("#b7aea6"); messing, m2 = F("#c2a07c"), F("#a3866c")
    for y in range(HO):
        for x in range(W):
            u, v = (x + y * Q) / 45.25, (x - y * Q) / 45.25; f = a if (math.floor(u) + math.floor(v)) % 2 == 0 else c
            fu, fv = u % 1, v % 1
            if min(fu, fv) < .032: f = mal(c, .9)
            elif min(fu, fv) < .064: f = mal(f, 1.05)
            if H(x, y) < .012: f = mal(f, .9)
            elif H(x, y, 3) < .01: f = mal(f, 1.07)
            r = ring(x, y)
            for k, (rr, br) in enumerate(((64, 3), (104, 3), (146, 2), (190, 2))):
                if rr <= r < rr + br: f = messing
                elif rr + br <= r < rr + br + 1.4: f = m2
            if r < 58: f = misch(F("#46618c"), F("#3b5279"), 1 if H(x // 2, y // 2, 5) < .12 else 0)
            if 55 <= r < 58: f = messing
            rd = min(x, W - 1 - x, y, HO - 1 - y)
            if 7 <= rd < 17: f = F("#6d8bab") if rd not in (7, 16) else messing
            b.putpixel((x, y), f)
    g = neu(40, 34); d = ImageDraw.Draw(g)  # Glocke in der Mitte
    for y in range(26):
        h = 5 + 11 * (1 - math.cos(min(1, y / 24) * math.pi / 2)) ** .8 if y > 1 else 3
        d.line((20 - h, y + 2, 19 + h, y + 2), fill=messing); d.line((20 - h + 2, y + 2, 20 - h * .3, y + 2), fill=F("#d8bd98")); d.line((19 + h * .45, y + 2, 19 + h, y + 2), fill=m2)
    d.rectangle((2, 27, 37, 29), fill=messing); d.rectangle((2, 29, 37, 29), fill=m2); d.rectangle((17, 30, 22, 32), fill=messing); d.rectangle((18, 0, 21, 2), fill=m2)
    b.alpha_composite(g, (int(MX) - 20, int(MY) - 18)); return b
def boden_ball():  # Tennishalle: blauer Platz, grüner Auslauf, weiße Linien, Netz
    b = neu(W, HO); blau, gruen, weiss = F("#4a7fae"), F("#4c9a84"), F("#dcebf0"); x0, x1, y0, y1 = 62, W - 63, 22, HO - 23; s0, s1 = y0 + 24, y1 - 24; a0, a1 = 172, W - 173
    for y in range(HO):
        for x in range(W):
            drin = x0 <= x <= x1 and y0 <= y <= y1; f = blau if drin else gruen
            n = H(x // 2, y // 2); f = mal(f, 1.05 if n < .08 else .95 if n > .92 else 1)
            if H(x // 24, y // 9, 2) < .16 and H(x // 3, y, 8) < .35: f = mal(f, 1.04)
            linie = drin and (x in (x0, x0 + 1, x1, x1 - 1) or y in (y0, y0 + 1, y1, y1 - 1) or y in (s0, s1) or (s0 <= y <= s1 and x in (a0, a0 + 1, a1, a1 - 1)) or (a0 <= x <= a1 and abs(y - MY) < 1))
            if linie and H(x, y, 4) > .07: f = weiss
            b.putpixel((x, y), f)
    for y in range(14, HO - 14):  # Netz von oben: Schatten und Band
        for x in range(int(MX) - 5, int(MX) + 9):
            k = x - int(MX)
            if 2 <= k: b.putpixel((x, y), mal(b.getpixel((x, y)), .82))
        for k in (-2, -1, 0, 1): b.putpixel((int(MX) + k, y), weiss if k in (-1, 0) else F("#a9c3d2") if (y // 2) % 2 else F("#7f9fb8"))
    for y in (10, HO - 15): d = ImageDraw.Draw(b); d.rectangle((MX - 4, y, MX + 3, y + 5), fill=K); d.rectangle((MX - 3, y + 1, MX + 2, y + 3), fill=STAHL)
    for _ in range(26):  # Ballspuren
        x, y = random.randrange(70, W - 90), random.randrange(26, HO - 26)
        for k in range(random.randrange(4, 11)): setz(b, x + k, y + k // 5, mal(hol(b, x + k, y + k // 5), .86))
    return b
def zahnrad(d, cx, cy, r, zaehne, farbe, innen, dreh=0):
    pts = []
    for k in range(zaehne * 4):
        a = dreh + k * math.pi / (zaehne * 2); rr = r if k % 4 in (0, 1) else r * .84; pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a) / Q))
    d.polygon(pts, fill=farbe); d.ellipse((cx - r * .62, cy - r * .62 / Q, cx + r * .62, cy + r * .62 / Q), fill=innen)
    for k in range(5): a = dreh + k * math.pi * .4; d.line((cx, cy, cx + r * .7 * math.cos(a), cy + r * .7 * math.sin(a) / Q), fill=farbe, width=max(2, int(r * .1)))
    d.ellipse((cx - r * .2, cy - r * .2 / Q, cx + r * .2, cy + r * .2 / Q), fill=farbe)
def boden_uhr():  # Uhrwerk: dunkle Bohlen, darunter Zahnräder, in der Mitte ein riesiges Zifferblatt
    b = neu(W, HO); g1, g2 = F("#6b5563"), F("#5e4a5b")
    for y in range(HO):
        for x in range(W):
            r = y // 12; vs = (r * 37) % 96; f = g1 if H((x + vs) // 96, r, 6) < .5 else g2
            if y % 12 == 0 or (x + vs) % 96 == 0: f = F("#46374a")
            elif y % 12 == 1: f = mal(f, 1.1)
            elif H((x + vs) // 9, y, 7) < .09: f = mal(f, .93)
            b.putpixel((x, y), f)
    d = ImageDraw.Draw(b); loch, rad, rad2 = F("#3b2e42"), F("#8a6a55"), F("#785a50")
    for cx, cy, r, z, w in ((64, 52, 52, 14, .1), (128, 100, 34, 10, .3), (512, 188, 52, 14, .2), (450, 138, 34, 10, .05), (70, 196, 40, 12, .2), (506, 44, 40, 12, .4)):
        d.ellipse((cx - r - 7, cy - (r + 7) / Q, cx + r + 7, cy + (r + 7) / Q), fill=F("#9b7a5a")); d.ellipse((cx - r - 4, cy - (r + 4) / Q, cx + r + 4, cy + (r + 4) / Q), fill=loch)
        zahnrad(d, cx, cy, r, z, rad2 if r < 40 else rad, loch, w)
    R = 146
    for y in range(HO):
        for x in range(W):
            r = ring(x, y)
            if r < R:
                f = F("#7d6a72") if r < R - 34 else F("#8b7678")
                if H(x // 2, y // 2, 9) < .1: f = mal(f, .95)
                if R - 5 <= r: f = F("#b98f5c") if r < R - 2 else F("#46374a")
                elif R - 36 <= r < R - 33: f = F("#a8835a")
                a = (math.degrees(math.atan2((y + .5 - MY) * Q, x + .5 - MX)) + 360) % 6
                if R - 11 <= r < R - 5 and min(a, 6 - a) < .7: f = F("#46374a")
                b.putpixel((x, y), f)
    ziffern = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"]; form = {"I": ["#", "#", "#", "#", "#", "#", "#"], "V": ["#...#", "#...#", "#...#", ".#.#.", ".#.#.", "..#..", "..#.."], "X": ["#...#", ".#.#.", ".#.#.", "..#..", ".#.#.", ".#.#.", "#...#"]}
    for k, z in enumerate(ziffern):
        a = k * math.pi / 6; br = sum(len(form[c][0]) + 1 for c in z) - 1; x = MX + (R - 22) * math.sin(a) - br / 2; y = MY - (R - 22) * math.cos(a) / Q - 3.5
        for c in z: stempel(b, int(round(x)), int(round(y)), form[c], {"#": F("#f0d39a")}); x += len(form[c][0]) + 1
    d = ImageDraw.Draw(b); zahnrad(d, MX, MY, 60, 16, F("#93775f"), F("#6c5866"), .1); d.ellipse((MX - 9, MY - 7, MX + 8, MY + 6), fill=F("#b98f5c")); return b

def wand_grund(oben, flaeche, kante, licht):
    b = lade("kacheln/wand-sport-0"); d = ImageDraw.Draw(b); d.rectangle((0, 8, 31, 31), fill=K); d.rectangle((0, 8, 31, 8), fill=oben); d.rectangle((0, 9, 31, 28), fill=flaeche); d.rectangle((0, 9, 31, 9), fill=licht); d.rectangle((0, 28, 31, 29), fill=kante); return b, d
def wand_glocke(n):
    b, d = wand_grund(F("#7a3f2c"), F("#a8593a"), F("#7a3f2c"), F("#d08850"))
    for x in (0, 16): d.rectangle((x + 1, 11, x + 14, 26), fill=F("#8f4a32")); d.rectangle((x + 2, 12, x + 13, 25), fill=F("#bb6a42")); d.rectangle((x + 2, 12, x + 13, 12), fill=F("#d98a55")); d.rectangle((x + 2, 25, x + 13, 25), fill=F("#8f4a32"))
    d.rectangle((0, 27, 31, 28), fill=GOLD); d.rectangle((0, 28, 31, 28), fill=ORANGE)
    if n == 1: d.rectangle((6, 17, 9, 20), fill=GOLD); setz(b, 6, 17, GELB)
    if n == 2:
        for y in range(13, 24, 3): d.line((4, y, 10, y - 1), fill=F("#a45a38"))
    return b
def wand_ball(n):
    b, d = wand_grund(F("#27335b"), F("#4a78ad"), F("#27335b"), F("#81a8c0"))
    for x in (0, 16): d.rectangle((x, 11, x + 15, 27), fill=BL2); d.rectangle((x + 1, 11, x + 14, 26), fill=F("#4a78ad")); d.rectangle((x + 2, 12, x + 13, 13), fill=F("#6f9cc8")); d.rectangle((x + 1, 25, x + 14, 26), fill=F("#3a5f92"))
    d.rectangle((0, 18, 31, 20), fill=WEISS); d.rectangle((0, 20, 31, 20), fill=EIS2)
    if n == 1: d.rectangle((23, 14, 24, 24), fill=F("#3a5f92"))
    if n == 2: d.ellipse((4, 14, 11, 21), outline=F("#3a5f92"))
    return b
def wand_uhr(n):
    b, d = wand_grund(F("#3a2f44"), F("#574a60"), F("#3a2f44"), F("#7a6c80"))
    for k, y in enumerate(range(10, 28, 5)):
        for x in range(-8 + (k % 2) * 8, 32, 16): d.rectangle((x, y, x + 14, y + 3), fill=F("#665870") if (x + k) % 3 else F("#5e5068")); d.line((x, y, x + 14, y), fill=F("#7d6e86"))
    d.rectangle((0, 23, 31, 26), fill=K); d.rectangle((0, 23, 31, 25), fill=BRAUN); d.rectangle((0, 23, 31, 23), fill=ORANGE)
    if n >= 1: x = 6 if n == 1 else 22; d.rectangle((x, 22, x + 3, 26), fill=GOLD); d.rectangle((x, 26, x + 3, 26), fill=BRAUN)
    return b
def wand_funk(n):
    b, d = wand_grund(F("#184051"), F("#1d4a4c"), NGR, F("#208883"))
    for x in (0, 16): d.rectangle((x + 1, 11, x + 14, 26), fill=F("#163a40")); d.rectangle((x + 1, 11, x + 14, 11), fill=TGR)
    for x in range(32):
        y = 19 - 4 * math.sin(x * math.pi / 8); setz(b, x, y, HGR); setz(b, x, y + 1, DGR)
    for x in range(2, 32, 8): setz(b, x, 28, GOLD if (x // 8 + n) % 2 else CYAN)
    if n == 2: d.rectangle((4, 13, 11, 16), fill=K); d.rectangle((5, 14, 6, 15), fill=ROT); d.rectangle((8, 14, 9, 15), fill=GOLD)
    return b

def tafelchen(b, d, x0, y0, x1, y1, rahmen, innen):
    d.rectangle((x0, y0, x1, y1), fill=K); d.rectangle((x0 + 1, y0 + 1, x1 - 1, y1 - 1), fill=rahmen); d.rectangle((x0 + 2, y0 + 2, x1 - 2, y1 - 2), fill=K); d.rectangle((x0 + 3, y0 + 3, x1 - 3, y1 - 3), fill=innen)
def deko():
    aus = {}
    b = neu(64, 32); d = ImageDraw.Draw(b)  # Glockenreihe an einer Stange
    d.rectangle((3, 9, 60, 12), fill=K); d.rectangle((4, 10, 59, 11), fill=BRAUN); d.line((4, 10, 59, 10), fill=ORANGE)
    for k, x in enumerate((13, 32, 51)):
        h = (0, 2, 0)[k]
        for y in range(13):
            w = 2 + 5 * (y / 12) ** 1.6 + (1 if y > 10 else 0); d.line((x - w - 1, 12 + h + y, x + w + 1, 12 + h + y), fill=K); d.line((x - w, 12 + h + y, x + w, 12 + h + y), fill=GOLD); d.line((x - w + 1, 12 + h + y, x - w * .3, 12 + h + y), fill=GELB); d.line((x + w * .5, 12 + h + y, x + w, 12 + h + y), fill=ORANGE)
        d.rectangle((x - 2, 25 + h, x + 2, 27 + h), fill=K); d.rectangle((x - 1, 25 + h, x + 1, 26 + h), fill=BRAUN)
    aus["boss-glocken"] = b
    b = neu(32, 32); d = ImageDraw.Draw(b); tafelchen(b, d, 4, 8, 27, 27, BRAUN, CREME)  # Stundenplan
    for y in range(12, 24, 3):
        for x in range(8, 24, 4): d.rectangle((x, y, x + 2, y + 1), fill=(ROT, TK, GOLD, GR, LILA2)[(x // 4 + y) % 5])
    aus["boss-stundenplan"] = b
    b = neu(32, 32); d = ImageDraw.Draw(b); d.rectangle((6, 9, 25, 25), fill=K); d.rectangle((7, 10, 24, 24), fill=STAHL); d.rectangle((7, 10, 24, 11), fill=EIS); d.ellipse((9, 11, 22, 24), fill=K); d.ellipse((11, 13, 20, 22), fill=BL3); d.ellipse((14, 16, 17, 19), fill=BL)  # Lautsprecher
    for x in (3, 28): d.line((x, 13, x, 21), fill=GELB)
    aus["boss-lautsprecher"] = b
    b = neu(32, 32); d = ImageDraw.Draw(b)  # gekreuzte Schläger
    for s in (1, -1):
        for k in range(16): setz(b, 16 - s * (k - 7), 28 - k, K); setz(b, 16 - s * (k - 8), 28 - k, BRAUN if k < 7 else EIS); setz(b, 16 - s * (k - 9), 28 - k, K)
        x = 16 - s * 9 - 5; d.ellipse((x, 7, x + 10, 19), fill=K); d.ellipse((x + 1, 8, x + 9, 18), fill=ROT if s > 0 else TK2); d.ellipse((x + 2, 9, x + 8, 17), fill=CREME)
        for q in range(x + 3, x + 9, 2): d.line((q, 10, q, 16), fill=STAHL)
        for q in range(11, 17, 2): d.line((x + 3, q, x + 7, q), fill=STAHL)
    d.ellipse((13, 21, 19, 27), fill=K); d.ellipse((14, 22, 18, 26), fill=F("#d7ec52")); setz(b, 15, 23, WEISS); aus["boss-schlaeger"] = b
    b = neu(64, 32); d = ImageDraw.Draw(b); d.rectangle((3, 26, 60, 29), fill=K); d.rectangle((4, 27, 59, 27), fill=ORANGE); d.rectangle((4, 28, 59, 28), fill=BRAUN)  # Pokale
    for x, c, l, h in ((13, GOLD, GELB, 15), (32, EIS2, WEISS, 17), (51, ORANGE, GOLD, 13)):
        y = 26 - h; d.rectangle((x - 6, y, x + 6, y + 7), fill=K); d.rectangle((x - 5, y + 1, x + 5, y + 5), fill=c); d.rectangle((x - 4, y + 1, x - 3, y + 5), fill=l); d.rectangle((x - 3, y + 6, x + 3, y + 7), fill=c); d.rectangle((x - 2, y + 8, x + 2, 25), fill=K); d.rectangle((x - 1, y + 8, x + 1, 25), fill=c); d.rectangle((x - 5, 23, x + 5, 25), fill=K); d.rectangle((x - 4, 24, x + 4, 25), fill=BRAUN)
        for s in (-1, 1): d.line((x + s * 8, y + 2, x + s * 8, y + 4), fill=c); d.line((x + s * 7, y + 1, x + s * 7, y + 5), fill=K)
    aus["boss-pokale"] = b
    global Q; q, Q = Q, 1; b = neu(64, 32); d = ImageDraw.Draw(b)  # Zahnräder
    for cx, cy, r, z, c, l, w in ((17, 19, 11, 10, GOLD, GELB, 0), (36, 17, 8, 8, ORANGE, GOLD, .3), (52, 19, 10, 9, BRAUN, ORANGE, .15)):
        zahnrad(d, cx, cy, r + 1, z, K, K, w); zahnrad(d, cx, cy, r, z, c, K, w); d.arc((cx - r * .8, cy - r * .8, cx + r * .8, cy + r * .8), 180, 270, fill=l)
    Q = q; aus["boss-zahnraeder"] = b
    b = neu(32, 32); d = ImageDraw.Draw(b); d.rectangle((9, 7, 22, 29), fill=K); d.rectangle((10, 8, 21, 28), fill=BRAUN); d.rectangle((12, 17, 19, 27), fill=K2); d.ellipse((11, 8, 20, 17), fill=K); d.ellipse((12, 9, 19, 16), fill=CREME); d.line((15, 12, 15, 10), fill=K); d.line((15, 12, 17, 13), fill=K); d.line((15, 17, 15, 22), fill=GOLD); d.ellipse((13, 21, 17, 25), fill=GOLD); setz(b, 14, 22, GELB); aus["boss-pendeluhr"] = b
    b = neu(64, 32); d = ImageDraw.Draw(b); tafelchen(b, d, 4, 7, 59, 28, STAHL, F("#10302f"))  # Schirm mit Kurven
    for x in range(7, 57): setz(b, x, 17.5, TGR); setz(b, x, 17.5 - 7 * math.sin((x - 7) / 8), HGR); setz(b, x, 25 - ((x - 31) / 6) ** 2 if 25 - ((x - 31) / 6) ** 2 > 10 else 17, GOLD)
    d.line((31, 10, 31, 25), fill=TGR); aus["boss-kurven"] = b
    b = neu(32, 32); d = ImageDraw.Draw(b); tafelchen(b, d, 5, 8, 26, 28, STAHL, BL3)  # Schaltkasten
    for j in range(3):
        for i in range(4): d.rectangle((9 + i * 4, 12 + j * 5, 10 + i * 4, 14 + j * 5), fill=(GR, GOLD, ROT, CYAN)[(i * 3 + j) % 4])
    aus["boss-schaltkasten"] = b
    return aus

def hof():  # Dinge auf dem dunklen Schulhof: 6 Bilder zu 48 x 32 (Abendlicht, gedämpft)
    b = neu(288, 32); d = ImageDraw.Draw(b); o, g1, g2, g3 = F("#152a35"), F("#1f5452"), F("#2b6a60"), F("#3a806c"); h1, h2, st, st2 = F("#5a4048"), F("#77554f"), F("#56687f"), F("#7288a0")
    def krone(cx, cy, r): d.ellipse((cx - r - 1, cy - r - 1, cx + r + 1, cy + r + 1), fill=o); d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=g1); d.ellipse((cx - r + 1, cy - r + 1, cx + r * .5, cy + r * .5), fill=g2); d.ellipse((cx - r * .6, cy - r * .7, cx - r * .05, cy - r * .1), fill=g3)
    krone(24, 16, 13); [krone(48 + x, y, r) for x, y, r in ((12, 18, 8), (24, 13, 9), (36, 19, 7))]
    d.rectangle((96 + 8, 11, 96 + 39, 20), fill=o); [d.rectangle((96 + 9, y, 96 + 38, y + 1), fill=h2 if y < 15 else h1) for y in (12, 15, 18)]; [d.rectangle((96 + x, 21, 96 + x + 1, 23), fill=o) for x in (11, 35)]
    d.rectangle((144 + 7, 7, 144 + 40, 25), fill=o); d.rectangle((144 + 8, 8, 144 + 39, 24), fill=F("#2c5f7a")); d.rectangle((144 + 8, 8, 144 + 39, 8), fill=st2); d.rectangle((144 + 8, 16, 144 + 39, 16), fill=F("#41789a")); d.rectangle((144 + 23, 6, 144 + 24, 26), fill=st2)
    for k in range(5): x = 192 + 8 + k * 7; d.rectangle((x, 9, x + 4, 23), outline=st); d.line((x, 9, x + 4, 9), fill=st2)
    d.line((192 + 6, 24, 192 + 41, 24), fill=o)
    d.ellipse((240 + 10, 4, 240 + 37, 28), fill=F("#2a4a52")); d.ellipse((240 + 14, 7, 240 + 33, 25), fill=F("#48655c")); d.ellipse((240 + 19, 11, 240 + 28, 21), fill=F("#8a8458")); d.rectangle((240 + 22, 14, 240 + 25, 17), fill=F("#ffe08a"))
    return b
if __name__ == "__main__":
    for n, f in (("schulglocke", boden_glocke), ("ballmaschine", boden_ball), ("turmuhr", boden_uhr)): sichern(f(), "boss/raumboden-" + n)
    for n, f in (("schulglocke", wand_glocke), ("ballmaschine", wand_ball), ("turmuhr", wand_uhr), ("funktionator", wand_funk)):
        for k in range(3): sichern(f(k), "kacheln/wand-boss-" + n + "-" + str(k))
    for n, b in deko().items(): sichern(b, "wanddeko/" + n)
    sichern(hof(), "menue/hof")
