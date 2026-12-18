// #63 Begleiter: Banknachbar, Klassenmaskottchen, Radiergummi-Kreis.
// Nahtstelle: Kern.neuesSpiel und Kern.tick (Datensatz Kern.BEGLEITER); dazu Meldung.erwartet und Werte.berechne.
const { test, assert, Kern, ticks } = require("./hilfen.js");
const Meldung = require("../js/meldung.js");
const Werte = require("../js/werte.js");
const Gleichlauf = require("../werkzeuge/gleichlauf.js");

const B = Kern.BEGLEITER;
const RAUM = ["####################", "#..................#", "#.S................#", "#..................#", "#..................#", "####################"];
const heft = (id, x, y, felder) => ({ id, typ: "vokabelheft", x, y, leben: 500, blinken: 0, aufmerksam: 99999, ...felder });
const boss = (id, x, y) => ({ id, typ: "schulglocke", x, y, leben: 740, blinken: 0, aufmerksam: 99999, phase: Object.keys(Kern.GEGNERTYPEN.schulglocke.phasen)[0] });
const schuss = (x, y) => ({ x, y, vx: 0.02, vy: 0, radius: 0.15, schaden: 1, von: "gegner" });
// Figur(en) mit Begleitern; die Gegner stehen still (ruhe), Figuren mit 5 Herzen
function mit(felder, gegner = [], anzahl = 1, mehr = {}) {
  const z = Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel" });
  const f = (nr) => ({ ...z.spieler[0], x: 4.5 + 4 * nr, y: 2.5, herzen: 5, herzenMax: 5, ...(felder[nr] || felder) });
  return { ...z, ruhe: 99999, spieler: Array.from({ length: anzahl }, (_, nr) => f(nr)), gegner, raum: { ...z.raum, tuerenZu: gegner.length > 0 }, ...mehr };
}
const NEU = ["banknachbar", "klassenmaskottchen", "radiergummikreis"];

test("Wenn die Datensätze stehen, dann haben die drei Begleiter Name, Wirkung, Endgegner-Regel und ein Bild unter grafik/items/<id>.png, und die Schlüssel kollidieren nicht", () => {
  const dort = (k) => [Kern.GEGENSTAENDE, Kern.FAEHIGKEITEN, Kern.AKTIVE, Kern.SELTENE, Kern.SCHAETZE].filter((t) => t[k]);
  assert.deepEqual(NEU.map((k) => dort(k).length), [1, 1, 1], "jeder Schlüssel steht in genau einem Datensatz");
  assert.deepEqual(NEU.map((k) => dort(k)[0] === Kern.GEGENSTAENDE), [true, true, false]);
  assert.ok(Kern.SCHAETZE.radiergummikreis);
  assert.deepEqual(NEU.map((k) => dort(k)[0][k].endgegner), ["–", "wirkt", "wirkt"]);
  for (const k of NEU) {
    const d = dort(k)[0][k];
    assert.ok(d.name && d.beschreibung && d.farbe, k);
    assert.equal(d.bild, "items/" + k);
    assert.equal(d.maxStufe, 1);
  }
  assert.equal(Kern.AKTIVE.radiergummikreis, undefined, "den Kreis gibt es nur einmal, nicht noch als aktiven Gegenstand");
  assert.equal(Kern.GEGENSTAENDE.klassenmaskottchen.wirkung.maskottchen, B.klassenmaskottchen.treffer);
});

test("Wenn das Bild fehlt, dann stehen alle drei in der Liste fehlender Assets", () => {
  const pfade = Meldung.erwartet(Kern).map((e) => e.pfad);
  for (const k of NEU) assert.ok(pfade.includes("items/" + k + ".png"), k);
});

test("Wenn die Werte-Übersicht offen ist, dann erscheinen die Begleiter bei der Figur, die sie hat", () => {
  let z = Kern.tick(mit({}), []);
  for (const k of ["banknachbar", "klassenmaskottchen"]) z = Kern.tick({ ...z, gegenstaende: [{ id: 50, typ: k, x: z.spieler[0].x, y: z.spieler[0].y }], naechsteGegenstandId: 51 }, []);
  z = Kern.tick({ ...z, gegenstaende: [{ id: 60, typ: "radiergummikreis", x: z.spieler[0].x, y: z.spieler[0].y }], naechsteGegenstandId: 61 }, []);
  const namen = Werte.berechne(z.spieler[0]).gegenstaende.map((e) => e.name);
  for (const k of ["banknachbar", "klassenmaskottchen"]) assert.ok(namen.includes(Kern.GEGENSTAENDE[k].name), k);
  assert.ok(namen.includes(Kern.SCHAETZE.radiergummikreis.name));
  assert.equal(z.spieler[0].maskottchen, B.klassenmaskottchen.treffer);
  assert.equal(z.spieler[0].radierkreis, 1);
});

