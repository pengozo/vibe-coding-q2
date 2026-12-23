// #46 Gegner ohne Sichtkontakt laufen umher. Nahtstelle: nur Kern.neuesSpiel und Kern.tick (Datensätze: Kern.GEGNERTYPEN, Kern.STREIFEN).
const { test, assert, Kern, bossRaum, bossKampf, ohneRuhe, ticks, ragtIn, nurGlocke, helferDa, glocke } = require("./hilfen.js");

const T = Kern.GEGNERTYPEN;
const S = Kern.STREIFEN;
const STILL = [{}];
// Figur bei (3.5, 5.5), Gegner bei (x, 5.5); ohne Ruhe. Mit leben 500 (überlebt Treffer).
const mitGegner = (zeichen, x, raum, mehr = {}) => {
  const z = ohneRuhe(Kern.neuesSpiel(7, { phase: "spiel", ebene: 2, raum: raum || bossRaum([3, 5, "S"], [Math.floor(x), 5, zeichen]), ...mehr }));
  return { ...z, gegner: z.gegner.map((g) => ({ ...g, leben: 500 })), spieler: z.spieler.map((s) => ({ ...s, herzen: 999, herzenMax: 999 })) };
};
const abstand = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const festeKacheln = (raum) => { const f = []; raum.forEach((zeile, j) => [...zeile].forEach((c, i) => { if ("#oT".includes(c)) f.push([i, j]); })); return f; };

test("Wenn der Datensatz geladen ist, dann hat jeder Gegnertyp außer Kolben, Bücherstapel (steht still, #75) und Endgegnern Sichtweite, Vergessenszeit und Streiftempo", () => {
  for (const [name, d] of Object.entries(T)) {
    if (d.endgegner || d.nurHelfer || d.wurzelt || name === "lauerer" || d.muster === "wanderer" || d.muster === "kipper") { assert.equal(d.sichtweite, undefined, name); continue; }
    assert.ok(d.sichtweite >= 5 && d.sichtweite <= 12, name + " sichtweite " + d.sichtweite);
    assert.ok(d.vergessen >= 120 && d.vergessen <= 600, name + " vergessen " + d.vergessen);
    assert.ok(d.streifTempo > 0 && d.streifTempo <= 0.6, name + " streifTempo " + d.streifTempo);
    if (d.reichweite !== undefined) assert.ok(d.sichtweite >= d.reichweite, name + ": sieht mindestens so weit, wie er angreift");
  }
  assert.ok(S.radius >= 2 && S.pause >= 20 && S.bemerkt >= 20 && S.naehe >= 1 && S.naehe < 5);
});

test("Wenn die Figur weit weg ist, dann streift der Gegner umher (bewegt sich), ohne aufmerksam zu sein, und kommt nicht auf die Figur zu", () => {
  let z = mitGegner("v", 16);
  const start = { x: z.gegner[0].x, y: z.gegner[0].y };
  let weg = 0;
  for (let t = 0; t < 600; t++) {
    const vor = z.gegner[0];
    z = Kern.tick(z, STILL);
    weg += abstand(vor, z.gegner[0]);
    assert.ok(!(z.gegner[0].aufmerksam > 0), `Tick ${t}: aufmerksam obwohl die Figur ${abstand(z.gegner[0], z.spieler[0]).toFixed(1)} Kacheln weg ist`);
  }
  assert.ok(weg > 3, "gelaufen: " + weg);
  assert.ok(abstand(z.gegner[0], start) < 8, "bleibt in der Gegend");
});

