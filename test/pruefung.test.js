// Tests für den Spielkern (pruefung). Nahtstelle: nur Kern.neuesSpiel und Kern.tick. Gemeinsame Helfer: test/hilfen.js
const { test, assert, Kern, RECHTS, nahe, ticks, spiel, auf, SCHADENRAUM, RAUM_LEER, RAUM_ENDE, stockwerk, etage, bis, besiege, nachRechts, festeKachel, wechselt, besiegeHeft, inWahlphase, WAHL, gegnerDa, SAAL, mit, SPITZER, ziehungen } = require("./hilfen.js");

// -- 1. Ankunft: nie in einer festen Kachel, nie in der Tür --
const RAUM_TISCH_AN_TUER = [
  "##########",
  "#........#",
  "To.......#", // Tisch direkt hinter der linken Tür (0, 2)
  "#........#",
  "##########",
];
test("Wenn hinter der Gegentür ein Tisch steht, dann landet die Figur auf der nächsten freien Bodenkachel", () => {
  let z = nachRechts(etage(RAUM_LEER, RAUM_TISCH_AN_TUER));
  assert.equal(z.stockwerk.aktuell, 1);
  assert.equal(festeKachel(z), false);
  assert.deepEqual([z.spieler[0].x, z.spieler[0].y], [2.5, 2.5]); // Kachel (1, 2) ist der Tisch, (2, 2) die nächste freie
  z = ticks(z, [], 5);
  assert.equal(z.stockwerk.aktuell, 1, "springt nicht zurück");
  assert.notEqual(Math.floor(z.spieler[0].x), 0, "nicht in der Tür");
});

test("Wenn hinter der Gegentür Wand-, Tisch- und Türkacheln liegen, dann steht die Figur auf einer Bodenkachel", () => {
  const eng = ["##########", "#o.......#", "To.......#", "#o.......#", "##########"]; // Tischreihe hinter der Tür
  const z = nachRechts(etage(RAUM_LEER, eng));
  const s = z.spieler[0];
  assert.equal(eng[Math.floor(s.y)][Math.floor(s.x)], ".");
  assert.equal(festeKachel(z), false);
});

// -- 2. Ruhiger Ankunftsmoment --
const RAUM_FERN = ["##########", "#........#", "T....k...#", "#........#", "##########"]; // Kopierer sieht die Ankunft
const RAUM_HEFT_AN_TUER = ["##########", "#........#", "Tv.......#", "#........#", "##########"]; // Heft auf der Ankunftskachel
const RAUM_HEFT_FERN = ["##########", "#........#", "T.....v..#", "#........#", "##########"];
const RAUM_SPITZER = ["##########", "#........#", "T.....a..#", "#........#", "##########"];
const RAUM_KOLBEN = ["##########", "#........#", "T.....w..#", "#........#", "##########"];

test("Wenn die Figur einen Raum mit Gegnern betritt, dann warten die Gegner 40 Ticks und bewegen sich erst danach", () => {
  let z = nachRechts(etage(RAUM_LEER, RAUM_HEFT_FERN));
  const start = [z.gegner[0].x, z.gegner[0].y];
  for (let t = 1; t <= 40; t++) {
    z = Kern.tick(z, []);
    assert.deepEqual([z.gegner[0].x, z.gegner[0].y], start, `Tick ${t}`);
  }
  z = Kern.tick(z, []);
  assert.notDeepEqual([z.gegner[0].x, z.gegner[0].y], start, "Tick 41: er läuft los");
});

test("Wenn ein Fernkämpfer die Ankunft sieht, dann wirft er erst nach 40 Ticks", () => {
  let z = nachRechts(etage(RAUM_LEER, RAUM_FERN));
  for (let t = 1; t <= 40; t++) {
    z = Kern.tick(z, []);
    assert.equal(z.geschosse.length, 0, `Tick ${t}`);
  }
  assert.equal(Kern.tick(z, []).geschosse.length, 1, "Tick 41: erster Wurf");
});

