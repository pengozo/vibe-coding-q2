// Tests zum Einbau der vorhandenen Bilder (#89): Jedes Bild kommt im Spiel an, die Wahl ist fest, der Kern merkt nichts davon.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Kern = require("../js/kern.js");
const Bilder = require("../js/bilder.js");
const Zeichnen = require("../js/zeichnen.js");

const wurzel = path.join(__dirname, "..");
const KI = path.join(wurzel, "grafik", "ki-platzhalter");
const daKi = (pfad) => fs.existsSync(path.join(KI, pfad));

// Bilder, die absichtlich nicht im Spiel sind: [Muster, Grund]
const AUSNAHMEN = [
  [/^sheets\//, "Quellbögen: ihre Einzelbilder sind eingebaut"],
  [/^atlas\.png$/, "Quellbogen"],
  [/^items\/(abfangflieger|loeschpapierFlieger|fangNavi|saugSchwamm)\.png$/, "Gegenstand oder Synergie wurde entfernt (#80)"],
  [/^items\/(abprall|durchschlag|navi-flieger|schutzzeit|xp-magnet)\.png$/, "abgelöst: PR #91 hat für jede dieser Fähigkeiten und Schätze ein eigenes Bild"],
  [/^treppen\//, "abgelöst: die Figur läuft die Treppe im Raum hinunter, bevor das Stockwerk wechselt (Zeichnen.abgangFigur)"],
  [/^items\/(loesungsblatt|reichweite)\.png$/, "aus PR #51: dazu gibt es keinen Gegenstand im Kern"],
];

function alleKi(ordner = "") {
  return fs.readdirSync(path.join(KI, ordner), { withFileTypes: true }).flatMap((f) =>
    f.isDirectory() ? alleKi(ordner + f.name + "/") : f.name.endsWith(".png") ? [ordner + f.name] : []);
}
const tabellenPfade = () => new Set(Bilder.uebersicht().map((b) => b.pfad).concat(Bilder.umgebungEintraege(Bilder.UMGEBUNG_ALLE).flatMap((e) => [e.pfad, e.ersatz])));

test("Wenn ein Bild unter grafik/ki-platzhalter/ liegt, dann steht es in der Tabelle oder mit Grund auf der Ausnahmeliste", () => {
  const benutzt = tabellenPfade();
  const ohne = alleKi().filter((p) => !benutzt.has(p) && !AUSNAHMEN.some(([m]) => m.test(p)));
  assert.deepEqual(ohne, []);
});

test("Wenn ein Bild in der Tabelle steht, dann gibt es die Datei (eigenes Bild oder KI-Platzhalter)", () => {
  const fehlt = Bilder.uebersicht().map((b) => b.pfad).filter((p) => !daKi(p) && !fs.existsSync(path.join(wurzel, "grafik", p)));
  assert.deepEqual(fehlt, []);
});

test("Wenn ein Gegenstand im Kern ein Bild nennt und die Datei da ist, dann zeichnet das Spiel genau dieses Bild (Name ding-…), nicht die Ersatzform", () => {
  for (const satz of ["GEGENSTAENDE", "FAEHIGKEITEN", "AKTIVE", "SELTENE", "SCHAETZE"]) for (const typ of Object.keys(Kern[satz])) {
    if (daKi(Kern[satz][typ].bild + ".png")) assert.ok(Bilder.uebersicht().some((b) => b.name === "ding-" + typ) || Bilder.uebersicht().some((b) => b.name === typ && b.pfad === "items/" + typ + ".png"), typ);
  }
  for (const id of Object.keys(Kern.SYNERGIEN)) if (Kern.SYNERGIEN[id].bild) assert.ok(Bilder.uebersicht().some((b) => b.name === "syn-" + id && b.pfad === Kern.SYNERGIEN[id].bild + ".png"), id);
});

test("Wenn eine Einzeldatei gebaut wird, dann nennt umgebungPfade auch alle Bilder zum Nachladen, zuerst das eigene, dann den KI-Platzhalter", () => {
  const pfade = Bilder.umgebungPfade();
  for (const p of ["film/schulglocke-finale-oben.png", "kampf/papierkugel-rot-7.png", "raum/kiosk.png", "flur/gang-15.png", "raum/teppich-nacht.png"]) {
    const eigen = pfade.indexOf("grafik/" + p), ki = pfade.indexOf("grafik/ki-platzhalter/" + p);
    assert.ok(eigen >= 0 && ki > eigen, p);
  }
  assert.equal(new Set(pfade).size, pfade.length);
});

test("Wenn ein Bild erst bei Bedarf lädt, dann wird es einmal angefragt, das eigene Bild vor dem KI-Platzhalter", () => {
  const { runInNewContext } = require("node:vm");
  const angefragt = [];
  class Image { set src(v) { this.pfad = v; angefragt.push(v); if (v.startsWith("grafik/ki-platzhalter/")) this.onload(); else this.onerror(); } }
  const B = runInNewContext(fs.readFileSync(path.join(wurzel, "js", "bilder.js"), "utf8") + ";Bilder", { Image, window: {} });
  assert.ok(!angefragt.some((p) => p.includes("treppen/") || p.includes("papierkugel-rot")), "nicht schon beim Start");
  B.holen("papierkugel-rot-0"); B.holen("papierkugel-rot-0");
  assert.deepEqual(angefragt.filter((p) => p.includes("papierkugel-rot")), ["grafik/kampf/papierkugel-rot-0.png", "grafik/ki-platzhalter/kampf/papierkugel-rot-0.png"]);
  assert.equal(B.holen("papierkugel-rot-0").pfad, "grafik/ki-platzhalter/kampf/papierkugel-rot-0.png");
  assert.equal(B.uebersicht().find((b) => b.name === "papierkugel-rot-0").quelle, "ki");
});

// ---------- Geschosse und Gegner ----------
test("Wenn eine Figur wirft, dann folgt die Farbe der Papierkugel der Wirkung, sonst der Figur; ohne Figur ist sie weiß", () => {
  const f = (g, s) => Bilder.kugelFarbe(g, s, false);
  const farben = [1, 2, 3, 4, 5, 6].map((n) => f({}, { aussehen: n }));
  assert.ok(new Set(farben).size >= 5, farben.join(" "));
  assert.equal(f({ klecks: true }, { aussehen: 2 }), "blau");
  assert.equal(f({ klebt: true }, { aussehen: 1 }), "pink");
  assert.equal(f({ spur: true }, { aussehen: 1 }), "gold");
  assert.equal(f({ lenkt: true }, { aussehen: 2 }), "tuerkis");
  assert.equal(f({ syn: ["billard"], lenkt: true }, { aussehen: 1 }), "violett");
  assert.equal(f({}, { aussehen: 1, rausch: 100 }), "orange");
  assert.equal(f({}, undefined), "weiss");
});

test("Wenn die Ballmaschine da ist, dann ist jede Papierkugel blau oder weiß (die Tennisbälle sind auch rund: gelbgrün, grün, orange, pink)", () => {
  for (const g of [{}, { spur: true }, { klebt: true }, { lenkt: true }, { syn: ["billard"] }]) for (let n = 1; n <= 6; n++) assert.ok(["blau", "weiss"].includes(Bilder.kugelFarbe(g, { aussehen: n }, true)));
});

test("Wenn die Zeit läuft, dann dreht sich die Papierkugel durch acht Bilder und jedes hat eine Datei", () => {
  const namen = new Set();
  for (let t = 0; t < 40; t++) namen.add(Bilder.kugelBildName("rot", t));
  assert.equal(namen.size, 8);
  for (const farbe of ["blau", "gold", "gruen", "orange", "pink", "rot", "tuerkis", "violett", "weiss"]) assert.ok(daKi("kampf/" + Bilder.kugelBildName(farbe, 5) + ".png"), farbe);
});

test("Wenn ein Gegner mit vier Laufbildern läuft, dann wechseln sie mit dem Weg; andere Gegner haben keine", () => {
  assert.deepEqual([0, 0.4, 0.8, 1.2, 1.6].map((w) => Bilder.laufBildName("zahnrad", w + 0.01, 0.4)), ["zahnrad-0", "zahnrad-1", "zahnrad-2", "zahnrad-3", "zahnrad-0"]);
  assert.equal(Bilder.laufBildName("vokabelheft", 1, 0.4), null);
});

// ---------- Räume ----------
const mitTyp = (typ, aktuell = 1, ebene = 1) => ({ schule: 0, ebene, stockwerk: { aktuell, thema: "mathe", raeume: Array.from({ length: 9 }, () => ({ typ })) } });
test("Wenn ein Raum Start, Treppe, Kiosk oder Schatzraum ist, dann hat er seinen Bereich; der Bossraum behält das Thema", () => {
  assert.equal(Bilder.bereichVon(mitTyp("start")), "flur");
  assert.equal(Bilder.bereichVon(mitTyp("treppe")), "flur");
  assert.equal(Bilder.bereichVon(mitTyp("kiosk")), "mensa");
  assert.equal(Bilder.bereichVon(mitTyp("schatz")), "sternwarte");
  assert.equal(Bilder.bereichVon(mitTyp("ausgang")), null);
  assert.equal(Bilder.bereichVon({}), null);
});

test("Wenn ein Raum normal ist, dann ist er meist Fachraum, manchmal Werkstatt oder Sanitätsraum, und immer gleich (Raumkennung)", () => {
  const zahl = {};
  for (let ebene = 0; ebene < 3; ebene++) for (let nr = 0; nr < 9; nr++) for (const typ of ["normal", "gegenstand"]) {
    const b = Bilder.bereichVon(mitTyp(typ, nr, ebene));
    assert.equal(b, Bilder.bereichVon(mitTyp(typ, nr, ebene)));
    zahl[b] = (zahl[b] || 0) + 1;
  }
  assert.ok(zahl.werkstatt > 0 && zahl.sanitaet > 0 && zahl.null > (zahl.werkstatt + zahl.sanitaet) * 1.5, JSON.stringify(zahl));
});

function alleRaeume() {
  const aus = [];
  for (let seed = 1; seed <= 10; seed++) for (const schule of [0, 1, 2]) for (const ebene of [0, 1, 2]) {
    const z = Kern.neuesSpiel(seed, { schule, ebene });
    z.stockwerk.raeume.forEach((r, n) => aus.push({ ...z, stockwerk: { ...z.stockwerk, aktuell: n }, raum: { ...z.raum, kacheln: r.kacheln, breite: r.kacheln[0].length, hoehe: r.kacheln.length }, typ: r.typ }));
  }
  return aus;
}

test("Wenn Deko in einem besonderen Raum geplant wird, dann steht sie in der oberen Wand oder auf freiem Boden am Rand", () => {
  let teile = 0, kiosk = 0, theken = 0;
  for (const z of alleRaeume()) {
    const b = Bilder.bereichVon(z);
    if (!b) continue;
    const k = z.raum.kacheln, id = Bilder.raumKennung(z);
    const wand = Bilder.wandDekoPlan(b, id, k, Bilder.pflichtDeko(b, z));
    const belegt = new Set();
    for (const d of wand) for (let n = 0; n < d.eintrag.w / 32; n++) {
      assert.equal(k[0][d.i + n], "#"); assert.equal(k[1][d.i + n], ".");
      assert.ok(!belegt.has(d.i + n)); belegt.add(d.i + n);
    }
    for (const d of Bilder.randDekoPlan(b, id, k)) {
      assert.ok(["deko/pflanze", "raum/teleskop", "raum/werkzeugkasten"].includes(d.eintrag.pfad), d.eintrag.pfad + " blockiert nicht und darf nicht wie ein Tisch aussehen");
      assert.equal(k[d.j][d.i], ".");
      assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([x, y]) => k[d.j + y][d.i + x] === "#"));
      teile++;
    }
    if (b === "mensa") { kiosk++; if (wand.some((d) => d.eintrag.pfad === "raum/kiosk")) theken++; }
  }
  assert.ok(teile > 50 && kiosk > 50 && theken / kiosk > 0.85, teile + " " + theken + "/" + kiosk);
});

