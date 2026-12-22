# Item-Bilder, die ohne Namen schwer zu erkennen waren (16 x 16)
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hilfen import *
P = {"K": K, "W": WEISS, "C": CREME, "f": EIS, "e": EIS2, "s": STAHL, "b": BL, "n": BL2, "N": BL3, "y": GELB, "g": GOLD, "o": ORANGE, "r": BRAUN, "q": F("#784024"), "R": ROT, "G": GLUT, "d": DROT, "w": WEIN,
     "m": MINT, "h": HGR, "a": GR, "A": DGR, "T": TGR, "c": CYAN, "t": TK, "u": TK2, "U": TK3, "l": LILA, "L": LILA2, "v": LILA3, "V": LILA4, "p": ROSA, "H": F("#ffdb97"), "S": F("#e6ab72")}
def umriss(b):  # dunkler Rand um alles Farbige
    e = neu(16, 16); e.paste(b, (0, 0)); a = b.copy()
    for y in range(16):
        for x in range(16):
            if a.getpixel((x, y))[3] == 0 and any(hol(a, x + i, y + j)[3] for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))): e.putpixel((x, y), K)
    return e
def g(z, x=1, y=None):
    b = neu(16, 16); stempel(b, x, (16 - len(z)) // 2 if y is None else y, z, P); return umriss(b)
I = {}
I["kaugummi"] = g(["....RRRRRR....", "...ffffffff...", "..fWlly..aaf..", "..fllLygtaAf..", "..fRLyygttAe..", "..fRdlgottoe..", "..eadlLtuooe..", "...eeeeeeee...", "...GRRRRRRd...", "..GRRRggRRRd..", "..GRRRgKRRRd..", "..RRRKKKKRRd..", "..RRRKLLKRdd..", "..dddddddddd.."], 1, 1)
I["trillerpfeife"] = g(["..........se..", ".........s..e.", ".........e..s.", "GGGGGGRRRRse..", "GRRRKKKRRRRRR.", "RRRRKWKRRRRRRd", "dddddRRRKKRRRd", "....dRRKyoKRRd", "....dRRKooKRRd", "....dRRRKKRRdd", ".....dRRRRRdd.", "......dddddd.."])
I["wasserspritze"] = g([".......tttt...", "......tcWctt..", "......tccttu..", ".......KKKK...", "oo.hhhhhhhhhh.", "oohaaaaaaaaaaa", "ooaaaaaaaaaaaA", "oo.AAAAoAaaaaA", ".......o.oaaA.", "c......oooaaA.", "..........aaA.", ".c........aaAA", "..........AAAA"])
I["tafelschwamm"] = g(["...yyyyyyyyyyy", "..yyoyyyyoyyyg", ".yyyyyyoyyyygo", "yyoyyyyyyyoygo", "ggggggggggggoo", "ggoggggogggoo.", "ggggoggggogoo.", "aaaaaaaaaaaaA.", "aaaaaaaaaaaA..", "AAAAAAAAAAA..."])
I["alarmwelle"] = g(["......gg......", ".R....yg....R.", "R....yygo....R", "R..R.ygoo.R..R", "R.R.yWggoo.R.R", "R.R.yWggoo.R.R", "R.R.yggggo.R.R", "R..RyggggoR..R", "R..yygggggo..R", ".R.gggggooo.R.", "...rrrrrrrr...", "......oo......"])
I["tischtennis"] = g(["....GGGRR.....", "..GGGRRRRRR...", ".GGRRRRRRRRd..", ".GRRRRRRRRRd..", ".GRRRRRRRRRdd.", ".RRRRRRRRRRdd.", ".RRRRRRRRRdd..", "..RRRRRRRdd...", "...ddddddd.WW.", "....HSSr..WWWe", ".....HSr..WWWe", ".....HSr...ee.", ".....HSr......", ".....SSr......"])
b = neu(16, 16)
for y in range(16):
    for x in range(16):
        l, q = x + 15 - y, x + y - 15
        if -3 <= q <= 3 and 4 <= l <= 26: b.putpixel((x, y), GELB if q == -3 else ORANGE if q == 3 else F("#784024") if (l % 4 == 0 and q <= -1) or (l % 4 == 2 and q == -2 and False) else GOLD)
I["lineal"] = umriss(b)
I["federmaeppchen"] = g(["...C..........", "..HCH..n...h..", "..RRd.CC..hAh.", "..RRd.gg..aA..", "..RRd.gg..aA..", ".tttttttttttt.", "tccttttttttttu", "tctttttttttttu", "fsfsfsfsfsfsfg", "tttttttttttuug", "ttttttttttuuug", "uuuuuuuuuuuuu.", ".UUUUUUUUUUU.."])
I["turnschuh"] = g([".RRRR.........", "GRKKRR........", "GRRRWRR.......", "GRRRRWRRR.....", "GRRRRRWRRRR...", "GRWWWRRWRRCCC.", "dRRRRWWWRRCCCe", "ddRRRRRRRRRCCe", "WWWWWWWWWWWWWW", "seseseseseseses"[:14]])
I["streberSet"] = g(["RRRRRR..RRRRRR", "RWccuRRRRWccuR", "RccWcR..RccWcR", "RcWccR..RcWccR", "RuccuR..RuccuR", ".dddd....dddd.", "..............", ".aaaaaaaaaaaaT", ".ahyyyyyyyyaaT", ".aaaaaaaaaaaaT", ".CWWWWWWWWWWCT", ".CeeeeeeeeeeeT", ".AAAAAAAAAAAAA"], 1, 1)
b = neu(16, 16)
for y in range(16):
    for x in range(16):
        dx, dy = x - 6.5, y - 9; r = math.hypot(dx, dy)
        if r <= 5.6: w = (dx * .8 + dy + 1.3 * math.sin(dx * .9)) / 2.4; c = (LILA, HGR, GELB)[int(math.floor(w)) % 3]; b.putpixel((x, y), heller(c) if r < 5 and dx < -1 and dy < -1.5 and (dx + dy) < -4 else dunkler(c) if dx + dy > 3.6 else c)
stempel(b, 10, 0, ["..yW", ".gGy", ".rg.", "r...", "r..."], P); I["knetmine"] = umriss(b)
I["klecksFlieger"] = g(["............WW", ".........WWWWe", "......WWWWWWe.", "...WWWWWWesWe.", "WWWWWWWessWWe.", ".seWWWesWWWe..", "...sesWWWWWe..", "....lLLLWWe...", "..l.LLLLLe....", ".....LpLLL....", "..LL.LLLLv..l.", ".LLLL.LLv.....", "..Lv....v.L...", ".............."])
I["kabelsalat"] = g(["..........s.s.", "..........s.s.", ".........nnnnN", ".tttt....nnnnN", "tt..tt....nN..", "t.gggtt...t...", ".gg.ggt..tt...", ".g.t.gggtt....", "gg.t..tgg.....", "g..tttt.gg....", "g...g....g....", "gg.gg.t.gg....", ".ggg..tgg.....", "......t......."])
b = neu(16, 16); stempel(b, 0, 2, [".mhhhhhhhhhhha", "hhhhhhhhhhhhhA", "hAAhhmmmhhAAhA", "hAhhmaaamhhAhA", "hAhhmaaamhhAhA", "hAAhhmmmhhAAhA", "hhhhhhhhhhhhhA", "aAAAAAAAAAAAAA"], P); b = umriss(rand(b, 1).crop((0, 0, 16, 16)))
for cx, cy in ((11, 11),):
    for y in range(16):
        for x in range(16):
            r = math.hypot(x - cx + .5, y - cy + .5)
            if r <= 4.9: b.putpixel((x, y), K if r > 3.9 else GELB if x + y < 19 else ORANGE if x + y > 23 else GOLD)
stempel(b, 10, 9, ["rr", ".r", ".r", ".r"], P); I["taschengeld"] = b
I["kreidestaub"] = g([".........W.ppl", "..........pplL", ".........pplL.", "........pplL..", ".......pplL...", "......pplL..W.", ".WW..pplLWWW..", "WWWWWWLLWWWWW.", "WWfWWWWWWWfWWW", "WWWWfWWWfWWWWe", ".fWWWWWWWWWee.", "..eefWWeefee..", ".....eee......"])
I["pultKippen"] = g(["..WW........HH", "..WWW.....HHoo", ".......HHHoor.", ".....HHHoor.r.", "...HHHoor...r.", ".HHHoorr....r.", "HHoor..r......", "ooo...r.......", ".r....r....W..", ".r...r....W...", "r........W....", "r.....WWW.....", ".............."])
I["helferFaecher"] = g(["WWe...........", "WWe.....WWe...", "eee....WWWe...", ".......Wee....", ".c....c.......", ".c...c........", "........cc.WWe", ".hhhh......WWe", "hhhhhA.....eee", "AaAaAa........", "HKHHKH........", "HKHHKS........", ".HHHS.........", ".LLLv........."])
I["turboNavi"] = g(["......WW......", "......cW......", ".....ccut.....", ".....ccuu.....", "....cccuuu....", "....cccuuu....", "...ccccuuuu...", "...cccKKuuu...", "..cccK..Kuuu..", "..ccKyyyyKuu..", "..cK.gyyg.Ku..", ".....GggG.....", "......GG......", "......RR......"])
I["rueckbahn"] = g(["....hhhhhh....", "..hhaaaaaaaa..", ".hha.....aaaA.", ".ha........aA.", "...........aA.", "...h.......aA.", "..ha......aaA.", ".haa....aaaA..", "haaaaaaaaaA...", "aaaaaaaaAA....", ".AAa..........", "..Aa..........", "...A.........."])
I["zettelpost"] = g(["..CCCCCCCCC...", "..CyyyyyyyyC..", "..yssssyyRyRg.", "..yyyyyyRRRRRg"[:14], "..yssssyRRRRRg", "..yyyyyyyRRRyg", "..yssssssyRyyg", "..yyyyyyyyyyyg", "..ysssssssyyyg", "..yyyyyyyyyggo", "..yssssyyygoo.", "..gggggggggo.."])
if __name__ == "__main__":
    for k, b in I.items(): b.save(G + f"items/{k}.png", optimize=True)
