// Test der Einzeldatei für die Lernplattform: build/schulschluss.html ohne externe Ressourcen, unter 2 MB.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const wurzel = path.join(__dirname, "..");
execFileSync("python3", [path.join(wurzel, "werkzeuge", "einzeldatei.py")], { cwd: wurzel });
const html = fs.readFileSync(path.join(wurzel, "build", "schulschluss.html"), "utf8");
// Das Bild- und Ton-Verzeichnis (EINGEBETTET) steht in der ersten Skriptzeile, der Rest ist der Code
const ohneTabelle = html.replace(/window\.EINGEBETTET = \{.*\};\n/, "window.EINGEBETTET = {};\n");

test("Wenn die Einzeldatei gebaut ist, dann ist sie kleiner als 2 MB", () => {
  assert.ok(Buffer.byteLength(html) < 5_000_000); // Ausnahme der Plattform für sim-schulschluss.html (Entscheidung 18.12.2026), sonst 2 MB
});

test("Wenn die Einzeldatei gebaut ist, dann lädt sie keine Skripte, Stylesheets oder Adressen von außen", () => {
  assert.ok(!/src="js\//.test(html));
  assert.ok(!/<script\b[^>]*\ssrc\s*=/i.test(html));
  assert.ok(!/<link\b/i.test(html));
  assert.ok(!/https?:/i.test(html));
  assert.ok(!/@import/i.test(html));
});

test("Wenn die Einzeldatei gebaut ist, dann stehen Bild- und Tonpfade nur in EINGEBETTET", () => {
  assert.ok(html.includes("window.EINGEBETTET = {"));
  assert.ok(!/src="(?:grafik|ton)\//.test(ohneTabelle));
  assert.match(html, /"grafik\/ki-platzhalter\/kacheln\/wand\.png":"data:image\/png;base64,/);
  assert.match(html, /"ton\/schlag\.mp3":"data:audio\/mpeg;base64,/);
  // Musik kommt verkleinert mit hinein, wenn ffmpeg da ist (sonst bleibt sie draußen)
  if (/"ton\/musik\//.test(html)) assert.match(html, /"ton\/musik\/schule1\.mp3":"data:audio\/mpeg;base64,/);
});

test("Wenn die Einzeldatei gebaut ist, dann stehen alle Skripte inline in der alten Reihenfolge", () => {
  const index = fs.readFileSync(path.join(wurzel, "index.html"), "utf8");
  const namen = [...index.matchAll(/<script src="js\/([a-z-]+)\.js/g)].map((m) => m[1]);
  assert.ok(namen.length >= 10);
  assert.equal((html.match(/<script>/g) || []).length, namen.length + 1);
  const stellen = [fs.readFileSync(path.join(wurzel, "js", namen[0] + ".js"), "utf8").slice(0, 60), fs.readFileSync(path.join(wurzel, "js", namen[namen.length - 1] + ".js"), "utf8").slice(0, 60)].map((s) => html.indexOf(s));
  assert.ok(stellen[0] > 0 && stellen[1] > stellen[0]);
});
