// Anonym mitzählen (#105), Seite des Servers: eine kleine Datei mit Zählern. Es gibt keine Zeile je Lauf, nur Summen je Woche und Spielsituation.
// Nicht gespeichert: Adresse, Name, Lobby-Code, Seed, Tag, Uhrzeit. Auslesen: werkzeuge/schwierigkeit.mjs auf dem Server; über das Netz gibt es keine Abfrage.
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";

export const DATEI = join(import.meta.dirname, "daten", "schwierigkeit.sqlite"); // steht in .gitignore
const FELDER = ["woche", "ver", "modus", "personen", "schule", "ebene", "ort", "ausgang", "figur"];
export const MAX_ZEILEN = 50_000; // mehr Situationen gibt es nicht; schützt die Platte vor erfundenen Angaben

const ganz = (v, von, bis) => Number.isInteger(v) && v >= von && v <= bis;
export function gueltig(d) {
  return (
    !!d && typeof d === "object" &&
    typeof d.ver === "string" && /^[0-9A-F]{8}$/.test(d.ver) &&
    ["normal", "easy"].includes(d.modus) && ["vorbei", "sieg"].includes(d.ausgang) &&
    ganz(d.personen, 1, 4) && ganz(d.schule, 0, 9) && ganz(d.ebene, 0, 9) && ganz(d.figur, 0, 9) &&
    typeof d.ort === "string" && /^[a-z]{2,20}(:[A-Za-z]{2,20})?$/.test(d.ort) &&
    ganz(d.sekunden, 0, 6 * 3600) && ganz(d.stufe, 1, 500)
  );
}
// Kalenderwoche nach ISO 8601, z. B. "2026-W52"
export function woche(ms) {
  const t = new Date(ms), tag = (t.getUTCDay() + 6) % 7, donnerstag = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() - tag + 3));
  const jahr = donnerstag.getUTCFullYear(), n = 1 + Math.floor((donnerstag - Date.UTC(jahr, 0, 1)) / 6048e5);
  return jahr + "-W" + String(n).padStart(2, "0");
}
export function oeffne(datei = DATEI) {
  if (datei !== ":memory:") mkdirSync(dirname(datei), { recursive: true });
  const db = new DatabaseSync(datei);
  db.exec("CREATE TABLE IF NOT EXISTS enden (woche TEXT, ver TEXT, modus TEXT, personen INTEGER, schule INTEGER, ebene INTEGER, ort TEXT, ausgang TEXT, figur INTEGER," +
    " n INTEGER NOT NULL, sekunden INTEGER NOT NULL, stufen INTEGER NOT NULL, PRIMARY KEY (" + FELDER.join(",") + ")) WITHOUT ROWID");
  const plus = db.prepare("UPDATE enden SET n=n+1,sekunden=sekunden+?,stufen=stufen+? WHERE " + FELDER.map((f) => f + "=?").join(" AND "));
  const neu = db.prepare("INSERT INTO enden (" + FELDER.join(",") + ",n,sekunden,stufen) VALUES (" + FELDER.map(() => "?").join(",") + ",1,?,?)");
  const zeilen = db.prepare("SELECT COUNT(*) AS n FROM enden");
  return {
    zaehle(d, jetzt) {
      if (!gueltig(d)) return false;
      const werte = FELDER.map((f) => (f === "woche" ? woche(jetzt) : d[f]));
      if (plus.run(d.sekunden, d.stufe, ...werte).changes > 0) return true;
      if (zeilen.get().n >= MAX_ZEILEN) return false;
      neu.run(...werte, d.sekunden, d.stufe);
      return true;
    },
    alle: () => db.prepare("SELECT * FROM enden").all().map((z) => ({ ...z })),
    close: () => db.close(),
  };
}
