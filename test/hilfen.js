// Gemeinsame Helfer der Tests (Testräume, Spielstände, Bots). Nahtstelle bleibt: nur Kern.neuesSpiel und Kern.tick.
// Tests für den Spielkern. Nahtstelle: nur Kern.neuesSpiel und Kern.tick.
const test = require("node:test");
const assert = require("node:assert/strict");
const Kern = require("../js/kern.js");

const RECHTS = [{ rechts: true }];
const nahe = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

// Hilfsfunktion: dieselbe Eingabe n-mal anwenden
function ticks(zustand, eingaben, n) {
  for (let i = 0; i < n; i++) zustand = Kern.tick(zustand, eingaben);
  return zustand;
}

// Eigene Testräume, damit die Tests nicht vom Raum im Spiel abhängen.
// '#' = Wand, 'o' = Hindernis, '.' = Boden, 'S' = Startfeld (Boden).
// Eine Kachel (i, j) reicht von x = i bis i + 1 und von y = j bis j + 1.
const TESTRAUM = [
  "##########",
  "#........#",
  "#........#",
  "#.S...o..#", // Start (2.5, 3.5); Hindernis beginnt bei x = 6
  "#........#",
  "#........#",
  "##########", // untere Wand beginnt bei y = 6
];
// Die Gegner der Hilfen haben die Figur schon bemerkt (aufmerksam, #46): sie verfolgen und greifen an, statt umherzustreifen; das Streifen prüft test/umherstreifen.test.js mit eigenen Gegnern.
const WACH = 99999;
const spiel = (raum) => { const z = Kern.neuesSpiel(1, { raum, phase: "spiel" }); return { ...z, gegner: z.gegner.map((g) => ({ ...g, aufmerksam: WACH })) }; };
const IM_SPIEL = { phase: "spiel" }; // der Titelbildschirm ist übersprungen
const MINI_IM_SPIEL = { phase: "spiel", stockwerk: Kern.MINI_STOCKWERK }; // das feste Mini-Stockwerk (Startraum = Spielraum), unabhängig vom Zufall

const BESTAETIGEN = [{ bestaetigen: true }];

const abstandZurFigur = (z, k = 0) => Math.hypot(z.gegner[k].x - z.spieler[0].x, z.gegner[k].y - z.spieler[0].y);
// Ragt das Quadrat des Gegners in die Kachel (i, j)?
const ragtIn = (g, i, j, r = 0.3) => g.x + r > i + 1e-9 && g.x - r < i + 1 - 1e-9 && g.y + r > j + 1e-9 && g.y - r < j + 1 - 1e-9;
// Läuft n Ticks; liefert den kleinsten Abstand zur Figur und prüft nebenbei, dass der Gegner nie in einer Kachel steckt.
function lauf(z, n, fest = []) {
  let kleinster = Infinity;
  for (let t = 0; t < n; t++) {
    z = Kern.tick(z, []);
    for (const g of z.gegner) for (const [i, j] of fest) assert.ok(!ragtIn(g, i, j), `Tick ${t}: (${g.x}, ${g.y}) steckt in Kachel (${i}, ${j})`);
    if (z.gegner.length) kleinster = Math.min(kleinster, abstandZurFigur(z));
  }
  return { z, kleinster };
}
// ---------- Gegenstände (#10) ----------
// Raum mit einem Gegenstand-Zeichen 'g' (Boden, Typ zufällig aus dem Seed). Start (1.5, 1.5), g bei (5.5, 1.5).
const GEGENSTANDRAUM = [
  "##########",
  "#.S...g..#",
  "#........#",
  "##########",
];
const ALLE_TYPEN = ["apfel", "herz", "turnschuh", "stift", "lineal", "gluecksfeder", "schulplan", "sparschwein", "banknachbar", "klassenmaskottchen", "sternchenheft", "metronom", "siegerpose", "fleisskaertchen", "federmaeppchen", "nachsitzenZettel"]; // #63: zwei Begleiter-Fundstücke; #64: vier Serien-Gegenstände; #65: Federmäppchen, Nachsitzen-Zettel (das Notfall-Pausenbrot nur im Kiosk); #66: die drei neuen Fundstücke fallen wie die anderen (Klassenkasse und Kioskgutschein nur im Kiosk)
// Ein Zustand mit genau einem gewünschten Gegenstand an (x, y); Rest wie neues Spiel
function mitGegenstand(typ, x, y, aenderung) {
  const z = Kern.neuesSpiel(1, { raum: GEGENSTANDRAUM, phase: "spiel" });
  const s = { ...z.spieler[0], x: 1.5, y: 1.5, ...(aenderung || {}) };
  return { ...z, spieler: [s], gegenstaende: [{ id: 0, typ, x, y }] };
}
const auf = (typ, aenderung) => mitGegenstand(typ, 1.5, 1.5, aenderung); // direkt unter der Figur

