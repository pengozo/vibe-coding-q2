// #62 Rollen-Gegenstände: Rempel-Rolle, Knappe Sache, Gleitsocken, Pult kippen, Flurrennen.
// Nahtstelle: Kern.tick (Zustand + Eingabe gibt neuen Zustand), Datensätze Kern.SCHAETZE / FAEHIGKEITEN / AKTIVE.
const { test, assert, Kern, ticks, glocke } = require("./hilfen.js");
const Werte = require("../js/werte.js");
const Meldung = require("../js/meldung.js");
const Bilder = require("../js/bilder.js");

const A = Kern.AKTIVE, S = Kern.SCHAETZE, F = Kern.FAEHIGKEITEN, R = Kern.ROLLE;
const ID = ["rempelRolle", "knappeSache", "gleitsocken", "pultKippen", "flurrennen"];
const RAUM = ["################", "#..............#", "#.S............#", "#..............#", "#..............#", "################"]; // Figur bei (2.5, 2.5)
const TISCHRAUM = ["################", "#..............#", "#.S..o.........#", "#..............#", "#..............#", "################"]; // Tisch bei (5, 2)
const heft = (id, x, y, felder) => ({ id, typ: "vokabelheft", x, y, leben: 500, blinken: 0, aufmerksam: 99999, ...felder });
function mit(gegner = [], felder = {}, raum = RAUM) {
  const z = Kern.neuesSpiel(1, { raum, phase: "spiel" });
  const s = { ...z.spieler[0], herzen: 99, herzenMax: 99, ...felder };
  return { ...z, ruhe: 0, spieler: [s], gegner, raum: { ...z.raum, tuerenZu: gegner.length > 0 } };
}
const ROLLE_RECHTS = [{ rolle: true, rechts: true }];
const FLURRENNEN = [{ aktiv: true, ziel: { x: 12.5, y: 2.5 } }]; // Blick nach rechts
const nahe = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);
const leben = (z, id) => z.gegner.find((g) => g.id === id).leben;
const glockeMit = (x, y) => ({ id: 9, typ: "schulglocke", x, y, leben: 5000, lebenMax: 5000, blinken: 0, aufmerksam: 99999, phase: Object.keys(Kern.GEGNERTYPEN.schulglocke.phasen)[0], phaseTicks: 0, schutz: 0 });
const feind = (x) => ({ x, y: 2.5, vx: 0, vy: 0, radius: 0.15, schaden: 1, von: "gegner" });

test("Wenn die Datensätze geladen sind, dann haben die fünf Items Name, Text, Bildpfad items/<id> und freie Schlüssel", () => {
  const alle = [Kern.GEGENSTAENDE, F, A, Kern.SELTENE, S];
  for (const id of ID) {
    assert.equal(alle.filter((t) => t[id]).length, 1, id + " in genau einem Datensatz");
    const d = alle.find((t) => t[id])[id];
    assert.ok(d.name && d.beschreibung && d.farbe, id);
    assert.equal(d.bild, "items/" + id);
  }
  assert.equal(A.flurrennen.ladung, 2);
  assert.equal(A.flurrennen.endgegner, "wirkt");
  assert.equal(A.flurrennen.dauer, 60);
  assert.equal(A.flurrennen.tempoFaktor, 3);
  assert.equal(A.flurrennen.schaden, 2);
  assert.equal(F.knappeSache.parameter.ladung, 1);
  assert.equal(S.rempelRolle.parameter.schaden, 2);
});

test("Wenn die Liste fehlender Assets gebildet wird, dann stehen alle fünf Items mit grafik/items/<id>.png darin", () => {
  const liste = Meldung.erwartet(Kern, Bilder.DING_BILDER).map((e) => e.pfad);
  for (const id of ID) assert.ok(liste.includes("items/" + id + ".png"), id);
});

