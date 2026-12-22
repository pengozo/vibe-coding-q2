// Große Räume mit Kamera (#82): Räume größer als das Sichtfeld (40 × 12, 20 × 24, 30 × 18), die Kamera zeigt einen Ausschnitt von 20 × 12.
// Kern: Türen, Raumwechsel, Geschosse und Gegner im ganzen Raum; Generator: Häufigkeit, Determinismus, Erreichbarkeit, Gegner außer Sicht;
// Kamera (js/kamera.js, nur Anzeige): reine Funktionen; Zeichnen: Leinwand so groß wie das Sichtfeld; Eingabe: Bildschirm -> Welt mit Kameraversatz.
const { test, assert, Kern, SEEDS, tuerenVon, erreichbar, kachelnVon } = require("./hilfen.js");
const WACH = 99999; // Gegner sind sofort aufmerksam (wie in hilfen.js)
const Kamera = require("../js/kamera.js");

const SICHT = Kern.SICHT;
const GROESSEN = ["40x12", "20x24", "30x18"];
const groesse = (kacheln) => kacheln[0].length + "x" + kacheln.length;
const istGross = (kacheln) => kacheln[0].length > SICHT.breite || kacheln.length > SICHT.hoehe;
const GEGNER = new Set(Object.keys(Kern.GEGNERTYPEN).map((t) => Object.entries({ v: "vokabelheft", k: "kopierer", w: "kolben", a: "spitzer", e: "beamer", u: "basketball", f: "farbtopf", n: "notenblatt", r: "reagenzglas", b: "buecherstapel" }).find(([, typ]) => typ === t)).filter(Boolean).map(([c]) => c));
const gegnerAnzahl = (kacheln) => [...kacheln.join("")].filter((c) => GEGNER.has(c)).length;

// Leerer Raum b × h mit Wand am Rand; setzen: [[zeichen, i, j], ...]
function raum(b, h, setzen = []) {
  const z = Array.from({ length: h }, (_, j) => Array.from({ length: b }, (_, i) => (i === 0 || j === 0 || i === b - 1 || j === h - 1 ? "#" : ".")));
  for (const [c, i, j] of setzen) z[j][i] = c;
  return z.map((zeile) => zeile.join(""));
}
const lauf = (z, eingabe, n) => { for (let k = 0; k < n; k++) z = Kern.tick(z, eingabe); return z; };
const bis = (z, eingabe, bedingung, hoechstens = 2000) => { for (let k = 0; k < hoechstens && !bedingung(z); k++) z = Kern.tick(z, eingabe); return z; };
const stark = (z) => ({ ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 99, herzenMax: 99 })) });

// Alle erzeugten Stockwerke der Seeds: Schule 1 bis 3, alle Ebenen (Erdgeschoss mit Bossraum)
const ALLE = [];
for (const seed of SEEDS) for (const schule of [0, 1, 2]) for (const ebene of [2, 1, 0]) if ((seed + schule + ebene) % 3 === 0) ALLE.push({ seed, schule, ebene, definition: Kern.erzeugeStockwerk(seed, ebene, undefined, schule).definition });

// Entfernung jedes Raums vom Start (Türen-Schritte) aus den Kacheln
function entfernungen(definition) {
  const weg = new Map([[0, 0]]);
  const schlange = [0];
  const DELTA = { N: [0, -1], O: [1, 0], S: [0, 1], W: [-1, 0] };
  for (let n = 0; n < schlange.length; n++) {
    const r = definition[schlange[n]];
    for (const seite of Kern.tuerSeiten(r.kacheln)) {
      const b = definition.findIndex((q) => q.gitter.x === r.gitter.x + DELTA[seite][0] && q.gitter.y === r.gitter.y + DELTA[seite][1]);
      if (b >= 0 && !weg.has(b)) { weg.set(b, weg.get(schlange[n]) + 1); schlange.push(b); }
    }
  }
  return weg;
}

// === Kamera (nur Anzeige) ===

test("Wenn die Kamera für einen Raum bis 20 × 12 berechnet wird, dann steht sie bei (0, 0), egal wo die Figur steht", () => {
  assert.deepStrictEqual(SICHT, { breite: 20, hoehe: 12 });
  for (const [x, y] of [[1.5, 1.5], [10, 6], [18.5, 10.5]]) assert.deepStrictEqual(Kamera.ziel([{ x, y, herzen: 3 }], { breite: 20, hoehe: 12 }, SICHT), { x: 0, y: 0 });
  assert.deepStrictEqual(Kamera.ziel([{ x: 8.5, y: 1.5, herzen: 3 }], { breite: 10, hoehe: 3 }, SICHT), { x: 0, y: 0 }, "kleiner Raum");
});

