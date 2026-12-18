// #55 Einfache Werte-Items: Trinkpäckchen, Dicker Wälzer, Streber-Set, Nahwurf, Rückwärts-Wurf.
// Nahtstelle: Kern.tick (Zustand + Eingabe -> neuer Zustand) und die Datensätze Kern.SCHAETZE / Kern.FAEHIGKEITEN.
const { test, assert, Kern, mit, bossRaum, WACH } = require("./hilfen.js");
const Meldung = require("../js/meldung.js");
const Bilder = require("../js/bilder.js");

const NEU = ["trinkpaeckchen", "dickerWaelzer", "streberSet", "nahwurf"];
const WURF = (x, y) => [{ werfen: true, ziel: { x, y } }];
// Figur mit den Feldern eines Items (so wie `wende` sie setzt) und Wurf nach rechts auf eine freie Fläche
const werfer = (felder, typ = "vokabelheft") => {
  const z = mit(typ, 11.5, 4.5);
  z.gegner = []; // frei: der Wurf trifft niemanden
  z.spieler[0] = { ...z.spieler[0], ...felder, x: 2.5, y: 4.5, abklingzeitWurf: 0 };
  return z;
};
const wirf = (felder, ziel = WURF(8.5, 4.5)) => Kern.tick(werfer(felder), ziel);

test("Wenn die Schlüssel der neuen Items geprüft werden, dann kollidieren sie nicht mit anderen Datensätzen und haben Name, Text und Bild items/<id>", () => {
  const alle = [Kern.GEGENSTAENDE, Kern.FAEHIGKEITEN, Kern.AKTIVE, Kern.SELTENE, Kern.SCHAETZE];
  for (const id of [...NEU, "rueckwaertswurf"]) {
    assert.equal(alle.filter((t) => t[id]).length, 1, id + " in genau einem Datensatz");
    const d = alle.find((t) => t[id])[id];
    assert.ok(d.name && d.beschreibung, id);
    assert.equal(d.bild, "items/" + id);
  }
  assert.ok(Kern.SCHAETZE.trinkpaeckchen && Kern.FAEHIGKEITEN.rueckwaertswurf);
  assert.equal(Kern.FAEHIGKEITEN.rueckwaertswurf.maxStufe, 2);
});

test("Wenn die Liste fehlender Assets gebildet wird, dann stehen alle fünf Items mit grafik/items/<id>.png darin", () => {
  const liste = Meldung.erwartet(Kern, Bilder.DING_BILDER).map((e) => e.pfad);
  for (const id of [...NEU, "rueckwaertswurf"]) assert.ok(liste.includes("items/" + id + ".png"), id);
});

test("Wenn die Figur das Trinkpäckchen hat, dann ist die Abklingzeit ein Drittel und der Wurfschaden halb, nie unter 1", () => {
  const basis = Kern.neuesSpiel(1, { phase: "spiel" }).spieler[0];
  const ohne = wirf({ wurfSchaden: 4 });
  const mitItem = wirf({ wurfSchaden: 4, trink: 1 });
  assert.equal(ohne.spieler[0].abklingzeitWurf, basis.abklingWurf);
  assert.equal(mitItem.spieler[0].abklingzeitWurf, Math.round(basis.abklingWurf / 3));
  assert.equal(ohne.geschosse[0].schaden, 4);
  assert.equal(mitItem.geschosse[0].schaden, 2);
  assert.equal(wirf({ wurfSchaden: 1, trink: 1 }).geschosse[0].schaden, 1, "Mindestschaden 1");
});

test("Wenn die Figur den Dicken Wälzer hat, dann dauert der Wurf länger, macht doppelten Schaden und der Flieger ist größer", () => {
  const ohne = wirf({ wurfSchaden: 3 });
  const mitItem = wirf({ wurfSchaden: 3, waelzer: 1 });
  assert.ok(mitItem.spieler[0].abklingzeitWurf > ohne.spieler[0].abklingzeitWurf);
  assert.equal(mitItem.geschosse[0].schaden, 6);
  assert.ok(mitItem.geschosse[0].radius > ohne.geschosse[0].radius);
  assert.ok(mitItem.geschosse[0].gross > 1);
});

