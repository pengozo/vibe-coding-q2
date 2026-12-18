// #39 Mehr Upgrades, mehr Stufen, jede Stufe schwächer – auch für Schule 2.
// Nahtstelle: die Datensätze Kern.FAEHIGKEITEN / Kern.GEGENSTAENDE, Kern.neuesSpiel und Kern.tick (Wurf, Aufheben, Treffer, Stufenaufstieg).
const { test, assert, Kern, hoechstwerte, SCHLAG_ABKLINGZEIT } = require("./hilfen.js");

const SAAL = ["##########", "#........#", "#.S......#", "#........#", "##########"];
const start = (opt) => Kern.neuesSpiel(1, { raum: SAAL, phase: "spiel", ...opt });
const mitFigur = (felder, opt) => { const z = start(opt); return { ...z, ruhe: 0, spieler: [{ ...z.spieler[0], herzen: 9, herzenMax: 9, ...felder }] }; };
const heft = (id, x, y, leben = 50) => ({ id, typ: "vokabelheft", x, y, leben, blinken: 0 });
const zeit = (z, n, e = [{}]) => { for (let k = 0; k < n; k++) z = Kern.tick(z, e); return z; };

// ---- Mehr Stufen, kleinerer Zuwachs ----
// Zuwachs je Stufe vor #39 (Literale aus dem alten Datensatz): { typ: [Tabelle, Feld, alter Zuwachs je Stufe, alte Höchststufe] }
const ALT = {
  lineal: ["GEGENSTAENDE", "schlagSchaden", 1, 2], turnschuh: ["GEGENSTAENDE", "tempo", 0.01, 3],
  schnellwurf: ["FAEHIGKEITEN", "abklingWurf", -2, 2], kraftschlag: ["FAEHIGKEITEN", "schlagSchaden", 1, 2],
  spurt: ["FAEHIGKEITEN", "tempo", 0.01, 3], zirkel: ["FAEHIGKEITEN", "schlagSchaden", 1, 1],
};
// Der Wurf-Schaden bleibt bei einer Stufe mit +1 (Gegner haben 2 bis 3 Leben: Bruchteile verpuffen, siehe Kommentar im Datensatz)
const WURF_SCHADEN = [["GEGENSTAENDE", "stift"], ["FAEHIGKEITEN", "scharfwurf"], ["FAEHIGKEITEN", "taschenrechner"]];
// Was Stufe k (1, 2, ...) bringt: wirkung * staffel[k - 1] (ohne staffel: wirkung)
const stufenWerte = (d, feld) => Array.from({ length: d.maxStufe }, (_, k) => d.wirkung[feld] * (d.staffel ? d.staffel[k] : 1));

test("Wenn ein Tempo-, Schlag- oder Wurfrate-Upgrade gesteigert wird, dann hat es 3 bis 5 Stufen und jede bringt weniger als eine alte Stufe", () => {
  for (const [typ, [tabelle, feld, alterZuwachs]] of Object.entries(ALT)) {
    const d = Kern[tabelle][typ];
    assert.ok(d.maxStufe >= 3 && d.maxStufe <= 5, typ + ": " + d.maxStufe + " Stufen");
    for (const w of stufenWerte(d, feld)) assert.ok(Math.abs(w) < Math.abs(alterZuwachs) * 0.95, typ + ": Stufe bringt " + w);
  }
});

test("Wenn ein solches Upgrade Stufe für Stufe gesteigert wird, dann wird jede Stufe schwächer oder bleibt gleich (nie stärker als die vorige)", () => {
  for (const [typ, [tabelle, feld]] of Object.entries(ALT)) {
    const w = stufenWerte(Kern[tabelle][typ], feld).map(Math.abs);
    for (let k = 1; k < w.length; k++) assert.ok(w[k] <= w[k - 1] + 1e-12, typ + " Stufe " + (k + 1));
  }
});

test("Wenn jedes dieser Upgrades voll ausgebaut ist, dann bringt es insgesamt so viel wie früher (Gesamtwerte unverändert)", () => {
  for (const [typ, [tabelle, feld, alterZuwachs, alteMax]] of Object.entries(ALT)) {
    const summe = stufenWerte(Kern[tabelle][typ], feld).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(summe - alterZuwachs * alteMax) < 1e-9, typ + ": " + summe);
  }
  const h = hoechstwerte(); // Literale: Wurf 1+3 = 4, Schlag 3+5 = 8, Wurf alle 20-4 = 16 Ticks
  assert.equal(h.wurfSchaden, 4);
  assert.equal(h.schlagSchaden, 8);
  assert.equal(h.abklingWurf, 16);
});

