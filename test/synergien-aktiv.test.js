// #70 Synergien mit aktiven Gegenständen: Wirbel-Schwamm, Sammelschlag, Eisfarbe, Blendstrahl.
// Nahtstelle: Kern.tick (Zustand + Eingabe gibt neuen Zustand), Datensatz Kern.SYNERGIEN, Kern.aktiveSynergien(figur, team), Werte.berechne, Meldung.erwartet, Ton.ereignisse.
const fs = require("node:fs");
const { test, assert, Kern, bossKampf, glocke } = require("./hilfen.js");
const Werte = require("../js/werte.js");
const Meldung = require("../js/meldung.js");
const Bilder = require("../js/bilder.js");
const Ton = require("../js/ton.js");

const A = Kern.AKTIVE, S = Kern.SYNERGIEN;
const IDS = ["wirbelSchwamm", "sammelschlag", "eisfarbe", "blendstrahl"];
const RAUM = ["################", "#..............#", "#.S............#", "#..............#", "#..............#", "#..............#", "################"]; // Figur bei (2.5, 2.5)
const heft = (id, x, y, felder) => ({ id, typ: "vokabelheft", x, y, leben: 500, blinken: 0, aufmerksam: 99999, ...felder });
const AUSLOESEN = [{ aktiv: true, ziel: { x: 8.5, y: 2.5 } }]; // Blick nach rechts
const zeit = (z, n, e = [{}, {}]) => { for (let k = 0; k < n; k++) z = Kern.tick(z, e); return z; };
// Figuren: Nummer 0 auf (2.5, 2.5), Nummer 1 auf (2.5, 4.5); felder je Figur
function zwei(f0, f1, gegner = []) {
  const z = Kern.neuesSpiel(2, { raum: RAUM, phase: "spiel", spielerAnzahl: 2 }); // zwei vollständige Figuren
  const fig = (s, x, y, f) => ({ ...s, x, y, herzen: 99, herzenMax: 99, ...(f.aktiv ? { ladung: A[f.aktiv].ladung } : {}), ...f });
  return { ...z, ruhe: 0, gegner, spieler: [fig(z.spieler[0], 2.5, 2.5, f0), fig(z.spieler[1], 2.5, 4.5, f1)], raum: { ...z.raum, tuerenZu: gegner.length > 0 } };
}
function allein(felder, gegner = []) {
  const z = Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel" });
  return { ...z, ruhe: 0, gegner, spieler: [{ ...z.spieler[0], herzen: 99, herzenMax: 99, ...(felder.aktiv ? { ladung: A[felder.aktiv].ladung } : {}), ...felder }], raum: { ...z.raum, tuerenZu: gegner.length > 0 } };
}
// Endgegner-Raum mit einem Helfer (Heft) in der Nähe; die Figuren stehen bei (12.5, 5.5) und (12.5, 7.5)
function imBoss(f0, f1) {
  const b = bossKampf();
  const s = (f, y) => ({ ...b.spieler[0], x: 12.5, y, ...(f.aktiv ? { ladung: A[f.aktiv].ladung } : {}), ...f });
  return { ...b, ruhe: 0, gegner: b.gegner.concat([heft(90, 14.5, 5.5)]), spieler: f1 ? [s(f0, 5.5), s(f1, 7.5)] : [s(f0, 5.5)] };
}
const heftIn = (z) => z.gegner.find((g) => g.id === 90);

test("Wenn der Datensatz geladen ist, dann haben die vier Synergien Name, Wirkung, Zutaten, Bildpfad, Werte und freie Schlüssel", () => {
  for (const id of IDS) {
    assert.ok(S[id], id);
    assert.ok(S[id].name && S[id].beschreibung && S[id].wert, id);
    assert.equal(S[id].bild, "items/" + id, id);
    assert.ok(S[id].zutaten.length >= 2 && S[id].zutaten.every((z) => z.name && (z.feld || z.eineVon)), id);
    for (const z of S[id].zutaten.flatMap((u) => u.eineVon || [u])) if (z.feld === "aktiv") assert.ok(A[z.ist], id + ": " + z.ist + " ist ein aktiver Gegenstand");
    for (const satz of [Kern.GEGENSTAENDE, Kern.FAEHIGKEITEN, A, Kern.SELTENE, Kern.SCHAETZE]) assert.ok(!(id in satz), id + " kollidiert nicht");
  }
});

