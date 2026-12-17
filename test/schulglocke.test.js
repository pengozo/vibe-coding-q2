// Tests für den Spielkern: Lücken im Endgegner-Kampf (#26), gefunden mit dem Mutationsskript der Prüfung. Nahtstelle: nur Kern.neuesSpiel und Kern.tick.
const { test, assert, Kern, ticks, bossRaum, bossKampf, glocke, mitLeben, ohneRuhe, DATEN, PHASEN, lebenInPhase, phasenGrenze, ziehungen, nurGlocke, helferDa } = require("./hilfen.js");

// Zustand mit der Figur nahe der Glocke (Nahkampf möglich); die Schutzzeit der Glocke ist vorgegeben, alles andere ruht.
const nahkampfBei = (schutz) => {
  const z = nurGlocke(ohneRuhe(bossKampf()), { schutz, abklingzeit: 500, rufIn: 500 });
  return { ...z, spieler: z.spieler.map((s) => ({ ...s, x: 15, y: 5.5 })) };
};
const SCHLAG = [{ schlagen: true, ziel: { x: 16.5, y: 5.5 } }];

test("Wenn die Schutzpause noch zwei Ticks dauert, dann nimmt die Glocke im Tick keinen Schaden; bei einem Tick Rest schon", () => {
  const voll = glocke(bossKampf()).leben;
  assert.equal(glocke(ticks(nahkampfBei(2), SCHLAG, 1)).leben, voll, "schutz 2: noch geschützt");
  assert.ok(glocke(ticks(nahkampfBei(1), SCHLAG, 1)).leben < voll, "schutz 1: ungeschützt");
});

// Ein Raum, in dem nur wenige Kacheln frei sind: tischRaum(freie Felder) -> Tische überall, außer an den Feldern [i, j, Zeichen]
const tischRaum = (...frei) => {
  const raum = bossRaum([3, 5, "S"], [16, 5, "B"], [19, 5, "X"]).map((zeile, j) => (j === 0 || j === 11 ? zeile : "#" + "o".repeat(18) + "#"));
  const z = raum.map((zeile) => zeile.split(""));
  z[5][3] = "S"; z[5][16] = "B"; z[5][19] = "X";
  for (const [i, j, c] of frei) if (!"SBX".includes(z[j][i])) z[j][i] = c; // Start, Glocke und Ausgang bleiben
  return z.map((zeile) => zeile.join(""));
};
const rufOrte = (raum, seed, mehr = {}) => {
  const z0 = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0, raum, ...mehr });
  const z = nurGlocke(ohneRuhe({ ...z0, spieler: z0.spieler.map((s) => ({ ...s, herzen: 99999, herzenMax: 99999 })) }), { rufIn: 1 });
  return { z0, z: Kern.tick(z, [{}]) };
};
const bereich = (i0, i1, j0, j1, c = ".") => { const f = []; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f.push([i, j, c]); return f; };
const SEEDS_30 = Array.from({ length: 30 }, (_, k) => k + 1);

test("Wenn die Glocke Helfer ruft, dann stehen sie nie auf einer Tür (T) oder Treppe (t) und nicht in der Glocke", () => {
  const raum = tischRaum(...bereich(1, 18, 2, 2, "T"), ...bereich(1, 18, 8, 8, "."), ...bereich(14, 18, 3, 7), ...bereich(9, 11, 9, 9, "t"));
  let orte = 0;
  for (const seed of SEEDS_30) {
    const { z } = rufOrte(raum, seed);
    for (const o of glocke(z).ruf.orte) {
      orte++;
      const zeichen = raum[Math.floor(o.y)][Math.floor(o.x)];
      assert.equal(zeichen, ".", `Seed ${seed}: Helfer auf '${zeichen}' bei ${o.x}, ${o.y}`);
      assert.ok(Math.hypot(o.x - glocke(z).x, o.y - glocke(z).y) >= DATEN.radius + 0.5, `Seed ${seed}: Helfer in der Glocke`);
    }
  }
  assert.ok(orte >= 30, "es wurden genug Orte geprüft: " + orte);
});

