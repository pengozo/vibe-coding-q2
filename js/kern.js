// Spielkern: reine Logik ohne Zeichnen, ohne Tastatur, ohne echte Zeit.
// Zustand + Eingaben -> neuer Zustand.
// Alles steckt in einer Funktion, damit Hilfsnamen im Browser nicht global werden.
const Kern = (function () {
  // Der Raum im Spiel: '#' = Wand, 'o' = Hindernis (Tisch), '.' = Boden, 'S' = Startfeld (Boden),
  // 'v' = Vokabelheft (Gegner, Boden darunter)
  const SPIELRAUM = [
    "####################",
    "#..................#",
    "#....o.........o.v.#",
    "#..................#",
    "#......oo..........#",
    "#...........v......#",
    "#..S....o..........#",
    "#..................#",
    "#..........oo......#",
    "#...............v..#",
    "#..................#",
    "####################",
  ];

  // Gegnertypen: ein neuer Gegner ist ein neuer Eintrag hier (Muster: siehe MUSTER weiter unten).
  const GEGNERTYPEN = {
    vokabelheft: { name: "Vokabelheft", muster: "verfolger", leben: 3, tempo: 0.035, radius: 0.3,
                   schaden: 1, farbe: "#c0392b", bild: "gegner/vokabelheft" },
  };
  // Welches Zeichen im Raum setzt welchen Gegner?
  const ZEICHEN_ZU_GEGNER = { v: "vokabelheft" };

  const START_HERZEN = 3;
  const GEGNER_BLINKEN = 10; // Ticks Aufblinken nach einem Treffer
  const WURF_SCHADEN = 1;
  const SCHLAG_SCHADEN = 2;
  const UNVERWUNDBAR_DAUER = 60; // Ticks nach einem Treffer auf die Figur

  const SICHTLINIE_SCHRITT = 0.1; // so fein wird zwischen Figur und Gegner nach Wänden gesucht

  const GESCHOSS_TEMPO = 0.25; // Kacheln pro Tick
  const GESCHOSS_RADIUS = 0.12;
  const ABKLINGZEIT_WURF = 20; // Ticks zwischen zwei Würfen

  const WINZIG = 1e-9; // gegen Rundungsfehler beim Vergleich mit Kachelkanten

  // Ist die Kachel (i, j) fest? Außerhalb des Raums zählt wie Wand.
  function istFest(raum, i, j) {
    const zeichen = raum.kacheln[j] && raum.kacheln[j][i];
    return zeichen === undefined || zeichen === "#" || zeichen === "o"; // 'v' ist Boden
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

  // Hat jemand bestätigt? (Enter, Leertaste oder Klick – der Klick kommt als "werfen" an)
  function bestaetigt(eingaben) {
    return (eingaben || []).some((e) => e && (e.bestaetigen || e.werfen));
  }

  // Der Zufall dreht sich weiter (einfacher Zufallsgenerator); gleicher Stand -> gleicher nächster Stand.
  function naechsterZufall(zufall) {
    return (Math.imul(zufall, 1103515245) + 12345) & 0x7fffffff;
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
      schlag = { x: s.x + rx * SCHLAG_ABSTAND, y: s.y + ry * SCHLAG_ABSTAND, radius: SCHLAG_RADIUS, ticksRest: ticksRest - 1, rx, ry, getroffen: s.schlag.getroffen };
    }
    if (e.schlagen && e.ziel && abklingzeit === 0) {
      const dx = e.ziel.x - s.x;
      const dy = e.ziel.y - s.y;
      const laenge = Math.hypot(dx, dy);
      if (laenge > 0) {
        const rx = dx / laenge;
        const ry = dy / laenge;
        schlag = { x: s.x + rx * SCHLAG_ABSTAND, y: s.y + ry * SCHLAG_ABSTAND, radius: SCHLAG_RADIUS, ticksRest: SCHLAG_DAUER, rx, ry, getroffen: [] };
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

  // Ein Treffer: der Gegner verliert Leben und blinkt.
  function treffe(g, schaden) {
    return { ...g, leben: g.leben - schaden, blinken: GEGNER_BLINKEN };
  }

  // Berühren sich zwei Kreise? (Kreis-Kreis-Überlappung)
  function beruehrt(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y) < a.radius + b.radius;
  }

  // Geschosse bewegen sich um (vx, vy); berührt eines eine feste Kachel, verschwindet es.
  // Berührt es einen Gegner, verschwindet es auch und der Gegner wird getroffen.
  // In Schritten von höchstens einem Radius, damit auch dünne Hindernisse nicht übersprungen werden.
  // Liefert { geschosse, gegner }.
  function bewegeGeschosse(raum, geschosse, gegner) {
    const uebrig = [];
    gegner = gegner.slice();
    for (const g of geschosse) {
      const schritte = Math.max(1, Math.ceil(Math.max(Math.abs(g.vx), Math.abs(g.vy)) / g.radius));
      let x = g.x;
      let y = g.y;
      let weg = false;
      for (let n = 0; n < schritte && !weg; n++) {
        x += g.vx / schritte;
        y += g.vy / schritte;
        weg = stoesstAn(raum, x, y, g.radius);
        for (let k = 0; k < gegner.length && !weg; k++) {
          const typ = GEGNERTYPEN[gegner[k].typ];
          if (gegner[k].leben > 0 && beruehrt({ x, y, radius: g.radius }, { ...gegner[k], radius: typ.radius })) {
            gegner[k] = treffe(gegner[k], WURF_SCHADEN);
            weg = true;
          }
        }
      }
      if (!weg) uebrig.push({ ...g, x, y });
    }
    return { geschosse: uebrig, gegner };
  }

  // Liegt zwischen den Punkten a und b keine feste Kachel? Wir prüfen die Strecke in Schritten von höchstens 0.1.
  function freieSicht(raum, a, b) {
    const schritte = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / SICHTLINIE_SCHRITT);
    for (let n = 0; n <= schritte; n++) {
      const x = a.x + ((b.x - a.x) * n) / (schritte || 1);
      const y = a.y + ((b.y - a.y) * n) / (schritte || 1);
      if (istFest(raum, Math.floor(x), Math.floor(y))) return false;
    }
    return true;
  }

  // Schritt 6 im Tick: Der Trefferbereich jedes Schlags trifft jeden Gegner höchstens einmal
  // (die getroffenen ids stehen im Schlag) und nur, wenn keine Wand dazwischen liegt.
  // Liefert { spieler, gegner }.
  function schlagTrifft(raum, spieler, gegner) {
    gegner = gegner.slice();
    spieler = spieler.map((s) => {
      if (!s.schlag) return s;
      const getroffen = s.schlag.getroffen.slice();
      gegner = gegner.map((g) => {
        const typ = GEGNERTYPEN[g.typ];
        if (getroffen.includes(g.id) || g.leben <= 0) return g;
        if (!beruehrt(s.schlag, { ...g, radius: typ.radius }) || !freieSicht(raum, s, g)) return g;
        getroffen.push(g.id);
        return treffe(g, SCHLAG_SCHADEN);
      });
      return { ...s, schlag: { ...s.schlag, getroffen } };
    });
    return { spieler, gegner };
  }

  // Schritt 8 im Tick: Berührt ein Gegner die Figur und ist sie nicht unverwundbar, verliert sie Herzen.
  function beruehrung(spieler, gegner) {
    return spieler.map((s) => {
      const unverwundbar = Math.max(0, s.unverwundbar - 1);
      const gegenspieler = gegner.find((g) => beruehrt(s, { ...g, radius: GEGNERTYPEN[g.typ].radius }));
      if (unverwundbar > 0 || !gegenspieler) return { ...s, unverwundbar };
      return { ...s, herzen: s.herzen - GEGNERTYPEN[gegenspieler.typ].schaden, unverwundbar: UNVERWUNDBAR_DAUER };
    });
  }

  // Mitte des Startfelds 'S'
  function startpunkt(kacheln) {
    for (let j = 0; j < kacheln.length; j++) {
      const i = kacheln[j].indexOf("S");
      if (i >= 0) return { x: i + 0.5, y: j + 0.5 };
    }
    throw new Error("Der Raum braucht ein Startfeld 'S'.");
  }

  // Muster "verfolger": läuft mit Tempo zur nächsten Figur. Wände halten es wie die Figur auf.
  // Jedes Muster bekommt (raum, gegner, typ, spieler) und liefert die neue Position { x, y }.
  function verfolger(raum, g, typ, spieler) {
    let ziel = null;
    for (const s of spieler) {
      if (!ziel || Math.hypot(s.x - g.x, s.y - g.y) < Math.hypot(ziel.x - g.x, ziel.y - g.y)) ziel = s;
    }
    if (!ziel) return { x: g.x, y: g.y };
    const abstand = Math.hypot(ziel.x - g.x, ziel.y - g.y) || 1;
    const dx = ((ziel.x - g.x) / abstand) * typ.tempo;
    const dy = ((ziel.y - g.y) / abstand) * typ.tempo;
    const p = schiebe(raum, g.x, g.y, typ.radius, dx, 0);
    return schiebe(raum, p.x, p.y, typ.radius, 0, dy);
  }
  // Muster-Tabelle: Name im Gegnertyp -> Funktion. Spätere Muster kommen hier dazu.
  const MUSTER = { verfolger };

  // Schritt 4 im Tick: alle Gegner bewegen.
  function bewegeGegner(raum, gegner, spieler) {
    return gegner.map((g) => {
      const typ = GEGNERTYPEN[g.typ];
      return { ...g, ...MUSTER[typ.muster](raum, g, typ, spieler), blinken: Math.max(0, g.blinken - 1) };
    });
  }

  // Alle Gegner, die im Raum stehen (Zeichen laut ZEICHEN_ZU_GEGNER), mit fortlaufenden ids.
  function gegnerImRaum(kacheln) {
    const gegner = [];
    for (let j = 0; j < kacheln.length; j++) {
      for (let i = 0; i < kacheln[j].length; i++) {
        const typ = ZEICHEN_ZU_GEGNER[kacheln[j][i]];
        if (typ) gegner.push({ id: gegner.length, typ, x: i + 0.5, y: j + 0.5, leben: GEGNERTYPEN[typ].leben, blinken: 0 });
      }
    }
    return gegner;
  }

  // optionen.raum: eigener Raum (Zeilen als Strings), sonst der Spielraum
  function neuesSpiel(seed, optionen) {
    const kacheln = ((optionen && optionen.raum) || SPIELRAUM).slice();
    const start = startpunkt(kacheln);
    const gegner = gegnerImRaum(kacheln);
    return {
      phase: (optionen && optionen.phase) || "titel", // "titel", "spiel", "pause" oder "vorbei"
      tick: 0,
      zufall: seed | 0, // Stand des Zufalls; wird gebraucht, sobald etwas zufällig passiert
      raum: { breite: kacheln[0].length, hoehe: kacheln.length, kacheln },
      spieler: [{ x: start.x, y: start.y, radius: 0.3, tempo: 0.08, abklingzeitWurf: 0, abklingzeitSchlag: 0, schlag: null,
                  herzen: START_HERZEN, herzenMax: START_HERZEN, unverwundbar: 0 }],
      geschosse: [],
      gegner,
      naechsteId: gegner.length,
    };
  }

  return {
    TICKS_PRO_SEKUNDE: 60,
    SCHLAG_DAUER, // fürs Ausblenden beim Zeichnen
    GEGNERTYPEN, // fürs Zeichnen (Bild, Farbe, Radius)

    neuesSpiel,

    tick(zustand, eingaben) {
      // 0. Titelbildschirm und "Run vorbei": nichts bewegt sich, bis bestätigt wird
      if (zustand.phase === "titel") return { ...zustand, phase: bestaetigt(eingaben) ? "spiel" : "titel" };
      if (zustand.phase === "vorbei") {
        if (!bestaetigt(eingaben)) return { ...zustand };
        // neuer Run: gleicher Raum, neuer Zufallsstand, sofort im Spiel
        return neuesSpiel(naechsterZufall(zustand.zufall), { raum: zustand.raum.kacheln, phase: "spiel" });
      }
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
      // 4. Gegner bewegen
      const gegner = bewegeGegner(zustand.raum, zustand.gegner, spieler);
      // 5. Geschosse bewegen
      const flug = bewegeGeschosse(zustand.raum, geschosse, gegner);
      // 6. Schlag trifft
      const nahkampf = schlagTrifft(zustand.raum, spieler, flug.gegner);
      // 7. Besiegte verschwinden
      const lebende = nahkampf.gegner.filter((g) => g.leben > 0);
      // 8. Berührung kostet Herzen
      spieler = beruehrung(nahkampf.spieler, lebende);
      const phase = spieler.every((s) => s.herzen <= 0) ? "vorbei" : zustand.phase;
      return { ...zustand, phase, tick: zustand.tick + 1, spieler, geschosse: flug.geschosse, gegner: lebende };
    },
  };
})();

if (typeof module !== "undefined") module.exports = Kern;
