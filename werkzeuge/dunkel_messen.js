// Messung für den Dark Mode (#113): Ein Bot spielt Stockwerke und Endgegner mit der Ausrüstung vom Ende eines Runs. Zum Vergleich: dieselbe Figur in Schule 3 (EG) und im normalen Mathe-Finale.
// Aufruf: node werkzeuge/dunkel_messen.js [Läufe je Zelle, Standard 12] [ganz]
//   Ohne "ganz": unbegrenzte Herzen; gezählt werden Treffer (verlorene Herzen), Zeit und besiegte Räume. Mit "ganz": echte Herzen, zwei Versuche; gezählt wird, wie weit der Bot kommt.
// Der Bot ist der aus debug_messen.js. Bots sind kein Ersatz für Menschen.
const { Worker, isMainThread, parentPort, workerData } = require("node:worker_threads");
const Kern = require("../js/kern.js");
const { spiele } = require("./debug_messen.js");

const ohneSzene = (z) => { const { szene, ...r } = z; return r; };
function start(zelle, seed) {
  const figur = [1 + seed % 5], opt = { figur, aussehen: figur, phase: "spiel" };
  if (zelle.dunkel !== undefined) return ohneSzene(Kern.neuesSpiel(seed * 97, { ...opt, level: zelle }));
  // normal: die Figur vom Ende eines Runs in ein normales Stockwerk stellen
  const z = ohneSzene(Kern.neuesSpiel(seed * 97, { ...opt, level: { dunkel: 0 } }));
  return Kern.neuesSpiel(seed * 97 + 1, { phase: "spiel", schule: zelle.schule, ebene: zelle.ebene, spieler: z.spieler });
}
function lauf({ zelle, seed, ganz }) {
  let z = start(zelle, seed);
  if (ganz) {
    const wege = [];
    for (let v = 0; v < 2; v++) {
      const r = spiele(z, { ende: () => false, hoechstens: 400000 });
      wege.push((r.z.phase === "sieg" ? "SIEG" : r.z.dunkel.ende ? "Schule selbst" : "S" + (r.z.schule + 1) + "." + r.z.ebene) + (r.z.phase === "spiel" ? "?" : ""));
      if (r.z.phase !== "vorbei") break;
      z = ohneSzene(Kern.tick({ ...r.z, sperre: 0 }, [{ bestaetigen: true }]));
    }
    return { wege };
  }
  const ebene = z.ebene, schule = z.schule, ende = !!(z.dunkel && z.dunkel.ende), n0 = z.gegner.length;
  const boss = zelle.boss || zelle.dunkel === "ende";
  const r = spiele(z, { unsterblich: true, hoechstens: boss ? 40000 : 36000, ende: (q) => q.ebene !== ebene || q.schule !== schule || (!ende && q.dunkel && q.dunkel.ende) || (boss && !q.gegner.some((g) => Kern.GEGNERTYPEN[g.typ].endgegner)) });
  return { treffer: r.treffer, raeume: r.raeume, sekunden: r.kampf / 60, haengt: r.t >= (boss ? 40000 : 36000) ? 1 : 0, max: r.z.spieler[0].herzenMax, n0 };
}
if (!isMainThread) parentPort.on("message", ({ nr, auftrag }) => parentPort.postMessage({ nr, erg: lauf(auftrag) }));
else {
  const n = Number(process.argv[2]) || 12, ganz = process.argv[3] === "ganz", auftraege = [], erg = [];
  const zellen = ganz ? [{ dunkel: 0 }] : [{ schule: 1, ebene: 2, name: "normal S2 2. OG" }, { schule: 2, ebene: 2, name: "normal S3 2. OG" }, { schule: 2, ebene: 0, name: "normal S3 EG" }, { schule: 3, ebene: 0, name: "normal Finale" }, { dunkel: 0 }, { dunkel: 1 }, { dunkel: 2 }, { dunkel: 3 }, ...[0, 1, 2, 3].map((dunkel) => ({ dunkel, boss: true })), { dunkel: "ende" }];
  for (const zelle of zellen) for (let seed = 1; seed <= n; seed++) auftraege.push({ zelle, seed, ganz });
  let naechster = 0, fertig = 0;
  const zeige = () => {
    if (ganz) return erg.forEach((e, k) => console.log("Lauf " + (k + 1) + ": " + e.wege.join(" -> ")));
    zellen.forEach((zelle, z) => {
      const alle = erg.slice(z * n, (z + 1) * n), l = alle.filter((x) => !x.haengt).length ? alle.filter((x) => !x.haengt) : alle, m = (f) => l.reduce((s, x) => s + f(x), 0) / l.length; // hängt der Bot (kurze Reichweite, Gegner in einer Nische), zählt der Lauf nicht
      const jeRaum = l.map((x) => x.treffer / Math.max(1, x.raeume)).sort((a, b) => a - b), median = jeRaum[jeRaum.length >> 1];
      const name = zelle.name || (zelle.dunkel === "ende" ? "Die Schule selbst" : "dunkel S" + (zelle.dunkel + 1) + (zelle.boss ? " Boss" : " 2. OG"));
      console.log(name.padEnd(22), "Treffer", m((x) => x.treffer).toFixed(1).padStart(5), " je Raum", (m((x) => x.treffer) / Math.max(0.01, m((x) => x.raeume))).toFixed(2), " Median", median.toFixed(2), " Kampf", m((x) => x.sekunden).toFixed(0).padStart(4) + " s", " (" + Math.min(...l.map((x) => x.sekunden)).toFixed(0) + "-" + Math.max(...l.map((x) => x.sekunden)).toFixed(0) + ")", " Herzen", m((x) => x.max).toFixed(1), alle.some((x) => x.haengt) ? " hängt: " + alle.reduce((s, x) => s + x.haengt, 0) : "");
    });
  };
  for (let w = 0; w < Math.max(2, require("node:os").cpus().length - 2); w++) {
    const a = new Worker(__filename);
    const gib = () => { if (naechster < auftraege.length) { a.postMessage({ nr: naechster, auftrag: auftraege[naechster] }); naechster++; } else a.terminate(); };
    a.on("message", ({ nr, erg: e }) => { erg[nr] = e; if (++fertig === auftraege.length) zeige(); gib(); });
    gib();
  }
}
