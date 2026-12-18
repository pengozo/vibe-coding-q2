// #59 Aktive Gegenstände I: Schleichweg, Extraaufgabe, Lostrommel, Wundertüte, Gong, Pausenbrot teilen, Energydrink.
// Nahtstelle: Kern.neuesSpiel und Kern.tick (Datensatz Kern.AKTIVE); dazu Meldung.erwartet und Werte.berechne.
const { test, assert, Kern, ticks } = require("./hilfen.js");
const Meldung = require("../js/meldung.js");
const Werte = require("../js/werte.js");

const A = Kern.AKTIVE;
const NEU = ["schleichweg", "extraaufgabe", "lostrommel", "wundertuete", "gong", "pausenbrotTeilen", "energydrink"];
const RAUM = ["################", "#..............#", "#.S....o.......#", "#..............#", "#..............#", "################"];
const LEERTASTE = [{ aktiv: true }];
const heft = (id, x, y, felder) => ({ id, typ: "vokabelheft", x, y, leben: 500, blinken: 0, aufmerksam: 99999, ...felder });
const boss = (id, x, y) => ({ id, typ: "schulglocke", x, y, leben: 740, blinken: 0, aufmerksam: 99999, phase: Object.keys(Kern.GEGNERTYPEN.schulglocke.phasen)[0] });
function mit(typ, gegner = [], felder = {}, anzahl = 1) {
  const z = Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel" });
  const f = (nr) => ({ ...z.spieler[0], x: 2.5 + nr, herzen: 5, herzenMax: 5, aktiv: typ, ladung: typ ? A[typ].ladung : 0, ...felder });
  return { ...z, ruhe: 0, spieler: Array.from({ length: anzahl }, (_, nr) => f(nr)), gegner, raum: { ...z.raum, tuerenZu: gegner.length > 0 } };
}

test("Wenn die Datensätze stehen, dann haben alle sieben Gegenstände Name, Ladung, Endgegner-Regel und ein Bild unter grafik/items/<id>.png", () => {
  assert.deepEqual(NEU.map((k) => A[k].ladung), [3, 3, 5, 4, 6, 5, 3]);
  assert.deepEqual(NEU.map((k) => A[k].endgegner), ["wirkt", "wirkt", "gesperrt", "wirkt", "wirkt", "wirkt", "wirkt"]);
  for (const k of NEU) {
    assert.ok(A[k].name && A[k].beschreibung && A[k].farbe && A[k].effekt, k);
    assert.equal(A[k].bild, "items/" + k);
    assert.equal(Kern.GEGENSTAENDE[k] || Kern.FAEHIGKEITEN[k] || Kern.SELTENE[k] || Kern.SCHAETZE[k], undefined, k + " kollidiert nicht");
  }
});

test("Wenn das Bild fehlt, dann stehen alle sieben in der Liste fehlender Assets", () => {
  const pfade = Meldung.erwartet(Kern).map((e) => e.pfad);
  for (const k of NEU) assert.ok(pfade.includes("items/" + k + ".png"), k);
});

test("Wenn der Schleichweg ausgelöst wird, dann steht die Figur auf einer freien Kachel (kein Tisch, kein Gegner) und der Sprung ist reproduzierbar", () => {
  const gegner = [heft(1, 4.5, 2.5), heft(2, 9.5, 3.5)];
  const a = Kern.tick(mit("schleichweg", gegner), LEERTASTE);
  const s = a.spieler[0];
  assert.equal(s.ladung, 0);
  assert.ok(Math.hypot(s.x - 2.5, s.y - 2.5) > 0.01, "hat sich bewegt");
  assert.ok(".S".includes(RAUM[Math.floor(s.y)][Math.floor(s.x)]));
  for (const g of a.gegner) assert.ok(Math.hypot(g.x - s.x, g.y - s.y) > 0.8, "nicht in einem Gegner");
  assert.deepEqual(Kern.tick(mit("schleichweg", gegner), LEERTASTE).spieler[0].x, s.x);
  for (let n = 0; n < 40; n++) { // über viele Zustände: nie in Wand oder Tisch
    const z = ticks(mit("schleichweg", [], {}), [{}], n);
    const f = Kern.tick(z, LEERTASTE).spieler[0];
    assert.ok(".S".includes(RAUM[Math.floor(f.y)][Math.floor(f.x)]));
    assert.notEqual(Math.floor(f.x) + "," + Math.floor(f.y), "7,2");
  }
});

