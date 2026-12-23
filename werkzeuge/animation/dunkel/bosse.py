from verfall import *
import verfall as V
from PIL import ImageDraw
# ---------- vier verfallene Porträts ----------
P.MESSING = R("#1f2a2c", "#3a3a30", "#5c4a30", "#7a5c34", "#5f7a5a", "#5d9a80", "#7fbf9c", "#b4dcb4", "#eaf5d0")  # Grünspan
P.STAHLR = R("#2a2430", "#43333a", "#64443c", "#8a5a40", "#a58468", "#c4b092", "#e6dcc0")  # Rost
P.BLAU = R("#141a2c", "#1c2838", "#26404a", "#345a5e", "#4a7672", "#7fa894", "#c0d8b8")
P.NACHT = R("#15131f", "#201e30", "#302c42", "#463f55", "#665a6c", "#93849a")
P.ZIEGEL = R("#2a1a26", "#3d2630", "#57343a", "#704844", "#8e6656", "#b09078")
P.BALL = R("#23301e", "#3f4a22", "#62662c", "#8a8440", "#b3a860", "#d8d090")
P.GLUTR = R("#1f3318", "#3c6a1c", "#76b524", "#b6f23c", "#e8ff7a", "#fffff0")
P.GRUEN = R("#0a1218", "#101f24", "#17302f", "#23453c", "#3a6a50", "#5f9a6a", "#a8dc90")
def altern(name, seed, loecher, risse, moosig, totesauge):
    flaeche(128, 104); e = bild(getattr(P, name)()); z = random.Random(seed)
    for pts in loecher:  # herausgebrochene Stücke
        W_.flaeche(128, 104); m = vieleck(*pts); m2 = vieleck(*[(sum(p[0] for p in pts) / len(pts) + (x - sum(p[0] for p in pts) / len(pts)) * 1.12, sum(p[1] for p in pts) / len(pts) + (y - sum(p[1] for p in pts) / len(pts)) * 1.12) for x, y in pts])
        a = np.array(e); a[m2 & (a[..., 3] > 0)] = K; i_ = m & (a[..., 3] > 0); a[i_] = F("#0d0b16")
        dick = i_ & ~(np.roll(i_, -3, 0) & np.roll(i_, -3, 1)); a[dick] = F("#4a3d42"); a[i_ & ~(np.roll(i_, -1, 0) & np.roll(i_, -1, 1))] = F("#7c6a60")  # Bruchkante
        ys, xs = np.nonzero(i_ & ~dick)
        for k in range(0, len(ys), max(1, len(ys) // 5)): a[ys[k], xs[k]] = F("#2f5a1c")
        e = Image.fromarray(a, "RGBA")
    if totesauge:
        cx, cy = totesauge
        for y in range(104):
            for x in range(128):
                c = hol(e, x, y)
                if abs(x - cx) < 17 and abs(y - cy) < 12 and c in P.GLUTR + P.GRUEN[4:] + [WEISS, MINT] and c != K: setz(e, x, y, P.GLUTR[0] if z.random() < .8 else P.GLUTR[1])
        setz(e, cx, cy + 2, GIFT2); setz(e, cx + 1, cy + 2, GIFT2); setz(e, cx, cy + 3, GIFT3); setz(e, cx + 1, cy + 3, GIFT3)
    for x, y, l, w in risse:
        b = neu(128, 104); V.zr.seed(seed * 7 + x); riss(b, x, y, l, w, 2, None)
        for X_, Y_, c in pix(b):
            if hol(e, X_, Y_)[3]: setz(e, X_, Y_, K)
    for x0, x1, y0 in moosig:  # Moos setzt sich oben ab und hängt herunter
        for x in range(x0, x1):
            t = next((y for y in range(y0, 104) if hol(e, x, y)[3] and hol(e, x, y) != K), None)
            if t is None or t > y0 + 26: continue
            for k in range(int(2 + 3 * abs(math.sin(x * .7 + seed)) + (z.random() < .18) * z.randint(4, 12))): setz(e, x, t + k, (MOOS, MOOS2, MOOS3)[min(2, k // 2)])
    for _ in range(5):
        x, y = z.randint(20, 108), z.randint(50, 88); [setz(e, x, y + k, GIFT3 if k < 5 else GIFT2) for k in range(z.randint(3, 7)) if hol(e, x, y + k)[3]]
    return e
PORT = {
 "schulglocke": altern("schulglocke", 1, [[(80, 26), (92, 30), (96, 42), (86, 40), (78, 34)], [(108, 86), (125, 86), (125, 98), (114, 98), (111, 93)]], [(84, 38, 40, 1.9), (30, 88, 26, -1.2)], [(44, 84, 0), (6, 60, 86), (4, 24, 44)], None),
 "ballmaschine": altern("ballmaschine", 2, [[(92, 76), (108, 72), (112, 100), (98, 104), (90, 90)]], [(24, 42, 40, 1.3), (96, 76, 26, -2)], [(18, 60, 18), (1, 20, 44), (30, 98, 1)], (85, 60)),
 "turmuhr": altern("turmuhr", 3, [[(64, 16), (84, 20), (92, 30), (78, 32), (66, 26)], [(112, 34), (126, 34), (126, 58), (116, 50)]], [(76, 30, 50, 1.4), (30, 80, 30, -.4)], [(2, 34, 6), (30, 64, 8), (96, 126, 6)], None),
 "funktionator": altern("funktionator", 4, [[(74, 2), (88, 10), (92, 24), (80, 22), (72, 12)], [(30, 90), (44, 88), (48, 104), (30, 104)]], [(88, 36, 44, 2.6), (40, 70, 20, 1)], [(30, 62, 0), (80, 122, 62), (0, 30, 62)], (75, 49)),
}
b = Image.new("RGB", (1300, 1060), (30, 34, 44))
for k, (n, i) in enumerate(PORT.items()): i.save(Z + "p-" + n + ".png"); g = i.resize((640, 520), 0); b.paste(g, (k % 2 * 650, k // 2 * 530), g)
b.save(Z + "bosse.png")

# ---------- Endboss: Die Schule selbst (640 x 288, liegt über dem Raum) ----------
def schule():
    W, HH = 640, 288; b = flaeche(W, HH); zz = random.Random(12); X, Y = P.X, P.Y
    kante = 150 + 5 * np.sin(X / 23) + 4 * np.sin(X / 9 + 1) + 10 * np.clip((np.abs(X - 320) - 210) / 110, 0, 1); wand = Y < kante
    st = R("#1d1524", "#2b1e2e", "#3c2836", "#50343e", "#684644", "#84604e"); licht = .5 - .3 * np.abs(X - 320) / 320 - .15 * (Y / 150) + .06 * np.sin(X / 7) * np.sin(Y / 11)
    b.form(wand, st, licht); r = ((Y // 8).astype(int))
    b.leg(wand & ((Y % 8 < 1) | (((X + (r % 2) * 9) % 18) < 1)), st[0], 0)
    for _ in range(150):  # einzelne Ziegel heller oder dunkler
        j = zz.randint(0, 19); i = zz.randint(0, 35); x0 = i * 18 - (j % 2) * 9; m = kasten(x0 + 1, j * 8 + 1, x0 + 18, j * 8 + 8) & wand; b.leg(m, st[zz.choice((1, 3, 4))], 0)
    for cx, cy, rx, ry, s in ((70, 40, 54, 26, 1), (560, 66, 60, 30, 2), (322, 86, 70, 12, 3), (110, 118, 40, 16, 4), (500, 124, 34, 14, 5)):  # Reste vom Putz
        m = vieleck(*zacken(cx, cy, rx, ry, 17, .18, s)) & wand; b.form(m, R("#3a3442", "#4a4450", "#5c565e", "#726a6c"), .75 - .4 * np.abs(X - 320) / 320 - (Y - cy) / 160)
    # Rachen: Doppeltür, Spinde als Zähne
    maul = vieleck((196, 158), (204, 116), (236, 102), (320, 98), (404, 102), (436, 116), (444, 158), (420, 190), (320, 200), (220, 190)); b.leg(maul, F("#57343a"), 4); b.leg(maul, F("#0d0914"), 2)
    d = np.hypot((X - 320) / 118, (Y - 150) / 50); b.leg(maul & (d < .86), F("#1c1026"), 0); b.leg(maul & (d < .62), F("#2e1638"), 0); b.leg(maul & (d < .36), F("#4a2258"), 0); b.leg(maul & (d < .15), F("#7a3f86"), 0)
    for k in range(4): b.leg(maul & (np.abs(d - (.3 + k * .17)) < .012), F("#0d0914"), 0)
    sp = R("#141d28", "#1e303c", "#2a4650", "#3a6066", "#588280"); rost = R("#3a2224", "#6a3a28", "#98562e")
    def zahn(x, y, w, h, oben):
        p = ((x, y), (x + w, y), (x + w, y + h * .72), (x + w / 2, y + h), (x, y + h * .72)) if oben else ((x, y), (x + w / 2, y - h), (x + w, y), (x + w, y + 12), (x, y + 12)); p = p if oben else ((x, y - h * .72), (x + w / 2, y - h), (x + w, y - h * .72), (x + w, y + 8), (x, y + 8))
        m = vieleck(*p); b.form(m, sp, .95 - (X - x) / w * .7, 2)
        for q in range(3): b.leg(kasten(x + 5, (y + 7 if oben else y - h * .5) + q * 4, x + w - 5, (y + 8.6 if oben else y - h * .5 + 1.6) + q * 4), K, 0)
        gy = y + h * .5 if oben else y - 3; b.leg(kasten(x + w - 7, gy, x + w - 4, gy + 6), F("#98762e"), 1)
        for _ in range(16): qx, qy = zz.uniform(x, x + w), zz.uniform(y - (0 if oben else h), y + (h if oben else 6)); b.leg(oval(qx, qy, 1.4, 1.2) & m, rost[zz.randrange(3)], 0)
    for k, h in enumerate((30, 40, 46, 38, 48, 40, 44, 32)): x = 212 + k * 27.4; zahn(x, 116 - 14 * math.sin((k + .5) / 8 * math.pi), 25, h, True)
    for k, h in enumerate((22, 30, 24, 0, 0, 26, 32, 22)):
        if h: zahn(224 + k * 24.6, 184 + 8 * math.sin((k + .5) / 8 * math.pi), 22, h, False)
    # Zunge: Flurteppich, rollt in den Raum
    zu = [(320, 158), (318, 190), (326, 214), (316, 238), (330, 258)]
    for (x0, y0), (x1, y1) in zip(zu, zu[1:]): pass
    mitte = 320 + 9 * np.sin((Y - 158) / 17) * np.clip((Y - 158) / 40, 0, 1); br = 20 + 9 * np.sin(np.clip((Y - 150) / 90, 0, 1) * 1.6) - 26 * np.clip((Y - 246) / 16, 0, 1) ** 2; m = (np.abs(X - mitte) < br) & (Y > 152) & (Y < 262)
    b.form(m, R("#3c1c44", "#5a2c62", "#7a3f86", "#a25cb0"), .62 - (X - mitte) / 70 + .16 * np.sin(Y / 5), 2); b.leg(m & (np.abs(np.abs(X - mitte) - br + 5) < 1.2), F("#c08a3a"), 0); b.leg(m & (np.abs(X - mitte) < 1.2), F("#3c1c44"), 0)
    # Augen: Bogenfenster mit glühender Iris, Bretter als Brauen
    for s in (-1, 1):
        cx, cy = 320 + s * 126, 62; rahmen = (oval(cx, cy - 6, 58, 40) & (Y < cy)) | kasten(cx - 58, cy - 7, cx + 58, cy + 32); innen = (oval(cx, cy - 5, 50, 33) & (Y < cy)) | kasten(cx - 50, cy - 6, cx + 50, cy + 25)
        b.form(rahmen, R("#241a28", "#3c2a30", "#5c4038", "#7c5a44"), .85 - (Y - 20) / 90 - .15 * s * (X - cx) / 58, 2); b.leg(innen, F("#0c1410"), 2)
        px, py = cx - s * 8, cy + 5; q = np.hypot((X - px) / 1.25, Y - py) / 40; gl = R("#12240f", "#1f4016", "#3a701c", "#6fae24", "#b6f23c", "#e8ff7a", "#fffff0"); rr = ((X.astype(int) + Y.astype(int)) % 2) * .035
        b.leg(innen, stufen(gl, 1.02 - q + rr), 0); b.leg(oval(px, py, 6.5, 22) & innen, K, 0); b.leg(oval(px, py, 3, 14) & innen, F("#1f4016"), 0); b.leg(oval(px - 11, py - 11, 4.5, 3.5) & innen, WEISS, 0)
        for w in range(9): a = w * .7; b.linie([(px + 14 * math.cos(a), py + 12 * math.sin(a)), (px + 30 * math.cos(a + .1), py + 23 * math.sin(a + .1))], F("#3a701c"), 1) if (abs(px + 30 * math.cos(a) - cx) < 46 and -28 < py + 23 * math.sin(a) - cy < 22) else None
        for vx in (cx - 17, cx + 17): b.leg(kasten(vx - 1.6, cy - 38, vx + 1.6, cy + 26) & innen, F("#3c2a30"), 1, innen)
        b.leg(kasten(cx - 50, cy - 8, cx + 50, cy - 5) & innen, F("#3c2a30"), 1, innen)
        for gx, gy in ((cx + s * 38, cy + 14), (cx - s * 34, cy - 20)): b.leg(vieleck((gx - 8, gy - 6), (gx + 4, gy - 9), (gx + 9, gy + 5), (gx - 3, gy + 8)) & innen, F("#0c0a14"), 1, innen)  # zersprungene Scheiben
        for (x0, y0, x1, y1, dd) in ((66, -46, -60, -14, 15), (70, -30, 34, -21, 8)):  # Brauen
            x0, x1 = cx + s * x0, cx + s * x1; m = strecke(x0, y0 + cy, x1, y1 + cy) < dd / 2 + .5; b.form(m, R("#2a1c22", "#452e2c", "#684636", "#8a6446", "#a8835c"), .8 - ((Y - cy) - np.interp(X * s, sorted((x0 * s, x1 * s)), [y1, y0] if x0 * s > x1 * s else [y0, y1])) / dd - .1, 2)
            for t in (.12, .88): b.leg(oval(x0 + (x1 - x0) * t, y0 + cy + (y1 - y0) * t, 1.7), EIS2, 1)
        for k in range(3): tx = cx - s * (30 - 26 * k); l = zz.randint(10, 30); b.leg(kasten(tx, cy + 34, tx + 3, cy + 34 + l) & ~maul, GIFT3, 0); b.leg(oval(tx + 1.5, cy + 35 + l, 2.6, 3.4) & ~maul, GIFT2, 0)
    # Uhr als drittes Auge
    b.form(oval(320, 36, 27), R("#2a2020", "#4a3626", "#75562e", "#a5803c", "#d4b05c"), kugel(320, 36, 30) + .1, 2); b.leg(oval(320, 36, 21), F("#b9b48e"), 1); b.leg(oval(322, 38, 18), F("#8f8c70"), 0); b.leg(oval(319, 35, 18), F("#b9b48e"), 0)
    for k in range(12): a = k * math.pi / 6; b.leg(oval(320 + 17 * math.cos(a), 36 + 17 * math.sin(a), 1.5 if k % 3 == 0 else .9), K, 0)
    b.linie([(320, 36), (311, 22)], K, 2.4); b.linie([(320, 36), (320, 25)], K, 3.4); b.leg(oval(320, 36, 5), GIFT2, 1); b.leg(oval(320, 36, 1.6, 4), K, 0); e = bild(b)
    # Schild
    A = {"K": "1001 1010 1100 1010 1001", "E": "111 100 110 100 111", "I": "1 1 1 1 1", "N": "1001 1101 1011 1001 1001", "S": "0111 1000 0110 0001 1110", "C": "0111 1000 1000 1000 0111", "H": "1001 1001 1111 1001 1001", "U": "1001 1001 1001 1001 0110", "L": "100 100 100 100 111", " ": "00 00 00 00 00"}
    s = Image.new("RGBA", (170, 24)); dz = ImageDraw.Draw(s); dz.rectangle((0, 2, 169, 21), fill=K); dz.rectangle((2, 4, 167, 19), fill=F("#1f4a48")); dz.rectangle((2, 4, 167, 5), fill=F("#33706a")); x = 13
    for n, c in enumerate("KEIN SCHULSCHLUSS"):
        dy = 2 if n in (6, 13) else 0
        for j, z in enumerate(A[c].split()):
            for i, v in enumerate(z):
                if v == "1": dz.rectangle((x + i * 2, 7 + dy + j * 2, x + i * 2 + 1, 8 + dy + j * 2), fill=F("#e6dcc0") if n != 9 else F("#56786e"))
        x += (len(A[c].split()[0]) + 1) * 2
    s = s.rotate(-2.5, Image.NEAREST, expand=True); e = leg(e, s, 235, 72)
    # Ranken-Arme mit Dornen
    def arm(pts, d0, seed):
        nonlocal e
        n = 90; z = random.Random(seed); P_ = []
        for t in range(n + 1):
            u = t / n * (len(pts) - 1); i = min(len(pts) - 2, int(u)); f = u - i; p0, p1, p2, p3 = (pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(len(pts) - 1, i + 2)])
            P_.append(tuple(.5 * (2 * p1[a] + (p2[a] - p0[a]) * f + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * f * f + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * f ** 3) for a in (0, 1)))
        q = flaeche(W, HH); X, Y = P.X, P.Y; ra = R("#17241c", "#24382a", "#36542f", "#527838", "#7ea24a")
        q.leg(sum((oval(x, y + 10, d0 * (1 - t / n * .8) + 1, d0 * .5) for t, (x, y) in enumerate(P_) if t % 3 == 0 and y > 150), np.zeros((HH, W), bool)) > 0, F("#0a0814", 110), 0)
        for t, (x, y) in enumerate(P_):
            r_ = d0 * (1 - t / n * .82) + 1.5
            if t % 9 == 4 and t > 14: s_ = 1 if (t // 9) % 2 else -1; dx, dy = P_[min(n, t + 1)][0] - P_[t - 1][0], P_[min(n, t + 1)][1] - P_[t - 1][1]; l = math.hypot(dx, dy) + 1e-6; nx, ny = -dy / l * s_, dx / l * s_; q.leg(vieleck((x + dx / l * 4, y + dy / l * 4), (x - dx / l * 4, y - dy / l * 4), (x + nx * (r_ + 8), y + ny * (r_ + 8))), F("#c4b092"), 1)
        nah = np.full((HH, W), 9.); li = np.zeros((HH, W))
        for t, (x, y) in enumerate(P_): r_ = d0 * (1 - t / n * .82) + 1.5; d_ = np.hypot(X - x, Y - y) / r_; m = d_ < nah; nah[m] = d_[m]; li[m] = kugel(x, y, r_ * 1.12)[m]
        voll = nah <= 1
        q.form(voll, ra, li, 2)
        for t in range(3, n, 7): x, y = P_[t]; r_ = d0 * (1 - t / n * .82); q.leg(oval(x + r_ * .3, y + r_ * .25, max(1, r_ * .24)), GIFT3 if t % 2 else MOOS3, 0)
        e = leg(e, bild(q))
    arm([(8, 40), (60, 128), (40, 196), (110, 226), (150, 190), (196, 214)], 17, 1); arm([(632, 30), (588, 120), (612, 200), (540, 236), (486, 200), (452, 226)], 17, 2)
    arm([(150, 128), (120, 168), (170, 186)], 7, 3); arm([(500, 120), (530, 160), (484, 178)], 7, 4)
    e = leg(e, T["ranken-2"], 40, 0); e = leg(e, T["ranken-0"], 268, -6) if False else e; e = leg(e, T["ranken-2"], 500, 0); e = leg(e, T["ranken-1"], 144, 0); e = leg(e, T["ranken-1"], 448, 0)
    e = leg(e, T["stuhl"], 188, 188); return e
e = schule(); e.save(Z + "v-schule.png"); e.resize((1280, 576), 0).save(Z + "schule.png")
