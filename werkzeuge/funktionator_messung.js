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

// Alle Kurven, die der laufende Angriff ab jetzt noch überstreicht (#117: er kann wandern oder sich drehen)
const wegKurven = (raum, a) => Kern.funktionLagen(raum, a).flatMap((l) => [l.f, l.f2].filter(Boolean).flatMap((f) => Kern.funktionKurven(f, raum, l.winkel)));
function sicher(g, raum, p, kurven) {
  const a = g.angriff;
  if (a && a.f && !a.selbst && (a.stufe === "warnen" || a.stufe === "laser")) {
    if (kurvenAbstand(p, kurven || wegKurven(raum, a)) <= F.laserBreite + R + 0.08) return false;
    if (a.flaeche && (a.stufe === "warnen" || a.knall > 0) && Kern.flaecheAbstand(a.f, raum, a.winkel || 0, p, R + 0.08) < R + 0.08) return false;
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

// Wo ist ein Geschoss in t Ticks? (Ziffern der Hände fliegen auf einem Graphen)
function ortIn(q, t) {
  if (!q.kurve) return { x: q.x + q.vx * t, y: q.y + q.vy * t };
  const k = q.kurve, u = k.u + k.tempo * t, v = Kern.funktionWert(k.f, u);
  return { x: k.x + u * k.c - v * k.s, y: k.y + u * k.s + v * k.c };
}
const RICHTUNGEN = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
// Die Eingaben aller Figuren für diesen Tick (auch für werkzeuge/bossrush_messen.js). merk: Gedächtnis des Bots zwischen den Ticks ({} am Anfang des Kampfs).
// Ziel: bei jeder Warnung (nach `reaktion` Ticks) die nächste sichere Kachel; beim Einsetzen die richtige Zahl (langsame Bots, reaktion über 15, raten); alle 4 Ticks wählt er von neun
// Richtungen die, die in den nächsten 36 Ticks keiner Ziffer, keinem Helfer und keinem brennenden Laser zu nahe kommt und dem Ziel am nächsten liegt.
function steuere(z, merk, reaktion) {
  const g = z.gegner.find((h) => h.typ === "funktionator");
  if (!merk.frei) Object.assign(merk, { frei: freiIn(z.raum.kacheln), ziele: z.spieler.map(() => null), warten: z.spieler.map(() => 0), schluessel: null, wege: z.spieler.map(() => [0, 0]), ruhig: z.spieler.map(() => false), knapp: z.spieler.map(() => false), rollen: z.spieler.map(() => 0), t: 0 });
  const { frei, ziele, warten } = merk, a = g.angriff;
  merk.t++;
  const neu = a && (a.stufe === "warnen" || a.stufe === "wahl") ? a.nr + a.stufe + ":" + (a.stufe === "wahl" ? "" : Kern.funktionText(a.f) + (a.f2 ? Kern.funktionText(a.f2) : "")) : null;
  if (neu && neu !== merk.schluessel) { merk.schluessel = neu; warten.fill(reaktion); ziele.fill(null); }
  const kern = z.gegner.find((h) => h.typ === "leuchtkern");
  let kurven = null, brennt = null;
  const alleKurven = () => (kurven = kurven || (a && a.f && a.stufe !== "wahl" && !a.selbst ? wegKurven(z.raum, a) : []));
  return z.spieler.map((s, k) => {
    if (s.herzen <= 0) return {};
    if (warten[k] > 0 && --warten[k] === 0 || (!ziele[k] && neu && warten[k] === 0)) {
      if (a.stufe === "wahl") ziele[k] = reaktion <= 15 ? a.karten.find((q) => q.richtig) : a.karten[(a.nr + k) % 3];
      else {
        const kand = frei.filter((p) => sicher(g, z.raum, p, alleKurven()) && strecke(g, s, p) > T.radius + R && (g.ringWinkel === undefined || strecke(g, s, p) > KREIS));
        ziele[k] = kand.sort((p, q) => Math.hypot(p.x - s.x, p.y - s.y) - Math.hypot(q.x - s.x, q.y - s.y))[0] || null;
      }
    }
    let ziel = ziele[k];
    const nah = z.gegner.filter((h) => (h.typ === "plus" || h.typ === "geteilt") && Math.hypot(h.x - s.x, h.y - s.y) < 2.6);
    if (a && (a.stufe === "pause" || a.stufe === "muede")) { // ruhig: Abstand zum Boss halten und Helfern ausweichen
      let best = null;
      for (const p of frei) {
        if (!sicher({ ...g, angriff: null }, z.raum, p) || Math.hypot(p.x - s.x, p.y - s.y) > 2.5) continue;
        const wert = Math.abs(Math.hypot(p.x - g.x, p.y - g.y) - (s.wurfart === "wasserspritze" || s.wurfart === "knetmine" ? 2.2 : 5)) - nah.reduce((n, h) => n + Math.min(3, Math.hypot(p.x - h.x, p.y - h.y)), 0);
        if (!best || wert < best.wert) best = { wert, p };
      }
      ziel = best && best.p;
    }
    if (merk.t % 4 === k % 4) { // Richtung neu wählen
      const schuesse = z.geschosse.filter((q) => q.von === "gegner" && Math.hypot(q.x - s.x, q.y - s.y) < 5.5);
      if (a && a.stufe === "laser" && !a.selbst && !brennt) brennt = [a.f, a.f2].filter(Boolean).flatMap((f) => Kern.funktionKurven(f, z.raum, a.winkel || 0));
      const alt = Math.min(reaktion, 12); // so alt ist sein Bild der Ziffern: er sieht sie erst nach der Reaktionszeit richtig
      let best = null;
      for (const [rx, ry] of RICHTUNGEN) {
        const l = Math.hypot(rx, ry) || 1, vx = (rx / l) * s.tempo, vy = (ry / l) * s.tempo;
        let gefahr = 0, x = s.x, y = s.y;
        for (let t = 4; t <= 36; t += 4) {
          x = Math.max(1.3, Math.min(z.raum.breite - 1.3, s.x + vx * t)); y = Math.max(1.3, Math.min(z.raum.hoehe - 1.3, s.y + vy * t));
          for (const q of schuesse) { const o = ortIn(q, t); if (Math.hypot(o.x - x, o.y - y) < q.radius + R + 0.12 - alt * 0.012) gefahr += 60 - t; }
          for (const h of nah) if (Math.hypot(h.x - x, h.y - y) < 0.95) gefahr += 50 - t;
          if (brennt && t <= 20 && kurvenAbstand({ x, y }, brennt) < F.laserBreite + R + 0.05) gefahr += 80 - t;
          if (Math.hypot(g.x - x, g.y - y) < (g.ringWinkel === undefined || g.ringLeer > 40 ? T.radius + R + 0.2 : KREIS + 0.1)) gefahr += 60 - t;
        }
        const wert = gefahr * 0.2 + (ziel ? Math.hypot(ziel.x - (s.x + vx * 8), ziel.y - (s.y + vy * 8)) : 0);
        if (!best || wert < best.wert - 1e-9) best = { wert, r: [rx, ry] };
        if (rx === 0 && ry === 0) merk.ruhig[k] = gefahr === 0; // stehen bleiben ist ungefährlich
      }
      merk.wege[k] = reaktion > 15 && (merk.t * 7919 + k * 31) % 100 < 15 ? RICHTUNGEN[(merk.t * 31 + k) % 9] : best.r; // langsame Bots machen Fehler (15 %, wie der Anfänger in boss_messen.js)
    }
    const helfer = z.gegner.filter((h) => h.typ === "plus" || h.typ === "geteilt").sort((p, q) => Math.hypot(p.x - s.x, p.y - s.y) - Math.hypot(q.x - s.x, q.y - s.y))[0];
    const wurf = kern ? kern : helfer && Math.hypot(helfer.x - s.x, helfer.y - s.y) < 4 ? helfer : g;
    // Rolle: eine Ziffer träfe ihn in den nächsten 7 Ticks (langsame Bots rollen nur bei jeder zweiten)
    const knapp = z.geschosse.some((q) => q.von === "gegner" && [2, 5, 7].some((t) => { const o = ortIn(q, t), [wx, wy] = merk.wege[k], l = Math.hypot(wx, wy) || 1; return Math.hypot(o.x - s.x - (wx / l) * s.tempo * t, o.y - s.y - (wy / l) * s.tempo * t) < q.radius + R; }));
    if (knapp && !merk.knapp[k]) merk.rollen[k]++;
    merk.knapp[k] = knapp;
    const rolle = knapp && (reaktion <= 15 || merk.rollen[k] % 2 === 0);
    let [rx, ry] = merk.wege[k];
    if (ziel && merk.ruhig[k] && Math.hypot(ziel.x - s.x, ziel.y - s.y) < 0.9) { const zu = (d) => (d > 0.05 ? 1 : d < -0.05 ? -1 : 0); rx = zu(ziel.x - s.x); ry = zu(ziel.y - s.y); } // die letzten Schritte genau auf die Kachelmitte
    return { rechts: rx > 0, links: rx < 0, unten: ry > 0, oben: ry < 0, ...(rolle ? { rolle: true } : {}), werfen: true, ziel: { x: wurf.x, y: wurf.y }, schlagen: Math.hypot(wurf.x - s.x, wurf.y - s.y) < 1.4 };
  });
}

// raum: Kacheln des Bossraums (Standard: der Testraum); ohne Startfeld 'S' stehen die Figuren unten in der Mitte.
function kampf(seed, anzahl, name, reaktion, raum = RAUM, herzen = 6) {
  const schule = Kern.SCHULEN.length - 1;
  if (!raum.some((zeile) => zeile.includes("S"))) raum = raum.map((zeile, j) => (j === raum.length - 3 ? zeile.slice(0, 9) + "S" + zeile.slice(10) : zeile));
  let z = Kern.neuesSpiel(seed, { phase: "spiel", raum, spielerAnzahl: anzahl, schule, ebene: 0 }); // 1 bis 4 Figuren (#95): Leben des Bosses wie im Spiel
  const spieler = z.spieler.map((s) => ({ ...s, ...profil(name), herzen, herzenMax: herzen }));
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
module.exports = { kampf, steuere, wegKurven };
