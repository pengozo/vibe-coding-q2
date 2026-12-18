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
  assert.deepEqual(e, { oben: false, unten: false, links: false, rechts: true, werfen: true, schlagen: false, bestaetigen: false, aktiv: false, rolle: false, ziel: { x: 1824 / 256, y: 1024 / 256 }, wahl: 2, pause: false });
  assert.deepEqual(G.kodiere(e), G.kodiere(roh), "noch einmal kodiert: dieselben Zahlen");
});

test("Wenn kodiert wird, dann besteht die Nachricht nur aus ganzen Zahlen und ist kurz", () => {
  const n = G.kodiere({ oben: true, links: true, schlagen: true, bestaetigen: true, ziel: { x: 19.99, y: 11.5 }, wahl: 0 });
  assert.ok(n.every(Number.isInteger));
  assert.ok(JSON.stringify(["e", 1, 123456].concat(n)).length <= 34);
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
const nachrichtFuer = (von, schritt, eingabe) => ["e", von, schritt].concat(G.kodiere(eingabe || {})); // von: Index des Absenders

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
  const a = G.empfange(t, nachrichtFuer(1, 2, { rechts: true }));
  const b = G.lokal(t, { links: true });
  assert.deepEqual(t, vorher);
  assert.notEqual(a, t);
  assert.notEqual(b.teilnehmer, t);
});

test("Wenn lokal eine Eingabe abgibt, dann kommt eine Nachricht für den Schritt schritt + d heraus, die der Mitspieler versteht", () => {
  const t = G.neu({ ich: 0, verzoegerung: 3 });
  const r = G.lokal(t, { rechts: true, werfen: true, ziel: { x: 2, y: 3 } });
  assert.deepEqual(r.senden, [["e", 0, 3].concat(G.kodiere({ rechts: true, werfen: true, ziel: { x: 2, y: 3 } }))]);
  const mit = G.empfange(G.neu({ ich: 1, verzoegerung: 3 }), r.senden[0]);
  assert.deepEqual(mit.puffer[0][3], r.senden[0].slice(3));
});

test("Wenn dieselbe Nachricht doppelt oder in umgekehrter Reihenfolge kommt, dann zählt jeder Schritt einmal", () => {
  let t = G.neu({ ich: 0, verzoegerung: 1 });
  t = G.empfange(t, nachrichtFuer(1, 2, { rechts: true }));
  assert.deepEqual(G.empfange(t, nachrichtFuer(1, 2, { links: true })), t, "ein zweites Paket zum selben Schritt ändert nichts (das erste gilt)");
  t = G.empfange(t, nachrichtFuer(1, 1, { oben: true }));
  assert.deepEqual(t.puffer[1][1], G.kodiere({ oben: true }));
  assert.deepEqual(t.puffer[1][2], G.kodiere({ rechts: true }));
});

