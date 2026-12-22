// #43 Schatzraum mit Gegenstand auf dem Podest.
// Nahtstelle: Kern.neuesSpiel und Kern.tick, der Datensatz Kern.SCHAETZE; Zufall nur aus dem Zustand.
const { test, assert, Kern, SEEDS, stockwerk } = require("./hilfen.js");

const S = Kern.SCHAETZE;
const ENTFERNT = "vkwaefuM"; // Zeichen von Gegnern (ohne Endgegner B, der nie im Schatzraum steht)

// Räume eines erzeugten Stockwerks, die man von Raum 0 aus durch Türen erreicht
function erreichbar(st) {
  const schon = new Set([0]);
  const schlange = [0];
  const delta = { N: [0, -1], S: [0, 1], W: [-1, 0], O: [1, 0] };
  for (let n = 0; n < schlange.length; n++) {
    const r = st.raeume[schlange[n]];
    for (const seite of Kern.tuerSeiten(r.kacheln)) {
      const nb = st.raeume.findIndex((q) => q.gitter.x === r.gitter.x + delta[seite][0] && q.gitter.y === r.gitter.y + delta[seite][1]);
      if (nb >= 0 && !schon.has(nb)) { schon.add(nb); schlange.push(nb); }
    }
  }
  return schon;
}

test("Wenn ein Stockwerk erzeugt wird, dann gibt es genau einen Schatzraum mit einem Podest: erreichbar, nicht Start oder Ausgang, ohne Gegner", () => {
  for (const schule of [0, 1]) {
    for (const ebene of [2, 1, 0]) {
      for (const seed of SEEDS.slice(0, 40)) {
        const z = Kern.neuesSpiel(seed, { phase: "spiel", schule, ebene });
        const st = z.stockwerk;
        const nummern = st.raeume.map((r, n) => (r.typ === "schatz" ? n : -1)).filter((n) => n >= 0);
        assert.equal(nummern.length, 1, `Seed ${seed}`);
        const r = st.raeume[nummern[0]];
        assert.notEqual(nummern[0], st.aktuell, "nicht der Startraum");
        assert.ok(!r.kacheln.join("").includes("S") && !r.kacheln.join("").includes("t") && !r.kacheln.join("").includes("X") && !r.kacheln.join("").includes("B"), "nicht Treppe, Ausgang, Boss");
        assert.equal(r.kacheln.join("").split("P").length - 1, 1, "ein Podest");
        for (const c of ENTFERNT + "g") assert.ok(!r.kacheln.join("").includes(c), "leer von " + c);
        assert.ok(erreichbar(st).has(nummern[0]), "erreichbar");
        for (const raum of st.raeume) if (raum !== r) assert.ok(!raum.kacheln.join("").includes("P"));
      }
    }
  }
});

// Ein Stockwerk mit zwei Räumen: Start links, Schatzraum rechts (Tür dazwischen)
const A = ["##########", "#........#", "#.S......T", "#........#", "##########"];
const B = ["##########", "#........#", "T...P....#", "#........#", "##########"];
const schatzEtage = (opt = {}, spieler) => {
  const z = Kern.neuesSpiel(1, { phase: "spiel", stockwerk: stockwerk(A, B).map((r, n) => (n === 1 ? { ...r, typ: "schatz" } : r)), ...opt });
  return spieler ? { ...z, spieler } : z;
};
const hinein = (z) => { for (let n = 0; n < 200 && z.stockwerk.aktuell === 0; n++) z = Kern.tick(z, [{ rechts: true }]); return z; };

test("Wenn eine Figur den Schatzraum betritt, dann liegt auf dem Podest genau ein Gegenstand aus dem Datensatz", () => {
  const z = hinein(schatzEtage());
  assert.equal(z.stockwerk.aktuell, 1);
  assert.equal(z.gegenstaende.length, 1);
  const d = z.gegenstaende[0];
  assert.ok(S[d.typ], d.typ);
  assert.deepEqual([d.x, d.y], [4.5, 2.5]);
  assert.ok(S[d.typ].name && S[d.typ].beschreibung, "Name und Wirkung für die Anzeige");
});

