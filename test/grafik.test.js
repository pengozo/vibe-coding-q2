// Tests für die Grafik-Wahl (#34): Blickrichtung, Phase -> Bildname, Rückfall. Nur reine Funktionen, keine Bilder nötig.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const Bilder = require("../js/bilder.js");

test("Wenn die Figur in einer der acht Richtungen steht, dann wählt richtungVon den passenden Namen (y zeigt nach unten)", () => {
  const faelle = [[1, 0, "rechts"], [1, 1, "unten-rechts"], [0, 1, "unten"], [-1, 1, "unten-links"],
                  [-1, 0, "links"], [-1, -1, "oben-links"], [0, -1, "oben"], [1, -1, "oben-rechts"]];
  for (const [dx, dy, name] of faelle) assert.equal(Bilder.richtungVon(dx * 3, dy * 3), name, name);
});

test("Wenn die Figur schräg dazwischen steht, dann gilt die nächste Richtung; bei Abstand 0 gibt es keine Richtung", () => {
  assert.equal(Bilder.richtungVon(5, 1), "rechts");
  assert.equal(Bilder.richtungVon(1, 5), "unten");
  assert.equal(Bilder.richtungVon(-5, -1), "links");
  assert.equal(Bilder.richtungVon(0, 0), null);
});

test("Wenn die Ballmaschine in einer Phase ist, dann gehört dazu ihr Bildsatz", () => {
  assert.equal(Bilder.bossBildName("ballmaschine", "aufschlag", "links"), "ballmaschine-links");
  assert.equal(Bilder.bossBildName("ballmaschine", "ballwechsel", "oben"), "ballmaschine-alarm-oben");
  assert.equal(Bilder.bossBildName("ballmaschine", "netzangriff", "unten-rechts"), "ballmaschine-netzangriff-unten-rechts");
  assert.equal(Bilder.bossBildName("ballmaschine", "matchball", null), "ballmaschine-matchball");
});

test("Wenn die Schulglocke in einer Phase ist, dann gehört dazu ihr Bildsatz (Lückenringe = alarm)", () => {
  assert.equal(Bilder.bossBildName("schulglocke", "pausenklingel", "rechts"), "schulglocke-rechts");
  assert.equal(Bilder.bossBildName("schulglocke", "gegenlauf", "links"), "schulglocke-gegenlauf-links");
  assert.equal(Bilder.bossBildName("schulglocke", "luecken", "oben"), "schulglocke-alarm-oben");
  assert.equal(Bilder.bossBildName("schulglocke", "finale", "unten"), "schulglocke-finale-unten");
});

test("Wenn das Richtungsbild fehlt, dann gilt das Phasenbild ohne Richtung, dann das Grundbild, sonst null (Farbform)", () => {
  const kandidaten = Bilder.bossKandidaten("schulglocke", "finale", "links");
  assert.deepEqual(kandidaten, ["schulglocke-finale-links", "schulglocke-finale-unten", "schulglocke-finale", "schulglocke"]);
  const gibt = (...namen) => (n) => namen.includes(n) ? {} : null;
  assert.equal(Bilder.ersterVorhandener(kandidaten, gibt("schulglocke-finale-links", "schulglocke")), "schulglocke-finale-links");
  assert.equal(Bilder.ersterVorhandener(kandidaten, gibt("schulglocke-finale-unten", "schulglocke")), "schulglocke-finale-unten");
  assert.equal(Bilder.ersterVorhandener(kandidaten, gibt("schulglocke")), "schulglocke");
  assert.equal(Bilder.ersterVorhandener(kandidaten, gibt()), null);
});

test("Wenn die Phase unbekannt ist, dann gilt das Grundbild", () => {
  assert.equal(Bilder.bossBildName("ballmaschine", "unbekannt", "links"), "ballmaschine");
});