test("Wenn die Zutaten (auch als „oder“) vorhanden sind, dann ist die Synergie aktiv; ohne eine Zutat nicht", () => {
  const eins = (s, team) => Kern.aktiveSynergien(s, team);
  assert.ok(eins({ aktiv: "tafelmagnet", durchschlag: 1 }).includes("wirbelSchwamm"));
  assert.ok(!eins({ aktiv: "tafelmagnet", durchschlag: 0 }).includes("wirbelSchwamm"));
  assert.ok(!eins({ aktiv: "kuehlakku", durchschlag: 1 }).includes("wirbelSchwamm"));
  for (const f of ["spur", "klebt"]) {
    assert.ok(eins({ aktiv: "kuehlakku", [f]: 1 }).includes("eisfarbe"), "Kühlakku + " + f);
    assert.ok(!eins({ aktiv: "stoppuhr", [f]: 1 }).includes("eisfarbe"));
  }
  assert.ok(!eins({ aktiv: "kuehlakku" }).includes("eisfarbe"), "ohne Partner nicht");
  // zwei aktive Zutaten: nur mit dem Partner (team); eine Figur trägt immer nur einen aktiven Gegenstand
  const m = { aktiv: "tafelmagnet", herzen: 3 }, d = { aktiv: "durchsage", herzen: 3 }, st = { aktiv: "stinkbombe", herzen: 3 }, x = { aktiv: "stoppuhr", herzen: 3 };
  assert.ok(!eins(m).includes("sammelschlag"), "allein nicht");
  assert.ok(eins(m, [m, d]).includes("sammelschlag") && eins(m, [m, st]).includes("sammelschlag"), "Durchsage oder Stinkbombe");
  assert.ok(!eins(m, [m, x]).includes("sammelschlag"), "anderer Partner nicht");
  assert.ok(!eins(m, [m, { ...d, herzen: 0 }]).includes("sammelschlag"), "ein gefallener Partner zählt nicht");
  const p = { aktiv: "overheadprojektor", herzen: 3 }, t = { aktiv: "tintenstrahl", herzen: 3 };
  assert.ok(eins(p, [p, t]).includes("blendstrahl") && eins(t, [p, t]).includes("blendstrahl"));
  assert.ok(!eins(p, [p, x]).includes("blendstrahl") && !eins(p).includes("blendstrahl"));
});

test("Wenn eine Figur eine Synergie mit aktivem Gegenstand zum ersten Mal hat, dann steht „Synergie: …“ in der Meldung und die Werte-Übersicht zeigt sie als aktiv", () => {
  let z = allein({ aktiv: "kuehlakku", spur: 1 });
  z = Kern.tick(z, [{}]);
  assert.match(z.meldung.text, /^Synergie: Eisfarbe/);
  const w = Werte.alle(z)[0].synergien.find((e) => e.typ === "eisfarbe");
  assert.ok(w.aktiv);
  assert.deepEqual(w.zutaten, ["Kühlakku", "Textmarker oder Kaugummi"]);
  // Koop: beide Figuren sehen den Blendstrahl
  let k = zeit(zwei({ aktiv: "overheadprojektor" }, { aktiv: "tintenstrahl" }), 1);
  assert.match(k.meldung.text, /^Synergie: Blendstrahl/);
  assert.ok(Werte.alle(k).every((f) => f.synergien.find((e) => e.typ === "blendstrahl").aktiv));
  assert.ok(!Werte.alle(allein({ aktiv: "overheadprojektor" }))[0].synergien.find((e) => e.typ === "blendstrahl").aktiv);
  // Sammelschlag: beide Partner sehen ihn als aktiv (auch wer die Durchsage trägt), mit dem Zusatz (Koop)
  const sam = zeit(zwei({ aktiv: "durchsage" }, { aktiv: "tafelmagnet" }), 1);
  assert.ok(Werte.alle(sam).every((f) => f.synergien.find((e) => e.typ === "sammelschlag").aktiv), "beide sehen den Sammelschlag");
  assert.ok(sam.spieler.every((s) => s.synergien.includes("sammelschlag")), "beide haben ihn gemeldet");
  const eintrag = Werte.alle(sam)[0].synergien.find((e) => e.typ === "sammelschlag");
  assert.equal(eintrag.name, "Sammelschlag (Koop)");
  assert.ok(eintrag.koop && !Werte.alle(sam)[0].synergien.find((e) => e.typ === "eisfarbe").koop);
});