test("Wenn ein Gegner auf der Ankunftskachel steht, dann gibt es 40 Ticks lang keinen Berührungsschaden und danach schon", () => {
  let z = nachRechts(etage(RAUM_LEER, RAUM_HEFT_AN_TUER));
  assert.equal(z.spieler[0].herzen, 3);
  for (let t = 1; t <= 40; t++) {
    z = Kern.tick(z, []);
    assert.equal(z.spieler[0].herzen, 3, `Tick ${t}`);
  }
  z = ticks(z, [], 3);
  assert.equal(z.spieler[0].herzen, 2);
});

test("Wenn ein Wanderer oder ein Ansturm-Gegner die Ankunft erwartet, dann ändern sich 40 Ticks lang weder Gegner noch Zufall", () => {
  for (const raum of [RAUM_KOLBEN, RAUM_SPITZER]) {
    const z0 = nachRechts(etage(RAUM_LEER, raum));
    const z = ticks(z0, [], 40);
    assert.deepEqual(z.gegner, z0.gegner);
    assert.equal(z.zufall, z0.zufall);
  }
});

test("Wenn Pause oder Wahlphase ist, dann läuft die Ruhe nicht ab", () => {
  const z0 = nachRechts(etage(RAUM_LEER, RAUM_HEFT_FERN));
  let p = Kern.tick(z0, [{ pause: true }]);
  assert.equal(p.phase, "pause");
  p = ticks(p, [], 60);
  p = Kern.tick(p, [{ pause: true }]);
  assert.equal(p.phase, "spiel");
  for (let t = 1; t <= 40; t++) {
    p = Kern.tick(p, []);
    assert.equal(p.gegner[0].x, z0.gegner[0].x, `nach der Pause, Tick ${t}`);
  }
  assert.notEqual(Kern.tick(p, []).gegner[0].x, z0.gegner[0].x);
  const wahl = { ...z0, phase: "levelup", auswahl: ["schnellwurf", "spurt"], wahlSpieler: 0 };
  const eingefroren = ticks(wahl, [], 60);
  assert.deepEqual(eingefroren, wahl);
});

test("Wenn die Figur einen leeren Raum betritt oder das Spiel beginnt, dann gibt es keine Ruhe und die Gegner sind sofort aktiv", () => {
  const start = spiel(["##########", "#.S...v..#", "#........#", "##########"]);
  assert.notDeepEqual(Kern.tick(start, []).gegner[0], start.gegner[0], "Startraum: Gegner laufen sofort");
});

// -- 4. Tempo größer als eine Kachel pro Tick --
test("Wenn ein Wanderer Tempo 2.5 hat, dann läuft er 2.5 Kacheln pro Tick", () => {
  Kern.GEGNERTYPEN.testrenner = { name: "Testrenner", muster: "wanderer", leben: 1, tempo: 2.5, radius: 0.3, schaden: 1, farbe: "#fff",
                                  bild: "gegner/kolben", erfahrung: 1, richtungsdauer: 100, richtungsspanne: 0 };
  try {
    const raum = ["####################", "#..................#", "#..................#", "#..................#", "#.S................#", "#..................#", "####################"];
    const z = mit("testrenner", 5.5, 2.5, { richtung: { x: 1, y: 0 }, richtungTicks: 100 }, raum);
    const danach = Kern.tick(z, []).gegner[0];
    nahe(danach.x, 8.0, 1e-9);
    nahe(danach.y, 2.5, 1e-9);
  } finally {
    delete Kern.GEGNERTYPEN.testrenner;
  }
});

test("Wenn der Ansturm-Gegner ansturmTempo 1.5 hat, dann stürmt er 1.5 Kacheln pro Tick", () => {
  Kern.GEGNERTYPEN.testsprint = { ...SPITZER, name: "Testsprint", ansturmTempo: 1.5, reichweite: 14 };
  try {
    const raum = ["####################", "#..................#", "#..................#", "#..................#", "#.S................#", "#..................#", "#..................#", "####################"];
    let z = mit("testsprint", 15.5, 4.5, {}, raum);
    z = ticks(z, [], SPITZER.vorlauf);
    z.spieler[0].y = 6.5; // steht dem Sturm nicht im Weg
    const vor = z.gegner[0];
    const danach = Kern.tick(z, []).gegner[0];
    assert.equal(danach.phase, "stuermen");
    nahe(vor.x - danach.x, 1.5, 1e-9);
  } finally {
    delete Kern.GEGNERTYPEN.testsprint;
  }
});

