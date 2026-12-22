// Tests für #88: die Turmuhr als würdiger letzter Endgegner. Nahtstelle: nur Kern.neuesSpiel und Kern.tick (und die Datensätze).
// Schwerer durch das Muster, aber fair: keine sichere Stelle zum Stehenbleiben, jede Gefahr mindestens 0,7 s vorher zu sehen, immer ein erreichbarer Weg.
const { test, assert, Kern, bossRaum } = require("./hilfen.js");
const Bots = require("../werkzeuge/boss_messen.js");

const TYP = "turmuhr", SCHULE = 2, ANKUENDIGUNG = 42; // 0,7 s
const T = Kern.GEGNERTYPEN[TYP];
const NAMEN = Object.keys(T.phasen);
const FORMEN = Kern.RAUMFORMEN.filter((f) => f.passt.includes("boss"));
// Alle Räume, in denen die Turmuhr stehen kann: leer und jede erlaubte Form (die Formen sind spiegelgleich genug: die Uhr sitzt immer oben in der Mitte)
const spiegel = (kacheln) => kacheln.slice().reverse();
const RAEUME = [["leer", bossRaum()]].concat(FORMEN.flatMap((f) => [[f.name, f.kacheln], [f.name + " (gespiegelt)", spiegel(f.kacheln)]]))
  .map(([name, k]) => ({ name, raum: k.map((zeile, j) => (j === 1 ? zeile.slice(0, 10) + "U" + zeile.slice(11) : j === 6 ? zeile.slice(0, 9) + "S" + zeile.slice(10) : zeile)) }));

const uhr = (z) => z.gegner.find((g) => g.typ === TYP);
const mitUhr = (z, felder) => ({ ...z, gegner: z.gegner.map((g) => (g.typ === TYP ? { ...g, ...felder } : g)) });
// Kampf in Phase k (Leben mitten in der Phase, niemand wirft: die Phase bleibt)
function kampf(k, { raum = RAEUME[0].raum, seed = 1, anzahl = 1, folgeNr = 0, orte = [], herzen = 99999 } = {}) {
  const z = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0, schule: SCHULE, raum, spielerAnzahl: anzahl });
  const oben = k === 0 ? 1 : T.phasen[NAMEN[k]].unter, unten = k + 1 < NAMEN.length ? T.phasen[NAMEN[k + 1]].unter : 0;
  const leben = Math.floor((uhr(z).lebenMax || uhr(z).leben) * (oben + unten) / 2);
  return { ...mitUhr(z, { leben, phase: NAMEN[k], folgeNr, stufe: "warte", stufeTicks: 1 }), ruhe: 0, spieler: z.spieler.map((s, n) => ({ ...s, herzen, herzenMax: herzen, ...(orte[n] || {}) })) };
}
const stoesst = (raum, x, y, r = 0.3) => {
  for (let j = Math.floor(y - r + 1e-9); j <= Math.floor(y + r - 1e-9); j++) for (let i = Math.floor(x - r + 1e-9); i <= Math.floor(x + r - 1e-9); i++) if (!raum[j] || raum[j][i] === undefined || raum[j][i] === "#") return true;
  return false;
};
const haendeVon = (z) => (uhr(z).angriff && uhr(z).angriff.haende) || [];
const aktiv = (z) => haendeVon(z).filter((h) => h.vor <= 0);
const imStrahl = (g, h, x, y, rand = 0) => {
  const dx = x - g.x, dy = y - g.y, c = Math.cos(h.a), w = Math.sin(h.a), l = dx * c + dy * w;
  return l > -(T.zeigerRadius + 0.3) && l < h.laenge + T.zeigerRadius + 0.3 && Math.abs(-dx * w + dy * c) <= T.zeigerRadius + 0.3 + rand;
};
// Stehplätze im Raum: ein Raster und dazu jede Stelle dicht an den Wänden (Ecken, Buchten)
function plaetze(raum, schritt) {
  const liste = [];
  for (let j = 1; j < raum.length - 1; j++) for (let i = 1; i < raum[0].length - 1; i++) {
    if (raum[j][i] === "#") continue;
    const ecke = (raum[j][i - 1] === "#" || raum[j][i + 1] === "#") && (raum[j - 1][i] === "#" || raum[j + 1][i] === "#");
    if (!ecke && (i % schritt !== 0 || j % schritt !== 0)) continue;
    liste.push({ x: raum[j][i - 1] === "#" ? i + 0.3 : raum[j][i + 1] === "#" ? i + 0.7 : i + 0.5, y: raum[j - 1][i] === "#" ? j + 0.3 : raum[j + 1][i] === "#" ? j + 0.7 : j + 0.5 });
  }
  return liste;
}

