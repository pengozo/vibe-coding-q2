// Tests für den Spielkern (treppe). Nahtstelle: nur Kern.neuesSpiel und Kern.tick. Gemeinsame Helfer: test/hilfen.js
const { test, assert, Kern, RECHTS, ticks, spiel, MINI_IM_SPIEL, BESTAETIGEN, auf, stockwerk, wechselt, WAHL, mit, SEEDS, zufallsEtage, kachelnVon, tuerenVon, erreichbar, autopilot, TREPPENRAUM, mitTreppe, aufTreppe, alleKacheln } = require("./hilfen.js");

const TREPPENRAUM_MIT_GEGNER = ["##########", "#S.....vt#", "##########"];
const kachelAnFigur = (z) => z.raum.kacheln[Math.floor(z.spieler[0].y)][Math.floor(z.spieler[0].x)];
test("Wenn ein Run startet, dann ist die Figur im obersten Stockwerk (Ebene 2)", () => {
  assert.equal(zufallsEtage(4).ebene, 2);
  assert.equal(Kern.neuesSpiel(4, MINI_IM_SPIEL).ebene, 2);
});

test("Wenn die Figur die Treppe betritt und der Raum leer ist, dann ist sie im Startraum des nächsttieferen Stockwerks", () => {
  const z = Kern.tick(aufTreppe(mitTreppe(TREPPENRAUM, 2)), [{}]);
  assert.equal(z.ebene, 1);
  assert.equal(z.stockwerk.raeume[z.stockwerk.aktuell].typ, "start");
  assert.equal(kachelAnFigur(z), "S");
  assert.deepStrictEqual(z.stockwerk.raeume.map((r) => r.besucht), z.stockwerk.raeume.map((_, k) => k === z.stockwerk.aktuell));
  assert.equal(z.stockwerk.raeume.length >= 6, true, "ein ganzes neues Stockwerk");
});

test("Wenn die Figur zu Fuß über die Treppe läuft, dann wechselt das Stockwerk", () => {
  const z = ticks(mitTreppe(TREPPENRAUM, 2), RECHTS, 120);
  assert.equal(z.ebene, 1);
});

test("Wenn im Raum noch Gegner leben, dann bewirkt die Treppe nichts", () => {
  const z = Kern.tick(aufTreppe(mitTreppe(TREPPENRAUM_MIT_GEGNER, 2)), [{}]);
  assert.equal(z.ebene, 2);
  assert.equal(kachelAnFigur(z), "t");
});

test("Wenn die Figur das Stockwerk wechselt, dann behält sie Herzen, Stufe, Erfahrung, Fähigkeiten und Gegenstände", () => {
  const z0 = aufTreppe(mitTreppe(TREPPENRAUM, 2));
  z0.spieler[0] = { ...z0.spieler[0], herzen: 2, herzenMax: 5, stufe: 3, erfahrung: 1, wurfSchaden: 3, schlagSchaden: 4, abklingWurf: 12, gesammelt: { stift: 2, apfel: 1 }, tempo: 0.2 };
  const z = Kern.tick(z0, [{}]);
  const a = z0.spieler[0];
  const b = z.spieler[0];
  for (const feld of ["herzen", "herzenMax", "stufe", "erfahrung", "wurfSchaden", "schlagSchaden", "abklingWurf", "gesammelt", "tempo"]) {
    assert.deepStrictEqual(b[feld], a[feld], feld);
  }
  assert.equal(z.phase, "spiel");
  assert.deepStrictEqual(z.geschosse, []);
});

test("Wenn die Figur das Stockwerk wechselt, dann verschwinden Geschosse und Gegner des alten Raums und der Zufall läuft weiter", () => {
  const z0 = aufTreppe(mitTreppe(TREPPENRAUM, 2));
  const mitSchuss = { ...z0, geschosse: [{ x: 3, y: 1.5, vx: 0.1, vy: 0, von: "gegner" }] };
  const z = Kern.tick(mitSchuss, [{}]);
  assert.deepStrictEqual(z.geschosse, []);
  assert.deepStrictEqual(z.gegner, []);
  assert.notEqual(z.zufall, z0.zufall);
});

