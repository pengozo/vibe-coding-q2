// Grafik des Dark Mode „Nachsitzen“ (#113): Verfall, Licht, Untote, neue Angriffe, die Schule selbst, Aufwach-Szene. Nur Anzeige; die Regeln stehen in js/dunkel-kern.js.
// Z ist das Objekt Zeichnen. Alles hängt nur am Tickzähler und an der Kennung des Raums, nie am Zufall. Mit „Weniger Bewegung“ flackert und zittert nichts.
const Nacht = (function () {
  const T = 4; // ein Punkt der Dunkelheit ist 4 × 4 groß, passend zur Pixelgrafik
  const ruhig = () => typeof Einstellungen !== "undefined" && Einstellungen.ruhig();
  const auf = (v) => Math.round(v / 2) * 2;
  const streu = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  const aktiv = (z) => !!(z && z.dunkel);
  const bossDa = (z) => (z.gegner || []).find((g) => Kern.GEGNERTYPEN[g.typ].endgegner) || null;
  // Bild mit zwei Bildschirmpunkten je Bildpunkt, linke obere Ecke (x, y); true, wenn es da ist
  function male(ctx, name, x, y, alpha = 1, spiegeln = false) {
    const b = Bilder.holen(name);
    if (!b) return false;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha *= alpha;
    if (spiegeln) { ctx.translate(auf(x) + b.width * 2, auf(y)); ctx.scale(-1, 1); ctx.drawImage(b, 0, 0, b.width * 2, b.height * 2); }
    else ctx.drawImage(b, auf(x), auf(y), b.width * 2, b.height * 2);
    ctx.restore();
    return true;
  }

  // === Plan eines Raums: was wo verfallen ist und wo noch Lampen brennen ===
  let merk = null;
  function plan(Z, z) {
    const k = z.raum.kacheln, id = Bilder.raumKennung(z);
    if (merk && merk.kacheln === k && merk.id === id) return merk;
    const breite = z.raum.breite, hoehe = z.raum.hoehe, anteil = (n, m) => Bilder.hash(id, 113, n, m) / 4294967296;
    const boden = (i, j) => k[j] && k[j][i] && !"#oTXwPWt".includes(k[j][i]);
    const amRand = [], mitte = [];
    for (let j = 1; j < hoehe - 1; j++) for (let i = 1; i < breite - 1; i++) {
      if (!boden(i, j)) continue;
      const tuer = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([a, b]) => "TXt".includes(k[j + b][i + a]));
      if (!tuer && (k[j - 1][i] === "#" || k[j][i - 1] === "#" || k[j][i + 1] === "#")) amRand.push({ i, j });
      mitte.push({ i, j });
    }
    const nimm = (liste, n, salz) => { // n verschiedene Orte, weit auseinander
      const aus = [];
      for (let v = 0; v < n * 6 && aus.length < n && liste.length; v++) { const o = liste[Math.floor(anteil(salz, v) * liste.length)]; if (aus.every((q) => Math.abs(q.i - o.i) + Math.abs(q.j - o.j) > 3)) aus.push(o); }
      return aus;
    };
    const mal = (breite * hoehe) / 240; // große Räume: mehr davon
    const flach = [];
    nimm(mitte, Math.round(4 * mal), 1).forEach((o, n) => flach.push({ ...o, name: "teil-riss-" + (n % 4), mx: 48, my: 34, alpha: 0.75 }));
    nimm(mitte, Math.round(3 * mal), 2).forEach((o, n) => flach.push({ ...o, name: "teil-fliese-" + (n % 3), mx: 17, my: 13, alpha: 1 }));
    nimm(mitte, Math.round(5 * mal), 3).forEach((o, n) => flach.push({ ...o, name: "teil-moos-" + (n % 3), mx: [32, 24, 40][n % 3], my: [20, 15, 22][n % 3], alpha: 0.8 }));
    nimm(mitte, Math.round(2 * mal), 4).forEach((o) => flach.push({ ...o, name: "teil-pfuetze", mx: 36, my: 20, alpha: 0.75 }));
    nimm(mitte, Math.round(3 * mal), 5).forEach((o) => flach.push({ ...o, name: "teil-papier", mx: 24, my: 16, alpha: 0.9 }));
    nimm(amRand, Math.round(4 * mal), 6).forEach((o, n) => flach.push({ ...o, name: ["teil-schutt-0", "teil-schutt-1", "teil-platte", "teil-stuhl"][n % 4], mx: [20, 28, 28, 18][n % 4], my: [13, 17, 20, 16][n % 4], alpha: 0.95 }));
    // Wandteile auf der oberen Wand: Ranken, kaputter Putz, vernagelte Fenster, die Tafel; dazu Spinnweben in den Ecken
    const belegt = new Set(), voll = new Set();
    for (const d of (Z.umg && Z.umg.wand) || []) for (let n = 0; n < (d.eintrag.w || 32) / 32; n++) voll.add(d.i + n);
    for (let i = 0; i < breite; i++) if (k[0][i] !== "#") for (const n of [-1, 0, 1]) belegt.add(i + n);
    const wand = [], platz = (n, salz, frei) => { for (let v = 0; v < 30; v++) { const i = 1 + Math.floor(anteil(salz, v) * (breite - 2 - n)); if (Array.from({ length: n }, (_, q) => i + q).every((q) => k[0][q] === "#" && !belegt.has(q) && !(frei && voll.has(q)))) { for (let q = 0; q < n; q++) belegt.add(i + q); return i; } } return null; };
    const setze = (name, n, salz, dy, dx = 0, frei = true) => { const i = platz(n, salz, frei); if (i !== null) wand.push({ i, name, dx, dy }); };
    setze("teil-tafel", 3, 11, 0, 24);
    setze("teil-fenster", 2, 12, 0, 20);
    setze("teil-ranken-2", 3, 13, -4, 0, false);
    setze("teil-ranken-0", 2, 14, -4, 0, false);
    setze("teil-ranken-1", 2, 15, -4, 16, false);
    setze("teil-putz-0", 2, 16, 4); setze("teil-putz-1", 2, 17, 4, 16);
    if (breite > 24) { setze("teil-ranken-2", 3, 18, -4, 0, false); setze("teil-fenster", 2, 19, 0, 20); }
    // Lampen: ein Raster aus Lichtinseln, manche flackern, manche sind aus
    const lampen = [];
    for (let y = 3; y < hoehe - 1; y += 5) for (let x = 4; x < breite - 2; x += 6) {
      const n = x * 31 + y, art = anteil(21, n);
      if (art > 0.84) continue;
      lampen.push({ x: x + (anteil(22, n) - 0.5) * 2.4, y: y + (anteil(23, n) - 0.5) * 1.6, r: 2.5 + anteil(24, n), flackert: art > 0.5, n });
    }
    return (merk = { kacheln: k, id, flach, wand, lampen });
  }
  // Helligkeit einer Lampe (0 bis 1). Kaputte gehen weich an und aus, höchstens zwei- bis dreimal in der Sekunde.
  function lampe(l, t) {
    if (!l.flackert) return ruhig() ? 1 : 0.95 + 0.05 * Math.sin(t / 40 + l.n);
    if (ruhig()) return 0.7;
    const s = Math.floor(t / 24), a = streu(s, l.n), b = streu(s + 1, l.n), u = Math.min(1, (t % 24) / 8), h = (v) => (v < 0.28 ? 0.12 : v < 0.45 ? 0.55 : 1);
    return h(a) * (1 - u) + h(b) * u;
  }

  // === Boden: grauer Schleier, Risse, Moos, Schutt (unter allen Gefahrenzeichen) ===
  // Das ändert sich im Raum nie: einmal in halber Größe auf eine eigene Leinwand gemalt, danach nur noch ein Bild je Durchgang.
  let belag = null;
  function belagFuer(Z, z, p) {
    const namen = p.flach.map((d) => d.name), da = namen.filter((n) => Bilder.holen(n)).length; // Bilder laden nach: neu malen, sobald mehr da sind
    if (belag && belag.plan === p && belag.da === da) return belag.bild;
    const g = Z.groesse(z.raum), bild = belag ? belag.bild : document.createElement("canvas"), kb = Z.KACHEL_B / 2, kh = Z.KACHEL_H / 2, o = Z.WAND_H / 2, k = z.raum.kacheln;
    bild.width = Math.ceil(g.breite / 2); bild.height = Math.ceil(g.hoehe / 2);
    const c = bild.getContext && bild.getContext("2d");
    if (!c) return null;
    c.beginPath();
    for (let j = 0; j < z.raum.hoehe; j++) for (let i = 0; i < z.raum.breite; i++) if (k[j][i] !== "#") c.rect(i * kb, j * kh + o, kb, kh);
    c.clip();
    c.fillStyle = "rgba(52,58,66,0.5)";
    c.fillRect(0, 0, bild.width, bild.height);
    for (const d of p.flach) { const b = Bilder.holen(d.name); if (b) { c.globalAlpha = d.alpha; c.drawImage(b, Math.round((d.i + 0.5) * kb - d.mx), Math.round((d.j + 0.5) * kh + o - d.my)); } }
    c.globalAlpha = 1;
    c.fillStyle = "rgba(214,226,170,0.09)"; // Lichtflecken der Deckenlampen; ein Pfad für alle, damit sich nichts überlagert
    c.beginPath();
    for (const l of p.lampen) for (let y = -Math.floor(l.r * 0.62 * kh); y < l.r * 0.62 * kh; y++) { const v = y / (l.r * 0.62 * kh), b = Math.round(l.r * 0.62 * kb * Math.sqrt(1 - v * v)); if (b > 0) c.rect(Math.round(l.x * kb) - b, Math.round(l.y * kh + o) + y, 2 * b, 1); }
    c.fill("nonzero");
    belag = { plan: p, da, bild };
    return bild;
  }
  function boden(Z, ctx, z) {
    const b = belagFuer(Z, z, plan(Z, z)), v = Z.versatz;
    if (!b) return;
    const x = Math.max(0, Math.floor(v.x / 2) - 8), y = Math.max(0, Math.floor(v.y / 2) - 8), w = Math.min(b.width - x, 656), h = Math.min(b.height - y, 304); // nur der sichtbare Teil
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(b, x, y, w, h, 2 * x, 2 * y, 2 * w, 2 * h);
    ctx.restore();
  }
  const sichtbar = (Z, x, y, r) => x > Z.versatz.x - r && x < Z.versatz.x + 1280 + r && y > Z.versatz.y - r && y < Z.versatz.y + 576 + r;

  // Wandteile nach der oberen Wand (Zeile 0); im Raum der Schule steht dort ihr Gesicht
  function wandTeile(Z, ctx, z) {
    if (z.dunkel.ende) return;
    for (const d of plan(Z, z).wand) { const p = Z.bildschirm(d.i, 0); male(ctx, d.name, p.x + d.dx, p.y + Z.KACHEL_H - 64 + d.dy); }
    const e = Z.bildschirm(1, 1);
    if (z.raum.kacheln[1][1] !== "#") male(ctx, "teil-web", e.x, e.y - 6, 0.8);
    const r = Z.bildschirm(z.raum.breite - 1, 1);
    if (z.raum.kacheln[1][z.raum.breite - 2] !== "#") male(ctx, "teil-web", r.x - 52, r.y - 6, 0.8, true);
  }

  // === Licht: dämmrig, Löcher um Figuren, Lampen und alles, was gefährlich ist ===
  let dunkelheit = null;
  function licht(Z, ctx, z) {
    const g = Z.groesse(z.raum), v = Z.versatz, t = z.tick || 0, boss = bossDa(z);
    const w = Math.ceil(Math.min(1280, g.breite) / T) + 1, h = Math.ceil(Math.min(576, g.hoehe) / T) + 1; // nur der sichtbare Teil
    if (!dunkelheit) dunkelheit = document.createElement("canvas");
    if (dunkelheit.width !== w || dunkelheit.height !== h) { dunkelheit.width = w; dunkelheit.height = h; }
    const k = dunkelheit.getContext && dunkelheit.getContext("2d");
    if (!k) return;
    // Beim Endgegner ist es heller: seine Angriffe gehen durch den ganzen Raum
    const alpha = (boss || z.dunkel.ende ? 0.4 : 0.74) * (Z.LICHT > 0 ? 1 : 0.6);
    k.globalCompositeOperation = "source-over";
    k.clearRect(0, 0, w, h);
    k.fillStyle = "rgba(8,12,28," + alpha + ")";
    k.fillRect(0, 0, w, h);
    k.globalCompositeOperation = "destination-out";
    // Alle Löcher einer Stufe kommen in einen Pfad: So verschmelzen Lichtinseln, statt sich zu harten Ringen zu überlagern.
    const loecher = [];
    const loch = (x, y, r, stark = 1) => { if (r > 4 && stark > 0.05 && sichtbar(Z, x, y, r)) loecher.push([(x - v.x) / T, (y - v.y) / T, r / T, stark]); };
    const stanzen = () => {
      for (const [teil, a, ab] of [[1.12, 0.2, 0], [1, 0.25, 0], [0.86, 0.33, 0], [0.7, 0.5, 0.6], [0.52, 1, 0.9]]) { // außen bis innen; schwaches Licht (stark) erreicht die inneren Stufen nicht
        k.fillStyle = "rgba(0,0,0," + a + ")";
        k.beginPath();
        for (const [x, y, r, stark] of loecher) if (stark >= ab) { const rx = r * teil, ry = rx * 0.8; k.moveTo(x + rx, y); k.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); }
        k.fill("nonzero");
      }
    };
    const zittern = ruhig() ? 0 : Math.sin(t / 11) * 3;
    for (const l of plan(Z, z).lampen) { const p = Z.bildschirm(l.x, l.y); const h = lampe(l, t); loch(p.x, p.y, l.r * Z.KACHEL_B * (0.55 + 0.45 * h), h > 0.3 ? 0.7 : 0.3); } // eine kaputte Lampe zieht ihr Licht zusammen
    for (const s of z.spieler) if (!s.raus) { const p = Z.bildschirm(s.x, s.y); loch(p.x, p.y - 14, (s.herzen > 0 ? Math.max(2.2, 4.1 - 0.55 * (s.nacht || 0)) : 1.4) * Z.KACHEL_B + zittern); }
    for (const [x, y, r] of Stimmung.lichter(Z, { ...z, spieler: [] })) loch(x, y, r); // Geschosse, Gegenstände, Pfützen, Angreifer: immer zu sehen
    for (const e of z.gegner) {
      const p = Z.bildschirm(e.x, e.y), typ = Kern.GEGNERTYPEN[e.typ];
      if (typ.endgegner) loch(p.x, p.y - 20, 3 * Z.KACHEL_B);
      else loch(p.x, p.y - 22, 0.85 * Z.KACHEL_B, 0.65); // blass, aber jeder ist zu erkennen
      if (e.zusatz && e.zusatz.orte) for (const o of e.zusatz.orte) { const q = Z.bildschirm(o.x, o.y); loch(q.x, q.y - 14, 60); }
    }
    stanzen();
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(dunkelheit, Math.round(v.x), Math.round(v.y), w * T, h * T);
    z.raum.kacheln.forEach((zeile, j) => { for (let i = 0; i < zeile.length; i++) if (zeile[i] === "T") { // Fluchtwegleuchten an den Türen
      const p = Z.bildschirm(i, j), an = ruhig() || streu(i * 7 + j, Math.floor(t / 30)) > 0.12;
      ctx.fillStyle = "#1c1826"; ctx.fillRect(p.x + 18, p.y + 2, 28, 12);
      ctx.fillStyle = an ? "#37d67a" : "#1f5a3a"; ctx.fillRect(p.x + 20, p.y + 4, 24, 8);
    } });
    if (!ruhig()) for (let n = 0; n < 22; n++) { // Staub schwebt durch die Räume
      const x = v.x + (streu(n, 1) * 1400 + t * (0.12 + 0.2 * streu(n, 2))) % 1280, y = v.y + ((streu(n, 3) * 600 + t * (0.05 + 0.1 * streu(n, 4))) % 576);
      ctx.globalAlpha = 0.28 * Math.abs(Math.sin(t / 70 + n));
      ctx.fillStyle = n % 4 ? "#c8d0b8" : "#b6f23c";
      ctx.fillRect(auf(x + 10 * Math.sin(t / 90 + n)), auf(y), 2, 2);
    }
    ctx.restore();
  }

  // === Verfallene Endgegner: jedes Bild bekommt beim Zeichnen einen grauen Schleier, Moos und Rost (einmal gerechnet, dann gemerkt) ===
  let moos = null;
  function moosBild() {
    if (moos) return moos;
    moos = document.createElement("canvas");
    moos.width = moos.height = 128;
    const c = moos.getContext("2d");
    if (!c) return null;
    for (let n = 0; n < 24; n++) {
      const x = streu(n, 1) * 128, y = streu(n, 2) * 128, r = 1.5 + streu(n, 3) * 3.2, rost = n % 3 === 0;
      for (let yy = -Math.ceil(r); yy <= r; yy++) for (let xx = -Math.ceil(r); xx <= r; xx++) {
        if (xx * xx + yy * yy * 1.6 > r * r * (0.6 + 0.6 * streu(xx + n, yy))) continue;
        c.fillStyle = rost ? (yy < 0 ? "rgba(168,92,48,0.75)" : "rgba(104,52,38,0.8)") : yy < 0 ? "rgba(126,162,74,0.9)" : "rgba(64,104,50,0.9)";
        c.fillRect(Math.floor(x + xx), Math.floor(y + yy), 1, 1);
      }
    }
    return moos;
  }
  function verfallen(holen, bauen, name) {
    const b = holen(name);
    if (!b || typeof document === "undefined") return b;
    const f = bauen("nacht|" + name, (c) => {
      c.drawImage(b, 0, 0);
      c.globalCompositeOperation = "source-atop";
      c.fillStyle = "rgba(34,46,48,0.45)";
      c.fillRect(0, 0, b.width, b.height);
      const m = moosBild();
      if (m) for (let x = 0; x < b.width; x += 128) for (let y = 0; y < b.height; y += 128) c.drawImage(m, x, y);
      c.globalCompositeOperation = "source-over";
    }, b.width, b.height, { rand: b.rand || 0, unten: b.unten || 0 });
    return f || b;
  }
  // Führt zeichne() so aus, dass alle Bilder verfallen sind
  function mitVerfall(zeichne) {
    const holen = Bilder.holen, bauen = Bilder.bauen;
    const an = () => {
      Bilder.holen = (n) => verfallen(holen.bind(Bilder), bauen, n);
      Bilder.bauen = (...a) => { Bilder.holen = holen; Bilder.bauen = bauen; try { return bauen(...a); } finally { an(); } };
    };
    an();
    try { zeichne(); } finally { Bilder.holen = holen; Bilder.bauen = bauen; }
  }

  // Bildname eines Gegners im Dark Mode (null: der übliche Weg)
  function gegnerBild(e, typ, t) {
    const name = typ.bild.split("/")[1];
    if (e.typ === "skelett") return e.liegt > 0 ? "skelett-1" : "skelett-0";
    if (e.typ === "lauerer") return e.phase === "zielen" || e.phase === "stuermen" ? "lauerer-1" : "lauerer-0";
    if (e.typ === "schatten") return "schatten-" + (e.nr === undefined ? (e.id || 0) % 3 : e.nr);
    if (e.typ === "pilz") return "pilz-" + ((e.takt || 99) < 24 || (typ.abklingzeit - (e.takt || 0)) < 20 ? 1 : Math.floor(t / 40 + (e.id || 0)) % 6 === 0 ? 1 : 0);
    return e.untot && !typ.endgegner && Bilder.holen("untot-" + name) ? "untot-" + name : null;
  }
  // Am Boden: Ring, der zeigt, wann er wieder aufsteht. Ein Treffer in dieser Zeit besiegt ihn.
  function liegtRing(Z, ctx, e) {
    const p = Z.bildschirm(e.x, e.y), rest = e.liegt / Kern.DUNKEL.WERTE.liegt, bald = rest < 0.3;
    ctx.save();
    ctx.fillStyle = bald && Math.floor(e.liegt / 5) % 2 && !ruhig() ? "#ff5a4a" : "#b6f23c";
    ctx.globalAlpha = 0.8;
    Z.pixelRing(ctx, p.x, p.y, 20 + 18 * rest, 14 + 14 * rest);
    ctx.fill();
    ctx.restore();
  }
  // Verzerrung beim Liegen und Aufstehen: [Breite, Höhe], um den Fußpunkt
  function haltung(e) {
    if (e.liegt > 0) { const zuckt = e.liegt < 45 && !ruhig() ? 0.04 * Math.sin(e.liegt * 1.4) : 0; return e.typ === "skelett" ? [1 + zuckt, 1] : [1.15, 0.45 + zuckt]; }
    if (e.aufstand > 0) { const u = Math.min(1, e.aufstand / 22); return [1.15 - 0.15 * u, 0.45 + 0.55 * u]; }
    return null;
  }

  // === Pfützen und Geschosse ===
  const FARBE = { // [Vorlauf Fläche, Rand, aktiv Fläche, Kern]
    sporen: ["rgba(190,120,220,0.14)", "#d9a2f0", "rgba(150,84,186,0.5)", "rgba(182,242,60,0.7)"],
    schimmel: ["rgba(150,190,70,0.14)", "#cfe07a", "rgba(92,122,48,0.6)", "rgba(182,214,92,0.65)"],
    nullstelle: ["rgba(40,20,60,0.3)", "#ff7ab0", "rgba(14,6,26,0.92)", "rgba(122,63,134,0.8)"],
    lampe: ["rgba(20,14,30,0.4)", "#ffdc5a", "rgba(255,240,150,0.75)", "rgba(255,255,255,0.9)"],
  };
  function pfuetze(Z, ctx, pf) {
    const f = FARBE[pf.art];
    if (!f) return false;
    const p = Z.bildschirm(pf.x, pf.y), rx = pf.radius * Z.KACHEL_B, ry = pf.radius * Z.KACHEL_H, t = Z.jetzt;
    ctx.save();
    if (pf.vor > 0) {
      const u = Math.max(0, 1 - pf.vor / 60);
      ctx.fillStyle = f[0]; Z.pixelOval(ctx, p.x, p.y, rx, ry); ctx.fill();
      ctx.fillStyle = f[0]; Z.pixelOval(ctx, p.x, p.y, rx * u, ry * u); ctx.fill();
      ctx.fillStyle = Math.floor(pf.vor / 5) % 2 ? f[1] : "#fff8d8"; Z.pixelRing(ctx, p.x, p.y, rx, ry); ctx.fill();
      if (pf.art === "nullstelle") { ctx.font = Rahmen.schrift(20); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = f[1]; ctx.fillText("0", p.x, p.y); }
    } else {
      const blass = pf.rest < 40 ? 0.35 + 0.65 * (pf.rest / 40) : 1;
      ctx.globalAlpha = blass;
      ctx.fillStyle = f[2]; Z.pixelOval(ctx, p.x, p.y, rx, ry); ctx.fill();
      if (pf.art === "nullstelle") {
        ctx.fillStyle = f[3]; Z.pixelRing(ctx, p.x, p.y, rx, ry); ctx.fill();
        const w = ruhig() ? 0.5 : (t % 40) / 40; ctx.fillStyle = "rgba(200,120,220,0.6)"; Z.pixelRing(ctx, p.x, p.y, rx * (1 - w), ry * (1 - w)); ctx.fill();
      } else if (pf.art === "lampe") {
        const u = pf.rest / Kern.GEGNERTYPEN.schule.lampeDauer;
        ctx.fillStyle = f[3]; Z.pixelOval(ctx, p.x, p.y, rx * u, ry * u); ctx.fill();
        for (let n = 0; n < 12; n++) { const a = n * 0.55, d = (1 - u) * 1.2 + 0.2; ctx.fillStyle = n % 2 ? "#ffffff" : "#b9e6ef"; ctx.fillRect(auf(p.x + Math.cos(a) * rx * d), auf(p.y - 10 * u + Math.sin(a) * ry * d), 4, 4); }
      } else for (let n = 0; n < 9; n++) { // Sporen steigen auf, Schimmel wächst in Punkten
        const a = n * 2.4 + pf.x, d = 0.25 + 0.65 * streu(n, 3), hoch = pf.art === "sporen" && !ruhig() ? (t * 0.4 + n * 7) % 24 : 0;
        ctx.fillStyle = f[3]; const gr = 4 + 2 * (n % 3); ctx.fillRect(auf(p.x + Math.cos(a) * rx * d), auf(p.y + Math.sin(a) * ry * d - hoch), gr, gr);
      }
    }
    ctx.restore();
    return true;
  }
  // Fallende Lampen hängen über allem (nach den Figuren)
  function fallendes(Z, ctx, z) {
    for (const pf of z.pfuetzen || []) {
      if (pf.art === "lampe" && pf.vor > 0 && pf.vor < 34) { const p = Z.bildschirm(pf.x, pf.y), u = pf.vor / 34; male(ctx, "teil-lampe", p.x - 56, p.y - 50 - 330 * u * u); }
      if (pf.art === "schimmel" && pf.vor > 0 && pf.vor < 40) { const p = Z.bildschirm(pf.x, pf.y), u = pf.vor / 40; ctx.fillStyle = "#4a5a2a"; ctx.fillRect(auf(p.x) - 8, auf(p.y - 300 * u) - 8, 16, 16); ctx.fillStyle = "#a8b84a"; ctx.fillRect(auf(p.x) - 6, auf(p.y - 300 * u) - 6, 12, 10); } // fauler Ball
    }
    for (const e of z.gegner || []) { // neue Angriffe der Endgegner: Echo und Sekunden stehen schon in der Luft
      const a = e.zusatz;
      if (!a || !(a.vor > 0) || !a.orte) continue;
      const Zs = Kern.DUNKEL.ZUSATZ[e.typ], u = 1 - a.vor / Zs.vor, blinkt = a.vor < 16 && Math.floor(a.vor / 4) % 2;
      for (const o of a.orte) {
        const p = Z.bildschirm(o.x, o.y), b = Bilder.holen(Zs.art === "echo" ? "geschoss-echo" : "geschoss-sekunde");
        ctx.save();
        ctx.globalAlpha = 0.35 + 0.65 * u;
        ctx.fillStyle = blinkt ? "#ff5a4a" : "#b6f23c"; Z.pixelRing(ctx, p.x, p.y - Z.GESCHOSS_HOEHE, 30 - 12 * u, 30 - 12 * u); ctx.fill();
        if (b) ctx.drawImage(b, auf(p.x) - b.width, auf(p.y - Z.GESCHOSS_HOEHE) - b.height, b.width * 2, b.height * 2);
        ctx.restore();
      }
    }
  }
  function geschoss(Z, ctx, g) {
    if (!["knochen", "echo", "sekunde", "papier"].includes(g.muster)) return false;
    const b = Bilder.holen("geschoss-" + g.muster), p = Z.bildschirm(g.x, g.y), x = Math.round(p.x), y = Math.round(p.y - Z.GESCHOSS_HOEHE);
    ctx.save();
    ctx.translate(x, y);
    if (!b) { ctx.fillStyle = "#e6dcc0"; ctx.fillRect(-10, -10, 20, 20); }
    else {
      ctx.imageSmoothingEnabled = false;
      if (g.muster === "knochen") ctx.rotate(Math.floor(Z.jetzt / 5 + g.x * 3) * (Math.PI / 4));
      if (g.muster === "papier") ctx.translate(Math.round(Math.sin(Z.jetzt / 9 + g.x) * 2), 0);
      ctx.drawImage(b, -b.width, -b.height, b.width * 2, b.height * 2);
    }
    ctx.restore();
    return true;
  }

  // === Die Schule selbst ===
  // Das Gesicht liegt über den drei Reihen Wand; Augen und Zähne bewegen sich. Ist sie besiegt, sind die Augen aus und das Maul steht offen.
  const AUGEN = [[148, 84, 204, 48], [930, 84, 204, 48]];
  function gesicht(Z, ctx, z) {
    const e = (z.gegner || []).find((g) => g.typ === "schule"), t = z.tick || 0, o = Z.bildschirm(0, 0), oy = o.y - 16;
    if (!male(ctx, "schule-gesicht", 0, oy)) return;
    const a = e && e.angriff, offen = !e ? 1 : a && ["zunge", "papier"].includes(a.art) ? (a.vor > 0 ? Math.min(1, 0.3 + 0.7 * (1 - a.vor / 46)) : 1) : e.schutz > 0 ? 0 : 0.35 + (ruhig() ? 0 : 0.12 * Math.sin(t / 26));
    const wackelt = e && e.blinken > 0 && !ruhig() ? (Math.floor(t / 2) % 2 ? 2 : -2) : 0;
    ctx.save();
    ctx.beginPath(); ctx.rect(384, oy, 512, 236); ctx.clip();
    male(ctx, "schule-zaehne-oben", 384 + wackelt, oy + 14 - 34 * offen);
    male(ctx, "schule-zaehne-unten", 384 - wackelt, oy - 26 + 44 * offen);
    ctx.restore();
    // Das Schild sitzt vor den oberen Zähnen
    const b = Bilder.holen("schule-gesicht");
    if (b) ctx.drawImage(b, 236, 0, 170, 23, 472, oy, 340, 46);
    AUGEN.forEach(([x, y, w, h], n) => {
      const zu = !e ? 1 : e.schutz > 0 ? 0.55 : !ruhig() && (t + n * 4) % 260 < 10 ? 1 : 0; // blinzelt; verletzt kneift sie die Augen zu
      if (zu > 0) { ctx.fillStyle = "#1d1524"; ctx.fillRect(x, oy + y, w, auf(h * zu)); ctx.fillStyle = "#3c2836"; ctx.fillRect(x, oy + y + auf(h * zu) - 4, w, 4); }
      if (e && Z.LICHT > 0 && zu < 1) Z.lichtschein(ctx, e.phase === "rasend" ? "255,110,60" : "182,242,60", x + w / 2, oy + y + h / 2, 150, 0.9);
      if (e && e.phase === "rasend") { ctx.fillStyle = "rgba(255,60,40,0.35)"; ctx.fillRect(x, oy + y + auf(h * zu), w, h - auf(h * zu)); }
    });
    if (!e) { // der Weg nach draußen
      ctx.fillStyle = "rgba(255,240,190,0.85)"; Z.pixelOval(ctx, 9.5 * 64, oy + 150, 58, 60); ctx.fill();
      ctx.fillStyle = "#fffbea"; Z.pixelOval(ctx, 9.5 * 64, oy + 156, 36, 44); ctx.fill();
      Rahmen.text(ctx, "RAUS HIER!", 9.5 * 64, oy + 258, 20, { farbe: "#ffeb7b", rand: "#241c32" });
    }
  }
  // Dornenranken an beiden Seitenwänden, über den Wänden aller Reihen
  function ranken(Z, ctx) { const oy = Z.bildschirm(0, 0).y - 16; for (const seite of [0, 1]) male(ctx, "schule-ranke", seite ? 1200 : 0, oy, 1, !!seite); }
  // Was die Schule angreift, liegt auf dem Boden (Ankündigung) bzw. darüber (Zunge, Wände)
  function schuleBoden(Z, ctx, e) {
    const a = e.angriff, typ = Kern.GEGNERTYPEN.schule, o = Z.bildschirm(e.x, e.y);
    if (e.ruf) for (const q of e.ruf.orte) { // hier kommt gleich jemand aus der Wand
      const p = Z.bildschirm(q.x, q.y), u = 1 - e.ruf.ticks / typ.rufVorlauf;
      ctx.save();
      ctx.fillStyle = "rgba(122,208,74,0.25)"; Z.pixelOval(ctx, p.x, p.y, 34 * u, 26 * u); ctx.fill();
      ctx.fillStyle = Math.floor(e.ruf.ticks / 6) % 2 ? "#ffdc5a" : "#b6f23c"; Z.pixelRing(ctx, p.x, p.y, 34, 26); ctx.fill();
      ctx.restore();
      const b = Bilder.holen(q.typ === "schatten" ? "schatten-0" : "lauerer-0");
      if (b) male(ctx, q.typ === "schatten" ? "schatten-0" : "lauerer-0", p.x - b.width, p.y + 12 - b.height * 2, 0.15 + 0.5 * u);
    }
    if (!a || !(a.vor > 0)) return;
    const blinkt = Math.floor(a.vor / 5) % 2;
    ctx.save();
    if (a.art === "zunge") for (const u of a.zungen) {
      const l = typ.zungeLaenge + 0.4, ziel = { x: o.x + u.ux * l * Z.KACHEL_B, y: o.y + u.uy * l * Z.KACHEL_H }, start = { x: o.x + u.ux * Z.KACHEL_B, y: o.y + u.uy * Z.KACHEL_H };
      ctx.fillStyle = "rgba(255,70,90,0.22)"; Z.pixelBalken(ctx, start, ziel, typ.zungeRadius * 2 * 56); ctx.fill(); Z.schraffiere(ctx);
      ctx.fillStyle = blinkt ? "#ff465a" : "#ffdc5a"; Z.pixelBalken(ctx, start, ziel, 6, [16, 12], Z.jetzt * 3); ctx.fill();
    }
    if (a.art === "waende") {
      const h = 576 - Z.bildschirm(0, 3).y, b = (typ.randBreite - 1) * Z.KACHEL_B;
      for (const x of [Z.KACHEL_B, 1280 - Z.KACHEL_B - b]) {
        ctx.beginPath(); ctx.rect(x, Z.bildschirm(0, 3).y, b, h - 48); ctx.fillStyle = blinkt ? "rgba(255,70,90,0.35)" : "rgba(255,220,90,0.25)"; ctx.fill(); Z.schraffiere(ctx);
        ctx.fillStyle = "#ffdc5a"; for (let y = Z.bildschirm(0, 3).y; y < 520; y += 28) ctx.fillRect(x === Z.KACHEL_B ? x + b - 6 : x, y, 6, 16);
      }
    }
    if (a.art === "papier") { // hier oben kommt gleich das Papier, die Lücke bleibt frei
      const y = Z.bildschirm(0, 3).y + 10, luecke = typ.phasen[e.phase].luecke / 2;
      for (let x = 1.4; x < 18.8; x += 0.86) if (Math.abs(x - a.luecke) >= luecke) { ctx.fillStyle = blinkt ? "#ff465a" : "#ffdc5a"; ctx.fillRect(auf(x * 64) - 6, y, 12, 6); }
      ctx.fillStyle = "#88dfae"; ctx.fillRect(auf((a.luecke - luecke) * 64) + 8, y, auf(luecke * 128) - 16, 6);
    }
    ctx.restore();
  }
  function schule(Z, ctx, e) {
    const a = e.angriff, typ = Kern.GEGNERTYPEN.schule, o = Z.bildschirm(e.x, e.y);
    if (!a || a.vor > 0) return;
    if (a.art === "zunge") {
      const b = Bilder.holen("schule-zunge"), D = typ.zungeDauer, seit = D - a.rest, u = Math.min(1, (seit + 1) / 5, (a.rest + 2) / 6);
      if (b) for (const r of a.zungen) {
        const dx = r.ux * Z.KACHEL_B, dy = r.uy * Z.KACHEL_H, l = Math.hypot(dx, dy) * (typ.zungeLaenge + 0.5) * u, winkel = Math.atan2(dy, dx) - Math.PI / 2;
        ctx.save();
        ctx.translate(o.x, o.y - 8);
        ctx.rotate(winkel);
        ctx.imageSmoothingEnabled = false;
        const sicht = Math.min(b.height, l / 2); // die Spitze ist unten im Bild: sie schiebt sich heraus
        ctx.drawImage(b, 0, b.height - sicht, b.width, sicht, -36, 0, 72, l);
        ctx.restore();
      }
    }
    if (a.art === "waende") {
      const D = typ.randDauer, u = Math.min(1, (D - a.rest + 1) / 8, (a.rest + 1) / 12), b = Bilder.holen("lauerer-1"), breit = (typ.randBreite - 1) * Z.KACHEL_B;
      if (b) for (let j = 3; j < 11; j++) for (const seite of [0, 1]) {
        const biss = ruhig() ? 0 : 5 * Math.sin(Z.jetzt / 7 + j * 1.3 + seite), x = seite ? 1280 - Z.KACHEL_B - breit * u - biss : Z.KACHEL_B - 80 + breit * u + biss - 10, y = Z.bildschirm(0, j).y - 22;
        ctx.save();
        ctx.beginPath(); ctx.rect(Z.KACHEL_B, 0, 1280 - 2 * Z.KACHEL_B, 576); ctx.clip();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(b, auf(x), auf(y), 80, 72);
        ctx.restore();
      }
    }
  }

  // === Aufwachen im verlassenen Klassenraum ===
  const SATZ = [ // [ab, bis (Anteil der Szene), Text, Größe, Farbe]
    [0.03, 0.2, "Endlich Schulschluss \u2026", 40, "#ffeb7b"],
    [0.22, 0.36, "\u2026 oder?", 40, "#e6dcc0"],
    [0.46, 0.64, "Die Uhr steht. Die Türen sind zu.", 30, "#cfe07a"],
    [0.66, 0.99, "Nachsitzen", 60, "#b6f23c"],
  ];
  function szene(Z, ctx, z) {
    const s = z.szene;
    if (!s) return false;
    const g = Z.groesse(z.raum), u = 1 - s.rest / s.dauer, kurz = z.dunkel && z.dunkel.versuch > 1, b = Bilder.holen("nacht-klasse"), t = z.tick || 0;
    const lid = kurz ? Math.min(1, u * 4) : u < 0.38 ? 0 : u < 0.44 ? (u - 0.38) / 0.06 * 0.4 : u < 0.48 ? 0.4 * (1 - (u - 0.44) / 0.04) : Math.min(1, (u - 0.48) / 0.08); // blinzelt einmal, dann offen
    ctx.save();
    ctx.fillStyle = "#07060c"; ctx.fillRect(0, 0, g.breite, g.hoehe);
    if (b && lid > 0) {
      ctx.imageSmoothingEnabled = false;
      const m = Math.max(g.breite / b.width, g.hoehe / b.height), zoom = ruhig() ? 1 : 1.04 - 0.04 * u, w = b.width * m * zoom, h = b.height * m * zoom;
      ctx.drawImage(b, (g.breite - w) / 2, (g.hoehe - h) * 0.2, w, h);
      const lampen = ruhig() ? 1 : lampe({ flackert: true, n: 3 }, t);
      ctx.fillStyle = "rgba(6,8,20," + (0.3 + 0.25 * (1 - lampen)).toFixed(2) + ")"; ctx.fillRect(0, 0, g.breite, g.hoehe);
      const tafel = Bilder.holen("teil-tafel");
      if (tafel) ctx.drawImage(tafel, g.breite / 2 - 216, 80, 432, 192);
      z.spieler.forEach((f, k) => { // die Figuren sitzen noch da
        if (f.raus) return;
        const bild = Bilder.holen("spieler-" + (f.aussehen || k + 1)), x = g.breite / 2 + (k - (z.spieler.length - 1) / 2) * 150 - 64;
        if (bild) { ctx.fillStyle = "rgba(0,0,0,0.4)"; ctx.fillRect(x + 28, 472, 72, 10); ctx.drawImage(bild, x, 352, 128, 128); }
      });
      const zu = (1 - lid) * g.hoehe / 2; // Augenlider in Stufen
      ctx.fillStyle = "#07060c";
      for (let k = 0; k < 16; k++) { const x = k * 80, rund = Math.abs(k - 7.5) / 7.5, y = auf(zu + rund * rund * 90 * (1 - lid * 0.6)); ctx.fillRect(x, 0, 80, y); ctx.fillRect(x, g.hoehe - y, 80, y); }
    }
    const saetze = kurz ? [[0.05, 0.98, "Letzter Versuch", 60, "#ff8a78"]] : SATZ;
    for (const [ab, bis, text, px, farbe] of saetze) {
      if (u < ab || u > bis) continue;
      ctx.globalAlpha = Math.min(1, (u - ab) / 0.04, (bis - u) / 0.03 + 0.05);
      Rahmen.text(ctx, text, g.breite / 2, px === 60 ? 310 : g.hoehe / 2, px, { farbe, rand: "#07060c" });
    }
    ctx.globalAlpha = 0.8;
    if (s.dauer - s.rest > Kern.DUNKEL.WERTE.szeneMin) Rahmen.text(ctx, document.body.classList.contains("touch") ? "Tippen: weiter" : "Enter: weiter", g.breite - 20, g.hoehe - 20, 20, { rechts: true, farbe: "#8b8a94" });
    ctx.restore();
    return true;
  }

  const ZEILE = { schulglocke: "Sie läutet, obwohl niemand mehr kommt", ballmaschine: "Der Schimmel spielt jetzt mit", turmuhr: "Sie ist vor Jahren stehen geblieben", funktionator: "Verrechnet sich. Immer wieder.", schule: "Niemand geht vor dem Gong" };
  const portraet = (e) => (e.typ === "schule" ? "portraet-schule" : e.untot ? "portraet-dunkel-" + e.typ : "portraet-" + e.typ);
  return { aktiv, plan, lampe, boden, wandTeile, licht, mitVerfall, gegnerBild, liegtRing, haltung, pfuetze, fallendes, geschoss, gesicht, ranken, schuleBoden, schule, szene, ZEILE, portraet };
})();
if (typeof module !== "undefined") module.exports = Nacht;
