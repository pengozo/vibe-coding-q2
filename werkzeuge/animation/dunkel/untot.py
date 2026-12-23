"""Untote Fassung eines Gegnerbilds (#113): ausgeblichen, bemoost, leuchtende Augen. Arbeitet auf jedem Bild und jedem Filmstreifen."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from hilfen import *
GIFT = F("#e8ff7a"); GIFT2 = F("#b6f23c"); GIFT3 = F("#5fae2a"); MOOS = F("#6f8f3a"); MOOS2 = F("#48692f")
hell = lambda c: c[0] * .3 + c[1] * .59 + c[2] * .11
dunkel = lambda c: hell(c) < 62
NACHBARN = ((1, 0), (-1, 0), (0, 1), (0, -1))
def untot(b, seed=0, ton=(140, 136, 108)):
    w, h = b.size; e = b.copy()
    for x, y, c in pix(b):
        if dunkel(c): continue
        z = [t * (.35 + .95 * hell(c) / 255) for t in ton]; e.putpixel((x, y), tuple(int(min(255, (c[i] * .42 + z[i] * .58) * .78) // 6 * 6) for i in range(3)) + (c[3],))
    for x, y, c in pix(e):  # Moos in Flecken
        if not dunkel(c) and math.sin(x * .55 + seed) + math.sin(y * .7 + x * .3 + seed * 2) > 1.2: e.putpixel((x, y), MOOS if (x * 7 + y * 13 + x * y) % 3 else MOOS2)
    licht = {(x, y) for x, y, c in pix(b) if c[3] > 200 and hell(c) >= 190}; da = set()  # Augen: kleine helle Flecken, von Schwarz umgeben
    for p in sorted(licht):
        if p in da: continue
        st, k = [p], []; da.add(p)
        while st:
            x, y = st.pop(); k.append((x, y))
            for i, j in NACHBARN:
                n = (x + i, y + j)
                if n in licht and n not in da: da.add(n); st.append(n)
        ys, xs = [a[1] for a in k], [a[0] for a in k]; r = sum(hol(b, x + i, y + j)[3] > 0 and dunkel(hol(b, x + i, y + j)) for x, y in k for i, j in NACHBARN)
        if len(k) <= 6 and max(xs) - min(xs) < 4 and r >= len(k) * .8 and min(ys) > h * .22 and max(ys) < h * .86:
            for x, y in k:
                e.putpixel((x, y), GIFT)
                for i, j in NACHBARN:  # das Rot der Iris glimmt mit
                    c = hol(b, x + i, y + j)
                    if c[3] and (x + i, y + j) not in licht and c[0] > 190 and c[0] - c[2] > 70: setz(e, x + i, y + j, GIFT2)
    return e