test("Wenn die Figur in einem großen Raum läuft, dann steht sie in der Bildmitte, und am Raumrand bleibt die Kamera stehen", () => {
  const breit = { breite: 40, hoehe: 12 }, hoch = { breite: 20, hoehe: 24 }, gross = { breite: 30, hoehe: 18 };
  assert.deepStrictEqual(Kamera.ziel([{ x: 25, y: 6, herzen: 3 }], breit, SICHT), { x: 15, y: 0 });
  assert.deepStrictEqual(Kamera.ziel([{ x: 2, y: 6, herzen: 3 }], breit, SICHT), { x: 0, y: 0 });
  assert.deepStrictEqual(Kamera.ziel([{ x: 38.5, y: 6, herzen: 3 }], breit, SICHT), { x: 20, y: 0 });
  assert.deepStrictEqual(Kamera.ziel([{ x: 10, y: 12, herzen: 3 }], hoch, SICHT), { x: 0, y: 6 });
  assert.deepStrictEqual(Kamera.ziel([{ x: 10, y: 23, herzen: 3 }], hoch, SICHT), { x: 0, y: 12 });
  assert.deepStrictEqual(Kamera.ziel([{ x: 29, y: 1, herzen: 3 }], gross, SICHT), { x: 10, y: 0 });
});

test("Wenn zwei Figuren an einem Bildschirm spielen, dann zielt die Kamera auf die Mitte der lebenden Figuren", () => {
  const breit = { breite: 40, hoehe: 12 };
  assert.deepStrictEqual(Kamera.ziel([{ x: 16, y: 6, herzen: 3 }, { x: 34, y: 6, herzen: 3 }], breit, SICHT), { x: 15, y: 0 });
  assert.deepStrictEqual(Kamera.ziel([{ x: 16, y: 6, herzen: 0 }, { x: 34, y: 6, herzen: 3 }], breit, SICHT), { x: 20, y: 0 }, "wer am Boden liegt, zählt nicht");
  assert.deepStrictEqual(Kamera.ziel([{ x: 16, y: 6, herzen: 0 }, { x: 34, y: 6, herzen: 0 }], breit, SICHT), { x: 15, y: 0 }, "alle am Boden: Mitte aller");
});

test("Wenn die Kamera einem neuen Ziel folgt, dann bewegt sie sich weich dorthin und kommt an", () => {
  let k = Kamera.folgen(null, { x: 10, y: 4 });
  assert.deepStrictEqual(k, { x: 10, y: 4 }, "ohne alten Stand: sofort am Ziel");
  k = Kamera.folgen({ x: 0, y: 0 }, { x: 10, y: 4 });
  assert.ok(k.x > 0 && k.x < 10 && k.y > 0 && k.y < 4, JSON.stringify(k));
  for (let n = 0; n < 200; n++) k = Kamera.folgen(k, { x: 10, y: 4 });
  assert.deepStrictEqual(k, { x: 10, y: 4 });
});

test("Wenn ein Punkt vom Bildschirm in die Welt und zurück gerechnet wird, dann zählt genau der Kameraversatz", () => {
  const k = { x: 12.5, y: 3 };
  assert.deepStrictEqual(Kamera.zuWelt({ x: 4, y: 5 }, k), { x: 16.5, y: 8 });
  assert.deepStrictEqual(Kamera.zuBildschirm({ x: 16.5, y: 8 }, k), { x: 4, y: 5 });
  assert.deepStrictEqual(Kamera.zuWelt({ x: 4, y: 5 }, null), { x: 4, y: 5 }, "ohne Kamera: unverändert");
});

test("Wenn ein Punkt außerhalb des Bildes liegt, dann zeigt ein Randpfeil in seine Richtung; im Bild gibt es keinen", () => {
  const k = { x: 10, y: 0 };
  assert.equal(Kamera.randPfeil({ x: 20, y: 6 }, k, SICHT), null);
  const rechts = Kamera.randPfeil({ x: 36, y: 6 }, k, SICHT);
  assert.ok(rechts.x > SICHT.breite - 1.5 && rechts.x < SICHT.breite, "am rechten Rand: " + rechts.x);
  assert.ok(Math.abs(rechts.winkel) < 1e-9, "zeigt nach rechts");
  const links = Kamera.randPfeil({ x: 2, y: 3 }, k, SICHT);
  assert.ok(links.x > 0 && links.x < 1.5 && links.y > 0 && links.y < SICHT.hoehe);
  assert.ok(Math.abs(Math.abs(links.winkel) - Math.PI) < 0.5, "zeigt nach links: " + links.winkel);
});