test("Wenn die zweite Figur mitten im Raum steht, dann erscheint auch in ihrer Nähe kein Helfer (Koop)", () => {
  const raum = bossRaum([3, 5, "S"], [16, 5, "B"], [19, 5, "X"]);
  let orte = 0;
  for (const seed of SEEDS_30) {
    const start = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0, raum });
    const zwei = [start.spieler[0], { ...start.spieler[0], x: 10.5, y: 5.5 }].map((s) => ({ ...s, herzen: 99999, herzenMax: 99999 }));
    const ruf = glocke(Kern.tick(nurGlocke(ohneRuhe({ ...start, spieler: zwei }), { rufIn: 1 }), [{}])).ruf;
    assert.ok(ruf, "Seed " + seed + ": die Glocke ruft");
    for (const o of ruf.orte) {
      orte++;
      assert.ok(Math.hypot(o.x - 10.5, o.y - 5.5) >= DATEN.helferAbstand, `Seed ${seed}: Helfer bei ${o.x}, ${o.y} zu nah an der zweiten Figur`);
    }
  }
  assert.ok(orte >= 30, "Orte geprüft: " + orte);
});

test("Wenn die Glocke Helfer gerufen hat, dann kündigt sie die nächsten frühestens nach rufAlle Ticks an", () => {
  const p = DATEN.phasen[PHASEN[0]];
  let z = nurGlocke(ohneRuhe(bossKampf(99999)), { rufIn: 1 });
  const ankuendigungen = [];
  for (let n = 0; n < p.rufAlle * 2 + 50; n++) {
    const vorher = glocke(z).ruf;
    z = Kern.tick(z, [{}]);
    z = { ...z, gegner: z.gegner.filter((g) => g.typ === "schulglocke") }; // Platz für neue Helfer: die gerufenen sind sofort wieder weg
    if (!vorher && glocke(z).ruf) ankuendigungen.push(n);
  }
  assert.equal(ankuendigungen.length, 3, "drei Ankündigungen (Ticks " + ankuendigungen + ")");
  for (let k = 1; k < ankuendigungen.length; k++) assert.equal(ankuendigungen[k] - ankuendigungen[k - 1], p.rufAlle, "Abstand zwischen den Ankündigungen");
});

test("Wenn die Glocke eine Serie schießt, dann beginnt sie keinen neuen Angriff, bis die Serie zu Ende ist", () => {
  const f = DATEN.phasen[PHASEN[0]].folge[0];
  let z = nurGlocke(mitLeben(ohneRuhe(bossKampf(99999)), DATEN.leben), { serie: { i: 0, rest: 6, takt: 1, winkel: 0, luecke: 0, ux: 1, uy: 0 }, abklingzeit: 0, rufIn: 500, angriffe: 0 });
  const angriffe = glocke(z).angriffe;
  let waehrendSerie = 0;
  for (let n = 0; n < f.takt * 6 + 5; n++) {
    const vorher = glocke(z).serie;
    z = Kern.tick(z, [{}]);
    if (vorher) waehrendSerie++;
    const letzteSalve = vorher && vorher.rest === 1 && vorher.takt === 1; // in dieser Salve darf im selben Tick der nächste Angriff beginnen
    if (vorher && !letzteSalve) assert.equal(glocke(z).angriffe, angriffe, "Tick " + n + ": neuer Angriff mitten in der Serie (noch " + vorher.rest + " Salven)");
    if (letzteSalve) break;
  }
  assert.ok(waehrendSerie >= 15, "die Serie lief: " + waehrendSerie);
  assert.ok(glocke(z).angriffe >= angriffe + 1, "danach kommt der nächste Angriff");
});

