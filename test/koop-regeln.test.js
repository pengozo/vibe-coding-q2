// #20 Koop-Regeln: Geist, Wiederaufstehen, gemeinsames Level-up, Glocke zu zweit, Freischaltungen je Rechner.
// Alles über Kern.neuesSpiel und Kern.tick (zwei Figuren = zwei Einträge in den Eingaben).
const test = require("node:test");
const assert = require("node:assert/strict");
const Kern = require("../js/kern.js");

const tiefEinfrieren = (o) => { if (o && typeof o === "object") { Object.values(o).forEach(tiefEinfrieren); Object.freeze(o); } return o; };
const KLEIN = ["##########", "#S.......#", "#........#", "##########"];
const zwei = (opt = {}) => Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 2, raum: KLEIN, ...opt });
const mit = (z, nr, felder) => ({ ...z, spieler: z.spieler.map((s, k) => (k === nr ? { ...s, ...felder } : s)) });
const reif = (z, nr, extra = 0) => mit(z, nr, { erfahrung: Kern.schwelle(z.spieler[nr].stufe) + extra });
const heft = (leben = 0, x = 6.5, y = 2.5) => ({ id: 0, typ: "vokabelheft", x, y, leben, blinken: 0 });
const KARTEN = Object.keys(Kern.FAEHIGKEITEN);

// ===== Erfahrung =====

test("Wenn ein Gegner besiegt wird, dann steigt die Erfahrung beider Figuren, auch die eines Geistes", () => {
  let z = mit(zwei(), 1, { herzen: 0 });
  z = { ...z, gegner: [heft(0)], raum: { ...z.raum, tuerenZu: true } };
  const neu = Kern.tick(z, [{}, {}]);
  const wert = Kern.GEGNERTYPEN.vokabelheft.erfahrung ?? 1;
  assert.equal(neu.spieler[0].erfahrung, wert);
  assert.equal(neu.spieler[1].erfahrung, wert);
  assert.equal(neu.spieler[1].herzen, 0, "der Geist bleibt Geist");
});

// ===== Level-up für beide =====

test("Wenn beide Figuren die Schwelle erreichen, dann ist das Spiel in der Wahlphase, jede mit eigenen drei Fähigkeiten (auch ein Geist)", () => {
  const z = mit(reif(reif(zwei(), 0), 1), 1, { herzen: 0 });
  const neu = Kern.tick(z, [{}, {}]);
  assert.equal(neu.phase, "levelup");
  assert.equal(neu.auswahl.length, 2);
  for (const liste of neu.auswahl) {
    assert.equal(liste.length, 3);
    assert.equal(new Set(liste).size, 3);
    assert.ok(liste.every((t) => KARTEN.includes(t)));
  }
  assert.deepEqual(neu.gewaehlt, [false, false]);
  assert.equal(neu.spieler[0].stufe, 2);
  assert.equal(neu.spieler[1].stufe, 2);
});

test("Wenn beide aufsteigen, dann kommen die Karten nacheinander aus dem Zufall: erst Figur 0, dann Figur 1", () => {
  const z = reif(reif(zwei(), 0), 1);
  const beide = Kern.tick(z, [{}, {}]);
  const nur0 = Kern.tick(mit(z, 1, { erfahrung: 0 }), [{}, {}]);
  assert.deepEqual(beide.auswahl[0], nur0.auswahl[0]);
  assert.notDeepEqual(beide.zufall, nur0.zufall);
});

test("Wenn nur eine Figur aufsteigt, dann wählt nur sie; die andere zählt als fertig", () => {
  const neu = Kern.tick(reif(zwei(), 0), [{}, {}]);
  assert.equal(neu.phase, "levelup");
  assert.equal(neu.auswahl[0].length, 3);
  assert.equal(neu.auswahl[1], null);
  assert.deepEqual(neu.gewaehlt, [false, true]);
  const weiter = Kern.tick(neu, [{ wahl: 0 }, {}]);
  assert.equal(weiter.phase, "spiel");
});

test("Wenn erst eine Figur gewählt hat, dann bleibt das Spiel in der Wahlphase und die andere Auswahl bleibt unberührt", () => {
  const start = Kern.tick(reif(reif(zwei(), 0), 1), [{}, {}]);
  const typ = start.auswahl[0][1];
  const neu = Kern.tick(start, [{ wahl: 1 }, {}]);
  assert.equal(neu.phase, "levelup");
  assert.deepEqual(neu.gewaehlt, [true, false]);
  assert.equal(neu.auswahl[0], null);
  assert.deepEqual(neu.auswahl[1], start.auswahl[1]);
  assert.equal(neu.spieler[0].gesammelt[typ], 1, "die gewählte Fähigkeit wirkt");
  assert.deepEqual(neu.spieler[1].gesammelt, start.spieler[1].gesammelt);
  assert.equal(Kern.tick(neu, [{ wahl: 0 }, {}]).phase, "levelup", "eine zweite Wahl derselben Figur ändert nichts");
});