// -- 5. Wahl außerhalb der angebotenen Karten --
test("Wenn nur zwei Karten angeboten werden und wahl außerhalb liegt, dann bleibt die Wahlphase unverändert", () => {
  const voll = Object.fromEntries(Object.entries(Kern.FAEHIGKEITEN).map(([t, d]) => [t, d.maxStufe]));
  delete voll.ausdauer;
  delete voll.spurt;
  const z = inWahlphase({ gesammelt: voll });
  assert.equal(z.auswahl.length, 2);
  assert.deepEqual([...z.auswahl].sort(), ["ausdauer", "spurt"]);
  for (const wahl of [2, 3, -1, 1.5, "1", NaN, null, undefined]) {
    assert.deepEqual(Kern.tick(z, [{ wahl }]), z, String(wahl));
  }
  assert.equal(Kern.tick(z, WAHL(1)).phase, "spiel", "eine gültige Wahl geht weiter");
});

// -- 6. Pause friert alle Muster samt Zufall ein (P1) --
test("Wenn Pause ist und Kopierer, Kolben und Spitzer im Raum stehen, dann bleiben Gegner und Zufall unverändert", () => {
  const z = spiel(SAAL);
  z.gegner = [
    gegnerDa("kopierer", 7.5, 4.5, { id: 0, abklingzeit: 50 }),
    gegnerDa("kolben", 9.5, 2.5, { id: 1, richtung: { x: 1, y: 0 }, richtungTicks: 1 }),
    gegnerDa("spitzer", 11.5, 6.5, { id: 2, phase: "zielen", phaseTicks: 20, richtung: { x: -1, y: 0 } }),
  ];
  z.naechsteId = 3;
  const erwartet = JSON.parse(JSON.stringify(z.gegner));
  let p = Kern.tick(z, [{ pause: true }]);
  assert.equal(p.phase, "pause");
  assert.deepEqual(p.gegner, erwartet);
  assert.equal(p.zufall, z.zufall);
  p = ticks(p, [{ rechts: true }], 30);
  assert.deepEqual(p.gegner, erwartet);
  assert.equal(p.zufall, z.zufall);
  assert.equal(p.tick, z.tick);
});

// -- 7. Zufall wird genau so weitergereicht, wie gezogen wird (Z3, Z5, Z6, Z7, O8) --
test("Wenn ein Gegner mit Aufstieg besiegt wird, dann zieht der Tick einen Drop-Wurf, bei Drop einen Typ und drei Karten", () => {
  const drops = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    const ende = besiegeHeft({ erfahrung: 2 }, { zufall: seed });
    assert.equal(ende.phase, "levelup");
    const drop = ende.gegenstaende.length; // der Drop liegt zu weit von der Figur, um gleich aufgehoben zu werden
    drops.add(drop);
    assert.equal(ziehungen(seed, ende.zufall), 1 + drop + 3, `Seed ${seed}`);
  }
  assert.deepEqual([...drops].sort(), [0, 1]);
  // ohne Aufstieg keine Kartenziehung
  for (let seed = 1; seed <= 40; seed++) {
    const ende = besiegeHeft({ erfahrung: 0 }, { zufall: seed });
    assert.equal(ziehungen(seed, ende.zufall), 1 + ende.gegenstaende.length, `Seed ${seed}`);
  }
});

test("Wenn nach der Wahl ein zweiter Aufstieg ansteht, dann zieht die zweite Auswahl drei Karten und die letzte Wahl keine", () => {
  const erste = besiegeHeft({ erfahrung: 8 }, { zufall: 11 }); // 9 Erfahrung: Stufe 2 (3), dann Stufe 3 (5)
  const zweite = Kern.tick(erste, WAHL(0));
  assert.equal(zweite.phase, "levelup");
  assert.equal(ziehungen(erste.zufall, zweite.zufall), 3);
  const fertig = Kern.tick(zweite, WAHL(1));
  assert.equal(fertig.phase, "spiel");
  assert.equal(ziehungen(zweite.zufall, fertig.zufall), 0);
});

