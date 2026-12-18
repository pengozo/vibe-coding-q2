// Textpassen: Text in eine Box setzen (reine Funktionen, ohne Leinwand). Die Messfunktion wird übergeben: messen(text, px, fett) → Breite in px.
// umbrechen: Wörter auf Zeilen verteilen, ein einzelnes zu langes Wort wird hart getrennt (mit "-").
// einpassen: größte Schrift von max bis min, bei der die Zeilen in Breite und Höhe der Box passen.
const Textpassen = (function () {
  const ZEILENFAKTOR = 1.2;
  // Maße der Level-up-Karten (px auf der Leinwand); Zeichnen und Test benutzen dieselben Zahlen.
  const KARTE = { b: 300, h: 350, innen: 20, nameY: 102, nameH: 40, textY: 150, textH: 100, stufeY: 268, tasteY: 310 };

  function umbrechen(text, breite, messen, px, fett) {
    const m = (t) => messen(t, px, fett);
    const zeilen = [];
    let zeile = "";
    for (let wort of String(text).split(/\s+/).filter(Boolean)) {
      while (m(wort) > breite) { // einzelnes Wort zu breit: hart trennen
        if (zeile) { zeilen.push(zeile); zeile = ""; }
        let n = wort.length - 1;
        while (n > 1 && m(wort.slice(0, n) + "-") > breite) n--;
        zeilen.push(wort.slice(0, n) + "-");
        wort = wort.slice(n);
      }
      const probe = zeile ? zeile + " " + wort : wort;
      if (zeile && m(probe) > breite) { zeilen.push(zeile); zeile = wort; } else zeile = probe;
    }
    if (zeile) zeilen.push(zeile);
    return zeilen;
  }

  // → { px, zeilen, zeilenHoehe, passt }; passt ist falsch, wenn es auch bei der Mindestgröße nicht reicht.
  function einpassen(text, o) {
    const fett = !!o.fett;
    let ergebnis;
    for (let px = o.max; px >= o.min; px--) {
      const zeilen = umbrechen(text, o.breite, o.messen, px, fett);
      const zeilenHoehe = Math.round(px * ZEILENFAKTOR);
      const breitest = Math.max(0, ...zeilen.map((z) => o.messen(z, px, fett)));
      ergebnis = { px, zeilen, zeilenHoehe, passt: zeilen.length * zeilenHoehe <= o.hoehe && breitest <= o.breite };
      if (ergebnis.passt) return ergebnis;
    }
    return ergebnis;
  }


  return { ZEILENFAKTOR, KARTE, umbrechen, einpassen };
})();
if (typeof module !== "undefined") module.exports = Textpassen;
