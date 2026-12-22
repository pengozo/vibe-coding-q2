# Echte Modelle statt verschobener Pixel: Tennisball und Schulglocke werden in jedem Bild neu gezeichnet
from collections import Counter
from hilfen import *
B1, B2, B3, B4 = F("#f4ff9a"), F("#e9ff6a"), F("#bdee32"), F("#73ad2c"); DB = F("#784024"); AG = F("#ffca44"); AH = F("#ffeb7c"); AL = F("#ff8151"); AR = F("#e64b43"); AD = F("#aa3445")

def ball(b, cx, cy, r, w, rand=K):  # Tennisball: Licht steht fest, die Naht dreht mit
    for y in range(int(cy - r) - 2, int(cy + r) + 3):
        for x in range(int(cx - r) - 2, int(cx + r) + 3):
            dx, dy = x - cx, y - cy; d = math.hypot(dx, dy)
            if d > r + .95: continue
            if d > r: setz(b, x, y, rand); continue
            u, v = dx / r, dy / r; l = math.hypot(u + .38, v + .42)
            c = B1 if l < .3 else B2 if l < .82 else B3 if l < 1.12 else B4
            p, q = u * math.cos(w) + v * math.sin(w), -u * math.sin(w) + v * math.cos(w)
            naht = abs(math.hypot(p - 1.25, q) - 1.05) * r < .56 or (r > 6 and abs(math.hypot(p + 1.45, q) - .95) * r < .56)
            if r > 3 and naht: c = WEISS if l < 1.05 else F("#cfe39a")
            setz(b, x, y, c)

def halb(y):  # halbe Breite der Glocke auf Höhe y
    if y < 12: return 0
    if y < 16: return 8.5 + (y - 12) * .7
    if y < 26: return 11.3 + 7.4 * math.sqrt(max(0, 1 - ((26 - y) / 10) ** 2))
    if y < 36: return 18.7 + (y - 26) * .11
    return 19.8 + 5.4 * ((y - 36) / 8) ** 2
def glockenfarbe(x, y, grad, offen, glut, lid, blick=0):  # x, y im Glockenraum (Mitte 0); gibt Farbe oder None
    u = abs(x); s = math.radians(grad)
    if y < 12.2:                                                              # Öse
        d1 = math.hypot(x / 7.2, (y - 10.2) / 6.2); d2 = math.hypot(x / 3.9, (y - 10.4) / 3.3)
        if d1 > 1 or d2 < .72: return None
        if d2 < 1: return K
        l = x * .1 + (y - 8) * .14 + s; return GELB if l < -.55 else GOLD if l < -.05 else ORANGE if l < .5 else BRAUN
    if 44 <= y <= 49.2:                                                       # Schlagring
        h = 27.6 + 1.0 * math.sin(math.pi * (y - 44) / 5.2)
        if u > h: return None
        if y < 44.8: return DB
        n = x / h + .5 + s * 1.6
        if abs(n) < .1 and y < 48: return WEISS
        if abs(n) < .24 and y < 47.4: return CREME
        if y < 46: return GELB if n < 1.05 else GOLD
        if y < 47.8: return GOLD if n < .8 and n > -.36 else ORANGE
        return BRAUN if n < 1.1 else DB
    if y > 49.2: return None
    h = halb(y)
    if u > h: return None
    phi = math.asin(max(-1, min(1, x / h))); metall = x
    for seite in (180, 90, -90):                                              # Läutwerk hinten und an den Seiten
        a = (math.degrees(phi) - blick + seite + 180) % 360 - 180
        if abs(a) < 55:
            gx, gy = 20 * math.radians(a), y - 35.5; d = math.hypot(gx, gy); z = math.degrees(math.atan2(gy, gx)) % 45 < 24
            if d < 1.6: return AG
            if d < 2.7: return K
            if d < 5.2: return BL2 if d < 3.6 else STAHL if gx + gy < 0 else BL
            if d < 6.2: return BL3
            if d < 7.6: return STAHL if gx + gy < -2 else BL
            if d < 9.0: return (EIS2 if gx + gy < -4 else BL) if z else K
            if d < 9.8 and z: return K
    a = (math.degrees(phi) - blick + 180) % 360 - 180
    vorn = abs(a) < 62; x = 20.5 * math.radians(a) if blick else x; u = abs(x)
    if not vorn: return glockenmetall(metall, y, h, s)
    # Gesicht
    braue = 27 + (18 - u) * .46
    if 3.2 < u < 18 and braue - 1.3 < y < braue - .3 : return LILA4 if y > 26.2 else None or DB
    auge = 3.2 < u < 17.6 and braue - .3 <= y and ((u - 10.4) / 7.6) ** 2 + ((y - 35.4) / 6.4) ** 2 < 1.0
    if 3.2 < u < 18 and braue - .3 <= y < braue + 2.6: return K
    if auge:
        ex, ey = (u - 10.3), (y - 35.8); e = math.hypot(ex / 5.4, ey / 3.7)
        if e < 1 and y > braue + 2.4 + lid * 6:
            px = x - (10.3 if x > 0 else -10.3)
            if math.hypot(px + .9, ey + 1.0) < .85: return WEISS
            i = math.hypot(px / 2.5, ey / 2.3)
            return (AH if glut > .6 else AG) if i < .8 else (AG if glut > .6 else AL) if i < 1.25 else (AL if glut > .75 else AR) if e < .82 else AD
        return K
    mh = 1.9 + 2.2 * offen; my = 40.6
    m = math.hypot(x / (4.6 + offen * .8), (y - my) / mh)
    if m < 1.0:
        if m > .78 and offen > .2: return WEIN
        if y < my - mh * .25 and u < 3.4: return WEISS
        return WEIN if offen < .3 else (ROT if y > my + mh * .35 and u < 2.6 else K)
    if m < 1.32 and y > my - 1.5: return DB if y > my else BRAUN
    return glockenmetall(metall, y, h, s)
