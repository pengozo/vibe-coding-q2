// #45 Münzen statt Gegenstands-Drops, dafür Schulkiosk.
// Nahtstelle: Kern.neuesSpiel und Kern.tick (Datensatz: Kern.KIOSK), dazu Kern.kioskWaren für die Auswahl der Waren.
const { test, assert, Kern, SEEDS, stockwerk, besiegen, mitZehnLeben, auf } = require("./hilfen.js");
const Ton = require("../js/ton.js");

const K = Kern.KIOSK;
const ENTFERNT = "vkwaefuMgo"; // Zeichen von Gegnern, Gegenständen und Tischen

function erreichbar(st) {
  const schon = new Set([0]);
  const schlange = [0];
  const delta = { N: [0, -1], S: [0, 1], W: [-1, 0], O: [1, 0] };
  for (let n = 0; n < schlange.length; n++) {
    const r = st.raeume[schlange[n]];
    for (const seite of Kern.tuerSeiten(r.kacheln)) {
      const nb = st.raeume.findIndex((q) => q.gitter.x === r.gitter.x + delta[seite][0] && q.gitter.y === r.gitter.y + delta[seite][1]);
      if (nb >= 0 && !schon.has(nb)) { schon.add(nb); schlange.push(nb); }
    }
  }
  return schon;
}

test("Wenn ein Stockwerk erzeugt wird, dann gibt es genau einen Kiosk: erreichbar, nicht Start, Treppe, Ausgang oder Schatzraum, ohne Gegner, mit 3 oder 4 Warenplätzen", () => {
  const anzahlen = new Set();
  for (const schule of [0, 1]) {
    for (const ebene of [2, 1, 0]) {
      for (const seed of SEEDS.slice(0, 40)) {
        const z = Kern.neuesSpiel(seed, { phase: "spiel", schule, ebene });
        const st = z.stockwerk;
        const nummern = st.raeume.map((r, n) => (r.typ === "kiosk" ? n : -1)).filter((n) => n >= 0);
        assert.equal(nummern.length, 1, `Seed ${seed}`);
        const r = st.raeume[nummern[0]];
        const text = r.kacheln.join("");
        assert.notEqual(nummern[0], st.aktuell, "nicht der Startraum");
        assert.equal(st.raeume.filter((q) => q.typ === "schatz").length, 1);
        assert.ok(!st.raeume.some((q) => q.typ === "schatz" && q === r), "nicht der Schatzraum");
        for (const c of "StXBP") assert.ok(!text.includes(c), "nicht Start, Treppe, Ausgang, Boss, Podest: " + c);
        for (const c of ENTFERNT) assert.ok(!text.includes(c), "leer von " + c);
        const waren = text.split("W").length - 1;
        assert.ok(waren === 3 || waren === 4, "Warenplätze: " + waren);
        anzahlen.add(waren);
        assert.ok(erreichbar(st).has(nummern[0]), "erreichbar");
        for (const q of st.raeume) if (q !== r) assert.ok(!q.kacheln.join("").includes("W"));
      }
    }
  }
  assert.deepEqual([...anzahlen].sort(), [3, 4]);
});

// ----- Drops -----
const heftDa = (z, felder) => ({ ...z, gegner: [{ ...z.gegner[0], leben: 1, ...felder }] });
const SCHLAG = [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }];
const faelle = (n, felder, typ) => {
  let drops = 0, wert = 0;
  const arten = {};
  for (let seed = 1; seed <= n; seed++) {
    const z = heftDa(mitZehnLeben(3.5, 2.5), felder);
    z.gegner[0].typ = typ || "vokabelheft";
    // nur was am Ort des Gegners liegt (die Beute der Endgegner #52 liegt verstreut daneben, test/beute.test.js)
    for (const g of Kern.tick({ ...z, zufall: seed * 104729 }, SCHLAG).gegenstaende.filter((d) => Math.hypot(d.x - z.gegner[0].x, d.y - z.gegner[0].y) < 0.5)) { drops++; wert += g.wert || 0; arten[g.typ] = (arten[g.typ] || 0) + 1; }
  }
  return { drops, wert, arten };
};

