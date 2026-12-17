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

  // Spieler: Startwerte
  const SPIELER_RADIUS = 0.3;
  const SPIELER_TEMPO = 0.08; // Kacheln pro Tick
  const START_HERZEN = 3;

  // Nahkampf
  const SCHLAG_DAUER = 8; // Ticks, die der Trefferbereich besteht
  const SCHLAG_ABKLINGZEIT = 30; // Ticks bis zum nächsten möglichen Schlag
  const SCHLAG_RADIUS = 0.5; // Radius des Trefferbereichs
  const SCHLAG_ABSTAND = 0.7; // Abstand seiner Mitte von der Figurmitte

  const GEGNER_BLINKEN = 10; // Ticks Aufblinken nach einem Treffer
  const WURF_SCHADEN = 1;
  const SCHLAG_SCHADEN = 2;
  const UNVERWUNDBAR_DAUER = 60; // Ticks nach einem Treffer auf die Figur
  const VORBEI_SPERRE = 45; // Ticks, in denen "Run vorbei" nicht bestätigt werden kann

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
            gegner[k] = treffe(gegner[k], WURF_SCHADEN);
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
        gegner[k] = treffe(g, SCHLAG_SCHADEN);
      }
      neueSpieler.push({ ...s, schlag: { ...s.schlag, getroffen } });
    }
    return { spieler: neueSpieler, gegner };
  }

  // Schritt 8 im Tick: Berührt ein Gegner die Figur und ist sie nicht unverwundbar, verliert sie Herzen.
  function beruehrung(spieler, gegner) {
    return spieler.map((s) => {
      if (!lebt(s)) return s;
      const unverwundbar = Math.max(0, s.unverwundbar - 1);
      // Ein Gegner, der am Rand der Figur steht (Abstand = Summe der Radien), berührt sie noch
      const gegenspieler = gegner.find((g) => Math.hypot(s.x - g.x, s.y - g.y) <= s.radius + GEGNERTYPEN[g.typ].radius + 1e-6);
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

  // Breitensuche (BFS) auf dem Kachelraster: Wie kommt man von Kachel "von" nach Kachel "nach"?
  // Idee: Wir besuchen zuerst alle Kacheln mit 1 Schritt Abstand, dann alle mit 2 Schritten usw.
  // (eine Warteschlange, die vorne leert und hinten füllt). Wer eine Kachel zuerst erreicht,
  // hat den kürzesten Weg; wir merken uns pro Kachel, von wo wir kamen ("vorher").
  // Danach gehen wir vom Ziel rückwärts bis direkt vor den Start und kennen den ersten Schritt.
  // Die Reihenfolge der Nachbarn ist fest (rechts, links, unten, oben, dann die Diagonalen),
  // damit das Ergebnis immer gleich ist. Eine Diagonale gilt nur, wenn beide Kacheln daneben
  // frei sind – so schneidet niemand eine Tischecke. Liefert { i, j } oder null (kein Weg).
  const NACHBARN = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  function erstesWegstueck(raum, von, nach) {
    if (istFest(raum, nach.i, nach.j)) return null;
    const schluessel = (i, j) => j * raum.breite + i;
    const vorher = new Map([[schluessel(von.i, von.j), null]]);
    const warteschlange = [von];
    for (let n = 0; n < warteschlange.length; n++) {
      const k = warteschlange[n];
      if (k.i === nach.i && k.j === nach.j) break;
      for (const [di, dj] of NACHBARN) {
        const i = k.i + di;
        const j = k.j + dj;
        if (istFest(raum, i, j) || vorher.has(schluessel(i, j))) continue;
        if (di !== 0 && dj !== 0 && (istFest(raum, k.i + di, k.j) || istFest(raum, k.i, k.j + dj))) continue;
        vorher.set(schluessel(i, j), k);
        warteschlange.push({ i, j });
      }
    }
    let schritt = vorher.has(schluessel(nach.i, nach.j)) ? nach : null;
    while (schritt && vorher.get(schluessel(schritt.i, schritt.j)) !== null) {
      const davor = vorher.get(schluessel(schritt.i, schritt.j));
      if (davor.i === von.i && davor.j === von.j) return schritt;
      schritt = davor;
    }
    return null; // nach === von (kein Schritt nötig) oder unerreichbar
  }

  // Kann ein Quadrat mit Radius r geradeaus von a nach b laufen? Wir prüfen die Sichtlinien der vier
  // Ecken (ein wenig nach innen gerückt, damit bündiges Anliegen an einer Wand nicht als Hindernis zählt).
  function freierWeg(raum, a, b, r) {
    const q = r - 0.01;
    return [[-q, -q], [q, -q], [-q, q], [q, q]].every(([ox, oy]) =>
      freieSicht(raum, { x: a.x + ox, y: a.y + oy }, { x: b.x + ox, y: b.y + oy }));
  }

  // Ein Schritt von g auf den Punkt "ziel" zu: höchstens "laenge" weit, Wände halten ihn auf.
  function geheAuf(raum, g, typ, ziel, laenge) {
    const abstand = Math.hypot(ziel.x - g.x, ziel.y - g.y);
    const schritt = Math.min(laenge, abstand);
    if (schritt <= 0) return { x: g.x, y: g.y };
    const p = schiebe(raum, g.x, g.y, typ.radius, ((ziel.x - g.x) / abstand) * schritt, 0);
    return schiebe(raum, p.x, p.y, typ.radius, 0, ((ziel.y - g.y) / abstand) * schritt);
  }

  // Muster "verfolger": läuft zur nächsten lebenden Figur.
  // Ist der Weg frei, geht es geradeaus – aber nur bis an den Rand der Figur (Radien zusammen),
  // nicht in ihre Mitte. Sonst folgt es dem Weg der Breitensuche von Kachelmitte zu Kachelmitte.
  // Gibt es keinen Weg, bleibt es stehen.
  // Jedes Muster bekommt (raum, gegner, typ, spieler) und liefert die neue Position { x, y }.
  function verfolger(raum, g, typ, spieler) {
    let ziel = null;
    for (const s of spieler.filter(lebt)) {
      if (!ziel || Math.hypot(s.x - g.x, s.y - g.y) < Math.hypot(ziel.x - g.x, ziel.y - g.y)) ziel = s;
    }
    if (!ziel) return { x: g.x, y: g.y };
    const von = { i: Math.floor(g.x), j: Math.floor(g.y) };
    const nach = { i: Math.floor(ziel.x), j: Math.floor(ziel.y) };
    if ((von.i === nach.i && von.j === nach.j) || freierWeg(raum, g, ziel, typ.radius)) {
      const rest = Math.hypot(ziel.x - g.x, ziel.y - g.y) - (typ.radius + ziel.radius);
      return rest > 0 ? geheAuf(raum, g, typ, ziel, Math.min(typ.tempo, rest)) : { x: g.x, y: g.y };
    }
    const weg = erstesWegstueck(raum, von, nach);
    if (!weg) return { x: g.x, y: g.y };
    return geheAuf(raum, g, typ, { x: weg.i + 0.5, y: weg.j + 0.5 }, typ.tempo);
  }
  // Muster-Tabelle: Name im Gegnertyp -> Funktion. Spätere Muster kommen hier dazu.
  const MUSTER = { verfolger };

  // Feste Richtungen für den Fall, dass zwei Gegner genau übereinander stehen (Auswahl nach den ids).
  const AUSWEICH_RICHTUNGEN = [[1, 0], [0, 1], [Math.SQRT1_2, Math.SQRT1_2], [Math.SQRT1_2, -Math.SQRT1_2]];

  // Gegner stoßen sich ab: Überlappen sich zwei Kreise, rückt jeder die halbe Überlappung weg.
  // Das Wegrücken läuft über schiebe, schiebt also nie in eine Wand oder einen Tisch.
  function stosseAb(raum, gegner) {
    gegner = gegner.slice();
    for (let a = 0; a < gegner.length; a++) {
      for (let b = a + 1; b < gegner.length; b++) {
        const A = gegner[a];
        const B = gegner[b];
        const ra = GEGNERTYPEN[A.typ].radius;
        const rb = GEGNERTYPEN[B.typ].radius;
        const abstand = Math.hypot(B.x - A.x, B.y - A.y);
        if (abstand >= ra + rb) continue;
        const [rx, ry] = abstand > 0
          ? [(B.x - A.x) / abstand, (B.y - A.y) / abstand]
          : AUSWEICH_RICHTUNGEN[(A.id + B.id) % AUSWEICH_RICHTUNGEN.length];
        const halb = (ra + rb - abstand) / 2;
        const pa = schiebe(raum, A.x, A.y, ra, -rx * halb, 0);
        const pb = schiebe(raum, B.x, B.y, rb, rx * halb, 0);
        gegner[a] = { ...A, ...schiebe(raum, pa.x, pa.y, ra, 0, -ry * halb) };
        gegner[b] = { ...B, ...schiebe(raum, pb.x, pb.y, rb, 0, ry * halb) };
      }
    }
    return gegner;
  }

  // Schritt 4 im Tick: alle Gegner bewegen, danach auseinanderschieben.
  function bewegeGegner(raum, gegner, spieler) {
    return stosseAb(raum, gegner.map((g) => {
      const typ = GEGNERTYPEN[g.typ];
      return { ...g, ...MUSTER[typ.muster](raum, g, typ, spieler), blinken: Math.max(0, g.blinken - 1) };
    }));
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
      sperre: 0, // Ticks, in denen "Run vorbei" noch nicht weiterklickbar ist
      zufall: seed | 0, // Stand des Zufalls; wird gebraucht, sobald etwas zufällig passiert
      raum: { breite: kacheln[0].length, hoehe: kacheln.length, kacheln },
      spieler: [{ x: start.x, y: start.y, radius: SPIELER_RADIUS, tempo: SPIELER_TEMPO, abklingzeitWurf: 0, abklingzeitSchlag: 0, schlag: null,
                  herzen: START_HERZEN, herzenMax: START_HERZEN, unverwundbar: 0 }],
      geschosse: [],
      gegner,
      naechsteId: gegner.length, // die nächste freie Gegner-id; wird gebraucht, sobald Gegner im Spiel neu entstehen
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
      // 8. Berührung kostet Herzen
      spieler = beruehrung(nahkampf.spieler, lebende);
      const vorbei = spieler.every((s) => !lebt(s));
      const phase = vorbei ? "vorbei" : zustand.phase;
      const sperre = vorbei ? VORBEI_SPERRE : zustand.sperre;
      return { ...zustand, phase, sperre, tick: zustand.tick + 1, spieler, geschosse: flug.geschosse, gegner: lebende };
    },
  };
})();

if (typeof module !== "undefined") module.exports = Kern;
