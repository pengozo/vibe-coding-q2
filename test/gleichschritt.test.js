// #28 Gleichschritt ohne Netz: zwei Teilnehmer, simulierte Leitung, Vergleich mit dem Lauf ohne Netz.
const test = require("node:test");
const assert = require("node:assert/strict");
const Kern = require("../js/kern.js");
const G = require("../js/gleichschritt.js");
const Gleichlauf = require("../werkzeuge/gleichlauf.js");

function mulberry(a) { return function () { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const tiefEinfrieren = (o) => { if (o && typeof o === "object") { Object.values(o).forEach(tiefEinfrieren); Object.freeze(o); } return o; };
const kopie = (o) => JSON.parse(JSON.stringify(o));

// ===== Kodierung =====

test("Wenn eine Eingabe kodiert und dekodiert wird, dann kommt dieselbe gerasterte Eingabe heraus", () => {
  const roh = { rechts: true, werfen: true, wahl: 2, ziel: { x: 7.123456, y: 3.999 } };
  const e = G.dekodiere(G.kodiere(roh));
  assert.deepEqual(e, { oben: false, unten: false, links: false, rechts: true, werfen: true, schlagen: false, bestaetigen: false, ziel: { x: 1824 / 256, y: 1024 / 256 }, wahl: 2, pause: false });
  assert.deepEqual(G.kodiere(e), G.kodiere(roh), "noch einmal kodiert: dieselben Zahlen");
});

test("Wenn kodiert wird, dann besteht die Nachricht nur aus ganzen Zahlen und ist kurz", () => {
  const n = G.kodiere({ oben: true, links: true, schlagen: true, bestaetigen: true, ziel: { x: 19.99, y: 11.5 }, wahl: 0 });
  assert.ok(n.every(Number.isInteger));
  assert.ok(JSON.stringify(["e", 123456].concat(n)).length <= 32);
});

test("Wenn die Eingabe kein Ziel und keine Wahl hat, dann hat die dekodierte Eingabe ziel null und kein wahl", () => {
  const e = G.dekodiere(G.kodiere({ links: true }));
  assert.equal(e.ziel, null);
  assert.equal("wahl" in e, false);
  assert.equal(e.links, true);
  assert.equal(G.dekodiere(G.kodiere(undefined)).ziel, null);
});

test("Wenn jede Taste, jede Wahl und viele Ziele durchlaufen, dann ist dekodiere nach kodiere stabil", () => {
  const z = mulberry(5);
  for (let k = 0; k < 500; k++) {
    const e = { oben: z() < 0.5, unten: z() < 0.5, links: z() < 0.5, rechts: z() < 0.5, werfen: z() < 0.5, schlagen: z() < 0.5, bestaetigen: z() < 0.5, ziel: z() < 0.8 ? { x: z() * 30 - 5, y: z() * 20 - 5 } : null };
    if (z() < 0.5) e.wahl = Math.floor(z() * 3);
    const nachricht = G.kodiere(e), zurueck = G.dekodiere(nachricht);
    assert.deepEqual(G.kodiere(zurueck), nachricht);
    if (e.ziel) assert.ok(Math.abs(zurueck.ziel.x - e.ziel.x) <= 1 / 512 + 1e-12 && Math.abs(zurueck.ziel.y - e.ziel.y) <= 1 / 512 + 1e-12);
    assert.equal(Number.isInteger(zurueck.ziel && zurueck.ziel.x * 256), e.ziel ? true : false);
  }
});

// ===== Teilnehmer: Zustand, Empfang, Bereitschaft =====

const NEUTRAL = G.kodiere({});
const nachrichtFuer = (schritt, eingabe) => ["e", schritt].concat(G.kodiere(eingabe || {}));

test("Wenn ein Teilnehmer neu angelegt wird, dann ist er JSON-fähig, steht bei Schritt 0 und die ersten d Schritte sind für beide neutral belegt", () => {
  const t = G.neu({ ich: 1, verzoegerung: 3 });
  assert.deepEqual(kopie(t), t);
  assert.equal(t.schritt, 0);
  assert.equal(G.bereit(t), true, "ohne Netz: Schritt 0 hat für beide die neutrale Eingabe");
  assert.equal(G.bereit(G.neu({ ich: 0, verzoegerung: 0 })), false, "d = 0: erst die Eingaben abwarten");
});

test("Wenn empfange und lokal aufgerufen werden, dann bleibt der alte Teilnehmer unverändert", () => {
  const t = tiefEinfrieren(G.neu({ ich: 0, verzoegerung: 2 }));
  const vorher = kopie(t);
  const a = G.empfange(t, nachrichtFuer(2, { rechts: true }));
  const b = G.lokal(t, { links: true });
  assert.deepEqual(t, vorher);
  assert.notEqual(a, t);
  assert.notEqual(b.teilnehmer, t);
});

test("Wenn lokal eine Eingabe abgibt, dann kommt eine Nachricht für den Schritt schritt + d heraus, die der Mitspieler versteht", () => {
  const t = G.neu({ ich: 0, verzoegerung: 3 });
  const r = G.lokal(t, { rechts: true, werfen: true, ziel: { x: 2, y: 3 } });
  assert.deepEqual(r.senden, [["e", 3].concat(G.kodiere({ rechts: true, werfen: true, ziel: { x: 2, y: 3 } }))]);
  const mit = G.empfange(G.neu({ ich: 1, verzoegerung: 3 }), r.senden[0]);
  assert.deepEqual(mit.puffer[0][3], r.senden[0].slice(2));
});

test("Wenn dieselbe Nachricht doppelt oder in umgekehrter Reihenfolge kommt, dann zählt jeder Schritt einmal", () => {
  let t = G.neu({ ich: 0, verzoegerung: 1 });
  t = G.empfange(t, nachrichtFuer(2, { rechts: true }));
  assert.deepEqual(G.empfange(t, nachrichtFuer(2, { links: true })), t, "ein zweites Paket zum selben Schritt ändert nichts (das erste gilt)");
  t = G.empfange(t, nachrichtFuer(1, { oben: true }));
  assert.deepEqual(t.puffer[1][1], G.kodiere({ oben: true }));
  assert.deepEqual(t.puffer[1][2], G.kodiere({ rechts: true }));
});

test("Wenn eine Nachricht für einen schon gespielten Schritt oder unverständlich ankommt, dann wird sie ignoriert", () => {
  const t0 = G.neu({ ich: 0, verzoegerung: 0 });
  let t = G.empfange(t0, nachrichtFuer(0, {})); t = G.lokal(t, {}).teilnehmer;
  const r = G.schritt(t, Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 2 }), Kern.tick);
  assert.equal(r.gelaufen, true);
  const alt = G.empfange(r.teilnehmer, nachrichtFuer(0, { rechts: true }));
  assert.deepEqual(alt, r.teilnehmer);
  for (const m of [null, undefined, "e", [], ["x", 1, 2], ["e"], ["e", -1, 0, 0, 0, 0], ["e", 1.5, 0, 0, 0, 0], ["e", 3, 0, 0, 0], ["e", 3, 0, 0, "a", 0], ["e", 3, 0, 0, 0.5, 0]]) {
    assert.deepEqual(G.empfange(r.teilnehmer, m), r.teilnehmer, "ignoriert: " + JSON.stringify(m));
  }
});

