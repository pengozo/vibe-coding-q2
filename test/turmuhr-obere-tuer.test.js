// Fehler aus dem Spiel: Hat der Raum der Turmuhr eine obere Tür, stand die Figur beim Hereinkommen unsichtbar hinter der Uhr.
const test = require("node:test");
const assert = require("node:assert/strict");
const Kern = require("../js/kern.js");
const D = { N: [0, -1], S: [0, 1], W: [-1, 0], O: [1, 0] };

test("Wenn man durch die obere Tür zur Turmuhr kommt, dann steht jede Figur sichtbar vor der Uhr auf freiem Boden", () => {
  let gefunden = 0;
  for (let seed = 1; seed <= 200 && gefunden < 25; seed++) for (const spielerAnzahl of [1, 2, 4]) {
    const z = Kern.neuesSpiel(seed, { phase: "spiel", schule: 2, ebene: 0, spielerAnzahl });
    const r = z.stockwerk.raeume, boss = r.findIndex((x) => x.typ === "ausgang");
    if (!Kern.tuerSeiten(r[boss].kacheln).includes("N")) continue;
    const g = r[boss].gitter, davor = r.findIndex((x) => x.gitter.x === g.x + D.N[0] && x.gitter.y === g.y + D.N[1]);
    if (davor < 0) continue;
    // Figur in die untere (offene) Tür des Raums darüber stellen, dieser ist leer
    const k = r[davor].kacheln, raum = { breite: k[0].length, hoehe: k.length, kacheln: k, tuerenZu: false };
    const ort = { x: Math.floor(raum.breite / 2) + 0.5, y: raum.hoehe - 0.5 };
    const vorher = { ...z, raum, gegner: [], gegenstaende: [], stockwerk: { ...z.stockwerk, aktuell: davor }, spieler: z.spieler.map((s) => ({ ...s, ...ort })) };
    const n = Kern.tick(vorher, z.spieler.map(() => ({})));
    assert.equal(n.stockwerk.aktuell, boss, "Seed " + seed + ": Raumwechsel");
    const uhr = n.gegner.find((e) => e.typ === "turmuhr");
    assert.ok(uhr);
    assert.equal(uhr.leben, spielerAnzahl === 1 ? 760 : 760 * 1.25 * spielerAnzahl, "Leben je Figur 1,25-fach (#90)");
    assert.equal(n.spieler.length, spielerAnzahl);
    for (const s of n.spieler) {
      assert.ok(Math.hypot(s.x - uhr.x, s.y - uhr.y) >= 2.5, "Seed " + seed + ": Abstand " + Math.hypot(s.x - uhr.x, s.y - uhr.y));
      assert.ok(".S".includes(n.raum.kacheln[Math.floor(s.y)][Math.floor(s.x)]), "freier Boden");
    }
    gefunden++;
  }
  assert.ok(gefunden >= 10, "genug Räume mit oberer Tür: " + gefunden);
});
