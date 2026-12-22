// #83 Easy Mode: leichtere Regeln (Tabelle Kern.EASY) als Teil des Zustands (zustand.modus), Wahl auf dem Titel, gemerkt im Speicher der Hülle.
// Nahtstelle: Kern.neuesSpiel und Kern.tick; dazu Speicher (localStorage-Ersatz) und Bilder (Baby-Deko, reine Optik).
const { test, assert, Kern, TESTRAUM, TREPPENRAUM, mitTreppe, aufTreppe, BOSS_EINZEL, nahe } = require("./hilfen.js");
const Speicher = require("../js/speicher.js");
const Bilder = require("../js/bilder.js");
const Ton = require("../js/ton.js");

const EASY = Kern.EASY;
const titel = (optionen) => Kern.neuesSpiel(1, { raum: TESTRAUM, ...(optionen || {}) });
const im = (modus, optionen) => Kern.neuesSpiel(1, { raum: TESTRAUM, phase: "spiel", modus, ...(optionen || {}) });
const UMSCHALTEN = [{ easyUmschalten: true }];

// Zehn Hefte in einem Raum, Figur links
const ZEHNRAUM = ["####################", "#..................#", "#.S..v.v.v.v.v.....#", "#..................#", "#....v.v.v.v.v.....#", "#..................#", "####################"];
// Zwei Räume: links leer mit offener Tür, rechts zehn Hefte
const ZWEI_RAEUME = [
  { gitter: { x: 0, y: 0 }, kacheln: ["##########", "#........#", "#.S......T", "#........#", "##########"] },
  { gitter: { x: 1, y: 0 }, kacheln: ["####################", "#..................#", "T....v.v.v.v.v.....#", "#..................#", "#....v.v.v.v.v.....#", "####################"] },
];
// Ein Kopierer (wirft Papierflieger), weit weg von der Figur
const SCHUSSRAUM = ["####################", "#..................#", "#.S..............k.#", "#..................#", "####################"];

test("Wenn die Tabelle EASY gelesen wird, dann stehen dort alle Werte des Easy Mode an einer Stelle", () => {
  assert.deepEqual(Object.keys(EASY).sort(), ["endgegnerLeben", "gegnerAnteil", "geschossTempo", "herzenPlus", "schaden"].sort());
  assert.equal(EASY.herzenPlus, 2);
  assert.equal(EASY.schaden, 0.5);
  assert.equal(EASY.gegnerAnteil, 0.7);
  assert.equal(EASY.geschossTempo, 0.75);
  assert.equal(EASY.endgegnerLeben, 0.7);
  assert.deepEqual(Kern.MODI, ["normal", "easy"]);
});

test("Wenn ein Spiel ohne Angabe beginnt, dann ist der Modus normal; mit modus easy ist er easy; Unbekanntes wird normal", () => {
  assert.equal(titel().modus, "normal");
  assert.equal(titel({ modus: "easy" }).modus, "easy");
  assert.equal(titel({ modus: "schwer" }).modus, "normal");
  assert.equal(titel({ modus: 1 }).modus, "normal");
});

test("Wenn ein Run im Easy Mode beginnt, dann hat jede Figur EASY.herzenPlus Herzen mehr (auch mit eigenen Startwerten); der Nerd bleibt bei 1 Herz", () => {
  assert.deepEqual([im("normal").spieler[0].herzen, im("normal").spieler[0].herzenMax], [3, 3]);
  assert.deepEqual([im("easy").spieler[0].herzen, im("easy").spieler[0].herzenMax], [3 + EASY.herzenPlus, 3 + EASY.herzenPlus]);
  const kraft = (modus) => im(modus, { figur: [4] }).spieler[0];
  assert.equal(kraft("easy").herzenMax, kraft("normal").herzenMax + EASY.herzenPlus);
  const nerd = (modus) => im(modus, { figur: [6], freigeschaltet: ["nerd"] }).spieler[0];
  assert.deepEqual([nerd("easy").herzen, nerd("easy").herzenMax], [1, 1]);
});

