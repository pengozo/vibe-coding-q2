// #48 Figuren mit eigenen Werten. Nahtstelle: Kern.neuesSpiel, Kern.tick und der Datensatz Kern.CHARAKTERE.
const { test, assert, Kern, TESTRAUM, nahe, ticks, SCHLAG_ABKLINGZEIT, hoechstwerte, bossRaum } = require("./hilfen.js");

const mit = (nr, optionen) => Kern.neuesSpiel(1, { raum: TESTRAUM, figur: [nr], freigeschaltet: ["nerd"], ...(optionen || {}) }).spieler[0];
const alle = [1, 2, 3, 4, 5, 6];

test("Wenn die Figur 1 gewählt ist (oder nichts), dann hat sie die Standardwerte: 3 Herzen, Tempo 0,08, Wurf 1, Schlag 3, Wurf alle 20 Ticks", () => {
  for (const s of [mit(1), Kern.neuesSpiel(1, { raum: TESTRAUM }).spieler[0]]) {
    assert.equal(s.herzen, 3);
    assert.equal(s.herzenMax, 3);
    nahe(s.tempo, 0.08);
    assert.equal(s.wurfSchaden, 1);
    assert.equal(s.schlagSchaden, 3);
    assert.equal(s.abklingWurf, 20);
    assert.deepEqual(s.gesammelt, {});
  }
});

test("Wenn eine der sechs Figuren gewählt ist, dann trägt sie das passende Aussehen und der Datensatz beschreibt sie mit Namen und Besonderheit", () => {
  assert.equal(Kern.CHARAKTERE.length, 6);
  for (const nr of alle) {
    assert.equal(mit(nr).aussehen, nr);
    assert.equal(mit(nr).figur, nr);
    const c = Kern.CHARAKTERE[nr - 1];
    for (const feld of ["name", "rolle", "staerke", "schwaeche", "besonderheit"]) assert.ok(typeof c[feld] === "string" && c[feld].length > 0, nr + ": " + feld);
  }
});

test("Wenn Figur 2 (Flink) gewählt ist, dann läuft sie 25 % schneller, schlägt aber schwächer und hat den Spurt auf Stufe 1", () => {
  const s = mit(2);
  nahe(s.tempo, 0.08 * 1.25, 1e-9);
  assert.ok(s.schlagSchaden < mit(1).schlagSchaden);
  assert.equal(s.gesammelt.spurt, 1);
});

test("Wenn Figur 3 (Werfer) gewählt ist, dann wirft sie mit mehr Schaden, ihre Flieger gehen weiter, aber der Schlag ist schwächer und der Wurf seltener", () => {
  const s = mit(3);
  assert.ok(s.wurfSchaden > mit(1).wurfSchaden);
  assert.ok(s.abklingWurf > mit(1).abklingWurf);
  assert.ok(s.schlagSchaden < mit(1).schlagSchaden);
  assert.ok(s.durchschlag >= 1);
});

test("Wenn Figur 4 (Kraftpaket) gewählt ist, dann schlägt sie stärker und hat 4 Herzen, läuft aber langsamer", () => {
  const s = mit(4);
  assert.equal(s.herzenMax, 4);
  assert.ok(s.schlagSchaden > mit(1).schlagSchaden);
  assert.ok(s.tempo < mit(1).tempo);
});

test("Wenn Figur 5 (Glückspilz) gewählt ist, dann läuft sie etwas langsamer, hat einen Magneten zum Start und bekommt mehr Erfahrung", () => {
  const s = mit(5);
  assert.ok(s.tempo < mit(1).tempo);
  assert.ok(s.magnet >= 1);
  assert.ok(s.gesammelt.magnet >= 1);
  assert.ok(s.erfahrungFaktor > 1);
});

test("Wenn die Figur eine Besonderheit als Gegenstand mitbringt, dann ist sie unter dessen Höchststufe (der Gegenstand wirkt weiter)", () => {
  for (const nr of alle) {
    const s = mit(nr);
    for (const [typ, stufe] of Object.entries(s.gesammelt)) {
      const d = Kern.GEGENSTAENDE[typ] || Kern.FAEHIGKEITEN[typ];
      assert.ok(d, typ);
      assert.ok(stufe >= 1 && (d.maxStufe === null || stufe < d.maxStufe), nr + ": " + typ);
    }
  }
});

test("Wenn die Figur ungültig angegeben wird, dann gelten die Standardwerte", () => {
  for (const f of [0, 7, 2.5, "x", null]) assert.deepEqual(mit(f), Kern.neuesSpiel(1, { raum: TESTRAUM }).spieler[0], String(f));
});

