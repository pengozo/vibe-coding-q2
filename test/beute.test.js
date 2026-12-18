// #52 Endgegner lassen Gegenstände fallen, selten auch aktive.
// Nahtstelle: Kern.tick (Datensatz: Kern.ENDGEGNER_BEUTE).
const { test, assert, Kern, bossKampf, mitLeben, bis, ohneRuhe, ticks } = require("./hilfen.js");

const B = Kern.ENDGEGNER_BEUTE;
// Die Glocke hat 1 Leben und steht vor der Figur: ein Schlag besiegt sie. Die Helfer verschwinden mit ihr.
function besiegt(seed, aenderung, spieler) {
  let z = ohneRuhe(bossKampf());
  z = { ...z, zufall: seed, ...(aenderung || {}) };
  z = mitLeben({ ...z, spieler: z.spieler.map((s) => ({ ...s, x: 8.5, y: 5.5, ...(spieler || {}) })) }, 1);
  return bis(z, [{ werfen: true, ziel: { x: 16.5, y: 5.5 } }], (s) => s.gegner.length === 0, 200);
}
const beute = (z) => z.gegenstaende.filter((g) => g.typ !== "muenze" && Math.hypot(g.x - 16.5, g.y - 5.5) >= 1);
const SEEDS = Array.from({ length: 120 }, (_, k) => 1000 + k * 7919);

test("Wenn ein Endgegner besiegt wird, dann fallen die Münzen und dazu so viele Gegenstände, wie der Datensatz sagt", () => {
  const anzahlen = new Set();
  for (const seed of SEEDS) {
    const z = besiegt(seed);
    assert.equal(z.gegner.length, 0, "Seed " + seed);
    assert.ok(z.gegenstaende.some((g) => (g.typ === "muenze" && g.wert === Kern.KIOSK.muenzen.endgegner.wert) || g.typ === "apfel"), "Münzen bleiben, Seed " + seed + " " + JSON.stringify(z.gegenstaende));
    const n = beute(z).length;
    assert.ok(n >= B.anzahl[0] && n <= B.anzahl[1] + 1, "Anzahl " + n); // +1: die Chance auf ein seltenes Fundstück oder einen Apfel wie bei jedem Gegner
    anzahlen.add(n);
  }
  assert.ok(anzahlen.has(B.anzahl[0]) && anzahlen.has(B.anzahl[1]), "beide Anzahlen kommen vor: " + [...anzahlen]);
});

test("Wenn ein Endgegner besiegt wird, dann liegen die Gegenstände auf freien Bodenkacheln nahe der Glocke, erreichbar und nicht aufeinander", () => {
  for (const seed of SEEDS) {
    const z = besiegt(seed);
    const orte = new Set();
    for (const g of beute(z)) {
      const zeichen = z.raum.kacheln[Math.floor(g.y)][Math.floor(g.x)];
      assert.ok(".SBM".includes(zeichen), "Kachel " + zeichen + " Seed " + seed);
      assert.ok(Math.hypot(g.x - 16.5, g.y - 5.5) <= B.radius + 1e-9, "nah genug");
      assert.ok(Math.floor(g.x) < 18 || Math.abs(Math.floor(g.y) - 5) > 1, "nicht neben der Ausgangstür");
      const ort = Math.floor(g.x) + "," + Math.floor(g.y);
      if (g.typ !== "muenze") { assert.ok(!orte.has(ort), "eine Kachel nur einmal"); orte.add(ort); }
    }
  }
});

test("Wenn die Gegenstände gefallen sind, dann bleiben sie liegen, bis jemand sie aufhebt (auch wenn die Tür schon offen ist)", () => {
  const z = ticks(besiegt(5), [{}], 30);
  assert.equal(z.raum.tuerenZu, false);
  assert.ok(beute(z).length >= B.anzahl[0]);
});