test("Wenn ein Raum im Treppenflur nach unten ins EG führt, dann hängt der Wegweiser links von der Treppe (der Pfeil zeigt zu ihr)", () => {
  let n = 0;
  for (const z of alleRaeume().filter((r) => r.typ === "treppe")) {
    const plan = Bilder.wandDekoPlan("flur", Bilder.raumKennung(z), z.raum.kacheln, Bilder.pflichtDeko("flur", z));
    const w = plan.find((d) => d.eintrag.pfad === "raum/wegweiser");
    if (z.ebene !== 1) assert.equal(w, undefined);
    else if (w) { n++; assert.ok(w.i < z.raum.kacheln.find((r) => r.includes("t")).indexOf("t")); }
  }
  assert.ok(n > 10, String(n));
});

test("Wenn ein Tisch im Weg steht, dann zeigt jeder Bereich ein Möbel, das wie ein Hindernis aussieht; im Fachraum manchmal einen Tisch mit Heft", () => {
  const tischartig = ["raum/sitzbank", "raum/essen", "raum/planetarium", "raum/werkbank", "raum/liege", "raum/tisch-heft"];
  for (const b of ["flur", "mensa", "sternwarte", "werkstatt", "sanitaet"]) assert.ok(tischartig.includes(Bilder.hindernisBild(b, 5, 3, 4)), b);
  const namen = new Set();
  for (let i = 0; i < 20; i++) for (let j = 0; j < 12; j++) namen.add(Bilder.hindernisBild(null, 5, i, j));
  assert.deepEqual([...namen].sort(), ["raum/tisch-heft", null].sort());
});

