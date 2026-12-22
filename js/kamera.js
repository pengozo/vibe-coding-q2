// Kamera (#82): Welcher Ausschnitt eines großen Raums ist auf dem Bildschirm zu sehen? Nur Anzeige: Der Kern weiß nichts davon,
// der Gleichlauf bleibt unberührt. Alle Angaben in Kacheln (Spielkoordinaten); die Kamera ist die linke obere Ecke des Ausschnitts.
// Ein Raum, der nicht größer als das Sichtfeld ist, hat immer die Kamera (0, 0): er sieht aus wie vor den großen Räumen.
const Kamera = {
  ANTEIL: 0.18, // so viel des Wegs zum Ziel legt die Kamera je Bild zurück (weiches Folgen)
  RAND_PFEIL: 0.6, // so weit (Kacheln) steht ein Randpfeil vom Bildrand entfernt

  // Ziel der Kamera: die Mitte der lebenden Figuren (liegen alle am Boden: aller Figuren) in der Bildmitte, an den Raumrändern begrenzt.
  ziel(figuren, raum, sicht) {
    const lebend = figuren.filter((s) => s.herzen > 0);
    const liste = lebend.length > 0 ? lebend : figuren;
    if (liste.length === 0) return { x: 0, y: 0 };
    const mx = liste.reduce((summe, s) => summe + s.x, 0) / liste.length;
    const my = liste.reduce((summe, s) => summe + s.y, 0) / liste.length;
    const begrenzt = (wert, hoechstens) => Math.max(0, Math.min(Math.max(0, hoechstens), wert));
    return { x: begrenzt(mx - sicht.breite / 2, raum.breite - sicht.breite), y: begrenzt(my - sicht.hoehe / 2, raum.hoehe - sicht.hoehe) };
  },

  // Ein Bild weiter: ein Stück auf das Ziel zu; ganz nah oder ohne alten Stand: am Ziel.
  folgen(alt, ziel, anteil = this.ANTEIL) {
    if (!alt) return { x: ziel.x, y: ziel.y };
    const schritt = (a, b) => (Math.abs(b - a) < 0.002 ? b : a + (b - a) * anteil);
    return { x: schritt(alt.x, ziel.x), y: schritt(alt.y, ziel.y) };
  },

  zuWelt(p, k) { return k ? { x: p.x + k.x, y: p.y + k.y } : { x: p.x, y: p.y }; }, // Punkt auf dem Bildschirm -> Punkt im Raum
  zuBildschirm(p, k) { return k ? { x: p.x - k.x, y: p.y - k.y } : { x: p.x, y: p.y }; }, // Punkt im Raum -> Punkt auf dem Bildschirm

  // Liegt der Raumpunkt p außerhalb des Bildes, ein Pfeil am Bildrand in seine Richtung: { x, y } (Bildschirm, Kacheln) und winkel (Bogenmaß, 0 = rechts); sonst null.
  // Der Pfeil liegt auf der Linie von der Bildmitte zum Punkt, RAND_PFEIL vom Rand entfernt.
  randPfeil(p, k, sicht) {
    const s = this.zuBildschirm(p, k);
    if (s.x >= 0 && s.x <= sicht.breite && s.y >= 0 && s.y <= sicht.hoehe) return null;
    const mx = sicht.breite / 2, my = sicht.hoehe / 2, dx = s.x - mx, dy = s.y - my;
    const halbB = mx - this.RAND_PFEIL, halbH = my - this.RAND_PFEIL;
    const f = Math.min(dx !== 0 ? halbB / Math.abs(dx) : Infinity, dy !== 0 ? halbH / Math.abs(dy) : Infinity);
    return { x: mx + dx * f, y: my + dy * f, winkel: Math.atan2(dy, dx) };
  },
};

if (typeof module !== "undefined") module.exports = Kamera;
