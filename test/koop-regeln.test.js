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

test("Wenn zwei Figuren den Bossraum betreten, dann hat die Glocke 2,5-mal so viele Leben wie allein (1,25 je Figur, #90) (aus dem Datensatz)", () => {
  assert.equal(BASIS().koopFaktor, 1.25);
  const koop = Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 2, raum: BOSS });
  assert.equal(glocke(koop).leben, BASIS().leben * BASIS().koopFaktor * 2);
  assert.equal(glocke(koop).lebenMax, BASIS().leben * BASIS().koopFaktor * 2);
  const allein = Kern.neuesSpiel(1, { phase: "spiel", raum: BOSS });
  assert.equal(glocke(allein).leben, BASIS().leben);
  assert.equal("lebenMax" in glocke(allein), false, "allein bleibt der Gegner unverändert");
});

test("Wenn zwei Figuren durch eine Tür in den Bossraum gehen, dann hat die Glocke auch dort 2 × koopFaktor-mal so viele Leben", () => {
  let z = Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 2, stockwerk: ZWEI_RAEUME });
  const neu = Kern.tick(anTuer(z), [{}, {}]);
  assert.equal(glocke(neu).leben, BASIS().leben * BASIS().koopFaktor * 2);
  const allein = Kern.tick({ ...Kern.neuesSpiel(1, { phase: "spiel", stockwerk: ZWEI_RAEUME }), spieler: [{ ...Kern.neuesSpiel(1, { phase: "spiel", stockwerk: ZWEI_RAEUME }).spieler[0], x: 9.5, y: 1.5 }] }, [{}]);
  assert.equal(glocke(allein).leben, BASIS().leben);
});

test("Wenn die Glocke im Koop mehr Leben hat, dann beziehen sich die Phasengrenzen auf ihr Maximum", () => {
  const T = BASIS();
  const mitLeben = (z, leben) => ({ ...z, ruhe: 0, gegner: z.gegner.map((g) => ({ ...g, leben })) });
  const koop = Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 2, raum: BOSS });
  const allein = Kern.neuesSpiel(1, { phase: "spiel", raum: BOSS });
  const max = T.leben * T.koopFaktor * 2;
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

// ===== Nacharbeiten (#20): Geist und Heilkarte, Zeitlimit, Unverwundbarkeit, neu freigeschaltet, Lücken =====

const ohneKarten = (z, nr, ausser) => mit(z, nr, { gesammelt: Object.fromEntries(Object.entries(Kern.FAEHIGKEITEN).filter(([t]) => t !== ausser).map(([t, d]) => [t, d.maxStufe])) });
const anzahlKarten = (s) => Object.values(s.gesammelt).reduce((a, b) => a + b, 0);
const wahlphase = (nr1Geist = false) => {
  const z = reif(reif(zwei(), 0), 1);
  return Kern.tick(nr1Geist ? mit(z, 1, { herzen: 0 }) : z, [{}, {}]);
};
const warte = (z, n, eingaben = [{}, {}]) => { for (let k = 0; k < n; k++) z = Kern.tick(z, eingaben); return z; };

test("Wenn ein Geist beim Level-up eine Karte mit Herzen wählt, dann steigt herzenMax, aber er bleibt bei 0 Herzen und steht erst beim nächsten Raum auf", () => {
  const basis = Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 2, stockwerk: ZWEI_RAEUME });
  const start = Kern.tick(mit(reif(reif(basis, 0), 1), 1, { herzen: 0 }), [{}, {}]);
  assert.equal(start.phase, "levelup");
  const mitHerz = { ...start, auswahl: [start.auswahl[0], ["ausdauer", "spurt", "schnellwurf"]] };
  const neu = Kern.tick(mitHerz, [{ wahl: 0 }, { wahl: 0 }]);
  assert.equal(neu.phase, "spiel");
  assert.equal(neu.spieler[1].herzenMax, start.spieler[1].herzenMax + 1);
  assert.equal(neu.spieler[1].herzen, 0, "weiter Geist");
  assert.equal(warte(neu, 30).spieler[1].herzen, 0, "bleibt Geist, bis ein Raum kommt");
  const raum2 = Kern.tick(anTuer(neu), [{}, {}]);
  assert.equal(raum2.stockwerk.aktuell, 1, "Raumwechsel");
  assert.equal(raum2.spieler[1].herzen, Math.ceil(neu.spieler[1].herzenMax / 2), "jetzt steht er auf");
});

