// Tests für den Spielkern: #26 Endgegner (Rest des früheren test/kern.test.js; die übrigen Abschnitte stehen in den anderen Dateien unter test/).
const { nurGlocke, helferDa, test, assert, Kern, RECHTS, nahe, ticks, TESTRAUM, spiel, IM_SPIEL, MINI_IM_SPIEL, BESTAETIGEN, abstandZurFigur, ragtIn, lauf, GEGENSTANDRAUM, ALLE_TYPEN, mitGegenstand, auf, SCHADENRAUM, mitZehnLeben, besiegen, heft, RAUM_LEER, RAUM_ENDE, stockwerk, etage, bis, LINKS, besiege, nachRechts, festeKachel, OBEN, UNTEN, senkrecht, wechselt, besiegeHeft, inWahlphase, WAHL, gegnerDa, GEGNERLEBEN, SAAL, mit, SPITZER, ZIEHUNG_INVERS, ziehungen, SEEDS, zufallsEtage, SEITEN_ZU_DELTA, hinterTuer, kachelnVon, tuerenVon, erreichbar, autopilot, TREPPENRAUM, mitTreppe, aufTreppe, alleKacheln, gegnerZeichen, mitTestthema, bossRaum, BOSS_EINZEL, bossKampf, glocke, mitLeben, ohneRuhe, DATEN, ALARM_LEBEN, KLINGEL_LEBEN, SCHLAG_ABKLINGZEIT, hoechstwerte, vollAusgebaut, vorDerTuer, bossBesiegt } = require("./hilfen.js");

// ===== #26 Endgegner: ein echter Kampf auch für voll ausgebaute Spieler =====
const KAMPF_SPIELER = { x: 3.5, y: 5.5 };
const ZEICHEN = { v: "vokabelheft", k: "kopierer", w: "kolben", a: "spitzer" }; // Zeichen im Raum -> Gegnertyp
const mitHelfern = (z, ...typen) => ({ ...z, gegner: z.gegner.concat(typen.map((typ, k) => ({ id: 900 + k, typ, x: 6.5, y: 2.5 + k * 2, leben: Kern.GEGNERTYPEN[typ].leben, blinken: 0 }))) });
const gesamtErfahrung = (s) => { let summe = s.erfahrung; for (let k = 1; k < s.stufe; k++) summe += Kern.schwelle(k); return summe; }; // auch schon "verbrauchte" Erfahrung
// Bot: steht an der Glocke und wirft und schlägt ohne Pause (die Figur ist praktisch unverwundbar, es geht um die Dauer)
const dauerBot = (z) => {
  const s = z.spieler[0];
  const g = glocke(z);
  const dx = g.x - s.x;
  const dy = g.y - s.y;
  return [{ rechts: dx > 1.0, links: dx < -1.0, unten: dy > 0.2, oben: dy < -0.2, schlagen: Math.hypot(dx, dy) < 1.6, werfen: true, ziel: { x: g.x, y: g.y } }];
};

test("Wenn die Höchstwerte aus den Datensätzen gerechnet werden, dann braucht auch die voll ausgebaute Figur allein für den Schaden an der Glocke mindestens mindestSekunden", () => {
  const h = hoechstwerte();
  const reinerSchaden = DATEN.leben / h.dps; // Sekunden, wenn jeder Wurf und jeder Schlag trifft, ohne die Schutzpausen
  assert.ok(reinerSchaden >= DATEN.mindestSekunden, "reiner Schaden mindestens " + DATEN.mindestSekunden + " s: " + reinerSchaden.toFixed(1));
  assert.ok(reinerSchaden <= DATEN.mindestSekunden * 1.5, "und nicht unnötig länger (sonst Leben senken): " + reinerSchaden.toFixed(1));
  const start = Kern.neuesSpiel(1, { raum: BOSS_EINZEL }).spieler[0];
  const startDps = (start.wurfSchaden / start.abklingWurf + start.schlagSchaden / SCHLAG_ABKLINGZEIT) * Kern.TICKS_PRO_SEKUNDE;
  assert.ok(h.dps / startDps > 3, "die volle Ausrüstung ist spürbar (mehr als 3-mal) so stark wie der Start: " + (h.dps / startDps).toFixed(1));
});

