// Tests für den Spielkern (tueren-erfahrung). Nahtstelle: nur Kern.neuesSpiel und Kern.tick. Gemeinsame Helfer: test/hilfen.js
const { test, assert, Kern, RECHTS, nahe, ticks, TESTRAUM, spiel, IM_SPIEL, ragtIn, lauf, auf, SCHADENRAUM, mitZehnLeben, RAUM_LEER, RAUM_ENDE, stockwerk, etage, bis, LINKS, besiege, nachRechts, festeKachel, senkrecht, wechselt, besiegeHeft, inWahlphase, WAHL, gegnerDa, SAAL, mit, SPITZER } = require("./hilfen.js");

const RAUM_HEFT = [
  "##########",
  "#.....v..#", // ein Gegner
  "T........T", // Türen links und rechts bei (0, 2) und (9, 2)
  "#........#",
  "##########",
];
const HEFT_ZUERST = [
  "##########",
  "#.S...v..#", // Gegner schon im Startraum
  "#........T",
  "#........#",
  "##########",
];
const IM_RAUM = (nr) => (z) => z.stockwerk.aktuell === nr;
test("Wenn der Spieler einen Raum mit lebenden Gegnern betritt, dann sind die Türen geschlossen", () => {
  const z = nachRechts(etage(RAUM_LEER, RAUM_HEFT));
  assert.equal(z.stockwerk.aktuell, 1);
  assert.equal(z.gegner.length, 1);
  assert.equal(z.raum.tuerenZu, true);
});

test("Wenn die Türen geschlossen sind, dann kommt der Spieler nicht zurück durch die Tür", () => {
  const z = ticks(nachRechts(etage(RAUM_LEER, RAUM_HEFT)), LINKS, 200);
  assert.equal(z.stockwerk.aktuell, 1);
  assert.ok(z.spieler[0].x >= 1.3, `x = ${z.spieler[0].x}`);
});

test("Wenn der Startraum Gegner hat, dann sind seine Türen von Anfang an geschlossen", () => {
  const z = etage(HEFT_ZUERST, RAUM_LEER);
  assert.equal(z.raum.tuerenZu, true);
  const spaeter = ticks(z, RECHTS, 200);
  assert.equal(spaeter.stockwerk.aktuell, 0);
});

test("Wenn ein Einzelraum ohne Türen übergeben wird, dann gibt es ein Stockwerk aus genau diesem Raum", () => {
  const z = spiel(TESTRAUM);
  assert.equal(z.stockwerk.raeume.length, 1);
  assert.equal(z.stockwerk.aktuell, 0);
  assert.equal(z.raum.tuerenZu, false);
});

test("Wenn der letzte Gegner eines Raums besiegt ist, dann sind die Türen offen", () => {
  let z = nachRechts(etage(RAUM_LEER, RAUM_HEFT));
  assert.equal(z.raum.tuerenZu, true);
  z = besiege(z);
  assert.equal(z.gegner.length, 0);
  assert.equal(z.raum.tuerenZu, false);
});

const UNTEN_TASTE = [{ unten: true }];
const OBEN_TASTE = [{ oben: true }];
test("Wenn der Spieler durch die rechte Tür geht, dann ist er im rechten Nachbarraum an dessen linker Tür", () => {
  const z = nachRechts(etage(RAUM_LEER, RAUM_ENDE));
  assert.equal(z.stockwerk.aktuell, 1);
  assert.deepEqual(z.raum.kacheln, RAUM_ENDE);
  assert.equal(z.spieler[0].x, 1.5); // eine Kachel hinter der linken Tür (0, 2)
  assert.equal(z.spieler[0].y, 2.5);
});

test("Wenn der Spieler durch die linke Tür zurückgeht, dann ist er im linken Nachbarraum an dessen rechter Tür", () => {
  const z = wechselt(LINKS)(nachRechts(etage(RAUM_LEER, RAUM_ENDE)));
  assert.equal(z.stockwerk.aktuell, 0);
  assert.deepEqual(z.raum.kacheln, RAUM_LEER);
  assert.equal(z.spieler[0].x, 8.5); // eine Kachel vor der rechten Tür (9, 2)
  assert.equal(z.spieler[0].y, 2.5);
});

test("Wenn der Spieler durch die untere Tür geht, dann ist er im unteren Nachbarraum an dessen oberer Tür", () => {
  const z = wechselt(UNTEN_TASTE)(senkrecht());
  assert.equal(z.stockwerk.aktuell, 1);
  assert.equal(z.spieler[0].x, 4.5);
  assert.equal(z.spieler[0].y, 1.5);
});

test("Wenn der Spieler durch die obere Tür zurückgeht, dann ist er im oberen Nachbarraum an dessen unterer Tür", () => {
  const z = wechselt(OBEN_TASTE)(wechselt(UNTEN_TASTE)(senkrecht()));
  assert.equal(z.stockwerk.aktuell, 0);
  assert.equal(z.spieler[0].x, 4.5);
  assert.equal(z.spieler[0].y, 3.5);
});

test("Wenn die Figur den Raum wechselt, dann steht sie in keiner festen Kachel (in allen vier Richtungen)", () => {
  const hin = nachRechts(etage(RAUM_LEER, RAUM_ENDE));
  const zurueck = wechselt(LINKS)(hin);
  const runter = wechselt(UNTEN_TASTE)(senkrecht());
  const rauf = wechselt(OBEN_TASTE)(runter);
  for (const z of [hin, zurueck, runter, rauf]) assert.equal(festeKachel(z), false);
});

test("Wenn der Spieler in einen bereits geleerten Raum zurückkehrt, dann ist er leer und die Türen sind offen", () => {
  let z = besiege(nachRechts(etage(RAUM_LEER, RAUM_HEFT)));
  z = wechselt(LINKS)(z);
  assert.equal(z.stockwerk.aktuell, 0);
  z = nachRechts(z);
  assert.equal(z.stockwerk.aktuell, 1);
  assert.equal(z.gegner.length, 0);
  assert.equal(z.raum.tuerenZu, false);
});

test("Wenn der Spieler einen Raum mit Gegner das erste Mal betritt, dann erscheint dessen Gegner an seinem Platz mit voller Gesundheit", () => {
  const z = nachRechts(etage(RAUM_LEER, RAUM_HEFT));
  assert.equal(z.gegner[0].x, 6.5);
  assert.equal(z.gegner[0].y, 1.5);
  assert.equal(z.gegner.length, 1);
  assert.equal(z.gegner[0].typ, "vokabelheft");
  assert.equal(z.gegner[0].leben, Kern.GEGNERTYPEN.vokabelheft.leben);
  assert.equal(z.naechsteId, 1);
});

test("Wenn der Spieler in einen Raum mit Gegenstand kommt, dann liegt dort der Gegenstand", () => {
  const z = nachRechts(etage(RAUM_LEER, RAUM_ENDE));
  assert.equal(z.gegenstaende.length, 1);
  assert.equal(z.gegenstaende[0].x, 4.5);
  assert.equal(z.gegenstaende[0].y, 3.5);
});

test("Wenn ein Gegenstand liegen bleibt und der Spieler später zurückkehrt, dann liegt er noch dort (und nur einmal)", () => {
  let z = wechselt(LINKS)(nachRechts(etage(RAUM_LEER, RAUM_ENDE)));
  assert.equal(z.gegenstaende.length, 0); // im Raum davor liegt nichts
  z = nachRechts(z);
  assert.equal(z.gegenstaende.length, 1);
  assert.equal(z.gegenstaende[0].x, 4.5);
});

