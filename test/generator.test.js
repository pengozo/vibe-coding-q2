// Tests für den Spielkern (generator). Nahtstelle: nur Kern.neuesSpiel und Kern.tick. Gemeinsame Helfer: test/hilfen.js
const { test, assert, Kern, spiel, MINI_IM_SPIEL, BESTAETIGEN, mitGegenstand, auf, stockwerk, etage, bis, LINKS, nachRechts, senkrecht, mit, ziehungen, SEEDS, zufallsEtage, hinterTuer, kachelnVon, tuerenVon, erreichbar } = require("./hilfen.js");

// Welche Seiten eines Raums haben eine Tür? (nur aus den Kacheln gelesen)
function tuerSeiten(kacheln) {
  const h = kacheln.length;
  const b = kacheln[0].length;
  const seiten = [];
  if (kacheln[0].includes("T")) seiten.push("N");
  if (kacheln[h - 1].includes("T")) seiten.push("S");
  if (kacheln.some((zeile) => zeile[0] === "T")) seiten.push("W");
  if (kacheln.some((zeile) => zeile[b - 1] === "T")) seiten.push("O");
  return seiten;
}
// Entfernung (in Räumen) vom Startraum über die Türen; nicht erreichbar = undefined
function entfernungen(z) {
  const start = z.stockwerk.aktuell;
  const weg = new Map([[start, 0]]);
  const schlange = [start];
  for (let n = 0; n < schlange.length; n++) {
    for (const seite of tuerSeiten(z.stockwerk.raeume[schlange[n]].kacheln)) {
      const nb = hinterTuer(z, schlange[n], seite);
      if (nb >= 0 && !weg.has(nb)) { weg.set(nb, weg.get(schlange[n]) + 1); schlange.push(nb); }
    }
  }
  return weg;
}

test("Wenn ein Spiel mit beliebigem Seed startet, dann ist jeder Raum vom Startraum aus erreichbar", () => {
  for (const seed of SEEDS) {
    const z = zufallsEtage(seed);
    assert.equal(entfernungen(z).size, z.stockwerk.raeume.length, "Seed " + seed);
  }
});

test("Wenn ein Stockwerk erzeugt wird, dann hat es 6 bis 9 Räume auf verschiedenen Gitterplätzen", () => {
  for (const seed of SEEDS) {
    const { raeume } = zufallsEtage(seed).stockwerk;
    assert.ok(raeume.length >= 6 && raeume.length <= 9, `Seed ${seed}: ${raeume.length} Räume`);
    assert.equal(new Set(raeume.map((r) => r.gitter.x + "," + r.gitter.y)).size, raeume.length, "Seed " + seed);
  }
});

test("Wenn ein Stockwerk erzeugt wird, dann hat es genau einen Treppenraum und der ist nicht der Startraum", () => {
  for (const seed of SEEDS) {
    const { raeume, aktuell } = zufallsEtage(seed).stockwerk;
    const treppen = raeume.filter((r) => r.typ === "treppe");
    assert.equal(treppen.length, 1, "Seed " + seed);
    assert.notEqual(raeume[aktuell].typ, "treppe");
    assert.equal(raeume[aktuell].typ, "start");
  }
});

test("Wenn ein Stockwerk erzeugt wird, dann liegt der Treppenraum am weitesten vom Startraum entfernt", () => {
  for (const seed of SEEDS) {
    const z = zufallsEtage(seed);
    const weg = entfernungen(z);
    const treppe = z.stockwerk.raeume.findIndex((r) => r.typ === "treppe");
    assert.equal(weg.get(treppe), Math.max(...weg.values()), "Seed " + seed);
  }
});

