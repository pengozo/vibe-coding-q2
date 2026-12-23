// Messbot zum Debug-Modus (#94): Womit kommt eine Figur im normalen Spiel in Level n an, und hilft die simulierte Ausrüstung?
//   node werkzeuge/debug_messen.js weg [Runs]          unsterblicher Bot spielt ganze Runs ab Level 1; Mittelwerte bei der Ankunft in jedem Level
//   node werkzeuge/debug_messen.js ausruestung [Seeds] dieselben Werte für Kern.debugAusruestung
//   node werkzeuge/debug_messen.js chance [Seeds]      je Level: mit und ohne Ausrüstung, sterblich: geschaffte Level, Räume, Treffer und Kampfzeit je Raum
//   node werkzeuge/debug_messen.js boss [Seeds]        je Endgegner: Dauer und Treffer (unsterblich), Siege (sterblich)
// Der Bot weicht Geschossen und Gegnern aus, wirft und schlägt, hebt auf, was wirkt, und kauft im Kiosk. Er spielt mittelgut: Vergleiche zählen, nicht die absoluten Zahlen.
const Kern = require("../js/kern.js");
const Werte = require("../js/werte.js");

const RICHTUNGEN = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, y]) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
const SEITEN = { N: [0, -1], S: [0, 1], W: [-1, 0], O: [1, 0] };
const fest = (z, i, j) => { const c = z.raum.kacheln[j] && z.raum.kacheln[j][i]; return c === undefined || c === "#" || c === "o" || c === "q" || c === "X" && z.raum.tuerenZu || c === "T" && z.raum.tuerenZu; };
const passt = (z, x, y, r = 0.32) => [[-r, -r], [r, -r], [-r, r], [r, r]].every(([a, b]) => !fest(z, Math.floor(x + a), Math.floor(y + b)));
const linie = (z, a, b) => { const n = Math.ceil(Math.hypot(a.x - b.x, a.y - b.y) * 5); for (let k = 1; k < n; k++) if (fest(z, Math.floor(a.x + (b.x - a.x) * k / n), Math.floor(a.y + (b.y - a.y) * k / n))) return false; return true; };
const sicht = (z, a, b) => { const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, qx = -(b.y - a.y) / l * 0.18, qy = (b.x - a.x) / l * 0.18; return [-1, 0, 1].every((v) => linie(z, { x: a.x + v * qx, y: a.y + v * qy }, { x: b.x + v * qx, y: b.y + v * qy })); }; // so breit wie ein Flieger

// Nächster Schritt auf dem kürzesten Weg zur Kachel (ti, tj); meidet Kacheln in `meiden` (Waren, die der Bot nicht will). Liefert den Punkt oder null.
function wegpunkt(z, s, ti, tj, meiden = new Set()) {
  const B = z.raum.breite, von = Math.floor(s.y) * B + Math.floor(s.x), ziel = tj * B + ti;
  if (von === ziel) return { x: ti + 0.5, y: tj + 0.5 };
  const vor = new Map([[ziel, -1]]), schlange = [ziel];
  for (let n = 0; n < schlange.length && !vor.has(von); n++) {
    const i = schlange[n] % B, j = Math.floor(schlange[n] / B);
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = (j + dj) * B + i + di;
      if (i + di < 0 || i + di >= B || fest(z, i + di, j + dj) || vor.has(k) || (meiden.has(k) && k !== von)) continue;
      vor.set(k, schlange[n]); schlange.push(k);
    }
  }
  const k = vor.get(von);
  return k === undefined ? null : { x: (k % B) + 0.5, y: Math.floor(k / B) + 0.5 };
}
const geh = (s, p) => ({ rechts: p.x > s.x + 0.06, links: p.x < s.x - 0.06, unten: p.y > s.y + 0.06, oben: p.y < s.y - 0.06 });

