// Tests für das Mathe-Finale (#97): nach Schule 3 ein letztes, kurzes Level mit einem Stockwerk (EG, Thema „Funktionen“) und dem Funktionator; der Sieg kommt danach.
// Nahtstelle: Kern.neuesSpiel und Kern.tick, dazu die Datensätze SCHULEN, THEMEN, BEDINGUNGEN und Bilder.UMGEBUNG.
const { test, assert, Kern, RECHTS, SEEDS, bossBesiegt } = require("./hilfen.js");
const Bilder = require("../js/bilder.js");
const Musik = require("../js/musik.js");

const FINALE = Kern.SCHULEN.length - 1;
const AUSGANGSRAUM = (() => {
  const z = Array.from({ length: 12 }, (_, j) => (j === 0 || j === 11 ? "#".repeat(20) : "#" + ".".repeat(18) + "#")).map((s) => s.split(""));
  z[5][3] = "S"; z[5][19] = "X";
  return z.map((s) => s.join(""));
})();
const amAusgang = (schule) => ({ ...Kern.neuesSpiel(1, { phase: "spiel", ebene: 0, schule, raum: AUSGANGSRAUM }), ruhe: 0 });
const geh = (z) => { let n = z; for (let t = 0; t < 400 && n.phase === "spiel" && n.schule === z.schule; t++) n = Kern.tick(n, RECHTS); return n; };
const bossraum = (seed) => Kern.neuesSpiel(seed, { phase: "spiel", schule: FINALE, ebene: 0 }).stockwerk.raeume.find((r) => r.typ === "ausgang");

test("Wenn die Schulen gelesen werden, dann ist die letzte das Mathe-Finale: ein Stockwerk (EG), Thema Funktionen, Endgegner Funktionator, mindestens so schwer wie Schule 3", () => {
  const s3 = Kern.SCHULEN[FINALE - 1], f = Kern.SCHULEN[FINALE];
  assert.equal(Kern.SCHULEN.length, 4);
  assert.equal(s3.endgegner, "turmuhr");
  assert.equal(f.name, "Mathe-Finale");
  assert.equal(f.endgegner, "funktionator");
  assert.equal(f.ersteEbene, 0, "nur das Erdgeschoss");
  assert.ok(f.themen.every((t) => t === "funktionen"));
  for (const k of ["leben", "tempo", "gegnerPlus", "endgegnerLeben"]) assert.ok(f.faktoren[k] >= s3.faktoren[k], k);
  assert.ok(f.eliteAnteil >= s3.eliteAnteil);
});

test("Wenn das Thema Funktionen gelesen wird, dann hat es eigene Farben und nur bekannte, normale Gegner (keine Helfer des Funktionators)", () => {
  const t = Kern.THEMEN.funktionen;
  assert.equal(t.name, "Funktionen");
  for (const [k, a] of Object.entries(Kern.THEMEN)) if (k !== "funktionen") assert.notEqual(t.farben.boden, a.farben.boden, k);
  for (const [typ, g] of Object.entries(t.gegner)) assert.ok(Kern.GEGNERTYPEN[typ] && !Kern.GEGNERTYPEN[typ].nurHelfer && !Kern.GEGNERTYPEN[typ].endgegner && g > 0, typ);
  const u = Bilder.UMGEBUNG.funktionen;
  assert.ok(u && u.boden.length && u.wand.length && u.wanddeko.length && u.randdeko.length, "Umgebung (Boden, Wand, Deko)");
});

test("Wenn die Figur das EG von Schule 3 verlässt, dann beginnt das Mathe-Finale im EG (Meldung nennt es), nicht der Sieg", () => {
  const n = geh(amAusgang(FINALE - 1));
  assert.equal(n.phase, "spiel");
  assert.equal(n.schule, FINALE);
  assert.equal(n.ebene, 0);
  assert.equal(n.stockwerk.thema, "funktionen");
  assert.match(n.meldung.text, /Mathe-Finale/);
  assert.ok(n.stockwerk.raeume.some((r) => r.typ === "ausgang"), "das EG hat den Ausgangsraum mit dem Boss");
  assert.ok(!n.stockwerk.raeume.some((r) => r.kacheln.join("").includes("t")), "keine Treppe");
});

