// Raumformen im Generator (#81): die 15 Formen aus prototypen/raumformen als Grundriss-Schablonen.
// Nahtstelle: Kern.erzeugeStockwerk und Kern.neuesSpiel; die Prüflogik (Flutung in allen vier Spiegellagen) stammt aus prototypen/raumformen/pruefen.js.
const { test, assert, Kern, erreichbar } = require("./hilfen.js");

const B = 20, H = 12;
const TUER_ORT = { N: { i: 10, j: 0 }, S: { i: 10, j: H - 1 }, W: { i: 0, j: 6 }, O: { i: B - 1, j: 6 } };
const HINEIN = { N: [0, 1], S: [0, -1], W: [1, 0], O: [-1, 0] };
const LAGEN = [[false, false], [true, false], [false, true], [true, true]]; // [waagrecht, senkrecht] gespiegelt
const TAUSCH = { w: { N: "N", S: "S", W: "O", O: "W" }, s: { N: "S", S: "N", W: "W", O: "O" } };
const fest = (c) => c === undefined || c === "#" || c === "o";
const GEGNER = Object.keys(Kern.ZEICHEN_ZU_GEGNER || {}).join("");

function inLage(kacheln, [w, s]) {
  let z = kacheln.map((r) => r.split(""));
  if (w) z = z.map((r) => r.reverse());
  if (s) z = z.reverse();
  return z;
}
const ohneInLage = (ohne, [w, s]) => ohne.map((x) => (w ? TAUSCH.w[x] : x)).map((x) => (s ? TAUSCH.s[x] : x));
// Innenwände (ohne Rand) als Schlüssel: daran erkennt man die Form eines erzeugten Raums (Türen, Gegner und Dinge setzen nie eine Wand)
const innenwaende = (z) => {
  const k = [];
  for (let j = 1; j < H - 1; j++) for (let i = 1; i < B - 1; i++) if (z[j][i] === "#") k.push(j * 100 + i);
  return k.join(",");
};
// Alle Formen in allen Lagen: Schlüssel der Innenwände -> [{ form, lage }]
function formKatalog() {
  const katalog = new Map();
  for (const form of Kern.RAUMFORMEN) for (const lage of LAGEN) {
    const k = innenwaende(inLage(form.kacheln, lage));
    if (!katalog.has(k)) katalog.set(k, []);
    katalog.get(k).push({ form, lage });
  }
  return katalog;
}
// Form eines erzeugten Raums: null = alte Vorlage (keine Innenwand), sonst [{ form, lage }]; undefined = passt zu nichts
function formVon(kacheln, katalog) {
  const k = innenwaende(kacheln);
  if (k === "") return null;
  return katalog.get(k);
}
// Ist jede Bodenkachel (alles außer Wand und Tisch) von der ersten Tür aus erreichbar?
function pruefeErreichbar(kacheln, wo) {
  const tueren = [];
  kacheln.forEach((zeile, j) => [...zeile].forEach((c, i) => { if (c === "T" || c === "X") tueren.push({ i, j }); }));
  assert.ok(tueren.length > 0, wo + ": keine Tür");
  const von = erreichbar(kacheln, tueren[0].i, tueren[0].j);
  kacheln.forEach((zeile, j) => [...zeile].forEach((c, i) => {
    if (!fest(c) && c !== "U") assert.ok(von.has(j * 100 + i), `${wo}: Kachel '${c}' (${i}, ${j}) nicht erreichbar`);
  }));
}

// Viele Stockwerke aus allen Schulen und Ebenen
const SEEDS = Array.from({ length: 70 }, (_, n) => n * 7919 + 17);
let gesammelt = null;
function alleRaeume() {
  if (gesammelt) return gesammelt;
  const katalog = formKatalog();
  gesammelt = [];
  for (let schule = 0; schule < 3; schule++) for (const ebene of [2, 1, 0]) for (const seed of SEEDS) {
    Kern.erzeugeStockwerk(seed, ebene, undefined, schule).definition.forEach((r) => {
      gesammelt.push({ ...r, form: formVon(r.kacheln, katalog), wo: `Schule ${schule + 1}, Ebene ${ebene}, Seed ${seed}, Raum ${r.typ} (${r.gitter.x}, ${r.gitter.y})` });
    });
  }
  return gesammelt;
}