test("Wenn die Figur den Gegenstand aufhebt, dann wirkt er, die Meldung nennt Namen und Wirkung, und er liegt nicht mehr da", () => {
  let z = hinein(schatzEtage());
  const typ = z.gegenstaende[0].typ;
  const vorher = z.spieler[0];
  z = { ...z, spieler: [{ ...z.spieler[0], x: 4.5, y: 2.5 }] };
  z = Kern.tick(z, [{}]);
  assert.equal(z.gegenstaende.length, 0);
  assert.equal(z.spieler[0].gesammelt[typ], 1);
  assert.match(z.meldung.text, new RegExp(S[typ].name));
  const feld = Object.keys(S[typ].wirkung).find((f) => f !== "herzen");
  if (S[typ].wurfart) assert.equal(z.spieler[0].wurfart, typ); // Wurfarten (#56, #57) wirken über das Feld "wurfart"
  else assert.notEqual(z.spieler[0][feld] ?? 0, vorher[feld] ?? 0, feld + " hat sich geändert");
});

test("Wenn eine Figur einen Schatz schon hat, dann liegt er nie wieder auf einem Podest (höchstens einmal pro Run); sind alle weg, bleibt das Podest leer", () => {
  const hat = {};
  for (let k = 0; k < Object.keys(S).length; k++) {
    const z0 = schatzEtage();
    const z = hinein({ ...z0, spieler: [{ ...z0.spieler[0], gesammelt: { ...hat } }] });
    if (z.gegenstaende.length === 0) { assert.equal(Object.keys(hat).length, Object.keys(S).filter((t) => (S[t].schule || 0) <= 0).length); return; }
    const typ = z.gegenstaende[0].typ;
    assert.ok(!hat[typ], typ + " käme zweimal");
    hat[typ] = 1;
  }
  const z0 = schatzEtage();
  assert.equal(hinein({ ...z0, spieler: [{ ...z0.spieler[0], gesammelt: Object.fromEntries(Object.keys(S).map((t) => [t, 1])) }] }).gegenstaende.length, 0);
});

test("Wenn in Schule 1 ein Schatzraum entsteht, dann liegen nur Schule-1-Gegenstände dort; in Schule 2 kommen zusätzliche vor", () => {
  const typen = (schule) => new Set(SEEDS.slice(0, 60).map((seed) => {
    const z0 = Kern.neuesSpiel(seed, { phase: "spiel", schule, stockwerk: stockwerk(A, B).map((r, n) => (n === 1 ? { ...r, typ: "schatz" } : r)) });
    return hinein(z0).gegenstaende[0].typ;
  }));
  const eins = typen(0), zwei = typen(1);
  for (const t of eins) assert.ok(!S[t].schule, t + " ist erst ab Schule 2");
  assert.ok([...zwei].some((t) => S[t].schule >= 1), "Schule 2 hat zusätzliche");
  assert.ok(eins.size >= 4, "Auswahl vielfältig: " + [...eins]);
});

test("Wenn zwei Figuren spielen, dann bekommt nur die aufhebende den Gegenstand", () => {
  let z0 = schatzEtage({ spielerAnzahl: 2 });
  let z = hinein(z0);
  const typ = z.gegenstaende.find((g) => g.x === 4.5 && g.y === 2.5).typ;
  z = { ...z, spieler: [{ ...z.spieler[0], x: 4.5, y: 2.5 }, { ...z.spieler[1], x: 1.5, y: 1.5 }] };
  z = Kern.tick(z, [{}, {}]);
  assert.equal(z.spieler[0].gesammelt[typ], 1);
  assert.equal(z.spieler[1].gesammelt[typ] || 0, 0);
  assert.equal(z.gegenstaende.length, 1, "der zweite Schatz bleibt für die andere Figur (#90)");
});

test("Wenn der Gegenstand liegt und eine Figur mit Magnet nahe ist, dann bleibt er auf dem Podest und nichts bricht ab", () => {
  let z = hinein(schatzEtage());
  z = { ...z, spieler: [{ ...z.spieler[0], x: 6.5, y: 2.5, magnet: 5 }] };
  const d = z.gegenstaende[0];
  z = Kern.tick(z, [{}]);
  assert.deepEqual([z.gegenstaende[0].x, z.gegenstaende[0].y], [d.x, d.y]);
});

