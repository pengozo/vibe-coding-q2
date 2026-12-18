// #57 Flächen-Wurfarten und Treffer-Effekte: Wasserbombe, Wasserspritze, Knetmine, Kabelsalat, Klecks-Flieger.
// Nahtstelle: Kern.neuesSpiel und Kern.tick (Zustand + Eingabe -> neuer Zustand), Datensatz Kern.SCHAETZE.
const { test, assert } = require("./hilfen.js");
const Kern = require("../js/kern.js");
const Meldung = require("../js/meldung.js");
const Werte = require("../js/werte.js");

const IDS = ["wasserbombe", "wasserspritze", "knetmine", "kabelsalat", "klecksFlieger"];
const RAUM = ["####################", "#..................#", "#..................#", "#..................#", "#.S................#", "#..................#", "#..................#", "#..................#", "####################"];
const start = (felder = {}, gegner = []) => {
  const z = Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel" });
  return { ...z, ruhe: 100000, gegner, spieler: [{ ...z.spieler[0], herzen: 99, herzenMax: 99, wurfSchaden: 4, ...felder }] };
};
const heft = (id, x, y, leben = 1000) => ({ id, typ: "vokabelheft", x, y, leben, blinken: 0, aufmerksam: 99999 });
const ZIEL = { x: 18.5, y: 4.5 };
const wirf = (z) => Kern.tick(z, [{ werfen: true, ziel: ZIEL }]);
const leer = (z, n, e = {}) => { for (let i = 0; i < n; i++) z = Kern.tick(z, [e]); return z; };
const leben = (z, id) => z.gegner.find((g) => g.id === id).leben;

test("Wenn die fünf Gegenstände im Datensatz stehen, dann haben sie Name, Text, Werte und Bild und kollidieren mit nichts anderem", () => {
  for (const id of IDS) {
    const d = Kern.SCHAETZE[id];
    assert.ok(d && d.name && d.beschreibung && d.flug && d.bild === "items/" + id && d.maxStufe === 1, id);
    for (const satz of ["GEGENSTAENDE", "AKTIVE", "SELTENE", "FAEHIGKEITEN"]) assert.ok(!(id in Kern[satz]), id + " kollidiert mit " + satz);
  }
  assert.deepEqual(IDS.filter((id) => Kern.SCHAETZE[id].wurfart), ["wasserbombe", "wasserspritze", "knetmine"]);
});

test("Wenn das Bild fehlt, dann stehen alle fünf mit grafik/items/<id>.png in der Liste fehlender Assets", () => {
  const pfade = Meldung.erwartet(Kern).map((e) => e.pfad);
  for (const id of IDS) assert.ok(pfade.includes("items/" + id + ".png"), id);
});

test("Wenn die Wasserbombe geworfen wird, dann fliegt sie über Gegner hinweg und macht erst beim Aufprall Flächenschaden an allen Gegnern im Radius", () => {
  const W = Kern.SCHAETZE.wasserbombe.flug;
  // der Aufprall liegt bei 2,5 + 16 * 0,25 = 6,5 Kacheln: ein Gegner davor wird im Flug nicht getroffen, zwei nahe am Aufprall bekommen Schaden, ein weit entfernter nicht
  let z = start({ wurfart: "wasserbombe" }, [heft(1, 4.5, 4.5), heft(2, 7, 4.5), heft(3, 6.5, 5.6), heft(4, 12, 4.5)]);
  z = wirf(z);
  assert.ok(z.geschosse[0].bombe, "die Bombe fliegt");
  for (let i = 0; i < W.bogen + 2; i++) z = Kern.tick(z, [{}]);
  assert.equal(z.geschosse.length, 0, "nach dem Aufprall ist sie weg");
  assert.equal(leben(z, 1), 1000, "im Flug trifft sie nicht");
  assert.equal(leben(z, 4), 1000, "außerhalb des Radius bleibt der Gegner heil");
  assert.ok(leben(z, 2) < 1000 && leben(z, 3) < 1000, "beide im Radius verlieren Leben");
  assert.equal(1000 - leben(z, 2), 4 * W.schaden, "Schaden = Wurfschaden mal Faktor aus dem Datensatz");
  assert.ok(z.knalle.some((k) => k.art === "knall"), "ein Knall für die Anzeige");
});

test("Wenn die Wasserbombe eine Wand trifft, dann platzt sie dort; der Endgegner bekommt ebenfalls Schaden", () => {
  const boss = { ...heft(9, 7, 4.5, 1000), typ: Object.keys(Kern.GEGNERTYPEN).find((t) => Kern.GEGNERTYPEN[t].endgegner) };
  let z = start({ wurfart: "wasserbombe" }, [boss]);
  z = wirf(z);
  for (let i = 0; i < 80; i++) z = Kern.tick(z, [{}]);
  assert.ok(leben(z, 9) < 1000, "Flächenschaden wirkt auch beim Endgegner");
});

test("Wenn die Wasserspritze geworfen wird, dann kommen viele kurze Spritzer: öfter als der Standardwurf, schwächer, und sie verschwinden nach der Frist", () => {
  const S = Kern.SCHAETZE.wasserspritze.flug;
  const wuerfe = (felder) => { let z = start(felder, []), n = 0; for (let i = 0; i < 100; i++) { const a = z.spieler[0].abklingzeitWurf; z = wirf(z); if (z.spieler[0].abklingzeitWurf > a) n++; } return n; };
  assert.ok(wuerfe({ wurfart: "wasserspritze" }) >= wuerfe({}) * 3, "mindestens dreimal so viele Würfe wie ohne Wurfart");
  const erster = wirf(start({ wurfart: "wasserspritze" }, [])).geschosse[0];
  assert.equal(erster.frist, S.frist - 1, "die Lebensdauer zählt ab dem Wurf");
  assert.equal(erster.schaden, 4 * S.schaden);
  assert.ok(erster.radius < Kern.GESCHOSS_RADIUS);
  const z = leer(wirf(start({ wurfart: "wasserspritze" }, [])), S.frist + 1);
  assert.equal(z.geschosse.length, 0, "die Reichweite ist klein: nach der Frist ist der Spritzer weg");
});

