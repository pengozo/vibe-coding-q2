// #41 Werte-Übersicht: Die Werte werden aus Figur und Datensätzen berechnet (reine Funktion), nicht doppelt gepflegt.
// Nahtstelle: Werte.berechne(figur) und Kern.neuesSpiel / Kern.tick (die Werte müssen mit dem übereinstimmen, was der Kern wirklich macht).
const { test, assert, Kern } = require("./hilfen.js");
const Werte = require("../js/werte.js");

const RAUM = ["##########", "#........#", "#.S......#", "#........#", "##########"];
const start = () => Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel" });
const mit = (felder) => { const z = start(); return { ...z, ruhe: 5000, spieler: [{ ...z.spieler[0], herzen: 9, herzenMax: 9, ...felder }] }; };

test("Wenn die Figur am Start steht, dann zeigt die Übersicht die Startwerte ohne Zuwachs", () => {
  const w = Werte.berechne(start().spieler[0]);
  assert.equal(w.stufe, 1);
  assert.equal(w.erfahrung, 0);
  assert.equal(w.erfahrungNoetig, Kern.schwelle(1));
  assert.equal(w.herzen, 3);
  assert.equal(w.herzenMax, 3);
  assert.equal(w.wurfSchaden, 1);
  assert.equal(w.schlagSchaden, start().spieler[0].schlagSchaden); // aus dem Kern (#38: 3)
  assert.equal(w.wuerfeProSek, 3); // alle 20 Ticks bei 60 Ticks pro Sekunde
  assert.ok(Math.abs(w.schlaegeProSek - 60 / Kern.SCHLAG_ABKLINGZEIT) < 1e-9); // aus dem Kern (#38: alle 26 Ticks)
  assert.equal(w.dpsWurf, 3);
  assert.ok(Math.abs(w.dpsSchlag - w.schlagSchaden * w.schlaegeProSek) < 1e-9);
  assert.ok(Math.abs(w.tempo - 0.08 * 60) < 1e-9);
  assert.deepEqual(Object.values(w.zuwachs).filter((v) => v !== 0), []);
  assert.deepEqual(w.faehigkeiten, []);
  assert.deepEqual(w.gegenstaende, []);
  assert.equal(w.rausch, 0);
});

test("Wenn die Figur wirklich wirft, dann ist der angezeigte Wurfschaden der Schaden des Geschosses (auch im Rausch)", () => {
  for (const felder of [{}, { wurfSchaden: 4, abklingWurf: 16 }, { wurfSchaden: 3, rausch: 100 }]) {
    const z = Kern.tick(mit(felder), [{ werfen: true, ziel: { x: 8, y: 2.5 } }]);
    assert.equal(z.geschosse.length, 1);
    const w = Werte.berechne(mit(felder).spieler[0]);
    assert.equal(w.wurfSchaden, z.geschosse[0].schaden);
  }
});

test("Wenn die Figur wirklich schlägt, dann ist der angezeigte Schlagschaden der Schaden am Gegner (auch im Rausch)", () => {
  for (const felder of [{}, { schlagSchaden: 7 }, { schlagSchaden: 4, rausch: 100 }]) {
    const vor = mit(felder);
    const gegner = [{ id: 0, typ: "vokabelheft", x: 3.2, y: 2.5, leben: 1000, blinken: 0 }];
    const z = Kern.tick({ ...vor, gegner }, [{ schlagen: true, ziel: { x: 9, y: 2.5 } }]);
    assert.ok(z.gegner[0].leben < 1000, "der Schlag trifft");
    assert.equal(Werte.berechne(vor.spieler[0]).schlagSchaden, 1000 - z.gegner[0].leben);
  }
});

test("Wenn die Abklingzeit der Figur kürzer ist, dann steigen Würfe pro Sekunde und Schaden pro Sekunde", () => {
  const w = Werte.berechne(mit({ wurfSchaden: 4, abklingWurf: 16 }).spieler[0]);
  assert.equal(w.wuerfeProSek, 3.75);
  assert.equal(w.dpsWurf, 15); // 4 * 3,75
  assert.equal(w.zuwachs.dpsWurf, 12);
  assert.equal(w.zuwachs.wurfSchaden, 3);
  assert.equal(w.zuwachs.wuerfeProSek, 0.75);
});

