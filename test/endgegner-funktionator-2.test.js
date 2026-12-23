// Tests für #97 Endgegner „Der Funktionator“ – Teil 2: Phase 2 (Teleport, sin, 1/x, Plus, Geteilt, x³ mit leuchtendem Kern), Phase 3 (Mitte, zwei Funktionen,
// Zahlen im Kreis, gedrehtes Koordinatensystem, Explosion, doppelter Schaden), Beute „Grafikrechner“ (Sinuswelle), Balance.
// Nahtstelle: Kern.neuesSpiel und Kern.tick, dazu die Datensätze und die reinen Hilfen für Graphen (funktionKurven, funktionText, funktionWert, flaecheAbstand).
// Die Geometrie der Sicherheit rechnet der Test selbst (mit Math.sin/cos/hypot, unabhängig vom Kern).
const { test, assert, Kern, SEEDS, hoechstwerte } = require("./hilfen.js");

const F = Kern.FUNKTIONATOR;
const TYP = "funktionator";
const T = Kern.GEGNERTYPEN[TYP];
const NAMEN = Object.keys(T.phasen);
const RAUM = Kern.FUNKTIONATOR_RAUM;
const R = 0.3; // Radius der Figur
const RAND = 0.05; // so viel Luft lässt der Bot (der Kern prüft mit sicherRand = 0,2)
const HELFER = ["plus", "geteilt"];
const LANGSAM = Kern.CHARAKTERE.reduce((k, c, n) => (((c.werte && c.werte.tempo) || 1) < ((Kern.CHARAKTERE[k].werte && Kern.CHARAKTERE[k].werte.tempo) || 1) ? n : k), 0);

const kampf = (seed = 1, spielerAnzahl = 1, felder = {}, optionen = {}) => {
  const z = Kern.neuesSpiel(seed, { phase: "spiel", raum: RAUM, spielerAnzahl, ...optionen }); // 1 bis 4 Figuren (#95)
  const spieler = z.spieler.map((s) => ({ ...s, herzen: 999, herzenMax: 999, ...felder }));
  return { ...z, ruhe: 0, spieler };
};
const boss = (z) => z.gegner.find((g) => g.typ === TYP);
const kern = (z) => z.gegner.find((g) => g.typ === "leuchtkern");
const mitBoss = (z, felder) => ({ ...z, gegner: z.gegner.map((g) => (g.typ === TYP ? { ...g, ...felder } : g)) });
const stelle = (z, x, y, nr = 0) => ({ ...z, spieler: z.spieler.map((s, k) => (k === nr ? { ...s, x, y } : s)) });
const lauf = (z, n, eingabe = []) => { for (let t = 0; t < n; t++) z = Kern.tick(z, eingabe); return z; };
const ohneHelfer = (z) => ({ ...z, gegner: z.gegner.filter((g) => !HELFER.includes(g.typ)) });
const maximum = (z) => boss(z).lebenMax || T.leben;
const grenzeHP = (z, k) => Math.round(maximum(z) * F.phasenGrenzen[k]);
const lebenIn = (z, k) => Math.round(maximum(z) * [0.9, 0.5, 0.2][k]);
// Der Boss in Phase k (ohne Wechsel-Animation, Angriff von vorn)
const inPhase = (z, k, felder = {}) => mitBoss(z, { phase: NAMEN[k], leben: lebenIn(z, k), schutz: 0, angriff: null, ...felder });
// Ein eigener Flieger, der auf die Mitte des Gegners g zufliegt und ihn im nächsten Tick trifft
const flieger = (g, schaden) => ({ x: g.x - 0.4, y: g.y, vx: 0.01, vy: 0, radius: 0.12, schaden, figur: 0 });
const triff = (z, schaden, g = boss(z)) => ({ ...z, geschosse: z.geschosse.concat([flieger(g, schaden)]) });
const mitte = { x: RAUM[0].length / 2, y: RAUM.length / 2 };

// ---- Geometrie (unabhängig vom Kern) ----
const abstandStrecke = (p, a, b) => {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};
const abstandKurven = (p, kurven) => Math.min(Infinity, ...kurven.flatMap((zug) => zug.slice(1).map((b, k) => abstandStrecke(p, zug[k], b))));
// Punkt im (gedrehten) Koordinatensystem der Funktion
const imSystem = (p, winkel, E = F.einheit) => {
  const dx = (p.x - mitte.x) / E, dy = (p.y - mitte.y) / E, c = Math.cos(winkel), s = Math.sin(winkel);
  return { u: dx * c + dy * s, v: dx * s - dy * c };
};
const wert = (f, x) => (f.art === "gerade" ? f.m * x + f.b : f.art === "parabel" ? f.a * (x - f.h) ** 2 + f.k : f.art === "sinus" ? f.a * Math.sin(f.b * x) + f.d
  : f.art === "hyperbel" ? f.a / (x - f.h) + f.k : f.a * x ** f.n);
// Abstand zur Fläche zwischen Graph und x-Achse (fein abgetastet)
const abstandFlaeche = (f, winkel, p, bis) => {
  const { u, v } = imSystem(p, winkel);
  let best = Infinity;
  for (let us = u - bis; us <= u + bis + 1e-9; us += 0.01) {
    const y = wert(f, us);
    if (!Number.isFinite(y)) continue;
    const tief = Math.max(0, Math.min(0, y) - v, v - Math.max(0, y));
    best = Math.min(best, Math.hypot(us - u, tief));
  }
  return best;
};
const freieKacheln = (raum) => {
  const aus = [];
  raum.forEach((zeile, j) => [...zeile].forEach((c, i) => { if (!"#oTX".includes(c)) aus.push({ x: i + 0.5, y: j + 0.5 }); }));
  return aus;
};
const FREI = freieKacheln(RAUM);
const KREIS = F.ringRadius + F.zahlRadius + R; // so nah am Boss berührt eine Zahl die Figur
// Sichere Stellen für den laufenden Angriff des Bosses g (Phase 1: unterhalb der Bahn; sonst weg vom Boss und, in Phase 3, außerhalb des Zahlenkreises)
const sichereStellen = (g, raum) => {
  const a = g.angriff, w = a.winkel || 0;
  if (a.selbst) return FREI; // richtige Zahl: der Laser trifft nur den Boss
  const kurven = Kern.funktionLagen(raum, a).flatMap((l) => [l.f, l.f2].filter(Boolean).flatMap((f) => Kern.funktionKurven(f, raum, l.winkel))); // wandert oder dreht er, der ganze Weg (#117)
  return FREI.filter((p) => {
    if (abstandKurven(p, kurven) <= F.laserBreite + R + RAND) return false;
    if (a.flaeche && abstandFlaeche(a.f, w, p, 1) <= R + RAND) return false;
    if (g.phase === NAMEN[0]) return p.y - R > F.bahnY + T.radius;
    if (Math.hypot(p.x - g.x, p.y - g.y) <= T.radius + R + RAND) return false;
    return g.phase !== NAMEN[2] || Math.hypot(p.x - mitte.x, p.y - mitte.y) > KREIS + RAND;
  });
};
// Weg ohne Boss und Zahlenkreis
const freierWeg = (g, s, p) => abstandStrecke(g, s, p) > T.radius + R && (g.phase !== NAMEN[2] || abstandStrecke(mitte, s, p) > KREIS);
const gehe = (s, ziel) => (ziel ? { rechts: ziel.x - s.x > 0.05, links: ziel.x - s.x < -0.05, unten: ziel.y - s.y > 0.05, oben: ziel.y - s.y < -0.05 } : {});

