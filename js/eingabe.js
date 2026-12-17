// Eingabe: Tastenzustand (WASD über event.code) → Eingaben im Format des Kerns.
const Eingabe = {
  // Beginnt auf dem Fenster zu lauschen; liefert eine Funktion,
  // die pro Aufruf das aktuelle Eingaben-Array [ { oben, unten, links, rechts } ] gibt.
  starten(fenster) {
    const spieltasten = { KeyW: "oben", KeyS: "unten", KeyA: "links", KeyD: "rechts" };
    const gedrueckt = { oben: false, unten: false, links: false, rechts: false };

    fenster.addEventListener("keydown", (e) => {
      const richtung = spieltasten[e.code];
      if (!richtung) return;
      gedrueckt[richtung] = true;
      e.preventDefault();
    });
    fenster.addEventListener("keyup", (e) => {
      const richtung = spieltasten[e.code];
      if (!richtung) return;
      gedrueckt[richtung] = false;
      e.preventDefault();
    });
    // Fensterwechsel: alles loslassen, sonst läuft die Figur weiter.
    fenster.addEventListener("blur", () => {
      for (const r in gedrueckt) gedrueckt[r] = false;
    });

    return function eingaben() {
      return [{ oben: gedrueckt.oben, unten: gedrueckt.unten, links: gedrueckt.links, rechts: gedrueckt.rechts }];
    };
  },
};

if (typeof module !== "undefined") module.exports = Eingabe;