test("Wenn die Datensätze geladen sind, dann stehen Bild und Ton der Synergien in den Listen fehlender Assets und im Ton-System", () => {
  const erw = Meldung.erwartet(Kern, Bilder.DING_BILDER).map((e) => e.pfad);
  for (const id of IDS) {
    assert.ok(erw.includes("items/" + id + ".png"), id + " in der Liste fehlender Bilder");
    assert.ok(Ton.TOENE.includes(id), id + " als Ton");
  }
  const py = fs.readFileSync(__dirname + "/../werkzeuge/ton_erzeugen.py", "utf8");
  for (const id of IDS) assert.match(py, new RegExp('"' + id + '": \\("[^"]+", (0\\.[5-9]|1\\.[0-2])\\)'), id + " mit Beschreibung und 0,5 bis 1,2 s in TOENE");
});

// --- Wirbel-Schwamm: Tafelmagnet + Tafelschwamm ---
test("Wenn der Tafelmagnet mit Tafelschwamm ausgelöst wird, dann sind die Gezogenen gestaut (wirbel) und schneller am Punkt; ohne Tafelschwamm nicht", () => {
  const gegner = () => [heft(0, 7.5, 2.5)];
  const mitS = zeit(allein({ aktiv: "tafelmagnet", durchschlag: 1 }, gegner()), 1, AUSLOESEN.map(() => AUSLOESEN[0]));
  const ohne = zeit(allein({ aktiv: "tafelmagnet", durchschlag: 0 }, gegner()), 1, [AUSLOESEN[0]]);
  assert.equal(mitS.gegner[0].zug.wirbel, true);
  assert.equal(ohne.gegner[0].zug.wirbel, undefined);
  const nach = (z) => zeit(z, 20, [{}]);
  assert.ok(nach(mitS).gegner[0].x < nach(ohne).gegner[0].x, "mit Wirbel schon weiter links (näher am Punkt)");
});

test("Wenn ein Flieger einen gestauten Gegner trifft, dann nehmen die anderen Gestauten in der Nähe mit; ohne Wirbel-Schwamm nicht", () => {
  const stau = (x, y, wirbel) => ({ x, y, rest: 100, ...(wirbel ? { wirbel: true } : {}) });
  const lage = (felder, wirbel) => allein(felder, [heft(0, 6.5, 2.5, { zug: stau(6.5, 2.5, wirbel) }), heft(1, 6.5, 3.3, { zug: stau(6.5, 3.3, wirbel) })]);
  const wurf = [{ werfen: true, ziel: { x: 8.5, y: 2.5 } }];
  const nachWurf = (z) => { z = Kern.tick(z, wurf); return zeit(z, 40, [{}]); };
  const ohneS = nachWurf(lage({ aktiv: "tafelmagnet", durchschlag: 0 }, true)); // ohne Tafelschwamm gilt die Synergie nicht
  assert.ok(ohneS.gegner[0].leben < 500 && ohneS.gegner[1].leben === 500, "nur der Getroffene verliert Leben");
  const mit = nachWurf(lage({ aktiv: "tafelmagnet", durchschlag: 1 }, true));
  assert.ok(mit.gegner[0].leben < 500 && mit.gegner[1].leben < 500, "beide verlieren Leben: " + mit.gegner.map((g) => g.leben));
  const ohneWirbel = nachWurf(lage({ aktiv: "tafelmagnet", durchschlag: 1 }, false));
  assert.ok(ohneWirbel.gegner[0].leben < 500 && ohneWirbel.gegner[1].leben === 500, "nicht Gestaute (ohne Wirbel) nicht");
});