test("Wenn die Figur die Rempel-Rolle hat und rollend einen Gegner berührt, dann nimmt er einmal je Rolle Schaden und die Figur bleibt unverwundbar", () => {
  let z = mit([heft(7, 4.5, 2.5)], { rempel: 1 });
  const vorher = z.spieler[0].herzen;
  for (let t = 0; t < R.ticks + 2; t++) {
    z = Kern.tick(z, t === 0 ? ROLLE_RECHTS : [{}]);
    if (z.spieler[0].rolle > 0) assert.equal(z.spieler[0].herzen, vorher, "während der Rolle kein Treffer");
  }
  assert.equal(leben(z, 7), 500 - S.rempelRolle.parameter.schaden, "genau einmal Schaden");
  // eine zweite Rolle (nach der Abklingzeit) schadet wieder
  z = ticks(z, [{}], R.abklingzeit + 2);
  z = { ...z, gegner: z.gegner.map((g) => ({ ...g, x: z.spieler[0].x + 1.5, y: z.spieler[0].y })) };
  z = ticks(Kern.tick(z, ROLLE_RECHTS), [{}], R.ticks);
  assert.equal(leben(z, 7), 500 - 2 * S.rempelRolle.parameter.schaden);
});

test("Wenn die Figur die Rempel-Rolle nicht hat, dann schadet die Rolle dem Gegner nicht", () => {
  let z = mit([heft(7, 4.5, 2.5)]);
  z = ticks(Kern.tick(z, ROLLE_RECHTS), [{}], R.ticks);
  assert.equal(leben(z, 7), 500);
});

test("Wenn die Figur rollend einen Endgegner berührt, dann nimmt er Schaden von der Rempel-Rolle (Regel: wirkt)", () => {
  let z = mit([glockeMit(4.5, 2.5)], { rempel: 1 });
  z = ticks(Kern.tick(z, ROLLE_RECHTS), [{}], 12);
  assert.ok(glocke(z).leben <= 5000 - S.rempelRolle.parameter.schaden);
});

test("Wenn die Figur rollend durch ein gegnerisches Geschoss rollt (Knappe Sache), dann steigt die Ladung um 1, höchstens einmal je Rolle", () => {
  let z = { ...mit([heft(1, 14, 4)], { knappe: 1, aktiv: "gong", ladung: 0 }), geschosse: [feind(3.2), feind(3.6)] };
  z = ticks(Kern.tick(z, ROLLE_RECHTS), [{}], R.ticks);
  assert.equal(z.spieler[0].ladung, 1, "um 1, nicht um 2");
  assert.equal(z.spieler[0].herzen, 99, "das Geschoss traf nicht");
  // ohne Knappe Sache oder ohne aktiven Gegenstand passiert nichts
  const ohne = ticks(Kern.tick({ ...mit([heft(1, 14, 4)], { aktiv: "gong", ladung: 0 }), geschosse: [feind(3.2)] }, ROLLE_RECHTS), [{}], R.ticks);
  assert.equal(ohne.spieler[0].ladung, 0);
  const keiner = ticks(Kern.tick({ ...mit([heft(1, 14, 4)], { knappe: 1 }), geschosse: [feind(3.2)] }, ROLLE_RECHTS), [{}], R.ticks);
  assert.equal(keiner.spieler[0].aktiv, null);
  assert.equal(keiner.spieler[0].ladung, 0);
  // nie über die Ladung des Gegenstands
  const voll = ticks(Kern.tick({ ...mit([heft(1, 14, 4)], { knappe: 1, aktiv: "gong", ladung: A.gong.ladung }), geschosse: [feind(3.2)] }, ROLLE_RECHTS), [{}], R.ticks);
  assert.equal(voll.spieler[0].ladung, A.gong.ladung);
});

test("Wenn ein eigenes Geschoss die rollende Figur berührt, dann lädt Knappe Sache nicht", () => {
  const z = { ...mit([heft(1, 14, 4)], { knappe: 1, aktiv: "gong", ladung: 0 }), geschosse: [{ x: 3.2, y: 2.5, vx: 0, vy: 0, radius: 0.15, schaden: 1 }] };
  assert.equal(ticks(Kern.tick(z, ROLLE_RECHTS), [{}], R.ticks).spieler[0].ladung, 0);
});

