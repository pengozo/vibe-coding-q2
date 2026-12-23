// Dark Mode „Nachsitzen“ (#113): Ablauf (Beginn, Szene, zweiter Versuch, Ende), Untote, neue Gegner, dunkle Gegenstände, die Schule selbst, Eingabe, Musik, Töne, Debug-Knöpfe und Bilder.
const test = require("node:test");
const assert = require("node:assert/strict");
const Kern = (global.Kern = require("../js/kern.js"));
const Gleichschritt = require("../js/gleichschritt.js");
const Bilder = (global.Bilder = require("../js/bilder.js"));
const Nacht = (global.Nacht = require("../js/dunkel.js"));
const Musik = require("../js/musik.js"), Ton = require("../js/ton.js"), Debug = require("../js/debug.js");
global.window = { devicePixelRatio: 1 };
const Zeichnen = (global.Zeichnen = require("../js/zeichnen.js"));
global.Kamera = require("../js/kamera.js");
const Eingabe = require("../js/eingabe.js");

const D = Kern.DUNKEL, W = D.WERTE, START = [{ wahl: W.eingabe }];
const sieg = (n = 1, mehr = {}, modus = "normal") => {
  const z = Kern.neuesSpiel(7, { phase: "spiel", spielerAnzahl: n, modus });
  return { ...z, phase: "sieg", schule: 3, ebene: 0, sperre: 0, spieler: z.spieler.map((s) => ({ ...s, ...mehr })) };
};
const level = (l, n = 1, seed = 5) => Kern.neuesSpiel(seed, { phase: "spiel", spielerAnzahl: n, level: l });
const wach = (z) => { const { szene, ...r } = z; return { ...r, ruhe: 0 }; };
const laufe = (z, n, ein = []) => { for (let k = 0; k < n; k++) z = Kern.tick(z, ein); return z; };
const held = (z, felder) => ({ ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 99, herzenMax: 99, ...felder })) });
// Ein Raum mit genau diesen Gegnern, die Figur steht weit weg
const mit = (...gegner) => {
  const ende = wach(level({ dunkel: "ende" })), z = held({ ...ende, spieler: Kern.neuesSpiel(5, { phase: "spiel" }).spieler }, { x: 10, y: 9.5 }); // ohne Ausrüstung
  return { ...z, gegner: gegner.map((g, id) => ({ id, x: 5.5, y: 5.5, leben: 20, voll: 20, blinken: 0, ...g })), naechsteId: 50 };
};
const treffer = (g, schaden = 50) => ({ x: g.x, y: g.y + 0.6, vx: 0, vy: -0.06, radius: 0.2, schaden, figur: 0 });

test("Wenn ein Run gewonnen ist und der Dark Mode gewählt wird, dann beginnt derselbe Run dunkel von vorn, mit Ausrüstung und vollen Herzen", () => {
  const z = Kern.tick(sieg(1, { wurfSchaden: 3.5, stufe: 21, herzen: 1, herzenMax: 7, muenzen: 44, gesammelt: { stift: 2 } }), START), s = z.spieler[0];
  assert.deepEqual([z.phase, z.schule, z.ebene, z.dunkel.versuch, z.szene.art], ["spiel", 0, 2, 1, "aufwachen"]);
  assert.deepEqual([s.wurfSchaden, s.stufe, s.herzen, s.muenzen, s.gesammelt.stift], [3.5, 21, 7, 44, 2]);
});

test("Wenn der Run nicht gewonnen ist, noch die Sperre läuft oder schon Dark Mode oder Boss Rush war, dann startet kein Dark Mode", () => {
  for (const z of [{ ...sieg(), phase: "vorbei" }, { ...sieg(), sperre: 5 }, { ...sieg(), dunkel: { versuch: 1, start: [] } }]) {
    const n = Kern.tick(z, START);
    assert.ok(!(n.dunkel && n.szene), z.phase);
  }
});

test("Wenn die Eingabe über die Leitung geht, dann kommt die Wahl des Dark Mode unverändert an und ist nicht die des Boss Rush", () => {
  assert.equal(Gleichschritt.dekodiere(Gleichschritt.kodiere({ wahl: W.eingabe })).wahl, W.eingabe);
  assert.notEqual(W.eingabe, Kern.BOSSRUSH.eingabe);
});

