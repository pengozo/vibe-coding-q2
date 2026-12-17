// #27 Kern rechnet auf allen Geräten gleich: nur Rechenarten, die der Standard genau festlegt.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Kern = require("../js/kern.js");

const nahe = (a, b, eps) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

test("Wenn js/kern.js geprüft wird, dann kommen keine Mathe-Funktionen mit geräteabhängigen Bits und kein Date vor", () => {
  const text = fs.readFileSync(path.join(__dirname, "..", "js", "kern.js"), "utf8");
  const code = text.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").map((z) => z.replace(/\/\/.*$/, "")).join("\n"); // Kommentare ausnehmen
  const treffer = code.match(/Math\s*\.\s*(hypot|sin|cos|tan|atan|atan2|pow|exp|log|random|sinh|cosh|tanh|cbrt|expm1|log1p|log2|log10|asin|acos)\b|\bDate\b|\*\*/g);
  assert.equal(treffer, null, "verbotene Stelle: " + treffer);
});

test("Wenn sinus und kosinus über den benötigten Bereich laufen, dann weichen sie höchstens 1e-12 von Math.sin/Math.cos ab", () => {
  const { sinus, kosinus } = Kern.HILFEN;
  let schlimmsterS = 0, schlimmsterC = 0;
  for (let w = -50; w <= 50; w += 0.0137) {
    schlimmsterS = Math.max(schlimmsterS, Math.abs(sinus(w) - Math.sin(w)));
    schlimmsterC = Math.max(schlimmsterC, Math.abs(kosinus(w) - Math.cos(w)));
  }
  assert.ok(schlimmsterS < 1e-12, "sinus " + schlimmsterS);
  assert.ok(schlimmsterC < 1e-12, "kosinus " + schlimmsterC);
  assert.equal(sinus(0), 0);
});

test("Wenn laenge gerechnet wird, dann ist es die Wurzel aus der Summe der Quadrate", () => {
  assert.equal(Kern.HILFEN.laenge(3, 4), 5);
  assert.equal(Kern.HILFEN.laenge(0, 0), 0);
});

const kampfraum = () => {
  const z = Array.from({ length: 12 }, (_, j) => (j === 0 || j === 11 ? "#".repeat(20) : "#" + ".".repeat(18) + "#")).map((s) => s.split(""));
  z[5][3] = "S"; z[5][16] = "B"; z[5][19] = "X";
  return z.map((s) => s.join(""));
};
const kampf = (ziel) => {
  const z = Kern.neuesSpiel(1, { phase: "spiel", ebene: 0, raum: kampfraum() });
  const spieler = z.spieler.map((s) => ({ ...s, herzen: 99, herzenMax: 99, y: ziel ? ziel.y : s.y }));
  return { ...z, ruhe: 0, spieler };
};
// Tickt, bis neue Geschosse der Glocke da sind (Welle Nr. wellenNr, von 1 an); liefert Zustand davor und danach
function bisWelle(z, wellenNr) {
  let gesehen = 0;
  for (let n = 0; n < 1500; n++) {
    const neu = Kern.tick(z, [{}]);
    if (neu.geschosse.length - z.geschosse.length >= 3) { gesehen++; if (gesehen === wellenNr) return { vorher: z, nachher: neu }; }
    z = neu;
  }
  throw new Error("keine Welle");
}
const neue = (w) => w.nachher.geschosse.slice(w.vorher.geschosse.length);

test("Wenn die Glocke einen Ring wirft, dann haben alle Geschosse das Tempo aus dem Datensatz (1e-9) und gleichmäßig verteilte Richtungen", () => {
  const w = bisWelle(kampf(), 1);
  const g = neue(w), p = Kern.GEGNERTYPEN.schulglocke.phasen.ruhig;
  assert.equal(g.length, p.ring);
  for (const s of g) nahe(Math.hypot(s.vx, s.vy), p.geschossTempo, 1e-9);
  const winkel = g.map((s) => Math.atan2(s.vy, s.vx)).sort((a, b) => a - b);
  for (let k = 0; k < winkel.length; k++) {
    const naechster = k + 1 < winkel.length ? winkel[k + 1] : winkel[0] + 2 * Math.PI;
    nahe(naechster - winkel[k], 2 * Math.PI / p.ring, 1e-9);
  }
});

test("Wenn die Glocke einen Fächer wirft, dann zeigt das mittlere Geschoss auf die Figur und die Nachbarn stehen im Fächerwinkel daneben", () => {
  const w = bisWelle(kampf(), 2);
  const g = neue(w), p = Kern.GEGNERTYPEN.schulglocke.phasen.ruhig;
  assert.equal(g.length, p.faecher);
  const glocke = w.vorher.gegner.find((x) => x.typ === "schulglocke");
  const figur = w.vorher.spieler[0];
  const zielWinkel = Math.atan2(figur.y - glocke.y, figur.x - glocke.x);
  const mitte = g[(p.faecher - 1) / 2];
  nahe(Math.atan2(mitte.vy, mitte.vx), zielWinkel, 1e-9);
  nahe(Math.hypot(mitte.vx, mitte.vy), p.geschossTempo, 1e-9);
  nahe(Math.atan2(g[0].vy, g[0].vx), zielWinkel - ((p.faecher - 1) / 2) * p.faecherWinkel, 1e-9);
});

// ===== Gleichlauf-Seite: derselbe Code wie im Browser =====
const Gleichlauf = require("../werkzeuge/gleichlauf.js");

test("Wenn der Gleichlauf-Lauf zweimal gespielt wird, dann ist der Code gleich, achtstellig und der Lauf enthält Raumwechsel", () => {
  const a = Gleichlauf.alle(Kern), b = Gleichlauf.alle(Kern);
  assert.match(a.code, /^[0-9A-F]{8}$/);
  assert.equal(a.code, b.code);
  assert.ok(a.laeufe.some((l) => l.raumwechsel > 10), "Raum- und Stockwerkwechsel kommen vor");
  assert.ok(a.laeufe.some((l) => l.maxGeschosse > 20), "die Glocke wirft Geschosse");
});

test("Wenn `node werkzeuge/gleichlauf.js` läuft, dann gibt es denselben Code aus", () => {
  const aus = require("node:child_process").execFileSync(process.execPath, [path.join(__dirname, "..", "werkzeuge", "gleichlauf.js")], { encoding: "utf8" });
  assert.equal(aus.trim(), Gleichlauf.alle(Kern).code);
});
