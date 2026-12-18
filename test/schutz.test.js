// #58 Schutz und Geschoss-Abwehr: Notfallknopf, Alarmfolie, Schutzumschlag, Abfangflieger, Löschpapier-Flieger, Lineal-Parade.
// Nahtstelle: Kern.neuesSpiel und Kern.tick (Datensätze Kern.SCHAETZE und Kern.FAEHIGKEITEN); dazu Gleichschritt (Bit 10), Meldung.erwartet und Werte.berechne.
const { test, assert, Kern, ticks } = require("./hilfen.js");
const Meldung = require("../js/meldung.js");
const Werte = require("../js/werte.js");
const G = require("../js/gleichschritt.js");

const SCHAETZE_NEU = ["notfallknopf", "schutzumschlag", "abfangflieger"];
const KARTEN_NEU = ["alarmfolie", "loeschpapierFlieger", "linealParade"];
const RAUM = ["################", "#..............#", "#.S............#", "#..............#", "#..............#", "################"];
const NOTFALL = [{ notfall: true }];
// Ein gegnerisches Geschoss: fliegt von rechts auf die Figur bei (2.5, 2.5) zu
const feind = (x, y, vx = -0.1, vy = 0) => ({ x, y, vx, vy, radius: 0.12, schaden: 1, von: "gegner" });
const heft = (id, x, y) => ({ id, typ: "vokabelheft", x, y, leben: 500, blinken: 0, aufmerksam: 99999 });
function mit(felder = {}, geschosse = [], gegner = [], anzahl = 1) {
  const z = Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel" });
  const f = (nr) => ({ ...z.spieler[0], x: 2.5 + nr, herzen: 5, herzenMax: 5, ...felder });
  return { ...z, ruhe: 0, spieler: Array.from({ length: anzahl }, (_, nr) => f(nr)), gegner, geschosse, raum: { ...z.raum, tuerenZu: gegner.length > 0 } };
}
const gegnerische = (z) => z.geschosse.filter((g) => g.von === "gegner");

test("Wenn die Datensätze stehen, dann hat jedes der sechs Items Name, Wirkung und ein Bild unter grafik/items/<id>.png (in der Liste fehlender Assets)", () => {
  const pfade = Meldung.erwartet(Kern).map((e) => e.pfad);
  for (const k of SCHAETZE_NEU) { assert.ok(Kern.SCHAETZE[k].name && Kern.SCHAETZE[k].beschreibung && Kern.SCHAETZE[k].farbe, k); assert.equal(Kern.SCHAETZE[k].bild, "items/" + k); assert.ok(pfade.includes("items/" + k + ".png"), k); }
  for (const k of KARTEN_NEU) { assert.ok(Kern.FAEHIGKEITEN[k].name && Kern.FAEHIGKEITEN[k].beschreibung && Kern.FAEHIGKEITEN[k].farbe, k); assert.equal(Kern.FAEHIGKEITEN[k].bild, "items/" + k); assert.ok(pfade.includes("items/" + k + ".png"), k); }
  for (const k of [...SCHAETZE_NEU, ...KARTEN_NEU]) assert.equal([Kern.GEGENSTAENDE, Kern.AKTIVE, Kern.SELTENE].filter((t) => t[k]).length, 0, k + " kollidiert nicht");
  assert.equal(Kern.FAEHIGKEITEN.loeschpapierFlieger.maxStufe, 3, "drei Stufen");
});

test("Wenn die Taste Notfall gedrückt wird, dann kodiert Bit 10 sie, die Leitung nimmt sie an und die Vorhersage übernimmt sie nicht in den nächsten Schritt", () => {
  const bits = G.kodiere({ notfall: true });
  assert.equal(bits[0], 1024);
  assert.equal(G.dekodiere(bits).notfall, true);
  assert.equal(G.dekodiere(G.kodiere({ rechts: true })).notfall, false);
  assert.equal(G.zugGueltig(bits), true);
  assert.equal(G.zugGueltig([2047, 0, 0, 0]), true);
  assert.equal(G.zugGueltig([2048, 0, 0, 0]), false);
});

