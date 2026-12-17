// Tests zur Balance: Verbesserungen spürbar, aber begrenzt; tiefere Stockwerke schwerer. Nahtstelle: Kern.neuesSpiel, Kern.tick und die Datensätze.
const { test, assert, Kern, bossRaum, ohneRuhe, SCHLAG_ABKLINGZEIT } = require("./hilfen.js");

// Balance-Ziel: Voll ausgebaut wirft eine Figur höchstens so viel Schaden pro Sekunde wie WURF_HOECHSTFAKTOR Figuren am Start.
const WURF_HOECHSTFAKTOR = 5;

const startFigur = () => Kern.neuesSpiel(1, { raum: bossRaum([3, 5, "S"]) }).spieler[0];
// Werte einer Figur, bei der jeder Gegenstand und jede Fähigkeit mit diesem Feld auf maxStufe ist (null = beliebig oft, wirkt nicht auf Schaden)
function ausgebaut(felder) {
  const w = Object.fromEntries(felder.map((f) => [f, startFigur()[f]]));
  for (const tabelle of [Kern.GEGENSTAENDE, Kern.FAEHIGKEITEN]) {
    for (const d of Object.values(tabelle)) if (d.maxStufe !== null) for (const f of felder) w[f] += (d.wirkung[f] || 0) * d.maxStufe;
  }
  return w;
}

test("Wenn alle Wurf-Verbesserungen auf Höchststufe sind, dann ist der Wurfschaden pro Sekunde höchstens WURF_HOECHSTFAKTOR-mal so hoch wie am Start", () => {
  const s = startFigur();
  const voll = ausgebaut(["wurfSchaden", "abklingWurf"]);
  // Schaden pro Tick = wurfSchaden / abklingWurf; als Bruch gekürzt, damit keine Rundung stört
  const faktor = (voll.wurfSchaden * s.abklingWurf) / (s.wurfSchaden * voll.abklingWurf);
  assert.ok(faktor <= WURF_HOECHSTFAKTOR, "Faktor " + faktor);
  assert.ok(faktor >= 2, "aber spürbar: mindestens das Doppelte, Faktor " + faktor);
});

test("Wenn alles auf Höchststufe ist, dann bleibt der Schlag eine Alternative: mindestens 80 % des Wurfschadens pro Sekunde", () => {
  const voll = ausgebaut(["wurfSchaden", "abklingWurf", "schlagSchaden"]);
  const wurf = voll.wurfSchaden / voll.abklingWurf;
  const schlag = voll.schlagSchaden / SCHLAG_ABKLINGZEIT;
  assert.ok(schlag >= 0.8 * wurf, "Schlag " + (schlag * 60).toFixed(1) + " / Wurf " + (wurf * 60).toFixed(1) + " pro Sekunde");
});

// Ein Raum mit je einem Gegner jedes normalen Typs (Zeichen laut Raum-Legende) auf der Ebene `ebene`
const ZEICHEN = { v: "vokabelheft", k: "kopierer", w: "kolben", a: "spitzer" };
const lebenJeTyp = (ebene) => {
  const z = Kern.neuesSpiel(1, { ebene, raum: bossRaum([3, 5, "S"], [10, 2, "v"], [10, 4, "k"], [10, 6, "w"], [10, 8, "a"]) });
  return Object.fromEntries(z.gegner.map((g) => [g.typ, g.leben]));
};

test("Wenn ein Gegner im EG erscheint, dann hat er mehr Leben als derselbe Typ im 2. OG (und im 1. OG liegt er dazwischen)", () => {
  const og2 = lebenJeTyp(2);
  const og1 = lebenJeTyp(1);
  const eg = lebenJeTyp(0);
  for (const typ of Object.values(ZEICHEN)) {
    assert.equal(og2[typ], Kern.GEGNERTYPEN[typ].leben, typ + ": oben gelten die Grundleben aus dem Datensatz");
    assert.ok(eg[typ] > og2[typ], typ + ": EG " + eg[typ] + " > 2. OG " + og2[typ]);
    assert.ok(og1[typ] >= og2[typ] && og1[typ] <= eg[typ], typ + ": 1. OG " + og1[typ] + " dazwischen");
  }
});

test("Wenn die Schulglocke im EG erscheint, dann hat sie die Leben aus ihrem Datensatz (die Ebene ändert sie nicht)", () => {
  const z = Kern.neuesSpiel(1, { ebene: 0, raum: bossRaum([3, 5, "S"], [16, 5, "B"], [19, 5, "X"]) });
  assert.equal(z.gegner[0].leben, Kern.GEGNERTYPEN.schulglocke.leben);
});

test("Wenn ein Vokabelheft im EG auf die Figur zuläuft, dann ist es schneller als im 2. OG", () => {
  const schritt = (ebene) => {
    const z = ohneRuhe(Kern.neuesSpiel(1, { phase: "spiel", ebene, raum: bossRaum([3, 5, "S"], [12, 5, "v"]) }));
    return z.gegner[0].x - Kern.tick(z, [{}]).gegner[0].x;
  };
  assert.ok(Math.abs(schritt(2) - Kern.GEGNERTYPEN.vokabelheft.tempo) < 1e-9, "oben läuft es mit dem Tempo aus dem Datensatz");
  assert.ok(schritt(0) > schritt(2), "EG " + schritt(0) + " > 2. OG " + schritt(2));
});
