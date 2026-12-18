# Vibe Coding Q2 – Kursprojekt

Ein Informatik-LK baut gemeinsam eine Browser-App mit einer KI (Claude Code).
Der Kurs entscheidet, was gebaut wird, die KI schreibt den Code.

Das Spiel startet offline über `index.html`. Zu zweit über das Netz: siehe [online/README.md](online/README.md) (eigener kleiner Server, nicht Teil des Offline-Spiels).

Der Weg folgt den Skills von Matt Pocock (https://github.com/mattpocock/skills):

1. `/grill-me` – die KI fragt uns aus, bis klar ist, was die App können soll
2. `/to-spec` – daraus wird eine Spezifikation (mit „Out of Scope“: was nicht rein soll)
3. `/to-tickets` – die Spezifikation wird in kleine, einzeln vorführbare Scheiben zerlegt
4. `/implement` – Scheibe für Scheibe bauen, Test zuerst (`tdd`)
5. `/code-review` – prüfen, ob der Code zur Spezifikation passt

Spezifikation und Tickets stehen unter *Issues*. Die App läuft unter GitHub Pages.

**Weiterbauen zu Hause:** Repo forken oder klonen. Wer Claude Code hat, holt die Skills mit
`npx skills add mattpocock/skills`.
