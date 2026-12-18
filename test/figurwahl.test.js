// #35 Figurwahl am Start: nur das Aussehen (1 bis 5) je Figur. Nahtstelle: Kern.neuesSpiel und Kern.tick, dazu der Speicher der Hülle.
const { test, assert, Kern, TESTRAUM, hoechstwerte } = require("./hilfen.js");
const Speicher = require("../js/speicher.js");

const titel = (optionen) => Kern.neuesSpiel(1, { raum: TESTRAUM, ...(optionen || {}) });
const aussehen = (z) => z.spieler.map((s) => s.aussehen);

test("Wenn ein Spiel ohne Angabe beginnt, dann hat Figur 1 das Aussehen 1 und im Koop Figur 2 das Aussehen 2", () => {
  assert.deepEqual(aussehen(titel()), [1]);
  assert.deepEqual(aussehen(titel({ spielerAnzahl: 2 })), [1, 2]);
});

test("Wenn neuesSpiel eine Auswahl bekommt, dann tragen die Figuren sie (ungültige Angaben werden zum Standard)", () => {
  assert.deepEqual(aussehen(titel({ aussehen: [4], spielerAnzahl: 2 })), [4, 2]);
  assert.deepEqual(aussehen(titel({ aussehen: [3, 5], spielerAnzahl: 2 })), [3, 5]);
  assert.deepEqual(aussehen(titel({ aussehen: [0, 6], spielerAnzahl: 2 })), [1, 2]);
  assert.deepEqual(aussehen(titel({ aussehen: ["x", 2.5], spielerAnzahl: 2 })), [1, 2]);
  assert.equal(Kern.AUSSEHEN_ANZAHL, 5);
});

test("Wenn auf dem Titelbildschirm \"nächste Figur\" kommt, dann wechselt das Aussehen 1 -> 2 -> ... -> 5 -> 1", () => {
  let z = titel();
  const gesehen = [];
  for (let k = 0; k < 5; k++) { z = Kern.tick(z, [{ figur: 1 }]); gesehen.push(z.spieler[0].aussehen); }
  assert.deepEqual(gesehen, [2, 3, 4, 5, 1]);
  assert.equal(z.phase, "titel", "der Wechsel startet das Spiel nicht");
});

test("Wenn auf dem Titelbildschirm \"vorige Figur\" kommt, dann geht es von 1 zurück auf 5", () => {
  const z = Kern.tick(titel(), [{ figur: -1 }]);
  assert.equal(z.spieler[0].aussehen, 5);
});

test("Wenn im Koop die zweite Figur wechselt, dann ändert sich nur ihr Aussehen", () => {
  const z = Kern.tick(titel({ spielerAnzahl: 2 }), [{}, { figur: 1 }]);
  assert.deepEqual(aussehen(z), [1, 3]);
});

test("Wenn das Spiel läuft, dann ändert \"figur\" nichts mehr", () => {
  const z = Kern.tick(titel({ phase: "spiel" }), [{ figur: 1 }]);
  assert.equal(z.spieler[0].aussehen, 1);
});

test("Wenn der Run startet, dann trägt die Figur das gewählte Aussehen", () => {
  let z = Kern.tick(titel(), [{ figur: 1 }]);
  z = Kern.tick(z, [{ bestaetigen: true }]);
  assert.equal(z.phase, "spiel");
  assert.equal(z.spieler[0].aussehen, 2);
});

test("Wenn der Run vorbei ist und neu beginnt, dann behält die Figur ihr Aussehen (auch im Koop)", () => {
  let z = titel({ aussehen: [4, 5], spielerAnzahl: 2, phase: "vorbei" });
  z = Kern.tick({ ...z, sperre: 0 }, [{ bestaetigen: true }]);
  assert.equal(z.phase, "spiel");
  assert.deepEqual(aussehen(z), [4, 5]);
});

test("Wenn eine Figur ein anderes Aussehen hat, dann sind Leben, Tempo, Schaden und alle anderen Werte gleich", () => {
  const ohne = (z) => z.spieler.map(({ aussehen: _, ...rest }) => rest);
  const basis = ohne(titel());
  for (let a = 1; a <= 5; a++) assert.deepEqual(ohne(titel({ aussehen: [a] })), basis, "Aussehen " + a);
  // und im Spiel: gleiche Eingaben, gleicher Verlauf bis auf das Aussehen
  const lauf = (a) => { let z = titel({ aussehen: [a], phase: "spiel" }); for (let n = 0; n < 120; n++) z = Kern.tick(z, [{ rechts: true, werfen: true, ziel: { x: 8, y: 3 } }]); return z; };
  assert.deepEqual(ohne(lauf(1)), ohne(lauf(5)));
  assert.deepEqual(lauf(1).geschosse, lauf(5).geschosse);
});

// ---- Speicher der Hülle ----
const mitSpeicher = (inhalt, fn) => {
  const daten = new Map(inhalt === null ? [] : [[Speicher.SCHLUESSEL_AUSSEHEN, inhalt]]);
  globalThis.localStorage = { getItem: (k) => (daten.has(k) ? daten.get(k) : null), setItem: (k, v) => daten.set(k, String(v)), removeItem: (k) => daten.delete(k) };
  try { fn(daten); } finally { delete globalThis.localStorage; }
};

test("Wenn die Wahl gespeichert wird, dann steht sie beim Laden wieder da (eigener Schlüssel, nicht der der Freischaltungen)", () => {
  mitSpeicher(null, (daten) => {
    assert.notEqual(Speicher.SCHLUESSEL_AUSSEHEN, Speicher.SCHLUESSEL);
    assert.equal(Speicher.speichernAussehen([3, 5]), true);
    assert.deepEqual(Speicher.ladenAussehen(), [3, 5]);
    assert.equal(daten.has(Speicher.SCHLUESSEL), false);
  });
});

test("Wenn nichts oder Kaputtes gespeichert ist, dann liefert das Laden Standardwerte (leere Liste, ungültige Stellen null)", () => {
  for (const inhalt of [null, "{kaputt", "5", "[]"]) mitSpeicher(inhalt, () => assert.deepEqual(Speicher.ladenAussehen(), []));
  mitSpeicher("[0, 9, \"x\", 2.5, 4]", () => assert.deepEqual(Speicher.ladenAussehen(), [null, null, null, null, 4]));
});

test("Wenn der Speicher fehlt oder wirft, dann geht das Spiel ohne Speichern weiter", () => {
  assert.deepEqual(Speicher.ladenAussehen(), []);
  assert.equal(Speicher.speichernAussehen([2]), false);
  globalThis.localStorage = { getItem() { throw new Error("gesperrt"); }, setItem() { throw new Error("voll"); } };
  try {
    assert.deepEqual(Speicher.ladenAussehen(), []);
    assert.equal(Speicher.speichernAussehen([2]), false);
  } finally { delete globalThis.localStorage; }
});
