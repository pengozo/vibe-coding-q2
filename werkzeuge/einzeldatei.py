#!/usr/bin/env python3
"""Packt das ganze Spiel in EINE HTML-Datei: build/schulschluss.html.

Zweck: Einbettung als "Simulation" auf der Lernplattform der Schule (iframe-Sandbox
ohne allow-same-origin, CSP default-src 'none'; script/style inline, img/font data:,
media data:/blob:, höchstens 2 MB, nichts von außen).

Aufruf:  python3 werkzeuge/einzeldatei.py [--theme light|dark]   (--theme wird ignoriert)
Was passiert:
  - index.html ist die Basis; alle <script src="js/..."> werden inline eingesetzt (Reihenfolge bleibt).
    Reine Kommentarzeilen (//) im Code entfallen dabei, der Kopfkommentar jeder Datei bleibt (spart rund 100 kB).
  - Bilder: die tatsächlich geladenen Pfade (js/bilder.js wird in Node mit einer Attrappe für Image
    ausgeführt) und alle ton/*.mp3 kommen als data:-Adressen in window.EINGEBETTET (vor den Skripten);
    bilder.js und ton.js fragen dort zuerst nach. Fehlt ein Bild (eigenes grafik/ gibt es nicht),
    steht data:, im Eintrag: der Browser meldet einen Ladefehler, keine CSP-Verletzung.
  - Musik (ton/musik/*.mp3) wird mit ffmpeg verkleinert (mono, 22 kHz, 24 kbit/s, Lo-Fi passt zum 8-Bit-Stil)
    und ebenfalls eingebettet; ohne ffmpeg oder mit --ohne-musik bleibt sie draußen, das Spiel läuft dann still.
  - Selbstprüfung nach den Regeln der Plattform (src/content/simulation-rules.ts); bei Verstoß oder
    mehr als 2 MB Abbruch mit Fehlermeldung.
Ohne Netz laufen nur lokale Teile; Speicher (localStorage) wirft in der Sandbox und wird im Spiel abgefangen.
"""
import base64
import json
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile

WURZEL = pathlib.Path(__file__).resolve().parent.parent
AUSGABE = WURZEL / "build" / "schulschluss.html"
MAX_BYTES = 5_000_000  # Ausnahme der Plattform für sim-schulschluss.html (Entscheidung 18.12.2026), sonst 2 MB

# Regeln der Plattform (src/content/simulation-rules.ts, VERBOTEN) nachgebaut
VERBOTEN = [
    (r'<script\b[^>]*\ssrc\s*=', '<script src> lädt in der Sandbox nicht'),
    (r'<link\b[^>]*\shref\s*=\s*["\']?\s*(?!data:)[^\s"\'>]', '<link href> lädt in der Sandbox nicht'),
    (r'\s(?:src|srcset|poster|data)\s*=\s*["\']?\s*(?:https?:)?//', 'Verweis nach außen (src="http...")'),
    (r'url\(\s*["\']?\s*(?:https?:)?//', 'url(http...) in CSS'),
    (r'@import\b', '@import in CSS'),
    (r'http-equiv\s*=\s*["\']?\s*refresh', '<meta http-equiv="refresh">'),
]


def data_uri(pfad, mime):
    return "data:" + mime + ";base64," + base64.b64encode(pfad.read_bytes()).decode("ascii")


def bildpfade():
    """Alle Pfade, die js/bilder.js zu laden versucht (Node, Image-Attrappe, die jeden Versuch scheitern lässt)."""
    skript = (
        "const p=new Set();global.Image=class{set src(v){p.add(v);setTimeout(()=>this.onerror&&this.onerror(),0)}};"
        "global.window={};require('./js/bilder.js');setTimeout(()=>console.log(JSON.stringify([...p])),200);"
    )
    aus = subprocess.check_output(["node", "-e", skript], cwd=WURZEL, text=True)
    return json.loads(aus)


def umgebungspfade():
    """Pfade der Umgebungsbilder (Varianten, Deko; #71) aus Bilder.umgebungPfade(). Sie laden erst bei Bedarf; hier zählen nur die, die es gibt."""
    skript = "global.window={};console.log(JSON.stringify(require('./js/bilder.js').umgebungPfade()))"
    return json.loads(subprocess.check_output(["node", "-e", skript], cwd=WURZEL, text=True))


