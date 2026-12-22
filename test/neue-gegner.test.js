// Tests für die neuen Gegner der Schule 2 (#31): Beamer, Basketball, Farbtopf.
// Nahtstelle: nur Kern.neuesSpiel und Kern.tick (plus die Datensätze Kern.GEGNERTYPEN, THEMEN, SCHULEN). Zeichen im Raum: e = Beamer, u = Basketball, f = Farbtopf.
const { test, assert, Kern, ticks, ragtIn } = require("./hilfen.js");

const NEUE = ["beamer", "basketball", "farbtopf"];
const T = (typ) => Kern.GEGNERTYPEN[typ];
const SCHULE_2 = 1;

// Leerer Saal 20 x 12; Start links, Figur und Gegner werden je Test gesetzt.
const SAAL = (() => {
  const z = Array.from({ length: 12 }, (_, j) => (j === 0 || j === 11 ? "#".repeat(20) : "#" + ".".repeat(18) + "#"));
  return z.map((zeile, j) => (j === 5 ? zeile.slice(0, 3) + "S" + zeile.slice(4) : zeile));
})();
// Eine Szene in Schule 2: Figuren (hart im Nehmen) an den Orten, genau ein Gegner des Typs; die Ankunfts-Ruhe ist vorbei.
function szene(typ, ort, figuren, mehr = {}, raum = SAAL, schule = SCHULE_2) {
  const z = Kern.neuesSpiel(1, { phase: "spiel", raum, schule, spielerAnzahl: figuren.length });
  return {
    ...z, ruhe: 0, naechsteId: 1,
    spieler: z.spieler.map((s, k) => ({ ...s, x: figuren[k].x, y: figuren[k].y, herzen: figuren[k].herzen ?? 99, herzenMax: 99, unverwundbar: 0 })),
    gegner: [{ id: 0, typ, x: ort.x, y: ort.y, leben: 99, blinken: 0, aufmerksam: 99999, ...mehr }],
  };
}
const gegner0 = (z) => z.gegner[0];
// Läuft, bis die Bedingung gilt (höchstens n Ticks); liefert { z, n }
function bis(z, bedingung, n = 600) {
  let k = 0;
  for (; k < n && !bedingung(z); k++) z = Kern.tick(z, [{}]);
  return { z, n: k };
}

