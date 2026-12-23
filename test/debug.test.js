// Debug-Modus (#94): Levelauswahl und simulierte Ausrüstung (Kern) und das Einschalten auf dem Titel (js/debug.js, Hülle).
const { test, assert, Kern } = require("./hilfen.js");
const Debug = require("../js/debug.js");

const SEEDS = Array.from({ length: 25 }, (_, k) => k * 7919 + 3);
const alleLevel = () => Kern.debugLevel();
const levelNr = (nr) => alleLevel().find((l) => l.nr === nr && !l.boss);
const TABELLEN = [Kern.GEGENSTAENDE, Kern.FAEHIGKEITEN, Kern.SCHAETZE];
const datenVon = (typ) => TABELLEN.map((t) => t[typ]).find(Boolean) || Kern.SELTENE[typ];
const zahl = (s, tabelle) => Object.keys(s.gesammelt).reduce((n, t) => n + (tabelle[t] ? s.gesammelt[t] : 0), 0);
const start = (level, seed = 5, mehr = {}) => Kern.neuesSpiel(seed, { phase: "spiel", figur: [1], level, ...mehr });
// Ausrüstung der Figur 1, einmal gerechnet je Level und Seed (viele Tests sehen sich dieselben an)
const merk = {};
const ausruestung = (l, seed) => (merk[l.nr + "|" + l.boss + "|" + seed] ??= Kern.debugAusruestung(l, seed, 1));
const mittel = (liste, f) => liste.reduce((n, x) => n + f(x), 0) / liste.length;

// ---- Level aus den Daten ----
test("Wenn die Level gezählt werden, dann sind es je Schule drei Stockwerke (oben zuerst) und ein Endgegner, das Mathe-Finale (#97) ist Level 10 mit einem Stockwerk; Level 4 ist Schule 2, oberstes Stockwerk", () => {
  const l = alleLevel();
  assert.deepEqual(l.filter((x) => !x.boss).map((x) => [x.nr, x.schule, x.ebene]), [[1, 0, 2], [2, 0, 1], [3, 0, 0], [4, 1, 2], [5, 1, 1], [6, 1, 0], [7, 2, 2], [8, 2, 1], [9, 2, 0], [10, 3, 0]]);
  assert.deepEqual(l.filter((x) => x.boss).map((x) => [x.nr, x.schule, x.ebene]), [[3, 0, 0], [6, 1, 0], [9, 2, 0], [10, 3, 0]]);
  assert.match(levelNr(10).name, /Level 10.*Mathe-Finale.*EG.*Funktionen/);
  assert.match(l[l.length - 1].name, /Endgegner.*Funktionator/);
  assert.match(levelNr(4).name, /Level 4.*Schule 2.*2\. OG/);
  assert.match(l.find((x) => x.boss).name, /Schulglocke/);
});

test("Wenn eine Schule im Datensatz dazukommt, dann hat die Auswahl drei Level und einen Endgegner mehr, und sie lassen sich starten", () => {
  const vorher = alleLevel().length;
  Kern.SCHULEN.push({ ...Kern.SCHULEN[2], name: "Schule 5" });
  try {
    assert.equal(alleLevel().length, vorher + 4);
    const z = start(13);
    assert.deepEqual([z.schule, z.ebene], [4, 0]);
    assert.equal(zahl(z.spieler[0], Kern.SCHAETZE), 12);
    assert.equal(Debug.rechtecke(alleLevel()).length, vorher + 4);
  } finally { Kern.SCHULEN.pop(); }
});

