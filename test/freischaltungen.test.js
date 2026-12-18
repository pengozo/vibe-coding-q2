// Tests für den Spielkern (freischaltungen). Nahtstelle: nur Kern.neuesSpiel und Kern.tick. Gemeinsame Helfer: test/hilfen.js
const { test, assert, Kern, RECHTS, ticks, spiel, IM_SPIEL, BESTAETIGEN, GEGENSTANDRAUM, ALLE_TYPEN, auf, mitZehnLeben, besiegen, stockwerk, bis, besiege, wechselt, besiegeHeft, inWahlphase, WAHL, mit, TREPPENRAUM, mitTreppe, aufTreppe, bossBesiegt } = require("./hilfen.js");

// ===== #17 Freischaltungen =====
// Bedingungen stehen im Datensatz (freischaltung). Gesperrt: radiergummi (50 Gegner in einem Run), pausenbrot (Erdgeschoss erreicht),
// taschenrechner (Sieg), zirkel (Stufe 8). Die Hülle übergibt neuesSpiel(..., { freigeschaltet: [...] }); der Kern meldet neue in zustand.neuFreigeschaltet.
const GESPERRT = ["radiergummi", "pausenbrot", "taschenrechner", "zirkel"];
const GESPERRTE_GEGENSTAENDE = ["radiergummi", "pausenbrot"];
const GESPERRTE_FAEHIGKEITEN = ["taschenrechner", "zirkel"];
const mitFrei = (typen) => ({ raum: GEGENSTANDRAUM, phase: "spiel", freigeschaltet: typen });

test("Wenn ein neues Spiel ohne Freischaltungen beginnt, dann sind die Listen im Zustand leer", () => {
  const z = Kern.neuesSpiel(1, IM_SPIEL);
  assert.deepStrictEqual(z.freigeschaltet, []);
  assert.deepStrictEqual(z.neuFreigeschaltet, []);
});

test("Wenn die Figur in einem Run 50 Gegner besiegt hat, dann steht der Radiergummi in neuFreigeschaltet; bei 49 noch nicht", () => {
  assert.deepStrictEqual(besiegeHeft({}, { statistik: { ticks: 0, besiegt: 48 } }).neuFreigeschaltet, []);
  assert.deepStrictEqual(besiegeHeft({}, { statistik: { ticks: 0, besiegt: 49 } }).neuFreigeschaltet, ["radiergummi"]);
});

test("Wenn die Figur das Erdgeschoss erreicht, dann steht das Pausenbrot in neuFreigeschaltet; im 1. OG noch nicht", () => {
  const eins = Kern.tick(aufTreppe(mitTreppe(TREPPENRAUM, 2)), [{}]);
  assert.equal(eins.ebene, 1);
  assert.deepStrictEqual(eins.neuFreigeschaltet, []);
  const null_ = Kern.tick(aufTreppe(mitTreppe(TREPPENRAUM, 1)), [{}]);
  assert.equal(null_.ebene, 0);
  assert.deepStrictEqual(null_.neuFreigeschaltet, ["pausenbrot"]);
});

test("Wenn die Figur Stufe 8 erreicht, dann steht der Zirkel in neuFreigeschaltet (auch in der Wahlphase); bei Stufe 7 noch nicht", () => {
  const sieben = besiegeHeft({ stufe: 6, erfahrung: Kern.schwelle(6) - 1 });
  assert.equal(sieben.spieler[0].stufe, 7);
  assert.deepStrictEqual(sieben.neuFreigeschaltet, []);
  const acht = besiegeHeft({ stufe: 7, erfahrung: Kern.schwelle(7) - 1 });
  assert.equal(acht.spieler[0].stufe, 8);
  assert.equal(acht.phase, "levelup");
  assert.deepStrictEqual(acht.neuFreigeschaltet, ["zirkel"]);
});

test("Wenn die Glocke in Schule 1 besiegt ist und die Figur durch den Ausgang geht, dann steht der Taschenrechner in neuFreigeschaltet; vorher nicht (#30: Bedingung schule1)", () => {
  const vorher = { ...bossBesiegt(), schule: 0 };
  assert.equal(Kern.tick(vorher, [{}]).neuFreigeschaltet.includes("taschenrechner"), false);
  const sieg = bis(vorher, RECHTS, (s) => s.schule === 1, 100);
  assert.ok(sieg.neuFreigeschaltet.includes("taschenrechner"));
});

test("Wenn die Figur im selben Tick stirbt, in dem die Bedingung gilt, dann steht die Freischaltung im Zustand vorbei", () => {
  const z = mitZehnLeben(1.5, 2.5, { herzen: 1, herzenMax: 1, unverwundbar: 0 });
  const start = { ...z, statistik: { ticks: 0, besiegt: 50 } };
  const ende = Kern.tick({ ...start, spieler: [{ ...start.spieler[0], x: 1.5, y: 2.5 }] }, [{}]);
  assert.equal(ende.phase, "vorbei");
  assert.deepStrictEqual(ende.neuFreigeschaltet, ["radiergummi"]);
});

