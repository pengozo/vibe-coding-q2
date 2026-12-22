// Tests für #33 Endgegner für Schule 2: die Ballmaschine (Turnhalle). Nahtstelle: nur Kern.neuesSpiel und Kern.tick (und die Datensätze).
// Phasentechnik wie bei der Glocke (#29), eigene Muster: "baelle" (prallen von den Wänden ab) und "netz" (Reihe aus Bällen mit Lücke).
const { test, assert, Kern, bossRaum, hoechstwerte, SEEDS } = require("./hilfen.js");

const TYP = "ballmaschine";
const T = Kern.GEGNERTYPEN[TYP];
const NAMEN = Object.keys(T.phasen);
const SCHULE = 1; // Schule 2
const BOSS_M = bossRaum([3, 5, "S"], [16, 5, "M"], [19, 5, "X"]); // 'M' = Ballmaschine (Endgegner von Schule 2)

const GESCHLOSSEN = bossRaum([3, 5, "S"]); // ohne Ausgangstür und ohne Gegner
const kampf = (spielerAnzahl = 1, herzen = 99999, raum = BOSS_M) => {
  const z = Kern.neuesSpiel(1, { phase: "spiel", ebene: 0, schule: SCHULE, raum, spielerAnzahl });
  return { ...z, ruhe: 0, spieler: z.spieler.map((s) => ({ ...s, herzen, herzenMax: herzen })) };
};
const boss = (z) => z.gegner.find((g) => g.typ === TYP);
// Phasengrenze k als Anteil des Maximums (unabhängig vom Kern aus dem Datensatz gelesen)
const grenze = (k) => (k === 0 ? 1 : T.phasen[NAMEN[k]].unter);
const lebenIn = (k, maximum) => Math.floor(maximum * (grenze(k) + (k + 1 < NAMEN.length ? grenze(k + 1) : 0)) / 2);
const phaseBei = (leben, maximum) => NAMEN.reduce((n, name) => (T.phasen[name].unter !== undefined && leben < maximum * T.phasen[name].unter ? name : n), NAMEN[0]);
// Der Boss hat diese Leben (und die passende Phase: ein Sprung der Leben ist kein Phasenwechsel), sonst gilt felder
const mitLeben = (z, leben, felder = {}) => ({ ...z, gegner: z.gegner.map((g) => (g.typ === TYP ? { ...g, leben, phase: phaseBei(leben, g.lebenMax), ...felder } : g)) });
const stehenPhase = (z, k, felder) => mitLeben(z, lebenIn(k, boss(z).lebenMax), felder);

// ---- Wo steht der Endgegner? ----
// Der erzeugte Ausgangsraum mit einem Startfeld (der Raum selbst hat keins)
const mitStart = (kacheln) => kacheln.map((zeile, j) => (j === 1 ? zeile.slice(0, 1) + "S" + zeile.slice(2) : zeile)); // Ecke oben links: dort steht nie ein Endgegner (er steht 3 Kacheln vor der Tür)
const ausgangsraum = (seed, schule) => Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0, schule }).stockwerk.raeume.find((r) => r.typ === "ausgang");

test("Wenn das EG von Schule 2 erreicht wird, dann ist der Bossraum leer und enthält die Ballmaschine (keine Glocke)", () => {
  for (const seed of SEEDS.slice(0, 80)) {
    const raum = ausgangsraum(seed, SCHULE);
    const innen = raum.kacheln.slice(1, -1).map((zeile) => zeile.slice(1, -1));
    for (const zeile of innen) assert.match(zeile, /^[.gMTX#]*$/, "Seed " + seed + ": nur Boden, Ballmaschine, Gegenstand (und Innenwand einer Bossraum-Form, #81): " + zeile);
    assert.equal(raum.kacheln.join("").split("M").length - 1, 1, "genau eine Ballmaschine, Seed " + seed);
    assert.ok(!raum.kacheln.join("").includes("B"), "keine Glocke");
    const z = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0, schule: SCHULE, raum: mitStart(raum.kacheln) });
    assert.deepStrictEqual(z.gegner.map((g) => g.typ), [TYP]);
  }
});

test("Wenn das EG von Schule 1 erreicht wird, dann wartet dort weiter die Glocke", () => {
  for (const seed of SEEDS.slice(0, 40)) {
    const raum = ausgangsraum(seed, 0);
    assert.equal(raum.kacheln.join("").split("B").length - 1, 1, "Seed " + seed);
    assert.ok(!raum.kacheln.join("").includes("M"));
    assert.deepStrictEqual(Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0, raum: mitStart(raum.kacheln) }).gegner.map((g) => g.typ), ["schulglocke"]);
  }
});

test("Wenn die Schulen gelesen werden, dann nennt Schule 1 die Glocke und Schule 2 die Ballmaschine als Endgegner", () => {
  assert.equal(Kern.SCHULEN[0].endgegner, "schulglocke");
  assert.equal(Kern.SCHULEN[1].endgegner, TYP);
  assert.ok(T.endgegner && T.name && T.name !== Kern.GEGNERTYPEN.schulglocke.name, "eigener Name im Datensatz: " + T.name);
});