// ---- Start ----
test("Wenn ein Run in Level n beginnt, dann steht die Figur im Startraum dieses Stockwerks, das Spiel läuft", () => {
  for (const l of alleLevel().filter((x) => !x.boss)) {
    const z = start(l.nr);
    assert.deepEqual([z.phase, z.schule, z.ebene, z.stockwerk.raeume[z.stockwerk.aktuell].typ], ["spiel", l.schule, l.ebene, "start"], l.name);
    if (l.nr > 1) for (const seed of SEEDS) assert.equal(Kern.tick(start(l.nr, seed), [{}]).meldung.text, l.name, "keine Synergie-Meldung überschreibt den Ort");
    assert.equal(z.stockwerk.thema, Kern.SCHULEN[l.schule].themen[l.ebene]);
  }
});

test("Wenn „Endgegner“ gewählt wird, dann steht die Figur im Bossraum an einer freien Stelle, der Endgegner lebt und wartet kurz", () => {
  for (const l of alleLevel().filter((x) => x.boss)) for (const seed of SEEDS) {
    const z = start(l, seed), s = z.spieler[0];
    assert.equal(z.stockwerk.raeume[z.stockwerk.aktuell].typ, "ausgang", l.name);
    assert.equal(z.gegner.filter((g) => Kern.GEGNERTYPEN[g.typ].endgegner && g.typ === Kern.SCHULEN[l.schule].endgegner).length, 1);
    assert.ok(z.raum.tuerenZu && z.ruhe > 0);
    assert.equal(z.raum.kacheln[Math.floor(s.y)][Math.floor(s.x)], ".");
    assert.ok(Math.hypot(s.x - z.gegner[0].x, s.y - z.gegner[0].y) >= 2.5, "nicht auf und nicht unter dem Endgegner (Turmuhr über der oberen Tür)");
    assert.equal(Kern.tick(z, [{}]).phase, "spiel");
  }
});

test("Wenn Level 1 gewählt wird, dann ist es ein ganz normaler Start; ohne Level, mit unbekanntem Level oder im Koop ändert sich nichts", () => {
  const o = { phase: "spiel", figur: [2] };
  assert.deepEqual(Kern.neuesSpiel(7, { ...o, level: 1 }), Kern.neuesSpiel(7, o));
  for (const level of [undefined, null, 0, 99, "x"]) assert.deepEqual(Kern.neuesSpiel(7, { ...o, level }), Kern.neuesSpiel(7, o), String(level));
  assert.deepEqual(Kern.neuesSpiel(7, { ...o, spielerAnzahl: 2, level: 5 }), Kern.neuesSpiel(7, { ...o, spielerAnzahl: 2 }));
});

test("Wenn der Debug-Run weitergeht, dann nimmt die Figur ihre Ausrüstung ins nächste Stockwerk mit", () => {
  const z = start(4), vorher = z.spieler[0];
  const nr = z.stockwerk.raeume.findIndex((r) => r.typ === "treppe"), kacheln = z.stockwerk.raeume[nr].kacheln, j = kacheln.findIndex((r) => r.includes("t"));
  const da = { ...z, gegner: [], stockwerk: { ...z.stockwerk, aktuell: nr }, raum: { breite: kacheln[0].length, hoehe: kacheln.length, kacheln, tuerenZu: false }, spieler: [{ ...vorher, x: kacheln[j].indexOf("t") + 0.5, y: j + 0.5 }] };
  const n = Kern.tick(da, [{}]);
  assert.deepEqual([n.schule, n.ebene, n.spieler[0].stufe], [1, 1, vorher.stufe]);
  assert.deepEqual(n.spieler[0].gesammelt, vorher.gesammelt);
});

// ---- Ausrüstung ----
test("Wenn der Seed gleich ist, dann ist die Ausrüstung gleich; ein neuer Seed gibt eine andere", () => {
  for (const l of alleLevel().filter((x) => x.nr > 1)) {
    assert.deepEqual(Kern.debugAusruestung(l, 11, 1), Kern.debugAusruestung(l, 11, 1));
    const arten = new Set(SEEDS.map((seed) => JSON.stringify(ausruestung(l, seed).gesammelt)));
    assert.ok(arten.size >= SEEDS.length - 2, l.name + ": " + arten.size);
  }
});

