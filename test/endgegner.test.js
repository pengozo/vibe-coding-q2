// Tests für den Spielkern (endgegner). Nahtstelle: nur Kern.neuesSpiel und Kern.tick. Gemeinsame Helfer: test/hilfen.js
const { test, assert, Kern, RECHTS, ticks, TESTRAUM, spiel, BESTAETIGEN, lauf, auf, heft, stockwerk, bis, besiege, nachRechts, wechselt, mit, SEEDS, tuerenVon, TREPPENRAUM, mitTreppe, aufTreppe, alleKacheln, gegnerZeichen, mitTestthema, bossRaum, bossKampf, glocke, mitLeben, ohneRuhe, ALARM_LEBEN, vollAusgebaut, vorDerTuer, bossBesiegt } = require("./hilfen.js");

const BOSS_START = bossRaum([3, 5, "S"], [19, 5, "T"]);
const BOSS_AUSGANG = bossRaum([0, 5, "T"], [16, 5, "B"], [19, 5, "X"]);
const BOSS_ETAGE = [{ gitter: { x: 0, y: 0 }, kacheln: BOSS_START, typ: "start" }, { gitter: { x: 1, y: 0 }, kacheln: BOSS_AUSGANG, typ: "ausgang" }];
const bossEtage = () => Kern.neuesSpiel(1, { phase: "spiel", ebene: 0, stockwerk: BOSS_ETAGE });
test("Wenn der Spieler den Ausgangsraum betritt, dann ist die Schulglocke da, kein anderer Gegner, und die Türen sind zu", () => {
  const z = nachRechts(bossEtage());
  assert.equal(z.stockwerk.aktuell, 1);
  assert.deepStrictEqual(z.gegner.map((g) => g.typ), ["schulglocke"]);
  assert.equal(z.raum.tuerenZu, true);
  assert.equal(glocke(z).leben > 20, true, "viel Leben");
});

test("Wenn die Ausgangstür zu ist, dann kommt die Figur nicht hindurch", () => {
  const z = bis(ohneRuhe(vorDerTuer({ ...bossKampf(), gegner: bossKampf().gegner.map((g) => ({ ...g, x: 5.5, y: 2.5 })) })), RECHTS, (s) => s.phase !== "spiel", 100);
  assert.equal(z.phase, "spiel");
  assert.ok(z.spieler[0].x < 19);
});

test("Wenn die Schulglocke lebt, dann steht sie am Anfang ruhig und greift erst nach der Ankunfts-Ruhe an", () => {
  const z0 = nachRechts(bossEtage());
  const ruhig = ticks(z0, [{}], 30);
  assert.equal(ruhig.geschosse.length, 0);
  assert.equal(glocke(ruhig).x, glocke(z0).x);
});

test("Wenn die Schulglocke in der ruhigen Phase angreift, dann entstehen Geschosse der Gegner, die nur die Figur treffen", () => {
  let z = ohneRuhe(bossKampf());
  let gesehen = 0;
  for (let n = 0; n < 400; n++) {
    z = Kern.tick(z, [{}]);
    gesehen = Math.max(gesehen, z.geschosse.length);
  }
  assert.ok(gesehen >= 5, "eine Welle aus mehreren Geschossen");
  assert.ok(z.geschosse.every((g) => g.von === "gegner"));
  assert.equal(glocke(z).leben, glocke(bossKampf()).leben, "eigene Geschosse verletzen sie nicht");
});

test("Wenn die Leben der Glocke genau die Hälfte sind, dann bleibt sie in Phase 1; darunter wechselt sie in Phase 2 'alarm'", () => {
  const voll = glocke(bossKampf()).leben;
  const halb = Kern.tick(mitLeben(ohneRuhe(bossKampf()), voll / 2), [{}]);
  const drunter = Kern.tick(mitLeben(ohneRuhe(bossKampf()), voll / 2 - 1), [{}]);
  assert.notEqual(glocke(halb).phase, "alarm");
  assert.equal(glocke(drunter).phase, "alarm");
  assert.equal(glocke(Kern.tick(ohneRuhe(bossKampf()), [{}])).phase, "ruhig");
});