test("Wenn zwei Figuren spielen, dann wählt jede ihre eigene und beide Teilnehmer erzeugen denselben Startzustand", () => {
  const a = Kern.neuesSpiel(7, { raum: TESTRAUM, spielerAnzahl: 2, figur: [3, 4] });
  const b = Kern.neuesSpiel(7, { raum: TESTRAUM, spielerAnzahl: 2, figur: [3, 4] });
  assert.deepEqual(a, b);
  assert.deepEqual(a.spieler.map((s) => s.figur), [3, 4]);
  assert.equal(a.spieler[0].wurfSchaden, mit(3).wurfSchaden);
  assert.equal(a.spieler[1].herzenMax, 4);
  assert.deepEqual(a.spieler[1].gesammelt, Kern.CHARAKTERE[3].gesammelt);
  assert.notEqual(a.spieler[1].gesammelt, Kern.CHARAKTERE[3].gesammelt, "eine Kopie, nicht der Datensatz selbst");
});

test("Wenn auf dem Titelbildschirm eine andere Figur gewählt wird, dann ändern sich Aussehen und Werte, die Startwerte der alten bleiben nicht hängen", () => {
  let z = Kern.neuesSpiel(1, { raum: TESTRAUM, figur: [1] });
  z = Kern.tick(z, [{ figur: 1 }]); // Flink
  assert.equal(z.spieler[0].figur, 2);
  nahe(z.spieler[0].tempo, 0.1);
  assert.equal(z.spieler[0].gesammelt.spurt, 1);
  z = Kern.tick(z, [{ figur: 1 }]); // Werfer
  assert.equal(z.spieler[0].aussehen, 3);
  assert.equal(z.spieler[0].gesammelt.spurt, undefined);
  assert.equal(z.spieler[0].gesammelt.kreide, 1);
  nahe(z.spieler[0].tempo, 0.08);
  assert.equal(z.phase, "titel");
  z = Kern.tick(z, [{ figur: -1 }, ]);
  z = Kern.tick(z, [{ figur: -1 }]);
  assert.deepEqual(z.spieler[0], Kern.neuesSpiel(1, { raum: TESTRAUM, figur: [1] }).spieler[0]);
});

test("Wenn auf dem Titelbildschirm eine Figur direkt angewählt wird (Klick), dann ist es genau diese", () => {
  let z = Kern.neuesSpiel(1, { raum: TESTRAUM });
  z = Kern.tick(z, [{ figurNr: 4 }]);
  assert.equal(z.spieler[0].figur, 4);
  assert.equal(z.spieler[0].aussehen, 4);
  assert.equal(z.phase, "titel");
  const gleich = Kern.tick(z, [{ figurNr: 9 }]);
  assert.equal(gleich.spieler[0].figur, 4, "ungültige Nummer ändert nichts");
});

test("Wenn die Wahl getroffen ist und der Run startet, dann beginnt er mit den Startwerten der Figur", () => {
  let z = Kern.tick(Kern.neuesSpiel(1, { raum: TESTRAUM }), [{ figurNr: 4 }]);
  z = Kern.tick(z, [{ bestaetigen: true }]);
  assert.equal(z.phase, "spiel");
  assert.equal(z.spieler[0].herzenMax, 4);
  assert.equal(z.spieler[0].herzen, 4);
});

test("Wenn der Run vorbei ist und neu beginnt, dann bleibt die Figur gewählt (mit ihren Werten, auch im Koop)", () => {
  let z = Kern.neuesSpiel(1, { raum: TESTRAUM, figur: [5, 3], spielerAnzahl: 2, phase: "vorbei" });
  z = Kern.tick({ ...z, sperre: 0 }, [{ bestaetigen: true }]);
  assert.equal(z.phase, "spiel");
  assert.deepEqual(z.spieler.map((s) => s.figur), [5, 3]);
  assert.equal(z.spieler[0].tempo, mit(5).tempo);
  assert.equal(z.spieler[1].wurfSchaden, mit(3).wurfSchaden);
});

test("Wenn nach dem Run \"Figur wählen\" kommt, dann erscheint wieder der Titel mit der Wahl (die Figur bleibt vorgewählt)", () => {
  const z = Kern.neuesSpiel(1, { raum: TESTRAUM, figur: [4], phase: "vorbei" });
  const neu = Kern.tick({ ...z, sperre: 0 }, [{ figurenwahl: true }]);
  assert.equal(neu.phase, "titel");
  assert.equal(neu.spieler[0].figur, 4);
  const mitSperre = Kern.tick({ ...z, sperre: 30 }, [{ figurenwahl: true }]);
  assert.equal(mitSperre.phase, "vorbei", "während der Sperre noch nicht");
});

test("Wenn ein Gegner besiegt wird, dann bekommt der Glückspilz mehr Erfahrung als die anderen Figuren", () => {
  const erfahrung = (nr) => {
    const z0 = Kern.neuesSpiel(1, { raum: bossRaum([3, 5, "S"], [4, 5, "v"]), phase: "spiel", figur: [nr] });
    let z = { ...z0, gegner: z0.gegner.map((g) => ({ ...g, leben: 1, aufmerksam: 99999 })) };
    z = ticks(z, [{ schlagen: true, ziel: { x: 8, y: 5.5 } }], 40);
    return z.spieler[0].erfahrung;
  };
  assert.ok(erfahrung(1) > 0, "Probe: der Gegner fällt");
  assert.ok(erfahrung(5) > erfahrung(1));
  assert.equal(erfahrung(2), erfahrung(1));
});

