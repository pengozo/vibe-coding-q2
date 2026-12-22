# Eigene Pixel-Schrift „Schulpixel“ (selbst gezeichnet, keine fremde Vorlage nötig): Zeichen als Textzeilen -> TrueType -> js/schrift.js.
# Aufruf: python3 werkzeuge/schrift.py   (braucht nur zum Erzeugen das Paket fonttools; das Spiel selbst braucht nichts davon)
# Raster: 10 Punkte je Schriftgröße, Großbuchstaben 7 hoch, Kleinbuchstaben 5, Unterlänge 2. Scharf bei 20, 30, 40, 50 px.
import base64, io, os
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
Z = {}
def z(zeichen, *bloecke):  # mehrere Zeichen nebeneinander: Zeilen durch "/" getrennt; oberste Zeile = 7 über der Grundlinie
    for c, b in zip(zeichen, bloecke): Z[c] = b.split("/")
z("ABCDEFG", ".###./#...#/#...#/#####/#...#/#...#/#...#", "####./#...#/#...#/####./#...#/#...#/####.", ".###./#...#/#..../#..../#..../#...#/.###.", "####./#...#/#...#/#...#/#...#/#...#/####.",
  "#####/#..../#..../####./#..../#..../#####", "#####/#..../#..../####./#..../#..../#....", ".###./#...#/#..../#.###/#...#/#...#/.###.")
z("HIJKLMN", "#...#/#...#/#...#/#####/#...#/#...#/#...#", "###/.#./.#./.#./.#./.#./###", "...##/....#/....#/....#/#...#/#...#/.###.", "#...#/#..#./#.#../##.../#.#../#..#./#...#", "#..../#..../#..../#..../#..../#..../#####",
  "#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#", "#...#/##..#/#.#.#/#..##/#...#/#...#/#...#")
z("OPQRSTU", ".###./#...#/#...#/#...#/#...#/#...#/.###.", "####./#...#/#...#/####./#..../#..../#....", ".###./#...#/#...#/#...#/#.#.#/#..#./.##.#", "####./#...#/#...#/####./#.#../#..#./#...#", ".####/#..../#..../.###./....#/....#/####.",
  "#####/..#../..#../..#../..#../..#../..#..", "#...#/#...#/#...#/#...#/#...#/#...#/.###.")
z("VWXYZ", "#...#/#...#/#...#/#...#/#...#/.#.#./..#..", "#...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#", "#...#/#...#/.#.#./..#../.#.#./#...#/#...#", "#...#/#...#/.#.#./..#../..#../..#../..#..", "#####/....#/...#./..#../.#.../#..../#####")
z("ÄÖÜ", "#...#/...../.###./#...#/#####/#...#/#...#", "#...#/...../.###./#...#/#...#/#...#/.###.", "#...#/...../#...#/#...#/#...#/#...#/.###.")
z("abcdefg", "..../..../.##./...#/.###/#..#/.###", "#.../#.../###./#..#/#..#/#..#/###.", "..../..../.###/#.../#.../#.../.###", "...#/...#/.###/#..#/#..#/#..#/.###", "..../..../.##./#..#/####/#.../.###", ".##/#../###/#../#../#../#..", "..../..../.###/#..#/#..#/#..#/.###/...#/.##.")
z("hijklmn", "#.../#.../###./#..#/#..#/#..#/#..#", "#/./#/#/#/#/#", ".#/../.#/.#/.#/.#/.#/.#/#.", "#.../#.../#..#/#.#./##../#.#./#..#", "#./#./#./#./#./#./.#", "...../...../##.#./#.#.#/#.#.#/#.#.#/#.#.#", "..../..../###./#..#/#..#/#..#/#..#")
z("opqrstu", "..../..../.##./#..#/#..#/#..#/.##.", "..../..../###./#..#/#..#/#..#/###./#.../#...", "..../..../.###/#..#/#..#/#..#/.###/...#/...#", ".../.../#.#/##./#../#../#..", "..../..../.###/#.../.##./...#/###.", ".#./.#./###/.#./.#./.#./..#", "..../..../#..#/#..#/#..#/#..#/.###")
z("vwxyz", "...../...../#...#/#...#/#...#/.#.#./..#..", "...../...../#...#/#...#/#.#.#/#.#.#/.#.#.", "...../...../#...#/.#.#./..#../.#.#./#...#", "..../..../#..#/#..#/#..#/#..#/.###/...#/.##.", "..../..../####/...#/.##./#.../####")
z("äöüß", "#..#/..../.##./...#/.###/#..#/.###", "#..#/..../.##./#..#/#..#/#..#/.##.", "#..#/..../#..#/#..#/#..#/#..#/.###", ".##./#..#/#..#/#.#./#..#/#..#/#.#.")
z("0123456789", ".###./#...#/#..##/#.#.#/##..#/#...#/.###.", ".#./##./.#./.#./.#./.#./###", ".###./#...#/....#/...#./..#../.#.../#####", ".###./#...#/....#/..##./....#/#...#/.###.", "...#./..##./.#.#./#..#./#####/...#./...#.", "#####/#..../####./....#/....#/#...#/.###.",
  ".###./#..../#..../####./#...#/#...#/.###.", "#####/....#/...#./..#../..#../..#../..#..", ".###./#...#/#...#/.###./#...#/#...#/.###.", ".###./#...#/#...#/.####/....#/....#/.###.")
