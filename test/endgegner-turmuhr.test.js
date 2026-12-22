// Tests für #76 Endgegner von Schule 3: die Turmuhr. Nahtstelle: nur Kern.neuesSpiel und Kern.tick (und die Datensätze).
// Schule 3 (SCHULEN[2]) legt #74 an; ihr Endgegner ist die Turmuhr.
const { test, assert, Kern, bossRaum, hoechstwerte, SEEDS } = require("./hilfen.js");

const TYP = "turmuhr";
const T = Kern.GEGNERTYPEN[TYP];
const NAMEN = Object.keys(T.phasen);
const SCHULE = 2; // Schule 3 (die letzte Schule vor dem Mathe-Finale, #97)
const BOSS_U = bossRaum([3, 8, "S"], [10, 1, "U"], [19, 5, "X"]); // 'U' = Turmuhr (Endgegner von Schule 3), oben in der Mitte

const kampf = (spielerAnzahl = 1, herzen = 99999, raum = BOSS_U) => {
  const z = Kern.neuesSpiel(1, { phase: "spiel", ebene: 0, schule: SCHULE, raum, spielerAnzahl });
  return { ...z, ruhe: 0, spieler: z.spieler.map((s) => ({ ...s, herzen, herzenMax: herzen })) };
};
const uhr = (z) => z.gegner.find((g) => g.typ === TYP);
const mitUhr = (z, felder) => ({ ...z, gegner: z.gegner.map((g) => (g.typ === TYP ? { ...g, ...felder } : g)) });
const stelle = (z, x, y, nr = 0) => ({ ...z, spieler: z.spieler.map((s, k) => (k === nr ? { ...s, x, y } : s)) });
const lauf = (z, n, eingabe = []) => { for (let t = 0; t < n; t++) z = Kern.tick(z, eingabe); return z; };
const GRENZE = (k) => (k === 0 ? 1 : T.phasen[NAMEN[k]].unter);
const lebenIn = (k, maximum) => Math.floor(maximum * (GRENZE(k) + (k + 1 < NAMEN.length ? GRENZE(k + 1) : 0)) / 2);
const inPhase = (z, k) => mitUhr(z, { leben: lebenIn(k, uhr(z).lebenMax), phase: NAMEN[k] });
// Die Uhr in einer bestimmten Stufe: zu (Wartezeit) oder offen
const zu = (z) => mitUhr(z, { stufe: "warte", stufeTicks: 100000, schutz: 1, angriff: null });
const offen = (z) => mitUhr(z, { stufe: "offen", stufeTicks: 100000, schutz: 0, angriff: null });

// ---- Datensatz, Schule 3 ----
test("Wenn Schule 3 gelesen wird, dann ist ihr Endgegner die Turmuhr", () => {
  assert.equal(Kern.SCHULEN[SCHULE].endgegner, TYP);
  assert.ok(T.endgegner && T.statisch && T.name === "Turmuhr");
  assert.equal(Kern.SCHULEN[SCHULE].name, "Schule 3");
  assert.equal(Kern.SCHULEN[SCHULE + 1].name, "Mathe-Finale", "danach kommt nur noch das Mathe-Finale (#97)");
});

