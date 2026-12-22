// Tests aus der Prüfung von #29 (Endgegner): Pause nach der Finale-Serie, Phasenwechsel mitten in einer Serie, Helfer-Ruf über den Phasenwechsel,
// Lücken im Koop, Kampfdauer im Koop, Tempo je Ebene. Nahtstelle: nur Kern.neuesSpiel und Kern.tick. Gemeinsame Helfer: test/hilfen.js
const { test, assert, Kern, bossRaum, glocke, mitLeben, ohneRuhe, nurGlocke, helferDa, DATEN, PHASEN, lebenInPhase, hoechstwerte } = require("./hilfen.js");

const BOSS = bossRaum([3, 5, "S"], [16, 5, "B"], [19, 5, "X"]);
const FINALE = PHASEN[PHASEN.length - 1];
const LUECKEN = PHASEN.find((n) => DATEN.phasen[n].folge.some((f) => f.art === "luecken"));
const KOOP_MAX = DATEN.leben * DATEN.koopFaktor * 2;
const ZUFAELLE = [1, 2, 3, 4, 5, 6, 7];
const unverwundbar = (z) => ({ ...z, ruhe: 0, spieler: z.spieler.map((s) => ({ ...s, herzen: 99999, herzenMax: 99999 })) });
const mitSpielern = (z, orte) => ({ ...z, spieler: z.spieler.map((s, k) => ({ ...s, x: orte[k][0], y: orte[k][1] })) });
const phaseNr = (name) => PHASEN.indexOf(name);