test("Wenn ein Treffer die Glocke unter die Hälfte bringt, dann ist sie im nächsten Tick im Alarm", () => {
  const voll = glocke(bossKampf()).leben;
  let z = mitLeben(ohneRuhe(bossKampf()), voll / 2 + 1);
  z = { ...z, spieler: z.spieler.map((s) => ({ ...s, x: 15, y: 5.5 })) };
  z = bis(z, [{ schlagen: true, ziel: { x: 16.5, y: 5.5 } }], (s) => glocke(s).leben <= voll / 2 - 1, 60);
  assert.equal(glocke(Kern.tick(z, [{}])).phase, "alarm");
});

test("Wenn die Glocke im Alarm ist, dann greift sie öfter und mit mindestens so großen Wellen an wie in Phase 1", () => {
  // Eine Welle = der Tick, in dem mindestens 3 Geschosse mehr in der Luft sind als im Tick davor
  const zaehle = (leben) => {
    let z = mitLeben(ohneRuhe(bossKampf()), leben);
    let wellen = 0;
    let summe = 0;
    for (let n = 0; n < 600; n++) {
      const naechst = Kern.tick(z, [{}]);
      const dazu = naechst.geschosse.length - z.geschosse.length;
      if (dazu >= 3) { wellen++; summe += dazu; }
      z = naechst;
    }
    return { wellen, summe };
  };
  const voll = glocke(bossKampf()).leben;
  const ruhig = zaehle(voll);
  const alarm = zaehle(Math.floor(voll / 2) - 1);
  assert.ok(ruhig.wellen >= 2, "Phase 1 greift in Abständen an");
  assert.ok(alarm.wellen > ruhig.wellen, "mehr Wellen");
  assert.ok(alarm.summe / alarm.wellen >= ruhig.summe / ruhig.wellen, "mindestens so große Wellen");
});

test("Wenn die Glocke besiegt ist, dann ist die Ausgangstür offen und die Figur kommt hindurch", () => {
  let z = ohneRuhe(bossKampf());
  z = mitLeben({ ...z, spieler: z.spieler.map((s) => ({ ...s, x: 15, y: 5.5 })) }, 1);
  z = bis(z, [{ schlagen: true, ziel: { x: 16.5, y: 5.5 } }], (s) => s.gegner.length === 0, 60);
  assert.equal(z.gegner.length, 0);
  assert.equal(Kern.tick(z, [{}]).raum.tuerenZu, false);
  assert.notEqual(z.phase, "sieg", "noch nicht im Sieg: erst durch die Tür");
});

test("Wenn die Figur durch die offene Ausgangstür geht, dann ist das Spiel in der Phase sieg", () => {
  const z = bis(bossBesiegt(), RECHTS, (s) => s.phase !== "spiel", 100);
  assert.equal(z.phase, "sieg");
  assert.equal(z.ebene, 0);
});

test("Wenn die Glocke noch lebt, dann bleibt die Phase spiel, auch wenn die Figur an der Tür steht", () => {
  const z = ticks(vorDerTuer(ohneRuhe(bossKampf())), RECHTS, 30);
  assert.equal(z.phase, "spiel");
});

test("Wenn die Phase sieg ist, dann bewegt sich nichts mehr und tick zählt nicht weiter", () => {
  const sieg = bis(bossBesiegt(), RECHTS, (s) => s.phase === "sieg", 100);
  const spaeter = ticks(sieg, [{ rechts: true, schlagen: true, werfen: true, ziel: { x: 1, y: 1 }, pause: true }], 20);
  assert.deepStrictEqual({ ...spaeter, sperre: 0 }, { ...sieg, sperre: 0 });
});

test("Wenn die Phase sieg ist, dann startet erst nach der Sperre eine Bestätigung einen neuen Run", () => {
  const sieg = bis(bossBesiegt(), RECHTS, (s) => s.phase === "sieg", 100);
  assert.ok(sieg.sperre > 0);
  assert.equal(Kern.tick(sieg, BESTAETIGEN).phase, "sieg", "gesperrt");
  const frei = ticks(sieg, [{}], sieg.sperre);
  const neu = Kern.tick(frei, BESTAETIGEN);
  assert.equal(neu.phase, "spiel");
  assert.equal(neu.ebene, 2);
  assert.equal(neu.spieler[0].stufe, 1);
  assert.equal(neu.spieler[0].herzen, 3);
});

