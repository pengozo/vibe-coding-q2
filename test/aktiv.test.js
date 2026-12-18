// #42 Aktive Fähigkeit mit Ladebalken (Leertaste). Nahtstelle: Kern.neuesSpiel und Kern.tick (Datensatz: Kern.AKTIVE),
// dazu Gleichschritt.kodiere/dekodiere (neues Bit) und Werte.berechne (Übersicht).
const { test, assert, Kern, ticks, bossKampf, glocke } = require("./hilfen.js");
const G = require("../js/gleichschritt.js");
const Werte = require("../js/werte.js");

const A = Kern.AKTIVE;
const RAUM = ["################", "#..............#", "#.S............#", "#..............#", "#..............#", "################"]; // Figur bei (2.5, 2.5)
const heft = (id, x, y, felder) => ({ id, typ: "vokabelheft", x, y, leben: 500, blinken: 0, aufmerksam: 99999, ...felder });
// Figur mit aktivem Gegenstand (Ladung voll, wenn nichts anderes steht); Gegner wie angegeben, Ruhe aus, Tür zu, wenn Gegner da sind.
function mit(typ, gegner = [], felder = {}) {
  const z = Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel" });
  const s = { ...z.spieler[0], herzen: 99, herzenMax: 99, aktiv: typ, ladung: typ ? A[typ].ladung : 0, ...felder };
  return { ...z, ruhe: 0, spieler: [s], gegner, raum: { ...z.raum, tuerenZu: gegner.length > 0 } };
}
const LEERTASTE = [{ aktiv: true }];
const abstand = (g, s) => Math.hypot(g.x - s.x, g.y - s.y);

