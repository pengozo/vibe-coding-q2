// Vollbild (#79): Knopf und Taste V schalten die ganze Seite (Leinwand und Touch-Knöpfe) auf den ganzen Bildschirm.
// Nur Hülle, der Kern weiß nichts davon. Kann der Browser kein Vollbild (iPhone, Rahmen der Lernplattform ohne Erlaubnis),
// bleibt der Knopf versteckt und alles läuft wie bisher.
const Vollbild = {
  kann(dok) { return !!(dok && (dok.fullscreenEnabled || dok.webkitFullscreenEnabled)); },
  aktiv(dok) { return !!(dok && (dok.fullscreenElement || dok.webkitFullscreenElement)); },

  // Zeichenfaktor: um wie viel größer die Leinwand angezeigt wird als ihre Spielgröße (mindestens 1, höchstens 4, auf 0,05 gerundet,
  // damit die Zwischenspeicher der Zeichen-Schicht nicht bei jedem Pixel Fenstergröße neu gebaut werden).
  faktor(angezeigt, spiel) {
    if (!(angezeigt > 0) || !(spiel > 0)) return 1;
    return Math.min(4, Math.max(1, Math.round((angezeigt / spiel) * 20) / 20));
  },

  umschalten(dok) {
    const ruf = (f, ziel) => { const p = f && f.call(ziel); if (p && p.catch) p.catch(() => {}); }; // abgelehnt (z. B. ohne Klick): einfach nichts tun
    if (this.aktiv(dok)) ruf(dok.exitFullscreen || dok.webkitExitFullscreen, dok);
    else { const el = dok.documentElement; ruf(el.requestFullscreen || el.webkitRequestFullscreen, el); }
  },

  // beiAenderung: wird nach jedem Wechsel gerufen (die Hülle passt dann die Zeichenschärfe an).
  starten(fenster, beiAenderung) {
    const dok = fenster.document;
    const knopf = dok.getElementById("vollbild-knopf");
    if (!this.kann(dok)) { if (knopf) knopf.hidden = true; return; }
    const anzeigen = () => {
      const an = this.aktiv(dok);
      dok.documentElement.classList.toggle("vollbild", an);
      if (knopf) knopf.textContent = an ? "Vollbild aus" : "Vollbild";
      if (beiAenderung) beiAenderung(an);
    };
    ["fullscreenchange", "webkitfullscreenchange"].forEach((n) => dok.addEventListener(n, anzeigen));
    if (knopf) {
      knopf.hidden = false;
      knopf.addEventListener("click", () => { this.umschalten(dok); knopf.blur(); }); // Fokus weg, sonst bekäme der Knopf Leertaste/Enter statt des Spiels
      ["keydown", "keyup"].forEach((n) => knopf.addEventListener(n, (e) => { if (e.code === "Enter" || e.code === "Space" || e.code === "NumpadEnter") e.stopPropagation(); }));
    }
    // Der Meldedialog hält seine Tasten selbst zurück (meldung.js); in Eingabefeldern (Lobby-Code im Online-Spiel) ist V ein Buchstabe.
    fenster.addEventListener("keydown", (e) => {
      const ziel = e.target;
      if (ziel && (ziel.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(ziel.tagName))) return;
      if (e.code === "KeyV" && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) this.umschalten(dok);
    });
  },
};

if (typeof module !== "undefined") module.exports = Vollbild;