// Wie gefährlich ist die Stelle (x, y) in k Ticks?
function gefahr(z, x, y, k) {
  let n = 0;
  for (const b of z.geschosse) if (b.von === "gegner") { const d = Math.hypot(b.x + b.vx * k - x, b.y + b.vy * k - y); if (d < b.radius + 0.45) n += 6; else if (d < b.radius + 0.9) n += 1; }
  for (const g of z.gegner) {
    if (g.liegt > 0) continue; // Dark Mode (#113): am Boden harmlos
    const t = Kern.GEGNERTYPEN[g.typ], d = Math.hypot(g.x - x, g.y - y) - t.radius;
    if (g.typ === "schule" && g.angriff) for (const o of Kern.DUNKEL.schuleZonen({ ...g, angriff: { ...g.angriff, vor: 0 } })) if (Math.hypot(o.x - x, o.y - y) < o.radius + 0.45) { n += 5; break; }
    if (t.ohneBeruehrung && g.typ === "schule") continue;
    if (d < 0.5) n += 6; else if (d < 1.4) n += 1.5;
    for (const l of (g.lachen || []).concat(g.glocken || [])) if (Math.hypot(l.x - x, l.y - y) < 1.5) n += 5;
    if (g.zone && Math.hypot(g.zone.x - x, g.zone.y - y) < (t.zoneRadius || 1) + 0.4) n += 5;
    for (const h of (g.angriff && g.angriff.haende) || []) { const a = h.a + (h.vor > 0 ? 0 : k * (h.da || 0)), dx = x - g.x, dy = y - g.y, p = dx * Math.cos(a) + dy * Math.sin(a); if (p > 0 && Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)) < 1) n += 4; }
  }
  for (const p of z.pfuetzen || []) if (Math.hypot(p.x - x, p.y - y) < p.radius + 0.4) n += 5;
  return n;
}

// Welche Karte? Reihum Schaden, Überleben, Rest (wie die simulierte Ausrüstung); mit wahl "erste" immer Karte 0
function karte(z) {
  const art = Kern.ausbauArt, s = z.spieler[0], zahl = (a) => Object.keys(s.gesammelt).reduce((n, t) => n + (Kern.FAEHIGKEITEN[t] && art(t) === a ? s.gesammelt[t] : 0), 0);
  if (!art) return 0;
  let beste = 0;
  z.auswahl.forEach((t, k) => { if (zahl(art(t)) < zahl(art(z.auswahl[beste]))) beste = k; });
  return beste;
}