// ---- Erreichbarer Ausweg: Wegsuche durch die Zeit ----
// Rückwärts über alle Zeitschritte (3 Ticks) und Stellen (Raster 0,24 Kacheln = Laufweg in 3 Ticks): die größte Rest-Abklingzeit der Rolle, mit der man von hier aus ohne Treffer bis zum Ende
// kommt (-1: gar nicht). Vorsichtig gerechnet: nur vier Richtungen, der Strahl ist etwas breiter, die Rolle etwas kürzer als im Spiel.
const RASTER = 0.24, ZEIT = 3, ROLLE_SCHRITTE = 6, ROLLE_WEIT = 10, ROLLE_WARTEN = 24;
function auswege(raum, k, nr, seed, zeigerNr) {
  let z = mitUhr(kampf(k, { raum, seed, folgeNr: nr, orte: [{ x: 9.5, y: 6.5 }] }), { zeigerNr });
  const zeiten = []; // je Tick die fegenden Zeiger (kreise: andere Gefahren { x, y, r }, hier keine)
  z = Kern.tick(z, []);
  for (let t = 0; t < 3000 && uhr(z).stufe === "angriff"; t++) { z = Kern.tick(z, []); zeiten.push({ haende: aktiv(z), kreise: [] }); }
  return auswegeAus(raum, uhr(z), zeiten);
}
function auswegeAus(raum, g, zeiten) {
  const nx = Math.floor((raum[0].length - 2.6) / RASTER) + 1, ny = Math.floor((raum.length - 2.6) / RASTER) + 1, orte = nx * ny;
  const ort = (n) => ({ x: 1.3 + (n % nx) * RASTER, y: 1.3 + Math.floor(n / nx) * RASTER });
  const frei = Array.from({ length: orte }, (_, n) => !stoesst(raum, ort(n).x, ort(n).y));
  const schritte = Math.ceil(zeiten.length / ZEIT);
  const RICHTUNG = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const best = Array.from({ length: schritte + 1 }, () => new Int8Array(orte).fill(-1));
  for (let n = 0; n < orte; n++) if (frei[n]) best[schritte][n] = 99;
  const hit = (t, n) => { const p = ort(n); for (let q = t * ZEIT; q < Math.min(zeiten.length, (t + 1) * ZEIT); q++) { for (const h of zeiten[q].haende) if (imStrahl(g, h, p.x, p.y, 0.06)) return true; for (const c of zeiten[q].kreise) if ((c.x - p.x) * (c.x - p.x) + (c.y - p.y) * (c.y - p.y) < (c.r + 0.36) * (c.r + 0.36)) return true; } return false; };
  for (let t = schritte - 1; t >= 0; t--) {
    const neu = best[t], getroffen = new Int8Array(orte).fill(-1);
    const trifft = (n) => { if (getroffen[n] < 0) getroffen[n] = hit(t, n) ? 1 : 0; return getroffen[n] === 1; }; // im Schritt t auf dem Platz n
    for (let n = 0; n < orte; n++) {
      if (!frei[n]) continue;
      const i = n % nx, j = Math.floor(n / nx);
      let wert = trifft(n) ? -1 : best[t + 1][n] < 0 ? -1 : best[t + 1][n] + 1;
      for (const [di, dj] of RICHTUNG) {
        const a = i + di, b = j + dj, m = b * nx + a;
        if (a < 0 || b < 0 || a >= nx || b >= ny || !frei[m]) continue;
        if (!trifft(m) && best[t + 1][m] >= 0) wert = Math.max(wert, best[t + 1][m] + 1);
      }
      if (wert < 0) for (const [di, dj] of RICHTUNG) { // Rolle (nur ohne Abklingzeit): bis zur Wand oder ganz
        let weit = 0;
        while (weit < ROLLE_WEIT) { const a = i + di * (weit + 1), b = j + dj * (weit + 1); if (a < 0 || b < 0 || a >= nx || b >= ny || !frei[b * nx + a]) break; weit++; }
        const dauer = Math.floor(weit * ROLLE_SCHRITTE / ROLLE_WEIT);
        if (dauer < 1) continue;
        const ende = Math.min(schritte, t + dauer);
        if (best[ende][(j + dj * weit) * nx + i + di * weit] >= ROLLE_WARTEN) { wert = 0; break; }
      }
      neu[n] = Math.min(99, wert);
    }
  }
  const schlecht = [];
  for (let n = 0; n < orte; n++) if (frei[n]) schlecht.push({ ...ort(n), wert: best[0][n] });
  return schlecht;
}