test("Wenn der Spieler einen Gegenstand aufhebt und zurückkehrt, dann ist er weg", () => {
  let z = nachRechts(etage(RAUM_LEER, RAUM_ENDE));
  z = bis(z, [{ unten: true, rechts: true }], (s) => s.gegenstaende.length === 0);
  assert.equal(z.gegenstaende.length, 0);
  z = bis(z, OBEN_TASTE, (s) => s.spieler[0].y <= 2.5);
  z = wechselt(LINKS)(z);
  assert.equal(z.stockwerk.aktuell, 0);
  z = nachRechts(z);
  assert.equal(z.stockwerk.aktuell, 1);
  assert.equal(z.gegenstaende.length, 0);
});

test("Wenn im Startraum ein Gegner besiegt wurde und der Spieler zurückkehrt, dann ist der Startraum leer und offen", () => {
  const start = RAUM_LEER.map((zeile, j) => (j === 1 ? "#.....v..#" : zeile));
  let z = besiege(etage(start, RAUM_ENDE));
  z = bis(z, [{ unten: true }], (s) => s.spieler[0].y >= 2.5);
  z = wechselt(RECHTS)(z);
  assert.equal(z.stockwerk.aktuell, 1);
  z = wechselt(LINKS)(z);
  assert.equal(z.stockwerk.aktuell, 0);
  assert.equal(z.gegner.length, 0);
  assert.equal(z.raum.tuerenZu, false);
});

test("Wenn im Startraum ein Gegenstand liegt und der Spieler hin und zurück geht, dann liegt derselbe Gegenstand noch da", () => {
  const start = RAUM_LEER.map((zeile, j) => (j === 3 ? "#....g...#" : zeile));
  const anfang = etage(start, RAUM_ENDE);
  const z = wechselt(LINKS)(nachRechts(anfang));
  assert.deepEqual(z.gegenstaende, anfang.gegenstaende);
});

test("Wenn der Spieler den Raum wechselt, dann verschwinden die Geschosse", () => {
  let z = bis(etage(RAUM_LEER, RAUM_ENDE), RECHTS, (s) => s.spieler[0].x >= 8.6);
  z = Kern.tick(z, [{ rechts: true, werfen: true, ziel: { x: 1.5, y: 2.5 } }]); // fliegt nach links, weg von der Tür
  assert.equal(z.stockwerk.aktuell, 0);
  assert.equal(z.geschosse.length, 1);
  z = nachRechts(z);
  assert.equal(z.stockwerk.aktuell, 1);
  assert.equal(z.geschosse.length, 0);
});

test("Wenn die Pause an ist, dann ändert auch eine Eingabe nach rechts nichts am Raum", () => {
  const z = bis(etage(RAUM_LEER, RAUM_ENDE), RECHTS, (s) => s.spieler[0].x >= 8.6);
  const pause = Kern.tick(z, [{ pause: true }]);
  assert.equal(pause.phase, "pause");
  const spaeter = ticks(pause, RECHTS, 50);
  assert.deepEqual(spaeter, pause);
});

test("Wenn der Run vorbei ist und neu gestartet wird, dann beginnt er im Startraum mit allen Gegnern wieder da", () => {
  let z = nachRechts(etage(RAUM_LEER, RAUM_HEFT));
  z = bis(z, [], (s) => s.phase === "vorbei", 3000);
  assert.equal(z.phase, "vorbei");
  z = ticks(z, [], 50);
  const neu = Kern.tick(z, [{ bestaetigen: true }]);
  assert.equal(neu.phase, "spiel");
  assert.equal(neu.stockwerk.aktuell, 0);
  assert.deepEqual(neu.raum.kacheln, RAUM_LEER);
  assert.equal(neu.stockwerk.raeume[1].besucht, false);
  const wieder = nachRechts(neu);
  assert.equal(wieder.gegner.length, 1);
  assert.equal(wieder.raum.tuerenZu, true);
});

test("Wenn die gleichen Eingaben zweimal ablaufen, dann ist das Ergebnis über Raumwechsel hinweg gleich und JSON-tauglich", () => {
  const lauf = () => wechselt(LINKS)(besiege(nachRechts(etage(RAUM_LEER, RAUM_HEFT))));
  const a = lauf();
  assert.deepEqual(lauf(), a);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), a);
});

test("Wenn ein Zustand beim Raumwechsel tief eingefroren ist, dann bleibt er unverändert und der Tick wirft nicht", () => {
  const frieren = (o) => { Object.values(o).forEach((v) => v && typeof v === "object" && frieren(v)); return Object.freeze(o); };
  const vorher = bis(etage(RAUM_LEER, RAUM_HEFT), RECHTS, (s) => s.spieler[0].x >= 8.95);
  const kopie = JSON.stringify(vorher);
  const eingefroren = frieren(JSON.parse(kopie));
  const danach = Kern.tick(eingefroren, RECHTS);
  assert.equal(danach.stockwerk.aktuell, 1);
  assert.equal(JSON.stringify(eingefroren), kopie);
});

test("Wenn ein Raum eine Tür ohne Nachbarraum hat, dann bleibt die Figur im Raum", () => {
  const z = ticks(spiel(RAUM_LEER), RECHTS, 200);
  assert.equal(z.stockwerk.aktuell, 0);
  assert.ok(z.spieler[0].x < 10);
});

test("Wenn das feste Mini-Stockwerk übergeben wird, dann hat es mehrere Räume, die zusammenhängen", () => {
  const z = Kern.neuesSpiel(1, { ...IM_SPIEL, stockwerk: Kern.MINI_STOCKWERK });
  assert.ok(z.stockwerk.raeume.length >= 3 && z.stockwerk.raeume.length <= 4);
  const orte = z.stockwerk.raeume.map((r) => r.gitter.x + "," + r.gitter.y);
  assert.equal(new Set(orte).size, orte.length);
});

test("Wenn ein neues Spiel beginnt, dann hat die Figur Erfahrung 0 und Stufe 1", () => {
  const s = spiel(SCHADENRAUM).spieler[0];
  assert.equal(s.erfahrung, 0);
  assert.equal(s.stufe, 1);
});

test("Wenn ein Gegner besiegt wird, dann steigt die Erfahrung um seinen Erfahrungswert", () => {
  assert.equal(Kern.GEGNERTYPEN.vokabelheft.erfahrung, 1);
  assert.equal(besiegeHeft().spieler[0].erfahrung, 1);
  Kern.GEGNERTYPEN.vokabelheft.erfahrung = 2;
  try {
    assert.equal(besiegeHeft().spieler[0].erfahrung, 2);
  } finally {
    Kern.GEGNERTYPEN.vokabelheft.erfahrung = 1;
  }
});

test("Wenn ein Gegner nur getroffen, aber nicht besiegt wird, dann bleibt die Erfahrung gleich", () => {
  const z = mitZehnLeben(3.5, 2.5);
  const ende = Kern.tick(z, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]);
  assert.equal(ende.gegner.length, 1);
  assert.equal(ende.spieler[0].erfahrung, 0);
});

test("Wenn ein Gegnertyp keinen Erfahrungswert hat, dann zählt er 1", () => {
  const alt = Kern.GEGNERTYPEN.vokabelheft.erfahrung;
  delete Kern.GEGNERTYPEN.vokabelheft.erfahrung;
  try {
    assert.equal(besiegeHeft().spieler[0].erfahrung, 1);
  } finally {
    Kern.GEGNERTYPEN.vokabelheft.erfahrung = alt;
  }
});