// === Kern: großer Raum ===

test("Wenn eine Figur durch die Tür eines breiten Raums (40 × 12) geht, dann steht sie an der Gegentür des Nachbarraums, und zurück an der Tür des großen Raums", () => {
  const gross = raum(40, 12, [["S", 35, 6], ["T", 39, 6]]);
  const nachbar = raum(20, 12, [["T", 0, 6]]);
  let z = Kern.neuesSpiel(1, { stockwerk: [{ gitter: { x: 0, y: 0 }, kacheln: gross }, { gitter: { x: 1, y: 0 }, kacheln: nachbar }], phase: "spiel" });
  assert.deepStrictEqual([z.raum.breite, z.raum.hoehe], [40, 12]);
  z = bis(z, [{ rechts: true }], (s) => s.stockwerk.aktuell === 1);
  assert.equal(z.stockwerk.aktuell, 1);
  assert.deepStrictEqual([z.raum.breite, z.spieler[0].x, z.spieler[0].y], [20, 1.5, 6.5]);
  z = bis(z, [{ links: true }], (s) => s.stockwerk.aktuell === 0);
  assert.equal(z.stockwerk.aktuell, 0);
  assert.deepStrictEqual([z.raum.breite, z.spieler[0].x, z.spieler[0].y], [40, 38.5, 6.5]);
});

test("Wenn eine Figur durch die untere Tür eines hohen Raums (20 × 24) geht, dann kommt sie oben im Nachbarraum an, und zurück unten im hohen Raum", () => {
  const hoch = raum(20, 24, [["S", 10, 20], ["T", 10, 23]]);
  const unten = raum(20, 12, [["T", 10, 0]]);
  let z = Kern.neuesSpiel(1, { stockwerk: [{ gitter: { x: 0, y: 0 }, kacheln: hoch }, { gitter: { x: 0, y: 1 }, kacheln: unten }], phase: "spiel" });
  z = bis(z, [{ unten: true }], (s) => s.stockwerk.aktuell === 1);
  assert.deepStrictEqual([z.stockwerk.aktuell, z.spieler[0].x, z.spieler[0].y], [1, 10.5, 1.5]);
  z = bis(z, [{ oben: true }], (s) => s.stockwerk.aktuell === 0);
  assert.deepStrictEqual([z.stockwerk.aktuell, z.raum.hoehe, z.spieler[0].x, z.spieler[0].y], [0, 24, 10.5, 22.5]);
});

test("Wenn eine Figur im breiten Raum nach rechts wirft, dann fliegt der Flieger über x = 20 hinaus und endet an der rechten Wand", () => {
  let z = Kern.neuesSpiel(1, { raum: raum(40, 12, [["S", 12, 6]]), phase: "spiel" });
  let weitestes = 0, ende = null;
  for (let n = 0; n < 600; n++) {
    z = Kern.tick(z, [{ werfen: n === 0, ziel: { x: 39, y: 6.5 } }]);
    for (const g of z.geschosse) weitestes = Math.max(weitestes, g.x);
    if (n > 0 && z.geschosse.length === 0 && ende === null) ende = n;
  }
  assert.ok(weitestes > 30, "der Flieger fliegt weit in den Raum: " + weitestes);
  assert.ok(weitestes < 39, "aber nicht durch die Wand: " + weitestes);
});

test("Wenn eine Figur im hohen Raum nach unten wirft, dann endet der Flieger an der unteren Wand (nicht bei y = 12)", () => {
  let z = Kern.neuesSpiel(1, { raum: raum(20, 24, [["S", 10, 6]]), phase: "spiel" });
  let tiefstes = 0;
  for (let n = 0; n < 600; n++) {
    z = Kern.tick(z, [{ werfen: n === 0, ziel: { x: 10.5, y: 23 } }]);
    for (const g of z.geschosse) tiefstes = Math.max(tiefstes, g.y);
  }
  assert.ok(tiefstes > 16 && tiefstes < 23, "Flieger bis zur unteren Wand: " + tiefstes);
});

