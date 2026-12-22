// #90, #95 Koop-Räume für 2 bis 4 Figuren: mehr Gegner, ein Gegenstand je Figur, Drops je Figur wie allein. Alles über Kern.neuesSpiel und Kern.tick.
const test = require("node:test");
const assert = require("node:assert/strict");
const Kern = require("../js/kern.js");

const { KOOP } = Kern;
const KOPFZAHLEN = [2, 3, 4];
const SEEDS = Array.from({ length: 40 }, (_, n) => n * 7919 + 3);
const SEITE = { N: [0, -1], S: [0, 1], W: [-1, 0], O: [1, 0] };
const start = (seed, n, opt = {}) => Kern.neuesSpiel(seed, { phase: "spiel", spielerAnzahl: n, ...opt });
const ein = (z) => z.spieler.map(() => ({}));
const zeichen = (kacheln, c) => kacheln.flatMap((zeile, j) => [...zeile].map((x, i) => (x === c ? { x: i + 0.5, y: j + 0.5 } : null))).filter(Boolean);
const abstand = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const normale = (z) => z.gegner.filter((g) => !Kern.GEGNERTYPEN[g.typ].endgegner);
const summe = (liste, f) => liste.reduce((n, g) => n + f(g), 0);

// Betritt den Raum nr durch die erste Tür eines Nachbarn (alle Figuren stehen in der Tür, ein Tick). Der Zufallsstand davor ist für jede Zahl von Figuren derselbe.
function betrete(z, nr) {
  const R = z.stockwerk.raeume;
  for (let a = 0; a < R.length; a++) {
    const ks = R[a].kacheln, h = ks.length, b = ks[0].length;
    for (const t of zeichen(ks, "T")) {
      const i = Math.floor(t.x), j = Math.floor(t.y), [dx, dy] = SEITE[j === 0 ? "N" : j === h - 1 ? "S" : i === 0 ? "W" : "O"];
      if (R[nr].gitter.x !== R[a].gitter.x + dx || R[nr].gitter.y !== R[a].gitter.y + dy) continue;
      const neu = Kern.tick({ ...z, gegner: [], zufall: 4711 + nr, raum: { breite: b, hoehe: h, kacheln: ks, tuerenZu: false }, stockwerk: { ...z.stockwerk, aktuell: a }, spieler: z.spieler.map((s) => ({ ...s, x: t.x, y: t.y })) }, ein(z));
      if (neu.stockwerk.aktuell === nr) return neu;
    }
  }
  return null;
}
// Alle Räume einer Art in vielen Stockwerken: fn(Raum für n Figuren, derselbe Raum für eine Figur)
function jederRaum(n, art, fn, opt = {}, seeds = SEEDS) {
  let gesehen = 0;
  for (const seed of seeds) {
    const viele = start(seed, n, opt), eine = start(seed, 1, opt);
    viele.stockwerk.raeume.forEach((r, nr) => {
      if (!art(r)) return;
      const a = betrete(viele, nr), b = betrete(eine, nr);
      if (a && b) { gesehen++; fn(a, b, "Seed " + seed + ", Raum " + nr + ", " + n + " Figuren"); }
    });
  }
  assert.ok(gesehen > 0, "es gab solche Räume");
  return gesehen;
}
const kampf = (r) => r.typ === "normal" || r.typ === "gegenstand" || r.typ === "treppe";
function erreichbar(ks, von) {
  const gesehen = new Set(), schlange = [[Math.floor(von.x), Math.floor(von.y)]];
  gesehen.add(schlange[0].join());
  for (const [i, j] of schlange) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const c = ks[j + b] && ks[j + b][i + a], k = [i + a, j + b];
    if (c === undefined || c === "#" || c === "o" || gesehen.has(k.join())) continue;
    gesehen.add(k.join()); schlange.push(k);
  }
  return (p) => gesehen.has([Math.floor(p.x), Math.floor(p.y)].join());
}
const vonTueren = (ks, p) => Math.min(...zeichen(ks, "T").map((t) => Math.max(Math.abs(t.x - p.x), Math.abs(t.y - p.y))));

