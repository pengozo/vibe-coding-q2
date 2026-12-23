"""Alle Bilder des Dark Mode (#113) ins Spiel schreiben: grafik/ki-platzhalter/dunkel/, items/, figuren/ (Figur 7).
Aufruf: python3 -W ignore werkzeuge/animation/dunkel/einbau.py [Vorschau.png]"""
import glob
from schule import *
from untot import untot, hell
D = G + "dunkel/"; os.makedirs(D, exist_ok=True); VOR = []
def sichern(i, pfad, zeigen=True):
    os.makedirs(os.path.dirname(pfad), exist_ok=True)
    if zeigen: VOR.append(i.convert("RGBA"))
    n = i.convert("RGBA"); farben = n.getcolors(256)
    if farben and all(c[3] in (0, 255) for _, c in farben): n = n.quantize(255)  # wenige Farben: Palettenbild, viel kleiner
    n.save(pfad, optimize=True)
seed = lambda n: sum(map(ord, n[:4]))
# 1. Untote Fassungen aller Gegner und ihrer Filme
for p in sorted(glob.glob(G + "gegner/*.png")):
    n = os.path.basename(p)[:-4]; sichern(untot(lade("gegner/" + n), seed(n)), D + "untot-" + n + ".png", not n[-1].isdigit())
FILME = {"vokabelheft": 32, "kolben": 32, "spitzer": 32, "basketball": 34, "beamer": 32}
for n, w in FILME.items():
    f = lade("film/" + n); e = neu(*f.size)
    for x in range(0, f.width, w): e.paste(untot(f.crop((x, 0, x + w, f.height)), seed(n)), (x, 0))
    sichern(e, G + "film/untot-" + n + ".png", False)
# 2. Neue Gegner
for n, i in ALLE.items():
    if n[:4] in ("skel", "spin", "scha", "pilz"): sichern(i, D + n.replace("spind", "lauerer") + ".png")
# 3. Verfall
for n, i in T.items():
    if n not in ("loch", "tisch"): sichern(i, D + "teil-" + n + ".png")
# 4. Endgegner: Porträts, die Schule
for n, i in PORT.items(): sichern(i, D + "portraet-" + n + ".png", False)
ge, zo, zu, zg, ra = gesicht(), zaehne(True), zaehne(False), zunge(), ranken_seite()
for n, i in (("gesicht", ge.crop((0, 0, 640, 118))), ("zaehne-oben", zo.crop((192, 0, 448, 118))), ("zaehne-unten", zu.crop((192, 0, 448, 118))), ("zunge", zg), ("ranke", ra)): sichern(i, D + "schule-" + n + ".png", False)
ganz = leg(leg(ge, zo), zu).crop((60, 0, 580, 116)); po = ganz.resize((256, 57), Image.BOX)
def portrait():  # Büste: das Gesicht als Gebäude, enger zusammengerückt
    e = neu(256, 208); l, r = ge.crop((62, 0, 188, 82)), ge.crop((452, 0, 578, 82)); m = leg(leg(ge, zo), zu).crop((196, 0, 444, 112)); b = flaeche(256, 208)
    b.form(vieleck((14, 60), (70, 26), (128, 4), (186, 26), (242, 60), (242, 208), (14, 208)), R("#1d1524", "#2b1e2e", "#3c2836", "#50343e", "#684644"), .62 - (P.X - 40) / 420 - (P.Y - 60) / 500, 3); b.leg(vieleck((4, 64), (128, 0), (252, 64), (246, 74), (128, 14), (10, 74)), F("#4a2c26"), 2)
    e = bild(b); e = leg(e, l, -2, 44); e = leg(e, r, 132, 44); return leg(e, m, 4, 116).resize((128, 104), Image.BOX)
