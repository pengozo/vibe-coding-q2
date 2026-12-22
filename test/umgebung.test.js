// Tests für die Umgebung (#71): feste Variantenwahl, Deko nie auf gesperrten Feldern, Abschnitt "Mehr Abwechslung gewünscht". Reine Funktionen, keine Bilder nötig.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const Bilder = require("../js/bilder.js");
const Meldung = require("../js/meldung.js");
const Kern = require("../js/kern.js");

const THEMEN = Object.keys(Bilder.UMGEBUNG);

test("Wenn der Datensatz gelesen wird, dann hat jedes Thema Boden, Wand, Wanddeko und Randdeko mit gültigen Pfaden und Größen", () => {
  assert.deepEqual(THEMEN.sort(), Object.keys(Kern.THEMEN).sort());
  for (const t of THEMEN) {
    const u = Bilder.UMGEBUNG[t];
    assert.equal(u.boden.length, 4);
    assert.equal(u.wand.length, 3);
    assert.ok(u.wanddeko.length >= 3 && u.randdeko.length >= 3, t);
    for (const e of [...u.boden, ...u.wand, ...u.wanddeko, ...u.randdeko]) {
      assert.match(e.pfad, /^(kacheln|wanddeko|randdeko|tafeln)\/[a-z0-9-]+$/, e.pfad);
      assert.ok([32, 64].includes(e.w) && e.h === 32, e.pfad);
      assert.ok(e.gewicht > 0 && e.name);
    }
    u.randdeko.forEach((e) => assert.equal(e.w, 32));
  }
});

test("Wenn dieselbe Kachel im selben Raum gewählt wird, dann kommt immer dieselbe Variante (nur aus Raum und Position)", () => {
  for (const t of THEMEN) for (const art of ["boden", "wand"]) {
    for (let i = 0; i < 20; i++) for (let j = 0; j < 12; j++) {
      assert.equal(Bilder.variante(t, art, 77, i, j), Bilder.variante(t, art, 77, i, j));
    }
  }
  const z = Kern.neuesSpiel(5, {});
  assert.equal(Bilder.raumKennung(z), Bilder.raumKennung(Kern.neuesSpiel(5, {})));
  assert.notEqual(Bilder.raumKennung(z), Bilder.raumKennung({ ...z, stockwerk: { ...z.stockwerk, aktuell: z.stockwerk.aktuell + 1 } }));
  assert.equal(Bilder.variante("gibtsnicht", "boden", 1, 0, 0), null);
});

test("Wenn viele Kacheln gewählt werden, dann kommen alle Bodenvarianten vor und die seltenen höchstens bei 1 von 15", () => {
  for (const t of THEMEN) {
    const zaehler = {};
    let n = 0;
    for (let raum = 0; raum < 30; raum++) for (let i = 0; i < 20; i++) for (let j = 0; j < 12; j++) {
      const v = Bilder.variante(t, "boden", Bilder.hash(0, 0, raum), i, j);
      zaehler[v.pfad] = (zaehler[v.pfad] || 0) + 1;
      n++;
    }
    Bilder.UMGEBUNG[t].boden.forEach((e) => assert.ok(zaehler[e.pfad] > 0, e.pfad));
    const selten = zaehler["kacheln/boden-" + t + "-2"] + zaehler["kacheln/boden-" + t + "-3"];
    assert.ok(selten / n <= 1 / 15 + 0.02, t + " " + selten / n);
    const wandSelten = Bilder.UMGEBUNG[t].wand[2].gewicht / Bilder.UMGEBUNG[t].wand.reduce((a, e) => a + e.gewicht, 0);
    assert.ok(wandSelten <= 1 / 15 + 1e-9);
  }
});

// Alle Räume aus vielen Seeds und Schulen.
function alleRaeume() {
  const aus = [];
  for (let seed = 1; seed <= 12; seed++) for (const schule of [0, 1]) for (const ebene of [0, 1, 2]) {
    const z = Kern.neuesSpiel(seed, { schule, ebene });
    z.stockwerk.raeume.forEach((r, n) => aus.push({ thema: z.stockwerk.thema, kacheln: r.kacheln, id: Bilder.raumKennung({ ...z, stockwerk: { ...z.stockwerk, aktuell: n } }) }));
  }
  return aus;
}

test("Wenn Wanddeko geplant wird, dann hängt sie nur an der oberen Wand, nie über Türen, 0 bis 3 Teile ohne Überlappung", () => {
  let gesamt = 0;
  for (const r of alleRaeume()) {
    const plan = Bilder.wandDekoPlan(r.thema, r.id, r.kacheln);
    assert.ok(plan.length <= 3);
    assert.deepEqual(plan, Bilder.wandDekoPlan(r.thema, r.id, r.kacheln));
    const belegt = new Set();
    for (const d of plan) for (let k = 0; k < d.eintrag.w / 32; k++) {
      assert.equal(r.kacheln[0][d.i + k], "#");
      assert.equal(r.kacheln[1][d.i + k], ".");
      assert.ok(!belegt.has(d.i + k));
      belegt.add(d.i + k);
    }
    gesamt += plan.length;
  }
  assert.ok(gesamt > 50);
});

