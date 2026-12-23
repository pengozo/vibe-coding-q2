// Eigene Porträts, Musik und Ereignistöne (#112). Akzeptanzkriterien als „Wenn …, dann …“.
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const Kern = require("../js/kern.js"), Musik = require("../js/musik.js"), Ton = require("../js/ton.js"), Bilder = require("../js/bilder.js");
const da = (p) => fs.existsSync(path.join(__dirname, "..", p));

test("Wenn der Funktionator kämpft oder man im Mathe-Finale unterwegs ist, dann spielt das eigene Stück", () => {
  const z = Kern.neuesSpiel(1, { phase: "spiel", schule: 3 });
  assert.equal(Musik.stueckFuer({ ...z, ruhe: 0, gegner: [] }), "mathe_finale");
  assert.equal(Musik.stueckFuer({ ...z, ruhe: 0, gegner: [{ typ: "funktionator", leben: 9 }] }), "boss_funktionator");
});

test("Wenn ein Musikstück oder Ton in der Liste steht, dann gibt es die Datei", () => {
  for (const n of Musik.STUECKE) assert.ok(da("ton/musik/" + n + ".mp3"), n);
  for (const n of Ton.TOENE) assert.ok(da("ton/" + n + ".mp3"), n);
});

test("Wenn ein Raumereignis beginnt, dann spielt genau sein eigener Ton, und danach nicht noch einmal", () => {
  const z = Kern.neuesSpiel(1, { phase: "spiel" });
  for (const art of Object.keys(Kern.EREIGNISSE)) {
    const wartet = { ...z, ereignis: { art, stufe: "wartet", seit: 0 } }, laeuft = { ...z, ereignis: { art, stufe: "laeuft", seit: 0 } };
    assert.deepEqual(Ton.ereignisse(wartet, laeuft), ["ereignis_" + art]);
    assert.deepEqual(Ton.ereignisse(laeuft, { ...laeuft, ereignis: { art, stufe: "laeuft", seit: 1 } }), []);
  }
});

test("Wenn ein Endgegner auftritt, dann gibt es sein Porträt", () => {
  const pfade = Bilder.uebersicht().map((b) => b.pfad);
  for (const typ of Object.keys(Kern.GEGNERTYPEN).filter((t) => Kern.GEGNERTYPEN[t].endgegner)) {
    for (const pfad of [...(Kern.GEGNERTYPEN[typ].dunkel ? [] : ["boss/portraet-" + typ + ".png"]), "dunkel/portraet-" + typ + ".png"]) { // #113: jeder hat auch ein verfallenes
      assert.ok(da("grafik/ki-platzhalter/" + pfad), pfad);
      assert.ok(pfade.includes(pfad), pfad + " in der Liste");
    }
  }
});