test("Wenn die Erfahrung die Schwelle erreicht, dann ist das Spiel in der Wahlphase mit drei verschiedenen Fähigkeiten", () => {
  const z = besiegeHeft({ erfahrung: 2 }); // Stufe 1 braucht 3
  assert.equal(z.phase, "levelup");
  assert.equal(z.auswahl.length, 3);
  assert.equal(new Set(z.auswahl).size, 3);
  for (const typ of z.auswahl) assert.ok(typ in Kern.FAEHIGKEITEN, typ);
});

test("Wenn die Erfahrung unter der Schwelle bleibt, dann läuft das Spiel weiter und es gibt keine Auswahl", () => {
  const z = besiegeHeft({ erfahrung: 1 });
  assert.equal(z.phase, "spiel");
  assert.equal(z.auswahl, null);
});

test("Wenn die Stufe steigt, dann zählt der Überschuss weiter und die nächste Schwelle ist höher (Stufe n braucht 2n+1)", () => {
  let z = besiegeHeft({ erfahrung: 3 }); // 3 + 1 = 4; Schwelle 3, Rest 1
  assert.equal(z.spieler[0].stufe, 2);
  assert.equal(z.spieler[0].erfahrung, 1);
  // Stufe 2 braucht 5: mit 3 + 1 reicht es noch nicht, mit 4 + 1 schon
  assert.equal(besiegeHeft({ stufe: 2, erfahrung: 3 }).phase, "spiel");
  assert.equal(besiegeHeft({ stufe: 2, erfahrung: 4 }).phase, "levelup");
});

test("Wenn das Spiel in der Wahlphase ist, dann ändert tick keine Positionen und nicht den Tickzähler", () => {
  let z = inWahlphase();
  z = { ...z, gegner: [{ id: 3, typ: "vokabelheft", x: 8.5, y: 2.5, leben: 3, blinken: 0 }],
        geschosse: [{ x: 5, y: 2.5, vx: 0.25, vy: 0, radius: 0.12, schaden: 1 }] };
  const ende = ticks(z, [{ rechts: true, werfen: true, schlagen: true, ziel: { x: 8, y: 2.5 }, pause: true }], 30);
  assert.deepEqual(ende, z);
});

test("Wenn in der Wahlphase Esc gedrückt wird, dann bleibt es bei der Wahlphase", () => {
  const z = inWahlphase();
  assert.equal(Kern.tick(z, [{ pause: true }]).phase, "levelup");
});

test("Wenn der Spieler Fähigkeit 2 wählt, dann ist sie angewendet und das Spiel läuft weiter", () => {
  const z = inWahlphase({ tempo: 0.08, herzenMax: 3, herzen: 3 });
  const typ = z.auswahl[1];
  const vorher = z.spieler[0];
  const ende = Kern.tick(z, WAHL(1));
  assert.equal(ende.phase, "spiel");
  assert.equal(ende.auswahl, null);
  assert.equal(ende.spieler[0].gesammelt[typ], 1);
  const wirkung = Kern.FAEHIGKEITEN[typ].wirkung;
  const erste = Kern.FAEHIGKEITEN[typ].staffel ? Kern.FAEHIGKEITEN[typ].staffel[0] : 1; // #39: die erste Stufe bringt wirkung * staffel[0]
  for (const feld in wirkung) if (feld !== "herzen") assert.ok(Math.abs(ende.spieler[0][feld] - (vorher[feld] + wirkung[feld] * erste)) < 1e-9, feld);
});

test("Wenn die Wahl 0, 1 oder 2 getroffen wird, dann wirkt genau die gewählte Fähigkeit", () => {
  const z = inWahlphase();
  for (const n of [0, 1, 2]) {
    const ende = Kern.tick(z, WAHL(n));
    assert.deepEqual(ende.spieler[0].gesammelt, { [z.auswahl[n]]: 1 });
  }
});

test("Wenn in der Wahlphase keine oder eine ungültige Wahl kommt, dann bleibt alles, wie es ist", () => {
  const z = inWahlphase();
  for (const e of [[], undefined, [{}], [{ wahl: 3 }], [{ wahl: -1 }], [{ wahl: 1.5 }], [{ wahl: "1" }], [{ werfen: true }]]) {
    assert.deepEqual(Kern.tick(z, e), z);
  }
});

test("Wenn dieselbe Lage zweimal entsteht, dann ist die Auswahl dieselbe; bei anderem Zufall ist sie (meist) anders", () => {
  assert.deepEqual(inWahlphase({}, 7).auswahl, inWahlphase({}, 7).auswahl);
  const verschieden = new Set();
  for (let seed = 1; seed <= 40; seed++) verschieden.add(inWahlphase({}, seed).auswahl.join());
  assert.ok(verschieden.size > 5, `${verschieden.size}`);
});

// Geändert mit #17: "jede Fähigkeit" heißt jetzt "jede freigeschaltete" (gesperrte kommen nie vor, das prüfen die Tests zu #17);
// mit allen Freischaltungen in den Optionen gilt wieder die ganze Tabelle.
test("Wenn viele Auswahlen entstehen, dann kommt jede freigeschaltete Fähigkeit vor und keine doppelt in einer Auswahl", () => {
  const frei = (liste) => Object.keys(Kern.FAEHIGKEITEN).filter((t) => (Kern.FAEHIGKEITEN[t].freischaltung === null || liste.includes(t)) && !Kern.FAEHIGKEITEN[t].schule && !Kern.FAEHIGKEITEN[t].braucht).sort(); // Schule 1: ohne die Karten nur für Schule 2 (#39); ohne die Karte, die einen Notfallknopf braucht (#58)
  for (const liste of [[], ["taschenrechner", "zirkel"]]) {
    const vorgekommen = new Set();
    for (let seed = 1; seed <= 80; seed++) {
      const a = besiegeHeft({ erfahrung: 2 }, { zufall: seed, freigeschaltet: liste }).auswahl;
      assert.equal(new Set(a).size, 3);
      a.forEach((t) => vorgekommen.add(t));
    }
    assert.deepEqual([...vorgekommen].sort(), frei(liste));
  }
});

test("Wenn eine Fähigkeit ihre maximale Stufe hat, dann wird sie nicht mehr angeboten", () => {
  const alle = Object.keys(Kern.FAEHIGKEITEN);
  const voll = Object.fromEntries(alle.map((t) => [t, Kern.FAEHIGKEITEN[t].maxStufe]));
  const ohneSpurt = { ...voll };
  delete ohneSpurt.spurt;
  delete ohneSpurt.schnellwurf;
  delete ohneSpurt.ausdauer;
  for (let seed = 1; seed <= 40; seed++) {
    const a = inWahlphase({ gesammelt: ohneSpurt }, seed).auswahl;
    assert.deepEqual([...a].sort(), ["ausdauer", "schnellwurf", "spurt"]);
    const b = inWahlphase({ gesammelt: { spurt: Kern.FAEHIGKEITEN.spurt.maxStufe } }, seed).auswahl;
    assert.ok(!b.includes("spurt"));
  }
});