test("Wenn ein Flur Türen hat, dann verbindet die Leitlinie sie: jede Kachel passt zu ihren Nachbarn (Nord 1, Ost 2, Süd 4, West 8)", () => {
  let linien = 0;
  for (const z of alleRaeume().filter((r) => ["start", "treppe"].includes(r.typ))) {
    const k = z.raum.kacheln, plan = Bilder.gangPlan(k);
    for (const ort of Object.keys(plan)) {
      const [i, j] = ort.split(",").map(Number), n = plan[ort];
      assert.ok(n >= 1 && n <= 15 && !"#oTXt".includes(k[j][i]), ort);
      for (const [bit, di, dj, gegen] of [[1, 0, -1, 4], [2, 1, 0, 8], [4, 0, 1, 1], [8, -1, 0, 2]]) {
        if (!(n & bit)) continue;
        const nachbar = plan[(i + di) + "," + (j + dj)];
        assert.ok(nachbar ? nachbar & gegen : "TXt".includes(k[j + dj][i + di]), ort + " Richtung " + bit);
      }
      linien++;
    }
    k.forEach((zeile, j) => [...zeile].forEach((c, i) => { if (c === "T") assert.ok([[0, 1, 1], [0, -1, 4], [1, 0, 8], [-1, 0, 2]].some(([di, dj, bit]) => plan[(i + di) + "," + (j + dj)] & bit), "Tür " + i + "," + j); }));
  }
  assert.ok(linien > 500);
});

