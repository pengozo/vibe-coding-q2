# Grafik für das Spiel

Hier liegen die selbst gezeichneten Bilder (Sprites). Ins Spiel kommen sie mit Ticket #22.

## Regeln

- **Format:** PNG mit transparentem Hintergrund, **16×16** oder **32×32** Pixel
- **Ordner und Dateiname:** genau wie der KI-Platzhalter, nur ohne `ki-platzhalter/` – z. B. `gegner/vokabelheft.png`, `items/stift.png`, `kacheln/wand.png`. Was fehlt, steht in `WUNSCHLISTE.md`.
- **Keine Namen von Personen** – weder im Dateinamen noch im Bild. Keine echten Lehrkräfte oder Mitschüler als Figuren.
- **Nur selbst gezeichnet** – keine KI-Bilder, nichts aus dem Internet. Ausnahme: `ki-platzhalter/` enthält KI-Bilder als Übergang; ein selbst gezeichnetes Bild ersetzt den Platzhalter.
- Zeichenprogramme: z. B. [Piskel](https://www.piskelapp.com) (im Browser) oder LibreSprite

## Hochladen (ohne Git, im Browser)

1. Auf GitHub im Repo in den passenden Ordner gehen, z. B. `grafik/gegner`.
2. **Add file → Upload files**, die PNG-Datei hineinziehen.
3. Unten **„Create a new branch for this commit and start a pull request“** wählen, kurz beschreiben, was das Bild zeigt.
4. **Propose changes** → **Create pull request**.
5. Die Lehrkraft schaut das Bild an und gibt es frei. Erst dann ist es im Spiel-Repo.

Direkt auf `main` hochladen geht nicht – `main` ist geschützt, weil alles dort sofort öffentlich auf GitHub Pages erscheint.
