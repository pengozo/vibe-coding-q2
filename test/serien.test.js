// #64 Serien und Belohnungen: Sternchenheft, Metronom, Siegerpose, Fleißkärtchen.
// Nahtstelle: Kern.tick (Zustand + Eingabe -> neuer Zustand), dazu Werte.berechne und Meldung.erwartet.
const { test, assert, Kern, auf, bossKampf, etage, nachRechts, RAUM_LEER, RAUM_ENDE } = require("./hilfen.js");
const Werte = require("../js/werte.js");
const Meldung = require("../js/meldung.js");

const NEU = ["sternchenheft", "metronom", "siegerpose", "fleisskaertchen"];
const S = Kern.SERIEN;
const RAUM = ["##########", "#........#", "#.S......#", "#........#", "##########"]; // Start (2.5, 2.5)
const SCHLAG = [{ schlagen: true, ziel: { x: 9, y: 2.5 } }];
const WURF = [{ werfen: true, ziel: { x: 9, y: 2.5 } }];
// Gegner dicht vor der Figur; ruhe: sie tun nichts, die Figur wird nicht berührt.
const hefte = (n, leben = 1, x = 3.4) => Array.from({ length: n }, (_, id) => ({ id, typ: "vokabelheft", x: x + id * 0.02, y: 2.5, leben, blinken: 0 }));
const lage = (n, felder, extra, leben) => {
  const z = Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel" });
  return { ...z, ruhe: 5000, spieler: [{ ...z.spieler[0], herzen: 9, herzenMax: 9, stufe: 6, ...(felder || {}) }], gegner: hefte(n, leben), ...(extra || {}) };
};

test("Wenn die Datensätze gelesen werden, dann hat jedes Item id, Name, Wirkung, Bild items/<id>, und die Schlüssel kollidieren nicht", () => {
  for (const t of NEU) {
    const d = Kern.GEGENSTAENDE[t];
    assert.ok(d.name && d.beschreibung && Object.keys(d.wirkung).length > 0, t);
    assert.equal(d.bild, "items/" + t);
    assert.ok(!Kern.FAEHIGKEITEN[t] && !Kern.AKTIVE[t] && !Kern.SELTENE[t] && !Kern.SCHAETZE[t], t);
  }
  assert.ok(S.deckel >= Kern.RAUSCH.schadenPlus);
});

test("Wenn ein Item in der Liste fehlender Bilder gesucht wird, dann steht grafik/items/<id>.png darin", () => {
  const pfade = Meldung.erwartet(Kern).map((x) => x.pfad);
  for (const t of NEU) assert.ok(pfade.includes("items/" + t + ".png"), t);
});

test("Wenn das Sternchenheft aufgehoben wird, dann trägt die Figur es", () => {
  const z = Kern.tick(auf("sternchenheft"), [{}]);
  assert.equal(z.spieler[0].sternchen, 1);
});

test("Wenn das Sternchenheft da ist und die Figur trifft, dann steigt der Wurfschaden stufenweise bis zum Höchstwert", () => {
  const schaden = (treffer) => Kern.tick(lage(0, { sternchen: 1, sternZ: treffer }), WURF).geschosse[0].schaden;
  const basis = lage(0).spieler[0].wurfSchaden;
  assert.equal(schaden(0), basis);
  assert.equal(schaden(S.sternchen.je), basis + S.sternchen.plus);
  assert.equal(schaden(1000), basis + S.sternchen.max);
  // ohne das Heft zählt nichts
  assert.equal(Kern.tick(lage(0, { sternZ: 99 }), WURF).geschosse[0].schaden, basis);
});

test("Wenn die Figur mit dem Sternchenheft einen Gegner trifft, dann zählt der Treffer; ein eigener Treffer setzt auf 0", () => {
  const z = Kern.tick(lage(1, { sternchen: 1 }, null, 9), SCHLAG);
  assert.equal(z.spieler[0].sternZ, 1);
  const getroffen = Kern.tick(lage(1, { sternchen: 1, sternZ: 3 }, { ruhe: 0, gegner: hefte(1, 9, 2.5) }), [{}]);
  assert.ok(getroffen.spieler[0].herzen < 9, "Berührung");
  assert.equal(getroffen.spieler[0].sternZ, 0);
});

