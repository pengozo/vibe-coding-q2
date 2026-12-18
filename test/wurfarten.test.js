// #56 Wurfart-Grundlage und Flugbahnen: Bumerang-Lineal, Aufgeladener Wurf, Kreisel-Flieger, Fernlenkung, Schwebe-Flieger.
// Nahtstelle: Kern.neuesSpiel und Kern.tick (Zustand + Eingabe -> neuer Zustand), Datensatz Kern.SCHAETZE.
const { test, assert } = require("./hilfen.js");
const Kern = require("../js/kern.js");
const Meldung = require("../js/meldung.js");
const Werte = require("../js/werte.js");

const IDS = ["bumerang", "aufladewurf", "kreiselFlieger", "fernlenkung", "schwebeFlieger"];
const RAUM = ["####################", "#..................#", "#..................#", "#..................#", "#.S................#", "#..................#", "#..................#", "#..................#", "####################"];
// ein Gegner (Vokabelheft) weit rechts, wach, aber ohne Bewegung (sehr viel Ruhe), damit er nicht stört
const start = (felder = {}, gegner = []) => {
  const z = Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel" });
  return { ...z, ruhe: 100000, gegner, spieler: [{ ...z.spieler[0], herzen: 99, herzenMax: 99, ...felder }] };
};
const heft = (id, x, y, leben = 1000) => ({ id, typ: "vokabelheft", x, y, leben, blinken: 0, aufmerksam: 99999 });
const ZIEL = { x: 18.5, y: 4.5 }; // nach rechts
const wirf = (z, extra = {}) => Kern.tick(z, [{ werfen: true, ziel: ZIEL, ...extra }]);
const leer = (z, n, e = {}) => { for (let i = 0; i < n; i++) z = Kern.tick(z, [e]); return z; };

test("Wenn die fünf Gegenstände im Datensatz stehen, dann haben sie Name, Text, Werte, Bild und kollidieren mit nichts anderem", () => {
  for (const id of IDS) {
    const d = Kern.SCHAETZE[id];
    assert.ok(d && d.name && d.beschreibung && d.flug && d.bild === "items/" + id && d.maxStufe === 1, id);
    for (const satz of ["GEGENSTAENDE", "AKTIVE", "SELTENE", "FAEHIGKEITEN"]) assert.ok(!(id in Kern[satz]), id + " kollidiert mit " + satz);
  }
  assert.ok(Kern.SCHAETZE.bumerang.wurfart);
});

test("Wenn das Bild fehlt, dann stehen alle fünf mit grafik/items/<id>.png in der Liste fehlender Assets", () => {
  const pfade = Meldung.erwartet(Kern).map((e) => e.pfad);
  for (const id of IDS) assert.ok(pfade.includes("items/" + id + ".png"), id);
});

test("Wenn die Figur den Bumerang aufhebt, dann ist er ihre Wurfart; hebt sie eine zweite Wurfart auf, dann ersetzt sie die erste und die alte bleibt liegen", () => {
  Kern.SCHAETZE.testart = { name: "Testart", beschreibung: "nur im Test", wirkung: {}, wurfart: true, maxStufe: 1, flug: {}, bild: "items/testart", farbe: "#fff", freischaltung: null };
  try {
    let z = start();
    z = { ...z, gegenstaende: [{ id: 0, typ: "bumerang", x: z.spieler[0].x, y: z.spieler[0].y }], naechsteGegenstandId: 1 };
    z = Kern.tick(z, [{}]);
    assert.equal(z.spieler[0].wurfart, "bumerang");
    assert.equal(z.spieler[0].gesammelt.bumerang, 1);
    assert.equal(z.gegenstaende.length, 0);
    z = { ...z, gegenstaende: [{ id: 5, typ: "testart", x: z.spieler[0].x, y: z.spieler[0].y }], naechsteGegenstandId: 6 };
    z = Kern.tick(z, [{}]);
    assert.equal(z.spieler[0].wurfart, "testart");
    assert.equal(z.spieler[0].gesammelt.bumerang, 0, "die alte Wurfart wirkt nicht mehr");
    assert.deepEqual(z.gegenstaende.map((g) => g.typ), ["bumerang"], "die alte liegt am Boden");
    z = Kern.tick(z, [{}]);
    assert.equal(z.spieler[0].wurfart, "testart", "die abgelegte hebt man erst nach einem Schritt weg wieder auf");
    z = leer(z, 40, { rechts: true });
    z = leer(z, 40, { links: true });
    assert.equal(z.spieler[0].wurfart, "bumerang", "wer zurückkommt, tauscht wieder");
  } finally { delete Kern.SCHAETZE.testart; }
});

