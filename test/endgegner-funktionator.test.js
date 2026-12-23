// Tests für #85 Endgegner „Der Funktionator“ – Teil 1: Lebensbalken, Phasenwechsel, Phase 1 (Geraden und Parabeln als Laser).
// Nahtstelle: Kern.neuesSpiel und Kern.tick, dazu die Datensätze und die reinen Hilfen für Graphen (funktionKurven, graphPunkte, funktionText, funktionWahl).
const { test, assert, Kern, SEEDS } = require("./hilfen.js");

const F = Kern.FUNKTIONATOR;
const TYP = "funktionator";
const T = Kern.GEGNERTYPEN[TYP];
const NAMEN = Object.keys(T.phasen);
const RAUM = Kern.FUNKTIONATOR_RAUM;
const LETZTE_SCHULE = Kern.SCHULEN.length - 1;
const FIGUR_RADIUS = 0.3;
const START_TEMPO = Kern.neuesSpiel(1, { raum: RAUM }).spieler[0].tempo;

const kampf = (seed = 1, spielerAnzahl = 1, felder = {}) => {
  const z = Kern.neuesSpiel(seed, { phase: "spiel", raum: RAUM, spielerAnzahl });
  return { ...z, ruhe: 0, spieler: z.spieler.map((s) => ({ ...s, herzen: 999, herzenMax: 999, ...felder })) };
};
const boss = (z) => z.gegner.find((g) => g.typ === TYP);
const mitBoss = (z, felder) => ({ ...z, gegner: z.gegner.map((g) => (g.typ === TYP ? { ...g, ...felder } : g)) });
const stelle = (z, x, y, nr = 0) => ({ ...z, spieler: z.spieler.map((s, k) => (k === nr ? { ...s, x, y } : s)) });
const lauf = (z, n, eingabe = []) => { for (let t = 0; t < n; t++) z = Kern.tick(z, eingabe); return z; };
const maximum = (z) => boss(z).lebenMax || T.leben;
const grenzeHP = (z, k) => Math.round(maximum(z) * F.phasenGrenzen[k]);
// Ein eigener Flieger im Boss, der auf seine Mitte zufliegt (nur dann trifft ein Flieger): trifft ihn im nächsten Tick mit `schaden`
const triff = (z, schaden) => { const b = boss(z); return { ...z, geschosse: z.geschosse.concat([{ x: b.x - 0.4, y: b.y, vx: 0.01, vy: 0, radius: 0.12, schaden, figur: 0 }]) }; };
// Ein Angriff, der gerade läuft (feste Funktion): y = 0 ist im Spiel die waagerechte Linie durch die Raummitte (y = hoehe / 2)
const WAAGERECHT = { art: "gerade", m: 0, b: 0 };
const angriff = (z, stufe, f = WAAGERECHT, ticks = 50) => mitBoss(z, { angriff: { stufe, ticks, f, nr: 0 }, schutz: 0 });
const MITTE_Y = RAUM.length / 2;

// Abstand Punkt – Streckenzug (unabhängig vom Kern gerechnet)
const abstandStrecke = (p, a, b) => {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};
const abstandKurven = (p, kurven) => Math.min(Infinity, ...kurven.flatMap((zug) => zug.slice(1).map((b, k) => abstandStrecke(p, zug[k], b))));
const freieKacheln = (raum) => {
  const aus = [];
  raum.forEach((zeile, j) => [...zeile].forEach((c, i) => { if (!"#oTX".includes(c)) aus.push({ x: i + 0.5, y: j + 0.5 }); }));
  return aus;
};
const FREI = freieKacheln(RAUM);
// Sicher steht eine Figur in der Mitte einer Kachel, die weit genug vom Graphen weg ist und unterhalb der Bahn des Bosses liegt
const sicher = (p, kurven) => abstandKurven(p, kurven) > F.laserBreite + FIGUR_RADIUS + 0.05 && p.y - FIGUR_RADIUS > F.bahnY + T.radius;

