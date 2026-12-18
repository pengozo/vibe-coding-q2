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
    "schulglocke-alarm": "boss/schulglocke-alarm.png", // Endgegner in Phase 2
    papierflieger: "kampf/papierflieger.png", // Geschoss der Gegner
    warnung: "kampf/warnung.png", // "!" beim Anlauf
  };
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

  const ORDNER_EIGEN = "grafik/";               // selbst gezeichnet: hat Vorrang
  const ORDNER_PLATZHALTER = "grafik/ki-platzhalter/"; // KI-Platzhalter

  const geladen = {}; // Name -> fertig geladenes Bild

  // Erst das eigene Bild versuchen, dann den Platzhalter, sonst bleibt es leer.
  function lade(name, versuche) {
    if (versuche.length === 0) return;
    const bild = new Image();
    bild.onload = function () { geladen[name] = bild; };
    bild.onerror = function () { lade(name, versuche.slice(1)); };
    bild.src = versuche[0];
  }
  for (const name in TABELLE) {
    lade(name, [ORDNER_EIGEN + TABELLE[name], ORDNER_PLATZHALTER + TABELLE[name]]);
  }

  return {
    // Das Bild zum Namen, oder null (noch nicht geladen / nicht vorhanden).
    holen(name) { return geladen[name] || null; },
  };
})();