// ---- Wirkungen ----
const SAAL = ["##########", "#........#", "#.S......#", "#........#", "##########"];
const mit = (felder, gegner = []) => {
  const z = Kern.neuesSpiel(1, { raum: SAAL, phase: "spiel" });
  return { ...z, ruhe: 0, gegner, raum: { ...z.raum, tuerenZu: gegner.length > 0 }, spieler: [{ ...z.spieler[0], herzen: 9, herzenMax: 9, ...felder }] };
};
const heft = (id, x, y, felder) => ({ id, typ: "vokabelheft", x, y, leben: 500, blinken: 0, aufmerksam: 99999, ...felder });
const werfen = (z, ziel) => Kern.tick(z, [{ werfen: true, ziel }]);
const nimm = (typ) => Kern.tick({ ...mit({}), gegenstaende: [{ id: 5, typ, x: 2.5, y: 2.5 }], naechsteGegenstandId: 6 }, [{}]).spieler[0];

test("Wenn der Dreifachlocher aufgehoben ist, dann fliegen drei Flieger im Fächer, die zusammen so viel Schaden machen wie einer", () => {
  const s = nimm("dreifachlocher");
  const z = werfen(mit(s), { x: 8.5, y: 2.5 });
  assert.equal(z.geschosse.length, 3);
  const vys = z.geschosse.map((g) => g.vy).sort((a, b) => a - b);
  assert.ok(vys[0] < 0 && Math.abs(vys[1]) < 1e-9 && vys[2] > 0, "gefächert " + vys);
  const summe = z.geschosse.reduce((n, g) => n + g.schaden, 0);
  assert.ok(Math.abs(summe - s.wurfSchaden) < 1e-9, "Gesamtschaden " + summe);
  assert.equal(werfen(mit({}), { x: 8.5, y: 2.5 }).geschosse.length, 1, "ohne Locher bleibt es bei einem");
});

test("Wenn der Navi-Flieger neben einem Gegner vorbeifliegt, dann lenkt er zu ihm hin und trifft", () => {
  const s = nimm("navi");
  let z = mit(s, [heft(1, 6.5, 3.8, { geblendet: 9999 })]);
  z = werfen(z, { x: 8.5, y: 2.5 }); // zielt daneben
  let getroffen = false;
  for (let n = 0; n < 60 && !getroffen; n++) { z = Kern.tick(z, [{}]); getroffen = z.gegner[0].leben < 500; }
  assert.ok(getroffen, "Navi trifft");
  let ohne = werfen(mit({}, [heft(1, 6.5, 3.8, { geblendet: 9999 })]), { x: 8.5, y: 2.5 });
  for (let n = 0; n < 60; n++) ohne = Kern.tick(ohne, [{}]);
  assert.equal(ohne.gegner[0].leben, 500, "ohne Navi geht er vorbei");
});

test("Wenn die Gummischleuder aufgehoben ist, dann prallen Flieger zweimal ab", () => {
  const s = nimm("gummischleuder");
  assert.equal(werfen(mit(s), { x: 8.5, y: 2.5 }).geschosse[0].prall, 2);
});

test("Wenn der Textmarker einen Gegner trifft, dann ist er markiert und die Markierung schadet Gegnern daneben, aber nicht dem Endgegner", () => {
  const s = nimm("textmarker");
  let z = mit(s, [heft(1, 5.5, 2.5), heft(2, 6.2, 2.5), { ...heft(3, 5.5, 3.6), typ: "schulglocke", leben: 740 }]);
  z = werfen({ ...z, spieler: [{ ...z.spieler[0], x: 2.5, y: 2.5 }] }, { x: 5.5, y: 2.5 });
  for (let n = 0; n < 30 && !(z.gegner[0].markiert > 0); n++) z = Kern.tick(z, [{}]);
  assert.ok(z.gegner[0].markiert > 0, "markiert");
  const nachbarVorher = z.gegner[1].leben, bossVorher = z.gegner[2].leben;
  for (let n = 0; n < 40; n++) z = Kern.tick({ ...z, gegner: z.gegner.map((g) => ({ ...g, x: g.id === 1 ? 5.5 : g.id === 2 ? 6.2 : g.x, y: g.id === 3 ? 3.6 : 2.5 })) }, [{}]);
  assert.ok(z.gegner[1].leben < nachbarVorher, "Nachbar leidet");
  assert.equal(z.gegner[2].leben, bossVorher, "Endgegner unberührt");
});