def glockenmetall(x, y, h, s):  # Licht steht fest im Raum, wandert also beim Schwingen über das Metall
    n = x / h + .46 + s * 2.2; k = (y - 21) * .012
    if 25.6 < y < 26.8: return CREME if abs(n) < .16 else GELB if n < 1.0 else GOLD
    if 26.8 <= y < 28: return BRAUN if n < 1.0 else DB
    if 11.9 < y < 12.9: return K
    if 15 < y < 16: return BRAUN if n < 1 else DB
    a = abs(n + k) if n + k > 0 else abs(n + k) * 2.1
    if a < .09 and (16 < y < 25 or 13 < y < 15): return WEISS
    if a < .2 and y < 25: return CREME
    if a < .36: return GELB
    if a < .88: return GOLD
    if a < 1.14: return ORANGE
    if a < 1.32: return BRAUN
    return DB
def spule(b, o):  # die beiden Spulen links und rechts samt Querträger, sie stehen still
    for y in range(26, 44):
        for x in range(8, 56):
            if 27 <= y <= 31 or 38 <= y <= 42: setz(b, x, y, K if y in (27, 31, 38, 42) else BL3 if y > 29 and y < 38 or y > 40 else BL2)
    for x, y, c in pix(o):
        if 23 <= y <= 45 and (x <= 11 or x >= 52) and c not in (GOLD, GELB, ORANGE, BRAUN, DB): setz(b, x, y, c)
