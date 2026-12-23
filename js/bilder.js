// Bilder: lädt die Pixel-Art-Bilder. Das Spiel wartet nie darauf:
// Solange ein Bild fehlt oder nicht lädt, zeichnet `Zeichnen` die einfache Form.
const Bilder = (function () {
  // === Tabelle: Ding -> Dateiname (Pfad innerhalb des Ordners `grafik/` bzw. `grafik/ki-platzhalter/`) ===
  // Zum Austauschen: eigenes Bild mit demselben Pfad in `grafik/` ablegen, z. B. `grafik/kacheln/wand.png`.
  const TABELLE = {
    boden0: "kacheln/parkett-0.png",
    boden1: "kacheln/parkett-1.png",
    boden2: "kacheln/parkett-2.png",
    wand: "kacheln/wand.png",
    tisch: "raum/tisch.png",
    treppe: "raum/treppe.png",
    "tuer-zu": "raum/tuer-zu.png",
    "tuer-auf": "raum/tuer-auf.png",
    "tuer-seite-zu": "raum/tuer-seite-zu.png", "tuer-seite-auf": "raum/tuer-seite-auf.png", // Tür in der linken Wand, rechts gespiegelt (#100)
    "tuer-unten-zu": "raum/tuer-unten-zu.png", "tuer-unten-auf": "raum/tuer-unten-auf.png",
    papierkugel: "kampf/papierkugel.png",
    schlag: "effekt/schlag.png",
    herz: "items/herz.png",
    apfel: "items/apfel.png",
    turnschuh: "items/turnschuh.png",
    stift: "items/stift.png",
    lineal: "items/lineal.png",
    xp: "items/xp.png",
    schild: "items/schild.png",
    doppelwurf: "items/doppelwurf.png",
    "herz-leer": "hud/herz-leer.png",
    vokabelheft: "gegner/vokabelheft.png",
    "vokabelheft-schritt": "gegner/vokabelheft-schritt.png", // zweites Laufbild
    kopierer: "gegner/kopierer.png",
    "kopierer-schuss": "gegner/kopierer-schuss.png", // kurz nach dem Wurf
    kolben: "gegner/kolben.png",
    "kolben-schritt": "gegner/kolben-blase.png", // zweites Laufbild
    spitzer: "gegner/spitzer.png",
    "spitzer-anlauf": "gegner/spitzer-anlauf.png", // zielt
    "spitzer-sturm": "gegner/spitzer-sturm.png", // stürmt
    schulglocke: "boss/schulglocke.png", // Endgegner
    ballmaschine: "boss/ballmaschine.png", // Endgegner von Schule 2
    turmuhr: "boss/turmuhr.png", // Endgegner von Schule 3 (#76); im Kampf gelten die Bilder je Phase und Zeigerstellung (#88, siehe uhrBildName), fehlen sie, zeichnet der Code
    zahnrad: "gegner/zahnrad.png", // Helfer der Turmuhr (#76), bis dahin ein gezeichnetes Zahnrad
    "schulglocke-alarm": "boss/schulglocke-alarm.png", // Endgegner, Phase Lückenringe (ohne Blickrichtung)
    basketball: "gegner/basketball.png", // Schule 2 (#34)
    "basketball-wackeln": "gegner/basketball-wackeln.png", // Vorlauf vor dem Rollen
    "basketball-schritt": "gegner/basketball-schritt.png", // zweites Rollbild
    beamer: "gegner/beamer.png",
    "beamer-anlauf": "gegner/beamer-anlauf.png", // zielt und strahlt
    "beamer-schritt": "gegner/beamer-schritt.png",
    farbtopf: "gegner/farbtopf.png",
    "farbtopf-klecks": "gegner/farbtopf-klecks.png", // kurz beim Fallenlassen einer Lache
    "farbtopf-schritt": "gegner/farbtopf-schritt.png",
    notenblatt: "gegner/notenblatt.png", // Schule 3 (#75)
    reagenzglas: "gegner/reagenzglas.png",
    buecherstapel: "gegner/buecherstapel.png",
    plus: "gegner/plus.png", geteilt: "gegner/geteilt.png", leuchtkern: "gegner/leuchtkern.png", // Helfer und Kern im Mathe-Finale (#97)
    tennisball: "kampf/tennisball.png", // Rückfall der Bälle der Ballmaschine
    papierflieger: "kampf/papierflieger.png", // Geschoss der Gegner
    warnung: "kampf/warnung.png", // "!" beim Anlauf
  };
  // Eigene Bilder der Gegenstände, Fähigkeiten, Fundstücke und Schätze (Pixelgrafiken aus PR #51, als KI-Platzhalter vorerst akzeptiert):
  // Ding (Schlüssel im Kern) -> Datei in items/. Bildname in dieser Tabelle: "ding-<schlüssel>". Fehlt das PNG, zeichnet `Zeichnen` wie vorher
  // (Ersatzbild aus dem Code, sonst das geteilte Bild aus dem Datensatz, sonst die Raute).
  const DING_BILDER = {
    trillerpfeife: "trillerpfeife", overheadprojektor: "overheadprojektor", hausmeisterschluessel: "hausmeisterschluessel", klassenfoto: "klassenfoto", stoppuhr: "stoppuhr", // aktive Gegenstände (#42)
    feueralarm: "feueralarm", hitzefrei: "hitzefrei", pausenklingel: "pausenklingel", notenpolster: "notenpolster", klassenbuch: "klassenbuch", // seltene Fundstücke (#40)
    dreifachlocher: "dreifachlocher", textmarker: "textmarker", kaugummi: "kaugummi", brotdose: "brotdose", navi: "navi", gummischleuder: "gummischleuder", // Schätze (#43)
    schnellwurf: "schnellwurf", scharfwurf: "scharfwurf", kraftschlag: "kraftschlag", ausdauer: "ausdauer", spurt: "spurt", taschenrechner: "taschenrechner", zirkel: "zirkel", // Karten
    gummiband: "gummiband", kreide: "kreide", flummi: "flummi", magnet: "magnet", heftumschlag: "heftumschlag",
    pausenbrot: "pausenbrot", radiergummi: "radiergummi", schulranzen: "schulranzen", // Gegenstände am Boden
  };
  // Dinge, deren Bild so heißt wie sie selbst (#89, Bilder aus PR #86): items/<schlüssel>.png
  ("klassenkasse kioskgutschein gluecksfeder schulplan sparschwein banknachbar klassenmaskottchen sternchenheft metronom siegerpose fleisskaertchen federmaeppchen notfallPausenbrot nachsitzenZettel " +
   "rueckwaertswurf knappeSache konfettiRing alarmfolie linealParade " +
   "schleichweg extraaufgabe lostrommel wundertuete gong pausenbrotTeilen energydrink tintenfleck bunsenbrenner zirkelfalle flurrennen kreidestaub tintenstrahl tafelmagnet kuehlakku strafarbeit versteckspiel " +
   "taschengeld snackautomat fundbuero zettelpost klassensprecher durchsage stinkbombe pappaufsteller aktenordner tischtennis bueroklammerSchwarm zeugnis " +
   "entschuldigung tafelschwamm stundenplan trinkpaeckchen dickerWaelzer streberSet nahwurf bumerang aufladewurf kreiselFlieger fernlenkung schwebeFlieger wasserbombe wasserspritze knetmine kabelsalat " +
   "klecksFlieger radiergummikreis rempelRolle gleitsocken pultKippen notfallknopf schutzumschlag grafikrechner " +
   "rostzirkel schwarzeKreide knochenlineal kalterKaffee schimmelbrot fremdeBrille altesKlassenbuch klammeFinger").split(" ").forEach((ding) => { DING_BILDER[ding] = ding; });
  // Synergien mit eigenem Bild (Meldung und Werte-Übersicht): "syn-<schlüssel>"
  "schlaueKreide echoNavi billard farbfaecher klebewand turboNavi doppelterUmschlag magnetKreis farbenfleck helferFaecher rueckbahn klebepfuetze paradeNavi alarmwelle konfettiFoto wirbelSchwamm sammelschlag eisfarbe blendstrahl".split(" ").forEach((id) => { TABELLE["syn-" + id] = "items/" + id + ".png"; });
  for (const ding in DING_BILDER) TABELLE["ding-" + ding] = "items/" + DING_BILDER[ding] + ".png";
  for (let k = 0; k < 4; k++) TABELLE["muenze-" + k] = "items/muenze-" + k + ".png"; // Münze am Boden (#45), vier Bilder einer Drehung
  TABELLE.podest = "raum/podest.png"; // Podest im Schatzraum (#43)

  // Kampf, Effekte und Anzeigen aus PR #86 (#89)
  const LAUFBILDER = ["buecherstapel", "notenblatt", "reagenzglas", "zahnrad"]; // Gegner mit vier Laufbildern "<gegner>-0..3"
  for (const g of LAUFBILDER) for (let k = 0; k < 4; k++) TABELLE[g + "-" + k] = "gegner/" + g + "-" + k + ".png";
  for (const phase of ["alarm", "netzangriff", "matchball"]) TABELLE["ballmaschine-" + phase] = "boss/ballmaschine-" + phase + ".png"; // Phase ohne Blickrichtung (niemand lebt, Richtungsbild fehlt)
  for (let k = 0; k < 4; k++) TABELLE["linealschwung-" + k] = "kampf/linealschwung-" + k + ".png"; // Schlag: Lineal mit Schweif, zeigt nach rechts
  for (let k = 0; k < 3; k++) TABELLE["treffer-" + k] = "kampf/treffer-" + k + ".png"; // Blitz auf dem getroffenen Gegner
  TABELLE["farblache-0"] = "kampf/farblache-0.png"; // Farbtopf: hier entsteht gleich eine Lache
  TABELLE["farblache-1"] = "kampf/farblache-1.png"; // Lache
  for (let k = 0; k < 5; k++) TABELLE["schockwelle-" + k] = "effekt/schockwelle-" + k + ".png"; // Ring wächst bis zum Bildrand
  for (let k = 0; k < 3; k++) TABELLE["funkeln-" + k] = "effekt/funkeln-" + k + ".png"; // seltene Fundstücke
  TABELLE.krone = "effekt/krone.png"; // verstärkte Gegner
  TABELLE.preisschild = "hud/preisschild.png"; // Ware im Kiosk
  TABELLE["rueckstoss-bereit"] = "hud/rueckstoss-bereit.png";
  TABELLE["hud-rolle"] = "hud/rolle.png"; // Symbolleiste (#115)
  TABELLE.geist = "figuren/geist.png"; // Koop: Figur am Boden
  TABELLE["treppe-gesperrt"] = "raum/treppe-gesperrt.png";
  TABELLE["treppe-leer"] = "raum/treppe-leer.png"; // ohne Pfeil: der Pfeil der freien Treppe blinkt

  // Bilder, die erst laden, wenn Zeichnen sie zum ersten Mal braucht (#89): Name -> Pfad. So bleibt der Start schnell, obwohl es einige hundert sind.
  const NACHLADEN = {};
  const KUGEL_FARBEN = ["blau", "gold", "gruen", "orange", "pink", "rot", "tuerkis", "violett", "weiss"];
  for (const f of KUGEL_FARBEN) {
    NACHLADEN["papierkugel-" + f] = "kampf/papierkugel-" + f + ".png";
    for (let k = 0; k < 8; k++) NACHLADEN["papierkugel-" + f + "-" + k] = "kampf/papierkugel-" + f + "-" + k + ".png"; // acht Drehstellungen
  }
  // PR #91: Türen, Geschosse, Flächen, Effekte und der Funktionator (acht Blickrichtungen; das Grundbild ist die Ansicht von unten)
  for (const n of ["bosstuer-zu", "bosstuer-auf", "bossteppich", "ausgang-zu", "ausgang-auf", "warenplatz", "feuerschale-0", "feuerschale-1", "feuerschale-2", "feuerschale-3"]) NACHLADEN[n] = "raum/" + n + ".png";
  for (const n of ["note", "flamme-0", "flamme-1", "flamme-2", "flamme-3", "tropfen", "abgelenkt", "pfuetze-0", "pfuetze-1", "zone-kleber", "zone-kreide", "zone-zirkel", "zielmarke"]) NACHLADEN[n] = "kampf/" + n + ".png";
  for (const n of ["wasserbombe", "bumerang", "knetmine-0", "knetmine-1"]) NACHLADEN["wurf-" + n] = "kampf/" + n + ".png"; // Mine: 0 liegt, 1 blinkt scharf
  for (const n of ["klecks-0", "klecks-1", "klecks-2", "schutzhuelle", "notfallring"]) NACHLADEN[n] = "effekt/" + n + ".png";
  const UHR_TEILE = ["uhr-klappe", "uhr-ring", "uhr-glocke", "uhr-glocke-0", "uhr-glocke-1", "uhr-glocke-2", "uhr-schlag-0", "uhr-schlag-1", "uhr-schlag-2", 0, 1, 2, 3, 4, 5, 6, 7].map((n) => (typeof n === "number" ? "uhr-stunde-" + n : n)); // Kampf gegen die Turmuhr (#116)
  for (const n of UHR_TEILE) NACHLADEN[n] = "kampf/" + n + ".png";
  const RECHEN_TEILE = ["wahlplatte-0", "wahlplatte-1"].concat([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => "ziffer-" + n), [1, 2, 3, 4, 5, 6].map((n) => "kreiszahl-" + n)); // Kampf gegen den Funktionator (#117)
  for (const n of RECHEN_TEILE) NACHLADEN[n] = "kampf/" + n + ".png";
  // Dark Mode (#113): Untote "untot-<gegner>[-<zustand>]", neue Gegner, Verfall "teil-…", die Schule "schule-…", Geschosse, Porträts, Hintergründe
  const NACHT_TEILE = ["skelett-0", "skelett-1", "lauerer-0", "lauerer-1", "schatten-0", "schatten-1", "schatten-2", "pilz-0", "pilz-1", "portraet-schule", "schule-gesicht", "schule-zaehne-oben", "schule-zaehne-unten", "schule-zunge", "schule-ranke",
    ...["knochen", "echo", "sekunde", "papier"].map((n) => "geschoss-" + n),
    ...["fenster", "fliese-0", "fliese-1", "fliese-2", "lampe", "moos-0", "moos-1", "moos-2", "papier", "pfuetze", "platte", "putz-0", "putz-1", "ranken-0", "ranken-1", "ranken-2", "riss-0", "riss-1", "riss-2", "riss-3", "schutt-0", "schutt-1", "stuhl", "tafel", "web"].map((n) => "teil-" + n)];
  for (const n of NACHT_TEILE) NACHLADEN[n] = "dunkel/" + n + ".png";
  for (const n of ["schulglocke", "ballmaschine", "turmuhr", "funktionator"]) NACHLADEN["portraet-dunkel-" + n] = "dunkel/portraet-" + n + ".png";
  for (const n of ["klasse", "morgen"]) NACHLADEN["nacht-" + n] = "dunkel/" + n + ".png";
  for (const n of ["basketball", "basketball-schritt", "basketball-wackeln", "beamer", "beamer-anlauf", "beamer-schritt", "buecherstapel", "farbtopf", "farbtopf-klecks", "farbtopf-schritt", "geteilt", "kolben", "kolben-blase", "kopierer", "kopierer-schuss", "leuchtkern", "notenblatt", "plus", "reagenzglas",
    "spitzer", "spitzer-anlauf", "spitzer-sturm", "vokabelheft", "vokabelheft-schritt", "zahnrad"].concat(LAUFBILDER.flatMap((g) => [0, 1, 2, 3].map((k) => g + "-" + k)))) NACHLADEN["untot-" + n] = "dunkel/untot-" + n + ".png";
  NACHLADEN["herz-halb"] = "hud/herz-halb.png";
  NACHLADEN["hud-schnuller"] = "hud/schnuller.png";
  for (const r of ["", "-rechts", "-unten-rechts", "-unten", "-unten-links", "-links", "-oben-links", "-oben", "-oben-rechts"]) NACHLADEN["funktionator" + r] = "boss/funktionator" + r + ".png";

  for (const n of ["schulglocke", "ballmaschine", "turmuhr", "funktionator"]) NACHLADEN["portraet-" + n] = "boss/portraet-" + n + ".png"; // Auftritt des Endgegners (#112)
  for (const n of ["klasse", "titel", "sieg"]) NACHLADEN["menue-" + n] = "menue/" + n + ".png"; // Klassenzimmer, Schriftzug, Schule im Abendlicht (#110)
  // Begleiter (#109): laufen mit, vier Richtungen, vier Laufbilder; der Banknachbar hat dazu eine Wurfpose
  for (const r of ["unten", "oben", "links", "rechts"]) {
    for (const k of [0, 1, 2, 3, "wurf"]) NACHLADEN["banknachbar-" + r + "-" + k] = "figuren/banknachbar-" + r + "-" + k + ".png";
    for (const k of [0, 1, 2, 3]) NACHLADEN["maskottchen-" + r + "-" + k] = "figuren/maskottchen-" + r + "-" + k + ".png";
  }

  // Spielfigur (Figurwahl #35, Power-Rausch #36): "spieler-<n>[-power]-<richtung>-<bild>.png", n = 1 bis 7, Richtung oben/unten/links/rechts,
  // Bild 0 bis 3; dazu die Vorschau "spieler-<n>[-power].png"
  for (const nr of [1, 2, 3, 4, 5, 6, 7]) {
    for (const art of ["", "-power"]) {
      TABELLE["spieler-" + nr + art] = "figuren/spieler-" + nr + art + ".png";
      for (const richtung of ["oben", "unten", "links", "rechts"]) {
        for (let k = 0; k < 4; k++) {
          TABELLE["spieler-" + nr + art + "-" + richtung + "-" + k] = "figuren/spieler-" + nr + art + "-" + richtung + "-" + k + ".png";
        }
      }
    }
  }

  // Endgegner mit Blickrichtung (#34): "<boss>[-<phasenzusatz>][-<richtung>]". Je Phase ein Bildsatz mit acht Richtungen (ohne Richtung = unten).
  //   Ballmaschine: aufschlag = ohne Zusatz, ballwechsel = "alarm", netzangriff, matchball.
  //   Schulglocke (Reihenfolge im Sheet "Pausenklingel, Gegenlauf, Lückenringe, Finale"): pausenklingel = ohne Zusatz, gegenlauf, luecken = "alarm", finale.
  const BOSS_ZUSATZ = {
    ballmaschine: { aufschlag: "", ballwechsel: "alarm", netzangriff: "netzangriff", matchball: "matchball" },
    schulglocke: { pausenklingel: "", gegenlauf: "gegenlauf", luecken: "alarm", finale: "finale" },
  };
  const RICHTUNGEN = ["rechts", "unten-rechts", "unten", "unten-links", "links", "oben-links", "oben", "oben-rechts"]; // Winkel 0, 45, ... im Uhrzeigersinn (y zeigt nach unten)
  for (const boss in BOSS_ZUSATZ) {
    for (const phase in BOSS_ZUSATZ[boss]) {
      const zusatz = BOSS_ZUSATZ[boss][phase];
      for (const r of RICHTUNGEN) { // das Bild ohne Richtung ist dasselbe wie "unten" und wird nicht extra geladen
        const name = boss + (zusatz ? "-" + zusatz : "") + (r ? "-" + r : "");
        if (!TABELLE[name]) TABELLE[name] = "boss/" + name + ".png";
      }
    }
  }
  // Turmuhr (#88): "turmuhr-<phase>-<0..7>", acht Zeigerstellungen im Uhrzeigersinn (0 = zwölf Uhr, 2 = drei Uhr, 4 = sechs Uhr).
  const UHR_PHASEN = ["mittag", "doppelzeiger", "mitternacht"], UHR_LAUF = 40; // ohne Strahl rückt der Zeiger alle UHR_LAUF Bilder eine Stellung weiter
  for (const phase of UHR_PHASEN) for (let k = 0; k < 8; k++) TABELLE["turmuhr-" + phase + "-" + k] = "boss/turmuhr-" + phase + "-" + k + ".png";
  // Bildname der Turmuhr: winkel = Richtung des Zeiger-Strahls (0 = rechts, im Uhrzeigersinn) oder null (kein Strahl: der Zeiger läuft langsam, jetzt = Bildzähler).
  function uhrBildName(phase, winkel, jetzt) {
    const k = winkel === null || winkel === undefined ? Math.floor((jetzt || 0) / UHR_LAUF) : Math.round((winkel + Math.PI / 2) / (Math.PI / 4));
    return "turmuhr-" + phase + "-" + (((k % 8) + 8) % 8);
  }
  // Tennisbälle: "tennisball-<phase>-<0..7>", acht Drehstellungen, die Farbe gehört zur Phase der Ballmaschine.
  const BALL_ZUSATZ = { aufschlag: "aufschlag", ballwechsel: "ballwechsel", netzangriff: "netzangriff", matchball: "matchball" };
  for (const z in BALL_ZUSATZ) for (let k = 0; k < 8; k++) TABELLE["tennisball-" + z + "-" + k] = "kampf/tennisball-" + z + "-" + k + ".png";

  // Reine Hilfen (ohne Bilder, in Node testbar):
  // Blickrichtung (eine von acht) für einen Versatz (dx, dy) in Spielkoordinaten; null, wenn der Versatz null ist.
  function richtungVon(dx, dy) {
    if (!dx && !dy) return null;
    const sektor = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
    return RICHTUNGEN[((sektor % 8) + 8) % 8];
  }
  // Blick der Spielfigur (#37): überwiegende Achse zum Zeiger {x, y, zeit} (vier Richtungen); ohne Zeiger, bei null Abstand
  // oder wenn der Zeiger länger als `frist` ms (2000) nicht bewegt wurde, gilt die Laufrichtung. Nur Anzeige, der Kern weiß nichts davon.
  function blickRichtung(figur, zeiger, lauf, jetzt, frist) {
    if (!zeiger || jetzt - zeiger.zeit > (frist === undefined ? 2000 : frist)) return lauf;
    const dx = zeiger.x - figur.x, dy = zeiger.y - figur.y;
    if (!dx && !dy) return lauf;
    return Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? "rechts" : "links") : (dy > 0 ? "unten" : "oben");
  }
  // Bildname eines Endgegners für Phase und Richtung (Richtung darf null sein).
  function bossBildName(boss, phase, richtung) {
    const zusatz = BOSS_ZUSATZ[boss] && BOSS_ZUSATZ[boss][phase];
    if (zusatz === undefined) return boss;
    return boss + (zusatz ? "-" + zusatz : "") + (richtung ? "-" + richtung : "");
  }
  // Die Bildnamen in der Reihenfolge ihrer Vorliebe: Phase mit Richtung, Phase ohne Richtung (= unten), Phase pur, Grundbild.
  function bossKandidaten(boss, phase, richtung) {
    return [bossBildName(boss, phase, richtung), bossBildName(boss, phase, "unten"), bossBildName(boss, phase, null), boss];
  }
  // Der erste Name, den es gibt (vorhanden: Name -> Bild oder null), sonst null: dann zeichnet `Zeichnen` die einfache Form.
  function ersterVorhandener(namen, vorhanden) {
    return namen.find((n) => vorhanden(n)) || null;
  }
  // Tennisball: Bildname je Phase der Ballmaschine und Zeit (Drehung); unbekannte Phase ergibt das einfache Ballbild.
  function ballBildName(phase, tick) {
    if (!BALL_ZUSATZ[phase]) return "tennisball";
    return "tennisball-" + BALL_ZUSATZ[phase] + "-" + ((Math.floor(tick / 3) % 8) + 8) % 8;
  }

  // Laufbild "<gegner>-0..3" nach dem gelaufenen Weg (Kacheln), schritt = Weg je Bild; null, wenn der Gegner keine vier Laufbilder hat (#89).
  function laufBildName(gegner, weg, schritt) {
    return LAUFBILDER.includes(gegner.replace(/^untot-/, "")) ? gegner + "-" + Math.floor(weg / schritt) % 4 : null;
  }
  // Farbe der Papierkugel einer Figur (#89): erst Power-Rausch, dann Synergie, dann die Wirkung des Geschosses, sonst die Farbe der Figur. Ohne Figur weiß.
  // Neben der Ballmaschine immer blau (oder weiß): ihre Tennisbälle sind auch rund, je nach Phase gelbgrün, grün, orange oder pink, und die sind gefährlich.
  const FIGUR_KUGEL = { 1: "blau", 2: "rot", 3: "gold", 4: "orange", 5: "weiss", 6: "gruen", 7: "violett" };
  function kugelFarbe(g, figur, tennis) {
    const farbe = !figur ? "weiss" : figur.rausch > 0 ? "orange" : g.syn && g.syn.length ? "violett" : g.klecks ? "blau" : g.klebt ? "pink" : g.spur ? "gold" : g.lenkt || g.kabel ? "tuerkis"
      : FIGUR_KUGEL[figur.aussehen] || "weiss";
    return tennis && farbe !== "weiss" ? "blau" : farbe;
  }
  function kugelBildName(farbe, tick) { return "papierkugel-" + farbe + "-" + ((Math.floor(tick / 3) % 8) + 8) % 8; }

  // === Umgebung (#71): Varianten für Boden und Wand und Deko je Raumthema. Reine Optik, ohne Einfluss auf das Spiel. ===
  // Alles hier ist ein Datensatz: Zeichnen liest ihn zum Malen, Meldung zum Auflisten der noch fehlenden Bilder (neue Einträge erscheinen automatisch).
  // Pfade stehen unter grafik/ (eigen) bzw. grafik/ki-platzhalter/. Größen in Bildpixeln: Boden und Wand 32×32, Wanddeko 32×32 oder 64×32
  // (zwei Wandkacheln breit), Randdeko 32×32. Fehlt ein Bild, bleibt Boden/Wand wie vorher und die Deko fällt weg.
  const THEMA_NAMEN = { sprachen: "Sprachen", naturwissenschaften: "Naturwissenschaften", mathe: "Mathe", sport: "Sport", kunst: "Kunst", informatik: "Informatik", musik: "Musik", chemie: "Chemie", bibliothek: "Bibliothek", funktionen: "Funktionen" };
  const WANDDEKO = { // Schlüssel -> { name, w (Bildbreite 32 oder 64) }
    tafel: { name: "Tafel", w: 64 }, whiteboard: { name: "Whiteboard", w: 64 }, weltkarte: { name: "Weltkarte", w: 64 },
    "poster-woerter": { name: "Poster mit Vokabeln", w: 32 }, uhr: { name: "Wanduhr", w: 32 }, fenster: { name: "Fenster", w: 32 },
    periodensystem: { name: "Periodensystem", w: 64 }, "poster-zelle": { name: "Poster Zelle", w: 32 }, "formeln-tafel": { name: "Tafel mit Formeln", w: 64 },
    "geodreieck-poster": { name: "Poster Geodreieck", w: 32 }, sprossenwand: { name: "Sprossenwand", w: 64 }, anzeigetafel: { name: "Anzeigetafel", w: 64 },
    wimpel: { name: "Wimpelkette", w: 32 }, gemaelde: { name: "Gemälde", w: 64 }, farbkreis: { name: "Farbkreis", w: 32 }, pinnwand: { name: "Pinnwand", w: 32 },
    bildschirmwand: { name: "Bildschirmwand", w: 64 }, "poster-binaer": { name: "Poster Binärzahlen", w: 32 }, netzwerkplan: { name: "Netzwerkplan", w: 64 },
    notenblatt: { name: "Notenblatt", w: 32 }, instrumentenwand: { name: "Instrumentenwand", w: 64 }, "poster-komponist": { name: "Poster Komponist", w: 32 },
    "poster-molekuel": { name: "Poster Molekül", w: 32 }, sicherheitsschild: { name: "Sicherheitsschild", w: 32 }, "reaktions-tafel": { name: "Tafel mit Reaktionen", w: 64 },
    "tafel-sprachen": { name: "Tafel mit ABC", w: 64, pfad: "tafeln/tafel-sprachen" }, "tafel-mathe": { name: "Tafel mit Satz des Pythagoras", w: 64, pfad: "tafeln/tafel-mathe" },
    "tafel-labor": { name: "Tafel mit Molekül", w: 64, pfad: "tafeln/tafel-labor" },
    buecherwand: { name: "Bücherwand", w: 64 }, leseplakat: { name: "Leseplakat", w: 32 }, "ruhe-schild": { name: "Schild Ruhe bitte", w: 32 },
  };
  const RANDDEKO = { // Schlüssel -> { name } (32×32)
    blumentopf: { name: "Blumentopf" }, muelleimer: { name: "Mülleimer" }, regal: { name: "Regal" }, schrank: { name: "Schrank" }, globus: { name: "Globus" },
    kartenstaender: { name: "Kartenständer" }, laborwagen: { name: "Laborwagen" }, reagenzglasstaender: { name: "Reagenzglasständer" }, modellkoerper: { name: "Modellkörper" },
    ballkorb: { name: "Ballkorb" }, turnbank: { name: "Turnbank" }, spind: { name: "Spind" }, staffelei: { name: "Staffelei" }, farbregal: { name: "Farbregal" },
    serverschrank: { name: "Serverschrank" }, rechnerwagen: { name: "Rechnerwagen" },
    klavier: { name: "Klavier" }, notenstaender: { name: "Notenständer" }, trommel: { name: "Trommel" }, buecherstapel: { name: "Bücherstapel" },
    buecherregal: { name: "Bücherregal" }, lesetisch: { name: "Lesetisch" }, chemikalienschrank: { name: "Chemikalienschrank" }, abzug: { name: "Abzug" },
  };
  const DEKO_JE_THEMA = { // Thema -> { wand: [Schlüssel], rand: [Schlüssel] }
    sprachen: { wand: ["tafel", "tafel-sprachen", "weltkarte", "poster-woerter", "uhr", "fenster"], rand: ["globus", "kartenstaender", "regal", "blumentopf"] },
    naturwissenschaften: { wand: ["whiteboard", "tafel-labor", "periodensystem", "poster-zelle", "uhr", "fenster"], rand: ["laborwagen", "reagenzglasstaender", "muelleimer", "blumentopf"] },
    mathe: { wand: ["tafel", "tafel-mathe", "formeln-tafel", "geodreieck-poster", "uhr", "fenster"], rand: ["schrank", "modellkoerper", "muelleimer", "blumentopf"] },
    sport: { wand: ["sprossenwand", "anzeigetafel", "wimpel", "uhr"], rand: ["ballkorb", "turnbank", "muelleimer", "spind"] },
    kunst: { wand: ["gemaelde", "farbkreis", "pinnwand", "fenster", "uhr"], rand: ["staffelei", "farbregal", "blumentopf", "regal"] },
    informatik: { wand: ["whiteboard", "bildschirmwand", "poster-binaer", "netzwerkplan", "uhr"], rand: ["serverschrank", "rechnerwagen", "muelleimer", "blumentopf"] },
    musik: { wand: ["notenblatt", "instrumentenwand", "poster-komponist", "uhr"], rand: ["klavier", "notenstaender", "trommel", "blumentopf"] },
    chemie: { wand: ["periodensystem", "poster-molekuel", "sicherheitsschild", "tafel-labor", "reaktions-tafel", "fenster"], rand: ["chemikalienschrank", "abzug", "laborwagen", "reagenzglasstaender"] },
    bibliothek: { wand: ["buecherwand", "leseplakat", "ruhe-schild", "fenster", "uhr"], rand: ["buecherregal", "lesetisch", "buecherstapel", "globus"] },
    funktionen: { wand: ["formeln-tafel", "tafel", "geodreieck-poster", "uhr"], rand: ["modellkoerper", "schrank", "globus", "muelleimer"] }, // Mathe-Finale (#97)
  };
  // Je Thema: boden (grafik/kacheln/boden-<thema>-0..3: 0 und 1 häufig, 2 Fleck und 3 Riss selten, zusammen 1 von 15 Kacheln),
  // wand (kacheln/wand-<thema>-0..2: 2 selten, 1 von 15), wanddeko (wanddeko/<name>.png), randdeko (randdeko/<name>.png).
  // gewicht = Anteil an der Ziehung; Einträge: { name, pfad (ohne .png, relativ zu grafik/), gewicht, w, h }.
  // KI-Ersatz (#72): Varianten, für die es noch kein eigenes Bild gibt, nehmen ersatzweise eine schon vorhandene KI-Kachel (Pfad in grafik/ki-platzhalter/, ohne .png),
  // getönt in der Themenfarbe (Schule 2: rosa, rost, violett). Die kräftigen Kacheln (Platine, Labor) sind nur als seltene Variante (-2) eingesetzt: als häufige wirkten sie wie ein Schachbrett.
  const KI_ERSATZ = {
    "kacheln/boden-sport-1": "kacheln/boden-sport", "kacheln/boden-kunst-1": "kacheln/boden-kunst", "kacheln/boden-informatik-2": "kacheln/boden-informatik",
    "kacheln/boden-naturwissenschaften-2": "kacheln/labor", "kacheln/boden-mathe-1": "kacheln/fliesen",
    "kacheln/wand-sport-1": "kacheln/mauer", "kacheln/wand-informatik-1": "kacheln/mauer",
  };
  const mitErsatz = (e) => (KI_ERSATZ[e.pfad] ? { ...e, ersatz: KI_ERSATZ[e.pfad] } : e);
  const UMGEBUNG = {};
  Object.keys(DEKO_JE_THEMA).forEach((t) => {
    const n = THEMA_NAMEN[t];
    UMGEBUNG[t] = {
      boden: [["", 14], ["", 14], [" (Fleck)", 1], [" (Riss)", 1]].map((v, k) => ({ name: "Boden " + n + " " + (k + 1) + v[0], pfad: "kacheln/boden-" + t + "-" + k, gewicht: v[1], w: 32, h: 32 })).map(mitErsatz),
      wand: [["", 9], ["", 5], [" (Fleck)", 1]].map((v, k) => ({ name: "Wand " + n + " " + (k + 1) + v[0], pfad: "kacheln/wand-" + t + "-" + k, gewicht: v[1], w: 32, h: 32 })).map(mitErsatz),
      wanddeko: DEKO_JE_THEMA[t].wand.map((k) => ({ name: WANDDEKO[k].name, pfad: WANDDEKO[k].pfad || "wanddeko/" + k, gewicht: 1, w: WANDDEKO[k].w, h: 32 })),
      randdeko: DEKO_JE_THEMA[t].rand.map((k) => ({ name: RANDDEKO[k].name, pfad: "randdeko/" + k, gewicht: 1, w: 32, h: 32 })),
    };
  });
  // Baby-Deko (#83): nur im Easy Mode, zusätzlich zur Deko des Themas. Gleiche Ordner und Größen wie die übrige Deko (randdeko 32×32, wanddeko 32×32).
  // form: Name der Code-Form in Zeichnen.babyForm, solange das Bild fehlt (die Babysachen sollen auch ohne Bild zu sehen sein, anders als die übrige Deko).
  const babyEintrag = (ordner, form, name) => ({ name: name + " (Easy Mode)", pfad: ordner + "/" + form, gewicht: 1, w: 32, h: 32, form });
  const BABYDEKO = {
    randdeko: [["schnuller", "Schnuller"], ["babyflasche", "Babyflasche"], ["rassel", "Rassel"], ["bauklotz", "Bauklötze"], ["teddy", "Teddy"],
               ["kinderwagen", "Kinderwagen"], ["windelpaket", "Windelpaket"], ["quietscheente", "Quietscheentchen"]].map(([f, n]) => babyEintrag("randdeko", f, n)),
    wanddeko: [["mobile", "Mobile"], ["laetzchen", "Lätzchen am Haken"], ["spieluhr", "Spieluhr"]].map(([f, n]) => babyEintrag("wanddeko", f, n)),
  };
  // Alles, was in die Liste „Mehr Abwechslung“ und in die Einzeldatei gehört: die Themen und die Baby-Deko (als eigener Eintrag "baby").
  const UMGEBUNG_ALLE = { ...UMGEBUNG, baby: { boden: [], wand: [], wanddeko: BABYDEKO.wanddeko, randdeko: BABYDEKO.randdeko } };

  // === Besondere Räume (#89): Bereiche mit eigenem Boden, Wand und Möbeln. Reine Optik wie die Umgebung; Kern und Gegnerauswahl wissen nichts davon. ===
  // wanddeko steht oder hängt in der oberen Wand (dort ist wirklich Wand: niemand läuft hindurch), randdeko steht lose am Rand und blockiert nichts (nur Dinge, die nicht wie ein Tisch aussehen),
  // hindernis ersetzt den Tisch 'o' (blockiert). anzahl: [mindestens, höchstens] Wandteile. pflicht: hängt immer, möglichst nah an der Mitte.
  const deko = (name, pfad, w) => ({ name, pfad, gewicht: 1, w: w || 32, h: 32 });
  const M = {
    uhr: deko("Uhr", "deko/uhr"), fenster: deko("Fenster", "deko/fenster"), pflanze: deko("Pflanze", "deko/pflanze"), regal: deko("Bücherregal", "deko/regal"), spind: deko("Doppelspind", "deko/spind"),
    loescher: deko("Feuerlöscher", "raum/feuerloescher"), brunnen: deko("Wasserspender", "raum/brunnen"), automat: deko("Getränkeautomat", "raum/automat"), kiosk: deko("Kiosk-Theke", "raum/kiosk", 64),
    essen: deko("Tisch mit Essen", "raum/essen"), stuhl: deko("Stuhl", "raum/stuhl"), bank: deko("Sitzbank", "raum/sitzbank"), wegweiser: deko("Wegweiser zum EG", "raum/wegweiser"),
    hilfe: deko("Erste-Hilfe-Kasten", "raum/erste-hilfe"), liege: deko("Liege", "raum/liege"), planetarium: deko("Planetenmodell", "raum/planetarium"), teleskop: deko("Teleskop", "raum/teleskop"),
    werkbank: deko("Werkbank", "raum/werkbank"), kasten: deko("Werkzeugkasten", "raum/werkzeugkasten"), heft: deko("Tisch mit Heft", "raum/tisch-heft"),
  };
  const SPINDE = ["blau", "gelb", "lila", "mint", "rot"].map((f) => deko("Spind " + f, "flur/spind-" + f));
  const FLUR_TUEREN = [1, 2, 3, 4, 5].map((n) => deko("Klassentür " + n, "flur/tuer-" + n)); // geschlossene Türen im Flur
  const GANG = Array.from({ length: 16 }, (_, n) => deko("Leitlinie im Flur " + n, "flur/gang-" + n)); // Bodenkachel mit Linie: Nord 1 + Ost 2 + Süd 4 + West 8
  const TEPPICHE = { start: { ...deko("Teppich rot", "raum/teppich-rubin", 96), h: 48 }, kiosk: { ...deko("Teppich grün", "raum/teppich-petrol", 96), h: 48 }, schatz: { ...deko("Teppich blau", "raum/teppich-nacht", 96), h: 48 } };
  const BEREICHE = {
    flur: { name: "Flur", anzahl: [3, 6], wanddeko: SPINDE.concat([M.uhr, M.loescher, M.brunnen]), randdeko: [M.pflanze], hindernis: [M.bank] },
    mensa: { name: "Mensa", anzahl: [2, 4], pflicht: [M.kiosk, M.automat], wanddeko: [M.fenster, M.uhr, M.essen, M.brunnen, M.stuhl], randdeko: [M.pflanze], hindernis: [M.essen] },
    sternwarte: { name: "Sternwarte", anzahl: [1, 3], pflicht: [M.teleskop], wanddeko: [M.fenster, M.uhr, M.regal, M.planetarium], randdeko: [M.teleskop], hindernis: [M.planetarium] },
    werkstatt: { name: "Werkstatt", anzahl: [2, 4], wanddeko: [M.regal, M.spind, M.loescher, M.uhr, M.fenster, M.stuhl], randdeko: [M.kasten], hindernis: [M.werkbank] },
    sanitaet: { name: "Sanitätsraum", anzahl: [2, 4], pflicht: [M.hilfe], wanddeko: [M.fenster, M.uhr, M.brunnen, M.regal, M.stuhl], randdeko: [M.pflanze], hindernis: [M.liege] },
  };
  for (const b in BEREICHE) {
    const u = BEREICHE[b];
    u.boden = [14, 14, 1, 1].map((g, k) => ({ ...deko("Boden " + u.name + " " + (k + 1), "kacheln/boden-" + b + "-" + k), gewicht: g }));
    u.wand = [9, 5, 1].map((g, k) => ({ ...deko("Wand " + u.name + " " + (k + 1), "kacheln/wand-" + b + "-" + k), gewicht: g }));
  }
  // Bossräume (#111): eigene Wände und Wanddeko, dazu ein großer Boden über den ganzen Raum (boss/raumboden-<typ>, Zeichnen.bossBoden); darunter liegt der Boden des Themas.
  // Der Funktionator behält den Boden des Mathe-Finales, auf dem sein Koordinatensystem steht.
  const W = (name, datei, w) => deko(name, "wanddeko/" + datei, w);
  const BOSSRAEUME = {
    schulglocke: { name: "Aula der Schulglocke", grund: "mathe", anzahl: [3, 4], wanddeko: [W("Glockenreihe", "boss-glocken", 64), W("Stundenplan", "boss-stundenplan"), W("Lautsprecher", "boss-lautsprecher"), M.uhr], randdeko: [M.pflanze] },
    ballmaschine: { name: "Tennishalle der Ballmaschine", grund: "sport", anzahl: [3, 4], wanddeko: [W("Anzeigetafel", "anzeigetafel", 64), W("Gekreuzte Schläger", "boss-schlaeger"), W("Pokale", "boss-pokale", 64), W("Wimpel", "wimpel", 64)], randdeko: [] },
    turmuhr: { name: "Uhrwerk der Turmuhr", grund: "musik", anzahl: [2, 4], wanddeko: [W("Zahnräder", "boss-zahnraeder", 64), W("Pendeluhr", "boss-pendeluhr"), M.uhr], randdeko: [] },
    funktionator: { name: "Rechenzentrum des Funktionators", grund: "funktionen", anzahl: [2, 3], wanddeko: [W("Schirm mit Kurven", "boss-kurven", 64), W("Schaltkasten", "boss-schaltkasten"), W("Formeln", "formeln-tafel", 64)], randdeko: [] },
  };
  for (const b in BOSSRAEUME) {
    const u = BOSSRAEUME[b];
    u.boden = UMGEBUNG[u.grund].boden;
    u.wand = [9, 5, 1].map((g, k) => ({ ...deko("Wand " + u.name + " " + (k + 1), "kacheln/wand-boss-" + b + "-" + k), gewicht: g }));
    BEREICHE["boss-" + b] = Object.assign(u, { hindernis: [M.heft] });
    if (b !== "funktionator") NACHLADEN["raumboden-" + b] = "boss/raumboden-" + b + ".png";
  }
  NACHLADEN.hof = "menue/hof.png"; // Bäume, Bänke … auf dem Schulhof neben den Räumen
  const TITEL = {}; // Name in der Tabelle -> lesbarer Name für die Liste im Spiel
  Object.values(BEREICHE).flatMap((u) => u.boden.concat(u.wand, u.wanddeko, u.randdeko, u.hindernis, u.pflicht || [])).concat(M.wegweiser, M.heft, FLUR_TUEREN, GANG, Object.values(TEPPICHE))
    .forEach((e) => { NACHLADEN["umg:" + e.pfad] = e.pfad + ".png"; TITEL["umg:" + e.pfad] = e.name; });
  const umgebungFuer = (schluessel) => UMGEBUNG[schluessel] || BEREICHE[schluessel];

  // Welcher Bereich ist der aktuelle Raum? null = Fachraum im Thema des Stockwerks (auch der Raum des Endgegners).
  const BEREICH_JE_TYP = { start: "flur", treppe: "flur", kiosk: "mensa", schatz: "sternwarte" };
  function bereichVon(zustand) {
    const st = zustand && zustand.stockwerk, raum = st && st.raeume && st.raeume[st.aktuell];
    if (!raum) return null;
    if (raum.typ === "ausgang" && zustand.raum) { // Bossraum (#111): der Endgegner der Schule bestimmt ihn, auch wenn er schon besiegt ist
      const schule = (typeof Kern !== "undefined" ? Kern : require("./kern.js")).SCHULEN[zustand.schule || 0];
      return schule && BOSSRAEUME[schule.endgegner] ? "boss-" + schule.endgegner : null;
    }
    if (raum.typ !== "normal" && raum.typ !== "gegenstand") return BEREICH_JE_TYP[raum.typ] || null;
    return ["werkstatt", "sanitaet"][raumKennung(zustand) % 7] || null; // zwei von sieben Raumkennungen
  }
  // Teile, die in der oberen Wand hängen müssen: [{ eintrag, ziel (Spalte), links (nur links davon) }]
  function pflichtDeko(bereich, zustand) {
    const kacheln = zustand.raum.kacheln, st = zustand.stockwerk;
    const liste = ((BEREICHE[bereich] || {}).pflicht || []).map((eintrag) => ({ eintrag, ziel: kacheln[0].length / 2 - eintrag.w / 64 }));
    const treppe = st.raeume[st.aktuell].typ === "treppe" && zustand.ebene === 1 ? kacheln.find((z) => z.includes("t")) : null; // auf dem Wegweiser steht "EG": nur im 1. OG richtig
    if (treppe) liste.push({ eintrag: M.wegweiser, ziel: treppe.indexOf("t") - 2, links: true });
    return liste;
  }
  // Bild für einen Tisch 'o' (blockiert): Möbel des Bereichs; im Fachraum an jedem vierten Tisch ein Heft; null = der einfache Tisch.
  function hindernisBild(bereich, raumId, i, j) {
    const h = hash(raumId, 9, i, j);
    if (!BEREICHE[bereich]) return h % 4 === 0 ? M.heft.pfad : null;
    return BEREICHE[bereich].hindernis[h % BEREICHE[bereich].hindernis.length].pfad;
  }
  // Leitlinie im Flur: verbindet jede Tür auf dem kürzesten Weg mit der Treppe (sonst dem Start, sonst der Mitte). { "i,j": 1 bis 15 } (Nummer des Bildes gang-<n>).
  function gangPlan(kacheln) {
    const plan = {}, tueren = [], zeichen = (i, j) => (kacheln[j] && kacheln[j][i]) || "#";
    let ziel = null;
    for (const art of ["t", "S"]) kacheln.forEach((z, j) => { if (!ziel && z.includes(art)) ziel = { i: z.indexOf(art), j }; });
    kacheln.forEach((z, j) => [...z].forEach((c, i) => { if (c === "T" || c === "X") tueren.push({ i, j }); }));
    if (!ziel) { // Start ohne Zeichen: die freie Kachel, die der Mitte am nächsten liegt
      const mi = kacheln[0].length / 2, mj = kacheln.length / 2;
      let best = Infinity;
      kacheln.forEach((z, j) => [...z].forEach((c, i) => { const d = Math.abs(i + 0.5 - mi) + Math.abs(j + 0.5 - mj); if (c === "." && d < best) { best = d; ziel = { i, j }; } }));
      if (!ziel) return plan;
    }
    const RICHTUNG = [[1, 0, -1, 4], [2, 1, 0, 8], [4, 0, 1, 1], [8, -1, 0, 2]]; // Ausgang, di, dj, Ausgang der Nachbarkachel
    const weite = { [ziel.i + "," + ziel.j]: 0 }; // Breitensuche ab dem Ziel: Schritte bis dorthin
    for (const reihe = [ziel]; reihe.length;) {
      const k = reihe.shift();
      if ("TX".includes(zeichen(k.i, k.j))) continue; // Türen sind Enden, kein Weg
      for (const [, di, dj] of RICHTUNG) {
        const i = k.i + di, j = k.j + dj, s = i + "," + j;
        if (s in weite || "#oq".includes(zeichen(i, j))) continue;
        weite[s] = weite[k.i + "," + k.j] + 1;
        reihe.push({ i, j });
      }
    }
    const linie = (i, j, bit) => { if (!"TXt".includes(zeichen(i, j))) plan[i + "," + j] = (plan[i + "," + j] || 0) | bit; };
    for (const t of tueren) { // von der Tür zum Ziel: lieber auf einer Linie, die schon da ist, sonst geradeaus
      let k = t, zuletzt = null;
      while (weite[k.i + "," + k.j] > 0) {
        const moeglich = RICHTUNG.filter(([, di, dj]) => weite[(k.i + di) + "," + (k.j + dj)] === weite[k.i + "," + k.j] - 1);
        const r = moeglich.find(([, di, dj]) => plan[(k.i + di) + "," + (k.j + dj)]) || moeglich.find((q) => q === zuletzt) || moeglich[0];
        linie(k.i, k.j, r[0]);
        k = { i: k.i + r[1], j: k.j + r[2] };
        linie(k.i, k.j, r[3]);
        zuletzt = r;
      }
    }
    return plan;
  }
  // Teppiche (3 × 2 Kacheln) im Start (unter der Figur), im Kiosk (unter den Waren) und im Schatzraum (unter jedem Podest, im Koop sind es mehrere, #90):
  // [{ pfad, x, y }] in Kacheln. Hat einer keinen Platz, liegt keiner (sonst sähe ein Podest anders aus als die übrigen).
  function teppichPlan(typ, kacheln) {
    const art = { start: "S", kiosk: "W", schatz: "P" }[typ];
    const j = art ? kacheln.findIndex((z) => z.includes(art)) : -1;
    if (j < 0) return [];
    const orte = typ === "schatz" ? kacheln.flatMap((z, b) => [...z].flatMap((c, a) => (c === art ? [{ i: a, j: b }] : [])))
      : [{ i: Math.floor((kacheln[j].indexOf(art) + kacheln[j].lastIndexOf(art)) / 2), j }];
    const frei = (o) => {
      for (let b = o.j - 1; b <= o.j + 1; b++) for (let a = o.i - 1; a <= o.i + 1; a++) if ("#oTXt".includes((kacheln[b] && kacheln[b][a]) || "#")) return false;
      return true;
    };
    return !orte.every(frei) ? [] : orte.map((o) => ({ pfad: TEPPICHE[typ].pfad, x: o.i - 1, y: o.j - 0.5 }));
  }

  // Alle Einträge ohne Doppelte (nach Pfad), in der Reihenfolge Randdeko, Wanddeko, Boden, Wand (die geteilte Deko zuerst: ein Bild gilt für mehrere Themen).
  function umgebungEintraege(umgebung) {
    const aus = [], da = {};
    ["randdeko", "wanddeko", "boden", "wand"].forEach((art) => Object.keys(umgebung || {}).forEach((t) => (umgebung[t][art] || []).forEach((e) => {
      if (!da[e.pfad]) { da[e.pfad] = true; aus.push({ name: e.name, pfad: e.pfad + ".png", w: e.w, h: e.h, art, ersatz: e.ersatz ? e.ersatz + ".png" : undefined }); }
    })));
    return aus;
  }

  // Ganzzahl-Hash aus kleinen Zahlen (kein Zufall, kein Zustand): gleiche Eingabe, gleiches Ergebnis, auf allen Rechnern.
  function hash() {
    let h = 0x9e3779b9;
    for (let k = 0; k < arguments.length; k++) {
      h = Math.imul(h ^ (arguments[k] | 0), 0x85ebca6b);
      h ^= h >>> 13;
      h = Math.imul(h, 0xc2b2ae35);
      h ^= h >>> 16;
    }
    return h >>> 0;
  }
  // Kennung eines Raums aus dem Zustand (Schule, Ebene, Raumnummer); im Koop auf beiden Rechnern gleich.
  function raumKennung(zustand) {
    const st = zustand && zustand.stockwerk;
    return hash(zustand && zustand.schule, zustand && zustand.ebene, st && st.aktuell);
  }
  // Ein Eintrag der Liste nach Gewicht; h ist ein Hashwert.
  function waehleGewichtet(liste, h) {
    let summe = 0;
    liste.forEach((e) => { summe += e.gewicht; });
    let r = h % summe;
    for (const e of liste) { if (r < e.gewicht) return e; r -= e.gewicht; }
    return liste[0];
  }
  // Variante für Boden- bzw. Wandkachel (i, j) im Raum; art "boden" oder "wand". Null, wenn das Thema keine Varianten hat.
  function variante(thema, art, raumId, i, j) {
    const u = umgebungFuer(thema);
    return u ? waehleGewichtet(u[art], hash(raumId, art === "boden" ? 1 : 2, i, j)) : null;
  }
  // Wandteile an der oberen Wand: [{ i, eintrag }], 0 bis 3. Nur dort, wo die ganze Breite aus Wand besteht (nie über Türen) und darunter Boden liegt.
  // pflicht (#89, wahlfrei): Teile, die zuerst einen Platz bekommen, möglichst nah an ihrer Zielspalte (siehe pflichtDeko).
  function wandDekoPlan(thema, raumId, kacheln, pflicht) {
    const u = umgebungFuer(thema);
    if (!u || !kacheln || kacheln.length < 2) return [];
    const oben = kacheln[0], unten = kacheln[1];
    const anzahl = u.anzahl ? u.anzahl[0] + hash(raumId, 3) % (u.anzahl[1] - u.anzahl[0] + 1) : hash(raumId, 3) % 4;
    const plan = [], belegt = {}, fest = pflicht || [];
    for (let n = 0; n < fest.length + anzahl; n++) {
      const k = n - fest.length, muss = fest[n];
      const frei = u.wanddeko.filter((e) => !plan.some((p) => p.eintrag === e));
      if (!muss && !frei.length) break;
      const e = muss ? muss.eintrag : frei[hash(raumId, 4, k) % frei.length];
      const breite = e.w / 32;
      const orte = [];
      for (let i = 1; i + breite <= oben.length - 1; i++) {
        let ok = true;
        for (let d = -1; d <= breite; d++) { if (belegt[i + d]) ok = false; }
        for (let d = 0; d < breite && ok; d++) if (oben[i + d] !== "#" || unten[i + d] !== ".") ok = false;
        if (ok) orte.push(i);
      }
      const passend = muss && muss.links ? orte.filter((i) => i <= muss.ziel) : orte;
      if (!passend.length) continue;
      const i = muss ? passend.reduce((a, b) => (Math.abs(b - muss.ziel) < Math.abs(a - muss.ziel) ? b : a)) : passend[hash(raumId, 5, k) % passend.length];
      for (let d = 0; d < breite; d++) belegt[i + d] = true;
      plan.push({ i, eintrag: e });
    }
    return plan;
  }
  // Deko am Rand: [{ i, j, eintrag }], 0 bis 3, auf freiem Boden ('.') an einer Wand, nie neben Gegnern, Gegenständen, Tischen und Start (alle acht Nachbarfelder
  // nur Boden oder Wand) und nie nah an Türen, Ausgang und Treppe (zwei Felder Abstand). Je zwei Teile mindestens drei Felder auseinander.
  const GANG_MIN = 4; // Randdeko nur, wo waagrecht und senkrecht mindestens so viele Kacheln ohne Wand am Stück liegen (#81)
  function randDekoPlan(thema, raumId, kacheln) {
    const u = umgebungFuer(thema);
    if (!u || !kacheln) return [];
    const orte = randOrte(kacheln);
    const anzahl = hash(raumId, 6) % 4;
    const plan = [];
    for (let k = 0; k < anzahl; k++) {
      const frei = u.randdeko.filter((e) => !plan.some((p) => p.eintrag === e));
      const nah = orte.filter((o) => plan.every((p) => Math.max(Math.abs(p.i - o.i), Math.abs(p.j - o.j)) >= 3));
      if (!frei.length || !nah.length) break;
      const o = nah[hash(raumId, 7, k) % nah.length];
      plan.push({ i: o.i, j: o.j, eintrag: frei[hash(raumId, 8, k) % frei.length] });
    }
    return plan;
  }
  // Felder für Randdeko (siehe randDekoPlan): freier Boden an einer Wand mit freien Nachbarn, Abstand zu Türen, Ausgang, Treppe und Start.
  function randOrte(kacheln) {
    const zeichen = (i, j) => (kacheln[j] && kacheln[j][i]) || "#";
    // Kacheln ohne Wand am Stück durch (i, j), waagrecht und senkrecht; die kleinere Zahl (Tische zählen nicht als Wand, alte Räume bleiben also, wie sie waren)
    const gangBreite = (i, j) => {
      let w = 1, s = 1;
      for (let a = i - 1; zeichen(a, j) !== "#"; a--) w++;
      for (let a = i + 1; zeichen(a, j) !== "#"; a++) w++;
      for (let b = j - 1; zeichen(i, b) !== "#"; b--) s++;
      for (let b = j + 1; zeichen(i, b) !== "#"; b++) s++;
      return Math.min(w, s);
    };
    const orte = [];
    for (let j = 1; j < kacheln.length - 1; j++) {
      for (let i = 1; i < kacheln[j].length - 1; i++) {
        if (zeichen(i, j) !== ".") continue;
        let ok = false;
        for (let dj = -2; dj <= 2 && ok !== null; dj++) {
          for (let di = -2; di <= 2; di++) {
            const z = zeichen(i + di, j + dj);
            const nah = Math.abs(di) <= 1 && Math.abs(dj) <= 1;
            if (nah && z !== "." && z !== "#") { ok = null; break; }
            if (!nah && "TXtS".includes(z)) { ok = null; break; }
          }
        }
        if (ok === null) continue;
        if (gangBreite(i, j) < GANG_MIN) continue; // #81: nie in schmalen Gängen der Raumformen (sähe zugestellt aus)
        if (zeichen(i - 1, j) === "#" || zeichen(i + 1, j) === "#" || zeichen(i, j - 1) === "#" || zeichen(i, j + 1) === "#") orte.push({ i, j });
      }
    }
    return orte;
  }
  // Baby-Deko (#83, nur Easy Mode): { rand: [{ i, j, eintrag }], wand: [{ i, eintrag }] }, fest aus Raum und Kacheln wie die übrige Deko.
  // rand: 2 bis 4 Babysachen auf Randfeldern (wie randDekoPlan), mindestens zwei Felder von jeder anderen Deko entfernt (normale Randdeko: rand);
  // wand: 1 oder 2 Wandteile an der oberen Wand, nie über Türen und nie über oder direkt neben der normalen Wanddeko (wand).
  // Nie in den linken Ecken (i < BABY_FREI_LINKS, oben und unten je vier Reihen): dort liegen Herzen, Ort und Münzen, im Koop auch die der Mitspieler (#92) darüber.
  // Im Raum des Funktionators ('F', Mathe-Finale #97) bleibt die obere Hälfte frei: dort laufen Boss und Gleichungs-Blase unter dem Lebensbalken (keine Wandteile,
  // keine Babysachen bis zur Reihe BABY_FREI_OBEN).
  const BABY_FREI_LINKS = 5, BABY_FREI_OBEN = 5;
  function babyDekoPlan(raumId, kacheln, rand, wand) {
    if (!kacheln || kacheln.length < 2) return { rand: [], wand: [] };
    const andere = (rand || []).slice(), plan = { rand: [], wand: [] };
    const funktionator = kacheln.some((z) => z.includes("F"));
    const orte = randOrte(kacheln).filter((o) => !(o.i < BABY_FREI_LINKS && (o.j <= 4 || o.j >= kacheln.length - 5)) && !(funktionator && o.j <= BABY_FREI_OBEN));
    const anzahl = 2 + hash(raumId, 9) % 3;
    for (let k = 0; k < anzahl; k++) {
      const frei = BABYDEKO.randdeko.filter((e) => !plan.rand.some((p) => p.eintrag === e));
      const nah = orte.filter((o) => andere.concat(plan.rand).every((p) => Math.max(Math.abs(p.i - o.i), Math.abs(p.j - o.j)) >= 2));
      if (!frei.length || !nah.length) break;
      const o = nah[hash(raumId, 10, k) % nah.length];
      plan.rand.push({ i: o.i, j: o.j, eintrag: frei[hash(raumId, 11, k) % frei.length] });
    }
    const oben = kacheln[0], unten = kacheln[1], belegt = {};
    (wand || []).forEach((p) => { for (let d = 0; d < p.eintrag.w / 32; d++) belegt[p.i + d] = true; });
    const wandAnzahl = funktionator ? 0 : 1 + hash(raumId, 12) % 2;
    for (let k = 0; k < wandAnzahl; k++) {
      const frei = BABYDEKO.wanddeko.filter((e) => !plan.wand.some((p) => p.eintrag === e));
      const stellen = [];
      for (let i = BABY_FREI_LINKS; i < oben.length - 1; i++) if (!belegt[i - 1] && !belegt[i] && !belegt[i + 1] && oben[i] === "#" && unten[i] === ".") stellen.push(i);
      if (!frei.length || !stellen.length) break;
      const i = stellen[hash(raumId, 13, k) % stellen.length];
      belegt[i] = true;
      plan.wand.push({ i, eintrag: frei[hash(raumId, 14, k) % frei.length] });
    }
    return plan;
  }

  // === Filme (Animationen): Bildstreifen aus js/filme.js, "film:<name>" lädt den Streifen, "film:<name>#<k>" ist das k-te Bild daraus.
  //     Solange ein Streifen fehlt, bleibt das Standbild. Ein selbst gezeichnetes Standbild (grafik/…) hat Vorrang: dann läuft kein Film darüber. ===
  const FILMDATEN = { ...(typeof FILME !== "undefined" ? FILME : typeof require !== "undefined" ? require("./filme.js") : {}) };
  for (const n of ["vokabelheft", "kolben", "spitzer", "basketball", "beamer"]) if (FILMDATEN[n]) FILMDATEN["untot-" + n] = FILMDATEN[n]; // Untote (#113) bewegen sich wie ihre Vorbilder
  for (const n in FILMDATEN) { NACHLADEN["film:" + n] = "film/" + n + ".png"; TITEL["film:" + n] = "Animation " + n; }
  // Nummer des Bildes nach ms Millisekunden (läuft im Kreis)
  function filmNummer(name, ms) {
    const f = FILMDATEN[name];
    if (!f) return 0;
    if (!Array.isArray(f.ms)) return ((Math.floor(ms / f.ms) % f.n) + f.n) % f.n;
    const dauer = f.ms.reduce((a, c) => a + c, 0);
    let r = ((ms % dauer) + dauer) % dauer, k = 0;
    while (k < f.n - 1 && r >= f.ms[k]) r -= f.ms[k++];
    return k;
  }
  // Nummer des Bildes in einem Film, der einmal durchläuft (anteil 0 bis 1)
  const filmAnteil = (name, anteil) => Math.max(0, Math.min(FILMDATEN[name].n - 1, Math.floor(anteil * FILMDATEN[name].n)));
  // Bildname für `holen`, oder null (kein Film, noch nicht geladen, oder das Standbild `grund` ist selbst gezeichnet)
  function filmBild(name, nummer, grund) {
    if (!FILMDATEN[name]) return null;
    if (!geladen["film:" + name]) { nachladen("film:" + name); return null; }
    if (grund && quelle[grund] === "eigen" && quelle["film:" + name] !== "eigen") return null;
    return holenFilm("film:" + name + "#" + nummer) ? "film:" + name + "#" + nummer : null;
  }
  const filmName = (name, ms, grund) => filmBild(name, filmNummer(name, ms), grund);
  // Zusammengesetzte Bilder (Ausschnitte der Streifen, Boss aus mehreren Teilen): jedes einmal bauen, die ältesten fallen weg.
  const GEBAUT_MAX = 700, gebaut = new Map();
  function bauen(name, zeichnen, breite, hoehe, mehr) {
    if (gebaut.has(name)) return gebaut.get(name);
    if (typeof document === "undefined" || !document.createElement) return null;
    const b = document.createElement("canvas");
    b.width = breite; b.height = hoehe;
    const k = b.getContext && b.getContext("2d");
    if (!k) return null;
    k.imageSmoothingEnabled = false;
    zeichnen(k);
    gebaut.set(name, Object.assign(b, mehr));
    if (gebaut.size > GEBAUT_MAX) gebaut.delete(gebaut.keys().next().value);
    return b;
  }
  function holenFilm(voll) {
    const da = gebaut.get(voll);
    if (da) return da;
    const [film, k] = voll.split("#"), f = FILMDATEN[film.slice(5)], streifen = geladen[film];
    if (!f || !streifen || k === undefined) return null;
    const spalten = f.gross || f.n; // Bodenmuster: gross × gross Kacheln statt einer Reihe
    return bauen(voll, (c) => c.drawImage(streifen, (k % spalten) * f.b, Math.floor(k / spalten) * f.h, f.b, f.h, 0, 0, f.b, f.h), f.b, f.h, { rand: f.rand || 0, unten: f.unten || 0 });
  }
  // Welche Umgebungsbilder einen Film haben: Pfad (ohne .png) -> Filmname
  const UMGEBUNG_FILM = {};
  "blumentopf globus serverschrank rechnerwagen laborwagen".split(" ").forEach((n) => { UMGEBUNG_FILM["randdeko/" + n] = n; });
  "uhr fenster wimpel bildschirmwand anzeigetafel".split(" ").forEach((n) => { UMGEBUNG_FILM["wanddeko/" + n] = n; });
  "tafel-mathe tafel-labor tafel-sprachen".split(" ").forEach((n) => { UMGEBUNG_FILM["tafeln/" + n] = n; });
  "spind-rot spind-gelb tuer-1 tuer-4".split(" ").forEach((n) => { UMGEBUNG_FILM["flur/" + n] = n; });
  "automat planetarium".split(" ").forEach((n) => { UMGEBUNG_FILM["raum/" + n] = n; });
  // Bodenkachel (i, j) aus dem großen Muster eines Themas (js/filme.js: boden-<thema>), oder null
  function bodenMuster(thema, pfad, i, j) {
    if (BEREICHE[thema] && BEREICHE[thema].grund) thema = BEREICHE[thema].grund;
    const f = FILMDATEN["boden-" + thema];
    return f ? filmBild("boden-" + thema, (((j % f.gross) + f.gross) % f.gross) * f.gross + (((i % f.gross) + f.gross) % f.gross), "umg:" + pfad) : null;
  }

  const ORDNER_EIGEN = "grafik/";               // selbst gezeichnet: hat Vorrang
  const ORDNER_PLATZHALTER = "grafik/ki-platzhalter/"; // KI-Platzhalter

  const geladen = {}; // Name -> fertig geladenes Bild
  const gewaehlt = {}; // Name -> Pfad, der tatsächlich geladen wurde (#72)
  const quelle = {}; // Name -> "eigen" | "ki" | "fehlt", erst gesetzt, wenn entschieden (nur zum Lesen für den Meldekasten, #54)

  // Erst das eigene Bild versuchen, dann den Platzhalter, sonst bleibt es leer.
  function lade(name, versuche) {
    if (versuche.length === 0) { quelle[name] = "fehlt"; return; }
    const bild = new Image();
    bild.onload = function () { geladen[name] = bild; gewaehlt[name] = versuche[0]; quelle[name] = versuche[0].indexOf(ORDNER_PLATZHALTER) === 0 ? "ki" : "eigen"; };
    bild.onerror = function () { lade(name, versuche.slice(1)); };
    bild.src = (typeof window !== "undefined" && window.EINGEBETTET && window.EINGEBETTET[versuche[0]]) || versuche[0]; // Einzeldatei: Bild als data:-Adresse
  }
  if (typeof Image !== "undefined") for (const name in TABELLE) {
    lade(name, [ORDNER_EIGEN + TABELLE[name], ORDNER_PLATZHALTER + TABELLE[name]]);
  }

  // Nachladen (#89): ein Bild aus NACHLADEN beim ersten Bedarf anfragen, danach nie wieder (auch wenn es fehlt).
  function nachladen(name) {
    if (NACHLADEN[name] === undefined || quelle[name] !== undefined) return;
    anfragen(name, [ORDNER_EIGEN + NACHLADEN[name], ORDNER_PLATZHALTER + NACHLADEN[name]]);
  }
  function anfragen(name, versuche) {
    quelle[name] = null; // angefragt, noch offen
    const eingebettet = typeof window !== "undefined" && window.EINGEBETTET;
    const da = typeof Image === "undefined" ? [] : eingebettet ? versuche.filter((v) => eingebettet[v]) : versuche;
    if (da.length) lade(name, da); else quelle[name] = "fehlt";
  }

  // Bilder der Umgebung (#71) erst laden, wenn Zeichnen sie braucht, und jeden Pfad nur einmal anfragen (auch wenn er fehlt).
  // Einzeldatei (window.EINGEBETTET): was dort nicht eingebettet ist, gibt es nicht und wird nicht angefragt.
  // ersatz (#72, optional): KI-Kachel unter grafik/ki-platzhalter/, wenn weder eigenes Bild noch Platzhalter zum Pfad da sind.
  function holenUmgebung(pfad, ersatz) {
    const name = "umg:" + pfad;
    if (quelle[name] === undefined && !(name in geladen)) {
      anfragen(name, [ORDNER_EIGEN + pfad + ".png", ORDNER_PLATZHALTER + pfad + ".png"].concat(ersatz ? [ORDNER_PLATZHALTER + ersatz + ".png"] : []));
    }
    return geladen[name] || null;
  }
  // Ist das geladene Bild zu pfad die KI-Ersatzkachel (#72)? Dann tönt Zeichnen es in der Themenfarbe.
  function istErsatz(pfad, ersatz) {
    return !!ersatz && !!geladen["umg:" + pfad] && gewaehlt["umg:" + pfad] === ORDNER_PLATZHALTER + ersatz + ".png";
  }

  return {
    // Das Bild zum Namen, oder null (noch nicht geladen / nicht vorhanden).
    holen(name) { if (name.includes("#")) return holenFilm(name) || null; if (!geladen[name]) nachladen(name); return geladen[name] || null; },
    FILMDATEN, UMGEBUNG_FILM, filmNummer, filmAnteil, filmBild, filmName, bauen, bodenMuster,
    // Für den Meldekasten (#54): je Bild Name, Pfad unter grafik/ und Herkunft ("eigen", "ki", "fehlt" oder null = noch offen).
    // Bilder zum Nachladen (#89) bleiben offen, bis das Spiel oder allesAnfragen sie holt.
    uebersicht() {
      return [TABELLE, NACHLADEN].flatMap((t) => Object.keys(t).map((name) => ({ name: TITEL[name] || name, pfad: t[name], quelle: quelle[name] || null })));
    },
    UHR_TEILE, RECHEN_TEILE, NACHT_TEILE,
    allesAnfragen() { Object.keys(NACHLADEN).forEach(nachladen); }, // für die Liste der KI-Bilder im Meldekasten
    uhrBildName, laufBildName, kugelFarbe, kugelBildName,
    BEREICHE, umgebungFuer, bereichVon, pflichtDeko, hindernisBild, gangPlan, teppichPlan, tuerBild: (nr) => FLUR_TUEREN[nr % FLUR_TUEREN.length].pfad, gangBild: (n) => GANG[n].pfad,
    richtungVon, blickRichtung, bossBildName, bossKandidaten, ersterVorhandener, ballBildName, DING_BILDER,
    UMGEBUNG, umgebungEintraege, BABYDEKO, UMGEBUNG_ALLE, babyDekoPlan, hash, raumKennung, variante, wandDekoPlan, randDekoPlan, holenUmgebung, istErsatz,
    // Pfade aller Bilder, die erst bei Bedarf laden (Umgebung und NACHLADEN; eigen und Platzhalter), für die Einzeldatei: dort werden nur die eingebettet, die es gibt.
    umgebungPfade() {
      const a = umgebungEintraege(UMGEBUNG_ALLE).reduce((l, e) => l.concat([ORDNER_EIGEN + e.pfad, ORDNER_PLATZHALTER + e.pfad], e.ersatz ? [ORDNER_PLATZHALTER + e.ersatz] : []), [])
        .concat(Object.values(NACHLADEN).flatMap((p) => [ORDNER_EIGEN + p, ORDNER_PLATZHALTER + p]));
      return a.filter((x, k) => a.indexOf(x) === k); // ohne Doppelte (zwei Wände teilen sich eine Ersatzkachel)
    },
  };
})();
if (typeof module !== "undefined") module.exports = Bilder;