test("Wenn auf dem Titel umgeschaltet wird, dann wechselt der Modus normal -> easy -> normal und die Herzen passen dazu; das Spiel startet nicht", () => {
  let z = titel();
  z = Kern.tick(z, UMSCHALTEN);
  assert.equal(z.phase, "titel");
  assert.equal(z.modus, "easy");
  assert.deepEqual([z.spieler[0].herzen, z.spieler[0].herzenMax], [5, 5]);
  z = Kern.tick(z, UMSCHALTEN);
  assert.equal(z.modus, "normal");
  assert.deepEqual([z.spieler[0].herzen, z.spieler[0].herzenMax], [3, 3]);
});

test("Wenn im Easy Mode auf dem Titel die Figur gewechselt wird, dann hat auch die neue Figur die Extra-Herzen; der Start behält den Modus", () => {
  let z = Kern.tick(titel(), UMSCHALTEN);
  z = Kern.tick(z, [{ figurNr: 4 }]);
  assert.equal(z.spieler[0].herzenMax, 4 + EASY.herzenPlus);
  z = Kern.tick(z, [{ figur: 1 }]);
  assert.equal(z.spieler[0].herzenMax, 3 + EASY.herzenPlus, "Figur 5 hat 3 Herzen");
  z = Kern.tick(z, [{ bestaetigen: true }]);
  assert.equal(z.phase, "spiel");
  assert.equal(z.modus, "easy");
  assert.equal(z.spieler[0].herzen, 3 + EASY.herzenPlus);
});

test("Wenn das Spiel läuft, dann schaltet easyUmschalten nichts um", () => {
  const z = Kern.tick(im("normal"), UMSCHALTEN);
  assert.equal(z.modus, "normal");
  assert.equal(z.spieler[0].herzen, 3);
});

test("Wenn eine Figur im Easy Mode von einem Geschoss getroffen wird, dann verliert sie EASY.schaden Herzen statt 1", () => {
  const treffer = (modus) => {
    const z = im(modus);
    const s = z.spieler[0];
    const n = Kern.tick({ ...z, geschosse: [{ x: s.x, y: s.y, vx: 0, vy: 0, radius: 0.1, schaden: 1, von: "gegner" }] }, [{}]);
    return s.herzen - n.spieler[0].herzen;
  };
  assert.equal(treffer("normal"), 1);
  assert.equal(treffer("easy"), EASY.schaden);
});

test("Wenn ein Gegner die Figur im Easy Mode berührt, dann verliert sie EASY.schaden Herzen statt 1", () => {
  const beruehrt = (modus) => {
    const z = Kern.neuesSpiel(1, { raum: ZEHNRAUM, phase: "spiel", modus });
    const s = z.spieler[0];
    const n = Kern.tick({ ...z, ruhe: 0, gegner: [{ ...z.gegner[0], x: s.x, y: s.y }] }, [{}]);
    return s.herzen - n.spieler[0].herzen;
  };
  assert.equal(beruehrt("normal"), 1);
  assert.equal(beruehrt("easy"), EASY.schaden);
});

test("Wenn zwei Treffer im Easy Mode kommen, dann fehlt genau ein ganzes Herz", () => {
  let z = im("easy");
  for (let k = 0; k < 2; k++) {
    const s = z.spieler[0];
    z = Kern.tick({ ...z, spieler: [{ ...s, unverwundbar: 0 }], geschosse: [{ x: s.x, y: s.y, vx: 0, vy: 0, radius: 0.1, schaden: 1, von: "gegner" }] }, [{}]);
  }
  assert.equal(z.spieler[0].herzen, 3 + EASY.herzenPlus - 1);
});

