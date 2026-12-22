// Oberfläche (#110) und Bossräume (#111): Knöpfe, Zeugnis, Auftritt, Schulhof. Akzeptanzkriterien als „Wenn …, dann …“.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Kern = (globalThis.Kern = require("../js/kern.js"));
const Bilder = (globalThis.Bilder = require("../js/bilder.js"));
const Zeichnen = require("../js/zeichnen.js");
const Bildschirme = require("../js/bildschirme.js");
const WURZEL = path.join(__dirname, "..");
const ueberlappt = (a, b) => a.x < b.x + b.b && b.x < a.x + a.b && a.y < b.y + b.h && b.y < a.y + a.h;

test("Wenn der Run vorbei ist, dann liegen „Neuer Versuch“ und „Figur wählen“ nebeneinander im Bild; online liegt kein HTML-Knopf mehr darüber", () => {
  const z = Kern.neuesSpiel(3, { phase: "spiel" }), g = Zeichnen.groesse(z.raum), k = Zeichnen.vorbeiKnoepfe(z);
  assert.deepEqual(k.map((r) => r.art), ["neu", "figur"]);
  assert.ok(!ueberlappt(k[0], k[1]));
  for (const r of k) assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.b <= g.breite && r.y + r.h <= g.hoehe);
  assert.deepEqual(Zeichnen.vorbeiKnoepfe(Kern.neuesSpiel(3, { phase: "spiel", spielerAnzahl: 2 })).map((r) => r.art), ["neu"]);
  assert.ok(!/id="again"/.test(fs.readFileSync(path.join(WURZEL, "online/client/index.html"), "utf8")));
});

test("Wenn der Titel gezeigt wird, dann überlappen sich weder die Karten noch der Easy-Schalter", () => {
  const r = Zeichnen.figurwahlRechtecke().concat(Zeichnen.easyKnopf());
  r.forEach((a, i) => r.slice(i + 1).forEach((b) => assert.ok(!ueberlappt(a, b))));
});

test("Wenn ein Lauf weiter kommt, dann wird die Note besser, und nur der Sieg gibt eine 1", () => {
  const z = Kern.neuesSpiel(3, { phase: "spiel" }), note = (mehr) => Bildschirme.note({ ...z, phase: "vorbei", ...mehr })[0];
  assert.deepEqual([note({ schule: 0, ebene: 2 }), note({ schule: 0, ebene: 0 }), note({ schule: 1, ebene: 2 }), note({ schule: 2, ebene: 2 }), note({ schule: 3, ebene: 0 }), note({ phase: "sieg" })], ["5", "4", "3", "2", "2+", "1"]);
});

test("Wenn das Zeugnis das Gepäck zeigt, dann fehlt, was die Figur von Anfang an hat, und Mehrfaches wird gezählt", () => {
  const s = { figur: 2, gesammelt: { spurt: 3, turnschuh: 2 }, aktiv: null, wurfart: null };
  assert.deepEqual(Bildschirme.gepaeck({ ...s, gesammelt: { spurt: 1 } }), []);
  assert.deepEqual(Kern.CHARAKTERE[1].gesammelt, { spurt: 1 });
});

test("Wenn der Raum eines Endgegners betreten wird, dann hat er eigene Wände und (außer beim Funktionator) einen eigenen Boden, und die Bilder sind da", () => {
  for (let schule = 0; schule < Kern.SCHULEN.length; schule++) {
    const z = Kern.neuesSpiel(4, { phase: "spiel", schule, ebene: 0 }), n = z.stockwerk.raeume.findIndex((r) => r.typ === "ausgang"), boss = Kern.SCHULEN[schule].endgegner;
    const da = { ...z, stockwerk: { ...z.stockwerk, aktuell: n }, raum: { ...z.raum, kacheln: z.stockwerk.raeume[n].kacheln } };
    assert.equal(Bilder.bereichVon(da), "boss-" + boss);
    const u = Bilder.umgebungFuer("boss-" + boss);
    for (const e of u.wand.concat(u.wanddeko, u.randdeko)) assert.ok(fs.existsSync(path.join(WURZEL, "grafik/ki-platzhalter", e.pfad + ".png")), e.pfad);
    assert.equal(fs.existsSync(path.join(WURZEL, "grafik/ki-platzhalter/boss/raumboden-" + boss + ".png")), boss !== "funktionator");
  }
});

test("Wenn neben einem Raum mindestens 2 × 2 Kacheln Mauer liegen, dann wird daraus Schulhof; ein Rechteckraum bleibt, wie er ist", () => {
  const flaeche = [1, 3, 5].map((k) => parseInt(Zeichnen.MAUER.flaeche.slice(k, k + 2), 16));
  const pruefe = (kacheln) => {
    const raum = { kacheln, breite: kacheln[0].length, hoehe: kacheln.length }, daten = { width: raum.breite * 32, data: new Uint8ClampedArray(raum.breite * 32 * raum.hoehe * 24 * 4) };
    for (let p = 0; p < daten.data.length; p += 4) daten.data.set([...flaeche, 255], p);
    const dinge = Zeichnen.schulhof(raum, null, daten);
    let anders = 0;
    for (let p = 0; p < daten.data.length; p += 4) if (daten.data[p] !== flaeche[0]) anders++;
    for (const d of dinge) for (const [a, b] of [[0, 0], [47, 0], [0, 31], [47, 31]]) assert.equal(kacheln[Math.floor((d.y + b) / 24)][Math.floor((d.x + a) / 32)], "#", "steht draußen");
    return anders;
  };
  const l = Kern.RAUMFORMEN.find((f) => f.name === "L-Form").kacheln;
  assert.ok(pruefe(l) > 1000);
  assert.equal(pruefe(["######", "#....#", "#....#", "######"]), 0);
});