test("Wenn der Funktionator besiegt ist und die Figur durch den Ausgang des Finales geht, dann ist der Run gewonnen", () => {
  let z = bossBesiegt();
  assert.equal(z.schule, FINALE);
  for (let t = 0; t < 400 && z.phase === "spiel"; t++) z = Kern.tick(z, RECHTS);
  assert.equal(z.phase, "sieg");
});

test("Wenn das Finale für viele Seeds erzeugt wird, dann ist der Bossraum ein leeres Rechteck ohne Tür oben, der Ausgang nicht oben und der Funktionator oben auf seiner Bahn", () => {
  const F = Kern.FUNKTIONATOR;
  for (const seed of SEEDS.slice(0, 60)) {
    const r = bossraum(seed);
    assert.ok(r, "Bossraum " + seed);
    const k = r.kacheln;
    assert.ok(!k[0].includes("T") && !k[0].includes("X"), "oben keine Tür, kein Ausgang: " + seed + "\n" + k.join("\n"));
    assert.equal(k.join("").split("F").length - 1, 1, "genau ein Funktionator");
    const j = k.findIndex((z) => z.includes("F"));
    assert.equal(j, F.bahnY, "auf der Bahn");
    for (let y = 1; y < k.length - 1; y++) for (let x = 1; x < k[0].length - 1; x++) assert.ok(!"#o".includes(k[y][x]), "frei bei " + x + "," + y + " (Seed " + seed + ")");
    assert.ok(k.join("").includes("X"), "Ausgang");
  }
});

test("Wenn der Funktionator im Finale steht, dann hat er die Leben der Schule (mal endgegnerLeben, im Koop mal koopFaktor), und Glocke, Ballmaschine und Turmuhr bleiben in ihren Schulen", () => {
  const raum = bossraum(SEEDS[0]).kacheln.map((z, j) => (j === 9 ? z.slice(0, 3) + "S" + z.slice(4) : z)); // mit Startfeld, damit neuesSpiel den Raum nimmt
  const boss = (n) => Kern.neuesSpiel(1, { phase: "spiel", schule: FINALE, ebene: 0, raum, spielerAnzahl: n }).gegner.find((g) => g.typ === "funktionator");
  const einzeln = boss(1), koop = boss(2);
  assert.equal(einzeln.leben, Math.ceil(Kern.GEGNERTYPEN.funktionator.leben * Kern.SCHULEN[FINALE].faktoren.endgegnerLeben));
  assert.ok(koop.leben > einzeln.leben, "Koop: mehr Leben");
  assert.deepEqual(Kern.SCHULEN.slice(0, 3).map((s) => s.endgegner), ["schulglocke", "ballmaschine", "turmuhr"]);
});

test("Wenn ein ausweichender Bot im erzeugten Bossraum des Finales kämpft, dann gewinnt er (voll ausgebaut, 1 und 2 Figuren)", () => {
  const { kampf } = require("../werkzeuge/funktionator_messung.js");
  for (const [seed, anzahl] of [[SEEDS[0], 1], [SEEDS[1], 2]]) {
    const r = bossraum(seed);
    const raum = r.kacheln.map((z) => z.replace(/[TX]/g, "#")); // im Kampf sind alle Türen zu
    const e = kampf(seed, anzahl, "voll", 8, raum, 40); // mit genug Herzen: geprüft wird, dass der Kampf im erzeugten Raum zu gewinnen ist
    assert.ok(e.sieg, "Seed " + seed + ": " + JSON.stringify(e));
  }
});

test("Wenn das Finale erreicht ist, dann gilt „Schaffe Schule 3“; beim Sieg auch „Gewinne einen Run“", () => {
  const b = Kern.BEDINGUNGEN;
  assert.ok(!b.schule3.erfuellt(amAusgang(FINALE - 1)));
  assert.ok(b.schule3.erfuellt(amAusgang(FINALE)));
  assert.ok(!b.sieg.erfuellt(amAusgang(FINALE)));
  assert.ok(b.sieg.erfuellt({ ...amAusgang(FINALE), phase: "sieg" }));
});

test("Wenn im Finale kein Boss kämpft, dann spielt Musik (die Schleife der letzten Schule)", () => {
  assert.ok(Musik.stueckFuer(Kern.neuesSpiel(1, { phase: "spiel", schule: FINALE, ebene: 0 })));
});

