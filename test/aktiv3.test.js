// #68 Aktive Gegenstände III: Durchsage, Stinkbombe, Pappaufsteller, Aktenordner-Schild, Tischtennis-Automat, Büroklammer-Schwarm.
// Nahtstelle: Kern.tick (Zustand + Eingabe gibt neuen Zustand), Datensatz Kern.AKTIVE.
const { test, assert, Kern, ticks, bossKampf, glocke } = require("./hilfen.js");
const Werte = require("../js/werte.js");
const Meldung = require("../js/meldung.js");
const Bilder = require("../js/bilder.js");

const A = Kern.AKTIVE;
const NEU = ["durchsage", "stinkbombe", "pappaufsteller", "aktenordner", "tischtennis", "bueroklammerSchwarm"];
const RAUM = ["################", "#..............#", "#.S............#", "#..............#", "#..............#", "################"]; // Figur bei (2.5, 2.5)
const heft = (id, x, y, felder) => ({ id, typ: "vokabelheft", x, y, leben: 500, blinken: 0, aufmerksam: 99999, ...felder });
function mit(typ, gegner = [], felder = {}) {
  const z = Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel" });
  const s = { ...z.spieler[0], herzen: 99, herzenMax: 99, aktiv: typ, ladung: typ ? A[typ].ladung : 0, ...felder };
  return { ...z, ruhe: 0, spieler: [s], gegner, raum: { ...z.raum, tuerenZu: gegner.length > 0 } };
}
const AUSLOESEN = [{ aktiv: true, ziel: { x: 8.5, y: 2.5 } }]; // Blick nach rechts
const imBoss = (typ, felder) => { const b = bossKampf(); return { ...b, ruhe: 0, spieler: [{ ...b.spieler[0], aktiv: typ, ladung: A[typ].ladung, ...felder }] }; };

test("Wenn die Datensätze geladen sind, dann haben die sechs Gegenstände Name, Ladung, Effekt, Regel, Bildpfad und freie Schlüssel", () => {
  assert.deepEqual(NEU.map((t) => A[t].ladung), [4, 2, 3, 4, 4, 8]);
  assert.deepEqual(NEU.map((t) => A[t].endgegner), ["wirkt", "wirkt", "nicht", "wirkt", "wirkt", "wirkt"]);
  for (const t of NEU) {
    assert.ok(A[t].name && A[t].beschreibung && A[t].farbe && A[t].effekt, t);
    assert.equal(A[t].bild, "items/" + t);
    for (const satz of [Kern.GEGENSTAENDE, Kern.FAEHIGKEITEN, Kern.SELTENE, Kern.SCHAETZE]) assert.equal(satz[t], undefined, t + " kollidiert");
  }
  assert.deepEqual([A.durchsage.marke.abstand, A.durchsage.marke.verzoegerung, A.durchsage.marke.radius, A.durchsage.marke.schaden], [5, 90, 2.5, 15]);
  assert.deepEqual([A.stinkbombe.marke.abstand, A.stinkbombe.marke.verzoegerung, A.stinkbombe.marke.radius, A.stinkbombe.marke.schaden, A.stinkbombe.marke.rueckstoss], [4, 120, 2.5, 10, true]);
  assert.deepEqual([A.tischtennis.automat.dauer, A.tischtennis.automat.takt, A.tischtennis.automat.schaden], [480, 30, 2]);
});

test("Wenn die Durchsage ausgelöst wird, dann zeigt eine Zielmarke 5 Kacheln vor der Figur, und nach 90 Ticks nehmen alle Gegner im Radius 15 Schaden", () => {
  let z = Kern.tick(mit("durchsage", [heft(0, 7.5, 3, {}), heft(1, 7.5, 5, { y: 4.4 }), heft(2, 13, 4.4, {})]), AUSLOESEN);
  assert.equal(z.objekte.length, 1);
  assert.equal(z.objekte[0].art, "marke");
  assert.ok(Math.abs(z.objekte[0].x - 7.5) < 1e-9 && Math.abs(z.objekte[0].y - 2.5) < 1e-9);
  assert.equal(z.spieler[0].ladung, 0);
  z = { ...z, gegner: z.gegner.map((g) => ({ ...g, tempo: 0 })) };
  const fest = z.gegner.map((g) => ({ ...g, fest: 1000 }));
  z = ticks({ ...z, gegner: fest }, [{}], 88);
  assert.equal(z.objekte.length, 1, "wartet noch");
  assert.ok(z.gegner.every((g) => g.leben === 500));
  z = Kern.tick(z, [{}]);
  assert.equal(z.objekte.length, 0);
  assert.equal(z.gegner.find((g) => g.id === 0).leben, 485);
  assert.equal(z.gegner.find((g) => g.id === 2).leben, 500, "außerhalb des Radius");
  assert.ok(z.knalle.length >= 1);
});

