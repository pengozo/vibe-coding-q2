// Tests für verstärkte Gegner (#32). Nahtstelle: Kern.neuesSpiel und Kern.tick (plus die Datensätze Kern.SCHULEN und Kern.GEGNERTYPEN).
// Ein verstärkter Gegner hat das Feld elite: true; Anteil je Schule: SCHULEN[i].eliteAnteil; Werte je Typ: GEGNERTYPEN[typ].elite.
const { test, assert, Kern, RECHTS, nahe, ticks, SAAL, SEEDS, ragtIn } = require("./hilfen.js");

const TYPEN = ["vokabelheft", "kopierer", "kolben", "spitzer"];
const ZEICHEN = { vokabelheft: "v", kopierer: "k", kolben: "w", spitzer: "a" };

// Ein breiter Raum mit 4 mal 20 Gegnern (alle vier Typen), Start links oben
const VIELE = (() => {
  const zeilen = ["#".repeat(24)];
  for (const z of ["vkwa", "kwav", "wavk", "avkw", "vkwa"]) zeilen.push("#" + z.repeat(5) + "..#"); // 20 Gegner je Zeile
  zeilen.push("#S" + ".".repeat(21) + "#", "#".repeat(24));
  return zeilen;
})();
const elitenIn = (seed, schule) => {
  const z = Kern.neuesSpiel(seed, { phase: "spiel", schule, raum: VIELE });
  return { alle: z.gegner, elite: z.gegner.filter((g) => g.elite) };
};

// Ein Spielstand mit genau einem Gegner (Figur hält viel aus und steht still)
const RAUM = SAAL;
const mitElite = (typ, x, y, mehr = {}, optionen = {}) => {
  const z = Kern.neuesSpiel(1, { phase: "spiel", ebene: 2, schule: 1, raum: RAUM, ...optionen });
  const ersatz = { id: 0, typ, x, y, leben: Kern.GEGNERTYPEN[typ].leben * 5, blinken: 0, elite: true, ...mehr };
  return { ...z, ruhe: 0, gegner: [ersatz], naechsteId: 1, spieler: z.spieler.map((s) => ({ ...s, herzen: 99, herzenMax: 99, stufe: 30 })) };
};
const winkelZu = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);

// ===== Datensatz =====
test("Wenn die Schulen beschrieben werden, dann hat Schule 1 den Anteil 0 und Schule 2 einen Anteil zwischen 0 und 0,5", () => {
  assert.equal(Kern.SCHULEN[0].eliteAnteil, 0);
  assert.ok(Kern.SCHULEN[1].eliteAnteil > 0 && Kern.SCHULEN[1].eliteAnteil <= 0.5, "Anteil " + Kern.SCHULEN[1].eliteAnteil);
});

test("Wenn die Gegnertypen beschrieben werden, dann hat jeder normale Typ eine verstärkte Variante mit mehr Leben und mehr Erfahrung", () => {
  for (const t of TYPEN) {
    const d = Kern.GEGNERTYPEN[t];
    assert.ok(d.elite, t);
    assert.ok(d.elite.leben > 1, t + ": Lebensfaktor");
    assert.ok(d.elite.erfahrung > d.erfahrung, t + ": mehr Erfahrung");
  }
  assert.equal(Kern.GEGNERTYPEN.schulglocke.elite, undefined, "der Endgegner hat keine");
});

// ===== Erzeugen =====
test("Wenn Schule 1 läuft, dann ist nie ein Gegner verstärkt, und der Zufall wird dafür nicht gedreht", () => {
  for (const seed of SEEDS.slice(0, 60)) {
    const { alle, elite } = elitenIn(seed, 0);
    assert.equal(alle.length, 100);
    assert.equal(elite.length, 0, "Seed " + seed);
    assert.ok(alle.every((g) => !("elite" in g)), "kein Feld elite in Schule 1");
  }
  const a = Kern.neuesSpiel(7, { phase: "spiel", schule: 0, raum: VIELE }), b = Kern.neuesSpiel(7, { phase: "spiel", raum: VIELE });
  assert.equal(a.zufall, b.zufall);
});

