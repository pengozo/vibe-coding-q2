// Tests zu den Animationen: Filme (js/filme.js), Bewegung (js/bewegung.js) und ihr Einbau. Reine Anzeige, der Kern merkt nichts davon.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { runInNewContext } = require("node:vm");
const FILME = require("../js/filme.js");
const Bilder = require("../js/bilder.js");
const Bewegung = require("../js/bewegung.js");
const wurzel = path.join(__dirname, "..");

// Breite und Höhe aus dem PNG-Kopf
const mass = (pfad) => { const b = fs.readFileSync(pfad); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test("Wenn ein Film in der Liste steht, dann gibt es seinen Bildstreifen in genau der passenden Größe", () => {
  for (const [name, f] of Object.entries(FILME)) {
    const [b, h] = mass(path.join(wurzel, "grafik", "ki-platzhalter", "film", name + ".png"));
    assert.deepEqual([b, h], f.gross ? [f.b * f.gross, f.h * f.gross] : [f.b * f.n, f.h], name);
    if (Array.isArray(f.ms)) assert.equal(f.ms.length, f.n, name);
  }
});

test("Wenn die Zeit läuft, dann laufen die Bilder eines Films der Reihe nach im Kreis, auch mit verschiedenen Dauern", () => {
  const n = FILME.kolben.n, ms = FILME.kolben.ms;
  assert.deepEqual([0, 1, n - 1, n, n + 2].map((k) => Bilder.filmNummer("kolben", k * ms + 1)), [0, 1, n - 1, 0, 2]);
  assert.ok(Array.isArray(FILME.uhr.ms));
  assert.equal(Bilder.filmNummer("uhr", FILME.uhr.ms[0] - 1), 0);
  assert.equal(Bilder.filmNummer("uhr", FILME.uhr.ms[0] + 1), 1);
  assert.deepEqual([0, 0.5, 1].map((a) => Bilder.filmAnteil("schlag", a)), [0, FILME.schlag.n / 2, FILME.schlag.n - 1]);
});

// Bilder.js in einer eigenen Welt laden: welche Dateien es gibt, entscheidet `da`
function welt(da) {
  const angefragt = [], leinwand = () => ({ getContext: () => ({ drawImage() {}, fillRect() {} }) });
  class Image { set src(v) { angefragt.push(v); if (da(v)) this.onload(); else this.onerror(); } }
  const B = runInNewContext(fs.readFileSync(path.join(wurzel, "js", "filme.js"), "utf8") + "\n" + fs.readFileSync(path.join(wurzel, "js", "bilder.js"), "utf8") + ";Bilder", { Image, window: {}, document: { createElement: leinwand } });
  return { B, angefragt };
}
test("Wenn ein Film noch nicht geladen ist oder fehlt, dann bleibt das Standbild; ist er da, läuft er", () => {
  const ohne = welt((v) => v.startsWith("grafik/ki-platzhalter/") && !v.includes("/film/"));
  assert.equal(ohne.B.filmName("kolben", 0, "kolben"), null);
  const mit = welt((v) => v.startsWith("grafik/ki-platzhalter/"));
  assert.ok(!mit.angefragt.some((v) => v.includes("/film/")), "lädt nicht schon beim Start");
  assert.equal(mit.B.filmName("kolben", 0, "kolben"), null, "beim ersten Mal nur anfragen");
  assert.equal(mit.B.filmName("kolben", 0, "kolben"), "film:kolben#0");
  assert.equal(mit.B.holen("film:kolben#3").width, FILME.kolben.b);
  assert.equal(mit.B.filmName("gibtsnicht", 0), null);
});

test("Wenn die Klasse ein Bild selbst gezeichnet hat, dann läuft kein KI-Film darüber; ein eigener Film schon", () => {
  const eigen = welt((v) => v === "grafik/gegner/kolben.png" || v.startsWith("grafik/ki-platzhalter/"));
  for (let k = 0; k < 3; k++) assert.equal(eigen.B.filmName("kolben", 0, "kolben"), null);
  const beides = welt((v) => v === "grafik/gegner/kolben.png" || v === "grafik/film/kolben.png" || v.startsWith("grafik/ki-platzhalter/"));
  beides.B.filmName("kolben", 0, "kolben");
  assert.equal(beides.B.filmName("kolben", 0, "kolben"), "film:kolben#0");
});

test("Wenn der Boden ein großes Muster hat, dann wiederholt es sich alle vier Kacheln und deckt 16 verschiedene Stücke ab", () => {
  const { B } = welt((v) => v.startsWith("grafik/ki-platzhalter/")), m = (i, j) => B.bodenMuster("sport", "kacheln/boden-sport-0", i, j);
  m(0, 0);
  const alle = new Set(); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) alle.add(m(i, j));
  assert.equal(alle.size, 16);
  assert.equal(m(1, 2), m(5, 6));
  assert.equal(m(0, 0), m(4, 8));
  assert.equal(B.bodenMuster("musik", "kacheln/boden-musik-0", 0, 0), null);
});