// Ein Gegner, der im Raum steht (x, y) und noch Leben hat
const SCHADENRAUM = ["##########", "#........#", "#.S......#", "#........#", "##########"];
function mitZehnLeben(x, y, spielerFelder) {
  const z = Kern.neuesSpiel(1, { raum: SCHADENRAUM, phase: "spiel" });
  const s = { ...z.spieler[0], ...(spielerFelder || {}) };
  return { ...z, spieler: [s], gegner: [{ id: 0, typ: "vokabelheft", x, y, leben: 10, blinken: 0 }] };
}

// Ein Gegner mit 1 Leben steht eine Kachel vor der Figur; ein Schlag besiegt ihn.
function besiegen(seed) {
  const z = mitZehnLeben(3.5, 2.5);
  const start = { ...z, zufall: seed, gegner: [{ ...z.gegner[0], leben: 1 }] };
  return Kern.tick(start, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]);
}

const heft = (id, x, y) => ({ id, typ: "vokabelheft", x, y, leben: 3, blinken: 0, aufmerksam: WACH });

// === Türen und Raumwechsel (#7) ===
// Ein Stockwerk: Räume mit Gitterposition { x, y }; 'T' = Tür im Rand (N, O, S, W).
// Eine Tür führt in den Nachbarraum an der gegenüberliegenden Seite.
const RAUM_LEER = [
  "##########",
  "#........#",
  "#.S......T", // Tür rechts bei (9, 2)
  "#........#",
  "##########",
];
const RAUM_ENDE = [
  "##########",
  "#........#",
  "T........#", // Tür links
  "#...g....#", // ein Gegenstand abseits der Tür
  "##########",
];
const stockwerk = (...raeume) => raeume.map((kacheln, x) => ({ gitter: { x, y: 0 }, kacheln }));
const etage = (...raeume) => Kern.neuesSpiel(1, { stockwerk: stockwerk(...raeume), phase: "spiel" });
const bis = (zustand, eingabe, bedingung, hoechstens = 600) => {
  for (let n = 0; n < hoechstens && !bedingung(zustand); n++) zustand = Kern.tick(zustand, eingabe);
  return zustand;
};
const LINKS = [{ links: true }];
// Schlägt auf den ersten Gegner, bis keiner mehr lebt
const besiege = (z) => {
  for (let n = 0; n < 900 && z.gegner.length > 0; n++) {
    const g = z.gegner[0];
    z = Kern.tick(z, [{ schlagen: true, ziel: { x: g.x, y: g.y } }]);
  }
  return z;
};
// Läuft nach rechts bis in den nächsten Raum
const nachRechts = (z) => bis(z, RECHTS, (s) => s.stockwerk.aktuell !== z.stockwerk.aktuell);
const festeKachel = (z) => {
  const s = z.spieler[0];
  const r = s.radius;
  for (const [dx, dy] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
    const c = z.raum.kacheln[Math.floor(s.y + dy)][Math.floor(s.x + dx)];
    if (c === "#" || c === "o" || (c === "T" && z.raum.tuerenZu)) return true;
  }
  return false;
};

