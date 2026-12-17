// Spielkern: reine Logik ohne Zeichnen, ohne Tastatur, ohne echte Zeit.
// Zustand + Eingaben -> neuer Zustand.
// Alles steckt in einer Funktion, damit Hilfsnamen im Browser nicht global werden.
const Kern = (function () {
  // Der Raum im Spiel: '#' = Wand, 'o' = Hindernis (Tisch), '.' = Boden, 'S' = Startfeld (Boden)
  const SPIELRAUM = [
    "####################",
    "#..................#",
    "#....o.........o...#",
    "#..................#",
    "#......oo..........#",
    "#..................#",
    "#..S....o..........#",
    "#..................#",
    "#..........oo......#",
    "#..................#",
    "#..................#",
    "####################",
  ];

  const GESCHOSS_TEMPO = 0.25; // Kacheln pro Tick
  const GESCHOSS_RADIUS = 0.12;
  const ABKLINGZEIT_WURF = 20; // Ticks zwischen zwei Würfen

  const WINZIG = 1e-9; // gegen Rundungsfehler beim Vergleich mit Kachelkanten

  // Ist die Kachel (i, j) fest? Außerhalb des Raums zählt wie Wand.
  function istFest(raum, i, j) {
    const zeichen = raum.kacheln[j] && raum.kacheln[j][i];
    return zeichen === undefined || zeichen === "#" || zeichen === "o";
  }

  // Für Wände ist die Figur ein Quadrat: von x - r bis x + r und von y - r bis y + r.
  // Überlappt dieses Quadrat eine feste Kachel?
  function stoesstAn(raum, x, y, r) {
    for (let j = Math.floor(y - r + WINZIG); j <= Math.floor(y + r - WINZIG); j++) {
      for (let i = Math.floor(x - r + WINZIG); i <= Math.floor(x + r - WINZIG); i++) {
        if (istFest(raum, i, j)) return true;
      }
    }
    return false;
  }

  // Bewegt die Figur um (dx, dy) – immer nur entlang einer Achse.
  // In kleinen Schritten (höchstens r), damit sie auch schnell nie durch eine Kachel springt.
  // Stößt sie an, rückt sie bündig an die Kachelkante und bleibt dort stehen.
  function schiebe(raum, x, y, r, dx, dy) {
    const schritte = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / r);
    for (let n = 0; n < schritte; n++) {
      const nx = x + dx / schritte;
      const ny = y + dy / schritte;
      if (!stoesstAn(raum, nx, ny, r)) {
        x = nx;
        y = ny;
        continue;
      }
      if (dx > 0) x = Math.floor(nx + r - WINZIG) - r; // vor der linken Kante der Kachel
      if (dx < 0) x = Math.floor(nx - r + WINZIG) + 1 + r; // hinter der rechten Kante
      if (dy > 0) y = Math.floor(ny + r - WINZIG) - r;
      if (dy < 0) y = Math.floor(ny - r + WINZIG) + 1 + r;
      break;
    }
    return { x, y };
  }

  // Ein Tick für eine Figur mit ihren Eingaben.
  function bewege(raum, s, e) {
    e = e || {};
    // Richtung: +1 / -1 / 0 je Achse; gegensätzliche Tasten heben sich auf
    let rx = (e.rechts ? 1 : 0) - (e.links ? 1 : 0);
    let ry = (e.unten ? 1 : 0) - (e.oben ? 1 : 0);
    // Schräg normieren: die Strecke pro Tick ist immer "tempo"
    const laenge = Math.hypot(rx, ry) || 1;
    rx /= laenge;
    ry /= laenge;
    // Erst x, dann y – so gleitet die Figur an Wänden entlang
    let p = schiebe(raum, s.x, s.y, s.radius, rx * s.tempo, 0);
    p = schiebe(raum, p.x, p.y, s.radius, 0, ry * s.tempo);
    return { ...s, x: p.x, y: p.y };
  }

  // Schritt 1 im Tick: Pause. Esc (pause: true von irgendeinem Spieler) schaltet zwischen
  // "spiel" und "pause" um. Gibt einen Zustand zurück, wenn der Tick hier endet, sonst null.
  // In der Pause ändert sich sonst nichts, auch nicht tick.
  function pausenSchritt(zustand, eingaben) {
    const esc = (eingaben || []).some((e) => e && e.pause);
    if (esc) return { ...zustand, phase: zustand.phase === "spiel" ? "pause" : "spiel" };
    if (zustand.phase === "pause") return { ...zustand };
    return null;
  }

  // Nahkampf: Werte
  const SCHLAG_DAUER = 8; // Ticks, die der Trefferbereich besteht
  const SCHLAG_ABKLINGZEIT = 30; // Ticks bis zum nächsten möglichen Schlag
  const SCHLAG_RADIUS = 0.5; // Radius des Trefferbereichs
  const SCHLAG_ABSTAND = 0.7; // Abstand seiner Mitte von der Figurmitte

  // Nahkampf für eine Figur (nach der Bewegung): Abklingzeit herunterzählen, laufenden Schlag
  // fortschreiben (folgt der Figur, Richtung bleibt) und bei Eingabe einen neuen auslösen.
  function schlage(s, e) {
    e = e || {};
    let abklingzeit = Math.max(0, (s.abklingzeitSchlag || 0) - 1);
    let schlag = null;
    if (s.schlag && s.schlag.ticksRest > 1) {
      const { rx, ry, ticksRest } = s.schlag;
      schlag = { x: s.x + rx * SCHLAG_ABSTAND, y: s.y + ry * SCHLAG_ABSTAND, radius: SCHLAG_RADIUS, ticksRest: ticksRest - 1, rx, ry };
    }
    if (e.schlagen && e.ziel && abklingzeit === 0) {
      const dx = e.ziel.x - s.x;
      const dy = e.ziel.y - s.y;
      const laenge = Math.hypot(dx, dy);
      if (laenge > 0) {
        const rx = dx / laenge;
        const ry = dy / laenge;
        schlag = { x: s.x + rx * SCHLAG_ABSTAND, y: s.y + ry * SCHLAG_ABSTAND, radius: SCHLAG_RADIUS, ticksRest: SCHLAG_DAUER, rx, ry };
        abklingzeit = SCHLAG_ABKLINGZEIT;
      }
    }
    return { ...s, abklingzeitSchlag: abklingzeit, schlag };
  }

  // Wurf: Abklingzeit herunterzählen; ist der Spieler bereit und zielt er, entsteht ein Geschoss.
  // Liefert den Spieler und die neuen Geschosse (am Anfang der Liste ändert sich nichts).
  function werfe(s, e) {
    e = e || {};
    const abkling = Math.max(0, (s.abklingzeitWurf || 0) - 1);
    if (!e.werfen || abkling > 0 || !e.ziel) return { spieler: { ...s, abklingzeitWurf: abkling }, neu: [] };
    const dx = e.ziel.x - s.x;
    const dy = e.ziel.y - s.y;
    const laenge = Math.hypot(dx, dy);
    if (laenge === 0) return { spieler: { ...s, abklingzeitWurf: abkling }, neu: [] };
    const geschoss = {
      x: s.x,
      y: s.y,
      vx: (dx / laenge) * GESCHOSS_TEMPO,
      vy: (dy / laenge) * GESCHOSS_TEMPO,
      radius: GESCHOSS_RADIUS,
    };
    return { spieler: { ...s, abklingzeitWurf: ABKLINGZEIT_WURF }, neu: [geschoss] };
  }

  // Geschosse bewegen sich um (vx, vy); berührt eines eine feste Kachel, verschwindet es.
  // In Schritten von höchstens einem Radius, damit auch dünne Hindernisse nicht übersprungen werden.
  function bewegeGeschosse(raum, geschosse) {
    const uebrig = [];
    for (const g of geschosse) {
      const schritte = Math.max(1, Math.ceil(Math.max(Math.abs(g.vx), Math.abs(g.vy)) / g.radius));
      let x = g.x;
      let y = g.y;
      let getroffen = false;
      for (let n = 0; n < schritte && !getroffen; n++) {
        x += g.vx / schritte;
        y += g.vy / schritte;
        getroffen = stoesstAn(raum, x, y, g.radius);
      }
      if (!getroffen) uebrig.push({ ...g, x, y });
    }
    return uebrig;
  }

  // Mitte des Startfelds 'S'
  function startpunkt(kacheln) {
    for (let j = 0; j < kacheln.length; j++) {
      const i = kacheln[j].indexOf("S");
      if (i >= 0) return { x: i + 0.5, y: j + 0.5 };
    }
    throw new Error("Der Raum braucht ein Startfeld 'S'.");
  }

  return {
    TICKS_PRO_SEKUNDE: 60,
    SCHLAG_DAUER, // fürs Ausblenden beim Zeichnen

    // optionen.raum: eigener Raum (Zeilen als Strings), sonst der Spielraum
    neuesSpiel(seed, optionen) {
      const kacheln = ((optionen && optionen.raum) || SPIELRAUM).slice();
      const start = startpunkt(kacheln);
      return {
        phase: "spiel", // "spiel" oder "pause"
        tick: 0,
        zufall: seed | 0, // Stand des Zufalls; wird gebraucht, sobald etwas zufällig passiert
        raum: { breite: kacheln[0].length, hoehe: kacheln.length, kacheln },
        spieler: [{ x: start.x, y: start.y, radius: 0.3, tempo: 0.08, abklingzeitWurf: 0, abklingzeitSchlag: 0, schlag: null }],
        geschosse: [],
      };
    },

    tick(zustand, eingaben) {
      // 1. Pause
      const pause = pausenSchritt(zustand, eingaben);
      if (pause) return pause;
      // 2. Spieler bewegen
      let spieler = zustand.spieler.map((s, nr) => bewege(zustand.raum, s, eingaben && eingaben[nr]));
      // 3. Abklingzeiten, Wurf und Schlag
      let geschosse = zustand.geschosse.slice();
      spieler = spieler.map((s, nr) => {
        const e = eingaben && eingaben[nr];
        const w = werfe(s, e);
        geschosse = geschosse.concat(w.neu);
        return schlage(w.spieler, e);
      });
      // 4. Geschosse bewegen
      geschosse = bewegeGeschosse(zustand.raum, geschosse);
      return { ...zustand, tick: zustand.tick + 1, spieler, geschosse };
    },
  };
})();

if (typeof module !== "undefined") module.exports = Kern;
