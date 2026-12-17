// Zeichnen: stellt einen Zustand in 3/4-Sicht (schräg von oben) auf einem Canvas dar.
const Zeichnen = {
  KACHEL_B: 48,   // Breite einer Kachel in px
  KACHEL_H: 36,   // Höhe der Grundfläche in px
  WAND_H: 24,     // sichtbare Höhe der Vorderseite von Wänden/Hindernissen in px

  // Farben (Schul-Look): Linoleumboden, helle Wände, Holztische
  farben: {
    boden1: "#8fa7a3", boden2: "#98b0ac", fuge: "rgba(0,0,0,0.12)",
    wandOben: "#ece8dc", wandVorn: "#c4bda8", wandKante: "#a39b84",
    tischOben: "#c99a62", tischVorn: "#8f6538", tischKante: "#6e4c2a",
    schatten: "rgba(0,0,0,0.35)",
    koerper: "#3b6fc4", koerperRand: "#24457f", kopf: "#f0c9a0", kopfRand: "#a97b4f",
  },

  // Benötigte Canvas-Größe für einen Raum.
  groesse(raum) {
    return { breite: raum.breite * this.KACHEL_B, hoehe: raum.hoehe * this.KACHEL_H + this.WAND_H };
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
    const sortiert = spieler.slice().sort((a, b) => a.y - b.y);
    let naechster = 0;
    for (let j = 0; j < raum.hoehe; j++) {
      for (let i = 0; i < raum.breite; i++) {
        const zeichen = raum.kacheln[j][i];
        if (zeichen === "#") this.block(ctx, i, j, "wand");
        else if (zeichen === "o") this.block(ctx, i, j, "tisch");
      }
      while (naechster < sortiert.length && Math.floor(sortiert[naechster].y) <= j) {
        this.figur(ctx, sortiert[naechster++]);
      }
    }
    while (naechster < sortiert.length) this.figur(ctx, sortiert[naechster++]); // außerhalb des Raums, zur Sicherheit
  },

  // Bildschirm-Koordinate der Bodenfläche einer Kachel (oben links).
  bildschirm(x, y) {
    return { x: x * this.KACHEL_B, y: y * this.KACHEL_H + this.WAND_H };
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
  block(ctx, i, j, art) {
    const f = this.farben;
    const p = this.bildschirm(i, j);
    const oben = art === "wand" ? f.wandOben : f.tischOben;
    const vorn = art === "wand" ? f.wandVorn : f.tischVorn;
    const kante = art === "wand" ? f.wandKante : f.tischKante;
    const yOben = p.y - this.WAND_H;
    ctx.fillStyle = oben;
    ctx.fillRect(p.x, yOben, this.KACHEL_B, this.KACHEL_H);
    ctx.fillStyle = vorn;
    ctx.fillRect(p.x, yOben + this.KACHEL_H, this.KACHEL_B, this.WAND_H);
    ctx.strokeStyle = kante;
    ctx.lineWidth = 1;
    ctx.strokeRect(p.x + 0.5, yOben + 0.5, this.KACHEL_B - 1, this.KACHEL_H + this.WAND_H - 1);
    ctx.beginPath(); // Kante zwischen Oberseite und Vorderseite
    ctx.moveTo(p.x, yOben + this.KACHEL_H + 0.5);
    ctx.lineTo(p.x + this.KACHEL_B, yOben + this.KACHEL_H + 0.5);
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
    ctx.roundRect(p.x - rx, p.y - 24, rx * 2, 22, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = f.kopf;
    ctx.strokeStyle = f.kopfRand;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 30, rx * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  },
};

if (typeof module !== "undefined") module.exports = Zeichnen;
