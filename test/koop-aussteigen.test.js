// #98 Koop: Wer aussteigt, zählt nicht mehr mit; die anderen spielen weiter. Alles über Kern.neuesSpiel und Kern.tick.
const test = require("node:test");
const assert = require("node:assert/strict");
const Kern = require("../js/kern.js");

const WEG = { ausgestiegen: true };
const start = (seed, n, opt = {}) => Kern.neuesSpiel(seed, { phase: "spiel", spielerAnzahl: n, ...opt });
const ticke = (z, ein, n = 1) => { for (let k = 0; k < n; k++) z = Kern.tick(z, z.spieler.map((s, nr) => ein[nr] || {})); return z; };
const mit = (z, nr, felder) => ({ ...z, spieler: z.spieler.map((s, k) => (k === nr ? { ...s, ...felder } : s)) });
const RAUM = ["##########", "#S.......#", "#........#", "#.......t#", "##########"];
const SEITE = { N: [0, -1], S: [0, 1], W: [-1, 0], O: [1, 0] };
const zeichen = (kacheln, c) => kacheln.flatMap((zeile, j) => [...zeile].map((x, i) => (x === c ? { x: i + 0.5, y: j + 0.5 } : null))).filter(Boolean);
// Betritt den Raum nr durch die Tür eines Nachbarn; die erste Figur, die noch mitspielt, steht in der Tür.
function betrete(z, nr) {
  const R = z.stockwerk.raeume;
  for (let a = 0; a < R.length; a++) {
    const ks = R[a].kacheln, h = ks.length, b = ks[0].length;
    for (const t of zeichen(ks, "T")) {
      const [dx, dy] = SEITE[t.y < 1 ? "N" : t.y > h - 1 ? "S" : t.x < 1 ? "W" : "O"];
      if (R[nr].gitter.x !== R[a].gitter.x + dx || R[nr].gitter.y !== R[a].gitter.y + dy) continue;
      const neu = Kern.tick({ ...z, gegner: [], zufall: 4711 + nr, raum: { breite: b, hoehe: h, kacheln: ks, tuerenZu: false }, stockwerk: { ...z.stockwerk, aktuell: a }, spieler: z.spieler.map((s) => ({ ...s, x: t.x, y: t.y })) }, z.spieler.map(() => ({})));
      if (neu.stockwerk.aktuell === nr) return neu;
    }
  }
  return null;
}

test("Wenn eine Figur aussteigt, dann ist sie ab diesem Schritt raus, alle sehen eine Meldung und das Spiel läuft weiter", () => {
  let z = ticke(start(3, 4), [{}, {}, WEG]);
  assert.equal(z.spieler.length, 4, "die Plätze der anderen bleiben");
  assert.deepEqual(z.spieler.map((s) => !!s.raus), [false, false, true, false]);
  assert.equal(z.spieler[2].herzen, 0);
  assert.match(z.meldung.text, /Spieler 3/);
  assert.equal(z.phase, "spiel");
  const vorher = z.spieler[2];
  z = ticke(z, [{ rechts: true }, {}, { rechts: true, werfen: true, wahl: 1 }], 30);
  assert.equal(z.spieler[2].x, vorher.x, "ihre Eingaben zählen nicht mehr");
  assert.notEqual(z.spieler[0].x, start(3, 4).spieler[0].x);
  assert.deepEqual(ticke(z, [{}, {}, WEG]).spieler[2], ticke(z, [{}, {}, {}]).spieler[2], "noch einmal aussteigen ändert nichts");
});

test("Wenn niemand aussteigt, dann gibt es das Feld raus nicht (Spielstand wie bisher)", () => {
  for (const n of [1, 2, 4]) assert.ok(ticke(start(5, n), [], 5).spieler.every((s) => !("raus" in s)));
});