// Läuft, bis der Raum wechselt; liefert den letzten Zustand davor und den ersten danach
function wechselMitVorzustand(z, eingaben) {
  for (let n = 0; n < 600; n++) {
    const danach = Kern.tick(z, eingaben);
    if (danach.stockwerk.aktuell !== z.stockwerk.aktuell) return { vor: z, nach: danach };
    z = danach;
  }
  throw new Error("kein Raumwechsel");
}

test("Wenn die Figur einen Raum betritt, dann zieht der Zufall genau einmal je Gegenstand 'g' des Raums", () => {
  const raeume = [
    [["##########", "#........#", "T........#", "#........#", "##########"], 0],
    [["##########", "#.......g#", "T........#", "#........#", "##########"], 1],
    [["##########", "#.g....g.#", "T........#", "#........#", "##########"], 2],
    [["##########", "#.g.gg.g.#", "T.......g#", "#........#", "##########"], 5],
  ];
  for (const [raum, anzahl] of raeume) {
    const { vor, nach } = wechselMitVorzustand(etage(RAUM_LEER, raum), RECHTS);
    assert.equal(nach.gegenstaende.length, anzahl);
    assert.equal(ziehungen(vor.zufall, nach.zufall), anzahl);
  }
});

test("Wenn ein Wanderer eine Richtung wählt, dann zieht er zwei Zahlen; läuft er nur weiter, dann keine", () => {
  const weiter = mit("kolben", 8.5, 3.5, { richtung: { x: 1, y: 0 }, richtungTicks: 50 });
  assert.equal(ziehungen(weiter.zufall, Kern.tick(weiter, []).zufall), 0);
  const abgelaufen = mit("kolben", 8.5, 3.5, { richtung: { x: 1, y: 0 }, richtungTicks: 1 });
  assert.equal(ziehungen(abgelaufen.zufall, Kern.tick(abgelaufen, []).zufall), 2);
  const wand = mit("kolben", 12.7, 3.5, { richtung: { x: 1, y: 0 }, richtungTicks: 100 });
  assert.equal(ziehungen(wand.zufall, Kern.tick(wand, []).zufall), 2);
  const neu = mit("kolben", 8.5, 3.5);
  assert.equal(ziehungen(neu.zufall, Kern.tick(neu, []).zufall), 2);
});

test("Wenn zwei Wanderer im selben Tick eine Richtung wählen, dann bekommt der zweite den weitergedrehten Zufallsstand", () => {
  const z = mit("kolben", 6.5, 3.5, { id: 0, richtung: { x: 1, y: 0 }, richtungTicks: 1 });
  z.gegner.push(gegnerDa("kolben", 6.5, 3.5, { id: 1, richtung: { x: 1, y: 0 }, richtungTicks: 1 }));
  z.gegner[1].y = 5.5;
  const danach = Kern.tick(z, []);
  assert.equal(ziehungen(z.zufall, danach.zufall), 4);
  const [a, b] = danach.gegner;
  assert.ok(a.richtungTicks !== b.richtungTicks || a.richtung.x !== b.richtung.x || a.richtung.y !== b.richtung.y, "verschiedene Würfe, verschiedene Wahl");
});

