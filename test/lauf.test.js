// Tests für den Spielkern (lange Läufe): ganze Stockwerke mit dem Autopiloten durchlaufen. Eigene Datei, damit sie parallel zu den anderen laufen.
const { test, assert, Kern, zufallsEtage, autopilot } = require("./hilfen.js");

// Läuft höchstens ticksAnzahl Ticks; mit "ende" (Funktion Zustand → wahr/falsch) schon früher, sobald es wahr wird.
function durchlauf(seed, ticksAnzahl, pruefe, ende) {
  let z = zufallsEtage(seed);
  z = { ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 99, herzenMax: 99 })) };
  for (let n = 0; n < ticksAnzahl; n++) {
    const alt = pruefe ? JSON.stringify(z) : null; // nur zum Prüfen nötig (teuer)
    const eingabe = z.phase === "levelup" ? [{ wahl: 0 }] : autopilot(z);
    const neu = Kern.tick(z, eingabe);
    if (pruefe) assert.equal(JSON.stringify(z), alt, `Tick ${n} hat den alten Zustand verändert`);
    z = neu;
    if (ende && ende(z)) break;
  }
  return z;
}

test("Wenn der Spieler das Stockwerk durchläuft, dann werden mit der Zeit alle Räume besucht", () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const z = durchlauf(seed, 20000, false, (s) => s.stockwerk.raeume.every((r) => r.besucht)); // Obergrenze; Abbruch, sobald alle besucht sind
    assert.ok(z.stockwerk.raeume.every((r) => r.besucht), `Seed ${seed}: ${z.stockwerk.raeume.filter((r) => r.besucht).length} von ${z.stockwerk.raeume.length} besucht`);
  }
});

test("Wenn ein langer Lauf mit Raumwechseln zweimal läuft, dann sind die Zustände gleich, JSON-fähig und alte Zustände bleiben unverändert", () => {
  for (const seed of [21, 22, 23]) {
    const a = durchlauf(seed, 6000, true);
    assert.deepStrictEqual(a, durchlauf(seed, 6000));
    assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), a);
    assert.ok(a.stockwerk.raeume.filter((r) => r.besucht).length >= 3, "mehrere Räume besucht");
  }
});