test("Wenn die Ausrüstung gewürfelt wird, dann hat die Figur genau einen Schatz je geschafftem Stockwerk (vor dem Endgegner auch den des Erdgeschosses)", () => {
  for (const l of alleLevel()) for (const seed of SEEDS) assert.equal(zahl(ausruestung(l, seed), Kern.SCHAETZE), l.nr - 1 + (l.boss ? 1 : 0), l.name + " Seed " + seed);
});

test("Wenn die Ausrüstung gewürfelt wird, dann überschreitet nichts seine Höchststufe, und alles gibt es in den Schulen bis dahin (nichts Gesperrtes, höchstens eine Wurfart)", () => {
  for (const l of alleLevel()) for (const seed of SEEDS) {
    const s = ausruestung(l, seed);
    for (const t in s.gesammelt) {
      const d = datenVon(t);
      assert.ok(d, t);
      if (d.maxStufe) assert.ok(s.gesammelt[t] <= d.maxStufe, t + " " + s.gesammelt[t]);
      assert.ok((d.schule || 0) <= l.schule, t + " in " + l.name);
      assert.ok(!d.freischaltung, t + " ist gesperrt");
    }
    assert.ok(Object.keys(s.gesammelt).filter((t) => s.gesammelt[t] > 0 && Kern.SCHAETZE[t] && Kern.SCHAETZE[t].wurfart).length <= 1);
    assert.ok(!s.gesammelt.nachsitzenZettel, "kein Fluch");
  }
});

test("Wenn etwas freigeschaltet ist, dann kann es in der Ausrüstung vorkommen", () => {
  const frei = Kern.FREISCHALTBAR.map((f) => f.typ);
  assert.ok(SEEDS.some((seed) => Kern.debugAusruestung(9, seed, 1, { freigeschaltet: frei }).gesammelt.taschenrechner > 0));
});

test("Wenn die Ausrüstung gewürfelt wird, dann stimmen die Werte der Figur mit dem Gesammelten überein (Wirkung über wende)", () => {
  const basis = Kern.neuesSpiel(1, { figur: [1] }).spieler[0];
  for (const l of alleLevel()) for (const seed of SEEDS) {
    const s = ausruestung(l, seed);
    for (const feld of ["wurfSchaden", "schlagSchaden", "abklingWurf", "durchschlag", "tempo", "schutzPlus"]) {
      let soll = basis[feld];
      for (const t in s.gesammelt) { const d = datenVon(t); for (let k = 0; k < s.gesammelt[t]; k++) soll += ((d.wirkung && d.wirkung[feld]) || 0) * (d.staffel ? d.staffel[k] : 1); }
      assert.ok(Math.abs(s[feld] - soll) < 1e-9, feld + " " + s[feld] + " statt " + soll);
    }
    assert.equal(s.herzen, s.herzenMax, "volle Herzen");
    assert.ok(s.erfahrung >= 0 && s.erfahrung < Kern.schwelle(s.stufe), "kein Aufstieg steht aus");
    assert.equal(zahl(s, Kern.FAEHIGKEITEN), s.stufe - 1, "eine Fähigkeit je Aufstieg");
  }
});

test("Wenn die Ausrüstung ab Level 4 gewürfelt wird, dann enthält sie Schaden und Überleben, einen geladenen aktiven Gegenstand und Münzen", () => {
  for (const l of alleLevel().filter((x) => x.nr >= 4)) for (const seed of SEEDS) {
    const s = ausruestung(l, seed), arten = (a) => Object.keys(s.gesammelt).filter((t) => datenVon(t).wirkung && Kern.ausbauArt(t) === a).reduce((n, t) => n + s.gesammelt[t], 0);
    assert.ok(arten("schaden") >= 2 && arten("leben") >= 2, l.name + " " + JSON.stringify(s.gesammelt));
    assert.ok(Kern.AKTIVE[s.aktiv] && s.ladung === Kern.AKTIVE[s.aktiv].ladung, "aktiver Gegenstand");
  }
  const muenzen = (nr) => mittel(SEEDS, (seed) => ausruestung(levelNr(nr), seed).muenzen || 0); // einzelne haben im Kiosk alles ausgegeben
  assert.ok(muenzen(4) >= 12 && muenzen(9) > muenzen(4), muenzen(4) + " " + muenzen(9));
});