test("Wenn die Chance für Aktive im Datensatz groß genug ist, dann ist es meist ein aktiver Gegenstand, den keine lebende Figur trägt; sonst ein Gegenstand aus dem normalen Pool", () => {
  let aktiv = 0, gesamt = 0;
  for (const seed of SEEDS) {
    const z = besiegt(seed, null, { aktiv: "stoppuhr", ladung: 0 });
    for (const g of beute(z)) {
      gesamt++;
      if (Kern.AKTIVE[g.typ]) { aktiv++; assert.ok(g.typ !== "stoppuhr" || z.spieler[0].aktiv !== "stoppuhr", "nicht den, den die Figur trägt (liegt er da, hat die Figur ihn eben getauscht)"); }
      else assert.ok(Kern.GEGENSTAENDE[g.typ] || Kern.SELTENE[g.typ], "normaler Pool: " + g.typ);
    }
  }
  const anteil = aktiv / SEEDS.length;
  assert.ok(anteil > B.aktivChance * 0.5 && anteil < B.aktivChance * 1.8, "Anteil der Läufe mit aktivem Gegenstand " + anteil);
  assert.ok(B.aktivChance >= 0.2 && B.aktivChance <= 0.25);
});

test("Wenn die Figur einen Gegenstand schon voll ausgebaut hat oder voll bei Kräften ist, dann fällt er nicht (nur was wirkt)", () => {
  const voll = {};
  for (const [t, d] of Object.entries(Kern.GEGENSTAENDE)) if (d.maxStufe !== null) voll[t] = d.maxStufe;
  for (const seed of SEEDS) {
    const z = besiegt(seed, null, { gesammelt: voll, herzen: 3, herzenMax: 3 });
    for (const g of beute(z)) if (Kern.GEGENSTAENDE[g.typ]) assert.ok(Kern.GEGENSTAENDE[g.typ].maxStufe === null || !voll[g.typ], g.typ + " wirkt nicht mehr");
  }
});

test("Wenn die Beute fällt, dann sind Zufallsstand und Münzen genau dieselben wie ohne Beute (eigenes Salz, übrige Ziehungen unverändert)", () => {
  const alt = B.anzahl.slice();
  try {
    for (const seed of SEEDS.slice(0, 40)) {
      const mit = besiegt(seed);
      B.anzahl[0] = 0; B.anzahl[1] = 0; // ohne Beute
      const ohne = besiegt(seed);
      B.anzahl[0] = alt[0]; B.anzahl[1] = alt[1];
      assert.equal(beute(ohne).length, 0, "ohne Beute liegt nichts daneben");
      assert.ok(beute(mit).length >= 1);
      assert.equal(mit.zufall, ohne.zufall, "Zufallsstand Seed " + seed);
      const nahe = (z) => z.gegenstaende.filter((g) => Math.hypot(g.x - 16.5, g.y - 5.5) < 0.5);
      assert.deepEqual(nahe(mit).map(({ id, ...r }) => r), nahe(ohne).map(({ id, ...r }) => r), "Münze/Apfel am Ort der Glocke");
    }
  } finally { B.anzahl[0] = alt[0]; B.anzahl[1] = alt[1]; }
});

test("Wenn zwei Figuren spielen, dann ist die Beute deterministisch (zweimal derselbe Zustand)", () => {
  const zwei = (z) => ({ ...z, spieler: [z.spieler[0], { ...z.spieler[0], x: 8.5, y: 7.5 }] });
  const lauf = (seed) => { const z = zwei(ohneRuhe(bossKampf())); return bis(mitLeben({ ...z, zufall: seed }, 1), [{ werfen: true, ziel: { x: 16.5, y: 5.5 } }, {}], (s) => s.gegner.length === 0, 200); };
  assert.deepEqual(lauf(31), lauf(31));
  assert.ok(beute(lauf(31)).length >= 1);
});

test("Wenn der Endgegner besiegt ist und die Figur zur Tür geht, dann liegt die Beute noch im Raum, bis sie aufgehoben wird (kein Ebenenwechsel nimmt sie vorher weg)", () => {
  const z = besiegt(9);
  const ids = beute(z).map((g) => g.id);
  assert.ok(ids.length >= 1);
  assert.equal(z.raum.tuerenZu, false);
  const spaeter = ticks(z, [{}], 40);
  assert.deepEqual(beute(spaeter).map((g) => g.id), ids, "alles liegt noch da");
});