// ---- Datensatz ----
test("Wenn der Datensatz gelesen wird, dann stehen alle Werte als Konstanten in FUNKTIONATOR (HP, Grenzen 66 % und 33 %, 2 s Schutz, 0,87 s Warnung, 1,2 s Laser, 0,6 s Pause; #117)", () => {
  assert.ok(T.endgegner && T.name === "Der Funktionator");
  assert.equal(T.leben, F.hp);
  assert.deepEqual(F.phasenGrenzen, [0.66, 0.33]);
  assert.equal(F.unverwundbarTicks, 2 * Kern.TICKS_PRO_SEKUNDE);
  assert.deepEqual([F.warnTicks, F.laserTicks, F.pauseTicks], [52, 72, 36]);
  for (const feld of ["laserBreite", "schaden", "tempo", "radius", "bahnY", "koopFaktor"]) assert.ok(F[feld] > 0, feld);
  assert.equal(T.schaden, F.schaden);
  assert.equal(NAMEN.length, 3);
  assert.equal(T.phasen[NAMEN[1]].unter, 0.66);
  assert.equal(T.phasen[NAMEN[2]].unter, 0.33);
  assert.deepEqual(NAMEN.map((n) => T.phasen[n].abschnitt), ["gruen", "gelb", "rot"]);
});

test("Wenn die Schulen gelesen werden, dann kommt der Funktionator nur im Mathe-Finale vor (#97; dazu im Testraum index.html#funktionator)", () => {
  assert.deepEqual(Kern.SCHULEN.filter((s) => s.endgegner === TYP).map((s) => s.name), ["Mathe-Finale"]);
  for (const seed of SEEDS.slice(0, 30)) {
    for (const schule of [0, 1, 2]) assert.ok(!Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0, schule }).stockwerk.raeume.some((r) => r.kacheln.join("").includes("F")));
  }
  const z = kampf();
  assert.equal(z.gegner.length, 1);
  assert.equal(boss(z).leben, F.hp);
  assert.equal(boss(z).phase, NAMEN[0]);
});

test("Wenn zwei Figuren spielen, dann hat der Funktionator koopFaktor-mal so viele Leben je Figur (lebenMax, #90: 2,5-fach)", () => {
  const b = boss(kampf(1, 2));
  assert.equal(F.koopFaktor, 1.25);
  assert.equal(b.leben, F.hp * F.koopFaktor * 2);
  assert.equal(b.lebenMax, b.leben);
});

// ---- Phasenwechsel ----
test("Wenn ein Treffer die HP unter 66 % drücken würde, dann bleiben sie genau bei 66 %, der Boss ist in Phase 2 und 2 s unverwundbar", () => {
  let z = mitBoss(kampf(), { leben: Math.round(F.hp * 0.7) });
  z = Kern.tick(triff(z, Math.round(F.hp * 0.2)), []);
  assert.equal(boss(z).leben, grenzeHP(z, 0));
  assert.equal(boss(z).phase, NAMEN[1]);
  assert.equal(boss(z).schutz, F.unverwundbarTicks);
});

test("Wenn ein riesiger Treffer den Boss sofort besiegen würde, dann stoppen die HP trotzdem an der Grenze (66 %, dann 33 %)", () => {
  let z = Kern.tick(triff(kampf(), 100000), []);
  assert.equal(boss(z).leben, grenzeHP(z, 0));
  z = mitBoss(z, { schutz: 0 });
  z = Kern.tick(triff(z, 100000), []);
  assert.ok(boss(z), "der Boss lebt noch");
  assert.equal(boss(z).leben, grenzeHP(z, 1));
  assert.equal(boss(z).phase, NAMEN[2]);
});

test("Wenn die HP genau auf die Grenze fallen, dann wechselt die Phase auch (im Koop gilt die Grenze von lebenMax)", () => {
  let z = mitBoss(kampf(1, 2), { leben: Math.round(F.hp * F.koopFaktor * 2 * 0.66) + 5 });
  z = Kern.tick(triff(z, 5), []);
  assert.equal(boss(z).phase, NAMEN[1]);
  assert.equal(boss(z).leben, Math.round(F.hp * F.koopFaktor * 2 * 0.66));
});

test("Wenn der Boss nach dem Phasenwechsel unverwundbar ist, dann richten Treffer genau 2 s lang nichts aus, danach wieder", () => {
  let z = Kern.tick(triff(mitBoss(kampf(), { leben: grenzeHP(kampf(), 0) + 1 }), 50), []);
  const leben = boss(z).leben;
  let n = 0;
  while (boss(z).leben === leben && n < 500) { z = Kern.tick(triff(z, 1), []); n++; }
  assert.equal(n, F.unverwundbarTicks, "Ticks bis zum ersten wirksamen Treffer (der Wechsel-Tick zählt mit)");
  assert.equal(boss(z).leben, leben - 1);
});