test("Wenn zwei Läufe dieselbe Treppe nehmen, dann entsteht dasselbe neue Stockwerk; ein anderer Zufallsstand gibt ein anderes", () => {
  const kacheln = (z) => JSON.stringify(z.stockwerk.raeume.map((r) => r.kacheln));
  const a = Kern.tick(aufTreppe(mitTreppe(TREPPENRAUM, 2)), [{}]);
  const b = Kern.tick(aufTreppe(mitTreppe(TREPPENRAUM, 2)), [{}]);
  assert.equal(kacheln(a), kacheln(b));
  const c0 = aufTreppe(mitTreppe(TREPPENRAUM, 2));
  const c = Kern.tick({ ...c0, zufall: c0.zufall + 12345 }, [{}]);
  assert.notEqual(kacheln(a), kacheln(c));
});

test("Wenn die Figur auf der Treppe steht, aber das Spiel pausiert oder eine Wahl ansteht, dann bleibt alles stehen", () => {
  const z0 = aufTreppe(mitTreppe(TREPPENRAUM, 2));
  for (const phase of ["pause", "levelup"]) {
    const eingefroren = { ...z0, phase, auswahl: ["herz"], wahlSpieler: 0 };
    const z = Kern.tick(eingefroren, [{}]);
    assert.equal(z.ebene, 2, phase);
  }
});

test("Wenn die Figur ausgeschieden ist, dann wechselt die Treppe nichts", () => {
  const z0 = aufTreppe(mitTreppe(TREPPENRAUM, 2));
  const tot = { ...z0, spieler: z0.spieler.map((s) => ({ ...s, herzen: 0 })) };
  assert.equal(Kern.tick(tot, [{}]).ebene, 2);
});

test("Wenn die Figur im Erdgeschoss ist, dann gibt es dort keine Treppe, aber genau einen Ausgangsraum", () => {
  for (const seed of SEEDS.slice(0, 60)) {
    const z = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0 });
    assert.equal(z.ebene, 0);
    assert.ok(alleKacheln(z).every((k) => k.c !== "t"), "Seed " + seed + ": keine Treppe");
    assert.equal(z.stockwerk.raeume.filter((r) => r.typ === "ausgang").length, 1);
    assert.equal(z.stockwerk.raeume.filter((r) => r.typ === "treppe").length, 0);
    assert.notEqual(z.stockwerk.raeume[z.stockwerk.aktuell].typ, "ausgang");
  }
});

test("Wenn die Figur im Erdgeschoss auf einer 't'-Kachel steht, dann geht es nicht weiter nach unten", () => {
  assert.equal(Kern.tick(aufTreppe(mitTreppe(TREPPENRAUM, 0)), [{}]).ebene, 0);
});

test("Wenn ein Stockwerk über der Erde erzeugt wird, dann hat genau der Treppenraum genau eine Treppe", () => {
  for (const seed of SEEDS) {
    const z = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 1 + (seed % 2) });
    const treppen = alleKacheln(z).filter((k) => k.c === "t");
    assert.equal(treppen.length, 1, "Seed " + seed);
    assert.equal(z.stockwerk.raeume[treppen[0].nr].typ, "treppe");
  }
});

test("Wenn eine Treppe erzeugt wird, dann liegt sie nie auf Wand, Tisch oder Tür, ist von jeder Tür erreichbar und liegt nicht an einer Tür", () => {
  for (const seed of SEEDS) {
    const z = zufallsEtage(seed);
    const r = z.stockwerk.raeume.find((x) => x.typ === "treppe");
    const k = r.kacheln;
    const t = kachelnVon({ stockwerk: { raeume: [r] } }).find((e) => e.c === "t");
    const tueren = tuerenVon(k);
    assert.ok(tueren.every((d) => Math.max(Math.abs(d.i - t.i), Math.abs(d.j - t.j)) >= 2), `Seed ${seed}: Treppe an einer Tür`);
    // Flutung von der Treppe aus über Boden (alles außer Wand und Tisch); jede Tür muss getroffen werden
    const gesehen = new Set([t.j * 100 + t.i]);
    const schlange = [t];
    for (let n = 0; n < schlange.length; n++) {
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const i = schlange[n].i + di;
        const j = schlange[n].j + dj;
        if (!k[j] || k[j][i] === undefined || "#o".includes(k[j][i]) || gesehen.has(j * 100 + i)) continue;
        gesehen.add(j * 100 + i);
        if (k[j][i] !== "T") schlange.push({ i, j });
      }
    }
    for (const d of tueren) assert.ok(gesehen.has(d.j * 100 + d.i), `Seed ${seed}: Tür nicht erreichbar`);
  }
});

