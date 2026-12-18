// #40 Seltene Fundstücke mit einmaligem Effekt (Feueralarm, Hitzefrei, Zeugnis, Pausenklingel, Notenpolster, Klassenbuch).
// Nahtstelle: Kern.neuesSpiel und Kern.tick (Datensatz: Kern.SELTENE), dazu Kern.seltenerTyp für die Ziehung.
const { test, assert, Kern } = require("./hilfen.js");

const S = Kern.SELTENE;
const RAUM = ["################", "#..............#", "#.S............#", "#..............#", "#..............#", "################"]; // Figur bei (2.5, 2.5)
const heft = (id, x, y, felder) => ({ id, typ: "vokabelheft", x, y, leben: 6, blinken: 0, aufmerksam: 99999, ...felder });
const glocke = (felder) => ({ id: 9, typ: "schulglocke", x: 12.5, y: 3.5, leben: 650, blinken: 0, ...felder });
// Lage: die Figur steht auf dem Fundstück `typ`; Gegner und Geschosse wie angegeben (Ruhe an: sie tun beim ersten Tick nichts).
function lage(typ, gegner = [], felder = {}, extra = {}) {
  const z = Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel", ...(extra.spielerAnzahl ? { spielerAnzahl: extra.spielerAnzahl } : {}) });
  const spieler = z.spieler.map((s) => ({ ...s, herzen: 2, herzenMax: 5, ...felder }));
  return { ...z, ruhe: 50, spieler, gegner, geschosse: extra.geschosse || [], raum: { ...z.raum, tuerenZu: gegner.length > 0 },
           gegenstaende: [{ id: 3, typ, x: 2.5, y: 2.5 }], naechsteGegenstandId: 4 };
}
const gift = (id, x, y) => ({ x, y, vx: 0.01, vy: 0, von: "gegner", schaden: 1, radius: 0.1, id, lebensdauer: 100 });

test("Wenn der Datensatz geladen ist, dann gibt es sechs seltene Fundstücke mit Name, Effekt, Gewicht und Regel für den Endgegner", () => {
  assert.equal(Object.keys(S).length, 6);
  for (const [t, d] of Object.entries(S)) {
    assert.ok(d.name && d.beschreibung && d.farbe && d.effekt && d.gewicht > 0, t);
    assert.ok(["nicht", "wirkt"].includes(d.endgegner), t + ": Regel für den Endgegner");
    for (const andere of [Kern.GEGENSTAENDE, Kern.FAEHIGKEITEN, Kern.AKTIVE]) assert.equal(andere[t], undefined, t + " nur in SELTENE");
  }
});

test("Wenn eine Figur ein Fundstück aufhebt, dann liegt es nicht mehr da und eine große Einblendung nennt es", () => {
  const z = Kern.tick(lage("klassenbuch"), [{}]);
  assert.equal(z.gegenstaende.length, 0);
  assert.equal(z.meldung.gross, true);
  assert.equal(z.meldung.text, "Klassenbuch!");
  assert.equal(z.meldung.unter, S.klassenbuch.beschreibung);
  assert.equal(z.meldung.ticksRest, Kern.SELTEN_MELDUNG_DAUER);
});

test("Wenn die Figur das Feueralarm-Fundstück aufhebt, dann erstarren die normalen Gegner für die Dauer im Datensatz", () => {
  const z = Kern.tick(lage("feueralarm", [heft(1, 8.5, 2.5), heft(2, 9.5, 4.5)]), [{}]);
  assert.deepEqual(z.gegner.map((g) => g.geblendet), [S.feueralarm.dauer, S.feueralarm.dauer]);
  const spaeter = Kern.tick({ ...z, ruhe: 0 }, [{}]);
  assert.deepEqual(spaeter.gegner.map((g) => [g.x, g.y]), z.gegner.map((g) => [g.x, g.y]), "stehen still");
});

