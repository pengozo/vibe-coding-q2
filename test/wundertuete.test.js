// Wundertüte (#59) gegen alle aktiven Gegenstände: Zieht die Tüte einen Effekt, muss er genauso wirken, als hätte die Figur ihn selbst ausgelöst
// (in Welle 1 stürzte ein Effekt ab, weil "wundertuete" statt des gezogenen Typs weitergereicht wurde).
// Erzwungene Ziehung: alle anderen Schlüssel von AKTIVE werden für den Test unsichtbar (nicht aufzählbar, aber weiter lesbar), so zieht die Tüte genau den einen.
// Nahtstelle: Kern.tick (Zustand + Eingabe gibt neuen Zustand), Datensatz Kern.AKTIVE.
const { test, assert, Kern, ticks, bossKampf } = require("./hilfen.js");

const A = Kern.AKTIVE;
const RAUM = ["################", "#..............#", "#.S............#", "#..............#", "#..............#", "################"]; // Figur bei (2.5, 2.5)
const heft = (id, x, y) => ({ id, typ: "vokabelheft", x, y, leben: 500, blinken: 0, aufmerksam: 99999 });
const schuss = (x, y) => ({ x, y, vx: -0.05, vy: 0, radius: 0.15, schaden: 1, von: "gegner" });
const AUSLOESEN = [{ aktiv: true, ziel: { x: 8.5, y: 2.5 } }];

function imRaum(typ) {
  const z = Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel" });
  const s = { ...z.spieler[0], herzen: 3, herzenMax: 5, aktiv: typ, ladung: A[typ].ladung };
  return { ...z, ruhe: 0, spieler: [s], gegner: [heft(1, 4.5, 2.5), heft(2, 6.5, 3.5)], geschosse: [schuss(9.5, 2.5)], raum: { ...z.raum, tuerenZu: true } };
}
function imBoss(typ) {
  const b = bossKampf(3);
  return { ...b, ruhe: 0, spieler: [{ ...b.spieler[0], x: 12.5, y: 5.5, aktiv: typ, ladung: A[typ].ladung }] };
}

// Nur `typ` (und die Tüte selbst) bleiben aufzählbar, solange `f` läuft.
function nurZiehbar(typ, f) {
  const andere = Object.keys(A).filter((k) => k !== typ && k !== "wundertuete");
  for (const k of andere) Object.defineProperty(A, k, { enumerable: false });
  try { return f(); } finally { for (const k of andere) Object.defineProperty(A, k, { enumerable: true }); }
}

// Felder, in denen sich Tüte und eigener Gegenstand legitim unterscheiden (welcher Gegenstand, seine Ladung, die Anzeige).
const ohneTuete = (z) => JSON.stringify({ ...z, spieler: z.spieler.map(({ aktiv, ladung, zeigen, ...rest }) => rest) });

const EFFEKTE = Object.keys(A).filter((k) => k !== "wundertuete");

test("Wenn die Wundertüte genau einen Effekt ziehen kann, dann wirkt er wie der Gegenstand selbst und das Spiel läuft danach ohne Fehler weiter", () => {
  assert.ok(EFFEKTE.length >= 21, "alle aktiven Gegenstände: " + EFFEKTE.length);
  for (const typ of EFFEKTE) {
    for (const [ort, start] of [["Raum", imRaum], ["Endgegner", imBoss]]) {
      nurZiehbar(typ, () => {
        assert.deepEqual(Object.keys(A).filter((k) => k !== "wundertuete"), [typ]);
        const tuete = Kern.tick(start("wundertuete"), AUSLOESEN);
        // Büroklammer-Schwarm (#68): aus der Tüte fliegen schwarm.wunderAnzahl Flieger, aus dem eigenen Glas so viele wie darin sind (Datensatz); verglichen wird mit einem Glas mit wunderAnzahl Stück
        const eigen = start(typ);
        if (A[typ].schwarm) eigen.spieler[0] = { ...eigen.spieler[0], ladung: A[typ].schwarm.wunderAnzahl };
        const selbst = Kern.tick(eigen, AUSLOESEN);
        assert.equal(ohneTuete(tuete), ohneTuete(selbst), typ + " (" + ort + "): die Tüte wirkt anders als der Gegenstand");
        assert.equal(tuete.spieler[0].ladung === 0, selbst.spieler[0].ladung === 0, typ + " (" + ort + "): ausgelöst oder gesperrt wie der Gegenstand");
        // weiterspielen: laufen, werfen, rollen, Notfallknopf
        const weiter = ticks(tuete, [{ rechts: true, werfen: true, ziel: { x: 9, y: 3 } }], 40);
        const danach = ticks({ ...weiter, spieler: weiter.spieler.map((s) => ({ ...s, notfallMax: 1 })) }, [{ rolle: true, notfall: true, links: true }], 40);
        for (const g of danach.gegner) assert.ok(Number.isFinite(g.x) && Number.isFinite(g.y) && Number.isFinite(g.leben), typ + " (" + ort + "): Gegner ungültig");
        assert.ok(Number.isFinite(danach.spieler[0].x) && Number.isFinite(danach.spieler[0].y), typ + " (" + ort + "): Figur ungültig");
      });
    }
  }
});