test("Wenn ein voll ausgebauter Spieler die Glocke ohne Pause trifft, dann dauert der Kampf mindestens mindestSekunden (mit allen Schutzpausen)", () => {
  let z = vollAusgebaut(ohneRuhe(bossKampf()));
  let n = 0;
  for (; n < 20 * 60 * 60 && glocke(z); n++) z = Kern.tick(z, dauerBot(z));
  assert.equal(glocke(z), undefined, "die Glocke wird besiegt");
  assert.ok(n / Kern.TICKS_PRO_SEKUNDE >= DATEN.mindestSekunden, "Kampfdauer " + (n / 60).toFixed(1) + " s");
  assert.ok(n / Kern.TICKS_PRO_SEKUNDE <= 120, "und er zieht sich nicht endlos: " + (n / 60).toFixed(1) + " s");
});

test("Wenn die Glocke unter die Grenzen der Phasen fällt, dann wechselt sie exakt an den Grenzen (ruhig, alarm, pausenklingel)", () => {
  const phaseBei = (leben) => glocke(Kern.tick(mitLeben(ohneRuhe(bossKampf()), leben), [{}])).phase;
  const L = DATEN.leben;
  assert.equal(phaseBei(L), "ruhig");
  assert.equal(phaseBei(L * DATEN.alarmUnter), "ruhig", "genau 50 % ist noch ruhig");
  assert.equal(phaseBei(L * DATEN.alarmUnter - 1), "alarm");
  assert.equal(phaseBei(L * DATEN.pausenklingelUnter), "alarm", "genau 25 % ist noch Alarm");
  assert.equal(phaseBei(L * DATEN.pausenklingelUnter - 1), "pausenklingel");
  assert.equal(phaseBei(1), "pausenklingel");
});

test("Wenn die Glocke in der Pausenklingel angreift, dann feuert sie eine rotierende Spirale: Salven mit gleichem Drehwinkel", () => {
  const p = DATEN.phasen.pausenklingel;
  let z = nurGlocke(mitLeben(ohneRuhe(bossKampf()), KLINGEL_LEBEN), { abklingzeit: 0 });
  const winkel = [];
  for (let n = 0; n < p.spiralTakt * (p.spiralZahl + 3); n++) {
    const alt = glocke(z);
    z = Kern.tick(z, [{}]);
    const neu = z.geschosse.filter((g) => Math.hypot(g.x - alt.x, g.y - alt.y) <= Math.hypot(g.vx, g.vy) * 1.0001);
    if (neu.length === p.spiralArme) winkel.push(Math.atan2(neu[0].vy, neu[0].vx));
  }
  assert.ok(winkel.length >= p.spiralZahl - 2, "viele Salven: " + winkel.length);
  const dreh = (a, b) => (((b - a) % Math.PI) + Math.PI) % Math.PI; // zwei Arme gegenüber: Drehung nur modulo 180 Grad erkennbar
  for (let k = 1; k < 8; k++) nahe(dreh(winkel[k - 1], winkel[k]), p.spiralWinkel % Math.PI, 1e-6);
});

test("Wenn die Glocke in der Pausenklingel ist, dann greift sie öfter an als im Alarm", () => {
  const angriffe = (leben) => {
    const z = ticks(mitLeben(ohneRuhe(bossKampf()), leben), [{}], 480);
    return glocke(z).angriffe;
  };
  assert.ok(angriffe(KLINGEL_LEBEN) > angriffe(ALARM_LEBEN), "mehr Angriffe als im Alarm");
  assert.ok(angriffe(ALARM_LEBEN) > angriffe(DATEN.leben), "und der Alarm mehr als die ruhige Phase");
});

test("Wenn die Glocke in einer Schutzpause ist, dann nimmt sie durch Wurf und Schlag keinen Schaden, und das Geschoss verschwindet trotzdem", () => {
  const stelle = (schutz) => {
    const z = nurGlocke(ohneRuhe(bossKampf()), { schutz, abklingzeit: 500, schutzIn: 500 });
    return { ...z, spieler: z.spieler.map((s) => ({ ...s, x: 15, y: 5.5 })) };
  };
  const eingabe = [{ werfen: true, schlagen: true, ziel: { x: 16.5, y: 5.5 } }];
  const voll = glocke(bossKampf()).leben;
  const geschuetzt = ticks(stelle(30), eingabe, 12);
  assert.equal(glocke(geschuetzt).leben, voll, "kein Schaden in der Schutzpause");
  assert.ok(!geschuetzt.geschosse.some((g) => g.von !== "gegner" && g.x > 16), "das Wurfgeschoss ist verbraucht");
  const ungeschuetzt = ticks(stelle(0), eingabe, 12);
  assert.ok(glocke(ungeschuetzt).leben < voll, "ohne Schutz trifft derselbe Wurf und Schlag");
});