test("Wenn ein neuer Run beginnt, dann ist die Statistik wieder auf null", () => {
  const sieg = { ...bis(bossBesiegt(), RECHTS, (s) => s.phase === "sieg", 100), sperre: 0 };
  const neu = Kern.tick({ ...sieg, statistik: { ticks: 5000, besiegt: 12 } }, BESTAETIGEN);
  assert.deepStrictEqual(neu.statistik, { ticks: 0, besiegt: 0 });
});

test("Wenn ein Spiel startet, dann steht die Statistik auf null", () => {
  assert.deepStrictEqual(Kern.neuesSpiel(5).statistik, { ticks: 0, besiegt: 0 });
});

test("Wenn das Spiel läuft, dann zählt die Statistik jeden Tick der Zeit", () => {
  const z = ticks(spiel(TESTRAUM), [{}], 25);
  assert.equal(z.statistik.ticks, 25);
});

test("Wenn Pause oder Stufenwahl ist, dann zählt die Zeit nicht", () => {
  const z = ticks(spiel(TESTRAUM), [{}], 10);
  const pause = ticks(Kern.tick(z, [{ pause: true }]), [{}], 30);
  assert.equal(pause.phase, "pause");
  assert.equal(pause.statistik.ticks, 10);
  const wahl = ticks({ ...z, phase: "levelup", auswahl: ["spurt"], wahlSpieler: 0 }, [{}], 30);
  assert.equal(wahl.statistik.ticks, 10);
  assert.equal(ticks(Kern.tick(pause, [{ pause: true }]), [{}], 5).statistik.ticks, 15);
});

test("Wenn ein Gegner besiegt wird, dann zählt die Statistik ihn genau einmal; im Titel und bei Vorbei zählt nichts", () => {
  const z = Kern.neuesSpiel(1, { raum: ["##########", "#S.....v.#", "##########"], phase: "spiel" });
  const nah = { ...z, spieler: z.spieler.map((s) => ({ ...s, x: 5.5 })), gegner: z.gegner.map((g) => ({ ...g, x: 6.5 })) };
  const fertig = besiege(nah);
  assert.equal(fertig.statistik.besiegt, 1);
  assert.equal(ticks(fertig, [{}], 20).statistik.besiegt, 1);
  assert.equal(ticks(Kern.neuesSpiel(1), [{}], 20).statistik.ticks, 0);
  const tot = { ...fertig, phase: "vorbei", sperre: 99 };
  assert.equal(ticks(tot, [{}], 10).statistik.ticks, fertig.statistik.ticks);
});

test("Wenn zwei Gegner im selben Tick fallen, dann zählt die Statistik beide", () => {
  const z = Kern.neuesSpiel(1, { raum: ["##########", "#S.....vv#", "##########"], phase: "spiel" });
  const tick = Kern.tick({ ...z, gegner: z.gegner.map((g) => ({ ...g, leben: 0 })) }, [{}]);
  assert.equal(tick.statistik.besiegt, 2);
});

test("Wenn die Figur das Stockwerk wechselt, dann nimmt sie die Statistik mit", () => {
  const z0 = { ...aufTreppe(mitTreppe(TREPPENRAUM, 2)), statistik: { ticks: 777, besiegt: 4 } };
  const z = Kern.tick(z0, [{}]);
  assert.equal(z.ebene, 1);
  assert.deepStrictEqual(z.statistik, { ticks: 778, besiegt: 4 });
});

test("Wenn die Figur durch eine Tür den Raum wechselt, dann bleibt die Statistik erhalten", () => {
  const z = nachRechts({ ...bossEtage(), statistik: { ticks: 100, besiegt: 3 } });
  assert.equal(z.stockwerk.aktuell, 1);
  assert.equal(z.statistik.besiegt, 3);
  assert.ok(z.statistik.ticks >= 100);
});

test("Wenn die Glocke besiegt wird, dann zählt sie in der Statistik", () => {
  let z = ohneRuhe(bossKampf());
  z = mitLeben({ ...z, spieler: z.spieler.map((s) => ({ ...s, x: 15, y: 5.5 })) }, 1);
  z = bis(z, [{ schlagen: true, ziel: { x: 16.5, y: 5.5 } }], (s) => s.gegner.length === 0, 60);
  assert.equal(z.statistik.besiegt, 1);
});

