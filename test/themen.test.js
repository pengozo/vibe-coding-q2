// Tests für den Spielkern (themen). Nahtstelle: nur Kern.neuesSpiel und Kern.tick. Gemeinsame Helfer: test/hilfen.js
const { test, assert, Kern, spiel, BESTAETIGEN, stockwerk, mit, SEEDS, TREPPENRAUM, mitTreppe, aufTreppe, gegnerZeichen, mitTestthema } = require("./hilfen.js");

// ===== Stockwerk-Themen (#15) =====
// Kern.THEMEN: Datensätze { name, gegner: { typ: gewicht }, farben: { boden, wand, akzent } }.
// Kern.THEMA_JE_EBENE: Ebene (Index) -> Schlüssel des Themas. Tiefere Ebenen: stärkere Mischung.
const ZEICHEN_VON = { vokabelheft: "v", kopierer: "k", kolben: "w", spitzer: "a" };
test("Wenn ein Stockwerk beginnt, dann hat es das Thema seiner Ebene, mit Namen und Farben, und die drei Ebenen haben verschiedene Themen", () => {
  assert.ok(Object.keys(Kern.THEMEN).length >= 3);
  const schluessel = [0, 1, 2].map((ebene) => Kern.neuesSpiel(7, { phase: "spiel", ebene }).stockwerk.thema);
  assert.deepStrictEqual(schluessel, [0, 1, 2].map((e) => Kern.THEMA_JE_EBENE[e]));
  assert.equal(new Set(schluessel).size, 3);
  for (const k of schluessel) {
    const t = Kern.THEMEN[k];
    assert.ok(t.name.length > 0);
    for (const f of ["boden", "wand", "akzent"]) assert.match(t.farben[f], /^#[0-9a-f]{6}$/i);
    for (const [typ, gewicht] of Object.entries(t.gegner)) assert.ok(Kern.GEGNERTYPEN[typ] && gewicht > 0, typ);
  }
});

test("Wenn ein Raum erzeugt wird, dann stammen seine Gegner nur aus der Gegnerliste des Themas, und jeder Typ des Themas kommt vor", () => {
  for (const ebene of [0, 1, 2]) {
    const erlaubt = Object.keys(Kern.THEMEN[Kern.THEMA_JE_EBENE[ebene]].gegner).map((t) => ZEICHEN_VON[t]);
    const gesehen = new Set();
    for (const seed of SEEDS.slice(0, 100)) {
      for (const c of gegnerZeichen(Kern.neuesSpiel(seed, { phase: "spiel", ebene }))) {
        assert.ok(erlaubt.includes(c), `Ebene ${ebene}, Seed ${seed}: ${c} gehört nicht zum Thema`);
        gesehen.add(c);
      }
    }
    assert.deepStrictEqual([...gesehen].sort(), erlaubt.slice().sort(), "Ebene " + ebene);
  }
});

test("Wenn viele Räume erzeugt werden, dann entsprechen die Anteile der Typen ungefähr den Gewichten des Themas", () => {
  for (const ebene of [0, 1, 2]) {
    const gegner = Kern.THEMEN[Kern.THEMA_JE_EBENE[ebene]].gegner;
    const summe = Object.values(gegner).reduce((a, b) => a + b, 0);
    const zaehler = {};
    let alle = 0;
    for (const seed of SEEDS.slice(0, 100)) {
      for (const c of gegnerZeichen(Kern.neuesSpiel(seed, { phase: "spiel", ebene }))) { zaehler[c] = (zaehler[c] || 0) + 1; alle++; }
    }
    for (const [typ, gewicht] of Object.entries(gegner)) {
      const anteil = (zaehler[ZEICHEN_VON[typ]] || 0) / alle;
      assert.ok(Math.abs(anteil - gewicht / summe) < 0.05, `Ebene ${ebene}, ${typ}: Anteil ${anteil.toFixed(3)}, erwartet ${(gewicht / summe).toFixed(3)}`);
    }
  }
});

test("Wenn alle Themen zusammengenommen werden, dann kommen alle vier Gegnertypen vor", () => {
  const typen = new Set(Object.values(Kern.THEMEN).flatMap((t) => Object.keys(t.gegner)));
  const normale = Object.keys(Kern.GEGNERTYPEN).filter((typ) => !Kern.GEGNERTYPEN[typ].endgegner && !Kern.GEGNERTYPEN[typ].nurHelfer && !Kern.GEGNERTYPEN[typ].dunkel); // Endgegner und ihre Helfer (Zahnrad) stehen in keinem Thema
  assert.deepStrictEqual([...typen].sort(), normale.sort());
});

test("Wenn die Figur tiefer kommt, dann ist die Gegnermischung des Themas stärker (mehr Erfahrung je Gegner im Mittel)", () => {
  const staerke = (ebene) => {
    const g = Kern.THEMEN[Kern.THEMA_JE_EBENE[ebene]].gegner;
    const summe = Object.values(g).reduce((a, b) => a + b, 0);
    return Object.entries(g).reduce((a, [typ, w]) => a + (w / summe) * Kern.GEGNERTYPEN[typ].erfahrung, 0);
  };
  assert.ok(staerke(1) > staerke(2), "Ebene 1 stärker als 2");
  assert.ok(staerke(0) > staerke(1), "Ebene 0 stärker als 1");
});

test("Wenn dieselbe Ebene und derselbe Seed gespielt werden, dann ist das Stockwerk dasselbe", () => {
  for (const seed of SEEDS.slice(0, 20)) {
    const a = Kern.erzeugeStockwerk(seed, 1);
    const b = Kern.erzeugeStockwerk(seed, 1);
    assert.deepStrictEqual(a, b);
  }
});

test("Wenn ein neues Thema nur als Datensatz angelegt und einer Ebene zugeordnet wird, dann bestimmt es dort die Gegner und das Thema", () => {
  mitTestthema({ name: "Test", gegner: { kolben: 1 }, farben: { boden: "#112233", wand: "#445566", akzent: "#778899" } }, () => {
    for (const seed of SEEDS.slice(0, 30)) {
      const z = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 1 });
      assert.equal(z.stockwerk.thema, "testthema");
      const c = gegnerZeichen(z);
      assert.ok(c.length > 0 && c.every((x) => x === "w"), "Seed " + seed);
    }
    assert.equal(Kern.neuesSpiel(5, { phase: "spiel", ebene: 2 }).stockwerk.thema, Kern.THEMA_JE_EBENE[2], "andere Ebenen unberührt");
  });
});