test("Wenn ein Raum eine Tür an einer Seite hat, dann liegt dort ein Nachbarraum mit der Gegentür", () => {
  const GEGEN = { N: "S", O: "W", S: "N", W: "O" };
  for (const seed of SEEDS) {
    const z = zufallsEtage(seed);
    z.stockwerk.raeume.forEach((r, nr) => {
      for (const seite of tuerSeiten(r.kacheln)) {
        const nb = hinterTuer(z, nr, seite);
        assert.ok(nb >= 0, `Seed ${seed}: Tür ${seite} in Raum ${nr} führt ins Leere`);
        assert.ok(tuerSeiten(z.stockwerk.raeume[nb].kacheln).includes(GEGEN[seite]), `Seed ${seed}: Gegentür fehlt`);
      }
    });
  }
});

test("Wenn zwei Spiele mit demselben Seed starten, dann haben sie dasselbe Stockwerk", () => {
  for (const seed of SEEDS.slice(0, 50)) assert.deepStrictEqual(zufallsEtage(seed), zufallsEtage(seed));
});

test("Wenn zwei Spiele mit verschiedenen Seeds starten, dann unterscheiden sich die Stockwerke in der Regel", () => {
  const schluessel = (seed) => JSON.stringify(zufallsEtage(seed).stockwerk.raeume.map((r) => [r.gitter, r.kacheln]));
  assert.ok(new Set(SEEDS.map(schluessel)).size >= SEEDS.length * 0.95);
});

test("Wenn ein Stockwerk erzeugt wird, dann sind alle Räume 20 mal 12 Kacheln groß (große Räume, #82: 40 × 12, 20 × 24 oder 30 × 18) und vom Rand aus Wand umschlossen (außer Türen)", () => {
  for (const seed of SEEDS.slice(0, 100)) {
    for (const r of zufallsEtage(seed).stockwerk.raeume) {
      const b = r.kacheln[0].length, h = r.kacheln.length;
      assert.ok(["20x12", "40x12", "20x24", "30x18"].includes(b + "x" + h), b + "x" + h);
      r.kacheln.forEach((zeile, j) => {
        assert.equal(zeile.length, b);
        [...zeile].forEach((c, i) => {
          if (i === 0 || j === 0 || i === b - 1 || j === h - 1) assert.ok(c === "#" || c === "T", `Seed ${seed}: Randkachel ${c}`);
        });
      });
    }
  }
});

test("Wenn ein Raum Türen hat, dann ist jede Tür von jeder anderen Tür des Raums aus erreichbar", () => {
  for (const seed of SEEDS) {
    for (const r of zufallsEtage(seed).stockwerk.raeume) {
      const tueren = tuerenVon(r.kacheln);
      const vonErster = erreichbar(r.kacheln, tueren[0].i, tueren[0].j);
      for (const t of tueren) assert.ok(vonErster.has(t.j * 100 + t.i), `Seed ${seed}: Tür (${t.i}, ${t.j}) nicht erreichbar`);
    }
  }
});

test("Wenn ein Stockwerk erzeugt wird, dann liegt die Tür immer in der Mitte des Rands und davor steht kein Tisch", () => {
  for (const seed of SEEDS.slice(0, 100)) {
    for (const r of zufallsEtage(seed).stockwerk.raeume) {
      const b = r.kacheln[0].length, h = r.kacheln.length; // 20 × 12: N/S bei i = 10, W/O bei j = 6 (große Räume, #82: ebenso die Mitte)
      for (const t of tuerenVon(r.kacheln)) {
        assert.ok((t.i === b / 2 && (t.j === 0 || t.j === h - 1)) || (t.j === h / 2 && (t.i === 0 || t.i === b - 1)), `Seed ${seed}: Tür (${t.i}, ${t.j})`);
        const innen = { i: t.i + (t.i === 0 ? 1 : t.i === b - 1 ? -1 : 0), j: t.j + (t.j === 0 ? 1 : t.j === h - 1 ? -1 : 0) };
        assert.notEqual(r.kacheln[innen.j][innen.i], "o");
      }
    }
  }
});

