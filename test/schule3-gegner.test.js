// Tests für die neuen Gegner der Schule 3 (#75): Notenblatt (Musik), Reagenzglas mit Pfütze (Chemie), Bücherstapel mit Schatten-Vorwarnung (Bibliothek).
// Nahtstelle: nur Kern.neuesSpiel und Kern.tick (plus die Datensätze GEGNERTYPEN, THEMEN, SCHULEN). Zeichen im Raum: n = Notenblatt, r = Reagenzglas, b = Bücherstapel.
const { test, assert, Kern, ticks } = require("./hilfen.js");

const NEUE = ["notenblatt", "reagenzglas", "buecherstapel"];
const T = (typ) => Kern.GEGNERTYPEN[typ];
const SCHULE_3 = 2;
const TICKS_PRO_SEKUNDE = 60;

const SAAL = (() => {
  const z = Array.from({ length: 12 }, (_, j) => (j === 0 || j === 11 ? "#".repeat(20) : "#" + ".".repeat(18) + "#"));
  return z.map((zeile, j) => (j === 5 ? zeile.slice(0, 3) + "S" + zeile.slice(4) : zeile));
})();
// Eine Szene in Schule 3: Figuren (hart im Nehmen) an den Orten, genau ein Gegner des Typs; die Ankunfts-Ruhe ist vorbei.
function szene(typ, ort, figuren, mehr = {}, raum = SAAL, schule = SCHULE_3) {
  const z = Kern.neuesSpiel(1, { phase: "spiel", raum, schule, spielerAnzahl: figuren.length });
  return {
    ...z, ruhe: 0, naechsteId: 1,
    spieler: z.spieler.map((s, k) => ({ ...s, x: figuren[k].x, y: figuren[k].y, herzen: figuren[k].herzen ?? 99, herzenMax: 99, unverwundbar: 0 })),
    gegner: [{ id: 0, typ, x: ort.x, y: ort.y, leben: 99, blinken: 0, aufmerksam: 99999, ...mehr }],
  };
}
const gegner0 = (z) => z.gegner[0];
function bis(z, bedingung, n = 600) {
  let k = 0;
  for (; k < n && !bedingung(z); k++) z = Kern.tick(z, [{}]);
  return { z, n: k };
}