// Balance (Messbot: siehe Ticket-Bericht). Die Mindestdauer der Glocke (mindestSekunden) rechnet mit dem Höchstwert der Standardfigur;
// keine Figur darf voll ausgebaut mehr Schaden pro Sekunde machen, und der Wurf höchstens das WURF_HOECHSTFAKTOR-fache ihres Starts.
function ausgebaut(s) {
  const w = { wurfSchaden: s.wurfSchaden, schlagSchaden: s.schlagSchaden, abklingWurf: s.abklingWurf };
  for (const tabelle of [Kern.GEGENSTAENDE, Kern.FAEHIGKEITEN]) {
    for (const d of Object.values(tabelle)) if (d.maxStufe !== null) for (const f of Object.keys(w)) w[f] += (d.wirkung[f] || 0) * d.maxStufe;
  }
  return w;
}
const dps = (w) => (w.wurfSchaden / w.abklingWurf + w.schlagSchaden / SCHLAG_ABKLINGZEIT) * Kern.TICKS_PRO_SEKUNDE;

test("Wenn jede Figur voll ausgebaut ist, dann macht keine mehr Schaden pro Sekunde als die Standardfigur (die Mindestdauer der Glocke gilt für alle)", () => {
  assert.ok(Math.abs(dps(ausgebaut(mit(1))) - hoechstwerte().dps) < 1e-9, "Probe: Figur 1 stimmt mit hoechstwerte() überein");
  for (const nr of alle) assert.ok(dps(ausgebaut(mit(nr))) <= hoechstwerte().dps + 1e-9, "Figur " + nr + ": " + dps(ausgebaut(mit(nr))).toFixed(2));
});

test("Wenn jede Figur voll ausgebaut ist, dann wirft sie höchstens 5-mal so viel Schaden pro Sekunde wie am Start", () => {
  for (const nr of alle) {
    const s = mit(nr), v = ausgebaut(s);
    const faktor = (v.wurfSchaden / v.abklingWurf) / (s.wurfSchaden / s.abklingWurf);
    assert.ok(faktor <= 5, "Figur " + nr + ": Faktor " + faktor);
  }
});

test("Wenn jede Figur ein paar Sekunden spielt, dann läuft der Kern ohne Fehler und ohne die Eingabe zu verändern", () => {
  for (const nr of alle) {
    const z = Kern.neuesSpiel(3, { phase: "spiel", figur: [nr], freigeschaltet: ["nerd"] });
    const eingabe = [{ rechts: true, werfen: true, ziel: { x: 15, y: 5 } }];
    const kopie = JSON.stringify(eingabe);
    const nachher = ticks(z, eingabe, 120);
    assert.equal(nachher.tick, 120);
    assert.equal(JSON.stringify(eingabe), kopie);
    assert.equal(nachher.spieler[0].figur, nr);
  }
});

const Werte = require("../js/werte.js");

test("Wenn die Werte-Übersicht (Tab) eine Figur zeigt, dann nennt sie Namen und Besonderheit, und der Zuwachs zählt ab dem Start dieser Figur", () => {
  const z = Kern.neuesSpiel(1, { raum: TESTRAUM, phase: "spiel", figur: [2] });
  const w = Werte.berechne(z.spieler[0]);
  assert.equal(w.figur.name, Kern.CHARAKTERE[1].name);
  assert.equal(w.figur.besonderheit, Kern.CHARAKTERE[1].besonderheit);
  assert.deepEqual(Object.values(w.zuwachs).filter((v) => v !== 0), [], "am Start kein Zuwachs, auch nicht beim Tempo");
  assert.ok(w.tempo > Werte.berechne(Kern.neuesSpiel(1, { raum: TESTRAUM, phase: "spiel" }).spieler[0]).tempo);
  assert.equal(Werte.berechne(Kern.neuesSpiel(1, { raum: TESTRAUM }).spieler[0]).figur, null);
});

test("Wenn ein Gegenstand mit Magnet zieht und ein aktiver Gegenstand in der Nähe liegt, dann stürzt nichts ab und der aktive bleibt liegen (er würde sonst den getragenen tauschen)", () => {
  const z0 = Kern.neuesSpiel(1, { raum: TESTRAUM, phase: "spiel", figur: [5] });
  const f = z0.spieler[0];
  const z = { ...z0, gegner: [], gegenstaende: [{ id: 90, typ: "trillerpfeife", x: f.x + 0.9, y: f.y }, { id: 91, typ: "turnschuh", x: f.x, y: f.y + 0.9 }] };
  const n = Kern.tick(z, [{}]);
  assert.equal(n.gegenstaende.find((g) => g.id === 90).x, f.x + 0.9);
  assert.ok(n.gegenstaende.find((g) => g.id === 91).y < f.y + 0.9, "der gewöhnliche Gegenstand wird gezogen");
});