test("Wenn ein Teppich liegt, dann nur ganz auf dem Boden (kein Teil unter Wand, Tisch oder Tür)", () => {
  const zahl = {};
  for (const z of alleRaeume()) {
    for (const t of Bilder.teppichPlan(z.typ, z.raum.kacheln)) {
      zahl[z.typ] = (zahl[z.typ] || 0) + 1;
      for (let j = Math.floor(t.y); j < Math.ceil(t.y + 2); j++) for (let i = t.x; i < t.x + 3; i++) assert.ok(!"#oTXt".includes(z.raum.kacheln[j][i]), z.typ);
    }
  }
  assert.ok(zahl.start > 10 && zahl.schatz > 10 && zahl.kiosk > 10, JSON.stringify(zahl));
});

test("Wenn im Schatzraum mehrere Podeste stehen (Koop, #90), dann liegt unter jedem ein eigener Teppich; hat einer keinen Platz, dann liegt keiner", () => {
  const k = ["##########", "#........#", "#.P...P..#", "#........#", "#........#", "#.P.....P#", "#........#", "##########"];
  assert.deepEqual(Bilder.teppichPlan("schatz", k).map((t) => [t.x, t.y]), []);
  const frei = k.map((z) => z.replace(".....P#", "......#"));
  assert.deepEqual(Bilder.teppichPlan("schatz", frei).map((t) => [t.x, t.y]), [[1, 1.5], [5, 1.5], [1, 4.5]]);
  assert.deepEqual(Bilder.teppichPlan("normal", k), []);
});

// ---------- Zeichnen mit Attrappe: Welches Bild kommt auf die Leinwand? ----------
function leinwand() {
  const bilder = [], texte = [];
  const ctx = new Proxy({ bilder, texte }, {
    get(o, k) {
      if (k in o) return o[k];
      return (...a) => {
        if (k === "drawImage") bilder.push(a[0].name || "?");
        if (k === "fillText") texte.push(String(a[0]));
        if (k === "measureText") return { width: String(a[0]).length * 8 };
        if (/^create.*Gradient$/.test(k)) return { addColorStop() {} };
        return undefined;
      };
    },
    set(o, k, v) { o[k] = v; return true; },
  });
  return ctx;
}
// Zeichnen läuft im Browser mit globalen Namen; hier mit Bildern, die alle „da“ sind (oder keins).
function mitBildern(da, tun) {
  const groesse = (n) => ({ name: n, width: /schockwelle|treppen|spieler-\d.*-\d+$/.test(n) ? 64 : /krone|ding|kugel|treffer|funkeln|preis|rueck/.test(n) ? 16 : 32, height: 32 });
  const B = { ...Bilder, holen: (n) => (da(n) ? groesse(n) : null), holenUmgebung: (p) => (da(p) ? groesse(p) : null) };
  const alt = { Kern: global.Kern, Bilder: global.Bilder, document: global.document, matchMedia: global.matchMedia, Kamera: global.Kamera };
  Object.assign(global, { Kern, Bilder: B, Kamera: require("../js/kamera.js"), matchMedia: () => ({ matches: false }) });
  global.document = { body: { classList: { contains: () => false } } };
  try { return tun(); } finally { Object.assign(global, alt); for (const k in alt) if (alt[k] === undefined) delete global[k]; }
}
const alle = () => true, keins = () => false;

test("Wenn die Bilder da sind, dann zeichnet die Papierkugel ihr Farbbild und der Gegnerflieger bleibt der Papierflieger", () => {
  mitBildern(alle, () => {
    Zeichnen.jetzt = 0; Zeichnen.ballmaschine = null; Zeichnen.figurenJetzt = [{ aussehen: 2 }];
    let ctx = leinwand();
    Zeichnen.geschoss(ctx, { x: 2, y: 2, vx: 1, vy: 0, radius: Kern.GESCHOSS_RADIUS, figur: 0 });
    assert.ok(ctx.bilder.length > 1 && new Set(ctx.bilder).size === 1, "Kugel mit Schweif"); // die Nachbilder sind dasselbe Bild
    assert.match(ctx.bilder[0], /^papierkugel-rot-\d$/);
  });
  mitBildern((n) => n === "papierkugel", () => { // Farbbild fehlt: die einfache Papierkugel wie bisher
    const ctx = leinwand();
    Zeichnen.geschoss(ctx, { x: 2, y: 2, vx: 1, vy: 0, radius: Kern.GESCHOSS_RADIUS, figur: 0 });
    assert.deepEqual(ctx.bilder, ["papierkugel"]);
  });
});

test("Wenn eine Figur im Koop am Boden liegt, dann erscheint das Geist-Bild; fehlt es, die durchsichtige Figur", () => {
  const s = { ...Kern.neuesSpiel(1, {}).spieler[0], herzen: 0, x: 3, y: 3 };
  mitBildern(alle, () => { const ctx = leinwand(); Zeichnen.figur(ctx, s, 0); assert.deepEqual(ctx.bilder, ["geist"]); });
  mitBildern((n) => n.startsWith("spieler-"), () => { const ctx = leinwand(); Zeichnen.figur(ctx, s, 0); assert.match(ctx.bilder.join(), /^spieler-1-/); });
});

