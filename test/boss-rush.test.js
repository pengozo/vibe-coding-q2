// Boss Rush (#96): nach einem gewonnenen Run alle Endgegner hintereinander. Kern (Ablauf, Heilung, Belohnung, Uhr), Eingabe, Speicher, Debug-Modus und Anzeige.
const test = require("node:test");
const assert = require("node:assert/strict");
const Kern = (global.Kern = require("../js/kern.js"));
const Gleichschritt = require("../js/gleichschritt.js");
const Speicher = require("../js/speicher.js");
const Debug = require("../js/debug.js");
global.window = { devicePixelRatio: 1 };
const Zeichnen = (global.Zeichnen = require("../js/zeichnen.js"));
global.Kamera = require("../js/kamera.js");
global.Textpassen = require("../js/textpassen.js");
const Eingabe = require("../js/eingabe.js");

const B = Kern.BOSSRUSH, BOSSE = Kern.SCHULEN.map((s) => s.endgegner);
const START = [{ wahl: B.eingabe }];
const istBoss = (g) => Kern.GEGNERTYPEN[g.typ].endgegner;
// Ein gewonnener Run mit n Figuren; mehr: Felder für jede Figur
function sieg(n = 1, mehr = {}, modus = "normal") {
  const z = Kern.neuesSpiel(7, { phase: "spiel", spielerAnzahl: n, modus, freigeschaltet: ["zirkel"] });
  return { ...z, phase: "sieg", schule: 3, ebene: 0, sperre: 0, neuFreigeschaltet: ["taschenrechner"], spieler: z.spieler.map((s) => ({ ...s, ...mehr })) };
}
const laufe = (z, n, ein = []) => { for (let k = 0; k < n; k++) z = Kern.tick(z, ein); return z; };
// Der Endgegner hat noch einen Treffer vor sich und bekommt ihn (alle Phasengrenzen sind schon überschritten)
function besiege(z) {
  const phasen = (g) => Object.keys(Kern.GEGNERTYPEN[g.typ].phasen);
  z = { ...z, ruhe: 0, gegner: z.gegner.filter(istBoss).map((g) => ({ ...g, leben: 0.01, phase: phasen(g).pop(), schutz: 0, stufe: "offen", stufeTicks: 100 })) };
  const g = z.gegner[0];
  return Kern.tick({ ...z, geschosse: [{ x: g.x, y: g.y + 0.6, vx: 0, vy: -0.05, radius: 0.2, schaden: 5, figur: 0 }, { x: 2, y: 9, vx: 0, vy: 0.001, radius: 0.1, schaden: 1, von: "gegner" }] }, []);
}
const bisWahl = (z) => { for (let k = 0; z.phase !== "levelup" && k < 1000; k++) z = Kern.tick(z, []); return z; };
const waehle = (z) => Kern.tick(z, z.spieler.map(() => ({ wahl: 0 })));
const naechster = (z) => { z = waehle(bisWahl(z)); for (let k = 0; z.bossRush.stufe !== "kampf" && k < 1000; k++) z = Kern.tick(z, []); return z; };

test("Wenn ein Run gewonnen ist und die Eingabe für den Boss Rush kommt, dann beginnt er mit der Schulglocke; Ausrüstung, Freischaltungen und Modus bleiben, die Herzen sind voll", () => {
  const vorher = sieg(1, { wurfSchaden: 3.5, stufe: 21, herzen: 1, herzenMax: 7, muenzen: 44, gesammelt: { stift: 2 }, aktiv: "gong", ladung: 1 }, "easy");
  const z = Kern.tick(vorher, START), s = z.spieler[0];
  assert.deepEqual([z.phase, z.schule, z.ebene, z.modus, z.bossRush.nr, z.bossRush.geschafft, z.bossRush.ticks], ["spiel", 0, 0, "easy", 0, 0, 0]);
  assert.deepEqual([s.wurfSchaden, s.stufe, s.herzen, s.herzenMax, s.muenzen, s.gesammelt.stift, s.aktiv], [3.5, 21, 7, 7, 44, 2, "gong"]);
  assert.deepEqual(z.gegner.map((g) => g.typ), ["schulglocke"]);
  assert.deepEqual([z.freigeschaltet, z.neuFreigeschaltet.includes("taschenrechner")], [["zirkel"], true]);
});