test("Wenn eine lebende Figur beim Level-up eine Karte mit Herzen wählt, dann bekommt sie das Herz wie bisher", () => {
  const start = wahlphase();
  const mitHerz = { ...start, auswahl: [["ausdauer", "spurt", "schnellwurf"], start.auswahl[1]] };
  const neu = Kern.tick(mitHerz, [{ wahl: 0 }, { wahl: 0 }]);
  assert.equal(neu.spieler[0].herzen, start.spieler[0].herzen + 1);
  assert.equal(neu.spieler[0].herzenMax, start.spieler[0].herzenMax + 1);
});

// ===== Zeitlimit der Wahlphase =====

test("Wenn die Wahlphase im Koop 1199 Ticks dauert, dann wartet sie noch; beim 1200. bekommt jede Figur ohne Wahl automatisch Karte 0", () => {
  assert.equal(Kern.WAHL_ZEITLIMIT, 1200);
  const start = wahlphase();
  const fast = warte(start, Kern.WAHL_ZEITLIMIT - 1);
  assert.equal(fast.phase, "levelup");
  assert.deepEqual(fast.gewaehlt, [false, false]);
  assert.equal(Kern.wahlRest(fast), 1, "noch eine Sekunde angezeigt");
  const neu = Kern.tick(fast, [{}, {}]);
  assert.equal(neu.phase, "spiel");
  assert.equal(neu.auswahl, null);
  assert.equal(neu.gewaehlt, null);
  assert.equal(neu.spieler[0].gesammelt[start.auswahl[0][0]], 1);
  assert.equal(neu.spieler[1].gesammelt[start.auswahl[1][0]], 1);
});

test("Wenn eine Figur gewählt hat und die andere nicht, dann wird nach Ablauf nur für die andere gewählt", () => {
  const start = wahlphase();
  const halb = Kern.tick(start, [{ wahl: 2 }, {}]);
  const neu = warte(halb, Kern.WAHL_ZEITLIMIT);
  assert.equal(neu.phase, "spiel");
  assert.equal(neu.spieler[0].gesammelt[start.auswahl[0][2]], 1, "ihre eigene Wahl zählt");
  assert.equal(anzahlKarten(neu.spieler[0]), 1);
  assert.equal(neu.spieler[1].gesammelt[start.auswahl[1][0]], 1);
});

test("Wenn die Zeit abläuft, dann bleibt ein Geist bei einer automatisch gewählten Heilkarte ein Geist", () => {
  const start = wahlphase(true);
  const mitHerz = { ...start, auswahl: [start.auswahl[0], ["ausdauer", "spurt", "schnellwurf"]] };
  const neu = warte(mitHerz, Kern.WAHL_ZEITLIMIT);
  assert.equal(neu.phase, "spiel");
  assert.equal(neu.spieler[1].herzen, 0);
});

test("Wenn nach einer Wahl ein Kettenaufstieg neue Karten bringt, dann beginnt die Uhr neu", () => {
  const z = reif(reif(zwei(), 0, Kern.schwelle(2)), 1);
  const start = Kern.tick(z, [{}, {}]);
  const spaet = warte(start, 1000);
  const kette = Kern.tick(spaet, [{ wahl: 0 }, {}]);
  assert.equal(kette.auswahl[0].length, 3, "neue Karten");
  assert.equal(Kern.wahlRest(kette), 20, "volle 20 Sekunden");
  const fast = warte(kette, Kern.WAHL_ZEITLIMIT - 1);
  assert.equal(fast.phase, "levelup", "die alte Uhr wäre längst abgelaufen");
  assert.equal(Kern.tick(fast, [{}, {}]).phase, "spiel");
});

test("Wenn eine Karte automatisch gewählt wird und ein Kettenaufstieg folgt, dann gibt es neue Karten und die Uhr beginnt neu", () => {
  const start = Kern.tick(reif(reif(zwei(), 0, Kern.schwelle(2)), 1), [{}, {}]);
  const neu = warte(start, Kern.WAHL_ZEITLIMIT);
  assert.equal(neu.phase, "levelup");
  assert.equal(neu.auswahl[0].length, 3);
  assert.equal(neu.gewaehlt[0], false);
  assert.equal(neu.gewaehlt[1], true);
  assert.equal(Kern.wahlRest(neu), 20);
});