test("Wenn die Knetmine geworfen wird, dann bleibt sie liegen und löst erst aus, wenn ein Gegner in den Auslöser-Abstand kommt", () => {
  const M = Kern.SCHAETZE.knetmine.flug;
  let z = start({ wurfart: "knetmine" }, [heft(1, 15, 1.5)]);
  z = wirf(z);
  z = leer(z, M.flug + 20);
  const mine = z.geschosse[0];
  assert.ok(mine && mine.bombe.scharf && mine.vx === 0, "liegt scharf am Boden");
  const x = mine.x;
  z = leer(z, 100);
  assert.equal(z.geschosse[0].x, x, "sie bewegt sich nicht");
  assert.equal(leben(z, 1), 1000, "solange niemand nah ist, passiert nichts");
  // ein Gegner kommt in den Auslöser-Abstand (und ein zweiter im Radius des Knalls, aber weiter weg)
  z = { ...z, gegner: [heft(1, x + M.ausloeser - 0.2, mine.y), heft(2, x + M.radius - 0.4, mine.y + 0.9), heft(3, x + 6, mine.y)] };
  z = Kern.tick(z, [{}]);
  assert.equal(z.geschosse.length, 0, "sie ist ausgelöst");
  assert.equal(1000 - leben(z, 1), 4 * M.schaden);
  assert.ok(leben(z, 2) < 1000, "auch der Gegner im Radius");
  assert.equal(leben(z, 3), 1000);
});

test("Wenn die Knetmine lange liegt und niemand kommt, dann verschwindet sie nach der Frist ohne Knall", () => {
  const M = Kern.SCHAETZE.knetmine.flug;
  let z = start({ wurfart: "knetmine" }, []);
  z = wirf(z);
  z = leer(z, M.flug + M.frist + 5);
  assert.equal(z.geschosse.length, 0);
  assert.ok(!z.knalle.some((k) => k.art === "knall"));
});

test("Wenn der Kabelsalat trifft, dann springt ein Blitz zum nächsten Gegner in der Weite und macht Schaden nach Faktor; weiter entfernte bleiben heil", () => {
  const K = Kern.SCHAETZE.kabelsalat.flug;
  let z = start({ kabel: 1 }, [heft(1, 6, 4.5), heft(2, 6 + K.weite - 1, 4.5), heft(3, 6, 4.5 + K.weite + 1.5)]);
  z = wirf(z);
  z = leer(z, 15);
  assert.equal(1000 - leben(z, 1), 4, "der getroffene bekommt den Wurfschaden");
  assert.equal(1000 - leben(z, 2), 4 * K.schaden, "der Blitz macht den Faktor aus dem Datensatz");
  assert.equal(leben(z, 3), 1000, "außer Reichweite");
});

test("Wenn der Klecks-Flieger trifft, dann bekommen Gegner im Radius um den Treffer zusätzlich Schaden, der getroffene aber nicht doppelt", () => {
  const K = Kern.SCHAETZE.klecksFlieger.flug;
  let z = start({ klecks: 1 }, [heft(1, 6, 4.5), heft(2, 6.6, 5.2), heft(3, 6 + K.radius + 2, 4.5)]);
  z = wirf(z);
  z = leer(z, 15);
  assert.equal(1000 - leben(z, 1), 4);
  assert.ok(Math.abs(1000 - leben(z, 2) - 4 * K.schaden) < 1e-9);
  assert.equal(leben(z, 3), 1000);
});

test("Wenn zweimal mit demselben Zustand gerechnet wird, dann ist das Ergebnis gleich", () => {
  const z = start({ wurfart: "knetmine", kabel: 1, klecks: 1, faecher: 1 }, [heft(1, 8, 4.5), heft(2, 9, 5)]);
  const lauf = () => { let a = z; for (let i = 0; i < 120; i++) a = Kern.tick(a, [{ werfen: i % 3 === 0, ziel: ZIEL }]); return JSON.stringify(a); };
  assert.equal(lauf(), lauf());
});

test("Wenn die Figur eine Flächen-Wurfart trägt, dann zeigt die Tab-Übersicht sie, und Kabelsalat steht in der Liste", () => {
  let z = start({ wurfart: "wasserbombe", gesammelt: { wasserbombe: 1, kabelsalat: 1 }, kabel: 1 });
  const w = Werte.berechne(z.spieler[0]);
  assert.equal(w.wurfart.name, "Wasserbombe");
  assert.ok(w.gegenstaende.some((e) => e.typ === "kabelsalat"));
});

test("Wenn die Figur mit einem sichtbaren Knall den Raum wechselt, dann ist im neuen Raum kein Knall mehr zu sehen", () => {
  const H = require("./hilfen.js");
  const vorher = H.nachRechts(H.etage(H.RAUM_LEER, H.RAUM_ENDE));
  const z = H.wechselt(H.LINKS)({ ...vorher, knalle: [{ art: "knall", x: 3, y: 3, radius: 1.6, rest: Kern.KNALL_DAUER }] });
  assert.notEqual(z.stockwerk.aktuell, vorher.stockwerk.aktuell);
  assert.deepEqual(z.knalle, []);
  assert.deepEqual(Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel" }).knalle, []);
});