function eingabe(z, merk) {
  if (z.phase === "levelup") return { wahl: karte(z) };
  const s = z.spieler[0];
  if (z.gegner.length > 0) {
    const ziele = z.gegner.filter((g) => !(g.schutz > 0) || z.gegner.length === 1).map((g) => ({ g, d: Math.hypot(g.x - s.x, g.y - s.y), frei: sicht(z, s, g) })).sort((a, b) => (b.frei - a.frei) || a.d - b.d);
    const { g, d, frei } = ziele[0] || { g: z.gegner[0], d: 5, frei: true };
    const spritze = s.wurfart === "wasserspritze" || s.wurfart === "knetmine";
    const wunsch = spritze ? 2 : 4;
    const leben = z.gegner.reduce((n, h) => n + h.leben, 0); // festgefahren (kein Schaden seit 4 s): 3 s lang direkt hingehen
    if (leben !== merk.leben) { merk.leben = leben; merk.seitSchaden = z.tick; }
    const still = z.tick - merk.seitSchaden, dran = still > 1200 || still > 240 && still % 420 > 240, blind = still > 1200; // nach 20 s ohne Schaden: ohne Rücksicht auf Treffer hin
    const p = frei && !dran ? null : wegpunkt(z, s, Math.floor(g.x), Math.max(0, Math.floor(g.y)));
    let beste = null;
    for (const [dx, dy] of RICHTUNGEN) {
      let k = 0;
      for (const t of [4, 8, 13]) { const x = s.x + dx * s.tempo * t, y = s.y + dy * s.tempo * t; if (!passt(z, x, y)) { k += (14 - t) * 0.25; break; } k += gefahr(z, x, y, t); }
      const x = s.x + dx * s.tempo * 10, y = s.y + dy * s.tempo * 10;
      const wert = k * (blind ? 0.2 : dran ? 3 : 10) + (p ? Math.min(...[2, 5, 8, 11].map((t) => Math.hypot(p.x - s.x - dx * s.tempo * t, p.y - s.y - dy * s.tempo * t))) * 4 : Math.abs(Math.hypot(g.x - x, g.y - y) - wunsch)) + (dx === merk.dx && dy === merk.dy ? 0 : 0.15);
      if (!beste || wert < beste.wert) beste = { wert, dx, dy };
    }
    merk.dx = beste.dx; merk.dy = beste.dy;
    const eng = [0, 3, 6].reduce((n, t) => n + (gefahr(z, s.x, s.y, t) >= 6 ? 1 : 0), 0) >= 2;
    const auf = s.gesammelt.aufladewurf > 0 && z.tick % 45 === 44; // Aufgeladener Wurf: loslassen
    return { links: beste.dx < -0.1, rechts: beste.dx > 0.1, oben: beste.dy < -0.1, unten: beste.dy > 0.1, rolle: eng && (beste.dx !== 0 || beste.dy !== 0), werfen: frei && !auf, schlagen: d < 1.9, aktiv: true, notfall: z.geschosse.filter((b) => b.von === "gegner").length > 12, ziel: { x: g.x, y: g.y } };
  }
  // Raum leer: erst aufheben, was wirkt, dann zum nächsten unbesuchten Raum, zuletzt zur Treppe / zum Ausgang
  const B = z.raum.breite, meiden = new Set();
  const will = z.gegenstaende.filter((g) => {
    if (merk.aus.has(g.id) || g.abgelegt !== undefined) return false;
    if (g.typ === "muenze") return true;
    if (g.preis !== undefined) { const t = Kern.GEGENSTAENDE[g.typ], ja = (s.muenzen || 0) >= Kern.kioskPreis(g.preis, s) && g.typ !== "sparschwein" && !(t.maxStufe !== null && (s.gesammelt[g.typ] || 0) >= t.maxStufe) && !(t.wirkung.herzen && !t.wirkung.herzenMax && s.herzen >= s.herzenMax); if (!ja) meiden.add(Math.floor(g.y) * B + Math.floor(g.x)); return ja; }
    if (Kern.AKTIVE[g.typ]) return !s.aktiv;
    if (Kern.SCHAETZE[g.typ]) return !(s.gesammelt[g.typ] > 0) && !(Kern.SCHAETZE[g.typ].wurfart && s.wurfart);
    const t = Kern.GEGENSTAENDE[g.typ];
    return !t || g.typ !== "nachsitzenZettel" && !(t.maxStufe !== null && (s.gesammelt[g.typ] || 0) >= t.maxStufe) && !(t.wirkung.herzen && !t.wirkung.herzenMax && s.herzen >= s.herzenMax);
  }).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
  if (will) {
    if (merk.id !== will.id) { merk.id = will.id; merk.seit = z.tick; } else if (z.tick - merk.seit > 900) merk.aus.add(will.id);
    const p = wegpunkt(z, s, Math.floor(will.x), Math.floor(will.y), meiden);
    if (!p) { merk.aus.add(will.id); return {}; }
    return geh(s, Math.floor(will.x) === Math.floor(s.x) && Math.floor(will.y) === Math.floor(s.y) ? will : p);
  }
  // Räume: Breitensuche zum nächsten unbesuchten; der Raum mit Treppe/Ausgang kommt zuletzt
  const st = z.stockwerk, erste = new Map([[st.aktuell, null]]), reihe = [st.aktuell];
  let ziel = null, letzter = null;
  for (let n = 0; n < reihe.length && ziel === null; n++) for (const seite of Kern.tuerSeiten(st.raeume[reihe[n]].kacheln)) {
    const gi = st.raeume[reihe[n]].gitter, nb = st.raeume.findIndex((r) => r.gitter.x === gi.x + SEITEN[seite][0] && r.gitter.y === gi.y + SEITEN[seite][1]);
    if (nb < 0 || erste.has(nb)) continue;
    erste.set(nb, erste.get(reihe[n]) || seite);
    if (["treppe", "ausgang"].includes(st.raeume[nb].typ)) { letzter = nb; continue; } // nie hindurch
    reihe.push(nb);
    if (!st.raeume[nb].besucht) { ziel = nb; break; }
  }
  const hier = st.raeume[st.aktuell].typ;
  if (ziel === null || (merk.eilig && letzter !== null)) ziel = letzter;
  const suche = (c, seite) => { for (let j = 0; j < z.raum.hoehe; j++) for (let i = 0; i < B; i++) if (z.raum.kacheln[j][i] === c && (!seite || (seite === "N" ? j === 0 : seite === "S" ? j === z.raum.hoehe - 1 : seite === "W" ? i === 0 : i === B - 1))) return { i, j }; return null; };
  const ort = ["treppe", "ausgang"].includes(hier) ? suche("t") || suche("X") : ziel === null ? null : suche("T", erste.get(ziel));
  if (!ort) return {};
  const p = wegpunkt(z, s, ort.i, ort.j, meiden) || wegpunkt(z, s, ort.i, ort.j);
  return p ? geh(s, p) : {};
}

