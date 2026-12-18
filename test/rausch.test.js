// #36 Power-Rausch: Drei besiegte Gegner ohne eigenen Treffer geben einen kurzen Rausch mit etwas mehr Schaden.
// Nahtstelle: Kern.neuesSpiel und Kern.tick.
const { test, assert, Kern, ticks, hoechstwerte, DATEN } = require("./hilfen.js");

const RAUM = ["##########", "#........#", "#.S......#", "#........#", "##########"]; // Start (2.5, 2.5)
const R = Kern.RAUSCH;
// Gegner mit 1 Leben dicht vor der Figur (ein Schlag nach rechts trifft alle); ruhe: sie tun nichts, die Figur wird nicht berührt.
const hefte = (n, leben = 1, x = 3.4) => Array.from({ length: n }, (_, id) => ({ id, typ: "vokabelheft", x: x + id * 0.02, y: 2.5, leben, blinken: 0 }));
const lage = (n, figurFelder, extra) => {
  const z = Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel" });
  return { ...z, ruhe: 5000, spieler: [{ ...z.spieler[0], herzen: 9, herzenMax: 9, stufe: 6, ...(figurFelder || {}) }], gegner: hefte(n), ...(extra || {}) };
};
const SCHLAG = [{ schlagen: true, ziel: { x: 9, y: 2.5 } }];

test("Wenn der Datensatz gelesen wird, dann sind es drei Gegner, 5 Sekunden und 1 mehr Schaden, und ein Treffer beendet einen laufenden Rausch nicht", () => {
  assert.equal(R.serie, 3);
  assert.equal(R.dauer, 5 * Kern.TICKS_PRO_SEKUNDE);
  assert.equal(R.schadenPlus, 1);
  assert.equal(R.endetBeiTreffer, false);
});

test("Wenn eine neue Figur beginnt, dann hat sie keine Serie und keinen Rausch", () => {
  const s = Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel", spielerAnzahl: 2 }).spieler;
  assert.deepEqual(s.map((f) => [f.serie, f.rausch]), [[0, 0], [0, 0]]);
});

test("Wenn eine Figur drei Gegner ohne eigenen Treffer besiegt, dann beginnt der Rausch mit der Dauer aus dem Datensatz", () => {
  const z = Kern.tick(lage(3), SCHLAG);
  assert.equal(z.gegner.length, 0);
  assert.equal(z.spieler[0].rausch, R.dauer);
  assert.equal(z.spieler[0].serie, 0, "die Serie ist verbraucht");
});

test("Wenn eine Figur erst zwei Gegner besiegt, dann zählt die Serie 2 und es gibt noch keinen Rausch", () => {
  const z = Kern.tick(lage(2), SCHLAG);
  assert.equal(z.spieler[0].serie, 2);
  assert.equal(z.spieler[0].rausch, 0);
});

test("Wenn die Gegner nacheinander besiegt werden, dann zählt die Serie über mehrere Ticks bis zum Rausch", () => {
  let z = Kern.tick(lage(1), SCHLAG);
  assert.equal(z.spieler[0].serie, 1);
  z = { ...z, gegner: hefte(1), schlag: null, spieler: [{ ...z.spieler[0], abklingzeitSchlag: 0, schlag: null }] };
  z = Kern.tick(z, SCHLAG);
  assert.equal(z.spieler[0].serie, 2);
  z = { ...z, gegner: hefte(1), spieler: [{ ...z.spieler[0], abklingzeitSchlag: 0, schlag: null }] };
  z = Kern.tick(z, SCHLAG);
  assert.equal(z.spieler[0].rausch, R.dauer);
});

test("Wenn die Figur getroffen wird, dann beginnt die Zählung von vorn", () => {
  const z0 = lage(0, { serie: 2 });
  const ber = { ...z0, ruhe: 0, gegner: [{ id: 0, typ: "vokabelheft", x: 2.5, y: 2.5, leben: 99, blinken: 0 }] };
  const z = Kern.tick(ber, [{}]);
  assert.ok(z.spieler[0].herzen < 9, "getroffen");
  assert.equal(z.spieler[0].serie, 0);
});

test("Wenn die Figur im selben Tick Gegner besiegt und getroffen wird, dann zählt der Treffer zuletzt (Serie 0)", () => {
  const z0 = lage(1, { serie: 1 });
  const ber = { ...z0, ruhe: 0, gegner: z0.gegner.concat([{ id: 9, typ: "vokabelheft", x: 2.5, y: 2.5, leben: 99, blinken: 0 }]) };
  const z = Kern.tick(ber, SCHLAG);
  assert.ok(z.spieler[0].herzen < 9);
  assert.equal(z.spieler[0].serie, 0);
  assert.equal(z.spieler[0].rausch, 0);
});

test("Wenn die Figur im Rausch getroffen wird, dann läuft der Rausch weiter (Datensatz), die Serie beginnt von vorn", () => {
  const z0 = lage(0, { rausch: 100, serie: 1 });
  const ber = { ...z0, ruhe: 0, gegner: [{ id: 0, typ: "vokabelheft", x: 2.5, y: 2.5, leben: 99, blinken: 0 }] };
  const z = Kern.tick(ber, [{}]);
  assert.ok(z.spieler[0].herzen < 9);
  assert.equal(z.spieler[0].rausch, 99);
  assert.equal(z.spieler[0].serie, 0);
});

test("Wenn der Rausch läuft, dann zählt er pro Tick herunter und endet nach der Dauer", () => {
  let z = Kern.tick(lage(3), SCHLAG);
  z = ticks(z, [{}], R.dauer - 1);
  assert.equal(z.spieler[0].rausch, 1);
  z = Kern.tick(z, [{}]);
  assert.equal(z.spieler[0].rausch, 0);
  z = Kern.tick(z, [{}]);
  assert.equal(z.spieler[0].rausch, 0);
});