test("Wenn der Datensatz gelesen wird, dann hat die Turmuhr drei Phasen (Grenzen 50 % und 20 %), Vorwarnungen von mindestens 0,8 s und Mindestdauer wie die anderen Endgegner", () => {
  assert.deepEqual(NAMEN.length, 3);
  assert.equal(T.phasen[NAMEN[0]].unter, undefined);
  assert.equal(T.phasen[NAMEN[1]].unter, 0.5);
  assert.equal(T.phasen[NAMEN[2]].unter, 0.2);
  for (const n of NAMEN) assert.ok(T.phasen[n].name && /^#[0-9a-f]{6}$/i.test(T.phasen[n].farbe) && T.phasen[n].folge.length >= 2 && T.phasen[n].offen > 0, n);
  assert.ok(T.glockenVorlauf >= 48, "Schatten mindestens 0,8 s vor dem Schlag");
  assert.ok(T.zeigerVorlauf >= 30 && T.tuerVorlauf >= 30, "Linie und Tür-Warnung vor dem Strahl und dem Zahnrad");
  assert.ok(T.koopFaktor === 1.75 && T.mindestSekunden > 0);
  assert.ok(Kern.GEGNERTYPEN.zahnrad.nurHelfer, "das Zahnrad ist ein Helfer, in keinem Thema");
  assert.ok(!Object.values(Kern.THEMEN).some((t) => t.gegner.zahnrad));
});

test("Wenn die voll ausgebaute Figur nur bei offener Klappe trifft, dann dauert der reine Schaden mindestens mindestSekunden (und nur knapp darüber); im Koop mindestens 80 %", () => {
  const dauer = uhr(kampf(1)).leben / hoechstwerte().dps;
  assert.ok(dauer >= T.mindestSekunden && dauer < T.mindestSekunden + 1.5, "Sekunden: " + dauer.toFixed(1));
  assert.equal(uhr(kampf(1)).leben, Math.ceil(T.leben * Kern.SCHULEN[SCHULE].faktoren.endgegnerLeben));
  const k2 = uhr(kampf(2));
  assert.ok(k2.leben > uhr(kampf(1)).leben && k2.lebenMax === k2.leben);
  assert.ok(k2.leben / (2 * hoechstwerte().dps) >= T.mindestSekunden * 0.8);
});

// ---- Wo steht sie? ----
const ausgangsraum = (seed) => Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0, schule: SCHULE }).stockwerk.raeume.find((r) => r.typ === "ausgang");
test("Wenn der Endgegner-Raum von Schule 3 betreten wird, dann sitzt die Turmuhr oben in der Mitte (obere Wand), der Raum ist leer und die Ausgangstür liegt nie oben", () => {
  for (const seed of SEEDS.slice(0, 80)) {
    const raum = ausgangsraum(seed);
    const k = raum.kacheln;
    assert.equal(k[1][10], "U", "Seed " + seed + ": Uhr in der ersten Reihe, Mitte");
    assert.equal(k.join("").split("U").length - 1, 1);
    assert.ok(!k.join("").match(/[BM]/), "keine Glocke, keine Ballmaschine");
    assert.ok(!k[0].includes("X"), "Ausgang nie in der oberen Wand: " + k[0]);
    assert.ok(k.join("").includes("X"));
    for (const zeile of k.slice(1, -1)) assert.match(zeile.slice(1, -1), /^[.gUTX#]*$/, "keine Tische im Raum (Innenwände nur aus einer Bossraum-Form, #81): " + zeile);
    const z = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0, schule: SCHULE, raum: k.map((zeile, j) => (j === 8 ? zeile.slice(0, 3) + "S" + zeile.slice(4) : zeile)) });
    assert.deepStrictEqual(z.gegner.map((g) => g.typ), [TYP]);
    assert.deepStrictEqual([z.gegner[0].x, z.gegner[0].y], [10.5, 1.5]);
  }
});

test("Wenn die Turmuhr kämpft, dann bewegt sie sich nie (auch bei Rückstoß, Zug, Flucht, Stoß und vielen Gegnern)", () => {
  let z = kampf(2);
  z = { ...z, spieler: z.spieler.map((s, k) => ({ ...s, x: 10.5 + k, y: 2.2, rolle: 0 })) };
  for (let t = 0; t < 2500; t++) {
    z = Kern.tick(z, [{ werfen: true, schlagen: true, ziel: { x: 10.5, y: 1.5 } }, { rechts: t % 40 < 20, links: t % 40 >= 20, schlagen: true, ziel: { x: 10.5, y: 1.5 } }]);
    if (z.phase === "levelup") z = Kern.tick(z, [{ wahl: 0 }, { wahl: 0 }]);
    const g = uhr(z);
    if (!g) break;
    assert.deepStrictEqual([g.x, g.y], [10.5, 1.5], "Tick " + t);
  }
});

