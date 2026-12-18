// #67 Teil A: Doppelter Umschlag, Magnet-Kreis, Farbenfleck, Helfer-Fächer, Rückbahn, Klebepfütze.
// Nahtstelle: Datensatz Kern.SYNERGIEN, Kern.aktiveSynergien, Kern.tick (Zustand + Eingabe -> neuer Zustand), Werte.berechne, Meldung.erwartet.
const fs = require("node:fs");
const { test, assert, Kern, ticks, bossKampf, glocke } = require("./hilfen.js");
const Meldung = require("../js/meldung.js");
const Werte = require("../js/werte.js");
const Ton = require("../js/ton.js");

const S = Kern.SYNERGIEN;
// Werte der Synergien aus dem Datensatz (Feld wert)
const A = { umschlagLaden: S.doppelterUmschlag.wert.laden, kreisRadius: S.magnetKreis.wert.radius, fleckRadius: S.farbenfleck.wert.radius, helferAnteil: S.helferFaecher.wert.anzahl, rueckPrall: S.rueckbahn.wert.prall };
const IDS = ["doppelterUmschlag", "magnetKreis", "farbenfleck", "helferFaecher", "rueckbahn", "klebepfuetze"];
// Pro Synergie: Felder der Figur, mit denen sie wirkt (je Zutat eines), und Endgegner-Regel
const VOLL = {
  doppelterUmschlag: { umschlag: 1, schutzPlus: 15 },
  magnetKreis: { radierkreis: 1, magnet: 1 },
  farbenfleck: { klecks: 1, spur: 1 },
  helferFaecher: { banknachbar: 1, faecher: 1 },
  rueckbahn: { wurfart: "bumerang", abprall: 1 },
  klebepfuetze: { aktiv: "tintenfleck", klebt: 1 },
};
const REGEL = { doppelterUmschlag: "wirkt", magnetKreis: "–", farbenfleck: "wirkt", helferFaecher: "–", rueckbahn: "–", klebepfuetze: "wirkt" };

const RAUM = ["####################", "#..................#", "#..................#", "#..................#", "#.S................#", "#..................#", "#..................#", "#..................#", "####################"]; // Figur bei (2.5, 4.5)
const heft = (id, x, y, felder = {}) => ({ id, typ: "vokabelheft", x, y, leben: 1000, blinken: 0, aufmerksam: 99999, ...felder });
const mit = (felder = {}, gegner = [], extra = {}) => {
  const z = Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel" });
  return { ...z, ruhe: 100000, gegner, ...extra, spieler: [{ ...z.spieler[0], herzen: 99, herzenMax: 99, wurfSchaden: 4, ...felder }] };
};
const ZIEL = { x: 18.5, y: 4.5 };
const wirf = (z) => Kern.tick(z, [{ werfen: true, ziel: ZIEL }]);
const leer = (z, n) => ticks(z, [{}], n);
const leben = (z, id) => z.gegner.find((g) => g.id === id).leben;
const markiert = (z, id) => z.gegner.find((g) => g.id === id).markiert > 0;

test("Wenn der Datensatz geladen ist, dann stehen alle sechs Synergien mit Name, Text, Zutaten, Bild und Regel darin und kollidieren mit nichts", () => {
  for (const id of IDS) {
    const d = S[id];
    assert.ok(d && d.name && d.beschreibung && d.zutaten.length >= 2, id);
    assert.equal(d.bild, "items/" + id, id);
    assert.equal(d.endgegner, REGEL[id], id);
    for (const satz of ["GEGENSTAENDE", "AKTIVE", "SELTENE", "FAEHIGKEITEN", "SCHAETZE"]) assert.ok(!(id in Kern[satz]), id + " kollidiert mit " + satz);
  }
});

test("Wenn das Bild oder der Ton fehlt, dann stehen alle sechs in der Liste der Assets und im Ton-Datensatz", () => {
  const pfade = Meldung.erwartet(Kern).map((e) => e.pfad);
  const erzeugen = fs.readFileSync(__dirname + "/../werkzeuge/ton_erzeugen.py", "utf8");
  for (const id of IDS) {
    assert.ok(pfade.includes("items/" + id + ".png"), id + " Bild");
    assert.ok(Ton.TOENE.includes(id), id + " Ton");
    assert.ok(erzeugen.includes('"' + id + '":'), id + " in ton_erzeugen.py");
  }
});