test("Wenn die Schutzpause beginnt, dann dauert sie schutzDauer Ticks, die Glocke feuert einen großen Ring, und sie kommt nach schutzAlle Ticks wieder", () => {
  const p = DATEN.phasen.ruhig;
  let z = nurGlocke(ohneRuhe(bossKampf()), { schutzIn: 1, abklingzeit: 0 });
  const vorher = z.geschosse.length;
  z = Kern.tick(z, [{}]);
  assert.equal(glocke(z).schutz, DATEN.schutzDauer, "unverwundbar von diesem Tick an");
  assert.ok(z.geschosse.length - vorher >= p.schutzRing, "großer Ring: " + (z.geschosse.length - vorher));
  assert.ok(p.schutzRing > p.ring, "größer als der normale Ring");
  const beginne = [1];
  let geschuetzt = 1;
  for (let n = 2; n < 3000; n++) {
    z = Kern.tick(z, [{}]);
    if (glocke(z).schutz > 0) geschuetzt++;
    if (glocke(z).schutz === DATEN.schutzDauer) beginne.push(n);
  }
  assert.ok(beginne.length >= 3, "weitere Schutzpausen: " + beginne.length);
  assert.equal(geschuetzt, beginne.length * DATEN.schutzDauer, "jede Pause dauert genau schutzDauer Ticks");
  assert.equal(beginne[1] - beginne[0], p.schutzAlle, "Abstand = schutzAlle der Phase");
});

test("Wenn die Glocke Helfer ruft, dann kündigt sie sie erst an und lässt sie nach der Vorlaufzeit auf freien Kacheln erscheinen, weit weg von der Figur", () => {
  const raum = bossRaum([3, 5, "S"], [16, 5, "B"], [19, 5, "X"], [10, 2, "o"], [10, 8, "o"], [13, 5, "o"], [7, 3, "o"], [14, 8, "o"], [17, 2, "o"], [5, 9, "o"], [8, 6, "o"]);
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const z0 = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0, raum });
    let z = nurGlocke(ohneRuhe({ ...z0, spieler: z0.spieler.map((s) => ({ ...s, herzen: 99999, herzenMax: 99999 })) }), { rufIn: 1 });
    z = Kern.tick(z, [{}]);
    const ruf = glocke(z).ruf;
    assert.equal(ruf.ticks, DATEN.rufVorlauf, "Ankündigung läuft");
    assert.equal(helferDa(z).length, 0, "noch kein Helfer");
    assert.notEqual(z.zufall, z0.zufall, "der Zufall wurde weitergereicht");
    for (let n = 0; n < DATEN.rufVorlauf; n++) z = Kern.tick(z, [{}]);
    const helfer = helferDa(z);
    assert.ok(helfer.length >= 1 && helfer.length <= DATEN.phasen.ruhig.rufZahl, "Seed " + seed + ": Helfer " + helfer.length);
    assert.equal(glocke(z).ruf, null, "Ankündigung vorbei");
    for (const h of helfer) {
      const c = z.raum.kacheln[Math.floor(h.y)][Math.floor(h.x)];
      assert.ok(!"#oTX".includes(c), "Seed " + seed + ": Helfer steht auf " + c);
      assert.ok(Math.hypot(h.x - z.spieler[0].x, h.y - z.spieler[0].y) >= DATEN.helferAbstand - 0.5, "Seed " + seed + ": zu nah an der Figur");
      // so viele Leben wie ein Gegner dieses Typs, der im Erdgeschoss im Raum steht (dort sind Gegner zäher)
      const imEG = Kern.neuesSpiel(1, { ebene: 0, raum: bossRaum([3, 5, "S"], [10, 5, Object.keys(ZEICHEN).find((c) => ZEICHEN[c] === h.typ)]) }).gegner[0].leben;
      assert.ok(h.leben === imEG && h.id >= z0.naechsteId, "frische Gegner mit neuer id");
    }
    assert.equal(new Set(z.gegner.map((g) => g.id)).size, z.gegner.length, "Seed " + seed + ": ids eindeutig");
    assert.equal(z.naechsteId, z0.naechsteId + helfer.length, "naechsteId zählt weiter");
  }
});