test("Wenn im Einzelspiel aufgestiegen wird, dann gibt es kein Zeitlimit", () => {
  const z = Kern.neuesSpiel(1, { phase: "spiel", raum: KLEIN });
  let s = Kern.tick(mit(z, 0, { erfahrung: Kern.schwelle(1) }), [{}]);
  for (let k = 0; k < 2 * Kern.WAHL_ZEITLIMIT; k++) s = Kern.tick(s, [{}]);
  assert.equal(s.phase, "levelup");
  assert.equal(Kern.wahlRest(s), null);
});

test("Wenn keine Wahlphase läuft, dann gibt es keine Restzeit; zu Beginn der Wahl sind es 20 Sekunden", () => {
  assert.equal(Kern.wahlRest(zwei()), null);
  assert.equal(Kern.wahlRest(wahlphase()), 20);
  assert.equal(Kern.wahlRest(warte(wahlphase(), 61)), 19);
});

// ===== Unverwundbar nach dem Aufstehen =====

test("Wenn ein Geist beim Raumwechsel aufsteht, dann ist er genau UNVERWUNDBAR_DAUER Ticks unverwundbar, wer lebte, behält seinen Wert", () => {
  for (const alt of [0, 17]) {
    let z = Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 2, stockwerk: ZWEI_RAEUME });
    z = anTuer(mit(z, 1, { herzen: 0, unverwundbar: alt }));
    const neu = Kern.tick(z, [{}, {}]);
    assert.equal(neu.stockwerk.aktuell, 1, "Raumwechsel");
    assert.equal(neu.spieler[1].unverwundbar, Kern.UNVERWUNDBAR_DAUER, `vorher ${alt}`);
    assert.equal(neu.spieler[0].unverwundbar, 0);
  }
});

test("Wenn ein Geist über die Treppe aufsteht, dann ist er ebenfalls unverwundbar", () => {
  let z = Kern.neuesSpiel(5, { raum: ["##########", "#S......t#", "##########"], phase: "spiel", ebene: 1, spielerAnzahl: 2 });
  z = mit(mit(z, 0, { x: 8.5, y: 1.5 }), 1, { herzen: 0, unverwundbar: 0 });
  assert.equal(Kern.tick(z, [{}, {}]).spieler[1].unverwundbar, Kern.UNVERWUNDBAR_DAUER);
});

// ===== Anzeige: neu freigeschaltet nur für mich =====

test("Wenn neuFuerMich gefragt wird, dann bleiben nur die Typen, die ich nicht selbst schon hatte (Reihenfolge bleibt)", () => {
  assert.deepEqual(Kern.neuFuerMich(["zirkel"], { neuFreigeschaltet: ["zirkel", "taschenrechner"] }), ["taschenrechner"]);
  assert.deepEqual(Kern.neuFuerMich([], { neuFreigeschaltet: ["zirkel", "taschenrechner"] }), ["zirkel", "taschenrechner"]);
  assert.deepEqual(Kern.neuFuerMich(undefined, { neuFreigeschaltet: ["zirkel"] }), ["zirkel"]);
  assert.deepEqual(Kern.neuFuerMich(["zirkel"], { neuFreigeschaltet: [] }), []);
  assert.deepEqual(Kern.neuFuerMich(["zirkel"], {}), []);
});

test("Wenn der Mitspieler einen Typ mitbrachte und seine Bedingung im Run erfüllt wird, dann ist er für ihn nicht neu, für mich schon", () => {
  const f = Kern.FREISCHALTBAR.find((e) => e.freischaltung.bedingung === "stufe");
  const koop = Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 2, raum: KLEIN, freigeschaltet: [f.typ] });
  const neu = Kern.tick(mit(koop, 0, { stufe: f.freischaltung.stufe }), [{}, {}]);
  assert.deepEqual(Kern.neuFuerMich([f.typ], neu), [], "der Mitbringer kannte ihn schon");
  assert.deepEqual(Kern.neuFuerMich([], neu), [f.typ], "ich hatte ihn noch nicht");
});

// ===== Lücken aus dem Review =====

