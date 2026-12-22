# Raumformen: 15 Vorschläge

**Seit #81 im Spiel:** als `RAUMFORMEN` in `js/kern.js` (etwa jeder zweite Raum hat eine Form, Tests in `test/raumformen.test.js`).
Abweichend von der Tabelle taugen für den Kiosk alle Formen außer 4, 5, 11, 14, 15 (Warenplätze auf Boden).
Die Tabelle unten ist der ursprüngliche Vorschlag. Ansehen: `prototypen/raumformen/index.html` (in Firefox öffnen, läuft offline).
Prüfen: `node prototypen/raumformen/pruefen.js`

- Raster wie im Spiel: 20 × 12 Kacheln. `#` = Wand, `o` = Tisch, `.` = Boden.
- Türen sitzen fest in der Mitte jeder Seite (N/S Spalte 10, W/O Zeile 6). Wenn eine Form eine Tür nicht erlaubt, steht das beim Namen.
- Geprüft in allen vier Spiegellagen: Alle Türen sind erreichbar, und es gibt keine abgeschnittenen Bodenstücke.
- Aufwand **klein**: Die Form ist nur ein neuer Eintrag in `RAUMVORLAGEN`. Vorher braucht der Generator aber einmal die Sicherungen unten.
  Aufwand **mittel**: Der Generator muss für diese Form zusätzlich etwas können, zum Beispiel Türen ausschließen.