test("Wenn die Extraaufgabe ausgelöst wird und die Figur mindestens 2 Herzen hat, dann kostet es 1 Herz und der Mehrschaden gilt bis Raumende", () => {
  const z = Kern.tick(mit("extraaufgabe", [heft(1, 9.5, 3.5)]), LEERTASTE);
  assert.equal(z.spieler[0].herzen, 4);
  assert.equal(z.spieler[0].extra, A.extraaufgabe.schadenPlus);
  const w = Kern.tick(z, [{ werfen: true, ziel: { x: 9.5, y: 3.5 } }]);
  assert.equal(w.geschosse[0].schaden, z.spieler[0].wurfSchaden + A.extraaufgabe.schadenPlus);
  const ende = Kern.tick({ ...z, gegner: [heft(1, 3.5, 2.5, { leben: 0.1 })], spieler: [{ ...z.spieler[0], schlag: null }] }, [{ schlagen: true, ziel: { x: 3.5, y: 2.5 } }]);
  assert.equal(ende.gegner.length, 0);
  assert.equal(ende.spieler[0].extra, 0, "Raum geschafft: der Mehrschaden endet");
});

test("Wenn die Figur nur 1 Herz hat, dann tut die Extraaufgabe nichts außer dem Signal (Ladung bleibt)", () => {
  const z = Kern.tick(mit("extraaufgabe", [], { herzen: 1 }), LEERTASTE);
  assert.equal(z.spieler[0].herzen, 1);
  assert.equal(z.spieler[0].ladung, A.extraaufgabe.ladung);
  assert.equal(z.spieler[0].signal, Kern.SIGNAL_DAUER);
  assert.ok(!z.spieler[0].extra);
});

test("Wenn die Lostrommel gedreht ist, dann gibt das nächste Level-up eine neu gezogene Auswahl (einmal), nur für diese Figur", () => {
  const stufe = (felder, anzahl = 1) => { const z = mit(null, [], { erfahrung: 9999, ...felder }, anzahl); return Kern.tick(z, [{}, {}].slice(0, anzahl)); };
  const ohne = stufe({}), mitTrommel = stufe({ trommel: true });
  assert.equal(ohne.phase, "levelup");
  assert.equal(mitTrommel.phase, "levelup");
  assert.equal(mitTrommel.auswahl.length, 3);
  assert.notDeepEqual(mitTrommel.auswahl, ohne.auswahl, "neue Ziehung");
  assert.ok(!mitTrommel.spieler[0].trommel, "verbraucht");
  const z = Kern.tick(mit("lostrommel"), LEERTASTE);
  assert.equal(z.spieler[0].trommel, true);
  assert.equal(z.spieler[0].ladung, 0);
  const koop = stufe({}, 2);
  const koopT = Kern.tick(mit(null, [], { erfahrung: 9999 }, 2), [{}, {}]);
  assert.deepEqual(koop.auswahl, koopT.auswahl);
  const nurEine = Kern.tick({ ...mit(null, [], { erfahrung: 9999 }, 2), spieler: mit(null, [], { erfahrung: 9999 }, 2).spieler.map((s, k) => (k === 0 ? { ...s, trommel: true } : s)) }, [{}, {}]);
  assert.notDeepEqual(nurEine.auswahl[0], koop.auswahl[0]);
  assert.ok(!nurEine.spieler[0].trommel && !nurEine.spieler[1].trommel);
});

test("Wenn die Lostrommel schon gedreht ist, dann ist sie nicht noch einmal auslösbar (einmal je Aufladung)", () => {
  const z = Kern.tick(mit("lostrommel", [], { trommel: true }), LEERTASTE);
  assert.equal(z.spieler[0].ladung, A.lostrommel.ladung);
  assert.equal(z.spieler[0].signal, Kern.SIGNAL_DAUER);
});

test("Wenn der Endgegner lebt, dann ist die Lostrommel gesperrt, die übrigen sechs wirken", () => {
  for (const k of NEU.filter((n) => n !== "wundertuete")) { // die Wundertüte hat ihre eigene Prüfung (Zufall)
    const z = Kern.tick(mit(k, [boss(1, 12.5, 3.5)], { herzen: 3, herzenMax: 5 }), LEERTASTE);
    const gesperrt = A[k].endgegner === "gesperrt";
    assert.equal(z.spieler[0].ladung, gesperrt ? A[k].ladung : 0, k);
    assert.equal(z.spieler[0].signal > 0, gesperrt, k);
  }
});

