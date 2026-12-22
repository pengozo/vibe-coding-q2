#!/usr/bin/env python3
"""Macht aus den Entwürfen (entwurf.py, modelle.py) Bildstreifen fürs Spiel.

Aufruf:  python3 werkzeuge/animation/filme.py [name …]   (ohne Namen: alle)
Ergebnis: grafik/ki-platzhalter/film/<name>.png (alle Bilder nebeneinander) und js/filme.js (Anzahl, Dauer, Größe).
Eigene Bilder haben Vorrang: ein Streifen gleicher Größe unter grafik/film/<name>.png ersetzt den gezeichneten."""
import json, os, random, sys
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hilfen import *
import modelle as M
import entwurf as E
WURZEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
ORDNER = os.path.join(WURZEL, "grafik", "ki-platzhalter", "film")

def sichern(name, bilder):  # nebeneinander, als Palettenbild (klein); höchstens 255 Farben, sonst volle Farben
    w, h = bilder[0].size; s = neu(w * len(bilder), h)
    for i, b in enumerate(bilder): s.paste(b, (i * w, 0))
    farben = sorted({c if c[3] else (0, 0, 0, 0) for c in s.getdata()}, key=lambda c: c[3])
    pfad = os.path.join(ORDNER, name + ".png")
    if len(farben) <= 256:
        nr = {c: i for i, c in enumerate(farben)}; p = Image.new("P", s.size); p.putpalette([k for c in farben for k in c[:3]])
        p.putdata([nr[c if c[3] else (0, 0, 0, 0)] for c in s.getdata()]); p.save(pfad, transparency=bytes(c[3] for c in farben), optimize=True, bits=8)
    else: s.save(pfad, optimize=True)
def eintrag(bilder, ms, **mehr):
    ms = [round(m) for m in ms]; return dict(n=len(bilder), ms=ms[0] if len(set(ms)) == 1 else ms, b=bilder[0].width, h=bilder[0].height, **mehr)

# ---- Aus den Entwürfen übernommen: Spielname -> (Entwurf, Zusatz). rand = freie Punkte rundum, die der Entwurf zusätzlich hat ----
DIREKT = {
    "vokabelheft": ("gegner/vokabelheft", {}), "kolben": ("gegner/kolben", {}), "spitzer": ("gegner/spitzer", {}), "basketball": ("gegner/basketball", {"unten": 0}), "beamer": ("gegner/beamer", {}),
    "geist": ("figuren/geist", {}), "herz": ("items/herz", {"rand": 1}), "xp": ("items/xp", {"rand": 1}), "muenze": ("items/muenze-0", {"rand": 2}),
    "stoppuhr": ("items/stoppuhr", {"rand": 1}), "hausmeisterschluessel": ("items/hausmeisterschluessel", {"rand": 1}),
    "flamme": ("kampf/flamme-0", {}), "wasserbombe": ("kampf/wasserbombe", {"rand": 2}), "funkeln": ("effekt/funkeln-0", {}), "klecks": ("effekt/klecks-0", {}),
    "schockwelle": ("effekt/schockwelle-0", {}), "schutzhuelle": ("effekt/schutzhuelle", {}), "schlag": ("effekt/schlag", {}), "feuerschale": ("raum/feuerschale-0", {}),
    "bosstuer-auf": ("raum/bosstuer-auf", {}), "automat": ("raum/automat", {}), "planetarium": ("raum/planetarium", {}), "treppe": ("raum/treppe", {}),
    "spind-rot": ("flur/spind-rot", {}), "spind-gelb": ("flur/spind-gelb", {}), "tuer-1": ("flur/tuer-1", {}), "tuer-4": ("flur/tuer-4", {}),
    "blumentopf": ("randdeko/blumentopf", {}), "globus": ("randdeko/globus", {}), "serverschrank": ("randdeko/serverschrank", {}), "rechnerwagen": ("randdeko/rechnerwagen", {}), "laborwagen": ("randdeko/laborwagen", {}),
    "uhr": ("wanddeko/uhr", {}), "fenster": ("wanddeko/fenster", {}), "wimpel": ("wanddeko/wimpel", {}), "bildschirmwand": ("wanddeko/bildschirmwand", {}), "anzeigetafel": ("wanddeko/anzeigetafel", {}),
    "tafel-mathe": ("tafeln/tafel-mathe", {}), "tafel-labor": ("tafeln/tafel-labor", {}), "tafel-sprachen": ("tafeln/tafel-sprachen", {}),
    "abgang-hinten": ("treppen/abgang-hinten", {}), "abgang-vorne": ("treppen/abgang-vorne", {}),
    "herz-halb": ("hud/herz-halb", {"rand": 1}), "herz-leer": ("hud/herz-leer", {"rand": 1}), "preisschild": ("hud/preisschild", {"rand": 1}), "rueckstoss-bereit": ("hud/rueckstoss-bereit", {"rand": 1}), "hud-schnuller": ("hud/schnuller", {"rand": 1}),
}
EINMAL = {"klecks": (1, 14), "schockwelle": (0, 12), "schlag": (0, 8), "herz-leer": (0, 14)}  # läuft einmal durch: nur diese Bilder

