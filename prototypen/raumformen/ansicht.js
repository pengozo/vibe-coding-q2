// Prototyp-Ansicht: zeichnet jede Raumform aus raumformen.js mit Zeichnen.zeichne über einen echten Spielzustand
// (Kern.neuesSpiel(seed, { raum }) wie index.html#muster). Türen, Start und Beispielgegner setzt dieses Skript, nicht der Generator.
(function () {
  const TUER_ORT = { N: { i: 10, j: 0 }, S: { i: 10, j: 11 }, W: { i: 0, j: 6 }, O: { i: 19, j: 6 } };
  const GEMISCHT = ["sprachen", "naturwissenschaften", "mathe"];
  const BEISPIEL_GEGNER = ["k", "v", "a", "w", "k"]; // Kopierer, Vokabelheft, Spitzer, Kolben, Kopierer
  // Raumart, die der Prototyp für einzelne Formen zeigt (sonst Kampfraum mit Beispielgegnern)
  const ZEIGE = { 9: "kiosk", 13: "boss", 15: "schatz" };
  const fest = (c) => c === "#" || c === "o";

  // Die Spielanzeige (HUD) liegt über den Ecken des Raums; im Prototyp standardmäßig aus.
  const HUD = ["herzen", "muenzenAnzeige", "erfahrungsleiste", "aktivLeiste", "rolleLeiste", "wurfartLeiste", "schutzLeiste",
    "minikarte", "ebenenAnzeige", "gegenstandsMeldung", "infoBoxen", "endgegnerBalken", "phasenAnsage"];
  const original = {};
  HUD.forEach((n) => { original[n] = Zeichnen[n]; });
  function hudSetzen(an) { HUD.forEach((n) => { Zeichnen[n] = an ? original[n] : function () {}; }); }

  // Kacheln einer Form mit Türen, Start und Beispielbesetzung
  function besetzt(form) {
    const z = form.kacheln.map((r) => r.split(""));
    const seiten = ["N", "S", "W", "O"].filter((s) => !form.ohne.includes(s));
    const art = ZEIGE[form.nr] || "kampf";
    for (const s of seiten) {
      const t = TUER_ORT[s];
      z[t.j][t.i] = art === "boss" && s === "S" ? "X" : "T";
      for (let j = t.j - 2; j <= t.j + 2; j++) for (let i = t.i - 2; i <= t.i + 2; i++) if (z[j] && z[j][i] === "o") z[j][i] = ".";
    }
    const tueren = seiten.map((s) => TUER_ORT[s]);
    const frei = [];
    for (let j = 1; j < 11; j++) for (let i = 1; i < 19; i++) {
      if (z[j][i] === "." && tueren.every((t) => Math.max(Math.abs(t.i - i), Math.abs(t.j - j)) >= 3)) frei.push({ i, j });
    }
    const abstand = (a, b) => Math.hypot(a.i - b.i, a.j - b.j);
    // Start: freie Kachel nahe der Westtür (bzw. nahe links Mitte), mit freiem Nachbarn rechts für Figur 2
    const ziel = { i: 3, j: 6 };
    const start = frei.slice().sort((a, b) => abstand(a, ziel) - abstand(b, ziel))[0];
    z[start.j][start.i] = "S";
    if (art === "boss") { // Glocke drei Kacheln vor der Ausgangstür (wie setzeAusgang)
      z[8][10] = "B";
    } else if (art === "schatz") { // Podest auf der freien Kachel nahe der Mitte (wie setzeTreppe)
      const p = frei.filter((k) => k !== start).sort((a, b) => abstand(a, { i: 9.5, j: 5.5 }) - abstand(b, { i: 9.5, j: 5.5 }))[0];
      z[p.j][p.i] = "P";
    } else if (art === "kiosk") { // vier Warenplätze in Zeile 6 (wie machKiosk)
      for (const i of [7, 9, 11, 13]) z[6][i] = "W";
    } else { // Beispielgegner: möglichst weit vom Start und voneinander weg (fest, ohne Zufall)
      const gewaehlt = [start];
      for (let n = 0; n < 4; n++) {
        const k = frei.filter((f) => z[f.j][f.i] === ".").sort((a, b) =>
          Math.min(...gewaehlt.map((g) => abstand(b, g))) - Math.min(...gewaehlt.map((g) => abstand(a, g))) || a.j - b.j || a.i - b.i)[0];
        if (!k) break;
        z[k.j][k.i] = BEISPIEL_GEGNER[n];
        gewaehlt.push(k);
      }
    }
    return z.map((r) => r.join(""));
  }

  const raster = document.getElementById("raster");
  const auswahl = document.getElementById("thema");
  const hudKnopf = document.getElementById("hud");
  const karten = RAUMFORMEN.map((form) => {
    const karte = document.createElement("div");
    karte.className = "karte";
    const leinwand = document.createElement("canvas");
    karte.appendChild(leinwand);
    const h2 = document.createElement("h2");
    h2.innerHTML = '<span class="nr">' + form.nr + "</span>";
    h2.appendChild(document.createTextNode(form.name));
    karte.appendChild(h2);
    const marken = document.createElement("div");
    marken.className = "marken";
    const namen = { kampf: "Kampfraum", schatz: "Schatzraum", boss: "Bossraum", kiosk: "Kiosk" };
    form.passt.forEach((p) => { const m = document.createElement("span"); m.className = "marke " + p; m.textContent = namen[p]; marken.appendChild(m); });
    if (form.ohne.length) { const m = document.createElement("span"); m.className = "marke tuer"; m.textContent = "ohne Tür " + form.ohne.join(", "); marken.appendChild(m); }
    const gezeigt = ZEIGE[form.nr];
    if (gezeigt) { const m = document.createElement("span"); m.className = "marke tuer"; m.textContent = "gezeigt als " + namen[gezeigt]; marken.appendChild(m); }
    karte.appendChild(marken);
    const p = document.createElement("p");
    p.textContent = form.gefuehl;
    karte.appendChild(p);
    raster.appendChild(karte);
    return { form, leinwand, ctx: leinwand.getContext("2d"), kacheln: besetzt(form) };
  });

  function zeichneAlle() {
    hudSetzen(hudKnopf.checked);
    for (const k of karten) {
      const thema = auswahl.value || GEMISCHT[(k.form.nr - 1) % GEMISCHT.length];
      if (!k.zustand || k.thema !== thema) {
        // ebene nur für die Optik: jede Form bekommt eine eigene Raumkennung (andere Wanddeko); Koop-Figuren zeigen zwei Figuren
        k.zustand = Kern.neuesSpiel(k.form.nr, { raum: k.kacheln, thema, phase: "spiel", ebene: 2 + k.form.nr, spielerAnzahl: 2 });
        k.thema = thema;
      }
      const dpr = Zeichnen.anpassen(k.leinwand, k.zustand.raum);
      Zeichnen.zeichne(k.ctx, k.zustand, dpr);
    }
  }
  auswahl.addEventListener("change", zeichneAlle);
  hudKnopf.addEventListener("change", zeichneAlle);
  // Bilder laden nach und nach (Bilder.js wartet nie); deshalb einige Sekunden lang neu zeichnen.
  zeichneAlle();
  let runden = 0;
  const takt = setInterval(() => { zeichneAlle(); if (++runden >= 20) clearInterval(takt); }, 300);
  window.addEventListener("load", zeichneAlle);
  window.RAUMFORMEN_BESETZT = karten.map((k) => k.kacheln); // zum Nachsehen in der Konsole
})();