// -- 8. Ids bleiben über Räume hinweg eindeutig (R4, R5) --
test("Wenn die Figur zwei Räume mit Gegnern und Gegenständen betritt, dann sind alle Gegner- und Gegenstands-Ids verschieden", () => {
  const A = ["##########", "#......g.#", "#.S.v....T", "#........#", "##########"];
  const B = ["##########", "#.g....g.#", "T..v..v..#", "#........#", "##########"];
  let z = besiege(etage(A, B));
  assert.equal(z.stockwerk.aktuell, 0);
  assert.ok(z.gegenstaende.some((d) => d.id === 0), "der Gegenstand des ersten Raums liegt noch");
  z = nachRechts(z);
  assert.equal(z.stockwerk.aktuell, 1);
  const gegnerIds = z.gegner.map((g) => g.id);
  assert.equal(gegnerIds.length, 2);
  assert.ok(gegnerIds.every((id) => id >= 1), `Gegner-Ids ${gegnerIds}: der Gegner des ersten Raums hatte die 0`);
  assert.equal(new Set(gegnerIds).size, 2);
  assert.ok(gegnerIds.every((id) => id < z.naechsteId));
  const gespeichert = z.stockwerk.raeume[0].gegenstaende;
  assert.ok(gespeichert.some((d) => d.id === 0), "der liegengebliebene Gegenstand ist im Stockwerk gespeichert");
  const ids = z.gegenstaende.concat(gespeichert).map((d) => d.id);
  assert.equal(z.gegenstaende.length, 2);
  assert.equal(new Set(ids).size, ids.length, `Gegenstands-Ids ${ids}`);
  assert.ok(ids.every((id) => id < z.naechsteGegenstandId));
});

// -- 9. Koop: alle Figuren kommen an der Ankunftsstelle an (R9) --
test("Wenn zwei Figuren spielen und eine durch die Tür geht, dann stehen nach dem Wechsel beide an der Ankunftsstelle", () => {
  const z = etage(RAUM_LEER, RAUM_ENDE);
  z.spieler = [z.spieler[0], { ...z.spieler[0], x: 7.5, y: 1.5 }];
  const nach = bis(z, [{ rechts: true }, {}], (s) => s.stockwerk.aktuell === 1);
  assert.equal(nach.stockwerk.aktuell, 1);
  for (const s of nach.spieler) assert.deepEqual([s.x, s.y], [1.5, 2.5]);
});

// -- 10. Türen schließen bei jedem Gegnertyp (R7) --
test("Wenn ein Raum nur einen Kopierer, nur einen Kolben oder nur einen Spitzer hat, dann sind die Türen beim Betreten zu", () => {
  for (const zeichen of ["k", "w", "a"]) {
    const raum = ["##########", "#........#", "T.....X..#", "#........#", "##########"].map((r) => r.replace("X", zeichen));
    const z = nachRechts(etage(RAUM_LEER, raum));
    assert.equal(z.stockwerk.aktuell, 1, zeichen);
    assert.equal(z.gegner.length, 1, zeichen);
    assert.equal(z.raum.tuerenZu, true, zeichen);
  }
});

// -- 11. Koop und Aufstieg (E7, E9) --
function koopKampf(erfahrung0, herzen0, erfahrung1 = 2) {
  const z = spiel(SCHADENRAUM);
  const f = z.spieler[0];
  z.spieler = [{ ...f, x: 2.5, y: 3.5, erfahrung: erfahrung0, herzen: herzen0 }, { ...f, x: 2.5, y: 1.5, erfahrung: erfahrung1 }];
  z.gegner = [{ id: 0, typ: "vokabelheft", x: 3.5, y: 1.5, leben: 1, blinken: 0 }];
  return Kern.tick(z, [{}, { schlagen: true, ziel: { x: 7.5, y: 1.5 } }]);
}

test("Wenn die zweite Figur aufsteigt, dann zählt nur ihre Wahl (Koop: auswahl je Figur, #20)", () => {
  const z = koopKampf(0, 3);
  assert.equal(z.phase, "levelup");
  assert.equal(z.auswahl[0], null);
  assert.deepEqual(z.gewaehlt, [true, false]);
  assert.deepEqual(Kern.tick(z, [{ wahl: 0 }, {}]), { ...z, wahlTicks: z.wahlTicks + 1 }, "die Wahl der anderen Figur zählt nicht (nur die Uhr der Wahlphase läuft)");
  const ende = Kern.tick(z, [{ wahl: 0 }, { wahl: 2 }]);
  assert.equal(ende.phase, "spiel");
  assert.deepEqual(ende.spieler[1].gesammelt, { [z.auswahl[1][2]]: 1 });
  assert.deepEqual(ende.spieler[0].gesammelt, {});
});