test("Wenn die Ausrüstung gewürfelt wird, dann wächst sie von Level zu Level und passt zu echten Bot-Läufen (Stufe bei der Ankunft, siehe werkzeuge/debug_messen.js)", () => {
  const stufe = (l) => mittel(SEEDS, (seed) => ausruestung(l, seed).stufe);
  const kurve = alleLevel().filter((x) => !x.boss).map(stufe);
  assert.equal(kurve[0], 1);
  for (let k = 1; k < kurve.length; k++) assert.ok(kurve[k] > kurve[k - 1], kurve.join(" "));
  assert.ok(kurve[3] >= 8 && kurve[3] <= 11, "Level 4: " + kurve[3]);
  assert.ok(kurve[8] >= 19 && kurve[8] <= 25, "Level 9: " + kurve[8]);
});

test("Wenn eine andere Figur gewählt ist, dann baut die Ausrüstung auf ihren Startwerten auf; der Nerd bleibt bei 1 Herz", () => {
  assert.equal(Kern.debugAusruestung(4, 3, 3).figur, 3);
  assert.ok(Kern.debugAusruestung(4, 3, 3).gesammelt.kreide >= 1);
  const nerd = Kern.debugAusruestung(9, 3, 6, { freigeschaltet: ["nerd"] });
  assert.deepEqual([nerd.figur, nerd.herzen, nerd.herzenMax], [6, 1, 1]);
});

// ---- Hülle: Einschalten, Auswahl, nichts speichern ----
// Attrappe für Fenster und Leinwand: merkt sich die Lauscher und löst sie aus
function buehne(hash = "") {
  const lauscher = {};
  const ziel = () => ({ addEventListener: (art, f) => { (lauscher[art] = lauscher[art] || []).push(f); } });
  const fenster = { ...ziel(), location: { hash } };
  const leinwand = { ...ziel(), style: { width: "1280px" }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 640 }) }; // halb so groß angezeigt
  const los = (art, e) => (lauscher[art] || []).forEach((f) => f({ preventDefault() {}, ...e }));
  let seed = 100, zeit = 0, zustand = Kern.neuesSpiel(1, { figur: [2], aussehen: [2], freigeschaltet: ["radiergummi"] });
  const d = Debug.starten(fenster, leinwand, { seed: () => ++seed, eigene: () => ["radiergummi"] });
  const tick = (e = {}) => { const vorher = zustand; zustand = d.nachTick(vorher, Kern.tick(vorher, [e])); return zustand; };
  tick();
  // Taste wie im Spiel: D wechselt auf dem Titel die Figur, E den Easy Mode
  const taste = (code, mehr = {}) => { los("keydown", { code, timeStamp: (zeit += 200), ...mehr }); return tick(code === "KeyD" ? { figur: 1 } : code === "KeyE" ? { easyUmschalten: true } : code === "Enter" ? { bestaetigen: true } : {}); };
  const wort = (w = "debug") => [...w].forEach((b) => taste("Key" + b.toUpperCase()));
  return { d, tick, taste, wort, los, fenster, z: () => zustand, setze: (z) => { zustand = z; }, warte: (ms) => { zeit += ms; } };
}

test("Wenn das Spiel normal startet, dann ist der Debug-Modus aus und ändert nichts am Zustand", () => {
  const b = buehne();
  assert.equal(b.d.an, false);
  const vor = b.z(), nach = Kern.tick(vor, [{ bestaetigen: true }]);
  assert.equal(b.d.nachTick(vor, nach), nach);
  b.los("keydown", { code: "Digit4", timeStamp: 1 });
  b.los("pointerdown", { clientX: 200, clientY: 225 });
  assert.equal(b.taste("Enter").schule, 0);
  assert.equal(b.z().spieler[0].stufe, 1);
});

