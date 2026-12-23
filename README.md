# Vibe Coding Q2 – Kursprojekt

Ein Informatik-LK baut gemeinsam eine Browser-App mit einer KI (Claude Code).
Der Kurs entscheidet, was gebaut wird, die KI schreibt den Code.

Das Spiel startet offline über `index.html`. Zu zweit bis zu viert über das Netz: siehe [online/README.md](online/README.md) (eigener kleiner Server, nicht Teil des Offline-Spiels).

**Dark Mode „Nachsitzen“:** Nach einem gewonnenen Run auf dem Sieg-Bildschirm den großen Knopf anklicken oder `N` drücken: Schulschluss war nur ein Traum. Derselbe Run noch einmal, verfallen, dunkel und schwerer, mit der Ausrüstung aus dem gewonnenen Run. Am Ende wartet die Schule selbst. Es gibt einen zweiten Versuch; wer entkommt, schaltet den Nachtschüler frei. Allein und im Koop.

**Boss Rush:** Nach einem gewonnenen Run auf dem Sieg-Bildschirm „Boss Rush“ anklicken oder `B` drücken: alle vier Endgegner hintereinander mit der Ausrüstung aus dem Run, auf Zeit (Bestzeit getrennt nach Easy Mode und Zahl der Figuren). Im Debug-Modus: Taste `0`, dann Enter.

**Zum Testen (Debug-Modus):** Auf dem Titelbild das Wort `debug` tippen oder die Adresse mit `#debug` öffnen (`index.html#debug`); online im Menü tippen oder `…/schulschluss/#debug` öffnen (nur allein, nicht im Koop).
Dann erscheint die Levelauswahl: Level 1 bis 9 (3 Schulen × 3 Stockwerke), Level 10 (Mathe-Finale, ein Stockwerk) und die vier Endgegner. Anklicken startet, oder Ziffer 1 bis 9 bzw. ↑ ↓ (auch für Level 10) und Enter.
Die Figur bekommt eine zufällige Ausrüstung, wie sie bis dahin üblich ist. Es wird nichts gespeichert. Nochmal `debug` tippen: aus.
Im laufenden Spiel getippt, bricht `debug` den Run ab und zeigt die Levelauswahl. Auf der Lernplattform vorher einmal ins Spielbild klicken (das startet das Spiel, das macht nichts). Ohne Tastatur (iPad) geht es nur über die Adresse.

Der Weg folgt den Skills von Matt Pocock (https://github.com/mattpocock/skills):

1. `/grill-me` – die KI fragt uns aus, bis klar ist, was die App können soll
2. `/to-spec` – daraus wird eine Spezifikation (mit „Out of Scope“: was nicht rein soll)
3. `/to-tickets` – die Spezifikation wird in kleine, einzeln vorführbare Scheiben zerlegt
4. `/implement` – Scheibe für Scheibe bauen, Test zuerst (`tdd`)
5. `/code-review` – prüfen, ob der Code zur Spezifikation passt

Spezifikation und Tickets stehen unter *Issues*. Die App läuft unter GitHub Pages.

**Weiterbauen zu Hause:** Repo forken oder klonen. Wer Claude Code hat, holt die Skills mit
`npx skills add mattpocock/skills`.
