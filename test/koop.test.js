// #28 Kern im Koop: zwei Figuren, Neustart behält beide, Esc pausiert nicht.
const test = require("node:test");
const assert = require("node:assert/strict");
const Kern = require("../js/kern.js");

const zwei = (seed = 1, opt = {}) => Kern.neuesSpiel(seed, { phase: "spiel", spielerAnzahl: 2, ...opt });

test("Wenn neuesSpiel mit spielerAnzahl 2 aufgerufen wird, dann gibt es zwei Figuren am Start; ohne die Option eine", () => {
  const z = zwei();
  assert.equal(z.spieler.length, 2);
  assert.equal(z.spieler[1].herzen, z.spieler[0].herzen);
  assert.notEqual(z.spieler[0], z.spieler[1]);
  assert.equal(Kern.neuesSpiel(1, { phase: "spiel" }).spieler.length, 1);
  assert.equal(Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 1 }).spieler.length, 1);
});

// Startplätze (#19): früher hat nur die Online-Hülle Figur 2 versetzt; jetzt macht es der Kern für jedes Koop-Spiel gleich.
const RAUM_FREI = ["#####", "#...#", "#.S.#", "#...#", "#####"];
const platz = (z, k) => ({ x: z.spieler[k].x, y: z.spieler[k].y });

test("Wenn ein Koop-Spiel startet, dann steht Figur 1 auf dem Startfeld und Figur 2 auf dem freien Feld rechts daneben", () => {
  const z = zwei(1, { raum: RAUM_FREI });
  assert.deepEqual(platz(z, 0), { x: 2.5, y: 2.5 });
  assert.deepEqual(platz(z, 1), { x: 3.5, y: 2.5 });
});

test("Wenn rechts vom Startfeld kein freies Feld ist, dann steht Figur 2 links, sonst unten, sonst oben", () => {
  assert.deepEqual(platz(zwei(1, { raum: ["#####", "#...#", "#.So#", "#...#", "#####"] }), 1), { x: 1.5, y: 2.5 });
  assert.deepEqual(platz(zwei(1, { raum: ["#####", "#...#", "#oSo#", "#...#", "#####"] }), 1), { x: 2.5, y: 3.5 });
  assert.deepEqual(platz(zwei(1, { raum: ["#####", "#...#", "#oSo#", "#.o.#", "#####"] }), 1), { x: 2.5, y: 1.5 });
});

test("Wenn um das Startfeld kein Feld frei ist, dann stehen beide Figuren auf dem Startfeld", () => {
  const z = zwei(1, { raum: ["#####", "#So.#", "#o..#", "#####"] });
  assert.deepEqual(platz(z, 1), platz(z, 0));
});

test("Wenn zwei Figuren in ein neues Stockwerk übernommen werden, dann stehen sie auf denselben Startplätzen wie beim Spielstart", () => {
  const a = zwei(1, { raum: RAUM_FREI });
  const z = Kern.neuesSpiel(2, { phase: "spiel", raum: RAUM_FREI, spieler: a.spieler.map((s) => ({ ...s, x: 1.5, y: 1.5 })) });
  assert.deepEqual([platz(z, 0), platz(z, 1)], [{ x: 2.5, y: 2.5 }, { x: 3.5, y: 2.5 }]);
});

test("Wenn eine Figur allein spielt, dann steht sie auf dem Startfeld", () => {
  assert.deepEqual(platz(Kern.neuesSpiel(1, { phase: "spiel", raum: RAUM_FREI }), 0), { x: 2.5, y: 2.5 });
});

test("Wenn zwei Figuren mit eigenen Werten starten (Online-Koop), dann haben beide die Startwerte ihrer Figur", () => {
  const z = zwei(1, { figur: [4, 2] });
  assert.deepEqual(z.spieler.map((s) => [s.figur, s.aussehen, s.herzen]), [[4, 4, 4], [2, 2, 3]]);
  assert.equal(z.spieler[1].gesammelt.spurt, 1);
});

test("Wenn beide Figuren am Boden sind und jemand bestätigt, dann hat der neue Run wieder zwei Figuren", () => {
  const z = zwei();
  const tot = { ...z, phase: "vorbei", sperre: 0, spieler: z.spieler.map((s) => ({ ...s, herzen: 0 })) };
  const neu = Kern.tick(tot, [{ bestaetigen: true }, {}]);
  assert.equal(neu.phase, "spiel");
  assert.equal(neu.spieler.length, 2);
  assert.ok(neu.spieler.every((s) => s.herzen > 0));
});