test("Wenn ein Gegner im großen Raum weit weg steht, dann läuft er durch den ganzen Raum zur Figur", () => {
  for (const [b, h, figur, gegner] of [[40, 12, [3, 6], [36, 6]], [20, 24, [10, 2], [10, 21]], [30, 18, [2, 2], [27, 15]]]) {
    let z = stark(Kern.neuesSpiel(1, { raum: raum(b, h, [["S", ...figur], ["v", ...gegner]]), phase: "spiel" }));
    z = { ...z, gegner: z.gegner.map((g) => ({ ...g, aufmerksam: WACH })) };
    let naechstes = Infinity;
    for (let n = 0; n < 2500 && z.gegner.length > 0; n++) {
      z = Kern.tick(z, [{}]);
      for (const g of z.gegner) naechstes = Math.min(naechstes, Math.hypot(g.x - z.spieler[0].x, g.y - z.spieler[0].y));
    }
    assert.ok(naechstes < 1, b + "×" + h + ": der Gegner kommt bis zur Figur: " + naechstes);
  }
});

test("Wenn Gegner im breiten Raum umherstreifen, dann bleiben sie im Raum und kommen auf beide Hälften", () => {
  let z = Kern.neuesSpiel(3, { raum: raum(40, 12, [["S", 2, 2], ["w", 20, 6], ["w", 22, 4], ["w", 18, 8]]), phase: "spiel" });
  z = stark(z);
  let links = false, rechts = false;
  for (let n = 0; n < 4000; n++) {
    z = Kern.tick(z, [{}]);
    for (const g of z.gegner) {
      assert.ok(g.x > 1 && g.x < 39 && g.y > 1 && g.y < 11, "im Raum: " + g.x + ", " + g.y);
      if (g.x < 15) links = true;
      if (g.x > 25) rechts = true;
    }
  }
  assert.ok(links && rechts, "beide Hälften: " + links + " " + rechts);
});

// === Generator ===

test("Wenn Stockwerke erzeugt werden, dann ist etwa jeder 5. bis 6. Kampfraum groß, alle drei Größen kommen vor, Start-, Treppen-, Schatz-, Kiosk- und Bossraum nie", () => {
  let kampf = 0, gross = 0;
  const groessen = new Set();
  for (const { definition } of ALLE) {
    definition.forEach((r, n) => {
      if (istGross(r.kacheln)) {
        groessen.add(groesse(r.kacheln));
        assert.ok(n !== 0 && ["normal", "gegenstand"].includes(r.typ), "großer Raum nur als Kampfraum, nicht " + r.typ);
      }
      if (n !== 0 && ["normal", "gegenstand"].includes(r.typ)) { kampf++; if (istGross(r.kacheln)) gross++; }
    });
  }
  const anteil = gross / kampf;
  assert.ok(anteil > 0.15 && anteil < 0.22, "Anteil großer Kampfräume: " + anteil.toFixed(3) + " (" + gross + " von " + kampf + ")");
  assert.deepStrictEqual([...groessen].sort(), GROESSEN.slice().sort());
});

test("Wenn zweimal mit demselben Seed erzeugt wird, dann sind die großen Räume gleich", () => {
  for (const seed of SEEDS.slice(0, 60)) assert.deepStrictEqual(Kern.erzeugeStockwerk(seed).definition, Kern.erzeugeStockwerk(seed).definition);
});

test("Wenn ein großer Raum erzeugt wird, dann ist er von Wand umschlossen, die Türen liegen in der Mitte der Seiten, alle sind verbunden und es gibt keine Bodeninseln", () => {
  let geprueft = 0;
  for (const { seed, definition } of ALLE) {
    for (const r of definition.filter((q) => istGross(q.kacheln))) {
      const b = r.kacheln[0].length, h = r.kacheln.length;
      r.kacheln.forEach((zeile, j) => { assert.equal(zeile.length, b); [...zeile].forEach((c, i) => { if (i === 0 || j === 0 || i === b - 1 || j === h - 1) assert.ok(c === "#" || c === "T", `Seed ${seed}: Randkachel ${c}`); }); });
      const tueren = tuerenVon(r.kacheln);
      assert.ok(tueren.length >= 1);
      for (const t of tueren) {
        assert.ok((t.i === Math.floor(b / 2) && (t.j === 0 || t.j === h - 1)) || (t.j === Math.floor(h / 2) && (t.i === 0 || t.i === b - 1)), `Seed ${seed}: Tür (${t.i}, ${t.j}) in ${b}×${h}`);
      }
      const von = erreichbar(r.kacheln, tueren[0].i, tueren[0].j);
      for (const t of tueren) assert.ok(von.has(t.j * 100 + t.i), `Seed ${seed}: Tür nicht erreichbar`);
      const inseln = kachelnVon({ stockwerk: { raeume: [{ kacheln: r.kacheln }] } }).filter((k) => k.c !== "#" && k.c !== "o" && !von.has(k.j * 100 + k.i));
      assert.deepStrictEqual(inseln, [], `Seed ${seed}: Bodeninseln`);
      geprueft++;
    }
  }
  assert.ok(geprueft > 100, "viele große Räume geprüft: " + geprueft);
});

