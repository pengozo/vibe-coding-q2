// #37 Figur schaut zur Maus: reine Anzeige-Funktion Bilder.blickRichtung (der Kern bleibt unverändert).
const { test, assert } = require("./hilfen.js");
const Bilder = require("../js/bilder.js");

const figur = { x: 5, y: 5 };
const zeiger = (x, y, zeit) => ({ x, y, zeit: zeit === undefined ? 1000 : zeit });

test("Wenn die Maus rechts oben steht und rechts überwiegt, dann blickt die Figur nach rechts, auch beim Laufen nach links", () => {
  assert.equal(Bilder.blickRichtung(figur, zeiger(8, 4), "links", 1100), "rechts");
});

test("Wenn die Maus rechts oben steht und oben überwiegt, dann blickt die Figur nach oben", () => {
  assert.equal(Bilder.blickRichtung(figur, zeiger(6, 1), "links", 1100), "oben");
});

test("Wenn die Maus links bzw. unten steht, dann blickt die Figur links bzw. unten", () => {
  assert.equal(Bilder.blickRichtung(figur, zeiger(1, 5.5), "rechts", 1100), "links");
  assert.equal(Bilder.blickRichtung(figur, zeiger(5.5, 9), "oben", 1100), "unten");
});

test("Wenn keine Maus da ist, dann gilt die Laufrichtung", () => {
  assert.equal(Bilder.blickRichtung(figur, null, "oben", 1100), "oben");
  assert.equal(Bilder.blickRichtung(figur, undefined, "links", 1100), "links");
});

test("Wenn die Maus länger als 2 Sekunden unbewegt ist, dann gilt die Laufrichtung; knapp darunter noch die Maus", () => {
  assert.equal(Bilder.blickRichtung(figur, zeiger(8, 5, 1000), "oben", 2999), "rechts");
  assert.equal(Bilder.blickRichtung(figur, zeiger(8, 5, 1000), "oben", 3001), "oben");
});

test("Wenn die Maus genau auf der Figur steht, dann gilt die Laufrichtung", () => {
  assert.equal(Bilder.blickRichtung(figur, zeiger(5, 5), "links", 1100), "links");
});

test("Wenn jede Figur ihren eigenen Zeiger hat, dann blickt jede für sich (die ohne Zeiger in Laufrichtung)", () => {
  const a = Bilder.blickRichtung({ x: 2, y: 2 }, zeiger(9, 2), "unten", 1100);
  const b = Bilder.blickRichtung({ x: 8, y: 2 }, null, "oben", 1100);
  assert.deepEqual([a, b], ["rechts", "oben"]);
});

test("Wenn der Versatz waagerecht und senkrecht gleich groß ist, dann gilt die waagerechte Richtung (wie beim Laufen)", () => {
  assert.equal(Bilder.blickRichtung(figur, zeiger(7, 7), "oben", 1100), "rechts");
});