test("Wenn weniger als drei Fähigkeiten noch wirken können, dann werden nur diese angeboten", () => {
  const voll = Object.fromEntries(Object.keys(Kern.FAEHIGKEITEN).map((t) => [t, Kern.FAEHIGKEITEN[t].maxStufe]));
  delete voll.spurt;
  delete voll.ausdauer;
  assert.deepEqual(inWahlphase({ gesammelt: voll }).auswahl.slice().sort(), ["ausdauer", "spurt"]);
});

test("Wenn alle Fähigkeiten voll ausgebaut sind, dann steigt die Stufe ohne Wahlphase", () => {
  const voll = Object.fromEntries(Object.keys(Kern.FAEHIGKEITEN).map((t) => [t, Kern.FAEHIGKEITEN[t].maxStufe]));
  const z = besiegeHeft({ erfahrung: 2, gesammelt: voll });
  assert.equal(z.phase, "spiel");
  assert.equal(z.spieler[0].stufe, 2);
});

test("Wenn eine Fähigkeit ihre Stufen erreicht, dann zählt gesammelt mit und die Wirkung addiert sich", () => {
  let z = inWahlphase({ gesammelt: { schnellwurf: 1 }, abklingWurf: 16 }, 1); // eine Stufe unter der maxStufe
  const n = z.auswahl.indexOf("schnellwurf");
  if (n >= 0) {
    const ende = Kern.tick(z, WAHL(n));
    assert.equal(ende.spieler[0].gesammelt.schnellwurf, 2);
    assert.equal(ende.spieler[0].abklingWurf, 16 + Kern.FAEHIGKEITEN.schnellwurf.wirkung.abklingWurf);
  }
});

test("Wenn zwei Aufstiege anstehen, dann wird nacheinander gewählt und danach läuft das Spiel", () => {
  // 2 + 1 = 3 Erfahrung bei Stufe 1 (Schwelle 3) → Rest 0 ... daher mehr Erfahrung vorgeben: 7 + 1 = 8 → Stufe 2 (Rest 5) → Stufe 3 (Rest 0)
  let z = besiegeHeft({ erfahrung: 7 }, { zufall: 5 });
  assert.equal(z.phase, "levelup");
  assert.equal(z.spieler[0].stufe, 2);
  const erste = z.auswahl;
  z = Kern.tick(z, WAHL(0));
  assert.equal(z.phase, "levelup", "zweite Wahl steht an");
  assert.equal(z.spieler[0].stufe, 3);
  assert.equal(z.spieler[0].erfahrung, 0);
  assert.equal(z.auswahl.length, 3);
  assert.notDeepEqual(z.auswahl, erste);
  z = Kern.tick(z, WAHL(2));
  assert.equal(z.phase, "spiel");
  assert.equal(Object.values(z.spieler[0].gesammelt).reduce((a, b) => a + b, 0), 2);
});

test("Wenn die Wahl im selben Tick wiederholt gedrückt wird, dann zählt sie nur einmal pro Aufstieg", () => {
  // Mehrere Wahl-Eingaben im selben Tick (eine je Eintrag, auch mit weiteren Feldern): nur die der aufgestiegenen Figur zählt, genau einmal
  const start = inWahlphase();
  const einmal = Kern.tick(start, [{ wahl: 0 }, { wahl: 0 }, { wahl: 1 }]);
  assert.equal(einmal.phase, "spiel");
  assert.deepEqual(einmal.spieler[0].gesammelt, { [start.auswahl[0]]: 1 });
  assert.equal(einmal.spieler[0].stufe, 2);
  // Danach ist der Aufstieg abgehandelt: dieselbe Taste in den folgenden Ticks ändert nichts mehr
  const spaeter = ticks(einmal, WAHL(0), 5);
  assert.deepEqual(spaeter.spieler[0].gesammelt, einmal.spieler[0].gesammelt);
  assert.equal(spaeter.spieler[0].stufe, 2);
  // Stehen zwei Aufstiege an, dann verbraucht ein Tick nur den ersten
  const zwei = Kern.tick(inWahlphase({ erfahrung: 8 }), WAHL(0));
  assert.equal(zwei.phase, "levelup");
  assert.equal(Object.values(zwei.spieler[0].gesammelt).reduce((a, b) => a + b, 0), 1);
});

test("Wenn ohne Fähigkeit geworfen wird, dann ist die Wurf-Abklingzeit unverändert 20 Ticks", () => {
  let z = spiel(TESTRAUM);
  const wurf = [{ werfen: true, ziel: { x: 8, y: 3.5 } }];
  z = Kern.tick(z, wurf);
  assert.equal(z.geschosse.length, 1);
  assert.equal(z.spieler[0].abklingWurf, 20);
  assert.equal(z.spieler[0].abklingzeitWurf, 20);
  z = ticks(z, wurf, 19);
  assert.equal(z.spieler[0].abklingzeitWurf, 1);
});

test("Wenn Schnellwurf gewählt ist, dann ist die Abklingzeit zwischen zwei Würfen kürzer", () => {
  let z = spiel(TESTRAUM);
  z = { ...z, spieler: [{ ...z.spieler[0], abklingWurf: 8 }] };
  z = Kern.tick(z, [{ werfen: true, ziel: { x: 8, y: 3.5 } }]);
  assert.equal(z.spieler[0].abklingzeitWurf, 8);
});

test("Wenn Kräftiger Schlag gewählt wird, dann macht der nächste Schlag mehr Schaden", () => {
  const z = inWahlphase({}, 1);
  const gewaehlt = { ...z, auswahl: ["kraftschlag", ...z.auswahl.slice(1)] };
  const spiel2 = Kern.tick(gewaehlt, WAHL(0));
  const gegner = [{ id: 0, typ: "vokabelheft", x: 3.5, y: 2.5, leben: 10, blinken: 0 }];
  const frei = { ...spiel2.spieler[0], abklingzeitSchlag: 0, schlag: null }; // der Schlag, der das Heft besiegte, ist vorbei
  const ende = Kern.tick({ ...spiel2, spieler: [frei], gegner }, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]);
  assert.equal(ende.gegner[0].leben, 10 - 3.75); // Schlag 3 + 0,75 (erste von vier Stufen, #39)
});

test("Wenn ein neuer Run beginnt, dann sind Erfahrung, Stufe und Auswahl zurückgesetzt", () => {
  const z = besiegeHeft({ erfahrung: 2 });
  const tot = { ...z, phase: "vorbei", sperre: 0, spieler: [{ ...z.spieler[0], herzen: 0 }] };
  const neu = Kern.tick(tot, [{ bestaetigen: true }]);
  assert.equal(neu.phase, "spiel");
  assert.equal(neu.spieler[0].stufe, 1);
  assert.equal(neu.spieler[0].erfahrung, 0);
  assert.equal(neu.auswahl, null);
  assert.equal(neu.spieler[0].abklingWurf, 20);
});

test("Wenn die Figur im selben Tick stirbt, in dem sie aufsteigt, dann ist der Run vorbei", () => {
  const z = mitZehnLeben(3.5, 2.5, { erfahrung: 2, herzen: 1 });
  const start = { ...z, gegner: [{ ...z.gegner[0], leben: 1 }, { id: 1, typ: "vokabelheft", x: 2.1, y: 2.5, leben: 5, blinken: 0 }] };
  const ende = Kern.tick({ ...start, spieler: [{ ...start.spieler[0], x: 2.5, y: 2.5 }] }, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]);
  assert.equal(ende.phase, "vorbei");
});