test("Wenn die Aufwach-Szene läuft, dann steht das Spiel; sie endet von selbst oder nach kurzer Zeit durch Bestätigen", () => {
  const z = Kern.tick(sieg(), START);
  const n = laufe(z, 20, [{ rechts: true, bestaetigen: true }]);
  assert.ok(n.szene, "am Anfang noch nicht überspringbar");
  assert.equal(n.spieler[0].x, z.spieler[0].x);
  assert.equal(laufe(n, W.szeneMin, [{ bestaetigen: true }]).szene, undefined);
  assert.equal(laufe(z, W.szene + 1).szene, undefined);
});

test("Wenn die Figur im Dark Mode verliert, dann gibt es genau einen zweiten Versuch mit der Ausrüstung vom Anfang", () => {
  const z = Kern.tick(sieg(1, { wurfSchaden: 3.5 }), START);
  const tot = (q) => ({ ...wach(q), phase: "vorbei", sperre: 0, spieler: q.spieler.map((s) => ({ ...s, herzen: 0, wurfSchaden: 9 })) });
  const zwei = Kern.tick(tot(z), [{ bestaetigen: true }]);
  assert.equal(zwei.dunkel.versuch, 2);
  assert.equal(zwei.spieler[0].wurfSchaden, 3.5);
  assert.ok(zwei.szene.dauer < z.szene.dauer);
  assert.ok(Zeichnen.zweiterVersuch(tot(z)) && !Zeichnen.zweiterVersuch(tot(zwei)));
  assert.equal(Kern.tick(tot(zwei), [{ bestaetigen: true }]).dunkel, undefined, "danach beginnt ein normales Spiel");
});

test("Wenn ein dunkler Raum betreten wird, dann sind seine Gegner Untote oder neue Arten und jeder steht auf freiem Boden", () => {
  for (let schule = 0; schule < 4; schule++) for (let seed = 1; seed <= 4; seed++) {
    let z = held(wach(level({ dunkel: schule }, 1, seed)));
    const raum = z.stockwerk.raeume.findIndex((r, k) => k !== z.stockwerk.aktuell && r.kacheln.length === 12 && !["treppe", "ausgang", "kiosk"].includes(r.typ));
    if (raum < 0) continue;
    for (const g of z.gegner) assert.ok(g.untot || Kern.GEGNERTYPEN[g.typ].dunkel, g.typ);
    for (const g of z.gegner) assert.notEqual(z.raum.kacheln[Math.floor(g.y)][Math.floor(g.x)], "#", g.typ);
  }
});

test("Wenn ein Untoter mit einem Leben in Reserve fällt, dann bleibt er harmlos liegen und steht mit halben Leben wieder auf", () => {
  const z = mit({ typ: "vokabelheft", untot: true, steht: 1 });
  let n = Kern.tick({ ...z, geschosse: [treffer(z.gegner[0])] }, []);
  assert.equal(n.gegner.length, 1);
  assert.ok(n.gegner[0].liegt > 0);
  n = laufe(n, W.liegt + 2);
  assert.ok(!(n.gegner[0].liegt > 0));
  assert.equal(n.gegner[0].leben, 10);
  n = Kern.tick({ ...n, geschosse: [treffer(n.gegner[0])] }, []);
  assert.equal(n.gegner.length, 0, "nur einmal");
});

test("Wenn ein Gegner am Boden nach dem kurzen Schutz getroffen wird, dann ist er endgültig besiegt, auch das Skelett", () => {
  const z = mit({ typ: "skelett", steht: 99 });
  let n = laufe(Kern.tick({ ...z, geschosse: [treffer(z.gegner[0])] }, []), W.liegtSchutz + 2);
  assert.ok(n.gegner[0].liegt > 0);
  n = laufe({ ...n, geschosse: [treffer(n.gegner[0], 1)] }, 6);
  assert.equal(n.gegner.length, 0);
});

test("Wenn der Schimmelpilz eine Figur in Reichweite hat, dann kommt seine Wolke mit Vorlauf und tut vorher nichts", () => {
  let z = held(mit({ typ: "pilz", takt: 2, x: 10.5, y: 6 }), { x: 10.5, y: 8 });
  z = laufe(z, 3);
  const p = z.pfuetzen.find((q) => q.art === "sporen");
  assert.ok(p && p.vor > 30);
  assert.equal(laufe(z, 20).spieler[0].herzen, 99);
  assert.ok(laufe(z, 70).spieler[0].herzen < 99);
});