test("Wenn ein Stockwerk erzeugt wird, dann liegen Start, Gegner und Gegenstände nie auf Wand, Tisch oder Tür und mindestens 3 Kacheln von jeder Tür entfernt", () => {
  for (const seed of SEEDS) {
    const z = zufallsEtage(seed);
    z.stockwerk.raeume.forEach((r, nr) => {
      const tueren = tuerenVon(r.kacheln);
      r.kacheln.forEach((zeile, j) => [...zeile].forEach((c, i) => {
        if (!"vkwag".includes(c) && c !== "S") return;
        assert.ok(tueren.every((t) => Math.max(Math.abs(t.i - i), Math.abs(t.j - j)) >= 3), `Seed ${seed}: ${c} nur ${Math.min(...tueren.map((t) => Math.max(Math.abs(t.i - i), Math.abs(t.j - j))))} Kacheln von einer Tür`);
      }));
      assert.equal(r.kacheln.join("").split("S").length - 1, nr === z.stockwerk.aktuell ? 1 : 0, "Startfeld nur im Startraum, genau einmal");
    });
    const s = z.spieler[0];
    assert.equal(z.raum.kacheln[Math.floor(s.y)][Math.floor(s.x)], "S");
    for (const g of z.gegenstaende) assert.equal(z.raum.kacheln[Math.floor(g.y)][Math.floor(g.x)], "g");
  }
});

test("Wenn ein Spiel startet, dann ist der Startraum ohne Gegner, die Türen sind offen und die Figur steht mittig auf dem Startfeld", () => {
  for (const seed of SEEDS) {
    const z = zufallsEtage(seed);
    const s = z.spieler[0];
    assert.equal(z.raum.kacheln[Math.floor(s.y)][Math.floor(s.x)], "S", "Seed " + seed);
    assert.deepStrictEqual([s.x % 1, s.y % 1], [0.5, 0.5], "Mitte der Kachel");
    assert.ok(s.radius < 0.5, "die Figur passt in die Kachel, ragt nicht in Nachbarkacheln");
    assert.deepStrictEqual(z.gegner, [], "Seed " + seed);
    assert.equal(z.raum.tuerenZu, false);
    assert.equal(z.stockwerk.raeume[z.stockwerk.aktuell].besucht, true);
  }
});

test("Wenn ein Raum weiter vom Start liegt, dann stehen dort im Schnitt mehr Gegner, jeder Nebenraum hat 1 bis 5, alle Typen des Themas kommen vor", () => {
  const anzahl = (r) => [...r.kacheln.join("")].filter((c) => "vkwa".includes(c)).length;
  const summe = { 1: [0, 0], 2: [0, 0], 3: [0, 0] };
  const typen = new Set();
  for (const seed of SEEDS) {
    const z = zufallsEtage(seed);
    const weg = entfernungen(z);
    z.stockwerk.raeume.forEach((r, nr) => {
      if (nr === z.stockwerk.aktuell || r.typ === "schatz" || r.typ === "kiosk") return; // #43, #45: Schatzraum und Kiosk haben keine Gegner
      if (r.kacheln[0].length !== 20 || r.kacheln.length !== 12) return; // #82: große Räume haben mehr Gegner (test/grosse-raeume.test.js)
      assert.ok(anzahl(r) >= 1 && anzahl(r) <= 5, `Seed ${seed}: ${anzahl(r)} Gegner`);
      for (const c of r.kacheln.join("")) if ("vkwa".includes(c)) typen.add(c);
      const stufe = Math.min(3, weg.get(nr));
      summe[stufe][0] += anzahl(r);
      summe[stufe][1]++;
    });
  }
  const mittel = (k) => summe[k][0] / summe[k][1];
  assert.ok(mittel(1) < mittel(2) && mittel(2) < mittel(3), `${mittel(1)}, ${mittel(2)}, ${mittel(3)}`);
  // Das oberste Stockwerk hat das Thema Sprachen (nicht mehr alle vier Typen); alle vier gibt es erst über alle Themen (siehe #15)
  const erwartet = Object.keys(Kern.THEMEN[Kern.THEMA_JE_EBENE[2]].gegner).map((t) => ({ vokabelheft: "v", kopierer: "k", kolben: "w", spitzer: "a" })[t]).sort().join("");
  assert.equal([...typen].sort().join(""), erwartet);
});