// Spielt ab Zustand z, bis `ende(z)` gilt, die Figur stirbt oder `hoechstens` Ticks vorbei sind. unsterblich: jeder Treffer zählt, das Herz kommt zurück.
function spiele(z, { ende, unsterblich = false, hoechstens = 60000, beiWechsel = null }) {
  const merk = { aus: new Set(), dx: 0, dy: 0 };
  let treffer = 0, raeume = 0, t = 0, kampf = 0;
  for (; t < hoechstens && !ende(z) && z.phase !== "vorbei" && z.phase !== "sieg"; t++) {
    const vor = z;
    z = Kern.tick(z, [eingabe(z, merk)]);
    if (vor.gegner.length > 0) kampf++;
    if (z.spieler[0].herzen < vor.spieler[0].herzen) treffer += vor.spieler[0].herzen - z.spieler[0].herzen;
    if (unsterblich && z.spieler[0].herzen < z.spieler[0].herzenMax) z = { ...z, spieler: [{ ...z.spieler[0], herzen: z.spieler[0].herzenMax }], ...(z.phase === "vorbei" ? { phase: "spiel", sperre: 0 } : {}) };
    if (vor.gegner.length > 0 && z.gegner.length === 0) raeume++;
    if (z.ebene !== vor.ebene || z.schule !== vor.schule) { merk.aus.clear(); if (beiWechsel) beiWechsel(z); }
  }
  return { z, treffer, raeume, t, kampf, tot: z.phase === "vorbei" };
}
const levelVon = (z) => (z.schule || 0) * 3 + (2 - z.ebene) + 1;

const KENN = ["stufe", "faehigkeiten", "schaetze", "gegenstaende", "aktiv", "muenzen", "herzenMax", "dps"];
function kennzahlen(s) {
  const g = Object.entries(s.gesammelt).filter(([, n]) => n > 0), summe = (tab) => g.reduce((n, [t, k]) => n + (tab[t] ? k : 0), 0), w = Werte.berechne(s);
  return { stufe: s.stufe, faehigkeiten: summe(Kern.FAEHIGKEITEN), schaetze: summe(Kern.SCHAETZE), gegenstaende: summe(Kern.GEGENSTAENDE), aktiv: s.aktiv ? 1 : 0, muenzen: s.muenzen || 0, herzenMax: s.herzenMax, dps: w.dpsWurf + w.dpsSchlag };
}
const mittel = (liste) => Object.fromEntries(KENN.map((k) => [k, (liste.reduce((n, x) => n + x[k], 0) / liste.length).toFixed(1)]));