test("Wenn die Eingabe einer Figur wählt, dann gilt die Wahl für ihre eigene Karte (Eingabe 1 wählt Karte von Figur 1)", () => {
  const start = Kern.tick(reif(reif(zwei(), 0), 1), [{}, {}]);
  const neu = Kern.tick(start, [{}, { wahl: 2 }]);
  assert.deepEqual(neu.gewaehlt, [false, true]);
  assert.equal(neu.spieler[1].gesammelt[start.auswahl[1][2]], 1);
  assert.deepEqual(neu.spieler[0].gesammelt, start.spieler[0].gesammelt);
});

test("Wenn die Wahl ungültig ist (Zahl zu groß, Text, fehlt), dann ändert sich nichts", () => {
  const start = Kern.tick(reif(reif(zwei(), 0), 1), [{}, {}]);
  for (const wahl of [3, -1, "0", 1.5, undefined]) {
    const neu = Kern.tick(start, [{ wahl }, { wahl }]);
    assert.deepEqual(neu.gewaehlt, [false, false]);
    assert.deepEqual(neu.auswahl, start.auswahl);
  }
});

test("Wenn beide gewählt haben, dann geht es zurück ins Spiel; ein Geist wählt mit und bleibt Geist", () => {
  const start = Kern.tick(mit(reif(reif(zwei(), 0), 1), 1, { herzen: 0 }), [{}, {}]);
  // eine Karte, die nicht heilt, damit der Geist Geist bleibt
  const k = start.auswahl[1].findIndex((t) => !Kern.FAEHIGKEITEN[t].wirkung.herzen);
  const neu = Kern.tick(start, [{ wahl: 0 }, { wahl: k >= 0 ? k : 0 }]);
  assert.equal(neu.phase, "spiel");
  assert.equal(neu.auswahl, null);
  assert.equal(neu.gewaehlt, null);
  assert.equal(neu.spieler[1].gesammelt[start.auswahl[1][k >= 0 ? k : 0]], 1);
  if (k >= 0) assert.equal(neu.spieler[1].herzen, 0);
});

test("Wenn jemand in der Wahlphase Esc drückt oder läuft, dann bewegt sich nichts", () => {
  const start = Kern.tick(reif(reif(zwei(), 0), 1), [{}, {}]);
  const neu = Kern.tick(start, [{ pause: true, rechts: true }, { oben: true, werfen: true }]);
  assert.deepEqual(neu.spieler.map((s) => [s.x, s.y]), start.spieler.map((s) => [s.x, s.y]));
  assert.equal(neu.phase, "levelup");
});

test("Wenn eine Figur nach der Wahl noch genug Erfahrung für die nächste Stufe hat (Kettenaufstieg), dann bekommt sie neue Karten, die andere wartet", () => {
  const z = reif(reif(zwei(), 0, Kern.schwelle(2)), 1);
  const start = Kern.tick(z, [{}, {}]);
  assert.equal(start.spieler[0].stufe, 2);
  const neu = Kern.tick(start, [{ wahl: 0 }, {}]);
  assert.equal(neu.phase, "levelup");
  assert.equal(neu.spieler[0].stufe, 3);
  assert.equal(neu.auswahl[0].length, 3, "neue Karten für Figur 0");
  assert.deepEqual(neu.gewaehlt, [false, false]);
  assert.deepEqual(neu.auswahl[1], start.auswahl[1]);
  const fertig = Kern.tick(neu, [{ wahl: 0 }, { wahl: 0 }]);
  assert.equal(fertig.phase, "spiel");
  assert.equal(fertig.spieler[0].gesammelt && Object.values(fertig.spieler[0].gesammelt).reduce((a, b) => a + b, 0), 2);
});

test("Wenn im Einzelspiel aufgestiegen wird, dann bleibt alles wie bisher (auswahl als Liste, wahlSpieler, kein gewaehlt)", () => {
  const z = Kern.neuesSpiel(1, { phase: "spiel", raum: KLEIN });
  const neu = Kern.tick(mit(z, 0, { erfahrung: Kern.schwelle(1) }), [{}]);
  assert.equal(neu.phase, "levelup");
  assert.equal(neu.auswahl.length, 3);
  assert.equal(typeof neu.auswahl[0], "string");
  assert.equal(neu.wahlSpieler, 0);
  assert.equal("gewaehlt" in neu, false);
});

// ===== Geist =====

