// Spiel: Hülle mit Spielschleife (fester Takt), verbindet Eingabe, Kern und Zeichnen.
(function () {
  // Ältere Safari-Versionen (iOS/iPadOS vor 16) kennen roundRect nicht: einfacher Ersatz mit einem Radius.
  if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, b, h, r) {
      r = Math.max(0, Math.min(Array.isArray(r) ? r[0] || 0 : r || 0, Math.abs(b) / 2, Math.abs(h) / 2));
      this.moveTo(x + r, y);
      this.arcTo(x + b, y, x + b, y + h, r);
      this.arcTo(x + b, y + h, x, y + h, r);
      this.arcTo(x, y + h, x, y, r);
      this.arcTo(x, y, x + b, y, r);
      this.closePath();
    };
  }
  // Fehlen Teile (Dateien aus verschiedenen Ständen im Browser-Zwischenspeicher), zeigt Fehler.js einen Hinweis und das Spiel startet nicht.
  if (Fehler.pruefeStand({ Kern: typeof Kern === "undefined" ? undefined : Kern, Gleichschritt: typeof Gleichschritt === "undefined" ? undefined : Gleichschritt,
    Eingabe: typeof Eingabe === "undefined" ? undefined : Eingabe, Speicher: typeof Speicher === "undefined" ? undefined : Speicher,
    Bilder: typeof Bilder === "undefined" ? undefined : Bilder, Zeichnen: typeof Zeichnen === "undefined" ? undefined : Zeichnen,
    Kamera: typeof Kamera === "undefined" ? undefined : Kamera })) return;
  const leinwand = document.getElementById("leinwand");
  const ctx = leinwand.getContext("2d");
  const eingaben = Eingabe.starten(window, leinwand);

  // Töne (#49, js/ton.js): fehlt die Datei oder der Browser Audio, läuft das Spiel einfach still weiter.
  const ton = typeof Ton === "undefined" ? null : Ton.starten(window);
  // Musik (#50, js/musik.js): Schleife je Schule, Bossmusik, Jingles; M (Ton) schaltet sie mit stumm.
  const musik = typeof Musik === "undefined" ? null : Musik.starten(window, ton);

  const TICK_MS = 1000 / Kern.TICKS_PRO_SEKUNDE;
  const MAX_TICKS_PRO_FRAME = 5; // Nachholen begrenzen (z. B. nach Tab-Wechsel)

  // Die Hülle darf die Zeit nutzen, der Kern nicht.
  const optionen = (freigeschaltet, aussehen, modus, lauf) => ({ raum: location.hash === "#muster" ? Kern.MUSTERRAUM : location.hash === "#funktionator" ? Kern.FUNKTIONATOR_RAUM : undefined, /* #85: Testraum mit dem Funktionator */ freigeschaltet, aussehen, modus, // #83: Easy Mode
    lauf: lauf || Lauf.zufall(Date.now()), // #103: zufällig, Tageslauf oder eigener Seed
    figur: [0, 1].map((k) => aussehen[k] || k + 1) }); // #48: die gewählte Figur (gespeichert als Aussehen) bringt auch ihre Startwerte mit; ohne Eintrag Figur 1 und im Koop 2 // index.html#muster: Raum mit allen Gegnermustern
  let eigene = Speicher.laden(); // meine Freischaltungen aus dem localStorage (im Koop speichere ich nur diese plus die neu erspielten, #20)
  let zustand = Kern.neuesSpiel(Date.now() % 2147483647, optionen(eigene, Speicher.ladenAussehen(), Speicher.ladenModus())); // zuletzt gewählte Figur (#35) und Modus (#83)
  let dpr = Zeichnen.anpassen(leinwand, zustand.raum);
  // Vollbild (#79): wird die Leinwand größer angezeigt als ihre Spielgröße, mit mehr Pixeln zeichnen (scharf statt hochgezogen).
  let faktor = 1;
  function schaerfeAnpassen() {
    const f = Vollbild.faktor(leinwand.getBoundingClientRect().width, Zeichnen.groesse(zustand.raum).breite);
    const neu = (window.devicePixelRatio || 1) * f;
    if (f === faktor && Math.abs(neu - dpr) < 1e-9) return;
    faktor = f;
    dpr = Zeichnen.anpassen(leinwand, zustand.raum, f);
  }
  if (typeof Vollbild !== "undefined") {
    Vollbild.starten(window, () => requestAnimationFrame(schaerfeAnpassen)); // erst nach dem Umbau des Layouts messen
    window.addEventListener("resize", schaerfeAnpassen);
    schaerfeAnpassen();
  }
  // Debug-Modus (#94, js/debug.js): Levelauswahl zum Testen, aus bis #debug in der Adresse steht oder auf dem Titel „debug“ getippt wird
  const debug = typeof Debug === "undefined" ? null : Debug.starten(window, leinwand, { seed: () => Date.now() % 2147483647, eigene: () => eigene });
  Fehler.zustandLiefern(() => zustand); // für den Fehlerkasten und den Fehlerbericht
  if (typeof Meldung !== "undefined") Meldung.starten(window, () => zustand); // Meldekasten neben dem Spiel (#54)

  // Zurücksetzen (nur auf dem Titelbildschirm): erst fragen (R oder Knopf), beim zweiten Mal löschen. Enter/Start bricht ab.
  const huelle = { frageZuruecksetzen: false, werte: false }; // werte: Werte-Übersicht (#41) offen (Tab gehalten oder Knopf getippt)
  const knopf = document.getElementById("zuruecksetzen");
  function zuruecksetzen() {
    if (zustand.phase !== "titel") return;
    if (!huelle.frageZuruecksetzen) {
      huelle.frageZuruecksetzen = true;
    } else {
      Speicher.loeschen();
      eigene = [];
      zustand = Kern.neuesSpiel(Date.now() % 2147483647, optionen([], zustand.spieler.map((s) => s.aussehen), zustand.modus, Kern.festerLauf(zustand.lauf) ? zustand.lauf : null)); // die Figurwahl und der Modus (#83) bleiben beim Zurücksetzen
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
    if (e.code === "KeyR" && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) zuruecksetzen(); // Strg+R lädt nur neu
    else if (["Enter", "NumpadEnter", "Space", "Escape"].includes(e.code)) huelle.frageZuruecksetzen = false;
  });
  if (knopf) knopf.addEventListener("click", zuruecksetzen);

  // Einstellungen (#106) und Lauf wählen (#103): Fenster über dem Spiel; solange eines offen ist, steht das Spiel (siehe schritt)
  const einstellKnopf = document.getElementById("einstellungen-knopf"), laufKnopf = document.getElementById("lauf-knopf");
  if (einstellKnopf) einstellKnopf.addEventListener("click", () => Einstellungen.oeffnen());
  if (laufKnopf) laufKnopf.addEventListener("click", () => Lauf.oeffnen((lauf) => { // auf den Titel mit diesem Lauf: Figur wählen, starten
    if (debug) debug.an = false; // sonst startete der Debug-Modus sein eigenes Level
    zustand = Kern.neuesSpiel(lauf.seed, optionen(eigene, zustand.spieler.map((s) => s.aussehen), Speicher.ladenModus(), lauf));
  }, zustand.phase === "spiel" || zustand.phase === "pause" || zustand.phase === "levelup"));
  for (const k of [einstellKnopf, laufKnopf]) if (k) for (const n of ["keydown", "keyup"]) k.addEventListener(n, (e) => { if (["Enter", "Space", "NumpadEnter"].includes(e.code)) e.stopPropagation(); }); // der Knopf startet nicht zugleich das Spiel

  // Werte-Übersicht (#41): Tab halten zeigt sie (kein Fokuswechsel), Loslassen und Fensterwechsel blenden sie aus; auf dem iPad schaltet der Knopf um.
  window.addEventListener("keydown", (e) => {
    if (e.code !== "Tab") return;
    e.preventDefault();
    huelle.werte = true;
  });
  window.addEventListener("keyup", (e) => {
    if (e.code !== "Tab") return;
    e.preventDefault();
    huelle.werte = false;
  });
  window.addEventListener("blur", () => { huelle.werte = false; });
  const werteKnopf = document.getElementById("werte-knopf");
  if (werteKnopf) werteKnopf.addEventListener("click", () => { huelle.werte = !huelle.werte; });

  // Sofort speichern, sobald eine Freischaltung dazukommt (nicht erst am Run-Ende): Wird das Fenster mitten im Run geschlossen,
  // bleibt sie erhalten. Gespeichert werden nur meine eigenen plus die neu erspielten (#20: keine geschenkten vom Mitspieler);
  // der Speicher vereinigt zusätzlich mit dem schon Gespeicherten (siehe Speicher.speichern).
  function speichereNeues(vorher, nachher) {
    const n = (nachher.neuFreigeschaltet || []).length;
    if (n > (vorher.neuFreigeschaltet || []).length) {
      eigene = Kern.zuSpeichern(eigene, nachher);
      Speicher.speichern(eigene);
    }
  }

  // Boss Rush geschafft (#96): mit der Bestzeit vergleichen und sie merken (nicht im Debug-Modus). huelle.bestzeit gilt für den Ergebnis-Bildschirm.
  function bossRushErgebnis(vorher, nachher) {
    if (!(nachher.bossRush && nachher.bossRush.fertig) || (vorher.bossRush && vorher.bossRush.fertig)) return;
    huelle.bestzeit = debug && debug.an ? { debug: true } : Speicher.merkeBossRush(nachher.modus, nachher.bossRush.figuren, nachher.bossRush.ticks);
  }

  let letzteZeit = null;
  let rest = 0; // Akkumulator in ms
  const halt = Wucht.neuePause(); // Trefferwucht (#102): bei harten Treffern steht das Bild einen Augenblick

  function frame(jetzt) {
    if (Fehler.angehalten) return; // nach einem Fehler steht die Schleife (der Kasten ist sichtbar)
    try {
      schritt(jetzt);
    } catch (fehler) {
      Fehler.melden(fehler);
      return;
    }
    requestAnimationFrame(frame);
  }

  function schritt(jetzt) {
    if (letzteZeit === null) letzteZeit = jetzt;
    rest += jetzt - letzteZeit;
    letzteZeit = jetzt;
    if (Einstellungen.offen) rest = 0; // ein Fenster ist offen: das Spiel steht

    let ticks = 0;
    while (rest >= TICK_MS && ticks < MAX_TICKS_PRO_FRAME) {
      const vorher = zustand;
      const ein = eingaben(zustand);
      huelle.zeiger = ein.map((e) => e.zeiger || null); // Blickrichtung zur Maus (#37, nur Anzeige)
      zustand = Kern.tick(zustand, ein);
      if (debug) zustand = debug.nachTick(vorher, zustand); // #94: ohne Debug-Modus unverändert
      speichereNeues(vorher, zustand);
      bossRushErgebnis(vorher, zustand);
      if (ton) ton.abspielen(Ton.ereignisse(vorher, zustand)); // Töne aus dem Vergleich alt/neu (der Kern weiß nichts davon)
      if (zustand.phase === "titel" && zustand.spieler.some((s, k) => s.aussehen !== vorher.spieler[k].aussehen)) Speicher.speichernAussehen(zustand.spieler.map((s) => s.aussehen)); // Figurwahl merken (#35, #48: die Figur ist das Aussehen)
      if (zustand.phase === "titel" && zustand.modus !== vorher.modus) Speicher.speichernModus(zustand.modus); // Easy Mode merken (#83)
      rest -= TICK_MS;
      ticks++;
      if (!Einstellungen.ruhig()) { const ms = halt(vorher, zustand, jetzt); if (ms > 0) { rest = -ms; break; } } // #102
    }
    if (rest >= TICK_MS) rest = 0; // Rückstand verwerfen

    if (musik) musik.schritt(zustand, jetzt); // Musik folgt dem Zustand (nur Hülle, der Kern weiß nichts davon)
    if (zustand.phase !== "titel") huelle.frageZuruecksetzen = false;
    knopfAnzeigen();
    huelle.eigene = eigene; // meine Freischaltungen (für „neu freigeschaltet“ nur für mich)
    Zeichnen.zeichne(ctx, zustand, dpr, huelle);
    if (debug) debug.zeichne(ctx, zustand, dpr);
  }
  knopfAnzeigen();
  huelle.eigene = eigene;
  Zeichnen.zeichne(ctx, zustand, dpr, huelle); // sofort ein erstes Bild
  requestAnimationFrame(frame);
})();