// ---- Datensatz ----
test("Wenn der Datensatz gelesen wird, dann hat die Ballmaschine vier Phasen mit eigenem Namen und eigener Farbe, deren Grenzen sinken, und Muster, die es bei der Glocke nicht gibt", () => {
  assert.equal(NAMEN.length, 4);
  assert.equal(T.phasen[NAMEN[0]].unter, undefined);
  const glocke = Kern.GEGNERTYPEN.schulglocke;
  for (let k = 0; k < NAMEN.length; k++) {
    const p = T.phasen[NAMEN[k]];
    assert.ok(p.name && /^#[0-9a-f]{6}$/i.test(p.farbe) && typeof p.toenung === "string" && p.folge.length >= 1 && p.abklingzeit > 0 && p.geschossTempo > 0 && p.tempo > 0, NAMEN[k]);
    if (k > 0) assert.ok(p.unter > 0 && p.unter < grenze(k - 1));
  }
  const arten = new Set(NAMEN.flatMap((n) => T.phasen[n].folge.map((f) => f.art)));
  const alt = new Set(Object.values(glocke.phasen).flatMap((p) => p.folge.map((f) => f.art)));
  const neu = [...arten].filter((a) => !alt.has(a));
  assert.ok(neu.includes("baelle") && neu.includes("netz") && neu.length >= 2, "neue Muster: " + neu);
  assert.ok(NAMEN.every((n) => !Object.keys(glocke.phasen).includes(n)), "eigene Phasennamen");
  assert.ok(grenze(NAMEN.length - 1) >= 0.1 && grenze(NAMEN.length - 1) <= 0.15, "kurzes Finale");
});

// ---- Leben: Schul-Faktor, Koop, Mindestdauer ----
test("Wenn die Ballmaschine in Schule 2 steht, dann hat sie die Leben aus dem Datensatz mal dem Schul-Faktor (Koop zusätzlich mal 1,75), das Maximum steht am Gegner", () => {
  assert.equal(T.koopFaktor, 1.75);
  const f = Kern.SCHULEN[1].faktoren.endgegnerLeben;
  const g1 = boss(kampf(1)), g2 = boss(kampf(2));
  assert.equal(g1.leben, Math.ceil(T.leben * f));
  assert.equal(g1.lebenMax, g1.leben);
  assert.equal(g2.leben, Math.ceil(T.leben * 1.75 * f));
  assert.equal(g2.lebenMax, g2.leben);
  assert.equal(g1.phase, NAMEN[0]);
});

test("Wenn die voll ausgebaute Figur ohne Pause trifft, dann dauert der reine Schaden mindestens mindestSekunden aus dem Datensatz (und nur knapp darüber)", () => {
  const dauer = boss(kampf(1)).leben / hoechstwerte().dps;
  assert.ok(T.mindestSekunden > 0);
  assert.ok(dauer >= T.mindestSekunden && dauer < T.mindestSekunden + 1.5, "Sekunden: " + dauer.toFixed(1) + " (Datensatz " + T.mindestSekunden + ")");
  // im Koop doppelter Schaden bei 1,75-fachem Leben: nie unter der halben Mindestzeit
  const zu2 = boss(kampf(2)).leben / (2 * hoechstwerte().dps);
  assert.ok(zu2 >= T.mindestSekunden * 0.8, "Koop: " + zu2.toFixed(1));
});

test("Wenn eine Figur mit typischer Ausrüstung (Stufe 14: Wurf 3 alle 16 Ticks, Schlag 6) die Hälfte ihrer Würfe und Schläge trifft, dann dauert der reine Schaden zwischen 60 und 120 Sekunden", () => {
  const dps = (3 / 16 + 6 / 30) * Kern.TICKS_PRO_SEKUNDE;
  const sekunden = boss(kampf(1)).leben / (dps * 0.5) + (NAMEN.length - 1) * T.schutzDauer / Kern.TICKS_PRO_SEKUNDE;
  assert.ok(sekunden >= 60 && sekunden <= 120, "Sekunden: " + sekunden.toFixed(0));
});

// ---- Geschosse pro Sekunde je Phase ----
const schluessel = (x, y) => Math.round(x * 1000) + "," + Math.round(y * 1000);
// Neue Geschosse der Maschine in diesem Tick: Bälle und Fächer starten an ihrer Stelle (höchstens ein Schritt entfernt), Reihen des Netzes
// an der Linie quer dazu (erkannt: es gibt kein Geschoss, das einen Schritt zuvor dort war).
function neueGeschosse(vorher, nachher) {
  const alt = boss(vorher);
  const reihe = (s) => s.muster === "netz" || s.muster === "netzquer";
  const frueher = new Set(vorher.geschosse.filter(reihe).map((s) => schluessel(s.x + s.vx, s.y + s.vy)));
  return nachher.geschosse.filter((s) => s.von === "gegner" && (reihe(s)
    ? !frueher.has(schluessel(s.x, s.y))
    : Math.hypot(s.x - alt.x, s.y - alt.y) <= Math.hypot(s.vx, s.vy) * 1.0001 + 1e-9));
}
function geschosseProSekunde(k, sekunden = 60) {
  let z = stehenPhase(kampf(), k, { rufIn: 99999 });
  let neu = 0;
  for (let n = 0; n < sekunden * Kern.TICKS_PRO_SEKUNDE; n++) {
    const vorher = z;
    z = Kern.tick(z, [{}]);
    neu += neueGeschosse(vorher, z).length;
    z = stehenPhase(z, k);
    assert.equal(boss(z).schutz, 0, "kein Phasenwechsel im Lauf");
  }
  return neu / sekunden;
}

test("Wenn die Ballmaschine von Phase zu Phase wechselt, dann steigt die Zahl ihrer Geschosse pro Sekunde, und das Finale ist deutlich dichter", () => {
  const rate = NAMEN.map((_, k) => geschosseProSekunde(k));
  for (let k = 1; k < rate.length; k++) assert.ok(rate[k] > rate[k - 1] * 1.15, `Phase ${NAMEN[k]} (${rate[k].toFixed(1)}/s) mindestens 15 % dichter als ${NAMEN[k - 1]} (${rate[k - 1].toFixed(1)}/s)`);
  assert.ok(rate[0] >= 4, "auch die erste Phase hat Geschosse: " + rate[0].toFixed(1));
  assert.ok(rate[rate.length - 1] >= 2 * rate[rate.length - 2], "das Finale ist deutlich dichter: " + rate.map((r) => r.toFixed(1)));
});

// ---- Lücken ----
const SPIELER_RADIUS = Kern.neuesSpiel(1).spieler[0].radius;
// Quer zur Flugrichtung sortierte Lage der Geschosse einer Reihe; größte Lücke dazwischen (in Kacheln, Mitte zu Mitte)
function reihen(k, ticks, anzahl = 1) {
  let z = stehenPhase(kampf(anzahl), k, { abklingzeit: 0, rufIn: 99999 });
  const liste = [];
  for (let n = 0; n < ticks; n++) {
    const vorher = z;
    z = Kern.tick(z, [{}, {}].slice(0, anzahl));
    const neu = neueGeschosse(vorher, z);
    liste.push({ n, neu, boss: boss(vorher), figuren: vorher.spieler });
    z = stehenPhase(z, k);
  }
  return liste;
}
const quer = (s) => { const l = Math.hypot(s.vx, s.vy); return s.x * (-s.vy / l) + s.y * (s.vx / l); };
function netzLuecken(liste, f) {
  const ergebnis = [];
  for (const e of liste) {
    const reihe = e.neu.filter((s) => s.muster === "netz");
    if (reihe.length < 5) continue;
    const q = reihe.map(quer).sort((a, b) => a - b);
    let breit = 0, mitte = null;
    for (let i = 1; i < q.length; i++) if (q[i] - q[i - 1] > breit) { breit = q[i] - q[i - 1]; mitte = (q[i] + q[i - 1]) / 2; }
    ergebnis.push({ n: e.n, anzahl: reihe.length, breit, mitte, e });
  }
  return ergebnis;
}
const BREITE_FIGUR = 2 * SPIELER_RADIUS + 2 * T.geschossRadius; // so viel Platz braucht die Figur zwischen zwei Mittelpunkten mindestens

test("Wenn die Ballmaschine ein Netz wirft, dann hat jede Reihe eine Lücke, durch die die Figur passt, und sonst Bälle dicht nebeneinander", () => {
  let reihenGeprueft = 0;
  for (let k = 0; k < NAMEN.length; k++) {
    const f = T.phasen[NAMEN[k]].folge.find((x) => x.art === "netz");
    if (!f) continue;
    const l = netzLuecken(reihen(k, 60 * 60), f);
    assert.ok(l.length >= f.zahl * 2, "Reihen in " + NAMEN[k] + ": " + l.length);
    for (const r of l) {
      assert.ok(r.breit >= BREITE_FIGUR + 0.5, `${NAMEN[k]} Tick ${r.n}: Lücke ${r.breit.toFixed(2)} Kacheln, nötig ${BREITE_FIGUR.toFixed(2)}`);
      assert.ok(r.anzahl >= 4, "die Reihe ist nicht leer: " + r.anzahl);
      const q = r.e.neu.filter((x) => x.muster === "netz").map(quer).sort((a, b) => a - b);
      const abstaende = q.slice(1).map((v, i) => v - q[i]).sort((a, b) => a - b);
      assert.ok(abstaende.slice(0, -1).every((d) => Math.abs(d - f.abstand) < 1e-6), "außer der Lücke stehen die Bälle im Abstand aus dem Datensatz: " + abstaende.map((d) => d.toFixed(2)));
      reihenGeprueft++;
    }
  }
  assert.ok(reihenGeprueft >= 40, "geprüft: " + reihenGeprueft);
});

test("Wenn die Lücke einer Reihe liegt, dann liegt sie bei der Figur (der Spieler muss nicht über den Raum laufen), und sie wandert von Reihe zu Reihe, aber höchstens so weit, wie die Figur in der Taktzeit kommt", () => {
  const k = NAMEN.length - 1;
  const f = T.phasen[NAMEN[k]].folge.find((x) => x.art === "netz");
  assert.ok(f, "das Finale hat auch ein Netz");
  const l = netzLuecken(reihen(k, 60 * 40), f);
  let naechste = 0;
  for (const r of l.slice(0, 40)) {
    const fig = r.e.figuren[0];
    // quer zur Reihe: Richtung der Geschosse der Reihe
    const s = r.e.neu.find((x) => x.muster === "netz"), len = Math.hypot(s.vx, s.vy);
    const figQuer = fig.x * (-s.vy / len) + fig.y * (s.vx / len);
    assert.ok(Math.abs(r.mitte - figQuer) <= 3, `Lücke ${r.mitte.toFixed(1)} bei Figur ${figQuer.toFixed(1)}`);
    naechste++;
  }
  assert.ok(naechste >= 10, "Reihen: " + naechste);
  for (let i = 1; i < l.length; i++) if (l[i].n - l[i - 1].n <= f.takt + 2) assert.ok(Math.abs(l[i].mitte - l[i - 1].mitte) <= f.lueckeSchritt + 1.0, "Sprung der Lücke");
});

// Größter winkliger Abstand zwischen benachbarten Geschossrichtungen
const groessteLuecke = (geschosse) => {
  const w = geschosse.map((g) => Math.atan2(g.vy, g.vx)).sort((a, b) => a - b);
  if (w.length < 2) return 2 * Math.PI;
  let best = w[0] + 2 * Math.PI - w[w.length - 1];
  for (let k = 1; k < w.length; k++) best = Math.max(best, w[k] - w[k - 1]);
  return best;
};
const BREITE_BOGEN = (2 * SPIELER_RADIUS + 2 * T.geschossRadius) / 2; // bei zwei Kacheln Abstand

test("Wenn im Finale eine Salve fliegt, dann gibt es in ihren Richtungen eine Lücke, durch die die Figur passt, und die Salven sind dicht", () => {
  const k = NAMEN.length - 1;
  const f = T.phasen[NAMEN[k]].folge.find((x) => x.art === "finale");
  assert.ok(f, "das Finale hat die Bullet-Hell-Serie");
  const liste = reihen(k, 60 * 40).filter((e) => e.neu.filter((s) => s.muster !== "netz").length >= f.arme);
  assert.ok(liste.length >= 2 * f.zahl, "Salven: " + liste.length);
  let kleinste = Infinity, dicht = 0;
  for (const e of liste) {
    const s = e.neu.filter((x) => x.muster !== "netz");
    kleinste = Math.min(kleinste, groessteLuecke(s));
    dicht = Math.max(dicht, s.length);
  }
  assert.ok(kleinste >= BREITE_BOGEN, `Lücke ${kleinste.toFixed(2)} rad, nötig ${BREITE_BOGEN.toFixed(2)}`);
  assert.ok(dicht >= 20, "dicht (Bullet-Hell): bis zu " + dicht);
});

// ---- Bälle prallen ab ----
test("Wenn ein Ball eine Wand trifft, dann prallt er ab (Richtung dreht sich, Tempo bleibt) und fliegt weiter, bis seine Abpraller aufgebraucht sind", () => {
  const z0 = kampf(1, 99999, GESCHLOSSEN);
  const ball = { x: 10.5, y: 5.5, vx: 0.2, vy: 0.005, radius: 0.14, schaden: 1, von: "gegner", muster: "ball", prall: 2 };
  let z = { ...z0, gegner: [], spieler: z0.spieler.map((s) => ({ ...s, x: 3.5, y: 9.5 })), geschosse: [ball] };
  const tempo = Math.hypot(ball.vx, ball.vy);
  let vorzeichenWechsel = 0, vx = ball.vx, lebt = 0;
  for (let n = 0; n < 400 && z.geschosse.length > 0; n++) {
    z = Kern.tick(z, [{}]);
    for (const s of z.geschosse) {
      assert.ok(s.x > 1 && s.x < 19 && s.y > 1 && s.y < 11, "bleibt im Raum: " + s.x + "," + s.y);
      assert.ok(Math.abs(Math.hypot(s.vx, s.vy) - tempo) < 1e-9, "Tempo bleibt");
      if (Math.sign(s.vx) !== Math.sign(vx)) vorzeichenWechsel++;
      vx = s.vx;
    }
    lebt = n;
  }
  assert.equal(vorzeichenWechsel, 2 - 0, "zwei Abpraller an den Seitenwänden (erst rechts, dann links)");
  assert.equal(z.geschosse.length, 0, "nach den Abprallern verschwindet der Ball an der nächsten Wand");
  assert.ok(lebt < 400);
});

test("Wenn ein Ball abprallt, dann steckt er nach keinem Tick mit seinem Radius in einer Wand (er geht auf die Stelle vor dem Schritt zurück)", () => {
  for (const [x, y, vx, vy] of [[10.5, 5.5, 0.2, 0.005], [10.55, 5.5, 0.2, 0.03], [10.6, 5.5, -0.2, 0.05], [10.65, 5.5, 0.2, -0.07], [10.7, 5.2, 0.19, 0.15], [10.75, 5.2, -0.17, -0.2]]) {
    const z0 = kampf(1, 99999, GESCHLOSSEN);
    let z = { ...z0, gegner: [], spieler: z0.spieler.map((s) => ({ ...s, x: 3.5, y: 9.5 })), geschosse: [{ x, y, vx, vy, radius: 0.14, schaden: 1, von: "gegner", muster: "ball", prall: 6 }] };
    for (let n = 0; n < 200 && z.geschosse.length > 0; n++) {
      z = Kern.tick(z, [{}]);
      for (const s of z.geschosse) assert.ok(s.x - s.radius >= 1 && s.x + s.radius <= 19 && s.y - s.radius >= 1 && s.y + s.radius <= 11, `Tick ${n}: (${s.x}, ${s.y}) steckt in der Wand (Start ${x}, ${y}, ${vx}, ${vy})`);
    }
  }
});

test("Wenn ein Geschoss kein Feld prall hat (alle Geschosse der Glocke), dann verschwindet es an der Wand wie bisher", () => {
  const z0 = kampf(1, 99999, GESCHLOSSEN);
  const z = { ...z0, gegner: [], spieler: z0.spieler.map((s) => ({ ...s, x: 3.5, y: 9.5 })), geschosse: [{ x: 17.5, y: 5.5, vx: 0.2, vy: 0, radius: 0.14, schaden: 1, von: "gegner" }] };
  let n = z;
  for (let t = 0; t < 30; t++) n = Kern.tick(n, [{}]);
  assert.equal(n.geschosse.length, 0);
});

test("Wenn ein Ball in einer Ecke abprallt, dann dreht er in beiden Richtungen um", () => {
  const z0 = kampf(1, 99999, GESCHLOSSEN);
  const z = { ...z0, gegner: [], spieler: z0.spieler.map((s) => ({ ...s, x: 3.5, y: 9.5 })), geschosse: [{ x: 17.7, y: 9.7, vx: 0.1, vy: 0.1, radius: 0.14, schaden: 1, von: "gegner", muster: "ball", prall: 1 }] };
  let n = z;
  for (let t = 0; t < 12; t++) n = Kern.tick(n, [{}]);
  assert.ok(n.geschosse.length === 1 && n.geschosse[0].vx < 0 && n.geschosse[0].vy < 0, JSON.stringify(n.geschosse));
});

test("Wenn die Ballmaschine Bälle wirft, dann tragen sie Abpraller aus dem Datensatz, ein Fächer zeigt auf die Figur, und Bälle treffen die Figur wie jedes Geschoss", () => {
  const k = NAMEN.findIndex((n) => T.phasen[n].folge.some((f) => f.art === "baelle"));
  const f = T.phasen[NAMEN[k]].folge.find((x) => x.art === "baelle");
  let z = stehenPhase(kampf(), k, { abklingzeit: 0, rufIn: 99999, folgeNr: T.phasen[NAMEN[k]].folge.indexOf(f) });
  let neu = [];
  for (let n = 0; n < 200 && neu.length === 0; n++) { const v = z; z = Kern.tick(z, [{}]); neu = neueGeschosse(v, z).filter((s) => s.muster === "ball"); if (!neu.length) z = stehenPhase(z, k, { rufIn: 99999 }); }
  assert.equal(neu.length, f.n);
  assert.ok(neu.every((s) => s.prall === f.prall && s.von === "gegner"));
  const b = boss(z), fig = z.spieler[0], ziel = Math.atan2(fig.y - b.y, fig.x - b.x);
  const abweichung = (s) => Math.abs(Math.atan2(s.vy, s.vx) - ziel);
  const mitte = neu.reduce((a, s) => (abweichung(s) < abweichung(a) ? s : a));
  assert.ok(abweichung(mitte) <= f.winkel / 2 + 1e-9, "ein Ball liegt höchstens einen halben Fächerwinkel neben der Richtung auf die Figur");
  // Treffer: ein Ball auf der Figur nimmt ein Herz
  const herz = z.spieler[0].herzen;
  const getroffen = Kern.tick({ ...z, spieler: z.spieler.map((s) => ({ ...s, unverwundbar: 0 })), geschosse: [{ ...mitte, x: fig.x - 0.1, y: fig.y, vx: 0.05, vy: 0 }] }, [{}]);
  assert.equal(getroffen.spieler[0].herzen, herz - 1);
});

// ---- nie in einer festen Kachel ----
const festeKachelImKreis = (z, x, y, r) => {
  const f = (c) => c === "#" || c === "o" || ((c === "X" || c === "T") && z.raum.tuerenZu);
  const punkte = [[0, 0]];
  for (let k = 0; k < 16; k++) punkte.push([Math.cos((k / 16) * 2 * Math.PI) * (r - 1e-6), Math.sin((k / 16) * 2 * Math.PI) * (r - 1e-6)]);
  return punkte.some(([dx, dy]) => { const zeile = z.raum.kacheln[Math.floor(y + dy)]; return !zeile || f(zeile[Math.floor(x + dx)]); });
};

test("Wenn die Ballmaschine in einem erzeugten Bossraum von Schule 2 durch alle Phasen kämpft, dann liegt sie nie mit dem ganzen Radius in einer festen Kachel, und kein Ball steckt in einer Wand", () => {
  let stuerme = 0, baelle = 0;
  for (const seed of SEEDS.slice(0, 8)) {
    const raum = ausgangsraum(seed, SCHULE).kacheln.map((zeile) => zeile.replace("X", "#").replace(/T/g, "#"));
    const roh = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0, schule: SCHULE, raum: raum.map((zeile) => zeile.replace("M", ".")).map((zeile, j) => (j === 5 ? zeile.slice(0, 3) + "S" + zeile.slice(4) : zeile)) });
    const ort = raum.map((zeile, j) => [zeile.indexOf("M"), j]).find(([i]) => i >= 0);
    let z = { ...roh, ruhe: 0, gegner: [{ id: 1, typ: TYP, x: ort[0] + 0.5, y: ort[1] + 0.5, leben: T.leben * 2, lebenMax: T.leben * 2, blinken: 0, phase: NAMEN[0] }], naechsteId: 2,
              spieler: roh.spieler.map((s) => ({ ...s, herzen: 99999, herzenMax: 99999 })) };
    z = { ...z, raum: { ...z.raum, tuerenZu: true } };
    for (let n = 0; n < 6000; n++) {
      if (n % 1500 === 0) z = mitLeben(z, lebenIn(Math.min(NAMEN.length - 1, n / 1500), boss(z).lebenMax));
      z = Kern.tick(z, [{ rechts: n % 300 < 150, links: n % 300 >= 150, oben: n % 200 < 100, unten: n % 200 >= 100 }]);
      const g = boss(z);
      if (g.stoss === "sturm") stuerme++;
      assert.ok(!festeKachelImKreis(z, g.x, g.y, T.radius), `Seed ${seed} Tick ${n}: Ballmaschine bei ${g.x.toFixed(2)}, ${g.y.toFixed(2)} in fester Kachel`);
      for (const s of z.geschosse) {
        if (s.muster === "ball") baelle++;
        assert.ok(!festeKachelImKreis(z, s.x, s.y, s.radius * 0.5) || s.muster !== "ball", `Seed ${seed} Tick ${n}: Ball in der Wand`);
      }
    }
  }
  assert.ok(stuerme > 20 && baelle > 200, "Ansturm und Bälle kamen vor: " + stuerme + ", " + baelle);
});