test("Wenn ein Raum-Objekt oder eine Schutzanzeige ein Bild hat, dann erscheint das Bild", () => {
  mitBildern(alle, () => {
    let ctx = leinwand();
    Zeichnen.raumObjekte(ctx, { objekte: [{ art: "attrappe", typ: "pappaufsteller", x: 3, y: 3, rest: 200, leben: 5 }, { art: "schild", typ: "aktenordner", x: 5, y: 3, rest: 200 }, { art: "automat", typ: "tischtennis", x: 7, y: 3, rest: 200 }] });
    assert.deepEqual(ctx.bilder, ["ding-pappaufsteller", "ding-aktenordner", "ding-tischtennis"]);
    ctx = leinwand();
    leiste(ctx, { notfallMax: 1, umschlag: 1, alarm: 1 });
    assert.deepEqual(ctx.bilder.slice(-3), ["ding-notfallknopf", "ding-schutzumschlag", "ding-alarmfolie"]);
  });
});

test("Wenn die Treppe gesperrt ist, dann zeigt sie das Schloss; wenn sie frei ist, dann wechseln Pfeil und leere Treppe", () => {
  mitBildern(alle, () => {
    const bild = (tuerenZu, tick) => { const ctx = leinwand(); Zeichnen.treppe(ctx, 5, 5, { tick, raum: { tuerenZu }, spieler: [] }); return ctx.bilder.join(); };
    assert.equal(bild(true, 0), "treppe-gesperrt");
    const frei = new Set(); for (let t = 0; t < 120; t++) frei.add(bild(false, t));
    assert.deepEqual([...frei].sort(), ["treppe", "treppe-leer"]);
  });
});

test("Wenn es ein Stockwerk tiefer geht, dann zeigt das Bild erst das alte Stockwerk mit der Figur auf der Treppe, danach das neue", () => {
  const raum = ["##########", "#S.......#", "#........#", "#.......t#", "##########"];
  const start = Kern.neuesSpiel(4, { ebene: 2, phase: "spiel", raum }), oben = { ...start, tick: 499, spieler: [{ ...start.spieler[0], x: 8.2, y: 3.4 }] };
  const unten = { ...Kern.neuesSpiel(9, { ebene: 1, phase: "spiel" }), tick: 500, gegner: [] };
  const neu = () => { Zeichnen.abgang = Zeichnen.abgangAlt = null; };
  mitBildern(alle, () => {
    neu();
    const vorher = JSON.stringify(unten);
    assert.equal(Zeichnen.abgangSchritt(oben).ebene, 2);
    const ebenen = [], laeuft = [];
    for (let t = 0; t < 120; t++) { ebenen.push(Zeichnen.abgangSchritt({ ...unten, tick: 500 + t }).ebene); laeuft.push(Zeichnen.abgangLaeuft); }
    const n = ebenen.filter((e) => e === 2).length;
    assert.equal(n, Zeichnen.ABGANG_DAUER);
    assert.ok(n >= 45 && n <= 75, "gut eine Sekunde: " + n);
    assert.ok(ebenen.slice(0, n).every((e) => e === 2) && ebenen.slice(n).every((e) => e === 1), "kein Hin und Her");
    assert.deepEqual(laeuft, ebenen.map((e) => e === 2), "so lange nimmt die Eingabe keine Bewegung an");
    assert.equal(JSON.stringify(unten), vorher, "der Zustand bleibt, wie er ist");
    // Gegner im neuen Raum: sofort das neue Stockwerk (nie eine Gefahr verdecken)
    neu(); Zeichnen.abgangSchritt(oben);
    assert.equal(Zeichnen.abgangSchritt({ ...unten, gegner: [{ id: 1, typ: "vokabelheft", x: 3, y: 3 }] }).ebene, 1);
    // im Koop zurückgerechnet (doch nicht auf der Treppe): sofort wieder das Spiel oben
    neu(); Zeichnen.abgangSchritt(oben); Zeichnen.abgangSchritt(unten);
    Zeichnen.abgangSchritt({ ...oben, tick: 503 });
    assert.equal(Zeichnen.abgangLaeuft, false);
    // neuer Lauf und neue Schule: keine Treppe
    for (const z of [{ ...oben, tick: 1, ebene: 1 }, { ...unten, schule: 1 }]) { neu(); Zeichnen.abgangSchritt(oben); Zeichnen.abgangSchritt(z); assert.equal(Zeichnen.abgangLaeuft, false); }
  });
  neu();
});

