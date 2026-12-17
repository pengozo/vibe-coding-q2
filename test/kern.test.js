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
const spiel = (raum) => Kern.neuesSpiel(1, { raum });

test("Wenn ein eigener Raum übergeben wird, dann startet die Figur in der Mitte des Feldes S", () => {
  const s = spiel(TESTRAUM).spieler[0];
  assert.equal(s.x, 2.5);
  assert.equal(s.y, 3.5);
});

test("Wenn kein Raum übergeben wird, dann hat die Figur im Spielraum mindestens 3 Kacheln freie Strecke nach rechts", () => {
  const start = Kern.neuesSpiel(1, {});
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
  const tasten = ["oben", "unten", "links", "rechts"];
  for (let seed = 1; seed <= 5; seed++) {
    let z = Kern.neuesSpiel(seed, {});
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
  const lauf = (seed) => folge.reduce((z, e) => Kern.tick(z, e), Kern.neuesSpiel(seed, {}));
  assert.deepStrictEqual(lauf(42), lauf(42));
  assert.notDeepStrictEqual(Kern.neuesSpiel(42, {}), Kern.neuesSpiel(43, {}), "anderer Seed, anderer Zufallsstand");
});

test("Wenn der Zustand per JSON gespeichert und geladen wird, dann ist er unverändert", () => {
  const zustand = ticks(Kern.neuesSpiel(7, {}), [{ rechts: true, unten: true }], 25);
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

test("Wenn der zweite Spieler Esc drückt, dann wird auch pausiert", () => {
  const z = spiel(TESTRAUM);
  z.spieler = [z.spieler[0], { ...z.spieler[0] }];
  assert.equal(Kern.tick(z, [{}, { pause: true }]).phase, "pause");
});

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