test("Wenn der Generator direkt mit einem Thema aufgerufen wird, dann gilt dieses Thema", () => {
  mitTestthema({ name: "Test", gegner: { spitzer: 1 }, farben: { boden: "#112233", wand: "#445566", akzent: "#778899" } }, () => {
    const { definition } = Kern.erzeugeStockwerk(9, 2, "testthema");
    const c = definition.flatMap((r) => [...r.kacheln.join("")].filter((x) => "vkwa".includes(x)));
    assert.ok(c.length > 0 && c.every((x) => x === "a"));
  });
});

test("Wenn ein festes Stockwerk oder ein einzelner Raum vorgegeben wird, dann gilt das Standardthema", () => {
  assert.equal(Kern.neuesSpiel(1, { stockwerk: Kern.MINI_STOCKWERK }).stockwerk.thema, Kern.STANDARD_THEMA);
  assert.equal(Kern.neuesSpiel(1, { raum: TREPPENRAUM }).stockwerk.thema, Kern.STANDARD_THEMA);
  assert.ok(Kern.THEMEN[Kern.STANDARD_THEMA]);
});

test("Wenn die Figur ein Stockwerk tiefer geht, dann nennt die Meldung Ebene und Thema, und das neue Stockwerk hat dieses Thema", () => {
  const eins = Kern.tick(aufTreppe(mitTreppe(TREPPENRAUM, 2)), [{}]);
  assert.equal(eins.stockwerk.thema, Kern.THEMA_JE_EBENE[1]);
  assert.equal(eins.meldung.text, "1. OG – " + Kern.THEMEN[Kern.THEMA_JE_EBENE[1]].name);
  const null_ = Kern.tick(aufTreppe(mitTreppe(TREPPENRAUM, 1)), [{}]);
  assert.equal(null_.meldung.text, "EG – " + Kern.THEMEN[Kern.THEMA_JE_EBENE[0]].name + " – finde den Ausgang!");
  assert.equal(null_.stockwerk.thema, Kern.THEMA_JE_EBENE[0]);
});

test("Wenn nach dem Run bestätigt wird, dann beginnt der neue Run mit dem Thema des obersten Stockwerks", () => {
  const z0 = Kern.tick(aufTreppe(mitTreppe(TREPPENRAUM, 2)), [{}]);
  const tot = { ...z0, phase: "vorbei", sperre: 0, spieler: z0.spieler.map((s) => ({ ...s, herzen: 0 })) };
  assert.equal(Kern.tick(tot, BESTAETIGEN).stockwerk.thema, Kern.THEMA_JE_EBENE[2]);
});