// ===== Schatzraum =====

test("Wenn 2 bis 4 Figuren den Schatzraum betreten, dann stehen dort so viele Podeste mit verschiedenen neuen Schätzen, erreichbar und mit Abstand; allein eines", () => {
  let amPlatz = 0, gesamt = 0;
  for (const n of KOPFZAHLEN) jederRaum(n, (r) => r.typ === "schatz", (z, allein, wo) => {
    const podeste = zeichen(z.raum.kacheln, "P");
    assert.equal(podeste.length, n, wo);
    assert.equal(z.gegenstaende.length, n, wo);
    assert.equal(new Set(z.gegenstaende.map((g) => g.typ)).size, n, wo + ": verschiedene");
    const hin = erreichbar(z.raum.kacheln, z.spieler[0]);
    z.gegenstaende.forEach((g, k) => {
      assert.ok(Kern.SCHAETZE[g.typ], wo);
      assert.ok(podeste.some((p) => abstand(p, g) === 0), wo + ": auf einem Podest");
      assert.ok(hin(g), wo + ": erreichbar");
      assert.ok(vonTueren(z.raum.kacheln, g) >= 3, wo + ": Abstand zu Türen");
      assert.ok(g.x > 2 && g.y > 2 && g.x < z.raum.breite - 2 && g.y < z.raum.hoehe - 2, wo + ": nicht direkt an der Wand (dort verdecken Wandbilder und Anzeigen das Podest)");
      if (!abstand(g, allein.gegenstaende[0]) || !(g.x < 4 && (g.y < 5 || g.y > z.raum.hoehe - 5))) amPlatz++; // nicht unter den Herzen der Mitspieler oder den Münzen
      gesamt++;
      for (const h of z.gegenstaende.slice(k + 1)) assert.ok(abstand(g, h) >= KOOP.dingAbstand, wo + ": Abstand " + abstand(g, h));
    });
    assert.equal(z.gegner.length, 0, wo);
    assert.equal(zeichen(allein.raum.kacheln, "P").length, 1);
    assert.equal(allein.gegenstaende.length, 1);
    assert.equal("podest" in allein.gegenstaende[0], false, "allein ohne Sperre");
  });
  assert.equal(amPlatz, gesamt, "in den linken Ecken verdecken Anzeigen das Podest");
});

test("Wenn eine Figur einen Schatz schon hat, dann steht er nicht auf den Podesten; sind alle vergeben, kommen solche, die nicht jede Figur hat", () => {
  const alle = Object.keys(Kern.SCHAETZE).filter((t) => !Kern.SCHAETZE[t].schule), nr = (z) => z.stockwerk.raeume.findIndex((r) => r.typ === "schatz");
  const mit = (z, listen) => ({ ...z, spieler: z.spieler.map((s, k) => ({ ...s, gesammelt: Object.fromEntries((listen[k] || []).map((t) => [t, 1])) })) });
  const z = start(3, 2), frei = alle.slice(-3);
  const a = betrete(mit(z, [alle.slice(0, 5), alle.slice(5, -3)]), nr(z));
  assert.ok(a.gegenstaende.length === 2 && a.gegenstaende.every((g) => frei.includes(g.typ)), JSON.stringify(a.gegenstaende));
  const b = betrete(mit(z, [alle, alle.slice(0, 4)]), nr(z));
  assert.ok(b.gegenstaende.length === 2 && b.gegenstaende.every((g) => !alle.slice(0, 4).includes(g.typ)), JSON.stringify(b.gegenstaende));
});