test("Wenn das Kaugummi einen Gegner trifft, dann ist er langsamer als ein unberührter", () => {
  const s = nimm("kaugummi");
  const strecke = (felder) => {
    let z = mit({ ...s, herzen: 99, herzenMax: 99 }, [heft(1, 8.5, 1.5, felder), heft(2, 8.5, 3.5)]);
    z = { ...z, gegner: z.gegner.map((g) => ({ ...g, leben: 9999 })) };
    const start = z.gegner.map((g) => g.x);
    for (let n = 0; n < 40; n++) z = Kern.tick(z, [{}]);
    return start[0] - z.gegner[0].x;
  };
  const normal = strecke({}), geklebt = strecke({ klebt: 80 });
  assert.ok(normal > 0.5 && geklebt < normal * 0.7, `${geklebt} vs ${normal}`);
  assert.ok(werfen(mit(s), { x: 8.5, y: 2.5 }).geschosse[0].klebt > 0);
});

test("Wenn die Brotdose aufgehoben ist, dann hat die Figur zwei Herzen mehr und läuft etwas langsamer", () => {
  const z0 = mit({ herzen: 1 });
  const s = Kern.tick({ ...z0, gegenstaende: [{ id: 5, typ: "brotdose", x: 2.5, y: 2.5 }], naechsteGegenstandId: 6 }, [{}]).spieler[0];
  assert.equal(s.herzenMax, 11);
  assert.equal(s.herzen, 3);
  assert.ok(s.tempo < z0.spieler[0].tempo && s.tempo > 0.04);
});

test("Wenn der Tafelschwamm (Schule 2) aufgehoben ist, dann treffen Flieger zwei weitere Gegner", () => {
  assert.ok(S.tafelschwamm.schule >= 1);
  assert.equal(werfen(mit(nimm("tafelschwamm")), { x: 8.5, y: 2.5 }).geschosse[0].durchschlag, 2);
});

test("Wenn der Datensatz geladen ist, dann hat jeder Schatz Name, Wirkung, Farbe und Bild, und keiner ist zugleich ein anderer Gegenstand", () => {
  assert.ok(Object.keys(S).length >= 8);
  for (const [t, d] of Object.entries(S)) {
    assert.ok(d.name && d.beschreibung && d.farbe && /^items\//.test(d.bild), t);
    assert.equal(d.maxStufe, 1, t);
    for (const tab of [Kern.GEGENSTAENDE, Kern.FAEHIGKEITEN, Kern.AKTIVE]) assert.equal(tab[t], undefined, t);
  }
});

test("Wenn der Schatz gewirkt hat, dann bleiben die Höchstwerte (Wurf höchstens x5): der Fächer verteilt nur Schaden", () => {
  const s = nimm("dreifachlocher");
  const z = werfen(mit({ ...s, wurfSchaden: 4 }), { x: 8.5, y: 2.5 });
  assert.ok(Math.abs(z.geschosse.reduce((n, g) => n + g.schaden, 0) - 4) < 1e-9);
});

test("Wenn zweimal mit demselben Zustand gerechnet wird, dann ist das Ergebnis gleich und der alte Zustand unverändert (auch im Schatzraum)", () => {
  const z = hinein(schatzEtage());
  const eingabe = [{ rechts: true, werfen: true, ziel: { x: 8.5, y: 2.5 } }];
  const vorher = JSON.stringify(z);
  const a = Kern.tick(z, eingabe), b = Kern.tick(z, eingabe);
  assert.equal(JSON.stringify(z), vorher);
  assert.deepEqual(a, b);
});