test("Wenn die Phase wechselt, dann sind alle Boss-Geschosse und der Laser weg, eigene Flieger bleiben", () => {
  let z = angriff(mitBoss(kampf(), { leben: grenzeHP(kampf(), 0) + 1 }), "laser");
  const fremd = [{ x: 5.5, y: 8.5, vx: 0.05, vy: 0, radius: 0.15, schaden: 1, von: "gegner" }, { x: 12.5, y: 9.5, vx: -0.05, vy: 0, radius: 0.15, schaden: 1, von: "gegner" }];
  const eigen = { x: 4.5, y: 9.5, vx: 0, vy: -0.01, radius: 0.12, schaden: 1, figur: 0 };
  z = triff({ ...z, geschosse: fremd.concat([eigen]) }, 10);
  z = Kern.tick(z, []);
  assert.equal(boss(z).phase, NAMEN[1]);
  assert.equal(z.geschosse.filter((g) => g.von === "gegner").length, 0);
  assert.ok(z.geschosse.some((g) => g.von !== "gegner"), "der eigene Flieger fliegt weiter");
  assert.ok(!(boss(z).angriff && boss(z).angriff.stufe === "laser"), "kein Laser mehr");
  // eine Figur auf der alten Laserlinie nimmt in den nächsten Ticks keinen Schaden
  z = stelle(z, 5.5, MITTE_Y);
  const herzen = z.spieler[0].herzen;
  z = lauf(z, 30);
  assert.equal(z.spieler[0].herzen, herzen);
});

test("Wenn die HP in Phase 3 auf 0 fallen, dann ist der Boss besiegt, die Türen gehen auf, und in der letzten Schule führt der Ausgang zum Sieg", () => {
  let z = { ...mitBoss(kampf(), { leben: 3, phase: NAMEN[2], schutz: 0 }), schule: LETZTE_SCHULE };
  z = Kern.tick(triff(z, 10), []);
  assert.equal(boss(z), undefined);
  assert.equal(z.raum.tuerenZu, false);
  const j = RAUM.findIndex((zeile) => zeile.includes("X"));
  z = stelle(z, RAUM[j].indexOf("X") - 0.5, j + 0.5);
  z = lauf(z, 30, [{ rechts: true, wahl: 0 }]); // wahl: der Sieg bringt Erfahrung (Stufenaufstieg)
  assert.equal(z.phase, "sieg");
});

// ---- Ablauf des Funktionsangriffs ----
test("Wenn der Kampf läuft, dann folgen Warnung, Laser und kurze Pause; in Phase 1 kommen immer zwei Funktionen zugleich, bei jedem dritten Angriff explodiert die Fläche (#117)", () => {
  let z = kampf(7);
  const folge = [];
  for (let t = 0; t < F.ersterAngriff + 4 * (F.warnTicks + F.laserTicks + F.pauseTicks) + 5; t++) {
    z = Kern.tick(z, []);
    const a = boss(z).angriff;
    const stufe = a ? a.stufe : "pause";
    if (!folge.length || folge[folge.length - 1].stufe !== stufe) folge.push({ stufe, n: 0, art: a && a.f ? a.f.art : null, zwei: !!(a && a.f2), flaeche: !!(a && a.flaeche) });
    folge[folge.length - 1].n++;
  }
  const ab = folge.findIndex((s) => s.stufe === "warnen");
  assert.equal(folge[0].stufe, "pause");
  assert.ok(ab === 1 && folge[0].n === F.ersterAngriff, JSON.stringify(folge.slice(0, 3)));
  const runde = folge.slice(ab, ab + 9);
  assert.deepEqual(runde.map((s) => s.stufe), ["warnen", "laser", "pause", "warnen", "laser", "pause", "warnen", "laser", "pause"]);
  for (const s of runde.slice(0, 8)) assert.equal(s.n, s.stufe === "warnen" ? F.warnTicks : s.stufe === "laser" ? F.laserTicks : F.pauseTicks, JSON.stringify(s));
  const warnungen = runde.filter((s) => s.stufe === "warnen");
  assert.ok(warnungen.every((s) => s.zwei), "zwei Funktionen");
  assert.deepEqual(warnungen.map((s) => s.flaeche), [false, false, true]);
});

