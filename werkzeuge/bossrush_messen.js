// Messung für den Boss Rush (#96): Bots spielen alle Endgegner hintereinander, mit der Ausrüstung am Ende eines Runs (Kern.debugAusruestung).
// Aufruf: node werkzeuge/bossrush_messen.js [Läufe je Zelle, Standard 24] [Figuren, z. B. 1,2,4] [Modi, z. B. normal,easy] [Faktoren statt BOSSRUSH.leben, z. B. 1,1,1,1]
//   Teil 1 "Kampf": unbegrenzte Herzen, gezählt werden Dauer und verlorene Herzen je Figur in jedem Kampf. Zum Vergleich dieselben Bots im normalen Run
//          ("im Run": Debug-Start am Endgegner mit der dort üblichen Ausrüstung).
//   Teil 2 "ganz": echte Herzen, Heilung und Belohnung; gezählt wird, wie viele Endgegner geschafft sind.
// Die Bots: gegen Glocke, Ballmaschine und Turmuhr die Ausweicher aus boss_messen.js, gegen den Funktionator der aus funktionator_messung.js (Reaktion 25 bzw. 10 Ticks).
// Sie benutzen den aktiven Gegenstand, sobald er geladen ist, und nehmen immer Karte 1. Bots sind kein Ersatz für Menschen.
const { Worker, isMainThread, parentPort, workerData } = require("node:worker_threads");
const Kern = require("../js/kern.js");
const { ARTEN, entscheide, wuerfel } = require("./boss_messen.js");
const Funktionator = require("./funktionator_messung.js");

const BOSSE = Kern.SCHULEN.map((s) => s.endgegner);
const LADEN = Kern.SCHAETZE.aufladewurf.flug.max; // Aufgeladener Wurf: erst voll laden, dann einen Tick loslassen (wer nur hält, wirft nie); ebenso beim Schwebe-Flieger
const nahwaffe = (s) => s.wurfart === "wasserspritze" || s.wurfart === "knetmine"; // kurze Reichweite: näher heran
const istBoss = (g) => Kern.GEGNERTYPEN[g.typ].endgegner;

function bot(art, seed) {
  const A = ARTEN[art], frueher = [], tun = [], zufall = wuerfel(seed * 7919 + 1);
  let merk = {}, boss = null, t = 0;
  return (z) => zug(z).map((e, k) => ((z.spieler[k].aufladen > 0 && z.spieler[k].lade >= LADEN) || (z.spieler[k].schwebe > 0 && z.tick % 4 > 1) ? { ...e, werfen: false } : e));
  function zug(z) {
    const g = z.gegner.find(istBoss);
    if (z.phase === "levelup") return z.spieler.map(() => ({ wahl: 0 }));
    if (!g) { frueher.length = 0; merk = {}; return z.spieler.map(() => ({})); }
    if (g.typ !== boss) { boss = g.typ; frueher.length = 0; merk = {}; }
    if (boss === "funktionator") return Funktionator.steuere(z, merk, art === "gut" ? 10 : 25).map((e) => ({ ...e, aktiv: true }));
    t++;
    frueher.push(z);
    if (frueher.length > A.verzug + 1) frueher.shift();
    return z.spieler.map((s, k) => {
      if (s.herzen <= 0) return {};
      const allein = (y) => ({ ...y, spieler: [y.spieler[k]] });
      if (tun[k]) tun[k].rolle = false;
      if (!tun[k] || (t + k) % A.takt === 0) tun[k] = entscheide(Kern, A, allein(z), allein(frueher[0]), zufall, nahwaffe(s) ? 2.2 : 5);
      const nah = z.gegner.find((h) => !istBoss(h) && (g.schutz > 0 || Math.hypot(h.x - s.x, h.y - s.y) < 7)) || g, r = tun[k].r;
      return { rechts: r.ex > 0, links: r.ex < 0, unten: r.ey > 0, oben: r.ey < 0, rolle: tun[k].rolle, werfen: true, schlagen: true, aktiv: true, ziel: { x: nah.x, y: nah.y } };
    });
  }
}
// Verlorene Herzen aller Figuren in diesem Tick
const verlust = (a, b) => a.spieler.reduce((n, s, k) => n + Math.max(0, s.herzen - b.spieler[k].herzen), 0);