test("Wenn ein Stockwerk erzeugt wird, dann gibt es mehr als ein Raum mit Gegenstand und die Gegenstandsräume sind als solche gemerkt", () => {
  let mit = 0;
  for (const seed of SEEDS.slice(0, 100)) {
    const { raeume } = zufallsEtage(seed).stockwerk;
    raeume.forEach((r) => {
      if (r.kacheln.join("").includes("g")) { mit++; assert.ok(r.typ === "gegenstand" || r.typ === "start" || r.typ === "treppe"); }
      else assert.notEqual(r.typ, "gegenstand");
    });
  }
  assert.ok(mit > 100, "Gegenstände kommen vor: " + mit);
});

// -- Karte: besucht --
test("Wenn ein Spiel startet, dann gilt nur der Startraum als besucht", () => {
  for (const seed of SEEDS.slice(0, 50)) {
    const { raeume, aktuell } = zufallsEtage(seed).stockwerk;
    assert.deepStrictEqual(raeume.map((r) => r.besucht), raeume.map((_, n) => n === aktuell));
  }
});

test("Wenn der Spieler einen Raum betritt, dann gilt er als besucht und sonst kein weiterer", () => {
  const A = ["##########", "#........#", "#.S......T", "#........#", "##########"];
  const B = ["##########", "#........#", "T........T", "#........#", "##########"];
  const C = ["##########", "#........#", "T........#", "#........#", "##########"];
  const z = etage(A, B, C);
  assert.deepStrictEqual(z.stockwerk.raeume.map((r) => r.besucht), [true, false, false]);
  const imB = nachRechts(z);
  assert.deepStrictEqual(imB.stockwerk.raeume.map((r) => r.besucht), [true, true, false]);
  const imC = nachRechts(imB);
  assert.deepStrictEqual(imC.stockwerk.raeume.map((r) => r.besucht), [true, true, true]);
  const zurueck = bis(imC, LINKS, (s) => s.stockwerk.aktuell === 1);
  assert.deepStrictEqual(zurueck.stockwerk.raeume.map((r) => r.besucht), [true, true, true], "bleibt besucht");
});

// -- Neustart und lange Läufe --
test("Wenn nach dem Run bestätigt wird, dann beginnt ein neues, anderes Stockwerk, das wieder alle Bedingungen erfüllt", () => {
  const tot = (z) => ({ ...z, phase: "vorbei", sperre: 0, spieler: z.spieler.map((s) => ({ ...s, herzen: 0 })) });
  let z = zufallsEtage(11);
  const gesehen = new Set([JSON.stringify(z.stockwerk.raeume.map((r) => r.kacheln))]);
  for (let n = 0; n < 5; n++) {
    z = Kern.tick(tot(z), BESTAETIGEN);
    assert.equal(z.phase, "spiel");
    assert.equal(z.stockwerk.raeume.filter((r) => r.typ === "treppe").length, 1);
    assert.equal(entfernungen(z).size, z.stockwerk.raeume.length);
    assert.deepStrictEqual(z.stockwerk.raeume.map((r) => r.besucht), z.stockwerk.raeume.map((_, k) => k === z.stockwerk.aktuell));
    gesehen.add(JSON.stringify(z.stockwerk.raeume.map((r) => r.kacheln)));
  }
  assert.ok(gesehen.size >= 5, "meist neue Stockwerke: " + gesehen.size);
});

test("Wenn ein vorgegebenes Stockwerk neu gestartet wird, dann bleibt es dasselbe", () => {
  const z0 = Kern.neuesSpiel(3, MINI_IM_SPIEL);
  const tot = { ...z0, phase: "vorbei", sperre: 0, spieler: z0.spieler.map((s) => ({ ...s, herzen: 0 })) };
  const neu = Kern.tick(tot, BESTAETIGEN);
  assert.deepStrictEqual(neu.stockwerk.raeume.map((r) => r.kacheln), z0.stockwerk.raeume.map((r) => r.kacheln));
});


