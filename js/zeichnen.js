// Zeichnen: stellt einen Zustand in 3/4-Sicht (schräg von oben) auf einem Canvas dar.
const Zeichnen = {
  KACHEL_B: 48,   // Breite einer Kachel in px
  KACHEL_H: 36,   // Höhe der Grundfläche in px
  WAND_H: 24,     // sichtbare Höhe der Vorderseite von Wänden/Hindernissen in px
  SOCKEL_OBEN: 10,  // unterste Randwand: Höhe der Oberseite in px (niedrig, damit die Figur sichtbar bleibt)
  SOCKEL_VORN: 8,   // unterste Randwand: Höhe der Vorderseite in px

  // Maße der Figur in px (vom Fußpunkt aus nach oben)
  KOERPER_OBEN: 24,   // Oberkante des Körpers
  KOERPER_H: 22,      // Höhe des Körpers
  KOERPER_RUND: 6,    // Rundung der Körper-Ecken
  KOPF_MITTE: 30,     // Mitte des Kopfes

  GESCHOSS_HOEHE: 12, // Flughöhe des Geschosses über dem Boden in px

  // Farben (Schul-Look): Linoleumboden, helle Wände, Holztische
  farben: {
    boden1: "#8fa7a3", boden2: "#98b0ac", fuge: "rgba(0,0,0,0.12)",
    wand: { oben: "#ece8dc", vorn: "#c4bda8", kante: "#a39b84" },
    tisch: { oben: "#c99a62", vorn: "#8f6538", kante: "#6e4c2a" },
    schatten: "rgba(0,0,0,0.35)",
    papier: "#f7f4ea", papierRand: "#8a8576",
    koerper: "#3b6fc4", koerperRand: "#24457f", kopf: "#f0c9a0", kopfRand: "#a97b4f",
  },

  // Benötigte Canvas-Größe für einen Raum.
  // Die unterste Reihe ist nur ein niedriger Sockel (siehe `block`), nicht eine volle Kachel hoch.
  groesse(raum) {
    const sockel = this.SOCKEL_OBEN + this.SOCKEL_VORN;
    return { breite: raum.breite * this.KACHEL_B, hoehe: (raum.hoehe - 1) * this.KACHEL_H + this.WAND_H + sockel };
  },

  // Stellt Canvas-Größe passend zum Raum ein; scharf auch auf hochauflösenden Bildschirmen.
  anpassen(leinwand, raum) {
    const g = this.groesse(raum);
    const dpr = window.devicePixelRatio || 1;
    leinwand.width = Math.round(g.breite * dpr);
    leinwand.height = Math.round(g.hoehe * dpr);
    leinwand.style.width = g.breite + "px";
    leinwand.style.height = g.hoehe + "px";
    return dpr;
  },

  // Zeichnet den ganzen Zustand. `dpr` ist der Pixel-Faktor aus `anpassen`.
  zeichne(ctx, zustand, dpr) {
    const { raum, spieler } = zustand;
    const geschosse = zustand.geschosse || [];
    const g = this.groesse(raum);
    ctx.setTransform(dpr || 1, 0, 0, dpr || 1, 0, 0);
    ctx.fillStyle = "#14161c";
    ctx.fillRect(0, 0, g.breite, g.hoehe);

    // 1. Boden aller Kacheln (liegt unter allem anderen)
    for (let j = 0; j < raum.hoehe; j++) {
      for (let i = 0; i < raum.breite; i++) this.boden(ctx, i, j);
    }

    // 2. Zeile für Zeile von oben nach unten: erst Wände/Hindernisse der Zeile,
    //    dann die Figuren, die in dieser Zeile stehen. Weiter unten liegt also vorne.
    const sortiert = spieler
      .map((s) => ({ y: s.y, zeichne: () => this.figur(ctx, s) }))
      .concat(geschosse.map((g) => ({ y: g.y, zeichne: () => this.geschoss(ctx, g) })))
      .sort((a, b) => a.y - b.y);
    let naechster = 0;
    for (let j = 0; j < raum.hoehe; j++) {
      for (let i = 0; i < raum.breite; i++) {
        const zeichen = raum.kacheln[j][i];
        const unterste = j === raum.hoehe - 1;
        if (zeichen === "#") this.block(ctx, i, j, "wand", unterste);
        else if (zeichen === "o") this.block(ctx, i, j, "tisch", false);
      }
      while (naechster < sortiert.length && Math.floor(sortiert[naechster].y) <= j) {
        sortiert[naechster++].zeichne();
      }
    }
    while (naechster < sortiert.length) sortiert[naechster++].zeichne(); // außerhalb des Raums, zur Sicherheit

    // 3. Trefferbereiche des Nahkampfs liegen über allem
    for (const s of spieler) this.schlag(ctx, s);
    this.zeichnePause(ctx, zustand); // in der Pause: Abdunklung und Schrift darüber
  },

  // Bildschirm-Koordinate der Bodenfläche einer Kachel (oben links).
  bildschirm(x, y) {
    return { x: x * this.KACHEL_B, y: y * this.KACHEL_H + this.WAND_H };
  },

  // Umkehrung von `bildschirm`: Punkt auf der Leinwand (px) → Punkt auf dem Boden (Spielkoordinaten).
  spielKoordinaten(px, py) {
    return { x: px / this.KACHEL_B, y: (py - this.WAND_H) / this.KACHEL_H };
  },

  boden(ctx, i, j) {
    const f = this.farben;
    const p = this.bildschirm(i, j);
    ctx.fillStyle = (i + j) % 2 === 0 ? f.boden1 : f.boden2;
    ctx.fillRect(p.x, p.y, this.KACHEL_B, this.KACHEL_H);
    ctx.strokeStyle = f.fuge;
    ctx.lineWidth = 1;
    ctx.strokeRect(p.x + 0.5, p.y + 0.5, this.KACHEL_B - 1, this.KACHEL_H - 1);
  },

  // Quader auf einer Kachel: Oberseite (um WAND_H nach oben versetzt) + Vorderseite.
  // `niedrig` (unterste Randwand): nur ein schmaler Sockel ohne Versatz, sonst verdeckt er die Figur davor.
  block(ctx, i, j, art, niedrig) {
    const f = this.farben[art];
    const p = this.bildschirm(i, j);
    const hoeheOben = niedrig ? this.SOCKEL_OBEN : this.KACHEL_H;
    const hoeheVorn = niedrig ? this.SOCKEL_VORN : this.WAND_H;
    const yOben = niedrig ? p.y : p.y - this.WAND_H;
    ctx.fillStyle = f.oben;
    ctx.fillRect(p.x, yOben, this.KACHEL_B, hoeheOben);
    ctx.fillStyle = f.vorn;
    ctx.fillRect(p.x, yOben + hoeheOben, this.KACHEL_B, hoeheVorn);
    ctx.strokeStyle = f.kante;
    ctx.lineWidth = 1;
    ctx.strokeRect(p.x + 0.5, yOben + 0.5, this.KACHEL_B - 1, hoeheOben + hoeheVorn - 1);
    ctx.beginPath(); // Kante zwischen Oberseite und Vorderseite
    ctx.moveTo(p.x, yOben + hoeheOben + 0.5);
    ctx.lineTo(p.x + this.KACHEL_B, yOben + hoeheOben + 0.5);
    ctx.stroke();
  },

  // Trefferbereich des Nahkampfs: halbtransparenter Kreis (auf dem Boden eine Ellipse), blendet aus.
  schlag(ctx, s) {
    if (!s.schlag) return;
    const k = s.schlag;
    const p = this.bildschirm(k.x, k.y);
    const alpha = 0.25 + 0.45 * (k.ticksRest / Kern.SCHLAG_DAUER);
    ctx.fillStyle = "rgba(255, 240, 160, " + alpha + ")";
    ctx.strokeStyle = "rgba(255, 255, 255, " + Math.min(1, alpha + 0.2) + ")";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, k.radius * this.KACHEL_B, k.radius * this.KACHEL_H, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  },

  // Geschoss: kleine Papierkugel mit Schatten am Boden; sie schwebt ein Stück über dem Boden.
  geschoss(ctx, g) {
    const f = this.farben;
    const p = this.bildschirm(g.x, g.y);
    const r = Math.max(4, g.radius * this.KACHEL_B);
    ctx.fillStyle = f.schatten;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = f.papier;
    ctx.strokeStyle = f.papierRand;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y - this.GESCHOSS_HOEHE, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = f.papierRand; // Knitterfalte
    ctx.beginPath();
    ctx.moveTo(p.x - r * 0.5, p.y - this.GESCHOSS_HOEHE - r * 0.2);
    ctx.lineTo(p.x + r * 0.2, p.y - this.GESCHOSS_HOEHE + r * 0.5);
    ctx.stroke();
  },

  // Figur: Schatten am Boden (Fußpunkt = x/y), Körper und Kopf darüber.
  figur(ctx, s) {
    const f = this.farben;
    const p = this.bildschirm(s.x, s.y);
    const rx = s.radius * this.KACHEL_B;
    const ry = s.radius * this.KACHEL_H;
    ctx.fillStyle = f.schatten;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx * 1.1, ry * 1.1, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = f.koerper;
    ctx.strokeStyle = f.koerperRand;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(p.x - rx, p.y - this.KOERPER_OBEN, rx * 2, this.KOERPER_H, this.KOERPER_RUND);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = f.kopf;
    ctx.strokeStyle = f.kopfRand;
    ctx.beginPath();
    ctx.arc(p.x, p.y - this.KOPF_MITTE, rx * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  },

  // Pause: das Bild halbtransparent abdunkeln und groß „Pause“ mittig schreiben.
  zeichnePause(ctx, zustand) {
    if (zustand.phase !== "pause") return;
    const g = this.groesse(zustand.raum);
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(0, 0, g.breite, g.hoehe);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 48px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Pause", g.breite / 2, g.hoehe / 2);
    ctx.restore();
  },
};
