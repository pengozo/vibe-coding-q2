// Oberfläche im Pixel-Stil (#110): Schrift, Rahmen, Tafel, Papier, Knöpfe, Balken und Stempel. Nur Anzeige, kennt den Spielzustand nicht.
// Alles sitzt auf einem Raster von 2 Bildschirmpunkten, passend zur Pixelgrafik des Spiels.
const Rahmen = (function () {
  const F = { rand: "#241c32", holz: "#b75e2c", holzHell: "#ed9630", holzDunkel: "#784024", tafel: "#14403f", tafelHell: "#1c5350", feld: "#1b2233", feldHell: "#34425c", gold: "#ffca43", creme: "#fff0c1", kreide: "#dcefe4", grau: "#a9bdbb",
              papier: "#fff6dc", papierDunkel: "#e6d3a6", tinte: "#3b2f45", braun: "#8a6a4a", rot: "#e64b42", gruen: "#41b99a" };
  const schrift = (px) => (typeof Schrift !== "undefined" ? Schrift.px(px) : "bold " + px + "px sans-serif");

  // Text in der Pixel-Schrift. o: { farbe, rand (Farbe des Schattens), links/rechts, breite (höchstens so breit, sonst kleiner) }
  function text(ctx, t, x, y, px, o = {}) {
    ctx.save();
    ctx.textAlign = o.links ? "left" : o.rechts ? "right" : "center";
    ctx.textBaseline = "middle";
    ctx.font = schrift(px);
    while (o.breite && px > 14 && ctx.measureText(t).width > o.breite) ctx.font = schrift((px -= 2));
    const s = Math.max(2, Math.round(px / 10));
    if (o.rand) { ctx.fillStyle = o.rand; ctx.fillText(t, x, y + s); ctx.fillText(t, x + s, y + s); }
    ctx.fillStyle = o.farbe || "#ffffff";
    ctx.fillText(t, x, y);
    ctx.restore();
  }
  // Rechteck mit abgestuften Ecken (stufe = Größe der Stufe)
  function eckig(ctx, x, y, b, h, farbe, stufe = 2) {
    ctx.fillStyle = farbe;
    ctx.fillRect(x + stufe, y, b - 2 * stufe, h);
    ctx.fillRect(x, y + stufe, b, h - 2 * stufe);
  }
  // Kleines Feld für die Anzeigen im Spiel: dunkle Fläche, heller Strich oben, dunkler Rand; art "gold": goldener Rand
  function feld(ctx, x, y, b, h, o = {}) {
    ctx.save();
    ctx.globalAlpha *= o.deckung === undefined ? 0.86 : o.deckung;
    eckig(ctx, x - 2, y - 2, b + 4, h + 4, F.rand);
    eckig(ctx, x, y, b, h, o.rand || F.feldHell);
    ctx.fillStyle = o.farbe || F.feld;
    ctx.fillRect(x + 2, y + 2, b - 4, h - 4);
    ctx.restore();
  }
  // Tafel im Holzrahmen
  function tafel(ctx, x, y, b, h, o = {}) {
    ctx.save();
    ctx.fillStyle = "rgba(20,12,30,0.35)";
    ctx.fillRect(x + 8, y + 10, b, h);
    eckig(ctx, x, y, b, h, F.rand, 4);
    eckig(ctx, x + 4, y + 4, b - 8, h - 8, F.holz, 2);
    ctx.fillStyle = F.holzHell; ctx.fillRect(x + 6, y + 4, b - 12, 4); ctx.fillRect(x + 4, y + 6, 4, h - 12);
    ctx.fillStyle = F.holzDunkel; ctx.fillRect(x + 6, y + h - 8, b - 12, 4); ctx.fillRect(x + b - 8, y + 6, 4, h - 12);
    ctx.fillStyle = F.rand; ctx.fillRect(x + 14, y + 14, b - 28, h - 28);
    ctx.fillStyle = o.farbe || F.tafel; ctx.fillRect(x + 16, y + 16, b - 32, h - 32);
    ctx.fillStyle = "rgba(255,255,255,0.045)"; // Wischspuren
    for (let k = 0; k < 5; k++) { const w = (b - 60) * (0.35 + ((k * 37) % 50) / 100); ctx.fillRect(x + 24 + ((k * 61) % 90), y + 30 + (k * (h - 60)) / 5, Math.min(w, b - 60 - ((k * 61) % 90)), 10); }
    for (const [ex, ey] of [[x + 6, y + 6], [x + b - 14, y + 6], [x + 6, y + h - 14], [x + b - 14, y + h - 14]]) { ctx.fillStyle = F.rand; ctx.fillRect(ex, ey, 8, 8); ctx.fillStyle = F.gold; ctx.fillRect(ex + 2, ey + 2, 4, 4); }
    ctx.restore();
  }
  // Blatt Papier mit Linien
  function papier(ctx, x, y, b, h) {
    ctx.save();
    ctx.fillStyle = "rgba(20,12,30,0.4)";
    ctx.fillRect(x + 8, y + 10, b, h);
    eckig(ctx, x, y, b, h, F.rand, 4);
    ctx.fillStyle = F.papier; ctx.fillRect(x + 4, y + 4, b - 8, h - 8);
    ctx.fillStyle = F.papierDunkel; ctx.fillRect(x + 4, y + h - 10, b - 8, 6); ctx.fillRect(x + b - 10, y + 4, 6, h - 8);
    ctx.strokeStyle = F.gold; ctx.lineWidth = 2; ctx.strokeRect(x + 15, y + 15, b - 34, h - 34);
    ctx.strokeStyle = F.papierDunkel; ctx.strokeRect(x + 20, y + 20, b - 44, h - 44);
    ctx.restore();
  }
  const KNOPF = { gold: ["#ffca43", "#ffeb7b", "#d9802a", "#3b2f45"], blau: ["#245283", "#5376a3", "#152f55", "#ffffff"], rot: ["#aa3444", "#e64b42", "#712943", "#ffffff"], rosa: ["#f9b8d0", "#ffffff", "#c77ca0", "#3b3046"], nacht: ["#2c4a34", "#b6f23c", "#122018", "#dcf7a0"], leer: ["#22504e", "#3a706c", "#10302f", "#dcefe4"] };
  // Knopf: r = { x, y, b, h }
  function knopf(ctx, r, t, o = {}) {
    const [mitte, hell, dunkel, tinte] = KNOPF[o.art || "gold"], px = o.px || 20;
    ctx.save();
    eckig(ctx, r.x - 2, r.y - 2, r.b + 4, r.h + 6, F.rand, 4);
    eckig(ctx, r.x, r.y, r.b, r.h, dunkel);
    eckig(ctx, r.x, r.y, r.b, r.h - 6, mitte);
    ctx.fillStyle = hell; ctx.fillRect(r.x + 4, r.y, r.b - 8, 4);
    ctx.restore();
    text(ctx, t, r.x + r.b / 2 + (o.schieb || 0), r.y + (r.h - 6) / 2 + 2, px, { farbe: tinte, breite: r.b - 20 - 2 * Math.abs(o.schieb || 0) });
  }
  // Karte auf der Tafel (Kreidestrich); gewaehlt: Farbe des Rands
  function karte(ctx, x, y, b, h, gewaehlt) {
    ctx.save();
    if (gewaehlt) eckig(ctx, x - 2, y - 2, b + 4, h + 4, F.rand, 4);
    eckig(ctx, x, y, b, h, gewaehlt || "rgba(220,239,228,0.35)", 4);
    const d = gewaehlt ? 4 : 2;
    ctx.fillStyle = gewaehlt ? "#23645f" : "#123a39"; ctx.fillRect(x + d, y + d, b - 2 * d, h - 2 * d);
    ctx.restore();
  }
  // Balken mit Licht oben und Schatten unten
  function balken(ctx, x, y, b, h, anteil, farbe, o = {}) {
    ctx.save();
    ctx.fillStyle = F.rand; ctx.fillRect(x - 2, y - 2, b + 4, h + 4);
    ctx.fillStyle = o.leer || "#38304a"; ctx.fillRect(x, y, b, h);
    const w = Math.round((b * Math.max(0, Math.min(1, anteil))) / 2) * 2;
    ctx.fillStyle = farbe; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "rgba(255,255,255,0.38)"; ctx.fillRect(x, y, w, Math.max(2, Math.round(h / 8) * 2));
    ctx.fillStyle = "rgba(20,10,40,0.28)"; ctx.fillRect(x, y + h - Math.max(2, Math.round(h / 8) * 2), w, Math.max(2, Math.round(h / 8) * 2));
    ctx.restore();
  }
  // Schräger Stempel: zeilen = [[text, px], ...]
  function stempel(ctx, mx, my, b, zeilen, farbe, winkel = -0.16) {
    const h = zeilen.reduce((s, z) => s + z[1] * 1.15, 0) + 22;
    ctx.save();
    ctx.translate(mx, my); ctx.rotate(winkel); ctx.globalAlpha *= 0.88;
    ctx.strokeStyle = farbe; ctx.lineWidth = 6; ctx.strokeRect(-b / 2, -h / 2, b, h);
    ctx.lineWidth = 2; ctx.strokeRect(-b / 2 + 8, -h / 2 + 8, b - 16, h - 16);
    let y = -h / 2 + 11;
    for (const [t, px] of zeilen) { y += px * 0.575; text(ctx, t, 0, y + 2, px, { farbe, breite: b - 26 }); y += px * 0.575; }
    ctx.restore();
  }
  // Hintergrundbild über die ganze Fläche, unten bündig oder ab `oben` (Anteil des Überstands)
  function hintergrund(ctx, bild, b, h, dunkel, oben = 0.5) {
    ctx.save();
    ctx.fillStyle = "#35202a"; ctx.fillRect(0, 0, b, h);
    if (bild) { const s = Math.max(b / bild.width, h / bild.height), w = b / s, hh = h / s; ctx.imageSmoothingEnabled = false; ctx.drawImage(bild, (bild.width - w) / 2, (bild.height - hh) * oben, w, hh, 0, 0, b, h); }
    if (dunkel) { ctx.fillStyle = "rgba(20,12,34," + dunkel + ")"; ctx.fillRect(0, 0, b, h); }
    ctx.restore();
  }
  return { F, schrift, text, eckig, feld, tafel, papier, knopf, karte, balken, stempel, hintergrund };
})();
if (typeof module !== "undefined") module.exports = Rahmen;
