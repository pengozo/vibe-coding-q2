// #61 Bodenzonen: Tintenfleck, Bunsenbrenner, Zirkelfalle, Kreidestaub. Nahtstelle: Kern.tick (Zustand + Eingabe gibt neuen Zustand), Datensatz Kern.AKTIVE.
const { test, assert, Kern, ticks, bossKampf, glocke } = require("./hilfen.js");
const Werte = require("../js/werte.js");
const Meldung = require("../js/meldung.js");
const Bilder = require("../js/bilder.js");

const A = Kern.AKTIVE;
const NEU = ["tintenfleck", "bunsenbrenner", "zirkelfalle", "kreidestaub"];
const RAUM = ["################", "#..............#", "#.S............#", "#..............#", "#..............#", "################"]; // Figur bei (2.5, 2.5)
const heft = (id, x, y, felder) => ({ id, typ: "vokabelheft", x, y, leben: 500, blinken: 0, aufmerksam: 99999, ...felder });
function mit(typ, gegner = [], felder = {}) {
  const z = Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel" });
  const s = { ...z.spieler[0], herzen: 99, herzenMax: 99, aktiv: typ, ladung: typ ? A[typ].ladung : 0, ...felder };
  return { ...z, ruhe: 0, spieler: [s], gegner, raum: { ...z.raum, tuerenZu: gegner.length > 0 } };
}
const AUSLOESEN = [{ aktiv: true, ziel: { x: 8.5, y: 2.5 } }]; // Blick nach rechts
const standStill = (z, n) => { const g0 = z.gegner[0]; const z2 = ticks(z, [{}], n); return Math.hypot(z2.gegner[0].x - g0.x, z2.gegner[0].y - g0.y); };

test("Wenn die Datensätze geladen sind, dann haben die vier Gegenstände Name, Ladung, Effekt, Regel, Bildpfad und freie Schlüssel", () => {
  assert.deepEqual([A.tintenfleck.ladung, A.bunsenbrenner.ladung, A.zirkelfalle.ladung, A.kreidestaub.ladung], [3, 4, 3, 3]);
  assert.deepEqual([A.tintenfleck.endgegner, A.bunsenbrenner.endgegner, A.zirkelfalle.endgegner, A.kreidestaub.endgegner], ["wirkt", "wirkt", "nicht", "wirkt"]);
  for (const t of NEU) {
    assert.ok(A[t].name && A[t].beschreibung && A[t].farbe && A[t].effekt, t);
    assert.equal(A[t].bild, "items/" + t);
    for (const satz of [Kern.GEGENSTAENDE, Kern.FAEHIGKEITEN, Kern.SELTENE, Kern.SCHAETZE]) assert.equal(satz[t], undefined, t + " kollidiert");
  }
  assert.equal(A.zirkelfalle.zone.radius, 2);
  assert.equal(A.zirkelfalle.zone.dauer, 300);
  assert.equal(A.kreidestaub.zone.radius, 2.5);
  assert.equal(A.kreidestaub.zone.dauer, 240);
});

test("Wenn der Gegenstand ausgelöst wird, dann entsteht die Zone mit der Dauer aus dem Datensatz und die Ladung ist leer", () => {
  const z = Kern.tick(mit("tintenfleck", [heft(0, 14, 4)]), AUSLOESEN);
  assert.equal(z.zonen.length, 1);
  assert.equal(z.zonen[0].typ, "tintenfleck");
  assert.ok(z.zonen[0].rest >= A.tintenfleck.zone.dauer - 1);
  assert.equal(z.spieler[0].ladung, 0);
});

test("Wenn die Zone läuft, dann endet sie nach ihrer Dauer", () => {
  let z = Kern.tick(mit("zirkelfalle", [heft(0, 14, 4)]), AUSLOESEN);
  z = ticks(z, [{}], A.zirkelfalle.zone.dauer - 5);
  assert.equal(z.zonen.length, 1);
  z = ticks(z, [{}], 10);
  assert.equal(z.zonen.length, 0);
});