def glocke(o, t, n, breite=88, hoehe=72, voll=10, ox=12, oy=5, blick=0, klang=True):
    w = 2 * math.pi * t / n; grad = voll * math.sin(w); rel = 46 * math.sin(w - 1.0) ; rel = max(-30, min(30, rel)); kl = math.radians(rel) + math.radians(grad)
    e = neu(breite, hoehe); m = neu(64, 64); spule(m, o); e.paste(m, (ox, oy))
    schlag = []                                                               # Zeit seit dem letzten Anschlag je Seite
    for seite in (1, -1):
        ta = next(k for k in range(n) if seite * 46 * math.sin(2 * math.pi * k / n - 1.0) >= 30 and seite * 46 * math.sin(2 * math.pi * (k - 1) / n - 1.0) < 30); schlag.append(((t - ta) % n, seite))
    nah = min(schlag)[0]; offen = max(0, 1 - nah / 8) ** 1.3 if nah < 8 else 0; glut = max(0, 1 - nah / 10)
    zitter = math.sin(nah * 2.4) * 1.1 * math.exp(-nah / 2.4); grad += zitter
    r = math.radians(grad); co, si = math.cos(r), math.sin(r); px, py = 32 + ox, 9 + oy; lid = 0
    def raum(x, y): dx, dy = x - px, y - py; return dx * co + dy * si, -dx * si + dy * co + 9
    def maske(f):                                                             # 3x3 Proben je Bildpunkt, die häufigste Farbe gewinnt
        s = neu(breite, hoehe)
        for y in range(hoehe):
            for x in range(breite):
                z = Counter(f(*raum(x + i, y + j)) for i in (-.33, 0, .33) for j in (-.33, 0, .33)); c, k = z.most_common(1)[0]
                if c is None and k < 5: c = z.most_common(2)[1][0]
                if c: s.putpixel((x, y), c)
        return s
    schale = maske(lambda x, y: (None if y < 48 or math.hypot(x / 27.6, (y - 49) / 6.2) > 1 else K if math.hypot(x / 27.6, (y - 49) / 6.2) > .93 else (K2 if y < 52.3 or abs(x) < 17 else F("#5c3550"))))
    e = leg(e, kontur(schale))
    q = neu(breite, hoehe); ax, ay = px - 21 * si, py + 21 * co; bx, by = ax - 27.5 * math.sin(kl), ay + 27.5 * math.cos(kl)
    linie(q, round(ax), round(ay), round(bx), round(by), BRAUN, 2)
    for y in range(hoehe):
        for x in range(breite):
            d = math.hypot(x - bx, y - by)
            if d <= 6.4: l = math.hypot(x - bx + 2.3, y - by + 2.5); setz(q, x, y, WEISS if l < 1.1 else CREME if l < 2 else GELB if l < 3.2 else GOLD if l < 5.2 else ORANGE if l < 7.2 else BRAUN)
    e = leg(e, kontur(q)); koerper = maske(lambda x, y: glockenfarbe(x, y, grad, offen, glut, lid, blick)); e = leg(e, kontur(koerper))
    for k, seite in schlag:                                                   # Klang: volle Bögen, die nach außen laufen und dünner werden
        if k < 11 and klang:
            for ring in (0, 1):
                j = k - ring * 3
                if 0 <= j < 8:
                    rad = 31 + j * 1.7 - ring * 1.5; weite = 30 - j * 1.6; f = (WEISS, GELB, GELB, GOLD, GOLD, ORANGE, BRAUN, BRAUN)[j]
                    for a10 in range(int(-weite * 4), int(weite * 4)):
                        a = math.radians(a10 / 4 - 8)
                        for dick in range(2 if j < 4 else 1):
                            x, y = px - seite * (rad + dick) * math.cos(a), py + 27 + (rad + dick) * math.sin(a)
                            if not hol(e, int(round(x)), int(round(y)))[3]: setz(e, round(x), round(y), f)
        if k < 4: stern(e, round(bx + (6 if bx > ax else -6)), round(by - 3), (3, 3, 2, 1)[k])
    return e

def korb(e, t, n, stoss, oy, farbe=None):  # Korb voller einzelner Bälle; stoss = Bild, in dem die Maschine schießt
    zf = random.Random(7)
    plaetze = [(32, 1.5, 0), (22, 4, 1), (42, 4, 1), (17, 11, 2), (47, 11, 2), (27, 11, 2), (37, 11, 2)]
    for i, (x, y, reihe) in enumerate(plaetze):
        start = stoss + reihe * -.0 + (i * 5 % 4) * .5; dauer = 7 + (3 - reihe); k = (t - start) % n
        h = (5.5 - reihe * 1.2) * 4 * (k / dauer) * (1 - k / dauer) if k < dauer else (1.3 * 4 * ((k - dauer) / 4) * (1 - (k - dauer) / 4) if k < dauer + 4 else 0)
        dreh_ = i * 1.3 + (weich(min(1, k / dauer)) * (1.2 if i % 2 else -1.2)); dreh_end = i * 1.3
        w = dreh_ if k < n else dreh_end; w += (0 if k < dauer else 0)
        s = weich(max(0, (k - dauer - 4) / max(1, n - dauer - 4))) ; w -= (1.2 if i % 2 else -1.2) * s         # rollt langsam zurück, damit die Schleife schließt
        ball(e, x, y + oy - h, 4.9, w)
    return e