test("Wenn die Figur den Notfallknopf hat und die Taste drückt, dann verschwinden alle gegnerischen Geschosse, ihre eigenen Flieger bleiben, und eine Ladung ist verbraucht", () => {
  const eigener = { x: 5, y: 4, vx: 0.2, vy: 0, radius: 0.12, schaden: 1, figur: 0 };
  const z0 = mit({ notfallMax: 1 }, [feind(9, 2.5), feind(9, 3.5), feind(9, 4.5), eigener]);
  const z = Kern.tick(z0, NOTFALL);
  assert.equal(gegnerische(z).length, 0);
  assert.equal(z.geschosse.length, 1, "der eigene Flieger bleibt");
  assert.equal(z.spieler[0].notfallBenutzt, 1);
  assert.equal(Kern.notfallVorrat(z.spieler[0], 0), 0);
  assert.equal(z.spieler[0].notfallZeigen, Kern.NOTFALL_ZEIGEN, "Anzeige läuft");
  assert.equal(gegnerische(Kern.tick(z0, [{}])).length, 3, "ohne Taste bleiben sie");
});

test("Wenn die Figur keinen Notfallknopf hat oder der Vorrat leer ist, dann tut die Taste nichts; ohne gegnerisches Geschoss bleibt die Ladung", () => {
  assert.equal(gegnerische(Kern.tick(mit({}, [feind(9, 2.5)]), NOTFALL)).length, 1, "ohne Knopf");
  assert.equal(gegnerische(Kern.tick(mit({ notfallMax: 1, notfallBenutzt: 1 }, [feind(9, 2.5)]), NOTFALL)).length, 1, "Vorrat leer");
  const leer = Kern.tick(mit({ notfallMax: 1 }, []), NOTFALL);
  assert.ok(!leer.spieler[0].notfallBenutzt, "kein Geschoss: die Ladung bleibt");
});

test("Wenn eine neue Etage beginnt, dann ist der Vorrat wieder voll; in Schule 2 sind es zwei Ladungen, in Schule 1 eine", () => {
  const s = { notfallMax: 1 };
  assert.equal(Kern.notfallVorrat(s, 0), 1);
  assert.equal(Kern.notfallVorrat(s, 1), 2);
  assert.equal(Kern.notfallVorrat({ notfallMax: 1, notfallBenutzt: 1 }, 1), 1);
  const treppe = ["##########", "#S.......#", "#........#", "#.......t#", "##########"];
  const z0 = Kern.neuesSpiel(1, { raum: treppe, phase: "spiel", ebene: 1 });
  const z1 = { ...z0, ruhe: 0, spieler: z0.spieler.map((f) => ({ ...f, notfallMax: 1, notfallBenutzt: 1, x: 8.5, y: 3.5 })) };
  const unten = Kern.tick(z1, [{}]);
  assert.equal(unten.ebene, 0, "eine Etage tiefer");
  assert.equal(unten.spieler[0].notfallBenutzt, 0, "Vorrat zurück");
  assert.equal(Kern.notfallVorrat(unten.spieler[0], unten.schule), 1);
});

test("Wenn im Koop eine Figur die Taste drückt, dann zählt nur ihr eigener Vorrat", () => {
  const z = Kern.tick(mit({ notfallMax: 1 }, [feind(9, 2.5)], [], 2), [{}, { notfall: true }]);
  assert.ok(!z.spieler[0].notfallBenutzt);
  assert.equal(z.spieler[1].notfallBenutzt, 1);
  assert.equal(gegnerische(z).length, 0, "die Geschosse sind trotzdem für alle weg");
});

test("Wenn die Figur den Schutzumschlag hat, dann fängt er den ersten Treffer je Raum ab (kein Schaden), der zweite kostet ein Herz", () => {
  const z0 = mit({ umschlag: 1 }, [feind(2.9, 2.5, -0.1)]);
  const z1 = Kern.tick(z0, [{}]);
  assert.equal(z1.spieler[0].herzen, 5, "kein Schaden");
  assert.equal(z1.spieler[0].umschlagWeg, true);
  assert.ok(z1.spieler[0].unverwundbar > 0, "danach kurz unverwundbar wie nach einem Treffer");
  const z2 = Kern.tick({ ...z1, spieler: z1.spieler.map((s) => ({ ...s, unverwundbar: 0 })), geschosse: [feind(2.9, 2.5, -0.1)] }, [{}]);
  assert.equal(z2.spieler[0].herzen, 4, "der zweite Treffer zählt");
  const beruehrung = Kern.tick({ ...mit({ umschlag: 1 }, [], [heft(1, 2.7, 2.5)]), ruhe: 0 }, [{}]);
  assert.equal(beruehrung.spieler[0].herzen, 5, "auch eine Berührung wird abgefangen");
  assert.equal(beruehrung.spieler[0].umschlagWeg, true);
});