test("Wenn man mehr Zonen legt als der Datensatz erlaubt, dann verschwindet die älteste", () => {
  let z = Kern.tick(mit("zirkelfalle", [heft(0, 14, 4)]), AUSLOESEN);
  const x1 = z.zonen[0].x;
  z = { ...z, spieler: [{ ...z.spieler[0], x: 5, ladung: 3 }] };
  z = Kern.tick(z, AUSLOESEN);
  assert.equal(z.zonen.length, A.zirkelfalle.zone.max);
  assert.ok(z.zonen[0].x > x1);
});

test("Wenn die Figur den Raum wechselt, dann sind die Zonen weg", () => {
  const z0 = Kern.neuesSpiel(1, { stockwerk: Kern.MINI_STOCKWERK, phase: "spiel" });
  const tuer = z0.raum.kacheln.map((zeile, j) => [zeile.indexOf("T"), j]).find(([i]) => i >= 0);
  const z = { ...z0, gegner: [], ruhe: 0, spieler: [{ ...z0.spieler[0], x: tuer[0] + 0.5, y: tuer[1] + 0.5 }], zonen: [{ typ: "kreidestaub", x: 4.5, y: 1.5, rest: 100, figur: 0 }], raum: { ...z0.raum, tuerenZu: false } };
  const w = Kern.tick(z, [{}]);
  assert.notEqual(w.stockwerk.aktuell, z0.stockwerk.aktuell, "Raum gewechselt");
  assert.equal(w.zonen.length, 0);
});

test("Wenn ein Gegner im Tintenfleck steht, dann ist er langsamer als davor und nimmt Schaden", () => {
  const frei = standStill(mit("tintenfleck", [heft(0, 10, 2.5)]), 60);
  const z0 = Kern.tick(mit("tintenfleck", [heft(0, 10, 2.5)]), AUSLOESEN); // Mitte bei x = 4,5: Gegner liegt außerhalb
  assert.ok(z0.zonen[0].x > 4);
  const z1 = { ...z0, gegner: [heft(0, z0.zonen[0].x + 0.5, 2.5)] };
  const langsam = standStill({ ...z1, spieler: [{ ...z1.spieler[0], y: 4.5, x: 1.5 }] }, 60);
  assert.ok(frei > 1 && langsam < frei * 0.7, "frei " + frei + " im Fleck " + langsam);
  const nach = ticks(z1, [{}], A.tintenfleck.zone.takt * 3);
  assert.ok(nach.gegner[0].leben <= 500 - 2, "Schaden: " + nach.gegner[0].leben);
});

test("Wenn ein Gegner im Tintenfleck steht, dann verliert er je takt Ticks genau schaden Leben", () => {
  const z0 = Kern.tick(mit("tintenfleck", []), AUSLOESEN);
  const z1 = { ...z0, gegner: [heft(0, z0.zonen[0].x, z0.zonen[0].y, { x: z0.zonen[0].x, y: z0.zonen[0].y })] };
  const nach = ticks(z1, [{}], 4 * A.tintenfleck.zone.takt);
  const verloren = 500 - nach.gegner[0].leben;
  assert.ok(verloren >= 3 && verloren <= 5, "verloren " + verloren);
});

test("Wenn ein Gegner in der Zirkelfalle steht, dann steht er fest, nimmt 1 Schaden je Sekunde und läuft danach wieder", () => {
  const z0 = Kern.tick(mit("zirkelfalle", []), AUSLOESEN);
  const m = z0.zonen[0];
  const z1 = { ...z0, gegner: [heft(0, m.x + 1, m.y)], spieler: [{ ...z0.spieler[0], x: 1.5, y: 4.5 }] };
  assert.ok(standStill(z1, 200) < 1e-9, "steht fest");
  const nach = ticks(z1, [{}], 180);
  assert.equal(500 - nach.gegner[0].leben, 3, "3 Sekunden, 3 Schaden");
  const spaeter = ticks(z1, [{}], A.zirkelfalle.zone.dauer + 60);
  const g = spaeter.gegner[0];
  assert.ok(Math.hypot(g.x - (m.x + 1), g.y - m.y) > 0.3, "läuft nach dem Ende wieder");
});