test("Wenn ein Zeiger fegt, dann gibt es von jeder Stelle jedes erlaubten Raums einen Weg ohne Treffer, auch wenn die Rolle gerade erst benutzt wurde", () => {
  for (const { name, raum } of RAEUME) NAMEN.forEach((phase, k) => T.phasen[phase].folge.forEach((f, nr) => {
    if (![f].concat(f.dazu || []).some((teil) => teil.art === "zeiger")) return;
    for (const start of [0, 1]) { // beide Startseiten
      const l = auswege(raum, k, nr, 1 + start, start), schlecht = l.filter((p) => p.wert < 18); // 18 Schritte = 54 Ticks Rest-Abklingzeit bei Beginn der Warnlinie
      assert.ok(l.length > 1000);
      assert.deepEqual(schlecht.slice(0, 3), [], name + ", " + phase + ", Angriff " + nr + ": " + schlecht.length + " Stellen ohne Weg");
    }
  }));
});

test("Wenn die Wegsuche ohne Zeit zum Ausweichen läuft, dann findet sie auch keinen Weg (Gegenprobe: sie sagt nicht immer ja)", () => {
  const z = kampf(0), h = { a: Math.PI / 2, laenge: 9, vor: 0 };
  const l = auswegeAus(RAEUME[0].raum, uhr(z), Array.from({ length: 60 }, () => ({ haende: [h], kreise: [] })));
  assert.ok(l.some((p) => p.wert < 18) && l.some((p) => p.wert >= 18));
});

// ---- Keine sichere Stelle zum Stehenbleiben ----
const rundeLaenge = (k) => T.phasen[NAMEN[k]].folge.length;
test("Wenn eine Figur an einer beliebigen festen Stelle stehen bleibt, dann wird sie innerhalb einer vollen Runde der Phase getroffen (in jedem erlaubten Raum)", () => {
  for (const { name, raum } of RAEUME) for (let k = 0; k < NAMEN.length; k++) for (const ort of plaetze(raum, 3)) {
    let z = kampf(k, { raum, orte: [ort], herzen: 9 });
    while (z.spieler[0].herzen === 9 && uhr(z).folgeNr <= rundeLaenge(k)) z = Kern.tick(z, []);
    assert.ok(z.spieler[0].herzen < 9, name + ", " + NAMEN[k] + ": sicher bei " + ort.x + ", " + ort.y);
  }
});

test("Wenn eine volle Runde einer Phase läuft, dann überstreichen allein die Zeiger jede Stelle des Raums, auch die Ecken und Nischen", () => {
  for (let k = 0; k < NAMEN.length; k++) {
    let z = kampf(k, { orte: [{ x: 9.5, y: 8.5 }] });
    const orte = new Map(RAEUME.flatMap((r) => plaetze(r.raum, 2)).map((p) => [p.x + "," + p.y, p]));
    while (uhr(z).folgeNr <= rundeLaenge(k)) { z = Kern.tick(z, []); for (const h of aktiv(z)) for (const [s, p] of orte) if (imStrahl(uhr(z), h, p.x, p.y)) orte.delete(s); }
    assert.deepEqual([...orte.keys()], [], NAMEN[k]);
  }
});