test("Wenn auf dem Titel „debug“ getippt wird, dann ist er an, die Figur bleibt die alte (D wechselt sonst), und nochmal tippen schaltet ihn aus", () => {
  const b = buehne();
  b.wort();
  assert.equal(b.d.an, true);
  assert.equal(b.z().spieler[0].aussehen, 2);
  b.wort();
  assert.equal(b.d.an, false);
  assert.equal(b.z().spieler[0].aussehen, 2);
});

test("Wenn auf dem Titel „debug“ getippt wird, dann bleibt der Easy Mode, wie er war (E schaltet ihn sonst um); ein E allein schaltet weiter um", () => {
  for (const modus of ["normal", "easy"]) {
    const b = buehne();
    b.setze({ ...b.z(), modus }); b.tick();
    b.wort();
    assert.deepEqual([b.d.an, b.z().modus], [true, modus]);
    b.taste("KeyE");
    const anders = modus === "easy" ? "normal" : "easy";
    assert.equal(b.z().modus, anders, "E im Debug-Modus");
    b.wort();
    assert.deepEqual([b.d.an, b.z().modus], [false, anders]);
    b.taste("KeyE");
    assert.equal(b.z().modus, modus);
  }
});

test("Wenn im Easy Mode ein Level im Debug-Modus startet, dann läuft es im Easy Mode", () => {
  const b = buehne("#debug");
  b.taste("KeyE"); b.taste("Digit4");
  const z = b.taste("Enter");
  assert.deepEqual([z.phase, z.modus, z.schule], ["spiel", "easy", 1]);
});

test("Wenn das Wort falsch, mit langer Pause oder mit Strg getippt wird, dann schaltet nichts um; „ddebug“ gilt", () => {
  let b = buehne(); b.wort("debag"); b.wort("ebug"); assert.equal(b.d.an, false);
  b = buehne(); b.wort("deb"); b.warte(5000); b.wort("ug"); assert.equal(b.d.an, false);
  b = buehne(); b.wort("debu"); b.taste("KeyG", { ctrlKey: true }); assert.equal(b.d.an, false);
  b = buehne(); b.taste("KeyD"); b.wort(); assert.equal(b.d.an, true); assert.equal(b.z().spieler[0].aussehen, 3, "das erste D war ein echter Wechsel");
});

test("Wenn im laufenden Spiel „debug“ getippt wird, dann kommt das Titelbild mit der Levelauswahl; Figur und Modus bleiben, normales Laufen ändert nichts", () => {
  const b = buehne();
  b.setze({ ...b.z(), modus: "easy" }); b.tick();
  b.taste("Enter");
  assert.equal(b.z().phase, "spiel");
  b.wort("deb"); b.taste("KeyA"); b.wort("dwsad");
  assert.deepEqual([b.d.an, b.z().phase], [false, "spiel"]);
  b.wort();
  assert.deepEqual([b.d.an, b.z().phase, b.z().modus, b.z().spieler[0].aussehen], [true, "titel", "easy", 2]);
  assert.deepEqual(b.z().freigeschaltet, ["radiergummi"], "nur die eigenen Freischaltungen");
  b.taste("Digit4");
  assert.deepEqual([b.taste("Enter").phase, b.z().schule], ["spiel", 1]);
  b.wort(); // im Debug-Run: anderes Level wählen, der Modus bleibt an
  assert.deepEqual([b.d.an, b.z().phase, b.d.auswahl.nr], [true, "titel", 4]);
  b.wort();
  assert.equal(b.d.an, false);
});