test("Wenn die Gleitsocken da sind, dann sind Weite, Dauer, Unverwundbarkeit und Abklingzeit der Rolle nach dem Datensatz anders", () => {
  const P = S.gleitsocken.parameter;
  const abkling = R.abklingzeit + S.gleitsocken.wirkung.abklingRolle;
  assert.ok(abkling > R.abklingzeit, "längere Abklingzeit");
  let z = mit([heft(1, 14, 4)], { gleit: 1, abklingRolle: abkling });
  z = Kern.tick(z, ROLLE_RECHTS);
  nahe(z.spieler[0].x - 2.5, P.weite / P.ticks);
  z = ticks(z, [{}], P.ticks - 1);
  assert.equal(z.spieler[0].rolle, P.ticks, "letzter Rolltick");
  nahe(z.spieler[0].x, 2.5 + P.weite);
  assert.ok(P.weite > R.weite && P.ticks < R.ticks, "weiter und schneller");
  z = Kern.tick(z, [{}]);
  assert.equal(z.spieler[0].rolle, 0);
  assert.equal(z.spieler[0].rolleWarten, abkling);
  assert.ok(z.spieler[0].unverwundbar >= P.schutz - 1, "danach noch geschützt");
  assert.ok(P.ticks + P.schutz > R.ticks, "insgesamt länger unverwundbar als die normale Rolle");
});

test("Wenn die Gleitsocken aufgehoben sind, dann zeigt die Werte-Übersicht Weite, Schutz und Abklingzeit", () => {
  const z = mit();
  const s0 = z.spieler[0];
  const s1 = { ...s0, gleit: 1, abklingRolle: s0.abklingRolle + S.gleitsocken.wirkung.abklingRolle };
  const w0 = Werte.berechne(s0), w1 = Werte.berechne(s1);
  nahe(w0.rolleWeite, R.weite);
  nahe(w1.rolleWeite, S.gleitsocken.parameter.weite);
  assert.ok(w1.rolleAbkling > w0.rolleAbkling);
  assert.ok(w1.rolleSchutz > 0 && w0.rolleSchutz === 0);
  assert.ok(w1.zuwachs.rolleWeite > 0);
});

test("Wenn die Items aufgehoben sind, dann stehen sie in der Werte-Übersicht, auch das Flurrennen als aktiver Gegenstand", () => {
  const z = mit();
  const w = Werte.berechne({ ...z.spieler[0], gesammelt: { rempelRolle: 1, gleitsocken: 1, pultKippen: 1, knappeSache: 1 } });
  const namen = w.gegenstaende.map((e) => e.name).concat(w.faehigkeiten.map((e) => e.name));
  for (const n of ["Rempel-Rolle", "Gleitsocken", "Pult kippen", "Knappe Sache"]) assert.ok(namen.includes(n), n);
  const aktiv = Werte.berechne({ ...z.spieler[0], aktiv: "flurrennen", ladung: 1 }).aktiv;
  assert.equal(aktiv.name, "Flurrennen");
  assert.match(aktiv.werte, /Sprint/);
});