// ===== Datensatz und Auftreten =====
test("Wenn die neuen Typen beschrieben werden, dann hat jeder eigenes Muster, Leben, Schaden, Farbe und einen Platzhalter (Form, Buchstabe), alle voneinander und von den alten verschieden", () => {
  const alt = ["vokabelheft", "kopierer", "kolben", "spitzer"].map(T);
  const neu = NEUE.map(T);
  assert.equal(new Set(neu.map((t) => t.muster)).size, 3);
  for (const t of neu) {
    assert.ok(t.leben > 0 && t.schaden > 0 && t.radius > 0 && t.tempo > 0 && t.erfahrung > 0, t.name);
    assert.match(t.farbe, /^#[0-9a-f]{6}$/i);
    assert.ok(!alt.some((a) => a.farbe === t.farbe || a.muster === t.muster), t.name + " gleicht einem alten Typ");
    assert.ok(t.platzhalter && t.platzhalter.form && t.platzhalter.buchstabe.length === 1, t.name);
  }
  assert.equal(new Set(neu.map((t) => t.platzhalter.form)).size, 3, "drei verschiedene Formen");
  assert.equal(new Set(neu.map((t) => t.platzhalter.buchstabe)).size, 3);
});

test("Wenn die Themen beschrieben werden, dann haben nur die der Schule 2 die neuen Typen (jeder Typ in mindestens einem), die der Schule 1 keinen", () => {
  for (const k of Kern.SCHULEN[0].themen) for (const typ of NEUE) assert.equal(Kern.THEMEN[k].gegner[typ], undefined, k + " " + typ);
  for (const typ of NEUE) assert.ok(Kern.SCHULEN[1].themen.some((k) => Kern.THEMEN[k].gegner[typ] > 0), typ);
});

const ZEICHEN = { beamer: "e", basketball: "u", farbtopf: "f" };
const stockwerkZeichen = (z) => z.stockwerk.raeume.filter((r) => !r.ereignis).flatMap( /* Raumereignisse (#104) bringen eigene Gegner mit, siehe ereignisse.test.js */ (r) => [...r.kacheln.join("")]);
const SEEDS = Array.from({ length: 40 }, (_, k) => k * 7919 + 3);

test("Wenn Schule 2 erzeugt wird, dann kommen alle drei neuen Typen vor (über viele Seeds und Ebenen), in Schule 1 nie", () => {
  const zaehle = (schule) => {
    const n = { e: 0, u: 0, f: 0 };
    for (const seed of SEEDS) for (const ebene of [0, 1, 2]) for (const c of stockwerkZeichen(Kern.neuesSpiel(seed, { phase: "spiel", ebene, schule }))) if (c in n) n[c]++;
    return n;
  };
  const zwei = zaehle(1), eins = zaehle(0);
  for (const typ of NEUE) assert.ok(zwei[ZEICHEN[typ]] > 10, typ + " in Schule 2: " + zwei[ZEICHEN[typ]]);
  assert.deepStrictEqual(eins, { e: 0, u: 0, f: 0 });
});

test("Wenn die Gegner im Raum stehen, dann trägt jeder neue Typ sein Leben aus dem Datensatz mal den Faktoren der Schule 2 (aufgerundet)", () => {
  for (const typ of NEUE) {
    const raum = SAAL.map((zeile, j) => (j === 8 ? zeile.slice(0, 10) + ZEICHEN[typ] + zeile.slice(11) : zeile));
    const z = Kern.neuesSpiel(1, { phase: "spiel", ebene: 2, schule: 1, raum });
    assert.equal(z.gegner.length, 1);
    assert.equal(z.gegner[0].typ, typ);
    assert.equal(z.gegner[0].leben, Math.ceil(T(typ).leben * Kern.SCHULEN[1].faktoren.leben), typ);
  }
});

// ===== Beamer: Lichtkegel mit Vorlauf, dann kurzer Strahl =====
const FIGUR_HIER = { x: 12.5, y: 5.5 };
const BEAMER_ORT = { x: 6.5, y: 5.5 };
const kegelEnde = (z) => gegner0(z).phase === "strahl";
const letzterZielTick = (z) => gegner0(z).phase === "zielen" && gegner0(z).phaseTicks === 1; // im nächsten Tick beginnt der Strahl

test("Wenn der Beamer die Figur sieht, dann zielt er zuerst (Lichtkegel auf ihrem Platz, Vorlauf aus dem Datensatz) und die Figur verliert dabei kein Herz", () => {
  const z0 = szene("beamer", BEAMER_ORT, [FIGUR_HIER]);
  const { z: z1 } = bis(z0, (z) => gegner0(z).phase === "zielen", 5);
  assert.equal(gegner0(z1).phase, "zielen");
  assert.ok(Math.abs(gegner0(z1).zone.x - FIGUR_HIER.x) < 1e-9 && Math.abs(gegner0(z1).zone.y - FIGUR_HIER.y) < 1e-9, "Kegel liegt auf der Figur");
  const start = z1.tick;
  const { z: z2 } = bis(z1, letzterZielTick, 300);
  assert.equal(z2.spieler[0].herzen, 99, "während des Zielens kein Schaden");
  const z3 = Kern.tick(z2, [{}]);
  assert.equal(gegner0(z3).phase, "strahl");
  assert.ok(z3.tick - start >= T("beamer").vorlauf - 1 && z3.tick - start <= T("beamer").vorlauf + 1, "Vorlauf: " + (z3.tick - start));
});

test("Wenn der Strahl kommt und die Figur im Kegel stehen bleibt, dann verliert sie genau ein Herz und ist kurz unverwundbar", () => {
  const { z } = bis(szene("beamer", BEAMER_ORT, [FIGUR_HIER]), kegelEnde, 300);
  const nach = ticks(z, [{}], 3);
  assert.equal(nach.spieler[0].herzen, 99 - T("beamer").schaden);
  assert.ok(nach.spieler[0].unverwundbar > 0);
  const spaeter = ticks(nach, [{}], T("beamer").strahlDauer - 3);
  assert.equal(spaeter.spieler[0].herzen, 99 - T("beamer").schaden, "die Unverwundbarkeit hält den Strahl aus");
});

test("Wenn die Figur den Kegel während des Vorlaufs verlässt, dann trifft der Strahl sie nicht", () => {
  const { z } = bis(szene("beamer", BEAMER_ORT, [FIGUR_HIER]), (s) => gegner0(s).phase === "zielen", 5);
  const weg = { ...z, spieler: z.spieler.map((s) => ({ ...s, x: FIGUR_HIER.x + T("beamer").zoneRadius + 2 })) };
  const ende = ticks(bis(weg, kegelEnde, 300).z, [{}], T("beamer").strahlDauer);
  assert.equal(ende.spieler[0].herzen, 99);
  assert.equal(gegner0(ende).phase, "warten", "danach wartet er wieder");
  assert.equal(gegner0(ende).zone, null);
});

test("Wenn der Beamer nicht freie Sicht hat oder zu weit weg ist, dann zielt er in keinem einzigen Tick", () => {
  const mauer = SAAL.map((zeile, j) => (j >= 1 && j <= 10 ? zeile.slice(0, 9) + "#" + zeile.slice(10) : zeile));
  const faelle = [
    ["Wand dazwischen", szene("beamer", { x: 6.5, y: 5.5 }, [{ x: 12.5, y: 5.5 }], {}, mauer)],
    ["zu weit weg", szene("beamer", { x: 1.5, y: 5.5 }, [{ x: 18.5, y: 5.5 }])],
  ];
  for (const [name, start] of faelle) {
    let z = start;
    for (let t = 0; t < 200; t++) {
      z = Kern.tick(z, [{}]);
      assert.ok(gegner0(z).phase !== "zielen" && gegner0(z).phase !== "strahl", name + ": Tick " + t + " Phase " + gegner0(z).phase);
      assert.ok(!gegner0(z).zone, name + ": keine Zone");
    }
  }
});

test("Wenn der Strahl läuft, dann trifft er eine Figur, deren Rand die Zone berührt (Zonenradius plus Figurradius), und verfehlt eine knapp außerhalb", () => {
  const { z } = bis(szene("beamer", BEAMER_ORT, [FIGUR_HIER]), kegelEnde, 300);
  const zone = gegner0(z).zone, r = z.spieler[0].radius, davor = 99 - T("beamer").schaden; // die Figur im Kegel hat im ersten Strahl-Tick schon ein Herz verloren; die Probe setzt sie an den Rand
  const rand = (abstand) => ({ ...z, spieler: z.spieler.map((s) => ({ ...s, x: zone.x + abstand, y: zone.y, herzen: 99, unverwundbar: 0 })) });
  assert.equal(Kern.tick(rand(T("beamer").zoneRadius + r - 0.05), [{}]).spieler[0].herzen, davor, "am Rand drin: Treffer");
  assert.equal(Kern.tick(rand(T("beamer").zoneRadius + r + 0.05), [{}]).spieler[0].herzen, 99, "knapp draußen: kein Treffer");
});

test("Wenn der Beamer nach dem Strahl wartet, dann zielt er erst nach der Pause wieder", () => {
  const { z } = bis(szene("beamer", BEAMER_ORT, [{ x: 12.5, y: 5.5 }]), kegelEnde, 300);
  const danach = bis(z, (s) => gegner0(s).phase === "warten", 100).z;
  const wieder = bis(danach, (s) => gegner0(s).phase === "zielen", 300);
  assert.ok(wieder.n >= T("beamer").pause - 2, "Pause: " + wieder.n);
});

// ===== Basketball: kündigt an, rollt, beschleunigt, prallt ab =====
test("Wenn der Basketball die Figur bemerkt, dann wackelt er zuerst auf der Stelle (Vorlauf aus dem Datensatz, Richtung schon gemerkt) und rollt erst dann los", () => {
  const z0 = szene("basketball", { x: 4.5, y: 8.5 }, [{ x: 14.5, y: 3.5 }]);
  const { z: z1 } = bis(z0, (z) => gegner0(z).phase === "wackeln", 5);
  assert.equal(gegner0(z1).phase, "wackeln");
  assert.ok(Math.abs(Math.hypot(gegner0(z1).richtung.x, gegner0(z1).richtung.y) - 1) < 1e-6, "Richtung als Einheitsvektor");
  const ort = { x: gegner0(z1).x, y: gegner0(z1).y };
  const ende = bis(z1, (z) => gegner0(z).phase === "rollen", 300);
  assert.ok(ende.n >= T("basketball").vorlauf - 2 && ende.n <= T("basketball").vorlauf + 2, "Vorlauf: " + ende.n);
  assert.ok(Math.abs(gegner0(ende.z).x - ort.x) < 0.2 && Math.abs(gegner0(ende.z).y - ort.y) < 0.2, "bewegt sich beim Wackeln kaum");
  assert.equal(ende.z.spieler[0].herzen, 99);
});

test("Wenn der Basketball rollt, dann wird er schneller bis zum Tempo aus dem Datensatz und überschreitet es nie", () => {
  const rollend = szene("basketball", { x: 3.5, y: 8.5 }, [{ x: 17.5, y: 1.5 }], { phase: "rollen", phaseTicks: 0, rollTicks: 0, huepfer: 50, richtung: { x: 1, y: 0 } });
  let z = rollend, vorher = gegner0(z).x;
  const schritte = [];
  for (let t = 0; t < 40; t++) {
    z = Kern.tick(z, [{}]);
    schritte.push(Math.abs(gegner0(z).x - vorher));
    vorher = gegner0(z).x;
    if (Math.abs(gegner0(z).x - 3.5) > 6) break; // vor der Wand
  }
  assert.ok(schritte[schritte.length - 1] > schritte[0] * 1.3, "wird schneller: " + schritte[0] + " -> " + schritte[schritte.length - 1]);
  for (const s of schritte) assert.ok(s <= T("basketball").tempo * 1.2 * 1.2 + 1e-9, "nie über dem Tempo (mit Schul-Faktor)");
});

test("Wenn der Basketball im Erdgeschoss von Schule 2 rollt, dann ist er nie schneller als tempoMax aus dem Datensatz (höchstens 0,2 Kacheln je Tick, also kaum über Figurtempo)", () => {
  assert.ok(T("basketball").tempoMax > 0 && T("basketball").tempoMax <= 0.2, "tempoMax " + T("basketball").tempoMax);
  const z0 = Kern.neuesSpiel(1, { phase: "spiel", raum: SAAL, schule: SCHULE_2, ebene: 0 });
  const roll = { ...z0, ruhe: 0, naechsteId: 1, spieler: z0.spieler.map((s) => ({ ...s, x: 17.5, y: 1.5, herzen: 99, herzenMax: 99 })),
    gegner: [{ id: 0, typ: "basketball", x: 3.5, y: 8.5, leben: 99, blinken: 0, phase: "rollen", phaseTicks: 0, rollTicks: 0, huepfer: 50, richtung: { x: 1, y: 0 } }] };
  let z = roll, groesster = 0;
  for (let t = 0; t < 200; t++) {
    const v = gegner0(z);
    z = Kern.tick(z, [{}]);
    groesster = Math.max(groesster, Math.hypot(gegner0(z).x - v.x, gegner0(z).y - v.y));
  }
  assert.ok(groesster <= T("basketball").tempoMax + 1e-9, "größter Schritt " + groesster);
  assert.ok(groesster > 0.15, "er rollt trotzdem zügig: " + groesster);
});

test("Wenn der Basketball an eine Wand stößt, dann prallt er ab (Richtung gespiegelt), bleibt im Raum und zählt den Pralll", () => {
  const rollend = szene("basketball", { x: 16.5, y: 8.5 }, [{ x: 2.5, y: 1.5 }], { phase: "rollen", phaseTicks: 0, rollTicks: 60, huepfer: 3, richtung: { x: 1, y: 0 } });
  let z = rollend, praller = 0;
  for (let t = 0; t < 40; t++) {
    const vorher = gegner0(z).richtung;
    z = Kern.tick(z, [{}]);
    if (gegner0(z).richtung && vorher.x > 0 && gegner0(z).richtung.x < 0) praller++;
    assert.ok(gegner0(z).x < 19 - 0.3 + 1e-9 && gegner0(z).x > 1.3 - 1e-9, "im Raum: " + gegner0(z).x);
  }
  assert.equal(praller, 1);
  assert.equal(gegner0(z).huepfer, 2, "ein Prall weniger");
});

test("Wenn der Basketball alle Pralle gemacht hat, dann ruht er (erholen) und beginnt danach wieder mit dem Wackeln", () => {
  const rollend = szene("basketball", { x: 17.5, y: 8.5 }, [{ x: 2.5, y: 1.5 }], { phase: "rollen", phaseTicks: 0, rollTicks: 60, huepfer: 1, richtung: { x: 1, y: 0 } });
  const { z } = bis(rollend, (s) => gegner0(s).phase === "erholen", 60);
  assert.equal(gegner0(z).phase, "erholen");
  const still = ticks(z, [{}], 10);
  assert.ok(Math.abs(gegner0(still).x - gegner0(z).x) < 1e-9);
  const wieder = bis(z, (s) => gegner0(s).phase === "wackeln", 400);
  assert.ok(wieder.n >= T("basketball").erholung - 2, "Ruhe: " + wieder.n);
});

test("Wenn der Basketball die Figur berührt, dann verliert sie ein Herz und die Unverwundbarkeit schützt vor dem nächsten Treffer", () => {
  const z0 = szene("basketball", { x: 6.5, y: 5.5 }, [{ x: 8.5, y: 5.5 }], { phase: "rollen", phaseTicks: 0, rollTicks: 60, huepfer: 3, richtung: { x: 1, y: 0 } });
  const { z } = bis(z0, (s) => s.spieler[0].herzen < 99, 60);
  assert.equal(z.spieler[0].herzen, 99 - T("basketball").schaden);
  assert.ok(z.spieler[0].unverwundbar > 0);
});

// ===== Farbtopf: Klecks mit Vorlauf, dann Lache mit Restzeit =====
const FERN = { x: 17.5, y: 9.5 };
test("Wenn der Farbtopf läuft, dann lässt er im Takt aus dem Datensatz Lachen fallen: erst Vorlauf (kein Schaden), dann aktiv; die Liste ist klein und JSON-fähig", () => {
  const z0 = szene("farbtopf", { x: 3.5, y: 2.5 }, [{ x: 17.5, y: 9.5 }]);
  const { z, n } = bis(z0, (s) => (gegner0(s).lachen || []).length > 0, 400);
  assert.ok(n >= T("farbtopf").kleckseAlle - 2 && n <= T("farbtopf").kleckseAlle + 2, "erste Lache nach " + n);
  const l = gegner0(z).lachen[0];
  assert.deepStrictEqual(Object.keys(l).sort(), ["rest", "vor", "x", "y"]);
  assert.ok(l.vor > 0, "erst der Vorlauf");
  assert.ok(Math.abs(l.x - gegner0(z).x) < 1 && Math.abs(l.y - gegner0(z).y) < 1, "dort, wo er stand");
  const lang = ticks(z, [{}], 600);
  assert.ok(gegner0(lang).lachen.length <= T("farbtopf").lachenMax);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(gegner0(lang))), gegner0(lang));
});

