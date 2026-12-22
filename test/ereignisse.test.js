// Raumereignisse (#104) und fester Lauf (#103): Regeln im Kern.
const test = require("node:test");
const assert = require("node:assert/strict");
const Kern = require("../js/kern.js");

const START = ["####################", "#..................#", "#..................#", "#..S...............T", "#..................#", "#..................#", "#..................#", "####################"];
const RAUM = (mitte = "#.........v........#") => ["####################", "#..................#", "#..................#", "T..................#", mitte, "#..................#", "#..................#", "####################"];
const stockwerk = (ereignis, mitte) => [{ gitter: { x: 0, y: 0 }, kacheln: START }, { gitter: { x: 1, y: 0 }, ereignis, kacheln: RAUM(mitte) }];
const RECHTS = { rechts: true };
// Läuft durch die Tür in den Raum mit dem Ereignis; die Figur ist unverwundbar, damit der Test nicht vom Kampf abhängt
function betreten(ereignis, mitte, optionen = {}) {
  let z = Kern.neuesSpiel(3, { phase: "spiel", stockwerk: stockwerk(ereignis, mitte), ...optionen });
  for (let n = 0; n < 900 && z.stockwerk.aktuell === 0; n++) z = Kern.tick(z, z.spieler.map(() => RECHTS));
  assert.equal(z.stockwerk.aktuell, 1, "im zweiten Raum");
  return { ...z, spieler: z.spieler.map((s) => ({ ...s, unverwundbar: 1e6 })) };
}
const ticks = (z, n, ein = {}) => { for (let k = 0; k < n; k++) z = Kern.tick(z, z.spieler.map(() => ein)); return z; };
// Raum schaffen: alle Gegner besiegt wie nach einem Treffer
function schaffen(z) {
  z = { ...z, ruhe: 0 };
  for (let n = 0; n < 4000 && z.gegner.length > 0; n++) z = Kern.tick({ ...z, spieler: z.spieler.map((s) => ({ ...s, wurfSchaden: 99, abklingzeitWurf: 0, unverwundbar: 1e6 })) }, z.spieler.map(() => ({ ziel: z.gegner[0], werfen: true })));
  return z;
}

test("Wenn viele Stockwerke erzeugt werden, dann hat jedes höchstens ein Ereignis, alle fünf kommen vor, nie im Raum mit Endgegner, Schatz, Kiosk, Treppe oder Start", () => {
  const arten = {};
  for (let seed = 0; seed < 120; seed++) for (const [schule, ebene] of [[0, 1], [0, 0], [1, 2], [2, 1]]) {
    const raeume = Kern.neuesSpiel(seed * 91 + 5, { phase: "spiel", schule, ebene }).stockwerk.raeume, mit = raeume.filter((r) => r.ereignis);
    assert.ok(mit.length <= 1);
    for (const r of mit) {
      arten[r.ereignis.art] = (arten[r.ereignis.art] || 0) + 1;
      assert.ok(["normal", "gegenstand"].includes(r.typ), r.typ);
      assert.ok(!/[BMUF]/.test(r.kacheln.join("")), "kein Endgegner");
    }
  }
  assert.deepEqual(Object.keys(arten).sort(), Object.keys(Kern.EREIGNISSE).sort());
});

test("Wenn das allererste Level beginnt, dann gibt es dort kein Ereignis (Einstieg)", () => {
  for (let seed = 0; seed < 100; seed++) assert.ok(!Kern.neuesSpiel(seed, { phase: "spiel" }).stockwerk.raeume.some((r) => r.ereignis));
});

test("Wenn eine Figur den Raum zum ersten Mal betritt, dann beginnt das Ereignis mit einer Ansage; nach dem Verlassen ist es vorbei", () => {
  let z = betreten({ art: "stromausfall" });
  assert.equal(z.ereignis.art, "stromausfall");
  assert.equal(z.ereignis.stufe, "laeuft");
  assert.equal(z.meldung.text, Kern.ereignisText({ art: "stromausfall" }));
  z = schaffen(z);
  assert.equal(z.ereignis.stufe, "geschafft");
  for (let n = 0; n < 900 && z.stockwerk.aktuell === 1; n++) z = Kern.tick(z, [{ links: z.spieler[0].x > 1 || Math.abs(z.spieler[0].y - 3.5) < 0.2, oben: z.spieler[0].y > 3.6, unten: z.spieler[0].y < 3.4 }]);
  assert.equal(z.stockwerk.aktuell, 0);
  assert.equal(z.ereignis, null);
});