test("Wenn eine Bedingung viele Ticks lang erfüllt bleibt, dann steht die Freischaltung nur einmal in der Liste", () => {
  let z = besiegeHeft({}, { statistik: { ticks: 0, besiegt: 49 } });
  z = ticks(z, [{}], 30);
  assert.deepStrictEqual(z.neuFreigeschaltet, ["radiergummi"]);
});

test("Wenn eine Freischaltung schon in den Optionen steht, dann kommt sie nicht noch einmal in neuFreigeschaltet", () => {
  const z = besiegeHeft({}, { statistik: { ticks: 0, besiegt: 49 }, freigeschaltet: ["radiergummi"] });
  assert.deepStrictEqual(z.neuFreigeschaltet, []);
  assert.deepStrictEqual(z.freigeschaltet, ["radiergummi"]);
});

test("Wenn im Run etwas freigeschaltet wird, dann bleibt der Zufallspool dieses Runs unverändert", () => {
  const typen = new Set();
  for (let seed = 1; seed <= 300; seed++) {
    const z = mitZehnLeben(3.5, 2.5);
    const start = { ...z, zufall: seed, neuFreigeschaltet: ["radiergummi", "pausenbrot"], gegner: [{ ...z.gegner[0], leben: 1 }] };
    for (const g of Kern.tick(start, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]).gegenstaende) typen.add(g.typ);
  }
  for (const t of GESPERRT) assert.ok(!typen.has(t), t);
});

test("Wenn ein Gegenstand nicht freigeschaltet ist, dann liegt er nie im Raum (viele Seeds)", () => {
  for (let seed = 1; seed <= 500; seed++) {
    const typ = Kern.neuesSpiel(seed, { raum: GEGENSTANDRAUM }).gegenstaende[0].typ;
    assert.ok(!GESPERRT.includes(typ), `${seed}: ${typ}`);
  }
});

test("Wenn ein Gegenstand nicht freigeschaltet ist, dann fällt er nie als Drop (viele Seeds)", () => {
  for (let seed = 1; seed <= 600; seed++) for (const g of besiegen(seed).gegenstaende) assert.ok(!GESPERRT.includes(g.typ), `${seed}: ${g.typ}`);
});

test("Wenn eine Fähigkeit nicht freigeschaltet ist, dann wird sie nie zur Wahl angeboten (viele Seeds)", () => {
  for (let seed = 1; seed <= 200; seed++) for (const t of inWahlphase({}, seed).auswahl) assert.ok(!GESPERRTE_FAEHIGKEITEN.includes(t), `${seed}: ${t}`);
});

test("Wenn ein Raum nach dem Start betreten wird, dann liegen dort ebenfalls keine gesperrten Gegenstände", () => {
  for (let seed = 1; seed <= 12; seed++) {
    const z = Kern.neuesSpiel(seed, IM_SPIEL);
    for (const r of z.stockwerk.raeume) for (const g of r.gegenstaende || []) assert.ok(!GESPERRT.includes(g.typ));
    const nachRaum = bis(besiege({ ...z, gegner: [] }), RECHTS, (s) => s.stockwerk.aktuell !== z.stockwerk.aktuell, 400);
    for (const g of nachRaum.gegenstaende || []) assert.ok(!GESPERRT.includes(g.typ), `${seed}: ${g.typ}`);
  }
});

test("Wenn neuesSpiel Gegenstände freigeschaltet bekommt, dann können genau diese im Raum liegen", () => {
  const typen = new Set();
  for (let seed = 1; seed <= 600; seed++) typen.add(Kern.neuesSpiel(seed, mitFrei(["radiergummi", "pausenbrot"])).gegenstaende[0].typ);
  for (const t of Object.keys(Kern.AKTIVE).concat(Object.keys(Kern.SELTENE))) typen.delete(t); // aktive (#42) und seltene (#40) liegen selten zusätzlich da; sie haben eigene Tests (aktiv.test.js, selten.test.js)
  assert.deepStrictEqual([...typen].sort(), [...ALLE_TYPEN, "radiergummi", "pausenbrot"].sort());
  const nur = new Set();
  for (let seed = 1; seed <= 600; seed++) nur.add(Kern.neuesSpiel(seed, mitFrei(["pausenbrot"])).gegenstaende[0].typ);
  assert.ok(nur.has("pausenbrot") && !nur.has("radiergummi"));
});

