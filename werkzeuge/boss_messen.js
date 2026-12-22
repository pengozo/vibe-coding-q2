// Mess-Bots gegen die Endgegner (#88): Wie viele Herzen kostet ein Kampf, wie lange dauert er, wer gewinnt?
// Aufruf: node werkzeuge/boss_messen.js [Läufe je Zelle, Standard 20] [Pfad zu einer anderen kern.js] [boss,boss,...]
// Die Bots sehen nur, was auch auf dem Bildschirm steht (Geschosse, Schatten, Warnlinien, Zeiger mit Drehrichtung) und rechnen es ein Stück voraus.
//   steht:    läuft in eine Ecke, bleibt dort und wirft (gemessen wird die Ecke, die am wenigsten kostet)
//   anfaenger: reagiert 0,3 s verspätet, entscheidet alle 0,2 s, schaut 0,5 s voraus, macht Fehler (15 %), rollt nur bei jeder zweiten Gefahr
//   gut:       reagiert nach 0,13 s, entscheidet alle 4 Ticks, plant 0,8 s voraus und rollt gezielt
//   perfekt:  ohne Verzögerung, 1,2 s Voraussicht (nur zum Prüfen: gibt es immer einen Weg ohne Treffer? nicht in der Tabelle)
// Jeder Kampf läuft mit unbegrenzten Herzen bis zum Ende; "gewinnt mit n Herzen" heißt: weniger als n Treffer im ganzen Kampf.
// Bots sind kein Ersatz für Menschen: sie vergleichen Bosse miteinander, sagen aber nicht, wie schwer sich ein Kampf anfühlt.
const path = require("node:path");
const { Worker, isMainThread, parentPort, workerData } = require("node:worker_threads");

const AUSBAU = { // Wurfschaden, Schlagschaden, Ticks zwischen zwei Würfen
  mittel: { wurfSchaden: 2, schlagSchaden: 5, abklingWurf: 18 },
  stark: { wurfSchaden: 3, schlagSchaden: 6, abklingWurf: 17 },
  voll: { wurfSchaden: 4, schlagSchaden: 8, abklingWurf: 16 },
};
const BOSSE = { schulglocke: { zeichen: "B", ort: [13, 5], schule: 0 }, ballmaschine: { zeichen: "M", ort: [13, 5], schule: 1 }, turmuhr: { zeichen: "U", ort: [10, 1], schule: 2 } };
const RICHTUNGEN = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, y]) => { const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l, ex: x, ey: y }; });