test("Wenn eine Figur 0 Herzen hat, dann kann sie weder treffen noch getroffen werden", () => {
  let z = mit(zwei(), 1, { herzen: 0, x: 6.5, y: 2.5 });
  z = { ...z, gegner: [heft(5, 6.5, 2.5)], raum: { ...z.raum, tuerenZu: true }, ruhe: 0 };
  z = mit(z, 0, { x: 1.5, y: 1.5 });
  const neu = Kern.tick(z, [{}, { werfen: true, schlagen: true, ziel: { x: 7, y: 2.5 } }]);
  assert.equal(neu.geschosse.filter((g) => g.von !== "gegner").length, 0, "kein Wurf");
  assert.equal(neu.spieler[1].schlag, null, "kein Schlag");
  assert.equal(neu.gegner[0].leben, 5, "der Gegner wird nicht getroffen");
  assert.equal(neu.spieler[1].herzen, 0, "nicht getroffen");
  assert.equal(neu.spieler[1].unverwundbar, 0);
});

// ===== Aufstehen =====

const ZWEI_RAEUME = [
  { gitter: { x: 0, y: 0 }, kacheln: ["##########", "#S.......T", "##########"] },
  { gitter: { x: 1, y: 0 }, kacheln: ["##########", "T.......B#", "##########"] },
];
const anTuer = (z) => ({ ...z, spieler: z.spieler.map((s, k) => (k === 0 ? { ...s, x: 9.5, y: 1.5 } : { ...s, x: 3.5, y: 1.5 })) });

test("Wenn ein Geist da ist und die andere Figur einen neuen Raum betritt, dann steht er mit aufgerundet halben Herzen wieder auf", () => {
  for (const [max, erwartet] of [[3, 2], [4, 2], [5, 3], [1, 1]]) {
    let z = Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 2, stockwerk: ZWEI_RAEUME });
    z = anTuer(mit(z, 1, { herzen: 0, herzenMax: max }));
    const neu = Kern.tick(z, [{}, {}]);
    assert.equal(neu.stockwerk.aktuell, 1, "Raumwechsel");
    assert.equal(neu.spieler[1].herzen, erwartet, `herzenMax ${max}`);
    assert.equal(neu.spieler[0].herzen, 3, "wer lebte, behält seine Herzen");
  }
});

test("Wenn kein Raumwechsel ist, dann bleibt der Geist ein Geist", () => {
  let z = Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 2, stockwerk: ZWEI_RAEUME });
  z = mit(z, 1, { herzen: 0 });
  let neu = z;
  for (let k = 0; k < 30; k++) neu = Kern.tick(neu, [{}, {}]);
  assert.equal(neu.spieler[1].herzen, 0);
});

test("Wenn ein Geist da ist und die andere Figur die Treppe nimmt, dann steht er im neuen Stockwerk mit halben Herzen wieder auf", () => {
  let z = Kern.neuesSpiel(5, { raum: ["##########", "#S......t#", "##########"], phase: "spiel", ebene: 1, spielerAnzahl: 2 });
  z = mit(mit(z, 0, { x: 8.5, y: 1.5 }), 1, { herzen: 0, herzenMax: 5 });
  const neu = Kern.tick(z, [{}, {}]);
  assert.equal(neu.ebene, 0, "ein Stockwerk tiefer");
  assert.equal(neu.spieler.length, 2);
  assert.equal(neu.spieler[1].herzen, 3);
  assert.equal(neu.spieler[0].herzen, 3);
});

test("Wenn beide Figuren gleichzeitig 0 Herzen haben, dann ist die Phase vorbei; bei nur einem Geist läuft das Spiel", () => {
  const z = zwei();
  assert.equal(Kern.tick(mit(mit(z, 0, { herzen: 0 }), 1, { herzen: 0 }), [{}, {}]).phase, "vorbei");
  assert.equal(Kern.tick(mit(z, 1, { herzen: 0 }), [{}, {}]).phase, "spiel");
});

// ===== Glocke =====

const BOSS = ["##########", "#S.......B", "##########"];
const glocke = (z) => z.gegner.find((g) => g.typ === "schulglocke");
const BASIS = () => Kern.GEGNERTYPEN.schulglocke;

test("Wenn zwei Figuren den Bossraum betreten, dann hat die Glocke 1,75-mal so viele Leben wie allein (aus dem Datensatz)", () => {
  assert.equal(BASIS().koopFaktor, 1.75);
  const koop = Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 2, raum: BOSS });
  assert.equal(glocke(koop).leben, BASIS().leben * 1.75);
  assert.equal(glocke(koop).lebenMax, BASIS().leben * 1.75);
  const allein = Kern.neuesSpiel(1, { phase: "spiel", raum: BOSS });
  assert.equal(glocke(allein).leben, BASIS().leben);
  assert.equal("lebenMax" in glocke(allein), false, "allein bleibt der Gegner unverändert");
});

