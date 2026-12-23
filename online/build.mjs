// Baut das Online-Paket nach online/dist/: ein Ordner (keine Einzeldatei), damit auch Töne und Musik als eigene Dateien laden.
// Nur veröffentlichbare Spieldateien. Keine Zugangsdaten oder Serverdateien.
//   spiel.js        Kern und Hülle in EINER Datei (keine Mischung alter und neuer Skripte im Browser-Zwischenspeicher)
//   grafik/…        Platzhalterbilder, überschrieben von den selbst gezeichneten Bildern des Kurses (die haben Vorrang)
//   ton/…           Töne (#49) und Musik (#50)
// Mit --einzeldatei (#84) stattdessen build/schulschluss-online.html für die Lernplattform, siehe baueEinzeldatei unten.
//   node online/build.mjs --einzeldatei [--lobby <Adresse>] 
import { readFileSync, readdirSync, writeFileSync, mkdirSync, copyFileSync, rmSync, existsSync, mkdtempSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { createContext, runInContext } from "node:vm";
import { fileURLToPath, pathToFileURL } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
export const dist = join(here, "dist");

// Reihenfolge wie in index.html (ohne fehler.js und spiel.js: die Online-Hülle ist online.js)
export const SKRIPTE = ["dunkel-kern", "kern", "gleichschritt", "kamera", "einstellungen", "lauf", "eingabe", "speicher", "filme", "bewegung", "bilder", "textpassen", "werte", "wucht", "ereignisse", "schrift", "rahmen", "bildschirme", "dunkel", "zeichnen", "nachladen", "ton", "musik", "debug", "vollbild"]
  .map((n) => "js/" + n + ".js")
  .concat(["online/synchron.js", "online/messung.js", "online/online.js"]);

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
  writeFileSync(join(dist, "spiel.js"), spielJs());
  return { bilder, toene, skripte: SKRIPTE.length };
}

// Inhalt von spiel.js. Die Einzeldatei enthält genau diesen Text (Kommentare werden nicht gekürzt): Die Build-Kennung in online.js
// entsteht aus dem Quelltext von Kern, Gleichschritt und Synchron, nur so passt sie zwischen Plattform und /schulschluss/.
export function spielJs() {
  return SKRIPTE.map((datei) => readFileSync(join(root, datei), "utf8")).join("\n;\n");
}

// ===== Einzeldatei für die Lernplattform (#84) =====
// Wie werkzeuge/einzeldatei.py für das Offline-Spiel: alles in EINER HTML-Datei, Bilder und Töne als data:-Adressen in
// window.EINGEBETTET (bilder.js, ton.js fragen dort zuerst nach); Musik lädt bei Bedarf vom Spielserver (js/nachladen.js). Dazu Menü, Stil und Bilder der
// Online-Seite (online/client) und die absolute Lobby-Adresse. Die Plattform bettet die Datei als iframe ein
// (Sandbox ohne allow-same-origin, CSP mit connect-src nur zur Lobby, höchstens 5 MB).
export const EINZELDATEI = join(root, "build", "schulschluss-online.html");
export const LOBBY_PLATTFORM = "https://informatik.elsa-oberhausen.de/schulschluss/api/lobby";
export const EINZELDATEI_MAX = 5_000_000; // Grenze der Plattform für sim-schulschluss-online.html