test("Wenn die Sperre des Sieg-Bildschirms noch läuft, dann beginnt nichts; ohne gewonnenen Run (Titel, Spiel, vorbei) auch nicht", () => {
  assert.equal(Kern.tick({ ...sieg(), sperre: 3 }, START).phase, "sieg");
  for (const phase of ["titel", "spiel", "vorbei", "pause"]) assert.equal(Kern.tick({ ...sieg(), phase }, START).bossRush, undefined, phase);
  assert.equal(Kern.tick(sieg(), [{ wahl: 2 }]).phase, "sieg", "eine andere Ziffer");
  assert.equal(Kern.tick(sieg(), [{ bestaetigen: true }]).bossRush, undefined, "Bestätigen ist ein neuer Run");
});

test("Wenn die Eingabe über die Leitung des Online-Koops geht, dann startet der Boss Rush genauso", () => {
  const e = Gleichschritt.dekodiere(Gleichschritt.kodiere(START[0]));
  const z = Kern.tick(sieg(2), [{}, e]);
  assert.equal(z.bossRush.stufe, "kampf");
  assert.equal(z.spieler.length, 2);
});

test("Wenn ein Kampf beginnt, dann steht die Figur in einem Raum ohne Türen und Ausgang, mit Abstand zum Endgegner und kurzer Ruhe (viele Seeds, 1 und 4 Figuren)", () => {
  for (let seed = 1; seed <= 40; seed++) for (const n of [1, 4]) {
    let z = { ...sieg(n), zufall: seed * 9973 };
    z = Kern.tick(z, START);
    for (let nr = 0; nr < BOSSE.length; nr++) {
      const boss = z.gegner[0], wo = seed + "/" + nr + "/" + n;
      assert.deepEqual([z.gegner.length, boss.typ, z.schule, z.bossRush.nr], [1, BOSSE[nr], nr, nr], wo);
      assert.ok(!z.raum.kacheln.some((zeile) => /[TXgPW]/.test(zeile)), wo);
      assert.ok(z.ruhe >= 30, wo);
      assert.equal(new Set(z.spieler.map((s) => s.x + "/" + s.y)).size, n, "jede Figur hat ihren Platz " + wo);
      for (const s of z.spieler) {
        assert.ok("S.".includes(z.raum.kacheln[Math.floor(s.y)][Math.floor(s.x)]), wo);
        assert.ok(Math.hypot(s.x - boss.x, s.y - boss.y) >= 4, wo + " Abstand " + Math.hypot(s.x - boss.x, s.y - boss.y));
      }
      if (nr < BOSSE.length - 1) z = Kern.tick({ ...z, gegner: [], bossRush: { ...z.bossRush, stufe: "pause", rest: 1 } }, []);
    }
  }
});

test("Wenn ein Endgegner im Boss Rush wartet, dann hat er seine Leben mal dem Faktor des Kampfs; Schule, Koop und Easy Mode zählen wie sonst", () => {
  for (const [n, modus] of [[1, "normal"], [3, "normal"], [1, "easy"], [2, "easy"]]) {
    let z = Kern.tick(sieg(n, {}, modus), START);
    for (let nr = 0; nr < BOSSE.length; nr++) {
      const d = Kern.GEGNERTYPEN[BOSSE[nr]], g = z.gegner[0];
      const normal = d.leben * (n > 1 ? d.koopFaktor * n : 1) * Kern.SCHULEN[nr].faktoren.endgegnerLeben * (modus === "easy" ? Kern.EASY.endgegnerLeben : 1);
      assert.ok(Math.abs(g.lebenMax - normal * B.leben[nr]) <= 3 && g.leben === g.lebenMax, BOSSE[nr] + " " + g.leben + " statt " + normal * B.leben[nr]);
      if (nr < BOSSE.length - 1) z = Kern.tick({ ...z, gegner: [], bossRush: { ...z.bossRush, stufe: "pause", rest: 1 } }, []);
    }
  }
  assert.equal(B.leben.length, BOSSE.length);
  assert.ok(B.leben.every((f) => f >= 1), "die Mindestdauern der Endgegner bleiben gültig: nie weniger Leben als im Run");
});

