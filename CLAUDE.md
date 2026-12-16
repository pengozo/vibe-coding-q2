# CLAUDE.md

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues (`pengozo/vibe-coding-q2`, via the `gh` CLI); external PRs are not a triage surface. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` + `docs/adr/` at the repo root (created lazily by `/domain-modeling`). See `docs/agents/domain.md`.

## Rahmen für dieses Kursprojekt

- Antworte auf Deutsch, kurz und am Beamer gut lesbar.
- Die App läuft im Browser, auch offline aus der entpackten Datei in Firefox (Fedora).
  Kein Server, kein CDN, keine npm-Pakete, keine externen Schriften. `index.html` liegt im Wurzelordner.
- Klassische `<script src>`-Dateien statt ES-Module (Firefox lädt Module nicht über `file://`).
  Logik, die getestet wird, zusätzlich per `if (typeof module !== "undefined") module.exports = …` für Node verfügbar machen.
- Tests mit `node --test` ohne Pakete; getestet wird an der Übergangsfunktion des Ablaufs (Zustand + Eingabe → neuer Zustand).
- Akzeptanzkriterien als „Wenn …, dann …“.
- Nach jedem abgeschlossenen Ticket committen und pushen (GitHub Pages zeigt die App).
- Keine Namen von Personen in Issues, Commits, Code und Daten.