test("Wenn der Bumerang fliegt, dann kehrt er nach der Zeit aus dem Datensatz um, trifft auf Hin- und Rückweg und verschwindet bei der Figur", () => {
  const B = Kern.SCHAETZE.bumerang.flug;
  const g0 = heft(1, 7, 4.5);
  let z = start({ wurfart: "bumerang", wurfSchaden: 4 }, [g0]);
  z = wirf(z);
  assert.equal(z.geschosse.length, 1);
  assert.equal(z.geschosse[0].schaden, 4 * B.schaden);
  const treffer = []; // Ticks, in denen das Heft Leben verliert
  let leben = 1000, umgekehrt = null, xMax = 0;
  for (let t = 1; t < 140 && z.geschosse.length > 0; t++) {
    z = Kern.tick(z, [{}]);
    if (z.gegner[0].leben < leben) { treffer.push(t); leben = z.gegner[0].leben; }
    if (z.geschosse[0]) { xMax = Math.max(xMax, z.geschosse[0].x); if (z.geschosse[0].bumerang.rueck && umgekehrt === null) umgekehrt = t; }
  }
  assert.equal(z.geschosse.length, 0, "bei der Figur verschwunden");
  assert.equal(umgekehrt + 1, B.umkehr, "Umkehr nach der Zeit im Datensatz (der Wurf-Tick zählt als erster)");
  assert.equal(treffer.length, 2, "ein Treffer auf dem Hinweg, einer auf dem Rückweg: " + treffer);
  assert.ok(xMax > 7.3, "er flog über das Heft hinaus");
});

test("Wenn der Bumerang vor der Umkehr an eine Wand stößt, dann kehrt er um und bleibt gültig; mit Abprall prallt er zuerst ab", () => {
  const zuNah = ["########", "#......#", "#.S....#", "#......#", "########"];
  let z = Kern.neuesSpiel(1, { raum: zuNah, phase: "spiel" });
  z = { ...z, ruhe: 100000, gegner: [], spieler: [{ ...z.spieler[0], herzen: 99, herzenMax: 99, wurfart: "bumerang" }] };
  z = Kern.tick(z, [{ werfen: true, ziel: { x: 7.5, y: 2.5 } }]);
  let rueck = false;
  for (let t = 0; t < 60 && z.geschosse.length > 0; t++) { z = Kern.tick(z, [{}]); if (z.geschosse[0] && z.geschosse[0].bumerang.rueck) rueck = true; }
  assert.ok(rueck, "kehrte an der Wand um");
  assert.equal(z.geschosse.length, 0, "und kam zur Figur zurück");
  let p = { ...z, spieler: [{ ...z.spieler[0], abprall: 1, abklingzeitWurf: 0 }] };
  p = Kern.tick(p, [{ werfen: true, ziel: { x: 7.5, y: 2.5 } }]);
  let prall = false;
  for (let t = 0; t < 60 && p.geschosse.length > 0; t++) { p = Kern.tick(p, [{}]); if (p.geschosse[0] && p.geschosse[0].prall === 0) prall = true; }
  assert.ok(prall, "der Abprall wurde verbraucht, der Flieger blieb gültig");
});

test("Wenn der Aufgeladene Wurf da ist und die Wurftaste gehalten wird, dann steigt die Ladung je Tick bis zum Höchstwert, und erst das Loslassen wirft", () => {
  const A = Kern.SCHAETZE.aufladewurf.flug;
  let z = start({ aufladen: 1, wurfSchaden: 2 });
  for (let t = 1; t <= A.max + 10; t++) {
    z = wirf(z);
    assert.equal(z.spieler[0].lade, Math.min(A.max, t));
    assert.equal(z.geschosse.length, 0, "beim Halten fliegt nichts");
  }
  z = Kern.tick(z, [{ ziel: ZIEL }]);
  assert.equal(z.geschosse.length, 1);
  assert.equal(z.spieler[0].lade, 0);
  assert.equal(z.geschosse[0].schaden, 2 * (1 + A.schadenPlus), "voll geladen");
  assert.ok(Math.abs(z.geschosse[0].radius - 0.12 * (1 + A.groesse)) < 1e-12);
  // kurzes Halten: kleiner Zuschlag
  let k = start({ aufladen: 1, wurfSchaden: 2 });
  k = wirf(k); k = wirf(k);
  k = Kern.tick(k, [{ ziel: ZIEL }]);
  assert.ok(k.geschosse[0].schaden > 2 && k.geschosse[0].schaden < z.geschosse[0].schaden);
  // ohne die Wurfart wirft die Taste sofort
  assert.equal(wirf(start({ wurfSchaden: 2 })).geschosse.length, 1);
});