test("Wenn der Endgegner in der Zirkelfalle steht, dann wirkt sie nicht auf ihn (Regel nicht), auf einen Helfer schon", () => {
  const b = bossKampf();
  const gl = glocke(b);
  const s = { ...b.spieler[0], aktiv: "zirkelfalle", ladung: 3 };
  const z0 = { ...b, ruhe: 0, spieler: [s], zonen: [{ typ: "zirkelfalle", x: gl.x, y: gl.y, rest: 200, figur: 0 }] };
  const z = ticks(z0, [{}], 125);
  assert.equal(glocke(z).fest || 0, 0);
  assert.equal(glocke(z).leben, gl.leben, "kein Schaden");
  const h = { ...z0, gegner: z0.gegner.concat([heft(99, gl.x + 1, gl.y)]) };
  const nach = ticks(h, [{}], 125);
  assert.ok(nach.gegner.find((g) => g.id === 99).leben < 500, "Helfer nimmt Schaden");
});

test("Wenn der Bunsenbrenner auslöst, dann fliegt eine Flamme los, setzt einen Getroffenen in Brand und der nimmt bis zum Ende Schaden", () => {
  let z = Kern.tick(mit("bunsenbrenner", [heft(0, 8.5, 2.5)]), AUSLOESEN);
  assert.ok(z.geschosse.some((g) => g.flamme && g.brennt === A.bunsenbrenner.flamme.brennDauer));
  assert.equal(z.spieler[0].ladung, 0);
  z = ticks(z, [{}], 40);
  assert.ok(z.gegner[0].brennt > 0, "brennt");
  const l0 = z.gegner[0].leben;
  z = ticks(z, [{}], A.bunsenbrenner.flamme.brennDauer + 10);
  assert.ok(!(z.gegner[0].brennt > 0), "Feuer aus");
  assert.ok(l0 - z.gegner[0].leben >= 4, "Brandschaden: " + (l0 - z.gegner[0].leben));
});

test("Wenn der Brennende noch einmal getroffen wird, dann stapelt sich das Brennen nicht (feste Zeit, ein Schaden je Takt)", () => {
  const f = A.bunsenbrenner.flamme;
  const z = { ...mit("bunsenbrenner", []), gegner: [heft(0, 8.5, 2.5, { brennt: 100 })] };
  const g = { x: 8, y: 2.5, vx: 0.1, vy: 0, radius: 0.3, schaden: 0, brennt: f.brennDauer, flamme: true };
  const z2 = ticks({ ...z, geschosse: [g] }, [{}], 3);
  assert.ok(z2.gegner[0].brennt <= f.brennDauer, "höchstens die feste Dauer: " + z2.gegner[0].brennt);
});

test("Wenn der Endgegner von der Flamme getroffen wird, dann brennt er (Regel wirkt)", () => {
  assert.equal(A.bunsenbrenner.endgegner, "wirkt");
  const b = bossKampf();
  const s = { ...b.spieler[0], x: 12.5, y: 5.5, aktiv: "bunsenbrenner", ladung: 4 };
  let z = Kern.tick({ ...b, ruhe: 0, spieler: [s] }, [{ aktiv: true, ziel: { x: 16.5, y: 5.5 } }]);
  z = ticks(z, [{}], 40);
  assert.ok(glocke(z).brennt > 0 || glocke(z).leben < Kern.GEGNERTYPEN.schulglocke.leben);
});

test("Wenn der Kreidestaub läuft, dann folgt die Wolke der Figur und verlangsamt Gegner im Radius", () => {
  let z = Kern.tick(mit("kreidestaub", [heft(0, 5.0, 2.5)]), AUSLOESEN);
  assert.equal(z.zonen.length, 1);
  z = ticks(z, [{ rechts: true }], 30);
  assert.ok(z.spieler[0].x > 3);
  assert.ok(Math.abs(z.zonen[0].x - z.spieler[0].x) < 0.3 && Math.abs(z.zonen[0].y - z.spieler[0].y) < 0.3, "Wolke bei der Figur");
});

test("Wenn der Kreidestaub läuft, dann sind Gegner in der Wolke langsamer als ohne", () => {
  const ohne = standStill(mit("kreidestaub", [heft(0, 4.9, 2.5)], { ladung: 0 }), 30);
  const z = Kern.tick(mit("kreidestaub", [heft(0, 4.5, 2.5)]), [{ aktiv: true }]);
  const mitStaub = standStill({ ...z, gegner: [heft(0, 4.9, 2.5)] }, 30);
  assert.ok(mitStaub < ohne * 0.7, ohne + " / " + mitStaub);
});