function wuerfel(a) { return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Kämpfe in einem Raum mit dieser Form (Kacheln mit '#' und '.'); ohne Form ein leerer Raum
function bossRaum(boss, form) {
  const b = BOSSE[boss];
  const z = (form || Array.from({ length: 12 }, (_, j) => (j === 0 || j === 11 ? "#".repeat(20) : "#" + ".".repeat(18) + "#"))).map((s) => s.replace(/[ToXSBMU]/g, ".").split(""));
  z.forEach((zeile, j) => zeile.forEach((_, i) => { if (j === 0 || j === z.length - 1 || i === 0 || i === zeile.length - 1) zeile[i] = "#"; }));
  z[b.ort[1]][b.ort[0]] = b.zeichen;
  z[8][8] = "S";
  return z.map((s) => s.join(""));
}

const fest = (k, x, y, r) => { // stößt das Quadrat der Figur an eine Wand?
  for (let j = Math.floor(y - r + 1e-9); j <= Math.floor(y + r - 1e-9); j++) for (let i = Math.floor(x - r + 1e-9); i <= Math.floor(x + r - 1e-9); i++) if (!k[j] || k[j][i] === undefined || k[j][i] === "#") return true;
  return false;
};

// Was in "dt" Ticks gefährlich ist, vorausgerechnet aus dem sichtbaren Zustand: Kreise und Strahlen
function vorausschau(Kern, z, dt, rand) {
  const k = z.raum.kacheln, kreise = [], strahlen = [], raeder = [];
  for (const g of z.geschosse) {
    if (g.von !== "gegner") continue;
    let x = g.x + g.vx * dt, y = g.y + g.vy * dt;
    if (g.prall > 0) { // Abprall an der Außenwand
      const xm = z.raum.breite - 1, ym = z.raum.hoehe - 1;
      if (x < 1) x = 2 - x; else if (x > xm) x = 2 * xm - x;
      if (y < 1) y = 2 - y; else if (y > ym) y = 2 * ym - y;
    } else if (fest(k, x, y, g.radius)) continue;
    kreise.push([x, y, g.radius + rand]);
  }
  for (const g of z.gegner) {
    const typ = Kern.GEGNERTYPEN[g.typ];
    if (typ.ohneBeruehrung) {
      for (const b of g.glocken || []) if (b.vor <= dt && b.vor + b.rest > dt - 1) kreise.push([b.x, b.y, typ.glockenRadius + rand]);
      for (const r of g.ringe || []) if (dt > r.vor) for (const s of Kern.ringRichtungen(r)) {
        const x = g.x + s.x * r.tempo * (dt - r.vor), y = g.y + s.y * r.tempo * (dt - r.vor);
        if (!fest(k, x, y, typ.geschossRadius)) kreise.push([x, y, typ.geschossRadius + rand]);
      }
      for (const h of (g.angriff && g.angriff.haende) || []) {
        if (h.vor > dt) continue;
        const a = h.a + h.da * (dt - Math.max(0, h.vor));
        if (h.da < 0 ? a > h.ende : a < h.ende) strahlen.push([g.x, g.y, Math.cos(a), Math.sin(a), (h.anteil ? 14 * h.anteil : h.laenge) + rand, typ.zeigerRadius + rand]);
      }
      continue;
    }
    let vx = 0, vy = 0, extra = 0.1;
    if (g.stoss === "sturm" || g.stoss === "zielen") {
      const t = typ.phasen[g.phase].stossTempo * Math.max(0, dt - (g.stoss === "zielen" ? g.stossTicks : 0));
      vx = g.richtung.x * t; vy = g.richtung.y * t;
    } else if (g.typ === "zahnrad") { // rollt in x, prallt an der Wand ab, zieht zur Höhe der Figur (wo immer sie dann ist)
      const tempo = typ.tempo * 1.7 * 1.35, links = 1 + typ.radius, breite = z.raum.breite - 2 * links;
      let u = (((g.richtung.x > 0 ? g.x - links : 2 * breite - (g.x - links)) + tempo * dt) % (2 * breite) + 2 * breite) % (2 * breite);
      if (u > breite) u = 2 * breite - u;
      raeder.push([links + u, g.y, tempo * typ.hoehenAnteil * dt, typ.radius + rand + 0.05]);
      continue;
    }
    let x = g.x + vx;
    if (x < 1) x = 2 - x; else if (x > z.raum.breite - 1) x = 2 * (z.raum.breite - 1) - x;
    kreise.push([x, g.y + vy, typ.radius + rand + extra]);
  }
  return { kreise, strahlen, raeder };
}
const getroffen = (v, x, y) => {
  for (const c of v.kreise) if ((c[0] - x) * (c[0] - x) + (c[1] - y) * (c[1] - y) < c[2] * c[2]) return true;
  for (const r of v.raeder) { const dy = Math.max(0, Math.abs(y - r[1]) - r[2]); if ((r[0] - x) * (r[0] - x) + dy * dy < r[3] * r[3]) return true; }
  for (const s of v.strahlen) {
    const dx = x - s[0], dy = y - s[1], l = dx * s[2] + dy * s[3];
    if (l > -s[5] && l < s[4] && Math.abs(-dx * s[3] + dy * s[2]) < s[5]) return true;
  }
  return false;
};

const ARTEN = {
  anfaenger: { verzug: 18, takt: 12, weite: 30, fehler: 0.15, rolle: 0.5, zwei: false },
  gut: { verzug: 8, takt: 4, weite: 48, fehler: 0, rolle: 1, zwei: true },
  perfekt: { verzug: 0, takt: 2, weite: 72, fehler: 0, rolle: 1, zwei: true },
};

// Ein Schritt des Ausweichers: liefert { r (Richtung), rolle }. alt: der Zustand, den er sieht (verzug Ticks alt)
function entscheide(Kern, art, z, alt, zufall, abstand) {
  const s = z.spieler[0], boss = z.gegner.find((g) => Kern.GEGNERTYPEN[g.typ].endgegner), k = z.raum.kacheln, S = 3;
  const n = Math.floor(art.weite / S), v = [];
  for (let i = 1; i <= n; i++) v.push(vorausschau(Kern, alt, i * S + art.verzug, s.radius + 0.06));
  const gehe = (p, r, strecke) => {
    const teile = Math.ceil(strecke / 0.25);
    for (let i = 0; i < teile; i++) { if (!fest(k, p.x + r.x * strecke / teile, p.y, s.radius)) p.x += r.x * strecke / teile; if (!fest(k, p.x, p.y + r.y * strecke / teile, s.radius)) p.y += r.y * strecke / teile; }
  };
  const lage = (p) => { // Lieblingsplatz: in Wurfweite, freie Sicht zum Endgegner, nicht an der Wand
    const d = Math.hypot(p.x - boss.x, p.y - boss.y);
    let w = Math.abs(d - abstand) * 1.5 + Math.abs(p.x - 10) * 0.3;
    if (fest(k, p.x - 0.7, p.y, 0.1) || fest(k, p.x + 0.7, p.y, 0.1)) w += 1.5;
    if (fest(k, p.x, p.y + 0.7, 0.1) || fest(k, p.x, p.y - 0.7, 0.1)) w += 1.5;
    for (let i = 1; i < 8; i++) if (fest(k, boss.x + (p.x - boss.x) * i / 8, boss.y + (p.y - boss.y) * i / 8, 0.05)) { w += 6; break; }
    return w;
  };
  const folge = (p, r, von, bis, ab) => { // läuft von Schritt "von" bis "bis"; liefert die Kosten (je früher der Treffer, desto teurer)
    let kosten = 0;
    for (let i = von; i < bis; i++) { gehe(p, r, s.tempo * S); if (i * S >= ab && getroffen(v[i], p.x, p.y)) kosten += 100 * (1.5 - i / n); }
    return kosten;
  };
  const rollt = s.rolle > 0, rest = rollt ? 18 - s.rolle : 0;
  let beste = null;
  const pruefe = (r, rolle, wert) => { if (!beste || wert < beste.wert) beste = { r, rolle, wert }; };
  const start = { x: s.x, y: s.y };
  if (rollt) gehe(start, { x: s.rollRx, y: s.rollRy }, 2.5 * rest / 18);
  const ab = Math.ceil(rest / S), halb = Math.floor((ab + n) / 2);
  const schutz = Math.max(rest, s.unverwundbar - 1);
  for (const r of RICHTUNGEN) {
    const p = { ...start }, vorn = folge(p, r, ab, art.zwei ? halb : n, schutz);
    if (!art.zwei) { pruefe(r, false, vorn + lage(p)); continue; }
    for (const r2 of RICHTUNGEN) { const q = { ...p }; pruefe(r, false, vorn + folge(q, r2, halb, n, schutz) + lage(q)); }
  }
  if (!rollt && !(s.rolleWarten > 0) && beste.wert > 60 && zufall() < art.rolle) {
    for (const r of RICHTUNGEN.slice(1)) {
      const p = { ...start };
      let weg = 18;
      for (let i = 0; i < 18; i++) { const x = p.x, y = p.y; gehe(p, r, 2.5 / 18); if (Math.hypot(p.x - x, p.y - y) < 2.5 / 36) { weg = i + 1; break; } }
      const von = Math.ceil(weg / S);
      for (const r2 of art.zwei ? RICHTUNGEN : [r]) { const q = { ...p }; pruefe(r, true, 25 + folge(q, r2, von, n, Math.max(weg, schutz)) + lage(q)); }
    }
  }
  if (art.fehler && zufall() < art.fehler) return { r: RICHTUNGEN[Math.floor(zufall() * 9)], rolle: false };
  return beste;
}

// Ein Kampf. Liefert { besiegt, ticks, treffer, letzte (Treffer je Phase) }
function kampf(Kern, boss, ausbau, botArt, seed, optionen = {}) {
  const raum = bossRaum(boss, optionen.form);
  let z = Kern.neuesSpiel(seed, { phase: "spiel", ebene: 0, schule: BOSSE[boss].schule, raum });
  z = { ...z, ruhe: 0, spieler: z.spieler.map((s) => ({ ...s, ...AUSBAU[ausbau], herzen: 99999, herzenMax: 99999, erfahrung: -1e9, ...(optionen.ort || {}) })) };
  const art = ARTEN[botArt], zufall = wuerfel(seed * 7919 + 1), frueher = [];
  let tun = { r: RICHTUNGEN[0], rolle: false }, treffer = 0;
  const jePhase = {}, ticksJePhase = {};
  for (let t = 1; t <= 30000; t++) {
    const g = z.gegner.find((h) => h.typ === boss);
    if (!g) return { besiegt: true, ticks: t, treffer, jePhase, ticksJePhase };
    if (art) {
      frueher.push(z);
      if (frueher.length > art.verzug + 1) frueher.shift();
      tun.rolle = false;
      if (t % art.takt === 0) tun = entscheide(Kern, art, z, frueher[0], zufall, optionen.abstand || 5);
    }
    const s = z.spieler[0];
    const rad = z.gegner.find((h) => h.typ !== boss && (g.schutz > 0 || Math.hypot(h.x - s.x, h.y - s.y) < 7)); // Helfer zuerst, wenn sie nah sind oder der Endgegner geschützt ist
    const zielA = rad || g;
    const vorher = s.herzen;
    z = Kern.tick(z, [{ rechts: tun.r.ex > 0, links: tun.r.ex < 0, unten: tun.r.ey > 0, oben: tun.r.ey < 0, rolle: tun.rolle, werfen: true, schlagen: true, ziel: { x: zielA.x, y: zielA.y } }]);
    if (z.phase === "levelup") z = Kern.tick(z, [{ wahl: 0 }]);
    ticksJePhase[g.phase] = (ticksJePhase[g.phase] || 0) + 1;
    if (z.spieler[0].herzen < vorher) { treffer++; jePhase[g.phase] = (jePhase[g.phase] || 0) + 1; }
  }
  return { besiegt: false, ticks: 30000, treffer, jePhase, ticksJePhase };
}
const ECKEN = [[1.35, 1.35], [18.65, 1.35], [1.35, 10.65], [18.65, 10.65], [10, 10.65], [1.35, 6], [18.65, 6], [6, 9]].map(([x, y]) => ({ x, y }));

module.exports = { AUSBAU, ARTEN, BOSSE, ECKEN, kampf, vorausschau, getroffen, entscheide, wuerfel };

if (!isMainThread && workerData && workerData.messen) {
  const Kern = require(workerData.kern);
  parentPort.on("message", ({ nr, args }) => parentPort.postMessage({ nr, erg: kampf(Kern, ...args) }));
} else if (require.main === module) {
  const laeufe = Number(process.argv[2]) || 20, kern = path.resolve(process.argv[3] || path.join(__dirname, "../js/kern.js"));
  const bosse = (process.argv[4] || Object.keys(BOSSE).join(",")).split(",");
  const auftraege = [];
  for (const boss of bosse) for (const ausbau of Object.keys(AUSBAU)) {
    for (const bot of ["anfaenger", "gut"]) for (let s = 1; s <= laeufe; s++) auftraege.push({ zelle: [boss, ausbau, bot].join("|"), args: [boss, ausbau, bot, s] });
    ECKEN.forEach((ort, e) => { for (let s = 1; s <= Math.ceil(laeufe / 4); s++) auftraege.push({ zelle: [boss, ausbau, "steht"].join("|"), ecke: e, args: [boss, ausbau, "steht", s, { ort }] }); });
  }
  const ergebnisse = new Array(auftraege.length);
  let naechster = 0, fertig = 0;
  const zeige = () => {
    const mittel = (l, f) => l.reduce((a, b) => a + f(b), 0) / l.length;
    console.log("Boss          Ausbau  Bot        Treffer  (min-max)  gewinnt mit 3 / 5 / 8 Herzen   Dauer s   Treffer je Phase");
    for (const zelle of [...new Set(auftraege.map((a) => a.zelle))]) {
      let l = auftraege.map((a, k) => ({ ...a, ...ergebnisse[k] })).filter((a) => a.zelle === zelle);
      if (zelle.endsWith("steht")) { const je = ECKEN.map((_, e) => l.filter((a) => a.ecke === e)); l = je.sort((a, b) => mittel(a, (x) => x.treffer) - mittel(b, (x) => x.treffer))[0]; }
      const [boss, ausbau, bot] = zelle.split("|"), pr = (n) => String(Math.round(100 * mittel(l, (a) => (a.besiegt && a.treffer < n ? 1 : 0)))).padStart(3) + "%";
      const phasen = [...new Set(l.flatMap((a) => Object.keys(a.ticksJePhase)))];
      console.log(boss.padEnd(13), ausbau.padEnd(7), bot.padEnd(10), mittel(l, (a) => a.treffer).toFixed(1).padStart(6), ("(" + Math.min(...l.map((a) => a.treffer)) + "-" + Math.max(...l.map((a) => a.treffer)) + ")").padStart(10),
        "      ", pr(3), pr(5), pr(8), "           ", mittel(l, (a) => a.ticks / 60).toFixed(0).padStart(4), "    ", phasen.map((p) => p + " " + mittel(l, (a) => a.jePhase[p] || 0).toFixed(1) + " (" + mittel(l, (a) => (a.ticksJePhase[p] || 0) / 60).toFixed(0) + " s)").join(", ") + (l.some((a) => !a.besiegt) ? "  [" + l.filter((a) => !a.besiegt).length + " nicht fertig]" : ""));
    }
  };
  for (let w = 0; w < Math.max(2, require("node:os").cpus().length - 4); w++) {
    const arbeiter = new Worker(__filename, { workerData: { messen: true, kern } });
    const gib = () => { if (naechster < auftraege.length) { arbeiter.postMessage({ nr: naechster, args: auftraege[naechster].args }); naechster++; } else arbeiter.terminate(); };
    arbeiter.on("message", ({ nr, erg }) => { ergebnisse[nr] = erg; if (++fertig === auftraege.length) zeige(); gib(); });
    gib();
  }
}