test("Wenn der Kreisel-Flieger geworfen wird, dann kreist er die Zeit aus dem Datensatz um die Figur (ohne zu treffen) und fliegt dann in Wurfrichtung los", () => {
  const K = Kern.SCHAETZE.kreiselFlieger.flug;
  let z = start({ kreisel: 1 }, [heft(1, 6.5, 4.5)]);
  z = wirf(z);
  const f = z.spieler[0];
  for (let t = 1; t < K.dauer; t++) { // der Wurf-Tick zählt als erster Tick im Kreis
    z = Kern.tick(z, [{}]);
    const g = z.geschosse[0];
    assert.ok(g, "Tick " + t);
    assert.ok(Math.abs(Math.hypot(g.x - f.x, g.y - f.y) - K.radius) < 1e-9, "auf dem Kreis um die Figur");
  }
  assert.equal(z.gegner[0].leben, 1000, "während des Kreisens kein Treffer");
  z = Kern.tick(z, [{}]);
  z = Kern.tick(z, [{}]);
  assert.ok(z.geschosse[0].vx > 0 && Math.abs(z.geschosse[0].vy) < 1e-9, "fliegt in Wurfrichtung");
  z = leer(z, 40);
  assert.ok(z.gegner[0].leben < 1000, "und trifft danach");
});

test("Wenn die Fernlenkung da ist, dann lenken die Richtungstasten nur die Flieger der eigenen Figur", () => {
  const zwei = () => {
    const z = Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel" });
    const a = { ...z.spieler[0], herzen: 99, herzenMax: 99, fernlenkung: 1 };
    return { ...z, ruhe: 100000, gegner: [], spieler: [a, { ...a, y: a.y + 2 }] };
  };
  let z = zwei();
  z = Kern.tick(z, [{ werfen: true, ziel: ZIEL }, {}]);
  assert.equal(z.geschosse.length, 1);
  const vy0 = z.geschosse[0].vy;
  const vorbei = leer(z, 10, {}); // keine Taste: gerade
  assert.equal(vorbei.geschosse[0].vy, vy0);
  let a = z, b = z;
  for (let t = 0; t < 10; t++) {
    a = Kern.tick(a, [{}, { unten: true }]); // die andere Figur drückt: keine Wirkung
    b = Kern.tick(b, [{ unten: true }, {}]); // der Besitzer drückt: lenkt nach unten
  }
  assert.equal(a.geschosse[0].vy, vy0, "fremde Taste lenkt nicht");
  assert.ok(b.geschosse[0].vy > vy0 + 0.05, "eigene Taste lenkt");
  assert.ok(Math.abs(Math.hypot(b.geschosse[0].vx, b.geschosse[0].vy) - Math.hypot(z.geschosse[0].vx, z.geschosse[0].vy)) < 1e-9, "das Tempo bleibt");
});

test("Wenn der Schwebe-Flieger geworfen wird, dann bleibt er stehen, solange die Wurftaste gehalten wird, und fliegt beim Loslassen (oder nach der Höchstzeit) weiter", () => {
  const S = Kern.SCHAETZE.schwebeFlieger.flug;
  let z = start({ schwebe: 1, abklingWurf: 1000 }); // nur ein Wurf
  z = wirf(z);
  const x0 = z.geschosse[0].x;
  z = leer(z, 20, { werfen: true, ziel: ZIEL });
  assert.equal(z.geschosse[0].x, x0, "steht");
  z = Kern.tick(z, [{ ziel: ZIEL }]);
  z = Kern.tick(z, [{ ziel: ZIEL }]);
  assert.ok(z.geschosse[0].x > x0, "fliegt nach dem Loslassen");
  let h = start({ schwebe: 1, abklingWurf: 1000 });
  h = wirf(h);
  h = leer(h, S.max + 5, { werfen: true, ziel: ZIEL });
  assert.ok(h.geschosse[0].x > x0 + 0.5, "nach der Höchstzeit fliegt er auch bei gehaltener Taste");
});