// Bot: bei jeder neuen Warnung (auch einer abgeleiteten Funktion) läuft jede Figur zur nächsten sicheren Kachel, deren gerader Weg Boss und Zahlenkreis nicht berührt.
// Helfer werden herausgenommen (sie sind kein Funktionsangriff). Liefert { getroffen, angriffe, warnZeit (kürzeste Warnung in Ticks), explosionen, ketten }.
const botLauf = (z, ticks) => {
  const raum = z.raum, h0 = z.spieler.map((s) => s.herzen);
  let ziele = z.spieler.map(() => null), schluessel = null, angriffe = 0, warn = 0, warnZeit = Infinity, explosionen = 0, getroffen = null, letzte = null;
  for (let t = 0; t < ticks && !getroffen; t++) {
    z = { ...ohneHelfer(z), geschosse: [] }; // auch keine Ziffern: hier geht es um Laser und Flächen
    const g = boss(z);
    if (!g) break;
    const a = g.angriff;
    if (a && a.stufe === "warnen") {
      const neu = a.nr + ":" + Kern.funktionText(a.f) + (a.f2 ? Kern.funktionText(a.f2) : "");
      if (neu !== schluessel) {
        schluessel = neu; angriffe++; warn = 0; letzte = a.art;
        if (a.flaeche) explosionen++;
        const sicher = sichereStellen(g, raum);
        ziele = z.spieler.map((s) => sicher.filter((p) => freierWeg(g, s, p)).sort((p, q) => Math.hypot(p.x - s.x, p.y - s.y) - Math.hypot(q.x - s.x, q.y - s.y))[0] || null);
      }
      warn++;
    } else if (warn > 0) { warnZeit = Math.min(warnZeit, warn + (letzte === "schnell" ? F.warnTicks - F.schnellWarn : 0)); warn = 0; }
    z = Kern.tick(z, z.spieler.map((s, k) => gehe(s, ziele[k])));
    if (z.phase === "levelup") z = Kern.tick(z, z.spieler.map(() => ({ wahl: 0 })));
    z.spieler.forEach((s, k) => { if (s.herzen < h0[k] && !getroffen) getroffen = { t, figur: k, angriff: boss(z) && boss(z).angriff, phase: boss(z) && boss(z).phase, x: s.x, y: s.y }; });
  }
  return { getroffen, angriffe, warnZeit, explosionen, z };
};
// Startplatz aus dem Seed (ohne Math.random), fern vom Boss und außerhalb des Zahlenkreises
const startFuer = (seed, k = 0) => {
  const orte = FREI.filter((p) => p.y > F.bahnY + T.radius + 1 && Math.hypot(p.x - mitte.x, p.y - mitte.y) > KREIS + 1);
  return orte[(seed * 31 + k * 17) % orte.length];
};

// ---- Datensatz ----
test("Wenn der Datensatz gelesen wird, dann stehen die Werte von Phase 2 und 3 als Konstanten in FUNKTIONATOR (Teleport mindestens 0,7 s vorher, Programm der Phasen, 3 s doppelter Schaden)", () => {
  assert.ok(F.teleportVorlauf >= 0.7 * Kern.TICKS_PRO_SEKUNDE);
  assert.ok(F.teleportAbstand > F.teleportMin && F.teleportMin > T.radius + R);
  assert.equal(F.doppeltTicks, 3 * Kern.TICKS_PRO_SEKUNDE);
  assert.equal(F.doppeltFaktor, 2);
  assert.ok(F.warnTicks >= 0.8 * Kern.TICKS_PRO_SEKUNDE, "die Fläche ist rechtzeitig vorher schraffiert");
  const langsam = Kern.CHARAKTERE[LANGSAM].werte.tempo;
  assert.ok(langsam * F.warnTicks - Math.SQRT1_2 >= F.reichweite && langsam * F.schnellWarn - Math.SQRT1_2 >= F.schnellReichweite, "die langsamste Figur kommt in der Warnzeit zur sicheren Kachel");
  assert.ok(F.wanderWeg / F.laserTicks < langsam && (F.drehWeg / F.laserTicks) * 9.5 < langsam, "man kann vor dem wandernden Graphen herlaufen");
  assert.equal(F.kernAbzug, 0.05);
  assert.deepEqual(F.kette.map((f) => Kern.funktionText(f)), ["y = x\u00b3", "y = 3x\u00b2", "y = 6x", "y = 6", "y = 0"]);
  assert.deepEqual(T.phasen[NAMEN[1]].folge, ["sinus", "einsetzen", "ableitung", "hyperbel", "schnell", "schnell", "schnell"]);
  assert.deepEqual(T.phasen[NAMEN[0]].folge, ["paar", "paar", "explosion"]);
  assert.equal(T.phasen[NAMEN[2]].folge.filter((a) => a === "schnell").length, 6, "die Klausur");
  assert.ok(T.phasen[NAMEN[2]].mitte && T.phasen[NAMEN[2]].ring && T.phasen[NAMEN[2]].dreht);
  for (const t of ["plus", "geteilt", "leuchtkern"]) {
    const d = Kern.GEGNERTYPEN[t];
    assert.ok(d.nurHelfer && d.ohneBeute && d.erfahrung >= 1, t);
    assert.ok(!Object.values(Kern.THEMEN).some((th) => th.gegner[t]), t + " steht in keinem Thema");
  }
  assert.ok(Kern.GEGNERTYPEN.plus.tempo < Kern.CHARAKTERE[LANGSAM].werte.tempo, "Plus ist langsamer als die langsamste Figur");
});

test("Wenn Funktionen der Phase 2 als Text erscheinen, dann mit Komma, echtem Minus und ohne überflüssige Einsen", () => {
  const t = (f) => Kern.funktionText(f);
  assert.equal(t({ art: "sinus", a: 1, b: 1, d: 0 }), "y = sin(x)");
  assert.equal(t({ art: "sinus", a: 2, b: 0.5, d: 1 }), "y = 2 sin(0,5x) + 1");
  assert.equal(t({ art: "sinus", a: 1.5, b: 0.75, d: -3 }), "y = 1,5 sin(0,75x) \u2212 3");
  assert.equal(t({ art: "hyperbel", a: 1, h: 0, k: 0 }), "y = 1/x");
  assert.equal(t({ art: "hyperbel", a: -2, h: 1, k: 3 }), "y = \u22122/(x \u2212 1) + 3");
  assert.equal(t({ art: "hyperbel", a: 4, h: -3, k: -1 }), "y = 4/(x + 3) \u2212 1");
});

test("Wenn sin(x) und 1/x im Raum liegen, dann liegen alle Punkte auf dem Graphen; 1/x ist an der Polstelle getrennt", () => {
  const raum = kampf().raum;
  for (const f of [{ art: "sinus", a: 2, b: 0.75, d: 1 }, { art: "hyperbel", a: 2, h: 1, k: -1 }, { art: "hyperbel", a: -1, h: -3, k: 2 }]) {
    const kurven = Kern.funktionKurven(f, raum);
    for (const zug of kurven) for (const p of zug) {
      const { u, v } = imSystem(p, 0);
      assert.ok(Math.abs(wert(f, u) - v) < 1e-6 || Math.abs(v) >= mitte.y - 1 - 1e-6, Kern.funktionText(f) + " bei x = " + u);
    }
    if (f.art === "hyperbel") {
      assert.ok(kurven.length >= 2, "zwei Äste");
      assert.ok(kurven.every((zug) => zug.every((p) => imSystem(p, 0).u < f.h) || zug.every((p) => imSystem(p, 0).u > f.h)), "kein Zug über die Polstelle");
    }
  }
});