// ===== Datensatz und Auftreten =====
test("Wenn die neuen Typen beschrieben werden, dann hat jeder Muster, Leben, Schaden, Platzhalter und eine Verstärkung (elite), die Muster und Formen sind verschieden", () => {
  const alt = ["vokabelheft", "kopierer", "kolben", "spitzer", "beamer", "basketball", "farbtopf"].map(T);
  const neu = NEUE.map(T);
  assert.equal(new Set(neu.map((t) => t.muster)).size, 3);
  for (const t of neu) {
    assert.ok(t.leben > 0 && t.schaden > 0 && t.radius > 0 && t.erfahrung > 0, t.name);
    assert.match(t.farbe, /^#[0-9a-f]{6}$/i);
    assert.ok(!alt.some((a) => a.farbe === t.farbe || a.muster === t.muster || a.platzhalter && a.platzhalter.form === t.platzhalter.form), t.name + " gleicht einem alten Typ");
    assert.ok(t.platzhalter.form && t.platzhalter.buchstabe.length === 1, t.name);
    assert.ok(t.elite && t.elite.leben > 1 && t.elite.erfahrung > t.erfahrung, t.name + ": Verstärkung");
    assert.match(t.bild, /^gegner\/[a-z]+$/, "Bildpfad grafik/gegner/<id>.png für die Liste fehlender Bilder");
  }
});

test("Wenn die Themen beschrieben werden, dann hat jedes Thema von Schule 3 seinen Gegner, und kein Thema von Schule 1 oder 2 hat einen der neuen", () => {
  for (const k of [...Kern.SCHULEN[0].themen, ...Kern.SCHULEN[1].themen]) for (const typ of NEUE) assert.equal(Kern.THEMEN[k].gegner[typ], undefined, k + " " + typ);
  assert.deepEqual(Kern.SCHULEN[SCHULE_3].themen, ["musik", "chemie", "bibliothek"]);
  assert.ok(Kern.THEMEN.musik.gegner.notenblatt > 0);
  assert.ok(Kern.THEMEN.chemie.gegner.reagenzglas > 0);
  assert.ok(Kern.THEMEN.bibliothek.gegner.buecherstapel > 0);
});

const ZEICHEN = { notenblatt: "n", reagenzglas: "r", buecherstapel: "b" };
const stockwerkZeichen = (z) => z.stockwerk.raeume.filter((r) => !r.ereignis).flatMap( /* Raumereignisse (#104) bringen eigene Gegner mit, siehe ereignisse.test.js */ (r) => [...r.kacheln.join("")]);
const SEEDS = Array.from({ length: 40 }, (_, k) => k * 7919 + 3);

test("Wenn ein Raum in Schule 3 mit Thema X erzeugt wird, dann kommen die Gegner dieses Themas vor, in Schule 1 und 2 nie", () => {
  const zaehle = (schule, ebene) => {
    const n = { n: 0, r: 0, b: 0 };
    for (const seed of SEEDS) for (const c of stockwerkZeichen(Kern.neuesSpiel(seed, { phase: "spiel", ebene, schule }))) if (c in n) n[c]++;
    return n;
  };
  // Index = Ebene: 0 = Musik (EG), 1 = Chemie, 2 = Bibliothek (siehe SCHULEN[2].themen)
  assert.ok(zaehle(SCHULE_3, 0).n > 10, "Notenblatt in Musik");
  assert.ok(zaehle(SCHULE_3, 1).r > 10, "Reagenzglas in Chemie");
  assert.ok(zaehle(SCHULE_3, 2).b > 10, "Bücherstapel in Bibliothek");
  for (const schule of [0, 1]) for (const ebene of [0, 1, 2]) assert.deepStrictEqual(zaehle(schule, ebene), { n: 0, r: 0, b: 0 }, "Schule " + (schule + 1) + " Ebene " + ebene);
});

test("Wenn die Gegner im Raum stehen, dann tragen sie ihr Leben aus dem Datensatz mal den Faktoren der Schule 3 (aufgerundet)", () => {
  for (const typ of NEUE) {
    const raum = SAAL.map((zeile, j) => (j === 8 ? zeile.slice(0, 10) + ZEICHEN[typ] + zeile.slice(11) : zeile));
    const z = Kern.neuesSpiel(1, { phase: "spiel", ebene: 2, schule: SCHULE_3, raum });
    assert.equal(z.gegner.length, 1);
    assert.equal(z.gegner[0].typ, typ);
    assert.equal(z.gegner[0].leben, Math.ceil(T(typ).leben * Kern.SCHULEN[SCHULE_3].faktoren.leben), typ);
  }
});

test("Wenn ein Raum in Schule 3 aufgebaut wird, dann sind einige der neuen Gegner verstärkt (elite: true) mit mehr Leben, in Schule 1 keiner", () => {
  const raum = SAAL.map((zeile, j) => (j === 3 ? zeile.slice(0, 5) + "nnn" + zeile.slice(8) : j === 5 ? zeile.slice(0, 8) + "rrr" + zeile.slice(11) : j === 8 ? zeile.slice(0, 8) + "bbb" + zeile.slice(11) : zeile));
  const je = (schule, seed) => Kern.neuesSpiel(seed, { phase: "spiel", ebene: 1, schule, raum }).gegner;
  let elite = 0, alle = 0;
  for (const seed of SEEDS) {
    const g = je(SCHULE_3, seed);
    assert.equal(g.length, 9);
    for (const x of g) {
      alle++;
      if (!x.elite) continue;
      elite++;
      const normal = g.find((y) => y.typ === x.typ && !y.elite);
      if (normal) assert.equal(x.leben, Math.ceil(normal.leben * T(x.typ).elite.leben), x.typ + ": mehr Leben");
    }
  }
  assert.ok(elite / alle > 0.25 && elite / alle < 0.55, "Anteil " + elite / alle + " (Schule 3: " + Kern.SCHULEN[SCHULE_3].eliteAnteil + ")");
  for (const seed of SEEDS.slice(0, 10)) assert.ok(je(0, seed).every((x) => !x.elite), "Schule 1");
});

// ===== Notenblatt: Wellenlinie, fester Takt =====
const NOTEN_ORT = { x: 5.5, y: 5.5 };
const FIGUR_NAH = { x: 9.5, y: 5.5 };

test("Wenn das Notenblatt fliegt, dann weicht es quer zur Richtung zur Figur in einer Welle aus (die Querlage schwingt hin und her), ohne den Abstand zu verlieren", () => {
  let z = szene("notenblatt", NOTEN_ORT, [FIGUR_NAH]);
  const quer = [];
  for (let t = 0; t < 250; t++) { z = Kern.tick(z, [{}]); quer.push(gegner0(z).y - FIGUR_NAH.y); }
  assert.ok(Math.max(...quer) > 0.2 && Math.min(...quer) < -0.2, "schwingt nach beiden Seiten: " + Math.min(...quer) + " bis " + Math.max(...quer));
  const wechsel = quer.slice(1).filter((q, k) => Math.sign(q) !== Math.sign(quer[k])).length;
  assert.ok(wechsel >= 2, "mehrere Richtungswechsel: " + wechsel);
});

test("Wenn das Notenblatt feuert, dann folgen die Noten einem festen Takt: in jedem Takt dieselben Ticks, der Abstand der Würfe wiederholt sich", () => {
  const p = T("notenblatt");
  let z = szene("notenblatt", NOTEN_ORT, [FIGUR_NAH]);
  const wuerfe = [];
  for (let t = 0; t < p.taktLaenge * 4; t++) {
    z = Kern.tick(z, [{}]);
    z = { ...z, spieler: z.spieler.map((s) => ({ ...s, x: FIGUR_NAH.x, y: FIGUR_NAH.y, herzen: 99, unverwundbar: 5 })), geschosse: [] }; // Figur bleibt, Noten fliegen ungestört weg (Probe)
    if (gegner0(z).taktTick !== undefined && p.schlaege.includes(gegner0(z).taktTick)) wuerfe.push(z.tick);
  }
  assert.ok(wuerfe.length >= 9, "Würfe: " + wuerfe.length);
  for (let k = p.schlaege.length; k < wuerfe.length; k++) assert.equal(wuerfe[k] - wuerfe[k - p.schlaege.length], p.taktLaenge, "ein Takt später derselbe Tick");
});

test("Wenn das Notenblatt eine Note wirft, dann entsteht sie genau in den Takt-Ticks (Geschoss von den Gegnern, Muster note, Richtung zur Figur, Tempo aus dem Datensatz)", () => {
  const p = T("notenblatt");
  let z = szene("notenblatt", NOTEN_ORT, [FIGUR_NAH], { taktTick: p.schlaege[1] - 1, welle: 0 });
  z = Kern.tick(z, [{}]);
  const noten = z.geschosse.filter((g) => g.von === "gegner" && g.muster === "note");
  assert.equal(noten.length, 1, "eine Note");
  assert.ok(Math.abs(Math.hypot(noten[0].vx, noten[0].vy) - p.geschossTempo * Kern.SCHULEN[SCHULE_3].faktoren.tempo) < 1e-9, "Tempo aus dem Datensatz mal Faktor der Schule");
  assert.ok(noten[0].vx > 0, "Richtung zur Figur");
  const davor = szene("notenblatt", NOTEN_ORT, [FIGUR_NAH], { taktTick: p.schlaege[1] - 5, welle: 0 });
  assert.equal(Kern.tick(davor, [{}]).geschosse.length, 0, "zwischen den Schlägen keine Note");
});

test("Wenn eine Note fliegt, dann schlängelt sie sich um die gerade Linie zur Figur; mehrere Notenblätter werfen abwechselnd (#117)", () => {
  const p = T("notenblatt");
  let z = Kern.tick(szene("notenblatt", NOTEN_ORT, [{ x: 17.5, y: 5.5 }], { taktTick: p.schlaege[1] - 1, x: 10.5, y: 5.5 }), [{}]);
  const quer = [], k = z.geschosse.find((g) => g.muster === "note").kurve;
  for (let t = 0; t < 60; t++) { z = Kern.tick(z, [{}]); const n = z.geschosse.find((g) => g.muster === "note"); if (!n) break; quer.push(-(n.x - k.x) * k.s + (n.y - k.y) * k.c); }
  assert.ok(Math.max(...quer) > p.noteWelle.a * 0.8 && Math.min(...quer) < -p.noteWelle.a * 0.8, "nach beiden Seiten: " + Math.min(...quer) + " bis " + Math.max(...quer));
  const einsaetze = p.stimmen.flatMap((v) => p.schlaege.map((b) => (b - v + p.taktLaenge) % p.taktLaenge));
  assert.equal(new Set(einsaetze).size, einsaetze.length, "vier Stimmen, nie zwei Noten gleichzeitig: " + einsaetze);
});

test("Wenn das Notenblatt keine freie Sicht hat oder zu weit weg ist, dann wirft es in keinem Takt eine Note", () => {
  const mauer = SAAL.map((zeile, j) => (j >= 1 && j <= 10 ? zeile.slice(0, 7) + "#" + zeile.slice(8) : zeile));
  const faelle = [["Wand", szene("notenblatt", { x: 4.5, y: 5.5 }, [{ x: 11.5, y: 5.5 }], {}, mauer)], ["zu weit", szene("notenblatt", { x: 1.5, y: 1.5 }, [{ x: 18.5, y: 10.5 }])]];
  for (const [name, start] of faelle) {
    let z = start;
    for (let t = 0; t < 140; t++) { z = Kern.tick(z, [{}]); assert.equal(z.geschosse.filter((g) => g.muster === "note").length, 0, name + " Tick " + t); }
  }
});

test("Wenn ein verstärktes Notenblatt feuert, dann wirft es einen Fächer aus mehreren Noten im Winkel aus dem Datensatz", () => {
  const p = T("notenblatt");
  const z = Kern.tick(szene("notenblatt", NOTEN_ORT, [FIGUR_NAH], { elite: true, taktTick: p.schlaege[1] - 1 }), [{}]);
  const noten = z.geschosse.filter((g) => g.muster === "note");
  assert.equal(noten.length, p.elite.faecher);
  const w = (g) => Math.atan2(g.vy, g.vx);
  assert.ok(Math.abs(w(noten[1]) - w(noten[0]) - p.elite.winkel) < 1e-6);
});

// ===== Reagenzglas: läuft, warnt, platzt, Pfütze =====
const GLAS_ORT = { x: 3.5, y: 5.5 };
const FIGUR_FERN = { x: 15.5, y: 5.5 };

test("Wenn das Reagenzglas die Figur sieht, dann läuft es auf sie zu, warnt zuerst (Phase warnen mit warnDauer) und platzt erst danach", () => {
  const p = T("reagenzglas");
  const z0 = szene("reagenzglas", GLAS_ORT, [FIGUR_FERN]);
  const a = bis(z0, (z) => gegner0(z).phase === "warnen", 300);
  assert.equal(gegner0(a.z).phase, "warnen");
  assert.ok(gegner0(a.z).x > GLAS_ORT.x + 3, "ist gelaufen");
  assert.equal((a.z.pfuetzen || []).length, 0, "noch keine Pfütze");
  const b = bis(a.z, (z) => z.gegner.length === 0, 300);
  assert.ok(b.n >= p.warnDauer - 2 && b.n <= p.warnDauer + 2, "Warnzeit " + b.n);
  assert.equal(b.z.pfuetzen.length, 1);
});

test("Wenn ein Reagenzglas platzt, dann ist es weg (ohne Besiegt-Zähler) und an seinem Ort liegt eine Pfütze, die Figuren darin Schaden macht (nimmTreffer) und danach verschwindet", () => {
  const p = T("reagenzglas");
  const FIGUR = { x: 6.5, y: 5.5 };
  const z0 = szene("reagenzglas", { x: 5.5, y: 5.5 }, [FIGUR], { phase: "warnen", phaseTicks: 2 });
  let z = Kern.tick(Kern.tick(z0, [{}]), [{}]);
  assert.equal(z.gegner.length, 0);
  assert.equal(z.statistik.besiegt, 0);
  assert.equal(z.pfuetzen.length, 1);
  const pf = z.pfuetzen[0];
  assert.ok(pf.radius === p.pfuetzeRadius && Math.abs(pf.x - 5.5) < 1);
  // Vorlauf: kein Schaden, die Figur bleibt mitten drin stehen
  const herzen0 = z.spieler[0].herzen;
  z = { ...z, spieler: z.spieler.map((s) => ({ ...s, x: pf.x, y: pf.y, unverwundbar: 0 })) };
  assert.equal(Kern.tick(z, [{}]).spieler[0].herzen, herzen0, "im Vorlauf kein Schaden");
  // nach dem Vorlauf: ein Herz Schaden, dann Unverwundbarkeit
  let w = ticks({ ...z, spieler: z.spieler.map((s) => ({ ...s, x: pf.x, y: pf.y, unverwundbar: 99999 })) }, [{}], p.pfuetzeVorlauf + 1);
  w = { ...w, spieler: w.spieler.map((s) => ({ ...s, x: pf.x, y: pf.y, unverwundbar: 0 })) };
  w = Kern.tick(w, [{}]);
  assert.equal(w.spieler[0].herzen, herzen0 - p.schaden, "Pfütze macht Schaden");
  assert.ok(w.spieler[0].unverwundbar > 0, "über nimmTreffer: kurze Unverwundbarkeit");
  // Figur knapp außerhalb: kein Schaden
  const draussen = { ...z, spieler: z.spieler.map((s) => ({ ...s, x: pf.x + p.pfuetzeRadius + s.radius + 0.05, y: pf.y, unverwundbar: 0 })) };
  const d = ticks(draussen, [{}], p.pfuetzeVorlauf + 5);
  assert.equal(d.spieler[0].herzen, herzen0, "außerhalb kein Schaden");
  // nach Ablauf verschwindet sie
  const ende = ticks({ ...draussen }, [{}], p.pfuetzeVorlauf + p.pfuetzeDauer + 1);
  assert.equal(ende.pfuetzen.length, 0, "Pfütze verschwindet");
});

test("Wenn eine Figur im Raum wechselt oder das Reagenzglas vorher besiegt wird, dann bleibt keine Pfütze zurück", () => {
  const z0 = szene("reagenzglas", { x: 5.5, y: 5.5 }, [{ x: 12.5, y: 5.5 }], { leben: 1, phase: "warnen", phaseTicks: 30 });
  const tot = Kern.tick({ ...z0, gegner: [{ ...z0.gegner[0], leben: 0 }] }, [{}]);
  assert.equal(tot.pfuetzen.length, 0, "besiegt: keine Pfütze");
  assert.deepEqual(Kern.neuesSpiel(2, { phase: "spiel", schule: SCHULE_3 }).pfuetzen, [], "neues Stockwerk: leer");
});

test("Wenn die Figur dem Reagenzglas während der Warnung davonläuft, dann trifft die Pfütze sie nicht", () => {
  const z0 = szene("reagenzglas", { x: 5.5, y: 5.5 }, [{ x: 6.5, y: 5.5 }], { phase: "warnen", phaseTicks: 40 });
  let z = z0;
  for (let t = 0; t < 40 + T("reagenzglas").pfuetzeVorlauf + 100; t++) z = Kern.tick(z, [{ rechts: true }]);
  assert.equal(z.spieler[0].herzen, 99, "weggelaufen: kein Schaden");
  assert.ok(z.pfuetzen.length === 1 || z.pfuetzen.length === 0);
});

test("Wenn ein verstärktes Reagenzglas platzt, dann entstehen mehrere Pfützen im Ring", () => {
  const p = T("reagenzglas");
  const z = Kern.tick(szene("reagenzglas", { x: 9.5, y: 5.5 }, [{ x: 15.5, y: 5.5 }], { elite: true, phase: "warnen", phaseTicks: 1 }), [{}]);
  assert.equal(z.pfuetzen.length, p.elite.pfuetzen);
  const mx = z.pfuetzen.reduce((s, q) => s + q.x, 0) / z.pfuetzen.length;
  for (const q of z.pfuetzen) assert.ok(Math.abs(Math.hypot(q.x - mx, q.y - z.pfuetzen.reduce((s, r) => s + r.y, 0) / z.pfuetzen.length) - p.elite.pfuetzeAbstand * (p.elite.pfuetzen === 3 ? 1 : 1)) < 0.5);
});

// ===== Bücherstapel: Schatten, kippt, steht auf =====
const STAPEL_ORT = { x: 5.5, y: 5.5 };
const FIGUR_LINIE = { x: 8.5, y: 5.5 };

test("Wenn der Bücherstapel die Figur sieht, dann zeigt er zuerst einen Schatten (Linie zur Figur), mindestens 0,7 s lang, und die Figur verliert dabei kein Herz", () => {
  const p = T("buecherstapel");
  assert.ok(p.vorlauf >= 0.7 * TICKS_PRO_SEKUNDE, "Vorlauf " + p.vorlauf);
  const a = bis(szene("buecherstapel", STAPEL_ORT, [FIGUR_LINIE]), (z) => gegner0(z).phase === "zielen", 5);
  assert.equal(gegner0(a.z).phase, "zielen");
  const l = gegner0(a.z).linien[0];
  assert.ok(l.ex > l.x + 2 && Math.abs(l.ey - l.y) < 1e-6, "Linie nach rechts");
  assert.ok(Math.hypot(l.ex - l.x, l.ey - l.y) <= p.laenge + 1e-9);
  const b = bis(a.z, (z) => gegner0(z).phase === "zielen" && gegner0(z).phaseTicks === 1, 300);
  assert.ok(b.n + 2 >= 0.7 * TICKS_PRO_SEKUNDE, "Schatten sichtbar: " + b.n + " Ticks");
  assert.equal(b.z.spieler[0].herzen, 99, "während des Schattens kein Schaden");
});

test("Wenn der Bücherstapel kippt, dann trifft die Linie eine Figur darauf genau einmal (nimmTreffer), eine knapp daneben nicht, und danach steht er wieder auf", () => {
  const p = T("buecherstapel");
  const kippt = bis(szene("buecherstapel", STAPEL_ORT, [FIGUR_LINIE]), (z) => gegner0(z).phase === "kippen", 300).z;
  const nach = ticks(kippt, [{}], 3);
  assert.equal(nach.spieler[0].herzen, 99 - p.schaden);
  assert.ok(nach.spieler[0].unverwundbar > 0);
  const daneben = { ...kippt, spieler: kippt.spieler.map((s) => ({ ...s, x: 7.5, y: 5.5 + p.kippRadius + s.radius + 0.1, unverwundbar: 0, herzen: 99 })) };
  assert.equal(ticks(daneben, [{}], p.kippDauer).spieler[0].herzen, 99, "neben der Linie kein Schaden");
  const hinten = { ...kippt, spieler: kippt.spieler.map((s) => ({ ...s, x: 2.5, y: 5.5, unverwundbar: 0, herzen: 99 })) };
  assert.equal(ticks(hinten, [{}], p.kippDauer).spieler[0].herzen, 99, "hinter dem Stapel kein Schaden");
  const spaeter = bis(kippt, (z) => gegner0(z).phase === "warten", 300);
  assert.equal(gegner0(spaeter.z).linien, null, "Linie weg");
  assert.ok(spaeter.n >= p.kippDauer + p.erholung - 3, "stellt sich erst nach der Erholung wieder auf: " + spaeter.n);
});

test("Wenn die Figur den Schatten während des Vorlaufs verlässt, dann trifft das Kippen sie nicht", () => {
  const p = T("buecherstapel");
  const z = bis(szene("buecherstapel", STAPEL_ORT, [FIGUR_LINIE]), (s) => gegner0(s).phase === "zielen", 5).z;
  const weg = { ...z, spieler: z.spieler.map((s) => ({ ...s, y: 5.5 + p.kippRadius + s.radius + 0.5 })) };
  const ende = ticks(weg, [{}], p.vorlauf + p.kippDauer);
  assert.equal(ende.spieler[0].herzen, 99);
});

test("Wenn der Bücherstapel steht, dann bewegt er sich nie (auch beim Kippen und danach)", () => {
  let z = szene("buecherstapel", STAPEL_ORT, [FIGUR_LINIE]);
  for (let t = 0; t < 400; t++) { z = Kern.tick(z, [{}]); assert.ok(gegner0(z).x === STAPEL_ORT.x && gegner0(z).y === STAPEL_ORT.y, "Tick " + t); z = { ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 99, unverwundbar: 5 })) }; }
});

