// #69 Aktive Gegenstände IV: Taschengeld-Blitz, Snackautomat, Fundbüro, Zettelpost, Klassensprecher, Konfetti-Ring. Nahtstelle: Kern.tick (Zustand + Eingabe gibt neuen Zustand).
const { test, assert, Kern, ticks, bossKampf, glocke } = require("./hilfen.js");
const Werte = require("../js/werte.js");
const Meldung = require("../js/meldung.js");
const Bilder = require("../js/bilder.js");

const A = Kern.AKTIVE;
const NEU = ["taschengeld", "snackautomat", "fundbuero", "zettelpost", "klassensprecher"];
const RAUM = ["################", "#..............#", "#.S............#", "#..............#", "#..............#", "################"]; // Figur bei (2.5, 2.5)
const heft = (id, x, y, felder) => ({ id, typ: "vokabelheft", x, y, leben: 500, blinken: 0, aufmerksam: 99999, ...felder });
function mit(typ, gegner = [], felder = {}, zwei = false) {
  const z = Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel", spielerAnzahl: zwei ? 2 : 1 });
  const s = { ...z.spieler[0], herzen: 99, herzenMax: 99, aktiv: typ, ladung: typ ? A[typ].ladung : 0, ...felder };
  const spieler = zwei ? [s, { ...z.spieler[1], x: 4.5, y: 3.5, herzen: 5, herzenMax: 5, aktiv: "gong", ladung: 0 }] : [s];
  return { ...z, ruhe: 0, spieler, gegner, raum: { ...z.raum, tuerenZu: gegner.length > 0 } };
}
const AUS = [{ aktiv: true, ziel: { x: 8.5, y: 2.5 } }];

test("Wenn die Datensätze geladen sind, dann haben die fünf Gegenstände Name, Ladung, Effekt, Regel, Bildpfad und freie Schlüssel", () => {
  assert.deepEqual(NEU.map((t) => A[t].ladung), [2, 1, 2, 4, 5]);
  assert.deepEqual(NEU.map((t) => A[t].endgegner), ["wirkt", "gesperrt", "wirkt", "wirkt", "nicht"]);
  for (const t of NEU.concat(["konfettiRing"])) {
    const d = A[t] || Kern.FAEHIGKEITEN[t];
    assert.ok(d.name && d.beschreibung && d.farbe, t);
    assert.equal(d.bild, "items/" + t);
  }
  for (const t of NEU) for (const satz of [Kern.GEGENSTAENDE, Kern.FAEHIGKEITEN, Kern.SELTENE, Kern.SCHAETZE]) assert.equal(satz[t], undefined, t + " kollidiert");
  for (const satz of [Kern.GEGENSTAENDE, Kern.SELTENE, Kern.SCHAETZE, A]) assert.equal(satz.konfettiRing, undefined);
});

test("Wenn der Taschengeld-Blitz ausgelöst wird und 3 Münzen da sind, dann werden sie abgezogen und alle Gegner nehmen 8 Schaden", () => {
  const z = Kern.tick(mit("taschengeld", [heft(0, 6, 2.5), heft(1, 10, 4)], { muenzen: 5 }), AUS);
  assert.equal(z.spieler[0].muenzen, 2);
  assert.equal(z.spieler[0].ladung, 0);
  assert.deepEqual(z.gegner.map((g) => g.leben), [492, 492]);
});

test("Wenn der Taschengeld-Blitz ausgelöst wird und weniger als 3 Münzen da sind, dann gibt es ein Signal und die Ladung bleibt", () => {
  const z = Kern.tick(mit("taschengeld", [heft(0, 6, 2.5)], { muenzen: 2 }), AUS);
  assert.equal(z.spieler[0].muenzen, 2);
  assert.equal(z.spieler[0].ladung, A.taschengeld.ladung);
  assert.ok(z.spieler[0].signal > 0);
  assert.equal(z.gegner[0].leben, 500);
});

test("Wenn der Taschengeld-Blitz im Raum mit dem Endgegner ausgelöst wird, dann nimmt der Endgegner 8 Schaden (Regel wirkt)", () => {
  const b = bossKampf();
  const s = { ...b.spieler[0], aktiv: "taschengeld", ladung: 2, muenzen: 3 };
  const z = Kern.tick({ ...b, ruhe: 0, spieler: [s] }, AUS);
  assert.equal(glocke(z).leben, glocke(b).leben - 8);
  assert.equal(z.spieler[0].muenzen, 0);
});