test("Wenn eine Nachricht für einen schon gespielten Schritt oder unverständlich ankommt, dann wird sie ignoriert", () => {
  const t0 = G.neu({ ich: 0, verzoegerung: 0 });
  let t = G.empfange(t0, nachrichtFuer(1, 0, {})); t = G.lokal(t, {}).teilnehmer;
  const r = G.schritt(t, Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 2 }), Kern.tick);
  assert.equal(r.gelaufen, true);
  const alt = G.empfange(r.teilnehmer, nachrichtFuer(1, 0, { rechts: true }));
  assert.deepEqual(alt, r.teilnehmer);
  for (const m of [null, undefined, "e", [], ["x", 1, 2], ["e"], ["e", 1, -1, 0, 0, 0, 0], ["e", 1, 1.5, 0, 0, 0, 0], ["e", 1, 3, 0, 0, 0], ["e", 1, 3, 0, 0, "a", 0], ["e", 1, 3, 0, 0, 0.5, 0], ["e", 1, 3, 0, 4, 0, 0], ["e", 1, 3, 1024, 0, 0, 0], ["e", 1, 3, 0, 0, 32768, 0], ["e", 1, 3, 0, 0, 0, -32769], ["e", 1, 2147483648, 0, 0, 0, 0], ["e", 2, 3, 0, 0, 0, 0], ["e", 0.5, 3, 0, 0, 0, 0]]) {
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
    for (let n = d; n < d + 3; n++) a = G.empfange(a, nachrichtFuer(1, n, {}));
    for (let k = 0; k < 3; k++) { const r = G.takt(a, z, hole, Kern.tick); a = r.teilnehmer; z = r.zustand; gesendet = gesendet.concat(r.senden); }
    assert.equal(klick, false, "der Klick wurde abgeholt");
    assert.equal(gesendet.filter((m) => G.dekodiere(m.slice(3)).werfen).length, 1, "und genau einmal gesendet (d = " + d + ")");
    assert.equal(gesendet[0][2], 2 * d, "für den Schritt, der d nach dem ersten Lauf nach dem Warten liegt");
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
  "Tod in der Glockenhalle (festes Stockwerk)": () => { const z = Kern.neuesSpiel(5, { phase: "spiel", spielerAnzahl: 2, raum: BOSSRAUM, ebene: 0 }); return { ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 1, herzenMax: 1 })) }; },
  "Beide am Boden (zufälliges Stockwerk)": () => { const z = start2(8); return { ...z, phase: "vorbei", sperre: 0, spieler: z.spieler.map((s) => ({ ...s, herzen: 0 })) }; },
  "Glocke": () => { const z = Kern.neuesSpiel(5, { phase: "spiel", spielerAnzahl: 2, raum: BOSSRAUM, ebene: 0 }); return { ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 99, herzenMax: 99, erfahrung: Kern.schwelle(s.stufe) - 1 })), gegner: z.gegner.map((g) => (g.typ === "schulglocke" ? { ...g, leben: Math.floor(g.leben * 0.05) } : g)) }; },
};

// Lauf ohne Netz: Schritt n bekommt von jedem Spieler die Eingabe, die bei Schritt n - d abgeholt wurde (davor: nichts).
// Verglichen wird, was die Teilnehmer wirklich gespielt haben: die Eingaben jedes Schritts und die Prüfsumme alle SUMME_ALLE Schritte und am Ende (tn gibt an, wie weit).
const SUMME_ALLE = 25;
const gemeinsam = (tn) => Math.min(tn[0].t.schritt, tn[1].t.schritt);
function ohneNetz(szenario, seed, d, tn) {
  const schritte = gemeinsam(tn) + d + 1, enden = new Set(tn.map((a) => a.t.schritt));
  let z = SZENARIEN[szenario]();
  const geplant = [{}, {}], summen = { 0: G.pruefsumme(z) }, eingaben = [];
  const stat = { raumwechsel: 0, ebenenwechsel: 0, levelup: 0, glocke: 0, vorbei: 0, neustart: 0 };
  for (let n = 0; n < schritte; n++) {
    for (const p of [0, 1]) geplant[p][n + d] = G.kodiere(regel(seed, p, n, z)); // Abholung bei Schritt n (Zustand vor dem Schritt)
    const ein = [0, 1].map((p) => G.dekodiere(n < d ? NEUTRAL : geplant[p][n]));
    eingaben.push(JSON.stringify(ein));
    const neu = Kern.tick(z, ein);
    if (neu.stockwerk.aktuell !== z.stockwerk.aktuell) stat.raumwechsel++;
    if (neu.ebene !== z.ebene) stat.ebenenwechsel++;
    if (neu.phase === "levelup" && z.phase !== "levelup") stat.levelup++;
    if (neu.phase === "vorbei" && z.phase !== "vorbei") stat.vorbei++;
    if (neu.phase === "spiel" && (z.phase === "vorbei" || z.phase === "sieg")) { stat.neustart++; assert.equal(neu.spieler.length, 2, "der Neustart behält beide Figuren"); }
    if (neu.gegner.some((g) => g.typ === "schulglocke")) stat.glocke++;
    z = neu;
    if ((n + 1) % SUMME_ALLE === 0 || enden.has(n + 1)) summen[n + 1] = G.pruefsumme(z);
  }
  return { summen, eingaben, stat, zustand: z };
}