// ---- Phasenwechsel ----
test("Wenn die Ballmaschine in eine neue Phase wechselt, dann endet die Serie, sie ist kurz unverwundbar und wirft einen großen Ring (Schutz wie bei der Glocke)", () => {
  let z = stehenPhase(kampf(), 0, { rufIn: 99999 });
  z = mitLeben(z, Math.floor(boss(z).lebenMax * grenze(1)) - 1, { phase: NAMEN[0] }); // Leben unter der Grenze, aber noch Phase 1: der Wechsel folgt im nächsten Tick
  const n = Kern.tick(z, [{}]);
  assert.equal(boss(n).phase, NAMEN[1]);
  assert.equal(boss(n).schutz, T.schutzDauer);
  assert.ok(n.geschosse.some((s) => s.muster === "eintritt"), "großer Ring");
  assert.equal(boss(n).serie, null);
});

// ---- Koop: die Lücke wechselt reihum zwischen den Figuren ----
test("Wenn zwei Figuren kämpfen, dann zielt die Lücke eines Netzes reihum auf die Figuren (Figur 0, 1, 0, ...)", () => {
  const k = NAMEN.findIndex((n) => T.phasen[n].folge.some((f) => f.art === "netz"));
  const f = T.phasen[NAMEN[k]].folge.find((x) => x.art === "netz");
  const z0 = kampf(2);
  const z = { ...z0, spieler: z0.spieler.map((s, i) => ({ ...s, x: 3.5, y: i === 0 ? 2.5 : 9.5 })) };
  let s = stehenPhase(z, k, { abklingzeit: 0, rufIn: 99999, folgeNr: T.phasen[NAMEN[k]].folge.indexOf(f) });
  const ziele = []; // erste Reihe jeder Serie: zu welcher Figur ist die Lücke näher (quer zur Flugrichtung)?
  let letzteReihe = -999;
  for (let n = 0; n < 60 * 90 && ziele.length < 4; n++) {
    const v = s;
    s = Kern.tick(s, [{}, {}]);
    const reihe = neueGeschosse(v, s).filter((x) => x.muster === "netz");
    if (reihe.length >= 5) {
      if (n - letzteReihe > f.takt + 5) {
        const q = reihe.map(quer).sort((a, b) => a - b);
        let breit = 0, mitte = 0;
        for (let i = 1; i < q.length; i++) if (q[i] - q[i - 1] > breit) { breit = q[i] - q[i - 1]; mitte = (q[i] + q[i - 1]) / 2; }
        const r = reihe[0], l = Math.hypot(r.vx, r.vy);
        const q0 = v.spieler[0].x * (-r.vy / l) + v.spieler[0].y * (r.vx / l), q1 = v.spieler[1].x * (-r.vy / l) + v.spieler[1].y * (r.vx / l);
        ziele.push(Math.abs(mitte - q0) < Math.abs(mitte - q1) ? 0 : 1);
      }
      letzteReihe = n;
    }
    s = stehenPhase(s, k, { rufIn: 99999 });
    s = { ...s, spieler: s.spieler.map((p, i) => ({ ...p, x: 3.5, y: i === 0 ? 2.5 : 9.5 })), gegner: s.gegner.map((g) => ({ ...g, x: 16.5, y: 5.5 })) }; // Figuren und Maschine bleiben stehen
  }
  assert.deepStrictEqual(ziele, [0, 1, 0, 1]);
});