test("Wenn die Adresse #debug enthält (auch nachträglich), dann ist er an", () => {
  assert.equal(buehne("#debug").d.an, true);
  assert.equal(buehne("#muster").d.an, false);
  const b = buehne();
  b.fenster.location.hash = "#debug"; b.los("hashchange", {});
  assert.equal(b.d.an, true);
});

test("Wenn im Debug-Modus eine Ziffer oder ↑/↓ gedrückt wird, dann ist das Level markiert, und Enter startet es mit Ausrüstung", () => {
  const b = buehne("#debug");
  b.taste("Digit4");
  assert.equal(b.z().phase, "titel");
  assert.equal(b.d.auswahl.nr, 4);
  const z = b.taste("Enter");
  assert.deepEqual([z.phase, z.schule, z.ebene, z.spieler[0].figur], ["spiel", 1, 2, 2]);
  assert.equal(zahl(z.spieler[0], Kern.SCHAETZE), 3);
  const c = buehne("#debug");
  c.taste("ArrowUp"); // vom ersten rückwärts zum letzten: Endgegner des Mathe-Finales (#97)
  assert.deepEqual([c.d.auswahl.nr, c.d.auswahl.boss], [10, true]);
  c.taste("ArrowUp"); // davor Level 10 (es gibt keine Ziffer dafür)
  assert.deepEqual([c.d.auswahl.nr, c.d.auswahl.boss], [10, false]);
  c.taste("ArrowDown");
  c.taste("ArrowDown"); c.taste("ArrowDown");
  assert.deepEqual([c.d.auswahl.nr, !!c.d.auswahl.boss], [2, false]);
});

test("Wenn ein Level-Knopf angeklickt oder angetippt wird, dann startet dieses Level (die Leinwand kann verkleinert sein)", () => {
  alleLevel().forEach((l, k) => {
    const b = buehne("#debug"), r = Debug.rechtecke(alleLevel())[k];
    b.los("pointerdown", { clientX: (r.x + r.b / 2) / 2, clientY: (r.y + r.h / 2) / 2 });
    const z = b.tick({ werfen: true }); // der Klick ist zugleich die Bestätigung des Titels
    assert.deepEqual([z.phase, z.schule, z.ebene], ["spiel", l.schule, l.ebene], l.name);
    assert.equal(z.stockwerk.raeume[z.stockwerk.aktuell].typ, l.boss ? "ausgang" : "start");
  });
});

test("Wenn die Levelauswahl gezeichnet wird, dann liegen die Knöpfe im Bild, überlappen sich nicht, verdecken keine Figurkarte und sind groß genug zum Tippen", () => {
  global.Kern = Kern; // die Zeichen-Schicht erwartet den Kern als globale Variable
  const Zeichnen = require("../js/zeichnen.js"), r = Debug.rechtecke(alleLevel()), karten = Zeichnen.figurwahlRechtecke();
  r.forEach((a, k) => {
    assert.ok(a.x >= 0 && a.x + a.b <= 1280 && a.y + a.h <= 494 && a.b >= 80 && a.h >= 50, JSON.stringify(a));
    for (const b of r.slice(k + 1).concat(karten)) assert.ok(a.x + a.b <= b.x || b.x + b.b <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, JSON.stringify([a, b]));
  });
});

test("Wenn im Debug-Modus eine Bedingung erfüllt wird, dann wird keine Freischaltung gemeldet (und so auch nicht gespeichert)", () => {
  const b = buehne("#debug");
  b.taste("Digit9"); b.taste("Enter"); // Level 9 erfüllt "Schaffe Schule 1" und "Schule 2"
  assert.ok((Kern.tick(b.z(), [{}]).neuFreigeschaltet || []).length > 0, "der Kern würde freischalten");
  for (let k = 0; k < 5; k++) assert.deepEqual(b.tick().neuFreigeschaltet, []);
});