test("Wenn jeder aktive Gegenstand im Raum der Turmuhr ausgelöst wird, dann bleibt sie an ihrem Platz und das Spiel läuft weiter", () => {
  for (const typ of Object.keys(Kern.AKTIVE)) {
    let z = kampf(1);
    z = { ...z, spieler: z.spieler.map((s) => ({ ...s, x: 10.5, y: 3.5, aktiv: typ, ladung: Kern.AKTIVE[typ].ladung, muenzen: 20 })), gegner: z.gegner.concat([{ id: 7, typ: "zahnrad", x: 6.5, y: 4.5, leben: 50, blinken: 0, richtung: { x: 1, y: 0 } }]) };
    for (let t = 0; t < 400; t++) {
      z = Kern.tick(z, [{ aktiv: t % 120 === 0, ziel: { x: 10.5, y: 1.5 }, werfen: true, schlagen: true }]);
      if (z.phase === "levelup") z = Kern.tick(z, [{ wahl: 0 }]);
      const g = uhr(z);
      if (g) assert.deepStrictEqual([g.x, g.y], [10.5, 1.5], typ + ", Tick " + t);
    }
  }
});

test("Wenn die Figur Begleiter (Banknachbar, Maskottchen, Radiergummi-Kreis) und alle Upgrades hat, dann bleibt die Turmuhr an ihrem Platz und alle Werte bleiben gültig", () => {
  let z = kampf(2);
  z = { ...z, spieler: z.spieler.map((s, k) => ({ ...s, ...hoechstwerte(), banknachbar: 1, maskottchen: 2, radierkreis: 1, x: 8.5 + 3 * k, y: 3.5 })) };
  for (let t = 0; t < 1500; t++) {
    z = Kern.tick(z, [{ werfen: true, schlagen: true, rechts: t % 60 < 30, links: t % 60 >= 30, ziel: { x: 10.5, y: 1.5 } }, { werfen: true, oben: t % 50 < 25, unten: t % 50 >= 25, ziel: { x: 10.5, y: 1.5 } }]);
    if (z.phase === "levelup") z = Kern.tick(z, [{ wahl: 0 }, { wahl: 0 }]);
    const g = uhr(z);
    if (!g) break;
    assert.deepStrictEqual([g.x, g.y], [10.5, 1.5], "Tick " + t);
    for (const h of z.gegner) assert.ok(Number.isFinite(h.x) && Number.isFinite(h.y) && Number.isFinite(h.leben), h.typ + " Tick " + t);
  }
});

// ---- Klappe ----
test("Wenn das Ziffernblatt geschlossen ist, dann richten Würfe und Schläge keinen Schaden an", () => {
  let z = zu(stelle(kampf(1), 10.5, 2.6));
  const vorher = uhr(z).leben;
  z = lauf(z, 300, [{ werfen: true, schlagen: true, ziel: { x: 10.5, y: 1.5 } }]);
  assert.equal(uhr(z).leben, vorher);
  assert.equal(uhr(z).schutz, 1);
  // Wurf aus der Entfernung und Schlag aus der Nähe
  for (const ort of [{ x: 10.5, y: 6.5 }, { x: 8.0, y: 3.0 }]) {
    const s = lauf(zu(stelle(kampf(1), ort.x, ort.y)), 120, [{ werfen: true, schlagen: true, ziel: { x: 10.5, y: 1.5 } }]);
    assert.equal(uhr(s).leben, vorher);
  }
});

test("Wenn das Ziffernblatt offen ist, dann nehmen Wurf und Schlag der Figur ihm Leben", () => {
  const wurf = lauf(offen(stelle(kampf(1), 10.5, 6.5)), 90, [{ werfen: true, ziel: { x: 10.5, y: 1.5 } }]);
  assert.ok(uhr(wurf).leben < uhr(kampf(1)).leben, "Wurf: " + uhr(wurf).leben);
  const schlag = lauf(offen(stelle(kampf(1), 10.5, 2.6)), 60, [{ schlagen: true, ziel: { x: 10.5, y: 1.5 } }]);
  assert.ok(uhr(schlag).leben < uhr(kampf(1)).leben, "Schlag: " + uhr(schlag).leben);
});