test("Wenn eine Figur die Zutaten hat, dann ist die Synergie aktiv, ohne einen Partner nicht", () => {
  for (const id of IDS) {
    assert.ok(Kern.aktiveSynergien(VOLL[id]).includes(id), id);
    for (const feld of Object.keys(VOLL[id])) {
      const ohne = { ...VOLL[id] };
      delete ohne[feld];
      assert.ok(!Kern.aktiveSynergien(ohne).includes(id), id + " ohne " + feld);
    }
  }
  // "oder"-Zutaten: beide Wege gelten
  assert.ok(Kern.aktiveSynergien({ wurfart: "bumerang", durchschlag: 1 }).includes("rueckbahn"));
  assert.ok(Kern.aktiveSynergien({ aktiv: "kreidestaub", klebt: 1 }).includes("klebepfuetze"));
  assert.ok(!Kern.aktiveSynergien({ aktiv: "zirkelfalle", klebt: 1 }).includes("klebepfuetze"));
  assert.ok(!Kern.aktiveSynergien({ wurfart: "wasserbombe", abprall: 1 }).includes("rueckbahn"));
});

test("Wenn eine der Synergien zum ersten Mal wirkt, dann kommt die Meldung, und die Werte-Übersicht führt sie als aktiv", () => {
  for (const id of IDS) {
    const z = Kern.tick(mit(VOLL[id]), [{}]);
    assert.ok(z.spieler[0].synergien.includes(id), id + " bekannt");
    assert.match(z.meldung.text, /^Synergien?: /, id);
    assert.ok(z.meldung.text.includes(S[id].name), id + " steht in der Meldung");
    const w = Werte.berechne(z.spieler[0]).synergien.find((e) => e.typ === id);
    assert.equal(w.aktiv, true, id);
    assert.equal(w.name, S[id].name);
    assert.deepEqual(w.zutaten, S[id].zutaten.map((q) => q.name));
  }
});

// ---------- Doppelter Umschlag ----------
const SCHUTZRAUM = ["################", "#..............#", "#.S............#", "#..............#", "#..............#", "################"];
const feind = (x, y) => ({ x, y, vx: -0.1, vy: 0, radius: 0.12, schaden: 1, von: "gegner" });
const umschlagZ = (felder, boss = false) => {
  const z = boss ? bossKampf() : Kern.neuesSpiel(1, { raum: SCHUTZRAUM, phase: "spiel" });
  const s = { ...z.spieler[0], herzen: 5, herzenMax: 5, ...felder };
  return { ...z, ruhe: 100000, gegner: boss ? z.gegner : [], geschosse: [feind(s.x + 0.4, s.y)], spieler: [s] };
};

test("Doppelter Umschlag: Wenn der Umschlag einen Treffer abgefangen hat, dann zählt er nach 10 s wieder; ohne Heftumschlag erst im nächsten Raum", () => {
  assert.equal(A.umschlagLaden, 600);
  let z = Kern.tick(umschlagZ(VOLL.doppelterUmschlag), [{}]);
  assert.equal(z.spieler[0].herzen, 5, "kein Schaden");
  assert.equal(z.spieler[0].umschlagWeg, true);
  z = leer({ ...z, geschosse: [] }, A.umschlagLaden - 5);
  assert.equal(z.spieler[0].umschlagWeg, true, "noch nicht");
  z = leer(z, 10);
  assert.equal(z.spieler[0].umschlagWeg, false, "nach 10 s wieder bereit");
  z = Kern.tick({ ...z, spieler: z.spieler.map((s) => ({ ...s, unverwundbar: 0 })), geschosse: [feind(z.spieler[0].x + 0.4, z.spieler[0].y)] }, [{}]);
  assert.equal(z.spieler[0].herzen, 5, "der zweite Treffer wird wieder abgefangen");
  // ohne Heftumschlag
  let o = Kern.tick(umschlagZ({ umschlag: 1 }), [{}]);
  o = leer({ ...o, geschosse: [] }, A.umschlagLaden + 20);
  assert.equal(o.spieler[0].umschlagWeg, true, "ohne Partner bleibt er weg");
  // nur der Heftumschlag: der Treffer kostet ein Herz
  assert.equal(Kern.tick(umschlagZ({ schutzPlus: 15 }), [{}]).spieler[0].herzen, 4);
});

