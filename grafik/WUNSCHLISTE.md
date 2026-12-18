# Wunschliste: Bilder, die der Kurs zeichnen kann (#22)

Jedes Bild hier ersetzt einen KI-Platzhalter. **Gleicher Pfad wie in `grafik/ki-platzhalter/`, nur ohne `ki-platzhalter/`.**
Beispiel: `grafik/ki-platzhalter/gegner/kopierer.png` → selbst gezeichnet als `grafik/gegner/kopierer.png`.
Das Spiel nimmt automatisch das eigene Bild, sobald es da ist. Größe und Blickrichtung am besten vom Platzhalter abschauen.
Regeln und Hochladen: `grafik/LIESMICH.md`. Stand: noch **0 von 309** Bildern selbst gezeichnet.

## Priorität 1 – sieht man ständig (~30 Bilder, gut für den Einstieg)
- **Boden und Raum:** `kacheln/parkett-0.png`, `kacheln/parkett-1.png`, `kacheln/parkett-2.png`, `kacheln/wand.png`, `raum/tisch.png`, `raum/treppe.png`, `raum/tuer-auf.png`, `raum/tuer-zu.png`
- **Gegner (Grundbild):** `gegner/basketball.png`, `gegner/beamer.png`, `gegner/farbtopf.png`, `gegner/kolben.png`, `gegner/kopierer.png`, `gegner/spitzer.png`, `gegner/vokabelheft.png`
- **Geschosse und Treffer:** `kampf/papierflieger.png`, `kampf/papierkugel.png`, `effekt/schlag.png`
- **Gegenstände:** `items/apfel.png`, `items/doppelwurf.png`, `items/herz.png`, `items/lineal.png`, `items/schild.png`, `items/stift.png`, `items/turnschuh.png`, `items/xp.png`
- **Anzeige:** `hud/herz-leer.png`

## Priorität 2 – Figuren
- **Grundbild je Figur (5):** `figuren/spieler-1.png`, `figuren/spieler-2.png`, `figuren/spieler-3.png`, `figuren/spieler-4.png`, `figuren/spieler-5.png`
- **Laufen:** je Figur 4 Richtungen × 4 Schritte (`spieler-N-unten-0` … `spieler-N-rechts-3`) und dasselbe im Power-Rausch (`spieler-N-power-…`): 34 Bilder je Figur, 170 insgesamt. Tipp: erst `unten`, dann spiegeln für links/rechts.
- **Gegner-Bewegung:** `gegner/basketball-schritt.png`, `gegner/basketball-wackeln.png`, `gegner/beamer-anlauf.png`, `gegner/beamer-schritt.png`, `gegner/farbtopf-klecks.png`, `gegner/farbtopf-schritt.png`, `gegner/kolben-blase.png`, `gegner/kopierer-schuss.png`, `gegner/spitzer-anlauf.png`, `gegner/spitzer-sturm.png`, `gegner/vokabelheft-schritt.png`

## Priorität 3 – Endgegner (viel Arbeit, gut für eine Gruppe)
- **Grundbilder:** `boss/ballmaschine-links.png`, `boss/ballmaschine-oben.png`, `boss/ballmaschine-rechts.png`, `boss/ballmaschine-unten.png`, `boss/ballmaschine.png`, `boss/schulglocke-alarm.png`, `boss/schulglocke-links.png`, `boss/schulglocke-oben.png`, `boss/schulglocke-rechts.png`, `boss/schulglocke-unten.png`, `boss/schulglocke.png`
- **Je Phase und 8 Richtungen:** 67 Bilder (Schulglocke: Gegenlauf, Alarm, Finale; Ballmaschine: Alarm, Netzangriff, Matchball)
- **Tennisbälle der Ballmaschine:** 33 Bilder (4 Phasen × 8 Drehungen)

## Noch ohne Bilddatei (nur im Code gezeichnet)
Diese Dinge kamen nach den Platzhaltern dazu; sie bekommen gerade Bilddateien (aus einem Schüler-PR), danach stehen sie hier mit Pfad:
aktive Gegenstände (Trillerpfeife, Overheadprojektor, Hausmeisterschlüssel, Klassenfoto, Stoppuhr), seltene Fundstücke (Feueralarm, Hitzefrei, Zeugnis,
Pausenklingel, Notenpolster, Klassenbuch), Schätze (Dreifachlocher, Navi-Flieger, Gummischleuder, Textmarker, Kaugummi, Brotdose, Tafelschwamm, Stundenplan),
Münze, Kiosk-Regal, neue Upgrade-Karten (Spitze Kreide, Gummiband, Flummi, Magnet, Heftumschlag).

