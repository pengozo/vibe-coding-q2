// #67 und #70 zusammen: alle 15 neuen Synergien. Datensatz, Liste fehlender Assets, Ton beim Auslösen (Ton.ereignisse auf echten Übergängen von Kern.tick),
// die Endgegner-Regel der Klebepfütze und der Deckel des Saug-Schwamms.
// Nahtstelle: Kern.tick (Zustand + Eingabe gibt neuen Zustand), Kern.SYNERGIEN, Meldung.erwartet, Werte.berechne, Ton.ereignisse.
const fs = require("node:fs");
const { test, assert, Kern, bossKampf, glocke } = require("./hilfen.js");
const Meldung = require("../js/meldung.js");
const Bilder = require("../js/bilder.js");
const Werte = require("../js/werte.js");
const Ton = require("../js/ton.js");

const S = Kern.SYNERGIEN, A = Kern.AKTIVE;
const NEU = ["doppelterUmschlag", "magnetKreis", "farbenfleck", "helferFaecher", "rueckbahn", "klebepfuetze", "fangNavi", "paradeNavi", "alarmwelle", "saugSchwamm", "konfettiFoto",
             "wirbelSchwamm", "sammelschlag", "eisfarbe", "blendstrahl"];
const RAUM = ["####################", "#..................#", "#..................#", "#..................#", "#.S................#", "#..................#", "#..................#", "#..................#", "####################"]; // Figur bei (2.5, 4.5)
const heft = (id, x, y, felder = {}) => ({ id, typ: "vokabelheft", x, y, leben: 1000, blinken: 0, aufmerksam: 99999, ...felder });
const feind = (x, y, vx = -0.1, vy = 0) => ({ x, y, vx, vy, radius: 0.12, schaden: 1, von: "gegner" });
// Spiel mit Figuren (felder je Figur), Gegnern und weiteren Feldern des Zustands
function spiel(figuren, gegner = [], extra = {}) {
  const z = Kern.neuesSpiel(1, { raum: RAUM, phase: "spiel", spielerAnzahl: figuren.length });
  return { ...z, ruhe: 0, gegner, ...extra, raum: { ...z.raum, tuerenZu: gegner.length > 0 },
           spieler: figuren.map((f, k) => ({ ...z.spieler[k], herzen: 99, herzenMax: 99, wurfSchaden: 4, ...(f.aktiv ? { ladung: A[f.aktiv].ladung } : {}), ...f })) };
}
// Alle Töne, die in n Ticks hörbar werden (eingabe(t) liefert die Eingaben des Ticks t)
function toene(z, eingabe, n) {
  const alle = new Set();
  for (let t = 0; t < n; t++) {
    const neu = Kern.tick(z, eingabe(t));
    for (const name of Ton.ereignisse(z, neu)) alle.add(name);
    z = neu;
  }
  return alle;
}
const nichts = () => [{}];
const wurf = (ziel) => (t) => [{ werfen: t === 0, ziel }];
const ausloesen = (ziel) => (t) => [{ aktiv: t === 0, ziel }];

test("Wenn der Datensatz geladen ist, dann haben alle 15 Synergien Name, Wirkung, Zutaten, Endgegner-Regel, Bild und Ton, und die Schlüssel sind frei", () => {
  const py = fs.readFileSync(__dirname + "/../werkzeuge/ton_erzeugen.py", "utf8");
  for (const id of NEU) {
    const e = S[id];
    assert.ok(e && e.name && e.beschreibung && e.zutaten.length >= 2 && e.zutaten.every((z) => z.name), id);
    assert.ok(["nicht", "wirkt", "–"].includes(e.endgegner), id + " Endgegner-Regel");
    assert.equal(e.bild, "items/" + id);
    for (const satz of [Kern.GEGENSTAENDE, Kern.FAEHIGKEITEN, A, Kern.SELTENE, Kern.SCHAETZE]) assert.ok(!(id in satz), id + " kollidiert");
    assert.ok(Ton.TOENE.includes(id) && Ton.ABSTAND[id] >= 400, id + ": Ton mit Abstand gegen Dauerfeuer");
    assert.ok(py.includes('"' + id + '": ('), id + " in ton_erzeugen.py");
  }
  // jede Zutat hat eine bekannte Art (feld, feld + ist, eineVon, immer); "ist" bei "aktiv" ist ein aktiver Gegenstand
  for (const id of Object.keys(S)) for (const z of S[id].zutaten.flatMap((u) => u.eineVon || [u])) {
    assert.ok(z.immer || typeof z.feld === "string", id + ": " + JSON.stringify(z));
    if (z.feld === "aktiv") assert.ok(A[z.ist], id + ": " + z.ist);
    if (z.team) assert.equal(z.feld, "aktiv", id + ": team nur beim aktiven Gegenstand");
  }
});