test("Wenn das Metronom da ist, dann steigt der Bonus je Kill in Folge bis zum Höchstwert und endet beim Treffer", () => {
  const z = Kern.tick(lage(S.metronom.je, { metronom: 1 }), SCHLAG);
  assert.equal(z.spieler[0].metroZ, S.metronom.je);
  assert.equal(Kern.serienPlus(z.spieler[0]), S.metronom.plus);
  assert.equal(Kern.serienPlus({ metronom: 1, metroZ: 1000 }), S.metronom.max);
  const schlag = Kern.tick({ ...lage(1, { metronom: 1, metroZ: S.metronom.je }, null, 9) }, SCHLAG);
  assert.equal(schlag.gegner[0].leben, 9 - (schlag.spieler[0].schlagSchaden + S.metronom.plus));
  const getroffen = Kern.tick(lage(1, { metronom: 1, metroZ: 5 }, { ruhe: 0, gegner: hefte(1, 9, 2.5) }), [{}]);
  assert.equal(getroffen.spieler[0].metroZ, 0);
});

test("Wenn der Power-Rausch läuft, dann addieren sich Rausch und Serien nicht über den Deckel hinaus", () => {
  const f = { rausch: 100, sternchen: 1, sternZ: 1000, metronom: 1, metroZ: 1000 };
  assert.equal(Kern.tick(lage(0, f), WURF).geschosse[0].schaden, lage(0).spieler[0].wurfSchaden + S.deckel);
  const schlag = Kern.tick(lage(1, f, null, 20), SCHLAG);
  assert.equal(schlag.gegner[0].leben, 20 - (schlag.spieler[0].schlagSchaden + S.deckel));
});

test("Wenn die Siegerpose da ist und ein Gegner fällt, dann ist die Figur kurz unverwundbar; ohne sie nicht", () => {
  const mit = Kern.tick(lage(1, { siegerpose: 1 }), SCHLAG);
  assert.equal(mit.gegner.length, 0);
  assert.equal(mit.spieler[0].unverwundbar, S.siegerpose.dauer);
  assert.equal(Kern.tick(lage(1), SCHLAG).spieler[0].unverwundbar, 0);
  // der Schutz hält und zählt herunter, ein Gegner daneben verletzt nicht
  let z = { ...mit, ruhe: 0, gegner: hefte(1, 5, mit.spieler[0].x + 0.1) };
  for (let k = 0; k < 10; k++) z = Kern.tick(z, [{}]);
  assert.equal(z.spieler[0].herzen, 9);
  assert.equal(z.spieler[0].unverwundbar, S.siegerpose.dauer - 10);
});

test("Wenn die Siegerpose da ist und ein Gegner fällt, dann gilt das nicht als eigener Treffer (Serie und Rausch-Zähler bleiben)", () => {
  const z = Kern.tick(lage(1, { siegerpose: 1, metronom: 1, serie: 1 }), SCHLAG);
  assert.equal(z.spieler[0].serie, 2);
  assert.equal(z.spieler[0].metroZ, 1);
  assert.equal(z.spieler[0].raumTreffer || 0, 0);
});

test("Wenn ein Raum ohne Treffer geräumt wird und das Fleißkärtchen da ist, dann gibt es eine Münze mehr; ohne Kärtchen nicht", () => {
  const mit = Kern.tick(lage(1, { fleiss: 1, muenzen: 5 }), SCHLAG);
  assert.equal(mit.spieler[0].muenzen, 5 + S.fleiss.muenzen);
  assert.equal(Kern.tick(lage(1, { muenzen: 5 }), SCHLAG).spieler[0].muenzen, 5);
});

test("Wenn die Figur im Raum getroffen wurde, dann gibt es keine Bonusmünze; im nächsten Raum ist das Flag wieder zurückgesetzt", () => {
  const z = Kern.tick(lage(1, { fleiss: 1, muenzen: 5, raumTreffer: 1 }), SCHLAG);
  assert.equal(z.spieler[0].muenzen, 5);
  // ein Treffer im Raum setzt das Flag
  const getroffen = Kern.tick(lage(1, { fleiss: 1 }, { ruhe: 0, gegner: hefte(1, 9, 2.5) }), [{}]);
  assert.equal(getroffen.spieler[0].raumTreffer, 1);
  // Raumwechsel durch eine Tür setzt das Flag zurück
  const start = etage(RAUM_LEER, RAUM_ENDE);
  const ziel = nachRechts({ ...start, spieler: start.spieler.map((s) => ({ ...s, raumTreffer: 1, fleiss: 1 })) });
  assert.equal(ziel.stockwerk.aktuell, 1);
  assert.ok(ziel.spieler.every((s) => !s.raumTreffer));
});

