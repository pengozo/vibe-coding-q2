// #66 Wirtschaft und Karte: Klassenkasse, Kioskgutschein, Glücksfeder, Schulplan, Sparschwein.
// Nahtstelle: Kern.tick (Zustand + Eingabe -> neuer Zustand), dazu Kern.kioskPreis, Kern.seltenerTyp, Werte.berechne und Meldung.erwartet.
const { test, assert, Kern, auf, stockwerk } = require("./hilfen.js");
const Werte = require("../js/werte.js");
const Meldung = require("../js/meldung.js");

const NEU = ["klassenkasse", "kioskgutschein", "gluecksfeder", "schulplan", "sparschwein"];
const mitFigur = (z, felder) => ({ ...z, spieler: [{ ...z.spieler[0], ...felder }] });

test("Wenn die Datensätze gelesen werden, dann hat jedes neue Item Name, Wirkung und Bild items/<id> (Kiosk-Ware ohne Fallgewicht)", () => {
  for (const t of NEU) {
    const d = Kern.GEGENSTAENDE[t];
    assert.ok(d.name && d.beschreibung && Object.keys(d.wirkung).length > 0, t);
    assert.equal(d.bild, "items/" + t);
    assert.equal(d.maxStufe, 1);
  }
  assert.equal(Kern.GEGENSTAENDE.klassenkasse.gewicht, 0);
  assert.equal(Kern.GEGENSTAENDE.kioskgutschein.gewicht, 0);
  assert.ok(Kern.KIOSK.sortiment.klassenkasse && Kern.KIOSK.sortiment.kioskgutschein, "beide liegen im Kiosk");
});

test("Wenn ein neues Item in der Liste fehlender Bilder gesucht wird, dann steht grafik/items/<id>.png darin (solange die Datei fehlt)", () => {
  const pfade = Meldung.erwartet(Kern).map((x) => x.pfad);
  for (const t of NEU) assert.ok(pfade.includes("items/" + t + ".png"), t);
});

test("Wenn die Figur die Klassenkasse hat und eine Münze aufhebt, dann zählt sie doppelt; ohne bleibt sie einfach", () => {
  const z = Kern.neuesSpiel(1, { raum: ["#####", "#S..#", "#...#", "#####"], phase: "spiel" });
  const ohne = Kern.tick({ ...z, gegenstaende: [{ id: 0, typ: "muenze", wert: 3, x: z.spieler[0].x, y: z.spieler[0].y }] }, [{}]);
  assert.equal(ohne.spieler[0].muenzen, 3);
  let mit = Kern.tick(auf("klassenkasse"), [{}]);
  assert.equal(mit.spieler[0].muenzPlus, 1);
  mit = Kern.tick({ ...mit, gegenstaende: [{ id: 5, typ: "muenze", wert: 3, x: mit.spieler[0].x, y: mit.spieler[0].y }] }, [{}]);
  assert.equal(mit.spieler[0].muenzen, 6);
});

test("Wenn der Kioskgutschein wirkt, dann kostet jede Ware 20 Prozent weniger, nach unten gerundet und nie 0", () => {
  const s = { rabatt: 20 };
  assert.deepEqual([10, 8, 5, 4, 2, 1].map((p) => Kern.kioskPreis(p, s)), [8, 6, 4, 3, 1, 1]);
  assert.deepEqual([10, 5, 1].map((p) => Kern.kioskPreis(p, {})), [10, 5, 1]);
  assert.equal(Kern.kioskPreisAnzeige(10, [{ herzen: 3, rabatt: 20 }, { herzen: 3 }]), 8);
  assert.equal(Kern.kioskPreisAnzeige(10, [{ herzen: 0, rabatt: 20 }, { herzen: 3 }]), 10, "ein Geist zählt nicht");
});

const KIOSK_A = ["##########", "#S.......#", "#........#", "#........#", "##########"];
const imKiosk = (felder) => {
  const z = Kern.neuesSpiel(1, { raum: KIOSK_A, phase: "spiel" });
  return { ...z, spieler: [{ ...z.spieler[0], herzen: 2, herzenMax: 4, ...felder }], gegenstaende: [{ id: 0, typ: "turnschuh", x: 1.5, y: 1.5, preis: 5 }] };
};

test("Wenn die Figur mit Kioskgutschein eine Ware für 5 kauft, dann zahlt sie 4", () => {
  const z = Kern.tick(imKiosk({ muenzen: 10, rabatt: 20 }), [{}]);
  assert.equal(z.spieler[0].muenzen, 6);
  assert.equal(z.spieler[0].tempo > Kern.neuesSpiel(1, { raum: KIOSK_A, phase: "spiel" }).spieler[0].tempo, true, "Ware gekauft");
  const knapp = Kern.tick(imKiosk({ muenzen: 4, rabatt: 20 }), [{}]);
  assert.equal(knapp.spieler[0].muenzen, 0, "4 Münzen reichen mit dem Gutschein");
  const ohne = Kern.tick(imKiosk({ muenzen: 4 }), [{}]);
  assert.equal(ohne.spieler[0].muenzen, 4, "ohne Gutschein nicht");
});

