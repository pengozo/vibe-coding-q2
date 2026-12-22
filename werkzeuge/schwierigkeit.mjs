// Auswertung der anonymen Zähler (#105): Woran enden die Läufe? Läuft dort, wo die Datei liegt:
//   ssh <server> 'docker exec schulschluss-lobby node werkzeuge/schwierigkeit.mjs'            alles
//   … schwierigkeit.mjs --woche 2026-W52     nur eine Woche        --personen 1     nur Einzelspiel        --modus easy
import { existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { oeffne, DATEI } from "../online/zaehler.mjs";

const NAMEN = { schulglocke: "Schulglocke", ballmaschine: "Ballmaschine", turmuhr: "Turmuhr", funktionator: "Funktionator" };
const summe = (liste, feld = "n") => liste.reduce((s, z) => s + z[feld], 0);
const zeit = (s) => Math.floor(s / 60) + ":" + String(Math.round(s % 60)).padStart(2, "0");
const prozent = (a, b) => (b ? Math.round((100 * a) / b) + " %" : "–");
function gruppen(liste, schluessel) {
  const g = new Map();
  for (const z of liste) { const k = schluessel(z); g.set(k, (g.get(k) || []).concat([z])); }
  return [...g].sort((a, b) => summe(b[1]) - summe(a[1]));
}
// Endgegner: erreicht = dort verloren oder in einer späteren Schule (oder mit Sieg) geendet
export function endgegner(liste) {
  return Object.keys(NAMEN).map((typ, schule) => {
    const verloren = liste.filter((z) => z.ausgang === "vorbei" && z.ort.startsWith(typ + ":"));
    const weiter = liste.filter((z) => z.schule > schule || z.ausgang === "sieg");
    return { name: NAMEN[typ], verloren: summe(verloren), geschafft: summe(weiter), phasen: gruppen(verloren, (z) => z.ort.split(":")[1]).map(([p, l]) => p + " " + summe(l)) };
  });
}
export function text(liste) {
  const n = summe(liste), aus = [];
  if (!n) return "Noch keine Läufe gezählt.";
  aus.push("Läufe bis zum Ende: " + n + ", davon gewonnen: " + summe(liste.filter((z) => z.ausgang === "sieg")) + " (abgebrochene Läufe zählen nicht mit)");
  aus.push("", "Endgegner            geschafft  verloren  Quote   verloren in Phase");
  for (const b of endgegner(liste)) aus.push(b.name.padEnd(20) + String(b.geschafft).padStart(10) + String(b.verloren).padStart(10) + prozent(b.geschafft, b.geschafft + b.verloren).padStart(7) + "   " + b.phasen.join(", "));
  const verloren = liste.filter((z) => z.ausgang === "vorbei");
  const tafel = (titel, schluessel) => {
    aus.push("", titel.padEnd(34) + "Läufe  Anteil   Ø Zeit  Ø Stufe");
    for (const [k, l] of gruppen(verloren, schluessel).slice(0, 15)) aus.push(k.padEnd(34) + String(summe(l)).padStart(5) + prozent(summe(l), n).padStart(8) + zeit(summe(l, "sekunden") / summe(l)).padStart(9) + (summe(l, "stufen") / summe(l)).toFixed(1).padStart(9));
  };
  tafel("Verloren in Level", (z) => "Schule " + (z.schule + 1) + ", " + (z.ebene ? z.ebene + ". OG" : "EG"));
  tafel("Verloren in Raum", (z) => z.ort);
  aus.push("", "Personen/Modus/Figur".padEnd(34) + "Läufe  gewonnen");
  for (const [k, l] of gruppen(liste, (z) => z.personen + (z.personen > 1 ? " Personen" : " Person, Figur " + z.figur) + ", " + z.modus)) aus.push(k.padEnd(34) + String(summe(l)).padStart(5) + prozent(summe(l.filter((z) => z.ausgang === "sieg")), summe(l)).padStart(10));
  return aus.join("\n");
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const nach = (name) => { const k = process.argv.indexOf("--" + name); return k > 0 ? process.argv[k + 1] : null; };
  if (!existsSync(DATEI)) console.log("Noch keine Läufe gezählt.");
  else {
    const z = oeffne(), filter = ["woche", "personen", "modus", "ver"].map((f) => [f, nach(f)]).filter(([, v]) => v !== null);
    console.log(text(z.alle().filter((zeile) => filter.every(([f, v]) => String(zeile[f]) === v))));
    z.close();
  }
}