test("Wenn nach einem Sieg bestätigt wird, dann hat der neue Run wieder zwei Figuren", () => {
  const z = zwei();
  const neu = Kern.tick({ ...z, phase: "sieg", sperre: 0 }, [{}, { bestaetigen: true }]);
  assert.equal(neu.phase, "spiel");
  assert.equal(neu.spieler.length, 2);
});

test("Wenn ein Einzelspieler-Run endet und bestätigt wird, dann bleibt es bei einer Figur", () => {
  const z = Kern.neuesSpiel(1, { phase: "spiel" });
  const neu = Kern.tick({ ...z, phase: "vorbei", sperre: 0, spieler: [{ ...z.spieler[0], herzen: 0 }] }, [{ bestaetigen: true }]);
  assert.equal(neu.spieler.length, 1);
});

test("Wenn im Spiel mit zwei Figuren jemand Esc drückt, dann bleibt die Phase spiel", () => {
  for (const eingaben of [[{ pause: true }, {}], [{}, { pause: true }], [{ pause: true }, { pause: true }]]) {
    const neu = Kern.tick(zwei(), eingaben);
    assert.equal(neu.phase, "spiel");
    assert.equal(neu.tick, 1, "der Tick läuft weiter");
  }
});

test("Wenn im Spiel mit einer Figur Esc gedrückt wird, dann pausiert es wie bisher", () => {
  assert.equal(Kern.tick(Kern.neuesSpiel(1, { phase: "spiel" }), [{ pause: true }]).phase, "pause");
});

test("Wenn im Koop die Phase pause erreicht ist (Rest eines alten Zustands), dann geht der nächste Tick zurück ins Spiel, ohne Taste", () => {
  const z = { ...zwei(), phase: "pause" };
  assert.equal(Kern.tick(z, [{}, {}]).phase, "spiel");
  assert.equal(Kern.tick(z, [{ pause: true }, {}]).phase, "spiel");
  assert.equal(Kern.tick(Kern.tick(z, [{}, {}]), [{}, {}]).tick, 1, "danach läuft das Spiel");
});

test("Wenn mit einer Figur pausiert wird, dann bleibt es in der Pause, bis Esc kommt", () => {
  const p = Kern.tick(Kern.neuesSpiel(1, { phase: "spiel" }), [{ pause: true }]);
  assert.equal(Kern.tick(p, [{}]).phase, "pause");
  assert.equal(Kern.tick(p, [{ pause: true }]).phase, "spiel");
});

test("Wenn beide Figuren am Boden sind und das Stockwerk fest vorgegeben ist, dann hat der Neustart wieder zwei Figuren", () => {
  const z = Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 2, stockwerk: Kern.MINI_STOCKWERK });
  assert.equal(z.stockwerk.zufaellig, false);
  const tot = { ...z, phase: "vorbei", sperre: 0, spieler: z.spieler.map((s) => ({ ...s, herzen: 0 })) };
  const neu = Kern.tick(tot, [{}, { bestaetigen: true }]);
  assert.equal(neu.phase, "spiel");
  assert.equal(neu.stockwerk.zufaellig, false);
  assert.equal(neu.spieler.length, 2);
  assert.ok(neu.spieler.every((s) => s.herzen > 0));
});

test("Wenn zwei Figuren am Start stehen, dann teilen sie keine Objekte miteinander (eine Änderung an der einen trifft nie die andere)", () => {
  const sammle = (o, pfad, aus) => { if (o && typeof o === "object") { aus.push([pfad, o]); Object.keys(o).forEach((k) => sammle(o[k], pfad + "." + k, aus)); } return aus; };
  const z = zwei();
  const a = sammle(z.spieler[0], "spieler[0]", []), b = sammle(z.spieler[1], "spieler[1]", []);
  for (const [pfad, o] of a) for (const [pfad2, o2] of b) assert.notEqual(o, o2, pfad + " und " + pfad2 + " sind dasselbe Objekt");
  assert.ok(a.length > 1, "es gibt verschachtelte Objekte, die geprüft wurden");
});