// Simulation in Millisekunden. Jeder Teilnehmer hat seine eigene Bildrate und sein Ruckeln; die Leitung verzögert, mischt, verdoppelt, verliert.
// opt: { seed, szenario, d, ms, bild: [[periode, ruckeln], [periode, ruckeln]], netz: { grundMs, schwankungMs, doppelt, verlust } }
function simuliere(opt) {
  const zufall = mulberry(opt.seed * 977 + opt.d);
  const TICK_MS = 1000 / 60, MAX_TICKS_PRO_FRAME = 5;
  const tn = [0, 1].map((ich) => ({ t: G.neu({ ich, verzoegerung: opt.d }), z: SZENARIEN[opt.szenario](), summen: { 0: G.pruefsumme(SZENARIEN[opt.szenario]()) }, eingaben: [], naechster: ich * 3, letzter: 0, rest: 0, abgeholt: 0, laengstesWarten: 0, wartetSeit: null }));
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
        // Der Kern-Tick wird mitgeschrieben: welche Eingaben beider Spieler wurden gespielt, und alle SUMME_ALLE Schritte die Prüfsumme
        const mitschreiben = (zustand, ein) => {
          const neu = Kern.tick(zustand, ein);
          a.eingaben.push(JSON.stringify(ein));
          if (a.eingaben.length % SUMME_ALLE === 0) a.summen[a.eingaben.length] = G.pruefsumme(neu);
          return neu;
        };
        const r = G.takt(a.t, a.z, (zustandJetzt) => regel(opt.seed, p, a.abgeholt++, zustandJetzt || a.z), mitschreiben);
        a.t = r.teilnehmer; a.z = r.zustand;
        if (r.gelaufen) { a.rest -= TICK_MS; ticks++; }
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
  for (const a of tn) a.summen[a.t.schritt] = G.pruefsumme(a.z); // am Ende
  return tn;
}
function pruefeGegenReferenz(tn, referenz, kontext) {
  for (const a of tn) {
    assert.equal(a.eingaben.length, a.t.schritt, kontext + ": eine Eingabe je gespieltem Schritt");
    for (let n = 0; n < a.eingaben.length; n++) if (a.eingaben[n] !== referenz.eingaben[n]) assert.fail(kontext + ": Teilnehmer " + a.t.ich + " spielte bei Schritt " + n + " andere Eingaben: " + a.eingaben[n] + " statt " + referenz.eingaben[n]);
    for (const [n, summe] of Object.entries(a.summen)) assert.equal(summe, referenz.summen[n], kontext + ": Teilnehmer " + a.t.ich + " weicht bei Schritt " + n + " ab");
    assert.ok(a.summen[a.t.schritt] !== undefined && Object.keys(a.summen).length >= 1 + Math.floor(a.t.schritt / SUMME_ALLE), "Prüfsummen vorhanden");
  }
}

const LAN = { grundMs: 2, schwankungMs: 3 };
const WLAN = { grundMs: 15, schwankungMs: 50, doppelt: 0.2 };

