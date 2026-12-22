// Tests für Schule 2 (#30). Nahtstelle: nur Kern.neuesSpiel und Kern.tick (plus die Datensätze Kern.SCHULEN, THEMEN, BEDINGUNGEN).
// Ein Run hat zwei Schulen: wer die Glocke in Schule 1 besiegt und durch den Ausgang geht, kommt in Schule 2; erst deren Ausgang ist der Sieg.
const { test, assert, Kern, RECHTS, ticks, BESTAETIGEN, SEEDS, gegnerZeichen } = require("./hilfen.js");

// Ausgangsraum im Erdgeschoss: leer, Start links, Ausgangstür rechts (keine Gegner: die Tür ist offen)
const AUSGANGSRAUM = (() => {
  const z = Array.from({ length: 12 }, (_, j) => (j === 0 || j === 11 ? "#".repeat(20) : "#" + ".".repeat(18) + "#")).map((s) => s.split(""));
  z[5][3] = "S"; z[5][19] = "X";
  return z.map((s) => s.join(""));
})();
const amAusgang = (schule, aenderung = {}) => {
  const z = Kern.neuesSpiel(1, { phase: "spiel", ebene: 0, schule, raum: AUSGANGSRAUM, spielerAnzahl: aenderung.spielerAnzahl || 1 });
  return { ...z, ruhe: 0, ...aenderung };
};
const durchsTor = (z) => { let n = z; for (let t = 0; t < 400 && n.phase === "spiel" && n.schule === z.schule; t++) n = Kern.tick(n, [RECHTS[0], RECHTS[0]].slice(0, n.spieler.length)); return n; };
const ausgebaut = (s) => ({ ...s, stufe: 5, erfahrung: 7, herzen: 2, herzenMax: 6, wurfSchaden: 3, schlagSchaden: 4, tempo: 0.05, gesammelt: { turnschuh: 2, ausdauer: 1 } });

// ===== Datensatz =====
test("Wenn die Schulen beschrieben werden, dann gibt es drei und das Mathe-Finale (#97), mit je drei bekannten Themen (eines je Ebene), Faktoren und einem Endgegner", () => {
  assert.equal(Kern.SCHULEN.length, 4);
  for (const s of Kern.SCHULEN) {
    assert.ok(s.name.length > 0);
    assert.equal(s.themen.length, 3);
    for (const t of s.themen) assert.ok(Kern.THEMEN[t], t);
    for (const f of ["leben", "tempo", "gegnerPlus", "endgegnerLeben"]) assert.equal(typeof s.faktoren[f], "number", f);
    assert.ok(Kern.GEGNERTYPEN[s.endgegner].endgegner);
  }
  assert.deepStrictEqual(Kern.SCHULEN[0].themen, Kern.THEMA_JE_EBENE, "Schule 1 behält ihre Themen");
  assert.deepStrictEqual(Kern.SCHULEN[0].faktoren, { leben: 1, tempo: 1, gegnerPlus: 0, endgegnerLeben: 1 }, "Schule 1 bleibt, wie sie war");
  const f = Kern.SCHULEN[1].faktoren;
  assert.ok(f.leben > 1 && f.tempo > 1 && f.gegnerPlus > 0 && f.endgegnerLeben > 1);
});