def direkt(name):
    q, mehr = DIREKT[name]; e = E.LISTE[q]; von, bis = EINMAL.get(name, (0, 999)); b, ms = e["bilder"][von:bis], e["ms"][von:bis]
    return b, eintrag(b, ms, **mehr)

# ---- Fassungen, die erst im Spiel gebraucht werden ----
PHASEN = {  # Metallfarben der Schulglocke je Phase (Augen: heller, je wütender)
    "": {}, "gegenlauf": {CREME: F("#ffe9a0"), GELB: F("#ffc552"), GOLD: F("#ffa032"), ORANGE: F("#f0601f"), BRAUN: F("#b23440"), M.DB: WEIN},
    "alarm": {CREME: F("#ffdf9e"), GELB: F("#ffae5c"), GOLD: GLUT, ORANGE: ROT, BRAUN: DROT, M.DB: WEIN, M.AG: WEISS, M.AL: GELB, M.AR: GOLD},
    "finale": {CREME: F("#ffdcea"), GELB: F("#ff9cc6"), GOLD: F("#ff5a9d"), ORANGE: F("#f01868"), BRAUN: F("#a81a5c"), M.DB: F("#5c1f4d"), M.AG: WEISS, M.AL: GELB, M.AR: GOLD}}
RICHTUNG = {"rechts": 66, "unten-rechts": 27, "unten": 0, "unten-links": -27, "links": -66, "oben-links": -153, "oben": 180, "oben-rechts": 153}
def glocke(richtung):  # einmal rechnen, dann je Phase umfärben
    o = lade("boss/schulglocke"); n = 24; roh = [M.glocke(o, t, n, 76, 71, 10, 6, 4, RICHTUNG[richtung], False) for t in range(n)]; aus = {}
    for phase, farben in PHASEN.items():
        b = [E.tausch(x, farben) if farben else x for x in roh]
        aus["schulglocke" + (phase and "-" + phase) + "-" + richtung] = (b, eintrag(b, [34 if phase == "finale" else 46] * n, unten=1))
    return aus
def ballkorb(_):
    n = 32; bb = []
    for t in range(n):
        e = neu(42, 26)
        for x in range(4, 39):
            for y in range(9, 15): setz(e, x, y + 10, K if y > 10 or 6 < x < 36 else (0, 0, 0, 0))
        q = neu(64, 40); M.korb(q, t, n, 22, 10); e.alpha_composite(q.crop((11, 0, 53, 25)), (0, 0)); bb.append(e)
    r = []
    for t in range(16): e = neu(17, 17); [setz(e, x, y, K) for x in range(17) for y in range(17) if math.hypot(x - 8, y - 8) < 7.6]; M.ball(e, 8, 8, 6.4, 2 * math.pi * t / 16, K); r.append(e)
    return {"ballkorb": (bb, eintrag(bb, [45] * n)), "rohrball": (r, eintrag(r, [70] * 16))}
def turmuhr(phase):  # nur Sockel, Zahnräder und Pendel: Zifferblatt und Zeiger kommen aus dem Bild der Zeigerstellung
    E.turmuhr("boss/turmuhr-" + phase + "-0"); bb = []
    for b in E.LISTE["boss/turmuhr-" + phase + "-0"]["bilder"]:
        e = neu(96, 42)
        for x, y, c in pix(b):
            if y >= 54 and math.hypot(x - 47.5, y - 46.5) > 33.5: e.putpixel((x, y - 54), c)
        bb.append(e)
    return {"turmuhr-" + phase: (bb, eintrag(bb, [70] * len(bb)))}
def funktionator(r):
    n = "boss/funktionator" + r; E.funktionator(n, {"-unten-rechts": 4, "-unten-links": -4}.get(r, 0)); e = E.LISTE[n]; return {"funktionator" + r: (e["bilder"], eintrag(e["bilder"], e["ms"]))}
