const test = require("node:test");
const assert = require("node:assert/strict");
const Kern = require("../js/kern.js");
const Bilder = require("../js/bilder.js");
const Zeichnen = require("../js/zeichnen.js");

function aufstieg(anzahl = 1, doppelt = false) {
  const z = Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: anzahl });
  for (const s of z.spieler) s.erfahrung = Kern.schwelle(s.stufe) + (doppelt ? Kern.schwelle(s.stufe + 1) : 0);
  return Kern.tick(z, [{}, {}]);
}

test("Jede Aufstiegskarte hat einen eigenen Eintrag in der Bildtabelle", () => {
  for (const typ of Object.keys(Kern.FAEHIGKEITEN)) assert.ok(Bilder.DING_BILDER[typ], typ);
});

test("Die Anzeige startet nur einmal und bestätigt erst die übernommene Wahl", () => {
  const bild = Object.create(Zeichnen);
  const z = aufstieg();
  const vorher = JSON.stringify(z);
  const wahl = bild.wahlWechsel(z, 0, 100);
  assert.equal(wahl.start, 100);
  assert.equal(bild.wahlWechsel(Kern.tick(z, [{ wahl: 9 }]), 0, 130), wahl);
  assert.ok(!bild.wahlErfolg);
  const spiel = Kern.tick(z, [{ wahl: 2 }]);
  assert.equal(bild.wahlWechsel(spiel, 0, 200), null);
  assert.deepEqual(bild.wahlErfolg, { typ: z.auswahl[2], k: 2, start: 200 });
  assert.equal(JSON.stringify(z), vorher);
  bild.wahlWechsel({ ...spiel, phase: "titel" }, 0, 300);
  assert.equal(bild.wahlErfolg, null);
});

test("Beim Kettenaufstieg beginnt die nächste Auswahl ohne Verzögerung", () => {
  const bild = Object.create(Zeichnen);
  const z = aufstieg(1, true);
  bild.wahlWechsel(z, 0, 0);
  const weiter = Kern.tick(z, [{ wahl: 0 }]);
  const neu = bild.wahlWechsel(weiter, 0, 1);
  assert.equal(neu.start, 1);
  assert.equal(neu.liste, weiter.auswahl);
  assert.ok(!bild.wahlErfolg);
});

test("Die zweite Figur sieht nur eigene Karten und wartet nach ihrer Wahl", () => {
  const bild = Object.create(Zeichnen);
  const z = aufstieg(2);
  assert.equal(bild.wahlWechsel(z, 1, 0).liste, z.auswahl[1]);
  const warten = Kern.tick(z, [{}, { wahl: 1 }]);
  assert.equal(bild.wahlWechsel(warten, 1, 10), null);
  assert.equal(bild.wahlErfolg.typ, z.auswahl[1][1]);
  const spiel = Kern.tick(warten, [{ wahl: 2 }, {}]);
  bild.wahlWechsel(spiel, 1, 20);
  assert.equal(bild.wahlErfolg.start, 10);
});

test("Auch die automatische Koop-Wahl bestätigt die richtige Karte", () => {
  const bild = Object.create(Zeichnen);
  const z = aufstieg(2);
  bild.wahlWechsel(z, 1, 100);
  const spiel = Kern.tick({ ...z, wahlTicks: Kern.WAHL_ZEITLIMIT - 1 }, [{}, {}]);
  bild.wahlWechsel(spiel, 1, 200);
  assert.equal(bild.wahlErfolg.typ, z.auswahl[1][0]);
});