test("Wenn die Wahlphase läuft, dann ist der Zustand serialisierbar, bleibt unverändert und gibt gleiche Ergebnisse", () => {
  const z = inWahlphase();
  const kopie = JSON.parse(JSON.stringify(z));
  assert.deepEqual(kopie, z);
  const ergebnis = Kern.tick(z, WAHL(1));
  assert.deepEqual(z, kopie);
  assert.deepEqual(Kern.tick(kopie, WAHL(1)), ergebnis);
  assert.deepEqual(JSON.parse(JSON.stringify(ergebnis)), ergebnis);
});

test("Wenn ein Gegner im Koop besiegt wird, dann bekommen alle Figuren die Erfahrung, auch die ausgeschiedene (#20)", () => {
  const z = mitZehnLeben(3.5, 2.5);
  const a = z.spieler[0];
  const start = { ...z, spieler: [a, { ...a, x: 8.5, y: 3.5 }, { ...a, x: 8.5, y: 1.5, herzen: 0 }], gegner: [{ ...z.gegner[0], leben: 1 }] };
  const ende = Kern.tick(start, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]);
  assert.deepEqual(ende.spieler.map((s) => s.erfahrung), [1, 1, 1]);
});

test("Wenn eine Fähigkeit nur als Datensatz neu angelegt wird, dann kann sie angeboten und gewählt werden", () => {
  Kern.FAEHIGKEITEN.testkraft = { name: "Testkraft", beschreibung: "mehr Herzen-Maximum", wirkung: { herzenMax: 2 }, maxStufe: 1,
                                  bild: "items/gibtesnicht", farbe: "#000000", freischaltung: null };
  try {
    let gefunden = null;
    for (let seed = 1; seed <= 60 && !gefunden; seed++) {
      const z = inWahlphase({}, seed);
      if (z.auswahl.includes("testkraft")) gefunden = z;
    }
    assert.ok(gefunden);
    const ende = Kern.tick(gefunden, WAHL(gefunden.auswahl.indexOf("testkraft")));
    assert.equal(ende.spieler[0].herzenMax, 5);
  } finally {
    delete Kern.FAEHIGKEITEN.testkraft;
  }
});

const abst = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

test("Wenn der Spieler nah am Fernkämpfer ist, dann entfernt sich der Fernkämpfer", () => {
  const z = mit("kopierer", 4.5, 4.5); // Figur (2.5, 4.5): Abstand 2
  const danach = Kern.tick(z, []).gegner[0];
  assert.ok(abst(danach, z.spieler[0]) > 2, `Abstand ${abst(danach, z.spieler[0])}`);
});

test("Wenn der Fernkämpfer weit genug weg ist und freie Sicht hat, dann bleibt er stehen", () => {
  const z = mit("kopierer", 7.5, 4.5, { abklingzeit: 50 }); // Abstand 5: zwischen abstand (3) und reichweite (6)
  const danach = Kern.tick(z, []).gegner[0];
  assert.deepEqual([danach.x, danach.y], [7.5, 4.5]);
});

test("Wenn der Spieler weiter als die Reichweite entfernt ist, dann nähert sich der Fernkämpfer", () => {
  const z = mit("kopierer", 11.5, 4.5, { abklingzeit: 50 }); // Abstand 9
  const danach = Kern.tick(z, []).gegner[0];
  assert.ok(abst(danach, z.spieler[0]) < 9);
});

test("Wenn die Abklingzeit des Fernkämpfers abgelaufen ist, dann wirft er ein Geschoss in Richtung Spieler", () => {
  const z = mit("kopierer", 7.5, 4.5, { abklingzeit: 0 });
  const danach = Kern.tick(z, []);
  assert.equal(danach.geschosse.length, 1);
  const g = danach.geschosse[0];
  assert.equal(g.von, "gegner");
  assert.ok(g.vx < 0 && Math.abs(g.vy) < 1e-9, "fliegt nach links auf die Figur (2.5, 4.5) zu");
  assert.ok(g.x < 7.5, "und ist schon ein Stück unterwegs");
});

test("Wenn die Abklingzeit des Fernkämpfers noch läuft, dann wirft er nicht", () => {
  const z = mit("kopierer", 7.5, 4.5, { abklingzeit: 5 });
  assert.equal(Kern.tick(z, []).geschosse.length, 0);
});

test("Wenn der Fernkämpfer geworfen hat, dann beginnt seine Abklingzeit von vorn und er wirft erst danach wieder", () => {
  let z = mit("kopierer", 7.5, 4.5, { abklingzeit: 0 });
  const abkling = Kern.GEGNERTYPEN.kopierer.abklingzeit;
  z = Kern.tick(z, []);
  assert.equal(z.gegner[0].abklingzeit, abkling);
  z.spieler[0].unverwundbar = 0;
  const neueWuerfe = (zustand, n) => { let c = 0; for (let i = 0; i < n; i++) { const vor = zustand.geschosse.length; zustand = Kern.tick(zustand, []); c += Math.max(0, zustand.geschosse.length - vor); } return c; };
  assert.equal(neueWuerfe(z, abkling - 2), 0);
});

test("Wenn zwischen Fernkämpfer und Spieler ein Tisch steht, dann wirft er nicht", () => {
  const z = mit("kopierer", 7.5, 2.5, { abklingzeit: 0 }, ["##########", "#........#", "#.S....o.#", "#........#", "##########"]);
  z.gegner[0].x = 8.5; z.gegner[0].y = 2.5;
  z.spieler[0].herzen = 99;
  assert.equal(Kern.tick(z, []).geschosse.length, 0, "Tisch (7, 2) verdeckt die Figur (2.5, 2.5)");
});

test("Wenn ein Gegnergeschoss den Spieler trifft, dann verliert der Spieler ein Herz", () => {
  const z = mit("kopierer", 11.5, 1.5);
  z.spieler[0].herzen = 3;
  z.spieler[0].herzenMax = 3;
  z.gegner = [];
  z.geschosse = [{ x: 2.9, y: 4.5, vx: -0.1, vy: 0, radius: 0.12, schaden: 1, von: "gegner" }];
  const danach = Kern.tick(z, []);
  assert.equal(danach.spieler[0].herzen, 2);
  assert.equal(danach.geschosse.length, 0, "das Geschoss ist verbraucht");
});

test("Wenn der Spieler gerade unverwundbar ist, dann nimmt ein Gegnergeschoss ihm kein Herz", () => {
  const z = mit("kopierer", 11.5, 1.5);
  z.spieler[0].herzen = 3;
  z.spieler[0].unverwundbar = 30;
  z.gegner = [];
  z.geschosse = [{ x: 2.9, y: 4.5, vx: -0.1, vy: 0, radius: 0.12, schaden: 1, von: "gegner" }];
  assert.equal(Kern.tick(z, []).spieler[0].herzen, 3);
});

test("Wenn ein Gegnergeschoss trifft, dann ist der Spieler danach unverwundbar", () => {
  const z = mit("kopierer", 11.5, 1.5);
  z.gegner = [];
  z.geschosse = [{ x: 2.9, y: 4.5, vx: -0.1, vy: 0, radius: 0.12, schaden: 1, von: "gegner" }];
  const danach = Kern.tick(z, []);
  assert.ok(danach.spieler[0].unverwundbar > 0);
});

