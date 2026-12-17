// Spiel: Hülle mit Spielschleife (fester Takt), verbindet Eingabe, Kern und Zeichnen.
(function () {
  const leinwand = document.getElementById("leinwand");
  const ctx = leinwand.getContext("2d");
  const eingaben = Eingabe.starten(window, leinwand);

  const TICK_MS = 1000 / Kern.TICKS_PRO_SEKUNDE;
  const MAX_TICKS_PRO_FRAME = 5; // Nachholen begrenzen (z. B. nach Tab-Wechsel)

  // Die Hülle darf die Zeit nutzen, der Kern nicht.
  const optionen = (freigeschaltet) => ({ raum: location.hash === "#muster" ? Kern.MUSTERRAUM : undefined, freigeschaltet }); // index.html#muster: Raum mit allen Gegnermustern
  let eigene = Speicher.laden(); // meine Freischaltungen aus dem localStorage (im Koop speichere ich nur diese plus die neu erspielten, #20)
  let zustand = Kern.neuesSpiel(Date.now() % 2147483647, optionen(eigene));
  const dpr = Zeichnen.anpassen(leinwand, zustand.raum);

  // Zurücksetzen (nur auf dem Titelbildschirm): erst fragen (R oder Knopf), beim zweiten Mal löschen. Enter/Start bricht ab.
  const huelle = { frageZuruecksetzen: false };
  const knopf = document.getElementById("zuruecksetzen");
  function zuruecksetzen() {
    if (zustand.phase !== "titel") return;
    if (!huelle.frageZuruecksetzen) {
      huelle.frageZuruecksetzen = true;
    } else {
      Speicher.loeschen();
      eigene = [];
      zustand = Kern.neuesSpiel(Date.now() % 2147483647, optionen([]));
      huelle.frageZuruecksetzen = false;
    }
    knopfAnzeigen();
  }
  function knopfAnzeigen() {
    if (!knopf) return;
    knopf.style.display = zustand.phase === "titel" ? "block" : "none";
    knopf.textContent = huelle.frageZuruecksetzen ? "Wirklich löschen?" : "Zurücksetzen";
  }
  window.addEventListener("keydown", (e) => {
    if (e.code === "KeyR" && !e.repeat) zuruecksetzen();
    else if (["Enter", "NumpadEnter", "Space", "Escape"].includes(e.code)) huelle.frageZuruecksetzen = false;
  });
  if (knopf) knopf.addEventListener("click", zuruecksetzen);

  // Am Ende eines Runs (Übergang nach "vorbei" oder "sieg") alles Freigeschaltete speichern.
  const lauftAus = (z) => z.phase === "vorbei" || z.phase === "sieg";
  function speichereBeiEnde(vorher, nachher) {
    if (!lauftAus(vorher) && lauftAus(nachher)) {
      eigene = Kern.zuSpeichern(eigene, nachher);
      Speicher.speichern(eigene);
    }
  }

  let letzteZeit = null;
  let rest = 0; // Akkumulator in ms

  function frame(jetzt) {
    if (letzteZeit === null) letzteZeit = jetzt;
    rest += jetzt - letzteZeit;
    letzteZeit = jetzt;

    let ticks = 0;
    while (rest >= TICK_MS && ticks < MAX_TICKS_PRO_FRAME) {
      const vorher = zustand;
      zustand = Kern.tick(zustand, eingaben(zustand));
      speichereBeiEnde(vorher, zustand);
      rest -= TICK_MS;
      ticks++;
    }
    if (rest >= TICK_MS) rest = 0; // Rückstand verwerfen

    if (zustand.phase !== "titel") huelle.frageZuruecksetzen = false;
    knopfAnzeigen();
    Zeichnen.zeichne(ctx, zustand, dpr, huelle);
    requestAnimationFrame(frame);
  }
  knopfAnzeigen();
  Zeichnen.zeichne(ctx, zustand, dpr, huelle); // sofort ein erstes Bild
  requestAnimationFrame(frame);
})();