test("Wenn der Startraum im Easy Mode zehn Gegner hätte, dann stehen dort sieben (gleichmäßig gekürzt, fortlaufende ids)", () => {
  const normal = Kern.neuesSpiel(1, { raum: ZEHNRAUM, phase: "spiel" });
  const easy = Kern.neuesSpiel(1, { raum: ZEHNRAUM, phase: "spiel", modus: "easy" });
  assert.equal(normal.gegner.length, 10);
  assert.equal(easy.gegner.length, 7);
  assert.deepEqual(easy.gegner.map((g) => g.id), [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(easy.naechsteId, 7);
  const orte = (z) => z.gegner.map((g) => g.x + "," + g.y);
  assert.ok(orte(easy).every((o) => orte(normal).includes(o)), "nur weggelassen, nichts verschoben");
  assert.deepEqual(orte(easy), orte(Kern.neuesSpiel(1, { raum: ZEHNRAUM, phase: "spiel", modus: "easy" })), "immer dieselben");
});

test("Wenn wenige Gegner im Raum stehen, dann bleibt im Easy Mode mindestens einer, und gekürzt wird nach Rundung", () => {
  const zahl = (n) => {
    const zeile = "#.S" + "v".repeat(n) + ".".repeat(12 - n) + "#";
    return Kern.neuesSpiel(1, { raum: ["################", zeile, "################"], phase: "spiel", modus: "easy" }).gegner.length;
  };
  assert.deepEqual([1, 2, 3, 4, 5, 6, 10].map(zahl), [1, 1, 2, 3, 3, 4, 7]);
});

test("Wenn im Easy Mode ein neuer Raum betreten wird, dann stehen auch dort 30 % weniger Gegner", () => {
  const betrete = (modus) => {
    const z = Kern.neuesSpiel(1, { stockwerk: ZWEI_RAEUME, phase: "spiel", modus });
    return Kern.tick({ ...z, spieler: z.spieler.map((s) => ({ ...s, x: 9.5, y: 2.5 })) }, [{ rechts: true }]);
  };
  const normal = betrete("normal"), easy = betrete("easy");
  assert.equal(normal.stockwerk.aktuell, 1);
  assert.equal(easy.stockwerk.aktuell, 1);
  assert.equal(normal.gegner.length, 10);
  assert.equal(easy.gegner.length, 7);
  assert.equal(easy.modus, "easy");
});

test("Wenn ein Gegner im Easy Mode wirft, dann fliegt sein Geschoss mit EASY.geschossTempo mal dem normalen Tempo", () => {
  const erstes = (modus) => {
    let z = Kern.neuesSpiel(3, { raum: SCHUSSRAUM, phase: "spiel", modus });
    z = { ...z, gegner: z.gegner.map((g) => ({ ...g, aufmerksam: 99999 })), spieler: z.spieler.map((s) => ({ ...s, herzen: 99, herzenMax: 99 })) };
    for (let t = 0; t < 2000; t++) {
      z = Kern.tick(z, [{}]);
      const g = z.geschosse.find((b) => b.von === "gegner");
      if (g) return Math.sqrt(g.vx * g.vx + g.vy * g.vy);
    }
    return null;
  };
  const normal = erstes("normal"), easy = erstes("easy");
  assert.ok(normal > 0 && easy > 0);
  nahe(easy, normal * EASY.geschossTempo);
});

test("Wenn der Endgegner im Easy Mode erscheint, dann hat er EASY.endgegnerLeben seiner Leben (aufgerundet), auch als Maximum für die Phasen", () => {
  const boss = (modus) => Kern.neuesSpiel(1, { phase: "spiel", ebene: 0, raum: BOSS_EINZEL, modus }).gegner.find((g) => Kern.GEGNERTYPEN[g.typ].endgegner);
  const n = boss("normal"), e = boss("easy");
  assert.equal(e.leben, Math.ceil(n.leben * EASY.endgegnerLeben));
  assert.equal(e.lebenMax, e.leben);
});

test("Wenn im Easy Mode das Erdgeschoss erreicht wird, dann wird wie sonst freigeschaltet und der Modus bleibt", () => {
  const z = Kern.tick(aufTreppe({ ...mitTreppe(TREPPENRAUM, 1), modus: "easy" }), [{}]);
  assert.equal(z.ebene, 0);
  assert.equal(z.modus, "easy");
  assert.deepEqual(z.neuFreigeschaltet, ["pausenbrot"]);
});

test("Wenn der Run im Easy Mode endet und neu beginnt, dann bleibt der Modus (auch über „Figur wählen“)", () => {
  const vorbei = { ...im("easy"), phase: "vorbei", sperre: 0 };
  const neu = Kern.tick(vorbei, [{ bestaetigen: true }]);
  assert.equal(neu.phase, "spiel");
  assert.equal(neu.modus, "easy");
  assert.equal(neu.spieler[0].herzen, 3 + EASY.herzenPlus);
  const wahl = Kern.tick(vorbei, [{ figurenwahl: true }]);
  assert.equal(wahl.phase, "titel");
  assert.equal(wahl.modus, "easy");
});

test("Wenn zwei Figuren (Koop) im Easy Mode spielen, dann gelten die Regeln für beide gleich", () => {
  const z = im("easy", { spielerAnzahl: 2 });
  assert.deepEqual(z.spieler.map((s) => s.herzenMax), [3 + EASY.herzenPlus, 3 + EASY.herzenPlus]);
  const n = Kern.tick({ ...z, geschosse: z.spieler.map((s) => ({ x: s.x, y: s.y, vx: 0, vy: 0, radius: 0.1, schaden: 1, von: "gegner" })) }, [{}, {}]);
  assert.deepEqual(n.spieler.map((s) => s.herzen), [3 + EASY.herzenPlus - EASY.schaden, 3 + EASY.herzenPlus - EASY.schaden]);
  const t = Kern.tick(titel({ spielerAnzahl: 2 }), [{}, { easyUmschalten: true }]);
  assert.equal(t.modus, "easy", "jede Figur darf umschalten, es gibt nur einen Modus");
  assert.deepEqual(t.spieler.map((s) => s.herzenMax), [5, 5]);
  const beide = Kern.tick(titel({ spielerAnzahl: 2 }), [{ easyUmschalten: true }, { easyUmschalten: true }]);
  assert.equal(beide.modus, "easy", "zwei gleichzeitige Tastendrücke schalten einmal um");
});

test("Wenn derselbe Lauf zweimal im Easy Mode gespielt wird, dann kommt derselbe Zustand heraus", () => {
  const lauf = () => {
    let z = Kern.neuesSpiel(7, { phase: "spiel", modus: "easy" });
    for (let t = 0; t < 600; t++) z = Kern.tick(z, [{ rechts: t % 90 < 45, unten: t % 70 < 30, werfen: t % 3 === 0, ziel: { x: 10, y: 6 } }]);
    return JSON.stringify(z);
  };
  assert.equal(lauf(), lauf());
});

// ----- Speicher der Hülle -----
function mitSpeicher(fn) {
  const daten = new Map();
  globalThis.localStorage = { getItem: (k) => (daten.has(k) ? daten.get(k) : null), setItem: (k, v) => daten.set(k, String(v)), removeItem: (k) => daten.delete(k) };
  try { fn(daten); } finally { delete globalThis.localStorage; }
}

test("Wenn der Modus gespeichert wird, dann kommt er beim Laden wieder; kaputt, fremd oder ohne Speicher gilt normal", () => {
  assert.equal(Speicher.ladenModus(), "normal");
  assert.equal(Speicher.speichernModus("easy"), false);
  mitSpeicher((daten) => {
    assert.equal(Speicher.ladenModus(), "normal");
    assert.equal(Speicher.speichernModus("easy"), true);
    assert.equal(Speicher.ladenModus(), "easy");
    assert.equal(Speicher.speichernModus("normal"), true);
    assert.equal(Speicher.ladenModus(), "normal");
    daten.set(Speicher.SCHLUESSEL_MODUS, "{kaputt");
    assert.equal(Speicher.ladenModus(), "normal");
    daten.set(Speicher.SCHLUESSEL_MODUS, JSON.stringify("schwer"));
    assert.equal(Speicher.ladenModus(), "normal");
    Speicher.loeschen(); // Zurücksetzen löscht nur die Freischaltungen, nicht die Wahl
    daten.set(Speicher.SCHLUESSEL_MODUS, JSON.stringify("easy"));
    Speicher.loeschen();
    assert.equal(Speicher.ladenModus(), "easy");
  });
});

// ----- Ton beim Umschalten -----
test("Wenn auf dem Titel der Modus wechselt, dann klingt die Rassel; sonst auf dem Titel nichts", () => {
  const a = titel(), b = Kern.tick(a, UMSCHALTEN);
  assert.ok(Ton.TOENE.includes("rassel"));
  assert.deepEqual(Ton.ereignisse(a, b), ["rassel"]);
  assert.deepEqual(Ton.ereignisse(b, Kern.tick(b, [{}])), []);
});

// ----- Baby-Deko (reine Optik) -----
test("Wenn die Baby-Deko gelesen wird, dann gibt es Schnuller, Flasche, Rassel und Co. mit Pfaden in randdeko/ und wanddeko/", () => {
  const b = Bilder.BABYDEKO;
  const rand = b.randdeko.map((e) => e.pfad), wand = b.wanddeko.map((e) => e.pfad);
  for (const name of ["schnuller", "babyflasche", "rassel", "bauklotz", "teddy", "kinderwagen", "windelpaket", "quietscheente"]) assert.ok(rand.includes("randdeko/" + name), name);
  for (const name of ["mobile", "laetzchen", "spieluhr"]) assert.ok(wand.includes("wanddeko/" + name), name);
  for (const e of [...b.randdeko, ...b.wanddeko]) {
    assert.ok(e.name && e.form && e.h === 32 && [32, 64].includes(e.w), e.pfad);
    assert.ok(!Object.values(Bilder.UMGEBUNG).some((u) => u.randdeko.concat(u.wanddeko).some((x) => x.pfad === e.pfad)), "eigene Bilder, nicht die der Themen");
  }
});

test("Wenn die Liste fehlender Umgebungsbilder gebaut wird, dann stehen die Babysachen darin (Seitenleiste „Mehr Abwechslung“)", () => {
  const pfade = Bilder.umgebungEintraege(Bilder.UMGEBUNG_ALLE).map((e) => e.pfad);
  for (const e of [...Bilder.BABYDEKO.randdeko, ...Bilder.BABYDEKO.wanddeko]) assert.ok(pfade.includes(e.pfad + ".png"), e.pfad);
  assert.ok(Bilder.umgebungPfade().includes("grafik/randdeko/schnuller.png"));
});

// Alle Räume aus einigen Seeds (wie test/umgebung.test.js)
function raeume() {
  const aus = [];
  for (let seed = 1; seed <= 8; seed++) for (const schule of [0, 1, 2]) for (const ebene of [0, 1, 2]) {
    const z = Kern.neuesSpiel(seed, { schule, ebene });
    z.stockwerk.raeume.forEach((r, n) => {
      const da = { ...z, stockwerk: { ...z.stockwerk, aktuell: n }, raum: { ...z.raum, kacheln: r.kacheln } }, bereich = Bilder.bereichVon(da); // besondere Räume (#89): Flur, Mensa, Sternwarte …
      aus.push({ thema: bereich || z.stockwerk.thema, kacheln: r.kacheln, id: Bilder.raumKennung(da), pflicht: bereich ? Bilder.pflichtDeko(bereich, da) : null });
    });
  }
  return aus;
}

test("Wenn die Baby-Deko geplant wird, dann steht sie fest (nur aus Raum), auf freiem Boden am Rand bzw. an ganzer Wand, nie auf der normalen Deko", () => {
  let randZahl = 0, wandZahl = 0;
  for (const r of raeume()) {
    const rand = Bilder.randDekoPlan(r.thema, r.id, r.kacheln), wand = Bilder.wandDekoPlan(r.thema, r.id, r.kacheln, r.pflicht);
    const plan = Bilder.babyDekoPlan(r.id, r.kacheln, rand, wand);
    assert.deepEqual(plan, Bilder.babyDekoPlan(r.id, r.kacheln, rand, wand));
    for (const d of plan.rand) {
      assert.equal(r.kacheln[d.j][d.i], ".");
      assert.ok(!(d.i < 5 && (d.j <= 4 || d.j >= r.kacheln.length - 5)), "nicht unter der Anzeige in den linken Ecken");
      assert.ok(Bilder.BABYDEKO.randdeko.includes(d.eintrag));
      assert.ok([...rand, ...plan.rand.filter((x) => x !== d)].every((p) => Math.max(Math.abs(p.i - d.i), Math.abs(p.j - d.j)) >= 2), "Abstand zu anderer Deko");
    }
    for (const d of plan.wand) {
      const breite = d.eintrag.w / 32;
      assert.ok(d.i >= 5, "nicht unter den Herzen");
      for (let k = 0; k < breite; k++) {
        assert.equal(r.kacheln[0][d.i + k], "#");
        assert.equal(r.kacheln[1][d.i + k], ".");
        assert.ok(!wand.some((p) => d.i + k >= p.i && d.i + k < p.i + p.eintrag.w / 32), "nicht über normaler Wanddeko");
      }
    }
    randZahl += plan.rand.length;
    wandZahl += plan.wand.length;
  }
  assert.ok(randZahl > 0 && wandZahl > 0, "es gibt überhaupt Babysachen");
});
