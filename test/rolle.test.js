// #53 Ausweichrolle mit Abklingzeit (Shift). Nahtstelle: Kern.neuesSpiel und Kern.tick (Datensatz: Kern.ROLLE),
// dazu Gleichschritt.kodiere/dekodiere (Bit 9), Werte.berechne und Ton.ereignisse.
const { test, assert, Kern, ticks } = require("./hilfen.js");
const G = require("../js/gleichschritt.js");
const Werte = require("../js/werte.js");
const Ton = require("../js/ton.js");

const R = Kern.ROLLE;
const RAUM = ["################", "#..............#", "#.S............#", "#..............#", "#..............#", "################"]; // Figur bei (2.5, 2.5)
const heft = (id, x, y, felder) => ({ id, typ: "vokabelheft", x, y, leben: 500, blinken: 0, aufmerksam: 99999, ...felder });
function mit(gegner = [], felder = {}, raum = RAUM) {
  const z = Kern.neuesSpiel(1, { raum, phase: "spiel" });
  const s = { ...z.spieler[0], herzen: 99, herzenMax: 99, ...felder };
  return { ...z, ruhe: 0, spieler: [s], gegner, raum: { ...z.raum, tuerenZu: gegner.length > 0 } };
}
const ROLLE_RECHTS = [{ rolle: true, rechts: true }];
const nahe = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

test("Der Datensatz hat Weite 2,5 Kacheln, ca. 0,3 s und ca. 1,2 s Abklingzeit", () => {
  assert.equal(R.weite, 2.5);
  assert.equal(R.ticks, 18);
  assert.equal(R.abklingzeit, 72);
  assert.equal(Kern.TICKS_PRO_SEKUNDE, 60);
});

test("Wenn Shift mit Laufrichtung gedrückt wird, dann rollt die Figur 2,5 Kacheln in 0,3 s", () => {
  let z = mit();
  z = Kern.tick(z, ROLLE_RECHTS);
  assert.ok(z.spieler[0].rolle > 0);
  z = ticks(z, [{}], R.ticks + 2); // ohne weitere Eingabe zu Ende rollen
  nahe(z.spieler[0].x, 2.5 + R.weite);
  assert.equal(z.spieler[0].y, 2.5);
  assert.equal(z.spieler[0].rolle, 0);
});

test("Wenn keine Richtung gedrückt ist, dann rollt die Figur in Blickrichtung (zum Ziel)", () => {
  const hoch = ["####", "#..#", "#S.#", "#..#", "#..#", "#..#", "#..#", "#..#", "#..#", "####"];
  let z = mit([], {}, hoch);
  const y0 = z.spieler[0].y;
  z = ticks(z, [{ rolle: true, ziel: { x: 1.5, y: 9 } }], 1);
  z = ticks(z, [{}], R.ticks + 2);
  nahe(z.spieler[0].y, y0 + R.weite);
  nahe(z.spieler[0].x, 1.5);
});

test("Wenn die Figur rollt, dann ist sie unverwundbar gegen Berührung und Geschosse, aber ohne Rolle nicht", () => {
  const lauf = (rolle) => {
    let z = mit([heft(0, 3.0, 2.5, { aufmerksam: 0 })]);
    z = { ...z, geschosse: [{ x: 3.3, y: 2.5, vx: -0.1, vy: 0, radius: 0.12, schaden: 1, von: "gegner" }] };
    return Kern.tick(z, rolle ? [{ rolle: true, links: true }] : [{}]);
  };
  assert.equal(lauf(true).spieler[0].herzen, 99);
  assert.ok(lauf(false).spieler[0].herzen < 99);
});

test("Wenn die Figur rollt, dann wirft und schlägt sie nicht", () => {
  const z = Kern.tick(mit(), [{ rolle: true, rechts: true, werfen: true, schlagen: true, ziel: { x: 9, y: 2.5 } }]);
  assert.equal(z.geschosse.length, 0);
  assert.equal(z.spieler[0].schlag, null);
});

test("Wenn die Rolle vorbei ist, dann gilt die Abklingzeit, und vorher drücken tut nichts", () => {
  let z = ticks(mit(), ROLLE_RECHTS, R.ticks + 1);
  assert.equal(z.spieler[0].rolle, 0);
  assert.ok(z.spieler[0].rolleWarten > 0);
  const x = z.spieler[0].x;
  z = Kern.tick(z, [{ rolle: true, links: true }]); // zu früh
  assert.equal(z.spieler[0].rolle, 0);
  assert.ok(z.spieler[0].x > x - 0.1, "läuft nur normal");
  z = ticks(z, [{}], R.abklingzeit + 2);
  assert.equal(z.spieler[0].rolleWarten, 0);
  z = Kern.tick(z, [{ rolle: true, links: true }]);
  assert.ok(z.spieler[0].rolle > 0, "nach der Abklingzeit geht es wieder");
});

test("Wenn eine Wand, ein Tisch oder eine geschlossene Tür im Weg ist, dann stoppt die Rolle davor", () => {
  const eng = ["################", "#..............#", "#.S.#..........#", "#..............#", "################"];
  let z = ticks(mit([], {}, eng), [{ rolle: true, rechts: true }], 1);
  z = ticks(z, [{}], 25);
  assert.ok(z.spieler[0].x <= 4 - z.spieler[0].radius + 1e-6, "vor der Wand: " + z.spieler[0].x);
  assert.ok(z.spieler[0].x > 3);
  const tisch = ["################", "#.S.o..........#", "#..............#", "################"];
  let t = ticks(mit([], {}, tisch), [{ rolle: true, rechts: true }], 1);
  t = ticks(t, [{}], 25);
  assert.ok(t.spieler[0].x <= 4 - t.spieler[0].radius + 1e-6, "vor dem Tisch: " + t.spieler[0].x);
});

test("Wenn zwei Figuren spielen, dann ist die Rolle Bit 9 und geht über kodiere/dekodiere", () => {
  const bits = G.kodiere({ rolle: true });
  assert.equal(bits[0], 512);
  assert.equal(G.kodiere({ aktiv: true, rolle: true, oben: true })[0], 1 + 256 + 512);
  assert.equal(G.dekodiere(bits).rolle, true);
  assert.equal(G.dekodiere(G.kodiere({})).rolle, false);
  let a = G.neu({ ich: 0, verzoegerung: 0 });
  const l = G.lokal(a, { rolle: true });
  const b = G.empfange(G.neu({ ich: 1, verzoegerung: 0 }), l.senden[0]);
  assert.deepEqual(b.puffer[0][0], bits); // gültige Nachricht, kommt an
});

test("Wenn die Werte-Übersicht berechnet wird, dann steht die Abklingzeit der Rolle darin (Flink kürzer)", () => {
  const norm = Werte.berechne(mit().spieler[0]);
  assert.equal(norm.rolleAbkling, 1.2);
  const flink = Werte.berechne(Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel", figur: [2] }).spieler[0]);
  assert.ok(flink.rolleAbkling < norm.rolleAbkling);
});

test("Wenn eine Rolle beginnt, dann meldet Ton das Ereignis rolle", () => {
  const a = mit();
  const b = Kern.tick(a, ROLLE_RECHTS);
  assert.ok(Ton.ereignisse(a, b).includes("rolle"));
  assert.ok(!Ton.ereignisse(b, Kern.tick(b, [{}])).includes("rolle"));
});