test("Wenn die Figur Fähigkeiten und Gegenstände gesammelt hat, dann stehen sie mit Stufe x von y und Wirkung in der Liste", () => {
  const w = Werte.berechne(mit({ gesammelt: { schnellwurf: 1, spurt: 3, lineal: 2, apfel: 4, unbekannt: 1 } }).spieler[0]);
  const f = Object.fromEntries(w.faehigkeiten.map((e) => [e.typ, e]));
  assert.equal(f.schnellwurf.stufe, 1);
  assert.equal(f.schnellwurf.max, 4);
  assert.equal(f.schnellwurf.name, Kern.FAEHIGKEITEN.schnellwurf.name);
  assert.equal(f.schnellwurf.wirkung, Kern.FAEHIGKEITEN.schnellwurf.beschreibung);
  assert.equal(f.spurt.stufe, 3);
  assert.equal(f.spurt.max, 5);
  const g = Object.fromEntries(w.gegenstaende.map((e) => [e.typ, e]));
  assert.equal(g.lineal.stufe, 2);
  assert.equal(g.lineal.max, 4);
  assert.equal(g.apfel.stufe, 4);
  assert.equal(g.apfel.max, null); // beliebig oft
  assert.equal(w.faehigkeiten.length, 2);
  assert.equal(w.gegenstaende.length, 2); // Unbekanntes taucht nicht auf
});

test("Wenn Fähigkeiten nach dem Datensatz wirken, dann stimmt der Zuwachs mit der Wirkung überein", () => {
  const s = start().spieler[0];
  const t = Kern.FAEHIGKEITEN.spurt.wirkung.tempo;
  const w = Werte.berechne({ ...s, tempo: s.tempo + 3 * t, gesammelt: { spurt: 3 } });
  assert.ok(Math.abs(w.zuwachs.tempo - 3 * t * Kern.TICKS_PRO_SEKUNDE) < 1e-9);
});

test("Wenn die Figur im Rausch ist, dann zeigt die Übersicht die Restzeit in Sekunden und den Mehrschaden", () => {
  const w = Werte.berechne(mit({ rausch: 150 }).spieler[0]);
  assert.equal(w.rausch, 3);
  assert.equal(w.rauschPlus, Kern.RAUSCH.schadenPlus);
  assert.equal(w.wurfSchaden, 1 + Kern.RAUSCH.schadenPlus);
  assert.equal(w.zuwachs.wurfSchaden, Kern.RAUSCH.schadenPlus);
});

test("Wenn Stufe und Erfahrung der Figur steigen, dann zeigt die Übersicht beides mit der Schwelle zur nächsten Stufe", () => {
  const w = Werte.berechne(mit({ stufe: 4, erfahrung: 6 }).spieler[0]);
  assert.equal(w.stufe, 4);
  assert.equal(w.erfahrung, 6);
  assert.equal(w.erfahrungNoetig, Kern.schwelle(4));
  assert.equal(w.zuwachs.stufe, 3);
});

test("Wenn zwei Figuren spielen, dann liefert alle() je Figur eigene Werte", () => {
  const z = Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel", spielerAnzahl: 2 });
  z.spieler[1] = { ...z.spieler[1], wurfSchaden: 3 };
  const alle = Werte.alle(z);
  assert.equal(alle.length, 2);
  assert.equal(alle[0].wurfSchaden, 1);
  assert.equal(alle[1].wurfSchaden, 3);
});

test("Wenn Zahlen angezeigt werden, dann mit deutschem Komma und ohne unnötige Nachkommastellen", () => {
  assert.equal(Werte.zahl(3), "3");
  assert.equal(Werte.zahl(3.75), "3,8");
  assert.equal(Werte.zahl(4.8), "4,8");
  assert.equal(Werte.zahl(0.049), "0");
  assert.equal(Werte.plus(0), "");
  assert.equal(Werte.plus(1.5), " (+1,5)");
});

test("Wenn eine Figur einen Bodenzonen-Gegenstand trägt, dann zeigt die Übersicht Radius, Dauer und Schaden (#61)", () => {
  const K = require("../js/kern.js"), W = require("../js/werte.js");
  const z = K.neuesSpiel(1, { phase: "spiel" });
  const w = (t) => W.berechne({ ...z.spieler[0], aktiv: t, ladung: 0 }).aktiv;
  assert.match(w("zirkelfalle").werte, /Radius 2, 5 s, 1 Schaden je 1 s/);
  assert.match(w("kreidestaub").werte, /Radius 2,5, 4 s/);
  assert.match(w("bunsenbrenner").werte, /brennt 3 s/);
  assert.match(w("tintenfleck").werte, /8 s/);
});