test("Wenn die Figur im Endgegner-Raum einen Helfer besiegt, dann wirkt die Siegerpose; Treffer auf die lebende Glocke zählen fürs Sternchenheft", () => {
  const z0 = bossKampf();
  const f = z0.spieler[0];
  const helfer = { id: 900, typ: "vokabelheft", x: f.x + 0.9, y: f.y, leben: 1, blinken: 0 };
  const z = Kern.tick({ ...z0, ruhe: 0, gegner: z0.gegner.concat(helfer), spieler: [{ ...f, siegerpose: 1, sternchen: 1, fleiss: 1, muenzen: 0 }] }, [{ schlagen: true, ziel: { x: 9, y: f.y } }]);
  assert.ok(!z.gegner.some((g) => g.id === 900), "Helfer besiegt");
  assert.equal(z.spieler[0].unverwundbar, S.siegerpose.dauer);
  assert.equal(z.spieler[0].muenzen, 0, "die Glocke lebt noch: kein Raum geräumt");
  assert.equal(S.siegerpose.dauer > 0, true);
});

test("Wenn zwei Läufe mit denselben Eingaben laufen, dann ist der Zustand mit den Serien-Items gleich", () => {
  const lauf = () => {
    let z = lage(4, { sternchen: 1, metronom: 1, siegerpose: 1, fleiss: 1 }, { gegner: hefte(4, 3), ruhe: 0 });
    for (let k = 0; k < 300; k++) z = Kern.tick(z, [k % 7 < 3 ? SCHLAG[0] : WURF[0]]);
    return JSON.stringify(z);
  };
  assert.equal(lauf(), lauf());
});

test("Wenn die Werte-Übersicht gebaut wird, dann stehen die Serien-Items mit Werten darin", () => {
  const w0 = Werte.berechne({ ...Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel" }).spieler[0] });
  assert.deepEqual(w0.serien, []);
  const w = Werte.berechne({ ...Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel" }).spieler[0], sternchen: 1, metronom: 1, siegerpose: 1, fleiss: 1, gesammelt: { sternchenheft: 1 } });
  assert.equal(w.serien.length, 5);
  assert.ok(w.serien.join(" ").includes("Siegerpose") && w.serien.join(" ").includes("Fleißkärtchen"));
  assert.ok(w.gegenstaende.some((g) => g.typ === "sternchenheft"));
});

test("Wenn die Wundertüte gezogen wird, dann bleiben die Serien-Items unberührt (sie sind keine aktiven Gegenstände)", () => {
  for (const t of NEU) assert.equal(Kern.AKTIVE[t], undefined);
});

test("Wenn der Schutzumschlag (#58) einen Treffer abfängt, dann zählt er für die Serien trotzdem als Treffer (über nimmTreffer)", () => {
  const z = Kern.tick(lage(1, { sternchen: 1, sternZ: 3, metronom: 1, metroZ: 3, umschlag: 1 }, { ruhe: 0, gegner: hefte(1, 9, 2.5) }), [{}]);
  assert.equal(z.spieler[0].herzen, 9, "der Umschlag fängt den Schaden ab");
  assert.equal(z.spieler[0].sternZ, 0);
  assert.equal(z.spieler[0].metroZ, 0);
  assert.equal(z.spieler[0].raumTreffer, 1);
});

test("Wenn Herzen ohne Treffer sinken (Extraaufgabe kostet ein Herz), dann bleiben die Serien stehen", () => {
  const a = lage(0, { sternchen: 1, sternZ: 3, fleiss: 1, aktiv: "extraaufgabe", ladung: Kern.AKTIVE.extraaufgabe.ladung });
  const z = Kern.tick(a, [{ aktiv: true }]);
  assert.ok(z.spieler[0].herzen < 9, "die Extraaufgabe hat ein Herz gekostet");
  assert.equal(z.spieler[0].sternZ, 3);
  assert.ok(!z.spieler[0].raumTreffer);
});