// ===== Warten und die Falle mit den Ein-Tick-Impulsen =====

const start2 = (seed = 1) => Kern.neuesSpiel(seed, { phase: "spiel", spielerAnzahl: 2 });

test("Wenn die Eingabe des Mitspielers für den nächsten Schritt fehlt, dann läuft kein Schritt und die lokale Eingabe wird nicht abgeholt", () => {
  const t = G.neu({ ich: 0, verzoegerung: 1 });
  let t1 = G.takt(t, start2(), () => ({}), Kern.tick).teilnehmer; // Schritt 0 läuft (neutral), Schritt 1 braucht jetzt den Mitspieler
  assert.equal(t1.schritt, 1);
  let abgeholt = 0;
  const z = start2();
  const r = G.takt(t1, z, () => { abgeholt++; return { werfen: true }; }, Kern.tick);
  assert.equal(abgeholt, 0);
  assert.equal(r.gelaufen, false);
  assert.deepEqual(r.senden, []);
  assert.equal(r.teilnehmer, t1);
  assert.equal(r.zustand, z);
});

test("Wenn ein Spieler genau einen Tick lang klickt, während gewartet wird, dann kommt der Wurf nach dem Warten trotzdem an", () => {
  for (const d of [1, 3, 6]) {
    // Eingabequelle wie die Hülle: ein Klick gilt für genau eine Abholung, danach ist er gelöscht
    let klick = false, abholungen = 0;
    const hole = () => { abholungen++; const e = { ziel: { x: 10, y: 5 }, werfen: klick }; klick = false; return e; };
    let a = G.neu({ ich: 0, verzoegerung: d }), z = start2();
    // A läuft allein, bis B's Eingaben aufgebraucht sind: B hat nur die ersten d Schritte (neutral) geliefert
    while (G.bereit(a)) { const r = G.takt(a, z, hole, Kern.tick); a = r.teilnehmer; z = r.zustand; }
    assert.equal(a.schritt, d, "A wartet auf B, sobald die neutralen Anfangsschritte durch sind");
    const abgeholtVorWarten = abholungen;
    klick = true; // der Klick fällt ins Warten
    for (let bild = 0; bild < 10; bild++) assert.equal(G.takt(a, z, hole, Kern.tick).gelaufen, false);
    assert.equal(abholungen, abgeholtVorWarten, "beim Warten wird nichts abgeholt");
    assert.equal(klick, true, "der Klick ist noch da");
    // B liefert die Eingabe für Schritt d nach (und die für d + 1 ... gleich mit): A läuft weiter, holt den Klick ab, sendet ihn
    let gesendet = [];
    for (let n = d; n < d + 3; n++) a = G.empfange(a, nachrichtFuer(n, {}));
    for (let k = 0; k < 3; k++) { const r = G.takt(a, z, hole, Kern.tick); a = r.teilnehmer; z = r.zustand; gesendet = gesendet.concat(r.senden); }
    assert.equal(klick, false, "der Klick wurde abgeholt");
    assert.equal(gesendet.filter((m) => G.dekodiere(m.slice(2)).werfen).length, 1, "und genau einmal gesendet (d = " + d + ")");
    assert.equal(gesendet[0][1], 2 * d, "für den Schritt, der d nach dem ersten Lauf nach dem Warten liegt");
  }
});

