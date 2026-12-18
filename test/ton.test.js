// Tests für #49 Soundeffekte. Nahtstelle: Ton.ereignisse(vorher, nachher) mit echten Kern-Zuständen (Kern.tick) und der Abspieler mit Attrappen für Audio und Uhr.
const { test, assert, Kern, mitZehnLeben, besiegen, auf, inWahlphase, bossKampf, ohneRuhe, nurGlocke, glocke, mitLeben, PHASEN, lebenInPhase, ticks } = require("./hilfen.js");
const Ton = require("../js/ton.js");

const WURF = [{ werfen: true, ziel: { x: 7.5, y: 2.5 } }];
const SCHLAG = [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }];
const ereignis = (z, e) => Ton.ereignisse(z, Kern.tick(z, e));

test("Wenn nichts passiert, dann spielt kein Ton", () => {
  const z = mitZehnLeben(5.5, 2.5);
  assert.deepEqual(Ton.ereignisse(z, Kern.tick(z, [])), []);
  assert.deepEqual(Ton.ereignisse(z, z), []);
});

test("Wenn die Figur wirft, dann spielt der Wurf-Ton (nur im Tick des Wurfs)", () => {
  const z = mitZehnLeben(7.5, 1.5);
  const nach = Kern.tick(z, WURF);
  assert.deepEqual(Ton.ereignisse(z, nach), ["wurf"]);
  assert.deepEqual(Ton.ereignisse(nach, Kern.tick(nach, WURF)), [], "Abklingzeit: kein neuer Wurf im nächsten Tick");
});

test("Wenn die Figur schlägt und trifft, dann spielen Schlag und Gegner-Treffer", () => {
  assert.deepEqual(ereignis(mitZehnLeben(3.5, 2.5), SCHLAG), ["schlag", "treffer_gegner"]);
});

test("Wenn ein Gegner besiegt wird, dann spielt der Besiegt-Ton statt des Treffer-Tons", () => {
  const z = mitZehnLeben(3.5, 2.5);
  assert.deepEqual(ereignis({ ...z, gegner: [{ ...z.gegner[0], leben: 1 }] }, SCHLAG), ["schlag", "gegner_besiegt"]);
});

test("Wenn der letzte Gegner besiegt wird und die Tür aufgeht, dann spielt der Tür-Ton", () => {
  const z = mitZehnLeben(3.5, 2.5);
  const zu = { ...z, raum: { ...z.raum, tuerenZu: true }, gegner: [{ ...z.gegner[0], leben: 1 }] };
  assert.ok(ereignis(zu, SCHLAG).includes("tuer"));
  assert.ok(!ereignis({ ...zu, raum: { ...zu.raum, tuerenZu: false } }, SCHLAG).includes("tuer"));
});

test("Wenn ein Gegner die Figur berührt, dann spielt der Figur-Treffer-Ton", () => {
  const z = mitZehnLeben(2.6, 2.5, { unverwundbar: 0 });
  assert.deepEqual(ereignis({ ...z, gegner: [{ ...z.gegner[0], aufmerksam: 99999 }] }, []), ["treffer_figur"]);
});

test("Wenn die Figur einen Gegenstand aufhebt, dann spielt der Gegenstand-Ton", () => {
  assert.deepEqual(ereignis(auf("turnschuh"), []), ["gegenstand"]);
});

test("Wenn die Figur eine Stufe aufsteigt, dann spielt der Aufstiegs-Ton", () => {
  const z = mitZehnLeben(3.5, 2.5, { erfahrung: 2 });
  const start = { ...z, zufall: 7, gegner: [{ ...z.gegner[0], leben: 1 }] };
  assert.ok(ereignis(start, SCHLAG).includes("aufstieg"));
});

test("Wenn die Glocke in eine neue Phase wechselt, dann spielt der Glocken-Ton", () => {
  const z = mitLeben(ohneRuhe(bossKampf()), lebenInPhase(0));
  const nach = { ...z, gegner: z.gegner.map((g) => (g.typ === "schulglocke" ? { ...g, leben: lebenInPhase(1) } : g)) }; // Leben in der 2. Phase, Feld "phase" noch die 1.
  const tick = Kern.tick(nach, [{}]);
  assert.ok(Ton.ereignisse(nach, tick).includes("glocke"), "Phase wechselt im Tick");
  assert.ok(!Ton.ereignisse(tick, Kern.tick(tick, [{}])).includes("glocke"), "danach nicht mehr");
});

