#!/usr/bin/env python3
"""Erzeugt Soundeffekte für das Spiel mit der ElevenLabs-API (Sound Effects).

Der API-Schlüssel liegt NICHT im Repo, sondern in ~/.config/tero/elevenlabs.key
(oder in der Umgebungsvariable ELEVENLABS_API_KEY). Er wird nur gelesen, nie ausgegeben.

Aufruf:
  python3 werkzeuge/ton_erzeugen.py            # erzeugt alle fehlenden Töne aus TOENE
  python3 werkzeuge/ton_erzeugen.py wurf tuer  # nur diese (fehlende)
  python3 werkzeuge/ton_erzeugen.py --neu wurf # vorhandene Datei überschreiben
  python3 werkzeuge/ton_erzeugen.py --liste    # nur anzeigen, was erzeugt würde

Ergebnis: ton/<name>.mp3. Vorhandene Dateien werden übersprungen (spart Guthaben).
Beschreibungen auf Englisch, weil das Modell damit am besten klingt.
"""
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

WURZEL = Path(__file__).resolve().parent.parent
ZIEL = WURZEL / "ton"
SCHLUESSEL = Path.home() / ".config" / "tero" / "elevenlabs.key"
API = "https://api.elevenlabs.io/v1/sound-generation"

# name: (Beschreibung, Dauer in Sekunden; die API verlangt 0,5 bis 30 s)
TOENE = {
    "wurf": ("quick light whoosh of a paper airplane being thrown, short, video game sound effect", 0.5),
    "schlag": ("fast swish of a wooden ruler swung through the air, short snappy, video game sound effect", 0.5),
    "treffer_gegner": ("soft cartoon thud of paper hitting an object, short, retro video game hit sound", 0.5),
    "gegner_besiegt": ("cartoon poof with a small sparkle, enemy defeated, short retro video game sound", 0.7),
    "treffer_figur": ("player gets hurt, short punchy low impact with a quick descending blip, retro video game", 0.5),
    "aufstieg": ("cheerful rising arpeggio chime, level up, bright, 8-bit style video game jingle", 1.2),
    "gegenstand": ("short bright pickup chime, item collected, retro video game sound", 0.5),
    "tuer": ("classroom wooden door opening with a short creak and click, video game sound effect", 0.8),
    "glocke": ("loud old school bell ringing briefly, metallic clang, single short ring", 1.5),
    "ballmaschine": ("tennis ball launcher machine firing a ball, pneumatic thump pop, short", 0.5),
}


def schluessel():
    k = os.environ.get("ELEVENLABS_API_KEY") or (SCHLUESSEL.read_text().strip() if SCHLUESSEL.exists() else "")
    if not k:
        sys.exit("Kein Schlüssel: ~/.config/tero/elevenlabs.key fehlt (der Schlüssel gehört nicht ins Repo).")
    return k


def erzeuge(name, text, dauer):
    daten = json.dumps({"text": text, "duration_seconds": dauer, "prompt_influence": 0.5}).encode()
    req = urllib.request.Request(API + "?output_format=mp3_44100_128", data=daten,
                                 headers={"xi-api-key": schluessel(), "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=120) as antwort:
            (ZIEL / f"{name}.mp3").write_bytes(antwort.read())
    except urllib.error.HTTPError as e:  # Fehlertext der API zeigen (enthält nie den Schlüssel)
        sys.exit(f"{name}: HTTP {e.code} {e.read().decode(errors='replace')[:300]}")


def main(argv):
    neu = "--neu" in argv
    namen = [a for a in argv if not a.startswith("--")] or list(TOENE)
    unbekannt = [n for n in namen if n not in TOENE]
    if unbekannt:
        sys.exit("Unbekannt: " + ", ".join(unbekannt))
    ZIEL.mkdir(exist_ok=True)
    offen = [n for n in namen if neu or not (ZIEL / f"{n}.mp3").exists()]
    for n in offen:
        print(f"{n:16} {TOENE[n][1]:4.1f} s  {TOENE[n][0]}")
    if "--liste" in argv:
        return
    for n in offen:
        erzeuge(n, *TOENE[n])
        print("erzeugt:", f"ton/{n}.mp3")


if __name__ == "__main__":
    main(sys.argv[1:])
