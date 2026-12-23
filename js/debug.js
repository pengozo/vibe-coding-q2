// Debug-Modus (#94): Levelauswahl zum Testen. Normal ist er aus und unsichtbar. Einschalten: Adresse mit #debug oder das Wort „debug“ tippen
// (auf dem Titelbild nochmal: aus; im laufenden Spiel: zurück zum Titelbild mit der Levelauswahl, denn auf der Lernplattform startet schon der erste Klick ins Bild das Spiel); er wird nicht gespeichert. Nur im Offline-Spiel (js/spiel.js); das Online-Paket enthält diese Datei nicht.
// Was in einem Level zur Ausrüstung gehört, rechnet der Kern (Kern.debugAusruestung); hier stehen nur Schalter, Auswahl und Anzeige.
const Debug = (function () {
  const K = typeof Kern !== "undefined" ? Kern : require("./kern.js");
  const WORT = ["KeyD", "KeyE", "KeyB", "KeyU", "KeyG"];
  const TIPP_PAUSE = 2000; // ms, die zwischen zwei Buchstaben höchstens vergehen dürfen
  const RUSH_KNOPF = { x: 1096, y: 397, b: 172, h: 26 }; // Boss Rush (#96): kleiner Knopf rechts in der Kopfzeile, dazu Taste 0
  // Dark Mode (#113): kleine Knöpfe in der Kopfzeile, dazu Taste N (der Reihe nach)
  const NACHT = [["D1", { dunkel: 0 }], ["D2", { dunkel: 1 }], ["D3", { dunkel: 2 }], ["D4", { dunkel: 3 }], ["B1", { dunkel: 0, boss: true }], ["B2", { dunkel: 1, boss: true }], ["B3", { dunkel: 2, boss: true }], ["B4", { dunkel: 3, boss: true }], ["Schule", { dunkel: "ende" }]]
    .map(([text, level], k) => ({ text, level, x: 700 + k * 42, y: 397, b: k === 8 ? 52 : 38, h: 26 }));
  const BREITE = 1280, RAND = 12, LUECKE = 6, GRUPPE = 16; // px (Spielbild); schmal genug für 14 Knöpfe (mit dem Mathe-Finale, #97), jeder mindestens 80 px breit

  // Knöpfe der Levelauswahl (Rechtecke in px, Reihenfolge wie Kern.debugLevel): eine Reihe unter den Figurkarten, zwischen zwei Schulen etwas mehr Abstand.
  function rechtecke(liste) {
    const schulen = liste.length ? liste[liste.length - 1].schule : 0;
    const b = (BREITE - 2 * RAND - (liste.length - 1 - schulen) * LUECKE - schulen * GRUPPE) / Math.max(1, liste.length);
    let x = RAND;
    return liste.map((l, k) => {
      if (k > 0) x += b + (l.schule !== liste[k - 1].schule ? GRUPPE : LUECKE);
      return { x, y: 426, b, h: 62 };
    });
  }

  // optionen: seed() -> neuer Seed, eigene() -> meine gespeicherten Freischaltungen (für den normalen Titel nach einem Debug-Run)
  function starten(fenster, leinwand, optionen) {
    const liste = K.debugLevel();
    let rush = false; // Boss Rush (#96) markiert statt eines Levels
    let nacht = -1; // Dark Mode (#113) markiert: Stelle in NACHT
    let nr = 0; // markiertes Level (Stelle in liste)
    let jetzt = null; // Zustand nach dem letzten Tick
    let getippt = 0, zeit = 0; // so viele Buchstaben des Worts sind richtig getippt, wann war der letzte
    let vorWort = null; // der Titel, bevor das Wort begann: D (nächste Figur) und E (Easy Mode) haben dort schon eine Bedeutung
    let umschalten = false;
    const inAdresse = () => ((fenster.location && fenster.location.hash) || "").toLowerCase() === "#debug";
    const aufTitel = () => !!jetzt && jetzt.phase === "titel";

    const d = {
      an: inAdresse(),
      get auswahl() { return nacht >= 0 ? NACHT[nacht].level : rush ? { bossRush: true } : liste[nr]; },

      // Nach jedem Kern.tick: liefert den Zustand, mit dem es weitergeht. Aus: genau der Zustand des Kerns.
      nachTick(vorher, nachher) {
        if (umschalten) {
          umschalten = false;
          if (nachher.phase === "titel") {
            d.an = !d.an;
            nr = 0;
            rush = false; nacht = -1;
            if (vorWort && vorWort.phase === "titel") nachher = vorWort;
          } else { // im Run: abbrechen und zur Levelauswahl
            if (!d.an) { nr = 0; rush = false; nacht = -1; }
            d.an = true;
            const s = nachher.spieler[0];
            return (jetzt = K.neuesSpiel(optionen.seed(), { figur: [s.figur], aussehen: [s.aussehen], freigeschaltet: optionen.eigene(), modus: nachher.modus }));
          }
        }
        if (d.an) nachher = debugSchritt(vorher, nachher);
        return (jetzt = nachher);
      },

      // Über das fertige Spielbild: auf dem Titel die Levelauswahl, sonst das Abzeichen.
      zeichne(ctx, zustand, dpr) {
        if (!d.an) return;
        ctx.save();
        ctx.setTransform(dpr || 1, 0, 0, dpr || 1, 0, 0);
        ctx.textBaseline = "middle";
        if (zustand.phase === "titel") auswahlZeichnen(ctx); else abzeichen(ctx);
        ctx.restore();
      },
    };

    function debugSchritt(vorher, nachher) {
      const ende = vorher.phase === "vorbei" || vorher.phase === "sieg";
      const s = nachher.spieler[0];
      if (nachher.dunkel && (vorher.phase === "sieg" || vorher.dunkel)) return ohneFreischaltung(nachher); // #113: auch der Dark Mode und sein zweiter Versuch laufen weiter
      if (nachher.bossRush && (vorher.phase === "sieg" || vorher.bossRush)) return ohneFreischaltung(nachher); // #96: der Boss Rush nach einem gewonnenen Debug-Run läuft weiter
      const wie = { figur: [s.figur], aussehen: [s.aussehen], freigeschaltet: optionen.eigene(), modus: nachher.modus };
      if (nachher.phase === "spiel" && (vorher.phase === "titel" || ende)) return K.neuesSpiel(optionen.seed(), { ...wie, phase: "spiel", level: d.auswahl }); // nach dem Run: dasselbe Level, neue Ausrüstung
      if (nachher.phase === "titel" && ende) return K.neuesSpiel(optionen.seed(), wie); // nichts aus dem Debug-Run bleibt übrig
      return ohneFreischaltung(nachher);
    }
    // keine Freischaltungen (die Hülle speichert nur, was hier steht)
    function ohneFreischaltung(z) { return z.neuFreigeschaltet && z.neuFreigeschaltet.length > 0 ? { ...z, neuFreigeschaltet: [] } : z; }

    fenster.addEventListener("keydown", (e) => {
      if (e.repeat) return;
      if (!jetzt) return;
      const jetztZeit = e.timeStamp || 0;
      const passt = !e.ctrlKey && !e.altKey && !e.metaKey;
      if (getippt > 0 && jetztZeit - zeit > TIPP_PAUSE) getippt = 0;
      getippt = !passt ? 0 : e.code === WORT[getippt] ? getippt + 1 : e.code === WORT[0] ? 1 : 0;
      zeit = jetztZeit;
      if (getippt === 1) vorWort = jetzt;
      if (getippt === WORT.length) { getippt = 0; umschalten = true; }
      if (!d.an || !passt || !aufTitel()) return;
      const ziffer = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      if (ziffer) { const k = liste.findIndex((l) => l.nr === Number(ziffer[1]) && !l.boss); if (k >= 0) { nr = k; rush = false; nacht = -1; } }
      if (e.code === "Digit0" || e.code === "Numpad0") { rush = true; nacht = -1; } // #96
      if (e.code === "KeyN") nacht = (nacht + 1) % NACHT.length; // #113
      if (e.code === "ArrowUp" || e.code === "ArrowDown") {
        rush = false; nacht = -1;
        nr = (nr + (e.code === "ArrowDown" ? 1 : liste.length - 1)) % liste.length;
        e.preventDefault(); // die Seite soll nicht scrollen
      }
    });
    fenster.addEventListener("hashchange", () => { if (inAdresse()) d.an = true; });
    // Klick oder Tippen auf einen Knopf markiert das Level; derselbe Klick startet das Spiel (wie überall auf dem Titel außer auf den Figurkarten).
    leinwand.addEventListener("pointerdown", (e) => {
      if (!d.an || !aufTitel()) return;
      const rand = leinwand.getBoundingClientRect(), massstab = parseFloat(leinwand.style.width) / rand.width;
      const x = (e.clientX - rand.left) * massstab, y = (e.clientY - rand.top) * massstab;
      const k = rechtecke(liste).findIndex((r) => x >= r.x && x <= r.x + r.b && y >= r.y && y <= r.y + r.h);
      if (k >= 0) { nr = k; rush = false; nacht = -1; }
      const r = RUSH_KNOPF;
      if (x >= r.x && x <= r.x + r.b && y >= r.y && y <= r.y + r.h) { rush = true; nacht = -1; }
      const n = NACHT.findIndex((r) => x >= r.x && x <= r.x + r.b && y >= r.y && y <= r.y + r.h);
      if (n >= 0) nacht = n;
    });

    function auswahlZeichnen(ctx) {
      ctx.fillStyle = "#1a1206";
      ctx.fillRect(0, 392, BREITE, 102); // deckt Stärke, Schwäche und Besonderheit zu
      ctx.fillStyle = "#ff9d2e";
      ctx.fillRect(0, 392, BREITE, 3);
      ctx.fillRect(0, 491, BREITE, 3);
      ctx.textAlign = "center";
      ctx.font = "bold 17px sans-serif";
      ctx.fillText("DEBUG – Level: 1–9 / ↑ ↓ oder Klick, dann Enter. Nichts wird gespeichert. „debug“: aus. Dark (N):", RAND + 340, 410, 670);
      for (const q of NACHT) {
        const an = NACHT[nacht] === q;
        ctx.fillStyle = an ? "#ff9d2e" : q.level.boss || q.level.dunkel === "ende" ? "#5a1f24" : "#2c4a34";
        ctx.fillRect(q.x, q.y, q.b, q.h);
        ctx.fillStyle = an ? "#14161c" : "#ffffff";
        ctx.fillText(q.text, q.x + q.b / 2, q.y + q.h / 2 + 1, q.b - 4);
      }
      const q = RUSH_KNOPF;
      const rot = rush && nacht < 0;
      ctx.fillStyle = rot ? "#ff9d2e" : "#5a1f24";
      ctx.strokeStyle = rot ? "#ffffff" : "#e0606a";
      ctx.lineWidth = rot ? 3 : 2;
      ctx.beginPath();
      ctx.roundRect(q.x, q.y, q.b, q.h, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = rot ? "#14161c" : "#ffffff";
      ctx.fillText("Boss Rush (Taste 0)", q.x + q.b / 2, q.y + q.h / 2 + 1, q.b - 10);
      rechtecke(liste).forEach((r, k) => {
        const l = liste[k], an = k === nr && !rush && nacht < 0, mx = r.x + r.b / 2;
        ctx.fillStyle = an ? "#ff9d2e" : l.boss ? "#5a1f24" : "#3a4150";
        ctx.strokeStyle = an ? "#ffffff" : l.boss ? "#e0606a" : "#cfd3dc";
        ctx.lineWidth = an ? 4 : 2;
        ctx.beginPath();
        ctx.roundRect(r.x, r.y, r.b, r.h, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = an ? "#14161c" : "#ffffff";
        ctx.font = "bold " + (l.boss ? 16 : 20) + "px sans-serif";
        ctx.fillText(l.boss ? "Endgegner" : "Level " + l.nr, mx, r.y + 22, r.b - 8);
        ctx.font = "14px sans-serif";
        const schule = K.SCHULEN[l.schule], kurz = schule.ersteEbene !== undefined ? "Finale" : "S" + (l.schule + 1); // #97: das Mathe-Finale heißt kurz „Finale“
        ctx.fillText(l.boss ? K.GEGNERTYPEN[schule.endgegner].name.replace(/^(Der|Die|Das) /, "") : kurz + " · " + (l.ebene > 0 ? l.ebene + ". OG" : "EG"), mx, r.y + 45, r.b - 8);
      });
    }

    function abzeichen(ctx) {
      const x = BREITE - 62, y = 576 - 64; // unten rechts vor der Seitenwand, über dem Lebensbalken des Endgegners: dort steht sonst nichts
      ctx.fillStyle = "#ff9d2e";
      ctx.beginPath();
      ctx.roundRect(x, y, 60, 22, 6);
      ctx.fill();
      ctx.fillStyle = "#14161c";
      ctx.font = "bold 14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("DEBUG", x + 30, y + 12);
    }

    return d;
  }

  return { starten, rechtecke, RUSH_KNOPF, NACHT };
})();

if (typeof module !== "undefined") module.exports = Debug;