// Schatzraum mit festen Schätzen; stelle(z, k, ort): Figur k steht an diesem Ort
const SCHATZRAUM = ["####################", "#..................#", "#.S................#", "#..................#", "#.........P........#", "#..................#", "#..................#", "T..................#", "#..................#", "####################"];
const NEBENAN = ["####################", "#..................#", "#..................#", "#..................#", "#..................#", "#..................#", "#..................#", "#..................T", "#..................#", "####################"];
const schatzraum = (n = 2, typen = ["navi", "kaugummi", "textmarker", "brotdose"]) => {
  const z = start(1, n, { stockwerk: [{ gitter: { x: 1, y: 0 }, kacheln: SCHATZRAUM }, { gitter: { x: 0, y: 0 }, kacheln: NEBENAN }] });
  return { ...z, gegenstaende: z.gegenstaende.map((g, k) => ({ ...g, typ: typen[k] })) };
};
const stelle = (z, k, ort) => ({ ...z, spieler: z.spieler.map((s, nr) => (nr === k ? { ...s, x: ort.x, y: ort.y } : s)) });
const auf = (z, k, typ) => Kern.tick(stelle(z, k, z.gegenstaende.find((g) => g.typ === typ)), ein(z));
const hat = (z, k, typ) => z.spieler[k].gesammelt[typ] > 0;
const WEG = { x: 2.5, y: 8.5 };

test("Wenn eine Figur einen Schatz genommen hat, dann bleiben die übrigen für die anderen, auch wenn sie den Raum verlässt und wiederkommt", () => {
  for (const n of KOPFZAHLEN) {
    let z = auf(schatzraum(n), 0, "navi");
    assert.ok(hat(z, 0, "navi"));
    z = auf({ ...z, meldung: null }, 0, "kaugummi");
    assert.equal(hat(z, 0, "kaugummi"), false, "gesperrt");
    assert.ok(z.gegenstaende.some((g) => g.typ === "kaugummi"), "liegt noch da");
    assert.match(z.meldung.text, /Schatz/);
    z = Kern.tick(stelle(stelle(z, 1, WEG), 0, { x: 0.5, y: 7.5 }), ein(z)); // hinaus
    assert.equal(z.stockwerk.aktuell, 1);
    z = Kern.tick(stelle(z, 0, { x: 19.5, y: 7.5 }), ein(z)); // und zurück
    assert.equal(z.stockwerk.aktuell, 0);
    assert.equal(z.gegenstaende.length, n - 1);
    z = auf(z, 0, "kaugummi");
    assert.equal(hat(z, 0, "kaugummi"), false, "immer noch gesperrt");
    z = auf(z, 1, "kaugummi");
    assert.ok(hat(z, 1, "kaugummi"), "die andere bekommt ihn");
    if (n > 2) assert.equal(hat(auf(z, 1, "textmarker"), 1, "textmarker"), false, "und ist dann auch gesperrt");
  }
});

test("Wenn eine Figur beim Schatz ihre alte Wurfart liegen lässt, dann darf die andere sie zusätzlich nehmen; wer zurücktauscht, gibt den Schatz wieder frei", () => {
  let z = schatzraum(2, ["bumerang", "wasserbombe"]);
  z = { ...z, spieler: z.spieler.map((s, k) => (k === 0 ? { ...s, wurfart: "knetmine", gesammelt: { knetmine: 1 }, knetmine: 1 } : s)) };
  z = auf(z, 0, "bumerang");
  assert.equal(z.spieler[0].wurfart, "bumerang");
  const alt = z.gegenstaende.find((g) => g.typ === "knetmine");
  assert.ok(alt && !("podest" in alt), "die alte Wurfart ist kein Schatz des Podests");
  z = Kern.tick(stelle(z, 0, WEG), ein(z));
  assert.equal(auf(z, 0, "wasserbombe").spieler[0].wurfart, "bumerang", "der zweite Schatz ist gesperrt");
  const beide = auf(auf(z, 1, "knetmine"), 1, "wasserbombe");
  assert.equal(beide.spieler[1].wurfart, "wasserbombe", "die alte Wurfart zählt nicht als Schatz dieses Raums");
  let zurueck = auf(z, 0, "knetmine"); // Figur 0 tauscht zurück
  assert.equal(zurueck.spieler[0].wurfart, "knetmine");
  assert.equal("podest" in zurueck.spieler[0], false);
  assert.equal(zurueck.gegenstaende.filter((g) => g.podest === 0).length, 2, "beide Schätze stehen wieder zur Wahl");
  zurueck = auf(Kern.tick(stelle(zurueck, 0, WEG), ein(z)), 1, "wasserbombe");
  assert.equal(auf(zurueck, 1, "bumerang").spieler[1].wurfart, "wasserbombe", "wer schon einen hat, bekommt den zurückgelegten nicht auch noch");
  assert.equal(auf(zurueck, 0, "bumerang").spieler[0].wurfart, "bumerang", "Figur 0 darf neu wählen");
});

