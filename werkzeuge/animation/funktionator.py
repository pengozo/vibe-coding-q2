"""Ziffern, Kreiszahlen und Zahlenplatten des Funktionators als Pixelgrafik (#117). Aufruf: python3 -W ignore werkzeuge/animation/funktionator.py [Vorschau.png]"""
import portraets as P
from portraets import *
def flaeche(b, h): P.B, P.H = b, h; P.Y, P.X = np.mgrid[0:h, 0:b].astype(float); P.X += .5; P.Y += .5; globals().update(X=P.X, Y=P.Y, B=b, H=h); return P.Bild()
ALLE = {}
def fertig(name, b): ALLE[name] = Image.fromarray(b.a, "RGBA")
KLEIN = {1: ".#. ##. .#. .#. .#. ###", 2: "### ..# ..# ### #.. ###", 3: "### ..# .## ..# ..# ###", 4: "#.# #.# #.# ### ..# ..#", 5: "### #.. ### ..# ..# ###", 6: "### #.. ### #.# #.# ###", 7: "### ..# ..# .#. .#. .#.", 8: "### #.# ### #.# #.# ###", 9: "### #.# #.# ### ..# ###"}
GROSS = {1: "..#.. .##.. ..#.. ..#.. ..#.. ..#.. .###.", 2: ".###. #...# ....# ..##. .#... #.... #####", 3: "####. ....# ....# .###. ....# ....# ####.", 4: "#..#. #..#. #..#. ##### ...#. ...#. ...#.", 5: "##### #.... ####. ....# ....# #...# .###.", 6: ".###. #.... #.... ####. #...# #...# .###."}
def schreibe(b, muster, x0, y0, c):
    for y, z in enumerate(muster.split()):
        for x, q in enumerate(z):
            if q == "#": b.p(x0 + x, y0 + y, c)
for n in range(1, 10):  # Ziffer: glühende rote Kugel mit heller Scheibe
    b = flaeche(16, 16); b.form(oval(8, 8, 6.9), GLUTR[:4], kugel(8, 8, 7.4) * .85 + .12, 1); b.leg(oval(8, 8, 4.9), CREME, 0); b.leg(oval(8, 8, 4.9) & (Y > 11), F("#f3d9b0"), 0); b.p(3, 3, F("#ffca43"), 2, 1); b.p(3, 4, F("#ffca43"))
    schreibe(b, KLEIN[n], 7 if n != 1 else 6, 5, F("#712943")); fertig("ziffer-%d" % n, b)
for n in range(1, 7):  # Zahl im Kreis (Phase 3), größer, mit goldenem Rand
    b = flaeche(24, 24); b.form(oval(12, 12, 10.6), MESSING, kugel(12, 12, 11) * .9 + .1, 1); b.form(oval(12, 12, 8.4), GLUTR[:4], kugel(12, 12, 9) * .8 + .15, 1); b.leg(oval(12, 12, 6.3), CREME, 0)
    schreibe(b, GROSS[n], 10, 9, F("#712943")); fertig("kreiszahl-%d" % n, b)
for n, (r, licht) in enumerate(((GRUEN, .0), (R("#5a3a10", "#9c6a1e", "#d89a2e", "#ffca43", "#ffeb7b", "#fff8d8"), .2))):  # Platte zum Einsetzen: Tafel mit Messingrahmen; 1 leuchtet
    b = flaeche(40, 30); b.form(kasten(1, 1, 39, 29, 5), MESSING, .95 - (X + Y) / 90, 1); b.form(kasten(4, 4, 36, 26, 3), r, .42 + licht - (X + Y) / 260, 1); b.linie([(7, 23), (15, 23)], F("#88dfae", 150) if not n else WEISS, 1)
    for x, y in ((4, 4), (36, 4), (4, 26), (36, 26)): b.form(oval(x, y, 1.8), MESSING, kugel(x, y, 2) + .2, 1)
    fertig("wahlplatte-%d" % n, b)
if __name__ == "__main__":
    for n, i in ALLE.items(): i.save(G + "kampf/" + n + ".png", optimize=True)
    if len(sys.argv) > 1:
        v = Image.new("RGB", (1100, 340), (94, 80, 98)); x = y = zh = 4
        for i in ALLE.values():
            g = i.resize((i.width * 5, i.height * 5), 0)
            if x + g.width > 1100: x, y, zh = 4, y + zh + 4, 0
            v.paste(g, (x, y), g); x += g.width + 6; zh = max(zh, g.height)
        v.save(sys.argv[1])