test("Wenn ein Raum mit Ereignis geschafft ist, dann liegt die Belohnung da: Münzen, Truhe (ein Gegenstand) oder Herz, im Koop je Figur", () => {
  const zaehle = (art, typ, anzahl) => {
    const z0 = betreten({ art, ...(art === "vertretung" ? { fach: "sprachen" } : {}) }, undefined, { spielerAnzahl: anzahl });
    const vorher = new Set(z0.gegenstaende.map((d) => d.id));
    const z = schaffen(z0);
    assert.equal(z.ereignis.stufe, "geschafft", art);
    return z.gegenstaende.filter((d) => !vorher.has(d.id) && (typ ? d.typ === typ : d.typ !== "muenze")).length;
  };
  for (const n of [1, 2]) {
    assert.ok(zaehle("stromausfall", "muenze", n) >= Kern.EREIGNISSE.stromausfall.muenzen * n);
    assert.ok(zaehle("hitzefrei", "muenze", n) >= Kern.EREIGNISSE.hitzefrei.muenzen * n);
    assert.ok(zaehle("gewischt", "apfel", n) >= n);
    assert.ok(zaehle("feueralarm", null, n) >= n);
  }
});

test("Wenn beim Feueralarm die Zeit abläuft, dann ist nur die Truhe weg: kein Schaden, der Raum lässt sich weiter schaffen", () => {
  let z = betreten({ art: "feueralarm" });
  const herzen = z.spieler[0].herzen, zeit = z.ereignis.zeit;
  assert.equal(zeit, 1800);
  z = { ...z, ruhe: 0, gegner: z.gegner.map((g) => ({ ...g, leben: 999, x: 17.5, y: 1.5 })) };
  z = ticks(z, zeit + 5);
  assert.equal(z.ereignis.stufe, "verpasst");
  assert.equal(z.spieler[0].herzen, herzen);
  const vorher = z.gegenstaende.length;
  z = schaffen({ ...z, gegner: z.gegner.map((g) => ({ ...g, leben: 1 })) });
  assert.equal(z.gegner.length, 0);
  assert.equal(z.ereignis.stufe, "verpasst");
  assert.ok(!z.raum.tuerenZu, "Türen offen");
  assert.ok(z.gegenstaende.filter((d) => d.typ !== "muenze" && d.typ !== "apfel").length <= vorher + 1);
});

test("Wenn mehr als fünf Gegner im Raum stehen, dann gibt der Feueralarm je weiterem Gegner zwei Sekunden dazu", () => {
  const z = betreten({ art: "feueralarm" }, "#....v.v.v.v.v.v.v.#");
  assert.equal(z.ereignis.zeit, 1800 + 2 * 120);
});

test("Wenn der Boden frisch gewischt ist, dann rutscht die Figur nach dem Loslassen weiter, aber nie durch eine Wand; auf trockenem Boden steht sie", () => {
  const nach = (art) => {
    let z = betreten({ art });
    z = ticks({ ...z, gegner: z.gegner.map((g) => ({ ...g, x: 18, y: 6 })), spieler: z.spieler.map((s) => ({ ...s, x: 6, y: 3.5 })) }, 40, RECHTS);
    const x = z.spieler[0].x;
    return ticks(z, 20).spieler[0].x - x;
  };
  assert.ok(nach("gewischt") > 0.2, "rutscht " + nach("gewischt"));
  assert.ok(Math.abs(nach("stromausfall")) < 0.01);
  let z = betreten({ art: "gewischt" });
  z = ticks({ ...z, spieler: z.spieler.map((s) => ({ ...s, x: 16, y: 2.5 })) }, 200, RECHTS);
  assert.ok(z.spieler[0].x < 19, "vor der Wand");
});

test("Wenn Hitzefrei ist, dann sind Gegner langsamer als sonst", () => {
  const weg = (art) => {
    let z = betreten({ art });
    z = { ...z, ruhe: 0, gegner: z.gegner.map((g) => ({ ...g, x: 15, y: 3.5 })), spieler: z.spieler.map((s) => ({ ...s, x: 3, y: 3.5 })) };
    const id = z.gegner[0].id, n = ticks(z, 90).gegner.find((g) => g.id === id);
    return Math.hypot(n.x - 15, n.y - 3.5);
  };
  const warm = weg("hitzefrei"), kalt = weg("stromausfall");
  assert.ok(kalt > 0.5 && warm < kalt * 0.8, warm + " gegen " + kalt);
});

test("Wenn Vertretungsstunde ist, dann stehen Gegner eines anderen Fachs im Raum und besiegte Gegner bringen anderthalbmal so viel Erfahrung", () => {
  let gesehen = 0;
  for (let seed = 0; seed < 200 && gesehen < 5; seed++) {
    const st = Kern.neuesSpiel(seed, { phase: "spiel", schule: 1, ebene: 1 }).stockwerk, r = st.raeume.find((x) => x.ereignis && x.ereignis.art === "vertretung");
    if (!r) continue;
    gesehen++;
    assert.notEqual(r.ereignis.fach, st.thema);
    assert.ok(Kern.THEMEN[r.ereignis.fach]);
  }
  assert.equal(gesehen, 5);
  const ep = (ereignis) => { const z0 = betreten(ereignis), z = schaffen(z0); return z.spieler[0].erfahrung - z0.spieler[0].erfahrung; };
  assert.ok(Math.abs(ep({ art: "vertretung", fach: "sprachen" }) / ep({ art: "stromausfall" }) - 1.5) < 1e-6);
});