test("Wenn ein Endgegner im Raum ist, dann erstarrt er beim Feueralarm nicht, seine Helfer aber schon", () => {
  const z = Kern.tick(lage("feueralarm", [glocke(), heft(1, 8.5, 2.5)]), [{}]);
  assert.ok(!(z.gegner.find((g) => g.typ === "schulglocke").geblendet > 0));
  assert.equal(z.gegner.find((g) => g.typ === "vokabelheft").geblendet, S.feueralarm.dauer);
});

test("Wenn die Figur Hitzefrei aufhebt, dann verlieren normale Gegner die Hälfte ihrer Leben (aufgerundet, mindestens 1 bleibt), der Endgegner nicht", () => {
  const z = Kern.tick(lage("hitzefrei", [heft(1, 8.5, 2.5, { leben: 6 }), heft(2, 9.5, 4.5, { leben: 5 }), heft(3, 9.5, 1.5, { leben: 1 }), glocke()]), [{}]);
  assert.deepEqual(z.gegner.map((g) => g.leben), [3, 3, 1, 650]);
});

test("Wenn die Figur das Zeugnis aufhebt, dann steigt sie sofort eine Stufe auf und darf eine Fähigkeit wählen (auch im Kampf gegen den Endgegner)", () => {
  const start = lage("zeugnis", [glocke()]);
  const z = Kern.tick(start, [{}]);
  assert.equal(z.spieler[0].stufe, start.spieler[0].stufe + 1);
  assert.equal(z.phase, "levelup");
  assert.equal(z.auswahl.length, Kern.AUSWAHL_ANZAHL);
});

test("Wenn die Figur die Pausenklingel aufhebt, dann verschwinden alle gegnerischen Geschosse, ihre eigenen Flieger bleiben", () => {
  const eigener = { ...gift(5, 6.5, 4.5), von: "spieler", figur: 0 };
  const z = Kern.tick(lage("pausenklingel", [heft(1, 12.5, 2.5)], {}, { geschosse: [gift(4, 6.5, 2.5), gift(6, 7.5, 3.5), eigener] }), [{}]);
  assert.deepEqual(z.geschosse.map((g) => g.von), ["spieler"]);
});

test("Wenn die Figur das Notenpolster aufhebt, dann ist sie die Dauer aus dem Datensatz unverwundbar und verliert beim Berühren kein Herz", () => {
  let z = Kern.tick(lage("notenpolster", [heft(1, 2.5, 2.5)]), [{}]);
  assert.equal(z.spieler[0].unverwundbar, S.notenpolster.dauer - 1, "der Tick zählt schon einmal herunter");
  z = { ...z, ruhe: 0 };
  for (let k = 0; k < 120; k++) z = Kern.tick(z, [{}]);
  assert.equal(z.spieler[0].herzen, 2, "die Gegner berühren sie, ohne Wirkung");
  assert.ok(z.spieler[0].unverwundbar > 0 && z.spieler[0].unverwundbar < S.notenpolster.dauer);
});

test("Wenn die Figur das Klassenbuch aufhebt, dann sind ihre Herzen voll", () => {
  const z = Kern.tick(lage("klassenbuch"), [{}]);
  assert.equal(z.spieler[0].herzen, 5);
});

test("Wenn zwei Figuren spielen und eine hebt auf, dann wirkt der Effekt für beide lebenden Figuren, der Fall des Fundstücks auf eine Figur macht es nicht doppelt", () => {
  const z0 = lage("klassenbuch", [], {}, { spielerAnzahl: 2 });
  const z = Kern.tick({ ...z0, spieler: z0.spieler.map((s, k) => ({ ...s, x: k === 0 ? 2.5 : 10.5, y: 2.5 })) }, [{}, {}]);
  assert.deepEqual(z.spieler.map((s) => s.herzen), [5, 5]);
  assert.equal(z.spieler.reduce((n, s) => n + (s.gesammelt.klassenbuch || 0), 0), 1, "gezählt nur beim Aufheber");
});

