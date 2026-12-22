// Speicher: legt die Freischaltungen im localStorage des Browsers ab (Schlüssel unten).
// Fehlt localStorage oder wirft es (file:// in manchen Browsern, privater Modus, voll), geht das Spiel einfach ohne Speichern weiter.
const Speicher = (function () {
  const SCHLUESSEL = "schulschluss-freischaltungen";
  const SCHLUESSEL_AUSSEHEN = "schulschluss-aussehen"; // Figurwahl (#35): Aussehen je Figur, z. B. [3, 2]
  const SCHLUESSEL_MODUS = "schulschluss-modus"; // Easy Mode (#83): "normal" oder "easy"
  const SCHLUESSEL_BOSSRUSH = "schulschluss-bossrush"; // Bestzeiten im Boss Rush (#96) in Ticks, je Modus und Zahl der Figuren: { "normal-1": 18000, "easy-2": 21000 }
  let bestzeitenOhneSpeicher = {}; // ist der Speicher gesperrt (z. B. im Rahmen der Lernplattform), gelten die Bestzeiten wenigstens, bis die Seite neu lädt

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
    SCHLUESSEL_AUSSEHEN,
    SCHLUESSEL_MODUS,
    SCHLUESSEL_BOSSRUSH,
    // Bestzeiten im Boss Rush (#96): { ticks: beste Zeit nach diesem Lauf, alt: die bisherige oder null, neu: ist dieser Lauf der beste? }. Ein schnellerer Lauf wird gleich gespeichert.
    // Kaputte Einträge zählen als keine; geht der Speicher nicht, merkt sich die Seite die Zeit selbst. "Zurücksetzen" (loeschen) lässt die Bestzeiten stehen.
    merkeBossRush(modus, figuren, ticks) {
      const name = (modus === "easy" ? "easy" : "normal") + "-" + figuren;
      let zeiten = bestzeitenOhneSpeicher;
      try {
        const s = speicher();
        const liste = s ? JSON.parse(s.getItem(SCHLUESSEL_BOSSRUSH)) : null;
        if (liste && typeof liste === "object" && !Array.isArray(liste)) zeiten = { ...zeiten, ...liste };
      } catch (fehler) { /* gesperrt oder kaputt: ohne die gespeicherten Zeiten */ }
      const alt = Number.isInteger(zeiten[name]) && zeiten[name] > 0 ? zeiten[name] : null;
      const neu = alt === null || ticks < alt;
      if (neu) {
        zeiten = { ...zeiten, [name]: ticks };
        try {
          speicher().setItem(SCHLUESSEL_BOSSRUSH, JSON.stringify(zeiten));
          bestzeitenOhneSpeicher = {};
        } catch (fehler) {
          bestzeitenOhneSpeicher = zeiten;
        }
      }
      return { ticks: neu ? ticks : alt, alt, neu };
    },
    // Gespeicherter Modus (#83): "easy" oder "normal"; fehlt, kaputt oder unbekannt: "normal". "Zurücksetzen" (loeschen) lässt die Wahl stehen.
    ladenModus() {
      try {
        const s = speicher();
        return s && JSON.parse(s.getItem(SCHLUESSEL_MODUS)) === "easy" ? "easy" : "normal";
      } catch (fehler) {
        return "normal";
      }
    },
    // Speichert den Modus. Gibt true zurück, wenn es geklappt hat.
    speichernModus(modus) {
      try {
        const s = speicher();
        if (!s) return false;
        s.setItem(SCHLUESSEL_MODUS, JSON.stringify(modus === "easy" ? "easy" : "normal"));
        return true;
      } catch (fehler) {
        return false;
      }
    },
    // Gespeichertes Aussehen je Figur (Liste; ungültige Stellen null, dann gilt der Standard); bei fehlendem oder kaputtem Eintrag: [].
    ladenAussehen() {
      try {
        const s = speicher();
        const liste = s ? JSON.parse(s.getItem(SCHLUESSEL_AUSSEHEN)) : null;
        return Array.isArray(liste) ? liste.map((a) => (Number.isInteger(a) && a >= 1 && a <= 5 ? a : null)) : [];
      } catch (fehler) {
        return [];
      }
    },
    // Speichert die Wahl (ersetzt die alte). Gibt true zurück, wenn es geklappt hat.
    speichernAussehen(liste) {
      try {
        const s = speicher();
        if (!s) return false;
        s.setItem(SCHLUESSEL_AUSSEHEN, JSON.stringify(liste));
        return true;
      } catch (fehler) {
        return false;
      }
    },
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
    // Speichert die Liste zusammen mit dem, was schon gespeichert ist (Vereinigung: ein zweiter Tab oder ein älterer Stand
    // überschreibt nichts; nur "loeschen" nimmt etwas weg). Gibt true zurück, wenn es geklappt hat.
    speichern(liste) {
      try {
        const s = speicher();
        if (!s) return false;
        const alle = this.laden().concat(liste).filter((t, k, a) => typeof t === "string" && a.indexOf(t) === k);
        s.setItem(SCHLUESSEL, JSON.stringify(alle));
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