test("Wenn ein Netz entsteht und eine Figur seitlich der Maschine in der Reihe steht, dann entsteht kein Ball in ihrer Nähe (keine Treffer ohne Vorwarnung, auch im Koop)", () => {
  const k = NAMEN.findIndex((n) => T.phasen[n].folge.some((f) => f.art === "netz"));
  const f = T.phasen[NAMEN[k]].folge.find((x) => x.art === "netz");
  const nah = SPIELER_RADIUS + T.geschossRadius + 0.5; // so nah darf bei der Entstehung kein Ball an einer lebenden Figur sein
  for (const abstand of [1.6, 2, 3, 4]) {
    const z0 = kampf(2, 9);
    const m = boss(z0);
    const spieler = [{ ...z0.spieler[0], x: m.x - 4, y: m.y }, { ...z0.spieler[1], x: m.x, y: m.y - abstand }]; // Figur 0 vorn (Ziel der Lücke), Figur 1 steht in der Reihe
    let s = { ...stehenPhase(z0, k, { abklingzeit: 1, rufIn: 99999, folgeNr: T.phasen[NAMEN[k]].folge.indexOf(f), angriffe: 0, serien: 0 }), spieler };
    let gesehen = 0;
    for (let n = 0; n < 12; n++) {
      const v = s;
      s = Kern.tick(s, [{}, {}]);
      const neu = neueGeschosse(v, s).filter((x) => x.muster === "netz");
      if (neu.length > 0) gesehen++;
      for (const b of neu) for (const fig of s.spieler) assert.ok(Math.hypot(b.x - fig.x, b.y - fig.y) >= nah - Math.hypot(b.vx, b.vy) - 1e-9, `Abstand ${abstand}: Ball bei (${b.x}, ${b.y}) entsteht nah an (${fig.x}, ${fig.y})`);
      assert.deepEqual(s.spieler.map((p) => p.herzen), [9, 9], `Abstand ${abstand}: kein Treffer im Entstehungs-Tick`);
    }
    assert.ok(gesehen >= 1, "das Netz entsteht");
  }
});

