// #38 Nahkampf stärker: Rückstoß mit Abklingzeit. Nahtstelle: nur Kern.neuesSpiel und Kern.tick (Datensatz: Kern.RUECKSTOSS).
const { test, assert, Kern, bossRaum, ohneRuhe, ticks, BOSS_EINZEL, bossKampf, glocke } = require("./hilfen.js");

const R = Kern.RUECKSTOSS;
// Figur steht bei (3.5, 5.5); ein Gegner rechts davon. Ruhe aus, damit er sich bewegt.
const mitGegner = (zeichen, x, raum) => ohneRuhe(Kern.neuesSpiel(1, { phase: "spiel", ebene: 2, raum: raum || bossRaum([3, 5, "S"], [x, 5, zeichen]) }));
// Gegner bekommt viel Leben, damit er den Schlag überlebt
const zaeh = (z) => ({ ...z, gegner: z.gegner.map((g) => ({ ...g, leben: 500 })) });
const SCHLAG = (z, k = 0) => [{ schlagen: true, ziel: { x: z.gegner[k].x, y: z.gegner[k].y } }];
const schlageEinmal = (z, n = 3) => { z = Kern.tick(z, SCHLAG(z)); for (let i = 1; i < n; i++) z = Kern.tick(z, [{}]); return z; };

test("Wenn der Datensatz geladen ist, dann hat der Rückstoß Weite, Dauer und Abklingzeit", () => {
  assert.ok(R.weite >= 1.5 && R.weite <= 4, "Weite " + R.weite);
  assert.ok(R.ticks >= 4 && R.ticks <= 30);
  assert.ok(R.abklingzeit >= 60);
});

test("Wenn ein Schlag einen Gegner trifft und der Rückstoß bereit ist, dann fliegt er von der Figur weg, höchstens die Weite", () => {
  let z = zaeh(mitGegner("v", 4));
  const x0 = z.gegner[0].x;
  z = ticks(z, [{}], 0);
  z = schlageEinmal(z, 3 + R.ticks);
  const weg = z.gegner[0].x - x0;
  assert.ok(weg > R.weite * 0.7, "weg " + weg);
  assert.ok(weg < R.weite + 0.5, "weg " + weg + " (Gegner läuft zusätzlich auf die Figur zu)");
  nahe(z.gegner[0].y, 5.5, 0.01);
});

test("Wenn der Rückstoß ausgelöst wurde, dann ist er nicht bereit, zählt herunter und ist nach der Abklingzeit wieder bereit", () => {
  let z = zaeh(mitGegner("v", 4));
  assert.equal(z.spieler[0].rueckstossRest || 0, 0, "am Start bereit");
  z = schlageEinmal(z, 3);
  assert.ok(z.spieler[0].rueckstossRest > R.abklingzeit - 10, "Rest " + z.spieler[0].rueckstossRest);
  z = ticks(z, [{}], R.abklingzeit);
  assert.equal(z.spieler[0].rueckstossRest, 0);
});

test("Wenn der Rückstoß nicht bereit ist, dann macht der Schlag trotzdem Schaden, aber der Gegner wird nicht geschoben", () => {
  let z = zaeh(mitGegner("v", 4));
  z = { ...z, spieler: [{ ...z.spieler[0], rueckstossRest: 100 }] };
  const g0 = z.gegner[0];
  z = Kern.tick(z, SCHLAG(z));
  assert.ok(z.gegner[0].leben < 500, "Schaden");
  assert.ok(!z.gegner[0].rueckstoss, "kein Stoß");
  assert.equal(z.spieler[0].rueckstossRest, 99, "die Abklingzeit läuft weiter");
  nahe(z.gegner[0].x, g0.x - 0.0, 0.1);
});

test("Wenn ein Schlag nichts trifft, dann bleibt der Rückstoß bereit", () => {
  let z = zaeh(mitGegner("v", 14));
  z = ticks(z, [{ schlagen: true, ziel: { x: 8, y: 5.5 } }], 5);
  assert.equal(z.spieler[0].rueckstossRest || 0, 0);
});

test("Wenn eine Wand hinter dem Gegner steht, dann wird er nicht in die Wand geschoben", () => {
  // Gegner direkt vor der rechten Wand (Wand beginnt bei x = 19)
  let z = zaeh(mitGegner("v", 17, bossRaum([15, 5, "S"], [17, 5, "v"], [18, 5, "o"])));
  for (let t = 0; t < 40; t++) {
    z = Kern.tick(z, t === 0 ? SCHLAG(z) : [{}]);
    const g = z.gegner[0];
    assert.ok(g.x + 0.3 <= 18 + 1e-6, "Tick " + t + ": x " + g.x + " steckt im Hindernis");
  }
});

test("Wenn ein Tisch (Hindernis) hinter dem Gegner steht, dann bleibt er davor stehen", () => {
  let z = zaeh(mitGegner("v", 6, bossRaum([4, 5, "S"], [6, 5, "v"], [8, 5, "o"], [8, 4, "o"], [8, 6, "o"])));
  for (let t = 0; t < 40; t++) {
    z = Kern.tick(z, t === 0 ? SCHLAG(z) : [{}]);
    assert.ok(z.gegner[0].x + 0.3 <= 8 + 1e-6, "Tick " + t + " x " + z.gegner[0].x);
  }
});