// ---- Phase 2: Teleport ----
test("Wenn der Boss in Phase 2 ist, dann teleportiert er sich; der Zielort ist vorher mindestens 0,7 s zu sehen und liegt nie dicht an einer Figur", () => {
  let spruenge = 0;
  for (const seed of SEEDS.slice(0, 8)) {
    let z = ohneHelfer(inPhase(kampf(seed, 2), 1));
    z = stelle(stelle(z, startFuer(seed).x, startFuer(seed).y, 0), startFuer(seed, 1).x, startFuer(seed, 1).y, 1);
    let sichtbar = 0;
    for (let t = 0; t < 1500; t++) {
      const vorher = boss(z);
      if (vorher.teleport && vorher.teleport.ticks === F.teleportVorlauf) {
        for (const s of z.spieler) assert.ok(Math.hypot(s.x - vorher.teleport.x, s.y - vorher.teleport.y) >= F.teleportAbstand, "Ziel weit genug von jeder Figur");
      }
      z = ohneHelfer(Kern.tick(z, [{ rechts: t % 200 < 100, links: t % 200 >= 100 }, { oben: t % 150 < 75, unten: t % 150 >= 75 }]));
      const g = boss(z);
      if (vorher.teleport) sichtbar++;
      if (Math.hypot(g.x - vorher.x, g.y - vorher.y) > 1) {
        spruenge++;
        assert.ok(sichtbar >= 0.7 * Kern.TICKS_PRO_SEKUNDE, "Ziel nur " + sichtbar + " Ticks zu sehen");
        assert.equal(g.x, vorher.teleport.x);
        for (const s of z.spieler) assert.ok(Math.hypot(s.x - g.x, s.y - g.y) >= F.teleportMin, "nicht dicht an einer Figur");
      }
      if (!g.teleport) sichtbar = 0;
    }
  }
  assert.ok(spruenge >= 8 * 3, "Sprünge: " + spruenge);
});

test("Wenn beim Sprung eine Figur dicht am Zielort steht, dann fällt der Sprung aus (der Boss bleibt stehen)", () => {
  let z = ohneHelfer(inPhase(kampf(), 1, { x: 4.5, y: 4.5, teleport: { x: 14.5, y: 8.5, ticks: 3 }, angriff: { stufe: "pause", ticks: 50, nr: 0 } }));
  z = stelle(z, 14.5, 9.5);
  z = lauf(z, 5);
  assert.deepEqual([boss(z).x, boss(z).y], [4.5, 4.5]);
  assert.equal(boss(z).teleport, null);
});

// ---- Phase 2: Angriffe ----
test("Wenn der Boss in Phase 2 angreift, dann reihum: wandernder Sinus, Einsetzen, x³ mit leuchtendem Kern, wandernde Hyperbel, drei schnelle Angriffe (#117)", () => {
  let z = ohneHelfer(inPhase(kampf(5), 1));
  const arten = [];
  let nr = -1;
  for (let t = 0; t < 3600; t++) {
    z = { ...ohneHelfer(Kern.tick(z, [{}])), geschosse: [] };
    const a = boss(z).angriff;
    if (a.stufe !== "pause" && a.nr !== nr) { nr = a.nr; if (a.art !== "kette") arten.push(a.art); }
    if (a.art === "sinus" && a.stufe === "laser" && a.ticks < 20) assert.ok(Math.abs(a.f.vx) > F.wanderWeg * 0.6, "der Graph ist gewandert");
  }
  assert.deepEqual(arten.slice(0, 7), T.phasen[NAMEN[1]].folge);
});

test("Wenn der x³-Angriff kommt, dann steht der leuchtende Kern in der Raummitte, berührt nicht und verlischt ohne Treffer nach kernDauer", () => {
  let z = ohneHelfer(inPhase(kampf(), 1, { runde: 2, angriff: { stufe: "pause", ticks: 1, nr: 1 } })); // Schritt 2 der Folge = "ableitung"
  z = Kern.tick(z, []);
  assert.ok(kern(z), "Kern da");
  assert.deepEqual([kern(z).x, kern(z).y], [mitte.x, mitte.y]);
  assert.equal(Kern.funktionText(boss(z).angriff.f), "y = x\u00b3");
  const leben = boss(z).leben;
  z = stelle(z, mitte.x + 0.3, mitte.y); // auf dem Kern stehen kostet nichts (aber der x³-Laser läuft durch die Mitte: Rolle-Schutz)
  z = { ...z, spieler: z.spieler.map((s) => ({ ...s, unverwundbar: 100000 })) };
  for (let t = 0; t < F.kernDauer + 5; t++) z = ohneHelfer(Kern.tick(z, []));
  assert.equal(kern(z), undefined, "verloschen");
  assert.equal(boss(z).leben, leben, "kein Abzug");
  assert.equal(boss(z).kette, null);
});

test("Wenn der Kern getroffen wird, dann leitet jeder Treffer ab (x³, 3x², 6x, 6, 0) mit neuer Warnung; bei 0 verliert der Boss 5 % seiner Höchstleben", () => {
  let z = ohneHelfer(inPhase(kampf(), 1, { runde: 2, angriff: { stufe: "pause", ticks: 1, nr: 1 } }));
  z = Kern.tick(z, []);
  const texte = [Kern.funktionText(boss(z).angriff.f)];
  const leben = boss(z).leben;
  for (let n = 0; n < 4; n++) {
    z = lauf(z, F.kernSperre + 1);
    z = Kern.tick({ ...z, geschosse: z.geschosse.concat([flieger(kern(z), 50)]) }, []);
    const a = boss(z).angriff;
    if (n < 3) {
      texte.push(Kern.funktionText(a.f));
      assert.equal(a.stufe, "warnen");
      assert.ok(a.ticks >= F.warnTicks - 1, "neue Warnung");
    }
  }
  assert.deepEqual(texte, ["y = x\u00b3", "y = 3x\u00b2", "y = 6x", "y = 6"]);
  assert.equal(kern(z), undefined, "der Kern ist bei 0 weg");
  assert.equal(boss(z).leben, leben - Math.ceil(maximum(z) * F.kernAbzug));
  assert.equal(z.gegenstaende.length, 0, "der Kern lässt nichts fallen");
});

test("Wenn zwei Treffer kurz nacheinander den Kern treffen, dann zählt nur einer (kernSperre); der Schaden des Fliegers spielt keine Rolle", () => {
  let z = ohneHelfer(inPhase(kampf(), 1, { runde: 2, angriff: { stufe: "pause", ticks: 1, nr: 1 } }));
  z = Kern.tick(z, []);
  const k = kern(z);
  z = Kern.tick({ ...z, geschosse: z.geschosse.concat([flieger(k, 1), { ...flieger(k, 999), y: k.y + 0.05 }]) }, []);
  assert.equal(kern(z).leben, k.leben - 1);
  assert.equal(Kern.funktionText(boss(z).angriff.f), "y = 3x\u00b2");
});

