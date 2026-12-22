// Tests für #29 Endgegner: leerer Bossraum, vier Phasen mit steigender Dichte, kurzes Bullet-Hell-Finale mit Lücke.
// Nahtstelle: nur Kern.neuesSpiel und Kern.tick (und die Datensätze). Gemeinsame Helfer: test/hilfen.js
const { test, assert, Kern, bossKampf, glocke, mitLeben, ohneRuhe, nurGlocke, DATEN, PHASEN, lebenInPhase, phasenGrenze, hoechstwerte, SEEDS } = require("./hilfen.js");

const ausgangsraum = (seed, ebene = 0) => Kern.neuesSpiel(seed, { phase: "spiel", ebene }).stockwerk.raeume.find((r) => r.typ === "ausgang");

test("Wenn der Bossraum erzeugt wird, dann liegt innerhalb der Wände kein Tisch und kein anderes Hindernis außer den Innenwänden einer Bossraum-Form (#81)", () => {
  let andereMitTisch = 0;
  for (const seed of SEEDS.slice(0, 120)) {
    const z = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0 });
    for (const raum of z.stockwerk.raeume) {
      const innen = raum.kacheln.slice(1, -1).map((zeile) => zeile.slice(1, -1));
      if (raum.typ === "ausgang") {
        for (const zeile of innen) assert.match(zeile, /^[.gBTX#]*$/, "Seed " + seed + ": im Bossraum nur Boden (und Glocke, Gegenstand, Innenwand der Form; welche Formen, prüft raumformen.test.js): " + zeile);
      } else if (innen.some((zeile) => zeile.includes("o"))) andereMitTisch++;
    }
  }
  assert.ok(andereMitTisch > 20, "die anderen Räume behalten ihre Tische (sonst wäre das Räumen zu grob): " + andereMitTisch);
});

test("Wenn auf den oberen Stockwerken gespielt wird, dann behalten alle Räume ihre Tische (nur der Bossraum im Erdgeschoss ist leer)", () => {
  let mitTisch = 0;
  for (const seed of SEEDS.slice(0, 40)) {
    for (const raum of Kern.neuesSpiel(seed, { phase: "spiel", ebene: 1 }).stockwerk.raeume) if (raum.kacheln.some((zeile) => zeile.includes("o"))) mitTisch++;
  }
  assert.ok(mitTisch > 20, "Räume mit Tischen: " + mitTisch);
});

// Eine Kachel am Rand des Kreises um (x, y) ist fest?
const festeKachelImKreis = (z, x, y, r) => {
  const f = (c) => c === "#" || c === "o" || ((c === "X" || c === "T") && z.raum.tuerenZu);
  const punkte = [[0, 0]];
  for (let k = 0; k < 16; k++) punkte.push([Math.cos((k / 16) * 2 * Math.PI) * (r - 1e-6), Math.sin((k / 16) * 2 * Math.PI) * (r - 1e-6)]);
  return punkte.some(([dx, dy]) => { const zeile = z.raum.kacheln[Math.floor(y + dy)]; return !zeile || f(zeile[Math.floor(x + dx)]); });
};

test("Wenn die Glocke in einem erzeugten Bossraum durch alle Phasen kämpft, dann liegt weder sie noch einer ihrer Helfer je mit dem ganzen Radius in einer festen Kachel", () => {
  let stuerme = 0, helferTicks = 0;
  for (const seed of SEEDS.slice(0, 10)) {
    const kacheln = ausgangsraum(seed).kacheln.map((zeile) => zeile.replace("X", "#").replace(/T/g, "#")); // geschlossene Tür = Wand; Figur startet nahe der Glocke
    const roh = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0, thema: "mathe", raum: kacheln.map((zeile) => zeile.replace("B", ".")).map((zeile, j) => (j === 5 ? zeile.slice(0, 3) + "S" + zeile.slice(4) : zeile)) });
    const glockenKachel = kacheln.map((zeile, j) => [zeile.indexOf("B"), j]).find(([i]) => i >= 0);
    let z = ohneRuhe({ ...roh, gegner: [{ id: 1, typ: "schulglocke", x: glockenKachel[0] + 0.5, y: glockenKachel[1] + 0.5, leben: DATEN.leben, blinken: 0, phase: PHASEN[0] }], naechsteId: 2,
                       spieler: roh.spieler.map((s) => ({ ...s, herzen: 99999, herzenMax: 99999 })) });
    z = { ...z, raum: { ...z.raum, tuerenZu: true } };
    for (let n = 0; n < 6000; n++) {
      if (n % 1500 === 0) z = mitLeben(nurGlocke(z, { rufIn: 1 }), lebenInPhase(Math.min(PHASEN.length - 1, n / 1500)));
      z = Kern.tick(z, [{ rechts: n % 300 < 150, links: n % 300 >= 150, oben: n % 200 < 100, unten: n % 200 >= 100 }]);
      for (const g of z.gegner) {
        if (g.stoss === "sturm") stuerme++;
        if (g.typ !== "schulglocke") helferTicks++;
        assert.ok(!festeKachelImKreis(z, g.x, g.y, Kern.GEGNERTYPEN[g.typ].radius), `Seed ${seed} Tick ${n}: ${g.typ} bei ${g.x.toFixed(2)}, ${g.y.toFixed(2)} in fester Kachel`);
      }
    }
  }
  assert.ok(stuerme > 20 && helferTicks > 100, "Ansturm und Helfer kamen vor: " + stuerme + ", " + helferTicks);
});