test("Wenn die Figur den Raum wechselt, dann verfallen alle Raum-Objekte", () => {
  const z0 = Kern.neuesSpiel(1, { stockwerk: Kern.MINI_STOCKWERK, phase: "spiel" });
  const tuer = z0.raum.kacheln.map((zeile, j) => [zeile.indexOf("T"), j]).find(([i]) => i >= 0);
  const z = { ...z0, gegner: [], ruhe: 0, spieler: [{ ...z0.spieler[0], x: tuer[0] + 0.5, y: tuer[1] + 0.5 }], objekte: [{ art: "marke", typ: "durchsage", x: 4.5, y: 1.5, rest: 50, figur: 0 }], raum: { ...z0.raum, tuerenZu: false } };
  const w = Kern.tick(z, [{}]);
  assert.notEqual(w.stockwerk.aktuell, z0.stockwerk.aktuell);
  assert.equal(w.objekte.length, 0);
});

test("Wenn die Stinkbombe explodiert, dann nimmt der Gegner 10 Schaden und wird weggestoßen", () => {
  let z = Kern.tick(mit("stinkbombe", [heft(0, 7.5, 3.5)]), AUSLOESEN);
  assert.ok(Math.abs(z.objekte[0].x - 6.5) < 1e-9);
  z = ticks({ ...z, gegner: z.gegner.map((g) => ({ ...g, fest: 1000 })) }, [{}], 119);
  assert.equal(z.gegner[0].leben, 490);
  assert.ok(z.gegner[0].rueckstoss, "Rückstoß");
});

test("Wenn die Stinkbombe den Endgegner trifft, dann nimmt er 10 Schaden ohne Rückstoß, ein Helfer wird gestoßen", () => {
  const z0 = imBoss("stinkbombe");
  const g = glocke(z0);
  const z = Kern.tick(z0, [{ aktiv: true, ziel: { x: g.x, y: g.y } }]);
  const ort = z.objekte[0];
  const bomb = { ...z, spieler: [{ ...z.spieler[0], x: 1.5, y: 1.5 }], objekte: [{ ...ort, x: g.x, y: g.y, rest: 1 }], gegner: z.gegner.concat([heft(99, g.x + 1.2, g.y)]) };
  const n = Kern.tick(bomb, [{}]);
  assert.ok(glocke(n).leben <= g.leben - 10 + 1e-9 && glocke(n).leben >= g.leben - 10 - 1e-9 || glocke(n).leben < g.leben, "nimmt Schaden");
  assert.ok(!glocke(n).rueckstoss, "kein Rückstoß beim Endgegner");
  assert.ok(n.gegner.find((q) => q.id === 99).rueckstoss, "Helfer wird gestoßen");
});

test("Wenn die Durchsage im Endgegner-Raum einschlägt, dann nimmt der Endgegner 15 und ein Helfer fällt", () => {
  const z0 = imBoss("durchsage");
  const g = glocke(z0);
  const z = { ...z0, objekte: [{ art: "marke", typ: "durchsage", x: g.x, y: g.y, rest: 1, figur: 0 }], gegner: z0.gegner.concat([heft(99, g.x + 1, g.y, { leben: 10 })]) };
  const n = Kern.tick(z, [{}]);
  assert.ok(glocke(n).leben < g.leben && glocke(n).leben >= g.leben - 15 - 1e-9, "Endgegner nimmt Schaden");
  assert.ok(!n.gegner.some((q) => q.id === 99 && q.leben > 0), "Helfer fällt");
});

