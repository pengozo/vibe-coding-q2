// Nachladen (#114): Die Online-Einzeldatei auf der Lernplattform bringt Musik und Zusatzpakete nicht mit (Grenze 5 MB), sie holt sie bei Bedarf vom Spielserver.
// window.NACHLADBAR (setzt nur der Einzeldatei-Bau): Pfad -> Kennung des Inhalts; mit ihr darf der Browser die Datei dauerhaft behalten.
// Überall sonst (GitHub Pages, /schulschluss/, entpackter Ordner) liegt jede Datei neben dem Spiel, dann ist `noetig` immer falsch.
const Nachladen = (function () {
  const geholt = {}; // Pfad -> Promise mit der blob:-Adresse
  const basis = (fenster) => String(fenster.LOBBY_ADRESSE || "").replace(/api\/lobby$/, "");
  const noetig = (fenster, pfad) => !!(fenster.NACHLADBAR && fenster.NACHLADBAR[pfad]);
  const adresse = (fenster, pfad) => basis(fenster) + pfad + "?v=" + fenster.NACHLADBAR[pfad];
  function antwort(fenster, pfad) {
    return fenster.fetch(adresse(fenster, pfad), { credentials: "omit", referrerPolicy: "no-referrer" }).then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r; });
  }
  // Datei als blob:-Adresse (für Musik). Schlägt es fehl, darf ein späterer Versuch neu laden.
  function blob(fenster, pfad) {
    if (!geholt[pfad]) geholt[pfad] = antwort(fenster, pfad).then((r) => r.blob()).then((b) => fenster.URL.createObjectURL(b)).catch((fehler) => { delete geholt[pfad]; throw fehler; });
    return geholt[pfad];
  }
  return { noetig, adresse, blob, antwort };
})();

if (typeof module !== "undefined") module.exports = Nachladen;