test("Wenn die Themen der Schule 2 gezeichnet werden, dann haben sie eigene Namen und deutlich andere Bodenfarben als alle Themen der Schule 1", () => {
  const alt = Kern.SCHULEN[0].themen.map((k) => Kern.THEMEN[k]);
  const neu = Kern.SCHULEN[1].themen.map((k) => Kern.THEMEN[k]);
  assert.equal(new Set(neu.map((t) => t.name)).size, 3);
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const abstand = (a, b) => rgb(a).reduce((s, v, i) => s + Math.abs(v - rgb(b)[i]), 0);
  for (const t of neu) {
    assert.ok(!alt.some((a) => a.name === t.name), t.name);
    for (const farbe of ["boden", "wand", "akzent"]) assert.match(t.farben[farbe], /^#[0-9a-f]{6}$/i);
    for (const a of alt) assert.ok(abstand(t.farben.boden, a.farben.boden) >= 120, t.name + " gegen " + a.name);
    for (const [typ, g] of Object.entries(t.gegner)) assert.ok(Kern.GEGNERTYPEN[typ] && g > 0, typ);
  }
});

// ===== Zustand =====
test("Wenn ein Spiel beginnt, dann ist es Schule 1 (schule 0) mit dem Thema der Ebene; mit schule: 1 hat es das Thema der Schule 2", () => {
  assert.equal(Kern.neuesSpiel(5, { phase: "spiel" }).schule, 0);
  for (const ebene of [0, 1, 2]) {
    assert.equal(Kern.neuesSpiel(5, { phase: "spiel", ebene, schule: 1 }).stockwerk.thema, Kern.SCHULEN[1].themen[ebene]);
    assert.equal(Kern.neuesSpiel(5, { phase: "spiel", ebene }).stockwerk.thema, Kern.THEMA_JE_EBENE[ebene]);
  }
});

// ===== Schulwechsel =====
test("Wenn die Figur in Schule 1 durch den Ausgang geht, dann ist sie im 2. OG von Schule 2 mit allen Werten und Gegenständen, und die Meldung nennt Schule 2", () => {
  const vorher = amAusgang(0);
  const start = { ...vorher, spieler: vorher.spieler.map(ausgebaut), statistik: { ticks: 4000, besiegt: 33 }, neuFreigeschaltet: ["radiergummi"], freigeschaltet: ["pausenbrot"] };
  const z = durchsTor(start);
  assert.equal(z.phase, "spiel", "kein Sieg");
  assert.equal(z.schule, 1);
  assert.equal(z.ebene, 2);
  assert.equal(z.stockwerk.thema, Kern.SCHULEN[1].themen[2]);
  const s = z.spieler[0], alt = ausgebaut(start.spieler[0]);
  for (const f of ["stufe", "erfahrung", "herzen", "herzenMax", "wurfSchaden", "schlagSchaden", "tempo"]) assert.equal(s[f], alt[f], f);
  assert.deepStrictEqual(s.gesammelt, alt.gesammelt);
  assert.ok(z.statistik.ticks > 4000 && z.statistik.besiegt === 33, "Statistik läuft weiter");
  assert.ok(z.neuFreigeschaltet.includes("radiergummi"), "neuFreigeschaltet bleibt");
  assert.deepStrictEqual(z.freigeschaltet, ["pausenbrot"]);
  assert.equal(z.stockwerk.aktuell, z.stockwerk.raeume.findIndex((r) => r.typ === "start"));
  const thema = Kern.THEMEN[Kern.SCHULEN[1].themen[2]].name;
  assert.equal(z.meldung.text, "Schule 2 – " + thema + " – 2. OG");
  assert.ok(z.meldung.ticksRest > 0);
});

test("Wenn der Schulwechsel mit denselben Eingaben zweimal läuft, dann ist das Ergebnis gleich, JSON-fest und der alte Zustand unverändert", () => {
  const start = amAusgang(0);
  const kopie = JSON.stringify(start);
  const a = durchsTor(start), b = durchsTor(JSON.parse(kopie));
  assert.equal(JSON.stringify(start), kopie, "Eingabezustand unverändert");
  assert.deepStrictEqual(a, b);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), a);
});

test("Wenn Koop läuft und eine Figur durch den Ausgang geht, dann wechseln beide, und eine am Boden liegende steht mit halben Herzen auf", () => {
  const start = amAusgang(0, { spielerAnzahl: 2 });
  const z0 = { ...start, spieler: [ausgebaut(start.spieler[0]), { ...ausgebaut(start.spieler[1]), herzen: 0, x: 3.5 }] };
  const z = durchsTor(z0);
  assert.equal(z.schule, 1);
  assert.equal(z.spieler.length, 2);
  assert.equal(z.spieler[1].herzen, 3, "aufgerundet halbe Herzen (von 6)");
  assert.ok(z.spieler[1].unverwundbar > 0);
  assert.equal(z.spieler[1].stufe, 5);
  assert.equal(z.gegner.length, 0, "im Startraum stehen keine Gegner");
});

// ===== Schwerer =====
const mitHeft = (schule) => Kern.neuesSpiel(1, { phase: "spiel", ebene: 2, schule, raum: ["##########", "#S.......#", "#........#", "#.......v#", "##########"] });
test("Wenn Schule 2 läuft, dann hat derselbe Gegnertyp mehr Leben als in Schule 1 (Faktor aus dem Datensatz, aufgerundet)", () => {
  for (const ebene of [0, 1, 2]) {
    const z = (schule) => Kern.neuesSpiel(1, { phase: "spiel", ebene, schule, raum: ["##########", "#S.......#", "#........#", "#.......v#", "##########"] }).gegner[0].leben;
    const grund = 4 * (1 + 0.75 * (2 - ebene)); // Vokabelheft: Grundleben 4
    assert.equal(z(0), Math.ceil(Kern.GEGNERTYPEN.vokabelheft.leben * (1 + 0.75 * (2 - ebene))));
    assert.equal(z(1), Math.ceil(Kern.GEGNERTYPEN.vokabelheft.leben * (1 + 0.75 * (2 - ebene)) * Kern.SCHULEN[1].faktoren.leben));
    assert.ok(z(1) > z(0), "Ebene " + ebene + " " + grund);
  }
});

