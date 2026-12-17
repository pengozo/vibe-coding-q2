// Eingabe: Tastatur und Maus → Eingaben im Format des Kerns.
const Eingabe = {
  // Beginnt auf Fenster und Leinwand zu lauschen; liefert eine Funktion, die pro Aufruf
  // das aktuelle Eingaben-Array gibt: [ { oben, unten, links, rechts, ziel, werfen, schlagen, pause, bestaetigen } ]
  starten(fenster, leinwand) {
    const spieltasten = { KeyW: "oben", KeyS: "unten", KeyA: "links", KeyD: "rechts" };
    const gedrueckt = { oben: false, unten: false, links: false, rechts: false, werfen: false, schlagen: false };
    let ziel = null; // Mauszeiger in Spielkoordinaten
    let pause = false; // Esc wurde gedrückt und ist noch nicht abgeholt
    let bestaetigen = false; // Enter oder Leertaste wurde gedrückt und ist noch nicht abgeholt
    const geklickt = { werfen: false, schlagen: false }; // auch ein sehr kurzer Klick zählt für den nächsten Tick

    // Merkt sich für eine Spieltaste, ob sie gedrückt (true) oder losgelassen (false) ist.
    function taste(e, wert) {
      const richtung = spieltasten[e.code];
      if (!richtung) return;
      gedrueckt[richtung] = wert;
      e.preventDefault();
    }
    fenster.addEventListener("keydown", (e) => {
      if (e.code === "Escape" && !e.repeat) pause = true;
      if ((e.code === "Enter" || e.code === "Space") && !e.repeat) bestaetigen = true;
      taste(e, true);
    });
    fenster.addEventListener("keyup", (e) => taste(e, false));

    // Maus: Position auf der Leinwand → Spielkoordinaten (auch wenn die Leinwand verkleinert angezeigt wird)
    leinwand.addEventListener("mousemove", (e) => {
      const rand = leinwand.getBoundingClientRect();
      const massstab = parseFloat(leinwand.style.width) / rand.width;
      ziel = Zeichnen.spielKoordinaten((e.clientX - rand.left) * massstab, (e.clientY - rand.top) * massstab);
    });
    // Linke Taste = werfen, rechte Taste = schlagen
    const maustasten = { 0: "werfen", 2: "schlagen" };
    leinwand.addEventListener("mousedown", (e) => {
      if (!maustasten[e.button]) return;
      gedrueckt[maustasten[e.button]] = true;
      geklickt[maustasten[e.button]] = true;
    });
    fenster.addEventListener("mouseup", (e) => {
      if (maustasten[e.button]) gedrueckt[maustasten[e.button]] = false;
    });
    leinwand.addEventListener("contextmenu", (e) => e.preventDefault()); // kein Menü bei Rechtsklick

    // Fensterwechsel: alles loslassen, sonst läuft die Figur weiter.
    fenster.addEventListener("blur", () => {
      for (const r in gedrueckt) gedrueckt[r] = false;
    });

    return function eingaben() {
      const e = { ...gedrueckt, ziel, pause, bestaetigen };
      e.werfen = e.werfen || geklickt.werfen;
      e.schlagen = e.schlagen || geklickt.schlagen;
      pause = bestaetigen = false; // Esc, Enter und Leertaste zählen nur für einen Tick
      geklickt.werfen = geklickt.schlagen = false;
      return [e];
    };
  },
};
