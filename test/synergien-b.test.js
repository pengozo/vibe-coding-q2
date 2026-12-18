// #67 Teil B: neue Synergien fangNavi, paradeNavi, alarmwelle, saugSchwamm, konfettiFoto.
// Nahtstelle: Kern.SYNERGIEN, Kern.aktiveSynergien, Kern.neuesSpiel und Kern.tick; Werte.berechne und Meldung.erwartet (Liste fehlender Assets).
const { test, assert, Kern, bossKampf, glocke } = require("./hilfen.js");
const Werte = require("../js/werte.js");
const Meldung = require("../js/meldung.js");

const IDS = ["fangNavi", "paradeNavi", "alarmwelle", "saugSchwamm", "konfettiFoto"];
const RAUM = ["################", "#..............#", "#.S............#", "#..............#", "#..............#", "#..............#", "################"];
const feind = (x, y, vx = -0.1, vy = 0) => ({ x, y, vx, vy, radius: 0.12, schaden: 1, von: "gegner" });
const heft = (id, x, y) => ({ id, typ: "vokabelheft", x, y, leben: 500, blinken: 0, aufmerksam: 99999 });
const eigene = (z) => z.geschosse.filter((g) => g.von !== "gegner");
const gegnerische = (z) => z.geschosse.filter((g) => g.von === "gegner");
function mit(felder = {}, geschosse = [], gegner = []) {
  const z = Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel" });
  return { ...z, ruhe: 0, spieler: [{ ...z.spieler[0], herzen: 5, herzenMax: 5, ...felder }], gegner, geschosse, raum: { ...z.raum, tuerenZu: gegner.length > 0 } };
}
const zeit = (z, n, e = [{}]) => { for (let k = 0; k < n; k++) z = Kern.tick(z, e); return z; };
const kosten = (id) => Kern.SYNERGIEN[id].zutaten;
// Eine Figur mit genau den Zutaten (Feld > 0 bzw. gehaltener aktiver Gegenstand), optional ohne die Zutat Nummer `ohne`
const figurMit = (id, ohne = -1) => Object.assign({}, ...kosten(id).filter((z, k) => k !== ohne).map((z) => (z.ist !== undefined ? { [z.feld]: z.ist } : { [z.feld]: 1 })));

test("Wenn der Datensatz geladen ist, dann haben die fünf Synergien Name, Wirkung, zwei Zutaten und ein Bild unter grafik/items/<id>.png (in der Liste fehlender Assets)", () => {
  const pfade = Meldung.erwartet(Kern).map((e) => e.pfad);
  for (const id of IDS) {
    const e = Kern.SYNERGIEN[id];
    assert.ok(e && e.name && e.beschreibung && e.zutaten.length === 2, id);
    assert.equal(e.bild, "items/" + id, id);
    assert.ok(pfade.includes("items/" + id + ".png"), id + " fehlt in der Liste fehlender Assets");
    for (const satz of [Kern.GEGENSTAENDE, Kern.AKTIVE, Kern.SELTENE, Kern.SCHAETZE, Kern.FAEHIGKEITEN]) assert.ok(!satz[id], id + " kollidiert");
  }
});

test("Wenn die Figur beide Zutaten hat, dann ist die Synergie aktiv; fehlt eine (auch der gehaltene aktive Gegenstand), dann nicht", () => {
  for (const id of IDS) {
    assert.ok(Kern.aktiveSynergien(figurMit(id)).includes(id), id + " aktiv");
    for (let k = 0; k < 2; k++) assert.ok(!Kern.aktiveSynergien(figurMit(id, k)).includes(id), id + " ohne Zutat " + k);
  }
  assert.ok(!Kern.aktiveSynergien({ notfallMax: 1, aktiv: "klassenfoto" }).includes("alarmwelle"), "ein anderer aktiver Gegenstand zählt nicht");
});

test("Wenn eine Synergie aktiv wird, dann erscheint die Meldung einmal und sie steht in der Werte-Übersicht", () => {
  const z = Kern.tick(mit(figurMit("alarmwelle")), [{}]);
  assert.match(z.meldung.text, /^Synergie: Alarmwelle/);
  const w = Werte.berechne(z.spieler[0]);
  const e = w.synergien.find((q) => q.typ === "alarmwelle");
  assert.ok(e && e.aktiv && e.zutaten.join(" + ") === "Notfallknopf + Trillerpfeife", JSON.stringify(e));
  for (const id of IDS) assert.ok(w.synergien.some((q) => q.typ === id), id + " in der Übersicht");
});

