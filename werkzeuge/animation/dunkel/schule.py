"""Endgegner des Dark Mode (#113): Die Schule selbst. Das Gesicht liegt auf den oberen drei Reihen des Raums (Bildpunkte 0 bis 80), Ranken auf den Seitenwänden.
Einzeln, damit sie sich bewegen: Wand mit Augen und Rachen, obere Zähne, untere Zähne, Zunge."""
from bosse import *
W, HH = 640, 288
def anfang():
    b = flaeche(W, HH); globals().update(X=P.X, Y=P.Y); return b
def rachen(): return vieleck((198, 78), (200, 44), (222, 26), (320, 20), (418, 26), (440, 44), (442, 78), (420, 100), (320, 108), (220, 100))
def gesicht():
    b = anfang(); zz = random.Random(12); X, Y = P.X, P.Y
    kante = 80 + 2.4 * np.sin(X / 13) + 2 * np.sin(X / 5 + 1); wand = Y < kante
    st = R("#1d1524", "#2b1e2e", "#3c2836", "#50343e", "#684644", "#84604e"); b.form(wand, st, .56 - .25 * np.abs(X - 320) / 320 - .2 * (Y / 90) + .06 * np.sin(X / 7) * np.sin(Y / 11)); r = (Y // 8).astype(int)
    b.leg(wand & ((Y % 8 < 1) | (((X + (r % 2) * 9) % 18) < 1)), st[0], 0)
    for _ in range(90): j = zz.randint(0, 9); i = zz.randint(0, 35); x0 = i * 18 - (j % 2) * 9; b.leg(kasten(x0 + 1, j * 8 + 1, x0 + 18, j * 8 + 8) & wand, st[zz.choice((1, 3, 4))], 0)
    for cx, cy, rx, ry, s in ((66, 20, 34, 13, 1), (578, 60, 34, 13, 2), (560, 14, 26, 8, 3), (60, 66, 28, 9, 4)): b.form(vieleck(*zacken(cx, cy, rx, ry, 17, .18, s)) & wand, R("#3a3442", "#4a4450", "#5c565e", "#726a6c"), .75 - .4 * np.abs(X - 320) / 320)
    maul = rachen(); b.leg(maul, F("#57343a"), 4); b.leg(maul, F("#0d0914"), 2); d = np.hypot((X - 320) / 118, (Y - 66) / 44)
    for g, c in ((.86, "#1c1026"), (.62, "#2e1638"), (.36, "#4a2258"), (.15, "#7a3f86")): b.leg(maul & (d < g), F(c), 0)
    for k in range(4): b.leg(maul & (np.abs(d - (.3 + k * .17)) < .014), F("#0d0914"), 0)
    for s in (-1, 1):  # Bogenfenster als Augen
        cx, cy = 320 + s * 196, 46; rahmen = (oval(cx, cy - 4, 58, 38) & (Y < cy)) | kasten(cx - 58, cy - 5, cx + 58, cy + 27); innen = (oval(cx, cy - 3, 50, 31) & (Y < cy)) | kasten(cx - 50, cy - 4, cx + 50, cy + 20)
        b.form(rahmen, R("#241a28", "#3c2a30", "#5c4038", "#7c5a44"), .85 - (Y - 10) / 90 - .15 * s * (X - cx) / 58, 2); b.leg(innen, F("#0c1410"), 2)
        px, py = cx - s * 8, cy + 3; q = np.hypot((X - px) / 1.25, Y - py) / 38; gl = R("#12240f", "#1f4016", "#3a701c", "#6fae24", "#b6f23c", "#e8ff7a", "#fffff0"); rr = ((X.astype(int) + Y.astype(int)) % 2) * .035
        b.leg(innen, stufen(gl, 1.02 - q + rr), 0); b.leg(oval(px, py, 6.5, 20) & innen, K, 0); b.leg(oval(px, py, 3, 12) & innen, F("#1f4016"), 0); b.leg(oval(px - 11, py - 9, 4.5, 3.5) & innen, WEISS, 0)
        for w in range(9):
            a = w * .7
            if abs(px + 30 * math.cos(a) - cx) < 46 and -28 < py + 23 * math.sin(a) - cy < 17: b.linie([(px + 14 * math.cos(a), py + 12 * math.sin(a)), (px + 30 * math.cos(a + .1), py + 23 * math.sin(a + .1))], F("#3a701c"), 1)
        for vx in (cx - 17, cx + 17): b.leg(kasten(vx - 1.6, cy - 36, vx + 1.6, cy + 21) & innen, F("#3c2a30"), 1, innen)
        b.leg(kasten(cx - 50, cy - 6, cx + 50, cy - 3) & innen, F("#3c2a30"), 1, innen)
        for gx, gy in ((cx + s * 38, cy + 10), (cx - s * 34, cy - 18)): b.leg(vieleck((gx - 8, gy - 6), (gx + 4, gy - 9), (gx + 9, gy + 5), (gx - 3, gy + 8)) & innen, F("#0c0a14"), 1, innen)
        for x0, y0, x1, y1, dd in ((66, -38, -60, -10, 14), (70, -24, 34, -17, 8)):  # Bretter als Brauen
            x0, x1 = cx + s * x0, cx + s * x1; m = strecke(x0, y0 + cy, x1, y1 + cy) < dd / 2 + .5; b.form(m, R("#2a1c22", "#452e2c", "#684636", "#8a6446", "#a8835c"), .8 - ((Y - cy) - np.interp(X * s, sorted((x0 * s, x1 * s)), [y1, y0] if x0 * s > x1 * s else [y0, y1])) / dd - .1, 2)
            for t in (.12, .88): b.leg(oval(x0 + (x1 - x0) * t, y0 + cy + (y1 - y0) * t, 1.7), EIS2, 1)
        for k in range(3): tx = cx - s * (30 - 26 * k); l = zz.randint(8, 20); b.leg(kasten(tx, cy + 28, tx + 3, cy + 28 + l) & ~maul, GIFT3, 0); b.leg(oval(tx + 1.5, cy + 29 + l, 2.6, 3.4) & ~maul, GIFT2, 0)
    e = bild(b)
    A = {"K": "1001 1010 1100 1010 1001", "E": "111 100 110 100 111", "I": "1 1 1 1 1", "N": "1001 1101 1011 1001 1001", "S": "0111 1000 0110 0001 1110", "C": "0111 1000 1000 1000 0111", "H": "1001 1001 1111 1001 1001", "U": "1001 1001 1001 1001 0110", "L": "100 100 100 100 111", " ": "00 00 00 00 00"}
    s = Image.new("RGBA", (170, 20)); dz = ImageDraw.Draw(s); dz.rectangle((0, 0, 169, 19), fill=K); dz.rectangle((2, 2, 167, 17), fill=F("#1f4a48")); dz.rectangle((2, 2, 167, 3), fill=F("#33706a")); x = 13
    for n, c in enumerate("KEIN SCHULSCHLUSS"):
        dy = 2 if n in (6, 13) else 0
        for j, z in enumerate(A[c].split()):
            for i, v in enumerate(z):
                if v == "1": dz.rectangle((x + i * 2, 4 + dy + j * 2, x + i * 2 + 1, 5 + dy + j * 2), fill=F("#e6dcc0") if n != 9 else F("#56786e"))
        x += (len(A[c].split()[0]) + 1) * 2
    return leg(e, s.rotate(-1.6, Image.NEAREST, expand=True), 235, 0)
SP = R("#141d28", "#1e303c", "#2a4650", "#3a6066", "#588280"); ROST = R("#3a2224", "#6a3a28", "#98562e")
def zahn(b, x, y, w, h, oben, zz):
    p = ((x, y), (x + w, y), (x + w, y + h * .72), (x + w / 2, y + h), (x, y + h * .72)) if oben else ((x, y - h * .72), (x + w / 2, y - h), (x + w, y - h * .72), (x + w, y + 8), (x, y + 8)); m = vieleck(*p); b.form(m, SP, .95 - (P.X - x) / w * .7, 2)
    for q in range(3): b.leg(kasten(x + 5, (y + 7 if oben else y - h * .5) + q * 4, x + w - 5, (y + 8.6 if oben else y - h * .5 + 1.6) + q * 4), K, 0)
    gy = y + h * .5 if oben else y - 3; b.leg(kasten(x + w - 7, gy, x + w - 4, gy + 6), F("#98762e"), 1)
    for _ in range(16): qx, qy = zz.uniform(x, x + w), zz.uniform(y - (0 if oben else h), y + (h if oben else 6)); b.leg(oval(qx, qy, 1.4, 1.2) & m, ROST[zz.randrange(3)], 0)
def zaehne(oben):
    b = anfang(); zz = random.Random(5 if oben else 9)
    for k, h in enumerate((28, 34, 38, 32, 40, 34, 36, 28) if oben else (18, 24, 20, 0, 0, 22, 26, 18)):
        if h: zahn(b, (212 + k * 27.4) if oben else (224 + k * 24.6), (36 - 14 * math.sin((k + .5) / 8 * math.pi)) if oben else (94 + 6 * math.sin((k + .5) / 8 * math.pi)), 25 if oben else 22, h, oben, zz)
    return bild(b)
def zunge():
    b = flaeche(48, 264); X, Y = P.X, P.Y; mitte = 24 + 2.4 * np.sin(Y / 17); br = 17 + 3.4 * np.sin(np.clip(Y / 264, 0, 1) * 2.6) - 20 * np.clip((Y - 244) / 20, 0, 1) ** 2; m = (np.abs(X - mitte) < br) & (Y < 262)
    b.form(m, R("#3c1c44", "#5a2c62", "#7a3f86", "#a25cb0", "#c98ad0"), .62 - (X - mitte) / 70 + .16 * np.sin(Y / 5), 2); b.leg(m & (np.abs(np.abs(X - mitte) - br + 5) < 1.2), F("#c08a3a"), 0); b.leg(m & (np.abs(X - mitte) < 1.2), F("#3c1c44"), 0)
    for k in range(12): b.leg(oval(24 + (9 if k % 2 else -9), 14 + k * 19, 2.4, 1.8) & m, F("#e8b0ee"), 0)
    return bild(b)
def ranken_seite():  # Dornenranke auf der linken Seitenwand (rechts gespiegelt)
    n = 110; pts = [(20, -10), (10, 30), (24, 78), (8, 130), (22, 180), (10, 226), (20, 270)]; z = random.Random(3); P_ = []
    for t in range(n + 1):
        u = t / n * (len(pts) - 1); i = min(len(pts) - 2, int(u)); f = u - i; p0, p1, p2, p3 = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(len(pts) - 1, i + 2)]
        P_.append(tuple(.5 * (2 * p1[a] + (p2[a] - p0[a]) * f + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * f * f + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * f ** 3) for a in (0, 1)))
    q = flaeche(40, 288); X, Y = P.X, P.Y; ra = R("#17241c", "#24382a", "#36542f", "#527838", "#7ea24a"); rad = lambda t: 9 * (1 - t / n * .7) + 1.5
    for t, (x, y) in enumerate(P_):
        if t % 9 == 4: s_ = 1 if (t // 9) % 2 else -1; q.leg(vieleck((x, y - 4), (x, y + 4), (x + s_ * (rad(t) + 7), y + 1)), F("#c4b092"), 1)
    nah = np.full((288, 40), 9.); li = np.zeros((288, 40))
    for t, (x, y) in enumerate(P_): r_ = rad(t); d_ = np.hypot(X - x, Y - y) / r_; m = d_ < nah; nah[m] = d_[m]; li[m] = kugel(x, y, r_ * 1.12)[m]
    q.form(nah <= 1, ra, li, 2)
    for t in range(3, n, 7): x, y = P_[t]; q.leg(oval(x + rad(t) * .3, y + rad(t) * .25, max(1, rad(t) * .24)), GIFT3 if t % 2 else MOOS3, 0)
    return bild(q)
if __name__ == "__main__":
    e = Image.new("RGBA", (640, 288), (70, 66, 74, 255))
    for i, x, y in ((gesicht(), 0, 0), (zaehne(True), 0, 0), (zaehne(False), 0, 0), (ranken_seite(), 0, 0), (ranken_seite().transpose(Image.FLIP_LEFT_RIGHT), 600, 0)): e = leg(e, i, x, y)
    e.resize((1280, 576), 0).save(sys.argv[1]); zunge().resize((96, 528), 0).save(sys.argv[1].replace(".png", "-zunge.png"))