test("Wenn eine Figur nacheinander alle Stufen einer Karte wählt, dann liegt sie am Ende genau um die Summe der Stufenwerte über dem Start", () => {
  for (const [typ, [tabelle, feld]] of Object.entries(ALT).filter(([, v]) => v[0] === "FAEHIGKEITEN")) {
    const d = Kern.FAEHIGKEITEN[typ];
    let s = start().spieler[0];
    const vorher = s[feld];
    for (let k = 0; k < d.maxStufe; k++) s = Kern.tick({ ...start(), phase: "levelup", auswahl: [typ], wahlSpieler: 0, spieler: [s] }, [{ wahl: 0 }]).spieler[0];
    assert.equal(s.gesammelt[typ], d.maxStufe);
    assert.ok(Math.abs(s[feld] - vorher - stufenWerte(d, feld).reduce((a, b) => a + b, 0)) < 1e-9, typ);
  }
});

test("Wenn der Wurf-Schaden gesteigert wird, dann bringt eine Stufe eine ganze Zahl (ein Treffer weniger gegen Gegner mit 2 bis 3 Leben)", () => {
  for (const [tabelle, typ] of WURF_SCHADEN) assert.deepEqual([Kern[tabelle][typ].wirkung.wurfSchaden, Kern[tabelle][typ].maxStufe], [1, 1], typ);
});

// ---- Neue Upgrades im Datensatz ----
const NEU = { durchschlag: "kreide", wurfTempo: "gummiband", abprall: "flummi", magnet: "magnet", schutzPlus: "heftumschlag" };

test("Wenn die Datensätze geprüft werden, dann gibt es mindestens 4 neue Upgrades mit Wirkung, Name, Beschreibung und Bild", () => {
  for (const [feld, typ] of Object.entries(NEU)) {
    const d = Kern.FAEHIGKEITEN[typ];
    assert.ok(d, typ);
    assert.ok(d.wirkung[feld] > 0, typ + " wirkt auf " + feld);
    assert.ok(d.maxStufe >= 2 && d.name && d.beschreibung && d.bild && d.farbe, typ);
    assert.equal(d.freischaltung, null);
  }
});

test("Wenn eine neue Figur beginnt, dann stehen die neuen Werte auf 0", () => {
  const s = start().spieler[0];
  for (const feld of Object.keys(NEU)) assert.equal(s[feld], 0, feld);
});

test("Wenn eine Karte aus dem Datensatz mit schule gewählt wird, dann steht schule: 1 für Schule 2 und fehlt für Karten aus Schule 1", () => {
  assert.deepEqual(["flummi", "magnet", "heftumschlag"].map((t) => Kern.FAEHIGKEITEN[t].schule), [1, 1, 1]);
  assert.deepEqual(["kreide", "gummiband"].map((t) => Kern.FAEHIGKEITEN[t].schule), [undefined, undefined]);
});

// ---- Schule 1 / Schule 2 beim Aufstieg ----
// Die Figur steigt auf (Erfahrung genau an der Schwelle), wir sehen die angebotenen Karten.
const angebot = (seed, schule, gesammelt = {}) => {
  const z = Kern.neuesSpiel(seed, { raum: SAAL, phase: "spiel", schule });
  const s = { ...z.spieler[0], gesammelt, erfahrung: Kern.schwelle(1) - 1 };
  const r = Kern.tick({ ...z, ruhe: 0, spieler: [s], gegner: [heft(1, 2.5, 2.5, 1)] }, [{ schlagen: true, ziel: { x: 3.5, y: 2.5 } }]);
  return r.auswahl;
};
const SCHULE2 = Object.keys(Kern.FAEHIGKEITEN).filter((t) => Kern.FAEHIGKEITEN[t].schule === 1);

test("Wenn die Figur in Schule 1 aufsteigt, dann wird nie eine Karte nur für Schule 2 angeboten", () => {
  let gesehen = 0;
  for (let seed = 1; seed <= 200; seed++) { const a = angebot(seed, 0); assert.ok(a, "es gibt Karten"); gesehen += a.length; for (const t of a) assert.ok(!SCHULE2.includes(t), seed + ": " + t); }
  assert.ok(gesehen > 0);
});