test("Wenn das Ableiten den Boss unter 33 % drücken würde, dann stoppen die HP genau an der Grenze und Phase 3 beginnt", () => {
  let z = ohneHelfer(inPhase(kampf(), 1, { runde: 2, angriff: { stufe: "pause", ticks: 1, nr: 1 } }));
  z = mitBoss(z, { leben: grenzeHP(z, 1) + 3 });
  z = Kern.tick(z, []);
  z = { ...z, gegner: z.gegner.map((g) => (g.typ === "leuchtkern" ? { ...g, leben: 1, stufe: 3 } : g)) };
  z = Kern.tick({ ...z, geschosse: z.geschosse.concat([flieger(kern(z), 1)]) }, []);
  assert.equal(boss(z).leben, grenzeHP(z, 1));
  assert.equal(boss(z).phase, NAMEN[2]);
  assert.equal(boss(z).schutz, F.unverwundbarTicks);
});

// ---- Phase 2: Helfer ----
test("Wenn der Boss in Phase 2 Helfer ruft, dann abwechselnd Plus und Geteilt, nie mehr als helferMax + koopHelferPlus je weitere Figur zugleich", () => {
  for (const anzahl of [1, 2, 4]) {
    let z = inPhase(kampf(7, anzahl), 1);
    z = { ...z, spieler: z.spieler.map((s, k) => ({ ...s, x: 2.5 + k, y: 10.5 })) };
    const gesehen = new Set();
    let hoechst = 0;
    for (let t = 0; t < 5000; t++) {
      z = Kern.tick(z, []);
      for (const g of z.gegner) if (HELFER.includes(g.typ)) gesehen.add(g.typ);
      hoechst = Math.max(hoechst, z.gegner.filter((g) => HELFER.includes(g.typ)).length);
      z = { ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 999 })) };
    }
    assert.deepEqual([...gesehen].sort(), ["geteilt", "plus"], anzahl + " Figur(en)");
    assert.ok(hoechst <= F.helferMax + F.koopHelferPlus * (anzahl - 1) + 1, anzahl + " Figuren: höchstens " + hoechst + " (eine Teilung darf eins mehr bringen)");
  }
});

test("Wenn Plus da ist, dann verfolgt es die nächste Figur", () => {
  let z = ohneHelfer(inPhase(kampf(), 1, { teleport: null, angriff: { stufe: "pause", ticks: 100000, nr: 0 } }));
  z = { ...z, gegner: z.gegner.concat([{ id: 77, typ: "plus", x: 3.5, y: 3.5, leben: F.plusLeben, blinken: 0, gerufen: true }]) };
  z = stelle(z, 15.5, 9.5);
  const d0 = Math.hypot(15.5 - 3.5, 9.5 - 3.5);
  z = lauf(z, 120);
  const p = z.gegner.find((g) => g.typ === "plus");
  assert.ok(Math.hypot(z.spieler[0].x - p.x, z.spieler[0].y - p.y) < d0 - 120 * F.plusTempo * 0.8, "kommt näher");
});

test("Wenn Geteilt besiegt wird, dann spaltet es sich genau einmal in zwei; die Hälften spalten sich nicht mehr", () => {
  let z = ohneHelfer(inPhase(kampf(), 1, { teleport: null, angriff: { stufe: "pause", ticks: 100000, nr: 0 } }));
  z = { ...z, gegner: z.gegner.concat([{ id: 78, typ: "geteilt", x: 5.5, y: 8.5, leben: F.geteiltLeben, blinken: 0, gerufen: true }]) };
  z = stelle(z, 15.5, 2.5);
  const g = z.gegner.find((h) => h.typ === "geteilt");
  z = Kern.tick({ ...z, geschosse: [flieger(g, 100)] }, []);
  const haelften = z.gegner.filter((h) => h.typ === "geteilt");
  assert.equal(haelften.length, 2);
  assert.ok(haelften.every((h) => h.klein && h.leben === F.geteiltHaelfte));
  z = Kern.tick({ ...z, geschosse: haelften.map((h) => flieger(h, 100)) }, []);
  assert.equal(z.gegner.filter((h) => h.typ === "geteilt").length, 0, "keine weitere Teilung");
});

test("Wenn Helfer und Kern besiegt werden, dann gibt es keine Erfahrung, keine Münzen, keine Funde und keinen Eintrag in der Statistik", () => {
  let z = ohneHelfer(inPhase(kampf(), 1, { teleport: null, angriff: { stufe: "pause", ticks: 100000, nr: 0 } }));
  const neue = [];
  for (let k = 0; k < 30; k++) neue.push({ id: 100 + k, typ: k % 2 ? "plus" : "geteilt", x: 3.5 + (k % 10) * 1.4, y: 7.5 + Math.floor(k / 10), leben: 1, blinken: 0, gerufen: true, klein: true });
  z = stelle({ ...z, gegner: z.gegner.concat(neue) }, 10.5, 1.5);
  const s0 = z.spieler[0];
  z = Kern.tick({ ...z, geschosse: neue.map((g) => flieger(g, 100)) }, []);
  assert.equal(z.gegner.filter((g) => HELFER.includes(g.typ)).length, 0, "alle besiegt");
  assert.equal(z.spieler[0].erfahrung, s0.erfahrung);
  assert.equal(z.gegenstaende.length, 0);
  assert.equal(z.statistik.besiegt, 0);
});

// ---- Phase 3 ----
test("Wenn Phase 3 beginnt, dann schwebt der Boss ohne Berührung in die Mitte und bleibt dort; erst dann kreisen die Zahlen", () => {
  let z = ohneHelfer(Kern.tick(triff(inPhase(kampf(), 1, { x: 3.5, y: 3.5 }), 100000), []));
  assert.equal(boss(z).phase, NAMEN[2]);
  const h0 = z.spieler[0].herzen;
  let schwebte = 0;
  for (let t = 0; t < 200; t++) {
    const g = boss(z);
    z = stelle(z, g.x, g.y + 0.5); // die Figur steht im schwebenden Boss
    z = ohneHelfer(Kern.tick(z, []));
    if (boss(z).schwebt) { schwebte++; assert.equal(z.spieler[0].herzen, h0, "keine Berührung beim Schweben"); assert.deepEqual(Kern.funktionatorZahlen(boss(z)), []); }
    else break;
  }
  assert.ok(schwebte > 30);
  z = stelle(z, 2.5, 10.5);
  z = lauf(z, 30);
  assert.deepEqual([boss(z).x, boss(z).y], [mitte.x, mitte.y]);
  assert.equal(Kern.funktionatorZahlen(boss(z)).length, F.zahlen);
});

test("Wenn die Zahlen kreisen, dann liegen sie im Abstand ringRadius um den Boss, drehen sich und kosten bei Berührung ein Herz", () => {
  let z = ohneHelfer(inPhase(kampf(), 2, { x: mitte.x, y: mitte.y, ringWinkel: 0, angriff: { stufe: "pause", ticks: 100000, nr: 0 } }));
  z = stelle(z, 2.5, 10.5);
  z = Kern.tick(z, []);
  const zahlen = Kern.funktionatorZahlen(boss(z));
  assert.equal(zahlen.length, 6);
  for (const [k, n] of zahlen.entries()) {
    const a = boss(z).ringWinkel + (2 * Math.PI * k) / F.zahlen;
    assert.ok(Math.abs(n.x - (mitte.x + F.ringRadius * Math.cos(a))) < 1e-9 && Math.abs(n.y - (mitte.y + F.ringRadius * Math.sin(a))) < 1e-9, "Zahl " + n.wert);
  }
  const w0 = boss(z).ringWinkel;
  z = lauf(z, 10);
  assert.ok(Math.abs(boss(z).ringWinkel - w0 - 10 * F.ringTempo) < 1e-9, "dreht sich");
  const n = Kern.funktionatorZahlen(boss(z))[0];
  const h0 = z.spieler[0].herzen;
  z = Kern.tick(stelle(z, n.x + F.ringTempo, n.y + 0.2), []);
  assert.equal(z.spieler[0].herzen, h0 - 1);
});