test("Wenn eine Lache noch im Vorlauf ist, dann schadet sie nicht; danach verliert die Figur darin ein Herz, und nach der Restzeit ist sie weg", () => {
  const lache = { x: 10.5, y: 5.5, vor: 30, rest: 90 };
  const z0 = szene("farbtopf", { x: 17.5, y: 9.5 }, [{ x: 10.5, y: 5.5 }], { lachen: [lache], kleckseIn: 9999, tempo: 0 });
  const mitten = ticks(z0, [{}], 25);
  assert.equal(mitten.spieler[0].herzen, 99, "im Vorlauf kein Schaden");
  const aktiv = ticks(mitten, [{}], 10);
  assert.equal(aktiv.spieler[0].herzen, 99 - T("farbtopf").schaden);
  const weg = ticks(aktiv, [{}], 100);
  assert.deepStrictEqual(gegner0(weg).lachen, []);
  assert.equal(ticks({ ...weg, spieler: weg.spieler.map((s) => ({ ...s, unverwundbar: 0 })) }, [{}], 3).spieler[0].herzen, weg.spieler[0].herzen, "weg heißt: kein Schaden mehr");
});

test("Wenn eine Lache noch einen Tick Vorlauf hat, dann schadet sie noch nicht; im Tick danach (Vorlauf 0) verliert die Figur darin ein Herz", () => {
  const z0 = szene("farbtopf", { x: 17.5, y: 9.5 }, [{ x: 10.5, y: 5.5 }], { lachen: [{ x: 10.5, y: 5.5, vor: 3, rest: 90 }], kleckseIn: 9999, tempo: 0 });
  assert.equal(ticks(z0, [{}], 2).spieler[0].herzen, 99, "nach 2 Ticks ist der Vorlauf bei 1");
  assert.equal(ticks(z0, [{}], 3).spieler[0].herzen, 99 - T("farbtopf").schaden, "nach 3 Ticks ist er bei 0");
});