test("Wenn ein neuer Raum betreten wird, dann wirkt der Schutzumschlag wieder", () => {
  const z0 = Kern.neuesSpiel(2, { stockwerk: Kern.MINI_STOCKWERK, phase: "spiel" });
  const z1 = { ...z0, ruhe: 0, gegner: [], raum: { ...z0.raum, tuerenZu: false }, spieler: z0.spieler.map((s) => ({ ...s, umschlag: 1, umschlagWeg: true, alarm: 1, alarmWeg: true, x: 19.5, y: 5.5 })) };
  const z = Kern.tick(z1, [{ rechts: true }]);
  assert.notEqual(z.stockwerk.aktuell, z0.stockwerk.aktuell, "anderer Raum");
  assert.equal(z.spieler[0].umschlagWeg, false);
  assert.equal(z.spieler[0].alarmWeg, false);
});

test("Wenn die Figur die Alarmfolie und einen Notfallknopf hat und getroffen wird, dann löst er einmal je Raum aus", () => {
  const z0 = mit({ notfallMax: 1, alarm: 1, notfallBenutzt: 0 }, [feind(2.9, 2.5, -0.1), feind(9, 4.5), feind(9, 1.5)]);
  const z1 = Kern.tick(z0, [{}]);
  assert.equal(z1.spieler[0].herzen, 4, "der Treffer zählt");
  assert.equal(gegnerische(z1).length, 0, "alle anderen sind weg");
  assert.equal(z1.spieler[0].alarmWeg, true);
  assert.equal(z1.spieler[0].notfallBenutzt, 1);
  const z2 = Kern.tick({ ...z1, spieler: z1.spieler.map((s) => ({ ...s, unverwundbar: 0, notfallBenutzt: 0 })), geschosse: [feind(2.9, 2.5, -0.1), feind(9, 4.5)] }, [{}]);
  assert.equal(gegnerische(z2).length, 1, "im selben Raum kein zweites Mal");
});

test("Wenn der Vorrat leer ist oder die Figur keinen Knopf hat, dann tut die Alarmfolie nichts; der Schutzumschlag-Treffer löst sie nicht aus", () => {
  const ohne = Kern.tick(mit({ alarm: 1 }, [feind(2.9, 2.5, -0.1), feind(9, 4.5)]), [{}]);
  assert.equal(gegnerische(ohne).length, 1);
  const leer = Kern.tick(mit({ notfallMax: 1, notfallBenutzt: 1, alarm: 1 }, [feind(2.9, 2.5, -0.1), feind(9, 4.5)]), [{}]);
  assert.equal(gegnerische(leer).length, 1);
  const umschlag = Kern.tick(mit({ notfallMax: 1, alarm: 1, umschlag: 1 }, [feind(2.9, 2.5, -0.1), feind(9, 4.5)]), [{}]);
  assert.equal(umschlag.spieler[0].herzen, 5);
  assert.equal(gegnerische(umschlag).length, 1, "abgefangen ist kein Treffer");
  assert.ok(!umschlag.spieler[0].alarmWeg);
});

test("Wenn die Alarmfolie angeboten wird, dann nur an eine Figur mit Notfallknopf", () => {
  const typen = (s) => { const mengen = new Set(); for (let n = 1; n < 60; n++) { const z = Kern.tick({ ...mit(s), zufall: n * 7919, spieler: [{ ...mit(s).spieler[0], erfahrung: 9999 }] }, [{}]); (z.auswahl || []).forEach((t) => mengen.add(t)); } return mengen; };
  assert.ok(!typen({}).has("alarmfolie"), "ohne Knopf nie");
  assert.ok(typen({ notfallMax: 1 }).has("alarmfolie"), "mit Knopf kommt sie vor");
});

