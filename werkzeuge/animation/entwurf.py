# Die Entwürfe: jede Funktion zeichnet eine Bildfolge aus einem vorhandenen Bild. filme.py macht daraus die Bildstreifen fürs Spiel.
import json, math, os, random, sys
from hilfen import *
import modelle as M
LISTE = {}  # Name -> dict(bilder, ms)
def raus(kat, name, titel, was, bilder, ms=90, vorher=None, vms=120, bewegung="", licht=None, vbew=""):
    LISTE[name] = dict(bilder=bilder, ms=ms if isinstance(ms, list) else [ms] * len(bilder))
def film(n, f): return [f(t) for t in range(n)]

# ---------- Endgegner ----------
def glocke():
    o = lade("boss/schulglocke"); n = 32
    raus("Endgegner", "boss/schulglocke", "Schulglocke", "Neu gebaut: schwingt um ihre Aufhängung, der Klöppel schlägt links und rechts an, bei jedem Schlag schreit sie und der Klang läuft hinaus", film(n, lambda t: M.glocke(o, t, n)), 42)
glocke()

def kanone(name, titel, was, blitz):
    o = lade(name); b = politur(o); n = 32; OY = 10; S = 22; cx, cy = 32, 46.5
    for x in range(64):
        for y in range(64):
            if (x - 32) ** 2 + (y - 46) ** 2 <= 52: b.putpixel((x, y), K)
    if blitz: b, _ = teil(b, lambda x, y, c: (x < 14 or x > 51) and y < 31 and (x < 12 or x > 53 or y < 16) and not (10 <= x <= 54 and 9 <= y <= 16 and c == K))
    b, _ = teil(b, lambda x, y, c: y < 14 and 12 < x < 51 or y < 9)
    zf = random.Random(4)
    def bild(t):
        k = (t - S) % n; tief = {0: 2, 1: 3, 2: 2, 3: 1}.get(k, 0)              # Rückstoß: der Kasten geht in die Knie
        e = neu(64, 64 + OY)
        for x in range(14, 51):                                             # Korb von innen
            for y in range(9, 15): setz(e, x, y + OY + tief, K if y > 10 or 16 < x < 48 else (0, 0, 0, 0))
        M.korb(e, t, n, S, OY + tief)
        unten = atmen(b, 36, tief) if tief else b; e = leg(e, unten, 0, OY)
        for w in range(0, 80, 5):                                           # Licht läuft um das Rohr, immer schneller bis zum Schuss
            a = math.radians(360 * 2 * ((t - S) % n / n) ** 1.6 + w)
            for r in (12, 11):
                x, y = round(32 + r * math.cos(a)), round(46 + OY + r * math.sin(a)); c = hol(e, x, y)
                if c[3] and c != K: setz(e, x, y, heller(c, 2))
        lad = max(0, (k - 8) / (n - 8))                                     # der nächste Ball rollt von hinten nach vorn
        if k >= 8: M.ball(e, cx, cy + OY, 1.5 + 5.2 * weich(min(1, lad * 1.25)), lad * 6, K)
        if k < 3:                                                           # Mündungsblitz
            r = (8, 6, 3)[k]
            for x in range(20, 45):
                for y in range(34, 60):
                    d = math.hypot(x - cx, y - cy)
                    if d < r: setz(e, x, y + OY, WEISS if d < r - 2.5 else GELB if d < r - 1 else GOLD)
        if k < 6:                                                           # zwei Rauchringe
            r = 9 + k * 2.2
            for w in range(0, 360, 4):
                if (w // 20 + k) % 6 < 6 - k: setz(e, cx + r * math.cos(math.radians(w)), cy + OY + r * math.sin(math.radians(w)), (WEISS, WEISS, EIS, EIS2, STAHL, BL)[k])
        if k in (n - 1, n - 2, n - 3, 0): e = tausch(e, {GLUT: GELB, GELB: WEISS}, lambda x, y, c: 28 + OY < y < 37 + OY and (16 < x < 30 or 35 < x < 49))
        if k < 14: rauch(e, 6, 31 + OY, k, 14, EIS2, 3, 11); rauch(e, 57, 31 + OY, k, 14, EIS2, 3, 11)
        if blitz and t % 8 < 5:
            zf.seed(t // 2)
            for seite in (-1, 1):
                x, y = 32 + seite * 24, 31 + OY
                while y > 6:
                    x2 = max(2, min(61, x + zf.choice((-3, -2, 2, 3)) + seite * .4)); y2 = y - zf.randint(3, 5)
                    linie(e, x, y, x2, y2, F("#ff5a9d"), 2); linie(e, x, y, x2, y2, WEISS); x, y = x2, y2
        return e
    raus("Endgegner", name, titel, was, film(n, bild), 45)
kanone("boss/ballmaschine", "Ballmaschine", "Jeder Ball ist jetzt eine eigene Kugel mit Naht: Beim Schuss hüpft der ganze Korb, der nächste Ball rollt im Rohr nach vorn", False)
kanone("boss/ballmaschine-matchball", "Ballmaschine im Matchball", "Dieselben echten Bälle, dazu wenige klare Blitze statt Flimmern", True)

def turmuhr(name="boss/turmuhr-mittag-0"):
    o = lade(name); b = politur(o); n = 24
    b, _ = teil(b, lambda x, y, c: 56 <= y <= 82 and (x < 28 or x > 67) and (x - 47.5) ** 2 + (y - 46.5) ** 2 > 33.5 ** 2)
    pf, pf2 = F("#95503d"), F("#683d3e"); unter = neu(96, 96)
    for y in range(54, 84):
        for x in list(range(7, 24)) + list(range(72, 89)): setz(unter, x, y, K if x in (7, 88) else pf if x not in (22, 23, 86, 87) else pf2)
    for x, y, c in pix(o):
        if 70 <= y <= 83 and (22 <= x <= 32 or 63 <= x <= 73) and not hol(unter, x, y)[3]: setz(unter, x, y, K)
    pend = lambda x, y, c: 40 <= x <= 54 and y >= 82
    b, p2 = teil(b, pend)
    for x in range(40, 55):
        for y in range(82, 90): setz(b, x, y, hol(o, 36, y) if hol(o, 36, y)[3] else (0, 0, 0, 0))
    uhr = lambda x, y: (x - 47.5) ** 2 + (y - 46.5) ** 2 <= 33.5 ** 2
    def rad(cx, cy, w):
        z = neu(96, 96)
        for y in range(int(cy) - 15, int(cy) + 16):
            for x in range(int(cx) - 15, int(cx) + 16):
                d = math.hypot(x - cx, y - cy); a = math.degrees(math.atan2(y - cy, x - cx)); zahn = ((a - w) % 36) < 19
                hell = -(x - cx) - (y - cy)
                if d < 4.2: c = None
                elif d < 6: c = GELB if hell > 0 else GOLD
                elif d < 8.6: c = BRAUN if hell > -4 else F("#784024")
                elif d < 10.6: c = ORANGE if hell > -3 else BRAUN
                elif d < 14.2 and zahn: c = GELB if hell > 7 else GOLD if hell > -6 else ORANGE
                else: c = None
                if d >= 4.2 and d < 14.2 and c is None: continue
                if c: setz(z, x, y, c)
        return kontur(z)
    def bild(t):
        w = t * 36 / n
        e = leg(unter, rad(16.5, 69, w)); e = leg(e, rad(78.5, 69, -w)); e = leg(e, b)
        a = kreis(t, n); q = neu(96, 96); q.paste(p2, (round(7 * a), -round(1.6 * a * a))); linie(e, 47, 79, 47 + 7 * a, 84, GOLD); e = leg(e, q)
        for x, y, c in pix(e):                                             # Licht läuft einmal um den Goldring
            d = math.hypot(x - 47.5, y - 46.5)
            if 27.5 < d < 34.5 and c != K:
                u = (math.degrees(math.atan2(y - 46.5, x - 47.5)) - t * 360 / n) % 360
                if u < 26: setz(e, x, y, heller(c, 2 if 6 < u < 20 else 1))
        auge = lambda x, y, c: 40 <= y <= 47 and (33 <= x <= 43 or 51 <= x <= 61)
        if t in (17, 19): e = tausch(e, {GOLD: ORANGE, WEISS: GOLD}, auge)
        if t == 18: e = tausch(e, {GOLD: K, WEISS: K}, auge)
        if 4 <= t < 10: e = tausch(e, {GOLD: GELB}, auge)
        return e
    raus("Endgegner", name, "Turmuhr", "Zahnräder greifen und drehen, das Pendel schwingt, Licht läuft um den Goldring, die Augen blinzeln", film(n, bild), 70)
turmuhr()

def versetzt(b, dx): e = neu(*b.size); e.paste(b, (dx, 0)); return e
def funktionator(name="boss/funktionator", dx=0):
    o = lade(name); o = versetzt(o, -dx); b = politur(o); n = 24
    mund = {CYAN, DGR}
    schirm = lambda x, y: 27 <= x <= 67 and 23 <= y <= 47
    for x, y, c in pix(b):
        if schirm(x, y) and y >= 38 and c in (CYAN, DGR, HGR, WEISS): setz(b, x, y, TGR if (y in (40, 45)) else NGR)
    tasten = [(27 + 9 * i, 54 + 9 * j) for j in range(2) for i in range(5)]
    def bild(t):
        e = b.copy()
        for x in range(33, 63):                                            # Mund ist jetzt eine laufende Sinuskurve
            u = (x - 33) / 29; y = 41.5 + 3.2 * math.sin(math.pi * u) + 1.7 * math.sin(2 * math.pi * (u * 1.5 - t / n * 2)) * math.sin(math.pi * u)
            setz(e, x, y + 1, DGR); setz(e, x, y, CYAN if 3 < x - 33 < 27 else HGR)
        zeile = 23 + (t * 25 // n)
        for x in range(27, 68):
            for dz in (0, 1):
                c = hol(e, x, zeile - dz)
                if c in (NGR, TGR): setz(e, x, zeile - dz, TGR if c == NGR else DGR)
        auge = lambda x, y, c: 28 <= y <= 37 and 31 <= x <= 63
        if t in (13, 15): e = tausch(e, {HGR: GR, F("#e6ff41"): GR}, auge)
        if t == 14: e = tausch(e, {HGR: K, F("#e6ff41"): K, WEISS: GR}, auge)
        for i, (x, y) in enumerate(tasten):
            if (t // 2 - (i * 7) % 12) % 12 in (0, 1):
                for xx in range(x - 1, x + 6):
                    for yy in range(y - 1, y + 6):
                        c = hol(e, xx, yy)
                        if c != K: setz(e, xx, yy, heller(c, 2))
        rest, li = teil(e, lambda x, y, c: not dx and x <= 22 and 38 <= y <= 83); rest, re = teil(rest, lambda x, y, c: not dx and x >= 74 and 26 <= y <= 80)
        s = kreis(t, n); q = neu(96, 96); q.paste(li, (0, round(1.4 * kreis(t, n, .2)))); q.paste(re, (0, round(-2 * s)), re)
        e = leg(rest, q); e = atmen(e, 19, -1 if s > .2 else 0)
        if 2 <= t < 12: e = glanz(e, 40 + (t - 2) * 7, 5, lambda x, y, c: y < 19)
        return versetzt(e, dx)
    raus("Endgegner", name, "Funktionator", "Sein Mund ist eine laufende Sinuskurve, eine Abtastzeile wandert über den Schirm, Tasten leuchten, Arme bewegen sich", film(n, bild), 70, licht=[dict(x=48, y=36, r=30, f="80,240,190", p=.25)])
funktionator()

# ---------- Gegner ----------
def heft():
    b = politur(lade("gegner/vokabelheft")); n = 12
    b, fuss = teil(b, lambda x, y, c: y >= 28)
    maul = [0, 0, -1, -2, -3, -3, -2, 0, 1, 0, 0, 0]
    def bild(t):
        e = neu(32, 32)
        for k, x0 in enumerate((8, 18)):
            hoch = 1 if (t // 3 + k * 2) % 4 < 2 else 0
            stempel(e, x0, 27 - hoch, ["bbbbb", ".kkk."] if True else [], {"b": BL3, "k": K}); setz(e, x0 - 1, 27 - hoch, K); setz(e, x0 + 5, 27 - hoch, K)
        m = maul[t]; oben, unten = teil(b, lambda x, y, c: y >= 23)
        if m < 0:                                                           # Maul auf: der Deckel klappt hoch, innen dunkel mit Zunge
            for y in range(23 + m, 23):
                for x in range(6, 27): setz(e, x, y, K if x in (6, 26) else WEIN if 11 < x < 22 else K)
            if m <= -2:
                for x in range(14, 20): setz(e, x, 22, ROT)
                for x in range(13, 22, 2): setz(e, x, 23 + m, WEISS)
        e = leg(e, unten); q = neu(32, 32); q.paste(oben, (0, m)); e = leg(e, q)
        if t in (9, 10): e = tausch(e, {GELB: K, WEISS: K, GLUT: DROT}, lambda x, y, c: 17 + m <= y <= 20 and (12 <= x <= 14 or 21 <= x <= 23))
        return e
    raus("Gegner", "gegner/vokabelheft", "Vokabelheft", "Schnappt mit dem Buchdeckel zu, tapst mit zwei Füßen, blinzelt", film(n, bild), 80, [lade("gegner/vokabelheft"), lade("gegner/vokabelheft-schritt")], 260, "huepf-klein")
heft()
def kolben():
    o = lade("gegner/kolben"); b = politur(o); n = 16
    b, _ = teil(b, lambda x, y, c: y < 8 and (x < 10 or x > 21))
    blasen = [(13, 0, 1), (18, 5, 1), (15, 9, 2), (8, 3, 1), (23, 11, 1), (16, 13, 1)]
    def bild(t):
        e = b.copy()
        for x in range(9, 24):                                             # Oberfläche schwappt
            y = 17 + round(1.2 * kreis(t, n, x * .08))
            for yy in range(15, 20):
                if hol(o, x, yy) not in (K, WEISS, (0, 0, 0, 0)) and hol(o, x, yy)[3] and hol(o, x, yy) != STAHL: setz(e, x, yy, MINT if yy == y else EIS2 if yy < y else HGR if yy == y + 1 else GR)
        for x, s, r in blasen:
            l = ((t - s) % n) / n; y = 27 - l * 20
            if x in (13, 18, 15, 16) or y > 21:
                c = hol(o, int(x), int(y))
                if c != K:
                    setz(e, x, y, MINT)
                    if r > 1: setz(e, x + 1, y, MINT); setz(e, x, y - 1, WEISS)
        for x, s in ((9, 2), (6, 7), (23, 0), (21, 10)):                   # Blasen steigen aus und platzen
            k = (t - s) % n
            if k < 7:
                y = 6 - k * .8 + (x % 3);
                if k < 5: stern(e, x, y, 1, MINT, DGR)
                else:
                    for i, j in ((-2, 0), (2, 0), (0, -2)): setz(e, x + i, y + j, HGR)
        if t in (11, 12): e = tausch(e, {GELB: K, GLUT: K, MINT: K}, lambda x, y, c: 20 <= y <= 22 and (9 <= x <= 13 or 19 <= x <= 23))
        return e
    raus("Gegner", "gegner/kolben", "Kolben", "Die Säure schwappt, Blasen steigen auf und platzen oben", film(n, bild), 80, [o, lade("gegner/kolben-blase")], 260, "wabbel")
kolben()
def spitzer():
    b = politur(lade("gegner/spitzer")); n = 12; zf = random.Random(3)
    deck = [0, -1, -3, -4, -4, -2, 0, 1, 0, 0, 0, 0]
    spaene = [(zf.uniform(-1.3, 1.3), zf.uniform(1.4, 2.6), zf.choice((GOLD, F("#e6ab72"), ROT)), i) for i in range(7)]
    def bild(t):
        e = neu(32, 32); d = deck[t]; oben, unten = teil(b, lambda x, y, c: y >= 15)
        if d < 0:
            for y in range(15 + d, 15):
                for x in range(5, 26): setz(e, x, y, K if x in (5, 25) or y > 13 else WEIN)
            for x in range(7, 25, 3): setz(e, x, 14, EIS); setz(e, x + 1, 15 + d, EIS)
        e = leg(e, unten); q = neu(32, 32); q.paste(oben, (0, d)); e = leg(e, q)
        for vx, vy, c, i in spaene:
            k = (t - 6) % n
            if k < 8:
                x, y = 16 + vx * k * 1.5 + (i - 3) * .6, 10 - vy * k + .32 * k * k
                setz(e, x, y, c); setz(e, x + (1 if (k + i) % 2 else 0), y + (0 if (k + i) % 2 else 1), heller(c))
        w = t * 60;
        for k in range(3):
            a = math.radians(w + k * 120); setz(e, 16 + 1.6 * math.cos(a), 20 + 1.6 * math.sin(a), F("#d99569"))
        if t in (9, 10): e = tausch(e, {GELB: K, GLUT: K, WEISS: K}, lambda x, y, c: 18 <= y <= 20 and (8 <= x <= 12 or 20 <= x <= 23))
        return e
    raus("Gegner", "gegner/spitzer", "Spitzer", "Klappt den Deckel auf und zu, Späne fliegen, das Bohrloch dreht sich", film(n, bild), 80, bewegung="huepf-klein")
spitzer()
def basketball():
    o = lade("gegner/basketball"); b = politur(o); s = b.crop((2, 5, 29, 30))
    formen = [(1, 1)] * 3 + [(.96, 1.05)] * 2 + [(1.12, .84), (1.16, .78), (1.08, .9)] + [(.92, 1.1), (.95, 1.06)] + [(1, 1)] * 2
    def bild(t):
        e = neu(34, 34); sx, sy = formen[t]; w, h = round(27 * sx), round(25 * sy)
        e.paste(s.resize((w, h), 0), ((34 - w) // 2, 32 - h))
        if t in (6, 7):
            for i in (-1, 1):
                for k in range(3): setz(e, 17 + i * (15 + (t - 6) * 1 - k), 31 - k * (t - 5), EIS2)
        if t < 4: e = glanz(e, 14 + t * 9, 4)
        return e
    raus("Gegner", "gegner/basketball", "Basketball", "Prellt mit echtem Gewicht: streckt sich im Flug, staucht sich beim Aufprall, Staub am Boden", film(12, bild), 60, [o, lade("gegner/basketball-schritt")], 260, "prellen")
basketball()
def beamer():
    b = politur(lade("gegner/beamer")); n = 16
    def bild(t):
        e = b.copy()
        for x, y, c in pix(b):
            d = math.hypot(x - 19, y - 19)
            if 2.6 < d < 7.6 and c != K:
                u = (math.degrees(math.atan2(y - 19, x - 19)) - t * 360 / n) % 180
                if u < 40: setz(e, x, y, heller(c, 2 if 10 < u < 30 else 1))
        g = .5 + .5 * kreis(t, n);
        for i in range(-2, 3):
            for j in range(-2, 3):
                if i * i + j * j <= 1 + 3 * g: setz(e, 18.5 + i, 19 + j, WEISS if i * i + j * j <= 2 * g else GELB if g > .4 else ROT)
        for x in (21, 22, 23): setz(e, x, 10, ROT if t % 8 < 5 else DROT)
        setz(e, 24, 10, MINT if t % 4 < 2 else GR)
        for x in range(4, 12, 2):
            k = (t + x) % 8
            if k < 3: setz(e, x, 21 - k, GLUT)
        rest, bein = teil(e, lambda x, y, c: y >= 26); q = neu(32, 32)
        for seite in (0, 1):
            _, bb = teil(bein, lambda x, y, c: (x < 14) == (seite == 0)); q = leg(q, bb, 0, -1 if (t // 4 + seite) % 2 else 0)
        return leg(q, rest)
    raus("Gegner", "gegner/beamer", "Beamer", "Die Linse dreht und pulsiert, Lampen blinken, er watschelt, dazu echtes Licht", film(n, bild), 80, [lade("gegner/beamer"), lade("gegner/beamer-schritt")], 260, "watschel", licht=[dict(x=19, y=19, r=16, f="255,235,140", p=.6)])
beamer()

# ---------- Figuren ----------
HAUT = F("#ffd69b"); HAUT2 = F("#dd8870")
def stehen(nr, titel, augen, haarzeile, was):
    o = lade(f"figuren/spieler-{nr}"); b = politur(o); n = 20
    def bild(t):
        e = b.copy()
        if t in (13, 14, 15):
            for x0, x1, y0, y1 in augen:
                for x in range(x0, x1 + 1):
                    for y in range(y0, y1 + 1): setz(e, x, y, HAUT if t == 14 and y < y1 or (t != 14 and y < y0 + 2) else K)
        s = kreis(t, n); e = atmen(e, 18, 1) if s < -.25 else e
        rest, haar = teil(e, lambda x, y, c: y < haarzeile); q = neu(32, 32); q.paste(haar, (1 if .55 < kreis(t, n, -.12) else 0, 0)); e = leg(rest, q) if haarzeile else e
        return e
    raus("Figuren", f"figuren/spieler-{nr}", titel, was, film(n, bild), 90)
stehen(1, "Allrounder, wartet", [(10, 11, 11, 14), (19, 19, 11, 14)], 5, "Atmet, blinzelt, die Haare wippen nach, statt stocksteif zu stehen")
stehen(2, "Flink, wartet", [(12, 13, 12, 14), (20, 20, 12, 14)], 5, "Atmet und blinzelt, die Haare schwingen mit")
def gehen(nr, richtung, titel, was):
    alt = [lade(f"figuren/spieler-{nr}-{richtung}-{k}") for k in range(4)]; bb = [politur(a) for a in alt]
    def bild(t):
        e = bb[t // 3]; k = t % 3
        kopf = (0, 1, 0)[k] if t // 3 % 2 == 0 else (0, 0, 1)[k]
        e = atmen(e, 17, kopf)
        lage = kreis(t, 6, .1); rest, haar = teil(e, lambda x, y, c: y < 6)
        e = leg(rest, haar, 0, 0) if abs(lage) < .6 else leg(rest, haar, (-1 if richtung == "rechts" else (1 if t < 6 else -1)) if lage > 0 else 0, 0)
        if t in (3, 4, 5, 9, 10, 11):
            k2 = t % 3; x0 = 9 if richtung == "rechts" else (12 if t < 6 else 20)
            for i in range(3): setz(e, x0 - (k2 + i if richtung == "rechts" else (i - 1) * (k2 + 1)), 29 - k2 * (i % 2), EIS2[:3] + (210 - k2 * 70,))
        return e
    raus("Figuren", f"figuren/spieler-{nr}-{richtung}-0", titel, was, film(12, bild), 55, alt, 165)
gehen(1, "unten", "Allrounder, läuft", "12 statt 4 Bilder: der Kopf federt, die Haare ziehen nach, kleine Staubwolken")
gehen(3, "rechts", "Werfer, läuft", "12 statt 4 Bilder: Mütze und Kopf federn mit, Staub an den Fersen")
def geist():
    o = lade("figuren/geist"); b = politur(o); n = 20
    def bild(t):
        e = neu(32, 32)
        for x, y, c in pix(b):
            f = max(0, (y - 15) / 11); a = 255 if y < 19 else int(255 - (y - 18) * 20)
            nx = x + 1.6 * f * kreis(t, n, y * .05); ny = y + (f > .7) * round(.8 * kreis(t, n, x * .09)); setz(e, nx, ny, c[:3] + (max(70, a),))
        e = fuell(e)
        if t in (12, 13):
            for x in (12, 13, 18, 19):
                for y in (13, 14, 15): setz(e, x, y, EIS if y < 15 else K)
        for x, s in ((9, 0), (22, 7), (15, 13)):
            k = (t - s) % n
            if k < 8: setz(e, x + kreis(k, 8), 28 - k * .3 - 0, CYAN[:3] + (200 - k * 24,));
        return e
    raus("Figuren", "figuren/geist", "Geist (Koop, am Boden)", "Schwebt, der Saum weht und wird durchsichtig, er blinzelt", film(n, bild), 80, bewegung="schweben", licht=[dict(x=16, y=16, r=15, f="150,240,235", p=.4)])
geist()

# ---------- Gegenstände ----------
def ding(kat, name, titel, was, f, n, ms=80, bew="schweben", licht=None, p=1, vorher=None, vms=120, pol=True):
    b = lade(name); b = politur(b) if pol else b; b = rand(b, p, p, p, p) if p else b
    raus(kat, name, titel, was, film(n, lambda t: f(b.copy(), t, n)), ms, vorher, vms, bew, licht)
def herz(b, t, n):
    if t < 6: b = glanz(b, 5 + t * 4, 4)
    funkeln(b, [(13, 4, 9)], t, n); return b
ding("Gegenstände", "items/herz", "Herz", "Schlägt wie ein echtes Herz: bumm-bumm, Pause. Dazu ein Glanzstreifen", herz, 16, 75, "herzschlag", [dict(x=9, y=9, r=11, f="255,90,80", p=.5)])
def muenze():
    b = politur(lade("items/muenze-0")); n = 16; br = [16, 15, 13, 10, 6, 3, 6, 10, 13, 15, 16, 15, 13, 10, 6, 3]
    def bild(t):
        e = neu(20, 20); u = t / n * 2 * math.pi; c = abs(math.cos(u)); w = max(3, round(16 * c)); m = b.resize((w, 16), 0) if w > 3 else None
        if not m:
            m = neu(5, 16)
            for y in range(1, 15): setz(m, 1, y, GELB); setz(m, 2, y, GOLD if y < 8 else ORANGE); setz(m, 3, y, BRAUN)
            m = kontur(m)
        else:
            if w < 15:                                                     # sichtbare Kante hinter der Vorderseite
                rechts = math.sin(2 * u) > 0; k = neu(w + 2, 16); hinten = tausch(m, {c: K if c == K else BRAUN for _, _, c in pix(m)})
                k = leg(k, hinten, 2 if rechts else 0); k = leg(k, tausch(hinten, {K: (0, 0, 0, 0)}), 1)
                m = leg(k, m, 0 if rechts else 2)
        e.paste(m, ((20 - m.width) // 2, 2));
        if t in (14, 15, 0, 1, 2): e = glanz(e, 6 + ((t + 2) % n) * 6, 4)
        funkeln(e, [(15, 4, 0)], t, n); return e
    raus("Gegenstände", "items/muenze-0", "Münze", "16 statt 4 Bilder: runde Drehung mit sichtbarer Kante und Aufblitzen", film(n, bild), 60, [lade(f"items/muenze-{k}") for k in range(4)], 130, "schweben", [dict(x=10, y=10, r=11, f="255,210,80", p=.3)])
muenze()
def kristall(b, t, n):
    farben = [EIS, CYAN, TK, TK2, TK3, TK2, TK, CYAN]; e = b.copy()
    for x, y, c in pix(b):
        if c in (K, K2) or not (3 < x < 14): continue
        links = x - 1; f = (links + t * 8 / n + (y > 8) * 2.5) % 8; e.putpixel((x, y), farben[int(f)] if c[3] == 255 and hol(b, x, y) != K else c)
    e = kontur(tausch(e, {}), K); funkeln(e, [(5, 4, 2), (12, 11, 9)], t, n); return e
ding("Gegenstände", "items/xp", "Erfahrungskristall", "Dreht sich wirklich: das Licht wandert über die Flächen, kleine Funken", kristall, 16, 70, "schweben", [dict(x=9, y=9, r=10, f="90,220,240", p=.5)], pol=False)
def stoppuhr(b, t, n):
    for y in range(6, 14):
        for x in range(5, 14):
            if hol(b, x, y) in (BL, ROT, STAHL, WEISS, BL2) and (x - 9) ** 2 + (y - 9) ** 2 < 18: setz(b, x, y, WEISS)
    a = 2 * math.pi * t / n - math.pi / 2; linie(b, 9, 9, 9 + 1.6 * math.cos(a / 8 + 1), 9 + 1.6 * math.sin(a / 8 + 1), BL2); linie(b, 9, 9, 9 + 3.4 * math.cos(a), 9 + 3.4 * math.sin(a), ROT); setz(b, 9, 9, K)
    if t in (0, 1):
        for x in (7, 8, 9): setz(b, x, 2, (0, 0, 0, 0)) if False else None
        stern(b, 14, 3, 2)
    if 4 <= t < 10: b = glanz(b, 6 + (t - 4) * 4, 3, lambda x, y, c: c not in (ROT, BL2))
    return b
ding("Gegenstände", "items/stoppuhr", "Stoppuhr", "Der Zeiger läuft, bei zwölf Uhr klingelt sie kurz", stoppuhr, 24, 60, "klingel")
def schluessel(b, t, n):
    if t < 9: b = glanz(b, 6 + t * 3, 4, steil=.6)
    funkeln(b, [(13, 3, 6), (4, 14, 12)], t, n); return b
ding("Gegenstände", "items/hausmeisterschluessel", "Hausmeisterschlüssel", "Pendelt, das Metall blitzt der Länge nach auf", schluessel, 20, 70, "pendel", [dict(x=9, y=9, r=11, f="255,210,80", p=.3)])

# ---------- Kampf ----------
raus("Kampf", "kampf/flamme-0", "Flamme", "Eine echte Flamme: zwölf Bilder, die nahtlos züngeln, mit Funkenflug und Lichtschein", film(12, lambda t: flamme(neu(20, 24), 10, 21, 6, 15, t, 12, 5)), 70, [lade(f"kampf/flamme-{k}") for k in range(4)], 110, licht=[dict(x=10, y=15, r=20, f="255,140,50", p=.7)])
def schwung():
    n = 12; winkel = [-95, -92, -80, -40, 15, 55, 72, 78, 80, 80, 80, 80]
    def bild(t):
        e = neu(46, 68); px, py = 10, 34; a1 = winkel[t]; a0 = winkel[max(0, t - 2)] if t < 8 else a1
        if t < 11:
            von = winkel[0] if t >= 3 else a1; alt = max(0, t - 5)
            for x in range(46):
                for y in range(68):
                    d = math.hypot(x - px, y - py); a = math.degrees(math.atan2(y - py, x - px))
                    if t >= 3 and von + alt * 27 < a < a1:
                        u = (a - von - alt * 27) / max(1, a1 - von - alt * 27); innen = 29 - 13 * u * (1 - alt / 7)
                        if innen < d < 31: setz(e, x, y, WEISS if d > 28.6 or u > .86 else GELB if u > .6 else GOLD if u > .35 else GLUT if u > .14 else ROT)
        if t < 9:
            l = neu(46, 68); r = math.radians(a1);
            for i in range(8, 29):
                for q in range(-2, 3):
                    x, y = px + i * math.cos(r) - q * math.sin(r), py + i * math.sin(r) + q * math.cos(r)
                    setz(l, x, y, CREME if q == -2 else BRAUN if q == 2 or (i % 4 == 0 and q > 0) else GOLD)
            e = leg(e, kontur(l))
        return e
    raus("Kampf", "kampf/linealschwung-0", "Linealschlag", "Kurzes Ausholen, blitzschneller Durchzug mit Schweif, sanftes Ausklingen", film(n, bild), [90, 90, 50, 28, 28, 28, 45, 55, 60, 60, 60, 420], [lade(f"kampf/linealschwung-{k}") for k in range(4)], 60)
schwung()
def kugel():
    alt = [lade(f"kampf/papierkugel-gold-{k}") for k in range(8)]; bb = [politur(a) for a in alt]; n = 16
    def bild(t):
        e = neu(48, 20);
        for i in range(9, 0, -1):
            r = 5.5 * (1 - i / 10); x0 = 38 - i * 3.6; y0 = 10 + .9 * kreis(t, n, i * .12); c = (WEISS, GELB, GELB, GOLD, GOLD, ORANGE, ORANGE, GLUT, GLUT, ROT)[i]
            for x in range(48):
                for y in range(20):
                    if (x - x0) ** 2 + (y - y0) ** 2 <= r * r: setz(e, x, y, c[:3] + (int(235 - i * 22),))
        for i in range(4):
            l = (t / n + i / 4) % 1; stern(e, 32 - l * 30, 10 + (i - 1.5) * 4 * (0.4 + l), 2 if l < .3 else 1 if l < .75 else 0)
        return leg(e, bb[t // 2], 31, 2)
    raus("Kampf", "kampf/papierkugel-gold-0", "Goldene Papierkugel", "Zieht einen leuchtenden Schweif mit Funken hinter sich her", film(n, bild), 45, alt, 70, licht=[dict(x=39, y=10, r=13, f="255,220,90", p=.4)])
kugel()
def treffer():
    n = 11; zf = random.Random(8); fl = [(zf.uniform(0, 6.28), zf.uniform(.7, 1.25)) for _ in range(9)]
    def bild(t):
        e = neu(40, 40)
        if t > 8: return e
        c = 20; u = 1 - (1 - t / 8) ** 3
        if t < 3:
            r = (5, 8, 6)[t]
            for x in range(40):
                for y in range(40):
                    d = math.hypot(x - c, y - c)
                    if d <= r: setz(e, x, y, WEISS if d < r - 1.6 else GELB)
        for k in range(8):                                                 # Zacken wachsen und lösen sich vom Kern
            a = math.radians(k * 45 + 10); l1 = 4 + 14 * u * (1 if k % 2 == 0 else .72); l0 = l1 * max(0, min(.92, (t - 1) / 6))
            for i in range(int(l0 * 2), int(l1 * 2)):
                setz(e, c + i / 2 * math.cos(a), c + i / 2 * math.sin(a), WEISS if t < 3 else GELB if t < 5 else GOLD if t < 7 else GLUT)
        for a, v in fl:
            r = 17 * u * v
            if t > 0: setz(e, c + r * math.cos(a), c + r * math.sin(a) + t * t * .06, (WEISS, WEISS, GELB, GOLD, GOLD, GLUT, GLUT, ROT, DROT)[t])
        if 1 <= t < 6:
            r = 6 + 9 * u
            for w in range(0, 360, 5 + t * 3): setz(e, c + r * math.cos(math.radians(w)), c + r * math.sin(math.radians(w)), CREME[:3] + (240 - t * 40,))
        return e
    raus("Kampf", "kampf/treffer-0", "Treffer", "Weißer Blitz, Zacken schießen heraus, Druckring und Funken, die fallen", film(n, bild), [30, 35, 40, 40, 45, 50, 55, 60, 60, 200, 300], [lade(f"kampf/treffer-{k}") for k in range(3)], 60)
treffer()
def wbombe(b, t, n):
    s = kreis(t, n); b = streck(b, 1 + .09 * s, 1 - .09 * s)
    for x, y, c in pix(b.copy()):
        if c in (TK, TK2, CYAN) and y > 11 + 1.5 * kreis(t, n, x * .07) and y < 14: setz(b, x, y, TK3)
    for i in range(2):
        k = (t - i * 8) % n
        if k < 6: setz(b, 3 + i * 13, 14 + k * .8, CYAN[:3] + (240 - k * 30,)); setz(b, 3 + i * 13, 13 + k * .8, EIS[:3] + (200 - k * 30,))
    return b
ding("Kampf", "kampf/wasserbombe", "Wasserbombe", "Wabbelt wie ein voller Ballon, das Wasser schwappt, Tropfen fallen", wbombe, 16, 55, "", p=2)

# ---------- Effekte ----------
def funk():
    n = 18; st = [(8, 8, 0), (22, 6, 5), (15, 16, 9), (6, 22, 12), (24, 21, 14), (14, 5, 3)]
    def bild(t):
        e = neu(30, 30); funkeln(e, st, t, n)
        for x, y, s in st:
            k = (t - s - 4) % n
            if k < 5: setz(e, x + k, y - k * .6, GOLD[:3] + (230 - k * 45,)); setz(e, x - k, y + k * .5, GLUT[:3] + (200 - k * 40,))
        return e
    raus("Effekte", "effekt/funkeln-0", "Funkeln", "Sterne wachsen und vergehen zeitversetzt, statt gemeinsam zu springen", film(n, bild), 70, [lade(f"effekt/funkeln-{k}") for k in range(3)], 140)
funk()
def klecks():
    n = 14; zf = random.Random(12); tr = [(zf.uniform(0, 6.28), zf.uniform(9, 17), zf.choice((1, 1, 2))) for _ in range(12)]; ph = [zf.uniform(0, 6.28) for _ in range(4)]
    def bild(t):
        e = neu(44, 40); cx, cy = 22, 22
        if t == 0:
            for x in range(20, 25):
                for y in range(4, 12): setz(e, x, y, CYAN if x < 22 else TK)
            return kontur(e, TK3)
        u = 1 - (1 - min(1, t / 6)) ** 3; r0 = 3 + 9.5 * u; fl = .62
        for x in range(44):
            for y in range(40):
                dx, dy = x - cx, (y - cy) / fl; d = math.hypot(dx, dy); a = math.atan2(dy, dx); r = r0 * (1 + .16 * math.sin(3 * a + ph[0]) + .12 * math.sin(5 * a + ph[1]) + .08 * math.sin(8 * a + ph[2]) * u)
                if d < r: setz(e, x, y, TK if d < r - 2.4 else TK2)
        for a, v, g in tr:
            l = min(1, t / 7); x, y = cx + v * l * math.cos(a), cy + v * fl * l * math.sin(a) - (11 * l * (1 - l) * 1.4)
            for i in range(g + (l == 1)): setz(e, x + i, y, TK); setz(e, x + i, y + 1, TK2)
        for i in range(5):
            for j in range(2): setz(e, cx - 5 + i + (j == 0), cy - 4 + j, CYAN if t < 10 else TK)
        setz(e, cx - 3, cy - 4, WEISS); e = kontur(e, TK3)
        if 1 <= t < 5:
            for w in range(-150, -20, 26):
                h = 5 + t * 2.4; setz(e, cx + 9 * math.cos(math.radians(w)) * (1 + t * .12), cy + h * math.sin(math.radians(w)), EIS)
        if t > 10:
            for x, y, c in pix(e): e.putpixel((x, y), c[:3] + (255 - (t - 10) * 45,))
        return e
    raus("Effekte", "effekt/klecks-0", "Farbklecks", "Tropfen, Aufprall, Spritzer im Bogen, dann läuft die Farbe aus und verblasst", film(n, bild), [70, 35, 35, 40, 45, 50, 55, 60, 70, 140, 140, 70, 70, 250], [lade(f"effekt/klecks-{k}") for k in range(3)], 110)
klecks()
def welle():
    n = 14; zf = random.Random(2); st = [zf.uniform(0, 360) for _ in range(14)]
    def bild(t):
        e = neu(72, 72);
        if t > 11: return e
        u = 1 - (1 - t / 11) ** 2.4; r = 4 + 30 * u; dick = max(1, 7 * (1 - u)); c = 36
        for x in range(72):
            for y in range(72):
                d = math.hypot(x - c, y - c); a = math.degrees(math.atan2(y - c, x - c)) % 360
                if t > 7 and (a * 1.0 + 7 * math.sin(a * .21)) % 40 < (t - 7) * 9: continue
                if r - dick < d <= r: v = (r - d) / dick; setz(e, x, y, WEISS if v < .28 else CYAN if v < .55 else TK if v < .8 else TK2)
                elif t > 1 and abs(d - r * .66) < 1.1 - t * .05 and a % 30 < 17: setz(e, x, y, TK2[:3] + (220 - t * 14,))
                elif d < r and t < 4: setz(e, x, y, CYAN[:3] + (110 - t * 28,))
        for w in st:
            a = math.radians(w); q = r + 1 + 3 * u
            for k in range(int(3 * (1 - u)) + 1): setz(e, c + (q + k) * math.cos(a), c + (q + k) * math.sin(a), WEISS if t < 6 else CYAN)
        return e
    raus("Effekte", "effekt/schockwelle-0", "Schockwelle", "Startet schnell und bremst weich ab, zweiter Ring läuft nach, zerfällt in Bögen", film(n, bild), 42, [lade(f"effekt/schockwelle-{k}") for k in range(5)], 80)
welle()
def huelle():
    o = lade("effekt/schutzhuelle"); n = 24
    def bild(t):
        e = neu(36, 36); c = 18
        for x in range(36):
            for y in range(36):
                d = math.hypot(x - c + .5, y - c + .5); a = math.degrees(math.atan2(y - c, x - c)); r = 15.5 + .5 * math.sin(math.radians(3 * a + t * 360 / n))
                if d > r: continue
                u = (a + t * 360 / n) % 360
                if d > r - 1.2: setz(e, x, y, TK2[:3] + (230,))
                elif d > r - 2.6: setz(e, x, y, WEISS if u < 38 or 180 < u < 200 else LILA if 38 <= u < 90 else CYAN)
                else:
                    al = 34 + int(60 * max(0, (d - 8) / 6)); f = CYAN
                    s = (x + y - t * 72 / n + 8) % 72
                    if s < 5: al, f = 150, WEISS
                    elif 7 <= s < 9: al, f = 100, ROSA
                    setz(e, x, y, f[:3] + (al,))
        for i, j in ((11, 8), (12, 8), (10, 9), (9, 10), (9, 11)): setz(e, i, j, WEISS)
        return e
    raus("Effekte", "effekt/schutzhuelle", "Schutzhülle", "Schillert wie eine Seifenblase, Licht läuft am Rand entlang", film(n, bild), 60, [o], bewegung="wabbel-sanft", licht=[dict(x=18, y=18, r=20, f="120,235,240", p=.3)])
huelle()
def hieb():
    n = 10
    def bild(t):
        e = neu(32, 32)
        if t > 7: return e
        a1 = -80 + 160 * (1 - (1 - min(1, (t + 1) / 4)) ** 2); a0 = -84 + 165 * max(0, (t - 2) / 5.5) ** 1.3
        for x in range(32):
            for y in range(32):
                dx, dy = x - 13, y - 16; a = math.degrees(math.atan2(dy, dx)); d = math.hypot(dx, dy)
                if a0 < a < a1:
                    m = 1 - abs(a) / 90; v = (a - a0) / max(1, a1 - a0); br = 6.5 * m * (.35 + .65 * v)
                    if 15.4 - br < d < 15.6: setz(e, x, y, WEISS if d > 13.6 else EIS if d > 11.8 else CYAN if d > 10.2 else TK)
        return e
    raus("Effekte", "effekt/schlag", "Hieb", "Zieht durch, statt als Sichel stehen zu bleiben", film(n, bild), [30, 30, 30, 35, 40, 45, 45, 50, 200, 300], None, 400)
hieb()

# ---------- Raum ----------
def schale():
    alt = [lade(f"raum/feuerschale-{k}") for k in range(4)]; b = politur(alt[0]); b, _ = teil(b, lambda x, y, c: y < 13); n = 12
    def bild(t):
        e = flamme(neu(24, 36), 12, 17, 5, 13, t, n, 11); return leg(e, b, 4, 4)
    raus("Raum", "raum/feuerschale-0", "Feuerschale", "Neue Flamme mit Funken, dazu flackerndes Licht auf der Wand", film(n, bild), 70, alt, 110, licht=[dict(x=12, y=13, r=26, f="255,130,50", p=.8)])
schale()
def bosstuer():
    o = lade("raum/bosstuer-auf"); b = politur(o); n = 24; zf = random.Random(6); fk = [(zf.uniform(11, 21), zf.random(), zf.uniform(-1.5, 1.5)) for _ in range(9)]
    b, _ = teil(b, lambda x, y, c: 8 <= y <= 14 and (1 <= x <= 6 or 25 <= x <= 30) and c in (GELB, GOLD, WEISS, ORANGE, GLUT, ROT))
    def bild(t):
        e = b.copy(); g = .5 + .5 * kreis(t, n)
        for x, y, c in pix(b):
            if 8 <= x <= 24 and y >= 9 and c in (ROT, GLUT, DROT, WEIN, ORANGE, GOLD): setz(e, x, y, heller(c) if (y * .12 + kreis(t, n, y * .05)) % 1 < .2 + .5 * g else c)
        for x0, s, d in fk:
            l = (t / n + s) % 1; y = 29 - l * 20
            if hol(o, int(x0 + d * l), int(y)) in (K, K2, WEIN, DROT, LILA4): setz(e, x0 + d * l * 2, y, (GELB, GOLD, GLUT, ROT, DROT)[int(l * 5)])
        for cx in (3, 28): e = leg(e, flamme(neu(32, 32), cx, 13, 2, 6, (t + cx) % 12, 12, cx, False))
        aug = GELB if g > .6 else GLUT if g > .3 else ROT
        for x in (13, 14, 18, 19): setz(e, x, 7, aug)
        return e
    raus("Raum", "raum/bosstuer-auf", "Bosstür", "Fackeln brennen, Glut steigt aus der Tiefe, die Augen des Schädels glimmen auf", film(n, bild), 75, licht=[dict(x=16, y=22, r=26, f="255,70,40", p=.6), dict(x=3, y=10, r=12, f="255,160,60", p=.6), dict(x=29, y=10, r=12, f="255,160,60", p=.6)])
bosstuer()
def automat():
    b = politur(lade("raum/automat")); n = 32
    def bild(t):
        e = b.copy(); aus = t in (20, 22, 23)
        for x, y, c in pix(b):
            if 8 <= x <= 18 and 5 <= y <= 20 and c != K:
                if aus: setz(e, x, y, dunkler(c))
                elif 0 <= x + y - (t * 2 - 6) - 0 < 3 and t < 16: setz(e, x, y, heller(c, 2))
        for i in range(3): setz(e, 22 + i, 9, MINT if (t // 4) % 3 == i else GR)
        if 24 <= t < 32:                                                    # eine Dose fällt ins Fach
            y = min(24.5, 15 + (t - 24) ** 2 * .7)
            if y > 21:
                for x in range(12, 16): setz(e, x, 25, ROT); setz(e, x, 24, EIS)
        return e
    raus("Raum", "raum/automat", "Getränkeautomat", "Die Beleuchtung schimmert und flackert, Lämpchen laufen, ab und zu fällt eine Dose", film(n, bild), 75, licht=[dict(x=14, y=13, r=18, f="140,220,240", p=.35)])
automat()
def planet():
    o = lade("raum/planetarium"); b = politur(o); n = 24; kug = lambda x, y: (x - 15.5) ** 2 / 64 + (y - 8.8) ** 2 / 60 <= 1.0 and y < 17
    baender = [LILA2, LILA2, LILA, LILA, LILA2, LILA3, LILA2, LILA, ROSA, LILA, LILA2, LILA2]
    b, ring = teil(b, lambda x, y, c: c in (GELB, WEISS) and y <= 14)
    def bild(t):
        e = b.copy()
        for x in range(7, 25):
            for y in range(1, 18):
                if not kug(x, y) or hol(o, x, y) == K and not (9 < x < 23 and 3 < y < 15): continue
                u = (x - 15.5) / 8; laenge = math.asin(max(-1, min(1, u))) / math.pi * 12; z = math.sin((laenge + t * 12 / n) * math.pi / 6 + y * .55) + .6 * math.sin((laenge + t * 12 / n) * math.pi / 3 + y * 1.1)
                l = -(x - 13) * .12 - (y - 6) * .13 + z * .33; setz(e, x, y, ROSA if l > .95 else LILA if l > .25 else LILA2 if l > -.45 else LILA3 if l > -1.05 else LILA4)
        for w in range(0, 360, 4):                                         # Ring vorn über, hinten hinter der Kugel
            a = math.radians(w); x, y = 15.5 + 13.5 * math.cos(a), 11 + 2.6 * math.sin(a)
            if math.sin(a) < 0 and kug(x, y): continue
            setz(e, x, y, WEISS if (w - t * 360 / n) % 360 < 24 else GELB if math.sin(a) > -.3 else GOLD)
        a = 2 * math.pi * t / n + 2; mx, my = 15.5 + 13.5 * math.cos(a), 11 + 2.6 * math.sin(a)
        if not (math.sin(a) < 0 and kug(mx, my)): stern(e, mx, my, 1, WEISS, EIS2)
        funkeln(e, [(4, 3, 3), (27, 4, 14)], t, n); return e
    raus("Raum", "raum/planetarium", "Planetarium", "Der Planet dreht sich, der Ring läuft vorn und hinten herum, ein Mond kreist", film(n, bild), 80, licht=[dict(x=16, y=9, r=17, f="215,130,235", p=.4)])
planet()
def treppe():
    o = lade("raum/treppe"); b = politur(lade("raum/treppe-leer")); n = 16; _, pfeil = teil(o, lambda x, y, c: 10 <= x <= 21 and 8 <= y <= 17 and c in (WEISS, GELB, GOLD, CREME))
    def bild(t):
        e = b.copy()
        for x, y, c in pix(b):
            if 5 <= x <= 26 and 6 <= y <= 25 and c not in (K,) and 0 <= (y - 6 - t * 24 / n) % 24 < 4: setz(e, x, y, heller(c))
        d = weich(abs(kreis(t, 2 * n))) * 5; q = neu(32, 32); q.paste(pfeil, (0, round(d) - 1)); s = neu(32, 32)
        for x, y, c in pix(q): setz(s, x + 1, y + 1, K)
        return leg(leg(e, s), q)
    raus("Raum", "raum/treppe", "Treppe", "Licht läuft die Stufen hinab, der Pfeil wippt nach unten", film(n, bild), 70, licht=[dict(x=16, y=13, r=15, f="255,235,150", p=.4)])
treppe()

# ---------- Flur ----------
def spind1():
    b = politur(lade("flur/spind-rot")); n = 32
    def bild(t):
        e = b.copy()
        if 6 <= t < 26:                                                     # zwei Augen schauen durch die Schlitze
            for x in (7, 11):
                zu = t in (6, 25, 15); setz(e, x, 7, K if zu else WEISS); setz(e, x + 1, 7, K if zu else (GELB if t < 15 else WEISS))
        if t in (26, 27, 28, 29):
            rest, tuer = teil(e, kasten(4, 3, 14, 27)); e = leg(leg(rest, Image.new("RGBA", (11, 25), K), 4, 3), tuer, (1, -1, 1, 0)[t - 26], 0); e = leg(e, neu(1, 1))
        return e
    raus("Flur", "flur/spind-rot", "Spind mit Bewohner", "Jemand schaut durch die Lüftungsschlitze, blinzelt und rüttelt an der Tür", film(n, bild), 90)
spind1()
def spind2():
    b = politur(lade("flur/spind-gelb")); n = 26
    def bild(t):
        e = b.copy()
        if t < 14: e = glanz(e, 4 + t * 4, 5, lambda x, y, c: 3 < x < 28, 1)
        d = kreis(t, 13);
        if d > .2: setz(e, 22, 14, F("#e6ab72")); setz(e, 21, 14, WEISS); setz(e, 23, 13, WEISS)
        k = t % 13
        rest, schl = teil(e, kasten(12, 13, 12, 18)); return e
    raus("Flur", "flur/spind-gelb", "Spind", "Lichtstreifen über dem Blech, der Zettel flattert", film(n, bild), 80)
spind2()
def tuer(nr, titel, was, art):
    b = politur(lade(f"flur/tuer-{nr}")); n = 32; glas = lambda x, y, c: 9 < x < 22 and 7 < y < 15 and c in (TK, TK2, CYAN, WEISS, EIS)
    def bild(t):
        e = b.copy()
        if art == "schatten":
            cx = -4 + t * 1.6
            for x, y, c in pix(b):
                if glas(x, y, c) and c != CYAN and ((x - 7 - cx) ** 2 + (y - 10) ** 2 < 5.5 or (abs(x - 7 - cx) < 3.2 and y > 11)): setz(e, x, y, TK3)
            if t > 22: e = glanz(e, 14 + (t - 22) * 2.4, 3, glas)
        else:
            z = [2, 0, 2, 2, 0, 0, 1][t] if t < 7 else (1 if t % 16 < 8 else 0)
            for x, y, c in pix(b):
                if glas(x, y, c): setz(e, x, y, {0: c, 1: heller(c), 2: GELB if c == TK else CREME}[z])
        return e
    raus("Flur", f"flur/tuer-{nr}", titel, was, film(n, bild), 85, licht=[dict(x=16, y=12, r=15, f="140,230,245" if art == "schatten" else "255,240,170", p=.4)])
tuer(1, "Klassentür 1", "Hinter der Scheibe läuft jemand vorbei, dann blitzt das Glas", "schatten")
tuer(4, "Klassentür 4", "Drinnen flackert Licht wie bei einem Film", "film")
def gang():
    b = lade("flur/gang-5"); n = 16
    def bild(t):
        e = b.copy()
        for x, y, c in pix(b):
            if 11 <= x <= 20 and y < 24:
                u = (y - t * 24 / n) % 24
                if c == HGR and u < 7: setz(e, x, y, WEISS if 2 < u < 5 else MINT)
                elif 13 <= x <= 18 and (u - abs(x - 15.5) * 1.0) % 12 < 2.2: setz(e, x, y, GR)
        return e
    raus("Flur", "flur/gang-5", "Leitlinie", "Lichtpunkte laufen zur nächsten Tür und zeigen den Weg", film(n, bild), 60)
gang()

# ---------- Möbel am Rand ----------
def topf():
    b = politur(lade("randdeko/blumentopf")); n = 24; stamm, laub = teil(b, lambda x, y, c: y < 20)
    def bild(t):
        q = neu(32, 32)
        for x, y, c in pix(laub):
            f = (20 - y) / 16; setz(q, x + 1.9 * f * kreis(t, n, -abs(x - 16) * .012) + (abs(x - 16) > 5) * .9 * kreis(t, n, .2) * f, y + (abs(x - 16) > 6) * round(1.1 * kreis(t, n, (x > 16) * .3)), c)
        q = kontur(fuell(q, 2)); e = leg(q, stamm); k = t - 8
        if 0 <= k < 15: x, y = 25 + 2.5 * math.sin(k * .8), 12 + k * 1.15; setz(e, x, y, HGR); setz(e, x + (1 if k % 4 < 2 else -1), y, GR)
        return e
    raus("Möbel", "randdeko/blumentopf", "Topfpflanze", "Wiegt sich im Luftzug, die äußeren Blätter schwingen nach, ein Blatt fällt", film(n, bild), 85)
topf()
def globus():
    o = lade("randdeko/globus"); b = politur(o); n = 32
    land = ["..##....###.........##..", ".####..#####...##..####.", ".#####.######.####.####.", "..####..#############...", "...##....#####.####..#..", "...###....###...##..###.", "....###...###....#...##.", "....###....##.......####", ".....##....#.........##.", ".....#...............#..", "....###########..#####..", "........................"]
    def bild(t):
        e = b.copy()
        for x in range(6, 25):
            for y in range(5, 20):
                dx, dy = x - 15.2, y - 12.2; d = math.hypot(dx, dy)
                if d > 7.6: continue
                br = math.sqrt(max(.01, 7.8 ** 2 - dy * dy)); l = math.asin(max(-1, min(1, dx / br))) / math.pi * 12; z = land[max(0, min(11, int((dy + 7.6) / 15.2 * 12)))]
                i = int((l + 6 - t * 24 / n) % 24); s = -dx * .1 - dy * .1; c = (HGR if s > .35 else GR if s > -.3 else DGR) if z[i] == "#" else (CYAN if s > .75 else TK if s > .15 else TK2 if s > -.55 else TK3)
                setz(e, x, y, c)
        for i, j in ((11, 7), (12, 7), (10, 8)): setz(e, i, j, WEISS)
        return e
    raus("Möbel", "randdeko/globus", "Globus", "Dreht sich mit echten Kontinenten, die um die Kugel laufen", film(n, bild), 90)
globus()
def server():
    b = politur(lade("randdeko/serverschrank")); n = 24; zf = random.Random(9); m = [[zf.random() < .55 for _ in range(n)] for _ in range(10)]
    def bild(t):
        e = b.copy()
        for r, y in enumerate((7, 11, 15, 19, 23)):
            rot = r == 2
            for x in (20, 21): setz(e, x, y, (ROT if t % 12 < 6 else WEIN) if rot else (MINT if m[r][t] else DGR))
            setz(e, 24, y, GELB if m[r + 5][t] else BRAUN)
            for x in range(7, 17):
                u = (x - 7 + r * 3 - t * 20 / n) % 20
                if u < 2: setz(e, x, y, TK if u < 1 else BL)
        return e
    raus("Möbel", "randdeko/serverschrank", "Serverschrank", "Lampen flackern wie echter Datenverkehr, eine Warnlampe blinkt", film(n, bild), 80, licht=[dict(x=21, y=14, r=13, f="120,240,180", p=.3)])
server()
def rechner():
    b = politur(lade("randdeko/rechnerwagen")); n = 32; zf = random.Random(5); z = [(zf.randint(0, 3), zf.randint(3, 9), zf.choice((GR, CYAN, HGR, GOLD, LILA))) for _ in range(16)]
    def bild(t):
        e = b.copy()
        for x in range(8, 22):
            for y in range(3, 11): setz(e, x, y, NGR)
        s = t // 4
        for r in range(4):
            a, l, c = z[(r + s) % 8]; l = l if r < 3 else round(l * ((t % 4) + 1) / 4)
            for x in range(l):
                if (x + r + s) % 5 != 3: setz(e, 9 + a + x, 4 + r * 2, c)
            if r == 3 and t % 2 == 0: setz(e, 9 + a + l, 10, WEISS)
        for x in range(8, 22):
            y = 3 + (t * 8 // n); c = hol(e, x, y); setz(e, x, y, heller(c)) if c == NGR else None
        setz(e, 20, 12, MINT if t % 8 < 5 else DGR); return e
    raus("Möbel", "randdeko/rechnerwagen", "Rechnerwagen", "Code wird getippt und rollt nach oben, der Bildschirm leuchtet", film(n, bild), 90, licht=[dict(x=15, y=7, r=16, f="90,230,190", p=.35)])
rechner()
def labor():
    b = politur(lade("randdeko/laborwagen")); n = 24
    def bild(t):
        e = b.copy()
        for i, (x, s) in enumerate(((8, 0), (10, 8), (9, 16))):
            l = ((t - s) % n) / n; y = 12 - l * 9
            if y > 8.5: setz(e, x, y, MINT)
        rauch(e, 9, 3, t, n, HGR, 3, 5) if False else None
        for i in range(3):
            l = (t / n + i / 3) % 1; setz(e, 9 + 1.6 * math.sin(l * 6 + i), 2.5 - l * 2.5, HGR[:3] + (int(230 * (1 - l)),));
        for x0, c in ((17, LILA), (18, LILA)):
            y = 11 - ((t + x0 * 5) % 12) * .25; setz(e, x0, y, c)
        if t < 10: e = glanz(e, 24 + t * 2, 3, lambda x, y, c: y < 13 and x > 15)
        return e
    raus("Möbel", "randdeko/laborwagen", "Laborwagen", "Der Kolben blubbert und dampft, die Gläser blitzen", film(n, bild), 80, licht=[dict(x=9, y=10, r=11, f="110,240,180", p=.4)])
labor()

# ---------- Wand ----------
def wanduhr():
    o = lade("wanddeko/uhr"); b = politur(o); n = 24
    def bild(t):
        e = b.copy(); a = 2 * math.pi * (t // 2) / 12 - math.pi / 2 + (.12 if t % 2 == 0 else 0); linie(e, 15 - 2 * math.cos(a), 16 - 2 * math.sin(a), 15 + 7 * math.cos(a), 16 + 7 * math.sin(a), ROT); setz(e, 15, 16, K)
        if 14 <= t: e = glanz(e, 16 + (t - 14) * 4, 3, lambda x, y, c: c in (ORANGE, GOLD, GELB, BRAUN), 2)
        return e
    raus("Wand", "wanddeko/uhr", "Wanduhr", "Der Sekundenzeiger springt mit kleinem Nachfedern", film(n, bild), [70, 260] * 12)
wanduhr()
def fenster():
    o = lade("wanddeko/fenster"); b = politur(o); n = 40; innen = lambda x, y, c: 5 <= x <= 26 and 6 <= y <= 21 and c in (TK, CYAN, GELB)
    wolke = ["..www...", ".wwwwww.", "wwwwwwww"]
    def bild(t):
        e = b.copy(); q = neu(32, 32)
        for dx, y in ((0, 7), (22, 9)): stempel(q, round(-9 + (t * 44 / n + dx) % 44), y, wolke, {"w": WEISS})
        for x, y, c in pix(q):
            if innen(x, y, hol(o, x, y)): setz(e, x, y, WEISS if y < 9 or (x + y) % 5 else EIS)
        if 10 <= t < 32:                                                    # ein Vogel fliegt vorbei
            x, y = 27 - (t - 10) * 1.1, 11 + 1.5 * math.sin(t * .5)
            for i in (-1, 0, 1):
                if innen(round(x) + i, round(y), hol(o, round(x) + i, round(y))): setz(e, x + i, y - (abs(i) if t % 4 < 2 else 0), BL3)
        for x, y, c in pix(b):
            if c == HGR and 17 <= y <= 19 and (x + t // 5) % 4 == 0: setz(e, x, y, MINT)
        return e
    raus("Wand", "wanddeko/fenster", "Fenster", "Wolken ziehen, ein Vogel fliegt vorbei, die Sonne scheint herein", film(n, bild), 100, licht=[dict(x=22, y=10, r=20, f="255,240,170", p=.35)])
fenster()
def wimpel():
    b = politur(lade("wanddeko/wimpel")); n = 20
    def bild(t):
        e = neu(32, 32)
        for x, y, c in pix(b):
            f = 0 if x < 11 else 1 if x < 21 else 2; o0 = (9, 11, 9)[f]; l = max(0, y - o0) / 8
            setz(e, x + 2.3 * l * kreis(t, n, -f * .14), y - .7 * l * abs(kreis(t, n, -f * .14)), c if (x + y + t) % 9 or c == K else heller(c))
        return kontur(fuell(e, 2))
    raus("Wand", "wanddeko/wimpel", "Wimpelkette", "Die Wimpel wehen nacheinander, wie eine Welle", film(n, bild), 75)
wimpel()
def bildschirme():
    b = politur(lade("wanddeko/bildschirmwand")); n = 32; zf = random.Random(1); h = [zf.randint(1, 6) for _ in range(12)]
    def bild(t):
        e = b.copy()
        for k, x0 in enumerate((5, 26, 47)):
            for x in range(x0 - 1, x0 + 13):
                for y in range(11, 19): setz(e, x, y, NGR)
        for r in range(4):                                                   # links: Text entsteht
            l = min((5, 9, 4, 7)[r], max(0, t - r * 6))
            for x in range(l): setz(e, 5 + x, 11 + r * 2, (GR, CYAN, HGR, GR)[r])
        for x in range(13):                                                  # Mitte: laufende Kurve
            y = 14.5 + 2.6 * kreis(t * 2, n, x * .09); setz(e, 26 + x, y, CYAN); setz(e, 26 + x, 18, DGR)
        for i in range(5):                                                   # rechts: Balken
            hh = 1 + round((h[i] + 1) * (.6 + .4 * kreis(t, n, i * .23)))
            for y in range(hh): setz(e, 47 + i * 2 + (i > 9), 18 - y, (GOLD, GLUT, LILA, CYAN, HGR)[i])
        for x in (16, 37, 58): setz(e, x, 20, MINT if (t + x) % 10 < 6 else DGR)
        return e
    raus("Wand", "wanddeko/bildschirmwand", "Bildschirmwand", "Drei Schirme leben: Text, Kurve, Balken", film(n, bild), 85, licht=[dict(x=x, y=15, r=13, f="90,230,210", p=.3) for x in (11, 32, 53)])
bildschirme()
def anzeige():
    b = politur(lade("wanddeko/anzeigetafel")); n = 24; Z = {"0": ["###", "#.#", "#.#", "#.#", "###"], "1": [".#.", "##.", ".#.", ".#.", "###"], "2": ["###", "..#", "###", "#..", "###"], "3": ["###", "..#", "###", "..#", "###"], "4": ["#.#", "#.#", "###", "..#", "..#"], "5": ["###", "#..", "###", "..#", "###"]}
    def zahl(e, x, y, z, c):
        for j, r in enumerate(z):
            for i, q in enumerate(r):
                for a in range(2):
                    for d in range(2): setz(e, x + i * 2 + a, y + j * 2 + d, c if q == "#" else BL3)
    def bild(t):
        e = b.copy()
        for x in range(8, 58):
            for y in range(12, 24): setz(e, x, y, K)
        punkt = t >= 12; blitz = t in (12, 13, 15, 16)
        zahl(e, 10, 13, Z["0"], CYAN); zahl(e, 18, 13, Z["5" if punkt else "4"], WEISS if blitz else CYAN); zahl(e, 40, 13, Z["0"], GLUT); zahl(e, 48, 13, Z["2"], GLUT)
        if t % 6 < 3:
            for y in (15, 19):
                for i in (0, 1):
                    for j in (0, 1): setz(e, 31 + i, y + j, WEISS)
        for x in range(8, 58, 3): setz(e, x, 11, GOLD if (x // 3 + t) % 4 == 0 else F("#784024")); setz(e, x, 25, GOLD if (x // 3 - t) % 4 == 0 else F("#784024"))
        return e
    raus("Wand", "wanddeko/anzeigetafel", "Anzeigetafel", "Lauflicht am Rand, der Doppelpunkt blinkt, ein Punkt fällt", film(n, bild), 110, licht=[dict(x=17, y=18, r=16, f="120,240,235", p=.3), dict(x=47, y=18, r=16, f="255,140,90", p=.3)])
anzeige()

# ---------- Tafeln ----------
def tafel(name, titel, was, f, n, ms):
    b = politur(lade(name)); raus("Tafeln", name, titel, was, film(n, lambda t: f(b, t, n)), ms)
KREIDE = lambda x, y, c: 7 < y < 22 and 5 < x < 59 and c not in (TGR, DGR, NGR, K)
def tmathe(b, t, n):                                                         # schreibt sich von links nach rechts
    rest, schrift = teil(b, KREIDE)
    for x, y, c in pix(schrift): setz(rest, x, y, TGR)
    e = rest; w = 8 + t * 52 / 26 if t < 26 else 99
    for x, y, c in pix(schrift):
        if x <= w: setz(e, x, y, WEISS if w - x < 3 and w < 90 else c)
    if t < 26:
        y = 15 + 4 * math.sin(t * 1.9); linie(e, w + 1, y, w + 2, y - 2, WEISS)
        for i in range(3): setz(e, w - i, y + 2 + (t + i) % 4, EIS2[:3] + (200,))
    if t > 34:
        for x, y, c in pix(schrift): setz(e, x, y, tuple(round(c[i] * (1 - (t - 34) / 6) + TGR[i] * (t - 34) / 6) for i in range(3)) + (255,))
    return e
tafel("tafeln/tafel-mathe", "Mathe-Tafel", "Der Satz des Pythagoras schreibt sich selbst mit Kreide an", tmathe, 40, 80)
def tlabor(b, t, n):
    e = b.copy(); mol = lambda x, y, c: x > 32 and KREIDE(x, y, c); rest, m = teil(e, mol)
    for x, y, c in pix(m): setz(rest, x, y, TGR)
    e = rest
    for x, y, c in pix(m):
        g = 0 if c == HGR else 1 if y < 13 else 2 if x < 41 else 3; setz(e, x + round((0, .9 * kreis(t, n), 0, 0)[g]), y + round((0, 0, 1.1 * kreis(t, n, .3), 1.1 * kreis(t, n, .7))[g]), c)
    for x0, c, h in ((10, LILA, ROSA), (21, HGR, MINT)):                    # Oberfläche schwappt, Blasen steigen im Glas
        for i in range(4):
            yo = 14 - (kreis(t, n, i * .16) > .35)
            if yo == 13: setz(e, x0 + i, 13, h)
            else: setz(e, x0 + i, 14, h)
        for k in range(2):
            y = 18 - ((t + k * 8 + x0) % 16) * .5
            if y > 10: setz(e, x0 + 1 + k, y, WEISS)
    return e
tafel("tafeln/tafel-labor", "Labor-Tafel", "Die Reagenzgläser blubbern, das Molekül schwingt", tlabor, 16, 85)
def tabc(b, t, n):
    rest, s = teil(b, KREIDE)
    for x, y, c in pix(s): setz(rest, x, y, TGR)
    e = rest
    for x, y, c in pix(s):
        g = 0 if x < 21 else 1 if x < 31 else 2 if x < 40 else 3; k = (t - g * 3) % n; d = round(3 * math.sin(math.pi * k / 7)) if k < 7 else 0
        setz(e, x, y - d, (WEISS if k in (2, 3, 4) else c))
    return e
tafel("tafeln/tafel-sprachen", "Sprachen-Tafel", "Die Buchstaben hüpfen nacheinander", tabc, 28, 70)

# ---------- Treppenhaus ----------
def treppenlicht(e, t, n):
    for x, y, c in pix(e.copy()):
        if 11 <= x <= 52 and 22 <= y <= 55 and c not in (K, K2) and (y - 22 - t * 34 / n) % 34 < 3: setz(e, x, y, heller(c))
        if y < 17 and (x < 12 or x > 50) and c != K and 0 <= (x % 48) + y - t * 1.6 < 3: setz(e, x, y, heller(c, 2))
    return e
def tr1():
    b = politur(lade("treppen/abgang-hinten")); n = 24; raus("Treppenhaus", "treppen/abgang-hinten", "Treppenabgang", "Licht fließt die Stufen hinab, die Goldkugeln blitzen, unten steigt Nebel", film(n, lambda t: nebel(treppenlicht(b.copy(), t, n), t, n)), 70, licht=[dict(x=6, y=12, r=12, f="255,220,110", p=.3), dict(x=56, y=12, r=12, f="255,220,110", p=.3)])
def nebel(e, t, n):
    for x in range(12, 52):
        h = 4 + 2.2 * kreis(t, n, x * .035) + 1.5 * kreis(2 * t, n, -x * .06)
        for k in range(int(h)):
            c = hol(e, x, 56 - k); al = .5 * (1 - k / h); setz(e, x, 56 - k, tuple(round(c[i] * (1 - al) + BL[i] * al) for i in range(3)) + (255,))
    return e
tr1()
def vorne(t, n, b=politur(lade("treppen/abgang-vorne"))):
    e = b.copy()
    for x, y, c in pix(b):
        if c == GOLD and 18 <= x <= 47 and 55 <= y <= 61:
            i = (x - 18) // 10; k = (t * 3 // n - 0) % 3; setz(e, x, y, WEISS if i == k else ORANGE)
    return e
raus("Treppenhaus", "treppen/abgang-vorne", "Treppengeländer", "Die Pfeile leuchten nacheinander auf", film(18, lambda t: vorne(t, 18)), 70)
def abstieg(nr, name):
    alt = [lade(f"treppen/spieler-{nr}-{k}") for k in range(16)]; hinten = politur(lade("treppen/abgang-hinten")); fig = [politur(lade(f"figuren/spieler-{nr}-unten-{k}")) for k in range(4)]; n = 36
    def bild(t):
        e = treppenlicht(hinten.copy(), t % 24, 24); u = min(1, t / 31); f = fig[t // 3 % 4]; f = atmen(f, 17, (0, 1, 0)[t % 3])
        stufe = u * 9; y = -2 + (math.floor(stufe) + weich(min(1, (stufe % 1) * 1.6))) * 5.6; x = 16; du = max(0, (u - .35) / .65)
        q = neu(64, 64)
        for i in range(-8, 9):
            for j in range(-2, 3):
                if i * i / 64 + j * j / 5 <= 1: setz(q, 32 + i, y + 29 + j, K[:3] + (120,))
        g = neu(32, 32)
        for xx, yy, c in pix(f): g.putpixel((xx, yy), tuple(round(c[i] * (1 - du * .8) + K2[i] * du * .8) for i in range(3)) + (c[3],))
        q = leg(q, g, x, y)
        for xx, yy, c in pix(q):
            if yy > 56: q.putpixel((xx, yy), (0, 0, 0, 0))
        return leg(leg(e, q), vorne(t % 18, 18)) if t < 33 else leg(e, vorne(t % 18, 18))
    raus("Treppenhaus", f"treppen/spieler-{nr}-0", name, "36 statt 16 Bilder: Schritt für Schritt mit Federn, die Figur taucht weich ins Dunkel", film(n, bild), 55, alt, 90)
abstieg(1, "Abstieg, Allrounder"); abstieg(2, "Abstieg, Flink"); abstieg(5, "Abstieg, Glückspilz")

# ---------- Anzeigen ----------
def halb(b, t, n):
    k = t % n
    if k in (0, 1, 4, 5):
        for x, y, c in pix(b.copy()):
            if c == ROT: setz(b, x, y, GLUT)
    if 6 <= k < 14: setz(b, 9 + (k % 2), 9 + (k - 6) * .9, ROT[:3] + (240 - (k - 6) * 25,))
    return b
ding("Anzeigen", "hud/herz-halb", "Halbes Herz", "Pocht warnend und verliert einen Tropfen", halb, 16, 75, "herzschlag", [dict(x=6, y=9, r=9, f="255,80,70", p=.6)])
def leer(b, t, n):
    r = [(9, 4), (8, 5), (9, 6), (10, 7), (9, 8), (8, 9), (9, 10), (9, 11)]
    for x, y in r[:max(0, min(8, t - 1))]: setz(b, x, y, K);
    if t in (2, 3, 4): b = lehnen(b, lambda y: (1, -1, 1)[t - 2])
    if 3 <= t < 11:
        for i, v in enumerate((-1, 1, -.5, .8)): setz(b, 9 + v * (t - 2), 6 + (t - 3) * .3 + (t - 3) ** 2 * .16 - i, F("#81505b")[:3] + (240 - (t - 3) * 28,))
    return b
ding("Anzeigen", "hud/herz-leer", "Leeres Herz", "Bekommt beim Verlust einen Riss und splittert", leer, 22, 70, "", p=1)
def schild(b, t, n):
    if t < 9: b = glanz(b, 6 + t * 3, 4)
    return b
ding("Anzeigen", "hud/preisschild", "Preisschild", "Baumelt an der Schnur, Glanz läuft darüber", schild, 24, 70, "baumel")
def stoss(b, t, n):
    for x, y, c in pix(b.copy()):
        if c == K: continue
        g = 0 if x < 4 else 1 if x < 8 else 2 if x < 14 else 3; k = (t * 8 / n - g * 1.2) % 8
        setz(b, x, y, WEISS if k < 1.2 else heller(c) if k < 2.4 else c if k < 5 else dunkler(c))
    return b
ding("Anzeigen", "hud/rueckstoss-bereit", "Stoß bereit", "Lichtimpuls läuft durch die Pfeile zur Wand, man sieht sofort: bereit", stoss, 16, 50, "", [dict(x=10, y=9, r=11, f="120,240,240", p=.5)], pol=False)
def schnuller(b, t, n):
    if t < 9: b = glanz(b, 5 + t * 3, 4)
    funkeln(b, [(14, 3, 7)], t, n); return b
ding("Anzeigen", "hud/schnuller", "Schnuller (Easy Mode)", "Nuckelt fröhlich vor sich hin", schnuller, 20, 75, "nuckeln")

# ---------- Kacheln ----------
def feld(namen, bb, hh=24, sp=3, ze=2):
    e = neu(32 * sp, hh * ze)
    for j in range(ze):
        for i in range(sp): e.paste(bb[(i * 7 + j * 3) % len(bb)].crop((0, 0, 32, hh)), (32 * i, hh * j))
    return e
def boden(name, titel, was, f, n=1, ms=80, licht=None):
    alt = feld(name, [lade(name)]); raus("Kacheln", name, titel, was, film(n, lambda t: f(alt.copy(), t, n)), ms, [alt], licht=licht)
def mische(c, d, a): return tuple(round(c[i] * (1 - a) + d[i] * a) for i in range(3)) + (255,)
def parkett(b, t, n):
    e = neu(*b.size); zf = random.Random(7); H1, H2, H3 = F("#e6a46c"), F("#c98650"), F("#f3bd87")
    for r in range(6):
        x = -zf.randint(0, 26); y0 = r * 8
        while x < 96:
            l = zf.randint(24, 40); ton = mische(H1, zf.choice((H3, H2, H1, F("#d9925c"))), zf.uniform(.1, .42)); m = [zf.uniform(0, 6) for _ in range(3)]
            for i in range(l):
                for j in range(8):
                    c = ton; ma = math.sin((i * .23 + m[0]) + math.sin(j * 1.2 + m[1]) * 1.3)
                    if ma > .86: c = mische(c, H2, .28)
                    elif ma < -.9: c = mische(c, H3, .35)
                    if j == 0: c = mische(c, WEISS, .22)
                    if j == 7: c = F("#9d6238")
                    if i == l - 1: c = F("#a96c3f")
                    if i == 0: c = mische(c, WEISS, .16)
                    if j in (2, 5) and i in (2, l - 4): c = F("#a96c3f")
                    setz(e, x + i, y0 + j, c)
            x += l
    for x, y, c in pix(e):                                                    # weicher Fensterschein, wandert langsam
        s = (x + y * .9 - t * 150 / n + 20) % 150
        if s < 34: e.putpixel((x, y), mische(c, CREME, .17 if 5 < s < 13 or 17 < s < 31 else .07))
    return e
boden("kacheln/boden-sprachen-0", "Parkett", "Einzelne Dielen mit Maserung und Nägeln, dazu ein Lichtschein, der langsam wandert", parkett, 30, 110)
def daten(b, t, n):
    e = b.copy(); zf = random.Random(3)
    for x, y, c in pix(b):
        X, Y = x % 32, y % 24; c2 = mische(c, BL2, .13 if (x // 32 + y // 24) % 2 else 0)
        if X == 0 or Y == 0: c2 = mische(c, K, .34)
        elif X == 1 or Y == 1: c2 = mische(c, EIS, .28)
        elif X == 31 or Y == 23: c2 = mische(c, K, .16)
        e.putpixel((x, y), c2)
    weg = [(26, y) for y in range(2, 10)] + [(25, 10), (24, 11)] + [(23, y) for y in range(12, 17)]
    for i in range(3):
        for j in range(2):
            k = (t + i * 7 + j * 11) % n
            for q in range(5):
                if 0 <= k - q < len(weg): x, y = weg[k - q]; setz(e, i * 32 + x, j * 24 + y, (WEISS, CYAN, CYAN, TK, TK2)[q])
            if len(weg) <= k < len(weg) + 5:
                for a, d in ((22, 17), (23, 17), (24, 17), (23, 16), (23, 18)): setz(e, i * 32 + a, j * 24 + d, CYAN if k < len(weg) + 3 else TK)
    return e
boden("kacheln/boden-informatik-0", "Informatik-Boden", "Platten mit Kante, Datenpulse laufen durch die Leitungen", daten, 26, 60)
def fliese(b, t, n):
    e = b.copy()
    for x, y, c in pix(b):
        X, Y = x % 16, y % 12; zf = ((x // 16) * 13 + (y // 12) * 7) % 5; g = F("#86b9b0") if zf else F("#93c4ba"); c = mische(g, F("#6fa39a"), zf * .07)
        if X == 0 or Y == 0: c = F("#568a81")
        elif X == 1 or Y == 1: c = mische(c, WEISS, .42)
        elif X == 15 or Y == 11: c = mische(c, NGR, .22)
        elif X + Y < 7 and X > 2 and Y > 2: c = mische(c, WEISS, .2)
        s = (x + y * 1.2 - t * 170 / n + 30) % 170
        if s < 26 and X and Y: c = mische(c, WEISS, .30 if 3 < s < 10 or 14 < s < 17 else .1)
        e.putpixel((x, y), c)
    return e
boden("kacheln/boden-chemie-0", "Laborfliesen", "Glasierte Fliesen, eine Spiegelung gleitet darüber", fliese, 30, 90)
def halle(b, t, n):
    e = neu(*b.size); zf = random.Random(21); toene = [mische(F("#dc9d58"), F("#c98644"), zf.random() * .8) for _ in range(200)]
    for x in range(96):
        for y in range(48):
            r = y // 6; p = (x + (r % 3) * 17) // 26; c = toene[(r * 11 + p) % 200]
            if y % 6 == 5: c = F("#a5682f")
            elif y % 6 == 0: c = mische(c, WEISS, .16)
            if (x + (r % 3) * 17) % 26 == 0: c = F("#b0723a")
            d = math.hypot(x - 96, (y - 24) * 1.35)
            if 40 < d < 43.5: c = mische(WEISS, c, .14)
            if 20 <= x <= 22: c = mische(F("#d8443c"), c, .12)
            s = (x - y * .6 + 40 - t * 180 / n) % 180
            if s < 40: c = mische(c, CREME, .2 * math.sin(math.pi * s / 40))
            e.putpixel((x, y), c)
    return e
boden("kacheln/boden-sport-0", "Hallenboden", "Lackiertes Holz mit Spielfeldlinien und Hallenlicht", halle, 30, 100)
def wandlampe():
    alt = neu(96, 32);
    for i, k in enumerate((0, 2, 1)): alt.paste(lade(f"kacheln/wand-mathe-{k}"), (32 * i, 0))
    n = 30; WG = F("#ffdb97")
    def bild(t):
        e = alt.copy(); st = {11: .25, 12: .9, 13: .4}.get(t, 1)
        for x, y, c in pix(alt):
            if 8 <= y <= 20 and c in (WG, F("#f7c986"), CREME) :
                d = math.hypot((x - 47.5) * .62, (y - 9) * 1.25); c = mische(c, F("#e0a970"), .55 * min(1, max(0, (d - 6) / 20)) + (1 - st) * .2)
                if d < 15: c = mische(c, WEISS, .55 * st * (1 - d / 15))
                if y == 8 or y == 9: c = mische(c, F("#b9763f"), .35)
            elif y > 20 and c != K and c != K2:
                d = abs(x - 47.5); c = mische(c, EIS, .3 * st * max(0, 1 - d / 26))
                if y == 23: c = mische(c, WEISS, .25)
            e.putpixel((x, y), c)
        if st < .5:
            for x, y, c in pix(e):
                if 41 <= x <= 54 and 6 <= y <= 11 and c in (GELB, WEISS, GOLD): e.putpixel((x, y), BRAUN)
        return e
    raus("Kacheln", "kacheln/wand-mathe-2", "Wand mit Lampe", "Die Lampe beleuchtet die Wand wirklich: heller Kegel, dunkle Ecken, kurzes Flackern", film(n, bild), 100, [alt], licht=[dict(x=48, y=10, r=30, f="255,235,160", p=.15)])
wandlampe()

