// Eingabe: Tastatur und Maus → Eingaben im Format des Kerns.
const Eingabe = {
  // Beginnt auf Fenster und Leinwand zu lauschen; liefert eine Funktion, die pro Aufruf
  // das aktuelle Eingaben-Array gibt: [ { oben, unten, links, rechts, ziel, werfen, schlagen, pause, bestaetigen, aktiv, rolle, notfall, wahl } ]
  starten(fenster, leinwand, ich = 0) {
    const spieltasten = { KeyW: "oben", KeyS: "unten", KeyA: "links", KeyD: "rechts", "Aktion:werfen": "werfen", "Aktion:schlagen": "schlagen" };
    const belegt = (code) => (typeof Einstellungen !== "undefined" ? Einstellungen.uebersetze(code) : code); // #106: eigene Tasten -> Standardtasten, nur für Spielaktionen
    const gedrueckt = { oben: false, unten: false, links: false, rechts: false, werfen: false, schlagen: false };
    // Ziel, Tippziel und Zeiger sind Punkte auf dem Bildschirm (Spielkoordinaten ohne Kamera); erst beim Abholen kommt der Kameraversatz
    // des zuletzt gezeichneten Bildes dazu (#82): Zieht die Kamera weiter, während die Maus still steht, zielt die Figur auf den Punkt, der jetzt darunter liegt.
    let ziel = null; // Mauszeiger
    let tippZiel = null; // angetippter Punkt, gilt nur für einen Tick
    let zeiger = null; // Zielpunkt samt Zeit der letzten Bewegung/des letzten Tippens (#37: nur für die Blickrichtung in der Anzeige)
    const inWelt = (p) => (p && typeof Kamera !== "undefined" ? Kamera.zuWelt(p, Zeichnen.kamera) : p);
    let blick = { x: 1, y: 0 }; // letzte Laufrichtung (am Anfang: nach rechts)
    let pause = false; // Esc wurde gedrückt und ist noch nicht abgeholt
    let aktiv = false; // Leertaste oder Knopf „Fähigkeit“ (#42): löst die aktive Fähigkeit aus; gilt nur für einen Tick
    let rolle = false; // Shift oder Knopf „Rolle“ (#53): Ausweichrolle; gilt nur für einen Tick
    let notfall = false; // Taste Q oder Knopf „Notfall“ (#58): Notfallknopf; gilt nur für einen Tick
    let bestaetigen = false; // Enter oder Leertaste wurde gedrückt und ist noch nicht abgeholt
    let wahl = null; // Taste 1/2/3 oder Klick auf eine Wahlkarte (0, 1, 2); gilt nur für einen Tick
    let figurenwahl = false; // Taste F oder Knopf nach dem Run (#48): zurück zum Titel mit der Figurenwahl; gilt nur für einen Tick
    let easyUmschalten = false; // Taste E oder Tippen auf den Schalter „Easy Mode“ auf dem Titel (#83); gilt nur für einen Tick
    let nachsitzen = false; // Taste N oder Knopf auf dem Sieg-Bildschirm (#113): Dark Mode; gilt nur für einen Tick
    let bossRush = false; // Taste B oder Knopf auf dem Sieg-Bildschirm (#96): Boss Rush; gilt nur für einen Tick
    let figurWechsel = 0; // Pfeil links (-1) / rechts (+1) auf dem Titelbildschirm: Figur wechseln (#35); gilt nur für einen Tick
    let klick = null; // letzter Klick (Spielkoordinaten), noch nicht abgeholt: ob er einer Wahlkarte gilt, entscheidet `eingaben` mit dem Zustand, für den es die Eingabe erzeugt
    const geklickt = { werfen: false, schlagen: false }; // auch ein sehr kurzer Klick zählt für den nächsten Tick

    // Merkt sich für eine Spieltaste, ob sie gedrückt (true) oder losgelassen (false) ist.
    function taste(e, wert) {
      const richtung = spieltasten[belegt(e.code)];
      if (!richtung) return;
      if (wert && e.repeat && (richtung === "werfen" || richtung === "schlagen")) return; // nach der Wahlphase feuert eine gehaltene Taste nicht von selbst weiter
      gedrueckt[richtung] = wert;
      e.preventDefault();
    }
    fenster.addEventListener("keydown", (e) => {
      if (e.code === "Escape" && !e.repeat) pause = true;
      const ziffer = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[e.code];
      if (ziffer !== undefined && !e.repeat) wahl = ziffer;
      if (["ArrowLeft", "ArrowRight", "KeyA", "KeyD"].includes(e.code) && !e.repeat) figurWechsel = e.code === "ArrowLeft" || e.code === "KeyA" ? -1 : 1; // Titel: Figur wählen (A/D wie beim Laufen)
      const code = belegt(e.code);
      if ((code === "ShiftLeft" || code === "ShiftRight") && !e.repeat) rolle = true; // Ausweichrolle (#53)
      if (code === "KeyQ" && !e.repeat) notfall = true; // Notfallknopf (#58)
      if (e.code === "KeyF" && !e.repeat) figurenwahl = true; // nach dem Run: zurück zur Figurenwahl (#48)
      if (e.code === "KeyB" && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) bossRush = true; // Sieg-Bildschirm: Boss Rush (#96); sonst tut B nichts
      if (e.code === "KeyN" && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) nachsitzen = true; // Sieg-Bildschirm: Dark Mode (#113); sonst tut N nichts
      if (e.code === "KeyE" && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) easyUmschalten = true; // Titel: Easy Mode an/aus (#83); sonst tut E nichts
      if (["Enter", "NumpadEnter", "Space"].includes(e.code)) {
        if (!e.repeat) bestaetigen = true;
        e.preventDefault(); // Leertaste soll die Seite nicht scrollen
      }
      if (code === "Space") { if (!e.repeat) aktiv = true; e.preventDefault(); } // Leertaste (oder die eigene Taste): auf dem Titel startet sie das Spiel (bestaetigen), im Lauf löst sie die Fähigkeit aus (Kern)
      taste(e, true);
    });
    fenster.addEventListener("keyup", (e) => taste(e, false));

    // Maus: Position auf der Leinwand → Spielkoordinaten auf dem Bildschirm (auch wenn die Leinwand verkleinert angezeigt wird)
    function auswerten(e) {
      const rand = leinwand.getBoundingClientRect();
      const massstab = parseFloat(leinwand.style.width) / rand.width;
      return Zeichnen.spielKoordinaten((e.clientX - rand.left) * massstab, (e.clientY - rand.top) * massstab);
    }
    leinwand.addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse") {
        ziel = auswerten(e);
        zeiger = { x: ziel.x, y: ziel.y, zeit: Date.now() };
      }
    });
    // Linke Taste = werfen, rechte Taste = schlagen (nur echte Maus, nicht die Mausklicks, die Touch zusätzlich meldet)
    const maustasten = { 0: "werfen", 2: "schlagen" };
    leinwand.addEventListener("pointerdown", (e) => {
      klick = auswerten(e); // gilt in der Wahlphase einer Karte, sonst dem Werfen/Schlagen (siehe `eingaben`)
      if (e.pointerType === "mouse") {
        if (!maustasten[e.button]) return;
        ziel = auswerten(e);
        zeiger = { x: ziel.x, y: ziel.y, zeit: Date.now() };
        gedrueckt[maustasten[e.button]] = true;
        geklickt[maustasten[e.button]] = true;
      } else {
        // Finger auf dem Spielfeld: einmal zum angetippten Punkt werfen
        tippZiel = auswerten(e);
        zeiger = { x: tippZiel.x, y: tippZiel.y, zeit: Date.now() }; // beim Werfen per Tippen: Blick zur Wurfrichtung
        geklickt.werfen = true;
      }
    });
    fenster.addEventListener("pointerup", (e) => {
      if (e.pointerType === "mouse" && maustasten[e.button]) gedrueckt[maustasten[e.button]] = false;
    });

    // Touch: Knöpfe auf dem Bildschirm (im HTML mit data-knopf="werfen" usw.)
    const dokument = leinwand.ownerDocument;
    fenster.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse") dokument.body.classList.add("touch"); // Knöpfe zeigen
    });
    // Steuerkreuz: Der Finger bestimmt die Richtung; am Rand zwischen zwei Richtungen läuft die Figur schräg.
    const kreuz = dokument.querySelector("[data-kreuz]");
    function kreuzLesen(e) {
      const r = kreuz.getBoundingClientRect();
      const dx = (e.clientX - r.left) / r.width - 0.5;
      const dy = (e.clientY - r.top) / r.height - 0.5;
      const tot = 0.12; // kleine Mitte = keine Richtung
      gedrueckt.links = dx < -tot;
      gedrueckt.rechts = dx > tot;
      gedrueckt.oben = dy < -tot;
      gedrueckt.unten = dy > tot;
    }
    function kreuzLoslassen() {
      gedrueckt.oben = gedrueckt.unten = gedrueckt.links = gedrueckt.rechts = false;
    }
    if (kreuz) {
      kreuz.addEventListener("pointerdown", (e) => {
        kreuz.setPointerCapture(e.pointerId);
        kreuzLesen(e);
      });
      kreuz.addEventListener("pointermove", (e) => {
        if (kreuz.hasPointerCapture(e.pointerId)) kreuzLesen(e);
      });
      for (const ereignis of ["pointerup", "pointercancel", "pointerleave"]) {
        kreuz.addEventListener(ereignis, (e) => {
          if (ereignis === "pointerleave" && kreuz.hasPointerCapture(e.pointerId)) return;
          kreuzLoslassen();
        });
      }
    }
    // Werfen und Schlagen: gedrückt halten wie die Maustasten; Pause zählt einmal.
    for (const knopf of dokument.querySelectorAll("[data-knopf]")) {
      const name = knopf.dataset.knopf;
      knopf.addEventListener("pointerdown", (e) => {
        knopf.setPointerCapture(e.pointerId);
        if (name === "pause") pause = true;
        else if (name === "aktiv") aktiv = true;
        else if (name === "rolle") rolle = true;
        else if (name === "notfall") notfall = true;
        else {
          gedrueckt[name] = true;
          geklickt[name] = true;
        }
      });
      for (const ereignis of ["pointerup", "pointercancel", "pointerleave"]) {
        knopf.addEventListener(ereignis, (e) => {
          if (ereignis === "pointerleave" && knopf.hasPointerCapture(e.pointerId)) return;
          if (name !== "pause" && name !== "aktiv" && name !== "rolle" && name !== "notfall") gedrueckt[name] = false;
        });
      }
    }
    leinwand.addEventListener("contextmenu", (e) => e.preventDefault()); // kein Menü bei Rechtsklick

    // Fensterwechsel: alles loslassen, sonst läuft die Figur weiter.
    fenster.addEventListener("blur", () => {
      for (const r in gedrueckt) gedrueckt[r] = false;
    });

    // `zustand` ist der aktuelle Spielzustand: Ohne Maus zielen Werfen/Schlagen von der Figur aus in Blickrichtung.
    return function eingaben(zustand) {
      // Wahlphase: ein Klick oder Tippen auf eine Karte wählt sie und wirft nicht. Entschieden wird mit dem Zustand,
      // für den diese Eingabe erzeugt wird (nicht mit dem vom vorigen Tick: der Klick kann die ersten Frames der Wahlphase treffen).
      const karten = zustand && zustand.phase === "levelup" ? Zeichnen.eigeneAuswahl(zustand, ich) : null; // Koop: eigene Figur (#19)
      const klick0 = klick;
      if (klick && karten) {
        const px = klick.x * Zeichnen.KACHEL_B, py = klick.y * Zeichnen.KACHEL_H + Zeichnen.WAND_H; // Spielkoordinaten → zurück in px
        const treffer = Zeichnen.wahlkartenRechtecke(zustand.raum, karten.length)
          .findIndex((r) => px >= r.x && px <= r.x + r.b && py >= r.y && py <= r.y + r.h);
        if (treffer >= 0) wahl = treffer;
        geklickt.werfen = geklickt.schlagen = gedrueckt.werfen = gedrueckt.schlagen = false;
        tippZiel = null;
      }
      klick = null;
      if (karten && Zeichnen.kartenSperre(zustand, ich) > 0) wahl = null; // Klicksperre (#93): frisch erschienene Karten nehmen noch nichts an
      // Titelbildschirm (#48): Pfeiltasten und A/D wechseln die Figur; ein Klick oder Tippen auf eine Karte wählt genau diese und startet nicht.
      // Nach dem Run: Klick oder Tippen auf den Knopf "Figur wählen" geht zurück zur Wahl.
      let wechsel = zustand && zustand.phase === "titel" ? figurWechsel : 0;
      let figurNr = 0;
      let wahlKnopf = false;
      if (klick0 && zustand && (zustand.phase === "titel" || zustand.phase === "vorbei" || zustand.phase === "sieg")) {
        const px = klick0.x * Zeichnen.KACHEL_B, py = klick0.y * Zeichnen.KACHEL_H + Zeichnen.WAND_H;
        const drin = (r) => px >= r.x && px <= r.x + r.b && py >= r.y && py <= r.y + r.h;
        const treffer = zustand.phase === "titel" ? Zeichnen.figurwahlRechtecke().findIndex(drin) : -1;
        const knopf = zustand.phase !== "titel" && zustand.sperre === 0 && zustand.spieler.length === 1 && !Zeichnen.bossRushAngebot(zustand) && drin(Zeichnen.figurenwahlKnopf(zustand.raum)); // mit Boss Rush: siegKnoepfe, siehe unten
        const easyKnopf = zustand.phase === "titel" && drin(Zeichnen.easyKnopf(zustand.raum)); // #83: Schalter „Easy Mode“ schaltet um und startet nicht
        if (easyKnopf) easyUmschalten = true;
        if (treffer >= 0 || knopf || easyKnopf) {
          figurNr = treffer + 1;
          wahlKnopf = knopf;
          geklickt.werfen = geklickt.schlagen = gedrueckt.werfen = gedrueckt.schlagen = false;
          tippZiel = null;
        }
      }
      // Sieg-Bildschirm mit Boss Rush (#96, #113): nur die Knöpfe zählen, ein Klick daneben (oder während der Sperre) tut nichts. Der Kern bekommt "wahl" (siehe Kern.BOSSRUSH.eingabe).
      if (zustand && Zeichnen.bossRushAngebot(zustand)) {
        wahl = null; // die Ziffern gehören hier nicht zu einer Karte
        geklickt.werfen = geklickt.schlagen = gedrueckt.werfen = gedrueckt.schlagen = false;
        tippZiel = null;
        if (klick0) {
          const px = klick0.x * Zeichnen.KACHEL_B, py = klick0.y * Zeichnen.KACHEL_H + Zeichnen.WAND_H;
          const treffer = zustand.sperre === 0 ? Zeichnen.siegKnoepfe(zustand).find((r) => px >= r.x && px <= r.x + r.b && py >= r.y && py <= r.y + r.h) : null;
          if (treffer && treffer.art === "neu") bestaetigen = true;
          if (treffer && treffer.art === "bossrush") bossRush = true;
          if (treffer && treffer.art === "dunkel") nachsitzen = true;
          if (treffer && treffer.art === "figur") wahlKnopf = true;
        }
        if (bossRush && zustand.sperre === 0) wahl = Kern.BOSSRUSH.eingabe;
        if (nachsitzen && zustand.sperre === 0) wahl = Kern.DUNKEL.WERTE.eingabe;
      }
      bossRush = nachsitzen = false;
      if (klick0 && zustand && zustand.szene) bestaetigen = true; // Aufwach-Szene (#113): ein Klick geht weiter
      figurWechsel = 0;
      // Wahlphase (auch beim Warten auf den Mitspieler): Maus, Knöpfe und Tippen werfen/schlagen nicht, und eine jetzt gehaltene
      // Taste feuert nach der Wahlphase nicht sofort (wer weiter feuern will, drückt neu).
      if (zustand && zustand.phase === "levelup") {
        geklickt.werfen = geklickt.schlagen = gedrueckt.werfen = gedrueckt.schlagen = false;
        tippZiel = null;
      }
      const dx = (gedrueckt.rechts ? 1 : 0) - (gedrueckt.links ? 1 : 0);
      const dy = (gedrueckt.unten ? 1 : 0) - (gedrueckt.oben ? 1 : 0);
      if (dx !== 0 || dy !== 0) blick = { x: dx, y: dy };
      const figur = zustand && zustand.spieler && zustand.spieler[ich];
      const blickZiel = figur ? { x: figur.x + blick.x, y: figur.y + blick.y } : null;
      const e = { ...gedrueckt, ziel: inWelt(tippZiel || ziel) || blickZiel, pause, bestaetigen, aktiv, rolle, notfall, zeiger: zeiger && { ...inWelt(zeiger), zeit: zeiger.zeit } };
      if (wahl !== null) e.wahl = wahl;
      if (wechsel) e.figur = wechsel;
      if (figurNr > 0) e.figurNr = figurNr;
      if (figurenwahl || wahlKnopf) e.figurenwahl = true;
      if (easyUmschalten && zustand && zustand.phase === "titel") e.easyUmschalten = true; // #83
      easyUmschalten = false;
      figurenwahl = false;
      wahl = null;
      tippZiel = null;
      // Auf Titel-, „Run vorbei“- und Sieg-Bildschirm zählt nur ein neuer Klick, nicht eine noch gehaltene Taste.
      if (zustand && (zustand.phase === "titel" || zustand.phase === "vorbei" || zustand.phase === "sieg")) e.werfen = e.schlagen = false;
      e.werfen = e.werfen || geklickt.werfen;
      e.schlagen = e.schlagen || geklickt.schlagen;
      pause = bestaetigen = aktiv = rolle = notfall = false; // Esc, Enter und Leertaste zählen nur für einen Tick
      geklickt.werfen = geklickt.schlagen = false;
      if (Zeichnen.abgangLaeuft && zustand && zustand.phase === "spiel") return [{ ziel: e.ziel, zeiger: e.zeiger, pause: e.pause }]; // die Figur geht gerade die Treppe hinunter (#89)
      return [e];
    };
  },
};

if (typeof module !== "undefined") module.exports = Eingabe;
