// Begehbare Schulkarte. Der bestehende Kern übernimmt Bewegung und Kollisionen.
const Schulmap = (() => {
  const kern = typeof module !== "undefined" ? require("./kern.js") : Kern;
  const faecher = ["Mathe", "Naturwissenschaften", "Sprachen"];
  const namen = ["Klassenzimmer", "Leseraum", "Fachraum", "Pausenhalle", "Treppenhaus"];
  const nachbarn = { oben: -3, unten: 3, links: -1, rechts: 1 };
  // Die mittleren Laufwege und alle vier Türbereiche bleiben frei.
  const plaene = [
    { "tisch-heft": [[3,3],[11,7]], tisch: [[5,3],[9,3],[11,3],[3,7],[5,7],[9,7]], pflanze: [[1,1],[13,1]] },
    { regal: [[2,2],[3,2],[4,2],[10,2],[11,2],[12,2],[2,7],[12,7]], tisch: [[4,6],[10,6]], stuhl: [[4,7],[10,7]] },
    { spind: [[2,2],[3,2],[11,2],[12,2]], "tisch-heft": [[4,4],[10,4],[4,7],[10,7]], tisch: [[5,4],[9,4],[5,7],[9,7]] },
    { pflanze: [[3,3],[11,3],[3,7],[11,7]], stuhl: [[4,3],[10,3],[4,7],[10,7]], spind: [[1,1],[13,1]] },
    { pflanze: [[2,2],[12,2],[2,8],[12,8]], regal: [[3,2],[11,2]], spind: [[3,8],[11,8]] }
  ];

  // 3 × 2 Felder ohne eine Ecke. So ist jedes Stockwerk zusammenhängend.
  function stockwerk(seed, ebene) {
    let zufall = (seed + Math.imul(ebene + 1, 0x9e3779b9)) >>> 0;
    function ziehe(n) {
      zufall = (Math.imul(1664525, zufall) + 1013904223) >>> 0;
      return Math.floor(zufall / 4294967296 * n);
    }
    const leer = [0,2,3,5][ziehe(4)];
    const felder = [0,1,2,3,4,5].filter(n => n !== leer);
    const start = felder.splice(ziehe(5), 1)[0];
    const distanz = n => Math.abs(n % 3 - start % 3) + Math.abs(Math.floor(n / 3) - Math.floor(start / 3));
    felder.sort((a,b) => distanz(a) - distanz(b));
    const ziel = felder.pop();
    const folge = [start, ...felder, ziel];
    const raeume = {};
    folge.forEach((feld, typ) => {
      const tueren = {};
      for (const [seite, delta] of Object.entries(nachbarn)) {
        const ort = feld + delta;
        if (folge.includes(ort) && Math.abs(ort % 3 - feld % 3) <= 1) tueren[seite] = ort;
      }
      const raster = Array.from({ length: 11 }, (_, y) =>
        Array.from({ length: 15 }, (_, x) => x === 0 || y === 0 || x === 14 || y === 10 ? "#" : "."));
      const moebel = [];
      for (const [id, liste] of Object.entries(plaene[typ])) {
        for (const [x, y] of liste) {
          raster[y][x] = "o";
          moebel.push({ id, x, y });
        }
      }
      raster[5][7] = "S";
      raeume[feld] = {
        feld, typ, tueren, moebel, kacheln: raster.map(zeile => zeile.join("")),
        name: typ === 4 && ebene === 2 ? "Haupteingang" : namen[typ]
      };
    });
    return { start, ziel, raeume, fach: faecher[ebene] };
  }

  function betrete(z, ort, x, y) {
    const lauf = kern.neuesSpiel(z.seed, { raum: z.plan.raeume[ort].kacheln });
    const figur = { ...lauf.spieler[0], x, y };
    return { ...z, ort, lauf: { ...lauf, spieler: [figur] }, besucht: { ...z.besucht, [ort]: true } };
  }

  function beginne(seed, ebene = 0) {
    const plan = stockwerk(seed, ebene);
    return betrete({ seed, ebene, plan, besucht: {}, fertig: false, richtung: "unten", schritt: 0 }, plan.start, 7.5, 5.5);
  }

  function tick(z, e = {}) {
    if (z.fertig) return z;
    const lauf = kern.tick(z.lauf, [e]);
    if (lauf.phase === 'pause' || e.pause) return { ...z, lauf };
    const { x, y } = lauf.spieler[0];
    const alt = z.lauf.spieler[0];
    const dx = x - alt.x, dy = y - alt.y;
    const richtung = dy ? (dy > 0 ? "unten" : "oben") : dx ? (dx > 0 ? "rechts" : "links") : z.richtung;
    const neu = { ...z, lauf, richtung, schritt: dx || dy ? z.schritt + 1 : 0 };
    const { tueren } = z.plan.raeume[z.ort];
    if (Math.abs(x - 7.5) <= .55) {
      if (e.oben && y < 1.4 && "oben" in tueren) return betrete(neu, tueren.oben, 7.5, 9.2);
      if (e.unten && y > 9.6 && "unten" in tueren) return betrete(neu, tueren.unten, 7.5, 1.8);
    }
    if (Math.abs(y - 5.5) <= .55) {
      if (e.links && x < 1.4 && "links" in tueren) return betrete(neu, tueren.links, 13.2, 5.5);
      if (e.rechts && x > 13.6 && "rechts" in tueren) return betrete(neu, tueren.rechts, 1.8, 5.5);
    }
    if (z.ort === z.plan.ziel && Math.hypot(x - 7.5, y - 3.5) < .68) {
      return z.ebene < 2 ? beginne(z.seed, z.ebene + 1) : { ...neu, fertig: true };
    }
    return neu;
  }
  return { beginne, tick };
})();
if (typeof module !== "undefined") module.exports = Schulmap;