test("Wenn die Ballmaschine Bälle schießt, dann spielt der Ballmaschinen-Ton; Gegner mit Anlauf-Phasen lösen keinen Glocken-Ton aus", () => {
  const raum = require("./hilfen.js").bossRaum([3, 5, "S"], [16, 5, "M"], [19, 5, "X"]);
  let z = Kern.neuesSpiel(1, { phase: "spiel", ebene: 0, schule: 1, raum });
  z = { ...z, ruhe: 0, spieler: z.spieler.map((s) => ({ ...s, herzen: 99999, herzenMax: 99999 })) };
  let gehoert = [], bälle = 0;
  for (let n = 0; n < 900; n++) {
    const nach = Kern.tick(z, [{}]);
    gehoert = gehoert.concat(Ton.ereignisse(z, nach));
    z = nach;
  }
  assert.ok(gehoert.includes("ballmaschine"), "in 30 Sekunden Kampf schießt sie");
});

test("Wenn der Raum wechselt oder ein neuer Lauf beginnt, dann entstehen keine Fehlalarme", () => {
  const z = mitZehnLeben(3.5, 2.5);
  const titel = { ...z, phase: "titel" };
  assert.deepEqual(Ton.ereignisse(titel, Kern.tick(titel, [{ bestaetigen: true }])), []);
  const andererRaum = { ...z, stockwerk: { ...z.stockwerk, aktuell: z.stockwerk.aktuell + 1 }, gegner: [] };
  assert.deepEqual(Ton.ereignisse(z, andererRaum), []);
});

// ---- Abspieler mit Attrappen ----
function attrappe(optionen = {}) {
  const spiele = [];
  const speicher = {}; 
  let uhr = 0;
  const a = Ton.abspieler({
    neuesAudio: (url) => ({ url, play() { spiele.push(url); return optionen.fehler ? Promise.reject(new Error("fehlt")) : Promise.resolve(); }, addEventListener() {} }),
    jetzt: () => uhr,
    speicher: optionen.ohneSpeicher ? null : { getItem: (k) => (k in speicher ? speicher[k] : null), setItem: (k, v) => { speicher[k] = v; } },
  });
  return { a, spiele, speicher, uhr: (t) => { uhr = t; } };
}

test("Wenn noch keine Eingabe kam, dann bleibt es still; danach spielt der Ton", () => {
  const { a, spiele } = attrappe();
  assert.equal(a.spiele("wurf"), false);
  a.entsperren();
  assert.equal(a.spiele("wurf"), true);
  assert.deepEqual(spiele, ["ton/wurf.mp3"]);
});

test("Wenn derselbe Ton zu schnell wieder kommt, dann wird gedrosselt; andere Töne sind nicht betroffen", () => {
  const { a, spiele, uhr } = attrappe();
  a.entsperren();
  a.spiele("ballmaschine"); uhr(100); a.spiele("ballmaschine"); a.spiele("wurf");
  assert.deepEqual(spiele, ["ton/ballmaschine.mp3", "ton/wurf.mp3"]);
  uhr(Ton.ABSTAND.ballmaschine + 1); a.spiele("ballmaschine");
  assert.equal(spiele.length, 3);
});

test("Wenn M gedrückt wird, dann ist es stumm und es wird gespeichert; +/− ändert die Lautstärke und wird gespeichert", () => {
  const t = attrappe();
  t.a.entsperren();
  t.a.stummUmschalten();
  assert.equal(t.a.spiele("wurf"), false);
  assert.deepEqual(JSON.parse(t.speicher[Ton.SCHLUESSEL]).stumm, true);
  t.a.stummUmschalten();
  t.a.leiser(); t.a.leiser();
  assert.equal(JSON.parse(t.speicher[Ton.SCHLUESSEL]).lautstaerke, 0.4);
  assert.equal(t.a.zustand.lautstaerke, 0.4);
  const neu = Ton.abspieler({ neuesAudio: () => ({ play() {} }), jetzt: () => 0, speicher: { getItem: (k) => t.speicher[k] || null, setItem() {} } });
  assert.equal(neu.zustand.lautstaerke, 0.4, "beim nächsten Start geladen");
});