test("Wenn ein Endgegner besiegt ist, dann verschwinden seine Geschosse, es gibt etwas Heilung, keine Beute und keine Erfahrung; nach kurzer Zeit kommt die Belohnung mit drei Karten", () => {
  let z = Kern.tick(sieg(1, { herzen: 6, herzenMax: 6 }), START);
  z = { ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 2 })) };
  z = besiege(z);
  assert.deepEqual([z.phase, z.bossRush.stufe, z.bossRush.geschafft, z.spieler[0].herzen], ["spiel", "jubel", 1, 2 + B.heilung]);
  assert.deepEqual([z.gegner.length, z.gegenstaende.length, z.spieler[0].erfahrung, z.geschosse.filter((g) => g.von === "gegner").length], [0, 0, 0, 0]);
  const w = bisWahl(z);
  assert.deepEqual([w.phase, w.auswahl.length, w.spieler[0].stufe], ["levelup", 3, z.spieler[0].stufe]);
  const karte = w.auswahl[0], nach = waehle(w);
  assert.equal(nach.phase, "spiel");
  assert.equal(nach.spieler[0].gesammelt[karte], (w.spieler[0].gesammelt[karte] || 0) + 1);
});

test("Wenn die Heilung mehr wäre als die Figur fasst, dann sind die Herzen einfach voll", () => {
  let z = Kern.tick(sieg(1, { herzen: 3, herzenMax: 3 }), START);
  assert.equal(besiege(z).spieler[0].herzen, 3);
});

test("Wenn die Belohnung gewählt ist, dann kommt nach der Pause der nächste Endgegner, in der Reihenfolge Glocke, Ballmaschine, Turmuhr, Funktionator", () => {
  let z = Kern.tick(sieg(), START);
  const reihe = [z.gegner[0].typ];
  while (reihe.length < BOSSE.length) {
    z = waehle(bisWahl(besiege(z)));
    assert.deepEqual([z.bossRush.stufe, z.gegner.length], ["pause", 0]);
    const vor = z.bossRush.rest;
    assert.equal(vor, B.pause);
    z = laufe(z, vor - 1);
    assert.equal(z.bossRush.stufe, "pause");
    z = Kern.tick(z, []);
    reihe.push(z.gegner[0].typ);
  }
  assert.deepEqual(reihe, ["schulglocke", "ballmaschine", "turmuhr", "funktionator"]);
});

test("Wenn der letzte Endgegner besiegt ist, dann ist der Boss Rush geschafft: Phase sieg mit Zeit je Kampf, ohne neues Angebot; Bestätigen startet einen normalen Run", () => {
  let z = Kern.tick(sieg(), START);
  for (let k = 0; k < 3; k++) z = naechster(besiege(laufe(z, 10)));
  z = besiege(laufe(z, 25));
  const b = z.bossRush;
  assert.deepEqual([z.phase, b.fertig, b.geschafft, b.zeiten.length], ["sieg", true, 4, 4]);
  assert.equal(b.zeiten.reduce((n, t) => n + t, 0), b.ticks);
  assert.ok(z.sperre > 0);
  z = laufe(z, z.sperre);
  assert.equal(Kern.tick(z, START).phase, "sieg", "kein zweiter Boss Rush von hier");
  assert.equal(Zeichnen.bossRushAngebot(z), false);
  const neu = Kern.tick(z, [{ bestaetigen: true }]);
  assert.deepEqual([neu.phase, neu.schule, neu.ebene, neu.bossRush, neu.spieler[0].stufe], ["spiel", 0, 2, undefined, 1]);
  assert.ok(neu.stockwerk.raeume.length > 3, "ein erzeugtes Stockwerk");
  assert.ok(neu.freigeschaltet.includes("taschenrechner") && neu.freigeschaltet.includes("zirkel"));
});

test("Wenn alle Figuren am Boden liegen, dann ist der Boss Rush vorbei und der Stand nennt die geschafften Endgegner", () => {
  let z = naechster(besiege(Kern.tick(sieg(), START)));
  z = laufe({ ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 0 })) }, 1);
  assert.deepEqual([z.phase, z.bossRush.geschafft, z.bossRush.fertig], ["vorbei", 1, false]);
  z = laufe(z, z.sperre);
  assert.equal(Kern.tick(z, START).phase, "vorbei");
  assert.equal(Kern.tick(z, [{ bestaetigen: true }]).bossRush, undefined);
});