test("Wenn das Spiel in der Pause steht, dann zählt der Rausch nicht herunter", () => {
  const z = Kern.tick({ ...lage(0, { rausch: 50 }), phase: "pause" }, [{}]);
  assert.equal(z.spieler[0].rausch, 50);
});

test("Wenn während des Rausches wieder drei Gegner fallen, dann beginnt die Dauer von vorn (kein Aufstapeln)", () => {
  const z = Kern.tick(lage(3, { rausch: 40 }), SCHLAG);
  assert.equal(z.spieler[0].rausch, R.dauer);
});

test("Wenn die Figur im Rausch schlägt, dann macht der Schlag schlagSchaden + schadenPlus, sonst schlagSchaden", () => {
  const leben = (figur) => 10 - Kern.tick(lage(1, figur, { gegner: hefte(1, 10) }), SCHLAG).gegner[0].leben;
  const s = Kern.neuesSpiel(1, { raum: RAUM }).spieler[0];
  assert.equal(leben({}), s.schlagSchaden);
  assert.equal(leben({ rausch: 10 }), s.schlagSchaden + R.schadenPlus);
});

test("Wenn die Figur im Rausch wirft, dann hat das Geschoss wurfSchaden + schadenPlus, sonst wurfSchaden", () => {
  const wurf = [{ werfen: true, ziel: { x: 9, y: 2.5 } }];
  const schaden = (figur) => Kern.tick(lage(0, figur), wurf).geschosse[0].schaden;
  const s = Kern.neuesSpiel(1, { raum: RAUM }).spieler[0];
  assert.equal(schaden({}), s.wurfSchaden);
  assert.equal(schaden({ rausch: 10 }), s.wurfSchaden + R.schadenPlus);
});

test("Wenn zwei Figuren spielen, dann zählt jede für sich: wer die Gegner besiegt, bekommt Serie und Rausch", () => {
  const z0 = Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel", spielerAnzahl: 2 });
  const sp = z0.spieler.map((s, k) => ({ ...s, herzen: 9, herzenMax: 9, x: k === 0 ? 2.5 : 7.5, y: 2.5 }));
  const z = { ...z0, ruhe: 5000, spieler: sp, gegner: hefte(3) };
  const n = Kern.tick(z, [{ schlagen: true, ziel: { x: 9, y: 2.5 } }, {}]);
  assert.deepEqual(n.spieler.map((s) => s.rausch), [R.dauer, 0]);
  assert.deepEqual(n.spieler.map((s) => s.serie), [0, 0]);
  const m = Kern.tick({ ...z, gegner: hefte(2) }, [{ schlagen: true, ziel: { x: 9, y: 2.5 } }, {}]);
  assert.deepEqual(m.spieler.map((s) => s.serie), [2, 0]);
});

test("Wenn ein Wurf den Gegner besiegt, dann zählt der Sieg für die Figur, die geworfen hat", () => {
  const z0 = Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel", spielerAnzahl: 2 });
  const sp = z0.spieler.map((s, k) => ({ ...s, herzen: 9, herzenMax: 9, x: 2.5, y: k === 0 ? 1.5 : 2.5 }));
  let z = { ...z0, ruhe: 5000, spieler: sp, gegner: [{ id: 0, typ: "vokabelheft", x: 6.5, y: 2.5, leben: 1, blinken: 0 }] };
  z = Kern.tick(z, [{}, { werfen: true, ziel: { x: 6.5, y: 2.5 } }]);
  z = ticks(z, [{}, {}], 40);
  assert.equal(z.gegner.length, 0);
  assert.deepEqual(z.spieler.map((s) => s.serie), [0, 1]);
});

test("Wenn derselbe Ablauf zweimal gespielt wird, dann entsteht derselbe Zustand (Gleichlauf)", () => {
  const lauf = () => { let z = lage(3); for (let n = 0; n < 200; n++) z = Kern.tick(z, n === 0 ? SCHLAG : [{ rechts: n % 7 === 0 }]); return JSON.stringify(z); };
  assert.equal(lauf(), lauf());
});

test("Wenn der Rausch beginnt, dann erscheint eine Meldung", () => {
  const z = Kern.tick(lage(3), SCHLAG);
  assert.match(z.meldung.text, /Rausch/);
});

test("Wenn die Figur im Rausch ist und der Raum wechselt, dann bleibt der Rausch (er gehört zur Figur)", () => {
  const z = Kern.neuesSpiel(1, { stockwerk: Kern.MINI_STOCKWERK, phase: "spiel" });
  const f = { ...z.spieler[0], rausch: 77, serie: 2 };
  const n = Kern.neuesSpiel(2, { spieler: [f], phase: "spiel" });
  assert.deepEqual([n.spieler[0].rausch, n.spieler[0].serie], [77, 2]);
});

test("Wenn die voll ausgebaute Figur den ganzen Kampf im Rausch wäre, dann sinkt die Mindestdauer der Glocke auf höchstens 15 % unter mindestSekunden (Obergrenze; der Rausch dauert nur 5 s)", () => {
  const h = hoechstwerte();
  const dps = (h.wurfSchaden + R.schadenPlus) / h.abklingWurf * Kern.TICKS_PRO_SEKUNDE + (h.schlagSchaden + R.schadenPlus) / 30 * Kern.TICKS_PRO_SEKUNDE;
  const dauer = DATEN.leben / dps;
  assert.ok(dauer >= 0.8 * DATEN.mindestSekunden, "volle Dauer im Rausch: " + dauer.toFixed(1) + " s, mindestSekunden " + DATEN.mindestSekunden);
});