test("Wenn zwei Teilnehmer über eine Leitung mit Verzögerung, Umordnung und Doppelten spielen, dann sind ihre Zustände nach jedem Schritt gleich dem Lauf ohne Netz (alle Szenarien, d = 3)", () => {
  const gesamt = { raumwechsel: 0, ebenenwechsel: 0, levelup: 0, glocke: 0, vorbei: 0, neustart: 0 };
  for (const szenario of Object.keys(SZENARIEN)) {
    const d = 3, seed = 7;
    const tn = simuliere({ seed, szenario, d, ms: 45000, bild: [[16, 0.05], [33, 0.1]], netz: WLAN });
    const ref = ohneNetz(szenario, seed, d, tn);
    assert.ok(gemeinsam(tn) > 1500, szenario + ": kommt voran (" + gemeinsam(tn) + " Schritte)");
    pruefeGegenReferenz(tn, ref, szenario);
    for (const k of Object.keys(gesamt)) gesamt[k] += ref.stat[k];
  }
  assert.ok(gesamt.raumwechsel > 0, "Raumwechsel kamen vor: " + JSON.stringify(gesamt));
  assert.ok(gesamt.ebenenwechsel > 0, "Stockwerkwechsel kamen vor: " + JSON.stringify(gesamt));
  assert.ok(gesamt.levelup > 0, "Level-up mit Wahl kam vor: " + JSON.stringify(gesamt));
  assert.ok(gesamt.glocke > 0, "die Glocke kam vor: " + JSON.stringify(gesamt));
  assert.ok(gesamt.neustart > 0, "Tod beider Figuren und Neustart kamen vor: " + JSON.stringify(gesamt));
});

for (const szenario of ["Tod in der Glockenhalle (festes Stockwerk)", "Beide am Boden (zufälliges Stockwerk)"]) {
  test("Wenn beide Figuren sterben und bestätigt wird (" + szenario + "), dann starten beide Teilnehmer über die Leitung gemeinsam neu und haben wieder zwei Figuren", () => {
    const tn = simuliere({ seed: 4, szenario, d: 2, ms: 60000, bild: [[16, 0.02], [20, 0.05]], netz: WLAN });
    const ref = ohneNetz(szenario, 4, 2, tn);
    pruefeGegenReferenz(tn, ref, szenario);
    if (szenario.startsWith("Tod")) assert.ok(ref.stat.vorbei > 0, "beide Figuren starben: " + JSON.stringify(ref.stat));
    assert.ok(ref.stat.neustart > 0, "und ein Neustart folgte: " + JSON.stringify(ref.stat));
    assert.ok(gemeinsam(tn) > 1000);
    for (const a of tn) assert.equal(a.z.spieler.length, 2);
    if (tn[0].t.schritt === tn[1].t.schritt) assert.deepEqual(tn[0].z, tn[1].z);
  });
}

for (let d = 0; d <= 8; d++) {
  test("Wenn d = " + d + " ist, dann sind beide Teilnehmer nach jedem gemeinsamen Schritt gleich dem Lauf ohne Netz (zwei Bildraten, Ruckeln)", () => {
    const szenario = d % 2 ? "Stockwerk 1" : "Stufe fast erreicht (Level-up)";
    const tn = simuliere({ seed: 10 + d, szenario, d, ms: 30000, bild: [[17, 0.03], [25, 0.08]], netz: { grundMs: 5, schwankungMs: 40, doppelt: 0.1 } });
    assert.ok(gemeinsam(tn) > (d < 2 ? 300 : 800), "kommt voran: " + gemeinsam(tn)); // bei d < 2 kostet jeder Schritt fast eine Laufzeit der Leitung
    assert.ok(Math.abs(tn[0].t.schritt - tn[1].t.schritt) <= d + 1, "höchstens d + 1 Schritte auseinander");
    pruefeGegenReferenz(tn, ohneNetz(szenario, 10 + d, d, tn), "d = " + d);
  });
}

test("Wenn die Leitung Nachrichten verliert, dann bleibt das Spiel stehen und weicht nicht ab", () => {
  const tn = simuliere({ seed: 3, szenario: "Stockwerk 1", d: 3, ms: 20000, bild: [[16, 0], [16, 0]], netz: { grundMs: 3, schwankungMs: 5, verlust: 0.03 } });
  assert.ok(gemeinsam(tn) < 1200, "steht nach dem ersten Verlust still: " + gemeinsam(tn));
  assert.ok(gemeinsam(tn) > 0);
  pruefeGegenReferenz(tn, ohneNetz("Stockwerk 1", 3, 3, tn), "Verlust");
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
  pruefeGegenReferenz(tn, ohneNetz("Stockwerk 3, viele Herzen", 2, 4, tn), "Aufholen");
});