test("Wenn Räume in Schule 2 erzeugt werden, dann ist über viele Seeds der Anteil aus dem Datensatz verstärkt (je Typ)", () => {
  const anteil = Kern.SCHULEN[1].eliteAnteil;
  const je = Object.fromEntries(TYPEN.map((t) => [t, { n: 0, e: 0 }]));
  for (const seed of SEEDS) for (const g of elitenIn(seed, 1).alle) { je[g.typ].n++; if (g.elite) je[g.typ].e++; }
  for (const t of TYPEN) {
    assert.equal(je[t].n, 7500, t + ": Gegner gezählt");
    nahe(je[t].e / je[t].n, anteil, 0.02);
  }
});

test("Wenn ein Raum in Schule 2 erzeugt wird, dann tragen verstärkte Gegner mehr Leben als normale (Faktor aus dem Datensatz, aufgerundet)", () => {
  let gesehen = 0;
  for (const seed of SEEDS.slice(0, 30)) {
    const z = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 2, schule: 1, raum: VIELE });
    const normal = Object.fromEntries(z.gegner.filter((g) => !g.elite).map((g) => [g.typ, g.leben]));
    for (const g of z.gegner.filter((x) => x.elite)) {
      gesehen++;
      assert.equal(g.leben, Math.ceil(normal[g.typ] * Kern.GEGNERTYPEN[g.typ].elite.leben), g.typ);
      assert.ok(g.leben > normal[g.typ]);
    }
  }
  assert.ok(gesehen > 50);
});

test("Wenn Schule 2 beim Betreten eines Raums seine Gegner erzeugt, dann sind auch dort welche verstärkt, Koop eingeschlossen", () => {
  const leer = ["##########", "#S.......#", "#........T", "#........#", "##########"];
  const voll = ["##########", "#........#", "T..." + "v".repeat(4) + ".#", "#" + "kwa".repeat(2) + "...#", "##########"];
  const bis = (anzahl) => {
    let n = 0;
    for (const seed of SEEDS.slice(0, 40)) {
      let z = Kern.neuesSpiel(seed, { phase: "spiel", schule: 1, spielerAnzahl: anzahl, stockwerk: [{ gitter: { x: 0, y: 0 }, kacheln: leer }, { gitter: { x: 1, y: 0 }, kacheln: voll }] });
      z = { ...z, spieler: z.spieler.map((s) => ({ ...s, x: 7.5, y: 2.5 })) };
      for (let t = 0; t < 80 && z.stockwerk.aktuell === 0; t++) z = Kern.tick(z, [RECHTS[0], RECHTS[0]].slice(0, anzahl));
      assert.equal(z.stockwerk.aktuell, 1);
      n += z.gegner.filter((g) => g.elite).length;
    }
    return n;
  };
  assert.ok(bis(1) > 5, "allein");
  assert.ok(bis(2) > 5, "im Koop");
});

test("Wenn der Endgegner erzeugt wird, dann ist er nie verstärkt", () => {
  const raum = ["####################", "#..................#", "#..S.........B.....#", "#..................#", "####################"];
  for (const seed of SEEDS.slice(0, 40)) assert.ok(Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0, schule: 1, raum }).gegner.every((g) => !g.elite));
});

// ===== Erfahrung =====
for (const typ of TYPEN) {
  test("Wenn ein verstärkter " + typ + " besiegt wird, dann gibt er mehr Erfahrung als ein normaler (Wert aus dem Datensatz)", () => {
    const d = Kern.GEGNERTYPEN[typ];
    const erfahrung = (elite) => {
      const z = mitElite(typ, 8.5, 2.5, { leben: 0, elite });
      return Kern.tick(z, [{}]).spieler[0].erfahrung;
    };
    assert.equal(erfahrung(false), d.erfahrung);
    assert.equal(erfahrung(true), d.elite.erfahrung);
    assert.ok(d.elite.erfahrung > d.erfahrung);
  });
}

test("Wenn im Koop ein verstärkter Gegner besiegt wird, dann bekommen beide Figuren die Erfahrung, auch ein Geist", () => {
  const z0 = mitElite("kopierer", 8.5, 2.5, { leben: 0 }, { spielerAnzahl: 2 });
  const z = Kern.tick({ ...z0, spieler: [z0.spieler[0], { ...z0.spieler[1], herzen: 0 }] }, [{}, {}]);
  for (const s of z.spieler) assert.equal(s.erfahrung, Kern.GEGNERTYPEN.kopierer.elite.erfahrung);
});