// ---- Deterministisch, JSON ----
test("Wenn die Ballmaschine durch alle Phasen kämpft, dann ist der Verlauf deterministisch, JSON-fähig und verändert den alten Zustand nicht", () => {
  const lauf = () => {
    let z = kampf();
    for (let n = 0; n < 2400; n++) {
      if (n % 600 === 0) z = stehenPhase(z, Math.floor(n / 600));
      const alt = JSON.stringify(z);
      const neu = Kern.tick(z, [{ rechts: n % 80 < 40, links: n % 80 >= 40 }]);
      assert.equal(JSON.stringify(z), alt, "Tick " + n + " verändert den alten Zustand");
      z = neu;
    }
    return z;
  };
  const a = lauf();
  assert.deepStrictEqual(a, lauf());
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), a);
});

// ---- Sieg ----
test("Wenn die Ballmaschine besiegt ist und die Figur durch den Ausgang von Schule 2 geht, dann beginnt Schule 3 (seit #74; der Sieg folgt erst dort)", () => {
  const z0 = kampf();
  let z = { ...z0, gegner: [], spieler: z0.spieler.map((s) => ({ ...s, x: 18.5, y: 5.5 })) };
  for (let n = 0; n < 200 && z.phase === "spiel" && z.schule === 1; n++) z = Kern.tick(z, [{ rechts: true }]);
  assert.equal(z.phase, "spiel");
  assert.equal(z.schule, 2);
});