// ===== Fester Lauf (#103) =====
const LAUF = { seed: 4711, art: "eigen", name: "4711" };
const bild = (z) => JSON.stringify([z.stockwerk.thema, z.stockwerk.raeume.map((r) => [r.gitter, r.typ, r.kacheln, r.ereignis])]);
const inhalt = (z) => JSON.stringify([z.gegner.map((g) => [g.typ, g.x, g.y, !!g.elite]), z.gegenstaende.map((d) => [d.typ, d.x, d.y])]);
// Geht durch die erste offene Tür in den Nachbarraum, egal wie viel vorher gewürfelt wurde
function nachbar(z) {
  z = { ...z, gegner: [], raum: { ...z.raum, tuerenZu: false } };
  const k = z.raum.kacheln, tuer = k.flatMap((zeile, j) => [...zeile].map((c, i) => (c === "T" ? { i, j } : null))).filter(Boolean)[0];
  const x = tuer.i === 0 ? 1.5 : tuer.i === k[0].length - 1 ? tuer.i - 0.5 : tuer.i + 0.5, y = tuer.j === 0 ? 1.5 : tuer.j === k.length - 1 ? tuer.j - 0.5 : tuer.j + 0.5;
  const ein = { links: tuer.i === 0, rechts: tuer.i === k[0].length - 1, oben: tuer.j === 0, unten: tuer.j === k.length - 1 }, start = z.stockwerk.aktuell;
  z = { ...z, spieler: z.spieler.map((s) => ({ ...s, x, y })) };
  for (let n = 0; n < 200 && z.stockwerk.aktuell === start; n++) z = Kern.tick(z, [ein]);
  assert.notEqual(z.stockwerk.aktuell, start, "Tür durchquert");
  return z;
}

test("Wenn zwei Personen denselben Seed spielen, dann finden sie dieselben Räume, Gegner und Gegenstände, auch wenn sie verschieden kämpfen und Verschiedenes freigeschaltet haben", () => {
  const a = Kern.neuesSpiel(1, { phase: "spiel", lauf: LAUF }), b = Kern.neuesSpiel(999, { phase: "spiel", lauf: LAUF, freigeschaltet: [Kern.FREISCHALTBAR[0].typ] });
  assert.equal(bild(a), bild(b));
  assert.equal(inhalt(a), inhalt(b));
  const a2 = nachbar(a), b2 = nachbar({ ...ticks(b, 300, { links: true, werfen: true, ziel: { x: 1, y: 1 } }), zufall: 12345 });
  assert.equal(a2.stockwerk.aktuell, b2.stockwerk.aktuell);
  assert.equal(inhalt(a2), inhalt(b2));
});

test("Wenn der Seed ein anderer ist, dann ist auch die Schule eine andere", () => {
  const eine = new Set(Array.from({ length: 20 }, (_, k) => bild(Kern.neuesSpiel(1, { phase: "spiel", lauf: { ...LAUF, seed: k } }))));
  assert.ok(eine.size >= 18);
});

test("Wenn ein fester Lauf endet, dann beginnt der Neustart ihn von vorn; ein Zufallslauf bekommt einen neuen Seed mit höchstens sechs Ziffern", () => {
  const neu = (lauf) => { const z = Kern.neuesSpiel(1, { phase: "spiel", lauf }); return [z, Kern.tick({ ...z, phase: "vorbei", sperre: 0 }, [{ bestaetigen: true }])]; };
  const [a, a2] = neu(LAUF);
  assert.deepEqual(a2.lauf, LAUF);
  assert.equal(bild(a), bild(a2));
  const [z, z2] = neu({ seed: 77, art: "zufall" });
  assert.notEqual(z2.lauf.seed, z.lauf.seed);
  assert.ok(z2.lauf.seed >= 0 && z2.lauf.seed < Kern.LAUF_SEEDS);
  assert.equal(z2.lauf.name, String(z2.lauf.seed));
  assert.equal(bild(z2), bild(Kern.neuesSpiel(5, { phase: "spiel", lauf: { seed: z2.lauf.seed, art: "eigen" } })), "den angezeigten Seed kann man eintippen");
});

test("Wenn der Lauf fehlt (Online-Koop) oder ungültig ist, dann steht keiner im Zustand", () => {
  for (const lauf of [undefined, null, {}, { seed: "7" }, { seed: 1.5 }]) assert.ok(!("lauf" in Kern.neuesSpiel(1, { phase: "spiel", lauf })));
});