## Mehr Abwechslung in der Umgebung (#71, optional, 77 Bilder)
Räume sollen nicht überall gleich aussehen. Das Spiel wählt Varianten und Deko fest aus Raum und Position; was fehlt, bleibt wie bisher (Boden/Wand) oder fällt weg (Deko). Dieselbe Liste steht im Spiel neben dem Feld unter „Mehr Abwechslung gewünscht“. Wer ein Bild zeichnet, legt es unter dem Pfad ab (ohne `ki-platzhalter/`).
- **Priorität 1 – Randdeko (32×32, steht auf dem Boden, 16 Bilder, viele gelten für mehrere Themen):** `randdeko/globus.png`, `randdeko/kartenstaender.png`, `randdeko/regal.png`, `randdeko/blumentopf.png`, `randdeko/laborwagen.png`, `randdeko/reagenzglasstaender.png`, `randdeko/muelleimer.png`, `randdeko/schrank.png`, `randdeko/modellkoerper.png`, `randdeko/ballkorb.png`, `randdeko/turnbank.png`, `randdeko/spind.png`, `randdeko/staffelei.png`, `randdeko/farbregal.png`, `randdeko/serverschrank.png`, `randdeko/rechnerwagen.png`
- **Priorität 2 – Wanddeko (32×32 oder 64×32, hängt an der oberen Wand, 19 Bilder):** `wanddeko/tafel.png`, `wanddeko/weltkarte.png`, `wanddeko/poster-woerter.png`, `wanddeko/uhr.png`, `wanddeko/fenster.png`, `wanddeko/whiteboard.png`, `wanddeko/periodensystem.png`, `wanddeko/poster-zelle.png`, `wanddeko/formeln-tafel.png`, `wanddeko/geodreieck-poster.png`, `wanddeko/sprossenwand.png`, `wanddeko/anzeigetafel.png`, `wanddeko/wimpel.png`, `wanddeko/gemaelde.png`, `wanddeko/farbkreis.png`, `wanddeko/pinnwand.png`, `wanddeko/bildschirmwand.png`, `wanddeko/poster-binaer.png`, `wanddeko/netzwerkplan.png`
- **Priorität 3 – Bodenvarianten (32×32, je Thema 4: `-0` und `-1` häufig, `-2` Fleck, `-3` Riss, 24 Bilder):** `kacheln/boden-sprachen-0.png`, `kacheln/boden-sprachen-1.png`, `kacheln/boden-sprachen-2.png`, `kacheln/boden-sprachen-3.png`, `kacheln/boden-naturwissenschaften-0.png`, `kacheln/boden-naturwissenschaften-1.png`, `kacheln/boden-naturwissenschaften-2.png`, `kacheln/boden-naturwissenschaften-3.png`, `kacheln/boden-mathe-0.png`, `kacheln/boden-mathe-1.png`, `kacheln/boden-mathe-2.png`, `kacheln/boden-mathe-3.png`, `kacheln/boden-sport-0.png`, `kacheln/boden-sport-1.png`, `kacheln/boden-sport-2.png`, `kacheln/boden-sport-3.png`, `kacheln/boden-kunst-0.png`, `kacheln/boden-kunst-1.png`, `kacheln/boden-kunst-2.png`, `kacheln/boden-kunst-3.png`, `kacheln/boden-informatik-0.png`, `kacheln/boden-informatik-1.png`, `kacheln/boden-informatik-2.png`, `kacheln/boden-informatik-3.png`
- **Priorität 3 – Wandvarianten (32×32, je Thema 3: `-0` und `-1` häufig, `-2` Fleck oder Riss, 18 Bilder):** `kacheln/wand-sprachen-0.png`, `kacheln/wand-sprachen-1.png`, `kacheln/wand-sprachen-2.png`, `kacheln/wand-naturwissenschaften-0.png`, `kacheln/wand-naturwissenschaften-1.png`, `kacheln/wand-naturwissenschaften-2.png`, `kacheln/wand-mathe-0.png`, `kacheln/wand-mathe-1.png`, `kacheln/wand-mathe-2.png`, `kacheln/wand-sport-0.png`, `kacheln/wand-sport-1.png`, `kacheln/wand-sport-2.png`, `kacheln/wand-kunst-0.png`, `kacheln/wand-kunst-1.png`, `kacheln/wand-kunst-2.png`, `kacheln/wand-informatik-0.png`, `kacheln/wand-informatik-1.png`, `kacheln/wand-informatik-2.png`
- Themen: sprachen, naturwissenschaften, mathe, sport, kunst, informatik. Namen und Größen: `grafik/LIESMICH.md`.