// ---- Fordernde frühe Phasen (Probespiel: "die Pattern in den ersten Phasen sind zu leicht") ----
const FRUEH = [0, 1, 2]; // Aufschlag, Ballwechsel, Netzangriff; das Finale bleibt wie es ist
const FIGUR_TEMPO = Kern.neuesSpiel(1).spieler[0].tempo; // Kacheln pro Tick
const netzIn = (k) => T.phasen[NAMEN[k]].folge.filter((f) => f.art === "netz");

test("Wenn die Phasen von Aufschlag bis Netzangriff folgen, dann sinkt die Pause zwischen den Angriffen und das Tempo von Geschossen und Maschine steigt von Phase zu Phase", () => {
  for (const k of FRUEH.slice(1)) {
    const a = T.phasen[NAMEN[k - 1]], b = T.phasen[NAMEN[k]];
    assert.ok(b.abklingzeit < a.abklingzeit, `Pause in ${NAMEN[k]} kürzer als in ${NAMEN[k - 1]}`);
    assert.ok(b.geschossTempo > a.geschossTempo && b.tempo > a.tempo, `Tempo in ${NAMEN[k]} höher`);
  }
  assert.ok(T.phasen[NAMEN[0]].abklingzeit <= 100 && T.phasen[NAMEN[2]].abklingzeit <= 70, "kurze Pausen: " + FRUEH.map((k) => T.phasen[NAMEN[k]].abklingzeit));
});