test("Wenn Randdeko geplant wird, dann steht sie auf freiem Boden an der Wand, nie neben Türen, Treppe, Start, Gegnern, Gegenständen und Tischen", () => {
  let gesamt = 0;
  for (const r of alleRaeume()) {
    const plan = Bilder.randDekoPlan(r.thema, r.id, r.kacheln);
    assert.ok(plan.length <= 3);
    assert.deepEqual(plan, Bilder.randDekoPlan(r.thema, r.id, r.kacheln));
    const z = (i, j) => (r.kacheln[j] && r.kacheln[j][i]) || "#";
    for (const d of plan) {
      assert.equal(z(d.i, d.j), ".");
      for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
        const c = z(d.i + di, d.j + dj);
        if (Math.abs(di) <= 1 && Math.abs(dj) <= 1) assert.ok(c === "." || c === "#", "Nachbar " + c);
        else assert.ok(!"TXtS".includes(c), "Tür/Treppe/Start in der Nähe: " + c);
      }
      plan.forEach((q) => { if (q !== d) assert.ok(Math.max(Math.abs(q.i - d.i), Math.abs(q.j - d.j)) >= 3); });
    }
    gesamt += plan.length;
  }
  assert.ok(gesamt > 50);
});

test("Wenn die Variantenwahl läuft, dann ändert sie weder Zustand noch Zufallsstand (der Zustand bleibt unverändert)", () => {
  const z = Kern.neuesSpiel(9, {});
  const vorher = JSON.stringify(z);
  Bilder.variante(z.stockwerk.thema, "boden", Bilder.raumKennung(z), 3, 4);
  Bilder.wandDekoPlan(z.stockwerk.thema, Bilder.raumKennung(z), z.raum.kacheln);
  Bilder.randDekoPlan(z.stockwerk.thema, Bilder.raumKennung(z), z.raum.kacheln);
  assert.equal(JSON.stringify(z), vorher);
});

test("Wenn die Liste der Einträge gebaut wird, dann steht jeder Pfad einmal drin (geteilte Deko nur einmal), Deko zuerst", () => {
  const e = Bilder.umgebungEintraege(Bilder.UMGEBUNG);
  assert.equal(new Set(e.map((x) => x.pfad)).size, e.length);
  assert.ok(e.every((x) => x.pfad.endsWith(".png")));
  assert.equal(e[0].pfad.split("/")[0], "randdeko");
  assert.ok(e.filter((x) => x.pfad === "randdeko/blumentopf.png").length === 1);
  assert.ok(e.some((x) => x.pfad === "kacheln/boden-sport-3.png") && e.some((x) => x.pfad === "kacheln/wand-kunst-2.png"));
});

test("Wenn Bilder der Umgebung fehlen, dann erscheinen sie im Abschnitt „Mehr Abwechslung gewünscht“ (nur die bekannt fehlenden, alle Zeilen ungekürzt)", () => {
  const e = Bilder.umgebungEintraege(Bilder.UMGEBUNG);
  const da = {};
  e.forEach((x) => { da[x.pfad] = false; });
  da[e[0].pfad] = true; // vorhanden
  delete da[e[1].pfad]; // noch offen
  const f = Meldung.abwechslung(e, da);
  assert.equal(f.length, e.length - 2);
  assert.ok(f.every((x) => x.pfad.startsWith("grafik/") && /^\d+×\d+$/.test(x.groesse)));
  assert.ok(!f.some((x) => x.pfad === "grafik/" + e[0].pfad));
  const zeilen = Meldung.abwechslungZeilen(f);
  assert.equal(zeilen.length, f.length); // Kürzung entfällt: die Lehrkraft kopiert die volle Liste
  assert.ok(!zeilen.some((z) => /weitere/.test(z)));
  assert.match(zeilen[0], /^.+ → grafik\/randdeko\/.+\.png \(32×32\)$/);
  assert.deepEqual(Meldung.abwechslungZeilen(f.slice(0, 3)).length, 3);
  assert.deepEqual(Meldung.abwechslung(e, {}), []);
  assert.deepEqual(Meldung.abwechslung(null, null), []);
});

test("Wenn ein neuer Eintrag im Datensatz steht, dann erscheint er automatisch in der Liste", () => {
  const u = { test: { boden: [], wand: [], randdeko: [], wanddeko: [{ name: "Neue Uhr", pfad: "wanddeko/neue-uhr", gewicht: 1, w: 64, h: 32 }] } };
  const e = Bilder.umgebungEintraege(u);
  assert.deepEqual(Meldung.abwechslung(e, { "wanddeko/neue-uhr.png": false }), [{ name: "Neue Uhr", pfad: "grafik/wanddeko/neue-uhr.png", groesse: "64×32" }]);
});