def linealschwung(_):  # ohne Ausholen: der Schlag wirkt sofort; Griff bei (10, 34)
    b = E.LISTE["kampf/linealschwung-0"]["bilder"][3:11]; return {"linealschwung": (b, eintrag(b, [20] * len(b)))}
def treffer(_):  # kleiner als im Entwurf, damit viele Treffer das Bild nicht überstrahlen
    n = 9; zf = random.Random(8); fl = [(zf.uniform(0, 6.28), zf.uniform(.7, 1.25)) for _ in range(6)]; bb = []
    for t in range(n):
        e = neu(26, 26); c = 13; u = 1 - (1 - t / 8) ** 3
        if t < 3:
            r = (3, 4.6, 3.4)[t]; [setz(e, x, y, WEISS if math.hypot(x - c, y - c) < r - 1.2 else GELB) for x in range(26) for y in range(26) if math.hypot(x - c, y - c) <= r]
        for k in range(8):
            a = math.radians(k * 45 + 10); l1 = 2.5 + 8.5 * u * (1 if k % 2 == 0 else .7); l0 = l1 * max(0, min(.9, (t - 1) / 6))
            for i in range(int(l0 * 2), int(l1 * 2)): setz(e, c + i / 2 * math.cos(a), c + i / 2 * math.sin(a), WEISS if t < 3 else GELB if t < 5 else GOLD if t < 7 else GLUT)
        for a, v in fl:
            if t: setz(e, c + 10.5 * u * v * math.cos(a), c + 10.5 * u * v * math.sin(a) + t * t * .05, (WEISS, WEISS, GELB, GOLD, GOLD, GLUT, GLUT, ROT, DROT)[t])
        bb.append(e)
    return {"treffer": (bb, eintrag(bb, [17] * n))}
def blinzeln(_):  # geschlossene Augen: Figur 1, 2 und 5 (die anderen tragen Brille), normal und im Rausch, Blick nach unten, links, rechts
    H = F("#ffd69b"); bb = []
    for nr in (1, 2, 5):
        for art in ("", "-power"):
            for r in ("unten", "links", "rechts"):
                o = lade(f"figuren/spieler-{nr}{art}-{r}-0"); e = o.copy()
                for x, y, c in pix(o):
                    if c == WEISS and 10 <= y <= 12 and 8 <= x <= 23:
                        for i in (-1, 0, 1):
                            if all(hol(o, x + i, y + j) in (K, WEISS) for j in (1, 2)):
                                for j in (0, 1, 2): setz(e, x + i, y + j, K if j == 2 else H)
                bb.append(e)
    return {"blinzeln": (bb, eintrag(bb, [100] * len(bb)))}