test("Wenn ein Flieger mit Abfang ein gegnerisches Geschoss berührt, dann zerstört er es und ist nach der festgelegten Zahl verbraucht", () => {
  const anzahl = Kern.SCHAETZE.abfangflieger.parameter.anzahl;
  const flieger = { x: 6, y: 3, vx: 0.05, vy: 0, radius: 0.12, schaden: 1, figur: 0, abfang: anzahl };
  const z0 = mit({ abfang: 1 }, [flieger, feind(6.3, 3, -0.1), feind(6.8, 3, -0.1), feind(7.0, 3, -0.1)]);
  const z1 = Kern.tick(z0, [{}]);
  assert.equal(gegnerische(z1).length, 2, "eines zerstört");
  assert.equal(z1.geschosse.find((g) => g.von !== "gegner").abfang, anzahl - 1);
  const z2 = ticks(z1, [{}], 3);
  assert.equal(z2.geschosse.filter((g) => g.von !== "gegner").length, 0, "verbraucht");
  assert.ok(gegnerische(z2).length >= 1, "das dritte fliegt weiter");
});

test("Wenn ein schneller Flieger und ein schnelles Geschoss in einem Tick aneinander vorbeifliegen, dann treffen sie sich trotzdem", () => {
  const flieger = { x: 5, y: 3, vx: 0.3, vy: 0, radius: 0.12, schaden: 1, figur: 0, abfang: 2 };
  const z = Kern.tick(mit({}, [flieger, feind(5.4, 3, -0.3)]), [{}]);
  assert.equal(gegnerische(z).length, 0);
});

test("Wenn die Figur den Abfangflieger hat und wirft, dann tragen die Flieger das Merkmal", () => {
  const z = Kern.tick(mit({ abfang: 1 }), [{ werfen: true, ziel: { x: 9, y: 2.5 } }]);
  assert.equal(z.geschosse[0].abfang, Kern.SCHAETZE.abfangflieger.parameter.anzahl);
  const z2 = Kern.tick(mit({ frisst: 2 }), [{ werfen: true, ziel: { x: 9, y: 2.5 } }]);
  assert.equal(z2.geschosse[0].frisst, 2);
});

test("Wenn ein Löschpapier-Flieger Geschosse frisst, dann wird er größer und stärker (bis zur Höchstzahl der Stufe) und bleibt erhalten", () => {
  const P = Kern.FAEHIGKEITEN.loeschpapierFlieger.parameter;
  const flieger = { x: 6, y: 3, vx: 0, vy: 0, radius: 0.12, schaden: 2, figur: 0, frisst: 1 };
  const feinde = [0, 1, 2, 3].map((k) => feind(6.2 + k * 0.01, 3, -0.02));
  const z = Kern.tick(mit({}, [flieger, ...feinde]), [{}]);
  const f = z.geschosse.find((g) => g.von !== "gegner");
  assert.ok(f, "bleibt erhalten");
  assert.equal(gegnerische(z).length, 0);
  assert.equal(f.gefressen, 4);
  assert.ok(Math.abs(f.radius - (0.12 + P.max[0] * P.wachs)) < 1e-9, "wächst nur bis zur Höchstzahl: " + f.radius);
  assert.ok(Math.abs(f.schaden - (2 + P.max[0] * P.plus[0])) < 1e-9, "Schaden: " + f.schaden);
  assert.ok(P.max[2] > P.max[0] && P.plus[2] > P.plus[0], "höhere Stufen fressen mehr und werden stärker");
});

test("Wenn ein Flieger beides hat (Abfang und Fressen), dann gilt das Fressen und er wird nicht verbraucht", () => {
  const flieger = { x: 6, y: 3, vx: 0, vy: 0, radius: 0.12, schaden: 1, figur: 0, abfang: 1, frisst: 1 };
  const z = Kern.tick(mit({}, [flieger, feind(6.2, 3, -0.02), feind(6.2, 3.05, -0.02)]), [{}]);
  assert.equal(z.geschosse.filter((g) => g.von !== "gegner").length, 1);
});