test("Wenn die letzte Figur im selben Tick fällt wie der Endgegner, dann zählt er als geschafft, der Boss Rush ist trotzdem vorbei", () => {
  let z = Kern.tick(sieg(), START);
  z = besiege({ ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 0 })) });
  assert.deepEqual([z.phase, z.bossRush.geschafft], ["vorbei", 1]);
});

test("Wenn die Uhr läuft, dann zählt sie nur im Kampf: nicht in der Pause (Esc), bei der Kartenwahl und zwischen den Kämpfen", () => {
  let z = Kern.tick(sieg(), START);
  z = laufe(z, 50);
  assert.equal(z.bossRush.ticks, 50);
  z = laufe(Kern.tick(z, [{ pause: true }]), 30);
  assert.deepEqual([z.phase, z.bossRush.ticks], ["pause", 50]);
  z = besiege(Kern.tick(z, [{ pause: true }]));
  const t = z.bossRush.ticks;
  z = naechster(laufe(z, 20));
  assert.deepEqual([z.bossRush.stufe, z.bossRush.ticks], ["kampf", t]);
});

test("Wenn eine Figur im Koop am Boden liegt, dann steht sie nach dem Kampf wieder auf; jede wählt ihre eigene Belohnung (2 bis 4 Figuren)", () => {
  for (const n of [2, 3, 4]) {
    let z = Kern.tick(sieg(n, { herzen: 4, herzenMax: 4 }), START);
    z = besiege({ ...z, spieler: z.spieler.map((s, k) => (k === 1 ? { ...s, herzen: 0 } : s)) });
    assert.equal(z.spieler[1].herzen, 4, "halbe Herzen (2) und die Heilung");
    z = bisWahl(z);
    assert.deepEqual([z.auswahl.length, z.auswahl.every((a) => a.length === 3), z.gewaehlt], [n, true, Array(n).fill(false)]);
    z = Kern.tick(z, [{ wahl: 1 }]);
    assert.equal(z.phase, "levelup", "die anderen wählen noch");
    z = waehle(z);
    assert.deepEqual([z.phase, z.bossRush.stufe], ["spiel", "pause"]);
  }
});

test("Wenn im Koop jemand nicht wählt, dann geht es nach dem Zeitlimit weiter", () => {
  let z = bisWahl(besiege(Kern.tick(sieg(2), START)));
  z = laufe(z, Kern.WAHL_ZEITLIMIT);
  assert.equal(z.phase, "spiel");
});

test("Wenn eine Figur alle Fähigkeiten ausgereizt hat, dann gibt es keine Karten und es geht ohne Halt weiter", () => {
  const F = Kern.FAEHIGKEITEN, alles = Object.fromEntries(Object.keys(F).map((t) => [t, F[t].maxStufe || 99]));
  let z = Kern.tick(sieg(1, { gesammelt: alles }), START);
  z = besiege(z);
  z = laufe(z, B.jubel + 1);
  assert.deepEqual([z.phase, z.bossRush.stufe], ["spiel", "pause"]);
});

test("Wenn der letzte Treffer zugleich einen Stufenaufstieg bringt, dann kommt erst die Karte der Stufe und danach die Belohnung; beim letzten Endgegner ist trotzdem gewonnen", () => {
  let z = Kern.tick(sieg(1, { erfahrung: 0 }), START);
  z = besiege({ ...z, spieler: z.spieler.map((s) => ({ ...s, erfahrung: 500 })) });
  assert.deepEqual([z.phase, z.bossRush.stufe, z.bossRush.geschafft], ["levelup", "jubel", 1]);
  let y = Kern.tick(sieg(2), START);
  y = { ...y, bossRush: { ...y.bossRush, nr: 3, geschafft: 3, zeiten: [1, 1, 1], ticks: 3 }, spieler: y.spieler.map((s) => ({ ...s, erfahrung: 500 })) };
  y = besiege(y);
  assert.deepEqual([y.phase, y.auswahl, y.gewaehlt, y.bossRush.fertig], ["sieg", null, null, true]);
});

