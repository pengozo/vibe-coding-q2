// Prüft die Raumformen-Vorschläge (nur Prototyp, ändert am Spiel nichts):
//   node prototypen/raumformen/pruefen.js
// Teil A (statisch): jede Form in allen vier Spiegellagen, wie raumAusVorlage sie zieht. Türen an TUER_ORT, Tische davor weg,
//   Flood-Fill: alle Türen und jede Bodenkachel zusammenhängend? Dazu: freie Kacheln für Gegner, 1 Kachel breite Stellen,
//   Warenplätze des Kiosks, Platz für Endgegner.
// Teil B (echt): die Form als EINZIGE Raumvorlage in den Kern gesteckt (nur im Speicher dieses Skripts), dann ganze Stockwerke
//   mit erzeugeStockwerk für viele Seeds, Ebenen und Schulen. Geprüft wird jeder erzeugte Raum, danach 300 Ticks Spiel ohne Eingabe.
const path = require("path");
const Kern = require(path.join(__dirname, "../../js/kern.js"));
const FORMEN = require(path.join(__dirname, "raumformen.js"));

const B = 20, H = 12;
const TUER_ORT = { N: { i: 10, j: 0 }, S: { i: 10, j: H - 1 }, W: { i: 0, j: 6 }, O: { i: B - 1, j: 6 } };
const fest = (c) => c === undefined || c === "#" || c === "o";
const NB4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Spiegellagen: [waagrecht gespiegelt, senkrecht gespiegelt] wie raumAusVorlage (zeile.reverse / zeilen.reverse)
const LAGEN = [[false, false], [true, false], [false, true], [true, true]];
function lage(kacheln, [w, s]) {
  let z = kacheln.map((r) => r.split(""));
  if (w) z = z.map((r) => r.reverse());
  if (s) z = z.reverse();
  return z;
}
// Ausgeschlossene Türseiten nach dem Spiegeln
const TAUSCH = { W: { N: "N", S: "S", W: "O", O: "W" }, S: { N: "S", S: "N", W: "W", O: "O" } };
function ohneInLage(ohne, [w, s]) {
  return ohne.map((x) => (w ? TAUSCH.W[x] : x)).map((x) => (s ? TAUSCH.S[x] : x));
}

function flut(z, start) {
  const gesehen = new Set([start.j * B + start.i]);
  const schlange = [start];
  for (let n = 0; n < schlange.length; n++) {
    const k = schlange[n];
    for (const [di, dj] of NB4) {
      const i = k.i + di, j = k.j + dj;
      if (i < 0 || j < 0 || i >= B || j >= H || fest(z[j][i]) || gesehen.has(j * B + i)) continue;
      gesehen.add(j * B + i);
      schlange.push({ i, j });
    }
  }
  return gesehen;
}

let fehler = 0;
const melde = (text) => { fehler++; console.log("  FEHLER: " + text); };