test("Wenn der Schlag der Lineal-Parade ein gegnerisches Geschoss berührt, dann dreht es um und schadet Gegnern", () => {
  const g = heft(1, 9.5, 2.5);
  const z0 = mit({ parade: 1, wurfSchaden: 2 }, [feind(3.4, 2.5, -0.1)], [g]);
  const z1 = Kern.tick(z0, [{ schlagen: true, ziel: { x: 9, y: 2.5 } }]);
  const umgedreht = z1.geschosse.find((s) => s.abgelenkt);
  assert.ok(umgedreht, "umgedreht");
  assert.equal(umgedreht.von, "spieler");
  assert.ok(umgedreht.vx > 0, "fliegt zurück");
  assert.equal(umgedreht.schaden, 2);
  assert.equal(z1.spieler[0].herzen, 5, "die Figur bleibt heil");
  const z2 = ticks(z1, [{}], 70);
  assert.ok(z2.gegner[0].leben < 500, "es hat den Gegner getroffen");
});

test("Wenn die Figur keine Parade hat oder nicht schlägt, dann ändert sich nichts am Geschoss", () => {
  const z0 = mit({}, [feind(3.4, 2.5, -0.1)]);
  assert.equal(Kern.tick(z0, [{ schlagen: true, ziel: { x: 9, y: 2.5 } }]).geschosse.filter((s) => s.abgelenkt).length, 0);
  const z1 = mit({ parade: 1 }, [feind(3.4, 2.5, -0.1)]);
  assert.equal(Kern.tick(z1, [{}]).geschosse.filter((s) => s.abgelenkt).length, 0);
});

test("Wenn die Pausenklingel aufgehoben wird, dann nutzt sie dieselbe Löschfunktion wie der Notfallknopf", () => {
  const z0 = mit({}, [feind(9, 2.5), feind(9, 3.5)]);
  const z = Kern.tick({ ...z0, gegenstaende: [{ id: 0, typ: "pausenklingel", x: 2.5, y: 2.5 }] }, [{}]);
  assert.equal(gegnerische(z).length, 0);
});

test("Wenn die Werte-Übersicht berechnet wird, dann stehen Notfallvorrat, Umschlag, Alarmfolie, Abfang, Fressen und Parade darin", () => {
  const leer = Werte.berechne(mit({}).spieler[0], 0);
  assert.deepEqual(leer.schutz, []);
  const s = mit({ notfallMax: 1, notfallBenutzt: 1, umschlag: 1, umschlagWeg: true, alarm: 1, abfang: 1, frisst: 2, parade: 1 }).spieler[0];
  const w = Werte.berechne(s, 1);
  assert.equal(w.schutz.length, 6);
  assert.match(w.schutz[0], /Notfallknopf 1 von 2/);
  assert.match(w.schutz[1], /weg/);
  assert.match(w.schutz.join(" "), /Stufe 2/);
  const alle = Werte.alle({ ...mit({ notfallMax: 1 }), schule: 1 });
  assert.match(alle[0].schutz[0], /2 von 2/);
});

test("Wenn die Gegenstände aufgehoben werden, dann wirken die Felder; Schätze und Karten zählen in gesammelt", () => {
  for (const [t, feld] of [["notfallknopf", "notfallMax"], ["schutzumschlag", "umschlag"], ["abfangflieger", "abfang"]]) {
    const z0 = mit({});
    const z = Kern.tick({ ...z0, gegenstaende: [{ id: 0, typ: t, x: 2.5, y: 2.5 }] }, [{}]);
    assert.equal(z.spieler[0][feld], 1, t);
    assert.equal(z.spieler[0].gesammelt[t], 1, t);
  }
});

test("Wenn zwei Rechner dieselbe Eingabefolge mit Notfall, Fressen und Parade spielen, dann ist die Prüfsumme gleich", () => {
  const laufe = () => {
    let z = mit({ notfallMax: 1, umschlag: 1, alarm: 1, frisst: 2, parade: 1, abfang: 1 }, [feind(9, 2.5), feind(9, 3.5)], [heft(1, 9.5, 2.5)], 2);
    for (let n = 0; n < 300; n++) z = Kern.tick(z, [G.dekodiere(G.kodiere({ notfall: n === 40, werfen: n % 5 === 0, schlagen: n % 11 === 0, ziel: { x: 9.5, y: 2.5 } })), {}]);
    return G.pruefsumme(z);
  };
  assert.equal(laufe(), laufe());
});
