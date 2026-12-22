// Textpassen: Umbruch und Einpassen (reine Funktionen, Messfunktion wird übergeben).
const test = require("node:test");
const assert = require("node:assert/strict");
const Kern = require("../js/kern.js");
const Textpassen = require("../js/textpassen.js");

// Vorsichtige Messung: breiter als echte Schrift (normal 0,6 em je Zeichen, fett 0,66 em)
const messen = (t, px, fett) => t.length * px * (fett ? 0.66 : 0.6);

test("Wenn ein Wort breiter als die Zeile ist, dann wird es hart getrennt und keine Zeile ragt hinaus", () => {
  const z = Textpassen.umbrechen("Donaudampfschifffahrtsgesellschaft", 100, messen, 10, false);
  assert.ok(z.length > 1);
  z.forEach((l) => assert.ok(messen(l, 10, false) <= 100, l));
  assert.equal(z.join("").replace(/-/g, ""), "Donaudampfschifffahrtsgesellschaft");
});

test("Wenn ein Text lang ist, dann wird er auf mehrere Zeilen umbrochen, ohne Wörter zu verlieren", () => {
  const t = "Rolle durch ein gegnerisches Geschoss lädt den aktiven Gegenstand um 1 auf";
  const z = Textpassen.umbrechen(t, 260, messen, 22, false);
  assert.ok(z.length >= 2);
  assert.equal(z.join(" "), t);
});

test("Wenn ein Level-up-Text in eine Karte gesetzt wird, dann ragt keine Zeile über die Innenbreite und die Zeilen passen in die Höhe", () => {
  const K = Textpassen.KARTE, inn = K.b - 2 * K.innen;
  let n = 0;
  for (const [typ, d] of Object.entries(Kern.FAEHIGKEITEN)) {
    const name = Textpassen.einpassen(d.name, { breite: inn, hoehe: K.nameH, max: 30, min: 16, fett: true, messen });
    const text = Textpassen.einpassen(d.beschreibung, { breite: inn, hoehe: K.textH, max: 22, min: 14, messen });
    for (const [was, r, fett] of [["Name", name, true], ["Beschreibung", text, false]]) {
      assert.ok(r.passt, typ + " " + was + " passt nicht");
      assert.ok(r.px >= 14);
      r.zeilen.forEach((z) => assert.ok(messen(z, r.px, fett) <= inn, typ + ": " + z));
    }
    assert.ok(name.zeilen.length * name.zeilenHoehe <= K.nameH);
    assert.ok(text.zeilen.length * text.zeilenHoehe <= K.textH);
    // lesbar: die Beschreibung bleibt ohne Verkleinerung unter 3 Zeilen oder wird höchstens bis 16 px kleiner
    assert.ok(text.px >= 16, typ + " Beschreibung zu klein: " + text.px);
    n++;
  }
  assert.ok(n >= 17); // 17 Karten (#80: der Löschpapier-Flieger ist entfernt)
});

test("Wenn die Karten gezeichnet werden, dann liegen Beschreibung, Stufe und Taste innerhalb der Karte", () => {
  const K = Textpassen.KARTE;
  assert.ok(K.textY + K.textH <= K.stufeY - 10);
  assert.ok(K.stufeY + 12 <= K.tasteY - 18);
  assert.ok(K.tasteY + 18 <= K.h);
});

const tabellen = ["GEGENSTAENDE", "AKTIVE", "SELTENE", "SCHAETZE"];

test("Wenn es einen Gegenstand irgendeiner Art gibt, dann hat er Name und Wirkung (nichts undefined)", () => {
  for (const t of tabellen) for (const typ of Object.keys(Kern[t])) {
    const i = Textpassen.gegenstandInfo(Kern, typ);
    assert.ok(i && typeof i.name === "string" && i.name && typeof i.text === "string" && i.text && !/undefined/.test(i.name + i.text), typ);
  }
  assert.equal(Textpassen.gegenstandInfo(Kern, "muenze"), null);
});

test("Wenn eine Figur nah an einer Ware steht, dann ist genau die nächste nah; Münzen und weit Entfernte nicht", () => {
  const f = { x: 5, y: 5, herzen: 3 };
  const w = (typ, x, y) => ({ id: typ, typ, x, y });
  const liste = [w("apfel", 5.8, 5), w("herz", 6.2, 5), w("muenze", 5.1, 5), w("pausenbrot", 9, 9)];
  assert.deepEqual(Textpassen.naheGegenstaende(Kern, liste, [f]).map((d) => d.typ), ["apfel"]);
  assert.deepEqual(Textpassen.naheGegenstaende(Kern, liste, [{ ...f, x: 9, y: 8.5 }]).map((d) => d.typ), ["pausenbrot"]);
  assert.deepEqual(Textpassen.naheGegenstaende(Kern, liste, [{ ...f, herzen: 0 }]), []);
  assert.deepEqual(Textpassen.naheGegenstaende(Kern, [w("muenze", 5, 5)], [f]), []);
});

test("Wenn die Infobox für einen Gegenstand gesetzt wird, dann passt jeder Text in die Box und die Box bleibt im Spielfeld", () => {
  const feld = { links: 8, rechts: 1000, oben: 64, unten: 600 };
  const inn = Textpassen.INFO.breite - 2 * Textpassen.INFO.innen;
  for (const t of tabellen) for (const typ of Object.keys(Kern[t])) {
    const box = Textpassen.infoBox(Textpassen.gegenstandInfo(Kern, typ), 12, messen);
    assert.ok(box.name.passt && box.text.passt, typ);
    [box.name, box.text].forEach((r, k) => r.zeilen.forEach((z) => assert.ok(messen(z, r.px, k === 0) <= inn, typ + ": " + z)));
    for (const [ax, ay] of [[0, 0], [1000, 600], [500, 100], [500, 590], [20, 300]]) {
      const p = Textpassen.infoPlatz(box, ax, ay, feld);
      assert.ok(p.x >= feld.links && p.x + box.b <= feld.rechts && p.y + box.h <= feld.unten, typ + " " + ax + "," + ay);
    }
  }
});