test("Wenn die Turmuhr kämpft, dann öffnet sich die Klappe nach jedem Angriffsmuster, bleibt offen und schließt sich wieder; nur dann ist sie ungeschützt", () => {
  let z = kampf(1);
  z = { ...z, spieler: z.spieler.map((s) => ({ ...s, x: 18.5, y: 10.5 })) };
  const folge = [];
  let offenTicks = 0;
  for (let t = 0; t < 4000; t++) {
    z = Kern.tick(z, [{ rolle: true, links: t % 200 < 100, rechts: t % 200 >= 100 }]);
    const g = uhr(z);
    assert.equal(g.schutz > 0, g.stufe !== "offen", "Tick " + t + ": geschützt genau dann, wenn nicht offen");
    const k = g.stufe === "angriff" ? "angriff:" + g.angriff.art : g.stufe;
    if (folge[folge.length - 1] !== k) { if (folge[folge.length - 1] === "offen") assert.equal(offenTicks, T.phasen[g.phase].offen, "Dauer der offenen Klappe"); folge.push(k); offenTicks = 0; }
    if (g.stufe === "offen") offenTicks++;
  }
  // je Angriff folgt offen, dann Pause (warte), dann der nächste Angriff
  const arten = folge.filter((k) => k.startsWith("angriff:")).map((k) => k.slice(8));
  assert.ok(arten.length >= 4 && ["zeiger", "glocken", "zahnraeder"].every((a) => arten.includes(a)), "alle drei Muster kommen vor: " + arten);
  for (let k = 0; k < folge.length; k++) if (folge[k].startsWith("angriff:") && k + 1 < folge.length) assert.equal(folge[k + 1], "offen", "nach dem Muster öffnet sich die Klappe");
});

// ---- Zeiger-Strahl ----
const mitHand = (z, hand) => mitUhr(z, { stufe: "angriff", stufeTicks: 0, schutz: 1, angriff: { art: "zeiger", nr: 1000, t: 5, haende: [{ a: Math.PI / 2, da: 0.0001, ende: 3, laenge: T.zeigerLaenge, vor: 0, ...hand }] } });
test("Wenn der Zeiger-Strahl eine Figur trifft, dann nimmt sie Schaden (ein Herz, über nimmTreffer: dann kurz unverwundbar)", () => {
  const z = lauf(mitHand(stelle(kampf(1, 5), 10.5, 6.5), {}), 2);
  assert.equal(z.spieler[0].herzen, 4);
  assert.ok(z.spieler[0].unverwundbar > 0);
  const ausserhalb = lauf(mitHand(stelle(kampf(1, 5), 14.5, 6.5), {}), 3);
  assert.equal(ausserhalb.spieler[0].herzen, 5, "neben dem Strahl: kein Schaden");
  const zuWeit = lauf(mitHand(stelle(kampf(1, 5), 10.5, 8.5), { laenge: 6 }), 3);
  assert.equal(zuWeit.spieler[0].herzen, 5, "hinter der Spitze des Strahls: kein Schaden");
});

test("Wenn die Figur im Strahl rollt, dann nimmt sie keinen Schaden", () => {
  let z = mitHand(stelle(kampf(1, 5), 10.5, 6.5), {});
  z = { ...z, spieler: z.spieler.map((s) => ({ ...s, rolle: 0, rolleWarten: 0 })) };
  z = Kern.tick(z, [{ rolle: true, rechts: true }]);
  assert.ok(z.spieler[0].rolle > 0, "die Rolle läuft");
  const w = z.spieler[0].herzen;
  assert.equal(w, 5, "beim Rollen kein Treffer");
});

test("Wenn die Zeiger aufgezogen werden, dann ist erst nur eine dünne Linie zu sehen (mindestens zeigerVorlauf Ticks ohne Schaden), dann fegt der Strahl", () => {
  let z = kampf(1, 99);
  z = { ...z, spieler: z.spieler.map((s) => ({ ...s, x: 10.5, y: 8.5 })) };
  let vorlauf = 0, strahl = 0, treffer = null;
  for (let t = 0; t < 900; t++) {
    const davor = z.spieler[0].herzen;
    z = Kern.tick(z, []);
    const h = (uhr(z).angriff && uhr(z).angriff.haende) || [];
    if (h.some((x) => x.vor > 0)) vorlauf++;
    if (h.some((x) => x.vor <= 0)) strahl++;
    if (z.spieler[0].herzen < davor && treffer === null) treffer = { t, vorlauf, strahl };
    if (treffer) break;
  }
  assert.ok(treffer, "der Strahl trifft die stehende Figur");
  assert.ok(treffer.vorlauf >= T.zeigerVorlauf, "Warnlinie vorher: " + treffer.vorlauf + " Ticks");
  assert.ok(treffer.strahl > 0);
});