test("Wenn die Linie auf eine Wand trifft, dann endet sie davor; ohne freie Sicht oder zu weit weg schattet er nie", () => {
  const nah = szene("buecherstapel", { x: 15.5, y: 5.5 }, [{ x: 17.5, y: 5.5 }]);
  const l = gegner0(bis(nah, (z) => gegner0(z).phase === "zielen", 5).z).linien[0];
  assert.ok(l.ex < 18.95, "endet vor der Wand: " + l.ex);
  const mauer = SAAL.map((zeile, j) => (j >= 1 && j <= 10 ? zeile.slice(0, 7) + "#" + zeile.slice(8) : zeile));
  const faelle = [["Wand", szene("buecherstapel", { x: 4.5, y: 5.5 }, [{ x: 11.5, y: 5.5 }], {}, mauer)], ["zu weit", szene("buecherstapel", { x: 1.5, y: 1.5 }, [{ x: 18.5, y: 10.5 }])]];
  for (const [name, start] of faelle) {
    let z = start;
    for (let t = 0; t < 200; t++) { z = Kern.tick(z, [{}]); assert.ok(gegner0(z).phase !== "zielen" && gegner0(z).phase !== "kippen", name + " Tick " + t); }
  }
});

test("Wenn ein verstärkter Bücherstapel kippt, dann zeigt der Schatten beide Richtungen und trifft auch eine Figur hinter ihm, der Vorlauf bleibt mindestens 0,7 s", () => {
  const p = T("buecherstapel");
  const a = bis(szene("buecherstapel", STAPEL_ORT, [FIGUR_LINIE], { elite: true }), (z) => gegner0(z).phase === "zielen", 5);
  assert.equal(gegner0(a.z).linien.length, 2);
  assert.equal(gegner0(a.z).phaseTicks, p.vorlauf);
  const kippt = bis(a.z, (z) => gegner0(z).phase === "kippen", 300).z;
  const hinten = { ...kippt, spieler: kippt.spieler.map((s) => ({ ...s, x: 3.5, y: 5.5, unverwundbar: 0, herzen: 99 })) };
  assert.equal(Kern.tick(hinten, [{}]).spieler[0].herzen, 99 - p.schaden, "Gegenrichtung trifft");
});

// ===== Gleichlauf: gleiche Läufe =====
test("Wenn zwei Läufe mit den neuen Gegnern denselben Seed haben, dann sind alle Zustände Tick für Tick gleich", () => {
  const raum = SAAL.map((zeile, j) => (j === 3 ? zeile.slice(0, 5) + "n" + zeile.slice(6) : j === 8 ? zeile.slice(0, 6) + "r" + zeile.slice(7, 12) + "b" + zeile.slice(13) : zeile));
  const lauf = () => {
    let z = Kern.neuesSpiel(7, { phase: "spiel", raum, schule: SCHULE_3, spielerAnzahl: 2 });
    z = { ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 99, herzenMax: 99 })) };
    const e = [];
    for (let t = 0; t < 900; t++) { z = Kern.tick(z, [{ rechts: t % 200 < 100, werfen: t % 7 === 0 }, { links: t % 150 < 70 }]); if (t % 50 === 0) e.push(JSON.stringify(z)); }
    return e;
  };
  assert.deepStrictEqual(lauf(), lauf());
});