test("Doppelter Umschlag: Wenn der Endgegner-Raum läuft, dann lädt sich der Umschlag ebenso wieder auf (Regel: wirkt)", () => {
  let z = Kern.tick(umschlagZ(VOLL.doppelterUmschlag, true), [{}]);
  assert.equal(z.spieler[0].umschlagWeg, true);
  z = leer({ ...z, geschosse: [] }, A.umschlagLaden + 5);
  assert.equal(z.spieler[0].umschlagWeg, false);
});

// ---------- Magnet-Kreis ----------
const muenze = (x, y) => ({ id: 77, typ: "muenze", x, y, wert: 1 });
const kreisProbe = (felder) => {
  const bezug = Kern.tick(mit({ radierkreis: 1 }), [{}]); // Platz des Radiergummis (gleich in allen Läufen, auch wenn die Figur ihn im Lauf nicht hat)
  const r = Kern.begleiterPunkte(bezug.spieler[0]).find((b) => b.art === "radiergummikreis");
  let z = Kern.tick(mit(felder), [{}]);
  const s = z.spieler[0];
  const l = Math.hypot(r.x - s.x, r.y - s.y), c = { x: r.x + ((r.x - s.x) / l) * 0.5, y: r.y + ((r.y - s.y) / l) * 0.5 }; // 0,5 außerhalb des Radiergummis
  z = { ...z, gegenstaende: [muenze(c.x, c.y)], naechsteGegenstandId: 100 };
  const vor = Math.hypot(c.x - s.x, c.y - s.y);
  z = Kern.tick(z, [{}]);
  const m = z.gegenstaende.find((g) => g.id === 77);
  return { vor, nach: m ? Math.hypot(m.x - z.spieler[0].x, m.y - z.spieler[0].y) : 0 };
};

test("Magnet-Kreis: Wenn Radiergummi-Kreis und Magnet da sind, dann zieht der Radiergummi eine Münze an, die der Magnet allein nicht erreicht", () => {
  assert.ok(Math.hypot(0, 0) < A.kreisRadius);
  const mitBeiden = kreisProbe(VOLL.magnetKreis);
  assert.ok(mitBeiden.vor > 1, "außerhalb des Magnetradius: " + mitBeiden.vor);
  assert.ok(mitBeiden.nach < mitBeiden.vor - 0.05, `gezogen: ${mitBeiden.vor} -> ${mitBeiden.nach}`);
  const nurMagnet = kreisProbe({ magnet: 1 });
  assert.ok(Math.abs(nurMagnet.nach - nurMagnet.vor) < 1e-9 || nurMagnet.vor <= 1, "Magnet allein zieht sie nicht: " + nurMagnet.vor + " -> " + nurMagnet.nach);
  const nurKreis = kreisProbe({ radierkreis: 1 });
  assert.ok(Math.abs(nurKreis.nach - nurKreis.vor) < 1e-9, "Radiergummi allein zieht nichts");
});

test("Magnet-Kreis: Wenn die Münze weiter als der Radius vom Radiergummi liegt, dann bleibt sie liegen (Regel: im Endgegner-Raum unverändert)", () => {
  let z = Kern.tick(mit(VOLL.magnetKreis), [{}]);
  z = { ...z, gegenstaende: [muenze(z.spieler[0].x + A.kreisRadius + 3, z.spieler[0].y)], naechsteGegenstandId: 100 };
  const vor = z.gegenstaende[0].x;
  z = Kern.tick(z, [{}]);
  assert.equal(z.gegenstaende[0].x, vor);
});

// ---------- Farbenfleck ----------
test("Farbenfleck: Wenn der Klecks-Flieger mit Textmarker trifft, dann färbt er alle Gegner im Umkreis an, auch die außerhalb des Klecks-Schadens", () => {
  const nah = () => [heft(1, 6, 4.5), heft(2, 7.8, 4.6), heft(3, 6 + A.fleckRadius + 2, 4.5)];
  let z = leer(wirf(mit(VOLL.farbenfleck, nah())), 15);
  assert.ok(markiert(z, 1) && markiert(z, 2), "getroffener und naher Gegner sind markiert");
  assert.ok(!markiert(z, 3), "der ferne nicht");
  assert.equal(leben(z, 2), 1000, "kein Zusatzschaden außerhalb des Klecks-Radius");
  z = leer(wirf(mit({ klecks: 1 }, nah())), 15);
  assert.ok(!markiert(z, 2), "ohne Textmarker keine Färbung");
  z = leer(wirf(mit({ spur: 1 }, nah())), 15);
  assert.ok(markiert(z, 1) && !markiert(z, 2), "ohne Klecks färbt nur der getroffene");
});