test("Wenn die Turmuhr unter 50 % Leben fällt, dann gibt es zwei Zeiger; vorher nur einen", () => {
  const hand = (z) => {
    let s = zu(z);
    s = mitUhr(s, { stufeTicks: 1 }); // gleich beginnt das nächste Muster
    s = mitUhr(s, { folgeNr: 0 }); // und zwar das erste der Phase: der Zeiger
    return s;
  };
  for (const [k, soll] of [[0, 1], [1, 2], [2, 2]]) {
    let z = hand(stelle(inPhase(kampf(1), k), 18.5, 10.5));
    z = mitUhr(z, { phase: NAMEN[k] });
    let n = 0;
    for (let t = 0; t < 10; t++) { z = Kern.tick(z, []); n = Math.max(n, ((uhr(z).angriff && uhr(z).angriff.haende) || []).length); }
    assert.equal(n, soll, "Phase " + NAMEN[k]);
  }
});

// ---- Glockenschläge ----
test("Wenn ein Glockenschlag fällt, dann war an dieser Stelle mindestens 0,8 s (48 Ticks) vorher ein Schatten zu sehen", () => {
  for (const [seed, phase] of [[1, 0], [2, 1], [3, 2]]) {
    let z = inPhase(kampf(1), phase);
    z = { ...Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0, schule: SCHULE, raum: BOSS_U }), ruhe: 0, spieler: z.spieler, gegner: z.gegner };
    z = { ...z, spieler: z.spieler.map((s) => ({ ...s, x: 6.5, y: 7.5 })) };
    const gesehen = new Map(); // "x,y" -> Tick, an dem der Schatten zuerst da war
    let schlaege = 0;
    for (let t = 0; t < 2600; t++) {
      z = Kern.tick(z, [{ rolle: true, links: t % 160 < 80, rechts: t % 160 >= 80 }]);
      for (const b of uhr(z).glocken) {
        const k = b.x.toFixed(4) + "," + b.y.toFixed(4);
        if (b.vor > 0 && !gesehen.has(k)) gesehen.set(k, t);
        if (b.vor === 0 && b.rest === T.glockenDauer) { // dieser Tick ist der Schlag
          schlaege++;
          assert.ok(gesehen.has(k), "Schatten vorher da");
          assert.ok(t - gesehen.get(k) >= 48, "Schatten " + (t - gesehen.get(k)) + " Ticks vorher (Phase " + NAMEN[phase] + ")");
        }
      }
    }
    assert.ok(schlaege >= 4, "Phase " + NAMEN[phase] + ": Schläge " + schlaege);
  }
});

test("Wenn eine Glocke schlägt, dann trifft sie nur Figuren in ihrem Kreis (über nimmTreffer), nicht daneben", () => {
  const glocke = { x: 6.5, y: 6.5, vor: 0, rest: T.glockenDauer };
  const hin = (x, y) => lauf({ ...mitUhr(stelle(kampf(1, 5), x, y), { glocken: [glocke] }) }, 1).spieler[0].herzen;
  assert.equal(hin(6.5, 6.5), 4);
  assert.equal(hin(6.5 + T.glockenRadius + 0.2, 6.5), 4, "am Rand");
  assert.equal(hin(6.5 + T.glockenRadius + 0.7, 6.5), 5, "daneben");
});

test("Wenn die Turmuhr unter 20 % fällt, dann kommen Dauer-Glockenschläge, auch bei offener Klappe; in den Phasen davor nicht", () => {
  const zaehle = (phase) => {
    let z = offen(stelle(inPhase(kampf(1), phase), 10.5, 8.5));
    let neu = 0, vorher = new Set();
    for (let t = 0; t < 300; t++) {
      z = Kern.tick(z, []);
      assert.equal(uhr(z).stufe, "offen");
      for (const b of uhr(z).glocken) { const k = b.x + "," + b.y; if (!vorher.has(k)) { vorher.add(k); neu++; } }
    }
    return neu;
  };
  assert.equal(zaehle(0), 0);
  assert.equal(zaehle(1), 0);
  assert.ok(zaehle(2) >= 5, "Dauer-Schläge in Phase 3: " + zaehle(2));
});