test("Wenn der Snackautomat ausgelöst wird, dann kostet er 1 Münze und der Kern-Zufall entscheidet; über viele Zufallsstände kommen alle drei Ausgänge vor", () => {
  const aus = new Set();
  for (let zufall = 1; zufall <= 120; zufall++) { // 120 statt 60: das Herz kommt seltener (Gewicht 3 von 20)
    const z0 = { ...mit("snackautomat", [heft(0, 14, 4)], { muenzen: 1, herzen: 3, herzenMax: 5 }), zufall };
    const z = Kern.tick(z0, AUS), s = z.spieler[0];
    assert.equal(s.ladung, 0);
    assert.ok(Number.isInteger(s.herzen), "Herzen bleiben ganzzahlig: " + s.herzen);
    if (s.herzen === 3 + A.snackautomat.herz && s.muenzen === 0) aus.add("herz");
    else if (s.herzen === 3 && s.muenzen === 2) aus.add("muenzen");
    else if (s.herzen === 3 && s.muenzen === 0) aus.add("nichts");
    else assert.fail("unerwartet: " + s.herzen + " / " + s.muenzen);
    assert.equal(JSON.stringify(Kern.tick(z0, AUS).spieler[0]), JSON.stringify(s), "gleicher Zustand, gleiches Ergebnis");
  }
  assert.deepEqual([...aus].sort(), ["herz", "muenzen", "nichts"]);
});

test("Wenn der Snackautomat keine Münze findet, dann Signal und Ladung bleibt; im Raum mit dem Endgegner ist er gesperrt", () => {
  const z = Kern.tick(mit("snackautomat", [heft(0, 14, 4)], { muenzen: 0 }), AUS);
  assert.ok(z.spieler[0].signal > 0 && z.spieler[0].ladung === 1);
  const b = bossKampf();
  const w = Kern.tick({ ...b, ruhe: 0, spieler: [{ ...b.spieler[0], aktiv: "snackautomat", ladung: 1, muenzen: 4 }] }, AUS);
  assert.ok(w.spieler[0].signal > 0 && w.spieler[0].ladung === 1 && w.spieler[0].muenzen === 4);
});

test("Wenn das Fundbüro ausgelöst wird, dann gehen Münzen und Gegenstände im Raum sofort an die Figur; Kioskware und aktive Gegenstände bleiben", () => {
  const z0 = mit("fundbuero", [heft(0, 14, 4)]);
  const gegenstaende = [{ id: 1, typ: "muenze", wert: 2, x: 12, y: 4 }, { id: 2, typ: "stift", x: 13, y: 1.5 }, { id: 3, typ: "herz", x: 9, y: 3, preis: 8 }, { id: 4, typ: "gong", x: 7, y: 4 }];
  const z = Kern.tick({ ...z0, gegenstaende }, AUS);
  assert.equal(z.spieler[0].muenzen, 2);
  assert.equal(z.spieler[0].gesammelt.stift, 1);
  assert.deepEqual(z.gegenstaende.map((g) => g.id), [3, 4]);
  assert.equal(z.spieler[0].ladung, 0);
});

test("Wenn das Fundbüro nichts findet, dann Signal und die Ladung bleibt; die Beute des Endgegners holt es auch", () => {
  const leer = Kern.tick(mit("fundbuero", [heft(0, 14, 4)]), AUS);
  assert.ok(leer.spieler[0].signal > 0 && leer.spieler[0].ladung === 2);
  const b = bossKampf();
  const beute = [{ id: 7, typ: "muenze", wert: 10, x: 15, y: 8 }];
  const z = Kern.tick({ ...b, ruhe: 0, gegenstaende: beute, spieler: [{ ...b.spieler[0], aktiv: "fundbuero", ladung: 2 }] }, AUS);
  assert.equal(z.spieler[0].muenzen, 10);
});

test("Wenn die Zettelpost im Koop ausgelöst wird, dann bekommt die zweite Figur +1 Ladung (höchstens voll) und die erste 3 s Unverwundbarkeit", () => {
  const z0 = mit("zettelpost", [heft(0, 14, 4)], {}, true);
  const z = Kern.tick({ ...z0, spieler: [z0.spieler[0], { ...z0.spieler[1], aktiv: "klassenfoto", ladung: 1 }] }, [{ aktiv: true }, {}]);
  assert.equal(z.spieler[1].ladung, 2);
  assert.ok(z.spieler[0].unverwundbar >= 170);
  assert.equal(z.spieler[0].ladung, 0);
  const voll = Kern.tick({ ...z0, spieler: [z0.spieler[0], { ...z0.spieler[1], aktiv: "klassenfoto", ladung: 3 }] }, [{ aktiv: true }, {}]);
  assert.equal(voll.spieler[1].ladung, 3);
});

