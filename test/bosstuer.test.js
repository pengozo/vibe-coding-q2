// Bosstür (#87): Kern.bossSeiten sagt der Anzeige, welche Türen zum Endgegner führen.
const test = require("node:test");
const assert = require("node:assert/strict");
const Kern = require("../js/kern.js");

const D = { N: [0, -1], S: [0, 1], W: [-1, 0], O: [1, 0] };
const spiel = (seed, mehr) => Kern.neuesSpiel(seed, { phase: "spiel", ...mehr });

test("Wenn ein Stockwerk einen Endgegner hat, dann ist genau jede Tür in seinen Raum eine Bosstür", () => {
  let gefunden = 0;
  const seiten = new Set();
  for (let seed = 1; seed <= 200; seed++) {
    const st = spiel(seed, { ebene: 0 }).stockwerk;
    const boss = st.raeume.findIndex((r) => r.typ === "ausgang");
    assert.ok(boss >= 0, "Seed " + seed + ": kein Bossraum");
    st.raeume.forEach((r, nr) => {
      const soll = Kern.tuerSeiten(r.kacheln).filter((s) => r.gitter.x + D[s][0] === st.raeume[boss].gitter.x && r.gitter.y + D[s][1] === st.raeume[boss].gitter.y);
      const ist = Kern.bossSeiten({ ...st, aktuell: nr });
      assert.deepEqual(ist, soll);
      ist.forEach((s) => { gefunden++; seiten.add(s); });
    });
    assert.deepEqual(Kern.bossSeiten({ ...st, aktuell: boss }), [], "im Bossraum selbst gibt es keine Bosstür");
  }
  assert.ok(gefunden >= 200);
  assert.equal(seiten.size, 4, "Bosstüren kommen auf allen vier Seiten vor: " + [...seiten]);
});

test("Wenn ein Stockwerk keinen Endgegner hat, dann gibt es keine Bosstür", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const st = spiel(seed, { ebene: 2 }).stockwerk;
    st.raeume.forEach((r, nr) => assert.deepEqual(Kern.bossSeiten({ ...st, aktuell: nr }), []));
  }
});

test("Wenn es kein Stockwerk gibt, dann stürzt nichts ab", () => {
  assert.deepEqual(Kern.bossSeiten(undefined), []);
});