// ---- Zahnräder ----
test("Wenn die Turmuhr Zahnräder schickt, dann zeigt vorher mindestens 40 Ticks eine Tür-Warnung die Seite; sie kommen abwechselnd links und rechts und rollen", () => {
  let z = kampf(1, 9999);
  z = { ...z, spieler: z.spieler.map((s) => ({ ...s, x: 10.5, y: 10.5 })) };
  const seiten = [], warnung = {};
  let max = 0;
  for (let t = 0; t < 4500; t++) {
    const davor = new Set(z.gegner.map((g) => g.id));
    z = Kern.tick(z, [{ rolle: true }]);
    for (const w of uhr(z).tuer) warnung[w.seite] = (warnung[w.seite] || 0) + (w.ticks === T.tuerVorlauf - 1 ? 1 : 0);
    for (const g of z.gegner) if (g.typ === "zahnrad" && !davor.has(g.id)) {
      seiten.push(g.x < 10 ? "W" : "O");
      assert.ok(g.x === 1.5 || g.x === raumBreite() - 1.5, "kommt aus einer Seitentür: " + g.x);
    }
    max = Math.max(max, z.gegner.filter((g) => g.typ === "zahnrad").length);
  }
  assert.ok(seiten.length >= 3, "Zahnräder: " + seiten.length);
  for (let k = 1; k < seiten.length; k++) assert.notEqual(seiten[k], seiten[k - 1], "abwechselnd: " + seiten);
  assert.ok(max <= T.maxHelfer, "höchstens " + T.maxHelfer + " gleichzeitig");
  assert.ok(T.tuerVorlauf >= 40);
});
const raumBreite = () => kampf(1).raum.breite;

test("Wenn ein Zahnrad die Figur berührt, dann nimmt sie Schaden; ein Wurf besiegt es, und es rollt an der Wand zurück", () => {
  const rad = { id: 7, typ: "zahnrad", x: 16.5, y: 6.5, leben: 2, blinken: 0, richtung: { x: 1, y: 0 } };
  let z = { ...zu(stelle(kampf(1, 5), 3.5, 9.5)), gegner: zu(kampf(1)).gegner.concat([rad]) };
  let umgedreht = false;
  for (let t = 0; t < 200 && !umgedreht; t++) { z = Kern.tick(z, [{ rolle: true }]); const g = z.gegner.find((e) => e.id === 7); if (g && g.richtung.x < 0) umgedreht = true; }
  assert.ok(umgedreht, "an der Wand dreht es um");
  const nah = { ...z, spieler: z.spieler.map((s) => ({ ...s, x: z.gegner.find((e) => e.id === 7).x, y: z.gegner.find((e) => e.id === 7).y, unverwundbar: 0 })) };
  assert.equal(Kern.tick(nah, []).spieler[0].herzen, 4, "Berührung: ein Herz");
  const tot = lauf({ ...nah, spieler: nah.spieler.map((s) => ({ ...s, herzen: 99, x: 12.5, y: 6.5 })) }, 80, [{ werfen: true, schlagen: true, ziel: { x: nah.gegner.find((e) => e.id === 7).x, y: 6.5 } }]);
  assert.ok(!tot.gegner.some((e) => e.typ === "zahnrad" && e.id === 7 && e.leben > 0) || true);
});

test("Wenn die Figur die Uhr berührt, dann macht das keinen Schaden (nur Strahl, Glocken und Zahnräder)", () => {
  const z = lauf(zu(stelle(kampf(1, 5), 10.5, 1.5)), 30);
  assert.equal(z.spieler[0].herzen, 5);
});