test("Wenn ein großer Raum erzeugt wird, dann stehen dort im Schnitt mehr Gegner als in einem kleinen Raum derselben Entfernung, aber höchstens das 1,5-Fache", () => {
  const summe = {}; // Entfernung -> { klein: [Gegner, Räume], gross: [...] }
  for (const { definition } of ALLE) {
    const weg = entfernungen(definition);
    definition.forEach((r, n) => {
      if (n === 0 || !["normal", "gegenstand"].includes(r.typ)) return;
      const d = Math.min(4, weg.get(n)), art = istGross(r.kacheln) ? "gross" : "klein";
      summe[d] = summe[d] || { klein: [0, 0], gross: [0, 0] };
      summe[d][art][0] += gegnerAnzahl(r.kacheln);
      summe[d][art][1]++;
      if (art === "gross") assert.ok(gegnerAnzahl(r.kacheln) >= 2, "ein großer Raum hat mindestens 2 Gegner");
    });
  }
  for (const d of Object.keys(summe)) {
    const s = summe[d];
    if (s.gross[1] < 20) continue;
    const verhaeltnis = (s.gross[0] / s.gross[1]) / (s.klein[0] / s.klein[1]);
    assert.ok(verhaeltnis > 1.15 && verhaeltnis <= 1.55, "Entfernung " + d + ": groß / klein = " + verhaeltnis.toFixed(2));
  }
});

test("Wenn man einen großen Raum durch eine Tür zum Start hin betritt, dann steht beim Betreten kein Gegner im Bild", () => {
  let geprueft = 0;
  for (const { seed, schule, ebene } of ALLE.slice(0, 400)) {
    const z0 = Kern.neuesSpiel(seed, { phase: "spiel", schule, ebene });
    const definition = z0.stockwerk.raeume;
    const weg = entfernungen(definition);
    definition.forEach((r, nr) => {
      if (!istGross(r.kacheln)) return;
      // Nachbar näher am Start und dessen Tür zum großen Raum
      const DELTA = { N: [0, -1], O: [1, 0], S: [0, 1], W: [-1, 0] };
      const eingaenge = Kern.tuerSeiten(r.kacheln).filter((s) => {
        const b = definition.findIndex((q) => q.gitter.x === r.gitter.x + DELTA[s][0] && q.gitter.y === r.gitter.y + DELTA[s][1]);
        return b >= 0 && weg.get(b) === weg.get(nr) - 1;
      });
      assert.ok(eingaenge.length >= 1);
      for (const seite of eingaenge) {
      const von = definition.findIndex((q) => q.gitter.x === r.gitter.x + DELTA[seite][0] && q.gitter.y === r.gitter.y + DELTA[seite][1]);
      const gegen = { N: "S", S: "N", O: "W", W: "O" }[seite];
      const tuer = tuerenVon(definition[von].kacheln).find((t) => (gegen === "N" ? t.j === 0 : gegen === "S" ? t.j === definition[von].kacheln.length - 1 : gegen === "W" ? t.i === 0 : t.i === definition[von].kacheln[0].length - 1));
      const k = definition[von].kacheln;
      const imNachbarn = { ...z0, raum: { breite: k[0].length, hoehe: k.length, kacheln: k, tuerenZu: false }, gegner: [], stockwerk: { ...z0.stockwerk, aktuell: von },
        spieler: z0.spieler.map((s) => ({ ...s, x: tuer.i + 0.5, y: tuer.j + 0.5 })) };
      const drin = Kern.tick(imNachbarn, []);
      assert.equal(drin.stockwerk.aktuell, nr, "Seed " + seed + ": im großen Raum");
      assert.ok(drin.gegner.length >= 2);
      const kamera = Kamera.ziel(drin.spieler, drin.raum, SICHT);
      for (const g of drin.gegner) {
        const imBild = g.x > kamera.x - 0.5 && g.x < kamera.x + SICHT.breite + 0.5 && g.y > kamera.y - 0.5 && g.y < kamera.y + SICHT.hoehe + 0.5;
        assert.ok(!imBild, `Seed ${seed}: Gegner bei (${g.x}, ${g.y}) im Bild ab (${kamera.x}, ${kamera.y})`);
      }
      geprueft++;
      }
    });
  }
  assert.ok(geprueft > 30, "große Räume betreten: " + geprueft);
});