test("Wenn der geklickte Wurf nach dem Warten durch d Schritte gelaufen ist, dann fliegt im Kern ein Geschoss", () => {
  const d = 2;
  let klick = true;
  const hole = () => { const e = { ziel: { x: 10, y: 5 }, werfen: klick }; klick = false; return e; };
  let a = G.neu({ ich: 0, verzoegerung: d }), b = G.neu({ ich: 1, verzoegerung: d }), za = start2(), zb = start2();
  let zaehler = 0;
  for (let n = 0; n < 12; n++) {
    const ra = G.takt(a, za, hole, Kern.tick);
    const rb = G.takt(b, zb, () => ({ ziel: { x: 10, y: 5 } }), Kern.tick);
    a = ra.teilnehmer; za = ra.zustand; b = rb.teilnehmer; zb = rb.zustand;
    ra.senden.forEach((m) => { b = G.empfange(b, m); }); rb.senden.forEach((m) => { a = G.empfange(a, m); });
    zaehler += za.geschosse.length > 0 ? 1 : 0;
  }
  assert.ok(zaehler > 0, "ein Geschoss war zu sehen");
  assert.deepEqual(za, zb, "beide Teilnehmer haben denselben Zustand");
});

// ===== Leitung simulieren =====

// Eine Eingabe-Regel für beide Spieler: aus dem Zustand beim Abholen, dem Spieler und der Abholnummer k (Bot wie in werkzeuge/gleichlauf.js, mit Ein-Tick-Impulsen).
function regel(seed, p, k, zustand) {
  const z = mulberry(seed * 104729 + p * 1000003 + k * 7 + 1);
  const block = mulberry(seed * 31 + p * 7919 + Math.floor(k / 20));
  let r = { oben: block() < 0.3, unten: block() < 0.3, links: block() < 0.3, rechts: block() < 0.3 };
  const f = zustand.spieler[p];
  if (!zustand.raum.tuerenZu && block() < 0.8) { // zu einer Tür oder Treppe laufen
    const ks = zustand.raum.kacheln;
    let best = null;
    for (let j = 0; j < ks.length; j++) for (let i = 0; i < ks[j].length; i++) if ("TtX".includes(ks[j][i])) {
      const d = Math.abs(i + 0.5 - f.x) + Math.abs(j + 0.5 - f.y) + ((i * 7 + j * 13 + Math.floor(k / 400)) % 5) * 6;
      if (!best || d < best.d) best = { d, i, j };
    }
    if (best) r = { oben: best.j + 0.5 < f.y - 0.1, unten: best.j + 0.5 > f.y + 0.1, links: best.i + 0.5 < f.x - 0.1, rechts: best.i + 0.5 > f.x + 0.1 };
  }
  const g = zustand.gegner.length ? zustand.gegner[Math.floor(z() * zustand.gegner.length)] : null;
  const e = { ...r, ziel: g && z() < 0.8 ? { x: g.x, y: g.y } : { x: z() * 20, y: z() * 12 }, werfen: z() < 0.7, schlagen: z() < 0.2, bestaetigen: z() < 0.02 };
  if (zustand.phase === "levelup" && z() < 0.2) e.wahl = Math.floor(z() * 3);
  return e;
}