test("Wenn derselbe Boss Rush zweimal gerechnet wird, dann ist der Zustand gleich", () => {
  const spiele = () => { let z = Kern.neuesSpiel(11, { level: { bossRush: true }, spielerAnzahl: 2 }); for (let t = 0; t < 1500; t++) z = Kern.tick(z, [{ werfen: true, ziel: { x: 10, y: 5 }, oben: t % 90 < 45, unten: t % 90 >= 45, wahl: 0 }, { rechts: t % 60 < 30, links: t % 60 >= 30, wahl: 1 }]); return JSON.stringify(z); };
  assert.equal(spiele(), spiele());
});

// ---- Eingabe ----
function pult() {
  const hoerer = {}, ziel = () => ({ addEventListener(n, f) { (hoerer[n] = hoerer[n] || []).push(f); } });
  const dokument = { querySelector: () => null, querySelectorAll: () => [], body: { classList: { add() {} } } };
  const leinwand = { ...ziel(), ownerDocument: dokument, style: { width: "1280px" }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 576 }) };
  const eingaben = Eingabe.starten(ziel(), leinwand, 0);
  const los = (n, e) => (hoerer[n] || []).forEach((f) => f({ preventDefault() {}, ...e }));
  const klick = (x, y, art = "mouse") => { los("pointerdown", { pointerType: art, button: 0, clientX: x, clientY: y }); los("pointerup", { pointerType: art, button: 0 }); };
  return { eingaben, los, klick, knopf: (z, art, womit) => { const r = Zeichnen.siegKnoepfe(z).find((k) => k.art === art); klick(r.x + r.b / 2, r.y + r.h / 2, womit); } };
}

test("Wenn auf dem Sieg-Bildschirm Boss Rush geklickt, angetippt oder B gedrückt wird, dann startet er; die beiden anderen Knöpfe tun, was draufsteht", () => {
  const p = pult(), z = sieg();
  for (const art of ["mouse", "touch"]) {
    p.knopf(z, "bossrush", art);
    assert.equal(Kern.tick(z, p.eingaben(z)).bossRush.stufe, "kampf", art);
  }
  p.los("keydown", { code: "KeyB" });
  assert.equal(Kern.tick(z, p.eingaben(z)).bossRush.stufe, "kampf");
  p.knopf(z, "neu");
  const neu = Kern.tick(z, p.eingaben(z));
  assert.deepEqual([neu.phase, neu.bossRush], ["spiel", undefined]);
  p.knopf(z, "figur");
  assert.equal(Kern.tick(z, p.eingaben(z)).phase, "titel");
  p.los("keydown", { code: "Enter" });
  assert.equal(Kern.tick(z, p.eingaben(z)).phase, "spiel");
});

test("Wenn während der Sperre oder neben die Knöpfe geklickt wird, dann passiert nichts, auch später nicht; ebenso bei Ziffer 1 und Strg+B", () => {
  const p = pult(), z = sieg(), gesperrt = { ...z, sperre: 5 };
  p.knopf(gesperrt, "bossrush"); p.los("keydown", { code: "KeyB" });
  assert.equal(p.eingaben(gesperrt)[0].wahl, undefined);
  assert.equal(Kern.tick(z, p.eingaben(z)).phase, "sieg", "der frühe Klick wirkt nicht nach");
  p.klick(400, 200);
  assert.equal(Kern.tick(z, p.eingaben(z)).phase, "sieg", "daneben");
  p.los("keydown", { code: "Digit1" }); p.los("keydown", { code: "KeyB", ctrlKey: true });
  assert.equal(Kern.tick(z, p.eingaben(z)).phase, "sieg");
});

test("Wenn B im laufenden Spiel gedrückt wird, dann löst das später auf dem Sieg-Bildschirm nichts aus; nach dem Boss Rush startet ein Klick irgendwo den neuen Run", () => {
  const p = pult(), z = sieg();
  p.los("keydown", { code: "KeyB" });
  assert.equal(p.eingaben({ ...z, phase: "spiel" })[0].wahl, undefined);
  assert.equal(p.eingaben(z)[0].wahl, undefined);
  const ende = { ...z, bossRush: { nr: 3, geschafft: 4, ticks: 9, zeiten: [1, 2, 3, 3], stufe: "kampf", rest: 0, fertig: true } };
  p.klick(400, 200);
  assert.equal(Kern.tick(ende, p.eingaben(ende)).phase, "spiel");
});