test("Wenn die Figur im Koop durch die Ausgangstür geht, dann gewinnt die Gruppe; eine ausgeschiedene Figur an der Tür zählt nicht", () => {
  const z0 = bossBesiegt();
  const zwei = (a, b) => ({ ...z0, spieler: [{ ...z0.spieler[0], ...a }, { ...z0.spieler[0], ...b }] });
  const nurTote = zwei({ x: 3.5, y: 5.5 }, { x: 19.5, y: 5.5, herzen: 0 });
  assert.equal(Kern.tick(nurTote, [{}, {}]).phase, "spiel");
  const einer = zwei({ x: 3.5, y: 5.5 }, { x: 19.5, y: 5.5 });
  assert.equal(Kern.tick(einer, [{}, {}]).phase, "sieg");
});

test("Wenn die Glocke kämpft, dann liegt sie nie in einer festen Kachel (auch nicht im Ansturm gegen die Wand)", () => {
  let z = mitLeben(ohneRuhe(bossKampf()), ALARM_LEBEN);
  z = { ...z, spieler: z.spieler.map((s) => ({ ...s, x: 18.5, y: 1.5 })) };
  for (let n = 0; n < 1500; n++) {
    z = Kern.tick(z, [{}]);
    for (const g of [glocke(z)]) { // (die Helfer sind kleiner; hier zählt der Radius der Glocke)
      const r = 0.8 - 1e-6;
      for (const [dx, dy] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
        const c = z.raum.kacheln[Math.floor(g.y + dy)][Math.floor(g.x + dx)];
        assert.ok(c !== "#" && c !== "o" && !(c === "X" && z.raum.tuerenZu), `Tick ${n}: Glocke in ${c}`);
      }
    }
  }
});

test("Wenn die Glocke im Alarm ist, dann stürmt sie in Abständen (sie wechselt dabei den Ort schneller als sonst)", () => {
  let z = mitLeben(ohneRuhe(bossKampf()), ALARM_LEBEN);
  let schnell = 0;
  for (let n = 0; n < 600; n++) {
    const alt = glocke(z);
    z = Kern.tick(z, [{}]);
    if (Math.hypot(glocke(z).x - alt.x, glocke(z).y - alt.y) > 0.1) schnell++;
  }
  assert.ok(schnell >= 10, "mindestens ein Sturm");
});

test("Wenn die Glocke kämpft, dann ist der Verlauf deterministisch, JSON-fähig und verändert den alten Zustand nicht", () => {
  const lauf = () => {
    let z = mitLeben(ohneRuhe(bossKampf()), 8);
    for (let n = 0; n < 400; n++) {
      const alt = JSON.stringify(z);
      const neu = Kern.tick(z, [{ links: n % 50 < 25, rechts: n % 50 >= 25 }]);
      assert.equal(JSON.stringify(z), alt, "Tick " + n + " verändert den alten Zustand");
      z = neu;
    }
    return z;
  };
  const a = lauf();
  assert.deepStrictEqual(a, lauf());
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), a);
});

test("Wenn die Geschosse der Glocke fliegen, dann verletzen sie nur die Figur und nie andere Gegner", () => {
  const z = Kern.neuesSpiel(1, { raum: bossRaum([3, 5, "S"], [16, 5, "B"], [10, 5, "v"], [19, 5, "X"]), phase: "spiel", ebene: 0 });
  let s = { ...z, spieler: z.spieler.map((f) => ({ ...f, herzen: 99, herzenMax: 99 })) };
  const heft = s.gegner.find((g) => g.typ === "vokabelheft");
  const leben = heft.leben;
  for (let n = 0; n < 300; n++) {
    s = Kern.tick(s, [{}]);
    const h = s.gegner.find((g) => g.id === heft.id);
    if (h) assert.equal(h.leben, leben);
  }
  assert.ok(s.spieler[0].herzen < 99, "mindestens ein Treffer auf die Figur");
});

test("Wenn die Glocke lebt, dann geht sie bei Bewegung und Angriff nie durch die Wand: Geschosse verschwinden an Wänden", () => {
  let z = ohneRuhe(bossKampf());
  for (let n = 0; n < 600; n++) {
    z = Kern.tick(z, [{}]);
    assert.ok(z.geschosse.every((g) => z.raum.kacheln[Math.floor(g.y)][Math.floor(g.x)] !== "#"));
  }
});