// was: "kampf" (unbegrenzte Herzen, ein Boss im Boss Rush), "run" (dasselbe im normalen Run) oder "ganz" (alles mit echten Herzen)
const SPIELWERTE = Kern.BOSSRUSH.leben;
function lauf({ was, nr, figuren, modus, art, seed, leben }) {
  Kern.BOSSRUSH.leben = leben || SPIELWERTE; // immer setzen: der Lauf „im Run“ stellt die Faktoren unten auf 1
  const figur = Array.from({ length: figuren }, (_, k) => 1 + (seed + k) % 5);
  const opt = { modus, figur, aussehen: figur, spielerAnzahl: figuren };
  let z = Kern.neuesSpiel(seed * 101, { ...opt, level: { bossRush: true } });
  const spiele = bot(art, seed);
  if (was !== "ganz") {
    if (was === "run") { // Ausrüstung und Leben wie im normalen Run
      const level = Kern.debugLevel().filter((l) => l.boss)[nr];
      const spieler = figur.map((f, k) => ({ ...z.spieler[k], ...Kern.debugAusruestung(level, seed * 101 + k, f, { modus }) }));
      z = { ...z, spieler };
      Kern.BOSSRUSH.leben = [1, 1, 1, 1];
    }
    const vor = { ...z, gegner: [], bossRush: { ...z.bossRush, nr: nr - 1, geschafft: nr, stufe: "pause", rest: 1 } };
    z = Kern.tick(vor, []); // der Kampf nr beginnt
    z = { ...z, spieler: z.spieler.map((s) => ({ ...s, herzen: 99999, herzenMax: 99999, erfahrung: -1e9 })) };
  }
  let herzen = 0, t = 0;
  for (; t < 60 * 60 * 15; t++) {
    const neu = Kern.tick(z, spiele(z));
    if (z.bossRush.stufe === "kampf") herzen += verlust(z, neu);
    z = neu;
    if (was !== "ganz" && z.bossRush.stufe !== "kampf") break;
    if (z.phase === "sieg" || z.phase === "vorbei") break;
  }
  return { sekunden: z.bossRush.ticks / 60, herzen: herzen / figuren, geschafft: z.bossRush.geschafft - (was === "ganz" ? 0 : nr), zeiten: z.bossRush.zeiten };
}
module.exports = { bot, lauf };

if (!isMainThread && workerData && workerData.bossrush) parentPort.on("message", ({ nr, auftrag }) => parentPort.postMessage({ nr, erg: lauf(auftrag) }));
else if (require.main === module) {
  const n = Number(process.argv[2]) || 24, zahlen = (process.argv[3] || "1").split(",").map(Number), modi = (process.argv[4] || "normal").split(","), leben = process.argv[5] ? process.argv[5].split(",").map(Number) : null;
  const auftraege = [];
  for (const modus of modi) for (const figuren of zahlen) for (const art of ["anfaenger", "gut"]) for (let seed = 1; seed <= n; seed++) {
    for (let nr = 0; nr < BOSSE.length; nr++) for (const was of ["run", "kampf"]) auftraege.push({ was, nr, figuren, modus, art, seed, leben });
    auftraege.push({ was: "ganz", figuren, modus, art, seed, leben });
  }
  const erg = [];
  let naechster = 0, fertig = 0;
  const mittel = (l, f) => l.reduce((s, x) => s + f(x), 0) / l.length;
  const zeige = () => {
    console.log("Boss Rush, Leben-Faktoren " + (leben || Kern.BOSSRUSH.leben).join(" / ") + ", " + n + " Läufe je Zelle. Dauer in s, Herzen = verloren je Figur");
    for (const modus of modi) for (const figuren of zahlen) for (const art of ["anfaenger", "gut"]) {
      const hole = (was, nr) => auftraege.map((a, k) => ({ ...a, ...erg[k] })).filter((a) => a.modus === modus && a.figuren === figuren && a.art === art && a.was === was && (nr === undefined || a.nr === nr));
      console.log("\n" + modus + ", " + figuren + " Figur(en), Bot " + art);
      BOSSE.forEach((typ, nr) => {
        const zelle = (was) => { const l = hole(was, nr); return mittel(l, (a) => a.sekunden).toFixed(0).padStart(4) + " s (" + Math.min(...l.map((a) => a.sekunden)).toFixed(0) + "-" + Math.max(...l.map((a) => a.sekunden)).toFixed(0) + ")" + mittel(l, (a) => a.herzen).toFixed(1).padStart(6) + " Herzen" + (l.some((a) => !a.geschafft) ? " [" + l.filter((a) => !a.geschafft).length + " nicht fertig]" : ""); };
        console.log("  " + typ.padEnd(14) + "im Run " + zelle("run").padEnd(36) + "Boss Rush " + zelle("kampf"));
      });
      const g = hole("ganz");
      console.log("  ganz: geschafft im Mittel " + mittel(g, (a) => a.geschafft).toFixed(1) + " von 4, Verteilung 0-4: " + [0, 1, 2, 3, 4].map((k) => g.filter((a) => a.geschafft === k).length).join("/") + ", Zeit bei Erfolg " + (g.some((a) => a.geschafft === 4) ? mittel(g.filter((a) => a.geschafft === 4), (a) => a.sekunden).toFixed(0) + " s" : "-"));
    }
  };
  for (let w = 0; w < Math.max(2, require("node:os").cpus().length - 4); w++) {
    const arbeiter = new Worker(__filename, { workerData: { bossrush: true } });
    const gib = () => { if (naechster < auftraege.length) { arbeiter.postMessage({ nr: naechster, auftrag: auftraege[naechster] }); naechster++; } else arbeiter.terminate(); };
    arbeiter.on("message", ({ nr, erg: e }) => { erg[nr] = e; if (++fertig === auftraege.length) zeige(); gib(); });
    gib();
  }
}
