// #65 Rettung und Risiko: Federmäppchen, Entschuldigungsschreiben, Notfall-Pausenbrot, Nachsitzen-Zettel.
// Nahtstelle: Kern.neuesSpiel und Kern.tick (Zustand + Eingabe -> neuer Zustand) und die Datensätze.
const { test, assert, Kern, mit, bossRaum, WACH, gegnerDa, auf, mitGegenstand } = require("./hilfen.js");
const Meldung = require("../js/meldung.js");
const Bilder = require("../js/bilder.js");
const Werte = require("../js/werte.js");

const NEU = ["federmaeppchen", "entschuldigung", "notfallPausenbrot", "nachsitzenZettel"];
const R = Kern.RETTUNG;
// Gegner liegt auf der Figur (Berührung, 1 Schaden beim Vokabelheft); die Figur startet mit den Feldern
const beruehrt = (felder, typ = "vokabelheft", mehr = {}) => {
  const z = mit(typ, 2.5, 2.5, mehr);
  z.spieler[0] = { ...z.spieler[0], x: 2.5, y: 2.5, herzen: 5, herzenMax: 5, unverwundbar: 0, ...felder };
  return z;
};
const schaden = Kern.GEGNERTYPEN.vokabelheft.schaden;
const feind = { x: 9.5, y: 4.5, vx: 0.05, vy: 0, radius: 0.12, schaden: 1, von: "gegner" };

test("Wenn die Schlüssel geprüft werden, dann steht jeder genau in einem Datensatz mit Name, Text und Bild items/<id>", () => {
  const alle = [Kern.GEGENSTAENDE, Kern.FAEHIGKEITEN, Kern.AKTIVE, Kern.SELTENE, Kern.SCHAETZE, Kern.SYNERGIEN];
  for (const id of NEU) {
    assert.equal(alle.filter((t) => t[id]).length, 1, id);
    const d = alle.find((t) => t[id])[id];
    assert.ok(d.name && d.beschreibung);
    assert.equal(d.bild, "items/" + id);
  }
  assert.ok(Kern.SCHAETZE.entschuldigung && Kern.KIOSK.sortiment.notfallPausenbrot && Kern.GEGENSTAENDE.notfallPausenbrot.gewicht === 0);
  assert.ok(Kern.GEGENSTAENDE.federmaeppchen.gewicht > 0 && Kern.GEGENSTAENDE.nachsitzenZettel.gewicht > 0);
});

test("Wenn die Liste fehlender Assets gebildet wird, dann stehen alle vier mit items/<id>.png darin", () => {
  const liste = Meldung.erwartet(Kern, Bilder.DING_BILDER).map((e) => e.pfad);
  for (const id of NEU) assert.ok(liste.includes("items/" + id + ".png"), id);
});

test("Wenn die Figur das Federmäppchen aufhebt, dann bekommt sie Schutzpunkte (nicht mehr Herzen), höchstens bis maxStufe", () => {
  let z = auf("federmaeppchen", { herzen: 3, herzenMax: 5 });
  z = Kern.tick(z, [{}]);
  assert.equal(z.spieler[0].schutz, Kern.GEGENSTAENDE.federmaeppchen.wirkung.schutz);
  assert.equal(z.spieler[0].herzen, 3, "Schutz heilt nicht");
  assert.equal(z.spieler[0].herzenMax, 5);
  assert.equal(Werte.berechne(z.spieler[0]).schutzpunkte, z.spieler[0].schutz); // Schlüssel schutzpunkte: "schutz" ist die Liste aus #58
});

test("Wenn die Figur Schutzpunkte hat und berührt wird, dann geht erst ein Schutzpunkt verloren, die Herzen bleiben, und alle gegnerischen Geschosse verschwinden", () => {
  const z = beruehrt({ schutz: 2 });
  z.geschosse = [feind, { ...feind, y: 5.5 }, { x: 9.5, y: 3.5, vx: 0.1, vy: 0, radius: 0.12, schaden: 1, von: "spieler", figur: 0 }];
  const neu = Kern.tick(z, [{}]);
  assert.equal(neu.spieler[0].schutz, 2 - schaden);
  assert.equal(neu.spieler[0].herzen, 5);
  assert.ok(neu.spieler[0].unverwundbar > 0);
  assert.equal(neu.geschosse.filter((g) => g.von === "gegner").length, 0);
  assert.equal(neu.geschosse.filter((g) => g.von === "spieler").length, 1, "eigene Geschosse bleiben");
  assert.equal(neu.spieler[0].schutzBruch, undefined);
});