test("Wenn die Figur außerhalb der Lache steht, dann passiert nichts", () => {
  const z0 = szene("farbtopf", { x: 17.5, y: 9.5 }, [{ x: 4.5, y: 2.5 }], { lachen: [{ x: 10.5, y: 5.5, vor: 0, rest: 90 }], kleckseIn: 9999 });
  assert.equal(ticks(z0, [{}], 60).spieler[0].herzen, 99);
});

// ===== Koop, Schaden an der Zone, tote Figuren =====
test("Wenn im Koop beide Figuren im Kegel stehen, dann verlieren beide ein Herz; ein Geist (0 Herzen) wird nicht getroffen und nicht gezielt", () => {
  const z0 = szene("beamer", BEAMER_ORT, [{ x: 12.5, y: 5.5 }, { x: 12.5, y: 6.0 }]);
  const { z } = bis(z0, kegelEnde, 300);
  const nach = ticks(z, [{}, {}], 3);
  assert.deepStrictEqual(nach.spieler.map((s) => s.herzen), [98, 98]);
  const geist = szene("beamer", BEAMER_ORT, [{ x: 12.5, y: 5.5, herzen: 0 }, { x: 4.5, y: 9.5 }]);
  const a = bis(geist, (s) => gegner0(s).phase === "zielen", 300).z;
  assert.ok(Math.abs(gegner0(a).zone.x - 4.5) < 1e-9 && Math.abs(gegner0(a).zone.y - 9.5) < 1e-9, "zielt auf die lebende Figur");
  assert.equal(ticks(a, [{}, {}], 120).spieler[0].herzen, 0);
});