test("Wenn die Glocke Helfer ruft, dann kommen sie aus der Gegnerliste des Themas des Stockwerks", () => {
  for (const thema of Object.keys(Kern.THEMEN)) {
    const z0 = Kern.neuesSpiel(5, { phase: "spiel", ebene: 0, raum: BOSS_EINZEL, thema });
    let z = nurGlocke(ohneRuhe({ ...z0, spieler: z0.spieler.map((s) => ({ ...s, herzen: 99999, herzenMax: 99999 })) }), { rufIn: 1 });
    const gesehen = new Set();
    for (let n = 0; n < 4000; n++) {
      z = Kern.tick(z, [{}]);
      z = { ...z, gegner: z.gegner.map((g) => (g.typ === "schulglocke" ? g : { ...g, leben: 0 })).filter((g) => g.typ === "schulglocke" || (gesehen.add(g.typ), false)) }; // Helfer sofort wieder entfernen
    }
    assert.ok(gesehen.size >= 1, thema + ": es wurden Helfer gerufen");
    for (const typ of gesehen) assert.ok(Kern.THEMEN[thema].gegner[typ] > 0, thema + ": " + typ + " gehört zum Thema");
  }
});

test("Wenn die Glocke lange kämpft, dann leben nie mehr Helfer als maxHelfer gleichzeitig, und das Maximum wird auch erreicht", () => {
  let z = vollAusgebaut(ohneRuhe(bossKampf())); // praktisch unverwundbar
  z = { ...z, spieler: z.spieler.map((s) => ({ ...s, ...KAMPF_SPIELER })) };
  z = nurGlocke(z, { leben: DATEN.leben * 0.9 }); // lang in der ruhigen Phase (kein Schaden von uns: die Figur tut nichts)
  let hoechst = 0;
  for (let n = 0; n < 6000; n++) {
    z = Kern.tick(z, [{}]);
    hoechst = Math.max(hoechst, helferDa(z).length);
    assert.ok(helferDa(z).length <= DATEN.maxHelfer, "Tick " + n + ": " + helferDa(z).length);
  }
  assert.equal(hoechst, DATEN.maxHelfer);
});

test("Wenn die Figur sich bewegt, dann erscheinen Helfer nie näher als helferAbstand und nie in festen Kacheln (Läufer im Raum mit Tischen)", () => {
  const raum = bossRaum([3, 5, "S"], [16, 5, "B"], [19, 5, "X"], [10, 2, "o"], [10, 8, "o"], [13, 5, "o"], [7, 3, "o"], [14, 8, "o"], [17, 2, "o"]);
  let z = vollAusgebaut(ohneRuhe(Kern.neuesSpiel(3, { phase: "spiel", ebene: 0, raum })));
  let neue = 0;
  for (let n = 0; n < 4000; n++) {
    const ids = new Set(z.gegner.map((g) => g.id));
    z = Kern.tick(z, [{ rechts: n % 300 < 150, links: n % 300 >= 150, oben: n % 200 < 100, unten: n % 200 >= 100 }]);
    for (const h of z.gegner.filter((g) => !ids.has(g.id))) {
      neue++;
      const c = z.raum.kacheln[Math.floor(h.y)][Math.floor(h.x)];
      assert.ok(c !== "#" && c !== "o", "Tick " + n + ": Helfer in " + c);
      assert.ok(Math.hypot(h.x - z.spieler[0].x, h.y - z.spieler[0].y) >= DATEN.helferAbstand - 0.01, "Tick " + n + ": zu nah");
    }
    z = { ...z, gegner: z.gegner.filter((g) => g.typ === "schulglocke") }; // Helfer wieder weg, damit weitere kommen
  }
  assert.ok(neue >= 6, "genug Helfer geprüft: " + neue);
});

test("Wenn die Glocke ihre Helfer ruft, während die Figur sie kaputt macht, dann geben die Helfer Erfahrung wie normale Gegner und zählen in der Statistik", () => {
  const z0 = mitHelfern(ohneRuhe(bossKampf()), "vokabelheft");
  const z1 = nurGlocke({ ...z0, spieler: z0.spieler.map((s) => ({ ...s, x: 5.5, y: 2.5 })) }, { abklingzeit: 500, schutzIn: 500, rufIn: 500 });
  const z = bis(z1, [{ schlagen: true, ziel: { x: 6.5, y: 2.5 } }], (s) => helferDa(s).length === 0, 120);
  assert.equal(helferDa(z).length, 0);
  assert.equal(z.statistik.besiegt, 1);
  assert.equal(gesamtErfahrung(z.spieler[0]), Kern.GEGNERTYPEN.vokabelheft.erfahrung, "Erfahrung des Vokabelhefts");
});