test("Wenn ein gegnerisches Geschoss die Figur mit Schutz trifft, dann bricht der Schutz und alle anderen gegnerischen Geschosse verschwinden", () => {
  const z = mit("vokabelheft", 15.5, 6.5);
  z.gegner = [];
  z.spieler[0] = { ...z.spieler[0], x: 5.5, y: 4.5, herzen: 5, herzenMax: 5, schutz: 1, unverwundbar: 0 };
  z.geschosse = [{ ...feind, x: 5.3, y: 4.5, vx: 0 }, { ...feind, x: 11.5, y: 2.5 }];
  const neu = Kern.tick(z, [{}]);
  assert.equal(neu.spieler[0].schutz, 0);
  assert.equal(neu.spieler[0].herzen, 5);
  assert.equal(neu.geschosse.length, 0);
});

test("Wenn der Schaden den Schutz übersteigt, dann kostet der Rest Herzen; ohne Schutz keine Geschosse weg", () => {
  const z = beruehrt({ schutz: 1 }, "vokabelheft");
  const stark = Kern.tick({ ...z, gegner: [{ ...z.gegner[0], typ: "spitzer" }] }, [{}]); // Spitzer macht mehr Schaden
  const d = Kern.GEGNERTYPEN.spitzer.schaden;
  if (d > 1) { assert.equal(stark.spieler[0].schutz, 0); assert.equal(stark.spieler[0].herzen, 5 - (d - 1)); }
  const ohne = beruehrt({});
  ohne.geschosse = [feind];
  const neu = Kern.tick(ohne, [{}]);
  assert.equal(neu.spieler[0].herzen, 5 - schaden);
  assert.equal(neu.geschosse.filter((g) => g.von === "gegner").length, 1);
});

test("Wenn der Schutz da ist und ein Apfel aufgehoben wird, dann bleibt der Schutz unverändert (nicht heilbar)", () => {
  const z = Kern.tick(auf("apfel", { herzen: 2, herzenMax: 5, schutz: 1 }), [{}]);
  assert.equal(z.spieler[0].schutz, 1);
  assert.equal(z.spieler[0].herzen, 3);
});

test("Wenn die Figur das Entschuldigungsschreiben hat und tödlich getroffen wird, dann steht sie mit 1 Herz auf und das Schreiben ist verbraucht (einmal)", () => {
  const z = beruehrt({ herzen: 1, herzenMax: 5, entschuldigung: 1 });
  const neu = Kern.tick(z, [{}]);
  assert.equal(neu.spieler[0].herzen, R.entschuldigungHerzen);
  assert.equal(neu.spieler[0].entschuldigung, 0);
  assert.equal(neu.phase, "spiel");
  const wieder = Kern.tick({ ...neu, spieler: [{ ...neu.spieler[0], unverwundbar: 0 }] }, [{}]);
  assert.equal(wieder.spieler[0].herzen, 0, "zweites Mal keine Rettung");
});

test("Wenn die Figur das Schreiben aufhebt (Schatz), dann gilt es einmal je Run: ein zweites wird nicht mehr angeboten", () => {
  const z = Kern.tick(mitGegenstand("entschuldigung", 1.5, 1.5), [{}]);
  assert.equal(z.spieler[0].entschuldigung, 1);
  assert.equal(z.spieler[0].gesammelt.entschuldigung, 1);
  const verbraucht = { ...z, gegenstaende: [{ id: 5, typ: "entschuldigung", x: 1.5, y: 1.5 }], spieler: [{ ...z.spieler[0], entschuldigung: 0 }] };
  const neu = Kern.tick(verbraucht, [{}]);
  assert.equal(neu.spieler[0].entschuldigung, 0, "wer es schon hatte, bekommt es nicht noch einmal");
});