test("Wenn die Glücksfeder da ist, dann fallen seltene Drops häufiger, und was ohne Feder fiel, fällt auch mit ihr (gleiche Ziehung)", () => {
  const ohne = [{ herzen: 3, gesammelt: {} }], mit = [{ herzen: 3, gesammelt: {}, glueck: 1 }];
  let a = 0, b = 0;
  for (let seed = 1; seed <= 20000; seed++) {
    const x = Kern.seltenerTyp(seed, ohne, 0.1), y = Kern.seltenerTyp(seed, mit, 0.1);
    if (x) { a++; assert.equal(y, x, "Seed " + seed); }
    if (y) b++;
  }
  assert.ok(b / a > 1.35 && b / a < 1.65, `Verhältnis ${b / a}`);
  assert.equal(Kern.glueckFaktor([{ herzen: 0, glueck: 1 }]), 1, "ein Geist hilft nicht");
  assert.equal(Kern.glueckFaktor([{ herzen: 1, glueck: 1 }, { herzen: 1 }]), 1 + Kern.GLUECK_PLUS, "im Koop gilt es für den Raum");
});

test("Wenn die Figur den Schulplan aufhebt, dann setzt sie das Feld plan (die Mini-Karte zeigt dann alle Räume)", () => {
  const z = Kern.tick(auf("schulplan"), [{}]);
  assert.equal(z.spieler[0].plan, 1);
  assert.equal(Werte.berechne(z.spieler[0]).plan, true);
});

test("Wenn die Figur das Sparschwein aufhebt, dann hat sie zwei Herzen mehr; gibt sie die erste Münze aus, dann sind sie weg (mindestens 1 Herz bleibt)", () => {
  let z = Kern.tick(auf("sparschwein"), [{}]);
  const vorher = Kern.neuesSpiel(1, { raum: KIOSK_A, phase: "spiel" }).spieler[0];
  assert.equal(z.spieler[0].herzenMax, vorher.herzenMax + 2);
  assert.equal(z.spieler[0].herzen, vorher.herzen + 2);
  assert.equal(z.spieler[0].sparschwein, 1);
  z = Kern.tick({ ...imKiosk({ muenzen: 5, sparschwein: 1, herzenMax: 6, herzen: 6 }) }, [{}]);
  assert.equal(z.spieler[0].herzenMax, 4);
  assert.equal(z.spieler[0].herzen, 4, "Herzen höchstens bis zum neuen Höchstwert");
  assert.equal(z.spieler[0].sparschwein, 0);
  assert.equal(z.spieler[0].ausgegeben, 1);
  const knapp = Kern.tick(imKiosk({ muenzen: 5, sparschwein: 1, herzenMax: 3, herzen: 1 }), [{}]);
  assert.equal(knapp.spieler[0].herzen, 1);
});

test("Wenn die Figur schon Münzen ausgegeben hat, dann wirkt das Sparschwein nicht mehr (bleibt liegen)", () => {
  const z = Kern.tick(auf("sparschwein", { ausgegeben: 3 }), [{}]);
  assert.equal(z.gegenstaende.length, 1, "nicht aufgehoben");
  assert.equal(z.spieler[0].sparschwein, undefined);
});

test("Wenn die Übersicht berechnet wird, dann zeigt sie Münz-Faktor, Rabatt, Glück und Sparschwein", () => {
  const z = Kern.neuesSpiel(1, { raum: KIOSK_A, phase: "spiel" });
  const w0 = Werte.berechne(z.spieler[0]);
  assert.deepEqual([w0.muenzFaktor, w0.rabatt, w0.glueck, w0.plan, w0.sparschwein], [1, 0, 1, false, false]);
  const w = Werte.berechne({ ...z.spieler[0], muenzPlus: 1, rabatt: 20, glueck: 1, plan: 1, sparschwein: 1 });
  assert.deepEqual([w.muenzFaktor, w.rabatt, w.glueck, w.plan, w.sparschwein], [2, 20, 1.5, true, true]);
});

test("Wenn ein Item nur im Kiosk liegt (Gewicht 0), dann fällt es nie am Boden", () => {
  const typen = new Set();
  for (let seed = 1; seed <= 400; seed++) typen.add(Kern.zufallsTyp(seed, [], []).typ);
  assert.ok(!typen.has("klassenkasse") && !typen.has("kioskgutschein"));
  const kiosk = new Set();
  for (let seed = 1; seed <= 400; seed++) for (const w of Kern.kioskWaren(seed, [], [], 0, 4)) kiosk.add(w.typ);
  assert.ok(kiosk.has("klassenkasse") && kiosk.has("kioskgutschein"));
});