test("Wenn eine Figur auf dem Graphen steht, dann nimmt sie in der Warnzeit keinen Schaden, in der Laserzeit ein Herz (über nimmTreffer)", () => {
  let z = stelle(angriff(kampf(), "warnen", WAAGERECHT, 40), 5.5, MITTE_Y);
  const h0 = z.spieler[0].herzen;
  z = lauf(z, 30);
  assert.equal(z.spieler[0].herzen, h0, "Warnung: kein Schaden");
  z = stelle(angriff(z, "laser", WAAGERECHT, 40), 5.5, MITTE_Y);
  z = Kern.tick(z, []);
  assert.equal(z.spieler[0].herzen, h0 - F.schaden);
  assert.ok(z.spieler[0].unverwundbar > 0, "danach kurz unverwundbar");
  const h1 = z.spieler[0].herzen;
  z = lauf(z, 10);
  assert.equal(z.spieler[0].herzen, h1, "unverwundbar nach dem Treffer");
});

test("Wenn eine Figur weiter als Laserbreite + Figurradius vom Graphen weg steht, dann trifft der Laser sie nicht; knapp innerhalb schon", () => {
  const grenze = F.laserBreite + FIGUR_RADIUS;
  for (const [dy, trifft] of [[grenze + 0.02, false], [-(grenze + 0.02), false], [grenze - 0.02, true], [0.2, true]]) {
    let z = stelle(angriff(kampf(), "laser", WAAGERECHT, 40), 6.5, MITTE_Y + dy);
    const h = z.spieler[0].herzen;
    z = Kern.tick(z, []);
    assert.equal(z.spieler[0].herzen < h, trifft, "Abstand " + dy);
  }
  // schräg: y = x (Steigung 1) – der Abstand zählt senkrecht zur Linie, nicht senkrecht nach unten
  const o = { x: RAUM[0].length / 2, y: MITTE_Y };
  const d = (grenze + 0.03) * Math.SQRT2; // senkrecht nach unten so weit = senkrechter Abstand grenze + 0.03
  const z = stelle(angriff(kampf(), "laser", { art: "gerade", m: 1, b: 0 }, 40), o.x + 2, o.y - 2 + d);
  const h = z.spieler[0].herzen;
  assert.equal(Kern.tick(z, []).spieler[0].herzen, h);
});

test("Wenn die Figur rollt oder einen Schutzumschlag hat, dann wirkt das auch gegen den Laser", () => {
  let z = stelle(angriff(kampf(), "laser", WAAGERECHT, 40), 5.5, MITTE_Y);
  z = { ...z, spieler: z.spieler.map((s) => ({ ...s, rolle: 1, rollRx: 0, rollRy: 0 })) };
  const h = z.spieler[0].herzen;
  assert.equal(Kern.tick(z, []).spieler[0].herzen, h, "Rolle");
  z = stelle(angriff(kampf(1, 1, { umschlag: 1 }), "laser", WAAGERECHT, 40), 5.5, MITTE_Y);
  const n = Kern.tick(z, []);
  assert.equal(n.spieler[0].herzen, h, "Umschlag fängt ab");
  assert.ok(n.spieler[0].umschlagWeg);
});

// ---- Graph als Punkteliste ----
test("Wenn 1/x als Punkteliste abgetastet wird, dann gibt es zwei getrennte Stücke links und rechts der Polstelle, alle Punkte im Bereich", () => {
  for (const [xMin, xMax, schritt] of [[-9, 9, 0.1], [-9.05, 8.95, 0.1], [-4, 4, 0.3]]) {
    const stuecke = Kern.graphPunkte((x) => 1 / x, xMin, xMax, schritt, -5, 5);
    assert.equal(stuecke.length, 2, xMin + " " + schritt);
    assert.ok(stuecke[0].every((p) => p.x < 0) && stuecke[1].every((p) => p.x > 0), "kein Stück springt über x = 0");
    for (const s of stuecke) {
      assert.ok(s.length >= 2);
      for (const p of s) assert.ok(p.y >= -5 - 1e-9 && p.y <= 5 + 1e-9, "im Bereich: " + p.y);
      for (let k = 1; k < s.length; k++) assert.ok(s[k].x > s[k - 1].x);
    }
    assert.ok(Math.abs(stuecke[0][stuecke[0].length - 1].y + 5) < 1e-9, "links endet das Stück am unteren Rand");
    assert.ok(Math.abs(stuecke[1][0].y - 5) < 1e-9, "rechts beginnt es am oberen Rand");
  }
  // Polstelle, an der die Werte daneben noch im Bereich liegen (0,1/x bei ±0,05 ist ±2): trotzdem getrennt, keine Strecke über die Polstelle
  for (const [xMin, xMax] of [[-3, 3], [-3.03, 2.97]]) {
    const st = Kern.graphPunkte((x) => 0.1 / x, xMin, xMax, 0.1, -5, 5);
    assert.equal(st.length, 2, "0,1/x ab " + xMin);
    assert.ok(st[0].every((p) => p.x < 0) && st[1].every((p) => p.x > 0));
  }
  assert.equal(Kern.graphPunkte((x) => x * x - 2, -3, 3, 0.1, -5, 5).length, 1, "eine Parabel bleibt ein Stück");
  assert.equal(Kern.graphPunkte((x) => (x < 0.05 ? -100 : 100), -3, 3, 0.1, -3, 3).length, 0, "ganz außerhalb: nichts");
  assert.equal(Kern.graphPunkte((x) => (x === 0 ? NaN : x), -1, 1, 0.5, -5, 5).length, 2, "undefinierte Stelle trennt");
});

