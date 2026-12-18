# Grafik für das Spiel

Hier liegen die selbst gezeichneten Bilder (Sprites). Ins Spiel kommen sie mit Ticket #22.

## Regeln

- **Format:** PNG mit transparentem Hintergrund, **16×16** oder **32×32** Pixel
- **Ordner und Dateiname:** genau wie der KI-Platzhalter, nur ohne `ki-platzhalter/` – z. B. `gegner/vokabelheft.png`, `items/stift.png`, `kacheln/wand.png`. Was fehlt, steht in `WUNSCHLISTE.md`.
- **Keine Namen von Personen** – weder im Dateinamen noch im Bild. Keine echten Lehrkräfte oder Mitschüler als Figuren.
- **KI-Bilder sind vorerst akzeptiert** (`ki-platzhalter/`). Selbst gezeichnete Bilder sind willkommen und ersetzen den Platzhalter automatisch; nichts aus dem Internet ohne Erlaubnis.
- Zeichenprogramme: z. B. [Piskel](https://www.piskelapp.com) (im Browser) oder LibreSprite

## Umgebung: Boden, Wand und Deko (#71)

Damit Räume abwechslungsreicher aussehen, gibt es Varianten und Deko je Raumthema (sprachen, naturwissenschaften, mathe, sport, kunst, informatik). Alles ist optional: Fehlt ein Bild, bleibt der Boden bzw. die Wand wie bisher und die Deko wird weggelassen. Deko ist nur Optik und blockiert nichts.

| Was | Pfad | Größe | Hinweis |
|---|---|---|---|
| Bodenvariante | `kacheln/boden-<thema>-0.png` … `-3.png` | 32×32 | wie `parkett-0.png` (nur die oberen 24 Zeilen sieht man); `-0`, `-1` häufig, `-2` Fleck, `-3` Riss (zusammen etwa jede 15. Kachel) |
| Wandvariante | `kacheln/wand-<thema>-0.png` … `-2.png` | 32×32 | wie `wand.png`; `-2` selten (Fleck oder Riss) |
| Wanddeko | `wanddeko/<name>.png` (z. B. `tafel`, `uhr`, `fenster`) | 32×32 oder 64×32 (zwei Wandkacheln breit) | liegt auf transparentem Grund genau über der Wandkachel (Position wie `wand.png`), das Motiv in die Mitte |
| Randdeko | `randdeko/<name>.png` (z. B. `blumentopf`, `regal`, `globus`) | 32×32 | Unterkante des Bildes = Fußboden der Kachel; Figuren laufen darüber |

- **KI-Ersatz (#72):** Fehlt das eigene Bild, nimmt das Spiel für sieben Varianten eine vorhandene KI-Kachel (in der Themenfarbe getönt): `boden-sport-1` (boden-sport), `boden-kunst-1` (boden-kunst), `boden-mathe-1` (fliesen), `boden-informatik-2` (boden-informatik), `boden-naturwissenschaften-2` (labor), `wand-sport-1` und `wand-informatik-1` (mauer). Im Spiel stehen sie unter „Mehr Abwechslung gewünscht“ als „KI-Bild, gern selbst zeichnen“. Ein eigenes Bild mit dem Pfad der Variante ersetzt sie.
- Namen: nur Kleinbuchstaben ohne Umlaute, mit `-` statt Leerzeichen (`kartenstaender`, `poster-binaer`). Die vollständige Liste mit Namen und Pfaden steht in `WUNSCHLISTE.md` und im Spiel.
- Deko soll ruhig wirken: gedämpfte Farben, kein Schatten, kein Glanz. Sie darf nicht wie ein Gegner oder ein Gegenstand zum Einsammeln aussehen (keine Herzen, Münzen, Äpfel, keine Augen).

## Hochladen (ohne Git, im Browser)

1. Auf GitHub im Repo in den passenden Ordner gehen, z. B. `grafik/gegner`.
2. **Add file → Upload files**, die PNG-Datei hineinziehen.
3. Unten **„Create a new branch for this commit and start a pull request“** wählen, kurz beschreiben, was das Bild zeigt.
4. **Propose changes** → **Create pull request**.
5. Die Lehrkraft schaut das Bild an und gibt es frei. Erst dann ist es im Spiel-Repo.

Direkt auf `main` hochladen geht nicht – `main` ist geschützt, weil alles dort sofort öffentlich auf GitHub Pages erscheint.
