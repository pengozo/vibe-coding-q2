#!/usr/bin/env python3
"""Setzt an alle <script src="js/...">-Tags in index.html dieselbe Version (?v=...).

Warum: GitHub Pages und Browser (vor allem Safari/iPad) behalten alte JS-Dateien im Zwischenspeicher.
Ändert sich ?v=, holt der Browser alle Skripte neu, und es werden nie alte und neue Dateien gemischt.
Aufruf vor jedem Push:  python3 werkzeuge/version_setzen.py          (Wert = kurzer Git-Hash von HEAD + Datum)
                        python3 werkzeuge/version_setzen.py abc123   (eigener Wert)
Läuft auch über file://, weil Browser die Query bei lokalen Dateien ignorieren.
"""
import datetime
import pathlib
import re
import subprocess
import sys

index = pathlib.Path(__file__).resolve().parent.parent / "index.html"

if len(sys.argv) > 1:
    version = sys.argv[1]
else:
    try:
        kurz = subprocess.check_output(["git", "rev-parse", "--short", "HEAD"], cwd=index.parent, text=True).strip()
    except Exception:
        kurz = "lokal"
    version = datetime.date.today().strftime("%Y%m%d") + "-" + kurz

if not re.fullmatch(r"[A-Za-z0-9._-]+", version):
    sys.exit("Ungültige Version: " + version)

text = index.read_text(encoding="utf-8")
neu, n = re.subn(r'(<script src="js/[A-Za-z0-9_.-]+?\.js)(?:\?v=[^"]*)?"', lambda m: m.group(1) + "?v=" + version + '"', text)
index.write_text(neu, encoding="utf-8")
print(f"{n} Skript-Tags auf ?v={version} gesetzt")
