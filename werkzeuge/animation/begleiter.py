# Lauffiguren der Begleiter: Banknachbar und Klassenmaskottchen, je 4 Richtungen
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hilfen import *
H1, H2, H3 = F("#ffdb97"), F("#e6ab72"), F("#bc6840")
P = {"K": K, "W": WEISS, "e": EIS2, "m": HGR, "M": GR, "D": DGR, "n": MINT, "h": F("#784024"), "i": F("#55303a"), "s": H1, "S": H2, "p": F("#f5a07a"), "T": H3, "v": LILA2, "V": LILA3, "x": LILA, "w": CREME,
     "j": BL2, "J": BL3, "r": GOLD, "R": ORANGE}
def bild(z, halb=False):
    if halb: z = [a + a[::-1] for a in z]
    b = neu(max(map(len, z)), len(z)); stempel(b, 0, 0, z, P); return b
VORN = [".......KK", "......KWW", "....KKKWe", "..KKnmmmm", ".Knnmmmmm", ".Knmmmmmm", ".KMmMmMmM", ".KDMDMDMD", ".Khhhhhhh", ".Khhshhsh", ".KhsKKsss", "KsssWKsss", "KSssWKsss", ".KsssssSs", ".KSppsssT", "..KKSssss",
        "..KKKKKSS", ".KxvvVVKw", ".KvvKvvvv", ".KvvKvxxx", ".KssKvVVV", "..KKKKKKK"]
HINTEN = [".......KK", "......KWW", "....KKKWe", "..KKnmmmm", ".Knnmmmmm", ".Knmmmmmm", ".KMmMmMmM", ".KDMDMDMD", ".Khhhhhhh", ".Khhhhhhh", ".Khhhihhh", "KShhhhhih", "KShhihhhh", ".Kihhhhhh", ".KKiihihi", "..KKKiiii",
          "..KKKKKKK", ".KxvVVVVV", ".KvvKVVVV", ".KvvKvVVV", ".KssKvvvv", "..KKKKKKK"]
SEITE = ["........KK........", ".......KWWK.......", ".....KKKWeKKK.....", "...KKnmmmmmmmKK...", "..KnnmmmmmmmmMMK..", "..KnmmmmmmmmmMMMK.", "..KMmMmMmMmMmMmDK.", "..KDMDMDMDMDMDMDK.", "..KhhhhhhhhhhhhhK.", "..KhshhhhhhhhhhhK.",
         "..KsKKsshhhhhhhiK.", ".KssWKsshhSShhhiK.", ".KssWKssshSShhiK..", "..KssssssssshhiK..", "..KTspssssSshiK...", "...KKSssssSKKK....", "....KKKSSKKK......", "....KvvvKvvVK.....", "....KwvKvvvVVK....", "....KvvKvvvVVK....", "....KvVKssKVVK....", ".....KKKKKKKK....."]
def beine_vorn(k):  # 0/2 stehen, 1 linkes Bein hoch, 3 rechtes
    l = ["KjjJK", "KjjJK", "KWWeK", "KKKKK"]; hoch = ["KjjJK", "KWWeK", "KKKKK", "....."]
    return l if k != 1 else hoch, l if k != 3 else hoch
def figur(kopf, art, k):
    b = neu(32, 32); hub = 1 if k in (1, 3) else 0; ox, oy = 7, 5
    if art == "seite":
        if k in (0, 2): stempel(b, ox + 5, oy + 21, ["KjjjJK", "KjjjJK", "KjjjJK", "WWWWeK"][:3], P); stempel(b, ox + 4, oy + 24, ["KWWWWeK", "KKKKKKK"], P)
        else:
            v, h = (["..KjjK", ".KjjK.", "KjjK..", "KWWWK.", "KKKKK."], ["KJJK..", ".KJJKK", "..KKWK", "...KKK"]) if k == 1 else (["..KJJK", ".KJJK.", "KJJK..", "KeeeK.", "KKKKK."], ["KjjK..", ".KjjKK", "..KKWK", "...KKK"])
            stempel(b, ox + 8, oy + 21, h, P); stempel(b, ox + 3, oy + 21, v, P)
    else:
        l, r = beine_vorn(k); stempel(b, ox + 4, oy + 21, l, P); stempel(b, ox + 9, oy + 21, [z[::-1].replace("e", "W", 1) for z in r], P)
    b = leg(b, kopf, ox, oy - hub)
    if art != "seite" and hub:  # Arme schwingen gegengleich
        y = oy + 19 - hub; x = ox + (15 if k == 1 else 1)
        for xx in (x, x + 1): c = hol(b, xx, y + 1); setz(b, xx, y, H1); setz(b, xx, y + 1, K); setz(b, xx, y + 2, (0, 0, 0, 0))
    return b
