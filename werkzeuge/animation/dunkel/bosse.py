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
for k, (n, i) in enumerate(PORT.items() if __name__ == "__main__" else ()): i.save(Z + "p-" + n + ".png"); g = i.resize((640, 520), 0); b.paste(g, (k % 2 * 650, k // 2 * 530), g)
if __name__ == "__main__": b.save(Z + "bosse.png")
