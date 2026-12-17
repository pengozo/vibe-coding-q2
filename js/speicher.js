// Speicher: legt die Freischaltungen im localStorage des Browsers ab (Schlüssel unten).
// Fehlt localStorage oder wirft es (file:// in manchen Browsern, privater Modus, voll), geht das Spiel einfach ohne Speichern weiter.
const Speicher = (function () {
  const SCHLUESSEL = "schulschluss-freischaltungen";

  // Der Speicher des Browsers, oder null wenn er nicht benutzbar ist (schon der Zugriff auf window.localStorage kann einen Fehler werfen).
  function speicher() {
    try {
      return typeof localStorage !== "undefined" ? localStorage : null;
    } catch (fehler) {
      return null;
    }
  }

  return {
    SCHLUESSEL,
    // Gespeicherte Freischaltungen als Liste von Typen; bei fehlendem oder kaputtem Eintrag: [].
    laden() {
      try {
        const s = speicher();
        const liste = s ? JSON.parse(s.getItem(SCHLUESSEL)) : null;
        return Array.isArray(liste) ? liste.filter((t) => typeof t === "string") : [];
      } catch (fehler) {
        return [];
      }
    },
    // Speichert die Liste; gibt true zurück, wenn es geklappt hat.
    speichern(liste) {
      try {
        const s = speicher();
        if (!s) return false;
        s.setItem(SCHLUESSEL, JSON.stringify(liste));
        return true;
      } catch (fehler) {
        return false;
      }
    },
    // Löscht alle gespeicherten Freischaltungen.
    loeschen() {
      try {
        const s = speicher();
        if (!s) return false;
        s.removeItem(SCHLUESSEL);
        return true;
      } catch (fehler) {
        return false;
      }
    },
  };
})();

if (typeof module !== "undefined") module.exports = Speicher;