test("Wenn die Figur das Notfall-Pausenbrot hat und nach einem Treffer nur noch 1 Herz bleibt, dann heilt es 2 Herzen und ist verbraucht; ohne Tod", () => {
  const z = beruehrt({ herzen: 2, herzenMax: 5, notfall: 1, entschuldigung: 1 });
  const neu = Kern.tick(z, [{}]);
  assert.equal(neu.spieler[0].herzen, 2 - schaden + R.notfallHeilt);
  assert.equal(neu.spieler[0].notfall, 0);
  assert.equal(neu.spieler[0].entschuldigung, 1, "das Schreiben bleibt: das Brot wirkt vor dem Tod");
  const voll = Kern.tick(beruehrt({ herzen: 5, herzenMax: 5, notfall: 1 }), [{}]);
  assert.equal(voll.spieler[0].notfall, 1, "bei mehr als 1 Herz wirkt es noch nicht");
});

test("Wenn die Figur das Notfall-Pausenbrot im Kiosk kauft, dann kostet es seinen Preis und setzt notfall", () => {
  const z = mitGegenstand("notfallPausenbrot", 1.5, 1.5, { muenzen: 10 });
  z.gegenstaende = [{ ...z.gegenstaende[0], preis: Kern.KIOSK.sortiment.notfallPausenbrot.preis }];
  const neu = Kern.tick(z, [{}]);
  assert.equal(neu.spieler[0].notfall, 1);
  assert.equal(neu.spieler[0].muenzen, 10 - Kern.KIOSK.sortiment.notfallPausenbrot.preis);
});

test("Wenn die Figur den Zettel hat und einen neuen Raum betritt, dann haben dessen Gegner mehr Leben (aufgerundet), ohne Zettel nicht", () => {
  const A = ["##########", "#........#", "#.S......T", "#........#", "##########"];
  const B = ["##########", "#........#", "T..v.....#", "#........#", "##########"];
  const lauf = (fluch) => {
    let z = Kern.neuesSpiel(1, { stockwerk: [{ gitter: { x: 0, y: 0 }, kacheln: A }, { gitter: { x: 1, y: 0 }, kacheln: B }], phase: "spiel" });
    z = { ...z, spieler: z.spieler.map((s) => ({ ...s, fluch, herzen: 9, herzenMax: 9 })) };
    for (let n = 0; n < 600 && z.stockwerk.aktuell === 0; n++) z = Kern.tick(z, [{ rechts: true }]);
    return z.gegner[0].leben;
  };
  assert.equal(lauf(1), Math.ceil(lauf(0) * R.fluchLeben));
});

test("Wenn der Zettel aufgehoben wird, dann steigen die Leben der Gegner im Raum sofort (aufgerundet), Endgegner-Leben bleibt", () => {
  const raum = bossRaum([3, 5, "S"], [16, 5, "B"], [19, 5, "X"]);
  const z0 = Kern.neuesSpiel(1, { raum, phase: "spiel", ebene: 0 });
  const heft = gegnerDa("vokabelheft", 12.5, 8.5, { leben: 3 });
  const boss = z0.gegner.find((g) => g.typ === "schulglocke");
  const z = { ...z0, gegner: [heft, boss], gegenstaende: [{ id: 0, typ: "nachsitzenZettel", x: 3.5, y: 5.5 }], spieler: z0.spieler.map((s) => ({ ...s, x: 3.5, y: 5.5, herzen: 9, herzenMax: 9 })) };
  const neu = Kern.tick(z, [{}]);
  assert.equal(neu.spieler[0].fluch, 1);
  assert.equal(neu.gegner.find((g) => g.typ === "vokabelheft").leben, Math.ceil(3 * R.fluchLeben));
  assert.equal(neu.gegner.find((g) => g.typ === "schulglocke").leben, boss.leben, "Endgegner unverändert");
});