test("Wenn ein Endgegner im Dark Mode kämpft, dann kündigt er seinen neuen Angriff an", () => {
  const gesehen = {};
  for (let s = 0; s < 4; s++) {
    let z = held(wach(level({ dunkel: s, boss: true })));
    const typ = Kern.SCHULEN[s].endgegner;
    assert.ok(z.gegner.some((g) => g.typ === typ && g.untot), typ);
    for (let k = 0; k < 900 && !gesehen[typ]; k++) {
      z = Kern.tick(held(z), []);
      const g = z.gegner.find((q) => q.typ === typ);
      if (g && g.zusatz && g.zusatz.vor > 0 && g.zusatz.orte.length > 0 || (z.pfuetzen || []).some((p) => ["schimmel", "nullstelle"].includes(p.art) && p.vor > 30)) gesehen[typ] = true;
    }
  }
  assert.deepEqual(Object.keys(gesehen).sort(), Kern.SCHULEN.map((s) => s.endgegner).sort());
});

test("Wenn das Mathe-Finale im Dark Mode geschafft ist, dann wartet die Schule selbst; erst durch ihr Maul ist der Run gewonnen", () => {
  let z = held(wach(level({ dunkel: "ende" })));
  assert.ok(z.dunkel.ende && z.gegner[0].typ === "schule" && z.raum.tuerenZu);
  const arten = new Set();
  for (const anteil of [0.95, 0.5, 0.2]) {
    z = { ...z, gegner: z.gegner.filter((g) => g.typ === "schule").map((g) => ({ ...g, leben: g.lebenMax * anteil })) };
    for (let k = 0; k < 2600; k++) { z = Kern.tick(held(z), []); const g = z.gegner.find((q) => q.typ === "schule"); if (g.angriff) arten.add(g.angriff.art); if (g.ruf) arten.add("ruf"); }
  }
  assert.deepEqual([...arten].sort(), ["lampen", "papier", "ruf", "waende", "zunge"]);
  z = held({ ...z, gegner: z.gegner.filter((g) => g.typ === "schule").map((g) => ({ ...g, leben: 0.01, schutz: 0 })), geschosse: [], pfuetzen: [] }, { x: 9.5, y: 6.5 });
  const g = z.gegner[0];
  z = laufe({ ...z, geschosse: [treffer({ x: g.x, y: g.y + 1 })] }, 5);
  assert.ok(!z.gegner.some((q) => q.typ === "schule"), "besiegt");
  for (let k = 0; k < 900 && z.phase !== "sieg"; k++) z = Kern.tick(held(z), [{ oben: true, wahl: 0 }]);
  assert.equal(z.phase, "sieg");
  assert.ok((z.neuFreigeschaltet || []).concat(z.freigeschaltet || []).includes("nachtschueler"), "der Nachtschüler ist frei");
});

test("Wenn die Aufzählung der dunklen Gegenstände gelesen wird, dann hat jeder einen Haken, ein Bild, und keiner kommt im normalen Run vor", () => {
  const namen = Object.keys(D.GEGENSTAENDE);
  assert.equal(namen.length, 8);
  for (const n of namen) {
    const d = Kern.SCHAETZE[n];
    assert.ok(/aber/.test(d.beschreibung), n);
    assert.ok(d.schule > Kern.SCHULEN.length, n);
    assert.ok(Bilder.uebersicht().some((b) => b.name === "ding-" + n), n);
  }
});

test("Wenn im Koop jemand den Dark Mode startet, dann gilt er für alle; wer ausgestiegen ist, bleibt draußen", () => {
  const z = sieg(3), raus = { ...z, spieler: z.spieler.map((s, k) => (k === 2 ? { ...s, raus: true, herzen: 0 } : s)) };
  const n = Kern.tick(raus, [{}, { wahl: W.eingabe }, {}]);
  assert.ok(n.szene && n.dunkel);
  assert.equal(n.spieler.length, 3);
  assert.ok(n.spieler[2].raus);
  assert.ok(level({ dunkel: "ende" }, 4).gegner[0].leben > level({ dunkel: "ende" }).gegner[0].leben * 2);
});