const winkel = (g) => Math.atan2(g.vy, g.vx);
const mitZufall = (z, zufall) => ({ ...z, zufall });
const ZUFAELLE = [1, 2, 3, 4, 5, 6, 7];

// Jede Serie (Spirale, Ringe mit Lücke, Finale) zieht ihre Zufallszahlen genau einmal; die Zahl steht im Datensatz-Muster
const serienPhase = (art) => PHASEN.findIndex((n) => DATEN.phasen[n].folge.some((f) => f.art === art));
const ziehungenJeSerie = { spirale: 1, luecken: 1, finale: 2 };
for (const art of ["spirale", "luecken", "finale"]) {
  test("Wenn die Glocke eine Serie '" + art + "' beginnt, dann hängt ihr Start vom Zufall ab, und der Zufall wird genau " + ziehungenJeSerie[art] + "-mal weitergedreht", () => {
    const k = serienPhase(art);
    assert.ok(k >= 0, "es gibt eine Phase mit " + art);
    const i = DATEN.phasen[PHASEN[k]].folge.findIndex((f) => f.art === art);
    const start = nurGlocke(mitLeben(ohneRuhe(bossKampf(99999)), lebenInPhase(k)), { abklingzeit: 0, rufIn: 500, folgeNr: i, stoss: null });
    const starts = [];
    for (const zufall of ZUFAELLE) {
      const z0 = mitZufall(start, zufall);
      const z1 = Kern.tick(z0, [{}]);
      assert.ok(glocke(z1).serie, "die Serie beginnt");
      assert.equal(ziehungen(z0.zufall, z1.zufall), ziehungenJeSerie[art], "Ziehungen für den Start");
      starts.push(glocke(z1).serie.winkel.toFixed(4) + "/" + glocke(z1).serie.luecke.toFixed(4));
    }
    assert.ok(new Set(starts).size >= 5, "verschiedene Starts: " + starts);
  });
}

test("Wenn die Glocke in eine neue Phase wechselt, dann hängt die Drehung des großen Rings vom Zufall ab, und der Zufall wird genau einmal weitergedreht", () => {
  const start = nurGlocke(ohneRuhe(bossKampf(99999)), { abklingzeit: 500, rufIn: 500, leben: Math.floor(DATEN.leben * phasenGrenze(1)) - 1 }); // Phase im Datensatz noch die erste: Wechsel im nächsten Tick
  const erste = [];
  for (const zufall of ZUFAELLE) {
    const z0 = mitZufall(start, zufall);
    const z1 = Kern.tick(z0, [{}]);
    assert.equal(glocke(z1).schutz, DATEN.schutzDauer);
    assert.equal(ziehungen(z0.zufall, z1.zufall), 1, "genau eine Ziehung für die Drehung");
    const ring = z1.geschosse.filter((g) => g.von === "gegner");
    assert.equal(ring.length, DATEN.phasen[PHASEN[1]].eintrittRing);
    erste.push(winkel(ring[0]));
  }
  assert.ok(new Set(erste.map((w) => w.toFixed(4))).size >= 5, "verschiedene Ringe: " + erste.map((w) => w.toFixed(2)));
});

test("Wenn die Glocke Helfer ruft, dann kommt jeder Typ aus der Gegnerliste des Themas mit Gewicht über 0 über viele Seeds vor, und kein anderer", () => {
  const raum = bossRaum([3, 5, "S"], [16, 5, "B"], [19, 5, "X"]);
  for (const [thema, daten] of Object.entries(Kern.THEMEN)) {
    const erwartet = Object.keys(daten.gegner).filter((t) => daten.gegner[t] > 0).sort();
    const gesehen = new Set();
    for (let seed = 1; seed <= 150; seed++) for (const o of glocke(rufOrte(raum, seed, { thema }).z).ruf.orte) gesehen.add(o.typ);
    assert.deepStrictEqual([...gesehen].sort(), erwartet, "Thema " + thema);
  }
});
