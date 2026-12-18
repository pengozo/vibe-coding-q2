// #44 Synergien zwischen Gegenständen: Kombinationen, die mehr tun als die Summe.
// Nahtstelle: der Datensatz Kern.SYNERGIEN, Kern.aktiveSynergien(figur), Kern.neuesSpiel und Kern.tick (Wurf, Flug, Schlag, Meldung), Werte.berechne.
const { test, assert, Kern, bossRaum } = require("./hilfen.js");
const Werte = require("../js/werte.js");

const SAAL = ["################", "#..............#", "#.S............#", "#..............#", "#..............#", "#..............#", "#..............#", "#..............#", "################"];
const start = () => Kern.neuesSpiel(1, { raum: SAAL, phase: "spiel" });
// Figur auf (2.5, 2.5) mit diesen Feldern; die Gegner halten Ruhe (tun nichts), außer ruhe: 0
const mit = (felder, gegner = [], ruhe = 5000) => { const z = start(); return { ...z, ruhe, gegner, spieler: [{ ...z.spieler[0], herzen: 99, herzenMax: 99, ...felder }] }; };
const heft = (id, x, y, felder = {}) => ({ id, typ: "vokabelheft", x, y, leben: 1000, blinken: 0, ...felder });
const werfen = (ziel) => [{ werfen: true, ziel }];
const zeit = (z, n, e = [{}]) => { for (let k = 0; k < n; k++) z = Kern.tick(z, e); return z; };
const richtung = (g) => { const l = Math.sqrt(g.vx * g.vx + g.vy * g.vy); return { x: g.vx / l, y: g.vy / l }; };
const kosinus = (g, ziel) => { const r = richtung(g); const dx = ziel.x - g.x, dy = ziel.y - g.y, l = Math.sqrt(dx * dx + dy * dy); return (r.x * dx + r.y * dy) / l; };

const S = Kern.SYNERGIEN;
const IDS = ["schlaueKreide", "echoNavi", "billard", "farbfaecher", "klebewand", "turboNavi"];

test("Wenn der Datensatz geladen ist, dann gibt es mindestens 6 Synergien mit Name, Wirkung und Zutaten", () => {
  assert.ok(Object.keys(S).length >= 6);
  for (const id of IDS) {
    assert.ok(S[id], id);
    assert.ok(S[id].name && S[id].beschreibung, id);
    assert.ok(S[id].zutaten.length >= 2, id);
    for (const z of S[id].zutaten) assert.ok(z.name && (z.feld || z.immer), id);
  }
});

test("Wenn die Figur alle Zutaten einer Synergie hat, dann ist sie aktiv; fehlt eine, dann nicht", () => {
  for (const id of IDS) {
    const felder = S[id].zutaten.filter((z) => z.feld).map((z) => z.feld);
    const alle = Object.fromEntries(felder.map((f) => [f, 1]));
    assert.ok(Kern.aktiveSynergien(alle).includes(id), id + " aktiv");
    for (const f of felder) {
      const ohne = { ...alle, [f]: 0 };
      assert.ok(!Kern.aktiveSynergien(ohne).includes(id), id + " ohne " + f);
    }
  }
  assert.deepEqual(Kern.aktiveSynergien(start().spieler[0]), []);
});

test("Wenn eine Figur eine Synergie zum ersten Mal hat, dann erscheint genau einmal die Meldung „Synergie: …“", () => {
  let z = mit({ lenkt: 1, durchschlag: 1 });
  z = Kern.tick(z, [{}]);
  assert.match(z.meldung.text, /^Synergie: Schlaue Kreide/);
  assert.deepEqual(z.spieler[0].synergien, ["schlaueKreide"]);
  let neu = 0;
  for (let k = 0; k < 400; k++) { const vor = z.meldung; z = Kern.tick(z, [{}]); if (z.meldung && /^Synergie/.test(z.meldung.text) && (!vor || z.meldung.ticksRest > vor.ticksRest)) neu++; }
  assert.equal(neu, 0, "keine zweite Meldung");
  assert.equal(z.meldung, null, "die Meldung ist wieder weg");
});

test("Wenn nur eine Zutat da ist, dann gibt es weder Synergie noch Meldung", () => {
  for (const felder of [{ lenkt: 1 }, { durchschlag: 2 }, { abprall: 1 }, { spur: 1 }]) {
    const z = zeit(mit(felder), 3);
    assert.ok(!z.meldung || !/^Synergie/.test(z.meldung.text), JSON.stringify(felder));
  }
});