// Bot: zum Ausgangsraum, die Glocke mit Schlägen besiegen, durch die Tür
function ausgangsBot(z) {
  const s = z.spieler[0];
  if (z.phase === "levelup") return [{ wahl: 0 }];
  const g = glocke(z);
  if (z.stockwerk.aktuell === 0) return [{ rechts: true }];
  if (!g) return [{ rechts: s.x < 19.5, oben: s.y > 5.6, unten: s.y < 5.4 }];
  const dx = g.x - s.x;
  const dy = g.y - s.y;
  return [{ rechts: dx > 1.0, links: dx < -1.0, unten: dy > 0.2, oben: dy < -0.2, schlagen: Math.hypot(dx, dy) < 1.6, werfen: true, ziel: { x: g.x, y: g.y } }];
}

test("Wenn ein Bot durch den Ausgangsraum geht und die Glocke besiegt, dann endet der Run im Sieg mit Zeit und Zählung", () => {
  let z = Kern.neuesSpiel(1, { phase: "spiel", ebene: 0, stockwerk: BOSS_ETAGE });
  z = vollAusgebaut(z); // mit Startwerten dauert der Kampf Minuten; die Dauer des Kampfes testen die Tests zu #26
  const phasen = new Set();
  for (let n = 0; n < 9000 && z.phase !== "sieg"; n++) {
    const alt = JSON.stringify(z);
    const neu = Kern.tick(z, ausgangsBot(z));
    assert.equal(JSON.stringify(z), alt);
    z = neu;
    if (glocke(z)) phasen.add(glocke(z).phase);
  }
  assert.equal(z.phase, "sieg");
  assert.deepStrictEqual([...phasen].sort(), ["alarm", "pausenklingel", "ruhig"], "alle drei Phasen wurden durchlaufen");
  assert.ok(z.statistik.besiegt >= 1, "die Glocke zählt (und gerufene Helfer, die der Bot besiegt hat)");
  assert.ok(z.statistik.ticks > 100 && z.statistik.ticks === z.tick, "Zeit = alle Ticks (kein Pausieren)");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(z)), z);
});

test("Wenn das Erdgeschoss erzeugt wird, dann hat der Ausgangsraum genau eine Glocke und eine Ausgangstür, aber keinen anderen Gegner", () => {
  for (const seed of SEEDS.slice(0, 100)) {
    const raum = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0 }).stockwerk.raeume.find((r) => r.typ === "ausgang");
    const zeichen = [...raum.kacheln.join("")];
    assert.equal(zeichen.filter((c) => c === "B").length, 1, "Seed " + seed);
    assert.equal(zeichen.filter((c) => c === "X").length, 1, "Seed " + seed);
    assert.equal(zeichen.filter((c) => "vkwa".includes(c)).length, 0, "Seed " + seed);
  }
});

test("Wenn ein Stockwerk über der Erde erzeugt wird, dann gibt es weder Glocke noch Ausgangstür", () => {
  for (const seed of SEEDS.slice(0, 60)) {
    const z = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 1 + (seed % 2) });
    assert.ok(alleKacheln(z).every((k) => k.c !== "B" && k.c !== "X"), "Seed " + seed);
  }
});

test("Wenn die Ausgangstür erzeugt wird, dann liegt sie in der Randwand ohne Nachbartür und die Glocke steht frei davor", () => {
  for (const seed of SEEDS.slice(0, 150)) {
    const raum = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0 }).stockwerk.raeume.find((r) => r.typ === "ausgang");
    const k = raum.kacheln;
    const j = k.findIndex((zeile) => zeile.includes("X"));
    const i = k[j].indexOf("X");
    assert.ok(j === 0 || j === k.length - 1 || i === 0 || i === k[0].length - 1, "Seed " + seed + ": X am Rand");
    const b = k.findIndex((zeile) => zeile.includes("B"));
    const bi = k[b].indexOf("B");
    for (let y = b - 1; y <= b + 1; y++) for (let x = bi - 1; x <= bi + 1; x++) assert.ok(!"#o".includes(k[y][x]), "Seed " + seed + ": Platz für die Glocke");
    assert.ok(Math.hypot(i - bi, j - b) >= 2.5, "Seed " + seed + ": Glocke vor der Tür");
  }
});