test("Wenn die Einzeldatei Bilder der Umgebung braucht, dann liefert umgebungPfade eigene und KI-Pfade; ohne Image-Attrappe wird nichts geladen", () => {
  const p = Bilder.umgebungPfade();
  const umgebung = new Set(Bilder.umgebungEintraege(Bilder.UMGEBUNG_ALLE).map((e) => e.pfad));
  assert.equal(p.slice(0, 2 * umgebung.size + 6).filter((x) => umgebung.has(x.replace(/^grafik\/(ki-platzhalter\/)?/, ""))).length, 2 * umgebung.size); // UMGEBUNG_ALLE: mit der Baby-Deko (#83); je Eintrag eigen und KI, dazu 6 verschiedene KI-Ersatzkacheln (#72); dahinter die Bilder zum Nachladen (#89)
  assert.ok(p.includes("grafik/wanddeko/tafel.png") && p.includes("grafik/ki-platzhalter/randdeko/blumentopf.png"));
  assert.equal(Bilder.holenUmgebung("randdeko/blumentopf"), null);
});

test("Wenn eine Variante einen KI-Ersatz hat, dann liegt die Kachel in ki-platzhalter, steht in der Pfadliste und wird nur dann als Ersatz erkannt, wenn sie geladen wurde (#72)", () => {
  const fs = require("node:fs");
  const mitErsatz = [];
  Object.values(Bilder.UMGEBUNG).forEach((u) => ["boden", "wand"].forEach((a) => u[a].forEach((e) => { if (e.ersatz) mitErsatz.push(e); })));
  assert.equal(mitErsatz.length, 7); // das Mathe-Finale (#97) hat eigene Kacheln
  const alle = Bilder.umgebungEintraege(Bilder.UMGEBUNG);
  const pfade = Bilder.umgebungPfade();
  mitErsatz.forEach((e) => {
    assert.ok(fs.existsSync(__dirname + "/../grafik/ki-platzhalter/" + e.ersatz + ".png"), e.ersatz);
    assert.ok(pfade.includes("grafik/ki-platzhalter/" + e.ersatz + ".png"));
    assert.ok(alle.find((x) => x.pfad === e.pfad + ".png").ersatz === e.ersatz + ".png");
    assert.equal(Bilder.istErsatz(e.pfad, e.ersatz), false); // nichts geladen (kein Image in Node)
  });
});

test("Wenn eine KI-Ersatzkachel da ist, dann steht der Eintrag mit „KI-Bild, gern selbst zeichnen“ in der Liste, nicht als fehlend (#72)", () => {
  const e = [{ name: "Boden Sport 2", pfad: "kacheln/boden-sport-1.png", w: 32, h: 32 }, { name: "Boden Sport 1", pfad: "kacheln/boden-sport-0.png", w: 32, h: 32 }];
  const f = Meldung.abwechslung(e, { "kacheln/boden-sport-1.png": "ki", "kacheln/boden-sport-0.png": true });
  assert.equal(f.length, 1);
  assert.match(Meldung.abwechslungZeilen(f)[0], /^Boden Sport 2 → grafik\/kacheln\/boden-sport-1\.png \(32×32\) – KI-Bild, gern selbst zeichnen$/);
});

// Breite des Gangs durch (i, j): Kacheln ohne Wand am Stück, waagrecht und senkrecht (Tische zählen nicht als Wand)
function gangBreite(kacheln, i, j) {
  const frei = (a, b) => kacheln[b] && kacheln[b][a] !== undefined && kacheln[b][a] !== "#";
  let w = 1, s = 1;
  for (let a = i - 1; frei(a, j); a--) w++;
  for (let a = i + 1; frei(a, j); a++) w++;
  for (let b = j - 1; frei(i, b); b--) s++;
  for (let b = j + 1; frei(i, b); b++) s++;
  return Math.min(w, s);
}

test("Wenn Randdeko in einem Raum mit Innenwänden (#81) geplant wird, dann stellt sie keinen schmalen Gang zu (mindestens 4 Kacheln ohne Wand, waagrecht und senkrecht)", () => {
  let gesamt = 0;
  for (const form of Kern.RAUMFORMEN) for (const thema of Object.keys(Bilder.UMGEBUNG)) for (let n = 0; n < 40; n++) {
    const kacheln = form.kacheln.map((z, j) => (j === 6 ? "T" + z.slice(1) : z)); // eine Tür links
    for (const d of Bilder.randDekoPlan(thema, "probe-" + form.name + "-" + n, kacheln)) {
      gesamt++;
      assert.ok(gangBreite(kacheln, d.i, d.j) >= 4, form.name + ": Deko bei (" + d.i + ", " + d.j + ") im schmalen Gang");
    }
  }
  assert.ok(gesamt > 300, "Deko geplant: " + gesamt);
});