# ---- Große Bodenmuster: 4 × 4 Kacheln, an allen Seiten nahtlos (ersetzt die einzelnen Kacheln) ----
def mische(c, d, a): return tuple(round(c[i] * (1 - a) + d[i] * a) for i in range(3)) + (255,)
def dielen(b, h, reihe, H1, H2, H3, fuge, naegel, lang, seed):
    e = neu(b, h); zf = random.Random(seed); lx = lambda x: x % b
    for r in range(h // reihe):
        grenzen = sorted({(zf.randint(0, b // lang - 1) * 0 + k * lang + zf.randint(-5, 5) + r * 17) % b for k in range(b // lang)}); m = {}
        for g, st in enumerate(grenzen):
            ende = grenzen[(g + 1) % len(grenzen)]; l = (ende - st) % b or b; ton = mische(H1, zf.choice((H3, H2, H1)), zf.uniform(.05, .3)); p = [zf.uniform(0, 6) for _ in range(2)]
            for i in range(l):
                for j in range(reihe):
                    c = ton; ma = math.sin(i * .23 + p[0] + math.sin(j * 1.2 + p[1]) * 1.3)
                    if ma > .88: c = mische(c, H2, .22)
                    elif ma < -.92: c = mische(c, H3, .28)
                    if j == 0: c = mische(c, WEISS, .16)
                    if j == reihe - 1: c = mische(fuge, ton, .25)
                    elif i == l - 1: c = mische(fuge, ton, .3)
                    elif naegel and j in (2, reihe - 3) and i in (2, l - 4): c = mische(fuge, ton, .35)
                    setz(e, lx(st + i), r * reihe + j, c)
    return e
def fliesen(c1, hell, tief, fuge, seed):
    e = neu(128, 96); zf = random.Random(seed); art = {(i, j): zf.random() for i in range(8) for j in range(8)}
    for x in range(128):
        for y in range(96):
            X, Y = x % 16, y % 12; a = art[(x // 16, y // 12)]; c = mische(c1, hell if a > .5 else tief, abs(a - .5) * 1.1)
            if X == 0 or Y == 0: c = fuge
            elif X == 1 or Y == 1: c = mische(c, WEISS, .30)
            elif X == 15 or Y == 11: c = mische(c, NGR, .16)
            elif a > .8 and 5 < X + Y < 9 and X > 2 and Y > 2: c = mische(c, WEISS, .16)
            e.putpixel((x, y), c)
    return e
def boeden(_):
    aus = {}; aus["boden-sprachen"] = dielen(128, 96, 8, F("#e6a46c"), F("#c98650"), F("#f3bd87"), F("#9d6238"), True, 32, 7)
    aus["boden-sport"] = dielen(128, 96, 6, F("#d9994f"), F("#c98644"), F("#e6ab62"), F("#a5682f"), False, 26, 21)
    aus["boden-musik"] = dielen(128, 96, 8, F("#ba7a5a"), F("#a4643f"), F("#c98c6c"), F("#7d452c"), False, 32, 11)
    aus["boden-bibliothek"] = dielen(128, 96, 8, F("#ab7958"), F("#955f41"), F("#bb8a69"), F("#6f452b"), True, 32, 13)
    for name, farben, seed in (("chemie", ("#86b9b0", "#93c4ba", "#78aca2", "#5f968c"), 5), ("naturwissenschaften", ("#accdc7", "#b8d6d0", "#a0c2bb", "#84a8a1"), 6),
                               ("mathe", ("#b7a89c", "#c2b4a8", "#ab9c90", "#8b7c70"), 8), ("kunst", ("#dab599", "#e3c1a7", "#cfa98d", "#b08a70"), 9)):
        aus["boden-" + name] = fliesen(*map(F, farben), seed)
    k0 = lade("kacheln/boden-informatik-0"); k1 = lade("kacheln/boden-informatik-1"); e = neu(128, 96)
    for x in range(128):
        for y in range(96):
            i, j, X, Y = x // 32, y // 24, x % 32, y % 24; c = (k0 if (i + 2 * j) % 3 else k1).getpixel((X, Y)); c = mische(c, BL2, .10 if (i + j) % 2 else 0)
            if X == 0 or Y == 0: c = mische(c, K, .30)
            elif X == 1 or Y == 1: c = mische(c, EIS, .24)
            elif X == 31 or Y == 23: c = mische(c, K, .14)
            e.putpixel((x, y), c)
    aus["boden-informatik"] = e
    return {k: ([b], dict(n=16, ms=0, b=32, h=24, gross=4)) for k, b in aus.items()}

AUFTRAEGE = [(glocke, r) for r in RICHTUNG] + [(turmuhr, p) for p in ("mittag", "doppelzeiger", "mitternacht")] + [(funktionator, r) for r in ("-unten", "-unten-rechts", "-unten-links")] + [(f, None) for f in (ballkorb, linealschwung, treffer, blinzeln, boeden)]
def tun(a): f, w = a; return f(w)
if __name__ == "__main__":
    os.makedirs(ORDNER, exist_ok=True); alle = {n: direkt(n) for n in DIREKT}
    with Pool() as p:
        for e in p.imap(tun, AUFTRAEGE): alle.update(e)
    nur = sys.argv[1:]
    for n, (b, _) in alle.items():
        if not nur or n in nur: sichern(n, b)
    with open(os.path.join(WURZEL, "js", "filme.js"), "w") as f:
        f.write("// Bildstreifen der Animationen (grafik/film/ bzw. grafik/ki-platzhalter/film/<name>.png). Erzeugt von werkzeuge/animation/filme.py, nicht von Hand ändern.\n"
                "// n = Anzahl der Bilder, ms = Dauer je Bild (Zahl oder Liste), b und h = Größe eines Bildes, rand = freie Punkte rundum, unten = freie Punkte unter den Füßen, gross = Bodenmuster mit so vielen Kacheln je Seite.\n"
                "const FILME = {\n" + "".join(f"  {json.dumps(n)}: {json.dumps(m)},\n" for n, (_, m) in alle.items()) + "};\nif (typeof module !== \"undefined\") module.exports = FILME;\n")
    print(len(alle), "Filme,", sum(os.path.getsize(os.path.join(ORDNER, d)) for d in os.listdir(ORDNER)) // 1024, "kB")