// ===== Zusatzmuster =====
test("Wenn ein verstärkter Kopierer wirft, dann sind es drei Geschosse im Fächer um die Richtung zur Figur, ein normaler wirft eins", () => {
  const d = Kern.GEGNERTYPEN.kopierer;
  const wurf = (elite) => {
    const z = mitElite("kopierer", 6.5, 1.5, { elite, abklingzeit: 0, leben: 99 });
    const nach = Kern.tick(z, [{}]);
    return { z, geschosse: nach.geschosse.filter((g) => g.von === "gegner") };
  };
  assert.equal(wurf(false).geschosse.length, 1);
  const { z, geschosse } = wurf(true);
  assert.equal(geschosse.length, 3);
  const ziel = winkelZu(z.gegner[0], z.spieler[0]);
  const w = geschosse.map((g) => Math.atan2(g.vy, g.vx)).sort((a, b) => a - b);
  nahe(w[1], ziel, 1e-6);
  nahe(w[2] - w[1], d.elite.winkel, 1e-6);
  nahe(w[1] - w[0], d.elite.winkel, 1e-6);
  for (const g of geschosse) { nahe(Math.hypot(g.vx, g.vy), d.geschossTempo * Kern.SCHULEN[1].faktoren.tempo, 1e-6); assert.equal(g.schaden, d.schaden); }
});

test("Wenn ein verstärkter Kolben läuft, dann ist er um den Faktor aus dem Datensatz schneller als ein normaler", () => {
  const weg = (elite) => {
    const z = mitElite("kolben", 8.5, 3.5, { elite });
    const n = Kern.tick(z, [{}]);
    return Math.hypot(n.gegner[0].x - 8.5, n.gegner[0].y - 3.5);
  };
  const f = Kern.GEGNERTYPEN.kolben.elite.tempo;
  assert.ok(f > 1);
  nahe(weg(true) / weg(false), f, 1e-6);
});

test("Wenn ein verstärkter Spitzer stürmt, dann stürmt er so oft hintereinander, wie der Datensatz sagt, ein normaler einmal", () => {
  const gezaehlt = (elite) => {
    let z = mitElite("spitzer", 9.5, 4.5, { elite, leben: 999 });
    z = { ...z, spieler: z.spieler.map((s) => ({ ...s, x: 3.5, y: 4.5 })) };
    let stuerme = 0, vorher = "warten", sah = false; // gezählt werden die Anläufe (zielen): jeder endet in einem Sturm
    for (let t = 0; t < 600; t++) {
      z = Kern.tick(z, [{}]);
      const p = z.gegner[0].phase || "warten";
      if (p === "zielen" && vorher !== "zielen") stuerme++;
      if (p === "erholen") sah = true;
      if (sah && p === "warten") break;
      vorher = p;
    }
    return stuerme;
  };
  assert.equal(gezaehlt(false), 1);
  assert.equal(gezaehlt(true), Kern.GEGNERTYPEN.spitzer.elite.stuerme);
  assert.ok(Kern.GEGNERTYPEN.spitzer.elite.stuerme >= 2);
});

test("Wenn ein verstärkter Spitzer nach einem Doppelsturm wieder wartet, dann stürmt er im nächsten Angriff wieder doppelt (nicht nur einmal im Leben)", () => {
  let z = mitElite("spitzer", 9.5, 4.5, { leben: 9999 });
  z = { ...z, spieler: z.spieler.map((s) => ({ ...s, x: 3.5, y: 4.5 })) };
  const angriffe = []; // Anläufe (zielen) je Angriff; ein Angriff endet mit dem Erholen, dann steht die Figur 6 Kacheln entfernt (der Spitzer braucht Anlauf)
  let aktuell = 0, vorher = "warten";
  for (let t = 0; t < 2500 && angriffe.length < 2; t++) {
    z = Kern.tick(z, [{}]);
    const p = z.gegner[0].phase || "warten";
    if (p === "zielen" && vorher !== "zielen") aktuell++;
    if (p === "erholen" && vorher !== "erholen") { angriffe.push(aktuell); aktuell = 0; const sx = z.gegner[0].x; z = { ...z, spieler: z.spieler.map((s) => ({ ...s, x: sx > 10 ? sx - 6 : sx + 6, y: 4.5 })) }; }
    vorher = p;
  }
  assert.deepEqual(angriffe, [1, 2].map(() => Kern.GEGNERTYPEN.spitzer.elite.stuerme));
});