test("Fang-Navi: Wenn ein Abfangflieger die Synergie trägt, dann lenkt er auf ein gegnerisches Geschoss; ohne sie fliegt er vorbei", () => {
  const flieger = (syn) => ({ x: 4, y: 3, vx: 0.1, vy: 0, radius: 0.12, schaden: 1, figur: 0, abfang: 2, ...(syn ? { syn: ["fangNavi"] } : {}) });
  const ziel = feind(9, 4.5, 0, 0);
  assert.equal(gegnerische(zeit(mit({}, [flieger(true), ziel]), 70)).length, 0, "mit Fang-Navi abgefangen");
  assert.equal(gegnerische(zeit(mit({}, [flieger(false), ziel]), 70)).length, 1, "ohne vorbei");
});

test("Fang-Navi: Wenn die Figur Abfangflieger und Navi hat, dann tragen ihre Flieger die Synergie; nur mit Abfangflieger nicht", () => {
  const wurf = [{ werfen: true, ziel: { x: 9, y: 2.5 } }];
  assert.ok(eigene(Kern.tick(mit(figurMit("fangNavi")), wurf))[0].syn.includes("fangNavi"));
  assert.ok(!(eigene(Kern.tick(mit({ abfang: 1 }), wurf))[0].syn || []).includes("fangNavi"));
});

test("Fang-Navi: Wenn ein Endgegner im Raum ist, dann wirkt es wie sonst (Regel: wirkt)", () => {
  const z0 = bossKampf();
  const flieger = { x: 4, y: 5.5, vx: 0.1, vy: 0, radius: 0.12, schaden: 1, figur: 0, abfang: 2, syn: ["fangNavi"] };
  const z = zeit({ ...z0, ruhe: 0, geschosse: [flieger, feind(9, 7, 0, 0)] }, 70);
  assert.equal(gegnerische(z).filter((g) => g.y === 7).length, 0);
});

test("Parade-Navi: Wenn die Figur Parade und Navi hat, dann lenkt das zurückgeschlagene Geschoss zum Gegner; ohne Navi fliegt es geradeaus", () => {
  const schlag = [{ schlagen: true, ziel: { x: 9, y: 2.5 } }];
  const lauf = (felder) => zeit(Kern.tick(mit({ parade: 1, ...felder }, [feind(3.4, 2.5, -0.1)], [heft(1, 9.5, 4.5)]), schlag), 30);
  const mitNavi = eigene(lauf({ lenkt: 1 })).find((g) => g.abgelenkt), ohne = eigene(lauf({})).find((g) => g.abgelenkt);
  assert.ok(mitNavi && mitNavi.vy > 0.01, "dreht zum Gegner unten rechts");
  assert.ok(!ohne || ohne.vy === 0, "ohne Navi geradeaus");
});

test("Parade-Navi: Wenn die Figur zusätzlich die Gummischleuder hat, dann prallt das zurückgeschlagene Geschoss ab", () => {
  const schlag = [{ schlagen: true, ziel: { x: 9, y: 2.5 } }];
  const g = (felder) => eigene(Kern.tick(mit({ parade: 1, lenkt: 1, ...felder }, [feind(3.4, 2.5, -0.1)]), schlag)).find((q) => q.abgelenkt);
  assert.equal(g({ abprall: 2 }).prall, 2);
  assert.equal(g({}).prall, undefined);
});

test("Alarmwelle: Wenn der Notfallknopf ausgelöst wird, dann stößt er zusätzlich Gegner in der Weite der Trillerpfeife weg; ohne Trillerpfeife nicht", () => {
  const nah = heft(1, 4.5, 2.5), fern = heft(2, 12.5, 2.5);
  const notfall = (felder) => Kern.tick(mit({ notfallMax: 1, ...felder }, [feind(9, 4.5)], [nah, fern]), [{ notfall: true }]);
  const mitWelle = notfall({ aktiv: "trillerpfeife" });
  assert.ok(mitWelle.gegner.find((g) => g.id === 1).rueckstoss, "nah: weggestoßen");
  assert.ok(!mitWelle.gegner.find((g) => g.id === 2).rueckstoss, "fern: nicht");
  assert.equal(gegnerische(mitWelle).length, 0, "die Geschosse verschwinden wie sonst");
  assert.ok(!notfall({}).gegner.find((g) => g.id === 1).rueckstoss, "ohne Trillerpfeife nur die Geschosse");
  assert.ok(!notfall({ aktiv: "klassenfoto" }).gegner.find((g) => g.id === 1).rueckstoss, "ein anderer aktiver Gegenstand reicht nicht");
});