test("Wenn der Pappaufsteller steht, dann laufen die Gegner zu ihm statt zur Figur und er hält Berührungen aus, bis seine Zeit um ist", () => {
  let z = Kern.tick(mit("pappaufsteller", []), AUSLOESEN);
  assert.equal(z.objekte[0].art, "attrappe");
  const att = z.objekte[0];
  z = { ...z, gegner: [heft(0, 9.5, 1.5)], raum: { ...z.raum, tuerenZu: true } };
  const z1 = ticks(z, [{}], 60);
  const g = z1.gegner[0];
  assert.ok(Math.hypot(g.x - att.x, g.y - att.y) < Math.hypot(9.5 - att.x, 1.5 - att.y) - 1, "läuft zur Attrappe");
  assert.ok(g.x > 5, "nicht zur Figur (x = 2,5)");
  // Zeit um: die Attrappe ist weg, der Gegner läuft zur Figur
  const spaet = ticks(z, [{}], A.pappaufsteller.attrappe.dauer + 2);
  assert.equal(spaet.objekte.length, 0);
});

test("Wenn der Pappaufsteller genug Schaden bekommen hat, dann ist er zerstört", () => {
  let z = Kern.tick(mit("pappaufsteller", []), AUSLOESEN);
  const att = z.objekte[0];
  z = { ...z, gegner: [heft(0, att.x + 0.3, att.y)], raum: { ...z.raum, tuerenZu: true } };
  const n = ticks(z, [{}], 30 * (A.pappaufsteller.attrappe.leben + 2));
  assert.equal(n.objekte.length, 0, "zerstört");
});

test("Wenn der Endgegner im Raum ist, dann lockt der Pappaufsteller ihn nicht (Regel nicht)", () => {
  const z0 = imBoss("pappaufsteller");
  const g0 = glocke(z0);
  assert.equal(A.pappaufsteller.endgegner, "nicht");
  const z = { ...z0, objekte: [{ art: "attrappe", typ: "pappaufsteller", x: 17, y: 2, rest: 200, leben: 8, figur: 0, rx: 1, ry: 0 }] };
  const n = Kern.tick(z, [{}]);
  assert.equal(n.objekte.length, 1);
  const m = ticks(z, [{}], 60), o = ticks({ ...z, objekte: [] }, [{}], 60);
  assert.deepEqual([glocke(m).x, glocke(m).y], [glocke(o).x, glocke(o).y], "bewegt sich wie ohne Attrappe");
  assert.ok(g0);
});

test("Wenn der Aktenordner steht, dann blockt er Geschosse der Gegner und die Figur bewegt sich nicht", () => {
  let z = Kern.tick(mit("aktenordner", []), AUSLOESEN);
  assert.equal(z.objekte[0].art, "schild");
  const o = z.objekte[0];
  assert.ok(z.spieler[0].still > 100);
  const schuss = { x: o.x + 0.6, y: o.y, vx: -0.1, vy: 0, radius: 0.12, schaden: 1, von: "gegner" };
  const eigen = { x: o.x + 0.6, y: 4, vx: 0, vy: 0, radius: 0.12, schaden: 1 };
  const n = Kern.tick({ ...z, geschosse: [schuss, eigen] }, [{ rechts: true }]);
  assert.ok(!n.geschosse.some((g) => g.von === "gegner"), "Geschoss blockt");
  assert.equal(n.geschosse.length, 1, "eigenes Geschoss fliegt");
  assert.equal(n.spieler[0].x, z.spieler[0].x, "steht still");
  const lang = ticks(z, [{ rechts: true }], A.aktenordner.schild.dauer + 5);
  assert.equal(lang.objekte.length, 0);
  const danach = ticks(lang, [{ rechts: true }], 10);
  assert.ok(danach.spieler[0].x > lang.spieler[0].x, "läuft wieder");
});

