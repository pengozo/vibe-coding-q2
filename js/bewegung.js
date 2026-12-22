// Bewegung: reine Rechenhilfen für weiche Animationen (nur Anzeige, der Kern weiß nichts davon).
// Eingabe sind immer Weg (Kacheln) und Bildzähler (Ticks), nie Zufall: gleiche Eingabe, gleiches Bild.
const Bewegung = (function () {
  const WELLE = Math.PI * 2;
  const ruhig = () => typeof Einstellungen !== "undefined" && Einstellungen.ruhig(); // „Weniger Bewegung“ (#106): kein Federn, Atmen, Prellen, Glänzen
  // Weicher Verlauf 0 bis 1 (langsam los, langsam an)
  const weich = (u) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
  // Schnell los, sanft auslaufen
  const auslaufen = (u) => { const v = 1 - Math.max(0, Math.min(1, u)); return 1 - v * v * v; };

  // Gegner federn beim Laufen (Hüpfer je Schritt, gestaucht am Boden, gestreckt in der Luft) und atmen im Stand.
  // Liefert { hoch (Bildpixel über dem Boden), sx, sy }. Der Trefferbereich bleibt, wo er ist: höchstens 3 Bildpixel Unterschied.
  function federn(weg, schritt, tick, steht) {
    if (ruhig()) return { hoch: 0, sx: 1, sy: 1 };
    if (steht) { const a = Math.sin(tick / 60 * WELLE * 0.7); return { hoch: 0, sx: 1 - 0.012 * a, sy: 1 + 0.02 * a }; }
    const h = Math.abs(Math.sin((weg / schritt) * Math.PI / 2));
    return { hoch: 3 * h, sx: 1.05 - 0.08 * h, sy: 0.94 + 0.1 * h };
  }
  // Prellen des Basketballs: Höhe in Bildpixeln, passend zum Film (12 Bilder zu 60 ms, Aufprall ab Bild 5)
  function prellen(ms) {
    if (ruhig()) return 0;
    const u = (ms % 720) / 720, a = (u - 0.62 + 1) % 1; // 0 = eben abgesprungen
    return a > 0.8 ? 0 : 7 * (1 - Math.pow(a / 0.4 - 1, 2));
  }
  // Kopf der Spielfigur: so weit (Bildpixel) sinkt der Oberkörper; beim Laufen je Schritt einmal, im Stand ruhiges Atmen.
  function kopf(weg, schritt, tick, steht) {
    if (ruhig()) return 0;
    if (steht) return 0.5 + 0.5 * Math.sin(tick / 60 * WELLE * 0.45);
    return Math.abs(Math.cos((weg / schritt) * Math.PI / 2 * 1)) * 1.0;
  }
  // Blinzeln: 7 Ticks lang alle gut drei Sekunden, je Figur versetzt
  const blinzelt = (tick, nr) => (tick + nr * 71) % 197 < 7;
  // Lichtstreifen über einem Gegenstand: Schritt 0 bis 7, sonst null (die meiste Zeit Ruhe)
  function glanzSchritt(tick, id) { if (ruhig()) return null; const t = (tick + id * 47) % 190; return t < 24 ? Math.floor(t / 3) : null; }

  return { weich, auslaufen, federn, prellen, kopf, blinzelt, glanzSchritt };
})();
if (typeof module !== "undefined") module.exports = Bewegung;