test("Wenn ein verstärkter Spitzer zum zweiten Mal zielt, dann zielt er auf die Figur, wo sie jetzt steht", () => {
  let z = mitElite("spitzer", 9.5, 2.5, { leben: 999 });
  z = { ...z, spieler: z.spieler.map((s) => ({ ...s, x: 3.5, y: 2.5 })) };
  let gesehen = 0, vorher = null;
  for (let t = 0; t < 600 && gesehen < 2; t++) {
    if (t === 40) z = { ...z, spieler: z.spieler.map((s) => ({ ...s, y: 5.5 })) }; // die Figur wechselt die Reihe, während er läuft
    z = Kern.tick(z, [{}]);
    if (z.gegner[0].phase === "zielen" && vorher !== "zielen") { gesehen++; if (gesehen === 2) assert.ok(z.gegner[0].richtung.y > 0.01, "zielt nach unten: " + z.gegner[0].richtung.y); }
    vorher = z.gegner[0].phase;
  }
  assert.equal(gesehen, 2);
});

// ===== Teilen beim Tod =====
const heftTot = (x, y, optionen = {}, raum = RAUM) => {
  const z = mitElite("vokabelheft", x, y, { leben: 0 }, { raum, ...optionen });
  return Kern.tick(z, [{}]);
};
test("Wenn ein verstärktes Vokabelheft besiegt wird, dann bleiben so viele kleine Gegner, wie der Datensatz sagt, mit eigenen ids und ohne Verstärkung", () => {
  const z = heftTot(8.5, 3.5);
  const d = Kern.GEGNERTYPEN.vokabelheft.elite;
  assert.equal(z.gegner.length, d.teilt);
  assert.equal(new Set(z.gegner.map((g) => g.id)).size, d.teilt);
  assert.ok(z.gegner.every((g) => g.id >= 1 && g.id < z.naechsteId), "ids ab naechsteId, naechsteId weitergezählt");
  for (const g of z.gegner) { assert.equal(g.typ, "vokabelheft"); assert.ok(!g.elite); assert.equal(g.leben, 1, "ein Leben"); assert.ok(g.klein, "markiert als klein"); }
});

test("Wenn ein verstärktes Heft durch einen Schlag besiegt wird, dann überleben die kleinen den Rest desselben Schlags (auch wenn beide Figuren schlagen)", () => {
  for (const anzahl of [1, 2]) {
    const z0 = mitElite("vokabelheft", 3.3, 4.5, { leben: 1 }, { spielerAnzahl: anzahl });
    let z = { ...z0, spieler: z0.spieler.map((s, k) => ({ ...s, x: 2.5, y: 4.5 + k * 0.1 })) };
    const ein = z.spieler.map(() => ({ schlagen: true, ziel: { x: 3.3, y: 4.5 } }));
    z = Kern.tick(z, ein);
    const ids = z.gegner.map((g) => g.id);
    assert.equal(ids.length, Kern.GEGNERTYPEN.vokabelheft.elite.teilt, anzahl + " Figur(en): geteilt");
    for (let t = 0; t < 4; t++) {
      assert.ok(z.spieler.every((s) => s.schlag), "der Schlag läuft noch");
      z = Kern.tick(z, z.spieler.map(() => ({})));
      assert.deepEqual(z.gegner.map((g) => g.id), ids, anzahl + " Figur(en): die kleinen leben nach " + (t + 2) + " Ticks noch");
      assert.ok(z.gegner.every((g) => g.leben === 1));
    }
  }
});

test("Wenn ein normales Vokabelheft besiegt wird, dann teilt es sich nicht", () => {
  const z = Kern.tick(mitElite("vokabelheft", 8.5, 3.5, { leben: 0, elite: false }), [{}]);
  assert.equal(z.gegner.length, 0);
  assert.equal(z.raum.tuerenZu, false);
});