test("Wenn die Zettelpost allein ausgelöst wird (oder der Partner am Boden liegt), dann bleibt die halbe Ladung; im Endgegner-Raum wirkt sie wie sonst", () => {
  const solo = Kern.tick(mit("zettelpost", [heft(0, 14, 4)]), AUS);
  assert.equal(solo.spieler[0].ladung, 2);
  const z0 = mit("zettelpost", [heft(0, 14, 4)], {}, true);
  const tot = Kern.tick({ ...z0, spieler: [z0.spieler[0], { ...z0.spieler[1], herzen: 0 }] }, [{ aktiv: true }, {}]);
  assert.equal(tot.spieler[0].ladung, 2);
  const b = bossKampf();
  const w = Kern.tick({ ...b, ruhe: 0, spieler: [{ ...b.spieler[0], aktiv: "zettelpost", ladung: 4 }] }, AUS);
  assert.equal(w.spieler[0].ladung, 2);
});

test("Wenn der Klassensprecher ausgelöst wird, dann kämpft der nächste Gegner die Dauer lang für die Figur: er verletzt sie nicht und trifft den anderen Gegner", () => {
  const z0 = mit("klassensprecher", [heft(0, 3.2, 2.5), heft(1, 8, 2.5, { geblendet: 9999 })]); // der zweite steht still (geblendet), sonst liefe er zur Figur
  let z = Kern.tick(z0, AUS);
  assert.ok(z.gegner[0].team >= A.klassensprecher.dauer - 2);
  assert.ok(z.gegner[0].team > 0 && !(z.gegner[1].team > 0));
  assert.equal(z.spieler[0].ladung, 0);
  const herzen = z.spieler[0].herzen;
  z = ticks(z, [{}], 300);
  assert.equal(z.spieler[0].herzen, herzen, "der Verbündete verletzt die Figur nicht");
  assert.ok(z.gegner[1].leben < 500 - 5, "der andere Gegner leidet: " + z.gegner[1].leben);
  assert.ok(Math.abs(z.gegner[0].x - z.gegner[1].x) < 1.5, "der Verbündete läuft zum Gegner");
});

test("Wenn die Dauer des Klassensprechers abläuft, dann ist der Gegner wieder ein Gegner und verletzt die Figur", () => {
  let z = Kern.tick(mit("klassensprecher", [heft(0, 3.2, 2.5), heft(1, 14, 4.5)]), AUS);
  z = ticks(z, [{}], A.klassensprecher.dauer + 2);
  assert.ok(!(z.gegner[0].team > 0), "zurück");
  z = { ...z, gegner: z.gegner.map((g, k) => (k === 0 ? { ...g, x: 3.0, y: 2.5 } : g)), spieler: [{ ...z.spieler[0], x: 2.5, y: 2.5, unverwundbar: 0, herzen: 3 }], geschosse: [] };
  assert.ok(Kern.tick(z, [{}]).spieler[0].herzen < 3, "Berührung kostet wieder ein Herz");
});

test("Wenn nur der Endgegner im Raum ist, dann wirkt der Klassensprecher nicht auf ihn (Signal, Ladung bleibt), auf einen Helfer aber schon", () => {
  const b = bossKampf();
  const s = { ...b.spieler[0], aktiv: "klassensprecher", ladung: 5, x: 3, y: 3 };
  const nurBoss = Kern.tick({ ...b, ruhe: 0, gegner: [glocke(b)], spieler: [s] }, AUS);
  assert.ok(nurBoss.spieler[0].signal > 0 && nurBoss.spieler[0].ladung === 5);
  assert.ok(!(glocke(nurBoss).team > 0));
  const einHelfer = Kern.tick({ ...b, ruhe: 0, gegner: [glocke(b), heft(99, 5, 3)], spieler: [s] }, AUS);
  assert.ok(einHelfer.spieler[0].signal > 0, "ein einzelner Helfer hätte niemanden zum Bekämpfen");
  const mitHelfer = Kern.tick({ ...b, ruhe: 0, gegner: [glocke(b), heft(99, 5, 3), heft(98, 9, 9)], spieler: [s] }, AUS);
  assert.ok(mitHelfer.gegner.find((g) => g.id === 99).team > 0);
  assert.ok(!(glocke(mitHelfer).team > 0));
});

test("Wenn ein Verbündeter von Flieger oder Schlag getroffen wird, dann bleibt er unverletzt", () => {
  const z0 = Kern.tick(mit("klassensprecher", [heft(0, 6, 2.5), heft(1, 14, 4.5)]), AUS);
  const g = { x: 5.5, y: 2.5, vx: 0.2, vy: 0, radius: 0.2, schaden: 3, figur: 0 };
  const z = ticks({ ...z0, geschosse: [g] }, [{}], 3);
  assert.equal(z.gegner[0].leben, 500);
});

