// Tests für den Speicher der Hülle (js/speicher.js) mit einem einfachen Ersatz für localStorage. Der Kern ist daran nicht beteiligt.
const test = require("node:test");
const assert = require("node:assert/strict");
const Speicher = require("../js/speicher.js");

const mitSpeicher = (inhalt, fn) => {
  const daten = new Map(inhalt ? [[Speicher.SCHLUESSEL, inhalt]] : []);
  globalThis.localStorage = { getItem: (k) => (daten.has(k) ? daten.get(k) : null), setItem: (k, v) => daten.set(k, String(v)), removeItem: (k) => daten.delete(k) };
  try { fn(daten); } finally { delete globalThis.localStorage; }
};

test("Wenn gespeichert wird, dann steht die Liste beim Laden wieder da", () => {
  mitSpeicher(null, () => {
    assert.equal(Speicher.speichern(["zirkel"]), true);
    assert.deepStrictEqual(Speicher.laden(), ["zirkel"]);
  });
});

test("Wenn schon etwas gespeichert ist (z. B. aus einem zweiten Tab), dann bleibt es beim Speichern einer anderen Liste erhalten", () => {
  mitSpeicher(JSON.stringify(["radiergummi", "zirkel"]), () => {
    Speicher.speichern(["pausenbrot", "zirkel"]);
    assert.deepStrictEqual(Speicher.laden(), ["radiergummi", "zirkel", "pausenbrot"]);
  });
});

test("Wenn der gespeicherte Eintrag kaputt ist, dann wird er beim Speichern ersetzt und beim Laden kommt eine leere Liste", () => {
  mitSpeicher("{kaputt", () => {
    assert.deepStrictEqual(Speicher.laden(), []);
    Speicher.speichern(["zirkel"]);
    assert.deepStrictEqual(Speicher.laden(), ["zirkel"]);
  });
});

test("Wenn gelöscht wird, dann ist alles weg, auch wenn danach nur eine leere Liste gespeichert wird", () => {
  mitSpeicher(JSON.stringify(["zirkel"]), () => {
    Speicher.loeschen();
    assert.deepStrictEqual(Speicher.laden(), []);
    Speicher.speichern([]);
    assert.deepStrictEqual(Speicher.laden(), []);
  });
});

test("Wenn localStorage fehlt oder wirft, dann geht nichts kaputt", () => {
  assert.equal(Speicher.speichern(["zirkel"]), false);
  assert.deepStrictEqual(Speicher.laden(), []);
  globalThis.localStorage = { getItem() { throw new Error("gesperrt"); }, setItem() { throw new Error("gesperrt"); }, removeItem() { throw new Error("gesperrt"); } };
  try {
    assert.equal(Speicher.speichern(["zirkel"]), false);
    assert.deepStrictEqual(Speicher.laden(), []);
  } finally { delete globalThis.localStorage; }
});