test("Wenn die Figur die Treppe hinuntergeht, dann sinkt sie Stufe für Stufe und ist vor dem Ende verschwunden", () => {
  mitBildern(alle, () => {
    const altV = Zeichnen.versatz, altJ = Zeichnen.jetzt; Zeichnen.versatz = { x: 0, y: 0 };
    Zeichnen.abgang = { seit: 0, ort: { i: 8, j: 3 } };
    const hoehen = [];
    for (let t = 0; t < Zeichnen.ABGANG_DAUER; t++) { Zeichnen.jetzt = t; const ctx = leinwand(); let y = null; ctx.drawImage = (b, x, yy) => { y = yy; }; Zeichnen.abgangFigur(ctx, { x: 8.5, y: 3.3, aussehen: 1 }, 0); hoehen.push(y); }
    const da = hoehen.filter((y) => y !== null).slice(12);
    assert.ok(da.every((y, k) => k === 0 || y >= da[k - 1]), "nie wieder hinauf");
    assert.ok(da[da.length - 1] - da[0] > 60, "ganz hinunter");
    assert.equal(hoehen[hoehen.length - 1], null);
    Zeichnen.versatz = altV; Zeichnen.jetzt = altJ; Zeichnen.abgang = null;
  });
});

// Symbolleiste (#115): eine Figur mit den Angaben `mehr`, im Spielbild 1280 × 576
function leiste(ctx, mehr, zustand = {}) {
  const s = { herzen: 3, muenzen: 5, x: 5, y: 5, ...mehr };
  Zeichnen.symbolLeiste(ctx, { phase: "spiel", tick: 1000, schule: 0, gegner: [], spieler: [s], ...zustand }, s, { hoehe: 576, breite: 1280 });
  return ctx;
}

test("Wenn Rolle, Stoß und Fähigkeit bereit sind oder laden, dann zeigt die Symbolleiste je ein Bild, und der Anteil stimmt (#115)", () => {
  mitBildern(alle, () => {
    Zeichnen.hinweisMerker = {};
    assert.deepEqual(leiste(leinwand(), { aktiv: "stoppuhr", ladung: 1, wurfart: "bumerang" }).bilder, ["muenze-0", "ding-stoppuhr", "hud-rolle", "rueckstoss-bereit", "ding-bumerang"]);
    const teile = (mehr) => Object.fromEntries(Zeichnen.symbole({ schule: 0 }, { herzen: 3, ...mehr }, false).map((e) => [e.art, e.voll]));
    assert.deepEqual(teile({}), { rolle: 1, stoss: 1 });
    assert.equal(teile({ rueckstossRest: Kern.RUECKSTOSS.abklingzeit / 2 }).stoss, 0.5);
    assert.equal(teile({ rolleWarten: Kern.ROLLE.abklingzeit }).rolle, 0);
    assert.equal(teile({ aktiv: "stoppuhr", ladung: 0 }).aktiv, 0);
    assert.equal(teile({ aktiv: "stoppuhr", ladung: 99 }).aktiv, 1);
    assert.deepEqual(Zeichnen.symbole({ schule: 0 }, { herzen: 0 }, false), [], "am Boden: keine Symbole");
  });
});

test("Wenn der Run beginnt, dann steht die Taste neben dem Symbol; nach einigen Sekunden nicht mehr, auf dem iPad nie (#115)", () => {
  mitBildern(alle, () => {
    Zeichnen.hinweisMerker = {};
    const texte = (tick) => leiste(leinwand(), {}, { tick }).texte.join();
    assert.match(texte(10), /Shift/);
    assert.doesNotMatch(texte(10 + Zeichnen.HINWEIS_DAUER), /Shift/);
    assert.match(texte(5), /Shift/, "neuer Run: wieder von vorn");
    assert.ok(Zeichnen.symbole({ schule: 0 }, { herzen: 3, notfallMax: 1 }, true).every((e) => !e.taste));
  });
});

test("Wenn man mit allem ausgestattet ist, dann bleiben die Anzeigen auf den Wandstreifen und neben dem Lebensbalken des Endgegners (#115)", () => {
  mitBildern(alle, () => {
    const alt = global.Rahmen, felder = [];
    global.Rahmen = { ...alt, feld: (c, x, y, b, h) => felder.push({ x, y, b, h }) };
    try {
      Zeichnen.hinweisMerker = {};
      leiste(leinwand(), { muenzen: 999, aktiv: "stoppuhr", ladung: 99, wurfart: "bumerang", notfallMax: 1, umschlag: 1, alarm: 1 });
      assert.equal(felder.length, 7);
      for (const f of felder) assert.ok(f.y >= 576 - 36 && f.x + f.b < 586, JSON.stringify(f));
    } finally { global.Rahmen = alt; }
    for (const herzenMax of [3, 8, 14, 30]) assert.ok(Zeichnen.herzenEnde({ herzenMax, schutz: 2 }) <= 330, herzenMax + " Herzen reichen nicht bis zur Tür");
  });
});

test("Wenn ein Gegner unter der Symbolleiste steht, dann wird sie blass (#115)", () => {
  mitBildern(alle, () => {
    const alt = Zeichnen.versatz; Zeichnen.versatz = { x: 0, y: 0 };
    const deckung = (y) => Zeichnen.anzeigeDeckung({ spieler: [], gegner: [{ x: 3, y }] }, 0, 440, 576 - Zeichnen.SYMBOL + 6, 636); // wie symbolLeiste
    assert.equal(deckung(11.3), 0.35);
    assert.equal(deckung(10.7), 1, "letzte Reihe im normalen Raum: daneben, nicht darunter");
    Zeichnen.versatz = alt;
  });
});