test("Wenn ein Kettenaufstieg neue Karten bietet, dann gehören freigeschaltete Fähigkeiten zum Angebot", () => {
  // zwei freischaltbare Fähigkeiten bleiben übrig, alle anderen sind ausgereizt: die erste wird gewählt, die zweite muss im Kettenaufstieg kommen
  const frei = Kern.FREISCHALTBAR.filter((f) => Kern.FAEHIGKEITEN[f.typ]).map((f) => f.typ).slice(0, 2);
  assert.equal(frei.length, 2, "es gibt zwei freischaltbare Fähigkeiten");
  const voll = (z, nr) => mit(z, nr, { gesammelt: Object.fromEntries(Object.entries(Kern.FAEHIGKEITEN).filter(([t]) => !frei.includes(t)).map(([t, d]) => [t, d.maxStufe])) });
  let z = voll(voll(zwei({ freigeschaltet: frei }), 0), 1);
  z = reif(reif(z, 0, Kern.schwelle(2)), 1);
  const start = Kern.tick(z, [{}, {}]);
  assert.deepEqual([...start.auswahl[0]].sort(), [...frei].sort());
  const gewaehlt = start.auswahl[0][0];
  const kette = Kern.tick(start, [{ wahl: 0 }, {}]);
  assert.ok(kette.auswahl[0] && kette.auswahl[0].length > 0, "im Kettenaufstieg gibt es neue Karten");
  const uebrig = frei.filter((t) => t !== gewaehlt || Kern.FAEHIGKEITEN[t].maxStufe > 1);
  assert.ok(kette.auswahl[0].every((t) => uebrig.includes(t)), "nur freigeschaltete, noch nicht ausgereizte Fähigkeiten");
  assert.ok(kette.auswahl[0].some((t) => t !== gewaehlt), "die zweite freigeschaltete Fähigkeit ist dabei");
  assert.equal(kette.gewaehlt[0], false);
});

test("Wenn ein Kettenaufstieg Karten zieht, dann drehen sie den Zufall weiter", () => {
  const start = Kern.tick(reif(reif(zwei(), 0, Kern.schwelle(2)), 1), [{}, {}]);
  const kette = Kern.tick(start, [{ wahl: 0 }, {}]);
  assert.notDeepEqual(kette.zufall, start.zufall);
  const weiter = Kern.tick(kette, [{ wahl: 0 }, { wahl: 0 }]);
  assert.equal(weiter.phase, "spiel");
  assert.notDeepEqual(kette.auswahl[0], start.auswahl[0], "andere Karten aus dem weitergedrehten Zufall");
});

test("Wenn beide aufsteigen, aber keine Fähigkeit mehr wirkt, dann steigen sie ohne Wahlphase auf und das Spiel läuft weiter", () => {
  const z = reif(reif(ohneKarten(ohneKarten(zwei(), 0), 1), 0), 1);
  const neu = Kern.tick(z, [{}, {}]);
  assert.equal(neu.phase, "spiel");
  assert.equal(neu.auswahl, null);
  assert.equal(neu.spieler[0].stufe, 2);
  assert.equal(neu.spieler[1].stufe, 2);
  assert.equal(neu.gewaehlt, null, "kein Rest einer Wahl im Zustand");
});

test("Wenn ein Koop-Spiel beginnt, dann steht die Wahlphase im Zustand bereit (gewaehlt null, Uhr 0); allein gibt es beides nicht", () => {
  const z = zwei();
  assert.equal(z.gewaehlt, null);
  assert.equal(z.wahlTicks, 0);
  const allein = Kern.neuesSpiel(1, { phase: "spiel", raum: KLEIN });
  assert.equal("gewaehlt" in allein, false);
  assert.equal("wahlTicks" in allein, false);
});

test("Wenn mehrere Schwellen auf einmal erreicht sind und nichts wählbar ist, dann steigt jede Figur im selben Tick über alle Schwellen", () => {
  const viel = Kern.schwelle(1) + Kern.schwelle(2);
  const z = ohneKarten(ohneKarten(zwei(), 0), 1);
  const neu = Kern.tick(mit(mit(z, 0, { erfahrung: viel + 1 }), 1, { erfahrung: viel }), [{}, {}]);
  assert.equal(neu.phase, "spiel");
  assert.equal(neu.spieler[0].stufe, 3);
  assert.equal(neu.spieler[0].erfahrung, 1, "der Überschuss bleibt");
  assert.equal(neu.spieler[1].stufe, 3);
});

test("Wenn eine Figur genau im letzten Tick selbst wählt, dann zählt ihre Wahl und nicht die automatische Karte 0", () => {
  const start = wahlphase();
  const fast = warte(start, Kern.WAHL_ZEITLIMIT - 1);
  const neu = Kern.tick(fast, [{ wahl: 2 }, {}]);
  assert.equal(neu.spieler[0].gesammelt[start.auswahl[0][2]], 1);
  assert.equal(anzahlKarten(neu.spieler[0]), 1);
});