test("Wenn Wurfart, Fächer, Navi, Doppelwurf und alle Flugbahnen zusammentreffen, dann gibt es keinen Absturz, und zwei Läufe gleichen sich Tick für Tick", () => {
  const alles = { wurfart: "bumerang", aufladen: 1, kreisel: 1, fernlenkung: 1, schwebe: 1, faecher: 1, lenkt: 1, durchschlag: 1, abprall: 1, doppelwurf: 300, wurfSchaden: 3 };
  const einLauf = () => {
    let z = start(alles, [heft(1, 12.5, 3.5, 200), heft(2, 14.5, 6.5, 200)]);
    const protokoll = [];
    for (let t = 0; t < 400; t++) {
      const e = { werfen: t % 70 < 45, ziel: { x: 10.5 + (t % 7), y: 3.5 + (t % 5) }, oben: t % 30 < 8, unten: t % 30 > 20, rechts: t % 50 < 10 };
      z = Kern.tick(z, [e]);
      protokoll.push(JSON.stringify([z.geschosse, z.spieler[0].lade]));
      assert.ok(z.geschosse.every((g) => Number.isFinite(g.x) && Number.isFinite(g.y) && Number.isFinite(g.vx) && Number.isFinite(g.vy)), "Tick " + t);
    }
    return protokoll;
  };
  assert.deepEqual(einLauf(), einLauf());
});

test("Wenn die Gegenstände im Endgegner-Raum benutzt werden, dann wirken sie wie sonst (Regel: –, nicht betroffen)", () => {
  const boss = ["####################", "#..................#", "#..................#", "#..S.........B.....#", "#..................#", "####################"];
  let z = Kern.neuesSpiel(1, { raum: boss, phase: "spiel" });
  z = { ...z, ruhe: 0, spieler: [{ ...z.spieler[0], herzen: 99, herzenMax: 99, wurfart: "bumerang", kreisel: 1, fernlenkung: 1, schwebe: 1, wurfSchaden: 3 }] };
  const leben0 = z.gegner[0].leben;
  for (let t = 0; t < 600; t++) z = Kern.tick(z, [{ werfen: true, ziel: { x: 13.5, y: 3.5 } }]);
  assert.ok(z.gegner.length === 0 || z.gegner[0].leben < leben0, "der Endgegner nimmt Schaden");
});

test("Wenn die Werte-Übersicht berechnet wird, dann nennt sie Wurfart und die Schätze dieses Tickets", () => {
  let z = start({ wurfart: "bumerang", aufladen: 1, gesammelt: { bumerang: 1, aufladewurf: 1 } });
  const w = Werte.berechne(z.spieler[0]);
  assert.equal(w.wurfart.name, "Bumerang-Lineal");
  assert.deepEqual(w.gegenstaende.map((e) => e.typ).sort(), ["aufladewurf", "bumerang"]);
  assert.equal(Werte.berechne(start().spieler[0]).wurfart, null);
});

test("Wenn Wurfart und Werte-Items (#55) zusammentreffen, dann wirken Wälzer und Ladung beide auf den Flieger und der Flieger nach hinten bekommt dieselbe Flugbahn", () => {
  const A = Kern.SCHAETZE.aufladewurf.flug, W = Kern.SCHAETZE.dickerWaelzer.parameter;
  let z = start({ aufladen: 1, waelzer: 1, wurfart: "bumerang", rueck: 1, wurfSchaden: 4 });
  for (let i = 0; i < A.max; i++) z = wirf(z);
  z = Kern.tick(z, [{ ziel: ZIEL }]); // loslassen
  const vorn = z.geschosse.find((g) => !g.rueck), hinten = z.geschosse.find((g) => g.rueck);
  assert.ok(vorn && hinten, "zwei Flieger");
  assert.ok(Math.abs(vorn.radius - Kern.GESCHOSS_RADIUS * W.gross * (1 + A.groesse)) < 1e-9, "Radius = Wälzer mal volle Ladung");
  assert.ok(vorn.bumerang && hinten.bumerang, "beide sind Bumerangs");
  assert.ok(hinten.vx < 0 && vorn.vx > 0);
  assert.ok(z.spieler[0].abklingzeitWurf > (z.spieler[0].abklingWurf ?? 0), "der Wälzer verlängert die Abklingzeit auch beim geladenen Wurf");
});