test("Wenn ein Gegner besiegt wird, dann fällt mit der Chance im Datensatz eine Münze mit Wert, kein gewöhnlicher Gegenstand", () => {
  const { drops, arten } = faelle(2000, {});
  assert.ok(Math.abs(drops / 2000 - K.muenzen.normal.chance) < 0.06, `${drops / 2000}`);
  assert.ok(arten.muenze > 0.9 * drops, JSON.stringify(arten));
  for (const t of Object.keys(arten)) assert.ok(["muenze", "apfel"].includes(t) || Kern.AKTIVE[t] || Kern.SELTENE[t], t);
});

test("Wenn ein verstärkter Gegner oder der Endgegner besiegt wird, dann fällt mehr (öfter und mehr Wert)", () => {
  const normal = faelle(1000, {}), elite = faelle(1000, { elite: true }), klein = faelle(1000, { klein: true });
  const glocke = faelle(300, {}, "schulglocke");
  assert.ok(elite.drops > normal.drops && elite.wert > 1.5 * normal.wert, `${elite.wert} gegen ${normal.wert}`);
  assert.ok(klein.drops < normal.drops, "abgespaltene Hefte lassen weniger fallen");
  assert.equal(glocke.drops, 300, "Endgegner lässt immer etwas fallen");
  assert.ok(glocke.wert / 300 >= 5, "und viel");
});

test("Wenn viele Gegner besiegt werden, dann fällt ein Herz sehr selten (Apfel) und die seltenen Fundstücke bleiben als Ausnahme", () => {
  let apfel = 0, selten = 0, alle = 0;
  for (let seed = 1; seed <= 6000; seed++) {
    const z = heftDa(mitZehnLeben(3.5, 2.5));
    for (const g of Kern.tick({ ...z, zufall: seed * 7919 }, SCHLAG).gegenstaende) { alle++; if (g.typ === "apfel") apfel++; if (Kern.SELTENE[g.typ]) selten++; }
  }
  assert.ok(apfel > 0 && apfel / 6000 < 0.05, `Äpfel ${apfel}`);
  assert.ok(selten >= 1 && selten / alle < 0.02, `seltene ${selten} von ${alle}`);
});

// ----- Münzen aufheben -----
const muenzeAuf = (wert, felder) => { const z = auf("muenze", felder); z.gegenstaende[0].wert = wert; return z; };

test("Wenn eine Figur eine Münze berührt, dann steigt ihr Münzstand um den Wert und die Münze liegt nicht mehr da", () => {
  const z = Kern.tick(muenzeAuf(3), [{}]);
  assert.equal(z.spieler[0].muenzen, 3);
  assert.equal(z.gegenstaende.length, 0);
  assert.equal(Kern.tick(muenzeAuf(2, { muenzen: 5 }), [{}]).spieler[0].muenzen, 7);
});

test("Wenn zwei Figuren spielen, dann bekommt nur die Münzen, die sie berührt; jede hat ihren eigenen Stand", () => {
  const z = Kern.neuesSpiel(1, { raum: ["##########", "#........#", "#.S......#", "#........#", "##########"], phase: "spiel", spielerAnzahl: 2 });
  const f = z.spieler.map((s, k) => ({ ...s, x: 2.5 + 4 * k, y: 2.5, muenzen: 4 * k }));
  const neu = Kern.tick({ ...z, spieler: f, gegenstaende: [{ id: 0, typ: "muenze", wert: 2, x: 6.5, y: 2.5 }], naechsteGegenstandId: 1 }, [{}, {}]);
  assert.deepEqual(neu.spieler.map((s) => s.muenzen || 0), [0, 6]);
});

test("Wenn ein neuer Run beginnt, dann ist der Münzstand weg (kein Speichern zwischen Runs)", () => {
  const z = Kern.neuesSpiel(1, { phase: "spiel" });
  assert.ok(!z.spieler[0].muenzen);
  const tot = { ...muenzeAuf(3), phase: "vorbei", sperre: 0 };
  const reich = Kern.tick({ ...Kern.tick(tot, [{}]), phase: "vorbei", sperre: 0 }, [{ bestaetigen: true }]);
  assert.equal(reich.phase, "spiel");
  assert.ok(!reich.spieler[0].muenzen);
});

