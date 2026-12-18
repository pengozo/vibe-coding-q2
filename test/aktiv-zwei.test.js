// #60 Aktive Gegenstände II: Tintenstrahl, Tafelmagnet, Kühlakku, Strafarbeit, Versteckspiel.
// Nahtstelle: Kern.tick (Zustand + Eingabe gibt neuen Zustand), Datensatz Kern.AKTIVE; dazu Meldung.erwartet und Werte.berechne.
const { test, assert, Kern, ticks, bossKampf, glocke } = require("./hilfen.js");
const Werte = require("../js/werte.js");
const Meldung = require("../js/meldung.js");
const Bilder = require("../js/bilder.js");

const A = Kern.AKTIVE;
const NEU = ["tintenstrahl", "tafelmagnet", "kuehlakku", "strafarbeit", "versteckspiel"];
const RAUM = ["################", "#..............#", "#.S............#", "#..............#", "#..............#", "################"]; // Figur bei (2.5, 2.5)
const heft = (id, x, y, felder) => ({ id, typ: "vokabelheft", x, y, leben: 500, blinken: 0, aufmerksam: 99999, ...felder });
function mit(typ, gegner = [], felder = {}) {
  const z = Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel" });
  const s = { ...z.spieler[0], herzen: 99, herzenMax: 99, aktiv: typ, ladung: typ ? A[typ].ladung : 0, ...felder };
  return { ...z, ruhe: 0, spieler: [s], gegner, raum: { ...z.raum, tuerenZu: gegner.length > 0 } };
}
const AUSLOESEN = [{ aktiv: true, ziel: { x: 8.5, y: 2.5 } }]; // Blick nach rechts
const abst = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const imBoss = (typ, felder = {}) => {
  const b = bossKampf();
  const s = { ...b.spieler[0], x: 12.5, y: 5.5, aktiv: typ, ladung: A[typ].ladung, ...felder };
  return { ...b, ruhe: 0, spieler: [s] };
};
const BOSS_ZIEL = [{ aktiv: true, ziel: { x: 16.5, y: 5.5 } }];

test("Wenn die Datensätze geladen sind, dann haben die fünf Gegenstände Name, Ladung, Effekt, Regel, Bildpfad und freie Schlüssel", () => {
  assert.deepEqual(NEU.map((t) => A[t].ladung), [3, 3, 3, 3, 3]);
  assert.deepEqual(NEU.map((t) => A[t].endgegner), ["wirkt", "nicht", "wirkt", "nicht", "gesperrt"]);
  for (const t of NEU) {
    assert.ok(A[t].name && A[t].beschreibung && A[t].farbe && A[t].effekt, t);
    assert.equal(A[t].bild, "items/" + t);
    for (const satz of [Kern.GEGENSTAENDE, Kern.FAEHIGKEITEN, Kern.SELTENE, Kern.SCHAETZE]) assert.equal(satz[t], undefined, t + " kollidiert");
  }
  assert.deepEqual([A.tintenstrahl.strahl.schaden, A.tintenstrahl.strahl.dauer], [12, 42]); // 0,7 s bei 60 Ticks
  assert.deepEqual([A.tafelmagnet.magnet.radius, A.tafelmagnet.magnet.dauer, A.tafelmagnet.magnet.abstand], [6, 120, 3]);
  assert.deepEqual([A.kuehlakku.kuehl.radius, A.kuehlakku.kuehl.dauer, A.kuehlakku.kuehl.faktor, A.kuehlakku.kuehl.boss.dauer, A.kuehlakku.kuehl.boss.faktor], [3, 150, 2, 60, 1.5]);
  assert.equal(A.versteckspiel.versteck.dauer, 240);
});

test("Wenn der Tintenstrahl ausgelöst wird, dann trifft er alle Gegner auf der Linie genau einmal und die daneben nicht", () => {
  const z0 = mit("tintenstrahl", [heft(0, 5.5, 2.5), heft(1, 9.5, 2.5), heft(2, 7.5, 4.5)]);
  let z = Kern.tick(z0, AUSLOESEN);
  assert.equal(z.spieler[0].ladung, 0);
  assert.equal(z.strahlen.length, 1);
  z = ticks(z, [{}], A.tintenstrahl.strahl.dauer + 3);
  assert.equal(z.strahlen.length, 0, "Strahl endet");
  const verlust = (id) => 500 - z.gegner.find((g) => g.id === id).leben;
  assert.equal(verlust(0), 12, "genau einmal 12");
  assert.equal(verlust(1), 12);
  assert.equal(verlust(2), 0, "neben der Linie");
});