test("Wenn eine ausgeschiedene Figur im Koop genug Erfahrung hat, dann steigt sie auf und darf wählen (#20)", () => {
  const z = koopKampf(99, 0, 0);
  assert.equal(z.spieler[0].herzen, 0);
  assert.equal(z.phase, "levelup");
  assert.ok(z.spieler[0].stufe > 1);
  assert.equal(z.auswahl[0].length, 3);
  assert.equal(z.gewaehlt[0], false);
  assert.equal(z.spieler[1].erfahrung, 1, "die lebende Figur bekommt die Erfahrung des Hefts");
});

// -- 12. Gegnergeschosse, Ansturm, Wanderer --
test("Wenn ein Gegnergeschoss durch eine ausgeschiedene Figur fliegt, dann fliegt es weiter und trifft sie nicht", () => {
  const z = spiel(SAAL);
  const f = z.spieler[0];
  z.spieler = [{ ...f, x: 5.5, y: 4.5, herzen: 0 }, { ...f, x: 1.5, y: 1.5, herzen: 3 }];
  z.geschosse = [{ x: 5.3, y: 4.5, vx: 0.25, vy: 0, radius: 0.12, schaden: 1, von: "gegner" }];
  const danach = Kern.tick(z, []);
  assert.equal(danach.geschosse.length, 1);
  nahe(danach.geschosse[0].x, 5.55);
  assert.equal(danach.spieler[0].unverwundbar, 0);
});

test("Wenn eine ausgeschiedene Figur im Weg des Sturms steht, dann stürmt der Ansturm-Gegner weiter", () => {
  let z = mit("spitzer", 9.5, 4.5);
  z = ticks(z, [], SPITZER.vorlauf);
  z.spieler[0].y = 6.5;
  z.spieler = [z.spieler[0], { ...z.spieler[0], x: 8.75, y: 4.5, herzen: 0 }]; // 0.55 vor dem Spitzer nach dem ersten Sturmschritt
  const danach = Kern.tick(z, []).gegner[0];
  assert.equal(danach.phase, "stuermen");
  nahe(danach.x, 9.5 - SPITZER.ansturmTempo, 1e-9);
});

test("Wenn der Sturm schräg läuft und eine Achse an die Wand stößt, dann endet der Sturm", () => {
  const z = mit("spitzer", 6.5, 6.7, { phase: "stuermen", phaseTicks: 30, richtung: { x: Math.SQRT1_2, y: Math.SQRT1_2 } });
  const danach = Kern.tick(z, []).gegner[0];
  assert.equal(danach.phase, "erholen");
  nahe(danach.x, 6.5 + SPITZER.ansturmTempo * Math.SQRT1_2, 1e-9);
  nahe(danach.y, 6.7, 1e-9);
});

test("Wenn ein Gegnergeschoss die Figur trifft, dann wirkt es erst, wenn die Unverwundbarkeit höchstens noch einen Tick dauert", () => {
  const trifft = (unverwundbar) => {
    const z = spiel(SAAL);
    z.gegner = [];
    z.spieler[0].unverwundbar = unverwundbar;
    z.geschosse = [{ x: 3.0, y: 4.5, vx: -0.1, vy: 0, radius: 0.12, schaden: 1, von: "gegner" }];
    const danach = Kern.tick(z, []);
    assert.equal(danach.geschosse.length, 0, "das Geschoss ist verbraucht");
    return danach.spieler[0].herzen;
  };
  assert.equal(trifft(0), 2);
  assert.equal(trifft(1), 2);
  assert.equal(trifft(2), 3);
});

// -- weitere Lücken aus der Mutationsprüfung --
test("Wenn die Kachel hinter der Gegentür und ihre Nachbarn bis zur Tür feste Kacheln sind, dann steht die Figur auf dem nächsten Boden, nie in der Tür", () => {
  const raum = ["##########", "Too......#", "#........#", "##########"]; // Tür (0, 1), Tische (1, 1) und (2, 1)
  const z = nachRechts(etage(["##########", "#.S......T", "#........#", "##########"], raum));
  assert.equal(z.stockwerk.aktuell, 1);
  assert.deepEqual([z.spieler[0].x, z.spieler[0].y], [1.5, 2.5]);
});