def ohne_zeilenkommentare(js):
    """Spart Platz (Grenze 2 MB): Zeilen, die nur aus einem //-Kommentar bestehen, entfallen, außer im Kopf der Datei
    (bis zur ersten Code-Zeile). Code und Kommentare am Zeilenende bleiben. Sicher, weil die Skripte keine mehrzeiligen
    Template-Strings haben (eine Zeile mit // kann also nie mitten in einer Zeichenkette stehen)."""
    zeilen, im_kopf = [], True
    for zeile in js.split("\n"):
        kommentar = re.match(r"\s*//", zeile) is not None
        if im_kopf and zeile.strip() and not kommentar:
            im_kopf = False
        if kommentar and not im_kopf:
            continue
        zeilen.append(zeile)
    return "\n".join(zeilen)


def selbstpruefung(html):
    probleme = [grund for muster, grund in VERBOTEN if re.search(muster, html, re.I)]
    groesse = len(html.encode("utf-8"))
    if groesse > MAX_BYTES:
        probleme.append("%d Bytes, höchstens %d erlaubt" % (groesse, MAX_BYTES))
    return probleme


def bauen():
    html = (WURZEL / "index.html").read_text(encoding="utf-8")

    eingebettet = {}
    fehlend = 0
    for pfad in bildpfade():
        datei = WURZEL / pfad
        if datei.is_file():
            eingebettet[pfad] = data_uri(datei, "image/png")
        else:
            eingebettet[pfad] = "data:,"
            fehlend += 1
    for pfad in umgebungspfade():  # nur vorhandene: fehlende nicht einbetten (bilder.js fragt sie dann gar nicht erst an)
        if (WURZEL / pfad).is_file():
            eingebettet[pfad] = data_uri(WURZEL / pfad, "image/png")
    for datei in sorted((WURZEL / "ton").glob("*.mp3")):  # nur oberste Ebene: ton/musik/ bleibt draußen
        if not shutil.which("ffmpeg"):
            eingebettet["ton/" + datei.name] = data_uri(datei, "audio/mpeg")
            continue
        with tempfile.TemporaryDirectory() as tmp:  # kleiner gerechnet (mono, 48 kbit/s), sonst wird die Datei größer als 5 MB
            klein = pathlib.Path(tmp) / datei.name
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(datei), "-ac", "1", "-b:a", "48k", "-map_metadata", "-1", str(klein)], check=True)
            eingebettet["ton/" + datei.name] = data_uri(klein, "audio/mpeg")
    if "--ohne-musik" not in sys.argv and shutil.which("ffmpeg"):
        with tempfile.TemporaryDirectory() as tmp:
            for datei in sorted((WURZEL / "ton" / "musik").glob("*.mp3")):
                if datei.stem in ("nachsitzen", "boss_schule", "boss_funktionator"):  # zu groß für 5 MB, das Ersatzstück spielt (Musik.RUECKFALL)
                    continue
                klein = pathlib.Path(tmp) / datei.name
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(datei), "-ac", "1", "-ar", "22050",
                                "-b:a", "24k", "-map_metadata", "-1", str(klein)], check=True)
                eingebettet["ton/musik/" + datei.name] = data_uri(klein, "audio/mpeg")

    def skript(treffer):
        js = ohne_zeilenkommentare((WURZEL / treffer.group(1)).read_text(encoding="utf-8"))
        js = re.sub(r"</(script)", r"<\\/\1", js, flags=re.I)  # nie ein vorzeitiges Ende des Tags
        return "<script>\n" + js + "\n</script>"

    html, n = re.subn(r'<script\s+src="(js/[^"?]+)(?:\?[^"]*)?"\s*></script>', lambda m: skript(m), html)
    if n == 0:
        sys.exit("Fehler: keine <script src=\"js/...\"> in index.html gefunden")

    tabelle = json.dumps(eingebettet, separators=(",", ":")).replace("</", "<\\/")
    html = html.replace("<script>", "<script>\nwindow.EINGEBETTET = " + tabelle + ";\n</script>\n<script>", 1)

    probleme = selbstpruefung(html)
    groesse = len(html.encode("utf-8"))
    if probleme:
        sys.exit("Fehler: " + "; ".join(probleme))
    AUSGABE.parent.mkdir(exist_ok=True)
    AUSGABE.write_text(html, encoding="utf-8")
    print("%s: %d kB (%d Skripte, %d Einträge, %d Bilder fehlen -> data:,)" % (AUSGABE.relative_to(WURZEL), groesse // 1000, n, len(eingebettet), fehlend))


if __name__ == "__main__":
    bauen()
