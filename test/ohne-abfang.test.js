// #80 Geschosse zerstören ist zu stark: Abfangflieger (Schatz) und Löschpapier-Flieger (Karte) sind entfernt, mit ihnen Fang-Navi und Saug-Schwamm.
// Nahtstelle: Kern.neuesSpiel und Kern.tick (Angebote beim Aufstieg, Podest, Wurf, Geschosse); dazu Speicher (alter Spielstand), Werte, Meldung, Ton.
const { test, assert, Kern, SEEDS, stockwerk, ticks } = require("./hilfen.js");
const Speicher = require("../js/speicher.js");
const Werte = require("../js/werte.js");
const Meldung = require("../js/meldung.js");
const Ton = require("../js/ton.js");

const ALT = ["abfangflieger", "loeschpapierFlieger", "fangNavi", "saugSchwamm"]; // die alten Schlüssel
const RAUM = ["################", "#..............#", "#.S............#", "#..............#", "#..............#", "################"];
const feind = (x, y, vx = -0.1, vy = 0) => ({ x, y, vx, vy, radius: 0.12, schaden: 1, von: "gegner" });
const eigene = (z) => z.geschosse.filter((g) => g.von !== "gegner");
const gegnerische = (z) => z.geschosse.filter((g) => g.von === "gegner");
function mit(felder = {}, geschosse = []) {
  const z = Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel" });
  return { ...z, ruhe: 0, spieler: [{ ...z.spieler[0], herzen: 5, herzenMax: 5, ...felder }], gegner: [], geschosse };
}

test("Wenn der Datensatz geladen ist, dann gibt es Abfangflieger, Löschpapier-Flieger, Fang-Navi und Saug-Schwamm nirgends mehr", () => {
  for (const satz of [Kern.SCHAETZE, Kern.FAEHIGKEITEN, Kern.SYNERGIEN, Kern.GEGENSTAENDE, Kern.AKTIVE, Kern.SELTENE, Kern.KIOSK.sortiment]) {
    for (const id of ALT) assert.ok(!(id in satz), id);
  }
  for (const id of Object.keys(Kern.SYNERGIEN)) {
    for (const z of Kern.SYNERGIEN[id].zutaten.flatMap((u) => u.eineVon || [u])) assert.ok(z.feld !== "abfang" && z.feld !== "frisst", id + " braucht eine entfernte Zutat");
  }
  const pfade = Meldung.erwartet(Kern).map((e) => e.pfad);
  for (const id of ALT) assert.ok(!pfade.includes("items/" + id + ".png"), id + " steht noch in der Liste fehlender Assets");
  for (const id of ["fangNavi", "saugSchwamm"]) assert.ok(!Ton.TOENE.includes(id), "Ton " + id);
});

test("Wenn eine Stufe aufsteigt, dann wird der Löschpapier-Flieger nie angeboten", () => {
  const angeboten = new Set();
  for (const schule of [0, 1, 2]) {
    for (let n = 1; n < 120; n++) {
      const z0 = mit({ erfahrung: 9999 });
      const z = Kern.tick({ ...z0, schule, zufall: n * 7919 }, [{}]);
      (z.auswahl || []).forEach((t) => angeboten.add(t));
    }
  }
  assert.ok(angeboten.size >= 5, "es werden Karten angeboten: " + [...angeboten]);
  assert.ok(!angeboten.has("loeschpapierFlieger"));
  assert.ok(angeboten.has("linealParade"), "die Lineal-Parade bleibt im Angebot");
});

test("Wenn ein Schatz auf dem Podest liegt, dann ist der Abfangflieger nie dabei (auch nicht, wenn alle anderen schon gesammelt sind)", () => {
  const A = ["##########", "#........#", "#.S......T", "#........#", "##########"];
  const B = ["##########", "#........#", "T...P....#", "#........#", "##########"];
  const hinein = (z) => { for (let n = 0; n < 200 && z.stockwerk.aktuell === 0; n++) z = Kern.tick(z, [{ rechts: true }]); return z; };
  for (const schule of [0, 1, 2]) {
    const hat = {};
    for (let k = 0; k <= Object.keys(Kern.SCHAETZE).length; k++) {
      const z0 = Kern.neuesSpiel(SEEDS[k % SEEDS.length], { phase: "spiel", schule, stockwerk: stockwerk(A, B).map((r, n) => (n === 1 ? { ...r, typ: "schatz" } : r)) });
      const z = hinein({ ...z0, spieler: [{ ...z0.spieler[0], gesammelt: { ...hat } }] });
      if (z.gegenstaende.length === 0) break;
      const typ = z.gegenstaende[0].typ;
      assert.ok(!ALT.includes(typ), typ);
      hat[typ] = 1;
    }
    assert.ok(Object.keys(hat).length >= 5, "Podest-Schätze in Schule " + (schule + 1) + ": " + Object.keys(hat));
    assert.ok(!hat.abfangflieger);
  }
});