test("Wenn die Phasen 1 bis 3 gelesen werden, dann kombinieren sie Muster: jede hat ein Netz mit gleichzeitigen Bällen, ab Phase 2 gibt es das Kreuznetz (Reihe aus zwei Richtungen)", () => {
  for (const k of FRUEH) assert.ok(netzIn(k).some((f) => f.begleitung && f.begleitung.n >= 1 && f.begleitung.alle >= 1), NAMEN[k] + ": Netz mit Begleitung");
  for (const k of FRUEH.slice(1)) assert.ok(netzIn(k).some((f) => f.quer), NAMEN[k] + ": Kreuznetz");
  assert.ok(!netzIn(0).some((f) => f.quer), "das Kreuznetz kommt erst ab dem Ballwechsel");
});

test("Wenn die Ballmaschine Geschosse wirft, dann sind es in Phase 1 mindestens 4, in Phase 2 mindestens 8 und in Phase 3 mindestens 12 pro Sekunde (Figur steht still), und jede Phase ist dichter als die vorige", () => {
  const rate = FRUEH.map((k) => geschosseProSekunde(k));
  assert.ok(rate[0] >= 4 && rate[1] >= 8 && rate[2] >= 12, rate.map((r) => r.toFixed(1)).join(", "));
  assert.ok(rate[1] > rate[0] * 1.5 && rate[2] > rate[1] * 1.3, "deutliche Steigerung: " + rate.map((r) => r.toFixed(1)).join(", "));
});

test("Wenn eine Netz-Serie Lücken hat, dann sind sie überall breiter als die Figur, und die Lücke wandert je Reihe höchstens halb so schnell, wie die Figur läuft (auch beim Kreuznetz)", () => {
  for (const k of FRUEH) {
    for (const f of netzIn(k)) {
      const flug = f.takt * FIGUR_TEMPO; // so weit läuft die Figur zwischen zwei Reihen
      assert.ok(f.lueckeBreite >= BREITE_FIGUR + 0.5, `${NAMEN[k]}: Lücke ${f.lueckeBreite} breit genug`);
      assert.ok(f.lueckeSchritt <= flug * 0.5, `${NAMEN[k]}: Lücke wandert ${f.lueckeSchritt} je Reihe, Figur schafft ${flug.toFixed(1)}`);
      if (f.quer) {
        assert.ok(f.quer.lueckeBreite >= BREITE_FIGUR + 0.5, `${NAMEN[k]}: Lücke des Kreuznetzes breit genug`);
        assert.ok(f.quer.lueckeSchritt <= flug * 0.5, `${NAMEN[k]}: Kreuznetz wandert zu schnell`);
      }
    }
  }
});

// Läuft die Phase mit Figur und Maschine an festem Platz, ab der ersten Netz-Salve mit diesen Merkmalen; liefert je Tick die neuen Geschosse
function netzLauf(k, f, anzahl, ticks, ort = {}) {
  const z0 = kampf(anzahl, 9);
  const m = { x: 16.5, y: 5.5 };
  const stelle = (z) => ({ ...z, spieler: z.spieler.map((p, i) => ({ ...p, x: ort.x === undefined ? 10.5 : ort.x, y: (ort.y === undefined ? 5.5 : ort.y) + i * 3 })), gegner: z.gegner.map((g) => ({ ...g, x: m.x, y: m.y })) });
  let s = stelle(stehenPhase(z0, k, { abklingzeit: 0, rufIn: 99999, folgeNr: T.phasen[NAMEN[k]].folge.indexOf(f), angriffe: 0 }));
  const liste = [];
  for (let n = 0; n < ticks; n++) {
    const v = s;
    s = Kern.tick(s, [{}, {}].slice(0, anzahl));
    liste.push({ n, neu: neueGeschosse(v, s), boss: boss(v), figuren: v.spieler, herzen: s.spieler.map((p) => p.herzen) });
    s = stelle(stehenPhase(s, k, { rufIn: 99999 }));
  }
  return liste;
}
const kosinusWinkel = (a, b) => (a.vx * b.vx + a.vy * b.vy) / (Math.hypot(a.vx, a.vy) * Math.hypot(b.vx, b.vy));

