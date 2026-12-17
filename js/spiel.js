// Spiel: Hülle mit Spielschleife (fester Takt), verbindet Eingabe, Kern und Zeichnen.
(function () {
  const leinwand = document.getElementById("leinwand");
  const ctx = leinwand.getContext("2d");
  const eingaben = Eingabe.starten(window, leinwand);

  const TICK_MS = 1000 / Kern.TICKS_PRO_SEKUNDE;
  const MAX_TICKS_PRO_FRAME = 5; // Nachholen begrenzen (z. B. nach Tab-Wechsel)

  // Die Hülle darf die Zeit nutzen, der Kern nicht.
  let zustand = Kern.neuesSpiel(Date.now() % 2147483647, { raum: location.hash === "#muster" ? Kern.MUSTERRAUM : undefined }); // index.html#muster: Raum mit allen Gegnermustern
  const dpr = Zeichnen.anpassen(leinwand, zustand.raum);

  let letzteZeit = null;
  let rest = 0; // Akkumulator in ms

  function frame(jetzt) {
    if (letzteZeit === null) letzteZeit = jetzt;
    rest += jetzt - letzteZeit;
    letzteZeit = jetzt;

    let ticks = 0;
    while (rest >= TICK_MS && ticks < MAX_TICKS_PRO_FRAME) {
      zustand = Kern.tick(zustand, eingaben(zustand));
      rest -= TICK_MS;
      ticks++;
    }
    if (rest >= TICK_MS) rest = 0; // Rückstand verwerfen

    Zeichnen.zeichne(ctx, zustand, dpr);
    requestAnimationFrame(frame);
  }
  Zeichnen.zeichne(ctx, zustand, dpr); // sofort ein erstes Bild
  requestAnimationFrame(frame);
})();
