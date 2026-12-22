// Tests zu den Wänden (#100): Vorderseite nur, wo man darauf schaut, sonst Mauer von oben mit umlaufender Kante; Türen links, rechts und unten.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Kern = require("../js/kern.js");
const Bilder = (globalThis.Bilder = require("../js/bilder.js")); // im Browser global
const Zeichnen = require("../js/zeichnen.js");

const raumAus = (...kacheln) => ({ breite: kacheln[0].length, hoehe: kacheln.length, kacheln, tuerenZu: false });
const RAUM = raumAus("######", "#....#", "T..#.#", "#..#.#", "#....#", "###T##");
const vorne = (raum) => raum.kacheln.map((z, j) => Array.from(z, (_, i) => (Zeichnen.wandVorne(raum, i, j) ? "v" : "-")).join(""));

test("Wenn unter einer Wandkachel Boden liegt, dann zeigt sie ihre Vorderseite; Seitenwände, unterste Wand und die Mauer über einer Seitentür nicht", () => {
  assert.deepEqual(vorne(RAUM), ["-vvvv-", "------", "------", "---v--", "------", "------"]);
});

test("Wenn die Oberseite berechnet wird, dann hat eine Vorderseite nur oben eine Zelle, eine Seitenwand ist durchgehend, die unterste Wand beginnt eine Zelle tiefer", () => {
  const z = Zeichnen.mauerZellen(RAUM), spalte = (x) => Array.from({ length: z.hoehe }, (_, y) => (z.ist(x, y) ? "#" : ".")).join("");
  assert.deepEqual([z.breite, z.hoehe], [24, 18]);
  assert.equal(spalte(23), "#".repeat(18), "rechte Wand ohne Lücke");
  assert.equal(spalte(4), "#...............##", "obere Kante, Boden, unterste Wand");
  assert.equal(spalte(0), "######...#########", "links: Lücke nur an der Tür");
  assert.equal(spalte(12), "#.....####........", "Innenwand: Oberseite, dann Vorderseite, unten die Türöffnung");
});

test("Wenn die Kante auf eine Vorderseite trifft, dann hat sie genau die Farben des Wandbilds (Kontur, Licht, Mitte, Schatten, Kontur)", () => {
  const z = Zeichnen.mauerZellen(RAUM), M = Zeichnen.MAUER;
  const oben = Array.from({ length: 8 }, (_, y) => M[Zeichnen.mauerFarbe(z, 80, y)]);
  assert.deepEqual(oben, ["#241c32", "#daf1e3", "#b3d4d5", "#b3d4d5", "#b3d4d5", "#81a8c0", "#5376a3", "#241c32"]);
});

test("Wenn eine Seitenwand gezeichnet wird, dann liegt die Kante am Raum und dahinter die dunkle Fläche; in der Ecke gibt es keine Lücke", () => {
  const z = Zeichnen.mauerZellen(RAUM), zeile = Array.from({ length: 32 }, (_, x) => Zeichnen.mauerFarbe(z, x, 30));
  assert.ok(zeile.slice(0, 24).every((f) => f === "flaeche"), zeile.join(" "));
  assert.deepEqual(zeile.slice(24), ["kontur", "licht", "mitte", "mitte", "mitte", "schatten", "tief", "kontur"]);
  for (let y = 0; y < z.hoehe * 8; y++) for (let x = 0; x < z.breite * 8; x++) {
    const offen = !z.ist(Math.floor(x / 8), Math.floor(y / 8));
    assert.equal(Zeichnen.mauerFarbe(z, x, y) === null, offen, x + "/" + y);
    if (offen) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (z.ist(Math.floor((x + a) / 8), Math.floor((y + b) / 8)) && x + a >= 0 && y + b >= 0) assert.equal(Zeichnen.mauerFarbe(z, x + a, y + b), "kontur", "offene Seite ohne Kontur bei " + x + "/" + y);
    }
  }
});

test("Wenn ein erzeugter Raum gezeichnet wird, dann ist jede Wandkachel entweder Vorderseite oder Oberseite, und jede Seitentür hat eine Öffnung", () => {
  for (let seed = 1; seed <= 15; seed++) for (const r of Kern.neuesSpiel(seed, { phase: "spiel" }).stockwerk.raeume) {
    const raum = { breite: r.kacheln[0].length, hoehe: r.kacheln.length, kacheln: r.kacheln }, z = Zeichnen.mauerZellen(raum);
    for (let j = 0; j < raum.hoehe; j++) for (let i = 0; i < raum.breite; i++) {
      const zelle = z.ist(4 * i + 1, 3 * j + 1);
      if (raum.kacheln[j][i] === "#") assert.equal(zelle, !Zeichnen.wandVorne(raum, i, j));
      else assert.equal(zelle, false, "Seed " + seed + ": " + raum.kacheln[j][i] + " bei " + i + "/" + j + " ist zugemauert");
    }
  }
});

test("Wenn eine Tür links, rechts oder unten liegt, dann wird ihr eigenes Bild gezeichnet (rechts gespiegelt); die obere Tür bleibt, wie sie war", () => {
  const holen = Bilder.holen, raum = raumAus("##T###", "T....T", "#....#", "##T###");
  try {
    Bilder.holen = (n) => ({ name: n, width: 32, height: n.includes("unten") ? 16 : 24 });
    const male = (i, j, zu) => {
      const log = [], ctx = { save() {}, restore() {}, translate() {}, scale: (x) => log.push("scale " + x), drawImage: (b) => log.push(b.name) };
      return [Zeichnen.seitenTuer(ctx, { ...raum, tuerenZu: zu }, i, j), ...log];
    };
    assert.deepEqual(male(0, 1, false), [true, "tuer-seite-auf"]);
    assert.deepEqual(male(5, 1, true), [true, "scale -1", "tuer-seite-zu"]);
    assert.deepEqual(male(2, 3, false), [true, "tuer-unten-auf"]);
    assert.deepEqual(male(2, 0, false), [false]);
    Bilder.holen = () => null;
    assert.deepEqual(male(0, 1, false), [false], "ohne Bild die alte Form");
  } finally { Bilder.holen = holen; }
  for (const [n, h] of [["seite", 24], ["unten", 16]]) for (const zu of ["auf", "zu"]) {
    const d = fs.readFileSync(path.join(__dirname, "../grafik/ki-platzhalter/raum/tuer-" + n + "-" + zu + ".png"));
    assert.deepEqual([d.readUInt32BE(16), d.readUInt32BE(20)], [32, h]);
  }
});