test("Wenn die Ankunfts-Ruhe läuft, dann richtet auch ein bereits aktiver Strahl keinen Schaden an", () => {
  const { z } = bis(szene("beamer", BEAMER_ORT, [{ x: 12.5, y: 5.5 }]), letzterZielTick, 300);
  assert.equal(ticks({ ...z, ruhe: 10 }, [{}], 5).spieler[0].herzen, 99);
});

test("Wenn der Beamer besiegt wird, dann verschwindet sein Strahl sofort", () => {
  const { z } = bis(szene("beamer", BEAMER_ORT, [{ x: 12.5, y: 5.5 }]), letzterZielTick, 300);
  const tot = Kern.tick({ ...z, gegner: z.gegner.map((g) => ({ ...g, leben: 0 })), spieler: z.spieler.map((s) => ({ ...s, unverwundbar: 0 })) }, [{}]);
  assert.equal(tot.gegner.length, 0);
  assert.equal(tot.spieler[0].herzen, 99);
});

// ===== Nie in einer festen Kachel =====
const HINDERNISRAUM = [
  "####################",
  "#..................#",
  "#..oo..........oo..#",
  "#..oo..........oo..#",
  "#........oo........#",
  "#..S.....oo........#",
  "#..................#",
  "#..oo..........oo..#",
  "#..................#",
  "#..................#",
  "#..................#",
  "####################",
];
test("Wenn die neuen Gegner sich in einem Raum mit Tischen bewegen, dann ragt keiner je in eine feste Kachel (Tisch, Wand)", () => {
  const fest = [];
  HINDERNISRAUM.forEach((zeile, j) => [...zeile].forEach((c, i) => { if (c === "#" || c === "o") fest.push([i, j]); }));
  for (const typ of NEUE) {
    let z = szene(typ, { x: 6.5, y: 8.5 }, [{ x: 12.5, y: 2.5 }], {}, HINDERNISRAUM);
    for (let t = 0; t < 1200; t++) {
      z = Kern.tick(z, [{}]);
      for (const g of z.gegner) for (const [i, j] of fest) assert.ok(!ragtIn(g, i, j), `${typ} Tick ${t}: (${g.x}, ${g.y}) steckt in (${i}, ${j})`);
    }
  }
});