test("Wenn ein Gegner streift, dann ist er höchstens so schnell wie streifTempo mal Tempo, und er wartet zwischendurch", () => {
  const typ = T.vokabelheft;
  let z = mitGegner("v", 16);
  let stehen = 0, laengstes = 0, laeufe = 0, geht = false;
  for (let t = 0; t < 1500; t++) {
    const vor = z.gegner[0];
    z = Kern.tick(z, STILL);
    const d = abstand(vor, z.gegner[0]);
    if (vor.aufmerksam > 0 || z.gegner[0].aufmerksam > 0) continue; // hat er die Figur doch bemerkt, gilt das volle Tempo
    assert.ok(d <= typ.tempo * typ.streifTempo + 1e-9, `Tick ${t}: Schritt ${d}`);
    if (d < 1e-9) { stehen++; laengstes = Math.max(laengstes, stehen); geht = false; } else { stehen = 0; if (!geht) laeufe++; geht = true; }
  }
  assert.ok(laengstes >= S.pause, "längste Pause " + laengstes);
  assert.ok(laeufe >= 4, "mehrere Ziele nacheinander: " + laeufe);
});

test("Wenn ein Gegner streift, dann steckt er über viele Ticks nie in Wand, Tisch oder geschlossener Tür (alle Typen, mehrere Seeds)", () => {
  const raum = bossRaum([3, 5, "S"]).map((s) => s.split(""));
  for (const [i, j] of [[8, 3], [8, 4], [9, 3], [12, 7], [12, 8], [13, 7], [15, 2], [16, 2], [6, 8]]) raum[j][i] = "o";
  for (let j = 1; j <= 10; j++) if (j !== 5) raum[j][10] = "#"; // Trennwand mit einer Lücke bei y = 5
  raum[0][14] = "T"; raum[11][14] = "T";
  raum[6][16] = "v"; raum[3][17] = "k"; raum[9][12] = "a"; raum[9][17] = "f";
  const r = raum.map((s) => s.join(""));
  const fest = festeKacheln(r);
  for (const seed of [1, 2, 3, 4]) {
    let z = ohneRuhe(Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0, raum: r }));
    z = { ...z, gegner: z.gegner.map((g) => ({ ...g, leben: 500 })), spieler: z.spieler.map((s) => ({ ...s, x: 1.5, y: 1.5, herzen: 999, herzenMax: 999 })) };
    assert.ok(z.gegner.length >= 3);
    assert.ok(z.raum.tuerenZu, "Türen sind zu");
    for (let t = 0; t < 1500; t++) {
      z = Kern.tick(z, STILL);
      for (const g of z.gegner) for (const [i, j] of fest) assert.ok(!ragtIn(g, i, j, T[g.typ].radius), `Seed ${seed} Tick ${t}: ${g.typ} (${g.x.toFixed(2)}, ${g.y.toFixed(2)}) in Kachel ${i},${j}`);
    }
  }
});

test("Wenn der Spitzer die Figur nicht sieht, dann steht er nicht still, sondern streift umher", () => {
  let z = mitGegner("a", 17);
  const start = { x: z.gegner[0].x, y: z.gegner[0].y };
  let weg = 0;
  for (let t = 0; t < 600; t++) { const vor = z.gegner[0]; z = Kern.tick(z, STILL); weg += abstand(vor, z.gegner[0]); }
  assert.ok(weg > 2, "gelaufen " + weg);
  assert.ok(abstand(z.gegner[0], start) >= 0 && z.gegner[0].phase !== "stuermen");
});

test("Wenn die Figur in Sichtweite kommt, dann wird der Gegner aufmerksam, zeigt kurz ein Zeichen und verfolgt sie mit vollem Tempo", () => {
  const typ = T.vokabelheft;
  let z = mitGegner("v", 3.5 + typ.sichtweite - 1);
  z = Kern.tick(z, STILL);
  const g = z.gegner[0];
  assert.ok(g.aufmerksam > 0, "aufmerksam");
  assert.ok(g.bemerktTicks > 0 && g.bemerktTicks <= S.bemerkt, "Zeichen " + g.bemerktTicks);
  const vor = z.gegner[0];
  z = Kern.tick(z, STILL);
  assert.ok(Math.abs(abstand(vor, z.gegner[0]) - typ.tempo) < 1e-9, "voller Schritt");
  assert.ok(z.gegner[0].x < vor.x, "auf die Figur zu");
  z = ticks(z, STILL, S.bemerkt + 2);
  assert.ok(!(z.gegner[0].bemerktTicks > 0), "das Zeichen verschwindet wieder");
  assert.ok(z.gegner[0].aufmerksam > 0, "bleibt aufmerksam");
});

