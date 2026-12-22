// Baut das Online-Paket nach online/dist/: ein Ordner (keine Einzeldatei), damit auch Töne und Musik als eigene Dateien laden.
// Nur veröffentlichbare Spieldateien. Keine Zugangsdaten oder Serverdateien.
//   spiel.js        Kern und Hülle in EINER Datei (keine Mischung alter und neuer Skripte im Browser-Zwischenspeicher)
//   grafik/…        Platzhalterbilder, überschrieben von den selbst gezeichneten Bildern des Kurses (die haben Vorrang)
//   ton/…           Töne (#49) und Musik (#50)
import { readFileSync, readdirSync, writeFileSync, mkdirSync, copyFileSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
export const dist = join(here, "dist");

// Reihenfolge wie in index.html (ohne fehler.js und spiel.js: die Online-Hülle ist online.js)
export const SKRIPTE = ["kern", "gleichschritt", "kamera", "eingabe", "speicher", "bilder", "textpassen", "werte", "zeichnen", "ton", "musik", "vollbild"]
  .map((n) => "js/" + n + ".js")
  .concat(["online/synchron.js", "online/online.js"]);

function kopiere(von, nach, endung, ohne = []) {
  let n = 0;
  for (const item of readdirSync(von, { withFileTypes: true })) {
    if (ohne.includes(item.name)) continue;
    if (item.isDirectory()) n += kopiere(join(von, item.name), join(nach, item.name), endung, ohne);
    else if (item.isFile() && item.name.endsWith(endung)) {
      mkdirSync(nach, { recursive: true });
      copyFileSync(join(von, item.name), join(nach, item.name));
      n++;
    }
  }
  return n;
}

export function baue() {
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(dist, { recursive: true });
  for (const name of ["index.html", "menue.css", "klasse.png", "titel.png", "favicon.svg"]) {
    copyFileSync(join(here, "client", name), join(dist, name));
  }
  const bilder =
    kopiere(join(root, "grafik/ki-platzhalter"), join(dist, "grafik"), ".png", ["sheets"]) +
    kopiere(join(root, "grafik"), join(dist, "grafik"), ".png", ["ki-platzhalter"]); // vom Kurs gezeichnete Bilder haben Vorrang
  const toene = kopiere(join(root, "ton"), join(dist, "ton"), ".mp3");
  writeFileSync(join(dist, "spiel.js"), SKRIPTE.map((datei) => readFileSync(join(root, datei), "utf8")).join("\n;\n"));
  return { bilder, toene, skripte: SKRIPTE.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const r = baue();
  console.log("online/dist: %d Skripte in spiel.js, %d Bilder, %d Ton-Dateien", r.skripte, r.bilder, r.toene);
}
