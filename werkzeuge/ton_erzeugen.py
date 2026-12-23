#!/usr/bin/env python3
"""Erzeugt Soundeffekte für das Spiel mit der ElevenLabs-API (Sound Effects).

Der API-Schlüssel liegt NICHT im Repo, sondern in ~/.config/tero/elevenlabs.key
(oder in der Umgebungsvariable ELEVENLABS_API_KEY). Er wird nur gelesen, nie ausgegeben.

Aufruf:
  python3 werkzeuge/ton_erzeugen.py            # erzeugt alle fehlenden Töne aus TOENE
  python3 werkzeuge/ton_erzeugen.py wurf tuer  # nur diese (fehlende)
  python3 werkzeuge/ton_erzeugen.py --neu wurf # vorhandene Datei überschreiben
  python3 werkzeuge/ton_erzeugen.py --liste    # nur anzeigen, was erzeugt würde

  python3 werkzeuge/ton_erzeugen.py --musik    # Musik aus MUSIK nach ton/musik/ (ElevenLabs Music)

Ergebnis: ton/<name>.mp3 bzw. ton/musik/<name>.mp3. Vorhandene Dateien werden übersprungen (spart Guthaben).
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
    "muenze": ("tiny bright coin pickup chime, single short metallic ding, retro video game", 0.5),
    "kauf": ("cheerful cash register purchase sound, short ka-ching, retro video game", 0.7),
    "ballmaschine": ("tennis ball launcher machine firing a ball, pneumatic thump pop, short", 0.5),
    "rolle": ("quick cloth rustle and soft thump of a character doing a dodge roll on a floor, short, retro video game sound effect", 0.5),
    # Schule 3 (#77)
    "uhr_strahl": ("sci-fi energy beam sweeping like a giant clock hand, rising electric whoosh with a ticking pulse, short, retro video game sound effect", 1.0),
    "glocke_schlag": ("single deep heavy church tower bell strike, low resonant boom with a short decay, video game sound effect", 1.5),
    "klappe": ("metal hatch flap opening and slamming shut with a clang, short, video game sound effect", 0.6),
    "glas_platzt": ("glass test tube shattering, short sharp glass break with tiny tinkles, video game sound effect", 0.7),
    "buecher_kippen": ("stack of heavy books toppling over and thudding onto a wooden floor, short, video game sound effect", 1.0),
    "note": ("single short bright musical note pluck, xylophone-like blip, retro video game sound effect", 0.5),
    # Synergien (#67, #70): Dateiname = id der Synergie, ein kurzer Ton beim Auslösen
    "doppelterUmschlag": ("soft magical recharge shimmer with a quick paper shield snapping back up, short, retro video game sound effect", 0.8),
    "magnetKreis": ("low magnetic hum with a soft rubbery sweep pulling small coins inward, short, retro video game sound effect", 0.8),
    "farbenfleck": ("wet splat of a paint blob followed by a bright highlighter squeak, short, cartoon video game sound effect", 0.6),
    "helferFaecher": ("three quick paper airplane whooshes in a spread fan, short, light video game sound effect", 0.6),
    "rueckbahn": ("boomerang whoosh returning with a small rubbery bounce off a wall, short, cartoon video game sound effect", 0.8),
    "klebepfuetze": ("thick sticky gum squelch with a gooey stretch and pop, short, cartoon video game sound effect", 0.8),
    "paradeNavi": ("wooden ruler smack that deflects a projectile, followed by a rising seeking zip, short, retro video game sound effect", 0.8),
    "alarmwelle": ("emergency alarm button beep followed by a loud whistle shockwave pushing everything away, short, retro video game sound effect", 1.0),
    "konfettiFoto": ("camera shutter click followed by a confetti burst popper with a sparkly jingle, short, cheerful video game sound effect", 1.0),
    "wirbelSchwamm": ("swirling vortex whoosh of many small objects being sucked together, then a soft sponge squelch, short, retro video game sound effect", 0.9),
    "sammelschlag": ("deep magnetic pull rising in pitch, then a heavy boom impact with a short rumble, short, retro video game sound effect", 1.2),
    "eisfarbe": ("crackling ice freezing over with a bright marker pen squeak and a glassy chime, short, retro video game sound effect", 0.8),
    "blendstrahl": ("bright projector light flash with a high humming beam sweep and a quick ink splash zap, short, retro video game sound effect", 0.7),
    # Easy Mode (#83): leises Rasseln beim Umschalten auf dem Titel
    "rassel": ("soft gentle baby rattle shake, two quick quiet plastic bead rattles, cute and calm, short video game menu sound effect", 0.6),
    # Raumereignisse (#104): ein Ton, wenn das Ereignis beginnt
    "ereignis_feueralarm": ("short retro video game fire alarm, two-tone school siren, clear but not painful, 8-bit, starts immediately", 1.5),
    "ereignis_stromausfall": ("power going out, electric hum quickly dropping in pitch, then a relay click, retro video game sound effect, starts immediately", 1.0),
    "ereignis_vertretung": ("school public address chime, three friendly bell notes, retro video game sound effect, starts immediately", 1.2),
    "ereignis_gewischt": ("wet mop swipe across a floor with a small squeak, cartoon video game sound effect, starts immediately", 1.0),
    "ereignis_hitzefrei": ("happy short sparkling summer jingle, bright 8-bit arpeggio, joyful, no voices, starts immediately", 1.5),
    # Dark Mode (#113)
    "untot_auf": ("dry bones and dusty paper rattling as something rises from the floor, short low spooky groan without words, cartoon spooky, not scary, retro video game sound effect, starts immediately", 0.9),
    "knochen": ("wooden xylophone bone clack, two quick loud hollow knocks, cartoon skeleton, retro video game sound effect, starts immediately", 0.5),
    "schule_bruell": ("huge old haunted building growl, creaking wooden beams and rusty pipes, deep rumble, cartoon monster, no words, retro video game sound effect, starts immediately", 1.5),
    "zunge": ("big wet cartoon tongue lashing out, whip whoosh with a slap at the end, retro video game sound effect, starts immediately", 0.7),
    "lampe_klirrt": ("ceiling lamp crashing onto the floor, glass shattering with an electric fizzle, short, retro video game sound effect, starts immediately", 0.8),
    "aufwachen": ("eerie distant school bell slowly bending down in pitch, then a flickering neon light buzz, quiet and mysterious, starts immediately", 2.0),
}

# Musik (#50): name: (Beschreibung, Länge in Sekunden). Ohne Gesang, als Schleife gedacht.
MUSIK = {
    "schule1": ("playful upbeat chiptune loop for a school hallway in a pixel art roguelike, 8-bit lead with soft synth pads, light drums, 110 bpm, instrumental, no vocals, seamless loop", 60),
    "schule2": ("energetic chiptune loop for a sports hall and art room level in a pixel art roguelike, punchy drums, quirky melody, 124 bpm, instrumental, no vocals, seamless loop", 60),
    "boss_glocke": ("intense 8-bit boss battle music, ticking clock motif and ringing bell accents, driving bass, 150 bpm, instrumental, no vocals, seamless loop", 60),
    "boss_ballmaschine": ("intense chiptune boss battle music, mechanical pumping bass, stadium energy, fast arpeggios, 156 bpm, instrumental, no vocals, seamless loop", 60),
    "schule3": ("mysterious chiptune loop for a music room, chemistry lab and library in a pixel art roguelike, bubbling arpeggios, soft organ pads, light tension, playful but eerie melody, 118 bpm, instrumental, no vocals, seamless loop", 60),
    "boss_turmuhr": ("intense 8-bit boss battle music, loud ticking clock tower, deep bell strikes, driving bass, urgent arpeggios, 160 bpm, instrumental, no vocals, seamless loop", 60),
    "boss_funktionator": ("intense chiptune boss battle music against a robot mathematician, minor key, precise arpeggios like a calculating machine, rising and falling sine-like lead melody, driving drums and bass, 150 bpm, instrumental, no vocals, seamless loop", 60),
    "mathe_finale": ("mysterious chiptune exploration music for the final level, clockwork pulse, cool synth arpeggios, slightly tense, 110 bpm, instrumental, no vocals, seamless loop", 60),
    # Dark Mode (#113)
    "nachsitzen": ("dark eerie chiptune exploration loop for an abandoned school at night in a pixel art roguelike, slow detuned music box melody, low drone bass, distant dripping percussion, minor key, uneasy but not aggressive, 84 bpm, instrumental, no vocals, seamless loop", 60),
    "boss_schule": ("dramatic dark chiptune final boss battle music against a living haunted school building, heavy distorted bass, church organ chords, broken school bell motif, relentless drums, minor key, 140 bpm, instrumental, no vocals, seamless loop", 60),
    "sieg_schulschluss": ("short triumphant 8-bit victory jingle, school is out for summer holidays feeling, ringing school bell, joyful and celebratory, ends on a clear final chord, instrumental", 10),
    "sieg": ("short triumphant 8-bit victory fanfare, bright and happy, ends on a clear final chord, instrumental", 10),
    "vorbei": ("short sad 8-bit game over jingle, slow descending melody, ends quietly, instrumental", 10),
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


def erzeuge_musik(name, text, sekunden):
    daten = json.dumps({"prompt": text, "music_length_ms": sekunden * 1000, "model_id": "music_v1"}).encode()
    req = urllib.request.Request("https://api.elevenlabs.io/v1/music?output_format=mp3_44100_96", data=daten,
                                 headers={"xi-api-key": schluessel(), "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=300) as antwort:
            (ZIEL / "musik" / f"{name}.mp3").write_bytes(antwort.read())
    except urllib.error.HTTPError as e:
        sys.exit(f"{name}: HTTP {e.code} {e.read().decode(errors='replace')[:300]}")


def main_musik(argv):
    neu = "--neu" in argv
    namen = [a for a in argv if not a.startswith("--")] or list(MUSIK)
    (ZIEL / "musik").mkdir(parents=True, exist_ok=True)
    for n in namen:
        if n not in MUSIK:
            sys.exit("Unbekannt: " + n)
        if neu or not (ZIEL / "musik" / f"{n}.mp3").exists():
            print(f"{n:18} {MUSIK[n][1]:3d} s")
            if "--liste" not in argv:
                erzeuge_musik(n, *MUSIK[n])
                print("erzeugt:", f"ton/musik/{n}.mp3")


def main(argv):
    if "--musik" in argv:
        return main_musik(argv)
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
