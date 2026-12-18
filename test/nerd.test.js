// #78 Neue Figur "Nerd": nur 1 Herz, Freischaltung durch "Schaffe Schule 3". Nahtstelle: Kern.neuesSpiel und Kern.tick (Zustand + Eingabe -> neuer Zustand) und die Datensätze.
const { test, assert, Kern, auf, mit, TESTRAUM, inWahlphase, WAHL } = require("./hilfen.js");
const Bilder = require("../js/bilder.js");

const NERD = 6, FREI = ["nerd"];
const titel = (opt = {}) => Kern.neuesSpiel(1, { raum: TESTRAUM, ...opt });
const nerd = (felder = {}) => ({ figur: [NERD], freigeschaltet: FREI, raum: TESTRAUM, phase: "spiel", ...felder });
const nerdAuf = (typ, felder = {}) => { const z = auf(typ, { herzen: 1, herzenMax: 1, herzenFest: true, ...felder }); return z; };

test("Wenn die Figuren beschrieben werden, dann ist der Nerd die sechste, hat Aussehen 6 und ist durch Schule 3 gesperrt", () => {
  assert.equal(Kern.AUSSEHEN_ANZAHL, 6);
  assert.equal(Kern.CHARAKTERE.length, 6);
  const c = Kern.CHARAKTERE[5];
  assert.equal(c.name, "Nerd");
  assert.deepEqual(c.freischaltung, { bedingung: "schule3" });
  assert.ok(Kern.CHARAKTERE.slice(0, 5).every((f) => !f.freischaltung));
  assert.ok(Kern.FREISCHALTBAR.some((f) => f.typ === "nerd" && f.freischaltung.bedingung === "schule3"));
  assert.equal(Kern.bedingungText(c.freischaltung), "Schaffe Schule 3");
});

test("Wenn Schule 3 noch nicht geschafft ist, dann lässt sich der Nerd nicht wählen (Wechsel, Zahl/Klick) und wird übersprungen", () => {
  assert.ok(!Kern.figurFrei(NERD, []) && Kern.figurFrei(5, []) && Kern.figurFrei(NERD, ["nerd"]));
  let z = titel();
  const gesehen = [];
  for (let k = 0; k < 6; k++) { z = Kern.tick(z, [{ figur: 1 }]); gesehen.push(z.spieler[0].aussehen); }
  assert.deepEqual(gesehen, [2, 3, 4, 5, 1, 2], "vorwärts springt von 5 auf 1");
  assert.equal(Kern.tick(titel(), [{ figur: -1 }]).spieler[0].aussehen, 5, "rückwärts von 1 auf 5");
  const klick = Kern.tick(titel(), [{ figurNr: NERD }]);
  assert.equal(klick.spieler[0].aussehen, 1);
  assert.equal(klick.spieler[0].herzenMax, 3);
});

test("Wenn der Nerd freigeschaltet ist, dann ist er wählbar: A/D reihum und per Klick, mit 1 Herz", () => {
  let z = titel({ freigeschaltet: FREI, aussehen: [5] });
  z = Kern.tick(z, [{ figur: 1 }]);
  assert.equal(z.spieler[0].aussehen, NERD);
  assert.equal(z.spieler[0].figur, NERD);
  assert.equal(Kern.tick(z, [{ figur: 1 }]).spieler[0].aussehen, 1, "danach wieder Figur 1");
  assert.equal(Kern.tick(titel({ freigeschaltet: FREI, aussehen: [1] }), [{ figur: -1 }]).spieler[0].aussehen, NERD);
  assert.equal(Kern.tick(titel({ freigeschaltet: FREI }), [{ figurNr: NERD }]).spieler[0].aussehen, NERD);
});