test("Wenn ein Gegnergeschoss eine Wand trifft, dann verschwindet es", () => {
  const z = mit("kopierer", 11.5, 1.5);
  z.gegner = [];
  z.geschosse = [{ x: 12.8, y: 4.5, vx: 0.2, vy: 0, radius: 0.12, schaden: 1, von: "gegner" }];
  assert.equal(Kern.tick(z, []).geschosse.length, 0, "rechte Wand beginnt bei x = 13");
});

test("Wenn ein Gegnergeschoss an einem Gegner vorbeifliegt, dann trifft es ihn nicht", () => {
  const z = mit("vokabelheft", 5.5, 4.5);
  z.spieler[0].x = 1.5; z.spieler[0].y = 1.5;
  z.geschosse = [{ x: 8.5, y: 4.5, vx: -0.2, vy: 0, radius: 0.12, schaden: 1, von: "gegner" }];
  let g = z;
  for (let i = 0; i < 25; i++) g = Kern.tick(g, []);
  assert.equal(g.gegner[0].leben, Kern.GEGNERTYPEN.vokabelheft.leben);
});

test("Wenn ein Spielergeschoss die Figur schneidet, dann bleibt es ohne Folgen für die Figur (Geschosse ohne von zählen als Spieler)", () => {
  const z = mit("vokabelheft", 11.5, 1.5);
  z.gegner = [];
  z.spieler[0].herzen = 3;
  z.geschosse = [{ x: 2.9, y: 4.5, vx: -0.1, vy: 0, radius: 0.12, schaden: 1 }];
  assert.equal(Kern.tick(z, []).spieler[0].herzen, 3);
});

test("Wenn der Spieler tot ist, dann wirft der Fernkämpfer nicht mehr", () => {
  const z = mit("kopierer", 7.5, 4.5, { abklingzeit: 0 });
  z.spieler[0].herzen = 0;
  assert.equal(Kern.tick(z, []).geschosse.length, 0);
});

test("Wenn der Fernkämpfer in einer Ecke bedrängt wird, dann steckt er nie in der Wand", () => {
  const z = mit("kopierer", 12.5, 6.5);
  z.spieler[0].x = 10.5; z.spieler[0].y = 5.5;
  const { z: ende } = lauf(z, 200, [[13, 6], [12, 7]]);
  assert.ok(ende.gegner.length === 1);
});

test("Wenn einige Ticks vergangen sind, dann hat der Wanderer seine Position verändert", () => {
  const z = mit("kolben", 8.5, 3.5);
  const danach = ticks(z, [], 30).gegner[0];
  assert.ok(abst(danach, { x: 8.5, y: 3.5 }) > 0.1, `bewegt um ${abst(danach, { x: 8.5, y: 3.5 })}`);
});

test("Wenn zwei Spiele mit demselben Seed laufen, dann läuft der Wanderer in beiden gleich", () => {
  const start = (seed) => { const z = Kern.neuesSpiel(seed, { raum: SAAL, phase: "spiel" }); z.gegner = [gegnerDa("kolben", 8.5, 3.5)]; z.spieler[0].herzen = 99; return z; };
  const weg = (seed) => { let z = start(seed); const w = []; for (let i = 0; i < 400; i++) { z = Kern.tick(z, []); w.push([z.gegner[0].x, z.gegner[0].y]); } return w; };
  assert.deepEqual(weg(5), weg(5));
  assert.notDeepEqual(weg(5), weg(6), "ein anderer Seed führt zu einem anderen Weg");
});

test("Wenn der Wanderer an eine Wand stößt, dann wählt er eine neue Richtung", () => {
  // Er steht bündig an der rechten Wand und will nach rechts
  const z = mit("kolben", 12.7, 3.5, { richtung: { x: 1, y: 0 }, richtungTicks: 100 });
  const danach = ticks(z, [], 3).gegner[0];
  assert.ok(danach.richtung.x < 1, "die Richtung ist nicht mehr nach rechts");
  assert.ok(abst(danach, { x: 12.7, y: 3.5 }) > 0, "er läuft in die neue Richtung weiter");
  assert.ok(danach.x <= 12.7 + 1e-9);
});

test("Wenn die Richtungszeit des Wanderers abläuft, dann wählt er eine neue Richtung", () => {
  const z = mit("kolben", 8.5, 3.5, { richtung: { x: 1, y: 0 }, richtungTicks: 1 });
  const danach = Kern.tick(z, []);
  assert.ok(danach.gegner[0].richtungTicks > 1, "eine neue Zeit läuft");
  assert.ok(danach.zufall !== z.zufall, "der Zufallsstand hat sich weitergedreht");
  // Bei jedem Zufallsstand ist die neue Richtung eine andere der acht und die neue Zeit liegt in dauer .. dauer + spanne
  const kolben = Kern.GEGNERTYPEN.kolben;
  const gewaehlt = new Set();
  for (let zufall = 1; zufall <= 60; zufall++) {
    const g = Kern.tick({ ...z, zufall }, []).gegner[0];
    assert.ok(Math.abs(g.richtung.x - 1) + Math.abs(g.richtung.y) > 1e-9, `Zufall ${zufall}: wieder nach rechts`);
    assert.ok(Math.abs(Math.hypot(g.richtung.x, g.richtung.y) - 1) < 1e-9, "Länge 1");
    assert.ok(g.richtungTicks >= kolben.richtungsdauer && g.richtungTicks <= kolben.richtungsdauer + kolben.richtungsspanne, `Zeit ${g.richtungTicks}`);
    gewaehlt.add(g.richtung.x.toFixed(3) + "," + g.richtung.y.toFixed(3));
  }
  assert.equal(gewaehlt.size, 7, "alle sieben anderen Richtungen kommen vor");
});

test("Wenn der Wanderer läuft, dann berührt er die Figur und nimmt ihr ein Herz", () => {
  const z = mit("kolben", 3.4, 4.5, { richtung: { x: -1, y: 0 }, richtungTicks: 100 });
  z.spieler[0].herzen = 3;
  assert.equal(ticks(z, [], 10).spieler[0].herzen, 2);
});

test("Wenn der Wanderer lange läuft, dann bleibt er im Raum und schaut nie in eine Wand", () => {
  const z = mit("kolben", 6.5, 3.5);
  z.spieler[0].x = 1.5; z.spieler[0].y = 1.5; z.spieler[0].herzen = 99;
  let zz = z;
  for (let t = 0; t < 2000; t++) {
    zz = Kern.tick(zz, []);
    const g = zz.gegner[0];
    assert.ok(g.x - 0.3 >= 1 - 1e-9 && g.x + 0.3 <= 13 + 1e-9 && g.y - 0.3 >= 1 - 1e-9 && g.y + 0.3 <= 7 + 1e-9, `Tick ${t}: (${g.x}, ${g.y})`);
  }
});

test("Wenn der Ansturm-Gegner die Figur sieht, dann beginnt er Anlauf zu nehmen (phase zielen)", () => {
  const z = mit("spitzer", 9.5, 4.5);
  const g = Kern.tick(z, []).gegner[0];
  assert.equal(g.phase, "zielen");
});

test("Wenn der Ansturm-Gegner Anlauf nimmt, dann bewegt er sich einige Ticks nicht", () => {
  let z = mit("spitzer", 9.5, 4.5);
  for (let i = 0; i < SPITZER.vorlauf - 1; i++) {
    z = Kern.tick(z, []);
    assert.deepEqual([z.gegner[0].x, z.gegner[0].y], [9.5, 4.5], `Tick ${i}`);
    assert.equal(z.gegner[0].phase, "zielen");
  }
});

