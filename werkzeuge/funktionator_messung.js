// Balance-Messung für den Funktionator (#97): Bots kämpfen im Testraum (Leben wie im Mathe-Finale: mal endgegnerLeben der letzten Schule)
// und es wird gezählt: Siegquote, verlorene Herzen, Dauer. Aufruf: node werkzeuge/funktionator_messung.js [Seeds je Fall, Standard 12]
// Bot: läuft bei jeder Warnung (nach `reaktion` Ticks) zur nächsten sicheren Kachel (Weg ohne Boss und Zahlenkreis), weicht Helfern aus, wirft auf Kern > nahe Helfer > Boss.
// Profile: "voll" (alle Gegenstände und Karten ausgereizt, wie die Mindestdauer der Endgegner), "mittel" (Startwerte + halbe Ausbaustufen, wie am Ende von Schule 3 üblich).
const Kern = require("../js/kern.js");
const { hoechstwerte } = require("../test/hilfen.js");

const F = Kern.FUNKTIONATOR, T = Kern.GEGNERTYPEN.funktionator, NAMEN = Object.keys(T.phasen);
const RAUM = Kern.FUNKTIONATOR_RAUM, R = 0.3;
const freiIn = (raum) => { const frei = []; raum.forEach((zeile, j) => [...zeile].forEach((c, i) => { if (!"#oTX".includes(c)) frei.push({ x: i + 0.5, y: j + 0.5 }); })); return frei; };
const KREIS = F.ringRadius + F.zahlRadius + R;
const strecke = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0; return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy); };
const kurvenAbstand = (p, kurven) => { let b = Infinity; for (const z of kurven) for (let k = 1; k < z.length; k++) b = Math.min(b, strecke(p, z[k - 1], z[k])); return b; };

function sicher(g, raum, p) {
  const a = g.angriff;
  if (a && a.f && (a.stufe === "warnen" || a.stufe === "laser")) {
    const kurven = [a.f, a.f2].filter(Boolean).flatMap((f) => Kern.funktionKurven(f, raum, a.winkel || 0));
    if (kurvenAbstand(p, kurven) <= F.laserBreite + R + 0.08) return false;
    if (a.flaeche && Kern.flaecheAbstand(a.f, raum, a.winkel || 0, p, R + 0.08) < R + 0.08) return false;
  }
  if (g.phase === NAMEN[0]) return p.y - R > F.bahnY + T.radius;
  if (Math.hypot(p.x - g.x, p.y - g.y) <= T.radius + R + 0.6) return false;
  return g.ringWinkel === undefined || Math.hypot(p.x - g.x, p.y - g.y) > KREIS + 0.15;
}

function profil(name) {
  const s = Kern.neuesSpiel(1, { raum: RAUM }).spieler[0];
  if (name === "voll") return { ...hoechstwerte(), tempo: s.tempo + 0.02 };
  const h = hoechstwerte();
  return { wurfSchaden: (s.wurfSchaden + h.wurfSchaden) / 2, schlagSchaden: (s.schlagSchaden + h.schlagSchaden) / 2, abklingWurf: Math.round((s.abklingWurf + h.abklingWurf) / 2), tempo: s.tempo + 0.01 };
}

// Die Eingaben aller Figuren für diesen Tick (auch für werkzeuge/bossrush_messen.js). merk: Gedächtnis des Bots zwischen den Ticks ({} am Anfang des Kampfs).
function steuere(z, merk, reaktion) {
  const g = z.gegner.find((h) => h.typ === "funktionator");
  if (!merk.frei) Object.assign(merk, { frei: freiIn(z.raum.kacheln), ziele: z.spieler.map(() => null), warten: z.spieler.map(() => 0), schluessel: null });
  const { frei, ziele, warten } = merk, a = g.angriff;
  const neu = a && a.stufe === "warnen" ? a.nr + ":" + Kern.funktionText(a.f) + (a.f2 ? Kern.funktionText(a.f2) : "") : null;
  if (neu && neu !== merk.schluessel) { merk.schluessel = neu; warten.fill(reaktion); ziele.fill(null); }
  const kern = z.gegner.find((h) => h.typ === "leuchtkern");
  return z.spieler.map((s, k) => {
    if (s.herzen <= 0) return {};
    if (warten[k] > 0 && --warten[k] === 0 || (!ziele[k] && neu && warten[k] === 0)) {
      const kand = frei.filter((p) => sicher(g, z.raum, p) && strecke(g, s, p) > T.radius + R && (g.ringWinkel === undefined || strecke(g, s, p) > KREIS));
      ziele[k] = kand.sort((p, q) => Math.hypot(p.x - s.x, p.y - s.y) - Math.hypot(q.x - s.x, q.y - s.y))[0] || null;
    }
    let ziel = ziele[k];
    const nah = z.gegner.filter((h) => (h.typ === "plus" || h.typ === "geteilt") && Math.hypot(h.x - s.x, h.y - s.y) < 2.2);
    if (!ziel && !(a && a.stufe !== "pause")) { // ruhig: Abstand zum Boss halten und Helfern ausweichen
      let best = null;
      for (const p of frei) {
        if (!sicher({ ...g, angriff: null }, z.raum, p) || Math.hypot(p.x - s.x, p.y - s.y) > 2.5) continue;
        const wert = Math.abs(Math.hypot(p.x - g.x, p.y - g.y) - (s.wurfart === "wasserspritze" || s.wurfart === "knetmine" ? 2.2 : 5)) - nah.reduce((n, h) => n + Math.min(3, Math.hypot(p.x - h.x, p.y - h.y)), 0);
        if (!best || wert < best.wert) best = { wert, p };
      }
      ziel = best && best.p;
    }
    const helfer = z.gegner.filter((h) => h.typ === "plus" || h.typ === "geteilt").sort((p, q) => Math.hypot(p.x - s.x, p.y - s.y) - Math.hypot(q.x - s.x, q.y - s.y))[0];
    const wurf = kern ? kern : helfer && Math.hypot(helfer.x - s.x, helfer.y - s.y) < 4 ? helfer : g;
    const e = ziel ? { rechts: ziel.x - s.x > 0.05, links: ziel.x - s.x < -0.05, unten: ziel.y - s.y > 0.05, oben: ziel.y - s.y < -0.05 } : {};
    return { ...e, werfen: true, ziel: { x: wurf.x, y: wurf.y }, schlagen: Math.hypot(wurf.x - s.x, wurf.y - s.y) < 1.4 };
  });
}