test("Wenn sich ein verstärktes Heft teilt, dann bleiben die Türen zu, bis alle kleinen besiegt sind", () => {
  let z = heftTot(8.5, 3.5);
  assert.equal(z.raum.tuerenZu, true);
  z = Kern.tick({ ...z, gegner: z.gegner.map((g, k) => (k === 0 ? { ...g, leben: 0 } : g)) }, [{}]);
  assert.equal(z.gegner.length, Kern.GEGNERTYPEN.vokabelheft.elite.teilt - 1);
  assert.equal(z.raum.tuerenZu, true);
  z = Kern.tick({ ...z, gegner: z.gegner.map((g) => ({ ...g, leben: 0 })) }, [{}]);
  assert.equal(z.gegner.length, 0, "die kleinen teilen sich nicht noch einmal");
  assert.equal(z.raum.tuerenZu, false);
});

test("Wenn sich ein verstärktes Heft an Wand, Ecke oder Tisch teilt, dann steht kein kleiner in einer festen Kachel", () => {
  const raum = ["##########", "#S.......#", "#..o.....#", "#........#", "#.......o#", "##########"];
  const orte = [[1.3, 1.3], [1.3, 3.5], [7.65, 4.5], [3.5, 3.35], [4.5, 2.5], [2.5, 2.5], [5.5, 1.3], [8.7, 1.3], [1.3, 4.7]];
  for (const [x, y] of orte) {
    const z = heftTot(x, y, { raum });
    assert.equal(z.gegner.length, 2);
    for (const g of z.gegner) for (let j = 0; j < raum.length; j++) for (let i = 0; i < raum[j].length; i++) {
      if (raum[j][i] === "#" || raum[j][i] === "o") assert.ok(!ragtIn(g, i, j), `(${x}, ${y}): (${g.x}, ${g.y}) steckt in (${i}, ${j})`);
    }
  }
});

test("Wenn sich ein verstärktes Heft im Koop teilt, dann gilt dasselbe (zwei Figuren, Geist dabei)", () => {
  const z0 = mitElite("vokabelheft", 8.5, 3.5, { leben: 0 }, { spielerAnzahl: 2 });
  const z = Kern.tick({ ...z0, spieler: [z0.spieler[0], { ...z0.spieler[1], herzen: 0 }] }, [{}, {}]);
  assert.equal(z.gegner.length, 2);
  assert.equal(z.raum.tuerenZu, true);
  for (const s of z.spieler) assert.equal(s.erfahrung, Kern.GEGNERTYPEN.vokabelheft.elite.erfahrung);
});

test("Wenn der Endgegner besiegt wird, dann teilt sich kein verstärktes Heft mehr (die Helfer verschwinden mit ihm)", () => {
  const z0 = mitElite("schulglocke", 10.5, 3.5, { leben: 0, elite: false });
  const z = Kern.tick({ ...z0, gegner: [...z0.gegner, { id: 1, typ: "vokabelheft", x: 5.5, y: 3.5, leben: 0, blinken: 0, elite: true }], naechsteId: 2 }, [{}]);
  assert.equal(z.gegner.length, 0);
});

// ===== Determinismus =====
test("Wenn ein Lauf in Schule 2 zweimal gespielt wird, dann ist er gleich und der Zustand JSON-fest (auch mit verstärkten und geteilten Gegnern)", () => {
  const lauf = (seed) => {
    let z = Kern.neuesSpiel(seed, { phase: "spiel", schule: 1, raum: VIELE, spielerAnzahl: 2 });
    z = { ...z, ruhe: 0, spieler: z.spieler.map((s) => ({ ...s, herzen: 999, herzenMax: 999, wurfSchaden: 9, schlagSchaden: 9, stufe: 90 })) };
    let geteilt = false;
    for (let t = 0; t < 400; t++) {
      const ziel = z.gegner[t % Math.max(1, z.gegner.length)];
      z = Kern.tick(z, [{ rechts: t % 3 === 0, werfen: true, schlagen: true, ziel: ziel && { x: ziel.x, y: ziel.y } }, { werfen: true, ziel: ziel && { x: ziel.x, y: ziel.y } }]);
      if (z.gegner.some((g) => g.klein)) geteilt = true;
    }
    return { z, geteilt };
  };
  const a = lauf(5), b = lauf(5);
  assert.deepStrictEqual(a.z, b.z);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a.z)), a.z);
  assert.ok([5, 6, 7, 8, 9, 10].some((s) => lauf(s).geteilt), "irgendwo hat sich ein Heft geteilt");
});