console.log("Teil A: statische Prüfung (vier Spiegellagen, alle erlaubten Türen)");
const zusammenfassung = [];
for (const f of FORMEN) {
  const notizen = [];
  if (f.kacheln.length !== H || f.kacheln.some((r) => r.length !== B)) { melde(f.nr + " " + f.name + ": nicht 20 × 12"); continue; }
  if (f.kacheln.some((r) => /[^#o.]/.test(r))) melde(f.nr + ": unerlaubtes Zeichen");
  if (f.kacheln[0] !== "#".repeat(B) || f.kacheln[H - 1] !== "#".repeat(B) || f.kacheln.some((r) => r[0] !== "#" || r[B - 1] !== "#")) melde(f.nr + ": Rand ist nicht ganz Wand");
  let minFrei = Infinity, schmal = 0, kioskOk = { 3: true, 4: true };
  const bossOk = { glocke: true, turmuhr: true };
  for (const l of LAGEN) {
    const z = lage(f.kacheln, l);
    const ohne = ohneInLage(f.ohne, l);
    const seiten = ["N", "S", "W", "O"].filter((s) => !ohne.includes(s));
    for (const s of seiten) {
      const t = TUER_ORT[s];
      z[t.j][t.i] = "T";
      for (let j = t.j - 2; j <= t.j + 2; j++) for (let i = t.i - 2; i <= t.i + 2; i++) if (z[j] && z[j][i] === "o") z[j][i] = ".";
    }
    const tueren = seiten.map((s) => TUER_ORT[s]);
    const erreicht = flut(z, tueren[0]);
    const lname = (l[0] ? "W" : "-") + (l[1] ? "S" : "-");
    for (const s of seiten) if (!erreicht.has(TUER_ORT[s].j * B + TUER_ORT[s].i)) melde(f.nr + " Lage " + lname + ": Tür " + s + " nicht erreichbar");
    for (const s of ohne) { // eine ausgeschlossene Tür: läge sie in der Wand?
      const t = TUER_ORT[s], hinein = { N: [0, 1], S: [0, -1], W: [1, 0], O: [-1, 0] }[s];
      if (!fest(z[t.j + hinein[1]][t.i + hinein[0]])) notizen.push("Tür " + s + " wäre doch möglich (Lage " + lname + ")");
    }
    let boden = 0, insel = 0;
    for (let j = 1; j < H - 1; j++) for (let i = 1; i < B - 1; i++) {
      if (fest(z[j][i])) continue;
      boden++;
      if (!erreicht.has(j * B + i)) insel++;
    }
    if (insel > 0) melde(f.nr + " Lage " + lname + ": " + insel + " Bodenkacheln nicht erreichbar (Insel)");
    // freie Kacheln wie freieKacheln: '.' mit Abstand >= 3 (Schachbrett-Abstand) zu allen Türen
    const frei = [];
    for (let j = 0; j < H; j++) for (let i = 0; i < B; i++) {
      if (z[j][i] === "." && tueren.every((t) => Math.max(Math.abs(t.i - i), Math.abs(t.j - j)) >= 3)) frei.push({ i, j });
    }
    minFrei = Math.min(minFrei, frei.length);
    // 1 Kachel breite Stellen: Boden, der in keinem 2×2-Quadrat aus Boden liegt (dort passt ein Endgegner mit Radius 0,8 nicht durch)
    let s1 = 0;
    for (let j = 1; j < H - 1; j++) for (let i = 1; i < B - 1; i++) {
      if (fest(z[j][i])) continue;
      const imQuadrat = [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([a, b]) => [[0, 0], [1, 0], [0, 1], [1, 1]].every(([c, d]) => !fest(z[j + b + d] && z[j + b + d][i + a + c])));
      if (!imQuadrat) s1++;
    }
    schmal = Math.max(schmal, s1);
    // Kiosk: Warenplätze in Zeile 6, Spalten 10 + 2k - (n - 1)
    for (const n of [3, 4]) for (let k = 0; k < n; k++) if (fest(z[6][10 + 2 * k - (n - 1)])) kioskOk[n] = false;
    // Endgegner: Glocke/Ballmaschine 3 Kacheln vor einer freien Seite, Radius 0,8 -> 3×3 um sie frei; Turmuhr fest auf (10, 1)
    for (const s of ["N", "S", "W", "O"]) {
      const t = TUER_ORT[s], hinein = { N: [0, 1], S: [0, -1], W: [1, 0], O: [-1, 0] }[s];
      const g = { i: t.i + 3 * hinein[0], j: t.j + 3 * hinein[1] };
      for (let j = g.j - 1; j <= g.j + 1; j++) for (let i = g.i - 1; i <= g.i + 1; i++) if (z[j][i] === "#") bossOk.glocke = false;
    }
    if (z[1][10] === "#" || z[1][9] === "#" || z[1][11] === "#") bossOk.turmuhr = false;
  }
  const mindest = 12 + 3; // höchstens 12 Gegner (EG, Schule 3) + Start + Gegenstand + Treppe
  if (minFrei < mindest) melde(f.nr + ": nur " + minFrei + " freie Kacheln (gebraucht bis " + mindest + ")");
  if (!kioskOk[3] || !kioskOk[4]) notizen.push("Kiosk: Warenplatz fiele in die Wand (" + (kioskOk[3] ? "" : "3 Waren ") + (kioskOk[4] ? "" : "4 Waren") + ")");
  if (!bossOk.glocke) notizen.push("Boss: Glocke/Ballmaschine hätte vor mindestens einer Seite Wand neben sich");
  if (!bossOk.turmuhr) notizen.push("Boss: Turmuhr-Platz (10, 1) liegt an der Wand");
  if (schmal > 0) notizen.push(schmal + " Kacheln nur 1 breit (Endgegner passt dort nicht durch)");
  const z0 = lage(f.kacheln, [false, false]);
  const bodenAnteil = z0.flat().filter((c) => !fest(c)).length;
  zusammenfassung.push({ nr: f.nr, name: f.name, boden: bodenAnteil, minFrei, notizen });
  console.log(" " + String(f.nr).padStart(2) + " " + f.name.padEnd(28) + " Boden " + String(bodenAnteil).padStart(3) + "  frei mind. " + String(minFrei).padStart(3) + (notizen.length ? "  | " + notizen.join("; ") : ""));
}

console.log("\nTeil B: echter Generator (Form als einzige Raumvorlage), Seeds 1..60 je Ebene 2/1/0 und Schule 1/2/3");
const original = Kern.RAUMVORLAGEN.slice();
for (const f of FORMEN) {
  Kern.RAUMVORLAGEN.splice(0, Kern.RAUMVORLAGEN.length, f.kacheln);
  const probleme = {};
  const merke = (text) => { probleme[text] = (probleme[text] || 0) + 1; };
  let raeume = 0;
  for (let schule = 0; schule < 3; schule++) for (const ebene of [2, 1, 0]) for (let seed = 1; seed <= 60; seed++) {
    const { definition } = Kern.erzeugeStockwerk(seed * 7919 + schule * 31 + ebene, ebene, undefined, schule);
    for (const r of definition) {
      raeume++;
      const z = r.kacheln.map((zeile) => zeile.split(""));
      const tuer = [];
      z.forEach((zeile, j) => zeile.forEach((c, i) => { if (c === "T" || c === "X") tuer.push({ i, j }); }));
      const erreicht = flut(z, tuer[0]);
      let weg = 0;
      z.forEach((zeile, j) => zeile.forEach((c, i) => { if (!fest(c) && c !== "T" && c !== "X" && j > 0 && j < H - 1 && i > 0 && i < B - 1 && !erreicht.has(j * B + i)) weg++; }));
      for (const t of tuer) if (!erreicht.has(t.j * B + t.i)) merke("Tür nicht erreichbar (" + r.typ + ")");
      if (weg) merke("Kacheln/Dinge nicht erreichbar (" + r.typ + ")");
      // Ding in der Wand? Dann fehlt neben ihm jede Bodenverbindung oder die Form hat dort eigentlich '#': wir vergleichen mit der Vorlage
      const vor = [0, 1, 2, 3].map((k) => lage(f.kacheln, LAGEN[k]));
      const passend = vor.find((v) => v.every((zeile, j) => zeile.every((c, i) => c !== "#" || z[j][i] === "#" || (j === 0 || j === H - 1 || i === 0 || i === B - 1))));
      if (!passend) merke("Ding auf einer Wandkachel der Form (" + r.typ + ")");
      // Endgegner mit Radius 0,8: Wand direkt daneben?
      z.forEach((zeile, j) => zeile.forEach((c, i) => {
        if ("BM".includes(c)) for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) if (z[b][a] === "#" && b > 0 && b < H - 1 && a > 0 && a < B - 1) merke("Endgegner klemmt an Innenwand");
      }));
      const gegner = r.kacheln.join("").replace(/[^vkwaeufnrb]/g, "").length;
      if ((r.typ === "schatz" || r.typ === "kiosk") && gegner) merke("Gegner im " + (r.typ === "schatz" ? "Schatzraum" : "Kiosk") + " (alter Fehler, siehe unten)");
      if (r.typ === "kiosk" && (r.kacheln.join("").match(/W/g) || []).length < 3) merke("Kiosk mit weniger als 3 Warenplätzen");
    }
    // kurz spielen: 300 Ticks ohne Eingabe, darf nicht abstürzen
    if (seed <= 3) {
      try {
        let st = Kern.neuesSpiel(1, { stockwerk: definition, phase: "spiel", ebene, schule });
        for (let t = 0; t < 300; t++) st = Kern.tick(st, []);
      } catch (e) { merke("Absturz im Spiel: " + e.message); }
    }
  }
  const liste = Object.keys(probleme);
  if (liste.length) zusammenfassung.find((s) => s.nr === f.nr).generator = liste.map((k) => k + " ×" + probleme[k]);
  const hinweis = f.ohne.length ? " (erwartet: der Generator kennt ausgeschlossene Türen noch nicht)" : "";
  console.log(" " + String(f.nr).padStart(2) + " " + f.name.padEnd(28) + " " + raeume + " Räume" + hinweis + "  " + (liste.length ? liste.map((k) => k + " ×" + probleme[k]).join("; ") : "ok"));
}
Kern.RAUMVORLAGEN.splice(0, Kern.RAUMVORLAGEN.length, ...original);

// Vergleich: dieselbe Prüfung mit den heutigen Vorlagen (zeigt, was schon vorher so war)
{
  const probleme = {};
  for (let schule = 0; schule < 3; schule++) for (const ebene of [2, 1, 0]) for (let seed = 1; seed <= 60; seed++) {
    for (const r of Kern.erzeugeStockwerk(seed * 7919 + schule * 31 + ebene, ebene, undefined, schule).definition) {
      const g = r.kacheln.join("").replace(/[^vkwaeufnrb]/g, "");
      if ((r.typ === "schatz" || r.typ === "kiosk") && g) probleme[r.typ + ": " + g] = (probleme[r.typ + ": " + g] || 0) + 1;
    }
  }
  const typen = {};
  Object.keys(probleme).forEach((k) => { const [art, zeichen] = k.split(": "); for (const c of zeichen) typen[art + " " + c] = (typen[art + " " + c] || 0) + probleme[k]; });
  console.log("\nHeutige Vorlagen (ohne Raumformen), Gegner in Schatzraum/Kiosk: " + (Object.keys(typen).length ? JSON.stringify(typen) : "keine"));
  if (Object.keys(typen).length) console.log("  -> machSchatzraum/machKiosk räumen nur \"vkwaefuMg\" weg; Notenblatt n, Reagenzglas r, Bücherstapel b (Schule 3) bleiben stehen.");
}

console.log(fehler ? "\n" + fehler + " Fehler" : "\nKeine harten Fehler (Notizen oben beachten).");
if (process.argv.includes("--json")) console.log(JSON.stringify(zusammenfassung, null, 1));
process.exitCode = fehler ? 1 : 0;