test("Wenn die Figur rollend auf einen Tisch trifft und Pult kippen hat, dann liegt er als Pult am Boden und blockt Gegner und ihre Geschosse", () => {
  let z = mit([heft(1, 14, 4)], { pult: 1 }, TISCHRAUM);
  z = ticks(Kern.tick(z, ROLLE_RECHTS), [{}], R.ticks);
  assert.equal(z.raum.kacheln[2][5], "q", "gekippt");
  assert.equal(z.raum.kacheln.join("").split("q").length, 2, "nur dieser Tisch");
  // fest für die Figur
  assert.ok(ticks(z, [{ rechts: true }], 60).spieler[0].x < 5, "die Figur kommt nicht durch");
  // das Geschoss eines Gegners verschwindet am Pult
  const g = { x: 8.5, y: 2.5, vx: -0.2, vy: 0, radius: 0.15, schaden: 1, von: "gegner" };
  const nach = ticks({ ...z, spieler: [{ ...z.spieler[0], y: 4.5, unverwundbar: 999 }], geschosse: [g] }, [{}], 20);
  assert.equal(nach.geschosse.length, 0);
  // ein eigener Flieger fliegt darüber
  const e = { x: 3.5, y: 2.5, vx: 0.2, vy: 0, radius: 0.15, schaden: 1 };
  const ueber = ticks({ ...z, spieler: [{ ...z.spieler[0], y: 4.5 }], geschosse: [e] }, [{}], 15);
  assert.ok(ueber.geschosse.length === 1 && ueber.geschosse[0].x > 6.2, "eigener Flieger über dem Pult");
});

test("Wenn ein Gegner ein gekipptes Pult erreicht, dann kommt er nicht hindurch (die Wegfindung sieht es als fest)", () => {
  const SPERRE = ["################", "#.....q........#", "#.S...q........#", "#.....q........#", "#.....q........#", "################"];
  let z = mit([heft(1, 10.5, 2.5)], {}, SPERRE);
  z = { ...z, spieler: [{ ...z.spieler[0], unverwundbar: 99999 }] };
  z = ticks(z, [{}], 300);
  assert.ok(z.gegner[0].x > 6.3, "Gegner bleibt hinter dem Pult: " + z.gegner[0].x);
});

test("Wenn die Figur ohne Pult kippen gegen einen Tisch rollt, dann bleibt der Tisch ein Tisch", () => {
  let z = mit([heft(1, 14, 4)], {}, TISCHRAUM);
  z = ticks(Kern.tick(z, ROLLE_RECHTS), [{}], R.ticks);
  assert.equal(z.raum.kacheln[2][5], "o");
});

test("Wenn ein neues Spiel beginnt, dann gibt es noch kein gekipptes Pult (Hindernis nur bis Raumende)", () => {
  assert.ok(!Kern.neuesSpiel(1, { phase: "spiel" }).raum.kacheln.join("").includes("q"));
});

test("Wenn das Flurrennen ausgelöst wird, dann läuft die Figur 1 s mit dreifachem Tempo in Blickrichtung", () => {
  let z = mit([heft(1, 14, 4)], { aktiv: "flurrennen", ladung: A.flurrennen.ladung });
  const x0 = z.spieler[0].x, tempo = z.spieler[0].tempo;
  z = Kern.tick(z, FLURRENNEN);
  assert.equal(z.spieler[0].ladung, 0);
  assert.equal(z.spieler[0].sprint, A.flurrennen.dauer - 1);
  nahe(z.spieler[0].x - x0, tempo * 3);
  z = ticks(z, [{}], 9); // zehn Ticks gesamt
  nahe(z.spieler[0].x - x0, 10 * tempo * 3);
  assert.equal(z.spieler[0].y, 2.5);
});

test("Wenn das Flurrennen an einer Wand endet, dann stoppt die Figur davor und der Sprint ist vorbei", () => {
  let z = mit([heft(1, 3, 4)], { aktiv: "flurrennen", ladung: A.flurrennen.ladung });
  z = ticks(Kern.tick(z, FLURRENNEN), [{}], 80);
  nahe(z.spieler[0].x, 15 - z.spieler[0].radius);
  assert.equal(z.spieler[0].sprint, 0);
});