| Nr | Name | Form (20 × 12) | Spielgefühl | passt zu | Aufwand |
|---:|------|----------------|-------------|----------|---------|
| 1 | L-Form | <pre>####################<br>#..........#########<br>#..........#########<br>#...o......#########<br>#..........#########<br>#..................#<br>#..................#<br>#.........o........#<br>#..................#<br>#....o.............#<br>#..................#<br>####################</pre> | Die Ecke versteckt Gegner hinter dem Knick. Fernkämpfer im kurzen Arm treffen erst, wenn man um die Ecke kommt. | Kampfraum, Schatzraum | klein. |
| 2 | Doppelraum | <pre>####################<br>#......##..........#<br>#......##...o......#<br>#......##..........#<br>#......##......o...#<br>#..................#<br>#..................#<br>#......##..........#<br>#..o...##......o...#<br>#......##..........#<br>#......##..........#<br>####################</pre> | Zwei Kammern mit einem Durchgang. Man kann sich in die kleine Kammer zurückziehen und die Gegner einzeln am Durchgang erwarten. | Kampfraum, Kiosk | klein. |
| 3 | Schulflur mit Nischen | <pre>####################<br>#########..#########<br>#########..#########<br>###..####..####..###<br>###..####..####..###<br>#..................#<br>#..................#<br>###..####..####..###<br>###..####..####..###<br>#########..#########<br>#########..#########<br>####################</pre> | Ein Gang, zwei Kacheln breit: Geschosse fliegen den ganzen Flur entlang. In den Nischen kann man ausweichen, aber dort warten auch Gegner. | Kampfraum | klein. |
| 4 | Hufeisen (U-Form) (ohne Tür N) | <pre>####################<br>#.....########.....#<br>#.....########.....#<br>#.....########.....#<br>#.....########.....#<br>#.....########.....#<br>#.....########.....#<br>#..................#<br>#....o........o....#<br>#..................#<br>#..................#<br>####################</pre> | Eine Wandzunge von oben trennt die beiden Arme. Wer links steht, sieht nicht nach rechts, Gegner laufen unten herum. | Kampfraum, Schatzraum | mittel. Generator muss Türen filtern. |
| 5 | Ring um einen Innenblock | <pre>####################<br>#..................#<br>#..................#<br>#..................#<br>#.....########.....#<br>#.....########.....#<br>#.....########.....#<br>#.....########.....#<br>#..................#<br>#..................#<br>#..................#<br>####################</pre> | Man kann im Kreis laufen und Verfolger hinter sich herziehen. Der Block nimmt Fernkämpfern die Sicht. | Kampfraum, Schatzraum | klein. Kiosk und Boss gehen nicht (Mitte ist Wand). |
| 6 | Kreuz (Plus) | <pre>####################<br>#######......#######<br>#######......#######<br>#######......#######<br>#..................#<br>#..................#<br>#..................#<br>#..................#<br>#######......#######<br>#######......#######<br>#######......#######<br>####################</pre> | Vier Arme treffen sich in der Mitte. Wer in der Mitte steht, wird aus allen Richtungen beschossen. In den Armen ist es ruhiger. | Kampfraum, Bossraum, Kiosk | klein. |
| 7 | T-Form | <pre>####################<br>########....########<br>########....########<br>########....########<br>########....########<br>#..................#<br>#..................#<br>#....o........o....#<br>#..................#<br>#..................#<br>#..................#<br>####################</pre> | Von Norden kommt man durch einen schmalen Stiel in eine breite Halle. Gegner können den Eingang zustellen, im Stiel weicht man schlecht aus. | Kampfraum, Kiosk | klein. |
| 8 | Versetzte Kammern (Z-Form) | <pre>####################<br>#...........########<br>#...........########<br>#....o......########<br>#...........########<br>#..................#<br>#..................#<br>########...........#<br>########......o....#<br>########...........#<br>########...........#<br>####################</pre> | Zwei Kammern, schräg versetzt und in der Mitte verbunden. Jede Kammer ist ein eigener kleiner Kampf, das Mittelband ist die gefährliche Stelle. | Kampfraum | klein. |
| 9 | Säulenhalle | <pre>####################<br>#..................#<br>#..#...#....#...#..#<br>#..................#<br>#....#...##...#....#<br>#..................#<br>#..................#<br>#....#...##...#....#<br>#..................#<br>#..#...#....#...#..#<br>#..................#<br>####################</pre> | Viele Säulen als Deckung gegen Geschosse. Mit der Ausweichrolle springt man von Säule zu Säule, Ansturm-Gegner bleiben hängen. | Kampfraum, Schatzraum, Kiosk | klein. |
| 10 | Zickzack (Treppenhaus) | <pre>####################<br>#..................#<br>#..................#<br>#..................#<br>##############.....#<br>#..................#<br>#..................#<br>#.....##############<br>#..................#<br>#..................#<br>#..................#<br>####################</pre> | Drei Bahnen, wie Treppenläufe übereinander. Von Nord nach Süd muss man durch alle drei. Spitzer stürmen die ganze Bahn entlang. | Kampfraum | klein. |
| 11 | Drei Kammern mit Schleusen | <pre>####################<br>#....##......##....#<br>#............##....#<br>#............##....#<br>#....##......##....#<br>#....##......##....#<br>#....##......##....#<br>#....##......##....#<br>#....##............#<br>#....##............#<br>#....##......##....#<br>####################</pre> | Zwei Engstellen, versetzt oben und unten. Wer die Schleuse hält, kämpft nur gegen einen Gegner auf einmal. Im Koop kann einer sichern, der andere räumt auf. | Kampfraum | klein. Kiosk nur mit 3 Waren. |
| 12 | Nischen am Rand | <pre>####################<br>#...#..#....#..#...#<br>#...#..#....#..#...#<br>###..............###<br>#..................#<br>#..................#<br>#..................#<br>#..................#<br>###..............###<br>#...#..#....#..#...#<br>#...#..#....#..#...#<br>####################</pre> | Offene Mitte, ringsum kleine Buchten. Fernkämpfer verstecken sich in den Buchten, man muss sie dort ausräuchern. | Kampfraum, Schatzraum, Kiosk, Bossraum | klein. |
| 13 | Runde Arena | <pre>####################<br>#####..........#####<br>###..............###<br>##................##<br>#..................#<br>#..................#<br>#..................#<br>#..................#<br>##................##<br>###..............###<br>#####..........#####<br>####################</pre> | Keine Ecken zum Einklemmen, man läuft im Bogen. Gut für den Endgegner: viel Platz zum Ausweichen, nichts verdeckt die Geschosse. | Bossraum, Kampfraum, Kiosk | klein. |
| 14 | Labyrinth light | <pre>####################<br>#.....#......#.....#<br>#.....#......#.....#<br>#..####..##..####..#<br>#..................#<br>#...#..........#...#<br>#...#...####...#...#<br>#..................#<br>#..####..##..####..#<br>#.....#......#.....#<br>#.....#......#.....#<br>####################</pre> | Kurze Mauerstücke mit vielen Wegen außen herum, keine Sackgasse. Man verliert Gegner aus dem Blick, Umherstreifer bemerken einen später. | Kampfraum | mittel. Kiosk und Boss gehen nicht. |
| 15 | Raum im Raum | <pre>####################<br>#..................#<br>#..................#<br>#.....#..#####.....#<br>#.....#......#.....#<br>#.....#......#.....#<br>#.....#......#.....#<br>#.....#......#.....#<br>#.....#####..#.....#<br>#..................#<br>#..................#<br>####################</pre> | In der Mitte steht ein Kämmerchen mit zwei schmalen Eingängen, etwa für das Podest im Schatzraum. Außen läuft man rundherum. | Schatzraum, Kampfraum | mittel. Kiosk nur mit 3 Waren, Boss geht nicht. |

