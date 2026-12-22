// Klicksperre bei der Kartenwahl und Partner-Herzen im Koop (nur Hülle: Eingabe und Anzeige, der Kern bleibt unberührt).
const test = require("node:test");
const assert = require("node:assert/strict");
const Kern = require("../js/kern.js");
global.Kern = Kern; // im Browser global, js/zeichnen.js liest es zur Laufzeit
global.window = { devicePixelRatio: 1 };
const Zeichnen = (global.Zeichnen = require("../js/zeichnen.js"));
global.Kamera = require("../js/kamera.js");
global.Textpassen = require("../js/textpassen.js");
const Eingabe = require("../js/eingabe.js");

let uhr = 0;
Zeichnen.uhr = () => uhr;

function attrappe() {
  const hoerer = {};
  const ziel = () => ({ addEventListener(n, f) { (hoerer[n] = hoerer[n] || []).push(f); } });
  const dokument = { querySelector: () => null, querySelectorAll: () => [], body: { classList: { add() {} } } };
  const leinwand = { ...ziel(), ownerDocument: dokument, style: { width: "1280px" }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 576 }) };
  const fenster = ziel();
  return { eingaben: Eingabe.starten(fenster, leinwand, 0), los: (n, e) => (hoerer[n] || []).forEach((f) => f({ preventDefault() {}, ...e })) };
}
const karten = Object.keys(Kern.FAEHIGKEITEN);
function wahl(stufe = 2, liste = karten.slice(0, 3)) {
  const z = Kern.neuesSpiel(1, { phase: "spiel" });
  return { ...z, phase: "levelup", auswahl: liste, wahlSpieler: 0, spieler: z.spieler.map((s) => ({ ...s, stufe })) };
}
function klickAufKarte(a, z, nr) {
  const r = Zeichnen.wahlkartenRechtecke(z.raum, 3)[nr];
  a.los("pointerdown", { pointerType: "mouse", button: 0, clientX: r.x + r.b / 2, clientY: r.y + r.h / 2 });
}

test("Wenn die Karten gerade erschienen sind, dann zählen Klick und Taste noch nicht; nach der Sperre schon", () => {
  const a = attrappe(), z = wahl();
  uhr = 1000;
  assert.equal(a.eingaben(z)[0].wahl, undefined);
  klickAufKarte(a, z, 1);
  uhr += Zeichnen.KARTEN_SPERRE - 50;
  assert.equal(a.eingaben(z)[0].wahl, undefined, "Klick in der Sperre");
  a.los("keydown", { code: "Digit2" });
  assert.equal(a.eingaben(z)[0].wahl, undefined, "Taste in der Sperre");
  uhr += 100;
  assert.equal(a.eingaben(z)[0].wahl, undefined, "der frühe Klick wirkt auch später nicht nach");
  klickAufKarte(a, z, 1);
  assert.equal(a.eingaben(z)[0].wahl, 1, "Klick nach der Sperre");
  a.los("keydown", { code: "Digit3" });
  assert.equal(a.eingaben(z)[0].wahl, 2, "Taste nach der Sperre");
});

test("Wenn nach der Wahl sofort neue Karten kommen, dann beginnt die Sperre neu", () => {
  const a = attrappe();
  uhr = 50000;
  a.eingaben(wahl(5));
  uhr += Zeichnen.KARTEN_SPERRE + 1;
  assert.equal(Zeichnen.kartenSperre(wahl(5), 0), 0);
  assert.ok(Zeichnen.kartenSperre(wahl(6, karten.slice(3, 6)), 0) > 0.9);
});

test("Wenn der Zustand jeden Tick neu entsteht, dann läuft die Sperre trotzdem ab (Gleichschritt online)", () => {
  uhr = 90000;
  Zeichnen.kartenSperre(wahl(8), 0);
  uhr += Zeichnen.KARTEN_SPERRE / 2;
  Zeichnen.kartenSperre({ ...wahl(8), phase: "spiel", auswahl: null }, 0); // kurzes Zurückspringen beim Nachrechnen
  uhr += Zeichnen.KARTEN_SPERRE / 2 + 1;
  assert.equal(Zeichnen.kartenSperre(wahl(8), 0), 0);
});

test("Wenn mehrere Figuren spielen, dann kennt die Anzeige je Mitspieler Nummer und Herzen; allein bleibt sie leer", () => {
  const allein = Kern.neuesSpiel(1, { phase: "spiel" }), zwei = Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 2 });
  assert.deepEqual(Zeichnen.partnerListe(allein, 0), []);
  assert.deepEqual(Zeichnen.partnerListe(zwei, 0).map((p) => p.nr), [1]);
  assert.deepEqual(Zeichnen.partnerListe(zwei, 1).map((p) => p.nr), [0], "ich selbst stehe nicht in der Liste");
  const s = zwei.spieler[1], mit = (mehr) => Zeichnen.partnerListe({ ...zwei, spieler: [zwei.spieler[0], { ...s, ...mehr }] }, 0)[0];
  assert.equal(mit({ herzen: 0 }).amBoden, true);
  assert.equal(mit({ herzen: 2, herzenMax: 4 }).alsZahl, false);
  assert.equal(mit({ herzen: 9, herzenMax: 12 }).alsZahl, true);
  const vier = { ...zwei, spieler: [0, 1, 2, 3].map(() => s) };
  assert.deepEqual(Zeichnen.partnerListe(vier, 2).map((p) => p.nr), [0, 1, 3], "auch für vier Figuren");
});

test("Wenn mehrere noch wählen, dann nennt der Wartetext sie; zu zweit bleibt er wie bisher (#98)", () => {
  const z = (gewaehlt) => ({ spieler: gewaehlt.map(() => ({})), gewaehlt });
  assert.equal(Zeichnen.wartetAufWahl(z([true, false]), 0), "Mitspieler wählt noch …");
  assert.equal(Zeichnen.wartetAufWahl(z([true, true, false]), 0), "Spieler 3 wählt noch …");
  assert.equal(Zeichnen.wartetAufWahl(z([false, true, false, true]), 1), "Spieler 1 und 3 wählen noch …");
  assert.equal(Zeichnen.wartetAufWahl(z([false, false, true, false]), 2), "Spieler 1, 2 und 4 wählen noch …");
});

test("Wenn jemand ausgestiegen ist, dann steht er nicht mehr bei den Herzen der Mitspieler (#98)", () => {
  let z = Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 4 });
  z = Kern.tick(z, [{}, { ausgestiegen: true }, {}, {}]);
  assert.deepEqual(Zeichnen.partnerListe(z, 0).map((p) => p.nr), [2, 3]);
});

test("Wenn meine Figur eine Fähigkeit hat, dann stehen die Partner-Herzen unter deren Feld und verdecken es nicht", () => {
  const z = Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 4 });
  const mit = { ...z, spieler: z.spieler.map((s, nr) => (nr === 0 ? { ...s, aktiv: Object.keys(Kern.AKTIVE)[0] } : s)) };
  const feldUnten = 8 + 16 * Zeichnen.SKALIERUNG + 10 + 14 + 10 + 26 + 8 + 44; // siehe aktivLeiste
  assert.ok(Zeichnen.partnerOben(mit, 0) >= feldUnten + 20, "auch die Zeile mit der laufenden Wirkung bleibt frei");
  assert.ok(Zeichnen.partnerOben(mit, 1) < feldUnten, "wer keine Fähigkeit hat, behält die Herzen oben");
  assert.ok(Zeichnen.partnerOben(z, 0) < feldUnten);
});