test("Wenn eine Wand im Weg ist, dann endet der Strahl dort", () => {
  const z = Kern.tick(mit("tintenstrahl", [heft(0, 5.5, 2.5)]), [{ aktiv: true, ziel: { x: 8.5, y: 2.5 } }]);
  assert.ok(z.strahlen[0].ex < 15, "vor der Wand bei x = 15: " + z.strahlen[0].ex);
});

test("Wenn der Tintenstrahl auf den Endgegner trifft, dann nimmt er 12 Schaden (Regel wirkt)", () => {
  const z0 = imBoss("tintenstrahl");
  const l0 = glocke(z0).leben;
  const z = ticks(Kern.tick(z0, [{ aktiv: true, ziel: { x: glocke(z0).x, y: glocke(z0).y } }]), [{}], 50);
  assert.ok(l0 - glocke(z).leben >= 12, "Schaden " + (l0 - glocke(z).leben));
});

test("Wenn der Tafelmagnet ausgelöst wird, dann ziehen sich Gegner im Radius zum Punkt 3 Kacheln vor der Figur, ferne nicht", () => {
  const z0 = mit("tafelmagnet", [heft(0, 7.5, 4.5), heft(1, 7.5, 1.5), heft(2, 14.5, 4.5)]);
  const ziel = { x: 5.5, y: 2.5 };
  let z = Kern.tick(z0, AUSLOESEN);
  assert.ok(z.gegner[0].zug && z.gegner[1].zug, "gezogen");
  assert.ok(!z.gegner[2].zug, "außerhalb Radius 6");
  z = ticks(z, [{}], 80);
  assert.ok(abst(z.gegner[0], ziel) < 1, "Gegner 0 beim Punkt: " + abst(z.gegner[0], ziel));
  assert.ok(abst(z.gegner[1], ziel) < 1);
  z = ticks(z, [{}], 60);
  assert.ok(!z.gegner[0].zug, "nach 2 s vorbei");
});

test("Wenn eine Wand zwischen Gegner und Punkt liegt, dann blockiert sie den Zug", () => {
  const raum = ["################", "#......#.......#", "#.S....#.......#", "#......#.......#", "#......#.......#", "################"];
  const z0 = { ...mit("tafelmagnet", [heft(0, 9.5, 2.5)]), raum: { ...mit("tafelmagnet").raum, kacheln: raum, tuerenZu: true } };
  const z = ticks(Kern.tick(z0, AUSLOESEN), [{}], 100);
  assert.ok(z.gegner[0].x > 7, "hinter der Wand geblieben: " + z.gegner[0].x);
});

test("Wenn der Tafelmagnet im Endgegner-Raum ausgelöst wird, dann zieht er die Helfer, aber nicht den Endgegner", () => {
  const z0 = imBoss("tafelmagnet");
  const gl = glocke(z0);
  const h = { ...z0, gegner: z0.gegner.concat([heft(99, 14.5, 5.5)]) };
  const z = Kern.tick(h, BOSS_ZIEL);
  assert.ok(!glocke(z).zug, "Endgegner nicht");
  assert.ok(z.gegner.find((g) => g.id === 99).zug, "Helfer ja");
  assert.ok(gl);
});