test("Wenn der Anlauf vorbei ist, dann stürmt er schnell geradeaus in die Richtung, in der der Spieler zu Beginn stand", () => {
  let z = mit("spitzer", 9.5, 4.5); // Figur links davon bei (2.5, 4.5)
  z = ticks(z, [], SPITZER.vorlauf);
  z.spieler[0].y = 6.0; // die Figur weicht nach unten aus: er stürmt trotzdem nach links
  z.spieler[0].x = 2.5;
  const vor = z.gegner[0];
  const danach = Kern.tick(z, []).gegner[0];
  assert.equal(danach.phase, "stuermen");
  nahe(vor.x - danach.x, SPITZER.ansturmTempo, 1e-9);
  nahe(danach.y, vor.y, 1e-9);
  assert.ok(SPITZER.ansturmTempo > 3 * Kern.GEGNERTYPEN.vokabelheft.tempo, "viel schneller als ein Verfolger");
});

// Ansturm-Gegner (6.5, 1.5) sieht die Figur (3.5, 1.5) links; nach dem Anlauf steht die Figur nicht mehr im Weg
function nachAnlauf() {
  let z = mit("spitzer", 6.5, 1.5);
  z.spieler[0].x = 3.5; z.spieler[0].y = 1.5;
  z = ticks(z, [], SPITZER.vorlauf);
  z.spieler[0].y = 6.5;
  return z;
}

test("Wenn er beim Stürmen eine Wand trifft, dann bleibt er stehen und beginnt von vorn", () => {
  let z = nachAnlauf();
  z = ticks(z, [], 30); // 3 Kacheln Weg bis zur Wand bei x = 1 (Mitte dann 1.3): bei Tempo 0.2 reichen 30 Ticks nicht ganz nötig
  const g = z.gegner[0];
  nahe(g.x, 1.3, 1e-9);
  assert.equal(g.phase, "erholen");
  z = ticks(z, [], SPITZER.erholung + 1);
  assert.ok(["warten", "zielen"].includes(z.gegner[0].phase));
  assert.equal(z.gegner[0].phase, "zielen", "die Figur ist in Sicht: er nimmt wieder Anlauf");
});

test("Wenn der Ansturm-Gegner sich erholt, dann bewegt er sich nicht", () => {
  let z = ticks(nachAnlauf(), [], 30);
  assert.equal(z.gegner[0].phase, "erholen");
  const vor = z.gegner[0];
  z = ticks(z, [], 10);
  assert.deepEqual([z.gegner[0].x, z.gegner[0].y], [vor.x, vor.y]);
});

test("Wenn er die Figur beim Stürmen trifft, dann verliert sie ein Herz und er erholt sich", () => {
  let z = mit("spitzer", 6.5, 1.5);
  z.spieler[0].x = 3.5; z.spieler[0].y = 1.5; z.spieler[0].herzen = 3;
  z = ticks(z, [], SPITZER.vorlauf + 20);
  assert.equal(z.spieler[0].herzen, 2);
  assert.equal(z.gegner[0].phase, "erholen");
});

test("Wenn die Ansturm-Zeit abläuft, bevor er eine Wand trifft, dann hört er auf zu stürmen", () => {
  const z = mit("spitzer", 12.5, 4.5, {}, ["##########################", "#........................#", "#........................#", "#........................#", "#.S......................#", "#........................#", "#........................#", "##########################"]);
  z.spieler[0].x = 6.5; z.spieler[0].y = 4.5; // Abstand 6, in Reichweite
  let zz = ticks(z, [], SPITZER.vorlauf);
  zz.spieler[0].y = 6.5; // die Figur steht dem Sturm nicht im Weg
  zz = ticks(zz, [], SPITZER.ansturmDauer);
  assert.equal(zz.gegner[0].phase, "erholen");
  nahe(zz.gegner[0].x, 12.5 - SPITZER.ansturmDauer * SPITZER.ansturmTempo, 1e-9);
  assert.ok(zz.gegner[0].x > 1.3 + 1e-6, "ohne Wand gestoppt: noch nicht an der Wand");
});

test("Wenn die Figur außer Reichweite oder verdeckt ist, dann wartet der Ansturm-Gegner", () => {
  const z = mit("spitzer", 12.5, 6.5); // Abstand zu (2.5, 4.5) > 7
  const g = Kern.tick(z, []).gegner[0];
  assert.notEqual(g.phase, "zielen");
  const verdeckt = mit("spitzer", 6.5, 2.5, {}, ["##########", "#........#", "#.S..o.s.#", "#........#", "##########"].map((r) => r.replace("s", ".")));
  verdeckt.gegner[0].y = 2.5;
  assert.notEqual(Kern.tick(verdeckt, []).gegner[0].phase, "zielen");
});

test("Wenn der Spieler tot ist, dann nimmt der Ansturm-Gegner keinen Anlauf", () => {
  const z = mit("spitzer", 6.5, 4.5);
  z.spieler[0].herzen = 0;
  assert.notEqual(Kern.tick(z, []).gegner[0].phase, "zielen");
});

test("Wenn ein neuer Gegner nur als Datensatz mit vorhandenem Muster eingetragen wird, dann funktioniert er ohne Codeänderung", () => {
  const typen = Kern.GEGNERTYPEN;
  try {
    typen.testschwamm = { name: "Testschwamm", muster: "fernkaempfer", leben: 1, tempo: 0.05, radius: 0.3, schaden: 2, farbe: "#fff",
                          bild: "gegner/kopierer", erfahrung: 5, abstand: 2, reichweite: 8, abklingzeit: 10, geschossTempo: 0.2, geschossRadius: 0.1 };
    typen.testlaeufer = { name: "Testläufer", muster: "wanderer", leben: 1, tempo: 0.1, radius: 0.3, schaden: 1, farbe: "#fff",
                          bild: "gegner/kolben", erfahrung: 1, richtungsdauer: 5, richtungsspanne: 0 };
    typen.teststurm = { name: "Teststurm", muster: "ansturm", leben: 1, tempo: 0, radius: 0.3, schaden: 1, farbe: "#fff",
                        bild: "gegner/spitzer", erfahrung: 1, reichweite: 9, vorlauf: 3, ansturmTempo: 0.3, ansturmDauer: 10, erholung: 4 };
    const schwamm = Kern.tick(mit("testschwamm", 8.5, 4.5), []);
    assert.equal(schwamm.geschosse.length, 1, "wirft sofort (Abklingzeit 10 läuft erst danach)");
    assert.equal(schwamm.geschosse[0].schaden, 2, "Schaden stammt aus dem Datensatz");
    nahe(Math.hypot(schwamm.geschosse[0].vx, schwamm.geschosse[0].vy), 0.2, 1e-9);
    const laeufer = ticks(mit("testlaeufer", 8.5, 3.5), [], 3).gegner[0];
    nahe(Math.hypot(laeufer.x - 8.5, laeufer.y - 3.5), 0.3, 1e-9);
    const sturm = ticks(mit("teststurm", 8.5, 4.5), [], 5).gegner[0];
    assert.equal(sturm.phase, "stuermen");
    nahe(8.5 - sturm.x, 0.3 * 2, 1e-9);
  } finally {
    delete typen.testschwamm; delete typen.testlaeufer; delete typen.teststurm;
  }
});