// Regeln der Plattform (src/content/simulation-rules.ts, VERBOTEN) nachgebaut, wie in werkzeuge/einzeldatei.py
const VERBOTEN = [
  [/<script\b[^>]*\ssrc\s*=/i, "<script src> lädt in der Sandbox nicht"],
  [/<link\b[^>]*\shref\s*=\s*["']?\s*(?!data:)[^\s"'>]/i, "<link href> lädt in der Sandbox nicht"],
  [/\s(?:src|srcset|poster|data)\s*=\s*["']?\s*(?:https?:)?\/\//i, "Verweis nach außen (src=\"http...\")"],
  [/url\(\s*["']?\s*(?:https?:)?\/\//i, "url(http...) in CSS"],
  [/@import\b/i, "@import in CSS"],
  [/http-equiv\s*=\s*["']?\s*refresh/i, '<meta http-equiv="refresh">'],
];

const dataAdresse = (datei, mime) => "data:" + mime + ";base64," + readFileSync(datei).toString("base64");

// Alle Bildpfade, die js/bilder.js anfragt (Attrappe für Image, die jeden Versuch scheitern lässt), und die Umgebungsbilder.
function bildpfade() {
  const pfade = new Set();
  const kontext = createContext({
    window: {},
    Image: class {
      set src(v) {
        pfade.add(v);
        if (this.onerror) this.onerror();
      }
    },
  });
  const umgebung = runInContext(readFileSync(join(root, "js/filme.js"), "utf8") + "\n" + readFileSync(join(root, "js/bilder.js"), "utf8") + "\n;Bilder.umgebungPfade()", kontext);
  return { geladen: [...pfade], umgebung: [...umgebung] };
}

function mitFfmpeg() {
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

// Kennung (Anfang der Prüfsumme) jeder Datei, die der Spielserver zum Nachladen anbietet: Pfad -> 10 Zeichen
export function kennungen() {
  const k = {}, summe = (inhalt) => createHash("sha256").update(inhalt).digest("hex").slice(0, 10);
  for (const d of readdirSync(join(root, "ton", "musik")).filter((d) => d.endsWith(".mp3")).sort()) k["ton/musik/" + d] = summe(readFileSync(join(root, "ton", "musik", d)));
  return k;
}

// Gibt { html, bytes, eintraege, nachladbar } zurück; wirft bei einem Verstoß gegen die Regeln der Plattform oder über 5 MB.
export function baueEinzeldatei({ lobby = LOBBY_PLATTFORM } = {}) {
  const e = {};
  const { geladen, umgebung } = bildpfade();
  for (const pfad of geladen) e[pfad] = existsSync(join(root, pfad)) ? dataAdresse(join(root, pfad), "image/png") : "data:,";
  for (const pfad of umgebung) if (existsSync(join(root, pfad))) e[pfad] = dataAdresse(join(root, pfad), "image/png");
  // Porträts im Menü (online.js, bild()): eigenes Bild oder KI-Platzhalter
  for (const name of ["geist", "spieler-1", "spieler-2", "spieler-3", "spieler-4", "spieler-5", "spieler-6", "spieler-7"])
    for (const ordner of ["grafik/figuren/", "grafik/ki-platzhalter/figuren/"])
      if (existsSync(join(root, ordner + name + ".png"))) e[ordner + name + ".png"] = dataAdresse(join(root, ordner + name + ".png"), "image/png");
  const toene = readdirSync(join(root, "ton")).filter((d) => d.endsWith(".mp3")).sort();
  for (const d of toene) e["ton/" + d] = dataAdresse(join(root, "ton", d), "audio/mpeg");
  if (mitFfmpeg()) { // Töne kleiner rechnen (mono, 48 kbit/s)
    const tmp = mkdtempSync(join(tmpdir(), "schulschluss-ton-"));
    try {
      for (const d of toene) {
        const klein = join(tmp, d);
        execFileSync("ffmpeg", ["-v", "error", "-y", "-i", join(root, "ton", d), "-ac", "1", "-b:a", "48k", "-map_metadata", "-1", klein]);
        e["ton/" + d] = dataAdresse(klein, "audio/mpeg");
      }
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  }
  const nachladbar = kennungen(); // Musik und Zusatzpakete bleiben draußen und kommen bei Bedarf vom Spielserver (#114)
  const ohneEnde = (t) => t.replace(/<\/(script)/gi, "<\\/$1"); // nie ein vorzeitiges Ende des Skript-Tags
  const css = readFileSync(join(here, "client", "menue.css"), "utf8").replace(/url\("klasse\.png"\)/g, () => 'url("' + dataAdresse(join(here, "client", "klasse.png"), "image/png") + '")');
  const vorspann = "window.EINGEBETTET = " + ohneEnde(JSON.stringify(e)) + ";\nwindow.NACHLADBAR = " + JSON.stringify(nachladbar) + ";\nwindow.LOBBY_ADRESSE = " + JSON.stringify(lobby) + ";";
  let html = readFileSync(join(here, "client", "index.html"), "utf8");
  const ersetze = (alt, neu) => {
    if (!html.includes(alt)) throw new Error("online/client/index.html: " + alt + " fehlt");
    html = html.replace(alt, () => neu); // als Funktion: $-Zeichen im Code bleiben, wie sie sind
  };
  ersetze('    <link rel="icon" href="favicon.svg" />\n', ""); // ein iframe zeigt kein Symbol
  ersetze('<link rel="stylesheet" href="menue.css" />', "<style>\n" + css + "\n</style>");
  ersetze('src="titel.png"', 'src="' + dataAdresse(join(here, "client", "titel.png"), "image/png") + '"');
  ersetze('<script src="spiel.js"></script>', "<script>\n" + vorspann + "\n</script>\n    <script>\n" + ohneEnde(spielJs()) + "\n</script>");
  const bytes = Buffer.byteLength(html);
  const probleme = VERBOTEN.filter(([muster]) => muster.test(html)).map(([, grund]) => grund);
  if (/url\(\s*["']?(?!data:)[^)"'\s]/i.test(css)) probleme.push("url() ohne data: in menue.css");
  if (bytes > EINZELDATEI_MAX) probleme.push(bytes + " Bytes, höchstens " + EINZELDATEI_MAX);
  if (probleme.length) throw new Error("Einzeldatei: " + probleme.join("; "));
  return { html, bytes, eintraege: Object.keys(e).length, nachladbar: Object.keys(nachladbar).length };
}

// Kachel für die Selbstlernseite (#114): statt der Solofassung ein Link auf die Online-Fassung
export function baueVerweis(lobby = LOBBY_PLATTFORM) {
  const bild = dataAdresse(join(root, "grafik/ki-platzhalter/menue/sieg.png"), "image/png");
  return readFileSync(join(here, "client", "verweis.html"), "utf8").replace("BILD", () => bild).replace("ZIEL", () => lobby.replace(/api\/lobby$/, ""));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = process.argv.slice(2);
  if (argv.includes("--einzeldatei")) {
    const i = argv.indexOf("--lobby"); // nur für Prüfungen: Lobby auf einem anderen Server (z. B. http://127.0.0.1:8787/api/lobby)
    const lobby = i >= 0 ? argv[i + 1] : LOBBY_PLATTFORM;
    if (!/^https?:\/\/[^\s"'<>\\]+\/api\/lobby$/.test(lobby || "")) throw new Error("--lobby braucht eine Adresse wie https://…/api/lobby");
    const r = baueEinzeldatei({ lobby });
    mkdirSync(dirname(EINZELDATEI), { recursive: true });
    writeFileSync(join(dirname(EINZELDATEI), "schulschluss-verweis.html"), baueVerweis(lobby));
    writeFileSync(EINZELDATEI, r.html);
    console.log("build/schulschluss-online.html: %d kB (%d Einträge, %d Dateien vom Spielserver, Lobby %s)", Math.round(r.bytes / 1000), r.eintraege, r.nachladbar, lobby);
  } else {
    const r = baue();
    console.log("online/dist: %d Skripte in spiel.js, %d Bilder, %d Ton-Dateien", r.skripte, r.bilder, r.toene);
  }
}
