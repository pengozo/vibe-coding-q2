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


  // Name und Wirkung eines Gegenstands vom Boden (Gegenstand, aktiver Gegenstand, seltenes Fundstück, Schatz) aus den Datensätzen des Kerns.
  // Gibt null zurück für Münzen und unbekannte Typen.
  function gegenstandInfo(K, typ) {
    const d = K.GEGENSTAENDE[typ] || K.AKTIVE[typ] || K.SELTENE[typ] || K.SCHAETZE[typ];
    return d && d.name && d.beschreibung ? { name: d.name, text: d.beschreibung } : null;
  }

  // Welche Gegenstände liegen nah an einer lebenden Figur (Abstand in Kacheln)? Je Figur nur der nächste; Schätze zeigen sich schon ab 2,5 Kacheln.
  // Rückgabe: Liste der Gegenstände (ohne Doppelte, Münzen nie).
  function naheGegenstaende(K, gegenstaende, figuren, radius = 1.6, schatzRadius = 2.5) {
    const treffer = [];
    for (const f of figuren) {
      if (!(f.herzen > 0)) continue;
      let best = null, bestAbstand = Infinity;
      for (const d of gegenstaende) {
        if (d.typ === "muenze" || !gegenstandInfo(K, d.typ)) continue;
        const a = Math.hypot(f.x - d.x, f.y - d.y);
        if (a < (K.SCHAETZE[d.typ] ? schatzRadius : radius) && a < bestAbstand) { best = d; bestAbstand = a; }
      }
      if (best && !treffer.includes(best)) treffer.push(best);
    }
    return treffer;
  }

  // Maße der Infobox am Gegenstand (px): Innenbreite, Name, Wirkung (bis zu 3 Zeilen), Preiszeile.
  const INFO = { breite: 280, innen: 12, nameMax: 22, nameMin: 15, textMax: 18, textMin: 13, textZeilen: 3, preisH: 26 };

  // Setzt die Infobox: { b, h, name, text, preis } mit eingepassten Zeilen. messen wie bei einpassen.
  function infoBox(info, preis, messen) {
    const inn = INFO.breite - 2 * INFO.innen;
    const name = einpassen(info.name, { breite: inn, hoehe: Math.round(INFO.nameMax * ZEILENFAKTOR), max: INFO.nameMax, min: INFO.nameMin, fett: true, messen });
    const text = einpassen(info.text, { breite: inn, hoehe: Math.round(INFO.textMax * ZEILENFAKTOR) * INFO.textZeilen, max: INFO.textMax, min: INFO.textMin, messen });
    const nameH = name.zeilen.length * name.zeilenHoehe, textH = text.zeilen.length * text.zeilenHoehe;
    const h = INFO.innen / 2 + 6 + nameH + 4 + textH + (preis !== undefined ? INFO.preisH : 0) + 6;
    return { b: INFO.breite, h, name, text, nameH, textH, preis };
  }

  // Platz der Box (Mitte x, Anker y des Gegenstands) im Spielfeld halten: über dem Gegenstand, sonst darunter; seitlich nach innen schieben.
  function infoPlatz(box, ax, ay, feld) {
    const x = Math.min(Math.max(ax - box.b / 2, feld.links), feld.rechts - box.b);
    let y = ay - 70 - box.h;
    if (y < feld.oben) y = ay + 48;
    y = Math.min(y, feld.unten - box.h);
    return { x, y };
  }

  return { ZEILENFAKTOR, KARTE, INFO, umbrechen, einpassen, gegenstandInfo, naheGegenstaende, infoBox, infoPlatz };
})();
if (typeof module !== "undefined") module.exports = Textpassen;