test("Farbenfleck: Wenn ein Endgegner im Umkreis steht, dann wird er auch gefärbt (Regel: wirkt)", () => {
  const typ = Object.keys(Kern.GEGNERTYPEN).find((t) => Kern.GEGNERTYPEN[t].endgegner);
  const boss = { ...heft(9, 7.8, 4.6), typ };
  const z = leer(wirf(mit(VOLL.farbenfleck, [heft(1, 6, 4.5), boss])), 15);
  assert.ok(markiert(z, 9));
});

// ---------- Helfer-Fächer ----------
const helferSchuesse = (z) => z.geschosse.filter((g) => Math.abs(g.schaden - 1 / A.helferAnteil) < 1e-9);
test("Helfer-Fächer: Wenn Banknachbar und Dreifachlocher da sind, dann wirft der Helfer drei Flieger im Fächer mit unverändertem Gesamtschaden", () => {
  const eigen = { wurfSchaden: 9 };
  const z = wirf(mit({ ...VOLL.helferFaecher, ...eigen }));
  const helfer = z.geschosse.filter((g) => Math.abs(g.schaden - 3) > 1e-9);
  assert.equal(helfer.length, 3, "drei Helfer-Flieger");
  assert.ok(Math.abs(helfer.reduce((a, g) => a + g.schaden, 0) - Kern.BEGLEITER.banknachbar.schaden) < 1e-9, "Gesamtschaden bleibt");
  assert.equal(new Set(helfer.map((g) => Math.round(Math.atan2(g.vy, g.vx) * 1000))).size, 3, "drei verschiedene Richtungen");
  const nurHelfer = wirf(mit({ banknachbar: 1, wurfSchaden: 9 }));
  assert.equal(nurHelfer.geschosse.filter((g) => g.schaden === Kern.BEGLEITER.banknachbar.schaden).length, 1, "ohne Dreifachlocher ein Flieger");
  const nurFaecher = wirf(mit({ faecher: 1, wurfSchaden: 9 }));
  assert.equal(helferSchuesse(nurFaecher).length, 0, "ohne Banknachbar kein Helfer");
});

test("Helfer-Fächer: Wenn im Endgegner-Raum geworfen wird, dann fächert der Helfer ebenso (Regel: nicht betroffen)", () => {
  const z0 = bossKampf();
  const z = Kern.tick({ ...z0, ruhe: 100000, spieler: z0.spieler.map((s) => ({ ...s, ...VOLL.helferFaecher, wurfSchaden: 9 })) }, [{ werfen: true, ziel: { x: 16.5, y: 5.5 } }]);
  assert.equal(helferSchuesse(z).length, 3);
});

// ---------- Rückbahn ----------
const bisRueck = (z) => {
  for (let t = 0; t < 120; t++) {
    z = Kern.tick(z, [{}]);
    const g = z.geschosse.find((q) => q.bumerang && q.bumerang.rueck);
    if (g) return g;
  }
  return null;
};
test("Rückbahn: Wenn der Bumerang mit Flummi oder Kreide umkehrt, dann prallt er auf dem Rückweg ab (mehrfach statt zu verschwinden)", () => {
  for (const zutat of [{ abprall: 1 }, { durchschlag: 1 }]) {
    const g = bisRueck(wirf(mit({ wurfart: "bumerang", ...zutat })));
    assert.ok(g, JSON.stringify(zutat));
    assert.ok(g.prall >= A.rueckPrall, "Rückweg mit Abprall: " + g.prall);
  }
  const ohne = bisRueck(wirf(mit({ wurfart: "bumerang" })));
  assert.ok(ohne && !(ohne.prall > 0), "ohne Flummi oder Kreide kein Abprall");
  const keinBumerang = wirf(mit({ abprall: 1 }));
  assert.ok(!keinBumerang.geschosse[0].syn, "Flummi allein: keine Synergie am Flieger");
});

