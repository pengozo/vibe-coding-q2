// Tests für den Spielkern. Nahtstelle: nur Kern.neuesSpiel und Kern.tick.
const test = require("node:test");
const assert = require("node:assert/strict");
const Kern = require("../js/kern.js");

const RECHTS = [{ rechts: true }];
const nahe = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

// Hilfsfunktion: dieselbe Eingabe n-mal anwenden
function ticks(zustand, eingaben, n) {
  for (let i = 0; i < n; i++) zustand = Kern.tick(zustand, eingaben);
  return zustand;
}

// Eigene Testräume, damit die Tests nicht vom Raum im Spiel abhängen.
// '#' = Wand, 'o' = Hindernis, '.' = Boden, 'S' = Startfeld (Boden).
// Eine Kachel (i, j) reicht von x = i bis i + 1 und von y = j bis j + 1.
const TESTRAUM = [
  "##########",
  "#........#",
  "#........#",
  "#.S...o..#", // Start (2.5, 3.5); Hindernis beginnt bei x = 6
  "#........#",
  "#........#",
  "##########", // untere Wand beginnt bei y = 6
];
const ECKRAUM = [
  "############",
  "#..........#",
  "#..........#",
  "#.....o....#", // Hindernis-Kachel (6, 3): untere linke Ecke bei (6, 4)
  "#....S.....#", // Start (5.5, 4.5): schräg unten links von der Ecke
  "#..........#",
  "############",
];
const spiel = (raum) => Kern.neuesSpiel(1, { raum, phase: "spiel" });
const IM_SPIEL = { phase: "spiel" }; // der Titelbildschirm ist übersprungen
const MINI_IM_SPIEL = { phase: "spiel", stockwerk: Kern.MINI_STOCKWERK }; // das feste Mini-Stockwerk (Startraum = Spielraum), unabhängig vom Zufall

test("Wenn ein eigener Raum übergeben wird, dann startet die Figur in der Mitte des Feldes S", () => {
  const s = spiel(TESTRAUM).spieler[0];
  assert.equal(s.x, 2.5);
  assert.equal(s.y, 3.5);
});

test("Wenn das Mini-Stockwerk übergeben wird, dann hat die Figur im Spielraum mindestens 3 Kacheln freie Strecke nach rechts", () => {
  const start = Kern.neuesSpiel(1, MINI_IM_SPIEL);
  const s = start.spieler[0];
  const ende = ticks(start, RECHTS, Math.floor(3 / s.tempo)).spieler[0];
  nahe(ende.x, s.x + Math.floor(3 / s.tempo) * s.tempo);
});

test("Wenn der Spieler 30 Ticks lang D drückt, dann steht er 30 × Tempo weiter rechts", () => {
  const start = spiel(TESTRAUM);
  const s = start.spieler[0];
  const ende = ticks(start, RECHTS, 30).spieler[0];
  nahe(ende.x, s.x + 30 * s.tempo);
  assert.equal(ende.y, s.y);
});

test("Wenn W und D gleichzeitig gedrückt werden, dann ist die Strecke pro Tick genau Tempo (nicht größer als bei nur D)", () => {
  const start = spiel(TESTRAUM);
  const s = start.spieler[0];
  const ende = Kern.tick(start, [{ oben: true, rechts: true }]).spieler[0];
  const dx = ende.x - s.x;
  const dy = ende.y - s.y;
  nahe(Math.hypot(dx, dy), s.tempo);
  assert.ok(dx > 0, "bewegt sich nach rechts");
  assert.ok(dy < 0, "bewegt sich nach oben (y nimmt ab)");
});

for (const [name, eingaben] of [["undefined", undefined], ["leeres Array", []], ["leeres Objekt", [{}]]]) {
  test(`Wenn keine Eingaben übergeben werden (${name}), dann bewegt sich nichts`, () => {
    const start = spiel(TESTRAUM);
    const ende = Kern.tick(start, eingaben);
    assert.equal(ende.spieler[0].x, start.spieler[0].x);
    assert.equal(ende.spieler[0].y, start.spieler[0].y);
  });
}

test("Wenn gegensätzliche Tasten gleichzeitig gedrückt werden, dann bewegt sich die Figur in dieser Achse nicht", () => {
  const start = spiel(TESTRAUM);
  const s = start.spieler[0];
  const a = Kern.tick(start, [{ links: true, rechts: true }]).spieler[0];
  assert.equal(a.x, s.x);
  assert.equal(a.y, s.y);
  // Nur die Achse mit gegensätzlichen Tasten ruht; die andere bewegt sich mit vollem Tempo.
  const b = Kern.tick(start, [{ oben: true, unten: true, rechts: true }]).spieler[0];
  nahe(b.x, s.x + s.tempo);
  assert.equal(b.y, s.y);
});

test("Wenn die Figur gegen eine Wand läuft, dann bleibt sie bündig vor der Wand stehen", () => {
  const start = spiel(TESTRAUM);
  const r = start.spieler[0].radius;
  nahe(ticks(start, [{ links: true }], 200).spieler[0].x, 1 + r); // linke Wand endet bei x = 1
  nahe(ticks(start, [{ oben: true }], 200).spieler[0].y, 1 + r); // obere Wand endet bei y = 1
  nahe(ticks(start, [{ unten: true }], 200).spieler[0].y, 6 - r); // untere Wand beginnt bei y = 6
  const rechts = ticks(ticks(start, [{ unten: true }], 200), RECHTS, 200).spieler[0];
  nahe(rechts.x, 9 - r); // rechte Wand beginnt bei x = 9
});

test("Wenn die Figur schräg gegen eine Wand läuft, dann gleitet sie entlang der Wand weiter", () => {
  const start = spiel(TESTRAUM);
  const r = start.spieler[0].radius;
  const anWand = ticks(start, [{ links: true }], 200);
  const ende = ticks(anWand, [{ links: true, unten: true }], 10).spieler[0];
  nahe(ende.x, 1 + r);
  // 10 Ticks mit 0.08 / √2 ≈ 0.0565685 in y-Richtung
  nahe(ende.y - anWand.spieler[0].y, 0.565685, 1e-5);
});

test("Wenn die Figur gegen ein Hindernis läuft, dann wird sie blockiert", () => {
  const start = spiel(TESTRAUM);
  const ende = ticks(start, RECHTS, 200).spieler[0];
  nahe(ende.x, 6 - ende.radius);
  assert.equal(ende.y, start.spieler[0].y);
});

test("Wenn die Figur bündig an einem Hindernis steht, dann kann sie in die anderen drei Richtungen weglaufen", () => {
  const amHindernis = ticks(spiel(TESTRAUM), RECHTS, 200);
  const s = amHindernis.spieler[0];
  for (const [taste, dx, dy] of [["links", -1, 0], ["oben", 0, -1], ["unten", 0, 1]]) {
    const n = Kern.tick(amHindernis, [{ [taste]: true }]).spieler[0];
    nahe(n.x, s.x + dx * s.tempo);
    nahe(n.y, s.y + dy * s.tempo);
  }
});

test("Wenn die Figur schräg gegen die Ecke eines Hindernisses läuft, dann gleitet sie um die Ecke herum", () => {
  const ende = ticks(spiel(ECKRAUM), [{ oben: true, rechts: true }], 60).spieler[0];
  // Sie ist rechts am Hindernis (endet bei x = 7) vorbei und darüber hinaus nach oben gelaufen.
  assert.ok(ende.x > 7 + ende.radius, `x = ${ende.x}`);
  assert.ok(ende.y < 4 - ende.radius, `y = ${ende.y}`);
});

test("Wenn das Tempo größer als eine Kachel ist, dann springt die Figur trotzdem nicht durch ein Hindernis", () => {
  const start = spiel(TESTRAUM);
  start.spieler[0].tempo = 5; // z. B. später durch Gegenstände
  const ende = Kern.tick(start, RECHTS).spieler[0];
  nahe(ende.x, 6 - ende.radius);
});

test("Wenn zufällig lange herumgelaufen wird, dann ragt die Figur nie in eine Wand oder ein Hindernis", () => {
  const raum = Kern.neuesSpiel(1, {}).raum.kacheln;
  const ohneGegner = raum.map((zeile) => zeile.replace(/v/g, ".")); // hier geht es nur um Wände, nicht um Gegner
  const tasten = ["oben", "unten", "links", "rechts"];
  for (let seed = 1; seed <= 5; seed++) {
    let z = Kern.neuesSpiel(seed, { raum: ohneGegner, phase: "spiel" });
    let zahl = seed; // eigener kleiner Zufall nur für den Test
    for (let t = 0; t < 2000; t++) {
      zahl = (zahl * 1103515245 + 12345) % 2147483648;
      const e = {};
      for (let k = 0; k < 4; k++) e[tasten[k]] = ((zahl >> (k + 8)) & 1) === 1;
      z = Kern.tick(z, [e]);
      const s = z.spieler[0];
      // Die Figur belegt das Quadrat [x - r, x + r] × [y - r, y + r]; feste Kacheln dürfen es nicht überlappen.
      for (let j = 0; j < raum.length; j++) {
        for (let i = 0; i < raum[j].length; i++) {
          if (raum[j][i] !== "#" && raum[j][i] !== "o") continue;
          const ueberlappt = s.x + s.radius > i + 1e-9 && s.x - s.radius < i + 1 - 1e-9 &&
                             s.y + s.radius > j + 1e-9 && s.y - s.radius < j + 1 - 1e-9;
          assert.ok(!ueberlappt, `Seed ${seed}, Tick ${t}: (${s.x}, ${s.y}) in Kachel (${i}, ${j})`);
        }
      }
    }
  }
});

test("Wenn zwei Spiele mit demselben Seed dieselben Eingaben bekommen, dann sind die Zustände gleich", () => {
  const folge = [[{ rechts: true }], [{ oben: true, rechts: true }], [{ links: true }], [], [{ unten: true }]];
  const lauf = (seed) => folge.reduce((z, e) => Kern.tick(z, e), Kern.neuesSpiel(seed, IM_SPIEL));
  assert.deepStrictEqual(lauf(42), lauf(42));
  assert.notDeepStrictEqual(Kern.neuesSpiel(42, {}), Kern.neuesSpiel(43, {}), "anderer Seed, anderer Zufallsstand");
});

test("Wenn der Zustand per JSON gespeichert und geladen wird, dann ist er unverändert", () => {
  const zustand = ticks(Kern.neuesSpiel(7, IM_SPIEL), [{ rechts: true, unten: true }], 25);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(zustand)), zustand);
});

test("Wenn tick aufgerufen wird, dann bleibt der alte Zustand unverändert und tick zählt hoch", () => {
  const alt = ticks(spiel(TESTRAUM), [{ unten: true, links: true }], 5);
  const kopie = JSON.parse(JSON.stringify(alt));
  const neu = Kern.tick(alt, [{ oben: true, rechts: true }]);
  assert.deepStrictEqual(alt, kopie);
  assert.equal(neu.tick, alt.tick + 1);
  assert.equal(Kern.tick(neu, RECHTS).tick, alt.tick + 2);
});

// Pause (Ticket #6): Esc kommt als pause: true in dem Tick, in dem es gedrückt wurde.
const ESC = [{ pause: true }];

test("Wenn Esc (pause: true) kommt, dann ist die Phase \"pause\"", () => {
  const ende = Kern.tick(spiel(TESTRAUM), ESC);
  assert.equal(ende.phase, "pause");
});

test("Wenn das Spiel pausiert ist und Bewegungstasten gedrückt werden, dann ändern sich die Positionen nicht und tick zählt nicht hoch", () => {
  const pausiert = Kern.tick(ticks(spiel(TESTRAUM), RECHTS, 3), ESC);
  const ende = ticks(pausiert, [{ rechts: true, unten: true }], 10);
  assert.deepStrictEqual(ende.spieler, pausiert.spieler);
  assert.equal(ende.tick, pausiert.tick);
});

test("Wenn in der Pause erneut pause: true kommt, dann ist die Phase wieder \"spiel\" und die Figur bewegt sich wieder", () => {
  const pausiert = Kern.tick(spiel(TESTRAUM), ESC);
  const weiter = Kern.tick(pausiert, ESC);
  assert.equal(weiter.phase, "spiel");
  const s = weiter.spieler[0];
  const ende = Kern.tick(weiter, RECHTS).spieler[0];
  nahe(ende.x, s.x + s.tempo);
});

test("Wenn pause nicht gesetzt ist, dann bleibt die Phase \"spiel\"", () => {
  const start = spiel(TESTRAUM);
  assert.equal(start.phase, "spiel");
  assert.equal(Kern.tick(start, RECHTS).phase, "spiel");
  assert.equal(Kern.tick(start, [{ pause: false }]).phase, "spiel");
});

// ---- Nahkampf (#4) ----
// Start (2.5, 3.5). Ziele relativ dazu: rechts, unten.
const SCHLAG_RECHTS = [{ schlagen: true, ziel: { x: 5.5, y: 3.5 } }];
const SCHLAG_UNTEN = [{ schlagen: true, ziel: { x: 2.5, y: 5.5 } }];

test("Wenn der Spieler mit Ziel rechts schlägt, dann liegt der Trefferbereich 0.7 vor der Figurmitte mit Radius 0.5", () => {
  const s = Kern.tick(spiel(TESTRAUM), SCHLAG_RECHTS).spieler[0];
  assert.ok(s.schlag, "Schlag ist aktiv");
  nahe(s.schlag.x, 2.5 + 0.7);
  nahe(s.schlag.y, 3.5);
  assert.equal(s.schlag.radius, 0.5);
});

test("Wenn der Spieler mit Ziel unten schlägt, dann liegt der Trefferbereich unter der Figur", () => {
  const s = Kern.tick(spiel(TESTRAUM), SCHLAG_UNTEN).spieler[0];
  nahe(s.schlag.x, 2.5);
  nahe(s.schlag.y, 3.5 + 0.7);
});

test("Wenn das Ziel schräg und weit weg liegt, dann zählt nur die Richtung (Abstand bleibt 0.7)", () => {
  const s = Kern.tick(spiel(TESTRAUM), [{ schlagen: true, ziel: { x: 5.5, y: 7.5 } }]).spieler[0];
  nahe(s.schlag.x, 2.5 + 0.7 * 0.6); // Richtung (3, 4) / 5
  nahe(s.schlag.y, 3.5 + 0.7 * 0.8);
});

test("Wenn kein Ziel angegeben ist, dann gibt es keinen Schlag", () => {
  const s = Kern.tick(spiel(TESTRAUM), [{ schlagen: true }]).spieler[0];
  assert.equal(s.schlag, null);
  assert.equal(s.abklingzeitSchlag, 0);
});

test("Wenn das Ziel genau auf der Figurmitte liegt, dann gibt es keinen Schlag", () => {
  const s = Kern.tick(spiel(TESTRAUM), [{ schlagen: true, ziel: { x: 2.5, y: 3.5 } }]).spieler[0];
  assert.equal(s.schlag, null);
});

test("Wenn nicht geschlagen wird, dann gibt es keinen Trefferbereich und keine Abklingzeit", () => {
  const s = Kern.tick(spiel(TESTRAUM), [{ ziel: { x: 5.5, y: 3.5 } }]).spieler[0];
  assert.equal(s.schlag, null);
  assert.equal(s.abklingzeitSchlag, 0);
});

test("Wenn geschlagen wurde, dann besteht der Trefferbereich genau 8 Ticks", () => {
  let z = Kern.tick(spiel(TESTRAUM), SCHLAG_RECHTS);
  const losgelassen = [{ ziel: { x: 5.5, y: 3.5 } }];
  for (let n = 1; n < 8; n++) {
    assert.ok(z.spieler[0].schlag, `nach ${n} Ticks noch aktiv`);
    z = Kern.tick(z, losgelassen);
  }
  assert.ok(z.spieler[0].schlag, "nach 8 Ticks noch aktiv");
  z = Kern.tick(z, losgelassen);
  assert.equal(z.spieler[0].schlag, null, "nach dem 9. Tick vorbei");
});

test("Wenn die Figur während des Schlags läuft, dann folgt der Trefferbereich ihr mit der Richtung vom Schlagbeginn", () => {
  let z = Kern.tick(spiel(TESTRAUM), SCHLAG_RECHTS);
  z = Kern.tick(z, [{ unten: true, ziel: { x: 0.5, y: 0.5 } }]); // Ziel jetzt ganz woanders
  const s = z.spieler[0];
  assert.ok(s.y > 3.5, "Figur ist nach unten gelaufen");
  nahe(s.schlag.x, s.x + 0.7);
  nahe(s.schlag.y, s.y);
});

test("Wenn der Spieler während der Abklingzeit erneut schlägt, dann passiert nichts", () => {
  let z = Kern.tick(spiel(TESTRAUM), SCHLAG_RECHTS);
  z = ticks(z, [{ ziel: { x: 5.5, y: 3.5 } }], 8); // Schlag ist vorbei, Abklingzeit läuft noch
  assert.equal(z.spieler[0].schlag, null);
  z = Kern.tick(z, SCHLAG_UNTEN);
  assert.equal(z.spieler[0].schlag, null);
});

test("Wenn nach einem Schlag 30 Ticks vergangen sind, dann ist der nächste Schlag erst im 31. Tick möglich", () => {
  let z = Kern.tick(spiel(TESTRAUM), SCHLAG_RECHTS); // Tick 1: Schlag beginnt
  assert.equal(z.spieler[0].abklingzeitSchlag, 30);
  const neuBeginne = [];
  for (let n = 2; n <= 31; n++) {
    z = Kern.tick(z, SCHLAG_RECHTS); // Taste bleibt gedrückt
    if (z.spieler[0].schlag && z.spieler[0].schlag.ticksRest === 8) neuBeginne.push(n);
  }
  assert.deepStrictEqual(neuBeginne, [31]);
});

test("Wenn die Taste gehalten wird, dann schlägt die Figur immer wieder im Abstand von 30 Ticks", () => {
  let z = spiel(TESTRAUM);
  const beginne = [];
  for (let n = 1; n <= 100; n++) {
    z = Kern.tick(z, SCHLAG_RECHTS);
    const sl = z.spieler[0].schlag;
    if (sl && sl.ticksRest === 8) beginne.push(n);
  }
  assert.deepStrictEqual(beginne, [1, 31, 61, 91]);
});

test("Wenn geschlagen wird, dann bleibt der alte Zustand unverändert und der Zustand ist JSON-fähig", () => {
  const alt = spiel(TESTRAUM);
  const kopie = JSON.parse(JSON.stringify(alt));
  const neu = Kern.tick(alt, SCHLAG_RECHTS);
  assert.deepStrictEqual(alt, kopie);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(neu)), neu);
  assert.equal(alt.spieler[0].schlag, null);
});

// ---- Werfen (#3) ----
// Breiter Raum: Start (2.5, 2.5); rechts davon 25 Kacheln freie Strecke bis zur Wand bei x = 28.
const WURFRAUM = [
  "############################",
  "#..........................#",
  "#.S........................#",
  "#..........................#",
  "#..........................#",
  "############################",
];
// Dünnes Hindernis: genau eine Kachel dick (x = 6 bis 7), Wand dahinter bei x = 9.
const DUENNRAUM = [
  "##########",
  "#........#",
  "#.S...o..#",
  "#........#",
  "##########",
];
const WERFE_RECHTS = [{ werfen: true, ziel: { x: 12.5, y: 2.5 } }]; // genau rechts der Figur
const WERFE_SCHRAEG = [{ werfen: true, ziel: { x: 5.5, y: 6.5 } }]; // Vektor (3, 4) → Länge 5

test("Wenn der Spieler wirft, dann entsteht ein Geschoss in Figurmitte, das sich um genau 0.25 in Zielrichtung bewegt", () => {
  const start = spiel(WURFRAUM);
  const s = start.spieler[0];
  const g = Kern.tick(start, WERFE_RECHTS).geschosse;
  assert.equal(g.length, 1);
  nahe(g[0].x, s.x + 0.25);
  nahe(g[0].y, s.y);
  assert.equal(g[0].radius, 0.12);
  nahe(g[0].vx, 0.25);
  nahe(g[0].vy, 0);
});

test("Wenn das Ziel schräg liegt, dann legt das Geschoss pro Tick genau 0.25 Kacheln in Zielrichtung zurück", () => {
  const start = spiel(WURFRAUM);
  const s = start.spieler[0];
  let z = Kern.tick(start, WERFE_SCHRAEG);
  nahe(z.geschosse[0].x, s.x + 0.25 * 0.6);
  nahe(z.geschosse[0].y, s.y + 0.25 * 0.8);
  z = ticks(z, [{}], 4);
  nahe(z.geschosse[0].x, s.x + 5 * 0.25 * 0.6);
  nahe(z.geschosse[0].y, s.y + 5 * 0.25 * 0.8);
  nahe(Math.hypot(z.geschosse[0].vx, z.geschosse[0].vy), 0.25);
});

test("Wenn nach dem Wurf keine Eingabe mehr kommt, dann fliegt das Geschoss Tick für Tick weiter", () => {
  const start = spiel(WURFRAUM);
  const s = start.spieler[0];
  const z = ticks(Kern.tick(start, WERFE_RECHTS), [{}], 9);
  assert.equal(z.geschosse.length, 1);
  nahe(z.geschosse[0].x, s.x + 10 * 0.25);
});

test("Wenn der Spieler ohne Ziel wirft, dann entsteht kein Geschoss", () => {
  const z = Kern.tick(spiel(WURFRAUM), [{ werfen: true }]);
  assert.equal(z.geschosse.length, 0);
});

test("Wenn das Ziel genau auf der Figurmitte liegt, dann entsteht kein Geschoss", () => {
  const s = spiel(WURFRAUM).spieler[0];
  const z = Kern.tick(spiel(WURFRAUM), [{ werfen: true, ziel: { x: s.x, y: s.y } }]);
  assert.equal(z.geschosse.length, 0);
});

test("Wenn nicht geworfen wird, dann entsteht kein Geschoss (auch mit Ziel)", () => {
  const z = ticks(spiel(WURFRAUM), [{ ziel: { x: 12.5, y: 2.5 } }], 5);
  assert.equal(z.geschosse.length, 0);
});

test("Wenn ein Geschoss eine Wand berührt, dann verschwindet es", () => {
  // Wand beginnt bei x = 27; Start 2.5; Geschossmitte darf bis 27 - 0.12 fliegen
  let z = Kern.tick(spiel(WURFRAUM), WERFE_RECHTS);
  z = ticks(z, [{}], 98); // 99 × 0.25 = 24.75 → Mitte bei 27.25 > 26.88
  assert.equal(z.geschosse.length, 0);
});

test("Wenn ein Geschoss noch nicht an der Wand ist, dann bleibt es erhalten", () => {
  let z = Kern.tick(spiel(WURFRAUM), WERFE_RECHTS);
  z = ticks(z, [{}], 80); // 81 × 0.25 = 20.25 → x = 22.75 < 26.88
  assert.equal(z.geschosse.length, 1);
});

test("Wenn ein Geschoss auf ein nur eine Kachel dickes Hindernis fliegt, dann verschwindet es davor und kommt nicht hindurch", () => {
  let z = Kern.tick(spiel(DUENNRAUM), WERFE_RECHTS_DUENN());
  for (let i = 0; i < 40; i++) {
    for (const g of z.geschosse) assert.ok(g.x < 7, `Geschoss bei x = ${g.x} hinter dem Hindernis`);
    z = Kern.tick(z, [{}]);
  }
  assert.equal(z.geschosse.length, 0);
});
function WERFE_RECHTS_DUENN() {
  return [{ werfen: true, ziel: { x: 8.5, y: 2.5 } }];
}

test("Wenn der Spieler während der Abklingzeit erneut wirft, dann entsteht kein neues Geschoss", () => {
  const z = ticks(spiel(WURFRAUM), WERFE_RECHTS, 10);
  assert.equal(z.geschosse.length, 1);
});

test("Wenn der Spieler wirft, dann ist er genau 20 Ticks später wieder bereit (nicht früher)", () => {
  let z = Kern.tick(spiel(WURFRAUM), WERFE_RECHTS); // Tick 1: Wurf
  assert.equal(z.spieler[0].abklingzeitWurf, 20);
  z = ticks(z, WERFE_RECHTS, 19); // Tick 2 bis 20: noch gesperrt
  assert.equal(z.geschosse.length, 1);
  z = Kern.tick(z, WERFE_RECHTS); // Tick 21: bereit
  assert.equal(z.geschosse.length, 2);
});

test("Wenn die Maustaste gehalten wird, dann entsteht alle 20 Ticks ein Geschoss", () => {
  const z = ticks(spiel(WURFRAUM), WERFE_RECHTS, 60);
  assert.equal(z.geschosse.length, 3);
});

test("Wenn die Abklingzeit nur herunterzählt, dann sinkt sie pro Tick um 1 bis 0", () => {
  let z = ticks(Kern.tick(spiel(WURFRAUM), WERFE_RECHTS), [{}], 5);
  assert.equal(z.spieler[0].abklingzeitWurf, 15);
  z = ticks(z, [{}], 30);
  assert.equal(z.spieler[0].abklingzeitWurf, 0);
});

test("Wenn der Spieler zu Beginn nicht geworfen hat, dann ist keine Abklingzeit und kein Geschoss vorhanden", () => {
  const z = spiel(WURFRAUM);
  assert.deepEqual(z.geschosse, []);
  assert.equal(z.spieler[0].abklingzeitWurf, 0);
});

test("Wenn geworfen wird, dann bleibt der alte Zustand unverändert", () => {
  const start = spiel(WURFRAUM);
  const z1 = Kern.tick(start, WERFE_RECHTS);
  const vorher = JSON.stringify(z1);
  Kern.tick(z1, [{}]);
  Kern.tick(z1, WERFE_RECHTS);
  assert.equal(JSON.stringify(z1), vorher);
  assert.deepEqual(start.geschosse, []);
  assert.equal(start.spieler[0].abklingzeitWurf, 0);
});

test("Wenn Geschosse unterwegs sind, dann übersteht der Zustand JSON speichern und laden unverändert", () => {
  const z = ticks(spiel(WURFRAUM), WERFE_RECHTS, 45);
  assert.deepEqual(JSON.parse(JSON.stringify(z)), z);
});

test("Wenn die Figur sich bewegt und wirft, dann startet das Geschoss an ihrer neuen Position", () => {
  const s = spiel(WURFRAUM).spieler[0];
  const z = Kern.tick(spiel(WURFRAUM), [{ unten: true, werfen: true, ziel: { x: 12.5, y: 2.5 + 0.08 } }]);
  nahe(z.geschosse[0].y, s.y + 0.08);
});

// ---- Zusammenspiel von Werfen, Nahkampf und Pause ----
const WERFEN_UND_SCHLAGEN = [{ werfen: true, schlagen: true, ziel: { x: 5.5, y: 3.5 } }];

test("Wenn das Spiel pausiert ist, dann bleiben Geschosse, Trefferbereich und Abklingzeiten stehen", () => {
  const pausiert = Kern.tick(Kern.tick(spiel(TESTRAUM), WERFEN_UND_SCHLAGEN), ESC);
  const ende = ticks(pausiert, [{ rechts: true, werfen: true, schlagen: true, ziel: { x: 2.5, y: 5.5 } }], 10);
  assert.deepStrictEqual(ende.geschosse, pausiert.geschosse);
  assert.deepStrictEqual(ende.spieler, pausiert.spieler);
  assert.equal(pausiert.geschosse.length, 1);
  assert.ok(pausiert.spieler[0].schlag, "Schlag ist während der Pause aktiv");
});

test("Wenn pausiert wird, dann bleibt der alte Zustand unverändert", () => {
  const alt = Kern.tick(spiel(TESTRAUM), WERFEN_UND_SCHLAGEN);
  const kopie = JSON.parse(JSON.stringify(alt));
  Kern.tick(Kern.tick(alt, ESC), ESC);
  assert.deepStrictEqual(alt, kopie);
});

test("Wenn im selben Tick geworfen und geschlagen wird, dann gibt es ein Geschoss und einen Schlag mit beiden Abklingzeiten", () => {
  const z = Kern.tick(spiel(TESTRAUM), WERFEN_UND_SCHLAGEN);
  const s = z.spieler[0];
  assert.equal(z.geschosse.length, 1);
  assert.ok(s.schlag, "Schlag ist aktiv");
  assert.equal(s.abklingzeitWurf, 20);
  assert.equal(s.abklingzeitSchlag, 30);
});

test("Wenn ein Geschoss mit seinem Rand die Wand berührt, dann verschwindet es, auch wenn seine Mitte noch davor ist", () => {
  const z = spiel(TESTRAUM); // rechte Wand beginnt bei x = 9
  z.geschosse = [{ x: 8.85, y: 2.5, vx: 0.05, vy: 0, radius: 0.12 }]; // nach dem Tick: Mitte 8.9, Rand 9.02
  assert.equal(Kern.tick(z, []).geschosse.length, 0);
});

test("Wenn ein Geschoss sehr schnell ist, dann fliegt es trotzdem nicht durch ein dünnes Hindernis", () => {
  const z = spiel(DUENNRAUM); // Hindernis-Kachel (6, 2)
  z.geschosse = [{ x: 5.4, y: 2.5, vx: 1.8, vy: 0, radius: 0.12 }]; // ohne Teilschritte landete es bei x = 7.2
  assert.equal(Kern.tick(z, []).geschosse.length, 0);
});

// (Esc mit zwei Figuren pausiert nicht mehr: siehe test/koop.test.js, #28)

test("Wenn eine gemischte Folge aus Laufen, Werfen, Schlagen und Pause zweimal läuft, dann sind die Zustände gleich und per JSON speicherbar", () => {
  const folge = [WERFEN_UND_SCHLAGEN, [{ unten: true, werfen: true, ziel: { x: 7.5, y: 5.5 } }], ESC, RECHTS, ESC,
    [{ links: true, schlagen: true, ziel: { x: 1.5, y: 1.5 } }], [], [{ oben: true, rechts: true }]];
  const lauf = () => {
    let z = spiel(TESTRAUM);
    for (let i = 0; i < 40; i++) z = Kern.tick(z, folge[i % folge.length]);
    return z;
  };
  const a = lauf();
  assert.deepStrictEqual(a, lauf());
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), a);
});

// ---- Erster Gegner: Verfolger (#5) ----
// 'v' = Vokabelheft (Boden darunter). Start (2.5, 2.5), Vokabelheft (10.5, 2.5).
const GEGNERRAUM = [
  "############",
  "#..........#",
  "#.S.......v#",
  "#..........#",
  "############",
];
const BESTAETIGEN = [{ bestaetigen: true }];

test("Wenn ein Spiel ohne Option phase beginnt, dann zeigt es den Titelbildschirm", () => {
  assert.equal(Kern.neuesSpiel(1, { raum: GEGNERRAUM }).phase, "titel");
});

test("Wenn im Titelbildschirm gelaufen und geschlagen wird, dann ändert sich nichts", () => {
  const titel = Kern.neuesSpiel(1, { raum: GEGNERRAUM });
  const ende = ticks(titel, [{ rechts: true, schlagen: true, ziel: { x: 8.5, y: 2.5 } }], 5);
  assert.deepStrictEqual(ende.spieler, titel.spieler);
  assert.equal(ende.phase, "titel");
});

test("Wenn im Titelbildschirm bestätigt wird, dann beginnt das Spiel und die Figur läuft erst danach", () => {
  const titel = Kern.neuesSpiel(1, { raum: GEGNERRAUM });
  const los = Kern.tick(titel, BESTAETIGEN);
  assert.equal(los.phase, "spiel");
  assert.equal(los.spieler[0].x, titel.spieler[0].x, "in diesem Tick wird noch nicht gelaufen");
  const s = los.spieler[0];
  nahe(Kern.tick(los, RECHTS).spieler[0].x, s.x + s.tempo);
});

test("Wenn im Titelbildschirm ein Klick (werfen) kommt, dann beginnt das Spiel ohne Wurf", () => {
  const los = Kern.tick(Kern.neuesSpiel(1, { raum: GEGNERRAUM }), [{ werfen: true, ziel: { x: 8.5, y: 2.5 } }]);
  assert.equal(los.phase, "spiel");
  assert.equal(los.geschosse.length, 0);
});

const imGegnerraum = () => Kern.neuesSpiel(1, { raum: GEGNERRAUM, phase: "spiel" });

test("Wenn der Raum ein v enthält, dann steht dort ein Vokabelheft mit 3 Leben", () => {
  const z = imGegnerraum();
  assert.deepStrictEqual(z.gegner, [{ id: 0, typ: "vokabelheft", x: 10.5, y: 2.5, leben: 3, blinken: 0 }]);
  assert.equal(z.naechsteId, 1);
});

test("Wenn die Figur neu startet, dann hat sie 3 von 3 Herzen und ist nicht unverwundbar", () => {
  const s = imGegnerraum().spieler[0];
  assert.equal(s.herzen, 3);
  assert.equal(s.herzenMax, 3);
  assert.equal(s.unverwundbar, 0);
});

test("Wenn der Raum kein v enthält, dann gibt es keine Gegner", () => {
  assert.deepStrictEqual(spiel(TESTRAUM).gegner, []);
});

// ---- Verfolger läuft zur Figur ----
// Gegner werden im Test direkt hingestellt; die Figur steht still bei (2.5, 2.5).
function mitGegner(x, y) {
  const z = imGegnerraum();
  z.gegner[0].x = x;
  z.gegner[0].y = y;
  return z;
}

test("Wenn die Figur links vom Vokabelheft steht, dann läuft es pro Tick 0.035 nach links", () => {
  const g = Kern.tick(mitGegner(8.5, 2.5), []).gegner[0];
  nahe(g.x, 8.5 - 0.035);
  nahe(g.y, 2.5);
});

test("Wenn die Figur rechts vom Vokabelheft steht, dann läuft es nach rechts", () => {
  const z = mitGegner(1.5, 2.5);
  z.spieler[0].x = 6.5;
  nahe(Kern.tick(z, []).gegner[0].x, 1.5 + 0.035);
});

test("Wenn die Figur schräg liegt, dann läuft das Vokabelheft schräg und die Strecke pro Tick ist genau 0.035", () => {
  const g = Kern.tick(mitGegner(5.5, 3.5), []).gegner[0]; // Figur liegt (-3, -1) entfernt
  nahe(Math.hypot(g.x - 5.5, g.y - 3.5), 0.035);
  assert.ok(g.x < 5.5 && g.y < 3.5);
  nahe((5.5 - g.x) / (3.5 - g.y), 3, 1e-6); // Richtung 3 : 1
});

test("Wenn zwischen Vokabelheft und Figur ein Tisch steht, dann bleibt es nicht davor hängen (ab #25: es läuft um den Tisch herum)", () => {
  const z = spiel(["##########", "#........#", "#.S...o.v#", "#........#", "##########"]);
  // Tisch = Kachel (6, 2), reicht von x = 6 bis 7; das Vokabelheft startet rechts davon bei 8.5
  // Der Weg oben herum ist gut 3.4 Kacheln lang (97 Ticks); nach 120 Ticks ist es links neben dem Tisch (x < 6 - 0.3).
  let zz = z;
  for (let t = 0; t < 120; t++) {
    zz = Kern.tick(zz, []);
    const g = zz.gegner[0];
    assert.ok(!(g.x + 0.3 > 6 + 1e-9 && g.x - 0.3 < 7 - 1e-9 && g.y + 0.3 > 2 + 1e-9 && g.y - 0.3 < 3 - 1e-9), `Tick ${t}: steckt im Tisch (${g.x}, ${g.y})`);
  }
  const ende = zz.gegner[0];
  assert.ok(ende.x < 5.7, `es hat den Tisch umrundet: (${ende.x}, ${ende.y})`);
});

test("Wenn sich Tempo und Leben des Typs ändern, dann folgt das Verhalten dem Datensatz", () => {
  const typ = Kern.GEGNERTYPEN.vokabelheft;
  const alt = { tempo: typ.tempo, leben: typ.leben };
  try {
    typ.tempo = 0.1;
    typ.leben = 5;
    nahe(Kern.tick(mitGegner(8.5, 2.5), []).gegner[0].x, 8.4);
    assert.equal(Kern.neuesSpiel(1, { raum: GEGNERRAUM }).gegner[0].leben, 5);
  } finally {
    Object.assign(typ, alt);
  }
});

// ---- Treffer durch Wurf ----
const WURF_NACH_RECHTS = [{ werfen: true, ziel: { x: 11.5, y: 2.5 } }];

test("Wenn ein Geschoss das Vokabelheft berührt, dann verliert es 1 Leben, blinkt 10 Ticks und das Geschoss verschwindet", () => {
  const z = imGegnerraum();
  z.gegner[0].x = 4.5; // Figur (2.5, 2.5); das Geschoss erreicht das Heft nach wenigen Ticks
  const ende = ticks(z, WURF_NACH_RECHTS, 8);
  assert.equal(ende.gegner[0].leben, 2);
  assert.equal(ende.geschosse.length, 0);
  assert.ok(ende.gegner[0].blinken > 0, "blinkt");
});

test("Wenn das Geschoss trifft, dann blinkt das Vokabelheft genau im Treffertick 10 und zählt danach herunter", () => {
  const z = imGegnerraum();
  z.gegner[0].x = 4.5;
  let t = z;
  let treffer = null;
  for (let n = 1; n <= 40 && treffer === null; n++) {
    t = Kern.tick(t, n === 1 ? WURF_NACH_RECHTS : [{}]);
    if (t.gegner[0].leben < 3) treffer = n;
  }
  assert.ok(treffer, "Treffer gefunden");
  assert.equal(t.gegner[0].blinken, 10);
  assert.equal(Kern.tick(t, [{}]).gegner[0].blinken, 9);
  assert.equal(ticks(t, [{}], 20).gegner[0].blinken, 0);
});

test("Wenn das Geschoss an einem Gegner vorbeifliegt, dann passiert diesem nichts", () => {
  const z = imGegnerraum();
  z.gegner[0].x = 4.5;
  z.gegner[0].y = 1.5; // eine Kachel über der Flugbahn, mehr als beide Radien zusammen
  const ende = ticks(z, WURF_NACH_RECHTS, 4);
  assert.equal(ende.gegner[0].leben, 3);
  assert.equal(ende.gegner[0].blinken, 0);
});

test("Wenn ein Geschoss das letzte Leben nimmt, dann verschwindet das Vokabelheft", () => {
  const z = imGegnerraum();
  z.gegner[0].x = 4.5;
  z.gegner[0].leben = 1;
  const ende = ticks(z, WURF_NACH_RECHTS, 8);
  assert.deepStrictEqual(ende.gegner, []);
});

test("Wenn drei Geschosse nacheinander treffen, dann ist das Vokabelheft mit 3 Leben weg, vorher nicht", () => {
  let z = imGegnerraum();
  z.gegner[0].x = 7.5;
  const leben = [];
  for (let n = 0; n < 80; n++) {
    z = Kern.tick(z, WURF_NACH_RECHTS);
    leben.push(z.gegner.length ? z.gegner[0].leben : 0);
  }
  assert.ok(leben.includes(2) && leben.includes(1), "erst 2, dann 1 Leben");
  assert.equal(leben[leben.length - 1], 0);
  assert.equal(z.gegner.length, 0);
});

// ---- Treffer durch Schlag ----
const SCHLAG_NACH_RECHTS = [{ schlagen: true, ziel: { x: 8.5, y: 2.5 } }];

test("Wenn der Schlag das Vokabelheft trifft, dann verliert es 2 Leben und blinkt", () => {
  const z = mitGegner(3.4, 2.5); // der Trefferbereich liegt bei (3.2, 2.5) mit Radius 0.5
  const g = Kern.tick(z, SCHLAG_NACH_RECHTS).gegner[0];
  assert.equal(g.leben, 1);
  assert.equal(g.blinken, 10);
});

test("Wenn der Schlag das Vokabelheft nicht berührt, dann bleibt es unverletzt", () => {
  const g = Kern.tick(mitGegner(6.5, 2.5), SCHLAG_NACH_RECHTS).gegner[0];
  assert.equal(g.leben, 3);
});

test("Wenn derselbe Schlag acht Ticks lang das Vokabelheft berührt, dann trifft er es nur einmal", () => {
  const ende = ticks(mitGegner(3.4, 2.5), SCHLAG_NACH_RECHTS, 8);
  assert.equal(ende.gegner[0].leben, 1);
});

test("Wenn nach der Abklingzeit erneut geschlagen wird, dann trifft der neue Schlag wieder", () => {
  const z = mitGegner(3.4, 2.5);
  z.gegner[0].leben = 5;
  const ende = ticks(z, SCHLAG_NACH_RECHTS, 31); // Schläge in Tick 1 und 31
  assert.equal(ende.gegner[0].leben, 1);
});

test("Wenn der Schlag das letzte Leben nimmt, dann verschwindet das Vokabelheft", () => {
  const z = mitGegner(3.4, 2.5);
  z.gegner[0].leben = 2;
  assert.deepStrictEqual(Kern.tick(z, SCHLAG_NACH_RECHTS).gegner, []);
});

// Tisch bei Kachel (4, 2) = x 4 bis 5, y 2 bis 3. Figur links neben dem Tisch, Vokabelheft schräg über seiner Ecke.
const TISCHRAUM = ["##########", "#........#", "#...o....#", "#........#", "#S......v#", "##########"];
const TISCHRAUM_LEER = TISCHRAUM.map((zeile) => zeile.replace("o", "."));
const SCHLAG_SCHRAEG = [{ schlagen: true, ziel: { x: 4.5, y: 1.7 } }];
function ueberDerTischecke(raum) {
  const z = spiel(raum);
  z.spieler[0].x = 3.7;
  z.spieler[0].y = 2.5;
  z.gegner[0].x = 4.5;
  z.gegner[0].y = 1.7;
  return z;
}

test("Wenn kein Tisch dazwischen liegt, dann trifft der Schlag das Vokabelheft schräg über der Figur", () => {
  assert.equal(Kern.tick(ueberDerTischecke(TISCHRAUM_LEER), SCHLAG_SCHRAEG).gegner[0].leben, 1);
});

test("Wenn ein Tisch zwischen Figur und Vokabelheft liegt, dann trifft der Schlag nicht durch den Tisch", () => {
  const z = ueberDerTischecke(TISCHRAUM);
  const s = Kern.tick(z, SCHLAG_SCHRAEG);
  assert.ok(s.spieler[0].schlag, "der Schlag findet statt");
  assert.equal(s.gegner[0].leben, 3);
  assert.equal(s.gegner[0].blinken, 0);
});

// ---- Berührung kostet Herzen ----
test("Wenn das Vokabelheft die Figur berührt, dann verliert sie 1 Herz und ist 60 Ticks unverwundbar", () => {
  const s = Kern.tick(mitGegner(2.9, 2.5), []).spieler[0]; // Abstand 0.4 < 0.3 + 0.3
  assert.equal(s.herzen, 2);
  assert.equal(s.unverwundbar, 60);
});

test("Wenn das Vokabelheft noch nicht berührt, dann bleiben alle Herzen", () => {
  const s = Kern.tick(mitGegner(3.2, 2.5), []).spieler[0]; // Abstand 0.7, nach seinem Schritt 0.665
  assert.equal(s.herzen, 3);
  assert.equal(s.unverwundbar, 0);
});

test("Wenn die Figur unverwundbar ist, dann verliert sie bei weiterer Berührung kein Herz, danach wieder", () => {
  let z = Kern.tick(mitGegner(2.9, 2.5), []); // Tick 1: Treffer, unverwundbar = 60
  const herzen = [z.spieler[0].herzen];
  for (let n = 2; n <= 61; n++) {
    z = Kern.tick(z, []);
    herzen.push(z.spieler[0].herzen);
  }
  assert.deepStrictEqual(herzen.slice(0, 60), new Array(60).fill(2), "Tick 1 bis 60: ein Herz weniger, sonst nichts");
  assert.equal(herzen[60], 1, "Tick 61: unverwundbar ist abgelaufen, das nächste Herz geht verloren");
  assert.equal(z.spieler[0].unverwundbar, 60);
});

test("Wenn die Figur nach dem Treffer wegläuft, dann zählt unverwundbar pro Tick um 1 herunter bis 0 und kein weiteres Herz geht verloren", () => {
  const weit = spiel(["############################", "#v.S.......................#", "############################"]);
  weit.gegner[0].x = 3.1; // Abstand 0.4 zur Figur bei (3.5, 1.5)
  weit.gegner[0].y = 1.5;
  let z = Kern.tick(weit, []);
  z = Kern.tick(z, RECHTS);
  assert.equal(z.spieler[0].unverwundbar, 59);
  z = ticks(z, RECHTS, 25); // die Figur ist schneller als das Vokabelheft (0.08 gegen 0.035)
  assert.equal(z.spieler[0].unverwundbar, 34);
  z = ticks(z, RECHTS, 34);
  assert.equal(z.spieler[0].unverwundbar, 0);
  assert.equal(z.spieler[0].herzen, 2);
});

// ---- Run vorbei und neuer Versuch ----
function letztesHerz() {
  const z = mitGegner(2.9, 2.5);
  z.spieler[0].herzen = 1;
  return Kern.tick(z, []); // Berührung nimmt das letzte Herz
}

// Nach dem Tod ist Bestätigen 45 Ticks lang gesperrt; dieser Zustand wartet die Sperre ab.
const entsperrt = () => ticks(letztesHerz(), [], 45);

test("Wenn das letzte Herz verloren geht, dann ist die Phase \"vorbei\" und es gibt 0 Herzen", () => {
  const z = letztesHerz();
  assert.equal(z.spieler[0].herzen, 0);
  assert.equal(z.phase, "vorbei");
});

test("Wenn der Run vorbei ist und keine Bestätigung kommt, dann ändert sich nichts", () => {
  const z = entsperrt();
  assert.deepStrictEqual(ticks(z, [{ rechts: true, schlagen: true, ziel: { x: 5.5, y: 2.5 } }], 10), z);
});

test("Wenn nach dem Run bestätigt wird, dann beginnt sofort ein neuer Run mit vollen Herzen, Startposition und allen Gegnern", () => {
  const z = Kern.tick(entsperrt(), BESTAETIGEN);
  const neu = imGegnerraum();
  assert.equal(z.phase, "spiel");
  assert.equal(z.spieler[0].herzen, 3);
  assert.equal(z.spieler[0].unverwundbar, 0);
  assert.equal(z.spieler[0].x, 2.5);
  assert.deepStrictEqual(z.gegner, neu.gegner);
  assert.deepStrictEqual(z.geschosse, []);
  assert.equal(z.tick, 0);
  assert.deepStrictEqual(z.raum, neu.raum);
});

test("Wenn der neue Run beginnt, dann ist der Zufall weitergedreht, aber bei gleichem Verlauf immer gleich", () => {
  const a = Kern.tick(entsperrt(), BESTAETIGEN);
  const b = Kern.tick(entsperrt(), BESTAETIGEN);
  assert.notEqual(a.zufall, entsperrt().zufall);
  assert.equal(a.zufall, b.zufall);
});

test("Wenn der Run vorbei ist und ein Klick (werfen) kommt, dann beginnt ebenfalls ein neuer Run", () => {
  const z = Kern.tick(entsperrt(), [{ werfen: true, ziel: { x: 5.5, y: 2.5 } }]);
  assert.equal(z.phase, "spiel");
  assert.equal(z.spieler[0].herzen, 3);
});

test("Wenn bestätigt wird, solange gespielt wird, dann ändert das nichts am Spiel", () => {
  const z = mitGegner(8.5, 2.5);
  assert.deepStrictEqual(Kern.tick(z, BESTAETIGEN), Kern.tick(z, []));
});

// ---- Zusammenspiel ----
test("Wenn eine lange Folge mit Gegnern, Treffern, Run-Ende und Neustart zweimal läuft, dann sind die Zustände gleich, JSON-fähig, und alte Zustände bleiben unverändert", () => {
  // Erst 100 Ticks werfen und schlagen (es gibt Treffer), dann nur noch stehen, pausieren und bestätigen.
  const aktiv = [{ werfen: true, schlagen: true, ziel: { x: 12.5, y: 6.5 } }];
  const passiv = [[{}], [{}], [{}], ESC, ESC, [{}], BESTAETIGEN];
  const eingabe = (i) => (i < 100 ? aktiv : passiv[i % passiv.length]);
  const lauf = (log) => {
    let z = Kern.neuesSpiel(5, { stockwerk: Kern.MINI_STOCKWERK });
    for (let i = 0; i < 1500; i++) {
      const kopie = JSON.stringify(z);
      const neu = Kern.tick(z, eingabe(i));
      assert.equal(JSON.stringify(z), kopie, `Tick ${i} hat den alten Zustand verändert`);
      if (log && neu.phase !== z.phase) log.push(neu.phase);
      z = neu;
    }
    return z;
  };
  const phasen = [];
  const a = lauf(phasen);
  assert.deepStrictEqual(a, lauf());
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), a);
  assert.ok(phasen.includes("vorbei"), "der Run endet irgendwann: " + phasen.join(","));
  assert.ok(phasen.filter((p) => p === "spiel").length >= 2, "und beginnt neu");
});

test("Wenn kein Raum übergeben wird, dann stehen im Spielraum 2 bis 3 Vokabelhefte mit mindestens 5 Kacheln Abstand zum Start", () => {
  const z = Kern.neuesSpiel(1, MINI_IM_SPIEL);
  assert.ok(z.gegner.length >= 2 && z.gegner.length <= 3, `Anzahl: ${z.gegner.length}`);
  for (const g of z.gegner) {
    assert.ok(Math.hypot(g.x - z.spieler[0].x, g.y - z.spieler[0].y) >= 5, `Gegner ${g.id} bei (${g.x}, ${g.y})`);
    assert.equal(z.raum.kacheln[Math.floor(g.y)][Math.floor(g.x)], "v");
  }
});

// ---- Nachbesserungen aus dem Review ----
test("Wenn Figur und Vokabelheft sich nur durch einen diagonalen Spalt zwischen zwei Tischen sehen, dann trifft der Schlag nicht", () => {
  // Tische bei Kacheln (3, 2) und (2, 3): die Strecke von (2.7, 2.7) nach (3.3, 3.3) geht genau durch den Punkt (3, 3)
  const z = spiel(["######", "#....#", "#..o.#", "#.o..#", "#S...v", "######"]);
  z.spieler[0].x = 2.7;
  z.spieler[0].y = 2.7;
  z.gegner[0].x = 3.3;
  z.gegner[0].y = 3.3;
  const ende = Kern.tick(z, [{ schlagen: true, ziel: { x: 3.3, y: 3.3 } }]);
  assert.equal(ende.gegner[0].leben, 3);
});

test("Wenn die Strecke von der Figur zum Vokabelheft knapp die Tischecke schneidet, dann trifft der Schlag nicht", () => {
  // Tisch bei Kachel (4, 2); die Strecke von (3.3, 2.2) nach (4.3, 3.3) schneidet ihn bei etwa (4.0, 2.9)
  const z = spiel(TISCHRAUM);
  z.spieler[0].x = 3.3;
  z.spieler[0].y = 2.2;
  z.gegner[0].x = 4.3;
  z.gegner[0].y = 3.3;
  const typ = Kern.GEGNERTYPEN.vokabelheft;
  const altesTempo = typ.tempo;
  try {
    typ.tempo = 0;
    const ende = Kern.tick(z, [{ schlagen: true, ziel: { x: 4.3, y: 3.3 } }]);
    assert.equal(ende.gegner[0].leben, 3);
  } finally {
    typ.tempo = altesTempo;
  }
});

test("Wenn die Strecke genau durch eine Kachelecke geht und beide Nachbarkacheln frei sind, dann trifft der Schlag", () => {
  const z = spiel(["######", "#....#", "#....#", "#....#", "#S...v", "######"]);
  z.spieler[0].x = 2.7;
  z.spieler[0].y = 2.7;
  z.gegner[0].x = 3.3;
  z.gegner[0].y = 3.3;
  assert.equal(Kern.tick(z, [{ schlagen: true, ziel: { x: 3.3, y: 3.3 } }]).gegner[0].leben, 1);
});

// ---- Mehrere Spieler: tote Spieler ----
// Zwei Spieler im Gegnerraum: Spieler 1 bei (2.5, 2.5), Spieler 2 weit rechts bei (8.5, 2.5).
function zweiSpieler() {
  const z = imGegnerraum();
  z.spieler = [z.spieler[0], { ...z.spieler[0], x: 8.5 }];
  z.gegner[0].x = 5.5; // genau in der Mitte, y wie die Spieler
  return z;
}
const WURF_UND_SCHLAG = { rechts: true, werfen: true, schlagen: true, ziel: { x: 3.5, y: 2.5 } };

test("Wenn ein Spieler 0 Herzen hat, dann läuft, wirft und schlägt er nicht mehr", () => {
  const z = zweiSpieler();
  z.spieler[0].herzen = 0;
  const ende = Kern.tick(z, [WURF_UND_SCHLAG, {}]);
  assert.equal(ende.spieler[0].x, 2.5);
  assert.equal(ende.spieler[0].schlag, null);
  assert.equal(ende.geschosse.length, 0);
});

test("Wenn ein Spieler 0 Herzen hat und der andere lebt, dann läuft der Verfolger zum lebenden Spieler", () => {
  const z = zweiSpieler();
  z.gegner[0].x = 4.0; // näher am toten Spieler 1 (Abstand 1.5) als am lebenden Spieler 2 (Abstand 4.5)
  z.spieler[0].herzen = 0;
  nahe(Kern.tick(z, [{}, {}]).gegner[0].x, 4.0 + 0.035);
});

test("Wenn ein Spieler 0 Herzen hat, dann wird er vom Gegner nicht mehr getroffen und die Herzen bleiben bei 0", () => {
  const z = zweiSpieler();
  z.gegner[0].x = 2.9;
  z.spieler[0].herzen = 0;
  z.spieler[1].x = 11;
  const ende = Kern.tick(z, [{}, {}]);
  assert.equal(ende.spieler[0].herzen, 0);
  assert.equal(ende.spieler[0].unverwundbar, 0);
});

test("Wenn ein Gegner mehr Schaden macht als Herzen übrig sind, dann bleiben es 0 Herzen und nie weniger", () => {
  const typ = Kern.GEGNERTYPEN.vokabelheft;
  const alterSchaden = typ.schaden;
  try {
    typ.schaden = 5;
    const z = mitGegner(2.9, 2.5);
    z.spieler[0].herzen = 2;
    const ende = Kern.tick(z, []);
    assert.equal(ende.spieler[0].herzen, 0);
    assert.equal(ende.phase, "vorbei");
  } finally {
    typ.schaden = alterSchaden;
  }
});

test("Wenn nur ein Spieler 0 Herzen hat, dann geht das Spiel weiter; erst wenn alle 0 haben, ist der Run vorbei", () => {
  const z = zweiSpieler();
  z.spieler[0].herzen = 0;
  assert.equal(Kern.tick(z, [{}, {}]).phase, "spiel");
  z.spieler[1].herzen = 0;
  assert.equal(Kern.tick(z, [{}, {}]).phase, "vorbei");
});

test("Wenn der letzte lebende Spieler sein letztes Herz verliert, dann ist der Run vorbei", () => {
  const z = zweiSpieler();
  z.spieler[0].herzen = 0;
  z.spieler[1].herzen = 1;
  z.gegner[0].x = 8.2;
  assert.equal(Kern.tick(z, [{}, {}]).phase, "vorbei");
});

// ---- Geschosse: Richtung und Radius ----
test("Wenn ein Gegner 0.2 hinter der Figur steht, dann trifft ihn ein Wurf nach vorn nicht", () => {
  const z = mitGegner(2.3, 2.5); // Figur bei (2.5, 2.5), Gegner links dahinter
  z.spieler[0].unverwundbar = 50; // sonst verlöre die Figur Herzen; hier zählt nur das Geschoss
  const ende = Kern.tick(z, WURF_NACH_RECHTS);
  assert.equal(ende.gegner[0].leben, 3);
  assert.equal(ende.geschosse.length, 1);
});

test("Wenn der Gegner 0.2 vor der Figur steht, dann trifft ihn der Wurf nach vorn", () => {
  const z = mitGegner(2.7, 2.5);
  z.spieler[0].unverwundbar = 50;
  const ende = Kern.tick(z, WURF_NACH_RECHTS);
  assert.equal(ende.gegner[0].leben, 2);
  assert.equal(ende.geschosse.length, 0);
});

// ---- Run vorbei: Sperre gegen versehentliches Weiterklicken ----
test("Wenn im ersten Tick nach dem Tod bestätigt wird, dann bleibt es bei \"vorbei\"; nach 45 Ticks beginnt ein neuer Run", () => {
  const tot = letztesHerz();
  assert.equal(Kern.tick(tot, BESTAETIGEN).phase, "vorbei");
  const gesperrt = ticks(tot, BESTAETIGEN, 45); // Ticks 1 bis 45 nach dem Tod: alle gesperrt
  assert.equal(gesperrt.phase, "vorbei");
  const neu = Kern.tick(ticks(tot, [{}], 45), BESTAETIGEN); // der 46. Tick darf bestätigen
  assert.equal(neu.phase, "spiel");
  assert.equal(neu.spieler[0].herzen, 3);
});

// ---- Lücken, die Mutationen aufgedeckt haben ----
// Läuft f mit einem stehenden Gegner (Tempo 0), damit nur zählt, was andere Regeln mit ihm tun.
function mitStehendemGegner(f) {
  const typ = Kern.GEGNERTYPEN.vokabelheft;
  const altesTempo = typ.tempo;
  try {
    typ.tempo = 0;
    f();
  } finally {
    typ.tempo = altesTempo;
  }
}

test("Wenn der Verfolger an der Unterseite einer Tischreihe schräg nach oben will, dann läuft er unten entlang bis zur Lücke und erreicht die Figur (ab #25)", () => {
  // Tische in Kachelreihe 2 (x von 2 bis 10); unter ihnen ist Reihe 3. Die Figur steht links oben bei (1.5, 2.5).
  const z = spiel(["############", "#..........#", "#.oooooooo.#", "#..........#", "#S........v#", "############"]);
  z.gegner[0].x = 8.5;
  z.gegner[0].y = 3.3; // bündig unter dem Tisch (Tischkante y = 3, dazu der Radius 0.3)
  z.spieler[0].x = 1.5;
  z.spieler[0].y = 2.5;
  z.spieler[0].herzen = 99;
  const nach30 = ticks(z, [], 30).gegner[0];
  assert.ok(nach30.x < 8.5 - 0.9, `x = ${nach30.x}`); // es kommt voran, statt unter dem Tisch zu kleben
  const { kleinster } = lauf(z, 600, [[2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2], [8, 2], [9, 2]]);
  assert.ok(kleinster <= RADIUS_SUMME + 1e-6, `kleinster Abstand ${kleinster}`);
});

test("Wenn zwei Spieler leben, dann läuft der Verfolger zum näheren von beiden", () => {
  const nah1 = zweiSpieler();
  nah1.gegner[0].x = 4.0; // Abstand 1.5 zu Spieler 1, 4.5 zu Spieler 2
  nahe(Kern.tick(nah1, [{}, {}]).gegner[0].x, 4.0 - 0.035);
  const nah2 = zweiSpieler();
  nah2.gegner[0].x = 7.0;
  nahe(Kern.tick(nah2, [{}, {}]).gegner[0].x, 7.0 + 0.035);
});

test("Wenn ein Geschoss in 0.4 Abstand quer an der Mitte des Gegners vorbeifliegt, dann trifft es mit seinem Radius; bei 0.45 nicht", () => {
  mitStehendemGegner(() => {
    const flug = (versatz) => {
      const z = mitGegner(5.0, 2.5);
      z.geschosse = [{ x: 3.0, y: 2.5 + versatz, vx: 0.25, vy: 0, radius: 0.12 }];
      return ticks(z, [], 10).gegner[0].leben; // das Geschoss ist bei x = 5.5 längst vorbei
    };
    assert.equal(flug(0.4), 2); // 0.4 < 0.12 + 0.3
    assert.equal(flug(0.45), 3); // 0.45 > 0.42
  });
});

test("Wenn ein schnelles Geschoss mitten im Tick über den Gegner fliegt, dann trifft es ihn und verschwindet", () => {
  mitStehendemGegner(() => {
    const z = mitGegner(4.0, 2.5);
    z.geschosse = [{ x: 3.0, y: 2.5, vx: 1.8, vy: 0, radius: 0.12 }]; // endet bei x = 4.8, weit hinter dem Gegner
    const ende = Kern.tick(z, []);
    assert.equal(ende.gegner[0].leben, 2);
    assert.equal(ende.geschosse.length, 0);
  });
});

test("Wenn zwei Geschosse im selben Tick denselben letzten Treffer ausmachen würden, dann fliegt das zweite durch den besiegten Gegner", () => {
  mitStehendemGegner(() => {
    const z = mitGegner(4.0, 2.5);
    z.gegner[0].leben = 1;
    z.geschosse = [
      { x: 3.5, y: 2.5, vx: 0.25, vy: 0, radius: 0.12 },
      { x: 3.5, y: 2.5, vx: 0.25, vy: 0, radius: 0.12 },
    ];
    const ende = Kern.tick(z, []);
    assert.deepStrictEqual(ende.gegner, []);
    assert.equal(ende.geschosse.length, 1);
  });
});

test("Wenn die Mitte des Trefferbereichs in der Wand liegt, Figur und Gegner sich aber frei sehen, dann trifft der Schlag", () => {
  // Figur in der Ecke (1.3, 1.3); Schlag schräg nach oben rechts: Mitte bei (1.93, 0.99) liegt schon in der oberen Wand.
  const z = spiel(["########", "#......#", "#......#", "#S....v#", "########"]);
  z.spieler[0].x = 1.3;
  z.spieler[0].y = 1.3;
  z.gegner[0].x = 2.2;
  z.gegner[0].y = 1.4;
  const ende = Kern.tick(z, [{ schlagen: true, ziel: { x: 2.3, y: 0.8 } }]);
  assert.ok(ende.spieler[0].schlag.y < 1, "die Schlagmitte liegt in der Wand");
  assert.equal(ende.gegner[0].leben, 1);
});

test("Wenn der Schlag den Gegner im selben Tick besiegt, dann kostet seine Berührung kein Herz", () => {
  const z = mitGegner(2.9, 2.5); // berührt die Figur
  z.gegner[0].leben = 2;
  const ende = Kern.tick(z, SCHLAG_NACH_RECHTS);
  assert.deepStrictEqual(ende.gegner, []);
  assert.equal(ende.spieler[0].herzen, 3);
  assert.equal(ende.spieler[0].unverwundbar, 0);
});

test("Wenn zwei Vokabelhefte die Figur im selben Tick berühren, dann geht genau 1 Herz verloren", () => {
  const z = mitGegner(2.9, 2.5);
  z.gegner.push({ ...z.gegner[0], id: 1, x: 2.1 });
  const ende = Kern.tick(z, []);
  assert.equal(ende.spieler[0].herzen, 2);
  assert.equal(ende.spieler[0].unverwundbar, 60);
});

test("Wenn die Strecke genau durch eine Kachelecke geht und nur eine der beiden Nachbarkacheln fest ist, dann trifft der Schlag nicht", () => {
  for (const raum of [
    ["######", "#....#", "#..o.#", "#....#", "#S...v", "######"], // Tisch rechts oberhalb der Ecke (3, 3)
    ["######", "#....#", "#....#", "#.o..#", "#S...v", "######"], // Tisch links unterhalb der Ecke
  ]) {
    const z = spiel(raum);
    z.spieler[0].x = 2.7;
    z.spieler[0].y = 2.7;
    z.gegner[0].x = 3.3;
    z.gegner[0].y = 3.3;
    // das Heft steht still, sonst rutscht es am Tisch entlang und die Strecke geht nicht mehr genau durch die Ecke
    mitStehendemGegner(() => {
      assert.equal(Kern.tick(z, [{ schlagen: true, ziel: { x: 3.3, y: 3.3 } }]).gegner[0].leben, 3);
    });
  }
});

// ---- Wegfindung, Abstand und Rand (#25) ----
// Gegner werden direkt hingestellt; die Figur (Start S) steht still. Hilfen arbeiten nur mit Zustand und Tick.
const RADIUS_SUMME = 0.6; // Gegnerradius 0.3 + Figurradius 0.3
const abstandZurFigur = (z, k = 0) => Math.hypot(z.gegner[k].x - z.spieler[0].x, z.gegner[k].y - z.spieler[0].y);
// Ragt das Quadrat des Gegners in die Kachel (i, j)?
const ragtIn = (g, i, j, r = 0.3) => g.x + r > i + 1e-9 && g.x - r < i + 1 - 1e-9 && g.y + r > j + 1e-9 && g.y - r < j + 1 - 1e-9;
// Läuft n Ticks; liefert den kleinsten Abstand zur Figur und prüft nebenbei, dass der Gegner nie in einer Kachel steckt.
function lauf(z, n, fest = []) {
  let kleinster = Infinity;
  for (let t = 0; t < n; t++) {
    z = Kern.tick(z, []);
    for (const g of z.gegner) for (const [i, j] of fest) assert.ok(!ragtIn(g, i, j), `Tick ${t}: (${g.x}, ${g.y}) steckt in Kachel (${i}, ${j})`);
    if (z.gegner.length) kleinster = Math.min(kleinster, abstandZurFigur(z));
  }
  return { z, kleinster };
}
// Figur still bei (2.5, 2.5); Tisch (6, 2) genau dazwischen; Heft rechts davon
const TISCH_DAZWISCHEN = ["##########", "#........#", "#.S...o.v#", "#........#", "##########"];

test("Wenn ein Tisch zwischen Heft und Figur steht, dann läuft das Heft um den Tisch herum und erreicht die Figur", () => {
  const z = spiel(TISCH_DAZWISCHEN);
  z.spieler[0].herzen = 99; // die Figur soll beim Warten nicht ausscheiden
  const { kleinster } = lauf(z, 600, [[6, 2]]);
  assert.ok(kleinster <= RADIUS_SUMME + 1e-6, `kleinster Abstand ${kleinster}`);
});

test("Wenn die Luftlinie frei ist, dann läuft das Heft pro Tick genau 0.035 direkt auf die Figur zu", () => {
  const z = spiel(["##########", "#........#", "#.S.....v#", "#.....o..#", "#........#", "##########"]); // Tisch liegt nicht im Weg
  z.gegner[0].y = 1.5; // Figur (2.5, 2.5), Heft (8.5, 1.5)
  const g = Kern.tick(z, []).gegner[0];
  nahe(Math.hypot(g.x - 8.5, g.y - 1.5), 0.035);
  nahe((8.5 - g.x) / (g.y - 1.5), 6, 1e-6); // Richtung (-6, 1) genau zur Figurmitte
});

test("Wenn die Luftlinie nur knapp an einer Tischecke vorbeiführt, das Heft aber nicht vorbeipasst, dann bleibt es nicht an der Ecke hängen", () => {
  // Tisch (4, 1). Figur (2.5, 3.5) und Heft (5.5, 0.5+...): die Mittellinie streift die Ecke (4, 2), das Quadrat des Hefts stößt an
  const z = spiel(["#########", "#...o...#", "#.......#", "#.......#", "#.S.....#", "#########"]);
  z.spieler[0].herzen = 99;
  z.spieler[0].x = 2.5;
  z.spieler[0].y = 3.5;
  z.gegner = [{ id: 0, typ: "vokabelheft", x: 5.5, y: 1.3, leben: 3, blinken: 0 }];
  const { kleinster } = lauf(z, 300, [[4, 1]]);
  assert.ok(kleinster <= RADIUS_SUMME + 1e-6, `kleinster Abstand ${kleinster}`);
});

test("Wenn die Figur hinter der Tischgruppe im Spielraum steht, dann wird sie binnen 10 Sekunden erreicht", () => {
  const z = Kern.neuesSpiel(1, MINI_IM_SPIEL);
  // Figur (3.5, 6.5) steht still; das Heft auf (9.5, 6.5) liegt hinter dem Tisch (8, 6) in einer Linie mit der Figur
  z.spieler[0].herzen = 99;
  z.gegner = [{ id: 0, typ: "vokabelheft", x: 9.5, y: 6.5, leben: 3, blinken: 0 }];
  const { kleinster } = lauf(z, 600, [[7, 4], [8, 4], [8, 6], [11, 8], [12, 8]]);
  assert.ok(kleinster <= RADIUS_SUMME + 1e-6, `kleinster Abstand ${kleinster}`);
});

test("Wenn es keinen Weg zur Figur gibt, dann bleibt das Heft stehen", () => {
  // Die Figur ist von Tischen eingemauert
  const z = spiel(["##########", "#..ooo...#", "#..oSo..v#", "#..ooo...#", "##########"]);
  const vorher = { x: z.gegner[0].x, y: z.gegner[0].y };
  const ende = ticks(z, [], 120).gegner[0];
  assert.equal(ende.x, vorher.x);
  assert.equal(ende.y, vorher.y);
});

test("Wenn zwei Hefte an derselben Stelle stehen, dann haben sie nach einigen Ticks mindestens ihre Radien Abstand", () => {
  const z = spiel(["##############", "#............#", "#.S..........#", "#............#", "##############"]);
  z.gegner = [0, 1].map((id) => ({ id, typ: "vokabelheft", x: 10.5, y: 2.5, leben: 3, blinken: 0 }));
  z.spieler[0].herzen = 99;
  const ende = ticks(z, [], 5);
  const d = Math.hypot(ende.gegner[0].x - ende.gegner[1].x, ende.gegner[0].y - ende.gegner[1].y);
  assert.ok(d >= RADIUS_SUMME - 1e-9, `Abstand ${d}`);
});

test("Wenn sich Hefte beim Laufen zur Figur drängen, dann stapeln sie sich nicht", () => {
  const z = spiel(["##############", "#............#", "#.S..........#", "#............#", "##############"]);
  z.gegner = [0, 1, 2].map((id) => ({ id, typ: "vokabelheft", x: 11.5, y: 2.5, leben: 3, blinken: 0 }));
  z.spieler[0].herzen = 99;
  const ende = ticks(z, [], 400);
  for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) {
    const d = Math.hypot(ende.gegner[a].x - ende.gegner[b].x, ende.gegner[a].y - ende.gegner[b].y);
    assert.ok(d >= RADIUS_SUMME - 1e-6, `Abstand ${a}-${b}: ${d}`);
  }
  for (let k = 0; k < 3; k++) assert.ok(abstandZurFigur(ende, k) >= RADIUS_SUMME - 1e-6, `Abstand ${k} zur Figur: ${abstandZurFigur(ende, k)}`);
});

test("Wenn sich zwei Hefte in einem Gang an der Wand überlappen, dann wird keines in die Wand geschoben", () => {
  const z = spiel(["##########", "#S.......#", "#.......v#", "##########"]);
  // Zwei Hefte in der unteren Reihe, beide dicht an der unteren Wand (y = 3 - 0.3)
  z.gegner = [
    { id: 0, typ: "vokabelheft", x: 6.0, y: 2.7, leben: 3, blinken: 0 },
    { id: 1, typ: "vokabelheft", x: 6.1, y: 2.7, leben: 3, blinken: 0 },
  ];
  z.spieler[0].herzen = 99;
  for (let t = 0; t < 200; t++) {
    const n = Kern.tick(z, []);
    for (const g of n.gegner) {
      assert.ok(g.y + 0.3 <= 3 + 1e-9 && g.y - 0.3 >= 1 - 1e-9, `y = ${g.y}`);
      assert.ok(g.x - 0.3 >= 1 - 1e-9 && g.x + 0.3 <= 9 + 1e-9, `x = ${g.x}`);
    }
    z.gegner = n.gegner;
    z.tick = n.tick;
    z.spieler = n.spieler;
  }
});

test("Wenn ein Heft die Figur berührt, dann bleibt es am Rand der Figur stehen statt in ihre Mitte zu laufen", () => {
  const z = spiel(GEGNERRAUM);
  z.spieler[0].herzen = 99;
  const { z: ende } = lauf(z, 400);
  nahe(abstandZurFigur(ende), RADIUS_SUMME, 1e-6);
  nahe(ende.gegner[0].y, 2.5);
});

test("Wenn das Heft am Rand der Figur steht, dann kostet die Berührung weiter Herzen", () => {
  const z = spiel(GEGNERRAUM);
  const ende = ticks(z, [], 400);
  assert.equal(ende.spieler[0].herzen, 0); // 3 Herzen, je 60 Ticks Unverwundbarkeit: nach 400 Ticks vorbei
  assert.equal(ende.phase, "vorbei");
});

test("Wenn zwei Spiele mit demselben Seed mehrere Gegner im Spielraum haben, dann sind die Zustände nach 2000 Ticks gleich", () => {
  const lauf2000 = () => {
    let z = Kern.neuesSpiel(7, MINI_IM_SPIEL);
    z.spieler[0].herzen = 999;
    for (let t = 0; t < 2000; t++) z = Kern.tick(z, [{ rechts: t % 300 < 150, unten: t % 200 < 100 }]);
    return z;
  };
  const a = lauf2000();
  assert.equal(a.gegner.length, 3);
  assert.deepStrictEqual(a, lauf2000());
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), a);
});

// ---------- Gegenstände (#10) ----------
// Raum mit einem Gegenstand-Zeichen 'g' (Boden, Typ zufällig aus dem Seed). Start (1.5, 1.5), g bei (5.5, 1.5).
const GEGENSTANDRAUM = [
  "##########",
  "#.S...g..#",
  "#........#",
  "##########",
];
const ALLE_TYPEN = ["apfel", "herz", "turnschuh", "stift", "lineal"];
// Ein Zustand mit genau einem gewünschten Gegenstand an (x, y); Rest wie neues Spiel
function mitGegenstand(typ, x, y, aenderung) {
  const z = Kern.neuesSpiel(1, { raum: GEGENSTANDRAUM, phase: "spiel" });
  const s = { ...z.spieler[0], x: 1.5, y: 1.5, ...(aenderung || {}) };
  return { ...z, spieler: [s], gegenstaende: [{ id: 0, typ, x, y }] };
}
const auf = (typ, aenderung) => mitGegenstand(typ, 1.5, 1.5, aenderung); // direkt unter der Figur

test("Wenn der Raum ein 'g' enthält, dann liegt dort ein Gegenstand mit einem bekannten Typ", () => {
  const z = Kern.neuesSpiel(7, { raum: GEGENSTANDRAUM, phase: "spiel" });
  assert.equal(z.gegenstaende.length, 1);
  assert.equal(z.gegenstaende[0].x, 6.5);
  assert.equal(z.gegenstaende[0].y, 1.5);
  assert.ok(ALLE_TYPEN.includes(z.gegenstaende[0].typ), z.gegenstaende[0].typ);
});

test("Wenn das Spiel mit gleichem Seed erzeugt wird, dann liegen dieselben Gegenstände darin", () => {
  const a = Kern.neuesSpiel(42, { raum: GEGENSTANDRAUM });
  const b = Kern.neuesSpiel(42, { raum: GEGENSTANDRAUM });
  assert.deepEqual(a.gegenstaende, b.gegenstaende);
  assert.equal(a.zufall, b.zufall);
});

test("Wenn viele verschiedene Seeds benutzt werden, dann kommen alle Typen vor und keiner fast immer", () => {
  const zaehler = {};
  for (let seed = 1; seed <= 500; seed++) {
    const typ = Kern.neuesSpiel(seed, { raum: GEGENSTANDRAUM }).gegenstaende[0].typ;
    zaehler[typ] = (zaehler[typ] || 0) + 1;
  }
  for (const typ of ALLE_TYPEN) assert.ok(zaehler[typ] > 40, `${typ}: ${zaehler[typ]}`);
});

test("Wenn kein 'g' im Raum ist, dann liegt kein Gegenstand darin", () => {
  assert.deepEqual(spiel(TESTRAUM).gegenstaende, []);
});

test("Wenn der Spielraum erzeugt wird, dann liegen darin ein oder zwei Gegenstände auf Boden, und die Figur hat nichts gesammelt", () => {
  const z = Kern.neuesSpiel(3, MINI_IM_SPIEL);
  assert.ok(z.gegenstaende.length >= 1 && z.gegenstaende.length <= 2);
  for (const g of z.gegenstaende) assert.equal(z.raum.kacheln[Math.floor(g.y)][Math.floor(g.x)], "g");
  assert.deepEqual(z.spieler[0].gesammelt, {});
  assert.equal(z.meldung, null);
});

test("Wenn ein Gegenstand 'g' im Raum liegt, dann ist seine Kachel Boden: die Figur läuft darüber", () => {
  const z = Kern.neuesSpiel(1, { raum: GEGENSTANDRAUM, phase: "spiel" });
  const ende = ticks(z, RECHTS, 80).spieler[0]; // 80 × 0.08 = 6.4 Kacheln, über 'g' bei x 6 bis 7 hinweg
  assert.ok(ende.x > 7);
});

// Ein Gegner, der im Raum steht (x, y) und noch Leben hat
const SCHADENRAUM = ["##########", "#........#", "#.S......#", "#........#", "##########"];
function mitZehnLeben(x, y, spielerFelder) {
  const z = Kern.neuesSpiel(1, { raum: SCHADENRAUM, phase: "spiel" });
  const s = { ...z.spieler[0], ...(spielerFelder || {}) };
  return { ...z, spieler: [s], gegner: [{ id: 0, typ: "vokabelheft", x, y, leben: 10, blinken: 0 }] };
}

test("Wenn der Wurf-Schaden der Figur 3 ist, dann nimmt ein Treffer des Geschosses 3 Leben", () => {
  const z = mitZehnLeben(5.5, 2.5, { wurfSchaden: 3 });
  const ende = ticks(z, [{ werfen: true, ziel: { x: 7.5, y: 2.5 } }], 15);
  assert.equal(ende.gegner[0].leben, 7);
});

test("Wenn die Figur nichts aufgehoben hat, dann nimmt ein Wurf 1 Leben und ein Schlag 2 Leben", () => {
  const w = ticks(mitZehnLeben(5.5, 2.5), [{ werfen: true, ziel: { x: 7.5, y: 2.5 } }], 15);
  assert.equal(w.gegner[0].leben, 9);
  const sch = Kern.tick(mitZehnLeben(3.5, 2.5), [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]);
  assert.equal(sch.gegner[0].leben, 8);
});

test("Wenn der Schlag-Schaden der Figur 4 ist, dann nimmt ein Schlag 4 Leben", () => {
  const z = mitZehnLeben(3.5, 2.5, { schlagSchaden: 4 });
  const ende = Kern.tick(z, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]);
  assert.equal(ende.gegner[0].leben, 6);
});

test("Wenn der Spieler über einen Gegenstand läuft, dann ist der Gegenstand weg und die Wirkung angewendet", () => {
  const z = mitGegenstand("turnschuh", 1.6, 1.5);
  const tempo = z.spieler[0].tempo;
  const ende = Kern.tick(z, undefined);
  assert.deepEqual(ende.gegenstaende, []);
  nahe(ende.spieler[0].tempo, tempo + 0.01);
  assert.deepEqual(ende.spieler[0].gesammelt, { turnschuh: 1 });
});

test("Wenn der Gegenstand weiter als 0.6 von der Figur liegt, dann bleibt er liegen", () => {
  const z = mitGegenstand("turnschuh", 2.2, 1.5);
  const ende = Kern.tick(z, undefined);
  assert.equal(ende.gegenstaende.length, 1);
  assert.deepEqual(ende.spieler[0].gesammelt, {});
});

test("Wenn der Spieler zweimal Turnschuhe aufhebt, dann ist sein Tempo zweimal um 0.01 erhöht", () => {
  const z = mitGegenstand("turnschuh", 1.5, 1.5);
  const tempo = z.spieler[0].tempo;
  const zwei = { ...z, gegenstaende: [{ id: 0, typ: "turnschuh", x: 1.5, y: 1.5 }, { id: 1, typ: "turnschuh", x: 1.5, y: 1.5 }] };
  const ende = Kern.tick(zwei, undefined);
  assert.equal(ende.spieler[0].gesammelt.turnschuh, 2);
  nahe(ende.spieler[0].tempo, tempo + 0.02);
});

test("Wenn der Spieler ein Herz aufhebt, dann hat er ein Herz und ein Maximum mehr", () => {
  const ende = Kern.tick(auf("herz", { herzen: 2, herzenMax: 3 }), undefined);
  assert.equal(ende.spieler[0].herzen, 3);
  assert.equal(ende.spieler[0].herzenMax, 4);
  assert.deepEqual(ende.gegenstaende, []);
});

test("Wenn der Spieler einen Apfel aufhebt, dann hat er ein Herz mehr, höchstens bis zum Maximum", () => {
  const ende = Kern.tick(auf("apfel", { herzen: 2, herzenMax: 3 }), undefined);
  assert.equal(ende.spieler[0].herzen, 3);
  assert.equal(ende.spieler[0].herzenMax, 3);
  assert.deepEqual(ende.gegenstaende, []);
});

test("Wenn die Herzen voll sind, dann wird ein Apfel nicht aufgehoben", () => {
  const z = auf("apfel", { herzen: 3, herzenMax: 3 });
  const ende = Kern.tick(z, undefined);
  assert.equal(ende.gegenstaende.length, 1);
  assert.deepEqual(ende.spieler[0].gesammelt, {});
  assert.equal(ende.meldung, null);
});

test("Wenn ein Apfel aufgehoben wird, dann geht das auch beliebig oft", () => {
  let z = auf("apfel", { herzen: 1, herzenMax: 9, gesammelt: { apfel: 50 } });
  z = Kern.tick(z, undefined);
  assert.equal(z.spieler[0].herzen, 2);
  assert.equal(z.spieler[0].gesammelt.apfel, 51);
});

test("Wenn ein Typ seine maxStufe erreicht hat, dann bleibt der Gegenstand liegen", () => {
  const z = auf("lineal", { gesammelt: { lineal: 2 }, schlagSchaden: 4 });
  const ende = Kern.tick(z, undefined);
  assert.equal(ende.gegenstaende.length, 1);
  assert.equal(ende.spieler[0].schlagSchaden, 4);
  assert.equal(ende.spieler[0].gesammelt.lineal, 2);
});

test("Wenn der Spieler einen Bleistift aufhebt, dann steigt sein Wurf-Schaden um 1 und er trifft stärker", () => {
  let z = Kern.tick(auf("stift"), undefined);
  assert.equal(z.spieler[0].wurfSchaden, 2);
  z = Kern.tick(auf("stift", { wurfSchaden: 2, gesammelt: { stift: 1 } }), undefined);
  assert.equal(z.spieler[0].wurfSchaden, 3);
});

test("Wenn der Spieler ein Lineal aufhebt, dann steigt sein Schlag-Schaden um 1", () => {
  const ende = Kern.tick(auf("lineal"), undefined);
  assert.equal(ende.spieler[0].schlagSchaden, 3);
});

test("Wenn ein Gegenstand aufgehoben wird, dann zeigt die Meldung Name und Wirkung für 120 Ticks", () => {
  let z = Kern.tick(auf("turnschuh"), undefined);
  assert.deepEqual(z.meldung, { text: "Turnschuh: schneller laufen", ticksRest: 120 });
  z = Kern.tick(z, undefined);
  assert.equal(z.meldung.ticksRest, 119);
  z = ticks(z, undefined, 118);
  assert.equal(z.meldung.ticksRest, 1);
  z = Kern.tick(z, undefined);
  assert.equal(z.meldung, null);
});

test("Wenn eine neue Meldung kommt, dann ersetzt sie die alte", () => {
  let z = Kern.tick(auf("turnschuh"), undefined);
  z = ticks(z, undefined, 30);
  z = Kern.tick({ ...z, gegenstaende: [{ id: 5, typ: "lineal", x: z.spieler[0].x, y: z.spieler[0].y }] }, undefined);
  assert.deepEqual(z.meldung, { text: "Lineal: Schlag macht mehr Schaden", ticksRest: 120 });
});

test("Wenn die Figur ausgeschieden ist, dann hebt sie nichts auf", () => {
  const ende = Kern.tick(auf("turnschuh", { herzen: 0 }), undefined);
  assert.equal(ende.gegenstaende.length, 1);
});

test("Wenn Titel oder Pause ist, dann wird nichts aufgehoben", () => {
  for (const phase of ["titel", "pause"]) {
    const ende = Kern.tick({ ...auf("turnschuh"), phase }, undefined);
    assert.equal(ende.gegenstaende.length, 1, phase);
    assert.deepEqual(ende.spieler[0].gesammelt, {}, phase);
  }
});

test("Wenn nach dem Run ein neuer beginnt, dann liegen die Gegenstände wieder da und gesammelt ist leer", () => {
  let z = Kern.tick(auf("turnschuh"), undefined);
  z = { ...z, phase: "vorbei", sperre: 0 };
  const neu = Kern.tick(z, [{ bestaetigen: true }]);
  assert.equal(neu.phase, "spiel");
  assert.equal(neu.gegenstaende.length, 1);
  assert.deepEqual(neu.spieler[0].gesammelt, {});
  assert.equal(neu.meldung, null);
});

test("Wenn der Wurf-Schaden gestiegen ist, dann wirkt der Bleistift beim nächsten Treffer", () => {
  let z = mitZehnLeben(5.5, 2.5);
  z = { ...z, gegenstaende: [{ id: 0, typ: "stift", x: 2.5, y: 2.5 }] };
  z = Kern.tick(z, undefined); // aufgehoben
  z = ticks(z, [{ werfen: true, ziel: { x: 7.5, y: 2.5 } }], 15);
  assert.equal(z.gegner[0].leben, 8);
});

test("Wenn ein Gegenstand nur als Datensatz neu angelegt wird, dann kann er im Spiel erscheinen und wirkt", () => {
  Kern.GEGENSTAENDE.testbuch = { name: "Testbuch", beschreibung: "mehr Herzen-Maximum", wirkung: { herzenMax: 2 }, maxStufe: 1,
                                 bild: "items/gibtesnicht", farbe: "#000000", freischaltung: null };
  try {
    // Er erscheint zufällig als 'g' ...
    const typen = new Set();
    for (let seed = 1; seed <= 300; seed++) typen.add(Kern.neuesSpiel(seed, { raum: GEGENSTANDRAUM }).gegenstaende[0].typ);
    assert.ok(typen.has("testbuch"));
    // ... und wirkt beim Aufheben
    const ende = Kern.tick(auf("testbuch"), undefined);
    assert.equal(ende.spieler[0].herzenMax, 5);
    assert.equal(ende.meldung.text, "Testbuch: mehr Herzen-Maximum");
  } finally {
    delete Kern.GEGENSTAENDE.testbuch;
  }
});

// Ein Gegner mit 1 Leben steht eine Kachel vor der Figur; ein Schlag besiegt ihn.
function besiegen(seed) {
  const z = mitZehnLeben(3.5, 2.5);
  const start = { ...z, zufall: seed, gegner: [{ ...z.gegner[0], leben: 1 }] };
  return Kern.tick(start, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]);
}

test("Wenn ein Gegner besiegt wird, dann ist er weg und ein Drop liegt an seiner Stelle auf Boden", () => {
  let mit = null;
  for (let seed = 1; seed <= 100 && !mit; seed++) {
    const ende = besiegen(seed);
    assert.equal(ende.gegner.length, 0);
    if (ende.gegenstaende.length) mit = ende;
  }
  assert.ok(mit, "bei 100 Seeds fällt mindestens einmal etwas");
  const g = mit.gegenstaende[0];
  assert.ok(Math.abs(g.x - 3.5) < 0.1 && Math.abs(g.y - 2.5) < 0.1, `${g.x}, ${g.y}`);
  assert.equal(mit.raum.kacheln[Math.floor(g.y)][Math.floor(g.x)], ".");
  assert.ok(ALLE_TYPEN.includes(g.typ));
  assert.equal(g.id, mit.naechsteGegenstandId - 1);
});

test("Wenn viele Gegner besiegt werden, dann fällt in etwa 25 % der Fälle ein Gegenstand", () => {
  assert.equal(Kern.DROP_CHANCE, 0.25);
  let drops = 0;
  const n = 1000;
  for (let seed = 1; seed <= n; seed++) drops += besiegen(seed).gegenstaende.length;
  assert.ok(drops > n * 0.2 && drops < n * 0.3, `${drops} von ${n}`);
});

test("Wenn derselbe Gegner mit gleichem Zufallsstand besiegt wird, dann fällt dasselbe", () => {
  for (let seed = 1; seed <= 30; seed++) assert.deepEqual(besiegen(seed), besiegen(seed));
});

test("Wenn viele Drops fallen, dann kommen alle Gegenstandstypen vor", () => {
  const typen = new Set();
  for (let seed = 1; seed <= 400; seed++) for (const g of besiegen(seed).gegenstaende) typen.add(g.typ);
  assert.deepEqual([...typen].sort(), [...ALLE_TYPEN].sort());
});

test("Wenn ein Gegner nur getroffen, aber nicht besiegt wird, dann fällt nichts und der Zufall bleibt", () => {
  const z = mitZehnLeben(3.5, 2.5);
  const ende = Kern.tick(z, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]);
  assert.deepEqual(ende.gegenstaende, []);
  assert.equal(ende.zufall, z.zufall);
});

test("Wenn der Zustand mehrere Ticks gelaufen ist, dann ist er JSON-fähig und der Tick verändert den alten nicht", () => {
  const z = ticks(auf("turnschuh"), [{ rechts: true }], 10); // Aufheben, Meldung läuft herunter
  assert.deepEqual(JSON.parse(JSON.stringify(z)), z);
  const alt = auf("herz");
  const davor = JSON.stringify(alt);
  const weiter = ticks(alt, [{ rechts: true }], 10);
  assert.equal(JSON.stringify(alt), davor);
  assert.notEqual(JSON.stringify(weiter), davor);
  const k = ticks(besiegen(3), [], 10); // nach dem Drop weiterlaufen
  assert.deepEqual(JSON.parse(JSON.stringify(k)), k);
});

test("Wenn der Tick läuft, dann bleiben Gegenstands-Felder des alten Zustands unverändert (auch bei Drop und Aufheben)", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const z = mitZehnLeben(3.5, 2.5);
    const start = { ...z, zufall: seed, gegner: [{ ...z.gegner[0], leben: 1 }], gegenstaende: [{ id: 0, typ: "apfel", x: 2.5, y: 2.5 }],
                    spieler: [{ ...z.spieler[0], herzen: 1 }] };
    const davor = JSON.stringify(start);
    Kern.tick(start, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]);
    assert.equal(JSON.stringify(start), davor);
  }
});

// ---- Befunde aus der Prüfung zu #25 und #10 ----
test("Wenn die Figur so steht, dass das Heft mit 0.005 in die Tischreihe ragt, dann bleibt es nicht an der Tischkante hängen", () => {
  const z = spiel(["##########", "#........#", "#.S......#", "#....o...#", "#........#", "##########"]);
  z.spieler[0].y = 2.705; // Quadrat der Figur ragt 0.005 in die Reihe des Tischs (Kachel (5, 3))
  z.spieler[0].herzen = 99;
  z.gegner = [{ id: 0, typ: "vokabelheft", x: 8.5, y: 2.705, leben: 3, blinken: 0 }];
  const { kleinster } = lauf(z, 600, [[5, 3]]);
  assert.ok(kleinster <= RADIUS_SUMME + 1e-6, `kleinster Abstand ${kleinster}`);
});

// Hefte laufen auf eine stillstehende Figur zu; nach jedem Tick hält jedes Heft mindestens die Radiensumme Abstand.
function abstandNachJedemTick(z, ticksAnzahl) {
  z.spieler[0].herzen = 99;
  const f = z.spieler[0];
  let kleinster = Infinity;
  for (let t = 0; t < ticksAnzahl; t++) {
    z = Kern.tick(z, []);
    for (const g of z.gegner) kleinster = Math.min(kleinster, Math.hypot(g.x - f.x, g.y - f.y));
    assert.ok(kleinster >= RADIUS_SUMME - 1e-6, `Tick ${t}: Abstand ${kleinster}`);
  }
}
const heft = (id, x, y) => ({ id, typ: "vokabelheft", x, y, leben: 3, blinken: 0 });

test("Wenn 3 oder 5 Hefte im offenen Raum auf die stillstehende Figur zulaufen, dann wird keines in die Figur geschoben", () => {
  const OFFEN = ["##############", "#............#", "#............#", "#.....S......#", "#............#", "#............#", "##############"];
  for (const n of [3, 5]) {
    const z = spiel(OFFEN);
    z.gegner = Array.from({ length: n }, (_, k) => heft(k, 11.5, 1.5 + k));
    abstandNachJedemTick(z, 600);
  }
});

test("Wenn 3 oder 5 Hefte im Spielraum auf die stillstehende Figur zulaufen, dann wird keines in die Figur geschoben", () => {
  for (const n of [3, 5]) {
    const z = Kern.neuesSpiel(1, MINI_IM_SPIEL);
    z.gegner = [heft(0, 6.5, 5.5), heft(1, 6.5, 6.5), heft(2, 6.5, 7.5), heft(3, 5.5, 7.5), heft(4, 5.5, 5.5)].slice(0, n);
    abstandNachJedemTick(z, 600);
  }
});

// Alle Typen mit Obergrenze sind ausgeschöpft: aufheben könnte die Figur nur noch den Apfel.
const AUSGESCHOEPFT = { herz: 2, turnschuh: 3, stift: 2, lineal: 2 };

test("Wenn die Figur alle Typen mit Obergrenze ausgeschöpft hat, dann lässt jeder Drop einen Apfel fallen", () => {
  let drops = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const z = mitZehnLeben(3.5, 2.5, { gesammelt: AUSGESCHOEPFT });
    const start = { ...z, zufall: seed, gegner: [{ ...z.gegner[0], leben: 1 }] };
    for (const g of Kern.tick(start, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]).gegenstaende) {
      drops++;
      assert.equal(g.typ, "apfel");
    }
  }
  assert.ok(drops > 50, `${drops} Drops`);
});

test("Wenn die Figur das Herz schon zweimal aufgehoben hat, dann fällt kein Herz mehr, aber andere Typen schon", () => {
  const typen = new Set();
  for (let seed = 1; seed <= 400; seed++) {
    const z = mitZehnLeben(3.5, 2.5, { gesammelt: { herz: 2 } });
    const start = { ...z, zufall: seed, gegner: [{ ...z.gegner[0], leben: 1 }] };
    for (const g of Kern.tick(start, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]).gegenstaende) typen.add(g.typ);
  }
  assert.deepEqual([...typen].sort(), ["apfel", "lineal", "stift", "turnschuh"]);
});

// ---- Breitensuche: Diagonalen ----
test("Wenn zwei Tische sich nur an einer Ecke berühren, dann läuft das Heft außen herum, erreicht die Figur und ragt nie in einen Tisch", () => {
  // Tische (4, 2) und (5, 3) berühren sich im Punkt (5, 3). Der kürzeste Weg vom Heft (Kachel (4, 3))
  // zur Figur (Kachel (5, 2)) ginge diagonal durch diese Ecke, aber da passt kein Heft durch.
  const z = spiel(["##########", "#S.......#", "#...o....#", "#....o...#", "#........#", "##########"]);
  z.spieler[0].x = 5.5;
  z.spieler[0].y = 2.5;
  z.spieler[0].herzen = 99;
  z.gegner = [heft(0, 4.5, 3.5)];
  const { kleinster } = lauf(z, 600, [[4, 2], [5, 3]]);
  assert.ok(kleinster <= RADIUS_SUMME + 1e-6, `kleinster Abstand ${kleinster}`);
});

test("Wenn nur ein Tisch die Diagonale blockiert, dann schneidet das Heft seine Ecke nicht und ragt nie in den Tisch", () => {
  // Tisch (4, 2); das Heft (Kachel (4, 3)) will zur Figur (Kachel (3, 2)) – die Diagonale streift die Tischecke (4, 3).
  const z = spiel(["#########", "#S......#", "#...o...#", "#.......#", "#########"]);
  z.spieler[0].x = 3.5;
  z.spieler[0].y = 2.5;
  z.spieler[0].herzen = 99;
  z.gegner = [heft(0, 4.5, 3.5)];
  const { kleinster } = lauf(z, 300, [[4, 2]]);
  assert.ok(kleinster <= RADIUS_SUMME + 1e-6, `kleinster Abstand ${kleinster}`);
});

test("Wenn der Weg um eine Tischreihe nur mit Diagonalen am kürzesten ist, dann kommt das Heft in höchstens 170 Ticks an", () => {
  // Tische (5, 2) bis (5, 5); Figur (8.5, 2.5), Heft (2.5, 2.5). Kürzester Weg: oben um die Tischkante (5, 2) herum.
  // Untere Schranke des Wegs: von (2.5, 2.5) über (4.7, 1.7) und (5.3, 1.7) bis 0.6 vor die Figur, etwa 5.65 Kacheln = 161 Ticks.
  let z = spiel(["###########", "#S........#", "#....o....#", "#....o....#", "#....o....#", "#....o....#", "#.........#", "#.........#", "###########"]);
  z.spieler[0].x = 8.5;
  z.spieler[0].y = 2.5;
  z.spieler[0].herzen = 99;
  z.gegner = [heft(0, 2.5, 2.5)];
  let t = 0;
  while (t < 600 && abstandZurFigur(z) > RADIUS_SUMME + 1e-6) {
    z = Kern.tick(z, []);
    t++;
  }
  assert.ok(t >= 161 && t <= 170, `${t} Ticks`);
});

// ---- Abstoßen ----
test("Wenn zwei Hefte an der unteren Wand senkrecht übereinander stehen, dann ragt nach jedem Tick keines in die Wand", () => {
  const z = spiel(["##########", "#S.......#", "#........#", "#........#", "##########"]);
  z.spieler[0].herzen = 99;
  z.gegner = [heft(0, 6.0, 3.7), heft(1, 6.0, 3.5)]; // 3.7 + 0.3 = Wandkante bei y = 4
  let zz = z;
  for (let t = 0; t < 100; t++) {
    zz = Kern.tick(zz, []);
    for (const g of zz.gegner) assert.ok(g.y + 0.3 <= 4 + 1e-9, `Tick ${t}: y = ${g.y}`);
  }
});

test("Wenn zwei Hefte 0.2 überlappen, dann rückt jedes im Tick um 0.1 zur Seite", () => {
  const z = spiel(["##############", "#S...........#", "#............#", "#............#", "##############"]);
  z.spieler[0].herzen = 0; // niemand lebt: die Hefte laufen nicht, nur das Abstoßen wirkt
  z.gegner = [heft(0, 6.0, 2.5), heft(1, 6.4, 2.5)];
  const [a, b] = Kern.tick(z, []).gegner;
  nahe(a.x, 5.9);
  nahe(b.x, 6.5);
  nahe(a.y, 2.5);
  nahe(b.y, 2.5);
});

test("Wenn zwei Hefte schräg 0.1 überlappen, dann rückt jedes im Tick um 0.05 entlang der Verbindungslinie", () => {
  const z = spiel(["##############", "#S...........#", "#............#", "#............#", "##############"]);
  z.spieler[0].herzen = 0;
  z.gegner = [heft(0, 6.0, 2.0), heft(1, 6.3, 2.4)]; // Abstand 0.5, Richtung (0.6, 0.8)
  const [a, b] = Kern.tick(z, []).gegner;
  nahe(a.x, 5.97);
  nahe(a.y, 1.96);
  nahe(b.x, 6.33);
  nahe(b.y, 2.44);
});

// ---- Zufall und Drops ----
test("Wenn ein Gegner besiegt wird, dann hat sich der Zufallsstand geändert", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const z = mitZehnLeben(3.5, 2.5);
    const start = { ...z, zufall: seed, gegner: [{ ...z.gegner[0], leben: 1 }] };
    const ende = Kern.tick(start, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]);
    assert.notEqual(ende.zufall, seed);
  }
});

test("Wenn zwei Gegner im selben Tick besiegt werden, dann würfeln sie verschieden: manchmal fällt nur ein Gegenstand", () => {
  const anzahlen = new Set();
  for (let seed = 1; seed <= 200; seed++) {
    const z = mitZehnLeben(3.5, 2.5);
    const start = { ...z, zufall: seed, gegner: [{ ...z.gegner[0], leben: 1, x: 3.8, y: 2.2 }, { ...z.gegner[0], id: 1, leben: 1, x: 3.8, y: 2.8 }] };
    const ende = Kern.tick(start, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]);
    assert.equal(ende.gegner.length, 0);
    anzahlen.add(ende.gegenstaende.length);
  }
  assert.deepEqual([...anzahlen].sort(), [0, 1, 2]);
});

test("Wenn der Raum viele 'g' hat, dann haben sie nicht alle denselben Typ", () => {
  const raum = ["############", "#S.........#", "#gggggggggg#", "#gggggggggg#", "############"];
  for (const seed of [1, 2, 3]) {
    const typen = new Set(Kern.neuesSpiel(seed, { raum }).gegenstaende.map((g) => g.typ));
    assert.ok(typen.size >= 3, `Seed ${seed}: ${[...typen]}`);
  }
});

test("Wenn der Raum Gegenstände hat, dann hat sich der Zufallsstand weitergedreht", () => {
  assert.notEqual(Kern.neuesSpiel(5, { raum: GEGENSTANDRAUM }).zufall, 5);
  assert.equal(Kern.neuesSpiel(5, { raum: SCHADENRAUM }).zufall, 5); // ohne 'g' wird nichts gezogen
});

test("Wenn ein Raum-Gegenstand liegt und ein Gegner besiegt wird, dann nutzt der erste Drop nicht dieselbe Zahl wie der Raum-Gegenstand", () => {
  // Zöge der Drop dieselbe Zahl wie der Raum-Gegenstand, fiele er nur bei Raum-Typen mit kleiner Zahl (Apfel oder Herz).
  const raum = ["##########", "#.S.....g#", "#........#", "##########"];
  let spaeterTyp = false;
  for (let seed = 1; seed <= 400; seed++) {
    const z0 = Kern.neuesSpiel(seed, { raum, phase: "spiel" });
    const typRaum = z0.gegenstaende[0].typ;
    const z = { ...z0, gegner: [{ id: 0, typ: "vokabelheft", x: 3.5, y: 1.5, leben: 1, blinken: 0 }], gegenstaende: [] };
    const ende = Kern.tick(z, [{ schlagen: true, ziel: { x: 7.5, y: 1.5 } }]);
    if (ende.gegenstaende.length && !["apfel", "herz"].includes(typRaum)) spaeterTyp = true;
  }
  assert.ok(spaeterTyp);
});

test("Wenn die Figur ein Herz bei vollen Herzen 3 von 3 aufhebt, dann hat sie 4 von 4", () => {
  const s = Kern.tick(auf("herz"), undefined).spieler[0];
  assert.equal(s.herzen, 4);
  assert.equal(s.herzenMax, 4);
});

test("Wenn ein Gegner im Tick läuft und besiegt wird, dann liegt der Drop genau an seiner Stelle nach der Bewegung", () => {
  let gefunden = false;
  for (let seed = 1; seed <= 100; seed++) {
    const z = mitZehnLeben(3.8, 2.5);
    const start = { ...z, zufall: seed, gegner: [{ ...z.gegner[0], leben: 1 }] };
    const ende = Kern.tick(start, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]);
    for (const g of ende.gegenstaende) {
      gefunden = true;
      nahe(g.x, 3.8 - 0.035, 1e-9); // das Heft ist erst 0.035 auf die Figur zugelaufen
      nahe(g.y, 2.5, 1e-9);
    }
  }
  assert.ok(gefunden);
});

test("Wenn die Figur in eine Ecke zu einem Heft läuft, das schon an beiden Wänden anliegt, dann wird das Heft nicht in die Wand geschoben", () => {
  const z = spiel(["#######", "#S....#", "#.....#", "#######"]);
  z.spieler[0].x = 1.8; // 0.54 von der Heftmitte entfernt: weniger als die Radiensumme 0.6
  z.spieler[0].y = 1.5;
  z.spieler[0].herzen = 99;
  z.gegner = [heft(0, 1.3, 1.3)]; // liegt bündig in der Ecke
  const g = Kern.tick(z, []).gegner[0];
  assert.ok(g.x >= 1.3 - 1e-9 && g.y >= 1.3 - 1e-9, `(${g.x}, ${g.y})`);
});

// === Türen und Raumwechsel (#7) ===
// Ein Stockwerk: Räume mit Gitterposition { x, y }; 'T' = Tür im Rand (N, O, S, W).
// Eine Tür führt in den Nachbarraum an der gegenüberliegenden Seite.
const RAUM_LEER = [
  "##########",
  "#........#",
  "#.S......T", // Tür rechts bei (9, 2)
  "#........#",
  "##########",
];
const RAUM_HEFT = [
  "##########",
  "#.....v..#", // ein Gegner
  "T........T", // Türen links und rechts bei (0, 2) und (9, 2)
  "#........#",
  "##########",
];
const RAUM_ENDE = [
  "##########",
  "#........#",
  "T........#", // Tür links
  "#...g....#", // ein Gegenstand abseits der Tür
  "##########",
];
const HEFT_ZUERST = [
  "##########",
  "#.S...v..#", // Gegner schon im Startraum
  "#........T",
  "#........#",
  "##########",
];
const stockwerk = (...raeume) => raeume.map((kacheln, x) => ({ gitter: { x, y: 0 }, kacheln }));
const etage = (...raeume) => Kern.neuesSpiel(1, { stockwerk: stockwerk(...raeume), phase: "spiel" });
const bis = (zustand, eingabe, bedingung, hoechstens = 600) => {
  for (let n = 0; n < hoechstens && !bedingung(zustand); n++) zustand = Kern.tick(zustand, eingabe);
  return zustand;
};
const IM_RAUM = (nr) => (z) => z.stockwerk.aktuell === nr;
const LINKS = [{ links: true }];
// Schlägt auf den ersten Gegner, bis keiner mehr lebt
const besiege = (z) => {
  for (let n = 0; n < 900 && z.gegner.length > 0; n++) {
    const g = z.gegner[0];
    z = Kern.tick(z, [{ schlagen: true, ziel: { x: g.x, y: g.y } }]);
  }
  return z;
};
// Läuft nach rechts bis in den nächsten Raum
const nachRechts = (z) => bis(z, RECHTS, (s) => s.stockwerk.aktuell !== z.stockwerk.aktuell);
const festeKachel = (z) => {
  const s = z.spieler[0];
  const r = s.radius;
  for (const [dx, dy] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
    const c = z.raum.kacheln[Math.floor(s.y + dy)][Math.floor(s.x + dx)];
    if (c === "#" || c === "o" || (c === "T" && z.raum.tuerenZu)) return true;
  }
  return false;
};

test("Wenn der Spieler einen Raum mit lebenden Gegnern betritt, dann sind die Türen geschlossen", () => {
  const z = nachRechts(etage(RAUM_LEER, RAUM_HEFT));
  assert.equal(z.stockwerk.aktuell, 1);
  assert.equal(z.gegner.length, 1);
  assert.equal(z.raum.tuerenZu, true);
});

test("Wenn die Türen geschlossen sind, dann kommt der Spieler nicht zurück durch die Tür", () => {
  const z = ticks(nachRechts(etage(RAUM_LEER, RAUM_HEFT)), LINKS, 200);
  assert.equal(z.stockwerk.aktuell, 1);
  assert.ok(z.spieler[0].x >= 1.3, `x = ${z.spieler[0].x}`);
});

test("Wenn der Startraum Gegner hat, dann sind seine Türen von Anfang an geschlossen", () => {
  const z = etage(HEFT_ZUERST, RAUM_LEER);
  assert.equal(z.raum.tuerenZu, true);
  const spaeter = ticks(z, RECHTS, 200);
  assert.equal(spaeter.stockwerk.aktuell, 0);
});

test("Wenn ein Einzelraum ohne Türen übergeben wird, dann gibt es ein Stockwerk aus genau diesem Raum", () => {
  const z = spiel(TESTRAUM);
  assert.equal(z.stockwerk.raeume.length, 1);
  assert.equal(z.stockwerk.aktuell, 0);
  assert.equal(z.raum.tuerenZu, false);
});

test("Wenn der letzte Gegner eines Raums besiegt ist, dann sind die Türen offen", () => {
  let z = nachRechts(etage(RAUM_LEER, RAUM_HEFT));
  assert.equal(z.raum.tuerenZu, true);
  z = besiege(z);
  assert.equal(z.gegner.length, 0);
  assert.equal(z.raum.tuerenZu, false);
});

const OBEN = ["##########", "#........#", "#...S....#", "#........#", "####T#####"]; // Tür unten bei (4, 4)
const UNTEN = ["####T#####", "#........#", "#........#", "#........#", "##########"]; // Tür oben bei (4, 0)
const senkrecht = () => Kern.neuesSpiel(1, {
  stockwerk: [{ gitter: { x: 0, y: 0 }, kacheln: OBEN }, { gitter: { x: 0, y: 1 }, kacheln: UNTEN }],
  phase: "spiel",
});
const UNTEN_TASTE = [{ unten: true }];
const OBEN_TASTE = [{ oben: true }];
const wechselt = (eingabe) => (z) => bis(z, eingabe, (s) => s.stockwerk.aktuell !== z.stockwerk.aktuell);

test("Wenn der Spieler durch die rechte Tür geht, dann ist er im rechten Nachbarraum an dessen linker Tür", () => {
  const z = nachRechts(etage(RAUM_LEER, RAUM_ENDE));
  assert.equal(z.stockwerk.aktuell, 1);
  assert.deepEqual(z.raum.kacheln, RAUM_ENDE);
  assert.equal(z.spieler[0].x, 1.5); // eine Kachel hinter der linken Tür (0, 2)
  assert.equal(z.spieler[0].y, 2.5);
});

test("Wenn der Spieler durch die linke Tür zurückgeht, dann ist er im linken Nachbarraum an dessen rechter Tür", () => {
  const z = wechselt(LINKS)(nachRechts(etage(RAUM_LEER, RAUM_ENDE)));
  assert.equal(z.stockwerk.aktuell, 0);
  assert.deepEqual(z.raum.kacheln, RAUM_LEER);
  assert.equal(z.spieler[0].x, 8.5); // eine Kachel vor der rechten Tür (9, 2)
  assert.equal(z.spieler[0].y, 2.5);
});

test("Wenn der Spieler durch die untere Tür geht, dann ist er im unteren Nachbarraum an dessen oberer Tür", () => {
  const z = wechselt(UNTEN_TASTE)(senkrecht());
  assert.equal(z.stockwerk.aktuell, 1);
  assert.equal(z.spieler[0].x, 4.5);
  assert.equal(z.spieler[0].y, 1.5);
});

test("Wenn der Spieler durch die obere Tür zurückgeht, dann ist er im oberen Nachbarraum an dessen unterer Tür", () => {
  const z = wechselt(OBEN_TASTE)(wechselt(UNTEN_TASTE)(senkrecht()));
  assert.equal(z.stockwerk.aktuell, 0);
  assert.equal(z.spieler[0].x, 4.5);
  assert.equal(z.spieler[0].y, 3.5);
});

test("Wenn die Figur den Raum wechselt, dann steht sie in keiner festen Kachel (in allen vier Richtungen)", () => {
  const hin = nachRechts(etage(RAUM_LEER, RAUM_ENDE));
  const zurueck = wechselt(LINKS)(hin);
  const runter = wechselt(UNTEN_TASTE)(senkrecht());
  const rauf = wechselt(OBEN_TASTE)(runter);
  for (const z of [hin, zurueck, runter, rauf]) assert.equal(festeKachel(z), false);
});

test("Wenn der Spieler in einen bereits geleerten Raum zurückkehrt, dann ist er leer und die Türen sind offen", () => {
  let z = besiege(nachRechts(etage(RAUM_LEER, RAUM_HEFT)));
  z = wechselt(LINKS)(z);
  assert.equal(z.stockwerk.aktuell, 0);
  z = nachRechts(z);
  assert.equal(z.stockwerk.aktuell, 1);
  assert.equal(z.gegner.length, 0);
  assert.equal(z.raum.tuerenZu, false);
});

test("Wenn der Spieler einen Raum mit Gegner das erste Mal betritt, dann erscheint dessen Gegner an seinem Platz mit voller Gesundheit", () => {
  const z = nachRechts(etage(RAUM_LEER, RAUM_HEFT));
  assert.equal(z.gegner[0].x, 6.5);
  assert.equal(z.gegner[0].y, 1.5);
  assert.equal(z.gegner.length, 1);
  assert.equal(z.gegner[0].typ, "vokabelheft");
  assert.equal(z.gegner[0].leben, Kern.GEGNERTYPEN.vokabelheft.leben);
  assert.equal(z.naechsteId, 1);
});

test("Wenn der Spieler in einen Raum mit Gegenstand kommt, dann liegt dort der Gegenstand", () => {
  const z = nachRechts(etage(RAUM_LEER, RAUM_ENDE));
  assert.equal(z.gegenstaende.length, 1);
  assert.equal(z.gegenstaende[0].x, 4.5);
  assert.equal(z.gegenstaende[0].y, 3.5);
});

test("Wenn ein Gegenstand liegen bleibt und der Spieler später zurückkehrt, dann liegt er noch dort (und nur einmal)", () => {
  let z = wechselt(LINKS)(nachRechts(etage(RAUM_LEER, RAUM_ENDE)));
  assert.equal(z.gegenstaende.length, 0); // im Raum davor liegt nichts
  z = nachRechts(z);
  assert.equal(z.gegenstaende.length, 1);
  assert.equal(z.gegenstaende[0].x, 4.5);
});

test("Wenn der Spieler einen Gegenstand aufhebt und zurückkehrt, dann ist er weg", () => {
  let z = nachRechts(etage(RAUM_LEER, RAUM_ENDE));
  z = bis(z, [{ unten: true, rechts: true }], (s) => s.gegenstaende.length === 0);
  assert.equal(z.gegenstaende.length, 0);
  z = bis(z, OBEN_TASTE, (s) => s.spieler[0].y <= 2.5);
  z = wechselt(LINKS)(z);
  assert.equal(z.stockwerk.aktuell, 0);
  z = nachRechts(z);
  assert.equal(z.stockwerk.aktuell, 1);
  assert.equal(z.gegenstaende.length, 0);
});

test("Wenn im Startraum ein Gegner besiegt wurde und der Spieler zurückkehrt, dann ist der Startraum leer und offen", () => {
  const start = RAUM_LEER.map((zeile, j) => (j === 1 ? "#.....v..#" : zeile));
  let z = besiege(etage(start, RAUM_ENDE));
  z = bis(z, [{ unten: true }], (s) => s.spieler[0].y >= 2.5);
  z = wechselt(RECHTS)(z);
  assert.equal(z.stockwerk.aktuell, 1);
  z = wechselt(LINKS)(z);
  assert.equal(z.stockwerk.aktuell, 0);
  assert.equal(z.gegner.length, 0);
  assert.equal(z.raum.tuerenZu, false);
});

test("Wenn im Startraum ein Gegenstand liegt und der Spieler hin und zurück geht, dann liegt derselbe Gegenstand noch da", () => {
  const start = RAUM_LEER.map((zeile, j) => (j === 3 ? "#....g...#" : zeile));
  const anfang = etage(start, RAUM_ENDE);
  const z = wechselt(LINKS)(nachRechts(anfang));
  assert.deepEqual(z.gegenstaende, anfang.gegenstaende);
});

test("Wenn der Spieler den Raum wechselt, dann verschwinden die Geschosse", () => {
  let z = bis(etage(RAUM_LEER, RAUM_ENDE), RECHTS, (s) => s.spieler[0].x >= 8.6);
  z = Kern.tick(z, [{ rechts: true, werfen: true, ziel: { x: 1.5, y: 2.5 } }]); // fliegt nach links, weg von der Tür
  assert.equal(z.stockwerk.aktuell, 0);
  assert.equal(z.geschosse.length, 1);
  z = nachRechts(z);
  assert.equal(z.stockwerk.aktuell, 1);
  assert.equal(z.geschosse.length, 0);
});

test("Wenn die Pause an ist, dann ändert auch eine Eingabe nach rechts nichts am Raum", () => {
  const z = bis(etage(RAUM_LEER, RAUM_ENDE), RECHTS, (s) => s.spieler[0].x >= 8.6);
  const pause = Kern.tick(z, [{ pause: true }]);
  assert.equal(pause.phase, "pause");
  const spaeter = ticks(pause, RECHTS, 50);
  assert.deepEqual(spaeter, pause);
});

test("Wenn der Run vorbei ist und neu gestartet wird, dann beginnt er im Startraum mit allen Gegnern wieder da", () => {
  let z = nachRechts(etage(RAUM_LEER, RAUM_HEFT));
  z = bis(z, [], (s) => s.phase === "vorbei", 3000);
  assert.equal(z.phase, "vorbei");
  z = ticks(z, [], 50);
  const neu = Kern.tick(z, [{ bestaetigen: true }]);
  assert.equal(neu.phase, "spiel");
  assert.equal(neu.stockwerk.aktuell, 0);
  assert.deepEqual(neu.raum.kacheln, RAUM_LEER);
  assert.equal(neu.stockwerk.raeume[1].besucht, false);
  const wieder = nachRechts(neu);
  assert.equal(wieder.gegner.length, 1);
  assert.equal(wieder.raum.tuerenZu, true);
});

test("Wenn die gleichen Eingaben zweimal ablaufen, dann ist das Ergebnis über Raumwechsel hinweg gleich und JSON-tauglich", () => {
  const lauf = () => wechselt(LINKS)(besiege(nachRechts(etage(RAUM_LEER, RAUM_HEFT))));
  const a = lauf();
  assert.deepEqual(lauf(), a);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), a);
});

test("Wenn ein Zustand beim Raumwechsel tief eingefroren ist, dann bleibt er unverändert und der Tick wirft nicht", () => {
  const frieren = (o) => { Object.values(o).forEach((v) => v && typeof v === "object" && frieren(v)); return Object.freeze(o); };
  const vorher = bis(etage(RAUM_LEER, RAUM_HEFT), RECHTS, (s) => s.spieler[0].x >= 8.95);
  const kopie = JSON.stringify(vorher);
  const eingefroren = frieren(JSON.parse(kopie));
  const danach = Kern.tick(eingefroren, RECHTS);
  assert.equal(danach.stockwerk.aktuell, 1);
  assert.equal(JSON.stringify(eingefroren), kopie);
});

test("Wenn ein Raum eine Tür ohne Nachbarraum hat, dann bleibt die Figur im Raum", () => {
  const z = ticks(spiel(RAUM_LEER), RECHTS, 200);
  assert.equal(z.stockwerk.aktuell, 0);
  assert.ok(z.spieler[0].x < 10);
});

test("Wenn das feste Mini-Stockwerk übergeben wird, dann hat es mehrere Räume, die zusammenhängen", () => {
  const z = Kern.neuesSpiel(1, { ...IM_SPIEL, stockwerk: Kern.MINI_STOCKWERK });
  assert.ok(z.stockwerk.raeume.length >= 3 && z.stockwerk.raeume.length <= 4);
  const orte = z.stockwerk.raeume.map((r) => r.gitter.x + "," + r.gitter.y);
  assert.equal(new Set(orte).size, orte.length);
});

// ===== Erfahrung und Level-up (#11) =====
// Ein Heft mit 1 Leben steht vor der Figur; ein Schlag besiegt es. Ohne Spielerfelder = Startwerte.
function besiegeHeft(spielerFelder, zustandsFelder) {
  const z = mitZehnLeben(3.5, 2.5, spielerFelder);
  const start = { ...z, ...(zustandsFelder || {}), gegner: [{ ...z.gegner[0], leben: 1 }] };
  return Kern.tick(start, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]);
}

test("Wenn ein neues Spiel beginnt, dann hat die Figur Erfahrung 0 und Stufe 1", () => {
  const s = spiel(SCHADENRAUM).spieler[0];
  assert.equal(s.erfahrung, 0);
  assert.equal(s.stufe, 1);
});

test("Wenn ein Gegner besiegt wird, dann steigt die Erfahrung um seinen Erfahrungswert", () => {
  assert.equal(Kern.GEGNERTYPEN.vokabelheft.erfahrung, 1);
  assert.equal(besiegeHeft().spieler[0].erfahrung, 1);
  Kern.GEGNERTYPEN.vokabelheft.erfahrung = 2;
  try {
    assert.equal(besiegeHeft().spieler[0].erfahrung, 2);
  } finally {
    Kern.GEGNERTYPEN.vokabelheft.erfahrung = 1;
  }
});

test("Wenn ein Gegner nur getroffen, aber nicht besiegt wird, dann bleibt die Erfahrung gleich", () => {
  const z = mitZehnLeben(3.5, 2.5);
  const ende = Kern.tick(z, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]);
  assert.equal(ende.gegner.length, 1);
  assert.equal(ende.spieler[0].erfahrung, 0);
});

test("Wenn ein Gegnertyp keinen Erfahrungswert hat, dann zählt er 1", () => {
  const alt = Kern.GEGNERTYPEN.vokabelheft.erfahrung;
  delete Kern.GEGNERTYPEN.vokabelheft.erfahrung;
  try {
    assert.equal(besiegeHeft().spieler[0].erfahrung, 1);
  } finally {
    Kern.GEGNERTYPEN.vokabelheft.erfahrung = alt;
  }
});

test("Wenn die Erfahrung die Schwelle erreicht, dann ist das Spiel in der Wahlphase mit drei verschiedenen Fähigkeiten", () => {
  const z = besiegeHeft({ erfahrung: 2 }); // Stufe 1 braucht 3
  assert.equal(z.phase, "levelup");
  assert.equal(z.auswahl.length, 3);
  assert.equal(new Set(z.auswahl).size, 3);
  for (const typ of z.auswahl) assert.ok(typ in Kern.FAEHIGKEITEN, typ);
});

test("Wenn die Erfahrung unter der Schwelle bleibt, dann läuft das Spiel weiter und es gibt keine Auswahl", () => {
  const z = besiegeHeft({ erfahrung: 1 });
  assert.equal(z.phase, "spiel");
  assert.equal(z.auswahl, null);
});

test("Wenn die Stufe steigt, dann zählt der Überschuss weiter und die nächste Schwelle ist höher (Stufe n braucht 2n+1)", () => {
  let z = besiegeHeft({ erfahrung: 3 }); // 3 + 1 = 4; Schwelle 3, Rest 1
  assert.equal(z.spieler[0].stufe, 2);
  assert.equal(z.spieler[0].erfahrung, 1);
  // Stufe 2 braucht 5: mit 3 + 1 reicht es noch nicht, mit 4 + 1 schon
  assert.equal(besiegeHeft({ stufe: 2, erfahrung: 3 }).phase, "spiel");
  assert.equal(besiegeHeft({ stufe: 2, erfahrung: 4 }).phase, "levelup");
});

// Ein Zustand in der Wahlphase (Figur kurz vorm Aufstieg, Heft besiegt), samt laufendem Gegner und Geschoss zum Einfrieren
function inWahlphase(spielerFelder, zufall) {
  const z = besiegeHeft({ erfahrung: 2, ...(spielerFelder || {}) }, { zufall: zufall ?? 7 });
  assert.equal(z.phase, "levelup");
  return z;
}
const WAHL = (n) => [{ wahl: n }];

test("Wenn das Spiel in der Wahlphase ist, dann ändert tick keine Positionen und nicht den Tickzähler", () => {
  let z = inWahlphase();
  z = { ...z, gegner: [{ id: 3, typ: "vokabelheft", x: 8.5, y: 2.5, leben: 3, blinken: 0 }],
        geschosse: [{ x: 5, y: 2.5, vx: 0.25, vy: 0, radius: 0.12, schaden: 1 }] };
  const ende = ticks(z, [{ rechts: true, werfen: true, schlagen: true, ziel: { x: 8, y: 2.5 }, pause: true }], 30);
  assert.deepEqual(ende, z);
});

test("Wenn in der Wahlphase Esc gedrückt wird, dann bleibt es bei der Wahlphase", () => {
  const z = inWahlphase();
  assert.equal(Kern.tick(z, [{ pause: true }]).phase, "levelup");
});

test("Wenn der Spieler Fähigkeit 2 wählt, dann ist sie angewendet und das Spiel läuft weiter", () => {
  const z = inWahlphase({ tempo: 0.08, herzenMax: 3, herzen: 3 });
  const typ = z.auswahl[1];
  const vorher = z.spieler[0];
  const ende = Kern.tick(z, WAHL(1));
  assert.equal(ende.phase, "spiel");
  assert.equal(ende.auswahl, null);
  assert.equal(ende.spieler[0].gesammelt[typ], 1);
  const wirkung = Kern.FAEHIGKEITEN[typ].wirkung;
  for (const feld in wirkung) if (feld !== "herzen") assert.ok(Math.abs(ende.spieler[0][feld] - (vorher[feld] + wirkung[feld])) < 1e-9, feld);
});

test("Wenn die Wahl 0, 1 oder 2 getroffen wird, dann wirkt genau die gewählte Fähigkeit", () => {
  const z = inWahlphase();
  for (const n of [0, 1, 2]) {
    const ende = Kern.tick(z, WAHL(n));
    assert.deepEqual(ende.spieler[0].gesammelt, { [z.auswahl[n]]: 1 });
  }
});

test("Wenn in der Wahlphase keine oder eine ungültige Wahl kommt, dann bleibt alles, wie es ist", () => {
  const z = inWahlphase();
  for (const e of [[], undefined, [{}], [{ wahl: 3 }], [{ wahl: -1 }], [{ wahl: 1.5 }], [{ wahl: "1" }], [{ werfen: true }]]) {
    assert.deepEqual(Kern.tick(z, e), z);
  }
});

test("Wenn dieselbe Lage zweimal entsteht, dann ist die Auswahl dieselbe; bei anderem Zufall ist sie (meist) anders", () => {
  assert.deepEqual(inWahlphase({}, 7).auswahl, inWahlphase({}, 7).auswahl);
  const verschieden = new Set();
  for (let seed = 1; seed <= 40; seed++) verschieden.add(inWahlphase({}, seed).auswahl.join());
  assert.ok(verschieden.size > 5, `${verschieden.size}`);
});

// Geändert mit #17: "jede Fähigkeit" heißt jetzt "jede freigeschaltete" (gesperrte kommen nie vor, das prüfen die Tests zu #17);
// mit allen Freischaltungen in den Optionen gilt wieder die ganze Tabelle.
test("Wenn viele Auswahlen entstehen, dann kommt jede freigeschaltete Fähigkeit vor und keine doppelt in einer Auswahl", () => {
  const frei = (liste) => Object.keys(Kern.FAEHIGKEITEN).filter((t) => Kern.FAEHIGKEITEN[t].freischaltung === null || liste.includes(t)).sort();
  for (const liste of [[], ["taschenrechner", "zirkel"]]) {
    const vorgekommen = new Set();
    for (let seed = 1; seed <= 80; seed++) {
      const a = besiegeHeft({ erfahrung: 2 }, { zufall: seed, freigeschaltet: liste }).auswahl;
      assert.equal(new Set(a).size, 3);
      a.forEach((t) => vorgekommen.add(t));
    }
    assert.deepEqual([...vorgekommen].sort(), frei(liste));
  }
});

test("Wenn eine Fähigkeit ihre maximale Stufe hat, dann wird sie nicht mehr angeboten", () => {
  const alle = Object.keys(Kern.FAEHIGKEITEN);
  const voll = Object.fromEntries(alle.map((t) => [t, Kern.FAEHIGKEITEN[t].maxStufe]));
  const ohneSpurt = { ...voll };
  delete ohneSpurt.spurt;
  delete ohneSpurt.schnellwurf;
  delete ohneSpurt.ausdauer;
  for (let seed = 1; seed <= 40; seed++) {
    const a = inWahlphase({ gesammelt: ohneSpurt }, seed).auswahl;
    assert.deepEqual([...a].sort(), ["ausdauer", "schnellwurf", "spurt"]);
    const b = inWahlphase({ gesammelt: { spurt: 3 } }, seed).auswahl;
    assert.ok(!b.includes("spurt"));
  }
});

test("Wenn weniger als drei Fähigkeiten noch wirken können, dann werden nur diese angeboten", () => {
  const voll = Object.fromEntries(Object.keys(Kern.FAEHIGKEITEN).map((t) => [t, Kern.FAEHIGKEITEN[t].maxStufe]));
  delete voll.spurt;
  delete voll.ausdauer;
  assert.deepEqual(inWahlphase({ gesammelt: voll }).auswahl.slice().sort(), ["ausdauer", "spurt"]);
});

test("Wenn alle Fähigkeiten voll ausgebaut sind, dann steigt die Stufe ohne Wahlphase", () => {
  const voll = Object.fromEntries(Object.keys(Kern.FAEHIGKEITEN).map((t) => [t, Kern.FAEHIGKEITEN[t].maxStufe]));
  const z = besiegeHeft({ erfahrung: 2, gesammelt: voll });
  assert.equal(z.phase, "spiel");
  assert.equal(z.spieler[0].stufe, 2);
});

test("Wenn eine Fähigkeit ihre Stufen erreicht, dann zählt gesammelt mit und die Wirkung addiert sich", () => {
  let z = inWahlphase({ gesammelt: { schnellwurf: 1 }, abklingWurf: 16 }, 1);
  const n = z.auswahl.indexOf("schnellwurf");
  if (n >= 0) {
    const ende = Kern.tick(z, WAHL(n));
    assert.equal(ende.spieler[0].gesammelt.schnellwurf, 2);
    assert.equal(ende.spieler[0].abklingWurf, 12);
  }
});

test("Wenn zwei Aufstiege anstehen, dann wird nacheinander gewählt und danach läuft das Spiel", () => {
  // 2 + 1 = 3 Erfahrung bei Stufe 1 (Schwelle 3) → Rest 0 ... daher mehr Erfahrung vorgeben: 7 + 1 = 8 → Stufe 2 (Rest 5) → Stufe 3 (Rest 0)
  let z = besiegeHeft({ erfahrung: 7 }, { zufall: 5 });
  assert.equal(z.phase, "levelup");
  assert.equal(z.spieler[0].stufe, 2);
  const erste = z.auswahl;
  z = Kern.tick(z, WAHL(0));
  assert.equal(z.phase, "levelup", "zweite Wahl steht an");
  assert.equal(z.spieler[0].stufe, 3);
  assert.equal(z.spieler[0].erfahrung, 0);
  assert.equal(z.auswahl.length, 3);
  assert.notDeepEqual(z.auswahl, erste);
  z = Kern.tick(z, WAHL(2));
  assert.equal(z.phase, "spiel");
  assert.equal(Object.values(z.spieler[0].gesammelt).reduce((a, b) => a + b, 0), 2);
});

test("Wenn die Wahl im selben Tick wiederholt gedrückt wird, dann zählt sie nur einmal pro Aufstieg", () => {
  // Mehrere Wahl-Eingaben im selben Tick (eine je Eintrag, auch mit weiteren Feldern): nur die der aufgestiegenen Figur zählt, genau einmal
  const start = inWahlphase();
  const einmal = Kern.tick(start, [{ wahl: 0 }, { wahl: 0 }, { wahl: 1 }]);
  assert.equal(einmal.phase, "spiel");
  assert.deepEqual(einmal.spieler[0].gesammelt, { [start.auswahl[0]]: 1 });
  assert.equal(einmal.spieler[0].stufe, 2);
  // Danach ist der Aufstieg abgehandelt: dieselbe Taste in den folgenden Ticks ändert nichts mehr
  const spaeter = ticks(einmal, WAHL(0), 5);
  assert.deepEqual(spaeter.spieler[0].gesammelt, einmal.spieler[0].gesammelt);
  assert.equal(spaeter.spieler[0].stufe, 2);
  // Stehen zwei Aufstiege an, dann verbraucht ein Tick nur den ersten
  const zwei = Kern.tick(inWahlphase({ erfahrung: 8 }), WAHL(0));
  assert.equal(zwei.phase, "levelup");
  assert.equal(Object.values(zwei.spieler[0].gesammelt).reduce((a, b) => a + b, 0), 1);
});

test("Wenn ohne Fähigkeit geworfen wird, dann ist die Wurf-Abklingzeit unverändert 20 Ticks", () => {
  let z = spiel(TESTRAUM);
  const wurf = [{ werfen: true, ziel: { x: 8, y: 3.5 } }];
  z = Kern.tick(z, wurf);
  assert.equal(z.geschosse.length, 1);
  assert.equal(z.spieler[0].abklingWurf, 20);
  assert.equal(z.spieler[0].abklingzeitWurf, 20);
  z = ticks(z, wurf, 19);
  assert.equal(z.spieler[0].abklingzeitWurf, 1);
});

test("Wenn Schnellwurf gewählt ist, dann ist die Abklingzeit zwischen zwei Würfen kürzer", () => {
  let z = spiel(TESTRAUM);
  z = { ...z, spieler: [{ ...z.spieler[0], abklingWurf: 8 }] };
  z = Kern.tick(z, [{ werfen: true, ziel: { x: 8, y: 3.5 } }]);
  assert.equal(z.spieler[0].abklingzeitWurf, 8);
});

test("Wenn Kräftiger Schlag gewählt wird, dann macht der nächste Schlag mehr Schaden", () => {
  const z = inWahlphase({}, 1);
  const gewaehlt = { ...z, auswahl: ["kraftschlag", ...z.auswahl.slice(1)] };
  const spiel2 = Kern.tick(gewaehlt, WAHL(0));
  const gegner = [{ id: 0, typ: "vokabelheft", x: 3.5, y: 2.5, leben: 10, blinken: 0 }];
  const frei = { ...spiel2.spieler[0], abklingzeitSchlag: 0, schlag: null }; // der Schlag, der das Heft besiegte, ist vorbei
  const ende = Kern.tick({ ...spiel2, spieler: [frei], gegner }, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]);
  assert.equal(ende.gegner[0].leben, 10 - 3);
});

test("Wenn ein neuer Run beginnt, dann sind Erfahrung, Stufe und Auswahl zurückgesetzt", () => {
  const z = besiegeHeft({ erfahrung: 2 });
  const tot = { ...z, phase: "vorbei", sperre: 0, spieler: [{ ...z.spieler[0], herzen: 0 }] };
  const neu = Kern.tick(tot, [{ bestaetigen: true }]);
  assert.equal(neu.phase, "spiel");
  assert.equal(neu.spieler[0].stufe, 1);
  assert.equal(neu.spieler[0].erfahrung, 0);
  assert.equal(neu.auswahl, null);
  assert.equal(neu.spieler[0].abklingWurf, 20);
});

test("Wenn die Figur im selben Tick stirbt, in dem sie aufsteigt, dann ist der Run vorbei", () => {
  const z = mitZehnLeben(3.5, 2.5, { erfahrung: 2, herzen: 1 });
  const start = { ...z, gegner: [{ ...z.gegner[0], leben: 1 }, { id: 1, typ: "vokabelheft", x: 2.1, y: 2.5, leben: 5, blinken: 0 }] };
  const ende = Kern.tick({ ...start, spieler: [{ ...start.spieler[0], x: 2.5, y: 2.5 }] }, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]);
  assert.equal(ende.phase, "vorbei");
});

test("Wenn die Wahlphase läuft, dann ist der Zustand serialisierbar, bleibt unverändert und gibt gleiche Ergebnisse", () => {
  const z = inWahlphase();
  const kopie = JSON.parse(JSON.stringify(z));
  assert.deepEqual(kopie, z);
  const ergebnis = Kern.tick(z, WAHL(1));
  assert.deepEqual(z, kopie);
  assert.deepEqual(Kern.tick(kopie, WAHL(1)), ergebnis);
  assert.deepEqual(JSON.parse(JSON.stringify(ergebnis)), ergebnis);
});

test("Wenn ein Gegner im Koop besiegt wird, dann bekommen alle Figuren die Erfahrung, auch die ausgeschiedene (#20)", () => {
  const z = mitZehnLeben(3.5, 2.5);
  const a = z.spieler[0];
  const start = { ...z, spieler: [a, { ...a, x: 8.5, y: 3.5 }, { ...a, x: 8.5, y: 1.5, herzen: 0 }], gegner: [{ ...z.gegner[0], leben: 1 }] };
  const ende = Kern.tick(start, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]);
  assert.deepEqual(ende.spieler.map((s) => s.erfahrung), [1, 1, 1]);
});

test("Wenn eine Fähigkeit nur als Datensatz neu angelegt wird, dann kann sie angeboten und gewählt werden", () => {
  Kern.FAEHIGKEITEN.testkraft = { name: "Testkraft", beschreibung: "mehr Herzen-Maximum", wirkung: { herzenMax: 2 }, maxStufe: 1,
                                  bild: "items/gibtesnicht", farbe: "#000000", freischaltung: null };
  try {
    let gefunden = null;
    for (let seed = 1; seed <= 60 && !gefunden; seed++) {
      const z = inWahlphase({}, seed);
      if (z.auswahl.includes("testkraft")) gefunden = z;
    }
    assert.ok(gefunden);
    const ende = Kern.tick(gefunden, WAHL(gefunden.auswahl.indexOf("testkraft")));
    assert.equal(ende.spieler[0].herzenMax, 5);
  } finally {
    delete Kern.FAEHIGKEITEN.testkraft;
  }
});

// ---- Gegnermuster: Fernkämpfer, Wanderer, Ansturm (#12, #13, #14) ----
// Die Gegner werden direkt in den Zustand gestellt; die Figur (S) steht still.
const gegnerDa = (typ, x, y, mehr = {}) => ({ id: 0, typ, x, y, leben: GEGNERLEBEN(typ), blinken: 0, ...mehr });
function GEGNERLEBEN(typ) { return Kern.GEGNERTYPEN[typ].leben; }
const SAAL = [
  "##############",
  "#............#",
  "#............#",
  "#............#",
  "#.S..........#",
  "#............#",
  "#............#",
  "##############",
];
// Spielstand mit genau einem Gegner; die Figur hält viel aus, damit Treffer den Lauf nicht beenden
function mit(typ, x, y, mehr = {}, raum = SAAL) {
  const z = spiel(raum);
  z.gegner = [gegnerDa(typ, x, y, mehr)];
  z.naechsteId = 1;
  z.spieler[0].herzen = 99;
  z.spieler[0].herzenMax = 99;
  return z;
}
const abst = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

test("Wenn der Spieler nah am Fernkämpfer ist, dann entfernt sich der Fernkämpfer", () => {
  const z = mit("kopierer", 4.5, 4.5); // Figur (2.5, 4.5): Abstand 2
  const danach = Kern.tick(z, []).gegner[0];
  assert.ok(abst(danach, z.spieler[0]) > 2, `Abstand ${abst(danach, z.spieler[0])}`);
});

test("Wenn der Fernkämpfer weit genug weg ist und freie Sicht hat, dann bleibt er stehen", () => {
  const z = mit("kopierer", 7.5, 4.5, { abklingzeit: 50 }); // Abstand 5: zwischen abstand (3) und reichweite (6)
  const danach = Kern.tick(z, []).gegner[0];
  assert.deepEqual([danach.x, danach.y], [7.5, 4.5]);
});

test("Wenn der Spieler weiter als die Reichweite entfernt ist, dann nähert sich der Fernkämpfer", () => {
  const z = mit("kopierer", 11.5, 4.5, { abklingzeit: 50 }); // Abstand 9
  const danach = Kern.tick(z, []).gegner[0];
  assert.ok(abst(danach, z.spieler[0]) < 9);
});

test("Wenn die Abklingzeit des Fernkämpfers abgelaufen ist, dann wirft er ein Geschoss in Richtung Spieler", () => {
  const z = mit("kopierer", 7.5, 4.5, { abklingzeit: 0 });
  const danach = Kern.tick(z, []);
  assert.equal(danach.geschosse.length, 1);
  const g = danach.geschosse[0];
  assert.equal(g.von, "gegner");
  assert.ok(g.vx < 0 && Math.abs(g.vy) < 1e-9, "fliegt nach links auf die Figur (2.5, 4.5) zu");
  assert.ok(g.x < 7.5, "und ist schon ein Stück unterwegs");
});

test("Wenn die Abklingzeit des Fernkämpfers noch läuft, dann wirft er nicht", () => {
  const z = mit("kopierer", 7.5, 4.5, { abklingzeit: 5 });
  assert.equal(Kern.tick(z, []).geschosse.length, 0);
});

test("Wenn der Fernkämpfer geworfen hat, dann beginnt seine Abklingzeit von vorn und er wirft erst danach wieder", () => {
  let z = mit("kopierer", 7.5, 4.5, { abklingzeit: 0 });
  const abkling = Kern.GEGNERTYPEN.kopierer.abklingzeit;
  z = Kern.tick(z, []);
  assert.equal(z.gegner[0].abklingzeit, abkling);
  z.spieler[0].unverwundbar = 0;
  const neueWuerfe = (zustand, n) => { let c = 0; for (let i = 0; i < n; i++) { const vor = zustand.geschosse.length; zustand = Kern.tick(zustand, []); c += Math.max(0, zustand.geschosse.length - vor); } return c; };
  assert.equal(neueWuerfe(z, abkling - 2), 0);
});

test("Wenn zwischen Fernkämpfer und Spieler ein Tisch steht, dann wirft er nicht", () => {
  const z = mit("kopierer", 7.5, 2.5, { abklingzeit: 0 }, ["##########", "#........#", "#.S....o.#", "#........#", "##########"]);
  z.gegner[0].x = 8.5; z.gegner[0].y = 2.5;
  z.spieler[0].herzen = 99;
  assert.equal(Kern.tick(z, []).geschosse.length, 0, "Tisch (7, 2) verdeckt die Figur (2.5, 2.5)");
});

test("Wenn ein Gegnergeschoss den Spieler trifft, dann verliert der Spieler ein Herz", () => {
  const z = mit("kopierer", 11.5, 1.5);
  z.spieler[0].herzen = 3;
  z.spieler[0].herzenMax = 3;
  z.gegner = [];
  z.geschosse = [{ x: 2.9, y: 4.5, vx: -0.1, vy: 0, radius: 0.12, schaden: 1, von: "gegner" }];
  const danach = Kern.tick(z, []);
  assert.equal(danach.spieler[0].herzen, 2);
  assert.equal(danach.geschosse.length, 0, "das Geschoss ist verbraucht");
});

test("Wenn der Spieler gerade unverwundbar ist, dann nimmt ein Gegnergeschoss ihm kein Herz", () => {
  const z = mit("kopierer", 11.5, 1.5);
  z.spieler[0].herzen = 3;
  z.spieler[0].unverwundbar = 30;
  z.gegner = [];
  z.geschosse = [{ x: 2.9, y: 4.5, vx: -0.1, vy: 0, radius: 0.12, schaden: 1, von: "gegner" }];
  assert.equal(Kern.tick(z, []).spieler[0].herzen, 3);
});

test("Wenn ein Gegnergeschoss trifft, dann ist der Spieler danach unverwundbar", () => {
  const z = mit("kopierer", 11.5, 1.5);
  z.gegner = [];
  z.geschosse = [{ x: 2.9, y: 4.5, vx: -0.1, vy: 0, radius: 0.12, schaden: 1, von: "gegner" }];
  const danach = Kern.tick(z, []);
  assert.ok(danach.spieler[0].unverwundbar > 0);
});

test("Wenn ein Gegnergeschoss eine Wand trifft, dann verschwindet es", () => {
  const z = mit("kopierer", 11.5, 1.5);
  z.gegner = [];
  z.geschosse = [{ x: 12.8, y: 4.5, vx: 0.2, vy: 0, radius: 0.12, schaden: 1, von: "gegner" }];
  assert.equal(Kern.tick(z, []).geschosse.length, 0, "rechte Wand beginnt bei x = 13");
});

test("Wenn ein Gegnergeschoss an einem Gegner vorbeifliegt, dann trifft es ihn nicht", () => {
  const z = mit("vokabelheft", 5.5, 4.5);
  z.spieler[0].x = 1.5; z.spieler[0].y = 1.5;
  z.geschosse = [{ x: 8.5, y: 4.5, vx: -0.2, vy: 0, radius: 0.12, schaden: 1, von: "gegner" }];
  let g = z;
  for (let i = 0; i < 25; i++) g = Kern.tick(g, []);
  assert.equal(g.gegner[0].leben, Kern.GEGNERTYPEN.vokabelheft.leben);
});

test("Wenn ein Spielergeschoss die Figur schneidet, dann bleibt es ohne Folgen für die Figur (Geschosse ohne von zählen als Spieler)", () => {
  const z = mit("vokabelheft", 11.5, 1.5);
  z.gegner = [];
  z.spieler[0].herzen = 3;
  z.geschosse = [{ x: 2.9, y: 4.5, vx: -0.1, vy: 0, radius: 0.12, schaden: 1 }];
  assert.equal(Kern.tick(z, []).spieler[0].herzen, 3);
});

test("Wenn der Spieler tot ist, dann wirft der Fernkämpfer nicht mehr", () => {
  const z = mit("kopierer", 7.5, 4.5, { abklingzeit: 0 });
  z.spieler[0].herzen = 0;
  assert.equal(Kern.tick(z, []).geschosse.length, 0);
});

test("Wenn der Fernkämpfer in einer Ecke bedrängt wird, dann steckt er nie in der Wand", () => {
  const z = mit("kopierer", 12.5, 6.5);
  z.spieler[0].x = 10.5; z.spieler[0].y = 5.5;
  const { z: ende } = lauf(z, 200, [[13, 6], [12, 7]]);
  assert.ok(ende.gegner.length === 1);
});

test("Wenn einige Ticks vergangen sind, dann hat der Wanderer seine Position verändert", () => {
  const z = mit("kolben", 8.5, 3.5);
  const danach = ticks(z, [], 30).gegner[0];
  assert.ok(abst(danach, { x: 8.5, y: 3.5 }) > 0.1, `bewegt um ${abst(danach, { x: 8.5, y: 3.5 })}`);
});

test("Wenn zwei Spiele mit demselben Seed laufen, dann läuft der Wanderer in beiden gleich", () => {
  const start = (seed) => { const z = Kern.neuesSpiel(seed, { raum: SAAL, phase: "spiel" }); z.gegner = [gegnerDa("kolben", 8.5, 3.5)]; z.spieler[0].herzen = 99; return z; };
  const weg = (seed) => { let z = start(seed); const w = []; for (let i = 0; i < 400; i++) { z = Kern.tick(z, []); w.push([z.gegner[0].x, z.gegner[0].y]); } return w; };
  assert.deepEqual(weg(5), weg(5));
  assert.notDeepEqual(weg(5), weg(6), "ein anderer Seed führt zu einem anderen Weg");
});

test("Wenn der Wanderer an eine Wand stößt, dann wählt er eine neue Richtung", () => {
  // Er steht bündig an der rechten Wand und will nach rechts
  const z = mit("kolben", 12.7, 3.5, { richtung: { x: 1, y: 0 }, richtungTicks: 100 });
  const danach = ticks(z, [], 3).gegner[0];
  assert.ok(danach.richtung.x < 1, "die Richtung ist nicht mehr nach rechts");
  assert.ok(abst(danach, { x: 12.7, y: 3.5 }) > 0, "er läuft in die neue Richtung weiter");
  assert.ok(danach.x <= 12.7 + 1e-9);
});

test("Wenn die Richtungszeit des Wanderers abläuft, dann wählt er eine neue Richtung", () => {
  const z = mit("kolben", 8.5, 3.5, { richtung: { x: 1, y: 0 }, richtungTicks: 1 });
  const danach = Kern.tick(z, []);
  assert.ok(danach.gegner[0].richtungTicks > 1, "eine neue Zeit läuft");
  assert.ok(danach.zufall !== z.zufall, "der Zufallsstand hat sich weitergedreht");
  // Bei jedem Zufallsstand ist die neue Richtung eine andere der acht und die neue Zeit liegt in dauer .. dauer + spanne
  const kolben = Kern.GEGNERTYPEN.kolben;
  const gewaehlt = new Set();
  for (let zufall = 1; zufall <= 60; zufall++) {
    const g = Kern.tick({ ...z, zufall }, []).gegner[0];
    assert.ok(Math.abs(g.richtung.x - 1) + Math.abs(g.richtung.y) > 1e-9, `Zufall ${zufall}: wieder nach rechts`);
    assert.ok(Math.abs(Math.hypot(g.richtung.x, g.richtung.y) - 1) < 1e-9, "Länge 1");
    assert.ok(g.richtungTicks >= kolben.richtungsdauer && g.richtungTicks <= kolben.richtungsdauer + kolben.richtungsspanne, `Zeit ${g.richtungTicks}`);
    gewaehlt.add(g.richtung.x.toFixed(3) + "," + g.richtung.y.toFixed(3));
  }
  assert.equal(gewaehlt.size, 7, "alle sieben anderen Richtungen kommen vor");
});

test("Wenn der Wanderer läuft, dann berührt er die Figur und nimmt ihr ein Herz", () => {
  const z = mit("kolben", 3.4, 4.5, { richtung: { x: -1, y: 0 }, richtungTicks: 100 });
  z.spieler[0].herzen = 3;
  assert.equal(ticks(z, [], 10).spieler[0].herzen, 2);
});

test("Wenn der Wanderer lange läuft, dann bleibt er im Raum und schaut nie in eine Wand", () => {
  const z = mit("kolben", 6.5, 3.5);
  z.spieler[0].x = 1.5; z.spieler[0].y = 1.5; z.spieler[0].herzen = 99;
  let zz = z;
  for (let t = 0; t < 2000; t++) {
    zz = Kern.tick(zz, []);
    const g = zz.gegner[0];
    assert.ok(g.x - 0.3 >= 1 - 1e-9 && g.x + 0.3 <= 13 + 1e-9 && g.y - 0.3 >= 1 - 1e-9 && g.y + 0.3 <= 7 + 1e-9, `Tick ${t}: (${g.x}, ${g.y})`);
  }
});

// Ansturm: Spitzer. Werte aus dem Datensatz, damit die Tests nicht an Zahlen hängen.
const SPITZER = Kern.GEGNERTYPEN.spitzer;
test("Wenn der Ansturm-Gegner die Figur sieht, dann beginnt er Anlauf zu nehmen (phase zielen)", () => {
  const z = mit("spitzer", 9.5, 4.5);
  const g = Kern.tick(z, []).gegner[0];
  assert.equal(g.phase, "zielen");
});

test("Wenn der Ansturm-Gegner Anlauf nimmt, dann bewegt er sich einige Ticks nicht", () => {
  let z = mit("spitzer", 9.5, 4.5);
  for (let i = 0; i < SPITZER.vorlauf - 1; i++) {
    z = Kern.tick(z, []);
    assert.deepEqual([z.gegner[0].x, z.gegner[0].y], [9.5, 4.5], `Tick ${i}`);
    assert.equal(z.gegner[0].phase, "zielen");
  }
});

test("Wenn der Anlauf vorbei ist, dann stürmt er schnell geradeaus in die Richtung, in der der Spieler zu Beginn stand", () => {
  let z = mit("spitzer", 9.5, 4.5); // Figur links davon bei (2.5, 4.5)
  z = ticks(z, [], SPITZER.vorlauf);
  z.spieler[0].y = 6.0; // die Figur weicht nach unten aus: er stürmt trotzdem nach links
  z.spieler[0].x = 2.5;
  const vor = z.gegner[0];
  const danach = Kern.tick(z, []).gegner[0];
  assert.equal(danach.phase, "stuermen");
  nahe(vor.x - danach.x, SPITZER.ansturmTempo, 1e-9);
  nahe(danach.y, vor.y, 1e-9);
  assert.ok(SPITZER.ansturmTempo > 3 * Kern.GEGNERTYPEN.vokabelheft.tempo, "viel schneller als ein Verfolger");
});

// Ansturm-Gegner (6.5, 1.5) sieht die Figur (3.5, 1.5) links; nach dem Anlauf steht die Figur nicht mehr im Weg
function nachAnlauf() {
  let z = mit("spitzer", 6.5, 1.5);
  z.spieler[0].x = 3.5; z.spieler[0].y = 1.5;
  z = ticks(z, [], SPITZER.vorlauf);
  z.spieler[0].y = 6.5;
  return z;
}

test("Wenn er beim Stürmen eine Wand trifft, dann bleibt er stehen und beginnt von vorn", () => {
  let z = nachAnlauf();
  z = ticks(z, [], 30); // 3 Kacheln Weg bis zur Wand bei x = 1 (Mitte dann 1.3): bei Tempo 0.2 reichen 30 Ticks nicht ganz nötig
  const g = z.gegner[0];
  nahe(g.x, 1.3, 1e-9);
  assert.equal(g.phase, "erholen");
  z = ticks(z, [], SPITZER.erholung + 1);
  assert.ok(["warten", "zielen"].includes(z.gegner[0].phase));
  assert.equal(z.gegner[0].phase, "zielen", "die Figur ist in Sicht: er nimmt wieder Anlauf");
});

test("Wenn der Ansturm-Gegner sich erholt, dann bewegt er sich nicht", () => {
  let z = ticks(nachAnlauf(), [], 30);
  assert.equal(z.gegner[0].phase, "erholen");
  const vor = z.gegner[0];
  z = ticks(z, [], 10);
  assert.deepEqual([z.gegner[0].x, z.gegner[0].y], [vor.x, vor.y]);
});

test("Wenn er die Figur beim Stürmen trifft, dann verliert sie ein Herz und er erholt sich", () => {
  let z = mit("spitzer", 6.5, 1.5);
  z.spieler[0].x = 3.5; z.spieler[0].y = 1.5; z.spieler[0].herzen = 3;
  z = ticks(z, [], SPITZER.vorlauf + 20);
  assert.equal(z.spieler[0].herzen, 2);
  assert.equal(z.gegner[0].phase, "erholen");
});

test("Wenn die Ansturm-Zeit abläuft, bevor er eine Wand trifft, dann hört er auf zu stürmen", () => {
  const z = mit("spitzer", 12.5, 4.5, {}, ["##########################", "#........................#", "#........................#", "#........................#", "#.S......................#", "#........................#", "#........................#", "##########################"]);
  z.spieler[0].x = 6.5; z.spieler[0].y = 4.5; // Abstand 6, in Reichweite
  let zz = ticks(z, [], SPITZER.vorlauf);
  zz.spieler[0].y = 6.5; // die Figur steht dem Sturm nicht im Weg
  zz = ticks(zz, [], SPITZER.ansturmDauer);
  assert.equal(zz.gegner[0].phase, "erholen");
  nahe(zz.gegner[0].x, 12.5 - SPITZER.ansturmDauer * SPITZER.ansturmTempo, 1e-9);
  assert.ok(zz.gegner[0].x > 1.3 + 1e-6, "ohne Wand gestoppt: noch nicht an der Wand");
});

test("Wenn die Figur außer Reichweite oder verdeckt ist, dann wartet der Ansturm-Gegner", () => {
  const z = mit("spitzer", 12.5, 6.5); // Abstand zu (2.5, 4.5) > 7
  const g = Kern.tick(z, []).gegner[0];
  assert.notEqual(g.phase, "zielen");
  const verdeckt = mit("spitzer", 6.5, 2.5, {}, ["##########", "#........#", "#.S..o.s.#", "#........#", "##########"].map((r) => r.replace("s", ".")));
  verdeckt.gegner[0].y = 2.5;
  assert.notEqual(Kern.tick(verdeckt, []).gegner[0].phase, "zielen");
});

test("Wenn der Spieler tot ist, dann nimmt der Ansturm-Gegner keinen Anlauf", () => {
  const z = mit("spitzer", 6.5, 4.5);
  z.spieler[0].herzen = 0;
  assert.notEqual(Kern.tick(z, []).gegner[0].phase, "zielen");
});

test("Wenn ein neuer Gegner nur als Datensatz mit vorhandenem Muster eingetragen wird, dann funktioniert er ohne Codeänderung", () => {
  const typen = Kern.GEGNERTYPEN;
  try {
    typen.testschwamm = { name: "Testschwamm", muster: "fernkaempfer", leben: 1, tempo: 0.05, radius: 0.3, schaden: 2, farbe: "#fff",
                          bild: "gegner/kopierer", erfahrung: 5, abstand: 2, reichweite: 8, abklingzeit: 10, geschossTempo: 0.2, geschossRadius: 0.1 };
    typen.testlaeufer = { name: "Testläufer", muster: "wanderer", leben: 1, tempo: 0.1, radius: 0.3, schaden: 1, farbe: "#fff",
                          bild: "gegner/kolben", erfahrung: 1, richtungsdauer: 5, richtungsspanne: 0 };
    typen.teststurm = { name: "Teststurm", muster: "ansturm", leben: 1, tempo: 0, radius: 0.3, schaden: 1, farbe: "#fff",
                        bild: "gegner/spitzer", erfahrung: 1, reichweite: 9, vorlauf: 3, ansturmTempo: 0.3, ansturmDauer: 10, erholung: 4 };
    const schwamm = Kern.tick(mit("testschwamm", 8.5, 4.5), []);
    assert.equal(schwamm.geschosse.length, 1, "wirft sofort (Abklingzeit 10 läuft erst danach)");
    assert.equal(schwamm.geschosse[0].schaden, 2, "Schaden stammt aus dem Datensatz");
    nahe(Math.hypot(schwamm.geschosse[0].vx, schwamm.geschosse[0].vy), 0.2, 1e-9);
    const laeufer = ticks(mit("testlaeufer", 8.5, 3.5), [], 3).gegner[0];
    nahe(Math.hypot(laeufer.x - 8.5, laeufer.y - 3.5), 0.3, 1e-9);
    const sturm = ticks(mit("teststurm", 8.5, 4.5), [], 5).gegner[0];
    assert.equal(sturm.phase, "stuermen");
    nahe(8.5 - sturm.x, 0.3 * 2, 1e-9);
  } finally {
    delete typen.testschwamm; delete typen.testlaeufer; delete typen.teststurm;
  }
});

test("Wenn die Gegnertypen aufgelistet werden, dann hat jeder eine Erfahrung (Zahl) und ein vorhandenes Muster, die neuen Typen je eines der drei Muster", () => {
  const muster = new Set();
  for (const name in Kern.GEGNERTYPEN) {
    const t = Kern.GEGNERTYPEN[name];
    assert.equal(typeof t.erfahrung, "number", name);
    assert.ok(t.erfahrung >= 1, name);
    muster.add(t.muster);
  }
  assert.equal(Kern.GEGNERTYPEN.vokabelheft.erfahrung, 1);
  for (const m of ["verfolger", "fernkaempfer", "wanderer", "ansturm"]) assert.ok(muster.has(m), m);
});

test("Wenn der Musterraum geladen wird, dann stehen darin Gegner aller vier Muster mit Abstand zum Start", () => {
  const z = Kern.neuesSpiel(1, { raum: Kern.MUSTERRAUM });
  for (const g of z.gegner) assert.ok(abst(g, z.spieler[0]) >= 4, `${g.typ} zu nah am Start`);
  const typen = z.gegner.map((g) => Kern.GEGNERTYPEN[g.typ].muster);
  for (const m of ["verfolger", "fernkaempfer", "wanderer", "ansturm"]) assert.ok(typen.includes(m), m);
});

// Langer Lauf mit allen Mustern in einem Raum mit Tischen; die Figur läuft eine feste Runde und wirft/schlägt.
const MISCHRAUM = [
  "################",
  "#..............#",
  "#.o...v....k...#",
  "#.........o....#",
  "#..S...ow......#",
  "#..............#",
  "#.....o.....a..#",
  "#..............#",
  "################",
];
const RUNDE = [{ rechts: true }, { rechts: true, unten: true }, { unten: true, werfen: true, ziel: { x: 8.5, y: 4.5 } }, { links: true, schlagen: true, ziel: { x: 5.5, y: 4.5 } },
               { links: true, oben: true }, { oben: true }];
function langerLauf(seed, n, pruefe) {
  let z = Kern.neuesSpiel(seed, { raum: MISCHRAUM, phase: "spiel" });
  z.spieler[0].herzen = z.spieler[0].herzenMax = 999;
  for (let t = 0; t < n; t++) {
    const e = [RUNDE[Math.floor(t / 20) % RUNDE.length]];
    z = Kern.tick(z, e);
    if (pruefe) pruefe(z, t, e);
  }
  return z;
}

test("Wenn alle Muster lange laufen, dann ragt nie ein Gegner in eine feste Kachel", () => {
  const kacheln = MISCHRAUM;
  langerLauf(3, 3000, (z, t) => {
    for (const g of z.gegner) {
      const r = Kern.GEGNERTYPEN[g.typ].radius;
      for (let j = 0; j < kacheln.length; j++) for (let i = 0; i < kacheln[j].length; i++) {
        if (kacheln[j][i] === "#" || kacheln[j][i] === "o") assert.ok(!ragtIn(g, i, j, r), `Tick ${t}: ${g.typ} (${g.x}, ${g.y}) in Kachel (${i}, ${j})`);
      }
    }
  });
});

test("Wenn alle Muster laufen, dann ist der Zustand nach jedem Tick reines JSON und der alte Zustand bleibt unverändert", () => {
  let z = Kern.neuesSpiel(9, { raum: MISCHRAUM, phase: "spiel" });
  z.spieler[0].herzen = z.spieler[0].herzenMax = 999;
  for (let t = 0; t < 1500; t++) {
    const e = [RUNDE[Math.floor(t / 20) % RUNDE.length]];
    const vorher = JSON.stringify(z);
    const neu = Kern.tick(z, e);
    assert.equal(JSON.stringify(z), vorher, `Tick ${t}: der alte Zustand wurde verändert`);
    assert.deepEqual(JSON.parse(JSON.stringify(neu)), neu, `Tick ${t}: nicht JSON-fähig`);
    z = neu;
  }
});

test("Wenn zwei Spiele mit demselben Seed und denselben Eingaben mit allen Mustern laufen, dann sind sie Tick für Tick gleich", () => {
  const a = []; const b = [];
  langerLauf(11, 1500, (z) => a.push(JSON.stringify(z)));
  langerLauf(11, 1500, (z) => b.push(JSON.stringify(z)));
  assert.deepEqual(a, b);
  const c = [];
  langerLauf(12, 1500, (z) => c.push(JSON.stringify(z)));
  assert.notDeepEqual(a, c);
});

test("Wenn alle Muster laufen, dann treten alle Phasen und Gegnergeschosse im Lauf tatsächlich auf", () => {
  const phasen = new Set(); let geschosse = 0;
  langerLauf(3, 3000, (z) => {
    for (const g of z.gegner) if (g.phase) phasen.add(g.phase);
    geschosse += z.geschosse.filter((s) => s.von === "gegner").length;
  });
  for (const p of ["warten", "zielen", "stuermen", "erholen"]) assert.ok(phasen.has(p), p);
  assert.ok(geschosse > 0);
});

test("Wenn der Spieler besiegt wird, dann werfen alle Fernkämpfer und Wanderer weiter ohne Fehler und der Lauf endet", () => {
  let z = Kern.neuesSpiel(2, { raum: MISCHRAUM, phase: "spiel" });
  const start = z.gegner.map((g) => [g.typ, g.x, g.y]);
  let gegnerGeschoss = false, kolbenBewegt = false;
  for (let t = 0; t < 4000 && z.phase === "spiel"; t++) {
    z = Kern.tick(z, []);
    if (z.geschosse.some((g) => g.von === "gegner")) gegnerGeschoss = true;
    for (const g of z.gegner) {
      if (g.typ === "kolben" && Math.hypot(g.x - start.find((a) => a[0] === "kolben")[1], g.y - start.find((a) => a[0] === "kolben")[2]) > 1) kolbenBewegt = true;
    }
  }
  assert.equal(z.phase, "vorbei");
  assert.equal(z.spieler[0].herzen, 0);
  assert.ok(gegnerGeschoss, "der Fernkämpfer hat geworfen");
  assert.ok(kolbenBewegt, "der Wanderer ist gelaufen");
  assert.deepEqual(Kern.tick(z, []).gegner, z.gegner, "nach dem Ende bewegt sich nichts mehr");
});

test("Wenn die Figur still steht, dann dringt kein Gegner eines Musters in sie ein", () => {
  for (const typ of ["vokabelheft", "kopierer", "kolben", "spitzer"]) {
    for (const [x, y] of [[4.5, 4.5], [3.5, 5.5], [9.5, 3.5]]) {
      let z = mit(typ, x, y);
      for (let t = 0; t < 600; t++) {
        z = Kern.tick(z, []);
        const g = z.gegner[0];
        assert.ok(abst(g, z.spieler[0]) >= 0.6 - 1e-6, `${typ} ab (${x}, ${y}), Tick ${t}: Abstand ${abst(g, z.spieler[0])}`);
      }
    }
  }
});

test("Wenn zwei Gegner übereinander stehen, dann stoßen sie sich ab, auch Fernkämpfer und Wanderer", () => {
  const z = mit("kolben", 8.5, 3.5);
  z.gegner.push(gegnerDa("kopierer", 8.5, 3.5, { id: 1 }));
  const danach = Kern.tick(z, []).gegner;
  assert.ok(abst(danach[0], danach[1]) > 0.1);
});

// ===== Befunde der unabhängigen Prüfung (#7, #11, #12–#14) =====
// Zufallsziehungen sind von außen messbar: jede Ziehung addiert 0x6d2b79f5 zum Zufallsstand (mod 2³²).
const ZIEHUNG_INVERS = (() => { let x = 1; for (let i = 0; i < 40; i++) x = Math.imul(x, 2 - Math.imul(0x6d2b79f5, x)); return x; })();
const ziehungen = (vor, nach) => Math.imul((nach - vor) | 0, ZIEHUNG_INVERS) >>> 0;

// -- 1. Ankunft: nie in einer festen Kachel, nie in der Tür --
const RAUM_TISCH_AN_TUER = [
  "##########",
  "#........#",
  "To.......#", // Tisch direkt hinter der linken Tür (0, 2)
  "#........#",
  "##########",
];
test("Wenn hinter der Gegentür ein Tisch steht, dann landet die Figur auf der nächsten freien Bodenkachel", () => {
  let z = nachRechts(etage(RAUM_LEER, RAUM_TISCH_AN_TUER));
  assert.equal(z.stockwerk.aktuell, 1);
  assert.equal(festeKachel(z), false);
  assert.deepEqual([z.spieler[0].x, z.spieler[0].y], [2.5, 2.5]); // Kachel (1, 2) ist der Tisch, (2, 2) die nächste freie
  z = ticks(z, [], 5);
  assert.equal(z.stockwerk.aktuell, 1, "springt nicht zurück");
  assert.notEqual(Math.floor(z.spieler[0].x), 0, "nicht in der Tür");
});

test("Wenn hinter der Gegentür Wand-, Tisch- und Türkacheln liegen, dann steht die Figur auf einer Bodenkachel", () => {
  const eng = ["##########", "#o.......#", "To.......#", "#o.......#", "##########"]; // Tischreihe hinter der Tür
  const z = nachRechts(etage(RAUM_LEER, eng));
  const s = z.spieler[0];
  assert.equal(eng[Math.floor(s.y)][Math.floor(s.x)], ".");
  assert.equal(festeKachel(z), false);
});

// -- 2. Ruhiger Ankunftsmoment --
const RAUM_FERN = ["##########", "#........#", "T....k...#", "#........#", "##########"]; // Kopierer sieht die Ankunft
const RAUM_HEFT_AN_TUER = ["##########", "#........#", "Tv.......#", "#........#", "##########"]; // Heft auf der Ankunftskachel
const RAUM_HEFT_FERN = ["##########", "#........#", "T.....v..#", "#........#", "##########"];
const RAUM_SPITZER = ["##########", "#........#", "T.....a..#", "#........#", "##########"];
const RAUM_KOLBEN = ["##########", "#........#", "T.....w..#", "#........#", "##########"];

test("Wenn die Figur einen Raum mit Gegnern betritt, dann warten die Gegner 40 Ticks und bewegen sich erst danach", () => {
  let z = nachRechts(etage(RAUM_LEER, RAUM_HEFT_FERN));
  const start = [z.gegner[0].x, z.gegner[0].y];
  for (let t = 1; t <= 40; t++) {
    z = Kern.tick(z, []);
    assert.deepEqual([z.gegner[0].x, z.gegner[0].y], start, `Tick ${t}`);
  }
  z = Kern.tick(z, []);
  assert.notDeepEqual([z.gegner[0].x, z.gegner[0].y], start, "Tick 41: er läuft los");
});

test("Wenn ein Fernkämpfer die Ankunft sieht, dann wirft er erst nach 40 Ticks", () => {
  let z = nachRechts(etage(RAUM_LEER, RAUM_FERN));
  for (let t = 1; t <= 40; t++) {
    z = Kern.tick(z, []);
    assert.equal(z.geschosse.length, 0, `Tick ${t}`);
  }
  assert.equal(Kern.tick(z, []).geschosse.length, 1, "Tick 41: erster Wurf");
});

test("Wenn ein Gegner auf der Ankunftskachel steht, dann gibt es 40 Ticks lang keinen Berührungsschaden und danach schon", () => {
  let z = nachRechts(etage(RAUM_LEER, RAUM_HEFT_AN_TUER));
  assert.equal(z.spieler[0].herzen, 3);
  for (let t = 1; t <= 40; t++) {
    z = Kern.tick(z, []);
    assert.equal(z.spieler[0].herzen, 3, `Tick ${t}`);
  }
  z = ticks(z, [], 3);
  assert.equal(z.spieler[0].herzen, 2);
});

test("Wenn ein Wanderer oder ein Ansturm-Gegner die Ankunft erwartet, dann ändern sich 40 Ticks lang weder Gegner noch Zufall", () => {
  for (const raum of [RAUM_KOLBEN, RAUM_SPITZER]) {
    const z0 = nachRechts(etage(RAUM_LEER, raum));
    const z = ticks(z0, [], 40);
    assert.deepEqual(z.gegner, z0.gegner);
    assert.equal(z.zufall, z0.zufall);
  }
});

test("Wenn Pause oder Wahlphase ist, dann läuft die Ruhe nicht ab", () => {
  const z0 = nachRechts(etage(RAUM_LEER, RAUM_HEFT_FERN));
  let p = Kern.tick(z0, [{ pause: true }]);
  assert.equal(p.phase, "pause");
  p = ticks(p, [], 60);
  p = Kern.tick(p, [{ pause: true }]);
  assert.equal(p.phase, "spiel");
  for (let t = 1; t <= 40; t++) {
    p = Kern.tick(p, []);
    assert.equal(p.gegner[0].x, z0.gegner[0].x, `nach der Pause, Tick ${t}`);
  }
  assert.notEqual(Kern.tick(p, []).gegner[0].x, z0.gegner[0].x);
  const wahl = { ...z0, phase: "levelup", auswahl: ["schnellwurf", "spurt"], wahlSpieler: 0 };
  const eingefroren = ticks(wahl, [], 60);
  assert.deepEqual(eingefroren, wahl);
});

test("Wenn die Figur einen leeren Raum betritt oder das Spiel beginnt, dann gibt es keine Ruhe und die Gegner sind sofort aktiv", () => {
  const start = spiel(["##########", "#.S...v..#", "#........#", "##########"]);
  assert.notDeepEqual(Kern.tick(start, []).gegner[0], start.gegner[0], "Startraum: Gegner laufen sofort");
});

// -- 4. Tempo größer als eine Kachel pro Tick --
test("Wenn ein Wanderer Tempo 2.5 hat, dann läuft er 2.5 Kacheln pro Tick", () => {
  Kern.GEGNERTYPEN.testrenner = { name: "Testrenner", muster: "wanderer", leben: 1, tempo: 2.5, radius: 0.3, schaden: 1, farbe: "#fff",
                                  bild: "gegner/kolben", erfahrung: 1, richtungsdauer: 100, richtungsspanne: 0 };
  try {
    const raum = ["####################", "#..................#", "#..................#", "#..................#", "#.S................#", "#..................#", "####################"];
    const z = mit("testrenner", 5.5, 2.5, { richtung: { x: 1, y: 0 }, richtungTicks: 100 }, raum);
    const danach = Kern.tick(z, []).gegner[0];
    nahe(danach.x, 8.0, 1e-9);
    nahe(danach.y, 2.5, 1e-9);
  } finally {
    delete Kern.GEGNERTYPEN.testrenner;
  }
});

test("Wenn der Ansturm-Gegner ansturmTempo 1.5 hat, dann stürmt er 1.5 Kacheln pro Tick", () => {
  Kern.GEGNERTYPEN.testsprint = { ...SPITZER, name: "Testsprint", ansturmTempo: 1.5, reichweite: 14 };
  try {
    const raum = ["####################", "#..................#", "#..................#", "#..................#", "#.S................#", "#..................#", "#..................#", "####################"];
    let z = mit("testsprint", 15.5, 4.5, {}, raum);
    z = ticks(z, [], SPITZER.vorlauf);
    z.spieler[0].y = 6.5; // steht dem Sturm nicht im Weg
    const vor = z.gegner[0];
    const danach = Kern.tick(z, []).gegner[0];
    assert.equal(danach.phase, "stuermen");
    nahe(vor.x - danach.x, 1.5, 1e-9);
  } finally {
    delete Kern.GEGNERTYPEN.testsprint;
  }
});

// -- 5. Wahl außerhalb der angebotenen Karten --
test("Wenn nur zwei Karten angeboten werden und wahl außerhalb liegt, dann bleibt die Wahlphase unverändert", () => {
  const z = inWahlphase({ gesammelt: { schnellwurf: 3, scharfwurf: 3, kraftschlag: 3 } });
  assert.equal(z.auswahl.length, 2);
  assert.deepEqual([...z.auswahl].sort(), ["ausdauer", "spurt"]);
  for (const wahl of [2, 3, -1, 1.5, "1", NaN, null, undefined]) {
    assert.deepEqual(Kern.tick(z, [{ wahl }]), z, String(wahl));
  }
  assert.equal(Kern.tick(z, WAHL(1)).phase, "spiel", "eine gültige Wahl geht weiter");
});

// -- 6. Pause friert alle Muster samt Zufall ein (P1) --
test("Wenn Pause ist und Kopierer, Kolben und Spitzer im Raum stehen, dann bleiben Gegner und Zufall unverändert", () => {
  const z = spiel(SAAL);
  z.gegner = [
    gegnerDa("kopierer", 7.5, 4.5, { id: 0, abklingzeit: 50 }),
    gegnerDa("kolben", 9.5, 2.5, { id: 1, richtung: { x: 1, y: 0 }, richtungTicks: 1 }),
    gegnerDa("spitzer", 11.5, 6.5, { id: 2, phase: "zielen", phaseTicks: 20, richtung: { x: -1, y: 0 } }),
  ];
  z.naechsteId = 3;
  const erwartet = JSON.parse(JSON.stringify(z.gegner));
  let p = Kern.tick(z, [{ pause: true }]);
  assert.equal(p.phase, "pause");
  assert.deepEqual(p.gegner, erwartet);
  assert.equal(p.zufall, z.zufall);
  p = ticks(p, [{ rechts: true }], 30);
  assert.deepEqual(p.gegner, erwartet);
  assert.equal(p.zufall, z.zufall);
  assert.equal(p.tick, z.tick);
});

// -- 7. Zufall wird genau so weitergereicht, wie gezogen wird (Z3, Z5, Z6, Z7, O8) --
test("Wenn ein Gegner mit Aufstieg besiegt wird, dann zieht der Tick einen Drop-Wurf, bei Drop einen Typ und drei Karten", () => {
  const drops = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    const ende = besiegeHeft({ erfahrung: 2 }, { zufall: seed });
    assert.equal(ende.phase, "levelup");
    const drop = ende.gegenstaende.length; // der Drop liegt zu weit von der Figur, um gleich aufgehoben zu werden
    drops.add(drop);
    assert.equal(ziehungen(seed, ende.zufall), 1 + drop + 3, `Seed ${seed}`);
  }
  assert.deepEqual([...drops].sort(), [0, 1]);
  // ohne Aufstieg keine Kartenziehung
  for (let seed = 1; seed <= 40; seed++) {
    const ende = besiegeHeft({ erfahrung: 0 }, { zufall: seed });
    assert.equal(ziehungen(seed, ende.zufall), 1 + ende.gegenstaende.length, `Seed ${seed}`);
  }
});

test("Wenn nach der Wahl ein zweiter Aufstieg ansteht, dann zieht die zweite Auswahl drei Karten und die letzte Wahl keine", () => {
  const erste = besiegeHeft({ erfahrung: 8 }, { zufall: 11 }); // 9 Erfahrung: Stufe 2 (3), dann Stufe 3 (5)
  const zweite = Kern.tick(erste, WAHL(0));
  assert.equal(zweite.phase, "levelup");
  assert.equal(ziehungen(erste.zufall, zweite.zufall), 3);
  const fertig = Kern.tick(zweite, WAHL(1));
  assert.equal(fertig.phase, "spiel");
  assert.equal(ziehungen(zweite.zufall, fertig.zufall), 0);
});

// Läuft, bis der Raum wechselt; liefert den letzten Zustand davor und den ersten danach
function wechselMitVorzustand(z, eingaben) {
  for (let n = 0; n < 600; n++) {
    const danach = Kern.tick(z, eingaben);
    if (danach.stockwerk.aktuell !== z.stockwerk.aktuell) return { vor: z, nach: danach };
    z = danach;
  }
  throw new Error("kein Raumwechsel");
}

test("Wenn die Figur einen Raum betritt, dann zieht der Zufall genau einmal je Gegenstand 'g' des Raums", () => {
  const raeume = [
    [["##########", "#........#", "T........#", "#........#", "##########"], 0],
    [["##########", "#.......g#", "T........#", "#........#", "##########"], 1],
    [["##########", "#.g....g.#", "T........#", "#........#", "##########"], 2],
    [["##########", "#.g.gg.g.#", "T.......g#", "#........#", "##########"], 5],
  ];
  for (const [raum, anzahl] of raeume) {
    const { vor, nach } = wechselMitVorzustand(etage(RAUM_LEER, raum), RECHTS);
    assert.equal(nach.gegenstaende.length, anzahl);
    assert.equal(ziehungen(vor.zufall, nach.zufall), anzahl);
  }
});

test("Wenn ein Wanderer eine Richtung wählt, dann zieht er zwei Zahlen; läuft er nur weiter, dann keine", () => {
  const weiter = mit("kolben", 8.5, 3.5, { richtung: { x: 1, y: 0 }, richtungTicks: 50 });
  assert.equal(ziehungen(weiter.zufall, Kern.tick(weiter, []).zufall), 0);
  const abgelaufen = mit("kolben", 8.5, 3.5, { richtung: { x: 1, y: 0 }, richtungTicks: 1 });
  assert.equal(ziehungen(abgelaufen.zufall, Kern.tick(abgelaufen, []).zufall), 2);
  const wand = mit("kolben", 12.7, 3.5, { richtung: { x: 1, y: 0 }, richtungTicks: 100 });
  assert.equal(ziehungen(wand.zufall, Kern.tick(wand, []).zufall), 2);
  const neu = mit("kolben", 8.5, 3.5);
  assert.equal(ziehungen(neu.zufall, Kern.tick(neu, []).zufall), 2);
});

test("Wenn zwei Wanderer im selben Tick eine Richtung wählen, dann bekommt der zweite den weitergedrehten Zufallsstand", () => {
  const z = mit("kolben", 6.5, 3.5, { id: 0, richtung: { x: 1, y: 0 }, richtungTicks: 1 });
  z.gegner.push(gegnerDa("kolben", 6.5, 3.5, { id: 1, richtung: { x: 1, y: 0 }, richtungTicks: 1 }));
  z.gegner[1].y = 5.5;
  const danach = Kern.tick(z, []);
  assert.equal(ziehungen(z.zufall, danach.zufall), 4);
  const [a, b] = danach.gegner;
  assert.ok(a.richtungTicks !== b.richtungTicks || a.richtung.x !== b.richtung.x || a.richtung.y !== b.richtung.y, "verschiedene Würfe, verschiedene Wahl");
});

// -- 8. Ids bleiben über Räume hinweg eindeutig (R4, R5) --
test("Wenn die Figur zwei Räume mit Gegnern und Gegenständen betritt, dann sind alle Gegner- und Gegenstands-Ids verschieden", () => {
  const A = ["##########", "#......g.#", "#.S.v....T", "#........#", "##########"];
  const B = ["##########", "#.g....g.#", "T..v..v..#", "#........#", "##########"];
  let z = besiege(etage(A, B));
  assert.equal(z.stockwerk.aktuell, 0);
  assert.ok(z.gegenstaende.some((d) => d.id === 0), "der Gegenstand des ersten Raums liegt noch");
  z = nachRechts(z);
  assert.equal(z.stockwerk.aktuell, 1);
  const gegnerIds = z.gegner.map((g) => g.id);
  assert.equal(gegnerIds.length, 2);
  assert.ok(gegnerIds.every((id) => id >= 1), `Gegner-Ids ${gegnerIds}: der Gegner des ersten Raums hatte die 0`);
  assert.equal(new Set(gegnerIds).size, 2);
  assert.ok(gegnerIds.every((id) => id < z.naechsteId));
  const gespeichert = z.stockwerk.raeume[0].gegenstaende;
  assert.ok(gespeichert.some((d) => d.id === 0), "der liegengebliebene Gegenstand ist im Stockwerk gespeichert");
  const ids = z.gegenstaende.concat(gespeichert).map((d) => d.id);
  assert.equal(z.gegenstaende.length, 2);
  assert.equal(new Set(ids).size, ids.length, `Gegenstands-Ids ${ids}`);
  assert.ok(ids.every((id) => id < z.naechsteGegenstandId));
});

// -- 9. Koop: alle Figuren kommen an der Ankunftsstelle an (R9) --
test("Wenn zwei Figuren spielen und eine durch die Tür geht, dann stehen nach dem Wechsel beide an der Ankunftsstelle", () => {
  const z = etage(RAUM_LEER, RAUM_ENDE);
  z.spieler = [z.spieler[0], { ...z.spieler[0], x: 7.5, y: 1.5 }];
  const nach = bis(z, [{ rechts: true }, {}], (s) => s.stockwerk.aktuell === 1);
  assert.equal(nach.stockwerk.aktuell, 1);
  for (const s of nach.spieler) assert.deepEqual([s.x, s.y], [1.5, 2.5]);
});

// -- 10. Türen schließen bei jedem Gegnertyp (R7) --
test("Wenn ein Raum nur einen Kopierer, nur einen Kolben oder nur einen Spitzer hat, dann sind die Türen beim Betreten zu", () => {
  for (const zeichen of ["k", "w", "a"]) {
    const raum = ["##########", "#........#", "T.....X..#", "#........#", "##########"].map((r) => r.replace("X", zeichen));
    const z = nachRechts(etage(RAUM_LEER, raum));
    assert.equal(z.stockwerk.aktuell, 1, zeichen);
    assert.equal(z.gegner.length, 1, zeichen);
    assert.equal(z.raum.tuerenZu, true, zeichen);
  }
});

// -- 11. Koop und Aufstieg (E7, E9) --
function koopKampf(erfahrung0, herzen0, erfahrung1 = 2) {
  const z = spiel(SCHADENRAUM);
  const f = z.spieler[0];
  z.spieler = [{ ...f, x: 2.5, y: 3.5, erfahrung: erfahrung0, herzen: herzen0 }, { ...f, x: 2.5, y: 1.5, erfahrung: erfahrung1 }];
  z.gegner = [{ id: 0, typ: "vokabelheft", x: 3.5, y: 1.5, leben: 1, blinken: 0 }];
  return Kern.tick(z, [{}, { schlagen: true, ziel: { x: 7.5, y: 1.5 } }]);
}

test("Wenn die zweite Figur aufsteigt, dann zählt nur ihre Wahl (Koop: auswahl je Figur, #20)", () => {
  const z = koopKampf(0, 3);
  assert.equal(z.phase, "levelup");
  assert.equal(z.auswahl[0], null);
  assert.deepEqual(z.gewaehlt, [true, false]);
  assert.deepEqual(Kern.tick(z, [{ wahl: 0 }, {}]), z, "die Wahl der anderen Figur zählt nicht");
  const ende = Kern.tick(z, [{ wahl: 0 }, { wahl: 2 }]);
  assert.equal(ende.phase, "spiel");
  assert.deepEqual(ende.spieler[1].gesammelt, { [z.auswahl[1][2]]: 1 });
  assert.deepEqual(ende.spieler[0].gesammelt, {});
});

test("Wenn eine ausgeschiedene Figur im Koop genug Erfahrung hat, dann steigt sie auf und darf wählen (#20)", () => {
  const z = koopKampf(99, 0, 0);
  assert.equal(z.spieler[0].herzen, 0);
  assert.equal(z.phase, "levelup");
  assert.ok(z.spieler[0].stufe > 1);
  assert.equal(z.auswahl[0].length, 3);
  assert.equal(z.gewaehlt[0], false);
  assert.equal(z.spieler[1].erfahrung, 1, "die lebende Figur bekommt die Erfahrung des Hefts");
});

// -- 12. Gegnergeschosse, Ansturm, Wanderer --
test("Wenn ein Gegnergeschoss durch eine ausgeschiedene Figur fliegt, dann fliegt es weiter und trifft sie nicht", () => {
  const z = spiel(SAAL);
  const f = z.spieler[0];
  z.spieler = [{ ...f, x: 5.5, y: 4.5, herzen: 0 }, { ...f, x: 1.5, y: 1.5, herzen: 3 }];
  z.geschosse = [{ x: 5.3, y: 4.5, vx: 0.25, vy: 0, radius: 0.12, schaden: 1, von: "gegner" }];
  const danach = Kern.tick(z, []);
  assert.equal(danach.geschosse.length, 1);
  nahe(danach.geschosse[0].x, 5.55);
  assert.equal(danach.spieler[0].unverwundbar, 0);
});

test("Wenn eine ausgeschiedene Figur im Weg des Sturms steht, dann stürmt der Ansturm-Gegner weiter", () => {
  let z = mit("spitzer", 9.5, 4.5);
  z = ticks(z, [], SPITZER.vorlauf);
  z.spieler[0].y = 6.5;
  z.spieler = [z.spieler[0], { ...z.spieler[0], x: 8.75, y: 4.5, herzen: 0 }]; // 0.55 vor dem Spitzer nach dem ersten Sturmschritt
  const danach = Kern.tick(z, []).gegner[0];
  assert.equal(danach.phase, "stuermen");
  nahe(danach.x, 9.5 - SPITZER.ansturmTempo, 1e-9);
});

test("Wenn der Sturm schräg läuft und eine Achse an die Wand stößt, dann endet der Sturm", () => {
  const z = mit("spitzer", 6.5, 6.7, { phase: "stuermen", phaseTicks: 30, richtung: { x: Math.SQRT1_2, y: Math.SQRT1_2 } });
  const danach = Kern.tick(z, []).gegner[0];
  assert.equal(danach.phase, "erholen");
  nahe(danach.x, 6.5 + SPITZER.ansturmTempo * Math.SQRT1_2, 1e-9);
  nahe(danach.y, 6.7, 1e-9);
});

test("Wenn ein Gegnergeschoss die Figur trifft, dann wirkt es erst, wenn die Unverwundbarkeit höchstens noch einen Tick dauert", () => {
  const trifft = (unverwundbar) => {
    const z = spiel(SAAL);
    z.gegner = [];
    z.spieler[0].unverwundbar = unverwundbar;
    z.geschosse = [{ x: 3.0, y: 4.5, vx: -0.1, vy: 0, radius: 0.12, schaden: 1, von: "gegner" }];
    const danach = Kern.tick(z, []);
    assert.equal(danach.geschosse.length, 0, "das Geschoss ist verbraucht");
    return danach.spieler[0].herzen;
  };
  assert.equal(trifft(0), 2);
  assert.equal(trifft(1), 2);
  assert.equal(trifft(2), 3);
});

// -- weitere Lücken aus der Mutationsprüfung --
test("Wenn die Kachel hinter der Gegentür und ihre Nachbarn bis zur Tür feste Kacheln sind, dann steht die Figur auf dem nächsten Boden, nie in der Tür", () => {
  const raum = ["##########", "Too......#", "#........#", "##########"]; // Tür (0, 1), Tische (1, 1) und (2, 1)
  const z = nachRechts(etage(["##########", "#.S......T", "#........#", "##########"], raum));
  assert.equal(z.stockwerk.aktuell, 1);
  assert.deepEqual([z.spieler[0].x, z.spieler[0].y], [1.5, 2.5]);
});

test("Wenn eine Reihe hinter der Tür ganz aus Tischen besteht, dann findet die Figur die nächste freie Kachel auch in einer anderen Reihe", () => {
  const raum = ["##########", "Toooooooo#", "#........#", "##########"];
  const z = nachRechts(etage(["##########", "#.S......T", "#........#", "##########"], raum));
  assert.equal(z.stockwerk.aktuell, 1);
  assert.deepEqual([z.spieler[0].x, z.spieler[0].y], [1.5, 2.5]);
});

test("Wenn der Nachbarraum mehrere Türen an der Gegenseite hat, dann kommt die Figur an der Tür auf gleicher Höhe oder Spalte an", () => {
  const A = ["##########", "#........#", "#........#", "#.S......T", "##########"]; // Tür rechts in Zeile 3
  const B = ["##########", "T........#", "#........#", "T........#", "##########"]; // Türen links in Zeile 1 und 3
  const z = nachRechts(etage(A, B));
  assert.deepEqual([z.spieler[0].x, z.spieler[0].y], [1.5, 3.5]);
  const OBENRAUM = ["##########", "#........#", "#...S....#", "#........#", "#######T##"]; // Tür unten in Spalte 7
  const UNTENRAUM = ["##T####T##", "#........#", "#........#", "#........#", "##########"]; // Türen oben in Spalte 2 und 7
  const v = wechselt([{ rechts: true, unten: true }])(Kern.neuesSpiel(1, { phase: "spiel", stockwerk: [{ gitter: { x: 0, y: 0 }, kacheln: OBENRAUM }, { gitter: { x: 0, y: 1 }, kacheln: UNTENRAUM }] }));
  assert.equal(v.stockwerk.aktuell, 1);
  assert.deepEqual([v.spieler[0].x, v.spieler[0].y], [7.5, 1.5]);
});

test("Wenn der letzte Gegner mit einem Aufstieg fällt, dann sind die Türen schon in der Wahlphase offen", () => {
  const geschlossen = { ...spiel(SCHADENRAUM).raum, tuerenZu: true }; // wie in einem Raum mit lebendem Heft
  const z = besiegeHeft({ erfahrung: 2 }, { raum: geschlossen });
  assert.equal(z.phase, "levelup");
  assert.equal(z.gegner.length, 0);
  assert.equal(z.raum.tuerenZu, false);
});

// Figur steht in der Tür (als Zustand vorgegeben), Heft mit 1 Leben vor ihr
function inDerTuer(erfahrung, gegnerZahl) {
  const z = etage(["##########", "#........#", "#.S..v...T", "#........#", "##########"], RAUM_ENDE);
  z.spieler = [{ ...z.spieler[0], x: 9.5, y: 2.5, erfahrung }];
  z.gegner = [{ id: 0, typ: "vokabelheft", x: 8.5, y: 2.5, leben: 1, blinken: 0 }];
  z.geschosse = [{ x: 8.0, y: 2.5, vx: 0.25, vy: 0, radius: 0.12, schaden: 1 }]; // trifft das Heft in diesem Tick
  if (gegnerZahl > 1) z.gegner.push({ id: 1, typ: "vokabelheft", x: 3.5, y: 2.5, leben: 9, blinken: 0 });
  return z;
}

test("Wenn die Figur in der Tür steht und im selben Tick eine Wahl ansteht, dann wechselt der Raum erst nach der Wahl", () => {
  let z = Kern.tick(inDerTuer(2, 1), []);
  assert.equal(z.phase, "levelup");
  assert.equal(z.stockwerk.aktuell, 0, "noch im alten Raum");
  z = Kern.tick(z, WAHL(0));
  assert.equal(z.phase, "spiel");
  z = Kern.tick(z, []);
  assert.equal(z.stockwerk.aktuell, 1, "jetzt geht es durch die Tür");
});

test("Wenn lebende Gegner im Raum sind, dann wechselt die Figur nicht, auch wenn ihre Kachel eine Tür ist", () => {
  const z = Kern.tick(inDerTuer(0, 2), []);
  assert.equal(z.stockwerk.aktuell, 0);
  assert.equal(z.raum.tuerenZu, true);
});


// ===== Zufälliges Stockwerk und Mini-Karte (#8) =====
// Ohne optionen.stockwerk / optionen.raum erzeugt neuesSpiel das Stockwerk aus dem Seed.
const SEEDS = Array.from({ length: 300 }, (_, n) => n * 7919 + 3);
const zufallsEtage = (seed) => Kern.neuesSpiel(seed, IM_SPIEL);
const SEITEN_ZU_DELTA = { N: [0, -1], O: [1, 0], S: [0, 1], W: [-1, 0] };
// Welche Seiten eines Raums haben eine Tür? (nur aus den Kacheln gelesen)
function tuerSeiten(kacheln) {
  const h = kacheln.length;
  const b = kacheln[0].length;
  const seiten = [];
  if (kacheln[0].includes("T")) seiten.push("N");
  if (kacheln[h - 1].includes("T")) seiten.push("S");
  if (kacheln.some((zeile) => zeile[0] === "T")) seiten.push("W");
  if (kacheln.some((zeile) => zeile[b - 1] === "T")) seiten.push("O");
  return seiten;
}
// Raum, der hinter der Tür der Seite liegt (Nummer) oder -1
function hinterTuer(z, nr, seite) {
  const g = z.stockwerk.raeume[nr].gitter;
  const [dx, dy] = SEITEN_ZU_DELTA[seite];
  return z.stockwerk.raeume.findIndex((r) => r.gitter.x === g.x + dx && r.gitter.y === g.y + dy);
}
// Entfernung (in Räumen) vom Startraum über die Türen; nicht erreichbar = undefined
function entfernungen(z) {
  const start = z.stockwerk.aktuell;
  const weg = new Map([[start, 0]]);
  const schlange = [start];
  for (let n = 0; n < schlange.length; n++) {
    for (const seite of tuerSeiten(z.stockwerk.raeume[schlange[n]].kacheln)) {
      const nb = hinterTuer(z, schlange[n], seite);
      if (nb >= 0 && !weg.has(nb)) { weg.set(nb, weg.get(schlange[n]) + 1); schlange.push(nb); }
    }
  }
  return weg;
}

test("Wenn ein Spiel mit beliebigem Seed startet, dann ist jeder Raum vom Startraum aus erreichbar", () => {
  for (const seed of SEEDS) {
    const z = zufallsEtage(seed);
    assert.equal(entfernungen(z).size, z.stockwerk.raeume.length, "Seed " + seed);
  }
});

test("Wenn ein Stockwerk erzeugt wird, dann hat es 6 bis 9 Räume auf verschiedenen Gitterplätzen", () => {
  for (const seed of SEEDS) {
    const { raeume } = zufallsEtage(seed).stockwerk;
    assert.ok(raeume.length >= 6 && raeume.length <= 9, `Seed ${seed}: ${raeume.length} Räume`);
    assert.equal(new Set(raeume.map((r) => r.gitter.x + "," + r.gitter.y)).size, raeume.length, "Seed " + seed);
  }
});

test("Wenn ein Stockwerk erzeugt wird, dann hat es genau einen Treppenraum und der ist nicht der Startraum", () => {
  for (const seed of SEEDS) {
    const { raeume, aktuell } = zufallsEtage(seed).stockwerk;
    const treppen = raeume.filter((r) => r.typ === "treppe");
    assert.equal(treppen.length, 1, "Seed " + seed);
    assert.notEqual(raeume[aktuell].typ, "treppe");
    assert.equal(raeume[aktuell].typ, "start");
  }
});

test("Wenn ein Stockwerk erzeugt wird, dann liegt der Treppenraum am weitesten vom Startraum entfernt", () => {
  for (const seed of SEEDS) {
    const z = zufallsEtage(seed);
    const weg = entfernungen(z);
    const treppe = z.stockwerk.raeume.findIndex((r) => r.typ === "treppe");
    assert.equal(weg.get(treppe), Math.max(...weg.values()), "Seed " + seed);
  }
});

test("Wenn ein Raum eine Tür an einer Seite hat, dann liegt dort ein Nachbarraum mit der Gegentür", () => {
  const GEGEN = { N: "S", O: "W", S: "N", W: "O" };
  for (const seed of SEEDS) {
    const z = zufallsEtage(seed);
    z.stockwerk.raeume.forEach((r, nr) => {
      for (const seite of tuerSeiten(r.kacheln)) {
        const nb = hinterTuer(z, nr, seite);
        assert.ok(nb >= 0, `Seed ${seed}: Tür ${seite} in Raum ${nr} führt ins Leere`);
        assert.ok(tuerSeiten(z.stockwerk.raeume[nb].kacheln).includes(GEGEN[seite]), `Seed ${seed}: Gegentür fehlt`);
      }
    });
  }
});

test("Wenn zwei Spiele mit demselben Seed starten, dann haben sie dasselbe Stockwerk", () => {
  for (const seed of SEEDS.slice(0, 50)) assert.deepStrictEqual(zufallsEtage(seed), zufallsEtage(seed));
});

test("Wenn zwei Spiele mit verschiedenen Seeds starten, dann unterscheiden sich die Stockwerke in der Regel", () => {
  const schluessel = (seed) => JSON.stringify(zufallsEtage(seed).stockwerk.raeume.map((r) => [r.gitter, r.kacheln]));
  assert.ok(new Set(SEEDS.map(schluessel)).size >= SEEDS.length * 0.95);
});

// -- Räume: Aufbau --
const kachelnVon = (z) => z.stockwerk.raeume.flatMap((r, nr) => r.kacheln.flatMap((zeile, j) => [...zeile].map((c, i) => ({ nr, i, j, c }))));
// Türen eines Raums als Kacheln
const tuerenVon = (kacheln) => kachelnVon({ stockwerk: { raeume: [{ kacheln }] } }).filter((k) => k.c === "T");
// Unabhängige Flutung (4 Nachbarn) über alle Kacheln außer Wand und Tisch: Welche Kacheln erreicht man von (i, j)?
function erreichbar(kacheln, i, j) {
  const gesehen = new Set([j * 100 + i]);
  const schlange = [[i, j]];
  for (let n = 0; n < schlange.length; n++) {
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = schlange[n][0] + di;
      const b = schlange[n][1] + dj;
      const c = kacheln[b] && kacheln[b][a];
      if (c === undefined || c === "#" || c === "o" || gesehen.has(b * 100 + a)) continue;
      gesehen.add(b * 100 + a);
      schlange.push([a, b]);
    }
  }
  return gesehen;
}

test("Wenn ein Stockwerk erzeugt wird, dann sind alle Räume 20 mal 12 Kacheln groß und vom Rand aus Wand umschlossen (außer Türen)", () => {
  for (const seed of SEEDS.slice(0, 100)) {
    for (const r of zufallsEtage(seed).stockwerk.raeume) {
      assert.equal(r.kacheln.length, 12);
      r.kacheln.forEach((zeile, j) => {
        assert.equal(zeile.length, 20);
        [...zeile].forEach((c, i) => {
          if (i === 0 || j === 0 || i === 19 || j === 11) assert.ok(c === "#" || c === "T", `Seed ${seed}: Randkachel ${c}`);
        });
      });
    }
  }
});

test("Wenn ein Raum Türen hat, dann ist jede Tür von jeder anderen Tür des Raums aus erreichbar", () => {
  for (const seed of SEEDS) {
    for (const r of zufallsEtage(seed).stockwerk.raeume) {
      const tueren = tuerenVon(r.kacheln);
      const vonErster = erreichbar(r.kacheln, tueren[0].i, tueren[0].j);
      for (const t of tueren) assert.ok(vonErster.has(t.j * 100 + t.i), `Seed ${seed}: Tür (${t.i}, ${t.j}) nicht erreichbar`);
    }
  }
});

test("Wenn ein Stockwerk erzeugt wird, dann liegt die Tür immer in der Mitte des Rands und davor steht kein Tisch", () => {
  for (const seed of SEEDS.slice(0, 100)) {
    for (const r of zufallsEtage(seed).stockwerk.raeume) {
      for (const t of tuerenVon(r.kacheln)) {
        assert.ok((t.i === 10 && (t.j === 0 || t.j === 11)) || (t.j === 6 && (t.i === 0 || t.i === 19)), `Seed ${seed}: Tür (${t.i}, ${t.j})`);
        const innen = { i: t.i + (t.i === 0 ? 1 : t.i === 19 ? -1 : 0), j: t.j + (t.j === 0 ? 1 : t.j === 11 ? -1 : 0) };
        assert.notEqual(r.kacheln[innen.j][innen.i], "o");
      }
    }
  }
});

test("Wenn ein Stockwerk erzeugt wird, dann liegen Start, Gegner und Gegenstände nie auf Wand, Tisch oder Tür und mindestens 3 Kacheln von jeder Tür entfernt", () => {
  for (const seed of SEEDS) {
    const z = zufallsEtage(seed);
    z.stockwerk.raeume.forEach((r, nr) => {
      const tueren = tuerenVon(r.kacheln);
      r.kacheln.forEach((zeile, j) => [...zeile].forEach((c, i) => {
        if (!"vkwag".includes(c) && c !== "S") return;
        assert.ok(tueren.every((t) => Math.max(Math.abs(t.i - i), Math.abs(t.j - j)) >= 3), `Seed ${seed}: ${c} nur ${Math.min(...tueren.map((t) => Math.max(Math.abs(t.i - i), Math.abs(t.j - j))))} Kacheln von einer Tür`);
      }));
      assert.equal(r.kacheln.join("").split("S").length - 1, nr === z.stockwerk.aktuell ? 1 : 0, "Startfeld nur im Startraum, genau einmal");
    });
    const s = z.spieler[0];
    assert.equal(z.raum.kacheln[Math.floor(s.y)][Math.floor(s.x)], "S");
    for (const g of z.gegenstaende) assert.equal(z.raum.kacheln[Math.floor(g.y)][Math.floor(g.x)], "g");
  }
});

test("Wenn ein Spiel startet, dann ist der Startraum ohne Gegner, die Türen sind offen und die Figur steht mittig auf dem Startfeld", () => {
  for (const seed of SEEDS) {
    const z = zufallsEtage(seed);
    const s = z.spieler[0];
    assert.equal(z.raum.kacheln[Math.floor(s.y)][Math.floor(s.x)], "S", "Seed " + seed);
    assert.deepStrictEqual([s.x % 1, s.y % 1], [0.5, 0.5], "Mitte der Kachel");
    assert.ok(s.radius < 0.5, "die Figur passt in die Kachel, ragt nicht in Nachbarkacheln");
    assert.deepStrictEqual(z.gegner, [], "Seed " + seed);
    assert.equal(z.raum.tuerenZu, false);
    assert.equal(z.stockwerk.raeume[z.stockwerk.aktuell].besucht, true);
  }
});

test("Wenn ein Raum weiter vom Start liegt, dann stehen dort im Schnitt mehr Gegner, jeder Nebenraum hat 1 bis 5, alle Typen des Themas kommen vor", () => {
  const anzahl = (r) => [...r.kacheln.join("")].filter((c) => "vkwa".includes(c)).length;
  const summe = { 1: [0, 0], 2: [0, 0], 3: [0, 0] };
  const typen = new Set();
  for (const seed of SEEDS) {
    const z = zufallsEtage(seed);
    const weg = entfernungen(z);
    z.stockwerk.raeume.forEach((r, nr) => {
      if (nr === z.stockwerk.aktuell) return;
      assert.ok(anzahl(r) >= 1 && anzahl(r) <= 5, `Seed ${seed}: ${anzahl(r)} Gegner`);
      for (const c of r.kacheln.join("")) if ("vkwa".includes(c)) typen.add(c);
      const stufe = Math.min(3, weg.get(nr));
      summe[stufe][0] += anzahl(r);
      summe[stufe][1]++;
    });
  }
  const mittel = (k) => summe[k][0] / summe[k][1];
  assert.ok(mittel(1) < mittel(2) && mittel(2) < mittel(3), `${mittel(1)}, ${mittel(2)}, ${mittel(3)}`);
  // Das oberste Stockwerk hat das Thema Sprachen (nicht mehr alle vier Typen); alle vier gibt es erst über alle Themen (siehe #15)
  const erwartet = Object.keys(Kern.THEMEN[Kern.THEMA_JE_EBENE[2]].gegner).map((t) => ({ vokabelheft: "v", kopierer: "k", kolben: "w", spitzer: "a" })[t]).sort().join("");
  assert.equal([...typen].sort().join(""), erwartet);
});

test("Wenn ein Stockwerk erzeugt wird, dann gibt es mehr als ein Raum mit Gegenstand und die Gegenstandsräume sind als solche gemerkt", () => {
  let mit = 0;
  for (const seed of SEEDS.slice(0, 100)) {
    const { raeume } = zufallsEtage(seed).stockwerk;
    raeume.forEach((r) => {
      if (r.kacheln.join("").includes("g")) { mit++; assert.ok(r.typ === "gegenstand" || r.typ === "start" || r.typ === "treppe"); }
      else assert.notEqual(r.typ, "gegenstand");
    });
  }
  assert.ok(mit > 100, "Gegenstände kommen vor: " + mit);
});

// -- Karte: besucht --
test("Wenn ein Spiel startet, dann gilt nur der Startraum als besucht", () => {
  for (const seed of SEEDS.slice(0, 50)) {
    const { raeume, aktuell } = zufallsEtage(seed).stockwerk;
    assert.deepStrictEqual(raeume.map((r) => r.besucht), raeume.map((_, n) => n === aktuell));
  }
});

test("Wenn der Spieler einen Raum betritt, dann gilt er als besucht und sonst kein weiterer", () => {
  const A = ["##########", "#........#", "#.S......T", "#........#", "##########"];
  const B = ["##########", "#........#", "T........T", "#........#", "##########"];
  const C = ["##########", "#........#", "T........#", "#........#", "##########"];
  const z = etage(A, B, C);
  assert.deepStrictEqual(z.stockwerk.raeume.map((r) => r.besucht), [true, false, false]);
  const imB = nachRechts(z);
  assert.deepStrictEqual(imB.stockwerk.raeume.map((r) => r.besucht), [true, true, false]);
  const imC = nachRechts(imB);
  assert.deepStrictEqual(imC.stockwerk.raeume.map((r) => r.besucht), [true, true, true]);
  const zurueck = bis(imC, LINKS, (s) => s.stockwerk.aktuell === 1);
  assert.deepStrictEqual(zurueck.stockwerk.raeume.map((r) => r.besucht), [true, true, true], "bleibt besucht");
});

// -- Neustart und lange Läufe --
test("Wenn nach dem Run bestätigt wird, dann beginnt ein neues, anderes Stockwerk, das wieder alle Bedingungen erfüllt", () => {
  const tot = (z) => ({ ...z, phase: "vorbei", sperre: 0, spieler: z.spieler.map((s) => ({ ...s, herzen: 0 })) });
  let z = zufallsEtage(11);
  const gesehen = new Set([JSON.stringify(z.stockwerk.raeume.map((r) => r.kacheln))]);
  for (let n = 0; n < 5; n++) {
    z = Kern.tick(tot(z), BESTAETIGEN);
    assert.equal(z.phase, "spiel");
    assert.equal(z.stockwerk.raeume.filter((r) => r.typ === "treppe").length, 1);
    assert.equal(entfernungen(z).size, z.stockwerk.raeume.length);
    assert.deepStrictEqual(z.stockwerk.raeume.map((r) => r.besucht), z.stockwerk.raeume.map((_, k) => k === z.stockwerk.aktuell));
    gesehen.add(JSON.stringify(z.stockwerk.raeume.map((r) => r.kacheln)));
  }
  assert.ok(gesehen.size >= 5, "meist neue Stockwerke: " + gesehen.size);
});

test("Wenn ein vorgegebenes Stockwerk neu gestartet wird, dann bleibt es dasselbe", () => {
  const z0 = Kern.neuesSpiel(3, MINI_IM_SPIEL);
  const tot = { ...z0, phase: "vorbei", sperre: 0, spieler: z0.spieler.map((s) => ({ ...s, herzen: 0 })) };
  const neu = Kern.tick(tot, BESTAETIGEN);
  assert.deepStrictEqual(neu.stockwerk.raeume.map((r) => r.kacheln), z0.stockwerk.raeume.map((r) => r.kacheln));
});

// Ein einfacher Spieler: besiegt alle Gegner im Raum (geht auf sie zu und schlägt) und geht dann durch eine Tür
// zum nächsten noch nicht besuchten Raum. Wege über eine eigene Flutsuche.
function autopilot(z) {
  const s = z.spieler[0];
  const hier = { i: Math.floor(s.x), j: Math.floor(s.y) };
  let ziel;
  if (z.gegner.length > 0) {
    const g = z.gegner[0];
    ziel = { i: Math.floor(g.x), j: Math.floor(g.y) };
  } else {
    // Breitensuche über die Räume zum nächsten unbesuchten; die erste Tür auf diesem Weg ist das Ziel
    const seiteVon = (t) => (t.j === 0 ? "N" : t.j === 11 ? "S" : t.i === 0 ? "W" : "O");
    const erste = new Map([[z.stockwerk.aktuell, null]]);
    const reihe = [z.stockwerk.aktuell];
    let gefunden = null;
    for (let n = 0; n < reihe.length && gefunden === null; n++) {
      for (const t of tuerenVon(z.stockwerk.raeume[reihe[n]].kacheln)) {
        const nb = hinterTuer(z, reihe[n], seiteVon(t));
        if (nb < 0 || erste.has(nb)) continue;
        erste.set(nb, erste.get(reihe[n]) || t);
        reihe.push(nb);
        if (!z.stockwerk.raeume[nb].besucht) { gefunden = nb; break; }
      }
    }
    ziel = gefunden === null ? tuerenVon(z.raum.kacheln)[0] : erste.get(gefunden);
  }
  // Flutung vom Ziel aus; die Figur geht auf die Nachbarkachel mit der kleinsten Entfernung zu
  const dist = new Map([[ziel.j * 100 + ziel.i, 0]]);
  const schlange = [ziel];
  for (let n = 0; n < schlange.length; n++) {
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = schlange[n].i + di;
      const b = schlange[n].j + dj;
      const c = z.raum.kacheln[b] && z.raum.kacheln[b][a];
      if (c === undefined || c === "#" || c === "o" || dist.has(b * 100 + a)) continue;
      dist.set(b * 100 + a, dist.get(schlange[n].j * 100 + schlange[n].i) + 1);
      schlange.push({ i: a, j: b });
    }
  }
  let beste = hier;
  for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const k = { i: hier.i + di, j: hier.j + dj };
    if (dist.has(k.j * 100 + k.i) && dist.get(k.j * 100 + k.i) < (dist.get(beste.j * 100 + beste.i) ?? Infinity)) beste = k;
  }
  const mx = beste.i + 0.5;
  const my = beste.j + 0.5;
  const e = { rechts: mx > s.x + 0.1, links: mx < s.x - 0.1, unten: my > s.y + 0.1, oben: my < s.y - 0.1 };
  if (z.gegner.length > 0) { e.schlagen = true; e.ziel = { x: z.gegner[0].x, y: z.gegner[0].y }; }
  return [e];
}
// Läuft höchstens ticksAnzahl Ticks; mit "ende" (Funktion Zustand → wahr/falsch) schon früher, sobald es wahr wird.
function durchlauf(seed, ticksAnzahl, pruefe, ende) {
  let z = zufallsEtage(seed);
  z = { ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 99, herzenMax: 99 })) };
  for (let n = 0; n < ticksAnzahl; n++) {
    const alt = JSON.stringify(z);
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

// ===== Nacharbeiten zu #8: Generator genauer geprüft =====
// Der Generator ist von außen sichtbar: Kern.erzeugeStockwerk(stand) -> { definition: [{ gitter, kacheln, typ }], stand }.
const ZEICHEN_GEGNER = "vkwa";
const gegnerAnzahl = (kacheln) => [...kacheln.join("")].filter((c) => ZEICHEN_GEGNER.includes(c)).length;
const alsEtage = (definition) => ({ stockwerk: { raeume: definition, aktuell: 0 } }); // damit entfernungen() auch die Definition liest

test("Wenn ein Raum acht Türen vom Start entfernt liegt (Seed 16561), dann stehen dort höchstens 5 Gegner", () => {
  const { definition } = Kern.erzeugeStockwerk(16561);
  const weg = entfernungen(alsEtage(definition));
  const fern = definition.filter((_, nr) => weg.get(nr) === 8);
  assert.ok(fern.length > 0, "dieser Seed hat einen Raum mit Türabstand 8");
  for (const r of fern) assert.ok(gegnerAnzahl(r.kacheln) >= 1 && gegnerAnzahl(r.kacheln) <= 5, gegnerAnzahl(r.kacheln) + " Gegner");
});

// Ein Raum aus Vorlage, Spiegelung und Türseiten, unabhängig vom Generator aufgebaut:
// Türen in die Mitte der Ränder, im Umkreis von 2 Kacheln die Tische weg; dann die Sicherung des Generators (alle Tische weg).
function raumNachRegel(vorlage, waagerecht, senkrecht, seiten) {
  let zeilen = vorlage.map((z) => [...z]);
  if (waagerecht) zeilen = zeilen.map((z) => z.reverse());
  if (senkrecht) zeilen = zeilen.reverse();
  const ort = { N: [10, 0], S: [10, 11], W: [0, 6], O: [19, 6] };
  for (const seite of seiten) {
    const [ti, tj] = ort[seite];
    zeilen[tj][ti] = "T";
    for (let j = tj - 2; j <= tj + 2; j++) for (let i = ti - 2; i <= ti + 2; i++) if (zeilen[j] && zeilen[j][i] === "o") zeilen[j][i] = ".";
  }
  const verbunden = (k) => { const t = tuerenVon(k.map((z) => z.join(""))); const von = erreichbar(k.map((z) => z.join("")), t[0].i, t[0].j); return t.every((x) => von.has(x.j * 100 + x.i)); };
  return { zeilen, rohVerbunden: verbunden(zeilen), verbunden };
}
// Gibt es Bodenkacheln (alles außer Wand und Tisch), die von der ersten Tür aus nicht erreichbar sind?
const inselnIn = (kacheln) => {
  const t = tuerenVon(kacheln)[0];
  const von = erreichbar(kacheln, t.i, t.j);
  return kachelnVon({ stockwerk: { raeume: [{ kacheln }] } }).filter((k) => k.c !== "#" && k.c !== "o" && !von.has(k.j * 100 + k.i));
};

test("Wenn jede Raumvorlage in jeder Spiegelung mit jeder Türmenge zum Raum wird, dann sind nach der Sicherung alle Türen verbunden und es gibt keine Bodeninseln", () => {
  const alleSeiten = ["N", "O", "S", "W"];
  const mengen = Array.from({ length: 15 }, (_, m) => alleSeiten.filter((_, b) => (m + 1) & (1 << b)));
  assert.ok(Kern.RAUMVORLAGEN.length >= 5);
  let faelle = 0;
  for (const vorlage of Kern.RAUMVORLAGEN) {
    assert.equal(vorlage.length, 12);
    for (const zeile of vorlage) assert.equal(zeile.length, 20);
    for (const w of [false, true]) for (const sk of [false, true]) for (const seiten of mengen) {
      let { zeilen, rohVerbunden, verbunden } = raumNachRegel(vorlage, w, sk, seiten);
      if (!rohVerbunden) zeilen = zeilen.map((z) => z.map((c) => (c === "o" ? "." : c))); // die Sicherung: ohne Tische geht es immer
      const kacheln = zeilen.map((z) => z.join(""));
      const wo = `Vorlage ${Kern.RAUMVORLAGEN.indexOf(vorlage)} ${w ? "H" : ""}${sk ? "V" : ""} Türen ${seiten.join("")}`;
      assert.ok(verbunden(zeilen), wo + ": Türen nicht verbunden");
      assert.deepStrictEqual(inselnIn(kacheln), [], wo + ": Bodeninseln");
      faelle++;
    }
  }
  assert.equal(faelle, Kern.RAUMVORLAGEN.length * 4 * 15);
});

test("Wenn Stockwerke erzeugt werden, dann hat kein erzeugter Raum Bodeninseln (auch mit Gegnern, Gegenständen und Start)", () => {
  for (const seed of SEEDS) {
    for (const r of Kern.erzeugeStockwerk(seed).definition) assert.deepStrictEqual(inselnIn(r.kacheln), [], "Seed " + seed);
  }
});

test("Wenn der Spieler durch eine Tür in einen erzeugten Raum kommt, dann steht kein Gegner näher als 2 Kacheln an der Figur", () => {
  let wechsel = 0;
  for (const seed of SEEDS.slice(0, 60)) {
    const z = zufallsEtage(seed);
    z.stockwerk.raeume.forEach((r, nr) => {
      for (const t of tuerenVon(r.kacheln)) {
        // Die Figur steht in der Tür von Raum nr (Raum nr als aktueller Raum, ohne Gegner, Türen offen); ein Tick führt hindurch.
        const imRaum = { ...z, raum: { ...z.raum, kacheln: r.kacheln, tuerenZu: false }, gegner: [], stockwerk: { ...z.stockwerk, aktuell: nr },
          spieler: z.spieler.map((s) => ({ ...s, x: t.i + 0.5, y: t.j + 0.5 })) };
        const drin = Kern.tick(imRaum, []);
        assert.notEqual(drin.stockwerk.aktuell, nr, `Seed ${seed}: kein Raumwechsel`);
        wechsel++;
        const s = drin.spieler[0];
        for (const g of drin.gegner) {
          const abstand = Math.max(Math.abs(Math.floor(g.x) - Math.floor(s.x)), Math.abs(Math.floor(g.y) - Math.floor(s.y)));
          assert.ok(abstand >= 2, `Seed ${seed}: Gegner ${abstand} Kachel(n) von der Figur`);
        }
      }
    });
  }
  assert.ok(wechsel > 100, "viele Türen geprüft: " + wechsel);
});

// Eine Tür ist eine Kante zwischen zwei Räumen: Türen insgesamt / 2 = Verbindungen
const verbindungen = (definition) => definition.reduce((summe, r) => summe + Kern.tuerSeiten(r.kacheln).length, 0) / 2;

test("Wenn 300 Seeds erzeugt werden, dann kommen Schleifen vor, alle Raumzahlen von 6 bis 9 und Räume mit und ohne Gegenstand", () => {
  const raumzahlen = new Set();
  let mitSchleife = 0;
  let nebenraeume = 0;
  let mitGegenstand = 0;
  for (const seed of SEEDS) {
    const { definition } = Kern.erzeugeStockwerk(seed);
    raumzahlen.add(definition.length);
    if (verbindungen(definition) > definition.length - 1) mitSchleife++;
    assert.ok(verbindungen(definition) >= definition.length - 1, "zusammenhängend braucht mindestens Räume - 1 Türpaare");
    definition.slice(1).forEach((r) => { nebenraeume++; if (r.kacheln.join("").includes("g")) mitGegenstand++; });
  }
  assert.deepStrictEqual([...raumzahlen].sort(), [6, 7, 8, 9]);
  assert.ok(mitSchleife >= 20 && mitSchleife < SEEDS.length, "Stockwerke mit Schleifen: " + mitSchleife);
  const anteil = mitGegenstand / nebenraeume;
  assert.ok(anteil > 0.2 && anteil < 0.5, "Anteil Nebenräume mit Gegenstand: " + anteil);
});

test("Wenn 300 Seeds erzeugt werden, dann kommen Räume vor, die waagerecht gespiegelt sind, und solche, die senkrecht gespiegelt sind", () => {
  // Türen und Gegner machen aus Tischen nur Boden; die Tische eines Raums liegen also immer in den Tischen seiner Vorlage.
  const tische = (zeilen) => new Set(kachelnVon({ stockwerk: { raeume: [{ kacheln: zeilen }] } }).filter((k) => k.c === "o").map((k) => k.j * 100 + k.i));
  const spiegeln = (zeilen, w, sk) => { let k = zeilen.map((z) => [...z]); if (w) k = k.map((z) => z.reverse()); if (sk) k = k.reverse(); return k.map((z) => z.join("")); };
  const varianten = Kern.RAUMVORLAGEN.flatMap((v) => [[false, false], [false, true], [true, false], [true, true]].map(([w, sk]) => ({ w, sk, tische: tische(spiegeln(v, w, sk)) })));
  const passt = (raum, v) => [...tische(raum)].every((t) => v.tische.has(t));
  let waagerecht = 0, senkrecht = 0;
  for (const seed of SEEDS) {
    for (const r of Kern.erzeugeStockwerk(seed).definition) {
      const treffer = [];
      for (const v of varianten) if (passt(r.kacheln, v)) treffer.push(v);
      if (treffer.length === 0) assert.fail("Raum passt zu keiner Vorlage, Seed " + seed);
      if (treffer.every((t) => t.w)) waagerecht++;
      if (treffer.every((t) => t.sk)) senkrecht++;
    }
  }
  assert.ok(waagerecht > 10, "eindeutig waagerecht gespiegelt: " + waagerecht);
  assert.ok(senkrecht > 10, "eindeutig senkrecht gespiegelt: " + senkrecht);
});

test("Wenn ein Spiel startet, dann liegt der Zufallsstand genau um die Zahl der Gegenstände im Startraum hinter dem Stand des Generators", () => {
  let mitGegenstand = 0;
  for (const seed of SEEDS) {
    const z = zufallsEtage(seed);
    const erzeugt = Kern.erzeugeStockwerk(seed);
    const anzahl = z.stockwerk.raeume[z.stockwerk.aktuell].kacheln.join("").split("g").length - 1;
    assert.equal(z.gegenstaende.length, anzahl);
    assert.equal(ziehungen(erzeugt.stand, z.zufall), anzahl, "Seed " + seed);
    if (anzahl > 0) mitGegenstand++;
    // Die Gegenstände kommen aus dem Stand des Generators: dasselbe Stockwerk fest vorgegeben, mit diesem Stand als Seed, gibt dieselben
    const nochmal = Kern.neuesSpiel(erzeugt.stand, { phase: "spiel", stockwerk: erzeugt.definition });
    assert.deepStrictEqual(nochmal.gegenstaende, z.gegenstaende, "Seed " + seed);
    assert.equal(nochmal.zufall, z.zufall);
  }
  assert.ok(mitGegenstand > 50, "Startraum mit Gegenstand: " + mitGegenstand);
});

// ===== Treppe: drei Stockwerke abwärts (#9) =====
// zustand.ebene: 2 = oberstes Stockwerk, 1 = mittleres, 0 = Erdgeschoss (Ausgang statt Treppe). 't' = Treppe im Treppenraum.
const TREPPENRAUM = ["##########", "#S......t#", "##########"]; // Treppe 7 Kacheln rechts vom Start, keine Gegner
const TREPPENRAUM_MIT_GEGNER = ["##########", "#S.....vt#", "##########"];
const mitTreppe = (raum, ebene) => Kern.neuesSpiel(5, { raum, phase: "spiel", ebene });
const aufTreppe = (z) => ({ ...z, spieler: z.spieler.map((s) => ({ ...s, x: 8.5, y: 1.5 })) });
const kachelAnFigur = (z) => z.raum.kacheln[Math.floor(z.spieler[0].y)][Math.floor(z.spieler[0].x)];
const alleKacheln = (z) => z.stockwerk.raeume.flatMap((r, nr) => [...r.kacheln.join("")].map((c) => ({ c, nr })));

test("Wenn ein Run startet, dann ist die Figur im obersten Stockwerk (Ebene 2)", () => {
  assert.equal(zufallsEtage(4).ebene, 2);
  assert.equal(Kern.neuesSpiel(4, MINI_IM_SPIEL).ebene, 2);
});

test("Wenn die Figur die Treppe betritt und der Raum leer ist, dann ist sie im Startraum des nächsttieferen Stockwerks", () => {
  const z = Kern.tick(aufTreppe(mitTreppe(TREPPENRAUM, 2)), [{}]);
  assert.equal(z.ebene, 1);
  assert.equal(z.stockwerk.raeume[z.stockwerk.aktuell].typ, "start");
  assert.equal(kachelAnFigur(z), "S");
  assert.deepStrictEqual(z.stockwerk.raeume.map((r) => r.besucht), z.stockwerk.raeume.map((_, k) => k === z.stockwerk.aktuell));
  assert.equal(z.stockwerk.raeume.length >= 6, true, "ein ganzes neues Stockwerk");
});

test("Wenn die Figur zu Fuß über die Treppe läuft, dann wechselt das Stockwerk", () => {
  const z = ticks(mitTreppe(TREPPENRAUM, 2), RECHTS, 120);
  assert.equal(z.ebene, 1);
});

test("Wenn im Raum noch Gegner leben, dann bewirkt die Treppe nichts", () => {
  const z = Kern.tick(aufTreppe(mitTreppe(TREPPENRAUM_MIT_GEGNER, 2)), [{}]);
  assert.equal(z.ebene, 2);
  assert.equal(kachelAnFigur(z), "t");
});

test("Wenn die Figur das Stockwerk wechselt, dann behält sie Herzen, Stufe, Erfahrung, Fähigkeiten und Gegenstände", () => {
  const z0 = aufTreppe(mitTreppe(TREPPENRAUM, 2));
  z0.spieler[0] = { ...z0.spieler[0], herzen: 2, herzenMax: 5, stufe: 3, erfahrung: 1, wurfSchaden: 3, schlagSchaden: 4, abklingWurf: 12, gesammelt: { stift: 2, apfel: 1 }, tempo: 0.2 };
  const z = Kern.tick(z0, [{}]);
  const a = z0.spieler[0];
  const b = z.spieler[0];
  for (const feld of ["herzen", "herzenMax", "stufe", "erfahrung", "wurfSchaden", "schlagSchaden", "abklingWurf", "gesammelt", "tempo"]) {
    assert.deepStrictEqual(b[feld], a[feld], feld);
  }
  assert.equal(z.phase, "spiel");
  assert.deepStrictEqual(z.geschosse, []);
});

test("Wenn die Figur das Stockwerk wechselt, dann verschwinden Geschosse und Gegner des alten Raums und der Zufall läuft weiter", () => {
  const z0 = aufTreppe(mitTreppe(TREPPENRAUM, 2));
  const mitSchuss = { ...z0, geschosse: [{ x: 3, y: 1.5, vx: 0.1, vy: 0, von: "gegner" }] };
  const z = Kern.tick(mitSchuss, [{}]);
  assert.deepStrictEqual(z.geschosse, []);
  assert.deepStrictEqual(z.gegner, []);
  assert.notEqual(z.zufall, z0.zufall);
});

test("Wenn zwei Läufe dieselbe Treppe nehmen, dann entsteht dasselbe neue Stockwerk; ein anderer Zufallsstand gibt ein anderes", () => {
  const kacheln = (z) => JSON.stringify(z.stockwerk.raeume.map((r) => r.kacheln));
  const a = Kern.tick(aufTreppe(mitTreppe(TREPPENRAUM, 2)), [{}]);
  const b = Kern.tick(aufTreppe(mitTreppe(TREPPENRAUM, 2)), [{}]);
  assert.equal(kacheln(a), kacheln(b));
  const c0 = aufTreppe(mitTreppe(TREPPENRAUM, 2));
  const c = Kern.tick({ ...c0, zufall: c0.zufall + 12345 }, [{}]);
  assert.notEqual(kacheln(a), kacheln(c));
});

test("Wenn die Figur auf der Treppe steht, aber das Spiel pausiert oder eine Wahl ansteht, dann bleibt alles stehen", () => {
  const z0 = aufTreppe(mitTreppe(TREPPENRAUM, 2));
  for (const phase of ["pause", "levelup"]) {
    const eingefroren = { ...z0, phase, auswahl: ["herz"], wahlSpieler: 0 };
    const z = Kern.tick(eingefroren, [{}]);
    assert.equal(z.ebene, 2, phase);
  }
});

test("Wenn die Figur ausgeschieden ist, dann wechselt die Treppe nichts", () => {
  const z0 = aufTreppe(mitTreppe(TREPPENRAUM, 2));
  const tot = { ...z0, spieler: z0.spieler.map((s) => ({ ...s, herzen: 0 })) };
  assert.equal(Kern.tick(tot, [{}]).ebene, 2);
});

test("Wenn die Figur im Erdgeschoss ist, dann gibt es dort keine Treppe, aber genau einen Ausgangsraum", () => {
  for (const seed of SEEDS.slice(0, 60)) {
    const z = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0 });
    assert.equal(z.ebene, 0);
    assert.ok(alleKacheln(z).every((k) => k.c !== "t"), "Seed " + seed + ": keine Treppe");
    assert.equal(z.stockwerk.raeume.filter((r) => r.typ === "ausgang").length, 1);
    assert.equal(z.stockwerk.raeume.filter((r) => r.typ === "treppe").length, 0);
    assert.notEqual(z.stockwerk.raeume[z.stockwerk.aktuell].typ, "ausgang");
  }
});

test("Wenn die Figur im Erdgeschoss auf einer 't'-Kachel steht, dann geht es nicht weiter nach unten", () => {
  assert.equal(Kern.tick(aufTreppe(mitTreppe(TREPPENRAUM, 0)), [{}]).ebene, 0);
});

test("Wenn ein Stockwerk über der Erde erzeugt wird, dann hat genau der Treppenraum genau eine Treppe", () => {
  for (const seed of SEEDS) {
    const z = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 1 + (seed % 2) });
    const treppen = alleKacheln(z).filter((k) => k.c === "t");
    assert.equal(treppen.length, 1, "Seed " + seed);
    assert.equal(z.stockwerk.raeume[treppen[0].nr].typ, "treppe");
  }
});

test("Wenn eine Treppe erzeugt wird, dann liegt sie nie auf Wand, Tisch oder Tür, ist von jeder Tür erreichbar und liegt nicht an einer Tür", () => {
  for (const seed of SEEDS) {
    const z = zufallsEtage(seed);
    const r = z.stockwerk.raeume.find((x) => x.typ === "treppe");
    const k = r.kacheln;
    const t = kachelnVon({ stockwerk: { raeume: [r] } }).find((e) => e.c === "t");
    const tueren = tuerenVon(k);
    assert.ok(tueren.every((d) => Math.max(Math.abs(d.i - t.i), Math.abs(d.j - t.j)) >= 2), `Seed ${seed}: Treppe an einer Tür`);
    // Flutung von der Treppe aus über Boden (alles außer Wand und Tisch); jede Tür muss getroffen werden
    const gesehen = new Set([t.j * 100 + t.i]);
    const schlange = [t];
    for (let n = 0; n < schlange.length; n++) {
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const i = schlange[n].i + di;
        const j = schlange[n].j + dj;
        if (!k[j] || k[j][i] === undefined || "#o".includes(k[j][i]) || gesehen.has(j * 100 + i)) continue;
        gesehen.add(j * 100 + i);
        if (k[j][i] !== "T") schlange.push({ i, j });
      }
    }
    for (const d of tueren) assert.ok(gesehen.has(d.j * 100 + d.i), `Seed ${seed}: Tür nicht erreichbar`);
  }
});

test("Wenn die Figur tiefer kommt, dann stehen im Schnitt mehr Gegner im Stockwerk", () => {
  const summe = (ebene) => SEEDS.slice(0, 100).reduce((a, seed) => a + alleKacheln(Kern.neuesSpiel(seed, { phase: "spiel", ebene })).filter((k) => "vkwa".includes(k.c)).length, 0);
  assert.ok(summe(1) > summe(2), "Ebene 1 schwerer als 2");
  assert.ok(summe(0) > summe(1), "Ebene 0 schwerer als 1");
});

test("Wenn nach dem Run bestätigt wird, dann beginnt der neue Run wieder im obersten Stockwerk", () => {
  const z0 = Kern.tick(aufTreppe(mitTreppe(TREPPENRAUM, 2)), [{}]);
  assert.equal(z0.ebene, 1);
  const tot = { ...z0, phase: "vorbei", sperre: 0, spieler: z0.spieler.map((s) => ({ ...s, herzen: 0 })) };
  const neu = Kern.tick(tot, BESTAETIGEN);
  assert.equal(neu.ebene, 2);
  assert.equal(neu.phase, "spiel");
  assert.equal(neu.spieler[0].stufe, 1);
});

// Ein Läufer wie der Autopilot oben, der zusätzlich auf die Treppe geht, sobald der Raum leer ist (Flutung von der Treppe aus).
function treppenpilot(z) {
  const k = z.raum.kacheln;
  const ort = kachelnVon({ stockwerk: { raeume: [{ kacheln: k }] } }).find((e) => e.c === "t");
  if (z.gegner.length > 0 || !ort) return autopilot(z);
  const s = z.spieler[0];
  const dist = new Map([[ort.j * 100 + ort.i, 0]]);
  const schlange = [ort];
  for (let n = 0; n < schlange.length; n++) {
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const i = schlange[n].i + di;
      const j = schlange[n].j + dj;
      if (!k[j] || k[j][i] === undefined || "#oT".includes(k[j][i]) || dist.has(j * 100 + i)) continue;
      dist.set(j * 100 + i, dist.get(schlange[n].j * 100 + schlange[n].i) + 1);
      schlange.push({ i, j });
    }
  }
  const hier = { i: Math.floor(s.x), j: Math.floor(s.y) };
  let beste = hier;
  for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const n = { i: hier.i + di, j: hier.j + dj };
    if (dist.has(n.j * 100 + n.i) && dist.get(n.j * 100 + n.i) < (dist.get(beste.j * 100 + beste.i) ?? Infinity)) beste = n;
  }
  return [{ rechts: beste.i + 0.5 > s.x + 0.1, links: beste.i + 0.5 < s.x - 0.1, unten: beste.j + 0.5 > s.y + 0.1, oben: beste.j + 0.5 < s.y - 0.1 }];
}
function abwaerts(seed, pruefe) {
  let z = zufallsEtage(seed);
  z = { ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 99, herzenMax: 99 })) };
  const ebenen = [z.ebene];
  for (let n = 0; n < 40000 && z.ebene > 0; n++) {
    const alt = pruefe ? JSON.stringify(z) : null;
    const neu = Kern.tick(z, z.phase === "levelup" ? [{ wahl: 0 }] : treppenpilot(z));
    if (pruefe) assert.equal(JSON.stringify(z), alt, `Tick ${n} hat den alten Zustand verändert`);
    z = neu;
    if (ebenen[ebenen.length - 1] !== z.ebene) ebenen.push(z.ebene);
  }
  return { z, ebenen };
}

test("Wenn ein Bot jedes Stockwerk räumt, dann kommt er über alle drei Stockwerke ins Erdgeschoss, deterministisch und JSON-fähig", () => {
  const a = abwaerts(2, true);
  assert.deepStrictEqual(a.ebenen, [2, 1, 0]);
  assert.deepStrictEqual(a.z, abwaerts(2).z);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a.z)), a.z);
  assert.ok(a.z.spieler[0].stufe >= 1 && a.z.spieler[0].herzen > 0, "Figur lebt");
});

// ===== Nacharbeiten zu #9 =====
const TREPPE_MIT_LETZTEM = ["##########", "#S.....vt#", "##########"]; // der letzte Gegner steht neben der Treppe
const letzterFaellt = (z) => ({ ...z, zufall: 7, gegner: z.gegner.map((g) => ({ ...g, leben: 0 })) });
const zweiFiguren = (z, zweite) => ({ ...z, spieler: [z.spieler[0], { ...z.spieler[0], ...zweite }] });

test("Wenn der letzte Gegner fällt, während die Figur auf der Treppe steht, dann bleibt sie im Raum und der Drop liegt", () => {
  let gefunden = 0;
  for (let zufall = 0; zufall < 100; zufall++) {
    const z0 = aufTreppe(mitTreppe(TREPPE_MIT_LETZTEM, 2));
    const z = Kern.tick({ ...letzterFaellt(z0), zufall }, [{}]);
    assert.equal(z.ebene, 2, "Zufall " + zufall + ": noch nicht tiefer");
    assert.equal(z.raum.tuerenZu, false);
    if (z.gegenstaende.length > 0) gefunden++;
  }
  assert.ok(gefunden > 0, "bei manchem Zufall fällt ein Gegenstand");
});

test("Wenn die Figur nach dem Drop weiter auf der Treppe steht, dann geht es im nächsten Tick tiefer", () => {
  const z1 = Kern.tick(letzterFaellt(aufTreppe(mitTreppe(TREPPE_MIT_LETZTEM, 2))), [{}]);
  assert.equal(z1.ebene, 2);
  assert.equal(Kern.tick(z1, [{}]).ebene, 1);
});

test("Wenn der letzte Gegner fällt und ein Level-up ansteht, dann kommt erst die Wahl auf derselben Ebene und danach geht es tiefer", () => {
  const z0 = aufTreppe(mitTreppe(TREPPE_MIT_LETZTEM, 2));
  z0.spieler[0] = { ...z0.spieler[0], erfahrung: 2 }; // Stufe 1 braucht 3
  const z1 = Kern.tick(letzterFaellt(z0), [{}]);
  assert.equal(z1.phase, "levelup");
  assert.equal(z1.ebene, 2);
  // auch wenn die Türen schon offen sind (Raum zählt als leer), geht es während der Wahl nicht tiefer
  const offen = Kern.tick({ ...letzterFaellt(z0), raum: { ...z0.raum, tuerenZu: false } }, [{}]);
  assert.equal(offen.phase, "levelup");
  assert.equal(offen.ebene, 2);
  const z2 = Kern.tick(z1, WAHL(0));
  assert.equal(z2.phase, "spiel");
  assert.equal(z2.ebene, 2, "erst im Tick nach der Wahl");
  assert.equal(Kern.tick(z2, [{}]).ebene, 1);
});

test("Wenn im Koop nur die ausgeschiedene Figur auf der Treppe steht, dann bleibt das Stockwerk", () => {
  const z0 = zweiFiguren(aufTreppe(mitTreppe(TREPPENRAUM, 2)), { x: 2.5, herzen: 3 });
  z0.spieler[0] = { ...z0.spieler[0], herzen: 0 };
  assert.equal(Kern.tick(z0, [{}, {}]).ebene, 2);
});

test("Wenn im Koop eine Figur die Treppe nimmt, dann stehen beide mit ihren Werten im Startraum, auch die ausgeschiedene (jetzt wieder aufgestanden)", () => {
  const z0 = zweiFiguren(aufTreppe(mitTreppe(TREPPENRAUM, 2)), { x: 2.5, herzen: 0, stufe: 3, erfahrung: 1, gesammelt: { stift: 1 } });
  const z = Kern.tick(z0, [{}, {}]);
  assert.equal(z.ebene, 1);
  assert.equal(z.spieler.length, 2);
  assert.equal(z.spieler[1].herzen, 2, "steht mit aufgerundet halben Herzen wieder auf (#20)");
  assert.equal(z.spieler[1].stufe, 3);
  assert.deepStrictEqual(z.spieler[1].gesammelt, { stift: 1 });
  assert.equal(kachelAnFigur(z), "S");
  assert.equal(z.spieler[1].x, z.spieler[0].x);
  assert.equal(z.spieler[1].y, z.spieler[0].y);
});

test("Wenn das Stockwerk wechselt, dann zählt tick weiter und keine Figur hat einen Schlag", () => {
  const z0 = { ...aufTreppe(mitTreppe(TREPPENRAUM, 2)), tick: 50 };
  const z = Kern.tick(z0, [{ schlagen: true, ziel: { x: 5.5, y: 1.5 } }]);
  assert.equal(z.ebene, 1);
  assert.equal(z.tick, 51);
  assert.ok(z.spieler.every((s) => s.schlag === null));
});

test("Wenn das Stockwerk wechselt, dann ersetzt eine neue Meldung die alte: '1. OG – <Thema>' bzw. 'EG – <Thema> – finde den Ausgang!'", () => {
  const alt = { text: "Apfel: +1 Herz", ticksRest: 50 };
  const eins = Kern.tick({ ...aufTreppe(mitTreppe(TREPPENRAUM, 2)), meldung: alt }, [{}]);
  assert.equal(eins.meldung.text, "1. OG – Naturwissenschaften");
  assert.ok(eins.meldung.ticksRest > 50);
  const null_ = Kern.tick({ ...aufTreppe(mitTreppe(TREPPENRAUM, 1)), meldung: alt }, [{}]);
  assert.equal(null_.ebene, 0);
  assert.equal(null_.meldung.text, "EG – Mathe – finde den Ausgang!");
});

test("Wenn im Erdgeschoss ein Stockwerk erzeugt wird, dann hat kein Raum mehr als 7 Gegner, und mancher genau 6", () => {
  // (Den vollen Wert 7 = 5 + 2 hätte nur der Ausgangsraum, der aber statt normaler Gegner die Glocke hat.)
  let hoechstens = 0;
  for (const seed of SEEDS) {
    const z = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0 });
    for (const r of z.stockwerk.raeume) hoechstens = Math.max(hoechstens, [...r.kacheln.join("")].filter((c) => "vkwa".includes(c)).length);
  }
  assert.equal(hoechstens, 6);
});

test("Wenn die Treppe gesetzt wird, dann liegt sie auf der erreichbaren freien Kachel, die der Raummitte am nächsten ist", () => {
  for (const seed of SEEDS.slice(0, 150)) {
    const z = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 1 });
    const raum = z.stockwerk.raeume.find((r) => r.typ === "treppe");
    const k = raum.kacheln;
    const mitte = (i, j) => Math.hypot(i - k[0].length / 2 + 0.5, j - k.length / 2 + 0.5);
    const tueren = [];
    let t;
    k.forEach((zeile, j) => [...zeile].forEach((c, i) => { if (c === "T") tueren.push({ i, j }); if (c === "t") t = { i, j }; }));
    const gesehen = new Set([t.j * 100 + t.i]);
    const schlange = [t];
    for (let n = 0; n < schlange.length; n++) {
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const i = schlange[n].i + di;
        const j = schlange[n].j + dj;
        if (!k[j] || k[j][i] === undefined || "#o".includes(k[j][i]) || gesehen.has(j * 100 + i)) continue;
        gesehen.add(j * 100 + i);
        schlange.push({ i, j });
      }
    }
    k.forEach((zeile, j) => [...zeile].forEach((c, i) => {
      if (c !== "." || !gesehen.has(j * 100 + i)) return;
      if (!tueren.every((d) => Math.max(Math.abs(d.i - i), Math.abs(d.j - j)) >= 3)) return;
      assert.ok(mitte(t.i, t.j) <= mitte(i, j) + 1e-9, `Seed ${seed}: (${i},${j}) liegt näher an der Mitte als die Treppe`);
    }));
  }
});

test("Wenn die Türen noch als offen gelten, aber ein Gegner lebt, dann bewirkt die Treppe nichts", () => {
  const z0 = aufTreppe(mitTreppe(TREPPENRAUM_MIT_GEGNER, 2));
  const z = Kern.tick({ ...z0, raum: { ...z0.raum, tuerenZu: false }, ruhe: 99 }, [{}]);
  assert.equal(z.ebene, 2);
  assert.equal(z.raum.tuerenZu, true);
});

// ===== Stockwerk-Themen (#15) =====
// Kern.THEMEN: Datensätze { name, gegner: { typ: gewicht }, farben: { boden, wand, akzent } }.
// Kern.THEMA_JE_EBENE: Ebene (Index) -> Schlüssel des Themas. Tiefere Ebenen: stärkere Mischung.
const ZEICHEN_VON = { vokabelheft: "v", kopierer: "k", kolben: "w", spitzer: "a" };
const gegnerZeichen = (z) => z.stockwerk.raeume.flatMap((r) => [...r.kacheln.join("")].filter((c) => "vkwa".includes(c)));
const mitTestthema = (thema, fn) => {
  const alt = Kern.THEMA_JE_EBENE.slice();
  Kern.THEMEN.testthema = thema;
  Kern.THEMA_JE_EBENE[1] = "testthema";
  try { fn(); } finally { delete Kern.THEMEN.testthema; Kern.THEMA_JE_EBENE.splice(0, alt.length, ...alt); }
};

test("Wenn ein Stockwerk beginnt, dann hat es das Thema seiner Ebene, mit Namen und Farben, und die drei Ebenen haben verschiedene Themen", () => {
  assert.ok(Object.keys(Kern.THEMEN).length >= 3);
  const schluessel = [0, 1, 2].map((ebene) => Kern.neuesSpiel(7, { phase: "spiel", ebene }).stockwerk.thema);
  assert.deepStrictEqual(schluessel, [0, 1, 2].map((e) => Kern.THEMA_JE_EBENE[e]));
  assert.equal(new Set(schluessel).size, 3);
  for (const k of schluessel) {
    const t = Kern.THEMEN[k];
    assert.ok(t.name.length > 0);
    for (const f of ["boden", "wand", "akzent"]) assert.match(t.farben[f], /^#[0-9a-f]{6}$/i);
    for (const [typ, gewicht] of Object.entries(t.gegner)) assert.ok(Kern.GEGNERTYPEN[typ] && gewicht > 0, typ);
  }
});

test("Wenn ein Raum erzeugt wird, dann stammen seine Gegner nur aus der Gegnerliste des Themas, und jeder Typ des Themas kommt vor", () => {
  for (const ebene of [0, 1, 2]) {
    const erlaubt = Object.keys(Kern.THEMEN[Kern.THEMA_JE_EBENE[ebene]].gegner).map((t) => ZEICHEN_VON[t]);
    const gesehen = new Set();
    for (const seed of SEEDS.slice(0, 100)) {
      for (const c of gegnerZeichen(Kern.neuesSpiel(seed, { phase: "spiel", ebene }))) {
        assert.ok(erlaubt.includes(c), `Ebene ${ebene}, Seed ${seed}: ${c} gehört nicht zum Thema`);
        gesehen.add(c);
      }
    }
    assert.deepStrictEqual([...gesehen].sort(), erlaubt.slice().sort(), "Ebene " + ebene);
  }
});

test("Wenn viele Räume erzeugt werden, dann entsprechen die Anteile der Typen ungefähr den Gewichten des Themas", () => {
  for (const ebene of [0, 1, 2]) {
    const gegner = Kern.THEMEN[Kern.THEMA_JE_EBENE[ebene]].gegner;
    const summe = Object.values(gegner).reduce((a, b) => a + b, 0);
    const zaehler = {};
    let alle = 0;
    for (const seed of SEEDS.slice(0, 100)) {
      for (const c of gegnerZeichen(Kern.neuesSpiel(seed, { phase: "spiel", ebene }))) { zaehler[c] = (zaehler[c] || 0) + 1; alle++; }
    }
    for (const [typ, gewicht] of Object.entries(gegner)) {
      const anteil = (zaehler[ZEICHEN_VON[typ]] || 0) / alle;
      assert.ok(Math.abs(anteil - gewicht / summe) < 0.05, `Ebene ${ebene}, ${typ}: Anteil ${anteil.toFixed(3)}, erwartet ${(gewicht / summe).toFixed(3)}`);
    }
  }
});

test("Wenn alle Themen zusammengenommen werden, dann kommen alle vier Gegnertypen vor", () => {
  const typen = new Set(Object.values(Kern.THEMEN).flatMap((t) => Object.keys(t.gegner)));
  const normale = Object.keys(Kern.GEGNERTYPEN).filter((typ) => !Kern.GEGNERTYPEN[typ].endgegner); // der Endgegner steht in keinem Thema
  assert.deepStrictEqual([...typen].sort(), normale.sort());
});

test("Wenn die Figur tiefer kommt, dann ist die Gegnermischung des Themas stärker (mehr Erfahrung je Gegner im Mittel)", () => {
  const staerke = (ebene) => {
    const g = Kern.THEMEN[Kern.THEMA_JE_EBENE[ebene]].gegner;
    const summe = Object.values(g).reduce((a, b) => a + b, 0);
    return Object.entries(g).reduce((a, [typ, w]) => a + (w / summe) * Kern.GEGNERTYPEN[typ].erfahrung, 0);
  };
  assert.ok(staerke(1) > staerke(2), "Ebene 1 stärker als 2");
  assert.ok(staerke(0) > staerke(1), "Ebene 0 stärker als 1");
});

test("Wenn dieselbe Ebene und derselbe Seed gespielt werden, dann ist das Stockwerk dasselbe", () => {
  for (const seed of SEEDS.slice(0, 20)) {
    const a = Kern.erzeugeStockwerk(seed, 1);
    const b = Kern.erzeugeStockwerk(seed, 1);
    assert.deepStrictEqual(a, b);
  }
});

test("Wenn ein neues Thema nur als Datensatz angelegt und einer Ebene zugeordnet wird, dann bestimmt es dort die Gegner und das Thema", () => {
  mitTestthema({ name: "Test", gegner: { kolben: 1 }, farben: { boden: "#112233", wand: "#445566", akzent: "#778899" } }, () => {
    for (const seed of SEEDS.slice(0, 30)) {
      const z = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 1 });
      assert.equal(z.stockwerk.thema, "testthema");
      const c = gegnerZeichen(z);
      assert.ok(c.length > 0 && c.every((x) => x === "w"), "Seed " + seed);
    }
    assert.equal(Kern.neuesSpiel(5, { phase: "spiel", ebene: 2 }).stockwerk.thema, Kern.THEMA_JE_EBENE[2], "andere Ebenen unberührt");
  });
});

test("Wenn der Generator direkt mit einem Thema aufgerufen wird, dann gilt dieses Thema", () => {
  mitTestthema({ name: "Test", gegner: { spitzer: 1 }, farben: { boden: "#112233", wand: "#445566", akzent: "#778899" } }, () => {
    const { definition } = Kern.erzeugeStockwerk(9, 2, "testthema");
    const c = definition.flatMap((r) => [...r.kacheln.join("")].filter((x) => "vkwa".includes(x)));
    assert.ok(c.length > 0 && c.every((x) => x === "a"));
  });
});

test("Wenn ein festes Stockwerk oder ein einzelner Raum vorgegeben wird, dann gilt das Standardthema", () => {
  assert.equal(Kern.neuesSpiel(1, { stockwerk: Kern.MINI_STOCKWERK }).stockwerk.thema, Kern.STANDARD_THEMA);
  assert.equal(Kern.neuesSpiel(1, { raum: TREPPENRAUM }).stockwerk.thema, Kern.STANDARD_THEMA);
  assert.ok(Kern.THEMEN[Kern.STANDARD_THEMA]);
});

test("Wenn die Figur ein Stockwerk tiefer geht, dann nennt die Meldung Ebene und Thema, und das neue Stockwerk hat dieses Thema", () => {
  const eins = Kern.tick(aufTreppe(mitTreppe(TREPPENRAUM, 2)), [{}]);
  assert.equal(eins.stockwerk.thema, Kern.THEMA_JE_EBENE[1]);
  assert.equal(eins.meldung.text, "1. OG – " + Kern.THEMEN[Kern.THEMA_JE_EBENE[1]].name);
  const null_ = Kern.tick(aufTreppe(mitTreppe(TREPPENRAUM, 1)), [{}]);
  assert.equal(null_.meldung.text, "EG – " + Kern.THEMEN[Kern.THEMA_JE_EBENE[0]].name + " – finde den Ausgang!");
  assert.equal(null_.stockwerk.thema, Kern.THEMA_JE_EBENE[0]);
});

test("Wenn nach dem Run bestätigt wird, dann beginnt der neue Run mit dem Thema des obersten Stockwerks", () => {
  const z0 = Kern.tick(aufTreppe(mitTreppe(TREPPENRAUM, 2)), [{}]);
  const tot = { ...z0, phase: "vorbei", sperre: 0, spieler: z0.spieler.map((s) => ({ ...s, herzen: 0 })) };
  assert.equal(Kern.tick(tot, BESTAETIGEN).stockwerk.thema, Kern.THEMA_JE_EBENE[2]);
});

// ===== #16 Endgegner und Sieg =====
// Räume 20 × 12: 'S' Start, 'T' Tür, 'B' Endgegner (Schulglocke), 'X' Ausgangstür (in der Wand)
const bossRaum = (...felder) => {
  const z = Array.from({ length: 12 }, (_, j) => (j === 0 || j === 11 ? "#".repeat(20) : "#" + ".".repeat(18) + "#")).map((s) => s.split(""));
  for (const [i, j, c] of felder) z[j][i] = c;
  return z.map((s) => s.join(""));
};
const BOSS_START = bossRaum([3, 5, "S"], [19, 5, "T"]);
const BOSS_AUSGANG = bossRaum([0, 5, "T"], [16, 5, "B"], [19, 5, "X"]);
const BOSS_ETAGE = [{ gitter: { x: 0, y: 0 }, kacheln: BOSS_START, typ: "start" }, { gitter: { x: 1, y: 0 }, kacheln: BOSS_AUSGANG, typ: "ausgang" }];
const BOSS_EINZEL = bossRaum([3, 5, "S"], [16, 5, "B"], [19, 5, "X"]); // Kampf ohne Anlauf: Figur und Glocke im selben Raum
const bossEtage = () => Kern.neuesSpiel(1, { phase: "spiel", ebene: 0, stockwerk: BOSS_ETAGE });
const bossKampf = (herzen = 99) => {
  const z = Kern.neuesSpiel(1, { phase: "spiel", ebene: 0, raum: BOSS_EINZEL });
  return { ...z, spieler: z.spieler.map((s) => ({ ...s, herzen, herzenMax: herzen })) };
};
const glocke = (z) => z.gegner.find((g) => g.typ === "schulglocke");
const mitLeben = (z, leben) => ({ ...z, gegner: z.gegner.map((g) => (g.typ === "schulglocke" ? { ...g, leben } : g)) });
const ohneRuhe = (z) => ({ ...z, ruhe: 0 });
// Leben für eine Phase, aus dem Datensatz (nicht als feste Zahl): mitten in der Phase Alarm bzw. Pausenklingel
const DATEN = Kern.GEGNERTYPEN.schulglocke;
const ALARM_LEBEN = Math.floor(DATEN.leben * (DATEN.alarmUnter + DATEN.pausenklingelUnter) / 2);
const KLINGEL_LEBEN = Math.floor(DATEN.leben * DATEN.pausenklingelUnter / 2);
// Höchstwerte einer voll ausgebauten Figur, aus den Datensätzen: jeder Gegenstand und jede Fähigkeit auf maxStufe (null = ohne Wirkung auf diese Werte)
const SCHLAG_ABKLINGZEIT = 30; // Spielregel (SCHLAG_ABKLINGZEIT im Kern): ein Schlag alle 30 Ticks, trifft je Schlag einmal
const hoechstwerte = () => {
  const s = Kern.neuesSpiel(1, { raum: BOSS_EINZEL }).spieler[0];
  const w = { wurfSchaden: s.wurfSchaden, schlagSchaden: s.schlagSchaden, abklingWurf: s.abklingWurf };
  for (const tabelle of [Kern.GEGENSTAENDE, Kern.FAEHIGKEITEN]) {
    for (const d of Object.values(tabelle)) {
      if (d.maxStufe === null) continue;
      for (const feld of Object.keys(w)) w[feld] += (d.wirkung[feld] || 0) * d.maxStufe;
    }
  }
  return { ...w, dps: (w.wurfSchaden / w.abklingWurf + w.schlagSchaden / SCHLAG_ABKLINGZEIT) * Kern.TICKS_PRO_SEKUNDE };
};
const vollAusgebaut = (z) => ({ ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 99999, herzenMax: 99999, ...hoechstwerte() })) });
const vorDerTuer = (z) => ({ ...z, spieler: z.spieler.map((s) => ({ ...s, x: 18.5, y: 5.5 })) });
// Ausgangstür geöffnet: Glocke weg, Figur steht vor der Tür
const bossBesiegt = (z = bossKampf()) => vorDerTuer({ ...z, gegner: [] });

test("Wenn der Spieler den Ausgangsraum betritt, dann ist die Schulglocke da, kein anderer Gegner, und die Türen sind zu", () => {
  const z = nachRechts(bossEtage());
  assert.equal(z.stockwerk.aktuell, 1);
  assert.deepStrictEqual(z.gegner.map((g) => g.typ), ["schulglocke"]);
  assert.equal(z.raum.tuerenZu, true);
  assert.equal(glocke(z).leben > 20, true, "viel Leben");
});

test("Wenn die Ausgangstür zu ist, dann kommt die Figur nicht hindurch", () => {
  const z = bis(ohneRuhe(vorDerTuer({ ...bossKampf(), gegner: bossKampf().gegner.map((g) => ({ ...g, x: 5.5, y: 2.5 })) })), RECHTS, (s) => s.phase !== "spiel", 100);
  assert.equal(z.phase, "spiel");
  assert.ok(z.spieler[0].x < 19);
});

test("Wenn die Schulglocke lebt, dann steht sie am Anfang ruhig und greift erst nach der Ankunfts-Ruhe an", () => {
  const z0 = nachRechts(bossEtage());
  const ruhig = ticks(z0, [{}], 30);
  assert.equal(ruhig.geschosse.length, 0);
  assert.equal(glocke(ruhig).x, glocke(z0).x);
});

test("Wenn die Schulglocke in der ruhigen Phase angreift, dann entstehen Geschosse der Gegner, die nur die Figur treffen", () => {
  let z = ohneRuhe(bossKampf());
  let gesehen = 0;
  for (let n = 0; n < 400; n++) {
    z = Kern.tick(z, [{}]);
    gesehen = Math.max(gesehen, z.geschosse.length);
  }
  assert.ok(gesehen >= 5, "eine Welle aus mehreren Geschossen");
  assert.ok(z.geschosse.every((g) => g.von === "gegner"));
  assert.equal(glocke(z).leben, glocke(bossKampf()).leben, "eigene Geschosse verletzen sie nicht");
});

test("Wenn die Leben der Glocke genau die Hälfte sind, dann bleibt sie in Phase 1; darunter wechselt sie in Phase 2 'alarm'", () => {
  const voll = glocke(bossKampf()).leben;
  const halb = Kern.tick(mitLeben(ohneRuhe(bossKampf()), voll / 2), [{}]);
  const drunter = Kern.tick(mitLeben(ohneRuhe(bossKampf()), voll / 2 - 1), [{}]);
  assert.notEqual(glocke(halb).phase, "alarm");
  assert.equal(glocke(drunter).phase, "alarm");
  assert.equal(glocke(Kern.tick(ohneRuhe(bossKampf()), [{}])).phase, "ruhig");
});

test("Wenn ein Treffer die Glocke unter die Hälfte bringt, dann ist sie im nächsten Tick im Alarm", () => {
  const voll = glocke(bossKampf()).leben;
  let z = mitLeben(ohneRuhe(bossKampf()), voll / 2 + 1);
  z = { ...z, spieler: z.spieler.map((s) => ({ ...s, x: 15, y: 5.5 })) };
  z = bis(z, [{ schlagen: true, ziel: { x: 16.5, y: 5.5 } }], (s) => glocke(s).leben <= voll / 2 - 1, 60);
  assert.equal(glocke(Kern.tick(z, [{}])).phase, "alarm");
});

test("Wenn die Glocke im Alarm ist, dann greift sie öfter und mit mindestens so großen Wellen an wie in Phase 1", () => {
  // Eine Welle = der Tick, in dem mindestens 3 Geschosse mehr in der Luft sind als im Tick davor
  const zaehle = (leben) => {
    let z = mitLeben(ohneRuhe(bossKampf()), leben);
    let wellen = 0;
    let summe = 0;
    for (let n = 0; n < 600; n++) {
      const naechst = Kern.tick(z, [{}]);
      const dazu = naechst.geschosse.length - z.geschosse.length;
      if (dazu >= 3) { wellen++; summe += dazu; }
      z = naechst;
    }
    return { wellen, summe };
  };
  const voll = glocke(bossKampf()).leben;
  const ruhig = zaehle(voll);
  const alarm = zaehle(Math.floor(voll / 2) - 1);
  assert.ok(ruhig.wellen >= 2, "Phase 1 greift in Abständen an");
  assert.ok(alarm.wellen > ruhig.wellen, "mehr Wellen");
  assert.ok(alarm.summe / alarm.wellen >= ruhig.summe / ruhig.wellen, "mindestens so große Wellen");
});

test("Wenn die Glocke besiegt ist, dann ist die Ausgangstür offen und die Figur kommt hindurch", () => {
  let z = ohneRuhe(bossKampf());
  z = mitLeben({ ...z, spieler: z.spieler.map((s) => ({ ...s, x: 15, y: 5.5 })) }, 1);
  z = bis(z, [{ schlagen: true, ziel: { x: 16.5, y: 5.5 } }], (s) => s.gegner.length === 0, 60);
  assert.equal(z.gegner.length, 0);
  assert.equal(Kern.tick(z, [{}]).raum.tuerenZu, false);
  assert.notEqual(z.phase, "sieg", "noch nicht im Sieg: erst durch die Tür");
});

test("Wenn die Figur durch die offene Ausgangstür geht, dann ist das Spiel in der Phase sieg", () => {
  const z = bis(bossBesiegt(), RECHTS, (s) => s.phase !== "spiel", 100);
  assert.equal(z.phase, "sieg");
  assert.equal(z.ebene, 0);
});

test("Wenn die Glocke noch lebt, dann bleibt die Phase spiel, auch wenn die Figur an der Tür steht", () => {
  const z = ticks(vorDerTuer(ohneRuhe(bossKampf())), RECHTS, 30);
  assert.equal(z.phase, "spiel");
});

test("Wenn die Phase sieg ist, dann bewegt sich nichts mehr und tick zählt nicht weiter", () => {
  const sieg = bis(bossBesiegt(), RECHTS, (s) => s.phase === "sieg", 100);
  const spaeter = ticks(sieg, [{ rechts: true, schlagen: true, werfen: true, ziel: { x: 1, y: 1 }, pause: true }], 20);
  assert.deepStrictEqual({ ...spaeter, sperre: 0 }, { ...sieg, sperre: 0 });
});

test("Wenn die Phase sieg ist, dann startet erst nach der Sperre eine Bestätigung einen neuen Run", () => {
  const sieg = bis(bossBesiegt(), RECHTS, (s) => s.phase === "sieg", 100);
  assert.ok(sieg.sperre > 0);
  assert.equal(Kern.tick(sieg, BESTAETIGEN).phase, "sieg", "gesperrt");
  const frei = ticks(sieg, [{}], sieg.sperre);
  const neu = Kern.tick(frei, BESTAETIGEN);
  assert.equal(neu.phase, "spiel");
  assert.equal(neu.ebene, 2);
  assert.equal(neu.spieler[0].stufe, 1);
  assert.equal(neu.spieler[0].herzen, 3);
});

test("Wenn ein neuer Run beginnt, dann ist die Statistik wieder auf null", () => {
  const sieg = { ...bis(bossBesiegt(), RECHTS, (s) => s.phase === "sieg", 100), sperre: 0 };
  const neu = Kern.tick({ ...sieg, statistik: { ticks: 5000, besiegt: 12 } }, BESTAETIGEN);
  assert.deepStrictEqual(neu.statistik, { ticks: 0, besiegt: 0 });
});

test("Wenn ein Spiel startet, dann steht die Statistik auf null", () => {
  assert.deepStrictEqual(Kern.neuesSpiel(5).statistik, { ticks: 0, besiegt: 0 });
});

test("Wenn das Spiel läuft, dann zählt die Statistik jeden Tick der Zeit", () => {
  const z = ticks(spiel(TESTRAUM), [{}], 25);
  assert.equal(z.statistik.ticks, 25);
});

test("Wenn Pause oder Stufenwahl ist, dann zählt die Zeit nicht", () => {
  const z = ticks(spiel(TESTRAUM), [{}], 10);
  const pause = ticks(Kern.tick(z, [{ pause: true }]), [{}], 30);
  assert.equal(pause.phase, "pause");
  assert.equal(pause.statistik.ticks, 10);
  const wahl = ticks({ ...z, phase: "levelup", auswahl: ["spurt"], wahlSpieler: 0 }, [{}], 30);
  assert.equal(wahl.statistik.ticks, 10);
  assert.equal(ticks(Kern.tick(pause, [{ pause: true }]), [{}], 5).statistik.ticks, 15);
});

test("Wenn ein Gegner besiegt wird, dann zählt die Statistik ihn genau einmal; im Titel und bei Vorbei zählt nichts", () => {
  const z = Kern.neuesSpiel(1, { raum: ["##########", "#S.....v.#", "##########"], phase: "spiel" });
  const nah = { ...z, spieler: z.spieler.map((s) => ({ ...s, x: 5.5 })), gegner: z.gegner.map((g) => ({ ...g, x: 6.5 })) };
  const fertig = besiege(nah);
  assert.equal(fertig.statistik.besiegt, 1);
  assert.equal(ticks(fertig, [{}], 20).statistik.besiegt, 1);
  assert.equal(ticks(Kern.neuesSpiel(1), [{}], 20).statistik.ticks, 0);
  const tot = { ...fertig, phase: "vorbei", sperre: 99 };
  assert.equal(ticks(tot, [{}], 10).statistik.ticks, fertig.statistik.ticks);
});

test("Wenn zwei Gegner im selben Tick fallen, dann zählt die Statistik beide", () => {
  const z = Kern.neuesSpiel(1, { raum: ["##########", "#S.....vv#", "##########"], phase: "spiel" });
  const tick = Kern.tick({ ...z, gegner: z.gegner.map((g) => ({ ...g, leben: 0 })) }, [{}]);
  assert.equal(tick.statistik.besiegt, 2);
});

test("Wenn die Figur das Stockwerk wechselt, dann nimmt sie die Statistik mit", () => {
  const z0 = { ...aufTreppe(mitTreppe(TREPPENRAUM, 2)), statistik: { ticks: 777, besiegt: 4 } };
  const z = Kern.tick(z0, [{}]);
  assert.equal(z.ebene, 1);
  assert.deepStrictEqual(z.statistik, { ticks: 778, besiegt: 4 });
});

test("Wenn die Figur durch eine Tür den Raum wechselt, dann bleibt die Statistik erhalten", () => {
  const z = nachRechts({ ...bossEtage(), statistik: { ticks: 100, besiegt: 3 } });
  assert.equal(z.stockwerk.aktuell, 1);
  assert.equal(z.statistik.besiegt, 3);
  assert.ok(z.statistik.ticks >= 100);
});

test("Wenn die Glocke besiegt wird, dann zählt sie in der Statistik", () => {
  let z = ohneRuhe(bossKampf());
  z = mitLeben({ ...z, spieler: z.spieler.map((s) => ({ ...s, x: 15, y: 5.5 })) }, 1);
  z = bis(z, [{ schlagen: true, ziel: { x: 16.5, y: 5.5 } }], (s) => s.gegner.length === 0, 60);
  assert.equal(z.statistik.besiegt, 1);
});

test("Wenn die Figur im Koop durch die Ausgangstür geht, dann gewinnt die Gruppe; eine ausgeschiedene Figur an der Tür zählt nicht", () => {
  const z0 = bossBesiegt();
  const zwei = (a, b) => ({ ...z0, spieler: [{ ...z0.spieler[0], ...a }, { ...z0.spieler[0], ...b }] });
  const nurTote = zwei({ x: 3.5, y: 5.5 }, { x: 19.5, y: 5.5, herzen: 0 });
  assert.equal(Kern.tick(nurTote, [{}, {}]).phase, "spiel");
  const einer = zwei({ x: 3.5, y: 5.5 }, { x: 19.5, y: 5.5 });
  assert.equal(Kern.tick(einer, [{}, {}]).phase, "sieg");
});

test("Wenn die Glocke kämpft, dann liegt sie nie in einer festen Kachel (auch nicht im Ansturm gegen die Wand)", () => {
  let z = mitLeben(ohneRuhe(bossKampf()), ALARM_LEBEN);
  z = { ...z, spieler: z.spieler.map((s) => ({ ...s, x: 18.5, y: 1.5 })) };
  for (let n = 0; n < 1500; n++) {
    z = Kern.tick(z, [{}]);
    for (const g of [glocke(z)]) { // (die Helfer sind kleiner; hier zählt der Radius der Glocke)
      const r = 0.8 - 1e-6;
      for (const [dx, dy] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
        const c = z.raum.kacheln[Math.floor(g.y + dy)][Math.floor(g.x + dx)];
        assert.ok(c !== "#" && c !== "o" && !(c === "X" && z.raum.tuerenZu), `Tick ${n}: Glocke in ${c}`);
      }
    }
  }
});

test("Wenn die Glocke im Alarm ist, dann stürmt sie in Abständen (sie wechselt dabei den Ort schneller als sonst)", () => {
  let z = mitLeben(ohneRuhe(bossKampf()), ALARM_LEBEN);
  let schnell = 0;
  for (let n = 0; n < 600; n++) {
    const alt = glocke(z);
    z = Kern.tick(z, [{}]);
    if (Math.hypot(glocke(z).x - alt.x, glocke(z).y - alt.y) > 0.1) schnell++;
  }
  assert.ok(schnell >= 10, "mindestens ein Sturm");
});

test("Wenn die Glocke kämpft, dann ist der Verlauf deterministisch, JSON-fähig und verändert den alten Zustand nicht", () => {
  const lauf = () => {
    let z = mitLeben(ohneRuhe(bossKampf()), 8);
    for (let n = 0; n < 400; n++) {
      const alt = JSON.stringify(z);
      const neu = Kern.tick(z, [{ links: n % 50 < 25, rechts: n % 50 >= 25 }]);
      assert.equal(JSON.stringify(z), alt, "Tick " + n + " verändert den alten Zustand");
      z = neu;
    }
    return z;
  };
  const a = lauf();
  assert.deepStrictEqual(a, lauf());
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), a);
});

test("Wenn die Geschosse der Glocke fliegen, dann verletzen sie nur die Figur und nie andere Gegner", () => {
  const z = Kern.neuesSpiel(1, { raum: bossRaum([3, 5, "S"], [16, 5, "B"], [10, 5, "v"], [19, 5, "X"]), phase: "spiel", ebene: 0 });
  let s = { ...z, spieler: z.spieler.map((f) => ({ ...f, herzen: 99, herzenMax: 99 })) };
  const heft = s.gegner.find((g) => g.typ === "vokabelheft");
  const leben = heft.leben;
  for (let n = 0; n < 300; n++) {
    s = Kern.tick(s, [{}]);
    const h = s.gegner.find((g) => g.id === heft.id);
    if (h) assert.equal(h.leben, leben);
  }
  assert.ok(s.spieler[0].herzen < 99, "mindestens ein Treffer auf die Figur");
});

test("Wenn die Glocke lebt, dann geht sie bei Bewegung und Angriff nie durch die Wand: Geschosse verschwinden an Wänden", () => {
  let z = ohneRuhe(bossKampf());
  for (let n = 0; n < 600; n++) {
    z = Kern.tick(z, [{}]);
    assert.ok(z.geschosse.every((g) => z.raum.kacheln[Math.floor(g.y)][Math.floor(g.x)] !== "#"));
  }
});

// Bot: zum Ausgangsraum, die Glocke mit Schlägen besiegen, durch die Tür
function ausgangsBot(z) {
  const s = z.spieler[0];
  if (z.phase === "levelup") return [{ wahl: 0 }];
  const g = glocke(z);
  if (z.stockwerk.aktuell === 0) return [{ rechts: true }];
  if (!g) return [{ rechts: s.x < 19.5, oben: s.y > 5.6, unten: s.y < 5.4 }];
  const dx = g.x - s.x;
  const dy = g.y - s.y;
  return [{ rechts: dx > 1.0, links: dx < -1.0, unten: dy > 0.2, oben: dy < -0.2, schlagen: Math.hypot(dx, dy) < 1.6, werfen: true, ziel: { x: g.x, y: g.y } }];
}

test("Wenn ein Bot durch den Ausgangsraum geht und die Glocke besiegt, dann endet der Run im Sieg mit Zeit und Zählung", () => {
  let z = Kern.neuesSpiel(1, { phase: "spiel", ebene: 0, stockwerk: BOSS_ETAGE });
  z = vollAusgebaut(z); // mit Startwerten dauert der Kampf Minuten; die Dauer des Kampfes testen die Tests zu #26
  const phasen = new Set();
  for (let n = 0; n < 9000 && z.phase !== "sieg"; n++) {
    const alt = JSON.stringify(z);
    const neu = Kern.tick(z, ausgangsBot(z));
    assert.equal(JSON.stringify(z), alt);
    z = neu;
    if (glocke(z)) phasen.add(glocke(z).phase);
  }
  assert.equal(z.phase, "sieg");
  assert.deepStrictEqual([...phasen].sort(), ["alarm", "pausenklingel", "ruhig"], "alle drei Phasen wurden durchlaufen");
  assert.ok(z.statistik.besiegt >= 1, "die Glocke zählt (und gerufene Helfer, die der Bot besiegt hat)");
  assert.ok(z.statistik.ticks > 100 && z.statistik.ticks === z.tick, "Zeit = alle Ticks (kein Pausieren)");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(z)), z);
});

test("Wenn das Erdgeschoss erzeugt wird, dann hat der Ausgangsraum genau eine Glocke und eine Ausgangstür, aber keinen anderen Gegner", () => {
  for (const seed of SEEDS.slice(0, 100)) {
    const raum = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0 }).stockwerk.raeume.find((r) => r.typ === "ausgang");
    const zeichen = [...raum.kacheln.join("")];
    assert.equal(zeichen.filter((c) => c === "B").length, 1, "Seed " + seed);
    assert.equal(zeichen.filter((c) => c === "X").length, 1, "Seed " + seed);
    assert.equal(zeichen.filter((c) => "vkwa".includes(c)).length, 0, "Seed " + seed);
  }
});

test("Wenn ein Stockwerk über der Erde erzeugt wird, dann gibt es weder Glocke noch Ausgangstür", () => {
  for (const seed of SEEDS.slice(0, 60)) {
    const z = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 1 + (seed % 2) });
    assert.ok(alleKacheln(z).every((k) => k.c !== "B" && k.c !== "X"), "Seed " + seed);
  }
});

test("Wenn die Ausgangstür erzeugt wird, dann liegt sie in der Randwand ohne Nachbartür und die Glocke steht frei davor", () => {
  for (const seed of SEEDS.slice(0, 150)) {
    const raum = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0 }).stockwerk.raeume.find((r) => r.typ === "ausgang");
    const k = raum.kacheln;
    const j = k.findIndex((zeile) => zeile.includes("X"));
    const i = k[j].indexOf("X");
    assert.ok(j === 0 || j === k.length - 1 || i === 0 || i === k[0].length - 1, "Seed " + seed + ": X am Rand");
    const b = k.findIndex((zeile) => zeile.includes("B"));
    const bi = k[b].indexOf("B");
    for (let y = b - 1; y <= b + 1; y++) for (let x = bi - 1; x <= bi + 1; x++) assert.ok(!"#o".includes(k[y][x]), "Seed " + seed + ": Platz für die Glocke");
    assert.ok(Math.hypot(i - bi, j - b) >= 2.5, "Seed " + seed + ": Glocke vor der Tür");
  }
});

test("Wenn der Ausgangsraum betreten wird, dann lässt sich die Ausgangstür von der Eingangstür aus ohne die Glocke erreichen (Weg frei)", () => {
  for (const seed of SEEDS.slice(0, 80)) {
    const z = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0 });
    const raum = z.stockwerk.raeume.find((r) => r.typ === "ausgang");
    const k = raum.kacheln;
    const feld = (i, j) => (k[j] && k[j][i]) || "#";
    const tuer = [].concat(...k.map((zeile, j) => [...zeile].map((c, i) => ({ c, i, j })))).find((e) => e.c === "T");
    const ziel = [].concat(...k.map((zeile, j) => [...zeile].map((c, i) => ({ c, i, j })))).find((e) => e.c === "X");
    const gesehen = new Set([tuer.j * 100 + tuer.i]);
    const warte = [tuer];
    for (let n = 0; n < warte.length; n++) {
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const i = warte[n].i + di;
        const j = warte[n].j + dj;
        if (gesehen.has(j * 100 + i) || "#o".includes(feld(i, j))) continue;
        gesehen.add(j * 100 + i);
        warte.push({ i, j });
      }
    }
    assert.ok(gesehen.has(ziel.j * 100 + ziel.i), "Seed " + seed);
  }
});

// ===== Hotfix: Stockwerk-Felder beim Raumwechsel (Review zu #15/#16) =====
// Die Figur steht in einer Tür des Startraums (ohne Gegner, Türen offen); ein Tick führt in den Nachbarraum.
function durchErsteTuer(seed, ebene) {
  const z = Kern.neuesSpiel(seed, { phase: "spiel", ebene });
  const tuer = tuerenVon(z.raum.kacheln)[0];
  const inTuer = { ...z, gegner: [], raum: { ...z.raum, tuerenZu: false }, spieler: z.spieler.map((s) => ({ ...s, x: tuer.i + 0.5, y: tuer.j + 0.5 })) };
  return Kern.tick(inTuer, []);
}

test("Wenn die Figur durch eine Tür den Raum wechselt, dann bleiben Thema und Zufalls-Kennzeichen des Stockwerks erhalten", () => {
  for (const ebene of [0, 1, 2]) {
    const vorher = Kern.neuesSpiel(5, { phase: "spiel", ebene });
    const nachher = durchErsteTuer(5, ebene);
    assert.notEqual(nachher.stockwerk.aktuell, vorher.stockwerk.aktuell, "Raum gewechselt");
    assert.equal(nachher.stockwerk.thema, Kern.THEMA_JE_EBENE[ebene]);
    assert.equal(nachher.stockwerk.zufaellig, true);
  }
});

test("Wenn ein Run nach einem Raumwechsel im EG endet und bestätigt wird, dann ist das neue Stockwerk frisch erzeugt (2. OG mit Treppe, ohne Glocke und Ausgangstür)", () => {
  const z = durchErsteTuer(5, 0);
  const tot = { ...z, phase: "vorbei", sperre: 0, spieler: z.spieler.map((s) => ({ ...s, herzen: 0 })) };
  const neu = Kern.tick(tot, BESTAETIGEN);
  assert.equal(neu.ebene, 2);
  const alle = neu.stockwerk.raeume.map((r) => r.kacheln.join("")).join("");
  assert.ok(alle.includes("t"), "Treppe vorhanden");
  assert.ok(!alle.includes("B") && !alle.includes("X"), "keine Glocke, keine Ausgangstür");
  assert.equal(neu.stockwerk.zufaellig, true);
});

// ===== Nachbesserungen aus der Prüfung zu #15/#16 =====
test("Wenn die Gewichte eines Themas Kommazahlen sind, dann werden die Typen im Verhältnis der Gewichte gezogen", () => {
  for (const gewichte of [{ kolben: 0.5, spitzer: 0.5 }, { kolben: 1.5, spitzer: 1.5 }]) {
    mitTestthema({ name: "Test", gegner: gewichte, farben: { boden: "#000000", wand: "#111111", akzent: "#222222" } }, () => {
      let w = 0;
      let a = 0;
      for (const seed of SEEDS.slice(0, 80)) {
        const zeichen = gegnerZeichen(Kern.neuesSpiel(seed, { phase: "spiel", ebene: 1 }));
        w += zeichen.filter((c) => c === "w").length;
        a += zeichen.filter((c) => c === "a").length;
      }
      assert.ok(w > 0 && a > 0, JSON.stringify(gewichte) + ": beide Typen kommen vor (kolben " + w + ", spitzer " + a + ")");
      assert.ok(Math.abs(w / (w + a) - 0.5) < 0.15, JSON.stringify(gewichte) + ": etwa gleiche Anteile (" + w + " / " + a + ")");
    });
  }
});

test("Wenn der Themenschlüssel unbekannt ist, dann gibt es einen verständlichen Fehler mit dem Schlüssel", () => {
  assert.throws(() => Kern.neuesSpiel(1, { phase: "spiel", thema: "physik" }), (e) => e instanceof Error && !(e instanceof TypeError) && /physik/.test(e.message) && /Thema/i.test(e.message));
});

test("Wenn das Erdgeschoss erzeugt wird, dann gibt es im ganzen Stockwerk genau ein B und ein X, beide im Ausgangsraum; auf Ebene 1 und 2 keins", () => {
  for (const seed of SEEDS.slice(0, 120)) {
    const z = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0 });
    const alle = alleKacheln(z);
    for (const c of ["B", "X"]) {
      const treffer = alle.filter((k) => k.c === c);
      assert.equal(treffer.length, 1, "Seed " + seed + ": " + c);
      assert.equal(z.stockwerk.raeume[treffer[0].nr].typ, "ausgang", "Seed " + seed + ": " + c + " im Ausgangsraum");
    }
  }
  for (const seed of SEEDS.slice(0, 40)) for (const ebene of [1, 2]) {
    assert.ok(alleKacheln(Kern.neuesSpiel(seed, { phase: "spiel", ebene })).every((k) => k.c !== "B" && k.c !== "X"), "Seed " + seed + " Ebene " + ebene);
  }
});

test("Wenn die Ausgangstür der ersten Tür gegenüber frei ist, dann liegt X dort", () => {
  const gegenueber = { N: "S", S: "N", O: "W", W: "O" };
  const seite = (kacheln, c) => {
    const j = kacheln.findIndex((zeile) => zeile.includes(c));
    const i = kacheln[j].indexOf(c);
    return j === 0 ? "N" : j === kacheln.length - 1 ? "S" : i === 0 ? "W" : "O";
  };
  let geprueft = 0;
  for (const seed of SEEDS.slice(0, 150)) {
    const raum = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0 }).stockwerk.raeume.find((r) => r.typ === "ausgang");
    const vorhanden = Kern.tuerSeiten(raum.kacheln.map((zeile) => zeile.replace("X", "#")));
    const seiten = ["N", "O", "S", "W"].filter((s) => vorhanden.includes(s)); // Reihenfolge wie im Generator
    if (!seiten.length || seiten.includes(gegenueber[seiten[0]])) continue;
    assert.equal(seite(raum.kacheln, "X"), gegenueber[seiten[0]], "Seed " + seed);
    geprueft++;
  }
  assert.ok(geprueft > 20, "genug Fälle geprüft: " + geprueft);
});

test("Wenn die Glocke einen Ring wirft, dann hat sich der Zufallsstand geändert (der nächste Ring dreht anders)", () => {
  const z0 = ohneRuhe(bossKampf());
  const z = bis(z0, [{}], (s) => s.geschosse.length > 0, 400);
  assert.ok(z.geschosse.length > 0);
  assert.notEqual(z.zufall, z0.zufall);
});

test("Wenn die Glocke wiederholt angreift, dann wechseln sich Ring (ruhig: 8) und Fächer (3) ab", () => {
  let z = ohneRuhe(bossKampf());
  const wellen = [];
  for (let n = 0; n < 700 && wellen.length < 4; n++) {
    const neu = Kern.tick(z, [{}]);
    const dazu = neu.geschosse.length - z.geschosse.length;
    if (dazu >= 3) wellen.push(dazu);
    z = neu;
  }
  assert.deepStrictEqual(wellen, [8, 3, 8, 3]);
});

test("Wenn der Ansturm der Glocke gegen eine Wand stößt, dann ist sie im nächsten Tick in 'erholen'", () => {
  const voll = glocke(bossKampf()).leben;
  let z = { ...mitLeben(ohneRuhe(bossKampf()), 5), spieler: bossKampf().spieler.map((s) => ({ ...s, x: 3.5, y: 5.5 })) };
  z = { ...z, gegner: z.gegner.map((g) => ({ ...g, x: 17.5, y: 5.5, stoss: "sturm", stossTicks: 25, richtung: { x: 1, y: 0 }, abklingzeit: 50 })) };
  assert.ok(voll > 5);
  let erholt = false;
  for (let n = 0; n < 25 && !erholt; n++) {
    z = Kern.tick(z, [{}]);
    if (glocke(z).stoss === "erholen") {
      erholt = true;
      assert.ok(glocke(z).stossTicks >= 25 && n < 20, "gleich an der Wand statt nach 25 Ticks: Tick " + n);
    }
  }
  assert.ok(erholt);
});

test("Wenn die Glocke in den Alarm wechselt, dann gilt gleich die Wartezeit der Alarm-Phase", () => {
  const typ = Kern.GEGNERTYPEN.schulglocke;
  const z0 = mitLeben(ohneRuhe(bossKampf()), ALARM_LEBEN);
  const z = { ...z0, gegner: z0.gegner.map((g) => ({ ...g, abklingzeit: typ.phasen.ruhig.abklingzeit, phase: "ruhig" })) };
  const neu = Kern.tick(z, [{}]);
  assert.equal(glocke(neu).phase, "alarm");
  assert.ok(glocke(neu).abklingzeit <= typ.phasen.alarm.abklingzeit, "Alarm-Wartezeit statt " + typ.phasen.ruhig.abklingzeit + ": " + glocke(neu).abklingzeit);
});

test("Wenn die Glocke kämpft (Raum mit Tischen), dann liegt kein Punkt ihres ganzen Quadrats (auch die Mitte) in einer festen Kachel", () => {
  const raum = bossRaum([3, 5, "S"], [16, 5, "B"], [19, 5, "X"], [10, 2, "o"], [10, 8, "o"], [13, 5, "o"], [7, 3, "o"], [14, 8, "o"], [17, 2, "o"]);
  let z = Kern.neuesSpiel(1, { phase: "spiel", ebene: 0, raum });
  z = mitLeben(ohneRuhe({ ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 99, herzenMax: 99 })) }), 5);
  let stuerme = 0;
  for (let n = 0; n < 1500; n++) {
    z = Kern.tick(z, [{ rechts: n % 300 < 150, links: n % 300 >= 150, oben: n % 200 < 100, unten: n % 200 >= 100 }]);
    if (glocke(z).stoss === "sturm") stuerme++;
    const g = glocke(z);
    const r = 0.8 - 1e-6;
    for (let dy = -r; dy <= r + 1e-9; dy += r / 2) for (let dx = -r; dx <= r + 1e-9; dx += r / 2) {
      const c = z.raum.kacheln[Math.floor(g.y + dy)][Math.floor(g.x + dx)];
      assert.ok(c !== "#" && c !== "o" && !(c === "X" && z.raum.tuerenZu), `Tick ${n}: Glocke in ${c}`);
    }
  }
  assert.ok(stuerme > 0, "es gab Ansturm-Ticks");
});

test("Wenn die Glocke in der Ankunfts-Ruhe steht, dann greift sie vor Ablauf der Ruhe nicht an, auch wenn ihr erster Angriff längst fällig wäre", () => {
  const typ = Kern.GEGNERTYPEN.schulglocke;
  const z0 = bossKampf();
  const kurz = { ...z0, ruhe: 90, gegner: z0.gegner.map((g) => ({ ...g, abklingzeit: 0 })) }; // sofort fällig
  assert.ok(typ.ersterAngriff < 90);
  const waehrend = ticks(kurz, [{}], 80);
  assert.equal(waehrend.geschosse.length, 0, "während der Ruhe keine Geschosse");
  assert.equal(glocke(waehrend).x, glocke(kurz).x, "und keine Bewegung");
  const danach = ticks(waehrend, [{}], 30);
  assert.ok(danach.geschosse.length > 0, "nach der Ruhe greift sie an");
});

// ===== #17 Freischaltungen =====
// Bedingungen stehen im Datensatz (freischaltung). Gesperrt: radiergummi (50 Gegner in einem Run), pausenbrot (Erdgeschoss erreicht),
// taschenrechner (Sieg), zirkel (Stufe 8). Die Hülle übergibt neuesSpiel(..., { freigeschaltet: [...] }); der Kern meldet neue in zustand.neuFreigeschaltet.
const GESPERRT = ["radiergummi", "pausenbrot", "taschenrechner", "zirkel"];
const GESPERRTE_GEGENSTAENDE = ["radiergummi", "pausenbrot"];
const GESPERRTE_FAEHIGKEITEN = ["taschenrechner", "zirkel"];
const mitFrei = (typen) => ({ raum: GEGENSTANDRAUM, phase: "spiel", freigeschaltet: typen });

test("Wenn ein neues Spiel ohne Freischaltungen beginnt, dann sind die Listen im Zustand leer", () => {
  const z = Kern.neuesSpiel(1, IM_SPIEL);
  assert.deepStrictEqual(z.freigeschaltet, []);
  assert.deepStrictEqual(z.neuFreigeschaltet, []);
});

test("Wenn die Figur in einem Run 50 Gegner besiegt hat, dann steht der Radiergummi in neuFreigeschaltet; bei 49 noch nicht", () => {
  assert.deepStrictEqual(besiegeHeft({}, { statistik: { ticks: 0, besiegt: 48 } }).neuFreigeschaltet, []);
  assert.deepStrictEqual(besiegeHeft({}, { statistik: { ticks: 0, besiegt: 49 } }).neuFreigeschaltet, ["radiergummi"]);
});

test("Wenn die Figur das Erdgeschoss erreicht, dann steht das Pausenbrot in neuFreigeschaltet; im 1. OG noch nicht", () => {
  const eins = Kern.tick(aufTreppe(mitTreppe(TREPPENRAUM, 2)), [{}]);
  assert.equal(eins.ebene, 1);
  assert.deepStrictEqual(eins.neuFreigeschaltet, []);
  const null_ = Kern.tick(aufTreppe(mitTreppe(TREPPENRAUM, 1)), [{}]);
  assert.equal(null_.ebene, 0);
  assert.deepStrictEqual(null_.neuFreigeschaltet, ["pausenbrot"]);
});

test("Wenn die Figur Stufe 8 erreicht, dann steht der Zirkel in neuFreigeschaltet (auch in der Wahlphase); bei Stufe 7 noch nicht", () => {
  const sieben = besiegeHeft({ stufe: 6, erfahrung: Kern.schwelle(6) - 1 });
  assert.equal(sieben.spieler[0].stufe, 7);
  assert.deepStrictEqual(sieben.neuFreigeschaltet, []);
  const acht = besiegeHeft({ stufe: 7, erfahrung: Kern.schwelle(7) - 1 });
  assert.equal(acht.spieler[0].stufe, 8);
  assert.equal(acht.phase, "levelup");
  assert.deepStrictEqual(acht.neuFreigeschaltet, ["zirkel"]);
});

test("Wenn der Run mit einem Sieg endet, dann steht der Taschenrechner in neuFreigeschaltet; vorher nicht", () => {
  const vorher = bossBesiegt();
  assert.equal(Kern.tick(vorher, [{}]).neuFreigeschaltet.includes("taschenrechner"), false);
  const sieg = bis(vorher, RECHTS, (s) => s.phase === "sieg", 100);
  assert.ok(sieg.neuFreigeschaltet.includes("taschenrechner"));
});

test("Wenn die Figur im selben Tick stirbt, in dem die Bedingung gilt, dann steht die Freischaltung im Zustand vorbei", () => {
  const z = mitZehnLeben(1.5, 2.5, { herzen: 1, herzenMax: 1, unverwundbar: 0 });
  const start = { ...z, statistik: { ticks: 0, besiegt: 50 } };
  const ende = Kern.tick({ ...start, spieler: [{ ...start.spieler[0], x: 1.5, y: 2.5 }] }, [{}]);
  assert.equal(ende.phase, "vorbei");
  assert.deepStrictEqual(ende.neuFreigeschaltet, ["radiergummi"]);
});

test("Wenn eine Bedingung viele Ticks lang erfüllt bleibt, dann steht die Freischaltung nur einmal in der Liste", () => {
  let z = besiegeHeft({}, { statistik: { ticks: 0, besiegt: 49 } });
  z = ticks(z, [{}], 30);
  assert.deepStrictEqual(z.neuFreigeschaltet, ["radiergummi"]);
});

test("Wenn eine Freischaltung schon in den Optionen steht, dann kommt sie nicht noch einmal in neuFreigeschaltet", () => {
  const z = besiegeHeft({}, { statistik: { ticks: 0, besiegt: 49 }, freigeschaltet: ["radiergummi"] });
  assert.deepStrictEqual(z.neuFreigeschaltet, []);
  assert.deepStrictEqual(z.freigeschaltet, ["radiergummi"]);
});

test("Wenn im Run etwas freigeschaltet wird, dann bleibt der Zufallspool dieses Runs unverändert", () => {
  const typen = new Set();
  for (let seed = 1; seed <= 300; seed++) {
    const z = mitZehnLeben(3.5, 2.5);
    const start = { ...z, zufall: seed, neuFreigeschaltet: ["radiergummi", "pausenbrot"], gegner: [{ ...z.gegner[0], leben: 1 }] };
    for (const g of Kern.tick(start, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]).gegenstaende) typen.add(g.typ);
  }
  for (const t of GESPERRT) assert.ok(!typen.has(t), t);
});

test("Wenn ein Gegenstand nicht freigeschaltet ist, dann liegt er nie im Raum (viele Seeds)", () => {
  for (let seed = 1; seed <= 500; seed++) {
    const typ = Kern.neuesSpiel(seed, { raum: GEGENSTANDRAUM }).gegenstaende[0].typ;
    assert.ok(!GESPERRT.includes(typ), `${seed}: ${typ}`);
  }
});

test("Wenn ein Gegenstand nicht freigeschaltet ist, dann fällt er nie als Drop (viele Seeds)", () => {
  for (let seed = 1; seed <= 600; seed++) for (const g of besiegen(seed).gegenstaende) assert.ok(!GESPERRT.includes(g.typ), `${seed}: ${g.typ}`);
});

test("Wenn eine Fähigkeit nicht freigeschaltet ist, dann wird sie nie zur Wahl angeboten (viele Seeds)", () => {
  for (let seed = 1; seed <= 200; seed++) for (const t of inWahlphase({}, seed).auswahl) assert.ok(!GESPERRTE_FAEHIGKEITEN.includes(t), `${seed}: ${t}`);
});

test("Wenn ein Raum nach dem Start betreten wird, dann liegen dort ebenfalls keine gesperrten Gegenstände", () => {
  for (let seed = 1; seed <= 12; seed++) {
    const z = Kern.neuesSpiel(seed, IM_SPIEL);
    for (const r of z.stockwerk.raeume) for (const g of r.gegenstaende || []) assert.ok(!GESPERRT.includes(g.typ));
    const nachRaum = bis(besiege({ ...z, gegner: [] }), RECHTS, (s) => s.stockwerk.aktuell !== z.stockwerk.aktuell, 400);
    for (const g of nachRaum.gegenstaende || []) assert.ok(!GESPERRT.includes(g.typ), `${seed}: ${g.typ}`);
  }
});

test("Wenn neuesSpiel Gegenstände freigeschaltet bekommt, dann können genau diese im Raum liegen", () => {
  const typen = new Set();
  for (let seed = 1; seed <= 600; seed++) typen.add(Kern.neuesSpiel(seed, mitFrei(["radiergummi", "pausenbrot"])).gegenstaende[0].typ);
  assert.deepStrictEqual([...typen].sort(), [...ALLE_TYPEN, "radiergummi", "pausenbrot"].sort());
  const nur = new Set();
  for (let seed = 1; seed <= 600; seed++) nur.add(Kern.neuesSpiel(seed, mitFrei(["pausenbrot"])).gegenstaende[0].typ);
  assert.ok(nur.has("pausenbrot") && !nur.has("radiergummi"));
});

test("Wenn neuesSpiel einen Gegenstand freigeschaltet bekommt, dann kann er auch als Drop fallen", () => {
  const typen = new Set();
  for (let seed = 1; seed <= 600; seed++) {
    const z = mitZehnLeben(3.5, 2.5);
    const start = { ...z, zufall: seed, freigeschaltet: ["radiergummi"], gegner: [{ ...z.gegner[0], leben: 1 }] };
    for (const g of Kern.tick(start, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]).gegenstaende) typen.add(g.typ);
  }
  assert.ok(typen.has("radiergummi"));
  assert.ok(!typen.has("pausenbrot"));
});

test("Wenn neuesSpiel Fähigkeiten freigeschaltet bekommt, dann können sie zur Wahl stehen, und die Wirkung addiert sich", () => {
  const gesehen = new Set();
  for (let seed = 1; seed <= 100; seed++) for (const t of inWahlphase({ erfahrung: 2 }, seed).auswahl) gesehen.add(t);
  assert.ok(!gesehen.has("taschenrechner"));
  const frei = new Set();
  let z = null;
  for (let seed = 1; seed <= 100; seed++) {
    const w = besiegeHeft({ erfahrung: 2 }, { zufall: seed, freigeschaltet: ["taschenrechner"] });
    w.auswahl.forEach((t) => frei.add(t));
    if (!z && w.auswahl.includes("taschenrechner")) z = w;
  }
  assert.ok(frei.has("taschenrechner") && !frei.has("zirkel"));
  const danach = Kern.tick(z, WAHL(z.auswahl.indexOf("taschenrechner")));
  assert.equal(danach.spieler[0].wurfSchaden, z.spieler[0].wurfSchaden + 1);
});

test("Wenn Pausenbrot und Radiergummi aufgehoben werden, dann heilen sie 2 Herzen bzw. geben ein Herz mehr", () => {
  const brot = Kern.tick(auf("pausenbrot", { herzen: 1, herzenMax: 5 }), [{}]).spieler[0];
  assert.equal(brot.herzen, 3);
  const gummi = Kern.tick(auf("radiergummi", { herzen: 3, herzenMax: 3 }), [{}]).spieler[0];
  assert.equal(gummi.herzenMax, 4);
  assert.equal(gummi.herzen, 4);
});

test("Wenn der Run endet und bestätigt wird, dann übernimmt der neue Run alte und neue Freischaltungen und leert neuFreigeschaltet", () => {
  for (const phase of ["vorbei", "sieg"]) {
    const z = { ...Kern.neuesSpiel(1, IM_SPIEL), phase, sperre: 0, freigeschaltet: ["zirkel"], neuFreigeschaltet: ["radiergummi", "pausenbrot"] };
    const neu = Kern.tick(z, BESTAETIGEN);
    assert.equal(neu.phase, "spiel");
    assert.deepStrictEqual([...neu.freigeschaltet].sort(), ["pausenbrot", "radiergummi", "zirkel"]);
    assert.deepStrictEqual(neu.neuFreigeschaltet, []);
  }
});

test("Wenn eine Freischaltung in beiden Listen steht, dann steht sie nach dem Neustart nur einmal da", () => {
  const z = { ...Kern.neuesSpiel(1, IM_SPIEL), phase: "vorbei", sperre: 0, freigeschaltet: ["zirkel"], neuFreigeschaltet: ["zirkel"] };
  assert.deepStrictEqual(Kern.tick(z, BESTAETIGEN).freigeschaltet, ["zirkel"]);
});

test("Wenn der Run nach einer Freischaltung neu startet, dann kann das Freigeschaltete im neuen Run erscheinen", () => {
  const z = { ...Kern.neuesSpiel(1, { raum: GEGENSTANDRAUM }), phase: "vorbei", sperre: 0, stockwerk: { ...Kern.neuesSpiel(1, { raum: GEGENSTANDRAUM }).stockwerk, zufaellig: false }, neuFreigeschaltet: ["pausenbrot"] };
  let gesehen = false;
  let s = z;
  for (let n = 0; n < 300 && !gesehen; n++) {
    s = Kern.tick({ ...s, phase: "vorbei", sperre: 0 }, BESTAETIGEN);
    gesehen = s.gegenstaende.some((g) => g.typ === "pausenbrot");
    s = { ...s, neuFreigeschaltet: [] };
  }
  assert.ok(gesehen);
});

test("Wenn das Stockwerk wechselt, dann bleiben freigeschaltet und neuFreigeschaltet erhalten", () => {
  const z = { ...aufTreppe(mitTreppe(TREPPENRAUM, 2)), freigeschaltet: ["zirkel"], neuFreigeschaltet: ["radiergummi"] };
  const eins = Kern.tick(z, [{}]);
  assert.equal(eins.ebene, 1);
  assert.deepStrictEqual(eins.freigeschaltet, ["zirkel"]);
  assert.deepStrictEqual(eins.neuFreigeschaltet, ["radiergummi"]);
  const null_ = Kern.tick({ ...aufTreppe(mitTreppe(TREPPENRAUM, 1)), neuFreigeschaltet: ["radiergummi"] }, [{}]);
  assert.deepStrictEqual(null_.neuFreigeschaltet, ["radiergummi", "pausenbrot"]);
});

test("Wenn die Freischaltungen in den Optionen stehen, dann werden sie nicht verändert und der Zustand teilt kein Feld mit ihnen", () => {
  const frei = Object.freeze(["zirkel"]);
  const z = Kern.neuesSpiel(1, { raum: GEGENSTANDRAUM, phase: "spiel", freigeschaltet: frei });
  assert.deepStrictEqual(z.freigeschaltet, ["zirkel"]);
  assert.notEqual(z.freigeschaltet, frei);
  const ende = ticks(z, [{}], 5);
  assert.deepStrictEqual(frei, ["zirkel"]);
  assert.deepStrictEqual(ende.freigeschaltet, ["zirkel"]);
});

test("Wenn eine Freischaltung eintritt, dann ändert tick den alten Zustand nicht, ist deterministisch und der Zustand ist JSON-fähig", () => {
  const start = { ...besiegeHeft({}, { statistik: { ticks: 0, besiegt: 40 } }) };
  const z = { ...start, statistik: { ticks: 0, besiegt: 49 } };
  const vorher = JSON.stringify(z);
  const a = Kern.tick(z, [{}]);
  assert.equal(JSON.stringify(z), vorher);
  assert.deepStrictEqual(Kern.tick(JSON.parse(vorher), [{}]), a);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), a);
  const e = besiegeHeft({}, { statistik: { ticks: 0, besiegt: 49 } });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(e)), e);
  assert.deepStrictEqual(e.neuFreigeschaltet, ["radiergummi"]);
});

test("Wenn eine Bedingung unbekannt oder die Liste der Freischaltungen ungültig ist, dann stürzt der Kern nicht ab", () => {
  const z = Kern.neuesSpiel(1, { raum: GEGENSTANDRAUM, phase: "spiel", freigeschaltet: ["gibtsnicht", "zirkel", "zirkel"] });
  assert.deepStrictEqual(z.freigeschaltet, ["zirkel"]);
  assert.doesNotThrow(() => ticks(z, [{}], 3));
});

// ===== #26 Endgegner: ein echter Kampf auch für voll ausgebaute Spieler =====
const KAMPF_SPIELER = { x: 3.5, y: 5.5 };
const nurGlocke = (z, felder) => ({ ...z, gegner: z.gegner.map((g) => (g.typ === "schulglocke" ? { ...g, ...felder } : g)) });
const helferDa = (z) => z.gegner.filter((g) => g.typ !== "schulglocke");
const mitHelfern = (z, ...typen) => ({ ...z, gegner: z.gegner.concat(typen.map((typ, k) => ({ id: 900 + k, typ, x: 6.5, y: 2.5 + k * 2, leben: Kern.GEGNERTYPEN[typ].leben, blinken: 0 }))) });
const gesamtErfahrung = (s) => { let summe = s.erfahrung; for (let k = 1; k < s.stufe; k++) summe += Kern.schwelle(k); return summe; }; // auch schon "verbrauchte" Erfahrung
// Bot: steht an der Glocke und wirft und schlägt ohne Pause (die Figur ist praktisch unverwundbar, es geht um die Dauer)
const dauerBot = (z) => {
  const s = z.spieler[0];
  const g = glocke(z);
  const dx = g.x - s.x;
  const dy = g.y - s.y;
  return [{ rechts: dx > 1.0, links: dx < -1.0, unten: dy > 0.2, oben: dy < -0.2, schlagen: Math.hypot(dx, dy) < 1.6, werfen: true, ziel: { x: g.x, y: g.y } }];
};

test("Wenn die Höchstwerte aus den Datensätzen gerechnet werden, dann braucht auch die voll ausgebaute Figur allein für den Schaden an der Glocke fast eine Minute", () => {
  const h = hoechstwerte();
  assert.ok(h.dps > 40 && h.dps < 80, "Höchst-Schaden pro Sekunde: " + h.dps);
  const reinerSchaden = DATEN.leben / h.dps; // Sekunden, wenn jeder Wurf und jeder Schlag trifft, ohne die Schutzpausen
  assert.ok(reinerSchaden >= 40, "reiner Schaden mindestens 40 s: " + reinerSchaden.toFixed(1));
  const start = Kern.neuesSpiel(1, { raum: BOSS_EINZEL }).spieler[0];
  const startDps = (start.wurfSchaden / start.abklingWurf + start.schlagSchaden / SCHLAG_ABKLINGZEIT) * Kern.TICKS_PRO_SEKUNDE;
  assert.ok(h.dps / startDps > 6, "die volle Ausrüstung ist mindestens 6-mal so stark wie der Start: " + (h.dps / startDps).toFixed(1));
});

test("Wenn ein voll ausgebauter Spieler die Glocke ohne Pause trifft, dann dauert der Kampf mindestens 45 Sekunden (mit allen Schutzpausen)", () => {
  let z = vollAusgebaut(ohneRuhe(bossKampf()));
  let n = 0;
  for (; n < 20 * 60 * 60 && glocke(z); n++) z = Kern.tick(z, dauerBot(z));
  assert.equal(glocke(z), undefined, "die Glocke wird besiegt");
  assert.ok(n / Kern.TICKS_PRO_SEKUNDE >= 45, "Kampfdauer " + (n / 60).toFixed(1) + " s");
  assert.ok(n / Kern.TICKS_PRO_SEKUNDE <= 120, "und er zieht sich nicht endlos: " + (n / 60).toFixed(1) + " s");
});

test("Wenn die Glocke unter die Grenzen der Phasen fällt, dann wechselt sie exakt an den Grenzen (ruhig, alarm, pausenklingel)", () => {
  const phaseBei = (leben) => glocke(Kern.tick(mitLeben(ohneRuhe(bossKampf()), leben), [{}])).phase;
  const L = DATEN.leben;
  assert.equal(phaseBei(L), "ruhig");
  assert.equal(phaseBei(L * DATEN.alarmUnter), "ruhig", "genau 50 % ist noch ruhig");
  assert.equal(phaseBei(L * DATEN.alarmUnter - 1), "alarm");
  assert.equal(phaseBei(L * DATEN.pausenklingelUnter), "alarm", "genau 25 % ist noch Alarm");
  assert.equal(phaseBei(L * DATEN.pausenklingelUnter - 1), "pausenklingel");
  assert.equal(phaseBei(1), "pausenklingel");
});

test("Wenn die Glocke in der Pausenklingel angreift, dann feuert sie eine rotierende Spirale: Salven mit gleichem Drehwinkel", () => {
  const p = DATEN.phasen.pausenklingel;
  let z = nurGlocke(mitLeben(ohneRuhe(bossKampf()), KLINGEL_LEBEN), { abklingzeit: 0 });
  const winkel = [];
  for (let n = 0; n < p.spiralTakt * (p.spiralZahl + 3); n++) {
    const alt = glocke(z);
    z = Kern.tick(z, [{}]);
    const neu = z.geschosse.filter((g) => Math.hypot(g.x - alt.x, g.y - alt.y) <= Math.hypot(g.vx, g.vy) * 1.0001);
    if (neu.length === p.spiralArme) winkel.push(Math.atan2(neu[0].vy, neu[0].vx));
  }
  assert.ok(winkel.length >= p.spiralZahl - 2, "viele Salven: " + winkel.length);
  const dreh = (a, b) => (((b - a) % Math.PI) + Math.PI) % Math.PI; // zwei Arme gegenüber: Drehung nur modulo 180 Grad erkennbar
  for (let k = 1; k < 8; k++) nahe(dreh(winkel[k - 1], winkel[k]), p.spiralWinkel % Math.PI, 1e-6);
});

test("Wenn die Glocke in der Pausenklingel ist, dann greift sie öfter an als im Alarm", () => {
  const angriffe = (leben) => {
    const z = ticks(mitLeben(ohneRuhe(bossKampf()), leben), [{}], 480);
    return glocke(z).angriffe;
  };
  assert.ok(angriffe(KLINGEL_LEBEN) > angriffe(ALARM_LEBEN), "mehr Angriffe als im Alarm");
  assert.ok(angriffe(ALARM_LEBEN) > angriffe(DATEN.leben), "und der Alarm mehr als die ruhige Phase");
});

test("Wenn die Glocke in einer Schutzpause ist, dann nimmt sie durch Wurf und Schlag keinen Schaden, und das Geschoss verschwindet trotzdem", () => {
  const stelle = (schutz) => {
    const z = nurGlocke(ohneRuhe(bossKampf()), { schutz, abklingzeit: 500, schutzIn: 500 });
    return { ...z, spieler: z.spieler.map((s) => ({ ...s, x: 15, y: 5.5 })) };
  };
  const eingabe = [{ werfen: true, schlagen: true, ziel: { x: 16.5, y: 5.5 } }];
  const voll = glocke(bossKampf()).leben;
  const geschuetzt = ticks(stelle(30), eingabe, 12);
  assert.equal(glocke(geschuetzt).leben, voll, "kein Schaden in der Schutzpause");
  assert.ok(!geschuetzt.geschosse.some((g) => g.von !== "gegner" && g.x > 16), "das Wurfgeschoss ist verbraucht");
  const ungeschuetzt = ticks(stelle(0), eingabe, 12);
  assert.ok(glocke(ungeschuetzt).leben < voll, "ohne Schutz trifft derselbe Wurf und Schlag");
});

test("Wenn die Schutzpause beginnt, dann dauert sie schutzDauer Ticks, die Glocke feuert einen großen Ring, und sie kommt nach schutzAlle Ticks wieder", () => {
  const p = DATEN.phasen.ruhig;
  let z = nurGlocke(ohneRuhe(bossKampf()), { schutzIn: 1, abklingzeit: 0 });
  const vorher = z.geschosse.length;
  z = Kern.tick(z, [{}]);
  assert.equal(glocke(z).schutz, DATEN.schutzDauer, "unverwundbar von diesem Tick an");
  assert.ok(z.geschosse.length - vorher >= p.schutzRing, "großer Ring: " + (z.geschosse.length - vorher));
  assert.ok(p.schutzRing > p.ring, "größer als der normale Ring");
  const beginne = [1];
  let geschuetzt = 1;
  for (let n = 2; n < 3000; n++) {
    z = Kern.tick(z, [{}]);
    if (glocke(z).schutz > 0) geschuetzt++;
    if (glocke(z).schutz === DATEN.schutzDauer) beginne.push(n);
  }
  assert.ok(beginne.length >= 3, "weitere Schutzpausen: " + beginne.length);
  assert.equal(geschuetzt, beginne.length * DATEN.schutzDauer, "jede Pause dauert genau schutzDauer Ticks");
  assert.equal(beginne[1] - beginne[0], p.schutzAlle, "Abstand = schutzAlle der Phase");
});

test("Wenn die Glocke Helfer ruft, dann kündigt sie sie erst an und lässt sie nach der Vorlaufzeit auf freien Kacheln erscheinen, weit weg von der Figur", () => {
  const raum = bossRaum([3, 5, "S"], [16, 5, "B"], [19, 5, "X"], [10, 2, "o"], [10, 8, "o"], [13, 5, "o"], [7, 3, "o"], [14, 8, "o"], [17, 2, "o"], [5, 9, "o"], [8, 6, "o"]);
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const z0 = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0, raum });
    let z = nurGlocke(ohneRuhe({ ...z0, spieler: z0.spieler.map((s) => ({ ...s, herzen: 99999, herzenMax: 99999 })) }), { rufIn: 1 });
    z = Kern.tick(z, [{}]);
    const ruf = glocke(z).ruf;
    assert.equal(ruf.ticks, DATEN.rufVorlauf, "Ankündigung läuft");
    assert.equal(helferDa(z).length, 0, "noch kein Helfer");
    assert.notEqual(z.zufall, z0.zufall, "der Zufall wurde weitergereicht");
    for (let n = 0; n < DATEN.rufVorlauf; n++) z = Kern.tick(z, [{}]);
    const helfer = helferDa(z);
    assert.ok(helfer.length >= 1 && helfer.length <= DATEN.phasen.ruhig.rufZahl, "Seed " + seed + ": Helfer " + helfer.length);
    assert.equal(glocke(z).ruf, null, "Ankündigung vorbei");
    for (const h of helfer) {
      const c = z.raum.kacheln[Math.floor(h.y)][Math.floor(h.x)];
      assert.ok(!"#oTX".includes(c), "Seed " + seed + ": Helfer steht auf " + c);
      assert.ok(Math.hypot(h.x - z.spieler[0].x, h.y - z.spieler[0].y) >= DATEN.helferAbstand - 0.5, "Seed " + seed + ": zu nah an der Figur");
      assert.ok(h.leben === Kern.GEGNERTYPEN[h.typ].leben && h.id >= z0.naechsteId, "frische Gegner mit neuer id");
    }
    assert.equal(new Set(z.gegner.map((g) => g.id)).size, z.gegner.length, "Seed " + seed + ": ids eindeutig");
    assert.equal(z.naechsteId, z0.naechsteId + helfer.length, "naechsteId zählt weiter");
  }
});

test("Wenn die Glocke Helfer ruft, dann kommen sie aus der Gegnerliste des Themas des Stockwerks", () => {
  for (const thema of Object.keys(Kern.THEMEN)) {
    const z0 = Kern.neuesSpiel(5, { phase: "spiel", ebene: 0, raum: BOSS_EINZEL, thema });
    let z = nurGlocke(ohneRuhe({ ...z0, spieler: z0.spieler.map((s) => ({ ...s, herzen: 99999, herzenMax: 99999 })) }), { rufIn: 1 });
    const gesehen = new Set();
    for (let n = 0; n < 4000; n++) {
      z = Kern.tick(z, [{}]);
      z = { ...z, gegner: z.gegner.map((g) => (g.typ === "schulglocke" ? g : { ...g, leben: 0 })).filter((g) => g.typ === "schulglocke" || (gesehen.add(g.typ), false)) }; // Helfer sofort wieder entfernen
    }
    assert.ok(gesehen.size >= 1, thema + ": es wurden Helfer gerufen");
    for (const typ of gesehen) assert.ok(Kern.THEMEN[thema].gegner[typ] > 0, thema + ": " + typ + " gehört zum Thema");
  }
});

test("Wenn die Glocke lange kämpft, dann leben nie mehr Helfer als maxHelfer gleichzeitig, und das Maximum wird auch erreicht", () => {
  let z = vollAusgebaut(ohneRuhe(bossKampf())); // praktisch unverwundbar
  z = { ...z, spieler: z.spieler.map((s) => ({ ...s, ...KAMPF_SPIELER })) };
  z = nurGlocke(z, { leben: DATEN.leben * 0.9 }); // lang in der ruhigen Phase (kein Schaden von uns: die Figur tut nichts)
  let hoechst = 0;
  for (let n = 0; n < 6000; n++) {
    z = Kern.tick(z, [{}]);
    hoechst = Math.max(hoechst, helferDa(z).length);
    assert.ok(helferDa(z).length <= DATEN.maxHelfer, "Tick " + n + ": " + helferDa(z).length);
  }
  assert.equal(hoechst, DATEN.maxHelfer);
});

test("Wenn die Figur sich bewegt, dann erscheinen Helfer nie näher als helferAbstand und nie in festen Kacheln (Läufer im Raum mit Tischen)", () => {
  const raum = bossRaum([3, 5, "S"], [16, 5, "B"], [19, 5, "X"], [10, 2, "o"], [10, 8, "o"], [13, 5, "o"], [7, 3, "o"], [14, 8, "o"], [17, 2, "o"]);
  let z = vollAusgebaut(ohneRuhe(Kern.neuesSpiel(3, { phase: "spiel", ebene: 0, raum })));
  let neue = 0;
  for (let n = 0; n < 4000; n++) {
    const ids = new Set(z.gegner.map((g) => g.id));
    z = Kern.tick(z, [{ rechts: n % 300 < 150, links: n % 300 >= 150, oben: n % 200 < 100, unten: n % 200 >= 100 }]);
    for (const h of z.gegner.filter((g) => !ids.has(g.id))) {
      neue++;
      const c = z.raum.kacheln[Math.floor(h.y)][Math.floor(h.x)];
      assert.ok(c !== "#" && c !== "o", "Tick " + n + ": Helfer in " + c);
      assert.ok(Math.hypot(h.x - z.spieler[0].x, h.y - z.spieler[0].y) >= DATEN.helferAbstand - 0.01, "Tick " + n + ": zu nah");
    }
    z = { ...z, gegner: z.gegner.filter((g) => g.typ === "schulglocke") }; // Helfer wieder weg, damit weitere kommen
  }
  assert.ok(neue >= 6, "genug Helfer geprüft: " + neue);
});

test("Wenn die Glocke ihre Helfer ruft, während die Figur sie kaputt macht, dann geben die Helfer Erfahrung wie normale Gegner und zählen in der Statistik", () => {
  const z0 = mitHelfern(ohneRuhe(bossKampf()), "vokabelheft");
  const z1 = nurGlocke({ ...z0, spieler: z0.spieler.map((s) => ({ ...s, x: 5.5, y: 2.5 })) }, { abklingzeit: 500, schutzIn: 500, rufIn: 500 });
  const z = bis(z1, [{ schlagen: true, ziel: { x: 6.5, y: 2.5 } }], (s) => helferDa(s).length === 0, 120);
  assert.equal(helferDa(z).length, 0);
  assert.equal(z.statistik.besiegt, 1);
  assert.equal(gesamtErfahrung(z.spieler[0]), Kern.GEGNERTYPEN.vokabelheft.erfahrung, "Erfahrung des Vokabelhefts");
});

test("Wenn die Glocke besiegt wird, dann verschwinden die Helfer sofort ohne Erfahrung, Drop und Statistik, und die Tür ist offen", () => {
  let z = mitHelfern(ohneRuhe(bossKampf()), "vokabelheft", "kolben", "kopierer");
  z = mitLeben({ ...z, spieler: z.spieler.map((s) => ({ ...s, x: 15, y: 5.5 })) }, 1);
  z = bis(z, [{ schlagen: true, ziel: { x: 16.5, y: 5.5 } }], (s) => !glocke(s), 60);
  assert.equal(z.gegner.length, 0, "keine Helfer mehr");
  assert.equal(z.raum.tuerenZu, false, "die Tür öffnet im selben Tick");
  assert.equal(z.statistik.besiegt, 1, "nur die Glocke zählt");
  assert.equal(gesamtErfahrung(z.spieler[0]), Kern.GEGNERTYPEN.schulglocke.erfahrung, "Erfahrung nur für die Glocke");
  assert.equal(z.gegenstaende.length, 0, "keine Drops der Helfer");
});

test("Wenn die Glocke kämpft, dann läuft der ganze Kampf (alle Phasen, Schutzpausen, Helfer) deterministisch, JSON-fähig und ohne den alten Zustand zu verändern", () => {
  const lauf = () => {
    let z = nurGlocke(vollAusgebaut(ohneRuhe(bossKampf())), { schutzIn: 100, rufIn: 100 });
    const phasen = new Set();
    for (let n = 0; n < 1800; n++) {
      const alt = JSON.stringify(z);
      const neu = Kern.tick(z, dauerBot(z).map((e) => ({ ...e, werfen: n % 2 === 0 })));
      assert.equal(JSON.stringify(z), alt, "Tick " + n + " verändert den alten Zustand");
      z = neu;
      if (!glocke(z)) break;
      phasen.add(glocke(z).phase);
      if (n % 150 === 0) z = nurGlocke(z, { leben: glocke(z).leben - DATEN.leben * 0.08 }); // schneller durch die Phasen
    }
    return { z, phasen };
  };
  const a = lauf();
  assert.deepStrictEqual(a.z, lauf().z);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a.z)), a.z);
  assert.ok(a.phasen.size >= 2, "mehrere Phasen im Lauf");
});

test("Wenn ein voll ausgebauter Bot kämpft, dann bleibt die Glocke in jedem Schutz-Tick unverletzt, und Schutz, Helfer und alle drei Phasen kommen vor", () => {
  let z = vollAusgebaut(ohneRuhe(bossKampf()));
  const phasen = new Set();
  let schutzTicks = 0;
  let hoechstHelfer = 0;
  for (let n = 0; n < 20 * 3600 && glocke(z); n++) {
    const alt = glocke(z);
    z = Kern.tick(z, dauerBot(z));
    const g = glocke(z);
    if (!g) break;
    phasen.add(g.phase);
    hoechstHelfer = Math.max(hoechstHelfer, helferDa(z).length);
    if (g.schutz > 0) { schutzTicks++; assert.equal(g.leben, alt.leben, "Tick " + n + ": Schaden im Schutz"); }
  }
  assert.deepStrictEqual([...phasen].sort(), ["alarm", "pausenklingel", "ruhig"]);
  assert.ok(schutzTicks >= 2 * DATEN.schutzDauer, "mindestens zwei Schutzpausen: " + schutzTicks);
  assert.ok(hoechstHelfer >= 1 && hoechstHelfer <= DATEN.maxHelfer);
});

test("Wenn mit Startwerten gekämpft wird, dann ist der Kampf deutlich länger als mit voller Ausrüstung (feste Leben, kein Mitwachsen)", () => {
  let z = ohneRuhe(bossKampf(99999));
  let n = 0;
  for (; n < 12 * 60 * 60 && glocke(z); n++) z = Kern.tick(z, dauerBot(z));
  assert.equal(glocke(z), undefined);
  assert.ok(n / 60 > 4 * 45, "Startwerte: " + (n / 60).toFixed(0) + " s");
});