z(".,:;!?-–+=/", "./././././#/#", "../../../../../.#/.#/#.", "././#/#/./#/#", "../../.#/.#/../.#/.#/#.", "#/#/#/#/#/./#", ".###./#...#/....#/..##./..#../...../..#..", ".../.../.../###/.../.../...", "...../...../...../#####/...../...../.....", "...../..#../..#../#####/..#../..#../.....", "..../..../####/..../####/..../....", "..#/..#/.#./.#./.#./#../#..")
z("()[]%&*#'\"_", ".#/#./#./#./#./#./.#", "#./.#/.#/.#/.#/.#/#.", "##/#./#./#./#./#./##", "##/.#/.#/.#/.#/.#/##", "##..#/##..#/...#./..#../.#.../#..##/#..##", ".##../#..#./#.#../.#.../#.#.#/#..#./.##.#", "...../#.#.#/.###./#####/.###./#.#.#/.....", ".#.#./.#.#./#####/.#.#./#####/.#.#./.#.#.", "#/#/./././.", "#.#/#.#/.../.../.../.../...", "...../...../...../...../...../...../#####")
z("·•„“”×→←€°✓", "././././#/./.", ".../.../###/###/###/.../...", ".../.../.../.../.../#.#/#.#/#.#", "#.#/#.#/#.#/.../.../.../...", "#.#/#.#/#.#/.../.../.../...", "...../...../#...#/.#.#./..#../.#.#./#...#", "...../..#../...#./#####/...#./..#../.....", "...../..#../.#.../#####/.#.../..#../.....", "..##./.#..#/###../.#.../###../.#..#/..##.", ".#./#.#/.#./.../.../.../...", "....../.....#/....#./#..#../.##.../.#..../......")
P = 100
def glyphe(b):
    s = TTGlyphPen(None)
    for r, zeile in enumerate(b):  # waagerechte Läufe zu Rechtecken; senkrecht gleiche Läufe zusammenfassen
        x = 0
        while x < len(zeile):
            if zeile[x] != "#": x += 1; continue
            e = x
            while e < len(zeile) and zeile[e] == "#": e += 1
            lauf = zeile[x:e]
            oben = r > 0 and len(b[r - 1]) == len(zeile) and b[r - 1][x:e] == lauf and (x == 0 or b[r - 1][x - 1] != "#") and (e == len(zeile) or b[r - 1][e] != "#")
            if not oben:
                h = 1
                while r + h < len(b) and b[r + h][x:e] == lauf and (x == 0 or b[r + h][x - 1] != "#") and (e >= len(b[r + h]) or b[r + h][e] != "#"): h += 1
                x0, x1, y1, y0 = x * P, e * P + 50, (7 - r) * P, (7 - r - h) * P  # +50: kräftige senkrechte Striche
                s.moveTo((x0, y0)); s.lineTo((x0, y1)); s.lineTo((x1, y1)); s.lineTo((x1, y0)); s.closePath()
            x = e
    return s.glyph()
namen = [".notdef", "space"] + [f"u{ord(c):04X}" for c in Z]
fb = FontBuilder(1000, isTTF=True); fb.setupGlyphOrder(namen)
fb.setupCharacterMap({32: "space", 160: "space", **{ord(c): f"u{ord(c):04X}" for c in Z}})
g = {".notdef": glyphe(["###", "#.#", "#.#", "#.#", "###"]), "space": TTGlyphPen(None).glyph(), **{f"u{ord(c):04X}": glyphe(b) for c, b in Z.items()}}
fb.setupGlyf(g)
fb.setupHorizontalMetrics({".notdef": (400, 0), "space": (300, 0), **{f"u{ord(c):04X}": (max(map(len, b)) * P + P + 50, g[f"u{ord(c):04X}"].xMin if hasattr(g[f"u{ord(c):04X}"], "xMin") else 0) for c, b in Z.items()}})
fb.setupHorizontalHeader(ascent=800, descent=-200); fb.setupNameTable({"familyName": "Schulpixel", "styleName": "Regular"}); fb.setupOS2(sTypoAscender=800, sTypoDescender=-200, usWinAscent=800, usWinDescent=200, sCapHeight=700, sxHeight=500); fb.setupPost()
d = io.BytesIO(); fb.save(d); daten = base64.b64encode(d.getvalue()).decode()
ziel = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "js", "schrift.js")
open(ziel, "w").write('''// Eigene Pixel-Schrift „Schulpixel“ für Überschriften, Namen und Zahlen (längere Texte bleiben normal, damit man sie am Beamer gut liest).
// Erzeugt von werkzeuge/schrift.py, nicht von Hand ändern. Fehlt ein Zeichen oder lädt die Schrift nicht, gilt sans-serif.
const Schrift = (function () {
  const DATEN = "''' + daten + '''";
  const NAME = "Schulpixel";
  if (typeof FontFace !== "undefined" && typeof document !== "undefined" && document.fonts)
    new FontFace(NAME, Uint8Array.from(atob(DATEN), (z) => z.charCodeAt(0)).buffer).load() /* als Daten statt als Adresse: hängt nicht an der CSP der Seite */.then((f) => document.fonts.add(f)).catch(() => {});
  // Schriftangabe für ctx.font; scharf bei Vielfachen von 10
  const px = (groesse) => Math.round(groesse) + "px " + NAME + ", sans-serif";
  return { NAME, px };
})();
if (typeof module !== "undefined") module.exports = Schrift;
''')
print(len(Z), "Zeichen,", len(daten) // 1024, "kB")