// ===== Nacharbeiten zu #8: Generator genauer geprüft =====
// Der Generator ist von außen sichtbar: Kern.erzeugeStockwerk(stand) -> { definition: [{ gitter, kacheln, typ }], stand }.
const ZEICHEN_GEGNER = "vkwa";
const gegnerAnzahl = (kacheln) => [...kacheln.join("")].filter((c) => ZEICHEN_GEGNER.includes(c)).length;
const alsEtage = (definition) => ({ stockwerk: { raeume: definition, aktuell: 0 } }); // damit entfernungen() auch die Definition liest

test("Wenn ein Raum acht Türen vom Start entfernt liegt (Seed 16561), dann stehen dort höchstens 5 Gegner", () => {
  const { definition } = Kern.erzeugeStockwerk(16561);
  const weg = entfernungen(alsEtage(definition));
  const fern = definition.filter((_, nr) => weg.get(nr) === 8);
  assert.ok(fern.length > 0, "dieser Seed hat einen Raum mit Türabstand 8");
  for (const r of fern) assert.ok(gegnerAnzahl(r.kacheln) >= 1 && gegnerAnzahl(r.kacheln) <= 5, gegnerAnzahl(r.kacheln) + " Gegner");
});

// Ein Raum aus Vorlage, Spiegelung und Türseiten, unabhängig vom Generator aufgebaut:
// Türen in die Mitte der Ränder, im Umkreis von 2 Kacheln die Tische weg; dann die Sicherung des Generators (alle Tische weg).
function raumNachRegel(vorlage, waagerecht, senkrecht, seiten) {
  let zeilen = vorlage.map((z) => [...z]);
  if (waagerecht) zeilen = zeilen.map((z) => z.reverse());
  if (senkrecht) zeilen = zeilen.reverse();
  const ort = { N: [10, 0], S: [10, 11], W: [0, 6], O: [19, 6] };
  for (const seite of seiten) {
    const [ti, tj] = ort[seite];
    zeilen[tj][ti] = "T";
    for (let j = tj - 2; j <= tj + 2; j++) for (let i = ti - 2; i <= ti + 2; i++) if (zeilen[j] && zeilen[j][i] === "o") zeilen[j][i] = ".";
  }
  const verbunden = (k) => { const t = tuerenVon(k.map((z) => z.join(""))); const von = erreichbar(k.map((z) => z.join("")), t[0].i, t[0].j); return t.every((x) => von.has(x.j * 100 + x.i)); };
  return { zeilen, rohVerbunden: verbunden(zeilen), verbunden };
}
// Gibt es Bodenkacheln (alles außer Wand und Tisch), die von der ersten Tür aus nicht erreichbar sind?
const inselnIn = (kacheln) => {
  const t = tuerenVon(kacheln)[0];
  const von = erreichbar(kacheln, t.i, t.j);
  return kachelnVon({ stockwerk: { raeume: [{ kacheln }] } }).filter((k) => k.c !== "#" && k.c !== "o" && !von.has(k.j * 100 + k.i));
};