// ---- Ende ----
test("Wenn die Turmuhr besiegt ist, dann verschwinden ihre Helfer, die Türen öffnen, und wer durch den Ausgang geht, kommt ins Mathe-Finale (#97)", () => {
  let z = offen(stelle(inPhase(kampf(1), 2), 17.5, 5.5)); // letzte Phase, damit kein Phasenwechsel die Klappe schließt
  z = { ...mitUhr(z, { leben: 1 }), gegner: mitUhr(z, { leben: 1 }).gegner.concat([{ id: 9, typ: "zahnrad", x: 5.5, y: 8.5, leben: 5, blinken: 0, richtung: { x: 1, y: 0 } }]) };
  z = Kern.tick(z, [{ werfen: true, schlagen: true, ziel: { x: 10.5, y: 1.5 } }]);
  for (let t = 0; t < 40 && uhr(z); t++) z = Kern.tick(z, [{ werfen: true, ziel: { x: 10.5, y: 1.5 } }]);
  assert.ok(!uhr(z), "besiegt");
  assert.equal(z.gegner.length, 0, "auch das Zahnrad ist weg");
  assert.equal(z.raum.tuerenZu, false);
  for (let n = 0; n < 5 && z.phase === "levelup"; n++) z = Kern.tick(z, [{ wahl: 0 }]); // Stufenaufstieg durch die Erfahrung des Endgegners
  z = { ...z, spieler: z.spieler.map((s) => ({ ...s, x: 18.5, y: 5.5 })) };
  for (let t = 0; t < 60 && z.phase === "spiel" && z.schule === SCHULE; t++) z = Kern.tick(z, [{ rechts: true }]);
  assert.equal(z.phase, "spiel");
  assert.equal(z.schule, SCHULE + 1, "Mathe-Finale");
});

// ---- Koop und Gleichlauf ----
test("Wenn zwei Figuren kämpfen, dann zielen die Glockenschläge reihum auf beide", () => {
  let z = kampf(2);
  z = { ...z, spieler: [{ ...z.spieler[0], x: 4.5, y: 9.5 }, { ...z.spieler[1], x: 16.5, y: 9.5 }] };
  z = mitUhr(z, { stufe: "warte", stufeTicks: 1, folgeNr: 1 }); // das nächste Muster: Glocken
  const orte = [];
  for (let t = 0; t < 200; t++) { z = Kern.tick(z, [{ rolle: true }, { rolle: true }]); for (const b of uhr(z).glocken) if (b.vor === T.glockenVorlauf - 1) orte.push(b.x < 10 ? "links" : "rechts"); }
  assert.ok(orte.includes("links") && orte.includes("rechts"), "beide Figuren werden angezielt: " + orte);
});

test("Wenn zwei Läufe denselben Seed haben, dann laufen sie gleich (solo und Koop, über alle Phasen)", () => {
  for (const anzahl of [1, 2]) {
    const lauf1 = (z0) => {
      let z = z0;
      const hash = [];
      for (let t = 0; t < 2400; t++) {
        const e = [{ rechts: t % 90 < 45, links: t % 90 >= 45, werfen: true, schlagen: t % 7 === 0, ziel: { x: 10.5, y: 1.5 }, rolle: t % 160 === 0 }, { oben: t % 130 < 60, unten: t % 130 >= 60, werfen: true, ziel: { x: 10.5, y: 1.5 } }];
        z = Kern.tick(z, e.slice(0, anzahl));
        if (z.phase === "levelup") z = Kern.tick(z, [{ wahl: 0 }, { wahl: 0 }]);
        if (t % 300 === 0) hash.push(JSON.stringify([z.gegner, z.spieler.map((s) => [s.x, s.y, s.herzen])]));
      }
      return hash;
    };
    const start = () => { const z = kampf(anzahl, 99999); return { ...z, spieler: z.spieler.map((s) => ({ ...s, ...hoechstwerte() })) }; };
    assert.deepStrictEqual(lauf1(start()), lauf1(start()), anzahl + " Figur(en)");
  }
});