test("Wenn die Figur in Schule 2 aufsteigt, dann werden auch Schule-2-Karten angeboten (alle drei kommen irgendwann vor)", () => {
  const vorgekommen = new Set();
  for (let seed = 1; seed <= 200; seed++) for (const t of angebot(seed, 1)) vorgekommen.add(t);
  for (const t of SCHULE2) assert.ok(vorgekommen.has(t), t);
});

test("Wenn eine Karte alle Stufen erreicht hat, dann wird sie nicht mehr angeboten", () => {
  const voll = { kreide: Kern.FAEHIGKEITEN.kreide.maxStufe, magnet: Kern.FAEHIGKEITEN.magnet.maxStufe };
  for (let seed = 1; seed <= 100; seed++) for (const t of angebot(seed, 1, voll)) assert.ok(!(t in voll), t);
});

test("Wenn alle Karten ausgereizt sind, dann steigt die Figur trotzdem auf und das Spiel läuft ohne Wahl weiter", () => {
  const voll = Object.fromEntries(Object.entries(Kern.FAEHIGKEITEN).map(([t, d]) => [t, d.maxStufe]));
  const z = Kern.neuesSpiel(3, { raum: SAAL, phase: "spiel", schule: 1 });
  const s = { ...z.spieler[0], gesammelt: voll, erfahrung: Kern.schwelle(1) - 1 };
  const r = Kern.tick({ ...z, ruhe: 0, spieler: [s], gegner: [heft(1, 2.5, 2.5, 1)] }, [{ schlagen: true, ziel: { x: 3.5, y: 2.5 } }]);
  assert.equal(r.phase, "spiel");
  assert.equal(r.auswahl, null);
  assert.equal(r.spieler[0].stufe, 2);
});

test("Wenn die Figur von Stufe 1 bis 12 immer die erste Karte nimmt, dann gibt es in Schule 1 bei jedem Aufstieg drei Karten zur Wahl", () => {
  for (let seed = 1; seed <= 20; seed++) {
    let z = Kern.neuesSpiel(seed, { raum: SAAL, phase: "spiel", schule: 0 });
    for (let stufe = 1; stufe < 12; stufe++) {
      z = { ...z, ruhe: 0, gegner: [heft(900 + stufe, 2.5, 2.5, 1)], spieler: [{ ...z.spieler[0], herzen: 9, herzenMax: 9, abklingzeitSchlag: 0, schlag: null, erfahrung: Kern.schwelle(z.spieler[0].stufe) - 1 }] };
      z = Kern.tick(z, [{ schlagen: true, ziel: { x: 3.5, y: 2.5 } }]);
      assert.equal(z.phase, "levelup", "Seed " + seed + ", Stufe " + stufe);
      assert.equal(z.auswahl.length, Kern.AUSWAHL_ANZAHL, "Seed " + seed + ", Stufe " + stufe);
      z = Kern.tick(z, [{ wahl: 0 }]);
    }
  }
});

// ---- Wirkung der neuen Upgrades ----
test("Wenn die Figur Durchschlag 1 hat, dann trifft ihr Flieger zwei Gegner hintereinander, jeden nur einmal; ohne Durchschlag nur den ersten", () => {
  const ziel = { x: 9, y: 2.5 };
  const lauf = (durchschlag) => {
    let z = mitFigur({ durchschlag, wurfSchaden: 2 });
    z = { ...z, gegner: [heft(1, 4.5, 2.5), heft(2, 6.5, 2.5)] };
    z = zeit(z, 1, [{ werfen: true, ziel }]);
    z = zeit(z, 60);
    return z.gegner.map((g) => g.leben);
  };
  assert.deepEqual(lauf(0), [48, 50]);
  assert.deepEqual(lauf(1), [48, 48]);
  assert.deepEqual(lauf(2), [48, 48], "mit mehr Durchschlag als Gegnern trifft jeder trotzdem nur einmal");
});

test("Wenn die Figur Gummiband-Tempo hat, dann fliegt ihr Flieger um genau dieses Tempo schneller", () => {
  const flug = (wurfTempo) => { const z = zeit(mitFigur({ wurfTempo }), 1, [{ werfen: true, ziel: { x: 9, y: 2.5 } }]); return Math.hypot(z.geschosse[0].vx, z.geschosse[0].vy); };
  assert.ok(Math.abs(flug(0) - 0.25) < 1e-12, "Grundtempo 0,25 Kacheln pro Tick");
  assert.ok(Math.abs(flug(0.1) - 0.35) < 1e-12);
});

