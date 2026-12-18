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

  // Spielfigur (Figurwahl #35, Power-Rausch #36): "spieler-<n>[-power]-<richtung>-<bild>.png", n = 1 bis 5, Richtung oben/unten/links/rechts,
  // Bild 0 bis 3; dazu die Vorschau "spieler-<n>[-power].png"
  for (const nr of [1, 2, 3, 4, 5]) {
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

  const ORDNER_EIGEN = "grafik/";               // selbst gezeichnet: hat Vorrang
  const ORDNER_PLATZHALTER = "grafik/ki-platzhalter/"; // KI-Platzhalter

  const geladen = {}; // Name -> fertig geladenes Bild
  const quelle = {}; // Name -> "eigen" | "ki" | "fehlt", erst gesetzt, wenn entschieden (nur zum Lesen für den Meldekasten, #54)

  // Erst das eigene Bild versuchen, dann den Platzhalter, sonst bleibt es leer.
  function lade(name, versuche) {
    if (versuche.length === 0) { quelle[name] = "fehlt"; return; }
    const bild = new Image();
    bild.onload = function () { geladen[name] = bild; quelle[name] = versuche[0].indexOf(ORDNER_PLATZHALTER) === 0 ? "ki" : "eigen"; };
    bild.onerror = function () { lade(name, versuche.slice(1)); };
    bild.src = (typeof window !== "undefined" && window.EINGEBETTET && window.EINGEBETTET[versuche[0]]) || versuche[0]; // Einzeldatei: Bild als data:-Adresse
  }
  if (typeof Image !== "undefined") for (const name in TABELLE) {
    lade(name, [ORDNER_EIGEN + TABELLE[name], ORDNER_PLATZHALTER + TABELLE[name]]);
  }

  return {
    // Das Bild zum Namen, oder null (noch nicht geladen / nicht vorhanden).
    holen(name) { return geladen[name] || null; },
    // Für den Meldekasten (#54): je Bild Name, Pfad unter grafik/ und Herkunft ("eigen", "ki", "fehlt" oder null = noch offen).
    uebersicht() { return Object.keys(TABELLE).map((name) => ({ name, pfad: TABELLE[name], quelle: quelle[name] || null })); },
    richtungVon, blickRichtung, bossBildName, bossKandidaten, ersterVorhandener, ballBildName, DING_BILDER,
  };
})();
if (typeof module !== "undefined") module.exports = Bilder;