// ---- Angekündigt ----
test("Wenn eine Gefahr der Turmuhr trifft, dann war sie mindestens 0,7 s vorher angekündigt (Glocke, Zeiger, Umkehr, Sprung, Stundenschlag, Zahnrad)", () => {
  const arten = new Set();
  for (let k = 0; k < NAMEN.length; k++) for (const seed of [1, 2, 3]) {
    let z = kampf(k, { seed, orte: [{ x: 5.5, y: 7.5 }] });
    const linien = new Map(), schatten = new Map(), tueren = { W: 0, O: 0 };
    let ringTicks = [];
    const ende = 1 + 2 * rundeLaenge(k);
    for (let t = 0; uhr(z).folgeNr < ende; t++) {
      const vorher = z, alt = haendeVon(z);
      z = Kern.tick(z, [{ links: t % 240 < 60, unten: t % 240 >= 60 && t % 240 < 120, rechts: t % 240 >= 120 && t % 240 < 180, oben: t % 240 >= 180 }]);
      // Zeiger: jede Warnlinie steht mindestens 42 Ticks an genau dem Winkel, an dem der Strahl beginnt; ein fegender Strahl springt nie
      for (const h of haendeVon(z)) {
        if (h.vor > 0) { linien.set(h.a, (linien.get(h.a) || 0) + 1); continue; }
        const davor = alt.find((a) => a.vor <= 0 && Math.abs(h.a - a.a) <= Math.abs(h.da) + 1e-9 && a.da === h.da);
        if (davor) continue;
        arten.add("zeiger");
        assert.ok((linien.get(h.a) || 0) >= ANKUENDIGUNG - 1 || [...linien].some(([a, n]) => n >= ANKUENDIGUNG && Math.abs(a - h.a) <= Math.abs(h.da) + 1e-9), NAMEN[k] + ": Strahl bei " + h.a + " ohne Warnlinie");
      }
      for (const b of uhr(z).glocken) {
        const s = b.x + "," + b.y;
        if (b.vor > 0) schatten.set(s, (schatten.get(s) || 0) + 1);
        else { arten.add("glocke"); assert.ok(schatten.get(s) >= ANKUENDIGUNG, "Schatten " + schatten.get(s)); }
      }
      // Stundenschlag: neue Geschosse nur, wenn ein Ring lange genug angezeigt war, und genau in den angezeigten Richtungen
      const weit = (g) => Math.hypot(g.x - uhr(z).x, g.y - uhr(z).y), neu = z.geschosse.filter((g) => g.muster === "stunde" && weit(g) < 1.5 * Math.hypot(g.vx, g.vy)); // gerade entstanden (einen Schritt weit geflogen)
      const los = (uhr(vorher).ringe || []).filter((r) => r.vor === 1);
      if (neu.length > 0) { arten.add("ring"); assert.equal(neu.length, los.flatMap((r) => Kern.ringRichtungen(r)).length); }
      ringTicks = uhr(z).ringe.map((r) => { const a = ringTicks.find((q) => q.versatz === r.versatz); return { versatz: r.versatz, vor: r.vor, n: a ? a.n + 1 : 1 }; });
      for (const r of ringTicks) if (r.vor === 1) assert.ok(r.n >= ANKUENDIGUNG, "Ring " + r.n);
      // Zahnrad: vorher Warnung an seiner Tür
      const ids = new Set(vorher.gegner.map((g) => g.id));
      for (const g of z.gegner) if (g.typ === "zahnrad" && !ids.has(g.id)) { const s = g.x < 10 ? "W" : "O"; arten.add("zahnrad"); assert.ok(tueren[s] >= ANKUENDIGUNG, "Tür " + tueren[s]); }
      for (const s of ["W", "O"]) tueren[s] = uhr(z).tuer.some((d) => d.seite === s) ? tueren[s] + 1 : 0;
    }
  }
  assert.deepEqual([...arten].sort(), ["glocke", "ring", "zahnrad", "zeiger"]);
});

test("Wenn der Datensatz gelesen wird, dann dauert jede Ankündigung mindestens 0,7 s und jede Lücke im Stundenschlag passt für eine Figur", () => {
  for (const feld of ["zeigerVorlauf", "zeigerWende", "glockenVorlauf", "ringVorlauf", "tuerVorlauf"]) assert.ok(T[feld] >= ANKUENDIGUNG, feld + ": " + T[feld]);
  for (const n of NAMEN) for (const teil of T.phasen[n].folge.flatMap((f) => [f].concat(f.dazu || [])).concat(T.phasen[n].dabei)) {
    if (teil.art !== "ring") continue;
    const breite = 2 * 3 * Math.sin(teil.lueckeHalb) - 2 * (0.3 + T.geschossRadius); // drei Kacheln vor der Uhr
    assert.ok(breite > 0.6, n + ": freie Breite der Lücke " + breite.toFixed(2));
  }
});