test("Wenn die Figur läuft, dann folgt der Banknachbar mit fester Verzögerung (Position der Figur von vor `verzoegerung` Ticks) und der Puffer bleibt begrenzt", () => {
  const v = B.banknachbar.verzoegerung;
  let z = mit({ banknachbar: 1 });
  const orte = [];
  for (let t = 0; t < 60; t++) { z = Kern.tick(z, [{ rechts: t < 40 }]); orte.push({ x: z.spieler[0].x, y: z.spieler[0].y }); }
  const nachbar = Kern.begleiterPunkte(z.spieler[0]).find((b) => b.art === "banknachbar");
  assert.deepEqual({ x: nachbar.x, y: nachbar.y }, orte[orte.length - 1 - v]);
  assert.ok(z.spieler[0].puffer.length <= B.puffer);
  assert.ok(nachbar.x < z.spieler[0].x || z.spieler[0].x === orte[orte.length - 1 - v].x);
});

test("Wenn die Figur den Raum wechselt, dann kommt der Begleiter mit und steht dort bei ihr (der Puffer wird nach dem Sprung geleert)", () => {
  const z0 = Kern.neuesSpiel(1, { stockwerk: [{ gitter: { x: 0, y: 0 }, kacheln: ["##########", "#........#", "#.S......T", "#........#", "##########"] }, { gitter: { x: 1, y: 0 }, kacheln: ["##########", "#........#", "T........#", "#...g....#", "##########"] }], phase: "spiel" });
  let z = { ...z0, gegenstaende: [], spieler: [{ ...z0.spieler[0], banknachbar: 1, maskottchen: 2, radierkreis: 1 }] };
  const start = z.stockwerk.aktuell;
  for (let t = 0; t < 600 && z.stockwerk.aktuell === start; t++) z = Kern.tick(z, [{ rechts: true }]);
  assert.notEqual(z.stockwerk.aktuell, start, "Raum gewechselt");
  const s = z.spieler[0];
  assert.equal(s.banknachbar, 1);
  for (const b of Kern.begleiterPunkte(s).filter((p) => p.art !== "radiergummikreis")) assert.ok(Math.hypot(b.x - s.x, b.y - s.y) < 0.5, b.art + " ist mitgekommen");
});

test("Wenn der Banknachbar da ist und die Figur wirft, dann fliegt ein zweiter Flieger in dieselbe Richtung mit dem Schaden aus dem Datensatz; ohne ihn bleibt es bei einem", () => {
  const wurf = [{ werfen: true, ziel: { x: 9.5, y: 2.5 } }];
  const ohne = Kern.tick(mit({}), wurf);
  assert.equal(ohne.geschosse.length, 1);
  const z = Kern.tick(mit({ banknachbar: 1 }), wurf);
  assert.equal(z.geschosse.length, 2);
  const [a, b] = z.geschosse;
  assert.equal(b.vx, a.vx);
  assert.equal(b.vy, a.vy);
  assert.equal(b.schaden, B.banknachbar.schaden);
  assert.equal(b.figur, 0);
  const nochmal = Kern.tick(mit({ banknachbar: 1 }), []);
  assert.equal(nochmal.geschosse.length, 0, "ohne Wurf wirft er nicht");
});

test("Wenn gegnerische Geschosse das Klassenmaskottchen berühren, dann sind sie weg; es hält nur so viele Treffer wie im Datensatz, danach trifft das Geschoss die Figur", () => {
  const n = B.klassenmaskottchen.treffer;
  let z = mit({ maskottchen: n }, [heft(1, 15.5, 4.5)]);
  const s = z.spieler[0];
  z = { ...z, geschosse: Array.from({ length: n + 1 }, () => schuss(s.x, s.y)) };
  z = Kern.tick(z, []);
  assert.equal(z.spieler[0].maskottchen, 0, "alle Treffer verbraucht");
  assert.equal(z.spieler[0].herzen, 4, "erst das (n + 1)-te Geschoss trifft die Figur");
  assert.equal(z.geschosse.length, 0);
  assert.equal(Kern.begleiterPunkte(z.spieler[0]).length, 0, "das Maskottchen ist weg");
});

test("Wenn ein Geschoss den Radiergummi berührt, dann ist es weg, und der Radiergummi nutzt sich nicht ab", () => {
  let z = mit({ radierkreis: 1 }, [heft(1, 15.5, 4.5)]);
  z = Kern.tick(z, []); // der Radiergummi steht bei Tick 0 rechts der Figur
  const r = Kern.begleiterPunkte(z.spieler[0])[0];
  z = Kern.tick({ ...z, geschosse: [schuss(r.x, r.y), schuss(r.x, r.y), schuss(r.x, r.y)] }, []);
  assert.equal(z.spieler[0].herzen, 5);
  assert.equal(z.geschosse.length, 0);
  assert.equal(z.spieler[0].radierkreis, 1);
});