test("Wenn der Endgegner-Raum den Tafelmagnet mit Schwamm erlebt, dann wirkt es auf den Helfer, der Endgegner bleibt davon unberührt (Regel des Tafelmagnets: nicht)", () => {
  const z = zeit(imBoss({ aktiv: "tafelmagnet", durchschlag: 1 }), 1, [{ aktiv: true, ziel: { x: 16.5, y: 5.5 } }]);
  assert.equal(heftIn(z).zug.wirbel, true);
  assert.equal(glocke(z).zug, undefined);
});

// --- Sammelschlag: Tafelmagnet + Durchsage oder Stinkbombe ---
test("Wenn der Tafelmagnet ausgelöst wird und die Partnerin Durchsage oder Stinkbombe trägt, dann schlägt am Zielpunkt nach der Zugzeit die Marke ein", () => {
  for (const partner of ["durchsage", "stinkbombe"]) {
    const M = A[partner].marke, Z = A.tafelmagnet.magnet;
    let z = zwei({ aktiv: "tafelmagnet" }, { aktiv: partner }, [heft(0, 7.5, 2.5)]);
    z = Kern.tick(z, [AUSLOESEN[0], {}]);
    const marke = z.objekte.find((o) => o.sammel);
    assert.ok(marke, partner + ": Marke da");
    assert.equal(marke.typ, partner);
    assert.deepEqual([marke.x, marke.y], [2.5 + Z.abstand, 2.5]);
    assert.equal(z.gegner[0].leben, 500, "noch kein Schaden");
    z = zeit(z, Z.dauer + 2, [{}, {}]);
    assert.equal(z.objekte.filter((o) => o.sammel).length, 0, "Marke ist eingeschlagen");
    assert.equal(z.gegner[0].leben, 500 - M.schaden * S.sammelschlag.wert.schadenFaktor, partner + ": Flächenschaden " + M.schaden);
  }
});

test("Wenn die Partnerin weder Durchsage noch Stinkbombe trägt (oder allein gespielt wird), dann gibt es keinen Sammelschlag", () => {
  for (const z0 of [zwei({ aktiv: "tafelmagnet" }, { aktiv: "stoppuhr" }, [heft(0, 7.5, 2.5)]), zwei({ aktiv: "tafelmagnet" }, {}, [heft(0, 7.5, 2.5)]), allein({ aktiv: "tafelmagnet" }, [heft(0, 7.5, 2.5)])]) {
    const z = zeit(z0, A.tafelmagnet.magnet.dauer + 5, [AUSLOESEN[0], {}]);
    assert.equal(z.objekte.filter((o) => o.sammel).length, 0);
    assert.equal(z.gegner[0].leben, 500);
  }
});

test("Wenn der Sammelschlag im Endgegner-Raum läuft, dann wirkt die Marke wie sonst (der Helfer wird gezogen, die Marke trifft im Radius auch den Endgegner)", () => {
  let z = imBoss({ aktiv: "tafelmagnet" }, { aktiv: "durchsage" });
  const vorher = glocke(z).leben;
  z = Kern.tick(z, [{ aktiv: true, ziel: { x: 16.5, y: 5.5 } }, {}]);
  assert.ok(z.objekte.some((o) => o.sammel), "Marke gesetzt");
  assert.ok(heftIn(z).zug, "Helfer gezogen");
  assert.equal(glocke(z).zug, undefined, "der Endgegner wird nicht gezogen");
  assert.equal(glocke(z).leben, vorher);
});