test("Wenn der Ausgangsraum betreten wird, dann lässt sich die Ausgangstür von der Eingangstür aus ohne die Glocke erreichen (Weg frei)", () => {
  for (const seed of SEEDS.slice(0, 80)) {
    const z = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0 });
    const raum = z.stockwerk.raeume.find((r) => r.typ === "ausgang");
    const k = raum.kacheln;
    const feld = (i, j) => (k[j] && k[j][i]) || "#";
    const tuer = [].concat(...k.map((zeile, j) => [...zeile].map((c, i) => ({ c, i, j })))).find((e) => e.c === "T");
    const ziel = [].concat(...k.map((zeile, j) => [...zeile].map((c, i) => ({ c, i, j })))).find((e) => e.c === "X");
    const gesehen = new Set([tuer.j * 100 + tuer.i]);
    const warte = [tuer];
    for (let n = 0; n < warte.length; n++) {
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const i = warte[n].i + di;
        const j = warte[n].j + dj;
        if (gesehen.has(j * 100 + i) || "#o".includes(feld(i, j))) continue;
        gesehen.add(j * 100 + i);
        warte.push({ i, j });
      }
    }
    assert.ok(gesehen.has(ziel.j * 100 + ziel.i), "Seed " + seed);
  }
});

// ===== Hotfix: Stockwerk-Felder beim Raumwechsel (Review zu #15/#16) =====
// Die Figur steht in einer Tür des Startraums (ohne Gegner, Türen offen); ein Tick führt in den Nachbarraum.
function durchErsteTuer(seed, ebene) {
  const z = Kern.neuesSpiel(seed, { phase: "spiel", ebene });
  const tuer = tuerenVon(z.raum.kacheln)[0];
  const inTuer = { ...z, gegner: [], raum: { ...z.raum, tuerenZu: false }, spieler: z.spieler.map((s) => ({ ...s, x: tuer.i + 0.5, y: tuer.j + 0.5 })) };
  return Kern.tick(inTuer, []);
}

test("Wenn die Figur durch eine Tür den Raum wechselt, dann bleiben Thema und Zufalls-Kennzeichen des Stockwerks erhalten", () => {
  for (const ebene of [0, 1, 2]) {
    const vorher = Kern.neuesSpiel(5, { phase: "spiel", ebene });
    const nachher = durchErsteTuer(5, ebene);
    assert.notEqual(nachher.stockwerk.aktuell, vorher.stockwerk.aktuell, "Raum gewechselt");
    assert.equal(nachher.stockwerk.thema, Kern.THEMA_JE_EBENE[ebene]);
    assert.equal(nachher.stockwerk.zufaellig, true);
  }
});

test("Wenn ein Run nach einem Raumwechsel im EG endet und bestätigt wird, dann ist das neue Stockwerk frisch erzeugt (2. OG mit Treppe, ohne Glocke und Ausgangstür)", () => {
  const z = durchErsteTuer(5, 0);
  const tot = { ...z, phase: "vorbei", sperre: 0, spieler: z.spieler.map((s) => ({ ...s, herzen: 0 })) };
  const neu = Kern.tick(tot, BESTAETIGEN);
  assert.equal(neu.ebene, 2);
  const alle = neu.stockwerk.raeume.map((r) => r.kacheln.join("")).join("");
  assert.ok(alle.includes("t"), "Treppe vorhanden");
  assert.ok(!alle.includes("B") && !alle.includes("X"), "keine Glocke, keine Ausgangstür");
  assert.equal(neu.stockwerk.zufaellig, true);
});