const OBEN = ["##########", "#........#", "#...S....#", "#........#", "####T#####"]; // Tür unten bei (4, 4)
const UNTEN = ["####T#####", "#........#", "#........#", "#........#", "##########"]; // Tür oben bei (4, 0)
const senkrecht = () => Kern.neuesSpiel(1, {
  stockwerk: [{ gitter: { x: 0, y: 0 }, kacheln: OBEN }, { gitter: { x: 0, y: 1 }, kacheln: UNTEN }],
  phase: "spiel",
});
const wechselt = (eingabe) => (z) => bis(z, eingabe, (s) => s.stockwerk.aktuell !== z.stockwerk.aktuell);

// ===== Erfahrung und Level-up (#11) =====
// Ein Heft mit 1 Leben steht vor der Figur; ein Schlag besiegt es. Ohne Spielerfelder = Startwerte.
function besiegeHeft(spielerFelder, zustandsFelder) {
  const z = mitZehnLeben(3.5, 2.5, spielerFelder);
  const start = { ...z, ...(zustandsFelder || {}), gegner: [{ ...z.gegner[0], leben: 1 }] };
  return Kern.tick(start, [{ schlagen: true, ziel: { x: 7.5, y: 2.5 } }]);
}

// Ein Zustand in der Wahlphase (Figur kurz vorm Aufstieg, Heft besiegt), samt laufendem Gegner und Geschoss zum Einfrieren
function inWahlphase(spielerFelder, zufall) {
  const z = besiegeHeft({ erfahrung: 2, ...(spielerFelder || {}) }, { zufall: zufall ?? 7 });
  assert.equal(z.phase, "levelup");
  return z;
}
const WAHL = (n) => [{ wahl: n }];

// ---- Gegnermuster: Fernkämpfer, Wanderer, Ansturm (#12, #13, #14) ----
// Die Gegner werden direkt in den Zustand gestellt; die Figur (S) steht still.
const gegnerDa = (typ, x, y, mehr = {}) => ({ id: 0, typ, x, y, leben: GEGNERLEBEN(typ), blinken: 0, aufmerksam: WACH, ...mehr });
function GEGNERLEBEN(typ) { return Kern.GEGNERTYPEN[typ].leben; }
const SAAL = [
  "##############",
  "#............#",
  "#............#",
  "#............#",
  "#.S..........#",
  "#............#",
  "#............#",
  "##############",
];
// Spielstand mit genau einem Gegner; die Figur hält viel aus, damit Treffer den Lauf nicht beenden
function mit(typ, x, y, mehr = {}, raum = SAAL) {
  const z = spiel(raum);
  z.gegner = [gegnerDa(typ, x, y, mehr)];
  z.naechsteId = 1;
  z.spieler[0].herzen = 99;
  z.spieler[0].herzenMax = 99;
  return z;
}
// Ansturm: Spitzer. Werte aus dem Datensatz, damit die Tests nicht an Zahlen hängen.
const SPITZER = Kern.GEGNERTYPEN.spitzer;
// ===== Befunde der unabhängigen Prüfung (#7, #11, #12–#14) =====
// Zufallsziehungen sind von außen messbar: jede Ziehung addiert 0x6d2b79f5 zum Zufallsstand (mod 2³²).
const ZIEHUNG_INVERS = (() => { let x = 1; for (let i = 0; i < 40; i++) x = Math.imul(x, 2 - Math.imul(0x6d2b79f5, x)); return x; })();
const ziehungen = (vor, nach) => Math.imul((nach - vor) | 0, ZIEHUNG_INVERS) >>> 0;