test("Wenn der Kühlakku ausgelöst wird, dann steht ein getroffener Gegner still und nimmt doppelten Schaden, bis der Zähler abläuft", () => {
  const z0 = mit("kuehlakku", [heft(0, 4.5, 2.5), heft(1, 12.5, 4.5)]);
  let z = Kern.tick(z0, AUSLOESEN);
  assert.ok(z.gegner[0].gefroren >= A.kuehlakku.kuehl.dauer - 1, "gefroren " + z.gegner[0].gefroren);
  assert.ok(!(z.gegner[1].gefroren > 0), "außerhalb Radius 3");
  const p = { x: z.gegner[0].x, y: z.gegner[0].y };
  z = ticks(z, [{}], 100);
  assert.deepEqual({ x: z.gegner[0].x, y: z.gegner[0].y }, p, "steht still");
  // doppelter Schaden: ein Flieger macht 2 Mal so viel
  const schuss = { x: p.x - 0.3, y: p.y, vx: 0.1, vy: 0, radius: 0.3, schaden: 3 };
  const z1 = ticks({ ...z, geschosse: [schuss] }, [{}], 3);
  assert.equal(z.gegner[0].leben - z1.gegner[0].leben, 6, "3 mal 2");
  const z2 = ticks(z, [{}], 70);
  assert.ok(!(z2.gegner[0].gefroren > 0), "aufgetaut");
  const z3 = ticks({ ...z2, geschosse: [{ ...schuss, x: z2.gegner[0].x - 0.3, y: z2.gegner[0].y }] }, [{}], 3);
  assert.equal(z2.gegner[0].leben - z3.gegner[0].leben, 3, "wieder normal");
});

test("Wenn der Kühlakku den Endgegner trifft, dann nur 1 s lang und mit Schaden mal 1,5", () => {
  const z0 = imBoss("kuehlakku");
  const gl = glocke(z0);
  const z = Kern.tick({ ...z0, spieler: [{ ...z0.spieler[0], x: gl.x - 2, y: gl.y }] }, [{ aktiv: true, ziel: { x: gl.x, y: gl.y } }]);
  assert.ok(glocke(z).gefroren >= 59, "gefroren " + glocke(z).gefroren);
  assert.equal(glocke(z).frost, 1.5);
  const h = { ...z, gegner: z.gegner.map((g) => (g.typ === "schulglocke" ? { ...g, schutz: 0 } : g)) };
  const l0 = glocke(h).leben;
  const z1 = ticks({ ...h, geschosse: [{ x: glocke(h).x - 0.4, y: glocke(h).y, vx: 0.1, vy: 0, radius: 0.3, schaden: 4 }] }, [{}], 4);
  assert.ok(l0 - glocke(z1).leben >= 6 - 0.001 || glocke(z1).schutz > 0, "Schaden x1,5 (oder Schutz)");
});

test("Wenn die Strafarbeit ausgelöst wird, dann laufen Gegner im Umkreis von der Figur weg und ferne nicht", () => {
  const z0 = mit("strafarbeit", [heft(0, 4.5, 2.5), heft(1, 14.5, 4.5)]);
  let z = Kern.tick(z0, AUSLOESEN);
  assert.ok(z.gegner[0].flieht > 0 && !(z.gegner[1].flieht > 0));
  const d0 = abst(z.gegner[0], z.spieler[0]);
  z = ticks({ ...z, spieler: [{ ...z.spieler[0], x: 2.5, y: 2.5 }] }, [{}], 60);
  assert.ok(abst(z.gegner[0], { x: 2.5, y: 2.5 }) > d0 + 1.5, "weiter weg");
  assert.equal(z.spieler[0].herzen, 99, "greift nicht an");
  z = ticks(z, [{}], 80);
  assert.ok(!(z.gegner[0].flieht > 0), "vorbei");
});

test("Wenn die Strafarbeit im Endgegner-Raum ausgelöst wird, dann flieht der Endgegner nicht, aber die Helfer", () => {
  const z0 = imBoss("strafarbeit");
  const h = { ...z0, gegner: z0.gegner.concat([heft(99, 13.5, 5.5)]) };
  const z = Kern.tick(h, BOSS_ZIEL);
  assert.ok(!(glocke(z).flieht > 0));
  assert.ok(z.gegner.find((g) => g.id === 99).flieht > 0);
});