test("Wenn das Flurrennen auf einen Tisch oder eine geschlossene Tür trifft, dann stoppt die Figur davor", () => {
  let z = mit([heft(1, 14, 4)], { aktiv: "flurrennen", ladung: A.flurrennen.ladung }, TISCHRAUM);
  z = ticks(Kern.tick(z, FLURRENNEN), [{}], 40);
  nahe(z.spieler[0].x, 5 - z.spieler[0].radius);
  assert.equal(z.spieler[0].sprint, 0);
  const TUER = ["################", "#..............#", "#.S............T", "#..............#", "#..............#", "################"];
  let t = mit([heft(1, 3, 4)], { aktiv: "flurrennen", ladung: A.flurrennen.ladung }, TUER); // ein Gegner lebt: die Tür ist zu
  assert.ok(t.raum.tuerenZu);
  t = ticks(Kern.tick(t, FLURRENNEN), [{}], 80);
  nahe(t.spieler[0].x, 15 - t.spieler[0].radius);
  assert.equal(t.phase, "spiel");
});

test("Wenn die Figur im Flurrennen einen Gegner berührt, dann nimmt er einmal 2 Schaden und wird weggestoßen", () => {
  let z = mit([heft(5, 5.5, 2.5)], { aktiv: "flurrennen", ladung: A.flurrennen.ladung });
  z = Kern.tick(z, FLURRENNEN);
  let rueck = false, maxX = 0;
  for (let t = 0; t < 30; t++) { z = Kern.tick(z, [{}]); if (z.gegner[0].rueckstoss) rueck = true; maxX = Math.max(maxX, z.gegner[0].x); }
  assert.equal(leben(z, 5), 500 - A.flurrennen.schaden, "genau einmal");
  assert.ok(rueck && maxX > 5.5, "Rückstoß");
});

test("Wenn das Flurrennen im Raum mit dem Endgegner ausgelöst wird, dann wirkt es: Schaden, aber kein Rückstoß", () => {
  let z = mit([glockeMit(5.2, 2.5)], { aktiv: "flurrennen", ladung: A.flurrennen.ladung });
  z = Kern.tick(z, FLURRENNEN);
  assert.equal(z.spieler[0].ladung, 0, "nicht gesperrt");
  let rueck = false, schaden = false;
  for (let t = 0; t < 12; t++) { z = Kern.tick(z, [{}]); const g = glocke(z); if (g && g.rueckstoss) rueck = true; if (g && g.leben <= 5000 - A.flurrennen.schaden) schaden = true; }
  assert.ok(schaden, "Schaden");
  assert.ok(!rueck, "kein Rückstoß");
});

test("Wenn das Flurrennen mitten in der Rolle oder ohne volle Ladung gedrückt wird, dann bleibt die Ladung (nur Signal)", () => {
  let z = mit([heft(1, 14, 4)], { aktiv: "flurrennen", ladung: A.flurrennen.ladung });
  z = Kern.tick(z, [{ rolle: true, rechts: true }]);
  const e = Kern.tick(z, FLURRENNEN);
  assert.equal(e.spieler[0].ladung, A.flurrennen.ladung);
  assert.ok(!(e.spieler[0].sprint > 0));
  const leer = Kern.tick(mit([heft(1, 14, 4)], { aktiv: "flurrennen", ladung: 1 }), FLURRENNEN);
  assert.equal(leer.spieler[0].ladung, 1);
  assert.ok(!(leer.spieler[0].sprint > 0));
});

test("Wenn die Rollen-Effekte laufen, dann ist der Zustand JSON und zwei Läufe sind Tick für Tick gleich", () => {
  const lauf = () => {
    let z = mit([heft(1, 9, 2.5), heft(2, 11, 4)], { rempel: 1, pult: 1, gleit: 1, knappe: 1, aktiv: "flurrennen", ladung: 2 }, TISCHRAUM);
    const aus = [];
    for (let t = 0; t < 400; t++) {
      z = Kern.tick(z, [{ rolle: t % 90 === 3, rechts: t % 90 < 40, aktiv: t === 100, ziel: { x: 12.5, y: 2.5 }, werfen: true }]);
      aus.push(JSON.stringify(z));
    }
    return aus;
  };
  assert.deepEqual(lauf(), lauf());
});