test("Wenn Schule 2 läuft, dann ist derselbe Gegnertyp schneller als in Schule 1 (Faktor aus dem Datensatz)", () => {
  const weg = (schule) => {
    let z = { ...mitHeft(schule), ruhe: 0 };
    z = { ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 99, herzenMax: 99 })) };
    const x0 = z.gegner[0].x, y0 = z.gegner[0].y;
    z = ticks(z, [{}], 10);
    return Math.hypot(z.gegner[0].x - x0, z.gegner[0].y - y0);
  };
  const faktor = weg(1) / weg(0);
  assert.ok(Math.abs(faktor - Kern.SCHULEN[1].faktoren.tempo) < 1e-6, "Faktor " + faktor);
});

test("Wenn Stockwerke erzeugt werden, dann hat Schule 2 im Mittel mehr Gegner je Raum, und jeder Raum nur Gegner seines Themas", () => {
  for (const ebene of [0, 1, 2]) {
    const summe = (schule) => SEEDS.slice(0, 60).reduce((n, seed) => n + gegnerZeichen(Kern.neuesSpiel(seed, { phase: "spiel", ebene, schule })).length, 0);
    assert.ok(summe(1) > summe(0) * 1.2, "Ebene " + ebene + ": " + summe(0) + " gegen " + summe(1));
  }
  const ZEICHEN = { vokabelheft: "v", kopierer: "k", kolben: "w", spitzer: "a", beamer: "e", basketball: "u", farbtopf: "f" };
  for (const ebene of [0, 1, 2]) {
    const erlaubt = Object.keys(Kern.THEMEN[Kern.SCHULEN[1].themen[ebene]].gegner).map((t) => ZEICHEN[t]);
    for (const seed of SEEDS.slice(0, 30)) for (const c of gegnerZeichen(Kern.neuesSpiel(seed, { phase: "spiel", ebene, schule: 1 }))) assert.ok(erlaubt.includes(c));
  }
});

test("Wenn der Endgegner einer Schule steht, dann hat er den Schul-Faktor (Koop zusätzlich mit seinem Koop-Faktor); Schule 2 hat seit #33 die Ballmaschine ('M'), die Glocke bleibt Schule 1 ('B')", () => {
  const zeichen = { schulglocke: "B", ballmaschine: "M" };
  const endgegner = (schule, spielerAnzahl) => {
    const typ = Kern.SCHULEN[schule].endgegner;
    const raum = AUSGANGSRAUM.map((zeile, j) => (j === 5 ? zeile.slice(0, 16) + zeichen[typ] + zeile.slice(17) : zeile));
    return { g: Kern.neuesSpiel(1, { phase: "spiel", ebene: 0, schule, raum, spielerAnzahl }).gegner.find((g) => g.typ === typ), T: Kern.GEGNERTYPEN[typ] };
  };
  for (const schule of [0, 1]) {
    const faktor = Kern.SCHULEN[schule].faktoren.endgegnerLeben;
    const { g, T } = endgegner(schule, 1), zu2 = endgegner(schule, 2).g;
    assert.equal(g.leben, Math.ceil(T.leben * faktor));
    if (faktor !== 1) assert.equal(g.lebenMax, g.leben, "die Phasen rechnen mit dem Maximum");
    assert.equal(zu2.leben, faktor === 1 ? T.leben * T.koopFaktor * 2 : Math.ceil(T.leben * T.koopFaktor * 2 * faktor)); // Schule 1 rechnet ohne Aufrunden (wie bisher)
    assert.equal(zu2.lebenMax, zu2.leben);
  }
  assert.equal(endgegner(0, 1).g.typ, "schulglocke");
  assert.equal(endgegner(1, 1).g.typ, "ballmaschine");
});