test("Wenn das Versteckspiel läuft, dann laufen Gegner wirr (Kern-Zufall), die Figur ist langsamer, und ein Wurf beendet es", () => {
  const z0 = mit("versteckspiel", [heft(0, 8.5, 2.5), heft(1, 9.5, 4.5)]);
  let z = Kern.tick(z0, AUSLOESEN);
  assert.ok(z.spieler[0].versteck > 0);
  z = ticks(z, [{}], 2);
  assert.ok(z.gegner.every((g) => g.wirr), "wirre Richtung");
  const start = { x: z.gegner[0].x, y: z.gegner[0].y };
  z = ticks(z, [{}], 30);
  assert.ok(abst(start, z.gegner[0]) > 0.3, "bewegt sich ohne Ziel");
  // Tempo der Figur
  const frei = Kern.tick({ ...z0, gegner: [] }, [{ rechts: true }]).spieler[0].x - 2.5;
  const lahm = Kern.tick({ ...z, gegner: [], spieler: [{ ...z.spieler[0], x: 2.5, y: 2.5 }] }, [{ rechts: true }]).spieler[0].x - 2.5;
  assert.ok(Math.abs(lahm / frei - A.versteckspiel.versteck.tempoFaktor) < 0.01, "langsamer: " + lahm / frei);
  // ein Wurf beendet es
  const w = Kern.tick(z, [{ werfen: true, ziel: { x: 8, y: 2.5 } }]);
  assert.equal(w.spieler[0].versteck, 0);
  const danach = ticks(w, [{}], 2);
  assert.ok(danach.gegner.every((g) => !g.wirr), "Gegner haben das Ziel wieder");
});

test("Wenn das Versteckspiel von selbst abläuft, dann enden auch die wirren Wege", () => {
  let z = Kern.tick(mit("versteckspiel", [heft(0, 8.5, 2.5)]), AUSLOESEN);
  z = ticks(z, [{}], A.versteckspiel.versteck.dauer + 5);
  assert.equal(z.spieler[0].versteck, 0);
  assert.ok(!z.gegner[0].wirr);
});

test("Wenn im Endgegner-Raum das Versteckspiel gedrückt wird, dann bleibt die Ladung und es gibt ein Signal", () => {
  const z = Kern.tick(imBoss("versteckspiel"), BOSS_ZIEL);
  assert.equal(z.spieler[0].ladung, A.versteckspiel.ladung);
  assert.ok(z.spieler[0].signal > 0);
  assert.ok(!(z.spieler[0].versteck > 0));
});

test("Wenn die Wundertüte (#59) einen der neuen Effekte zieht, dann läuft er mit seiner eigenen Regel ohne Fehler", () => {
  const arten = new Set();
  for (let zufall = 1; zufall <= 600 && arten.size < 5; zufall++) {
    const z = Kern.tick({ ...mit("wundertuete", [heft(1, 4.5, 2.5)]), zufall }, AUSLOESEN);
    if (z.strahlen.length) arten.add("strahl");
    if (z.gegner[0].zug) arten.add("zug");
    if (z.gegner[0].gefroren > 0) arten.add("frost");
    if (z.gegner[0].flieht > 0) arten.add("flucht");
    if (z.spieler[0].versteck > 0) arten.add("versteck");
    ticks(z, [{}], 5);
  }
  assert.equal(arten.size, 5, [...arten].join());
});

test("Wenn zwei Läufe mit denselben Eingaben gespielt werden, dann sind die Zustände mit allen neuen Effekten gleich", () => {
  const lauf = (typ) => { let z = mit(typ, [heft(0, 6, 2.5), heft(1, 8, 4)]); z = Kern.tick(z, AUSLOESEN); return JSON.stringify(ticks(z, [{ ziel: { x: 8, y: 3 }, werfen: false }], 200)); };
  for (const t of NEU) assert.equal(lauf(t), lauf(t), t);
});

test("Wenn die neuen Gegenstände nur im Datensatz stehen, dann erscheinen sie in der Liste fehlender Bilder und in der Werte-Übersicht", () => {
  const e = Meldung.erwartet(Kern, Bilder.DING_BILDER).map((x) => x.pfad);
  for (const t of NEU) assert.ok(e.includes("items/" + t + ".png"), t);
  for (const t of NEU) {
    const w = Werte.berechne(mit(t).spieler[0]);
    assert.equal(w.aktiv.name, A[t].name);
    assert.equal(w.aktiv.max, A[t].ladung);
    assert.ok(w.aktiv.werte.length > 3, t + " zeigt Werte");
  }
  const w = (t) => Werte.berechne(mit(t).spieler[0]).aktiv.werte;
  assert.match(w("tintenstrahl"), /12 Schaden/);
  assert.match(w("tafelmagnet"), /Radius 6/);
  assert.match(w("kuehlakku"), /Schaden x2/);
});