test("Wenn neuesSpiel den gesperrten Nerd bekommt (gespeicherte Wahl), dann bleibt es bei Figur 1; freigeschaltet gilt er", () => {
  const gesperrt = titel({ figur: [NERD], aussehen: [NERD] });
  assert.equal(gesperrt.spieler[0].aussehen, 1);
  assert.equal(gesperrt.spieler[0].herzenMax, 3);
  const frei = Kern.neuesSpiel(1, nerd({ aussehen: [NERD] }));
  assert.equal(frei.spieler[0].aussehen, NERD);
  assert.equal(frei.spieler[0].herzenMax, 1);
});

test("Wenn die Freischaltungen von Host und Gast vereint werden, dann ist der Nerd im Koop für beide wählbar", () => {
  const frei = Kern.vereinigt(["zirkel"], ["nerd"]);
  assert.ok(frei.includes("nerd"));
  const z = Kern.neuesSpiel(1, { raum: TESTRAUM, spielerAnzahl: 2, freigeschaltet: frei, figur: [1, NERD], aussehen: [1, NERD] });
  assert.deepEqual(z.spieler.map((s) => s.aussehen), [1, NERD]);
  assert.deepEqual(z.spieler.map((s) => s.herzenMax), [3, 1]);
  assert.equal(z.spieler[0].herzenFest, false);
});

test("Wenn ein Lauf mit dem Sieg (Schule 3 geschafft) endet, dann steht der Nerd in neuFreigeschaltet; vorher nicht", () => {
  const z = Kern.neuesSpiel(1, { raum: TESTRAUM, phase: "spiel" });
  assert.deepEqual(Kern.tick(z, [{}]).neuFreigeschaltet, []);
  const sieg = Kern.tick({ ...z, phase: "sieg", sperre: 5 }, [{}]);
  assert.ok(sieg.neuFreigeschaltet.includes("nerd"));
  assert.deepEqual(Kern.zuSpeichern([], sieg).filter((t) => t === "nerd"), ["nerd"]);
});

test("Wenn der Nerd startet, dann hat er 1 Herz und höchstens 1 Herz; sonst die Werte des Allrounders", () => {
  const s = Kern.neuesSpiel(1, nerd()).spieler[0];
  const a = Kern.neuesSpiel(1, { raum: TESTRAUM, phase: "spiel" }).spieler[0];
  assert.equal(s.herzen, 1);
  assert.equal(s.herzenMax, 1);
  for (const f of ["tempo", "wurfSchaden", "schlagSchaden", "abklingWurf", "durchschlag", "magnet", "erfahrungFaktor", "abklingRolle", "schutzPlus", "schutz"]) assert.equal(s[f] ?? 0, a[f] ?? 0, f);
});

test("Wenn der Nerd etwas aufhebt, das das Herz-Maximum erhöht (Herz, Radiergummi, Schulranzen, Sparschwein, Brotdose), dann bleibt es bei 1 Herz und er bekommt 1 Münze", () => {
  for (const typ of ["herz", "radiergummi", "schulranzen", "sparschwein", "brotdose"]) {
    const z = Kern.tick(nerdAuf(typ, { muenzen: 4 }), [{}]);
    const s = z.spieler[0];
    assert.equal(s.herzenMax, 1, typ);
    assert.equal(s.herzen, 1, typ);
    assert.equal(s.muenzen, 5, typ + ": 1 Münze");
    assert.ok(!(s.sparschwein > 0), typ + ": kein Sparschwein-Rest");
  }
  const z = Kern.tick(nerdAuf("schulranzen"), [{}]);
  assert.ok(z.spieler[0].tempo > Kern.neuesSpiel(1, { raum: TESTRAUM, phase: "spiel" }).spieler[0].tempo, "die übrige Wirkung (Tempo) bleibt");
});

test("Wenn der Nerd Heilung über das Maximum bekommt (Apfel, Pausenbrot), dann bleibt es bei 1 Herz und er bekommt 1 Münze", () => {
  for (const typ of ["apfel", "pausenbrot"]) {
    const z = Kern.tick(nerdAuf(typ, { muenzen: 0 }), [{}]);
    assert.equal(z.spieler[0].herzen, 1, typ);
    assert.equal(z.spieler[0].herzenMax, 1, typ);
    assert.equal(z.spieler[0].muenzen, 1, typ);
  }
});

