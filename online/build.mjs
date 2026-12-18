// Nur veröffentlichbare Spieldateien bündeln. Keine Zugangsdaten oder Serverdateien.
import { readFileSync, readdirSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
export const dist = join(here, "dist");
const images = {};
function add(folder, prefix = "") {
  for (const item of readdirSync(folder, { withFileTypes: true })) {
    const name = prefix + item.name;
    const path = join(folder, item.name);
    if (item.isDirectory() && !["ki-platzhalter", "sheets", "tafeln", "deko"].includes(item.name)) {
      add(path, name + "/");
    } else if (item.isFile() && name.includes("/") && name.endsWith(".png")) {
      images[name] = readFileSync(path);
    }
  }
}
const graphics = join(here, "../grafik");
add(join(graphics, "ki-platzhalter"));
add(graphics); // Vom Kurs gezeichnete Bilder haben Vorrang.
mkdirSync(join(dist, "grafik/figuren"), { recursive: true });
for (const name of ["index.html", "menue.css", "klasse.png", "titel.png", "favicon.svg"]) {
  copyFileSync(join(here, "client", name), join(dist, name));
}
for (const name of ["geist", "spieler-1", "spieler-2", "spieler-3", "spieler-4", "spieler-5"]) {
  const relative = "figuren/" + name + ".png";
  writeFileSync(join(dist, "grafik", relative), images[relative]);
}
const data = Object.fromEntries(
  Object.entries(images).map(([k, v]) => [k, "data:image/png;base64," + v.toString("base64")]),
);
const files = ["kern", "gleichschritt", "speicher", "bilder", "werte", "zeichnen", "eingabe"].map(
  (n) => "../js/" + n + ".js",
);
files.push("synchron.js", "online.js");
const scripts = files.map((file) => readFileSync(join(here, file), "utf8"));
writeFileSync(
  join(dist, "spiel.js"),
  "globalThis.KoopGrafik=" + JSON.stringify(data) + ";\n" + scripts.join("\n;\n"),
);