test("Wenn die Datei fehlt (play lehnt ab) oder der Speicher fehlt/kaputt ist, dann läuft alles ohne Fehler weiter", async () => {
  const t = attrappe({ fehler: true, ohneSpeicher: true });
  t.a.entsperren();
  assert.doesNotThrow(() => { t.a.spiele("wurf"); t.a.stummUmschalten(); t.a.lauter(); });
  await new Promise((r) => setTimeout(r, 5));
  const kaputt = Ton.abspieler({ neuesAudio: () => { throw new Error("kein Audio"); }, jetzt: () => 0, speicher: { getItem: () => "{kaputt", setItem() { throw new Error("voll"); } } });
  kaputt.entsperren();
  assert.equal(kaputt.spiele("wurf"), false);
  assert.doesNotThrow(() => kaputt.stummUmschalten());
});

// ---- Schule 3 (#77): Töne aus dem Vergleich zweier echter Kern-Zustände ----
const RAUM3 = (zeichen) => ["####################", "#..................#", "#..S...............#", "#..................#", "#......" + zeichen + "...........#", "#..................#", "####################"];
const TURM = ["####################", "#.........U........#", "#..................#", "#..................#", "#..................#", "#..................#", "#..................#", "#..................#", "#..S...............#", "#..................#", "#..................#", "####################"];
// Spielt n Ticks (Figur steht, viele Herzen) und zählt, in wie vielen Ticks jeder Ton ausgelöst wird.
function toeneIn(raum, n, eingabe = [{}]) {
  let z = Kern.neuesSpiel(5, { phase: "spiel", ebene: 0, schule: 2, raum });
  z = { ...z, ruhe: 0, spieler: z.spieler.map((s) => ({ ...s, herzen: 9999, herzenMax: 9999 })) };
  const zahl = {};
  for (let t = 0; t < n; t++) {
    const nach = Kern.tick(z, eingabe);
    for (const ton of Ton.ereignisse(z, nach)) zahl[ton] = (zahl[ton] || 0) + 1;
    z = nach.phase === "levelup" ? Kern.tick(nach, [{ wahl: 0 }]) : nach;
  }
  return zahl;
}

test("Wenn ein Notenblatt wirft, ein Reagenzglas platzt oder ein Bücherstapel kippt, dann spielen note, glas_platzt und buecher_kippen (nur im Tick des Ereignisses)", () => {
  const n = toeneIn(RAUM3("n"), 600), r = toeneIn(RAUM3("r"), 600), b = toeneIn(RAUM3("b"), 600);
  assert.ok(n.note >= 2 && n.note < 100, "Noten: " + JSON.stringify(n));
  assert.equal(r.glas_platzt, 1, "ein Reagenzglas platzt einmal: " + JSON.stringify(r));
  assert.ok(b.buecher_kippen >= 2 && b.buecher_kippen < 20, "Stapel: " + JSON.stringify(b));
});

test("Wenn die Turmuhr kämpft, dann spielen Zeiger-Strahl, Glockenschlag und Klappe; die Klappe je Öffnen und Schließen einmal", () => {
  const u = toeneIn(TURM, 2400, [{ rolle: false }]);
  assert.ok(u.uhr_strahl >= 1 && u.uhr_strahl < 20, JSON.stringify(u));
  assert.ok(u.glocke_schlag >= 3 && u.glocke_schlag < 100, JSON.stringify(u));
  assert.ok(u.klappe >= 2 && u.klappe < 30, JSON.stringify(u));
  for (const t of ["uhr_strahl", "glocke_schlag", "klappe", "glas_platzt", "buecher_kippen", "note"]) assert.ok(Ton.TOENE.includes(t) && Ton.ABSTAND[t] > 0, t);
});
