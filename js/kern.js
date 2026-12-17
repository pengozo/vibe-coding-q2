// Spielkern: reine Logik ohne Zeichnen, ohne Tastatur, ohne echte Zeit.
// Zustand + Eingaben -> neuer Zustand.
// Alles steckt in einer Funktion, damit Hilfsnamen im Browser nicht global werden.
const Kern = (function () {
  // Der Raum im Spiel: '#' = Wand, 'o' = Hindernis (Tisch), '.' = Boden, 'S' = Startfeld (Boden),
  // 'v' = Vokabelheft (Gegner, Boden darunter), 'g' = Gegenstand (Boden darunter, Typ zufällig aus dem Seed)
  const SPIELRAUM = [
    "####################",
    "#..................#",
    "#....o.........o.v.#",
    "#...............g..#",
    "#......oo..........#",
    "#...........v......#",
    "#..S....o..........#",
    "#..................#",
    "#..g.......oo......#",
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

  // Gegenstände: ein neuer Gegenstand ist ein neuer Eintrag hier (Fähigkeiten nutzen später dasselbe Format).
  // wirkung: Spielerfeld -> Änderung (erlaubt: tempo, herzen, herzenMax, wurfSchaden, schlagSchaden).
  // maxStufe: so oft kann man ihn höchstens aufheben (null = beliebig oft). freischaltung: null = von Anfang an.
  const GEGENSTAENDE = {
    apfel: { name: "Apfel", beschreibung: "ein Herz heilen", wirkung: { herzen: 1 }, maxStufe: null,
             bild: "items/apfel", farbe: "#d9344a", freischaltung: null },
    herz: { name: "Herz", beschreibung: "ein Herz mehr", wirkung: { herzenMax: 1, herzen: 1 }, maxStufe: 2,
            bild: "items/herz", farbe: "#e0457b", freischaltung: null },
    turnschuh: { name: "Turnschuh", beschreibung: "schneller laufen", wirkung: { tempo: 0.01 }, maxStufe: 3,
                 bild: "items/turnschuh", farbe: "#3b6fc4", freischaltung: null },
    stift: { name: "Spitzer Bleistift", beschreibung: "Wurf macht mehr Schaden", wirkung: { wurfSchaden: 1 }, maxStufe: 2,
             bild: "items/stift", farbe: "#e6b422", freischaltung: null },
    lineal: { name: "Lineal", beschreibung: "Schlag macht mehr Schaden", wirkung: { schlagSchaden: 1 }, maxStufe: 2,
              bild: "items/lineal", farbe: "#c9a96a", freischaltung: null },
  };
  const GEGENSTAND_RADIUS = 0.3; // so nah muss die Figur kommen, um ihn aufzuheben
  const MELDUNG_DAUER = 120; // Ticks, die die Meldung beim Aufheben sichtbar bleibt
  const DROP_CHANCE = 0.25; // Wahrscheinlichkeit, dass ein besiegter Gegner einen Gegenstand fallen lässt

  // Spieler: Startwerte
  const SPIELER_RADIUS = 0.3;
  const SPIELER_TEMPO = 0.08; // Kacheln pro Tick
  const START_HERZEN = 3;
  const START_WURF_SCHADEN = 1;
  const START_SCHLAG_SCHADEN = 2;

  // Nahkampf
  const SCHLAG_DAUER = 8; // Ticks, die der Trefferbereich besteht
  const SCHLAG_ABKLINGZEIT = 30; // Ticks bis zum nächsten möglichen Schlag
  const SCHLAG_RADIUS = 0.5; // Radius des Trefferbereichs
  const SCHLAG_ABSTAND = 0.7; // Abstand seiner Mitte von der Figurmitte

  const GEGNER_BLINKEN = 10; // Ticks Aufblinken nach einem Treffer
  const UNVERWUNDBAR_DAUER = 60; // Ticks nach einem Treffer auf die Figur
  const VORBEI_SPERRE = 45; // Ticks, in denen "Run vorbei" nicht bestätigt werden kann

  const GESCHOSS_TEMPO = 0.25; // Kacheln pro Tick
  const GESCHOSS_RADIUS = 0.12;
  const ABKLINGZEIT_WURF = 20; // Ticks zwischen zwei Würfen

  const WINZIG = 1e-9; // gegen Rundungsfehler beim Vergleich mit Kachelkanten

  // Ist die Kachel (i, j) fest? Außerhalb des Raums zählt wie Wand.
  function istFest(raum, i, j) {
    const zeichen = raum.kacheln[j] && raum.kacheln[j][i];
    return zeichen === undefined || zeichen === "#" || zeichen === "o"; // 'v' und 'g' sind Boden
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

  // Reiner Zufallsgenerator (mulberry32): aus dem Stand eine Zahl in [0, 1) und den neuen Stand.
  function zufallszahl(stand) {
    stand = (stand + 0x6d2b79f5) | 0;
    let t = Math.imul(stand ^ (stand >>> 15), 1 | stand);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return { wert: ((t ^ (t >>> 14)) >>> 0) / 4294967296, stand };
  }

  // Zufälliger Gegenstandstyp. Liefert { typ, stand }.
  function zufallsTyp(stand) {
    const z = zufallszahl(stand);
    const typen = Object.keys(GEGENSTAENDE);
    return { typ: typen[Math.floor(z.wert * typen.length)], stand: z.stand };
  }

  // Alle Gegenstände im Raum ('g'), Typ zufällig. Liefert { gegenstaende, stand }.
  function gegenstaendeImRaum(kacheln, stand) {
    const gegenstaende = [];
    for (let j = 0; j < kacheln.length; j++) {
      for (let i = 0; i < kacheln[j].length; i++) {
        if (kacheln[j][i] !== "g") continue;
        const z = zufallsTyp(stand);
        stand = z.stand;
        gegenstaende.push({ id: gegenstaende.length, typ: z.typ, x: i + 0.5, y: j + 0.5 });
      }
    }
    return { gegenstaende, stand };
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
      schaden: s.wurfSchaden, // der Schaden steht beim Wurf fest
    };
    return { spieler: { ...s, abklingzeitWurf: ABKLINGZEIT_WURF }, neu: [geschoss] };
  }

  // Ein Treffer: der Gegner verliert Leben und blinkt.
  function treffe(g, schaden) {
    return { ...g, leben: g.leben - schaden, blinken: GEGNER_BLINKEN };
  }

  // Eine Figur lebt, solange sie mindestens ein Herz hat.
  function lebt(spieler) {
    return spieler.herzen > 0;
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
          // Treffer nur, wenn das Geschoss sich auf den Gegner zubewegt (Skalarprodukt > 0), nicht von ihm weg
          const darauf = (gegner[k].x - x) * g.vx + (gegner[k].y - y) * g.vy > 0;
          if (darauf && gegner[k].leben > 0 && beruehrt({ x, y, radius: g.radius }, { ...gegner[k], radius: typ.radius })) {
            gegner[k] = treffe(gegner[k], g.schaden === undefined ? START_WURF_SCHADEN : g.schaden); // ohne Angabe: Standardschaden
            weg = true;
          }
        }
      }
      if (!weg) uebrig.push({ ...g, x, y });
    }
    return { geschosse: uebrig, gegner };
  }

  // Liegt zwischen den Punkten a und b keine feste Kachel?
  // Wir laufen die Strecke Kachel für Kachel ab (Gitter-Durchlauf): tX und tY sagen, nach welchem
  // Bruchteil der Strecke die nächste senkrechte bzw. waagerechte Kachelkante erreicht wird.
  // Was zuerst kommt, bestimmt die nächste Kachel. Geht die Strecke genau durch einen Eckpunkt,
  // zählen beide Nachbarkacheln: ist eine davon fest, ist die Sicht blockiert.
  function freieSicht(raum, a, b) {
    let i = Math.floor(a.x);
    let j = Math.floor(a.y);
    if (istFest(raum, i, j)) return false;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const schrittX = Math.sign(dx);
    const schrittY = Math.sign(dy);
    const proKachelX = dx === 0 ? Infinity : Math.abs(1 / dx); // Bruchteil der Strecke für eine ganze Kachel
    const proKachelY = dy === 0 ? Infinity : Math.abs(1 / dy);
    let tX = dx === 0 ? Infinity : (dx > 0 ? i + 1 - a.x : a.x - i) * proKachelX;
    let tY = dy === 0 ? Infinity : (dy > 0 ? j + 1 - a.y : a.y - j) * proKachelY;
    const iZiel = Math.floor(b.x);
    const jZiel = Math.floor(b.y);
    const hoechstens = Math.abs(iZiel - i) + Math.abs(jZiel - j); // mehr Kachelwechsel gibt es nie (Sicherung)
    for (let n = 0; n < hoechstens && (i !== iZiel || j !== jZiel); n++) {
      if (Math.abs(tX - tY) < WINZIG) {
        // genau durch die Ecke: beide Nachbarn prüfen, dann diagonal weiter
        if (istFest(raum, i + schrittX, j) || istFest(raum, i, j + schrittY)) return false;
        i += schrittX;
        j += schrittY;
        tX += proKachelX;
        tY += proKachelY;
      } else if (tX < tY) {
        i += schrittX;
        tX += proKachelX;
      } else {
        j += schrittY;
        tY += proKachelY;
      }
      if (istFest(raum, i, j)) return false;
    }
    return true;
  }

  // Schritt 6 im Tick: Der Trefferbereich jedes Schlags trifft jeden Gegner höchstens einmal
  // (die getroffenen ids stehen im Schlag) und nur, wenn keine Wand dazwischen liegt.
  // Liefert { spieler, gegner }.
  function schlagTrifft(raum, spieler, gegner) {
    gegner = gegner.slice();
    const neueSpieler = [];
    for (const s of spieler) {
      if (!s.schlag) {
        neueSpieler.push(s);
        continue;
      }
      const getroffen = s.schlag.getroffen.slice();
      for (let k = 0; k < gegner.length; k++) {
        const g = gegner[k];
        if (getroffen.includes(g.id) || g.leben <= 0) continue;
        if (!beruehrt(s.schlag, { ...g, radius: GEGNERTYPEN[g.typ].radius })) continue;
        if (!freieSicht(raum, s, g)) continue; // Wand oder Tisch dazwischen
        getroffen.push(g.id);
        gegner[k] = treffe(g, s.schlagSchaden);
      }
      neueSpieler.push({ ...s, schlag: { ...s.schlag, getroffen } });
    }
    return { spieler: neueSpieler, gegner };
  }

  // Schritt 7b im Tick: Jeder besiegte Gegner lässt mit DROP_CHANCE einen zufälligen Gegenstand fallen.
  // Je besiegtem Gegner wird einmal gewürfelt (gleiche Anzahl Ziehungen -> gleicher Verlauf).
  // Liefert { gegenstaende, naechsteGegenstandId, zufall }.
  function drops(raum, besiegte, zustand) {
    let gegenstaende = zustand.gegenstaende;
    let id = zustand.naechsteGegenstandId;
    let stand = zustand.zufall;
    for (const g of besiegte) {
      const wurf = zufallszahl(stand);
      stand = wurf.stand;
      if (wurf.wert >= DROP_CHANCE || istFest(raum, Math.floor(g.x), Math.floor(g.y))) continue;
      const art = zufallsTyp(stand);
      stand = art.stand;
      gegenstaende = gegenstaende.concat([{ id: id++, typ: art.typ, x: g.x, y: g.y }]);
    }
    return { gegenstaende, naechsteGegenstandId: id, zufall: stand };
  }

  // Wirkt dieser Gegenstand bei dieser Figur? Nein, wenn die maximale Stufe erreicht ist
  // oder er nur Herzen heilt und sie schon voll sind.
  function wirktBei(typ, s) {
    const d = GEGENSTAENDE[typ];
    if (d.maxStufe !== null && (s.gesammelt[typ] || 0) >= d.maxStufe) return false;
    if (d.wirkung.herzen && !d.wirkung.herzenMax && s.herzen >= s.herzenMax) return false;
    return true;
  }

  // Wendet die Wirkung an: jedes Feld der Wirkung wird auf das Spielerfeld addiert (Herzen höchstens bis herzenMax).
  function wende(typ, s) {
    const wirkung = GEGENSTAENDE[typ].wirkung;
    const neu = { ...s, gesammelt: { ...s.gesammelt, [typ]: (s.gesammelt[typ] || 0) + 1 } };
    for (const feld in wirkung) if (feld !== "herzen") neu[feld] = s[feld] + wirkung[feld];
    if (wirkung.herzen) neu.herzen = Math.min(neu.herzenMax, s.herzen + wirkung.herzen);
    return neu;
  }

  // Schritt 7c im Tick: Lebende Figuren heben Gegenstände auf, die sie berühren.
  // Liefert { spieler, gegenstaende, meldung }; meldung ist die neue Meldung oder die bisherige.
  function aufheben(spieler, gegenstaende, meldung) {
    let uebrig = gegenstaende;
    spieler = spieler.map((s) => {
      if (!lebt(s)) return s;
      for (const gegenstand of uebrig.slice()) {
        if (!beruehrt(s, { x: gegenstand.x, y: gegenstand.y, radius: GEGENSTAND_RADIUS }) || !wirktBei(gegenstand.typ, s)) continue;
        s = wende(gegenstand.typ, s);
        uebrig = uebrig.filter((g) => g.id !== gegenstand.id);
        const d = GEGENSTAENDE[gegenstand.typ];
        meldung = { text: d.name + ": " + d.beschreibung, ticksRest: MELDUNG_DAUER };
      }
      return s;
    });
    return { spieler, gegenstaende: uebrig, meldung };
  }

  // Die Meldung zählt pro Tick herunter und verschwindet bei 0.
  function meldungWeiter(meldung) {
    return meldung && meldung.ticksRest > 1 ? { ...meldung, ticksRest: meldung.ticksRest - 1 } : null;
  }

  // Schritt 8 im Tick: Berührt ein Gegner die Figur und ist sie nicht unverwundbar, verliert sie Herzen.
  function beruehrung(spieler, gegner) {
    return spieler.map((s) => {
      if (!lebt(s)) return s;
      const unverwundbar = Math.max(0, s.unverwundbar - 1);
      const gegenspieler = gegner.find((g) => beruehrt(s, { ...g, radius: GEGNERTYPEN[g.typ].radius }));
      if (unverwundbar > 0 || !gegenspieler) return { ...s, unverwundbar };
      return { ...s, herzen: Math.max(0, s.herzen - GEGNERTYPEN[gegenspieler.typ].schaden), unverwundbar: UNVERWUNDBAR_DAUER };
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
    for (const s of spieler.filter(lebt)) {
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
    const inRaum = gegenstaendeImRaum(kacheln, seed | 0);
    return {
      phase: (optionen && optionen.phase) || "titel", // "titel", "spiel", "pause" oder "vorbei"
      tick: 0,
      sperre: 0, // Ticks, in denen "Run vorbei" noch nicht weiterklickbar ist
      zufall: inRaum.stand, // Stand des Zufalls (mulberry32); jede Ziehung dreht ihn weiter
      raum: { breite: kacheln[0].length, hoehe: kacheln.length, kacheln },
      spieler: [{ x: start.x, y: start.y, radius: SPIELER_RADIUS, tempo: SPIELER_TEMPO, abklingzeitWurf: 0, abklingzeitSchlag: 0, schlag: null,
                  herzen: START_HERZEN, herzenMax: START_HERZEN, unverwundbar: 0,
                  wurfSchaden: START_WURF_SCHADEN, schlagSchaden: START_SCHLAG_SCHADEN, gesammelt: {} }],
      geschosse: [],
      gegenstaende: inRaum.gegenstaende, // [{ id, typ, x, y }]
      naechsteGegenstandId: inRaum.gegenstaende.length,
      meldung: null, // null oder { text, ticksRest }: Einblendung beim Aufheben
      gegner,
      naechsteId: gegner.length, // die nächste freie Gegner-id; wird gebraucht, sobald Gegner im Spiel neu entstehen
    };
  }

  return {
    TICKS_PRO_SEKUNDE: 60,
    SCHLAG_DAUER, // fürs Ausblenden beim Zeichnen
    GEGNERTYPEN, // fürs Zeichnen (Bild, Farbe, Radius)
    GEGENSTAENDE, // fürs Zeichnen (Bild, Farbe)
    GEGENSTAND_RADIUS,
    DROP_CHANCE,

    neuesSpiel,

    tick(zustand, eingaben) {
      // 0. Titelbildschirm und "Run vorbei": nichts bewegt sich, bis bestätigt wird
      if (zustand.phase === "titel") return { ...zustand, phase: bestaetigt(eingaben) ? "spiel" : "titel" };
      if (zustand.phase === "vorbei") {
        // Die Sperre läuft herunter; solange sie läuft, zählt keine Bestätigung (kein versehentliches Weiterklicken)
        const sperre = Math.max(0, zustand.sperre - 1);
        if (zustand.sperre > 0 || !bestaetigt(eingaben)) return { ...zustand, sperre };
        // neuer Run: gleicher Raum, neuer Zufallsstand, sofort im Spiel
        return neuesSpiel(naechsterZufall(zustand.zufall), { raum: zustand.raum.kacheln, phase: "spiel" });
      }
      // 1. Pause
      const pause = pausenSchritt(zustand, eingaben);
      if (pause) return pause;
      // 2. Spieler bewegen
      // (Wer 0 Herzen hat, ist ausgeschieden: keine Bewegung, kein Wurf, kein Schlag.)
      let spieler = zustand.spieler.map((s, nr) => (lebt(s) ? bewege(zustand.raum, s, eingaben && eingaben[nr]) : s));
      // 3. Abklingzeiten, Wurf und Schlag
      let geschosse = zustand.geschosse.slice();
      spieler = spieler.map((s, nr) => {
        if (!lebt(s)) return { ...s, schlag: null };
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
      // 7b. Besiegte lassen vielleicht einen Gegenstand fallen
      const fallen = drops(zustand.raum, nahkampf.gegner.filter((g) => g.leben <= 0), zustand);
      // 7c. Gegenstände aufheben; die Meldung zählt herunter
      const gesammelt = aufheben(nahkampf.spieler, fallen.gegenstaende, meldungWeiter(zustand.meldung));
      // 8. Berührung kostet Herzen
      spieler = beruehrung(gesammelt.spieler, lebende);
      const vorbei = spieler.every((s) => !lebt(s));
      const phase = vorbei ? "vorbei" : zustand.phase;
      const sperre = vorbei ? VORBEI_SPERRE : zustand.sperre;
      return { ...zustand, phase, sperre, tick: zustand.tick + 1, spieler, geschosse: flug.geschosse, gegner: lebende,
               gegenstaende: gesammelt.gegenstaende, naechsteGegenstandId: fallen.naechsteGegenstandId, zufall: fallen.zufall, meldung: gesammelt.meldung };
    },
  };
})();

if (typeof module !== "undefined") module.exports = Kern;