test("Wenn der Boss in Phase 3 angreift, dann mit zwei Funktionen zugleich; beide Laser treffen", () => {
  let z = ohneHelfer(inPhase(kampf(9), 2, { x: mitte.x, y: mitte.y, ringWinkel: 0 }));
  z = stelle(z, 2.5, 10.5);
  let paar = null;
  for (let t = 0; t < 400 && !paar; t++) { z = Kern.tick(z, [{}]); const a = boss(z).angriff; if (a.stufe === "warnen" && a.f && a.f2) paar = a; }
  assert.ok(paar, "zwei Funktionen");
  const raum = z.raum;
  for (const f of [paar.f, paar.f2]) {
    const p = Kern.funktionKurven(f, raum, paar.winkel).flat().find((q) => q.x > 1.5 && q.x < 18.5 && q.y > 1.5 && q.y < 10.5 && Math.hypot(q.x - mitte.x, q.y - mitte.y) > KREIS + 0.5);
    let y = { ...z, spieler: z.spieler.map((s) => ({ ...s, x: p.x, y: p.y, unverwundbar: 0 })) };
    y = mitBoss(y, { angriff: { ...paar, stufe: "laser", ticks: 50 } });
    const h0 = y.spieler[0].herzen;
    y = Kern.tick(y, []);
    assert.equal(y.spieler[0].herzen, h0 - 1, Kern.funktionText(f));
  }
});

test("Wenn das Koordinatensystem gedreht ist, dann liegen die Punkte auf dem gedrehten Graphen; es dreht sich in den Pausen und beim Angriff „drehen“ (#117)", () => {
  const raum = kampf().raum;
  for (const winkel of [0.3, 1.2, 2.9, 4.4]) {
    for (const f of [{ art: "gerade", m: 1, b: -2 }, { art: "parabel", a: 0.5, h: 1, k: -3 }, { art: "sinus", a: 2, b: 1, d: 0 }]) {
      for (const p of Kern.funktionKurven(f, raum, winkel).flat()) {
        const { u, v } = imSystem(p, winkel);
        assert.ok(Math.abs(wert(f, u) - v) < 1e-6 || Math.abs(v) > 9, Kern.funktionText(f) + " bei " + winkel);
      }
    }
  }
  let z = ohneHelfer(inPhase(kampf(9), 2, { x: mitte.x, y: mitte.y, ringWinkel: 0 }));
  z = stelle(z, 2.5, 10.5);
  let gedreht = { pause: 0, drehen: 0, angriff: 0 };
  for (let t = 0; t < 800; t++) {
    const w = boss(z).winkel;
    z = ohneHelfer(Kern.tick(z, [{}]));
    const a = boss(z).angriff;
    if (boss(z).winkel !== w) gedreht[a.stufe === "pause" ? "pause" : a.art === "drehen" && a.stufe === "laser" ? "drehen" : "angriff"]++;
    if (a.stufe !== "pause") assert.equal(a.winkel, boss(z).winkel, "der Angriff steht im aktuellen System");
  }
  assert.ok(gedreht.pause > 50 && gedreht.drehen >= F.laserTicks - 1 && gedreht.angriff === 0, JSON.stringify(gedreht));
});

test("Wenn in Phase 3 der Schritt „explosion“ kommt, dann explodiert die Fläche zwischen Graph und x-Achse (vorher schraffiert); danach nimmt der Boss 3 s doppelten Schaden", () => {
  let z = ohneHelfer(inPhase(kampf(11), 2, { x: mitte.x, y: mitte.y, ringWinkel: 0 }));
  z = stelle(z, 2.5, 10.5);
  z = { ...z, spieler: z.spieler.map((s) => ({ ...s, unverwundbar: 100000 })) };
  const starts = [];
  let vor = 0, explosion = null;
  for (let t = 0; t < 1400; t++) {
    z = ohneHelfer(Kern.tick(z, [{}]));
    const a = boss(z).angriff;
    if (a.stufe === "warnen" && a.flaeche) vor++;
    if (a.stufe === "laser" && a.flaeche && a.knall === F.explosionTicks - 1) { starts.push(t); assert.equal(vor, F.warnTicks, "schraffiert " + vor); vor = 0; explosion = explosion || { z, a }; }
  }
  assert.ok(starts.length >= 1, "Explosionen: " + starts);
  // in der Fläche (nicht am Laser): ein Herz
  const { a } = explosion;
  const innen = FREI.find((p) => abstandFlaeche(a.f, a.winkel, p, 1) < 1e-6 && abstandKurven(p, [a.f, a.f2].flatMap((f) => Kern.funktionKurven(f, z.raum, a.winkel))) > F.laserBreite + R + 0.1 && Math.hypot(p.x - mitte.x, p.y - mitte.y) > KREIS);
  assert.ok(innen, "eine Kachel mitten in der Fläche");
  let y = { ...explosion.z, spieler: explosion.z.spieler.map((s) => ({ ...s, x: innen.x, y: innen.y, unverwundbar: 0 })) };
  const h0 = y.spieler[0].herzen;
  y = Kern.tick(y, []);
  assert.equal(y.spieler[0].herzen, h0 - 1, "die Explosion trifft");
  // nach dem Knall: doppelter Schaden, genau doppeltTicks lang
  y = mitBoss(y, { angriff: { ...a, knall: 1 }, schutz: 0 });
  y = Kern.tick({ ...y, spieler: y.spieler.map((s) => ({ ...s, x: 2.5, y: 10.5, unverwundbar: 100000 })) }, []);
  assert.equal(boss(y).doppelt, F.doppeltTicks);
  const l0 = boss(y).leben;
  y = Kern.tick(triff(y, 5), []);
  assert.equal(boss(y).leben, l0 - 10, "doppelter Schaden");
  y = mitBoss(y, { doppelt: 1 });
  const l1 = boss(y).leben;
  y = Kern.tick(triff(y, 5), []);
  assert.equal(boss(y).leben, l1 - 5, "danach wieder einfach");
});