// ===== Nachbesserungen aus der Prüfung zu #15/#16 =====
test("Wenn die Gewichte eines Themas Kommazahlen sind, dann werden die Typen im Verhältnis der Gewichte gezogen", () => {
  for (const gewichte of [{ kolben: 0.5, spitzer: 0.5 }, { kolben: 1.5, spitzer: 1.5 }]) {
    mitTestthema({ name: "Test", gegner: gewichte, farben: { boden: "#000000", wand: "#111111", akzent: "#222222" } }, () => {
      let w = 0;
      let a = 0;
      for (const seed of SEEDS.slice(0, 80)) {
        const zeichen = gegnerZeichen(Kern.neuesSpiel(seed, { phase: "spiel", ebene: 1 }));
        w += zeichen.filter((c) => c === "w").length;
        a += zeichen.filter((c) => c === "a").length;
      }
      assert.ok(w > 0 && a > 0, JSON.stringify(gewichte) + ": beide Typen kommen vor (kolben " + w + ", spitzer " + a + ")");
      assert.ok(Math.abs(w / (w + a) - 0.5) < 0.15, JSON.stringify(gewichte) + ": etwa gleiche Anteile (" + w + " / " + a + ")");
    });
  }
});

test("Wenn der Themenschlüssel unbekannt ist, dann gibt es einen verständlichen Fehler mit dem Schlüssel", () => {
  assert.throws(() => Kern.neuesSpiel(1, { phase: "spiel", thema: "physik" }), (e) => e instanceof Error && !(e instanceof TypeError) && /physik/.test(e.message) && /Thema/i.test(e.message));
});

test("Wenn das Erdgeschoss erzeugt wird, dann gibt es im ganzen Stockwerk genau ein B und ein X, beide im Ausgangsraum; auf Ebene 1 und 2 keins", () => {
  for (const seed of SEEDS.slice(0, 120)) {
    const z = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0 });
    const alle = alleKacheln(z);
    for (const c of ["B", "X"]) {
      const treffer = alle.filter((k) => k.c === c);
      assert.equal(treffer.length, 1, "Seed " + seed + ": " + c);
      assert.equal(z.stockwerk.raeume[treffer[0].nr].typ, "ausgang", "Seed " + seed + ": " + c + " im Ausgangsraum");
    }
  }
  for (const seed of SEEDS.slice(0, 40)) for (const ebene of [1, 2]) {
    assert.ok(alleKacheln(Kern.neuesSpiel(seed, { phase: "spiel", ebene })).every((k) => k.c !== "B" && k.c !== "X"), "Seed " + seed + " Ebene " + ebene);
  }
});

test("Wenn die Ausgangstür der ersten Tür gegenüber frei ist, dann liegt X dort", () => {
  const gegenueber = { N: "S", S: "N", O: "W", W: "O" };
  const seite = (kacheln, c) => {
    const j = kacheln.findIndex((zeile) => zeile.includes(c));
    const i = kacheln[j].indexOf(c);
    return j === 0 ? "N" : j === kacheln.length - 1 ? "S" : i === 0 ? "W" : "O";
  };
  let geprueft = 0;
  for (const seed of SEEDS.slice(0, 150)) {
    const raum = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0 }).stockwerk.raeume.find((r) => r.typ === "ausgang");
    const vorhanden = Kern.tuerSeiten(raum.kacheln.map((zeile) => zeile.replace("X", "#")));
    const seiten = ["N", "O", "S", "W"].filter((s) => vorhanden.includes(s)); // Reihenfolge wie im Generator
    if (!seiten.length || seiten.includes(gegenueber[seiten[0]])) continue;
    assert.equal(seite(raum.kacheln, "X"), gegenueber[seiten[0]], "Seed " + seed);
    geprueft++;
  }
  assert.ok(geprueft > 20, "genug Fälle geprüft: " + geprueft);
});

test("Wenn die Glocke einen Ring wirft, dann hat sich der Zufallsstand geändert (der nächste Ring dreht anders)", () => {
  const z0 = ohneRuhe(bossKampf());
  const z = bis(z0, [{}], (s) => s.geschosse.length > 0, 400);
  assert.ok(z.geschosse.length > 0);
  assert.notEqual(z.zufall, z0.zufall);
});

test("Wenn die Glocke wiederholt angreift, dann wechseln sich Ring (ruhig: 8) und Fächer (3) ab", () => {
  let z = ohneRuhe(bossKampf());
  const wellen = [];
  for (let n = 0; n < 700 && wellen.length < 4; n++) {
    const neu = Kern.tick(z, [{}]);
    const dazu = neu.geschosse.length - z.geschosse.length;
    if (dazu >= 3) wellen.push(dazu);
    z = neu;
  }
  assert.deepStrictEqual(wellen, [8, 3, 8, 3]);
});

