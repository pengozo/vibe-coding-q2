"""Zeichnet das Zeichen der Ausweichrolle für die Anzeige (hud/rolle.png, 16×16): zusammengerollte Figur mit Schwungbogen.
Aufruf: python3 werkzeuge/animation/hud.py"""
from pathlib import Path
from PIL import Image

FARBEN = {"K": "#241c32", "G": "#ffca43", "H": "#ffeb7b", "B": "#1884af", "C": "#32bed2", "S": "#ffd9a8", "N": "#34425c"}
ROLLE = """
......KKKKK.....
....KKGGGGGKK...
...KGGHKKKGGGK..
..KGHKK...KKGGK.
..KGK.......KGGK
.KGK..KKKK.KKGKK
.KGK.KNNNNKKGGGK
.KK.KNNSSNK.KGK.
....KNSSKSK..K..
..K.KCCSSBK.....
.KGKKCCCBBK..KK.
KGGGKKCBBK..KGK.
KKGKKKKKK..KGHK.
.KGGK....KKGHK..
..KGGKKKKGGHK...
...KKGGGGGKK....
"""
bild = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
for y, zeile in enumerate(ROLLE.strip().split("\n")):
    for x, z in enumerate(zeile):
        if z != ".":
            bild.putpixel((x, y), tuple(int(FARBEN[z][i:i + 2], 16) for i in (1, 3, 5)) + (255,))
bild.save(Path(__file__).resolve().parents[2] / "grafik/ki-platzhalter/hud/rolle.png")