// ===== Zufälliges Stockwerk und Mini-Karte (#8) =====
// Ohne optionen.stockwerk / optionen.raum erzeugt neuesSpiel das Stockwerk aus dem Seed.
const SEEDS = Array.from({ length: 300 }, (_, n) => n * 7919 + 3);
const zufallsEtage = (seed) => Kern.neuesSpiel(seed, IM_SPIEL);
const SEITEN_ZU_DELTA = { N: [0, -1], O: [1, 0], S: [0, 1], W: [-1, 0] };
// Raum, der hinter der Tür der Seite liegt (Nummer) oder -1
function hinterTuer(z, nr, seite) {
  const g = z.stockwerk.raeume[nr].gitter;
  const [dx, dy] = SEITEN_ZU_DELTA[seite];
  return z.stockwerk.raeume.findIndex((r) => r.gitter.x === g.x + dx && r.gitter.y === g.y + dy);
}
// -- Räume: Aufbau --
const kachelnVon = (z) => z.stockwerk.raeume.flatMap((r, nr) => r.kacheln.flatMap((zeile, j) => [...zeile].map((c, i) => ({ nr, i, j, c }))));
// Türen eines Raums als Kacheln
const tuerenVon = (kacheln) => kachelnVon({ stockwerk: { raeume: [{ kacheln }] } }).filter((k) => k.c === "T");
// Unabhängige Flutung (4 Nachbarn) über alle Kacheln außer Wand und Tisch: Welche Kacheln erreicht man von (i, j)?
function erreichbar(kacheln, i, j) {
  const gesehen = new Set([j * 100 + i]);
  const schlange = [[i, j]];
  for (let n = 0; n < schlange.length; n++) {
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = schlange[n][0] + di;
      const b = schlange[n][1] + dj;
      const c = kacheln[b] && kacheln[b][a];
      if (c === undefined || c === "#" || c === "o" || gesehen.has(b * 100 + a)) continue;
      gesehen.add(b * 100 + a);
      schlange.push([a, b]);
    }
  }
  return gesehen;
}

// Ein einfacher Spieler: besiegt alle Gegner im Raum (geht auf sie zu und schlägt) und geht dann durch eine Tür
// zum nächsten noch nicht besuchten Raum. Wege über eine eigene Flutsuche.
function autopilot(z) {
  const s = z.spieler[0];
  const hier = { i: Math.floor(s.x), j: Math.floor(s.y) };
  let ziel;
  if (z.gegner.length > 0) {
    const g = z.gegner[0];
    ziel = { i: Math.floor(g.x), j: Math.floor(g.y) };
  } else {
    // Breitensuche über die Räume zum nächsten unbesuchten; die erste Tür auf diesem Weg ist das Ziel
    const seiteVon = (t) => (t.j === 0 ? "N" : t.j === 11 ? "S" : t.i === 0 ? "W" : "O");
    const erste = new Map([[z.stockwerk.aktuell, null]]);
    const reihe = [z.stockwerk.aktuell];
    let gefunden = null;
    for (let n = 0; n < reihe.length && gefunden === null; n++) {
      for (const t of tuerenVon(z.stockwerk.raeume[reihe[n]].kacheln)) {
        const nb = hinterTuer(z, reihe[n], seiteVon(t));
        if (nb < 0 || erste.has(nb)) continue;
        erste.set(nb, erste.get(reihe[n]) || t);
        reihe.push(nb);
        if (!z.stockwerk.raeume[nb].besucht) { gefunden = nb; break; }
      }
    }
    ziel = gefunden === null ? tuerenVon(z.raum.kacheln)[0] : erste.get(gefunden);
  }
  // Flutung vom Ziel aus; die Figur geht auf die Nachbarkachel mit der kleinsten Entfernung zu
  const dist = new Map([[ziel.j * 100 + ziel.i, 0]]);
  const schlange = [ziel];
  for (let n = 0; n < schlange.length; n++) {
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = schlange[n].i + di;
      const b = schlange[n].j + dj;
      const c = z.raum.kacheln[b] && z.raum.kacheln[b][a];
      if (c === undefined || c === "#" || c === "o" || dist.has(b * 100 + a)) continue;
      dist.set(b * 100 + a, dist.get(schlange[n].j * 100 + schlange[n].i) + 1);
      schlange.push({ i: a, j: b });
    }
  }
  let beste = hier;
  for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const k = { i: hier.i + di, j: hier.j + dj };
    if (dist.has(k.j * 100 + k.i) && dist.get(k.j * 100 + k.i) < (dist.get(beste.j * 100 + beste.i) ?? Infinity)) beste = k;
  }
  const mx = beste.i + 0.5;
  const my = beste.j + 0.5;
  const e = { rechts: mx > s.x + 0.1, links: mx < s.x - 0.1, unten: my > s.y + 0.1, oben: my < s.y - 0.1 };
  if (z.gegner.length > 0) { e.schlagen = true; e.ziel = { x: z.gegner[0].x, y: z.gegner[0].y }; }
  return [e];
}
// ===== Treppe: drei Stockwerke abwärts (#9) =====
// zustand.ebene: 2 = oberstes Stockwerk, 1 = mittleres, 0 = Erdgeschoss (Ausgang statt Treppe). 't' = Treppe im Treppenraum.
const TREPPENRAUM = ["##########", "#S......t#", "##########"]; // Treppe 7 Kacheln rechts vom Start, keine Gegner
const mitTreppe = (raum, ebene) => Kern.neuesSpiel(5, { raum, phase: "spiel", ebene });
const aufTreppe = (z) => ({ ...z, spieler: z.spieler.map((s) => ({ ...s, x: 8.5, y: 1.5 })) });
const alleKacheln = (z) => z.stockwerk.raeume.flatMap((r, nr) => [...r.kacheln.join("")].map((c) => ({ c, nr })));