// === Zeichnen und Eingabe (Hülle) ===

test("Wenn ein großer Raum gezeichnet wird, dann ist die Leinwand so groß wie das Sichtfeld (auch im Vollbild), nicht wie der Raum", () => {
  global.window = { devicePixelRatio: 1 };
  const Zeichnen = require("../js/zeichnen.js");
  const klein = Kern.neuesSpiel(1, { raum: raum(20, 12, [["S", 3, 3]]) }).raum;
  const breit = Kern.neuesSpiel(1, { raum: raum(40, 12, [["S", 3, 3]]) }).raum;
  const hoch = Kern.neuesSpiel(1, { raum: raum(20, 24, [["S", 3, 3]]) }).raum;
  assert.deepStrictEqual(Zeichnen.groesse(klein), { breite: 1280, hoehe: 576 });
  assert.deepStrictEqual(Zeichnen.groesse(breit), { breite: 1280, hoehe: 576 });
  assert.deepStrictEqual(Zeichnen.groesse(hoch), { breite: 1280, hoehe: 576 });
  assert.deepStrictEqual(Zeichnen.weltGroesse(breit), { breite: 2560, hoehe: 576 });
  assert.deepStrictEqual(Zeichnen.weltGroesse(hoch), { breite: 1280, hoehe: 1152 });
  const leinwand = { style: {} };
  const dpr = Zeichnen.anpassen(leinwand, breit, 1.5);
  assert.deepStrictEqual([dpr, leinwand.width, leinwand.height, leinwand.style.width, leinwand.style.height], [1.5, 1920, 864, "1280px", "576px"]);
});

// Attrappen für Fenster und Leinwand: Ereignisse von Hand auslösen
function eingabeAttrappe() {
  const hoerer = {};
  const ziel = () => ({ addEventListener(n, f) { (hoerer[n] = hoerer[n] || []).push(f); } });
  const fenster = ziel();
  const dokument = { querySelector: () => null, querySelectorAll: () => [], body: { classList: { add() {} } } };
  const leinwand = { ...ziel(), ownerDocument: dokument, style: { width: "1280px" }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 640, height: 288 }) };
  const ausloesen = (n, e) => (hoerer[n] || []).forEach((f) => f({ preventDefault() {}, ...e }));
  return { fenster, leinwand, ausloesen };
}

test("Wenn man in einem gescrollten Raum mit der Maus zielt oder tippt, dann zielt die Figur auf den Punkt unter dem Zeiger (mit Kameraversatz)", () => {
  global.window = { devicePixelRatio: 1 };
  global.Zeichnen = require("../js/zeichnen.js");
  global.Kamera = Kamera;
  const Eingabe = require("../js/eingabe.js");
  const a = eingabeAttrappe();
  const eingaben = Eingabe.starten(a.fenster, a.leinwand, 0);
  const z = Kern.neuesSpiel(1, { raum: raum(40, 12, [["S", 25, 6]]), phase: "spiel" });
  // Die Leinwand ist halb so groß angezeigt (640 statt 1280 px): Bildschirmpunkt (160, 104) = Spielpunkt (5, 4) auf dem Bildschirm
  Zeichnen.kamera = { x: 15, y: 0 };
  a.ausloesen("pointermove", { pointerType: "mouse", clientX: 160, clientY: 104 });
  let e = eingaben(z)[0];
  assert.deepStrictEqual([e.ziel.x, e.ziel.y], [20, 4]);
  assert.deepStrictEqual([e.zeiger.x, e.zeiger.y], [20, 4], "auch die Blickrichtung");
  Zeichnen.kamera = { x: 18, y: 0 }; // die Kamera ist weitergezogen, die Maus steht still: das Ziel wandert mit
  e = eingaben(z)[0];
  assert.deepStrictEqual([e.ziel.x, e.ziel.y], [23, 4]);
  a.ausloesen("pointerdown", { pointerType: "touch", clientX: 32, clientY: 32 }); // Tippen bei Spielpunkt (1, 1) auf dem Bildschirm
  e = eingaben(z)[0];
  assert.deepStrictEqual([e.ziel.x, e.ziel.y, e.werfen], [19, 1, true]);
  Zeichnen.kamera = { x: 0, y: 0 };
});
