// Trefferwucht (#102), nur Anzeige: Papierschnipsel für besiegte Gegner, kurzes Wackeln, winzige Pause bei harten Treffern.
// Alles entsteht aus dem Vergleich zweier Zustände; der Kern weiß nichts davon. Die Pause gibt es nur allein (im Koop laufen alle Rechner im Gleichtakt).
if (typeof Kern === "undefined" && typeof require !== "undefined") globalThis.Kern = require("./kern.js"); // Node (Tests)
const Wucht = (function () {
  const PAUSE = { schlag: 30, besiegt: 45, endgegner: 220 }; // ms
  const ABSTAND = 140; // ms: öfter wird nicht angehalten, sonst ruckelt es bei vielen Treffern
  const LEBEN = 46; // Ticks, die Schnipsel fliegen und liegen
  const ort = (z) => (z.schule || 0) + "|" + z.ebene + "|" + (z.stockwerk ? z.stockwerk.aktuell : 0);

  // Was ist zwischen den Zuständen passiert? { besiegt: [{ id, x, y, typ, elite, klein }], endgegner, schlag, getroffen }
  function ereignisse(vorher, nachher) {
    const e = { besiegt: [], endgegner: false, schlag: false, getroffen: false };
    if (!vorher || !nachher || vorher === nachher || vorher.phase !== "spiel" || ort(vorher) !== ort(nachher) || !(nachher.tick > vorher.tick) || nachher.tick - vorher.tick > 30) return e;
    const da = new Set(nachher.gegner.map((g) => g.id));
    e.besiegt = vorher.gegner.filter((g) => !da.has(g.id)).map((g) => ({ id: g.id, x: g.x, y: g.y, typ: g.typ, elite: !!g.elite, klein: !!g.klein }));
    e.endgegner = e.besiegt.some((g) => Kern.GEGNERTYPEN[g.typ].endgegner);
    nachher.spieler.forEach((s, k) => {
      const v = vorher.spieler[k];
      if (!v) return;
      if (s.herzen < v.herzen) e.getroffen = true;
      const n = (f) => (f.schlag && f.schlag.getroffen ? f.schlag.getroffen.length : 0);
      if (s.schlag && n(s) > (v.schlag ? n(v) : 0)) e.schlag = true;
    });
    return e;
  }
  // So lange (ms) bleibt das Bild stehen; letzte: Zeit seit der letzten Pause
  const pauseMs = (e, seitLetzter = Infinity) => (e.endgegner ? PAUSE.endgegner : seitLetzter < ABSTAND ? 0 : e.besiegt.length > 0 ? PAUSE.besiegt : e.schlag ? PAUSE.schlag : 0);
  // Pause für die Hülle: merkt sich selbst, wann die letzte war
  function neuePause() {
    let letzte = -Infinity;
    return (vorher, nachher, jetzt) => {
      const ms = pauseMs(ereignisse(vorher, nachher), jetzt - letzte);
      if (ms > 0) letzte = jetzt;
      return ms;
    };
  }

  // Wackeln: Versatz in Bildschirmpunkten, klingt aus; stark = Ausschlag, dauer = Ticks
  const STAERKE = { schlag: [1.5, 5], besiegt: [2.5, 8], getroffen: [5, 14], endgegner: [8, 40] };
  function wackeln(w, tick) {
    if (!w || tick < w.seit || tick >= w.seit + w.dauer) return { x: 0, y: 0 };
    const a = tick - w.seit, r = w.stark * (1 - a / w.dauer);
    return { x: Math.round(Math.sin(a * 2.4 + w.seit) * r), y: Math.round(Math.cos(a * 3.1 + w.seit) * r * 0.7) };
  }

  // Feste „Zufallszahl“ 0 bis 1 aus zwei Zahlen (gleiches Ereignis, gleiches Bild)
  const streu = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  // Die Schnipsel eines besiegten Gegners nach `alter` Ticks: [{ x, y (Bildschirmpunkte neben dem Fußpunkt), b, h, farbe, alpha }]
  function schnipsel(g, alter, farben) {
    const n = g.klein ? 8 : g.gross ? 40 : 16, liste = [];
    for (let k = 0; k < n; k++) {
      const s = g.id * 13 + k, winkel = streu(s, 1) * Math.PI * 2, schnell = (1.2 + streu(s, 2) * 2.6) * (g.gross ? 1.7 : 1), hoch = 3 + streu(s, 3) * 3.5;
      const t = Math.min(alter, 60), weit = schnell * 11 * (1 - Math.pow(0.9, t)); // Luft bremst
      const hoehe = 22 + hoch * t - 0.27 * t * t, liegt = hoehe <= 0; // fällt und bleibt liegen
      const dreh = liegt ? 1 : Math.abs(Math.cos(t * (0.25 + streu(s, 4) * 0.3) + s)); // flattert: die Breite wechselt
      const gr = 2 * (2 + Math.floor(streu(s, 5) * 2.2));
      liste.push({ x: Math.cos(winkel) * weit, y: Math.sin(winkel) * weit * 0.7 - Math.max(0, hoehe), b: Math.max(2, Math.round(gr * dreh / 2) * 2), h: gr, farbe: farben[k % farben.length], alpha: Math.min(1, (LEBEN - alter) / 14) });
    }
    return liste;
  }
  return { PAUSE, ABSTAND, LEBEN, STAERKE, ort, ereignisse, pauseMs, neuePause, wackeln, schnipsel, streu };
})();
if (typeof module !== "undefined") module.exports = Wucht;