test("Wenn die Figuren ins nächste Stockwerk gehen, dann gilt die Sperre dort nicht mehr", () => {
  const z = auf(schatzraum(2), 0, "navi");
  assert.ok(z.spieler[0].podest);
  assert.equal(Kern.neuesSpiel(5, { spieler: z.spieler }).spieler.some((s) => "podest" in s), false);
});

// ===== Räume mit Gegenstand, Kiosk =====

test("Wenn in einem Raum ein Gegenstand liegt, dann liegt dort im Koop einer je Figur, ohne Sperre; auch im Startraum", () => {
  for (const n of KOPFZAHLEN) {
    const pruefe = (z, allein, wo) => {
      const g = zeichen(z.raum.kacheln, "g").length;
      assert.equal(allein.gegenstaende.length, g, wo);
      assert.equal(z.gegenstaende.length, g * n, wo);
      assert.ok(z.gegenstaende.every((d) => !("podest" in d) && erreichbar(z.raum.kacheln, z.spieler[0])(d)), wo);
      assert.equal(new Set(z.gegenstaende.map((d) => d.x + "," + d.y)).size, g * n, wo + ": jeder auf seiner Kachel");
    };
    jederRaum(n, (r) => kampf(r) && zeichen(r.kacheln, "g").length > 0, pruefe);
    SEEDS.forEach((seed) => pruefe(start(seed, n), start(seed, 1), "Startraum " + seed));
  }
});

test("Wenn zwei Figuren den Kiosk betreten, dann ist er genau wie allein und ohne Gegner", () => {
  jederRaum(2, (r) => r.typ === "kiosk", (z, allein, wo) => {
    const ohneId = (l) => l.map(({ id, ...g }) => g); // die Nummern zählen weiter: im Startraum lagen mehr Gegenstände
    assert.deepEqual(ohneId(z.gegenstaende), ohneId(allein.gegenstaende), wo);
    assert.deepEqual(z.raum, allein.raum, wo);
    assert.equal(z.gegner.length, 0, wo);
  });
});

test("Wenn drei oder vier Figuren den Kiosk betreten, dann liegt je Kopf so viel Ware wie zu zweit, erreichbar, mit Abstand und mit einem Apfel mehr (#98)", () => {
  for (const n of [3, 4]) for (const schule of [0, 2]) {
    let alle = 0;
    const gesehen = jederRaum(n, (r) => r.typ === "kiosk", (z, allein, wo) => {
      const waren = z.gegenstaende, soll = Math.ceil((allein.gegenstaende.length * n) / 2);
      assert.ok(waren.length > allein.gegenstaende.length && waren.length <= soll, wo + ": " + waren.length);
      if (waren.length === soll) alle++;
      assert.equal(z.gegner.length, 0, wo);
      assert.equal(zeichen(z.raum.kacheln, "W").length, waren.length, wo + ": jeder Warenplatz hat Ware");
      const da = erreichbar(z.raum.kacheln, z.spieler[0]);
      waren.forEach((w, k) => {
        assert.ok(w.preis > 0 && da(w), wo);
        assert.ok(vonTueren(z.raum.kacheln, w) >= 2, wo + ": Tür frei");
        waren.slice(0, k).forEach((v) => assert.ok(abstand(v, w) >= 2, wo + ": Abstand " + abstand(v, w)));
      });
      const zahl = (l, t) => l.filter((w) => w.typ === t).length;
      assert.ok(zahl(waren, "apfel") > zahl(allein.gegenstaende, "apfel"), wo + ": Apfel");
      assert.ok(allein.gegenstaende.every((w) => waren.some((v) => v.x === w.x && v.y === w.y)), wo + ": die Plätze der ersten Reihe bleiben");
    }, { schule });
    assert.ok(alle >= gesehen * 0.9, n + " Figuren: fast immer passt alles (" + alle + " von " + gesehen + ")");
  }
});