test("Schlaue Kreide: Wenn ein Navi-Flieger mit Durchschlag einen Gegner getroffen hat, dann zielt er sofort auf den nächsten (ohne Durchschlag-Navi nicht)", () => {
  const A = heft(0, 7.5, 2.5), B = heft(1, 7.5, 6.5);
  const nachTreffer = (felder) => {
    let z = mit(felder, [A, B]);
    z = Kern.tick(z, werfen({ x: 12, y: 2.5 }));
    for (let k = 0; k < 120; k++) {
      z = Kern.tick(z, [{}]);
      if (z.gegner[0].leben < 1000) return z;
    }
    throw new Error("kein Treffer");
  };
  const mitSyn = nachTreffer({ lenkt: 1, durchschlag: 1 });
  assert.equal(mitSyn.geschosse.length, 1, "der Flieger fliegt weiter");
  assert.ok(kosinus(mitSyn.geschosse[0], B) > 0.999, "zielt genau auf B");
});

test("Schlaue Kreide: Wenn nur das Navi (oder nur der Durchschlag) da ist, dann bleibt der Flug normal", () => {
  const A = heft(0, 7.5, 2.5), B = heft(1, 7.5, 6.5);
  let z = mit({ lenkt: 1, durchschlag: 0 }, [A, B]);
  z = zeit(Kern.tick(z, werfen({ x: 12, y: 2.5 })), 120);
  assert.ok(z.gegner[0].leben < 1000 && z.geschosse.length === 0, "trifft A und ist weg");
  z = mit({ durchschlag: 1 }, [A, B]);
  z = Kern.tick(z, werfen({ x: 12, y: 2.5 }));
  for (let k = 0; k < 120 && z.gegner[0].leben === 1000; k++) z = Kern.tick(z, [{}]);
  assert.ok(Math.abs(richtung(z.geschosse[0]).y) < 1e-9, "fliegt geradeaus weiter");
});

test("Echo-Navi: Wenn ein Navi-Flieger mit Abprall an der Wand abprallt, dann zielt er danach genau auf den nächsten Gegner", () => {
  const E = heft(0, 10.5, 6.5);
  const nachAbprall = (felder) => {
    let z = mit(felder, [E]);
    z = Kern.tick(z, werfen({ x: 14, y: 2.5 }));
    z = { ...z, geschosse: z.geschosse.map((g) => ({ ...g, x: 14.4 })) }; // kurz vor der rechten Wand
    for (let k = 0; k < 200; k++) {
      const vorher = z.geschosse[0];
      z = Kern.tick(z, [{}]);
      if (z.geschosse[0] && z.geschosse[0].prall < vorher.prall) return z.geschosse[0];
    }
    throw new Error("kein Abprall");
  };
  assert.ok(kosinus(nachAbprall({ lenkt: 1, abprall: 1 }), E) > 0.999);
});

test("Echo-Navi: Wenn nur ein Flieger mit Abprall ohne Navi prallt, dann dreht sich nur die Richtung an der Wand", () => {
  let z = mit({ abprall: 1 }, [heft(0, 6.5, 6.5)]);
  z = Kern.tick(z, werfen({ x: 14, y: 2.5 }));
  for (let k = 0; k < 200 && z.geschosse[0].vx > 0; k++) z = Kern.tick(z, [{}]);
  assert.ok(z.geschosse[0].vx < 0 && Math.abs(z.geschosse[0].vy) < 1e-9);
});

test("Billard: Wenn ein Flieger mit Durchschlag an der Wand abprallt, dann trifft er danach einen Gegner mehr; Abprall allein ändert den Durchschlag nicht", () => {
  const durchschlagNachAbprall = (felder) => {
    let z = Kern.tick(mit(felder), werfen({ x: 14, y: 2.5 }));
    for (let k = 0; k < 200 && z.geschosse[0].vx > 0; k++) z = Kern.tick(z, [{}]);
    return z.geschosse[0].durchschlag;
  };
  assert.equal(durchschlagNachAbprall({ abprall: 1, durchschlag: 1 }), 2);
  assert.equal(durchschlagNachAbprall({ abprall: 2, durchschlag: 1 }), 2, "nach dem ersten von zwei Abprallen");
  assert.equal(durchschlagNachAbprall({ abprall: 1 }), 0, "kein Durchschlag dazu");
});

test("Farbfächer: Wenn Textmarker und Dreifachlocher zusammen wirken, dann bleibt ein Gegner doppelt so lange markiert", () => {
  const markiert = (felder) => {
    let z = Kern.tick(mit(felder, [heft(0, 6.5, 2.5)]), werfen({ x: 6.5, y: 2.5 }));
    for (let k = 0; k < 100 && !(z.gegner[0].markiert > 0); k++) z = Kern.tick(z, [{}]);
    return z.gegner[0].markiert;
  };
  const einzeln = markiert({ spur: 1 });
  assert.ok(einzeln > 100 && einzeln <= 150);
  const beide = markiert({ spur: 1, faecher: 1 });
  assert.ok(beide > 250 && beide <= 300, "markiert " + beide);
});