test("Wenn eine Wand zwischen Gegner und Figur liegt, dann sieht er sie nicht, auch wenn sie nah ist", () => {
  const raum = bossRaum([3, 5, "S"], [9, 5, "v"]).map((s) => s.split(""));
  for (let j = 1; j <= 10; j++) raum[j][6] = "#"; // Abstand 5,5: näher als sichtweite, weiter als naehe
  let z = mitGegner("v", 0, raum.map((s) => s.join("")));
  z = ticks(z, STILL, 30);
  assert.ok(!(z.gegner[0].aufmerksam > 0), "kein Sichtkontakt");
});

test("Wenn die Figur den Gegner außerhalb der Sichtweite trifft, dann wird er aufmerksam und zeigt das Zeichen", () => {
  let z = mitGegner("v", 16);
  let getroffen = null;
  let vor = z.gegner[0];
  for (let t = 0; t < 300 && !getroffen; t++) {
    const g = z.gegner[0];
    const flug = abstand(g, z.spieler[0]) / 0.25; // Wurftempo // Ticks bis zum Ziel: der Wurf zielt dorthin, wo er dann steht
    z = Kern.tick(z, [{ werfen: true, ziel: { x: g.x + (g.x - vor.x) * flug, y: g.y + (g.y - vor.y) * flug } }]);
    vor = g;
    if (z.gegner[0].leben < 500) getroffen = z.gegner[0];
  }
  assert.ok(getroffen, "ein Wurf trifft");
  assert.ok(abstand(getroffen, z.spieler[0]) > T.vokabelheft.sichtweite - 1e-9 || getroffen.aufmerksam > 0);
  assert.ok(getroffen.aufmerksam > 0, "aufmerksam nach dem Treffer");
  assert.ok(getroffen.bemerktTicks > 0, "Zeichen");
});

test("Wenn die Figur nach dem Bemerken außer Sicht ist, dann verliert er sie nach vergessen Ticks und streift wieder", () => {
  const typ = T.vokabelheft;
  const wand = bossRaum([3, 5, "S"], [16, 5, "v"]).map((zeile, j) => (j > 0 && j < 11 ? zeile.slice(0, 9) + "#" + zeile.slice(10) : zeile));
  let z = mitGegner("v", 0, wand);
  z = { ...z, gegner: z.gegner.map((g) => ({ ...g, aufmerksam: typ.vergessen })) };
  z = ticks(z, STILL, typ.vergessen - 5);
  assert.ok(z.gegner[0].aufmerksam > 0, "noch aufmerksam kurz davor");
  z = ticks(z, STILL, 10);
  assert.equal(z.gegner[0].aufmerksam, 0, "vergessen");
  const vor = z.gegner[0];
  z = ticks(z, STILL, 300);
  assert.ok(!(z.gegner[0].aufmerksam > 0));
  assert.ok(abstand(vor, z.gegner[0]) < 8);
});

test("Wenn die Figur kurz außer Sicht ist, dann bleibt er aufmerksam und läuft ihr nach (um die Ecke)", () => {
  const raum = bossRaum([3, 5, "S"], [9, 3, "v"]).map((s) => s.split(""));
  for (let j = 1; j <= 8; j++) raum[j][6] = "#"; // Wand mit Weg unten
  let z = mitGegner("v", 0, raum.map((s) => s.join("")));
  z = { ...z, gegner: z.gegner.map((g) => ({ ...g, aufmerksam: T.vokabelheft.vergessen })) };
  const d0 = abstand(z.gegner[0], z.spieler[0]);
  z = ticks(z, STILL, 150);
  assert.ok(z.gegner[0].aufmerksam > 0);
  assert.ok(z.gegner[0].y > 5, "läuft durch die Lücke unten auf die Figur zu: y " + z.gegner[0].y);
  assert.ok(d0 > 0);
});