test("Wenn ein Gegner getroffen wird, dann erscheint kurz der Trefferblitz", () => {
  mitBildern(alle, () => {
    const alt = Zeichnen.merkerGegner; Zeichnen.merkerGegner = {};
    const e = { id: 7, typ: "vokabelheft", x: 3, y: 3, leben: 3, blinken: 0 };
    const male = (tick, blinken) => { Zeichnen.jetzt = tick; const ctx = leinwand(); Zeichnen.gegner(ctx, { ...e, blinken }); return ctx.bilder.filter((n) => n.startsWith("treffer")); };
    assert.deepEqual(male(10, 0), []);
    assert.deepEqual(male(11, 6), ["treffer-0"]);
    assert.deepEqual(male(15, 2), ["treffer-1"]);
    assert.deepEqual(male(30, 0), []);
    Zeichnen.merkerGegner = alt;
  });
});

// ---- PR #91: die Zeichenstellen benutzen die neuen Bilder (Leinwand als Attrappe, die nur mitschreibt) ----
function mitschreiben() {
  const namen = [], log = [];
  const ctx = new Proxy({}, { get: (z, n) => (n in z ? z[n] : n === "drawImage" ? (b, ...a) => log.push({ name: b.name, a }) : n === "measureText" ? () => ({ width: 10 }) : n.startsWith("create") ? () => ({ addColorStop() {} }) : () => {}), set: (z, n, w) => ((z[n] = w), true) });
  const alt = Bilder.holen;
  Bilder.holen = (name) => (namen.push(name), Bilder.uebersicht().some((b) => b.name === name) ? { name, width: 32, height: 32 } : null);
  return { ctx, log, zurueck: () => { Bilder.holen = alt; } };
}

test("Wenn Bosstür, Ausgang, Geschosse, Flächen und Hülle gezeichnet werden, dann mit den Bildern aus PR #91", () => {
  global.Kern = Kern; global.Bilder = Bilder; global.window = global.window || { devicePixelRatio: 1 };
  const m = mitschreiben(), Z = Object.create(Zeichnen);
  Z.jetzt = 0; Z.farben = { schatten: "#000" }; Z.figurenJetzt = []; Z.block = () => {};
  const gezeichnet = (tun) => { m.log.length = 0; tun(); return m.log.map((l) => l.name); };
  const gegnerisch = { x: 5, y: 5, vx: 1, vy: 0, radius: 0.15, von: "gegner" }, eigen = { ...gegnerisch, von: "spieler" };
  try {
    assert.deepEqual(gezeichnet(() => Z.bossTuer(m.ctx, { i: 5, j: 0, seite: "N" }, true)).slice(0, 1), ["bosstuer-zu"]);
    assert.equal(gezeichnet(() => Z.bossTuer(m.ctx, { i: 5, j: 0, seite: "N" }, false)).filter((n) => n.startsWith("feuerschale-")).length, 2, "zwei Feuerschalen");
    assert.deepEqual(gezeichnet(() => Z.bossTuer(m.ctx, { i: 0, j: 5, seite: "W" }, false)), ["bosstuer-auf"], "in der Seitenwand ohne Schalen");
    assert.deepEqual(gezeichnet(() => Z.ausgangstuer(m.ctx, 5, 0, false, false)), ["ausgang-auf"]);
    assert.deepEqual(gezeichnet(() => Z.geschoss(m.ctx, { ...gegnerisch, muster: "note" })), ["note"]);
    assert.deepEqual(gezeichnet(() => Z.geschoss(m.ctx, { ...eigen, flamme: true })), ["flamme-0"]);
    assert.deepEqual(gezeichnet(() => Z.geschoss(m.ctx, { ...eigen, bombe: { art: "mine", scharf: false } })), ["wurf-knetmine-0"]);
    assert.deepEqual(gezeichnet(() => Z.geschoss(m.ctx, { ...eigen, bumerang: { weg: 1 } })), ["wurf-bumerang"]);
    assert.deepEqual(gezeichnet(() => Z.geschoss(m.ctx, { ...eigen, abgelenkt: true })), ["abgelenkt"]);
    assert.deepEqual(gezeichnet(() => Z.umschlagHuelle(m.ctx, { x: 5, y: 5 })), ["schutzhuelle"]);
    assert.deepEqual(gezeichnet(() => Z.bodenzonen(m.ctx, { zonen: [{ typ: "zirkelfalle", x: 5, y: 5, rest: 200 }, { typ: "kreidestaub", x: 5, y: 5, rest: 200 }] })), ["zone-zirkel", "zone-kreide"]);
  } finally { m.zurueck(); }
});

