// #47 Gegenstände mit Gewicht: das Pausenbrot ist selten.
const test = require("node:test");
const assert = require("node:assert/strict");
const Kern = require("../js/kern.js");
const { GEGENSTAENDE } = Kern;
const { zufallsTyp, gegenstaendeImRaum } = Kern;

const alleFrei = Object.keys(GEGENSTAENDE).filter((t) => GEGENSTAENDE[t].gewicht !== 0); // #66: Kiosk-Ware (Gewicht 0) fällt nicht am Boden
// Figur, die alle Gegenstände mit Höchststufe schon voll hat (nur Apfel und Pausenbrot wirken noch).
const ausgereizt = () => {
  const gesammelt = {};
  for (const t of alleFrei) if (GEGENSTAENDE[t].maxStufe !== null) gesammelt[t] = GEGENSTAENDE[t].maxStufe;
  return [{ ...Kern.neuesSpiel(1, { phase: "spiel" }).spieler[0], gesammelt }];
};
const zieh = (n, spieler, frei = alleFrei, stand = 1) => {
  const anzahl = {};
  for (let i = 0; i < n; i++) { const z = zufallsTyp(stand, spieler, frei); stand = z.stand; anzahl[z.typ] = (anzahl[z.typ] || 0) + 1; }
  return anzahl;
};

test("Wenn jeder Gegenstand ein Gewicht hat, dann ist es eine positive Zahl; Apfel 6, Herz 2, Pausenbrot 1", () => {
  for (const t of alleFrei) assert.ok(GEGENSTAENDE[t].gewicht > 0, t);
  assert.equal(GEGENSTAENDE.apfel.gewicht, 6);
  assert.equal(GEGENSTAENDE.herz.gewicht, 2);
  assert.equal(GEGENSTAENDE.pausenbrot.gewicht, 1);
});

test("Wenn alle anderen Gegenstände ausgereizt sind, dann ist höchstens ~15 % der Drops ein Pausenbrot", () => {
  const n = 20000, a = zieh(n, ausgereizt());
  assert.deepEqual(Object.keys(a).sort(), ["apfel", "pausenbrot"]);
  assert.ok(a.pausenbrot / n <= 0.15, `Anteil ${a.pausenbrot / n}`);
  assert.ok(a.pausenbrot > 0, "Pausenbrot fällt noch");
  assert.ok(a.apfel > 4 * a.pausenbrot, "Apfel deutlich häufiger");
});

test("Wenn gezogen wird, dann wirken die Gewichte (Apfel ≈ 3 × Herz bei 6 : 2)", () => {
  const n = 40000, a = zieh(n, [], alleFrei);
  const summe = alleFrei.reduce((s, t) => s + GEGENSTAENDE[t].gewicht, 0);
  for (const t of alleFrei) assert.ok(Math.abs(a[t] / n - GEGENSTAENDE[t].gewicht / summe) < 0.015, `${t}: ${a[t] / n}`);
  assert.ok(a.apfel > 2.5 * a.herz && a.apfel < 3.5 * a.herz);
});

test("Wenn ein Typ gesperrt ist, dann wird er nicht gezogen; ausgereizte Typen auch nicht", () => {
  const a = zieh(3000, ausgereizt(), ["apfel"]);
  assert.deepEqual(Object.keys(a), ["apfel"]);
});

test("Wenn Gegenstände in Räumen liegen ('g'), dann gilt dieselbe Gewichtung", () => {
  const kacheln = ["#".repeat(60), "#" + "g".repeat(58) + "#"];
  let stand = 7, apfel = 0, brot = 0, n = 0;
  for (let r = 0; r < 300; r++) {
    const e = gegenstaendeImRaum(kacheln, stand, ausgereizt(), alleFrei);
    stand = e.stand;
    for (const g of e.gegenstaende) {
      if ((Kern.AKTIVE && Kern.AKTIVE[g.typ]) || Kern.SELTENE[g.typ]) continue; // aktive (#42) und seltene (#40) Gegenstände haben eine eigene, kleine Chance
      n++; if (g.typ === "apfel") apfel++; if (g.typ === "pausenbrot") brot++;
    }
  }
  assert.equal(apfel + brot, n);
  assert.ok(brot / n <= 0.15, `Anteil ${brot / n}`);
  assert.ok(apfel > 4 * brot);
});

test("Wenn mit demselben Stand gezogen wird, dann kommt dasselbe heraus; ein Zufallswurf je Ziehung", () => {
  assert.deepEqual(zufallsTyp(5, [], alleFrei), zufallsTyp(5, [], alleFrei));
  const a = zufallsTyp(5, ausgereizt(), alleFrei), b = zufallsTyp(5, [], alleFrei);
  assert.equal(a.stand, b.stand); // gleich viele Würfe, egal wie viele Typen offen sind
});