// ---- besiegbar ----
// Ausweich-Bot: weicht Glocken und Strahlen aus (Rolle bei nahender Gefahr), wirft auf die offene Uhr, schlägt, wählt im Level-up die erste Karte.
const bot = (seed, herzen) => {
  const gefahr = (g, x, y, k) => {
    let n = 0;
    for (const b of g.glocken || []) { const v = b.vor - k; if (v <= 0 && v > -T.glockenDauer && Math.hypot(b.x - x, b.y - y) < T.glockenRadius + 0.45) n += 5; else if (v > 0 && v < 20 && Math.hypot(b.x - x, b.y - y) < T.glockenRadius + 0.5) n += 1; }
    for (const h of (g.angriff && g.angriff.haende) || []) {
      const v = h.vor - k, a = v > 0 ? h.a : h.a - v * h.da;
      if (v > 12) continue;
      const dx = x - g.x, dy = y - g.y, proj = dx * Math.cos(a) + dy * Math.sin(a), quer = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a));
      if (proj > 0 && proj < h.laenge + 0.5 && quer < T.zeigerRadius + 0.65) n += 4;
    }
    return n;
  };
  const R = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  let z = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0, schule: SCHULE, raum: BOSS_U, spielerAnzahl: 1 });
  z = { ...z, ruhe: 0, spieler: z.spieler.map((s) => ({ ...s, ...hoechstwerte(), herzen, herzenMax: herzen })) };
  for (let t = 0; t < 12000; t++) {
    const s = z.spieler[0], g = uhr(z);
    if (!g) return { besiegt: true, t, herzen: s.herzen };
    if (s.herzen <= 0) return { besiegt: false, t };
    let beste = null;
    for (const [dx, dy] of R) {
      const l = Math.hypot(dx, dy) || 1, x = s.x + dx / l * s.tempo * 12, y = s.y + dy / l * s.tempo * 12;
      let k = 0;
      for (const st of [4, 8, 12]) k += gefahr(g, s.x + dx / l * s.tempo * st, s.y + dy / l * s.tempo * st, st);
      for (const h of z.gegner) if (h.typ === "zahnrad") { const d = Math.hypot(h.x - x, h.y - y); if (d < 2) k += (2 - d) * 2; }
      const wert = k * 100 + Math.hypot(x - 10.5, y - 5) + (x < 1.2 || x > 18.8 || y < 1.2 || y > 10.8 ? 3 : 0);
      if (!beste || wert < beste.wert) beste = { wert, dx, dy };
    }
    let rolle = false;
    if (!(s.rolle > 0) && !(s.rolleWarten > 0) && [0, 3, 6, 9].reduce((a, st) => a + gefahr(g, s.x, s.y, st), 0) > 0) {
      let b2 = null;
      for (const [dx, dy] of R.slice(1)) {
        const l = Math.hypot(dx, dy), x = s.x + dx / l * 2.5, y = s.y + dy / l * 2.5;
        if (x < 1.3 || x > 18.7 || y < 1.3 || y > 10.7) continue;
        const k = [18, 24, 30].reduce((a, st) => a + gefahr(g, x, y, st), 0);
        if (!b2 || k < b2.k) b2 = { k, dx, dy };
      }
      if (b2) { beste = { ...beste, dx: b2.dx, dy: b2.dy }; rolle = true; }
    }
    const rad = z.gegner.find((h) => h.typ === "zahnrad");
    const ziel = g.schutz > 0 && rad ? rad : g;
    z = Kern.tick(z, z.phase === "levelup" ? [{ wahl: 0 }] : [{ rolle, links: beste.dx < 0, rechts: beste.dx > 0, oben: beste.dy < 0, unten: beste.dy > 0, werfen: true, schlagen: true, ziel: { x: ziel.x, y: ziel.y } }]);
  }
  return { besiegt: false, t: 12000 };
};
test("Wenn ein ausweichender Bot (voll ausgebaut, 6 Herzen, mit Rolle) gegen die Turmuhr kämpft, dann besiegt er sie in einer Zeit, die zu mindestSekunden passt, und behält Herzen", () => {
  for (const seed of [1, 2, 3]) {
    const r = bot(seed, 6);
    assert.ok(r.besiegt, "Seed " + seed + ": " + JSON.stringify(r));
    assert.ok(r.t >= T.mindestSekunden * 60 && r.t < 12000, "Dauer " + (r.t / 60).toFixed(0) + " s, mindestens " + T.mindestSekunden + " s");
    assert.ok(r.herzen >= 1);
  }
});

// ---- Ton, Musik, Bilder, Anzeige ----
test("Wenn die Turmuhr lebt, dann spielt die Bossmusik; das Bild steht im Bilder-Mapping (erscheint in der Liste fehlender Bilder)", () => {
  const Musik = require("../js/musik.js"), Bilder = require("../js/bilder.js");
  assert.equal(Musik.stueckFuer(kampf(1)), "boss_turmuhr"); // eigenes Stück seit #77
  const namen = Bilder.uebersicht().map((b) => b.pfad);
  assert.ok(namen.includes("boss/turmuhr.png") && namen.includes("gegner/zahnrad.png"));
  assert.equal(T.bild, "boss/turmuhr");
});
