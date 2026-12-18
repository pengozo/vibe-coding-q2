// #28 Leitungsformat des Online-Koops: Kodierung der Eingaben, Gültigkeit, Prüfsumme. (Ablauf mit Vorhersage: test/online.test.mjs)
const test = require("node:test");
const assert = require("node:assert/strict");
const Kern = require("../js/kern.js");
const G = require("../js/gleichschritt.js");

function mulberry(a) { return function () { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const kopie = (o) => JSON.parse(JSON.stringify(o));

// ===== Kodierung =====

test("Wenn eine Eingabe kodiert und dekodiert wird, dann kommt dieselbe gerasterte Eingabe heraus", () => {
  const roh = { rechts: true, werfen: true, wahl: 2, ziel: { x: 7.123456, y: 3.999 } };
  const e = G.dekodiere(G.kodiere(roh));
  assert.deepEqual(e, { oben: false, unten: false, links: false, rechts: true, werfen: true, schlagen: false, bestaetigen: false, aktiv: false, rolle: false, notfall: false, ziel: { x: 1824 / 256, y: 1024 / 256 }, wahl: 2, pause: false });
  assert.deepEqual(G.kodiere(e), G.kodiere(roh), "noch einmal kodiert: dieselben Zahlen");
});

test("Wenn kodiert wird, dann besteht die Nachricht nur aus ganzen Zahlen und ist kurz", () => {
  const n = G.kodiere({ oben: true, links: true, schlagen: true, bestaetigen: true, ziel: { x: 19.99, y: 11.5 }, wahl: 0 });
  assert.ok(n.every(Number.isInteger));
  assert.ok(JSON.stringify(n).length <= 22);
});

test("Wenn die Eingabe kein Ziel und keine Wahl hat, dann hat die dekodierte Eingabe ziel null und kein wahl", () => {
  const e = G.dekodiere(G.kodiere({ links: true }));
  assert.equal(e.ziel, null);
  assert.equal("wahl" in e, false);
  assert.equal(e.links, true);
  assert.equal(G.dekodiere(G.kodiere(undefined)).ziel, null);
});

test("Wenn jede Taste, jede Wahl und viele Ziele durchlaufen, dann ist dekodiere nach kodiere stabil", () => {
  const z = mulberry(5);
  for (let k = 0; k < 500; k++) {
    const e = { oben: z() < 0.5, unten: z() < 0.5, links: z() < 0.5, rechts: z() < 0.5, werfen: z() < 0.5, schlagen: z() < 0.5, bestaetigen: z() < 0.5, ziel: z() < 0.8 ? { x: z() * 30 - 5, y: z() * 20 - 5 } : null };
    if (z() < 0.5) e.wahl = Math.floor(z() * 3);
    const nachricht = G.kodiere(e), zurueck = G.dekodiere(nachricht);
    assert.deepEqual(G.kodiere(zurueck), nachricht);
    if (e.ziel) assert.ok(Math.abs(zurueck.ziel.x - e.ziel.x) <= 1 / 512 + 1e-12 && Math.abs(zurueck.ziel.y - e.ziel.y) <= 1 / 512 + 1e-12);
    assert.equal(Number.isInteger(zurueck.ziel && zurueck.ziel.x * 256), e.ziel ? true : false);
  }
});

const start2 = (seed = 1) => Kern.neuesSpiel(seed, { phase: "spiel", spielerAnzahl: 2 });

test("Wenn ein Zustand beim einen Teilnehmer um ein Bit abweicht, dann zeigt sich das in der Prüfsumme (Messlatte für #21)", () => {
  const z = start2(1);
  const anders = { ...z, spieler: z.spieler.map((s, k) => (k === 0 ? { ...s, x: s.x + 1e-12 } : s)) };
  assert.notEqual(G.pruefsumme(z), G.pruefsumme(anders));
  assert.equal(G.pruefsumme(z), G.pruefsumme(kopie(z)));
});

test("Wenn beliebige, auch unsinnige Eingaben kodiert werden, dann ist der Zug gültig und der Kern spielt ihn", () => {
  const seltsam = [
    { wahl: 4 }, { wahl: 3 }, { wahl: -1 }, { wahl: 2.5 }, { wahl: 1e300 }, { wahl: "1" }, { wahl: NaN },
    { ziel: { x: 5, y: -0.5 } }, { ziel: { x: -3, y: -1e9 } }, { ziel: { x: 1e12, y: -1e12 } }, { ziel: { x: Infinity, y: 1 } }, { ziel: { x: NaN, y: 1 } },
    { ziel: { x: "7", y: 2 } }, { ziel: { x: -1e-9, y: -1e-9 } }, { ziel: {} }, { ziel: 5 }, null, undefined, 7, "text",
    { oben: 1, unten: "ja", links: {}, rechts: [], werfen: 7, schlagen: -1, bestaetigen: "x" },
  ];
  for (const e of seltsam) {
    const zug = G.kodiere(e);
    assert.equal(G.zugGueltig(zug), true, "gültig: " + JSON.stringify(e));
    const ein = G.dekodiere(zug);
    assert.ok(ein.wahl === undefined || (ein.wahl >= 0 && ein.wahl < 3), "wahl im Bereich der Karten");
    assert.equal(Kern.tick(start2(), [ein, G.dekodiere(G.NEUTRAL)]).tick, 1, "der Schritt läuft: " + JSON.stringify(e));
  }
  assert.equal(G.dekodiere(G.kodiere({ wahl: 4 })).wahl, undefined, "wahl 4 gibt es nicht (drei Karten)");
  assert.equal(G.dekodiere(G.kodiere({ wahl: 2 })).wahl, 2);
  assert.equal(G.dekodiere(G.kodiere({ ziel: { x: 3, y: -0.5 } })).ziel.y, -0.5, "ein Ziel über dem Raum ist gültig");
  assert.ok(Object.is(G.dekodiere(G.kodiere({ ziel: { x: -1e-9, y: 1e-9 } })).ziel.x, 0), "kein -0");
});

test("Wenn ein Zug von der Leitung kommt, dann gilt er nur mit vier ganzen Zahlen in den Grenzen des Formats", () => {
  assert.equal(G.WAHLEN, Kern.AUSWAHL_ANZAHL);
  for (const zug of [[0, 0, 0, 0], [2047, G.WAHLEN, 32767, -32768], G.NEUTRAL]) assert.equal(G.zugGueltig(zug), true, JSON.stringify(zug));
  for (const zug of [[2048, 0, 0, 0], [-1, 0, 0, 0], [0, G.WAHLEN + 1, 0, 0], [0, 0, 32768, 0], [0, 0, 0, -32769], [0, 0, 0.5, 0], [0, 0, 0], [0, 0, 0, 0, 0], ["0", 0, 0, 0], null, "text", { 0: 0, length: 4 }])
    assert.equal(G.zugGueltig(zug), false, JSON.stringify(zug));
});

test("Wenn das Ziel kein Zahlenpaar ist (Text, fehlende Teile), dann geht kein Ziel auf die Leitung", () => {
  for (const ziel of [{ x: "7", y: 2 }, { x: 7, y: "2" }, { x: 7 }, { y: 2 }, "7,2", [7, 2], true]) assert.equal(G.dekodiere(G.kodiere({ ziel })).ziel, null, JSON.stringify(ziel));
  assert.deepEqual(G.dekodiere(G.kodiere({ ziel: { x: 7, y: 2 } })).ziel, { x: 7, y: 2 });
});
