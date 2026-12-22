// Alle Skript-Tags in index.html tragen dieselbe ?v=-Version (sonst mischt der Browser-Zwischenspeicher alte und neue Dateien).
// Wenn dieser Test rot ist: python3 werkzeuge/version_setzen.py ausführen.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const tags = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);

test("jedes Skript-Tag hat ?v= mit derselben Version", () => {
  assert.ok(tags.length >= 7);
  const versionen = tags.map((t) => (/\?v=([^"&]+)$/.exec(t) || [])[1]);
  assert.ok(versionen.every(Boolean), "Skript ohne ?v=: " + tags.filter((t, i) => !versionen[i]).join(", "));
  assert.strictEqual(new Set(versionen).size, 1, "verschiedene Versionen: " + [...new Set(versionen)].join(", "));
});

test("Fehler.js wird als erstes Skript geladen", () => {
  assert.match(tags[0], /^js\/fehler\.js/);
});

test("jede Datei js/*.js ist eingebunden", () => {
  const dateien = fs.readdirSync(path.join(__dirname, "..", "js")).filter((d) => d.endsWith(".js"));
  const eingebunden = tags.map((t) => t.split("?")[0].replace("js/", ""));
  dateien.forEach((d) => assert.ok(eingebunden.includes(d), d + " fehlt in index.html"));
});

test("Fehler.fehlendes erkennt veraltete Dateien", () => {
  const Fehler = require("../js/fehler.js");
  const ok = { Kern: { tick() {}, neuesSpiel() {}, zuSpeichern() {} }, Gleichschritt: {}, Eingabe: { starten() {} },
    Speicher: { laden() {}, speichern() {}, loeschen() {} }, Bilder: { holen() {} }, Zeichnen: { zeichne() {}, anpassen() {} }, Kamera: { ziel() {}, zuWelt() {} } };
  assert.deepStrictEqual(Fehler.fehlendes(ok), []);
  assert.deepStrictEqual(Fehler.fehlendes({ ...ok, Kern: { tick() {}, neuesSpiel() {} } }), ["Kern.zuSpeichern"]);
  assert.deepStrictEqual(Fehler.fehlendes({ ...ok, Gleichschritt: undefined }), ["Gleichschritt"]);
});