// ohne Räume mit Ereignis (#104): Vertretungsstunde und Hitzefrei bringen eigene Gegner mit
const gegnerZeichen = (z) => z.stockwerk.raeume.filter((r) => !r.ereignis).flatMap((r) => [...r.kacheln.join("")].filter((c) => "vkwaeuf".includes(c)));
const mitTestthema = (thema, fn) => {
  const alt = Kern.THEMA_JE_EBENE.slice();
  Kern.THEMEN.testthema = thema;
  Kern.THEMA_JE_EBENE[1] = "testthema";
  try { fn(); } finally { delete Kern.THEMEN.testthema; Kern.THEMA_JE_EBENE.splice(0, alt.length, ...alt); }
};

// ===== #16 Endgegner und Sieg =====
// Räume 20 × 12: 'S' Start, 'T' Tür, 'B' Endgegner (Schulglocke), 'X' Ausgangstür (in der Wand)
const bossRaum = (...felder) => {
  const z = Array.from({ length: 12 }, (_, j) => (j === 0 || j === 11 ? "#".repeat(20) : "#" + ".".repeat(18) + "#")).map((s) => s.split(""));
  for (const [i, j, c] of felder) z[j][i] = c;
  return z.map((s) => s.join(""));
};
const BOSS_EINZEL = bossRaum([3, 5, "S"], [16, 5, "B"], [19, 5, "X"]); // Kampf ohne Anlauf: Figur und Glocke im selben Raum
const bossKampf = (herzen = 99) => {
  const z = Kern.neuesSpiel(1, { phase: "spiel", ebene: 0, raum: BOSS_EINZEL });
  return { ...z, spieler: z.spieler.map((s) => ({ ...s, herzen, herzenMax: herzen })) };
};
const glocke = (z) => z.gegner.find((g) => g.typ === "schulglocke");
const ohneRuhe = (z) => ({ ...z, ruhe: 0 });
// Leben für eine Phase, aus dem Datensatz (nicht als feste Zahl): mitten in der Phase mit der Nummer k (von 0 an, Reihenfolge der Phasen im Datensatz)
const DATEN = Kern.GEGNERTYPEN.schulglocke;
const PHASEN = Object.keys(DATEN.phasen);
// Die Phase, in der die Glocke bei diesen Leben sein muss (unabhängig vom Kern gerechnet); maximum: Koop hat mehr Leben
const phaseBei = (leben, maximum = DATEN.leben) => PHASEN.reduce((name, n) => (DATEN.phasen[n].unter !== undefined && leben < maximum * DATEN.phasen[n].unter ? n : name), PHASEN[0]);
// Glocke mit diesen Leben. Das Feld "phase" passt gleich dazu: ein Sprung der Leben gilt nicht als Phasenwechsel (der brächte die Schutzpause);
// den Wechsel prüfen die Tests mit eigenem Aufbau.
const mitLeben = (z, leben) => ({ ...z, gegner: z.gegner.map((g) => (g.typ === "schulglocke" ? { ...g, leben, phase: phaseBei(leben, g.lebenMax) } : g)) });
const phasenGrenze = (k) => (k === 0 ? 1 : DATEN.phasen[PHASEN[k]].unter); // Anteil des Maximums, unter dem die Phase k beginnt
const lebenInPhase = (k, maximum = DATEN.leben) => Math.floor(maximum * (phasenGrenze(k) + (k + 1 < PHASEN.length ? phasenGrenze(k + 1) : 0)) / 2);
// Höchstwerte einer voll ausgebauten Figur, aus den Datensätzen: jeder Gegenstand und jede Fähigkeit auf maxStufe (null = ohne Wirkung auf diese Werte)
const SCHLAG_ABKLINGZEIT = Kern.SCHLAG_ABKLINGZEIT; // Spielregel aus dem Kern: ein Schlag alle SCHLAG_ABKLINGZEIT Ticks, trifft je Schlag einmal
const hoechstwerte = () => {
  const s = Kern.neuesSpiel(1, { raum: BOSS_EINZEL }).spieler[0];
  const w = { wurfSchaden: s.wurfSchaden, schlagSchaden: s.schlagSchaden, abklingWurf: s.abklingWurf };
  for (const tabelle of [Kern.GEGENSTAENDE, Kern.FAEHIGKEITEN]) {
    for (const d of Object.values(tabelle)) {
      if (d.maxStufe === null) continue;
      for (const feld of Object.keys(w)) w[feld] += (d.wirkung[feld] || 0) * d.maxStufe;
    }
  }
  return { ...w, dps: (w.wurfSchaden / w.abklingWurf + w.schlagSchaden / SCHLAG_ABKLINGZEIT) * Kern.TICKS_PRO_SEKUNDE };
};
const vollAusgebaut = (z) => ({ ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 99999, herzenMax: 99999, ...hoechstwerte() })) });
const nurGlocke = (z, felder) => ({ ...z, gegner: z.gegner.map((g) => (g.typ === "schulglocke" ? { ...g, ...felder } : g)) });
const helferDa = (z) => z.gegner.filter((g) => g.typ !== "schulglocke");
const vorDerTuer = (z) => ({ ...z, spieler: z.spieler.map((s) => ({ ...s, x: 18.5, y: 5.5 })) });
// Ausgangstür geöffnet: Glocke weg, Figur steht vor der Tür
// Der Ausgang führt nur in der letzten Schule zum Sieg (#30): darum steht der Boss-Test in der letzten Schule (seit #74 Schule 3); mit { ...bossBesiegt(), schule: 0 } geht es stattdessen in Schule 2
const bossBesiegt = (z = bossKampf()) => vorDerTuer({ ...z, schule: Kern.SCHULEN.length - 1, gegner: [] });