test("Wenn zwei Figuren durch eine Tür in den Bossraum gehen, dann hat die Glocke auch dort 1,75-mal so viele Leben", () => {
  let z = Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 2, stockwerk: ZWEI_RAEUME });
  const neu = Kern.tick(anTuer(z), [{}, {}]);
  assert.equal(glocke(neu).leben, BASIS().leben * 1.75);
  const allein = Kern.tick({ ...Kern.neuesSpiel(1, { phase: "spiel", stockwerk: ZWEI_RAEUME }), spieler: [{ ...Kern.neuesSpiel(1, { phase: "spiel", stockwerk: ZWEI_RAEUME }).spieler[0], x: 9.5, y: 1.5 }] }, [{}]);
  assert.equal(glocke(allein).leben, BASIS().leben);
});

test("Wenn die Glocke im Koop mehr Leben hat, dann beziehen sich die Phasengrenzen auf ihr Maximum", () => {
  const T = BASIS();
  const mitLeben = (z, leben) => ({ ...z, ruhe: 0, gegner: z.gegner.map((g) => ({ ...g, leben })) });
  const koop = Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 2, raum: BOSS });
  const allein = Kern.neuesSpiel(1, { phase: "spiel", raum: BOSS });
  const max = T.leben * T.koopFaktor;
  const N = Object.keys(T.phasen), grenze = (k) => T.phasen[N[k]].unter; // Phasen und Grenzen aus dem Datensatz
  for (let k = 1; k < N.length; k++) {
    assert.equal(glocke(Kern.tick(mitLeben(koop, max * grenze(k) - 1), [{}, {}])).phase, N[k], "Koop unter der Grenze " + k);
    assert.equal(glocke(Kern.tick(mitLeben(koop, max * grenze(k) + 1), [{}, {}])).phase, N[k - 1], "Koop darüber noch " + N[k - 1] + ", obwohl unter T.leben * Anteil");
    assert.equal(glocke(Kern.tick(mitLeben(allein, T.leben * grenze(k) - 1), [{}])).phase, N[k], "allein unter der Grenze " + k);
    assert.equal(glocke(Kern.tick(mitLeben(allein, T.leben * grenze(k) + 1), [{}])).phase, N[k - 1]);
  }
});

// ===== Freischaltungen =====

test("Wenn ein Koop-Run endet, dann gehören nur die eigenen mitgebrachten und die neu erspielten Freischaltungen in den Speicher", () => {
  const z = Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 2, raum: KLEIN, freigeschaltet: ["zirkel", "taschenrechner"] });
  const stand = { ...z, neuFreigeschaltet: ["radiergummi"] };
  assert.deepEqual(Kern.zuSpeichern(["zirkel"], stand), ["zirkel", "radiergummi"], "taschenrechner kommt vom Mitspieler: nicht speichern");
  assert.deepEqual(Kern.zuSpeichern([], { ...z, neuFreigeschaltet: [] }), []);
  assert.deepEqual(Kern.zuSpeichern(["zirkel", "kaputt", "zirkel"], { ...z, neuFreigeschaltet: ["zirkel"] }), ["zirkel"], "ohne Doppelte und Unbekanntes");
});

test("Wenn im Koop eine Bedingung erfüllt wird, deren Typ der Mitspieler schon mitgebracht hat, dann zählt sie auch als neu erspielt", () => {
  const f = Kern.FREISCHALTBAR.find((e) => e.freischaltung.bedingung === "stufe");
  const koop = Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 2, raum: KLEIN, freigeschaltet: [f.typ] });
  const hoch = (z) => ({ ...mit(z, 0, { stufe: f.freischaltung.stufe }) });
  assert.deepEqual(Kern.tick(hoch(koop), [{}, {}]).neuFreigeschaltet, [f.typ]);
  const allein = Kern.neuesSpiel(1, { phase: "spiel", raum: KLEIN, freigeschaltet: [f.typ] });
  assert.deepEqual(Kern.tick(hoch(allein), [{}]).neuFreigeschaltet, [], "allein wie bisher");
});

// ===== Gleichschritt-Tauglichkeit =====

test("Wenn die Koop-Wahlphase gespielt wird, dann ist der Zustand reines JSON, unverändert und bei gleichen Eingaben gleich", () => {
  const z = tiefEinfrieren(mit(reif(reif(zwei(), 0, Kern.schwelle(2)), 1), 1, { herzen: 0 }));
  const lauf = (start) => {
    let s = start;
    s = Kern.tick(s, [{}, {}]);
    s = Kern.tick(s, [{ wahl: 0 }, { wahl: 2 }]);
    s = Kern.tick(s, [{ wahl: 1 }, {}]);
    return s;
  };
  const a = lauf(z);
  const b = lauf(JSON.parse(JSON.stringify(z)));
  assert.deepEqual(a, b);
  assert.deepEqual(JSON.parse(JSON.stringify(a)), a);
});