test("Wenn der Kern geladen ist, dann gibt es 15 Raumformen als Schablonen mit Breite, Höhe, Kacheln, ausgeschlossenen Türen und Raumarten", () => {
  assert.equal(Kern.RAUMFORMEN.length, 15);
  for (const f of Kern.RAUMFORMEN) {
    assert.equal(typeof f.name, "string");
    assert.equal(f.breite, B, f.name);
    assert.equal(f.hoehe, H, f.name);
    assert.equal(f.kacheln.length, f.hoehe, f.name);
    for (const zeile of f.kacheln) { assert.equal(zeile.length, f.breite, f.name); assert.match(zeile, /^[#o.]+$/, f.name); }
    assert.equal(f.kacheln[0], "#".repeat(B), f.name + ": oberer Rand");
    assert.equal(f.kacheln[H - 1], "#".repeat(B), f.name + ": unterer Rand");
    assert.ok(f.kacheln.every((r) => r[0] === "#" && r[B - 1] === "#"), f.name + ": Seitenränder");
    assert.ok(Array.isArray(f.ohne) && Array.isArray(f.passt), f.name);
  }
  assert.deepEqual(Kern.RAUMFORMEN.find((f) => f.name === "Hufeisen").ohne, ["N"]);
});

test("Wenn eine Form in jeder Spiegellage alle erlaubten Türen bekommt, dann sind alle Türen erreichbar und es gibt keine Bodeninseln (ohne Tische wegzuräumen)", () => {
  for (const f of Kern.RAUMFORMEN) for (const lage of LAGEN) {
    const z = inLage(f.kacheln, lage);
    const seiten = ["N", "S", "W", "O"].filter((s) => !ohneInLage(f.ohne, lage).includes(s));
    for (const s of seiten) {
      const t = TUER_ORT[s];
      z[t.j][t.i] = "T";
      for (let j = t.j - 2; j <= t.j + 2; j++) for (let i = t.i - 2; i <= t.i + 2; i++) if (z[j] && z[j][i] === "o") z[j][i] = ".";
    }
    pruefeErreichbar(z.map((r) => r.join("")), f.name + " Lage " + lage);
  }
});

test("Wenn eine Form eine Tür ausschließt, dann liegt dort (in derselben Lage) wirklich Wand vor der Tür", () => {
  for (const f of Kern.RAUMFORMEN) for (const lage of LAGEN) {
    const z = inLage(f.kacheln, lage);
    for (const s of ohneInLage(f.ohne, lage)) {
      const t = TUER_ORT[s], [di, dj] = HINEIN[s];
      assert.equal(z[t.j + dj][t.i + di], "#", f.name + " " + s);
    }
  }
});

test("Wenn ein Raum Kiosk oder Schatzraum ist, dann steht im Umkreis von zwei Kacheln um Ware und Podest keine Innenwand, auch zu viert", () => {
  let kiosk = 0, schatz = 0;
  for (const seed of SEEDS) for (const ebene of [2, 0]) for (const spielerAnzahl of [1, 4]) {
    for (const r of Kern.neuesSpiel(seed, { phase: "spiel", ebene, schule: 1, spielerAnzahl }).stockwerk.raeume) {
      if (r.typ !== "kiosk" && r.typ !== "schatz") continue;
      if (r.typ === "kiosk") kiosk++; else schatz++;
      const k = r.kacheln;
      k.forEach((zeile, j) => [...zeile].forEach((c, i) => {
        if (c !== "W" && c !== "P") return;
        for (let b = Math.max(1, j - 2); b <= Math.min(k.length - 2, j + 2); b++) for (let a = Math.max(1, i - 2); a <= Math.min(zeile.length - 2, i + 2); a++) assert.notEqual(k[b][a], "#", `Seed ${seed}, ${r.typ}: Wand neben ${i},${j}`);
      }));
      assert.ok(k.slice(3, 9).every((zeile) => !zeile.slice(3, 17).includes("#")), `Seed ${seed}, ${r.typ}: Wand in der Mitte`);
    }
  }
  assert.ok(kiosk > 100 && schatz > 100);
});

test("Wenn in einem Raum ein Gegenstand liegt, dann nicht direkt an einer Wand (außer im engen Schulflur und Labyrinth, wo es kaum anders geht)", () => {
  let gesamt = 0, eng = 0;
  for (const r of alleRaeume()) r.kacheln.forEach((zeile, j) => [...zeile].forEach((c, i) => {
    if (c !== "g") return;
    gesamt++;
    if ([-1, 0, 1].some((b) => [-1, 0, 1].some((a) => r.kacheln[j + b][i + a] === "#"))) { eng++; assert.ok(r.form && ["Schulflur", "Labyrinth"].includes(r.form[0].form.name), r.wo + ": " + (r.form ? r.form[0].form.name : "Vorlage")); }
  }));
  assert.ok(gesamt > 200 && eng < gesamt * 0.1, eng + " von " + gesamt);
});

test("Wenn eine Form Bossraum sein darf, dann nur Kreuz, Nischen am Rand und Runde Arena, und vor jeder Seite steht der Endgegner frei", () => {
  const boss = Kern.RAUMFORMEN.filter((f) => f.passt.includes("boss"));
  assert.deepEqual(boss.map((f) => f.name).sort(), ["Kreuz", "Nischen am Rand", "Runde Arena"]);
  for (const f of boss) for (const lage of LAGEN) {
    const z = inLage(f.kacheln, lage);
    for (const s of ["N", "S", "W", "O"]) {
      const t = TUER_ORT[s], [di, dj] = HINEIN[s], g = { i: t.i + 3 * di, j: t.j + 3 * dj };
      for (let j = g.j - 1; j <= g.j + 1; j++) for (let i = g.i - 1; i <= g.i + 1; i++) assert.notEqual(z[j][i], "#", f.name + " vor " + s);
    }
    for (let i = 9; i <= 11; i++) assert.notEqual(z[1][i], "#", f.name + ": Platz der Turmuhr");
  }
});

test("Wenn dasselbe Stockwerk zweimal aus demselben Seed erzeugt wird, dann sind alle Räume gleich (auch im Spiel)", () => {
  for (const seed of SEEDS.slice(0, 30)) for (let schule = 0; schule < 3; schule++) {
    assert.deepStrictEqual(Kern.erzeugeStockwerk(seed, 1, undefined, schule), Kern.erzeugeStockwerk(seed, 1, undefined, schule), "Seed " + seed);
  }
  const a = Kern.neuesSpiel(4711, { phase: "spiel", schule: 2 }), b = Kern.neuesSpiel(4711, { phase: "spiel", schule: 2 });
  assert.deepStrictEqual(a.stockwerk.raeume.map((r) => r.kacheln), b.stockwerk.raeume.map((r) => r.kacheln));
});

test("Wenn viele Stockwerke erzeugt werden, dann kommen alle 15 Formen vor, spürbar oft, und die alten Vorlagen bleiben", () => {
  const raeume = alleRaeume();
  for (const r of raeume) assert.notEqual(r.form, undefined, r.wo + ": Innenwände passen zu keiner Form");
  const mitForm = raeume.filter((r) => r.form);
  const anteil = mitForm.length / raeume.length;
  assert.ok(anteil > 0.3 && anteil < 0.7, "Anteil neuer Formen: " + anteil.toFixed(2));
  const namen = new Set(mitForm.map((r) => r.form[0].form.name));
  assert.equal(namen.size, 15, "vorgekommen: " + [...namen].join(", "));
  // gespiegelt wie die alten Vorlagen: eindeutig waagrecht bzw. senkrecht gespiegelte Formen kommen vor
  assert.ok(mitForm.filter((r) => r.form.every((x) => x.lage[0])).length > 50, "waagrecht gespiegelt");
  assert.ok(mitForm.filter((r) => r.form.every((x) => x.lage[1])).length > 50, "senkrecht gespiegelt");
});

test("Wenn ein Raum erzeugt wird, dann sind alle Türen und alles im Raum (Gegner, Treppe, Podest, Waren, Start) erreichbar", () => {
  for (const r of alleRaeume()) pruefeErreichbar(r.kacheln, r.wo);
});

test("Wenn ein Raum die Form Hufeisen hat, dann hat er an der ausgeschlossenen Seite (nach dem Spiegeln) keine Tür", () => {
  let gesehen = 0;
  for (const r of alleRaeume()) {
    if (!r.form || r.form[0].form.name !== "Hufeisen") continue;
    gesehen++;
    const seiten = Kern.tuerSeiten(r.kacheln);
    // Waagrecht gespiegelt ist das Hufeisen gleich: alle passenden Lagen müssen die Tür ausschließen
    for (const { form, lage } of r.form) for (const s of ohneInLage(form.ohne, lage)) assert.ok(!seiten.includes(s), r.wo + ": Tür " + s);
  }
  assert.ok(gesehen > 20, "Hufeisen-Räume: " + gesehen);
});

test("Wenn ein Raum Bossraum, Kiosk oder Schatzraum ist, dann hat er eine alte Vorlage oder eine Form, die dafür taugt", () => {
  const art = { ausgang: "boss", kiosk: "kiosk", schatz: "schatz" };
  const zaehler = { boss: 0, kiosk: 0, schatz: 0 };
  for (const r of alleRaeume()) {
    if (!art[r.typ] || !r.form) continue;
    zaehler[art[r.typ]]++;
    assert.ok(r.form[0].form.passt.includes(art[r.typ]), r.wo + ": Form " + r.form[0].form.name);
  }
  assert.ok(zaehler.boss > 10 && zaehler.kiosk > 20 && zaehler.schatz > 20, "mit neuer Form: " + JSON.stringify(zaehler));
});

test("Wenn der Bossraum eine neue Form hat, dann steht der Endgegner frei (keine Wand im Umkreis einer Kachel bzw. vor der Turmuhr)", () => {
  let gesehen = 0;
  for (const r of alleRaeume()) {
    if (r.typ !== "ausgang") continue;
    r.kacheln.forEach((zeile, j) => [...zeile].forEach((c, i) => {
      if (c === "B" || c === "M") {
        gesehen++;
        for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) assert.notEqual(r.kacheln[b][a], "#", r.wo + ": Wand am Endgegner");
      }
      if (c === "U") { gesehen++; for (let a = i - 1; a <= i + 1; a++) assert.notEqual(r.kacheln[j + 1][a], "#", r.wo + ": Wand vor der Turmuhr"); }
    }));
  }
  assert.ok(gesehen > 100, "Endgegner gesehen: " + gesehen);
});

test("Wenn Gegner in einen erzeugten Raum gesetzt werden, dann stehen sie mindestens 3 Kacheln von jeder Tür entfernt", () => {
  for (const r of alleRaeume()) {
    const tueren = [];
    r.kacheln.forEach((zeile, j) => [...zeile].forEach((c, i) => { if (c === "T" || c === "X") tueren.push({ i, j }); }));
    r.kacheln.forEach((zeile, j) => [...zeile].forEach((c, i) => {
      if (!"vkwaeufnrb".includes(c)) return;
      for (const t of tueren) assert.ok(Math.max(Math.abs(t.i - i), Math.abs(t.j - j)) >= 3, r.wo + ": Gegner an der Tür");
    }));
  }
});

test("Wenn in Schule 3 ein Schatzraum oder Kiosk erzeugt wird, dann steht dort kein Gegner (alle Gegnerzeichen aus dem Datensatz)", () => {
  assert.ok(GEGNER.includes("n") && GEGNER.includes("r") && GEGNER.includes("b"), "Gegnerzeichen der Schule 3 im Datensatz: " + GEGNER);
  let raeume = 0;
  for (const ebene of [2, 1, 0]) for (const seed of SEEDS) {
    for (const r of Kern.erzeugeStockwerk(seed, ebene, undefined, 2).definition) {
      if (r.typ !== "schatz" && r.typ !== "kiosk") continue;
      raeume++;
      for (const c of r.kacheln.join("")) assert.ok(!GEGNER.includes(c), `Seed ${seed}, Ebene ${ebene}, ${r.typ}: Gegner '${c}'`);
    }
  }
  assert.ok(raeume > 300, "Schatzräume und Kioske: " + raeume);
});