test("Wenn die Figur Abprall 1 hat, dann prallt ihr Flieger einmal von der Wand ab und trifft einen Gegner hinter ihr; ohne Abprall verschwindet er an der Wand", () => {
  const lauf = (abprall) => {
    let z = { ...mitFigur({ abprall }), gegner: [heft(1, 2.5, 3.5)] }; // knapp neben der Figur: nur der zurückkehrende Flieger kann treffen
    z = { ...z, spieler: [{ ...z.spieler[0], x: 5.5, y: 1.5 }], gegner: [heft(1, 3.5, 1.5)] };
    z = zeit(z, 1, [{ werfen: true, ziel: { x: 9, y: 1.5 } }]); // nach rechts, der Gegner steht links
    z = zeit(z, 90);
    return z.gegner[0].leben;
  };
  assert.equal(lauf(0), 50);
  assert.ok(lauf(1) < 50, "der zurückgeprallte Flieger trifft");
});

test("Wenn ein abgeprallter Flieger denselben Gegner noch einmal trifft, dann zählt das nicht doppelt", () => {
  let z = { ...mitFigur({ abprall: 1, wurfSchaden: 2 }), gegner: [heft(1, 8.2, 2.5)] };
  z = zeit(z, 1, [{ werfen: true, ziel: { x: 9, y: 2.5 } }]);
  z = zeit(z, 90);
  assert.equal(z.gegner[0].leben, 48);
});

test("Wenn die Figur einen Magneten hat, dann rutschen Gegenstände in seinem Radius zu ihr und werden aufgehoben; weiter weg bleiben sie liegen", () => {
  const lauf = (magnet, abstand) => {
    let z = mitFigur({ magnet, herzen: 2 });
    z = { ...z, gegner: [], gegenstaende: [{ id: 0, typ: "apfel", x: z.spieler[0].x + abstand, y: z.spieler[0].y }] };
    const vorher = z.gegenstaende[0].x;
    z = zeit(z, 1);
    const naeher = z.gegenstaende.length === 0 || z.gegenstaende[0].x < vorher;
    z = zeit(z, 60);
    return { naeher, aufgehoben: z.gegenstaende.length === 0, herzen: z.spieler[0].herzen };
  };
  assert.deepEqual(lauf(0, 1.5), { naeher: false, aufgehoben: false, herzen: 2 });
  assert.deepEqual(lauf(2, 1.5), { naeher: true, aufgehoben: true, herzen: 3 });
  assert.equal(lauf(1, 3).naeher, false, "Radius 1 reicht nicht bis 3 Kacheln");
});

test("Wenn der Magnet einen Gegenstand anziehen würde, der nicht wirkt (Herzen voll), dann bleibt er liegen", () => {
  let z = mitFigur({ magnet: 3, herzen: 9 });
  z = { ...z, gegner: [], gegenstaende: [{ id: 0, typ: "apfel", x: z.spieler[0].x + 1.5, y: z.spieler[0].y }] };
  const x = z.gegenstaende[0].x;
  assert.equal(zeit(z, 30).gegenstaende[0].x, x);
});

test("Wenn die Figur getroffen wird, dann ist sie 60 Ticks plus Schutz-Bonus unverwundbar", () => {
  for (const plus of [0, 15, 45]) {
    let z = mitFigur({ schutzPlus: plus });
    z = { ...z, gegner: [heft(1, z.spieler[0].x, z.spieler[0].y)] };
    z = zeit(z, 1);
    assert.equal(z.spieler[0].herzen, 8, "ein Herz weg");
    assert.equal(z.spieler[0].unverwundbar, Kern.UNVERWUNDBAR_DAUER + plus);
  }
});

test("Wenn die Figur eine neue Karte wählt, dann steigt das Feld um die Wirkung je Stufe (auch bei einer alten Figur ohne das Feld)", () => {
  for (const [feld, typ] of Object.entries(NEU)) {
    const s = { ...start().spieler[0] };
    delete s[feld];
    const z = Kern.tick({ ...start(), phase: "levelup", auswahl: [typ], wahlSpieler: 0, spieler: [s] }, [{ wahl: 0 }]);
    assert.equal(z.spieler[0][feld], Kern.FAEHIGKEITEN[typ].wirkung[feld], typ);
    assert.equal(z.spieler[0].gesammelt[typ], 1);
  }
});