// ---- Online-Koop (#98): wer startet, wer ausgestiegen ist ----
const mitRaus = (z, ...weg) => ({ ...z, spieler: z.spieler.map((s, k) => (weg.includes(k) ? { ...s, raus: true, herzen: 0 } : s)) });

test("Wenn im Koop eine Person den Boss Rush startet, dann beginnt er für alle im selben Tick, und die Meldung nennt sie; er schlägt ein gleichzeitiges „Neues Spiel“", () => {
  const z = Kern.tick(sieg(3), [{}, { bestaetigen: true }, { wahl: B.eingabe }]);
  assert.deepEqual([z.phase, z.bossRush.stufe, z.spieler.length], ["spiel", "kampf", 3]);
  assert.match(z.meldung.text, /^Spieler 3 startet: Kampf 1 von 4: Schulglocke$/);
  assert.equal(Kern.tick(sieg(1), START).meldung.text, "Kampf 1 von 4: Schulglocke", "allein ohne Zusatz");
});

test("Wenn jemand schon vor dem Boss Rush ausgestiegen ist, dann bleibt er draußen: keine Herzen, keine Karten, der Endgegner richtet sich nach den übrigen; die Bestzeit zählt die Figuren bei Beginn", () => {
  let z = Kern.tick(mitRaus(sieg(3), 1), START);
  const zwei = Kern.tick(sieg(2), START);
  assert.deepEqual(z.spieler.map((s) => s.herzen > 0), [true, false, true]);
  assert.equal(z.gegner[0].leben, zwei.gegner[0].leben);
  assert.deepEqual([z.bossRush.figuren, zwei.bossRush.figuren, Kern.tick(sieg(1), START).bossRush.figuren], [2, 2, 1]);
  z = besiege(z);
  assert.deepEqual([z.bossRush.stufe, z.spieler[1].herzen, !!z.spieler[1].raus], ["jubel", 0, true]);
  z = bisWahl(z);
  assert.deepEqual([z.auswahl.map((a) => !!a), z.gewaehlt], [[true, false, true], [false, true, false]]);
  z = Kern.tick(z, [{ wahl: 0 }, {}, { wahl: 1 }]);
  assert.deepEqual([z.phase, z.bossRush.stufe], ["spiel", "pause"]);
  for (let k = 0; z.bossRush.nr === 0 && k < 1000; k++) z = Kern.tick(z, []);
  assert.deepEqual([z.bossRush.nr, z.spieler[1].herzen, z.bossRush.figuren], [1, 0, 2]);
});

test("Wenn jemand mitten im Boss Rush aussteigt (Kampf, Jubel, Belohnung, Pause), dann spielen die anderen weiter bis zum nächsten Kampf", () => {
  const kampf = Kern.tick(sieg(2), START), jubel = besiege(kampf), wahl = bisWahl(jubel);
  const pause = waehle(wahl);
  assert.deepEqual([kampf, jubel, wahl, pause].map((z) => z.phase + "/" + z.bossRush.stufe), ["spiel/kampf", "spiel/jubel", "levelup/pause", "spiel/pause"]);
  for (const vorher of [kampf, jubel, wahl, pause]) for (const geht of [0, 1]) {
    const bleibt = 1 - geht, wo = vorher.phase + "/" + vorher.bossRush.stufe + ", Platz " + geht;
    let z = vorher.phase === "levelup" ? Kern.tick(vorher, bleibt ? [{}, { wahl: 0 }] : [{ wahl: 0 }, {}]) : vorher; // der andere hat schon gewählt und wartet
    const ein = [{}, {}];
    ein[geht] = { ausgestiegen: true };
    z = Kern.tick(z, ein);
    if (vorher === kampf) z = besiege(z);
    for (let k = 0; z.bossRush.nr === 0 && k < 1000; k++) z = Kern.tick(z, bleibt ? [{ ausgestiegen: true }, { wahl: 0 }] : [{ wahl: 0 }, { ausgestiegen: true }]);
    assert.deepEqual([z.bossRush.nr, z.bossRush.stufe, z.phase, !!z.spieler[geht].raus, z.spieler[geht].herzen, z.spieler[bleibt].herzen > 0, z.bossRush.figuren], [1, "kampf", "spiel", true, 0, true, 2], wo);
    const allein = Kern.tick({ ...Kern.tick(sieg(1), START), gegner: [], bossRush: { ...kampf.bossRush, stufe: "pause", rest: 1 } }, []);
    assert.equal(z.gegner[0].leben, allein.gegner[0].leben, wo + ": der nächste Endgegner ist der für eine Figur");
  }
});

