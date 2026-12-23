// Gleichlauf-Prüfung (#27): spielt einen festen Bot-Lauf und liefert einen 8-stelligen Code.
// Gleicher Code auf zwei Geräten = der Kern rechnet auf beiden bitgleich.
// Läuft in Node (`node werkzeuge/gleichlauf.js`) und im Browser (Seite gleichlauf.html, klassisches Skript).
// Nur Ganzzahl-Rechnung für den Code (FNV-1a mit Math.imul), Eingaben des Bots aus einem eigenen Zufallsgenerator.
var Gleichlauf = (function () {
  function mulberry(a) { return function () { a = (a + 0x6d2b79f5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function fnv(h, text) { for (var i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return h >>> 0; }
  function hex(h) { return ("00000000" + (h >>> 0).toString(16)).slice(-8).toUpperCase(); }

  // Boss-Raum mit der Glocke (Start links, Ausgangstür rechts)
  var BOSSRAUM = ["####################", "#..................#", "#....o.........o...#", "#..................#", "#..................#", "#..S.........B.....#", "#..................#", "#..................#", "#..........oo......#", "#..................#", "#..................#", "####################"];

  // Boss-Raum von Schule 2 (#33): dieselbe Anordnung mit der Ballmaschine 'M' statt der Glocke (ihre Bälle prallen an den Wänden ab)
  var BALLRAUM = BOSSRAUM.map(function (zeile) { return zeile.replace("B", "M"); });

  // Boss-Raum von Schule 3 (#76): die Turmuhr 'U' sitzt oben in der Mitte; die Figuren starten links unten
  var TURMRAUM = ["####################", "#.........U........#", "#..................#", "#..................#", "#..................#", "#..................#", "#..................#", "#..................#", "#..S...............#", "#..................#", "#..................#", "####################"];

  // Testraum des Funktionators (#85, wie Kern.FUNKTIONATOR_RAUM): 'F' oben, Start unten, Ausgang rechts
  var FUNKRAUM = ["####################", "#..................#", "#..................#", "#........F.........#", "#..................#", "#..................#", "#..................X", "#..................#", "#..................#", "#........S.........#", "#..................#", "####################"];

  // Dasselbe mit Ausgangstür X in der rechten Wand: wer sie nach dem Sieg über die Glocke erreicht, gewinnt den Run
  var SIEGRAUM = BOSSRAUM.map(function (zeile, j) { return j === 5 ? zeile.slice(0, 19) + "X" : zeile; });

  // Kleiner Raum mit Treppe: der Bot läuft hinunter (Stockwerkwechsel, Erdgeschoss = Freischaltung)
  var TREPPENRAUM = ["##########", "#S.......#", "#........#", "#.......t#", "##########"];

  // Raum mit den neuen Gegnern der Schule 2 (#31): zweimal Beamer (e), Basketball (u), Farbtopf (f); Tür rechts bleibt zu, bis alle besiegt sind
  var NEUERAUM = ["####################", "#..................#", "#...e.........u....#", "#..................#", "#.......oo.........#", "#..S....oo...f.....#", "#..................#", "#...u.........e....#", "#..................#", "#.......f..........#", "#..................#", "####################"];

  // Zwei Räume für den Schatzraum (#43): links der Start mit zwei Heften (die Tür öffnet, wenn sie besiegt sind), rechts der Schatzraum mit Podest 'P'
  var SCHATZSTOCKWERK_START = { gitter: { x: 0, y: 0 }, kacheln: ["####################", "#..................#", "#...v..............#", "#..S...........v...T", "#..................#", "#..................#", "#..................#", "####################"] };
  var SCHATZSTOCKWERK = [
    SCHATZSTOCKWERK_START,
    { gitter: { x: 1, y: 0 }, typ: "schatz", kacheln: ["####################", "#..................#", "#..................#", "TP.................#", "#..................#", "#..................#", "#..................#", "####################"] }
  ];

  // Raumereignisse (#104): links der Start mit zwei Heften, rechts ein Raum mit dem Ereignis
  function ereignisStockwerk(ereignis) {
    return [
      SCHATZSTOCKWERK_START,
      { gitter: { x: 1, y: 0 }, ereignis: ereignis, kacheln: ["####################", "#..................#", "#......v......k....#", "T..................#", "#.......oo....w....#", "#..................#", "#......v......a....#", "####################"] }
    ];
  }

  // Schulkiosk (#45): ein Raum mit vier Warenplätzen 'W' (die Waren legt der Kern beim Aufbau hin), die Figur steht mitten unter ihnen
  var KIOSKRAUM = ["####################", "#..................#", "#..................#", "#.....W.W.W.W......#", "#........S.........#", "#..................#", "#..................#", "####################"];

  // Kiosk hinter der ersten Tür (#98): Der Kern legt beim Aufbau des Stockwerks ab drei Figuren mehr Ware aus.
  var KIOSKSTOCKWERK = [
    { gitter: { x: 0, y: 0 }, kacheln: SCHATZSTOCKWERK[0].kacheln },
    { gitter: { x: 1, y: 0 }, typ: "kiosk", kacheln: ["####################", "#..................#", "#..................#", "#.....W.W.W.W......#", "T..................#", "#..................#", "#..................#", "####################"] }
  ];

  // Räume mit den neuen Gegnern der Schule 3 (#75): Notenblätter (n), Reagenzgläser (r), Bücherstapel (b); je ein Tisch als Deckung
  var NOTENRAUM = ["####################", "#..................#", "#...n..........n...#", "#..................#", "#.......oo.........#", "#..S...............#", "#..................#", "#...n..........o...#", "#..................#", "#..................#", "#..................#", "####################"];
  var GLASRAUM = ["####################", "#..................#", "#...r..........r...#", "#..................#", "#.......oo.........#", "#..S...............#", "#..................#", "#...r..........r...#", "#..................#", "#..........oo......#", "#..................#", "####################"];
  var STAPELRAUM = ["####################", "#..................#", "#...b..........b...#", "#..................#", "#.......oo.........#", "#..S...............#", "#..................#", "#...b..........b...#", "#..................#", "#..................#", "#..................#", "####################"];

  // Große Räume (#82): Start im breiten Raum (40 × 12), rechts daneben ein normaler Raum, darunter ein hoher (20 × 24); Gegner auch jenseits von x = 20 und y = 12
  var GROSSSTOCKWERK = [
    { gitter: { x: 0, y: 0 }, kacheln: ["########################################", "#......................................#", "#..............................v.......#", "#...........o..............o...........#", "#...................................w..#", "#................................o.....#", "#................S...............o.....T", "#......................................#", "#...........o............a.o...........#", "#.............................k....v...#", "#......................................#", "####################T###################"] },
    { gitter: { x: 1, y: 0 }, kacheln: ["####################", "#..................#", "#..................#", "#.............k....#", "#..................#", "#........oo........#", "T..................#", "#..................#", "#..............v...#", "#.......w..........#", "#..................#", "####################"] },
    { gitter: { x: 0, y: 1 }, kacheln: ["##########T#########", "#..................#", "#..................#", "#..................#", "#..................#", "#..................#", "#..................#", "#..................#", "#....o........o....#", "#..................#", "#..................#", "#..................#", "#..................#", "#...k..............#", "#..................#", "#...........v......#", "#....o........o....#", "#..................#", "#..............v...#", "#..................#", "#.........w........#", "#.....a............#", "#..................#", "####################"] }
  ];

  // Läufe (aktiv: Gegenstand je Figur, Ladung voll): { name, seed, ticks, spieler, raum, figur (Figur je Spieler, #48), stockwerk (eigene Räume statt Erzeugung), selten (Liste seltener Fundstücke, die der Lauf nacheinander unter Figur 0 legt), ebene, schule (Nummer, 0 = Schule 1), glockeLeben (Anteil der Leben des Endgegners, um eine spätere Phase früh zu zeigen), herzen (viele, damit die Figuren durchhalten), felder (Werte, die beide Figuren zusätzlich haben, z. B. neue Upgrades) }
  var LAEUFE = [
    { name: "Etage 1", seed: 1, ticks: 4000, spieler: 2 },
    { name: "Etage 2", seed: 2, ticks: 4000, spieler: 2 },
    { name: "Etage 3", seed: 3, ticks: 4000, spieler: 2 },
    { name: "Etage 4 (1 Figur)", seed: 4, ticks: 4000, spieler: 1 },
    { name: "Glocke", seed: 5, ticks: 3000, spieler: 2, raum: BOSSRAUM },
    { name: "Glocke, Spirale", seed: 6, ticks: 3000, spieler: 2, raum: BOSSRAUM, glockeLeben: 0.2 },
    { name: "Glocke, Alarm", seed: 7, ticks: 3000, spieler: 2, raum: BOSSRAUM, glockeLeben: 0.6 },
    { name: "Glocke, Finale", seed: 10, ticks: 3000, spieler: 2, raum: BOSSRAUM, glockeLeben: 0.1, herzen: 99 },
    { name: "Glocke, Sieg", seed: 8, ticks: 3000, spieler: 2, raum: SIEGRAUM, glockeLeben: 0.003, herzen: 99, schule: 3 }, // schule 3 = Mathe-Finale (#97): sein Ausgang ist der Sieg
    { name: "Schulwechsel", seed: 11, ticks: 4000, spieler: 2, raum: SIEGRAUM, glockeLeben: 0.003, herzen: 99 }, // Schule 1: Ausgang -> Schule 2 (ein erzeugtes Stockwerk, der Lauf geht dort weiter)
    { name: "Schulwechsel 2 zu 3", seed: 33, ticks: 4000, spieler: 2, raum: SIEGRAUM, glockeLeben: 0.003, herzen: 99, schule: 1 }, // #74: Ausgang von Schule 2 -> Schule 3 (kein Sieg)
    { name: "Schulwechsel 3 zum Finale", seed: 34, ticks: 4000, spieler: 2, raum: SIEGRAUM, glockeLeben: 0.003, herzen: 99, schule: 2 }, // #97: Ausgang von Schule 3 -> Mathe-Finale (EG, kein Sieg)
    { name: "Mathe-Finale, EG", seed: 35, ticks: 4000, spieler: 2, schule: 3, ebene: 0, herzen: 99 }, // #97: erzeugtes Stockwerk des Finales (Thema Funktionen, Bossraum mit dem Funktionator)
    { name: "Schule 3, Etage 1", seed: 31, ticks: 4000, spieler: 2, schule: 2, herzen: 99 }, // #74: Schule 3 (Musik, Chemie, Bibliothek), mehr und verstärkte Gegner
    { name: "Schule 3, Etage 2", seed: 32, ticks: 4000, spieler: 2, schule: 2, ebene: 1, herzen: 99 },
    { name: "Schule 2, Etage 1", seed: 12, ticks: 4000, spieler: 2, schule: 1, herzen: 99 }, // Schule 2: verstärkte Gegner (Elite), geteilte Hefte
    { name: "Schule 2, Etage 2", seed: 32, ticks: 4000, spieler: 2, schule: 1, herzen: 99 },
    { name: "Neue Gegner", seed: 12, ticks: 3000, spieler: 2, raum: NEUERAUM, schule: 1, herzen: 99 }, // Schule 2 (schule 1): Beamer, Basketball, Farbtopf
    { name: "Schule 2, Etage", seed: 13, ticks: 4000, spieler: 2, schule: 1, herzen: 99 }, // erzeugtes Stockwerk der Schule 2 mit den neuen Gegnern
    { name: "Ballmaschine", seed: 12, ticks: 3000, spieler: 2, raum: BALLRAUM, schule: 1, herzen: 99 },
    { name: "Ballmaschine, Netzangriff", seed: 13, ticks: 3000, spieler: 2, raum: BALLRAUM, schule: 1, glockeLeben: 0.35, herzen: 99 },
    { name: "Ballmaschine, Matchball", seed: 14, ticks: 3000, spieler: 2, raum: BALLRAUM, schule: 1, glockeLeben: 0.1, herzen: 99 },
    { name: "Turmuhr", seed: 16, ticks: 3500, spieler: 2, raum: TURMRAUM, schule: 2, herzen: 99 }, // #76: Schule 3 (Nummer 2), Zeiger-Strahl, Glockenschläge mit Schatten, Zahnräder aus den Seitentüren, Klappe
    { name: "Turmuhr, ein Spieler", seed: 17, ticks: 3500, spieler: 1, raum: TURMRAUM, schule: 2, herzen: 99 },
    { name: "Turmuhr, Doppelzeiger", seed: 18, ticks: 3000, spieler: 2, raum: TURMRAUM, schule: 2, glockeLeben: 0.4, herzen: 99 }, // unter 50 %: zwei Zeiger
    { name: "Turmuhr, Mitternacht", seed: 19, ticks: 3000, spieler: 2, raum: TURMRAUM, schule: 2, glockeLeben: 0.1, herzen: 99 }, // unter 20 %: Dauer-Glockenschläge
    { name: "Dark Mode", seed: 113, ticks: 4000, spieler: 2, figur: [1, 2], level: { dunkel: 0 }, herzen: 99 }, // #113: Aufwach-Szene, Untote, neue Gegner
    { name: "Dark Mode, Schulglocke", seed: 114, ticks: 2500, spieler: 2, figur: [3, 4], level: { dunkel: 0, boss: true }, herzen: 99 }, // Echo
    { name: "Dark Mode, Ballmaschine", seed: 115, ticks: 2500, spieler: 2, figur: [3, 4], level: { dunkel: 1, boss: true }, herzen: 99 }, // faule Bälle
    { name: "Dark Mode, Turmuhr", seed: 116, ticks: 2500, spieler: 2, figur: [1, 5], level: { dunkel: 2, boss: true }, herzen: 99 }, // stehende Sekunden
    { name: "Dark Mode, Funktionator", seed: 117, ticks: 2500, spieler: 2, figur: [1, 5], level: { dunkel: 3, boss: true }, herzen: 99 }, // Nullstellen
    { name: "Vier Figuren, die Schule selbst", seed: 118, ticks: 5000, spieler: 4, figur: [1, 2, 3, 4], level: { dunkel: "ende" }, herzen: 99 }, // Zungen, Papier, Lampen, Wände, Rufe
    { name: "Funktionator", seed: 85, ticks: 3000, spieler: 2, raum: FUNKRAUM, herzen: 99 }, // #85: Geraden und Parabeln als Laser (Warnlinie, Laser, Pause), Boss läuft oben hin und her
    { name: "Funktionator, Phasenwechsel", seed: 86, ticks: 3000, spieler: 2, raum: FUNKRAUM, glockeLeben: 0.7, herzen: 99 }, // #85: knapp über 66 %: die Bots lösen den Wechsel aus (Leben stoppen, 2 s Schutz)
    { name: "Funktionator, Teleport", seed: 87, ticks: 3000, spieler: 2, raum: FUNKRAUM, glockeLeben: 0.62, bossFelder: { phase: "teleport" }, herzen: 99 }, // #97: Phase 2: Teleport, sin, 1/x, x³ mit Kern, Plus und Geteilt
    { name: "Funktionator, Endspurt", seed: 88, ticks: 3000, spieler: 2, raum: FUNKRAUM, glockeLeben: 0.3, bossFelder: { phase: "endspurt" }, herzen: 99, felder: { welle: 1 } }, // #97: Phase 3: Mitte, Zahlenkreis, Drehung, Explosion, doppelter Schaden; Grafikrechner
    { name: "Fähigkeit, Pfeife und Stoppuhr", seed: 21, ticks: 3000, spieler: 2, herzen: 99, aktiv: ["trillerpfeife", "stoppuhr"] }, // #42: aktive Gegenstände, Ladung voll; der Bot drückt die Leertaste
    { name: "Fähigkeit, Projektor und Foto", seed: 22, ticks: 3000, spieler: 2, herzen: 99, aktiv: ["overheadprojektor", "klassenfoto"] },
    { name: "Fähigkeit, Schlüssel im Bossraum", seed: 23, ticks: 3000, spieler: 2, raum: BOSSRAUM, herzen: 99, aktiv: ["hausmeisterschluessel", "stoppuhr"] }, // beide im Raum mit dem Endgegner gesperrt
    { name: "Zonen, Fleck und Brenner", seed: 66, ticks: 3000, spieler: 2, herzen: 99, aktiv: ["tintenfleck", "bunsenbrenner"], nachladen: 100 }, // #61: Bodenzone und Flamme (Brennen), Ladung voll
    { name: "Zonen, Falle und Staub", seed: 62, ticks: 3000, spieler: 2, schule: 1, herzen: 99, aktiv: ["zirkelfalle", "kreidestaub"], nachladen: 100 }, // #61: Gegner stehen fest, Wolke folgt der Figur, Schüsse gehen daneben
    { name: "Aktiv II, Strahl und Magnet", seed: 71, ticks: 3000, spieler: 2, herzen: 99, aktiv: ["tintenstrahl", "tafelmagnet"], nachladen: 100 }, // #60: Strahl trifft alle auf der Linie, Magnet zieht Gegner zu einem Punkt
    { name: "Aktiv II, Kühlakku und Strafarbeit", seed: 11, ticks: 3000, spieler: 2, schule: 1, herzen: 99, aktiv: ["kuehlakku", "strafarbeit"], nachladen: 100 }, // #60: eingefroren (doppelter Schaden), Flucht
    { name: "Aktiv II, Versteckspiel", seed: 73, ticks: 3000, spieler: 2, herzen: 99, aktiv: ["versteckspiel", "wundertuete"], nachladen: 100 }, // #60: Gegner laufen wirr (Kern-Zufall), ein Wurf beendet es; Wundertüte kann die neuen Effekte ziehen
    { name: "Aktiv II im Bossraum", seed: 74, ticks: 3000, spieler: 2, raum: BOSSRAUM, herzen: 99, aktiv: ["kuehlakku", "tafelmagnet"], nachladen: 100 }, // #60: Kühlakku schwächer auf den Endgegner, Magnet nur auf Helfer
    { name: "Aktiv II, Versteckspiel im Bossraum", seed: 75, ticks: 3000, spieler: 2, raum: BOSSRAUM, herzen: 99, aktiv: ["versteckspiel", "tintenstrahl"], nachladen: 100 }, // #60: Versteckspiel gesperrt, Strahl wirkt
    { name: "Zonen im Bossraum", seed: 63, ticks: 3000, spieler: 2, raum: BOSSRAUM, herzen: 99, aktiv: ["zirkelfalle", "bunsenbrenner"], nachladen: 100 }, // #61: Falle wirkt nicht auf den Endgegner, Flamme schon
    { name: "Objekte, Durchsage und Stinkbombe", seed: 68, ticks: 3000, spieler: 2, herzen: 99, aktiv: ["durchsage", "stinkbombe"], nachladen: 100 }, // #68: Zielmarken und Flächenschaden mit Verzögerung
    { name: "Objekte, Attrappe und Ordner", seed: 69, ticks: 3000, spieler: 2, schule: 1, herzen: 99, aktiv: ["pappaufsteller", "aktenordner"], nachladen: 100 }, // #68: Gegner laufen zur Attrappe, der Ordner blockt Schüsse
    { name: "Objekte, Automat und Schwarm", seed: 70, ticks: 3000, spieler: 2, herzen: 99, aktiv: ["tischtennis", "bueroklammerSchwarm"], nachladen: 100 }, // #68: Automat im Takt, Schwarm aus dem Glas
    { name: "Objekte im Bossraum", seed: 71, ticks: 3000, spieler: 2, raum: BOSSRAUM, herzen: 99, aktiv: ["durchsage", "pappaufsteller"], nachladen: 100 }, // #68: Durchsage wirkt auch auf den Endgegner, die Attrappe lockt ihn nicht
    { name: "Upgrades", seed: 15, ticks: 4000, spieler: 2, schule: 1, herzen: 99, felder: { durchschlag: 2, abprall: 2, magnet: 3, wurfTempo: 0.1, schutzPlus: 30 } }, // #39: Durchschlag, Abprall, Magnet, Fliegertempo, längere Unverwundbarkeit
    { name: "Fundstücke", seed: 24, ticks: 3000, spieler: 2, herzen: 4, selten: ["feueralarm", "hitzefrei", "pausenklingel", "notenpolster", "klassenbuch", "zeugnis"] }, // #40: alle 150 Ticks legt der Lauf eines der seltenen Fundstücke unter Figur 0 (Reihenfolge wie hier)
    { name: "Fundstücke im Bossraum", seed: 25, ticks: 3000, spieler: 2, raum: BOSSRAUM, herzen: 4, selten: ["feueralarm", "hitzefrei", "zeugnis", "klassenbuch"] }, // Endgegner: Feueralarm und Hitzefrei wirken nicht auf ihn
    { name: "Schatzraum", seed: 24, ticks: 3000, spieler: 2, stockwerk: SCHATZSTOCKWERK, schule: 1, herzen: 99 }, // #43: Podest mit Schatz, den die Bots aufheben können
    { name: "Schätze", seed: 25, ticks: 4000, spieler: 2, schule: 1, herzen: 99, felder: { faecher: 1, lenkt: 1, spur: 1, klebt: 1 } }, // #43: Fächer, Navi, Textmarker, Kaugummi
    { name: "Figuren, Werfer und Kraftpaket", seed: 31, ticks: 4000, spieler: 2, figur: [3, 4] }, // #48: beide Figuren mit eigenen Werten (Wurf, Schlag, Herzen, Tempo), ohne viele Herzen
    { name: "Figuren, Flink und Glückspilz", seed: 32, ticks: 4000, spieler: 2, schule: 1, figur: [2, 5] }, // #48: Tempo, Spurt, Magnet, Erfahrungsfaktor, nur 2 Herzen
    { name: "Nerd", seed: 78, ticks: 4000, spieler: 2, schule: 1, figur: [6, 1] }, // #78: ein Herz, Herz-Erhöhungen werden zu Münzen, Schutz wirkt (Figur 1 daneben)
    { name: "Synergien", seed: 26, ticks: 4000, spieler: 2, schule: 1, herzen: 99, felder: { lenkt: 1, durchschlag: 2, abprall: 2, spur: 1, faecher: 1, klebt: 1, wurfTempo: 0.1 } }, // #44: alle sechs Synergien wirken
    { name: "Synergien im Bossraum", seed: 27, ticks: 3000, spieler: 2, raum: BOSSRAUM, herzen: 99, felder: { lenkt: 1, durchschlag: 3, abprall: 2, spur: 1, faecher: 1, klebt: 1, wurfTempo: 0.15 } },
    { name: "Kiosk", seed: 26, ticks: 3000, spieler: 2, raum: KIOSKRAUM, herzen: 6, felder: { muenzen: 8, herzen: 2 } }, // #45: Waren mit Preis; die Bots haben wenig Münzen und sind verletzt: sie kaufen, bis das Geld nicht mehr reicht (roter Preis)
    { name: "Münzen", seed: 27, ticks: 4000, spieler: 2, schule: 1, herzen: 99, felder: { magnet: 2 } }, // #45: Münzen aus besiegten Gegnern, vom Magneten gezogen
    { name: "Rolle, Etage", seed: 41, ticks: 3000, spieler: 2, herzen: 99, rolle: true }, // #53: Ausweichrolle (Bit 9): Wände, Tische, Gegner
    { name: "Rolle, Netz", seed: 42, ticks: 3000, spieler: 2, raum: BALLRAUM, schule: 1, glockeLeben: 0.35, herzen: 99, rolle: true }, // #53: Rolle durch Geschosse und Netz
    { name: "Werte-Items, Päckchen und Nahwurf", seed: 51, ticks: 3000, spieler: 2, schule: 1, herzen: 99, felder: { trink: 1, nah: 1, rueck: 2 } }, // #55: dreifache Rate bei halbem Schaden, Schaden nach Strecke, Flieger nach hinten (Stufe 2)
    { name: "Werte-Items, Wälzer im Bossraum", seed: 52, ticks: 3000, spieler: 2, raum: BOSSRAUM, herzen: 99, felder: { waelzer: 1, rueck: 1, wurfSchaden: 1.5, schlagSchaden: 1.5, tempo: 0.056 } }, // #55: Dicker Wälzer (größer, langsam) und Streber-Set-Werte gegen den Endgegner
    { name: "Wurfart, Bumerang und Fernlenkung", seed: 51, ticks: 3000, spieler: 2, herzen: 99, felder: { wurfart: "bumerang", fernlenkung: 1 } }, // #56: Bumerang (Umkehr, Rückweg), Richtungstasten lenken die eigenen Flieger
    { name: "Wurfart, Kreisel und Schweben", seed: 52, ticks: 3000, spieler: 2, schule: 1, herzen: 99, felder: { kreisel: 1, schwebe: 1, faecher: 1, lenkt: 1, abprall: 1 } }, // #56: Kreisen um die Figur, Schweben bei gehaltener Taste, Fächer, Navi
    { name: "Wurfart, Aufladewurf", seed: 53, ticks: 3000, spieler: 2, herzen: 99, felder: { aufladen: 1, wurfart: "bumerang", doppelwurf: 3000 } }, // #56: Ladung beim Halten, größerer Flieger beim Loslassen, dazu Bumerang und Doppelwurf
    { name: "Wurfart im Bossraum", seed: 54, ticks: 3000, spieler: 2, raum: BOSSRAUM, herzen: 99, felder: { wurfart: "bumerang", kreisel: 1, fernlenkung: 1, schwebe: 1, aufladen: 1, durchschlag: 1 } }, // #56: alles zugleich gegen den Endgegner
    { name: "Wurfart mit Werte-Items", seed: 55, ticks: 3000, spieler: 2, schule: 1, herzen: 99, felder: { wurfart: "bumerang", aufladen: 1, waelzer: 1, rueck: 1, nah: 1, kreisel: 1 } }, // #55 + #56: Bumerang nach hinten, geladener großer Wälzer-Flieger, Nahwurf auf dem Rückweg
    { name: "Flächen, Wasserbombe", seed: 57, ticks: 3000, spieler: 2, herzen: 99, felder: { wurfart: "wasserbombe", faecher: 1 } }, // #57: Bogen, Flächenschaden am Aufprall (auch gefächert)
    { name: "Flächen, Spritze, Kabelsalat und Klecks", seed: 58, ticks: 3000, spieler: 2, schule: 1, herzen: 99, felder: { wurfart: "wasserspritze", kabel: 1, klecks: 1, faecher: 1 } }, // #57: kurze Spritzer in hoher Rate, Blitz zum nächsten Gegner, Fläche um den Treffer
    { name: "Flächen, Knetmine", seed: 159, ticks: 3000, spieler: 2, herzen: 99, felder: { wurfart: "knetmine", doppelwurf: 3000 } }, // #57: Minen bleiben liegen und lösen bei Annäherung aus (Seed 159 seit den Raumformen #81: im neuen Startraum von Seed 59 knallten nur 2 Minen)
    { name: "Flächen im Bossraum", seed: 60, ticks: 3000, spieler: 2, raum: BOSSRAUM, herzen: 99, felder: { wurfart: "wasserbombe", kreisel: 1, rueck: 1 } }, // #57: Flächenschaden gegen den Endgegner, auch aus dem Kreisel und nach hinten
    { name: "Wirtschaft, Kiosk", seed: 66, ticks: 3000, spieler: 2, raum: KIOSKRAUM, herzen: 6, felder: { muenzen: 12, herzen: 2, muenzPlus: 1, rabatt: 20, sparschwein: 1 } }, // #66: Kioskgutschein (Preise gesenkt), Sparschwein (verliert beim ersten Kauf die Herzen), Klassenkasse
    { name: "Wirtschaft, Etage", seed: 67, ticks: 4000, spieler: 2, schule: 1, herzen: 99, felder: { muenzPlus: 1, glueck: 1, plan: 1 } }, // #66: doppelte Münzen, Glücksfeder (seltene Drops häufiger), Schulplan (nur Anzeige)
    { name: "Serien, Etage", seed: 61, ticks: 4000, spieler: 2, schule: 1, herzen: 8, felder: { sternchen: 1, metronom: 1, siegerpose: 1, fleiss: 1, muenzen: 0 } }, // #64: Sternchenheft, Metronom, Siegerpose, Fleißkärtchen mit Rausch und Treffern
    { name: "Serien im Bossraum", seed: 65, ticks: 3000, spieler: 2, raum: BOSSRAUM, herzen: 99, felder: { sternchen: 1, metronom: 1, siegerpose: 1, fleiss: 1 } }, // #64: Helfer fallen, Glocke lebt
    { name: "Aktiv I, Schleichweg und Extraaufgabe", seed: 51, ticks: 3000, spieler: 2, herzen: 99, aktiv: ["schleichweg", "extraaufgabe"] }, // #59: Sprung auf freie Kachel, Mehrschaden bis Raumende
    { name: "Aktiv I, Trommel und Wundertüte", seed: 52, ticks: 4000, spieler: 2, herzen: 99, aktiv: ["lostrommel", "wundertuete"], felder: { erfahrung: 40 } }, // #59: neue Kartenauswahl beim Level-up, zufälliger Effekt
    { name: "Aktiv I, Gong und Pausenbrot", seed: 53, ticks: 3000, spieler: 2, herzen: 6, aktiv: ["gong", "pausenbrotTeilen"], felder: { herzen: 3 } }, // #59: unverwundbar mit Doppelwurf, Heilung für beide
    { name: "Aktiv I, Energydrink und Wundertüte", seed: 54, ticks: 3000, spieler: 2, herzen: 99, aktiv: ["energydrink", "wundertuete"] }, // #59: Tempo, halbe Abklingzeit, Crash
    { name: "Aktiv I, Bossraum", seed: 55, ticks: 3000, spieler: 2, raum: BOSSRAUM, herzen: 99, aktiv: ["lostrommel", "wundertuete"] }, // #59: Lostrommel gesperrt, Wundertüte nach der Regel des gezogenen Effekts
    { name: "Rollen-Items, Rempeln und Gleiten", seed: 71, ticks: 3000, spieler: 2, schule: 1, herzen: 99, rolle: true, aktiv: ["trillerpfeife", "stoppuhr"], felder: { rempel: 1, gleit: 1, abklingRolle: 120, knappe: 1 } }, // #62: Rempel-Rolle, Gleitsocken (weit, schnell, danach geschützt), Knappe Sache
    { name: "Rollen-Items, Pult und Flurrennen", seed: 72, ticks: 3000, spieler: 2, herzen: 99, rolle: true, aktiv: ["flurrennen"], nachladen: 100, felder: { pult: 1 } }, // #62: Rollen gegen Tische kippt sie, Sprint rempelt Gegner weg
    { name: "Flurrennen im Bossraum", seed: 73, ticks: 3000, spieler: 2, raum: BOSSRAUM, herzen: 99, rolle: true, aktiv: ["flurrennen"], nachladen: 100, felder: { rempel: 1, pult: 1 } }, // #62: der Endgegner nimmt Schaden, aber keinen Rückstoß
    { name: "Knappe Sache im Bossraum", seed: 74, ticks: 3000, spieler: 2, raum: BOSSRAUM, glockeLeben: 0.35, herzen: 99, rolle: true, aktiv: ["klassenfoto"], felder: { knappe: 1 } }, // #62: Rolle durch Geschosse des Endgegners lädt den aktiven Gegenstand
    { name: "Schutz, Notfall und Umschlag", seed: 58, ticks: 3000, spieler: 2, schule: 1, herzen: 99, felder: { notfallMax: 1, umschlag: 1, alarm: 1, parade: 1 }, notfall: true }, // #58: Notfallknopf (Bit 10), Schutzumschlag, Alarmfolie, Lineal-Parade in einer Etage der Schule 2
    { name: "Schutz im Bossraum", seed: 59, ticks: 3000, spieler: 2, raum: BOSSRAUM, herzen: 6, felder: { notfallMax: 1, umschlag: 1, alarm: 1, herzen: 6 } }, // #58: Schutzumschlag und Alarmfolie (löst den Notfallknopf beim Treffer aus) gegen die Muster der Glocke
    { name: "Abwehr, Parade im Bossraum", seed: 61, ticks: 3000, spieler: 2, raum: BOSSRAUM, herzen: 99, felder: { parade: 1, faecher: 1 } }, // #58: der Schlag dreht Geschosse der Glocke um (Abfangflieger und Löschpapier-Flieger entfernt, #80)
    { name: "Koop, vereinte Freischaltungen", seed: 16, ticks: 3000, spieler: 2, raum: KIOSKRAUM, herzen: 99, vereint: [["zirkel", "unbekannt"], ["taschenrechner", "zirkel", "radiergummi"]] }, // #19: Freischaltungen von Host und Gast vereint; die Waren im Kiosk kommen aus dem gemeinsamen Pool (der Radiergummi des Gasts liegt aus; im Kiosk hängt das nur an Seed und Warenliste, nicht an jedem Kampf)
    { name: "Begleiter, Nachbar und Maskottchen", seed: 63, ticks: 3000, spieler: 2, raum: BALLRAUM, schule: 1, glockeLeben: 0.35, herzen: 99, felder: { banknachbar: 1, maskottchen: 2 } }, // #63: folgt mit Verzögerung (Puffer), wirft mit, fängt Geschosse ab
    { name: "Begleiter, Radiergummi-Kreis", seed: 81, ticks: 3000, spieler: 2, schule: 1, herzen: 99, felder: { radierkreis: 1 } }, // #63: kreist (Winkel aus dem Tick), blockt Geschosse, schadet je Umlauf einmal (Seed 81 seit #81 und #82: mit den neuen Räumen traf der Kreis bei Seed 68 nie, bei 81 fünfmal)
    { name: "Begleiter im Bossraum", seed: 65, ticks: 3000, spieler: 2, raum: BOSSRAUM, herzen: 99, felder: { banknachbar: 1, maskottchen: 2, radierkreis: 1 } }, // #63: alle drei gegen den Endgegner (er wird getroffen, seine Geschosse gefangen)
    { name: "Rettung, Etage", seed: 65, ticks: 4000, spieler: 2, schule: 1, herzen: 3, felder: { schutz: 3, notfall: 1, entschuldigung: 1, fluch: 1 } }, // #65: Schutzpunkte (Geschosse weg), Notfall-Pausenbrot, Entschuldigungsschreiben, Nachsitzen-Zettel
    { name: "Rettung, Bossraum", seed: 66, ticks: 3000, spieler: 2, raum: BOSSRAUM, herzen: 2, felder: { schutz: 2, notfall: 1, entschuldigung: 1 } }, // #65: alles wirkt auch im Endgegner-Raum
    { name: "Aktiv IV, Taschengeld und Snack", seed: 71, ticks: 3000, spieler: 2, herzen: 99, aktiv: ["taschengeld", "snackautomat"], nachladen: 100, felder: { muenzen: 30, konfetti: 1 } }, // #69: Münzen kosten, Kern-Zufall am Automaten, Konfetti-Ring
    { name: "Aktiv IV, Fundbüro und Zettelpost", seed: 72, ticks: 3000, spieler: 2, schule: 1, herzen: 99, aktiv: ["fundbuero", "zettelpost"], nachladen: 100 }, // #69: Gegenstände einsammeln, Ladung an den Partner
    { name: "Aktiv IV, Klassensprecher", seed: 73, ticks: 3000, spieler: 2, schule: 1, herzen: 99, aktiv: ["klassensprecher", "klassensprecher"], nachladen: 100 }, // #69: verbündete Gegner
    { name: "Aktiv IV, Bossraum", seed: 74, ticks: 3000, spieler: 2, raum: BOSSRAUM, herzen: 99, aktiv: ["taschengeld", "klassensprecher"], nachladen: 100, felder: { muenzen: 30, konfetti: 1 } }, // #69: Blitz trifft den Endgegner, Klassensprecher nicht
    { name: "Schule 3, Notenblätter", seed: 75, ticks: 3000, spieler: 2, raum: NOTENRAUM, schule: 2, herzen: 99 }, // #75: fliegen in Wellen, werfen Noten im Takt
    { name: "Schule 3, Reagenzgläser", seed: 76, ticks: 3000, spieler: 2, raum: GLASRAUM, schule: 2, herzen: 99 }, // #75: warnen, platzen, Pfützen
    { name: "Schule 3, Bücherstapel", seed: 77, ticks: 3000, spieler: 2, raum: STAPELRAUM, schule: 2, herzen: 99 }, // #75: Schatten, kippen, aufstehen
    { name: "Schule 3, Bibliothek", seed: 78, ticks: 4000, spieler: 2, schule: 2, herzen: 99 }, // #75: erzeugtes Stockwerk der Schule 3 (Bibliothek, oberstes Stockwerk) mit verstärkten Gegnern
    { name: "Schule 3, Chemie", seed: 79, ticks: 4000, spieler: 2, schule: 2, ebene: 1, herzen: 99 },
    { name: "Treppe", seed: 9, ticks: 3000, spieler: 2, raum: TREPPENRAUM, ebene: 1 },
    { name: "Große Räume", seed: 82, ticks: 5000, spieler: 2, stockwerk: GROSSSTOCKWERK, herzen: 99 }, // #82: Raumwechsel in große Räume, Kämpfe, Geschosse und Gegner im ganzen Raum
    { name: "Easy Mode, Etage", seed: 88, ticks: 4000, spieler: 2, schule: 1, modus: "easy" }, // #83: halbe Herzen je Treffer, weniger Gegner, langsamere Geschosse (ohne viele Herzen)
    { name: "Easy Mode, Glocke", seed: 84, ticks: 3000, spieler: 2, raum: BOSSRAUM, modus: "easy", glockeLeben: 0.6 }, // #83: Endgegner mit weniger Leben, langsamere Muster
    { name: "Drei Figuren, Etage", seed: 95, ticks: 4000, spieler: 3, schule: 1, herzen: 99 }, // #95: dreimal so viele Gegner (Drittel-Anteile bei Erfahrung und Drops), je Figur ein Gegenstand
    { name: "Vier Figuren, Etage", seed: 106, ticks: 4000, spieler: 4, schule: 2, ebene: 1, herzen: 99 }, // #95: Obergrenze je Raum, der Rest über Leben
    { name: "Vier Figuren, Schatzraum", seed: 202, ticks: 3000, spieler: 4, stockwerk: SCHATZSTOCKWERK, schule: 1, herzen: 99 }, // #90, #95: vier Podeste, je Figur ein Schatz
    { name: "Vier Figuren, Glocke", seed: 98, ticks: 3000, spieler: 4, raum: BOSSRAUM, herzen: 99, glockeLeben: 0.6 }, // #95: Endgegner mit fünffachem Leben gegen vier Ziele
    { name: "Vier Figuren, Kiosk und Aussteiger", seed: 114, ticks: 4000, spieler: 4, stockwerk: KIOSKSTOCKWERK, schule: 1, herzen: 99, felder: { muenzen: 30, herzen: 20 }, raus: { 1500: 1, 2500: 0 } }, // #98: mehr Ware ab drei Figuren; Figur 2 und später die erste Figur (der Host) steigen aus
    { name: "Boss Rush", seed: 96, ticks: 9000, spieler: 2, herzen: 99, bossRush: 0.03, felder: { wurfSchaden: 3, schlagSchaden: 6 } }, // #96: vom Sieg-Bildschirm durch alle vier Endgegner (mit wenig Leben), Heilung, Belohnung, Pause, Ergebnis
    { name: "Ereignis, Stromausfall", seed: 104, ticks: 2500, spieler: 2, herzen: 99, stockwerk: ereignisStockwerk({ art: "stromausfall" }) }, // #104
    { name: "Ereignis, Feueralarm", seed: 105, ticks: 3500, spieler: 2, herzen: 99, stockwerk: ereignisStockwerk({ art: "feueralarm" }) },
    { name: "Ereignis, Vertretung", seed: 106, ticks: 2500, spieler: 2, herzen: 99, stockwerk: ereignisStockwerk({ art: "vertretung", fach: "naturwissenschaften" }) },
    { name: "Ereignis, Frisch gewischt", seed: 107, ticks: 2500, spieler: 2, herzen: 99, stockwerk: ereignisStockwerk({ art: "gewischt" }) },
    { name: "Ereignis, Hitzefrei", seed: 108, ticks: 2500, spieler: 2, herzen: 99, stockwerk: ereignisStockwerk({ art: "hitzefrei" }) },
    { name: "Eigener Seed", seed: 109, ticks: 4000, spieler: 2, herzen: 99, lauf: { seed: 4711, art: "eigen", name: "4711" } }, // #103
    { name: "Vier Figuren, Boss Rush im Easy Mode", seed: 97, ticks: 6000, spieler: 4, modus: "easy", herzen: 2, bossRush: 0.05, felder: { wurfSchaden: 3, schlagSchaden: 6 }, raus: { 1500: 1 } } // #96: vier Belohnungen, Figur 2 steigt mitten darin aus, wer am Boden liegt, steht nach dem Kampf auf; am Ende Niederlage und Neustart
  ];

  // Ein Bot-Lauf. Eingaben nur aus Zustand und eigenem Zufall. Liefert Code (Hash über den Zustand alle 100 Ticks) und Kennzahlen.
  function lauf(Kern, def) {
    var z = mulberry(def.seed * 7919 + 1);
    var opt = { phase: "spiel" };
    if (def.raum) opt.raum = def.raum;
    if (def.ebene !== undefined) opt.ebene = def.ebene;
    if (def.stockwerk) opt.stockwerk = def.stockwerk;
    if (def.level) opt.level = def.level; // #113
    if (def.schule) opt.schule = def.schule;
    if (def.modus) opt.modus = def.modus; // #83: Easy Mode
    if (def.lauf) opt.lauf = def.lauf; // #103
    if (def.vereint) opt.freigeschaltet = Kern.vereinigt(def.vereint[0], def.vereint[1]);
    if (def.figur && def.figur.indexOf(6) >= 0 && !opt.freigeschaltet) opt.freigeschaltet = ["nerd"]; // #78: der Nerd ist gesperrt, der Lauf schaltet ihn frei
    var eins = Kern.neuesSpiel(def.seed, opt);
    if (def.figur) { opt.figur = def.figur; opt.spielerAnzahl = def.spieler; } else if (def.spieler > 1) opt.spieler = Array.from({ length: def.spieler }, function () { return eins.spieler[0]; });
    var zustand = Kern.neuesSpiel(def.seed, opt);
    if (def.glockeLeben) zustand = Object.assign({}, zustand, { gegner: zustand.gegner.map(function (g) { return Kern.GEGNERTYPEN[g.typ].endgegner ? Object.assign({}, g, { leben: Math.floor(g.leben * def.glockeLeben) }) : g; }) });
    if (def.bossFelder) zustand = Object.assign({}, zustand, { gegner: zustand.gegner.map(function (g) { return Kern.GEGNERTYPEN[g.typ].endgegner ? Object.assign({}, g, def.bossFelder) : g; }) }); // #97: z. B. eine spätere Phase des Funktionators
    if (def.herzen) zustand = Object.assign({}, zustand, { spieler: zustand.spieler.map(function (s) { return Object.assign({}, s, { herzen: def.herzen, herzenMax: def.herzen }); }) });
    if (def.aktiv) zustand = Object.assign({}, zustand, { spieler: zustand.spieler.map(function (s, k) { var t = def.aktiv[k % def.aktiv.length]; return Object.assign({}, s, { aktiv: t, ladung: Kern.AKTIVE[t].ladung }); }) });
    if (def.felder) zustand = Object.assign({}, zustand, { spieler: zustand.spieler.map(function (s) { return Object.assign({}, s, def.felder); }) });
    if (def.bossRush) zustand = Object.assign({}, zustand, { phase: "sieg", sperre: 0 }); // #96: gerade gewonnen; die Bots starten den Boss Rush, jeder Endgegner bekommt den Anteil def.bossRush seiner Leben
    var richtung = [{}, {}, {}, {}], h = 2166136261, raumwechsel = 0, vorher = zustand, geschosse = 0;
    var kenn = { ebenenwechsel: 0, levelup: 0, treffer: 0, spitzer: 0, alarm: 0, ball: 0, netz: 0, freischaltung: 0, elite: 0, geteilt: 0, strahl: 0, rollen: 0, lachen: 0, schulwechsel: 0, rausch: 0, rueckstoss: 0, aktiv: 0, streifen: 0, sieg: 0, vorbei: 0, neustart: 0, durchschlag: 0, magnet: 0, fundstueck: 0, schatz: 0, aufgehoben: 0, markiert: 0, klebt: 0, lenkt: 0, haftet: 0, synergie: 0, muenzen: 0, kauf: 0, blinkt: 0, beute: 0, rolle: 0, bumerang: 0, kreisel: 0, schwebe: 0, lade: 0, fern: 0, sparbruch: 0, doppelt: 0, sprung: 0, extra: 0, trommel: 0, gong: 0, energie: 0, crash: 0, teilen: 0, zonen: 0, brennt: 0, fest: 0, strahlen: 0, gezogen: 0, gefroren: 0, flieht: 0, wirr: 0, versteckt: 0, sprint: 0, rempelt: 0, gekippt: 0, knappt: 0, gleiten: 0 }; // wie oft kam das vor (Ticks bei spitzer und alarm)
    kenn.marke = 0; kenn.attrappe = 0; kenn.schild = 0; kenn.automat = 0; kenn.schwarm = 0; kenn.koeder = 0; // #68
    kenn.knall = 0; kenn.blitz = 0; kenn.klecks = 0; kenn.spritzer = 0; kenn.mine = 0; // #57
    kenn.stern = 0; kenn.metro = 0; kenn.pose = 0; kenn.fleiss = 0; // #64
    kenn.schutzbruch = 0; kenn.notbrot = 0; kenn.rettung = 0; // #65 (notbrot: Notfall-Pausenbrot; kenn.notfall zählt den Notfallknopf aus #58)
    kenn.team = 0; kenn.konfetti = 0; // #69
    kenn.maxGegner = 0; kenn.gesperrt = 0; kenn.anteil = 0; // #90, #95: meiste Gegner zugleich; Ticks mit der Meldung, dass ein Schatz für jemand anderen bleibt; Ticks mit Gegnern, die sich den Anteil eines Gegners teilen
    kenn.raus = 0; kenn.wareDrei = 0; // #98: Ticks mit einer ausgestiegenen Figur; Ticks in einem Kiosk mit mehr als vier Waren
    kenn.halbesHerz = 0; // #83: Ticks, in denen eine Figur ein halbes Herz hat (Easy Mode)
    kenn.noten = 0; kenn.warnen = 0; kenn.pfuetze = 0; kenn.schatten = 0; kenn.kippt = 0; // #75: Noten unterwegs, Reagenzglas warnt, Pfütze liegt (aktiv), Schatten des Stapels, Stapel kippt
    kenn.rueckflieger = 0; kenn.nahflieger = 0; kenn.waelzerflieger = 0; // #55
    kenn.notfall = 0; kenn.umschlag = 0; kenn.alarmfolie = 0; kenn.parade = 0; // #58
    kenn.vereint = zustand.freigeschaltet.length; kenn.vereintImRaum = 0; // #19: Größe der vereinten Liste; Ticks mit einem Gegenstand daraus am Boden
    kenn.puffer = 0; kenn.nachbar = 0; kenn.gefangen = 0; kenn.radiert = 0; // #63
    kenn.gross = 0; kenn.grossFigur = 0; kenn.grossWeit = 0; // #82: Ticks in einem großen Raum; Ticks mit Figur jenseits von x = 20 oder y = 12; Ticks mit Gegner und Geschoss dort
    kenn.fnWarn = 0; kenn.fnLaser = 0; kenn.fnPhase2 = 0; kenn.fnSchutz = 0; // #85: Funktionator (Ticks mit Warnlinie, mit Laser, in Phase 2, unverwundbar)
    kenn.fnTeleport = 0; kenn.fnSprung = 0; kenn.fnKern = 0; kenn.fnHelfer = 0; kenn.fnRing = 0; kenn.fnPaar = 0; kenn.fnKnall = 0; kenn.fnDoppelt = 0; kenn.fnWelle = 0; // #97: Zielort sichtbar, Sprünge, Kern, Plus/Geteilt, Zahlenkreis, zwei Funktionen, Explosion, doppelter Schaden, Flieger auf der Welle
    kenn.rushKaempfe = 0; kenn.rushPause = 0; kenn.rushWahl = 0; kenn.rushFertig = 0; kenn.rushAufstehen = 0; // #96: begonnene Kämpfe, Ticks zwischen den Kämpfen, Ticks der Belohnung, Ergebnis erreicht, nach dem Kampf aufgestanden
    kenn.ereignis = 0; kenn.ereignisGeschafft = 0; kenn.ereignisVerpasst = 0; kenn.rutscht = 0; // #104: Ticks im laufenden Ereignis, geschafft, verpasst, Ticks mit Schwung auf nassem Boden
    kenn.uhrZeiger = 0; kenn.uhrZwei = 0; kenn.uhrGlocke = 0; kenn.uhrSchlag = 0; kenn.uhrRad = 0; kenn.uhrOffen = 0; // #76: Turmuhr (Ticks mit Strahl, mit zwei Zeigern, mit Schatten, mit schlagender Glocke, mit Zahnrad, mit offener Klappe)
    for (var t = 0; t < def.ticks; t++) {
      var ein = [];
      for (var p = 0; p < zustand.spieler.length; p++) {
        if (z() < 0.05) {
          richtung[p] = { oben: z() < 0.3, unten: z() < 0.3, links: z() < 0.3, rechts: z() < 0.3 };
          var f = zustand.spieler[p];
          if (f && !zustand.raum.tuerenZu && z() < 0.7) { // zu einer Tür oder Treppe laufen
            var ks = zustand.raum.kacheln, best = null;
            for (var j = 0; j < ks.length; j++) for (var i = 0; i < ks[j].length; i++) if ("TtX".indexOf(ks[j][i]) >= 0) {
              var d = Math.abs(i + 0.5 - f.x) + Math.abs(j + 0.5 - f.y) + ((i * 7 + j * 13 + (t >> 10)) % 5) * 6;
              if (!best || d < best.d) best = { d: d, i: i, j: j };
            }
            if (best) richtung[p] = { oben: best.j + 0.5 < f.y - 0.1, unten: best.j + 0.5 > f.y + 0.1, links: best.i + 0.5 < f.x - 0.1, rechts: best.i + 0.5 > f.x + 0.1 };
          }
        }
        var g = zustand.gegner[Math.floor(z() * zustand.gegner.length)];
        var ziel = g && z() < 0.8 ? { x: Math.round(g.x * 256) / 256, y: Math.round(g.y * 256) / 256 } : { x: Math.floor(z() * Math.max(20, zustand.raum.breite) * 256) / 256, y: Math.floor(z() * Math.max(12, zustand.raum.hoehe) * 256) / 256 }; // #82: im großen Raum der ganze Raum
        var e = { oben: richtung[p].oben, unten: richtung[p].unten, links: richtung[p].links, rechts: richtung[p].rechts, ziel: ziel, werfen: z() < 0.7, schlagen: z() < 0.2, bestaetigen: z() < 0.02, aktiv: z() < 0.03, rolle: !!def.rolle && (Math.imul(t + 31 * p + def.seed, 2654435761) >>> 24) < 8, notfall: !!def.notfall && (Math.imul(t + 17 * p + def.seed, 2246822519) >>> 24) < 6 }; // #53: nur in den Läufen mit rolle: true, etwa jeder 32. Tick (ohne den Zufallsstrom der Bots zu verschieben)
        if (zustand.phase === "levelup" && z() < 0.2) e.wahl = Math.floor(z() * 3);
        if (def.bossRush && t === 0) e.wahl = Kern.BOSSRUSH.eingabe; // #96
        ein.push(e);
      }
      if (def.raus && def.raus[t] !== undefined) ein[def.raus[t]] = { ausgestiegen: true }; // #98: so kommt der Ausstieg auch online in den Kern
      if (def.selten && t % 150 === 100 && t / 150 < def.selten.length && zustand.phase === "spiel" && zustand.spieler[0].herzen > 0) { // #40: ein seltenes Fundstück unter Figur 0
        zustand = Object.assign({}, zustand, { gegenstaende: zustand.gegenstaende.concat([{ id: zustand.naechsteGegenstandId, typ: def.selten[Math.floor(t / 150)], x: zustand.spieler[0].x, y: zustand.spieler[0].y }]), naechsteGegenstandId: zustand.naechsteGegenstandId + 1 });
      }
      if (def.nachladen && t % def.nachladen === def.nachladen - 1 && zustand.phase === "spiel") zustand = Object.assign({}, zustand, { spieler: zustand.spieler.map(function (s) { return s.aktiv ? Object.assign({}, s, { ladung: Kern.AKTIVE[s.aktiv].ladung }) : s; }) }); // #61: alle so viele Ticks wieder voll geladen
      zustand = Kern.tick(zustand, ein);
      if (zustand.bossRush) { // #96
        var neuerKampf = zustand.bossRush.stufe === "kampf" && zustand.phase === "spiel" && (!vorher.bossRush || vorher.bossRush.nr !== zustand.bossRush.nr);
        if (neuerKampf) { kenn.rushKaempfe++; zustand = Object.assign({}, zustand, { gegner: zustand.gegner.map(function (g) { return Object.assign({}, g, { leben: Math.ceil(g.leben * def.bossRush) }); }) }); }
        if (zustand.bossRush.stufe !== "kampf") { if (zustand.phase === "levelup") kenn.rushWahl++; else kenn.rushPause++; }
        if (zustand.bossRush.fertig && !(vorher.bossRush && vorher.bossRush.fertig)) kenn.rushFertig++;
        if (zustand.bossRush.stufe === "jubel" && vorher.bossRush && vorher.bossRush.stufe === "kampf" && vorher.spieler.some(function (s, k) { return s.herzen <= 0 && zustand.spieler[k].herzen > 0; })) kenn.rushAufstehen++;
      }
      if (zustand.stockwerk.aktuell !== vorher.stockwerk.aktuell) raumwechsel++;
      if (zustand.ebene !== vorher.ebene) kenn.ebenenwechsel++;
      if (zustand.spieler.some(function (s) { return s.raus; })) kenn.raus++;
      if (zustand.gegenstaende.filter(function (g) { return g.preis !== undefined; }).length > 4) kenn.wareDrei++;
      if (zustand.schule > vorher.schule) kenn.schulwechsel++; // nur hinauf (der Neustart setzt zurück)
      if (zustand.phase === "levelup" && vorher.phase !== "levelup") kenn.levelup++;
      if (zustand.phase === "sieg" && vorher.phase !== "sieg") kenn.sieg++;
      if (zustand.phase === "vorbei" && vorher.phase !== "vorbei") kenn.vorbei++;
      if (zustand.phase === "spiel" && (vorher.phase === "vorbei" || vorher.phase === "sieg")) kenn.neustart++;
      if (zustand.neuFreigeschaltet.length > vorher.neuFreigeschaltet.length) kenn.freischaltung++;
      if (vorher.spieler.length === zustand.spieler.length && zustand.spieler.some(function (s, k) { return s.herzen < vorher.spieler[k].herzen; })) kenn.treffer++;
      if (def.vereint && zustand.gegenstaende.some(function (g) { return zustand.freigeschaltet.indexOf(g.typ) >= 0; })) kenn.vereintImRaum++;
      if (zustand.gegner.some(function (g) { return g.typ === "spitzer"; })) kenn.spitzer++;
      if (zustand.gegner.some(function (g) { return g.elite; })) kenn.elite++; // Ticks mit verstärktem Gegner im Raum
      if (zustand.ereignis) {
        if (zustand.ereignis.stufe === "laeuft") kenn.ereignis++;
        else if (zustand.ereignis.seit === 0) kenn[zustand.ereignis.stufe === "geschafft" ? "ereignisGeschafft" : "ereignisVerpasst"]++;
        if (zustand.spieler.some(function (s) { return s.rutschX || s.rutschY; })) kenn.rutscht++;
      }
      if (zustand.gegner.some(function (g) { return g.klein; })) kenn.geteilt++; // Ticks mit kleinen Heften (nach dem Teilen)
      if (zustand.gegner.some(function (g) { return g.typ === "schulglocke" && g.phase !== Object.keys(Kern.GEGNERTYPEN.schulglocke.phasen)[0]; })) kenn.alarm++; // ab der zweiten Phase
      if (zustand.gegner.some(function (g) { return g.typ === "beamer" && g.phase === "strahl"; })) kenn.strahl++;
      if (zustand.gegner.some(function (g) { return g.typ === "basketball" && g.phase === "rollen"; })) kenn.rollen++;
      if (zustand.gegner.some(function (g) { return g.typ === "farbtopf" && g.lachen && g.lachen.length > 0; })) kenn.lachen++;
      if (zustand.geschosse.some(function (g) { return g.muster === "note"; })) kenn.noten++;
      if (zustand.gegner.some(function (g) { return g.typ === "reagenzglas" && g.phase === "warnen"; })) kenn.warnen++;
      if ((zustand.pfuetzen || []).some(function (p) { return p.vor <= 0; })) kenn.pfuetze++;
      if (zustand.gegner.some(function (g) { return g.typ === "buecherstapel" && g.phase === "zielen"; })) kenn.schatten++;
      if (zustand.gegner.some(function (g) { return g.typ === "buecherstapel" && g.phase === "kippen"; })) kenn.kippt++;
      zustand.gegner.forEach(function (g) { // #85: Funktionator
        if (g.typ !== "funktionator") return;
        if (g.angriff && g.angriff.stufe === "warnen") kenn.fnWarn++;
        if (g.angriff && g.angriff.stufe === "laser") kenn.fnLaser++;
        if (g.phase !== Object.keys(Kern.GEGNERTYPEN.funktionator.phasen)[0]) kenn.fnPhase2++;
        if (g.schutz > 0) kenn.fnSchutz++;
        if (g.teleport) kenn.fnTeleport++;
        var alt = vorher.gegner.find(function (h) { return h.id === g.id; });
        if (alt && Math.abs(alt.x - g.x) + Math.abs(alt.y - g.y) > 1) kenn.fnSprung++;
        if (g.ringWinkel !== undefined) kenn.fnRing++;
        if (g.angriff && g.angriff.f2) kenn.fnPaar++;
        if (g.angriff && g.angriff.knall > 0) kenn.fnKnall++;
        if (g.doppelt > 0) kenn.fnDoppelt++;
      });
      if (zustand.gegner.some(function (g) { return g.typ === "leuchtkern"; })) kenn.fnKern++;
      if (zustand.gegner.some(function (g) { return g.typ === "plus" || g.typ === "geteilt"; })) kenn.fnHelfer++;
      if (zustand.geschosse.some(function (g) { return g.welle > 0; })) kenn.fnWelle++;
      zustand.gegner.forEach(function (g) { // #76: Turmuhr
        if (g.typ !== "turmuhr") { if (g.typ === "zahnrad") kenn.uhrRad++; return; }
        var h = (g.angriff && g.angriff.haende) || [];
        if (h.some(function (x) { return x.vor <= 0; })) kenn.uhrZeiger++;
        if (h.length >= 2) kenn.uhrZwei++;
        if ((g.glocken || []).some(function (b) { return b.vor > 0; })) kenn.uhrGlocke++;
        if ((g.glocken || []).some(function (b) { return b.vor <= 0; })) kenn.uhrSchlag++;
        if (g.stufe === "offen") kenn.uhrOffen++;
      });
      if (zustand.geschosse.some(function (g) { return g.muster === "ball"; })) kenn.ball++; // Bälle der Ballmaschine unterwegs (prallen ab)
      if (zustand.geschosse.some(function (g) { return g.getroffen && g.getroffen.length > 0; })) kenn.durchschlag++; // Ticks mit einem Flieger, der schon getroffen hat und weiterfliegt (#39)
      if (zustand.gegenstaende.some(function (g, k) { var v = vorher.gegenstaende.filter(function (a) { return a.id === g.id; })[0]; return v && (v.x !== g.x || v.y !== g.y); })) kenn.magnet++; // Ticks mit einem vom Magneten gezogenen Gegenstand (#39)
      if (zustand.geschosse.some(function (g) { return g.muster === "netz"; })) kenn.netz++; // Reihen des Netzes unterwegs
      if (zustand.spieler.some(function (s) { return s.rausch > 0; })) kenn.rausch++; // Ticks im Power-Rausch (#36)
      if (zustand.gegner.some(function (g) { return g.rueckstoss; })) kenn.rueckstoss++; // Ticks mit zurückgestoßenem Gegner (#38)
      if (zustand.gegner.some(function (g) { return Kern.GEGNERTYPEN[g.typ].sichtweite !== undefined && !(g.aufmerksam > 0) && g.streifZiel !== undefined; })) kenn.streifen++; // Ticks mit umherstreifendem Gegner (#46)
      if (zustand.spieler.some(function (s) { return s.zeigen && s.zeigen.rest === Kern.ZEIGEN_DAUER; })) kenn.aktiv++; // aktive Fähigkeit ausgelöst (#42): Zahl der Ticks mit einer Auslösung
      if (zustand.meldung && zustand.meldung.gross && zustand.meldung.ticksRest === Kern.SELTEN_MELDUNG_DAUER) kenn.fundstueck++; // ein seltenes Fundstück wurde aufgehoben (#40)
      if (zustand.gegenstaende.some(function (g) { return Kern.SCHAETZE[g.typ]; })) kenn.schatz++; // Ticks mit einem Schatz am Boden (#43)
      if (zustand.spieler.some(function (s, k) { return Object.keys(Kern.SCHAETZE).some(function (t) { return (s.gesammelt[t] || 0) > ((vorher.spieler[k] && vorher.spieler[k].gesammelt[t]) || 0); }); })) kenn.aufgehoben++; // ein Schatz aufgehoben (#43)
      if (zustand.gegner.some(function (g) { return g.markiert > 0; })) kenn.markiert++; // Ticks mit markiertem Gegner (Textmarker, #43)
      if (zustand.gegner.some(function (g) { return g.klebt > 0; })) kenn.klebt++; // Ticks mit festgeklebtem Gegner (Kaugummi, #43)
      if (zustand.geschosse.some(function (g) { return g.lenkt; })) kenn.lenkt++; // Ticks mit Navi-Flieger (#43)
      if (zustand.gegner.some(function (g) { return g.haftet > 0; })) kenn.haftet++; // Ticks mit an der Wand festgeklebtem Gegner (Klebewand, #44)
      if (zustand.spieler.some(function (sp, k) { return vorher.spieler[k] && (sp.synergien || []).length > (vorher.spieler[k].synergien || []).length; })) kenn.synergie++; // eine Synergie wurde freigeschaltet (#44)
      if (zustand.spieler.some(function (s, k) { return vorher.spieler[k] && (s.muenzen || 0) > (vorher.spieler[k].muenzen || 0); })) kenn.muenzen++; // eine Münze aufgehoben (#45)
      if (zustand.spieler.some(function (s, k) { return vorher.spieler[k] && (s.muenzen || 0) < (vorher.spieler[k].muenzen || 0); })) kenn.kauf++; // eine Ware gekauft (#45)
      if ((zustand.knalle || []).some(function (k) { return k.art === "knall" && k.rest === Kern.KNALL_DAUER; })) kenn.knall++; // eine Wasserbombe oder Knetmine ist geplatzt (#57)
      if ((zustand.knalle || []).some(function (k) { return k.art === "blitz" && k.rest === Kern.KNALL_DAUER; })) kenn.blitz++; // ein Blitz des Kabelsalats (#57)
      if ((zustand.knalle || []).some(function (k) { return k.art === "klecks" && k.rest === Kern.KNALL_DAUER; })) kenn.klecks++; // Flächenschaden des Klecks-Fliegers (#57)
      if (zustand.geschosse.some(function (g) { return g.frist !== undefined; })) kenn.spritzer++; // Ticks mit einem Spritzer (#57)
      if (zustand.geschosse.some(function (g) { return g.bombe && g.bombe.scharf; })) kenn.mine++; // Ticks mit einer scharfen Knetmine (#57)
      if (zustand.geschosse.some(function (g) { return g.rueck; })) kenn.rueckflieger++; // Ticks mit einem Flieger nach hinten (#55)
      if (zustand.geschosse.some(function (g) { return g.nahX !== undefined; })) kenn.nahflieger++; // Ticks mit Nahwurf-Flieger (#55)
      if (zustand.geschosse.some(function (g) { return g.gross > 1; })) kenn.waelzerflieger++; // Ticks mit großem Flieger des Dicken Wälzers (#55)
      if (zustand.spieler.some(function (s, k) { return s.rolle === 1 && !(vorher.spieler[k] && vorher.spieler[k].rolle > 0); })) kenn.rolle++; // eine Ausweichrolle beginnt (#53)
      if (zustand.geschosse.some(function (g) { return g.bumerang && g.bumerang.rueck; })) kenn.bumerang++; // Ticks mit einem Bumerang auf dem Rückweg (#56)
      if (zustand.geschosse.some(function (g) { return g.kreisel && g.kreisel.rest > 0 && g.v0; })) kenn.kreisel++; // Ticks mit einem kreisenden Flieger (#56)
      if (zustand.geschosse.some(function (g) { return g.schwebe && g.v0 && !(g.kreisel && g.kreisel.rest > 0); })) kenn.schwebe++; // Ticks mit einem schwebenden Flieger (#56)
      if (zustand.spieler.some(function (s) { return s.lade > 0; })) kenn.lade++; // Ticks mit aufgeladenem Wurf (#56)
      if (zustand.geschosse.some(function (g) { return g.fern; })) kenn.fern++; // Ticks mit einem lenkbaren Flieger (#56)
      if (zustand.spieler.some(function (s, k) { return vorher.spieler[k] && vorher.spieler[k].sparschwein > 0 && !(s.sparschwein > 0); })) kenn.sparbruch++; // das Sparschwein ist beim ersten Kauf zerbrochen (#66)
      if (zustand.spieler.some(function (s, k) { return vorher.spieler[k] && s.muenzPlus > 0 && (s.muenzen || 0) - (vorher.spieler[k].muenzen || 0) >= 2; })) kenn.doppelt++; // eine Münze zählte doppelt (Klassenkasse, #66)
      zustand.spieler.forEach(function (s, k) { // #64: Serien-Gegenstände (höchster Zähler, Siegerpose-Schutz ohne Treffer, Bonusmünze des Fleißkärtchens)
        var v = vorher.spieler[k];
        if ((s.sternZ || 0) > kenn.stern) kenn.stern = s.sternZ;
        if ((s.metroZ || 0) > kenn.metro) kenn.metro = s.metroZ;
        if (v && s.siegerpose > 0 && s.herzen >= v.herzen && s.unverwundbar > v.unverwundbar) kenn.pose++;
        if (v && s.fleiss > 0 && (s.muenzen || 0) - (v.muenzen || 0) === Kern.SERIEN.fleiss.muenzen && zustand.gegner.length === 0 && vorher.gegner.length > 0) kenn.fleiss++;
      });
      if (zustand.gegenstaende.some(function (g) { return g.blinkt > 0; })) kenn.blinkt++; // Ticks mit rotem Preis (#45)
      if (zustand.spieler.some(function (s, k) { var v = vorher.spieler[k]; return v && s.zeigen && s.zeigen.rest === Kern.ZEIGEN_DAUER && s.aktiv === "schleichweg" && (s.x !== v.x || s.y !== v.y); })) kenn.sprung++; // Schleichweg gesprungen (#59)
      if (zustand.spieler.some(function (s) { return (s.extra || 0) > 0; })) kenn.extra++; // Ticks mit Mehrschaden der Extraaufgabe (#59)
      if (zustand.spieler.some(function (s, k) { return s.trommel && !(vorher.spieler[k] && vorher.spieler[k].trommel); })) kenn.trommel++; // Lostrommel gedreht (#59)
      if (zustand.spieler.some(function (s) { return (s.doppelwurf || 0) > 0 && s.unverwundbar > 0; })) kenn.gong++; // Ticks mit Gong-Wirkung, auch zufällig durch die Wundertüte (#59)
      if (zustand.spieler.some(function (s) { return (s.energie || 0) > 0; })) kenn.energie++; // Ticks mit Energydrink (#59)
      if (zustand.spieler.some(function (s) { return (s.crash || 0) > 0; })) kenn.crash++; // Ticks im Crash (kein Wurf, #59)
      if (zustand.spieler.some(function (s, k) { var v = vorher.spieler[k]; return v && s.herzen === v.herzen + 1 && s.zeigen && s.zeigen.rest === Kern.ZEIGEN_DAUER; })) kenn.teilen++; // Pausenbrot geteilt (#59)
      if (vorher.gegner.some(function (g) { return Kern.GEGNERTYPEN[g.typ].endgegner; }) && !zustand.gegner.some(function (g) { return Kern.GEGNERTYPEN[g.typ].endgegner; }) && zustand.gegenstaende.some(function (g) { return g.typ !== "muenze" && !vorher.gegenstaende.some(function (a) { return a.id === g.id; }); })) kenn.beute++; // der Endgegner fiel und ließ Beute fallen (#52)
      if (zustand.strahlen && zustand.strahlen.length > 0) kenn.strahlen++; // Ticks mit einem Tintenstrahl (#60)
      if (zustand.gegner.some(function (g) { return g.zug; })) kenn.gezogen++; // Tafelmagnet (#60)
      if (zustand.gegner.some(function (g) { return g.gefroren > 0; })) kenn.gefroren++; // Kühlakku (#60)
      if (zustand.gegner.some(function (g) { return g.flieht > 0; })) kenn.flieht++; // Strafarbeit (#60)
      if (zustand.gegner.some(function (g) { return g.wirr; })) kenn.wirr++; // Versteckspiel (#60)
      if (zustand.spieler.some(function (s) { return s.versteck > 0; })) kenn.versteckt++;
      if (zustand.spieler.some(function (s, k) { var v = vorher.spieler[k]; return v && s.sprint > 0 && !(v.sprint > 0); })) kenn.sprint++; // Flurrennen gestartet (#62)
      if (zustand.spieler.some(function (s, k) { var v = vorher.spieler[k]; return v && (s.rempelt || []).length > (v.rempelt || []).length && (s.rempelt || []).length > 0; })) kenn.rempelt++; // ein Gegner gerempelt (Rolle oder Sprint, #62)
      if (zustand.raum.kacheln.join("").split("q").length > vorher.raum.kacheln.join("").split("q").length) kenn.gekippt++; // ein Pult gekippt (#62)
      if (zustand.spieler.some(function (s, k) { var v = vorher.spieler[k]; return v && s.knappt && !v.knappt && s.rolle > 0 && s.ladung > v.ladung; })) kenn.knappt++; // Knappe Sache hat geladen (#62)
      if (zustand.spieler.some(function (s) { return s.gleit > 0 && s.rolle > 0; })) kenn.gleiten++; // Ticks in einer Gleitsocken-Rolle (#62)
      if (zustand.spieler.some(function (s) { return s.notfallZeigen === Kern.NOTFALL_ZEIGEN; })) kenn.notfall++; // Notfallknopf ausgelöst, von Hand oder durch die Alarmfolie (#58)
      if (zustand.spieler.some(function (s, k) { return vorher.spieler[k] && s.umschlagWeg && !vorher.spieler[k].umschlagWeg; })) kenn.umschlag++; // der Schutzumschlag hat einen Treffer abgefangen (#58)
      if (zustand.spieler.some(function (s, k) { return vorher.spieler[k] && s.alarmWeg && !vorher.spieler[k].alarmWeg; })) kenn.alarmfolie++; // die Alarmfolie hat einen Notfallknopf ausgelöst (#58)
      if (zustand.geschosse.some(function (g) { return g.abgelenkt; })) kenn.parade++; // Ticks mit einem durch die Parade umgedrehten Geschoss (#58)
      if (zustand.spieler.some(function (s, k) { return vorher.spieler[k] && (s.schutz || 0) < (vorher.spieler[k].schutz || 0); })) kenn.schutzbruch++; // ein Schutzpunkt ging verloren (#65)
      if (zustand.spieler.some(function (s, k) { return vorher.spieler[k] && vorher.spieler[k].notfall > 0 && !(s.notfall > 0); })) kenn.notbrot++; // das Notfall-Pausenbrot wirkte (#65)
      if (zustand.spieler.some(function (s, k) { return vorher.spieler[k] && vorher.spieler[k].entschuldigung > 0 && !(s.entschuldigung > 0); })) kenn.rettung++; // das Entschuldigungsschreiben wirkte (#65)
      (zustand.objekte || []).forEach(function (o) { if (!vorher.objekte || !vorher.objekte.some(function (q) { return q.art === o.art && q.figur === o.figur && q.x === o.x && q.y === o.y; })) kenn[o.art]++; }); // #68: ein Raum-Objekt aufgestellt (Zielmarke, Attrappe, Schild, Automat)
      if (zustand.geschosse.some(function (g) { return g.lenkt && g.frist !== undefined && !g.klebt; })) kenn.schwarm++; // Ticks mit Mini-Fliegern des Schwarms (#68)
      if ((zustand.objekte || []).some(function (o) { return o.art === "attrappe"; })) kenn.koeder++; // Ticks mit Attrappe (#68)
      if (zustand.zonen && zustand.zonen.length > 0) kenn.zonen++; // Ticks mit einer Bodenzone (#61)
      if (zustand.gegner.some(function (g) { return g.brennt > 0; })) kenn.brennt++; // Ticks mit brennendem Gegner (Bunsenbrenner, #61)
      if (zustand.gegner.some(function (g) { return g.fest > 0; })) kenn.fest++; // Ticks mit festgehaltenem Gegner (Zirkelfalle, #61)
      if (zustand.spieler.some(function (s) { return (s.puffer || []).length >= 2; })) kenn.puffer++; // Ticks mit Positionspuffer der Begleiter (#63)
      if (zustand.geschosse.some(function (g, k) { return g.von === undefined && zustand.geschosse.some(function (h, m) { return m !== k && h.von === undefined && h.figur === g.figur && h.vx === g.vx && h.vy === g.vy && (h.x !== g.x || h.y !== g.y); }); })) kenn.nachbar++; // Ticks mit zwei gleich gerichteten Fliegern einer Figur: der Banknachbar warf mit (#63)
      if (zustand.spieler.some(function (s, k) { return vorher.spieler[k] && s.maskottchen < vorher.spieler[k].maskottchen; })) kenn.gefangen++; // das Maskottchen fing ein Geschoss (#63)
      if (zustand.gegner.some(function (g) { return g.radiert && vorher.gegner.some(function (a) { return a.id === g.id && !(a.radiert && JSON.stringify(a.radiert) === JSON.stringify(g.radiert)); }); })) kenn.radiert++; // der Radiergummi-Kreis traf einen Gegner (#63)
      if (zustand.gegner.some(function (g) { return g.team > 0; })) kenn.team++; // Ticks mit verbündetem Gegner (Klassensprecher, #69)
      if (zustand.spieler.some(function (s) { return s.konfetti > 0 && s.zeigen && s.zeigen.rest === Kern.ZEIGEN_DAUER; })) kenn.konfetti++; // ein Auslösen mit Konfetti-Ring (#69)
      if (zustand.raum.breite > 20 || zustand.raum.hoehe > 12) { // #82
        kenn.gross++;
        var weit = function (e) { return e.x > 20 || e.y > 12; };
        if (zustand.spieler.some(weit)) kenn.grossFigur++;
        if (zustand.gegner.some(weit) && zustand.geschosse.some(weit)) kenn.grossWeit++;
      }
      if (zustand.spieler.some(function (s) { return s.herzen % 1 !== 0; })) kenn.halbesHerz++; // #83
      if (zustand.gegner.length > kenn.maxGegner) kenn.maxGegner = zustand.gegner.length; // #95
      if (zustand.gegner.some(function (g) { return g.anteil < 1; })) kenn.anteil++;
      if (zustand.meldung && /Schatz für jede/.test(zustand.meldung.text)) kenn.gesperrt++; // #90
      if (zustand.geschosse.length > geschosse) geschosse = zustand.geschosse.length;
      vorher = zustand;
      if (t % 100 === 99) h = fnv(h, JSON.stringify(zustand));
    }
    return { name: def.name, code: hex(h), ticks: def.ticks, raumwechsel: raumwechsel, maxGeschosse: geschosse, kenn: kenn, ende: zustand.phase + ", Ebene " + zustand.ebene + ", " + zustand.spieler.length + " Figur(en)" };
  }

  // Alle Läufe; der Gesamtcode ist der Hash über die Einzelcodes.
  function alle(Kern) {
    var laeufe = LAEUFE.map(function (d) { return lauf(Kern, d); });
    var h = 2166136261;
    laeufe.forEach(function (l) { h = fnv(h, l.name + ":" + l.code + ";"); });
    return { code: hex(h), laeufe: laeufe };
  }
  return { alle: alle, lauf: lauf, LAEUFE: LAEUFE };
})();
if (typeof module !== "undefined") {
  module.exports = Gleichlauf;
  if (require.main === module) {
    var ergebnis = Gleichlauf.alle(require("../js/kern.js"));
    if (process.argv.includes("--ausfuehrlich")) console.log(JSON.stringify(ergebnis, null, 1));
    else console.log(ergebnis.code);
  }
}