test("Rückbahn: Wenn der Bumerang an der Wand umkehrt, dann prallt er danach ab (Rückweg mit Abprall) und trifft wie vorher auf Hin- und Rückweg", () => {
  const z = leer(wirf(mit({ wurfart: "bumerang", abprall: 1 }, [heft(1, 7, 4.5)])), 120);
  assert.ok(leben(z, 1) < 1000, "trifft weiter");
  assert.equal(z.geschosse.length, 0, "kehrt zur Figur zurück");
});

// ---------- Klebepfütze ----------
const AUSLOESEN = [{ aktiv: true, ziel: { x: 8.5, y: 4.5 } }];
const pfuetze = (typ, felder, gegner) => {
  const z = mit({ aktiv: typ, ladung: Kern.AKTIVE[typ].ladung, ...felder }, gegner, { ruhe: 0 });
  return Kern.tick(z, AUSLOESEN);
};
const weg = (z, n, id = 1) => { const x0 = z.gegner.find((g) => g.id === id).x; const z2 = leer(z, n); return { z2, d: Math.abs(z2.gegner.find((g) => g.id === id).x - x0) }; };

test("Klebepfütze: Wenn Tintenfleck mit Kaugummi gelegt ist, dann stehen Gegner in der Pfütze still; ohne Kaugummi gehen sie weiter", () => {
  const mitKleber = weg(pfuetze("tintenfleck", { klebt: 1 }, [heft(1, 4.7, 4.5)]), 20);
  assert.equal(mitKleber.d, 0, "festgeklebt");
  const ohneKleber = weg(pfuetze("tintenfleck", {}, [heft(1, 4.7, 4.5)]), 20);
  assert.ok(ohneKleber.d > 0.1, "ohne Kaugummi nur langsam: " + ohneKleber.d);
});

test("Klebepfütze: Wenn Kreidestaub mit Kaugummi liegt, dann kleben Gegner in der Wolke fest, auch der Endgegner (Regel: wirkt)", () => {
  const mitKleber = weg(pfuetze("kreidestaub", { klebt: 1 }, [heft(1, 4.5, 4.5)]), 20);
  assert.equal(mitKleber.d, 0);
  const ohneKleber = weg(pfuetze("kreidestaub", {}, [heft(1, 4.5, 4.5)]), 20);
  assert.ok(ohneKleber.d > 0.1);
  const k = bossKampf();
  const s = { ...k.spieler[0], x: 14.5, y: 5.5, aktiv: "kreidestaub", ladung: 3, klebt: 1, herzen: 99, herzenMax: 99 };
  const z = Kern.tick({ ...k, ruhe: 100000, spieler: [s] }, [{ aktiv: true, ziel: { x: 16.5, y: 5.5 } }]);
  assert.ok(glocke(z).fest > 0, "Endgegner klebt fest");
  const o = Kern.tick({ ...k, ruhe: 100000, spieler: [{ ...s, klebt: 0 }] }, [{ aktiv: true, ziel: { x: 16.5, y: 5.5 } }]);
  assert.ok(!(glocke(o).fest > 0), "ohne Kaugummi nicht");
});

// ---------- Gleichlauf ----------
test("Wenn zweimal mit demselben Zustand und denselben Eingaben gerechnet wird, dann ist alles gleich (alle sechs Synergien zugleich)", () => {
  const felder = { umschlag: 1, schutzPlus: 15, radierkreis: 1, magnet: 2, klecks: 1, spur: 1, banknachbar: 1, faecher: 1, wurfart: "bumerang", abprall: 1, klebt: 1, aktiv: "kreidestaub", ladung: 3 };
  const lauf = () => {
    let z = mit(felder, [heft(1, 6, 4.5), heft(2, 9, 6), heft(3, 12, 3)], { ruhe: 0, gegenstaende: [muenze(4, 5)], naechsteGegenstandId: 100 });
    for (let t = 0; t < 240; t++) z = Kern.tick(z, [t % 5 === 0 ? { werfen: true, ziel: ZIEL, aktiv: t === 5 } : { aktiv: false }]);
    return z;
  };
  const a = lauf(), b = lauf();
  assert.deepEqual(a, b);
  for (const id of IDS) assert.ok(a.spieler[0].synergien.includes(id), "bekannt: " + id);
});