## Was der Generator vorher braucht

1. **Innenwände bleiben stehen.** Die Sicherung `tuerenVerbunden` räumt nur Tische (`o`) weg, keine Wände (`#`).
   Deshalb müssen die Formen von sich aus zusammenhängen. Ein Test dafür steht in `pruefen.js`.
2. **Kiosk:** `machKiosk` setzt die Warenplätze fest in Zeile 6, Spalten 7–13. Dabei überschreibt es auch Wände.
   Bei den Formen 4, 5, 11, 14 und 15 stünde Ware in der Wand. Abhilfe: diese Formen nicht für den Kiosk nehmen, oder die Plätze auf freiem Boden suchen.
3. **Bossraum:** Die Glocke bzw. Ballmaschine steht 3 Kacheln vor der Ausgangstür und hat den Radius 0,8. In vielen Formen stünde sie an oder in einer Innenwand.
   Bei den Formen 14 und 15 stünde sie sogar in der Wand. Darum nur die Formen 6, 12 und 13 als Bossraum nehmen.
4. **Ausgeschlossene Türen** (Form 4): Der Generator kennt `seiten` schon vor der Wahl der Vorlage. Er muss Formen herausfiltern, die eine nötige Tür nicht erlauben.
   Dabei zählt die Spiegelung: Senkrecht gespiegelt wird aus „ohne N“ ein „ohne S“.

## So käme es ins Spiel

Jede Form wird eine Grundriss-Schablone in `RAUMVORLAGEN`, mit Angaben wie `ohne` (Türen) und `passt` (Raumarten).
Der Generator zieht sie wie heute mit `zieher` aus dem Seed, nur aus den Schablonen, die zu den Türen und zur Raumart passen.
Gespiegelt wird wie bisher. Alles hängt nur am Seed. Deshalb sehen im Koop beide Rechner dieselben Räume, der Gleichlauf bleibt.

## Braucht Umbau (zählt nicht zu den 15)

| Idee | Warum | Aufwand |
|------|-------|---------|
| Echter Doppelraum 40 × 12 oder Großraum 40 × 24 mit Kamera | Die Leinwand ist so groß wie der Raum (`Zeichnen.anpassen`), es gibt keine Kamera und kein Scrollen. Nötig wären Kamera und Versatz beim Zeichnen, die Umrechnung von Mausposition (Zielen) und Touch, eine HUD-Lage unabhängig vom Raum, und Mehrzellen-Räume im Raumgraph (Türen an mehreren Stellen einer Seite). | groß |
| Kleine Kammer (z. B. 12 × 8) | Räume verschiedener Größe würden die Leinwand bei jedem Raumwechsel anders groß machen. `spiel.js` passt sie nur beim Start und im Vollbild an. Dazu kommen Layout-Sprünge und die Minikarte. Einfacher: die Kammer mit Wänden im 20 × 12-Raster bauen. | mittel |
| Türen nicht in der Mitte | `TUER_ORT` ist fest. Der Nachbarraum braucht die Tür an derselben Stelle. Das ginge über den Raumgraph, der die Türlage pro Kante würfelt (deterministisch). | mittel |
| L über drei Gitterzellen (Raum belegt mehrere Plätze der Minikarte) | Wie beim Doppelraum: Kamera und Mehrzellen-Räume nötig. | groß |
