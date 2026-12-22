// Anonym mitzählen (#105): Bericht des Browsers, Prüfung und Summen auf dem Server, Auswertung.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { lobby } from "../online/lobby.mjs";
import { oeffne, gueltig, woche } from "../online/zaehler.mjs";
import { endgegner, text } from "../werkzeuge/schwierigkeit.mjs";
const require = createRequire(import.meta.url);
globalThis.Kern = require("../js/kern.js");
const Messung = require("../online/messung.js");

const anfrage = (daten) => new Request("http://x/api/lobby", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(daten) });
const LAUF = { ver: "0123ABCD", modus: "normal", personen: 1, schule: 2, ebene: 0, ort: "turmuhr:start", ausgang: "vorbei", figur: 3, sekunden: 600, stufe: 9 };
const DIENSTAG = Date.UTC(2026, 11, 22, 10);

test("Wenn ein Lauf endet, dann entsteht genau ein Bericht, und er besteht die Prüfung des Servers; sonst und im Boss Rush keiner", () => {
  const z = Kern.neuesSpiel(5, { phase: "spiel", ebene: 1 }), ende = { ...z, phase: "vorbei" };
  const b = Messung.bericht(z, ende, "0123ABCD");
  assert.ok(gueltig(b), JSON.stringify(b));
  assert.equal(Messung.bericht(ende, { ...ende, tick: 9 }, "0123ABCD"), null);
  assert.equal(Messung.bericht(z, z, "0123ABCD"), null);
  assert.equal(Messung.bericht({ ...z, bossRush: {} }, { ...ende, bossRush: {} }, "0123ABCD"), null);
  assert.deepEqual(Object.keys(b).sort(), Object.keys(LAUF).sort(), "nur diese Angaben: kein Seed, kein Code, keine Zeit des Tages");
});

test("Wenn gegen einen Endgegner verloren wird, dann steht seine Phase im Bericht; bei einem Raumereignis dessen Art", () => {
  const z = Kern.neuesSpiel(5, { phase: "spiel" });
  for (const typ of ["schulglocke", "ballmaschine", "turmuhr", "funktionator"]) for (const phase of Object.keys(Kern.GEGNERTYPEN[typ].phasen)) {
    const o = Messung.ort({ ...z, gegner: [{ typ, phase }] });
    assert.equal(o, typ + ":" + phase);
    assert.ok(gueltig({ ...LAUF, ort: o }), o);
  }
  assert.equal(Messung.ort({ ...z, gegner: [], ereignis: { art: "hitzefrei" } }), "ereignis:hitzefrei");
});

test("Wenn mehrere Läufe gleich enden, dann speichert der Server nur Summen je Woche: keine Zeile je Lauf, keine Adresse, keine Uhrzeit", async () => {
  const ZAEHLER = oeffne(":memory:");
  for (const [sekunden, stufe] of [[600, 9], [300, 5]]) {
    const r = await lobby(anfrage({ action: "lauf", lauf: { ...LAUF, sekunden, stufe, name: "geheim", ip: "1.2.3.4" } }), { ZAEHLER, jetzt: () => DIENSTAG }, "10.0.0.7");
    assert.deepEqual(await r.json(), { ok: true });
  }
  assert.deepEqual(ZAEHLER.alle(), [{ woche: "2026-W52", ver: "0123ABCD", modus: "normal", personen: 1, schule: 2, ebene: 0, ort: "turmuhr:start", ausgang: "vorbei", figur: 3, n: 2, sekunden: 900, stufen: 14 }]);
  ZAEHLER.close();
});

test("Wenn die Angaben ungültig sind oder der Server nicht zählt, dann passiert nichts", async () => {
  const ZAEHLER = oeffne(":memory:");
  for (const lauf of [null, "x", {}, { ...LAUF, ort: "'; DROP TABLE enden" }, { ...LAUF, stufe: 1e9 }, { ...LAUF, personen: 5 }, { ...LAUF, ver: "x" }, { ...LAUF, sekunden: -1 }]) {
    assert.deepEqual(await (await lobby(anfrage({ action: "lauf", lauf }), { ZAEHLER }, "q1")).json(), { ok: false });
  }
  assert.equal(ZAEHLER.alle().length, 0);
  assert.deepEqual(await (await lobby(anfrage({ action: "lauf", lauf: LAUF }), {}, "q2")).json(), { ok: false });
  assert.equal((await lobby(anfrage({ action: "lauf", lauf: LAUF }), { ZAEHLER, GRENZEN: { laeufeJeMinute: 0 } }, "q3")).status, 429);
  ZAEHLER.close();
});

test("Wenn die Woche berechnet wird, dann nach ISO: der 1. Januar 2027 gehört noch zu 2026", () => {
  assert.equal(woche(DIENSTAG), "2026-W52");
  assert.equal(woche(Date.UTC(2027, 0, 1)), "2026-W53");
  assert.equal(woche(Date.UTC(2027, 0, 4)), "2027-W01");
});

test("Wenn ausgewertet wird, dann zählt ein Endgegner als geschafft, wenn der Lauf in einer späteren Schule endet", () => {
  const z = (mehr) => ({ ...LAUF, woche: "2026-W52", n: 1, sekunden: 60, stufen: 3, ...mehr });
  const liste = [z({ schule: 0, ort: "schulglocke:alarm" }), z({ n: 3 }), z({ schule: 3, ort: "funktionator:endspurt", ausgang: "sieg" })];
  assert.deepEqual(endgegner(liste).map((b) => [b.geschafft, b.verloren]), [[4, 1], [4, 0], [1, 3], [1, 0]]);
  assert.match(text(liste), /Turmuhr +1 +3 +25 %/);
  assert.equal(text([]), "Noch keine Läufe gezählt.");
});