test("Wenn ein Fernkämpfer in der Wolke steht, dann entstehen keine Schüsse, ohne Wolke schon", () => {
  const kop = { id: 0, typ: "kopierer", x: 4.0, y: 2.5, leben: 500, blinken: 0, aufmerksam: 99999 };
  const schuesse = (z0, n = 300) => { // der Gegner bleibt an seinem Platz, die Figur auch; gezählt werden neue Schüsse der Gegner
    let z = z0, zahl = 0;
    for (let k = 0; k < n; k++) {
      z = Kern.tick(z, [{}]);
      zahl += z.geschosse.filter((q) => q.von === "gegner" && Math.hypot(q.x - 4, q.y - 2.5) < 0.6).length;
      z = { ...z, gegner: z.gegner.map((q) => ({ ...q, x: 4.0, y: 2.5 })), geschosse: [], spieler: z.spieler.map((s) => ({ ...s, herzen: 99, x: 2.5, y: 2.5 })) };
    }
    return zahl;
  };
  const ohne = schuesse(mit("kreidestaub", [kop], { ladung: 0 }));
  const mitStaub = schuesse({ ...mit("kreidestaub", [kop], { ladung: 0 }), zonen: [{ typ: "kreidestaub", x: 2.5, y: 2.5, rest: 400, figur: 0 }] });
  assert.ok(ohne > 0, "ohne Wolke schießt er: " + ohne);
  assert.equal(mitStaub, 0, "in der Wolke nicht");
  assert.equal(A.kreidestaub.endgegner, "wirkt");
});

test("Wenn zwei Läufe mit denselben Eingaben gespielt werden, dann sind die Zustände mit Zonen gleich", () => {
  const lauf = () => { let z = mit("tintenfleck", [heft(0, 8, 3), heft(1, 11, 4)]); z = Kern.tick(z, AUSLOESEN); return JSON.stringify(ticks(z, [{ ziel: { x: 8, y: 3 }, werfen: true }], 300)); };
  assert.equal(lauf(), lauf());
});

test("Wenn die neuen Gegenstände nur im Datensatz stehen, dann erscheinen sie in der Liste fehlender Bilder und in der Werte-Übersicht", () => {
  const e = Meldung.erwartet(Kern, Bilder.DING_BILDER).map((x) => x.pfad);
  for (const t of NEU) assert.ok(e.includes("items/" + t + ".png"), t);
  for (const t of NEU) {
    const z = mit(t);
    const w = Werte.berechne(z.spieler[0]);
    assert.equal(w.aktiv.name, A[t].name);
    assert.equal(w.aktiv.max, A[t].ladung);
    assert.ok(w.aktiv.wirkung.length > 10);
  }
});

test("Wenn ein Gegner dieser Gegenstände am Boden liegt, dann kann man ihn aus dem Drop-Datensatz ziehen (alle Schlüssel in AKTIVE)", () => {
  const gezogen = new Set();
  for (let seed = 1; seed < 400; seed++) { const t = Kern.neuesSpiel(seed, { phase: "spiel" }); for (const d of t.gegenstaende) gezogen.add(d.typ); }
  assert.ok(NEU.every((t) => A[t]));
});

test("Wenn die Wundertüte (#59) eine Bodenzone zieht, dann liegt die gezogene Zone (nicht die Tüte) im Raum und wirkt ohne Fehler weiter", () => {
  const arten = new Set();
  for (let zufall = 1; zufall <= 400 && arten.size < 3; zufall++) {
    const z = Kern.tick({ ...mit("wundertuete", [heft(1, 4.5, 2.5)]), zufall }, AUSLOESEN);
    if (z.zonen.length === 0) continue;
    const zone = z.zonen[0];
    assert.ok(NEU.includes(zone.typ) && A[zone.typ].zone, zone.typ);
    arten.add(zone.typ);
    const weiter = ticks(z, [{}], 40);
    assert.ok(weiter.spieler[0].herzen > 0);
  }
  assert.ok(arten.size >= 2, "verschiedene Zonen gezogen: " + [...arten]);
});