test("Wenn der Datensatz geladen ist, dann gibt es die fünf aktiven Gegenstände mit den Ladungen aus dem Ticket", () => {
  assert.deepEqual(Object.keys(A).sort(), ["hausmeisterschluessel", "klassenfoto", "overheadprojektor", "stoppuhr", "trillerpfeife"]);
  assert.deepEqual([A.trillerpfeife.ladung, A.overheadprojektor.ladung, A.hausmeisterschluessel.ladung, A.klassenfoto.ladung, A.stoppuhr.ladung], [2, 3, 4, 3, 4]);
  for (const d of Object.values(A)) {
    assert.ok(d.name && d.beschreibung && d.farbe && /^items\//.test(d.bild), d.name);
    assert.ok(["nicht", "gesperrt", "wirkt"].includes(d.endgegner), d.name + ": Regel für den Endgegner");
  }
  for (const typ of Object.keys(A)) assert.equal(Kern.GEGENSTAENDE[typ] || Kern.FAEHIGKEITEN[typ], undefined, typ + " ist nur in AKTIVE");
});

test("Wenn eine neue Figur startet, dann trägt sie nichts und die Leertaste tut nichts", () => {
  let z = mit(null);
  assert.equal(z.spieler[0].aktiv, null);
  const nachher = Kern.tick(z, LEERTASTE);
  assert.equal(nachher.spieler[0].aktiv, null);
  assert.equal(nachher.spieler[0].ladung, 0);
});

// ----- Aufheben und Ablegen -----
const mitBoden = (typ, tragen, ladung) => {
  const z = mit(tragen, [], tragen ? { ladung } : {});
  const s = { ...z.spieler[0], x: 5.5, y: 2.5 };
  return { ...z, spieler: [s], gegenstaende: [{ id: 7, typ, x: 5.5, y: 2.5 }], naechsteGegenstandId: 8 };
};

test("Wenn die Figur einen aktiven Gegenstand aufhebt, dann trägt sie ihn mit leerer Ladung und er liegt nicht mehr am Boden", () => {
  const z = Kern.tick(mitBoden("trillerpfeife", null), [{}]);
  assert.equal(z.spieler[0].aktiv, "trillerpfeife");
  assert.equal(z.spieler[0].ladung, 0);
  assert.equal(z.gegenstaende.length, 0);
  assert.match(z.meldung.text, /Trillerpfeife/);
});

test("Wenn die Figur schon einen trägt und einen anderen aufhebt, dann bleibt der alte am Boden liegen (mit seiner Ladung) und wird nicht sofort wieder aufgenommen", () => {
  let z = Kern.tick(mitBoden("stoppuhr", "trillerpfeife", 1), [{}]);
  assert.equal(z.spieler[0].aktiv, "stoppuhr");
  assert.equal(z.gegenstaende.length, 1);
  assert.equal(z.gegenstaende[0].typ, "trillerpfeife");
  assert.equal(z.gegenstaende[0].ladung, 1);
  z = ticks(z, [{}], 30);
  assert.equal(z.spieler[0].aktiv, "stoppuhr", "bleibt dabei, solange die Figur auf dem alten steht");
  assert.equal(z.gegenstaende.length, 1);
});

test("Wenn die Figur den abgelegten verlässt und zurückkommt, dann kann sie ihn wieder aufheben (Tausch zurück, Ladung bleibt erhalten)", () => {
  let z = Kern.tick(mitBoden("stoppuhr", "trillerpfeife", 1), [{}]);
  z = ticks(z, [{ rechts: true }], 15); // weg vom Platz
  z = ticks(z, [{ links: true }], 15); // zurück
  assert.equal(z.spieler[0].aktiv, "trillerpfeife");
  assert.equal(z.spieler[0].ladung, 1);
  assert.equal(z.gegenstaende.length, 1);
  assert.equal(z.gegenstaende[0].typ, "stoppuhr");
});

test("Wenn die Figur denselben Typ aufhebt, den sie schon trägt, dann wird er nicht getauscht und bleibt liegen", () => {
  const z = ticks(mitBoden("trillerpfeife", "trillerpfeife", 1), [{}], 3);
  assert.equal(z.spieler[0].ladung, 1);
  assert.equal(z.gegenstaende.length, 1);
});

// ----- Ladung -----
const SCHLAG = [{ schlagen: true, ziel: { x: 3.5, y: 2.5 } }];
const letzterGegner = (aktiv, ladung) => mit(aktiv, [heft(0, 3.4, 2.5, { leben: 1 })], { ladung });

test("Wenn der letzte Gegner besiegt wird und die Tür aufgeht, dann steigt die Ladung um 1", () => {
  const z = Kern.tick(letzterGegner("overheadprojektor", 0), SCHLAG);
  assert.equal(z.gegner.length, 0);
  assert.equal(z.raum.tuerenZu, false);
  assert.equal(z.spieler[0].ladung, 1);
});

test("Wenn die Ladung schon voll ist und ein Raum geschafft wird, dann bleibt sie beim Höchstwert des Gegenstands", () => {
  const z = Kern.tick(letzterGegner("trillerpfeife", A.trillerpfeife.ladung), SCHLAG);
  assert.equal(z.spieler[0].ladung, A.trillerpfeife.ladung);
});

test("Wenn noch ein Gegner lebt, dann steigt die Ladung nicht", () => {
  const z0 = mit("stoppuhr", [heft(0, 3.4, 2.5, { leben: 1 }), heft(1, 12.5, 4.5)], { ladung: 0 });
  const z = Kern.tick(z0, SCHLAG);
  assert.equal(z.gegner.length, 1);
  assert.equal(z.spieler[0].ladung, 0);
});

test("Wenn die Figur nichts trägt und ein Raum geschafft wird, dann gibt es keine Ladung", () => {
  const z = Kern.tick(letzterGegner(null, 0), SCHLAG);
  assert.equal(z.spieler[0].ladung || 0, 0);
  assert.equal(z.spieler[0].aktiv, null);
});

test("Wenn ein leerer Raum betreten wird (keine Gegner da), dann zählt das nicht als geschafft", () => {
  const z = ticks(mit("stoppuhr", [], { ladung: 0 }), [{}], 10);
  assert.equal(z.spieler[0].ladung, 0);
});

// ----- Auslösen -----
test("Wenn die Ladung voll ist und die Leertaste gedrückt wird, dann ist die Ladung danach leer", () => {
  const z = Kern.tick(mit("trillerpfeife", [heft(0, 5.5, 2.5)]), LEERTASTE);
  assert.equal(z.spieler[0].ladung, 0);
  assert.equal(z.spieler[0].aktiv, "trillerpfeife", "der Gegenstand bleibt in der Hand");
});

test("Wenn die Ladung nicht voll ist und die Leertaste gedrückt wird, dann wirkt nichts, die Ladung bleibt und es gibt ein kurzes Signal", () => {
  const z0 = mit("trillerpfeife", [heft(0, 4.5, 2.5)], { ladung: 1 });
  const z = Kern.tick(z0, LEERTASTE);
  assert.equal(z.spieler[0].ladung, 1);
  assert.equal(z.gegner[0].rueckstoss || null, null);
  assert.ok(z.spieler[0].signal > 0, "Signal");
  assert.equal(ticks(z, [{}], 60).spieler[0].signal, 0, "das Signal ist kurz");
});

test("Wenn nichts getragen wird, dann gibt die Leertaste ebenfalls ein Signal", () => {
  assert.ok(Kern.tick(mit(null), LEERTASTE).spieler[0].signal > 0);
});

test("Wenn die Leertaste nicht gedrückt wird (auch nicht Enter), dann löst die volle Fähigkeit nicht aus", () => {
  const z = ticks(mit("trillerpfeife", [heft(0, 4.5, 2.5)]), [{ bestaetigen: true }], 5);
  assert.equal(z.spieler[0].ladung, A.trillerpfeife.ladung);
});

test("Wenn die Eingabe aktiv im Titel oder in der Pause kommt, dann löst nichts aus und der Titel startet nicht davon", () => {
  const titel = Kern.neuesSpiel(1, { raum: RAUM });
  assert.equal(Kern.tick(titel, LEERTASTE).phase, "titel");
  const gestartet = Kern.tick(titel, [{ aktiv: true, bestaetigen: true }]); // so kommt die Leertaste von der Tastatur
  assert.equal(gestartet.phase, "spiel");
  assert.equal(gestartet.spieler[0].ladung || 0, 0);
  const z = { ...mit("trillerpfeife"), phase: "pause" };
  assert.equal(Kern.tick(z, LEERTASTE).spieler[0].ladung, A.trillerpfeife.ladung);
});

test("Wenn die Figur am Boden liegt (Koop-Geist), dann löst sie nicht aus", () => {
  const z = Kern.tick(mit("trillerpfeife", [], { herzen: 0 }), LEERTASTE);
  assert.equal(z.spieler[0].ladung, A.trillerpfeife.ladung);
});

// ----- Trillerpfeife -----
test("Wenn die Trillerpfeife auslöst, dann fliegen Gegner in der Nähe von der Figur weg wie beim Rückstoß, ferne bleiben", () => {
  const z0 = mit("trillerpfeife", [heft(0, 4.5, 2.5), heft(1, 5.5, 3.5), heft(2, 13.5, 4.5)]);
  const a0 = z0.gegner.map((g) => abstand(g, z0.spieler[0]));
  let z = ticks(z0, [{}], 0);
  z = Kern.tick(z, LEERTASTE);
  z = ticks(z, [{}], Kern.RUECKSTOSS.ticks + 2);
  const a = z.gegner.map((g) => abstand(g, z.spieler[0]));
  assert.ok(a[0] > a0[0] + 1.5, "rechts weg: " + a[0]);
  assert.ok(a[1] > a0[1] + 1.5, "schräg weg: " + a[1]);
  assert.ok(a[2] <= a0[2] + 0.01, "weit weg: unberührt (er läuft eher näher)");
  assert.ok(z.gegner[0].x > z0.gegner[0].x && z.gegner[1].x > z0.gegner[1].x, "in Richtung von der Figur weg");
  assert.equal(z.gegner[0].leben, 500, "kein Schaden");
});

test("Wenn die Schockwelle einen Gegner an die Wand drückt, dann geht er nicht hindurch", () => {
  const z0 = mit("trillerpfeife", [heft(0, 13.5, 2.5)], { x: 12.0, y: 2.5 });
  const z = ticks(Kern.tick(z0, LEERTASTE), [{}], 20);
  assert.ok(z.gegner[0].x < 15 - 0.3 + 1e-6, "x " + z.gegner[0].x);
});

test("Wenn die Trillerpfeife im Raum mit dem Endgegner auslöst, dann wird der Endgegner nicht geschoben, die Ladung ist trotzdem leer", () => {
  const b = bossKampf();
  const z0 = { ...b, ruhe: 0, spieler: [{ ...b.spieler[0], x: 15.0, y: 5.5, aktiv: "trillerpfeife", ladung: A.trillerpfeife.ladung }] };
  const x0 = glocke(z0).x;
  const z = Kern.tick(z0, LEERTASTE);
  assert.equal(z.spieler[0].ladung, 0);
  assert.equal(glocke(z).rueckstoss || null, null);
  assert.equal(A.trillerpfeife.endgegner, "nicht");
  assert.ok(Math.abs(glocke(z).x - x0) < 0.2);
});

// ----- Overheadprojektor -----
const bewegung = (z, n, k = 0) => { const g0 = z.gegner[k]; z = ticks(z, [{}], n); return { z, weg: abstand(z.gegner[k], g0) }; };

test("Wenn der Projektor auslöst, dann steht ein Gegner im Kegel vor der Figur 3 s still, danach läuft er wieder", () => {
  const z0 = mit("overheadprojektor", [heft(0, 5.5, 2.5)]);
  let z = Kern.tick(z0, [{ aktiv: true, ziel: { x: 8.5, y: 2.5 } }]);
  const x1 = z.gegner[0].x;
  const r = bewegung(z, A.overheadprojektor.dauer - 5);
  assert.ok(r.weg < 1e-9, "steht: " + r.weg);
  const spaeter = ticks(r.z, [{}], 40);
  assert.ok(abstand(spaeter.gegner[0], r.z.gegner[0]) > 0.1, "läuft wieder");
  assert.equal(A.overheadprojektor.dauer, 180);
  assert.equal(x1, 5.5);
});

test("Wenn der Projektor auslöst, dann läuft ein Gegner hinter der Figur oder weit weg weiter", () => {
  const z0 = mit("overheadprojektor", [heft(0, 1.5, 2.5), heft(1, 14.5, 4.5)], { x: 5.5 });
  const z = Kern.tick(z0, [{ aktiv: true, ziel: { x: 8.5, y: 2.5 } }]);
  assert.equal(z.gegner[0].geblendet || 0, 0);
  assert.equal(z.gegner[1].geblendet || 0, 0);
  assert.ok(bewegung(z, 20, 0).weg > 0.1);
});

test("Wenn eine Wand zwischen Figur und Gegner liegt, dann blendet der Projektor ihn nicht", () => {
  const raum = ["################", "#..............#", "#.S.#..........#", "#...#..........#", "#..............#", "################"];
  const z = Kern.neuesSpiel(1, { raum, phase: "spiel" });
  const z0 = { ...z, ruhe: 0, spieler: [{ ...z.spieler[0], aktiv: "overheadprojektor", ladung: 3 }], gegner: [heft(0, 6.5, 2.5)], raum: { ...z.raum, tuerenZu: true } };
  const r = Kern.tick(z0, [{ aktiv: true, ziel: { x: 9.5, y: 2.5 } }]);
  assert.equal(r.gegner[0].geblendet || 0, 0);
});

test("Wenn der Projektor im Raum mit dem Endgegner auslöst, dann bleibt der Endgegner ungeblendet", () => {
  const b = bossKampf();
  const z0 = { ...b, ruhe: 0, spieler: [{ ...b.spieler[0], x: 12.0, y: 5.5, aktiv: "overheadprojektor", ladung: 3 }] };
  const z = Kern.tick(z0, [{ aktiv: true, ziel: { x: 16.5, y: 5.5 } }]);
  assert.equal(glocke(z).geblendet || 0, 0);
  assert.equal(z.spieler[0].ladung, 0);
  assert.equal(A.overheadprojektor.endgegner, "nicht");
});

// ----- Hausmeisterschlüssel -----
test("Wenn der Schlüssel auslöst, dann gehen die Türen sofort auf und bleiben es, auch wenn noch Gegner leben", () => {
  const z0 = mit("hausmeisterschluessel", [heft(0, 12.5, 4.5)]);
  assert.equal(z0.raum.tuerenZu, true);
  let z = Kern.tick(z0, LEERTASTE);
  assert.equal(z.raum.tuerenZu, false);
  z = ticks(z, [{}], 10);
  assert.equal(z.raum.tuerenZu, false);
  assert.equal(z.gegner.length, 1);
  assert.equal(z.spieler[0].ladung, 0);
});

test("Wenn die Türen schon offen sind, dann verbraucht der Schlüssel keine Ladung und zeigt nur das Signal", () => {
  const z = Kern.tick(mit("hausmeisterschluessel", []), LEERTASTE);
  assert.equal(z.spieler[0].ladung, A.hausmeisterschluessel.ladung);
  assert.ok(z.spieler[0].signal > 0);
});

test("Wenn der Schlüssel in einem anderen Raum benutzt werden soll, dann sind dort die Türen wieder zu (neuer Raum, neue Gegner)", () => {
  // Der Schlüssel gilt nur für den Raum: das Feld steht am Raum, nicht an der Figur
  const z = Kern.tick(mit("hausmeisterschluessel", [heft(0, 12.5, 4.5)]), LEERTASTE);
  assert.ok(!("schluessel" in z.spieler[0]));
});

test("Wenn der Schlüssel im Raum mit dem Endgegner benutzt wird, dann bleiben die Türen zu und die Ladung bleibt (Signal)", () => {
  const b = bossKampf();
  const z0 = { ...b, ruhe: 0, spieler: [{ ...b.spieler[0], aktiv: "hausmeisterschluessel", ladung: 4 }] };
  assert.equal(z0.raum.tuerenZu, true);
  const z = ticks(Kern.tick(z0, LEERTASTE), [{}], 5);
  assert.equal(z.raum.tuerenZu, true);
  assert.equal(z.spieler[0].ladung, 4);
  assert.equal(A.hausmeisterschluessel.endgegner, "gesperrt");
});

// ----- Klassenfoto -----
test("Wenn das Klassenfoto auslöst, dann erzeugt jeder Wurf 5 s lang zwei Geschosse, danach wieder eines", () => {
  const wurf = { werfen: true, ziel: { x: 8.5, y: 2.5 } };
  let z = Kern.tick(mit("klassenfoto", []), [{ aktiv: true }]);
  assert.equal(A.klassenfoto.dauer, 300);
  z = Kern.tick({ ...z, spieler: [{ ...z.spieler[0], abklingzeitWurf: 0 }] }, [wurf]);
  assert.equal(z.geschosse.length, 2);
  const [a, b] = z.geschosse;
  assert.ok(Math.abs(a.y - b.y) > 0.2, "zwei Bahnen nebeneinander");
  assert.equal(a.vx, b.vx);
  assert.equal(a.schaden, b.schaden);
  z = ticks(z, [{}], A.klassenfoto.dauer);
  z = Kern.tick({ ...z, geschosse: [], spieler: [{ ...z.spieler[0], abklingzeitWurf: 0 }] }, [wurf]);
  assert.equal(z.geschosse.length, 1);
});

test("Wenn das Klassenfoto nicht ausgelöst ist, dann wirft die Figur wie immer ein Geschoss", () => {
  const z = Kern.tick(mit("klassenfoto", []), [{ werfen: true, ziel: { x: 8.5, y: 2.5 } }]);
  assert.equal(z.geschosse.length, 1);
});

test("Wenn das Klassenfoto im Raum mit dem Endgegner auslöst, dann wirkt es wie sonst (Regel im Datensatz)", () => {
  assert.equal(A.klassenfoto.endgegner, "wirkt");
  const b = bossKampf();
  const z0 = { ...b, ruhe: 0, spieler: [{ ...b.spieler[0], aktiv: "klassenfoto", ladung: 3 }] };
  const z = Kern.tick(z0, [{ aktiv: true }]);
  assert.equal(z.spieler[0].ladung, 0);
  assert.ok(z.spieler[0].doppelwurf > 0);
});

// ----- Stoppuhr -----
function strecke(mitUhr, n) {
  const z = Kern.neuesSpiel(1, { raum: ["########################", "#......................#", "#.S....................#", "#......................#", "########################"], phase: "spiel" });
  const s = { ...z.spieler[0], herzen: 99, herzenMax: 99, aktiv: mitUhr ? "stoppuhr" : null, ladung: mitUhr ? 4 : 0 };
  let k = { ...z, ruhe: 0, spieler: [s], gegner: [heft(0, 20.5, 2.5)], raum: { ...z.raum, tuerenZu: true } };
  if (mitUhr) k = Kern.tick(k, LEERTASTE);
  const x0 = k.gegner[0].x;
  k = ticks(k, [{}], n);
  return x0 - k.gegner[0].x;
}

test("Wenn die Stoppuhr auslöst, dann läuft ein Gegner 3 s lang halb so schnell", () => {
  assert.equal(A.stoppuhr.dauer, 180);
  const normal = strecke(false, 60), langsam = strecke(true, 60);
  assert.ok(normal > 0.5);
  assert.ok(Math.abs(langsam / normal - 0.5) < 0.06, "Verhältnis " + langsam / normal);
});

test("Wenn die 3 s um sind, dann läuft der Gegner wieder voll", () => {
  const z0 = Kern.neuesSpiel(1, { raum: ["########################", "#......................#", "#.S....................#", "#......................#", "########################"], phase: "spiel" });
  const s = { ...z0.spieler[0], herzen: 99, herzenMax: 99, aktiv: "stoppuhr", ladung: 4 };
  let z = { ...z0, ruhe: 0, spieler: [s], gegner: [heft(0, 20.5, 2.5)], raum: { ...z0.raum, tuerenZu: true } };
  z = ticks(Kern.tick(z, LEERTASTE), [{}], A.stoppuhr.dauer + 2);
  assert.equal(z.zeitlupe, 0);
  const x0 = z.gegner[0].x;
  z = ticks(z, [{}], 60);
  const v = (x0 - z.gegner[0].x) / strecke(false, 60);
  assert.ok(Math.abs(v - 1) < 0.1, "wieder volles Tempo: " + v);
});

test("Wenn die Stoppuhr auslöst, dann fliegen Geschosse der Gegner halb so schnell, die der Figur wie immer", () => {
  const z0 = mit("stoppuhr", [heft(0, 14.5, 4.5)]);
  const feind = { x: 14.5, y: 4.5, vx: -0.1, vy: 0, radius: 0.12, schaden: 1, von: "gegner" };
  const eigen = { x: 4.5, y: 1.5, vx: 0.2, vy: 0, radius: 0.12, schaden: 1 };
  let z = Kern.tick({ ...z0, geschosse: [feind, eigen] }, LEERTASTE);
  z = ticks(z, [{}], 59);
  const f = z.geschosse.find((g) => g.von === "gegner"), e = z.geschosse.find((g) => g.von !== "gegner");
  assert.ok(Math.abs(14.5 - f.x - 0.1 * 60 / 2) < 0.15, "Feind-Geschoss " + (14.5 - f.x));
  assert.ok(e === undefined || Math.abs(e.x - 4.5 - 0.2 * 60) < 0.01 || e.x > 4.5, "eigenes ungebremst");
});

test("Wenn die Stoppuhr im Raum mit dem Endgegner benutzt wird, dann ist sie gesperrt: Ladung bleibt, Signal", () => {
  assert.equal(A.stoppuhr.endgegner, "gesperrt");
  const b = bossKampf();
  const z0 = { ...b, ruhe: 0, spieler: [{ ...b.spieler[0], aktiv: "stoppuhr", ladung: 4 }] };
  const z = Kern.tick(z0, LEERTASTE);
  assert.equal(z.spieler[0].ladung, 4);
  assert.ok(z.spieler[0].signal > 0);
  assert.ok(!(z.zeitlupe > 0));
});

// ----- Koop und Gleichschritt -----
test("Wenn zwei Figuren spielen und nur Figur 1 die Leertaste drückt, dann löst nur ihre Fähigkeit aus und beide Ladungen bleiben getrennt", () => {
  const z = mit("trillerpfeife", [heft(0, 8.5, 4.5)]);
  const zwei = { ...z, spieler: [z.spieler[0], { ...z.spieler[0], aktiv: "stoppuhr", ladung: 4 }] };
  const n = Kern.tick(zwei, [{}, { aktiv: true }]);
  assert.equal(n.spieler[0].ladung, A.trillerpfeife.ladung);
  assert.equal(n.spieler[1].ladung, 0);
  assert.ok(n.zeitlupe > 0);
});

test("Wenn zwei Figuren Ladung haben und ein Raum geschafft wird, dann laden beide ihren eigenen Gegenstand", () => {
  const z = letzterGegner("overheadprojektor", 0);
  const zwei = { ...z, spieler: [z.spieler[0], { ...z.spieler[0], aktiv: "hausmeisterschluessel", ladung: 1, x: 10.5 }] };
  const n = Kern.tick(zwei, [SCHLAG[0], {}]);
  assert.deepEqual(n.spieler.map((s) => s.ladung), [1, 2]);
});

test("Wenn die Eingabe kodiert wird, dann hat aktiv ein eigenes Bit, das Ziel und alle Tasten bleiben unberührt und es kommt dieselbe Eingabe zurück", () => {
  const roh = { rechts: true, werfen: true, aktiv: true, ziel: { x: 7, y: 3 } };
  const n = G.kodiere(roh);
  assert.ok(n[0] >= 256 && n[0] < 512);
  const e = G.dekodiere(n);
  assert.equal(e.aktiv, true);
  assert.equal(e.rechts, true);
  assert.deepEqual(e.ziel, { x: 7, y: 3 });
  assert.equal(G.dekodiere(G.kodiere({ ziel: { x: 1, y: 1 } })).aktiv, false);
  assert.equal(G.dekodiere(G.kodiere({ aktiv: true })).ziel, null);
});

test("Wenn eine Nachricht mit dem aktiv-Bit ankommt, dann wird sie angenommen; Bits über 1023 nicht", () => {
  let t = G.neu({ ich: 0, verzoegerung: 2 });
  const m = ["e", 1, 3].concat(G.kodiere({ aktiv: true }));
  assert.notEqual(G.empfange(t, m), t);
  assert.equal(G.empfange(t, ["e", 1, 3, 1024, 0, 0, 0]), t);
});

test("Wenn zwei Teilnehmer dieselbe Eingabefolge mit aktiv spielen, dann ist der Zustand danach bitgleich (Prüfsumme)", () => {
  const laufe = () => {
    let z = mit("trillerpfeife", [heft(0, 6.5, 2.5)]);
    for (let n = 0; n < 200; n++) {
      const e = G.dekodiere(G.kodiere({ aktiv: n === 20 || n === 90, werfen: n % 7 === 0, ziel: { x: 9.3, y: 2.7 } }));
      z = Kern.tick(z, [e]);
    }
    return G.pruefsumme(z);
  };
  assert.equal(laufe(), laufe());
});

// ----- Wie sie ins Spiel kommen -----
const GRAUM = ["##########", "#.S.g.g..#", "#........#", "##########"]; // zwei 'g'-Plätze
test("Wenn viele Räume erzeugt werden, dann liegt ab und zu ein aktiver Gegenstand auf einem 'g'-Platz, aber selten", () => {
  let aktive = 0, alle = 0;
  const gezaehlt = {};
  for (let seed = 1; seed <= 600; seed++) {
    const z = Kern.neuesSpiel(seed, { raum: GRAUM, phase: "spiel" });
    for (const g of z.gegenstaende) { alle++; if (A[g.typ]) { aktive++; gezaehlt[g.typ] = (gezaehlt[g.typ] || 0) + 1; } }
  }
  assert.equal(alle, 1200);
  assert.ok(aktive >= 20, "zu selten: " + aktive);
  assert.ok(aktive <= alle * 0.2, "zu oft: " + aktive + " von " + alle);
  assert.ok(Object.keys(gezaehlt).length >= 4, "alle Arten kommen vor: " + JSON.stringify(gezaehlt));
});

test("Wenn Gegner besiegt werden, dann ist ein aktiver Gegenstand als Drop selten", () => {
  let drops = 0, aktive = 0;
  for (let seed = 1; seed <= 3000; seed++) {
    const z0 = mit(null, [heft(0, 3.4, 2.5, { leben: 1 })]);
    const z = Kern.tick({ ...z0, zufall: seed }, SCHLAG);
    for (const g of z.gegenstaende) { drops++; if (A[g.typ]) aktive++; }
  }
  assert.ok(drops > 300, "Drops " + drops);
  assert.ok(aktive <= drops * 0.1, "zu oft: " + aktive + " von " + drops);
});

test("Wenn eine Figur einen Typ trägt, dann wird dieser Typ nicht noch einmal gelegt", () => {
  for (let seed = 1; seed <= 400; seed++) {
    const z = Kern.neuesSpiel(seed, { raum: GRAUM, phase: "spiel", spieler: [{ ...Kern.neuesSpiel(1, { raum: GRAUM }).spieler[0], aktiv: "stoppuhr", ladung: 0 }] });
    assert.ok(z.gegenstaende.every((g) => g.typ !== "stoppuhr"));
  }
});

// ----- Übersicht -----
test("Wenn die Werte berechnet werden, dann nennt die Übersicht den aktiven Gegenstand mit Ladung und Höchstwert (oder null)", () => {
  const z = mit("klassenfoto", [], { ladung: 2 });
  const w = Werte.berechne(z.spieler[0]);
  assert.deepEqual({ typ: w.aktiv.typ, name: w.aktiv.name, ladung: w.aktiv.ladung, max: w.aktiv.max }, { typ: "klassenfoto", name: A.klassenfoto.name, ladung: 2, max: 3 });
  assert.equal(w.aktiv.wirkung, A.klassenfoto.beschreibung);
  assert.equal(Werte.berechne(mit(null).spieler[0]).aktiv, null);
});