test("Wenn eine Figur während der Kartenwahl aussteigt, dann warten die anderen nicht auf sie", () => {
  let z = start(7, 3);
  z = ticke({ ...z, spieler: z.spieler.map((s) => ({ ...s, erfahrung: Kern.schwelle(s.stufe) })) }, []);
  assert.equal(z.phase, "levelup");
  z = ticke(z, [{ wahl: 0 }, {}, {}]);
  z = ticke(z, [{}, { wahl: 1 }, {}]);
  assert.equal(z.phase, "levelup", "Spieler 3 fehlt noch");
  const stufe = z.spieler[2].gesammelt;
  z = ticke(z, [{}, {}, WEG]);
  assert.equal(z.phase, "spiel");
  assert.equal(z.auswahl, null);
  assert.deepEqual(z.spieler[2].gesammelt, stufe, "sie bekommt keine Karte mehr");
});

test("Wenn die ausgestiegene Figur fehlt, dann bekommt sie keine Erfahrung und keine Kartenwahl mehr", () => {
  let z = ticke(start(7, 2), [{}, WEG]);
  z = ticke(mit(mit(z, 1, { erfahrung: 99 }), 0, { erfahrung: Kern.schwelle(z.spieler[0].stufe) }), []);
  assert.equal(z.phase, "levelup");
  assert.deepEqual(z.gewaehlt, [false, true]);
  z = ticke(z, [{ wahl: 0 }]);
  assert.equal(z.phase, "spiel");
  assert.equal(z.spieler[1].erfahrung, 99);
});

test("Wenn die letzte stehende Figur aussteigt und die anderen am Boden liegen, dann stehen sie auf statt zu verlieren", () => {
  const z = ticke(mit(mit(start(3, 3), 1, { herzen: 0 }), 2, { herzen: 0 }), [WEG]);
  assert.equal(z.phase, "spiel");
  assert.deepEqual(z.spieler.map((s) => s.herzen > 0), [false, true, true]);
});

test("Wenn eine Figur nur noch allein übrig ist, dann spielt sie weiter; fällt sie, ist der Run vorbei", () => {
  let z = ticke(start(3, 4), [{}, WEG, WEG, WEG]);
  assert.equal(z.phase, "spiel");
  z = ticke(z, [{ rechts: true }], 60);
  assert.equal(z.phase, "spiel");
  assert.equal(ticke(mit(z, 0, { herzen: 0 }), []).phase, "vorbei");
});

test("Wenn der Raum, das Stockwerk oder der Run wechselt, dann steht eine ausgestiegene Figur nicht wieder auf", () => {
  let z = ticke(start(3, 3), [{}, WEG]);
  z = betrete(z, z.stockwerk.raeume.findIndex((r) => !r.besucht));
  assert.deepEqual(z.spieler.map((s) => s.herzen > 0), [true, false, true]);
  let t = ticke(Kern.neuesSpiel(9, { phase: "spiel", spielerAnzahl: 3, raum: RAUM, ebene: 1 }), [{}, WEG]);
  t = ticke({ ...t, spieler: t.spieler.map((s) => ({ ...s, x: 8.5, y: 3.5 })) }, []);
  assert.equal(t.ebene, 0);
  assert.deepEqual(t.spieler.map((s) => [s.herzen > 0, !!s.raus]), [[true, false], [false, true], [true, false]]);
  let e = ticke({ ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 0 })) }, []);
  assert.equal(e.phase, "vorbei");
  e = ticke({ ...e, sperre: 0 }, [{ bestaetigen: true }]);
  assert.equal(e.phase, "spiel", "Noch mal spielen");
  assert.deepEqual(e.spieler.map((s) => [s.herzen > 0, !!s.raus]), [[true, false], [false, true], [true, false]]);
});

test("Wenn jemand ausgestiegen ist, dann richten sich die nächsten Räume nach den übrigen Figuren (Gegner, Podeste, Gegenstände)", () => {
  let verglichen = 0;
  for (const seed of [3, 11, 25]) for (const [n, uebrig] of [[4, 3], [3, 2], [4, 1]]) {
    const viele = ticke(start(seed, n), Array.from({ length: n }, (_, k) => (k >= uebrig ? WEG : {}))), wenige = ticke(start(seed, uebrig), []);
    viele.stockwerk.raeume.forEach((r, nr) => {
      if (r.besucht) return;
      const a = betrete(viele, nr), b = betrete(wenige, nr);
      if (!a || !b) return;
      const ort = (l) => l.map(({ id, ...g }) => g);
      const wo = "Seed " + seed + ", Raum " + nr + ", " + n + " -> " + uebrig;
      assert.deepEqual(ort(a.gegner), ort(b.gegner), wo);
      assert.deepEqual(ort(a.gegenstaende), ort(b.gegenstaende), wo);
      assert.deepEqual(a.raum, b.raum, wo);
      verglichen++;
    });
  }
  assert.ok(verglichen > 20);
});