test("Wenn die Datensätze der Phasen gelesen werden, dann gibt es vier Phasen mit Name, Farbe und Muster, deren Grenzen als Anteil sinken", () => {
  assert.equal(PHASEN.length, 4);
  assert.equal(DATEN.phasen[PHASEN[0]].unter, undefined, "die erste Phase gilt ab dem Start");
  for (let k = 0; k < PHASEN.length; k++) {
    const p = DATEN.phasen[PHASEN[k]];
    assert.ok(p.name && /^#[0-9a-f]{6}$/i.test(p.farbe) && typeof p.toenung === "string", "Anzeige: " + PHASEN[k]);
    assert.ok(p.folge.length >= 1 && p.abklingzeit > 0 && p.geschossTempo > 0 && p.tempo > 0);
    if (k > 0) assert.ok(p.unter > 0 && p.unter < phasenGrenze(k - 1), "sinkende Grenze: " + PHASEN[k]);
  }
  assert.deepStrictEqual(Object.keys(DATEN.phasen).map((n) => DATEN.phasen[n].name), ["Pausenklingel", "Gegenlauf", "Lückenringe", "Finale"]);
});

test("Wenn der Kampf beginnt, dann steht die Glocke in der ersten Phase", () => {
  assert.equal(glocke(bossKampf()).phase, PHASEN[0]);
  assert.equal(glocke(Kern.neuesSpiel(1, { phase: "spiel", ebene: 0 }).stockwerk.raeume.length ? Kern.neuesSpiel(1, { phase: "spiel", ebene: 0, raum: bossKampf().raum.kacheln }) : null).phase, PHASEN[0]);
});

// ---- Geschosse pro Sekunde je Phase, gemessen über die Ticks des Kerns ----
// Die Glocke steht mitten in der Phase (ihre Leben werden jeden Tick aufgefüllt), die Figur ist unverwundbar und tut nichts.
// Neue Geschosse der Glocke erkennt man daran, dass sie höchstens einen Schritt von der Glocke entfernt sind.
function geschosseProSekunde(k, sekunden = 60) {
  let z = ohneRuhe(bossKampf(99999));
  const leben = lebenInPhase(k);
  z = mitLeben(nurGlocke(z, { rufIn: 99999 }), leben);
  let neu = 0;
  for (let n = 0; n < sekunden * Kern.TICKS_PRO_SEKUNDE; n++) {
    const alt = glocke(z);
    z = Kern.tick(z, [{}]);
    const g = glocke(z);
    for (const s of z.geschosse) if (s.von === "gegner" && Math.hypot(s.x - alt.x, s.y - alt.y) <= Math.hypot(s.vx, s.vy) * 1.0001 + 1e-9) neu++;
    z = mitLeben(nurGlocke(z, { rufIn: 99999 }), leben);
    assert.equal(glocke(z).phase, PHASEN[k]);
    assert.ok(g.schutz === 0, "kein Phasenwechsel im Lauf");
  }
  return neu / sekunden;
}

test("Wenn die Glocke von Phase zu Phase wechselt, dann steigt die Zahl ihrer Geschosse pro Sekunde (gemessen über die Ticks)", () => {
  const rate = PHASEN.map((_, k) => geschosseProSekunde(k));
  for (let k = 1; k < rate.length; k++) assert.ok(rate[k] > rate[k - 1] * 1.1, `Phase ${PHASEN[k]} (${rate[k].toFixed(1)}/s) mindestens 10 % dichter als ${PHASEN[k - 1]} (${rate[k - 1].toFixed(1)}/s)`);
  assert.ok(rate[0] >= 5, "auch die erste Phase hat Geschosse: " + rate[0].toFixed(1));
  assert.ok(rate[PHASEN.length - 1] >= 2 * rate[PHASEN.length - 2], "das Finale ist deutlich dichter (Bullet-Hell): " + rate.map((r) => r.toFixed(1)));
  // Die frühen Phasen sind nach der Rückmeldung der Lehrkraft („etwas schwerer“) dichter als zuvor (vorher 10, 13, 29 pro Sekunde).
  assert.ok(rate[0] >= 12 && rate[1] >= 15 && rate[2] >= 35, "frühe Phasen dicht genug: " + rate.map((r) => r.toFixed(1)));
});

// ---- Finale: kurz, dicht, aber immer mit Lücke ----
const FINALE = PHASEN[PHASEN.length - 1];
const SPIELER_RADIUS = Kern.neuesSpiel(1).spieler[0].radius;

test("Wenn das Finale beginnt, dann bleibt nur noch ein kurzer Teil der Leben der Glocke übrig (10 bis 15 Prozent)", () => {
  const anteil = DATEN.phasen[FINALE].unter;
  assert.ok(anteil >= 0.1 && anteil <= 0.15, "Anteil im Datensatz: " + anteil);
  assert.equal(glocke(Kern.tick(mitLeben(ohneRuhe(bossKampf()), DATEN.leben * anteil - 1), [{}])).phase, FINALE);
  assert.notEqual(glocke(Kern.tick(mitLeben(ohneRuhe(bossKampf()), DATEN.leben * anteil), [{}])).phase, FINALE);
});

// Größter winkliger Abstand zwischen benachbarten Geschossrichtungen (Bogenmaß; einzelne Richtung = 2 PI)
const groessteLuecke = (geschosse) => {
  const w = geschosse.map((g) => Math.atan2(g.vy, g.vx)).sort((a, b) => a - b);
  if (w.length < 2) return 2 * Math.PI;
  let best = w[0] + 2 * Math.PI - w[w.length - 1];
  for (let k = 1; k < w.length; k++) best = Math.max(best, w[k] - w[k - 1]);
  return best;
};
// Die Lücke muss für eine Figur bei diesem Abstand von der Glocke reichen: Durchmesser der Figur plus zwei Geschossradien
const BEZUGSABSTAND = 2;
const BREITE_GESCHOSS = (2 * SPIELER_RADIUS + 2 * DATEN.geschossRadius) / BEZUGSABSTAND; // Bogenmaß, das mindestens frei sein muss

// Spielt die Muster einer Phase ab und liefert je Tick die neuen Geschosse der Glocke (nur Ticks mit neuen Geschossen)
function salven(k, ticks) {
  let z = mitLeben(nurGlocke(ohneRuhe(bossKampf(99999)), { abklingzeit: 0, rufIn: 99999 }), lebenInPhase(k));
  const liste = [];
  for (let n = 0; n < ticks; n++) {
    const alt = glocke(z);
    z = Kern.tick(z, [{}]);
    const neu = z.geschosse.filter((s) => s.von === "gegner" && Math.hypot(s.x - alt.x, s.y - alt.y) <= Math.hypot(s.vx, s.vy) * 1.0001 + 1e-9);
    if (neu.length) liste.push({ n, neu, phase: glocke(z).phase });
    z = mitLeben(nurGlocke(z, { rufIn: 99999 }), lebenInPhase(k));
  }
  return liste;
}

test("Wenn im Finale eine Salve fliegt, dann gibt es in ihren Richtungen und in denen der letzten vier Salven eine Lücke, durch die die Figur passt", () => {
  const k = PHASEN.length - 1;
  const liste = salven(k, 60 * 40);
  const f = DATEN.phasen[FINALE].folge.find((x) => x.art === "finale");
  const sechs = liste.filter((e) => e.neu.length >= f.arme);
  assert.ok(sechs.length >= 3 * f.zahl, "viele Salven geprüft: " + sechs.length);
  let kleinsteEinzel = Infinity, kleinsteFenster = Infinity;
  sechs.forEach((e, i) => {
    kleinsteEinzel = Math.min(kleinsteEinzel, groessteLuecke(e.neu));
    // die letzten vier Salven derselben Serie (zwischen zwei Serien liegt eine Pause: dort fliegt zu keiner Zeit ein Geschoss der alten neben dem der neuen Lücke)
    const fenster = [e];
    for (let j = i - 1; j >= Math.max(0, i - 3) && fenster[0].n - sechs[j].n <= f.takt; j--) fenster.unshift(sechs[j]);
    kleinsteFenster = Math.min(kleinsteFenster, groessteLuecke(fenster.flatMap((x) => x.neu)));
  });
  assert.ok(kleinsteEinzel >= BREITE_GESCHOSS, `Einzelsalve: Lücke ${kleinsteEinzel.toFixed(2)} rad, nötig ${BREITE_GESCHOSS.toFixed(2)}`);
  assert.ok(kleinsteFenster >= BREITE_GESCHOSS, `vier Salven zusammen: Lücke ${kleinsteFenster.toFixed(2)} rad, nötig ${BREITE_GESCHOSS.toFixed(2)}`);
  const dicht = Math.max(...sechs.map((e) => e.neu.length));
  assert.ok(dicht >= 20, "und die Salven sind dicht (Bullet-Hell): bis zu " + dicht + " Geschosse auf einmal");
});

test("Wenn die Glocke Ringe mit Lücke wirft, dann fehlen ihnen genau die Geschosse der Lücke, und die Lücke reicht für die Figur", () => {
  const k = PHASEN.findIndex((n) => DATEN.phasen[n].folge.some((f) => f.art === "luecken"));
  const f = DATEN.phasen[PHASEN[k]].folge.find((x) => x.art === "luecken");
  const liste = salven(k, 60 * 60).filter((e) => e.neu.length === f.n - f.luecke);
  assert.ok(liste.length >= f.zahl * 2, "Ringe mit Lücke: " + liste.length);
  for (const e of liste) assert.ok(groessteLuecke(e.neu) >= BREITE_GESCHOSS, "Tick " + e.n + ": Lücke " + groessteLuecke(e.neu).toFixed(2));
});

test("Wenn die Glocke im Finale schießt, dann tragen die Geschosse die Art ihres Musters (fürs Zeichnen), mindestens zwei Arten gleichzeitig", () => {
  const arten = new Set(salven(PHASEN.length - 1, 600).flatMap((e) => e.neu.map((s) => s.muster)));
  assert.ok(arten.size >= 2 && [...arten].every((a) => typeof a === "string"), [...arten].join());
});

test("Wenn die Glocke im Finale kämpft, dann ist der Verlauf deterministisch, JSON-fähig und verändert den alten Zustand nicht", () => {
  const lauf = () => {
    let z = mitLeben(ohneRuhe(bossKampf(99999)), lebenInPhase(PHASEN.length - 1));
    for (let n = 0; n < 700; n++) {
      const alt = JSON.stringify(z);
      const neu = Kern.tick(z, [{ rechts: n % 80 < 40, links: n % 80 >= 40 }]);
      assert.equal(JSON.stringify(z), alt, "Tick " + n + " verändert den alten Zustand");
      z = neu;
    }
    return z;
  };
  const a = lauf();
  assert.deepStrictEqual(a, lauf());
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), a);
  assert.ok(a.geschosse.length > 20, "es fliegt etwas: " + a.geschosse.length);
});

