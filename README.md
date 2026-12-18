# Vibe Coding Q2 – Kursprojekt

**Zu zweit spielen** · [Online-Version auf ChatGPT Sites](https://schulschluss-q2-koop.mitmeinemnamenabgespeichert.chatgpt.site/) · [Koop aus diesem Repo starten](online/README.md)

Das Offline-Spiel startet wie bisher über `index.html`. Die veröffentlichte Online-Version wird unabhängig vom GitHub-Branch aktualisiert.

Ein Informatik-LK baut gemeinsam eine Browser-App mit einer KI (Claude Code).
Der Kurs entscheidet, was gebaut wird, die KI schreibt den Code.

Der Weg folgt den Skills von Matt Pocock (https://github.com/mattpocock/skills):

1. `/grill-me` – die KI fragt uns aus, bis klar ist, was die App können soll
2. `/to-spec` – daraus wird eine Spezifikation (mit „Out of Scope“: was nicht rein soll)
3. `/to-tickets` – die Spezifikation wird in kleine, einzeln vorführbare Scheiben zerlegt
4. `/implement` – Scheibe für Scheibe bauen, Test zuerst (`tdd`)
5. `/code-review` – prüfen, ob der Code zur Spezifikation passt

Spezifikation und Tickets stehen unter *Issues*. Die App läuft unter GitHub Pages.

**Weiterbauen zu Hause:** Repo forken oder klonen. Wer Claude Code hat, holt die Skills mit
`npx skills add mattpocock/skills`.
