// Einstellungen (#106), Lauf wählen (#103), Trefferwucht (#102): reine Funktionen der Hülle.
const test = require("node:test");
const assert = require("node:assert/strict");
const Kern = require("../js/kern.js");
globalThis.Kern = Kern;
const Einstellungen = require("../js/einstellungen.js");
const Lauf = require("../js/lauf.js");
const Wucht = require("../js/wucht.js");

test("Wenn der Speicher kaputt oder leer ist, dann gelten die Standardwerte", () => {
  for (const roh of [null, 7, "x", {}, { bewegung: "wild", muster: "ja", tasten: { oben: "Escape", fliegen: "KeyX", links: 5 } }]) assert.deepEqual(Einstellungen.bereinigt(roh), { ...Einstellungen.STANDARD, tasten: {} });
  assert.deepEqual(Einstellungen.bereinigt({ tasten: { oben: "KeyI", unten: "KeyI" } }).tasten, { oben: "KeyI" }, "eine Taste gilt nur einmal");
});

test("Wenn eine Taste neu belegt wird, dann wirkt sie wie die Standardtaste, und die alte tut im Spiel nichts mehr", () => {
  Einstellungen.setzen({ tasten: { oben: "ArrowUp", werfen: "KeyJ" } });
  assert.equal(Einstellungen.uebersetze("ArrowUp"), "KeyW");
  assert.equal(Einstellungen.uebersetze("KeyW"), "");
  assert.equal(Einstellungen.uebersetze("KeyS"), "KeyS");
  assert.equal(Einstellungen.uebersetze("KeyJ"), "Aktion:werfen");
  assert.equal(Einstellungen.taste("oben"), "↑");
  assert.equal(Einstellungen.taste("aktiv"), "Leertaste");
  Einstellungen.setzen({ tasten: {} });
  assert.equal(Einstellungen.uebersetze("KeyW"), "KeyW");
});

test("Wenn die gewünschte Taste schon belegt ist, dann tauschen beide Aktionen; feste Tasten wie Esc und 1 bis 3 gehen nicht", () => {
  let w = Einstellungen.bereinigt(null);
  let r = Einstellungen.belege(w, "oben", "KeyS");
  assert.deepEqual([r.ok, r.tasten], [true, { oben: "KeyS", unten: "KeyW" }]);
  r = Einstellungen.belege(Einstellungen.bereinigt({ tasten: r.tasten }), "oben", "KeyW"); // zurück
  assert.deepEqual(r.tasten, {});
  for (const c of ["Escape", "Digit1", "Enter", "Tab", "KeyM", "F5"]) assert.equal(Einstellungen.belege(w, "oben", c).ok, false, c);
  assert.equal(Einstellungen.belege(w, "werfen", "KeyW").ok, false, "Werfen hat keine Taste zum Tauschen");
  assert.deepEqual(Einstellungen.belege(w, "werfen", "KeyJ").tasten, { werfen: "KeyJ" });
});

test("Wenn eine Zahl eingegeben wird, dann ist sie der Seed; ein Wort gibt immer denselben Seed, Groß- und Kleinschreibung und Leerzeichen am Rand zählen nicht", () => {
  assert.deepEqual(Lauf.eigener(" 0042 "), { seed: 42, art: "eigen", name: "42" });
  assert.deepEqual(Lauf.eigener("pause"), Lauf.eigener("  PAUSE "));
  assert.notEqual(Lauf.eigener("pause").seed, Lauf.eigener("pausen").seed);
  assert.equal(Lauf.eigener("99999999999").art, "eigen", "zu große Zahl zählt als Wort");
  assert.equal(Lauf.eigener("   "), null);
  for (const t of ["Ä ß 🎒", "x".repeat(99)]) { const l = Lauf.eigener(t); assert.ok(Number.isInteger(l.seed) && l.seed >= 0 && l.name.length <= 24); }
});

test("Wenn derselbe Tag ist, dann ist der Tageslauf derselbe, am nächsten Tag ein anderer", () => {
  const a = Lauf.tag(new Date(2026, 11, 22, 8)), b = Lauf.tag(new Date(2026, 11, 22, 23, 59)), c = Lauf.tag(new Date(2026, 11, 23));
  assert.deepEqual(a, b);
  assert.notEqual(a.seed, c.seed);
  assert.equal(Lauf.text({ lauf: a }), "Tageslauf 22.12.2026");
  assert.equal(Lauf.text({}), null);
  assert.ok(Lauf.zufall(1798000000123).seed < Kern.LAUF_SEEDS);
});

const zustand = (tick, gegner, mehr = {}) => ({ phase: "spiel", tick, schule: 0, ebene: 1, stockwerk: { aktuell: 0 }, gegner, spieler: [{ herzen: 3, schlag: null }], ...mehr });
const G = (id, typ = "vokabelheft") => ({ id, typ, x: 5, y: 5 });

test("Wenn ein Gegner verschwindet, dann gilt er als besiegt und es gibt eine kurze Pause; beim Raumwechsel und Neustart nicht", () => {
  const e = Wucht.ereignisse(zustand(1, [G(1), G(2)]), zustand(2, [G(2)]));
  assert.deepEqual(e.besiegt.map((g) => g.id), [1]);
  assert.equal(Wucht.pauseMs(e), Wucht.PAUSE.besiegt);
  assert.equal(Wucht.ereignisse(zustand(1, [G(1)]), zustand(2, [], { stockwerk: { aktuell: 1 } })).besiegt.length, 0);
  assert.equal(Wucht.ereignisse(zustand(900, [G(1)]), zustand(1, [])).besiegt.length, 0);
  assert.equal(Wucht.pauseMs(Wucht.ereignisse(zustand(1, [G(1, "schulglocke")]), zustand(2, []))), Wucht.PAUSE.endgegner);
});

test("Wenn viele Gegner kurz nacheinander fallen, dann hält das Spiel höchstens alle 140 ms an", () => {
  const halt = Wucht.neuePause(), a = zustand(1, [G(1), G(2)]), b = zustand(2, [G(2)]), c = zustand(3, []);
  assert.ok(halt(a, b, 1000) > 0);
  assert.equal(halt(b, c, 1050), 0);
  assert.ok(halt(b, c, 1200) > 0);
});

test("Wenn Schnipsel fliegen, dann hängen sie nur an Gegner und Alter, landen und blenden bis zum Ende aus", () => {
  const g = { ...G(7), gross: false }, f = ["#fff"];
  assert.deepEqual(Wucht.schnipsel(g, 12, f), Wucht.schnipsel(g, 12, f));
  assert.ok(Wucht.schnipsel(g, Wucht.LEBEN, f).every((s) => s.alpha <= 0));
  assert.deepEqual(Wucht.wackeln({ seit: 5, stark: 8, dauer: 10 }, 15), { x: 0, y: 0 });
});
