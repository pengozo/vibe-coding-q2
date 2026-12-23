// Große Bildschirme (#110): Titel mit Figurenwahl auf der Tafel im Klassenzimmer, Zeugnis nach dem Lauf. Nur Anzeige.
// Z ist das Objekt Zeichnen; Rechtecke für Klicks (figurwahlRechtecke, easyKnopf, vorbeiKnoepfe, siegKnoepfe) stehen dort.
const Bildschirme = (function () {
  const R = typeof Rahmen !== "undefined" ? Rahmen : require("./rahmen.js");
  const F = R.F;
  const klein = (ctx, t, x, y, px, farbe, o = {}) => { // normale Schrift für längere Texte
    ctx.textAlign = o.links ? "left" : o.rechts ? "right" : "center"; ctx.textBaseline = "middle"; ctx.fillStyle = farbe;
    do ctx.font = (o.fett ? "bold " : "") + px + "px sans-serif"; while (o.breite && ctx.measureText(t).width > o.breite && --px > 11);
    ctx.fillText(t, x, y);
  };
  // Bild eines Gegenstands, einer Fähigkeit oder eines Schatzes (16 × 16)
  function dingBild(typ) {
    const d = Kern.GEGENSTAENDE[typ] || Kern.FAEHIGKEITEN[typ] || Kern.SCHAETZE[typ] || Kern.SELTENE[typ] || Kern.AKTIVE[typ] || {};
    return Bilder.holen("ding-" + typ) || (d.bild && Bilder.holen(d.bild.split("/")[1])) || null;
  }
  const alleFrei = (z) => (z.freigeschaltet || []).concat((z.neuFreigeschaltet || []).filter((t) => !(z.freigeschaltet || []).includes(t)));
  const figurName = (s) => (Kern.CHARAKTERE[(s.figur || s.aussehen || 1) - 1] || Kern.CHARAKTERE[0]).name;

  function schloss(ctx, x, y) {
    ctx.fillStyle = F.rand; ctx.fillRect(x - 24, y - 6, 48, 40); ctx.fillRect(x - 18, y - 28, 36, 26);
    ctx.fillStyle = "#cfd3dc"; ctx.fillRect(x - 14, y - 24, 28, 6); ctx.fillRect(x - 14, y - 24, 6, 20); ctx.fillRect(x + 8, y - 24, 6, 20);
    ctx.fillStyle = F.gold; ctx.fillRect(x - 20, y - 2, 40, 32);
    ctx.fillStyle = "#ffeb7b"; ctx.fillRect(x - 20, y - 2, 40, 4);
    ctx.fillStyle = F.rand; ctx.fillRect(x - 4, y + 8, 8, 8); ctx.fillRect(x - 2, y + 14, 4, 8);
  }

  function titel(Z, ctx, zustand, huelle, touch, g) {
    const mitte = g.breite / 2, logo = Bilder.holen("menue-titel");
    R.hintergrund(ctx, Bilder.holen("menue-klasse"), g.breite, g.hoehe, 0.12, 0.25);
    R.tafel(ctx, 74, 40, g.breite - 148, g.hoehe - 48);
    ctx.imageSmoothingEnabled = false;
    if (logo) ctx.drawImage(logo, mitte - 234, 4, 468, 72);
    else R.text(ctx, "Schulschluss!", mitte, 42, 50, { farbe: F.gold, rand: F.rand });
    const fest = Kern.festerLauf(zustand.lauf) && typeof Lauf !== "undefined"; // #103: gewählter Lauf
    R.text(ctx, (fest ? Lauf.text(zustand) : "Flucht aus der Schule") + " \u2013 wähle deine Figur", mitte, 92, 20, { farbe: fest ? F.gold : F.kreide });
    Z.easySchalterZeichnen(ctx, zustand, touch); // #83
    const frei = alleFrei(zustand), mehrere = zustand.spieler.length > 1;
    Z.figurwahlRechtecke().forEach((r, k) => {
      const nr = k + 1, c = Kern.CHARAKTERE[k], gesperrt = !Kern.figurFrei(nr, frei); // #78: gesperrte Figur mit Schloss und Hinweis
      const wer = zustand.spieler.map((s, i) => i).filter((i) => (zustand.spieler[i].aussehen || i + 1) === nr), mx = r.x + r.b / 2;
      R.karte(ctx, r.x, r.y, r.b, r.h, wer.length ? Z.FIGUR_FARBEN[wer[0]] : null);
      R.text(ctx, c.name, mx, r.y + 22, 20, { farbe: wer.length ? F.gold : "#ffffff", breite: r.b - 12 });
      klein(ctx, c.rolle, mx, r.y + 42, 14, F.grau, { breite: r.b - 10 });
      const huepf = wer.length && !Z.ruhig() && !gesperrt ? Math.floor(Date.now() / 160) % 4 : 0, name = "spieler-" + nr;
      const bild = Bilder.holen(wer.length && !gesperrt ? name + "-unten-" + huepf : name) || Bilder.holen(name);
      ctx.fillStyle = "rgba(0,0,0,0.28)"; ctx.fillRect(mx - 28, r.y + 138, 56, 8); ctx.fillRect(mx - 20, r.y + 136, 40, 12);
      if (bild) { ctx.globalAlpha = gesperrt ? 0.35 : 1; ctx.drawImage(bild, mx - 48, r.y + 50, 96, 96); ctx.globalAlpha = 1; }
      else { ctx.fillStyle = "#cfd3dc"; ctx.fillRect(mx - 26, r.y + 72, 52, 66); }
      if (mehrere) wer.forEach((i, n) => { ctx.fillStyle = Z.FIGUR_FARBEN[i]; ctx.fillRect(r.x + 8 + 30 * n, r.y + 54, 26, 22); R.text(ctx, String(i + 1), r.x + 21 + 30 * n, r.y + 66, 20, { farbe: F.rand }); });
      if (gesperrt) {
        schloss(ctx, mx, r.y + 98);
        R.text(ctx, "Gesperrt", mx, r.y + 176, 20, { farbe: F.gold });
        const worte = Kern.bedingungText(c.freischaltung).split(" "), zeilen = [""]; // schmale Karte (#113): Text in Zeilen
        for (const w of worte) { const k = zeilen.length - 1; if ((zeilen[k] + " " + w).trim().length > 15) zeilen.push(w); else zeilen[k] = (zeilen[k] + " " + w).trim(); }
        zeilen.forEach((t, n) => klein(ctx, t, mx, r.y + 204 + n * 20, 16, "#ffffff", { fett: true, breite: r.b - 14 }));
        return;
      }
      Z.charakterBalken(nr, zustand.modus === "easy").forEach((b, z) => {
        const y = r.y + 168 + z * 24;
        klein(ctx, b.name, r.x + 10, y, 14, F.kreide, { links: true });
        R.balken(ctx, r.x + 60, y - 6, 46, 12, b.anteil, b.anteil >= 0.99 ? "#88dfae" : F.gold, { leer: "#0c2928" });
        R.text(ctx, b.text, r.x + r.b - 8, y + 1, 18, { rechts: true, breite: 38 });
      });
    });
    // Die gewählte Figur (die des ersten Spielers): Stärke, Schwäche, Besonderheit
    const c = Kern.CHARAKTERE[(zustand.spieler[0].aussehen || 1) - 1];
    [["Stärke", c.staerke, "#88dfae"], ["Schwäche", c.schwaeche, "#ff9a86"], ["Besonderheit", c.besonderheit, F.gold]].forEach(([t, text, farbe], z) => {
      R.text(ctx, t, 250, 398 + z * 24, 20, { farbe, rechts: true });
      klein(ctx, text, 266, 397 + z * 24, 18, "#ffffff", { links: true, breite: 780 });
    });
    // Freischaltungen als Bilder (die ausführliche Liste steht nach dem Run)
    const liste = Kern.FREISCHALTBAR, x0 = 112;
    R.text(ctx, "Freigeschaltet: " + frei.filter((t) => liste.some((f) => f.typ === t)).length + " von " + liste.length, x0, 474, 20, { links: true, farbe: F.kreide });
    liste.forEach((f, k) => {
      const offen = frei.includes(f.typ), x = x0 + k * 46, y = 488, nr = Kern.CHARAKTERE.findIndex((ch) => ch.typ === f.typ) + 1, b = nr ? Bilder.holen("spieler-" + nr) : dingBild(f.typ);
      R.feld(ctx, x, y, 38, 38, { rand: offen ? F.gold : "#3a5a58", farbe: offen ? "#23645f" : "#0f302f", deckung: 1 });
      if (b) { ctx.globalAlpha = offen ? 1 : 0.22; ctx.drawImage(b, x + 3, y + 3, 32, 32); ctx.globalAlpha = 1; }
    });
    const an = Z.ruhig() || Math.floor(Date.now() / 600) % 2 === 0;
    R.knopf(ctx, { x: mitte - 190, y: 482, b: 380, h: 44 + (an ? 0 : 0) }, (touch ? "Antippen" : "Klicken oder Enter") + " zum Starten", { art: "gold" });
    if (!an) { ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.fillRect(mitte - 186, 486, 372, 30); }
    const frage = huelle && huelle.frageZuruecksetzen;
    const tipps = frage ? [touch ? "Wirklich alles löschen?" : "Wirklich alles löschen?", touch ? "Knopf noch einmal tippen" : "R noch einmal drücken (Enter: nein, starten)"]
      : touch ? ["Karte antippen: Figur wählen", "Zurücksetzen: Knopf oben links"] : ["\u2190 \u2192 oder A D: Figur wählen", "E: Easy Mode \u00B7 R: Freischaltungen zurücksetzen"];
    tipps.forEach((t, k) => klein(ctx, t, g.breite - 108, 494 + k * 22, 15, frage ? "#ff9a86" : F.grau, { rechts: true, fett: frage, breite: 350 }));
  }

  // === Zeugnis ===
  // Note aus dem erreichten Ort: Schule 1 gibt 5 bis 4, Schule 2 eine 3, Schule 3 eine 2, das Mathe-Finale 2+, der Schulschluss 1.
  function note(z) {
    if (z.phase === "sieg") return z.dunkel ? ["1+", "ausgeschlafen"] : ["1", "sehr gut"];
    const s = z.schule || 0;
    return s >= 3 ? ["2+", "gut"] : s === 2 ? ["2", "gut"] : s === 1 ? ["3", "befriedigend"] : z.ebene >= 2 ? ["5", "ausbaufähig"] : ["4", "ausreichend"];
  }
  const BEMERKUNGEN = ["hat sich stets bemüht und kam dabei ins Schwitzen.", "stört den Unterricht der Vokabelhefte.", "sollte öfter ausweichen und seltener stehen bleiben.", "zeigt viel Einsatz, vor allem beim Weglaufen.",
                       "wirft im Unterricht mit Papier, trifft aber gut.", "verlässt den Raum ohne zu fragen."];
  function bemerkung(z, name) {
    if (z.phase === "sieg" && z.dunkel) return name + " ist aufgewacht. Die Sonne scheint, das Tor steht offen.";
    if (z.phase === "sieg") return name + " verlässt die Schule mit Auszeichnung. Endlich!";
    const boss = (z.gegner || []).find((g) => Kern.GEGNERTYPEN[g.typ].endgegner);
    if (boss) return name + " muss nachsitzen bei: " + Kern.GEGNERTYPEN[boss.typ].name + ".";
    return name + " " + BEMERKUNGEN[(z.statistik.ticks + z.statistik.besiegt) % BEMERKUNGEN.length];
  }
  // Was die Figur gesammelt hat: [{ typ, mal }], ohne das, was sie von Anfang an kann; Schätze und Fähigkeit in der Hand zuerst
  function gepaeck(s) {
    const aus = [], start = (Kern.CHARAKTERE[(s.figur || 1) - 1] || {}).gesammelt || {};
    for (const t of [s.aktiv, s.wurfart]) if (t && dingBild(t)) aus.push({ typ: t, mal: 1 });
    for (const t of Object.keys(s.gesammelt || {})) { const mal = s.gesammelt[t] - (start[t] || 0); if (mal > 0 && t !== s.aktiv && t !== s.wurfart) aus.push({ typ: t, mal }); }
    return aus;
  }
  function zeugnis(Z, ctx, zustand, meine, x, y, neu, touch) {
    const b = 640, h = 474, s = zustand.spieler[meine] || zustand.spieler[0], sieg = zustand.phase === "sieg", mx = x + b / 2, links = x + 38, rechts = x + b - 44;
    R.papier(ctx, x, y, b, h);
    R.text(ctx, "ZEUGNIS", mx, y + 48, 50, { farbe: F.tinte });
    // Bild und Name; im Koop alle Figuren nebeneinander
    const leute = zustand.spieler;
    leute.forEach((f, k) => {
      const gr = leute.length > 1 ? 64 : 96, fx = links + k * (gr + 6), fy = y + 86;
      R.eckig(ctx, fx, fy, gr + 4, gr + 4, F.rand); ctx.fillStyle = "#cfe6dc"; ctx.fillRect(fx + 2, fy + 2, gr, gr);
      const bild = Bilder.holen("spieler-" + (f.aussehen || k + 1));
      if (bild) { ctx.imageSmoothingEnabled = false; ctx.drawImage(bild, fx + 2, fy + 4, gr, gr); }
    });
    const tx = links + (leute.length > 1 ? leute.length * 70 + 14 : 118), name = leute.length > 1 ? "Das Team" : figurName(s);
    R.text(ctx, sieg ? (zustand.dunkel ? "Aufgewacht!" : "Schulschluss!") : zustand.dunkel ? "Eingenickt" : "Run vorbei", tx, y + 104, 40, { links: true, farbe: sieg ? "#208883" : "#aa3444", breite: rechts - tx });
    R.text(ctx, name + (zustand.modus === "easy" ? " \u00B7 Easy Mode" : ""), tx, y + 138, 20, { links: true, farbe: F.tinte, breite: rechts - tx });
    klein(ctx, sieg ? (zustand.dunkel ? "Es war nur ein Traum. Oder? Unter dem Schuh klebt noch Moos." : "Geschafft: Du bist raus aus allen drei Schulen") : bemerkung(zustand, name), leute.length > 1 ? links + 4 : tx, y + (leute.length > 1 ? 176 : 166), 17, F.braun, { links: true, breite: rechts - (leute.length > 1 ? links + 4 : tx) });
    // Tabelle
    const zeilen = [[sieg ? "Abschluss" : "Erreicht", sieg ? (zustand.dunkel ? "der Schule selbst entkommen" : "alle drei Schulen und das Mathe-Finale") : (zustand.dunkel ? "Dark Mode: " : "") + (zustand.dunkel && zustand.dunkel.ende ? "Die Schule selbst" : Kern.ortText(zustand))], [sieg ? "Gesamtzeit" : "Zeit", Z.zeitText(zustand.statistik.ticks)], ["Besiegte Gegner", String(zustand.statistik.besiegt)], ["Stufe", String(s.stufe || 1)]];
    const lauf = typeof Lauf === "undefined" ? null : Lauf.text(zustand); // #103: Seed zum Abschreiben
    if (lauf) zeilen.push(["Lauf", lauf]);
    zeilen.forEach(([l, w], k) => {
      const yy = y + 206 + k * 26;
      ctx.fillStyle = F.papierDunkel; ctx.fillRect(links, yy + 12, rechts - links, 2);
      klein(ctx, l, links + 4, yy, 17, F.braun, { links: true });
      R.text(ctx, w, links + 176, yy + 1, 20, { links: true, farbe: F.tinte, breite: rechts - links - 180 });
    });
    // Gepäck
    const g0 = y + 352, sachen = gepaeck(s), breit = 10;
    R.text(ctx, sachen.length ? "Im Gepäck" : "Im Gepäck: nichts als gute Laune", links + 4, g0, 20, { links: true, farbe: F.braun });
    sachen.slice(0, sachen.length > breit * 2 ? breit * 2 - 1 : breit * 2).forEach((d, k) => {
      const ix = links + 2 + (k % breit) * 36, iy = g0 + 14 + Math.floor(k / breit) * 38, bild = dingBild(d.typ);
      ctx.fillStyle = F.papierDunkel; ctx.fillRect(ix, iy, 34, 34);
      if (bild) ctx.drawImage(bild, ix + 1, iy + 1, 32, 32);
      if (d.mal > 1) R.text(ctx, String(d.mal), ix + 34, iy + 28, 20, { rechts: true, farbe: "#ffffff", rand: F.rand });
    });
    if (sachen.length > breit * 2) R.text(ctx, "+" + (sachen.length - breit * 2 + 1), links + 2 + (breit - 1) * 36 + 17, g0 + 14 + 38 + 18, 20, { farbe: F.braun });
    // Stempel
    const [zahl, wort] = note(zustand);
    R.stempel(ctx, rechts - 84, y + 386, 168, [["Note", 20], [zahl, 50], [wort, 20]], sieg ? "#208883" : "#c23a48");
    if (!sieg || !neu.length) return;
    klein(ctx, "Neu freigeschaltet: " + neu.join(", "), links + 4, y + h - 34, 16, "#208883", { links: true, fett: true, breite: 400 });
  }
  function freischaltTafel(ctx, zustand, neuTypen, x, y, b, h) {
    const frei = alleFrei(zustand), liste = Kern.FREISCHALTBAR;
    R.tafel(ctx, x, y, b, h);
    R.text(ctx, "Freischaltungen: " + liste.filter((f) => frei.includes(f.typ)).length + " von " + liste.length, x + b / 2, y + 46, 20, { farbe: F.kreide });
    const hoch = (h - 96) / liste.length;
    liste.forEach((f, k) => {
      const offen = frei.includes(f.typ), neu = neuTypen.includes(f.typ), d = Kern.GEGENSTAENDE[f.typ] || Kern.FAEHIGKEITEN[f.typ] || {}, yy = y + 70 + k * hoch;
      const nr = Kern.CHARAKTERE.findIndex((ch) => ch.typ === f.typ) + 1, bild = nr ? Bilder.holen("spieler-" + nr) : dingBild(f.typ);
      R.feld(ctx, x + 30, yy + 4, 42, 42, { rand: neu ? F.gold : offen ? "#88dfae" : "#3a5a58", farbe: offen ? "#23645f" : "#0f302f", deckung: 1 });
      if (bild) { ctx.globalAlpha = offen ? 1 : 0.25; ctx.drawImage(bild, x + 35, yy + 9, 32, 32); ctx.globalAlpha = 1; }
      R.text(ctx, f.name + (neu ? "  neu!" : ""), x + 88, yy + 16, 20, { links: true, farbe: neu ? F.gold : offen ? "#88dfae" : F.kreide });
      klein(ctx, offen ? d.beschreibung || "Neue Figur" : Kern.bedingungText(f.freischaltung), x + 88, yy + 37, 16, offen ? F.kreide : F.grau, { links: true, breite: b - 120 });
    });
  }
  // Figuren jubeln auf dem Schulhof, Papierschnipsel fallen
  function jubel(Z, ctx, zustand) {
    const t = Z.ruhig() ? 0 : Date.now() / 1000, n = zustand.spieler.length;
    zustand.spieler.forEach((s, k) => {
      const x = 960 + (k - (n - 1) / 2) * 92, u = (t * 1.5 + k * 0.37) % 1, hoch = Z.ruhig() ? 0 : Math.max(0, Math.sin(u * Math.PI * 2)) * 34, gr = 160;
      const b = Bilder.holen("spieler-" + (s.aussehen || k + 1) + "-unten-" + (hoch > 4 ? 1 + 2 * (Math.floor(t * 1.5 + k * 0.37) % 2) : 0)) || Bilder.holen("spieler-" + (s.aussehen || k + 1));
      ctx.fillStyle = "rgba(36,28,50,0.35)"; const w = 84 - hoch; ctx.fillRect(x - w / 2, 486, w, 10); ctx.fillRect(x - w / 2 + 8, 482, w - 16, 18);
      if (b) ctx.drawImage(b, x - gr / 2, 502 - gr - Math.round(hoch / 2) * 2, gr, gr);
    });
    const farben = ["#ffca43", "#e64b42", "#41b99a", "#87f2eb", "#e895d5", "#fffbea"];
    for (let k = 0; k < 70; k++) {
      const v = 50 + (k * 37) % 60, x = (k * 187 + Math.sin(t * 1.7 + k) * 24) % 1280, y = ((k * 83 + t * v) % 620) - 20;
      if (x < 670 && y > 10 && y < 500) continue; // nicht über das Zeugnis
      ctx.fillStyle = farben[k % 6]; const breit = 3 + Math.abs(Math.sin(t * 4 + k)) * 7; ctx.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, Math.round(breit / 2) * 2, 8);
    }
  }
  function ergebnis(Z, ctx, zustand, huelle, touch, g) {
    const sieg = zustand.phase === "sieg", meine = Z.meineFigur(huelle), neuTypen = Z.neuListe(zustand, huelle), namen = neuTypen.map((t) => (Kern.FREISCHALTBAR.find((f) => f.typ === t) || { name: t }).name);
    if (sieg) { R.hintergrund(ctx, (zustand.dunkel && Bilder.holen("nacht-morgen")) || Bilder.holen("menue-sieg") || Bilder.holen("menue-klasse"), g.breite, g.hoehe, 0); jubel(Z, ctx, zustand); }
    else R.hintergrund(ctx, (zustand.dunkel && Bilder.holen("nacht-klasse")) || Bilder.holen("menue-klasse"), g.breite, g.hoehe, 0.45, 0.6);
    zeugnis(Z, ctx, zustand, meine, 22, 12, namen, touch);
    if (sieg) { if (zustand.dunkel) Z.vorbeiKnoepfeZeichnen(ctx, zustand, touch); else Z.siegKnoepfeZeichnen(ctx, zustand, touch); return; }
    freischaltTafel(ctx, zustand, neuTypen, 684, 12, g.breite - 684 - 22, 474);
    Z.vorbeiKnoepfeZeichnen(ctx, zustand, touch);
  }
  return { titel, ergebnis, note, gepaeck, bemerkung };
})();
if (typeof module !== "undefined") module.exports = Bildschirme;
