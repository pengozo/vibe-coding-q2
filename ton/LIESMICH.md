# Töne

Die Töne liegen als kurze `mp3`-Dateien in diesem Ordner. Das Spiel spielt sie ab, sobald das Ereignis passiert
(erst nach dem ersten Klick oder Tastendruck, so will es der Browser). Fehlt eine Datei, bleibt es für diesen Ton still.

| Datei | Wann sie spielt | Mindestabstand |
|---|---|---|
| `wurf.mp3` | Die Figur wirft | 110 ms |
| `schlag.mp3` | Die Figur schlägt | 110 ms |
| `treffer_gegner.mp3` | Ein Gegner wird getroffen (aber nicht besiegt) | 220 ms |
| `gegner_besiegt.mp3` | Ein Gegner wird besiegt | 120 ms |
| `treffer_figur.mp3` | Die Figur verliert ein Herz | 250 ms |
| `aufstieg.mp3` | Die Figur steigt eine Stufe auf | 600 ms |
| `gegenstand.mp3` | Die Figur hebt einen Gegenstand auf | 120 ms |
| `muenze.mp3` | Die Figur hebt eine Münze auf (Datei fehlt noch, bleibt still) | 60 ms |
| `kauf.mp3` | Die Figur kauft im Schulkiosk (Datei fehlt noch, bleibt still) | 300 ms |
| `tuer.mp3` | Die Türen gehen auf (alle Gegner besiegt) | 600 ms |
| `glocke.mp3` | Ein Endgegner wechselt in eine neue Phase | 800 ms |
| `ballmaschine.mp3` | Die Ballmaschine (Endgegner Schule 2) schießt Bälle | 450 ms |
| `ereignis_feueralarm.mp3`, `ereignis_stromausfall.mp3`, `ereignis_vertretung.mp3`, `ereignis_gewischt.mp3`, `ereignis_hitzefrei.mp3` | Das Raumereignis beginnt | 1500 ms |

Der Mindestabstand verhindert Klangbrei, wenn viele Ereignisse gleichzeitig kommen.

## Tasten

- **M**: alle Töne aus / an
- **+** und **−**: lauter / leiser (Stufen von 10 %)

Die Einstellung bleibt im Browser gespeichert (`schulschluss-ton`).

## Eigene Töne

1. Eine eigene Datei mit **genau dem gleichen Namen** in diesen Ordner legen (die alte ersetzen).
2. Format `mp3`, kurz (unter 1,5 Sekunden), nicht zu laut.
3. Nur eigene Aufnahmen oder Töne, die ihr verwenden dürft. Keine fremden Aufnahmen ohne Erlaubnis.
4. Seite neu laden (Strg+Umschalt+R), damit der Browser die neue Datei holt.

## Töne erzeugen

`werkzeuge/ton_erzeugen.py` erzeugt die Töne mit ElevenLabs (`python3 werkzeuge/ton_erzeugen.py --liste` zeigt, was fehlt).
Der API-Schlüssel liegt außerhalb des Repos und kommt nie hinein.

Feueralarm, Stromausfall und Durchsage berechnet `werkzeuge/toene_rechnen.py` (der Generator traf sie nicht).

## Musik (#50)

Im Ordner `musik/`, alles `mp3`, ohne Gesang:

| Datei | Wann sie spielt |
|---|---|
| `schule1.mp3`, `schule2.mp3` | Schleife (60 s) während des Laufs in Schule 1 bzw. 2 |
| `boss_glocke.mp3`, `boss_ballmaschine.mp3` | Schleife (60 s), sobald im Raum ein Endgegner lebt und die Ankunftsruhe vorbei ist; nach dem Sieg zurück zur Schleife der Schule |
| `mathe_finale.mp3`, `boss_funktionator.mp3` | Schleife im Mathe-Finale bzw. gegen den Funktionator, mit `werkzeuge/toene_rechnen.py --schleife` im Takt geschnitten |
| `sieg.mp3`, `vorbei.mp3` | Jingle (10 s), einmal bei Sieg bzw. „Run vorbei“, danach Stille |

Auf dem Titelbild ist es still. Stücke wechseln mit etwa 0,8 Sekunden Überblendung; Pause (Esc) dämpft auf etwa 30 %.
Es spielt erst nach der ersten Eingabe (Browser-Regel). Eine Musikdatei wird erst geladen, wenn sie gebraucht wird; fehlt sie, bleibt es still.

Tasten: **M** schaltet auch die Musik stumm (wie die Töne), **,** und **.** machen die Musik leiser / lauter (Stufen von 5 %). Gespeichert unter `schulschluss-musik`.

Herkunft: erzeugt mit ElevenLabs Music über den bezahlten Zugang der Lehrkraft (kommerziell nutzbar), mit `python3 werkzeuge/ton_erzeugen.py --musik`.
Der API-Schlüssel liegt außerhalb des Repos und kommt nie hinein. Eigene Stücke: gleicher Dateiname, mp3, nahtlos schleifend, höchstens 1 MB.