const BOSSRAUM = Gleichlauf.LAEUFE.find((l) => l.raum).raum;
// Szenarien: Ausgangszustand für beide Teilnehmer (gleich) und ein Name
const SZENARIEN = {
  "Stockwerk 1": () => start2(1),
  "Stockwerk 2": () => start2(2),
  "Stockwerk 3, viele Herzen": () => { const z = start2(3); return { ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 99, herzenMax: 99 })) }; },
  "Stufe fast erreicht (Level-up)": () => { const z = start2(4); return { ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 99, herzenMax: 99, erfahrung: Kern.schwelle(s.stufe) - 1 })) }; },
  "Treppe in leerem Raum": () => Kern.neuesSpiel(6, { phase: "spiel", spielerAnzahl: 2, ebene: 1, raum: ["########", "#S.....#", "#......#", "#.....t#", "########"] }),
  "Glocke": () => { const z = Kern.neuesSpiel(5, { phase: "spiel", spielerAnzahl: 2, raum: BOSSRAUM, ebene: 0 }); return { ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 99, herzenMax: 99, erfahrung: Kern.schwelle(s.stufe) - 1 })), gegner: z.gegner.map((g) => (g.typ === "schulglocke" ? { ...g, leben: Math.floor(g.leben * 0.05) } : g)) }; },
};

// Lauf ohne Netz: Schritt n bekommt von jedem Spieler die Eingabe, die bei Schritt n - d abgeholt wurde (davor: nichts).
function ohneNetz(szenario, seed, d, schritte) {
  let z = SZENARIEN[szenario]();
  const geplant = [{}, {}], summen = [G.pruefsumme(z)];
  const stat = { raumwechsel: 0, ebenenwechsel: 0, levelup: 0, glocke: 0, vorbei: 0 };
  for (let n = 0; n < schritte; n++) {
    for (const p of [0, 1]) geplant[p][n + d] = G.kodiere(regel(seed, p, n, z)); // Abholung bei Schritt n (Zustand vor dem Schritt)
    const ein = [0, 1].map((p) => G.dekodiere(n < d ? NEUTRAL : geplant[p][n]));
    const neu = Kern.tick(z, ein);
    if (neu.stockwerk.aktuell !== z.stockwerk.aktuell) stat.raumwechsel++;
    if (neu.ebene !== z.ebene) stat.ebenenwechsel++;
    if (neu.phase === "levelup" && z.phase !== "levelup") stat.levelup++;
    if (neu.phase === "vorbei" && z.phase !== "vorbei") stat.vorbei++;
    if (neu.gegner.some((g) => g.typ === "schulglocke")) stat.glocke++;
    z = neu;
    summen.push(G.pruefsumme(z));
  }
  return { summen, stat, zustand: z };
}