test("Wenn eine Gerade oder Parabel im Raum liegt, dann liegen alle Punkte der Liste auf dem Graphen (Ursprung Raummitte, 1 Einheit = 1 Kachel, y nach oben)", () => {
  const raum = Kern.neuesSpiel(1, { raum: RAUM }).raum;
  const o = { x: raum.breite / 2, y: raum.hoehe / 2 };
  for (const f of [{ art: "gerade", m: 0.5, b: -1 }, { art: "gerade", m: -2, b: 3 }, { art: "parabel", a: -0.5, h: 2, k: 4 }, { art: "parabel", a: 1, h: -3, k: -4 }]) {
    const kurven = Kern.funktionKurven(f, raum);
    assert.ok(kurven.length >= 1);
    for (const zug of kurven) {
      for (const p of zug) {
        assert.ok(p.x >= 1 - 1e-9 && p.x <= raum.breite - 1 + 1e-9 && p.y >= 1 - 1e-9 && p.y <= raum.hoehe - 1 + 1e-9, "im Innenraum: " + JSON.stringify(p));
        const soll = o.y - Kern.funktionWert(f, p.x - o.x);
        const amRand = Math.abs(p.y - 1) < 1e-9 || Math.abs(p.y - (raum.hoehe - 1)) < 1e-9;
        assert.ok(Math.abs(p.y - soll) < 1e-9 || (amRand && Math.abs(p.y - soll) < 0.2), JSON.stringify(f) + " " + JSON.stringify(p) + " soll " + soll);
      }
      for (let k = 1; k < zug.length; k++) assert.ok(zug[k].x - zug[k - 1].x <= F.abtastSchritt + 1e-9, "dicht abgetastet");
    }
  }
  assert.equal(Kern.funktionWert({ art: "gerade", m: 2, b: -3 }, 4), 5);
  assert.equal(Kern.funktionWert({ art: "parabel", a: -0.5, h: 2, k: 4 }, 4), 2);
});

test("Wenn die Gleichung als Text angezeigt wird, dann mit Komma, echtem Minus und ohne überflüssige Einsen und Nullen", () => {
  const t = (f) => Kern.funktionText(f);
  assert.equal(t({ art: "gerade", m: 2, b: -3 }), "y = 2x − 3");
  assert.equal(t({ art: "gerade", m: -0.5, b: 4 }), "y = −0,5x + 4");
  assert.equal(t({ art: "gerade", m: 1, b: 0 }), "y = x");
  assert.equal(t({ art: "gerade", m: -1, b: 1 }), "y = −x + 1");
  assert.equal(t({ art: "gerade", m: 0, b: -2 }), "y = −2");
  assert.equal(t({ art: "gerade", m: 0, b: 0 }), "y = 0");
  assert.equal(t({ art: "parabel", a: -0.5, h: 2, k: 4 }), "y = −0,5(x − 2)² + 4");
  assert.equal(t({ art: "parabel", a: 1, h: -3, k: 0 }), "y = (x + 3)²");
  assert.equal(t({ art: "parabel", a: -1, h: 0, k: -1 }), "y = −x² − 1");
  assert.equal(t({ art: "parabel", a: 0.25, h: 0, k: 0 }), "y = 0,25x²");
});