test("Wenn ein eigener Flieger ein gegnerisches Geschoss berührt, dann fliegen beide weiter (nichts wird zerstört oder gefressen), auch mit den alten Feldern", () => {
  const flieger = { x: 6, y: 3, vx: 0.05, vy: 0, radius: 0.12, schaden: 1, figur: 0, abfang: 2, frisst: 1, syn: ["fangNavi", "saugSchwamm"] };
  const z = Kern.tick(mit({}, [flieger, feind(6.2, 3, -0.02), feind(6.25, 3.05, -0.02)]), [{}]);
  assert.equal(gegnerische(z).length, 2, "kein Geschoss zerstört");
  const f = eigene(z)[0];
  assert.ok(f, "der Flieger fliegt weiter");
  assert.equal(f.gefressen, undefined);
  assert.equal(f.radius, 0.12, "wächst nicht");
  assert.equal(f.schaden, 1, "wird nicht stärker");
});

test("Wenn eine Figur noch die alten Felder abfang oder frisst hat und wirft, dann stürzt nichts ab und die Flieger tragen sie nicht", () => {
  let z = mit({ abfang: 1, frisst: 3, lenkt: 1, durchschlag: 1 }, [feind(9, 2.5)]);
  z = Kern.tick(z, [{ werfen: true, ziel: { x: 9, y: 2.5 } }]);
  const f = eigene(z)[0];
  assert.ok(f, "geworfen");
  assert.equal(f.abfang, undefined);
  assert.equal(f.frisst, undefined);
  assert.ok(!(f.syn || []).some((s) => ALT.includes(s)), "keine alte Synergie: " + f.syn);
  z = ticks(z, [{ werfen: true, ziel: { x: 9, y: 2.5 } }], 120);
  assert.ok(z.tick > 100);
  const w = Werte.berechne(z.spieler[0], 0);
  assert.ok(!w.schutz.join(" ").match(/Abfang|Löschpapier/), w.schutz.join(" | "));
  assert.ok(!w.synergien.some((q) => ALT.includes(q.typ)));
});

test("Wenn ein alter Spielstand im localStorage die alten Namen enthält, dann startet das Spiel trotzdem, läuft und speichert sie nicht weiter", () => {
  const daten = new Map([[Speicher.SCHLUESSEL, JSON.stringify(["zirkel", ...ALT])], [Speicher.SCHLUESSEL_AUSSEHEN, JSON.stringify([3, 2])]]);
  globalThis.localStorage = { getItem: (k) => (daten.has(k) ? daten.get(k) : null), setItem: (k, v) => daten.set(k, String(v)), removeItem: (k) => daten.delete(k) };
  try {
    const eigeneListe = Speicher.laden(), aussehen = Speicher.ladenAussehen();
    assert.deepEqual(eigeneListe, ["zirkel", ...ALT], "der Speicher liefert den alten Stand");
    // wie js/spiel.js: Freischaltungen und Figurwahl aus dem Speicher
    let z = Kern.neuesSpiel(4711, { freigeschaltet: eigeneListe, aussehen, figur: [0, 1].map((k) => aussehen[k] || k + 1) });
    assert.equal(z.phase, "titel");
    for (const id of ALT) assert.ok(!z.freigeschaltet.includes(id), id);
    z = Kern.tick(z, [{ bestaetigen: true }]);
    assert.equal(z.phase, "spiel");
    z = ticks(z, [{ rechts: true, werfen: true, ziel: { x: 9, y: 3 } }], 300);
    assert.ok(z.tick >= 300);
    for (const id of ALT) assert.ok(!Kern.zuSpeichern(eigeneListe, z).includes(id), id + " wird nicht mehr gespeichert");
    assert.ok(Kern.zuSpeichern(eigeneListe, z).includes("zirkel"), "die gültige Freischaltung bleibt");
    // Koop: der Gast bringt den alten Stand mit
    const koop = Kern.neuesSpiel(4711, { phase: "spiel", spielerAnzahl: 2, freigeschaltet: Kern.vereinigt(ALT, eigeneListe) });
    assert.ok(Kern.tick(koop, [{}, {}]).tick >= 1);
  } finally {
    delete globalThis.localStorage;
  }
});

test("Wenn Notfallknopf, Alarmfolie, Schutzumschlag, Lineal-Parade, Aktenordner-Schild und Pult kippen geladen sind, dann gibt es sie weiter", () => {
  for (const id of ["notfallknopf", "schutzumschlag", "pultKippen"]) assert.ok(Kern.SCHAETZE[id] && Kern.SCHAETZE[id].wirkung, id);
  for (const id of ["alarmfolie", "linealParade"]) assert.ok(Kern.FAEHIGKEITEN[id] && Kern.FAEHIGKEITEN[id].wirkung, id);
  assert.ok(Kern.AKTIVE.aktenordner, "Aktenordner-Schild");
  assert.ok(Kern.SYNERGIEN.paradeNavi && Kern.SYNERGIEN.alarmwelle && Kern.SYNERGIEN.doppelterUmschlag, "die übrigen Schutz-Synergien bleiben");
});