// ===== Ende des Runs =====
test("Wenn die Figur das EG der letzten Schule (Mathe-Finale, #97) verlässt, dann ist die Phase sieg und die Statistik zählt alle Schulen", () => {
  const start = { ...amAusgang(3), statistik: { ticks: 9000, besiegt: 50 } };
  const z = bisEnde(start);
  assert.equal(z.phase, "sieg");
  assert.equal(z.schule, 3);
  assert.ok(z.statistik.ticks > 9000);
});
function bisEnde(z) { let n = z; for (let t = 0; t < 400 && n.phase === "spiel"; t++) n = Kern.tick(n, RECHTS); return n; }

test("Wenn in Schule 2 die Figur stirbt, dann ist der Run vorbei, und der Neustart beginnt in Schule 1 im 2. OG mit zwei Figuren im Koop", () => {
  const z0 = Kern.neuesSpiel(3, { phase: "spiel", schule: 1, spielerAnzahl: 2 });
  const tot = { ...z0, phase: "vorbei", sperre: 0, spieler: z0.spieler.map((s) => ({ ...s, herzen: 0 })) };
  const neu = Kern.tick(tot, [{ bestaetigen: true }, {}]);
  assert.equal(neu.phase, "spiel");
  assert.equal(neu.schule, 0);
  assert.equal(neu.ebene, 2);
  assert.equal(neu.stockwerk.thema, Kern.SCHULEN[0].themen[2]);
  assert.equal(neu.spieler.length, 2);
  assert.equal(neu.statistik.ticks, 0);
  const nachSieg = Kern.tick({ ...tot, phase: "sieg" }, BESTAETIGEN);
  assert.equal(nachSieg.schule, 0);
});

// ===== Anzeige =====
test("Wenn das HUD den Ort nennt, dann steht die Schule dabei (z. B. \"Schule 2 · 1. OG – <Thema>\")", () => {
  const z = Kern.neuesSpiel(5, { phase: "spiel", ebene: 1, schule: 1 });
  assert.equal(Kern.ortText(z), "Schule 2 · 1. OG – " + Kern.THEMEN[Kern.SCHULEN[1].themen[1]].name);
  const e = Kern.neuesSpiel(5, { phase: "spiel", ebene: 0 });
  assert.equal(Kern.ortText(e), "Schule 1 · EG – " + Kern.THEMEN[Kern.THEMA_JE_EBENE[0]].name);
  assert.equal(Kern.ortText({ ...e, schule: undefined }).startsWith("Schule 1"), true, "ältere Zustände ohne Feld");
});

// ===== Freischaltungen =====
// Entscheidung: Die Freischaltung des Taschenrechners hing an "sieg" ("Gewinne einen Run"). Sie gilt weiterhin beim Sieg über die Glocke in
// Schule 1 (neue Bedingung "schule1": Schule 1 geschafft). "sieg" (Phase sieg) ist jetzt der Sieg über Schule 2; daran hängt "schule2".
test("Wenn die Figur Schule 1 geschafft hat, dann ist der Taschenrechner neu freigeschaltet, vorher nicht", () => {
  const start = amAusgang(0);
  assert.ok(!Kern.tick(start, [{}]).neuFreigeschaltet.includes("taschenrechner"));
  assert.ok(durchsTor(start).neuFreigeschaltet.includes("taschenrechner"));
  assert.equal(Kern.FAEHIGKEITEN.taschenrechner.freischaltung.bedingung, "schule1");
  assert.equal(Kern.bedingungText(Kern.FAEHIGKEITEN.taschenrechner.freischaltung), "Schaffe Schule 1");
});

test("Wenn die Figur Schule 2 geschafft hat, dann ist der Schulranzen (+1 Herz, etwas schneller) neu freigeschaltet, vorher nicht", () => {
  const start = amAusgang(1);
  const mitte = durchsTor({ ...amAusgang(0) });
  assert.ok(!mitte.neuFreigeschaltet.includes("schulranzen"), "nach Schule 1 noch nicht");
  assert.ok(!Kern.tick(start, [{}]).neuFreigeschaltet.includes("schulranzen"));
  assert.ok(durchsTor(start).neuFreigeschaltet.includes("schulranzen"), "beim Erreichen von Schule 3 (#74)");
  const r = Kern.GEGENSTAENDE.schulranzen;
  assert.deepStrictEqual(r.freischaltung, { bedingung: "schule2" });
  assert.deepStrictEqual(r.wirkung, { herzenMax: 1, herzen: 1, tempo: 0.005 });
  assert.equal(Kern.bedingungText(r.freischaltung), "Schaffe Schule 2");
  assert.ok(Kern.FREISCHALTBAR.some((f) => f.typ === "schulranzen"));
});
