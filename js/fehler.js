// Fehler: macht Abstürze sichtbar, statt das Spiel still einfrieren zu lassen. Wird als ERSTES Skript geladen.
// Zeigt einen großen Kasten (Beamer und Touch) mit Meldung, Stelle und Spielstand und einem Knopf "Fehlerbericht kopieren".
// Keine Netzwerkanfragen: der Bericht landet nur in der Zwischenablage.
const Fehler = (function () {
  const zustand = { angehalten: false, holeZustand: null, kasten: null };

  // Was das Spiel mindestens braucht. Fehlt etwas, stammen die Dateien aus verschiedenen Ständen (Browser-Zwischenspeicher).
  const ERWARTET = {
    Kern: ["tick", "neuesSpiel", "zuSpeichern"],
    Gleichschritt: [],
    Eingabe: ["starten"],
    Speicher: ["laden", "speichern", "loeschen"],
    Bilder: ["holen"],
    Zeichnen: ["zeichne", "anpassen"],
    Kamera: ["ziel", "zuWelt"], // #82
  };

  // Fehlende Teile als Liste von Namen (leer = alles da). globaleWerte: Name -> Objekt, zum Testen ersetzbar.
  function fehlendes(werte) {
    const fehlt = [];
    Object.keys(ERWARTET).forEach((name) => {
      const obj = werte[name];
      if (obj === undefined) return fehlt.push(name);
      ERWARTET[name].forEach((f) => { if (typeof obj[f] !== "function") fehlt.push(name + "." + f); });
    });
    return fehlt;
  }

  function stelle(fehler, datei, zeile, spalte) {
    if (datei) return datei.split("/").slice(-2).join("/") + ":" + zeile + (spalte ? ":" + spalte : "");
    const m = /(?:@|\()?([^\s()@]+:\d+(?::\d+)?)\)?\s*$/m.exec(String((fehler && fehler.stack) || "").split("\n").filter((z) => z.trim())[0] || "");
    return m ? m[1].split("/").slice(-2).join("/") : "unbekannt";
  }

  function lage() {
    try {
      const z = zustand.holeZustand && zustand.holeZustand();
      if (!z) return { hinweis: "kein Spielstand" };
      return { ebene: z.ebene, raum: z.stockwerk && z.stockwerk.aktuell, phase: z.phase, tick: z.tick };
    } catch (e) {
      return { hinweis: "Spielstand nicht lesbar" };
    }
  }

  function bericht(info) {
    let z = null;
    try { z = zustand.holeZustand && zustand.holeZustand(); } catch (e) { /* egal */ }
    let json;
    try { json = JSON.stringify({ fehler: info, browser: navigator.userAgent, zustand: z }); }
    catch (e) { json = JSON.stringify({ fehler: info, browser: navigator.userAgent, zustand: "nicht serialisierbar" }); }
    return json;
  }

  function el(tag, stil, text) {
    const e = document.createElement(tag);
    e.style.cssText = stil || "";
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function zeigen(info) {
    if (zustand.kasten || typeof document === "undefined" || !document.body) return;
    const l = info.lage;
    const k = el("div", "position:fixed;inset:0;z-index:1000;background:rgba(20,22,28,.96);color:#fff;font:1.5rem/1.4 sans-serif;" +
      "padding:4vmin;box-sizing:border-box;overflow:auto;border:1vmin solid #e0483c;user-select:text;-webkit-user-select:text;touch-action:auto");
    k.id = "absturz";
    k.appendChild(el("div", "font-size:2.6rem;font-weight:bold;color:#ff8a80;margin-bottom:.4em", "Das Spiel ist abgestürzt"));
    k.appendChild(el("div", "font-family:monospace;font-size:1.6rem;background:#000;padding:.5em;margin-bottom:.5em;word-break:break-word", info.meldung));
    k.appendChild(el("div", "", "Stelle: " + info.stelle));
    k.appendChild(el("div", "", "Ebene " + l.ebene + " · Raum " + l.raum + " · Phase " + l.phase + " · Tick " + l.tick + (l.hinweis ? " (" + l.hinweis + ")" : "")));
    k.appendChild(el("div", "margin:.8em 0;font-weight:bold", "Seite neu laden (Strg+Umschalt+R) – bitte Foto/Screenshot an die Lehrkraft."));
    const knopf = el("button", "font:bold 1.5rem sans-serif;padding:.5em 1em;border:3px solid #fff;border-radius:12px;background:#3a4150;color:#fff;cursor:pointer;touch-action:manipulation", "Fehlerbericht kopieren");
    knopf.id = "absturz-kopieren";
    const feld = el("textarea", "display:none;width:100%;height:30vh;margin-top:.8em;font:1rem monospace;box-sizing:border-box");
    feld.id = "absturz-bericht";
    feld.readOnly = true;
    const rueckmeldung = el("span", "margin-left:1em");
    knopf.addEventListener("click", () => {
      const text = info.bericht;
      feld.value = text;
      const rueckfall = () => {
        feld.style.display = "block"; feld.focus(); feld.select();
        let ok = false;
        try { ok = document.execCommand("copy"); } catch (e) { /* egal */ }
        rueckmeldung.textContent = ok ? "Kopiert." : "Bitte den Text markieren und kopieren.";
      };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => { rueckmeldung.textContent = "Kopiert."; }, rueckfall);
        else rueckfall();
      } catch (e) { rueckfall(); }
    });
    k.appendChild(knopf); k.appendChild(rueckmeldung); k.appendChild(feld);
    document.body.appendChild(k);
    zustand.kasten = k;
  }

  // Meldet einen Fehler: hält die Schleife an und zeigt den Kasten. Gibt die Fehlerinfo zurück.
  function melden(fehler, datei, zeile, spalte) {
    zustand.angehalten = true;
    const info = {
      meldung: String((fehler && fehler.message) || fehler || "Unbekannter Fehler"),
      stelle: stelle(fehler, datei, zeile, spalte),
      stack: String((fehler && fehler.stack) || ""),
      lage: lage(),
    };
    info.bericht = bericht({ meldung: info.meldung, stelle: info.stelle, stack: info.stack, lage: info.lage });
    zeigen(info);
    return info;
  }

  // Beim Start: fehlen Teile, sind Dateien veraltet. Zeigt dann den Kasten und gibt true zurück.
  function pruefeStand(werte) {
    const fehlt = fehlendes(werte);
    if (!fehlt.length) return false;
    melden(new Error("Veraltete Dateien im Browser-Zwischenspeicher (fehlt: " + fehlt.join(", ") + "). Bitte Strg+Umschalt+R drücken."), "", 0);
    return true;
  }

  if (typeof window !== "undefined") {
    window.addEventListener("error", (e) => {
      if (e.target && e.target !== window && e.target.tagName === "SCRIPT") melden(new Error("Datei konnte nicht geladen werden: " + e.target.getAttribute("src")), e.target.getAttribute("src"), 0);
      else if (e.message || e.error) melden(e.error || new Error(e.message), e.filename, e.lineno, e.colno);
    }, true);
    window.addEventListener("unhandledrejection", (e) => melden(e.reason instanceof Error ? e.reason : new Error(String(e.reason))));
  }

  return {
    melden, pruefeStand, fehlendes, ERWARTET,
    get angehalten() { return zustand.angehalten; },
    zustandLiefern(f) { zustand.holeZustand = f; },
  };
})();

if (typeof module !== "undefined") module.exports = Fehler;
