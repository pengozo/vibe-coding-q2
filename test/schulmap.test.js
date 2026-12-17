const test = require("node:test");
const assert = require("node:assert/strict");
const Schulmap = require("../js/schulmap.js");

const gegen = { links: "rechts", rechts: "links", oben: "unten", unten: "oben" };
function gehe(z, seite) {
  const alt = z.ort;
  for (let i = 0; i < 180 && z.ort === alt; i++) z = Schulmap.tick(z, { [seite]: true });
  assert.equal(z.ort, z.plan.raeume[alt].tueren[seite]);
  return z;
}
function zurMitte(z) {
  for (let i = 0; i < 100; i++) {
    const { x, y } = z.lauf.spieler[0];
    if (Math.abs(x - 7.5) < .05 && Math.abs(y - 5.5) < .05) return z;
    z = Schulmap.tick(z, { links: x > 7.55, rechts: x < 7.45, oben: y > 5.55, unten: y < 5.45 });
  }
  throw Error("Raummitte nicht erreicht");
}
test("Wenn der Seed gleich ist, dann ist die Schulmap reproduzierbar", () => {
  assert.deepEqual(Schulmap.beginne(7), Schulmap.beginne(7));
  assert.notDeepEqual(Schulmap.beginne(7).plan, Schulmap.beginne(8).plan);
});
test("Wenn die Figur durch eine Tür und zurück läuft, dann sind beide Räume besucht", () => {
  const z = Schulmap.beginne(42);
  const seite = Object.keys(z.plan.raeume[z.ort].tueren)[0];
  const ende = gehe(gehe(z, seite), gegen[seite]);
  assert.equal(ende.ort, z.ort);
  assert.equal(Object.keys(ende.besucht).length, 2);
  assert.equal(Object.keys(z.besucht).length, 1);
});
test("Wenn die Figur pausiert, dann bewegt sie sich erst nach erneutem Esc", () => {
  const z = Schulmap.tick(Schulmap.beginne(1), { pause: true });
  assert.deepEqual(Schulmap.tick(z, { rechts: true }), z);
  assert.equal(Schulmap.tick(z, { pause: true }).lauf.phase, "spiel");
});
test("Wenn man den Zielraum jedes Stockwerks ansteuert, dann erreicht man den Ausgang", () => {
  for (let seed = 0; seed < 40; seed++) {
    let z = Schulmap.beginne(seed);
    for (let ebene = 0; ebene < 3; ebene++) {
      assert.equal(z.ebene, ebene);
      const wege = new Map([[z.ort, []]]);
      for (const [feld, weg] of wege) {
        for (const [seite, ziel] of Object.entries(z.plan.raeume[feld].tueren)) {
          assert.equal(z.plan.raeume[ziel].tueren[gegen[seite]], feld);
          if (!wege.has(ziel)) wege.set(ziel, [...weg, seite]);
        }
      }
      assert.equal(wege.size, 5);
      const route = wege.get(z.plan.ziel);
      for (const seite of route) {
        // Beim Betreten von oben liegt die Treppe schon vor der Raummitte.
        z = gehe(z, seite);
        if (z.ort !== z.plan.ziel || seite !== "unten") z = zurMitte(z);
      }
      const vonOben = route.at(-1) === "unten";
      for (let i = 0; i < 60 && z.ebene === ebene && !z.fertig; i++) {
        z = Schulmap.tick(z, { oben: !vonOben, unten: vonOben });
      }
    }
    assert.equal(z.fertig, true);
  }
});