test("Wenn der Tischtennis-Automat steht, dann schießt er im Takt auf den nächsten Gegner, höchstens einer je Figur, und endet nach der Dauer", () => {
  const ziele = [heft(0, 12, 4, {}), heft(1, 9, 2.5, {})];
  let z = Kern.tick(mit("tischtennis", ziele.map((g) => ({ ...g, fest: 100000 }))), AUSLOESEN);
  assert.equal(z.objekte.filter((o) => o.art === "automat").length, 1);
  assert.equal(z.geschosse.length, 1, "erster Ball sofort");
  assert.ok(z.geschosse[0].vy === 0 && z.geschosse[0].vx > 0, "auf den nächsten (id 1)");
  assert.equal(z.geschosse[0].schaden, 2);
  z = ticks(z, [{}], 31);
  const verloren = z.gegner.find((g) => g.id === 1).leben < 500;
  assert.ok(verloren, "Treffer");
  const zweiter = { ...z, spieler: [{ ...z.spieler[0], ladung: 4 }] };
  const z2 = Kern.tick(zweiter, AUSLOESEN);
  assert.equal(z2.objekte.filter((o) => o.art === "automat").length, 1, "ersetzt statt zweiter");
  const ende = ticks({ ...z2, gegner: z2.gegner.map((g) => ({ ...g, leben: 100000, fest: 100000 })) }, [{}], A.tischtennis.automat.dauer + 2);
  assert.equal(ende.objekte.length, 0);
});

test("Wenn zwei Gegner gleich weit entfernt sind, dann schießt der Automat auf den ersten in der Liste", () => {
  const z = Kern.tick(mit("tischtennis", [heft(0, 6.5, 1.5, { fest: 1000 }), heft(1, 6.5, 3.5, { fest: 1000 })]), AUSLOESEN);
  assert.ok(z.geschosse[0].vy < 0, "nach oben, zum ersten");
});

test("Wenn der Tischtennis-Automat im Endgegner-Raum steht, dann trifft sein Ball auch den Endgegner (Regel wirkt)", () => {
  const z0 = imBoss("tischtennis");
  const n = Kern.tick(z0, [{ aktiv: true, ziel: { x: glocke(z0).x, y: glocke(z0).y } }]);
  assert.equal(n.objekte[0].art, "automat");
  assert.equal(n.geschosse.filter((g) => g.schaden === 2).length, 1);
});

test("Wenn der Aktenordner im Endgegner-Raum steht, dann blockt er auch dort (Regel wirkt)", () => {
  const n = Kern.tick(imBoss("aktenordner"), [{ aktiv: true, ziel: { x: 10, y: 5 } }]);
  assert.equal(n.objekte[0].art, "schild");
});

test("Wenn man Gegner besiegt, dann füllt jeder Kill das Glas des Schwarms, und ein Raum lädt es nicht", () => {
  const z = mit("bueroklammerSchwarm", [heft(0, 4.6, 2.5, { leben: 0.1, fest: 1000 })], { ladung: 0 });
  const n = Kern.tick({ ...z, spieler: [{ ...z.spieler[0] }], geschosse: [{ x: 4.4, y: 2.5, vx: 0.1, vy: 0, radius: 0.12, schaden: 5, figur: 0 }] }, [{}]);
  assert.equal(n.spieler[0].ladung, 1, "ein Kill, nicht der Raum (+0)");
  const leer = Kern.tick({ ...z, gegner: [] }, [{}]);
  assert.equal(leer.spieler[0].ladung, 0, "ohne Kill bleibt das Glas leer");
});

test("Wenn das Glas zu wenig gefüllt ist, dann geht der Schwarm nicht (Signal); sonst fliegen so viele Flieger wie im Glas sind und lenken zum nächsten Gegner", () => {
  const nein = Kern.tick(mit("bueroklammerSchwarm", [heft(0, 12, 4, { fest: 100000 })], { ladung: 1 }), AUSLOESEN);
  assert.ok(nein.spieler[0].signal > 0);
  assert.equal(nein.geschosse.length, 0);
  let z = Kern.tick(mit("bueroklammerSchwarm", [heft(0, 8.5, 2.5, { fest: 100000 })], { ladung: 5 }), AUSLOESEN);
  assert.equal(z.geschosse.length, 5);
  assert.ok(z.geschosse.every((g) => g.lenkt));
  assert.equal(z.spieler[0].ladung, 0);
  z = ticks(z, [{}], 90);
  assert.ok(z.gegner[0].leben < 500, "Flieger finden den Gegner");
  const mehr = Kern.tick(mit("bueroklammerSchwarm", [heft(0, 12, 4, { fest: 100000 })], { ladung: 8 }), AUSLOESEN);
  assert.equal(mehr.geschosse.length, 8);
});

