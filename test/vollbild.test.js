// Vollbild (#79): Hülle mit Attrappen für Dokument und Fenster (kein Browser nötig).
const test = require("node:test");
const assert = require("node:assert");
const Vollbild = require("../js/vollbild.js");

function attrappe({ kann = true } = {}) {
  const hoerer = {};
  const klassen = new Set();
  const knopf = { hidden: true, textContent: "Vollbild", hoerer: {}, addEventListener(n, f) { (this.hoerer[n] = this.hoerer[n] || []).push(f); }, blur() {} };
  const dok = {
    fullscreenEnabled: kann,
    fullscreenElement: null,
    documentElement: {
      classList: { toggle(k, an) { if (an) klassen.add(k); else klassen.delete(k); } },
      requestFullscreen() { dok.fullscreenElement = this; (hoerer.fullscreenchange || []).forEach((f) => f()); return Promise.resolve(); },
    },
    exitFullscreen() { dok.fullscreenElement = null; (hoerer.fullscreenchange || []).forEach((f) => f()); return Promise.resolve(); },
    getElementById: (id) => (id === "vollbild-knopf" ? knopf : null),
    addEventListener(n, f) { (hoerer[n] = hoerer[n] || []).push(f); },
  };
  const fensterHoerer = {};
  const fenster = { document: dok, addEventListener(n, f) { (fensterHoerer[n] = fensterHoerer[n] || []).push(f); } };
  const taste = (code, mehr = {}) => (fensterHoerer.keydown || []).forEach((f) => f({ code, repeat: false, ...mehr }));
  return { dok, knopf, fenster, klassen, taste };
}

test("Wenn die Leinwand 1920 px breit angezeigt wird (Spielgröße 1280), dann zeichnet das Spiel mit Faktor 1,5", () => {
  assert.strictEqual(Vollbild.faktor(1920, 1280), 1.5);
});

test("Wenn die Leinwand kleiner oder gar nicht angezeigt wird, dann bleibt der Faktor 1; sehr groß höchstens 4", () => {
  assert.strictEqual(Vollbild.faktor(800, 1280), 1);
  assert.strictEqual(Vollbild.faktor(0, 1280), 1);
  assert.strictEqual(Vollbild.faktor(undefined, 1280), 1);
  assert.strictEqual(Vollbild.faktor(99999, 1280), 4);
  assert.strictEqual(Vollbild.faktor(1281, 1280), 1); // gerundet: kein Neubau bei jedem Pixel
});

test("Wenn der Browser kein Vollbild kann, dann bleibt der Knopf versteckt und V tut nichts", () => {
  const a = attrappe({ kann: false });
  Vollbild.starten(a.fenster, () => assert.fail("kein Wechsel erwartet"));
  assert.strictEqual(a.knopf.hidden, true);
  a.taste("KeyV");
  assert.strictEqual(a.dok.fullscreenElement, null);
});

test("Wenn man V drückt, dann ist das Spiel im Vollbild; noch einmal V, dann wieder aus", () => {
  const a = attrappe();
  const wechsel = [];
  Vollbild.starten(a.fenster, (an) => wechsel.push(an));
  assert.strictEqual(a.knopf.hidden, false);
  a.taste("KeyV");
  assert.ok(a.klassen.has("vollbild"));
  assert.strictEqual(a.knopf.textContent, "Vollbild aus");
  a.taste("KeyV");
  assert.ok(!a.klassen.has("vollbild"));
  assert.strictEqual(a.knopf.textContent, "Vollbild");
  assert.deepStrictEqual(wechsel, [true, false]);
});

test("Wenn man auf den Knopf klickt, dann schaltet er das Vollbild an und aus", () => {
  const a = attrappe();
  Vollbild.starten(a.fenster);
  a.knopf.hoerer.click[0]();
  assert.ok(a.dok.fullscreenElement);
  a.knopf.hoerer.click[0]();
  assert.strictEqual(a.dok.fullscreenElement, null);
});

test("Wenn Strg+V gedrückt wird (Einfügen), dann bleibt das Vollbild aus", () => {
  const a = attrappe();
  Vollbild.starten(a.fenster);
  a.taste("KeyV", { ctrlKey: true });
  assert.strictEqual(a.dok.fullscreenElement, null);
});

test("Wenn der Browser das Vollbild ablehnt, dann gibt es keinen Fehler", async () => {
  const a = attrappe();
  a.dok.documentElement.requestFullscreen = () => Promise.reject(new Error("abgelehnt"));
  Vollbild.starten(a.fenster);
  a.taste("KeyV");
  await new Promise((r) => setTimeout(r, 0)); // unbehandelte Ablehnung würde den Test scheitern lassen
  assert.strictEqual(a.dok.fullscreenElement, null);
});

test("Wenn man in einem Eingabefeld V tippt (Lobby-Code), dann bleibt das Vollbild aus", () => {
  const a = attrappe();
  Vollbild.starten(a.fenster);
  a.taste("KeyV", { target: { tagName: "INPUT" } });
  assert.strictEqual(a.dok.fullscreenElement, null);
});