test("Wenn die Glocke besiegt wird, dann verschwinden die Helfer sofort ohne Erfahrung, Drop und Statistik, und die Tür ist offen", () => {
  let z = mitHelfern(ohneRuhe(bossKampf()), "vokabelheft", "kolben", "kopierer");
  z = mitLeben({ ...z, spieler: z.spieler.map((s) => ({ ...s, x: 15, y: 5.5 })) }, 1);
  z = bis(z, [{ schlagen: true, ziel: { x: 16.5, y: 5.5 } }], (s) => !glocke(s), 60);
  assert.equal(z.gegner.length, 0, "keine Helfer mehr");
  assert.equal(z.raum.tuerenZu, false, "die Tür öffnet im selben Tick");
  assert.equal(z.statistik.besiegt, 1, "nur die Glocke zählt");
  assert.equal(gesamtErfahrung(z.spieler[0]), Kern.GEGNERTYPEN.schulglocke.erfahrung, "Erfahrung nur für die Glocke");
  assert.equal(z.gegenstaende.length, 0, "keine Drops der Helfer");
});

test("Wenn die Glocke kämpft, dann läuft der ganze Kampf (alle Phasen, Schutzpausen, Helfer) deterministisch, JSON-fähig und ohne den alten Zustand zu verändern", () => {
  const lauf = () => {
    let z = nurGlocke(vollAusgebaut(ohneRuhe(bossKampf())), { schutzIn: 100, rufIn: 100 });
    const phasen = new Set();
    for (let n = 0; n < 1800; n++) {
      const alt = JSON.stringify(z);
      const neu = Kern.tick(z, dauerBot(z).map((e) => ({ ...e, werfen: n % 2 === 0 })));
      assert.equal(JSON.stringify(z), alt, "Tick " + n + " verändert den alten Zustand");
      z = neu;
      if (!glocke(z)) break;
      phasen.add(glocke(z).phase);
      if (n % 150 === 0) z = nurGlocke(z, { leben: glocke(z).leben - DATEN.leben * 0.08 }); // schneller durch die Phasen
    }
    return { z, phasen };
  };
  const a = lauf();
  assert.deepStrictEqual(a.z, lauf().z);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a.z)), a.z);
  assert.ok(a.phasen.size >= 2, "mehrere Phasen im Lauf");
});

test("Wenn ein voll ausgebauter Bot kämpft, dann bleibt die Glocke in jedem Schutz-Tick unverletzt, und Schutz, Helfer und alle drei Phasen kommen vor", () => {
  let z = vollAusgebaut(ohneRuhe(bossKampf()));
  const phasen = new Set();
  let schutzTicks = 0;
  let hoechstHelfer = 0;
  for (let n = 0; n < 20 * 3600 && glocke(z); n++) {
    const alt = glocke(z);
    z = Kern.tick(z, dauerBot(z));
    const g = glocke(z);
    if (!g) break;
    phasen.add(g.phase);
    hoechstHelfer = Math.max(hoechstHelfer, helferDa(z).length);
    if (g.schutz > 0) { schutzTicks++; assert.equal(g.leben, alt.leben, "Tick " + n + ": Schaden im Schutz"); }
  }
  assert.deepStrictEqual([...phasen].sort(), ["alarm", "pausenklingel", "ruhig"]);
  assert.ok(schutzTicks >= 2 * DATEN.schutzDauer, "mindestens zwei Schutzpausen: " + schutzTicks);
  assert.ok(hoechstHelfer >= 1 && hoechstHelfer <= DATEN.maxHelfer);
});

test("Wenn mit Startwerten gekämpft wird, dann ist der Kampf deutlich länger als mit voller Ausrüstung (feste Leben, kein Mitwachsen)", () => {
  let z = ohneRuhe(bossKampf(99999));
  let n = 0;
  for (; n < 12 * 60 * 60 && glocke(z); n++) z = Kern.tick(z, dauerBot(z));
  assert.equal(glocke(z), undefined);
  assert.ok(n / 60 > 3 * DATEN.mindestSekunden, "Startwerte: " + (n / 60).toFixed(0) + " s"); // die volle Ausrüstung ist mehr als 3-mal so stark
});