test("Wenn ein Zeiger umkehrt oder springt, dann bleibt er stehen (Warnlinie, kein Schaden) und fegt danach in der angezeigten Richtung weiter", () => {
  let umkehr = 0, sprung = 0;
  for (let nr = 0; nr < rundeLaenge(0); nr++) {
    let z = kampf(0, { folgeNr: nr, orte: [{ x: 9.5, y: 8.5 }] }), letzte = null;
    for (let t = 0; t < 900 && uhr(z).folgeNr <= nr + 1; t++) {
      z = Kern.tick(z, []);
      const h = haendeVon(z)[0];
      if (h && letzte && h.vor > 0 && letzte.vor <= 0) {
        if (h.da * letzte.da < 0) umkehr++;
        else if (Math.abs(h.a - letzte.a) > 0.3) { sprung++; assert.ok((h.a - letzte.a) * h.da > 0, "er springt nach vorn"); }
      }
      if (h && letzte && h.vor <= 0 && letzte.vor <= 0) assert.ok((h.a - letzte.a) * h.da > 0, "fegt in Richtung da");
      letzte = h || null;
    }
  }
  assert.ok(umkehr >= 2 && sprung >= 1, "Umkehr " + umkehr + ", Sprung " + sprung);
});

test("Wenn der Zeiger fegt, dann reicht er bis zur Außenwand (auch in die Ecken)", () => {
  let z = kampf(0, { orte: [{ x: 9.5, y: 8.5 }] });
  for (let t = 0; t < 400; t++) {
    z = Kern.tick(z, []);
    for (const h of haendeVon(z)) {
      const x = 10.5 + Math.cos(h.a) * h.laenge, y = 1.5 + Math.sin(h.a) * h.laenge;
      assert.ok(Math.min(Math.abs(x - 1), Math.abs(x - 19), Math.abs(y - 11)) < 1e-6, "Ende bei " + x + ", " + y);
    }
  }
});

// ---- Offene Klappe ----
test("Wenn die Klappe offen ist, dann laufen in jeder Phase Gefahren: wer stehen bleibt, wird in dieser Zeit getroffen", () => {
  for (let k = 0; k < NAMEN.length; k++) for (const ort of [{ x: 9.5, y: 6.5 }, { x: 1.3, y: 10.7 }, { x: 18.7, y: 1.3 }]) {
    let z = mitUhr(kampf(k, { orte: [ort] }), { stufe: "offen", stufeTicks: T.phasen[NAMEN[k]].offen, schutz: 0, angriff: null });
    let ringe = 0;
    while (uhr(z).stufe === "offen") { const alt = (uhr(z).ringe || []).length; z = Kern.tick(z, []); if (uhr(z).ringe.length > alt) ringe++; }
    assert.ok(z.spieler[0].herzen < 99999, NAMEN[k] + " bei " + ort.x + ", " + ort.y);
    assert.ok(ringe >= 2, NAMEN[k] + ": Stundenschläge " + ringe);
  }
});

test("Wenn die Turmuhr in Phase 2 oder 3 ist, dann laufen zwei Muster zugleich; in Phase 3 fegt auch bei offener Klappe ein Zeiger", () => {
  assert.ok(T.phasen[NAMEN[1]].folge.every((f) => (f.dazu || []).length > 0));
  assert.ok(T.phasen[NAMEN[2]].dauerGlocken);
  let z = mitUhr(kampf(2, { orte: [{ x: 9.5, y: 6.5 }] }), { stufe: "offen", stufeTicks: 300, schutz: 0, angriff: null }), fegt = 0;
  for (let t = 0; t < 290; t++) { z = Kern.tick(z, []); if (aktiv(z).length > 0) fegt++; }
  assert.ok(fegt > 150, "Ticks mit Strahl: " + fegt);
});

// ---- Phasenwechsel ----
test("Wenn die Phase wechselt, dann verschwinden Zeiger und angekündigte Stundenschläge, und die Klappe ist zu", () => {
  let z = kampf(0, { folgeNr: 1, orte: [{ x: 9.5, y: 6.5 }] });
  while ((uhr(z).ringe || []).length === 0) z = Kern.tick(z, []);
  z = Kern.tick(mitUhr(z, { leben: Math.floor(uhr(z).leben * 0.5) }), []);
  assert.equal(uhr(z).phase, NAMEN[1]);
  assert.deepEqual([uhr(z).ringe, uhr(z).angriff, uhr(z).schutz, uhr(z).stufeTicks], [[], null, 1, T.wechselPause - 1]);
});

