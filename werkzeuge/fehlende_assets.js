// Schreibt die Liste fehlender Bilder und Töne als Markdown (wie der Kasten "Hier fehlen noch Bilder und Töne" im Spiel, aber ohne Browser).
// Aufruf:  node werkzeuge/fehlende_assets.js [Zieldatei]     (Standard: docs/fehlende-assets.md)
// Gleiche Regeln wie js/meldung.js: zuerst das eigene Bild unter grafik/, dann der KI-Platzhalter unter grafik/ki-platzhalter/.
const fs = require("node:fs");
const path = require("node:path");

const wurzel = path.join(__dirname, "..");
const Kern = require(path.join(wurzel, "js/kern.js"));
const Bilder = require(path.join(wurzel, "js/bilder.js"));
const Meldung = require(path.join(wurzel, "js/meldung.js"));
const Ton = require(path.join(wurzel, "js/ton.js"));
const Musik = require(path.join(wurzel, "js/musik.js"));

const da = (rel) => { try { return fs.statSync(path.join(wurzel, rel)).size > 0; } catch (e) { return false; } };
const quelleVon = (pfad, ersatz) => (da("grafik/" + pfad) ? "eigen" : da("grafik/ki-platzhalter/" + pfad) ? "ki" : ersatz && da("grafik/ki-platzhalter/" + ersatz) ? "ersatz" : "fehlt");

// 1. Bilder aus der Tabelle von Bilder und aus den Datensätzen des Kerns
const tabelle = Bilder.uebersicht();
const inTabelle = {};
tabelle.forEach((b) => { inTabelle[b.pfad] = true; });
const bilder = tabelle.map((b) => ({ name: b.name, pfad: b.pfad }))
  .concat(Meldung.erwartet(Kern, Bilder.DING_BILDER).filter((e) => !inTabelle[e.pfad]))
  .map((b) => ({ ...b, quelle: quelleVon(b.pfad) }));
// 2. Töne und Musik
const toene = Ton.TOENE.map((n) => ({ name: n, pfad: "ton/" + n + ".mp3" }))
  .concat(Musik.STUECKE.map((n) => ({ name: "Musik " + n, pfad: "ton/musik/" + n + ".mp3" })))
  .map((t) => ({ ...t, defekt: !da(t.pfad) }));
const r = Meldung.fehlendes(bilder, toene);
// 3. Mehr Abwechslung (Umgebung, optional)
const umgebung = Bilder.umgebungEintraege(Bilder.UMGEBUNG_ALLE); // #83: mit der Baby-Deko des Easy Mode
const daUmg = {};
umgebung.forEach((e) => { const q = quelleVon(e.pfad, e.ersatz); daUmg[e.pfad] = q === "fehlt" ? false : q === "ersatz" ? "ki" : true; });
const abwechslung = Meldung.abwechslung(umgebung, daUmg);

const zeile = (e) => "| " + e.name.replace(/\|/g, "/") + " | `" + e.pfad + "` |" + (e.groesse !== undefined ? " " + e.groesse + " |" : "");
const tabelleMd = (liste, mitGroesse) => liste.length
  ? (mitGroesse ? "| Was | Datei | Größe |\n|---|---|---|\n" : "| Was | Datei |\n|---|---|\n") + liste.map(zeile).join("\n")
  : "Alles da – danke!";

const fehltBilder = r.bilder, fehltToene = r.toene;
const nurErsatz = abwechslung.filter((e) => e.ki), ganzFehlt = abwechslung.filter((e) => !e.ki);
const heute = new Date().toISOString().slice(0, 10);
const md = `# Fehlende Bilder und Töne

Stand: ${heute} (erzeugt mit \`node werkzeuge/fehlende_assets.js\`)

| Bereich | Anzahl |
|---|---|
| Bilder ganz ohne Datei (Spiel zeichnet nur eine Code-Form) | ${fehltBilder.length} |
| Töne und Musik fehlen | ${fehltToene.length} |
| Bilder, die noch KI-Platzhalter sind (optional selbst zeichnen) | ${r.kiAnzahl} |
| Mehr Abwechslung: Umgebung ohne Bild | ${ganzFehlt.length} |
| Mehr Abwechslung: nur KI-Ersatzkachel | ${nurErsatz.length} |

**Formate:** Bilder als PNG mit durchsichtigem Hintergrund, 16×16 oder 32×32 Pixel. Töne als kurze mp3.
Anleitungen zum Hochladen: \`grafik/LIESMICH.md\` und \`ton/LIESMICH.md\`.

## 1. Bilder, die ganz fehlen

${tabelleMd(fehltBilder.map((b) => ({ name: b.name, pfad: b.pfad })))}

## 2. Töne und Musik, die fehlen

${tabelleMd(fehltToene)}

## 3. Mehr Abwechslung (optional): Bodenkacheln, Wände, Deko ohne Bild

Wanddeko deckt die Wandkachel(n) oben: 32×32 oder 64×32. Randdeko steht auf dem Boden: 32×32.

${tabelleMd(ganzFehlt, true)}

## 4. Mehr Abwechslung (optional): bisher nur KI-Ersatzkachel

${tabelleMd(nurErsatz, true)}

## 5. Noch KI-Bilder (optional selbst zeichnen)

Selbst gezeichnete Bilder unter \`grafik/\` ersetzen die Platzhalter automatisch.
Je Ordner: ${Object.keys(r.ki).sort().map((o) => o + " " + r.ki[o]).join(" · ") || "keine"}

${tabelleMd(r.kiListe)}
`;

const ziel = path.resolve(process.argv[2] || path.join(wurzel, "docs", "fehlende-assets.md"));
fs.writeFileSync(ziel, md);
console.log(ziel + ": " + fehltBilder.length + " Bilder, " + fehltToene.length + " Töne fehlen; " + r.kiAnzahl + " KI-Bilder; Abwechslung " + ganzFehlt.length + " fehlen, " + nurErsatz.length + " nur Ersatz");
