"""Angriffe und Klappe der Turmuhr als Pixelgrafik (#116). Aufruf: python3 -W ignore werkzeuge/animation/turmuhr.py [Vorschau.png]"""
import portraets as P
from portraets import *
def flaeche(b, h): P.B, P.H = b, h; P.Y, P.X = np.mgrid[0:h, 0:b].astype(float); P.X += .5; P.Y += .5; globals().update(X=P.X, Y=P.Y, B=b, H=h); return P.Bild()
ALLE = {}
def fertig(name, b): ALLE[name] = Image.fromarray(b.a, "RGBA")
# Klappe: zwei stählerne Halbplatten mit Nieten, Querbalken und Zahnkante in der Mitte; das Spiel schiebt die Hälften auseinander
EISEN = R("#1c1b34", "#27335b", "#30447a", "#46639a", "#6b8fc0", "#9cc4dc")
b = flaeche(56, 56); d = np.hypot(X - 28, Y - 28); w = np.arctan2(Y - 28, X - 28)
b.form(d < 26.5, EISEN, .46 - .2 * np.cos(w + 2.25) * (d > 20) - .06 * ((Y.astype(int) // 3) % 2), 1); b.leg((d < 21.6) & (d > 20.4), EISEN[0], 0); b.leg((d < 20.4) & (d > 19.4), EISEN[4], 0, (X + Y) < 52)
for k in range(12): a = (k + .5) * math.pi / 6; x, y = 28 + 23.4 * math.cos(a), 28 + 23.4 * math.sin(a); b.form(oval(x, y, 1.7), MESSING, kugel(x, y, 1.8) + .2, 1)
b.form(kasten(3, 24, 53, 32), MESSING, .85 - (Y - 24) / 11, 1, d < 26); b.leg((np.abs(Y - 24.5) < .6) & (d < 26), MESSING[7], 0)
for x in (9, 15, 41, 47): b.form(oval(x, 28, 1.8), EISEN, kugel(x, 28, 2) + .3, 1)
b.leg((np.abs(X - 28 - 1.6 * np.where((Y.astype(int) // 4) % 2, 1, -1)) < .7) & (d < 26), K, 0)
b.form(oval(28, 28, 9), MESSING, kugel(28, 28, 10) + .1, 1); b.leg(oval(28, 28, 6.4), EISEN[1], 1)  # Schloss in der Mitte
b.linie([(25.5, 27), (25.5, 24), (30.5, 24), (30.5, 27)], EISEN[5], 1.2); b.form(kasten(23.6, 26.4, 32.4, 32.6, 1), MESSING, .95 - (Y - 26) / 9, 0); b.leg(kasten(27, 28, 29, 31), K, 0)
fertig("uhr-klappe", b)
# Ring aus Licht um das offene Zifferblatt
b = flaeche(80, 80); d = np.hypot(X - 40, Y - 40); w = np.arctan2(Y - 40, X - 40)
b.form((d < 37.5) & (d > 32.5), MESSING, .82 - .16 * np.cos(w + 2.25) - .1 * np.abs(d - 35), 1)
for k in range(12): a = k * math.pi / 6; b.leg(vieleck(*[(40 + r * math.cos(a + e), 40 + r * math.sin(a + e)) for r, e in ((38.5, -.07), (35, -.09), (31.5, 0), (35, .09), (38.5, .07))]), WEISS if k % 3 == 0 else GELB, 0)
fertig("uhr-ring", b)
# Glocke: hängt gerade (fällt), dann drei Bilder Anschlag
def glocke(neig, kl, breit=1.0, hell=0):
    b = flaeche(40, 40); cx = 20; q = lambda y: cx + neig * (30 - y) / 24
    m = q(Y); hw = (5 + 9 * np.sqrt(np.clip((Y - 9) / 9, 0, 1)) + 3.6 * np.clip((Y - 24) / 8, 0, 1) ** 2) * breit
    b.form(oval(q(6), 6, 3.6) & ~oval(q(6), 6, 1.6), MESSING, kugel(q(6), 6, 4) + .15); b.form(oval(cx + kl, 33.5, 3.2), STAHLR, kugel(cx + kl, 33.5, 3.4) - .2)
    b.form((np.abs(X - m) < hw) & (Y > 9) & (Y < 32), MESSING, np.clip(walze((X - m) / hw) - .12 * np.clip((Y - 22) / 10, 0, 1) + hell, 0, 1)); b.leg((np.abs(X - m) < hw - 1) & (np.abs(Y - 27.5) < .6), MESSING[1], 0); b.leg((np.abs(X - m) < hw - 1) & (np.abs(Y - 14.5) < .6), MESSING[2], 0); return b
fertig("uhr-glocke", glocke(0, 0)); fertig("uhr-glocke-0", glocke(0, 0, 1.18, .2)); fertig("uhr-glocke-1", glocke(4, -5)); fertig("uhr-glocke-2", glocke(-4, 5))
# Aufschlag: Platten springen, Staub (Ellipse 0,9 Kacheln: 116 x 86 Punkte im Spiel)
for n in range(3):
    b = flaeche(76, 60); d = np.hypot((X - 38) / 29, (Y - 30) / 21.6); w = np.arctan2((Y - 30) / 21.6, (X - 38) / 29); z = random.Random(4)
    b.leg(d < 1, F("#ffca43", (190, 140, 90)[n]), 0); b.leg((d < .8 - n * .12) & ((X.astype(int) + Y.astype(int)) % 2 == 0), F("#fff8d8", (230, 170, 100)[n]), 0)
    zack = 1 + .06 * np.sin(w * 13); b.leg((d < zack) & (d > zack - .1), GELB if n < 2 else GOLD, 1)
    for k in range(9): a = k * 2 * math.pi / 9 + .2; r0, r1 = .5, 1.02 + .05 * n; b.linie([(38 + 29 * r0 * math.cos(a), 30 + 21.6 * r0 * math.sin(a)), (38 + 29 * r1 * math.cos(a + .1), 30 + 21.6 * r1 * math.sin(a + .1))], F("#784024"), 1)
    for k in range(12): a = k * math.pi / 6 + .3; r = 1.02 + .06 * n + .04 * (k % 2); x, y = 38 + 29 * r * math.cos(a), 30 + 21.6 * r * math.sin(a) - (3, 5, 3)[n]; b.form(oval(x, y, 2.6 - .5 * n + .4 * (k % 3)), R("#95503d", "#e6ab72", "#fff0c1"), kugel(x, y, 3) + .2, 1)
    fertig("uhr-schlag-%d" % n, b)
# Stundenkugel: glühend rotes Zifferblatt mit hellem Rand, dessen Zeiger läuft (rot, damit es niemand für eine Münze hält)
for n in range(8):
    b = flaeche(20, 20); a = n * math.pi / 4 - math.pi / 2; b.leg(oval(10, 10, 8.4), CREME, 1); b.form(oval(10, 10, 6.8), GLUTR[:4], kugel(10, 10, 7.4) * .75 + .22, 0)
    for k in range(4): b.p(int(10 + 5.4 * math.cos(k * math.pi / 2)), int(10 + 5.4 * math.sin(k * math.pi / 2)), GELB)
    b.linie([(10, 10), (10 + 4.2 * math.cos(a), 10 + 4.2 * math.sin(a))], WEISS, 1.8); b.p(9, 9, K, 2, 2); fertig("uhr-stunde-%d" % n, b)
if __name__ == "__main__":
    for n, i in ALLE.items(): i.save(G + "kampf/" + n + ".png", optimize=True)
    if len(sys.argv) > 1:
        v = Image.new("RGB", (1500, 640), (94, 80, 98)); x = y = zh = 0
        for i in ALLE.values():
            g = i.resize((i.width * 4, i.height * 4), 0)
            if x + g.width > 1500: x, y, zh = 0, y + zh + 4, 0
            v.paste(g, (x, y), g); x += g.width + 4; zh = max(zh, g.height)
        v.save(sys.argv[1])