test("Wenn die Wundertüte ausgelöst wird, dann läuft ein anderer aktiver Effekt (wiederholbar), im Endgegner-Raum nach dessen Regel", () => {
  const gesehen = new Set();
  for (let n = 0; n < 40; n++) {
    const z0 = ticks(mit("wundertuete", [heft(1, 4.5, 2.5)], { herzen: 3, herzenMax: 5 }), [{}], n);
    const z = Kern.tick(z0, LEERTASTE);
    assert.ok([z.spieler[0].signal > 0 ? A.wundertuete.ladung : 0, Math.floor(A.wundertuete.ladung * A.zettelpost.eigenAnteil)].includes(z.spieler[0].ladung)); // #69: die Zettelpost allein lässt einen Teil der Ladung übrig
    assert.deepEqual(Kern.tick(z0, LEERTASTE).spieler[0], z.spieler[0], "gleicher Zustand gleiche Wirkung");
    if (z.spieler[0].zeigen) gesehen.add(z.spieler[0].zeigen.typ);
  }
  assert.deepEqual([...gesehen], ["wundertuete"]);
  let wirkt = 0, gesperrt = 0;
  for (let n = 0; n < 40; n++) {
    const z0 = ticks(mit("wundertuete", [boss(1, 12.5, 3.5)], { herzen: 3, herzenMax: 5 }), [{}], n);
    const z = Kern.tick(z0, LEERTASTE);
    if (z.spieler[0].ladung === 0 || !(z.spieler[0].signal > 0)) wirkt++; else { gesperrt++; assert.ok(z.spieler[0].signal > 0); }
  }
  assert.ok(wirkt > 0 && gesperrt > 0, "mal wirkt es, mal ist der gezogene Effekt gesperrt: " + wirkt + "/" + gesperrt);
});

test("Wenn der Gong ausgelöst wird, dann ist die Figur 4 s unverwundbar und wirft doppelt", () => {
  const z = Kern.tick(mit("gong", [heft(1, 9.5, 3.5)]), LEERTASTE);
  assert.ok(z.spieler[0].unverwundbar >= 240 - 1);
  assert.ok(z.spieler[0].doppelwurf >= 240 - 1);
  assert.equal(Kern.tick(z, [{ werfen: true, ziel: { x: 9.5, y: 3.5 } }]).geschosse.length, 2);
  const aus = ticks({ ...z, gegner: [], raum: { ...z.raum, tuerenZu: false } }, [{}], 241);
  assert.equal(aus.spieler[0].unverwundbar, 0);
});

test("Wenn das Pausenbrot geteilt wird, dann bekommt jede lebende Figur 1 Herz (höchstens bis herzenMax), ein Geist nicht", () => {
  const z0 = mit("pausenbrotTeilen", [], { herzen: 3 }, 2);
  const z1 = { ...z0, spieler: [z0.spieler[0], { ...z0.spieler[1], herzen: 5, aktiv: null, ladung: 0 }] };
  const a = Kern.tick(z1, [{ aktiv: true }, {}]);
  assert.deepEqual(a.spieler.map((s) => s.herzen), [4, 5]);
  const z2 = { ...z0, spieler: [z0.spieler[0], { ...z0.spieler[1], herzen: 0, aktiv: null, ladung: 0 }] };
  assert.equal(Kern.tick(z2, [{ aktiv: true }, {}]).spieler[1].herzen, 0);
  const z3 = { ...z0, spieler: [{ ...z0.spieler[0], herzen: 2 }, { ...z0.spieler[1], herzen: 2, aktiv: null, ladung: 0 }] };
  assert.deepEqual(Kern.tick(z3, [{ aktiv: true }, {}]).spieler.map((s) => s.herzen), [3, 3]);
  const voll = Kern.tick(mit("pausenbrotTeilen", [], { herzen: 5 }), LEERTASTE);
  assert.equal(voll.spieler[0].ladung, A.pausenbrotTeilen.ladung, "alle voll: kein Verbrauch");
});

