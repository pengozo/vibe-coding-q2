// Eingabe: Tastenzustand (WASD über event.code) → Eingaben im Format des Kerns.
const Eingabe = {
  // Beginnt auf dem Fenster zu lauschen; liefert eine Funktion,
  // die pro Aufruf das aktuelle Eingaben-Array [ { oben, unten, links, rechts } ] gibt.
  starten(fenster) {
    const spieltasten = { KeyW: "oben", KeyS: "unten", KeyA: "links", KeyD: "rechts" };
    const gedrueckt = { oben: false, unten: false, links: false, rechts: false };

    // Merkt sich für eine Spieltaste, ob sie gedrückt (true) oder losgelassen (false) ist.
    function taste(e, wert) {
      const richtung = spieltasten[e.code];
      if (!richtung) return;
      gedrueckt[richtung] = wert;
      e.preventDefault();
    }
    fenster.addEventListener("keydown", (e) => taste(e, true));
    fenster.addEventListener("keyup", (e) => taste(e, false));
    // Fensterwechsel: alles loslassen, sonst läuft die Figur weiter.
    fenster.addEventListener("blur", () => {
      for (const r in gedrueckt) gedrueckt[r] = false;
    });

    return function eingaben() {
      return [{ ...gedrueckt }];
    };
  },
};