test("Wenn eine normale Figur dasselbe aufhebt, dann steigt das Maximum wie bisher (keine Münze)", () => {
  const z = Kern.tick(auf("herz", { muenzen: 4 }), [{}]);
  assert.equal(z.spieler[0].herzenMax, 4);
  assert.equal(z.spieler[0].herzen, 4);
  assert.equal(z.spieler[0].muenzen, 4);
  const apfel = Kern.tick(auf("apfel", { herzen: 1, herzenMax: 3 }), [{}]);
  assert.equal(apfel.spieler[0].herzen, 2);
});

test("Wenn beim Level-up eine Karte mit Herz kommt (Ausdauer), dann bekommt der Nerd 1 Münze statt eines Herzens", () => {
  const z = inWahlphase({ herzen: 1, herzenMax: 1, herzenFest: true, muenzen: 0 });
  const karte = z.auswahl.findIndex((t) => Kern.FAEHIGKEITEN[t].wirkung.herzenMax);
  const gelegt = karte >= 0 ? z : { ...z, auswahl: ["ausdauer", ...z.auswahl.slice(1)] };
  const s = Kern.tick(gelegt, WAHL(karte >= 0 ? karte : 0)).spieler[0];
  assert.equal(s.herzenMax, 1);
  assert.equal(s.herzen, 1);
  assert.equal(s.muenzen, 1);
});

test("Wenn der Nerd getroffen wird und Schutz hat, dann verliert er den Schutz, nicht das Herz; ohne Schutz ist er besiegt", () => {
  const z = mit("vokabelheft", 2.5, 2.5);
  z.spieler[0] = { ...z.spieler[0], ...Kern.neuesSpiel(1, nerd()).spieler[0], x: 2.5, y: 2.5, schutz: 2, unverwundbar: 0 };
  const neu = Kern.tick(z, [{}]);
  assert.equal(neu.spieler[0].herzen, 1);
  assert.ok(neu.spieler[0].schutz < 2);
  const ohne = mit("vokabelheft", 2.5, 2.5);
  ohne.spieler[0] = { ...ohne.spieler[0], ...Kern.neuesSpiel(1, nerd()).spieler[0], x: 2.5, y: 2.5, schutz: 0, unverwundbar: 0 };
  assert.ok(Kern.tick(ohne, [{}]).spieler[0].herzen < 1);
});

test("Wenn ein Federmäppchen aufgehoben wird, dann wirkt der Schutz beim Nerd ganz normal (kein Herz, keine Münze)", () => {
  const z = Kern.tick(nerdAuf("federmaeppchen", { muenzen: 2 }), [{}]);
  assert.equal(z.spieler[0].schutz, Kern.GEGENSTAENDE.federmaeppchen.wirkung.schutz);
  assert.equal(z.spieler[0].muenzen, 2);
});

test("Wenn zwei Läufe mit dem Nerd denselben Seed haben, dann laufen sie gleich", () => {
  const lauf = () => { let z = Kern.neuesSpiel(7, nerd({ raum: undefined, stockwerk: undefined, spielerAnzahl: 1 })); for (let t = 0; t < 600; t++) z = Kern.tick(z, [{ rechts: t % 90 < 50, unten: t % 120 < 40, werfen: t % 7 === 0 }]); return JSON.stringify(z); };
  assert.equal(lauf(), lauf());
});

test("Wenn die Liste der fehlenden Bilder gebildet wird, dann steht das Aussehen des Nerds darin (Bild optional)", () => {
  const namen = Bilder.uebersicht().map((e) => e.name);
  assert.ok(namen.includes("spieler-6") && namen.includes("spieler-6-unten-0"));
});