test("Wenn ein Endgegner getroffen wird, dann wird er nicht zurückgestoßen (und der Rückstoß bleibt bereit)", () => {
  let z = ohneRuhe(bossKampf());
  z = { ...z, spieler: [{ ...z.spieler[0], x: 15.2, y: 5.5 }] };
  const x0 = glocke(z).x;
  z = Kern.tick(z, [{ schlagen: true, ziel: { x: x0, y: 5.5 } }]);
  assert.ok(!glocke(z).rueckstoss);
  assert.equal(z.spieler[0].rueckstossRest || 0, 0);
});

test("Wenn ein Spitzer im Sturm getroffen wird, dann ist der Anlauf unterbrochen (Phase warten) und er läuft nicht weiter", () => {
  let z = zaeh(mitGegner("a", 8));
  z = ticks(z, [{}], 36); // Vorlauf zu Ende: stürmt
  assert.equal(z.gegner[0].phase, "stuermen");
  // Figur geht dem Spitzer entgegen und schlägt, sobald er nah ist
  let n = 0;
  while (z.spieler[0].rueckstossRest !== R.abklingzeit && n++ < 40) z = Kern.tick(z, [{ schlagen: z.gegner[0].x < 5.2, ziel: { x: z.gegner[0].x, y: z.gegner[0].y } }]);
  assert.ok(z.gegner[0].rueckstoss, "getroffen und geschoben");
  assert.equal(z.gegner[0].phase, "warten", "Anlauf zurückgesetzt");
});

test("Wenn ein Basketball im Rollen getroffen wird, dann beginnt sein Anlauf von vorn", () => {
  let z = zaeh(mitGegner("u", 7));
  z = ticks(z, [{}], 50);
  assert.equal(z.gegner[0].phase, "rollen");
  z = { ...z, spieler: [{ ...z.spieler[0], herzen: 99, herzenMax: 99 }] };
  let n = 0;
  while (!z.gegner[0].rueckstoss && n++ < 40) z = Kern.tick(z, [{ schlagen: true, ziel: { x: z.gegner[0].x, y: z.gegner[0].y } }]);
  assert.ok(z.gegner[0].rueckstoss);
  assert.equal(z.gegner[0].phase, "warten");
});

test("Wenn der Gegner geschoben wird, dann bleibt er im Raum und in keiner festen Kachel (viele Schläge aus allen Richtungen)", () => {
  const raum = bossRaum([9, 5, "S"], [10, 5, "v"], [6, 3, "o"], [12, 7, "o"], [13, 4, "o"]);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) {
    let z = zaeh(Kern.neuesSpiel(1, { phase: "spiel", ebene: 2, raum }));
    z = ohneRuhe({ ...z, gegner: z.gegner.map((g) => ({ ...g, x: 9.5 + dx, y: 5.5 + dy })) });
    for (let t = 0; t < 300; t++) {
      z = Kern.tick(z, [{ schlagen: t % 30 === 0, ziel: { x: z.gegner[0].x, y: z.gegner[0].y } }]);
      const g = z.gegner[0];
      assert.ok(g.x > 1.3 - 1e-6 && g.x < 18.7 + 1e-6 && g.y > 1.3 - 1e-6 && g.y < 10.7 + 1e-6, "im Raum " + g.x + "," + g.y);
      for (const [i, j] of [[6, 3], [12, 7], [13, 4]]) assert.ok(!(g.x + 0.3 > i + 1e-6 && g.x - 0.3 < i + 1 - 1e-6 && g.y + 0.3 > j + 1e-6 && g.y - 0.3 < j + 1 - 1e-6), "Tisch " + i + "," + j);
    }
  }
});

test("Wenn zwei Figuren spielen, dann hat jede ihren eigenen Rückstoß", () => {
  let z = zaeh(ohneRuhe(Kern.neuesSpiel(2, { phase: "spiel", ebene: 2, raum: bossRaum([3, 5, "S"], [4, 5, "v"], [12, 8, "v"]) })));
  z = { ...z, spieler: [{ ...z.spieler[0], x: 3.5, y: 5.5 }, { ...z.spieler[1], x: 12.5, y: 7.2 }] };
  z = Kern.tick(z, [{ schlagen: true, ziel: { x: z.gegner[0].x, y: z.gegner[0].y } }, {}]);
  assert.equal(z.spieler[0].rueckstossRest, R.abklingzeit - 0, "Figur 1 hat ihn ausgelöst");
  assert.equal(z.spieler[1].rueckstossRest || 0, 0, "Figur 2 ist noch bereit");
});

test("Wenn derselbe Ablauf zweimal läuft, dann ist der Zustand gleich", () => {
  const lauf = () => {
    let z = zaeh(mitGegner("v", 4));
    for (let t = 0; t < 200; t++) z = Kern.tick(z, [{ schlagen: t % 20 === 0, ziel: { x: z.gegner[0].x, y: z.gegner[0].y } }]);
    return JSON.stringify(z);
  };
  assert.equal(lauf(), lauf());
});

function nahe(a, b, eps) { assert.ok(Math.abs(a - b) < eps, a + " ≉ " + b); }