test("Wenn die Figur tiefer kommt, dann stehen im Schnitt mehr Gegner im Stockwerk", () => {
  const summe = (ebene) => SEEDS.slice(0, 100).reduce((a, seed) => a + alleKacheln(Kern.neuesSpiel(seed, { phase: "spiel", ebene })).filter((k) => "vkwa".includes(k.c)).length, 0);
  assert.ok(summe(1) > summe(2), "Ebene 1 schwerer als 2");
  assert.ok(summe(0) > summe(1), "Ebene 0 schwerer als 1");
});

test("Wenn nach dem Run bestätigt wird, dann beginnt der neue Run wieder im obersten Stockwerk", () => {
  const z0 = Kern.tick(aufTreppe(mitTreppe(TREPPENRAUM, 2)), [{}]);
  assert.equal(z0.ebene, 1);
  const tot = { ...z0, phase: "vorbei", sperre: 0, spieler: z0.spieler.map((s) => ({ ...s, herzen: 0 })) };
  const neu = Kern.tick(tot, BESTAETIGEN);
  assert.equal(neu.ebene, 2);
  assert.equal(neu.phase, "spiel");
  assert.equal(neu.spieler[0].stufe, 1);
});

// Ein Läufer wie der Autopilot oben, der zusätzlich auf die Treppe geht, sobald der Raum leer ist (Flutung von der Treppe aus).
function treppenpilot(z) {
  const k = z.raum.kacheln;
  const ort = kachelnVon({ stockwerk: { raeume: [{ kacheln: k }] } }).find((e) => e.c === "t");
  if (z.gegner.length > 0 || !ort) return autopilot(z);
  const s = z.spieler[0];
  const dist = new Map([[ort.j * 100 + ort.i, 0]]);
  const schlange = [ort];
  for (let n = 0; n < schlange.length; n++) {
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const i = schlange[n].i + di;
      const j = schlange[n].j + dj;
      if (!k[j] || k[j][i] === undefined || "#oT".includes(k[j][i]) || dist.has(j * 100 + i)) continue;
      dist.set(j * 100 + i, dist.get(schlange[n].j * 100 + schlange[n].i) + 1);
      schlange.push({ i, j });
    }
  }
  const hier = { i: Math.floor(s.x), j: Math.floor(s.y) };
  let beste = hier;
  for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const n = { i: hier.i + di, j: hier.j + dj };
    if (dist.has(n.j * 100 + n.i) && dist.get(n.j * 100 + n.i) < (dist.get(beste.j * 100 + beste.i) ?? Infinity)) beste = n;
  }
  return [{ rechts: beste.i + 0.5 > s.x + 0.1, links: beste.i + 0.5 < s.x - 0.1, unten: beste.j + 0.5 > s.y + 0.1, oben: beste.j + 0.5 < s.y - 0.1 }];
}
function abwaerts(seed, pruefe) {
  let z = zufallsEtage(seed);
  z = { ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 99, herzenMax: 99 })) };
  const ebenen = [z.ebene];
  for (let n = 0; n < 40000 && z.ebene > 0; n++) {
    const alt = pruefe ? JSON.stringify(z) : null;
    const neu = Kern.tick(z, z.phase === "levelup" ? [{ wahl: 0 }] : treppenpilot(z));
    if (pruefe) assert.equal(JSON.stringify(z), alt, `Tick ${n} hat den alten Zustand verändert`);
    z = neu;
    if (ebenen[ebenen.length - 1] !== z.ebene) ebenen.push(z.ebene);
  }
  return { z, ebenen };
}

test("Wenn ein Bot jedes Stockwerk räumt, dann kommt er über alle drei Stockwerke ins Erdgeschoss, deterministisch und JSON-fähig", () => {
  const a = abwaerts(2, true);
  assert.deepStrictEqual(a.ebenen, [2, 1, 0]);
  assert.deepStrictEqual(a.z, abwaerts(2).z);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a.z)), a.z);
  assert.ok(a.z.spieler[0].stufe >= 1 && a.z.spieler[0].herzen > 0, "Figur lebt");
});