// ---- Sicherer Weg ----
test("Wenn viele Angriffe der Phasen 2 und 3 geprüft werden, dann gibt es von jeder freien Kachel eine sichere in Reichweite (beide Kurven, Fläche, Zahlenkreis, gedreht)", () => {
  const raum = kampf().raum;
  let stand = 4242, geprueft = 0;
  const weit = Kern.CHARAKTERE[LANGSAM].werte.tempo * (F.warnTicks - 2);
  for (let n = 0; n < 160; n++) {
    const phase = n % 2 ? 1 : 2;
    const ort = phase === 2 ? mitte : FREI.filter((p) => p.x > 3 && p.x < 17 && p.y > 3 && p.y < 9)[(n * 7) % 60];
    const g = { typ: TYP, phase: NAMEN[phase], x: ort.x, y: ort.y, ringWinkel: phase === 2 ? 0.1 * n : undefined };
    const lage = Kern.funktionLage(raum, g);
    let a;
    if (phase === 2) {
      const w = Kern.funktionPaar(raum, stand, F.paare[n % 3], lage, null, (n * 0.37) % 6.28, n % 3 === 2);
      stand = w.stand; a = w.angriff;
    } else {
      const art = ["sinus", "hyperbel"][n % 4 === 1 ? 0 : 1];
      const w = Kern.funktionWahl(raum, stand, art, lage);
      stand = w.stand; a = w.f && { f: w.f };
    }
    if (!a) continue;
    geprueft++;
    const sicher = sichereStellen({ ...g, angriff: a }, raum);
    for (const p of FREI) {
      if (Math.hypot(p.x - g.x, p.y - g.y) < T.radius + R || (phase === 2 && Math.hypot(p.x - mitte.x, p.y - mitte.y) < KREIS)) continue;
      assert.ok(sicher.some((q) => Math.hypot(q.x - p.x, q.y - p.y) <= weit && freierWeg(g, p, q)), Kern.funktionText(a.f) + (a.f2 ? " und " + Kern.funktionText(a.f2) : "") + (a.flaeche ? " mit Fläche" : "") + ": keine sichere Kachel von " + p.x + "," + p.y);
    }
  }
  assert.ok(geprueft >= 120, "geprüft: " + geprueft);
  for (const [k, f] of F.kette.slice(0, 4).entries()) { // die Kette des Ableitens an allen Teleport-Orten
    for (const ort of FREI.filter((p) => p.x >= F.teleportRand && p.x <= 20 - F.teleportRand && p.y >= F.teleportRand && p.y <= 12 - F.teleportRand && Math.hypot(p.x - mitte.x, p.y - mitte.y) >= F.kernAbstand)) {
      const lage = Kern.funktionLage(raum, { typ: TYP, phase: NAMEN[1], x: ort.x, y: ort.y });
      assert.ok(Kern.funktionPruefung(raum, { f: { ...f, einheit: F.ketteEinheit }, kette: true }, lage).ok, Kern.funktionText(f) + " am Ort " + ort.x + "," + ort.y + " (Stufe " + k + ")");
    }
  }
});

test("Wenn eine Figur bei jeder Warnung zur nächsten sicheren Stelle läuft, dann trifft sie in Phase 2 und 3 nichts (viele Seeds, langsamste Figur, Koop mit 2 und 4)", () => {
  let angriffe = 0, explosionen = 0;
  for (const seed of SEEDS.slice(0, 16)) {
    for (const [phase, anzahl] of [[1, 1], [2, 1], [1, 2], [2, 4]]) {
      let z = inPhase(kampf(seed, anzahl, {}, { figur: [LANGSAM + 1, LANGSAM + 1] }), phase, phase === 2 ? { x: mitte.x, y: mitte.y, ringWinkel: 0 } : {});
      z = { ...z, spieler: z.spieler.map((s, k) => ({ ...s, ...startFuer(seed, k), tempo: Kern.CHARAKTERE[LANGSAM].werte.tempo })) };
      const r = botLauf(z, 1800);
      assert.equal(r.getroffen, null, "Seed " + seed + ", Phase " + (phase + 1) + ", " + anzahl + " Figur(en): " + JSON.stringify(r.getroffen && { ...r.getroffen, angriff: r.getroffen.angriff && { ...r.getroffen.angriff, f: Kern.funktionText(r.getroffen.angriff.f) } }));
      assert.ok(r.warnZeit >= F.warnTicks - 1, "Warnzeit " + r.warnZeit);
      angriffe += r.angriffe;
      explosionen += r.explosionen;
    }
  }
  assert.ok(angriffe >= 16 * 4 * 5, "Angriffe: " + angriffe);
  assert.ok(explosionen >= 16 * 2, "Explosionen: " + explosionen);
});

test("Wenn eine Figur stehen bleibt, dann wird sie in jeder Phase bald getroffen (die Angriffe zielen auf sie)", () => {
  for (const phase of [0, 1, 2]) {
    let getroffen = 0, zeit = 0;
    for (const seed of SEEDS.slice(0, 12)) {
      let z = ohneHelfer(inPhase(kampf(seed), phase, phase === 2 ? { x: mitte.x, y: mitte.y, ringWinkel: 0 } : {}));
      const s = startFuer(seed);
      z = stelle(z, s.x, s.y);
      const h0 = z.spieler[0].herzen;
      for (let t = 0; t < 20 * 60; t++) {
        z = ohneHelfer(Kern.tick(z, [{}]));
        if (z.spieler[0].herzen < h0) { getroffen++; zeit += t; break; }
      }
    }
    assert.ok(getroffen >= 11, "Phase " + (phase + 1) + ": nur " + getroffen + " von 12 stehenden Figuren in 20 s getroffen");
    assert.ok(zeit / getroffen < 8 * 60, "Phase " + (phase + 1) + ": im Mittel nach " + (zeit / getroffen / 60).toFixed(1) + " s");
  }
});

// ---- Beute: Grafikrechner ----
test("Wenn der Boss besiegt ist, dann liegt für jede lebende Figur ein Grafikrechner da (allein einer, im Koop mit 4 Figuren vier)", () => {
  for (const anzahl of [1, 2, 4]) {
    let z = mitBoss(kampf(1, anzahl), { leben: 3, phase: NAMEN[2], schutz: 0, x: mitte.x, y: mitte.y });
    z = { ...z, spieler: z.spieler.map((s, k) => ({ ...s, x: 2.5 + k, y: 10.5 })) };
    z = Kern.tick(triff(z, 10), []);
    assert.equal(boss(z), undefined);
    assert.equal(z.gegenstaende.filter((g) => g.typ === "grafikrechner").length, anzahl, anzahl + " Figur(en)");
  }
  const d = Kern.GEGENSTAENDE.grafikrechner;
  assert.ok(d.name === "Grafikrechner" && d.gewicht === 0 && d.wirkung.welle === 1, "fällt nie zufällig");
  assert.notEqual(Kern.FAEHIGKEITEN.taschenrechner.name, d.name);
});

const WURFRAUM = ["####################", ...Array.from({ length: 10 }, (_, j) => "#" + ".".repeat(18) + "#").map((z, j) => (j === 4 ? "#S" + z.slice(2) : z)), "####################"];
const wurf = (felder, ticks, ziel = { x: 18, y: 5.5 }, gegner = []) => {
  let z = Kern.neuesSpiel(1, { phase: "spiel", raum: WURFRAUM });
  z = { ...z, ruhe: 0, gegner, spieler: z.spieler.map((s) => ({ ...s, ...felder })) };
  z = Kern.tick(z, [{ werfen: true, ziel }]);
  const bahn = [];
  for (let t = 0; t < ticks; t++) { for (const g of z.geschosse) bahn.push({ t, x: g.x, y: g.y, g }); z = Kern.tick(z, [{}]); }
  return { z, bahn };
};
test("Wenn die Figur den Grafikrechner hat, dann fliegen ihre Flieger auf einer Sinuswelle quer zur Flugrichtung (ohne: gerade)", () => {
  const gerade = wurf({}, 40).bahn, welle = wurf({ welle: 1 }, 40).bahn;
  const y0 = gerade[0].y;
  assert.ok(gerade.every((p) => Math.abs(p.y - y0) < 1e-9), "ohne Grafikrechner gerade");
  const quer = welle.map((p) => p.y - y0);
  assert.ok(Math.max(...quer) > F.zahlRadius && Math.min(...quer) < -F.zahlRadius, "schwingt nach beiden Seiten: " + Math.min(...quer).toFixed(2) + " bis " + Math.max(...quer).toFixed(2));
  assert.ok(Math.max(...quer.map(Math.abs)) <= Kern.WELLE.amplitude + 1e-9);
  for (const p of welle) { // Ort = gerade Bahn + amplitude · sin(frequenz · t)
    const g = gerade.find((q) => q.t === p.t);
    if (g) assert.ok(Math.abs(p.y - y0 - Kern.WELLE.amplitude * Math.sin(Kern.WELLE.frequenz * (p.t + 1))) < 1e-6 && Math.abs(p.x - g.x) < 1e-9, "Tick " + p.t);
  }
});