test("Wenn ein Bild einer Synergie fehlt, dann steht es in der Liste fehlender Assets (grafik/items/<id>.png), mit und ohne Bilder-Tabelle", () => {
  for (const liste of [Meldung.erwartet(Kern), Meldung.erwartet(Kern, Bilder.DING_BILDER)]) {
    const pfade = liste.map((e) => e.pfad);
    for (const id of NEU) assert.ok(pfade.includes("items/" + id + ".png"), id);
  }
});

test("Wenn die Werte-Übersicht offen ist, dann stehen alle 15 neuen Synergien darin; Sammelschlag und Blendstrahl mit (Koop)", () => {
  const w = Werte.alle(spiel([{}]))[0].synergien;
  for (const id of NEU) assert.ok(w.some((e) => e.typ === id), id);
  assert.deepEqual(w.filter((e) => e.name.endsWith("(Koop)")).map((e) => e.typ).sort(), ["blendstrahl", "sammelschlag"]);
});

// Je Synergie ein Lauf mit ihr (der Ton kommt) und derselbe Lauf ohne eine Zutat (kein Ton). felder: [mit, ohne]
const LAEUFE = {
  doppelterUmschlag: [{ umschlag: 1, schutzPlus: 15, umschlagWeg: true, umschlagLaedt: 3 }, { umschlag: 1, umschlagWeg: true }, nichts, 5],
  farbenfleck: [{ klecks: 1, spur: 1 }, { klecks: 1 }, wurf({ x: 18.5, y: 4.5 }), 30, [heft(1, 6, 4.5), heft(2, 7.5, 4.6)]],
  helferFaecher: [{ banknachbar: 1, faecher: 1 }, { banknachbar: 1 }, wurf({ x: 18.5, y: 4.5 }), 2],
  rueckbahn: [{ wurfart: "bumerang", abprall: 1 }, { wurfart: "bumerang" }, wurf({ x: 18.5, y: 4.5 }), 120],
  klebepfuetze: [{ aktiv: "tintenfleck", klebt: 1 }, { aktiv: "tintenfleck" }, ausloesen({ x: 8.5, y: 4.5 }), 3, [heft(1, 4.7, 4.5)]],
  paradeNavi: [{ parade: 1, lenkt: 1 }, { parade: 1 }, (t) => [{ schlagen: t === 0, ziel: { x: 9, y: 4.5 } }], 3, [heft(1, 9.5, 6.5)], { geschosse: [feind(3.4, 4.5)] }],
  alarmwelle: [{ notfallMax: 1, aktiv: "trillerpfeife" }, { notfallMax: 1 }, (t) => [{ notfall: t === 0 }], 2, [heft(1, 4.5, 4.5)], { geschosse: [feind(9, 6.5)] }],
  konfettiFoto: [{ konfetti: 1, aktiv: "klassenfoto" }, { konfetti: 1, aktiv: "trillerpfeife" }, ausloesen({ x: 8.5, y: 4.5 }), 2],
  wirbelSchwamm: [{ aktiv: "tafelmagnet", durchschlag: 1 }, { aktiv: "tafelmagnet" }, ausloesen({ x: 8.5, y: 4.5 }), 2, [heft(1, 6.5, 4.5)]],
  eisfarbe: [{ aktiv: "kuehlakku", spur: 1 }, { aktiv: "kuehlakku" }, ausloesen({ x: 8.5, y: 4.5 }), 2, [heft(1, 4.5, 4.5, { markiert: 100 })]],
};
for (const id of Object.keys(LAEUFE)) {
  test("Ton " + id + ": Wenn die Synergie auslöst, dann ist ihr Ton dabei; ohne die Zutat nicht", () => {
    const [mit, ohne, eingabe, n, gegner = [], extra = {}] = LAEUFE[id];
    assert.ok(toene(spiel([mit], gegner, extra), eingabe, n).has(id), "mit " + id);
    assert.ok(!toene(spiel([ohne], gegner, extra), eingabe, n).has(id), "ohne " + id);
  });
}

