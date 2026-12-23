// #27 Kern rechnet auf allen Geräten gleich: nur Rechenarten, die der Standard genau festlegt.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Kern = require("../js/kern.js");

const nahe = (a, b, eps) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

// Kommentare entfernen, ohne in Texten zu stolpern ("//" in einem String ist kein Kommentar). Der Inhalt von Texten wird geleert (Math.sin in einer Meldung ist harmlos; Math["sin"] fällt durch das Fehlen von „Math.“ auf).
function ohneKommentare(text) {
  let aus = "", i = 0;
  while (i < text.length) {
    const c = text[i], n = text[i + 1];
    if (c === "/" && n === "/") { while (i < text.length && text[i] !== "\n") i++; }
    else if (c === "/" && n === "*") { i = text.indexOf("*/", i + 2); i = i < 0 ? text.length : i + 2; }
    else if (c === '"' || c === "'" || c === "`") { let k = i + 1; while (k < text.length && text[k] !== c) k += text[k] === "\\" ? 2 : 1; aus += c + c; i = k + 1; }
    else { aus += c; i++; }
  }
  return aus;
}
// Erlaubnisliste: nur diese Math-Teile rechnen auf jedem Gerät gleich (der Standard legt sie genau fest) oder sind Konstanten.
const ERLAUBT = ["sqrt", "floor", "ceil", "abs", "max", "min", "sign", "imul", "round", "trunc", "PI", "SQRT1_2"];
const VERBOTEN = [
  [/\bMath\b(?!\s*\.\s*[A-Za-z_])/, "Math ohne direkten Namen dahinter (Math[...], = Math, {...} = Math)"],
  [/\bperformance\b|\bDate\b|\bglobalThis\b|\bwindow\b|\bself\b|\beval\b|\bFunction\s*\(/, "Uhr oder Umweg über das globale Objekt"],
  [/\.\s*(toFixed|toPrecision|toLocaleString|localeCompare|toExponential)\b|\bIntl\b/, "geräteabhängige Zahlen- oder Textformatierung"],
  [/\*\*/, "Potenz-Operator"],
];
const pruefeRechnung = (datei) => {
  const code = ohneKommentare(fs.readFileSync(path.join(__dirname, "..", "js", datei), "utf8"));
  const unerlaubt = [...code.matchAll(/\bMath\s*\.\s*([A-Za-z_0-9]+)/g)].map((m) => m[1]).filter((n) => !ERLAUBT.includes(n));
  const verboten = VERBOTEN.filter(([muster]) => muster.test(code)).map(([, was]) => was);
  return { unerlaubt, verboten };
};

for (const datei of ["kern.js", "dunkel-kern.js", "gleichschritt.js"]) {
  test("Wenn js/" + datei + " geprüft wird, dann kommen nur erlaubte Math-Teile vor und keine Uhr, kein Alias, keine Zahlenformatierung", () => {
    const r = pruefeRechnung(datei);
    assert.deepEqual(r.unerlaubt, [], "nicht erlaubt: Math." + r.unerlaubt);
    assert.deepEqual(r.verboten, []);
  });
}

test("Wenn der Wächter Beispiele prüft, dann erkennt er die Umgehungen (Alias, Destrukturierung, Klammer-Zugriff, Uhr, toFixed) und lässt Kommentare in Ruhe", () => {
  const pruefe = (code) => { const c = ohneKommentare(code); return [...c.matchAll(/\bMath\s*\.\s*([A-Za-z_0-9]+)/g)].some((m) => !ERLAUBT.includes(m[1])) || VERBOTEN.some(([m]) => m.test(c)); };
  for (const schlecht of ["const M = Math; M.sin(1)", "const { cos } = Math;", "Math['hypot'](1, 2)", "Math.sin(1)", "Math . atan2(1, 2)", "performance.now()", "Date.now()", "x.toFixed(3)", "a ** 2", "n.toLocaleString()", "'a//b'; Math.pow(1, 2)", "s.localeCompare(t)", "new Intl.NumberFormat()"]) assert.equal(pruefe(schlecht), true, schlecht);
  for (const gut of ["Math.sqrt(2) + Math.floor(1.5) + Math.PI", "// Math.sin(1)\nx = 1", "/* Date.now() */ x = 2", "const s = 'Math.sin ist verboten'", "Math.imul(a, b) + Math.SQRT1_2 + Math.trunc(x)"]) assert.equal(pruefe(gut), false, gut);
});

test("Wenn sinus und kosinus über den benötigten Bereich laufen, dann weichen sie höchstens 1e-12 von Math.sin/Math.cos ab", () => {
  const { sinus, kosinus } = Kern.HILFEN;
  let schlimmsterS = 0, schlimmsterC = 0;
  for (let w = -50; w <= 50; w += 0.0137) {
    schlimmsterS = Math.max(schlimmsterS, Math.abs(sinus(w) - Math.sin(w)));
    schlimmsterC = Math.max(schlimmsterC, Math.abs(kosinus(w) - Math.cos(w)));
  }
  assert.ok(schlimmsterS < 1e-12, "sinus " + schlimmsterS);
  assert.ok(schlimmsterC < 1e-12, "kosinus " + schlimmsterC);
  assert.equal(sinus(0), 0);
});

test("Wenn laenge gerechnet wird, dann ist es die Wurzel aus der Summe der Quadrate", () => {
  assert.equal(Kern.HILFEN.laenge(3, 4), 5);
  assert.equal(Kern.HILFEN.laenge(0, 0), 0);
});

const kampfraum = () => {
  const z = Array.from({ length: 12 }, (_, j) => (j === 0 || j === 11 ? "#".repeat(20) : "#" + ".".repeat(18) + "#")).map((s) => s.split(""));
  z[5][3] = "S"; z[5][16] = "B"; z[5][19] = "X";
  return z.map((s) => s.join(""));
};
const kampf = (ziel) => {
  const z = Kern.neuesSpiel(1, { phase: "spiel", ebene: 0, raum: kampfraum() });
  const spieler = z.spieler.map((s) => ({ ...s, herzen: 99, herzenMax: 99, y: ziel ? ziel.y : s.y }));
  return { ...z, ruhe: 0, spieler };
};
// Tickt, bis neue Geschosse der Glocke da sind (Welle Nr. wellenNr, von 1 an); liefert Zustand davor und danach
function bisWelle(z, wellenNr) {
  let gesehen = 0;
  for (let n = 0; n < 1500; n++) {
    const neu = Kern.tick(z, [{}]);
    if (neu.geschosse.length - z.geschosse.length >= 3) { gesehen++; if (gesehen === wellenNr) return { vorher: z, nachher: neu }; }
    z = neu;
  }
  throw new Error("keine Welle");
}
const neue = (w) => w.nachher.geschosse.slice(w.vorher.geschosse.length);

// Die erste Welle eines Musters der Art "art": die Glocke steht in der ersten Phase mit diesem Muster und greift sofort mit ihm an
function welleVon(art) {
  const T = Kern.GEGNERTYPEN.schulglocke, namen = Object.keys(T.phasen);
  const k = namen.findIndex((n) => T.phasen[n].folge.some((f) => f.art === art));
  const i = T.phasen[namen[k]].folge.findIndex((f) => f.art === art);
  const leben = k === 0 ? T.leben : Math.floor(T.leben * T.phasen[namen[k]].unter) - 1;
  const z = kampf();
  const start = { ...z, gegner: z.gegner.map((g) => ({ ...g, leben, phase: namen[k], folgeNr: i, abklingzeit: 0, rufIn: 5000 })) };
  return { w: bisWelle(start, 1), p: T.phasen[namen[k]], f: T.phasen[namen[k]].folge[i] };
}

test("Wenn die Glocke einen Ring wirft, dann haben alle Geschosse das Tempo aus dem Datensatz (1e-9) und gleichmäßig verteilte Richtungen", () => {
  const { w, p, f } = welleVon("ring");
  const g = neue(w);
  assert.equal(g.length, f.n);
  for (const s of g) nahe(Math.hypot(s.vx, s.vy), p.geschossTempo, 1e-9);
  const winkel = g.map((s) => Math.atan2(s.vy, s.vx)).sort((a, b) => a - b);
  for (let k = 0; k < winkel.length; k++) {
    const naechster = k + 1 < winkel.length ? winkel[k + 1] : winkel[0] + 2 * Math.PI;
    nahe(naechster - winkel[k], 2 * Math.PI / f.n, 1e-9);
  }
});

test("Wenn die Glocke einen Fächer wirft, dann zeigt das mittlere Geschoss auf die Figur und die Nachbarn stehen im Fächerwinkel daneben", () => {
  const { w, p, f } = welleVon("faecher");
  const g = neue(w);
  assert.equal(g.length, f.n);
  const glocke = w.vorher.gegner.find((x) => x.typ === "schulglocke");
  const figur = w.vorher.spieler[0];
  const zielWinkel = Math.atan2(figur.y - glocke.y, figur.x - glocke.x);
  const mitte = g[(f.n - 1) / 2];
  nahe(Math.atan2(mitte.vy, mitte.vx), zielWinkel, 1e-9);
  nahe(Math.hypot(mitte.vx, mitte.vy), p.geschossTempo, 1e-9);
  nahe(Math.atan2(g[0].vy, g[0].vx), zielWinkel - ((f.n - 1) / 2) * f.winkel, 1e-9);
});

// ===== Gleichlauf-Seite: derselbe Code wie im Browser =====
const Gleichlauf = require("../werkzeuge/gleichlauf.js");

// Der feste Code: so lange der Kern und die Läufe gleich bleiben, ist er in Node und in jedem Browser derselbe.
// Ändert sich der Kern, ändert sich der Code. Dann in Firefox (und auf dem iPad) werkzeuge/gleichlauf.html öffnen, vergleichen und den neuen Wert hier eintragen.
const FESTER_CODE = "085F2353";

test("Wenn der Gleichlauf-Lauf zweimal gespielt wird, dann ist der Code gleich und achtstellig", () => {
  const a = Gleichlauf.alle(Kern), b = Gleichlauf.alle(Kern);
  assert.match(a.code, /^[0-9A-F]{8}$/);
  assert.equal(a.code, b.code);
});

test("Wenn der Gleichlauf-Lauf gespielt wird, dann liefert der Kern den festen Code (sonst: Kern geändert)", () => {
  assert.equal(Gleichlauf.alle(Kern).code, FESTER_CODE, "Kern geändert: in Firefox neu prüfen (werkzeuge/gleichlauf.html), Wert hier eintragen");
});

test("Wenn der Gleichlauf-Lauf gespielt wird, dann kommen die Fälle vor, die auseinanderlaufen könnten (Kennzahlen)", () => {
  const { laeufe } = Gleichlauf.alle(Kern);
  const summe = (feld) => laeufe.reduce((n, l) => n + l.kenn[feld], 0);
  const lauf = (name) => laeufe.find((l) => l.name === name);
  assert.ok(laeufe.some((l) => l.raumwechsel > 10), "Raumwechsel");
  assert.ok(summe("ebenenwechsel") >= 1, "Stockwerkwechsel über die Treppe: " + summe("ebenenwechsel"));
  const serien = lauf("Serien, Etage").kenn;
  assert.ok(serien.stern >= 3 && serien.metro >= 2 && serien.pose >= 2 && serien.fleiss >= 1, "Serien (#64): Sternchenheft, Metronom, Siegerpose, Fleißkärtchen kommen vor: " + JSON.stringify(serien));
  assert.ok(lauf("Treppe").kenn.spitzer > 100, "Gegnertyp spitzer im Raum");
  const gross = lauf("Große Räume").kenn; // #82
  assert.ok(gross.grossFigur > 200 && gross.grossWeit > 100, "große Räume: Figuren, Gegner und Geschosse jenseits von x = 20 / y = 12: " + JSON.stringify([gross.gross, gross.grossFigur, gross.grossWeit]));
  assert.ok(lauf("Große Räume").raumwechsel > 10, "Raumwechsel in und aus großen Räumen");
  const drei = lauf("Drei Figuren, Etage"), vier = lauf("Vier Figuren, Etage"); // #95
  assert.ok(drei.ende.includes("3 Figur") && vier.ende.includes("4 Figur"), drei.ende + " / " + vier.ende);
  assert.ok(drei.kenn.anteil > 500 && drei.kenn.maxGegner >= 12 && vier.kenn.anteil > 500 && vier.kenn.maxGegner >= 24, "volle Räume: " + JSON.stringify([drei.kenn.anteil, drei.kenn.maxGegner, vier.kenn.anteil, vier.kenn.maxGegner]));
  const vierSchatz = lauf("Vier Figuren, Schatzraum").kenn;
  assert.ok(vierSchatz.aufgehoben >= 2 && vierSchatz.gesperrt > 10, "Schätze zu viert, Sperre: " + JSON.stringify([vierSchatz.aufgehoben, vierSchatz.gesperrt]));
  assert.ok(lauf("Vier Figuren, Glocke").kenn.alarm > 100, "Glocke zu viert über die erste Phase hinaus");
  const raus = lauf("Vier Figuren, Kiosk und Aussteiger"); // #98
  assert.ok(raus.kenn.raus > 1500 && raus.kenn.wareDrei > 10 && raus.kenn.kauf >= 2, "Aussteiger, mehr Ware: " + JSON.stringify([raus.kenn.raus, raus.kenn.wareDrei, raus.kenn.kauf, raus.ende]));
  assert.ok(lauf("Easy Mode, Etage").kenn.halbesHerz > 100 && lauf("Easy Mode, Etage").kenn.treffer >= 2, "Easy Mode (#83): halbe Herzen nach Treffern: " + JSON.stringify([lauf("Easy Mode, Etage").kenn.halbesHerz, lauf("Easy Mode, Etage").kenn.treffer]));
  assert.ok(lauf("Easy Mode, Glocke").maxGeschosse > 10 && lauf("Easy Mode, Glocke").kenn.alarm > 100, "Easy Mode (#83): die Glocke wirft und wechselt die Phase");
  assert.ok(lauf("Glocke, Alarm").kenn.alarm > 100, "Glocke in einer späteren Phase (nicht der ersten)");
  assert.ok(lauf("Glocke, Spirale").kenn.alarm > 100, "Glocke bis in die dritte Phase");
  assert.ok(lauf("Glocke, Finale").kenn.alarm > 100, "Glocke im Finale");
  assert.ok(laeufe.some((l) => l.maxGeschosse > 20), "die Glocke wirft Geschosse");
  assert.ok(summe("freischaltung") >= 1, "eine Freischaltung");
  assert.ok(lauf("Glocke, Sieg").kenn.sieg >= 1, "ein Sieg (am Ausgang des Mathe-Finales, #97)");
  assert.ok(lauf("Schulwechsel 3 zum Finale").kenn.schulwechsel >= 1 && lauf("Schulwechsel 3 zum Finale").kenn.sieg === 0, "von Schule 3 ins Mathe-Finale, kein Sieg (#97)");
  assert.ok(lauf("Mathe-Finale, EG").raumwechsel >= 1, "Räume im Mathe-Finale (#97)");
  assert.ok(lauf("Schulwechsel").kenn.schulwechsel >= 1 && lauf("Schulwechsel").kenn.sieg === 0, "der Wechsel von Schule 1 in Schule 2, kein Sieg");
  assert.ok(lauf("Schulwechsel").raumwechsel >= 1 && /Ebene 2/.test(lauf("Schulwechsel").ende), "danach geht der Lauf in Schule 2 weiter (Räume, 2. OG)");
  assert.equal(lauf("Glocke, Sieg").kenn.schulwechsel, 0, "der Neustart nach dem Sieg zählt nicht als Wechsel");
  assert.ok(lauf("Schule 2, Etage 1").kenn.elite > 100, "verstärkte Gegner im Raum (Schule 2)");
  assert.ok(lauf("Schule 2, Etage 2").kenn.geteilt > 10, "kleine Hefte nach dem Teilen, über mehrere Ticks: " + lauf("Schule 2, Etage 2").kenn.geteilt);
  assert.ok(lauf("Neue Gegner").kenn.strahl > 10, "Strahl des Beamers");
  for (const name of ["Stromausfall", "Feueralarm", "Vertretung", "Frisch gewischt", "Hitzefrei"]) { // #104
    const k = lauf("Ereignis, " + name).kenn;
    assert.ok(k.ereignis > 200 && k.ereignisGeschafft === 1, name + ": " + JSON.stringify([k.ereignis, k.ereignisGeschafft]));
  }
  assert.ok(lauf("Ereignis, Frisch gewischt").kenn.rutscht > 200, "Rutschen auf nassem Boden (#104)");
  assert.ok(lauf("Eigener Seed").raumwechsel > 10, "Lauf mit eigenem Seed (#103)");
  assert.ok(lauf("Neue Gegner").kenn.rollen > 10, "Basketball rollt");
  assert.ok(lauf("Neue Gegner").kenn.lachen > 10, "Lachen des Farbtopfs");
  assert.ok(lauf("Schule 3, Notenblätter").kenn.noten > 10, "Noten des Notenblatts im Takt (#75)");
  assert.ok(lauf("Schule 3, Reagenzgläser").kenn.warnen > 10 && lauf("Schule 3, Reagenzgläser").kenn.pfuetze > 10, "Reagenzglas warnt, Pfütze mit Schaden liegt (#75)");
  assert.ok(lauf("Schule 3, Bücherstapel").kenn.schatten > 10 && lauf("Schule 3, Bücherstapel").kenn.kippt > 5, "Bücherstapel: Schatten, dann Kippen (#75)");
  assert.ok(lauf("Schule 3, Bibliothek").kenn.elite > 100, "verstärkte Gegner in Schule 3 (#75)");
  assert.ok(lauf("Ballmaschine").kenn.ball > 10, "Bälle der Ballmaschine unterwegs");
  assert.ok(lauf("Ballmaschine, Netzangriff").kenn.netz > 10, "Netz der Ballmaschine unterwegs");
  assert.ok(lauf("Ballmaschine, Matchball").kenn.netz > 10, "Netz bis ins Finale");
  const uhr = lauf("Turmuhr").kenn, uhr1 = lauf("Turmuhr, ein Spieler").kenn;
  assert.ok(uhr.uhrZeiger > 100 && uhr.uhrGlocke > 100 && uhr.uhrSchlag > 20 && uhr.uhrRad > 100 && uhr.uhrOffen > 100, "Turmuhr (#76): Strahl, Schatten, Schlag, Zahnräder, offene Klappe: " + JSON.stringify(uhr));
  assert.ok(uhr1.uhrZeiger > 100 && uhr1.uhrOffen > 100, "Turmuhr mit einer Figur");
  assert.ok(lauf("Turmuhr, Doppelzeiger").kenn.uhrZwei > 100, "zwei Zeiger unter 50 %");
  assert.ok(lauf("Turmuhr, Mitternacht").kenn.uhrSchlag > 50 && lauf("Turmuhr, Mitternacht").kenn.uhrZwei > 100, "Dauer-Glockenschläge und zwei Zeiger unter 20 %");
  const fn = lauf("Funktionator").kenn, fnW = lauf("Funktionator, Phasenwechsel").kenn;
  assert.ok(fn.fnWarn > 300 && fn.fnLaser > 500, "Funktionator (#85): Warnlinie und Laser: " + JSON.stringify([fn.fnWarn, fn.fnLaser]));
  assert.ok(fnW.fnPhase2 > 1000 && fnW.fnSchutz >= Kern.FUNKTIONATOR.unverwundbarTicks && fnW.fnSchutz % Kern.FUNKTIONATOR.unverwundbarTicks === 0, "Funktionator (#85): Phasenwechsel mit je 2 s Schutz: " + JSON.stringify([fnW.fnPhase2, fnW.fnSchutz]));
  const fnT = lauf("Funktionator, Teleport").kenn, fnE = lauf("Funktionator, Endspurt").kenn;
  assert.ok(fnT.fnTeleport > 150 && fnT.fnSprung >= 3 && fnT.fnKern > 100 && fnT.fnHelfer > 200, "Funktionator (#97), Phase 2: " + JSON.stringify([fnT.fnTeleport, fnT.fnSprung, fnT.fnKern, fnT.fnHelfer]));
  assert.ok(fnE.fnRing > 1000 && fnE.fnPaar > 600 && fnE.fnKnall >= 2 * Kern.FUNKTIONATOR.explosionTicks - 2 && fnE.fnDoppelt > 300 && fnE.fnWelle > 300, "Funktionator (#97), Phase 3: " + JSON.stringify([fnE.fnRing, fnE.fnPaar, fnE.fnKnall, fnE.fnDoppelt, fnE.fnWelle]));
  assert.ok(summe("rausch") >= 300, "Ticks im Power-Rausch (#36): " + summe("rausch"));
  assert.ok(summe("rolle") >= 50, "Ausweichrollen der Bots (#53): " + summe("rolle"));
  assert.ok(summe("rueckflieger") > 100 && summe("nahflieger") > 100 && summe("waelzerflieger") > 100, "Werte-Items (#55): Flieger nach hinten, Nahwurf, großer Flieger: " + summe("rueckflieger") + "/" + summe("nahflieger") + "/" + summe("waelzerflieger"));
  assert.ok(summe("rueckstoss") > 0, "Ticks mit zurückgestoßenem Gegner (#38): " + summe("rueckstoss"));
  assert.ok(lauf("Fundstücke").kenn.fundstueck >= 6 && lauf("Fundstücke im Bossraum").kenn.fundstueck >= 4, "seltene Fundstücke (#40) aufgehoben, auch mit dem Endgegner im Raum");
  assert.ok(lauf("Glocke, Sieg").kenn.beute >= 1 && summe("beute") >= 2, "Beute der Endgegner (#52) fällt: " + summe("beute"));
  assert.ok(lauf("Wurfart, Bumerang und Fernlenkung").kenn.bumerang >= 50 && lauf("Wurfart im Bossraum").kenn.bumerang >= 50, "Bumerang auf dem Rückweg (#56): " + summe("bumerang"));
  assert.ok(lauf("Wurfart, Kreisel und Schweben").kenn.kreisel >= 50 && lauf("Wurfart, Kreisel und Schweben").kenn.schwebe >= 20, "Kreisel und Schwebe-Flieger (#56): " + summe("kreisel") + " / " + summe("schwebe"));
  assert.ok(lauf("Begleiter, Nachbar und Maskottchen").kenn.puffer >= 2000 && lauf("Begleiter, Nachbar und Maskottchen").kenn.nachbar >= 100 && lauf("Begleiter, Nachbar und Maskottchen").kenn.gefangen >= 1, "Begleiter (#63): Puffer, Wurf des Banknachbarn, Maskottchen fängt: " + summe("puffer") + " / " + summe("nachbar") + " / " + summe("gefangen"));
  assert.ok(lauf("Begleiter, Radiergummi-Kreis").kenn.radiert >= 1 && lauf("Begleiter im Bossraum").kenn.radiert >= 5, "Radiergummi-Kreis (#63) trifft, auch den Endgegner: " + summe("radiert"));
  assert.ok(lauf("Objekte, Durchsage und Stinkbombe").kenn.marke >= 20 && lauf("Objekte, Durchsage und Stinkbombe").kenn.knall >= 5, "Zielmarken schlagen ein (#68)");
  assert.ok(lauf("Objekte, Attrappe und Ordner").kenn.attrappe >= 10 && lauf("Objekte, Attrappe und Ordner").kenn.schild >= 10 && lauf("Objekte, Attrappe und Ordner").kenn.koeder > 300, "Attrappe und Ordner (#68)");
  assert.ok(lauf("Objekte, Automat und Schwarm").kenn.automat >= 10 && lauf("Objekte, Automat und Schwarm").kenn.schwarm > 100, "Automat und Schwarm (#68)");
  assert.ok(lauf("Objekte im Bossraum").kenn.marke >= 10 && lauf("Objekte im Bossraum").kenn.attrappe >= 10, "Raum-Objekte im Bossraum (#68)");
  assert.ok(lauf("Wurfart, Aufladewurf").kenn.lade >= 50, "aufgeladener Wurf (#56): " + summe("lade"));
  assert.ok(lauf("Flächen, Wasserbombe").kenn.knall >= 20 && lauf("Flächen im Bossraum").kenn.knall >= 20 && lauf("Flächen, Knetmine").kenn.knall >= 3 && lauf("Flächen, Knetmine").kenn.mine >= 100, "Knalle der Wasserbombe und Knetmine (#57): " + summe("knall") + " / " + summe("mine"));
  assert.ok(lauf("Flächen, Spritze, Kabelsalat und Klecks").kenn.spritzer >= 100 && summe("blitz") >= 10 && summe("klecks") >= 10, "Spritzer, Blitze und Klecks (#57): " + summe("spritzer") + " / " + summe("blitz") + " / " + summe("klecks"));
  assert.ok(summe("fern") >= 20, "gelenkte Flieger (#56): " + summe("fern"));
  assert.ok(summe("sprint") >= 20 && summe("rempelt") >= 10, "Flurrennen und Rempeln (#62): " + summe("sprint") + " / " + summe("rempelt"));
  assert.ok(summe("gekippt") >= 1 && lauf("Knappe Sache im Bossraum").kenn.knappt >= 1 && lauf("Rollen-Items, Rempeln und Gleiten").kenn.gleiten >= 50, "Pult gekippt, Knappe Sache, Gleitsocken (#62): " + summe("gekippt") + " / " + summe("knappt") + " / " + summe("gleiten"));
  assert.ok(lauf("Koop, vereinte Freischaltungen").kenn.vereint === 3 && lauf("Koop, vereinte Freischaltungen").kenn.vereintImRaum > 100, "vereinte Freischaltungen aus beiden Listen (#19): " + lauf("Koop, vereinte Freischaltungen").kenn.vereintImRaum);
  assert.ok(summe("schutzbruch") >= 2 && summe("notbrot") >= 1 && summe("rettung") >= 1, "Rettung und Risiko (#65): Schutz " + summe("schutzbruch") + ", Notfall-Pausenbrot " + summe("notbrot") + ", Entschuldigung " + summe("rettung"));
  assert.ok(lauf("Aktiv IV, Taschengeld und Snack").kenn.kauf >= 10 && lauf("Aktiv IV, Taschengeld und Snack").kenn.konfetti >= 10, "Münzen ausgegeben, Konfetti-Ring (#69): " + summe("konfetti"));
  assert.ok(lauf("Aktiv IV, Klassensprecher").kenn.team >= 100, "verbündeter Gegner (#69): " + summe("team"));
  assert.ok(lauf("Aktiv IV, Bossraum").kenn.konfetti >= 5 && lauf("Aktiv IV, Fundbüro und Zettelpost").kenn.aktiv >= 10, "Bossraum und Fundbüro/Zettelpost (#69)");
  const rush = lauf("Boss Rush").kenn, rush4 = lauf("Vier Figuren, Boss Rush im Easy Mode").kenn;
  assert.ok(rush.rushKaempfe === 4 && rush.rushFertig === 1 && rush.rushPause > 600 && rush.rushWahl >= 3, "Boss Rush (#96): alle vier Kämpfe, Pausen, Belohnungen, Ergebnis: " + JSON.stringify([rush.rushKaempfe, rush.rushFertig, rush.rushPause, rush.rushWahl]));
  assert.ok(rush4.rushKaempfe >= 2 && rush4.rushAufstehen >= 1 && rush4.vorbei >= 1 && rush4.raus > 1000, "Boss Rush zu viert (#96): Aufstehen nach dem Kampf, ein Ausstieg, Niederlage: " + JSON.stringify([rush4.rushKaempfe, rush4.rushAufstehen, rush4.vorbei, rush4.raus]));
  assert.ok(summe("levelup") >= 3, "Level-ups mit Wahl");
  assert.ok(summe("treffer") >= 10, "Treffer auf Figuren");
  assert.ok(summe("vorbei") >= 1 && summe("neustart") >= 1, "Run vorbei und Neustart mit beiden Figuren");
  assert.ok(lauf("Vier Figuren, die Schule selbst").maxGeschosse > 10 && lauf("Dark Mode").kenn.maxGegner >= 10 && lauf("Dark Mode, Turmuhr").kenn.treffer >= 1, "Dark Mode (#113): die Schule wirft Papier, volle Räume, Endgegner treffen");
  assert.ok(laeufe.filter((l) => l.name !== "Etage 4 (1 Figur)" && l.name !== "Turmuhr, ein Spieler").every((l) => (/^(Drei|Vier) Figuren/.test(l.name) ? /[34] Figur/ : /2 Figur/).test(l.ende)), "Läufe zu zweit enden mit zwei Figuren (#95: zu dritt und zu viert mit drei und vier)");
});

test("Wenn `node werkzeuge/gleichlauf.js` läuft, dann gibt es denselben Code aus", () => {
  const aus = require("node:child_process").execFileSync(process.execPath, [path.join(__dirname, "..", "werkzeuge", "gleichlauf.js")], { encoding: "utf8" });
  assert.equal(aus.trim(), Gleichlauf.alle(Kern).code);
});
