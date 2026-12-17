// #28 Kern im Koop: zwei Figuren, Neustart behält beide, Esc pausiert nicht.
const test = require("node:test");
const assert = require("node:assert/strict");
const Kern = require("../js/kern.js");

const zwei = (seed = 1, opt = {}) => Kern.neuesSpiel(seed, { phase: "spiel", spielerAnzahl: 2, ...opt });

test("Wenn neuesSpiel mit spielerAnzahl 2 aufgerufen wird, dann gibt es zwei Figuren am Start; ohne die Option eine", () => {
  const z = zwei();
  assert.equal(z.spieler.length, 2);
  assert.deepEqual({ x: z.spieler[1].x, y: z.spieler[1].y }, { x: z.spieler[0].x, y: z.spieler[0].y });
  assert.equal(z.spieler[1].herzen, z.spieler[0].herzen);
  assert.notEqual(z.spieler[0], z.spieler[1]);
  assert.equal(Kern.neuesSpiel(1, { phase: "spiel" }).spieler.length, 1);
  assert.equal(Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 1 }).spieler.length, 1);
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