// ===== Gegner =====

test("Wenn n Figuren einen Kampfraum betreten, dann ist er zusammen 1,25 × n-mal so zäh wie allein: n-mal so viele Gegner bis zur Obergrenze, der Rest über Leben", () => {
  assert.equal(KOOP.leben, 1.25);
  let gedeckelt = 0;
  for (const n of KOPFZAHLEN) for (const ebene of [2, 0]) jederRaum(n, kampf, (z, allein, wo) => {
    const gross = z.raum.breite > 20 || z.raum.hoehe > 12;
    const voll = allein.gegner.length * n, grenze = gross ? KOOP.hoechstensGross : KOOP.hoechstens;
    if (voll > grenze) gedeckelt++;
    assert.equal(z.gegner.length, Math.min(voll, Math.max(grenze, allein.gegner.length)), wo);
    // dieselbe Mischung wie allein, wenn alle Platz haben (dann stimmt auch die Summe der Leben genau)
    if (voll <= grenze) assert.ok(Math.abs(summe(z.gegner, (g) => g.leben) - 1.25 * n * summe(allein.gegner, (g) => g.leben)) <= 1, wo + ": Leben");
    assert.ok(Math.abs(summe(z.gegner, (g) => g.anteil) - allein.gegner.length) < 1e-9, wo + ": Anteile");
    assert.equal(z.zufall, allein.zufall, wo + ": der normale Zufallsstand läuft wie allein");
    assert.equal(z.raum.tuerenZu, true);
    assert.ok(allein.gegner.every((g) => !("anteil" in g)), "allein ohne neues Feld");
  }, { ebene });
  assert.ok(gedeckelt > 10, "die Obergrenze kam vor");
});

test("Wenn die Obergrenze greift, dann bleibt der Gesamtfaktor: die Leben aller Gegner zusammen steigen weiter mit der Zahl der Figuren", () => {
  const je = {};
  for (const n of [1, ...KOPFZAHLEN]) je[n] = 0;
  for (const seed of SEEDS) {
    const viele = [1, ...KOPFZAHLEN].map((n) => start(seed, n, { ebene: 0 }));
    viele[0].stockwerk.raeume.forEach((r, nr) => { if (kampf(r)) viele.forEach((z, k) => { const v = betrete(z, nr); if (v) je[k + 1] += summe(v.gegner, (g) => g.leben); }); });
  }
  for (const n of KOPFZAHLEN) assert.ok(Math.abs(je[n] / je[1] / (1.25 * n) - 1) < 0.02, n + " Figuren: Faktor " + je[n] / je[1]);
});

test("Wenn Zusatzgegner entstehen, dann stehen sie frei, erreichbar, mit Abstand zu Türen und Figuren; im großen Raum außerhalb des Bildes, solange dort Platz ist", () => {
  let grosse = 0;
  for (const schule of [0, 2]) jederRaum(4, kampf, (z, allein, wo) => {
    const ks = z.raum.kacheln, hin = erreichbar(ks, z.spieler[0]), dazu = z.gegner.slice(allein.gegner.length);
    assert.equal(new Set(z.gegner.map((g) => g.x + "," + g.y)).size, z.gegner.length, wo + ": jeder auf seiner Kachel");
    assert.equal(new Set(z.gegner.map((g) => g.id)).size, z.gegner.length, wo + ": ids");
    for (const g of dazu) {
      assert.equal(ks[Math.floor(g.y)][Math.floor(g.x)], ".", wo);
      assert.ok(hin(g), wo + ": erreichbar");
      assert.ok(vonTueren(ks, g) >= 3, wo + ": Türen");
      assert.ok(z.spieler.every((s) => abstand(s, g) >= KOOP.figurAbstand), wo + ": Figuren");
    }
    if (z.raum.breite > 20 || z.raum.hoehe > 12) {
      grosse++;
      const s = z.spieler[0], kx = Math.max(0, Math.min(z.raum.breite - 20, s.x - 10)), ky = Math.max(0, Math.min(z.raum.hoehe - 12, s.y - 6));
      assert.equal(dazu.filter((g) => g.x > kx && g.x < kx + 20 && g.y > ky && g.y < ky + 12).length, 0, wo + ": außer Sicht");
    }
  }, { schule, ebene: 0 });
  assert.ok(grosse > 5, "große Räume: " + grosse);
});