// ---- Sicherer Weg ----
// Reichweite: die langsamste Figur (Figurwahl #48) in der Warnzeit, Start irgendwo in ihrer Kachel
const LANGSAMSTE = Math.min(START_TEMPO, ...Kern.CHARAKTERE.map((c) => (c.werte && c.werte.tempo) || START_TEMPO));
const prueft = (f, raum) => {
  const kurven = Kern.funktionKurven(f, raum);
  const weit = LANGSAMSTE * F.warnTicks - Math.SQRT1_2;
  const sichere = FREI.filter((p) => sicher(p, kurven));
  const gefaehrdet = FREI.filter((p) => abstandKurven(p, kurven) < F.laserBreite + FIGUR_RADIUS);
  const schlecht = FREI.filter((p) => !sichere.some((q) => Math.hypot(q.x - p.x, q.y - p.y) <= weit));
  return { sichere: sichere.length, gefaehrdet: gefaehrdet.length, schlecht, weit };
};
test("Wenn viele Funktionen gezogen werden, dann gibt es von jeder freien Kachel aus eine sichere Kachel in Reichweite tempo × Warnzeit, und der Laser trifft wirklich einen Teil des Raums", () => {
  const raum = Kern.neuesSpiel(1, { raum: RAUM }).raum;
  let stand = 12345;
  const arten = { gerade: 0, parabel: 0 }, texte = new Set();
  for (let n = 0; n < 1500; n++) {
    const art = n % 2 === 0 ? "gerade" : "parabel";
    const w = Kern.funktionWahl(raum, stand, art);
    stand = w.stand;
    arten[w.f.art]++;
    texte.add(Kern.funktionText(w.f));
    const r = prueft(w.f, raum);
    assert.deepEqual(r.schlecht, [], Kern.funktionText(w.f) + ": ohne sichere Kachel in Reichweite " + r.weit.toFixed(2));
    assert.ok(r.sichere >= FREI.length * 0.4, Kern.funktionText(w.f) + ": sicher " + r.sichere);
    assert.ok(r.gefaehrdet >= F.mindestGefahr, Kern.funktionText(w.f) + ": trifft nur " + r.gefaehrdet + " Kacheln");
  }
  assert.ok(arten.gerade === 750 && arten.parabel === 750, JSON.stringify(arten));
  assert.ok(texte.size > 60, "Abwechslung: " + texte.size + " verschiedene Gleichungen");
  assert.deepEqual(prueft(F.ersatz.gerade, raum).schlecht, [], "die Ersatz-Gerade ist sicher");
  assert.deepEqual(prueft(F.ersatz.parabel, raum).schlecht, [], "die Ersatz-Parabel ist sicher");
});

test("Wenn eine Figur bei jeder Warnung zur nächsten sicheren Kachel läuft, dann trifft sie in Phase 1 kein Laser (viele Seeds; Phase 2 und 3: siehe Teil 2)", () => {
  const raum = Kern.neuesSpiel(1, { raum: RAUM }).raum;
  let angriffe = 0;
  for (const seed of SEEDS.slice(0, 24)) {
    let z = kampf(seed);
    const phase = NAMEN[0];
    z = mitBoss(z, { phase, leben: Math.round(F.hp * 0.9) });
    // Start unterhalb der Bahn des Bosses (aus dem Seed, ohne Math.random)
    const unten = FREI.filter((p) => p.y > F.bahnY + T.radius + 1);
    const start = unten[(seed * 31) % unten.length];
    z = stelle(z, start.x, start.y);
    let ziel = null, nr = -1;
    const h0 = z.spieler[0].herzen;
    for (let t = 0; t < F.ersterAngriff + 4 * (F.warnTicks + F.laserTicks + F.pauseTicks); t++) {
      const a = boss(z).angriff;
      if (a && a.stufe === "warnen" && a.nr !== nr) {
        nr = a.nr;
        angriffe++;
        const kurven = [a.f, a.f2].filter(Boolean).flatMap((f) => Kern.funktionKurven(f, raum)), s = z.spieler[0];
        ziel = FREI.filter((p) => sicher(p, kurven) && !(a.flaeche && Kern.flaecheAbstand(a.f, raum, 0, p, 1) < FIGUR_RADIUS + 0.05)).sort((p, q) => Math.hypot(p.x - s.x, p.y - s.y) - Math.hypot(q.x - s.x, q.y - s.y))[0];
      }
      const s = z.spieler[0];
      const e = ziel ? { rechts: ziel.x - s.x > 0.05, links: ziel.x - s.x < -0.05, unten: ziel.y - s.y > 0.05, oben: ziel.y - s.y < -0.05 } : {};
      z = Kern.tick({ ...z, geschosse: [] }, [e]); // hier geht es nur um die Laser
    }
    assert.equal(z.spieler[0].herzen, h0, "Seed " + seed + " (" + phase + "): getroffen");
  }
  assert.ok(angriffe >= 24 * 3, "Angriffe: " + angriffe);
});