test("Wenn mit den übrigen Figuren ein neuer Run beginnt, dann ist er gleich für alle, auch wenn nur der letzte Platz noch spielt", () => {
  const z = Kern.neuesSpiel(4, { phase: "spiel", spielerAnzahl: 4, raus: [true, true, true, false] });
  assert.deepEqual(z.spieler.map((s) => !!s.raus), [true, true, true, false]);
  assert.equal(ticke(z, [{}, {}, {}, { rechts: true }], 30).phase, "spiel");
});

// Funktionator (#97): Pausen, Helferzahl und doppelte Funktionen hängen an der Figurenzahl. Ab dem Ausstieg gilt, wer noch da ist; seine Leben behält der Boss.
test("Wenn beim Funktionator zwei von vier aussteigen, dann behält er seine Leben, aber Pausen, Ziffern aus den Händen und Helfer richten sich nach den zwei übrigen", () => {
  const F = Kern.FUNKTIONATOR, phasen = Object.keys(Kern.GEGNERTYPEN.funktionator.phasen);
  const boss = (z) => z.gegner.find((g) => g.typ === "funktionator");
  const kampf = (n, raus, phase) => {
    let z = Kern.neuesSpiel(7, { phase: "spiel", raum: Kern.FUNKTIONATOR_RAUM, spielerAnzahl: n });
    z = { ...z, ruhe: 0, spieler: z.spieler.map((s, k) => ({ ...s, herzen: 999, herzenMax: 999, x: 2.5 + k, y: 10.5 })) };
    const vorher = boss(z);
    z = ticke(z, z.spieler.map((s, k) => (k >= n - raus ? WEG : {})));
    assert.deepEqual([boss(z).leben, boss(z).lebenMax], [vorher.leben, vorher.lebenMax], "Leben eines laufenden Gegners bleiben");
    return { ...z, gegner: z.gegner.map((g) => (g.typ === "funktionator" ? { ...g, phase: phasen[phase], leben: Math.round(g.lebenMax * [0.9, 0.5][phase]), schutz: 0, angriff: null } : g)) };
  };
  const messe = (n, raus, phase) => {
    let z = kampf(n, raus, phase), pause = null, haende = 0, helfer = 0;
    for (let t = 0; t < 5000; t++) {
      const a = boss(z).angriff;
      z = ticke({ ...z, spieler: z.spieler.map((s) => (s.raus ? s : { ...s, herzen: 999 })) }, []);
      const b = boss(z).angriff;
      if (pause === null && a && a.stufe === "laser" && b.stufe === "pause") pause = b.ticks;
      if (boss(z).hand) haende = Math.max(haende, boss(z).hand.seiten.length);
      helfer = Math.max(helfer, z.gegner.filter((g) => g.typ === "plus" || g.typ === "geteilt").length);
    }
    return { pause, haende, helfer };
  };
  const vier = messe(4, 0, 0), rest = messe(4, 2, 0), zwei = messe(2, 0, 0);
  assert.ok(vier.haende === 8 && vier.pause < zwei.pause, JSON.stringify(vier)); // #117: zwei Hände je lebende Figur
  assert.deepEqual([rest.pause, rest.haende], [zwei.pause, 4]);
  const helferVier = messe(4, 0, 1).helfer, helferRest = messe(4, 2, 1).helfer, grenze = F.helferMax + F.koopHelferPlus + 1; // + 1: eine Teilung
  assert.ok(helferVier > grenze, "zu viert mehr: " + helferVier);
  assert.ok(helferRest >= 1 && helferRest <= grenze, "zu zweit weiter: " + helferRest);
});