test("Wenn ein Gegner federt, dann höchstens 3 Bildpunkte hoch und nie stark verzerrt; im Stand bleibt er am Boden", () => {
  for (let k = 0; k < 400; k++) {
    const l = Bewegung.federn(k * 0.013, 0.4, k, false), st = Bewegung.federn(1, 0.4, k, true);
    assert.ok(l.hoch >= 0 && l.hoch <= 3 && l.sx > 0.9 && l.sx < 1.1 && l.sy > 0.9 && l.sy < 1.1);
    assert.equal(st.hoch, 0);
    const p = Bewegung.prellen(k * 7); assert.ok(p >= 0 && p <= 7);
    const q = Bewegung.kopf(k * 0.013, 0.4, k, k % 2 === 0); assert.ok(q >= 0 && q <= 1);
  }
});

test("Wenn der Endgegner die Phase oder Blickrichtung wechselt, dann gibt es für jede Fassung der Schulglocke einen Film und für jede Ballmaschine einen Korbplatz", () => {
  const Zeichnen = require("../js/zeichnen.js"), Kern = require("../js/kern.js");
  const richtungen = Object.keys(Zeichnen.KORB_VERSATZ);
  assert.equal(richtungen.length, 8);
  for (const phase of Object.keys(Kern.GEGNERTYPEN.schulglocke.phasen)) for (const r of richtungen) assert.ok(FILME[Bilder.bossBildName("schulglocke", phase, r)], phase + " " + r);
  for (const phase of Object.keys(Kern.GEGNERTYPEN.turmuhr.phasen)) assert.ok(FILME["turmuhr-" + phase], phase);
});

test("Wenn der Bodenstreifen erst nach dem ersten Bild ankommt, dann merkt das der Boden-Zwischenspeicher und zeichnet neu", () => {
  const Zeichnen = require("../js/zeichnen.js"), alt = { Bilder: global.Bilder, umg: Zeichnen.umg, log: Zeichnen.bildLog, versatz: Zeichnen.versatz };
  let da = null;
  global.Bilder = { ...Bilder, holen: () => da, holenUmgebung: () => null };
  Zeichnen.umg = { thema: "sport", id: 1, gang: {} }; Zeichnen.versatz = { x: 0, y: 0 }; Zeichnen.bildLog = [];
  try {
    Zeichnen.umgBoden({ drawImage() {} }, 1, 1);
    const eintrag = Zeichnen.bildLog.find((e) => e[1] === "film:boden-sport"), gueltig = () => eintrag[0](eintrag[1]) === eintrag[2];
    assert.ok(eintrag && gueltig());
    da = { width: 128, height: 96 };
    assert.ok(!gueltig());
  } finally { global.Bilder = alt.Bilder; if (!alt.Bilder) delete global.Bilder; Object.assign(Zeichnen, { umg: alt.umg, bildLog: alt.log, versatz: alt.versatz }); }
});

test("Wenn Bildstreifen geladen sind, dann stehen sie nicht in der Liste „Noch KI-Bilder“: die Klasse malt das Standbild", () => {
  const r = require("../js/meldung.js").fehlendes([{ name: "a", pfad: "film/kolben.png", quelle: "ki" }, { name: "b", pfad: "gegner/kolben.png", quelle: "ki" }], []);
  assert.equal(r.kiAnzahl, 1);
  assert.deepEqual(r.kiListe.map((b) => b.pfad), ["grafik/gegner/kolben.png"]);
});