test("Wenn der Raum Start-, Schatzraum oder Kiosk ist, dann bleibt er im Koop ohne Gegner", () => {
  for (const seed of SEEDS) assert.equal(start(seed, 4, { schule: 2, ebene: 0 }).gegner.length, 0);
  jederRaum(4, (r) => r.typ === "schatz" || r.typ === "kiosk", (z, allein, wo) => assert.equal(z.gegner.length, 0, wo), { schule: 2, ebene: 0 });
});

test("Wenn ein Endgegner wartet, dann steht er auch im Koop allein und hat 1,25 × n-mal so viel Leben wie für eine Figur", () => {
  for (const [schule, typ] of [[0, "schulglocke"], [1, "ballmaschine"], [2, "turmuhr"]]) {
    assert.equal(Kern.GEGNERTYPEN[typ].koopFaktor, 1.25);
    for (const n of KOPFZAHLEN) jederRaum(n, (r) => r.typ === "ausgang", (z, allein, wo) => {
      assert.deepEqual(z.gegner.map((g) => g.typ), [typ], wo);
      assert.equal(z.gegner[0].leben, Math.ceil(1.25 * n * allein.gegner[0].leben), wo);
      assert.equal(z.gegner[0].lebenMax, z.gegner[0].leben, wo);
    }, { schule, ebene: 0 }, SEEDS.slice(0, 4));
  }
});

test("Wenn der Easy Mode an ist, dann hat der Koop-Raum n-mal so viele Gegner wie derselbe Raum allein im Easy Mode", () => {
  let weniger = 0;
  jederRaum(2, kampf, (z, allein, wo) => {
    assert.equal(z.gegner.length, 2 * allein.gegner.length, wo);
    assert.ok(Math.abs(summe(z.gegner, (g) => g.leben) - 2.5 * summe(allein.gegner, (g) => g.leben)) <= 1, wo);
    if (allein.gegner.length < zeichen(allein.raum.kacheln, "v").length + zeichen(allein.raum.kacheln, "k").length + zeichen(allein.raum.kacheln, "w").length) weniger++;
  }, { modus: "easy" });
  assert.ok(weniger > 0, "Easy lässt Gegner weg");
});

// ===== Erfahrung und Drops =====

test("Wenn n Figuren einen Raum leeren, dann bekommt jede so viel Erfahrung wie eine Figur allein (ohne Rundungsrest)", () => {
  const leere = (z) => Kern.tick({ ...z, ruhe: 0, spieler: z.spieler.map((s) => ({ ...s, stufe: 40 })), gegner: z.gegner.map((g) => ({ ...g, leben: 0 })) }, ein(z));
  const einzeln = (z) => { // einer nach dem anderen: so fallen Bruchteile auf
    z = { ...z, spieler: z.spieler.map((s) => ({ ...s, stufe: 40 })) };
    for (const id of z.gegner.map((g) => g.id)) z = { ...Kern.tick({ ...z, ruhe: 9, gegner: z.gegner.map((g) => (g.id === id ? { ...g, leben: 0 } : g)) }, ein(z)) };
    return z;
  };
  for (const n of KOPFZAHLEN) jederRaum(n, kampf, (z, allein, wo) => {
    const soll = leere(allein).spieler[0].erfahrung;
    assert.ok(soll > 0);
    for (const s of leere(z).spieler) assert.equal(s.erfahrung, soll, wo);
    for (const s of einzeln(z).spieler) assert.equal(s.erfahrung, soll, wo + ", einzeln");
  }, {}, SEEDS.slice(0, 12));
});