test("Wenn der Ansturm der Glocke gegen eine Wand stößt, dann ist sie im nächsten Tick in 'erholen'", () => {
  const voll = glocke(bossKampf()).leben;
  let z = { ...mitLeben(ohneRuhe(bossKampf()), 5), spieler: bossKampf().spieler.map((s) => ({ ...s, x: 3.5, y: 5.5 })) };
  z = { ...z, gegner: z.gegner.map((g) => ({ ...g, x: 17.5, y: 5.5, stoss: "sturm", stossTicks: 25, richtung: { x: 1, y: 0 }, abklingzeit: 50 })) };
  assert.ok(voll > 5);
  let erholt = false;
  for (let n = 0; n < 25 && !erholt; n++) {
    z = Kern.tick(z, [{}]);
    if (glocke(z).stoss === "erholen") {
      erholt = true;
      assert.ok(glocke(z).stossTicks >= 25 && n < 20, "gleich an der Wand statt nach 25 Ticks: Tick " + n);
    }
  }
  assert.ok(erholt);
});

test("Wenn die Glocke in den Alarm wechselt, dann gilt gleich die Wartezeit der Alarm-Phase", () => {
  const typ = Kern.GEGNERTYPEN.schulglocke;
  const z0 = mitLeben(ohneRuhe(bossKampf()), ALARM_LEBEN);
  const z = { ...z0, gegner: z0.gegner.map((g) => ({ ...g, abklingzeit: typ.phasen.ruhig.abklingzeit, phase: "ruhig" })) };
  const neu = Kern.tick(z, [{}]);
  assert.equal(glocke(neu).phase, "alarm");
  assert.ok(glocke(neu).abklingzeit <= typ.phasen.alarm.abklingzeit, "Alarm-Wartezeit statt " + typ.phasen.ruhig.abklingzeit + ": " + glocke(neu).abklingzeit);
});

test("Wenn die Glocke kämpft (Raum mit Tischen), dann liegt kein Punkt ihres ganzen Quadrats (auch die Mitte) in einer festen Kachel", () => {
  const raum = bossRaum([3, 5, "S"], [16, 5, "B"], [19, 5, "X"], [10, 2, "o"], [10, 8, "o"], [13, 5, "o"], [7, 3, "o"], [14, 8, "o"], [17, 2, "o"]);
  let z = Kern.neuesSpiel(1, { phase: "spiel", ebene: 0, raum });
  z = mitLeben(ohneRuhe({ ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 99, herzenMax: 99 })) }), 5);
  let stuerme = 0;
  for (let n = 0; n < 1500; n++) {
    z = Kern.tick(z, [{ rechts: n % 300 < 150, links: n % 300 >= 150, oben: n % 200 < 100, unten: n % 200 >= 100 }]);
    if (glocke(z).stoss === "sturm") stuerme++;
    const g = glocke(z);
    const r = 0.8 - 1e-6;
    for (let dy = -r; dy <= r + 1e-9; dy += r / 2) for (let dx = -r; dx <= r + 1e-9; dx += r / 2) {
      const c = z.raum.kacheln[Math.floor(g.y + dy)][Math.floor(g.x + dx)];
      assert.ok(c !== "#" && c !== "o" && !(c === "X" && z.raum.tuerenZu), `Tick ${n}: Glocke in ${c}`);
    }
  }
  assert.ok(stuerme > 0, "es gab Ansturm-Ticks");
});

test("Wenn die Glocke in der Ankunfts-Ruhe steht, dann greift sie vor Ablauf der Ruhe nicht an, auch wenn ihr erster Angriff längst fällig wäre", () => {
  const typ = Kern.GEGNERTYPEN.schulglocke;
  const z0 = bossKampf();
  const kurz = { ...z0, ruhe: 90, gegner: z0.gegner.map((g) => ({ ...g, abklingzeit: 0 })) }; // sofort fällig
  assert.ok(typ.ersterAngriff < 90);
  const waehrend = ticks(kurz, [{}], 80);
  assert.equal(waehrend.geschosse.length, 0, "während der Ruhe keine Geschosse");
  assert.equal(glocke(waehrend).x, glocke(kurz).x, "und keine Bewegung");
  const danach = ticks(waehrend, [{}], 30);
  assert.ok(danach.geschosse.length > 0, "nach der Ruhe greift sie an");
});
