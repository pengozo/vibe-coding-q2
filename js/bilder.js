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
    turmuhr: "boss/turmuhr.png", // Endgegner von Schule 3 (#76), bis es das Bild gibt aus Code-Formen gezeichnet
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
    tennisball: "kampf/tennisball.png", // Rückfall der Bälle der Ballmaschine
    papierflieger: "kampf/papierflieger.png", // Geschoss der Gegner
    warnung: "kampf/warnung.png", // "!" beim Anlauf
  };
  // Eigene Bilder der Gegenstände, Fähigkeiten, Fundstücke und Schätze (Pixelgrafiken aus PR #51, als KI-Platzhalter vorerst akzeptiert):
  // Ding (Schlüssel im Kern) -> Datei in items/. Bildname in dieser Tabelle: "ding-<schlüssel>". Fehlt das PNG, zeichnet `Zeichnen` wie vorher
  // (Ersatzbild aus dem Code, sonst das geteilte Bild aus dem Datensatz, sonst die Raute). Zeugnis, Tafelschwamm und Stundenplan haben noch kein Bild.
  const DING_BILDER = {
    trillerpfeife: "trillerpfeife", overheadprojektor: "overheadprojektor", hausmeisterschluessel: "hausmeisterschluessel", klassenfoto: "klassenfoto", stoppuhr: "stoppuhr", // aktive Gegenstände (#42)
    feueralarm: "feueralarm", hitzefrei: "hitzefrei", pausenklingel: "pausenklingel", notenpolster: "notenpolster", klassenbuch: "klassenbuch", // seltene Fundstücke (#40)
    dreifachlocher: "dreifachlocher", textmarker: "textmarker", kaugummi: "kaugummi", brotdose: "brotdose", navi: "navi-flieger", gummischleuder: "abprall", // Schätze (#43)
    schnellwurf: "schnellwurf", scharfwurf: "scharfwurf", kraftschlag: "kraftschlag", ausdauer: "ausdauer", spurt: "spurt", taschenrechner: "taschenrechner", zirkel: "zirkel", // Karten
    gummiband: "gummiband", kreide: "durchschlag", flummi: "abprall", magnet: "xp-magnet", heftumschlag: "schutzzeit",
    pausenbrot: "pausenbrot", radiergummi: "radiergummi", schulranzen: "schulranzen", // Gegenstände am Boden
  };
  for (const ding in DING_BILDER) TABELLE["ding-" + ding] = "items/" + DING_BILDER[ding] + ".png";
  for (let k = 0; k < 4; k++) TABELLE["muenze-" + k] = "items/muenze-" + k + ".png"; // Münze am Boden (#45), vier Bilder einer Drehung
  TABELLE.podest = "raum/podest.png"; // Podest im Schatzraum (#43)

  // Spielfigur (Figurwahl #35, Power-Rausch #36): "spieler-<n>[-power]-<richtung>-<bild>.png", n = 1 bis 6, Richtung oben/unten/links/rechts,
  // Bild 0 bis 3; dazu die Vorschau "spieler-<n>[-power].png"
  for (const nr of [1, 2, 3, 4, 5, 6]) {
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

  // === Umgebung (#71): Varianten für Boden und Wand und Deko je Raumthema. Reine Optik, ohne Einfluss auf das Spiel. ===
  // Alles hier ist ein Datensatz: Zeichnen liest ihn zum Malen, Meldung zum Auflisten der noch fehlenden Bilder (neue Einträge erscheinen automatisch).
  // Pfade stehen unter grafik/ (eigen) bzw. grafik/ki-platzhalter/. Größen in Bildpixeln: Boden und Wand 32×32, Wanddeko 32×32 oder 64×32
  // (zwei Wandkacheln breit), Randdeko 32×32. Fehlt ein Bild, bleibt Boden/Wand wie vorher und die Deko fällt weg.
  const THEMA_NAMEN = { sprachen: "Sprachen", naturwissenschaften: "Naturwissenschaften", mathe: "Mathe", sport: "Sport", kunst: "Kunst", informatik: "Informatik", musik: "Musik", chemie: "Chemie", bibliothek: "Bibliothek" };
  const WANDDEKO = { // Schlüssel -> { name, w (Bildbreite 32 oder 64) }
    tafel: { name: "Tafel", w: 64 }, whiteboard: { name: "Whiteboard", w: 64 }, weltkarte: { name: "Weltkarte", w: 64 },
    "poster-woerter": { name: "Poster mit Vokabeln", w: 32 }, uhr: { name: "Wanduhr", w: 32 }, fenster: { name: "Fenster", w: 32 },
    periodensystem: { name: "Periodensystem", w: 64 }, "poster-zelle": { name: "Poster Zelle", w: 32 }, "formeln-tafel": { name: "Tafel mit Formeln", w: 64 },
    "geodreieck-poster": { name: "Poster Geodreieck", w: 32 }, sprossenwand: { name: "Sprossenwand", w: 64 }, anzeigetafel: { name: "Anzeigetafel", w: 64 },
    wimpel: { name: "Wimpelkette", w: 32 }, gemaelde: { name: "Gemälde", w: 64 }, farbkreis: { name: "Farbkreis", w: 32 }, pinnwand: { name: "Pinnwand", w: 32 },
    bildschirmwand: { name: "Bildschirmwand", w: 64 }, "poster-binaer": { name: "Poster Binärzahlen", w: 32 }, netzwerkplan: { name: "Netzwerkplan", w: 64 },
    notenblatt: { name: "Notenblatt", w: 32 }, instrumentenwand: { name: "Instrumentenwand", w: 64 }, "poster-komponist": { name: "Poster Komponist", w: 32 },
    "poster-molekuel": { name: "Poster Molekül", w: 32 }, sicherheitsschild: { name: "Sicherheitsschild", w: 32 }, "reaktions-tafel": { name: "Tafel mit Reaktionen", w: 64 },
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
    sprachen: { wand: ["tafel", "weltkarte", "poster-woerter", "uhr", "fenster"], rand: ["globus", "kartenstaender", "regal", "blumentopf"] },
    naturwissenschaften: { wand: ["whiteboard", "periodensystem", "poster-zelle", "uhr", "fenster"], rand: ["laborwagen", "reagenzglasstaender", "muelleimer", "blumentopf"] },
    mathe: { wand: ["tafel", "formeln-tafel", "geodreieck-poster", "uhr", "fenster"], rand: ["schrank", "modellkoerper", "muelleimer", "blumentopf"] },
    sport: { wand: ["sprossenwand", "anzeigetafel", "wimpel", "uhr"], rand: ["ballkorb", "turnbank", "muelleimer", "spind"] },
    kunst: { wand: ["gemaelde", "farbkreis", "pinnwand", "fenster", "uhr"], rand: ["staffelei", "farbregal", "blumentopf", "regal"] },
    informatik: { wand: ["whiteboard", "bildschirmwand", "poster-binaer", "netzwerkplan", "uhr"], rand: ["serverschrank", "rechnerwagen", "muelleimer", "blumentopf"] },
    musik: { wand: ["notenblatt", "instrumentenwand", "poster-komponist", "uhr"], rand: ["klavier", "notenstaender", "trommel", "blumentopf"] },
    chemie: { wand: ["periodensystem", "poster-molekuel", "sicherheitsschild", "reaktions-tafel", "fenster"], rand: ["chemikalienschrank", "abzug", "laborwagen", "reagenzglasstaender"] },
    bibliothek: { wand: ["buecherwand", "leseplakat", "ruhe-schild", "fenster", "uhr"], rand: ["buecherregal", "lesetisch", "buecherstapel", "globus"] },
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
      wanddeko: DEKO_JE_THEMA[t].wand.map((k) => ({ name: WANDDEKO[k].name, pfad: "wanddeko/" + k, gewicht: 1, w: WANDDEKO[k].w, h: 32 })),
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
    const u = UMGEBUNG[thema];
    return u ? waehleGewichtet(u[art], hash(raumId, art === "boden" ? 1 : 2, i, j)) : null;
  }
  // Wandteile an der oberen Wand: [{ i, eintrag }], 0 bis 3. Nur dort, wo die ganze Breite aus Wand besteht (nie über Türen) und darunter Boden liegt.
  function wandDekoPlan(thema, raumId, kacheln) {
    const u = UMGEBUNG[thema];
    if (!u || !kacheln || kacheln.length < 2) return [];
    const oben = kacheln[0], unten = kacheln[1];
    const anzahl = hash(raumId, 3) % 4;
    const plan = [], belegt = {};
    for (let k = 0; k < anzahl; k++) {
      const frei = u.wanddeko.filter((e) => !plan.some((p) => p.eintrag === e));
      if (!frei.length) break;
      const e = frei[hash(raumId, 4, k) % frei.length];
      const breite = e.w / 32;
      const orte = [];
      for (let i = 1; i + breite <= oben.length - 1; i++) {
        let ok = true;
        for (let d = -1; d <= breite; d++) { if (belegt[i + d]) ok = false; }
        for (let d = 0; d < breite && ok; d++) if (oben[i + d] !== "#" || unten[i + d] !== ".") ok = false;
        if (ok) orte.push(i);
      }
      if (!orte.length) continue;
      const i = orte[hash(raumId, 5, k) % orte.length];
      for (let d = 0; d < breite; d++) belegt[i + d] = true;
      plan.push({ i, eintrag: e });
    }
    return plan;
  }
  // Deko am Rand: [{ i, j, eintrag }], 0 bis 3, auf freiem Boden ('.') an einer Wand, nie neben Gegnern, Gegenständen, Tischen und Start (alle acht Nachbarfelder
  // nur Boden oder Wand) und nie nah an Türen, Ausgang und Treppe (zwei Felder Abstand). Je zwei Teile mindestens drei Felder auseinander.
  const GANG_MIN = 4; // Randdeko nur, wo waagrecht und senkrecht mindestens so viele Kacheln ohne Wand am Stück liegen (#81)
  function randDekoPlan(thema, raumId, kacheln) {
    const u = UMGEBUNG[thema];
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
  // Nie in den linken Ecken (i < BABY_FREI_LINKS, oben zwei, unten zwei Reihen): dort liegen Herzen, Ort und Münzen der Anzeige darüber.
  const BABY_FREI_LINKS = 5;
  function babyDekoPlan(raumId, kacheln, rand, wand) {
    if (!kacheln || kacheln.length < 2) return { rand: [], wand: [] };
    const andere = (rand || []).slice(), plan = { rand: [], wand: [] };
    const orte = randOrte(kacheln).filter((o) => !(o.i < BABY_FREI_LINKS && (o.j <= 2 || o.j >= kacheln.length - 3)));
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
    const wandAnzahl = 1 + hash(raumId, 12) % 2;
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

  // Bilder der Umgebung (#71) erst laden, wenn Zeichnen sie braucht, und jeden Pfad nur einmal anfragen (auch wenn er fehlt).
  // Einzeldatei (window.EINGEBETTET): was dort nicht eingebettet ist, gibt es nicht und wird nicht angefragt.
  // ersatz (#72, optional): KI-Kachel unter grafik/ki-platzhalter/, wenn weder eigenes Bild noch Platzhalter zum Pfad da sind.
  function holenUmgebung(pfad, ersatz) {
    const name = "umg:" + pfad;
    if (quelle[name] === undefined && !(name in geladen)) {
      quelle[name] = null; // angefragt, noch offen
      const eingebettet = typeof window !== "undefined" && window.EINGEBETTET;
      if (typeof Image === "undefined") quelle[name] = "fehlt";
      else {
        const versuche = [ORDNER_EIGEN + pfad + ".png", ORDNER_PLATZHALTER + pfad + ".png"];
        if (ersatz) versuche.push(ORDNER_PLATZHALTER + ersatz + ".png");
        const da = eingebettet ? versuche.filter((v) => eingebettet[v]) : versuche;
        if (da.length) lade(name, da); else quelle[name] = "fehlt";
      }
    }
    return geladen[name] || null;
  }
  // Ist das geladene Bild zu pfad die KI-Ersatzkachel (#72)? Dann tönt Zeichnen es in der Themenfarbe.
  function istErsatz(pfad, ersatz) {
    return !!ersatz && !!geladen["umg:" + pfad] && gewaehlt["umg:" + pfad] === ORDNER_PLATZHALTER + ersatz + ".png";
  }

  return {
    // Das Bild zum Namen, oder null (noch nicht geladen / nicht vorhanden).
    holen(name) { return geladen[name] || null; },
    // Für den Meldekasten (#54): je Bild Name, Pfad unter grafik/ und Herkunft ("eigen", "ki", "fehlt" oder null = noch offen).
    uebersicht() { return Object.keys(TABELLE).map((name) => ({ name, pfad: TABELLE[name], quelle: quelle[name] || null })); },
    richtungVon, blickRichtung, bossBildName, bossKandidaten, ersterVorhandener, ballBildName, DING_BILDER,
    UMGEBUNG, umgebungEintraege, BABYDEKO, UMGEBUNG_ALLE, babyDekoPlan, hash, raumKennung, variante, wandDekoPlan, randDekoPlan, holenUmgebung, istErsatz,
    // Pfade aller Umgebungsbilder (eigen und Platzhalter) für die Einzeldatei: dort werden nur die eingebettet, die es gibt.
    umgebungPfade() {
      const a = umgebungEintraege(UMGEBUNG_ALLE).reduce((l, e) => l.concat([ORDNER_EIGEN + e.pfad, ORDNER_PLATZHALTER + e.pfad], e.ersatz ? [ORDNER_PLATZHALTER + e.ersatz] : []), []);
      return a.filter((x, k) => a.indexOf(x) === k); // ohne Doppelte (zwei Wände teilen sich eine Ersatzkachel)
    },
  };
})();
if (typeof module !== "undefined") module.exports = Bilder;