// ===== Nacharbeiten zu #9 =====
const TREPPE_MIT_LETZTEM = ["##########", "#S.....vt#", "##########"]; // der letzte Gegner steht neben der Treppe
const letzterFaellt = (z) => ({ ...z, zufall: 7, gegner: z.gegner.map((g) => ({ ...g, leben: 0 })) });
const zweiFiguren = (z, zweite) => ({ ...z, spieler: [z.spieler[0], { ...z.spieler[0], ...zweite }] });

test("Wenn der letzte Gegner fällt, während die Figur auf der Treppe steht, dann bleibt sie im Raum und der Drop liegt", () => {
  let gefunden = 0;
  for (let zufall = 0; zufall < 100; zufall++) {
    const z0 = aufTreppe(mitTreppe(TREPPE_MIT_LETZTEM, 2));
    const z = Kern.tick({ ...letzterFaellt(z0), zufall }, [{}]);
    assert.equal(z.ebene, 2, "Zufall " + zufall + ": noch nicht tiefer");
    assert.equal(z.raum.tuerenZu, false);
    if (z.gegenstaende.length > 0) gefunden++;
  }
  assert.ok(gefunden > 0, "bei manchem Zufall fällt ein Gegenstand");
});

test("Wenn die Figur nach dem Drop weiter auf der Treppe steht, dann geht es im nächsten Tick tiefer", () => {
  const z1 = Kern.tick(letzterFaellt(aufTreppe(mitTreppe(TREPPE_MIT_LETZTEM, 2))), [{}]);
  assert.equal(z1.ebene, 2);
  assert.equal(Kern.tick(z1, [{}]).ebene, 1);
});

test("Wenn der letzte Gegner fällt und ein Level-up ansteht, dann kommt erst die Wahl auf derselben Ebene und danach geht es tiefer", () => {
  const z0 = aufTreppe(mitTreppe(TREPPE_MIT_LETZTEM, 2));
  z0.spieler[0] = { ...z0.spieler[0], erfahrung: 2 }; // Stufe 1 braucht 3
  const z1 = Kern.tick(letzterFaellt(z0), [{}]);
  assert.equal(z1.phase, "levelup");
  assert.equal(z1.ebene, 2);
  // auch wenn die Türen schon offen sind (Raum zählt als leer), geht es während der Wahl nicht tiefer
  const offen = Kern.tick({ ...letzterFaellt(z0), raum: { ...z0.raum, tuerenZu: false } }, [{}]);
  assert.equal(offen.phase, "levelup");
  assert.equal(offen.ebene, 2);
  const z2 = Kern.tick(z1, WAHL(0));
  assert.equal(z2.phase, "spiel");
  assert.equal(z2.ebene, 2, "erst im Tick nach der Wahl");
  assert.equal(Kern.tick(z2, [{}]).ebene, 1);
});

test("Wenn im Koop nur die ausgeschiedene Figur auf der Treppe steht, dann bleibt das Stockwerk", () => {
  const z0 = zweiFiguren(aufTreppe(mitTreppe(TREPPENRAUM, 2)), { x: 2.5, herzen: 3 });
  z0.spieler[0] = { ...z0.spieler[0], herzen: 0 };
  assert.equal(Kern.tick(z0, [{}, {}]).ebene, 2);
});

test("Wenn im Koop eine Figur die Treppe nimmt, dann stehen beide mit ihren Werten im Startraum, auch die ausgeschiedene (jetzt wieder aufgestanden)", () => {
  const z0 = zweiFiguren(aufTreppe(mitTreppe(TREPPENRAUM, 2)), { x: 2.5, herzen: 0, stufe: 3, erfahrung: 1, gesammelt: { stift: 1 } });
  const z = Kern.tick(z0, [{}, {}]);
  assert.equal(z.ebene, 1);
  assert.equal(z.spieler.length, 2);
  assert.equal(z.spieler[1].herzen, 2, "steht mit aufgerundet halben Herzen wieder auf (#20)");
  assert.equal(z.spieler[1].stufe, 3);
  assert.deepStrictEqual(z.spieler[1].gesammelt, { stift: 1 });
  assert.equal(kachelAnFigur(z), "S");
  // Startplätze (#19): Figur 2 steht direkt neben dem Startfeld (oder darauf, wenn nichts frei ist)
  assert.ok(Math.abs(z.spieler[1].x - z.spieler[0].x) + Math.abs(z.spieler[1].y - z.spieler[0].y) <= 1);
});