test("Wenn eine Säurepfütze gezeichnet wird, dann deckt das Bild genau ihre Trefferfläche, erst als Warnung, dann gefüllt", () => {
  const m = mitschreiben(), Z = Object.create(Zeichnen), r = Kern.GEGNERTYPEN.reagenzglas.pfuetzeRadius;
  Z.jetzt = 0;
  try {
    for (const [vor, name] of [[20, "pfuetze-0"], [0, "pfuetze-1"]]) {
      m.log.length = 0;
      Z.pfuetze(m.ctx, { x: 5, y: 4, radius: r, vor, rest: 200 });
      const p = Z.bildschirm(5, 4), [, , , , x, y, b, h] = m.log[0].a;
      assert.equal(m.log[0].name, name);
      assert.deepEqual([x, y, b, h], [p.x - r * Z.KACHEL_B, p.y - r * Z.KACHEL_H, 2 * r * Z.KACHEL_B, 2 * r * Z.KACHEL_H]);
    }
  } finally { m.zurueck(); }
});

test("Wenn eine Figur Banknachbar und Maskottchen hat, dann laufen sie als eigene Figuren mit, und der Banknachbar hebt beim Wurf den Arm", () => {
  mitBildern(alle, () => {
    const altV = Zeichnen.versatz, altJ = Zeichnen.jetzt; Zeichnen.versatz = { x: 0, y: 0 }; Zeichnen.begleiterStand = {};
    const male = (t, b, schuss) => { Zeichnen.jetzt = t; const ctx = leinwand(); Zeichnen.begleiter(ctx, b, {}, 0, schuss || []); return ctx.bilder.join(); };
    const N = (x, y) => ({ art: "banknachbar", x, y }), M = (x, y) => ({ art: "klassenmaskottchen", x, y });
    assert.equal(male(0, N(5, 5)), "banknachbar-unten-0", "steht");
    const lauf = new Set(); for (let t = 1; t < 30; t++) lauf.add(male(t, N(5 - t * 0.08, 5)));
    assert.deepEqual([...lauf].sort(), [0, 1, 2, 3].map((k) => "banknachbar-links-" + k), "läuft nach links");
    assert.equal(male(60, N(5 - 29 * 0.08, 5)), "banknachbar-links-0", "bleibt stehen und schaut weiter nach links");
    const schuss = [{ figur: 0, x: 2.68, y: 5.3, vx: 0, vy: 0.2 }];
    assert.equal(male(61, N(2.68, 5), schuss), "banknachbar-unten-wurf");
    assert.equal(male(80, N(2.68, 5)), "banknachbar-links-0");
    assert.equal(male(81, N(2.68, 5), [{ ...schuss[0], figur: 1 }]), "banknachbar-links-0", "fremder Wurf");
    male(0, M(3, 3)); assert.match(male(1, M(3, 2.9)), /^maskottchen-oben-/);
    assert.match(male(2, { art: "radiergummikreis", x: 1, y: 1 }), /radiergummi/);
    Zeichnen.versatz = altV; Zeichnen.jetzt = altJ; Zeichnen.begleiterStand = {};
  });
});

// Pfad-Leinwand, die nur die Rechtecke mitschreibt
const pfadSpion = () => { const r = []; return { r, beginPath() { r.length = 0; }, rect(...a) { r.push(a); } }; };

test("Wenn die Turmuhr angreift, dann gibt es zu jedem Teil ein Bild, und Strahl, Fläche und Ring liegen im Raster der Pixelgrafik (#116)", () => {
  assert.equal(Bilder.UHR_TEILE.length, 17);
  for (const n of Bilder.UHR_TEILE) assert.ok(daKi("kampf/" + n + ".png"), n);
  const imRaster = (r) => r.every((a) => a.every((v) => Number.isInteger(v / Zeichnen.SKALIERUNG)));
  const ctx = pfadSpion();
  Zeichnen.pixelOval(ctx, 301.3, 200.7, 57.6, 43.2);
  assert.ok(ctx.r.length > 30 && imRaster(ctx.r), "Fläche");
  const flaeche = ctx.r.reduce((n, a) => n + a[2] * a[3], 0);
  assert.ok(Math.abs(flaeche / (Math.PI * 57.6 * 43.2) - 1) < 0.05, "Die Fläche ist so groß wie die Gefahrenzone");
  Zeichnen.pixelRing(ctx, 301.3, 200.7, 57.6, 43.2);
  assert.ok(ctx.r.length > 20 && imRaster(ctx.r), "Ring");
  for (const [a, b] of [[{ x: 600, y: 60 }, { x: 40, y: 400 }], [{ x: 600, y: 60 }, { x: 640, y: 560 }], [{ x: 600, y: 60 }, { x: 1200, y: 60 }], [{ x: 600, y: 60 }, { x: 600, y: 560 }]]) {
    Zeichnen.pixelBalken(ctx, a, b, 52);
    const soll = Math.hypot(b.x - a.x, b.y - a.y) * 52, ist = ctx.r.reduce((n, q) => n + q[2] * q[3], 0);
    assert.ok(imRaster(ctx.r) && Math.abs(ist / soll - 1) < 0.05, "Der Strahl ist so breit wie die Gefahrenzone: " + ist / soll);
  }
});