ARM = [".KKK...", "KWWeK..", "KWeWK..", "KKeKK..", "KssK...", ".KsvK..", "..KvvK.", "...KvvK", "....KKK"]
def wurf(b, art):  # Arm hoch mit Papierkugel
    e = b.copy()
    if art == "hinten": stempel(e, 22, 14, [z[::-1] for z in ARM], P)
    else: stempel(e, 3 if art == "vorn" else 5, 14 if art == "vorn" else 15, ARM, P)
    return e
v, h, s = bild(VORN, 1), bild(HINTEN, 1), bild(SEITE)
def spiegel(b): return b.transpose(Image.FLIP_LEFT_RIGHT)
NB = {}
for k in range(4):
    NB["unten", k] = figur(v, "vorn", k); NB["oben", k] = figur(h, "hinten", k); NB["links", k] = figur(s, "seite", k); NB["rechts", k] = spiegel(NB["links", k])
NB["unten", "wurf"] = wurf(NB["unten", 0], "vorn"); NB["oben", "wurf"] = wurf(NB["oben", 0], "hinten"); NB["links", "wurf"] = wurf(NB["links", 0], "seite"); NB["rechts", "wurf"] = spiegel(NB["links", "wurf"])

# --- Klassenmaskottchen: Teddy mit rotem Halstuch
P2 = {"K": K, "f": F("#ffdb97"), "g": F("#e6ab72"), "G": F("#e48e4b"), "b": F("#bc6840"), "C": CREME, "R": ROT, "d": DROT, "p": F("#f5a07a"), "W": WEISS}
def b2(z, halb=False):
    if halb: z = [a + a[::-1] for a in z]
    b = neu(max(map(len, z)), len(z)); stempel(b, 0, 0, z, P2); return b
MV = [".KKK....", "KgfgKKKK", "Kfpfffff", "KKfffffp"[:7] + "f", ".Kffffff", ".KffKfff", ".KffKfCC", ".KpffCCK", ".KgfCCCK"[:7] + "K", "..KgCCCC", "..KRRRRR", ".KfdRRRR", "KffKfCCC", "KgfKfCCC", ".KKKgCCC", "..KKKKKK"]
MH = [".KKK....", "KgfgKKKK", "KfGfffff", "KKffffff", ".Kffffff", ".Kffffff", ".Kffffff", ".Kgfffff", ".Kggffff", "..Kggfff", "..KRRRRR", ".KfddRRR", "KffKgffK", "KgfKgfKf", ".KKKgggK", "..KKKKKK"]
MS = ["......KKK.....", "...KKKgfgK....", "..KfffgpfgK...", ".KffffggfgK...", ".KffffffffgK..", ".KfKfffffffK..", "KCCKfffffffK..", "KKCCffpffffK..", "KCCCffffffgK..", ".KKCCffffgK...", "..KRRRRRRdK...", "..KRdfgffgK...", "...KKffKfggKK.", "...KfffKfggCCK", "...KgffKgggKK.", "....KKKKKKK..."]
def teddy(kopf, art, k):
    b = neu(20, 22); hub = 1 if k in (1, 3) else 0
    fuss = [".KKKK.", "KfffgK", "KKKKKK"]
    if art == "seite":
        o = [(3, 17), (9, 17)] if k in (0, 2) else ([(4, 17), (10, 16)] if k == 1 else [(6, 17), (8, 16)])
        for x, y in o[::-1]: stempel(b, x, y, fuss, P2)
        x = 3
    else:
        for n, x in enumerate((3, 11)): stempel(b, x, 17 - (1 if (k, n) in ((1, 0), (3, 1)) else 0), fuss, P2)
        x = 2
    return leg(b, kopf, x + ((-1 if k == 1 else 1) if hub and art != "seite" else 0), 2 - hub)
mv, mh, ms = b2(MV, 1), b2(MH, 1), b2(MS)
MA = {}
for k in range(4):
    MA["unten", k] = teddy(mv, "vorn", k); MA["oben", k] = teddy(mh, "hinten", k); MA["links", k] = teddy(ms, "seite", k); MA["rechts", k] = spiegel(MA["links", k])
if __name__ == "__main__":
    for (r, k), b in NB.items(): b.save(G + f"figuren/banknachbar-{r}-{k}.png", optimize=True)
    for (r, k), b in MA.items(): b.save(G + f"figuren/maskottchen-{r}-{k}.png", optimize=True)