test("Wenn neuesSpiel einen Gegenstand freigeschaltet bekommt, dann kann er auch als Drop fallen", () => {
  const typen = new Set();
  for (let seed = 1; seed <= 600; seed++) {
    const z = mitZehnLeben(3.5, 2.5);
    const start = { ...z, zufall: seed, freigeschaltet: ["radiergummi"], gegner: [{ ...z.gegner[0], leben: 1 }] };
    for (const g of Kern.tick(start, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]).gegenstaende) typen.add(g.typ);
  }
  assert.ok(typen.has("radiergummi"));
  assert.ok(!typen.has("pausenbrot"));
});

test("Wenn neuesSpiel Fähigkeiten freigeschaltet bekommt, dann können sie zur Wahl stehen, und die Wirkung addiert sich", () => {
  const gesehen = new Set();
  for (let seed = 1; seed <= 100; seed++) for (const t of inWahlphase({ erfahrung: 2 }, seed).auswahl) gesehen.add(t);
  assert.ok(!gesehen.has("taschenrechner"));
  const frei = new Set();
  let z = null;
  for (let seed = 1; seed <= 100; seed++) {
    const w = besiegeHeft({ erfahrung: 2 }, { zufall: seed, freigeschaltet: ["taschenrechner"] });
    w.auswahl.forEach((t) => frei.add(t));
    if (!z && w.auswahl.includes("taschenrechner")) z = w;
  }
  assert.ok(frei.has("taschenrechner") && !frei.has("zirkel"));
  const danach = Kern.tick(z, WAHL(z.auswahl.indexOf("taschenrechner")));
  assert.equal(danach.spieler[0].wurfSchaden, z.spieler[0].wurfSchaden + 1);
});

test("Wenn Pausenbrot und Radiergummi aufgehoben werden, dann heilen sie 2 Herzen bzw. geben ein Herz mehr", () => {
  const brot = Kern.tick(auf("pausenbrot", { herzen: 1, herzenMax: 5 }), [{}]).spieler[0];
  assert.equal(brot.herzen, 3);
  const gummi = Kern.tick(auf("radiergummi", { herzen: 3, herzenMax: 3 }), [{}]).spieler[0];
  assert.equal(gummi.herzenMax, 4);
  assert.equal(gummi.herzen, 4);
});

test("Wenn der Run endet und bestätigt wird, dann übernimmt der neue Run alte und neue Freischaltungen und leert neuFreigeschaltet", () => {
  for (const phase of ["vorbei", "sieg"]) {
    const z = { ...Kern.neuesSpiel(1, IM_SPIEL), phase, sperre: 0, freigeschaltet: ["zirkel"], neuFreigeschaltet: ["radiergummi", "pausenbrot"] };
    const neu = Kern.tick(z, BESTAETIGEN);
    assert.equal(neu.phase, "spiel");
    assert.deepStrictEqual([...neu.freigeschaltet].sort(), ["pausenbrot", "radiergummi", "zirkel"]);
    assert.deepStrictEqual(neu.neuFreigeschaltet, []);
  }
});

test("Wenn eine Freischaltung in beiden Listen steht, dann steht sie nach dem Neustart nur einmal da", () => {
  const z = { ...Kern.neuesSpiel(1, IM_SPIEL), phase: "vorbei", sperre: 0, freigeschaltet: ["zirkel"], neuFreigeschaltet: ["zirkel"] };
  assert.deepStrictEqual(Kern.tick(z, BESTAETIGEN).freigeschaltet, ["zirkel"]);
});

test("Wenn der Run nach einer Freischaltung neu startet, dann kann das Freigeschaltete im neuen Run erscheinen", () => {
  const z = { ...Kern.neuesSpiel(1, { raum: GEGENSTANDRAUM }), phase: "vorbei", sperre: 0, stockwerk: { ...Kern.neuesSpiel(1, { raum: GEGENSTANDRAUM }).stockwerk, zufaellig: false }, neuFreigeschaltet: ["pausenbrot"] };
  let gesehen = false;
  let s = z;
  for (let n = 0; n < 300 && !gesehen; n++) {
    s = Kern.tick({ ...s, phase: "vorbei", sperre: 0 }, BESTAETIGEN);
    gesehen = s.gegenstaende.some((g) => g.typ === "pausenbrot");
    s = { ...s, neuFreigeschaltet: [] };
  }
  assert.ok(gesehen);
});

test("Wenn das Stockwerk wechselt, dann bleiben freigeschaltet und neuFreigeschaltet erhalten", () => {
  const z = { ...aufTreppe(mitTreppe(TREPPENRAUM, 2)), freigeschaltet: ["zirkel"], neuFreigeschaltet: ["radiergummi"] };
  const eins = Kern.tick(z, [{}]);
  assert.equal(eins.ebene, 1);
  assert.deepStrictEqual(eins.freigeschaltet, ["zirkel"]);
  assert.deepStrictEqual(eins.neuFreigeschaltet, ["radiergummi"]);
  const null_ = Kern.tick({ ...aufTreppe(mitTreppe(TREPPENRAUM, 1)), neuFreigeschaltet: ["radiergummi"] }, [{}]);
  assert.deepStrictEqual(null_.neuFreigeschaltet, ["radiergummi", "pausenbrot"]);
});

