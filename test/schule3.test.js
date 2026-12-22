// Tests für Schule 3 (#74). Nahtstelle: Kern.neuesSpiel und Kern.tick (plus die Datensätze Kern.SCHULEN, THEMEN, BEDINGUNGEN) und Bilder/Musik/Meldung als reine Datensätze.
const { test, assert, Kern, RECHTS, SEEDS, bossBesiegt } = require("./hilfen.js");
const Musik = require("../js/musik.js");
const Bilder = require("../js/bilder.js");
const Meldung = require("../js/meldung.js");

const NEUE = ["musik", "chemie", "bibliothek"];
const AUSGANGSRAUM = (() => {
  const z = Array.from({ length: 12 }, (_, j) => (j === 0 || j === 11 ? "#".repeat(20) : "#" + ".".repeat(18) + "#")).map((s) => s.split(""));
  z[5][3] = "S"; z[5][19] = "X";
  return z.map((s) => s.join(""));
})();
const amAusgang = (schule) => ({ ...Kern.neuesSpiel(1, { phase: "spiel", ebene: 0, schule, raum: AUSGANGSRAUM }), ruhe: 0 });
const geh = (z) => { let n = z; for (let t = 0; t < 400 && n.phase === "spiel" && n.schule === z.schule; t++) n = Kern.tick(n, RECHTS); return n; };

test("Wenn die Schulen beschrieben werden, dann ist Schule 3 die letzte Schule vor dem Mathe-Finale (#97), schwerer als Schule 2, mit Musik, Chemie, Bibliothek", () => {
  const [, s2, s3] = Kern.SCHULEN;
  assert.equal(Kern.SCHULEN.length, 4);
  assert.equal(Kern.SCHULEN[3].name, "Mathe-Finale");
  assert.equal(s3.name, "Schule 3");
  assert.deepStrictEqual(s3.themen, NEUE);
  for (const k of ["leben", "tempo", "gegnerPlus", "endgegnerLeben"]) assert.ok(s3.faktoren[k] > s2.faktoren[k], k);
  assert.ok(s3.eliteAnteil > s2.eliteAnteil);
  assert.ok(Kern.GEGNERTYPEN[s3.endgegner].endgegner, "Endgegner (seit #76 die Turmuhr)");
});

test("Wenn die Ballmaschine besiegt ist und die Figur durch den Ausgang geht, dann beginnt Schule 3 und nicht der Sieg (HUD: Schule 3 · 2. OG – …)", () => {
  const z = geh(amAusgang(1));
  assert.equal(z.phase, "spiel");
  assert.equal(z.schule, 2);
  assert.equal(z.ebene, 2);
  assert.ok(z.meldung.text.startsWith("Schule 3 – "));
  assert.equal(Kern.ortText(z), "Schule 3 · 2. OG – " + Kern.THEMEN[z.stockwerk.thema].name);
});

test("Wenn ein Stockwerk in Schule 3 erzeugt wird, dann hat es das Thema seiner Ebene (Musik, Chemie oder Bibliothek)", () => {
  for (const seed of SEEDS.slice(0, 10)) for (const ebene of [0, 1, 2]) {
    const t = Kern.neuesSpiel(seed, { phase: "spiel", ebene, schule: 2 }).stockwerk.thema;
    assert.ok(NEUE.includes(t), t);
    assert.equal(t, NEUE[ebene]);
  }
});

test("Wenn die Themen der Schule 3 gezeichnet werden, dann haben sie eigene Namen und Farben, die sich von allen anderen Themen unterscheiden", () => {
  const andere = Object.keys(Kern.THEMEN).filter((k) => !NEUE.includes(k));
  for (const k of NEUE) {
    const t = Kern.THEMEN[k];
    assert.ok(t.name.length > 0);
    for (const f of ["boden", "wand", "akzent"]) assert.match(t.farben[f], /^#[0-9a-f]{6}$/i);
    for (const a of andere) assert.notEqual(t.farben.boden, Kern.THEMEN[a].farben.boden, k + " gegen " + a);
    for (const [typ, g] of Object.entries(t.gegner)) assert.ok(Kern.GEGNERTYPEN[typ] && g > 0, typ);
  }
});

test("Wenn die Figur das EG von Schule 3 verlässt, dann beginnt das Mathe-Finale (#97); erst dessen Ausgang ist der Sieg (Schulschluss!)", () => {
  let z = { ...bossBesiegt(), schule: 2 };
  for (let t = 0; t < 400 && z.phase === "spiel" && z.schule === 2; t++) z = Kern.tick(z, RECHTS);
  assert.equal(z.phase, "spiel");
  assert.equal(z.schule, 3);
  z = bossBesiegt();
  assert.equal(z.schule, 3);
  for (let t = 0; t < 400 && z.phase === "spiel"; t++) z = Kern.tick(z, RECHTS);
  assert.equal(z.phase, "sieg");
});

test("Wenn Schule 3 erreicht ist, dann gilt \"Schaffe Schule 2\" (nicht erst beim Sieg), und \"Schaffe Schule 3\" erst im Mathe-Finale (#97) oder beim Sieg", () => {
  const sieg = { ...amAusgang(2), phase: "sieg" };
  const b = Kern.BEDINGUNGEN;
  assert.ok(!b.schule2.erfuellt(amAusgang(1)));
  assert.ok(b.schule2.erfuellt(amAusgang(2)));
  assert.ok(b.schule2.erfuellt(sieg), "ältere Siege gelten weiter");
  assert.ok(!b.schule3.erfuellt(amAusgang(2)));
  assert.ok(b.schule3.erfuellt(amAusgang(3)));
  assert.ok(b.schule3.erfuellt(sieg));
  assert.equal(b.schule3.text(), "Schaffe Schule 3");
  assert.ok(geh(amAusgang(1)).neuFreigeschaltet.includes("schulranzen"), "Schulranzen beim Erreichen von Schule 3");
});

test("Wenn Schule 3 erreicht ist, dann spielt eine eigene Schleife \"schule3\", die in der Liste der Töne steht", () => {
  assert.equal(Musik.stueckFuer(Kern.neuesSpiel(1, { phase: "spiel", schule: 2 })), "schule3");
  assert.ok(Musik.STUECKE.includes("schule3"));
});

test("Wenn Bilder für die neuen Themen fehlen, dann stehen sie in der Liste \"Mehr Abwechslung gewünscht\"", () => {
  for (const k of NEUE) {
    const u = Bilder.UMGEBUNG[k];
    assert.ok(u && u.boden.length && u.wand.length && u.wanddeko.length && u.randdeko.length, k);
  }
  const pfade = Bilder.umgebungEintraege(Bilder.UMGEBUNG).map((e) => e.pfad);
  for (const k of NEUE) assert.ok(pfade.includes("kacheln/boden-" + k + "-0.png") && pfade.includes("kacheln/wand-" + k + "-0.png"), k);
  const eintraege = Bilder.umgebungEintraege(Bilder.UMGEBUNG), da = {};
  eintraege.forEach((e) => { da[e.pfad] = false; });
  const fehlend = Meldung.abwechslung(eintraege, da);
  for (const k of NEUE) assert.ok(fehlend.some((e) => e.pfad.includes("boden-" + k)), k);
});

test("Wenn zwei Läufe in Schule 3 denselben Seed haben, dann sind sie gleich", () => {
  const a = Kern.neuesSpiel(7, { phase: "spiel", schule: 2 }), b = Kern.neuesSpiel(7, { phase: "spiel", schule: 2 });
  assert.deepStrictEqual(a, b);
});