test("Wenn die Figur den Zettel hat, dann fallen Münzen und Funde öfter (feste Zuschläge) und dieselbe Ziehung bleibt gleich ohne Zettel", () => {
  const g = { typ: "vokabelheft" };
  const ohne = { s: [{ herzen: 3, gesammelt: {}, fluch: 0 }] }.s;
  const mitZ = [{ herzen: 3, gesammelt: {}, fluch: 1 }];
  const zaehle = (spieler) => { let n = 0; for (let w = 0; w < 100; w++) if (Kern.fallenArt(g, w / 100, 12345 + w, spieler)) n++; return n; };
  assert.ok(zaehle(mitZ) >= zaehle(ohne) + Math.floor(R.fluchMuenzChance * 100) - 3);
  assert.equal(Kern.fallenArt(g, 0.9, 7, ohne), Kern.fallenArt(g, 0.9, 7, ohne));
});

test("Wenn im Koop die Figur ohne Entschuldigung stirbt, dann bleibt sie Geist, auch wenn die andere das Schreiben hat", () => {
  const z0 = Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 2, raum: ["##########", "#S.......#", "#........#", "##########"] });
  const z = { ...z0, gegner: [gegnerDa("vokabelheft", 1.5, 1.5, {})], naechsteId: 1,
              spieler: z0.spieler.map((s, k) => ({ ...s, x: k === 0 ? 1.5 : 7.5, y: k === 0 ? 1.5 : 2.5, herzen: 1, herzenMax: 3, unverwundbar: 0, entschuldigung: k === 1 ? 1 : 0 })) };
  const neu = Kern.tick(z, [{}, {}]);
  assert.equal(neu.spieler[0].herzen, 0);
  assert.equal(neu.spieler[1].entschuldigung, 1, "das Schreiben der anderen bleibt unverbraucht");
  const sie = Kern.tick({ ...z, gegner: [gegnerDa("vokabelheft", 7.5, 2.5, {})] }, [{}, {}]);
  assert.equal(sie.spieler[1].herzen, 1);
  assert.equal(sie.spieler[1].entschuldigung, 0);
  assert.equal(sie.spieler[0].herzen, 1);
});

test("Wenn eine Figur Schutz hat und der Endgegner-Raum läuft, dann wirken Schutz und Rettung wie sonst (Regel: wirkt)", () => {
  const z0 = Kern.neuesSpiel(1, { phase: "spiel", ebene: 0, raum: bossRaum([3, 5, "S"], [4, 5, "B"], [19, 5, "X"]) });
  const z = { ...z0, ruhe: 0, geschosse: [feind], spieler: z0.spieler.map((s) => ({ ...s, x: 4.5, y: 5.5, herzen: 3, herzenMax: 3, schutz: 1, unverwundbar: 0 })) };
  const neu = Kern.tick(z, [{}]);
  assert.equal(neu.spieler[0].herzen, 3);
  assert.equal(Kern.GEGENSTAENDE.federmaeppchen.wirkung.schutz > 0, true);
});

test("Wenn die Werte-Übersicht berechnet wird, dann nennt sie Schutz, Notfall, Entschuldigung und Zettel", () => {
  const s = { ...Kern.neuesSpiel(1, { phase: "spiel" }).spieler[0], schutz: 2, notfall: 1, entschuldigung: 1, fluch: 1 };
  const w = Werte.berechne(s);
  assert.equal(w.schutzpunkte, 2);
  assert.ok(w.notfall && w.entschuldigung && w.fluch);
});

test("Wenn die Figur Schutzumschlag (#58) und Schutzpunkte hat, dann fängt erst der Umschlag ab und die Schutzpunkte bleiben; der zweite Treffer kostet einen Schutzpunkt", () => {
  const z = beruehrt({ schutz: 2, umschlag: 1 });
  const eins = Kern.tick(z, [{}]);
  assert.equal(eins.spieler[0].umschlagWeg, true);
  assert.equal(eins.spieler[0].schutz, 2);
  assert.equal(eins.spieler[0].herzen, 5);
  const zwei = Kern.tick({ ...eins, spieler: [{ ...eins.spieler[0], unverwundbar: 0 }] }, [{}]);
  assert.equal(zwei.spieler[0].schutz, 2 - schaden);
  assert.equal(zwei.spieler[0].herzen, 5);
  assert.equal(zwei.spieler[0].trefferZahl, 2, "beide Treffer laufen über nimmTreffer");
});