test("Wenn ein Zustand beim einen Teilnehmer um ein Bit abweicht, dann zeigt sich das in der Prüfsumme (Messlatte für #21)", () => {
  const z = start2(1);
  const anders = { ...z, spieler: z.spieler.map((s, k) => (k === 0 ? { ...s, x: s.x + 1e-12 } : s)) };
  assert.notEqual(G.pruefsumme(z), G.pruefsumme(anders));
  assert.equal(G.pruefsumme(z), G.pruefsumme(kopie(z)));
});

// ===== Nacharbeiten zum Review (#27, #28) =====

test("Wenn neu mit einer unbrauchbaren Verzögerung oder Figurnummer aufgerufen wird, dann gibt es einen klaren Fehler", () => {
  for (const d of [-1, 1.5, "3", NaN, undefined, null, G.MAX_VERZOEGERUNG + 1, 1e9]) assert.throws(() => G.neu({ ich: 0, verzoegerung: d }), /verzoegerung/, "d = " + d);
  for (const ich of [2, -1, 0.5, "0", undefined, null]) assert.throws(() => G.neu({ ich, verzoegerung: 2 }), /ich/, "ich = " + ich);
  assert.doesNotThrow(() => G.neu({ ich: 1, verzoegerung: G.MAX_VERZOEGERUNG }));
  assert.doesNotThrow(() => G.neu({ ich: 0, verzoegerung: 0 }));
});

test("Wenn lokal beliebige, auch unsinnige Eingaben bekommt, dann nimmt der Mitspieler die Nachricht an und der Schritt läuft", () => {
  const seltsam = [
    { wahl: 4 }, { wahl: 3 }, { wahl: -1 }, { wahl: 2.5 }, { wahl: 1e300 }, { wahl: "1" }, { wahl: NaN },
    { ziel: { x: 5, y: -0.5 } }, { ziel: { x: -3, y: -1e9 } }, { ziel: { x: 1e12, y: -1e12 } }, { ziel: { x: Infinity, y: 1 } }, { ziel: { x: NaN, y: 1 } },
    { ziel: { x: "7", y: 2 } }, { ziel: { x: -1e-9, y: -1e-9 } }, { ziel: {} }, { ziel: 5 }, null, undefined, 7, "text",
    { oben: 1, unten: "ja", links: {}, rechts: [], werfen: 7, schlagen: -1, bestaetigen: "x" },
  ];
  for (const e of seltsam) {
    const a = G.neu({ ich: 0, verzoegerung: 1 });
    const r = G.lokal(a, e);
    assert.equal(r.senden.length, 1, "gesendet: " + JSON.stringify(e));
    const b = G.empfange(G.neu({ ich: 1, verzoegerung: 1 }), r.senden[0]);
    assert.deepEqual(b.puffer[0][1], r.senden[0].slice(3), "der Mitspieler nimmt an: " + JSON.stringify(e));
    const ein = G.dekodiere(b.puffer[0][1]);
    assert.deepEqual(G.lokal(a, e).teilnehmer.puffer[0][1], b.puffer[0][1], "beide legen dasselbe ab");
    const tn = G.takt(G.empfange(b, ["e", 0, 2].concat(NEUTRAL)), Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 2 }), () => ({}), Kern.tick);
    assert.equal(tn.gelaufen, true);
    assert.ok(ein.wahl === undefined || (ein.wahl >= 0 && ein.wahl < 3), "wahl im Bereich der Karten");
  }
  assert.equal(G.dekodiere(G.kodiere({ wahl: 4 })).wahl, undefined, "wahl 4 gibt es nicht (drei Karten)");
  assert.equal(G.dekodiere(G.kodiere({ wahl: 2 })).wahl, 2);
  assert.equal(G.dekodiere(G.kodiere({ ziel: { x: 3, y: -0.5 } })).ziel.y, -0.5, "ein Ziel über dem Raum ist gültig");
  assert.ok(Object.is(G.dekodiere(G.kodiere({ ziel: { x: -1e-9, y: 1e-9 } })).ziel.x, 0), "kein -0");
});