test("Wenn im Koop der Sieg-Bildschirm kommt, dann gibt es „Dark Mode“, „Boss Rush“ und „Neues Spiel“, aber nicht „Figur wählen“ (das gibt es online nicht)", () => {
  const p = pult(), z = sieg(2);
  assert.deepEqual(Zeichnen.siegKnoepfe(z).map((r) => r.art), ["dunkel", "bossrush", "neu"]);
  const weg = Zeichnen.siegKnoepfe(sieg(1))[3];
  p.klick(weg.x + 20, weg.y + 20);
  const e = p.eingaben(z)[0];
  assert.ok(!e.figurenwahl && !e.bestaetigen);
  const f = Zeichnen.figurenwahlKnopf(z.raum), vorbei = { ...z, phase: "vorbei" };
  p.klick(f.x + f.b / 2, f.y + f.h / 2);
  assert.ok(!p.eingaben(vorbei)[0].figurenwahl, "auch nicht nach einer Niederlage");
});

test("Wenn die Knöpfe des Sieg-Bildschirms gezeichnet werden, dann liegen sie nebeneinander im Bild und sind groß genug zum Tippen", () => {
  const z = sieg(), g = Zeichnen.groesse(z.raum), k = Zeichnen.siegKnoepfe(z);
  assert.deepEqual(k.map((r) => r.art), ["dunkel", "bossrush", "neu", "figur"]);
  k.forEach((r, i) => assert.ok(r.x >= 0 && r.x + r.b <= g.breite && r.y + r.h <= g.hoehe && r.h >= 44 && (i === 0 || r.x >= k[i - 1].x + k[i - 1].b + 16)));
});

// ---- Bestzeit ----
const mitSpeicher = (ersatz, fn) => { globalThis.localStorage = ersatz; try { fn(); } finally { delete globalThis.localStorage; } };
const karteiSpeicher = (daten = new Map()) => ({ daten, getItem: (k) => (daten.has(k) ? daten.get(k) : null), setItem: (k, v) => daten.set(k, String(v)), removeItem: (k) => daten.delete(k) });

test("Wenn ein Boss Rush schneller ist als alle davor, dann ist es die neue Bestzeit; Easy Mode und Zahl der Figuren zählen getrennt", () => {
  const s = karteiSpeicher();
  mitSpeicher(s, () => {
    assert.deepEqual(Speicher.merkeBossRush("normal", 1, 9000), { ticks: 9000, alt: null, neu: true });
    assert.deepEqual(Speicher.merkeBossRush("normal", 1, 9500), { ticks: 9000, alt: 9000, neu: false });
    assert.deepEqual(Speicher.merkeBossRush("normal", 1, 8000), { ticks: 8000, alt: 9000, neu: true });
    assert.equal(Speicher.merkeBossRush("easy", 1, 20000).neu, true);
    assert.equal(Speicher.merkeBossRush("normal", 2, 20000).neu, true);
    assert.deepEqual(JSON.parse(s.daten.get(Speicher.SCHLUESSEL_BOSSRUSH)), { "normal-1": 8000, "easy-1": 20000, "normal-2": 20000 });
    Speicher.loeschen();
    assert.equal(Speicher.merkeBossRush("normal", 1, 8500).alt, 8000, "Zurücksetzen löscht nur die Freischaltungen");
  });
});

test("Wenn der Eintrag der Bestzeiten kaputt ist, dann zählt er als leer und wird ersetzt", () => {
  for (const kaputt of ["{kaputt", "[]", "7", "null", '{"normal-1":"schnell"}', '{"normal-1":-4}']) {
    const s = karteiSpeicher(new Map([[Speicher.SCHLUESSEL_BOSSRUSH, kaputt]]));
    mitSpeicher(s, () => {
      assert.deepEqual(Speicher.merkeBossRush("normal", 1, 700), { ticks: 700, alt: null, neu: true }, kaputt);
      assert.equal(JSON.parse(s.daten.get(Speicher.SCHLUESSEL_BOSSRUSH))["normal-1"], 700);
    });
  }
});

