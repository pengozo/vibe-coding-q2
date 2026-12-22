# Schulschluss: Bilder, Musik und Töne zum Selbst-Erzeugen

Stand: 23.12.2026. Das Spiel ist ohne diese Dateien vollständig. Sie ersetzen, was gerade gezeichnet oder geliehen ist.

**So kommt es ins Spiel:** Datei mit genau diesem Namen erzeugen und per Pull Request oder direkt schicken. Eingebaut wird sie danach.

## 1. Bilder (PNG)

Für alle Bilder anhängen:
> 16-bit pixel art, crisp square pixels, no anti-aliasing, dark purple-black outlines (#241c32), warm limited palette, light from top left, no text, no letters, no watermark

| Datei | Größe im Spiel | Erzeugen in | Prompt |
|---|---|---|---|
| `grafik/boss/portraet-schulglocke.png` | 128 × 128, durchsichtig | 1024 × 1024 | Bust portrait of an angry living brass school bell as a boss monster, glowing red eyes, clapper as tongue, small hammers on both sides, facing slightly right, transparent background |
| `grafik/boss/portraet-ballmaschine.png` | 128 × 128, durchsichtig | 1024 × 1024 | Bust portrait of an evil tennis ball machine as a boss monster, blue metal body, cannon barrel mouth, glowing orange eyes, hopper full of yellow-green tennis balls on top, transparent background |
| `grafik/boss/portraet-turmuhr.png` | 128 × 128, durchsichtig | 1024 × 1024 | Portrait of a menacing living tower clock as a boss monster, golden rim, clock face as a face with angry eyes, gears at the sides, small blue roof, transparent background |
| `grafik/boss/portraet-funktionator.png` | 128 × 128, durchsichtig | 1024 × 1024 | Bust portrait of a robot mathematician boss, dark blue armor, protractor as a golden crown, glowing green eyes, holding a giant pencil, transparent background |
| `grafik/menue/sieg.png` | 320 × 144 | 1920 × 864 | Wide view of a brick school building with clock tower at sunset on the right, open door with warm light, paved schoolyard leading to the viewer, trees and fence on the left, calm left half, no people |

Beim Siegbild muss die **linke Hälfte ruhig** bleiben (dort liegt das Zeugnis), und vor der Tür muss Platz für die Figuren sein.

## 2. Musik (MP3, ohne Gesang, nahtlos als Schleife, 60 bis 90 Sekunden)

| Datei | Wofür | Bisher geliehen von | Prompt |
|---|---|---|---|
| `ton/musik/boss_funktionator.mp3` | Kampf gegen den Funktionator | Ballmaschine | Intense chiptune boss battle music, 150 bpm, minor key, precise arpeggios like a calculating machine, rising and falling sine-like melody, driving drums, instrumental, seamless loop |
| `ton/musik/mathe_finale.mp3` | Räume im Mathe-Finale | Schule 3 | Mysterious chiptune exploration music, 110 bpm, clockwork pulse, cool synth arpeggios, slightly tense, final level feeling, instrumental, seamless loop |

## 3. Töne (MP3, kurz, ohne Stille am Anfang)

| Datei | Wann | Länge | Prompt |
|---|---|---|---|
| `ton/ereignis_feueralarm.mp3` | Feueralarm beginnt | 1,5 s | Short retro game fire alarm, two-tone school siren, not painful, 8-bit |
| `ton/ereignis_stromausfall.mp3` | Licht geht aus | 1 s | Power going out, electric hum dropping in pitch, relay click, 8-bit game sound |
| `ton/ereignis_vertretung.mp3` | Vertretungsstunde | 1 s | School PA announcement chime, three friendly notes, 8-bit |
| `ton/ereignis_gewischt.mp3` | Frisch gewischt | 1 s | Wet mop swipe on floor with a small squeak, cartoon game sound |
| `ton/ereignis_hitzefrei.mp3` | Hitzefrei | 1,5 s | Happy short summer jingle, sparkling, children celebrate feeling without voices, 8-bit |

## Reihenfolge

1. Musik für den Funktionator
2. Die fünf Töne
3. Bossporträts
4. Musik fürs Mathe-Finale, Siegbild