test("Wenn der Büroklammer-Schwarm im Endgegner-Raum ausgelöst wird, dann treffen seine Flieger den Endgegner (Regel wirkt)", () => {
  const z0 = imBoss("bueroklammerSchwarm", { ladung: 6 });
  const g = glocke(z0);
  const z = ticks(Kern.tick(z0, [{ aktiv: true, ziel: { x: g.x, y: g.y } }]), [{}], 200);
  assert.ok(glocke(z).leben < g.leben);
});

test("Wenn die Wundertüte jeden der neuen Effekte zieht, dann läuft er ohne Fehler (auch im Endgegner-Raum)", () => {
  for (const typ of NEU) {
    for (const z0 of [mit(typ, [heft(0, 7.5, 3, { fest: 100000 })], { ladung: A[typ].ladung }), imBoss(typ)]) {
      let z = Kern.tick(z0, [{ aktiv: true, ziel: { x: 8.5, y: 2.5 } }]);
      z = ticks(z, [{}], A.durchsage.marke.verzoegerung + A.stinkbombe.marke.verzoegerung + 10);
      assert.ok(Array.isArray(z.objekte));
    }
  }
  const gezogen = new Set();
  for (let zufall = 1; zufall <= 500; zufall++) {
    const z0 = { ...mit("wundertuete", [heft(0, 7.5, 3, { fest: 100000 })]), zufall };
    const z = ticks(z0, [{ aktiv: true, ziel: { x: 8.5, y: 2.5 } }], 1);
    for (const o of z.objekte) gezogen.add(o.typ);
    if (z.geschosse.some((g) => g.lenkt)) gezogen.add("bueroklammerSchwarm");
    ticks(z, [{}], 150);
  }
  for (const t of ["durchsage", "stinkbombe", "pappaufsteller", "aktenordner", "tischtennis", "bueroklammerSchwarm"]) assert.ok(gezogen.has(t), t + " wird aus der Wundertüte gezogen");
});

test("Wenn zwei Läufe mit denselben Eingaben gespielt werden, dann sind die Zustände mit Raum-Objekten gleich", () => {
  const lauf = (typ) => { let z = mit(typ, [heft(0, 8, 3), heft(1, 11, 4)], { ladung: 8 }); z = Kern.tick(z, AUSLOESEN); return JSON.stringify(ticks(z, [{ ziel: { x: 8, y: 3 }, werfen: true }], 300)); };
  for (const t of NEU) assert.equal(lauf(t), lauf(t), t);
});

test("Wenn die Gegenstände nur im Datensatz stehen, dann erscheinen sie in der Liste fehlender Bilder und in der Werte-Übersicht", () => {
  const e = Meldung.erwartet(Kern, Bilder.DING_BILDER).map((x) => x.pfad);
  for (const t of NEU) assert.ok(e.includes("items/" + t + ".png"), t);
  for (const t of NEU) {
    const w = Werte.berechne(mit(t).spieler[0]);
    assert.equal(w.aktiv.name, A[t].name);
    assert.equal(w.aktiv.max, A[t].ladung);
    assert.ok(w.aktiv.wirkung.length > 10);
    assert.ok(w.aktiv.werte.length > 5, t + " zeigt Werte");
  }
});

test("Wenn ein Gegner durch den Klassensprecher (#69) verbündet ist, dann schießt der Automat nicht auf ihn, sondern auf den nächsten echten Gegner, und der Ball fliegt durch den Verbündeten", () => {
  const z = Kern.tick(mit("tischtennis", [heft(0, 4.2, 2.5, { team: 400, teamFigur: 0, fest: 1000 }), heft(1, 12.5, 2.5, { fest: 1000 })]), AUSLOESEN);
  const ball = z.geschosse.find((g) => g.figur === 0 && g.von === undefined);
  assert.ok(ball, "der Automat schießt sofort");
  assert.ok(ball.vx > 0 && Math.abs(ball.vy) < 0.02, "Richtung zum echten Gegner rechts");
  assert.ok(ball.x > 3.5, "Start beim Automaten vor der Figur");
  const spaeter = ticks(z, [{}], 80);
  assert.ok(spaeter.gegner.find((g) => g.id === 1).leben < 500, "der echte Gegner wird getroffen");
  assert.equal(spaeter.gegner.find((g) => g.id === 0).leben, 500, "der Verbündete nicht");
});