test("Wenn ein Debug-Run vorbei ist, dann startet dasselbe Level mit neuer Ausrüstung; zurück zur Figurwahl gibt es einen normalen Titel nur mit den eigenen Freischaltungen", () => {
  const b = buehne("#debug");
  b.taste("Digit5"); const erster = b.taste("Enter").spieler[0];
  b.setze({ ...b.z(), phase: "vorbei", sperre: 0, neuFreigeschaltet: ["taschenrechner"] });
  const z = b.tick({ bestaetigen: true });
  assert.deepEqual([z.phase, z.schule, z.ebene], ["spiel", 1, 1]);
  assert.notDeepEqual(z.spieler[0].gesammelt, erster.gesammelt);
  b.setze({ ...b.z(), phase: "vorbei", sperre: 0, neuFreigeschaltet: ["taschenrechner"] });
  const t = b.tick({ figurenwahl: true });
  assert.deepEqual([t.phase, t.schule, t.ebene, t.spieler[0].stufe, t.spieler[0].aussehen], ["titel", 0, 2, 1, 2]);
  assert.deepEqual(t.freigeschaltet, ["radiergummi"]);
  b.wort(); // aus
  assert.deepEqual([b.taste("Enter").schule, b.z().spieler[0].stufe], [0, 1]);
});

test("Wenn das Online-Spiel gebaut wird, dann gibt es den Debug-Modus dort allein, aber nie im Koop", () => {
  const fs = require("node:fs"), path = require("node:path"), lies = (d) => fs.readFileSync(path.join(__dirname, "..", d), "utf8");
  assert.match(lies("online/build.mjs"), /SKRIPTE = \[[^\]]*"debug"/);
  assert.match(lies("online/online.js"), /const debug = r \? null : Debug\.starten/); // r: der Raum der Lobby
});

test("Wenn im Debug-Modus die Turmuhr besiegt ist und die Figur durch den Ausgang geht, dann beginnt das Mathe-Finale (#97) mit ihrer Ausrüstung", () => {
  const l = alleLevel().find((x) => x.boss && x.nr === 9);
  let z = start(l, 3);
  const s0 = z.spieler[0];
  const kacheln = z.raum.kacheln, j = kacheln.findIndex((r) => r.includes("X")), i = kacheln[j].indexOf("X");
  z = { ...z, gegner: [], ruhe: 0, raum: { ...z.raum, tuerenZu: false }, spieler: [{ ...s0, x: i + 0.5 + (i === 0 ? 0.6 : i === kacheln[0].length - 1 ? -0.6 : 0), y: j + 0.5 + (j === 0 ? 0.6 : j === kacheln.length - 1 ? -0.6 : 0) }] };
  const richtung = i === 0 ? { links: true } : i === kacheln[0].length - 1 ? { rechts: true } : j === 0 ? { oben: true } : { unten: true };
  for (let t = 0; t < 120 && z.schule === 2; t++) z = Kern.tick(z, [richtung]);
  assert.deepEqual([z.phase, z.schule, z.ebene, z.stockwerk.thema], ["spiel", 3, 0, "funktionen"]);
  assert.deepEqual(z.spieler[0].gesammelt, s0.gesammelt);
});

test("Wenn „Endgegner Funktionator“ gewählt wird, dann ist die Ausrüstung die von Level 10 mit geschafftem EG (ein Schatz mehr), und Level 10 startet im Finale", () => {
  const boss = alleLevel().find((x) => x.boss && x.nr === 10);
  for (const seed of SEEDS.slice(0, 5)) {
    const z = start(boss, seed);
    assert.equal(z.gegner.filter((g) => g.typ === "funktionator").length, 1);
    assert.equal(zahl(z.spieler[0], Kern.SCHAETZE), 10);
    assert.ok(z.spieler[0].stufe > ausruestung(levelNr(9), seed).stufe);
  }
  assert.deepEqual([start(10).schule, start(10).ebene, start(10).stockwerk.thema], [3, 0, "funktionen"]);
});