test("Wenn der Grafikrechner mit Zielsuche, Bumerang, Durchschlag oder Kreisel zusammenkommt, dann passt es: Zielsuche trifft, der Bumerang kehrt zurück, Durchschlag trifft mehrere, der Kreisel wellt erst nach dem Loslassen", () => {
  const ziel = (id, x, y) => ({ id, typ: "vokabelheft", x, y, leben: 50, blinken: 0, aufmerksam: 999 });
  // Zielsuche: Gegner schräg neben der Wurflinie wird getroffen
  let r = wurf({ welle: 1, lenkt: 1 }, 80, { x: 18, y: 5.5 }, [ziel(1, 12.5, 8.5)]);
  assert.ok(r.z.gegner[0].leben < 50, "Zielsuche mit Welle trifft");
  // Bumerang: kommt zur Figur zurück
  r = wurf({ welle: 1, wurfart: "bumerang" }, 120);
  assert.ok(r.bahn.some((p) => p.g.bumerang && p.g.bumerang.rueck), "kehrt um");
  assert.equal(r.z.geschosse.length, 0, "ist zurück");
  // Durchschlag: zwei Gegner hintereinander
  r = wurf({ welle: 1, durchschlag: 2 }, 80, { x: 18, y: 5.5 }, [ziel(1, 8.5, 5.5), ziel(2, 13.5, 5.5)]);
  assert.ok(r.z.gegner.every((g) => g.leben < 50), "beide getroffen");
  // Kreisel: solange er kreist, ändert die Welle nichts (Zähler bleibt), danach wellt er
  r = wurf({ welle: 1, kreisel: 1 }, 60);
  const kreist = r.bahn.filter((p) => p.g.kreisel && p.g.kreisel.rest > 0);
  assert.ok(kreist.length > 5 && kreist.every((p) => p.g.welle === 0), "beim Kreisen keine Welle");
  assert.ok(r.bahn.some((p) => p.g.welle > 3), "danach wellt er");
  // Wasserbombe und Knetmine wellen nie
  for (const art of ["wasserbombe", "knetmine"]) {
    r = wurf({ welle: 1, wurfart: art, [art]: 1 }, 30);
    assert.ok(r.bahn.length > 0 && r.bahn.every((p) => !(p.g.welle > 0)), art);
  }
});

// ---- Balance ----
test("Wenn die voll ausgebaute Figur ohne Pause trifft, dann dauert der reine Schaden mindestens mindestSekunden (mit doppeltem Schaden und Ableiten und Einsetzen gerechnet) und nur knapp darüber", () => {
  const dps = hoechstwerte().dps;
  const leben = T.leben * 2; // im Mathe-Finale: endgegnerLeben 2
  const p3 = 0.33, abzug = F.kernAbzug + F.selbstAbzug;
  const gross = F.warnTicks + F.laserTicks + F.pause3, klausur = 6 * (F.schnellWarn + F.schnellLaser + F.schnellPause) + F.muedeTicks; // eine Runde der Phase 3: vier große Angriffe und die Klausur
  const anteilDoppelt = (F.doppeltTicks + F.muedeTicks) / (4 * gross + klausur);
  const dauer = (leben * (1 - p3 - abzug)) / dps + (leben * p3) / (dps * (1 + anteilDoppelt * (F.doppeltFaktor - 1)));
  assert.ok(dauer >= T.mindestSekunden && dauer < T.mindestSekunden + 1.5, "Sekunden: " + dauer.toFixed(1));
});

// ---- Koop und Gleichlauf ----
test("Wenn zwei Läufe denselben Seed haben, dann laufen sie gleich (Phase 2 und 3, auch mit 4 Figuren)", () => {
  for (const anzahl of [1, 4]) {
    const lauf1 = () => {
      let z = inPhase(kampf(3, anzahl), 1);
      z = { ...z, spieler: z.spieler.map((s, k) => ({ ...s, ...startFuer(3, k), ...hoechstwerte() })) };
      const hash = [];
      for (let t = 0; t < 3000; t++) {
        const g = boss(z);
        z = Kern.tick(z, z.spieler.map((s, k) => ({ rechts: (t + 40 * k) % 90 < 45, links: (t + 40 * k) % 90 >= 45, werfen: true, ziel: g ? { x: g.x, y: g.y } : { x: 10, y: 6 }, rolle: t % 160 === k })));
        if (z.phase === "levelup") z = Kern.tick(z, z.spieler.map(() => ({ wahl: 0 })));
        if (t % 300 === 0) hash.push(JSON.stringify([z.gegner, z.spieler.map((s) => [s.x, s.y, s.herzen])]));
      }
      return hash;
    };
    assert.deepStrictEqual(lauf1(), lauf1(), anzahl + " Figur(en)");
  }
});

// ---- Ton, Bilder ----
test("Wenn die Bilder gelesen werden, dann stehen Boss, Plus, Geteilt, leuchtender Kern und Grafikrechner in der Liste offener KI-Bilder (ins Bilder-Mapping kommen sie erst mit der Datei, #89)", () => {
  const Bilder = require("../js/bilder.js");
  const pfade = Bilder.uebersicht().map((b) => b.pfad);
  const da = (p) => fs.existsSync(require("path").join(__dirname, "..", "grafik", p)) || fs.existsSync(require("path").join(__dirname, "..", "grafik", "ki-platzhalter", p));
  const fs = require("fs");
  const offen = fs.readFileSync(require("path").join(__dirname, "..", "docs", "ki-assets-offen.md"), "utf8");
  for (const pfad of ["boss/funktionator.png", "gegner/plus.png", "gegner/geteilt.png", "gegner/leuchtkern.png", "items/grafikrechner.png"]) {
    if (da(pfad)) assert.ok(pfade.includes(pfad), "bilder.js: " + pfad);
    else assert.ok(offen.includes(pfad), "ki-assets-offen.md: " + pfad);
  }
});

test("Wenn ein ausweichender Bot (genug Herzen) kämpft, dann besiegt er den Funktionator: voll ausgebaut nicht schneller als mindestSekunden, mit mittlerem Ausbau deutlich langsamer", () => {
  const { kampf: botKampf } = require("../werkzeuge/funktionator_messung.js");
  for (const seed of [1, 2]) {
    const voll = botKampf(seed * 7919, 1, "voll", 8, undefined, 40), mittel = botKampf(seed * 7919, 1, "mittel", 8, undefined, 40);
    assert.ok(voll.sieg && voll.t >= T.mindestSekunden * 60, "voll: " + JSON.stringify(voll));
    assert.ok(mittel.t > voll.t * 1.3, "mittel dauert länger: " + JSON.stringify([voll, mittel]));
  }
});