test("Wenn zwei Finale denselben Seed haben, dann sind sie gleich", () => {
  assert.deepStrictEqual(Kern.neuesSpiel(7, { phase: "spiel", schule: FINALE, ebene: 0 }), Kern.neuesSpiel(7, { phase: "spiel", schule: FINALE, ebene: 0 }));
});

test("Wenn das Finale im Easy Mode gespielt wird, dann hat der Funktionator weniger Leben, ruft weniger Helfer, seine Laser und die Explosion kosten weniger, und die Baby-Deko lässt den oberen Teil des Bossraums frei", () => {
  const raum = bossraum(SEEDS[2]).kacheln.map((z, j) => (j === 9 ? z.slice(0, 3) + "S" + z.slice(4) : z));
  const kampf = (modus) => ({ ...Kern.neuesSpiel(1, { phase: "spiel", schule: FINALE, ebene: 0, raum, modus }), ruhe: 0 });
  const boss = (z) => z.gegner.find((g) => g.typ === "funktionator");
  assert.ok(boss(kampf("easy")).leben < boss(kampf("normal")).leben);
  // Helfer in Phase 2: Höchstzahl
  const helfer = (modus) => {
    let z = kampf(modus), hoechst = 0;
    z = { ...z, gegner: z.gegner.map((g) => (g.typ === "funktionator" ? { ...g, phase: "teleport", leben: Math.round((g.lebenMax || g.leben) * 0.5), schutz: 0, angriff: null } : g)) };
    for (let t = 0; t < 5000; t++) {
      z = Kern.tick(z, [{}]);
      z = { ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 99 })) };
      hoechst = Math.max(hoechst, z.gegner.filter((g) => g.typ === "plus" || g.typ === "geteilt").length);
    }
    return hoechst;
  };
  assert.ok(helfer("easy") < helfer("normal"), "weniger Helfer");
  // Explosion: halber Schaden (Herzen vorher/nachher bei einem Treffer)
  const knall = (modus) => {
    let z = kampf(modus);
    const s = z.spieler[0];
    z = { ...z, gegner: z.gegner.map((g) => (g.typ === "funktionator" ? { ...g, phase: "endspurt", x: 10, y: 6, ringWinkel: 0, schutz: 0, angriff: { stufe: "laser", ticks: 80, nr: 0, f: { art: "gerade", m: 0, b: 3 }, flaeche: true, knall: 20, winkel: 0 } } : g)),
      spieler: [{ ...s, x: 4.5, y: 4.5, unverwundbar: 0 }] };
    const n = Kern.tick(z, [{}]);
    return s.herzen - n.spieler[0].herzen;
  };
  assert.ok(knall("normal") > 0 && knall("easy") < knall("normal"), "Explosion: " + knall("normal") + " / " + knall("easy"));
  const plan = Bilder.babyDekoPlan(7, bossraum(SEEDS[2]).kacheln, [], []);
  assert.equal(plan.wand.length, 0);
  assert.ok(plan.rand.every((p) => p.j > 5), JSON.stringify(plan.rand));
});

test("Wenn eine Figur schon einen Grafikrechner hat, dann bleibt ein zweiter für die Mitspieler liegen (wie „ein Schatz je Figur“); er ist kein Schatz und zählt nicht als Podest", () => {
  let z = { ...Kern.neuesSpiel(1, { phase: "spiel", raum: Kern.FUNKTIONATOR_RAUM, spielerAnzahl: 2 }), ruhe: 0, gegner: [] };
  z = { ...z, spieler: [{ ...z.spieler[0], x: 5.5, y: 8.5 }, { ...z.spieler[1], x: 15.5, y: 9.5 }],
    gegenstaende: [{ id: 1, typ: "grafikrechner", x: 5.5, y: 8.5 }, { id: 2, typ: "grafikrechner", x: 6.5, y: 8.5 }], naechsteGegenstandId: 3 };
  for (let t = 0; t < 40; t++) z = Kern.tick(z, [{ rechts: true }, {}]);
  assert.equal(z.spieler[0].gesammelt.grafikrechner, 1);
  assert.equal(z.gegenstaende.filter((g) => g.typ === "grafikrechner").length, 1, "der zweite bleibt liegen");
  assert.ok(!Kern.SCHAETZE.grafikrechner && !z.spieler[0].podest);
});