test("Wenn der Speicher gesperrt ist (SecurityError wie im Rahmen der Lernplattform), dann gibt es keinen Fehler und die Bestzeit gilt bis zum Neuladen", () => {
  Object.defineProperty(globalThis, "localStorage", { configurable: true, get() { throw new Error("SecurityError"); } });
  try {
    assert.deepEqual(Speicher.merkeBossRush("easy", 4, 5000), { ticks: 5000, alt: null, neu: true });
    assert.deepEqual(Speicher.merkeBossRush("easy", 4, 6000), { ticks: 5000, alt: 5000, neu: false });
  } finally { delete globalThis.localStorage; }
});

// ---- Debug-Modus ----
function debugBuehne() {
  const hoerer = {}, ziel = () => ({ addEventListener(n, f) { (hoerer[n] = hoerer[n] || []).push(f); } });
  const leinwand = { ...ziel(), style: { width: "1280px" }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280 }) };
  let seed = 40, z = Kern.neuesSpiel(1, { figur: [2], aussehen: [2] });
  const d = Debug.starten({ ...ziel(), location: { hash: "#debug" } }, leinwand, { seed: () => ++seed, eigene: () => [] });
  const tick = (e = {}) => { const v = z; return (z = d.nachTick(v, Kern.tick(v, [e]))); };
  tick();
  return { d, tick, los: (n, e) => (hoerer[n] || []).forEach((f) => f({ preventDefault() {}, ...e })), setze: (neu) => { z = neu; } };
}

test("Wenn im Debug-Modus 0 gedrückt oder der Knopf geklickt wird, dann startet der Boss Rush direkt mit voller Ausrüstung; eine Ziffer oder ein Pfeil wählt wieder ein Level", () => {
  const b = debugBuehne();
  b.los("keydown", { code: "Digit0" });
  assert.equal(b.d.auswahl.bossRush, true);
  let z = b.tick({ bestaetigen: true });
  assert.deepEqual([z.phase, z.bossRush.nr, z.gegner[0].typ, z.spieler[0].figur], ["spiel", 0, "schulglocke", 2]);
  assert.ok(z.spieler[0].stufe > 15 && z.spieler[0].herzen === z.spieler[0].herzenMax);
  const c = debugBuehne(), r = Debug.RUSH_KNOPF;
  c.los("pointerdown", { clientX: r.x + 5, clientY: r.y + 5 });
  assert.equal(c.tick({ werfen: true }).bossRush.nr, 0);
  for (const code of ["Digit4", "ArrowDown"]) { const e = debugBuehne(); e.los("keydown", { code: "Digit0" }); e.los("keydown", { code }); assert.equal(e.d.auswahl.bossRush, undefined, code); }
});

test("Wenn der Boss Rush im Debug-Modus vorbei ist, dann beginnt mit Enter ein neuer; nach einem gewonnenen Debug-Run läuft der angebotene Boss Rush mit derselben Figur", () => {
  const b = debugBuehne();
  b.los("keydown", { code: "Digit0" });
  const z = b.tick({ bestaetigen: true });
  b.setze({ ...z, phase: "vorbei", sperre: 0, bossRush: { ...z.bossRush, geschafft: 2, nr: 2 } });
  assert.deepEqual([b.tick({ bestaetigen: true }).bossRush.nr, b.tick().bossRush.geschafft], [0, 0]);
  const c = debugBuehne();
  c.setze(sieg(1, { stufe: 33 }));
  const y = c.tick(START[0]);
  assert.deepEqual([y.bossRush.nr, y.spieler[0].stufe], [0, 33]);
  assert.deepEqual(c.tick().neuFreigeschaltet, [], "nichts zum Speichern");
});

test("Wenn der Debug-Knopf „Boss Rush“ gezeichnet wird, dann überdeckt er weder Level-Knöpfe noch Figurkarten", () => {
  const r = Debug.RUSH_KNOPF;
  for (const k of Debug.rechtecke(Kern.debugLevel()).concat(Zeichnen.figurwahlRechtecke())) assert.ok(r.x + r.b <= k.x || k.x + k.b <= r.x || r.y + r.h <= k.y || k.y + k.h <= r.y);
});