test("Wenn auf dem Sieg-Bildschirm N gedrückt oder der große Knopf angeklickt wird, dann kommt die Eingabe für den Dark Mode; er ist der größte Knopf", () => {
  const horcher = {}, lausche = (art, f) => { (horcher[art] = horcher[art] || []).push(f); };
  const leinwand = { addEventListener: lausche, ownerDocument: { querySelector: () => null, querySelectorAll: () => [], body: { classList: { add() {} } } }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280 }), style: { width: "1280px" } };
  const eingaben = Eingabe.starten({ addEventListener: lausche }, leinwand), z = sieg();
  for (const f of horcher.keydown) f({ code: "KeyN", preventDefault() {} });
  assert.equal(eingaben(z)[0].wahl, W.eingabe);
  assert.equal(eingaben(z)[0].wahl, undefined, "nur für einen Tick");
  const k = Zeichnen.siegKnoepfe(z), r = k.find((q) => q.art === "dunkel");
  for (const f of horcher.pointerdown) f({ pointerType: "mouse", button: 0, clientX: r.x + 20, clientY: r.y + 20 });
  assert.equal(eingaben(z)[0].wahl, W.eingabe);
  assert.ok(k.every((q) => q === r || q.b * q.h < r.b * r.h));
});

test("Wenn der Dark Mode läuft, dann klingt die Musik anders: eigenes Stück, langsamere Endgegner, eigener Schluss", () => {
  const boss = (s) => ({ ...wach(level({ dunkel: s, boss: true })), ruhe: 0 });
  assert.equal(Musik.stueckFuer(level({ dunkel: 0 })), "nachsitzen");
  assert.equal(Musik.stueckFuer(boss(2)), "boss_turmuhr~");
  assert.equal(Musik.stueckFuer({ ...level({ dunkel: "ende" }), ruhe: 0 }), "boss_schule");
  assert.equal(Musik.stueckFuer({ ...boss(2), phase: "sieg" }), "sieg_schulschluss");
  const audios = {};
  const a = Musik.abspieler({ neuesAudio: (url) => (audios[url] = { paused: true, play() { this.paused = false; }, pause() { this.paused = true; } }) });
  a.entsperren();
  for (let k = 0; k < 3; k++) a.schritt("boss_turmuhr~", false, 100);
  const x = audios["ton/musik/boss_turmuhr.mp3"];
  assert.ok(x && x.loop && x.playbackRate < 1 && x.preservesPitch === false && !x.paused);
});

test("Wenn im Dark Mode etwas geschieht, dann gibt es dafür einen Ton", () => {
  assert.deepEqual(Ton.ereignisse({ ...sieg(), tick: 5 }, { ...Kern.tick(sieg(), START), tick: 6 }), ["aufwachen"]);
  const z = mit({ typ: "vokabelheft", untot: true, liegt: 1 }), auf = { ...z, gegner: [{ ...z.gegner[0], liegt: 0 }] };
  assert.ok(Ton.ereignisse(z, auf).includes("untot_auf"));
  const s = level({ dunkel: "ende" }), an = (angriff) => ({ ...s, gegner: s.gegner.map((g) => ({ ...g, angriff })) });
  assert.ok(Ton.ereignisse(an({ art: "zunge", vor: 1, zungen: [] }), an({ art: "zunge", vor: 0, zungen: [] })).includes("zunge"));
  assert.ok(Ton.ereignisse(an(null), an({ art: "waende", vor: 80 })).includes("schule_bruell"));
});

test("Wenn der Debug-Modus an ist, dann hat er Knöpfe für alle Schulen, ihre Endgegner und die Schule selbst, die sich nicht überdecken", () => {
  assert.equal(Debug.NACHT.length, 9);
  for (const q of Debug.NACHT) assert.ok(level(q.level).dunkel, q.text);
  Debug.NACHT.forEach((q, k) => { if (k) assert.ok(q.x >= Debug.NACHT[k - 1].x + Debug.NACHT[k - 1].b); });
  const l = Debug.NACHT[8];
  assert.ok(l.x + l.b <= Debug.RUSH_KNOPF.x);
});

test("Wenn ein Gegner im Dark Mode gezeichnet wird, dann nennt die Grafik ein Bild, das es gibt", () => {
  const namen = new Set(Bilder.uebersicht().map((b) => b.name));
  for (const typ of Object.keys(D.TYPEN).filter((t) => t !== "schule")) for (const felder of [{}, { liegt: 50 }, { phase: "zielen" }, { nr: 2 }, { takt: 5 }]) {
    const b = Nacht.gegnerBild({ id: 1, typ, ...felder }, Kern.GEGNERTYPEN[typ], 100);
    assert.ok(namen.has(b), typ + " " + b);
  }
  for (const s of [...Kern.SCHULEN.map((q) => q.endgegner), "schule"]) assert.ok(namen.has(Nacht.portraet({ typ: s, untot: true })) && Nacht.ZEILE[s], s);
});