test("Wenn die Figur das Stockwerk wechselt, dann nimmt sie ihre Münzen mit", () => {
  const z = Kern.neuesSpiel(5, { raum: ["##########", "#S......t#", "##########"], phase: "spiel", ebene: 1 });
  let s = { ...z, spieler: [{ ...z.spieler[0], muenzen: 7, x: 8.5, y: 1.5 }] };
  for (let n = 0; n < 5 && s.ebene === 1; n++) s = Kern.tick(s, [{}]);
  assert.equal(s.ebene, 0);
  assert.equal(s.spieler[0].muenzen, 7);
});

// ----- Magnet -----
test("Wenn die Figur einen Magneten hat, dann zieht er Münzen an, aber keine Waren im Kiosk", () => {
  const z = auf("muenze", { magnet: 3 });
  const vorher = { ...z, gegenstaende: [{ id: 0, typ: "muenze", wert: 1, x: 3.5, y: 1.5 }] };
  const nach = Kern.tick(vorher, [{}]);
  assert.ok(nach.gegenstaende[0].x < 3.5, "Münze rutscht zur Figur");
  const ware = Kern.tick({ ...z, gegenstaende: [{ id: 0, typ: "turnschuh", x: 3.5, y: 1.5, preis: 5 }] }, [{}]);
  assert.equal(ware.gegenstaende[0].x, 3.5);
});

// ----- Kiosk -----
const A = ["##########", "#........#", "#.S......T", "#........#", "##########"];
const B = ["##########", "#........#", "T.W.W.W..#", "#........#", "##########"];
const kioskEtage = (opt = {}) => Kern.neuesSpiel(1, { phase: "spiel", stockwerk: stockwerk(A, B).map((r, n) => (n === 1 ? { ...r, typ: "kiosk" } : r)), ...opt });
const hinein = (z) => { for (let n = 0; n < 200 && z.stockwerk.aktuell === 0; n++) z = Kern.tick(z, [{ rechts: true }]); return z; };
const mitFigur = (z, felder) => ({ ...z, spieler: [{ ...z.spieler[0], ...felder }] });

test("Wenn die Figur den Kiosk betritt, dann liegen dort Waren mit Preis aus dem Datensatz (Apfel zuerst), und keine Gegner", () => {
  const z = hinein(kioskEtage());
  assert.equal(z.stockwerk.aktuell, 1);
  assert.equal(z.gegner.length, 0);
  assert.equal(z.gegenstaende.length, 3);
  assert.deepEqual(z.gegenstaende.map((d) => [d.x, d.y]), [[2.5, 2.5], [4.5, 2.5], [6.5, 2.5]]);
  assert.equal(z.gegenstaende[0].typ, "apfel");
  for (const d of z.gegenstaende) {
    assert.ok(K.sortiment[d.typ], d.typ);
    assert.equal(d.preis, K.sortiment[d.typ].preis);
  }
  assert.deepEqual(z.gegenstaende.map((d) => d.typ).slice(0, 2), ["apfel", "apfel"], "zwei Heilwaren (Pausenbrot ist noch gesperrt)");
});

test("Wenn der Kiosk in Schule 2 steht, dann sind die Preise höher und es gibt stärkere Waren", () => {
  const eins = Kern.kioskWaren(3, [], [], 0, 4), zwei = Kern.kioskWaren(3, [], [], 1, 4);
  assert.ok(eins.every((w) => w.typ !== "schulranzen"));
  assert.ok(zwei.find((w) => w.typ === "apfel").preis > eins.find((w) => w.typ === "apfel").preis);
  const typen = new Set();
  for (let seed = 1; seed <= 200; seed++) for (const w of Kern.kioskWaren(seed, [], ["schulranzen"], 1, 4)) typen.add(w.typ);
  assert.ok(typen.has("schulranzen"));
  assert.ok(!typen.has("pausenbrot"), "gesperrt, solange nicht freigeschaltet");
});