test("Wenn ein Wahlwert nur dann gültig ist, wenn der Kern ihn kennt, dann passt die Grenze zur Zahl der Karten", () => {
  assert.equal(G.WAHLEN, Kern.AUSWAHL_ANZAHL);
  assert.deepEqual(G.empfange(G.neu({ ich: 0, verzoegerung: 1 }), ["e", 1, 1, 0, G.WAHLEN, 0, 0]).puffer[1][1], [0, G.WAHLEN, 0, 0]);
  const t = G.neu({ ich: 0, verzoegerung: 1 });
  assert.deepEqual(G.empfange(t, ["e", 1, 1, 0, G.WAHLEN + 1, 0, 0]), t);
});

test("Wenn der Mitspieler so weit voraus ist, wie es geht, dann nimmt der Teilnehmer alle seine Nachrichten an (auch bei großer Verzögerung)", () => {
  for (const d of [0, 1, 3, 12, G.MAX_VERZOEGERUNG]) {
    let a = G.neu({ ich: 0, verzoegerung: d }), b = G.neu({ ich: 1, verzoegerung: d });
    let za = Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 2 }), zb = za;
    let bSchritte = 0;
    for (let bild = 0; bild < 80 * (d + 1); bild++) {
      const rb = G.takt(b, zb, () => ({}), Kern.tick); b = rb.teilnehmer; zb = rb.zustand; if (rb.gelaufen) bSchritte++;
      rb.senden.forEach((m) => { a = G.empfange(a, m); });
      if (bild % (20 * (d + 1)) === 0) { const ra = G.takt(a, za, () => ({}), Kern.tick); a = ra.teilnehmer; za = ra.zustand; ra.senden.forEach((m) => { b = G.empfange(b, m); }); }
    }
    for (let n = a.schritt; n < b.eigene; n++) assert.notEqual(a.puffer[1][n], undefined, "d = " + d + ": Nachricht für Schritt " + n + " angekommen (A bei " + a.schritt + ", B schickte bis " + (b.eigene - 1) + ")");
    assert.ok(b.eigene - a.schritt >= d, "B ist weit voraus: " + (b.eigene - a.schritt));
    // jetzt darf A aufholen, und beide laufen weiter, ohne Stillstand
    for (let bild = 0; bild < 120 * (d + 2); bild++) {
      for (const wer of [0, 1]) {
        const r = G.takt(wer ? b : a, wer ? zb : za, () => ({}), Kern.tick);
        if (wer) { b = r.teilnehmer; zb = r.zustand; r.senden.forEach((m) => { a = G.empfange(a, m); }); } else { a = r.teilnehmer; za = r.zustand; r.senden.forEach((m) => { b = G.empfange(b, m); }); }
      }
    }
    assert.ok(Math.min(a.schritt, b.schritt) > 40 * (d + 2), "kein Dauerstillstand, d = " + d + ": " + a.schritt + "/" + b.schritt);
  }
});

test("Wenn ein Teilnehmer eine eigene Nachricht zurückbekommt (Echo), dann wird sie nicht als Eingabe des Mitspielers abgelegt", () => {
  const t = G.neu({ ich: 0, verzoegerung: 2 });
  const r = G.lokal(t, { rechts: true });
  assert.equal(r.senden[0][1], 0, "die Nachricht trägt den Absender");
  assert.deepEqual(G.empfange(r.teilnehmer, r.senden[0]), r.teilnehmer);
  const vomMitspieler = G.empfange(r.teilnehmer, ["e", 1, 2].concat(NEUTRAL));
  assert.notDeepEqual(vomMitspieler, r.teilnehmer);
  assert.deepEqual(G.empfange(G.neu({ ich: 1, verzoegerung: 2 }), r.senden[0]).puffer[0][2], r.senden[0].slice(3), "der Mitspieler dagegen nimmt sie an");
});