module.exports = { nurGlocke, helferDa, test, assert, Kern, RECHTS, nahe, ticks, TESTRAUM, spiel, IM_SPIEL, MINI_IM_SPIEL, BESTAETIGEN, abstandZurFigur, ragtIn, lauf, GEGENSTANDRAUM, ALLE_TYPEN, mitGegenstand, auf, SCHADENRAUM, mitZehnLeben, besiegen, heft, RAUM_LEER, RAUM_ENDE, stockwerk, etage, bis, LINKS, besiege, nachRechts, festeKachel, OBEN, UNTEN, senkrecht, wechselt, besiegeHeft, inWahlphase, WAHL, gegnerDa, GEGNERLEBEN, SAAL, mit, SPITZER, ZIEHUNG_INVERS, ziehungen, SEEDS, zufallsEtage, SEITEN_ZU_DELTA, hinterTuer, kachelnVon, tuerenVon, erreichbar, autopilot, TREPPENRAUM, mitTreppe, aufTreppe, alleKacheln, gegnerZeichen, mitTestthema, bossRaum, BOSS_EINZEL, bossKampf, glocke, mitLeben, ohneRuhe, DATEN, PHASEN, phaseBei, phasenGrenze, lebenInPhase, SCHLAG_ABKLINGZEIT, hoechstwerte, vollAusgebaut, vorDerTuer, bossBesiegt };