test("Wenn eine Reihe hinter der Tür ganz aus Tischen besteht, dann findet die Figur die nächste freie Kachel auch in einer anderen Reihe", () => {
  const raum = ["##########", "Toooooooo#", "#........#", "##########"];
  const z = nachRechts(etage(["##########", "#.S......T", "#........#", "##########"], raum));
  assert.equal(z.stockwerk.aktuell, 1);
  assert.deepEqual([z.spieler[0].x, z.spieler[0].y], [1.5, 2.5]);
});

test("Wenn der Nachbarraum mehrere Türen an der Gegenseite hat, dann kommt die Figur an der Tür auf gleicher Höhe oder Spalte an", () => {
  const A = ["##########", "#........#", "#........#", "#.S......T", "##########"]; // Tür rechts in Zeile 3
  const B = ["##########", "T........#", "#........#", "T........#", "##########"]; // Türen links in Zeile 1 und 3
  const z = nachRechts(etage(A, B));
  assert.deepEqual([z.spieler[0].x, z.spieler[0].y], [1.5, 3.5]);
  const OBENRAUM = ["##########", "#........#", "#...S....#", "#........#", "#######T##"]; // Tür unten in Spalte 7
  const UNTENRAUM = ["##T####T##", "#........#", "#........#", "#........#", "##########"]; // Türen oben in Spalte 2 und 7
  const v = wechselt([{ rechts: true, unten: true }])(Kern.neuesSpiel(1, { phase: "spiel", stockwerk: [{ gitter: { x: 0, y: 0 }, kacheln: OBENRAUM }, { gitter: { x: 0, y: 1 }, kacheln: UNTENRAUM }] }));
  assert.equal(v.stockwerk.aktuell, 1);
  assert.deepEqual([v.spieler[0].x, v.spieler[0].y], [7.5, 1.5]);
});

test("Wenn der letzte Gegner mit einem Aufstieg fällt, dann sind die Türen schon in der Wahlphase offen", () => {
  const geschlossen = { ...spiel(SCHADENRAUM).raum, tuerenZu: true }; // wie in einem Raum mit lebendem Heft
  const z = besiegeHeft({ erfahrung: 2 }, { raum: geschlossen });
  assert.equal(z.phase, "levelup");
  assert.equal(z.gegner.length, 0);
  assert.equal(z.raum.tuerenZu, false);
});

// Figur steht in der Tür (als Zustand vorgegeben), Heft mit 1 Leben vor ihr
function inDerTuer(erfahrung, gegnerZahl) {
  const z = etage(["##########", "#........#", "#.S..v...T", "#........#", "##########"], RAUM_ENDE);
  z.spieler = [{ ...z.spieler[0], x: 9.5, y: 2.5, erfahrung }];
  z.gegner = [{ id: 0, typ: "vokabelheft", x: 8.5, y: 2.5, leben: 1, blinken: 0 }];
  z.geschosse = [{ x: 8.0, y: 2.5, vx: 0.25, vy: 0, radius: 0.12, schaden: 1 }]; // trifft das Heft in diesem Tick
  if (gegnerZahl > 1) z.gegner.push({ id: 1, typ: "vokabelheft", x: 3.5, y: 2.5, leben: 9, blinken: 0 });
  return z;
}

test("Wenn die Figur in der Tür steht und im selben Tick eine Wahl ansteht, dann wechselt der Raum erst nach der Wahl", () => {
  let z = Kern.tick(inDerTuer(2, 1), []);
  assert.equal(z.phase, "levelup");
  assert.equal(z.stockwerk.aktuell, 0, "noch im alten Raum");
  z = Kern.tick(z, WAHL(0));
  assert.equal(z.phase, "spiel");
  z = Kern.tick(z, []);
  assert.equal(z.stockwerk.aktuell, 1, "jetzt geht es durch die Tür");
});

test("Wenn lebende Gegner im Raum sind, dann wechselt die Figur nicht, auch wenn ihre Kachel eine Tür ist", () => {
  const z = Kern.tick(inDerTuer(0, 2), []);
  assert.equal(z.stockwerk.aktuell, 0);
  assert.equal(z.raum.tuerenZu, true);
});