// --- Eisfarbe: Kühlakku + Textmarker oder Kaugummi ---
test("Wenn der Kühlakku mit Textmarker oder Kaugummi ausgelöst wird, dann nehmen markierte beziehungsweise klebrige Gefrorene Dauer- und Doppelschaden", () => {
  const K = A.kuehlakku.kuehl, E = S.eisfarbe.wert;
  for (const [feld, merkmal] of [["spur", { markiert: 100 }], ["klebt", { klebt: 100 }]]) {
    let z = allein({ aktiv: "kuehlakku", [feld]: 1 }, [heft(0, 4.5, 2.5, merkmal), heft(1, 4.5, 4.3)]); // der zweite steht weit genug weg, um nicht vom Textmarker mitgetroffen zu werden
    z = Kern.tick(z, [AUSLOESEN[0]]);
    assert.equal(z.gegner[0].frost, K.faktor * E.faktor, feld + ": doppelter Frostschaden");
    assert.ok(z.gegner[0].eis > 0 && z.gegner[0].gefroren > 0);
    assert.equal(z.gegner[1].frost, K.faktor, "der unmarkierte nur der normale Frost");
    assert.equal(z.gegner[1].eis, undefined);
    z = zeit(z, E.takt * 2, [{}]);
    assert.ok(z.gegner[0].leben <= 500 - E.schaden * 2, feld + ": Dauerschaden, Leben " + z.gegner[0].leben);
    assert.ok(z.gegner[1].leben === 500, "ohne Eisfarbe kein Dauerschaden");
  }
});

test("Wenn der Kühlakku ohne Textmarker/Kaugummi oder ohne markierte Gegner ausgelöst wird, dann gibt es keine Eisfarbe", () => {
  const frost = (felder, merkmal) => Kern.tick(allein({ aktiv: "kuehlakku", ...felder }, [heft(0, 4.5, 2.5, merkmal)]), [AUSLOESEN[0]]).gegner[0];
  assert.equal(frost({}, { markiert: 100 }).eis, undefined, "Markierung allein reicht nicht");
  assert.equal(frost({ spur: 1 }, {}).eis, undefined, "Textmarker, aber keiner markiert");
  assert.equal(frost({ spur: 1 }, {}).frost, A.kuehlakku.kuehl.faktor);
});

test("Wenn der Kühlakku im Endgegner-Raum auf den markierten Endgegner wirkt, dann gelten die Boss-Werte (kürzer, schwächer), verdoppelt vom Eis", () => {
  const z0 = imBoss({ aktiv: "kuehlakku", spur: 1 });
  const z = Kern.tick({ ...z0, gegner: z0.gegner.map((g) => (g.typ === "schulglocke" ? { ...g, markiert: 100, x: 14.5, y: 5.5 } : g)) }, [{ aktiv: true, ziel: { x: 16.5, y: 5.5 } }]);
  const K = A.kuehlakku.kuehl;
  assert.equal(glocke(z).frost, Math.min(K.boss.faktor * S.eisfarbe.wert.faktor, S.eisfarbe.wert.bossFaktor)); // gedeckelt: der Endgegner nimmt höchstens doppelten Schaden
  assert.ok(glocke(z).gefroren <= K.boss.dauer && glocke(z).eis > 0);
});