test("Wenn die Gegnertypen aufgelistet werden, dann hat jeder eine Erfahrung (Zahl) und ein vorhandenes Muster, die neuen Typen je eines der drei Muster", () => {
  const muster = new Set();
  for (const name in Kern.GEGNERTYPEN) {
    const t = Kern.GEGNERTYPEN[name];
    assert.equal(typeof t.erfahrung, "number", name);
    assert.ok(t.erfahrung >= 1 || name === "schule", name); // #113: nach der Schule ist der Run vorbei
    muster.add(t.muster);
  }
  assert.equal(Kern.GEGNERTYPEN.vokabelheft.erfahrung, 1);
  for (const m of ["verfolger", "fernkaempfer", "wanderer", "ansturm"]) assert.ok(muster.has(m), m);
});

test("Wenn der Musterraum geladen wird, dann stehen darin Gegner aller vier Muster mit Abstand zum Start", () => {
  const z = Kern.neuesSpiel(1, { raum: Kern.MUSTERRAUM });
  for (const g of z.gegner) assert.ok(abst(g, z.spieler[0]) >= 4, `${g.typ} zu nah am Start`);
  const typen = z.gegner.map((g) => Kern.GEGNERTYPEN[g.typ].muster);
  for (const m of ["verfolger", "fernkaempfer", "wanderer", "ansturm"]) assert.ok(typen.includes(m), m);
});

// Langer Lauf mit allen Mustern in einem Raum mit Tischen; die Figur läuft eine feste Runde und wirft/schlägt.
const MISCHRAUM = [
  "################",
  "#..............#",
  "#.o...v....k...#",
  "#.........o....#",
  "#..S...ow......#",
  "#..............#",
  "#.....o.....a..#",
  "#..............#",
  "################",
];
const RUNDE = [{ rechts: true }, { rechts: true, unten: true }, { unten: true, werfen: true, ziel: { x: 8.5, y: 4.5 } }, { links: true, schlagen: true, ziel: { x: 5.5, y: 4.5 } },
               { links: true, oben: true }, { oben: true }];
function langerLauf(seed, n, pruefe) {
  let z = Kern.neuesSpiel(seed, { raum: MISCHRAUM, phase: "spiel" });
  z.spieler[0].herzen = z.spieler[0].herzenMax = 999;
  for (let t = 0; t < n; t++) {
    const e = [RUNDE[Math.floor(t / 20) % RUNDE.length]];
    z = Kern.tick(z, e);
    if (pruefe) pruefe(z, t, e);
  }
  return z;
}

test("Wenn alle Muster lange laufen, dann ragt nie ein Gegner in eine feste Kachel", () => {
  const kacheln = MISCHRAUM;
  langerLauf(3, 3000, (z, t) => {
    for (const g of z.gegner) {
      const r = Kern.GEGNERTYPEN[g.typ].radius;
      for (let j = 0; j < kacheln.length; j++) for (let i = 0; i < kacheln[j].length; i++) {
        if (kacheln[j][i] === "#" || kacheln[j][i] === "o") assert.ok(!ragtIn(g, i, j, r), `Tick ${t}: ${g.typ} (${g.x}, ${g.y}) in Kachel (${i}, ${j})`);
      }
    }
  });
});

test("Wenn alle Muster laufen, dann ist der Zustand nach jedem Tick reines JSON und der alte Zustand bleibt unverändert", () => {
  let z = Kern.neuesSpiel(9, { raum: MISCHRAUM, phase: "spiel" });
  z.spieler[0].herzen = z.spieler[0].herzenMax = 999;
  for (let t = 0; t < 1500; t++) {
    const e = [RUNDE[Math.floor(t / 20) % RUNDE.length]];
    const vorher = JSON.stringify(z);
    const neu = Kern.tick(z, e);
    assert.equal(JSON.stringify(z), vorher, `Tick ${t}: der alte Zustand wurde verändert`);
    assert.deepEqual(JSON.parse(JSON.stringify(neu)), neu, `Tick ${t}: nicht JSON-fähig`);
    z = neu;
  }
});

test("Wenn zwei Spiele mit demselben Seed und denselben Eingaben mit allen Mustern laufen, dann sind sie Tick für Tick gleich", () => {
  const a = []; const b = [];
  langerLauf(11, 1500, (z) => a.push(JSON.stringify(z)));
  langerLauf(11, 1500, (z) => b.push(JSON.stringify(z)));
  assert.deepEqual(a, b);
  const c = [];
  langerLauf(12, 1500, (z) => c.push(JSON.stringify(z)));
  assert.notDeepEqual(a, c);
});

test("Wenn alle Muster laufen, dann treten alle Phasen und Gegnergeschosse im Lauf tatsächlich auf", () => {
  const phasen = new Set(); let geschosse = 0;
  langerLauf(3, 3000, (z) => {
    for (const g of z.gegner) if (g.phase) phasen.add(g.phase);
    geschosse += z.geschosse.filter((s) => s.von === "gegner").length;
  });
  for (const p of ["warten", "zielen", "stuermen", "erholen"]) assert.ok(phasen.has(p), p);
  assert.ok(geschosse > 0);
});

test("Wenn der Spieler besiegt wird, dann werfen alle Fernkämpfer und Wanderer weiter ohne Fehler und der Lauf endet", () => {
  let z = Kern.neuesSpiel(2, { raum: MISCHRAUM, phase: "spiel" });
  const start = z.gegner.map((g) => [g.typ, g.x, g.y]);
  let gegnerGeschoss = false, kolbenBewegt = false;
  for (let t = 0; t < 4000 && z.phase === "spiel"; t++) {
    z = Kern.tick(z, []);
    if (z.geschosse.some((g) => g.von === "gegner")) gegnerGeschoss = true;
    for (const g of z.gegner) {
      if (g.typ === "kolben" && Math.hypot(g.x - start.find((a) => a[0] === "kolben")[1], g.y - start.find((a) => a[0] === "kolben")[2]) > 1) kolbenBewegt = true;
    }
  }
  assert.equal(z.phase, "vorbei");
  assert.equal(z.spieler[0].herzen, 0);
  assert.ok(gegnerGeschoss, "der Fernkämpfer hat geworfen");
  assert.ok(kolbenBewegt, "der Wanderer ist gelaufen");
  assert.deepEqual(Kern.tick(z, []).gegner, z.gegner, "nach dem Ende bewegt sich nichts mehr");
});

test("Wenn die Figur still steht, dann dringt kein Gegner eines Musters in sie ein", () => {
  for (const typ of ["vokabelheft", "kopierer", "kolben", "spitzer"]) {
    for (const [x, y] of [[4.5, 4.5], [3.5, 5.5], [9.5, 3.5]]) {
      let z = mit(typ, x, y);
      for (let t = 0; t < 600; t++) {
        z = Kern.tick(z, []);
        const g = z.gegner[0];
        assert.ok(abst(g, z.spieler[0]) >= 0.6 - 1e-6, `${typ} ab (${x}, ${y}), Tick ${t}: Abstand ${abst(g, z.spieler[0])}`);
      }
    }
  }
});

test("Wenn zwei Gegner übereinander stehen, dann stoßen sie sich ab, auch Fernkämpfer und Wanderer", () => {
  const z = mit("kolben", 8.5, 3.5);
  z.gegner.push(gegnerDa("kopierer", 8.5, 3.5, { id: 1 }));
  const danach = Kern.tick(z, []).gegner;
  assert.ok(abst(danach[0], danach[1]) > 0.1);
});