test("Wenn die Figur eine Ware berührt und genug Münzen hat, dann wird sie gekauft: Münzen weg, Wirkung wie beim Aufheben", () => {
  let z = mitFigur(hinein(kioskEtage()), { herzen: 1, herzenMax: 3, muenzen: 10 });
  const ware = z.gegenstaende[0];
  z = mitFigur(z, { x: ware.x, y: ware.y });
  z = Kern.tick(z, [{}]);
  assert.equal(z.spieler[0].muenzen, 10 - ware.preis);
  assert.equal(z.spieler[0].herzen, 2, "Apfel heilt ein Herz");
  assert.ok(!z.gegenstaende.some((d) => d.id === ware.id), "Ware ist weg");
  assert.equal(z.gegenstaende.length, 2);
});

test("Wenn das Geld nicht reicht, dann passiert nichts außer dem roten Blinken des Preises (es hört wieder auf)", () => {
  let z = mitFigur(hinein(kioskEtage()), { herzen: 1, herzenMax: 3, muenzen: 1 });
  const ware = z.gegenstaende[0];
  z = Kern.tick(mitFigur(z, { x: ware.x, y: ware.y }), [{}]);
  assert.equal(z.spieler[0].muenzen, 1);
  assert.equal(z.spieler[0].herzen, 1);
  assert.equal(z.gegenstaende.length, 3);
  assert.equal(z.gegenstaende.find((d) => d.id === ware.id).blinkt, K.blinkDauer);
  z = mitFigur(z, { x: 8.5, y: 1.5 });
  for (let n = 0; n < K.blinkDauer + 1; n++) z = Kern.tick(z, [{}]);
  assert.ok(!(z.gegenstaende.find((d) => d.id === ware.id).blinkt > 0));
});

test("Wenn eine Ware nicht wirken würde (volle Herzen beim Apfel), dann wird sie nicht gekauft und kein Geld abgezogen", () => {
  let z = mitFigur(hinein(kioskEtage()), { herzen: 3, herzenMax: 3, muenzen: 10 });
  const ware = z.gegenstaende[0];
  z = Kern.tick(mitFigur(z, { x: ware.x, y: ware.y }), [{}]);
  assert.equal(z.spieler[0].muenzen, 10);
  assert.equal(z.gegenstaende.length, 3);
});

test("Wenn zwei Figuren im Kiosk stehen, dann zahlt die, die die Ware berührt, aus ihrem eigenen Stand", () => {
  let z = hinein(kioskEtage({ spielerAnzahl: 2 }));
  const ware = z.gegenstaende[0];
  z = { ...z, spieler: z.spieler.map((s, k) => ({ ...s, herzen: 1, herzenMax: 3, muenzen: k === 1 ? 9 : 0, x: k === 1 ? ware.x : 8.5, y: k === 1 ? ware.y : 1.5 })) };
  z = Kern.tick(z, [{}, {}]);
  assert.deepEqual(z.spieler.map((s) => s.muenzen), [0, 9 - ware.preis]);
  assert.deepEqual(z.spieler.map((s) => s.herzen), [1, 2]);
});

test("Wenn getickt wird, dann bleibt der alte Zustand unverändert und das Ergebnis ist gleich (deterministisch)", () => {
  const z = mitFigur(hinein(kioskEtage()), { herzen: 1, herzenMax: 3, muenzen: 1 });
  const ware = z.gegenstaende[0];
  const s = mitFigur(z, { x: ware.x, y: ware.y });
  const vorher = JSON.stringify(s);
  const a = Kern.tick(s, [{}]);
  assert.equal(JSON.stringify(s), vorher);
  assert.equal(JSON.stringify(Kern.tick(s, [{}])), JSON.stringify(a));
});

// ----- Ton -----
test("Wenn eine Münze aufgehoben oder gekauft wird, dann spielt der Münz- beziehungsweise Kauf-Ton (und die Münze zählt nicht als Gegenstand)", () => {
  const z = muenzeAuf(1);
  assert.deepEqual(Ton.ereignisse(z, Kern.tick(z, [{}])), ["muenze"]);
  let k = mitFigur(hinein(kioskEtage()), { herzen: 1, herzenMax: 3, muenzen: 10 });
  const ware = k.gegenstaende[0];
  k = mitFigur(k, { x: ware.x, y: ware.y });
  assert.deepEqual(Ton.ereignisse(k, Kern.tick(k, [{}])), ["gegenstand", "kauf"]);
});