test("Wenn es der Endgegner ist, dann greift er sofort an und hat nie eine Aufmerksamkeit", () => {
  let z = ohneRuhe(bossKampf());
  const x0 = glocke(z).x;
  assert.ok(abstand(glocke(z), z.spieler[0]) > 10);
  z = ticks(z, STILL, 40);
  assert.ok(glocke(z).x < x0 - 0.2, "geht auf die Figur zu");
  assert.equal(glocke(z).aufmerksam, undefined);
});

test("Wenn die Glocke Helfer ruft, dann sind sie sofort und dauerhaft aufmerksam, auch weit weg von der Figur", () => {
  let z = nurGlocke(ohneRuhe(bossKampf()), { rufIn: 1, abklingzeit: 9999 });
  let gesehen = 0;
  for (let t = 0; t < 400; t++) {
    z = Kern.tick(z, STILL);
    for (const h of helferDa(z)) { gesehen++; assert.ok(h.aufmerksam > 0, `Tick ${t}: Helfer ${h.typ} ohne Aufmerksamkeit`); }
  }
  assert.ok(gesehen > 20, "Helfer waren da: " + gesehen);
});

test("Wenn zwei Figuren spielen, dann zählt die nächste lebende: eine nahe macht aufmerksam, eine nahe tote nicht", () => {
  const typ = T.vokabelheft;
  const koop = (nah) => {
    const z = mitGegner("v", 16);
    const zweite = { ...z.spieler[0], x: 16 - nah, y: 5.5 };
    return { ...z, spieler: [z.spieler[0], zweite] };
  };
  assert.ok(Kern.tick(koop(typ.sichtweite - 2), STILL).gegner[0].aufmerksam > 0, "zweite Figur nah");
  assert.ok(!(Kern.tick(koop(typ.sichtweite + 2), STILL).gegner[0].aufmerksam > 0), "beide weit");
  const tot = koop(typ.sichtweite - 2);
  const t2 = { ...tot, spieler: [tot.spieler[0], { ...tot.spieler[1], herzen: 0 }] };
  assert.ok(!(Kern.tick(t2, STILL).gegner[0].aufmerksam > 0), "tote Figur zählt nicht");
});

test("Wenn ein Raum betreten wird, dann bleibt die Ruhe an der Ankunftstür: auch ein naher Gegner bleibt zunächst stehen", () => {
  let z = Kern.neuesSpiel(7, { phase: "spiel", ebene: 0, raum: bossRaum([3, 5, "S"], [7, 5, "v"]) });
  z = { ...z, ruhe: 40 }; // so setzt der Raumwechsel die Ruhe (ANKUNFT_RUHE)
  const start = { x: z.gegner[0].x, y: z.gegner[0].y };
  z = ticks(z, STILL, z.ruhe - 1);
  assert.deepEqual({ x: z.gegner[0].x, y: z.gegner[0].y }, start);
  assert.ok(!(z.gegner[0].aufmerksam > 0));
  z = ticks(z, STILL, 3);
  assert.ok(z.gegner[0].aufmerksam > 0, "danach bemerkt er die nahe Figur");
});

test("Wenn zweimal mit demselben Seed gespielt wird, dann streifen die Gegner gleich; ein anderer Seed gibt einen anderen Weg", () => {
  const lauf = (seed) => { let z = mitGegner("v", 16, undefined, {}); z = { ...z, zufall: seed }; for (let t = 0; t < 400; t++) z = Kern.tick(z, STILL); return z.gegner.map((g) => [g.x, g.y]); };
  assert.deepEqual(lauf(5), lauf(5));
  assert.notDeepEqual(lauf(5), lauf(6));
});

test("Wenn die Figur dicht hinter einer Wand steht (näher als naehe), dann bemerkt der Gegner sie auch ohne Sicht", () => {
  const raum = bossRaum([3, 5, "S"], [5, 5, "v"]).map((s) => s.split(""));
  for (let j = 1; j <= 10; j++) raum[j][4] = "#";
  const z = Kern.tick(mitGegner("v", 0, raum.map((s) => s.join(""))), STILL);
  assert.ok(z.gegner[0].aufmerksam > 0);
});