test("Wenn das Streber-Set aufgehoben wird, dann steigen Wurfschaden, Schlagschaden und Tempo zugleich", () => {
  const s = Kern.neuesSpiel(1, { phase: "spiel" }).spieler[0];
  const n = Kern.SCHAETZE.streberSet;
  const aus = Kern.tick(mit("vokabelheft", 11.5, 4.5, {}), [{}]).spieler[0];
  assert.ok(n.wirkung.wurfSchaden > 0 && n.wirkung.schlagSchaden > 0 && n.wirkung.tempo > 0);
  assert.equal(aus.wurfSchaden, s.wurfSchaden);
});

// Ein Gegner in Entfernung d vor der Figur; Flieger fliegt, bis er trifft. Liefert den Schaden, den der Gegner nimmt.
const trefferSchaden = (d, felder = { nah: 1 }, typ = "vokabelheft", raum) => {
  let z = mit(typ, 2.5 + d, 4.5, { tempo: 0 }, raum);
  const leben = z.gegner[0].leben;
  z.gegner[0] = { ...z.gegner[0], leben: leben * 100, lebenMax: leben * 100, aufmerksam: WACH };
  z.spieler[0] = { ...z.spieler[0], ...felder, wurfSchaden: 1, x: 2.5, y: 4.5, abklingzeitWurf: 0 };
  const vor = z.gegner[0].leben;
  for (let t = 0; t < 120; t++) {
    z = Kern.tick(z, t === 0 ? WURF(2.5 + d, 4.5) : [{}]);
    if (z.gegner[0].leben < vor) return vor - z.gegner[0].leben;
  }
  return 0;
};

test("Wenn die Figur den Nahwurf hat und ein Flieger trifft, dann hängt der Schaden von der Strecke ab (ganze Zahlen, nah mehr, fern weniger)", () => {
  const nah = trefferSchaden(1.5), mitte = trefferSchaden(3.5), weit = trefferSchaden(6), fern = trefferSchaden(9);
  assert.ok(Number.isInteger(nah) && Number.isInteger(mitte) && Number.isInteger(weit) && Number.isInteger(fern));
  assert.ok(nah > mitte && mitte > weit, [nah, mitte, weit, fern].join(","));
  assert.ok(fern >= 1 && fern <= weit);
  assert.equal(trefferSchaden(1.5, {}), 1, "ohne Nahwurf bleibt es beim Wurfschaden");
});

test("Wenn der Nahwurf auf einen Endgegner trifft, dann gilt dieselbe Staffel (Endgegner-Regel: nicht betroffen)", () => {
  const raum = bossRaum([3, 5, "S"], [19, 5, "X"]);
  assert.equal(trefferSchaden(1.5, { nah: 1 }, "schulglocke", raum), trefferSchaden(1.5, { nah: 1 }, "vokabelheft"));
});

test("Wenn die Karte Rückwärts-Wurf gewählt wird, dann fliegt zusätzlich ein schwacher Flieger entgegen der Wurfrichtung; Stufe 2 macht ihn stärker", () => {
  const ohne = wirf({ wurfSchaden: 10 });
  const s1 = wirf({ wurfSchaden: 10, rueck: 1 }), s2 = wirf({ wurfSchaden: 10, rueck: 2 });
  assert.equal(ohne.geschosse.length, 1);
  for (const z of [s1, s2]) {
    assert.equal(z.geschosse.length, 2);
    const [vor, hinten] = z.geschosse;
    assert.ok(vor.vx > 0 && hinten.vx < 0);
    assert.ok(hinten.schaden < vor.schaden);
  }
  assert.ok(s2.geschosse[1].schaden > s1.geschosse[1].schaden);
  assert.equal(s1.geschosse[0].schaden, 10, "der Hauptflieger bleibt unverändert");
});

test("Wenn zwei Läufe mit den Werte-Items gespielt werden, dann sind die Zustände gleich (deterministisch)", () => {
  const lauf = () => {
    let z = werfer({ wurfSchaden: 2, trink: 1, waelzer: 1, nah: 1, rueck: 2 });
    for (let t = 0; t < 300; t++) z = Kern.tick(z, WURF(8.5, 4.5));
    return JSON.stringify(z);
  };
  assert.equal(lauf(), lauf());
});