test("Wenn der Boss springt, explodiert, ableitet oder der Kern getroffen wird, dann spielen vorhandene Töne", () => {
  const Ton = require("../js/ton.js");
  const z = inPhase(kampf(), 1, { x: 4.5, y: 4.5 });
  const sprung = mitBoss(z, { x: 14.5, y: 8.5 });
  assert.ok(Ton.ereignisse(z, sprung).includes("rueckbahn"), "Teleport");
  const vorKnall = mitBoss(z, { angriff: { stufe: "warnen", ticks: 1, nr: 0, f: { art: "gerade", m: 0, b: 0 }, flaeche: true } });
  const knall = mitBoss(z, { angriff: { stufe: "laser", ticks: 89, nr: 0, f: { art: "gerade", m: 0, b: 0 }, flaeche: true, knall: 23 } });
  assert.ok(Ton.ereignisse(vorKnall, knall).includes("alarmwelle"), "Explosion");
  assert.ok(Ton.ereignisse(z, mitBoss(z, { abgeleitet: 60 })).includes("klappe"), "bei 0: Abzug");
  const mitKern = { ...z, gegner: z.gegner.concat([{ id: 50, typ: "leuchtkern", x: 10, y: 6, leben: 4, blinken: 0 }]) };
  const getroffen = { ...mitKern, gegner: mitKern.gegner.map((g) => (g.typ === "leuchtkern" ? { ...g, leben: 3 } : g)) };
  assert.ok(Ton.ereignisse(mitKern, getroffen).includes("note"), "Kern abgeleitet");
});

test("Wenn im Koop gekämpft wird, dann ist die Pause in Phase 1 und 2 kürzer (nie kürzer als der Teleport-Vorlauf), und die Hände zielen auf jede lebende Figur (#117)", () => {
  const pause = (anzahl, k) => {
    let z = inPhase(kampf(3, anzahl), k);
    for (let t = 0; t < 2000 && !(boss(z).angriff && boss(z).angriff.stufe === "laser"); t++) z = Kern.tick(z, []);
    for (let t = 0; t < 2000 && boss(z).angriff.stufe === "laser"; t++) z = Kern.tick(z, []);
    return boss(z).angriff.ticks;
  };
  assert.equal(pause(1, 0), F.pauseTicks);
  assert.ok(pause(2, 0) < pause(1, 0) && pause(4, 0) < pause(2, 0));
  assert.ok(pause(4, 1) >= F.teleportVorlauf, "Teleport bleibt sichtbar");
  for (const anzahl of [1, 2, 4]) {
    let z = inPhase(kampf(5, anzahl), 0);
    for (let t = 0; t < 600 && !boss(z).hand; t++) z = Kern.tick(z, []);
    assert.equal(boss(z).hand.seiten.length, 2 * anzahl, "zwei Hände je Figur");
  }
});

// ---- #117: Hände, Einsetzen, Klausur ----
test("Wenn ein großer Laser beginnt, dann zielen die Hände erst sichtbar und schießen dann Ziffern, die auf dem Graphen der Handfunktion fliegen", () => {
  let z = stelle(inPhase(kampf(5), 1), 4.5, 9.5);
  for (let t = 0; t < 600 && !boss(z).hand; t++) z = ohneHelfer(Kern.tick(z, []));
  const hand = boss(z).hand;
  assert.equal(boss(z).angriff.stufe, "laser");
  assert.equal(hand.vor, F.hand.vorlauf, "die Bahn ist vorher zu sehen");
  z = lauf({ ...z, geschosse: [] }, F.hand.vorlauf);
  assert.equal(z.geschosse.filter((g) => g.muster === "ziffer").length, 0, "vorher fliegt nichts");
  let gesehen = 0;
  for (let t = 0; t < 40; t++) {
    z = Kern.tick(z, []);
    for (const g of z.geschosse.filter((q) => q.kurve)) {
      const k = g.kurve, v = wert(k.f, k.u);
      assert.ok(Math.hypot(g.x - (k.x + k.u * k.c - v * k.s), g.y - (k.y + k.u * k.s + v * k.c)) < 1e-9, "auf dem Graphen");
      gesehen++;
    }
  }
  assert.ok(gesehen > 60, "Ziffern: " + gesehen);
});

test("Wenn die Figur beim Einsetzen die richtige Zahl wählt, dann geht der Graph durch den Boss: er verliert 5 %, der Laser tut den Figuren nichts; eine falsche Zahl schießt auf sie und bringt einen Ring aus Ziffern", () => {
  let gefunden = 0;
  for (const seed of SEEDS.slice(0, 12)) {
    let z = stelle(inPhase(kampf(seed), 1, { runde: 1, x: 14.5, y: 4.5, angriff: { stufe: "pause", ticks: 1, nr: 1 } }), 4.5, 9.5);
    for (let t = 0; t < F.wegTicks + 2 && boss(z).angriff.stufe !== "wahl"; t++) z = ohneHelfer(Kern.tick(z, []));
    const a = boss(z).angriff;
    if (a.stufe !== "wahl") continue;
    gefunden++;
    assert.equal(a.karten.filter((k) => k.richtig).length, 1);
    assert.match(Kern.funktionText(a.f), /\u25a1/, "die Lücke ist zu sehen");
    for (const k of a.karten) {
      const d = abstandKurven(boss(z), Kern.funktionKurven({ ...a.f, [a.feld]: k.wert }, z.raum, 0));
      assert.ok(k.richtig ? d < T.radius : d > T.radius + F.laserBreite, "Abstand zum Boss " + d + (k.richtig ? " (richtig)" : ""));
      let y = Kern.tick({ ...stelle(z, k.x, k.y), geschosse: [] }, []);
      assert.equal(boss(y).angriff.stufe, "warnen");
      assert.equal(boss(y).angriff.f[a.feld], k.wert, "die Zahl steht in der Gleichung");
      const leben = boss(y).leben;
      y = { ...lauf({ ...y, geschosse: [] }, F.warnTicks + 1) };
      assert.equal(boss(y).leben, k.richtig ? leben - Math.ceil(maximum(y) * F.selbstAbzug) : leben);
      assert.equal(y.geschosse.filter((g) => g.muster === "ziffer").length, k.richtig ? 0 : F.ringZahl);
      const auf = Kern.funktionKurven(boss(y).angriff.f, y.raum, 0).flat()[5];
      assert.equal(Kern.funktionatorTrifft(y.raum, boss(y), { ...auf, radius: R }), !k.richtig);
    }
    const ohne = lauf(z, F.wahlTicks + 1);
    assert.ok(boss(ohne).angriff.falsch, "niemand wählt: er nimmt eine falsche");
  }
  assert.ok(gefunden >= 9, "Aufgaben: " + gefunden);
});

test("Wenn die Klausur (sechs schnelle Angriffe) vorbei ist, dann ist der Boss muedeTicks lang erschöpft: kein Angriff, kein Zahlenkreis, doppelter Schaden", () => {
  let z = inPhase(kampf(9), 2, { x: mitte.x, y: mitte.y, ringWinkel: 0, runde: 4 });
  z = stelle(z, 2.5, 10.5);
  let schnell = 0, nr = -1;
  for (let t = 0; t < 1500 && boss(z).angriff?.stufe !== "muede"; t++) {
    z = Kern.tick(z, []);
    const a = boss(z).angriff;
    if (a.stufe === "warnen" && a.nr !== nr) { nr = a.nr; schnell++; assert.equal(a.art, "schnell"); }
  }
  assert.ok(schnell >= 5, "schnelle Angriffe: " + schnell);
  assert.ok(boss(z).doppelt >= F.muedeTicks - 1);
  assert.equal(Kern.funktionatorZahlen(boss(z)).length, 0);
  const l0 = boss(z).leben;
  z = Kern.tick(triff(z, 5), []);
  assert.equal(boss(z).leben, l0 - 10);
  for (let t = 0; t < F.muedeTicks - 5; t++) { z = Kern.tick(z, []); assert.equal(boss(z).angriff.stufe, "muede"); }
});
