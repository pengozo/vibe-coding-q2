// Spielkern: reine Logik ohne Zeichnen, ohne Tastatur, ohne echte Zeit.
// Zustand + Eingaben -> neuer Zustand.
// Alles steckt in einer Funktion, damit Hilfsnamen im Browser nicht global werden.
const Kern = (function () {
  // Der Raum im Spiel: '#' = Wand, 'o' = Hindernis (Tisch), '.' = Boden, 'S' = Startfeld (Boden),
  // 'v' = Vokabelheft (Gegner, Boden darunter), 'k' = Kopierer, 'w' = Kolben, 'a' = Spitzer (Gegner), 'g' = Gegenstand (Boden darunter, Typ zufällig aus dem Seed),
  // 'q' = gekipptes Pult (#62): entsteht im Spiel aus einem Tisch 'o' (Pult kippen), nie in Raumvorlagen,
  // 'T' = Tür im Rand des Raums (geschlossen, solange Gegner leben; führt in den Nachbarraum)
  // 'X' = Ausgangstür in der Wand des Ausgangsraums (zu wie 'T'; offen führt sie in den Sieg), 'B' = Endgegner (Boden darunter)
  const SPIELRAUM = [
    "####################",
    "#..................#",
    "#....o.........o.v.#",
    "#...............g..#",
    "#......oo..........#",
    "#...........v......T",
    "#..S....o..........#",
    "#..................#",
    "#..g.......oo......#",
    "#...............v..#",
    "#..................#",
    "####################",
  ];

  // Das feste Mini-Stockwerk: Räume mit Gitterposition { x, y } (x nach rechts, y nach unten).
  // Zwei Räume sind Nachbarn, wenn ihre Gitterpositionen nebeneinander liegen; die Tür 'T' sitzt
  // am Rand zum Nachbarn und gegenüber im Nachbarraum noch einmal. Das erste Feld 'S' ist der Start.
  //   [A][B][C]
  //      [D]
  const MINI_STOCKWERK = [
    { gitter: { x: 0, y: 0 }, kacheln: SPIELRAUM },
    { gitter: { x: 1, y: 0 }, kacheln: [
      "####################",
      "#..................#",
      "#..o...........o...#",
      "#..................#",
      "#......v...........#",
      "T..................T",
      "#..................#",
      "#...........v......#",
      "#...o..............#",
      "#..............k...#",
      "#..................#",
      "##########T#########",
    ] },
    { gitter: { x: 2, y: 0 }, kacheln: [
      "####################",
      "#..................#",
      "#..................#",
      "#.......o.......g..#",
      "#..................#",
      "T......v...........#",
      "#............a.....#",
      "#..................#",
      "#..........o.......#",
      "#..................#",
      "#..................#",
      "####################",
    ] },
    { gitter: { x: 1, y: 1 }, kacheln: [
      "##########T#########",
      "#..................#",
      "#..g...............#",
      "#..................#",
      "#.......w..........#",
      "#..................#",
      "#..................#",
      "#.............g....#",
      "#..................#",
      "#.....v............#",
      "#..................#",
      "####################",
    ] },
  ];

  // Zweiter Raum zum Ausprobieren der Gegnermuster (Browser: index.html#muster): je ein Gegner jedes Musters.
  const MUSTERRAUM = [
    "####################",
    "#..................#",
    "#....o.........o...#",
    "#.....k............#",
    "#......oo......w...#",
    "#..................#",
    "#..S....o....v.....#",
    "#..................#",
    "#..........oo......#",
    "#.............a....#",
    "#..................#",
    "####################",
  ];

  // === Endgegner „Der Funktionator“ (#85 Teil 1: Lebensbalken, Phasenwechsel, Phase 1; #97 Teil 2: Phase 2, Phase 3, Grafikrechner) ===
  // Alle Werte stehen hier (Zeiten in Ticks, 60 = 1 s; Längen in Kacheln). Die Rechnung steht bei der Funktion funktionator (Muster), funktionatorKette und funktionatorGrenzen.
  // Koordinatensystem der Funktionen: Ursprung in der Raummitte, 1 Einheit = einheit Kacheln, y zeigt nach oben (im Spiel nach unten, darum y_spiel = Mitte − y).
  // Sicherer Weg: eine Funktion kommt nur, wenn funktionPruefung sie annimmt (von jeder freien Kachel liegt eine sichere Kachel höchstens reichweite Kacheln entfernt);
  // sonst wird neu gezogen (höchstens versuche Mal), danach kommt die Ersatzfunktion. Der Kern rechnet dabei nur mit + − × ÷ (Gleichlauf).
  const FUNKTIONATOR = {
    hp: 460, // Leben (im Koop mal koopFaktor je Figur, also 2,5 / 3,75 / 5-fach bei 2 / 3 / 4 Figuren, #90; in einer Schule zusätzlich mal endgegnerLeben der Schule)
    koopFaktor: 1.25, // je Figur, wie bei den anderen Endgegnern (#90)
    phasenGrenzen: [0.66, 0.33], // Phasenwechsel bei 66 % und 33 % der Leben: die Leben stoppen genau dort (gerundet auf ganze Leben)
    unverwundbarTicks: 120, // 2 s unverwundbar nach dem Phasenwechsel
    animationTicks: 40, // so lange läuft die Wechsel-Animation (Blitz und Ring, nur Anzeige)
    ersterAngriff: 90, // Ticks bis zum ersten Angriff (und nach einem Phasenwechsel: Pause = unverwundbarTicks)
    warnTicks: 52, // 0,87 s Gleichung und dünne Warnlinie (die langsamste Figur schafft darin 3,9 Kacheln, siehe reichweite)
    laserTicks: 72, // 1,2 s Laser mit Schaden
    pauseTicks: 36, // 0,6 s Pause nach dem Laser (Phase 1)
    laserBreite: 0.25, // halbe Breite des Lasers: eine Figur wird getroffen, wenn ihr Abstand zum Graphen kleiner ist als laserBreite + ihr Radius
    schaden: 1, // Herzen je Treffer (Laser und Berührung)
    tempo: 0.03, // Kacheln je Tick beim Hin-und-her-Laufen
    radius: 0.9,
    bahnY: 3, // Höhe der Bahn oben im Raum (Spielkoordinate; so bleibt die ganze Figur unter dem Lebensbalken sichtbar)
    randX: 2.5, // so nah kommt die Mitte des Bosses an die linke und rechte Wand
    einheit: 1, // 1 Einheit im Koordinatensystem = 1 Kachel
    abtastSchritt: 0.1, // Abstand der Punkte des Graphen in x (Einheiten)
    sicherRand: 0.2, // Kachelmitte gilt als sicher ab laserBreite + Figurradius + sicherRand Abstand zum Graphen (und unterhalb der Bahn des Bosses)
    reichweite: 3.2, // Luftlinie (Kacheln) bis zur nächsten sicheren Kachelmitte; die langsamste Figur (Tempo 0,076) schafft in warnTicks 3,9 Kacheln
    sicherAnteil: 0.4, // mindestens dieser Anteil der freien Kacheln ist sicher
    mindestGefahr: 16, // der Laser bedroht mindestens so viele Kacheln (sonst wäre der Angriff kaum zu sehen)
    versuche: 20,
    geraden: { m: [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2], b: [-3, -2, -1, 0, 1, 2, 3] }, // y = mx + b
    parabeln: { a: [-1, -0.5, -0.25, 0.25, 0.5, 1], h: [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5], k: [-4, -3, -2, -1, 0, 1, 2, 3, 4] }, // y = a(x − h)² + k
    ersatz: { gerade: { art: "gerade", m: 0, b: -2 }, parabel: { art: "parabel", a: 0.25, h: 0, k: -4 } }, // sicher in jedem leeren Raum dieser Größe (Test)
    zielVersuche: 14, // Stehenbleiben wird bestraft: so viele der Versuche nimmt er nur Funktionen, die gerade eine Figur treffen würden (dann irgendeine faire)
    wiederholTicks: 20, // findet er keinen fairen Angriff (Phase 2 und 3), wartet er so lange und versucht es neu (kein Angriff ist immer sicher)
    // Phase 2 (Teleport): Zielort teleportVorlauf Ticks vorher sichtbar (mindestens 0,7 s), mindestens teleportAbstand von jeder Figur; steht beim Sprung eine Figur
    // näher als teleportMin am Ziel, fällt der Sprung aus. teleportRand: Abstand der Bossmitte zur Wand; kernAbstand: Abstand zur Raummitte (dort sitzt der Kern).
    teleportVorlauf: 48, teleportAbstand: 4.5, teleportMin: 2.5, teleportRand: 3.5, kernAbstand: 3,
    sinus: { a: [1, 1.5, 2, 2.5], b: [0.5, 0.75, 1, 1.5], d: [-3, -2, -1, 0, 1, 2, 3] }, // y = a·sin(bx) + d
    hyperbel: { a: [-4, -2, -1, 1, 2, 4], h: [-4, -3, -2, -1, 0, 1, 2, 3, 4], k: [-3, -2, -1, 0, 1, 2, 3] }, // y = a/(x − h) + k (Polstelle bei x = h)
    // Ableiten (x³ mit leuchtendem Kern): jeder Treffer auf den Kern leitet ab (höchstens einmal je kernSperre Ticks); die Kette im eigenen Maßstab ketteEinheit
    // (sonst läge y = 6 außerhalb des Raums). Bei 0 verliert der Boss kernAbzug seiner Höchstleben (an der Phasengrenze gestoppt). Nach kernDauer Ticks verlischt der Kern.
    kette: [{ art: "potenz", a: 1, n: 3 }, { art: "potenz", a: 3, n: 2 }, { art: "potenz", a: 6, n: 1 }, { art: "potenz", a: 6, n: 0 }, { art: "potenz", a: 0, n: 0 }],
    ketteEinheit: 0.75, kernDauer: 720, kernSperre: 20, kernAbzug: 0.05, kernRadius: 0.45,
    // Helfer (nur Phase 2): nach jedem helferTakt-ten Angriff einer (nicht zwischen zwei schnellen), abwechselnd Plus und Geteilt, höchstens helferMax + (Figuren − 1) gleichzeitig (der Kern zählt mit).
    // Feste Leben (ohne Schulfaktor); Geteilt spaltet sich beim Tod einmal in zwei mit je geteiltHaelfte Leben. Keine Erfahrung, keine Münzen, keine Funde.
    // Koop (#90, #97): je weitere lebende Figur ist die Pause in Phase 1 und 2 um koopPause kürzer (höchstens bis koopPauseMin, nie kürzer als der Teleport-Vorlauf),
    // und in Phase 2 kommt nach jedem Angriff ein Helfer (koopHelferTakt), höchstens helferMax + koopHelferPlus je weitere Figur. Phase 3 bleibt (Explosion alle 10 s). Das Einzelspiel ändert sich nicht.
    // Ab koopPaarAb lebenden Figuren schießt er auch in Phase 1 und 2 zwei Funktionen zugleich (auf zwei Figuren gezielt, zusammen fair geprüft wie in Phase 3).
    koopPause: 0.2, koopPauseMin: 0.5, koopHelferTakt: 1, koopHelferPlus: 2, koopPaarAb: 3,
    helferTakt: 2, helferMax: 3, plusLeben: 6, plusTempo: 0.045, geteiltLeben: 8, geteiltHaelfte: 3, geteiltTempo: 0.03,
    // Phase 3 (Endspurt): der Boss schwebt mit mitteTempo in die Raummitte (dabei ohne Berührung) und bleibt dort. Zahlen kreisen um ihn (zahlen Stück, Abstand
    // ringRadius, Radius zahlRadius, ringTempo Bogenmaß je Tick); das Koordinatensystem dreht sich in den Pausen um drehTempo je Tick (beim Angriff steht es still).
    // Nach einer Explosion (Fläche zwischen der ersten Funktion und der x-Achse, in der Warnzeit schraffiert, beim Laserbeginn explosionTicks lang Schaden) nimmt der Boss
    // doppeltTicks lang doppeltFaktor-fachen Schaden.
    mitteTempo: 0.1, zahlen: 6, zahlWerte: [1, 2, 3, 4, 5, 6], ringRadius: 2.4, zahlRadius: 0.3, ringTempo: 0.012,
    drehTempo: 0.003, pause3: 30, explosionTicks: 24, doppeltTicks: 180, doppeltFaktor: 2, flaecheSchritt: 0.05,
    // Programm der Phasen (#117): "folge" in GEGNERTYPEN.funktionator.phasen, reihum ("runde" zählt, ein Phasenwechsel beginnt von vorn):
    //   "paar": zwei Funktionen zugleich; "explosion": dazu explodiert die Fläche der ersten; "sinus", "hyperbel": eine Funktion, deren Graph wandert, solange der Laser brennt;
    //   "drehen": eine Funktion, das Koordinatensystem dreht sich beim Laser weiter; "schnell": eine Funktion, kurze Warnung, kurzer Laser; "einsetzen": eine Zahl fehlt (siehe unten);
    //   "ableitung": x³ mit leuchtendem Kern; "muede": nach der Klausur (sechsmal "schnell") ist er muedeTicks lang erschöpft und nimmt doppelten Schaden.
    // Arten der Funktionen je Schritt, reihum (paarNr zählt); bei "explosion" nur Sinus und Gerade als erste (die Fläche einer Parabel ist fast nie fair).
    paare1: [["gerade", "parabel"], ["parabel", "gerade"], ["gerade", "gerade"]], explosion1: [["gerade", "parabel"], ["gerade", "gerade"]],
    paare: [["gerade", "parabel"], ["parabel", "hyperbel"], ["sinus", "gerade"], ["sinus", "hyperbel"]], explosion3: [["sinus", "gerade"], ["gerade", "sinus"], ["gerade", "parabel"]],
    schnellArten: ["gerade", "sinus", "parabel", "hyperbel"], schnellWarn: 42, schnellLaser: 22, schnellPause: 8, schnellReichweite: 2.4,
    muedeTicks: 240,
    // Wandern und Drehen: der Weg des Graphen steht in der Warnzeit fest (Pfeile zeigen ihn), und die Prüfung auf den sicheren Weg nimmt den ganzen Weg (Stellen im Abstand wegSchritt).
    // wanderWeg Kacheln nach links oder rechts; drehWeg Bogenmaß (am Rand langsamer als die langsamste Figur). wegVersuche je Tick, höchstens wegTicks Ticks lang, sonst fällt der Schritt aus.
    wanderWeg: 3, drehWeg: 0.5, wegSchritt: 0.4, wegVersuche: 3, wegTicks: 14, wegAnteil: 0.3, drehArten: ["gerade", "parabel", "sinus"],
    // Einsetzen: in der Gleichung fehlt eine Zahl, drei Zahlen liegen auf dem Boden (wahlTicks lang). Wer sich auf eine stellt, setzt sie ein. Genau eine führt den Graphen durch den
    // Boss: dann trifft er sich selbst (selbstAbzug seiner Höchstleben), und die Figuren trifft dieser Laser nicht. Sonst, oder wenn niemand wählt, schießt er damit und wirft dazu einen Ring aus Ziffern.
    wahlTicks: 210, wahlRadius: 0.55, wahlAbstand: 3.5, selbstAbzug: 0.05, falschAbstand: 1.7,
    einsetzen: [{ art: "gerade", feld: "m", werte: [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2] }, { art: "gerade", feld: "b", werte: [-4, -3, -2, -1, 0, 1, 2, 3, 4] },
                { art: "parabel", feld: "a", werte: [-1, -0.5, -0.25, 0.25, 0.5, 1] }, { art: "parabel", feld: "k", werte: [-4, -3, -2, -1, 0, 1, 2, 3, 4] }],
    // Hände: beginnt ein Laser (nicht bei "schnell"; bei jedem jede-ten, im Easy Mode bei jedem zweiten), zielt er mit beiden Händen auf jede lebende Figur (handVorlauf Ticks gestrichelte Bahn) und schießt handZahl Ziffern je Hand hintereinander,
    // die auf dem Graphen der Handfunktion fliegen: "gerade" (y = x), "bogen" (Parabeln von links und rechts, die sich an der Figur treffen), "welle" (Sinus, gegeneinander versetzt).
    hand: { vorlauf: 30, takt: 5, zahl: 5, tempo: 0.13, radius: 0.15, seite: 0.95, hoehe: 0.35, bogen: 1.5, welle: { a: 0.9, b: 1.2 }, mindest: 2.5, jede: 1 },
    // Ringe aus Ziffern (ringZahl Stück): nach einem Teleport, nach einer falschen Zahl und wenn die Fläche explodiert ist; Phase 3: die sechs Zahlen im Kreis fliegen nach jedem großen Angriff nach außen
    // (ringVorlauf Ticks blinken sie), nach ringLeer Ticks sind neue da (die letzten ringWachs Ticks sieht man sie wachsen).
    ringZahl: 14, zifferTempo: 0.09, ringVorlauf: 30, ringLeer: 110, ringWachs: 45,
    faecher: { zahl: 5, winkel: 0.26, tempo: 0.12 }, // Fächer aus Ziffern auf eine Figur, wenn ein schneller Laser beginnt
    explosionVersuche: 40,
  };
  // Welle des Grafikrechners (#97, Beute des Funktionators): eigene Flieger schwingen quer zur Flugrichtung, Auslenkung amplitude Kacheln, frequenz Bogenmaß je Tick.
  const WELLE = { amplitude: 0.45, frequenz: 0.25 };
  // Testraum (index.html#funktionator): der Funktionator 'F' oben, die Figur unten, Ausgang rechts (aus Schule 1 führt er wie jeder Ausgang in Schule 2)
  const FUNKTIONATOR_RAUM = [
    "####################",
    "#..................#",
    "#..................#",
    "#........F.........#",
    "#..................#",
    "#..................#",
    "#..................X",
    "#..................#",
    "#..................#",
    "#........S.........#",
    "#..................#",
    "####################",
  ];

  // Gegnertypen: ein neuer Gegner ist ein neuer Eintrag hier (Muster: siehe MUSTER weiter unten).
  // Verstärkte Variante (#32): "elite" am Typ; der Gegner trägt dann elite: true (gezogen beim Raumaufbau, Anteil: SCHULEN[i].eliteAnteil).
  //   leben: Faktor auf die Leben (aufgerundet); erfahrung: Erfahrung beim Besiegen (statt erfahrung des Typs); dazu je Typ ein Zusatzmuster:
  //   teilt (Vokabelheft): so viele kleine Hefte (1 Leben, ohne Verstärkung) bleiben beim Tod; faecher/winkel (Kopierer): so viele Geschosse
  //   im Abstand winkel (Bogenmaß) statt einem; tempo (Kolben): Faktor auf das Tempo; stuerme/zweiterVorlauf (Spitzer): so viele Stürme
  //   hintereinander, vor jedem weiteren zielt er zweiterVorlauf Ticks auf die Figur, wo sie dann steht. Ein Typ ohne "elite" wird nie verstärkt.
  // Umherstreifen (#46): ein Typ mit "sichtweite" (Kacheln) bemerkt die nächste lebende Figur nur mit freier Sicht und höchstens so weit (oder wenn sie ihn trifft);
  //   bis dahin streift er (siehe STREIFEN und streife) mit streifTempo mal tempo (hat der Typ kein Tempo, mit streifTempo mal streifGrund). Verliert er die Figur,
  //   bleibt er noch "vergessen" Ticks aufmerksam (läuft ihr nach) und streift dann wieder. Ohne "sichtweite" (Kolben: streift immer, Endgegner) gilt das nicht.
  const GEGNERTYPEN = {
    vokabelheft: { name: "Vokabelheft", muster: "verfolger", leben: 3, tempo: 0.035, radius: 0.3,
                   schaden: 1, farbe: "#c0392b", bild: "gegner/vokabelheft", erfahrung: 1,
                   sichtweite: 9, vergessen: 240, streifTempo: 0.5,
                   elite: { leben: 1.5, erfahrung: 2, teilt: 2 } },
    // Fernkämpfer: hält Abstand (abstand), wirft bei freier Sicht bis reichweite alle abklingzeit Ticks Geschosse.
    kopierer: { name: "Kopierer", muster: "fernkaempfer", leben: 2, tempo: 0.03, radius: 0.3,
                schaden: 1, farbe: "#7f8c9a", bild: "gegner/kopierer", erfahrung: 2,
                sichtweite: 9, vergessen: 240, streifTempo: 0.5,
                abstand: 3, reichweite: 6, abklingzeit: 40, geschossTempo: 0.13, geschossRadius: 0.12,
                elite: { leben: 1.5, erfahrung: 4, faecher: 3, winkel: 0.3 } },
    // Wanderer: läuft zufällig; wechselt die Richtung nach richtungsdauer + (0 bis richtungsspanne) Ticks oder an der Wand.
    kolben: { name: "Kolben", muster: "wanderer", leben: 2, tempo: 0.03, radius: 0.3,
              schaden: 1, farbe: "#2e9e6b", bild: "gegner/kolben", erfahrung: 1,
              richtungsdauer: 40, richtungsspanne: 60,
              elite: { leben: 1.5, erfahrung: 2, tempo: 1.6 } },
    // Ansturm: wartet, zielt vorlauf Ticks (sichtbar), stürmt mit ansturmTempo höchstens ansturmDauer Ticks, erholt sich erholung Ticks.
    spitzer: { name: "Spitzer", muster: "ansturm", leben: 3, tempo: 0, radius: 0.3,
               schaden: 1, farbe: "#8e5bb5", bild: "gegner/spitzer", erfahrung: 3,
               sichtweite: 8, vergessen: 240, streifTempo: 0.5, streifGrund: 0.04, // tempo ist 0 (er steht): beim Streifen gilt streifGrund * streifTempo
               reichweite: 7, vorlauf: 35, ansturmTempo: 0.2, ansturmDauer: 40, erholung: 60,
               elite: { leben: 1.5, erfahrung: 5, stuerme: 2, zweiterVorlauf: 20 } },
    // Neue Gegner der Schule 2 (#31); nur in den Themen der Schule 2 (siehe THEMEN). "platzhalter" ist die Zeichnung, bis es Bilder gibt (form, buchstabe).
    // Strahler: läuft langsam auf die Figur zu; hat er freie Sicht (höchstens reichweite), legt er einen Lichtkegel (zone, Radius zoneRadius) auf ihren Platz,
    // zielt vorlauf Ticks (kein Schaden, der Kegel bleibt liegen) und strahlt dann strahlDauer Ticks (Schaden im Kegel); danach pause Ticks Ruhe.
    beamer: { name: "Beamer", muster: "strahler", leben: 3, tempo: 0.02, radius: 0.3,
              schaden: 1, farbe: "#f2c94c", bild: "gegner/beamer", erfahrung: 3,
              platzhalter: { form: "kasten", buchstabe: "B" },
              sichtweite: 10, vergessen: 240, streifTempo: 0.6,
              reichweite: 8, zoneRadius: 1.3, vorlauf: 50, strahlDauer: 20, pause: 70 },
    // Hüpfer: wackelt vorlauf Ticks auf der Stelle (zeigt die Richtung), rollt dann los, wird bis zum vollen "tempo" schneller (anlauf = Anteil des
    // Tempos am Start, beschleunigung = Ticks bis zum vollen Tempo), prallt an Wänden ab und ruht nach pralle Prallen erholung Ticks.
    basketball: { name: "Basketball", muster: "huepfer", leben: 2, tempo: 0.15, radius: 0.3,
                  schaden: 1, farbe: "#e67e22", bild: "gegner/basketball", erfahrung: 2,
                  platzhalter: { form: "kugel", buchstabe: "U" },
                  sichtweite: 9, vergessen: 240, streifTempo: 0.3,
                  vorlauf: 40, anlauf: 0.3, beschleunigung: 45, pralle: 4, rollMax: 300, erholung: 70,
                  tempoMax: 0.2 }, // tempoMax: so schnell rollt er auch mit Ebenen- und Schul-Faktor höchstens (Kacheln je Tick; die Figur läuft etwa 0,08)
    // Kleckser: läuft auf die Figur zu und lässt alle kleckseAlle Ticks eine Lache (Radius lachenRadius, höchstens lachenMax) fallen:
    // lachen = [{ x, y, vor, rest }]; vor Ticks Vorlauf (nur der Rand zeigt sich, kein Schaden), dann rest Ticks Schaden. Besiegt = die Lachen sind weg.
    farbtopf: { name: "Farbtopf", muster: "kleckser", leben: 3, tempo: 0.028, radius: 0.3,
                schaden: 1, farbe: "#27a3a3", bild: "gegner/farbtopf", erfahrung: 2,
                platzhalter: { form: "topf", buchstabe: "F" },
                sichtweite: 9, vergessen: 240, streifTempo: 0.5,
                kleckseAlle: 70, lachenVorlauf: 30, lachenDauer: 200, lachenMax: 4, // lachenMax greift im Spiel nie: je Lache vergehen 230 Ticks, es kommt alle 70 eine, also höchstens 4 gleichzeitig; es ist die Sicherung
                lachenRadius: 0.55 },
    // Neue Gegner der Schule 3 (#75); nur in den Themen der Schule 3 (Musik, Chemie, Bibliothek, siehe THEMEN). Alle mit "elite" (#32).
    // Flatterer: fliegt in einer Wellenlinie (quer zur Richtung zur Figur mit welleTempo, welleRate Bogenmaß je Tick), hält abstand Kacheln Abstand und wirft
    // in einem festen Takt Noten: taktLaenge Ticks je Takt, je Takt ein Wurf bei jedem Tick aus "schlaege" (die Zählung beginnt bei taktStart; gleiche Wurfzeiten in jedem Takt).
    // Geworfen wird nur bei freier Sicht und höchstens reichweite weit. Verstärkt: faecher Noten im Winkel winkel.
    notenblatt: { name: "Notenblatt", muster: "flatterer", leben: 2, tempo: 0.03, radius: 0.3,
                  schaden: 1, farbe: "#e8e1c8", bild: "gegner/notenblatt", erfahrung: 2,
                  platzhalter: { form: "blatt", buchstabe: "N" },
                  sichtweite: 10, vergessen: 240, streifTempo: 0.5,
                  abstand: 3.5, reichweite: 7, welleTempo: 0.04, welleRate: 0.09,
                  taktLaenge: 96, taktStart: 40, schlaege: [0, 24, 72], stimmen: [0, 84, 56, 44], noteWelle: { a: 0.55, b: 1.5 }, geschossTempo: 0.1, geschossRadius: 0.12,
                  elite: { leben: 1.5, erfahrung: 4, faecher: 3, winkel: 0.35 } },
    // Platzer: läuft auf die Figur zu; bemerkt er sie in zuendAbstand Kacheln Nähe (freie Sicht), warnt er warnDauer Ticks (sichtbar, er läuft weiter) und platzt dann:
    // er verschwindet (ohne Erfahrung, ohne Drop) und lässt eine Pfütze (Radius pfuetzeRadius) zurück: kein Schaden in den ersten pfuetzeVorlauf Ticks (nur der Rand zeigt sich),
    // dann pfuetzeDauer Ticks Schaden. Pfützen liegen in zustand.pfuetzen ([{ x, y, radius, vor, rest }], enden beim Raumwechsel). Verstärkt: pfuetzen Pfützen im Ring
    // (Abstand pfuetzeAbstand) statt einer.
    reagenzglas: { name: "Reagenzglas", muster: "platzer", leben: 2, tempo: 0.045, radius: 0.3,
                   schaden: 1, farbe: "#b6e34a", bild: "gegner/reagenzglas", erfahrung: 2,
                   platzhalter: { form: "glas", buchstabe: "R" },
                   sichtweite: 9, vergessen: 240, streifTempo: 0.5,
                   zuendAbstand: 3, warnDauer: 45, pfuetzeRadius: 1, pfuetzeVorlauf: 12, pfuetzeDauer: 150,
                   elite: { leben: 1.5, erfahrung: 4, pfuetzen: 3, pfuetzeAbstand: 1.1 } },
    // Kipper: steht still; sieht er eine Figur (freie Sicht, höchstens reichweite), legt er eine Linie in ihre Richtung (Länge laenge Kacheln, Breite 2 * kippRadius, endet an einer Wand)
    // und zeigt sie vorlauf Ticks als Schatten (kein Schaden, die Figur kann hinauslaufen), kippt dann kippDauer Ticks (Schaden auf der Linie) und steht nach erholung Ticks wieder auf.
    // linien: [{ x, y, ex, ey }]. Verstärkt: gegenrichtung, die Linie gilt auch in die Gegenrichtung (beide zeigt der Schatten). Der Vorlauf ist nie unter 42 Ticks (0,7 s).
    buecherstapel: { name: "Bücherstapel", muster: "kipper", leben: 4, tempo: 0, radius: 0.35,
                     schaden: 1, farbe: "#8a5a35", bild: "gegner/buecherstapel", erfahrung: 3,
                     platzhalter: { form: "stapel", buchstabe: "S" },
                     reichweite: 7, vorlauf: 54, kippDauer: 18, erholung: 80, laenge: 3.5, kippRadius: 0.45,
                     elite: { leben: 1.5, erfahrung: 5, gegenrichtung: true } },
    // Endgegner (Ausgangsraum, immer ein leerer Raum ohne Tische): läuft auf die Figur zu und greift in Abständen mit Mustern aus Geschossen an.
    // Der Kampf hat vier Phasen, bestimmt aus den Leben; "phasen" ist die Reihenfolge, "unter" der Anteil des Maximums, unter dem
    // die Phase beginnt (die erste hat keins: sie gilt ab dem Start). Je Phase:
    //   name, farbe (Balken), toenung (CSS-Filter für das Bild der Glocke), puls (pulsierende Anzeige) – nur fürs Zeichnen;
    //   tempo (Gehtempo), abklingzeit (Ticks zwischen zwei Angriffen), geschossTempo (Tempo der Geschosse);
    //   folge: die Muster, reihum ("art", siehe unten); stossAlle: jeder stossAlle-te Angriff ist ein Ansturm (stossVorlauf Ticks sichtbar
    //   zielen, stossDauer Ticks mit stossTempo, stossErholung Ticks Pause); rufAlle/rufZahl: Helfer (nur wo angegeben);
    //   eintrittRing: beim Wechsel IN die Phase ist die Glocke schutzDauer Ticks lang unverwundbar (Feld "schutz") und wirft zu Beginn
    //   und zur Hälfte einen großen Ring: kurze Atempause und Ansage, kein Dauerschutz.
    // Muster ("art") in der Folge: "ring" (n Geschosse), "faecher" (n Geschosse im Abstand winkel auf die Figur),
    //   "spirale" (zahl Salven im Abstand takt Ticks mit arme Geschossen, je Salve um drehung gedreht; mit gegenlauf kommt eine zweite,
    //   gegenläufige Spirale dazu), "luecken" (zahl Ringe aus n Geschossen im Abstand takt Ticks; je Ring fehlen luecke Geschosse an einer
    //   Stelle, die je Ring um drehung wandert), "finale" (Bullet-Hell: zahl Salven im Abstand takt Ticks; je Salve arme Geschosse einer
    //   Spirale und die der Gegenspirale, jede ringAlle-te Salve ein Ring aus n Geschossen; alle Ebenen lassen eine gemeinsame Lücke von
    //   lueckeHalb Bogenmaß nach jeder Seite frei, die je Salve um lueckeSchritt wandert und alle lueckeUmkehr Salven die Richtung wechselt; ringTempo:
    //   Anteil des Geschosstempos für den Ring; die Lücke beginnt bei der Richtung zur Figur, versetzt um höchstens streuung Bogenmaß, das
    //   gilt auch für "luecken"; im Koop zielt jede neue Serie mit Lücke reihum auf die nächste lebende Figur (Feld "serien" zählt); pause: Ticks Ruhe nach der Serie,
    //   in der die Figur zur neuen Lücke wechseln kann; sie gilt wirklich ganz, nur der Phasenwechsel kappt die Wartezeit auf abklingzeit).
    //
    // Rechnung zu "leben" (Kampfdauer, aus den Datensätzen GEGENSTAENDE und FAEHIGKEITEN; ein Test rechnet sie selbst nach):
    //   voll ausgebaute Figur (inkl. Freischaltungen aus #17):
    //   Wurfschaden 1 + 1 (Stift) + 1 (Scharfer Wurf) + 1 (Taschenrechner) = 4, Wurf alle 20 - 2*2 = 16 Ticks -> 4 / 16 * 60 = 15 pro Sekunde
    //   (am Start 1 / 20 * 60 = 3, also höchstens 5-mal so viel, siehe test/balance.test.js);
    //   Schlagschaden 3 + 2 (Lineal) + 2 (Kräftiger Schlag) + 1 (Zirkel) = 8, Schlag alle 26 Ticks (#38) -> 8 / 26 * 60 = 18,5 pro Sekunde;
    //   zusammen 33,5 pro Sekunde (am Start: 3 + 6,9 = 9,9 pro Sekunde, also gut 3-mal weniger).
    //   leben 740 (vor #38: 650 bei 29 pro Sekunde; mit dem stärkeren Nahkampf mitgewachsen, damit die Mindestdauer bleibt): 740 / 33,5 = 22,1 Sekunden reiner Schaden bei ununterbrochenem Treffen (mindestSekunden: 22), dazu die kurzen Schutzpausen
    //   beim Phasenwechsel (3 mal 90 Ticks). Mit typischer Ausrüstung (Stufe 6-7, Wurf 3, Schlag 6, halbe Trefferquote) 60 bis 120 Sekunden.
    //   Im Koop hat die Glocke leben * koopFaktor * Zahl der Figuren (je Figur 1,25, also 2,5 / 3,75 / 5 bei 2 / 3 / 4 Figuren; Ansage der Lehrkraft in #90, vorher 1,75 zu zweit). Zu zweit:
    //   zwei voll ausgebaute Figuren machen doppelten Schaden (67 pro Sekunde), so dauert es 1850 / 67 = 27,6 Sekunden. Das Maximum steht dann als
    //   "lebenMax" am Gegner; Phasengrenzen und Balken beziehen sich darauf. Ein Test rechnet es nach.
    //   Kommt ein neuer Schadens-Gegenstand dazu, schlägt der Test „Höchstwerte aus den Datensätzen“ an: dann hier nachrechnen.
    // Helfer: erscheinen nach rufVorlauf Ticks Ankündigung (Feld "ruf"), höchstens maxHelfer gleichzeitig, mindestens helferAbstand
    // Kacheln von jeder Figur entfernt; ihr Typ kommt gewichtet aus der Gegnerliste des Stockwerk-Themas.
    schulglocke: { name: "Schulglocke", muster: "glocke", endgegner: true, leben: 740, mindestSekunden: 22, koopFaktor: 1.25, tempo: 0.012, radius: 0.8,
                   schaden: 1, farbe: "#d4a017", bild: "boss/schulglocke", bildGroesse: 64, erfahrung: 10,
                   geschossRadius: 0.14, ersterAngriff: 60, schutzDauer: 90, schutzGeschossTempo: 0.08,
                   rufErste: 480, rufVorlauf: 30, maxHelfer: 4, helferAbstand: 4,
                   phasen: {
                     pausenklingel: { name: "Pausenklingel", farbe: "#e0a82e", toenung: "",
                                      tempo: 0.009, abklingzeit: 88, geschossTempo: 0.09,
                                      folge: [{ art: "spirale", zahl: 16, arme: 3, takt: 4, drehung: 0.05 }, { art: "faecher", n: 5, winkel: 0.7 }],
                                      stossAlle: 4, stossVorlauf: 45, stossTempo: 0.2, stossDauer: 25, stossErholung: 25,
                                      rufAlle: 800, rufZahl: 1 },
                     gegenlauf: { name: "Gegenlauf", unter: 0.7, farbe: "#e8742a", toenung: "hue-rotate(-20deg) saturate(1.5) ",
                                  tempo: 0.01, abklingzeit: 78, geschossTempo: 0.09, eintrittRing: 10,
                                  folge: [{ art: "spirale", zahl: 18, arme: 2, takt: 4, drehung: 0.035, gegenlauf: true }, { art: "faecher", n: 4, winkel: 0.6 }, { art: "ring", n: 16 }],
                                  stossAlle: 4, stossVorlauf: 45, stossTempo: 0.2, stossDauer: 25, stossErholung: 25 },
                     luecken: { name: "Lückenringe", unter: 0.4, farbe: "#e03c3c", toenung: "hue-rotate(-40deg) saturate(1.8) ",
                                tempo: 0.012, abklingzeit: 84, geschossTempo: 0.09, eintrittRing: 10,
                                folge: [{ art: "luecken", zahl: 6, n: 36, luecke: 7, takt: 32, drehung: 0.2, streuung: 0.3 }, { art: "faecher", n: 4, winkel: 0.6 },
                                        { art: "spirale", zahl: 16, arme: 3, takt: 4, drehung: 0.035, gegenlauf: true }],
                                stossAlle: 4, stossVorlauf: 40, stossTempo: 0.22, stossDauer: 25, stossErholung: 25 },
                     finale: { name: "Finale", unter: 0.12, farbe: "#ff2a6d", toenung: "hue-rotate(-60deg) saturate(2.2) ", puls: true,
                               tempo: 0.006, abklingzeit: 20, geschossTempo: 0.075, eintrittRing: 10,
                               folge: [{ art: "finale", zahl: 36, takt: 6, arme: 3, drehung: 0.06, ringAlle: 4, n: 36, ringTempo: 0.8,
                                         lueckeHalb: 0.35, lueckeSchritt: 0.05, lueckeUmkehr: 12, streuung: 0.6, pause: 80 }] },
                   } },
    // Endgegner von Schule 2 (#33): die Ballmaschine der Turnhalle (Schul-Ding, keine Person). Dieselbe Phasentechnik wie die Glocke (Muster "glocke"
    // und "ballmaschine" sind dieselbe Funktion), Name und Werte stehen hier, damit sie sich ändern lassen. Zwei Muster gibt es nur hier:
    //   "baelle": n Bälle im Fächer (Abstand winkel) auf die Figur, mit Tempo-Faktor tempo und Radius radius; jeder Ball prallt prall-mal von Wänden ab
    //   und verschwindet erst beim nächsten Wandkontakt (Feld "prall" am Geschoss, siehe bewegeGeschosse);
    //   "netz": eine Serie aus zahl Reihen im Abstand takt Ticks. Eine Reihe steht quer zur Richtung auf die Figur: Bälle im Abstand abstand Kacheln,
    //   halbe Stück nach jeder Seite der Maschine; in der Mitte der Lücke (beginnt bei der Figur, streuung Kacheln daneben) fehlen alle
    //   Bälle näher als lueckeBreite / 2. Die Lücke wandert je Reihe um lueckeSchritt Kacheln, alle lueckeUmkehr Reihen in die andere Richtung.
    //   Im Koop wechselt die Lücke einer neuen Serie reihum zwischen den Figuren (wie bei der Glocke).
    //   Zwei Zusätze eines Netzes (Probespiel: die frühen Phasen waren zu leicht), beide optional und nur in diesem Datensatz:
    //   "begleitung": { n, winkel, prall, tempo, radius, alle }: bei jeder alle-ten Salve fliegen gleichzeitig n Bälle im Fächer auf die nächste Figur (nie, wenn eine Figur
    //   nah an der Maschine steht); das Netz zwingt in die Lücke, die Bälle treiben die Figur dort heraus.
    //   "quer": { lueckeBreite, lueckeSchritt, lueckeUmkehr }: Kreuznetz, jede Salve kommt eine zweite Reihe quer zur ersten ("netzquer", wechselt die Seite) mit eigener Lücke
    //   in Höhe der Figur (gemessen entlang der Richtung zur Figur): sicher steht die Figur nur in der gemeinsamen Lücke beider Reihen.
    // Leben: 540 (vor #38: 480) mal Schul-Faktor 1,5 (endgegnerLeben von Schule 2) = 810; voll ausgebaut (33,5 Schaden pro Sekunde, Rechnung bei der Glocke) 24,2 Sekunden
    // reiner Schaden (mindestSekunden: 24); typisch (Stufe 14) deutlich länger. Koop: je Figur 1,25-faches Leben wie bei der Glocke (#90). Ein Test rechnet es nach.
    ballmaschine: { name: "Ballmaschine", muster: "ballmaschine", endgegner: true, leben: 540, mindestSekunden: 24, koopFaktor: 1.25, tempo: 0.012, radius: 0.8,
                    schaden: 1, farbe: "#2f7fd6", bild: "boss/ballmaschine", bildGroesse: 64, erfahrung: 15,
                    geschossRadius: 0.14, ersterAngriff: 60, schutzDauer: 90, schutzGeschossTempo: 0.08,
                    phasen: {
                      aufschlag: { name: "Aufschlag", farbe: "#4fa3e0", toenung: "",
                                   tempo: 0.008, abklingzeit: 100, geschossTempo: 0.075,
                                   folge: [{ art: "baelle", n: 2, winkel: 0.7, prall: 2, tempo: 1, radius: 0.18 },
                                           { art: "faecher", n: 3, winkel: 0.6 },
                                           { art: "netz", zahl: 4, takt: 36, halbe: 10, abstand: 0.8, lueckeBreite: 3.8, lueckeSchritt: 0.6, lueckeUmkehr: 2, streuung: 0.8, pause: 20,
                                             begleitung: { n: 1, winkel: 0.5, prall: 2, tempo: 1, radius: 0.18, alle: 3 } }],
                                   stossAlle: 4, stossVorlauf: 45, stossTempo: 0.2, stossDauer: 25, stossErholung: 25 },
                      ballwechsel: { name: "Ballwechsel", unter: 0.7, farbe: "#46c08a", toenung: "",
                                     tempo: 0.01, abklingzeit: 92, geschossTempo: 0.08, eintrittRing: 10,
                                     folge: [{ art: "baelle", n: 3, winkel: 0.6, prall: 2, tempo: 1.05, radius: 0.18 },
                                             { art: "netz", zahl: 4, takt: 34, halbe: 10, abstand: 0.8, lueckeBreite: 3.5, lueckeSchritt: 0.7, lueckeUmkehr: 2, streuung: 0.8, pause: 20,
                                               begleitung: { n: 2, winkel: 0.5, prall: 2, tempo: 1, radius: 0.18, alle: 3 } },
                                             { art: "netz", zahl: 4, takt: 36, halbe: 10, abstand: 0.8, lueckeBreite: 3.6, lueckeSchritt: 0.5, lueckeUmkehr: 2, streuung: 0.8, pause: 20,
                                               quer: { lueckeBreite: 3.8, lueckeSchritt: 0.5, lueckeUmkehr: 2 } }],
                                     stossAlle: 4, stossVorlauf: 40, stossTempo: 0.22, stossDauer: 25, stossErholung: 25 },
                      netzangriff: { name: "Netzangriff", unter: 0.4, farbe: "#f08a2e", toenung: "",
                                     tempo: 0.012, abklingzeit: 68, geschossTempo: 0.085, eintrittRing: 10,
                                     folge: [{ art: "netz", zahl: 6, takt: 30, halbe: 10, abstand: 0.8, lueckeBreite: 3.3, lueckeSchritt: 0.7, lueckeUmkehr: 2, streuung: 0.8, pause: 36,
                                               quer: { lueckeBreite: 3.5, lueckeSchritt: 0.5, lueckeUmkehr: 2 },
                                               begleitung: { n: 2, winkel: 0.5, prall: 2, tempo: 1, radius: 0.18, alle: 3 } },
                                             { art: "baelle", n: 4, winkel: 0.5, prall: 3, tempo: 1.1, radius: 0.18 },
                                             { art: "spirale", zahl: 16, arme: 2, takt: 4, drehung: 0.035 },
                                             { art: "netz", zahl: 6, takt: 28, halbe: 10, abstand: 0.8, lueckeBreite: 3.2, lueckeSchritt: 0.8, lueckeUmkehr: 2, streuung: 0.8, pause: 36,
                                               begleitung: { n: 3, winkel: 0.5, prall: 3, tempo: 1.05, radius: 0.18, alle: 3 } }],
                                     stossAlle: 4, stossVorlauf: 40, stossTempo: 0.22, stossDauer: 25, stossErholung: 25 },
                      matchball: { name: "Matchball", unter: 0.12, farbe: "#ff2a6d", toenung: "", puls: true,
                                   tempo: 0.006, abklingzeit: 20, geschossTempo: 0.075, eintrittRing: 10,
                                   folge: [{ art: "finale", zahl: 36, takt: 6, arme: 3, drehung: 0.06, ringAlle: 4, n: 36, ringTempo: 0.8,
                                             lueckeHalb: 0.35, lueckeSchritt: 0.05, lueckeUmkehr: 12, streuung: 0.6, pause: 80 },
                                           { art: "netz", zahl: 8, takt: 24, halbe: 10, abstand: 0.8, lueckeBreite: 3.6, lueckeSchritt: 0.7, lueckeUmkehr: 2, streuung: 0.8, pause: 60 }] },
                    } },
    // Endgegner von Schule 3 (#76, schwerer seit #88): die Turmuhr. Sie sitzt in der oberen Wand des Bossraums und bewegt sich nie ("statisch": kein Rückstoß, kein Ziehen, kein
    // Wegschieben; "ohneBeruehrung": Berühren der Uhr kostet nichts, Schaden machen Zeiger-Strahl, Glockenschläge, Stundenschlag und Zahnräder). Muster "turmuhr" (siehe Funktion):
    // Runden aus einem Angriff (Feld "folge" der Phase, reihum) und danach einer offenen Klappe: nur bei offenem Ziffernblatt (Feld "schutz" ist 0) nimmt sie Schaden.
    // Ein Angriff besteht aus einem Teil und beliebig vielen Teilen "dazu", die gleichzeitig laufen; bei offener Klappe laufen die Teile aus "dabei". Teile (ab = so viele Ticks später,
    // n = wie oft, takt = Abstand in Ticks; bei "dabei" ohne n: bis die Klappe schließt):
    //   zeiger: haende = Liste von Zeigern { weg, tempo, anteil }. Jeder fegt als Strahl bis zur Wand (anteil: Bruchteil davon). weg = Abschnitte [von, bis] als Bruchteil des
    //     Halbkreises (0 = die Seite, auf der er beginnt, 1 = die andere; die Startseite wechselt je Angriff). [[0, 1]] fegt einmal durch; [[0, 0.6], [0.6, 0.25], [0.25, 1]] kehrt zweimal
    //     um; [[0, 0.4], [0.57, 1]] springt "fünf Minuten" (30 Grad) vor. Umkehrpunkte schwanken um zeigerStreuung. Vor dem ersten Abschnitt zeigerVorlauf, vor jedem weiteren
    //     zeigerWende Ticks nur eine dünne Linie mit Pfeilen in Drehrichtung (kein Schaden).
    //   glocken: Schatten am Boden (der erste an der Figur, weitere streuung Kacheln daneben); erst nach glockenVorlauf Ticks (0,9 s) schlägt die Glocke glockenDauer Ticks lang mit
    //     Radius glockenRadius zu.
    //   ring (Stundenschlag): die Uhr wirft einen halben Ring aus n Geschossen (Felder zahl, tempo) nach unten; vorher zeigt sie ihn ringVorlauf Ticks an. Er hat eine Lücke (halbe Breite
    //     lueckeHalb im Bogenmaß), höchstens ringStreuung neben der Richtung zur Figur.
    //   zahnraeder: abwechselnd aus der linken und rechten Seitentür, vorher tuerVorlauf Ticks Warnung an der Tür.
    //   dauerGlocken (Phase 3): zusätzlich alle "alle" Ticks ein Glockenschlag, in jeder Stufe.
    // Alle Ankündigungen dauern mindestens 0,7 s (42 Ticks). Durch einen Strahl kommt man nur mit der Rolle (18 Ticks unverwundbar, danach 72 Ticks Abklingzeit); ein Test sucht für jeden
    // Zeiger-Angriff von jeder Stelle aus einen Weg ohne Treffer.
    // Phasen: mittag, doppelzeiger (unter 50 %: zwei Zeiger, zwei Muster zugleich), mitternacht (unter 20 %: Dauer-Glockenschläge, ein Zeiger fegt auch bei offener Klappe). Beim Wechsel
    // ist die Klappe wechselPause Ticks zu.
    // Leben: 380 mal endgegnerLeben der Schule (2) = 760 (unverändert seit #76). Nur bei offener Klappe trifft man: voll ausgebaut (33,5 Schaden pro Sekunde) 22,7 Sekunden reiner Schaden
    // (mindestSekunden: 22). Koop: je Figur 1,25-faches Leben wie bei den anderen (#90), zu zweit also 28,4 Sekunden. Ein Test rechnet es nach. Gemessen mit
    // werkzeuge/boss_messen.js (20 Kämpfe, Treffer je Kampf, voll ausgebaut / mittlerer Ausbau "stark"): Anfänger-Bot 13 / 21 (vor #88: 6 / 10; Ballmaschine 5 / 8), guter
    // Ausweicher 0,7 / 1,7 (vor #88: 0,3 / 0,8). Die Kampfdauer ist geblieben: 117 / 170 Sekunden.
    // Raumformen (#81): Kreuz, Nischen und Runde Arena taugen alle. Der Strahl geht durch Innenwände, darum ist auch eine Nische kein sicherer Platz (Test in turmuhr-schwerer.test.js).
    turmuhr: { name: "Turmuhr", muster: "turmuhr", endgegner: true, statisch: true, ohneBeruehrung: true, leben: 380, mindestSekunden: 22, koopFaktor: 1.25, tempo: 0, radius: 1.0,
               schaden: 1, farbe: "#c9a227", bild: "boss/turmuhr", bildGroesse: 96, erfahrung: 20,
               ersterAngriff: 90, wechselPause: 90,
               zeigerRadius: 0.2, zeigerVorlauf: 54, zeigerWende: 45, zeigerStreuung: 0.06, zeigerAbstand: 0.4,
               glockenVorlauf: 54, glockenDauer: 14, glockenRadius: 0.9, glockenMax: 8,
               ringVorlauf: 45, ringStreuung: 0.6, geschossRadius: 0.14,
               tuerVorlauf: 48, maxHelfer: 3, helferAbstand: 1.5,
               phasen: {
                 mittag: { name: "Mittag", farbe: "#e0b83a", toenung: "", pause: 34, offen: 330,
                           folge: [{ art: "zeiger", haende: [{ weg: [[0, 0.4], [0.57, 1]], tempo: 0.0105, anteil: 1 }] },
                                   { art: "glocken", n: 6, takt: 24, streuung: 2, dazu: [{ art: "ring", ab: 50, n: 2, takt: 75, zahl: 22, tempo: 0.075, lueckeHalb: 0.28 }] },
                                   { art: "zeiger", haende: [{ weg: [[0, 0.62], [0.62, 0.25], [0.25, 1]], tempo: 0.012, anteil: 1 }] },
                                   { art: "zahnraeder", n: 2, takt: 70, nachlauf: 60, dazu: [{ art: "glocken", ab: 30, n: 4, takt: 42, streuung: 1 }] }],
                           dabei: [{ art: "ring", ab: 15, takt: 95, zahl: 22, tempo: 0.075, lueckeHalb: 0.28 }, { art: "glocken", ab: 50, takt: 66, streuung: 1 }] },
                 doppelzeiger: { name: "Doppelzeiger", unter: 0.5, farbe: "#e8742a", toenung: "", pause: 28, offen: 320,
                                 folge: [{ art: "zeiger", haende: [{ weg: [[0, 1]], tempo: 0.0105, anteil: 1 }, { weg: [[1, 0]], tempo: 0.008, anteil: 0.75 }],
                                           dazu: [{ art: "glocken", ab: 60, n: 4, takt: 60, streuung: 1.5 }] },
                                         { art: "glocken", n: 7, takt: 22, streuung: 2.5, dazu: [{ art: "ring", ab: 25, n: 3, takt: 62, zahl: 24, tempo: 0.08, lueckeHalb: 0.28 }] },
                                         { art: "zeiger", haende: [{ weg: [[0, 0.62], [0.62, 0.25], [0.25, 1]], tempo: 0.013, anteil: 1 }],
                                           dazu: [{ art: "ring", ab: 100, n: 2, takt: 170, zahl: 18, tempo: 0.075, lueckeHalb: 0.35 }] },
                                         { art: "zahnraeder", n: 3, takt: 60, nachlauf: 50, dazu: [{ art: "zeiger", ab: 20, haende: [{ weg: [[0, 0.4], [0.57, 1]], tempo: 0.0115, anteil: 1 }] }] }],
                                 dabei: [{ art: "ring", ab: 10, takt: 80, zahl: 24, tempo: 0.08, lueckeHalb: 0.28 }, { art: "glocken", ab: 45, takt: 54, streuung: 1 }] },
                 mitternacht: { name: "Mitternacht", unter: 0.2, farbe: "#ff2a6d", toenung: "", puls: true, pause: 20, offen: 330,
                                dauerGlocken: { alle: 48, streuung: 1.5 },
                                folge: [{ art: "zeiger", haende: [{ weg: [[0, 1]], tempo: 0.0125, anteil: 1 }, { weg: [[1, 0]], tempo: 0.0095, anteil: 0.75 }] },
                                        { art: "ring", n: 4, takt: 52, zahl: 24, tempo: 0.085, lueckeHalb: 0.3 },
                                        { art: "zeiger", haende: [{ weg: [[0, 0.4], [0.57, 1]], tempo: 0.0135, anteil: 1 }] }],
                                dabei: [{ art: "zeiger", ab: 10, haende: [{ weg: [[0, 1]], tempo: 0.0125, anteil: 1 }] }, { art: "ring", ab: 60, takt: 100, zahl: 18, tempo: 0.08, lueckeHalb: 0.35 }] },
               } },
    // Zahnrad (#76): Helfer der Turmuhr, kein normaler Gegner (steht in keinem Thema, "nurHelfer"). Rollt in einer Richtung (x), prallt an der Wand ab und
    // zieht dabei mit hoehenAnteil mal Tempo zur Höhe der nächsten Figur (tempo gilt oben in Schule 1; im EG von Schule 3 sind es 0,115 Kacheln je Tick, eine Figur läuft 0,08).
    zahnrad: { name: "Zahnrad", muster: "zahnrad", nurHelfer: true, leben: 4, tempo: 0.05, hoehenAnteil: 0.3, radius: 0.4,
               schaden: 1, farbe: "#9aa3b2", bild: "gegner/zahnrad", bildGroesse: 32, erfahrung: 1, platzhalter: { form: "zahnrad", buchstabe: "" } },
    // Endgegner „Der Funktionator“ (#85, #97): Werte in FUNKTIONATOR (oben), Muster "funktionator". Phasen mit "unter" wie bei den anderen Endgegnern; "abschnitt" ist die Farbe
    // des Lebensbalkens (grün, gelb, rot), "folge" die Funktionsarten reihum ("ableitung": x³ mit leuchtendem Kern). bahn: oben hin und her (Phase 1); teleport und helfer (Phase 2);
    // mitte, ring und dreht (Phase 3, Angriffe als Paare aus FUNKTIONATOR.paare). bild: eigenes Bild je Phase (fehlt es, zeichnet der Code).
    // Leben: 460 mal endgegnerLeben der Schule (Mathe-Finale: 2) = 920. Voll ausgebaut (33,5 Schaden pro Sekunde): Phase 1 und 2 (67 %) 18,4 s, Phase 3 (33 %) mit doppeltem Schaden
    // nach der Explosion und nach der Klausur rund 7 s, Ableiten und Einsetzen sparen je 5 % (zusammen 2,7 s): 22 Sekunden reiner Schaden (mindestSekunden), dazu 2 × 2 s Schutz. Ein Test rechnet es nach.
    funktionator: { name: "Der Funktionator", muster: "funktionator", endgegner: true, leben: FUNKTIONATOR.hp, mindestSekunden: 22, koopFaktor: FUNKTIONATOR.koopFaktor, tempo: FUNKTIONATOR.tempo,
                    radius: FUNKTIONATOR.radius, schaden: FUNKTIONATOR.schaden, farbe: "#2f8f5b", bild: "boss/funktionator", bildGroesse: 96, erfahrung: 20,
                    schutzDauer: FUNKTIONATOR.unverwundbarTicks, balkenOben: true, beute: "grafikrechner",
                    obenFrei: true, // Mathe-Finale (#97): Phase 1 läuft oben im Raum; der Bossraum hat darum oben weder Tür noch Ausgang, er steht oben auf der Bahn (siehe erzeugeStockwerk, setzeAusgang)
                    phasen: {
                      geraden: { name: "Geraden und Parabeln", farbe: "#3fbf5a", abschnitt: "gruen", folge: ["paar", "paar", "explosion"], hand: ["gerade", "bogen"], bahn: true, bild: "boss/funktionator" },
                      teleport: { name: "Teleport: sin, 1/x, x\u00b3", unter: FUNKTIONATOR.phasenGrenzen[0], farbe: "#f2c230", abschnitt: "gelb", folge: ["sinus", "einsetzen", "ableitung", "hyperbel", "schnell", "schnell", "schnell"], hand: ["welle", "bogen"],
                                  teleport: true, helfer: ["plus", "geteilt"], bild: "boss/funktionator-2" },
                      endspurt: { name: "Integral und Klausur", unter: FUNKTIONATOR.phasenGrenzen[1], farbe: "#e5484d", abschnitt: "rot", folge: ["paar", "drehen", "explosion", "paar", "schnell", "schnell", "schnell", "schnell", "schnell", "schnell", "muede"], hand: ["welle", "bogen"], mitte: true, ring: true, dreht: true,
                                  puls: true, bild: "boss/funktionator-3" },
                    } },
    // Helfer des Funktionators (#97, nur Phase 2, "nurHelfer": in keinem Thema; "ohneBeute": keine Erfahrung, keine Münzen, keine Funde, zählen nicht für Serien und Rausch).
    // Plus verfolgt die nächste Figur; Geteilt verfolgt langsam und spaltet sich beim Tod einmal in zwei ("teiltSich", die Hälften sind "klein" und teilen sich nicht mehr).
    // Der leuchtende Kern steht still, berührt nicht und zählt jeden Treffer als einen ("zaehltTreffer"): 4 Treffer leiten x³ bis 0 ab (siehe funktionatorKette).
    plus: { name: "Plus", muster: "verfolger", nurHelfer: true, ohneBeute: true, leben: FUNKTIONATOR.plusLeben, tempo: FUNKTIONATOR.plusTempo, radius: 0.35,
            schaden: 1, farbe: "#3fbf5a", bild: "gegner/plus", bildGroesse: 32, erfahrung: 1 /* zählt nicht: ohneBeute */, platzhalter: { form: "plus", buchstabe: "+" } },
    geteilt: { name: "Geteilt", muster: "verfolger", nurHelfer: true, ohneBeute: true, teiltSich: 2, leben: FUNKTIONATOR.geteiltLeben, tempo: FUNKTIONATOR.geteiltTempo, radius: 0.38,
               schaden: 1, farbe: "#4f8fe0", bild: "gegner/geteilt", bildGroesse: 32, erfahrung: 1 /* zählt nicht: ohneBeute */, platzhalter: { form: "geteilt", buchstabe: "\u00f7" } },
    leuchtkern: { name: "Leuchtender Kern", muster: "leuchtkern", nurHelfer: true, ohneBeute: true, ohneBeruehrung: true, zaehltTreffer: true, leben: FUNKTIONATOR.kette.length - 1,
                  tempo: 0, radius: FUNKTIONATOR.kernRadius, schaden: 0, farbe: "#ffe15a", bild: "gegner/leuchtkern", bildGroesse: 32, erfahrung: 1 /* zählt nicht: ohneBeute */, platzhalter: { form: "kern", buchstabe: "" } },
  };
  // Welches Zeichen im Raum setzt welchen Gegner?
  // 'B' = Endgegner, kommt nur im Ausgangsraum vor (der Generator setzt keine zufälligen 'B').
  const ZEICHEN_ZU_GEGNER = { v: "vokabelheft", k: "kopierer", w: "kolben", a: "spitzer", e: "beamer", u: "basketball", f: "farbtopf", B: "schulglocke", n: "notenblatt", r: "reagenzglas", b: "buecherstapel" };
  ZEICHEN_ZU_GEGNER.U = "turmuhr"; // 'U' = Endgegner von Schule 3 (#76): die Turmuhr sitzt in der oberen Wand (siehe setzeAusgang)
  ZEICHEN_ZU_GEGNER.F = "funktionator"; // 'F' = Endgegner „Der Funktionator“ (#85): im Mathe-Finale (#97, siehe SCHULEN) und im Testraum FUNKTIONATOR_RAUM
  ZEICHEN_ZU_GEGNER.M = "ballmaschine"; // 'M' = Endgegner von Schule 2 (#33), steht nur im Ausgangsraum von Schule 2 (siehe SCHULEN und setzeAusgang)

  // Begleiter (#63): Helfer, die der Figur folgen oder um sie kreisen. Jede Figur hat ihre eigenen (Felder der Figur: banknachbar, maskottchen = Treffer, die es noch hält,
  // radierkreis; dazu "puffer" = die letzten Positionen der Figur, neueste zuletzt, nie länger als `puffer`; ein Sprung von mehr als `sprung` Kacheln, z. B. beim Raumwechsel,
  // leert ihn). Alle Zahlen stehen hier, die Rechnung steht in begleiterPunkte, begleiterSchritt, begleiterFaengt und kreisSchritt.
  //   verzoegerung: so viele Ticks hinter der Figur läuft der Helfer (Platz im Puffer). radius: Größe für Geschosse und Berührung.
  //   banknachbar: wirft bei jedem Wurf der Figur mit in dieselbe Richtung, mit eigenem Schaden. klassenmaskottchen: fängt gegnerische Geschosse ab, hält so viele Treffer.
  //   radiergummikreis: kreist im Abstand `abstand` um die Figur; Winkel = Eintrag [tick % umlauf] der Ganzzahl-Tabellen kos und sin (Tausendstel, volle Drehung in `umlauf` Ticks);
  //   fängt Geschosse ab (ohne Verschleiß) und macht bei Berührung `schaden`, jeden Gegner höchstens einmal je Umlauf.
  const BEGLEITER = {
    puffer: 40, sprung: 2,
    banknachbar: { verzoegerung: 14, radius: 0.22, schaden: 1 },
    klassenmaskottchen: { verzoegerung: 32, radius: 0.28, treffer: 2 },
    radiergummikreis: { abstand: 1.1, radius: 0.3, schaden: 2, umlauf: 48,
      kos: [1000, 991, 966, 924, 866, 793, 707, 609, 500, 383, 259, 131, 0, -131, -259, -383, -500, -609, -707, -793, -866, -924, -966, -991, -1000, -991, -966, -924, -866, -793, -707, -609, -500, -383, -259, -131, 0, 131, 259, 383, 500, 609, 707, 793, 866, 924, 966, 991],
      sin: [0, 131, 259, 383, 500, 609, 707, 793, 866, 924, 966, 991, 1000, 991, 966, 924, 866, 793, 707, 609, 500, 383, 259, 131, 0, -131, -259, -383, -500, -609, -707, -793, -866, -924, -966, -991, -1000, -991, -966, -924, -866, -793, -707, -609, -500, -383, -259, -131] },
  };

  // Gegenstände: ein neuer Gegenstand ist ein neuer Eintrag hier (Fähigkeiten nutzen später dasselbe Format).
  // wirkung: Spielerfeld -> Änderung (erlaubt: tempo, herzen, herzenMax, wurfSchaden, schlagSchaden, abklingWurf, durchschlag, wurfTempo, abprall, magnet, schutzPlus).
  // maxStufe: so oft kann man ihn höchstens aufheben (null = beliebig oft). freischaltung: null = von Anfang an.
  // gewicht (#47): relative Fallhäufigkeit unter den noch wirkenden Typen. Apfel 6 ist der Alltags-Drop, Pausenbrot 1 (heilt zwei Herzen) bleibt selten,
  // auch wenn nur Apfel und Pausenbrot übrig sind (dann 1 von 7 = 14 %); Stärkungen 2 (je 2 : 6 gegenüber dem Apfel), die Sammelstücke gleich.
  const GEGENSTAENDE = {
    apfel: { name: "Apfel", beschreibung: "ein Herz heilen", wirkung: { herzen: 1 }, maxStufe: null,
             bild: "items/apfel", farbe: "#d9344a", freischaltung: null, gewicht: 6 },
    herz: { name: "Herz", beschreibung: "ein Herz mehr", wirkung: { herzenMax: 1, herzen: 1 }, maxStufe: 1,
            bild: "items/herz", farbe: "#e0457b", freischaltung: null, gewicht: 2 },
    turnschuh: { name: "Turnschuh", beschreibung: "schneller laufen", wirkung: { tempo: 0.006 }, maxStufe: 5, staffel: [1.5, 1.25, 1, 0.75, 0.5],
                 bild: "items/turnschuh", farbe: "#3b6fc4", freischaltung: null, gewicht: 2 },
    stift: { name: "Spitzer Bleistift", beschreibung: "Wurf macht mehr Schaden", wirkung: { wurfSchaden: 1 }, maxStufe: 1,
             bild: "items/stift", farbe: "#e6b422", freischaltung: null, gewicht: 2 },
    lineal: { name: "Lineal", beschreibung: "Schlag macht mehr Schaden", wirkung: { schlagSchaden: 0.5 }, maxStufe: 4, staffel: [1.5, 1, 0.75, 0.75],
              bild: "items/lineal", farbe: "#c9a96a", freischaltung: null, gewicht: 2 },
    // Gesperrt, bis die Bedingung in einem Run erfüllt war (siehe BEDINGUNGEN):
    radiergummi: { name: "Radiergummi", beschreibung: "ein Herz mehr", wirkung: { herzenMax: 1, herzen: 1 }, maxStufe: 1,
                   bild: "items/schild", farbe: "#e8a0b4", freischaltung: { bedingung: "besiegt", anzahl: 50 }, gewicht: 2 },
    pausenbrot: { name: "Pausenbrot", beschreibung: "zwei Herzen heilen", wirkung: { herzen: 2 }, maxStufe: null,
                  bild: "items/apfel", farbe: "#c98a3c", freischaltung: { bedingung: "ebene", ebene: 0 }, gewicht: 1 },
    schulranzen: { name: "Schulranzen", beschreibung: "ein Herz mehr, etwas schneller", wirkung: { herzenMax: 1, herzen: 1, tempo: 0.005 }, maxStufe: 1,
                   bild: "items/schild", farbe: "#8a5a3a", freischaltung: { bedingung: "schule2" }, gewicht: 2 },
    // Wirtschaft und Karte (#66). Neue Felder der Figur: muenzPlus (Münzen zählen so viel Mal mehr), rabatt (Prozent Nachlass im Kiosk), glueck (seltene Drops häufiger,
    // siehe glueckFaktor), plan (Schulplan: die Mini-Karte zeigt alle Räume samt Raumart), sparschwein (1, solange keine Münze ausgegeben wurde; dann fallen die zwei Herzen weg).
    // Kiosk-Ware hat gewicht 0: sie liegt nur im Kiosk (Datensatz KIOSK), fällt nicht am Boden.
    klassenkasse: { name: "Klassenkasse", beschreibung: "Münzen zählen doppelt", wirkung: { muenzPlus: 1 }, maxStufe: 1,
                    bild: "items/klassenkasse", farbe: "#d9b441", freischaltung: null, gewicht: 0 },
    kioskgutschein: { name: "Kioskgutschein", beschreibung: "alle Kiosk-Preise 20 Prozent günstiger", wirkung: { rabatt: 20 }, maxStufe: 1,
                      bild: "items/kioskgutschein", farbe: "#4fae6b", freischaltung: null, gewicht: 0 },
    gluecksfeder: { name: "Glücksfeder", beschreibung: "seltene Drops häufiger", wirkung: { glueck: 1 }, maxStufe: 1,
                    bild: "items/gluecksfeder", farbe: "#8ed6e8", freischaltung: null, gewicht: 1 },
    schulplan: { name: "Schulplan", beschreibung: "Mini-Karte zeigt alle Räume samt Raumart", wirkung: { plan: 1 }, maxStufe: 1,
                 bild: "items/schulplan", farbe: "#b9c7e0", freischaltung: null, gewicht: 1 },
    sparschwein: { name: "Sparschwein", beschreibung: "zwei Herzen mehr, bis die erste Münze ausgegeben wird", wirkung: { herzenMax: 2, herzen: 2, sparschwein: 1 }, maxStufe: 1,
                   bild: "items/sparschwein", farbe: "#f0a0b8", freischaltung: null, gewicht: 1 },
    // Begleiter (#63), Fundstücke: Werte in BEGLEITER. endgegner: "–" = nicht betroffen, "wirkt" = wie sonst (im Endgegner-Raum gilt dasselbe).
    banknachbar: { name: "Banknachbar", beschreibung: "Ein Helfer folgt dir und wirft mit", wirkung: { banknachbar: 1 }, maxStufe: 1, endgegner: "–",
                   bild: "items/banknachbar", farbe: "#6aa0d8", freischaltung: null, gewicht: 1 },
    klassenmaskottchen: { name: "Klassenmaskottchen", beschreibung: "Folgt dir und fängt gegnerische Geschosse ab (" + BEGLEITER.klassenmaskottchen.treffer + " Treffer)", wirkung: { maskottchen: BEGLEITER.klassenmaskottchen.treffer }, maxStufe: 1, endgegner: "wirkt",
                          bild: "items/klassenmaskottchen", farbe: "#e8b84a", freischaltung: null, gewicht: 1 },
    // Serien und Belohnungen (#64). Neue Felder der Figur: sternchen, metronom, siegerpose, fleiss (1 = Gegenstand da), dazu die Zähler sternZ (Treffer in Folge),
    // metroZ (Kills in Folge ohne Treffer) und raumTreffer (1, sobald die Figur in diesem Raum getroffen wurde). Zahlen: siehe SERIEN.
    sternchenheft: { name: "Sternchenheft", beschreibung: "Wurfschaden steigt mit Treffern in Folge", wirkung: { sternchen: 1 }, maxStufe: 1,
                     bild: "items/sternchenheft", farbe: "#f2d95c", freischaltung: null, gewicht: 1 },
    metronom: { name: "Metronom", beschreibung: "mehr Schaden für Kills in Folge ohne Treffer", wirkung: { metronom: 1 }, maxStufe: 1,
                bild: "items/metronom", farbe: "#8a6a4a", freischaltung: null, gewicht: 1 },
    siegerpose: { name: "Siegerpose", beschreibung: "nach jedem besiegten Gegner kurz unverwundbar", wirkung: { siegerpose: 1 }, maxStufe: 1,
                  bild: "items/siegerpose", farbe: "#e8a23b", freischaltung: null, gewicht: 1 },
    fleisskaertchen: { name: "Fleißkärtchen", beschreibung: "Raum ohne Treffer geräumt: eine Münze mehr", wirkung: { fleiss: 1 }, maxStufe: 1,
                       bild: "items/fleisskaertchen", farbe: "#7fc47f", freischaltung: null, gewicht: 1 },
    // Rettung und Risiko (#65). Neue Felder der Figur: schutz (Schutzpunkte, nicht heilbar, gehen vor den Herzen verloren), notfall (1: das Notfall-Pausenbrot heilt automatisch),
    // fluch (Nachsitzen-Zettel: Gegner mehr Leben, mehr Münzen und Funde). Werte siehe RETTUNG. Das Pausenbrot liegt nur im Kiosk (gewicht 0).
    federmaeppchen: { name: "Federmäppchen", beschreibung: "2 Schutzpunkte (nicht heilbar); geht einer kaputt, verschwinden alle gegnerischen Geschosse", wirkung: { schutz: 2 }, maxStufe: 2,
                      bild: "items/federmaeppchen", farbe: "#5a8fd0", freischaltung: null, gewicht: 1 },
    notfallPausenbrot: { name: "Notfall-Pausenbrot", beschreibung: "heilt 2 Herzen, sobald nur noch 1 Herz da ist (einmalig)", wirkung: { notfall: 1 }, maxStufe: 1,
                         bild: "items/notfallPausenbrot", farbe: "#e0a04c", freischaltung: null, gewicht: 0 },
    nachsitzenZettel: { name: "Nachsitzen-Zettel", beschreibung: "Gegner haben mehr Leben, lassen dafür öfter Münzen und Funde fallen", wirkung: { fluch: 1 }, maxStufe: 1,
                        bild: "items/nachsitzenZettel", farbe: "#c8b88a", freischaltung: null, gewicht: 1 },
    // Beute des Funktionators (#97; "Taschenrechner" heißt schon die Karte für mehr Wurfschaden): Flieger fliegen auf einer Sinuswelle (Werte in WELLE). Neues Feld der Figur: welle.
    // Fällt nie zufällig (gewicht 0), nur beim Sieg über den Funktionator (Feld "beute"), eins je lebender Figur.
    grafikrechner: { name: "Grafikrechner", beschreibung: "Flieger fliegen als Sinuswelle und streifen so mehr Gegner", wirkung: { welle: 1 }, maxStufe: 1,
                     bild: "items/grafikrechner", farbe: "#3a9d6c", freischaltung: null, gewicht: 0 },
  };
  // Serien (#64): Sternchenheft (je `je` Treffer in Folge +`plus` Wurfschaden, höchstens `max`), Metronom (je `je` Kills in Folge ohne Treffer +`plus` Schaden auf Wurf und Schlag,
  // höchstens `max`), Siegerpose (`dauer` Ticks unverwundbar nach jedem besiegten Gegner), Fleißkärtchen (`muenzen` Bonus, wenn ein Raum ohne Treffer geräumt wird).
  // deckel: Rausch (#36) und beide Boni zusammen geben höchstens so viel Schaden (der Rausch allein bringt 1: die Serien kommen nur bis 2 oben drauf).
  // Rechnung: Wurf 1 + Deckel 2 = 3, also +200 % im besten Fall, aber nur nach 4 Treffern in Folge ohne eigenen Treffer (die Gegner haben 2 bis 3 Leben).
  const SERIEN = { sternchen: { je: 2, plus: 1, max: 2 }, metronom: { je: 2, plus: 1, max: 1 }, siegerpose: { dauer: 45 }, fleiss: { muenzen: 1 }, deckel: 2 };
  // Werte zu #65: notfallBei/notfallHeilt (Notfall-Pausenbrot: bei so wenigen Herzen nach einem Treffer heilt es so viele), entschuldigungHerzen (Herzen beim Aufstehen),
  // fluchLeben (Faktor auf die Leben der Gegner, aufgerundet, nie der Endgegner), fluchMuenzChance und fluchFundChance (feste Zuschläge auf die Chancen im Drop).
  const RETTUNG = { notfallBei: 1, notfallHeilt: 2, entschuldigungHerzen: 1, fluchLeben: 1.5, fluchMuenzChance: 0.15, fluchFundChance: 0.01 };
  const GLUECK_PLUS = 0.5; // Glücksfeder: Chancen auf seltene Drops (Fundstücke, aktive Gegenstände, Endgegner-Beute) mal 1,5
  const SPARSCHWEIN_HERZEN = 2; // so viele Herzen verliert die Figur, sobald sie die erste Münze ausgibt (muss zur Wirkung des Sparschweins passen)
  // Fähigkeiten: gleiches Format wie GEGENSTAENDE (und dieselbe Funktion `wende`), aber man wählt sie beim Stufenaufstieg.
  // maxStufe: so oft kann man sie höchstens wählen; ist sie erreicht, wird sie nicht mehr angeboten.
  // Die Schlüssel dürfen nicht zugleich Gegenstände sein (beide Zähler stehen in `gesammelt`).
  // abklingWurf: Ticks zwischen zwei Würfen (Startwert ABKLINGZEIT_WURF, kleiner = schneller).
  // Mehr Stufen, jede schwächer (#39): die Summe über alle Stufen blieb gleich (Schlag 3 + 5, Wurf alle 16 Ticks, Tempo + 0,03 je Quelle),
  // nur in kleineren Schritten (Feld staffel: Stufe k bringt wirkung * staffel[k - 1], vorn mehr, hinten weniger; die Summe ist maxStufe * wirkung);
  // darum gelten die Höchstwert-Rechnungen (siehe Glocke unten) unverändert. AUSNAHME Wurf-Schaden (Stift, Scharfer Wurf, Taschenrechner): bleibt bei
  // einer Stufe mit +1, weil die Gegner 2 bis 3 Leben haben: ein Bruchteil Schaden verpufft, erst die ganze Zahl lässt sie einen Treffer früher fallen
  // (Messbot: mit Viertelschritten erreichte kaum noch ein Run die Glocke). Neue Felder der Figur:
  // durchschlag (so viele weitere Gegner trifft ein Flieger), wurfTempo (Zuschlag aufs Fliegertempo), abprall (so oft prallt er an einer Wand ab),
  // magnet (Radius in Kacheln, aus dem Gegenstände zur Figur gezogen werden), schutzPlus (Ticks mehr Unverwundbarkeit nach einem Treffer).
  const FAEHIGKEITEN = {
    schnellwurf: { name: "Schnellwurf", beschreibung: "Wurf öfter möglich", wirkung: { abklingWurf: -1 }, maxStufe: 4,
                   bild: "items/xp", farbe: "#3fb0c9", freischaltung: null },
    scharfwurf: { name: "Scharfer Wurf", beschreibung: "Wurf macht mehr Schaden", wirkung: { wurfSchaden: 1 }, maxStufe: 1,
                  bild: "items/stift", farbe: "#e6b422", freischaltung: null },
    kraftschlag: { name: "Kräftiger Schlag", beschreibung: "Schlag macht mehr Schaden", wirkung: { schlagSchaden: 0.5 }, maxStufe: 4, staffel: [1.5, 1, 0.75, 0.75],
                   bild: "items/lineal", farbe: "#c9a96a", freischaltung: null },
    ausdauer: { name: "Ausdauer", beschreibung: "ein Herz mehr", wirkung: { herzenMax: 1, herzen: 1 }, maxStufe: 2,
                bild: "items/herz", farbe: "#e0457b", freischaltung: null },
    spurt: { name: "Spurt", beschreibung: "schneller laufen", wirkung: { tempo: 0.006 }, maxStufe: 5, staffel: [1.5, 1.25, 1, 0.75, 0.5],
             bild: "items/turnschuh", farbe: "#3b6fc4", freischaltung: null },
    taschenrechner: { name: "Taschenrechner", beschreibung: "Wurf macht mehr Schaden", wirkung: { wurfSchaden: 1 }, maxStufe: 1,
                      bild: "items/doppelwurf", farbe: "#5aa469", freischaltung: { bedingung: "schule1" } },
    zirkel: { name: "Zirkel", beschreibung: "Schlag macht mehr Schaden", wirkung: { schlagSchaden: 0.25 }, maxStufe: 4, staffel: [2, 1, 0.5, 0.5],
              bild: "items/lineal", farbe: "#8a8f9c", freischaltung: { bedingung: "stufe", stufe: 8 } },
    // Neu (#39), alle von Anfang an wählbar. `schule`: ab welcher Schule (0 = Schule 1, 1 = Schule 2) sie angeboten werden; ohne Angabe überall.
    kreide: { name: "Spitze Kreide", beschreibung: "Flieger trifft einen Gegner mehr", wirkung: { durchschlag: 1 }, maxStufe: 3,
              bild: "items/stift", farbe: "#e8e4d4", freischaltung: null },
    gummiband: { name: "Gummiband", beschreibung: "Flieger fliegt schneller", wirkung: { wurfTempo: 0.05 }, maxStufe: 3,
                 bild: "items/doppelwurf", farbe: "#d9703c", freischaltung: null },
    flummi: { name: "Flummi", beschreibung: "Flieger prallt ab", wirkung: { abprall: 1 }, maxStufe: 2,
              bild: "items/xp", farbe: "#e04a9a", freischaltung: null, schule: 1 },
    // Rückwärts-Wurf (#55): bei jedem Wurf fliegt zusätzlich ein schwacher Flieger entgegen der Wurfrichtung; parameter.anteil[k]: sein Schaden (Anteil des Wurfschadens) auf Stufe k + 1
    rueckwaertswurf: { name: "Rückwärts-Wurf", beschreibung: "zusätzlich ein schwacher Flieger nach hinten", wirkung: { rueck: 1 }, maxStufe: 2,
                       parameter: { anteil: [0.4, 0.8] }, bild: "items/rueckwaertswurf", farbe: "#6a7fd0", freischaltung: null },
    // Knappe Sache (#62): rollt die Figur durch ein gegnerisches Geschoss, lädt der aktive Gegenstand um parameter.ladung auf (höchstens einmal je Rolle)
    knappeSache: { name: "Knappe Sache", beschreibung: "Rolle durch ein gegnerisches Geschoss lädt den aktiven Gegenstand um 1 auf", wirkung: { knappe: 1 }, maxStufe: 1,
                   parameter: { ladung: 1 }, bild: "items/knappeSache", farbe: "#e8c24a", freischaltung: null },
    // #69: Konfetti-Ring (Feld "konfetti" der Figur): jedes Auslösen eines aktiven Gegenstands schießt anzahl Flieger sternförmig weg (Schaden, siehe KONFETTI_RICHTUNGEN)
    konfettiRing: { name: "Konfetti-Ring", beschreibung: "jeder ausgelöste aktive Gegenstand schießt Flieger in 8 Richtungen", wirkung: { konfetti: 1 }, maxStufe: 1,
                    parameter: { schaden: 1 }, bild: "items/konfettiRing", farbe: "#e86ac0", freischaltung: null },
    magnet: { name: "Magnet", beschreibung: "zieht Gegenstände an", wirkung: { magnet: 1 }, maxStufe: 3,
              bild: "items/schild", farbe: "#c43b3b", freischaltung: null, schule: 1 },
    heftumschlag: { name: "Heftumschlag", beschreibung: "länger unverwundbar", wirkung: { schutzPlus: 15 }, maxStufe: 3,
                    bild: "items/schild", farbe: "#4a78c8", freischaltung: null, schule: 1 },
  };

  // Aktive Gegenstände (#42): man trägt immer nur einen (Feld "aktiv" der Figur, Schlüssel in AKTIVE; "ladung" = geladene Räume). Sie liegen als Gegenstand
  // am Boden (Platz 'g', seltener Drop), werden aufgehoben wie die anderen (ein getragener bleibt dafür liegen) und mit der Leertaste (Eingabe "aktiv") ausgelöst.
  // ladung: so viele geschaffte Räume bis voll (+1 je Raum, in dem der letzte Gegner fällt). effekt: Name der Wirkung (siehe aktivSchritt), dauer in Ticks.
  // endgegner: Regel für den Raum mit lebendem Endgegner: "nicht" = der Effekt wirkt nicht auf ihn (auf die Helfer schon), "gesperrt" = der Effekt geht dort gar
  // nicht (Signal, Ladung bleibt), "wirkt" = wie sonst. Die Schlüssel dürfen nicht zugleich Gegenstände oder Fähigkeiten sein. freischaltung: wie dort (null = von Anfang an).
  const AKTIVE = {
    trillerpfeife: { name: "Trillerpfeife", beschreibung: "Schockwelle stößt Gegner weg", ladung: 2, effekt: "schockwelle", weite: 3.5, endgegner: "nicht",
                     bild: "items/trillerpfeife", farbe: "#c9ced8", freischaltung: null },
    overheadprojektor: { name: "Overheadprojektor", beschreibung: "Lichtkegel blendet Gegner 3 s", ladung: 3, effekt: "blenden", weite: 6, kegel: 0.7, dauer: 180, endgegner: "nicht",
                         bild: "items/overheadprojektor", farbe: "#f2d95c", freischaltung: null }, // kegel: Kosinus des halben Öffnungswinkels (0,7 = etwa 45°)
    hausmeisterschluessel: { name: "Hausmeisterschlüssel", beschreibung: "öffnet sofort die Türen des Raums", ladung: 4, effekt: "tueren", endgegner: "gesperrt",
                             bild: "items/hausmeisterschluessel", farbe: "#d9a441", freischaltung: null },
    klassenfoto: { name: "Klassenfoto", beschreibung: "5 s lang doppelte Würfe", ladung: 3, effekt: "doppelwurf", dauer: 300, endgegner: "wirkt",
                   bild: "items/klassenfoto", farbe: "#8fb5d9", freischaltung: null },
    stoppuhr: { name: "Stoppuhr", beschreibung: "Gegner und ihre Geschosse 3 s halb so schnell", ladung: 4, effekt: "zeitlupe", dauer: 180, endgegner: "gesperrt",
                bild: "items/stoppuhr", farbe: "#5ac0a8", freischaltung: null },
    // #59: Aktive Gegenstände I. sprung: springt auf eine zufällige freie Kachel; extraaufgabe: kostet 1 Herz (nie das letzte), bis Raumende schadenPlus mehr Wurf- und
    // Schlagschaden; trommel: beim nächsten Level-up eine neu gezogene Kartenauswahl (nur die Figur, die die Trommel gedreht hat); wunder: löst einen zufälligen anderen aktiven
    // Effekt aus (mit dessen Endgegner-Regel); gong: dauer Ticks unverwundbar und doppelter Wurfschaden (zwei Flieger wie beim Klassenfoto); teilen: jede lebende Figur heilt herzen; energie: dauer Ticks
    // abklingFaktor mal Wurf-Abklingzeit und tempoFaktor mal Tempo, danach sperre Ticks kein Wurf (Crash).
    schleichweg: { name: "Schleichweg", beschreibung: "springt auf einen zufälligen freien Platz im Raum", ladung: 3, effekt: "sprung", endgegner: "wirkt",
                   bild: "items/schleichweg", farbe: "#7a8fd9", freischaltung: null },
    extraaufgabe: { name: "Extraaufgabe", beschreibung: "ein Herz abgeben (nie das letzte), bis Raumende mehr Wurf- und Schlagschaden", ladung: 3, effekt: "extraaufgabe", schadenPlus: 1, herzKosten: 1, endgegner: "wirkt",
                    bild: "items/extraaufgabe", farbe: "#c9503c", freischaltung: null },
    lostrommel: { name: "Lostrommel", beschreibung: "beim nächsten Level-up eine neu gezogene Kartenauswahl", ladung: 5, effekt: "trommel", endgegner: "gesperrt",
                  bild: "items/lostrommel", farbe: "#d9a0e8", freischaltung: null },
    wundertuete: { name: "Wundertüte", beschreibung: "löst einen zufälligen anderen aktiven Effekt aus", ladung: 4, effekt: "wunder", endgegner: "wirkt",
                   bild: "items/wundertuete", farbe: "#f08a4b", freischaltung: null },
    gong: { name: "Gong", beschreibung: "4 s unverwundbar und doppelter Wurfschaden", ladung: 6, effekt: "gong", dauer: 240, endgegner: "wirkt",
            bild: "items/gong", farbe: "#e0b84a", freischaltung: null },
    pausenbrotTeilen: { name: "Pausenbrot teilen", beschreibung: "heilt ein Herz, im Koop jede lebende Figur", ladung: 5, effekt: "teilen", herzen: 1, endgegner: "wirkt",
                        bild: "items/pausenbrotTeilen", farbe: "#8fcf6b", freischaltung: null },
    energydrink: { name: "Energydrink", beschreibung: "6 s schneller und halbe Wurf-Abklingzeit, danach 3 s kein Wurf", ladung: 3, effekt: "energie", dauer: 360, abklingFaktor: 0.5, tempoFaktor: 1.3, sperre: 180, endgegner: "wirkt",
                  bild: "items/energydrink", farbe: "#4fd9d0", freischaltung: null },
    // Bodenzonen (#61): effekt "zone" legt eine Zone in zustand.zonen (Mitte, Radius in Kacheln, dauer in Ticks, endet spätestens beim Raumwechsel). abstand: so weit vor der Figur
    // (0 = auf ihr). folgt: die Zone liegt immer um die Figur. langsam: Gegner darin gehen nur jeden zweiten Tick (wie Kaugummi). fest: Gegner darin stehen still.
    // schaden/takt: alle takt Ticks verlieren Gegner darin schaden Leben. verfehlt: Gegner darin (nicht der Endgegner) werfen nichts. max: so viele Zonen dieser Art gleichzeitig.
    tintenfleck: { name: "Tintenfleck", beschreibung: "Fleck: Gegner darin langsam und mit Schaden", ladung: 3, effekt: "zone", endgegner: "wirkt",
                   zone: { radius: 1.5, dauer: 480, abstand: 2, folgt: false, langsam: true, fest: false, schaden: 1, takt: 30, verfehlt: false, max: 2 },
                   bild: "items/tintenfleck", farbe: "#3b3fa8", freischaltung: null },
    bunsenbrenner: { name: "Bunsenbrenner", beschreibung: "Flamme als Wurf: Getroffene brennen", ladung: 4, effekt: "flamme", endgegner: "wirkt",
                     flamme: { schaden: 1, tempo: 0.2, durchschlag: 2, brennDauer: 180, brennTakt: 30, radius: 0.3 },
                     bild: "items/bunsenbrenner", farbe: "#f07a28", freischaltung: null },
    zirkelfalle: { name: "Zirkelfalle", beschreibung: "Kreis: Gegner darin stehen fest, mit Schaden", ladung: 3, effekt: "zone", endgegner: "nicht",
                   zone: { radius: 2, dauer: 300, abstand: 2, folgt: false, langsam: false, fest: true, schaden: 1, takt: 60, verfehlt: false, max: 1 },
                   bild: "items/zirkelfalle", farbe: "#b8bcc8", freischaltung: null },
    // Flurrennen (#62): effekt "sprint": dauer Ticks läuft die Figur mit tempoFaktor mal Tempo in Blickrichtung (stoppt vor Wand, Tisch und geschlossener Tür) und rempelt jeden berührten
    // Gegner einmal: schaden Schaden, dazu Rückstoß (der Endgegner nimmt nur den Schaden).
    flurrennen: { name: "Flurrennen", beschreibung: "1 s Sprint mit dreifachem Tempo, rempelt Gegner weg", ladung: 2, effekt: "sprint", dauer: 60, tempoFaktor: 3, schaden: 2, endgegner: "wirkt",
                  bild: "items/flurrennen", farbe: "#e8503c", freischaltung: null },
    kreidestaub: { name: "Kreidestaub", beschreibung: "Wolke um dich: Gegner langsam, Schüsse gehen daneben", ladung: 3, effekt: "zone", endgegner: "wirkt",
                   zone: { radius: 2.5, dauer: 240, abstand: 0, folgt: true, langsam: true, fest: false, schaden: 0, takt: 60, verfehlt: true, max: 1 },
                   bild: "items/kreidestaub", farbe: "#f4f1e4", freischaltung: null },
    // Aktive Gegenstände II (#60), Angriff und Kontrolle. Alle Längen in Kacheln, Zeiten in Ticks. strahl: gerade Linie in Blickrichtung (endet an der Wand), trifft jeden Gegner auf der
    // Linie (Abstand zur Strecke höchstens Gegnerradius + breite) genau einmal mit schaden, bleibt dauer Ticks stehen. magnet: alle Gegner im Radius um die Figur werden dauer Ticks lang
    // mit tempo je Tick zu einem Punkt abstand Kacheln vor der Figur gezogen (Wände blockieren). kuehl: Gegner im Radius stehen dauer Ticks still (gefroren) und nehmen faktor mal Schaden;
    // boss: schwächere Werte für den Endgegner (Regel "wirkt", aber mit diesen Werten). flucht: Gegner im Radius laufen dauer Ticks lang mit tempo von der nächsten Figur weg und tun sonst nichts.
    // versteck: dauer Ticks lang verlieren Gegner das Ziel und laufen mit wirrTempo in eine Richtung, die der Kern-Zufall alle wechsel Ticks neu zieht; die Figur geht nur mit tempoFaktor
    // des Tempos; ein Wurf beendet es.
    tintenstrahl: { name: "Tintenstrahl", beschreibung: "Strahl in Blickrichtung trifft alle Gegner auf der Linie", ladung: 3, effekt: "strahl", endgegner: "wirkt",
                    strahl: { laenge: 12, breite: 0.25, dauer: 42, schaden: 12 },
                    bild: "items/tintenstrahl", farbe: "#2a2f9a", freischaltung: null },
    tafelmagnet: { name: "Tafelmagnet", beschreibung: "zieht Gegner zu einem Punkt vor dir", ladung: 3, effekt: "zug", endgegner: "nicht",
                   magnet: { radius: 6, dauer: 120, abstand: 3, tempo: 0.08 },
                   bild: "items/tafelmagnet", farbe: "#c0392b", freischaltung: null },
    kuehlakku: { name: "Kühlakku", beschreibung: "friert Gegner ein: sie stehen still und nehmen doppelten Schaden", ladung: 3, effekt: "frost", endgegner: "wirkt",
                 kuehl: { radius: 3, dauer: 150, faktor: 2, boss: { dauer: 60, faktor: 1.5 } },
                 bild: "items/kuehlakku", farbe: "#8fd8f0", freischaltung: null },
    strafarbeit: { name: "Strafarbeit", beschreibung: "Gegner im Umkreis laufen kurz weg", ladung: 3, effekt: "flucht", endgegner: "nicht",
                   flucht: { radius: 5, dauer: 120, tempo: 0.05 },
                   bild: "items/strafarbeit", farbe: "#d9a441", freischaltung: null },
    versteckspiel: { name: "Versteckspiel", beschreibung: "Gegner verlieren das Ziel, du bist langsamer, ein Wurf beendet es", ladung: 3, effekt: "versteck", endgegner: "gesperrt",
                     versteck: { dauer: 240, tempoFaktor: 0.6, wirrTempo: 0.02, wechsel: 30 },
                     bild: "items/versteckspiel", farbe: "#8a6a3c", freischaltung: null },
    // #69: Aktive Gegenstände IV (Münzen, Beute, Team). taschengeld: kostet kosten Münzen, alle Gegner im Raum nehmen schaden. snackautomat: kostet kosten Münze, der Kern-Zufall
    // zieht aus tabelle (Gewicht je Ausgang): herz (Herzen mehr, ganzzahlig) / muenzen / nichts. Herzen sind überall ganze Zahlen (die Anzeige zeichnet nur ganze Herzen):
    // statt eines halben Herzens mit Gewicht 3 von 10 gibt es ein ganzes mit Gewicht 3 von 20; Erwartung je Münze bleibt 0,15 Herz und 0,6 Münzen zurück. fundbuero: Münzen und gewöhnliche Gegenstände im Raum landen sofort bei der Figur.
    // zettelpost: partner Ladung für die andere lebende Figur, schutz Ticks unverwundbar; allein lädt sie den Anteil eigenAnteil der Ladung ihres Gegenstands wieder auf.
    // klassensprecher: der nächste Gegner (nie der Endgegner) kämpft dauer Ticks für die Figur: er läuft zum nächsten Gegner und trifft ihn alle takt Ticks mit schaden.
    taschengeld: { name: "Taschengeld-Blitz", beschreibung: "kostet 3 Münzen: alle Gegner im Raum nehmen 8 Schaden", ladung: 2, effekt: "taschengeld", kosten: 3, schaden: 8, endgegner: "wirkt",
                   bild: "items/taschengeld", farbe: "#f2c744", freischaltung: null },
    snackautomat: { name: "Snackautomat", beschreibung: "kostet 1 Münze: wirft ein Herz, 2 Münzen oder nichts aus", ladung: 1, effekt: "snack", kosten: 1, herz: 1, muenzen: 2,
                    tabelle: { herz: 3, muenzen: 6, nichts: 11 }, endgegner: "gesperrt", bild: "items/snackautomat", farbe: "#e0603c", freischaltung: null },
    fundbuero: { name: "Fundbüro", beschreibung: "alle Münzen und Gegenstände im Raum fliegen zu dir", ladung: 2, effekt: "fundbuero", endgegner: "wirkt",
                 bild: "items/fundbuero", farbe: "#8a6a4a", freischaltung: null },
    zettelpost: { name: "Zettelpost", beschreibung: "Partner +1 Ladung, du 3 s unverwundbar; allein halbe Ladung zurück", ladung: 4, effekt: "zettelpost", partner: 1, schutz: 180, eigenAnteil: 0.5, endgegner: "wirkt",
                  bild: "items/zettelpost", farbe: "#f4f1e4", freischaltung: null },
    klassensprecher: { name: "Klassensprecher", beschreibung: "ein Gegner kämpft 8 s auf deiner Seite", ladung: 5, effekt: "klassensprecher", dauer: 480, schaden: 1, takt: 20, endgegner: "nicht",
                       bild: "items/klassensprecher", farbe: "#5aa4e0", freischaltung: null },
    // Aktive Gegenstände III (#68): Raum-Objekte in zustand.objekte (Art marke, attrappe, schild, automat; enden spätestens beim Raumwechsel). Alle Zeiten in Ticks, Strecken in Kacheln.
    //   marke (Durchsage, Stinkbombe): abstand = so weit vor der Figur, verzoegerung = Ticks bis zum Einschlag, radius / schaden = Flächenschaden (flaecheSchaden), rueckstoss = Gegner (nicht der Endgegner) werden weggestoßen.
    //   attrappe (Pappaufsteller): abstand, dauer, leben = so viel Schaden hält sie aus, radius; lockt alle Gegner außer dem Endgegner (er sieht weiter die Figuren).
    //   schild (Aktenordner): abstand, dauer, radius = Größe; blockt Geschosse von Gegnern; die Figur steht dauer Ticks still (Feld "still").
    //   automat (Tischtennis-Automat): abstand, dauer, takt = Ticks zwischen zwei Bällen, schaden je Ball; höchstens einer je Figur.
    //   schwarm (Büroklammer-Schwarm): Die Ladung füllt sich nicht je Raum, sondern je besiegtem Gegner (Glas, ladung = Höchstzahl); ab mindest Stück lässt sich auslösen, es fliegen so viele
    //   Flieger (Schaden, tempo, radius, frist Ticks) wie im Glas sind (lenkt: Navi-Logik); aus der Wundertüte fliegen wunderAnzahl.
    durchsage: { name: "Durchsage", beschreibung: "Zielmarke vor dir, nach 1,5 s Einschlag mit Flächenschaden", ladung: 4, effekt: "marke", endgegner: "wirkt",
                 marke: { abstand: 5, verzoegerung: 90, radius: 2.5, schaden: 15, rueckstoss: false },
                 bild: "items/durchsage", farbe: "#e0d850", freischaltung: null },
    stinkbombe: { name: "Stinkbombe", beschreibung: "Wurf 4 Kacheln weit, nach 2 s Explosion mit Rückstoß", ladung: 2, effekt: "marke", endgegner: "wirkt",
                  marke: { abstand: 4, verzoegerung: 120, radius: 2.5, schaden: 10, rueckstoss: true },
                  bild: "items/stinkbombe", farbe: "#8bc34a", freischaltung: null },
    pappaufsteller: { name: "Pappaufsteller", beschreibung: "Attrappe lockt Gegner 5 s an", ladung: 3, effekt: "attrappe", endgegner: "nicht",
                      attrappe: { abstand: 1.5, dauer: 300, leben: 8, radius: 0.4 },
                      bild: "items/pappaufsteller", farbe: "#d9b57a", freischaltung: null },
    aktenordner: { name: "Aktenordner-Schild", beschreibung: "Ordner blockt Geschosse, du stehst 3 s still", ladung: 4, effekt: "schild", endgegner: "wirkt",
                   schild: { abstand: 1.2, dauer: 180, radius: 0.9 },
                   bild: "items/aktenordner", farbe: "#4a78a8", freischaltung: null },
    tischtennis: { name: "Tischtennis-Automat", beschreibung: "8 s Automat: alle 0,5 s ein Ball auf den nächsten Gegner", ladung: 4, effekt: "automat", endgegner: "wirkt",
                   automat: { abstand: 1.2, dauer: 480, takt: 30, schaden: 2 },
                   bild: "items/tischtennis", farbe: "#e8643c", freischaltung: null },
    bueroklammerSchwarm: { name: "Büroklammer-Schwarm", beschreibung: "Kills füllen das Glas, Auslösen schickt Mini-Flieger los", ladung: 8, effekt: "schwarm", endgegner: "wirkt",
                           schwarm: { mindest: 2, schaden: 1, tempo: 0.2, radius: 0.1, frist: 180, wunderAnzahl: 3 },
                           bild: "items/bueroklammerSchwarm", farbe: "#b8c4d8", freischaltung: null },
  };
  // Schätze (#43): Der Schatzraum (je Stockwerk genau einer, Kachel 'P' = Podest) hält einen starken Gegenstand, der ändert, wie man spielt. Format wie GEGENSTAENDE
  // (Funktion `wende`), jeder höchstens einmal pro Run (maxStufe 1, wer ihn schon hat, bekommt ihn nicht noch einmal angeboten). schule: ab welcher Schule (ohne Angabe überall).
  // Neue Felder der Figur: faecher (drei Flieger im Fächer, zusammen so viel Schaden wie einer), lenkt (Flieger lenken zum nächsten Gegner), spur (getroffene Gegner
  // werden markiert und schaden Gegnern daneben), klebt (getroffene Gegner sind langsamer). Die übrigen nutzen Felder aus #39 (abprall, durchschlag, schutzPlus, magnet).
  const SCHAETZE = {
    dreifachlocher: { name: "Dreifachlocher", beschreibung: "drei Flieger im Fächer", wirkung: { faecher: 1 }, maxStufe: 1,
                      bild: "items/dreifachlocher", farbe: "#8a8f9c", freischaltung: null },
    navi: { name: "Navi-Flieger", beschreibung: "Flieger lenken zum nächsten Gegner", wirkung: { lenkt: 1 }, maxStufe: 1,
            bild: "items/navi", farbe: "#3fb0c9", freischaltung: null },
    gummischleuder: { name: "Gummischleuder", beschreibung: "Flieger prallen zweimal ab", wirkung: { abprall: 2 }, maxStufe: 1,
                      bild: "items/gummischleuder", farbe: "#d9703c", freischaltung: null },
    textmarker: { name: "Textmarker", beschreibung: "Getroffene Gegner färben andere an: die leiden mit", wirkung: { spur: 1 }, maxStufe: 1,
                  bild: "items/textmarker", farbe: "#f2e23c", freischaltung: null },
    kaugummi: { name: "Kaugummi", beschreibung: "Getroffene Gegner kleben fest: langsamer", wirkung: { klebt: 1 }, maxStufe: 1,
                bild: "items/kaugummi", farbe: "#f08ac0", freischaltung: null },
    entschuldigung: { name: "Entschuldigungsschreiben", beschreibung: "einmal ohne Herzen: wieder aufstehen mit 1 Herz", wirkung: { entschuldigung: 1 }, maxStufe: 1,
                      bild: "items/entschuldigung", farbe: "#f0e8d0", freischaltung: null },
    brotdose: { name: "Brotdose", beschreibung: "zwei Herzen mehr, etwas langsamer", wirkung: { herzenMax: 2, herzen: 2, tempo: -0.008 }, maxStufe: 1,
                bild: "items/brotdose", farbe: "#6bbf6b", freischaltung: null },
    tafelschwamm: { name: "Tafelschwamm", beschreibung: "Flieger treffen zwei Gegner mehr", wirkung: { durchschlag: 2 }, maxStufe: 1, schule: 1,
                    bild: "items/tafelschwamm", farbe: "#e8d84a", freischaltung: null },
    stundenplan: { name: "Stundenplan", beschreibung: "länger unverwundbar, zieht Gegenstände an", wirkung: { schutzPlus: 40, magnet: 2 }, maxStufe: 1, schule: 1,
                   bild: "items/stundenplan", farbe: "#f4f1e4", freischaltung: null },
    // Einfache Werte-Items (#55): ändern nur Rate, Schaden, Größe, Entfernung. Die Zahlen stehen hier (Feld "parameter"), der Kern liest sie in `werfe` und `bewegeGeschosse`.
    // trink: Wurf alle abkling-ten Teile der Abklingzeit, Schaden mal schaden (mindestens min). waelzer: Abklingzeit mal abkling, Schaden mal schaden, Flieger mal gross.
    // nah: Zuschlag aufs Schaden je geflogener Strecke (Kacheln): erste Zeile, deren bis nicht überschritten ist; der Schaden sinkt nie unter 1.
    trinkpaeckchen: { name: "Trinkpäckchen", beschreibung: "Wurf dreimal so oft, aber halber Schaden (mindestens 1)", wirkung: { trink: 1 }, maxStufe: 1,
                      parameter: { abkling: 1 / 3, schaden: 0.5, min: 1 }, bild: "items/trinkpaeckchen", farbe: "#e8923c", freischaltung: null },
    dickerWaelzer: { name: "Dicker Wälzer", beschreibung: "Wurf langsamer, doppelter Schaden, größerer Flieger", wirkung: { waelzer: 1 }, maxStufe: 1,
                     parameter: { abkling: 1.5, schaden: 2, gross: 1.5 }, bild: "items/dickerWaelzer", farbe: "#7a4a2a", freischaltung: null },
    streberSet: { name: "Streber-Set", beschreibung: "kleine Boni auf Wurf, Schlag und Tempo", wirkung: { wurfSchaden: 0.5, schlagSchaden: 0.5, tempo: 0.004 }, maxStufe: 1,
                  bild: "items/streberSet", farbe: "#3b9a8a", freischaltung: null },
    nahwurf: { name: "Nahwurf", beschreibung: "Flieger machen aus der Nähe mehr Schaden, aus der Ferne weniger", wirkung: { nah: 1 }, maxStufe: 1,
               parameter: { staffel: [{ bis: 2, plus: 2 }, { bis: 4, plus: 1 }, { bis: 7, plus: 0 }, { bis: 1000, plus: -1 }] },
               bild: "items/nahwurf", farbe: "#c9503c", freischaltung: null },
    // Wurfart und Flugbahnen (#56): Die Figur hat genau einen Platz für eine Wurfart (Feld "wurfart" = Schlüssel; wer eine zweite aufhebt, lässt die erste liegen).
    // "wurfart: true" markiert die Wurfarten unter den Schätzen. "flug" = Werte der Flugbahn (alles in Ticks, Kacheln und Faktoren; der Rechenweg steht in bahnSchritt und werfe).
    //   bumerang: umkehr = Ticks bis zur Umkehr, schaden = Faktor auf den Wurfschaden, durchschlag = so viele Gegner je Weg (Hin- und Rückweg zählen einzeln).
    //   aufladewurf: max = Ticks bis voll geladen, schadenPlus und groesse = Zuschlag bei voller Ladung (Schaden mal 1 + schadenPlus, Radius mal 1 + groesse).
    //   kreiselFlieger: dauer = Ticks im Kreis um die Figur, radius = Kacheln. schwebeFlieger: max = Höchstzahl Ticks, die ein Flieger wartet.
    bumerang: { name: "Bumerang-Lineal", beschreibung: "Flieger kehrt um und trifft auf dem Rückweg erneut", wirkung: {}, wurfart: true, maxStufe: 1, flug: { umkehr: 26, schaden: 0.75, durchschlag: 40 },
                bild: "items/bumerang", farbe: "#c98a4b", freischaltung: null },
    aufladewurf: { name: "Aufgeladener Wurf", beschreibung: "Wurftaste halten lädt auf: größerer, stärkerer Flieger", wirkung: { aufladen: 1 }, maxStufe: 1, flug: { max: 40, schadenPlus: 2, groesse: 1 },
                   bild: "items/aufladewurf", farbe: "#e0603c", freischaltung: null },
    kreiselFlieger: { name: "Kreisel-Flieger", beschreibung: "Flieger kreisen kurz um dich, bevor sie losfliegen", wirkung: { kreisel: 1 }, maxStufe: 1, flug: { dauer: 24, radius: 0.9 },
                      bild: "items/kreiselFlieger", farbe: "#7a6be0", freischaltung: null },
    fernlenkung: { name: "Fernlenkung", beschreibung: "Flieger lassen sich mit den Richtungstasten lenken", wirkung: { fernlenkung: 1 }, maxStufe: 1, flug: {},
                   bild: "items/fernlenkung", farbe: "#3fc98a", freischaltung: null },
    schwebeFlieger: { name: "Schwebe-Flieger", beschreibung: "Flieger wartet, solange die Wurftaste gehalten wird", wirkung: { schwebe: 1 }, maxStufe: 1, flug: { max: 60 },
                      bild: "items/schwebeFlieger", farbe: "#8ad0f0", freischaltung: null },
    // Flächen-Wurfarten und Treffer-Effekte (#57). "flug" = Werte (Ticks, Kacheln, Faktoren; Rechenweg in werfe, flugMerkmale, bewegeGeschosse):
    //   wasserbombe: bogen = Ticks Flug bis zum Aufprall (der Flieger fliegt über Gegner hinweg), radius = Kacheln Flächenschaden, schaden = Faktor auf den Wurfschaden, abkling = Faktor auf die Abklingzeit.
    //   wasserspritze: frist = Ticks Lebensdauer eines Spritzers (kleine Reichweite), schaden / radius = Faktor auf Schaden und Flieger-Radius, abkling = Faktor auf die Abklingzeit (kleiner = öfter).
    //   knetmine: flug = Ticks Flug bis zum Liegenbleiben, ausloeser = Kacheln Abstand eines Gegners, der sie auslöst, frist = Ticks, die sie liegt, radius / schaden / abkling wie die Wasserbombe.
    //   kabelsalat: weite = Kacheln, so weit springt der Blitz zum nächsten Gegner, schaden = Faktor auf den Schaden des Treffers.
    //   klecksFlieger: radius = Kacheln Flächenschaden um den Treffer, schaden = Faktor auf den Schaden des Treffers (der getroffene Gegner selbst bekommt nicht noch einmal).
    wasserbombe: { name: "Wasserbombe", beschreibung: "Flug im Bogen, Flächenschaden am Aufprallpunkt", wirkung: { wasserbombe: 1 }, wurfart: true, maxStufe: 1, flug: { bogen: 16, radius: 1.6, schaden: 1.5, abkling: 1.5 },
                   bild: "items/wasserbombe", farbe: "#4aa8e8", freischaltung: null },
    wasserspritze: { name: "Wasserspritze", beschreibung: "viele kurze Spritzer, hohe Rate, kleine Reichweite", wirkung: { wasserspritze: 1 }, wurfart: true, maxStufe: 1, flug: { frist: 12, schaden: 0.35, radius: 0.7, abkling: 0.25 },
                     bild: "items/wasserspritze", farbe: "#6fd0f0", freischaltung: null },
    knetmine: { name: "Knetmine", beschreibung: "bleibt liegen und löst aus, wenn ein Gegner nah kommt", wirkung: { knetmine: 1 }, wurfart: true, maxStufe: 1, flug: { flug: 6, ausloeser: 1.4, frist: 600, radius: 1.8, schaden: 2.5, abkling: 3 },
                bild: "items/knetmine", farbe: "#d86ab0", freischaltung: null },
    kabelsalat: { name: "Kabelsalat", beschreibung: "Treffer springt als Blitz zum nächsten Gegner", wirkung: { kabel: 1 }, maxStufe: 1, flug: { weite: 4, schaden: 0.5 },
                  bild: "items/kabelsalat", farbe: "#f0d030", freischaltung: null },
    klecksFlieger: { name: "Klecks-Flieger", beschreibung: "jeder Treffer macht kleinen Flächenschaden ringsum", wirkung: { klecks: 1 }, maxStufe: 1, flug: { radius: 1.2, schaden: 0.4 },
                     bild: "items/klecksFlieger", farbe: "#2a6bd0", freischaltung: null },
    // Begleiter (#63), Schatz: der Radiergummi kreist um die Figur (Werte in BEGLEITER.radiergummikreis)
    radiergummikreis: { name: "Radiergummi-Kreis", beschreibung: "Ein Radiergummi kreist um dich: blockt Geschosse, schadet Gegnern", wirkung: { radierkreis: 1 }, maxStufe: 1, endgegner: "wirkt",
                        bild: "items/radiergummikreis", farbe: "#f0a8b8", freischaltung: null },
  };
  const OBJEKTE_MAX = 6; // Raum-Objekte (#68): so viele Zielmarken zugleich, die älteste verfällt
  const ATTRAPPE_TAKT = 30; // Ticks zwischen zwei Berührungsschäden an der Attrappe (#68)
  const KNALL_DAUER = 10; // Ticks, die ein Knall oder Blitz sichtbar bleibt (nur Darstellung, Feld "knalle" im Zustand)
  // Rollen-Gegenstände (#62), Teil von SCHAETZE (Schätze auf dem Podest). Neue Felder der Figur: rempel (die Rolle schadet Gegnern, einmal je Gegner und Rolle: parameter.schaden),
  // gleit (die Rolle nutzt parameter.weite und .ticks statt ROLLE; danach noch parameter.schutz Ticks unverwundbar; die längere Abklingzeit steht in wirkung.abklingRolle),
  // pult (Rollen gegen einen Tisch 'o' kippt ihn zum Pult 'q': Hindernis bis Raumende, es blockt Gegner und ihre Geschosse, eigene Flieger fliegen darüber).
  Object.assign(SCHAETZE, {
    rempelRolle: { name: "Rempel-Rolle", beschreibung: "die Rolle schadet Gegnern, durch die du rollst", wirkung: { rempel: 1 }, maxStufe: 1,
                   parameter: { schaden: 2 }, bild: "items/rempelRolle", farbe: "#c9503c", freischaltung: null },
    gleitsocken: { name: "Gleitsocken", beschreibung: "Rolle wird ein weiter, schneller Sprung mit längerer Unverwundbarkeit, dafür längere Abklingzeit", wirkung: { gleit: 1, abklingRolle: 48 }, maxStufe: 1,
                   parameter: { weite: 5, ticks: 14, schutz: 30 }, bild: "items/gleitsocken", farbe: "#8ad0f0", freischaltung: null },
    pultKippen: { name: "Pult kippen", beschreibung: "Rollen gegen einen Tisch kippt ihn um: Deckung gegen Geschosse bis Raumende", wirkung: { pult: 1 }, maxStufe: 1,
                  bild: "items/pultKippen", farbe: "#a8703c", freischaltung: null },
  });
  // Schutz und Geschoss-Abwehr (#58), Schätze auf dem Podest. Neue Felder der Figur: notfallMax (1: hat den Notfallknopf) und notfallBenutzt (so viele Ladungen sind in diesem Stockwerk
  // schon weg; der Vorrat kommt zurück, wenn ein neues Stockwerk beginnt), umschlag (1: hat den Schutzumschlag) und umschlagWeg (der Umschlag hat in diesem Raum schon einen Treffer abgefangen;
  // wird beim Betreten eines Raums gelöscht).
  //   notfallknopf: parameter.vorrat = Ladungen je Stockwerk, Index = Schule (Schule 1: 1, Schule 2: 2). Eigene Taste (Eingabe "notfall", Bit 10): löscht alle gegnerischen Geschosse.
  //   Ohne gegnerisches Geschoss im Raum passiert nichts (die Ladung bleibt).
  Object.assign(SCHAETZE, {
    notfallknopf: { name: "Notfallknopf", beschreibung: "Taste Q löscht alle gegnerischen Geschosse (Vorrat je Stockwerk)", wirkung: { notfallMax: 1 }, maxStufe: 1,
                    parameter: { vorrat: [1, 2] }, bild: "items/notfallknopf", farbe: "#e0403c", freischaltung: null },
    schutzumschlag: { name: "Schutzumschlag", beschreibung: "fängt den ersten Treffer in jedem Raum ab", wirkung: { umschlag: 1 }, maxStufe: 1,
                      bild: "items/schutzumschlag", farbe: "#6fa8e8", freischaltung: null },
  });
  // Karten zur Geschoss-Abwehr (#58), beim Stufenaufstieg zu wählen. Neue Felder der Figur: alarm (1: Alarmfolie, braucht den Notfallknopf: "braucht" nennt das Feld, das die Figur haben muss,
  // sonst wird die Karte nicht angeboten) und alarmWeg (in diesem Raum schon ausgelöst), parade (1: Lineal-Parade).
  // Abfangflieger und Löschpapier-Flieger (Geschosse zerstören bzw. fressen) sind entfernt (#80: zu stark); alte Felder "abfang" und "frisst" an einer Figur wirken nicht mehr.
  Object.assign(FAEHIGKEITEN, {
    alarmfolie: { name: "Alarmfolie", beschreibung: "ein Treffer löst einmal je Raum einen Notfallknopf aus", wirkung: { alarm: 1 }, maxStufe: 1, braucht: "notfallMax",
                  bild: "items/alarmfolie", farbe: "#f2d95c", freischaltung: null },
    linealParade: { name: "Lineal-Parade", beschreibung: "dein Schlag dreht gegnerische Geschosse um: sie schaden dann Gegnern", wirkung: { parade: 1 }, maxStufe: 1,
                    bild: "items/linealParade", farbe: "#c9a96a", freischaltung: null },
  });
  const NOTFALL_ZEIGEN = 24; // Ticks, die die Anzeige des Notfallknopfs sichtbar bleibt (nur Darstellung)
  const KREISEL_DREH = { c: 0.9689124217106447, s: 0.24740395925452294 }; // Kosinus und Sinus von 0,25 (Bogenmaß): so weit dreht sich ein kreisender Flieger pro Tick
  const LENK_DREH = { c: 0.9975510002532796, s: 0.06994284733753277 }; // Kosinus und Sinus von 0,07: so weit dreht die Fernlenkung pro Tick
  const LENK_TOTZONE = 0.035; // unterhalb dieses Sinus zum Wunschwinkel dreht die Fernlenkung nicht (sonst zittert der Flieger)
  const FAECHER_WINKEL = { c: 0.9800665778412416, s: 0.19866933079506122 }; // Kosinus und Sinus von 0,2 (Bogenmaß): so weit weichen die äußeren Flieger ab
  const LENK_WEITE = 7; // Kacheln: so weit sieht der Navi-Flieger einen Gegner
  const LENK_STAERKE = 0.12; // Anteil der Richtung zum Gegner, der pro Tick zur Flugrichtung kommt
  const MARKIERT_DAUER = 150; // Ticks, die ein getroffener Gegner mit dem Textmarker markiert bleibt
  const MARKIERT_TAKT = 25; // alle so viele Ticks verlieren Gegner neben einem markierten 1 Leben
  const MARKIERT_WEITE = 1.6; // Kacheln
  const KLEBT_DAUER = 120; // Ticks, die ein getroffener Gegner mit dem Kaugummi langsam ist (er bewegt sich nur jeden zweiten Tick)
  const SCHATZ_SALZ = 0x2c9277b5;

  // Synergien (#44, #67, #70): Wer bestimmte Zutaten zugleich hat, bekommt eine Wirkung, die mehr ist als beide einzeln. Eine Synergie ist ein Eintrag hier: name, beschreibung,
  // zutaten (alle nötig), wahlfrei wert (die Zahlen der Wirkung, Ticks: 60 je Sekunde, Strecken in Kacheln), endgegner (Regel wie bei AKTIVE: "nicht" = wirkt nicht auf lebende
  // Endgegner, "wirkt", "–" = nicht betroffen), bild (grafik/<bild>.png; fehlt es, steht es in der Liste fehlender Assets, #54; Ton ton/<id>.mp3 siehe Ton.ereignisse) und
  // koop: true = nur im Koop möglich (die Zutaten sind zwei aktive Gegenstände, eine Figur trägt aber nur einen; die Werte-Übersicht schreibt "(Koop)" dazu).
  // Zutat-Arten (zutatDa):
  //   { feld, name }            = ein Feld der Figur ist größer als 0 (so wirken Schätze UND Fähigkeiten, egal woher das Feld kommt),
  //   { feld, ist, name }       = das Feld hat genau diesen Wert (Felder mit einem Schlüssel: "aktiv" = getragener aktiver Gegenstand, "wurfart");
  //                               mit team: true genügt es, wenn eine andere lebende Figur ihn hat (Koop),
  //   { eineVon: [...], name }  = eine der Zutaten in der Liste genügt ("oder"),
  //   { immer: true, name }     = gehört ohnehin zum Spiel (Grundregel).
  // Die Wirkung selbst hängt der Kern an der Stelle ein, die sie ändert (Suche nach "hatSyn" und "aktiveSynergien"). Alles folgt aus den Feldern der Figuren, es gibt keinen Zufall.
  // Die Synergien aus #44 ändern weder Wurfschaden noch Wurfrate noch das Leben der Gegner; die aus #67/#70 dürfen Schaden machen (Werte hier im Datensatz).
  const SYNERGIEN = {
    schlaueKreide: { name: "Schlaue Kreide", beschreibung: "Flieger suchen nach jedem Durchschlag ein neues Ziel", bild: "items/schlaueKreide",
                     zutaten: [{ feld: "lenkt", name: "Navi-Flieger" }, { feld: "durchschlag", name: "Durchschlag" }] },
    echoNavi: { name: "Echo-Navi", beschreibung: "Flieger suchen nach jedem Abprall ein neues Ziel", bild: "items/echoNavi",
                zutaten: [{ feld: "lenkt", name: "Navi-Flieger" }, { feld: "abprall", name: "Abprall" }] },
    billard: { name: "Pausenhof-Billard", beschreibung: "Nach jedem Abprall trifft der Flieger einen Gegner mehr", bild: "items/billard",
               zutaten: [{ feld: "abprall", name: "Abprall" }, { feld: "durchschlag", name: "Durchschlag" }] },
    farbfaecher: { name: "Farbfächer", beschreibung: "drei Farbspuren: Markierte bleiben doppelt so lange gefärbt", bild: "items/farbfaecher",
                   zutaten: [{ feld: "spur", name: "Textmarker" }, { feld: "faecher", name: "Dreifachlocher" }] },
    klebewand: { name: "Klebewand", beschreibung: "Zurückgestoßene Gegner kleben an der Wand fest", bild: "items/klebewand",
                 zutaten: [{ feld: "klebt", name: "Kaugummi" }, { immer: true, name: "Rückstoß" }] },
    turboNavi: { name: "Turbo-Navi", beschreibung: "Schnelle Navi-Flieger lenken doppelt so stark", bild: "items/turboNavi",
                 zutaten: [{ feld: "lenkt", name: "Navi-Flieger" }, { feld: "wurfTempo", name: "Flieger-Tempo" }] },
    // #67: Verbindungen aus beiden Ideenlisten
    doppelterUmschlag: { name: "Doppelter Umschlag", beschreibung: "Der Schutzumschlag lädt sich nach 10 Sekunden wieder auf", endgegner: "wirkt", bild: "items/doppelterUmschlag",
                         wert: { laden: 600 }, // laden: Ticks, bis der Umschlag nach einem abgefangenen Treffer wieder einen abfängt
                         zutaten: [{ feld: "umschlag", name: "Schutzumschlag" }, { feld: "schutzPlus", name: "Heftumschlag" }] },
    magnetKreis: { name: "Magnet-Kreis", beschreibung: "Der Radiergummi zieht Münzen und Funde in seinem Umkreis an", endgegner: "–", bild: "items/magnetKreis",
                   wert: { radius: 2.5 }, // radius: Gegenstände so nah am Radiergummi rutschen zur Figur
                   zutaten: [{ feld: "radierkreis", name: "Radiergummi-Kreis" }, { feld: "magnet", name: "Magnet" }] },
    farbenfleck: { name: "Farbenfleck", beschreibung: "Der Klecks färbt alle Gegner im Umkreis mit dem Textmarker an", endgegner: "wirkt", bild: "items/farbenfleck",
                   wert: { radius: 2.5 }, // radius: alle Gegner so nah am Klecks werden markiert
                   zutaten: [{ feld: "klecks", name: "Klecks-Flieger" }, { feld: "spur", name: "Textmarker" }] },
    helferFaecher: { name: "Helfer-Fächer", beschreibung: "Der Banknachbar wirft im Fächer: drei Flieger statt einem", endgegner: "–", bild: "items/helferFaecher",
                     wert: { anzahl: 3 }, // anzahl: Flieger im Fächer; der Schaden des Banknachbarn teilt sich auf sie (Gesamtschaden bleibt)
                     zutaten: [{ feld: "banknachbar", name: "Banknachbar" }, { feld: "faecher", name: "Dreifachlocher" }] },
    // "Flummi/Kreide": eines von beiden genügt (Abprall oder Durchschlag); die Wirkung hängt nicht davon ab, welches es ist.
    rueckbahn: { name: "Rückbahn", beschreibung: "Der Bumerang prallt auf dem Rückweg an Wänden ab, statt zu verschwinden", endgegner: "–", bild: "items/rueckbahn",
                 wert: { prall: 2 }, // prall: so oft prallt der Bumerang auf dem Rückweg an einer Wand ab
                 zutaten: [{ feld: "wurfart", ist: "bumerang", name: "Bumerang-Lineal" },
                           { eineVon: [{ feld: "abprall", name: "Flummi" }, { feld: "durchschlag", name: "Kreide" }], name: "Flummi oder Kreide" }] },
    // Klebepfütze: die Zone merkt sich beim Legen, dass sie klebt (Feld kleb), und klebt weiter, auch wenn die Figur den Gegenstand inzwischen abgelegt hat.
    // Der Endgegner ("wirkt") klebt nicht dauerhaft: je bossTakt Ticks in der Zone steht er nur bossFest Ticks still, dann reißt er sich los.
    klebepfuetze: { name: "Klebepfütze", beschreibung: "Gegner in Tintenfleck oder Kreidestaub kleben fest (der Endgegner nur kurz)", endgegner: "wirkt", bild: "items/klebepfuetze",
                    wert: { bossTakt: 120, bossFest: 30 },
                    zutaten: [{ eineVon: [{ feld: "aktiv", ist: "tintenfleck", name: "Tintenfleck" }, { feld: "aktiv", ist: "kreidestaub", name: "Kreidestaub" }], name: "Tintenfleck oder Kreidestaub" },
                              { feld: "klebt", name: "Kaugummi" }] },
    // "Lineal-Parade + Navi (und Gummischleuder)": nötig sind Parade und Navi (zurückgeschlagene Geschosse suchen Gegner); mit der Gummischleuder (Feld "abprall") prallen sie außerdem ab.
    paradeNavi: { name: "Parade-Navi", beschreibung: "Zurückgeschlagene Geschosse suchen Gegner (mit Gummischleuder prallen sie ab)", endgegner: "wirkt", bild: "items/paradeNavi",
                  zutaten: [{ feld: "parade", name: "Lineal-Parade" }, { feld: "lenkt", name: "Navi-Flieger" }] },
    // "Klingel" = die Geschoss-Löschung des Notfallknopfs: sie stößt zusätzlich alle Gegner in der Weite der Trillerpfeife weg.
    alarmwelle: { name: "Alarmwelle", beschreibung: "Der Notfallknopf stößt Gegner zusätzlich weg", endgegner: "nicht", bild: "items/alarmwelle",
                  zutaten: [{ feld: "notfallMax", name: "Notfallknopf" }, { feld: "aktiv", ist: "trillerpfeife", name: "Trillerpfeife" }] },
    konfettiFoto: { name: "Konfetti-Foto", beschreibung: "Unter Doppelwurf fliegt jeder Konfetti-Flieger doppelt", endgegner: "wirkt", bild: "items/konfettiFoto",
                    zutaten: [{ feld: "konfetti", name: "Konfetti-Ring" }, { feld: "aktiv", ist: "klassenfoto", name: "Klassenfoto" }] },
    // #70: Synergien mit aktiven Gegenständen
    wirbelSchwamm: { name: "Wirbel-Schwamm", beschreibung: "Der Tafelmagnet staut Gegner am Punkt, ein Flieger trifft alle Gestauten", endgegner: "wirkt", bild: "items/wirbelSchwamm",
                     wert: { radius: 1.2, anteil: 1, tempoFaktor: 1.5 }, // radius: Kacheln um den getroffenen Gestauten; anteil: Anteil des Fliegerschadens für die anderen; tempoFaktor: schnellerer Zug
                     zutaten: [{ feld: "aktiv", ist: "tafelmagnet", name: "Tafelmagnet" }, { feld: "durchschlag", name: "Tafelschwamm" }] },
    sammelschlag: { name: "Sammelschlag", beschreibung: "Der Tafelmagnet zieht zusammen, dann schlägt dort die Durchsage oder Stinkbombe des Partners ein", endgegner: "wirkt", bild: "items/sammelschlag", koop: true,
                    wert: { schadenFaktor: 1 }, // schadenFaktor: mal Schaden der Marke des Partners
                    zutaten: [{ feld: "aktiv", ist: "tafelmagnet", team: true, name: "Tafelmagnet" },
                              { eineVon: [{ feld: "aktiv", ist: "durchsage", team: true, name: "Durchsage" }, { feld: "aktiv", ist: "stinkbombe", team: true, name: "Stinkbombe" }], name: "Durchsage oder Stinkbombe" }] },
    // Eisfarbe: faktor mal Frostfaktor des Kühlakkus (Gegner: 2 → 4); den Endgegner (Kühlakku dort nur 1,5) trifft es höchstens mit bossFaktor; dazu alle takt Ticks schaden Leben, solange er gefroren ist.
    eisfarbe: { name: "Eisfarbe", beschreibung: "Der Kühlakku färbt markierte oder klebrige Gegner ein: Dauerschaden und doppelt so viel Schaden wie sonst im Frost", endgegner: "wirkt", bild: "items/eisfarbe",
                wert: { faktor: 2, bossFaktor: 2, takt: 30, schaden: 1 },
                zutaten: [{ feld: "aktiv", ist: "kuehlakku", name: "Kühlakku" }, { eineVon: [{ feld: "spur", name: "Textmarker" }, { feld: "klebt", name: "Kaugummi" }], name: "Textmarker oder Kaugummi" }] },
    blendstrahl: { name: "Blendstrahl", beschreibung: "Geblendete Gegner bleiben länger stehen, der Tintenstrahl zielt auf sie und trifft sie sicher", endgegner: "wirkt", bild: "items/blendstrahl", koop: true,
                   wert: { plusDauer: 60, breite: 3 }, // plusDauer: Ticks länger geblendet; breite: mal Strahlbreite für geblendete Gegner (Treffer fast sicher)
                   zutaten: [{ feld: "aktiv", ist: "overheadprojektor", team: true, name: "Overheadprojektor" }, { feld: "aktiv", ist: "tintenstrahl", team: true, name: "Tintenstrahl" }] },
  };
  const KLEBT_WAND_DAUER = 90; // Ticks, die ein Gegner mit der Klebewand an der Wand festsitzt

  // Welche Synergien wirken bei dieser Figur? (Liste von Schlüsseln aus SYNERGIEN)
  // team (wahlfrei): alle Figuren; nur Zutaten mit team: true schauen auch bei den anderen lebenden Figuren nach (Koop, #70). Die Reihenfolge folgt SYNERGIEN.
  function aktiveSynergien(s, team) {
    return Object.keys(SYNERGIEN).filter((id) => SYNERGIEN[id].zutaten.every((z) => zutatDa(s, z, team)));
  }
  // Hat die Figur s diese Zutat? (Zutat-Arten siehe SYNERGIEN)
  function zutatDa(s, z, team) {
    if (z.immer) return true;
    if (z.eineVon) return z.eineVon.some((u) => zutatDa(s, u, team));
    if (z.ist === undefined) return s[z.feld] > 0;
    return s[z.feld] === z.ist || (!!z.team && (team || []).some((f) => f !== s && lebt(f) && f[z.feld] === z.ist));
  }
  // Wirkt die Synergie id auf diesen Gegner? (Endgegner-Regel "nicht" schont lebende Endgegner)
  const synTrifft = (id, g) => !(SYNERGIEN[id].endgegner === "nicht" && GEGNERTYPEN[g.typ].endgegner);
  const hatSyn = (g, id) => !!g.syn && g.syn.includes(id); // trägt dieser Flieger die Synergie? (beim Wurf aus der Figur übernommen)

  // Meldung "Synergie: …", wenn eine Figur eine Synergie zum ersten Mal hat (merkt sich die Figur im Feld "synergien"). Liefert { spieler, meldung }.
  function synergienMelden(spieler, meldung) {
    const aus = spieler.map((s) => {
      const bekannt = s.synergien || [];
      const frisch = aktiveSynergien(s, spieler).filter((id) => !bekannt.includes(id));
      if (frisch.length === 0) return s;
      meldung = { text: frisch.length === 1 ? "Synergie: " + SYNERGIEN[frisch[0]].name + " – " + SYNERGIEN[frisch[0]].beschreibung // mehrere auf einmal (#67): alle Namen, sonst ginge eine verloren
                                             : "Synergien: " + frisch.map((id) => SYNERGIEN[id].name).join(" + "), ticksRest: MELDUNG_DAUER };
      return { ...s, synergien: bekannt.concat(frisch) };
    });
    return { spieler: aus, meldung };
  }

  // Münzen und Schulkiosk (#45): Besiegte Gegner lassen Münzen fallen (Gegenstand "muenze" mit Feld wert) statt Gegenstände; gekauft wird im Schulkiosk
  // (je Stockwerk ein Raum, Kachel 'W' = Warenplatz). muenzen: Chance und Wert je Art des besiegten Gegners (klein = abgespaltenes Heft, elite = verstärkt,
  // endgegner). herzChance: sehr selten fällt statt der Münze ein Apfel (Heilung kommt hauptsächlich aus dem Kiosk). sortiment: Ware -> preis (Münzen in Schule 1),
  // gewicht (Auswahl für die freien Plätze), schule (ab welcher Schule, 0 = Schule 1); der Apfel liegt immer da, dazu das Pausenbrot (sobald freigeschaltet) oder ein zweiter Apfel.
  // preisFaktor: Preise je Schule (gerundet). blinkDauer: Ticks, die der Preis rot blinkt, wenn das Geld nicht reicht. Gewürfelt wird aus Abwandlungen des Stands.
  const KIOSK_SALZ = 0x1f3d5b79;
  const KIOSK = {
    muenzen: { normal: { chance: 0.65, wert: 1 }, klein: { chance: 0.3, wert: 1 }, elite: { chance: 0.9, wert: 2 }, endgegner: { chance: 1, wert: 10 } },
    herzChance: 0.02,
    sortiment: {
      apfel: { preis: 2, gewicht: 0 }, pausenbrot: { preis: 4, gewicht: 0 }, herz: { preis: 8, gewicht: 3 }, turnschuh: { preis: 6, gewicht: 2 },
      stift: { preis: 7, gewicht: 2 }, lineal: { preis: 6, gewicht: 2 }, radiergummi: { preis: 8, gewicht: 2 }, schulranzen: { preis: 10, gewicht: 2, schule: 1 },
      klassenkasse: { preis: 12, gewicht: 1 }, kioskgutschein: { preis: 5, gewicht: 1 }, // #66
      notfallPausenbrot: { preis: 7, gewicht: 1 }, // #65
    },
    preisFaktor: [1, 1.5],
    blinkDauer: 30,
  };

  // Beute der Endgegner (#52): Zusätzlich zu den Münzen lässt ein besiegter Endgegner anzahl[0] bis anzahl[1] Gegenstände fallen (normaler Pool, gewichtet, nur was bei
  // einer lebenden Figur wirkt). aktivChance: Chance, dass einer davon stattdessen ein aktiver Gegenstand ist, den keine lebende Figur trägt. radius: so weit um den Endgegner
  // (in Kacheln) liegen sie verstreut, nur auf freien Bodenkacheln. Gewürfelt wird aus Abwandlungen des Stands (eigenes Salz): die übrigen Ziehungen bleiben gleich.
  const BEUTE_SALZ = 0x3a7c91d5;
  const ENDGEGNER_BEUTE = { anzahl: [1, 2], aktivChance: 0.22, radius: 3 };

  const AKTIV_CHANCE_RAUM = 0.08; // Chance, dass ein 'g'-Platz beim Betreten des Raums einen aktiven Gegenstand statt eines gewöhnlichen trägt
  const AKTIV_CHANCE_DROP = 0.03; // dasselbe für einen Drop (selten: nur wenn überhaupt etwas fällt)
  const VERSTECK_SALZ = 0x51ed270b; // #60: eigene Abwandlung des Zufallsstands für die wirren Richtungen beim Versteckspiel
  const SPRUNG_SALZ = 0x3a7c15e1, WUNDER_SALZ = 0x6c1d2f93; // #59: eigene Abwandlungen des Zufallsstands für Schleichweg und Wundertüte (der Stand selbst dreht sich nicht weiter)
  const SNACK_SALZ = 0x51a3c7d9; // #69: Snackautomat (eigene Abwandlung des Zufallsstands)
  const KONFETTI_RICHTUNGEN = [[1, 0], [0.7071067811865476, 0.7071067811865476], [0, 1], [-0.7071067811865476, 0.7071067811865476], [-1, 0], [-0.7071067811865476, -0.7071067811865476], [0, -1], [0.7071067811865476, -0.7071067811865476]]; // 8 Richtungen, Einheitsvektoren
  const SIGNAL_DAUER = 30; // Ticks, die das Signal "geht nicht" (Leertaste ohne volle Ladung) sichtbar bleibt
  const ZEIGEN_DAUER = 24; // Ticks, die die Anzeige der Wirkung (Welle, Kegel) sichtbar bleibt (nur Darstellung)
  const DOPPELWURF_ABSTAND = 0.25; // Klassenfoto: die beiden Würfe fliegen so weit links und rechts der Wurflinie

  // Seltene Fundstücke (#40): Besiegte Gegner lassen sehr selten eines fallen (statt eines normalen Drops, auch am 'g'-Platz kommt eines vor). Beim Aufheben
  // wirkt der Effekt sofort und einmalig, und zwar auf ALLE lebenden Figuren bzw. den ganzen Raum (im Koop gilt also für beide dasselbe, egal wer aufhebt).
  // gewicht: relative Häufigkeit unter den Fundstücken; je schon aufgehobenem Stück desselben Typs im Run sinkt es (gewicht / (1 + SELTEN_SERIE * Anzahl)).
  // endgegner: Regel für lebende Endgegner im Raum: "nicht" = der Effekt wirkt nicht auf sie (auf ihre Helfer schon), "wirkt" = wie auf alle.
  // effekt: Name der Wirkung (siehe seltenWirkung). Die Schlüssel dürfen nicht zugleich Gegenstände, Fähigkeiten oder aktive Gegenstände sein.
  const SELTENE = {
    feueralarm: { name: "Feueralarm", beschreibung: "Alle Gegner erstarren 6 Sekunden", effekt: "erstarren", dauer: 360, endgegner: "nicht", gewicht: 3,
                  bild: "items/feueralarm", farbe: "#e8402a" },
    hitzefrei: { name: "Hitzefrei", beschreibung: "Alle Gegner verlieren die Hälfte ihrer Leben", effekt: "halbieren", endgegner: "nicht", gewicht: 3,
                 bild: "items/hitzefrei", farbe: "#f2a93b" },
    zeugnis: { name: "Zeugnis", beschreibung: "Sofort eine Stufe höher", effekt: "aufstieg", endgegner: "wirkt", gewicht: 2,
               bild: "items/zeugnis", farbe: "#e8d9a0" },
    pausenklingel: { name: "Pausenklingel", beschreibung: "Alle gegnerischen Geschosse verschwinden", effekt: "geschosse", endgegner: "wirkt", gewicht: 3,
                     bild: "items/pausenklingel", farbe: "#f2d95c" },
    notenpolster: { name: "Notenpolster", beschreibung: "8 Sekunden unverwundbar", effekt: "unverwundbar", dauer: 480, endgegner: "wirkt", gewicht: 3,
                    bild: "items/notenpolster", farbe: "#6fa8e8" },
    klassenbuch: { name: "Klassenbuch", beschreibung: "Alle Herzen sind wieder voll", effekt: "heilen", endgegner: "wirkt", gewicht: 2,
                   bild: "items/klassenbuch", farbe: "#5aa469" },
  };
  const SELTEN_CHANCE_DROP = 0.015; // Chance, dass ein Drop ein seltenes Fundstück ist (statt eines gewöhnlichen oder aktiven Gegenstands)
  const SELTEN_CHANCE_RAUM = 0.02; // dasselbe für einen 'g'-Platz beim Betreten des Raums
  const SELTEN_SERIE = 2; // je aufgehobenem Stück desselben Typs im Run wächst der Teiler des Gewichts um so viel (kaum Serien desselben Effekts)
  const SELTEN_MELDUNG_DAUER = 150; // Ticks, die die große Einblendung beim Auslösen sichtbar bleibt

  // Freischaltungen (#17): Im Datensatz steht freischaltung: null (von Anfang an) oder { bedingung: "<Name>", ...Angaben }.
  // Eine neue Bedingung ist ein neuer Eintrag hier: erfuellt(zustand, f) prüft Zustand (und Statistik) des Runs, text(f) ist die Anzeige.
  const BEDINGUNGEN = {
    besiegt: { erfuellt: (z, f) => z.statistik.besiegt >= f.anzahl, text: (f) => "Besiege " + f.anzahl + " Gegner in einem Run" },
    ebene: { erfuellt: (z, f) => z.ebene <= f.ebene, text: (f) => (f.ebene === 0 ? "Erreiche das Erdgeschoss" : "Erreiche Ebene " + f.ebene) },
    stufe: { erfuellt: (z, f) => z.spieler.some((s) => s.stufe >= f.stufe), text: (f) => "Erreiche Stufe " + f.stufe },
    // Entscheidung (#30): "sieg" (Phase sieg) ist jetzt der Sieg über Schule 2, also der ganze Run. Was früher am ersten Sieg hing (Taschenrechner),
    // hängt weiter am Sieg über die Glocke in Schule 1: "schule1" gilt, sobald die Figur durch den Ausgang in Schule 2 gekommen ist.
    // Seit #74 hat der Run drei Schulen: "schule2" gilt, sobald Schule 3 erreicht ist; "schule3" erst beim Sieg des Runs (Phase sieg).
    schule1: { erfuellt: (z) => (z.schule || 0) >= 1, text: () => "Schaffe Schule 1" },
    schule2: { erfuellt: (z) => (z.schule || 0) >= 2 || z.phase === "sieg", text: () => "Schaffe Schule 2" },
    schule3: { erfuellt: (z) => (z.schule || 0) >= 3 || z.phase === "sieg", text: () => "Schaffe Schule 3" }, // #97: nach Schule 3 kommt das Mathe-Finale; erreicht = geschafft
    sieg: { erfuellt: (z) => z.phase === "sieg", text: () => "Gewinne einen Run" },
    dunkel: { erfuellt: (z) => z.phase === "sieg" && !!z.dunkel, text: () => "Entkomme dem Dark Mode" }, // #113
  };
  const bedingungText = (f) => (BEDINGUNGEN[f.bedingung] ? BEDINGUNGEN[f.bedingung].text(f) : f.bedingung);
  // Zufallspool: nur Typen ohne Bedingung oder in der Liste `frei` (zustand.freigeschaltet)
  const offen = (tabelle, typ, frei) => tabelle[typ].freischaltung === null || (frei || []).includes(typ);
  // Gültige Liste: nur bekannte, bedingte Typen, ohne Doppelte, Reihenfolge bleibt
  const bereinigt = (liste) => (Array.isArray(liste) ? liste : []).filter((t, k, a) => FREISCHALTBAR.some((f) => f.typ === t) && a.indexOf(t) === k);
  // Am Ende jedes Ticks: Wer die Bedingung jetzt erfüllt und noch nicht freigeschaltet ist, kommt in neuFreigeschaltet.
  function pruefeFreischaltungen(zustand) {
    // Im Koop zählt auch ein Typ, den der Mitspieler mitgebracht hat, als neu erspielt, sobald seine Bedingung im gemeinsamen Run erfüllt ist
    // (so geht er nicht verloren, wenn der Rechner nur seine eigenen plus die neu erspielten speichert, siehe zuSpeichern).
    const frei = zustand.spieler.length > 1 ? [] : zustand.freigeschaltet || [];
    const neu = zustand.neuFreigeschaltet || [];
    const dazu = FREISCHALTBAR.filter((f) => !frei.includes(f.typ) && !neu.includes(f.typ)
      && BEDINGUNGEN[f.freischaltung.bedingung] && BEDINGUNGEN[f.freischaltung.bedingung].erfuellt(zustand, f.freischaltung)).map((f) => f.typ);
    return dazu.length === 0 ? zustand : { ...zustand, neuFreigeschaltet: neu.concat(dazu) };
  }
  // Was die Hülle am Ende eines Runs speichert: die eigenen (beim Start geladenen) plus die neu erspielten; nichts, was nur der Mitspieler mitbrachte.
  function zuSpeichern(eigene, zustand) {
    return bereinigt((eigene || []).concat(zustand.neuFreigeschaltet || []));
  }
  // Anzeige „Neu freigeschaltet“: nur Typen, die ich (mein Rechner, `eigene`) vorher nicht hatte. Im Koop zählt ein vom Mitspieler
  // mitgebrachter Typ im Run als neu erspielt (siehe pruefeFreischaltungen), für den Mitbringer ist er aber nicht neu.
  // Koop (#19): die Freischaltungen beider Spieler für den gemeinsamen Run: erst die des Hosts, dann was beim Gast dazukommt (gültig, ohne Doppelte).
  // Beide Rechner bekommen dieselben zwei Listen und rechnen daher dieselbe Liste.
  const vereinigt = (host, gast) => bereinigt((Array.isArray(host) ? host : []).concat(Array.isArray(gast) ? gast : []));
  function neuFuerMich(eigene, zustand) {
    return (zustand.neuFreigeschaltet || []).filter((t) => !(eigene || []).includes(t));
  }
  const MAGNET_TEMPO = 0.12; // Kacheln pro Tick, mit denen der Magnet (#39) einen Gegenstand heranzieht (schneller als die Figur läuft)
  const GEGENSTAND_RADIUS = 0.3; // so nah muss die Figur kommen, um ihn aufzuheben
  const MELDUNG_DAUER = 120; // Ticks, die die Meldung beim Aufheben sichtbar bleibt
  const DROP_CHANCE = 0.15; // Wahrscheinlichkeit, dass ein besiegter Gegner einen Gegenstand fallen lässt

  // Spieler: Startwerte
  const SPIELER_RADIUS = 0.3;
  const SPIELER_TEMPO = 0.08; // Kacheln pro Tick
  const START_HERZEN = 3;
  const START_WURF_SCHADEN = 1;
  const START_SCHLAG_SCHADEN = 3; // #38: war 2
  const START_STUFE = 1;
  const AUSSEHEN_ANZAHL = 7; // Figurwahl (#35): so viele Aussehen gibt es (Bilder spieler-1 bis spieler-7); sie ändern keinen Wert
  // Easy Mode (#83): zustand.modus ist "normal" oder "easy" (Wahl auf dem Titel, Eingabe easyUmschalten; online bestimmt der Host). Alle Werte hier:
  //   herzenPlus: so viele Herzen mehr zum Start (nicht für eine Figur mit herzenFest, der Nerd bleibt bei 1 Herz)
  //   schaden: Faktor auf jeden Treffer eines Gegners (Geschoss, Berührung, Fläche); 0,5 = ein halbes Herz je Treffer, das HUD zeigt halbe Herzen
  //   gegnerAnteil: so viel der Gegner eines Raums bleibt (gerundet, mindestens einer, gleichmäßig verteilt; nie der Endgegner, siehe leichter)
  //   geschossTempo: Faktor auf das Tempo jedes neuen Gegnergeschosses
  //   endgegnerLeben: Faktor auf Leben und Maximum des Endgegners (aufgerundet)
  // Freischaltungen zählen im Easy Mode wie sonst.
  // Koop-Regeln (#90, #95): gelten, sobald mehrere Figuren spielen (online und lokal, 2 bis maxFiguren); allein ändert sich nichts.
  // Alles wächst mit der Zahl der Figuren n: Gegner zusammen Faktor n * leben, also 2,5 / 3,75 / 5 bei 2 / 3 / 4 Figuren, vor allem über die Anzahl:
  //   maxFiguren: so viele Figuren kann ein Spiel höchstens haben
  //   leben: Ein Kampfraum bekommt n-mal so viele normale Gegner wie allein, jeder mit so viel Leben. Passen weniger hinein (Platz, hoechstens), gleicht mehr Leben je Gegner den Rest aus.
  //     Der Endgegner steht allein: er bekommt stattdessen seinen koopFaktor je Figur (GEGNERTYPEN).
  //   hoechstens: so viele normale Gegner stehen beim Betreten höchstens in einem Raum in Bildgröße (20 × 12); hoechstensGross: in einem größeren Raum (#82).
  //     Grenze für die Übersicht und die Rechenzeit (Nachrechnen im Online-Koop); ein Raum, der schon allein mehr hat, bleibt, wie er ist.
  //   erfahrung: so viel Erfahrung bringt ein ganzer Raum, gemessen am Raum für eine Figur (verteilt auf alle Gegner; jede Figur bekommt sie voll).
  //     1 = gleiche Stufe wie allein; ohne diesen Ausgleich stiegen alle mit n-mal so vielen Gegnern deutlich schneller auf.
  //   Münzen, Äpfel und aktive Gegenstände hebt nur eine Figur auf: davon fällt je Raum n-mal so viel. Seltene Fundstücke wirken auf alle: davon fällt so viel wie allein (siehe fallenArt).
  //   figurAbstand: so viele Kacheln stehen Zusatzgegner beim Betreten mindestens von jeder Figur weg (von Türen: TUER_ABSTAND)
  //   dingAbstand: so viele Kacheln liegen die Podeste bzw. Gegenstände eines Raums mindestens auseinander
  const KOOP = { maxFiguren: 4, leben: 1.25, hoechstens: 24, hoechstensGross: 36, erfahrung: 1, figurAbstand: 5, dingAbstand: 4 };
  const KOOP_SALZ = 0x6e5a1c37; // eigene Abwandlung des Zufallsstands: der normale Stand dreht sich genauso weiter wie allein
  const EASY = { herzenPlus: 2, schaden: 0.5, gegnerAnteil: 0.7, geschossTempo: 0.75, endgegnerLeben: 0.7 };
  const MODI = ["normal", "easy"];
  const gueltigerModus = (m) => (MODI.includes(m) ? m : "normal");
  const istEasy = (zustand) => !!zustand && zustand.modus === "easy";
  // Startherzen einer Figur im Modus (nur für Figuren am Start: Titel und neuesSpiel). richtung +1 gibt die Extra-Herzen, -1 nimmt sie wieder weg.
  const easyHerzen = (s, richtung) => (s.herzenFest ? s : { ...s, herzen: s.herzen + richtung * EASY.herzenPlus, herzenMax: s.herzenMax + richtung * EASY.herzenPlus });
  // Power-Rausch (#36): Besiegt eine Figur `serie` Gegner, ohne selbst getroffen zu werden, beginnt ein Rausch von `dauer` Ticks
  // (300 / 60 Ticks pro Sekunde = 5 s) mit `schadenPlus` mehr Schaden je Wurf und Schlag. Ein Treffer setzt die Serie auf 0; ein
  // laufender Rausch bleibt dabei (endetBeiTreffer: false). Wird im Rausch die Serie wieder voll, beginnt die Dauer von vorn.
  // Rechnung zur Balance: +1 Schaden = am Start Wurf 1 -> 2 und Schlag 2 -> 3, voll ausgebaut Wurf 4 -> 5 (+25 %) und Schlag 7 -> 8 (+14 %),
  // zusammen 29 -> 34,75 Schaden pro Sekunde (+20 %). Dauerhaft im Rausch wäre die Glocke (650 Leben) in 18,7 statt 22,4 s besiegt; weil
  // der Rausch nur 5 s hält und gegen die Glocke nur die Helfer neue Serien liefern, bleibt der Kampf deutlich darüber (test/rausch.test.js).
  const RAUSCH = { serie: 3, dauer: 300, schadenPlus: 1, endetBeiTreffer: false };
  const AUSWAHL_ANZAHL = 3; // so viele Fähigkeiten zur Wahl beim Stufenaufstieg
  // Erfahrung für die nächste Stufe: Stufe 1 braucht 3, Stufe 2 braucht 5, Stufe 3 braucht 7 ...
  const schwelle = (stufe) => 2 * stufe + 1;

  // Nahkampf
  const NETZ_SICHERHEIT = 0.5; // Kacheln Platz, die ein neuer Ball des Netzes mindestens zu einer Figur hält (zusätzlich zu beiden Radien)
  // #38 Nahkampf gestärkt (vorher -> jetzt): Schaden am Start 2 -> 3, Dauer 8 -> 10 Ticks, Abklingzeit 30 -> 26, Radius 0,5 -> 0,65, Abstand 0,7 -> 0,85
  const SCHLAG_DAUER = 10; // Ticks, die der Trefferbereich besteht (auch die Dauer des Lineal-Schwungs beim Zeichnen)
  const SCHLAG_ABKLINGZEIT = 26; // Ticks bis zum nächsten möglichen Schlag
  const SCHLAG_RADIUS = 0.65; // Radius des Trefferbereichs
  const SCHLAG_ABSTAND = 0.85; // Abstand seiner Mitte von der Figurmitte
  // Rückstoß (#38): Ein Schlag, der trifft und bei dem der Rückstoß bereit ist, schiebt jeden getroffenen Gegner (nicht den Endgegner) von der Figur weg:
  // `weite` Kacheln insgesamt, verteilt auf `ticks` Ticks (erst schnell, dann langsamer). Danach ist er für `abklingzeit` Ticks (3 s) nicht bereit
  // (Feld "rueckstossRest" der Figur, 0 = bereit); Schläge in dieser Zeit machen Schaden ohne Rückstoß. Das Schieben prüft jede Wand, jeden Tisch und jede
  // geschlossene Tür (schiebe). Ein geschobener Gegner tut in dieser Zeit nichts (kein Gehen, kein Wurf). `unterbricht`: Ein Anlauf (Zielen, Sturm,
  // Wackeln, Rollen, Strahl) wird abgebrochen, der Gegner beginnt danach von vorn (Phase "warten"); eine Erholung bleibt, wie sie ist.
  // Ausweichrolle (#53, Shift): ein schneller Satz von `weite` Kacheln in `ticks` Ticks (0,3 s) in Laufrichtung (ohne: zum Ziel), währenddessen unverwundbar,
  // kein Wurf/Schlag. Danach gilt die Abklingzeit der Figur (Feld abklingRolle, Start = abklingzeit, Figuren dürfen sie ändern, #48): 72 Ticks = 1,2 s.
  const ROLLE = { weite: 2.5, ticks: 18, abklingzeit: 72 };
  const RUECKSTOSS = { weite: 2.5, ticks: 10, abklingzeit: 180, unterbricht: true };

  const GEGNER_BLINKEN = 10; // Ticks Aufblinken nach einem Treffer
  // Umherstreifen (#46): radius = so weit (Kacheln) liegt das nächste Ziel höchstens entfernt; pause (+ 0 bis pauseSpanne Ticks) wartet er dort;
  // versuche = so viele Ziele werden gezogen, bis eins frei erreichbar ist; bemerkt = so lange (Ticks) zeigt der Gegner das "!" nach dem Bemerken; naehe = so nah (Kacheln) bemerkt er die Figur auch ohne freie Sicht (Tisch oder Wand dazwischen).
  const STREIFEN = { radius: 3, pause: 40, pauseSpanne: 60, versuche: 6, bemerkt: 30, naehe: 3 };
  const ANKUNFT_RUHE = 40; // Ticks, die die Gegner eines neu betretenen Raums warten (keine Bewegung, kein Wurf, kein Schaden)
  const UNVERWUNDBAR_DAUER = 60; // Ticks nach einem Treffer auf die Figur (und nach dem Aufstehen eines Geistes im Koop)
  const TICKS_PRO_SEKUNDE = 60;
  const WAHL_ZEITLIMIT = 1200; // Koop: Ticks (20 s), nach denen die Wahlphase für alle, die noch nicht gewählt haben, automatisch Karte 0 nimmt
  const VORBEI_SPERRE = 45; // Ticks, in denen "Run vorbei" nicht bestätigt werden kann

  const GESCHOSS_TEMPO = 0.25; // Kacheln pro Tick
  const GESCHOSS_RADIUS = 0.12;
  const ABKLINGZEIT_WURF = 20; // Ticks zwischen zwei Würfen (Startwert von abklingWurf)
  // Figuren mit eigenen Werten (#48): Figur n hat das Aussehen n (Bild spieler-n). Schüler können Werte und Texte ändern; Namen sind Rollen, keine Personen.
  // werte: Startwerte statt der Standardwerte. Felder: herzen (setzt Herzen und Höchstzahl), tempo, wurfSchaden, schlagSchaden, abklingWurf, durchschlag, wurfTempo,
  //   magnet, erfahrungFaktor (Erfahrung je besiegtem Gegner mal Faktor). gesammelt: Gegenstände/Fähigkeiten, die die Figur schon in dieser Stufe hat (ihre Wirkung steckt schon in werte).
  // Balance (#48): keine Figur ist voll ausgebaut stärker als Figur 1 (Schaden pro Sekunde höchstens 33,5, so bleibt die Mindestdauer der Glocke; ein Test prüft es);
  //   darum gleicht der Werfer den höheren Wurfschaden mit einem schwachen Schlag und langsamerem Wurf aus, das Kraftpaket den stärkeren Schlag mit einem langsameren Wurf.
  //   Messbot (je 150 Runs, ohne / mit allen Freischaltungen): Figur 1 erreicht das Erdgeschoss in 59 / 69 %, die anderen in 51 bis 64 / 63 bis 73 %.
  //   Die Balken im Auswahlbildschirm lesen die Zahlen aus diesem Datensatz (Zeichnen.charakterBalken).
  const CHARAKTERE = [
    { name: "Allrounder", rolle: "Ausgewogen", staerke: "Keine Schwäche, keine Spitze", schwaeche: "Nichts, was heraussticht", besonderheit: "Gut für den Einstieg",
      werte: {}, gesammelt: {} },
    { name: "Flink", rolle: "Schnell auf den Beinen", staerke: "25 % schneller, Spurt gleich auf Stufe 1", schwaeche: "Schlag nur 2 Schaden", besonderheit: "Weicht fast allem aus",
      werte: { tempo: SPIELER_TEMPO * 1.25, schlagSchaden: 2, abklingRolle: 48 }, gesammelt: { spurt: 1 } }, // Spurt Stufe 1 steckt schon im Tempo (zusammen 25 % mehr); 5 Stufen gibt es insgesamt
    { name: "Werfer", rolle: "Fernkämpfer", staerke: "Wurf macht 2 Schaden, Flieger fliegen weiter und schneller", schwaeche: "Schlag nur 1 Schaden, Wurf nur alle 26 Ticks", besonderheit: "Trifft auch den Gegner dahinter",
      werte: { wurfSchaden: 2, abklingWurf: 26, schlagSchaden: 1, durchschlag: 1, wurfTempo: 0.05 }, gesammelt: { kreide: 1, gummiband: 1 } }, // durchschlag und wurfTempo = Wirkung von Kreide und Gummiband auf Stufe 1
    { name: "Kraftpaket", rolle: "Nahkämpfer", staerke: "Schlag macht 4 Schaden, 4 Herzen, nach einem Treffer länger unverwundbar", schwaeche: "Etwas langsamer, Wurf nur alle 24 Ticks", besonderheit: "Hält viel aus",
      werte: { herzen: 4, tempo: 0.076, schlagSchaden: 4, abklingWurf: 24, schutzPlus: 15 }, gesammelt: { heftumschlag: 1 } }, // schutzPlus = Wirkung des Heftumschlags auf Stufe 1
    { name: "Glückspilz", rolle: "Sammler", staerke: "Magnet zieht Gegenstände an, 50 % mehr Erfahrung", schwaeche: "Etwas langsamer", besonderheit: "Steigt schneller auf",
      werte: { tempo: 0.076, magnet: 1, erfahrungFaktor: 1.5 }, gesammelt: { magnet: 1 } },
    // Nerd (#78): nur 1 Herz, und es bleibt dabei (herzenFest: Erhöhungen des Herz-Maximums und Heilung über das Maximum geben stattdessen 1 Münze, siehe herzPlus).
    // Schutz wirkt normal, alle anderen Werte wie der Allrounder. Gesperrt, bis "Schaffe Schule 3" in einem Run erfüllt war (typ steht in der Liste der Freischaltungen).
    { name: "Nerd", rolle: "Schwerer Modus", staerke: "Schutz wirkt ganz normal, sonst wie der Allrounder", schwaeche: "Nur 1 Herz, das nie mehr wird", besonderheit: "Mehr Herzen werden zu Münzen",
      werte: { herzen: 1, herzenFest: true }, gesammelt: {}, typ: "nerd", freischaltung: { bedingung: "schule3" } },
    // Nachtschüler (#113): Belohnung für den Dark Mode. nacht: -1 = mehr Licht um die Figur, wenn es dunkel ist.
    { name: "Nachtschüler", rolle: "Aus dem Dark Mode", staerke: "12 % schneller, sieht im Dunkeln weiter", schwaeche: "Nur 2 Herzen", besonderheit: "War viel zu lange hier",
      werte: { herzen: 2, tempo: SPIELER_TEMPO * 1.12, nacht: -1 }, gesammelt: {}, typ: "nachtschueler", freischaltung: { bedingung: "dunkel" } },
  ];
  // Alle Typen (Gegenstände, Fähigkeiten und gesperrte Figuren) mit Bedingung: { typ, name, freischaltung }
  const FREISCHALTBAR = [GEGENSTAENDE, FAEHIGKEITEN].flatMap((tabelle) =>
    Object.keys(tabelle).filter((t) => tabelle[t].freischaltung !== null).map((t) => ({ typ: t, name: tabelle[t].name, freischaltung: tabelle[t].freischaltung })))
    .concat(CHARAKTERE.filter((c) => c.freischaltung).map((c) => ({ typ: c.typ, name: c.name, freischaltung: c.freischaltung, figur: true })));
  // Ist Figur nr mit dieser Liste von Freischaltungen wählbar? Figuren ohne freischaltung immer.
  const figurFrei = (nr, frei) => { const c = CHARAKTERE[nr - 1]; return !!c && (!c.freischaltung || (frei || []).includes(c.typ)); };
  // Startwerte, wie sie ohne Wahl gelten (Figur 1 ändert nichts daran)
  const BASISWERTE = { herzen: START_HERZEN, tempo: SPIELER_TEMPO, wurfSchaden: START_WURF_SCHADEN, schlagSchaden: START_SCHLAG_SCHADEN, abklingWurf: ABKLINGZEIT_WURF,
                       durchschlag: 0, wurfTempo: 0, magnet: 0, erfahrungFaktor: 1, abklingRolle: ROLLE.abklingzeit, herzenFest: false };
  const gueltigeFigur = (n) => Number.isInteger(n) && n >= 1 && n <= AUSSEHEN_ANZAHL;
  // Die Figur s als Figur Nr. nr (1 bis AUSSEHEN_ANZAHL): Aussehen und Startwerte setzen, alles andere bleibt. Nur für Figuren am Start (Titel, neuesSpiel).
  function alsFigur(s, nr) {
    const w = { ...BASISWERTE, ...CHARAKTERE[nr - 1].werte };
    const { herzen, ...rest } = w;
    return { ...s, ...rest, herzen, herzenMax: herzen, gesammelt: { ...CHARAKTERE[nr - 1].gesammelt }, aussehen: nr, figur: nr };
  }

  const WINZIG = 1e-9; // gegen Rundungsfehler beim Vergleich mit Kachelkanten
  const KAUM_FORTSCHRITT = 1e-6; // so wenig Bewegung in einem Tick zählt als "nicht vorangekommen"

  // Gleichlauf (#27): Nur + - * / und Math.sqrt, Math.floor sind in jedem Browser bitgleich; Math.hypot, sin, cos, atan2 sind es nicht.
  // Darum rechnet der Kern Längen und Winkel selbst (ein Test sucht nach den verbotenen Funktionen in dieser Datei).
  const laengeXY = (x, y) => Math.sqrt(x * x + y * y);
  const ZWEI_PI = 2 * Math.PI;
  // Sinus als Reihe (Horner, bis x hoch 19) nach Falten auf [-pi/2, pi/2]; Abweichung zu Math.sin unter 1e-12
  function sinus(x) {
    x = x - ZWEI_PI * Math.floor(x / ZWEI_PI + 0.5); // [-pi, pi]
    if (x > Math.PI / 2) x = Math.PI - x;
    else if (x < -Math.PI / 2) x = -Math.PI - x;
    const q = x * x;
    let s = 1 / 121645100408832000; // 1/19!
    for (const f of [355687428096000, 1307674368000, 6227020800, 39916800, 362880, 5040, 120, 6, 1]) s = 1 / f - q * s;
    return x * s;
  }
  const kosinus = (x) => sinus(x + Math.PI / 2);

  // Ist die Kachel (i, j) fest? Außerhalb des Raums zählt wie Wand.
  // ueber (#62): eigene Flieger fliegen über ein gekipptes Pult 'q' hinweg; für alle anderen ist es fest wie ein Tisch.
  function istFest(raum, i, j, ueber) {
    const zeichen = raum.kacheln[j] && raum.kacheln[j][i];
    if (zeichen === "q") return !ueber;
    if (zeichen === "T" || zeichen === "X") return !!raum.tuerenZu; // Tür: zu wie eine Wand, offen wie Boden
    return zeichen === undefined || zeichen === "#" || zeichen === "o"; // 'v' und 'g' sind Boden
  }

  // Für Wände ist die Figur ein Quadrat: von x - r bis x + r und von y - r bis y + r.
  // Überlappt dieses Quadrat eine feste Kachel?
  function stoesstAn(raum, x, y, r, ueber) {
    for (let j = Math.floor(y - r + WINZIG); j <= Math.floor(y + r - WINZIG); j++) {
      for (let i = Math.floor(x - r + WINZIG); i <= Math.floor(x + r - WINZIG); i++) {
        if (istFest(raum, i, j, ueber)) return true;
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
    const laenge = laengeXY(rx, ry) || 1;
    rx /= laenge;
    ry /= laenge;
    // Erst x, dann y – so gleitet die Figur an Wänden entlang
    const tempo = s.tempo * ((s.energie || 0) > 0 ? AKTIVE.energydrink.tempoFaktor : 1) * ((s.versteck || 0) > 0 ? AKTIVE.versteckspiel.versteck.tempoFaktor : 1); // Energydrink (#59), Versteckspiel (#60)
    let p = schiebe(raum, s.x, s.y, s.radius, rx * tempo, 0);
    p = schiebe(raum, p.x, p.y, s.radius, 0, ry * tempo);
    return { ...s, x: p.x, y: p.y };
  }

  // Ausweichrolle (#53), Teil von Schritt 2 im Tick. Feld rolle: Ticks, die die Figur schon gerollt ist (0 = rollt nicht; während rolle > 0 ist sie unverwundbar),
  // rolleWarten: Abklingzeit, die noch läuft. Eine Rolle endet nach ROLLE.ticks Ticks oder, wenn etwas im Weg ist (sie kommt nur halb so weit wie gewollt).
  function rolleSchritt(raum, s, e) {
    e = e || {};
    const R = s.gleit > 0 ? SCHAETZE.gleitsocken.parameter : ROLLE; // Gleitsocken (#62): weiter und schneller
    if (s.rolle >= R.ticks) return { ...s, rolle: 0, rolleWarten: s.abklingRolle, ...(s.gleit > 0 ? { unverwundbar: Math.max(s.unverwundbar || 0, R.schutz) } : {}) }; // Ende: die Abklingzeit beginnt
    let rx = s.rollRx || 0, ry = s.rollRy || 0;
    let rolle = s.rolle || 0;
    const warten = rolle > 0 ? s.rolleWarten || 0 : Math.max(0, (s.rolleWarten || 0) - 1);
    if (rolle === 0) {
      if (!e.rolle || warten > 0) return { ...s, rolleWarten: warten };
      rx = (e.rechts ? 1 : 0) - (e.links ? 1 : 0);
      ry = (e.unten ? 1 : 0) - (e.oben ? 1 : 0);
      if (rx === 0 && ry === 0 && e.ziel) { rx = e.ziel.x - s.x; ry = e.ziel.y - s.y; }
      if (rx === 0 && ry === 0) rx = 1;
      const l = laengeXY(rx, ry);
      rx /= l;
      ry /= l;
    }
    const weg = R.weite / R.ticks;
    let p = schiebe(raum, s.x, s.y, s.radius, rx * weg, 0);
    p = schiebe(raum, p.x, p.y, s.radius, 0, ry * weg);
    const blockiert = laengeXY(p.x - s.x, p.y - s.y) < weg * 0.5;
    return { ...s, x: p.x, y: p.y, rolle: blockiert ? R.ticks : rolle + 1, rollRx: rx, rollRy: ry, rolleWarten: warten, ...(rolle === 0 ? { rempelt: [], knappt: false } : {}) }; // neue Rolle: Liste der Gerempelten (#62) leer
  }

  // Flurrennen (#62): die Figur läuft in der Blickrichtung vom Start (sprintRx, sprintRy) mit tempoFaktor mal Tempo; stößt sie an, endet der Sprint.
  function sprintSchritt(raum, s) {
    const T = AKTIVE.flurrennen;
    const weg = s.tempo * T.tempoFaktor;
    let p = schiebe(raum, s.x, s.y, s.radius, (s.sprintRx || 0) * weg, 0);
    p = schiebe(raum, p.x, p.y, s.radius, 0, (s.sprintRy || 0) * weg);
    const blockiert = laengeXY(p.x - s.x, p.y - s.y) < weg * 0.5;
    return { ...s, x: p.x, y: p.y, sprint: blockiert ? 0 : s.sprint - 1 };
  }

  // Rollen-Gegenstände (#62), nach dem Fliegen der Geschosse: Wer rollt (Rempel-Rolle) oder sprintet (Flurrennen), schadet jedem berührten Gegner einmal je Rolle bzw. Sprint
  // (Liste "rempelt" der Figur); der Sprint stößt auch zurück, außer den Endgegner. Knappe Sache: ein gegnerisches Geschoss in der Rolle lädt den aktiven Gegenstand um 1 (einmal je Rolle).
  // flug = { geschosse, gegner, spieler }; liefert dasselbe.
  function rollenTreffer(flug) {
    let gegner = flug.gegner;
    const spieler = flug.spieler.map((s, nr) => {
      const rollt = (s.rolle || 0) > 0, sprintet = (s.sprint || 0) > 0;
      if (!lebt(s) || (!rollt && !sprintet)) return s;
      let rempelt = s.rempelt || [], ladung = s.ladung || 0, knappt = !!s.knappt;
      const schaden = sprintet ? AKTIVE.flurrennen.schaden : s.rempel > 0 ? SCHAETZE.rempelRolle.parameter.schaden : 0;
      if (schaden > 0) {
        const quelle = { x: s.x, y: s.y, schlag: { rx: s.sprintRx || 1, ry: s.sprintRy || 0 } };
        gegner = gegner.map((g) => {
          const typ = GEGNERTYPEN[g.typ];
          if (g.leben <= 0 || rempelt.includes(g.id) || !beruehrt({ x: g.x, y: g.y, radius: typ.radius }, s)) return g;
          rempelt = rempelt.concat([g.id]);
          const n = treffe(g, schaden, nr);
          return sprintet && !typ.endgegner ? stosse(n, quelle) : n;
        });
      }
      const eigen = AKTIVE[s.aktiv];
      if (rollt && s.knappe > 0 && !knappt && eigen && flug.geschosse.some((q) => q.von === "gegner" && beruehrt({ x: q.x, y: q.y, radius: q.radius }, s))) {
        knappt = true;
        ladung = Math.min(eigen.ladung, ladung + FAEHIGKEITEN.knappeSache.parameter.ladung);
      }
      return { ...s, rempelt, knappt, ladung };
    });
    return { ...flug, spieler, gegner };
  }

  // Pult kippen (#62): Rollt eine Figur mit pult gegen einen Tisch 'o' (die Kachel vor ihr in Rollrichtung), wird daraus ein gekipptes Pult 'q'. Liefert den (ggf. neuen) Raum.
  function pultKippen(raum, spieler) {
    let kacheln = raum.kacheln;
    for (const s of spieler) {
      if (!lebt(s) || !(s.pult > 0) || !((s.rolle || 0) > 0)) continue;
      const r = s.radius + 0.1;
      const proben = [];
      if (Math.abs(s.rollRx) > 0.3) proben.push([s.x + Math.sign(s.rollRx) * r, s.y]);
      if (Math.abs(s.rollRy) > 0.3) proben.push([s.x, s.y + Math.sign(s.rollRy) * r]);
      for (const [px, py] of proben) {
        const i = Math.floor(px), j = Math.floor(py);
        if (kacheln[j] && kacheln[j][i] === "o") kacheln = kacheln.map((zeile, jj) => (jj === j ? zeile.slice(0, i) + "q" + zeile.slice(i + 1) : zeile));
      }
    }
    return kacheln === raum.kacheln ? raum : { ...raum, kacheln };
  }

  // Eine Figur, die rollt oder eben rollen will, rollt (und läuft nicht); sonst läuft sie wie immer.
  function bewegeOderRolle(raum, s, e) {
    if ((s.sprint || 0) > 0) return sprintSchritt(raum, s); // Flurrennen (#62) überschreibt die Bewegung
    const r = rolleSchritt(raum, s, e);
    return (r.rolle || 0) > 0 || (s.rolle || 0) > 0 ? r : bewege(raum, r, e);
  }

  // Hat jemand bestätigt? (Enter, Leertaste oder Klick – der Klick kommt als "werfen" an)
  function bestaetigt(eingaben) {
    return (eingaben || []).some((e) => e && (e.bestaetigen || e.werfen));
  }

  // Figurwahl (#35, #48) auf dem Titelbildschirm: Eingabe { figur: 1 } = nächste, { figur: -1 } = vorige Figur (reihum 1 bis 5), { figurNr: n } = genau Figur n.
  // Die Figur bekommt Aussehen und Startwerte der gewählten Figur (alsFigur); am Titel hat sie noch nichts gesammelt. Ohne Wechsel kommt dieselbe Figur zurück.
  // Gesperrte Figuren (#78, Liste `frei` der Freischaltungen) werden übersprungen und lassen sich nicht anwählen.
  // easy (#83): im Easy Mode bekommt die neue Figur gleich die Extra-Herzen.
  function figurWahl(spieler, eingaben, frei, easy) {
    const als = (s, n) => (easy ? easyHerzen(alsFigur(s, n), 1) : alsFigur(s, n));
    return spieler.map((s, nr) => {
      const e = eingaben && eingaben[nr];
      if (!e) return s;
      if (gueltigeFigur(e.figurNr)) return !figurFrei(e.figurNr, frei) || (e.figurNr === s.figur && e.figurNr === s.aussehen) ? s : als(s, e.figurNr);
      if (!e.figur) return s;
      let n = s.aussehen;
      for (let k = 0; k < AUSSEHEN_ANZAHL; k++) {
        n = (n - 1 + (e.figur > 0 ? 1 : AUSSEHEN_ANZAHL - 1)) % AUSSEHEN_ANZAHL + 1;
        if (figurFrei(n, frei)) return als(s, n);
      }
      return s;
    });
  }

  // Titelbildschirm (#35, #48, #83): Figurwahl, Easy-Schalter (eine Eingabe mit easyUmschalten genügt, auch im Koop: es gibt nur einen Modus), Start.
  function titelSchritt(zustand, eingaben) {
    const umschalten = (eingaben || []).some((e) => e && e.easyUmschalten);
    const modus = umschalten ? (istEasy(zustand) ? "normal" : "easy") : gueltigerModus(zustand.modus);
    const vorher = umschalten ? zustand.spieler.map((s) => easyHerzen(s, modus === "easy" ? 1 : -1)) : zustand.spieler;
    const spieler = figurWahl(vorher, eingaben, (zustand.freigeschaltet || []).concat(zustand.neuFreigeschaltet || []), modus === "easy");
    return { ...zustand, modus, phase: bestaetigt(eingaben) ? "spiel" : "titel", spieler };
  }

  // Easy Mode (#83): von den Gegnern eines Raums (frisch aus gegnerImRaum) bleiben EASY.gegnerAnteil (gerundet, mindestens einer), gleichmäßig verteilt
  // (Bresenham über die Liste, ohne Zufall: der Zufallsstrom bleibt wie im normalen Modus). Der Endgegner bleibt immer, mit EASY.endgegnerLeben seiner Leben
  // (auch als Maximum lebenMax: die Phasen beziehen sich darauf). Die ids zählen danach wieder von 0. Hängt nur an der Liste, nicht an der Raumform.
  function leichter(gegner, modus) {
    if (modus !== "easy") return gegner;
    const normale = gegner.filter((g) => !GEGNERTYPEN[g.typ].endgegner).length;
    const weg = normale - Math.max(Math.min(1, normale), normale - Math.round(normale * (1 - EASY.gegnerAnteil)));
    let k = 0;
    return gegner.filter((g) => {
      if (GEGNERTYPEN[g.typ].endgegner) return true;
      const raus = Math.floor((k + 1) * weg / normale) > Math.floor(k * weg / normale);
      k++;
      return !raus;
    }).map((g, id) => {
      if (!GEGNERTYPEN[g.typ].endgegner) return { ...g, id };
      const leben = Math.ceil(g.leben * EASY.endgegnerLeben);
      return { ...g, id, leben, lebenMax: Math.ceil((g.lebenMax || g.leben) * EASY.endgegnerLeben) };
    });
  }

  // === Fester Lauf (#103): Tageslauf und eigener Seed ===
  // zustand.lauf = { seed, art: "zufall" | "tag" | "eigen", name } (nur wenn optionen.lauf angegeben ist; Online-Koop und Tests ohne diese Angabe laufen wie immer).
  // Mit Lauf hängt alles, was man vorfindet (Stockwerke, Rauminhalte, Karten je Stufe), nur am Seed und am Ort, nicht daran, wie viel vorher gewürfelt wurde:
  // Zwei Personen mit demselben Seed finden dasselbe, auch wenn sie verschieden kämpfen. "tag" und "eigen" sind fest: Der Neustart wiederholt sie,
  // und alle Gegenstände sind im Spiel, auch noch nicht freigeschaltete (sonst fände jede Person etwas anderes).
  const LAUF_SEEDS = 1000000; // Seeds der Zufallsläufe: höchstens sechs Ziffern, damit man sie abtippen kann
  function gueltigerLauf(lauf) {
    if (!lauf || !Number.isInteger(lauf.seed)) return null;
    const art = ["tag", "eigen"].includes(lauf.art) ? lauf.art : "zufall";
    return { seed: lauf.seed & 0x7fffffff, art, name: typeof lauf.name === "string" && lauf.name ? lauf.name.slice(0, 24) : String(lauf.seed & 0x7fffffff) };
  }
  const festerLauf = (lauf) => !!lauf && lauf.art !== "zufall";
  // Zufallsstand für einen Ort im Lauf: teile = Zahlen, z. B. (2, schule, ebene, raum)
  function laufStand(lauf, ...teile) {
    let stand = lauf.seed | 0;
    for (const n of teile) { const z = zufallszahl(stand ^ Math.imul(n + 1, 0x9e3779b1)); stand = z.stand ^ Math.floor(z.wert * 0x7fffffff); }
    return stand & 0x7fffffff;
  }
  // Der nächste Zufallsstand für ein neues Stockwerk oder eine neue Schule; im Lauf setzt neuesSpiel ihn aus dem Ort.
  const laufWeiter = (zustand) => ({ ...(zustand.lauf ? { lauf: zustand.lauf } : {}), ...(zustand.dunkel ? { dunkel: zustand.dunkel } : {}) }); // #113: auch der Dark Mode bleibt
  // Freischaltungen, aus denen gezogen wird
  const pool = (zustand) => (festerLauf(zustand.lauf) ? FREISCHALTBAR.map((f) => f.typ) : zustand.freigeschaltet);
  // Karten beim Aufstieg (Einzelspiel): im Lauf hängt die Ziehung an der Stufe
  function aufstiegImLauf(zustand, spieler, stand) {
    if (!zustand.lauf) return aufstieg(spieler, stand, pool(zustand), zustand.schule || 0);
    const a = aufstieg(spieler, laufStand(zustand.lauf, 3, spieler[0].stufe, spieler[0].trommel ? 1 : 0), pool(zustand), zustand.schule || 0);
    return a && { ...a, zufall: stand };
  }

  // === Raumereignisse (#104) ===
  // Höchstens ein gewöhnlicher Raum je Stockwerk bekommt ein Ereignis: raeume[n].ereignis = { art, fach? }. Beim ersten Betreten wird daraus zustand.ereignis:
  // { art, fach?, stufe: "laeuft" | "geschafft" | "verpasst", rest (Feueralarm: Restticks), seit (Ticks seit der letzten Stufe) }, sonst null. Die Grafik steht in js/ereignisse.js.
  //   stromausfall  nur dunkel (Anzeige); Belohnung Münzen          feueralarm  Belohnung nur, wenn der Raum rechtzeitig leer ist
  //   vertretung    Gegner aus einem anderen Fach; mehr Erfahrung    gewischt    alle rutschen nach; Belohnung ein Apfel
  //   hitzefrei     Gegner und ihre Geschosse langsamer, dafür mehr Gegner; Belohnung Münzen
  const EREIGNIS_SALZ = 0x47d1b3a9;
  const EREIGNISSE = {
    stromausfall: { name: "Stromausfall", text: "Stromausfall! Nur dein Licht hilft.", muenzen: 4 },
    feueralarm: { name: "Feueralarm", text: "Feueralarm! Räume den Raum rechtzeitig.", zeit: 1800, zeitJeGegner: 120, frei: 5, truhe: true }, // zeit: 30 s; ab dem sechsten Gegner 2 s je Gegner mehr
    vertretung: { name: "Vertretungsstunde", text: "Vertretungsstunde", erfahrung: 1.5 },
    gewischt: { name: "Frisch gewischt", text: "Frisch gewischt! Vorsicht, rutschig.", halt: 0.9, apfel: true }, // halt: so viel der Bewegung bleibt je Tick erhalten
    hitzefrei: { name: "Hitzefrei", text: "Hitzefrei! Alle Gegner sind träge.", mehr: 0.4, pauseJede: 3, muenzen: 4 }, // jeden dritten Tick stehen Gegner und ihre Geschosse
  };
  const EREIGNIS_CHANCE = 0.75;
  // Legt das Ereignis eines Stockwerks fest und passt die Kacheln des Raums an. Eigener Zieher: die übrigen Ziehungen bleiben, wie sie sind. Oben in Schule 1 (erstes Level) gibt es keins.
  function mitEreignis(definition, stand, ebene, thema, schule) {
    if (schule === 0 && ebene >= OBERSTE_EBENE) return definition;
    const z = zieher((stand ^ EREIGNIS_SALZ) | 0);
    if (z() >= EREIGNIS_CHANCE) return definition;
    const gegnerIn = (r) => [].concat(...r.kacheln.map((zeile) => [...zeile])).filter((c) => ZEICHEN_ZU_GEGNER[c]).length;
    const plaetze = definition.map((r, n) => n).filter((n) => ["normal", "gegenstand"].includes(definition[n].typ) && definition[n].kacheln[0].length <= RAUM_BREITE && definition[n].kacheln.length <= RAUM_HOEHE && gegnerIn(definition[n]) >= 2);
    if (plaetze.length === 0) return definition;
    const nr = plaetze[zahl(z, plaetze.length)], art = Object.keys(EREIGNISSE)[zahl(z, Object.keys(EREIGNISSE).length)];
    let zeilen = definition[nr].kacheln.map((zeile) => [...zeile]);
    const ereignis = { art };
    if (art === "vertretung") { // jeder zweite Gegner kommt aus einem anderen Fach (dieser oder der nächsten Schule), möglichst einer, den es hier sonst nicht gibt
      const hier = THEMEN[thema].gegner;
      const faecher = [...new Set([].concat(...SCHULEN.slice(0, Math.min(3, schule + 2)).map((s) => s.themen)))].filter((f) => f !== thema && Object.keys(THEMEN[f].gegner).some((g) => !hier[g]));
      ereignis.fach = faecher[zahl(z, faecher.length)];
      const fremd = Object.fromEntries(Object.entries(THEMEN[ereignis.fach].gegner).filter(([g]) => !hier[g]));
      let k = 0;
      zeilen = zeilen.map((zeile) => zeile.map((c) => (ZEICHEN_ZU_GEGNER[c] && k++ % 2 === 0 ? GEGNER_ZEICHEN[ziehGewichtet(z, fremd)] : c)));
    }
    if (art === "hitzefrei") {
      const frei = freieKacheln(zeilen);
      for (let k = Math.ceil(gegnerIn(definition[nr]) * EREIGNISSE.hitzefrei.mehr); k > 0; k--) setzeZufaellig(z, zeilen, frei, GEGNER_ZEICHEN[ziehGewichtet(z, THEMEN[thema].gegner)]);
    }
    return definition.map((r, n) => (n === nr ? { ...r, kacheln: zeilen.map((zeile) => zeile.join("")), ereignis } : r));
  }
  // Der Beginn beim ersten Betreten; anzahl: Gegner im Raum
  function ereignisStart(e, anzahl) {
    if (!e || anzahl === 0) return null;
    const E = EREIGNISSE[e.art];
    return { ...e, stufe: "laeuft", seit: 0, ...(E.zeit ? { rest: E.zeit + Math.max(0, anzahl - E.frei) * E.zeitJeGegner, zeit: E.zeit + Math.max(0, anzahl - E.frei) * E.zeitJeGegner } : {}) };
  }
  const ereignisText = (e) => EREIGNISSE[e.art].text + (e.fach ? ": " + THEMEN[e.fach].name + "!" : "");
  const laeuft = (zustand, art) => !!zustand.ereignis && zustand.ereignis.art === art && zustand.ereignis.stufe === "laeuft";
  // Frisch gewischt: Die Bewegung dieses Ticks (vor -> nach) wirkt nur nach und nach; was noch an Schwung da ist, schiebt weiter. Nie durch Wände (schiebe).
  function rutsche(raum, vor, nach, radius) {
    const H = EREIGNISSE.gewischt.halt, rx = (vor.rutschX || 0) * H + (nach.x - vor.x) * (1 - H), ry = (vor.rutschY || 0) * H + (nach.y - vor.y) * (1 - H);
    let p = schiebe(raum, vor.x, vor.y, radius, rx, 0);
    p = schiebe(raum, p.x, p.y, radius, 0, ry);
    return { ...nach, x: p.x, y: p.y, rutschX: p.x - vor.x, rutschY: p.y - vor.y };
  }
  // Gegner rutschen ebenso, aber nicht mitten im Angriff oder beim Zurückstoßen (schneller als ihr Lauftempo): Angekündigte Bahnen bleiben, wie sie angezeigt sind.
  function rutscheGegner(raum, vorher, nachher) {
    const alt = new Map(vorher.map((g) => [g.id, g]));
    return nachher.map((g) => {
      const v = alt.get(g.id), typ = GEGNERTYPEN[g.typ];
      if (!v || typ.endgegner || g.verankert || g.rueckstoss) return g;
      if (laengeXY(g.x - v.x, g.y - v.y) > (typ.tempo || 0.03) * 1.8) return { ...g, rutschX: 0, rutschY: 0 };
      return rutsche(raum, v, g, typ.radius);
    });
  }
  // Belohnung, wenn der Raum geschafft ist: je Figur etwas, auf freien Kacheln nahe der Raummitte. Liefert die neuen Gegenstände (ohne id).
  function ereignisBeute(raum, e, stand, spieler, frei, belegt) {
    const E = EREIGNISSE[e.art], orte = [], mx = raum.breite / 2, my = raum.hoehe / 2;
    raum.kacheln.forEach((zeile, j) => [...zeile].forEach((c, i) => { if ((c === "." || ZEICHEN_ZU_GEGNER[c]) && !belegt.some((d) => Math.floor(d.x) === i && Math.floor(d.y) === j)) orte.push({ i, j }); }));
    const eng = (o) => (ohneWand(raum.kacheln, o) ? 0 : 1);
    orte.sort((a, b) => eng(a) - eng(b) || laengeXY(a.i + 0.5 - mx, a.j + 0.5 - my) - laengeXY(b.i + 0.5 - mx, b.j + 0.5 - my) || a.j - b.j || a.i - b.i);
    const neu = [], lege = (d) => { const o = orte.shift(); if (o) neu.push({ ...d, x: o.i + 0.5, y: o.j + 0.5 }); };
    for (const s of dabei(spieler)) {
      if (E.truhe) { const g = zufallsTyp((stand ^ EREIGNIS_SALZ) | 0, [s], frei); stand = g.stand; lege({ typ: g.typ }); }
      if (E.apfel) lege({ typ: "apfel" });
      for (let k = 0; k < (E.muenzen || 0); k++) lege({ typ: "muenze", wert: 1 });
    }
    return neu;
  }
  // Vertretungsstunde: besiegte Gegner bringen mehr Erfahrung
  function ereignisErfahrung(zustand, vorher, nachher) {
    if (!laeuft(zustand, "vertretung")) return nachher;
    return nachher.map((s, k) => (s.erfahrung === vorher[k].erfahrung ? s : { ...s, erfahrung: glatt(vorher[k].erfahrung + (s.erfahrung - vorher[k].erfahrung) * EREIGNISSE.vertretung.erfahrung) }));
  }
  // Schritt am Ende des Ticks: Uhr des Feueralarms, geschafft oder verpasst. zustand: vor dem Tick, neu: danach.
  function ereignisSchritt(zustand, neu) {
    const e = neu.ereignis;
    if (!e) return neu;
    if (e.stufe !== "laeuft") return { ...neu, ereignis: { ...e, seit: e.seit + 1 } };
    if (zustand.gegner.length > 0 && neu.gegner.length === 0) {
      const beute = ereignisBeute(neu.raum, e, neu.zufall, neu.spieler, pool(neu), neu.gegenstaende).map((d, k) => ({ id: neu.naechsteGegenstandId + k, ...d }));
      return { ...neu, gegenstaende: neu.gegenstaende.concat(beute), naechsteGegenstandId: neu.naechsteGegenstandId + beute.length, ereignis: { ...e, stufe: "geschafft", seit: 0 },
               meldung: { text: EREIGNISSE[e.art].name + " geschafft!" + (EREIGNISSE[e.art].erfahrung ? " Mehr Erfahrung verdient." : ""), ticksRest: MELDUNG_DAUER } };
    }
    if (e.rest === undefined || neu.ruhe > 0) return { ...neu, ereignis: { ...e, seit: e.seit + 1 } };
    if (e.rest <= 1) return { ...neu, ereignis: { ...e, rest: 0, stufe: "verpasst", seit: 0 }, meldung: { text: "Zu spät: Die Truhe ist weg.", ticksRest: MELDUNG_DAUER } };
    return { ...neu, ereignis: { ...e, rest: e.rest - 1, seit: e.seit + 1 } };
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

  // Nach Gewicht (#47) zufälliger Gegenstandstyp, aber nur einer, den die erste lebende Figur noch bis zur maxStufe
  // aufheben könnte (der Apfel geht immer). Gibt es keine lebende Figur, zählen alle Typen.
  // Liefert { typ, stand }.
  function zufallsTyp(stand, spieler, frei) {
    const z = zufallszahl(stand);
    const s = (spieler || []).find(lebt);
    const typen = Object.keys(GEGENSTAENDE).filter((t) => GEGENSTAENDE[t].gewicht !== 0 && offen(GEGENSTAENDE, t, frei)).filter((t) => !s || GEGENSTAENDE[t].maxStufe === null || (s.gesammelt[t] || 0) < GEGENSTAENDE[t].maxStufe);
    const gewichte = {};
    for (const t of typen) gewichte[t] = GEGENSTAENDE[t].gewicht;
    return { typ: ziehGewichtet(() => z.wert, gewichte), stand: z.stand }; // ein Zufallswurf wie bisher
  }

  // Glücksfeder (#66): Faktor auf die Chancen seltener Drops; 1, wenn keine lebende Figur sie hat, sonst 1 + GLUECK_PLUS. Die Ziehungen selbst bleiben gleich,
  // nur die Schwelle der Chance wächst (die Zufallszahl wird nicht verbraucht).
  const glueckFaktor = (spieler) => 1 + GLUECK_PLUS * Math.min(1, (spieler || []).filter(lebt).reduce((n, s) => Math.max(n, s.glueck || 0), 0));

  // Preis einer Kiosk-Ware für diese Figur (#66): Kioskgutschein senkt ihn um `rabatt` Prozent, nach unten gerundet, mindestens 1.
  const kioskPreis = (preis, s) => Math.max(1, Math.floor((preis * (100 - ((s && s.rabatt) || 0))) / 100));
  // Was die Anzeige im Kiosk nennt: der niedrigste Preis unter den lebenden Figuren (jede zahlt beim Kauf ihren eigenen).
  const kioskPreisAnzeige = (preis, spieler) => (spieler || []).filter(lebt).reduce((n, s) => Math.min(n, kioskPreis(preis, s)), preis);

  // Aktiver Gegenstand (#42) mit der Chance `chance`, sonst null; nie einer, den eine lebende Figur schon trägt. Gewürfelt wird aus einer Abwandlung des Stands,
  // ohne ihn weiterzudrehen: Die übrigen Ziehungen (Gegenstandstyp, Drops, Karten) bleiben genau, wie sie waren.
  const AKTIV_SALZ = 0x5bd1e995;
  function aktiverTyp(stand, spieler, chance) {
    const w = zufallszahl((stand ^ AKTIV_SALZ) | 0);
    if (w.wert >= chance * glueckFaktor(spieler)) return null;
    const getragen = (spieler || []).filter(lebt).map((s) => s.aktiv);
    const typen = Object.keys(AKTIVE).filter((t) => !getragen.includes(t));
    return typen.length === 0 ? null : typen[Math.floor(zufallszahl(w.stand).wert * typen.length)];
  }

  // Seltenes Fundstück (#40) mit der Chance `chance`, sonst null. Gewürfelt wird aus einer anderen Abwandlung des Stands (eigenes Salz), ohne ihn weiterzudrehen:
  // Die übrigen Ziehungen bleiben genau, wie sie waren. Schon aufgehobene Typen (gesammelt aller Figuren) werden seltener gezogen.
  const SELTEN_SALZ = 0x2c1b3a49;
  function seltenerTyp(stand, spieler, chance) {
    const w = zufallszahl((stand ^ SELTEN_SALZ) | 0);
    if (w.wert >= chance * glueckFaktor(spieler)) return null;
    const gewichte = {};
    for (const t of Object.keys(SELTENE)) gewichte[t] = SELTENE[t].gewicht / (1 + SELTEN_SERIE * (spieler || []).reduce((n, s) => n + ((s.gesammelt && s.gesammelt[t]) || 0), 0));
    const z = zufallszahl(w.stand);
    return ziehGewichtet(() => z.wert, gewichte);
  }

  // Wirkung der eben aufgehobenen Fundstücke `typen` (Schritt 7c3 im Tick): auf alle lebenden Figuren und den Raum; Endgegner nach ihrer Regel (endgegner).
  // Liefert { spieler, gegner, geschosse } (neue Listen, nichts wird verändert).
  function seltenWirkung(typen, spieler, gegner, geschosse) {
    for (const typ of typen || []) {
      const d = SELTENE[typ];
      const trifft = (g) => !(d.endgegner === "nicht" && GEGNERTYPEN[g.typ].endgegner);
      if (d.effekt === "erstarren") gegner = gegner.map((g) => (trifft(g) ? { ...g, geblendet: d.dauer } : g)); // wie geblendet (#42): steht still und tut nichts
      else if (d.effekt === "halbieren") gegner = gegner.map((g) => (trifft(g) ? { ...g, leben: Math.ceil(g.leben / 2), blinken: 12 } : g)); // mindestens 1 Leben bleibt
      else if (d.effekt === "geschosse") geschosse = loescheGeschosse(geschosse);
      else spieler = spieler.map((s) => {
        if (!lebt(s)) return s;
        if (d.effekt === "aufstieg") return { ...s, erfahrung: Math.max(s.erfahrung, schwelle(s.stufe)) }; // der normale Aufstieg im selben Tick (mit Kartenwahl)
        if (d.effekt === "unverwundbar") return { ...s, unverwundbar: Math.max(s.unverwundbar || 0, d.dauer) };
        return { ...s, herzen: s.herzenMax }; // heilen
      });
    }
    return { spieler, gegner, geschosse };
  }

  // Sind im Koop alle Schätze vergeben (zu viert braucht ein ganzer Run mehr, als es gibt), kommen die, die am wenigsten Figuren haben, aber nie einer, den schon alle haben.
  function seltensteSchaetze(spieler, schule, schon) {
    const zahlVon = (t) => spieler.filter((s) => (s.gesammelt || {})[t] > 0).length;
    const typen = Object.keys(SCHAETZE).filter((t) => (SCHAETZE[t].schule || 0) <= (schule || 0) && !schon.includes(t) && zahlVon(t) < spieler.length);
    const wenigste = typen.reduce((n, t) => Math.min(n, zahlVon(t)), Infinity);
    return typen.filter((t) => zahlVon(t) === wenigste);
  }

  // Schatz fürs Podest (#43): zufällig aus den Schätzen dieser Schule, die noch keine Figur hat (null, wenn alle weg sind). Gewürfelt wird aus einer Abwandlung
  // des Stands, ohne ihn weiterzudrehen (die übrigen Ziehungen bleiben, wie sie waren).
  // schon (Koop, #90): Typen, die in diesem Raum schon auf einem Podest liegen; der nächste ist ein anderer.
  function schatzTyp(stand, spieler, schule, schon = [], dunkel = false) { // dunkel (#113): zuerst die dunklen Gegenstände
    const gehabt = (spieler || []).flatMap((s) => Object.keys(s.gesammelt || {}).filter((t) => s.gesammelt[t] > 0));
    let typen = dunkel ? Object.keys(DUNKEL.GEGENSTAENDE).filter((t) => !gehabt.includes(t) && !schon.includes(t)) : [];
    if (typen.length === 0) typen = Object.keys(SCHAETZE).filter((t) => (SCHAETZE[t].schule || 0) <= (schule || 0) && !gehabt.includes(t) && !schon.includes(t));
    if (typen.length === 0 && spieler && spieler.length > 1) typen = seltensteSchaetze(spieler, schule, schon);
    return typen.length === 0 ? null : typen[Math.floor(zufallszahl((stand ^ (SCHATZ_SALZ + 2 * schon.length)) | 0).wert * typen.length)];
  }

  // Welcher Raum eines Stockwerks wird der Schatzraum? Nie der Start und nie der Treppen-/Ausgangsraum; gewählt aus dem Stand (ohne ihn zu verbrauchen).
  function schatzraumNr(stand, anzahl, treppe) {
    const kandidaten = Array.from({ length: anzahl }, (_, n) => n).filter((n) => n !== 0 && n !== treppe);
    return kandidaten.length === 0 ? -1 : kandidaten[Math.floor(zufallszahl((stand ^ (SCHATZ_SALZ + 1)) | 0).wert * kandidaten.length)];
  }

  // Räumt Gegner (alle Zeichen aus ZEICHEN_ZU_GEGNER, auch spätere Schulen) und Gegenstände 'g' weg, mit `tische` auch die Tische 'o' (#81: vorher feste Liste ohne n, r, b).
  function raeumeLeer(zeilen, tische) {
    const weg = (c) => Object.prototype.hasOwnProperty.call(ZEICHEN_ZU_GEGNER, c) || c === "g" || (tische && c === "o");
    for (const zeile of zeilen) for (let i = 0; i < zeile.length; i++) if (weg(zeile[i])) zeile[i] = ".";
  }

  // Ein Raum wird zum Schatzraum: keine Gegner, keine Gegenstände, auf der freien Kachel nahe der Mitte das Podest 'P'.
  function machSchatzraum(zeilen) {
    raeumeLeer(zeilen, false);
    setzeTreppe(zeilen, freieKacheln(zeilen), "P");
  }

  // Welcher Raum wird der Schulkiosk (#45)? Nie Start, Treppen-/Ausgangsraum und Schatzraum; gewählt aus dem Stand (ohne ihn zu verbrauchen); -1, wenn keiner übrig ist.
  function kioskraumNr(stand, anzahl, treppe, schatzNr) {
    const kandidaten = Array.from({ length: anzahl }, (_, n) => n).filter((n) => n !== 0 && n !== treppe && n !== schatzNr);
    return kandidaten.length === 0 ? -1 : kandidaten[Math.floor(zufallszahl((stand ^ (KIOSK_SALZ + 1)) | 0).wert * kandidaten.length)];
  }

  // Ein Raum wird zum Schulkiosk: keine Gegner, keine Gegenstände, keine Tische; `anzahl` Warenplätze 'W' (3 oder 4) in einer Reihe in der Raummitte, je zwei Kacheln auseinander.
  function machKiosk(zeilen, anzahl) {
    raeumeLeer(zeilen, true);
    const j = Math.floor(zeilen.length / 2);
    for (let k = 0; k < anzahl; k++) zeilen[j][Math.floor(zeilen[j].length / 2) + 2 * k - (anzahl - 1)] = "W";
  }

  // Die Waren des Kiosks (#45): [{ typ, preis }], `anzahl` Stück (so viele Warenplätze hat der Raum). Erst Apfel, dann Pausenbrot (wenn freigeschaltet), der Rest nach
  // Gewicht aus dem Sortiment dieser Schule, ohne Wiederholung und nur, was die erste lebende Figur noch bis zur maxStufe aufheben könnte.
  function kioskWaren(stand, spieler, frei, schule, anzahl) {
    const s = (spieler || []).find(lebt);
    const faktor = KIOSK.preisFaktor[Math.min(schule || 0, KIOSK.preisFaktor.length - 1)];
    const ware = (t) => ({ typ: t, preis: Math.round(KIOSK.sortiment[t].preis * faktor) });
    const gewichte = {};
    for (const t of Object.keys(KIOSK.sortiment)) {
      const d = KIOSK.sortiment[t];
      if (d.gewicht > 0 && (d.schule || 0) <= (schule || 0) && offen(GEGENSTAENDE, t, frei) && (!s || GEGENSTAENDE[t].maxStufe === null || (s.gesammelt[t] || 0) < GEGENSTAENDE[t].maxStufe)) gewichte[t] = d.gewicht;
    }
    const waren = [ware("apfel")];
    waren.push(ware(offen(GEGENSTAENDE, "pausenbrot", frei) ? "pausenbrot" : "apfel"));
    const viele = (spieler || []).length > 2; // #98: zu dritt und zu viert ein Apfel mehr; reicht das Sortiment nicht für alle Plätze, füllen Äpfel auf
    if (viele) waren.push(ware("apfel"));
    let z = zufallszahl((stand ^ KIOSK_SALZ) | 0);
    while (waren.length < anzahl && Object.keys(gewichte).length > 0) {
      const t = ziehGewichtet(() => z.wert, gewichte);
      z = zufallszahl(z.stand);
      delete gewichte[t];
      waren.push(ware(t));
    }
    while (viele && waren.length < anzahl) waren.push(ware("apfel"));
    return waren;
  }

  const nahTuer = (raum, i, j) => [-1, 0, 1].some((dj) => [-1, 0, 1].some((di) => "TX".includes((raum.kacheln[j + dj] && raum.kacheln[j + dj][i + di]) || " ")));

  // Im Koop (#95) je Figur so viele Gegenstände und für jede weitere Figur die Münzen des Endgegners (die ersten liegen dort, wo er stand).
  // Beute des besiegten Endgegners `g` (#52): neue Gegenstände [{ typ, x, y }] ohne id, auf freien Bodenkacheln um ihn herum. Nichts wird verändert.
  // Feste Beute eines Endgegners (#97, Feld "beute", z. B. der Grafikrechner des Funktionators): ein Stück je lebender Figur (mindestens eins), auf den freien Kacheln
  // am nächsten am Boss (feste Reihenfolge: Ring um Ring, darin zeilenweise; nicht vor einer Tür, nicht auf einem anderen Gegenstand). Liefert [{ typ, x, y }].
  function beuteFuerAlle(raum, g, spieler, belegt) {
    const typ = g.beute || GEGNERTYPEN[g.typ].beute; // g.beute (#113): ein dunkler Gegenstand
    if (!typ) return [];
    const n = Math.max(1, (spieler || []).filter(lebt).length), gi = Math.floor(g.x), gj = Math.floor(g.y), orte = [];
    for (let r = 0; r <= 4 && orte.length < n; r++) {
      for (let j = gj - r; j <= gj + r; j++) {
        for (let i = gi - r; i <= gi + r; i++) {
          if (Math.max(Math.abs(i - gi), Math.abs(j - gj)) !== r || orte.length >= n) continue;
          const zeichen = raum.kacheln[j] && raum.kacheln[j][i];
          if (!zeichen || istFest(raum, i, j) || "TXt".includes(zeichen) || nahTuer(raum, i, j) || belegt.some((b) => Math.floor(b.x) === i && Math.floor(b.y) === j)) continue;
          orte.push({ typ, x: i + 0.5, y: j + 0.5 });
        }
      }
    }
    return orte;
  }
  function endgegnerBeute(raum, g, stand, spieler, frei, belegt) {
    const B = ENDGEGNER_BEUTE;
    const lebende = (spieler || []).filter(lebt);
    let w = zufallszahl((stand ^ BEUTE_SALZ) | 0);
    const koop = Math.max(1, dabei(spieler).length);
    const n = koop * (B.anzahl[0] + Math.floor(w.wert * (B.anzahl[1] - B.anzahl[0] + 1)));
    const orte = [];
    for (let j = Math.floor(g.y - B.radius); j <= Math.floor(g.y + B.radius); j++) {
      for (let i = Math.floor(g.x - B.radius); i <= Math.floor(g.x + B.radius); i++) {
        const d = Math.sqrt((i + 0.5 - g.x) * (i + 0.5 - g.x) + (j + 0.5 - g.y) * (j + 0.5 - g.y));
        const zeichen = raum.kacheln[j] && raum.kacheln[j][i];
        if (d >= 1 && d <= B.radius && (zeichen === "." || zeichen === "B" || zeichen === "M") && !nahTuer(raum, i, j) && !belegt.some((b) => Math.floor(b.x) === i && Math.floor(b.y) === j)) orte.push({ i, j });
      }
    }
    const neu = [];
    for (let k = 0; k < n && orte.length > 0; k++) {
      w = zufallszahl(w.stand);
      const ort = orte.splice(Math.floor(w.wert * orte.length), 1)[0];
      w = zufallszahl(w.stand);
      let typ = k < koop ? aktiverTyp((w.stand ^ BEUTE_SALZ) | 0, lebende, B.aktivChance) : null;
      if (!typ) {
        const gewichte = {};
        for (const t of Object.keys(GEGENSTAENDE)) if (GEGENSTAENDE[t].gewicht !== 0 && offen(GEGENSTAENDE, t, frei) && lebende.some((s) => wirktBei(t, s))) gewichte[t] = GEGENSTAENDE[t].gewicht;
        if (Object.keys(gewichte).length === 0) continue;
        w = zufallszahl(w.stand);
        typ = ziehGewichtet(() => w.wert, gewichte);
      }
      neu.push({ typ, x: ort.i + 0.5, y: ort.j + 0.5 });
    }
    for (let k = 1; k < koop && orte.length > 0; k++) {
      w = zufallszahl(w.stand);
      const ort = orte.splice(Math.floor(w.wert * orte.length), 1)[0];
      neu.push({ typ: "muenze", wert: KIOSK.muenzen.endgegner.wert, x: ort.i + 0.5, y: ort.j + 0.5 });
    }
    return neu;
  }

  // Was lässt der besiegte Gegner `g` fallen (#45)? { typ, wert? } oder null. `wurf` ist der Zufallswurf dieses Gegners. Seltene Fundstücke (#40) und aktive Gegenstände (#42)
  // fallen wie früher (je Gegner 15 % mal ihre Chance), sehr selten ein Apfel, sonst mit der Chance der Gegnerart eine Münze.
  // Koop (#95): Je Figur soll so viel ankommen wie allein. Was nur eine Figur aufheben kann (Münze, Apfel, aktiver Gegenstand), fällt insgesamt je Figur einmal; seltene Fundstücke
  // wirken auf alle und fallen so oft wie allein. teil: für welchen Teil eines Gegners im Einzelspiel dieser steht (allein und bei Helfern des Endgegners 1).
  function fallenArt(g, wurf, stand, spieler) {
    const fluch = hatFluch(spieler); // #65: Nachsitzen-Zettel: feste Zuschläge auf Fund- und Münzchance
    const fund = fluch ? RETTUNG.fluchFundChance : 0;
    const teil = g.anteil === undefined ? 1 : g.anteil, mal = Math.max(1, dabei(spieler).length) * teil;
    const sonder = seltenerTyp(stand, spieler, (SELTEN_CHANCE_DROP * DROP_CHANCE + fund) * teil) || aktiverTyp(stand, spieler, (AKTIV_CHANCE_DROP * DROP_CHANCE + fund) * mal);
    if (sonder) return { typ: sonder };
    if (zufallszahl((stand ^ (KIOSK_SALZ + 2)) | 0).wert < KIOSK.herzChance * mal) return { typ: "apfel" };
    const art = GEGNERTYPEN[g.typ].endgegner ? "endgegner" : g.elite ? "elite" : g.klein ? "klein" : "normal";
    const chance = KIOSK.muenzen[art].chance + (fluch ? RETTUNG.fluchMuenzChance : 0);
    if (art === "endgegner" || mal <= 1) return wurf < Math.min(1, chance * (art === "endgegner" ? 1 : mal)) ? { typ: "muenze", wert: KIOSK.muenzen[art].wert } : null; // die Münzen des Endgegners für die übrigen Figuren: endgegnerBeute
    const stapel = Math.ceil(chance * mal); // steht ein Gegner für mehr als einen (Obergrenze je Raum, Helfer), sind seine Münzen mehr wert statt häufiger als immer
    return wurf < chance * mal / stapel ? { typ: "muenze", wert: KIOSK.muenzen[art].wert * stapel } : null;
  }

  // Schritt 4b im Tick (#43, Textmarker): Markierte Gegner zählen herunter; alle MARKIERT_TAKT Ticks verliert jeder Gegner (nicht der Endgegner) in der Nähe
  // eines markierten (nicht er selbst) ein Leben. Liefert die neue Gegnerliste.
  function markierSchritt(gegner) {
    if (!gegner.some((g) => g.markiert > 0 || g.eis > 0)) return gegner;
    const E = SYNERGIEN.eisfarbe.wert;
    gegner = gegner.map((g) => (g.eis > 0 ? { ...g, ...(g.leben > 0 && !(g.schutz > 0 || g.team > 0) && g.eis % E.takt === 0 ? { leben: g.leben - E.schaden, blinken: GEGNER_BLINKEN } : {}), eis: g.eis - 1 } : g)); // Eisfarbe (#70): Dauerschaden der Gefärbten (ohne Frostfaktor; Schutzpause und Verbündete wie bei treffe)
    return gegner.map((g) => {
      const leidet = g.leben > 0 && !GEGNERTYPEN[g.typ].endgegner && gegner.some((q) => q !== g && q.markiert > 0 && q.markiert % MARKIERT_TAKT === 0 && laengeXY(q.x - g.x, q.y - g.y) <= MARKIERT_WEITE);
      const neu = leidet ? treffe(g, 1) : g;
      return g.markiert > 0 ? { ...neu, markiert: g.markiert - 1 } : neu;
    });
  }

  // Navi-Flieger (#43): Die Flugrichtung (vx, vy) dreht sich pro Tick ein Stück zum nächsten lebenden Gegner in Sichtweite; das Tempo bleibt. Liefert { vx, vy }.
  function lenke(g, vx, vy, gegner, fest = false) { // fest (Synergien, #44): sofort genau auf das Ziel statt sanft
    let ziel = null;
    let abstand = LENK_WEITE;
    for (const e of gegner) {
      const d = laengeXY(e.x - g.x, e.y - g.y);
      if (e.leben > 0 && d < abstand && !(g.getroffen && g.getroffen.includes(e.id))) { ziel = e; abstand = d; }
    }
    const tempo = laengeXY(vx, vy);
    if (!ziel || abstand === 0 || tempo === 0) return { vx, vy };
    if (fest) return { vx: ((ziel.x - g.x) / abstand) * tempo, vy: ((ziel.y - g.y) / abstand) * tempo };
    const staerke = hatSyn(g, "turboNavi") ? LENK_STAERKE * 2 : LENK_STAERKE;
    const nx = vx / tempo + ((ziel.x - g.x) / abstand) * staerke;
    const ny = vy / tempo + ((ziel.y - g.y) / abstand) * staerke;
    const l = laengeXY(nx, ny);
    return { vx: (nx / l) * tempo, vy: (ny / l) * tempo };
  }

  // Alle Gegenstände im Raum ('g'), Typ zufällig. Liefert { gegenstaende, stand }.
  function gegenstaendeImRaum(kacheln, stand, spieler, frei, schule = 0, dunkel = false) {
    const gegenstaende = [];
    const warenplaetze = kacheln.join("").split("W").length - 1; let ware = 0; // #45: Waren im Schulkiosk
    for (let j = 0; j < kacheln.length; j++) {
      for (let i = 0; i < kacheln[j].length; i++) {
        if (kacheln[j][i] === "W") { const w = kioskWaren(stand, spieler, frei, schule, warenplaetze)[ware++]; if (w) gegenstaende.push({ id: gegenstaende.length, typ: w.typ, x: i + 0.5, y: j + 0.5, preis: w.preis }); continue; }
        if (kacheln[j][i] === "P") { const t = schatzTyp(stand, spieler, schule, gegenstaende.map((g) => g.typ).filter((t) => SCHAETZE[t]), dunkel); if (t) gegenstaende.push({ id: gegenstaende.length, typ: t, x: i + 0.5, y: j + 0.5 }); continue; } // #43: Podest im Schatzraum
        if (kacheln[j][i] !== "g") continue;
        const z = zufallsTyp(stand, spieler, frei);
        stand = z.stand;
        gegenstaende.push({ id: gegenstaende.length, typ: seltenerTyp(stand, spieler, SELTEN_CHANCE_RAUM) || aktiverTyp(stand, spieler, AKTIV_CHANCE_RAUM) || z.typ, x: i + 0.5, y: j + 0.5 }); // #42: selten ein aktiver Gegenstand
      }
    }
    return { gegenstaende, stand };
  }

  // Schritt 1b im Tick (#42): Aktive Fähigkeiten. Zuerst zählen die Zeiten der Figuren herunter (Signal, Anzeige, Klassenfoto); wer die Leertaste drückt
  // (Eingabe "aktiv"), lebt und volle Ladung hat, löst den Effekt seines Gegenstands aus (Ladung 0). Sonst: nur das Signal (Ladung bleibt), ebenso wenn der
  // Effekt hier gesperrt ist (Schlüssel bei offenen Türen, Schlüssel und Stoppuhr im Raum mit dem Endgegner). Liefert den Zustand mit neuen spieler, gegner, raum, zeitlupe.
  function aktivSchritt(zustand, eingaben) {
    let raum = zustand.raum;
    let gegner = zustand.gegner;
    let zeitlupe = zustand.zeitlupe || 0;
    let zonen = zustand.zonen || []; // Bodenzonen (#61)
    let strahlen = zustand.strahlen || []; // Tintenstrahl (#60)
    let geschosse = zustand.geschosse;
    let objekte = zustand.objekte || []; // Raum-Objekte (#68)
    const bossDa = gegner.some((g) => g.leben > 0 && GEGNERTYPEN[g.typ].endgegner);
    let teilen = 0; // Herzen, die jede lebende Figur durch das Pausenbrot bekommt (#59)
    let gegenstaende = zustand.gegenstaende; // Fundbüro (#69) holt Gegenstände zur Figur
    const lebendeStart = zustand.spieler.map(lebt);
    const partnerLadung = []; // [Nummer der auslösenden Figur, Ladung]
    let spieler = zustand.spieler.map((alt, nr) => {
      const s = { ...alt, signal: Math.max(0, (alt.signal || 0) - 1), doppelwurf: Math.max(0, (alt.doppelwurf || 0) - 1),
                  energie: Math.max(0, (alt.energie || 0) - 1), crash: (alt.energie || 0) === 1 ? AKTIVE.energydrink.sperre : Math.max(0, (alt.crash || 0) - 1), // #59: nach dem Energydrink beginnt der Crash
                  versteck: Math.max(0, (alt.versteck || 0) - 1), // #60
                  still: Math.max(0, (alt.still || 0) - 1), // #68: Aktenordner-Schild
                  zeigen: alt.zeigen && alt.zeigen.rest > 1 ? { ...alt.zeigen, rest: alt.zeigen.rest - 1 } : null };
      const e = eingaben && eingaben[nr];
      if (!e || !e.aktiv || !lebt(s)) return s;
      const eigen = AKTIVE[s.aktiv];
      const nein = { ...s, signal: SIGNAL_DAUER };
      if (!eigen || (s.ladung || 0) < (eigen.schwarm ? eigen.schwarm.mindest : eigen.ladung)) return nein;
      if (eigen.endgegner === "gesperrt" && bossDa) return nein;
      let d = eigen, dTyp = s.aktiv; // dTyp: Schlüssel des ausgelösten Effekts (bei der Wundertüte der gezogene, #61: so weiß eine Zone, welche sie ist)
      if (eigen.effekt === "wunder") { // Wundertüte (#59): der Kern-Zufall zieht einen anderen aktiven Effekt, der mit seiner eigenen Endgegner-Regel läuft
        const andere = Object.keys(AKTIVE).filter((k) => k !== s.aktiv);
        dTyp = andere[Math.floor(zufallszahl((zustand.zufall ^ WUNDER_SALZ ^ Math.imul(zustand.tick + 1, 40503) ^ nr) | 0).wert * andere.length)];
        d = AKTIVE[dTyp];
        if (d.endgegner === "gesperrt" && bossDa) return nein;
      }
      let rx = 1, ry = 0; // Blickrichtung (Richtung zum Ziel), für den Kegel und die Anzeige
      if (e.ziel && laengeXY(e.ziel.x - s.x, e.ziel.y - s.y) > 0) {
        const l = laengeXY(e.ziel.x - s.x, e.ziel.y - s.y);
        rx = (e.ziel.x - s.x) / l;
        ry = (e.ziel.y - s.y) / l;
      }
      const trifft = (g) => g.leben > 0 && !(d.endgegner === "nicht" && GEGNERTYPEN[g.typ].endgegner);
      const syn = aktiveSynergien(s, zustand.spieler.map((f, k) => (k === nr ? s : f))); // #70: Synergien mit aktiven Gegenständen (der Partner zählt nur bei Zutaten mit team; die Figur selbst steht als s in der Liste)
      const synWirkt = (id, aktivId) => dTyp === aktivId && syn.includes(id); // gilt die Synergie id für den Effekt, der gerade ausgelöst wird?
      let doppelwurf = s.doppelwurf;
      let mehr = {}; // weitere Felder der Figur (#59)
      let ladungNeu = 0; // Ladung nach dem Auslösen (Zettelpost allein: ein Teil bleibt, #69)
      let ausgabe = false; // Münzen ausgegeben (Sparschwein, #69)
      if (d.effekt === "schockwelle") { // wie der Rückstoß (stosse/schiebeStoss), im Umkreis um die Figur
        const quelle = { x: s.x, y: s.y, schlag: { rx: 1, ry: 0 } };
        gegner = gegner.map((g) => (trifft(g) && laengeXY(g.x - s.x, g.y - s.y) <= d.weite ? stosse(g, quelle) : g));
      } else if (d.effekt === "blenden") {
        gegner = gegner.map((g) => {
          const dx = g.x - s.x, dy = g.y - s.y, abstand = laengeXY(dx, dy);
          const imKegel = abstand <= d.weite && dx * rx + dy * ry >= d.kegel * abstand;
          return trifft(g) && imKegel && freieSicht(raum, s, g) ? { ...g, geblendet: d.dauer + (synWirkt("blendstrahl", "overheadprojektor") ? SYNERGIEN.blendstrahl.wert.plusDauer : 0) } : g; // Blendstrahl (#70): länger geblendet
        });
      } else if (d.effekt === "tueren") {
        if (!raum.tuerenZu) return nein; // nichts zu öffnen
        raum = { ...raum, tuerenZu: false, schluessel: true };
      } else if (d.effekt === "doppelwurf") doppelwurf = d.dauer;
      else if (d.effekt === "zeitlupe") zeitlupe = d.dauer;
      else if (d.effekt === "sprung") { // Schleichweg (#59)
        const ort = freierPlatz(raum, s, nr, gegner, zustand.spieler, (zustand.zufall ^ SPRUNG_SALZ ^ Math.imul(zustand.tick + 1, 40503) ^ nr) | 0);
        if (!ort) return nein;
        mehr = { x: ort.x, y: ort.y };
      } else if (d.effekt === "extraaufgabe") { // Extraaufgabe (#59): ein Herz weg (nie das letzte), dafür Mehrschaden bis Raumende
        if (s.herzen < 1 + d.herzKosten || (s.extra || 0) >= d.schadenPlus) return nein;
        mehr = { herzen: s.herzen - d.herzKosten, extra: d.schadenPlus };
      } else if (d.effekt === "trommel") { // Lostrommel (#59): einmal je Aufladung, wirkt beim nächsten Level-up dieser Figur
        if (s.trommel) return nein;
        mehr = { trommel: true };
      } else if (d.effekt === "gong") { // Gong (#59): unverwundbar und doppelter Wurf (zwei Flieger nebeneinander)
        doppelwurf = Math.max(doppelwurf, d.dauer);
        mehr = { unverwundbar: Math.max(s.unverwundbar || 0, d.dauer) };
      } else if (d.effekt === "teilen") { // Pausenbrot teilen (#59): die Heilung kommt nach der Schleife (jede lebende Figur)
        if (!zustand.spieler.some((f) => lebt(f) && f.herzen < f.herzenMax)) return nein;
        teilen = d.herzen;
      } else if (d.effekt === "energie") { // Energydrink (#59): Dauer läuft, danach der Crash (siehe oben und werfe)
        if ((s.energie || 0) > 0 || (s.crash || 0) > 0) return nein;
        mehr = { energie: d.dauer };
      } else if (d.effekt === "sprint") { // Flurrennen (#62): nicht mitten in einer Rolle
        if ((s.rolle || 0) > 0 || (s.sprint || 0) > 0) return nein;
        mehr = { sprint: d.dauer, sprintRx: rx, sprintRy: ry, rempelt: [] };
      } else if (d.effekt === "zone") { // #61: Zone legen (vor der Figur, sonst auf ihr); über dem Höchstwert der Art verschwindet die älteste
        const z = d.zone, vor = z.abstand > 0 && !stoesstAn(raum, s.x + rx * z.abstand, s.y + ry * z.abstand, 0.3);
        const neu = { typ: dTyp, x: vor ? s.x + rx * z.abstand : s.x, y: vor ? s.y + ry * z.abstand : s.y, rest: z.dauer, figur: nr, ...(synWirkt("klebepfuetze", s.aktiv) ? { kleb: true } : {}) }; // #67: Klebepfütze
        const gleiche = zonen.filter((q) => q.typ === dTyp);
        zonen = gleiche.length >= z.max ? zonen.filter((q) => q !== gleiche[0]).concat([neu]) : zonen.concat([neu]);
      } else if (d.effekt === "flamme") { // #61: Flamme als Wurf, durchschlägt und setzt Getroffene in Brand
        const f = d.flamme;
        geschosse = geschosse.concat([{ x: s.x, y: s.y, vx: rx * f.tempo, vy: ry * f.tempo, radius: f.radius, schaden: f.schaden, durchschlag: f.durchschlag, getroffen: [], brennt: f.brennDauer, flamme: true, figur: nr }]);
      } else if (d.effekt === "strahl") { // #60: Tintenstrahl, die Linie endet an der ersten Wand
        const T = d.strahl, blend = synWirkt("blendstrahl", "tintenstrahl");
        if (blend) { // Blendstrahl (#70): die Linie geht durch den nächsten geblendeten Gegner in Reichweite (freie Sicht), sonst bleibt es bei der Blickrichtung
          let ziel = null;
          for (const g of gegner) if (g.leben > 0 && g.geblendet > 0 && laengeXY(g.x - s.x, g.y - s.y) <= T.laenge && freieSicht(raum, s, g) && (!ziel || laengeXY(g.x - s.x, g.y - s.y) < laengeXY(ziel.x - s.x, ziel.y - s.y))) ziel = g;
          if (ziel && laengeXY(ziel.x - s.x, ziel.y - s.y) > 0) { const l = laengeXY(ziel.x - s.x, ziel.y - s.y); rx = (ziel.x - s.x) / l; ry = (ziel.y - s.y) / l; }
        }
        let laenge = 0;
        while (laenge < T.laenge && !stoesstAn(raum, s.x + rx * (laenge + 0.25), s.y + ry * (laenge + 0.25), 0.1, true)) laenge += 0.25; // #62: der Strahl geht wie eigene Flieger über ein gekipptes Pult
        strahlen = strahlen.concat([{ typ: dTyp, x: s.x, y: s.y, ex: s.x + rx * laenge, ey: s.y + ry * laenge, rest: T.dauer, figur: nr, getroffen: [], ...(blend ? { blend: true } : {}) }]);
      } else if (d.effekt === "zug") { // #60: Tafelmagnet, jeder getroffene Gegner bekommt den Zielpunkt und die Zugzeit
        const M = d.magnet, vor = !stoesstAn(raum, s.x + rx * M.abstand, s.y + ry * M.abstand, 0.3);
        const ziel = { x: vor ? s.x + rx * M.abstand : s.x, y: vor ? s.y + ry * M.abstand : s.y };
        const wirbel = synWirkt("wirbelSchwamm", "tafelmagnet"); // Wirbel-Schwamm (#70): schnellerer Zug, ein Flieger trifft alle Gestauten (siehe flugSchritt)
        gegner = gegner.map((g) => (trifft(g) && laengeXY(g.x - s.x, g.y - s.y) <= M.radius ? { ...g, zug: { x: ziel.x, y: ziel.y, rest: M.dauer, ...(wirbel ? { wirbel: true } : {}) } } : g));
        if (synWirkt("sammelschlag", "tafelmagnet")) { // Sammelschlag (#70): am Zielpunkt schlägt nach der Zugzeit die Marke des Partners ein (Durchsage vor Stinkbombe)
          const partner = SYNERGIEN.sammelschlag.zutaten[1].eineVon.map((z) => z.ist).find((id) => zustand.spieler.some((f) => f !== s && lebt(f) && f.aktiv === id));
          if (partner) objekte = objekte.concat([{ art: "marke", typ: partner, x: ziel.x, y: ziel.y, rest: M.dauer, figur: nr, sammel: true, schaden: AKTIVE[partner].marke.schaden * SYNERGIEN.sammelschlag.wert.schadenFaktor }]).slice(-OBJEKTE_MAX);
        }
      } else if (d.effekt === "frost") { // #60: Kühlakku, den Endgegner (boss-Werte im Datensatz) trifft es mit den schwächeren Werten
        const K = d.kuehl;
        gegner = gegner.map((g) => {
          if (!trifft(g) || laengeXY(g.x - s.x, g.y - s.y) > K.radius) return g;
          const w = GEGNERTYPEN[g.typ].endgegner ? K.boss : K;
          const E = SYNERGIEN.eisfarbe.wert, eis = synWirkt("eisfarbe", "kuehlakku") && synTrifft("eisfarbe", g) && (g.markiert > 0 || g.klebt > 0); // Eisfarbe (#70): markierte oder klebrige Gegner nehmen Dauerschaden und mehr Frostschaden
          const frost = !eis ? w.faktor : GEGNERTYPEN[g.typ].endgegner ? Math.min(w.faktor * E.faktor, E.bossFaktor) : w.faktor * E.faktor; // der Endgegner höchstens bossFaktor
          return { ...g, gefroren: w.dauer, frost, ...(eis ? { eis: w.dauer } : {}) };
        });
      } else if (d.effekt === "flucht") { // #60: Strafarbeit
        gegner = gegner.map((g) => (trifft(g) && laengeXY(g.x - s.x, g.y - s.y) <= d.flucht.radius ? { ...g, flieht: d.flucht.dauer } : g));
      } else if (d.effekt === "versteck") { // #60: Versteckspiel (im Endgegner-Raum gesperrt, siehe oben)
        mehr = { versteck: d.versteck.dauer };
      } else if (d.effekt === "taschengeld") { // #69: Münzen weg, alle Gegner im Raum (der Endgegner nach seiner Regel) nehmen Schaden
        if ((s.muenzen || 0) < d.kosten) return nein;
        gegner = gegner.map((g) => (trifft(g) ? treffe(g, d.schaden, nr) : g));
        mehr = { muenzen: s.muenzen - d.kosten };
        ausgabe = true;
      } else if (d.effekt === "snack") { // #69: eine Münze rein, der Kern-Zufall zieht, was herauskommt
        if ((s.muenzen || 0) < d.kosten) return nein;
        const ziehung = ziehGewichtet(() => zufallszahl((zustand.zufall ^ SNACK_SALZ ^ Math.imul(zustand.tick + 1, 40503) ^ nr) | 0).wert, d.tabelle);
        mehr = { muenzen: s.muenzen - d.kosten + (ziehung === "muenzen" ? d.muenzen : 0), ...(ziehung === "herz" ? herzPlus({ ...s, muenzen: s.muenzen - d.kosten }, d.herz, 0) : {}) };
        ausgabe = true;
      } else if (d.effekt === "fundbuero") { // #69: Münzen und gewöhnliche Gegenstände (auch Endgegner-Beute) landen sofort bei der Figur und werden gleich aufgehoben; nichts aus dem Kiosk
        const holbar = (g) => g.preis === undefined && (g.x !== s.x || g.y !== s.y) && (g.typ === "muenze" || SELTENE[g.typ] || (GEGENSTAENDE[g.typ] && wirktBei(g.typ, s)));
        if (!gegenstaende.some(holbar)) return nein;
        gegenstaende = gegenstaende.map((g) => (holbar(g) ? { ...g, x: s.x, y: s.y } : g));
      } else if (d.effekt === "zettelpost") { // #69: Koop: Partner +Ladung und selbst unverwundbar; allein ein Teil der Ladung zurück (Gleichschritt: nur Zustand und Eingabe)
        if (zustand.spieler.some((f, k) => k !== nr && lebendeStart[k])) {
          partnerLadung.push([nr, d.partner]);
          mehr = { unverwundbar: Math.max(s.unverwundbar || 0, d.schutz) };
        } else ladungNeu = Math.floor(eigen.ladung * d.eigenAnteil);
      } else if (d.effekt === "klassensprecher") { // #69: der nächste Gegner (nie der Endgegner, keiner, der schon verbündet ist) wechselt für dauer Ticks die Seite
        let nah = null;
        for (const g of gegner) if (g.leben > 0 && !(g.team > 0) && !GEGNERTYPEN[g.typ].endgegner && (!nah || laengeXY(g.x - s.x, g.y - s.y) < laengeXY(nah.x - s.x, nah.y - s.y))) nah = g;
        if (!nah || !gegner.some((g) => g !== nah && g.leben > 0 && !(g.team > 0) && !GEGNERTYPEN[g.typ].endgegner)) return nein; // es braucht einen zweiten Gegner (kein Endgegner), den der Verbündete bekämpfen kann
        gegner = gegner.map((g) => (g === nah ? { ...g, team: d.dauer, teamFigur: nr } : g));
      } else if (d.effekt === "marke") { // #68: Durchsage und Stinkbombe: Zielmarke, nach der Verzögerung Flächenschaden (objektSchritt)
        const m = d.marke, ort = vorOrt(raum, s, rx, ry, m.abstand);
        objekte = objekte.concat([{ art: "marke", typ: dTyp, x: ort.x, y: ort.y, rest: m.verzoegerung, figur: nr }]).slice(-OBJEKTE_MAX);
      } else if (d.effekt === "attrappe" || d.effekt === "schild" || d.effekt === "automat") { // #68: je Figur und Art höchstens eins, das neue ersetzt das alte
        const o = d[d.effekt], ort = vorOrt(raum, s, rx, ry, o.abstand);
        objekte = objekte.filter((q) => !(q.art === d.effekt && q.figur === nr)).concat([{ art: d.effekt, typ: dTyp, x: ort.x, y: ort.y, rest: o.dauer, figur: nr, rx, ry, ...(d.effekt === "attrappe" ? { leben: o.leben } : {}) }]);
        if (d.effekt === "schild") mehr = { still: o.dauer }; // die Figur steht still, solange der Ordner steht
      } else if (d.effekt === "schwarm") { // #68: so viele Flieger wie im Glas, sie lenken zum nächsten Gegner (Navi-Logik)
        const w = d.schwarm, n = dTyp === s.aktiv ? s.ladung : w.wunderAnzahl;
        for (let k = 0; k < n; k++) {
          let v = { x: rx, y: ry }; // abwechselnd links und rechts gefächert, k = 0 geradeaus
          for (let i = 0; i < Math.ceil(k / 2); i++) v = dreheXY(v.x, v.y, FAECHER_WINKEL, k % 2 === 0 ? -1 : 1);
          geschosse = geschosse.concat([{ x: s.x, y: s.y, vx: v.x * w.tempo, vy: v.y * w.tempo, radius: w.radius, schaden: w.schaden, frist: w.frist, lenkt: true, figur: nr }]);
        }
      }
      if (s.konfetti > 0) { // #69: Konfetti-Ring: jedes Auslösen schießt Flieger in 8 Richtungen
        const doppeltZaehlen = doppelwurf > 0 && syn.includes("konfettiFoto"); // #67 Konfetti-Foto: unter Doppelwurf zwei Flieger je Richtung, seitlich versetzt wie beim Doppelwurf (Feld doppelKonfetti: für den Ton)
        geschosse = geschosse.concat(KONFETTI_RICHTUNGEN.flatMap(([kx, ky]) => (doppeltZaehlen ? [-1, 1] : [0]).map((seite) => ({ x: s.x - ky * DOPPELWURF_ABSTAND * seite, y: s.y + kx * DOPPELWURF_ABSTAND * seite, vx: kx * GESCHOSS_TEMPO, vy: ky * GESCHOSS_TEMPO, radius: GESCHOSS_RADIUS, schaden: FAEHIGKEITEN.konfettiRing.parameter.schaden, figur: nr, ...(doppeltZaehlen ? { doppelKonfetti: true } : {}) }))));
      }
      const ergebnis = { ...s, ...mehr, ladung: ladungNeu, doppelwurf, zeigen: { typ: s.aktiv, rest: ZEIGEN_DAUER, rx, ry } };
      return ausgabe ? sparschweinBricht(ergebnis) : ergebnis;
    });
    if (partnerLadung.length > 0) { // Zettelpost (#69): die andere lebende Figur bekommt Ladung (höchstens bis voll)
      spieler = spieler.map((f, k) => {
        const mehrLadung = partnerLadung.reduce((summe, [von, n]) => summe + (von !== k && lebendeStart[k] ? n : 0), 0);
        return mehrLadung > 0 && AKTIVE[f.aktiv] ? { ...f, ladung: Math.min(AKTIVE[f.aktiv].ladung, (f.ladung || 0) + mehrLadung) } : f;
      });
    }
    if (teilen > 0) spieler = spieler.map((f) => (lebt(f) ? { ...f, herzen: Math.min(f.herzenMax, f.herzen + teilen) } : f));
    return { ...zustand, spieler, gegner, raum, zeitlupe, zonen, geschosse, strahlen, gegenstaende, objekte };
  }

  // Ein Punkt `abstand` Kacheln vor der Figur in Blickrichtung (rx, ry); steht dort eine Wand, rückt er in halben Kacheln zur Figur zurück (#68).
  function vorOrt(raum, s, rx, ry, abstand) {
    for (let a = abstand; a > 0; a -= 0.5) if (!stoesstAn(raum, s.x + rx * a, s.y + ry * a, 0.3)) return { x: s.x + rx * a, y: s.y + ry * a };
    return { x: s.x, y: s.y };
  }

  // Schritt 3c im Tick (#68): Raum-Objekte. Zielmarken zählen herunter und schlagen ein (flaecheSchaden, bei der Stinkbombe mit Rückstoß, den Endgegner stößt nichts);
  // das Schild löscht Geschosse der Gegner; die Attrappe nimmt Geschosse und Berührungen (alle 30 Ticks 1) der Gegner hin und fällt bei 0 Leben; der Automat
  // schießt alle takt Ticks einen Ball auf den nächsten lebenden Gegner (bei Gleichstand der erste in der Liste). Alles endet mit seiner Zeit.
  // Liefert { objekte, gegner, geschosse, knalle, koeder } (koeder: die Attrappen als Ziele für die Gegner, aufgebaut wie eine Figur).
  function objektSchritt(zustand, gegner, geschosse) {
    gegner = gegner.slice();
    const knalle = [], objekte = [], koeder = [];
    for (const o of zustand.objekte || []) if (o.art === "schild") geschosse = geschosse.filter((g) => g.von !== "gegner" || laengeXY(g.x - o.x, g.y - o.y) >= AKTIVE[o.typ].schild.radius + g.radius);
    for (let o of zustand.objekte || []) {
      const D = AKTIVE[o.typ];
      if (o.art === "marke") {
        if (o.rest > 1) { objekte.push({ ...o, rest: o.rest - 1 }); continue; }
        const m = D.marke;
        flaecheSchaden(gegner, o.x, o.y, m.radius, o.schaden === undefined ? m.schaden : o.schaden, o.figur); // o.schaden: Sammelschlag (#70)
        if (m.rueckstoss) for (let k = 0; k < gegner.length; k++) if (gegner[k].leben > 0 && !GEGNERTYPEN[gegner[k].typ].endgegner && laengeXY(gegner[k].x - o.x, gegner[k].y - o.y) < m.radius + GEGNERTYPEN[gegner[k].typ].radius) gegner[k] = stosse(gegner[k], { x: o.x, y: o.y, schlag: { rx: 1, ry: 0 } });
        knalle.push({ art: "knall", x: o.x, y: o.y, radius: m.radius });
        continue;
      }
      if (o.rest <= 1) continue;
      o = { ...o, rest: o.rest - 1 };
      if (o.art === "attrappe") {
        const A = D.attrappe;
        let leben = o.leben;
        geschosse = geschosse.filter((g) => {
          if (g.von !== "gegner" || laengeXY(g.x - o.x, g.y - o.y) >= A.radius + g.radius) return true;
          leben -= g.schaden === undefined ? 1 : g.schaden;
          return false;
        });
        if (zustand.tick % ATTRAPPE_TAKT === 0) for (const g of gegner) if (g.leben > 0 && !(g.team > 0) && !GEGNERTYPEN[g.typ].endgegner && laengeXY(g.x - o.x, g.y - o.y) < A.radius + GEGNERTYPEN[g.typ].radius) leben -= 1; // Verbündete (#69) nicht
        if (leben <= 0) continue;
        o = { ...o, leben };
        koeder.push({ ...zustand.spieler[o.figur], x: o.x, y: o.y, radius: A.radius, herzen: 1, unverwundbar: 0, rolle: 0 });
      } else if (o.art === "automat" && (D.automat.dauer - o.rest - 1) % D.automat.takt === 0) {
        let ziel = null;
        for (const g of gegner) if (g.leben > 0 && !(g.team > 0) && (!ziel || laengeXY(g.x - o.x, g.y - o.y) < laengeXY(ziel.x - o.x, ziel.y - o.y))) ziel = g; // nicht auf Verbündete (#69)
        const l = ziel ? laengeXY(ziel.x - o.x, ziel.y - o.y) : 0;
        if (l > 0) geschosse = geschosse.concat([{ x: o.x, y: o.y, vx: (ziel.x - o.x) / l * GESCHOSS_TEMPO, vy: (ziel.y - o.y) / l * GESCHOSS_TEMPO, radius: GESCHOSS_RADIUS, schaden: D.automat.schaden, figur: o.figur }]);
      }
      objekte.push(o);
    }
    return { objekte, gegner, geschosse, knalle, koeder };
  }

  // Schritt 3b im Tick (#61): Bodenzonen und Brennen wirken auf die Gegner (vor deren Bewegung). Zonen folgen ggf. ihrer Figur, zählen herunter und enden
  // spätestens beim Raumwechsel. Je Gegner in einer Zone: langsam (klebt wie Kaugummi, nur jeden zweiten Tick einer), fest (steht still), Schaden alle takt Ticks.
  // Brennende Gegner verlieren alle brennTakt Ticks 1 Leben und zählen herunter. Die Endgegner-Regel "nicht" gilt auch hier. Liefert { gegner, zonen }.
  function bodenSchritt(zustand, spieler) {
    const zonen = (zustand.zonen || []).map((z) => {
      const d = AKTIVE[z.typ].zone, f = d.folgt && spieler[z.figur] && lebt(spieler[z.figur]) ? spieler[z.figur] : z;
      return { ...z, x: f.x, y: f.y };
    });
    const gegner = zustand.gegner.map((g) => {
      if (g.leben <= 0) return g;
      const boss = GEGNERTYPEN[g.typ].endgegner;
      for (const z of zonen) {
        const a = AKTIVE[z.typ], d = a.zone;
        if (laengeXY(g.x - z.x, g.y - z.y) > d.radius || (boss && a.endgegner === "nicht")) continue;
        if (d.langsam && !(g.klebt > 0) && zustand.tick % 2 === 0) g = { ...g, klebt: 2 };
        const K = SYNERGIEN.klebepfuetze.wert; // #67: Klebepfütze: Gegner in der Zone stehen still, der Endgegner nur bossFest von je bossTakt Ticks (kein Dauer-Stillstand)
        if (d.fest || (z.kleb && (!boss || zustand.tick % K.bossTakt < K.bossFest))) g = { ...g, fest: 2 };
        if (d.schaden > 0 && zustand.tick % d.takt === 0) g = treffe(g, d.schaden, z.figur);
      }
      if (g.brennt > 0) {
        const f = AKTIVE.bunsenbrenner.flamme;
        g = { ...g, brennt: g.brennt - 1 };
        if (g.brennt % f.brennTakt === 0) g = treffe(g, f.schaden, g.letzter);
      }
      return g;
    });
    return { gegner, zonen: zonen.map((z) => ({ ...z, rest: z.rest - 1 })).filter((z) => z.rest > 0) };
  }

  // Abstand des Punkts (px, py) zur Strecke (ax, ay)-(bx, by).
  function abstandZurStrecke(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
    return laengeXY(px - (ax + t * dx), py - (ay + t * dy));
  }

  // Die Richtungen, die das Versteckspiel (#60) auswürfelt (acht Himmelsrichtungen, ohne Winkelfunktionen).
  const WIRR_RICHTUNGEN = [[1, 0], [0.7071067811865476, 0.7071067811865476], [0, 1], [-0.7071067811865476, 0.7071067811865476],
                           [-1, 0], [-0.7071067811865476, -0.7071067811865476], [0, -1], [0.7071067811865476, -0.7071067811865476]];

  // Schritt 3c im Tick (#60): Tintenstrahl und Versteckspiel wirken auf die Gegner (vor deren Bewegung). Jeder Strahl trifft jeden Gegner auf seiner Linie höchstens einmal
  // (Abstand Gegnermitte zur Strecke höchstens Gegnerradius + Strahlbreite) und zählt herunter. Solange eine lebende Figur versteckt ist, bekommt jeder Gegner eine wirre Richtung
  // (alle `wechsel` Ticks aus dem Kern-Zufall neu, gesalzen: der Zufallsstand selbst dreht sich nicht); danach vergessen sie sie. Liefert { gegner, strahlen }.
  function kontrollSchritt(zustand, spieler, gegnerIn) {
    const V = AKTIVE.versteckspiel.versteck;
    const versteckt = spieler.some((f) => lebt(f) && (f.versteck || 0) > 0);
    const gegner = gegnerIn.map((g) => {
      if (g.leben <= 0) return g;
      if (!versteckt) return g.wirr ? { ...g, wirr: null } : g;
      if (g.wirr && zustand.tick % V.wechsel !== 0) return g;
      const z = zufallszahl((zustand.zufall ^ VERSTECK_SALZ ^ Math.imul(zustand.tick + 1, 40503) ^ Math.imul(g.id + 1, 2654435761)) | 0).wert;
      const r = WIRR_RICHTUNGEN[Math.floor(z * WIRR_RICHTUNGEN.length)];
      return { ...g, wirr: { x: r[0], y: r[1] } };
    });
    const strahlen = (zustand.strahlen || []).map((st) => {
      const getroffen = st.getroffen.slice();
      for (let k = 0; k < gegner.length; k++) {
        const g = gegner[k];
        if (g.leben <= 0 || getroffen.includes(g.id)) continue;
        if (abstandZurStrecke(g.x, g.y, st.x, st.y, st.ex, st.ey) > GEGNERTYPEN[g.typ].radius + AKTIVE[st.typ].strahl.breite * (st.blend && g.geblendet > 0 ? SYNERGIEN.blendstrahl.wert.breite : 1)) continue; // Blendstrahl (#70)
        gegner[k] = treffe(g, AKTIVE[st.typ].strahl.schaden, st.figur);
        getroffen.push(g.id);
      }
      return { ...st, rest: st.rest - 1, getroffen };
    }).filter((st) => st.rest > 0);
    return { gegner, strahlen };
  }

  // Bewegung eines Gegners unter Kontrolle (#60), in bewegeGegner statt seines Musters. Liefert den neuen Gegner oder null, wenn nichts davon wirkt.
  // gefroren: steht still und zählt herunter. zug: wird zum Punkt gezogen. flieht: läuft von der nächsten lebenden Figur weg. wirr: läuft in die Richtung des Versteckspiels.
  function kontrolliert(raum, g, spieler) {
    const typ = GEGNERTYPEN[g.typ], blinken = Math.max(0, g.blinken - 1);
    const gehe = (dx, dy) => { const px = schiebe(raum, g.x, g.y, typ.radius, dx, 0); return schiebe(raum, px.x, px.y, typ.radius, 0, dy); };
    if (g.gefroren > 0) return { ...g, gefroren: g.gefroren - 1, blinken };
    if (g.zug) {
      const dx = g.zug.x - g.x, dy = g.zug.y - g.y, l = laengeXY(dx, dy), schritt = Math.min(AKTIVE.tafelmagnet.magnet.tempo * (g.zug.wirbel ? SYNERGIEN.wirbelSchwamm.wert.tempoFaktor : 1), l);
      const p = l > 0 ? gehe((dx / l) * schritt, (dy / l) * schritt) : g;
      return { ...g, x: p.x, y: p.y, zug: g.zug.rest > 1 ? { ...g.zug, rest: g.zug.rest - 1 } : null, blinken };
    }
    if (g.flieht > 0) {
      let nah = null;
      for (const f of spieler) if (lebt(f) && (!nah || laengeXY(f.x - g.x, f.y - g.y) < laengeXY(nah.x - g.x, nah.y - g.y))) nah = f;
      const dx = nah ? g.x - nah.x : 0, dy = nah ? g.y - nah.y : 0, l = laengeXY(dx, dy);
      const t = AKTIVE.strafarbeit.flucht.tempo, p = l > 0 ? gehe((dx / l) * t, (dy / l) * t) : g;
      return { ...g, x: p.x, y: p.y, flieht: g.flieht - 1, blinken };
    }
    if (g.wirr && spieler.some((f) => lebt(f) && (f.versteck || 0) > 0)) {
      const t = AKTIVE.versteckspiel.versteck.wirrTempo, p = gehe(g.wirr.x * t, g.wirr.y * t);
      return { ...g, x: p.x, y: p.y, blinken };
    }
    return null;
  }

  // Klassensprecher (#69): Verbündete Gegner (Feld "team" = Restticks, "teamFigur" = Nummer der Figur) laufen zum nächsten Gegner (nie der Endgegner) und treffen ihn
  // alle takt Ticks, statt die Figur anzugreifen. `fremde`: die Gegner, die die Gegnerbewegung gerade neu berechnet hat (ohne Verbündete); `alle`: die Liste davor.
  // Gibt es keinen Gegner mehr zum Bekämpfen, kehrt der Verbündete zurück (team 0). `still`: Ankunfts-Ruhe oder Stoppuhr, die Verbündeten stehen. Liefert die Gegner in der alten Reihenfolge.
  function teamSchritt(raum, alle, fremde, spieler, tick, still) {
    const D = AKTIVE.klassensprecher;
    let gegner = fremde.slice();
    const ergebnis = {};
    for (const f of alle) {
      if (!(f.team > 0)) continue;
      const ziele = gegner.filter((g) => g.leben > 0 && !GEGNERTYPEN[g.typ].endgegner);
      let nah = null;
      for (const g of ziele) if (!nah || laengeXY(g.x - f.x, g.y - f.y) < laengeXY(nah.x - f.x, nah.y - f.y)) nah = g;
      if (still || f.leben <= 0) { ergebnis[f.id] = { ...f, blinken: Math.max(0, f.blinken - 1) }; continue; }
      const typ = GEGNERTYPEN[f.typ];
      const rest = f.team - 1;
      let neu = { ...f, team: nah ? rest : 0, blinken: Math.max(0, f.blinken - 1) };
      if (rest === 0) delete neu.teamFigur; // abgelaufen: wieder ein Gegner (team ist 0)
      if (nah) {
        const pos = verfolger(raum, f, typ, [{ x: nah.x, y: nah.y, radius: typ.radius, herzen: 1 }]);
        neu = { ...neu, x: pos.x, y: pos.y };
        if (laengeXY(nah.x - pos.x, nah.y - pos.y) <= typ.radius + GEGNERTYPEN[nah.typ].radius + 0.1 && tick % D.takt === 0) {
          gegner = gegner.map((g) => (g === nah ? treffe(g, D.schaden, f.teamFigur) : g));
        }
      } else if (spieler.some(lebt)) { // niemand mehr zu bekämpfen: zurück zur Figur
        neu = { ...neu, team: 0 };
      }
      ergebnis[f.id] = neu;
    }
    const neuePlaetze = {};
    for (const g of gegner) neuePlaetze[g.id] = g;
    const reihenfolge = alle.map((g) => ergebnis[g.id] || neuePlaetze[g.id]).filter(Boolean);
    return reihenfolge.concat(gegner.filter((g) => !alle.some((a) => a.id === g.id))); // neu gerufene Helfer kommen hinten dran
  }

  // Kreidestaub (#61): Ein Schuss eines Gegners (nicht des Endgegners), der in einer Wolke steht, geht daneben (er entsteht gar nicht erst).
  function staubFilter(neue, gegner, zonen) {
    const staub = zonen.filter((z) => AKTIVE[z.typ].zone.verfehlt);
    if (staub.length === 0 || neue.length === 0) return neue;
    return neue.filter((sch) => {
      let nah = null;
      for (const g of gegner) if (g.leben > 0 && (!nah || laengeXY(g.x - sch.x, g.y - sch.y) < laengeXY(nah.x - sch.x, nah.y - sch.y))) nah = g;
      return !(nah && !GEGNERTYPEN[nah.typ].endgegner && staub.some((z) => laengeXY(nah.x - z.x, nah.y - z.y) <= AKTIVE[z.typ].zone.radius));
    });
  }

  // Schleichweg (#59): eine zufällige freie Kachelmitte im Raum (nicht fest, keine Tür, kein Gegner und keine andere Figur nah), gewählt mit dem Zufallsstand `stand`;
  // null, wenn keine frei ist.
  function freierPlatz(raum, s, nr, gegner, spieler, stand) {
    const orte = [];
    for (let j = 0; j < raum.kacheln.length; j++) {
      for (let i = 0; i < raum.kacheln[j].length; i++) {
        const c = raum.kacheln[j][i], x = i + 0.5, y = j + 0.5;
        if (c === "T" || c === "X" || c === "t" || c === "W" || c === "P" || stoesstAn(raum, x, y, s.radius)) continue;
        if (gegner.some((g) => g.leben > 0 && laengeXY(g.x - x, g.y - y) < GEGNERTYPEN[g.typ].radius + s.radius + 0.5)) continue;
        if (spieler.some((f, k) => k !== nr && lebt(f) && laengeXY(f.x - x, f.y - y) < f.radius + s.radius + 0.3)) continue;
        orte.push({ x, y });
      }
    }
    return orte.length === 0 ? null : orte[Math.floor(zufallszahl(stand).wert * orte.length)];
  }

  // Raum geschafft: Jede lebende Figur mit aktivem Gegenstand lädt +1 (höchstens bis zur Ladung des Gegenstands).
  function laden(s) {
    const d = AKTIVE[s.aktiv];
    const raumEnde = (s.extra || 0) > 0 ? { ...s, extra: 0 } : s; // #59: die Extraaufgabe gilt bis Raumende
    return d && !d.schwarm && lebt(s) ? { ...raumEnde, ladung: Math.min(d.ladung, (s.ladung || 0) + 1) } : raumEnde;
  }

  // Schritt 1 im Tick: Pause. Esc (pause: true von irgendeinem Spieler) schaltet zwischen
  // "spiel" und "pause" um. Gibt einen Zustand zurück, wenn der Tick hier endet, sonst null.
  // In der Pause ändert sich sonst nichts, auch nicht tick.
  function pausenSchritt(zustand, eingaben) {
    if (zustand.spieler.length > 1 && zustand.phase === "pause") return { ...zustand, phase: "spiel" }; // im Koop kommt niemand in die Pause; ein Rest davon endet sofort
    const esc = zustand.spieler.length === 1 && (eingaben || []).some((e) => e && e.pause); // im Koop (zwei Figuren) gibt es keine Pause
    if (esc) return { ...zustand, phase: zustand.phase === "spiel" ? "pause" : "spiel" };
    if (zustand.phase === "pause") return { ...zustand };
    return null;
  }

  // Nahkampf für eine Figur (nach der Bewegung): Abklingzeit herunterzählen, laufenden Schlag
  // fortschreiben (folgt der Figur, Richtung bleibt) und bei Eingabe einen neuen auslösen.
  function schlage(s, e) {
    e = e || {};
    let abklingzeit = Math.max(0, (s.abklingzeitSchlag || 0) - 1);
    const rueckstossRest = Math.max(0, (s.rueckstossRest || 0) - 1);
    let schlag = null;
    if (s.schlag && s.schlag.ticksRest > 1) {
      const { rx, ry, ticksRest } = s.schlag;
      schlag = { x: s.x + rx * SCHLAG_ABSTAND, y: s.y + ry * SCHLAG_ABSTAND, radius: SCHLAG_RADIUS, ticksRest: ticksRest - 1, rx, ry, getroffen: s.schlag.getroffen, rueckstoss: s.schlag.rueckstoss };
    }
    if (e.schlagen && e.ziel && abklingzeit === 0) {
      const dx = e.ziel.x - s.x;
      const dy = e.ziel.y - s.y;
      const laenge = laengeXY(dx, dy);
      if (laenge > 0) {
        const rx = dx / laenge;
        const ry = dy / laenge;
        schlag = { x: s.x + rx * SCHLAG_ABSTAND, y: s.y + ry * SCHLAG_ABSTAND, radius: SCHLAG_RADIUS, ticksRest: SCHLAG_DAUER, rx, ry, getroffen: [], rueckstoss: rueckstossRest === 0 }; // rueckstoss: dieser Schlag stößt zurück
        abklingzeit = SCHLAG_ABKLINGZEIT;
      }
    }
    return { ...s, abklingzeitSchlag: abklingzeit, rueckstossRest, schlag };
  }

  // Serien (#64): Schadensbonus aus Sternchenheft (nur beim Wurf) und Metronom (Wurf und Schlag) nach den Zählern der Figur.
  function serienPlus(s, wurf) {
    const st = SERIEN.sternchen, me = SERIEN.metronom;
    return (wurf && s.sternchen > 0 ? Math.min(st.max, Math.floor((s.sternZ || 0) / st.je) * st.plus) : 0)
         + (s.metronom > 0 ? Math.min(me.max, Math.floor((s.metroZ || 0) / me.je) * me.plus) : 0);
  }

  // Schritt 8c im Tick (#64): Zähler der Serien-Gegenstände. `alt`: Figuren vor dem Tick, `neu`: danach, `gegnerAlt`/`gegnerNeu`: Gegner vor und nach den Treffern
  // (ein Treffer der Figur: Leben gesunken, "letzter" ist sie), `besiegte`: in diesem Tick gefallen, `geraeumt`: der letzte Gegner des Raums ist gefallen.
  // Ein eigener Treffer (über nimmTreffer gezählt, Feld trefferZahl; auch der vom Schutzumschlag abgefangene) setzt Sternchenheft und Metronom auf 0
  // und merkt sich im Raum "raumTreffer". Siegerpose und Fleißkärtchen belohnen danach.
  function serienWeiter(alt, neu, gegnerAlt, gegnerNeu, besiegte, geraeumt) {
    return neu.map((s, nr) => {
      if (!lebt(s)) return s;
      const getroffen = !!alt[nr] && (s.trefferZahl || 0) > (alt[nr].trefferZahl || 0);
      const kills = besiegte.filter((g) => g.letzter === nr).length;
      const treffer = !(s.sternchen > 0) ? 0 : gegnerNeu.filter((g) => g.letzter === nr && gegnerAlt.some((a) => a.id === g.id && a.leben > g.leben)).length;
      let n = s;
      if (s.sternchen > 0) n = { ...n, sternZ: getroffen ? 0 : (s.sternZ || 0) + treffer };
      if (s.metronom > 0) n = { ...n, metroZ: getroffen ? 0 : (s.metroZ || 0) + kills };
      if (getroffen && !s.raumTreffer) n = { ...n, raumTreffer: 1 };
      if (s.siegerpose > 0 && kills > 0) n = { ...n, unverwundbar: Math.max(n.unverwundbar, SERIEN.siegerpose.dauer) };
      if (s.fleiss > 0 && geraeumt && !n.raumTreffer) n = { ...n, muenzen: (n.muenzen || 0) + SERIEN.fleiss.muenzen };
      return n;
    });
  }

  // Schadensbonus der Figur: im Rausch schadenPlus, sonst 0.
  function rauschPlus(s, wurf) {
    return Math.min(SERIEN.deckel, (s.rausch > 0 ? RAUSCH.schadenPlus : 0) + serienPlus(s, wurf)) + (s.extra || 0); // #59: dazu der Mehrschaden der Extraaufgabe (bis Raumende)
  }

  // Schritt 8b im Tick (#36): Serie und Rausch der Figuren fortschreiben. `alt` sind die Figuren vor dem Tick, `neu` danach (mit Treffern),
  // `besiegte` die in diesem Tick besiegten Gegner; wer sie zuletzt getroffen hat (Feld "letzter"), bekommt sie in seine Serie.
  // Ein Treffer ist ein Anstieg von "trefferZahl" (zählt nimmTreffer; ein Heilen im selben Tick verdeckt ihn nicht). Nicht mehr der Anstieg von "unverwundbar":
  // den setzen auch Gong (#59), Gleitsocken (#62), Siegerpose (#64) und Zettelpost (#69), ohne dass die Figur getroffen wurde.
  // Reihenfolge: Rausch zählt herunter, Besiegte zählen in die Serie (bei `serie` Stück beginnt der Rausch), der Treffer setzt die Serie auf 0.
  // Liefert { spieler, begonnen } (begonnen: eine Figur hat in diesem Tick einen neuen Rausch bekommen).
  function rauschWeiter(alt, neu, besiegte) {
    let begonnen = false;
    const spieler = neu.map((s, nr) => {
      if (!lebt(s)) return s;
      let serie = (s.serie || 0) + besiegte.filter((g) => g.letzter === nr).length;
      let rausch = Math.max(0, (s.rausch || 0) - 1);
      if (serie >= RAUSCH.serie) {
        serie = 0;
        rausch = RAUSCH.dauer;
        begonnen = true;
      }
      if (alt[nr] && (s.trefferZahl || 0) > (alt[nr].trefferZahl || 0)) {
        serie = 0;
        if (RAUSCH.endetBeiTreffer) rausch = 0;
      }
      return { ...s, serie, rausch };
    });
    return { spieler, begonnen };
  }

  // Wurf: Abklingzeit herunterzählen; ist der Spieler bereit und zielt er, entsteht ein Geschoss.
  // Begleiter (#63): Kreise der Helfer einer Figur: [{ art, x, y, radius }]. Der Banknachbar und das Maskottchen stehen dort, wo die Figur vor `verzoegerung` Ticks war
  // (ohne Puffer bei der Figur selbst); der Radiergummi liegt auf dem Kreis um die Figur (Winkel aus der Tabelle, Eintrag kreisNr = tick % umlauf).
  function begleiterPunkte(s) {
    if (!(s.banknachbar > 0 || s.maskottchen > 0 || s.radierkreis > 0) || !lebt(s)) return [];
    const aus = [], alt = s.puffer || [];
    const puffer = alt.length > 0 && laengeXY(s.x - alt[alt.length - 1].x, s.y - alt[alt.length - 1].y) > BEGLEITER.sprung ? [] : alt; // gerade in einen anderen Raum gesprungen: der alte Puffer gilt nicht mehr
    const hinten = (v) => puffer[Math.max(0, puffer.length - 1 - v)] || s;
    if (s.banknachbar > 0) aus.push({ art: "banknachbar", x: hinten(BEGLEITER.banknachbar.verzoegerung).x, y: hinten(BEGLEITER.banknachbar.verzoegerung).y, radius: BEGLEITER.banknachbar.radius });
    if (s.maskottchen > 0) aus.push({ art: "klassenmaskottchen", x: hinten(BEGLEITER.klassenmaskottchen.verzoegerung).x, y: hinten(BEGLEITER.klassenmaskottchen.verzoegerung).y, radius: BEGLEITER.klassenmaskottchen.radius });
    if (s.radierkreis > 0) {
      const K = BEGLEITER.radiergummikreis, n = (s.kreisNr || 0) % K.umlauf;
      aus.push({ art: "radiergummikreis", x: s.x + (K.abstand * K.kos[n]) / 1000, y: s.y + (K.abstand * K.sin[n]) / 1000, radius: K.radius });
    }
    return aus;
  }

  // Doppelter Umschlag (#67): zählt die Ladezeit des Umschlags herunter; bei 0 fängt er wieder einen Treffer ab (Feld umschlagLaedt kommt nur bei dieser Synergie vor).
  function umschlagLadeSchritt(s) {
    if (!(s.umschlagLaedt > 0)) return s;
    return s.umschlagLaedt <= 1 ? { ...s, umschlagLaedt: 0, umschlagWeg: false } : { ...s, umschlagLaedt: s.umschlagLaedt - 1 };
  }

  // Schritt 2b im Tick: Puffer der Positionen und Stand des Radiergummis (nur bei Figuren mit Begleitern; alle anderen bleiben unverändert).
  function begleiterSchritt(s, tick) {
    if (!lebt(s)) return s;
    if (s.radierkreis > 0) s = { ...s, kreisNr: tick % BEGLEITER.radiergummikreis.umlauf };
    if (!(s.banknachbar > 0 || s.maskottchen > 0)) return s;
    const alt = s.puffer || [], letzte = alt[alt.length - 1];
    const sprung = letzte && laengeXY(s.x - letzte.x, s.y - letzte.y) > BEGLEITER.sprung;
    return { ...s, puffer: (sprung ? [] : alt).concat([{ x: s.x, y: s.y }]).slice(-BEGLEITER.puffer) };
  }

  // Fängt ein Begleiter der Figur das gegnerische Geschoss (Kreis x, y, radius) ab? Liefert die Art ("klassenmaskottchen", "radiergummikreis") oder null.
  function begleiterFaengt(s, x, y, radius) {
    for (const b of begleiterPunkte(s)) if (b.art !== "banknachbar" && beruehrt({ x, y, radius }, b)) return b.art;
    return null;
  }

  // Der Radiergummi-Kreis (#63) schadet Gegnern bei Berührung (auch dem Endgegner); jeden Gegner je Figur höchstens einmal je Umlauf (Feld "radiert": Figur -> Tick des letzten Treffers).
  function kreisSchritt(tick, spieler, gegner) {
    const K = BEGLEITER.radiergummikreis;
    spieler.forEach((s, nr) => {
      for (const b of begleiterPunkte(s)) {
        if (b.art !== "radiergummikreis") continue;
        gegner = gegner.map((g) => {
          const letzter = g.radiert && g.radiert[nr];
          if (g.leben <= 0 || (letzter !== undefined && tick - letzter < K.umlauf) || !beruehrt(b, { ...g, radius: GEGNERTYPEN[g.typ].radius })) return g;
          const getroffen = treffe(g, K.schaden, nr);
          return getroffen === g ? g : { ...getroffen, radiert: { ...(g.radiert || {}), [nr]: tick } };
        });
      }
    });
    return gegner;
  }

  // Liefert den Spieler und die neuen Geschosse (am Anfang der Liste ändert sich nichts).
  // Aufgeladener Wurf (#56): Wurftaste halten lädt (Feld "lade", je Tick + 1 bis flug.max); erst beim Loslassen fliegt ein Flieger, dessen Schaden und Radius mit der Ladung wachsen.
  function werfe(s, e) {
    e = e || {};
    const abkling = Math.max(0, (s.abklingzeitWurf || 0) - 1);
    // Crash nach dem Energydrink (#59): kein Wurf; mit dem Aufgeladenen Wurf (#56) lädt in dieser Zeit auch nichts
    if ((s.crash || 0) > 0) return { spieler: { ...s, abklingzeitWurf: abkling, ...(s.lade ? { lade: 0 } : {}) }, neu: [] };
    let ladung = 0; // Ladung dieses Wurfs (nur mit dem Aufgeladenen Wurf)
    if (s.aufladen > 0) {
      const lade = s.lade || 0;
      if (e.werfen) return { spieler: { ...s, abklingzeitWurf: abkling, lade: abkling > 0 ? 0 : Math.min(SCHAETZE.aufladewurf.flug.max, lade + 1) }, neu: [] };
      if (lade === 0) return { spieler: { ...s, abklingzeitWurf: abkling }, neu: [] };
      ladung = lade;
      s = { ...s, lade: 0 };
      e = { ...e, werfen: true };
    }
    if (!e.werfen || abkling > 0 || !e.ziel) return { spieler: { ...s, abklingzeitWurf: abkling }, neu: [] };
    const dx = e.ziel.x - s.x;
    const dy = e.ziel.y - s.y;
    const laenge = laengeXY(dx, dy);
    if (laenge === 0) return { spieler: { ...s, abklingzeitWurf: abkling }, neu: [] };
    const geschoss = {
      x: s.x,
      y: s.y,
      vx: (dx / laenge) * (GESCHOSS_TEMPO + (s.wurfTempo || 0)),
      vy: (dy / laenge) * (GESCHOSS_TEMPO + (s.wurfTempo || 0)),
      radius: GESCHOSS_RADIUS,
      schaden: s.wurfSchaden + rauschPlus(s, true), // der Schaden steht beim Wurf fest (im Rausch etwas mehr)
    };
    // Werte-Items (#55): Trinkpäckchen (öfter, halber Schaden), Dicker Wälzer (langsamer, doppelter Schaden, größerer Flieger), Nahwurf (merkt sich den Start)
    let abklingNeu = s.abklingWurf ?? ABKLINGZEIT_WURF;
    if (s.trink > 0) {
      const p = SCHAETZE.trinkpaeckchen.parameter;
      geschoss.schaden = Math.max(p.min, geschoss.schaden * p.schaden);
      abklingNeu = Math.max(1, Math.round(abklingNeu * p.abkling));
    }
    if (s.waelzer > 0) {
      const p = SCHAETZE.dickerWaelzer.parameter;
      geschoss.schaden *= p.schaden;
      geschoss.radius = GESCHOSS_RADIUS * p.gross;
      geschoss.gross = p.gross;
      abklingNeu = Math.round(abklingNeu * p.abkling);
    }
    if (s.nah > 0) { geschoss.nahX = s.x; geschoss.nahY = s.y; }
    const wf = s.wurfart && SCHAETZE[s.wurfart] && SCHAETZE[s.wurfart].flug; // Flächen-Wurfarten (#57): eigene Abklingzeit
    if (wf && wf.abkling) abklingNeu = Math.max(1, Math.round(abklingNeu * wf.abkling));
    if (ladung > 0) { // Aufgeladener Wurf (#56): wirkt als Faktor auf Schaden und Radius (auch zusammen mit dem Dicken Wälzer)
      const A = SCHAETZE.aufladewurf.flug;
      geschoss.schaden = geschoss.schaden * (1 + (A.schadenPlus * ladung) / A.max);
      geschoss.radius = geschoss.radius * (1 + (A.groesse * ladung) / A.max);
    }
    const rueck = s.rueck > 0 ? { ...geschoss, vx: -geschoss.vx, vy: -geschoss.vy, rueck: true, schaden: geschoss.schaden * FAEHIGKEITEN.rueckwaertswurf.parameter.anteil[Math.min(s.rueck, FAEHIGKEITEN.rueckwaertswurf.maxStufe) - 1] } : null;
    // #39: Durchschlag (durchschlag: so viele weitere Gegner trifft er) und Abprall (prall: so oft prallt er an einer Wand ab); "getroffen" merkt sich,
    // wen er schon getroffen hat (jeden Gegner trifft ein Flieger nur einmal)
    if (s.durchschlag > 0) geschoss.durchschlag = s.durchschlag;
    if (s.abprall > 0) geschoss.prall = s.abprall;
    if (s.durchschlag > 0 || s.abprall > 0) geschoss.getroffen = [];
    // Klassenfoto (#42): zwei Würfe nebeneinander (senkrecht zur Wurfrichtung versetzt) statt einem
    const doppel = (s.doppelwurf || 0) > 0;
    const neu = doppel ? [-1, 1].map((seite) => ({ ...geschoss, x: s.x - (dy / laenge) * DOPPELWURF_ABSTAND * seite, y: s.y + (dx / laenge) * DOPPELWURF_ABSTAND * seite })) : [geschoss];
    // Schätze (#43): Navi lenkt, Textmarker markiert, Kaugummi klebt (je ein Merkmal am Flieger), der Dreifachlocher fächert jeden Wurf auf drei Flieger auf
    // (die äußeren weichen um 0,2 ab, jeder macht ein Drittel des Schadens: der Gesamtschaden bleibt, nur die Streuung ändert sich)
    const merkmale = { ...(s.welle > 0 ? { welle: 0 } : {}), ...(s.lenkt > 0 ? { lenkt: true } : {}), ...(s.spur > 0 ? { spur: true } : {}), ...(s.klebt > 0 ? { klebt: true } : {}), ...(s.kabel > 0 ? { kabel: true } : {}), ...(s.klecks > 0 ? { klecks: true } : {}), ...(aktiveSynergien(s).length > 0 ? { syn: aktiveSynergien(s) } : {}) };
    const faecher = (g) => [[1, -1], [1, 0], [1, 1]].map(([c, r]) => (r === 0 ? { ...g, ...merkmale, schaden: g.schaden / 3 }
      : { ...g, ...merkmale, schaden: g.schaden / 3, vx: g.vx * FAECHER_WINKEL.c - r * g.vy * FAECHER_WINKEL.s, vy: g.vy * FAECHER_WINKEL.c + r * g.vx * FAECHER_WINKEL.s }));
    // Reihenfolge der Wurfarten (#56): erst Doppelwurf, dann Fächer, dann die Flugbahn jedes einzelnen Fliegers (Bumerang, Kreisel, Schwebe, Fernlenkung).
    // Der Flieger nach hinten (#55) bekommt dieselbe Flugbahn: ein Bumerang nach hinten kehrt ebenso zur Figur zurück, ein Kreisel beginnt auf der Rückseite.
    const bahn = (g) => flugMerkmale(s, g);
    const fertig = (s.faecher > 0 ? neu.flatMap(faecher) : neu.map((g) => ({ ...g, ...merkmale }))).map(bahn);
    // Energydrink (#59): halbe Abklingzeit, gerechnet nach Trinkpäckchen und Wälzer (#55), mindestens 1 Tick
    const abklingEnde = (s.energie || 0) > 0 ? Math.max(1, Math.floor(abklingNeu * AKTIVE.energydrink.abklingFaktor)) : abklingNeu;
    return { spieler: { ...s, abklingzeitWurf: abklingEnde, ...(s.versteck > 0 ? { versteck: 0 } : {}) }, neu: rueck ? fertig.concat([bahn({ ...rueck, ...merkmale })]) : fertig };
  }

  // Schaden eines Fliegers am Trefferpunkt (x, y). Mit Nahwurf (#55, Feld nahX/nahY am Flieger) zählt die geflogene Strecke: Zuschlag aus der Staffel des Datensatzes
  // (ganze Zahlen), der Schaden sinkt nie unter 1; ohne Nahwurf bleibt es der Schaden beim Wurf (ohne Angabe: Standardschaden).
  function nahSchaden(g, x, y) {
    const schaden = g.schaden === undefined ? START_WURF_SCHADEN : g.schaden;
    if (g.nahX === undefined) return schaden;
    const strecke = laengeXY(x - g.nahX, y - g.nahY);
    const stufe = SCHAETZE.nahwurf.parameter.staffel.find((z) => strecke <= z.bis);
    return Math.max(1, schaden + (stufe ? stufe.plus : 0));
  }

  // Flugbahn-Merkmale eines frisch geworfenen Fliegers `g` der Figur `s` (#56): Wurfart Bumerang, Kreisel-Flieger, Schwebe-Flieger, Fernlenkung.
  // Alle Zahlen stehen in den "flug"-Feldern von SCHAETZE; der Flug selbst folgt in bahnSchritt.
  function flugMerkmale(s, g) {
    let n = g;
    const tempo = laengeXY(g.vx, g.vy);
    if (s.wurfart === "bumerang") {
      const B = SCHAETZE.bumerang.flug;
      n = { ...n, schaden: n.schaden * B.schaden, durchschlag: (n.durchschlag || 0) + B.durchschlag, getroffen: [], bumerang: { rest: B.umkehr, rueck: false, tempo, durch: (n.durchschlag || 0) + B.durchschlag } };
    }
    if (s.wurfart === "wasserbombe") { // #57: Bogen, am Ende (oder an der Wand) Flächenschaden
      const W = SCHAETZE.wasserbombe.flug;
      n = { ...n, schaden: n.schaden * W.schaden, bombe: { typ: "wasserbombe", art: "bombe", rest: W.bogen } };
    } else if (s.wurfart === "wasserspritze") { // #57: kurzer, kleiner Spritzer
      const W = SCHAETZE.wasserspritze.flug;
      n = { ...n, schaden: n.schaden * W.schaden, radius: n.radius * W.radius, frist: W.frist };
    } else if (s.wurfart === "knetmine") { // #57: fliegt kurz, bleibt liegen, löst bei Annäherung aus
      const M = SCHAETZE.knetmine.flug;
      n = { ...n, schaden: n.schaden * M.schaden, bombe: { typ: "knetmine", art: "mine", rest: M.flug, scharf: false, frist: M.frist } };
    }
    if (s.kreisel > 0 && tempo > 0) {
      const K = SCHAETZE.kreiselFlieger.flug;
      n = { ...n, kreisel: { rest: K.dauer, dx: (g.vx / tempo) * K.radius, dy: (g.vy / tempo) * K.radius } };
    }
    if (s.schwebe > 0) n = { ...n, schwebe: { rest: SCHAETZE.schwebeFlieger.flug.max } };
    if (s.fernlenkung > 0) n = { ...n, fern: true };
    return n;
  }

  // Flächenschaden (#57): alle lebenden Gegner im Radius (Kacheln, gerechnet bis zum Rand des Gegners) verlieren `schaden`; `ausser` = id eines Gegners, der ausgenommen ist.
  // Verändert die übergebene Liste `gegner` (die Kopie in bewegeGeschosse).
  function flaecheSchaden(gegner, x, y, radius, schaden, figur, ausser) {
    for (let k = 0; k < gegner.length; k++) {
      if (gegner[k].leben <= 0 || gegner[k].id === ausser) continue;
      if (laengeXY(gegner[k].x - x, gegner[k].y - y) < radius + GEGNERTYPEN[gegner[k].typ].radius) gegner[k] = treffe(gegner[k], schaden, figur);
    }
  }

  // Knalle und Blitze (#57) für die Darstellung: die alten zählen herunter, die neuen kommen mit KNALL_DAUER dazu.
  const knalleWeiter = (alt, neu) => (alt || []).filter((k) => k.rest > 1).map((k) => ({ ...k, rest: k.rest - 1 })).concat((neu || []).map((k) => ({ ...k, rest: KNALL_DAUER })));

  const dreheXY = (x, y, w, r) => ({ x: x * w.c - r * y * w.s, y: y * w.c + r * x * w.s }); // dreht (x, y) um den Winkel von w (r = 1 links herum, -1 rechts herum)

  // Bumerang (#56): hat der Flieger die Umkehr erreicht, beginnt der Rückweg; jeder Gegner kann wieder getroffen werden (ein Treffer je Weg).
  function bumerangKehrt(g) {
    return { ...g, bumerang: { ...g.bumerang, rest: 0, rueck: true }, getroffen: [], durchschlag: g.bumerang.durch, ...(hatSyn(g, "rueckbahn") ? { prall: Math.max(g.prall || 0, SYNERGIEN.rueckbahn.wert.prall) } : {}) }; // #67: Rückbahn: Rückweg prallt ab
  }

  // Schritt 4b im Tick (#56): die Bahn der Flieger mit besonderer Flugbahn für diesen Tick (Eingabe nur der eigenen Figur `g.figur`):
  //   1. Kreisel-Flieger: dreht um die Figur (feste Winkel-Tabelle KREISEL_DREH), steht für die Treffer still (Geschwindigkeit 0, die echte steht in v0).
  //   2. Schwebe-Flieger: bleibt stehen, solange die Figur die Wurftaste hält (höchstens flug.max Ticks).
  //   3. Danach fliegt er mit v0 weiter. Fernlenkung: dreht pro Tick um LENK_DREH zur gedrückten Richtung (nur Flug nach vorn).
  //   4. Bumerang: zählt bis zur Umkehr, fliegt dann der Figur entgegen und verschwindet bei ihr (ist sie nicht mehr da, verschwindet er).
  // Reihenfolge von Kreisel, Schwebe, Fernlenkung und Bumerang ist fest (das Zusammentreffen mit Fächer, Navi und Doppelwurf ist in werfe und bewegeGeschosse geregelt).
  function bahnSchritt(raum, geschosse, spieler, eingaben) {
    const aus = [];
    for (const g of geschosse) {
      if (g.von === "gegner" || !(g.bumerang || g.kreisel || g.schwebe || g.fern)) { aus.push(g); continue; }
      const f = spieler[g.figur];
      const e = (eingaben && eingaben[g.figur]) || {};
      const da = !!f && lebt(f);
      let n = g;
      let haelt = false; // steht der Flieger in diesem Tick (Kreis oder Schweben)?
      if (da && n.kreisel && n.kreisel.rest > 0) {
        const d = dreheXY(n.kreisel.dx, n.kreisel.dy, KREISEL_DREH, 1);
        if (!stoesstAn(raum, f.x + d.x, f.y + d.y, n.radius)) {
          n = { ...n, x: f.x + d.x, y: f.y + d.y, kreisel: { ...n.kreisel, rest: n.kreisel.rest - 1, dx: d.x, dy: d.y } };
          haelt = true;
        }
      }
      if (!haelt && da && n.schwebe && n.schwebe.rest > 0 && e.werfen && !(n.kreisel && n.kreisel.rest > 0)) {
        n = { ...n, schwebe: { ...n.schwebe, rest: n.schwebe.rest - 1 } };
        haelt = true;
      }
      if (haelt) {
        aus.push({ ...n, v0: n.v0 || [n.vx, n.vy], vx: 0, vy: 0 });
        continue;
      }
      if (n.v0) { // Start: der Flieger fliegt mit seiner Richtung los, Kreis und Schweben sind vorbei
        const { v0, ...ohne } = n;
        n = { ...ohne, vx: v0[0], vy: v0[1], kreisel: undefined, schwebe: undefined };
      }
      if (n.bumerang && !da) continue; // ohne Figur gibt es nichts, wohin er zurückkehrt
      if (n.fern && da && !(n.bumerang && n.bumerang.rueck)) {
        const rx = (e.rechts ? 1 : 0) - (e.links ? 1 : 0), ry = (e.unten ? 1 : 0) - (e.oben ? 1 : 0);
        const tempo = laengeXY(n.vx, n.vy), wunsch = laengeXY(rx, ry);
        if (wunsch > 0 && tempo > 0) {
          const kreuz = (n.vx * ry - n.vy * rx) / (tempo * wunsch), punkt = n.vx * rx + n.vy * ry;
          if (Math.abs(kreuz) > LENK_TOTZONE || punkt < 0) {
            const d = dreheXY(n.vx, n.vy, LENK_DREH, kreuz >= 0 ? 1 : -1);
            n = { ...n, vx: d.x, vy: d.y };
          }
        }
      }
      if (n.bumerang) {
        if (!n.bumerang.rueck) {
          n = n.bumerang.rest <= 1 ? bumerangKehrt(n) : { ...n, bumerang: { ...n.bumerang, rest: n.bumerang.rest - 1 } };
        }
        if (n.bumerang.rueck) {
          const ax = f.x - n.x, ay = f.y - n.y, abstand = laengeXY(ax, ay);
          if (abstand < n.radius + f.radius) continue; // zurück bei der Figur
          n = { ...n, vx: (ax / abstand) * n.bumerang.tempo, vy: (ay / abstand) * n.bumerang.tempo };
        }
      }
      aus.push(n);
    }
    return aus;
  }

  // Schutz und Geschoss-Abwehr (#58).
  // Alle gegnerischen Geschosse verschwinden (Pausenklingel, Notfallknopf, Alarmfolie); die der Figuren bleiben.
  const loescheGeschosse = (geschosse) => geschosse.filter((g) => g.von !== "gegner");
  const gegnerGeschoss = (g) => g.von === "gegner";
  // Wie viele Ladungen des Notfallknopfs hat die Figur in diesem Stockwerk noch? (Schule = Nummer der Schule im Run)
  function notfallVorrat(s, schule) {
    if (!(s.notfallMax > 0)) return 0;
    const v = SCHAETZE.notfallknopf.parameter.vorrat;
    return Math.max(0, v[Math.min(schule || 0, v.length - 1)] - (s.notfallBenutzt || 0));
  }
  // Schritt 1c im Tick: Taste "notfall" einer lebenden Figur mit Vorrat löscht alle gegnerischen Geschosse und verbraucht eine Ladung; gibt es keins, passiert nichts.
  // Die Anzeige (notfallZeigen) zählt herunter.
  function notfallSchritt(zustand, eingaben) {
    let geschosse = zustand.geschosse;
    let gegner = zustand.gegner;
    const spieler = zustand.spieler.map((alt, nr) => {
      const s = (alt.notfallZeigen || 0) > 0 ? { ...alt, notfallZeigen: alt.notfallZeigen - 1 } : alt;
      const e = eingaben && eingaben[nr];
      if (!e || !e.notfall || !lebt(s) || notfallVorrat(s, zustand.schule) === 0 || !geschosse.some(gegnerGeschoss)) return s;
      geschosse = loescheGeschosse(geschosse);
      const welle = aktiveSynergien(s).includes("alarmwelle"); // #67 Alarmwelle: zusätzlich Schockwelle mit der Weite der Trillerpfeife (Feld wellen zählt sie, für den Ton)
      if (welle) {
        const quelle = { x: s.x, y: s.y, schlag: { rx: 1, ry: 0 } };
        gegner = gegner.map((g) => (g.leben > 0 && synTrifft("alarmwelle", g) && laengeXY(g.x - s.x, g.y - s.y) <= AKTIVE.trillerpfeife.weite ? stosse(g, quelle) : g));
      }
      return { ...s, notfallBenutzt: (s.notfallBenutzt || 0) + 1, notfallZeigen: NOTFALL_ZEIGEN, ...(welle ? { wellen: (s.wellen || 0) + 1 } : {}) };
    });
    return { ...zustand, spieler, geschosse, gegner };
  }
  // Schritt 8c im Tick: Alarmfolie. `vorher` sind die Figuren am Tickanfang (nach den aktiven Gegenständen), `nachher` nach den Treffern. Hat eine lebende Figur mit Alarmfolie
  // und Vorrat in diesem Tick Herzen verloren (der Umschlag fängt ab: dann gilt es nicht) und gibt es gegnerische Geschosse, löst sie einmal je Raum einen Notfallknopf aus.
  // Liefert { spieler, ausgeloest } (ausgeloest: die gegnerischen Geschosse müssen verschwinden).
  function alarmSchritt(vorher, nachher, geschosse, schule) {
    let ausgeloest = false;
    const spieler = nachher.map((s, nr) => {
      if (!(s.alarm > 0) || s.alarmWeg || !lebt(s) || !vorher[nr] || s.herzen >= vorher[nr].herzen || notfallVorrat(s, schule) === 0 || !geschosse.some(gegnerGeschoss)) return s;
      ausgeloest = true;
      return { ...s, alarmWeg: true, notfallBenutzt: (s.notfallBenutzt || 0) + 1, notfallZeigen: NOTFALL_ZEIGEN };
    });
    return { spieler, ausgeloest };
  }
  // Schritt 6b im Tick: Lineal-Parade. Berührt der laufende Schlag einer Figur mit Parade ein gegnerisches Geschoss, dreht es um und gehört der Figur (schadet Gegnern wie ihr Wurf).
  function paradeSchritt(spieler, geschosse) {
    if (!spieler.some((s) => s.parade > 0 && s.schlag && lebt(s)) || !geschosse.some(gegnerGeschoss)) return geschosse;
    return geschosse.map((g) => {
      if (!gegnerGeschoss(g)) return g;
      const nr = spieler.findIndex((s) => s.parade > 0 && s.schlag && lebt(s) && beruehrt(s.schlag, g));
      if (nr < 0) return g;
      const navi = aktiveSynergien(spieler[nr]).includes("paradeNavi"); // #67 Parade-Navi: der zurückgeschlagene Flieger lenkt zum nächsten Gegner, mit Gummischleuder prallt er ab
      return { ...g, vx: -g.vx, vy: -g.vy, von: "spieler", figur: nr, schaden: spieler[nr].wurfSchaden + rauschPlus(spieler[nr]), abgelenkt: true, ...(g.kurve ? { kurve: null } : {}), ...(navi ? { lenkt: true, ...(spieler[nr].abprall > 0 ? { prall: spieler[nr].abprall } : {}) } : {}) };
    });
  }

  // Ein Treffer: der Gegner verliert Leben und blinkt.
  // In einer Schutzpause (Feld "schutz" > 0) bleibt er unverletzt (der Treffer verbraucht trotzdem das Geschoss).
  // `figur`: Nummer der treffenden Figur (merkt sich, wer zuletzt getroffen hat: wer ihn besiegt, bekommt den Rausch-Zähler, #36).
  function treffe(g, schaden, figur) {
    if (g.schutz > 0 || g.team > 0) return g; // #69: ein Verbündeter (Klassensprecher) ist unverwundbar
    if (GEGNERTYPEN[g.typ].zaehltTreffer) return g.sperre > 0 ? g : { ...g, leben: g.leben - 1, sperre: FUNKTIONATOR.kernSperre, blinken: GEGNER_BLINKEN, ...(figur === undefined ? {} : { letzter: figur }) }; // #97: der leuchtende Kern zählt Treffer
    const sichtweite = GEGNERTYPEN[g.typ].sichtweite !== undefined; // wer getroffen wird, bemerkt die Figur (#46)
    const bemerkt = sichtweite ? { aufmerksam: GEGNERTYPEN[g.typ].vergessen, ...(g.aufmerksam > 0 ? {} : { bemerktTicks: STREIFEN.bemerkt }) } : {};
    return { ...g, leben: g.leben - schaden * (g.gefroren > 0 ? g.frost || 1 : 1) * (g.doppelt > 0 ? FUNKTIONATOR.doppeltFaktor : 1), blinken: GEGNER_BLINKEN, ...bemerkt, ...(figur === undefined ? {} : { letzter: figur }) };
  }

  // Ein Treffer auf die Figur (#58): Der Schutzumschlag fängt den ersten je Raum ab (kein Schaden, aber dieselbe Unverwundbarkeit danach), sonst verliert sie schaden Herzen.
  // trefferZahl (#64): zählt jeden Treffer (auch den vom Umschlag abgefangenen); Serien und Fleißkärtchen erkennen daran einen Treffer, nicht an gesunkenen Herzen
  // (Herzen sinken auch ohne Treffer: Extraaufgabe, zerbrochenes Sparschwein).
  function nimmTreffer(s, schaden) {
    const unverwundbar = UNVERWUNDBAR_DAUER + (s.schutzPlus || 0), trefferZahl = (s.trefferZahl || 0) + 1;
    if (s.umschlag > 0 && !s.umschlagWeg) return { ...s, umschlagWeg: true, unverwundbar, trefferZahl, ...(aktiveSynergien(s).includes("doppelterUmschlag") ? { umschlagLaedt: SYNERGIEN.doppelterUmschlag.wert.laden } : {}) }; // #67: Doppelter Umschlag lädt sich wieder auf
    return { ...figurSchaden(s, schaden), unverwundbar, trefferZahl }; // #65: Schutzpunkte, Notfall-Pausenbrot, Entschuldigungsschreiben (der Umschlag fängt vorher ab und schont die Schutzpunkte)
  }

  // Eine Figur nimmt `schaden` (#65): erst gehen Schutzpunkte verloren (Federmäppchen; dann schutzBruch, siehe bruchSchritt), der Rest kostet Herzen. Bleibt nach dem Treffer
  // nur noch RETTUNG.notfallBei Herz übrig, heilt das Notfall-Pausenbrot (einmalig, wirkt vor dem Tod); wäre sie sonst ohne Herzen, steht sie mit dem Entschuldigungsschreiben
  // (einmal, nur für sie selbst) mit RETTUNG.entschuldigungHerzen Herz wieder auf. Die Unverwundbarkeit setzt der Aufrufer wie bisher.
  function figurSchaden(s, schaden) {
    let rest = schaden;
    if ((s.schutz || 0) > 0 && rest > 0) {
      const weg = Math.min(s.schutz, rest);
      s = { ...s, schutz: s.schutz - weg, schutzBruch: true };
      rest -= weg;
    }
    if (rest <= 0) return s;
    s = { ...s, herzen: Math.max(0, s.herzen - rest) };
    if (s.herzen > 0 && s.herzen <= RETTUNG.notfallBei && s.notfall > 0) return { ...s, herzen: Math.min(s.herzenMax, s.herzen + RETTUNG.notfallHeilt), notfall: 0 };
    if (s.herzen <= 0 && s.entschuldigung > 0) return { ...s, herzen: RETTUNG.entschuldigungHerzen, entschuldigung: 0 };
    return s;
  }

  // Schritt 8b im Tick (#65): Ist bei einer Figur ein Schutzpunkt kaputtgegangen, verschwinden alle gegnerischen Geschosse. Liefert { spieler, geschosse }.
  function bruchSchritt(spieler, geschosse) {
    if (!spieler.some((s) => s.schutzBruch)) return { spieler, geschosse };
    return { spieler: spieler.map((s) => { if (!s.schutzBruch) return s; const { schutzBruch, ...rest } = s; return rest; }), geschosse: geschosse.filter((g) => g.von !== "gegner") };
  }

  // Nachsitzen-Zettel (#65): Faktor auf die Leben der Gegner (nie der Endgegner), aufgerundet; nur, wenn eine lebende Figur den Zettel hat.
  const hatFluch = (spieler) => (spieler || []).some((s) => lebt(s) && s.fluch > 0);
  const fluchGegner = (gegner) => gegner.map((g) => (GEGNERTYPEN[g.typ].endgegner ? g : { ...g, leben: Math.ceil(g.leben * RETTUNG.fluchLeben), ...(g.lebenMax ? { lebenMax: Math.ceil(g.lebenMax * RETTUNG.fluchLeben) } : {}) }));

  // Eine Figur lebt, solange sie mindestens ein Herz hat.
  function lebt(spieler) {
    return spieler.herzen > 0;
  }

  // Koop (#98): Wer ausgestiegen ist (Feld raus: true, Herzen 0), zählt nicht mehr mit. dabei: die Figuren, die noch mitspielen; nach ihrer Zahl richten sich Gegner, Beute und Ware.
  // Der Platz in der Liste bleibt (Eingaben, Farben und Nummern der anderen verschieben sich nicht).
  const dabei = (spieler) => (spieler && spieler.some((s) => s.raus) ? spieler.filter((s) => !s.raus) : spieler || []);
  const alsRaus = (s) => ({ ...s, raus: true, herzen: 0, schlag: null, rolle: 0 });
  // Schritt 0 im Tick: Die Eingabe { ausgestiegen: true } nimmt eine Figur aus dem Spiel. Eine laufende Kartenwahl wartet nicht mehr auf sie. Liegen alle übrigen am Boden,
  // stehen sie auf (sonst wäre der Run verloren, nur weil jemand geht).
  function aussteigen(zustand, eingaben) {
    const geht = zustand.spieler.map((s, nr) => !s.raus && !!(eingaben && eingaben[nr] && eingaben[nr].ausgestiegen));
    if (!geht.includes(true)) return zustand;
    let spieler = zustand.spieler.map((s, nr) => (geht[nr] ? alsRaus(s) : s));
    if (zustand.phase !== "vorbei" && zustand.phase !== "sieg" && !spieler.some(lebt)) spieler = spieler.map(aufstehen);
    const text = geht.map((g, nr) => (g ? "Spieler " + (nr + 1) : null)).filter(Boolean).join(" und ") + (geht.filter(Boolean).length > 1 ? " sind" : " ist") + " nicht mehr dabei";
    const neu = { ...zustand, spieler, meldung: { text, ticksRest: MELDUNG_DAUER } };
    if (zustand.phase !== "levelup" || !zustand.gewaehlt) return neu;
    const gewaehlt = zustand.gewaehlt.map((g, nr) => g || geht[nr]), auswahl = zustand.auswahl.map((a, nr) => (geht[nr] ? null : a));
    return gewaehlt.every((g) => g) ? { ...neu, phase: "spiel", auswahl: null, wahlSpieler: null, gewaehlt: null, wahlTicks: 0 } : { ...neu, gewaehlt, auswahl };
  }

  // Berühren sich zwei Kreise? (Kreis-Kreis-Überlappung)
  function beruehrt(a, b) {
    return laengeXY(a.x - b.x, a.y - b.y) < a.radius + b.radius;
  }

  // Geschosse bewegen sich um (vx, vy); berührt eines eine feste Kachel, verschwindet es.
  // Spieler-Geschosse (ohne Feld "von" oder von: "spieler") treffen nur Gegner, Gegner-Geschosse (von: "gegner")
  // nur lebende Figuren: Ist die Figur nicht unverwundbar, verliert sie schaden Herzen und wird unverwundbar.
  // Ein Treffer verbraucht das Geschoss.
  // In Schritten von höchstens einem Radius, damit auch dünne Hindernisse nicht übersprungen werden.
  // Liefert { geschosse, gegner, spieler }. trefferFaktor (#83, Easy Mode): Faktor auf den Schaden, den die Figuren nehmen.
  function bewegeGeschosse(raum, geschosse, gegner, spieler, trefferFaktor = 1) {
    const uebrig = [];
    gegner = gegner.slice();
    spieler = (spieler || []).slice();
    const knalle = []; // Knalle und Blitze dieses Ticks (#57)
    for (const g of geschosse) {
      const schritte = Math.max(1, Math.ceil(Math.max(Math.abs(g.vx), Math.abs(g.vy)) / g.radius) + (g.kurve ? 1 : 0)); // auf einer Kurve ist der Weg etwas länger als vx, vy
      let x = g.x;
      let y = g.y;
      let vx = g.vx; // ändert sich nur bei einem Ball (Feld "prall": so oft prallt er noch von einer Wand ab, #33)
      let vy = g.vy;
      let prall = g.prall;
      let durch = g.durchschlag || 0; // #39: so viele weitere Gegner trifft das Geschoss noch
      let getroffen = g.getroffen; // #39: Gegner, die dieses Geschoss schon getroffen hat
      let bumerang = g.bumerang; // #56: Bumerang-Zustand (rest, rueck, tempo, durch)
      let bombe = g.bombe; // #57: Wasserbombe / Knetmine (typ, art, rest, scharf, frist)
      let frist = g.frist; // #57: Wasserspritze: Ticks, die der Spritzer noch lebt
      let knall = false; // #57: löst in diesem Tick am Ort (x, y) aus
      let welle = g.welle; // #97: Grafikrechner: Ticks auf der Sinuswelle
      if (g.lenkt && g.von !== "gegner" && !(bumerang && bumerang.rueck) && (vx !== 0 || vy !== 0)) ({ vx, vy } = lenke(g, vx, vy, gegner)); // #43: Navi-Flieger (auf dem Rückweg des Bumerangs nicht)
      let weg = false;
      let kurve = g.kurve; // #117: Ziffern des Funktionators und Noten fliegen auf einem Graphen (Ursprung x, y; Richtung c, s; Stelle u; Tempo je Tick)
      if (kurve) {
        const u = kurve.u + kurve.tempo, v = funktionWert(kurve.f, u);
        vx = kurve.x + u * kurve.c - v * kurve.s - x;
        vy = kurve.y + u * kurve.s + v * kurve.c - y;
        kurve = { ...kurve, u }; // gespeichert bleiben vx, vy die gerade Richtung (Parade)
      }
      // Grafikrechner (#97): quer zur Flugrichtung um WELLE.amplitude · (sin(frequenz · (t + 1)) − sin(frequenz · t)) versetzt (eigener Sinus des Kerns). Die Richtung
      // (vx, vy) bleibt, darum passen Zielsuche, Bumerang, Abprall und Durchschlag dazu; ein ruhender Flieger (Kreisel, Schwebe) wellt nicht, Wasserbombe und Knetmine nie
      // (ihr Bogen und ihr Liegenbleiben schließen die Welle aus).
      let wx = 0, wy = 0;
      // Mit Zielsuche (Navi) ruht die Welle, solange ein Ziel in Lenkweite ist: dann fliegt er gerade darauf zu (sonst schwänge er am Ziel vorbei).
      const zielt = g.lenkt && gegner.some((e) => e.leben > 0 && laengeXY(e.x - g.x, e.y - g.y) < LENK_WEITE && !(getroffen && getroffen.includes(e.id)));
      if (welle !== undefined && g.von !== "gegner" && !bombe && !zielt && (vx !== 0 || vy !== 0)) {
        const l = laengeXY(vx, vy), d = WELLE.amplitude * (sinus(WELLE.frequenz * (welle + 1)) - sinus(WELLE.frequenz * welle));
        wx = (-vy / l) * d;
        wy = (vx / l) * d;
        welle += 1;
      }
      const schritteW = wx === 0 && wy === 0 ? schritte : Math.max(1, Math.ceil(Math.max(Math.abs(vx + wx), Math.abs(vy + wy)) / g.radius));
      for (let n = 0; n < schritteW && !weg; n++) {
        const xAlt = x, yAlt = y; // die Stelle vor diesem Schritt
        x += (vx + wx) / schritteW;
        y += (vy + wy) / schritteW;
        weg = stoesstAn(raum, x, y, g.radius, g.von !== "gegner"); // #62: eigene Flieger fliegen über ein gekipptes Pult
        if (weg && prall > 0) { // Abprall: zurück auf die Stelle davor; die Richtung dreht sich in der Achse, in der er anstößt (in der Ecke in beiden)
          const ueber = g.von !== "gegner", inX = stoesstAn(raum, x, yAlt, g.radius, ueber), inY = stoesstAn(raum, xAlt, y, g.radius, ueber); // #62: Pult wie oben
          if (inX || !inY) vx = -vx;
          if (inY || !inX) vy = -vy;
          x = xAlt;
          y = yAlt;
          prall -= 1;
          weg = false;
          if (hatSyn(g, "billard")) durch += 1; // #44
          if (hatSyn(g, "echoNavi")) ({ vx, vy } = lenke({ ...g, x, y, getroffen }, vx, vy, gegner, true)); // #44
        } else if (weg && bombe && g.von !== "gegner") { // #57: die Wand lässt die Wasserbombe platzen; die Knetmine bleibt vor der Wand liegen
          x = xAlt;
          y = yAlt;
          if (bombe.art === "bombe") knall = true;
          else { bombe = { ...bombe, rest: 0, scharf: true }; vx = 0; vy = 0; weg = false; }
        } else if (weg && bumerang && !bumerang.rueck) { // #56: eine Wand kehrt den Bumerang um (statt ihn zu verbrauchen)
          const kehrt = bumerangKehrt({ ...g, bumerang });
          bumerang = kehrt.bumerang;
          getroffen = kehrt.getroffen;
          durch = kehrt.durchschlag;
          prall = kehrt.prall === undefined ? prall : kehrt.prall; // #67: Rückbahn
          vx = -vx;
          vy = -vy;
          x = xAlt;
          y = yAlt;
          weg = false;
        }
        if (g.von === "gegner") {
          for (let k = 0; k < spieler.length && !weg; k++) { // Begleiter (#63): Maskottchen und Radiergummi fangen das Geschoss ab (das Maskottchen verliert einen Treffer)
            const fang = begleiterFaengt(spieler[k], x, y, g.radius);
            if (fang) { weg = true; if (fang === "klassenmaskottchen") spieler[k] = { ...spieler[k], maskottchen: spieler[k].maskottchen - 1 }; }
          }
          for (let k = 0; k < spieler.length && !weg; k++) {
            if (!lebt(spieler[k]) || spieler[k].rolle > 0 || !beruehrt({ x, y, radius: g.radius }, spieler[k])) continue; // wer rollt (#53), wird nicht getroffen: das Geschoss fliegt durch
            // wie bei Berührung: wirkt nur, wenn die Unverwundbarkeit nach diesem Tick abgelaufen wäre
            if (spieler[k].unverwundbar <= 1) {
              spieler[k] = nimmTreffer(spieler[k], g.schaden * trefferFaktor);
            }
            weg = true;
          }
          continue;
        }
        for (let k = 0; k < gegner.length && !weg && !bombe; k++) { // eine Wasserbombe und eine Knetmine treffen nicht im Flug (#57)
          const typ = GEGNERTYPEN[gegner[k].typ];
          // Treffer nur, wenn das Geschoss sich auf den Gegner zubewegt (Skalarprodukt > 0), nicht von ihm weg
          const darauf = (gegner[k].x - x) * vx + (gegner[k].y - y) * vy > 0; // Verbündete (Klassensprecher, #69) halten eigene Flieger nicht auf: sie fliegen durch
          if (darauf && gegner[k].leben > 0 && !(gegner[k].team > 0) && !(getroffen && getroffen.includes(gegner[k].id)) && laengeXY(x - gegner[k].x, y - gegner[k].y) < g.radius + typ.radius) {
            gegner[k] = treffe(gegner[k], nahSchaden(g, x, y), g.figur); // ohne Angabe: Standardschaden
            if (hatSyn(g, "wirbelSchwamm") && gegner[k].zug && gegner[k].zug.wirbel) { // Wirbel-Schwamm (#70): alle Gestauten in der Nähe nehmen mit
              const W = SYNERGIEN.wirbelSchwamm.wert, mitte = gegner[k];
              for (let m = 0; m < gegner.length; m++) if (m !== k && gegner[m].leben > 0 && gegner[m].zug && laengeXY(gegner[m].x - mitte.x, gegner[m].y - mitte.y) <= W.radius) gegner[m] = treffe(gegner[m], nahSchaden(g, x, y) * W.anteil, g.figur);
            }
            if (g.spur) gegner[k] = { ...gegner[k], markiert: hatSyn(g, "farbfaecher") ? MARKIERT_DAUER * 2 : MARKIERT_DAUER }; // #43: Textmarker
            if (g.klebt) gegner[k] = { ...gegner[k], klebt: KLEBT_DAUER }; // #43: Kaugummi
            if (g.brennt) gegner[k] = { ...gegner[k], brennt: g.brennt }; // #61: Bunsenbrenner (neu entzündet, nicht gestapelt)
            if (g.kabel || g.klecks) { // #57: Kabelsalat (Blitz zum nächsten Gegner) und Klecks-Flieger (Fläche um den Treffer)
              const treffer = nahSchaden(g, x, y), ich = gegner[k];
              if (g.klecks) {
                const Kl = SCHAETZE.klecksFlieger.flug;
                flaecheSchaden(gegner, ich.x, ich.y, Kl.radius, treffer * Kl.schaden, g.figur, ich.id);
                knalle.push({ art: "klecks", x: ich.x, y: ich.y, radius: Kl.radius });
                if (hatSyn(g, "farbenfleck")) { // #67: Farbenfleck: alle Gegner im Umkreis werden wie vom Textmarker markiert
                  const R = SYNERGIEN.farbenfleck.wert.radius;
                  for (let m = 0; m < gegner.length; m++) if (gegner[m].leben > 0 && synTrifft("farbenfleck", gegner[m]) && laengeXY(gegner[m].x - ich.x, gegner[m].y - ich.y) < R + GEGNERTYPEN[gegner[m].typ].radius) gegner[m] = { ...gegner[m], markiert: MARKIERT_DAUER };
                  knalle.push({ art: "farbfleck", x: ich.x, y: ich.y, radius: R });
                }
              }
              if (g.kabel) {
                const Ka = SCHAETZE.kabelsalat.flug;
                let ziel = -1, best = Infinity;
                for (let m = 0; m < gegner.length; m++) {
                  if (m === k || gegner[m].leben <= 0 || (getroffen && getroffen.includes(gegner[m].id))) continue;
                  const abst = laengeXY(gegner[m].x - ich.x, gegner[m].y - ich.y);
                  if (abst < best && abst <= Ka.weite) { best = abst; ziel = m; }
                }
                if (ziel >= 0) {
                  gegner[ziel] = treffe(gegner[ziel], treffer * Ka.schaden, g.figur);
                  knalle.push({ art: "blitz", x: ich.x, y: ich.y, x2: gegner[ziel].x, y2: gegner[ziel].y });
                }
              }
            }
            if (getroffen) getroffen = getroffen.concat([gegner[k].id]);
            if (durch > 0) { durch -= 1; if (hatSyn(g, "schlaueKreide")) ({ vx, vy } = lenke({ ...g, x, y, getroffen }, vx, vy, gegner, true)); } // Durchschlag (#39): fliegt weiter, trifft nur diesen Gegner nicht noch einmal; Schlaue Kreide (#44): neues Ziel
            else weg = true;
          }
        }
      }
      if (g.von !== "gegner" && !weg) { // #57: Wasserspritze (Lebensdauer), Wasserbombe (Bogen) und Knetmine (Flug, Auslöser, Frist)
        if (frist !== undefined) { frist -= 1; if (frist <= 0) weg = true; }
        if (bombe && bombe.art === "bombe" && (vx !== 0 || vy !== 0)) { bombe = { ...bombe, rest: bombe.rest - 1 }; if (bombe.rest <= 0) knall = true; }
        if (bombe && bombe.art === "mine") {
          if (!bombe.scharf) {
            bombe = bombe.rest <= 1 ? { ...bombe, rest: 0, scharf: true } : { ...bombe, rest: bombe.rest - 1 };
            if (bombe.scharf) { vx = 0; vy = 0; }
          } else {
            bombe = { ...bombe, frist: bombe.frist - 1 };
            if (bombe.frist <= 0) weg = true;
            else if (gegner.some((e) => e.leben > 0 && laengeXY(e.x - x, e.y - y) < SCHAETZE.knetmine.flug.ausloeser + GEGNERTYPEN[e.typ].radius)) knall = true;
          }
        }
      }
      if (knall) {
        const F = SCHAETZE[bombe.typ].flug;
        flaecheSchaden(gegner, x, y, F.radius, g.schaden, g.figur);
        knalle.push({ art: "knall", x, y, radius: F.radius });
        weg = true;
      }
      if (!weg) uebrig.push({ ...g, x, y, ...(kurve ? { kurve } : {}), ...(frist === undefined ? {} : { frist }), ...(bombe ? { bombe } : {}), ...(prall === undefined && !g.lenkt && !bumerang && !bombe ? {} : { vx, vy, ...(prall === undefined ? {} : { prall }) }), ...(getroffen === undefined ? {} : { durchschlag: durch, getroffen }), ...(bumerang ? { bumerang } : {}), ...(welle === undefined ? {} : { welle }) });
    }
    return { geschosse: uebrig, gegner, spieler, knalle };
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

  // Rückstoß (#38): der Gegner bekommt den Stoß (Richtung von der Figur weg) und, wenn RUECKSTOSS.unterbricht, einen zurückgesetzten Anlauf.
  function stosse(g, figur) {
    if (GEGNERTYPEN[g.typ].statisch || GEGNERTYPEN[g.typ].wurzelt || g.liegt > 0) return g; // die Turmuhr (#76) bewegt sich nie, ein Schimmelpilz (#113) auch nicht
    const dx = g.x - figur.x;
    const dy = g.y - figur.y;
    const laenge = laengeXY(dx, dy);
    const ux = laenge > 0 ? dx / laenge : figur.schlag.rx;
    const uy = laenge > 0 ? dy / laenge : figur.schlag.ry;
    let neu = { ...g, rueckstoss: { ux, uy, rest: RUECKSTOSS.ticks } };
    const anlauf = ["zielen", "stuermen", "wackeln", "rollen", "strahl"].includes(g.phase);
    if (RUECKSTOSS.unterbricht && anlauf) neu = { ...neu, phase: "warten", phaseTicks: 0, zone: null, rollTicks: 0, huepfer: 0, sturmNr: 0 };
    return neu;
  }

  // Klebewand (#44): Stößt der Rückstoß an eine Wand (er kommt höchstens halb so weit wie vorgesehen), bleibt der Gegner KLEBT_WAND_DAUER Ticks haften ("haftet", steht still).
  // Liefert den neuen Gegner, wenn der Stoß hier endet (an der Wand oder zu Ende), sonst null (der Stoß läuft normal weiter).
  function wandKleben(g, px, py, weg, rest) {
    const blockiert = weg > 0 && laengeXY(px.x - g.x, py.y - g.y) < weg * 0.5;
    if (!blockiert && rest > 0) return null;
    const { wandkleber, ...ohne } = g;
    return { ...ohne, x: py.x, y: py.y, blinken: Math.max(0, g.blinken - 1), rueckstoss: null, ...(blockiert ? { haftet: KLEBT_WAND_DAUER } : {}) };
  }

  // Ein Tick Rückstoß für einen Gegner: Weg dieses Ticks (Summe über alle Ticks = weite, linear abnehmend), Achse für Achse mit Wandprüfung.
  function schiebeStoss(raum, g, typ) {
    const n = RUECKSTOSS.ticks;
    const weg = (RUECKSTOSS.weite * 2 * g.rueckstoss.rest) / (n * (n + 1));
    const px = schiebe(raum, g.x, g.y, typ.radius, g.rueckstoss.ux * weg, 0);
    const py = schiebe(raum, px.x, px.y, typ.radius, 0, g.rueckstoss.uy * weg);
    const rest = g.rueckstoss.rest - 1;
    const kleb = g.wandkleber ? wandKleben(g, px, py, weg, rest) : null; // #44
    if (kleb) return kleb;
    return { ...g, x: py.x, y: py.y, blinken: Math.max(0, g.blinken - 1), rueckstoss: rest > 0 ? { ...g.rueckstoss, rest } : null };
  }

  // Schritt 6 im Tick: Der Trefferbereich jedes Schlags trifft jeden Gegner höchstens einmal
  // (die getroffenen ids stehen im Schlag) und nur, wenn keine Wand dazwischen liegt.
  // Liefert { spieler, gegner }.
  function schlagTrifft(raum, spieler, gegner) {
    gegner = gegner.slice();
    const neueSpieler = [];
    for (const [nr, s] of spieler.entries()) {
      if (!s.schlag) {
        neueSpieler.push(s);
        continue;
      }
      const getroffen = s.schlag.getroffen.slice();
      let rueckstossRest = s.rueckstossRest || 0;
      for (let k = 0; k < gegner.length; k++) {
        const g = gegner[k];
        if (getroffen.includes(g.id) || g.leben <= 0) continue;
        if (!beruehrt(s.schlag, { ...g, radius: GEGNERTYPEN[g.typ].radius })) continue;
        if (!freieSicht(raum, s, g)) continue; // Wand oder Tisch dazwischen
        getroffen.push(g.id);
        gegner[k] = treffe(g, s.schlagSchaden + rauschPlus(s), nr);
        // Rückstoß: nur, wenn der Schlag ihn trägt, der Gegner wirklich getroffen wurde (keine Schutzpause) und kein Endgegner ist
        if (s.schlag.rueckstoss && gegner[k] !== g && !GEGNERTYPEN[g.typ].endgegner) {
          gegner[k] = stosse(gegner[k], s);
          if (aktiveSynergien(s).includes("klebewand")) gegner[k] = { ...gegner[k], wandkleber: true }; // #44
          rueckstossRest = RUECKSTOSS.abklingzeit;
        }
      }
      neueSpieler.push({ ...s, rueckstossRest, schlag: { ...s.schlag, getroffen } });
    }
    return { spieler: neueSpieler, gegner };
  }

  // Schritt 7b im Tick: Jeder besiegte Gegner lässt vielleicht etwas fallen (#45: meist eine Münze, siehe fallenArt und KIOSK).
  // Je besiegtem Gegner wird einmal gewürfelt (gleiche Anzahl Ziehungen -> gleicher Verlauf).
  // Liefert { gegenstaende, naechsteGegenstandId, zufall }.
  function drops(raum, besiegte, zustand) {
    let gegenstaende = zustand.gegenstaende;
    let id = zustand.naechsteGegenstandId;
    let stand = zustand.zufall;
    for (const g of besiegte) {
      const wurf = zufallszahl(stand);
      stand = wurf.stand;
      const art = istFest(raum, Math.floor(g.x), Math.floor(g.y)) ? null : fallenArt(g, wurf.wert, stand, zustand.spieler);
      if (art) gegenstaende = gegenstaende.concat([{ id: id++, ...art, x: g.x, y: g.y }]);
      if (GEGNERTYPEN[g.typ].endgegner) { // #52: Beute zusätzlich zu den Münzen (eigenes Salz, der Zufallsstand läuft nicht weiter)
        for (const b of beuteFuerAlle(raum, g, zustand.spieler, gegenstaende)) gegenstaende = gegenstaende.concat([{ id: id++, ...b }]); // #97: feste Beute (Grafikrechner)
        for (const b of endgegnerBeute(raum, g, stand, zustand.spieler, pool(zustand), gegenstaende)) gegenstaende = gegenstaende.concat([{ id: id++, ...b }]);
      }
    }
    return { gegenstaende, naechsteGegenstandId: id, zufall: stand };
  }

  // Wirkt dieser Gegenstand bei dieser Figur? Nein, wenn die maximale Stufe erreicht ist
  // oder er nur Herzen heilt und sie schon voll sind.
  // `tabelle` ist GEGENSTAENDE oder FAEHIGKEITEN.
  function wirktBei(typ, s, tabelle = GEGENSTAENDE) {
    const d = tabelle[typ];
    if (d.maxStufe !== null && (s.gesammelt[typ] || 0) >= d.maxStufe) return false;
    if (d.wirkung.herzen && !d.wirkung.herzenMax && s.herzen >= s.herzenMax && !s.herzenFest) return false; // der Nerd (#78) nimmt es mit: es wird zur Münze
    if (d.wirkung.sparschwein && (s.ausgegeben || 0) > 0) return false; // #66: wer schon Münzen ausgegeben hat, spart nicht mehr
    return true;
  }

  // Herzen gewinnen (#78, die eine Stelle dafür): `wirkung` mit herzen / herzenMax auf die Figur. Normal: Maximum steigt, Herzen höchstens bis zum Maximum.
  // Nerd (herzenFest): das Maximum bleibt, und was ein Herz bringen würde (Erhöhung oder Heilung über das Maximum) gibt 1 Münze (je Gegenstand eine). Liefert die geänderten Felder.
  function herzPlus(s, herzen, herzenMax) {
    if (s.herzenFest) return herzen > 0 && (herzenMax > 0 || s.herzen >= s.herzenMax) ? { muenzen: (s.muenzen || 0) + 1 } : herzen > 0 ? { herzen: Math.min(s.herzenMax, s.herzen + herzen) } : {};
    return { ...(herzenMax ? { herzenMax: s.herzenMax + herzenMax } : {}), ...(herzen ? { herzen: Math.min(s.herzenMax + (herzenMax || 0), s.herzen + herzen) } : {}) };
  }

  // Wendet die Wirkung an: jedes Feld der Wirkung wird auf das Spielerfeld addiert (Herzen höchstens bis herzenMax).
  function wende(typ, s, tabelle = GEGENSTAENDE) {
    const wirkung = tabelle[typ].wirkung;
    const neu = { ...s, gesammelt: { ...s.gesammelt, [typ]: (s.gesammelt[typ] || 0) + 1 } };
    const faktor = tabelle[typ].staffel ? tabelle[typ].staffel[Math.min(tabelle[typ].staffel.length - 1, s.gesammelt[typ] || 0)] : 1; // #39: Stufe k bringt wirkung * staffel[k - 1]
    for (const feld in wirkung) if (feld !== "herzen" && feld !== "herzenMax" && !(feld === "sparschwein" && s.herzenFest && wirkung.herzenMax)) neu[feld] = (s[feld] ?? 0) + wirkung[feld] * faktor; // ?? 0: auch eine ältere Figur ohne das Feld
    if (wirkung.herzen || wirkung.herzenMax) Object.assign(neu, herzPlus(s, wirkung.herzen || 0, (wirkung.herzenMax || 0) * faktor));
    return neu;
  }

  // Sparschwein (#66): Die erste ausgegebene Münze (Kauf im Kiosk) nimmt dem Sparschwein seine Herzen; mindestens 1 Herz bleibt. Merkt sich das in "ausgegeben".
  function sparschweinBricht(s) {
    s = { ...s, ausgegeben: (s.ausgegeben || 0) + 1 };
    if (!(s.sparschwein > 0)) return s;
    const max = s.herzenMax - SPARSCHWEIN_HERZEN * s.sparschwein;
    return { ...s, sparschwein: 0, herzenMax: max, herzen: Math.max(1, Math.min(s.herzen, max)) };
  }

  // Magnet (#39): Ein Gegenstand, der höchstens `magnet` Kacheln (Feld der Figur) von einer lebenden Figur entfernt ist, bei der er wirkt und zu der er
  // freie Sicht hat, rutscht pro Tick MAGNET_TEMPO Kacheln auf die nächste solche Figur zu. Liefert die neue Liste der Gegenstände.
  function magnetZiehen(raum, spieler, gegenstaende) {
    if (!spieler.some((s) => s.magnet > 0 && lebt(s))) return gegenstaende;
    const kreise = spieler.map((s) => (s.magnet > 0 && s.radierkreis > 0 && lebt(s) && aktiveSynergien(s).includes("magnetKreis") ? begleiterPunkte(s).find((b) => b.art === "radiergummikreis") || null : null)); // #67: Magnet-Kreis: der Radiergummi ist ein zweiter Mittelpunkt
    return gegenstaende.map((g) => {
      let beste = null;
      let abstand = Infinity;
      for (let nr = 0; nr < spieler.length; nr++) {
        const s = spieler[nr];
        const d = laengeXY(s.x - g.x, s.y - g.y);
        const reicht = d <= s.magnet || (kreise[nr] !== null && laengeXY(kreise[nr].x - g.x, kreise[nr].y - g.y) <= SYNERGIEN.magnetKreis.wert.radius);
        if (s.magnet > 0 && lebt(s) && reicht && d < abstand && g.preis === undefined && (g.typ === "muenze" || (GEGENSTAENDE[g.typ] && wirktBei(g.typ, s))) && freieSicht(raum, g, s)) { beste = s; abstand = d; }
      }
      if (!beste || abstand === 0) return g;
      const schritt = Math.min(MAGNET_TEMPO, abstand);
      const kreis = abstand > beste.magnet ? { kreis: true } : {}; // nur der Magnet-Kreis erreicht ihn (für den Ton, #67)
      return { ...g, x: g.x + ((beste.x - g.x) / abstand) * schritt, y: g.y + ((beste.y - g.y) / abstand) * schritt, ...kreis };
    });
  }

  // Figur ohne das Merkfeld "podest" (Koop, #90).
  const ohnePodest = ({ podest, ...s }) => s;

  // Schritt 7c im Tick: Lebende Figuren heben Gegenstände auf, die sie berühren.
  // Liefert { spieler, gegenstaende, meldung }; meldung ist die neue Meldung oder die bisherige.
  // Aktive Gegenstände (#42): wer einen aufhebt, legt den getragenen an dessen Platz ab (mit seiner Ladung, Feld "abgelegt" = Nummer der Figur, die ihn
  // erst wieder aufheben kann, wenn sie einmal von ihm weg war). Den eigenen Typ nochmal aufzuheben tut nichts. `naechsteId`: nächste freie Gegenstand-id.
  // raumNr: Nummer des Raums im Stockwerk. Koop (#90): Von den Schätzen eines Schatzraums (Feld "podest" = Nummer des Raums) bekommt jede Figur nur einen; sie merkt
  // ihn sich in "podest" { raum, typ }. Eine liegengelassene alte Wurfart gehört nicht dazu, die darf jede Figur nehmen. Wer zurücktauscht, legt den Schatz wieder als
  // Schatz des Podests hin und darf neu wählen.
  function aufheben(spieler, gegenstaende, meldung, naechsteId = 0, raumNr = 0) {
    let uebrig = gegenstaende.some((g) => g.blinkt > 0) ? gegenstaende.map((g) => (g.blinkt > 0 ? { ...g, blinkt: g.blinkt - 1 } : g)) : gegenstaende; // #45: roter Preis blinkt ab
    const ausgeloest = []; // aufgehobene seltene Fundstücke (#40), ihre Wirkung folgt in seltenWirkung
    spieler = spieler.map((s, nr) => {
      if (!lebt(s)) return s;
      for (const gegenstand of uebrig.slice()) {
        if (!beruehrt(s, { x: gegenstand.x, y: gegenstand.y, radius: GEGENSTAND_RADIUS })) continue;
        if (gegenstand.typ === "muenze") { // #45: Münze wird Münzstand der Figur, die sie berührt
          uebrig = uebrig.filter((g) => g.id !== gegenstand.id);
          s = { ...s, muenzen: (s.muenzen || 0) + gegenstand.wert * (1 + (s.muenzPlus || 0)) }; // #66: Klassenkasse
          continue;
        }
        if (AKTIVE[gegenstand.typ]) {
          if (gegenstand.abgelegt === nr || s.aktiv === gegenstand.typ) continue;
          uebrig = uebrig.filter((g) => g.id !== gegenstand.id);
          if (s.aktiv) uebrig = uebrig.concat([{ id: naechsteId++, typ: s.aktiv, x: gegenstand.x, y: gegenstand.y, ladung: s.ladung || 0, abgelegt: nr }]);
          s = { ...s, aktiv: gegenstand.typ, ladung: gegenstand.ladung || 0 };
          meldung = { text: AKTIVE[gegenstand.typ].name + ": " + AKTIVE[gegenstand.typ].beschreibung, ticksRest: MELDUNG_DAUER };
          continue;
        }
        if (SELTENE[gegenstand.typ]) { // #40: einmalig, wirkt immer; Zähler in gesammelt (für die Serien-Regel), große Einblendung
          uebrig = uebrig.filter((g) => g.id !== gegenstand.id);
          ausgeloest.push(gegenstand.typ);
          s = { ...s, gesammelt: { ...s.gesammelt, [gegenstand.typ]: (s.gesammelt[gegenstand.typ] || 0) + 1 } };
          meldung = { text: SELTENE[gegenstand.typ].name + "!", unter: SELTENE[gegenstand.typ].beschreibung, typ: gegenstand.typ, gross: true, ticksRest: SELTEN_MELDUNG_DAUER };
          continue;
        }
        if (SCHAETZE[gegenstand.typ]) { // #43: Schatz vom Podest, wirkt bis zum Ende des Runs
          if ((s.gesammelt[gegenstand.typ] || 0) > 0 || gegenstand.abgelegt === nr) continue;
          if (gegenstand.podest !== undefined && s.podest && s.podest.raum === gegenstand.podest) { // #90: wer schon einen hat, lässt die übrigen den anderen
            if (!meldung) meldung = { text: "Ein Schatz für jede Figur: dieser ist für jemand anderen", ticksRest: MELDUNG_DAUER };
            continue;
          }
          uebrig = uebrig.filter((g) => g.id !== gegenstand.id);
          if (SCHAETZE[gegenstand.typ].wurfart) { // #56: nur eine Wurfart je Figur; die bisherige bleibt an dieser Stelle liegen (wie bei aktiven Gegenständen)
            if (s.wurfart) {
              const zurueck = !!s.podest && s.podest.raum === raumNr && s.podest.typ === s.wurfart; // #90: der Schatz dieses Raums geht zurück
              uebrig = uebrig.concat([{ id: naechsteId++, typ: s.wurfart, x: gegenstand.x, y: gegenstand.y, abgelegt: nr, ...(zurueck ? { podest: raumNr } : {}) }]);
              if (zurueck) s = ohnePodest(s);
              s = { ...s, gesammelt: { ...s.gesammelt, [s.wurfart]: 0 } };
            }
            s = { ...s, wurfart: gegenstand.typ };
          }
          s = wende(gegenstand.typ, s, SCHAETZE);
          if (gegenstand.podest !== undefined) s = { ...s, podest: { raum: gegenstand.podest, typ: gegenstand.typ } }; // #90
          meldung = { text: SCHAETZE[gegenstand.typ].name + ": " + SCHAETZE[gegenstand.typ].beschreibung, ticksRest: MELDUNG_DAUER };
          continue;
        }
        if (!wirktBei(gegenstand.typ, s)) continue;
        if (gegenstand.preis !== undefined) { // #45: Ware im Kiosk: nur mit genug Münzen, sonst blinkt der Preis rot
          const preis = kioskPreis(gegenstand.preis, s); // #66: Kioskgutschein
          if ((s.muenzen || 0) < preis) { uebrig = uebrig.map((g) => (g.id === gegenstand.id ? { ...g, blinkt: KIOSK.blinkDauer } : g)); continue; }
          s = { ...s, muenzen: (s.muenzen || 0) - preis };
          if (preis > 0) s = sparschweinBricht(s); // #66
        }
        s = wende(gegenstand.typ, s);
        uebrig = uebrig.filter((g) => g.id !== gegenstand.id);
        const d = GEGENSTAENDE[gegenstand.typ];
        meldung = { text: d.name + ": " + d.beschreibung, ticksRest: MELDUNG_DAUER };
      }
      return s;
    });
    // Ein abgelegter Gegenstand ist wieder frei, sobald seine Figur ihn nicht mehr berührt.
    uebrig = uebrig.map((g) => {
      if (g.abgelegt === undefined) return g;
      const f = spieler[g.abgelegt];
      if (f && lebt(f) && beruehrt(f, { x: g.x, y: g.y, radius: GEGENSTAND_RADIUS })) return g;
      const { abgelegt, ...frei } = g;
      return frei;
    });
    return { spieler, gegenstaende: uebrig, meldung, naechsteGegenstandId: naechsteId, ausgeloest };
  }

  // Die Meldung zählt pro Tick herunter und verschwindet bei 0.
  function meldungWeiter(meldung) {
    return meldung && meldung.ticksRest > 1 ? { ...meldung, ticksRest: meldung.ticksRest - 1 } : null;
  }

  // Bruchteile (Koop: ein Drittel Erfahrung je Gegner) summieren sich nicht genau: liegt die Zahl fast auf einer ganzen, ist sie die ganze (sonst fehlte der Stufe ein Milliardstel).
  const glatt = (x) => (Math.abs(x - Math.round(x)) < 1e-9 ? Math.round(x) : x);

  // Schritt 7d im Tick: Jeder besiegte Gegner gibt Erfahrung. Im Koop bekommen alle Figuren sie, auch ein Geist
  // (jede den vollen Wert); allein nur die lebende. Ohne Angabe beim Gegnertyp zählt ein Gegner 1.
  function erfahrungVerteilen(spieler, besiegte) {
    const summe = besiegte.reduce((n, g) => n + (g.elite && GEGNERTYPEN[g.typ].elite ? GEGNERTYPEN[g.typ].elite.erfahrung : GEGNERTYPEN[g.typ].erfahrung ?? 1) * (g.anteil === undefined ? 1 : g.anteil * KOOP.erfahrung), 0); // anteil: Koop (#90), siehe koopGegner
    // Im Koop bekommt auch ein Geist sie (sonst liefen die Stufen auseinander); allein ist eine Figur ohne Herzen ohnehin ausgeschieden.
    return spieler.map((s) => (!s.raus && (lebt(s) || spieler.length > 1) ? { ...s, erfahrung: spieler.length > 1 ? glatt(s.erfahrung + summe * (s.erfahrungFaktor ?? 1)) : s.erfahrung + summe * (s.erfahrungFaktor ?? 1) } : s));
  }

  // Karten, die diese Figur beim Aufstieg bekommen kann (#39): freigeschaltet, in dieser Schule schon im Angebot (Feld "schule") und noch nicht ausgereizt.
  const kartenFuer = (s, frei, schule) => Object.keys(FAEHIGKEITEN).filter((t) => offen(FAEHIGKEITEN, t, frei) && (FAEHIGKEITEN[t].schule || 0) <= schule && wirktBei(t, s, FAEHIGKEITEN) && (!FAEHIGKEITEN[t].braucht || s[FAEHIGKEITEN[t].braucht] > 0));

  // Drei Karten aus `typen` ziehen (aus dem Zufallsstand). Mit der Lostrommel (#59, `neu`) wird erst eine Auswahl gezogen und verworfen, dann kommt die neue
  // (die Karten der ersten sind dann nicht mehr im Topf, wenn genug andere da sind). Liefert { auswahl, stand }.
  function ziehKarten(typen, stand, neu) {
    typen = typen.slice();
    const ziehe = (liste) => {
      const a = [];
      while (a.length < AUSWAHL_ANZAHL && liste.length > 0) {
        const z = zufallszahl(stand);
        stand = z.stand;
        a.push(liste.splice(Math.floor(z.wert * liste.length), 1)[0]);
      }
      return a;
    };
    if (neu) { // Lostrommel: die erste Ziehung fällt weg; die neue kommt aus den übrigen Karten (reichen sie nicht, aus allen)
      const alt = ziehe(typen.slice());
      const rest = typen.filter((k) => !alt.includes(k));
      if (rest.length >= AUSWAHL_ANZAHL) typen = rest;
    }
    return { auswahl: ziehe(typen), stand };
  }

  // Stufenaufstieg: Erreicht die erste lebende Figur (im Koop jede Figur, auch ein Geist) mit genug Erfahrung die Schwelle, steigt ihre Stufe
  // (der Überschuss bleibt) und es gibt drei verschiedene Fähigkeiten zur Wahl – nur solche, die noch wirken können.
  // Gibt es keine, steigt sie trotzdem, ohne Wahl. Liefert null, wenn niemand aufsteigt, sonst { spieler, auswahl, wahlSpieler, zufall }.
  function aufstieg(spieler, stand, frei, schule = 0) {
    if (spieler.length > 1) return aufstiegKoop(spieler, stand, frei, schule);
    const nr = spieler.findIndex((s) => lebt(s) && s.erfahrung >= schwelle(s.stufe));
    if (nr < 0) return null;
    const s = { ...spieler[nr], stufe: spieler[nr].stufe + 1, erfahrung: spieler[nr].erfahrung - schwelle(spieler[nr].stufe) };
    const neu = spieler.map((x, k) => (k === nr ? s : x));
    const typen = kartenFuer(s, frei, schule);
    if (typen.length === 0) return aufstieg(neu, stand, frei, schule) || { spieler: neu, auswahl: null, wahlSpieler: null, zufall: stand };
    const karten = ziehKarten(typen, stand, s.trommel);
    return { spieler: s.trommel ? neu.map((x, k) => (k === nr ? { ...x, trommel: false } : x)) : neu, auswahl: karten.auswahl, wahlSpieler: nr, zufall: karten.stand };
  }

  // Koop: Jede Figur (auch ein Geist) steigt für sich auf und bekommt eigene drei Karten, nacheinander aus dem Zufall (erst Figur 0).
  // Liefert null, wenn niemand aufsteigt, sonst { spieler, auswahl: [Liste | null je Figur], gewaehlt: [true, wenn nichts zu wählen ist], wahlSpieler: null, zufall }.
  // auswahl ist null, wenn keine Figur etwas zu wählen hat.
  function aufstiegKoop(spieler, stand, frei, schule = 0) {
    let neu = spieler;
    let aufgestiegen = false;
    const auswahl = [];
    for (let nr = 0; nr < spieler.length; nr++) {
      if (neu[nr].raus) { auswahl.push(null); continue; } // #98: ausgestiegen
      const f = figurAufsteigen(neu, nr, stand, frei, schule);
      if (f.stufeNeu) aufgestiegen = true;
      neu = f.spieler;
      stand = f.zufall;
      auswahl.push(f.auswahl);
    }
    if (!aufgestiegen) return null;
    return { spieler: neu, auswahl: auswahl.some((a) => a !== null) ? auswahl : null, gewaehlt: auswahl.map((a) => a === null), wahlSpieler: null, zufall: stand };
  }

  // Eine Figur steigt auf, solange sie die Schwelle erreicht, bis es Karten zur Wahl gibt (ohne wählbare Fähigkeit steigt sie gleich weiter).
  // Liefert { spieler, auswahl (Liste von drei Karten oder null), zufall, stufeNeu (ob sie aufgestiegen ist) }.
  function figurAufsteigen(spieler, nr, stand, frei, schule = 0) {
    let s = spieler[nr];
    let stufeNeu = false;
    while (s.erfahrung >= schwelle(s.stufe)) {
      s = { ...s, stufe: s.stufe + 1, erfahrung: s.erfahrung - schwelle(s.stufe) };
      stufeNeu = true;
      const typen = kartenFuer(s, frei, schule);
      if (typen.length === 0) continue;
      const karten = ziehKarten(typen, stand, s.trommel);
      if (s.trommel) s = { ...s, trommel: false }; // Lostrommel (#59): einmal je Aufladung
      return { spieler: spieler.map((x, k) => (k === nr ? s : x)), auswahl: karten.auswahl, zufall: karten.stand, stufeNeu };
    }
    return { spieler: spieler.map((x, k) => (k === nr ? s : x)), auswahl: null, zufall: stand, stufeNeu };
  }

  // Koop, Phase "levelup": Jede Figur, die noch nicht gewählt hat, wählt mit ihrer eigenen Eingabe (Index = Figur) aus ihren eigenen
  // Karten (Figur 0 zuerst, das legt die Reihenfolge der Zufallsziehungen fest, falls ein Kettenaufstieg neue Karten braucht).
  // Weiter geht es, wenn alle fertig sind. Die Uhr `wahlTicks` zählt im Zustand mit (der Kern-Tick steht in der Wahl sonst still):
  // Nach WAHL_ZEITLIMIT Ticks nimmt jede Figur ohne Wahl Karte 0. Karte 0 ist schon zufällig (die Karten wurden aus dem Zufall gezogen);
  // so braucht die Notwahl keine weitere Ziehung. Bringt ein Kettenaufstieg neue Karten, beginnt die Uhr neu.
  // Ein Geist (0 Herzen) bleibt auch bei einer Karte mit Herzen ein Geist (nur herzenMax steigt): Aufgestanden wird nur beim Raum- oder Stockwerkwechsel.
  function levelupSchrittKoop(zustand, eingaben) {
    let spieler = zustand.spieler;
    let stand = zustand.zufall;
    const auswahl = zustand.auswahl.slice();
    const gewaehlt = zustand.gewaehlt.slice();
    const uhr = (zustand.wahlTicks || 0) + 1;
    const ablauf = uhr >= WAHL_ZEITLIMIT;
    let neueKarten = false;
    for (let nr = 0; nr < spieler.length; nr++) {
      if (gewaehlt[nr] || !auswahl[nr]) continue;
      const w = eingaben && eingaben[nr] && eingaben[nr].wahl;
      const gueltig = Number.isInteger(w) && w >= 0 && w < auswahl[nr].length;
      if (!gueltig && !ablauf) continue;
      const wahl = gueltig ? w : 0;
      const geist = !lebt(spieler[nr]);
      spieler = spieler.map((s, k) => (k === nr ? (geist ? { ...wende(auswahl[nr][wahl], s, FAEHIGKEITEN), herzen: 0 } : wende(auswahl[nr][wahl], s, FAEHIGKEITEN)) : s));
      const weiter = figurAufsteigen(spieler, nr, stand, zustand.freigeschaltet, zustand.schule || 0); // Kettenaufstieg
      spieler = weiter.spieler;
      stand = weiter.zufall;
      auswahl[nr] = weiter.auswahl;
      gewaehlt[nr] = weiter.auswahl === null;
      if (weiter.auswahl !== null) neueKarten = true;
    }
    if (gewaehlt.every((g) => g)) return { ...zustand, spieler, zufall: stand, phase: "spiel", auswahl: null, wahlSpieler: null, gewaehlt: null, wahlTicks: 0 };
    return { ...zustand, spieler, zufall: stand, auswahl, gewaehlt, wahlTicks: neueKarten ? 0 : uhr };
  }

  // Restzeit der Wahlphase in ganzen Sekunden (aufgerundet) für die Anzeige; null außerhalb der Koop-Wahl.
  function wahlRest(zustand) {
    if (zustand.phase !== "levelup" || !zustand.gewaehlt) return null;
    return Math.ceil((WAHL_ZEITLIMIT - (zustand.wahlTicks || 0)) / TICKS_PRO_SEKUNDE);
  }

  // Phase "levelup": nichts bewegt sich, bis die Figur, die aufgestiegen ist, wahl: 0, 1 oder 2 eingibt.
  // Dann wirkt die Fähigkeit; steht noch ein Aufstieg an, geht es mit neuer Auswahl weiter, sonst zurück ins Spiel.
  function levelupSchritt(zustand, eingaben) {
    if (zustand.gewaehlt) return levelupSchrittKoop(zustand, eingaben);
    const e = eingaben && eingaben[zustand.wahlSpieler];
    const wahl = e && e.wahl;
    if (!Number.isInteger(wahl) || wahl < 0 || wahl >= zustand.auswahl.length) return { ...zustand };
    const spieler = zustand.spieler.map((s, nr) => (nr === zustand.wahlSpieler ? wende(zustand.auswahl[wahl], s, FAEHIGKEITEN) : s));
    const weiter = aufstiegImLauf(zustand, spieler, zustand.zufall);
    if (weiter && weiter.auswahl) return { ...zustand, ...weiter };
    return { ...zustand, spieler: weiter ? weiter.spieler : spieler, zufall: weiter ? weiter.zufall : zustand.zufall, phase: "spiel", auswahl: null, wahlSpieler: null };
  }

  // Schritt 8 im Tick: Berührt ein Gegner die Figur und ist sie nicht unverwundbar, verliert sie Herzen.
  // pfuetzen (#75): Pfützen geplatzter Reagenzgläser, [{ x, y, radius, vor, rest }]; nur wer im Radius steht und wessen Pfütze den Vorlauf hinter sich hat, nimmt Schaden (nimmTreffer).
  // trefferFaktor (#83, Easy Mode): Faktor auf den Schaden. raum (#85): für die Laser des Funktionators.
  function beruehrung(spieler, gegner, pfuetzen = [], raum = null, trefferFaktor = 1) {
    return spieler.map((s) => {
      if (!lebt(s)) return s;
      const unverwundbar = Math.max(0, s.unverwundbar - 1);
      // Ein Gegner, der am Rand der Figur steht (Abstand = Summe der Radien), berührt sie noch
      const gegenspieler = gegner.find((g) => !GEGNERTYPEN[g.typ].ohneBeruehrung && !g.schwebt && laengeXY(s.x - g.x, s.y - g.y) <= s.radius + GEGNERTYPEN[g.typ].radius + 1e-6)
        || gegner.find((g) => gefahrZonen(g).some((z) => laengeXY(s.x - z.x, s.y - z.y) <= s.radius + z.radius)) // Strahl, Lache, kippender Stapel, Zeiger oder Glockenschlag der Turmuhr
        || (raum && gegner.find((g) => funktionatorTrifft(raum, g, s))); // Laser und Explosion des Funktionators (#85, #97; die Zahlen im Kreis stehen in gefahrZonen)
      const pfuetze = gegenspieler ? null : pfuetzen.find((p) => p.vor <= 0 && laengeXY(s.x - p.x, s.y - p.y) <= s.radius + p.radius);
      if (unverwundbar > 0 || !(gegenspieler || pfuetze) || s.rolle > 0) return { ...s, unverwundbar };
      return nimmTreffer(s, (gegenspieler ? GEGNERTYPEN[gegenspieler.typ].schaden : GEGNERTYPEN.reagenzglas.schaden) * trefferFaktor);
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

  // Startplätze (Koop, #19): Figur 1 steht auf dem Startfeld, jede weitere auf dem ersten freien Nachbarfeld ('.') in der festen
  // Reihenfolge rechts, links, unten, oben, dann schräg; ist keines frei, auf dem Startfeld. Gilt für jedes Spiel mit mehreren Figuren
  // (neuer Run, Neustart, neues Stockwerk), online wie lokal: die Hülle versetzt nichts selbst.
  const START_NACHBARN = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  function startplaetze(kacheln, anzahl) {
    const start = startpunkt(kacheln);
    const plaetze = [start];
    const boden = (a, b) => (kacheln[start.y + b - 0.5] || "")[start.x + a - 0.5] === ".";
    for (let k = 1; k < anzahl; k++) {
      const frei = START_NACHBARN.filter(([a, b]) => boden(a, b) && (a === 0 || b === 0 || boden(a, 0) || boden(0, b))) // schräg nur, wo man auch hinlaufen kann
        .map(([a, b]) => ({ x: start.x + a, y: start.y + b }))
        .find((p) => !plaetze.some((q) => q.x === p.x && q.y === p.y));
      plaetze.push(frei || start);
    }
    return plaetze;
  }

  // Breitensuche (BFS) auf dem Kachelraster: Wie kommt man von Kachel "start" nach Kachel "ziel"?
  // Kürzester Weg = wenigste Schritte; eine Diagonale zählt als 1 Schritt.
  // Idee: Wir besuchen zuerst alle Kacheln mit 1 Schritt Abstand, dann alle mit 2 Schritten usw.
  // Dazu dient eine Warteschlange: vorne wird gelesen (Index n), hinten wird angehängt.
  // Wer eine Kachel zuerst erreicht, hat den kürzesten Weg; wir merken uns pro Kachel, von wo wir kamen ("vorher").
  // Danach gehen wir vom Ziel rückwärts bis zum Start und kennen den ganzen Weg.
  // Die Reihenfolge der Nachbarn ist fest (rechts, links, unten, oben, dann die Diagonalen),
  // damit das Ergebnis immer gleich ist. Eine Diagonale gilt nur, wenn beide Kacheln daneben
  // frei sind – so schneidet niemand eine Tischecke.
  // Liefert die Kacheln { i, j } nach dem Start bis zum Ziel (leer, wenn start = ziel) oder null (kein Weg).
  const NACHBARN = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  // Gemerkt je Raum-Objekt (#98): Viele Gegner suchen denselben Weg, und beim Nachrechnen im Online-Koop kommt jede Suche mehrfach vor. Das Ergebnis hängt nur vom Raum
  // (er wird nie verändert, nur ersetzt), Start und Ziel ab; der Merkzettel ändert also nichts am Ablauf.
  const wegZettel = new WeakMap();
  function wegZu(raum, start, ziel) {
    let zettel = wegZettel.get(raum);
    if (!zettel) wegZettel.set(raum, (zettel = new Map()));
    const n = raum.breite * raum.hoehe, k = (start.j * raum.breite + start.i) * n + ziel.j * raum.breite + ziel.i;
    if (!zettel.has(k)) zettel.set(k, sucheWeg(raum, start, ziel));
    return zettel.get(k);
  }
  function sucheWeg(raum, start, ziel) {
    if (istFest(raum, ziel.i, ziel.j)) return null;
    const schluessel = (i, j) => j * raum.breite + i;
    const vorher = new Map([[schluessel(start.i, start.j), null]]);
    const warteschlange = [start]; // wird nur hinten gefüllt; n zeigt auf die nächste Kachel, die dran ist
    for (let n = 0; n < warteschlange.length; n++) {
      const k = warteschlange[n];
      if (k.i === ziel.i && k.j === ziel.j) break;
      for (const [di, dj] of NACHBARN) {
        const i = k.i + di;
        const j = k.j + dj;
        if (istFest(raum, i, j) || vorher.has(schluessel(i, j))) continue;
        if (di !== 0 && dj !== 0 && (istFest(raum, k.i + di, k.j) || istFest(raum, k.i, k.j + dj))) continue;
        vorher.set(schluessel(i, j), k);
        warteschlange.push({ i, j });
      }
    }
    if (!vorher.has(schluessel(ziel.i, ziel.j))) return null;
    const weg = [];
    for (let k = ziel; vorher.get(schluessel(k.i, k.j)) !== null; k = vorher.get(schluessel(k.i, k.j))) weg.unshift({ i: k.i, j: k.j });
    return weg;
  }

  // Nur der erste Schritt des Wegs (oder null, wenn kein Schritt nötig oder kein Weg da ist).
  function erstesWegstueck(raum, von, nach) {
    const weg = wegZu(raum, von, nach);
    return weg && weg.length > 0 ? weg[0] : null;
  }

  // Kann ein Quadrat mit Radius r geradeaus von a nach b laufen? Wir prüfen die Sichtlinien der vier
  // Ecken, ein WINZIG nach innen gerückt – dieselbe Geometrie wie bei stoesstAn und schiebe:
  // bündiges Anliegen an einer Wand zählt nicht als Hindernis, jedes echte Hineinragen schon.
  function freierWeg(raum, a, b, r) {
    const q = r - WINZIG;
    return [[-q, -q], [q, -q], [-q, q], [q, q]].every(([ox, oy]) =>
      freieSicht(raum, { x: a.x + ox, y: a.y + oy }, { x: b.x + ox, y: b.y + oy }));
  }

  // Ein Schritt von g auf den Punkt "ziel" zu: höchstens "laenge" weit, Wände halten ihn auf.
  function geheAuf(raum, g, typ, ziel, laenge) {
    const abstand = laengeXY(ziel.x - g.x, ziel.y - g.y);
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
      if (!ziel || laengeXY(s.x - g.x, s.y - g.y) < laengeXY(ziel.x - g.x, ziel.y - g.y)) ziel = s;
    }
    if (!ziel) return { x: g.x, y: g.y };
    const von = { i: Math.floor(g.x), j: Math.floor(g.y) };
    const nach = { i: Math.floor(ziel.x), j: Math.floor(ziel.y) };
    if ((von.i === nach.i && von.j === nach.j) || freierWeg(raum, g, ziel, typ.radius)) {
      const rest = laengeXY(ziel.x - g.x, ziel.y - g.y) - (typ.radius + ziel.radius);
      if (rest <= 0) return { x: g.x, y: g.y };
      const gewollt = Math.min(typ.tempo, rest);
      const schritt = geheAuf(raum, g, typ, ziel, gewollt);
      // Kommt der Direktschritt nicht voran (etwas hält ihn auf), gilt im selben Tick der Weg der Breitensuche
      if (gewollt <= KAUM_FORTSCHRITT || laengeXY(schritt.x - g.x, schritt.y - g.y) > KAUM_FORTSCHRITT) return schritt;
    }
    const weg = erstesWegstueck(raum, von, nach);
    if (!weg) return { x: g.x, y: g.y };
    return geheAuf(raum, g, typ, { x: weg.i + 0.5, y: weg.j + 0.5 }, typ.tempo);
  }
  // Die nächste lebende Figur (oder null).
  function naechsteFigur(g, spieler) {
    let ziel = null;
    for (const s of spieler.filter(lebt)) {
      if (!ziel || laengeXY(s.x - g.x, s.y - g.y) < laengeXY(ziel.x - g.x, ziel.y - g.y)) ziel = s;
    }
    return ziel;
  }

  // Muster "fernkaempfer": Ist die Figur näher als typ.abstand, weicht er zurück; ist sie weiter weg als
  // typ.reichweite oder ohne freie Sicht, nähert er sich (wie der Verfolger); dazwischen steht er und wirft.
  // Ist die Abklingzeit abgelaufen und die Sicht frei (und nah genug), entsteht ein Geschoss auf die Figur.
  // Rückgabe: Position, neue Felder (abklingzeit) und die neuen Geschosse.
  function fernkaempfer(raum, g, typ, spieler) {
    const ziel = naechsteFigur(g, spieler);
    const abklingzeit = Math.max(0, (g.abklingzeit || 0) - 1);
    if (!ziel) return { x: g.x, y: g.y, abklingzeit };
    const abstand = laengeXY(ziel.x - g.x, ziel.y - g.y);
    const sicht = freieSicht(raum, g, ziel);
    let pos = { x: g.x, y: g.y };
    if (abstand < typ.abstand) {
      pos = geheAuf(raum, g, typ, { x: g.x + (g.x - ziel.x), y: g.y + (g.y - ziel.y) }, typ.tempo);
    } else if (abstand > typ.reichweite || !sicht) {
      pos = verfolger(raum, g, typ, spieler);
    }
    if (abklingzeit > 0 || !sicht || abstand > typ.reichweite || abstand === 0) return { ...pos, abklingzeit };
    const geschoss = {
      x: g.x, y: g.y,
      vx: ((ziel.x - g.x) / abstand) * typ.geschossTempo,
      vy: ((ziel.y - g.y) / abstand) * typ.geschossTempo,
      radius: typ.geschossRadius, schaden: typ.schaden, von: "gegner", ...(typ.geschossMuster ? { muster: typ.geschossMuster } : {}),
    };
    const faecher = g.elite && typ.elite && typ.elite.faecher ? typ.elite.faecher : 1; // verstärkt: Fächer aus mehreren Geschossen um die Richtung zur Figur
    const geschosse = [];
    for (let k = 0; k < faecher; k++) {
      const w = (k - (faecher - 1) / 2) * (faecher > 1 ? typ.elite.winkel : 0);
      geschosse.push(w === 0 ? geschoss : { ...geschoss, vx: geschoss.vx * kosinus(w) - geschoss.vy * sinus(w), vy: geschoss.vx * sinus(w) + geschoss.vy * kosinus(w) });
    }
    return { ...pos, abklingzeit: typ.abklingzeit, geschosse };
  }

  // Acht Richtungen (Länge 1) für Wanderer.
  const ACHT_RICHTUNGEN = [[1, 0], [Math.SQRT1_2, Math.SQRT1_2], [0, 1], [-Math.SQRT1_2, Math.SQRT1_2],
                           [-1, 0], [-Math.SQRT1_2, -Math.SQRT1_2], [0, -1], [Math.SQRT1_2, -Math.SQRT1_2]];

  // Ein Schritt in Richtung r (Länge 1) mit dem Tempo des Typs; kommt er höchstens halb so weit wie gewollt, "stößt er an".
  function schrittInRichtung(raum, g, typ, r, tempo) {
    const pos = geheAuf(raum, g, typ, { x: g.x + r.x * tempo, y: g.y + r.y * tempo }, tempo); // Ziel genau ein Schritt weit: auch Tempo über 1 kommt voll an
    return { pos, kommtVoran: laengeXY(pos.x - g.x, pos.y - g.y) > tempo * 0.5 };
  }

  // Muster "wanderer": läuft geradeaus in eine der acht Richtungen. Die Richtung wechselt, wenn seine Zeit
  // (richtungsdauer + 0 bis richtungsspanne Ticks) abläuft oder er an eine Wand stößt; die neue Richtung ist
  // zufällig (aus ctx.zufall), aber nie die alte und nie eine, in die er gleich wieder anstößt.
  function wanderer(raum, g, typ, spieler, ctx) {
    let zufall = ctx.zufall;
    let richtung = g.richtung;
    let richtungTicks = (g.richtungTicks || 0) - 1;
    const waehle = () => {
      const a = zufallszahl(zufall);
      const b = zufallszahl(a.stand);
      zufall = b.stand;
      richtungTicks = typ.richtungsdauer + Math.floor(b.wert * (typ.richtungsspanne + 1));
      const start = Math.floor(a.wert * ACHT_RICHTUNGEN.length);
      for (let n = 0; n < ACHT_RICHTUNGEN.length; n++) {
        const [x, y] = ACHT_RICHTUNGEN[(start + n) % ACHT_RICHTUNGEN.length];
        if (richtung && Math.abs(richtung.x - x) + Math.abs(richtung.y - y) < 1e-9) continue;
        if (schrittInRichtung(raum, g, typ, { x, y }, typ.tempo).kommtVoran) { richtung = { x, y }; return; }
      }
      richtung = { x: 0, y: 0 }; // eingesperrt: bleibt stehen und versucht es beim nächsten Tick wieder
      richtungTicks = 0;
    };
    if (!richtung || richtungTicks <= 0) waehle();
    let schritt = schrittInRichtung(raum, g, typ, richtung, typ.tempo);
    if (!schritt.kommtVoran && (richtung.x !== 0 || richtung.y !== 0)) { // Wand: neue Richtung, gleich weiterlaufen
      waehle();
      schritt = schrittInRichtung(raum, g, typ, richtung, typ.tempo);
    }
    return { ...schritt.pos, richtung, richtungTicks, zufall };
  }

  // Muster "ansturm": Ablauf über das Feld "phase" des Gegners:
  //   "warten"  (Anfang): steht still; sieht er die nächste lebende Figur (freie Sicht, höchstens typ.reichweite),
  //             merkt er sich die Richtung zu ihr und beginnt den Anlauf.
  //   "zielen"  : typ.vorlauf Ticks Stillstand (im Browser sichtbar), dann
  //   "stuermen": läuft mit typ.ansturmTempo geradeaus in die gemerkte Richtung, höchstens typ.ansturmDauer Ticks;
  //             Wand oder Figur beenden den Sturm früher.
  //   "erholen" : typ.erholung Ticks Stillstand, dann wieder "warten".
  function ansturm(raum, g, typ, spieler) {
    const phase = g.phase || "warten";
    const ticks = (g.phaseTicks || 0) - 1;
    if (phase === "warten") {
      const ziel = naechsteFigur(g, spieler);
      const abstand = ziel ? laengeXY(ziel.x - g.x, ziel.y - g.y) : Infinity;
      if (!ziel || abstand === 0 || abstand > typ.reichweite || !freieSicht(raum, g, ziel)) return { x: g.x, y: g.y, phase: "warten", phaseTicks: 0 };
      return { x: g.x, y: g.y, phase: "zielen", phaseTicks: typ.vorlauf, richtung: { x: (ziel.x - g.x) / abstand, y: (ziel.y - g.y) / abstand } };
    }
    if (phase === "zielen") {
      if (ticks > 0) return { x: g.x, y: g.y, phaseTicks: ticks };
      return ansturm(raum, { ...g, phase: "stuermen", phaseTicks: typ.ansturmDauer }, typ, spieler); // der erste Sturmschritt folgt sofort
    }
    if (phase === "stuermen") {
      const r = g.richtung;
      const pos = geheAuf(raum, g, typ, { x: g.x + r.x * typ.ansturmTempo, y: g.y + r.y * typ.ansturmTempo }, typ.ansturmTempo);
      const hinderlich = laengeXY(pos.x - g.x, pos.y - g.y) < typ.ansturmTempo - KAUM_FORTSCHRITT // Wand
        || spieler.some((s) => lebt(s) && laengeXY(s.x - pos.x, s.y - pos.y) <= s.radius + typ.radius + 1e-6); // Figur
      if (hinderlich || ticks <= 0) {
        const nr = (g.sturmNr || 0) + 1; // verstärkt: noch ein Sturm, mit neuem Zielen auf die Figur, wo sie jetzt steht
        const ziel = g.elite && typ.elite && nr < typ.elite.stuerme ? naechsteFigur(pos, spieler) : null;
        const abstand = ziel ? laengeXY(ziel.x - pos.x, ziel.y - pos.y) : 0;
        if (abstand > 0) return { ...pos, phase: "zielen", phaseTicks: typ.elite.zweiterVorlauf, sturmNr: nr, richtung: { x: (ziel.x - pos.x) / abstand, y: (ziel.y - pos.y) / abstand } };
        return { ...pos, phase: "erholen", phaseTicks: typ.erholung, ...(g.sturmNr ? { sturmNr: 0 } : {}) };
      }
      return { ...pos, phase: "stuermen", phaseTicks: ticks };
    }
    // "erholen"
    if (ticks > 0) return { x: g.x, y: g.y, phaseTicks: ticks };
    return { x: g.x, y: g.y, phase: "warten", phaseTicks: 0 };
  }

  // Muster "strahler" (Beamer): Ablauf über "phase" und "phaseTicks":
  //   "warten" (Anfang): geht langsam auf die nächste Figur zu; ist die Pause vorbei und sieht er sie (freie Sicht, höchstens typ.reichweite),
  //             legt er den Lichtkegel "zone" { x, y } auf ihren Platz und beginnt das Zielen.
  //   "zielen" : typ.vorlauf Ticks Stillstand, der Kegel bleibt liegen (die Figur kann hinauslaufen), kein Schaden; dann
  //   "strahl" : typ.strahlDauer Ticks Stillstand; wer im Kegel steht, verliert Herzen (siehe gefahrZonen); dann wieder "warten" mit typ.pause.
  function strahler(raum, g, typ, spieler) {
    const phase = g.phase || "warten";
    const ticks = (g.phaseTicks || 0) - 1;
    if (phase === "zielen") {
      if (ticks > 0) return { x: g.x, y: g.y, phaseTicks: ticks };
      return { x: g.x, y: g.y, phase: "strahl", phaseTicks: typ.strahlDauer };
    }
    if (phase === "strahl") {
      if (ticks > 0) return { x: g.x, y: g.y, phaseTicks: ticks };
      return { x: g.x, y: g.y, phase: "warten", phaseTicks: typ.pause, zone: null };
    }
    const ziel = naechsteFigur(g, spieler);
    const abstand = ziel ? laengeXY(ziel.x - g.x, ziel.y - g.y) : Infinity;
    const wartet = Math.max(0, ticks);
    if (wartet === 0 && ziel && abstand <= typ.reichweite && freieSicht(raum, g, ziel)) {
      return { x: g.x, y: g.y, phase: "zielen", phaseTicks: typ.vorlauf, zone: { x: ziel.x, y: ziel.y } };
    }
    const pos = ziel && abstand > typ.zoneRadius * 2 ? verfolger(raum, g, typ, spieler) : { x: g.x, y: g.y };
    return { ...pos, phase: "warten", phaseTicks: wartet };
  }

  // Muster "huepfer" (Basketball): "warten" (Anfang): sieht er eine lebende Figur, merkt er sich die Richtung zu ihr und wackelt.
  //   "wackeln": typ.vorlauf Ticks auf der Stelle (im Browser sichtbar, mit Richtungspfeil), dann
  //   "rollen" : läuft in "richtung" (Einheitsvektor), wird je Tick schneller (rollTicks) bis zum vollen Tempo; an einer Wand dreht sich die
  //             betroffene Richtung um und "huepfer" zählt herunter; bei 0 Prallen (oder nach typ.rollMax Ticks) folgt
  //   "erholen": typ.erholung Ticks Stillstand, dann wieder "warten".
  function huepfer(raum, g, typ, spieler) {
    const phase = g.phase || "warten";
    const ticks = (g.phaseTicks || 0) - 1;
    if (phase === "warten") {
      const ziel = naechsteFigur(g, spieler);
      const abstand = ziel ? laengeXY(ziel.x - g.x, ziel.y - g.y) : 0;
      if (!ziel || abstand === 0) return { x: g.x, y: g.y, phase: "warten", phaseTicks: 0 };
      return { x: g.x, y: g.y, phase: "wackeln", phaseTicks: typ.vorlauf, richtung: { x: (ziel.x - g.x) / abstand, y: (ziel.y - g.y) / abstand } };
    }
    if (phase === "wackeln") {
      if (ticks > 0) return { x: g.x, y: g.y, phaseTicks: ticks };
      return huepfer(raum, { ...g, phase: "rollen", phaseTicks: 0, rollTicks: 0, huepfer: typ.pralle }, typ, spieler); // der erste Rollschritt folgt sofort
    }
    if (phase === "rollen") {
      const rollTicks = (g.rollTicks || 0) + 1;
      const voll = typ.tempo * (typ.anlauf + (1 - typ.anlauf) * Math.min(1, rollTicks / typ.beschleunigung));
      const tempo = typ.tempoMax === undefined ? voll : Math.min(voll, typ.tempoMax);
      const dx = g.richtung.x * tempo;
      const dy = g.richtung.y * tempo;
      const px = schiebe(raum, g.x, g.y, typ.radius, dx, 0);
      const py = schiebe(raum, px.x, px.y, typ.radius, 0, dy);
      const stossX = Math.abs(px.x - g.x - dx) > KAUM_FORTSCHRITT;
      const stossY = Math.abs(py.y - px.y - dy) > KAUM_FORTSCHRITT;
      const richtung = { x: stossX ? -g.richtung.x : g.richtung.x, y: stossY ? -g.richtung.y : g.richtung.y };
      const rest = g.huepfer - (stossX ? 1 : 0) - (stossY ? 1 : 0);
      if (rest <= 0 || rollTicks >= typ.rollMax) return { x: py.x, y: py.y, phase: "erholen", phaseTicks: typ.erholung, richtung, rollTicks: 0, huepfer: 0 };
      return { x: py.x, y: py.y, phase: "rollen", richtung, rollTicks, huepfer: rest };
    }
    // "erholen"
    if (ticks > 0) return { x: g.x, y: g.y, phaseTicks: ticks };
    return { x: g.x, y: g.y, phase: "warten", phaseTicks: 0 };
  }

  // Muster "kleckser" (Farbtopf): läuft wie der Verfolger auf die nächste Figur zu und lässt Lachen fallen (Beschreibung bei GEGNERTYPEN.farbtopf).
  // "kleckseIn" zählt bis zur nächsten Lache; jede Lache zählt erst "vor", dann "rest" herunter und verschwindet bei 0.
  function kleckser(raum, g, typ, spieler) {
    const lachen = (g.lachen || []).map((l) => (l.vor > 0 ? { ...l, vor: l.vor - 1 } : { ...l, rest: l.rest - 1 })).filter((l) => l.rest > 0);
    let kleckseIn = (g.kleckseIn === undefined ? typ.kleckseAlle : g.kleckseIn) - 1;
    if (kleckseIn <= 0 && spieler.some(lebt)) {
      if (lachen.length < typ.lachenMax) lachen.push({ x: g.x, y: g.y, vor: typ.lachenVorlauf, rest: typ.lachenDauer });
      kleckseIn = typ.kleckseAlle;
    }
    const pos = verfolger(raum, g, typ, spieler);
    return { ...pos, lachen, kleckseIn: Math.max(0, kleckseIn) };
  }

  // Muster "flatterer" (Notenblatt): Beschreibung bei GEGNERTYPEN.notenblatt. "welle" zählt die Wellenlinie, "taktTick" den Takt (immer, auch ohne Wurf).
  // Ohne freie Sicht geht er wie ein Verfolger (ohne Welle) und wirft nicht.
  function flatterer(raum, g, typ, spieler) {
    const welle = (g.welle || 0) + 1;
    const taktTick = ((g.taktTick === undefined ? typ.taktStart + typ.stimmen[(g.id || 0) % typ.stimmen.length] : g.taktTick) + 1) % typ.taktLaenge; // #117: jedes Blatt hat seine Stimme, zusammen spielen sie abwechselnd
    const ziel = naechsteFigur(g, spieler);
    const abstand = ziel ? laengeXY(ziel.x - g.x, ziel.y - g.y) : 0;
    if (!ziel || abstand === 0) return { x: g.x, y: g.y, welle, taktTick };
    const sicht = freieSicht(raum, g, ziel);
    let pos = { x: g.x, y: g.y };
    if (!sicht) pos = verfolger(raum, g, typ, spieler);
    else {
      const ux = (ziel.x - g.x) / abstand, uy = (ziel.y - g.y) / abstand;
      const laengs = abstand > typ.abstand + 0.5 ? typ.tempo : abstand < typ.abstand - 0.5 ? -typ.tempo : 0;
      const quer = typ.welleTempo * kosinus(welle * typ.welleRate);
      const vx = ux * laengs - uy * quer, vy = uy * laengs + ux * quer;
      const l = laengeXY(vx, vy);
      if (l > 0) pos = geheAuf(raum, g, typ, { x: g.x + vx, y: g.y + vy }, l);
    }
    if (!sicht || abstand > typ.reichweite || !typ.schlaege.includes(taktTick)) return { ...pos, welle, taktTick };
    const ux = (ziel.x - g.x) / abstand, uy = (ziel.y - g.y) / abstand;
    const n = g.elite && typ.elite && typ.elite.faecher ? typ.elite.faecher : 1;
    const geschosse = [];
    for (let k = 0; k < n; k++) {
      const a = (k - (n - 1) / 2) * (n > 1 ? typ.elite.winkel : 0), c = kosinus(a), w = sinus(a);
      geschosse.push({ x: g.x, y: g.y, vx: (ux * c - uy * w) * typ.geschossTempo, vy: (ux * w + uy * c) * typ.geschossTempo,
                       radius: typ.geschossRadius, schaden: typ.schaden, von: "gegner", muster: "note",
                       kurve: { x: g.x, y: g.y, c: ux * c - uy * w, s: ux * w + uy * c, u: 0, tempo: typ.geschossTempo, f: { art: "sinus", a: typ.noteWelle.a * (typ.schlaege.indexOf(taktTick) % 2 ? -1 : 1), b: typ.noteWelle.b, d: 0 } } }); // #117: die Note schlängelt sich, abwechselnd zuerst nach rechts und nach links
    }
    return { ...pos, welle, taktTick, geschosse };
  }

  // Muster "platzer" (Reagenzglas): "laufen" (Anfang): wie der Verfolger; sieht er die nächste Figur (freie Sicht) höchstens zuendAbstand weit, beginnt
  //   "warnen": warnDauer Ticks (er läuft weiter), dann platzt er: "platzt" (der Gegner verschwindet, siehe bewegeGegner) und "neuePfuetzen" ([{ x, y, radius, vor, rest }]).
  function platzer(raum, g, typ, spieler) {
    const phase = g.phase || "laufen";
    const pos = verfolger(raum, g, typ, spieler);
    if (phase === "warnen") {
      const ticks = (g.phaseTicks || 0) - 1;
      if (ticks > 0) return { ...pos, phaseTicks: ticks };
      const n = g.elite && typ.elite && typ.elite.pfuetzen ? typ.elite.pfuetzen : 1;
      const neuePfuetzen = [];
      for (let k = 0; k < n; k++) {
        const a = Math.PI / 2 + (k / n) * ZWEI_PI, d = n > 1 ? typ.elite.pfuetzeAbstand : 0;
        neuePfuetzen.push({ x: pos.x + kosinus(a) * d, y: pos.y + sinus(a) * d, radius: typ.pfuetzeRadius, vor: typ.pfuetzeVorlauf, rest: typ.pfuetzeDauer });
      }
      return { ...pos, platzt: true, neuePfuetzen };
    }
    const ziel = naechsteFigur(g, spieler);
    if (ziel && laengeXY(ziel.x - g.x, ziel.y - g.y) <= typ.zuendAbstand && freieSicht(raum, g, ziel)) return { ...pos, phase: "warnen", phaseTicks: typ.warnDauer };
    return { ...pos, phase: "laufen" };
  }

  // Linie des Bücherstapels: von seiner Mitte in Richtung (ux, uy), höchstens typ.laenge lang, endet vor einer festen Kachel.
  function kippLinie(raum, g, typ, ux, uy) {
    let l = 0;
    while (l < typ.laenge && !stoesstAn(raum, g.x + ux * (l + 0.1), g.y + uy * (l + 0.1), 0.05)) l += 0.1;
    return { x: g.x, y: g.y, ex: g.x + ux * l, ey: g.y + uy * l };
  }
  // Mittelpunkte der Kreise entlang einer Linie (alle 0,3 Kacheln); die halbe Breite der Linie ist ihr Radius.
  function linienKreise(linie) {
    const l = laengeXY(linie.ex - linie.x, linie.ey - linie.y);
    const n = Math.max(1, Math.ceil(l / 0.3));
    const kreise = [];
    for (let k = 0; k <= n; k++) kreise.push({ x: linie.x + ((linie.ex - linie.x) * k) / n, y: linie.y + ((linie.ey - linie.y) * k) / n });
    return kreise;
  }

  // Muster "kipper" (Bücherstapel): "warten" (Anfang): sieht er eine Figur, legt er die Linien (Feld "linien") und zeigt sie als Schatten;
  //   "zielen": typ.vorlauf Ticks Schatten (kein Schaden), dann "kippen": typ.kippDauer Ticks Schaden auf den Linien, dann "erholen": typ.erholung Ticks, dann "warten".
  function kipper(raum, g, typ, spieler) {
    const phase = g.phase || "warten";
    const ticks = (g.phaseTicks || 0) - 1;
    if (phase === "warten") {
      const ziel = naechsteFigur(g, spieler);
      const abstand = ziel ? laengeXY(ziel.x - g.x, ziel.y - g.y) : Infinity;
      if (!ziel || abstand === 0 || abstand > typ.reichweite || !freieSicht(raum, g, ziel)) return { x: g.x, y: g.y, phase: "warten", phaseTicks: 0 };
      const ux = (ziel.x - g.x) / abstand, uy = (ziel.y - g.y) / abstand;
      const linien = [kippLinie(raum, g, typ, ux, uy)];
      if (g.elite && typ.elite && typ.elite.gegenrichtung) linien.push(kippLinie(raum, g, typ, -ux, -uy));
      return { x: g.x, y: g.y, phase: "zielen", phaseTicks: typ.vorlauf, linien };
    }
    if (phase === "zielen") {
      if (ticks > 0) return { x: g.x, y: g.y, phaseTicks: ticks };
      return { x: g.x, y: g.y, phase: "kippen", phaseTicks: typ.kippDauer };
    }
    if (phase === "kippen") {
      if (ticks > 0) return { x: g.x, y: g.y, phaseTicks: ticks };
      return { x: g.x, y: g.y, phase: "erholen", phaseTicks: typ.erholung, linien: null };
    }
    if (ticks > 0) return { x: g.x, y: g.y, phaseTicks: ticks };
    return { x: g.x, y: g.y, phase: "warten", phaseTicks: 0 };
  }

  // Gefahrenzonen eines Gegners, die jetzt Schaden machen: [{ x, y, radius }] (Strahl des Beamers, aktive Lachen des Farbtopfs, kippender Bücherstapel).
  function gefahrZonen(g) {
    const typ = GEGNERTYPEN[g.typ];
    if (g.typ === "schule") return DUNKEL.schuleZonen(g); // #113
    const zonen = [];
    if (g.phase === "kippen" && g.linien) for (const linie of g.linien) for (const k of linienKreise(linie)) zonen.push({ x: k.x, y: k.y, radius: typ.kippRadius });
    if (g.phase === "strahl" && g.zone) zonen.push({ x: g.zone.x, y: g.zone.y, radius: typ.zoneRadius });
    for (const l of g.lachen || []) if (l.vor <= 0) zonen.push({ x: l.x, y: l.y, radius: typ.lachenRadius });
    for (const z of funktionatorZahlen(g)) zonen.push(z); // Funktionator, Phase 3 (#97): die Zahlen im Kreis
    if (typ.statisch) { // Turmuhr (#76): schlagende Glocken und Zeiger-Strahlen (Kreise im Abstand zeigerAbstand entlang des Strahls)
      for (const b of g.glocken || []) if (b.vor <= 0) zonen.push({ x: b.x, y: b.y, radius: typ.glockenRadius });
      for (const h of (g.angriff && g.angriff.haende) || []) {
        if (h.vor > 0) continue;
        const c = kosinus(h.a), w = sinus(h.a);
        for (let d = 0; d <= h.laenge + 1e-9; d += typ.zeigerAbstand) zonen.push({ x: g.x + c * d, y: g.y + w * d, radius: typ.zeigerRadius });
      }
    }
    return zonen;
  }

  // Welche Phase der Glocke gilt bei diesen Leben? Der Name der letzten Phase der Reihenfolge, deren Grenze ("unter", Anteil des Maximums) unterschritten ist.
  function glockenPhase(typ, leben, maximum) {
    let name = Object.keys(typ.phasen)[0];
    for (const n of Object.keys(typ.phasen)) if (typ.phasen[n].unter !== undefined && leben < maximum * typ.phasen[n].unter) name = n;
    return name;
  }
  // Muster "glocke" (Endgegner): Phase aus den Leben (glockenPhase; Höchstleben = typ.leben, im Koop g.lebenMax), Werte je Phase in typ.phasen (Beschreibung dort). Er geht auf die
  // nächste Figur zu und greift alle abklingzeit Ticks an: reihum das nächste Muster der "folge" (Feld "folgeNr" zählt mit). Ein Muster
  // aus mehreren Salven läuft als "serie" ({ i: Stelle in der Folge, rest: übrige Salven, takt, winkel, luecke }). Jeder stossAlle-te
  // Angriff ersetzt das Muster durch einen Ansturm ("stoss": "zielen" -> "sturm" -> "erholen" -> null, in der Richtung, die er beim
  // Zielen gemerkt hat). Beim Wechsel in eine neue Phase bricht die Serie ab, er ist schutzDauer Ticks unverwundbar ("schutz" zählt
  // herunter) und wirft große Ringe. Jedes Geschoss trägt die Art seines Musters ("muster", fürs Zeichnen).
  // Helfer: alle rufAlle Ticks ("rufIn") kündigt er Helfer an ("ruf": { ticks, orte }), nach rufVorlauf Ticks kommen sie als
  // "neueGegner" ([{ typ, x, y }]; die ids vergibt bewegeGegner). ctx: zufall, thema (Schlüssel in THEMEN), helfer (Zahl lebender Helfer).
  function glocke(raum, g, typ, spieler, ctx) {
    const maximum = g.lebenMax === undefined ? typ.leben : g.lebenMax; // im Koop mehr Leben (koopFaktor)
    const phase = glockenPhase(typ, g.leben, maximum);
    const p = typ.phasen[phase];
    const ziel = naechsteFigur(g, spieler);
    let zufall = ctx.zufall;
    const zieh = () => { const z = zufallszahl(zufall); zufall = z.stand; return z.wert; };
    const wechsel = g.phase !== undefined && g.phase !== phase;
    const herunter = (wert, start, deckel) => Math.min(wert === undefined || wert === null ? start : Math.max(0, wert - 1), deckel);
    const geschosse = [];
    const schussXY = (cx, cy, tempo, muster) => geschosse.push({ x: g.x, y: g.y, vx: cx * tempo, vy: cy * tempo,
                                                               radius: typ.geschossRadius, schaden: typ.schaden, von: "gegner", muster });
    const schuss = (winkel, tempo, muster) => schussXY(kosinus(winkel), sinus(winkel), tempo, muster);
    const ring = (n, versatz, tempo, muster) => { for (let k = 0; k < n; k++) schuss(((versatz + k) / n) * 2 * Math.PI, tempo, muster); };
    let angriffe = g.angriffe || 0;
    let folgeNr = g.folgeNr || 0;
    let abklingzeit = herunter(g.abklingzeit, typ.ersterAngriff, wechsel ? p.abklingzeit : Infinity); // beim Phasenwechsel gilt gleich die kürzere Wartezeit, sonst keine Kappung (die Pause nach der Finale-Serie bleibt)
    let rufIn = p.rufAlle ? herunter(g.rufIn, typ.rufErste, p.rufAlle) : 0;
    let schutz = Math.max(0, (g.schutz || 0) - 1);
    let stoss = g.stoss || null;
    let stossTicks = g.stossTicks || 0;
    let richtung = g.richtung || null;
    let serie = g.serie || null;
    let ruf = g.ruf || null;
    let serien = g.serien || 0; // Zahl der begonnenen Serien mit Lücke (im Koop wechselt das Ziel der Lücke reihum)
    let neueGegner = [];
    let pos = { x: g.x, y: g.y };
    const lebende = spieler.filter(lebt);

    // Neue Phase: Serie und Ansturm enden, kurze Schutzpause mit großem Ring
    if (wechsel) {
      serie = null;
      ruf = null; // ein angekündigter Helfer gehört zur alten Phase (Helfer gibt es nur in der ersten)
      stoss = null;
      stossTicks = 0;
      schutz = typ.schutzDauer;
      if (p.eintrittRing) ring(p.eintrittRing, zieh(), typ.schutzGeschossTempo, "eintritt");
    }
    // Serie: alle takt Ticks eine Salve; Spirale, Ringe mit Lücke und Finale unterscheiden sich in dem, was eine Salve wirft
    if (serie && !(p.folge[serie.i] && p.folge[serie.i].zahl)) serie = null; // Sicherung: eine Serie aus einer anderen Phase gibt es hier nicht
    if (serie) {
      const takt = serie.takt - 1;
      if (takt > 0) serie = { ...serie, takt };
      else {
        const f = p.folge[serie.i];
        const nr = f.zahl - serie.rest; // Nummer dieser Salve, von 0 an
        let weiter = { ...serie, rest: serie.rest - 1, takt: f.takt };
        if (f.art === "spirale") {
          for (let k = 0; k < f.arme; k++) schuss(serie.winkel + (k / f.arme) * 2 * Math.PI, p.geschossTempo, "spirale");
          if (f.gegenlauf) for (let k = 0; k < f.arme; k++) schuss(-serie.winkel + ((k + 0.5) / f.arme) * 2 * Math.PI, p.geschossTempo, "gegenlauf");
          weiter = { ...weiter, winkel: serie.winkel + f.drehung };
        } else if (f.art === "netz") { // Reihe quer zur Flugrichtung (Ux, Uy), Bälle im Abstand f.abstand, in der Mitte der Lücke fehlen alle näher als lueckeBreite / 2 (Lücke in Kacheln quer)
          for (let k = -f.halbe; k <= f.halbe; k++) {
            const q = k * f.abstand;
            if (Math.abs(q - serie.luecke) < f.lueckeBreite / 2) continue;
            const x = g.x - serie.uy * q, y = g.y + serie.ux * q;
            if (stoesstAn(raum, x, y, typ.geschossRadius)) continue; // außerhalb des Raums oder in einer festen Kachel: dort startet kein Ball
            if (lebende.some((l) => laengeXY(l.x - x, l.y - y) < l.radius + typ.geschossRadius + NETZ_SICHERHEIT)) continue; // nie direkt auf eine Figur: kein Treffer ohne Vorwarnung
            geschosse.push({ x, y, vx: serie.ux * p.geschossTempo * (f.tempo || 1), vy: serie.uy * p.geschossTempo * (f.tempo || 1), radius: typ.geschossRadius, schaden: typ.schaden, von: "gegner", muster: "netz" });
          }
          if (f.quer) { // Kreuznetz: zweite Reihe quer dazu (Richtung (-Uy, Ux), wechselt je Salve die Seite), Lücke gemessen entlang der Richtung zur Figur; die Figur ist nur in der gemeinsamen Lücke beider Reihen sicher
            const seite = nr % 2 === 0 ? 1 : -1;
            const mitteQuer = ziel ? (ziel.x - g.x) * serie.ux + (ziel.y - g.y) * serie.uy + serie.luecke2 : serie.luecke2;
            for (let k = -f.halbe; k <= f.halbe; k++) {
              const q = k * f.abstand;
              if (Math.abs(q - mitteQuer) < f.quer.lueckeBreite / 2) continue;
              const x = g.x + serie.ux * q, y = g.y + serie.uy * q;
              if (stoesstAn(raum, x, y, typ.geschossRadius)) continue;
              if (lebende.some((l) => laengeXY(l.x - x, l.y - y) < l.radius + typ.geschossRadius + NETZ_SICHERHEIT)) continue;
              geschosse.push({ x, y, vx: -serie.uy * seite * p.geschossTempo * (f.tempo || 1), vy: serie.ux * seite * p.geschossTempo * (f.tempo || 1), radius: typ.geschossRadius, schaden: typ.schaden, von: "gegner", muster: "netzquer" });
            }
          }
          const b = f.begleitung; // Bälle zur gleichen Zeit auf die Figur (jede alle-te Salve): sie treiben die Figur aus der Lücke; nie bei einer Figur, die dem Start zu nah ist
          if (b && ziel && nr % b.alle === 0 && !lebende.some((l) => laengeXY(l.x - g.x, l.y - g.y) < l.radius + b.radius + NETZ_SICHERHEIT)) {
            const d = laengeXY(ziel.x - g.x, ziel.y - g.y), bx = d > 0 ? (ziel.x - g.x) / d : 1, by = d > 0 ? (ziel.y - g.y) / d : 0;
            for (let k = 0; k < b.n; k++) {
              const a = (k - (b.n - 1) / 2) * b.winkel, c = kosinus(a), w = sinus(a), tempo = p.geschossTempo * b.tempo;
              geschosse.push({ x: g.x, y: g.y, vx: (bx * c - by * w) * tempo, vy: (bx * w + by * c) * tempo, radius: b.radius, schaden: typ.schaden, von: "gegner", muster: "ball", prall: b.prall });
            }
          }
          const hin = Math.floor(nr / f.lueckeUmkehr) % 2 === 0 ? 1 : -1;
          weiter = { ...weiter, luecke: serie.luecke + hin * f.lueckeSchritt };
          if (f.quer) weiter = { ...weiter, luecke2: serie.luecke2 + (Math.floor(nr / f.quer.lueckeUmkehr) % 2 === 0 ? 1 : -1) * f.quer.lueckeSchritt };
        } else {
          // Ringe und Finale richten sich nach der Lücke: die Richtung zur Figur beim Start, gedreht um "luecke" (Bogenmaß)
          const drehe = (ux, uy, a) => { const c = kosinus(a), w = sinus(a); return { x: ux * c - uy * w, y: ux * w + uy * c }; };
          const mitte = drehe(serie.ux, serie.uy, serie.luecke);
          const geschoss = (v, tempo, muster) => schussXY(v.x, v.y, tempo, muster);
          if (f.art === "luecken") {
            const schritt = (2 * Math.PI) / f.n; // fehlen luecke Geschosse nebeneinander: die Nachbarn der Lücke stehen (luecke + 1) / 2 Schritte neben ihrer Mitte
            for (let k = 0; k < f.n - f.luecke; k++) geschoss(drehe(mitte.x, mitte.y, ((f.luecke + 1) / 2 + k) * schritt), p.geschossTempo, "luecken");
            weiter = { ...weiter, luecke: serie.luecke + f.drehung };
          } else { // "finale": alle Ebenen lassen dieselbe Lücke frei (Skalarprodukt mit der Mitte der Lücke gegen den Kosinus der halben Breite)
            const grenze = kosinus(f.lueckeHalb);
            const frei = (v) => v.x * mitte.x + v.y * mitte.y <= grenze;
            for (let k = 0; k < f.arme; k++) {
              const a = serie.winkel + (k / f.arme) * 2 * Math.PI, b = -serie.winkel + ((k + 0.5) / f.arme) * 2 * Math.PI;
              const va = { x: kosinus(a), y: sinus(a) }, vb = { x: kosinus(b), y: sinus(b) };
              if (frei(va)) geschoss(va, p.geschossTempo, "spirale");
              if (frei(vb)) geschoss(vb, p.geschossTempo, "gegenlauf");
            }
            if (nr % f.ringAlle === 0) for (let k = 0; k < f.n; k++) { const v = drehe(mitte.x, mitte.y, (k / f.n) * 2 * Math.PI); if (frei(v)) geschoss(v, p.geschossTempo * f.ringTempo, "luecken"); }
            const hin = Math.floor(nr / f.lueckeUmkehr) % 2 === 0 ? 1 : -1; // wandert erst in die eine, dann in die andere Richtung
            weiter = { ...weiter, winkel: serie.winkel + f.drehung, luecke: serie.luecke + hin * f.lueckeSchritt };
          }
        }
        serie = weiter.rest > 0 ? weiter : null;
        if (!serie && f.pause) abklingzeit = Math.max(abklingzeit, f.pause); // Pause nach der Serie: Zeit, zur neuen Lücke zu wechseln
      }
    }
    // Schutzpause: zur Hälfte ein zweiter großer Ring (versetzt)
    if (schutz > 0 && schutz === Math.floor(typ.schutzDauer / 2) && p.eintrittRing) ring(p.eintrittRing, 0.5, typ.schutzGeschossTempo, "eintritt");
    // Helfer: erst ankündigen, dann erscheinen lassen
    if (ruf) {
      const ticks = ruf.ticks - 1;
      if (ticks > 0) ruf = { ...ruf, ticks };
      else {
        let platz = typ.maxHelfer - ctx.helfer; // Sicherung: Beim Ankündigen war genug Platz, und nur die Glocke ruft Helfer, daher greift sie normal nie. Die Figur kann sich aber bewegt haben (das prüft die Abstandsbedingung unten)
        for (const ort of ruf.orte) {
          if (platz > 0 && lebende.every((s) => laengeXY(s.x - ort.x, s.y - ort.y) >= typ.helferAbstand)) { neueGegner.push(ort); platz--; }
        }
        ruf = null;
      }
    } else if (p.rufAlle && rufIn === 0 && ctx.helfer < typ.maxHelfer) {
      const frei = [];
      for (let j = 0; j < raum.hoehe; j++) {
        for (let i = 0; i < raum.breite; i++) {
          const zeichen = raum.kacheln[j][i];
          const mitte = { x: i + 0.5, y: j + 0.5 };
          if (istFest(raum, i, j) || "TXt".includes(zeichen)) continue;
          if (lebende.some((s) => laengeXY(s.x - mitte.x, s.y - mitte.y) < typ.helferAbstand)) continue;
          if (laengeXY(g.x - mitte.x, g.y - mitte.y) < typ.radius + 1.5) continue; // nicht in der Glocke
          frei.push(mitte);
        }
      }
      const orte = [];
      for (let n = Math.min(p.rufZahl, typ.maxHelfer - ctx.helfer); n > 0 && frei.length > 0; n--) {
        const ort = frei.splice(Math.floor(zieh() * frei.length), 1)[0];
        orte.push({ typ: ziehGewichtet(zieh, THEMEN[ctx.thema].gegner), x: ort.x, y: ort.y });
      }
      if (orte.length > 0) { ruf = { ticks: typ.rufVorlauf, orte }; rufIn = p.rufAlle; }
    }

    if (stoss) {
      stossTicks -= 1;
      if (stoss === "zielen") { if (stossTicks <= 0) { stoss = "sturm"; stossTicks = p.stossDauer; } }
      else if (stoss === "sturm") {
        const r = richtung;
        pos = geheAuf(raum, g, typ, { x: g.x + r.x * p.stossTempo, y: g.y + r.y * p.stossTempo }, p.stossTempo);
        const gebremst = laengeXY(pos.x - g.x, pos.y - g.y) < p.stossTempo - KAUM_FORTSCHRITT; // Wand
        if (stossTicks <= 0 || gebremst) { stoss = "erholen"; stossTicks = p.stossErholung; }
      } else if (stossTicks <= 0) { stoss = null; stossTicks = 0; }
    } else if (ziel) {
      pos = verfolger(raum, g, { ...typ, tempo: p.tempo }, spieler);
      const abstand = laengeXY(ziel.x - g.x, ziel.y - g.y);
      if (abklingzeit === 0 && schutz === 0 && !serie) {
        const ux = abstand > 0 ? (ziel.x - g.x) / abstand : 1, uy = abstand > 0 ? (ziel.y - g.y) / abstand : 0; // Richtung zur Figur als Einheitsvektor (ohne Winkelfunktion)
        abklingzeit = p.abklingzeit;
        angriffe += 1;
        if (p.stossAlle && angriffe % p.stossAlle === 0 && abstand > 0) { // Ansturm statt Muster
          stoss = "zielen";
          stossTicks = p.stossVorlauf;
          richtung = { x: (ziel.x - g.x) / abstand, y: (ziel.y - g.y) / abstand };
        } else {
          const i = folgeNr % p.folge.length;
          const f = p.folge[i];
          folgeNr += 1;
          if (f.art === "faecher") { // Fächer auf die Figur
            for (let k = 0; k < f.n; k++) { const a = (k - (f.n - 1) / 2) * f.winkel, c = kosinus(a), w = sinus(a); schussXY(ux * c - uy * w, ux * w + uy * c, p.geschossTempo, "faecher"); } // Einheitsvektor um a gedreht
          } else if (f.art === "ring") { // Ring mit zufälligem Drehwinkel
            ring(f.n, zieh(), p.geschossTempo, "ring");
          } else if (f.art === "baelle") { // Bälle im Fächer auf die Figur, sie prallen von den Wänden ab
            for (let k = 0; k < f.n; k++) {
              const a = (k - (f.n - 1) / 2) * f.winkel, c = kosinus(a), w = sinus(a), tempo = p.geschossTempo * f.tempo;
              geschosse.push({ x: g.x, y: g.y, vx: (ux * c - uy * w) * tempo, vy: (ux * w + uy * c) * tempo, radius: f.radius, schaden: typ.schaden, von: "gegner", muster: "ball", prall: f.prall });
            }
          } else if (f.art === "netz") { // Serie von Reihen mit Lücke: sie beginnt bei der Figur (im Koop reihum bei der nächsten lebenden)
            const l = lebende[serien % lebende.length], a = laengeXY(l.x - g.x, l.y - g.y);
            const dx = a > 0 ? (l.x - g.x) / a : 1, dy = a > 0 ? (l.y - g.y) / a : 0;
            serien += 1;
            serie = { i, rest: f.zahl, takt: 1, winkel: 0, luecke: (zieh() - 0.5) * 2 * f.streuung, ux: dx, uy: dy }; // die Lücke beginnt auf der Linie zur Figur (quer gemessen 0), nur um die Streuung versetzt
            if (f.quer) serie.luecke2 = (zieh() - 0.5) * 2 * f.streuung; // Kreuznetz: die zweite Lücke liegt um luecke2 neben dem Abstand, den die Figur gerade hat
          } else { // Serie mit zufälligem Startwinkel (Lücke); die erste Salve folgt im nächsten Tick
            const winkel = f.art === "luecken" ? 0 : zieh() * 2 * Math.PI;
            const luecke = f.art === "spirale" ? 0 : (zieh() - 0.5) * 2 * f.streuung; // die Lücke beginnt nahe der Figur: so kann sie sie erreichen
            let sx = ux, sy = uy;
            if (f.art !== "spirale") { // Koop: jede neue Serie mit Lücke zielt reihum auf die nächste lebende Figur (Figur 0, 1, 0, ...)
              const l = lebende[serien % lebende.length], a = laengeXY(l.x - g.x, l.y - g.y);
              if (a > 0) { sx = (l.x - g.x) / a; sy = (l.y - g.y) / a; }
              serien += 1;
            }
            serie = { i, rest: f.zahl, takt: 1, winkel, luecke, ux: sx, uy: sy };
          }
        }
      }
    }
    return { ...pos, phase, abklingzeit, angriffe, folgeNr, stoss, stossTicks, richtung, schutz, rufIn, ruf, serie, serien, geschosse, neueGegner, zufall };
  }

  // Länge des Zeiger-Strahls von (x, y) in Richtung (c, w) bis zur Außenwand des Raums (Innenwände halten ihn nicht auf: hinter ihnen ist man nicht sicher).
  function strahlLaenge(raum, x, y, c, w) {
    const inX = c > WINZIG ? (raum.breite - 1 - x) / c : c < -WINZIG ? (1 - x) / c : Infinity;
    const inY = w > WINZIG ? (raum.hoehe - 1 - y) / w : w < -WINZIG ? (1 - y) / w : Infinity;
    return Math.min(inX, inY);
  }
  // Flugrichtungen (Einheitsvektoren) eines Stundenschlags { zahl, versatz, ux, uy (Mitte der Lücke), halb }: ein halber Ring nach unten ohne die Geschosse in der Lücke.
  function ringRichtungen(ring) {
    const grenze = kosinus(ring.halb), liste = [];
    for (let k = 0; k < ring.zahl; k++) {
      const a = ((k + ring.versatz) / ring.zahl) * Math.PI, x = kosinus(a), y = sinus(a);
      if (x * ring.ux + y * ring.uy <= grenze) liste.push({ x, y });
    }
    return liste;
  }

  // Muster "turmuhr" (Endgegner von Schule 3, #76, #88): die Uhr steht fest (Position bleibt immer die des Raums). Phase aus den Leben wie bei der Glocke (glockenPhase).
  // Ablauf in Runden ("stufe"): "warte" (stufeTicks Ticks Pause, am Anfang ersterAngriff) -> "angriff" (der nächste Eintrag aus der "folge" der Phase mit allen Teilen "dazu", Feld
  // "angriff" mit art und t) -> "offen" (offen Ticks: nur jetzt ist das Ziffernblatt ungeschützt, "schutz" ist 0, sonst 1 und treffe richtet nichts aus; es laufen die Teile "dabei",
  // angriff.art ist dann "offen") -> "warte". Beim Phasenwechsel bricht das Muster ab, die Klappe ist wechselPause Ticks zu ("ansage" zählt für die Anzeige herunter), angekündigte
  // Glockenschatten bleiben, ein angekündigter Stundenschlag verfällt.
  // Gefahren (siehe gefahrZonen): "glocken" ([{ x, y, vor, rest }]: vor zählt bis zum Schlag, danach rest Ticks Schlag); Zeiger in angriff.haende ([{ a (Winkel), da, ende, anteil, laenge,
  // vor, weg (die Abschnitte danach) }]: vor > 0 nur Warnlinie); "ringe" ([{ vor, ... siehe ringRichtungen, tempo }]: bei vor 0 fliegen die Geschosse los, Muster "stunde").
  // "tuer" ([{ seite ("W" oder "O"), ticks }]) kündigt ein Zahnrad an der Seitentür an. Zahnräder kommen als neueGegner (felder.richtung).
  function turmuhr(raum, g, typ, spieler, ctx) {
    const maximum = g.lebenMax === undefined ? typ.leben : g.lebenMax;
    const phase = glockenPhase(typ, g.leben, maximum);
    const p = typ.phasen[phase];
    const wechsel = g.phase !== undefined && g.phase !== phase;
    const lebende = spieler.filter(lebt);
    let zufall = ctx.zufall;
    const zieh = () => { const z = zufallszahl(zufall); zufall = z.stand; return z.wert; };
    let stufe = g.stufe || "warte";
    let stufeTicks = g.stufeTicks === undefined ? typ.ersterAngriff : g.stufeTicks;
    let folgeNr = g.folgeNr || 0;
    let angriff = g.angriff || null;
    let zielNr = g.zielNr || 0; // zählt Glocken und Stundenschläge: im Koop zielt jeder reihum auf die nächste lebende Figur
    let zahnradNr = g.zahnradNr || 0; // zählt die Zahnräder: abwechselnd links und rechts
    let zeigerNr = g.zeigerNr || 0; // zählt die Zeiger-Muster: abwechselnd von links und von rechts
    let dauerIn = g.dauerIn || 0;
    let ansage = Math.max(0, (g.ansage || 0) - 1);
    let tuer = (g.tuer || []).map((t) => ({ ...t, ticks: t.ticks - 1 }));
    let glocken = (g.glocken || []).map((b) => (b.vor > 0 ? { ...b, vor: b.vor - 1 } : { ...b, rest: b.rest - 1 })).filter((b) => b.rest > 0);
    let ringe = (g.ringe || []).map((r) => ({ ...r, vor: r.vor - 1 }));
    const geschosse = [];
    const neueGegner = [];
    const werfeGlocke = (streuung) => {
      if (lebende.length === 0 || glocken.length >= typ.glockenMax) return;
      const l = lebende[zielNr % lebende.length];
      zielNr += 1;
      let x = l.x, y = l.y;
      if (streuung > 0) {
        const dx = (zieh() - 0.5) * 2 * streuung, dy = (zieh() - 0.5) * 2 * streuung;
        if (!stoesstAn(raum, x + dx, y + dy, 0.3)) { x += dx; y += dy; } // in einer Wand schlägt sie bei der Figur zu
      }
      glocken.push({ x, y, vor: typ.glockenVorlauf, rest: typ.glockenDauer });
    };
    // Ein Abschnitt des Wegs einer Hand: beginnt mit der Warnlinie an seinem Anfang (vor Ticks) und fegt dann bis zu seinem Ende
    const abschnitt = (h, vor) => {
      const [von, bis] = h.weg[0];
      return { ...h, a: von, da: bis < von ? -h.tempo : h.tempo, ende: bis, vor, weg: h.weg.slice(1) };
    };
    const mitLaenge = (h) => ({ ...h, laenge: strahlLaenge(raum, g.x, g.y, kosinus(h.a), sinus(h.a)) * h.anteil });
    const neueHaende = (f) => {
      const gespiegelt = zeigerNr % 2 === 0; // der erste Zeiger-Angriff beginnt links (180 Grad), der nächste rechts (0 Grad), und so weiter
      zeigerNr += 1;
      return f.haende.map((h) => {
        const punkte = h.weg.map((teil) => teil.slice());
        for (let k = 1; k < punkte.length; k++) { const d = (zieh() - 0.5) * 2 * typ.zeigerStreuung; punkte[k - 1][1] += d; punkte[k][0] += d; } // Umkehr- und Sprungpunkte schwanken
        const weg = punkte.map((teil) => teil.map((b) => (gespiegelt ? 1 - b : b) * Math.PI));
        return mitLaenge(abschnitt({ weg, tempo: h.tempo, anteil: h.anteil }, typ.zeigerVorlauf));
      });
    };
    const bewegeHand = (h) => {
      if (h.vor > 0) return { ...h, vor: h.vor - 1 };
      const neu = { ...h, a: h.a + h.da };
      if (h.da < 0 ? neu.a > h.ende : neu.a < h.ende) return mitLaenge(neu);
      return h.weg && h.weg.length > 0 ? mitLaenge(abschnitt(h, typ.zeigerWende)) : null; // Umkehr oder Sprung: neue Warnlinie; sonst ist die Hand fertig
    };
    // Alle Teile eines Angriffs einen Tick weiter (t: Tick des Angriffs, von 1 an). Liefert den neuen Angriff; "fertig" ist wahr, wenn alle Teile vorbei sind (Teile ohne n enden nie).
    const schritt = (teile, alt) => {
      const t = alt.t + 1;
      let haende = (alt.haende || []).map(bewegeHand).filter(Boolean);
      let fertig = true;
      for (const f of teile) {
        const u = t - (f.ab || 0); // Tick dieses Teils, von 1 an
        const takt = f.takt || 1, n = f.n === undefined ? Infinity : f.n;
        const nr = u >= 1 && (u - 1) % takt === 0 && (u - 1) / takt < n ? (u - 1) / takt : -1; // jetzt ist die Nummer nr dran (von 0 an)
        if (f.art === "zeiger") {
          if (u === 1) haende = haende.concat(neueHaende(f));
          if (u < 1) fertig = false;
        } else if (f.art === "glocken") {
          if (nr >= 0) werfeGlocke(nr > 0 ? f.streuung : 0);
          if (u < (n - 1) * takt + 1 + typ.glockenVorlauf + typ.glockenDauer) fertig = false;
        } else if (f.art === "ring") {
          if (nr >= 0 && lebende.length > 0) {
            const l = lebende[zielNr % lebende.length], d = laengeXY(l.x - g.x, l.y - g.y);
            zielNr += 1;
            const dreh = (zieh() - 0.5) * 2 * typ.ringStreuung, c = kosinus(dreh), w = sinus(dreh), ux = d > 0 ? (l.x - g.x) / d : 0, uy = d > 0 ? (l.y - g.y) / d : 1;
            ringe.push({ vor: typ.ringVorlauf, zahl: f.zahl, versatz: zieh(), ux: ux * c - uy * w, uy: ux * w + uy * c, halb: f.lueckeHalb, tempo: f.tempo });
          }
          if (u < (n - 1) * takt + 1 + typ.ringVorlauf) fertig = false;
        } else { // zahnraeder
          if (nr >= 0) { tuer.push({ seite: zahnradNr % 2 === 0 ? "W" : "O", ticks: typ.tuerVorlauf }); zahnradNr += 1; }
          if (u < (n - 1) * takt + 1 + typ.tuerVorlauf + f.nachlauf) fertig = false;
        }
      }
      return { angriff: { ...alt, t, haende }, fertig: fertig && haende.length === 0 };
    };

    if (wechsel) {
      stufe = "warte";
      stufeTicks = typ.wechselPause;
      ansage = typ.wechselPause;
      angriff = null;
      tuer = [];
      ringe = [];
      dauerIn = p.dauerGlocken ? p.dauerGlocken.alle : 0;
    }

    // Zahnräder an den Seitentüren: nach der Warnung erscheint das Zahnrad (nie auf einer Figur, nie mehr als maxHelfer)
    const rest = [];
    let helfer = ctx.helfer;
    for (const t of tuer) {
      if (t.ticks > 0) { rest.push(t); continue; }
      const x = t.seite === "W" ? 1.5 : raum.breite - 1.5, y = raum.hoehe / 2 + 0.5;
      if (helfer < typ.maxHelfer && !stoesstAn(raum, x, y, GEGNERTYPEN.zahnrad.radius) && lebende.every((l) => laengeXY(l.x - x, l.y - y) >= typ.helferAbstand)) {
        neueGegner.push({ typ: "zahnrad", x, y, felder: { richtung: { x: t.seite === "W" ? 1 : -1, y: 0 } } });
        helfer += 1;
      }
    }
    tuer = rest;

    if (stufe === "warte") {
      stufeTicks -= 1;
      if (stufeTicks <= 0) {
        angriff = { art: p.folge[folgeNr % p.folge.length].art, nr: folgeNr, t: 0, haende: [] };
        folgeNr += 1;
        stufe = "angriff";
      }
    } else if (stufe === "angriff") {
      const f = p.folge[angriff.nr % p.folge.length];
      const s = schritt([f].concat(f.dazu || []), angriff);
      angriff = s.angriff;
      if (s.fertig) { stufe = "offen"; stufeTicks = p.offen; angriff = null; }
    } else {
      angriff = schritt(p.dabei, angriff || { art: "offen", t: 0, haende: [] }).angriff;
      stufeTicks -= 1;
      if (stufeTicks <= 0) { stufe = "warte"; stufeTicks = p.pause; angriff = null; }
    }

    if (p.dauerGlocken) { // Phase 3: Dauer-Glockenschläge (jede mit voller Vorwarnung)
      dauerIn = Math.max(0, dauerIn - 1);
      if (dauerIn === 0) { werfeGlocke(p.dauerGlocken.streuung); dauerIn = p.dauerGlocken.alle; }
    } else dauerIn = 0;

    for (const r of ringe) if (r.vor <= 0) for (const v of ringRichtungen(r)) geschosse.push({ x: g.x, y: g.y, vx: v.x * r.tempo, vy: v.y * r.tempo, radius: typ.geschossRadius, schaden: typ.schaden, von: "gegner", muster: "stunde" });
    ringe = ringe.filter((r) => r.vor > 0);

    return { x: g.x, y: g.y, phase, stufe, stufeTicks, folgeNr, angriff, glocken, ringe, tuer, zielNr, zahnradNr, zeigerNr, dauerIn, ansage, schutz: stufe === "offen" ? 0 : 1, geschosse, neueGegner, zufall };
  }

  // Muster "zahnrad" (Helfer der Turmuhr, #76): rollt in x-Richtung (g.richtung), dreht an der Wand um und zieht mit hoehenAnteil mal Tempo zur Höhe der nächsten Figur.
  function zahnrad(raum, g, typ, spieler) {
    const r = g.richtung || { x: 1, y: 0 };
    const ziel = naechsteFigur(g, spieler);
    const dx = r.x * typ.tempo, dy = ziel && Math.abs(ziel.y - g.y) > typ.tempo ? (ziel.y > g.y ? 1 : -1) * typ.tempo * typ.hoehenAnteil : 0;
    const p = schiebe(raum, g.x, g.y, typ.radius, dx, 0);
    const q = schiebe(raum, p.x, p.y, typ.radius, 0, dy);
    const gebremst = Math.abs(p.x - g.x) < Math.abs(dx) * 0.5;
    return { x: q.x, y: q.y, richtung: gebremst ? { x: -r.x, y: 0 } : r };
  }

  // === Der Funktionator (#85, #97): Graphen, sicherer Weg, Muster, Ableiten, Phasengrenzen ===
  // Wert der Funktion f an der Stelle x (Einheiten des Koordinatensystems). Feld vx: der Graph ist um vx nach rechts gewandert (#117). Arten: "gerade" { m, b }: y = mx + b; "parabel" { a, h, k }: y = a(x − h)² + k;
  // "sinus" { a, b, d }: y = a·sin(bx) + d (eigener Sinus des Kerns); "hyperbel" { a, h, k }: y = a/(x − h) + k (an der Polstelle ±Infinity: graphPunkte trennt dort);
  // "potenz" { a, n }: y = a·xⁿ (nur Multiplikation; die Kette des Ableitens).
  function funktionWert(f, x) {
    if (f.vx) x -= f.vx;
    if (f.art === "gerade") return f.m * x + f.b;
    if (f.art === "parabel") return f.a * (x - f.h) * (x - f.h) + f.k;
    if (f.art === "sinus") return f.a * sinus(f.b * x) + f.d;
    if (f.art === "hyperbel") return f.a / (x - f.h) + f.k;
    if (f.art === "potenz") { let y = f.a; for (let k = 0; k < f.n; k++) y *= x; return y; }
    return NaN;
  }
  // Zahl als Text: Komma statt Punkt (die Werte kommen aus kurzen Listen in FUNKTIONATOR, z. B. 0,25)
  const zahlText = (v) => String(v).replace(".", ",");
  const MINUS = "\u2212";
  // "+ 3" / "− 3" hinter einem Term; nichts bei 0
  const LUECKE = "\u25a1"; // die fehlende Zahl beim Einsetzen (Wert null)
  const plusText = (v) => (v === null ? " + " + LUECKE : v === 0 ? "" : (v > 0 ? " + " : " " + MINUS + " ") + zahlText(Math.abs(v)));
  // Faktor vor einem Term: 1 → "", −1 → "−", sonst die Zahl mit Vorzeichen
  const faktorText = (v) => v === null ? LUECKE + "\u00b7" : (v < 0 ? MINUS : "") + (Math.abs(v) === 1 ? "" : zahlText(Math.abs(v)));
  const HOCH = ["", "", "\u00b2", "\u00b3"];
  // Die Gleichung als Text, z. B. "y = 2x − 3", "y = −0,5(x − 2)² + 4", "y = 2 sin(0,5x) + 1", "y = −2/(x − 1)", "y = 3x²" (echtes Minuszeichen, Komma als Dezimalzeichen)
  function funktionText(f) {
    if (f.art === "gerade") {
      if (f.m === 0) return "y = " + (f.b === null ? LUECKE : (f.b < 0 ? MINUS : "") + zahlText(Math.abs(f.b)));
      return "y = " + faktorText(f.m) + "x" + plusText(f.b);
    }
    if (f.art === "parabel") {
      const quadrat = f.h === 0 ? "x\u00b2" : "(x" + plusText(-f.h) + ")\u00b2";
      return "y = " + faktorText(f.a) + quadrat + plusText(f.k);
    }
    if (f.art === "sinus") {
      const a = faktorText(f.a);
      return "y = " + a + (a && a !== MINUS ? " " : "") + "sin(" + faktorText(f.b) + "x)" + plusText(f.d);
    }
    if (f.art === "hyperbel") return "y = " + (f.a < 0 ? MINUS : "") + zahlText(Math.abs(f.a)) + "/" + (f.h === 0 ? "x" : "(x" + plusText(-f.h) + ")") + plusText(f.k);
    if (f.art === "potenz") return "y = " + (f.a === 0 ? "0" : f.n === 0 ? zahlText(f.a) : faktorText(f.a) + "x" + HOCH[f.n]);
    return "y = ?";
  }

  // Graph als Punkteliste: tastet fn von xMin bis xMax ab (Abstand höchstens schritt) und liefert Streckenzüge [[{ x, y }, ...], ...] mit yMin <= y <= yMax.
  // Getrennt wird an Polstellen und Lücken: ist ein Wert nicht endlich (NaN, ±Infinity), oder passt die Mitte zwischen zwei Punkten nicht zur Strecke (sie weicht um mehr
  // als den halben Bereich ab: dort liegt eine Polstelle, z. B. 0,1/x zwischen −0,03 und 0,07), beginnt ein neuer Zug. Verlässt der Graph den Bereich, endet der Zug genau
  // am Rand (lineare Näherung zwischen den zwei Punkten), und kommt er zurück, beginnt der neue Zug dort. Allgemein für jede Funktion (Phase 2 braucht es für 1/x).
  function graphPunkte(fn, xMin, xMax, schritt, yMin, yMax) {
    const n = Math.max(1, Math.ceil((xMax - xMin) / schritt - WINZIG));
    const zuege = [];
    let zug = [];
    let vorher = null;
    const drin = (y) => y >= yMin && y <= yMax;
    const dazu = (p) => { if (!zug.length || p.x > zug[zug.length - 1].x) zug.push(p); };
    const ende = () => { if (zug.length >= 2) zuege.push(zug); zug = []; };
    const amRand = (a, b) => { // Schnitt der Strecke a–b mit dem Rand, den der äußere Punkt überschreitet
      const aussen = drin(a.y) ? b : a;
      const yr = aussen.y > yMax ? yMax : yMin;
      const t = (yr - a.y) / (b.y - a.y);
      return { x: a.x + t * (b.x - a.x), y: yr };
    };
    for (let k = 0; k <= n; k++) {
      const x = xMin + ((xMax - xMin) * k) / n;
      const p = { x, y: fn(x) };
      if (!Number.isFinite(p.y)) { ende(); vorher = null; continue; }
      if (vorher) {
        const mitte = fn((vorher.x + x) / 2);
        if (!Number.isFinite(mitte) || Math.abs(mitte - (vorher.y + p.y) / 2) > (yMax - yMin) / 2) { // Polstelle zwischen den Punkten
          ende();
          if (drin(p.y)) dazu(p);
          vorher = p;
          continue;
        }
        if (drin(vorher.y) && drin(p.y)) dazu(p);
        else if (drin(vorher.y)) { dazu(amRand(vorher, p)); ende(); }
        else if (drin(p.y)) { dazu(amRand(vorher, p)); dazu(p); }
      } else if (drin(p.y)) dazu(p);
      vorher = p;
    }
    ende();
    return zuege;
  }


  // Ursprung des Koordinatensystems im Raum (Spielkoordinaten): die Raummitte
  const funktionUrsprung = (raum) => ({ x: raum.breite / 2, y: raum.hoehe / 2 });
  // Achsen des Koordinatensystems im Raum (Phase 3 dreht es um winkel): ein Punkt (u, v) der Funktion liegt im Raum bei Ursprung + E·(u·c + v·s, u·s − v·c)
  // (c, s: Kosinus und Sinus des Winkels aus dem eigenen Sinus; bei 0 also x = Mitte + u, y = Mitte − v: y zeigt nach oben). Die Abbildung ist ihre eigene Umkehrung.
  const funktionAchsen = (f, winkel) => ({ E: (f && f.einheit) || FUNKTIONATOR.einheit, c: winkel ? kosinus(winkel) : 1, s: winkel ? sinus(winkel) : 0 });
  // Die Laserbahn der Funktion f im Raum: Streckenzüge in Spielkoordinaten. Ohne Drehung nur im Innenraum (ohne die Randwand); gedreht über die halbe Diagonale
  // des Innenraums in jede Richtung (was dann in der Wand liegt, trifft niemanden). f.einheit: eigener Maßstab (die Kette des Ableitens), sonst FUNKTIONATOR.einheit.
  function funktionKurven(f, raum, winkel) {
    const o = funktionUrsprung(raum), { E, c, s } = funktionAchsen(f, winkel);
    const fn = (x) => funktionWert(f, x);
    if (!winkel) {
      const zuege = graphPunkte(fn, (1 - o.x) / E, (raum.breite - 1 - o.x) / E, FUNKTIONATOR.abtastSchritt, (o.y - (raum.hoehe - 1)) / E, (o.y - 1) / E);
      return zuege.map((zug) => zug.map((p) => ({ x: o.x + p.x * E, y: o.y - p.y * E })));
    }
    const R = laengeXY(raum.breite - 2, raum.hoehe - 2) / 2 / E;
    const zuege = graphPunkte(fn, -R, R, FUNKTIONATOR.abtastSchritt, -R, R);
    return zuege.map((zug) => zug.map((p) => ({ x: o.x + E * (p.x * c + p.y * s), y: o.y + E * (p.x * s - p.y * c) })));
  }
  // Kleinster Abstand des Punkts p zu den Streckenzügen (Infinity ohne Strecke); bis kleiner als "genug" reicht es (dann wird nicht weiter gesucht)
  function abstandZuKurven(p, kurven, genug) {
    let best = Infinity;
    for (const zug of kurven) {
      for (let k = 1; k < zug.length; k++) {
        const a = zug[k - 1], b = zug[k], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
        const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
        const d = laengeXY(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
        if (d < best) { best = d; if (genug !== undefined && best < genug) return best; }
      }
    }
    return best;
  }
  // Abstand des Punkts p zur Fläche zwischen dem Graphen von f und der x-Achse (Phase 3, Explosion), gesucht nur bis "bis" Kacheln: liegt sie weiter weg, kommt Infinity.
  // Gerechnet im Koordinatensystem der Funktion (auch gedreht): senkrechte Streifen im Abstand flaecheSchritt von min(0, f(u)) bis max(0, f(u)).
  function flaecheAbstand(f, raum, winkel, p, bis) {
    const o = funktionUrsprung(raum), { E, c, s } = funktionAchsen(f, winkel);
    const dx = (p.x - o.x) / E, dy = (p.y - o.y) / E, u = dx * c + dy * s, v = dx * s - dy * c, m = bis / E;
    const n = Math.max(1, Math.ceil((2 * m) / FUNKTIONATOR.flaecheSchritt));
    let best = Infinity;
    for (let k = 0; k <= n; k++) {
      const us = u - m + (2 * m * k) / n, fy = funktionWert(f, us);
      if (!Number.isFinite(fy)) continue;
      const tief = Math.max(0, Math.min(0, fy) - v, v - Math.max(0, fy));
      const d = laengeXY(us - u, tief) * E;
      if (d < best) best = d;
    }
    return best <= bis ? best : Infinity;
  }
  // Abstand des Punkts p zur Strecke a–b
  function streckenAbstand(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
    return laengeXY(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  }
  // Lage des Bosses für die Prüfung: bahn (Phase 1: sicher nur unterhalb seiner Bahn), sonst boss (seine Stelle: dort und dicht daneben ist es nicht sicher),
  // ring (Phase 3: Mitte des Zahlenkreises, solange er da ist)
  function funktionLage(raum, g) {
    const typ = GEGNERTYPEN.funktionator, p = typ.phasen[g.phase] || typ.phasen[Object.keys(typ.phasen)[0]];
    return { bahn: !!p.bahn, boss: { x: g.x, y: g.y }, ring: p.ring && g.ringWinkel !== undefined ? { x: g.x, y: g.y } : null };
  }
  // Alle Lagen des Angriffs a ab jetzt (#117): [{ f, f2, winkel }], die erste ist die jetzige. Wandert der Graph (Feld "wander": Kacheln je Tick) oder dreht sich das System ("dreh":
  // Bogenmaß je Tick), kommen Lagen im Abstand wegSchritt dazu (beim Drehen am Rand des Raums gemessen), bis zum Ende des Lasers.
  function funktionLagen(raum, a) {
    const P = FUNKTIONATOR, w = a.winkel || 0, jetzt = { f: a.f, f2: a.f2, winkel: w };
    const ticks = a.stufe === "laser" ? a.ticks : a.laser || P.laserTicks;
    const weg = a.wander ? Math.abs(a.wander) * ticks : a.dreh ? Math.abs(a.dreh) * ticks * laengeXY(raum.breite - 2, raum.hoehe - 2) / 2 : 0;
    if (!weg) return [jetzt];
    const n = Math.max(1, Math.ceil(weg / P.wegSchritt)), aus = [jetzt];
    for (let k = 1; k <= n; k++) {
      const t = (ticks * k) / n;
      aus.push({ f: a.wander ? { ...a.f, vx: (a.f.vx || 0) + a.wander * t } : a.f, f2: a.f2, winkel: w + (a.dreh || 0) * t });
    }
    return aus;
  }
  // Ist der Angriff fair? angriff: { f, f2 (zweite Funktion, Phase 3), flaeche (true: die Fläche von f explodiert), winkel } oder einfach eine Funktion; lage: siehe funktionLage
  // (ohne Angabe: Phase 1); reichweite: eigener Wert statt FUNKTIONATOR.reichweite (schnelle Angriffe). Frei ist eine Kachel ohne Wand, Tisch und Tür (nicht im Boss und nicht im Zahlenkreis: dort steht man auf eigenes Risiko, er ist immer zu sehen).
  // Sicher ist eine freie Kachel, deren Mitte weit genug von beiden Graphen, der Explosionsfläche, dem Boss (Phase 1: unterhalb seiner Bahn) und dem Zahlenkreis liegt.
  // ok: genug sichere Kacheln, von jeder freien Kachel ist eine höchstens reichweite entfernt (auf gerader Linie, die weder den Boss noch den Zahlenkreis berührt),
  // und der Angriff bedroht mindestens mindestGefahr Kacheln (nicht nötig für die feste Kette des Ableitens, "kette": steht der Boss auf dem Graphen, bedroht er weniger).
  function funktionPruefung(raum, angriff, lage) {
    if (angriff.art && !angriff.f) angriff = { f: angriff };
    lage = lage || { bahn: true };
    const P = FUNKTIONATOR, w = angriff.winkel || 0;
    const kurven = funktionLagen(raum, angriff).flatMap((l) => [l.f, l.f2].filter(Boolean).flatMap((f) => funktionKurven(f, raum, l.winkel))); // #117: wandert oder dreht er, zählt der ganze Weg
    const treffer = P.laserBreite + SPIELER_RADIUS, abstand = treffer + P.sicherRand;
    const koerper = P.radius + SPIELER_RADIUS, kreis = P.ringRadius + P.zahlRadius + SPIELER_RADIUS;
    const imBoss = (m) => !lage.bahn && lage.boss && laengeXY(m.x - lage.boss.x, m.y - lage.boss.y) < koerper;
    const imKreis = (m) => lage.ring && laengeXY(m.x - lage.ring.x, m.y - lage.ring.y) < kreis;
    const frei = [], sichere = [];
    let gefaehrdet = 0;
    for (let j = 0; j < raum.hoehe; j++) {
      for (let i = 0; i < raum.breite; i++) {
        if (istFest(raum, i, j) || "TX".includes(raum.kacheln[j][i])) continue;
        const m = { x: i + 0.5, y: j + 0.5 };
        if (imBoss(m) || imKreis(m)) continue;
        frei.push(m);
        const d = abstandZuKurven(m, kurven, treffer); // genau, solange nicht getroffen (darunter reicht: gefährdet)
        const dF = angriff.flaeche ? flaecheAbstand(angriff.f, raum, w, m, SPIELER_RADIUS + P.sicherRand) : Infinity;
        if (d < treffer || dF < SPIELER_RADIUS) gefaehrdet++;
        let ok = d >= abstand && dF >= SPIELER_RADIUS + P.sicherRand;
        if (lage.bahn) ok = ok && m.y - SPIELER_RADIUS > P.bahnY + P.radius;
        else if (lage.boss) ok = ok && laengeXY(m.x - lage.boss.x, m.y - lage.boss.y) >= koerper + P.sicherRand;
        if (lage.ring) ok = ok && laengeXY(m.x - lage.ring.x, m.y - lage.ring.y) >= kreis + P.sicherRand;
        if (ok) sichere.push(m);
      }
    }
    const weit = angriff.reichweite || P.reichweite, r2 = weit * weit;
    const weg = (m, q) => (lage.bahn || !lage.boss || streckenAbstand(lage.boss, m, q) >= koerper) && (!lage.ring || streckenAbstand(lage.ring, m, q) >= kreis);
    const erreichbar = frei.every((m) => sichere.some((q) => (q.x - m.x) * (q.x - m.x) + (q.y - m.y) * (q.y - m.y) <= r2 && weg(m, q)));
    return { ok: erreichbar && sichere.length >= frei.length * (angriff.wander || angriff.dreh ? P.wegAnteil : P.sicherAnteil) && (angriff.kette || gefaehrdet >= P.mindestGefahr), sichere: sichere.length, gefaehrdet, frei: frei.length };
  }
  // Würde der Angriff gerade eine der Figuren treffen? (Stehenbleiben wird bestraft: die Angriffe zielen, siehe zielVersuche)
  function funktionZielt(raum, angriff, ziele) {
    const w = angriff.winkel || 0, kurven = [angriff.f, angriff.f2].filter(Boolean).flatMap((f) => funktionKurven(f, raum, w));
    const grenze = FUNKTIONATOR.laserBreite + SPIELER_RADIUS;
    return ziele.some((s) => abstandZuKurven(s, kurven, grenze) < grenze || (angriff.flaeche && flaecheAbstand(angriff.f, raum, w, s, SPIELER_RADIUS) < SPIELER_RADIUS));
  }
  // Eine Funktion der Art art aus den Listen in FUNKTIONATOR ziehen (Kern-Zufall ab Stand stand). Liefert { f, stand }.
  // ziel (eine Figur, Stehenbleiben wird bestraft): die Verschiebung nach oben oder unten (b, k oder d) wird nicht gezogen, sondern so gewählt, dass der Graph möglichst
  // durch die Figur geht (der nächste Wert der Liste; gerechnet im Koordinatensystem des Raums, gedreht um winkel). Der Zufall läuft genauso weiter.
  function funktionZiehen(art, stand, ziel, raum, winkel) {
    const P = FUNKTIONATOR;
    const aus = (liste) => { const z = zufallszahl(stand); stand = z.stand; return liste[Math.floor(z.wert * liste.length)]; };
    let f, liste, feld;
    if (art === "parabel") { f = { art, a: aus(P.parabeln.a), h: aus(P.parabeln.h), k: aus(P.parabeln.k) }; liste = P.parabeln.k; feld = "k"; }
    else if (art === "sinus") { f = { art, a: aus(P.sinus.a), b: aus(P.sinus.b), d: aus(P.sinus.d) }; liste = P.sinus.d; feld = "d"; }
    else if (art === "hyperbel") { f = { art, a: aus(P.hyperbel.a), h: aus(P.hyperbel.h), k: aus(P.hyperbel.k) }; liste = P.hyperbel.k; feld = "k"; }
    else { f = { art: "gerade", m: aus(P.geraden.m), b: aus(P.geraden.b) }; liste = P.geraden.b; feld = "b"; }
    if (ziel) {
      const o = funktionUrsprung(raum), { E, c, s } = funktionAchsen(f, winkel);
      const dx = (ziel.x - o.x) / E, dy = (ziel.y - o.y) / E, u = dx * c + dy * s, v = dx * s - dy * c;
      const soll = v - (funktionWert({ ...f, [feld]: 0 }, u)); // so viel fehlt bis zur Figur
      if (Number.isFinite(soll)) f = { ...f, [feld]: liste.reduce((best, w) => (Math.abs(w - soll) < Math.abs(best - soll) ? w : best), liste[0]) };
    }
    return { f, stand };
  }
  // Zieht eine faire Funktion der Art art aus dem Kern-Zufall (Stand stand). Liefert { f, stand }. lage: siehe funktionLage (ohne Angabe: Phase 1);
  // ziele: Figuren, auf die er zielt (die ersten zielVersuche Versuche reihum auf eine von ihnen, siehe funktionZiehen, und sie zählen nur, wenn die Funktion sie trifft).
  // Findet er nichts: in Phase 1 die Ersatzfunktion (sicher in jedem leeren Raum), sonst f = null (dann greift er nicht an: das ist immer sicher).
  function funktionWahl(raum, stand, art, lage, ziele, winkel = 0) {
    const P = FUNKTIONATOR;
    for (let n = 0; n < P.versuche; n++) {
      const ziel = ziele && ziele.length > 0 && n < P.zielVersuche ? ziele[n % ziele.length] : null;
      const z = funktionZiehen(art, stand, ziel, raum, winkel);
      stand = z.stand;
      if (ziel && !funktionZielt(raum, { f: z.f, winkel }, [ziel])) continue;
      if (funktionPruefung(raum, { f: z.f, winkel, reichweite: lage && lage.reichweite }, lage).ok) return { f: z.f, stand };
    }
    if (lage && !lage.bahn) return { f: null, stand };
    return { f: P.ersatz[art === "parabel" ? "parabel" : "gerade"], stand };
  }
  // Phase 3: zwei faire Funktionen zugleich (Arten arten[0], arten[1]) im gedrehten System (winkel); mit explosion explodiert die Fläche der ersten. Die erste zielt reihum
  // auf eine Figur, die zweite auf die nächste (allein: dieselbe). Liefert { angriff, stand } (angriff = null: nichts Faires gefunden).
  function funktionPaar(raum, stand, arten, lage, ziele, winkel, explosion) {
    const P = FUNKTIONATOR;
    for (let n = 0; n < (explosion ? P.explosionVersuche : P.versuche); n++) {
      const zielt = ziele && ziele.length > 0 && n < P.zielVersuche;
      const z1 = funktionZiehen(arten[0], stand, zielt ? ziele[n % ziele.length] : null, raum, winkel);
      const z2 = funktionZiehen(arten[1], z1.stand, zielt ? ziele[(n + 1) % ziele.length] : null, raum, winkel);
      stand = z2.stand;
      const angriff = { f: z1.f, f2: z2.f, winkel, ...(explosion ? { flaeche: true } : {}) };
      if (zielt && !funktionZielt(raum, angriff, ziele)) continue;
      if (funktionPruefung(raum, angriff, lage).ok) return { angriff, stand };
    }
    return { angriff: null, stand };
  }
  // Phase 2: ein Zielort für den Teleport (Kachelmitte, nicht an der Wand, nicht nahe der Raummitte mit dem Kern, nicht dicht am alten Platz und mindestens teleportAbstand
  // von jeder lebenden Figur). Liefert { ziel (oder null), stand }.
  function teleportZiel(raum, g, spieler, stand) {
    const P = FUNKTIONATOR, o = funktionUrsprung(raum), r = GEGNERTYPEN.funktionator.radius;
    const lebende = spieler.filter(lebt), orte = [];
    for (let j = 0; j < raum.hoehe; j++) {
      for (let i = 0; i < raum.breite; i++) {
        const c = { x: i + 0.5, y: j + 0.5 };
        if (c.x < P.teleportRand || c.x > raum.breite - P.teleportRand || c.y < P.teleportRand || c.y > raum.hoehe - P.teleportRand) continue;
        if (stoesstAn(raum, c.x, c.y, r) || laengeXY(c.x - o.x, c.y - o.y) < P.kernAbstand || laengeXY(c.x - g.x, c.y - g.y) < P.kernAbstand) continue;
        if (lebende.some((s) => laengeXY(s.x - c.x, s.y - c.y) < P.teleportAbstand)) continue;
        orte.push(c);
      }
    }
    if (orte.length === 0) return { ziel: null, stand };
    const z = zufallszahl(stand);
    return { ziel: orte[Math.floor(z.wert * orte.length)], stand: z.stand };
  }
  // Platz für einen gerufenen Helfer neben dem Boss (feste Reihenfolge, nicht in der Wand, mindestens teleportMin von jeder Figur), sonst null
  function helferOrt(raum, pos, spieler) {
    const r = GEGNERTYPEN.geteilt.radius;
    for (const [dx, dy] of [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6], [1.2, 1.2], [-1.2, 1.2]]) {
      const x = pos.x + dx, y = pos.y + dy;
      if (!stoesstAn(raum, x, y, r) && spieler.every((s) => !lebt(s) || laengeXY(s.x - x, s.y - y) >= FUNKTIONATOR.teleportMin)) return { x, y };
    }
    return null;
  }
  // Phase 3: die Zahlen im Kreis um den Boss ([{ x, y, radius, wert }]); leer, solange der Kreis nicht da ist (Feld ringWinkel)
  function funktionatorZahlen(g) {
    const P = FUNKTIONATOR;
    if (g.typ !== "funktionator" || g.ringWinkel === undefined || g.ringLeer > 0) return []; // ringLeer (#117): die Zahlen sind weggeflogen
    return P.zahlWerte.map((wert, k) => {
      const a = g.ringWinkel + (ZWEI_PI * k) / P.zahlen;
      return { x: g.x + kosinus(a) * P.ringRadius, y: g.y + sinus(a) * P.ringRadius, radius: P.zahlRadius, wert };
    });
  }

  // Muster "funktionator" (#85, #97). Bewegung: Phase 1 oben auf der Bahn (y = bahnY) hin und her ("pendel": +1 nach rechts, −1 nach links), Wende vor randX oder einer festen
  // Kachel. Phase 2 steht er still und teleportiert sich in jeder Pause ("teleport": { x, y, ticks }: der Zielort ist teleportVorlauf Ticks zu sehen; steht dann eine Figur
  // näher als teleportMin daran, bleibt er, wo er ist). Phase 3 schwebt er in die Raummitte ("schwebt": ohne Berührung) und bleibt dort; dann kreisen die Zahlen ("ringWinkel"),
  // und in den Pausen dreht sich das Koordinatensystem ("winkel"). "verankert": nichts schiebt ihn weg (siehe bewegeGegner).
  // Angriff (Feld "angriff": { stufe, ticks, nr, art, f, f2, flaeche, winkel, knall, warn, laser, wander, dreh, selbst, falsch }): "pause" (am Anfang ersterAngriff Ticks) ->
  // "warnen" (Gleichung und dünne Warnlinie, mit Fläche auch die Schraffur) -> "laser" (Schaden, siehe funktionatorTrifft; die Fläche explodiert die ersten explosionTicks, "knall")
  // -> "pause" -> nächster Schritt aus der "folge" der Phase ("runde" zählt, siehe FUNKTIONATOR). warn und laser: Dauer bei schnellen Angriffen (sonst warnTicks, laserTicks).
  // "einsetzen" beginnt mit der Stufe "wahl" (Felder karten, feld, f ohne Zahl), "muede" ist eine eigene Stufe ohne Angriff. "ableitung" ruft den leuchtenden Kern, dann kommt die
  // Kette (Feld "kette": Stelle in FUNKTIONATOR.kette; die Treffer auf den Kern wertet funktionatorKette aus), bis der Kern weg ist. Hände: Feld "hand" (siehe handSchritt).
  // Nach Explosion und Klausur nimmt er doppelten Schaden ("doppelt", siehe treffe). In Phase 2 ruft er nach jedem Angriff einen Helfer ("helferNr" wählt reihum Plus oder Geteilt).
  // Ist nichts Faires zu finden, fällt der Schritt aus (kein Angriff ist immer sicher). "schutz" zählt die Unverwundbarkeit nach dem Phasenwechsel herunter; solange beginnt kein
  // Angriff. Den Phasenwechsel selbst macht funktionatorGrenzen.
  // Ein fairer wandernder ("sinus", "hyperbel") oder sich drehender Angriff (#117): je Aufruf wegVersuche Versuche (die Prüfung des ganzen Wegs ist teuer, darum über mehrere Ticks
  // verteilt). Liefert { angriff (oder null), stand }.
  function funktionWeg(raum, stand, schritt, art, lage, ziele, winkel) {
    const P = FUNKTIONATOR;
    for (let n = 0; n < P.wegVersuche; n++) {
      const ziel = ziele && ziele.length > 0 ? ziele[n % ziele.length] : null;
      const z = funktionZiehen(art, stand, ziel, raum, winkel), seite = zufallszahl(z.stand), r = seite.wert < 0.5 ? -1 : 1;
      stand = seite.stand;
      const a = { f: z.f, winkel, ...(schritt === "drehen" ? { dreh: (r * P.drehWeg) / P.laserTicks } : { wander: (r * P.wanderWeg) / P.laserTicks }) };
      if (funktionPruefung(raum, a, lage).ok) return { angriff: a, stand };
    }
    return { angriff: null, stand };
  }
  // Einsetzen (#117): eine Gleichung mit fehlender Zahl und drei Zahlen auf dem Boden, von denen genau eine den Graphen durch den Boss führt; die zwei falschen sind fair
  // (die richtige trifft nur ihn).
  // Liefert { angriff: { f, feld, karten: [{ x, y, wert, richtig }] } (oder null), stand }.
  function funktionEinsetzen(raum, stand, lage, ziele, liegt = []) {
    const P = FUNKTIONATOR, o = funktionUrsprung(raum), b = lage.boss, u = b.x - o.x, v = o.y - b.y;
    const wurf = (n) => { const z = zufallszahl(stand); stand = z.stand; return Math.floor(z.wert * n); };
    for (let n = 0; n < P.wegVersuche; n++) {
      const E = P.einsetzen[wurf(P.einsetzen.length)], andere = E.art === "gerade" ? P.geraden : P.parabeln, f = { art: E.art };
      for (const k in andere) f[k] = andere[k][wurf(andere[k].length)];
      if (E.feld !== "b" && E.feld !== "k") { // Steigung oder Faktor fehlt: die Verschiebung so wählen, dass eine der Zahlen passt
        const wert = E.werte[wurf(E.werte.length)], k = E.art === "gerade" ? "b" : "k";
        f[k] = Math.round(v - funktionWert({ ...f, [E.feld]: wert, [k]: 0 }, u));
        if (Math.abs(f[k]) > 6) continue;
      }
      const weite = (wert, wo = b) => abstandZuKurven(wo, funktionKurven({ ...f, [E.feld]: wert }, raum, 0)), kopf = { x: b.x, y: b.y - 1.4 };
      const fair = E.werte.filter((wert) => funktionPruefung(raum, { ...f, [E.feld]: wert }, lage).ok);
      const richtig = E.werte.filter((wert) => weite(wert) < 0.45), falsch = fair.filter((wert) => weite(wert) > P.falschAbstand && weite(wert, kopf) > 1.2); // eine falsche darf auch nicht durch sein Bild gehen
      if (richtig.length === 0 || falsch.length < 2) continue;
      const w = richtig.reduce((best, x) => (weite(x) < weite(best) ? x : best), richtig[0]);
      const f1 = falsch.splice(wurf(falsch.length), 1)[0], f2 = falsch[wurf(falsch.length)];
      const plaetze = [], frei = [];
      for (let j = 1; j < raum.hoehe - 1; j++) for (let i = 1; i < raum.breite - 1; i++) {
        const c = { x: i + 0.5, y: j + 0.5 };
        if (istFest(raum, i, j) || "TX".includes(raum.kacheln[j][i]) || laengeXY(c.x - b.x, c.y - b.y) < 2.6 || c.y < 2 || c.y > raum.hoehe - 2 || c.x < 2 || c.x > raum.breite - 2) continue;
        if (ziele.some((s) => laengeXY(s.x - c.x, s.y - c.y) < 1.6) || liegt.some((d) => laengeXY(d.x - c.x, d.y - c.y) < 1.3)) continue;
        frei.push(c);
      }
      for (let k = 0; k < 30 && plaetze.length < 3 && frei.length > 0; k++) {
        const c = frei[wurf(frei.length)];
        if (plaetze.every((q) => laengeXY(q.x - c.x, q.y - c.y) >= P.wahlAbstand) && ziele.every((s) => laengeXY(s.x - c.x, s.y - c.y) < 9)) plaetze.push(c);
      }
      if (plaetze.length < 3) continue;
      const karten = [w, f1, f2].map((wert, k) => ({ ...plaetze[k], wert, richtig: k === 0 })).sort((p, q) => p.wert - q.wert);
      return { angriff: { f: { ...f, [E.feld]: null }, feld: E.feld, karten }, stand };
    }
    return { angriff: null, stand };
  }
  // Ring aus n Ziffern um den Ort o (vom Körper aus nach außen)
  function zifferRing(o, n, start, abstand) {
    const P = FUNKTIONATOR, aus = [];
    for (let k = 0; k < n; k++) {
      const a = start + (ZWEI_PI * k) / n, c = kosinus(a), w = sinus(a);
      aus.push({ x: o.x + c * abstand, y: o.y + w * abstand, vx: c * P.zifferTempo, vy: w * P.zifferTempo, radius: P.hand.radius, schaden: P.schaden, von: "gegner", muster: "ziffer", wert: (k % 9) + 1 });
    }
    return aus;
  }
  // Die Hände (#117). Neue Salve auf die Figuren ziele (im Koop auf jede eine): { vor, rest, art, seiten: [{ x, y, c, s, f }] } (x, y: Hand; c, s: Richtung zur Figur; f: Funktion im System der Hand)
  function neueHand(pos, ziele, art) {
    const H = FUNKTIONATOR.hand, seiten = [];
    for (const ziel of ziele) for (const seite of [-1, 1]) {
      const x = pos.x + seite * H.seite, y = pos.y + H.hoehe, dx = ziel.x - x, dy = ziel.y - y, l = Math.max(0.5, laengeXY(dx, dy)), weite = Math.max(l, H.mindest);
      const f = art === "bogen" ? { art: "parabel", a: (seite * 4 * H.bogen) / (weite * weite), h: weite / 2, k: -seite * H.bogen } : art === "welle" ? { art: "sinus", a: seite * H.welle.a, b: H.welle.b, d: 0 } : { art: "gerade", m: 0, b: 0 };
      seiten.push({ x, y, c: dx / l, s: dy / l, f });
    }
    return { vor: H.vorlauf, rest: H.takt * (H.zahl - 1), art, seiten };
  }
  // Ein Tick der Salve: erst "vor" (Bahn gestrichelt), dann alle takt Ticks je Hand eine Ziffer. Liefert { hand (null: fertig), geschosse }.
  function handSchritt(hand) {
    const P = FUNKTIONATOR, H = P.hand;
    if (hand.vor > 0) return { hand: { ...hand, vor: hand.vor - 1 }, geschosse: [] };
    const geschosse = hand.rest % H.takt !== 0 ? [] : hand.seiten.map((h) => {
      const v = funktionWert(h.f, 0);
      return { x: h.x - v * h.s, y: h.y + v * h.c, vx: h.c * H.tempo, vy: h.s * H.tempo, radius: H.radius, schaden: P.schaden, von: "gegner", muster: "ziffer", wert: H.zahl - hand.rest / H.takt, kurve: { x: h.x, y: h.y, c: h.c, s: h.s, u: 0, tempo: H.tempo, f: h.f } };
    });
    return { hand: hand.rest > 0 ? { ...hand, rest: hand.rest - 1 } : null, geschosse };
  }
  function funktionator(raum, g, typ, spieler, ctx) {
    const P = FUNKTIONATOR;
    const p = typ.phasen[g.phase] || typ.phasen[Object.keys(typ.phasen)[0]];
    let zufall = ctx.zufall;
    const schutz = Math.max(0, (g.schutz || 0) - 1);
    let doppelt = Math.max(0, (g.doppelt || 0) - 1);
    let pendel = g.pendel || 1;
    let pos = { x: g.x, y: g.y };
    let teleport = g.teleport || null, ringWinkel = g.ringWinkel, winkel = g.winkel || 0;
    let kette = g.kette === undefined ? null : g.kette, runde = g.runde || 0, helferNr = g.helferNr || 0, paarNr = g.paarNr || 0;
    let hand = g.hand || null, schleuder = g.schleuder || 0, ringLeer = Math.max(0, (g.ringLeer || 0) - 1), suche = g.suche || 0, selbst = 0;
    let schwebt = false;
    const neueGegner = [], geschosse = [];
    const ziele = spieler.filter(lebt);
    if (hand) { const h = handSchritt(hand); hand = h.hand; geschosse.push(...h.geschosse); }
    if (p.bahn) {
      pos = schiebe(raum, g.x, g.y, typ.radius, 0, P.bahnY - g.y); // zurück auf die Bahn (falls etwas geschoben hat)
      const x = hand ? pos : schiebe(raum, pos.x, pos.y, typ.radius, pendel * P.tempo, 0); // zielt er mit den Händen, bleibt er stehen
      if (!hand && (x.x >= raum.breite - P.randX || x.x <= P.randX || laengeXY(x.x - pos.x, 0) < P.tempo * 0.5)) pendel = -pendel;
      pos = { x: Math.max(P.randX, Math.min(raum.breite - P.randX, x.x)), y: x.y };
    } else if (p.mitte) {
      const o = funktionUrsprung(raum), dx = o.x - g.x, dy = o.y - g.y, l = laengeXY(dx, dy);
      if (l > P.mitteTempo) { pos = { x: g.x + (dx / l) * P.mitteTempo, y: g.y + (dy / l) * P.mitteTempo }; schwebt = true; }
      else {
        pos = o;
        ringWinkel = ringWinkel === undefined ? 0 : (ringWinkel + P.ringTempo) % ZWEI_PI;
        if (schleuder > 0 && --schleuder === 0) { // die sechs Zahlen fliegen los
          geschosse.push(...funktionatorZahlen({ ...g, x: o.x, y: o.y, ringWinkel }).map((z) => ({ x: z.x, y: z.y, vx: ((z.x - o.x) / P.ringRadius) * P.zifferTempo, vy: ((z.y - o.y) / P.ringRadius) * P.zifferTempo, radius: P.hand.radius, schaden: P.schaden, von: "gegner", muster: "ziffer", wert: z.wert })));
          ringLeer = P.ringLeer;
        }
      }
    } else if (teleport) {
      if (teleport.ticks > 1) teleport = { ...teleport, ticks: teleport.ticks - 1 };
      else {
        if (!spieler.some((s) => lebt(s) && laengeXY(s.x - teleport.x, s.y - teleport.y) < P.teleportMin)) {
          pos = { x: teleport.x, y: teleport.y };
          if (!ctx.easy) geschosse.push(...zifferRing(pos, P.ringZahl, 0.3 * (runde % 4), P.radius)); // #117: Ankunft mit einem Ring aus Ziffern
        }
        teleport = null;
      }
    }
    const lage = () => funktionLage(raum, { ...g, x: pos.x, y: pos.y, ringWinkel });
    let angriff = g.angriff || { stufe: "pause", ticks: P.ersterAngriff + 1, nr: -1 }; // + 1: schon dieser Tick zählt herunter, sichtbar sind ersterAngriff Ticks Pause
    const ticks = angriff.ticks - 1;
    if (angriff.stufe === "wahl") { // Einsetzen: steht jemand auf einer Zahl (oder ist die Zeit um), kommt sie in die Gleichung
      let karte = null;
      for (const s of ziele) karte = karte || angriff.karten.find((k) => laengeXY(s.x - k.x, s.y - k.y) < P.wahlRadius) || null;
      if (!karte && ticks <= 0) { // niemand hat gewählt: er nimmt selbst eine falsche, möglichst eine, die gerade jemanden trifft
        const falsche = angriff.karten.filter((k) => !k.richtig);
        karte = falsche.find((k) => funktionZielt(raum, { f: { ...angriff.f, [angriff.feld]: k.wert } }, ziele)) || falsche[0];
      }
      angriff = karte
        ? { stufe: "warnen", ticks: P.warnTicks, nr: angriff.nr, art: "einsetzen", f: { ...angriff.f, [angriff.feld]: karte.wert }, gewaehlt: { feld: angriff.feld, wert: karte.wert, x: karte.x, y: karte.y }, ...(karte.richtig ? { selbst: true } : { falsch: true }) }
        : { ...angriff, ticks };
    } else if (ticks > 0) {
      angriff = { ...angriff, ticks };
      if (angriff.stufe === "laser" && angriff.wander) angriff.f = { ...angriff.f, vx: (angriff.f.vx || 0) + angriff.wander };
      if (angriff.stufe === "laser" && angriff.dreh) { winkel = (winkel + angriff.dreh + ZWEI_PI) % ZWEI_PI; angriff.winkel = winkel; }
    } else if (angriff.stufe === "warnen") {
      angriff = { ...angriff, stufe: "laser", ticks: angriff.laser || P.laserTicks, ...(angriff.flaeche ? { knall: P.explosionTicks } : {}) };
      if (angriff.selbst) selbst = 1; // der Laser geht durch ihn selbst (Abzug: funktionatorKette)
      if (angriff.falsch) geschosse.push(...zifferRing(pos, P.ringZahl, 0.2, P.radius));
      if (angriff.art === "schnell" && ziele.length > 0) { // Fächer auf eine Figur
        for (const z of ctx.easy ? [ziele[Math.max(0, angriff.nr) % ziele.length]] : ziele) for (let k = 0, n = ctx.easy ? 3 : P.faecher.zahl; k < n; k++) { // im Koop auf jede Figur einer
          const dx = z.x - pos.x, dy = z.y - pos.y, l = Math.max(0.5, laengeXY(dx, dy));
          const w = (k - (n - 1) / 2) * P.faecher.winkel, c = (dx * kosinus(w) - dy * sinus(w)) / l, r = (dx * sinus(w) + dy * kosinus(w)) / l;
          geschosse.push({ x: pos.x + c * P.radius, y: pos.y + r * P.radius, vx: c * P.faecher.tempo, vy: r * P.faecher.tempo, radius: P.hand.radius, schaden: P.schaden, von: "gegner", muster: "ziffer", wert: k + 1 });
        }
      }
      if (p.hand && ziele.length > 0 && !angriff.laser && !angriff.selbst && !hand && (angriff.nr % (ctx.easy ? 2 : P.hand.jede) === 0)) {
        hand = neueHand(pos, ctx.easy ? [ziele[Math.max(0, angriff.nr) % ziele.length]] : ziele, p.hand[Math.floor(Math.max(0, angriff.nr) / P.hand.jede) % p.hand.length]);
      }
    } else if (angriff.stufe === "laser" || angriff.stufe === "muede") {
      const figuren = ziele.length, weiter = kette === null ? p.folge[runde % p.folge.length] : "kette", war = angriff.art;
      const koopPause = Math.max(P.koopPauseMin, 1 - P.koopPause * Math.max(0, figuren - 1));
      const eilig = war === "schnell" && weiter === "schnell"; // mitten in einer schnellen Folge: kein Sprung, kein Helfer
      angriff = { stufe: "pause", ticks: eilig ? P.schnellPause : p.mitte ? P.pause3 : p.teleport ? P.teleportVorlauf + 2 : Math.round(P.pauseTicks * koopPause), nr: angriff.nr };
      if (p.teleport && !eilig) {
        const w = teleportZiel(raum, { ...g, ...pos }, spieler, zufall);
        zufall = w.stand;
        if (w.ziel) teleport = { x: w.ziel.x, y: w.ziel.y, ticks: P.teleportVorlauf };
      }
      if (p.ring && war !== "schnell" && war !== "muede" && ringLeer === 0) schleuder = P.ringVorlauf;
      const helferMax = P.helferMax + P.koopHelferPlus * (dabei(spieler).length - 1);
      if (p.helfer && !eilig && (angriff.nr + 1) % (figuren > 1 ? P.koopHelferTakt : P.helferTakt) === 0 && ctx.helfer < (ctx.easy ? Math.max(1, Math.round(helferMax * EASY.gegnerAnteil)) : helferMax)) { // Easy (#83): weniger Helfer wie weniger Gegner
        const ort = helferOrt(raum, pos, spieler);
        if (ort) {
          const art = p.helfer[helferNr % p.helfer.length];
          helferNr++;
          neueGegner.push({ typ: art, x: ort.x, y: ort.y, felder: { leben: art === "plus" ? P.plusLeben : P.geteiltLeben } });
        }
      }
    } else if (schutz > 0 || schwebt || teleport || hand || (p.mitte && ringWinkel === undefined)) angriff = { ...angriff, ticks: 1 }; // noch kein neuer Angriff
    else {
      const nr = angriff.nr + 1, art = kette !== null ? "kette" : p.folge[runde % p.folge.length];
      const wo = p.bahn ? undefined : lage();
      let neu = null, warten = false;
      const paar = (arten, explosion) => {
        const w = funktionPaar(raum, zufall, arten, wo, ziele, p.dreht ? winkel : 0, explosion);
        zufall = w.stand;
        if (w.angriff) { neu = w.angriff; paarNr++; }
      };
      if (art === "muede") { neu = { stufe: "muede", ticks: P.muedeTicks }; doppelt = Math.max(doppelt, P.muedeTicks); ringLeer = P.muedeTicks; schleuder = 0; }
      else if (art === "ableitung" || art === "kette") {
        if (art === "ableitung") { kette = 0; neueGegner.push({ typ: "leuchtkern", ...funktionUrsprung(raum), felder: { leben: P.kette.length - 1, rest: P.kernDauer, stufe: 0 } }); }
        const f = { ...P.kette[kette], einheit: P.ketteEinheit };
        if (funktionPruefung(raum, { f, kette: true }, lage()).ok) neu = { f };
        else warten = art === "kette";
      } else if (art === "paar") paar(p.bahn ? P.paare1[paarNr % P.paare1.length] : P.paare[paarNr % P.paare.length], false);
      else if (art === "explosion") paar(p.bahn ? P.explosion1[paarNr % P.explosion1.length] : P.explosion3[paarNr % P.explosion3.length], true);
      else if (art === "einsetzen") {
        const w = funktionEinsetzen(raum, zufall, wo, ziele, ctx.liegt);
        zufall = w.stand;
        if (w.angriff) neu = { stufe: "wahl", ticks: P.wahlTicks, ...w.angriff };
        else warten = suche < P.wegTicks;
      } else if (art === "schnell") {
        const w = funktionWahl(raum, zufall, P.schnellArten[(paarNr + runde) % P.schnellArten.length], { ...wo, reichweite: P.schnellReichweite }, ziele, p.dreht ? winkel : 0);
        zufall = w.stand;
        if (w.f) neu = { f: w.f, warn: P.schnellWarn, laser: P.schnellLaser };
      } else if (ziele.length >= P.koopPaarAb && art !== "drehen") paar([art, "gerade"], false); // Koop mit 3 oder 4 Figuren: zwei Funktionen statt einer wandernden
      else {
        const w = funktionWeg(raum, zufall, art, art === "drehen" ? P.drehArten[paarNr % P.drehArten.length] : art, wo, ziele, p.dreht ? winkel : 0);
        zufall = w.stand;
        if (w.angriff) { neu = w.angriff; paarNr++; }
        else warten = suche < P.wegTicks;
      }
      suche = warten ? suche + 1 : 0;
      if (neu && p.dreht && neu.f && neu.winkel === undefined) neu.winkel = winkel;
      if (!warten && art !== "kette") runde++;
      angriff = neu ? { stufe: "warnen", ticks: neu.warn || P.warnTicks, nr, art, ...neu } : { stufe: "pause", ticks: warten && art !== "kette" ? 1 : P.wiederholTicks, nr: angriff.nr };
    }
    if (angriff.stufe === "laser" && angriff.knall > 0) { // die Fläche explodiert; danach doppelter Schaden
      angriff = { ...angriff, knall: angriff.knall - 1 };
      if (angriff.knall === 0) { doppelt = P.doppeltTicks; if (!ctx.easy) geschosse.push(...zifferRing(pos, P.ringZahl, 0.1, P.radius)); }
    }
    if (p.dreht && angriff.stufe === "pause" && ringWinkel !== undefined) winkel = (winkel + P.drehTempo) % ZWEI_PI;
    const abgeleitet = Math.max(0, (g.abgeleitet || 0) - 1);
    return { ...pos, pendel, schutz, angriff, zufall, teleport, ringWinkel, winkel, kette, runde, paarNr, helferNr, doppelt, schwebt, abgeleitet, hand, schleuder, ringLeer, suche, selbst, verankert: !p.bahn && !schwebt, neueGegner, geschosse };
  }
  // Muster "leuchtkern" (#97): steht still ("verankert"), zählt "rest" (Ticks bis zum Verlöschen) und "sperre" (nach einem gezählten Treffer) herunter
  const leuchtkern = (raum, g) => ({ x: g.x, y: g.y, rest: (g.rest || 0) - 1, sperre: Math.max(0, (g.sperre || 0) - 1), verankert: true });

  // Trifft ein Angriff des Funktionators g die Figur s? Nur in der Stufe "laser": Abstand zu einem der Graphen kleiner als laserBreite + ihr Radius, oder (solange "knall")
  // sie berührt die explodierende Fläche.
  function funktionatorTrifft(raum, g, s) {
    if (g.typ !== "funktionator" || !g.angriff || g.angriff.stufe !== "laser" || !g.angriff.f || g.angriff.selbst) return false; // selbst (#117): richtige Zahl eingesetzt, der Laser trifft nur ihn
    const a = g.angriff, w = a.winkel || 0, grenze = FUNKTIONATOR.laserBreite + s.radius;
    for (const f of [a.f, a.f2]) if (f && abstandZuKurven(s, funktionKurven(f, raum, w), grenze) < grenze) return true;
    return !!(a.flaeche && a.knall > 0 && flaecheAbstand(a.f, raum, w, s, s.radius) < s.radius);
  }
  // Schritt 6c im Tick, zuerst (#97): Ableiten. Hat der leuchtende Kern Treffer bekommen (jeder zählt als einer, siehe treffe), ist die Funktion so oft abgeleitet:
  // der Boss warnt sofort mit der neuen Funktion der Kette (wieder warnTicks; ist sie gerade nicht fair, wartet er). Bei 0 verliert er kernAbzug seiner Höchstleben
  // (funktionatorGrenzen stoppt danach an der Phasengrenze), der Kern ist besiegt. Ist der Kern verloschen ("rest" abgelaufen), verschwindet er ohne Wirkung.
  function funktionatorKette(raum, gegner) {
    let b = gegner.find((g) => g.typ === "funktionator");
    if (!b) return gegner;
    if (b.selbst > 0) { // #117: richtige Zahl eingesetzt, der Laser trifft ihn selbst
      const getroffen = { ...b, selbst: 0, leben: b.leben - Math.ceil((b.lebenMax === undefined ? GEGNERTYPEN.funktionator.leben : b.lebenMax) * FUNKTIONATOR.selbstAbzug), blinken: GEGNER_BLINKEN, abgeleitet: FUNKTIONATOR.warnTicks };
      gegner = gegner.map((g) => (g === b ? getroffen : g));
      b = getroffen;
    }
    const kern = gegner.find((g) => g.typ === "leuchtkern");
    if (!kern) return b.kette === null || b.kette === undefined ? gegner : gegner.map((g) => (g === b ? { ...g, kette: null } : g));
    if (kern.rest <= 0 && kern.leben > 0) return gegner.filter((g) => g !== kern).map((g) => (g === b ? { ...g, kette: null } : g));
    const P = FUNKTIONATOR, d = P.kette.length - 1 - Math.max(0, kern.leben);
    if (d <= (kern.stufe || 0)) return gegner;
    const nr = b.angriff ? b.angriff.nr : -1;
    let neu;
    if (d >= P.kette.length - 1) {
      const abzug = Math.ceil((b.lebenMax === undefined ? GEGNERTYPEN.funktionator.leben : b.lebenMax) * P.kernAbzug);
      neu = { ...b, leben: b.leben - abzug, kette: null, blinken: GEGNER_BLINKEN, abgeleitet: P.warnTicks, angriff: { stufe: "pause", ticks: P.pauseTicks, nr } };
    } else {
      const f = { ...P.kette[d], einheit: P.ketteEinheit };
      neu = { ...b, kette: d, angriff: funktionPruefung(raum, { f, kette: true }, funktionLage(raum, b)).ok ? { stufe: "warnen", ticks: P.warnTicks, nr, f } : { stufe: "pause", ticks: P.wiederholTicks, nr } };
    }
    return gegner.map((g) => (g === kern ? { ...g, stufe: d } : g === b ? neu : g));
  }
  // Schritt 6c im Tick (#85): Phasengrenzen des Funktionators. Würden die Leben (nach allen Treffern dieses Ticks, vor dem Aufräumen der Besiegten) eine Grenze
  // (phasenGrenzen, Anteil der Höchstleben) erreichen oder unterschreiten, stoppen sie genau dort: nächste Phase, unverwundbarTicks unverwundbar ("schutz"),
  // der Laser bricht ab (Pause bis zum Ende des Schutzes) und alle gegnerischen Geschosse verschwinden, ebenso der leuchtende Kern (#97). Liefert { gegner, geschosse }.
  function funktionatorGrenzen(gegner, geschosse) {
    if (!gegner.some((g) => g.typ === "funktionator")) return { gegner, geschosse };
    let loeschen = false;
    const neu = gegner.map((g) => {
      if (g.typ !== "funktionator") return g;
      const namen = Object.keys(GEGNERTYPEN.funktionator.phasen);
      const k = Math.max(0, namen.indexOf(g.phase));
      if (k >= FUNKTIONATOR.phasenGrenzen.length) return g;
      const grenze = Math.round((g.lebenMax === undefined ? GEGNERTYPEN.funktionator.leben : g.lebenMax) * FUNKTIONATOR.phasenGrenzen[k]);
      if (g.leben > grenze) return g;
      loeschen = true;
      return { ...g, leben: grenze, phase: namen[k + 1], schutz: FUNKTIONATOR.unverwundbarTicks, kette: null, teleport: null, runde: 0, doppelt: 0, hand: null, schleuder: 0,
               angriff: { stufe: "pause", ticks: FUNKTIONATOR.unverwundbarTicks, nr: g.angriff ? g.angriff.nr : -1 } };
    });
    return { gegner: loeschen ? neu.filter((g) => g.typ !== "leuchtkern") : neu, geschosse: loeschen ? loescheGeschosse(geschosse) : geschosse };
  }

  // Muster-Tabelle: Name im Gegnertyp -> Funktion. Spätere Muster kommen hier dazu.
  // Ein Muster bekommt (raum, gegner, typ, spieler, ctx) und liefert die neue Position { x, y }.
  // Es darf zusätzlich liefern: Felder für den Gegner (z. B. abklingzeit), "geschosse" (neue Geschosse)
  // und "zufall" (der weitergedrehte Zufallsstand; ctx.zufall ist der aktuelle).
  const MUSTER = { verfolger, fernkaempfer, wanderer, ansturm, strahler, huepfer, kleckser, flatterer, platzer, kipper, glocke, ballmaschine: glocke, turmuhr, zahnrad, funktionator, leuchtkern }; // die Ballmaschine (#33) nutzt dieselbe Phasentechnik wie die Glocke

  // === Dark Mode (#113): die Regeln stehen in js/dunkel-kern.js; hier kommen seine Gegner, Muster und Gegenstände in die Tabellen des Kerns ===
  const DUNKEL = (typeof dunkelKern !== "undefined" ? dunkelKern : require("./dunkel-kern.js"))({ GEGNERTYPEN, SCHAETZE, laengeXY, sinus, kosinus, zufallszahl, zieher, lebt, dabei, stoesstAn, naechsteFigur, lebenAufEbene });
  Object.assign(GEGNERTYPEN, DUNKEL.TYPEN);
  Object.assign(SCHAETZE, DUNKEL.GEGENSTAENDE);
  Object.assign(MUSTER, DUNKEL.muster);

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
        if (Math.abs(B.x - A.x) >= ra + rb || Math.abs(B.y - A.y) >= ra + rb) continue; // schon in einer Richtung zu weit weg: die Wurzel sparen
        const abstand = laengeXY(B.x - A.x, B.y - A.y);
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

  // Nach dem Abstoßen: Ein Gegner, der näher an einer lebenden Figur steht als die Radiensumme,
  // wird entlang der Verbindungslinie auf die Radiensumme hinausgeschoben (über schiebe, also nie in Wände).
  // Stehen beide an derselben Stelle, geht es in eine feste Richtung (nach rechts).
  function halteAbstandZurFigur(raum, gegner, spieler) {
    return gegner.map((g) => {
      const r = GEGNERTYPEN[g.typ].radius;
      if (g.schwebt) return g; // #97: der schwebende Funktionator gleitet durch die Figuren hindurch (ohne Berührung)
      for (const s of spieler.filter(lebt)) {
        const abstand = laengeXY(g.x - s.x, g.y - s.y);
        const soll = r + s.radius;
        if (abstand >= soll) continue;
        const [rx, ry] = abstand > 0 ? [(g.x - s.x) / abstand, (g.y - s.y) / abstand] : [1, 0];
        const p = schiebe(raum, g.x, g.y, r, rx * (soll - abstand), 0);
        g = { ...g, ...schiebe(raum, p.x, p.y, r, 0, ry * (soll - abstand)) };
      }
      return g;
    });
  }

  // Umherstreifen (#46): Ist der Gegner aufmerksam? Er ist es, solange die nächste lebende Figur in Sichtweite ist (freie Sicht) oder näher als STREIFEN.naehe, nach dem Verlieren noch
  // "vergessen" Ticks, mitten in einem Angriff (Zielen, Sturm, Wackeln, Rollen, Strahl) immer und ohne lebende Figur (dann tut das Muster nichts). Liefert { aufmerksam, felder }:
  // felder: aufmerksam (Ticks Rest) und bemerktTicks (Anzeige "!", zählt herunter; neu beim Wechsel von streifend zu aufmerksam).
  function aufmerksamkeit(raum, g, typ, spieler) {
    const ziel = naechsteFigur(g, spieler);
    const abstand = ziel ? laengeXY(ziel.x - g.x, ziel.y - g.y) : Infinity;
    const sieht = abstand <= STREIFEN.naehe || (abstand <= typ.sichtweite && freieSicht(raum, g, ziel));
    const vorher = g.aufmerksam || 0;
    const rest = sieht ? typ.vergessen : Math.max(0, vorher - 1);
    const bemerkt = vorher === 0 && rest > 0 ? STREIFEN.bemerkt : Math.max(0, (g.bemerktTicks || 0) - 1);
    const mittenDrin = ["zielen", "stuermen", "wackeln", "rollen", "strahl", "warnen", "kippen"].includes(g.phase);
    return { aufmerksam: rest > 0 || mittenDrin || !ziel, felder: { aufmerksam: rest, bemerktTicks: bemerkt } };
  }

  // Muster beim Streifen: wählt ein freies Ziel höchstens STREIFEN.radius entfernt (Zufall aus ctx, bis STREIFEN.versuche Ziele; frei = das Quadrat des
  // Gegners passt hin und der Weg dorthin ist frei, also kein Hindernis, keine Wand, keine geschlossene Tür), geht hin mit streifTempo mal Tempo,
  // wartet dort STREIFEN.pause (+ Zufall) Ticks und wählt neu. Findet er kein Ziel, wartet er und versucht es später wieder.
  // Felder: streifZiel { x, y } (oder null), streifWarte (Ticks Pause). Lachen des Farbtopfs laufen weiter ab.
  function streife(raum, g, typ, zufall) {
    const lachen = g.lachen ? { lachen: g.lachen.map((l) => (l.vor > 0 ? { ...l, vor: l.vor - 1 } : { ...l, rest: l.rest - 1 })).filter((l) => l.rest > 0) } : {};
    const warte = () => {
      const a = zufallszahl(zufall);
      zufall = a.stand;
      return { streifZiel: null, streifWarte: STREIFEN.pause + Math.floor(a.wert * (STREIFEN.pauseSpanne + 1)) };
    };
    if ((g.streifWarte || 0) > 0) return { x: g.x, y: g.y, streifWarte: g.streifWarte - 1, ...lachen };
    let ziel = g.streifZiel || null;
    for (let n = 0; !ziel && n < STREIFEN.versuche; n++) {
      const a = zufallszahl(zufall);
      const b = zufallszahl(a.stand);
      zufall = b.stand;
      const p = { x: g.x + (a.wert * 2 - 1) * STREIFEN.radius, y: g.y + (b.wert * 2 - 1) * STREIFEN.radius };
      if (!stoesstAn(raum, p.x, p.y, typ.radius) && freierWeg(raum, g, p, typ.radius)) ziel = p;
    }
    if (!ziel) return { x: g.x, y: g.y, ...warte(), zufall, ...lachen };
    const tempo = (typ.tempo > 0 ? typ.tempo : typ.streifGrund) * typ.streifTempo;
    const rest0 = laengeXY(ziel.x - g.x, ziel.y - g.y);
    const pos = geheAuf(raum, g, typ, ziel, tempo);
    const gegangen = laengeXY(pos.x - g.x, pos.y - g.y);
    const angekommen = laengeXY(ziel.x - pos.x, ziel.y - pos.y) < 0.05;
    if (angekommen || gegangen < Math.min(tempo, rest0) * 0.5) return { ...pos, ...warte(), zufall, ...lachen }; // da, oder etwas hält ihn auf
    return { ...pos, streifZiel: ziel, streifWarte: 0, zufall, ...lachen };
  }

  const KEINE_FELDER = new Set(["geschosse", "neueGegner", "neuePfuetzen", "platzt", "zufall"]); // was ein Muster liefert, aber nicht im Gegner stehen soll

  // Schritt 4 im Tick: alle Gegner bewegen, auseinanderschieben und Abstand zur Figur halten.
  // Liefert { gegner, geschosse (neu), zufall, naechsteId }; der Zufall wird von Gegner zu Gegner weitergereicht.
  // Ruft ein Muster Gegner herbei ("neueGegner": [{ typ, x, y }]), kommen sie mit den ids ab naechsteId dazu (am Ende der Liste).
  // thema: Schlüssel in THEMEN (für die Helfer des Endgegners), ebene: Ebene des Stockwerks (Leben der Helfer, siehe lebenAufEbene).
  function bewegeGegner(raum, gegner, spieler, zufall, thema, naechsteId, ebene, schule, koeder, easy = false, liegt = [], dunkel = false) { // easy (#83): für Muster, die Helfer rufen (Funktionator, #97); liegt: Gegenstände am Boden (der Funktionator legt keine Zahl darauf, #117); dunkel (#113): gerufene Helfer sind Untote
    let neu = [];
    let gerufen = [];
    let pfuetzen = []; // neue Pfützen geplatzter Reagenzgläser (#75)
    const geplatzt = new Set();
    const helfer = gegner.filter((g) => !GEGNERTYPEN[g.typ].endgegner).length;
    const bewegt = gegner.map((g) => {
      if (g.liegt > 0) return DUNKEL.liegen(g, gegner); // #113: am Boden
      if (g.aufstand > 0) g = { ...g, aufstand: g.aufstand < 40 ? g.aufstand + 1 : 0 };
      if (g.rueckstoss) return schiebeStoss(raum, g, GEGNERTYPEN[g.typ]); // geschoben: tut sonst nichts
      if (g.haftet > 0) return { ...g, haftet: g.haftet - 1, blinken: Math.max(0, g.blinken - 1) }; // Klebewand (#44): sitzt an der Wand fest
      if (g.klebt > 0) { g = { ...g, klebt: g.klebt - 1 }; if (g.klebt % 2 === 0) return { ...g, blinken: Math.max(0, g.blinken - 1) }; } // Kaugummi (#43): bewegt sich nur jeden zweiten Tick
      if (g.fest > 0) return { ...g, fest: g.fest - 1, blinken: Math.max(0, g.blinken - 1) }; // Zirkelfalle (#61): steht still
      if (g.geblendet > 0) return { ...g, geblendet: g.geblendet - 1, blinken: Math.max(0, g.blinken - 1) }; // geblendet (Overheadprojektor, #42): steht still
      const kontrolle = g.gefroren > 0 || g.zug || g.flieht > 0 || g.wirr ? kontrolliert(raum, g, spieler) : null; // #60: gefroren, gezogen, auf der Flucht, wirr
      if (kontrolle) return kontrolle;
      const ziele = koeder && koeder.length > 0 && !GEGNERTYPEN[g.typ].endgegner ? koeder : spieler; // Pappaufsteller (#68): die Attrappe ist das Ziel
      let typ = typAufEbene(GEGNERTYPEN[g.typ], ebene, schule);
      if (g.elite && typ.elite && typ.elite.tempo) typ = { ...typ, tempo: typ.tempo * typ.elite.tempo };
      if (g.traege && g.traege !== 1) typ = typMitTempo(typ, g.traege); // #113: Untote sind langsam
      const wach = typ.sichtweite !== undefined && !g.gerufen ? aufmerksamkeit(raum, g, typ, ziele) : null; // #46
      const schritt = wach && !wach.aufmerksam
        ? streife(raum, g, typ, zufall)
        : MUSTER[typ.muster](raum, g, typ, ziele, { zufall, thema, helfer, easy, liegt });
      if (schritt.geschosse) neu = neu.concat(schritt.geschosse);
      if (schritt.neueGegner) gerufen = gerufen.concat(schritt.neueGegner);
      if (schritt.neuePfuetzen) pfuetzen = pfuetzen.concat(schritt.neuePfuetzen);
      if (schritt.platzt) geplatzt.add(g.id);
      if (schritt.zufall !== undefined) zufall = schritt.zufall;
      const danach = { ...g }; // Schleife statt { ...rest }: der Rest-Operator kostete hier ein Zehntel der Rechenzeit (#98)
      for (const feld in schritt) if (!KEINE_FELDER.has(feld)) danach[feld] = schritt[feld];
      if (wach) Object.assign(danach, wach.felder);
      danach.blinken = Math.max(0, g.blinken - 1);
      if (g.zusatz) { // #113: der neue Angriff eines verfallenen Endgegners
        const z = DUNKEL.zusatzSchritt(raum, danach, spieler, zufall);
        zufall = z.zufall;
        neu = neu.concat(z.geschosse);
        pfuetzen = pfuetzen.concat(z.pfuetzen);
        Object.assign(danach, z.felder);
      }
      return danach;
    });
    const dazu = gerufen.map((h, k) => ({ id: naechsteId + k, typ: h.typ, x: h.x, y: h.y, leben: lebenAufEbene(h.typ, ebene, schule), blinken: 0, gerufen: true, ...(dunkel && GEGNERTYPEN[h.typ].sichtweite !== undefined ? { untot: true, traege: DUNKEL.WERTE.traege[1] } : {}), ...(h.felder || {}), ...(GEGNERTYPEN[h.typ].sichtweite === undefined ? {} : { aufmerksam: GEGNERTYPEN[h.typ].vergessen }) }));
    const fest = new Map(gegner.filter((g) => GEGNERTYPEN[g.typ].statisch).map((g) => [g.id, g])); // die Turmuhr (#76) steht immer an ihrem Platz, was auch schiebt
    for (const g of bewegt) if (g.verankert) fest.set(g.id, g); // #97: der Funktionator (Phase 2 und 3) und sein Kern bleiben, wo ihr Muster sie hinstellt
    const uebrig = geplatzt.size > 0 ? bewegt.filter((g) => !geplatzt.has(g.id)) : bewegt; // geplatzte Reagenzgläser sind weg (nur ihre Pfützen bleiben)
    const geordnet = halteAbstandZurFigur(raum, stosseAb(raum, uebrig), spieler).map((g) => (fest.has(g.id) ? { ...g, x: fest.get(g.id).x, y: fest.get(g.id).y } : g));
    return { gegner: geordnet.concat(dazu), geschosse: neu, pfuetzen, zufall, naechsteId: naechsteId + dazu.length };
  }

  // Wie viele Ebenen liegt dieses Stockwerk unter dem obersten? (0 oben, ohne Angabe ebenfalls 0)
  const tiefe = (ebene) => (ebene === undefined ? 0 : Math.max(0, OBERSTE_EBENE - ebene));

  // Bewegungswerte eines Gegnertyps auf dieser Ebene: je Ebene tiefer um TEMPO_PLUS_JE_EBENE schneller (Laufen, Ansturm, Geschosse),
  // Fernkämpfer werfen im selben Maß öfter. Oben und für den Endgegner bleibt der Datensatz, wie er ist.
  // schule: Nummer der Schule (faktoren.tempo der Schule kommt als Faktor dazu).
  const typZettel = new WeakMap(); // Typ -> Map(Faktor -> Werte): dieselben Werte nicht je Gegner und Tick neu bauen (#98)
  function typAufEbene(typ, ebene, schule) {
    const f = (1 + TEMPO_PLUS_JE_EBENE * tiefe(ebene)) * schuleDaten(schule).faktoren.tempo;
    if (typ.endgegner || f === 1) return typ;
    let zettel = typZettel.get(typ);
    if (!zettel) typZettel.set(typ, (zettel = new Map()));
    if (!zettel.has(f)) zettel.set(f, typMitTempo(typ, f));
    return zettel.get(f);
  }
  function typMitTempo(typ, f) {
    const neu = { ...typ, tempo: typ.tempo * f };
    if (typ.ansturmTempo !== undefined) neu.ansturmTempo = typ.ansturmTempo * f;
    if (typ.geschossTempo !== undefined) neu.geschossTempo = typ.geschossTempo * f;
    if (typ.abklingzeit !== undefined) neu.abklingzeit = Math.round(typ.abklingzeit / f);
    return neu;
  }

  // Leben eines Gegners auf dieser Ebene: im obersten Stockwerk die Grundleben aus GEGNERTYPEN, je Ebene tiefer
  // LEBEN_PLUS_JE_EBENE der Grundleben mehr (aufgerundet). Der Endgegner hat feste Leben (seine Rechnung steht bei GEGNERTYPEN).
  // schule: Nummer der Schule (faktoren.leben der Schule multipliziert; den Endgegner betrifft endgegnerLeben, siehe gegnerImRaum).
  function lebenAufEbene(typ, ebene, schule) {
    const d = GEGNERTYPEN[typ];
    if (d.endgegner) return d.leben;
    return Math.ceil(d.leben * (1 + LEBEN_PLUS_JE_EBENE * tiefe(ebene)) * schuleDaten(schule).faktoren.leben);
  }

  // Alle Gegner, die im Raum stehen (Zeichen laut ZEICHEN_ZU_GEGNER), mit fortlaufenden ids.
  // figuren: Zahl der Figuren im Spiel; ab 2 bekommt ein Gegner mit koopFaktor leben * koopFaktor * figuren (Maximum in lebenMax).
  // ebene: Ebene des Stockwerks (tiefer = mehr Leben, siehe lebenAufEbene).
  // schule: Nummer der Schule (Leben der Gegner mal faktoren.leben; der Endgegner mal faktoren.endgegnerLeben, auch sein Maximum lebenMax).
  function gegnerImRaum(kacheln, figuren, ebene, schule) {
    const gegner = [];
    for (let j = 0; j < kacheln.length; j++) {
      for (let i = 0; i < kacheln[j].length; i++) {
        const typ = ZEICHEN_ZU_GEGNER[kacheln[j][i]];
        if (typ) {
          const koop = figuren > 1 && GEGNERTYPEN[typ].koopFaktor ? GEGNERTYPEN[typ].leben * GEGNERTYPEN[typ].koopFaktor * figuren : null;
          gegner.push({ id: gegner.length, typ, x: i + 0.5, y: j + 0.5, leben: koop === null ? lebenAufEbene(typ, ebene, schule) : koop, blinken: 0,
                        ...(koop === null ? {} : { lebenMax: koop }), ...(GEGNERTYPEN[typ].phasen ? { phase: Object.keys(GEGNERTYPEN[typ].phasen)[0] } : {}) });
        } // der Endgegner beginnt in Phase 1
      }
    }
    const bossFaktor = schuleDaten(schule).faktoren.endgegnerLeben;
    return bossFaktor === 1 ? gegner : gegner.map((g) => (GEGNERTYPEN[g.typ].endgegner ? { ...g, leben: Math.ceil(g.leben * bossFaktor), lebenMax: Math.ceil((g.lebenMax || g.leben) * bossFaktor) } : g));
  }


  // Verstärkt einen Teil der Gegner (#32): je Gegner mit Typ-Eintrag "elite" eine Ziehung aus dem Zufall; liegt sie unter dem Anteil der Schule,
  // bekommt er elite: true und mehr Leben. Ohne Anteil (Schule 1) wird nichts gezogen. Liefert { gegner, stand }.
  function verstaerke(gegner, stand, schule) {
    const anteil = schuleDaten(schule).eliteAnteil || 0;
    if (anteil <= 0) return { gegner, stand };
    return { gegner: gegner.map((g) => {
      const d = GEGNERTYPEN[g.typ].elite;
      if (!d) return g;
      const z = zufallszahl(stand);
      stand = z.stand;
      return z.wert < anteil ? { ...g, elite: true, leben: Math.ceil(g.leben * d.leben) } : g;
    }), stand };
  }

  // Beim Tod eines verstärkten Gegners mit "teilt": kleine Gegner (klein: true, 1 Leben) an seiner Stelle, ids ab naechsteId.
  // Sie stehen nie in einer festen Kachel: das erste Paar Plätze neben ihm, das frei ist (sonst genau dort, wo er stand, das Abstoßen trennt sie).
  const TEILUNG_PLAETZE = [[[-0.4, 0], [0.4, 0]], [[0, -0.4], [0, 0.4]], [[-0.3, -0.3], [0.3, 0.3]], [[-0.3, 0.3], [0.3, -0.3]], [[-0.2, 0], [0.2, 0]]];
  function teilung(raum, besiegte, naechsteId) {
    const neu = [];
    for (const g of besiegte) {
      const typ = GEGNERTYPEN[g.typ], d = g.elite && typ.elite;
      const teilt = d && d.teilt ? d.teilt : typ.teiltSich && !g.klein ? typ.teiltSich : 0; // #97: Geteilt spaltet sich einmal (die Hälften sind klein)
      if (!teilt) continue;
      const r = typ.radius;
      const plaetze = TEILUNG_PLAETZE.find((paar) => paar.slice(0, teilt).every(([dx, dy]) => !stoesstAn(raum, g.x + dx, g.y + dy, r))) || [];
      for (let k = 0; k < teilt; k++) {
        const [dx, dy] = plaetze[k] || [0, 0];
        neu.push({ id: naechsteId + neu.length, typ: g.typ, x: g.x + dx, y: g.y + dy, leben: d && d.teilt ? 1 : FUNKTIONATOR.geteiltHaelfte, blinken: 0, klein: true, aufmerksam: typ.vergessen, ...(g.untot ? { untot: true, traege: g.traege } : {}), ...(g.anteil === undefined ? {} : { anteil: g.anteil }) });
      }
    }
    return neu;
  }

  // === Koop: Räume für mehrere Figuren (#90, #95) ===
  // Der Generator baut für jede Zahl von Figuren dasselbe Stockwerk. Erst beim Betreten kommt im Koop dazu, was KOOP vorgibt; gewürfelt wird aus eigenen Zufallsständen.
  // figuren: Orte { x, y } der Figuren beim Betreten.

  // Freie Kacheln für etwas Zusätzliches: Boden ohne Zeichen, TUER_ABSTAND von jeder Tür entfernt und von der ersten Figur aus zu Fuß erreichbar.
  function koopPlaetze(kacheln, figuren) {
    const start = { i: Math.floor(figuren[0].x), j: Math.floor(figuren[0].y) };
    const besucht = new Set([start.j * 1000 + start.i]);
    const schlange = [start];
    for (let n = 0; n < schlange.length; n++) {
      for (const [di, dj] of NACHBARN.slice(0, 4)) {
        const i = schlange[n].i + di, j = schlange[n].j + dj, c = kacheln[j] && kacheln[j][i];
        if (c === undefined || c === "#" || c === "o" || c === "T" || c === "X" || besucht.has(j * 1000 + i)) continue;
        besucht.add(j * 1000 + i);
        schlange.push({ i, j });
      }
    }
    return freieKacheln(kacheln.map((zeile) => zeile.split(""))).filter((k) => besucht.has(k.j * 1000 + k.i));
  }
  const kachelAbstand = (k, e) => laengeXY(k.i + 0.5 - e.x, k.j + 0.5 - e.y); // von der Mitte der Kachel zum Ort e

  // Schatzraum: je Figur ein Podest 'P', alle dingAbstand voneinander entfernt, sonst so nah am ersten wie möglich (am liebsten in derselben Reihe).
  // Direkt an den Wänden und in den linken Ecken (Herzen der Mitspieler, Münzen) nur, wenn sonst kein Platz ist: dort verdecken Wandbilder und Anzeigen das Podest.
  // Ohne Podest, oder wenn schon mehrere da sind, bleiben die Kacheln, wie sie sind.
  function koopKacheln(kacheln, figuren) {
    if (figuren.length < 2 || kacheln.join("").split("P").length !== 2) return kacheln;
    const j = kacheln.findIndex((zeile) => zeile.includes("P")), erstes = { x: kacheln[j].indexOf("P") + 0.5, y: j + 0.5 };
    const amRand = (k) => (k.i < 2 || k.j < 2 || k.i > kacheln[0].length - 3 || k.j > kacheln.length - 3 ? 2 : k.i < 4 && (k.j < 5 || k.j > kacheln.length - 6) ? 1 : 0);
    const orte = koopPlaetze(kacheln, figuren)
      .sort((a, b) => amRand(a) - amRand(b) || kachelAbstand(a, erstes) - kachelAbstand(b, erstes) || Math.abs(a.j - j) - Math.abs(b.j - j) || a.j - b.j || a.i - b.i);
    const podeste = [erstes];
    while (podeste.length < figuren.length) {
      const ort = orte.find((k) => podeste.every((p) => kachelAbstand(k, p) >= KOOP.dingAbstand));
      if (!ort) break;
      podeste.push({ x: ort.i + 0.5, y: ort.j + 0.5 });
    }
    return kacheln.map((zeile, n) => zeile.split("").map((c, i) => (podeste.some((p) => p.x === i + 0.5 && p.y === n + 0.5) ? "P" : c)).join(""));
  }

  // Kiosk (#98): zu dritt und zu viert mehr Warenplätze 'W', so viele je Kopf wie zu zweit (dort ist er wie allein). Die zusätzlichen liegen so nah wie möglich an der ersten Reihe,
  // aber in Reihen darüber oder darunter, damit sich Preise und Waren nicht überdecken.
  function koopKiosk(kacheln, figuren) {
    const waren = [];
    kacheln.forEach((zeile, j) => zeile.split("").forEach((c, i) => { if (c === "W") waren.push({ x: i + 0.5, y: j + 0.5 }); }));
    if (figuren.length < 3 || waren.length === 0) return kacheln;
    const mitte = { x: (waren[0].x + waren[waren.length - 1].x) / 2, y: waren[0].y }, soll = Math.ceil((waren.length * figuren.length) / 2);
    const orte = koopPlaetze(kacheln, figuren).filter((k) => k.i > 1 && k.j > 1 && k.i < kacheln[0].length - 2 && k.j < kacheln.length - 2)
      .sort((a, b) => Math.abs(a.j + 0.5 - mitte.y) - Math.abs(b.j + 0.5 - mitte.y) || b.j - a.j || Math.abs(a.i + 0.5 - mitte.x) - Math.abs(b.i + 0.5 - mitte.x) || a.i - b.i);
    while (waren.length < soll) {
      const ort = orte.find((k) => Math.abs(k.j + 0.5 - mitte.y) >= 2 && waren.every((w) => kachelAbstand(k, w) >= 2));
      if (!ort) break;
      waren.push({ x: ort.i + 0.5, y: ort.j + 0.5 });
    }
    return kacheln.map((zeile, j) => zeile.split("").map((c, i) => (waren.some((w) => w.x === i + 0.5 && w.y === j + 0.5) ? "W" : c)).join(""));
  }

  // Gegner eines Raums für mehrere Figuren. basis: die Gegner, wie sie eine Figur allein träfe (Easy Mode und Verstärkung schon eingerechnet). Dazu kommen Zusatzgegner
  // derselben Typen (jeder mit eigener Ziehung, ob er verstärkt ist); dann bekommen alle mehr Leben. Jeder steht für den Teil "anteil" eines Gegners des Einzelspiels
  // (1 / Zahl der Figuren, wenn alle Platz haben): danach richten sich Erfahrung und Drops. Im großen Raum (#82) stehen die Zusatzgegner zuerst außerhalb des Bildes
  // beim Betreten. Mit einem Endgegner im Raum bleibt alles, wie es ist.
  function koopGegner(basis, kacheln, figuren, stand, ebene, schule) {
    if (figuren.length < 2 || basis.length === 0 || basis.some((g) => GEGNERTYPEN[g.typ].endgegner)) return basis;
    const z = zieher((stand ^ KOOP_SALZ) | 0);
    const b = kacheln[0].length, h = kacheln.length, gross = b > SICHT.breite || h > SICHT.hoehe;
    const plaetze = koopPlaetze(kacheln, figuren).filter((k) => figuren.every((f) => kachelAbstand(k, f) >= KOOP.figurAbstand));
    const imBild = gross ? bildBei(figuren[0].x, figuren[0].y, b, h) : () => false;
    const versteckt = plaetze.filter((k) => !imBild(k)), sichtbar = plaetze.filter(imBild);
    const anzahl = Math.max(0, Math.min(basis.length * (figuren.length - 1), (gross ? KOOP.hoechstensGross : KOOP.hoechstens) - basis.length, plaetze.length));
    const dazu = Array.from({ length: anzahl }, (_, k) => {
      const liste = versteckt.length > 0 ? versteckt : sichtbar;
      const ort = liste.splice(zahl(z, liste.length), 1)[0], typ = basis[k % basis.length].typ;
      return { id: basis.length + k, typ, x: ort.i + 0.5, y: ort.j + 0.5, leben: lebenAufEbene(typ, ebene, schule), blinken: 0, ...(GEGNERTYPEN[typ].phasen ? { phase: Object.keys(GEGNERTYPEN[typ].phasen)[0] } : {}) };
    });
    const alle = basis.concat(verstaerke(dazu, z.stand, schule).gegner);
    const anteil = basis.length / alle.length;
    let rest = 0; // Leben sind ganze Zahlen: was beim Runden übrig bleibt, geht an den nächsten Gegner, so stimmt die Summe
    return alle.map((g) => {
      const soll = g.leben * KOOP.leben * figuren.length * anteil + rest;
      const leben = Math.max(1, Math.round(soll));
      rest = soll - leben;
      return { ...g, leben, anteil };
    });
  }

  // Gegenstände eines Raums für mehrere Figuren. liste: aus gegenstaendeImRaum (im Schatzraum schon mit einem Podest je Figur). Zu jedem 'g' kommt je weiterer Figur ein Gegenstand
  // auf einer eigenen Kachel, gezogen für diese Figur (nichts, was sie schon ausgereizt hat; keine seltenen Fundstücke, die wirken ohnehin auf alle). Liegen mehrere Schätze da,
  // bekommen sie das Feld "podest" (Nummer des Raums): je Figur nur einer, siehe aufheben. Kiosk: siehe koopKiosk.
  function koopGegenstaende(liste, kacheln, figuren, stand, spieler, frei, gegner, raumNr) {
    if (figuren.length < 2) return liste;
    if (liste.filter((g) => SCHAETZE[g.typ]).length > 1) liste = liste.map((g) => (SCHAETZE[g.typ] ? { ...g, podest: raumNr } : g));
    const z = zieher((stand ^ (KOOP_SALZ + 1)) | 0);
    const anzahl = kacheln.join("").split("g").length - 1;
    const orte = anzahl > 0 ? koopPlaetze(kacheln, figuren).filter((p) => gegner.concat(figuren).every((e) => kachelAbstand(p, e) >= 1)) : [];
    for (let k = 0; k < anzahl * (figuren.length - 1); k++) {
      const plaetze = orte.filter((p) => liste.every((g) => kachelAbstand(p, g) >= KOOP.dingAbstand));
      if (plaetze.length === 0) break;
      const ort = plaetze[zahl(z, plaetze.length)], fuer = spieler[1 + k % (spieler.length - 1)];
      const gezogen = zufallsTyp(z.stand, [fuer], frei);
      const typ = aktiverTyp(gezogen.stand, spieler, AKTIV_CHANCE_RAUM) || gezogen.typ;
      z();
      liste = liste.concat([{ id: liste.length, typ, x: ort.i + 0.5, y: ort.j + 0.5 }]);
    }
    return liste;
  }

  // === Stockwerk: Türen und Raumwechsel ===
  // Der aktuelle Raum steht in zustand.raum; zustand.stockwerk = { aktuell, raeume } kennt alle Räume:
  // { gitter, kacheln, typ, besucht, gegenstaende } (typ: "start", "normal", "gegenstand" oder "treppe"; gegenstaende: was beim Verlassen noch lag).
  const SEITEN = {
    N: { di: 0, dj: -1, gegenueber: "S" },
    O: { di: 1, dj: 0, gegenueber: "W" },
    S: { di: 0, dj: 1, gegenueber: "N" },
    W: { di: -1, dj: 0, gegenueber: "O" },
  };

  // An welchem Rand liegt die Türkachel (i, j)? "N", "O", "S", "W" oder null.
  function tuerSeite(raum, i, j) {
    if (j === 0) return "N";
    if (j === raum.hoehe - 1) return "S";
    if (i === 0) return "W";
    if (i === raum.breite - 1) return "O";
    return null;
  }

  // Die Tür am Rand "seite" in diesem Raum, möglichst auf gleicher Höhe/Spalte "wunsch"; sonst die erste. null: keine.
  function tuerAmRand(raum, seite, wunsch) {
    const tueren = [];
    for (let j = 0; j < raum.hoehe; j++) {
      for (let i = 0; i < raum.breite; i++) {
        if (raum.kacheln[j][i] === "T" && tuerSeite(raum, i, j) === seite) tueren.push({ i, j });
      }
    }
    const waagerecht = seite === "N" || seite === "S";
    return tueren.find((k) => (waagerecht ? k.i : k.j) === wunsch) || tueren[0] || null;
  }

  // Wohin führt die Tür (i, j) des aktuellen Raums? { raum: Nummer, x, y } (Figur-Ankunft) oder null.
  function tuerZiel(stockwerk, raum, i, j) {
    const seite = tuerSeite(raum, i, j);
    if (!seite) return null;
    const von = stockwerk.raeume[stockwerk.aktuell].gitter;
    const nr = stockwerk.raeume.findIndex((r) => r.gitter.x === von.x + SEITEN[seite].di && r.gitter.y === von.y + SEITEN[seite].dj);
    if (nr < 0) return null;
    const nachbar = stockwerk.raeume[nr].kacheln;
    const gegenueber = SEITEN[seite].gegenueber;
    const tuer = tuerAmRand({ breite: nachbar[0].length, hoehe: nachbar.length, kacheln: nachbar }, gegenueber, seite === "N" || seite === "S" ? i : j);
    if (!tuer) return null;
    // Ankunft: eine Kachel hinter der Tür; ist sie nicht frei (Tisch), die nächste freie Bodenkachel (Mitte der Kachel)
    const hinein = SEITEN[gegenueber];
    const kachel = naechsteBodenkachel(nachbar, { i: tuer.i - hinein.di, j: tuer.j - hinein.dj });
    return kachel ? { raum: nr, x: kachel.i + 0.5, y: kachel.j + 0.5 } : null;
  }

  // Die nächste Kachel ab "start" (auch start selbst), auf der man stehen kann: weder Wand, Tisch noch Tür.
  // Breitensuche wie bei wegZu (Reihenfolge rechts, links, unten, oben), aber durch alle Kacheln des Raums.
  function naechsteBodenkachel(kacheln, start) {
    if (!kacheln[start.j] || kacheln[start.j][start.i] === undefined) return null;
    const besucht = new Set([start.j * 1000 + start.i]);
    const warteschlange = [start];
    for (let n = 0; n < warteschlange.length; n++) {
      const k = warteschlange[n];
      const zeichen = kacheln[k.j][k.i];
      if (zeichen !== "#" && zeichen !== "o" && zeichen !== "T") return k;
      for (const [di, dj] of NACHBARN.slice(0, 4)) {
        const i = k.i + di;
        const j = k.j + dj;
        if (!kacheln[j] || kacheln[j][i] === undefined || besucht.has(j * 1000 + i)) continue;
        besucht.add(j * 1000 + i);
        warteschlange.push({ i, j });
      }
    }
    return null;
  }

  // Raum betreten: Gegner und Gegenstände kommen aus den Kachelzeichen des Raums – außer der Raum
  // war schon besucht (dann ist er leer, und es liegt, was liegen blieb). Liefert die Teile des neuen Zustands.
  // ankunft: { x, y }, wo die Figuren den Raum betreten (Koop, #90: Zusatzgegner halten Abstand davon).
  function betreteRaum(zustand, nr, gegenstaendeAlt, ankunft) {
    const raeume = zustand.stockwerk.raeume.map((r, n) => (n === zustand.stockwerk.aktuell ? { ...r, gegenstaende: gegenstaendeAlt } : r));
    const team = dabei(zustand.spieler); // #98: nur wer noch mitspielt
    const figuren = team.map(() => ankunft);
    const ziel = raeume[nr].besucht ? raeume[nr] : { ...raeume[nr], kacheln: koopKiosk(koopKacheln(raeume[nr].kacheln, figuren), figuren) }; // #90: je Figur ein Podest; #98: mehr Ware
    let gegner = [];
    let gegenstaende = ziel.gegenstaende;
    let zufall = zustand.lauf && !ziel.besucht ? laufStand(zustand.lauf, 2, zustand.schule || 0, zustand.ebene, nr) : zustand.zufall; // #103
    let naechsteGegenstandId = zustand.naechsteGegenstandId;
    let naechsteId = zustand.naechsteId;
    if (!ziel.besucht) {
      const [ebene, schule] = DUNKEL.haerte(zustand); // #113: im Dark Mode sind alle Gegner so stark wie in Schule 3
      const roh = verstaerke(leichter(gegnerImRaum(ziel.kacheln, team.length, ebene, schule), zustand.modus), zufall, schule); // #83: Easy Mode
      gegner = koopGegner(roh.gegner, ziel.kacheln, figuren, zufall, ebene, schule);
      if (zustand.dunkel) gegner = dunkleGegner(zustand, gegner, ziel.kacheln, figuren, zufall);
      gegner = gegner.map((g) => ({ ...g, id: g.id + naechsteId })); // #90
      if (hatFluch(zustand.spieler)) gegner = fluchGegner(gegner); // #65: Nachsitzen-Zettel
      zufall = roh.stand;
      const neu = gegenstaendeImRaum(ziel.kacheln, zufall, team, pool(zustand), zustand.schule, !!zustand.dunkel);
      gegenstaende = koopGegenstaende(neu.gegenstaende, ziel.kacheln, figuren, zufall, team, pool(zustand), gegner, nr).map((d) => ({ ...d, id: d.id + naechsteGegenstandId })); // #90
      zufall = neu.stand;
      naechsteId += gegner.length;
      naechsteGegenstandId += gegenstaende.length;
    }
    raeume[nr] = { ...ziel, besucht: true, gegenstaende };
    const ereignis = ziel.besucht || zustand.dunkel ? null : ereignisStart(ziel.ereignis, gegner.length); // #104
    return {
      ereignis, ...(ereignis ? { meldung: { text: ereignisText(ereignis), ticksRest: MELDUNG_DAUER } } : {}),
      raum: { breite: ziel.kacheln[0].length, hoehe: ziel.kacheln.length, kacheln: ziel.kacheln, tuerenZu: gegner.length > 0 },
      stockwerk: { ...zustand.stockwerk, aktuell: nr, raeume }, // Thema und Zufalls-Kennzeichen bleiben
      gegner, gegenstaende, zufall, naechsteGegenstandId, naechsteId,
      ruhe: gegner.length > 0 ? ANKUNFT_RUHE : 0,
      zonen: [], // Bodenzonen (#61) enden beim Raumwechsel
      pfuetzen: [], // Pfützen (#75) ebenso
      strahlen: [], // Tintenstrahlen (#60) ebenso
      knalle: [], // Knalle und Blitze (#57): nicht in den neuen Raum mitnehmen
      objekte: [], // Raum-Objekte (#68) ebenso
    };
  }

  // Dark Mode (#113): die Gegner des Raums werden zu Untoten und neuen Arten; Zusatzgegner stehen nie nah an der Figur
  function dunkleGegner(zustand, gegner, kacheln, figuren, stand) {
    const plaetze = koopPlaetze(kacheln, figuren).filter((k) => figuren.every((f) => kachelAbstand(k, f) >= KOOP.figurAbstand) && gegner.every((g) => kachelAbstand(k, g) >= 0.9));
    const gross = kacheln[0].length > SICHT.breite || kacheln.length > SICHT.hoehe;
    return DUNKEL.verwandle(zustand, gegner, plaetze, stand, gross ? KOOP.hoechstensGross : figuren.length > 1 ? KOOP.hoechstens : DUNKEL.WERTE.hoechstens);
  }

  // Koop: Wer am Boden liegt (Geist), steht beim Betreten eines Raums und beim Stockwerkwechsel mit aufgerundet halben Herzen wieder auf
  // und ist dann UNVERWUNDBAR_DAUER Ticks unverwundbar (ausdrücklich gesetzt: bei einem Geist steht der Zähler sonst irgendwo still).
  function aufstehen(s) {
    if (s.raus) return s; // #98: ausgestiegen
    const s1 = s.umschlagWeg || s.alarmWeg || s.umschlagLaedt ? { ...s, umschlagWeg: false, alarmWeg: false, ...(s.umschlagLaedt ? { umschlagLaedt: 0 } : {}) } : s; // #58: Schutzumschlag und Alarmfolie wirken in jedem Raum neu
    const s2 = s1.raumTreffer ? { ...s1, raumTreffer: 0 } : s1; // #64: Fleißkärtchen zählt Treffer je Raum
    return lebt(s2) ? s2 : { ...s2, herzen: Math.max(1, Math.ceil(s2.herzenMax / 2)), unverwundbar: UNVERWUNDBAR_DAUER };
  }

  // Steht eine lebende Figur in einer offenen Tür, die zu einem Nachbarraum führt? Dann Raumwechsel:
  // alle Figuren erscheinen im Nachbarraum an der Tür gegenüber, Geschosse und Schläge verschwinden.
  // Liefert den neuen Zustand oder null (kein Wechsel).
  // Koop: Wer am Boden liegt, steht dabei mit `aufstehen` wieder auf. Alle Figuren kommen am selben Ort an.
  const UHR_ABSTAND = 3; // Kacheln vor einem Endgegner in der oberen Wand (Turmuhr), an denen man nach der oberen Tür erscheint
  function raumWechsel(zustand) {
    if (zustand.raum.tuerenZu) return null;
    for (const s of zustand.spieler.filter(lebt)) {
      const i = Math.floor(s.x);
      const j = Math.floor(s.y);
      if (!zustand.raum.kacheln[j] || zustand.raum.kacheln[j][i] !== "T") continue;
      const ziel = tuerZiel(zustand.stockwerk, zustand.raum, i, j);
      if (!ziel) continue;
      const da = zustand.stockwerk.raeume[ziel.raum];
      const uhr = da.besucht ? undefined : gegnerImRaum(da.kacheln, 1).find((g) => GEGNERTYPEN[g.typ].statisch); // hängt vor der oberen Tür: wer dort hereinkommt, stünde unsichtbar dahinter und beginnt weiter vorn
      const ort = { x: ziel.x, y: uhr && laengeXY(ziel.x - uhr.x, ziel.y - uhr.y) < UHR_ABSTAND ? uhr.y + UHR_ABSTAND : ziel.y }; // für alle Figuren
      const neu = betreteRaum(zustand, ziel.raum, zustand.gegenstaende, ort);
      return { ...zustand, ...neu, geschosse: [], spieler: zustand.spieler.map((f) => ({ ...aufstehen(f), x: ort.x, y: ort.y, schlag: null, ...(f.rutschX || f.rutschY ? { rutschX: 0, rutschY: 0 } : {}) })) };
    }
    return null;
  }

  // Steht eine lebende Figur in der offenen Ausgangstür 'X'? In der letzten Schule ist der Run dann gewonnen (Phase "sieg", mit derselben
  // Sperre wie bei "vorbei"); sonst geht es in die nächste Schule (schulWechsel). Liefert den neuen Zustand oder null.
  function ausgangDurchschritten(zustand) {
    if (zustand.raum.tuerenZu) return null;
    const drin = zustand.spieler.some((s) => lebt(s) && zustand.raum.kacheln[Math.floor(s.y)][Math.floor(s.x)] === "X");
    if (!drin) return null;
    if (zustand.dunkel && !zustand.dunkel.ende && zustand.schule === SCHULEN.length - 1) return dunkelEnde(zustand); // #113
    return (zustand.schule || 0) < SCHULEN.length - 1 ? schulWechsel(zustand) : { ...zustand, phase: "sieg", sperre: VORBEI_SPERRE };
  }

  // Neue Schule wie ein Stockwerkwechsel: oberste Ebene der nächsten Schule (ohne Frage), die Figuren behalten alles und stehen (Koop) wieder auf,
  // Statistik und neuFreigeschaltet laufen weiter. Die Meldung nennt Schule, Thema und Stockwerk.
  function schulWechsel(zustand) {
    const schule = (zustand.schule || 0) + 1;
    const ebene = schuleDaten(schule).ersteEbene !== undefined ? schuleDaten(schule).ersteEbene : OBERSTE_EBENE; // #97: das Mathe-Finale beginnt (und endet) im EG
    const neu = neuesSpiel(naechsterZufall(zustand.zufall), { phase: zustand.phase, schule, ebene, spieler: zustand.spieler.map(aufstehen), statistik: zustand.statistik, freigeschaltet: zustand.freigeschaltet, modus: zustand.modus, ...laufWeiter(zustand) });
    return { ...neu, tick: zustand.tick, neuFreigeschaltet: zustand.neuFreigeschaltet || [], meldung: { text: SCHULEN[schule].name + " – " + THEMEN[neu.stockwerk.thema].name + " – " + ebenenName(neu.ebene), ticksRest: MELDUNG_DAUER } };
  }

  // === Zufälliges Stockwerk (#8) ===
  // Ablauf: 1. Raumgraph als zufälliges Wachstum auf dem Gitter, 2. je Raum eine Vorlage (evtl. gespiegelt),
  // 3. Türen dort, wo Nachbarn verbunden sind, 4. Start, Gegner und Gegenstände auf freie Bodenkacheln.
  // Der Zufallsstand wird von Ziehung zu Ziehung weitergereicht (Funktion `zieher`), nie doppelt benutzt.
  const RAUM_BREITE = 20;
  const RAUM_HOEHE = 12;
  const RAEUME_MIN = 6;
  const RAEUME_MAX = 9;
  const SCHLEIFE_CHANCE = 0.25; // Chance je Nachbarpaar ohne Verbindung, trotzdem eine Tür zu bekommen
  const TUER_FREI = 2; // so viele Kacheln vor jeder Tür bleiben frei von Tischen
  const TUER_ABSTAND = 3; // Gegner, Gegenstände und Start stehen mindestens so weit von jeder Tür weg
  const GEGNER_ZEICHEN = Object.fromEntries(Object.entries(ZEICHEN_ZU_GEGNER).map(([zeichen, typ]) => [typ, zeichen]));
  const MAX_GEGNER_PRO_RAUM = 5;
  const OBERSTE_EBENE = 2; // der Run beginnt hier; 2 = oberstes, 1 = mittleres Stockwerk, 0 = Erdgeschoss (Ausgang statt Treppe)
  const GEGNER_PLUS_JE_EBENE = 2; // so viel mehr Gegner je Raum (und höheres Höchstmaß) für jede Ebene tiefer
  // Anteil der Grundleben, den ein normaler Gegner je Ebene tiefer dazubekommt (aufgerundet, siehe lebenAufEbene):
  // 0.75 -> 1. OG das 1,75-Fache, EG das 2,5-Fache (Vokabelheft 3 / 6 / 8 Leben, Kolben 2 / 4 / 5).
  const LEBEN_PLUS_JE_EBENE = 0.75;
  // Anteil, um den normale Gegner je Ebene tiefer schneller werden (siehe typAufEbene).
  const TEMPO_PLUS_JE_EBENE = 0.35;

  // Themen der Stockwerke: ein neues Thema ist ein neuer Eintrag hier (und ein Platz in THEMA_JE_EBENE).
  // gegner: Typ (Schlüssel in GEGNERTYPEN) -> Gewicht; je höher das Gewicht, desto häufiger wird der Typ gezogen.
  // farben: boden und wand tönen die Kacheln, akzent färbt die Themenanzeige.
  // Je tiefer das Stockwerk, desto stärker die Mischung (mehr Spitzer und Kopierer).
  const THEMEN = {
    sprachen: { name: "Sprachen", gegner: { vokabelheft: 4, kolben: 2, kopierer: 1 },
                farben: { boden: "#c9a24a", wand: "#d8b86a", akzent: "#e0b84a" } },
    naturwissenschaften: { name: "Naturwissenschaften", gegner: { kolben: 2, kopierer: 3, vokabelheft: 1, spitzer: 1 },
                           farben: { boden: "#3fae8a", wand: "#6fc9a8", akzent: "#4fd1a1" } },
    mathe: { name: "Mathe", gegner: { spitzer: 3, kopierer: 2, kolben: 1, vokabelheft: 1 },
             farben: { boden: "#3f6be0", wand: "#7f9ced", akzent: "#7fa0ff" } },
    // Themen der Schule 2 (siehe SCHULEN): Rosa, Rostbraun, dunkles Violett – deutlich anders als Blau, Grün und Gelb der Schule 1.
    sport: { name: "Sport", gegner: { kopierer: 3, spitzer: 2, vokabelheft: 1, kolben: 1, basketball: 3, beamer: 1 },
             farben: { boden: "#d0457a", wand: "#e47fa6", akzent: "#ff6fa0" } },
    kunst: { name: "Kunst", gegner: { kolben: 3, kopierer: 2, spitzer: 2, vokabelheft: 1, farbtopf: 3, basketball: 1 },
             farben: { boden: "#a8502c", wand: "#cc7a52", akzent: "#ff8a5a" } },
    informatik: { name: "Informatik", gegner: { spitzer: 3, kopierer: 3, kolben: 2, vokabelheft: 1, beamer: 3, farbtopf: 1 },
                  farben: { boden: "#4b3f6e", wand: "#7d70a8", akzent: "#c08cff" } },
    // Themen der Schule 3 (#74 Farben: Gold-Orange, Türkisgrün, Burgunder; #75 Gegner): die neuen Gegner der Schule 3 (Notenblatt, Reagenzglas, Bücherstapel) nur hier.
    musik: { name: "Musik", gegner: { notenblatt: 4, kopierer: 2, kolben: 2, spitzer: 1, vokabelheft: 1 },
             farben: { boden: "#c8782a", wand: "#e0a25c", akzent: "#ffb04a" } },
    chemie: { name: "Chemie", gegner: { reagenzglas: 4, kolben: 2, kopierer: 2, spitzer: 2, farbtopf: 1 },
              farben: { boden: "#2a9d8f", wand: "#5fc4b6", akzent: "#4ff0d0" } },
    bibliothek: { name: "Bibliothek", gegner: { buecherstapel: 4, notenblatt: 1, reagenzglas: 1, spitzer: 2, kopierer: 2, vokabelheft: 1 },
                  farben: { boden: "#7a2e3c", wand: "#a85868", akzent: "#ff7a90" } },
    // Thema des Mathe-Finales (#97): Tafelgrün mit Kreide-Akzent; Gegner aus allen Schulen, vor allem Spitzer und Bücherstapel.
    funktionen: { name: "Funktionen", gegner: { spitzer: 3, buecherstapel: 2, kopierer: 2, reagenzglas: 1, notenblatt: 1, kolben: 1 },
                  farben: { boden: "#2e5444", wand: "#4f7a66", akzent: "#d8f08a" } },
  };
  // Ebene (Index; 0 = Erdgeschoss) -> Schlüssel in THEMEN. Das oberste Stockwerk (Ebene 2) ist zugleich das Standardthema.
  // Feste Zuordnung statt Zufall: das Thema ist am Stockwerk ablesbar, und jeder Test kennt es ohne den Seed zu kennen.
  const THEMA_JE_EBENE = ["mathe", "naturwissenschaften", "sprachen"];
  const STANDARD_THEMA = THEMA_JE_EBENE[OBERSTE_EBENE];

  // Schulen (#30): Ein Run hat nacheinander diese Schulen (Kapitel). Eine neue Schule ist ein neuer Eintrag hier (und neue Themen in THEMEN).
  //   name: Anzeige; themen: Schlüssel in THEMEN, Index = Ebene (0 = EG, 2 = oberstes Stockwerk, wie THEMA_JE_EBENE);
  //   faktoren: zusätzlich zu den Zuschlägen je Ebene: leben (mal Leben normaler Gegner), tempo (mal Tempo normaler Gegner),
  //   gegnerPlus (so viele Gegner mehr je Raum, auch das Höchstmaß), endgegnerLeben (mal Leben des Endgegners; im Koop kommt sein koopFaktor dazu);
  //   eliteAnteil: Anteil der Gegner, die beim Raumaufbau verstärkt werden (#32; Typen mit "elite", siehe GEGNERTYPEN; Schule 1: 0, ohne Ziehung);
  //   endgegner: Schlüssel in GEGNERTYPEN, der im Ausgangsraum wartet (setzeAusgang setzt ihn im Ausgangsraum: Schule 1 die Glocke, Schule 2 die Ballmaschine, #33).
  // Schule 1 behält alle Werte des Spiels vor #30 (Faktoren 1). Gegnermischungen der neuen Themen: nur vorhandene Typen.
  const SCHULEN = [
    { name: "Schule 1", themen: THEMA_JE_EBENE, faktoren: { leben: 1, tempo: 1, gegnerPlus: 0, endgegnerLeben: 1 }, eliteAnteil: 0, endgegner: "schulglocke" },
    { name: "Schule 2", themen: ["sport", "kunst", "informatik"], faktoren: { leben: 1.5, tempo: 1.2, gegnerPlus: 2, endgegnerLeben: 1.5 }, eliteAnteil: 0.25, endgegner: "ballmaschine" },
    // Schule 3 (#74): schwerer als Schule 2; Endgegner ist die Turmuhr (#76), statisch in der oberen Wand des Ausgangsraums.
    { name: "Schule 3", themen: ["musik", "chemie", "bibliothek"], faktoren: { leben: 2, tempo: 1.35, gegnerPlus: 3, endgegnerLeben: 2 }, eliteAnteil: 0.4, endgegner: "turmuhr" },
    // Mathe-Finale (#97): kurzes letztes Level nach Schule 3 mit nur einem Stockwerk ("ersteEbene": 0, das EG mit dem Ausgangsraum) und dem Funktionator;
    // Werte wie Schule 3 (die Gegner im EG sind dort schon die stärksten). Sein Ausgang ist der Sieg.
    { name: "Mathe-Finale", themen: ["funktionen", "funktionen", "funktionen"], ersteEbene: 0, faktoren: { leben: 2, tempo: 1.35, gegnerPlus: 3, endgegnerLeben: 2 }, eliteAnteil: 0.4, endgegner: "funktionator" },
  ];
  const schuleDaten = (schule) => SCHULEN[schule || 0] || SCHULEN[0];
  const ebenenName = (ebene) => (ebene > 0 ? ebene + ". OG" : "EG");
  // Ort fürs HUD: "Schule 2 · 1. OG – Kunst"
  function ortText(zustand) {
    const thema = zustand.stockwerk && THEMEN[zustand.stockwerk.thema];
    return schuleDaten(zustand.schule).name + " · " + ebenenName(zustand.ebene) + (thema ? " – " + thema.name : "");
  }

  // Zieht aus { schluessel: gewicht } gewichtet einen Schlüssel (Reihenfolge der Einträge zählt, ein Zufallswurf je Ziehung).
  function ziehGewichtet(z, gewichte) {
    const schluessel = Object.keys(gewichte);
    let rest = z() * schluessel.reduce((summe, k) => summe + gewichte[k], 0); // Gewichte dürfen Kommazahlen sein
    for (const k of schluessel) {
      if (rest < gewichte[k]) return k;
      rest -= gewichte[k];
    }
    return schluessel[schluessel.length - 1];
  }

  // Raumvorlagen: nur Wände und Tische ('#', 'o', '.'); Türen, Start, Gegner und Gegenstände setzt die Erzeugung.
  // Ein neuer Raum ist ein neuer Eintrag hier. Die Randreihen bleiben Wand, vor den Türen wird frei geräumt.
  const RAUMVORLAGEN = [
    [ // leer mit wenigen Tischen
      "####################",
      "#..................#",
      "#....o.........o...#",
      "#..................#",
      "#......oo..........#",
      "#..................#",
      "#..................#",
      "#..........oo......#",
      "#..o...............#",
      "#..................#",
      "#..................#",
      "####################",
    ],
    [ // Block in der Mitte
      "####################",
      "#..................#",
      "#..................#",
      "#....oo.....oo.....#",
      "#..................#",
      "#........oo........#",
      "#........oo........#",
      "#..................#",
      "#....oo.....oo.....#",
      "#..................#",
      "#..................#",
      "####################",
    ],
    [ // Tischreihen mit Lücken
      "####################",
      "#..................#",
      "#..ooooo....ooooo..#",
      "#..................#",
      "#..................#",
      "#..................#",
      "#..................#",
      "#..................#",
      "#..................#",
      "#..ooooo....ooooo..#",
      "#..................#",
      "####################",
    ],
    [ // Säulen im Raster
      "####################",
      "#..................#",
      "#..o...o...o...o...#",
      "#..................#",
      "#..................#",
      "#..o...o...o...o...#",
      "#..................#",
      "#..................#",
      "#..o...o...o...o...#",
      "#..................#",
      "#..................#",
      "####################",
    ],
    [ // Tafelwand in der Mitte
      "####################",
      "#..................#",
      "#..................#",
      "#..................#",
      "#....oooooooooo....#",
      "#..................#",
      "#..................#",
      "#....oooooooooo....#",
      "#..................#",
      "#..................#",
      "#..................#",
      "####################",
    ],
    [ // zwei Gruppen in den Ecken
      "####################",
      "#..................#",
      "#.oo...........oo..#",
      "#.o.............o..#",
      "#..................#",
      "#..................#",
      "#..................#",
      "#..................#",
      "#.o.............o..#",
      "#.oo...........oo..#",
      "#..................#",
      "####################",
    ],
    [ // Tische an allen vier Türmitten (werden vor Türen weggeräumt, wenn dort eine Tür liegt)
      "####################",
      "#.........o........#",
      "#..................#",
      "#....o.......o.....#",
      "#..................#",
      "#..................#",
      "#o................o#",
      "#..................#",
      "#....o.......o.....#",
      "#..................#",
      "#.........o........#",
      "####################",
    ],
  ];

  // Raumformen (#81, aus prototypen/raumformen): Grundriss-Schablonen mit Innenwänden ('#'). Jede Form hängt ohne Wegräumen zusammen (Test in raumformen.test.js).
  //   ohne: Türseiten, die die Form in ihrer Grundlage nicht erlaubt (beim Spiegeln wandern sie mit: senkrecht gespiegelt wird aus "N" ein "S").
  //   passt: Raumarten, für die sie taugt: kampf (Start, normale Räume, Treppenraum), schatz (Podest), kiosk (Warenplätze), boss (Endgegner steht frei).
  //   Schatzraum und Kiosk nehmen nur Formen ohne Wände in der Mitte und nahe der Ware: Dort will man sich umsehen, nicht um Ecken laufen (Wunsch der Lehrkraft).
  //   breite/hoehe trägt jede Schablone selbst; der Generator nimmt nur Schablonen, die zur Raumgröße passen.
  // Eine neue Form ist ein neuer Eintrag hier.
  function schablone(name, ohne, passt, kacheln) {
    return { name, breite: kacheln[0].length, hoehe: kacheln.length, ohne, passt, kacheln };
  }
  const RAUMFORMEN = [
    schablone("L-Form", [], ["kampf"], [ // 1: Ecke versteckt Gegner hinter dem Knick
      "####################",
      "#..........#########",
      "#..........#########",
      "#...o......#########",
      "#..........#########",
      "#..................#",
      "#..................#",
      "#.........o........#",
      "#..................#",
      "#....o.............#",
      "#..................#",
      "####################",
    ]),
    schablone("Doppelraum", [], ["kampf"], [ // 2: zwei Kammern mit einem Durchgang
      "####################",
      "#......##..........#",
      "#......##...o......#",
      "#......##..........#",
      "#......##......o...#",
      "#..................#",
      "#..................#",
      "#......##..........#",
      "#..o...##......o...#",
      "#......##..........#",
      "#......##..........#",
      "####################",
    ]),
    schablone("Schulflur", [], ["kampf"], [ // 3: zwei Kacheln breiter Gang mit Nischen
      "####################",
      "#########..#########",
      "#########..#########",
      "###..####..####..###",
      "###..####..####..###",
      "#..................#",
      "#..................#",
      "###..####..####..###",
      "###..####..####..###",
      "#########..#########",
      "#########..#########",
      "####################",
    ]),
    schablone("Hufeisen", ["N"], ["kampf"], [ // 4: Wandzunge von oben, keine Nordtür
      "####################",
      "#.....########.....#",
      "#.....########.....#",
      "#.....########.....#",
      "#.....########.....#",
      "#.....########.....#",
      "#.....########.....#",
      "#..................#",
      "#....o........o....#",
      "#..................#",
      "#..................#",
      "####################",
    ]),
    schablone("Ring", [], ["kampf"], [ // 5: Innenblock, man läuft im Kreis
      "####################",
      "#..................#",
      "#..................#",
      "#..................#",
      "#.....########.....#",
      "#.....########.....#",
      "#.....########.....#",
      "#.....########.....#",
      "#..................#",
      "#..................#",
      "#..................#",
      "####################",
    ]),
    schablone("Kreuz", [], ["kampf", "boss"], [ // 6: vier Arme, offene Mitte
      "####################",
      "#######......#######",
      "#######......#######",
      "#######......#######",
      "#..................#",
      "#..................#",
      "#..................#",
      "#..................#",
      "#######......#######",
      "#######......#######",
      "#######......#######",
      "####################",
    ]),
    schablone("T-Form", [], ["kampf"], [ // 7: schmaler Stiel, breite Halle
      "####################",
      "########....########",
      "########....########",
      "########....########",
      "########....########",
      "#..................#",
      "#..................#",
      "#....o........o....#",
      "#..................#",
      "#..................#",
      "#..................#",
      "####################",
    ]),
    schablone("Z-Form", [], ["kampf"], [ // 8: zwei versetzte Kammern
      "####################",
      "#...........########",
      "#...........########",
      "#....o......########",
      "#...........########",
      "#..................#",
      "#..................#",
      "########...........#",
      "########......o....#",
      "########...........#",
      "########...........#",
      "####################",
    ]),
    schablone("Säulenhalle", [], ["kampf"], [ // 9: viele Säulen als Deckung
      "####################",
      "#..................#",
      "#..#...#....#...#..#",
      "#..................#",
      "#....#...##...#....#",
      "#..................#",
      "#..................#",
      "#....#...##...#....#",
      "#..................#",
      "#..#...#....#...#..#",
      "#..................#",
      "####################",
    ]),
    schablone("Zickzack", [], ["kampf"], [ // 10: drei Bahnen übereinander
      "####################",
      "#..................#",
      "#..................#",
      "#..................#",
      "##############.....#",
      "#..................#",
      "#..................#",
      "#.....##############",
      "#..................#",
      "#..................#",
      "#..................#",
      "####################",
    ]),
    schablone("Drei Kammern", [], ["kampf"], [ // 11: zwei versetzte Engstellen
      "####################",
      "#....##......##....#",
      "#............##....#",
      "#............##....#",
      "#....##......##....#",
      "#....##......##....#",
      "#....##......##....#",
      "#....##......##....#",
      "#....##............#",
      "#....##............#",
      "#....##......##....#",
      "####################",
    ]),
    schablone("Nischen am Rand", [], ["kampf", "boss"], [ // 12: offene Mitte, Buchten am Rand
      "####################",
      "#...#..#....#..#...#",
      "#...#..#....#..#...#",
      "###..............###",
      "#..................#",
      "#..................#",
      "#..................#",
      "#..................#",
      "###..............###",
      "#...#..#....#..#...#",
      "#...#..#....#..#...#",
      "####################",
    ]),
    schablone("Runde Arena", [], ["kampf", "schatz", "kiosk", "boss"], [ // 13: keine Ecken, viel Platz
      "####################",
      "#####..........#####",
      "###..............###",
      "##................##",
      "#..................#",
      "#..................#",
      "#..................#",
      "#..................#",
      "##................##",
      "###..............###",
      "#####..........#####",
      "####################",
    ]),
    schablone("Labyrinth", [], ["kampf"], [ // 14: kurze Mauerstücke, keine Sackgasse
      "####################",
      "#.....#......#.....#",
      "#.....#......#.....#",
      "#..####..##..####..#",
      "#..................#",
      "#...#..........#...#",
      "#...#...####...#...#",
      "#..................#",
      "#..####..##..####..#",
      "#.....#......#.....#",
      "#.....#......#.....#",
      "####################",
    ]),
    schablone("Raum im Raum", [], ["kampf"], [ // 15: Kämmerchen mit zwei Eingängen
      "####################",
      "#..................#",
      "#..................#",
      "#.....#..#####.....#",
      "#.....#......#.....#",
      "#.....#......#.....#",
      "#.....#......#.....#",
      "#.....#......#.....#",
      "#.....#####..#.....#",
      "#..................#",
      "#..................#",
      "####################",
    ]),
  ];
  // So oft wird statt einer alten Vorlage eine passende Form genommen (wenn es für Raumart und Türen eine gibt).
  const FORM_ANTEIL = 0.5;
  const FORM_SALZ = 0x4b1d9e37; // eigene Abwandlung des Stands: die Ziehungen des Generators bleiben dieselben, mit oder ohne Form

  // Türkachel (i, j) je Seite eines Raums mit b × h Kacheln: immer die Mitte des Rands (20 × 12: N/S bei i = 10, W/O bei j = 6; #82: auch in großen Räumen).
  const tuerOrt = (seite, b, h) => ({ N: { i: Math.floor(b / 2), j: 0 }, S: { i: Math.floor(b / 2), j: h - 1 }, W: { i: 0, j: Math.floor(h / 2) }, O: { i: b - 1, j: Math.floor(h / 2) } })[seite];

  // === Große Räume (#82) ===
  // Räume größer als das Sichtfeld (SICHT, so viel zeigt der Bildschirm; ein normaler Raum passt genau hinein): 40 × 12, 20 × 24, 30 × 18.
  // Ein großer Raum belegt wie jeder Raum einen Platz im Raster, seine Türen liegen in der Mitte der Seiten (tuerOrt). Nur Kampfräume werden groß,
  // gewählt aus dem Stand (ohne ihn zu verbrauchen, wie Schatzraum und Kiosk). Der Platz wird zuerst wie ein normaler Raum gebaut (so bleibt die
  // Ziehfolge aller übrigen Räume gleich), dann ersetzt grosserRaum ihn: eigene Vorlage und Spiegelung aus einem eigenen Zufallsstand, die Gegner des
  // normalen Raums plus so viele, dass ihre Zahl mit der Wurzel der Fläche wächst, alle außerhalb des Bildes beim Betreten durch eine Tür zum Start hin.
  const SICHT = { breite: RAUM_BREITE, hoehe: RAUM_HOEHE };
  const GROSS_SALZ = 0x5a3c96e1;
  const GROSS_CHANCE = 0.17; // Anteil der Kampfräume, die groß werden (etwa jeder 5. bis 6.)
  const GROSS_SICHT_RAND = 1; // so viele Kacheln um das Bild beim Betreten bleiben zusätzlich frei von Gegnern
  const GROSSE_VORLAGEN = [
    [ // breit: Flur mit Säulen und Tischgruppen
      "########################################",
      "#......................................#",
      "#..o....o....o....o....o....o....o.....#",
      "#......................................#",
      "#......oo..........oo..........oo......#",
      "#......................................#",
      "#......................................#",
      "#......oo..........oo..........oo......#",
      "#......................................#",
      "#..o....o....o....o....o....o....o.....#",
      "#......................................#",
      "########################################",
    ],
    [ // breit: Doppelklasse, Regale in der Mitte mit Durchgang
      "########################################",
      "#..................oo..................#",
      "#..ooo..ooo..ooo...oo...ooo..ooo..ooo..#",
      "#..................oo..................#",
      "#..ooo..ooo..ooo........ooo..ooo..ooo..#",
      "#......................................#",
      "#......................................#",
      "#..ooo..ooo..ooo........ooo..ooo..ooo..#",
      "#..................oo..................#",
      "#..ooo..ooo..ooo...oo...ooo..ooo..ooo..#",
      "#..................oo..................#",
      "########################################",
    ],
    [ // hoch: Treppenhalle mit Tischgruppen
      "####################",
      "#..................#",
      "#..o...o....o...o..#",
      "#..................#",
      "#......oooooo......#",
      "#..................#",
      "#..o............o..#",
      "#..................#",
      "#....oo......oo....#",
      "#..................#",
      "#..o............o..#",
      "#..................#",
      "#..................#",
      "#..o............o..#",
      "#..................#",
      "#....oo......oo....#",
      "#..................#",
      "#..o............o..#",
      "#..................#",
      "#......oooooo......#",
      "#..................#",
      "#..o...o....o...o..#",
      "#..................#",
      "####################",
    ],
    [ // hoch: Bibliotheksgänge mit Regalen
      "####################",
      "#..................#",
      "#..o..o......o..o..#",
      "#..o..o......o..o..#",
      "#..o..o......o..o..#",
      "#..................#",
      "#..oooo......oooo..#",
      "#..................#",
      "#..................#",
      "#..o..o......o..o..#",
      "#..o..o......o..o..#",
      "#..................#",
      "#..................#",
      "#..o..o......o..o..#",
      "#..o..o......o..o..#",
      "#..................#",
      "#..................#",
      "#..oooo......oooo..#",
      "#..................#",
      "#..o..o......o..o..#",
      "#..o..o......o..o..#",
      "#..o..o......o..o..#",
      "#..................#",
      "####################",
    ],
    [ // groß: Aula mit Säulen
      "##############################",
      "#............................#",
      "#..o.....o.....o.....o....o..#",
      "#............................#",
      "#............................#",
      "#.....oo..............oo.....#",
      "#.....oo..............oo.....#",
      "#............................#",
      "#..o.....o..........o.....o..#",
      "#............................#",
      "#............................#",
      "#.....oo..............oo.....#",
      "#.....oo..............oo.....#",
      "#............................#",
      "#............................#",
      "#..o.....o.....o.....o....o..#",
      "#............................#",
      "##############################",
    ],
    [ // groß: Mensa mit Tischreihen
      "##############################",
      "#............................#",
      "#..oooo....oooo....oooo......#",
      "#............................#",
      "#............................#",
      "#..oooo....oooo....oooo......#",
      "#............................#",
      "#........................oo..#",
      "#........................oo..#",
      "#............................#",
      "#..oooo....oooo....oooo......#",
      "#............................#",
      "#............................#",
      "#..oooo....oooo....oooo......#",
      "#............................#",
      "#............................#",
      "#............................#",
      "##############################",
    ],
  ];

  // Welche Plätze des Stockwerks werden groß? Nie Start (0), Treppen- oder Ausgangsraum, Schatzraum oder Kiosk. Liefert ein Set der Nummern.
  function grosseRaumNrn(stand, anzahl, ausgenommen) {
    const nrn = new Set();
    for (let n = 1; n < anzahl; n++) {
      if (!ausgenommen.includes(n) && zufallszahl((stand ^ (GROSS_SALZ + n)) | 0).wert < GROSS_CHANCE) nrn.add(n);
    }
    return nrn;
  }

  // Welche Kacheln { i, j } zeigt das Bild (mit GROSS_SICHT_RAND ringsum), wenn eine Figur bei (x, y) in einem Raum mit b × h Kacheln steht? Die Kamera zeigt sie in der Mitte, am Raumrand begrenzt.
  function bildBei(x, y, b, h) {
    const kx = Math.max(0, Math.min(b - SICHT.breite, x - SICHT.breite / 2)), ky = Math.max(0, Math.min(h - SICHT.hoehe, y - SICHT.hoehe / 2));
    return (k) => k.i + 1 > kx - GROSS_SICHT_RAND && k.i < kx + SICHT.breite + GROSS_SICHT_RAND && k.j + 1 > ky - GROSS_SICHT_RAND && k.j < ky + SICHT.hoehe + GROSS_SICHT_RAND;
  }

  // Der große Raum für einen Platz (Zeilen als Arrays wie raumAusVorlage). stand: eigener Zufallsstand; seiten: Seiten mit Tür;
  // eingaenge: Seiten zum Start hin (der Nachbar liegt eine Tür näher am Start), die erste ist der Haupteingang;
  // gegner: Gegnerzeichen des normalen Raums an diesem Platz; gegenstand: liegt dort ein Gegenstand; gegnerListe: Gewichte des Themas.
  // Gegner stehen möglichst außer Sicht von jeder Tür, sonst von allen Eingängen, sonst vom Haupteingang (ein breiter Raum mit Türen links und rechts
  // ist von beiden Türen aus ganz zu sehen).
  function grosserRaum(stand, seiten, eingaenge, gegner, gegenstand, gegnerListe) {
    const gz = zieher(stand);
    let zeilen = raumAusVorlage(gz, seiten, null, GROSSE_VORLAGEN);
    if (!tuerenVerbunden(zeilen)) zeilen = zeilen.map((zeile) => zeile.map((c) => (c === "o" ? "." : c))); // Sicherung, ohne Zufall
    const b = zeilen[0].length, h = zeilen.length;
    // Bild beim Betreten durch die Tür "seite": die Kamera zeigt die Figur (eine Kachel hinter der Tür) in der Mitte, am Raumrand begrenzt (wie Kamera.ziel in js/kamera.js)
    const imBild = (seite) => {
      const t = tuerOrt(seite, b, h), hinein = SEITEN[SEITEN[seite].gegenueber];
      return bildBei(t.i + hinein.di + 0.5, t.j + hinein.dj + 0.5, b, h);
    };
    const alleFrei = freieKacheln(zeilen);
    const anzahl = Math.max(gegner.length + 1, Math.round(gegner.length * Math.sqrt((b * h) / (RAUM_BREITE * RAUM_HOEHE))));
    const ausserSicht = (tueren) => { const sichten = tueren.map(imBild); return alleFrei.filter((k) => sichten.every((s) => !s(k))); };
    const versteckt = [seiten, eingaenge].map(ausserSicht).find((l) => l.length >= anzahl) || ausserSicht(eingaenge.slice(0, 1));
    const zeichen = gegner.slice();
    while (zeichen.length < anzahl) zeichen.push(GEGNER_ZEICHEN[ziehGewichtet(gz, gegnerListe)]);
    for (const c of zeichen) setzeZufaellig(gz, zeilen, versteckt.length > 0 ? versteckt : alleFrei.filter((k) => zeilen[k.j][k.i] === "."), c); // reicht der Platz außer Sicht nicht: irgendwo frei
    if (gegenstand) setzeDing(gz, zeilen, alleFrei.filter((k) => zeilen[k.j][k.i] === "."));
    return zeilen;
  }

  // Ein Zufallsgenerator mit Stand: z() liefert eine Zahl in [0, 1) und dreht den Stand weiter; z.stand liest den aktuellen Stand.
  // Das ist die einzige Stelle im Kern mit veränderlichem Zustand (sonst gilt: Zustand rein, neuer Zustand raus):
  // Die Erzeugung zieht sehr oft nacheinander, und den Stand überall von Hand weiterzureichen wäre unleserlich.
  // Der Stand ist deshalb in der Funktion versteckt und von außen nur lesbar.
  function zieher(stand) {
    let aktuell = stand;
    const z = () => {
      const r = zufallszahl(aktuell);
      aktuell = r.stand;
      return r.wert;
    };
    Object.defineProperty(z, "stand", { get: () => aktuell });
    return z;
  }
  const zahl = (z, n) => Math.floor(z() * n); // ganze Zahl 0 .. n-1

  // Schritt 1: Gitterplätze und Verbindungen. Liefert { orte: [{x, y}], kanten: Set "a-b" mit a < b }.
  // Der erste Ort ist der Start; jeder neue Raum wächst an einem zufälligen vorhandenen an (also zusammenhängend).
  function raumgraph(z) {
    const anzahl = RAEUME_MIN + zahl(z, RAEUME_MAX - RAEUME_MIN + 1);
    const orte = [{ x: 0, y: 0 }];
    const kanten = new Set();
    const nr = (x, y) => orte.findIndex((o) => o.x === x && o.y === y);
    const kante = (a, b) => Math.min(a, b) + "-" + Math.max(a, b);
    while (orte.length < anzahl) {
      const von = zahl(z, orte.length);
      const [dx, dy] = Object.values(SEITEN).map((s) => [s.di, s.dj])[zahl(z, 4)];
      const x = orte[von].x + dx;
      const y = orte[von].y + dy;
      if (nr(x, y) >= 0) continue;
      orte.push({ x, y });
      kanten.add(kante(von, orte.length - 1));
    }
    // zusätzliche Türen zwischen Nachbarn, die noch nicht verbunden sind (Schleifen im Stockwerk)
    for (let a = 0; a < orte.length; a++) {
      for (const seite of ["O", "S"]) {
        const b = nr(orte[a].x + SEITEN[seite].di, orte[a].y + SEITEN[seite].dj);
        if (b >= 0 && !kanten.has(kante(a, b)) && z() < SCHLEIFE_CHANCE) kanten.add(kante(a, b));
      }
    }
    return { orte, kanten, nr, kante };
  }

  // Schritt 2 und 3: Vorlage wählen, zufällig spiegeln, Türen setzen und davor die Tische wegräumen.
  // Liefert ein Feld aus Zeichenlisten (Zeilen als Arrays), damit einzelne Kacheln änderbar sind.
  // vorlagen: Auswahl der Grundrisse (große Räume #82: GROSSE_VORLAGEN, dort ohne Form).
  // form (#81): eine Schablone aus RAUMFORMEN oder null (dann die gezogene alte Vorlage). Gezogen wird in beiden Fällen gleich oft (Vorlage, zwei Spiegelungen);
  // schließt die Form eine der Türseiten aus, gilt die erste erlaubte Lage nach der gezogenen (waagrecht, senkrecht, beides umgedreht).
  function raumAusVorlage(z, seiten, form, vorlagen = RAUMVORLAGEN) {
    const vorlage = vorlagen[zahl(z, vorlagen.length)];
    let lage = { w: z() < 0.5, s: z() < 0.5 };
    if (form) lage = [lage, { w: !lage.w, s: lage.s }, { w: lage.w, s: !lage.s }, { w: !lage.w, s: !lage.s }].find((l) => formErlaubt(form, seiten, l));
    let zeilen = (form ? form.kacheln : vorlage).map((zeile) => zeile.split(""));
    if (lage.w) zeilen = zeilen.map((zeile) => zeile.reverse());
    if (lage.s) zeilen = zeilen.reverse();
    for (const seite of seiten) {
      const t = tuerOrt(seite, zeilen[0].length, zeilen.length);
      zeilen[t.j][t.i] = "T";
      for (let j = t.j - TUER_FREI; j <= t.j + TUER_FREI; j++) {
        for (let i = t.i - TUER_FREI; i <= t.i + TUER_FREI; i++) {
          if (zeilen[j] && zeilen[j][i] === "o") zeilen[j][i] = ".";
        }
      }
    }
    return zeilen;
  }

  // Ausgeschlossene Türseiten einer Form in der Lage { w, s } (w: waagrecht gespiegelt, s: senkrecht); erlaubt, wenn keine davon eine Tür bekommt.
  const SPIEGEL = { w: { N: "N", S: "S", W: "O", O: "W" }, s: { N: "S", S: "N", W: "W", O: "O" } };
  function formErlaubt(form, seiten, lage) {
    return form.ohne.map((x) => (lage.w ? SPIEGEL.w[x] : x)).map((x) => (lage.s ? SPIEGEL.s[x] : x)).every((x) => !seiten.includes(x));
  }
  // Form für einen Raum (#81) oder null (alte Vorlage). zf: eigener Zieher des Stockwerks, je Raum genau zwei Ziehungen. art: kampf, schatz, kiosk, boss
  // oder null (keine Form). In Frage kommen Formen in Raumgröße, die zur Art passen und in mindestens einer Lage alle Türseiten erlauben.
  function waehleForm(zf, art, seiten) {
    const wurf = zf(), welche = zf();
    if (!art || wurf >= FORM_ANTEIL) return null;
    const lagen = [{ w: false, s: false }, { w: true, s: false }, { w: false, s: true }, { w: true, s: true }];
    const kandidaten = RAUMFORMEN.filter((f) => f.breite === RAUM_BREITE && f.hoehe === RAUM_HOEHE && f.passt.includes(art) && lagen.some((l) => formErlaubt(f, seiten, l)));
    return kandidaten.length === 0 ? null : kandidaten[Math.floor(welche * kandidaten.length)];
  }

  // Welche Seiten eines Raums haben eine Tür? Aus den Kacheln gelesen, Reihenfolge N, S, W, O (z. B. für die Mini-Karte).
  function tuerSeiten(kacheln) {
    const seiten = [];
    if (kacheln[0].includes("T")) seiten.push("N");
    if (kacheln[kacheln.length - 1].includes("T")) seiten.push("S");
    if (kacheln.some((zeile) => zeile[0] === "T")) seiten.push("W");
    if (kacheln.some((zeile) => zeile[zeile.length - 1] === "T")) seiten.push("O");
    return seiten;
  }

  // Auf welchen Seiten des aktuellen Raums führt eine Tür in den Raum des Endgegners (typ "ausgang")? Nur für die Anzeige der Bosstür (#87).
  function bossSeiten(stockwerk) {
    const hier = stockwerk && stockwerk.raeume && stockwerk.raeume[stockwerk.aktuell];
    if (!hier || !hier.gitter) return [];
    return tuerSeiten(hier.kacheln).filter((s) => stockwerk.raeume.some((r) => r.typ === "ausgang" && r.gitter && r.gitter.x === hier.gitter.x + SEITEN[s].di && r.gitter.y === hier.gitter.y + SEITEN[s].dj));
  }

  // Freie Bodenkacheln (noch '.'), die weit genug von allen Türen entfernt sind.
  function freieKacheln(zeilen) {
    const tueren = [];
    zeilen.forEach((zeile, j) => zeile.forEach((c, i) => { if (c === "T") tueren.push({ i, j }); }));
    const frei = [];
    zeilen.forEach((zeile, j) => zeile.forEach((c, i) => {
      if (c === "." && tueren.every((t) => Math.max(Math.abs(t.i - i), Math.abs(t.j - j)) >= TUER_ABSTAND)) frei.push({ i, j });
    }));
    return frei;
  }

  // Setzt "zeichen" auf eine zufällige freie Kachel der Liste (und nimmt diese aus der Liste).
  function setzeZufaellig(z, zeilen, frei, zeichen) {
    if (frei.length === 0) return;
    const { i, j } = frei.splice(zahl(z, frei.length), 1)[0];
    zeilen[j][i] = zeichen;
  }

  // Keine Wand auf den acht Nachbarkacheln?
  const ohneWand = (zeilen, { i, j }) => [-1, 0, 1].every((dj) => [-1, 0, 1].every((di) => (zeilen[j + dj] || [])[i + di] !== "#"));
  // Ein Gegenstand 'g' liegt frei im Raum, nicht an einer Wand; nur wenn es keine solche Kachel gibt (enger Flur), irgendwo. Gezogen wird immer gleich oft.
  function setzeDing(z, zeilen, frei) {
    const offen = frei.filter((k) => ohneWand(zeilen, k)), liste = offen.length ? offen : frei;
    if (liste.length === 0) return;
    const ort = liste[zahl(z, liste.length)];
    frei.splice(frei.indexOf(ort), 1);
    zeilen[ort.j][ort.i] = "g";
  }

  // Jede Tür muss von jeder anderen im Raum erreichbar sein (Breitensuche wie die Gegner); sonst werden die Tische weggeräumt.
  function tuerenVerbunden(zeilen) {
    const raum = { breite: zeilen[0].length, hoehe: zeilen.length, kacheln: zeilen.map((zeile) => zeile.join("")), tuerenZu: false };
    const tueren = [];
    zeilen.forEach((zeile, j) => zeile.forEach((c, i) => { if (c === "T") tueren.push({ i, j }); }));
    return tueren.every((t) => wegZu(raum, tueren[0], t) !== null);
  }

  // Die Treppe ('t') kommt auf die freie Kachel, die der Raummitte am nächsten liegt und von der Tür aus erreichbar ist (ohne Zufall).
  function setzeTreppe(zeilen, frei, zeichen = "t") {
    const raum = { breite: zeilen[0].length, hoehe: zeilen.length, kacheln: zeilen.map((zeile) => zeile.join("")), tuerenZu: false };
    const tuer = [].concat(...zeilen.map((zeile, j) => zeile.map((c, i) => (c === "T" ? { i, j } : null)))).find(Boolean);
    const mitte = (k) => laengeXY(k.i - raum.breite / 2 + 0.5, k.j - raum.hoehe / 2 + 0.5);
    const geordnet = frei.slice().sort((a, b) => mitte(a) - mitte(b) || a.j - b.j || a.i - b.i);
    const ort = geordnet.find((k) => wegZu(raum, tuer, k) !== null) || geordnet[0];
    if (ort) zeilen[ort.j][ort.i] = zeichen;
  }

  // Ausgangsraum (Erdgeschoss): Die Ausgangstür 'X' kommt in die Randwand, möglichst gegenüber der ersten Tür (sonst an eine andere
  // Seite ohne Tür, zuletzt oben links neben der Mitte); die Schulglocke 'B' steht AUSGANG_ABSTAND Kacheln davor in den Raum hinein.
  // Der ganze Raum ist schon leer (siehe erzeugeStockwerk); die Räumung um beide bleibt als Sicherung. Liefert die Kachel der Glocke { i, j }.
  const AUSGANG_ABSTAND = 3;
  const GLOCKE_FREI = 2; // so viele Kacheln rund um die Glocke bleiben frei von Tischen
  // Seite der Ausgangstür (oder undefined, wenn keine frei ist).
  function ausgangSeite(seiten, statisch) {
    const gegenueber = SEITEN[seiten[0] || "N"].gegenueber;
    return [gegenueber, "N", "O", "S", "W"].find((seite) => !seiten.includes(seite) && !(statisch && seite === "N"));
  }
  // statisch (Turmuhr, #76): der Endgegner sitzt in der oberen Wand (Mitte, in der ersten Reihe des Raums) statt vor der Tür; die Ausgangstür kommt dann nie nach oben
  // (sonst unter die Uhr). Eine obere Tür des Raums bleibt: sie ist im Kampf zu wie alle, die Uhr hängt davor.
  // obenFrei (Funktionator, #97): Ausgang nie oben, der Endgegner steht oben in der Mitte auf seiner Bahn (Zeile FUNKTIONATOR.bahnY, wie im Testraum).
  function setzeAusgang(zeilen, seiten, zeichen = "B", statisch = false, obenFrei = false) { // zeichen: das Zeichen des Endgegners der Schule (siehe ZEICHEN_ZU_GEGNER)
    const frei = ausgangSeite(seiten, statisch || obenFrei);
    const ort = frei ? tuerOrt(frei, zeilen[0].length, zeilen.length) : { i: 3, j: 0 };
    const seite = frei || "N";
    const hinein = SEITEN[SEITEN[seite].gegenueber];
    const oben = tuerOrt("N", zeilen[0].length, zeilen.length).i;
    const glocke = statisch ? { i: oben, j: 1 } : obenFrei ? { i: oben, j: FUNKTIONATOR.bahnY } : { i: ort.i + hinein.di * AUSGANG_ABSTAND, j: ort.j + hinein.dj * AUSGANG_ABSTAND };
    zeilen[ort.j][ort.i] = "X";
    for (let j = ort.j - TUER_FREI; j <= ort.j + TUER_FREI; j++) {
      for (let i = ort.i - TUER_FREI; i <= ort.i + TUER_FREI; i++) if (zeilen[j] && zeilen[j][i] === "o") zeilen[j][i] = ".";
    }
    for (let j = glocke.j - GLOCKE_FREI; j <= glocke.j + GLOCKE_FREI; j++) {
      for (let i = glocke.i - GLOCKE_FREI; i <= glocke.i + GLOCKE_FREI; i++) if (zeilen[j] && zeilen[j][i] === "o") zeilen[j][i] = ".";
    }
    zeilen[glocke.j][glocke.i] = zeichen;
    return glocke;
  }

  // Das ganze Stockwerk der Ebene "ebene" aus einem Zufallsstand. Liefert { definition: [{ gitter, kacheln, typ }], stand }.
  // "thema": Schlüssel in THEMEN (Standard: das Thema der Ebene in der Schule "schule", Standard 0); aus seiner Gegnerliste kommen alle Gegner.
  function erzeugeStockwerk(stand, ebene = OBERSTE_EBENE, thema, schule = 0) {
    thema = thema || schuleDaten(schule).themen[ebene] || STANDARD_THEMA;
    const z = zieher(stand);
    if (!THEMEN[thema]) throw new Error('Unbekanntes Thema "' + thema + '"; bekannt: ' + Object.keys(THEMEN).join(", "));
    const gegnerListe = THEMEN[thema].gegner;
    const graph = raumgraph(z);
    const { orte, kanten, nr, kante } = graph;
    // Abstand jedes Raums vom Start (Räume in Türen-Schritten, Breitensuche); der weiteste wird der Treppenraum
    const abstand = new Map([[0, 0]]);
    const schlange = [0];
    for (let n = 0; n < schlange.length; n++) {
      const von = schlange[n];
      for (let b = 0; b < orte.length; b++) {
        if (!kanten.has(kante(von, b)) || abstand.has(b)) continue;
        abstand.set(b, abstand.get(von) + 1);
        schlange.push(b);
      }
    }
    const endgegnerTyp = GEGNERTYPEN[schuleDaten(schule).endgegner];
    // #97: Braucht der Endgegner den oberen Rand (obenFrei), wird im EG der weiteste Raum ohne Tür oben der Ausgangsraum (gibt es keinen: wie sonst der weiteste)
    const obenZu = (k) => !kanten.has(kante(k, nr(orte[k].x, orte[k].y - 1)));
    const kandidaten = endgegnerTyp.obenFrei && ebene <= 0 && [...abstand.keys()].some((k) => k > 0 && obenZu(k)) ? [...abstand.keys()].filter((k) => k > 0 && obenZu(k)) : [...abstand.keys()];
    const treppe = kandidaten.reduce((beste, k) => (abstand.get(k) > abstand.get(beste) ? k : beste), kandidaten[0]);
    const schatzNr = schatzraumNr(stand, orte.length, treppe); // #43
    const kioskNr = kioskraumNr(stand, orte.length, treppe, schatzNr); // #45
    const zf = zieher((stand ^ FORM_SALZ) | 0); // Raumformen (#81): eigener Zieher, damit die übrigen Ziehungen bleiben, wie sie waren
    const endgegnerStatisch = !!endgegnerTyp.statisch, obenFrei = !!endgegnerTyp.obenFrei;
    const grossNrn = grosseRaumNrn(stand, orte.length, [treppe, schatzNr, kioskNr]); // #82
    const definition = orte.map((ort, n) => {
      // Seiten dieses Raums, an denen ein verbundener Nachbar liegt: dort kommt eine Tür hin
      const seiten = Object.keys(SEITEN).filter((s) => {
        const b = nr(ort.x + SEITEN[s].di, ort.y + SEITEN[s].dj);
        return b >= 0 && kanten.has(kante(n, b));
      });
      const istAusgang = n === treppe && ebene <= 0;
      // Raumart für die Form: der Bossraum nur mit freier Seite für den Ausgang (sonst säße die Ausgangstür im Notfallplatz oben links, in einer Form evtl. in der Wand)
      const art = istAusgang ? (ausgangSeite(seiten, endgegnerStatisch || obenFrei) && !obenFrei ? "boss" : null) : n === kioskNr ? "kiosk" : n === schatzNr ? "schatz" : "kampf"; // obenFrei: ohne Form, ein leeres Rechteck wie der Testraum
      let zeilen = raumAusVorlage(z, seiten, waehleForm(zf, art, seiten));
      if (!tuerenVerbunden(zeilen)) zeilen = zeilen.map((zeile) => zeile.map((c) => (c === "o" ? "." : c))); // Sicherung, ohne Zufall
      if (istAusgang) zeilen = zeilen.map((zeile, j) => zeile.map((c, i) => (c === "o" && j > 0 && j < zeilen.length - 1 && i > 0 && i < zeile.length - 1 ? "." : c))); // Bossraum leer: keine Tische (die Glocke bleibt nie hängen, Ausweichen ist ehrlich)
      const glockenort = istAusgang ? setzeAusgang(zeilen, seiten, GEGNER_ZEICHEN[schuleDaten(schule).endgegner], endgegnerStatisch, obenFrei) : null;
      const frei = freieKacheln(zeilen).filter((k) => !glockenort || Math.max(Math.abs(k.i - glockenort.i), Math.abs(k.j - glockenort.j)) > GLOCKE_FREI);
      if (n === 0) setzeZufaellig(z, zeilen, frei, "S");
      else if (!istAusgang) { // im Ausgangsraum wartet nur die Glocke
        const grundanzahl = 1 + Math.floor(abstand.get(n) / 2); // steigt mit dem Abstand vom Start
        const plus = (OBERSTE_EBENE - ebene) * GEGNER_PLUS_JE_EBENE + schuleDaten(schule).faktoren.gegnerPlus; // tiefere Stockwerke und spätere Schulen sind schwerer
        const anzahl = Math.min(MAX_GEGNER_PRO_RAUM + plus, grundanzahl + zahl(z, 2) + plus);
        for (let k = 0; k < anzahl; k++) {
          setzeZufaellig(z, zeilen, frei, GEGNER_ZEICHEN[ziehGewichtet(z, gegnerListe)]);
        }
      }
      // Im Startraum liegt mit Chance 1/2 ein Gegenstand, in jedem anderen mit Chance 1/3; höchstens einer je Raum
      const wuerfel = zahl(z, n === 0 ? 2 : 3);
      const gegenstaende = wuerfel === 0 ? 1 : 0;
      for (let k = 0; k < gegenstaende; k++) setzeDing(z, zeilen, frei);
      if (n === treppe && ebene > 0) setzeTreppe(zeilen, frei); // im Erdgeschoss gibt es keine Treppe
      if (n === schatzNr) machSchatzraum(zeilen); // #43: leer, mit Podest
      if (n === kioskNr) machKiosk(zeilen, 3 + Math.floor(zufallszahl((stand ^ (KIOSK_SALZ + 3)) | 0).wert * 2)); // #45: leer, mit 3 oder 4 Warenplätzen
      if (grossNrn.has(n)) { // #82: großer Raum statt des normalen; Eingang = Tür zum Nachbarn, der dem Start näher liegt
        const eingaenge = seiten.filter((s) => abstand.get(nr(ort.x + SEITEN[s].di, ort.y + SEITEN[s].dj)) === abstand.get(n) - 1);
        const gegner = [].concat(...zeilen).filter((c) => ZEICHEN_ZU_GEGNER[c]);
        zeilen = grosserRaum(zufallszahl((stand ^ (GROSS_SALZ + 7919 * n)) | 0).stand, seiten, eingaenge, gegner, gegenstaende > 0, gegnerListe);
      }
      const typ = n === kioskNr ? "kiosk" : n === schatzNr ? "schatz" : n === 0 ? "start" : n === treppe ? (ebene > 0 ? "treppe" : "ausgang") : gegenstaende > 0 ? "gegenstand" : "normal";
      return { gitter: ort, kacheln: zeilen.map((zeile) => zeile.join("")), typ };
    });
    return { definition: mitEreignis(definition, stand, ebene, thema, schule), stand: z.stand };
  }

  // Die Definition des Stockwerks (ohne Spielstand), z. B. für einen Neustart.
  function stockwerkDefinition(stockwerk) {
    return stockwerk.raeume.map((r) => ({ gitter: r.gitter, kacheln: r.kacheln, typ: r.typ, ...(r.ereignis ? { ereignis: r.ereignis } : {}) }));
  }

  // Steht eine lebende Figur auf der Treppe 't' eines leeren Raums (und liegt noch ein Stockwerk darunter)? Dann geht es eine
  // Ebene tiefer: neues zufälliges Stockwerk aus dem weitergedrehten Zufallsstand, die Figuren (mit allen Werten) im Startraum.
  // "warLeer": der Raum war schon vor diesem Tick leer (sonst fällt erst der Drop des letzten Gegners, dann geht es weiter).
  function stockwerkWechsel(zustand, warLeer) {
    if (!warLeer || zustand.raum.tuerenZu || zustand.ebene <= 0) return null;
    const aufTreppe = zustand.spieler.some((s) => lebt(s) && zustand.raum.kacheln[Math.floor(s.y)][Math.floor(s.x)] === "t");
    if (!aufTreppe) return null;
    const neu = neuesSpiel(naechsterZufall(zustand.zufall), { phase: zustand.phase, schule: zustand.schule || 0, ebene: zustand.ebene - 1, spieler: zustand.spieler.map(aufstehen), statistik: zustand.statistik, freigeschaltet: zustand.freigeschaltet, modus: zustand.modus, ...laufWeiter(zustand) });
    const thema = THEMEN[neu.stockwerk.thema].name;
    const text = neu.ebene === 0 ? "EG – " + thema + " – finde den Ausgang!" : neu.ebene + ". OG – " + thema;
    return { ...neu, tick: zustand.tick, neuFreigeschaltet: zustand.neuFreigeschaltet || [], meldung: { text, ticksRest: MELDUNG_DAUER } }; // die alte Meldung entfällt
  }

  // optionen.raum: ein einzelner Raum (ohne Türen) | optionen.stockwerk: [{ gitter, kacheln, typ? }, ...] | sonst zufällig aus dem Seed
  // (typ: "start", "normal", "gegenstand", "treppe" oder "ausgang"; fehlt er, wird der Startraum "start", alle anderen "normal")
  // optionen.thema: Schlüssel in THEMEN (Standard: das Thema der Ebene; feste Stockwerke: STANDARD_THEMA)
  // optionen.freigeschaltet: [Typ, ...] schon freigeschaltete Typen (Hülle: aus dem localStorage)
  // optionen.schule: Nummer der Schule (Standard 0) | optionen.ebene: Ebene des Stockwerks (Standard: oberste) | optionen.spieler: übernommene Figuren (beim Stockwerkwechsel)
  // optionen.spielerAnzahl: 1 (Standard) bis KOOP.maxFiguren (Koop, #95): so viele neue Figuren am Start; etwas anderes gilt als 1
  // optionen.figur: [n, ...] Figur je neuer Spieler (1 bis 5, Datensatz CHARAKTERE): Aussehen UND Startwerte (#48); ohne Angabe gelten die Standardwerte (Feld figur 0)
  // optionen.aussehen: [a, ...] Aussehen je neuer Figur (1 bis 5; fehlt es oder ist es ungültig: Figur 1 hat 1, Figur 2 hat 2)
  // optionen.raus: [true, ...] Plätze, die beim Neustart schon ausgestiegen sind (Koop, #98)
  // optionen.level: Debug-Modus (#94): Start in diesem Level mit simulierter Ausrüstung (siehe debugSpiel ganz unten); { bossRush: true } startet den Boss Rush (#96)
  function neuesSpiel(seed, optionen) {
    if (optionen && optionen.level) return optionen.level.bossRush ? debugBossRush(seed, optionen) : optionen.level.dunkel !== undefined ? debugDunkel(seed, optionen) : debugSpiel(seed, optionen);
    const lauf = gueltigerLauf(optionen && optionen.lauf); // #103
    const fest = (optionen && optionen.stockwerk) || (optionen && optionen.raum
      ? [{ gitter: { x: 0, y: 0 }, kacheln: optionen.raum }] : null);
    const ebene = optionen && optionen.ebene !== undefined ? optionen.ebene : OBERSTE_EBENE;
    const schule = optionen && optionen.schule ? optionen.schule : 0;
    const thema = (optionen && optionen.thema) || (fest ? STANDARD_THEMA : schuleDaten(schule).themen[ebene] || STANDARD_THEMA);
    if (lauf) seed = laufStand(lauf, 1, schule, ebene);
    const erzeugt = fest ? null : erzeugeStockwerk(seed | 0, ebene, thema, schule);
    const definition = fest || erzeugt.definition;
    const startNr = Math.max(0, definition.findIndex((r) => r.kacheln.some((zeile) => zeile.includes("S"))));
    let kacheln = definition[startNr].kacheln.slice();
    const start = startpunkt(kacheln);
    const neueSpieler = [{ x: start.x, y: start.y, radius: SPIELER_RADIUS, tempo: SPIELER_TEMPO, abklingzeitWurf: 0, abklingzeitSchlag: 0, rueckstossRest: 0, schlag: null,
                       herzen: START_HERZEN, herzenMax: START_HERZEN, herzenFest: false, unverwundbar: 0, durchschlag: 0, wurfTempo: 0, abprall: 0, magnet: 0, schutzPlus: 0, rueck: 0, knappe: 0, alarm: 0, parade: 0, /* #58: Karten */ konfetti: 0, /* #69 */
                       wurfSchaden: START_WURF_SCHADEN, schlagSchaden: START_SCHLAG_SCHADEN, gesammelt: {}, abklingWurf: ABKLINGZEIT_WURF,
                       erfahrung: 0, stufe: START_STUFE, aussehen: 1, figur: 0, erfahrungFaktor: 1, serie: 0, rausch: 0,
                       rolle: 0, rolleWarten: 0, rollRx: 0, rollRy: 0, abklingRolle: ROLLE.abklingzeit, wurfart: null, lade: 0, aktiv: null, ladung: 0, signal: 0, doppelwurf: 0, zeigen: null }]; // aktiver Gegenstand (#42): Schlüssel in AKTIVE, Ladung, Signal/Klassenfoto/Anzeige (Restticks)
    // übernommene Figuren behalten alle Werte, stehen aber am Start und haben nichts in der Hand (kein Schlag)
    const statistik = optionen && optionen.statistik ? { ...optionen.statistik } : { ticks: 0, besiegt: 0 }; // wird über Stockwerke mitgenommen
    const gewuenscht = optionen && optionen.spielerAnzahl;
    for (let k = 1; k < (Number.isInteger(gewuenscht) && gewuenscht <= KOOP.maxFiguren ? gewuenscht : 1); k++) neueSpieler.push({ ...neueSpieler[0], gesammelt: {} });
    const freiFiguren = bereinigt(optionen && optionen.freigeschaltet);
    neueSpieler.forEach((s, k) => { // Figurwahl: optionen.aussehen[k] (1 bis AUSSEHEN_ANZAHL, nicht gesperrt), sonst Figur k + 1
      const a = optionen && optionen.aussehen && optionen.aussehen[k];
      s.aussehen = Number.isInteger(a) && a >= 1 && a <= AUSSEHEN_ANZAHL && figurFrei(a, freiFiguren) ? a : k + 1;
    });
    // Figuren mit eigenen Werten (#48): optionen.figur[k] = Nummer der Figur; gültig: Aussehen und Startwerte dieser Figur, sonst bleibt es bei den Standardwerten (figur 0)
    const neueFiguren = neueSpieler.map((s, k) => { const f = optionen && optionen.figur && optionen.figur[k]; return gueltigeFigur(f) && figurFrei(f, freiFiguren) ? alsFigur(s, f) : s; });
    const weg = (optionen && optionen.raus) || []; // #98: schon ausgestiegene Plätze (Neustart); einer spielt immer
    if (neueFiguren.some((s, k) => !weg[k])) neueFiguren.forEach((s, k) => { if (weg[k]) neueFiguren[k] = alsRaus(s); });
    const plaetze = startplaetze(kacheln, (optionen && optionen.spieler ? optionen.spieler : neueFiguren).length);
    const easyStart = gueltigerModus(optionen && optionen.modus) === "easy"; // #83: neue Figuren bekommen im Easy Mode die Extra-Herzen (übernommene haben sie schon)
    const spieler = (optionen && optionen.spieler ? optionen.spieler.map((s) => ({ ...ohnePodest(s), schlag: null, ...(s.notfallBenutzt > 0 ? { notfallBenutzt: 0 } : {}) })) /* #58: der Notfallvorrat kommt mit jedem neuen Stockwerk zurück */ : neueFiguren.map((s) => (easyStart && !s.raus ? easyHerzen(s, 1) : s))).map((s, k) => ({ ...s, x: plaetze[k].x, y: plaetze[k].y }));
    const modus = gueltigerModus(optionen && optionen.modus); // #83: Easy Mode
    const team = dabei(spieler); // #98
    const roh = verstaerke(leichter(gegnerImRaum(kacheln, team.length, ebene, schule), modus), erzeugt ? erzeugt.stand : seed | 0, schule);
    kacheln = koopKacheln(kacheln, team); // Koop (#90); im erzeugten Stockwerk ist der Startraum ohne Gegner und ohne Podest, da kommen nur die Gegenstände der übrigen Figuren dazu
    const gegner = koopGegner(roh.gegner, kacheln, team, roh.stand, ebene, schule);
    const freigeschaltet = bereinigt(optionen && optionen.freigeschaltet);
    const ziehbar = pool({ lauf, freigeschaltet });
    const inRaum = gegenstaendeImRaum(kacheln, roh.stand, team, ziehbar);
    inRaum.gegenstaende = koopGegenstaende(inRaum.gegenstaende, kacheln, team, roh.stand, team, ziehbar, gegner, startNr);
    const raeume = definition.map((r, n) => ({ gitter: r.gitter, kacheln: n === startNr ? kacheln.slice() : r.kacheln.slice(), typ: r.typ || (n === startNr ? "start" : "normal"), besucht: n === startNr, gegenstaende: n === startNr ? inRaum.gegenstaende : null, ...(r.ereignis && !(optionen && optionen.dunkel) ? { ereignis: r.ereignis } : {}) }));
    return {
      ...(lauf ? { lauf } : {}), // #103
      ...(optionen && optionen.dunkel ? { dunkel: optionen.dunkel } : {}), // #113
      phase: (optionen && optionen.phase) || "titel", // "titel", "spiel", "pause", "levelup", "vorbei" oder "sieg"
      modus, // #83: "normal" oder "easy" (Werte in EASY); bleibt über Stockwerk, Schule und Neustart
      tick: 0,
      statistik, // { ticks: Zeit im Spiel (ohne Pause und Wahl), besiegt: besiegte Gegner } seit dem Start des Runs
      schule, // Nummer der Schule im Run: 0 = Schule 1, 1 = Schule 2 (siehe SCHULEN); der Neustart beginnt wieder bei 0
      ebene, // 2 = oberstes Stockwerk, 0 = Erdgeschoss
      freigeschaltet, // Typen mit Bedingung, die schon freigeschaltet sind (aus optionen.freigeschaltet); nur sie und Typen ohne Bedingung kommen in den Zufallspool
      neuFreigeschaltet: [], // in diesem Run neu erfüllte Bedingungen (Typen); beim Neustart kommen sie zu freigeschaltet
      sperre: 0, // Ticks, in denen "Run vorbei" noch nicht weiterklickbar ist
      zufall: inRaum.stand, // Stand des Zufalls (mulberry32); jede Ziehung dreht ihn weiter
      raum: { breite: kacheln[0].length, hoehe: kacheln.length, kacheln, tuerenZu: gegner.length > 0 }, // Türen zu, solange Gegner leben
      stockwerk: { aktuell: startNr, raeume, zufaellig: !fest, thema }, // zufaellig: aus dem Seed erzeugt (ein Neustart würfelt ein neues)
      spieler,
      geschosse: [],
      gegenstaende: inRaum.gegenstaende, // [{ id, typ, x, y }]
      naechsteGegenstandId: inRaum.gegenstaende.length,
      meldung: null, // null oder { text, ticksRest }: Einblendung beim Aufheben
      auswahl: null, // in Phase "levelup": die drei Fähigkeiten zur Wahl (Schlüssel in FAEHIGKEITEN)
      wahlSpieler: null, // in Phase "levelup": Nummer der Figur, die wählt (nur Einzelspiel; im Koop wählen alle gleichzeitig)
      ...(spieler.length > 1 ? { gewaehlt: null, wahlTicks: 0 } : {}), // Koop, Phase "levelup": je Figur true, wenn sie fertig ist (auswahl ist dann eine Liste je Figur); wahlTicks: Ticks der Wahlphase (Zeitlimit)
      zonen: [], // Bodenzonen (#61): { typ, x, y, rest, figur }
      pfuetzen: [], // Pfützen geplatzter Reagenzgläser (#75): { x, y, radius, vor, rest }
      strahlen: [], // Tintenstrahlen (#60): { typ, x, y, ex, ey, rest, figur, getroffen }
      knalle: [], // Knalle und Blitze (#57), nur Darstellung: { art, x, y, radius | x2, y2, rest }
      objekte: [], // Raum-Objekte (#68): { art: marke | attrappe | schild | automat, typ, x, y, rest, figur }
      zeitlupe: 0, // Stoppuhr (#42): Restticks, in denen Gegner und ihre Geschosse halb so schnell sind
      ereignis: null, // Raumereignis (#104)
      ruhe: 0, // Ticks, die die Gegner nach dem Betreten eines Raums noch warten (zählt herunter)
      gegner,
      naechsteId: gegner.length, // die nächste freie Gegner-id; wird gebraucht, sobald Gegner im Spiel neu entstehen
    };
  }

  // === Dark Mode (#113): nach einem gewonnenen Run derselbe Run noch einmal, verfallen ===
  // Beginn wie beim Boss Rush: Eingabe wahl auf dem Sieg-Bildschirm, von irgendeiner Figur, gilt für alle. Mit Lauf (#103) sind es dieselben Räume wie im gewonnenen Run.
  function dunkelStart(zustand, nr) {
    const spieler = zustand.spieler.map((s) => (s.raus ? s : { ...aufstehen(s), herzen: s.herzenMax, ...(s.aktiv ? { ladung: AKTIVE[s.aktiv].ladung } : {}) }));
    const z = dunkelVersuch(zustand, spieler, 1);
    return spieler.length > 1 && nr >= 0 ? { ...z, meldung: { ...z.meldung, text: "Spieler " + (nr + 1) + " startet: " + z.meldung.text } } : z;
  }
  // Ein Versuch: die Figuren, wie sie am Anfang waren. Beim zweiten ist die Aufwach-Szene kurz.
  function dunkelVersuch(zustand, start, versuch) {
    const freigeschaltet = (zustand.freigeschaltet || []).concat((zustand.neuFreigeschaltet || []).filter((t) => !(zustand.freigeschaltet || []).includes(t)));
    const neu = neuesSpiel(naechsterZufall(zustand.zufall), { ...laufWeiter(zustand), phase: "spiel", schule: 0, spieler: start.map((s, k) => (zustand.spieler[k].raus ? alsRaus(s) : s)), freigeschaltet, modus: zustand.modus, dunkel: { versuch, start } });
    const dauer = Math.round(DUNKEL.WERTE.szene / (versuch > 1 ? 3 : 1));
    return { ...neu, tick: zustand.tick, szene: { art: "aufwachen", rest: dauer, dauer }, meldung: { text: versuch > 1 ? "Letzter Versuch: raus hier!" : "Nachsitzen", ticksRest: MELDUNG_DAUER } };
  }
  // Nach dem Mathe-Finale: der Raum, in dem die Schule selbst wartet
  function dunkelEnde(zustand) {
    const neu = neuesSpiel(naechsterZufall(zustand.zufall), { phase: zustand.phase, stockwerk: [{ gitter: { x: 0, y: 0 }, kacheln: DUNKEL.RAUM, typ: "ausgang" }], thema: "funktionen", schule: zustand.schule, ebene: 0,
                               spieler: zustand.spieler.map(aufstehen), statistik: zustand.statistik, freigeschaltet: zustand.freigeschaltet, modus: zustand.modus, ...laufWeiter(zustand), dunkel: { ...zustand.dunkel, ende: true } });
    const typ = GEGNERTYPEN.schule, n = dabei(zustand.spieler).length;
    const leben = Math.ceil(typ.leben * (n > 1 ? typ.koopFaktor * n : 1) * (istEasy(zustand) ? EASY.endgegnerLeben : 1));
    const gegner = [{ id: 0, typ: "schule", ...DUNKEL.MAUL, leben, lebenMax: leben, blinken: 0, phase: Object.keys(typ.phasen)[0] }];
    return { ...neu, tick: zustand.tick, gegner, naechsteId: 1, raum: { ...neu.raum, tuerenZu: true }, ruhe: ANKUNFT_RUHE * 2, stockwerk: { ...neu.stockwerk, zufaellig: true },
             neuFreigeschaltet: zustand.neuFreigeschaltet || [], meldung: { text: "Die Schule lässt dich nicht gehen.", ticksRest: MELDUNG_DAUER } };
  }
  // Die Aufwach-Szene: alles steht, bis sie vorbei ist oder jemand bestätigt
  function szeneSchritt(zustand, eingaben) {
    const { szene, ...ohne } = zustand, weiter = { ...ohne, tick: zustand.tick + 1 };
    if (szene.rest <= 1 || (szene.dauer - szene.rest >= DUNKEL.WERTE.szeneMin && bestaetigt(eingaben))) return { ...weiter, meldung: { ...(zustand.meldung || { text: "Nachsitzen" }), ticksRest: MELDUNG_DAUER } };
    return { ...weiter, szene: { ...szene, rest: szene.rest - 1 } };
  }

  // === Boss Rush (#96): nach einem gewonnenen Run alle Endgegner hintereinander ===
  // Beginn: Eingabe wahl: BOSSRUSH.eingabe auf dem Sieg-Bildschirm (Phase "sieg", nach der Sperre), von irgendeiner Figur. Die Eingabe "wahl" gibt es im Kern und auf der Leitung des
  // Online-Koops schon (Kartenwahl), darum läuft der Start dort von selbst gleich. Gekämpft wird gegen den Endgegner jeder Schule in der Reihenfolge von SCHULEN, jeder in seinem
  // eigenen Bossraum (aus dem erzeugten EG seiner Schule, Türen und Ausgang zugemauert). Die Figuren behalten alles, was sie haben.
  // Stand in zustand.bossRush (nur im Boss Rush da): { nr (Kampf, von 0 an), geschafft, ticks (Zeit aller Kämpfe), zeiten: [Ticks je geschafftem Kampf], stufe, rest, fertig, figuren }.
  // stufe: "kampf" -> Endgegner besiegt: "jubel" (BOSSRUSH.jubel Ticks; Heilung, Geister stehen auf) -> Belohnung: jede Figur wählt eine Karte (Phase "levelup") -> "pause"
  // (BOSSRUSH.pause Ticks) -> nächster "kampf". Nach dem letzten: Phase "sieg" mit fertig: true; sterben alle: Phase "vorbei". Die Uhr läuft nur im Kampf.
  // Der Endgegner selbst bringt keine Beute und keine Erfahrung (dafür die Belohnung); seine Helfer schon, wie sonst.
  // leben: Faktor je Kampf auf die Leben des Endgegners (zusätzlich zu Schule, Koop und Easy Mode), damit er mit der Ausrüstung mitwächst. Die Angriffe selbst bleiben, wie sie sind:
  // alle Ankündigungszeiten gelten weiter. Gewählt mit werkzeuge/bossrush_messen.js: Ohne Faktor fielen Glocke und Ballmaschine dem Anfänger-Bot nach 42 und 48 s (Glocke im Run: 59 s);
  // die Turmuhr ist schon mit ihren normalen Leben der schwerste Kampf und wächst darum kaum. Ziel: Der Anfänger-Bot schafft im Mittel die Hälfte, der gute Bot fast immer alle vier.
  const BOSSRUSH = { eingabe: 0, leben: [2, 1.5, 1.1, 1.3], heilung: 2, jubel: 90, pause: 210 };

  // Der Kampf Nummer nr: neuer Zustand mit dem Endgegner der Schule nr in seinem Raum
  function bossRushKampf(zustand, nr) {
    const etage = erzeugeStockwerk(naechsterZufall(zustand.zufall), 0, undefined, nr);
    const da = etage.definition.find((r) => r.typ === "ausgang");
    const zeilen = da.kacheln.map((zeile) => zeile.replace(/[TX]/g, "#").replace(/g/g, "."));
    const j = zeilen.findIndex((zeile) => [...zeile].some((c) => ZEICHEN_ZU_GEGNER[c])), i = [...zeilen[j]].findIndex((c) => ZEICHEN_ZU_GEGNER[c]);
    // Start gegenüber dem Endgegner (an der Raummitte gespiegelt), nicht direkt an einer Wand
    const k = naechsteBodenkachel(zeilen, { i: Math.max(3, Math.min(zeilen[0].length - 4, zeilen[0].length - 1 - i)), j: Math.max(3, Math.min(zeilen.length - 4, zeilen.length - 1 - j)) });
    const mitStart = zeilen.map((zeile, n) => (n === k.j ? zeile.slice(0, k.i) + "S" + zeile.slice(k.i + 1) : zeile));
    const neu = neuesSpiel(naechsterZufall(etage.stand), { phase: "spiel", stockwerk: [{ gitter: { x: 0, y: 0 }, kacheln: mitStart, typ: "ausgang" }], thema: schuleDaten(nr).themen[0], schule: nr, ebene: 0,
                             spieler: zustand.spieler, statistik: zustand.statistik, freigeschaltet: zustand.freigeschaltet, modus: zustand.modus });
    const gegner = neu.gegner.map((g) => ({ ...g, leben: Math.ceil(g.leben * BOSSRUSH.leben[nr]), lebenMax: Math.ceil((g.lebenMax || g.leben) * BOSSRUSH.leben[nr]) }));
    return { ...neu, gegner, tick: zustand.tick, ruhe: ANKUNFT_RUHE, neuFreigeschaltet: zustand.neuFreigeschaltet || [],
             stockwerk: { ...neu.stockwerk, zufaellig: true }, // der nächste Run nach dem Boss Rush ist wieder ein erzeugter
             bossRush: { ...zustand.bossRush, nr, stufe: "kampf", rest: 0 },
             meldung: { text: "Kampf " + (nr + 1) + " von " + SCHULEN.length + ": " + GEGNERTYPEN[SCHULEN[nr].endgegner].name, ticksRest: MELDUNG_DAUER } };
  }
  // Der Beginn: volle Herzen, neue Zählung (die Statistik des Runs ist auf dem Sieg-Bildschirm schon gezeigt)
  // Im Koop startet, wer zuerst drückt, für alle (nr: Platz, für die Meldung). Wer ausgestiegen ist (raus, #98), bleibt draußen. figuren: Zahl der Figuren bei Beginn (dafür gilt die Bestzeit).
  function bossRushStart(zustand, nr) {
    const spieler = zustand.spieler.map((s) => (s.raus ? s : { ...aufstehen(s), herzen: s.herzenMax }));
    const z = bossRushKampf({ ...zustand, spieler, statistik: { ticks: 0, besiegt: 0 }, bossRush: { nr: 0, geschafft: 0, ticks: 0, zeiten: [], stufe: "kampf", rest: 0, fertig: false, figuren: dabei(spieler).length } }, 0);
    return spieler.length > 1 && nr >= 0 ? { ...z, meldung: { ...z.meldung, text: "Spieler " + (nr + 1) + " startet: " + z.meldung.text } } : z;
  }
  // Die Belohnung: drei Fähigkeiten für jede Figur (wie beim Stufenaufstieg, aber ohne Stufe). Hat keine Figur mehr etwas zu wählen, geht es ohne Karten weiter.
  function bossRushBelohnung(z) {
    let stand = z.zufall;
    const spieler = z.spieler.map((s) => (s.trommel ? { ...s, trommel: false } : s));
    const auswahl = z.spieler.map((s) => {
      if (s.raus) return null; // #98
      const typen = kartenFuer(s, z.freigeschaltet, SCHULEN.length - 1);
      if (typen.length === 0) return null;
      const karten = ziehKarten(typen, stand, s.trommel);
      stand = karten.stand;
      return karten.auswahl;
    });
    const neu = { ...z, bossRush: { ...z.bossRush, stufe: "pause", rest: BOSSRUSH.pause } };
    if (auswahl.every((a) => a === null)) return neu;
    return { ...neu, phase: "levelup", spieler, zufall: stand, ...(spieler.length > 1 ? { auswahl, gewaehlt: auswahl.map((a) => a === null), wahlSpieler: null, wahlTicks: 0 } : { auswahl: auswahl[0], wahlSpieler: 0 }) };
  }
  // Am Ende jedes Ticks im Boss Rush (statt Raum- und Stockwerkwechsel). z: der fertige Zustand dieses Ticks (Phase "spiel", "levelup" oder "vorbei").
  function bossRushSchritt(z) {
    const b = z.bossRush;
    if (b.stufe === "kampf") {
      const ticks = b.ticks + 1;
      if (z.gegner.some((g) => GEGNERTYPEN[g.typ].endgegner)) return { ...z, bossRush: { ...b, ticks } };
      const neu = { ...b, ticks, geschafft: b.geschafft + 1, zeiten: b.zeiten.concat(ticks - b.zeiten.reduce((n, t) => n + t, 0)) };
      const ruhig = { ...z, geschosse: loescheGeschosse(z.geschosse), pfuetzen: [] };
      if (z.phase === "vorbei") return { ...ruhig, bossRush: neu }; // mit dem letzten Herzen besiegt: der Kampf zählt, der Boss Rush ist trotzdem vorbei
      if (neu.geschafft >= SCHULEN.length) return { ...ruhig, phase: "sieg", sperre: VORBEI_SPERRE, auswahl: null, wahlSpieler: null, ...(z.spieler.length > 1 ? { gewaehlt: null, wahlTicks: 0 } : {}), bossRush: { ...neu, fertig: true } };
      const spieler = z.spieler.map(aufstehen).map((s) => (s.raus ? s : { ...s, herzen: Math.min(s.herzenMax, s.herzen + BOSSRUSH.heilung) }));
      return { ...ruhig, spieler, bossRush: { ...neu, stufe: "jubel", rest: BOSSRUSH.jubel } };
    }
    if (z.phase !== "spiel") return z;
    if (b.rest > 1) return { ...z, bossRush: { ...b, rest: b.rest - 1 } };
    return b.stufe === "jubel" ? bossRushBelohnung(z) : bossRushKampf(z, b.nr + 1);
  }

  return {
    TICKS_PRO_SEKUNDE,
    DUNKEL, // Dark Mode (#113): Werte, Gegner, Gegenstände, neue Angriffe der Endgegner (js/dunkel-kern.js)
    BOSSRUSH, VORBEI_SPERRE, // Boss Rush (#96): Werte; Sperre des Sieg-Bildschirms (fürs Zeichnen)
    figurFrei, // (#78) Ist Figur n mit dieser Freischaltungsliste wählbar?
    KOOP, // Koop-Regeln (#90, #95): Leben und Obergrenze der Gegner, Erfahrung, Abstände
    EASY, MODI, // Easy Mode (#83): Werte und die beiden Modi ("normal", "easy"); der Modus steht in zustand.modus
    AUSSEHEN_ANZAHL, // Figurwahl (#35): Aussehen 1 bis AUSSEHEN_ANZAHL
    CHARAKTERE, // Figuren mit eigenen Werten (#48): Datensatz, Figur n = Eintrag n - 1
    SERIEN, serienPlus, // Serien und Belohnungen (#64): Zahlen und Schadensbonus einer Figur
    RAUSCH, // Power-Rausch (#36): { serie, dauer, schadenPlus, endetBeiTreffer }
    WAHL_ZEITLIMIT, // Koop: Ticks, bis die Wahlphase automatisch wählt (#20)
    UNVERWUNDBAR_DAUER, // Ticks nach Treffer und nach dem Aufstehen
    wahlRest, // wahlRest(zustand) -> Restsekunden der Koop-Wahl oder null (fürs Zeichnen)
    vereinigt, // vereinigt(hostListe, gastListe) -> gemeinsame Freischaltungen im Koop (#19)
    neuFuerMich, // neuFuerMich(eigene, zustand) -> neu freigeschaltete Typen, die ich vorher nicht hatte
    AUSWAHL_ANZAHL, // Karten je Stufenaufstieg (fürs Testen, #28)
    HILFEN: { laenge: laengeXY, sinus, kosinus }, // fürs Testen (#27)
    MINI_STOCKWERK, // festes Stockwerk für Tests und Beispiele: neuesSpiel(seed, { stockwerk: Kern.MINI_STOCKWERK })
    MUSTERRAUM, // zweiter Raum: neuesSpiel(seed, { raum: Kern.MUSTERRAUM })
    FUNKTIONATOR, FUNKTIONATOR_RAUM, // Endgegner „Der Funktionator“ (#85): alle Werte; Testraum (index.html#funktionator)
    funktionWert, funktionText, graphPunkte, funktionKurven, funktionPruefung, funktionWahl, // Graphen des Funktionators (fürs Zeichnen und Testen)
    funktionLagen, funktionEinsetzen, funktionWeg, // #117: Wandern und Drehen, fehlende Zahl
    funktionLage, funktionPaar, funktionZielt, flaecheAbstand, teleportZiel, funktionatorTrifft, funktionatorZahlen, WELLE, // #97: Phase 2 und 3, Grafikrechner
    SCHLAG_DAUER, // fürs Ausblenden beim Zeichnen
    SCHLAG_ABKLINGZEIT, // Ticks zwischen zwei Schlägen (Balance-Tests)
    ROLLE, // Ausweichrolle (#53): { weite, ticks, abklingzeit }
    RUECKSTOSS, // Rückstoß (#38): { weite, ticks, abklingzeit, unterbricht }
    THEMEN, // Stockwerk-Themen (Name, Gegnerliste mit Gewichten, Farben)
    THEMA_JE_EBENE, // Ebene -> Schlüssel in THEMEN (Schule 1)
    SCHULEN, // Schulen des Runs: [{ name, themen (je Ebene), faktoren: { leben, tempo, gegnerPlus, endgegnerLeben }, endgegner }]
    ortText, // ortText(zustand) -> "Schule 2 · 1. OG – Kunst" (HUD)
    ebenenName, // 2 -> "2. OG", 0 -> "EG"
    STANDARD_THEMA, // Thema fester Stockwerke und einzelner Räume
    STREIFEN, // Datensatz des Umherstreifens (#46)
    GEGNERTYPEN, // fürs Zeichnen (Bild, Farbe, Radius)
    BEGLEITER, // Begleiter (#63): Werte; begleiterPunkte fürs Zeichnen
    begleiterPunkte,
    GEGENSTAENDE, // fürs Zeichnen (Bild, Farbe)
    glueckFaktor, kioskPreis, kioskPreisAnzeige, GLUECK_PLUS, // Wirtschaft (#66): Faktor auf seltene Drops, Kiosk-Preis mit Rabatt; fürs Zeichnen, die Werte-Übersicht und Testen
    ENDGEGNER_BEUTE, // Beute der Endgegner (#52): Anzahl, Chance auf einen aktiven Gegenstand, Streuradius
    KIOSK, // Münzen und Schulkiosk (#45): Chancen, Werte, Sortiment, Preise; fürs Zeichnen und Testen
    kioskWaren, // kioskWaren(stand, spieler, frei, schule, anzahl) -> [{ typ, preis }] (fürs Testen)
    GESCHOSS_RADIUS, // Radius eines normalen Fliegers (#56: fürs Zeichnen geladener Flieger)
    KNALL_DAUER, // Dauer der Knall-Anzeige (#57)
    SCHAETZE, // Schätze auf dem Podest im Schatzraum (#43): Name, Wirkung, Bild; fürs Zeichnen und Testen
    FAEHIGKEITEN, // fürs Zeichnen der Wahlkarten
    SYNERGIEN, aktiveSynergien, // Synergien (#44): Datensatz und aktive Schlüssel einer Figur; fürs Zeichnen, die Werte-Übersicht und Testen
    fallenArt, // was ein besiegter Gegner fallen lässt (für Tests, #65)
    RETTUNG, // Werte zu Federmäppchen, Notfall-Pausenbrot, Entschuldigung, Nachsitzen-Zettel (#65)
    SELTENE, // seltene Fundstücke (#40): Name, Effekt, Regel für den Endgegner; fürs Zeichnen und Testen
    SELTEN_MELDUNG_DAUER, SELTEN_CHANCE_DROP, SELTEN_CHANCE_RAUM,
    seltenerTyp, // seltenerTyp(stand, spieler, chance) -> Typ oder null (fürs Testen)
    notfallVorrat, NOTFALL_ZEIGEN, // Schutz und Geschoss-Abwehr (#58): Ladungen des Notfallknopfs im Stockwerk, Dauer der Anzeige; fürs Zeichnen, die Werte-Übersicht und Testen
    AKTIVE, // aktive Gegenstände (#42): Name, Ladung, Effekt, Regel für den Endgegner; fürs Zeichnen und Testen
    SIGNAL_DAUER, ZEIGEN_DAUER, // Ticks von Signal und Wirkungsanzeige (#42)
    FREISCHALTBAR, // Typen mit Bedingung: [{ typ, name, freischaltung }] (Übersicht auf dem Titelbildschirm)
    BEDINGUNGEN, // Name -> { erfuellt(zustand, freischaltung), text(freischaltung) }
    bedingungText, // Bedingung als Satz, z. B. "Besiege 50 Gegner in einem Run"
    schwelle, // Erfahrung für die nächste Stufe (fürs Zeichnen des Balkens)
    GEGENSTAND_RADIUS,
    DROP_CHANCE,
    zufallsTyp, // zufallsTyp(stand, spieler, frei) -> { typ, stand }, nach Gewicht gezogen (fürs Testen, #47)
    gegenstaendeImRaum, // gegenstaendeImRaum(kacheln, stand, spieler, frei) -> { gegenstaende, stand } (fürs Testen, #47)

    neuesSpiel,
    LAUF_SEEDS, laufStand, festerLauf, // Tageslauf und eigener Seed (#103)
    EREIGNISSE, ereignisText, // Raumereignisse (#104)
    debugLevel, debugAusruestung, ausbauArt, // Debug-Modus (#94): Levelliste, simulierte Ausrüstung, Art eines Ausbaus ("schaden", "leben", "rest")
    zuSpeichern, // zuSpeichern(eigene, zustand) -> Liste für den Speicher (eigene + neu erspielte, ohne Mitgebrachtes des Mitspielers)
    erzeugeStockwerk, // Generator: erzeugeStockwerk(stand) -> { definition: [{ gitter, kacheln, typ }], stand }
    RAUMVORLAGEN, // die Raumvorlagen (Zeilen aus '#', 'o', '.'), z. B. zum Ansehen oder Testen
    ringRichtungen, // ringRichtungen(ring) -> Flugrichtungen des angekündigten Stundenschlags der Turmuhr (#88, für die Anzeige)
    bossSeiten, // bossSeiten(stockwerk) -> Seiten des aktuellen Raums mit Tür zum Endgegner (#87)
    RAUMFORMEN, // Raumformen (#81): [{ name, breite, hoehe, ohne, passt, kacheln }], Grundriss-Schablonen mit Innenwänden
    ZEICHEN_ZU_GEGNER, // Zeichen im Raum -> Gegnertyp (fürs Testen: welche Zeichen sind Gegner?)
    GROSSE_VORLAGEN, // große Räume (#82): 40 × 12, 20 × 24, 30 × 18
    SICHT, // so viele Kacheln zeigt der Bildschirm (#82): { breite: 20, hoehe: 12 }; größere Räume scrollen (js/kamera.js)
    tuerSeiten, // tuerSeiten(kacheln) -> Seiten mit Tür, z. B. ["N", "O"]

    tick(zustand, eingaben) {
      return pruefeFreischaltungen(tickOhnePruefung(zustand, eingaben));
    },
  };

  // Der eigentliche Tick; `tick` prüft danach die Freischaltungen. Geprüft wird in jedem Tick (nicht nur am Run-Ende), denn Bedingungen
  // wie "Ebene 0" oder "Stufe 8" gelten mitten im Run; so steht auch bei "vorbei" und "sieg" schon alles im Zustand.
  function tickOhnePruefung(zustand, eingaben) {
      zustand = aussteigen(zustand, eingaben); // Koop (#98)
      // 0. Titelbildschirm und "Run vorbei": nichts bewegt sich, bis bestätigt wird
      if (zustand.phase === "titel") return titelSchritt(zustand, eingaben);
      if (zustand.phase === "vorbei" || zustand.phase === "sieg") {
        // Die Sperre läuft herunter; solange sie läuft, zählt keine Bestätigung (kein versehentliches Weiterklicken)
        const sperre = Math.max(0, zustand.sperre - 1);
        const rush = zustand.sperre === 0 && zustand.phase === "sieg" && !zustand.bossRush && !zustand.dunkel ? (eingaben || []).findIndex((e) => e && e.wahl === BOSSRUSH.eingabe) : -1; // #96
        if (rush >= 0) return bossRushStart(zustand, rush);
        const nacht = zustand.sperre === 0 && zustand.phase === "sieg" && !zustand.bossRush && !zustand.dunkel ? (eingaben || []).findIndex((e) => e && e.wahl === DUNKEL.WERTE.eingabe) : -1; // #113
        if (nacht >= 0) return dunkelStart(zustand, nacht);
        if (zustand.sperre > 0 || !(bestaetigt(eingaben) || (eingaben || []).some((e) => e && e.figurenwahl))) return { ...zustand, sperre };
        if (zustand.phase === "vorbei" && zustand.dunkel && zustand.dunkel.versuch < DUNKEL.WERTE.versuche && bestaetigt(eingaben)) return dunkelVersuch(zustand, zustand.dunkel.start, zustand.dunkel.versuch + 1); // #113
        // neuer Run: neuer Zufallsstand, sofort im Spiel
        // (ein erzeugtes Stockwerk wird neu erzeugt, ein vorgegebenes bleibt)
        const freigeschaltet = (zustand.freigeschaltet || []).concat(zustand.neuFreigeschaltet || []);
        const spielerAnzahl = zustand.spieler.length; // der Neustart behält die Spielerzahl (Koop) und das Aussehen
        const aussehen = zustand.spieler.map((s) => s.aussehen);
        const figur = zustand.spieler.map((s) => s.figur); // #48: die Figur bleibt gewählt (Schnellstart)
        // "Figur wählen" (Taste F, #48): zurück auf den Titelbildschirm mit der Wahl; sonst beginnt sofort der nächste Run
        const phase = (eingaben || []).some((e) => e && e.figurenwahl) ? "titel" : "spiel";
        const modus = zustand.modus; // #83: der Modus bleibt beim Neustart
        const raus = zustand.spieler.some((s) => s.raus) ? { raus: zustand.spieler.map((s) => !!s.raus) } : {}; // #98
        const naechster = naechsterZufall(zustand.zufall);
        const lauf = !zustand.lauf ? {} : { lauf: festerLauf(zustand.lauf) ? zustand.lauf : { seed: naechster % LAUF_SEEDS, art: "zufall" } }; // #103: ein fester Lauf beginnt von vorn
        return neuesSpiel(naechster, zustand.stockwerk.zufaellig ? { ...lauf, phase, freigeschaltet, spielerAnzahl, aussehen, figur, modus, ...raus } : { stockwerk: stockwerkDefinition(zustand.stockwerk), phase, freigeschaltet, spielerAnzahl, aussehen, figur, modus, ...raus });
      }
      if (zustand.szene) return szeneSchritt(zustand, eingaben); // #113
      // 0b. Wahlphase: friert das Spiel ein (auch Esc tut hier nichts)
      if (zustand.phase === "levelup") return levelupSchritt(zustand, eingaben);
      // 1. Pause
      const pause = pausenSchritt(zustand, eingaben);
      if (pause) return pause;
      // 1b. Aktive Fähigkeiten (#42): Leertaste löst aus, Zeiten zählen herunter
      zustand = aktivSchritt(zustand, eingaben);
      // 1c. Notfallknopf (#58): eigene Taste löscht alle gegnerischen Geschosse
      zustand = notfallSchritt(zustand, eingaben);
      // 2. Spieler bewegen
      const nass = laeuft(zustand, "gewischt"), glatterBoden = (nach, vor) => (nass && !(nach.rolle > 0) && !(nach.sprint > 0) ? rutsche(zustand.raum, vor, nach, vor.radius) : nach); // #104
      // (Wer 0 Herzen hat, ist ausgeschieden: keine Bewegung, kein Wurf, kein Schlag.)
      let spieler = zustand.spieler.map((s, nr) => (lebt(s) && !(s.still > 0) ? glatterBoden(bewegeOderRolle(zustand.raum, s, eingaben && eingaben[nr]), s) : s)); // #68: wer hinter dem Aktenordner steht (still), bewegt sich nicht
      const gekippt = pultKippen(zustand.raum, spieler); // #62
      if (gekippt !== zustand.raum) zustand = { ...zustand, raum: gekippt };
      spieler = spieler.map((s) => umschlagLadeSchritt(begleiterSchritt(s, zustand.tick))); // 2b. Begleiter (#63): Positionspuffer, Stand des Radiergummis
      // 3. Abklingzeiten, Wurf und Schlag
      let geschosse = zustand.geschosse.slice();
      spieler = spieler.map((s, nr) => {
        if (!lebt(s)) return { ...s, schlag: null };
        const e0 = eingaben && eingaben[nr];
        const e = (s.rolle || 0) > 0 ? { ...e0, werfen: false, schlagen: false } : e0; // beim Rollen kein Wurf, kein Schlag (#53)
        const w = werfe(s, e);
        geschosse = geschosse.concat(w.neu.map((g) => ({ ...g, figur: nr }))); // wer geworfen hat (für den Rausch-Zähler, #36)
        if (w.neu.length > 0 && s.banknachbar > 0) { // Banknachbar (#63): wirft mit, in dieselbe Richtung, mit eigenem Schaden
          const b = begleiterPunkte(s).find((p) => p.art === "banknachbar");
          const helfer = (vx, vy, schaden) => ({ x: b.x, y: b.y, vx, vy, radius: GESCHOSS_RADIUS, schaden, figur: nr });
          if (b && aktiveSynergien(s).includes("helferFaecher")) { // #67: Helfer-Fächer: anzahl Flieger, abwechselnd links und rechts gefächert (k = 0 geradeaus); der Gesamtschaden bleibt
            const n = SYNERGIEN.helferFaecher.wert.anzahl, teil = BEGLEITER.banknachbar.schaden / n;
            for (let k = 0; k < n; k++) {
              let v = { x: w.neu[0].vx, y: w.neu[0].vy };
              for (let i = 0; i < Math.ceil(k / 2); i++) v = dreheXY(v.x, v.y, FAECHER_WINKEL, k % 2 === 0 ? -1 : 1);
              geschosse.push({ ...helfer(v.x, v.y, teil), helferFaecher: true }); // Feld helferFaecher: für den Ton
            }
          } else if (b) geschosse.push(helfer(w.neu[0].vx, w.neu[0].vy, BEGLEITER.banknachbar.schaden));
        }
        return schlage(w.spieler, e);
      });
      // 3b. Bodenzonen und Brennen (#61)
      const boden = bodenSchritt(zustand, spieler);
      // 3c. Tintenstrahl und Versteckspiel (#60)
      const kontrolle = kontrollSchritt(zustand, spieler, boden.gegner);
      boden.gegner = kontrolle.gegner;
      boden.strahlen = kontrolle.strahlen;
      // 3d. Raum-Objekte (#68): Zielmarken, Schild, Attrappe, Automat
      const obj = objektSchritt(zustand, boden.gegner, geschosse);
      geschosse = obj.geschosse;
      // 4. Gegner bewegen
      const ruhe = zustand.ruhe || 0; // solange die Ankunfts-Ruhe läuft, tun die Gegner nichts
      const lahm = ((zustand.zeitlupe || 0) > 0 && zustand.tick % 2 === 1) || (laeuft(zustand, "hitzefrei") && zustand.tick % EREIGNISSE.hitzefrei.pauseJede === 0); // Stoppuhr (#42): jeden zweiten Tick tun Gegner und ihre Geschosse nichts; Hitzefrei (#104): jeden dritten
      const verbuendet = obj.gegner.some((g) => g.team > 0); // Klassensprecher (#69): Verbündete bewegt teamSchritt, nicht die Gegnerbewegung
      const feinde = verbuendet ? obj.gegner.filter((g) => !(g.team > 0)) : obj.gegner;
      const gegnerSchritt = ruhe > 0 || lahm
        ? { gegner: feinde.map((g) => ({ ...g, blinken: Math.max(0, g.blinken - 1) })), geschosse: [], zufall: zustand.zufall, naechsteId: zustand.naechsteId }
        : bewegeGegner(zustand.raum, feinde, spieler, zustand.zufall, zustand.stockwerk.thema, zustand.naechsteId, ...DUNKEL.haerte(zustand), obj.koeder, istEasy(zustand), zustand.gegenstaende, !!zustand.dunkel); // #68: Attrappe als Ziel
      if (nass && !lahm && ruhe === 0) gegnerSchritt.gegner = rutscheGegner(zustand.raum, feinde, gegnerSchritt.gegner); // #104
      const pfuetzen = (zustand.pfuetzen || []).map((p) => (p.vor > 0 ? { ...p, vor: p.vor - 1 } : { ...p, rest: p.rest - 1 })).filter((p) => p.rest > 0).concat(gegnerSchritt.pfuetzen || []); // Pfützen (#75): erst Vorlauf, dann Schaden, dann weg
      const gegner = markierSchritt(verbuendet ? teamSchritt(zustand.raum, obj.gegner, gegnerSchritt.gegner, spieler, zustand.tick, ruhe > 0 || lahm) : gegnerSchritt.gegner); // Textmarker (#43)
      const easy = istEasy(zustand); // #83: Easy Mode (Werte in EASY)
      const neueSchuesse = easy ? gegnerSchritt.geschosse.map((b) => ({ ...b, vx: b.vx * EASY.geschossTempo, vy: b.vy * EASY.geschossTempo, ...(b.kurve ? { kurve: { ...b.kurve, tempo: b.kurve.tempo * EASY.geschossTempo } } : {}) })) : gegnerSchritt.geschosse; // langsamere Gegnergeschosse
      geschosse = geschosse.concat(staubFilter(neueSchuesse, gegnerSchritt.gegner, boden.zonen)); // Kreidestaub (#61): Schüsse aus der Wolke gehen daneben
      // 4b. Besondere Flugbahnen (#56): Bumerang, Kreisel, Schwebe, Fernlenkung
      geschosse = bahnSchritt(zustand.raum, geschosse, spieler, eingaben);
      // 5. Geschosse bewegen
      const gebremst = lahm ? geschosse.filter((g) => g.von === "gegner") : [];
      const flug0 = bewegeGeschosse(zustand.raum, lahm ? geschosse.filter((g) => g.von !== "gegner") : geschosse, gegner, spieler, easy ? EASY.schaden : 1);
      const flug = rollenTreffer(lahm ? { ...flug0, geschosse: flug0.geschosse.concat(gebremst) } : flug0); // #62: Rempel-Rolle, Flurrennen, Knappe Sache
      // 6. Schlag trifft
      const nahkampf = schlagTrifft(zustand.raum, flug.spieler, kreisSchritt(zustand.tick, flug.spieler, flug.gegner)); // 5b: Radiergummi-Kreis (#63) schadet bei Berührung
      // 6b. Lineal-Parade (#58): der Schlag dreht gegnerische Geschosse um
      flug.geschosse = paradeSchritt(nahkampf.spieler, flug.geschosse);
      // 6c. Der Funktionator (#85, #97): Treffer auf den leuchtenden Kern leiten ab; Leben stoppen an der Phasengrenze, beim Wechsel verschwinden die gegnerischen Geschosse
      const grenzen = funktionatorGrenzen(funktionatorKette(zustand.raum, nahkampf.gegner), flug.geschosse); // #97: erst das Ableiten (5 % Abzug), dann die Grenze
      nahkampf.gegner = grenzen.gegner;
      flug.geschosse = grenzen.geschosse;
      if (zustand.dunkel) nahkampf.gegner = DUNKEL.fallen(nahkampf.gegner); // 6d. Untote bleiben liegen und stehen vielleicht wieder auf (#113)
      // 7. Besiegte verschwinden
      // Ist der Endgegner besiegt, verschwinden seine Helfer sofort (ohne Drop und Erfahrung, nicht in der Statistik): die Tür öffnet gleich.
      const endgegnerTot = nahkampf.gegner.some((g) => g.leben <= 0 && GEGNERTYPEN[g.typ].endgegner);
      let lebende = nahkampf.gegner.filter((g) => g.leben > 0 && !(endgegnerTot && !GEGNERTYPEN[g.typ].endgegner));
      const besiegte = nahkampf.gegner.filter((g) => g.leben <= 0);
      const beute = besiegte.filter((g) => !GEGNERTYPEN[g.typ].ohneBeute && !(zustand.bossRush && GEGNERTYPEN[g.typ].endgegner)); // #96: im Boss Rush gibt es statt der Beute eine Karte; #97: Helfer des Funktionators bringen nichts (keine Erfahrung, Münzen, Funde, Serien, Rausch, Statistik)
      // 7a. Verstärkte Hefte teilen sich: die kleinen kommen zu den Lebenden (ohne Endgegner: dann verschwinden alle Helfer)
      const kleine = endgegnerTot ? [] : teilung(zustand.raum, besiegte, gegnerSchritt.naechsteId);
      lebende.push(...kleine);
      // Die kleinen gelten für jeden gerade laufenden Schlag als schon getroffen: der Schlag, der das Heft besiegt hat, trifft sie nicht mit.
      const kleineIds = kleine.map((k) => k.id);
      if (kleineIds.length > 0) nahkampf.spieler = nahkampf.spieler.map((s) => (s.schlag ? { ...s, schlag: { ...s.schlag, getroffen: s.schlag.getroffen.concat(kleineIds) } } : s));
      // 7b. Besiegte lassen vielleicht einen Gegenstand fallen
      const fallen = drops(zustand.raum, beute, { ...zustand, zufall: gegnerSchritt.zufall });
      // 7c. Gegenstände aufheben; die Meldung zählt herunter
      const gesammelt = aufheben(nahkampf.spieler, magnetZiehen(zustand.raum, nahkampf.spieler, fallen.gegenstaende), meldungWeiter(zustand.meldung), fallen.naechsteGegenstandId, zustand.stockwerk.aktuell);
      // 7c1. Seltene Fundstücke (#40) wirken sofort auf Figuren, Gegner und Geschosse
      const fund = seltenWirkung(gesammelt.ausgeloest, gesammelt.spieler, lebende, flug.geschosse);
      gesammelt.spieler = fund.spieler;
      lebende = fund.gegner;
      if (!hatFluch(zustand.spieler) && hatFluch(gesammelt.spieler)) lebende = fluchGegner(lebende); // #65: der Zettel wirkt gleich auf die Gegner im Raum
      // 7c2. Raum geschafft (der letzte Gegner ist gefallen): aktive Gegenstände laden (#42)
      if (zustand.gegner.length > 0 && lebende.length === 0) gesammelt.spieler = gesammelt.spieler.map(laden);
      // 8. Berührung kostet Herzen
      spieler = beruehrung(ereignisErfahrung(zustand, gesammelt.spieler, erfahrungVerteilen(gesammelt.spieler, beute)), ruhe > 0 ? [] : lebende.filter((g) => !(g.team > 0) && !(g.liegt > 0)), ruhe > 0 ? [] : pfuetzen, zustand.raum, easy ? EASY.schaden : 1); // #69: Verbündete (Klassensprecher) berühren nicht
      const bruch = bruchSchritt(spieler, fund.geschosse); // #65: kaputter Schutzpunkt: alle gegnerischen Geschosse weg
      spieler = bruch.spieler;
      // 8c. Alarmfolie (#58): ein Treffer löst den Notfallknopf aus (nach dem Federmäppchen: hat das die Geschosse schon gelöscht, bleibt die Ladung)
      const alarm = alarmSchritt(zustand.spieler, spieler, bruch.geschosse, zustand.schule);
      spieler = alarm.spieler;
      const rausch = rauschWeiter(zustand.spieler, spieler, beute);
      const glas = rausch.spieler.map((s, nr) => (s.aktiv && AKTIVE[s.aktiv].schwarm && lebt(s) ? { ...s, ladung: Math.min(AKTIVE[s.aktiv].ladung, (s.ladung || 0) + beute.filter((g) => g.letzter === nr).length) } : s)); // #68: Büroklammer-Schwarm: Kills füllen das Glas
      spieler = serienWeiter(zustand.spieler, glas, gegner, nahkampf.gegner, beute, zustand.gegner.length > 0 && lebende.length === 0);
      const synergie = synergienMelden(spieler, gesammelt.meldung); // #44
      spieler = synergie.spieler;
      const vorbei = spieler.every((s) => !lebt(s));
      const stufe = vorbei ? null : aufstiegImLauf(zustand, spieler, fallen.zufall);
      if (stufe) spieler = stufe.spieler;
      const phase = vorbei ? "vorbei" : stufe && stufe.auswahl ? "levelup" : zustand.phase;
      const sperre = vorbei ? VORBEI_SPERRE : zustand.sperre;
      // 9. Türen: offen, sobald kein Gegner mehr lebt
      const zu = lebende.length > 0 && !zustand.raum.schluessel; // mit dem Hausmeisterschlüssel (#42) bleiben die Türen dieses Raums offen
      const raum = zustand.raum.tuerenZu === zu ? zustand.raum : { ...zustand.raum, tuerenZu: zu };
      const statistik = { ticks: zustand.statistik.ticks + 1, besiegt: zustand.statistik.besiegt + beute.length };
      let neu = { ...zustand, phase, sperre, statistik, tick: zustand.tick + 1, ruhe: Math.max(0, ruhe - 1), raum, spieler, geschosse: alarm.ausgeloest ? loescheGeschosse(bruch.geschosse) : bruch.geschosse, gegner: lebende, naechsteId: gegnerSchritt.naechsteId + kleine.length,
                    gegenstaende: gesammelt.gegenstaende, naechsteGegenstandId: gesammelt.naechsteGegenstandId,
                    pfuetzen, zonen: boden.zonen, objekte: obj.objekte, knalle: knalleWeiter(zustand.knalle, flug.knalle.concat(obj.knalle)), strahlen: boden.strahlen, zeitlupe: Math.max(0, (zustand.zeitlupe || 0) - 1), zufall: stufe ? stufe.zufall : fallen.zufall,
                    meldung: rausch.begonnen ? { text: "Power-Rausch!", ticksRest: MELDUNG_DAUER } : synergie.meldung,
                    auswahl: stufe ? stufe.auswahl : zustand.auswahl, wahlSpieler: stufe ? stufe.wahlSpieler : zustand.wahlSpieler,
                    ...(stufe && stufe.gewaehlt ? { gewaehlt: stufe.auswahl ? stufe.gewaehlt : null, wahlTicks: 0 } : {}) };
      if (neu.bossRush) return bossRushSchritt(neu); // #96
      neu = ereignisSchritt(zustand, neu); // #104
      // 10. Raumwechsel durch eine offene Tür (nicht, wenn gerade eine Wahl oder das Ende ansteht)
      return (phase === "spiel" && (ausgangDurchschritten(neu) || raumWechsel(neu) || stockwerkWechsel(neu, !zustand.raum.tuerenZu))) || neu;
  }

  // === Debug-Modus: Levelauswahl und simulierte Ausrüstung (#94) ===
  // Nur mit optionen.level in neuesSpiel erreichbar (Hülle: js/debug.js); ein normaler Run und der Online-Koop kommen hier nie vorbei.

  // Alle Startpunkte aus SCHULEN: je Schule die Stockwerke von oben nach unten (Level 1, 2, 3 ...), dann ihr Endgegner (boss: true, nr = Level seines Erdgeschosses).
  // Eine Schule mit ersteEbene (Mathe-Finale, #97: nur das EG) hat entsprechend weniger Stockwerke; die Nummern laufen durch (das Finale ist Level 10).
  function debugLevel() {
    let erstes = 1;
    return SCHULEN.flatMap((d, schule) => {
      const oben = d.ersteEbene !== undefined ? d.ersteEbene : OBERSTE_EBENE, von = erstes;
      erstes += oben + 1;
      return Array.from({ length: oben + 1 }, (_, k) => ({ nr: von + k, schule, ebene: oben - k, boss: false,
        name: "Level " + (von + k) + " – " + d.name + ", " + ebenenName(oben - k) + ", " + THEMEN[d.themen[oben - k]].name }))
        .concat([{ nr: von + oben, schule, ebene: 0, boss: true, name: "Endgegner – " + d.name + ", " + GEGNERTYPEN[d.endgegner].name }]);
    });
  }
  // level: Nummer oder Eintrag aus debugLevel; null, wenn es das Level nicht gibt
  function debugZiel(level) {
    return debugLevel().find((l) => (level && typeof level === "object" ? l.nr === level.nr && l.boss === !!level.boss : l.nr === level && !l.boss)) || null;
  }

  // Wozu dient ein Ausbau (Fähigkeit, Gegenstand, Schatz)? Nach den Feldern seiner Wirkung: "leben" = überleben und ausweichen, "rest" = Sammeln und Aufladen, sonst "schaden".
  function ausbauArt(typ) {
    const felder = Object.keys((FAEHIGKEITEN[typ] || GEGENSTAENDE[typ] || SCHAETZE[typ]).wirkung);
    const hat = (liste) => felder.some((f) => liste.includes(f));
    if (hat(["herzen", "herzenMax", "schutzPlus", "schutz", "alarm", "parade", "umschlag", "notfallMax", "gleit", "pult", "maskottchen", "radierkreis", "entschuldigung", "notfall", "siegerpose"])) return "leben";
    if (hat(["wurfSchaden", "schlagSchaden"])) return "schaden";
    if (hat(["tempo"])) return "leben";
    return hat(["magnet", "knappe", "muenzPlus", "rabatt", "glueck", "plan", "fleiss"]) ? "rest" : "schaden";
  }

  // Die Figur `figur` (1 bis AUSSEHEN_ANZAHL) so, wie sie typischerweise in `level` ankommt: Stufe, Fähigkeiten, ein Schatz je Stockwerk, Gegenstände, aktiver Gegenstand,
  // Münzen, volle Herzen. Nichts davon ist von Hand geschätzt: Der Weg dorthin wird ohne Kampf durchgerechnet, mit denselben Funktionen und Zahlen wie im Spiel. Jedes frühere
  // Stockwerk wird erzeugt; der Anteil `erkundet` der gewöhnlichen Räume gilt als geräumt (Erfahrung, Drops, Gegenstände am Boden), dazu Podest, Kiosk, Treppenraum und Endgegner.
  // Beim Aufstieg nimmt sie von den drei Karten die der Art, die (Gegenstände und Schätze mitgezählt) im Verhältnis zu `mischung` am meisten fehlt. Ab der zweiten Schule hat sie immer einen aktiven Gegenstand
  // (in fast allen Bot-Läufen so). Gleicher Seed = gleiche Ausrüstung. optionen: freigeschaltet, modus (wie neuesSpiel). Messwerte: werkzeuge/debug_messen.js.
  function debugAusruestung(level, seed, figur, optionen) {
    const erkundet = 0.85, mischung = { schaden: 3, leben: 3, rest: 1 }, salz = 0x4d3b2a19;
    const ziel = debugZiel(level) || debugZiel(1);
    const { freigeschaltet, modus } = optionen || {};
    const basis = neuesSpiel(1, { stockwerk: MINI_STOCKWERK, figur: [figur], aussehen: [figur], freigeschaltet, modus });
    const frei = basis.freigeschaltet;
    let s = basis.spieler[0];
    let stand = zufallszahl((seed ^ salz) | 0).stand;
    const wuerfel = () => { const z = zufallszahl(stand); stand = z.stand; return z.wert; };

    // Aufheben wie im Spiel (aufheben benutzt wende): der Gegenstand liegt unter der Figur
    const nimm = (g, schule) => {
      if (g.typ === "nachsitzenZettel" || (AKTIVE[g.typ] && s.aktiv) || (g.preis !== undefined && s.sparschwein > 0)) return; // Fluch, zweiter aktiver Gegenstand und Kauf mit Sparschwein: bleibt liegen
      let typ = g.typ;
      if (SCHAETZE[typ] && SCHAETZE[typ].wurfart && s.wurfart) { // zweite Wurfart: sie würde die erste ersetzen; stattdessen ein anderer Schatz dieser Schule
        const andere = Object.keys(SCHAETZE).filter((t) => !SCHAETZE[t].wurfart && (SCHAETZE[t].schule || 0) <= schule && !(s.gesammelt[t] > 0));
        typ = andere[Math.floor(wuerfel() * andere.length)] || typ;
      }
      const auf = aufheben([s], [{ ...g, typ, x: s.x, y: s.y }], null);
      s = seltenWirkung(auf.ausgeloest, auf.spieler, [], []).spieler[0];
    };
    const steigAuf = (schule) => {
      for (let a = aufstieg([s], stand, frei, schule); a; a = aufstieg([s], stand, frei, schule)) {
        s = a.spieler[0];
        stand = a.zufall;
        if (!a.auswahl) continue;
        const hat = (art) => Object.keys(s.gesammelt).reduce((n, t) => n + (!SELTENE[t] && ausbauArt(t) === art ? s.gesammelt[t] : 0), 0) / mischung[art];
        s = wende(a.auswahl.reduce((beste, t) => (hat(ausbauArt(t)) < hat(ausbauArt(beste)) ? t : beste)), s, FAEHIGKEITEN);
      }
    };

    for (const l of debugLevel().filter((x) => !x.boss && (x.nr < ziel.nr || (ziel.boss && x.nr === ziel.nr)))) {
      const etage = erzeugeStockwerk(stand, l.ebene, undefined, l.schule);
      stand = etage.stand;
      for (const r of etage.definition) {
        if (r.typ === "ausgang" && l.nr === ziel.nr) continue; // der Endgegner steht noch bevor
        if ((r.typ === "normal" || r.typ === "gegenstand") && wuerfel() >= erkundet) continue;
        const raum = { breite: r.kacheln[0].length, hoehe: r.kacheln.length, kacheln: r.kacheln, tuerenZu: false };
        const da = verstaerke(gegnerImRaum(r.kacheln, 1, l.ebene, l.schule), stand, l.schule);
        const besiegte = da.gegner.concat(teilung(raum, da.gegner, da.gegner.length));
        const boden = gegenstaendeImRaum(r.kacheln, da.stand, [s], frei, l.schule);
        const beute = drops(raum, besiegte, { gegenstaende: boden.gegenstaende, naechsteGegenstandId: boden.gegenstaende.length, zufall: boden.stand, spieler: [s], freigeschaltet: frei });
        stand = beute.zufall;
        for (const g of beute.gegenstaende) nimm(g, l.schule);
        s = erfahrungVerteilen([s], besiegte)[0];
        steigAuf(l.schule);
      }
    }
    if (ziel.schule > 0 && !s.aktiv) nimm({ id: 0, typ: Object.keys(AKTIVE)[Math.floor(wuerfel() * Object.keys(AKTIVE).length)] }, ziel.schule);
    s = synergienMelden([s], null).spieler[0]; // die Synergien sind unterwegs schon gemeldet worden (sonst stünde beim Start ihre Meldung statt des Levels da)
    return { ...s, herzen: s.herzenMax, unverwundbar: 0, ladung: s.aktiv ? AKTIVE[s.aktiv].ladung : 0 };
  }

  // neuesSpiel mit optionen.level: ein Run, der in diesem Level beginnt. Level 1, ein unbekanntes Level und der Koop (mehrere Figuren) starten wie ohne diese Angabe.
  function debugSpiel(seed, optionen) {
    const { level, ...rest } = optionen;
    const ziel = debugZiel(level);
    if (!ziel || rest.spielerAnzahl > 1 || (ziel.nr === 1 && !ziel.boss)) return neuesSpiel(seed, rest);
    const s = debugAusruestung(ziel, seed, (rest.figur && rest.figur[0]) || (rest.aussehen && rest.aussehen[0]) || 1, rest);
    const z = neuesSpiel(naechsterZufall(seed | 0), { ...rest, raum: undefined, stockwerk: undefined, schule: ziel.schule, ebene: ziel.ebene, spieler: [s] });
    const mitText = { ...z, meldung: { text: ziel.name, ticksRest: MELDUNG_DAUER } };
    return ziel.boss ? vorEndgegner(mitText) || mitText : mitText;
  }

  // Level { bossRush: true } (#96): der Boss Rush, mit der Ausrüstung, die eine Figur vor dem letzten Endgegner hat; auch mit mehreren Figuren.
  function debugBossRush(seed, optionen) {
    const { level, ...rest } = optionen;
    const z = neuesSpiel(naechsterZufall(seed | 0), { ...rest, raum: undefined, stockwerk: undefined, phase: "sieg" });
    const letzter = debugLevel().filter((l) => l.boss).pop();
    return bossRushStart({ ...z, spieler: z.spieler.map((s, k) => ({ ...debugAusruestung(letzter, seed + k, s.figur || s.aussehen, rest), x: s.x, y: s.y })) });
  }

  // Level { dunkel: n } (#113): der Dark Mode ab Schule n (0 bis 3), mit boss: true vor ihrem Endgegner; { dunkel: "ende" }: vor der Schule selbst. Auch mit mehreren Figuren.
  function debugDunkel(seed, optionen) {
    const { level, ...rest } = optionen;
    const letzter = debugLevel().filter((l) => l.boss).pop();
    const z = neuesSpiel(naechsterZufall(seed | 0), { ...rest, raum: undefined, stockwerk: undefined, phase: "sieg" });
    const start = dunkelStart({ ...z, spieler: z.spieler.map((s, k) => ({ ...debugAusruestung(letzter, seed + k, s.figur || s.aussehen, rest), x: s.x, y: s.y })) });
    if (level.dunkel === "ende") return dunkelEnde({ ...start, schule: SCHULEN.length - 1, szene: undefined });
    if (!level.dunkel && !level.boss) return start;
    const ebene = level.boss || SCHULEN[level.dunkel].ersteEbene !== undefined ? 0 : OBERSTE_EBENE;
    const da = neuesSpiel(start.zufall, { ...laufWeiter(start), phase: "spiel", schule: level.dunkel, ebene, spieler: start.spieler, freigeschaltet: start.freigeschaltet, modus: start.modus });
    return level.boss ? vorEndgegner(da) || da : da;
  }

  // Zum Endgegner: Die Figur geht durch die Tür des Nachbarraums, wie im Spiel (raumWechsel). Liefert den neuen Zustand oder null.
  function vorEndgegner(z) {
    const boss = z.stockwerk.raeume.findIndex((r) => r.typ === "ausgang");
    for (let nr = 0; nr < z.stockwerk.raeume.length; nr++) {
      const kacheln = z.stockwerk.raeume[nr].kacheln;
      const raum = { breite: kacheln[0].length, hoehe: kacheln.length, kacheln, tuerenZu: false };
      const stockwerk = { ...z.stockwerk, aktuell: nr, raeume: z.stockwerk.raeume.map((r, n) => (n === nr ? { ...r, besucht: true } : r)) };
      for (let j = 0; j < raum.hoehe; j++) for (let i = 0; i < raum.breite; i++) {
        const ziel = kacheln[j][i] === "T" && nr !== boss ? tuerZiel(stockwerk, raum, i, j) : null;
        if (!ziel || ziel.raum !== boss) continue;
        const da = raumWechsel({ ...z, raum, stockwerk, gegner: [], gegenstaende: [], spieler: z.spieler.map((s) => ({ ...s, x: i + 0.5, y: j + 0.5 })) });
        // Wer durch die obere Tür kommt, stünde unter der Turmuhr und wäre nicht zu sehen: dann nahe der Raummitte beginnen
        const verdeckt = da.gegner.some((g) => laengeXY(g.x - ziel.x, g.y - ziel.y) < 2.5);
        const k = verdeckt ? naechsteBodenkachel(da.raum.kacheln, { i: Math.floor(da.raum.breite / 2), j: Math.floor(da.raum.hoehe * 0.6) }) : null;
        return k ? { ...da, spieler: da.spieler.map((s) => ({ ...s, x: k.i + 0.5, y: k.j + 0.5 })) } : da;
      }
    }
    return null;
  }
})();

if (typeof module !== "undefined") module.exports = Kern;