test("Wenn ein Netz mit Begleitung läuft, dann fliegen in jeder alle-ten Salve gleichzeitig Bälle auf die Figur (mit Abprallern aus dem Datensatz), und die Reihe hat weiter ihre Lücke", () => {
  for (const k of FRUEH) {
    const f = netzIn(k).find((x) => x.begleitung), b = f.begleitung;
    const liste = netzLauf(k, f, 1, f.takt * (f.zahl + 1)); // genau eine Serie
    const salven = liste.filter((e) => e.neu.filter((x) => x.muster === "netz").length >= 5);
    const mitBaellen = salven.filter((e) => e.neu.some((x) => x.muster === "ball"));
    assert.ok(salven.length >= f.zahl, `${NAMEN[k]}: Salven ${salven.length}`);
    assert.ok(mitBaellen.length >= 1 && mitBaellen.length <= Math.ceil(salven.length / b.alle) + 1, `${NAMEN[k]}: ${mitBaellen.length} Salven mit Bällen von ${salven.length}`);
    for (const e of mitBaellen) {
      const baelle = e.neu.filter((x) => x.muster === "ball");
      assert.equal(baelle.length, b.n, NAMEN[k] + ": Zahl der Bälle");
      assert.ok(baelle.every((x) => x.prall === b.prall && x.radius === b.radius), NAMEN[k] + ": Abpraller und Radius aus dem Datensatz");
      const fig = e.figuren[0], m = e.boss, richtung = { vx: fig.x - m.x, vy: fig.y - m.y };
      const naechster = Math.max(...baelle.map((x) => kosinusWinkel(x, richtung)));
      assert.ok(naechster >= Math.cos(b.winkel / 2 + 1e-6), `${NAMEN[k]}: ein Ball zielt (fast) genau auf die Figur`);
    }
  }
});

test("Wenn das Kreuznetz läuft, dann kommt in jeder Salve eine zweite Reihe quer zur ersten, beide haben eine Lücke, und die zweite Lücke liegt bei der Figur", () => {
  for (const k of FRUEH.slice(1)) {
    const f = netzIn(k).find((x) => x.quer);
    const liste = netzLauf(k, f, 1, f.takt * (f.zahl + 1)); // genau eine Serie
    const quer = liste.filter((e) => e.neu.filter((x) => x.muster === "netzquer").length >= 5);
    assert.ok(quer.length >= f.zahl, `${NAMEN[k]}: Kreuz-Reihen ${quer.length}`);
    for (const e of quer) {
      const erste = e.neu.find((x) => x.muster === "netz"), zweite = e.neu.filter((x) => x.muster === "netzquer");
      assert.ok(erste, "dieselbe Salve hat auch die erste Reihe");
      assert.ok(Math.abs(kosinusWinkel(erste, zweite[0])) < 1e-6, "die zweite Reihe fliegt quer zur ersten");
      const u = { x: erste.vx / Math.hypot(erste.vx, erste.vy), y: erste.vy / Math.hypot(erste.vx, erste.vy) };
      const fig = e.figuren[0], mp = e.boss.x * u.x + e.boss.y * u.y, fp = fig.x * u.x + fig.y * u.y; // Lage entlang der Richtung zur Figur: Maschine, Figur
      const lage = [...zweite.map((x) => x.x * u.x + x.y * u.y), mp - f.halbe * f.abstand - f.abstand, mp + f.halbe * f.abstand + f.abstand].sort((a, c) => a - c); // Rand der Reihe zählt mit
      let breit = 0, mitte = 0;
      for (let i = 1; i < lage.length; i++) if (Math.abs((lage[i] + lage[i - 1]) / 2 - fp) <= 4 && lage[i] - lage[i - 1] > breit) { breit = lage[i] - lage[i - 1]; mitte = (lage[i] + lage[i - 1]) / 2; }
      assert.ok(breit >= BREITE_FIGUR + 0.5, `Lücke des Kreuznetzes ${breit.toFixed(2)}`);
      assert.ok(Math.abs(mitte - fp) <= f.quer.lueckeBreite + f.streuung + f.quer.lueckeSchritt * f.quer.lueckeUmkehr + 1, `die zweite Lücke liegt bei der Figur (${mitte.toFixed(1)})`);
    }
    // Die Figur auf der Linie zur Maschine, in der Lücke der ersten Reihe, wird auch von der zweiten Reihe verschont (gemeinsame Lücke): kein Treffer in der ersten Serie
    const treffer = liste.slice(0, f.takt * f.zahl).some((e) => e.herzen[0] < 9);
    assert.ok(!treffer, NAMEN[k] + ": die Figur in der gemeinsamen Lücke bleibt in der ersten Serie unverletzt");
  }
});

test("Wenn Netz, Begleitung oder Kreuznetz entstehen und Figuren (auch zwei) in der Nähe der Maschine oder in der Reihe stehen, dann entsteht kein Ball in ihrer Nähe (keine Treffer ohne Vorwarnung)", () => {
  const nah = SPIELER_RADIUS + T.geschossRadius + 0.5;
  for (const k of FRUEH) {
    for (const f of netzIn(k)) {
      for (const [dx, dy] of [[0, 1.2], [0, 2.4], [1.0, 0], [0.6, 3]]) {
        const z0 = kampf(2, 9);
        const m = boss(z0);
        const spieler = [{ ...z0.spieler[0], x: m.x - 4, y: m.y }, { ...z0.spieler[1], x: m.x + dx, y: m.y + dy }];
        let s = { ...stehenPhase(z0, k, { abklingzeit: 1, rufIn: 99999, folgeNr: T.phasen[NAMEN[k]].folge.indexOf(f), angriffe: 0, serien: 0 }), spieler };
        for (let n = 0; n < f.takt * 3 + 5; n++) {
          const v = s;
          s = Kern.tick(s, [{}, {}]);
          s = { ...s, spieler: s.spieler.map((p, i) => ({ ...p, x: spieler[i].x, y: spieler[i].y })), gegner: s.gegner.map((g) => ({ ...g, x: m.x, y: m.y })) };
          for (const b of neueGeschosse(v, s)) for (const fig of s.spieler) assert.ok(Math.hypot(b.x - fig.x, b.y - fig.y) >= nah - Math.hypot(b.vx, b.vy) - 1e-9, `${NAMEN[k]} ${b.muster}: Ball bei (${b.x.toFixed(2)}, ${b.y.toFixed(2)}) entsteht nah an der Figur`);
          assert.deepEqual(s.spieler.map((p) => p.herzen), [9, 9].map((h, i) => s.spieler[i].herzen), "unverändert");
        }
      }
    }
  }
});