// ---- Bewegung ----
test("Wenn der Boss in Phase 1 kämpft, dann bewegt er sich oben hin und her und bleibt im Raum", () => {
  let z = kampf(3);
  const breite = RAUM[0].length;
  let xmin = Infinity, xmax = -Infinity, wenden = 0, vorher = boss(z).x, richtung = 0;
  for (let t = 0; t < 2400; t++) {
    z = Kern.tick(z, []);
    const b = boss(z);
    assert.ok(Math.abs(b.y - F.bahnY) < 1e-9, "oben: y = " + b.y);
    assert.ok(b.x - T.radius >= 1 - 1e-9 && b.x + T.radius <= breite - 1 + 1e-9, "im Raum: x = " + b.x);
    xmin = Math.min(xmin, b.x); xmax = Math.max(xmax, b.x);
    const r = Math.sign(b.x - vorher);
    if (r !== 0 && richtung !== 0 && r !== richtung) wenden++;
    if (r !== 0) richtung = r;
    vorher = b.x;
  }
  assert.ok(xmax - xmin > breite / 2, "läuft weit hin und her: " + xmin.toFixed(1) + " bis " + xmax.toFixed(1));
  assert.ok(wenden >= 2, "wendet: " + wenden);
});

test("Wenn zwei Läufe denselben Seed haben, dann sind sie gleich (Kern-Zufall, auch im Koop); verschiedene Seeds ziehen andere Funktionen", () => {
  const spiele = (seed) => {
    let z = kampf(seed, 2);
    const fs = [];
    for (let t = 0; t < 1200; t++) {
      z = Kern.tick(z, [{ rechts: t % 90 < 45 }, { links: t % 70 < 30 }]);
      const a = boss(z).angriff;
      if (a && a.f && a.stufe === "warnen" && a.ticks === F.warnTicks) fs.push(Kern.funktionText(a.f));
    }
    return { z, fs };
  };
  const a = spiele(5), b = spiele(5);
  assert.deepEqual(a.z, b.z);
  assert.ok(a.fs.length >= 4, a.fs.join(" | "));
  const andere = [6, 7, 8, 9].map((s) => spiele(s).fs.join("|"));
  assert.ok(andere.some((t) => t !== a.fs.join("|")));
});

// ---- Ton, Musik, Bilder ----
test("Wenn der Funktionator lebt, dann spielt Bossmusik, beim Phasenwechsel und beim Laser kommen vorhandene Töne, das Bild steht in der Liste noch nicht erzeugter Bilder (ins Bilder-Mapping erst mit der Datei, #89)", () => {
  const Musik = require("../js/musik.js"), Ton = require("../js/ton.js"), Bilder = require("../js/bilder.js");
  assert.match(Musik.stueckFuer(kampf()), /^boss_/);
  const vor = mitBoss(kampf(), { leben: grenzeHP(kampf(), 0) + 1 });
  assert.ok(Ton.ereignisse(vor, Kern.tick(triff(vor, 10), [])).includes("glocke"), "Phasenwechsel");
  const warn = angriff(kampf(), "warnen", WAAGERECHT, 1);
  assert.ok(Ton.ereignisse(warn, Kern.tick(warn, [])).includes("uhr_strahl"), "Laser beginnt");
  assert.equal(T.bild, "boss/funktionator");
  const fs = require("node:fs"), path = require("node:path");
  const da = ["grafik", "grafik/ki-platzhalter"].some((o) => fs.existsSync(path.join(__dirname, "..", o, "boss/funktionator.png")));
  if (da) assert.ok(Bilder.uebersicht().map((b) => b.pfad).includes("boss/funktionator.png"));
  else assert.match(fs.readFileSync(path.join(__dirname, "..", "docs", "ki-assets-offen.md"), "utf8"), /boss\/funktionator\.png/);
});