test("Wenn lokal im selben Schritt zweimal aufgerufen wird, dann wird die zweite Eingabe sichtbar abgelehnt und takt holt dann nichts ab", () => {
  const t = G.neu({ ich: 0, verzoegerung: 2 });
  const a = G.lokal(t, { werfen: true });
  assert.equal(a.abgelehnt, undefined);
  const b = G.lokal(a.teilnehmer, { schlagen: true });
  assert.equal(b.abgelehnt, true);
  assert.deepEqual(b.senden, []);
  assert.equal(b.teilnehmer, a.teilnehmer);
  let abgeholt = 0;
  const r = G.takt(a.teilnehmer, Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 2 }), () => { abgeholt++; return { werfen: true }; }, Kern.tick);
  assert.equal(abgeholt, 0, "ein Klick, der nicht abgegeben werden kann, wird gar nicht erst abgeholt");
  assert.deepEqual(r.senden, []);
  assert.equal(r.gelaufen, true);
});

test("Wenn lange gespielt wird, dann hält jeder Teilnehmer höchstens 2 · d + 2 Einträge je Spieler im Puffer", () => {
  for (const d of [0, 2, 7]) {
    let a = G.neu({ ich: 0, verzoegerung: d }), b = G.neu({ ich: 1, verzoegerung: d });
    let za = Kern.neuesSpiel(1, { phase: "spiel", spielerAnzahl: 2 }), zb = za, schritte = 0, groesste = 0;
    for (let bild = 0; schritte < 1000; bild++) {
      assert.ok(bild < 5000, "d = " + d + ": kommt voran (kein Stillstand), Schritt " + schritte);
      const ra = G.takt(a, za, () => ({ rechts: true }), Kern.tick); a = ra.teilnehmer; za = ra.zustand;
      const rb = G.takt(b, zb, () => ({ links: true }), Kern.tick); b = rb.teilnehmer; zb = rb.zustand;
      ra.senden.forEach((m) => { b = G.empfange(b, m); }); rb.senden.forEach((m) => { a = G.empfange(a, m); });
      for (const t of [a, b]) for (const p of [0, 1]) groesste = Math.max(groesste, Object.keys(t.puffer[p]).length);
      schritte = a.schritt;
    }
    assert.ok(groesste <= 2 * d + 2, "d = " + d + ": größter Puffer " + groesste);
  }
});

test("Wenn eine Nachricht weiter voraus liegt, als der Mitspieler sein kann (2 · d + 2 Schritte), dann wird sie ignoriert; knapp davor wird sie angenommen", () => {
  for (const d of [0, 3, 30]) {
    const t = G.neu({ ich: 0, verzoegerung: d });
    assert.notEqual(G.empfange(t, nachrichtFuer(1, 2 * d + 2, {})), t, "d = " + d + ": die letzte erlaubte");
    assert.equal(G.empfange(t, nachrichtFuer(1, 2 * d + 3, {})), t, "d = " + d + ": eine zu weit");
    assert.equal(G.empfange(t, nachrichtFuer(1, 1000000, {})), t);
  }
});

test("Wenn das Ziel kein Zahlenpaar ist (Text, fehlende Teile), dann geht kein Ziel auf die Leitung", () => {
  for (const ziel of [{ x: "7", y: 2 }, { x: 7, y: "2" }, { x: 7 }, { y: 2 }, "7,2", [7, 2], true]) assert.equal(G.dekodiere(G.kodiere({ ziel })).ziel, null, JSON.stringify(ziel));
  assert.deepEqual(G.dekodiere(G.kodiere({ ziel: { x: 7, y: 2 } })).ziel, { x: 7, y: 2 });
});