test("Ton magnetKreis: Wenn nur der Radiergummi eine Münze erreicht, dann ist der Ton dabei; mit dem Magnet allein nicht", () => {
  const lauf = (felder) => {
    const bezug = Kern.tick(spiel([{ radierkreis: 1 }]), nichts(0));
    const r = Kern.begleiterPunkte(bezug.spieler[0]).find((b) => b.art === "radiergummikreis"), s = bezug.spieler[0];
    const l = Math.hypot(r.x - s.x, r.y - s.y), m = { id: 77, typ: "muenze", x: r.x + ((r.x - s.x) / l) * 0.5, y: r.y + ((r.y - s.y) / l) * 0.5, wert: 1 };
    const z = Kern.tick(spiel([felder]), nichts(0));
    return toene({ ...z, gegenstaende: [m], naechsteGegenstandId: 100 }, nichts, 2);
  };
  assert.ok(lauf({ radierkreis: 1, magnet: 1 }).has("magnetKreis"));
  assert.ok(!lauf({ magnet: 1 }).has("magnetKreis"));
});

test("Ton fangNavi und saugSchwamm: Wenn ein Flieger mit der Synergie ein Geschoss anvisiert bzw. frisst, dann ist ihr Ton dabei; ohne sie nicht", () => {
  const fang = (syn) => ({ x: 4, y: 4.5, vx: 0.1, vy: 0, radius: 0.12, schaden: 1, figur: 0, abfang: 2, ...(syn ? { syn: ["fangNavi"] } : {}) });
  assert.ok(toene(spiel([{}], [], { geschosse: [fang(true), feind(8, 5.5, 0, 0)] }), nichts, 3).has("fangNavi"));
  assert.ok(!toene(spiel([{}], [], { geschosse: [fang(false), feind(8, 5.5, 0, 0)] }), nichts, 3).has("fangNavi"));
  const saug = (syn) => ({ x: 6, y: 4.5, vx: 0, vy: 0, radius: 0.12, schaden: 1, figur: 0, frisst: 1, durchschlag: 1, getroffen: [], ...(syn ? { syn: ["saugSchwamm"] } : {}) });
  assert.ok(toene(spiel([{}], [], { geschosse: [saug(true), feind(6.2, 4.5, -0.02)] }), nichts, 2).has("saugSchwamm"));
  assert.ok(!toene(spiel([{}], [], { geschosse: [saug(false), feind(6.2, 4.5, -0.02)] }), nichts, 2).has("saugSchwamm"));
});

test("Ton sammelschlag und blendstrahl: Wenn der Partner die zweite Zutat trägt, dann ist der Ton im Koop dabei; allein nicht", () => {
  const gegner = [heft(1, 6.5, 4.5)];
  const koop = (f0, f1) => toene(spiel([f0, f1], gegner), (t) => [{ aktiv: t === 0, ziel: { x: 8.5, y: 4.5 } }, {}], 2);
  assert.ok(koop({ aktiv: "tafelmagnet" }, { aktiv: "durchsage" }).has("sammelschlag"));
  assert.ok(!koop({ aktiv: "tafelmagnet" }, { aktiv: "stoppuhr" }).has("sammelschlag"));
  const blend = (f1) => toene(spiel([{ aktiv: "tintenstrahl" }, f1], [heft(1, 6.5, 4.5, { geblendet: 200 })]), (t) => [{ aktiv: t === 0, ziel: { x: 8.5, y: 4.5 } }, {}], 2);
  assert.ok(blend({ aktiv: "overheadprojektor" }).has("blendstrahl"));
  assert.ok(!blend({ aktiv: "stoppuhr" }).has("blendstrahl"));
});