test("Klebewand: Wenn ein Schlag mit Kaugummi einen Gegner gegen die Wand stößt, dann klebt er dort fest und steht still, danach läuft er wieder", () => {
  const raum = bossRaum([3, 5, "S"]);
  const schlag = (felder) => {
    let z = Kern.neuesSpiel(1, { raum, phase: "spiel" });
    z = { ...z, ruhe: 0, gegner: [heft(0, 0.9 + 1.1, 5.5)], spieler: [{ ...z.spieler[0], x: 3.5, y: 5.5, herzen: 99, herzenMax: 99, schlagSchaden: 1, ...felder }] };
    return zeit(z, 40, [{ schlagen: true, ziel: { x: 0.5, y: 5.5 } }]);
  };
  const ohne = schlag({ klebt: 0 });
  assert.ok(!(ohne.gegner[0].haftet > 0), "ohne Kaugummi nie");
  const mitK = schlag({ klebt: 1 });
  assert.ok(mitK.gegner[0].haftet > 0, "klebt");
  const hier = { x: mitK.gegner[0].x, y: mitK.gegner[0].y };
  const spaeter = zeit({ ...mitK, spieler: mitK.spieler.map((s) => ({ ...s, herzen: 99, x: 8.5, y: 8.5 })) }, 10);
  assert.deepEqual({ x: spaeter.gegner[0].x, y: spaeter.gegner[0].y }, hier, "bleibt an der Stelle");
  const viel = zeit(spaeter, 200);
  assert.ok(!(viel.gegner[0].haftet > 0), "löst sich wieder");
});

test("Klebewand: Wenn der Gegner nicht an eine Wand stößt, dann klebt er nicht", () => {
  let z = Kern.neuesSpiel(1, { raum: bossRaum([3, 5, "S"]), phase: "spiel" });
  z = { ...z, ruhe: 0, gegner: [heft(0, 6.5, 5.5)], spieler: [{ ...z.spieler[0], x: 5.5, y: 5.5, herzen: 99, herzenMax: 99, klebt: 1 }] };
  z = zeit(z, 8, [{ schlagen: true, ziel: { x: 12.5, y: 5.5 } }]);
  assert.ok(!(z.gegner[0].haftet > 0));
});

test("Turbo-Navi: Wenn Navi und schnelle Flieger zusammen wirken, dann lenkt der Flieger doppelt so stark zum Gegner", () => {
  const drehung = (felder) => {
    let z = Kern.tick(mit(felder, [heft(0, 8.5, 6.5)]), werfen({ x: 12, y: 2.5 }));
    const g0 = z.geschosse[0];
    z = Kern.tick(z, [{}]);
    const a = richtung(g0), b = richtung(z.geschosse[0]);
    return Math.abs(a.x * b.y - a.y * b.x);
  };
  const normal = drehung({ lenkt: 1 });
  const turbo = drehung({ lenkt: 1, wurfTempo: 0.05 });
  assert.ok(turbo > 1.7 * normal, turbo + " vs " + normal);
});

test("Wenn alle Synergien zugleich wirken, dann ändern sie Wurfschaden und Wurfrate nicht, und ein Flieger macht jedem Gegner höchstens einmal so viel Schaden wie ein Wurf", () => {
  const alle = { lenkt: 1, durchschlag: 3, abprall: 2, spur: 1, faecher: 1, klebt: 1, wurfTempo: 0.15 };
  const basis = mit({}).spieler[0], voll = mit(alle).spieler[0];
  const wb = Werte.berechne(basis), wv = Werte.berechne(voll);
  assert.equal(wv.wurfSchaden, wb.wurfSchaden);
  assert.equal(wv.wuerfeProSek, wb.wuerfeProSek);
  assert.deepEqual(Kern.aktiveSynergien(voll).slice().sort(), IDS.slice().sort()); // die Synergien aus Feldern (#44); die mit aktiven Gegenständen (#70) prüft synergien-aktiv.test.js
  const glocke = { ...Kern.neuesSpiel(1, { raum: bossRaum([3, 5, "S"], [14, 5, "B"]), phase: "spiel" }) };
  let z = { ...glocke, ruhe: 5000, spieler: [{ ...glocke.spieler[0], herzen: 99, herzenMax: 99, ...alle }] };
  const leben0 = z.gegner[0].leben;
  z = Kern.tick(z, werfen({ x: 14, y: 5.5 }));
  z = zeit(z, 300);
  assert.ok(leben0 - z.gegner[0].leben <= z.spieler[0].wurfSchaden + 1e-9, "Schaden " + (leben0 - z.gegner[0].leben));
});

test("Wenn die Werte-Übersicht berechnet wird, dann nennt sie alle Synergien mit Zutaten und ob sie wirken", () => {
  const w = Werte.berechne(mit({ lenkt: 1, durchschlag: 1 }).spieler[0]);
  assert.equal(w.synergien.length, Object.keys(S).length);
  const kreide = w.synergien.find((e) => e.typ === "schlaueKreide");
  assert.equal(kreide.aktiv, true);
  assert.equal(kreide.name, S.schlaueKreide.name);
  assert.ok(kreide.zutaten.length >= 2 && kreide.wirkung);
  assert.deepEqual(w.synergien.filter((e) => e.aktiv).map((e) => e.typ), ["schlaueKreide"]);
});