// raum: Kacheln des Bossraums (Standard: der Testraum); ohne Startfeld 'S' stehen die Figuren unten in der Mitte.
function kampf(seed, anzahl, name, reaktion, raum = RAUM) {
  const schule = Kern.SCHULEN.length - 1;
  if (!raum.some((zeile) => zeile.includes("S"))) raum = raum.map((zeile, j) => (j === raum.length - 3 ? zeile.slice(0, 9) + "S" + zeile.slice(10) : zeile));
  let z = Kern.neuesSpiel(seed, { phase: "spiel", raum, spielerAnzahl: anzahl, schule, ebene: 0 }); // 1 bis 4 Figuren (#95): Leben des Bosses wie im Spiel
  const spieler = z.spieler.map((s) => ({ ...s, ...profil(name), herzen: 6, herzenMax: 6 }));
  z = { ...z, ruhe: 0, spieler };
  const herzen0 = spieler.reduce((n, s) => n + s.herzen, 0);
  const merk = {};
  for (let t = 0; t < 150 * 60; t++) {
    const g = z.gegner.find((h) => h.typ === "funktionator");
    if (!g) return { sieg: true, t, herzen: herzen0 - z.spieler.reduce((n, s) => n + Math.max(0, s.herzen), 0) };
    if (z.spieler.every((s) => s.herzen <= 0)) return { sieg: false, t, herzen: herzen0 };
    z = Kern.tick(z, steuere(z, merk, reaktion));
    if (z.phase === "levelup") z = Kern.tick(z, z.spieler.map(() => ({ wahl: 0 })));
    if (z.phase === "sieg" || z.phase === "vorbei") return { sieg: z.phase === "sieg", t, herzen: herzen0 - z.spieler.reduce((n, s) => n + Math.max(0, s.herzen), 0) };
  }
  return { sieg: false, t: 150 * 60, herzen: herzen0 - z.spieler.reduce((n, s) => n + Math.max(0, s.herzen), 0), zeit: true };
}

if (require.main === module) {
  const n = Number(process.argv[2]) || 12;
  console.log("Funktionator: " + T.leben + " Leben × endgegnerLeben " + Kern.SCHULEN[Kern.SCHULEN.length - 1].faktoren.endgegnerLeben + ", 6 Herzen je Figur, " + n + " Seeds je Fall");
  for (const [name, reaktion] of [["voll", 0], ["voll", 15], ["mittel", 15], ["mittel", 25]]) {
    for (const anzahl of [1, 2, 4]) {
      const r = [];
      for (let seed = 1; seed <= n; seed++) r.push(kampf(seed * 7919, anzahl, name, reaktion));
      const siege = r.filter((x) => x.sieg);
      const mittel = (l, f) => (l.length ? l.reduce((s, x) => s + f(x), 0) / l.length : NaN);
      console.log((name + ", Reaktion " + reaktion + " Ticks, " + anzahl + " Figur(en):").padEnd(42) + " Siegquote " + siege.length + "/" + n
        + " · verlorene Herzen je Figur " + mittel(r, (x) => x.herzen / anzahl).toFixed(1) + " · Dauer der Siege " + (mittel(siege, (x) => x.t) / 60).toFixed(0) + " s" + (r.some((x) => x.zeit) ? " · " + r.filter((x) => x.zeit).length + " über 150 s" : ""));
    }
  }
}
module.exports = { kampf, steuere };