test("Wenn der Konfetti-Ring da ist und ein aktiver Gegenstand ausgelöst wird, dann fliegen 8 Flieger in acht verschiedene Richtungen; ohne Ring keine", () => {
  // (mit dem Klassenfoto gilt die Synergie Konfetti-Foto, #67: dann 16, siehe test/synergien-b.test.js; hier die Trillerpfeife)
  const ohne = Kern.tick(mit("trillerpfeife", [heft(0, 14, 4)]), AUS);
  assert.equal(ohne.geschosse.length, 0);
  const z = Kern.tick(mit("trillerpfeife", [heft(0, 14, 4)], { konfetti: 1 }), AUS);
  assert.equal(z.geschosse.length, 8);
  assert.equal(new Set(z.geschosse.map((g) => g.vx.toFixed(3) + "," + g.vy.toFixed(3))).size, 8);
  assert.ok(z.geschosse.every((g) => g.figur === 0));
  const nein = Kern.tick(mit("trillerpfeife", [heft(0, 14, 4)], { konfetti: 1, ladung: 0 }), AUS);
  assert.equal(nein.geschosse.length, 0, "ohne volle Ladung kein Konfetti");
});

test("Wenn die Fähigkeit Konfetti-Ring gewählt wird, dann setzt sie das Feld der Figur", () => {
  assert.deepEqual(Kern.FAEHIGKEITEN.konfettiRing.wirkung, { konfetti: 1 });
  assert.equal(Kern.FAEHIGKEITEN.konfettiRing.maxStufe, 1);
  assert.equal(Kern.neuesSpiel(1).spieler[0].konfetti, 0);
});

test("Wenn die Wundertüte einen der neuen Effekte zieht, dann läuft er ohne Absturz weiter (auch zwei Figuren, Endgegner)", () => {
  for (const zufall of Array.from({ length: 300 }, (_, k) => k + 1)) {
    const z0 = { ...mit("wundertuete", [heft(0, 3.4, 2.5), heft(1, 9, 4)], { muenzen: 6, konfetti: zufall % 2 }, true), zufall };
    let z = Kern.tick(z0, [{ aktiv: true }, {}]);
    z = ticks(z, [{}], 20);
    assert.ok(z.spieler.every((s) => Number.isFinite(s.herzen)));
  }
  const b = bossKampf();
  for (const zufall of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]) {
    const z = ticks({ ...b, zufall, ruhe: 0, spieler: [{ ...b.spieler[0], aktiv: "wundertuete", ladung: 4, muenzen: 9 }] }, [{ aktiv: true }], 30);
    assert.ok(z.spieler[0].herzen > 0);
  }
});

test("Wenn zwei Läufe mit denselben Eingaben gespielt werden, dann sind die Zustände mit den neuen Effekten gleich", () => {
  for (const typ of NEU) {
    const lauf = () => { let z = mit(typ, [heft(0, 3.4, 2.5), heft(1, 8, 3)], { muenzen: 6, konfetti: 1 }, true); z = Kern.tick(z, [{ aktiv: true }, {}]); return JSON.stringify(ticks(z, [{ ziel: { x: 8, y: 3 }, werfen: true }, {}], 200)); };
    assert.equal(lauf(), lauf(), typ);
  }
});

test("Wenn die Gegenstände nur im Datensatz stehen, dann erscheinen sie in der Liste fehlender Bilder und in der Werte-Übersicht", () => {
  const e = Meldung.erwartet(Kern, Bilder.DING_BILDER).map((x) => x.pfad);
  for (const t of NEU.concat(["konfettiRing"])) assert.ok(e.includes("items/" + t + ".png"), t);
  for (const t of NEU) {
    const w = Werte.berechne(mit(t).spieler[0]);
    assert.equal(w.aktiv.name, A[t].name);
    assert.equal(w.aktiv.max, A[t].ladung);
    assert.ok(w.aktiv.werte.length > 3, t + ": Werte");
  }
});

test("Wenn die Zettelpost im Power-Rausch die Figur unverwundbar macht, dann läuft der Rausch weiter (nur ein Treffer über nimmTreffer beendet ihn)", () => {
  const z0 = mit("zettelpost", [heft(0, 14, 4)], { rausch: 100, serie: 2 }, true);
  const z = Kern.tick(z0, [{ aktiv: true }, {}]);
  assert.ok(z.spieler[0].unverwundbar >= 170, "Zettelpost wirkt");
  assert.equal(z.spieler[0].rausch, 99);
  assert.equal(z.spieler[0].serie, 2);
  const getroffen = Kern.tick({ ...z0, spieler: [{ ...z0.spieler[0], x: 2.5, y: 2.5, unverwundbar: 0 }, z0.spieler[1]], gegner: [heft(0, 2.5, 2.5)] }, [{}, {}]);
  assert.equal(getroffen.spieler[0].rausch, Kern.RAUSCH.endetBeiTreffer ? 0 : 99, "eine Berührung ist ein Treffer");
  assert.equal(getroffen.spieler[0].serie, 0);
});