// ---- Kampfdauer ----
test("Wenn eine Figur mit typischer Ausrüstung (Stufe 6-7: Wurf 3, alle 16 Ticks, Schlag 6) die Hälfte ihrer Würfe und Schläge trifft, dann dauert der reine Schaden zwischen 45 und 120 Sekunden", () => {
  const dps = (3 / 16 + 6 / 30) * Kern.TICKS_PRO_SEKUNDE; // Spezifikation der Lehrkraft für "typisch", unabhängig von den Datensätzen gerechnet
  const sekunden = DATEN.leben / (dps * 0.5) + (PHASEN.length - 1) * DATEN.schutzDauer / Kern.TICKS_PRO_SEKUNDE;
  assert.ok(sekunden >= 45 && sekunden <= 120, "Sekunden: " + sekunden.toFixed(0));
});

test("Wenn die voll ausgebaute Figur ohne Pause trifft, dann gilt mindestSekunden aus dem Datensatz (und die Rechnung im Kommentar stimmt)", () => {
  const dauer = DATEN.leben / hoechstwerte().dps;
  assert.ok(dauer >= DATEN.mindestSekunden && dauer < DATEN.mindestSekunden + 1.5, "reiner Schaden: " + dauer.toFixed(1) + " s");
});

test("Wenn die frühen Phasen der Glocke gelesen werden, dann sind die Pausen kurz, die Geschosse nicht langsamer als in der Phase davor, und die Lücke der Ringe ist eng, aber erreichbar", () => {
  const P = PHASEN.map((n) => DATEN.phasen[n]);
  for (let k = 1; k < P.length; k++) {
    assert.ok(P[k].geschossTempo >= P[k - 1].geschossTempo - 0.02, "Geschosse nicht viel langsamer: " + PHASEN[k]);
  }
  assert.ok(P[0].abklingzeit <= 90 && P[1].abklingzeit <= 80 && P[2].abklingzeit <= 85, "Pausen der frühen Phasen");
  const ring = P[2].folge.find((f) => f.art === "luecken");
  assert.ok(ring.luecke <= 7 && ring.luecke >= 4 && ring.luecke < ring.n / 2, "engere, aber erreichbare Lücke: " + ring.luecke);
});