test("Wenn viele Gegner fallen, dann liegen je Figur etwa so viele Münzen und Äpfel wie allein, seltene Fundstücke insgesamt so viele wie allein", () => {
  const RAUM = ["####################", ...Array(10).fill("#..................#"), "####################"].map((z, j) => (j === 1 ? "#S" + z.slice(2) : z));
  const zaehle = (n, anteil) => {
    const r = { muenzen: 0, apfel: 0, aktiv: 0, selten: 0 };
    let z = start(1, n, { raum: RAUM });
    const gegner = Array.from({ length: 40 }, (_, id) => ({ id, typ: "vokabelheft", x: 3.5 + (id % 10), y: 3.5 + Math.floor(id / 10), leben: 0, blinken: 0, ...(anteil ? { anteil } : {}) }));
    const wie = Math.round(250 / (anteil || 1)); // gleich viele Räume des Einzelspiels
    for (let k = 0; k < wie; k++) {
      const neu = Kern.tick({ ...z, zufall: k * 104729 + 7, gegner, gegenstaende: [], spieler: z.spieler.map((s) => ({ ...s, stufe: 99, erfahrung: 0 })) }, ein(z));
      for (const g of neu.gegenstaende) if (g.typ === "muenze") r.muenzen += g.wert; else if (g.typ === "apfel") r.apfel++; else if (Kern.AKTIVE[g.typ]) r.aktiv++; else if (Kern.SELTENE[g.typ]) r.selten++;
    }
    return r;
  };
  const allein = zaehle(1), seltenSoll = 250 * 40 * Kern.SELTEN_CHANCE_DROP * Kern.DROP_CHANCE; // rund 22; n-mal so viele wären bei zwei Figuren 45, bei vier 90
  assert.ok(allein.muenzen > 5000 && allein.apfel > 100, JSON.stringify(allein));
  for (const [n, anteil] of [[2, 1 / 2], [3, 1 / 3], [4, 1 / 4], [4, 2 / 3], [4, 1]]) { // die letzten beiden: Obergrenze erreicht, ein Gegner steht für mehr
    const r = zaehle(n, anteil), wo = n + " Figuren, Anteil " + anteil + ": " + JSON.stringify([allein, r]);
    assert.ok(Math.abs(r.muenzen / n / allein.muenzen - 1) < 0.1, wo); // steht ein Gegner für vier, verdrängt der häufigere Apfel ein paar Münzen (−9 %)
    assert.ok(Math.abs(r.apfel / n / allein.apfel - 1) < 0.3, wo);
    assert.ok(r.selten > 0 && r.selten < 1.75 * seltenSoll, wo + ": seltene wirken auf alle, also nicht n-mal so viele");
  }
});

test("Wenn der Endgegner im Koop fällt, dann liegen für jede Figur Münzen und Beute da", () => {
  const RAUM = ["####################", ...Array(10).fill("#..................#"), "####################"].map((z, j) => (j === 1 ? "#S" + z.slice(2) : j === 5 ? "#.........B........#" : z));
  for (const n of [1, ...KOPFZAHLEN]) for (let seed = 0; seed < 20; seed++) {
    const z = start(seed, n, { raum: RAUM, ebene: 0 });
    const neu = Kern.tick({ ...z, zufall: seed * 7919 + 1, ruhe: 0, gegner: z.gegner.map((g) => ({ ...g, leben: 0 })) }, ein(z));
    const muenzen = neu.gegenstaende.filter((g) => g.typ === "muenze"), beute = neu.gegenstaende.filter((g) => g.typ !== "muenze");
    assert.ok(muenzen.length === n || muenzen.length === n - 1, "Münzen für jede (sehr selten fällt statt einer ein Apfel)");
    assert.ok(muenzen.every((g) => g.wert === 10));
    assert.ok(beute.length >= n && beute.length <= 2 * n + 1, n + " Figuren: " + beute.length);
    assert.equal(new Set(neu.gegenstaende.map((g) => g.x + "," + g.y)).size, neu.gegenstaende.length, "nichts liegt übereinander");
  }
});