test("Ton: Wenn ein Ton einer Synergie gerade lief, dann spielt er erst nach seinem Abstand wieder (kein Dauerfeuer)", () => {
  let jetzt = 0;
  const a = Ton.abspieler({ neuesAudio: () => ({ play() { return Promise.resolve(); }, currentTime: 0, volume: 1 }), jetzt: () => jetzt, speicher: null });
  if (a.entsperren) a.entsperren();
  const erst = a.spiele("helferFaecher");
  jetzt += Ton.ABSTAND.helferFaecher - 1;
  assert.equal(a.spiele("helferFaecher"), false, "zu früh");
  jetzt += 2;
  assert.equal(a.spiele("helferFaecher"), erst, "danach wieder wie beim ersten Mal");
});

test("Klebepfütze: Wenn der Endgegner in der klebenden Zone steht, dann klebt er nur kurz (bossFest von je bossTakt Ticks), nie dauerhaft; ein Helfer dagegen die ganze Zeit", () => {
  const K = S.klebepfuetze.wert, k = bossKampf(), b = glocke(k);
  const s = { ...k.spieler[0], x: b.x - 1, y: b.y, aktiv: "kreidestaub", ladung: 3, klebt: 1, herzen: 999, herzenMax: 999, unverwundbar: 100000 };
  let z = Kern.tick({ ...k, ruhe: 0, gegner: k.gegner.concat([heft(90, b.x - 2, b.y + 0.5)]), spieler: [s] }, [{ aktiv: true, ziel: { x: b.x, y: b.y } }]);
  let fest = 0, folge = 0, laengste = 0, helferFest = 0;
  const n = 2 * K.bossTakt;
  for (let t = 0; t < n; t++) {
    z = Kern.tick(z, [{}]);
    const g = glocke(z);
    if (g.fest > 0) { fest++; folge++; laengste = Math.max(laengste, folge); } else folge = 0;
    if (z.gegner.find((q) => q.id === 90).fest > 0) helferFest++;
  }
  assert.ok(fest > 0, "der Endgegner klebt (Regel: wirkt)");
  assert.ok(laengste <= K.bossFest + 2, "nie länger am Stück als bossFest: " + laengste);
  assert.ok(fest <= (n / K.bossTakt) * (K.bossFest + 2), "höchstens der Anteil bossFest / bossTakt: " + fest);
  assert.equal(helferFest, n, "der Helfer klebt die ganze Zeit");
});

test("Saug-Schwamm: Wenn ein Flieger mehr Geschosse frisst als der Deckel, dann bekommt er höchstens max Durchschläge dazu", () => {
  const max = S.saugSchwamm.wert.max;
  const flieger = { x: 6, y: 4.5, vx: 0, vy: 0, radius: 0.12, schaden: 1, figur: 0, frisst: 3, durchschlag: 1, getroffen: [], syn: ["saugSchwamm"] };
  const viele = Array.from({ length: max + 3 }, (_, k) => feind(6.15, 4.4 + k * 0.03, -0.02));
  const z = Kern.tick(spiel([{}], [], { geschosse: [flieger].concat(viele) }), nichts(0));
  const f = z.geschosse.find((g) => g.frisst > 0);
  assert.equal(f.gefressen, max + 3);
  assert.equal(f.durchschlag, 1 + max);
  assert.equal(f.saugPlus, max);
});

test("Wenn mit einem Gegenstand zwei Synergien zugleich entstehen, dann nennt die Meldung beide (Kaugummi mit Tintenfleck: Klebewand und Klebepfütze)", () => {
  const z = Kern.tick(spiel([{ aktiv: "tintenfleck", klebt: 1 }]), nichts(0));
  assert.equal(z.meldung.text, "Synergien: Klebewand + Klebepfütze");
});