test("Wenn der Radiergummi-Kreis da ist, dann ist sein Winkel eine Funktion des Ticks (Ganzzahl-Tabelle) mit voller Drehung in `umlauf` Ticks", () => {
  const K = B.radiergummikreis;
  assert.equal(K.kos.length, K.umlauf);
  assert.equal(K.sin.length, K.umlauf);
  assert.ok([...K.kos, ...K.sin].every(Number.isInteger));
  let z = mit({ radierkreis: 1 });
  for (let t = 0; t < K.umlauf + 5; t++) {
    z = Kern.tick(z, []);
    const s = z.spieler[0], b = Kern.begleiterPunkte(s)[0];
    const n = t % K.umlauf;
    assert.equal(b.x, s.x + (K.abstand * K.kos[n]) / 1000);
    assert.equal(b.y, s.y + (K.abstand * K.sin[n]) / 1000);
  }
});

test("Wenn der Radiergummi einen Gegner berührt, dann schadet er ihm höchstens einmal je Umlauf", () => {
  const K = B.radiergummikreis;
  let z = mit({ radierkreis: 1 }, [heft(1, 5.6, 2.5)]); // Figur (4.5, 2.5), Radiergummi bei Tick 0 auf (5.6, 2.5)
  z = ticks(z, [], 15);
  assert.equal(z.gegner[0].leben, 500 - K.schaden, "ein Treffer, obwohl der Radiergummi mehrere Ticks nah ist");
  z = ticks(z, [], K.umlauf);
  assert.equal(z.gegner[0].leben, 500 - 2 * K.schaden, "im nächsten Umlauf wieder ein Treffer");
  assert.equal(z.gegner[0].radiert[0], K.umlauf);
});

test("Wenn zwei Figuren spielen, dann hat jede ihre eigenen Begleiter und sie zählen nur für sie", () => {
  let z = mit({ 0: { maskottchen: 2 }, 1: { radierkreis: 1 } }, [heft(1, 15.5, 4.5)], 2);
  assert.deepEqual(z.spieler.map((s) => Kern.begleiterPunkte(s).map((b) => b.art)), [["klassenmaskottchen"], ["radiergummikreis"]]);
  const f0 = z.spieler[0];
  z = Kern.tick({ ...z, geschosse: [schuss(f0.x, f0.y)] }, []);
  assert.deepEqual(z.spieler.map((s) => s.maskottchen), [1, undefined]);
  assert.deepEqual(z.spieler.map((s) => s.herzen), [5, 5]);
  assert.equal(z.spieler[1].puffer, undefined, "die zweite Figur führt keinen Puffer");
  // Der Kreis der zweiten Figur schützt die erste nicht
  const r = Kern.begleiterPunkte(z.spieler[1])[0];
  const z2 = Kern.tick({ ...z, spieler: [{ ...z.spieler[0], maskottchen: 0 }, z.spieler[1]], geschosse: [schuss(z.spieler[0].x, z.spieler[0].y)] }, []);
  assert.equal(z2.spieler[0].herzen, 4);
  assert.ok(r);
  // Treffer des Kreises zählen für die Figur: nur sie steht im Feld "radiert"
  const g = heft(2, r.x, r.y);
  const z3 = Kern.tick({ ...z, gegner: [g] }, []);
  assert.deepEqual(Object.keys(z3.gegner[0].radiert || {}), ["1"]);
});

test("Wenn ein Endgegner im Raum ist, dann trifft ihn der Radiergummi (Regel wirkt), das Maskottchen fängt auch seine Geschosse, und der Banknachbar wirft mit (Regel –)", () => {
  let z = mit({ radierkreis: 1, maskottchen: 2 }, [boss(1, 5.6, 2.5)]);
  const leben = z.gegner[0].leben;
  z = ticks(z, [], 10);
  assert.equal(z.gegner[0].leben, leben - B.radiergummikreis.schaden);
  const s = z.spieler[0];
  z = Kern.tick({ ...z, geschosse: [schuss(s.x, s.y)] }, []);
  assert.equal(z.spieler[0].maskottchen, 1);
  assert.equal(z.spieler[0].herzen, 5);
  const w = Kern.tick(mit({ banknachbar: 1 }, [boss(1, 15.5, 2.5)]), [{ werfen: true, ziel: { x: 15.5, y: 2.5 } }]);
  assert.equal(w.geschosse.length, 2);
});

test("Wenn zwei Läufe mit Begleitern gespielt werden, dann kommt derselbe Zustand heraus (deterministisch), und der Gleichlauf hat Läufe dafür", () => {
  const lauf = () => {
    let z = mit({ banknachbar: 1, maskottchen: 2, radierkreis: 1 }, [heft(1, 12.5, 3.5)], 2, { ruhe: 0 });
    for (let t = 0; t < 300; t++) z = Kern.tick(z, [{ rechts: t % 90 < 40, links: t % 90 >= 60, werfen: true, ziel: { x: 12.5, y: 3.5 } }, { werfen: true, ziel: { x: 12.5, y: 3.5 } }]);
    return JSON.stringify(z);
  };
  assert.equal(lauf(), lauf());
  const namen = Gleichlauf.LAEUFE.map((l) => l.name);
  for (const n of ["Begleiter, Nachbar und Maskottchen", "Begleiter, Radiergummi-Kreis", "Begleiter im Bossraum"]) assert.ok(namen.includes(n), n);
});