// ===== Determinismus, JSON =====
test("Wenn dieselbe Szene zweimal läuft, dann ist der Zustand gleich und JSON-fest; ein Zustand aus JSON läuft genauso weiter", () => {
  for (const typ of NEUE) {
    const start = szene(typ, { x: 5.5, y: 8.5 }, [{ x: 13.5, y: 4.5 }, { x: 14.5, y: 6.5 }]);
    const a = ticks(start, [{}, {}], 500), b = ticks(start, [{}, {}], 500);
    assert.deepStrictEqual(a, b, typ);
    const mitte = ticks(start, [{}, {}], 250);
    const wieder = JSON.parse(JSON.stringify(mitte));
    assert.deepStrictEqual(wieder, mitte, typ + ": JSON-fest");
    assert.deepStrictEqual(ticks(wieder, [{}, {}], 250), a, typ + ": läuft nach JSON gleich weiter");
  }
});

test("Wenn die Szene in Schule 1 (statt 2) gespielt wird, dann gelten dieselben Muster, aber das Tempo ist nicht höher als in Schule 2", () => {
  for (const typ of ["farbtopf", "basketball"]) {
    const weg = (schule) => { const z = ticks(szene(typ, { x: 3.5, y: 2.5 }, [{ x: 17.5, y: 9.5 }], { phase: "rollen", richtung: { x: 1, y: 0 }, rollTicks: 60, huepfer: 9 }, SAAL, schule), [{}], 15); return gegner0(z).x - 3.5; };
    assert.ok(weg(0) <= weg(1) + 1e-9, typ);
  }
});