// Winkel (Bogenmaß) einer Geschossrichtung; Mitte der größten Lücke zwischen benachbarten Richtungen; Winkelabstand
const winkelVon = (g) => Math.atan2(g.vy, g.vx);
const unterschied = (a, b) => { let d = (a - b) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
const lueckenMitte = (geschosse) => {
  const w = geschosse.map(winkelVon).sort((a, b) => a - b);
  let best = w[0] + 2 * Math.PI - w[w.length - 1], mitte = w[w.length - 1] + best / 2;
  for (let k = 1; k < w.length; k++) if (w[k] - w[k - 1] > best) { best = w[k] - w[k - 1]; mitte = w[k - 1] + best / 2; }
  return mitte;
};

// Spielt n Ticks (Leben der Glocke werden jeden Tick auf die Mitte der Phase gesetzt) und liefert die Salven: { n, neu: neue Geschosse, ort: Ort der Glocke }
function spiele(start, phase, ticks, eingaben, maximum) {
  let z = start;
  const liste = [];
  for (let n = 0; n < ticks; n++) {
    const alt = glocke(z);
    z = Kern.tick(z, eingaben);
    const neu = z.geschosse.filter((s) => s.von === "gegner" && Math.hypot(s.x - alt.x, s.y - alt.y) <= Math.hypot(s.vx, s.vy) * 1.0001 + 1e-9);
    if (neu.length) liste.push({ n, neu, ort: { x: alt.x, y: alt.y } });
    z = mitLeben(nurGlocke(z, { rufIn: 99999 }), lebenInPhase(phaseNr(phase), maximum));
  }
  return liste;
}
const kampfEinzel = (phase, ort, zufall = 1, felder = {}) => {
  const z = unverwundbar(Kern.neuesSpiel(1, { phase: "spiel", ebene: 0, raum: BOSS }));
  return mitLeben(nurGlocke(mitSpielern({ ...z, zufall }, [ort]), { abklingzeit: 0, rufIn: 99999, ...felder }), lebenInPhase(phaseNr(phase)));
};
// Anfänge der Serien: erste Salve mit Geschossen der Art "luecken" nach einer Pause von mehr als einem Takt
const serienStarts = (salven, f) => {
  const takt = f.takt * (f.ringAlle || 1); // im Finale fliegt der Ring nur jede ringAlle-te Salve
  const starts = [];
  let letzte = -Infinity;
  for (const e of salven) {
    const ringe = e.neu.filter((s) => s.muster === "luecken");
    if (ringe.length === 0) continue;
    if (e.n - letzte > takt) starts.push({ ...e, ringe });
    letzte = e.n;
  }
  return starts;
};

// ---- 1. Pause nach der Finale-Serie ----
test("Wenn eine Finale-Serie endet, dann fliegt frühestens nach pause Ticks die nächste Salve", () => {
  const f = DATEN.phasen[FINALE].folge[0];
  const liste = spiele(kampfEinzel(FINALE, [4.5, 5.5]), FINALE, 60 * 40, [{}]);
  const abstaende = [];
  for (let k = 1; k < liste.length; k++) { const d = liste[k].n - liste[k - 1].n; if (d > f.takt) abstaende.push(d); }
  assert.ok(abstaende.length >= 5, "mehrere Serien: " + abstaende.length);
  for (const d of abstaende) assert.ok(d >= f.pause, `Pause ${d} Ticks, nötig ${f.pause}`);
});

// ---- 2. Phasenwechsel mitten in einer Serie ----
test("Wenn die Glocke mitten in einer Serie die Phase wechselt (Lückenringe mit laufender Spirale -> Finale), dann stürzt der Kern nicht ab und in der Schutzpause fliegen nur Eintrittsgeschosse", () => {
  const i = DATEN.phasen[LUECKEN].folge.findIndex((f) => f.art === "spirale");
  let z = mitLeben(nurGlocke(unverwundbar(Kern.neuesSpiel(1, { phase: "spiel", ebene: 0, raum: BOSS })), { abklingzeit: 0, rufIn: 99999, folgeNr: i }), lebenInPhase(phaseNr(LUECKEN)));
  for (let n = 0; n < 3; n++) z = Kern.tick(z, [{}]);
  assert.ok(glocke(z).serie, "die Spirale läuft");
  z = { ...z, gegner: z.gegner.map((g) => ({ ...g, leben: 10 })) }; // sofort im Finale
  const nahe = (s, g) => Math.hypot(s.x - g.x, s.y - g.y) <= Math.hypot(s.vx, s.vy) * 1.0001 + 1e-9;
  let eintritt = 0;
  for (let n = 0; n < DATEN.schutzDauer + 30; n++) {
    const alt = glocke(z);
    z = Kern.tick(z, [{}]);
    for (const s of z.geschosse) if (s.von === "gegner" && nahe(s, alt) && alt.schutz > 0) { assert.equal(s.muster, "eintritt", "Tick " + n + ": " + s.muster); eintritt++; }
    z = { ...z, gegner: z.gegner.map((g) => ({ ...g, leben: 10 })) };
  }
  assert.equal(glocke(z).phase, FINALE);
  assert.ok(eintritt >= DATEN.phasen[FINALE].eintrittRing, "die Eintrittsringe flogen: " + eintritt);
});

test("Wenn eine Serie nicht zur Folge der Phase gehört, dann wird sie verworfen und der Kern stürzt nicht ab", () => {
  const z = nurGlocke(mitLeben(unverwundbar(Kern.neuesSpiel(1, { phase: "spiel", ebene: 0, raum: BOSS })), lebenInPhase(PHASEN.length - 1)),
                      { abklingzeit: 99, rufIn: 99999, serie: { i: 2, rest: 5, takt: 1, winkel: 0, luecke: 0, ux: 1, uy: 0 } });
  let s = z;
  for (let n = 0; n < 20; n++) s = Kern.tick(s, [{}]);
  assert.equal(glocke(s).serie, null);
});

// ---- 3. Helfer-Ruf über den Phasenwechsel ----
test("Wenn die Glocke einen Helfer angekündigt hat und dann in die nächste Phase wechselt, dann erscheint der Helfer nicht mehr", () => {
  let z = nurGlocke(unverwundbar(Kern.neuesSpiel(1, { phase: "spiel", ebene: 0, raum: BOSS })),
                    { abklingzeit: 500, rufIn: 500, ruf: { ticks: 20, orte: [{ typ: "vokabelheft", x: 10.5, y: 8.5 }] } });
  z = { ...z, gegner: z.gegner.map((g) => ({ ...g, leben: Math.floor(DATEN.leben * DATEN.phasen[PHASEN[1]].unter) - 1 })) };
  for (let n = 0; n < 60; n++) { z = Kern.tick(z, [{}]); z = nurGlocke(z, { abklingzeit: 500 }); }
  assert.notEqual(glocke(z).phase, PHASEN[0]);
  assert.equal(glocke(z).ruf, null, "kein Ruf mehr");
  assert.equal(helferDa(z).length, 0, "kein Helfer erschien");
});

// ---- 4. Koop: die Lücke gilt jeder lebenden Figur ----
const KOOP_ORTE = [[4.5, 5.5], [18.5, 5.5]]; // eine Figur links, eine rechts von der Glocke (16,5)
const koopKampf = (phase) => {
  const z = unverwundbar(Kern.neuesSpiel(1, { phase: "spiel", ebene: 0, raum: BOSS, spielerAnzahl: 2 }));
  return mitLeben(nurGlocke(mitSpielern(z, KOOP_ORTE), { abklingzeit: 0, rufIn: 99999 }), lebenInPhase(phaseNr(phase), KOOP_MAX));
};
for (const phase of [LUECKEN, FINALE]) {
  const f = DATEN.phasen[phase].folge.find((x) => x.art === "luecken" || x.art === "finale");
  test("Wenn zwei Figuren auf verschiedenen Seiten der Glocke stehen, dann bekommt in " + DATEN.phasen[phase].name + " über mehrere Serien jede Figur eine Lücke in ihrer Richtung (höchstens streuung daneben)", () => {
    const starts = serienStarts(spiele(koopKampf(phase), phase, 60 * 70, [{}, {}], KOOP_MAX), f);
    assert.ok(starts.length >= 4, "Serien: " + starts.length);
    const toleranz = f.streuung + 0.2; // die Mitte der Lücke ist aus den Geschossen auf einen halben Abstand genau
    const treffer = KOOP_ORTE.map(() => 0);
    for (const e of starts) {
      const mitte = lueckenMitte(e.ringe);
      const gilt = KOOP_ORTE.map(([x, y]) => Math.abs(unterschied(mitte, Math.atan2(y - e.ort.y, x - e.ort.x))) <= toleranz);
      assert.ok(gilt.some(Boolean), "Serie bei Tick " + e.n + ": Lücke bei " + mitte.toFixed(2) + " rad gilt keiner Figur");
      gilt.forEach((g, k) => { if (g) treffer[k]++; });
    }
    treffer.forEach((t, k) => assert.ok(t >= 2, "Figur " + k + " bekam nur " + t + " von " + starts.length + " Lücken"));
  });
}

test("Wenn im Koop eine Figur am Boden liegt, dann zielt jede Serie auf die lebende Figur", () => {
  const z0 = koopKampf(FINALE);
  const z = { ...z0, spieler: z0.spieler.map((s, k) => (k === 0 ? { ...s, herzen: 0 } : s)) };
  const f = DATEN.phasen[FINALE].folge[0];
  const starts = serienStarts(spiele(z, FINALE, 60 * 40, [{}, {}], KOOP_MAX), f);
  assert.ok(starts.length >= 3, "Serien: " + starts.length);
  for (const e of starts) {
    const mitte = lueckenMitte(e.ringe);
    assert.ok(Math.abs(unterschied(mitte, Math.atan2(KOOP_ORTE[1][1] - e.ort.y, KOOP_ORTE[1][0] - e.ort.x))) <= f.streuung + 0.2, "Tick " + e.n);
  }
});

// ---- 7. Testlücken: Lücke beginnt nahe der Figur, wandert je Ring ----
for (const phase of [LUECKEN, FINALE]) {
  const f = DATEN.phasen[phase].folge.find((x) => x.art === "luecken" || x.art === "finale");
  test("Wenn eine Serie '" + f.art + "' beginnt, dann liegt die Mitte ihrer Lücke höchstens streuung neben der Richtung zur Figur", () => {
    const ort = [6.5, 2.5];
    let geprueft = 0;
    for (const zufall of ZUFAELLE) {
      const e = serienStarts(spiele(kampfEinzel(phase, ort, zufall, { folgeNr: DATEN.phasen[phase].folge.indexOf(f) }), phase, 60, [{}]), f)[0];
      assert.ok(e, "Serie beginnt (Zufall " + zufall + ")");
      const soll = Math.atan2(ort[1] - e.ort.y, ort[0] - e.ort.x);
      assert.ok(Math.abs(unterschied(lueckenMitte(e.ringe), soll)) <= f.streuung + 0.2, `Zufall ${zufall}: Lücke ${unterschied(lueckenMitte(e.ringe), soll).toFixed(2)} rad neben der Figur`);
      geprueft++;
    }
    assert.equal(geprueft, ZUFAELLE.length);
  });
}

test("Wenn die Glocke Ringe mit Lücke wirft, dann wandert die Lücke von Ring zu Ring um drehung", () => {
  const f = DATEN.phasen[LUECKEN].folge.find((x) => x.art === "luecken");
  const ringe = spiele(kampfEinzel(LUECKEN, [6.5, 2.5], 3, { folgeNr: DATEN.phasen[LUECKEN].folge.indexOf(f) }), LUECKEN, f.takt * f.zahl + 20, [{}])
    .map((e) => e.neu.filter((s) => s.muster === "luecken")).filter((r) => r.length === f.n - f.luecke);
  assert.equal(ringe.length, f.zahl);
  for (let k = 1; k < ringe.length; k++) assert.ok(Math.abs(unterschied(lueckenMitte(ringe[k]), lueckenMitte(ringe[k - 1])) - f.drehung) < 1e-6, "Ring " + k + ": Lücke wanderte um " + unterschied(lueckenMitte(ringe[k]), lueckenMitte(ringe[k - 1])).toFixed(3));
});

// ---- 6. Kampfdauer im Koop ----
test("Wenn zwei voll ausgebaute Figuren ohne Pause treffen, dann dauert der reine Schaden im Koop 1,25-mal so lange wie allein (#90: Gesamtfaktor 2,5 für zwei; vorher zu zweit etwas leichter)", () => {
  const dauer = KOOP_MAX / (2 * hoechstwerte().dps);
  const allein = DATEN.leben / hoechstwerte().dps;
  assert.ok(Math.abs(dauer / allein - 1.25) < 1e-9 && dauer >= DATEN.mindestSekunden, "Koop, reiner Schaden: " + dauer.toFixed(1) + " s, allein " + allein.toFixed(1) + " s");
});

// ---- 7. Tempo je Ebene (Kopierer, Spitzer) ----
const GEGNERRAUM = (zeichen, i) => bossRaum([4, 5, "S"], [i, 5, zeichen], [19, 5, "X"]);
const inEbene = (zeichen, i, ebene) => unverwundbar(Kern.neuesSpiel(1, { phase: "spiel", ebene, raum: GEGNERRAUM(zeichen, i), thema: "mathe" }));

test("Wenn ein Kopierer im Erdgeschoss steht, dann wirft er öfter und seine Geschosse sind schneller als im 2. OG", () => {
  const messe = (ebene) => {
    let z = inEbene("k", 9, ebene), anzahl = 0, tempo = 0;
    for (let n = 0; n < 600; n++) {
      const alt = z.gegner[0];
      z = Kern.tick(z, [{}]);
      for (const s of z.geschosse) if (s.von === "gegner" && Math.hypot(s.x - alt.x, s.y - alt.y) <= Math.hypot(s.vx, s.vy) * 1.0001 + 1e-9) { anzahl++; tempo = Math.hypot(s.vx, s.vy); }
    }
    return { anzahl, tempo };
  };
  const eg = messe(0), og = messe(2);
  assert.ok(og.anzahl >= 8, "er wirft: " + og.anzahl);
  assert.ok(eg.anzahl >= og.anzahl * 1.3, `Würfe EG ${eg.anzahl} gegen 2. OG ${og.anzahl}`);
  assert.ok(eg.tempo >= og.tempo * 1.3, `Geschosstempo EG ${eg.tempo.toFixed(3)} gegen 2. OG ${og.tempo.toFixed(3)}`);
});

test("Wenn ein Spitzer im Erdgeschoss stürmt, dann ist er schneller als im 2. OG", () => {
  const messe = (ebene) => {
    let z = inEbene("a", 9, ebene), schnellster = 0;
    for (let n = 0; n < 200; n++) {
      const alt = z.gegner[0];
      z = Kern.tick(z, [{}]);
      schnellster = Math.max(schnellster, Math.hypot(z.gegner[0].x - alt.x, z.gegner[0].y - alt.y));
    }
    return schnellster;
  };
  const eg = messe(0), og = messe(2);
  assert.ok(og > 0.1, "er stürmt: " + og);
  assert.ok(eg >= og * 1.3, `Sturmtempo EG ${eg.toFixed(3)} gegen 2. OG ${og.toFixed(3)}`);
});