test("Wenn die Zeit läuft, dann dreht sich der Tennisball durch acht Bilder in der Farbe der Phase; ohne Phase das einfache Ballbild", () => {
  assert.equal(Bilder.ballBildName("aufschlag", 0), "tennisball-aufschlag-0");
  assert.equal(Bilder.ballBildName("aufschlag", 3), "tennisball-aufschlag-1");
  assert.equal(Bilder.ballBildName("matchball", 3 * 8), "tennisball-matchball-0");
  assert.equal(Bilder.ballBildName("ballwechsel", 3 * 7 + 2), "tennisball-ballwechsel-7");
  assert.equal(Bilder.ballBildName(null, 5), "tennisball");
});

test("Wenn eine Datei zu einem Namen der Tabelle fehlt, dann steht das im Test (alle Bildnamen haben eine Datei)", () => {
  const fs = require("node:fs");
  const namen = [];
  for (const boss of ["ballmaschine", "schulglocke"]) for (const ph of ["aufschlag", "ballwechsel", "netzangriff", "matchball", "pausenklingel", "gegenlauf", "luecken", "finale"]) {
    if (Bilder.bossBildName(boss, ph, null) !== boss) for (const r of ["rechts", "unten-rechts", "unten", "unten-links", "links", "oben-links", "oben", "oben-rechts"]) namen.push("boss/" + Bilder.bossBildName(boss, ph, r));
  }
  for (const ph of ["aufschlag", "ballwechsel", "netzangriff", "matchball"]) for (let k = 0; k < 8; k++) namen.push("kampf/" + Bilder.ballBildName(ph, 3 * k));
  for (const n of namen) assert.ok(fs.existsSync(__dirname + "/../grafik/ki-platzhalter/" + n + ".png"), n);
});

// Bilder aus PR #51: eigene Bilder für Gegenstände, Fähigkeiten, Fundstücke und Schätze
test("Wenn ein Ding ein eigenes Bild hat, dann gibt es das Ding im Kern und die Datei im Platzhalter-Ordner", () => {
  const fs = require("node:fs"), path = require("node:path");
  const Kern = require("../js/kern.js");
  const Bilder = require("../js/bilder.js");
  const dinge = { ...Kern.GEGENSTAENDE, ...Kern.FAEHIGKEITEN, ...Kern.AKTIVE, ...Kern.SELTENE, ...Kern.SCHAETZE };
  const namen = Object.keys(Bilder.DING_BILDER);
  assert.ok(namen.length >= 30, "Zahl der eigenen Bilder: " + namen.length);
  for (const ding of namen) {
    assert.ok(dinge[ding], ding + " ist ein Ding im Kern");
    assert.ok(fs.existsSync(path.join(__dirname, "..", "grafik", "ki-platzhalter", "items", Bilder.DING_BILDER[ding] + ".png")), "Datei für " + ding);
  }
  // neuere Items haben ihr Bild noch nicht: sie stehen in der Liste fehlender Assets (#54) und werden mit Code-Form gezeichnet
  const nochOhneBild = ["schleichweg", "extraaufgabe", "lostrommel", "wundertuete", "gong", "pausenbrotTeilen", "energydrink", // #59
                        "tintenfleck", "bunsenbrenner", "zirkelfalle", "kreidestaub",
                        "tintenstrahl", "tafelmagnet", "kuehlakku", "strafarbeit", "versteckspiel", // #61, #60
                        "flurrennen", // #62
                        "taschengeld", "snackautomat", "fundbuero", "zettelpost", "klassensprecher", // #69
                        "durchsage", "stinkbombe", "pappaufsteller", "aktenordner", "tischtennis", "bueroklammerSchwarm"]; // #68
  for (const ding of [...Object.keys(Kern.AKTIVE).filter((t) => !nochOhneBild.includes(t)), "feueralarm", "navi", "kreide", "magnet", "heftumschlag"]) assert.ok(Bilder.DING_BILDER[ding], ding + " hat ein eigenes Bild");
  for (const datei of ["items/muenze-0.png", "items/muenze-3.png", "raum/podest.png"]) assert.ok(fs.existsSync(path.join(__dirname, "..", "grafik", "ki-platzhalter", datei)), datei);
});