// ===== Drei und vier Figuren =====

test("Wenn 1 bis 4 Figuren starten, dann steht jede auf einem eigenen Platz; andere Zahlen gelten als eine", () => {
  for (const seed of SEEDS) for (const n of [1, ...KOPFZAHLEN]) {
    const z = start(seed, n);
    assert.equal(z.spieler.length, n);
    assert.equal(new Set(z.spieler.map((s) => s.x + "," + s.y)).size, n, "Seed " + seed);
    assert.deepEqual(z.spieler.map((s) => s.aussehen), [1, 2, 3, 4].slice(0, n));
  }
  assert.equal(KOOP.maxFiguren, 4);
  for (const n of [0, -1, 5, 2.5, "3", null]) assert.equal(start(1, n).spieler.length, 1, String(n));
});

test("Wenn vier Figuren aufsteigen, dann wählt jede für sich, und erst dann geht es weiter", () => {
  let z = start(1, 4);
  z = Kern.tick({ ...z, spieler: z.spieler.map((s) => ({ ...s, erfahrung: Kern.schwelle(s.stufe) })) }, ein(z));
  assert.equal(z.phase, "levelup");
  assert.equal(z.auswahl.length, 4);
  for (let k = 0; k < 4; k++) {
    assert.equal(z.phase, "levelup", "Figur " + k + " fehlt noch");
    z = Kern.tick(z, z.spieler.map((_, nr) => (nr === k ? { wahl: 1 } : {})));
  }
  assert.equal(z.phase, "spiel");
  assert.ok(z.spieler.every((s) => s.stufe === 2 && Object.keys(s.gesammelt).length === 1));
});

test("Wenn von vier Figuren drei am Boden liegen, dann läuft der Run weiter und sie stehen im nächsten Raum auf; liegen alle, ist er vorbei und beginnt wieder zu viert", () => {
  const z = start(3, 4), nr = z.stockwerk.raeume.findIndex((r) => r.typ === "schatz");
  const geister = { ...z, spieler: z.spieler.map((s, k) => (k === 2 ? s : { ...s, herzen: 0 })) };
  assert.equal(Kern.tick(geister, ein(z)).phase, "spiel");
  assert.ok(betrete(geister, nr).spieler.every((s) => s.herzen > 0));
  let v = Kern.tick({ ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 0 })) }, ein(z));
  assert.equal(v.phase, "vorbei");
  v = Kern.tick({ ...v, sperre: 0 }, [{}, {}, {}, { bestaetigen: true }]);
  assert.equal(v.phase, "spiel");
  assert.equal(v.spieler.length, 4);
});

test("Wenn zwei Rechner vier Figuren mit denselben Eingaben spielen, dann ist jeder Zustand gleich und reines JSON", () => {
  let z = betrete(start(3, 4, { schule: 2, ebene: 1 }), start(3, 4, { schule: 2, ebene: 1 }).stockwerk.raeume.findIndex((r) => r.typ === "normal" || r.typ === "gegenstand"));
  assert.ok(z.gegner.length > 5);
  let b = JSON.parse(JSON.stringify(z));
  for (let t = 0; t < 400; t++) {
    const e = [0, 1, 2, 3].map((k) => ({ rechts: (t >> (4 + k)) % 2 === 0, unten: (t >> (3 + k)) % 3 === 0, werfen: true, ziel: { x: 10 + k, y: 3 + k }, wahl: k % 3 }));
    z = Kern.tick(z, e);
    b = JSON.parse(JSON.stringify(Kern.tick(b, e)));
  }
  assert.deepEqual(z, b);
});