// Simulation in Millisekunden. Jeder Teilnehmer hat seine eigene Bildrate und sein Ruckeln; die Leitung verzögert, mischt, verdoppelt, verliert.
// opt: { seed, szenario, d, ms, bild: [[periode, ruckeln], [periode, ruckeln]], netz: { grundMs, schwankungMs, doppelt, verlust } }
function simuliere(opt) {
  const zufall = mulberry(opt.seed * 977 + opt.d);
  const TICK_MS = 1000 / 60, MAX_TICKS_PRO_FRAME = 5;
  const tn = [0, 1].map((ich) => ({ t: G.neu({ ich, verzoegerung: opt.d }), z: SZENARIEN[opt.szenario](), summen: { 0: G.pruefsumme(SZENARIEN[opt.szenario]()) }, naechster: ich * 3, letzter: 0, rest: 0, abgeholt: 0, laengstesWarten: 0, wartetSeit: null }));
  let leitung = [];
  for (let ms = 0; ms <= opt.ms; ms++) {
    const faellig = leitung.filter((x) => x.zeit <= ms);
    leitung = leitung.filter((x) => x.zeit > ms);
    for (const x of faellig) tn[x.an].t = G.empfange(tn[x.an].t, x.m);
    for (const p of [0, 1]) {
      const a = tn[p];
      if (ms < a.naechster) continue;
      const [periode, ruckeln] = opt.bild[p];
      a.naechster = ms + periode + (zufall() < ruckeln ? Math.floor(zufall() * 120) : 0);
      a.rest += ms - a.letzter; a.letzter = ms;
      let ticks = 0;
      while (a.rest >= TICK_MS && ticks < MAX_TICKS_PRO_FRAME) {
        const r = G.takt(a.t, a.z, (zustandJetzt) => regel(opt.seed, p, a.abgeholt++, zustandJetzt || a.z), Kern.tick);
        a.t = r.teilnehmer; a.z = r.zustand;
        if (r.gelaufen) { a.rest -= TICK_MS; ticks++; a.summen[a.t.schritt] = G.pruefsumme(a.z); }
        for (const m of r.senden) {
          if (zufall() < (opt.netz.verlust || 0)) continue;
          for (let c = zufall() < (opt.netz.doppelt || 0) ? 2 : 1; c > 0; c--) leitung.push({ an: 1 - p, zeit: ms + opt.netz.grundMs + Math.floor(zufall() * (opt.netz.schwankungMs + 1)), m });
        }
        if (!r.gelaufen) break;
      }
      if (a.rest >= TICK_MS && ticks < MAX_TICKS_PRO_FRAME) { // es wurde gewartet
        a.wartetSeit = a.wartetSeit === null ? ms : a.wartetSeit; a.laengstesWarten = Math.max(a.laengstesWarten, ms - a.wartetSeit);
        if (a.rest > MAX_TICKS_PRO_FRAME * TICK_MS) a.rest = MAX_TICKS_PRO_FRAME * TICK_MS; // wie spiel.js: Rückstand begrenzen
      } else a.wartetSeit = null;
    }
  }
  return tn;
}
const gemeinsam = (tn) => Math.min(tn[0].t.schritt, tn[1].t.schritt);
function pruefeGegenReferenz(tn, referenz, kontext) {
  for (const a of tn) for (const [n, summe] of Object.entries(a.summen)) assert.equal(summe, referenz.summen[n], kontext + ": Teilnehmer " + a.t.ich + " weicht bei Schritt " + n + " ab");
}

const LAN = { grundMs: 2, schwankungMs: 3 };
const WLAN = { grundMs: 15, schwankungMs: 50, doppelt: 0.2 };

test("Wenn zwei Teilnehmer über eine Leitung mit Verzögerung, Umordnung und Doppelten spielen, dann sind ihre Zustände nach jedem Schritt gleich dem Lauf ohne Netz (alle Szenarien, d = 3)", () => {
  const gesamt = { raumwechsel: 0, ebenenwechsel: 0, levelup: 0, glocke: 0, vorbei: 0 };
  for (const szenario of Object.keys(SZENARIEN)) {
    const d = 3, seed = 7;
    const tn = simuliere({ seed, szenario, d, ms: 70000, bild: [[16, 0.05], [33, 0.1]], netz: WLAN });
    const ref = ohneNetz(szenario, seed, d, gemeinsam(tn) + d + 1);
    assert.ok(gemeinsam(tn) > 2000, szenario + ": kommt voran (" + gemeinsam(tn) + " Schritte)");
    pruefeGegenReferenz(tn, ref, szenario);
    for (const k of Object.keys(gesamt)) gesamt[k] += ref.stat[k];
  }
  assert.ok(gesamt.raumwechsel > 0, "Raumwechsel kamen vor: " + JSON.stringify(gesamt));
  assert.ok(gesamt.ebenenwechsel > 0, "Stockwerkwechsel kamen vor: " + JSON.stringify(gesamt));
  assert.ok(gesamt.levelup > 0, "Level-up mit Wahl kam vor: " + JSON.stringify(gesamt));
  assert.ok(gesamt.glocke > 0, "die Glocke kam vor: " + JSON.stringify(gesamt));
});