module.exports = { eingabe, spiele, kennzahlen, mittel, levelVon };
if (require.main === module) {
  const [art, zahl, abSeed] = process.argv.slice(2), N = Number(zahl) || 10, AB = Number(abSeed) || 0; // drittes Argument: erste Seeds überspringen (zum Aufteilen auf mehrere Läufe)
  const liste = Kern.debugLevel ? Kern.debugLevel() : [];
  if (art === "weg") {
    const je = {};
    for (let seed = AB + 1; seed <= AB + N; seed++) {
      const r = spiele(Kern.neuesSpiel(seed * 7919, { phase: "spiel", figur: [1] }), { ende: () => false, unsterblich: true, hoechstens: 150000, beiWechsel: (z) => { (je[levelVon(z)] = je[levelVon(z)] || []).push(kennzahlen(z.spieler[0])); } });
      console.error("Run " + seed + ": Level " + levelVon(r.z) + " " + r.z.phase + ", " + Math.round(r.t / 3600) + " min, Treffer " + r.treffer);
    }
    for (const l in je) console.log("Level " + l + " (" + je[l].length + " Runs) " + JSON.stringify(mittel(je[l])));
  } else if (art === "ausruestung") {
    for (const l of liste) console.log(l.name, JSON.stringify(mittel(Array.from({ length: N }, (_, k) => kennzahlen(Kern.debugAusruestung(l, k * 7919 + 3, 1))))));
  } else if (art === "chance") {
    for (const l of liste.filter((x) => !x.boss && x.nr > 1)) for (const mitAusruestung of [false, true]) {
      let geschafft = 0, raeume = 0, treffer = 0, ur = 0, kampf = 0;
      for (let k = AB + 1; k <= AB + N; k++) {
        const seed = k * 7919;
        const start = mitAusruestung ? Kern.neuesSpiel(seed, { phase: "spiel", level: l, figur: [1] }) : Kern.neuesSpiel(seed, { phase: "spiel", schule: l.schule, ebene: l.ebene, figur: [1] });
        const ende = (z) => levelVon(z) !== l.nr;
        const a = spiele(start, { ende, hoechstens: 30000 });
        if (!a.tot && ende(a.z) || a.z.phase === "sieg") geschafft++;
        raeume += a.raeume;
        const b = spiele(start, { ende, unsterblich: true, hoechstens: 30000 });
        treffer += b.treffer; ur += b.raeume; kampf += b.kampf;
      }
      console.log(l.name + (mitAusruestung ? " MIT " : " ohne") + ": geschafft " + geschafft + "/" + N + ", Räume bis zum Tod " + (raeume / N).toFixed(1) + ", Treffer je Raum " + (treffer / Math.max(1, ur)).toFixed(2) + ", Kampf je Raum " + (kampf / Math.max(1, ur) / 60).toFixed(0) + " s");
    }
  } else if (art === "boss") {
    for (const l of liste.filter((x) => x.boss)) for (const mitAusruestung of [false, true]) {
      let siege = 0, treffer = 0, t = 0, fertig = 0;
      for (let k = AB + 1; k <= AB + N; k++) {
        const z0 = Kern.neuesSpiel(k * 7919, { phase: "spiel", level: l, figur: [1] });
        const nackt = Kern.neuesSpiel(1, { phase: "spiel", figur: [1] }).spieler[0], start = mitAusruestung ? z0 : { ...z0, spieler: [{ ...nackt, x: z0.spieler[0].x, y: z0.spieler[0].y }] };
        const ende = (z) => z.gegner.length === 0;
        if (!spiele(start, { ende, hoechstens: 30000 }).tot) siege++;
        const b = spiele(start, { ende, unsterblich: true, hoechstens: 30000 });
        if (b.z.gegner.length === 0) fertig++;
        treffer += b.treffer; t += b.t;
      }
      console.log(l.name + (mitAusruestung ? " MIT " : " ohne") + ": Siege " + siege + "/" + N + ", unsterblich: besiegt " + fertig + "/" + N + ", Dauer " + (t / N / 60).toFixed(0) + " s, Treffer " + (treffer / N).toFixed(1));
    }
  }
}