// --- Blendstrahl: Overheadprojektor + Tintenstrahl ---
test("Wenn der Tintenstrahl ausgelöst wird und die Partnerin den Overheadprojektor trägt, dann zielt die Linie auf den geblendeten Gegner und trifft ihn sicher; ohne Partner nicht", () => {
  const T = A.tintenstrahl.strahl;
  const lage = (f0) => zwei(f0, { aktiv: "tintenstrahl" }, [heft(0, 8.5, 5.6, { geblendet: 200 })]);
  // Figur 1 steht auf (2.5, 4.5), Blick nach rechts (Linie y = 4.5); der Gegner steht 1,1 daneben
  const feuer = [{}, { aktiv: true, ziel: { x: 8.5, y: 4.5 } }];
  const mit = zeit(lage({ aktiv: "overheadprojektor" }), T.dauer, feuer);
  const ohne = zeit(lage({ aktiv: "stoppuhr" }), T.dauer, feuer);
  assert.equal(ohne.gegner[0].leben, 500, "ohne Partner: Strahl geht daneben (Abstand 1,1 > Breite)");
  assert.ok(mit.gegner[0].leben < 500, "mit Blendstrahl getroffen: " + mit.gegner[0].leben);
});

test("Wenn der Overheadprojektor mit Partner Tintenstrahl blendet, dann bleiben die Geblendeten länger stehen; im Endgegner-Raum nur der Helfer, nicht der Endgegner", () => {
  const E = S.blendstrahl.wert;
  const z = Kern.tick(zwei({ aktiv: "overheadprojektor" }, { aktiv: "tintenstrahl" }, [heft(0, 5.5, 2.5)]), [AUSLOESEN[0], {}]);
  assert.equal(z.gegner[0].geblendet, A.overheadprojektor.dauer + E.plusDauer - 1); // der Tick zählt schon einmal herunter
  const ohne = Kern.tick(zwei({ aktiv: "overheadprojektor" }, {}, [heft(0, 5.5, 2.5)]), [AUSLOESEN[0], {}]);
  assert.equal(ohne.gegner[0].geblendet, A.overheadprojektor.dauer - 1);
  const b = Kern.tick(imBoss({ aktiv: "overheadprojektor" }, { aktiv: "tintenstrahl" }), [{ aktiv: true, ziel: { x: 16.5, y: 5.5 } }, {}]);
  assert.equal(heftIn(b).geblendet, A.overheadprojektor.dauer + E.plusDauer - 1); // der Tick zählt schon einmal herunter
  assert.ok(!(glocke(b).geblendet > 0), "der Endgegner wird nicht geblendet (Regel des Projektors)");
});

// --- Gleichlauf ---
test("Wenn zwei gleiche Läufe mit allen vier Synergien gespielt werden, dann sind alle Zustände gleich (deterministisch)", () => {
  const lauf = () => {
    let z = zwei({ aktiv: "tafelmagnet", durchschlag: 1 }, { aktiv: "durchsage", spur: 1 }, [heft(0, 7.5, 2.5, { markiert: 90 }), heft(1, 7.5, 3.2), heft(2, 9.5, 4.5, { geblendet: 100 })]);
    const auslosen = [AUSLOESEN[0], {}], werfen = [{ werfen: true, ziel: { x: 8.5, y: 2.5 } }, {}], strahl = [{}, { aktiv: true, ziel: { x: 8.5, y: 4.5 } }];
    for (let k = 0; k < 240; k++) z = Kern.tick(z, k === 1 ? auslosen : k === 5 ? strahl : k % 7 === 0 ? werfen : [{}, {}]);
    return z;
  };
  assert.deepEqual(lauf(), lauf());
});

test("Wenn eine Figur allein spielt, dann wirken Sammelschlag und Blendstrahl nie (nur Koop), egal welchen aktiven Gegenstand und welche Felder sie hat", () => {
  const koop = Object.keys(S).filter((id) => S[id].koop);
  assert.deepEqual(koop.sort(), ["blendstrahl", "sammelschlag"]);
  const felder = {};
  for (const id of Object.keys(S)) for (const z of S[id].zutaten.flatMap((u) => u.eineVon || [u])) if (z.feld && z.ist === undefined) felder[z.feld] = 1;
  for (const aktiv of Object.keys(A)) {
    const s = { ...felder, aktiv, herzen: 3 };
    for (const id of koop) assert.ok(!Kern.aktiveSynergien(s, [s]).includes(id), id + " allein mit " + aktiv);
  }
});