q = np.array(portrait()); q[..., 3] = np.where(q[..., 3] > 120, 255, 0); q[..., :3] = q[..., :3] // 6 * 6; po = Image.fromarray(q, "RGBA"); po = kontur(po); sichern(po.crop((0, 0, 128, 104)), D + "portraet-schule.png")
# 5. Geschosse und Zeichen
def zeichen(z, farben): z = z.strip("\n").split("\n"); b = neu(max(map(len, z)), len(z)); [setz(b, x, y, F(farben[c])) for y, r in enumerate(z) for x, c in enumerate(r) if c in farben]; return b
KN_ = {"K": "#241c32", "W": "#f7f3d6", "B": "#dedbb4", "S": "#8b8a74"}
sichern(zeichen("""
.KK.........
KWWK....KK..
KWWBK..KWBK.
.KBBBKKBBBWK
..KBBBBBBWBK
.KBBBBBBBSK.
KWBWBKKSSK..
KBSBK..KSBK.
.KKK...KBSK.
........KK..""", KN_), D + "geschoss-knochen.png")
sichern(zeichen("""
...KKKKKK...
..KGGHHGGK..
.KGHK..KHGK.
KGHK....KHGK
KGH......HGK
KGHK....KHGK
.KGHK..KHGK.
..KGGHHGGK..
...KKKKKK...""", {"K": "#1c2c1c", "G": "#5fae2a", "H": "#e8ff7a"}), D + "geschoss-echo.png")
sichern(zeichen("""
...KKKKK...
..KRRRRRK..
.KRWWWWWRK.
KRWWWKWWWRK
KRWWWKWWWRK
KRWWWKKKWRK
KRWWWWWWWRK
KRWWWWWWWRK
.KRWWWWWRK.
..KRRRRRK..
...KKKKK...""", {"K": "#241c32", "R": "#c8323c", "W": "#e6dcc0"}), D + "geschoss-sekunde.png")
sichern(zeichen("""
.KKKKKKKK..
KWWWWWWWWK.
KWSSSSSWWK.
.KWWWWWWWWK
.KWSSSSWWWK
KWWWWWWWWK.
KWSSSWWWK..
KWWWWWWWWK.
.KKKKKKKK..""", {"K": "#241c32", "W": "#d8cc9a", "S": "#7d786f"}), D + "geschoss-papier.png")
# 6. Dunkle Gegenstände (16 x 16)
def ton(b, hell_, mitte, tief, st=.85):
    e = b.copy(); r = [F(c) for c in ("#241c32", tief, mitte, hell_)]
    for x, y, c in pix(b):
        if hell(c) < 60: continue
        u = (hell(c) - 60) / 195 * 2.4 + .5; i = min(2, int(u)); f = min(1, u - i); z = [r[i][k] * (1 - f) + r[i + 1][k] * f for k in range(3)]; e.putpixel((x, y), tuple(int(c[k] * (1 - st) + z[k] * st) // 6 * 6 for k in range(3)) + (c[3],))
    return e
def flecken(b, orte, c, c2):
    e = b.copy()
    for x, y in orte:
        for i, j, q in ((0, 0, c), (1, 0, c), (0, 1, c2), (1, 1, c2), (-1, 0, c2)):
            if hell(hol(b, x + i, y + j)) > 60 and hol(b, x + i, y + j)[3]: setz(e, x + i, y + j, q)
    return e
IT = {"rostzirkel": flecken(ton(lade("items/zirkel"), "#f0b070", "#b0603a", "#5e2f26"), ((5, 9), (10, 7), (8, 4)), F("#d8804a"), F("#7a3a26")),
      "schwarzeKreide": ton(lade("items/kreide"), "#a99cc8", "#5a5470", "#2c2740"),
      "schimmelbrot": flecken(ton(lade("items/pausenbrot"), "#d8cc9a", "#a08a5a", "#5a4a34", .6), ((4, 6), (9, 5), (11, 9), (6, 10)), F("#8fb04a"), F("#4f7a34")),
      "altesKlassenbuch": flecken(ton(lade("items/klassenbuch"), "#c89a8a", "#8a3a4a", "#4a1c2c", .8), ((4, 11), (11, 4)), MOOS, MOOS2)}
FA = {"K": "#241c32", "W": "#f7f3d6", "B": "#dedbb4", "S": "#a8a484", "D": "#6b6a56", "T": "#7a5238", "t": "#4a2c22", "C": "#b9c6cc", "c": "#7f909c", "G": "#b6f23c", "g": "#5fae2a", "E": "#7ad0c8", "e": "#3a8a8a", "H": "#daf1e3", "I": "#9ab8d8", "i": "#5f7fa8", "j": "#dcecf8"}
IT["knochenlineal"] = zeichen("""
.............KK.
............KWWK
.........KKKWWBK
........KWWWBWWK
.......KWKWBBBK.
......KWBBWBSK..
.....KWKBBBSK...
....KWBBWBSK....
...KWKBBBSK.....
..KWBBWBSK......
KKWKBBBSK.......
KWWBBWSK........
KBWWBSK.........
KWBWBK..........
.KBBK...........
..KK............""", FA)
IT["kalterKaffee"] = zeichen("""
................
................
..KKKKKKKKK.....
.KttttttttjK....
KCtTTjTTtttCKKK.
KCCttttttCCCKCCK
KHCCCCCCCCcCK.CK
KHCCGCCCCCccK.CK
KHCCgCCCCCccK.cK
KHCCCCGCCCccKKcK
KHCCCCgCCCccccK.
.KHCCCCCCcccKK..
.KCCCCCCCcccK...
..KKKKKKKKKK....
.KccccccccccK...
..KKKKKKKKKK....""", FA)
IT["fremdeBrille"] = zeichen("""
................
................
..KK........KK..
.KTTK......KTTK.
KTKK........KKTK
KTK..........KTK
KTKKKKK..KKKKKTK
KTTTTTTKKTTTTTTK
KTEEHETTTTEEHETK
KTEHGETKKTEHGETK
KTeEEeTK.KTeEEeT
KTeKeeTK.KTeeKeT
.KTTKTK...KTTTTK
..KKKK.....KKKK.
................
................""", FA)
IT["klammeFinger"] = zeichen("""
......KK........
...KKKjIK.KK....
..KjIKjIKKjIK...
..KjIKjIKjIIK...
..KjIKjIKjIK.KK.
..KIIKIIIIIKKjIK
..KIIIIIIIIKjIIK
..KIIIIIIIIIIIK.
..KIIjIIIIIIIK..
..KIIIIIIIiIK...
..KiIIIIIiiIK...
...KiIIIiiiK....
...KKKKKKKKK....
...KHHjHHHjK....
...KiiiiiiiK....
....KKKKKKK.....""", FA)
for n, i in IT.items(): sichern(i, G + "items/" + n + ".png")
# 7. Figur 7 „Nachtschüler“: Figur 1, blass, in Schwarz und Violett, mit glimmenden Augen
hoch = {}
def nacht(b, power):
    e = b.copy()
    for x, y, c in pix(b):
        r, g, bl = c[:3]; h = hell(c); blau = bl > r + 18; haut = r > 200 and r - bl > 40 and g > 140; gelb = r > 160 and r - bl > 70 and not haut
        if h < 48: continue
        if power and (blau or (h > 200 and bl > r)): z = (.25 + h / 255 * .5, .45 + h / 255 * .62, .08 + h / 255 * .42); q = tuple(min(255, int(255 * v)) for v in z)
        elif haut: q = (206, 208, 196) if g > 180 else (158, 164, 164)
        elif blau and h < 105: q = (70 + int(h * .35), 58 + int(h * .28), 96 + int(h * .4))
        elif blau: q = (52 + int(h * .2), 44 + int(h * .16), 70 + int(h * .26))
        elif gelb: q = (122, 58, 86) if h < 150 else (168, 84, 112)
        else: q = (int(r * .8), int(g * .82), int(bl * .9))
        e.putpixel((x, y), tuple(v // 4 * 4 for v in q) + (c[3],))
    for x, y, c in pix(b):  # Augen: schwarze Punkte mitten in der Haut
        if hell(c) < 60 and sum(1 for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1)) if (lambda d: d[3] and d[0] > 200 and d[0] - d[2] > 40 and d[1] > 140)(hol(b, x + i, y + j))) >= 2 and 9 <= y <= 20: e.putpixel((x, y), GIFT2)
    return e
for p in sorted(glob.glob(G + "figuren/spieler-1*.png")): n = os.path.basename(p)[:-4]; sichern(nacht(lade("figuren/" + n), "power" in n), G + "figuren/" + n.replace("spieler-1", "spieler-7") + ".png", n.endswith("-0") or n.count("-") < 3)
# 8. Hintergründe: verlassener Klassenraum, Morgen vor der Schule
def menue(n): return Image.open(G + "menue/" + n + ".png").convert("RGBA")
def faerbe(i, f): a = np.asarray(i).astype(float); a[..., :3] = np.clip(f(a[..., :3], np.mgrid[0:i.height, 0:i.width][0][..., None] / i.height), 0, 255) // 4 * 4; return Image.fromarray(a.astype(np.uint8), "RGBA")
def grau(c): return (c @ np.array([.3, .59, .11]))[..., None]
kl = faerbe(menue("klasse"), lambda c, y: (c * .35 + grau(c) * .65) * np.array([.42, .55, .66]) + np.array([4, 6, 18])); 
for n, x, y in (("ranken-2", 10, -4), ("ranken-0", kl.width - 90, -4), ("web", 0, 0), ("riss-0", kl.width // 2 - 60, 20), ("riss-3", kl.width // 2 + 30, 40), ("lampe", kl.width // 2 - 20, 0), ("schutt-1", 30, kl.height - 44), ("schutt-0", kl.width - 90, kl.height - 38), ("stuhl", kl.width // 2 + 60, kl.height - 40), ("papier", kl.width // 2 - 70, kl.height - 36)): kl = leg(kl, T[n], x, y)
sichern(kl, D + "klasse.png")
mo = faerbe(menue("sieg"), lambda c, y: (c * .55 + grau(c) * .45) * (np.array([1.0, .93, .98]) * (1 - y) + np.array([.9, .98, .9]) * y) + (1 - y) * np.array([30, 24, 26])); sichern(mo, D + "morgen.png")
print("menue", menue("klasse").size, menue("sieg").size, "Summe", sum(os.path.getsize(p) for p in glob.glob(D + "*")) // 1024, "kB dunkel")
if len(sys.argv) > 1:
    b = Image.new("RGB", (1600, 1500), (58, 60, 78)); x = y = zh = 0
    for i in VOR:
        s = 3 if i.width < 120 else 1; g = i.resize((i.width * s, i.height * s), 0)
        if x + g.width > 1600: x = 0; y += zh + 4; zh = 0
        b.paste(g, (x, y), g); x += g.width + 4; zh = max(zh, g.height)
    b.save(sys.argv[1])