for (let d = 0; d <= 8; d++) {
  test("Wenn d = " + d + " ist, dann sind beide Teilnehmer nach jedem gemeinsamen Schritt gleich dem Lauf ohne Netz (zwei Bildraten, Ruckeln)", () => {
    const szenario = d % 2 ? "Stockwerk 1" : "Stufe fast erreicht (Level-up)";
    const tn = simuliere({ seed: 10 + d, szenario, d, ms: 30000, bild: [[17, 0.03], [25, 0.08]], netz: { grundMs: 5, schwankungMs: 40, doppelt: 0.1 } });
    assert.ok(gemeinsam(tn) > (d < 2 ? 300 : 800), "kommt voran: " + gemeinsam(tn)); // bei d < 2 kostet jeder Schritt fast eine Laufzeit der Leitung
    assert.ok(Math.abs(tn[0].t.schritt - tn[1].t.schritt) <= d + 1, "höchstens d + 1 Schritte auseinander");
    pruefeGegenReferenz(tn, ohneNetz(szenario, 10 + d, d, gemeinsam(tn) + d + 1), "d = " + d);
  });
}

test("Wenn die Leitung Nachrichten verliert, dann bleibt das Spiel stehen und weicht nicht ab", () => {
  const tn = simuliere({ seed: 3, szenario: "Stockwerk 1", d: 3, ms: 20000, bild: [[16, 0], [16, 0]], netz: { grundMs: 3, schwankungMs: 5, verlust: 0.03 } });
  assert.ok(gemeinsam(tn) < 1200, "steht nach dem ersten Verlust still: " + gemeinsam(tn));
  assert.ok(gemeinsam(tn) > 0);
  pruefeGegenReferenz(tn, ohneNetz("Stockwerk 1", 3, 3, gemeinsam(tn) + 5), "Verlust");
  const vor = tn.map((a) => a.t.schritt);
  const spaeter = simuliere({ seed: 3, szenario: "Stockwerk 1", d: 3, ms: 40000, bild: [[16, 0], [16, 0]], netz: { grundMs: 3, schwankungMs: 5, verlust: 0.03 } });
  assert.deepEqual(spaeter.map((a) => a.t.schritt), vor, "doppelt so lange gespielt, kein Schritt mehr");
});

test("Wenn die Leitung gut ist, dann läuft das Spiel mit fast vollem Tempo (60 Schritte pro Sekunde)", () => {
  const tn = simuliere({ seed: 1, szenario: "Stockwerk 2", d: 3, ms: 20000, bild: [[16, 0], [16, 0]], netz: LAN });
  const soll = (20000 / 1000) * 60;
  assert.ok(gemeinsam(tn) > 0.9 * soll, "Schritte: " + gemeinsam(tn) + " von " + soll);
});

test("Wenn ein Rechner nach einem Aussetzer aufholt, dann holt er bis zu fünf Schritte pro Bild nach und bleibt gleich", () => {
  const tn = simuliere({ seed: 2, szenario: "Stockwerk 3, viele Herzen", d: 4, ms: 30000, bild: [[16, 0], [50, 0.5]], netz: { grundMs: 10, schwankungMs: 20 } });
  assert.ok(gemeinsam(tn) > 1000);
  pruefeGegenReferenz(tn, ohneNetz("Stockwerk 3, viele Herzen", 2, 4, gemeinsam(tn) + 5), "Aufholen");
});

test("Wenn ein Zustand beim einen Teilnehmer um ein Bit abweicht, dann zeigt sich das in der Prüfsumme (Messlatte für #21)", () => {
  const z = start2(1);
  const anders = { ...z, spieler: z.spieler.map((s, k) => (k === 0 ? { ...s, x: s.x + 1e-12 } : s)) };
  assert.notEqual(G.pruefsumme(z), G.pruefsumme(anders));
  assert.equal(G.pruefsumme(z), G.pruefsumme(kopie(z)));
});