test("Wenn jede Raumvorlage in jeder Spiegelung mit jeder Türmenge zum Raum wird, dann sind nach der Sicherung alle Türen verbunden und es gibt keine Bodeninseln", () => {
  const alleSeiten = ["N", "O", "S", "W"];
  const mengen = Array.from({ length: 15 }, (_, m) => alleSeiten.filter((_, b) => (m + 1) & (1 << b)));
  assert.ok(Kern.RAUMVORLAGEN.length >= 5);
  let faelle = 0;
  for (const vorlage of Kern.RAUMVORLAGEN) {
    assert.equal(vorlage.length, 12);
    for (const zeile of vorlage) assert.equal(zeile.length, 20);
    for (const w of [false, true]) for (const sk of [false, true]) for (const seiten of mengen) {
      let { zeilen, rohVerbunden, verbunden } = raumNachRegel(vorlage, w, sk, seiten);
      if (!rohVerbunden) zeilen = zeilen.map((z) => z.map((c) => (c === "o" ? "." : c))); // die Sicherung: ohne Tische geht es immer
      const kacheln = zeilen.map((z) => z.join(""));
      const wo = `Vorlage ${Kern.RAUMVORLAGEN.indexOf(vorlage)} ${w ? "H" : ""}${sk ? "V" : ""} Türen ${seiten.join("")}`;
      assert.ok(verbunden(zeilen), wo + ": Türen nicht verbunden");
      assert.deepStrictEqual(inselnIn(kacheln), [], wo + ": Bodeninseln");
      faelle++;
    }
  }
  assert.equal(faelle, Kern.RAUMVORLAGEN.length * 4 * 15);
});

test("Wenn Stockwerke erzeugt werden, dann hat kein erzeugter Raum Bodeninseln (auch mit Gegnern, Gegenständen und Start)", () => {
  for (const seed of SEEDS) {
    for (const r of Kern.erzeugeStockwerk(seed).definition) assert.deepStrictEqual(inselnIn(r.kacheln), [], "Seed " + seed);
  }
});

test("Wenn der Spieler durch eine Tür in einen erzeugten Raum kommt, dann steht kein Gegner näher als 2 Kacheln an der Figur", () => {
  let wechsel = 0;
  for (const seed of SEEDS.slice(0, 60)) {
    const z = zufallsEtage(seed);
    z.stockwerk.raeume.forEach((r, nr) => {
      for (const t of tuerenVon(r.kacheln)) {
        // Die Figur steht in der Tür von Raum nr (Raum nr als aktueller Raum, ohne Gegner, Türen offen); ein Tick führt hindurch.
        const imRaum = { ...z, raum: { breite: r.kacheln[0].length, hoehe: r.kacheln.length, kacheln: r.kacheln, tuerenZu: false }, gegner: [], stockwerk: { ...z.stockwerk, aktuell: nr },
          spieler: z.spieler.map((s) => ({ ...s, x: t.i + 0.5, y: t.j + 0.5 })) };
        const drin = Kern.tick(imRaum, []);
        assert.notEqual(drin.stockwerk.aktuell, nr, `Seed ${seed}: kein Raumwechsel`);
        wechsel++;
        const s = drin.spieler[0];
        for (const g of drin.gegner) {
          const abstand = Math.max(Math.abs(Math.floor(g.x) - Math.floor(s.x)), Math.abs(Math.floor(g.y) - Math.floor(s.y)));
          assert.ok(abstand >= 2, `Seed ${seed}: Gegner ${abstand} Kachel(n) von der Figur`);
        }
      }
    });
  }
  assert.ok(wechsel > 100, "viele Türen geprüft: " + wechsel);
});

// Eine Tür ist eine Kante zwischen zwei Räumen: Türen insgesamt / 2 = Verbindungen
const verbindungen = (definition) => definition.reduce((summe, r) => summe + Kern.tuerSeiten(r.kacheln).length, 0) / 2;

test("Wenn 300 Seeds erzeugt werden, dann kommen Schleifen vor, alle Raumzahlen von 6 bis 9 und Räume mit und ohne Gegenstand", () => {
  const raumzahlen = new Set();
  let mitSchleife = 0;
  let nebenraeume = 0;
  let mitGegenstand = 0;
  for (const seed of SEEDS) {
    const { definition } = Kern.erzeugeStockwerk(seed);
    raumzahlen.add(definition.length);
    if (verbindungen(definition) > definition.length - 1) mitSchleife++;
    assert.ok(verbindungen(definition) >= definition.length - 1, "zusammenhängend braucht mindestens Räume - 1 Türpaare");
    definition.slice(1).forEach((r) => { nebenraeume++; if (r.kacheln.join("").includes("g")) mitGegenstand++; });
  }
  assert.deepStrictEqual([...raumzahlen].sort(), [6, 7, 8, 9]);
  assert.ok(mitSchleife >= 20 && mitSchleife < SEEDS.length, "Stockwerke mit Schleifen: " + mitSchleife);
  const anteil = mitGegenstand / nebenraeume;
  assert.ok(anteil > 0.2 && anteil < 0.5, "Anteil Nebenräume mit Gegenstand: " + anteil);
});