// ---- Koop ----
test("Wenn zwei Figuren kämpfen, dann wird jede getroffen, die stehen bleibt; ein Geist wird nicht mehr angezielt", () => {
  for (let k = 0; k < NAMEN.length; k++) {
    let z = kampf(k, { anzahl: 2, orte: [{ x: 2.5, y: 9.5 }, { x: 17.5, y: 9.5 }] });
    while (uhr(z).folgeNr <= rundeLaenge(k)) z = Kern.tick(z, [{}, {}]);
    for (const s of z.spieler) assert.ok(s.herzen < 99999, NAMEN[k]);
    let g = kampf(k, { anzahl: 2, orte: [{ x: 2.5, y: 9.5 }, { x: 17.5, y: 9.5, herzen: 0 }] });
    for (let t = 0; t < 900; t++) { g = Kern.tick(g, [{}, {}]); for (const b of uhr(g).glocken) assert.ok(b.x < 9, "Glocke beim Geist: " + b.x); }
  }
});

// ---- Mess-Bots (werkzeuge/boss_messen.js): keine Aussage über echte Spieler, nur der Vergleich der Endgegner ----
const mittel = (l, f) => l.reduce((a, b) => a + f(b), 0) / l.length;
test("Wenn die Mess-Bots kämpfen, dann kostet die Turmuhr den Anfänger-Bot deutlich mehr Herzen als die Ballmaschine, der gute Ausweicher gewinnt mit 6 Herzen, und Stillstehen verliert immer", () => {
  const laeufe = (boss, bot, n, optionen) => Array.from({ length: n }, (_, s) => Bots.kampf(Kern, boss, "voll", bot, s + 1, optionen));
  const uhrA = laeufe("turmuhr", "anfaenger", 6), ballA = laeufe("ballmaschine", "anfaenger", 6);
  assert.ok(mittel(uhrA, (r) => r.treffer) > 1.5 * mittel(ballA, (r) => r.treffer), "Anfänger: Turmuhr " + mittel(uhrA, (r) => r.treffer).toFixed(1) + ", Ballmaschine " + mittel(ballA, (r) => r.treffer).toFixed(1));
  const gut = laeufe("turmuhr", "gut", 5);
  assert.ok(gut.filter((r) => r.besiegt && r.treffer < 6).length >= 4, "gut: " + gut.map((r) => r.treffer));
  assert.ok(mittel(gut, (r) => r.ticks) / 60 < 145, "Dauer (vor #88: 117 s): " + (mittel(gut, (r) => r.ticks) / 60).toFixed(0));
  for (const ort of Bots.ECKEN) assert.ok(Bots.kampf(Kern, "turmuhr", "voll", "steht", 1, { ort }).treffer > 20, "steht bei " + ort.x + ", " + ort.y);
});

// ---- Bilder ----
test("Wenn die Turmuhr gezeichnet wird, dann gibt es je Phase acht Bilder; der Zeiger im Bild zeigt dorthin, wohin der Strahl zeigt, ohne Strahl läuft er langsam", () => {
  const Bilder = require("../js/bilder.js"), fs = require("node:fs"), path = require("node:path");
  const pfade = Bilder.uebersicht().map((b) => b.pfad);
  for (const n of NAMEN) for (let k = 0; k < 8; k++) {
    assert.ok(pfade.includes("boss/turmuhr-" + n + "-" + k + ".png"));
    assert.ok(fs.existsSync(path.join(__dirname, "../grafik/ki-platzhalter/boss/turmuhr-" + n + "-" + k + ".png")));
  }
  assert.equal(Bilder.uhrBildName("mittag", 0, 0), "turmuhr-mittag-2"); // rechts = drei Uhr
  assert.equal(Bilder.uhrBildName("mittag", Math.PI / 2, 0), "turmuhr-mittag-4"); // unten = sechs Uhr
  assert.equal(Bilder.uhrBildName("doppelzeiger", Math.PI, 0), "turmuhr-doppelzeiger-6"); // links = neun Uhr
  assert.deepEqual([0, 40, 80, 320].map((t) => Bilder.uhrBildName("mitternacht", null, t)), ["0", "1", "2", "0"].map((k) => "turmuhr-mitternacht-" + k));
});