test("Wenn der Energydrink ausgelöst wird, dann ist der Wurf halb so langsam gesperrt, die Figur schneller, und nach 6 s sind 3 s kein Wurf (Crash)", () => {
  const werfen = [{ werfen: true, ziel: { x: 9.5, y: 3.5 } }];
  const z = Kern.tick(mit("energydrink", [], { herzen: 5 }), LEERTASTE);
  assert.ok(z.spieler[0].energie > 0);
  const w = Kern.tick(z, werfen);
  assert.equal(w.spieler[0].abklingzeitWurf, Math.floor(w.spieler[0].abklingWurf * 0.5));
  const lauf = Kern.tick(z, [{ rechts: true }]);
  assert.ok(Math.abs((lauf.spieler[0].x - z.spieler[0].x) - z.spieler[0].tempo * 1.3) < 1e-9);
  let k = z, bisCrash = 0;
  while ((k.spieler[0].crash || 0) === 0 && bisCrash < 600) { k = Kern.tick(k, [{}]); bisCrash++; }
  assert.ok(bisCrash >= 350 && bisCrash <= 362, "etwa 6 s Energie: " + bisCrash);
  assert.equal(k.spieler[0].crash, A.energydrink.sperre);
  assert.equal(Kern.tick({ ...k, spieler: [{ ...k.spieler[0], abklingzeitWurf: 0 }] }, werfen).geschosse.length, 0, "Crash: kein Wurf");
  assert.equal(ticks(k, [{}], A.energydrink.sperre + 1).spieler[0].crash, 0);
  const frei = ticks({ ...k, spieler: [{ ...k.spieler[0], abklingzeitWurf: 0 }] }, [{}], A.energydrink.sperre + 1);
  assert.equal(Kern.tick(frei, werfen).geschosse.length, 1, "danach wieder Wurf");
});

test("Wenn zwei Figuren spielen, dann rechnen die Effekte aus Zustand und Eingabe gleich (zwei Läufe)", () => {
  for (const k of NEU) {
    const start = mit(k, [heft(1, 9.5, 3.5)], { herzen: 3 }, 2);
    const lauf = () => { let z = start; for (let n = 0; n < 200; n++) z = Kern.tick(z, [{ aktiv: n % 20 === 3, rechts: n % 7 < 3, werfen: true, ziel: { x: 9.5, y: 3.5 } }, { aktiv: n % 25 === 5 }]); return JSON.stringify(z); };
    assert.equal(lauf(), lauf(), k);
  }
});

test("Wenn die Werte-Übersicht gebaut wird, dann nennt sie den neuen aktiven Gegenstand mit Ladung und Wirkung", () => {
  const w = Werte.berechne(mit("gong").spieler[0]);
  assert.equal(w.aktiv.name, "Gong");
  assert.equal(w.aktiv.max, 6);
  assert.match(w.aktiv.wirkung, /unverwundbar/);
});

test("Wenn der Energydrink mit Trinkpäckchen oder Wälzer (#55) zusammentrifft, dann halbiert er deren Abklingzeit, und im Crash lädt der Aufgeladene Wurf (#56) nicht", () => {
  const werfen = [{ werfen: true, ziel: { x: 9.5, y: 3.5 } }];
  const basis = Kern.tick(mit(null), werfen).spieler[0].abklingWurf;
  const T = Kern.SCHAETZE.trinkpaeckchen.parameter, W = Kern.SCHAETZE.dickerWaelzer.parameter;
  const trink = Kern.tick(Kern.tick(mit("energydrink", [], { trink: 1 }), LEERTASTE), werfen);
  assert.equal(trink.spieler[0].abklingzeitWurf, Math.max(1, Math.floor(Math.max(1, Math.round(basis * T.abkling)) * A.energydrink.abklingFaktor)));
  const waelzer = Kern.tick(Kern.tick(mit("energydrink", [], { waelzer: 1 }), LEERTASTE), werfen);
  assert.equal(waelzer.spieler[0].abklingzeitWurf, Math.floor(Math.round(basis * W.abkling) * A.energydrink.abklingFaktor));
  const crash = mit(null, [], { aufladen: 1, crash: 50, lade: 10 });
  const halten = ticks(crash, werfen, 5);
  assert.equal(halten.spieler[0].lade, 0, "im Crash keine Ladung");
  assert.equal(Kern.tick(halten, [{ ziel: { x: 9.5, y: 3.5 } }]).geschosse.length, 0, "Loslassen im Crash wirft nicht");
});