test("Wenn die Freischaltungen in den Optionen stehen, dann werden sie nicht verändert und der Zustand teilt kein Feld mit ihnen", () => {
  const frei = Object.freeze(["zirkel"]);
  const z = Kern.neuesSpiel(1, { raum: GEGENSTANDRAUM, phase: "spiel", freigeschaltet: frei });
  assert.deepStrictEqual(z.freigeschaltet, ["zirkel"]);
  assert.notEqual(z.freigeschaltet, frei);
  const ende = ticks(z, [{}], 5);
  assert.deepStrictEqual(frei, ["zirkel"]);
  assert.deepStrictEqual(ende.freigeschaltet, ["zirkel"]);
});

test("Wenn eine Freischaltung eintritt, dann ändert tick den alten Zustand nicht, ist deterministisch und der Zustand ist JSON-fähig", () => {
  const start = { ...besiegeHeft({}, { statistik: { ticks: 0, besiegt: 40 } }) };
  const z = { ...start, statistik: { ticks: 0, besiegt: 49 } };
  const vorher = JSON.stringify(z);
  const a = Kern.tick(z, [{}]);
  assert.equal(JSON.stringify(z), vorher);
  assert.deepStrictEqual(Kern.tick(JSON.parse(vorher), [{}]), a);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), a);
  const e = besiegeHeft({}, { statistik: { ticks: 0, besiegt: 49 } });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(e)), e);
  assert.deepStrictEqual(e.neuFreigeschaltet, ["radiergummi"]);
});

test("Wenn eine Bedingung unbekannt oder die Liste der Freischaltungen ungültig ist, dann stürzt der Kern nicht ab", () => {
  const z = Kern.neuesSpiel(1, { raum: GEGENSTANDRAUM, phase: "spiel", freigeschaltet: ["gibtsnicht", "zirkel", "zirkel"] });
  assert.deepStrictEqual(z.freigeschaltet, ["zirkel"]);
  assert.doesNotThrow(() => ticks(z, [{}], 3));
});

// ===== Befunde aus Review und Firefox-Prüfung (#17) =====
for (const [name, falsch] of [["Text", "zirkel"], ["Objekt", { zirkel: true }], ["Zahl", 5], ["null", null]]) {
  test(`Wenn neuesSpiel als freigeschaltet keine Liste bekommt (${name}), dann startet es mit leerer Liste statt abzustürzen`, () => {
    const z = Kern.neuesSpiel(1, { ...IM_SPIEL, freigeschaltet: falsch });
    assert.deepStrictEqual(z.freigeschaltet, []);
  });
}

test("Wenn im Koop die zweite Figur Stufe 8 erreicht, dann steht der Zirkel in neuFreigeschaltet", () => {
  const z = mitZehnLeben(3.5, 2.5, {});
  const eins = z.spieler[0];
  const start = { ...z, spieler: [eins, { ...eins, x: 3.5, y: 4.5, stufe: 7, erfahrung: Kern.schwelle(7) - 1 }], gegner: [{ ...z.gegner[0], leben: 1 }] };
  const ende = Kern.tick(start, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }, {}]);
  assert.equal(ende.spieler[0].stufe, 1, "die erste Figur bleibt auf Stufe 1");
  assert.equal(ende.spieler[1].stufe, 8);
  assert.deepStrictEqual(ende.neuFreigeschaltet, ["zirkel"]);
});

test("Wenn die Figur nacheinander mehrere Stufen aufsteigt, dann bietet auch die Folgewahl freigeschaltete Fähigkeiten an", () => {
  const gesammelt = {}; // alle Fähigkeiten ohne Bedingung auf Höchststufe: nur die beiden freigeschalteten bleiben wählbar
  for (const [typ, d] of Object.entries(Kern.FAEHIGKEITEN)) if (d.freischaltung === null) gesammelt[typ] = d.maxStufe;
  const z = besiegeHeft({ gesammelt, erfahrung: 100000 }, { freigeschaltet: ["taschenrechner", "zirkel"] });
  assert.equal(z.phase, "levelup");
  assert.deepStrictEqual([...z.auswahl].sort(), ["taschenrechner", "zirkel"], "erste Wahl");
  const weiter = Kern.tick(z, [{ wahl: 0 }]);
  assert.equal(weiter.phase, "levelup", "die Folgewahl steht an");
  assert.ok(weiter.auswahl.length > 0 && weiter.auswahl.every((t) => ["taschenrechner", "zirkel"].includes(t)), "Folgewahl: " + weiter.auswahl);
});