test("Wenn 300 Seeds erzeugt werden, dann kommen Räume vor, die waagerecht gespiegelt sind, und solche, die senkrecht gespiegelt sind", () => {
  // Türen und Gegner machen aus Tischen nur Boden; die Tische eines Raums liegen also immer in den Tischen seiner Vorlage.
  const tische = (zeilen) => new Set(kachelnVon({ stockwerk: { raeume: [{ kacheln: zeilen }] } }).filter((k) => k.c === "o").map((k) => k.j * 100 + k.i));
  const spiegeln = (zeilen, w, sk) => { let k = zeilen.map((z) => [...z]); if (w) k = k.map((z) => z.reverse()); if (sk) k = k.reverse(); return k.map((z) => z.join("")); };
  const varianten = Kern.RAUMVORLAGEN.flatMap((v) => [[false, false], [false, true], [true, false], [true, true]].map(([w, sk]) => ({ w, sk, tische: tische(spiegeln(v, w, sk)) })));
  const passt = (raum, v) => [...tische(raum)].every((t) => v.tische.has(t));
  let waagerecht = 0, senkrecht = 0;
  for (const seed of SEEDS) {
    for (const r of Kern.erzeugeStockwerk(seed).definition) {
      if (r.kacheln.slice(1, -1).some((zeile) => zeile.slice(1, -1).includes("#"))) continue; // Raumform mit Innenwänden (#81): Lage und Spiegelung prüft raumformen.test.js
      if (r.kacheln[0].length !== 20 || r.kacheln.length !== 12) continue; // #82: große Räume kommen aus Kern.GROSSE_VORLAGEN
      const treffer = [];
      for (const v of varianten) if (passt(r.kacheln, v)) treffer.push(v);
      if (treffer.length === 0) assert.fail("Raum passt zu keiner Vorlage, Seed " + seed);
      if (treffer.every((t) => t.w)) waagerecht++;
      if (treffer.every((t) => t.sk)) senkrecht++;
    }
  }
  assert.ok(waagerecht > 10, "eindeutig waagerecht gespiegelt: " + waagerecht);
  assert.ok(senkrecht > 10, "eindeutig senkrecht gespiegelt: " + senkrecht);
});

test("Wenn ein Spiel startet, dann liegt der Zufallsstand genau um die Zahl der Gegenstände im Startraum hinter dem Stand des Generators", () => {
  let mitGegenstand = 0;
  for (const seed of SEEDS) {
    const z = zufallsEtage(seed);
    const erzeugt = Kern.erzeugeStockwerk(seed);
    const anzahl = z.stockwerk.raeume[z.stockwerk.aktuell].kacheln.join("").split("g").length - 1;
    assert.equal(z.gegenstaende.length, anzahl);
    assert.equal(ziehungen(erzeugt.stand, z.zufall), anzahl, "Seed " + seed);
    if (anzahl > 0) mitGegenstand++;
    // Die Gegenstände kommen aus dem Stand des Generators: dasselbe Stockwerk fest vorgegeben, mit diesem Stand als Seed, gibt dieselben
    const nochmal = Kern.neuesSpiel(erzeugt.stand, { phase: "spiel", stockwerk: erzeugt.definition });
    assert.deepStrictEqual(nochmal.gegenstaende, z.gegenstaende, "Seed " + seed);
    assert.equal(nochmal.zufall, z.zufall);
  }
  assert.ok(mitGegenstand > 50, "Startraum mit Gegenstand: " + mitGegenstand);
});