test("Wenn eine ausgeschiedene Figur im Koop mitspielt, dann wirkt der Effekt nur auf lebende Figuren", () => {
  const z0 = lage("klassenbuch", [], {}, { spielerAnzahl: 2 });
  const z = Kern.tick({ ...z0, spieler: [z0.spieler[0], { ...z0.spieler[1], herzen: 0, x: 10.5 }] }, [{}, {}]);
  assert.deepEqual(z.spieler.map((s) => s.herzen), [5, 0]);
});

test("Wenn ein Fundstück aufgehoben wird, dann ändert tick den alten Zustand nicht und das Ergebnis ist gleich (deterministisch)", () => {
  const z = lage("hitzefrei", [heft(1, 8.5, 2.5)]);
  const vorher = JSON.stringify(z);
  const a = Kern.tick(z, [{}]);
  assert.equal(JSON.stringify(z), vorher);
  assert.equal(JSON.stringify(Kern.tick(z, [{}])), JSON.stringify(a));
});

// ----- Ziehung -----
const spielerListe = (gesammelt = {}) => [{ ...Kern.neuesSpiel(1, { phase: "spiel" }).spieler[0], gesammelt }];
const zieheViele = (n, spieler, chance) => {
  const anzahl = {};
  let nichts = 0;
  for (let k = 1; k <= n; k++) { const t = Kern.seltenerTyp(k * 7919, spieler, chance); if (t) anzahl[t] = (anzahl[t] || 0) + 1; else nichts++; }
  return { anzahl, nichts };
};

test("Wenn oft gezogen wird, dann trifft die Chance (1,5 %) ungefähr zu und alle Typen kommen vor", () => {
  const { anzahl, nichts } = zieheViele(100000, spielerListe(), Kern.SELTEN_CHANCE_DROP);
  const summe = Object.values(anzahl).reduce((a, b) => a + b, 0);
  assert.ok(summe / 100000 > 0.012 && summe / 100000 < 0.018, `Anteil ${summe / 100000}`);
  assert.deepEqual(Object.keys(anzahl).sort(), Object.keys(S).sort());
  assert.equal(nichts + summe, 100000);
});

test("Wenn ein Typ im Run schon aufgehoben wurde, dann fällt er danach deutlich seltener", () => {
  const neu = zieheViele(60000, spielerListe(), 1).anzahl;
  const schon = zieheViele(60000, spielerListe({ hitzefrei: 2 }), 1).anzahl;
  assert.ok(schon.hitzefrei < neu.hitzefrei / 3, `${schon.hitzefrei} gegen ${neu.hitzefrei}`);
  assert.ok(schon.hitzefrei > 0, "kommt aber noch vor");
});

test("Wenn gezogen wird, dann bleibt der übrige Zufall unberührt: seltenerTyp verändert keinen Stand, und gewöhnliche Drops sind bei Chance 0 wie ohne", () => {
  assert.equal(Kern.seltenerTyp(12345, spielerListe(), 0), null);
  const a = Kern.zufallsTyp(12345, spielerListe(), []);
  Kern.seltenerTyp(12345, spielerListe(), 1);
  assert.deepEqual(Kern.zufallsTyp(12345, spielerListe(), []), a);
});

test("Wenn viele Gegner besiegt werden, dann fällt ab und zu ein seltenes Fundstück (liegt am Boden, ist nicht in den normalen Typen)", () => {
  let selten = 0, alle = 0;
  for (let seed = 1; seed <= 3000; seed++) {
    const z = lage(null, [heft(1, 3.5, 2.5, { leben: 1 })], {}, {});
    const start = { ...z, gegenstaende: [], zufall: seed };
    for (const g of Kern.tick(start, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]).gegenstaende) { alle++; if (S[g.typ]) selten++; }
  }
  assert.ok(alle > 300 && selten >= 1 && selten / alle < 0.1, `${selten} von ${alle}`);
});