test("Wenn das Stockwerk wechselt, dann zählt tick weiter und keine Figur hat einen Schlag", () => {
  const z0 = { ...aufTreppe(mitTreppe(TREPPENRAUM, 2)), tick: 50 };
  const z = Kern.tick(z0, [{ schlagen: true, ziel: { x: 5.5, y: 1.5 } }]);
  assert.equal(z.ebene, 1);
  assert.equal(z.tick, 51);
  assert.ok(z.spieler.every((s) => s.schlag === null));
});

test("Wenn das Stockwerk wechselt, dann ersetzt eine neue Meldung die alte: '1. OG – <Thema>' bzw. 'EG – <Thema> – finde den Ausgang!'", () => {
  const alt = { text: "Apfel: +1 Herz", ticksRest: 50 };
  const eins = Kern.tick({ ...aufTreppe(mitTreppe(TREPPENRAUM, 2)), meldung: alt }, [{}]);
  assert.equal(eins.meldung.text, "1. OG – Naturwissenschaften");
  assert.ok(eins.meldung.ticksRest > 50);
  const null_ = Kern.tick({ ...aufTreppe(mitTreppe(TREPPENRAUM, 1)), meldung: alt }, [{}]);
  assert.equal(null_.ebene, 0);
  assert.equal(null_.meldung.text, "EG – Mathe – finde den Ausgang!");
});

test("Wenn im Erdgeschoss ein Stockwerk erzeugt wird, dann hat kein Raum mehr als 9 Gegner, und mancher genau 8", () => {
  // (Höchstmaß im EG: 5 + 2 Ebenen * 2 mehr je Ebene = 9; den vollen Wert hätte nur der Ausgangsraum, der aber statt normaler Gegner die Glocke hat.)
  let hoechstens = 0;
  for (const seed of SEEDS) {
    const z = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0 });
    for (const r of z.stockwerk.raeume) {
      if (r.ereignis) continue; // Raumereignisse (#104): Hitzefrei hat mehr Gegner
      const n = [...r.kacheln.join("")].filter((c) => "vkwa".includes(c)).length;
      if (r.kacheln[0].length === 20 && r.kacheln.length === 12) hoechstens = Math.max(hoechstens, n);
      else assert.ok(n <= Math.round(9 * 1.5), "großer Raum (#82): höchstens das 1,5-Fache: " + n);
    }
  }
  assert.equal(hoechstens, 8);
});

test("Wenn die Treppe gesetzt wird, dann liegt sie auf der erreichbaren freien Kachel, die der Raummitte am nächsten ist", () => {
  for (const seed of SEEDS.slice(0, 150)) {
    const z = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 1 });
    const raum = z.stockwerk.raeume.find((r) => r.typ === "treppe");
    const k = raum.kacheln;
    const mitte = (i, j) => Math.hypot(i - k[0].length / 2 + 0.5, j - k.length / 2 + 0.5);
    const tueren = [];
    let t;
    k.forEach((zeile, j) => [...zeile].forEach((c, i) => { if (c === "T") tueren.push({ i, j }); if (c === "t") t = { i, j }; }));
    const gesehen = new Set([t.j * 100 + t.i]);
    const schlange = [t];
    for (let n = 0; n < schlange.length; n++) {
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const i = schlange[n].i + di;
        const j = schlange[n].j + dj;
        if (!k[j] || k[j][i] === undefined || "#o".includes(k[j][i]) || gesehen.has(j * 100 + i)) continue;
        gesehen.add(j * 100 + i);
        schlange.push({ i, j });
      }
    }
    k.forEach((zeile, j) => [...zeile].forEach((c, i) => {
      if (c !== "." || !gesehen.has(j * 100 + i)) return;
      if (!tueren.every((d) => Math.max(Math.abs(d.i - i), Math.abs(d.j - j)) >= 3)) return;
      assert.ok(mitte(t.i, t.j) <= mitte(i, j) + 1e-9, `Seed ${seed}: (${i},${j}) liegt näher an der Mitte als die Treppe`);
    }));
  }
});

test("Wenn die Türen noch als offen gelten, aber ein Gegner lebt, dann bewirkt die Treppe nichts", () => {
  const z0 = aufTreppe(mitTreppe(TREPPENRAUM_MIT_GEGNER, 2));
  const z = Kern.tick({ ...z0, raum: { ...z0.raum, tuerenZu: false }, ruhe: 99 }, [{}]);
  assert.equal(z.ebene, 2);
  assert.equal(z.raum.tuerenZu, true);
});