test("Alarmwelle: Wenn der Endgegner lebt, dann stößt sie ihn nicht weg, seine Helfer aber schon", () => {
  const z0 = bossKampf();
  const boss = glocke(z0), helfer = heft(77, boss.x - 1, boss.y);
  const z1 = Kern.tick({ ...z0, ruhe: 0, gegner: z0.gegner.concat([helfer]), geschosse: [feind(9, 9.5, 0, 0)], spieler: z0.spieler.map((s) => ({ ...s, x: boss.x - 2.5, y: boss.y, notfallMax: 1, aktiv: "trillerpfeife" })) }, [{ notfall: true }]);
  assert.ok(!glocke(z1).rueckstoss, "Endgegner bleibt stehen");
  assert.ok(z1.gegner.find((g) => g.id === 77).rueckstoss, "Helfer weggestoßen");
});

test("Saug-Schwamm: Wenn ein fressender Flieger die Synergie trägt, dann bekommt er je gefressenem Geschoss einen Durchschlag mehr; ohne sie nicht", () => {
  const flieger = (syn) => ({ x: 6, y: 3, vx: 0, vy: 0, radius: 0.12, schaden: 1, figur: 0, frisst: 1, durchschlag: 1, getroffen: [], ...(syn ? { syn: ["saugSchwamm"] } : {}) });
  const durch = (syn) => eigene(Kern.tick(mit({}, [flieger(syn), feind(6.2, 3, -0.02), feind(6.2, 3.05, -0.02)]), [{}]))[0];
  assert.equal(durch(true).gefressen, 2);
  assert.equal(durch(true).durchschlag, 3, "1 + 2 gefressene");
  assert.equal(durch(false).durchschlag, 1);
});

test("Saug-Schwamm: Wenn die Figur Löschpapier-Flieger und Tafelschwamm hat, dann tragen ihre Flieger die Synergie", () => {
  const wurf = [{ werfen: true, ziel: { x: 9, y: 2.5 } }];
  assert.ok(eigene(Kern.tick(mit(figurMit("saugSchwamm")), wurf))[0].syn.includes("saugSchwamm"));
  assert.ok(!(eigene(Kern.tick(mit({ frisst: 1 }), wurf))[0].syn || []).includes("saugSchwamm"));
});

test("Konfetti-Foto: Wenn das Klassenfoto ausgelöst wird, dann fliegt der Ring doppelt (16 statt 8 Flieger); ohne Partner nicht", () => {
  const ring = (felder) => eigene(Kern.tick(mit({ ladung: 3, ...felder }), [{ aktiv: true }])).length;
  assert.equal(ring({ konfetti: 1, aktiv: "klassenfoto" }), 16);
  assert.equal(ring({ konfetti: 1, aktiv: "trillerpfeife" }), 8, "ohne Klassenfoto einfach");
  assert.equal(ring({ aktiv: "klassenfoto" }), 0, "ohne Konfetti-Ring kein Ring");
});

test("Wenn zwei gleiche Läufe mit allen fünf Synergien gespielt werden, dann sind die Zustände gleich", () => {
  const felder = { abfang: 1, lenkt: 1, parade: 1, abprall: 1, notfallMax: 1, aktiv: "klassenfoto", ladung: 3, frisst: 1, durchschlag: 1, konfetti: 1 };
  const lauf = () => {
    let z = mit(felder, [feind(9, 2.5), feind(9, 4.5)], [heft(1, 8.5, 3.5)]);
    for (let k = 0; k < 120; k++) z = Kern.tick(z, [{ werfen: k % 3 === 0, ziel: { x: 9, y: 3 }, schlagen: k % 17 === 0, aktiv: k === 10, notfall: k === 40 }]);
    return z;
  };
  assert.deepEqual(lauf(), lauf());
});
